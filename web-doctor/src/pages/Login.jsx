import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { otherAppUrl } from '@medicitas/shared/api.js';
import { SPECIALTIES } from '@medicitas/shared';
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
    email: getLastEmail('doctor'),
    password: '',
  }));
  const [signForm, setSignForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    specialty: '',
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
      setOk('Cuenta creada con plan Básico. Completa tu perfil profesional para desbloquear todo.');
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
            Tu consulta pediátrica, <span className="grad">sin papeleo</span>.
          </h1>
          <p className="lead">
            Publica tu disponibilidad, confirma citas y sigue a tus pacientes pediátricos desde un panel claro.
            Menos gestión, más tiempo para lo que importa.
          </p>

          <ul className="hero-list">
            <li>
              <span className="tick">
                <Icon name="check" />
              </span>
              Agenda inteligente con huecos de 15 o 30 minutos
            </li>
            <li>
              <span className="tick">
                <Icon name="check" />
              </span>
              Ficha clínica, notas y recetas en cada consulta
            </li>
            <li>
              <span className="tick">
                <Icon name="check" />
              </span>
              Métricas de actividad, valoraciones e ingresos
            </li>
          </ul>
        </div>

        <div className="hero-foot">
          <Icon name="shield" />
          Solo tú ves el historial clínico de tus pacientes pediátricos.
        </div>
      </aside>

      <main className="auth-panel">
        <div className="auth-card">
          <h2>{tab === 'login' ? 'Accede a tu consulta' : 'Alta de profesional'}</h2>
          <p className="muted small" style={{ marginBottom: '1.1rem' }}>
            {tab === 'login'
              ? 'Gestiona tu agenda pediátrica y tus pacientes en un solo lugar.'
              : 'Empieza con una agenda basica y amplia cuando verifiques tu perfil.'}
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
                  app="doctor"
                  onPick={(email) => {
                    setLoginForm({ email, password: '' });
                    document.getElementById('password')?.focus();
                  }}
                />
                <div className="field">
                <label htmlFor="email">Email profesional</label>
                <input
                  id="email"
                  type="email"
                  placeholder="tu@clinica.es"
                  required
                  autoComplete="email"
                  value={loginForm.email}
                  onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="password">Contraseña</label>
                <input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                />
              </div>
                <button className="btn primary block" disabled={busy}>
                  {busy ? 'Entrando...' : 'Entrar'}
                  {!busy && <Icon name="arrowRight" />}
                </button>
              </form>

              <DemoAccounts role="doctor" onLogin={quickLogin} busy={busy} />
            </>
          ) : (
            <form onSubmit={submitRegister}>
              <div className="alert info">
                El alta básica es inmediata: podrás publicar una agenda sencilla. Completando tu
                perfil profesional (colegiación, clínica, experiencia) desbloqueas el plan{' '}
                <strong>Completo</strong>.
              </div>
              <div className="field">
                <label htmlFor="name">Nombre y apellidos</label>
                <input
                  id="name"
                  placeholder="Dra. Nombre Apellidos"
                  required
                  minLength={3}
                  value={signForm.fullName}
                  onChange={(e) => setSignForm({ ...signForm, fullName: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="sp">Especialidad</label>
                <select
                  id="sp"
                  required
                  value={signForm.specialty}
                  onChange={(e) => setSignForm({ ...signForm, specialty: e.target.value })}
                >
                  <option value="">Selecciona...</option>
                  {SPECIALTIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="semail">Email</label>
                  <input
                    id="semail"
                    type="email"
                    placeholder="tu@clinica.es"
                    required
                    value={signForm.email}
                    onChange={(e) => setSignForm({ ...signForm, email: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="phone">Teléfono</label>
                  <input
                    id="phone"
                    placeholder="600 000 000"
                    required
                    value={signForm.phone}
                    onChange={(e) => setSignForm({ ...signForm, phone: e.target.value })}
                  />
                </div>
              </div>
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
              <button className="btn primary block" disabled={busy}>
                {busy ? 'Creando cuenta...' : 'Crear cuenta basica'}
                {!busy && <Icon name="arrowRight" />}
              </button>
            </form>
          )}

          <div className="muted small" style={{ marginTop: '1.1rem', textAlign: 'center' }}>
            ¿Eres familia?{' '}
            <a href={otherAppUrl('paciente')} target="_blank" rel="noreferrer">
              Usa el portal de familias
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
