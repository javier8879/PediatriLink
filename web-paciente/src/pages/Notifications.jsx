import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@medicitas/shared/api.js';
import { Icon } from '@medicitas/shared/icons.jsx';

const TYPE_META = {
  message: { icon: 'chat', label: 'Mensaje' },
  appointment: { icon: 'calendar', label: 'Cita' },
  waitlist: { icon: 'clock', label: 'Lista de espera' },
  report: { icon: 'file', label: 'Informe' },
  review: { icon: 'star', label: 'Resena' },
};

const FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'message', label: 'Mensajes' },
  { id: 'appointment', label: 'Citas' },
];

function metaFor(type) {
  return TYPE_META[type] || { icon: 'bell', label: 'Aviso' };
}

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const load = () =>
    api
      .get('/notifications')
      .then((d) => setItems(d.notifications || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    api
      .post('/notifications/read', {})
      .then(() => window.dispatchEvent(new Event('medicitas:notifications')))
      .catch(() => {});
  }, []);

  const visible = items.filter((n) => {
    if (filter === 'all') return true;
    if (filter === 'message') return n.type === 'message';
    return n.type !== 'message';
  });

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Notificaciones</h1>
          <p>Avisos de las citas y mensajes de tu hijo/a.</p>
        </div>
      </div>

      <div className="tabs-nav">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            className={filter === f.id ? 'active' : ''}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="loading">Cargando...</div>
      ) : visible.length === 0 ? (
        <div className="empty">
          {filter === 'all'
            ? 'No tienes notificaciones.'
            : filter === 'message'
              ? 'No tienes avisos de mensajes.'
              : 'No tienes avisos de citas.'}
        </div>
      ) : (
        <div className="list">
          {visible.map((n) => {
            const meta = metaFor(n.type);
            return (
              <div className="card" key={n.id}>
                <div className="notif-item">
                  <span className={`notif-icon ${n.type || 'info'}`}>
                    <Icon name={meta.icon} />
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="inline">
                      <strong>{n.title}</strong>
                      {!n.read && <span className="badge info">Nueva</span>}
                      <span className="badge muted">{meta.label}</span>
                    </div>
                    {n.body && (
                      <p className="small muted" style={{ margin: '.2rem 0 0' }}>
                        {n.body}
                      </p>
                    )}
                    <div className="muted small" style={{ marginTop: '.3rem' }}>
                      {new Date(n.createdAt).toLocaleString('es-ES')}
                    </div>
                  </div>
                  {n.link && (
                    <Link className="btn sm ghost" to={n.link}>
                      Ver
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
