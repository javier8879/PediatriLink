/** Utilidades de presentacion compartidas por ambas apps. */

export function formatDate(value, opts = {}) {
  if (!value) return '-';
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...opts,
  });
}

export function formatDateLong(value) {
  return formatDate(value, { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
}

export function formatTime(value) {
  if (!value) return '-';
  if (/^\d{1,2}:\d{2}$/.test(value)) return value;
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISO(days, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function maskPhone(phone = '') {
  if (!phone) return '-';
  if (phone.length <= 4) return '*'.repeat(phone.length);
  return `${'*'.repeat(Math.max(phone.length - 4, 0))}${phone.slice(-4)}`;
}

export function maskEmail(email = '') {
  if (!email || !email.includes('@')) return '-';
  const [user, domain] = email.split('@');
  const visible = user.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(user.length - 2, 1))}@${domain}`;
}

export function ageFrom(birthDate) {
  if (!birthDate) return null;
  const d = new Date(`${birthDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (365.25 * 24 * 3600 * 1000));
}

export function statusLabel(status, map) {
  return map[status]?.label || status;
}

export function statusTone(status, map) {
  return map[status]?.color || 'muted';
}

/** Distancia legible para los resultados cercanos. */
export function formatDistance(km) {
  if (km === null || km === undefined) return 'Sin ubicación';
  if (km < 1) return `${Math.max(1, Math.round(km * 1000))} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}
