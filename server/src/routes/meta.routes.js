import express from 'express';
import {
  PATIENT_PLANS,
  DOCTOR_PLANS,
  SPECIALTIES,
  APPOINTMENT_MODES,
  APPOINTMENT_STATUS,
} from '@medicitas/shared';

const router = express.Router();

router.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'medicitas-api', time: new Date().toISOString() });
});

router.get('/plans', (req, res) => {
  const role = req.query.role === 'doctor' ? 'doctor' : 'patient';
  res.json({
    role,
    plans: role === 'doctor' ? DOCTOR_PLANS : PATIENT_PLANS,
    specialties: SPECIALTIES,
    modes: APPOINTMENT_MODES,
    statuses: APPOINTMENT_STATUS,
  });
});

router.get('/specialties', (_req, res) => {
  res.json({ specialties: SPECIALTIES });
});

export default router;
