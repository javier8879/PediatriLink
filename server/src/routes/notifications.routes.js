import express from 'express';
import { requireAuth } from '../auth.js';
import {
  listNotifications,
  markNotificationsRead,
  getNotificationSettings,
  updateNotificationSettings,
} from '../services.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const items = listNotifications(req.user.id, Number(req.query.limit) || 40);
  res.json({
    notifications: items,
    unread: items.filter((n) => !n.read).length,
    unreadMessages: items.filter((n) => !n.read && n.type === 'message').length,
  });
});

router.post('/read', (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : null;
  const type = typeof req.body?.type === 'string' ? req.body.type : null;
  markNotificationsRead(req.user.id, { ids, type });
  res.json({ message: 'Notificaciones marcadas como leidas.' });
});

/* Preferencias: que avisos se crean para el usuario */
router.get('/settings', (req, res) => {
  res.json({ settings: getNotificationSettings(req.user.id) });
});

router.put('/settings', (req, res) => {
  const settings = updateNotificationSettings(req.user.id, req.body || {});
  res.json({ message: 'Preferencias de notificaciones actualizadas.', settings });
});

export default router;
