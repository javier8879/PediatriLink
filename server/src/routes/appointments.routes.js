import express from 'express';
import { db } from '../db.js';
import { requireAuth, requireRole } from '../auth.js';
import {
  computeSlots,
  serializeAppointment,
  serializeDoctor,
  getNotes,
  getRatingFor,
  notify,
  planLimits,
} from '../services.js';
import { getPatientPlan } from '@medicitas/shared';

const router = express.Router();
router.use(requireAuth);

const now = () => new Date().toISOString();
const todayISO = () => new Date().toISOString().slice(0, 10);

function addDaysISO(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function hoursUntil(dateISO, time) {
  const target = new Date(`${dateISO}T${time}:00`);
  return (target.getTime() - Date.now()) / 3600000;
}

/* ------------------------------------------------------------------ */
/* Crear cita                                                          */
/* ------------------------------------------------------------------ */

router.post('/', requireRole('patient'), (req, res) => {
  const patient = req.user;
  const limits = getPatientPlan(patient.plan).limits;
  const { doctorId, date, time, mode = 'presencial', reason = '' } = req.body || {};

  const doctorIdNum = Number(doctorId);
  const doctor = db.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(doctorIdNum, 'doctor');
  if (!doctor) return res.status(404).json({ message: 'Doctor no encontrado.' });

  if (!date || !time) {
    return res.status(400).json({ message: 'Elige fecha y hora.' });
  }
  if (date < todayISO()) {
    return res.status(400).json({ message: 'No puedes reservar en el pasado.' });
  }
  const maxDate = addDaysISO(limits.bookingWindowDays);
  if (date > maxDate) {
    return res.status(403).json({
      message:
        limits.bookingWindowDays <= 7
          ? 'Con tu plan Basico puedes reservar con hasta 7 dias de antelacion. Completa tu perfil para reservar 90 dias.'
          : `Solo puedes reservar hasta ${maxDate}.`,
      upgrade: true,
    });
  }

  const active = db
    .prepare(
      `SELECT COUNT(*) AS n FROM appointments
       WHERE patient_id = ? AND status IN ('pendiente','confirmada')`,
    )
    .get(patient.id).n;
  if (active >= limits.maxActiveAppointments) {
    return res.status(403).json({
      message: `Tienes el maximo de ${limits.maxActiveAppointments} citas activas de tu plan. Cancela alguna para continuar.`,
      upgrade: true,
    });
  }

  const doctorLimits = planLimits('doctor', doctor.plan);
  if (mode === 'video' && !(limits.videoCall && doctorLimits.videoCall)) {
    return res.status(403).json({
      message:
        'La videoconsulta requiere perfil completo en el paciente y en el doctor.',
      upgrade: true,
    });
  }

  const slots = computeSlots(doctorIdNum, date, date);
  const slot = slots.find((s) => s.time === time);

  if (!slot) {
    return res.status(409).json({
      message: 'Ese hueco no existe en la agenda de este doctor.',
    });
  }
  if (!slot.available) {
    // Hueco ocupado: el paciente completo entra en lista de espera con prioridad.
    const already = db
      .prepare(
        `SELECT id FROM waiting_requests WHERE patient_id = ? AND doctor_id = ? AND date = ? AND status = 'en_espera'`,
      )
      .get(patient.id, doctorIdNum, date);
    if (already) {
      return res.status(409).json({ message: 'Ya estas en la lista de espera para ese dia.' });
    }
    db.prepare(
      `INSERT INTO waiting_requests (patient_id, doctor_id, date, window, priority, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'en_espera', ?)`,
    ).run(patient.id, doctorIdNum, date, 'cualquiera', limits.queuePriority, now());
    notify(patient.id, {
      title: 'En lista de espera',
      body: `Te avisamos de tu interes en ${date}. Te avisaremos si se libera un hueco.`,
      type: 'waitlist',
      link: '/citas',
    });
    return res.status(409).json({
      message: 'Ese hueco ya esta ocupado. Te hemos apuntado a la lista de espera.',
      waitlisted: true,
    });
  }

  const priceRow = db
    .prepare('SELECT consultation_price FROM doctor_profiles WHERE user_id = ?')
    .get(doctorIdNum);
  const price = mode === 'video' ? 0 : Number(priceRow?.consultation_price || 0);

  const ts = now();
  const info = db
    .prepare(
      `INSERT INTO appointments (patient_id, doctor_id, date, start_time, end_time, mode, status, reason, price, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pendiente', ?, ?, ?, ?)`,
    )
    .run(
      patient.id,
      doctorIdNum,
      date,
      slot.time,
      slot.endTime,
      mode,
      String(reason || '').slice(0, 600),
      price,
      ts,
      ts,
    );

  const appointment = db.prepare('SELECT * FROM appointments WHERE id = ?').get(info.lastInsertRowid);

  notify(doctorIdNum, {
    title: 'Nueva solicitud de cita',
    body: `${patient.full_name} ha solicitado una cita el ${date} a las ${slot.time}.`,
    type: 'appointment',
    link: '/agenda',
  });

  res.status(201).json({
    message: 'Solicitud enviada. El doctor confirmara tu cita.',
    appointment: serializeAppointment(appointment, { withDoctor: true }),
  });
});

/* ------------------------------------------------------------------ */
/* Listado del paciente                                                */
/* ------------------------------------------------------------------ */

router.get('/mine', requireRole('patient'), (req, res) => {
  const patient = req.user;
  const limits = getPatientPlan(patient.plan).limits;
  const scope = req.query.scope || 'all';

  const fromDate = addDaysISO(-limits.historyMonths);
  const rows = db
    .prepare(
      `SELECT * FROM appointments
       WHERE patient_id = ? AND date >= ?
       ORDER BY date DESC, start_time DESC`,
    )
    .all(patient.id, fromDate);

  const filtered = rows.filter((r) => {
    const isActive = r.status === 'pendiente' || r.status === 'confirmada';
    const isPast = r.date < todayISO() || ['completada', 'cancelada_paciente', 'cancelada_doctor', 'rechazada', 'no_asistio'].includes(r.status);
    if (scope === 'upcoming') return isActive;
    if (scope === 'past') return !isActive;
    return true;
  });

  const appointments = filtered.map((r) => {
    const item = serializeAppointment(r, { withDoctor: true });
    const notes = getNotes(r.id);
    item.clinical = notes ? { diagnosis: notes.diagnosis, prescription: notes.prescription } : null;
    const review = getRatingFor(r.id);
    item.myReview = review ? { rating: review.rating, comment: review.comment } : null;
    item.canReview = r.status === 'completada' && limits.reviews && !review;
    item.canCancel = r.status === 'pendiente' || r.status === 'confirmada';
    item.cancelDeadlineHours = limits.cancellationHours;
    item.canReschedule = item.canCancel;
    return item;
  });

  const waiting = db
    .prepare(
      `SELECT w.*, u.full_name AS doctor_name, dp.specialty
       FROM waiting_requests w
       JOIN users u ON u.id = w.doctor_id
       LEFT JOIN doctor_profiles dp ON dp.user_id = w.doctor_id
       WHERE w.patient_id = ? AND w.status = 'en_espera' ORDER BY w.created_at DESC`,
    )
    .all(patient.id)
    .map((w) => ({
      id: w.id,
      date: w.date,
      doctorName: w.doctor_name,
      specialty: w.specialty,
      priority: w.priority,
      createdAt: w.created_at,
    }));

  res.json({ appointments, waiting, limits });
});

router.get('/:id', requireRole('patient'), (req, res) => {
  const row = db
    .prepare('SELECT * FROM appointments WHERE id = ? AND patient_id = ?')
    .get(Number(req.params.id), req.user.id);
  if (!row) return res.status(404).json({ message: 'Cita no encontrada.' });
  const notes = getNotes(row.id);
  const review = getRatingFor(row.id);
  res.json({
    appointment: {
      ...serializeAppointment(row, { withDoctor: true }),
      clinical: notes ? { diagnosis: notes.diagnosis, prescription: notes.prescription } : null,
      myReview: review ? { rating: review.rating, comment: review.comment } : null,
    },
  });
});

/* ------------------------------------------------------------------ */
/* Cancelar / reprogramar                                               */
/* ------------------------------------------------------------------ */

router.patch('/:id/cancel', requireRole('patient'), (req, res) => {
  const row = db
    .prepare('SELECT * FROM appointments WHERE id = ? AND patient_id = ?')
    .get(Number(req.params.id), req.user.id);
  if (!row) return res.status(404).json({ message: 'Cita no encontrada.' });
  if (!['pendiente', 'confirmada'].includes(row.status)) {
    return res.status(400).json({ message: 'Esta cita ya no se puede cancelar.' });
  }

  const limits = getPatientPlan(req.user.plan).limits;
  const hours = hoursUntil(row.date, row.start_time);
  if (hours < limits.cancellationHours) {
    return res.status(403).json({
      message: `Tu plan permite cancelar con ${limits.cancellationHours} h de antelacion. Contacta con la clinica.`,
    });
  }

  const ts = now();
  db.prepare(
    `UPDATE appointments SET status = 'cancelada_paciente', cancelled_by = 'paciente',
       cancel_reason = ?, updated_at = ? WHERE id = ?`,
  ).run(String(req.body?.reason || '').slice(0, 300), ts, row.id);

  notify(row.doctor_id, {
    title: 'Cita cancelada',
    body: `${req.user.full_name} ha cancelado la cita del ${row.date} a las ${row.start_time}.`,
    type: 'appointment',
    link: '/agenda',
  });

  res.json({ message: 'Cita cancelada.' });
});

router.patch('/:id/reschedule', requireRole('patient'), (req, res) => {
  const row = db
    .prepare('SELECT * FROM appointments WHERE id = ? AND patient_id = ?')
    .get(Number(req.params.id), req.user.id);
  if (!row) return res.status(404).json({ message: 'Cita no encontrada.' });
  if (!['pendiente', 'confirmada'].includes(row.status)) {
    return res.status(400).json({ message: 'Esta cita ya no se puede reprogramar.' });
  }

  const limits = getPatientPlan(req.user.plan).limits;
  const { date, time } = req.body || {};
  if (!date || !time) return res.status(400).json({ message: 'Elige la nueva fecha y hora.' });
  if (date < todayISO()) return res.status(400).json({ message: 'No puedes reservar en el pasado.' });
  if (date > addDaysISO(limits.bookingWindowDays)) {
    return res.status(403).json({
      message: `Tu plan permite reprogramar hasta ${addDaysISO(limits.bookingWindowDays)}.`,
      upgrade: true,
    });
  }
  if (hoursUntil(row.date, row.start_time) < limits.cancellationHours) {
    return res.status(403).json({
      message: `Tu plan permite reprogramar con ${limits.cancellationHours} h de antelacion.`,
    });
  }

  const slots = computeSlots(row.doctor_id, date, date);
  const slot = slots.find((s) => s.time === time);
  if (!slot || !slot.available) {
    return res.status(409).json({ message: 'Ese hueco no esta disponible.' });
  }

  const ts = now();
  db.prepare(
    `UPDATE appointments SET date = ?, start_time = ?, end_time = ?, room_id = NULL, status = 'pendiente', updated_at = ? WHERE id = ?`,
  ).run(date, slot.time, slot.endTime, ts, row.id);

  notify(row.doctor_id, {
    title: 'Cita reprogramada',
    body: `${req.user.full_name} ha movido su cita al ${date} a las ${slot.time}.`,
    type: 'appointment',
    link: '/agenda',
  });

  res.json({ message: 'Cita reprogramada. El doctor debe confirmarla de nuevo.' });
});

/* ------------------------------------------------------------------ */
/* Resena (solo plan completo)                                         */
/* ------------------------------------------------------------------ */

router.post('/:id/review', requireRole('patient'), (req, res) => {
  const patient = req.user;
  const limits = getPatientPlan(patient.plan).limits;
  if (!limits.reviews) {
    return res.status(403).json({
      message: 'Las resenas estan disponibles con perfil Completo. Completa tu perfil para desbloquearlas.',
      upgrade: true,
    });
  }

  const row = db
    .prepare('SELECT * FROM appointments WHERE id = ? AND patient_id = ?')
    .get(Number(req.params.id), patient.id);
  if (!row) return res.status(404).json({ message: 'Cita no encontrada.' });
  if (row.status !== 'completada') {
    return res.status(400).json({ message: 'Solo puedes resenar citas completadas.' });
  }
  if (getRatingFor(row.id)) {
    return res.status(409).json({ message: 'Ya has resenado esta cita.' });
  }

  const rating = Math.max(1, Math.min(5, Number(req.body?.rating) || 0));
  if (!rating) return res.status(400).json({ message: 'Indica una puntuacion.' });

  db.prepare(
    `INSERT INTO reviews (appointment_id, patient_id, doctor_id, rating, comment, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(row.id, patient.id, row.doctor_id, rating, String(req.body?.comment || '').slice(0, 800), now());

  const stats = db
    .prepare(
      'SELECT AVG(rating) AS avg, COUNT(*) AS n FROM reviews WHERE doctor_id = ?',
    )
    .get(row.doctor_id);
  db.prepare(
    'UPDATE doctor_profiles SET rating = ?, review_count = ? WHERE user_id = ?',
  ).run(Number(stats.avg.toFixed(2)), stats.n, row.doctor_id);

  notify(row.doctor_id, {
    title: 'Nueva resena',
    body: `${patient.full_name} te ha evaluado con ${rating}/5.`,
    type: 'review',
    link: '/agenda',
  });

  res.status(201).json({ message: 'Gracias por tu resena.' });
});

/* ------------------------------------------------------------------ */
/* Lista de espera                                                     */
/* ------------------------------------------------------------------ */

router.delete('/waiting/:id', requireRole('patient'), (req, res) => {
  db.prepare(
    `DELETE FROM waiting_requests WHERE id = ? AND patient_id = ?`,
  ).run(Number(req.params.id), req.user.id);
  res.json({ message: 'Saliste de la lista de espera.' });
});

export default router;
