/**
 * Persistencia de sesion y cuentas recordadas.
 *
 * - La sesion guarda una "foto" del usuario/perfil/plan para poder abrir la
 *   app al instante y sobrevivir a cortes de red momentaneos.
 * - Las cuentas recordadas permiten volver a entrar sin escribir el email.
 *
 * Todo se guarda en localStorage, con claves propias por app.
 */

function storageKey(app, name) {
  return `medicitas.${name}.${app}`;
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* almacenamiento no disponible */
  }
}

function readString(key) {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function removeKey(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* almacenamiento no disponible */
  }
}

/* ------------------------------------------------------------------ */
/* Sesion                                                              */
/* ------------------------------------------------------------------ */

export function saveSession(app, snapshot) {
  if (!snapshot?.user) return;
  writeJSON(storageKey(app, 'session'), { ...snapshot, savedAt: Date.now() });
}

export function loadSession(app) {
  const data = readJSON(storageKey(app, 'session'), null);
  return data && data.user ? data : null;
}

export function clearSession(app) {
  removeKey(storageKey(app, 'session'));
}

/* ------------------------------------------------------------------ */
/* Cuentas recordadas                                                  */
/* ------------------------------------------------------------------ */

export function listAccounts(app) {
  const list = readJSON(storageKey(app, 'accounts'), []);
  return Array.isArray(list) ? list : [];
}

export function saveAccount(app, account) {
  if (!account?.email) return;
  const email = String(account.email).trim();
  if (!email) return;

  const list = listAccounts(app).filter(
    (a) => String(a.email).toLowerCase() !== email.toLowerCase(),
  );
  list.unshift({
    email,
    fullName: account.fullName || '',
    plan: account.plan || '',
    updatedAt: Date.now(),
  });
  writeJSON(storageKey(app, 'accounts'), list.slice(0, 6));

  try {
    localStorage.setItem(storageKey(app, 'lastEmail'), email);
  } catch {
    /* almacenamiento no disponible */
  }
}

export function removeAccount(app, email) {
  const target = String(email || '').toLowerCase();
  const list = listAccounts(app).filter((a) => String(a.email).toLowerCase() !== target);
  writeJSON(storageKey(app, 'accounts'), list);
  if (getLastEmail(app).toLowerCase() === target) {
    removeKey(storageKey(app, 'lastEmail'));
  }
}

export function getLastEmail(app) {
  return readString(storageKey(app, 'lastEmail'));
}
