import express from 'express';
import { db } from '../db.js';

const router = express.Router();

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

function serializeCenter(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    services: row.services || '',
    address: row.address || '',
    city: row.city || '',
    latitude: row.latitude,
    longitude: row.longitude,
    phone: row.phone || '',
    website: row.website || '',
  };
}

/** Hospitales y clinicas, con los mismos filtros de cercania del buscador. */
router.get('/', (req, res) => {
  const { q, city, type, lat, lng, radius, sort } = req.query;
  const userLat = coordinate(lat, -90, 90);
  const userLng = coordinate(lng, -180, 180);
  const hasLocation = userLat !== null && userLng !== null;
  const maxRadius = radius === undefined || radius === '' ? null : Math.min(Math.max(Number(radius) || 0, 1), 500);

  let centers = db
    .prepare('SELECT * FROM health_centers ORDER BY name')
    .all()
    .map((row) => {
      const center = serializeCenter(row);
      return {
        ...center,
        distanceKm:
          hasLocation
            ? Math.round(haversineKm(userLat, userLng, center.latitude, center.longitude) * 10) / 10
            : null,
      };
    });

  if (q) {
    const term = String(q).toLowerCase();
    centers = centers.filter((center) =>
      `${center.name} ${center.services} ${center.address} ${center.city}`.toLowerCase().includes(term),
    );
  }
  if (city) {
    const target = String(city).toLowerCase();
    centers = centers.filter((center) => center.city.toLowerCase() === target);
  }
  if (type === 'hospital' || type === 'clinica') {
    centers = centers.filter((center) => center.type === type);
  }
  if (maxRadius !== null) {
    centers = centers.filter((center) => center.distanceKm !== null && center.distanceKm <= maxRadius);
  }

  const byDistance = (a, b) => {
    if (a.distanceKm === null && b.distanceKm === null) return 0;
    if (a.distanceKm === null) return 1;
    if (b.distanceKm === null) return -1;
    return a.distanceKm - b.distanceKm;
  };
  centers = centers.sort((a, b) => {
    if (hasLocation && sort !== 'name') return byDistance(a, b) || a.name.localeCompare(b.name);
    return a.name.localeCompare(b.name);
  });

  res.json({
    centers,
    total: centers.length,
    near: hasLocation ? { lat: userLat, lng: userLng, radiusKm: maxRadius } : null,
  });
});

/** Ciudades con hospitales/clinicas georreferenciados. */
router.get('/locations', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT city, ROUND(AVG(latitude), 5) AS lat, ROUND(AVG(longitude), 5) AS lng, COUNT(*) AS n
       FROM health_centers
       WHERE city IS NOT NULL AND city <> ''
       GROUP BY city ORDER BY n DESC, city ASC`,
    )
    .all();
  res.json({
    locations: rows.map((row) => ({ city: row.city, lat: row.lat, lng: row.lng, count: row.n })),
  });
});

export default router;
