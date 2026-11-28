import { useState } from 'react';
import { DEMO_PASSWORD, DEMO_PATIENTS, DEMO_DOCTORS } from './demoAccounts.js';
import { initials } from './ui.js';
import { Icon } from './icons.jsx';

/**
 * Lista desplegable con las cuentas de demostracion.
 * El boton "Entrar" inicia sesion directamente (solo para demos).
 */
export default function DemoAccounts({ role = 'patient', onLogin, busy = false }) {
  const [open, setOpen] = useState(true);
  const accounts = role === 'doctor' ? DEMO_DOCTORS : DEMO_PATIENTS;

  return (
    <details
      className="demo-accounts"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        <span className="demo-title">
          <Icon name="users" />
          Cuentas de prueba
        </span>
        <span className="badge warn">Demo</span>
        <span className="demo-caret">
          <Icon name="chevronDown" />
        </span>
      </summary>

      <p className="muted small" style={{ margin: '.55rem 0 .5rem' }}>
        Contrasena para todas: <code>{DEMO_PASSWORD}</code>
      </p>

      <div className="demo-list">
        {accounts.map((account) => (
          <div className="demo-row" key={account.email}>
            <span className="avatar sm">{initials(account.name)}</span>
            <div className="demo-info">
              <span className="demo-name">
                <span className="demo-name-text">{account.name}</span>
                <span className={`badge ${account.plan === 'completo' ? 'ok' : 'muted'}`}>
                  {account.plan}
                </span>
              </span>
              <span className="demo-mail" title={account.email}>
                {account.detail} · {account.email}
              </span>
            </div>
            <button
              type="button"
              className="btn sm"
              disabled={busy}
              onClick={() => onLogin?.(account.email, DEMO_PASSWORD)}
            >
              Entrar
            </button>
          </div>
        ))}
      </div>
    </details>
  );
}
