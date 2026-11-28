import { useEffect, useRef, useState } from 'react';
import { api } from '@medicitas/shared/api.js';
import { useAuth } from '../auth.jsx';
import { formatDate, formatTime, initials } from '@medicitas/shared/ui.js';

export default function Messages() {
  const { plan } = useAuth();
  const [threads, setThreads] = useState([]);
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef(null);

  const chatEnabled = plan?.limits?.chat;

  const loadThreads = () => {
    api
      .get('/appointments/mine?scope=all')
      .then((d) => {
        const list = (d.appointments || []).filter((a) =>
          ['pendiente', 'confirmada', 'completada'].includes(a.status),
        );
        setThreads(list);
        if (!active && list.length) setActive(list[0]);
      })
      .catch(() => setThreads([]));
  };

  useEffect(() => {
    loadThreads();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!active) return;
    const load = () =>
      api
        .get(`/messages/${active.id}`)
        .then((d) => setMessages(d.messages || []))
        .catch(() => setMessages([]));
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Al abrir una conversacion, los avisos de chat pasan a leidos.
  useEffect(() => {
    if (!active) return;
    api
      .post('/notifications/read', { type: 'message' })
      .then(() => window.dispatchEvent(new Event('medicitas:notifications')))
      .catch(() => {});
  }, [active?.id]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || !active) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.post(`/messages/${active.id}`, { body: text });
      setMessages((m) => [...m, res.message]);
      setText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Mensajes</h1>
          <p>Conversa con el pediatra sobre las citas de tu hijo/a.</p>
        </div>
      </div>

      {!chatEnabled && (
        <div className="alert warn">
          El chat con el pediatra es una ventaja del plan <strong>Completo</strong>. Tu plan actual es
          Básico.
        </div>
      )}
      {error && <div className="alert error">{error}</div>}

      <div className="chat-layout">
        <div className="card">
          <h3>Conversaciones</h3>
          {threads.length === 0 ? (
            <div className="muted small">Aun no tienes conversaciones. Reserva una cita.</div>
          ) : (
            <div className="list" style={{ marginTop: '.5rem' }}>
              {threads.map((t) => (
                <button
                  key={t.id}
                  className={`chat-thread ${active?.id === t.id ? 'active' : ''}`}
                  onClick={() => setActive(t)}
                >
                  <span className="avatar">{initials(t.doctor?.fullName)}</span>
                  <div style={{ minWidth: 0 }}>
                    <div className="ct-name">{t.doctor?.fullName}</div>
                    <div className="meta">
                      {formatDate(t.date)} · {formatTime(t.startTime)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          {!active ? (
            <div className="empty">Selecciona una conversacion.</div>
          ) : (
            <>
              <div className="card-title">
                <h3>{active.doctor?.fullName}</h3>
                <span className="muted small">
                  {active.doctor?.specialty} · cita del {formatDate(active.date)}
                </span>
              </div>

              <div className="chat-body">
                {messages.length === 0 && (
                  <div className="muted small">Sin mensajes todavia.</div>
                )}
                {messages.map((m) => (
                  <div key={m.id} className={`msg ${m.mine ? 'mine' : ''}`}>
                    <div>{m.body}</div>
                    <div className="time">{new Date(m.createdAt).toLocaleString('es-ES')}</div>
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>

              <form className="chat-form" onSubmit={send}>
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Escribe un mensaje..."
                  disabled={!chatEnabled || busy}
                />
                <button className="btn primary" disabled={!chatEnabled || busy || !text.trim()}>
                  Enviar
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
