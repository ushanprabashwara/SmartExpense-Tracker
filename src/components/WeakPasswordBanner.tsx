import React from 'react';
import { useAuth } from '../context/AuthContext';
import { PASSWORD_RULE } from '../lib/password';

// Shown when someone signs in with a password that no longer meets the rules.
export const WeakPasswordBanner: React.FC = () => {
  const { hasWeakPassword, setHasWeakPassword } = useAuth();

  if (!hasWeakPassword) return null;

  return (
    <div role="alert" className="p-4 rounded-2xl border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/30 text-xs space-y-2 text-slate-700 dark:text-slate-200">
      <p>
        <strong>Your password is weak.</strong> Please change it: sign out, then choose "Forgot password?".
      </p>
      <p>New password rule: {PASSWORD_RULE}</p>
      <button onClick={() => setHasWeakPassword(false)} className="font-semibold underline cursor-pointer">
        Dismiss
      </button>
    </div>
  );
};
