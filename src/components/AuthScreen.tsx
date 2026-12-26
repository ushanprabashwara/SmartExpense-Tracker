import React, { useState } from 'react';
import { PiggyBank } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

type Mode = 'signIn' | 'signUp' | 'forgot' | 'newPassword';

const TITLES: Record<Mode, string> = {
  signIn: 'Sign in to your account',
  signUp: 'Create an account',
  forgot: 'Reset your password',
  newPassword: 'Choose a new password'
};

const BUTTONS: Record<Mode, string> = {
  signIn: 'Sign In',
  signUp: 'Sign Up',
  forgot: 'Send Reset Link',
  newPassword: 'Save Password'
};

const inputClass = 'w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-white focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500';
const linkClass = 'text-blue-600 dark:text-blue-400 hover:underline cursor-pointer';

export const AuthScreen: React.FC = () => {
  const { isRecovering, finishRecovery } = useAuth();
  const [selectedMode, setMode] = useState<Mode>('signIn');
  const mode: Mode = isRecovering ? 'newPassword' : selectedMode;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // An expired or used email link comes back with the reason in the URL.
  const [error, setError] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get('error_description') || ''
  );

  // Where email links and Google send the user back to.
  const redirectTo = window.location.origin + window.location.pathname;

  const switchMode = (next: Mode) => {
    setMode(next);
    setPassword('');
    setError('');
    setMessage('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      if (mode === 'signIn') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === 'signUp') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirectTo }
        });
        if (error) throw error;
        if (!data.session) setMessage('Check your email for a confirmation link.');
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) throw error;
        setMessage('If that email has an account, a reset link is on its way.');
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        finishRecovery();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo }
    });
    if (error) setError(error.message);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-[#0b1329]">
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-5">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="p-2 rounded-xl bg-blue-600 text-white">
            <PiggyBank size={24} />
          </div>
          <span className="font-display font-bold text-xl text-slate-800 dark:text-white">
            <span className="text-blue-500">Smart</span>Expense
          </span>
          <h1 className="text-sm text-slate-500 dark:text-slate-400">{TITLES[mode]}</h1>
        </div>

        {error && (
          <div role="alert" className="p-3 text-xs rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}
        {message && (
          <div role="status" className="p-3 text-xs rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode !== 'newPassword' && (
            <input
              type="email"
              required
              autoComplete="email"
              aria-label="Email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          )}
          {mode !== 'forgot' && (
            <input
              type="password"
              required
              minLength={mode === 'signIn' ? undefined : 8}
              autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
              aria-label="Password"
              placeholder={mode === 'signIn' ? 'Password' : 'Password (at least 8 characters)'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl cursor-pointer"
          >
            {busy ? 'Please wait...' : BUTTONS[mode]}
          </button>
        </form>

        {(mode === 'signIn' || mode === 'signUp') && (
          <button
            type="button"
            onClick={handleGoogle}
            className="w-full py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
          >
            Continue with Google
          </button>
        )}

        <div className="flex flex-col items-center gap-2 text-xs">
          {mode === 'signIn' && (
            <>
              <button type="button" className={linkClass} onClick={() => switchMode('forgot')}>Forgot password?</button>
              <button type="button" className={linkClass} onClick={() => switchMode('signUp')}>Create an account</button>
            </>
          )}
          {(mode === 'signUp' || mode === 'forgot') && (
            <button type="button" className={linkClass} onClick={() => switchMode('signIn')}>Back to sign in</button>
          )}
        </div>
      </div>
    </div>
  );
};
