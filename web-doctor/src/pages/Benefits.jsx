import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { PlanCompare } from '../components/PlanBenefits.jsx';

export default function Benefits() {
  const { user, plan } = useAuth();

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Planes y beneficios</h1>
          <p>Empiezas con lo basico y desbloqueas todo completando tu perfil profesional.</p>
        </div>
        <span className={`badge ${user?.plan === 'completo' ? 'ok' : 'muted'}`}>
          Plan {plan?.label}
        </span>
      </div>

      <div className="card">
        <p className="muted">
          El alta basica te permite publicar una agenda sencilla de 60 minutos y un maximo de 3
          citas al dia. Al completar tu perfil profesional con los datos de colegiacion y clinica
          pasas al plan <strong>Completo</strong>: agenda de 15 minutos, hasta 20 citas diarias,
          videoconsulta, chat con pacientes, panel de metricas e ingresos.
        </p>
        {user?.plan !== 'completo' && (
          <Link className="btn primary" to="/completar-perfil">
            Completar mi perfil
          </Link>
        )}
      </div>

      <PlanCompare role="doctor" />

      <div className="card">
        <h3>Privacidad de tus pacientes</h3>
        <p className="muted small">
          El nivel de registro del paciente manda: si el paciente se registro con datos basicos, su
          historial medico, alergias y datos de contacto quedan ocultos para ti. Si completo su
          perfil, ves su informacion clinica completa.
        </p>
      </div>
    </div>
  );
}
