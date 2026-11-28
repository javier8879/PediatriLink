import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { otherAppUrl } from '@medicitas/shared/api.js';
import { getLastEmail } from '@medicitas/shared/session.js';
import SavedAccounts from '@medicitas/shared/SavedAccounts.jsx';
import DemoAccounts from '@medicitas/shared/DemoAccounts.jsx';
import { Icon } from '@medicitas/shared/icons.jsx';

export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('login');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);

  const [loginForm, setLoginForm] = useState(() => ({
    email: getLastEmail('paciente'),
    password: '',
  }));
  const [signForm, setSignForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    birthDate: '',
  });

  const submitLogin = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(loginForm.email, loginForm.password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitRegister = async (e) => {
    e.preventDefault();
    setError('');
    setOk('');
    setBusy(true);
    try {
      await register(signForm);
      setOk('Cuenta creada con plan Básico. Completa el perfil de tu hijo/a para desbloquear todos los beneficios.');
      navigate('/completar-perfil');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // Acceso rapido desde la lista de cuentas de prueba.
  const quickLogin = async (email, password) => {
    setError('');
    setOk('');
    setBusy(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <aside className="auth-hero">
        <div className="brand">
          <span className="logo">P</span>
          <span>PediatriLink</span>
        </div>

        <div className="hero-main">
          <h1>
            La salud de tus hijos, <span className="grad">sin esperas</span>.
          </h1>
          <p className="lead">
            Encuentra pediatras, reserva en segundos y lleva el historial de tu hijo/a siempre
            contigo. Todo desde una sola app.
          </p>

          <ul className="hero-list">
            <li>
              <span className="tick">
                <Icon name="check" />
              </span>
              Reserva confirmada al instante, sin llamadas
            </li>
            <li>
              <span className="tick">
                <Icon name="check" />
              </span>
              Videoconsulta y chat directo con el pediatra
            </li>
            <li>
              <span className="tick">
                <Icon name="check" />
              </span>
              Historial, recetas e informes de tu hijo/a en un solo lugar
            </li>
          </ul>
        </div>

        <div className="hero-foot">
          <Icon name="shield" />
          Los datos de tu hijo/a solo se comparten con los pediatras que le atienden.
        </div>
      </aside>

      <main className="auth-panel">
        <div className="auth-card">
          <h2>{tab === 'login' ? 'Bienvenido de nuevo' : 'Crea tu cuenta'}</h2>
          <p className="muted small" style={{ marginBottom: '1.1rem' }}>
            {tab === 'login'
              ? 'Accede para gestionar las citas y la salud de tu hijo/a.'
              : 'Empieza con lo básico y desbloquea todo cuando quieras.'}
          </p>

          <div className="tabs">
            <button className={tab === 'login' ? 'active' : ''} onClick={() => setTab('login')}>
              Entrar
            </button>
            <button className={tab === 'signup' ? 'active' : ''} onClick={() => setTab('signup')}>
              Crear cuenta
            </button>
          </div>

          {error && <div className="alert error">{error}</div>}
          {ok && <div className="alert ok">{ok}</div>}

          {tab === 'login' ? (
            <>
              <form onSubmit={submitLogin}>
                <SavedAccounts
                  app="paciente"
                  onPick={(email) => {
                    setLoginForm({ email, password: '' });
                    document.getElementById('password')?.focus();
                  }}
                />
                <div className="field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="tu@correo.es"
                  required
                  value={loginForm.email}
                  onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="password">Contraseña</label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  required
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                />
              </div>
                <button className="btn primary block" disabled={busy}>
                  {busy ? 'Entrando...' : 'Entrar'}
                  {!busy && <Icon name="arrowRight" />}
                </button>
              </form>

              <DemoAccounts role="patient" onLogin={quickLogin} busy={busy} />
            </>
          ) : (
            <form onSubmit={submitRegister}>
              <div className="alert info">
                Con datos básicos registramos a tu hijo/a en el plan <strong>Básico</strong>. Podrás
                completar su perfil después y desbloquear el plan <strong>Completo</strong>.
              </div>
              <div className="field">
                <label htmlFor="name">Nombre del niño/a</label>
                <input
                  id="name"
                  placeholder="Nombre y apellidos"
                  required
                  minLength={3}
                  value={signForm.fullName}
                  onChange={(e) => setSignForm({ ...signForm, fullName: e.target.value })}
                />
              </div>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="semail">Email</label>
                  <input
                    id="semail"
                    type="email"
                    placeholder="tu@correo.es"
                    required
                    value={signForm.email}
                    onChange={(e) => setSignForm({ ...signForm, email: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="phone">Teléfono del tutor/a</label>
                  <input
                    id="phone"
                    placeholder="600 000 000"
                    required
                    value={signForm.phone}
                    onChange={(e) => setSignForm({ ...signForm, phone: e.target.value })}
                  />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="pass">Contraseña</label>
                  <input
                    id="pass"
                    type="password"
                    placeholder="Minimo 6 caracteres"
                    required
                    minLength={6}
                    value={signForm.password}
                    onChange={(e) => setSignForm({ ...signForm, password: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="birth">Fecha de nacimiento del niño/a</label>
                  <input
                    id="birth"
                    type="date"
                    required
                    value={signForm.birthDate}
                    onChange={(e) => setSignForm({ ...signForm, birthDate: e.target.value })}
                  />
                </div>
              </div>
              <button className="btn primary block" disabled={busy}>
                {busy ? 'Creando cuenta...' : 'Crear cuenta basica'}
                {!busy && <Icon name="arrowRight" />}
              </button>
            </form>
          )}

          <div className="muted small" style={{ marginTop: '1.1rem', textAlign: 'center' }}>
            ¿Eres pediatra?{' '}
            <a href={otherAppUrl('doctor')} target="_blank" rel="noreferrer">
              Usa el portal del pediatra
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
