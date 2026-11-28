import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@medicitas/shared/api.js';
import { useAuth } from '../auth.jsx';
import { PlanCompare } from '../components/PlanBenefits.jsx';

const EMPTY = {
  dni: '',
  address: '',
  gender: '',
  bloodType: '',
  allergies: '',
  conditions: '',
  medications: '',
  insurance: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  notes: '',
};

export default function CompleteProfile() {
  const { profile, refresh, user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    ...EMPTY,
    ...Object.fromEntries(
      Object.keys(EMPTY).map((k) => [k, profile?.[k] ?? '']),
    ),
  });
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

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
            <h1>Tu perfil esta completo</h1>
            <p>Ya tienes todos los beneficios del plan Completo desbloqueados.</p>
          </div>
          <span className="badge ok">Plan Completo</span>
        </div>
        <div className="card">
          <p className="muted">Puedes actualizar los datos del niño/a en cualquier momento desde "Mi perfil".</p>
          <div className="btn-row">
            <button className="btn primary" onClick={() => navigate('/perfil')}>
              Ir a mi perfil
            </button>
            <button className="btn ghost" onClick={() => navigate('/')}>
              Volver al inicio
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
          <h1>Completa el perfil de tu hijo/a</h1>
          <p>
            Con el registro basico tienes acceso limitado. Con estos datos pasas al plan Completo.
          </p>
        </div>
        <span className="badge warn">Plan Básico actual</span>
      </div>

      {error && <div className="alert error">{error}</div>}
      {ok && <div className="alert ok">{ok}</div>}

      <div className="grid cols-2" style={{ alignItems: 'start' }}>
        <form className="card" onSubmit={submit}>
          <h3>Datos obligatorios</h3>
          <div className="field-row">
            <div className="field">
              <label htmlFor="dni">DNI / NIE</label>
              <input id="dni" required value={form.dni} onChange={set('dni')} placeholder="12345678A" />
            </div>
            <div className="field">
              <label htmlFor="gender">Sexo</label>
              <select id="gender" required value={form.gender} onChange={set('gender')}>
                <option value="">Selecciona...</option>
                <option>Mujer</option>
                <option>Hombre</option>
                <option>Otro</option>
                <option>Prefiero no decir</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="address">Direccion completa</label>
            <input
              id="address"
              required
              value={form.address}
              onChange={set('address')}
              placeholder="Calle, numero, piso, ciudad, CP"
            />
          </div>

          <div className="field">
            <label htmlFor="bloodType">Grupo sanguineo</label>
            <select id="bloodType" required value={form.bloodType} onChange={set('bloodType')}>
              <option value="">Selecciona...</option>
              {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'No lo se'].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <h3 style={{ marginTop: '1rem' }}>Datos médicos del niño/a (opcionales)</h3>
          <div className="field">
            <label htmlFor="allergies">Alergias</label>
            <input
              id="allergies"
              value={form.allergies}
              onChange={set('allergies')}
              placeholder="Penicilina, polvo..."
            />
          </div>
          <div className="field">
            <label htmlFor="conditions">Enfermedades cronicas</label>
            <input
              id="conditions"
              value={form.conditions}
              onChange={set('conditions')}
              placeholder="Asma, diabetes..."
            />
          </div>
          <div className="field">
            <label htmlFor="medications">Medicacion habitual</label>
            <input id="medications" value={form.medications} onChange={set('medications')} />
          </div>
          <div className="field">
            <label htmlFor="insurance">Seguro médico</label>
            <input id="insurance" value={form.insurance} onChange={set('insurance')} placeholder="Seguros Caracas, Mapfre..." />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="ecn">Contacto de emergencia</label>
              <input id="ecn" value={form.emergencyContactName} onChange={set('emergencyContactName')} />
            </div>
            <div className="field">
              <label htmlFor="ecp">Teléfono de emergencia</label>
              <input id="ecp" value={form.emergencyContactPhone} onChange={set('emergencyContactPhone')} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="notes">Notas para el pediatra</label>
            <textarea id="notes" value={form.notes} onChange={set('notes')} />
          </div>

          <div className="btn-row">
            <button className="btn primary" disabled={busy}>
              {busy ? 'Guardando...' : 'Completar perfil y desbloquear beneficios'}
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => navigate('/')}
              disabled={busy}
            >
              Continuar despues
            </button>
          </div>
        </form>

        <div className="stack">
          <div className="card">
            <h3>Que ganas con el plan Completo</h3>
            <p className="muted small">
              Los datos que acabas de introducir solo se comparten con los pediatras que atienden las
              citas de tu hijo/a. Con el plan Básico, el historial médico queda oculto.
            </p>
          </div>
          <PlanCompare role="patient" />
        </div>
      </div>
    </div>
  );
}
