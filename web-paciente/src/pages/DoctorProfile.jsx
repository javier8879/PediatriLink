import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, qs } from '@medicitas/shared/api.js';
import { useAuth } from '../auth.jsx';
import { formatDate, formatTime, formatDateLong, formatDistance, initials } from '@medicitas/shared/ui.js';
import { Icon } from '@medicitas/shared/icons.jsx';
import DoctorMap from '../components/DoctorMap.jsx';

const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado'];

function savedLocation() {
  try {
    const value = JSON.parse(localStorage.getItem('pediatrilink:search-location') || 'null');
    return Number.isFinite(value?.lat) && Number.isFinite(value?.lng) ? value : null;
  } catch {
    return null;
  }
}

export default function DoctorProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, plan } = useAuth();
  const [data, setData] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selected, setSelected] = useState(null);
  const [mode, setMode] = useState('presencial');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);

  const windowDays = plan?.limits?.bookingWindowDays ?? 7;
  const reference = savedLocation();

  useEffect(() => {
    const params = reference ? qs({ lat: reference.lat, lng: reference.lng }) : '';
    api.get(`/doctors/${id}${params}`).then(setData).catch(() => setData(null));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const from = new Date().toISOString().slice(0, 10);
    const to = new Date(Date.now() + windowDays * 86400000).toISOString().slice(0, 10);
    api
      .get(`/doctors/${id}/slots?from=${from}&to=${to}`)
      .then((d) => setSlots(d.slots || []))
      .catch(() => setSlots([]));
  }, [id, windowDays]);

  const byDay = useMemo(() => {
    const map = new Map();
    for (const s of slots) {
      if (!map.has(s.date)) map.set(s.date, []);
      map.get(s.date).push(s);
    }
    return [...map.entries()];
  }, [slots]);

  const [dayIndex, setDayIndex] = useState(0);
  const [visibleDays, setVisibleDays] = useState(14);
  const days = byDay.slice(0, visibleDays);
  const activeDay = days[Math.min(dayIndex, days.length - 1)];

  useEffect(() => {
    if (dayIndex > days.length - 1) setDayIndex(Math.max(days.length - 1, 0));
  }, [days.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const book = async () => {
    setError('');
    setOk('');
    if (!selected) {
      setError('Selecciona fecha y hora.');
      return;
    }
    setBusy(true);
    try {
      const res = await api.post('/appointments', {
        doctorId: Number(id),
        date: selected.date,
        time: selected.time,
        mode,
        reason,
      });
      setOk(res.message);
      setSelected(null);
      setReason('');
      setTimeout(() => navigate('/citas'), 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <div className="loading">Cargando doctor...</div>;

  const doctor = data.doctor;
  const canVideo = plan?.limits?.videoCall && doctor.videoCall;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <button className="btn ghost sm" onClick={() => navigate('/buscar')}>
            ← Volver al buscador
          </button>
          <h1 style={{ marginTop: '.5rem' }}>{doctor.fullName}</h1>
          <p>
            {doctor.specialty}
            {doctor.yearsExperience ? ` · ${doctor.yearsExperience} anos de experiencia` : ''}
          </p>
        </div>
        <div className="right">
          <div style={{ fontWeight: 700, fontSize: '1.2rem' }}>
            {doctor.rating ? `${doctor.rating.toFixed(1)} ★` : 'Sin resenas'}
          </div>
          <div className="muted small">{doctor.reviewCount} resenas</div>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {ok && <div className="alert ok">{ok}</div>}

      <div className="grid cols-2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <div className="card">
            <div className="doctor-head">
              <span className="avatar lg">{initials(doctor.fullName)}</span>
              <div>
                <h3>{doctor.fullName}</h3>
                <div className="muted small">{doctor.specialty}</div>
                <div className="inline" style={{ marginTop: '.4rem' }}>
                  {doctor.plan === 'completo' && <span className="badge ok">Perfil verificado</span>}
                  {doctor.distanceKm !== null && (
                    <span className="badge info">
                      <Icon name="mapPin" /> {formatDistance(doctor.distanceKm)} de ti
                    </span>
                  )}
                  {doctor.videoCall && <span className="badge info">Videoconsulta</span>}
                  {doctor.consultationPrice > 0 && (
                    <span className="badge muted">{doctor.consultationPrice} EUR</span>
                  )}
                </div>
              </div>
            </div>
            {doctor.bio && <p style={{ marginTop: '.8rem' }}>{doctor.bio}</p>}

            <div className="kv">
              <span className="k">Clinica</span>
              <span className="v">{doctor.clinicName || 'Sin indicar'}</span>
            </div>
            <div className="kv">
              <span className="k">Direccion</span>
              <span className="v">{doctor.clinicAddress || 'Sin indicar'}</span>
            </div>
            {doctor.secondClinicAddress && (
              <div className="kv">
                <span className="k">Segunda clinica</span>
                <span className="v">{doctor.secondClinicAddress}</span>
              </div>
            )}
            {doctor.languages.length > 0 && (
              <div className="kv">
                <span className="k">Idiomas</span>
                <span className="v">{doctor.languages.join(', ')}</span>
              </div>
            )}
            {doctor.subSpecialties.length > 0 && (
              <div className="kv">
                <span className="k">Especialidad</span>
                <span className="v">{doctor.subSpecialties.join(', ')}</span>
              </div>
            )}
          </div>

          {doctor.latitude !== null && doctor.longitude !== null && (
            <div className="card">
              <div className="card-title">
                <h3>Ubicación del consultorio</h3>
                {doctor.distanceKm !== null && (
                  <span className="badge info">{formatDistance(doctor.distanceKm)} de ti</span>
                )}
              </div>
              <DoctorMap
                compact
                doctors={[
                  {
                    ...doctor,
                    distanceLabel: doctor.distanceKm !== null ? formatDistance(doctor.distanceKm) : '',
                  },
                ]}
                center={reference ? [reference.lat, reference.lng] : null}
                height={280}
              />
              <p className="muted small" style={{ marginTop: '.7rem' }}>
                {doctor.clinicAddress || 'Dirección no indicada'}
                {doctor.city ? ` · ${doctor.city}` : ''}
              </p>
              <a
                className="btn ghost sm"
                href={`https://www.google.com/maps/search/?api=1&query=${doctor.latitude},${doctor.longitude}`}
                target="_blank"
                rel="noreferrer"
              >
                <Icon name="mapPin" /> Cómo llegar
              </a>
            </div>
          )}

          <div className="card">
            <h3>Horario habitual</h3>
            <div className="list" style={{ marginTop: '.5rem' }}>
              {(data.availability || []).length === 0 && (
                <div className="muted small">Este doctor todavia no ha publicado agenda.</div>
              )}
              {(data.availability || []).map((a) => (
                <div className="kv" key={a.id}>
                  <span className="k">{WEEKDAYS[a.weekday]}</span>
                  <span className="v">
                    {a.start_time} - {a.end_time} · huecos de {a.slot_minutes} min
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h3>Resenas</h3>
            <div className="list" style={{ marginTop: '.5rem' }}>
              {(data.reviews || []).length === 0 && (
                <div className="muted small">
                  Todavia no hay resenas. Los pacientes con plan Completo pueden resenar.
                </div>
              )}
              {(data.reviews || []).map((r) => (
                <div className="row" key={r.id}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{'★'.repeat(r.rating)}</div>
                    <div className="meta">{r.patientName}</div>
                  </div>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    {r.comment || <span className="muted small">Sin comentario</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card" style={{ position: 'sticky', top: '1rem' }}>
          <h3>Reservar cita</h3>
          <p className="muted small">
            Ventana de reserva de tu plan: {windowDays} dias.
            {plan?.limits?.videoCall
              ? ' Tienes videoconsulta habilitada.'
              : ' La videoconsulta requiere plan Completo.'}
          </p>

          {byDay.length === 0 ? (
            <div className="empty">
              No hay huecos disponibles en tu ventana de reserva.{' '}
              {user?.plan !== 'completo' && (
                <Link to="/completar-perfil">Amplia tu ventana completando el perfil</Link>
              )}
            </div>
          ) : (
            <div className="stack">
              <div>
                <div className="muted small" style={{ marginBottom: '.35rem' }}>
                  Elige el dia
                </div>
                <div className="slots">
                  {days.map(([date], i) => (
                    <button
                      key={date}
                      className={`slot ${i === (activeDay ? days.indexOf(activeDay) : 0) ? 'selected' : ''}`}
                      onClick={() => setDayIndex(i)}
                    >
                      {formatDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}
                    </button>
                  ))}
                  {byDay.length > visibleDays && (
                    <button className="slot" onClick={() => setVisibleDays((v) => v + 14)}>
                      + Mas dias
                    </button>
                  )}
                </div>
              </div>

              {activeDay && (
                <div>
                  <div className="muted small" style={{ marginBottom: '.35rem' }}>
                    {formatDateLong(activeDay[0])}
                  </div>
                  <div className="slots">
                    {activeDay[1].map((s) => (
                      <button
                        key={s.time}
                        className={`slot ${selected?.date === s.date && selected?.time === s.time ? 'selected' : ''}`}
                        disabled={!s.available}
                        title={s.available ? 'Disponible' : 'Agota el limite diario del doctor'}
                        onClick={() => setSelected({ date: s.date, time: s.time })}
                      >
                        {formatTime(s.time)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="field" style={{ marginTop: '1rem' }}>
            <label htmlFor="mode">Modalidad</label>
            <select id="mode" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="presencial">Presencial</option>
              <option value="video" disabled={!canVideo}>
                Videoconsulta {canVideo ? '' : '(requiere plan Completo)'}
              </option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="reason">Motivo de la consulta</label>
            <textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Describe brevemente tus sintomas..."
            />
          </div>

          <button className="btn primary block" onClick={book} disabled={busy || !selected}>
            {busy ? 'Enviando...' : selected ? `Reservar ${formatDate(selected.date)} ${formatTime(selected.time)}` : 'Selecciona un hueco'}
          </button>
        </div>
      </div>
    </div>
  );
}
