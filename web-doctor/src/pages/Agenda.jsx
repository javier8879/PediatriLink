import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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

const FILTERS = [
  { id: 'today', label: 'Hoy' },
  { id: 'pending', label: 'Pendientes' },
  { id: 'upcoming', label: 'Proximas' },
  { id: 'past', label: 'Historicas' },
  { id: 'all', label: 'Todas' },
];

export default function Agenda() {
  const { plan } = useAuth();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('upcoming');
  const [appointments, setAppointments] = useState([]);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const [openNotes, setOpenNotes] = useState(null);
  const [notes, setNotes] = useState({ diagnosis: '', prescription: '', privateNote: '' });

  const load = () =>
    api
      .get(`/doctor/appointments?scope=${filter}`)
      .then((d) => setAppointments(d.appointments || []))
      .catch(() => setAppointments([]));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const act = async (id, action, reason) => {
    setError('');
    setOk('');
    setBusy(true);
    try {
      const res = await api.patch(`/doctor/appointments/${id}`, { action, reason });
      setOk(res.message);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openNote = (a) => {
    setOpenNotes(a.id);
    setNotes({
      diagnosis: a.notes?.diagnosis || '',
      prescription: a.notes?.prescription || '',
      privateNote: a.notes?.privateNote || '',
    });
  };

  const saveNotes = async (id) => {
    setBusy(true);
    setError('');
    try {
      const res = await api.put(`/doctor/appointments/${id}/notes`, notes);
      setOk(res.message);
      setOpenNotes(null);
      load();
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
          <h1>Agenda</h1>
          <p>Gestiona las citas de tus pacientes.</p>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {ok && <div className="alert ok">{ok}</div>}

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

      {appointments.length === 0 ? (
        <div className="empty">No hay citas en esta vista.</div>
      ) : (
        <div className="list">
          {appointments.map((a) => (
            <div className="card" key={a.id}>
              <div className="inline" style={{ alignItems: 'flex-start' }}>
                <span className="avatar lg">{initials(a.patient?.fullName)}</span>
                <div style={{ flex: 1, minWidth: 240 }}>
                  <div className="inline">
                    <h3 style={{ margin: 0 }}>{a.patient?.fullName}</h3>
                    <span className={`badge ${statusTone(a.status, APPOINTMENT_STATUS)}`}>
                      {statusLabel(a.status, APPOINTMENT_STATUS)}
                    </span>
                    {a.mode === 'video' && <span className="badge info">Video</span>}
                    {a.room && <span className="badge info">Consultorio {a.room.name}</span>}
                    {a.patient?.restricted && (
                      <span className="badge warn">Familia con perfil básico</span>
                    )}
                  </div>
                  <div className="muted small">
                    {formatDateLong(a.date)} · {formatTime(a.startTime)} - {formatTime(a.endTime)}
                  </div>
                  {a.reason && (
                    <p className="small" style={{ marginTop: '.4rem' }}>
                      <strong>Motivo:</strong> {a.reason}
                    </p>
                  )}
                  {a.patient?.restricted && (
                    <p className="small muted" style={{ marginTop: '.4rem' }}>
                      {a.patient?.restrictedReason}
                    </p>
                  )}
                  {!a.patient?.restricted && (
                    <div className="kv" style={{ marginTop: '.4rem' }}>
                      <span className="k">Contacto</span>
                      <span className="v">
                        {a.patient?.phone} · {a.patient?.email}
                      </span>
                    </div>
                  )}
                  {a.patient?.allergies && (
                    <div className="kv">
                      <span className="k">Alergias</span>
                      <span className="v">{a.patient.allergies}</span>
                    </div>
                  )}
                  {a.patient?.conditions && (
                    <div className="kv">
                      <span className="k">Antecedentes</span>
                      <span className="v">{a.patient.conditions}</span>
                    </div>
                  )}
                </div>

                <div className="btn-row right">
                  {a.status === 'pendiente' && (
                    <>
                      <button className="btn sm success" disabled={busy} onClick={() => act(a.id, 'confirm')}>
                        Confirmar
                      </button>
                      <button className="btn sm danger" disabled={busy} onClick={() => act(a.id, 'reject')}>
                        Rechazar
                      </button>
                    </>
                  )}
                  {a.status === 'confirmada' && (
                    <>
                      <button className="btn sm success" disabled={busy} onClick={() => act(a.id, 'complete')}>
                        Completar
                      </button>
                      <button className="btn sm" disabled={busy} onClick={() => act(a.id, 'no_show')}>
                        No asistio
                      </button>
                    </>
                  )}
                  {['pendiente', 'confirmada'].includes(a.status) && (
                    <button className="btn sm danger" disabled={busy} onClick={() => act(a.id, 'cancel')}>
                      Cancelar
                    </button>
                  )}
                  <button className="btn sm" onClick={() => openNote(a)}>
                    Notas
                  </button>
                  <button
                    className="btn sm ghost"
                    onClick={() => navigate(`/pacientes?paciente=${a.patient?.id}`)}
                  >
                    Ficha
                  </button>
                </div>
              </div>

              {a.notes?.diagnosis && openNotes !== a.id && (
                <div className="card" style={{ marginTop: '.8rem', background: 'rgba(110,231,200,.06)' }}>
                  <strong className="small">Informe publicado</strong>
                  {a.notes.diagnosis && <p className="small">Diagnostico: {a.notes.diagnosis}</p>}
                  {a.notes.prescription && <p className="small">Receta: {a.notes.prescription}</p>}
                </div>
              )}

              {openNotes === a.id && (
                <div className="card" style={{ marginTop: '.8rem' }}>
                  <div className="field">
                    <label htmlFor={`dg-${a.id}`}>Diagnostico (visible para el paciente)</label>
                    <input
                      id={`dg-${a.id}`}
                      value={notes.diagnosis}
                      onChange={(e) => setNotes({ ...notes, diagnosis: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`pr-${a.id}`}>Receta (visible para el paciente)</label>
                    <textarea
                      id={`pr-${a.id}`}
                      value={notes.prescription}
                      onChange={(e) => setNotes({ ...notes, prescription: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`pn-${a.id}`}>Nota privada (solo tu)</label>
                    <textarea
                      id={`pn-${a.id}`}
                      value={notes.privateNote}
                      onChange={(e) => setNotes({ ...notes, privateNote: e.target.value })}
                    />
                  </div>
                  <div className="btn-row">
                    <button className="btn primary sm" disabled={busy} onClick={() => saveNotes(a.id)}>
                      Guardar notas
                    </button>
                    <button className="btn ghost sm" onClick={() => setOpenNotes(null)}>
                      Cerrar
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!plan?.limits?.chat && (
        <div className="alert info">
          El chat con pacientes es una ventaja del plan Completo. Verifica tu perfil para activarlo.
        </div>
      )}
    </div>
  );
}
