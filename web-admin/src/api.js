const KEY = 'pediatrilink.adminKey';
const API_ROOT = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

export function getAdminKey() {
  try {
    return localStorage.getItem(KEY) || '';
  } catch {
    return '';
  }
}

export function setAdminKey(value) {
  try {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
  } catch {
    /* almacenamiento no disponible */
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json', 'x-admin-key': getAdminKey() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${API_ROOT}/admin${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }

  if (!res.ok) {
    const error = new Error(data?.message || `Error ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return data;
}

export const adminApi = {
  overview: (date) => request(`/overview?date=${encodeURIComponent(date)}`),
  createRoom: (room) => request('/rooms', { method: 'POST', body: room }),
  updateRoom: (id, room) => request(`/rooms/${id}`, { method: 'PUT', body: room }),
  deactivateRoom: (id) => request(`/rooms/${id}`, { method: 'DELETE' }),
  assignRoom: (appointmentId, roomId) =>
    request(`/appointments/${appointmentId}/room`, { method: 'PATCH', body: { roomId } }),
};
