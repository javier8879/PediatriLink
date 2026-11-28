import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';

import { db } from './db.js';
import { attachUser } from './auth.js';
import authRoutes from './routes/auth.routes.js';
import doctorsRoutes from './routes/doctors.routes.js';
import centersRoutes from './routes/centers.routes.js';
import appointmentsRoutes from './routes/appointments.routes.js';
import doctorRoutes from './routes/doctor.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import messagesRoutes from './routes/messages.routes.js';
import metaRoutes from './routes/meta.routes.js';
import adminRoutes from './routes/admin.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..', '..');
const PORT = Number(process.env.PORT || 4000);

const app = express();

app.use(
  cors({
    exposedHeaders: ['X-Mediticas-Token'],
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(attachUser);

if (process.env.MEDICITAS_LOG !== '0') {
  app.use((req, res, next) => {
    const started = Date.now();
    res.on('finish', () => {
      console.log(
        `${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - started}ms ` +
          `ua=${(req.headers['user-agent'] || '').slice(0, 40)}`,
      );
    });
    next();
  });
}

app.get('/api', (_req, res) => {
  res.json({
    service: 'MediCitas API',
    version: '1.0.0',
    apps: {
      paciente: '/paciente',
      doctor: '/doctor',
    },
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorsRoutes);
app.use('/api/centers', centersRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/doctor', doctorRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/meta', metaRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'Endpoint no encontrado.' });
});

/* ------------------------------------------------------------------ */
/* Servir las apps web compiladas (produccion)                          */
/* ------------------------------------------------------------------ */

const PACIENTE_DIST = path.join(ROOT, 'web-paciente', 'dist');
const DOCTOR_DIST = path.join(ROOT, 'web-doctor', 'dist');
const ADMIN_DIST = path.join(ROOT, 'web-admin', 'dist');

if (fs.existsSync(PACIENTE_DIST)) {
  app.use('/paciente', express.static(PACIENTE_DIST));
  app.get('/paciente/*', (_req, res) => res.sendFile(path.join(PACIENTE_DIST, 'index.html')));
}
if (fs.existsSync(DOCTOR_DIST)) {
  app.use('/doctor', express.static(DOCTOR_DIST));
  app.get('/doctor/*', (_req, res) => res.sendFile(path.join(DOCTOR_DIST, 'index.html')));
}
if (fs.existsSync(ADMIN_DIST)) {
  app.use('/admin', express.static(ADMIN_DIST));
  app.get('/admin/*', (_req, res) => res.sendFile(path.join(ADMIN_DIST, 'index.html')));
}

app.get('/', (_req, res) => {
  res.type('html').send(`
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>PediatriLink</title>
<style>
  body{margin:0;font-family:system-ui,sans-serif;background:#0b1020;color:#eaf0ff;display:grid;place-items:center;min-height:100vh}
  .box{max-width:640px;padding:2.5rem;text-align:center}
  h1{font-size:2rem;margin-bottom:.3rem}
  p{color:#9fb0d8}
  a.app{display:block;margin:.8rem 0;padding:1rem 1.2rem;border-radius:14px;border:1px solid #26325c;background:#161f3d;color:#eaf0ff;text-decoration:none;font-weight:600}
  a.app:hover{border-color:#4f8cff}
  a.app small{display:block;font-weight:400;color:#9fb0d8;margin-top:.25rem}
</style>
</head>
<body>
  <div class="box">
    <h1>PediatriLink</h1>
    <p>Sistema de Gestión de Citas Médicas Pediátricas con Asignación Dinámica. Elige tu portal.</p>
    <a class="app" href="/paciente/">Portal de Familias<small>Reserva citas para tu hijo/a, consulta su historial y habla con el pediatra</small></a>
    <a class="app" href="/doctor/">Portal del Pediatra<small>Agenda pediátrica, informes clínicos y métricas</small></a>
    <a class="app" href="/admin/">Administración<small>Consultorios, ocupación y asignación dinámica</small></a>
  </div>
</body>
</html>`);
});

/* ------------------------------------------------------------------ */
/* Errores                                                              */
/* ------------------------------------------------------------------ */

app.use((err, _req, res, _next) => {
  console.error('[api error]', err);
  res.status(err.status || 500).json({ message: err.message || 'Error interno del servidor.' });
});

const server = app.listen(PORT, () => {
  console.log(`MediCitas API escuchando en http://localhost:${PORT}`);
});

process.on('SIGINT', () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
});

export default app;
