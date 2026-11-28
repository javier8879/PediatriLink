import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@medicitas/shared/icons.jsx';
import { api } from '@medicitas/shared/api.js';
import { useAuth } from '../auth.jsx';
import { PlanCompare } from '../components/PlanBenefits.jsx';
import { SPECIALTIES } from '@medicitas/shared';

const EMPTY = {
  licenseNumber: '',
  licenseIssuer: '',
  yearsExperience: '',
  clinicName: '',
  clinicAddress: '',
  city: '',
  latitude: '',
  longitude: '',
  secondClinicAddress: '',
  bio: '',
  languages: '',
  consultationPrice: '',
  specialty: '',
};

export default function CompleteProfile() {
  const { profile, refresh, user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    ...EMPTY,
    ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, profile?.[k] ?? ''])),
  });
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Tu navegador no permite obtener la ubicación.');
      return;
    }
    setLocating(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setForm((current) => ({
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

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setOk('');
    setBusy(true);
    try {
      const data = await api.post('/auth/complete-profile', form);
      await refresh();
      setOk(data.message);
      setTimeout(() => navigate('/'), 900);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (user?.plan === 'completo') {
    return (
      <div className="stack">
        <div className="page-head">
          <div>
            <h1>Tu perfil profesional esta completo</h1>
            <p>Ya tienes todos los beneficios del plan Completo.</p>
          </div>
          <span className="badge ok">Plan Completo</span>
        </div>
        <div className="card">
          <p className="muted">Puedes actualizar tus datos profesionales desde "Mi perfil".</p>
          <div className="btn-row">
            <button className="btn primary" onClick={() => navigate('/perfil')}>
              Ir a mi perfil
            </button>
            <button className="btn ghost" onClick={() => navigate('/')}>
              Volver al panel
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Completa tu perfil profesional</h1>
          <p>
            Con el alta basica tienes una agenda limitada. Con estos datos pasas al plan Completo.
          </p>
        </div>
        <span className="badge warn">Plan Basico actual</span>
      </div>

      {error && <div className="alert error">{error}</div>}
      {ok && <div className="alert ok">{ok}</div>}

      <div className="grid cols-2" style={{ alignItems: 'start' }}>
        <form className="card" onSubmit={submit}>
          <h3>Datos obligatorios</h3>
          <div className="field">
            <label htmlFor="sp">Especialidad</label>
            <select id="sp" required value={form.specialty} onChange={set('specialty')}>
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
              <label htmlFor="ln">Número de colegiación</label>
              <input id="ln" required value={form.licenseNumber} onChange={set('licenseNumber')} />
            </div>
            <div className="field">
              <label htmlFor="li">Colegio de emision</label>
              <input
                id="li"
                required
                value={form.licenseIssuer}
                onChange={set('licenseIssuer')}
                placeholder="Colegio de Médicos del Distrito Capital"
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="ye">Anos de experiencia</label>
            <input
              id="ye"
              type="number"
              min="0"
              required
              value={form.yearsExperience}
              onChange={set('yearsExperience')}
            />
          </div>
          <div className="field">
            <label htmlFor="cn">Nombre de la clínica</label>
            <input id="cn" required value={form.clinicName} onChange={set('clinicName')} />
          </div>
          <div className="field">
            <label htmlFor="ca">Dirección de la clínica</label>
            <input
              id="ca"
              required
              value={form.clinicAddress}
              onChange={set('clinicAddress')}
              placeholder="Calle, numero, ciudad, CP"
            />
          </div>

          <div className="field-row" style={{ marginTop: '.7rem' }}>
            <div className="field">
              <label htmlFor="city">Ciudad del consultorio</label>
              <input
                id="city"
                value={form.city}
                onChange={set('city')}
                placeholder="Ej. Caracas"
              />
            </div>
            <div className="field">
              <label htmlFor="coords">Coordenadas</label>
              <input
                id="coords"
                className="coord-input"
                readOnly
                value={
                  form.latitude !== '' && form.longitude !== ''
                    ? `${form.latitude}, ${form.longitude}`
                    : 'Sin definir'
                }
                placeholder="Latitud, longitud"
              />
            </div>
          </div>
          <div className="inline" style={{ marginTop: '.5rem' }}>
            <button type="button" className="btn ghost sm" onClick={useMyLocation} disabled={locating}>
              <Icon name="mapPin" /> {locating ? 'Localizando...' : 'Usar mi ubicación actual'}
            </button>
            <span className="muted small">
              Las familias podrán encontrarte en el mapa y ordenarte por cercanía.
            </span>
          </div>
          {locationError && <div className="alert warn" style={{ marginTop: '.5rem' }}>{locationError}</div>}

          <h3 style={{ marginTop: '1rem' }}>Datos adicionales</h3>
          <div className="field">
            <label htmlFor="ca2">Segunda clínica (opcional)</label>
            <input id="ca2" value={form.secondClinicAddress} onChange={set('secondClinicAddress')} />
          </div>
          <div className="field">
            <label htmlFor="lang">Idiomas (separados por coma)</label>
            <input id="lang" value={form.languages} onChange={set('languages')} placeholder="Espanol, Ingles" />
          </div>
          <div className="field">
            <label htmlFor="price">Precio de la consulta (EUR)</label>
            <input
              id="price"
              type="number"
              min="0"
              value={form.consultationPrice}
              onChange={set('consultationPrice')}
            />
          </div>
          <div className="field">
            <label htmlFor="bio">Presentacion</label>
            <textarea id="bio" value={form.bio} onChange={set('bio')} />
          </div>

          <div className="btn-row">
            <button className="btn primary" disabled={busy}>
              {busy ? 'Guardando...' : 'Completar perfil y desbloquear beneficios'}
            </button>
            <button type="button" className="btn ghost" onClick={() => navigate('/')} disabled={busy}>
              Continuar despues
            </button>
          </div>
        </form>

        <div className="stack">
          <div className="card">
            <h3>Que ganas con el plan Completo</h3>
            <p className="muted small">
              Con el plan Básico puedes recibir como máximo 3 citas al día, con huecos de 60 minutos
              y publicando disponibilidad con 30 dias de vista. Al completar tu perfil tienes agenda
              de 15 minutos, videoconsulta, chat con familias, métricas e ingresos.
            </p>
          </div>
          <PlanCompare role="doctor" />
        </div>
      </div>
    </div>
  );
}
