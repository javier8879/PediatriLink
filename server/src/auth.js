import crypto from 'node:crypto';
import { db } from './db.js';

const SECRET =
  process.env.MEDICITAS_SECRET || 'medicitas-dev-secret-cambia-en-produccion';
// Sesion de larga duracion: 30 dias. Se renueva sola con el uso (ver attachUser).
const TOKEN_TTL_SECONDS = Number(process.env.MEDICITAS_TOKEN_TTL || 60 * 60 * 24 * 30);

/* ------------------------------------------------------------------ */
/* Contrasenas: scrypt + salt aleatorio                                */
/* ------------------------------------------------------------------ */

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  try {
    const [algo, salt, hash] = String(stored).split('$');
    if (algo !== 'scrypt' || !salt || !hash) return false;
    const candidate = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, 'hex');
    if (candidate.length !== expected.length) return false;
    return crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Tokens: JWT HS256 implementado sobre crypto nativo                   */
/* ------------------------------------------------------------------ */

const b64url = (buf) =>
  Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const b64urlDecode = (str) =>
  Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');

function sign(data) {
  return b64url(crypto.createHmac('sha256', SECRET).update(data).digest());
}

export function signToken(payload, ttlSeconds = TOKEN_TTL_SECONDS) {
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + ttlSeconds };
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify(body));
  const signature = sign(`${header}.${claims}`);
  return `${header}.${claims}.${signature}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, claims, signature] = parts;
  const expected = sign(`${header}.${claims}`);
  if (signature.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const payload = JSON.parse(b64urlDecode(claims));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Middlewares                                                         */
/* ------------------------------------------------------------------ */

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    role: user.role,
    email: user.email,
    fullName: user.full_name,
    phone: user.phone,
    plan: user.plan,
    profileComplete: !!user.profile_complete,
    status: user.status,
    createdAt: user.created_at,
  };
}

export function findUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

export function attachUser(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const payload = verifyToken(token);
  if (payload) {
    const user = findUserById(payload.sub);
    if (user && user.status !== 'bloqueado') {
      req.user = user;
      req.tokenPayload = payload;

      // Renovacion deslizante: si queda menos de la mitad del TTL emitimos
      // otro token y el cliente lo guarda. Asi la sesion no caduca mientras
      // se use la app.
      const now = Math.floor(Date.now() / 1000);
      if (!payload.exp || payload.exp - now < TOKEN_TTL_SECONDS / 2) {
        res.setHeader(
          'X-Mediticas-Token',
          signToken({ sub: user.id, role: user.role, plan: user.plan }),
        );
      }
    }
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: 'Necesitas iniciar sesion.' });
  }
  next();
}

export function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Necesitas iniciar sesion.' });
    }
    if (req.user.role !== role) {
      return res.status(403).json({ message: 'No tienes permisos para esta accion.' });
    }
    next();
  };
}

export function emailExists(email) {
  return !!db.prepare('SELECT id FROM users WHERE email = ?').get(email);
}
