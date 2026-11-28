import { useEffect, useState } from 'react';
import { api } from './api.js';
import { Icon } from './icons.jsx';
import {
  isNativeApp,
  getNativePermission,
  requestNativePermission,
} from './nativeNotifications.js';

const ROWS = [
  {
    key: 'messages',
    icon: 'chat',
    title: 'Mensajes de chat',
    desc: 'Avisos cuando la otra persona te escribe.',
  },
  {
    key: 'appointments',
    icon: 'calendar',
    title: 'Citas y recordatorios',
    desc: 'Solicitudes, cambios, lista de espera e informes.',
  },
];

/**
 * Control de notificaciones por tipo. Se guarda en el servidor, asi que
 * se mantiene en todos los dispositivos de la cuenta.
 */
export default function NotificationSettings() {
  const [prefs, setPrefs] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const native = isNativeApp();
  const [permission, setPermission] = useState(null);

  useEffect(() => {
    if (!native) return undefined;
    let alive = true;
    getNativePermission().then((value) => alive && setPermission(value));
    return () => {
      alive = false;
    };
  }, [native]);

  useEffect(() => {
    let alive = true;
    api
      .get('/notifications/settings')
      .then((d) => alive && setPrefs(d.settings))
      .catch(() => alive && setError('No se pudieron cargar las preferencias.'));
    return () => {
      alive = false;
    };
  }, []);

  const askPermission = async () => {
    const value = await requestNativePermission();
    setPermission(value);
    if (value === 'granted') {
      setStatus('Notificaciones del sistema activadas.');
    } else if (value === 'denied') {
      setStatus('Permiso bloqueado. Activalo en Ajustes > Apps > MediCitas > Notificaciones.');
    }
  };

  const toggle = async (key) => {
    if (!prefs || busy) return;
    const previous = prefs;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setBusy(true);
    setStatus('Guardando...');
    setError('');
    try {
      const data = await api.put('/notifications/settings', next);
      setPrefs(data.settings);
      setStatus(
        data.settings[key]
          ? 'Avisos activados.'
          : 'Avisos desactivados. No se crearan nuevas notificaciones de este tipo.',
      );
      window.dispatchEvent(new Event('medicitas:notifications'));
    } catch (err) {
      setPrefs(previous);
      setStatus('');
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <h3>Notificaciones</h3>
      <p className="muted small">Elige que avisos quieres recibir dentro de la app.</p>

      {native && (
        <div className="toggle-row" style={{ cursor: 'default', marginBottom: '.45rem' }}>
          <span className="toggle-icon">
            <Icon name="bell" />
          </span>
          <span className="toggle-text">
            <span className="toggle-title">Notificaciones del sistema</span>
            <span className="toggle-desc">
              {permission === 'granted'
                ? 'Activadas: veras los avisos en la barra de Android.'
                : permission === 'denied'
                  ? 'Bloqueadas. Activalas en Ajustes > Apps > MediCitas > Notificaciones.'
                  : 'Permiso para mostrar avisos fuera de la app.'}
            </span>
          </span>
          {permission === 'granted' ? (
            <span className="badge ok">Activas</span>
          ) : (
            <button type="button" className="btn sm" onClick={askPermission}>
              Activar
            </button>
          )}
        </div>
      )}

      {!prefs ? (
        <div className="muted small">{error || 'Cargando preferencias...'}</div>
      ) : (
        <div className="toggle-list">
          {ROWS.map((row) => (
            <button
              type="button"
              key={row.key}
              className={`toggle-row ${prefs[row.key] ? 'on' : ''}`}
              role="switch"
              aria-checked={prefs[row.key]}
              aria-label={row.title}
              disabled={busy}
              onClick={() => toggle(row.key)}
            >
              <span className="toggle-icon">
                <Icon name={row.icon} />
              </span>
              <span className="toggle-text">
                <span className="toggle-title">{row.title}</span>
                <span className="toggle-desc">{row.desc}</span>
              </span>
              <span className="switch" aria-hidden="true">
                <span />
              </span>
            </button>
          ))}
        </div>
      )}

      {status && (
        <p className="small muted" style={{ margin: '.55rem 0 0' }}>
          {status}
        </p>
      )}
      {error && (
        <p className="small" style={{ color: 'var(--danger)', margin: '.55rem 0 0' }}>
          {error}
        </p>
      )}
    </div>
  );
}
