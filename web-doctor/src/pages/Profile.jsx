import { useEffect, useState } from 'react';
import { api } from '@medicitas/shared/api.js';
import { Icon } from '@medicitas/shared/icons.jsx';
import { useAuth } from '../auth.jsx';
import { PlanCompare } from '../components/PlanBenefits.jsx';
import ServerSettings from '../components/ServerSettings.jsx';
import NotificationSettings from '@medicitas/shared/NotificationSettings.jsx';
import { SPECIALTIES } from '@medicitas/shared';

export default function Profile() {
  const { user, profile, plan, refresh, setProfile } = useAuth();
  const [form, setForm] = useState({});
  const [professional, setProfessional] = useState({});
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  useEffect(() => {
    if (!profile) return;
    setForm({
      fullName: user?.fullName || '',
      email: user?.email || '',
      phone: user?.phone || '',
    });
    setProfessional({
      specialty: profile.specialty || '',
      licenseNumber: profile.licenseNumber || '',
      licenseIssuer: profile.licenseIssuer || '',
      yearsExperience: profile.yearsExperience ?? '',
      bio: profile.bio || '',
      clinicName: profile.clinicName || '',
      clinicAddress: profile.clinicAddress || '',
      city: profile.city || '',
      latitude: profile.latitude ?? '',
      longitude: profile.longitude ?? '',
      secondClinicAddress: profile.secondClinicAddress || '',
      languages: (profile.languages || []).join(', '),
      consultationPrice: profile.consultationPrice ?? '',
    });
  }, [profile, user]);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Tu navegador no permite obtener la ubicación.');
      return;
    }
    setLocating(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setProfessional((current) => ({
          ...current,
          latitude: Number(coords.latitude.toFixed(5)),
          longitude: Number(coords.longitude.toFixed(5)),
          city: current.city || 'Mi ubicación',
        }));
        setLocating(false);
      },
      () => {
        setLocationError('No se pudo obtener la ubicación. Revisa los permisos del navegador.');
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const save = async (e, payload, isProfessional) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const res = await api.put('/auth/me/profile', payload);
      setProfile(res.profile);
      await refresh();
      setMessage(isProfessional ? 'Perfil profesional actualizado.' : 'Datos actualizados.');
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
          <p>Informacion visible para los pacientes que reservan contigo.</p>
        </div>
        <span className={`badge ${user?.plan === 'completo' ? 'ok' : 'warn'}`}>
          Plan {plan?.label}
        </span>
      </div>

      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert ok">{message}</div>}

      <div className="grid cols-2" style={{ alignItems: 'start' }}>
        <form className="card" onSubmit={(e) => save(e, form, false)}>
          <h3>Datos de contacto</h3>
          <div className="field">
            <label htmlFor="fn">Nombre y apellidos</label>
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
              <label htmlFor="ph">Telefono</label>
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

        <form className="card" onSubmit={(e) => save(e, professional, true)}>
          <h3>Perfil profesional</h3>
          <div className="field">
            <label htmlFor="sp">Especialidad</label>
            <select
              id="sp"
              value={professional.specialty || ''}
              onChange={(e) => setProfessional({ ...professional, specialty: e.target.value })}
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
              <label htmlFor="ln">Colegiacion</label>
              <input
                id="ln"
                value={professional.licenseNumber || ''}
                onChange={(e) => setProfessional({ ...professional, licenseNumber: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="ye">Anos de experiencia</label>
              <input
                id="ye"
                type="number"
                min="0"
                value={professional.yearsExperience ?? ''}
                onChange={(e) =>
                  setProfessional({ ...professional, yearsExperience: Number(e.target.value) })
                }
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="cn">Clinica</label>
            <input
              id="cn"
              value={professional.clinicName || ''}
              onChange={(e) => setProfessional({ ...professional, clinicName: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="ca">Direccion</label>
            <input
              id="ca"
              value={professional.clinicAddress || ''}
              onChange={(e) => setProfessional({ ...professional, clinicAddress: e.target.value })}
            />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="pcity">Ciudad</label>
              <input
                id="pcity"
                value={professional.city || ''}
                onChange={(e) => setProfessional({ ...professional, city: e.target.value })}
                placeholder="Ej. Caracas"
              />
            </div>
            <div className="field">
              <label htmlFor="pcoords">Coordenadas</label>
              <input
                id="pcoords"
                className="coord-input"
                readOnly
                value={
                  professional.latitude !== '' && professional.longitude !== '' &&
                  professional.latitude !== null && professional.longitude !== null
                    ? `${professional.latitude}, ${professional.longitude}`
                    : 'Sin definir'
                }
              />
            </div>
          </div>
          <div className="inline" style={{ margin: '.4rem 0 .8rem' }}>
            <button type="button" className="btn ghost sm" onClick={useMyLocation} disabled={locating}>
              <Icon name="mapPin" /> {locating ? 'Localizando...' : 'Usar mi ubicación actual'}
            </button>
            <span className="muted small">Así aparecerás en el mapa de las familias.</span>
          </div>
          {locationError && <div className="alert warn">{locationError}</div>}

          <div className="field-row">
            <div className="field">
              <label htmlFor="lang">Idiomas</label>
              <input
                id="lang"
                value={professional.languages || ''}
                onChange={(e) => setProfessional({ ...professional, languages: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="price">Precio (EUR)</label>
              <input
                id="price"
                type="number"
                min="0"
                value={professional.consultationPrice ?? ''}
                onChange={(e) =>
                  setProfessional({ ...professional, consultationPrice: Number(e.target.value) })
                }
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="bio">Presentacion</label>
            <textarea
              id="bio"
              value={professional.bio || ''}
              onChange={(e) => setProfessional({ ...professional, bio: e.target.value })}
            />
          </div>
          <button className="btn primary" disabled={busy}>
            Guardar perfil profesional
          </button>
        </form>

        <form className="card" onSubmit={savePassword}>
          <h3>Contrasena</h3>
          <div className="field">
            <label htmlFor="cp">Contrasena actual</label>
            <input
              id="cp"
              type="password"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="np">Nueva contrasena</label>
            <input
              id="np"
              type="password"
              minLength={6}
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            />
          </div>
          <button className="btn primary" disabled={busy}>
            Cambiar contrasena
          </button>
        </form>

        <div className="stack">
          <NotificationSettings />
          <ServerSettings />
          <div className="card">
            <h3>Comparativa de planes</h3>
            <p className="muted small">
              Nivel actual: <strong>{plan?.label}</strong>. {plan?.tagline}.
            </p>
          </div>
          <PlanCompare role="doctor" />
        </div>
      </div>
    </div>
  );
}
