import { useState } from 'react';
import { api, getApiBase, getToken, setApiBase, setToken } from '@medicitas/shared/api.js';
import { syncNativeSession } from '@medicitas/shared/nativeSession.js';

/**
 * Permite apuntar la app a otro servidor (util en el movil, donde la API
 * no esta en el mismo equipo). Si no se define nada se usa "/api".
 */
export default function ServerSettings() {
  const current = getApiBase();
  const [url, setUrl] = useState(current === '/api' ? '' : current);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const test = async () => {
    setBusy(true);
    setStatus('');
    try {
      const res = await api.get('/meta/health');
      setStatus(`Conectado con ${getApiBase()} · ${res.service}`);
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    setApiBase(url.trim());
    setToken(null);
    syncNativeSession(null);
    setStatus('Guardado. Vuelve a iniciar sesion con el nuevo servidor.');
  };

  return (
    <div className="card">
      <h3>Servidor</h3>
      <p className="muted small">
        Direccion de la API. En la web se usa la ruta relativa <code>/api</code>. En el movil puedes
        indicar el servidor completo, por ejemplo <code>http://192.168.1.20:4000/api</code>.
      </p>
      <div className="field">
        <label htmlFor="api-url">URL de la API</label>
        <input
          id="api-url"
          value={url}
          placeholder="http://192.168.1.20:4000/api"
          onChange={(e) => setUrl(e.target.value)}
        />
      </div>
      <div className="btn-row">
        <button className="btn primary sm" onClick={save} disabled={busy}>
          Guardar
        </button>
        <button className="btn sm" onClick={test} disabled={busy}>
          Probar conexion
        </button>
        <button
          className="btn ghost sm"
          onClick={() => {
            setUrl('');
            setApiBase('');
            syncNativeSession(getToken());
            setStatus('Usando la ruta relativa /api.');
          }}
        >
          Usar /api
        </button>
      </div>
      {status && (
        <p className="small" style={{ marginTop: '.6rem' }}>
          {status}
        </p>
      )}
    </div>
  );
}
