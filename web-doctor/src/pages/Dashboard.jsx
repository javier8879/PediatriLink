import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '@medicitas/shared/api.js';
import { useAuth } from '../auth.jsx';
import { formatDate, formatTime, statusLabel, statusTone, initials } from '@medicitas/shared/ui.js';
import { APPOINTMENT_STATUS } from '@medicitas/shared';
import { Icon } from '@medicitas/shared/icons.jsx';

export default function Dashboard() {
  const { user, plan, profile } = useAuth();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/doctor/appointments?scope=all').catch(() => ({ appointments: [] })),
      api.get('/doctor/stats').catch(() => null),
    ])
      .then(([a, s]) => {
        setAppointments(a.appointments || []);
        setStats(s);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading">Cargando tu panel...</div>;

  const today = new Date().toISOString().slice(0, 10);
  const todayList = appointments.filter((a) => a.date === today);
  const pending = appointments.filter((a) => a.status === 'pendiente');
  const upcoming = appointments
    .filter((a) => a.date >= today && ['pendiente', 'confirmada'].includes(a.status))
    .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));

  const gated = stats?.gated;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Panel del pediatra</h1>
          <p>
            {profile?.specialty || 'Pediatra'} · {formatDate(today, { weekday: 'long' })}
          </p>
        </div>
        <div className="btn-row">
          <button className="btn primary" onClick={() => navigate('/horario')}>
            Publicar horario
          </button>
        </div>
      </div>

      {user?.plan !== 'completo' && (
        <div className="alert warn">
          Estás en el plan <strong>Básico</strong>: máximo 3 citas al día y huecos de 60 minutos.{' '}
          <Link to="/completar-perfil">Verifica tu colegiación</Link> para desbloquear la agenda
          completa.
        </div>
      )}

      <div className="grid cols-4">
        <div className="card stat">
          <span className="stat-icon">
            <Icon name="calendar" />
          </span>
          <span className="value">{todayList.length}</span>
          <span className="label">Citas de hoy</span>
        </div>
        <div className="card stat">
          <span className="stat-icon">
            <Icon name="clock" />
          </span>
          <span className="value">{pending.length}</span>
          <span className="label">Solicitudes pendientes</span>
        </div>
        <div className="card stat">
          <span className="stat-icon">
            <Icon name="users" />
          </span>
          <span className="value">{gated ? '—' : stats?.stats?.patients ?? 0}</span>
          <span className="label">Pacientes atendidos</span>
        </div>
        <div className="card stat">
          <span className="stat-icon">
            <Icon name="star" />
          </span>
          <span className="value">{gated ? '—' : (stats?.stats?.rating ?? 0).toFixed(1)}</span>
          <span className="label">Valoracion media</span>
        </div>
      </div>

      <div className="grid cols-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-title">
            <h3>Agenda de hoy</h3>
            <Link className="btn sm ghost" to="/agenda">
              Ver agenda
            </Link>
          </div>
          {todayList.length === 0 ? (
            <div className="empty">No tienes citas para hoy.</div>
          ) : (
            <div className="list">
              {todayList.map((a) => (
                <div className="row" key={a.id}>
                  <div className="inline">
                    <span className="avatar">{initials(a.patient?.fullName)}</span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>
                        {formatTime(a.startTime)} · {a.patient?.fullName}
                      </div>
                      <div className="meta">
                        {a.mode === 'video' ? 'Videoconsulta' : 'Presencial'}
                        {a.room ? ` · ${a.room.name}` : ''}
                        {a.reason ? ` · ${a.reason}` : ''}
                      </div>
                    </div>
                  </div>
                  <span className={`badge ${statusTone(a.status, APPOINTMENT_STATUS)}`}>
                    {statusLabel(a.status, APPOINTMENT_STATUS)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-title">
              <h3>Solicitudes por confirmar</h3>
              <Link className="btn sm ghost" to="/agenda">
                Gestionar
              </Link>
            </div>
            {pending.length === 0 ? (
              <div className="muted small">No hay solicitudes pendientes.</div>
            ) : (
              <div className="list">
                {pending.slice(0, 5).map((a) => (
                  <div className="row" key={a.id}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{a.patient?.fullName}</div>
                      <div className="meta">
                        {formatDate(a.date)} · {formatTime(a.startTime)}
                        {a.patient?.restricted && ' · perfil basico'}
                      </div>
                    </div>
                    <span className="badge warn">Pendiente</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h3>Proximas citas</h3>
            {upcoming.length === 0 ? (
              <div className="muted small">No hay citas programadas.</div>
            ) : (
              <div className="list" style={{ marginTop: '.5rem' }}>
                {upcoming.slice(0, 4).map((a) => (
                  <div className="kv" key={a.id}>
                    <span className="k">
                      {formatDate(a.date)} · {formatTime(a.startTime)}
                    </span>
                    <span className="v">{a.patient?.fullName}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h3>Tu nivel actual</h3>
            <div className="inline" style={{ marginBottom: '.6rem' }}>
              <span className={`badge ${user?.plan === 'completo' ? 'ok' : 'muted'}`}>
                {plan?.label}
              </span>
              <span className="muted small">{plan?.tagline}</span>
            </div>
            <div className="progress" style={{ marginBottom: '.6rem' }}>
              <span style={{ width: user?.plan === 'completo' ? '100%' : '35%' }} />
            </div>
            <Link className="btn sm ghost" to="/beneficios">
              Comparar planes
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
