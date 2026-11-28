import { useEffect, useState } from 'react';
import { api } from '@medicitas/shared/api.js';
import { useAuth } from '../auth.jsx';
import { formatDate, formatTime } from '@medicitas/shared/ui.js';
import { Icon } from '@medicitas/shared/icons.jsx';

const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado'];

export default function Schedule() {
  const { plan } = useAuth();
  const [template, setTemplate] = useState([]);
  const [timeOff, setTimeOff] = useState([]);
  const [preview, setPreview] = useState([]);
  const [limits, setLimits] = useState(plan?.limits);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const [newOff, setNewOff] = useState({ date: '', startTime: '', endTime: '', reason: '' });

  const load = () =>
    api
      .get('/doctor/availability')
      .then((d) => {
        setTemplate(
          (d.template || []).map((t) => ({
            weekday: t.weekday,
            startTime: t.start_time,
            endTime: t.end_time,
            slotMinutes: t.slot_minutes,
          })),
        );
        setTimeOff(
          (d.timeOff || []).map((t) => ({
            id: t.id,
            date: t.date,
            startTime: t.start_time || '',
            endTime: t.end_time || '',
            reason: t.reason || '',
          })),
        );
        setLimits(d.limits);
      })
      .catch(() => {});

  const loadPreview = () => {
    const from = new Date().toISOString().slice(0, 10);
    const to = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    api
      .get(`/doctor/slots?from=${from}&to=${to}`)
      .then((d) => setPreview(d.slots || []))
      .catch(() => setPreview([]));
  };

  useEffect(() => {
    load();
    loadPreview();
  }, []);

  const addBlock = (weekday) =>
    setTemplate([...template, { weekday, startTime: '09:00', endTime: '14:00', slotMinutes: limits?.slotMinutes || 60 }]);

  const updateBlock = (index, key, value) => {
    const next = [...template];
    next[index] = { ...next[index], [key]: value };
    setTemplate(next);
  };

  const removeBlock = (index) => setTemplate(template.filter((_, i) => i !== index));

  const addOff = async () => {
    if (!newOff.date) return;
    setBusy(true);
    setError('');
    try {
      const payload = {
        template,
        timeOff: [...timeOff.map((t) => ({ date: t.date, startTime: t.startTime, endTime: t.endTime, reason: t.reason })), newOff],
      };
      await api.put('/doctor/availability', payload);
      setNewOff({ date: '', startTime: '', endTime: '', reason: '' });
      setOk('Agenda actualizada.');
      load();
      loadPreview();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.put('/doctor/availability', {
        template,
        timeOff: timeOff.map((t) => ({
          date: t.date,
          startTime: t.startTime,
          endTime: t.endTime,
          reason: t.reason,
        })),
      });
      setOk(res.message);
      load();
      loadPreview();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeOff = async (off) => {
    setBusy(true);
    try {
      await api.put('/doctor/availability', {
        template,
        timeOff: timeOff
          .filter((t) => t.id !== off.id)
          .map((t) => ({ date: t.date, startTime: t.startTime, endTime: t.endTime, reason: t.reason })),
      });
      load();
      loadPreview();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const previewByDay = preview.reduce((acc, s) => {
    acc[s.date] = (acc[s.date] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Mi horario</h1>
          <p>
            Publica tu disponibilidad. Con tu plan actual los huecos son de {limits?.slotMinutes ?? 60}{' '}
            minutos y puedes publicar con {limits?.publishAheadDays ?? 30} dias de vista.
          </p>
        </div>
        <button className="btn primary" onClick={save} disabled={busy}>
          {busy ? 'Guardando...' : 'Guardar horario'}
        </button>
      </div>

      {error && <div className="alert error">{error}</div>}
      {ok && <div className="alert ok">{ok}</div>}

      <div className="grid cols-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <h3>Horario semanal</h3>
          {WEEKDAYS.map((day, weekday) => {
            const blocks = template
              .map((b, index) => ({ ...b, index }))
              .filter((b) => b.weekday === weekday);
            return (
              <div key={day} className="schedule-day">
                <div className="day-head">
                  <strong>{day}</strong>
                  <button className="btn sm ghost" onClick={() => addBlock(weekday)}>
                    <Icon name="plus" />
                    Anadir tramo
                  </button>
                </div>
                {blocks.length === 0 ? (
                  <div className="muted small" style={{ marginLeft: 92 }}>
                    Sin atencion
                  </div>
                ) : (
                  blocks.map((b) => (
                    <div className="time-block" key={b.index}>
                      <input
                        type="time"
                        aria-label={`Inicio ${day}`}
                        value={b.startTime}
                        onChange={(e) => updateBlock(b.index, 'startTime', e.target.value)}
                      />
                      <span className="muted">a</span>
                      <input
                        type="time"
                        aria-label={`Fin ${day}`}
                        value={b.endTime}
                        onChange={(e) => updateBlock(b.index, 'endTime', e.target.value)}
                      />
                      <input
                        type="number"
                        aria-label={`Duracion ${day}`}
                        min={limits?.slotMinutes || 60}
                        step="15"
                        value={b.slotMinutes}
                        onChange={(e) => updateBlock(b.index, 'slotMinutes', Number(e.target.value))}
                      />
                      <span className="muted small">min</span>
                      <button
                        className="btn sm danger"
                        aria-label={`Quitar tramo de ${day}`}
                        onClick={() => removeBlock(b.index)}
                      >
                        <Icon name="x" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>

        <div className="stack">
          <div className="card">
            <h3>Ausencias</h3>
            <div className="field-row" style={{ marginTop: '.5rem' }}>
              <div className="field">
                <label htmlFor="off-date">Fecha</label>
                <input
                  id="off-date"
                  type="date"
                  value={newOff.date}
                  onChange={(e) => setNewOff({ ...newOff, date: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="off-from">Desde (opcional)</label>
                <input
                  id="off-from"
                  type="time"
                  value={newOff.startTime}
                  onChange={(e) => setNewOff({ ...newOff, startTime: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="off-to">Hasta (opcional)</label>
                <input
                  id="off-to"
                  type="time"
                  value={newOff.endTime}
                  onChange={(e) => setNewOff({ ...newOff, endTime: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="off-reason">Motivo</label>
                <input
                  id="off-reason"
                  value={newOff.reason}
                  onChange={(e) => setNewOff({ ...newOff, reason: e.target.value })}
                />
              </div>
            </div>
            <button className="btn primary sm" onClick={addOff} disabled={busy || !newOff.date}>
              Anadir ausencia
            </button>

            <div className="list" style={{ marginTop: '.8rem' }}>
              {timeOff.length === 0 && <div className="muted small">Sin ausencias registradas.</div>}
              {timeOff.map((t) => (
                <div className="row" key={t.id}>
                  <div>
                    <strong className="small">{formatDate(t.date)}</strong>
                    <div className="meta">
                      {t.startTime && t.endTime ? `${t.startTime} - ${t.endTime}` : 'Todo el dia'}
                      {t.reason ? ` · ${t.reason}` : ''}
                    </div>
                  </div>
                  <button className="btn sm danger" onClick={() => removeOff(t)} disabled={busy}>
                    Quitar
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h3>Vista previa (7 dias)</h3>
            {preview.length === 0 ? (
              <div className="muted small">
                No hay huecos generados. Publica un horario semanal para generar huecos.
              </div>
            ) : (
              <div className="list">
                {Object.entries(previewByDay).map(([date, n]) => (
                  <div className="kv" key={date}>
                    <span className="k">{formatDate(date, { weekday: 'short' })}</span>
                    <span className="v">{n} huecos</span>
                  </div>
                ))}
                <div className="muted small" style={{ marginTop: '.4rem' }}>
                  Primer hueco: {preview[0] ? `${formatDate(preview[0].date)} ${formatTime(preview[0].time)}` : '-'}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
