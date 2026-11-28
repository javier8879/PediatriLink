import express from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { notify, planLimits } from '../services.js';

const router = express.Router();
router.use(requireAuth);

function loadAppointment(appointmentId, userId) {
  const row = db.prepare('SELECT * FROM appointments WHERE id = ?').get(Number(appointmentId));
  if (!row) return { error: 404 };
  if (row.patient_id !== userId && row.doctor_id !== userId) return { error: 403 };
  return { row };
}

router.get('/:appointmentId', (req, res) => {
  const { row, error } = loadAppointment(req.params.appointmentId, req.user.id);
  if (error) {
    return res
      .status(error)
      .json({ message: error === 404 ? 'Cita no encontrada.' : 'No tienes acceso a esta conversacion.' });
  }

  const messages = db
    .prepare('SELECT * FROM messages WHERE appointment_id = ? ORDER BY created_at ASC')
    .all(row.id)
    .map((m) => ({
      id: m.id,
      body: m.body,
      senderId: m.sender_id,
      mine: m.sender_id === req.user.id,
      createdAt: m.created_at,
    }));

  const otherId = req.user.id === row.patient_id ? row.doctor_id : row.patient_id;
  const other = db.prepare('SELECT id, full_name, role, plan FROM users WHERE id = ?').get(otherId);

  res.json({
    messages,
    peer: other ? { id: other.id, fullName: other.full_name, role: other.role, plan: other.plan } : null,
    limits: planLimits(req.user.role, req.user.plan),
  });
});

router.post('/:appointmentId', (req, res) => {
  const { row, error } = loadAppointment(req.params.appointmentId, req.user.id);
  if (error) {
    return res
      .status(error)
      .json({ message: error === 404 ? 'Cita no encontrada.' : 'No tienes acceso a esta conversacion.' });
  }

  const limits = planLimits(req.user.role, req.user.plan);
  if (!limits.chat) {
    return res.status(403).json({
      message:
        'El chat con el otro profesional se desbloquea con el perfil Completo. Completa tu perfil para activarlo.',
      upgrade: true,
    });
  }

  const body = String(req.body?.body || '').trim();
  if (!body) return res.status(400).json({ message: 'Escribe un mensaje.' });

  const receiverId = req.user.id === row.patient_id ? row.doctor_id : row.patient_id;
  const other = db.prepare('SELECT full_name FROM users WHERE id = ?').get(receiverId);

  const info = db
    .prepare(
      `INSERT INTO messages (appointment_id, sender_id, receiver_id, body, created_at) VALUES (?, ?, ?, ?, ?)`,
    )
    .run(row.id, req.user.id, receiverId, body.slice(0, 1000), new Date().toISOString());

  notify(receiverId, {
    title: `Nuevo mensaje de ${req.user.full_name}`,
    body: body.slice(0, 120),
    type: 'message',
    link: '/mensajes',
  });

  const message = db.prepare('SELECT * FROM messages WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({
    message: {
      id: message.id,
      body: message.body,
      senderId: message.sender_id,
      mine: true,
      createdAt: message.created_at,
    },
    peerName: other?.full_name,
  });
});

export default router;
