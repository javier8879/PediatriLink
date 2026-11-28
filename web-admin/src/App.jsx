import { useCallback, useEffect, useState } from 'react';
import { adminApi, getAdminKey, setAdminKey } from './api.js';
import { Icon } from '@medicitas/shared/icons.jsx';
import { formatDateLong, formatTime, todayISO } from '@medicitas/shared/ui.js';
import { APPOINTMENT_STATUS, SPECIALTIES } from '@medicitas/shared';

const EMPTY_ROOM = {
  name: '',
  site: '',
  floor: '',
  specialty: '',
  capacity: 1,
  active: true,
};

function Stat({ icon, value, label }) {
  return (
    <div className="card stat">
      <span className="stat-icon">
        <Icon name={icon} />
      </span>
      <span className="value">{value}</span>
      <span className="label">{label}</span>
    </div>
  );
}

function Login({ initialError, onEnter }) {
  const [key, setKey] = useState('');
  const [error, setError] = useState(initialError || '');

  const submit = (event) => {
    event.preventDefault();
    if (!key.trim()) {
      setError('Escribe la clave de administracion.');
      return;
    }
    setError('');
    onEnter(key.trim());
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="brand" style={{ marginBottom: '.9rem' }}>
          <span className="logo">P</span>
          <span>PediatriLink</span>
        </div>
        <h2>Panel de administración</h2>
        <p className="muted small">Consultorios, ocupación y asignación de citas pediátricas.</p>

        {error && <div className="alert error">{error}</div>}

        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="admin-key">Clave de administración</label>
            <input
              id="admin-key"
              type="password"
              value={key}
              autoFocus
              placeholder="••••••••"
              onChange={(event) => setKey(event.target.value)}
            />
          </div>
          <button className="btn primary block">Entrar</button>
        </form>

        <p className="muted small" style={{ marginTop: '.9rem' }}>
          Clave demo: <code>pediatrilink-admin</code>. Se cambia con{' '}
          <code>MEDICITAS_ADMIN_KEY</code>.
        </p>
      </div>
    </div>
  );
}

function Dashboard({ onLogout, onUnauthorized }) {
  const [date, setDate] = useState(todayISO());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('resumen');
  const [roomForm, setRoomForm] = useState(EMPTY_ROOM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminApi.overview(date));
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized(err.message);
        return;
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [date, onUnauthorized]);

  useEffect(() => {
    load();
  }, [load]);

  const cancelEdit = () => {
    setEditingId(null);
    setRoomForm(EMPTY_ROOM);
  };

  const editRoom = (room) => {
    setEditingId(room.id);
    setRoomForm({
      name: room.name,
      site: room.site,
      floor: room.floor || '',
      specialty: room.specialty || '',
      capacity: room.capacity || 1,
      active: room.active,
    });
    document.getElementById('room-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const submitRoom = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingId) await adminApi.updateRoom(editingId, roomForm);
      else await adminApi.createRoom(roomForm);
      cancelEdit();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleRoom = async (room) => {
    setError('');
    try {
      await adminApi.updateRoom(room.id, { ...room, active: !room.active });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const assign = async (appointment, roomId) => {
    setError('');
    try {
      await adminApi.assignRoom(appointment.id, roomId);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <header className="admin-header">
        <div className="admin-header-inner">
          <div className="brand">
            <span className="logo sm">P</span>
            <div>
              <div>PediatriLink</div>
              <div className="brand-sub">Administración</div>
            </div>
          </div>

          <div className="admin-date">
            <label htmlFor="admin-date" className="muted small">
              Fecha
            </label>
            <input
              id="admin-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
            <button className="btn sm" onClick={load} title="Actualizar">
              <Icon name="refresh" />
            </button>
            <button className="btn sm ghost" onClick={onLogout}>
              <Icon name="logout" />
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="admin-main stack">
        {error && <div className="alert error">{error}</div>}

        {loading && !data ? (
          <div className="loading">Cargando panel...</div>
        ) : data ? (
          <>
            <div className="page-head">
              <div>
                <h1>Consultorios y ocupación</h1>
                <p>{formatDateLong(date)}</p>
              </div>
              <span className="badge warn">
                {data.stats.assigned} {data.stats.assigned === 1 ? 'cita' : 'citas'} con consultorio
              </span>
            </div>

            <div className="grid cols-4">
              <Stat
                icon="mapPin"
                value={`${data.stats.activeRooms}/${data.stats.rooms}`}
                label="Consultorios activos"
              />
              <Stat icon="stethoscope" value={data.stats.doctors} label="Pediatras" />
              <Stat icon="calendar" value={data.stats.appointments} label="Citas del día" />
              <Stat icon="chart" value={`${data.stats.occupancy}%`} label="Asignación" />
            </div>

        <div className="tabs-nav" style={{ marginTop: '.4rem' }}>
          {[
            ['resumen', 'Resumen'],
            ['consultorios', 'Consultorios'],
            ['citas', 'Citas del día'],
          ].map(([id, label]) => (
            <button
              key={id}
              className={tab === id ? 'active' : ''}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

            {tab === 'resumen' && (
              <div className="grid cols-2" style={{ alignItems: 'start' }}>
                <div className="stack">
                  <div className="card">
                    <div className="card-title">
                      <h3>Consultorios</h3>
                      <button className="btn sm ghost" onClick={() => setTab('consultorios')}>
                        Gestionar
                      </button>
                    </div>
                    <div className="room-grid">
                      {data.rooms.map((room) => (
                        <div className="card" key={room.id} style={{ padding: '.9rem' }}>
                          <div className="card-title" style={{ marginBottom: '.35rem' }}>
                            <h3 style={{ fontSize: '.92rem' }}>{room.name}</h3>
                            <span className={`badge ${room.active ? 'ok' : 'muted'}`}>
                              {room.active ? 'Activo' : 'Inactivo'}
                            </span>
                          </div>
                          <div className="muted small">{room.site}</div>
                          <div className="muted small">
                            {room.floor || 'Sin planta'} · {room.specialty || 'Sin especialidad'}
                          </div>
                          <div className="small" style={{ marginTop: '.45rem' }}>
                            {room.appointments.length
                              ? `${room.appointments.length} ${
                                  room.appointments.length === 1 ? 'cita' : 'citas'
                                } este día`
                              : 'Libre todo el día'}
                          </div>
                          {room.appointments.slice(0, 3).map((appointment) => (
                            <div className="kv" key={appointment.id}>
                              <span className="k">{formatTime(appointment.startTime)}</span>
                              <span className="v">{appointment.patient}</span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="card">
                  <h3>Pediatras y citas del día</h3>
                  <div className="list" style={{ marginTop: '.6rem' }}>
                    {data.doctors.map((doctor) => (
                      <div className="row" key={doctor.id}>
                        <div>
                          <strong>{doctor.fullName}</strong>
                          <div className="meta">
                            {doctor.specialty} · plan {doctor.plan}
                          </div>
                        </div>
                        <span className="badge muted">
                          {doctor.appointments} {doctor.appointments === 1 ? 'cita' : 'citas'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'consultorios' && (
              <>
                <form className="card" id="room-form" onSubmit={submitRoom}>
                  <div className="card-title">
                    <h3>{editingId ? 'Editar consultorio' : 'Nuevo consultorio'}</h3>
                    {editingId && (
                      <button type="button" className="btn sm ghost" onClick={cancelEdit}>
                        Cancelar
                      </button>
                    )}
                  </div>

                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="room-name">Nombre</label>
                      <input
                        id="room-name"
                        required
                        value={roomForm.name}
                        placeholder="Consultorio 1"
                        onChange={(event) => setRoomForm({ ...roomForm, name: event.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="room-site">Sede</label>
                      <input
                        id="room-site"
                        required
                        value={roomForm.site}
                        placeholder="Centro Pediátrico Alameda"
                        onChange={(event) => setRoomForm({ ...roomForm, site: event.target.value })}
                      />
                    </div>
                  </div>

                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="room-floor">Planta</label>
                      <input
                        id="room-floor"
                        value={roomForm.floor}
                        placeholder="Planta 1"
                        onChange={(event) => setRoomForm({ ...roomForm, floor: event.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="room-specialty">Especialidad</label>
                      <select
                        id="room-specialty"
                        value={roomForm.specialty}
                        onChange={(event) => setRoomForm({ ...roomForm, specialty: event.target.value })}
                      >
                        <option value="">Todas</option>
                        {SPECIALTIES.map((specialty) => (
                          <option key={specialty} value={specialty}>
                            {specialty}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="room-capacity">Aforo</label>
                      <input
                        id="room-capacity"
                        type="number"
                        min={1}
                        value={roomForm.capacity}
                        onChange={(event) =>
                          setRoomForm({ ...roomForm, capacity: Number(event.target.value) || 1 })
                        }
                      />
                    </div>
                  </div>

                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={roomForm.active}
                      onChange={(event) => setRoomForm({ ...roomForm, active: event.target.checked })}
                    />
                    Consultorio activo
                  </label>

                  <div className="btn-row" style={{ marginTop: '.8rem' }}>
                    <button className="btn primary" disabled={saving}>
                      {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear consultorio'}
                    </button>
                  </div>
                </form>

                <div className="card">
                  <div className="card-title">
                    <h3>Consultorios registrados</h3>
                    <span className="muted small">{data.rooms.length} en total</span>
                  </div>
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Nombre</th>
                          <th>Sede</th>
                          <th>Planta</th>
                          <th>Especialidad</th>
                          <th>Estado</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.rooms.map((room) => (
                          <tr key={room.id}>
                            <td>
                              <strong>{room.name}</strong>
                            </td>
                            <td>{room.site}</td>
                            <td>{room.floor || '—'}</td>
                            <td>{room.specialty || '—'}</td>
                            <td>
                              <span className={`badge ${room.active ? 'ok' : 'muted'}`}>
                                {room.active ? 'Activo' : 'Inactivo'}
                              </span>
                            </td>
                            <td>
                              <div className="actions">
                                <button className="btn sm" onClick={() => editRoom(room)}>
                                  <Icon name="edit" />
                                  Editar
                                </button>
                                <button className="btn sm ghost" onClick={() => toggleRoom(room)}>
                                  {room.active ? 'Desactivar' : 'Activar'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {tab === 'citas' && (
              <div className="card">
                <div className="card-title">
                  <h3>Citas del {formatDateLong(date)}</h3>
                  <span className="badge muted">{data.appointments.length}</span>
                </div>

                {data.appointments.length === 0 ? (
                  <div className="empty">No hay citas para esta fecha.</div>
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Hora</th>
                          <th>Familia / menor</th>
                          <th>Pediatra</th>
                          <th>Modalidad</th>
                          <th>Estado</th>
                          <th>Consultorio</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.appointments.map((appointment) => {
                          const status = APPOINTMENT_STATUS[appointment.status];
                          const rooms = data.rooms.filter(
                            (room) => room.active || room.id === appointment.room?.id,
                          );
                          return (
                            <tr key={appointment.id}>
                              <td>
                                {formatTime(appointment.startTime)} – {formatTime(appointment.endTime)}
                              </td>
                              <td>{appointment.patient.name}</td>
                              <td>{appointment.doctor.name}</td>
                              <td>
                                {appointment.mode === 'video' ? 'Videoconsulta' : 'Presencial'}
                              </td>
                              <td>
                                <span className={`badge ${status?.color || 'muted'}`}>
                                  {status?.label || appointment.status}
                                </span>
                              </td>
                              <td>
                                <select
                                  value={appointment.room?.id || ''}
                                  onChange={(event) =>
                                    assign(
                                      appointment,
                                      event.target.value ? Number(event.target.value) : null,
                                    )
                                  }
                                >
                                  <option value="">Sin asignar</option>
                                  {rooms.map((room) => (
                                    <option key={room.id} value={room.id}>
                                      {room.name} · {room.site}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        ) : null}
      </main>
    </>
  );
}

export default function AdminApp() {
  const [key, setKey] = useState(getAdminKey());
  const [authError, setAuthError] = useState('');

  const enter = useCallback((value) => {
    setAdminKey(value);
    setAuthError('');
    setKey(value);
  }, []);

  const logout = useCallback(() => {
    setAdminKey('');
    setKey('');
  }, []);

  const unauthorized = useCallback((message) => {
    setAuthError(message);
    setAdminKey('');
    setKey('');
  }, []);

  if (!key) {
    return <Login initialError={authError} onEnter={enter} />;
  }

  return <Dashboard onLogout={logout} onUnauthorized={unauthorized} />;
}
