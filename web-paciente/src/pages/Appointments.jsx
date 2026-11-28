import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '@medicitas/shared/api.js';
import { useAuth } from '../auth.jsx';
import {
  formatDate,
  formatTime,
  formatDateLong,
  statusLabel,
  statusTone,
  initials,
} from '@medicitas/shared/ui.js';
import { APPOINTMENT_STATUS } from '@medicitas/shared';

export default function Appointments() {
  const { user, plan } = useAuth();
  const navigate = useNavigate();
  const [scope, setScope] = useState('upcoming');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const [reschedule, setReschedule] = useState(null);
  const [rescheduleDay, setRescheduleDay] = useState(0);
  const [slots, setSlots] = useState([]);
  const [pick, setPick] = useState(null);
  const [review, setReview] = useState({ rating: 5, comment: '' });

  const load = () =>
    api
      .get('/appointments/mine?scope=all')
      .then(setData)
      .catch(() => setData({ appointments: [], waiting: [] }));

  useEffect(() => {
    load();
  }, []);

  const cancel = async (id) => {
    setError('');
    setOk('');
    setBusy(true);
    try {
      const res = await api.patch(`/appointments/${id}/cancel`, {});
      setOk(res.message);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openReschedule = async (appt) => {
    setError('');
    setOk('');
    setReschedule(appt);
    setPick(null);
    setRescheduleDay(0);
    const from = new Date().toISOString().slice(0, 10);
    const to = new Date(Date.now() + (plan?.limits?.bookingWindowDays ?? 7) * 86400000)
      .toISOString()
      .slice(0, 10);
    try {
      const res = await api.get(
        `/doctors/${appt.doctor.id}/slots?from=${from}&to=${to}`,
      );
      setSlots(res.slots || []);
    } catch {
      setSlots([]);
    }
  };

  const confirmReschedule = async () => {
    if (!pick) return;
    setBusy(true);
    try {
      const res = await api.patch(`/appointments/${reschedule.id}/reschedule`, pick);
      setOk(res.message);
      setReschedule(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sendReview = async (id) => {
    setBusy(true);
    try {
      const res = await api.post(`/appointments/${id}/review`, review);
      setOk(res.message);
      setReview({ rating: 5, comment: '' });
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <div className="loading">Cargando tus citas...</div>;

  const appointments = data.appointments || [];
  const visible = appointments.filter((a) =>
    scope === 'upcoming'
      ? ['pendiente', 'confirmada'].includes(a.status)
      : !['pendiente', 'confirmada'].includes(a.status),
  );

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Mis citas</h1>
          <p>Historial consultable de los ultimos {plan?.limits?.historyMonths ?? 3} meses.</p>
        </div>
        <Link className="btn primary" to="/buscar">
          Reservar cita
        </Link>
      </div>

      {error && <div className="alert error">{error}</div>}
      {ok && <div className="alert ok">{ok}</div>}

      <div className="tabs-nav">
        <button className={scope === 'upcoming' ? 'active' : ''} onClick={() => setScope('upcoming')}>
          Activas
        </button>
        <button className={scope === 'past' ? 'active' : ''} onClick={() => setScope('past')}>
          Historicas
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="empty">
          {scope === 'upcoming' ? 'No tienes citas activas.' : 'Todavia no tienes citas en el historial.'}
        </div>
      ) : (
        <div className="list">
          {visible.map((a) => (
            <div className="card" key={a.id}>
              <div className="inline" style={{ alignItems: 'flex-start' }}>
                <span className="avatar lg">{initials(a.doctor?.fullName)}</span>
                <div style={{ flex: 1, minWidth: 240 }}>
                  <div className="inline">
                    <h3 style={{ margin: 0 }}>{a.doctor?.fullName}</h3>
                    <span className="muted small">{a.doctor?.specialty}</span>
                  </div>
                  <div className="muted small">
                    {formatDateLong(a.date)} · {formatTime(a.startTime)} - {formatTime(a.endTime)}
                  </div>
                  <div className="inline" style={{ marginTop: '.4rem' }}>
                    <span className={`badge ${statusTone(a.status, APPOINTMENT_STATUS)}`}>
                      {statusLabel(a.status, APPOINTMENT_STATUS)}
                    </span>
                    <span className="badge muted">
                      {a.mode === 'video' ? 'Videoconsulta' : 'Presencial'}
                    </span>
                    {a.room && <span className="badge info">Consultorio {a.room.name}</span>}
                    {a.price > 0 && <span className="badge muted">{a.price} EUR</span>}
                  </div>
                  {a.reason && (
                    <p className="small muted" style={{ marginTop: '.5rem' }}>
                      Motivo: {a.reason}
                    </p>
                  )}
                </div>

                <div className="btn-row right">
                  {a.canCancel && (
                    <>
                      <button className="btn sm" onClick={() => openReschedule(a)} disabled={busy}>
                        Reprogramar
                      </button>
                      <button className="btn sm danger" onClick={() => cancel(a.id)} disabled={busy}>
                        Cancelar
                      </button>
                    </>
                  )}
                  {a.status === 'confirmada' && (
                    <button className="btn sm ghost" onClick={() => navigate('/mensajes')}>
                      Chat
                    </button>
                  )}
                </div>
              </div>

              {a.clinical && (a.clinical.diagnosis || a.clinical.prescription) && (
                <div className="card" style={{ marginTop: '.8rem', background: 'rgba(110,231,200,.06)' }}>
                  <strong className="small">Informe del pediatra</strong>
                  {a.clinical.diagnosis && <p className="small">Diagnostico: {a.clinical.diagnosis}</p>}
                  {a.clinical.prescription && <p className="small">Receta: {a.clinical.prescription}</p>}
                </div>
              )}

              {a.myReview && (
                <p className="small muted" style={{ marginTop: '.6rem' }}>
                  Tu reseña: {'★'.repeat(a.myReview.rating)} {a.myReview.comment ? `- ${a.myReview.comment}` : ''}
                </p>
              )}

              {a.canReview && (
                <div className="card" style={{ marginTop: '.8rem' }}>
                  <strong className="small">Reseña esta consulta</strong>
                  <div className="inline" style={{ margin: '.4rem 0' }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        className={`slot ${review.rating >= n ? 'selected' : ''}`}
                        onClick={() => setReview({ ...review, rating: n })}
                      >
                        {n} ★
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={review.comment}
                    placeholder="Comentario (opcional)"
                    onChange={(e) => setReview({ ...review, comment: e.target.value })}
                  />
                  <button
                    className="btn primary sm"
                    style={{ marginTop: '.5rem' }}
                    onClick={() => sendReview(a.id)}
                    disabled={busy}
                  >
                    Enviar reseña
                  </button>
                </div>
              )}

              {!a.canReview && a.status === 'completada' && !plan?.limits?.reviews && (
                <p className="small muted" style={{ marginTop: '.6rem' }}>
                  Las reseñas son una ventaja del plan Completo.{' '}
                  <Link to="/completar-perfil">Completar perfil</Link>
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {data.waiting?.length > 0 && (
        <div className="card">
          <h3>Lista de espera</h3>
          <div className="list" style={{ marginTop: '.5rem' }}>
            {data.waiting.map((w) => (
              <div className="row" key={w.id}>
                <div>
                  <strong className="small">{w.doctorName}</strong>
                  <div className="meta">
                    {w.specialty} · {formatDate(w.date)}
                  </div>
                </div>
                <span className={`badge ${w.priority > 1 ? 'ok' : 'muted'}`}>
                  Prioridad {w.priority > 1 ? 'preferente' : 'estandar'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {reschedule && (
        <div className="card" style={{ marginTop: '1rem' }}>
          <div className="card-title">
            <h3>Reprogramar con {reschedule.doctor?.fullName}</h3>
            <button className="btn ghost sm" onClick={() => setReschedule(null)}>
              Cerrar
            </button>
          </div>
          {slots.length === 0 ? (
            <div className="empty">No hay huecos libres en tu ventana de reserva.</div>
          ) : (() => {
            const byDay = new Map();
            for (const s of slots) {
              if (!s.available) continue;
              if (!byDay.has(s.date)) byDay.set(s.date, []);
              byDay.get(s.date).push(s);
            }
            const days = [...byDay.entries()].slice(0, 10);
            const [activeDate, activeSlots] = days[rescheduleDay] || days[0] || [null, []];
            return (
              <div className="stack">
                <div>
                  <div className="muted small" style={{ marginBottom: '.35rem' }}>
                    Elige el dia
                  </div>
                  <div className="slots">
                    {days.map(([date], i) => (
                      <button
                        key={date}
                        className={`slot ${date === activeDate ? 'selected' : ''}`}
                        onClick={() => setRescheduleDay(i)}
                      >
                        {formatDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}
                      </button>
                    ))}
                  </div>
                </div>
                {activeDate && (
                  <div>
                    <div className="muted small" style={{ marginBottom: '.35rem' }}>
                      {formatDateLong(activeDate)}
                    </div>
                    <div className="slots">
                      {activeSlots.map((x) => (
                        <button
                          key={x.time}
                          className={`slot ${pick?.date === x.date && pick?.time === x.time ? 'selected' : ''}`}
                          onClick={() => setPick({ date: x.date, time: x.time })}
                        >
                          {formatTime(x.time)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <button className="btn primary" onClick={confirmReschedule} disabled={busy || !pick}>
                  Confirmar cambio
                </button>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
