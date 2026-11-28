import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { PlanCompare } from '../components/PlanBenefits.jsx';

export default function Benefits() {
  const { user, plan } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Planes y beneficios</h1>
          <p>Empiezas con lo basico y desbloqueas todo completando tu perfil.</p>
        </div>
        <span className={`badge ${user?.plan === 'completo' ? 'ok' : 'muted'}`}>
          Plan {plan?.label}
        </span>
      </div>

      <div className="card">
        <p className="muted">
          El registro con datos basicos es inmediato y sin coste, pero limita la anticipacion de
          reservas, el numero de citas activas y las funciones de comunicacion. Al completar tu
          perfil (documentación, dirección, datos del niño/a) la plataforma te mantiene en el plan
          <strong> Completo</strong> sin coste adicional.
        </p>
        {user?.plan !== 'completo' && (
          <button className="btn primary" onClick={() => navigate('/completar-perfil')}>
            Completar mi perfil
          </button>
        )}
      </div>

      <PlanCompare role="patient" />

      <div className="card">
        <h3>Como afecta al resto de profesionales</h3>
        <p className="muted small">
          Cuando reservas con un pediatra, este solo ve el historial médico de tu hijo/a si el perfil familiar es Completo.
          Con el plan Básico ve los datos básicos, el motivo de la consulta y la edad aproximada,
          pero no las alergias, enfermedades ni los datos de contacto completos.
        </p>
      </div>
    </div>
  );
}
