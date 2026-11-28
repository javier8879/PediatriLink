import express from 'express';
import { db } from '../db.js';
import {
  listRooms,
  getRoom,
  serializeRoom,
  serializeAppointment,
  isRoomFree,
  notify,
} from '../services.js';

const router = express.Router();

/**
 * Panel administrativo: gestion de consultorios y asignacion de citas.
 * Autenticacion simple por clave para el prototipo. Se puede cambiar con
 * MEDICITAS_ADMIN_KEY.
 */
const ADMIN_KEY = process.env.MEDICITAS_ADMIN_KEY || 'pediatrilink-admin';

router.use((req, res, next) => {
  if (req.get('x-admin-key') !== ADMIN_KEY) {
    return res.status(401).json({ message: 'Clave de administracion incorrecta.' });
  }
  next();
});

const todayISO = () => new Date().toISOString().slice(0, 10);

function normalizeDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? String(value) : todayISO();
}

router.get('/overview', (req, res) => {
  const date = normalizeDate(req.query.date);

  const rooms = listRooms({ includeInactive: true }).map((room) => {
    const items = db
      .prepare(
        `SELECT a.*, p.full_name AS patient_name
         FROM appointments a
         JOIN users p ON p.id = a.patient_id
         WHERE a.room_id = ? AND a.date = ?
         ORDER BY a.start_time`,
      )
      .all(room.id, date);
    return {
      ...room,
      appointments: items.map((a) => ({
        id: a.id,
        startTime: a.start_time,
        endTime: a.end_time,
        status: a.status,
        patient: a.patient_name,
      })),
      busy: items.filter((a) => ['pendiente', 'confirmada'].includes(a.status)).length,
    };
  });

  const appointmentRows = db
    .prepare(
      `SELECT a.*, p.full_name AS patient_name, d.full_name AS doctor_name
       FROM appointments a
       JOIN users p ON p.id = a.patient_id
       JOIN users d ON d.id = a.doctor_id
       WHERE a.date = ?
       ORDER BY a.start_time, a.id`,
    )
    .all(date);

  const appointments = appointmentRows.map((row) => ({
    id: row.id,
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    status: row.status,
    mode: row.mode,
    reason: row.reason,
    patient: { id: row.patient_id, name: row.patient_name },
    doctor: { id: row.doctor_id, name: row.doctor_name },
    room: row.room_id ? serializeRoom(getRoom(row.room_id)) : null,
  }));

  const doctors = db
    .prepare(
      `SELECT u.id, u.full_name, u.plan, d.specialty
       FROM users u
       JOIN doctor_profiles d ON d.user_id = u.id
       WHERE u.role = 'doctor'
       ORDER BY u.full_name`,
    )
    .all()
    .map((d) => ({
      id: d.id,
      fullName: d.full_name,
      plan: d.plan,
      specialty: d.specialty,
      appointments: appointments.filter((a) => a.doctor.id === d.id).length,
    }));

  const activeRooms = rooms.filter((r) => r.active).length;
  const assigned = appointments.filter((a) => a.room && a.status !== 'rechazada').length;

  res.json({
    date,
    rooms,
    appointments,
    doctors,
    stats: {
      rooms: rooms.length,
      activeRooms,
      doctors: doctors.length,
      appointments: appointments.length,
      assigned,
      occupancy: activeRooms ? Math.round((assigned / activeRooms) * 100) : 0,
    },
  });
});

/* ------------------------------------------------------------------ */
/* Consultorios                                                        */
/* ------------------------------------------------------------------ */

router.get('/rooms', (_req, res) => {
  res.json({ rooms: listRooms({ includeInactive: true }) });
});

function roomPayload(body, current = {}) {
  return {
    name: String(body.name ?? current.name ?? '').trim(),
    site: String(body.site ?? current.site ?? '').trim(),
    floor: String(body.floor ?? current.floor ?? '').trim() || null,
    specialty: String(body.specialty ?? current.specialty ?? '').trim() || null,
    capacity: Math.max(1, Number(body.capacity ?? current.capacity ?? 1) || 1),
    active:
      body.active === undefined
        ? current.active === undefined
          ? 1
          : current.active
        : body.active
          ? 1
          : 0,
  };
}

router.post('/rooms', (req, res) => {
  const data = roomPayload(req.body || {});
  if (!data.name || !data.site) {
    return res.status(400).json({ message: 'Indica el nombre y la sede del consultorio.' });
  }
  const info = db
    .prepare(
      `INSERT INTO rooms (name, site, floor, specialty, capacity, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(data.name, data.site, data.floor, data.specialty, data.capacity, data.active, new Date().toISOString());
  res.status(201).json({ message: 'Consultorio creado.', room: serializeRoom(getRoom(info.lastInsertRowid)) });
});

router.put('/rooms/:id', (req, res) => {
  const current = getRoom(req.params.id);
  if (!current) return res.status(404).json({ message: 'Consultorio no encontrado.' });
  const data = roomPayload(req.body || {}, current);
  if (!data.name || !data.site) {
    return res.status(400).json({ message: 'Indica el nombre y la sede del consultorio.' });
  }
  db.prepare('UPDATE rooms SET name = ?, site = ?, floor = ?, specialty = ?, capacity = ?, active = ? WHERE id = ?').run(
    data.name,
    data.site,
    data.floor,
    data.specialty,
    data.capacity,
    data.active,
    current.id,
  );
  res.json({ message: 'Consultorio actualizado.', room: serializeRoom(getRoom(current.id)) });
});

router.delete('/rooms/:id', (req, res) => {
  const current = getRoom(req.params.id);
  if (!current) return res.status(404).json({ message: 'Consultorio no encontrado.' });
  db.prepare('UPDATE rooms SET active = 0 WHERE id = ?').run(current.id);
  res.json({ message: 'Consultorio desactivado.', room: serializeRoom(getRoom(current.id)) });
});

/* ------------------------------------------------------------------ */
/* Asignacion de consultorio a una cita                                */
/* ------------------------------------------------------------------ */

router.patch('/appointments/:id/room', (req, res) => {
  const appointment = db.prepare('SELECT * FROM appointments WHERE id = ?').get(Number(req.params.id));
  if (!appointment) return res.status(404).json({ message: 'Cita no encontrada.' });

  const roomId = req.body?.roomId;

  if (roomId === null || roomId === undefined || roomId === '') {
    db.prepare('UPDATE appointments SET room_id = NULL, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      appointment.id,
    );
    return res.json({ message: 'Consultorio liberado.', room: null });
  }

  const room = getRoom(roomId);
  if (!room || !room.active) {
    return res.status(404).json({ message: 'Consultorio no encontrado o inactivo.' });
  }
  if (!isRoomFree(room.id, appointment.date, appointment.start_time, appointment.end_time, appointment.id)) {
    return res.status(409).json({ message: 'Ese consultorio ya esta ocupado en esa franja.' });
  }

  db.prepare('UPDATE appointments SET room_id = ?, updated_at = ? WHERE id = ?').run(
    room.id,
    new Date().toISOString(),
    appointment.id,
  );

  if (appointment.status === 'confirmada') {
    notify(appointment.patient_id, {
      title: 'Consultorio asignado',
      body: `Tu cita del ${appointment.date} a las ${appointment.start_time} sera en ${room.name} (${room.site}).`,
      type: 'appointment',
      link: '/citas',
    });
  }

  res.json({ message: 'Consultorio asignado.', room: serializeRoom(room) });
});

/* ------------------------------------------------------------------ */
/* Citas con detalle para el panel                                      */
/* ------------------------------------------------------------------ */

router.get('/appointments', (req, res) => {
  const date = normalizeDate(req.query.date);
  const rows = db
    .prepare(
      `SELECT a.*, p.full_name AS patient_name, d.full_name AS doctor_name
       FROM appointments a
       JOIN users p ON p.id = a.patient_id
       JOIN users d ON d.id = a.doctor_id
       WHERE a.date = ?
       ORDER BY a.start_time, a.id`,
    )
    .all(date);
  res.json({
    date,
    appointments: rows.map((row) =>
      serializeAppointment(
        { ...row, patient_name: row.patient_name, doctor_name: row.doctor_name },
        { withPatient: false, withDoctor: false },
      ),
    ),
  });
});

export default router;
