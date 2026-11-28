import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, qs } from '@medicitas/shared/api.js';
import { useAuth } from '../auth.jsx';
import {
  formatDate,
  formatTime,
  formatDistance,
  statusLabel,
  statusTone,
  initials,
} from '@medicitas/shared/ui.js';
import { APPOINTMENT_STATUS } from '@medicitas/shared';
import { Icon } from '@medicitas/shared/icons.jsx';

const LOCATION_KEY = 'pediatrilink:search-location';

function savedLocation() {
  try {
    const value = JSON.parse(localStorage.getItem(LOCATION_KEY) || 'null');
    return Number.isFinite(value?.lat) && Number.isFinite(value?.lng) ? value : null;
  } catch {
    return null;
  }
}

export default function Dashboard() {
  const { user, plan } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reference] = useState(savedLocation);
  const [nearby, setNearby] = useState([]);
  const [nearbyLoading, setNearbyLoading] = useState(true);

  useEffect(() => {
    api
      .get('/appointments/mine?scope=all')
      .then((d) => setData(d))
      .catch(() => setData({ appointments: [], waiting: [] }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const params = { sort: reference ? 'distance' : 'rating' };
    if (reference) {
      params.lat = reference.lat;
      params.lng = reference.lng;
    }
    let alive = true;
    api
      .get(`/doctors${qs(params)}`)
      .then((d) => {
        if (alive) setNearby((d.doctors || []).slice(0, 2));
      })
      .catch(() => {
        if (alive) setNearby([]);
      })
      .finally(() => {
        if (alive) setNearbyLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [reference]);

  if (loading) return <div className="loading">Cargando tus citas...</div>;

  const appointments = data?.appointments || [];
  const upcoming = appointments.filter((a) => a.status === 'pendiente' || a.status === 'confirmada');
  const past = appointments.filter((a) => !['pendiente', 'confirmada'].includes(a.status));

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Hola, {user?.fullName?.split(' ')[0]}</h1>
          <p>La salud de tu hijo/a, en un solo sitio.</p>
        </div>
        <div className="btn-row">
          <Link className="btn primary" to="/buscar">
            Reservar cita
          </Link>
        </div>
      </div>

      {user?.plan !== 'completo' && (
        <div className="alert warn">
          Estás en el plan <strong>Básico</strong>: reservas hasta 7 días vista, 2 citas activas, sin
          videoconsulta ni chat.{' '}
          <Link to="/completar-perfil">Completa el perfil de tu hijo/a</Link> para desbloquear todo.
        </div>
      )}

      <div className="grid cols-4">
        <div className="card stat">
          <span className="stat-icon">
            <Icon name="calendar" />
          </span>
          <span className="value">{upcoming.length}</span>
          <span className="label">Citas activas</span>
        </div>
        <div className="card stat">
          <span className="stat-icon">
            <Icon name="clock" />
          </span>
          <span className="value">{past.length}</span>
          <span className="label">Citas pasadas ({plan?.limits.historyMonths} meses)</span>
        </div>
        <div className="card stat">
          <span className="stat-icon">
            <Icon name="users" />
          </span>
          <span className="value">{data?.waiting?.length || 0}</span>
          <span className="label">En lista de espera</span>
        </div>
        <div className="card stat">
          <span className="stat-icon">
            <Icon name="sparkles" />
          </span>
          <span className="value">{plan?.label}</span>
          <span className="label">Tu plan</span>
        </div>
      </div>

      <div className="grid cols-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-title">
            <h3>Proximas citas</h3>
            <Link className="btn sm ghost" to="/citas">
              Ver todas
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <div className="empty">
              No tienes citas activas.{' '}
              <Link to="/buscar">Buscar un pediatra</Link>
            </div>
          ) : (
            <div className="list">
              {upcoming.slice(0, 4).map((a) => (
                <div className="row" key={a.id}>
                  <div className="inline">
                    <span className="avatar">{initials(a.doctor?.fullName)}</span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>{a.doctor?.fullName}</div>
                      <div className="meta">
                        {a.doctor?.specialty} · {formatDate(a.date)} a las {formatTime(a.startTime)}{a.room ? ` · ${a.room.name}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="inline">
                    <span className={`badge ${statusTone(a.status, APPOINTMENT_STATUS)}`}>
                      {statusLabel(a.status, APPOINTMENT_STATUS)}
                    </span>
                    <span className="badge muted">{a.mode === 'video' ? 'Video' : 'Presencial'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="stack">
          <div className="card nearby-card">
            <div className="card-title">
              <h3>Pediatras cerca de ti</h3>
              <Link className="btn sm ghost" to="/buscar">
                Ver mapa
              </Link>
            </div>
            <p className="muted small nearby-subtitle">
              {reference
                ? `Ordenados por cercanía a ${reference.label || 'tu ubicación'}.`
                : 'Elige tu ubicación en el buscador para ver quién está más cerca.'}
            </p>
            {nearbyLoading ? (
              <div className="loading small">Buscando pediatras...</div>
            ) : nearby.length === 0 ? (
              <div className="empty small">
                No hay pediatras disponibles ahora mismo. Prueba de nuevo desde el buscador.
              </div>
            ) : (
              <div className="nearby-list">
                {nearby.map((d) => (
                  <div className="nearby-item" key={d.id}>
                    <span className="avatar">{initials(d.fullName)}</span>
                    <div className="nearby-info">
                      <Link to={`/doctor/${d.id}`}>{d.fullName}</Link>
                      <div className="meta">{d.specialty || 'Pediatría'}</div>
                      <div className="inline nearby-badges">
                        {d.distanceKm !== null ? (
                          <span className="badge info">
                            <Icon name="mapPin" /> {formatDistance(d.distanceKm)}
                          </span>
                        ) : (
                          <span className="badge muted">Recomendado</span>
                        )}
                        <span className="badge warn">
                          <span aria-hidden="true">★</span>{' '}
                          {d.rating ? Number(d.rating).toFixed(1) : 'Sin reseñas'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Link className="btn primary block sm" to="/buscar">
              Buscar y ver en el mapa
            </Link>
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
            <p className="muted small">
              {user?.plan === 'completo'
                ? 'Tienes desbloqueados todos los beneficios de la plataforma.'
                : 'Te faltan los datos del niño/a para pasar al plan Completo.'}
            </p>
            {user?.plan !== 'completo' && (
              <button className="btn primary block sm" onClick={() => navigate('/completar-perfil')}>
                Completar perfil
              </button>
            )}
          </div>

          <div className="card">
            <h3>Recordatorio de privacidad</h3>
            <p className="muted small">
              {user?.plan === 'completo'
                ? 'Los pediatras ven el historial de tu hijo/a porque el perfil es Completo.'
                : 'Con el plan Básico los pediatras solo ven los datos básicos de tu hijo/a: su historial médico no se comparte.'}
            </p>
            <Link className="btn sm ghost" to="/beneficios">
              Comparar planes
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
