import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '@medicitas/shared/api.js';
import { formatDate, formatTime, initials } from '@medicitas/shared/ui.js';

export default function Patients() {
  const [params, setParams] = useSearchParams();
  const [patients, setPatients] = useState([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/doctor/appointments?scope=all')
      .then((d) => {
        const map = new Map();
        for (const a of d.appointments || []) {
          const p = a.patient;
          if (!p) continue;
          const prev = map.get(p.id);
          if (!prev || a.date > prev.date) {
            map.set(p.id, { ...p, lastDate: a.date, visits: (prev?.visits || 0) + 1 });
          } else {
            prev.visits += 1;
          }
        }
        setPatients([...map.values()].sort((a, b) => b.lastDate.localeCompare(a.lastDate)));
      })
      .catch(() => setPatients([]))
      .finally(() => setLoading(false));
  }, []);

  const openPatient = (id) => {
    setSelected(id);
    setDetail(null);
    api.get(`/doctor/patients/${id}`).then(setDetail).catch(() => setDetail(null));
  };

  useEffect(() => {
    const pid = params.get('paciente');
    if (pid) openPatient(pid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(
    () =>
      patients.filter((p) =>
        `${p.fullName} ${p.email ?? ''}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [patients, query],
  );

  const closeDetail = () => {
    setSelected(null);
    setDetail(null);
    params.delete('paciente');
    setParams(params, { replace: true });
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Pacientes</h1>
          <p>
            Solo ves los datos completos de las familias que han completado el perfil de su hijo/a. Las demás
            aparecen con los datos ocultos.
          </p>
        </div>
        <div className="field" style={{ maxWidth: 260 }}>
          <input
            placeholder="Buscar familia o niño/a..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="loading">Cargando pacientes...</div>
      ) : filtered.length === 0 ? (
        <div className="empty">Todavía no tienes pacientes.</div>
      ) : (
        <div className="list">
          {filtered.map((p) => (
            <button
              key={p.id}
              className="row"
              style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
              onClick={() => openPatient(p.id)}
            >
              <span className="avatar">{initials(p.fullName)}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="inline">
                  <strong>{p.fullName}</strong>
                  {p.restricted ? (
                    <span className="badge warn">Perfil basico</span>
                  ) : (
                    <span className="badge ok">Perfil completo</span>
                  )}
                </div>
                <div className="meta">
                  {p.visits} visita(s) · ultima {formatDate(p.lastDate)}
                </div>
              </div>
              <span className="btn sm ghost">Ver ficha</span>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div className="card">
          <div className="card-title">
            <h3>Ficha del niño/a</h3>
            <button className="btn sm ghost" onClick={closeDetail}>
              Cerrar
            </button>
          </div>
          {!detail ? (
            <div className="loading">Cargando ficha...</div>
          ) : (
            <div className="grid cols-2" style={{ alignItems: 'start' }}>
              <div>
                <div className="inline" style={{ marginBottom: '.6rem' }}>
                  <span className="avatar lg">{initials(detail.patient.fullName)}</span>
                  <div>
                    <strong>{detail.patient.fullName}</strong>
                    <div className="muted small">
                      {detail.patient.restricted ? 'Perfil basico' : 'Perfil completo'}
                    </div>
                  </div>
                </div>

                {detail.patient.restricted && (
                  <div className="alert warn">{detail.patient.restrictedReason}</div>
                )}

                <div className="kv">
                  <span className="k">Edad</span>
                  <span className="v">{detail.patient.age ?? 'Sin dato'}</span>
                </div>
                <div className="kv">
                  <span className="k">Teléfono</span>
                  <span className="v">{detail.patient.phone}</span>
                </div>
                <div className="kv">
                  <span className="k">Email</span>
                  <span className="v">{detail.patient.email}</span>
                </div>
                {detail.patient.canSeeMedicalRecord ? (
                  <>
                    <div className="kv">
                      <span className="k">DNI</span>
                      <span className="v">{detail.patient.dni || '-'}</span>
                    </div>
                    <div className="kv">
                      <span className="k">Grupo sanguineo</span>
                      <span className="v">{detail.patient.bloodType || '-'}</span>
                    </div>
                    <div className="kv">
                      <span className="k">Alergias</span>
                      <span className="v">{detail.patient.allergies || 'Ninguna'}</span>
                    </div>
                    <div className="kv">
                      <span className="k">Antecedentes</span>
                      <span className="v">{detail.patient.conditions || 'Ninguno'}</span>
                    </div>
                    <div className="kv">
                      <span className="k">Medicacion</span>
                      <span className="v">{detail.patient.medications || 'Ninguna'}</span>
                    </div>
                    <div className="kv">
                      <span className="k">Seguro</span>
                      <span className="v">{detail.patient.insurance || '-'}</span>
                    </div>
                    <div className="kv">
                      <span className="k">Contacto de emergencia</span>
                      <span className="v">
                        {detail.patient.emergencyContact?.name || '-'}
                        {detail.patient.emergencyContact?.phone
                          ? ` · ${detail.patient.emergencyContact.phone}`
                          : ''}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="alert info">
                    El historial médico de este niño/a está oculto porque la familia se registró con datos
                    basicos.
                  </div>
                )}
              </div>

              <div>
                <h4>Historial de citas</h4>
                <div className="list" style={{ marginTop: '.5rem' }}>
                  {detail.history.length === 0 && (
                    <div className="muted small">Sin citas registradas.</div>
                  )}
                  {detail.history.map((h) => (
                    <div className="row" key={h.id}>
                      <div>
                        <strong className="small">{formatDate(h.date)}</strong>
                        <div className="meta">
                          {formatTime(h.startTime)} · {h.status} · {h.mode === 'video' ? 'Video' : 'Presencial'}
                        </div>
                        {h.reason && <div className="meta">Motivo: {h.reason}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
