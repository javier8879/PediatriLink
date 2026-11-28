import { useEffect, useState } from 'react';
import { listAccounts, removeAccount } from './session.js';
import { initials } from './ui.js';
import { Icon } from './icons.jsx';

/**
 * Lista de cuentas recordadas en este dispositivo.
 * Al elegir una se rellena el email; la contrasena se pide siempre.
 */
export default function SavedAccounts({ app, onPick }) {
  const [accounts, setAccounts] = useState([]);

  useEffect(() => {
    setAccounts(listAccounts(app));
  }, [app]);

  if (!accounts.length) return null;

  const forget = (email) => {
    removeAccount(app, email);
    setAccounts(listAccounts(app));
  };

  return (
    <div className="saved-accounts">
      <div className="saved-title">Continuar con</div>
      {accounts.map((account) => (
        <div className="saved-account" key={account.email}>
          <button
            type="button"
            className="sa-pick"
            onClick={() => onPick?.(account.email)}
          >
            <span className="avatar sm">{initials(account.fullName || account.email)}</span>
            <span className="sa-text">
              <span className="sa-name">{account.fullName || account.email}</span>
              <span className="sa-mail">{account.email}</span>
            </span>
          </button>
          <button
            type="button"
            className="sa-remove"
            aria-label={`Olvidar la cuenta ${account.email}`}
            title="Olvidar esta cuenta"
            onClick={() => forget(account.email)}
          >
            <Icon name="x" />
          </button>
        </div>
      ))}
    </div>
  );
}
