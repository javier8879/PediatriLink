import express from 'express';
import { db } from '../db.js';
import { computeSlots, serializeDoctor } from '../services.js';
import { SPECIALTIES, getDoctorPlan } from '@medicitas/shared';

const router = express.Router();

const todayISO = () => new Date().toISOString().slice(0, 10);
const addDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

const rad = (degrees) => (degrees * Math.PI) / 180;

/** Distancia aproximada en km entre dos puntos (formula de Haversine). */
function haversineKm(lat1, lon1, lat2, lon2) {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function coordinate(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

function compareDistance(a, b) {
  if (a.distanceKm === null && b.distanceKm === null) return 0;
  if (a.distanceKm === null) return 1;
  if (b.distanceKm === null) return -1;
  return a.distanceKm - b.distanceKm;
}

/** Listado de doctores con filtros, cercania, proximo hueco y valoracion. */
router.get('/', (req, res) => {
  const { specialty, q, mode, from, to, lat, lng, radius, sort, minRating, onlyAvailable } = req.query;

  const userLat = coordinate(lat, -90, 90);
  const userLng = coordinate(lng, -180, 180);
  const hasLocation = userLat !== null && userLng !== null;
  const maxRadius = radius === undefined || radius === '' ? null : Math.min(Math.max(Number(radius) || 0, 1), 500);
  const minimumRating = minRating === undefined || minRating === '' ? 0 : Math.min(Math.max(Number(minRating) || 0, 0), 5);

  let rows = db
    .prepare(
      `SELECT u.*, dp.specialty AS specialty, dp.clinic_name AS clinic_name,
              dp.city AS city, dp.latitude AS latitude, dp.longitude AS longitude
       FROM users u
       JOIN doctor_profiles dp ON dp.user_id = u.id
       WHERE u.role = 'doctor' AND u.status <> 'bloqueado'`,
    )
    .all();

  if (specialty) {
    const target = String(specialty).toLowerCase();
    rows = rows.filter((u) => String(u.specialty || '').toLowerCase() === target);
  }
  if (q) {
    const term = String(q).toLowerCase();
    rows = rows.filter(
      (u) =>
        u.full_name.toLowerCase().includes(term) ||
        String(u.specialty || '').toLowerCase().includes(term) ||
        String(u.clinic_name || '').toLowerCase().includes(term) ||
        String(u.clinic_address || '').toLowerCase().includes(term) ||
        String(u.city || '').toLowerCase().includes(term),
    );
  }

  const fromISO = from || todayISO();
  const toISO = to || addDays(30);

  let doctors = rows
    .map((u) => {
      const d = serializeDoctor(u);
      const slots = computeSlots(u.id, fromISO, toISO).filter((s) => s.available);
      const next = slots.find((s) => s.date >= todayISO()) || null;
      return {
        ...d,
        distanceKm:
          hasLocation && d.latitude !== null && d.longitude !== null
            ? Math.round(haversineKm(userLat, userLng, d.latitude, d.longitude) * 10) / 10
            : null,
        nextSlot: next ? { date: next.date, time: next.time } : null,
        openSlots: slots.length,
        priority: getDoctorPlan(u.plan).limits.searchPriority,
      };
    })
    .filter((d) => {
      if (maxRadius !== null && (d.distanceKm === null || d.distanceKm > maxRadius)) return false;
      if (minimumRating && d.rating < minimumRating) return false;
      if (mode === 'video' && !d.videoCall) return false;
      if (onlyAvailable === '1' || onlyAvailable === 'true') return d.openSlots > 0;
      return true;
    });

  const preferRating = sort === 'rating' || (!hasLocation && sort !== 'distance');
  const byName = (a, b) => a.fullName.localeCompare(b.fullName);

  doctors = doctors.sort((a, b) => {
    if (preferRating) {
      return (
        b.rating - a.rating || compareDistance(a, b) || b.priority - a.priority || byName(a, b)
      );
    }
    if (hasLocation && sort !== 'rating') {
      return (
        compareDistance(a, b) || b.rating - a.rating || b.priority - a.priority || byName(a, b)
      );
    }
    return b.priority - a.priority || b.rating - a.rating || byName(a, b);
  });

  res.json({
    doctors,
    specialties: SPECIALTIES,
    near: hasLocation ? { lat: userLat, lng: userLng, radiusKm: maxRadius } : null,
  });
});

router.get('/specialties', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT specialty, COUNT(*) AS n FROM doctor_profiles dp
       JOIN users u ON u.id = dp.user_id
       WHERE u.role='doctor' AND dp.specialty IS NOT NULL
       GROUP BY specialty ORDER BY n DESC`,
    )
    .all();
  res.json({ specialties: rows.map((r) => r.specialty), counts: rows });
});

/** Ciudades con consultorios georreferenciados (para el selector del mapa). */
router.get('/locations', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT city, ROUND(AVG(latitude), 5) AS lat, ROUND(AVG(longitude), 5) AS lng, COUNT(*) AS n
       FROM doctor_profiles
       WHERE city IS NOT NULL AND city <> '' AND latitude IS NOT NULL AND longitude IS NOT NULL
       GROUP BY city ORDER BY n DESC, city ASC`,
    )
    .all();
  res.json({
    locations: rows.map((r) => ({ city: r.city, lat: r.lat, lng: r.lng, count: r.n })),
  });
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const { lat, lng } = req.query;
  const userLat = coordinate(lat, -90, 90);
  const userLng = coordinate(lng, -180, 180);
  const user = db.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(id, 'doctor');
  if (!user) return res.status(404).json({ message: 'Doctor no encontrado.' });

  const availability = db
    .prepare(
      'SELECT * FROM doctor_availability WHERE doctor_id = ? AND active = 1 ORDER BY weekday, start_time',
    )
    .all(id);

  const reviews = db
    .prepare(
      `SELECT r.*, u.full_name AS patient_name
       FROM reviews r JOIN users u ON u.id = r.patient_id
       WHERE r.doctor_id = ? ORDER BY r.created_at DESC LIMIT 20`,
    )
    .all(id)
    .map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
      patientName: r.patient_name,
    }));

  const doctor = serializeDoctor(user);
  const distanceKm =
    userLat !== null && userLng !== null && doctor.latitude !== null && doctor.longitude !== null
      ? Math.round(haversineKm(userLat, userLng, doctor.latitude, doctor.longitude) * 10) / 10
      : null;

  res.json({ doctor: { ...doctor, distanceKm }, availability, reviews });
});

router.get('/:id/slots', (req, res) => {
  const id = Number(req.params.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(id, 'doctor');
  if (!user) return res.status(404).json({ message: 'Doctor no encontrado.' });

  const from = req.query.from || todayISO();
  const to = req.query.to || addDays(14);
  const slots = computeSlots(id, from, to);
  res.json({ slots, plan: getDoctorPlan(user.plan).limits });
});

router.get('/:id/reviews', (req, res) => {
  const id = Number(req.params.id);
  const reviews = db
    .prepare(
      `SELECT r.*, u.full_name AS patient_name FROM reviews r
       JOIN users u ON u.id = r.patient_id
       WHERE r.doctor_id = ? ORDER BY r.created_at DESC LIMIT 50`,
    )
    .all(id)
    .map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
      patientName: r.patient_name,
    }));
  res.json({ reviews });
});

export default router;
