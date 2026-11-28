import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@medicitas/shared/api.js';
import { useAuth } from '../auth.jsx';
import { formatDate } from '@medicitas/shared/ui.js';

export default function Stats() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/doctor/stats')
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading">Cargando metricas...</div>;
  if (!data) return <div className="empty">No se pudieron cargar las metricas.</div>;

  const max = Math.max(1, ...(data.byDay || []).map((d) => d.n));

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Métricas</h1>
          <p>Actividad de los ultimos 30 dias.</p>
        </div>
        <span className={`badge ${data.gated ? 'warn' : 'ok'}`}>
          {data.gated ? 'Plan Básico' : 'Plan Completo'}
        </span>
      </div>

      {data.gated ? (
        <div className="card">
          <h3>Panel de metricas bloqueado</h3>
          <p className="muted">
            El panel de metricas, el grafico de actividad y el desglose de ingresos son
            herramientas del plan <strong>Completo</strong>. Completa tu perfil profesional para
            desbloquearlas.
          </p>
          <Link className="btn primary" to="/completar-perfil">
            Completar perfil
          </Link>
        </div>
      ) : (
        <>
          <div className="grid cols-4">
            <div className="card stat">
              <span className="value">{data.stats.total}</span>
              <span className="label">Citas (30 dias)</span>
            </div>
            <div className="card stat">
              <span className="value">{data.stats.completed}</span>
              <span className="label">Consultas completadas</span>
            </div>
            <div className="card stat">
              <span className="value">{data.stats.pending}</span>
              <span className="label">Pendientes de confirmar</span>
            </div>
            <div className="card stat">
              <span className="value">{data.stats.cancelled}</span>
              <span className="label">Canceladas</span>
            </div>
          </div>

          <div className="grid cols-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <h3>Actividad diaria</h3>
              <div className="stack" style={{ marginTop: '.8rem' }}>
                {(data.byDay || []).length === 0 && (
                  <div className="muted small">Sin actividad en el periodo.</div>
                )}
                {(data.byDay || []).map((d) => (
                  <div key={d.date}>
                    <div className="inline small">
                      <span style={{ minWidth: 96 }}>{formatDate(d.date)}</span>
                      <span className="badge info">{d.n} citas</span>
                    </div>
                    <div className="progress" style={{ marginTop: '.25rem' }}>
                      <span style={{ width: `${(d.n / max) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="stack">
              <div className="card">
                <h3>Ingresos</h3>
                {data.earnings ? (
                  <>
                    <div className="stat">
                      <span className="value">{data.earnings.total30d} EUR</span>
                      <span className="label">Consultas facturadas (30 dias)</span>
                    </div>
                    <p className="muted small" style={{ marginTop: '.5rem' }}>
                      Las videoconsultas no llevan recargo. La tarifa la defines en tu perfil.
                    </p>
                  </>
                ) : (
                  <div className="muted small">Panel de ingresos disponible en el plan Completo.</div>
                )}
              </div>

              <div className="card">
                <h3>Reputacion</h3>
                <div className="kv">
                  <span className="k">Valoracion media</span>
                  <span className="v">{data.stats.rating.toFixed(1)} / 5</span>
                </div>
                <div className="kv">
                  <span className="k">Resenas</span>
                  <span className="v">{data.stats.reviewCount}</span>
                </div>
                <div className="kv">
                  <span className="k">Pacientes únicos</span>
                  <span className="v">{data.stats.patients}</span>
                </div>
                <div className="kv">
                  <span className="k">Posicion en el buscador</span>
                  <span className="v">{data.limits.searchPriority > 1 ? 'Preferente' : 'Estandar'}</span>
                </div>
              </div>

              <div className="card">
                <h3>Limites de tu plan</h3>
                <div className="kv">
                  <span className="k">Citas por dia</span>
                  <span className="v">{data.limits.maxAppointmentsPerDay}</span>
                </div>
                <div className="kv">
                  <span className="k">Duracion de hueco</span>
                  <span className="v">{data.limits.slotMinutes} min</span>
                </div>
                <div className="kv">
                  <span className="k">Vista de disponibilidad</span>
                  <span className="v">{data.limits.publishAheadDays} dias</span>
                </div>
                <div className="kv">
                  <span className="k">Videoconsulta</span>
                  <span className="v">{data.limits.videoCall ? 'Si' : 'No'}</span>
                </div>
                <div className="kv">
                  <span className="k">Chat con familias</span>
                  <span className="v">{data.limits.chat ? 'Si' : 'No'}</span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
