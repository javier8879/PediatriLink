import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@medicitas/shared/api.js';
import { useAuth } from '../auth.jsx';
import { PlanCompare } from '../components/PlanBenefits.jsx';
import ServerSettings from '../components/ServerSettings.jsx';
import NotificationSettings from '@medicitas/shared/NotificationSettings.jsx';

export default function Profile() {
  const { user, profile, plan, refresh, setProfile } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({});
  const [medical, setMedical] = useState({});
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setForm({
      fullName: user?.fullName || '',
      email: user?.email || '',
      phone: user?.phone || '',
    });
    setMedical({
      birthDate: profile.birthDate || '',
      gender: profile.gender || '',
      dni: profile.dni || '',
      address: profile.address || '',
      bloodType: profile.bloodType || '',
      allergies: profile.allergies || '',
      conditions: profile.conditions || '',
      medications: profile.medications || '',
      insurance: profile.insurance || '',
      emergencyContactName: profile.emergencyContactName || '',
      emergencyContactPhone: profile.emergencyContactPhone || '',
      notes: profile.notes || '',
    });
  }, [profile, user]);

  const saveBasic = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const res = await api.put('/auth/me/profile', form);
      setProfile(res.profile);
      await refresh();
      setMessage('Datos actualizados.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveMedical = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const res = await api.put('/auth/me/profile', medical);
      setProfile(res.profile);
      await refresh();
      setMessage('Datos del niño/a actualizados.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const res = await api.post('/auth/me/password', passwords);
      setMessage(res.message);
      setPasswords({ currentPassword: '', newPassword: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Mi perfil</h1>
          <p>Gestiona tus datos y tu nivel de registro.</p>
        </div>
        <span className={`badge ${user?.plan === 'completo' ? 'ok' : 'warn'}`}>
          Plan {plan?.label}
        </span>
      </div>

      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert ok">{message}</div>}

      <div className="grid cols-2" style={{ alignItems: 'start' }}>
        <form className="card" onSubmit={saveBasic}>
          <h3>Datos de la familia</h3>
          <div className="field">
            <label htmlFor="fn">Nombre del niño/a</label>
            <input
              id="fn"
              value={form.fullName || ''}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="em">Email</label>
              <input
                id="em"
                type="email"
                value={form.email || ''}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="ph">Teléfono</label>
              <input
                id="ph"
                value={form.phone || ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </div>
          <button className="btn primary" disabled={busy}>
            Guardar cambios
          </button>
        </form>

        <form className="card" onSubmit={saveMedical}>
          <h3>Datos del niño/a</h3>
          {user?.plan !== 'completo' && (
            <div className="alert warn">
              Con el plan Básico esta información no se comparte con los pediatras.{' '}
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => navigate('/completar-perfil')}
              >
                Completar perfil
              </button>
            </div>
          )}
          <div className="field-row">
            <div className="field">
              <label htmlFor="bd">Fecha de nacimiento</label>
              <input
                id="bd"
                type="date"
                value={medical.birthDate || ''}
                onChange={(e) => setMedical({ ...medical, birthDate: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="gen">Sexo</label>
              <select
                id="gen"
                value={medical.gender || ''}
                onChange={(e) => setMedical({ ...medical, gender: e.target.value })}
              >
                <option value="">Sin indicar</option>
                <option>Mujer</option>
                <option>Hombre</option>
                <option>Otro</option>
                <option>Prefiero no decir</option>
              </select>
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="dn">DNI / NIE</label>
              <input
                id="dn"
                value={medical.dni || ''}
                onChange={(e) => setMedical({ ...medical, dni: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="bt">Grupo sanguineo</label>
              <input
                id="bt"
                value={medical.bloodType || ''}
                onChange={(e) => setMedical({ ...medical, bloodType: e.target.value })}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="ad">Direccion</label>
            <input
              id="ad"
              value={medical.address || ''}
              onChange={(e) => setMedical({ ...medical, address: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="al">Alergias</label>
            <input
              id="al"
              value={medical.allergies || ''}
              onChange={(e) => setMedical({ ...medical, allergies: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="co">Enfermedades cronicas</label>
            <input
              id="co"
              value={medical.conditions || ''}
              onChange={(e) => setMedical({ ...medical, conditions: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="me">Medicacion</label>
            <input
              id="me"
              value={medical.medications || ''}
              onChange={(e) => setMedical({ ...medical, medications: e.target.value })}
            />
          </div>
          <button className="btn primary" disabled={busy}>
            Guardar datos del niño/a
          </button>
        </form>

        <form className="card" onSubmit={savePassword}>
          <h3>Contraseña</h3>
          <div className="field">
            <label htmlFor="cp">Contraseña actual</label>
            <input
              id="cp"
              type="password"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="np">Nueva contraseña</label>
            <input
              id="np"
              type="password"
              minLength={6}
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            />
          </div>
          <button className="btn primary" disabled={busy}>
            Cambiar contraseña
          </button>
        </form>

        <div className="stack">
          <NotificationSettings />
          <ServerSettings />
          <div className="card">
            <h3>Comparativa de planes</h3>
            <p className="muted small">
              Tu plan actual: <strong>{plan?.label}</strong>. {plan?.tagline}.
            </p>
          </div>
          <PlanCompare role="patient" />
        </div>
      </div>
    </div>
  );
}
