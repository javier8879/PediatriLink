import express from 'express';
import { db } from '../db.js';
import { requireAuth, requireRole } from '../auth.js';
import {
  computeSlots,
  serializeAppointment,
  serializePatientForDoctor,
  notify,
  planLimits,
  getNotes,
  assignRoomForAppointment,
} from '../services.js';
import { getDoctorPlan } from '@medicitas/shared';

const router = express.Router();
router.use(requireAuth, requireRole('doctor'));

const now = () => new Date().toISOString();
const todayISO = () => new Date().toISOString().slice(0, 10);

function addDaysISO(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ */
/* Agenda del doctor                                                   */
/* ------------------------------------------------------------------ */

router.get('/appointments', (req, res) => {
  const doctor = req.user;
  const scope = req.query.scope || 'all';

  let rows = db
    .prepare('SELECT * FROM appointments WHERE doctor_id = ? ORDER BY date DESC, start_time DESC')
    .all(doctor.id);

  const filtered = rows.filter((r) => {
    if (scope === 'today') return r.date === todayISO();
    if (scope === 'pending') return r.status === 'pendiente';
    if (scope === 'upcoming') return r.date >= todayISO() && ['pendiente', 'confirmada'].includes(r.status);
    if (scope === 'past') return r.date < todayISO() || ['completada', 'cancelada_paciente', 'cancelada_doctor', 'rechazada', 'no_asistio'].includes(r.status);
    return true;
  });

  const appointments = filtered.map((r) => {
    const item = serializeAppointment(r, { withPatient: true });
    item.notes = getNotes(r.id);
    return item;
  });

  res.json({ appointments });
});

router.get('/appointments/:id', (req, res) => {
  const row = db
    .prepare('SELECT * FROM appointments WHERE id = ? AND doctor_id = ?')
    .get(Number(req.params.id), req.user.id);
  if (!row) return res.status(404).json({ message: 'Cita no encontrada.' });
  res.json({
    appointment: {
      ...serializeAppointment(row, { withPatient: true }),
      notes: getNotes(row.id),
    },
  });
});

/* ------------------------------------------------------------------ */
/* Acciones sobre una cita                                              */
/* ------------------------------------------------------------------ */

router.patch('/appointments/:id', (req, res) => {
  const doctor = req.user;
  const row = db
    .prepare('SELECT * FROM appointments WHERE id = ? AND doctor_id = ?')
    .get(Number(req.params.id), doctor.id);
  if (!row) return res.status(404).json({ message: 'Cita no encontrada.' });

  const action = String(req.body?.action || '');
  const reason = String(req.body?.reason || '').slice(0, 300);
  const ts = now();

  const transitions = {
    confirm: { from: ['pendiente'], to: 'confirmada' },
    reject: { from: ['pendiente'], to: 'rechazada' },
    complete: { from: ['confirmada', 'pendiente'], to: 'completada' },
    cancel: { from: ['pendiente', 'confirmada'], to: 'cancelada_doctor' },
    no_show: { from: ['confirmada', 'pendiente'], to: 'no_asistio' },
  };

  const rule = transitions[action];
  if (!rule) return res.status(400).json({ message: 'Accion no valida.' });
  if (!rule.from.includes(row.status)) {
    return res.status(400).json({ message: `No puedes pasar de ${row.status} a ${rule.to}.` });
  }

  db.prepare('UPDATE appointments SET status = ?, updated_at = ? WHERE id = ?').run(rule.to, ts, row.id);

  // Al confirmar, se asigna dinamicamente un consultorio libre (si es presencial).
  let room = null;
  if (action === 'confirm') {
    room = assignRoomForAppointment({ ...row, status: rule.to });
  }

  const messages = {
    confirm: [
      'Cita confirmada',
      `Tu cita del ${row.date} a las ${row.start_time} esta confirmada.${room ? ` Consultorio: ${room.name} (${room.site}).` : ''}`,
    ],
    reject: ['Solicitud rechazada', `Tu solicitud del ${row.date} a las ${row.start_time} no ha sido aceptada.`],
    complete: ['Consulta completada', `La consulta del ${row.date} ha quedado registrada.`],
    cancel: ['Cita cancelada por la clinica', `Tu cita del ${row.date} a las ${row.start_time} ha sido cancelada.`],
    no_show: ['Cita no assistants', `La cita del ${row.date} quedo sin asistir.`],
  };
  notify(row.patient_id, {
    title: messages[action][0],
    body: messages[action][1],
    type: 'appointment',
    link: '/citas',
  });

  // Al cancelar o rechazar, el hueco se libera y se ofrece a la lista de espera.
  if (action === 'cancel' || action === 'reject') {
    offerSlotToWaiting(row);
  }

  res.json({ message: 'Cita actualizada.', room });
});

function offerSlotToWaiting(row) {
  const waiting = db
    .prepare(
      `SELECT * FROM waiting_requests WHERE doctor_id = ? AND date = ? AND status = 'en_espera'
       ORDER BY priority DESC, created_at ASC LIMIT 1`,
    )
    .get(row.doctor_id, row.date);
  if (!waiting) return;

  const patient = db.prepare('SELECT * FROM users WHERE id = ?').get(waiting.patient_id);
  if (!patient) return;

  const limits = planLimits('patient', patient.plan);
  const slots = computeSlots(row.doctor_id, row.date, row.date);
  const slot = slots.find((s) => s.time === row.start_time && s.available);

  db.prepare(`UPDATE waiting_requests SET status = 'ofrecido' WHERE id = ?`).run(waiting.id);
  notify(waiting.patient_id, {
    title: 'Hueco liberado',
    body: `Se ha liberado un hueco con ${doctorName(row.doctor_id)} el ${row.date} a las ${row.start_time}. Tienes prioridad ${limits.queuePriority > 1 ? 'preferente' : 'estandar'}.`,
    type: 'waitlist',
    link: '/citas',
  });
  if (slot) {
    notify(waiting.patient_id, {
      title: 'Reserva el hueco',
      body: `Entra en "Buscar doctor" y reserva el ${row.date} a las ${row.start_time}.`,
      type: 'waitlist',
      link: '/buscar',
    });
  }
}

function doctorName(id) {
  const u = db.prepare('SELECT full_name FROM users WHERE id = ?').get(id);
  return u?.full_name || 'el doctor';
}

/* ------------------------------------------------------------------ */
/* Notas clinicas (diagnostico / receta)                                */
/* ------------------------------------------------------------------ */

router.put('/appointments/:id/notes', (req, res) => {
  const doctor = req.user;
  const row = db
    .prepare('SELECT * FROM appointments WHERE id = ? AND doctor_id = ?')
    .get(Number(req.params.id), doctor.id);
  if (!row) return res.status(404).json({ message: 'Cita no encontrada.' });

  const ts = now();
  const { diagnosis = '', prescription = '', privateNote = '' } = req.body || {};
  const existing = getNotes(row.id);

  if (existing) {
    db.prepare(
      `UPDATE appointment_notes SET diagnosis = ?, prescription = ?, private_note = ?, updated_at = ?
       WHERE appointment_id = ?`,
    ).run(diagnosis, prescription, privateNote, ts, row.id);
  } else {
    db.prepare(
      `INSERT INTO appointment_notes (appointment_id, doctor_id, diagnosis, prescription, private_note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(row.id, doctor.id, diagnosis, prescription, privateNote, ts, ts);
  }

  if (diagnosis || prescription) {
    notify(row.patient_id, {
      title: 'Informe de la consulta',
      body: 'Tu doctor ha publicado el diagnostico y la receta en tu historial.',
      type: 'report',
      link: '/citas',
    });
  }

  res.json({ message: 'Notas guardadas.', notes: getNotes(row.id) });
});

/* ------------------------------------------------------------------ */
/* Disponibilidad (plantilla semanal + ausencias)                       */
/* ------------------------------------------------------------------ */

router.get('/availability', (req, res) => {
  const doctor = req.user;
  const limits = planLimits('doctor', doctor.plan);
  const template = db
    .prepare(
      'SELECT * FROM doctor_availability WHERE doctor_id = ? ORDER BY weekday, start_time',
    )
    .all(doctor.id);
  const timeOff = db
    .prepare(
      `SELECT * FROM doctor_time_off WHERE doctor_id = ? AND date >= ? ORDER BY date`,
    )
    .all(doctor.id, todayISO());

  res.json({ template, timeOff, limits });
});

router.put('/availability', (req, res) => {
  const doctor = req.user;
  const limits = planLimits('doctor', doctor.plan);
  const slots = Array.isArray(req.body?.template) ? req.body.template : [];
  const timeOff = Array.isArray(req.body?.timeOff) ? req.body.timeOff : [];

  for (const s of slots) {
    const weekday = Number(s.weekday);
    if (Number.isNaN(weekday) || weekday < 0 || weekday > 6) {
      return res.status(400).json({ message: 'Dia de la semana no valido.' });
    }
    if (!/^\d{2}:\d{2}$/.test(s.startTime || '') || !/^\d{2}:\d{2}$/.test(s.endTime || '')) {
      return res.status(400).json({ message: 'Horas no validas.' });
    }
    if (s.startTime >= s.endTime) {
      return res.status(400).json({ message: 'La hora de fin debe ser posterior a la de inicio.' });
    }
  }

  db.transaction(() => {
    db.prepare('DELETE FROM doctor_availability WHERE doctor_id = ?').run(doctor.id);
    const insert = db.prepare(
      `INSERT INTO doctor_availability (doctor_id, weekday, start_time, end_time, slot_minutes, active)
       VALUES (?, ?, ?, ?, ?, 1)`,
    );
    for (const s of slots) {
      insert.run(
        doctor.id,
        Number(s.weekday),
        s.startTime,
        s.endTime,
        Math.max(Number(s.slotMinutes) || limits.slotMinutes, limits.slotMinutes),
      );
    }

    db.prepare('DELETE FROM doctor_time_off WHERE doctor_id = ?').run(doctor.id);
    const insertOff = db.prepare(
      `INSERT INTO doctor_time_off (doctor_id, date, start_time, end_time, reason) VALUES (?, ?, ?, ?, ?)`,
    );
    for (const t of timeOff) {
      insertOff.run(doctor.id, t.date, t.startTime || null, t.endTime || null, t.reason || null);
    }
  })();

  res.json({ message: 'Agenda actualizada.', limits });
});

router.get('/slots', (req, res) => {
  const from = req.query.from || todayISO();
  const to = req.query.to || addDaysISO(14);
  const slots = computeSlots(req.user.id, from, to);
  res.json({ slots });
});

/* ------------------------------------------------------------------ */
/* Ficha del paciente                                                  */
/* ------------------------------------------------------------------ */

router.get('/patients/:id', (req, res) => {
  const patient = db
    .prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(Number(req.params.id), 'patient');
  if (!patient) return res.status(404).json({ message: 'Paciente no encontrado.' });

  const history = db
    .prepare(
      `SELECT * FROM appointments WHERE patient_id = ? AND doctor_id = ? ORDER BY date DESC LIMIT 50`,
    )
    .all(patient.id, req.user.id);

  res.json({
    patient: serializePatientForDoctor(patient, req.user.plan),
    history: history.map((h) => serializeAppointment(h)),
  });
});

/* ------------------------------------------------------------------ */
/* Metricas (solo plan completo)                                        */
/* ------------------------------------------------------------------ */

router.get('/stats', (req, res) => {
  const doctor = req.user;
  const limits = planLimits('doctor', doctor.plan);
  const from = addDaysISO(-30);

  const total = db
    .prepare(`SELECT COUNT(*) AS n FROM appointments WHERE doctor_id = ? AND date >= ?`)
    .get(doctor.id, from).n;
  const completed = db
    .prepare(`SELECT COUNT(*) AS n FROM appointments WHERE doctor_id = ? AND status = 'completada' AND date >= ?`)
    .get(doctor.id, from).n;
  const pending = db
    .prepare(`SELECT COUNT(*) AS n FROM appointments WHERE doctor_id = ? AND status = 'pendiente'`)
    .get(doctor.id).n;
  const cancelled = db
    .prepare(`SELECT COUNT(*) AS n FROM appointments WHERE doctor_id = ? AND status LIKE 'cancelada%' AND date >= ?`)
    .get(doctor.id, from).n;
  const patients = db
    .prepare(`SELECT COUNT(DISTINCT patient_id) AS n FROM appointments WHERE doctor_id = ?`)
    .get(doctor.id).n;

  const earningsRow = db
    .prepare(`SELECT COALESCE(SUM(price), 0) AS total FROM appointments WHERE doctor_id = ? AND status = 'completada' AND date >= ?`)
    .get(doctor.id, from);

  const byDay = db
    .prepare(
      `SELECT date, COUNT(*) AS n FROM appointments
       WHERE doctor_id = ? AND date >= ? GROUP BY date ORDER BY date LIMIT 30`,
    )
    .all(doctor.id, todayISO());

  const rating = db
    .prepare('SELECT rating, review_count FROM doctor_profiles WHERE user_id = ?')
    .get(doctor.id);

  res.json({
    gated: !limits.analytics,
    stats: {
      total,
      completed,
      pending,
      cancelled,
      patients,
      rating: rating?.rating ?? 0,
      reviewCount: rating?.review_count ?? 0,
    },
    earnings: limits.earnings
      ? { total30d: earningsRow.total, currency: 'EUR' }
      : null,
    byDay,
    limits,
  });
});

export default router;
