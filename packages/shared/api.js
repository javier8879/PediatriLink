/**
 * Cliente HTTP compartido. Guarda el token en localStorage y lanza
 * errores con el mensaje del servidor para que las vistas los muestren.
 *
 * Cada app tiene su propio espacio de nombres (`medicitas.token.paciente`,
 * `medicitas.token.doctor`) porque en produccion ambas se sirven desde el
 * mismo host y comparten localStorage.
 */

let STORAGE_KEY = 'medicitas.token';
let DEFAULT_API_BASE = '';

export function configureApi({ storageKey, apiBase } = {}) {
  if (storageKey) STORAGE_KEY = storageKey;
  if (apiBase !== undefined) DEFAULT_API_BASE = apiBase;
}

/**
 * URL base de la API.
 * 1) valor guardado por el usuario en el movil (pantalla "Mi perfil > Servidor")
 * 2) variable de build VITE_API_URL
 * 3) ruta relativa "/api" (web servida por el propio backend)
 */
export function getApiBase() {
  try {
    const saved = localStorage.getItem('medicitas.apiBase');
    if (saved) return saved.replace(/\/$/, '');
  } catch {
    /* sin almacenamiento */
  }
  if (DEFAULT_API_BASE) return DEFAULT_API_BASE.replace(/\/$/, '');
  try {
    if (import.meta.env?.VITE_API_URL) return String(import.meta.env.VITE_API_URL).replace(/\/$/, '');
  } catch {
    /* no estamos en un bundle de Vite */
  }
  return '/api';
}

export function setApiBase(url) {
  try {
    if (url) localStorage.setItem('medicitas.apiBase', url.replace(/\/$/, ''));
    else localStorage.removeItem('medicitas.apiBase');
  } catch {
    /* sin almacenamiento */
  }
}

export function getToken() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(STORAGE_KEY, token);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* almacenamiento no disponible */
  }
}

export class ApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

async function request(method, path, body) {
  const headers = { Accept: 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const url = `${getApiBase()}${path}`;

  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      `No se pudo conectar con el servidor (${url}). Revisa la direccion del servidor en "Mi perfil".`,
      0,
      null,
    );
  }

  // Renovacion deslizante: el servidor emite un token nuevo cuando el actual
  // esta llegando a su fin. Lo guardamos sin que el usuario haga nada.
  const renewed = res.headers.get('X-Mediticas-Token');
  if (renewed) setToken(renewed);

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!res.ok) {
    const message =
      (data && (data.message || data.error)) || `Error ${res.status}`;
    throw new ApiError(message, res.status, data);
  }
  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  del: (path) => request('DELETE', path),
};

export function qs(params) {
  const usable = Object.entries(params || {}).filter(
    ([, v]) => v !== undefined && v !== null && v !== '',
  );
  if (!usable.length) return '';
  return `?${usable
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&')}`;
}

/**
 * Enlace a la otra app. En produccion las dos se sirven bajo el mismo host
 * (/paciente/ y /doctor/); en desarrollo cada una corre en su propio puerto.
 */
export function otherAppUrl(role) {
  const path = window.location.pathname;
  // Funciona tanto en /paciente/ y /doctor/ como en subcarpetas
  // (/medicitas/paciente/ -> /medicitas/doctor/).
  const match = path.match(/^(.*\/)(paciente|doctor)(?:\/|$)/);
  if (match) {
    return `${match[1]}${role === 'doctor' ? 'doctor' : 'paciente'}/`;
  }
  const port = role === 'doctor' ? '5174' : '5173';
  return `${window.location.protocol}//${window.location.hostname}:${port}/`;
}
