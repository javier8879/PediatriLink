import { PATIENT_PLANS, DOCTOR_PLANS } from '@medicitas/shared';

export function BenefitsList({ plan, compact = false }) {
  return (
    <ul className="benefits">
      {plan.benefits.map((b) => (
        <li key={b.label} className={b.included ? 'on' : 'off'}>
          <span className="mark">{b.included ? '✓' : '✕'}</span>
          <span>
            {b.label}
            {b.note && <span className="note"> · {b.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PlanCompare({ role = 'patient', compact = false }) {
  const plans = role === 'doctor' ? DOCTOR_PLANS : PATIENT_PLANS;
  const basic = plans.basico;
  const complete = plans.completo;

  return (
    <div className="grid cols-2">
      <div className="card">
        <div className="card-title">
          <h3>Plan Básico</h3>
          <span className="badge muted">Gratuito</span>
        </div>
        <p className="muted small">{basic.tagline}</p>
        <BenefitsList plan={basic} compact={compact} />
      </div>
      <div className="card" style={{ borderColor: 'rgba(53,200,138,.45)' }}>
        <div className="card-title">
          <h3>Plan Completo</h3>
          <span className="badge ok">Gratuito</span>
        </div>
        <p className="muted small">{complete.tagline}</p>
        <BenefitsList plan={complete} compact={compact} />
      </div>
    </div>
  );
}
