import React, { useState } from 'react';
import { Check, Circle, Eye, EyeOff, Lock } from 'lucide-react';
import { PASSWORD_CHECKS } from '../../lib/password';
import { inputClass } from './styles';

interface PasswordFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  isNew: boolean; // choosing a password, so show the checklist
}

export const PasswordField: React.FC<PasswordFieldProps> = ({ label, value, onChange, isNew }) => {
  const [visible, setVisible] = useState(false);
  const met = PASSWORD_CHECKS.filter(check => check.test(value)).length;

  return (
    <div className="space-y-2">
      <label htmlFor="password" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      <div className="relative">
        <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          id="password"
          type={visible ? 'text' : 'password'}
          required
          autoComplete={isNew ? 'new-password' : 'current-password'}
          aria-describedby={isNew ? 'password-rules' : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputClass} pr-11`}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-blue-500 cursor-pointer"
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>

      {isNew && (
        <div id="password-rules" className="space-y-2 pt-1">
          <div className="h-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden" aria-hidden="true">
            <div
              className={`h-full transition-all duration-300 ${met === PASSWORD_CHECKS.length ? 'bg-emerald-500' : 'bg-amber-400'}`}
              style={{ width: `${(met / PASSWORD_CHECKS.length) * 100}%` }}
            />
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {PASSWORD_CHECKS.map(check => {
              const ok = check.test(value);
              return (
                <li
                  key={check.label}
                  className={`flex items-center gap-1.5 ${ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}
                >
                  {ok ? <Check size={13} aria-hidden="true" /> : <Circle size={13} aria-hidden="true" />}
                  {check.label}
                  <span className="sr-only">{ok ? ' (done)' : ' (still needed)'}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};
