/**
 * Sincroniza la sesion con el almacenamiento nativo (SharedPreferences).
 * El servicio Android de sondeo lee el token y la URL de la API desde ahi
 * para poder avisar de mensajes aunque la app este cerrada.
 */

import { getApiBase } from './api.js';
import { isNativeApp } from './nativeNotifications.js';

const TOKEN_KEY = 'medicitas.native.token';
const API_KEY = 'medicitas.native.apiBase';

let loaderPromise = null;

async function loadPreferences() {
  if (!isNativeApp()) return { Preferences: null };
  if (!loaderPromise) {
    loaderPromise = import('@capacitor/preferences')
      .then((mod) => ({ Preferences: mod.Preferences || null }))
      .catch(() => ({ Preferences: null }));
  }
  return loaderPromise;
}

export async function syncNativeSession(token) {
  const { Preferences } = await loadPreferences();
  if (!Preferences) return false;

  try {
    if (token) {
      await Preferences.set({ key: TOKEN_KEY, value: token });
      await Preferences.set({ key: API_KEY, value: getApiBase() });
    } else {
      await Preferences.remove({ key: TOKEN_KEY });
      await Preferences.remove({ key: API_KEY });
    }
    return true;
  } catch {
    return false;
  }
}
