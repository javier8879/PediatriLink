import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, setToken, getToken, ApiError } from '@medicitas/shared/api.js';
import { getPatientPlan } from '@medicitas/shared';
import {
  saveSession,
  loadSession,
  clearSession,
  saveAccount,
} from '@medicitas/shared/session.js';
import { syncNativeSession } from '@medicitas/shared/nativeSession.js';

const APP = 'paciente';
const AuthContext = createContext(null);

function cachedSession() {
  return getToken() ? loadSession(APP) : null;
}

export function AuthProvider({ children }) {
  // Si hay token y una sesion guardada, arrancamos ya con esos datos:
  // la app se abre al instante y revalida contra el servidor en segundo plano.
  const [cached] = useState(cachedSession);
  const [user, setUser] = useState(cached?.user ?? null);
  const [profile, setProfile] = useState(cached?.profile ?? null);
  const [plan, setPlan] = useState(cached?.plan ?? null);
  const [loading, setLoading] = useState(!cached);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const apply = useCallback((snapshot) => {
    setUser(snapshot.user ?? null);
    setProfile(snapshot.profile ?? null);
    setPlan(snapshot.plan ?? null);
    if (snapshot.user) {
      saveSession(APP, snapshot);
      // Mantiene el token disponible para el servicio nativo en segundo plano.
      syncNativeSession(getToken());
    }
  }, []);

  const forget = useCallback(() => {
    setToken(null);
    clearSession(APP);
    syncNativeSession(null);
    setUser(null);
    setProfile(null);
    setPlan(null);
  }, []);

  const refreshSession = useCallback(
    async (attempts = 0) => {
      if (!getToken()) {
        clearSession(APP);
        setUser(null);
        setProfile(null);
        setPlan(null);
        setLoading(false);
        return null;
      }

      try {
        const data = await api.get('/auth/me');
        if (alive.current) apply(data);
        return data;
      } catch (err) {
        // Solo cerramos la sesion si el servidor confirma que el token ya no
        // vale. Un corte de red, un 5xx o el movil sin cobertura NO deben
        // borrar la cuenta: se mantiene la sesion cacheada.
        if (err instanceof ApiError && err.status === 401) {
          if (alive.current) forget();
          return null;
        }
        if (attempts > 0 && alive.current) {
          await new Promise((resolve) => setTimeout(resolve, 1400));
          return refreshSession(attempts - 1);
        }
        return null;
      } finally {
        if (alive.current) setLoading(false);
      }
    },
    [apply, forget],
  );

  useEffect(() => {
    // Con sesion cacheada basta un reintento; en el primer arranque damos
    // margen por si la red del movil aun no esta lista.
    syncNativeSession(getToken());
    refreshSession(cached ? 1 : 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reintenta al recuperar conexion o al volver a la app sin sesion activa.
  useEffect(() => {
    const retry = () => {
      if (getToken() && !user && !loading) refreshSession(1);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') retry();
    };
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user, loading, refreshSession]);

  const login = useCallback(
    async (email, password) => {
      const data = await api.post('/auth/login', { email, password });
      setToken(data.token);
      apply({
        user: data.user,
        profile: data.profile,
        plan: getPatientPlan(data.user?.plan),
      });
      saveAccount(APP, {
        email: data.user?.email,
        fullName: data.user?.fullName,
        plan: data.user?.plan,
      });
      // Trae el plan y los beneficios completos (y revalida el token).
      const me = await refreshSession(1);
      return me || data;
    },
    [apply, refreshSession],
  );

  const register = useCallback(
    async (payload) => {
      const data = await api.post('/auth/register', { ...payload, role: 'patient' });
      setToken(data.token);
      apply({
        user: data.user,
        profile: data.profile,
        plan: getPatientPlan(data.user?.plan),
      });
      saveAccount(APP, {
        email: data.user?.email,
        fullName: data.user?.fullName,
        plan: data.user?.plan,
      });
      const me = await refreshSession(1);
      return me || data;
    },
    [apply, refreshSession],
  );

  const logout = useCallback(() => {
    forget();
  }, [forget]);

  const value = useMemo(
    () => ({
      user,
      profile,
      plan,
      loading,
      login,
      register,
      logout,
      refresh: refreshSession,
      setProfile,
      setUser,
      setPlan,
    }),
    [user, profile, plan, loading, login, register, logout, refreshSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
