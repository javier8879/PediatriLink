import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { api } from '@medicitas/shared/api.js';
import { useAuth } from '../auth.jsx';
import { initials } from '@medicitas/shared/ui.js';
import { Icon } from '@medicitas/shared/icons.jsx';
import {
  setupNativeNotifications,
  showNativeMessageNotification,
} from '@medicitas/shared/nativeNotifications.js';

const NAV = [
  { to: '/', label: 'Inicio', icon: 'home', end: true, group: 'Principal' },
  { to: '/buscar', label: 'Buscar pediatra', short: 'Buscar', icon: 'search', group: 'Principal' },
  { to: '/citas', label: 'Mis citas', icon: 'calendar', group: 'Principal' },
  { to: '/mensajes', label: 'Mensajes', icon: 'chat', group: 'Principal' },
  { to: '/notificaciones', label: 'Notificaciones', icon: 'bell', group: 'Principal' },
  { to: '/beneficios', label: 'Beneficios', icon: 'sparkles', group: 'Cuenta' },
  { to: '/perfil', label: 'Mi perfil', icon: 'user', group: 'Cuenta' },
];

// Destinos fijos de la barra inferior (maximo 5, como en las apps nativas).
const PRIMARY = ['/', '/buscar', '/citas', '/mensajes', '/perfil'];

export default function Layout({ children }) {
  const { user, plan, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [unread, setUnread] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [toast, setToast] = useState(null);
  const [open, setOpen] = useState(false);
  const prevMessages = useRef(null);
  const seenMessageIds = useRef(new Set());

  // Canal de Android + permiso + navegacion al tocar el aviso.
  useEffect(() => {
    setupNativeNotifications();
  }, []);

  useEffect(() => {
    let alive = true;

    const load = () =>
      api
        .get('/notifications')
        .then((d) => {
          if (!alive) return;
          const items = d.notifications || [];
          const messageItems = items.filter((n) => !n.read && n.type === 'message');
          const messagesUnread = messageItems.length;
          setUnread(d.unread || 0);
          setUnreadMessages(messagesUnread);

          const firstPoll = prevMessages.current === null;

          // Avisos para los mensajes que no habiamos visto antes.
          if (!firstPoll) {
            const fresh = messageItems.filter((n) => !seenMessageIds.current.has(n.id));
            if (fresh.length) {
              fresh.slice(0, 3).forEach((n) => {
                showNativeMessageNotification({
                  id: n.id,
                  title: n.title,
                  body: n.body,
                  link: n.link || '/mensajes',
                });
              });
              const latest = fresh[0];
              setToast({
                title: latest.title,
                body: latest.body,
                link: latest.link || '/mensajes',
              });
            }
          }

          messageItems.forEach((n) => seenMessageIds.current.add(n.id));
          if (seenMessageIds.current.size > 200) {
            seenMessageIds.current = new Set([...seenMessageIds.current].slice(-100));
          }
          prevMessages.current = messagesUnread;
        })
        .catch(() => {});

    load();
    const timer = setInterval(load, 30000);
    const onRefresh = () => load();
    window.addEventListener('medicitas:notifications', onRefresh);

    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('medicitas:notifications', onRefresh);
    };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Cierra el menu lateral al navegar y con Escape.
  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const isComplete = user?.plan === 'completo';
  const unreadOthers = Math.max(unread - unreadMessages, 0);
  const current =
    NAV.filter((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)))
      .sort((a, b) => b.to.length - a.to.length)[0] || null;

  const groups = [...new Set(NAV.map((n) => n.group))];

  const signOut = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className={`app ${open ? 'drawer-open' : ''}`}>
      <header className="topbar">
        <button
          className="icon-btn"
          aria-label="Abrir menu"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <Icon name="menu" />
        </button>
        <span className="topbar-title">{current?.label || 'MediCitas'}</span>
        <div className="topbar-actions">
          <NavLink to="/notificaciones" className="icon-btn" aria-label="Notificaciones">
            <Icon name="bell" />
            {unread > 0 && <span className="dot" />}
          </NavLink>
          <NavLink to="/perfil" className="avatar sm" aria-label="Mi perfil">
            {initials(user?.fullName)}
          </NavLink>
        </div>
      </header>

      <div className="shell">
        <button className="scrim" aria-label="Cerrar menu" onClick={() => setOpen(false)} />

        <aside className="sidebar" aria-label="Navegacion principal">
          <div className="inline" style={{ justifyContent: 'space-between' }}>
            <div className="brand">
              <span className="logo">P</span>
              <span>PediatriLink</span>
            </div>
            <button
              className="icon-btn sidebar-close"
              aria-label="Cerrar menu"
              onClick={() => setOpen(false)}
            >
              <Icon name="close" />
            </button>
          </div>
          <div className="brand-sub">Portal de familias</div>

          <nav className="nav">
            {groups.map((group) => (
              <div key={group}>
                <div className="nav-label">{group}</div>
                {NAV.filter((item) => item.group === group).map((item) => (
                  <NavLink key={item.to} to={item.to} end={item.end}>
                    <span className="nav-icon">
                      <Icon name={item.icon} />
                    </span>
                    <span>{item.label}</span>
                    {item.to === '/mensajes' && unreadMessages > 0 && (
                      <>
                        <span className="spacer" />
                        <span className="badge info">{unreadMessages}</span>
                      </>
                    )}
                    {item.to === '/notificaciones' && unreadOthers > 0 && (
                      <>
                        <span className="spacer" />
                        <span className="badge danger">{unreadOthers}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>

          {!isComplete && (
            <div className="upgrade-card">
              <span className="badge warn">Plan Básico</span>
              <p>
                Completa el perfil de tu hijo/a y desbloquea reservas a 90 días, videoconsulta, chat y reseñas.
              </p>
              <button className="btn primary block sm" onClick={() => navigate('/completar-perfil')}>
                <Icon name="sparkles" />
                Completar perfil
              </button>
            </div>
          )}

          <div className="spacer" />

          <div className="user-card">
            <span className="avatar sm">{initials(user?.fullName)}</span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="u-name">{user?.fullName}</div>
              <div className="u-meta">
                {plan?.label}
                {user?.email ? ` · ${user.email}` : ''}
              </div>
            </div>
            <button className="icon-btn" aria-label="Cerrar sesion" title="Cerrar sesion" onClick={signOut}>
              <Icon name="logout" />
            </button>
          </div>
        </aside>

        <main className="main">{children}</main>
      </div>

      <nav className="bottom-nav" aria-label="Accesos rapidos">
        {NAV.filter((n) => PRIMARY.includes(n.to)).map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end}>
            <Icon name={item.icon} />
            {item.to === '/mensajes' && unreadMessages > 0 && <span className="nav-dot" />}
            <span>{item.short || item.label}</span>
          </NavLink>
        ))}
      </nav>

      {toast && (
        <div className="toast" role="status">
          <span className="toast-icon">
            <Icon name="chat" />
          </span>
          <div className="toast-body">
            <div className="toast-title">{toast.title}</div>
            {toast.body && <div className="toast-text">{toast.body}</div>}
            <Link className="toast-link" to={toast.link} onClick={() => setToast(null)}>
              Abrir chat →
            </Link>
          </div>
          <button
            type="button"
            className="toast-close"
            aria-label="Cerrar aviso"
            onClick={() => setToast(null)}
          >
            <Icon name="x" />
          </button>
        </div>
      )}
    </div>
  );
}
