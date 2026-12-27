import React, { useEffect, useState } from 'react';
import { isAuthError } from '@supabase/supabase-js';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AlertCircle, ArrowLeft, Loader2, Mail, MailCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { isStrongPassword, PASSWORD_RULE } from '../lib/password';
import { useAuth } from '../context/AuthContext';
import { BrandPanel, Wordmark } from './auth/BrandPanel';
import { PasswordField } from './auth/PasswordField';
import { friendlyError } from './auth/errors';
import { inputClass, linkClass, primaryButtonClass } from './auth/styles';

type Mode = 'signIn' | 'signUp' | 'forgot' | 'newPassword';
type SentEmail = 'confirm' | 'reset';

const TITLES: Record<Mode, string> = {
  signIn: 'Welcome back',
  signUp: 'Create your account',
  forgot: 'Reset your password',
  newPassword: 'Choose a new password'
};

const BUTTONS: Record<Mode, string> = {
  signIn: 'Sign in',
  signUp: 'Create account',
  forgot: 'Send reset link',
  newPassword: 'Save password'
};

const RESEND_WAIT_SECONDS = 60;

const GoogleLogo: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

export const AuthScreen: React.FC = () => {
  const { isRecovering, finishRecovery, setHasWeakPassword } = useAuth();
  const [selectedMode, setMode] = useState<Mode>('signIn');
  const mode: Mode = isRecovering ? 'newPassword' : selectedMode;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<SentEmail | null>(null); // "check your email" screen
  const [wait, setWait] = useState(0); // seconds until the email can be resent
  const [notice, setNotice] = useState('');
  // An expired or used email link comes back with the reason in the URL.
  const [error, setError] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get('error_description') || ''
  );
  const [errorCount, setErrorCount] = useState(0); // replays the shake

  // Where email links and Google send the user back to.
  const redirectTo = window.location.origin + window.location.pathname;

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const showError = (message: string) => {
    setError(message);
    setErrorCount(count => count + 1);
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setSent(null);
    setPassword('');
    setError('');
    setNotice('');
  };

  const showSent = (kind: SentEmail) => {
    setSent(kind);
    setWait(RESEND_WAIT_SECONDS);
    setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if ((mode === 'signUp' || mode === 'newPassword') && !isStrongPassword(password)) {
      showError(`Your password is not strong enough. ${PASSWORD_RULE}`);
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signIn') {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (isAuthError(error) && error.code === 'email_not_confirmed') {
          setNotice('');
          setSent('confirm');
          setWait(0);
          return;
        }
        if (error) throw error;
        // Sign-in worked, but the password does not meet the current rules.
        if (data.weakPassword) setHasWeakPassword(true);
      } else if (mode === 'signUp') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirectTo }
        });
        if (error) throw error;
        if (!data.session) showSent('confirm');
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) throw error;
        showSent('reset');
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setHasWeakPassword(false);
        finishRecovery();
      }
    } catch (err) {
      showError(friendlyError(err, mode === 'signIn'));
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const { error } =
        sent === 'confirm'
          ? await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirectTo } })
          : await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
      setNotice('Email sent again.');
      setWait(RESEND_WAIT_SECONDS);
    } catch (err) {
      showError(friendlyError(err, false));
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
    if (error) showError(friendlyError(error, true));
  };

  const showTabs = !sent && (mode === 'signIn' || mode === 'signUp');

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50 dark:bg-[#0b1329] text-slate-900 dark:text-slate-100">
        <BrandPanel />

        <main className="flex items-center justify-center px-5 py-10">
          <div className="w-full max-w-sm space-y-6">
            <Wordmark className="lg:hidden" />

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={sent ?? mode}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.16 }}
                className="space-y-6"
              >
                {sent ? (
                  <div className="space-y-4">
                    <MailCheck size={40} className="text-blue-500" aria-hidden="true" />
                    <h1 className="font-display font-semibold text-2xl">Check your email</h1>
                    <p role="status" className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {sent === 'confirm' ? (
                        <>Open the confirmation link sent to <strong className="break-all">{email}</strong> to finish creating your account.</>
                      ) : (
                        <>If <strong className="break-all">{email}</strong> has an account, a password reset link is on its way.</>
                      )}
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Nothing there? Look in your spam folder
                      {sent === 'confirm' && ', or sign in if you already had an account'}.
                    </p>
                  </div>
                ) : (
                  <>
                    <h1 className="font-display font-semibold text-2xl">{TITLES[mode]}</h1>

                    {showTabs && (
                      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/70">
                        {(['signIn', 'signUp'] as const).map(tab => (
                          <button
                            key={tab}
                            type="button"
                            aria-pressed={mode === tab}
                            disabled={busy}
                            onClick={() => mode !== tab && switchMode(tab)}
                            className={`py-2 text-sm font-semibold rounded-lg focus-visible:outline-2 focus-visible:outline-blue-500 cursor-pointer ${
                              mode === tab
                                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {tab === 'signIn' ? 'Sign in' : 'Sign up'}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {error && (
                  <motion.div
                    key={errorCount}
                    role="alert"
                    animate={{ x: [0, -8, 8, -5, 5, 0] }}
                    transition={{ duration: 0.35 }}
                    className="flex gap-2 p-3 text-sm rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300"
                  >
                    <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{error}</span>
                  </motion.div>
                )}

                {sent ? (
                  <div className="space-y-4">
                    {notice && <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">{notice}</p>}
                    <button type="button" onClick={handleResend} disabled={busy || wait > 0} className={primaryButtonClass}>
                      {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                      {wait > 0 ? `Resend email in ${wait}s` : 'Resend email'}
                    </button>
                    <button type="button" onClick={() => switchMode('signIn')} className={`${linkClass} flex items-center gap-1.5 text-sm`}>
                      <ArrowLeft size={14} aria-hidden="true" /> Back to sign in
                    </button>
                  </div>
                ) : (
                  <>
                    <form onSubmit={handleSubmit} className="space-y-4">
                      {mode !== 'newPassword' && (
                        <div className="space-y-2">
                          <label htmlFor="email" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                            Email
                          </label>
                          <div className="relative">
                            <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                            <input
                              id="email"
                              type="email"
                              required
                              autoComplete="email"
                              placeholder="you@example.com"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              className={inputClass}
                            />
                          </div>
                        </div>
                      )}

                      {mode !== 'forgot' && (
                        <PasswordField
                          label={mode === 'newPassword' ? 'New password' : 'Password'}
                          value={password}
                          onChange={setPassword}
                          isNew={mode !== 'signIn'}
                        />
                      )}

                      {mode === 'signIn' && (
                        <div className="flex justify-end text-sm">
                          <button type="button" className={linkClass} onClick={() => switchMode('forgot')}>
                            Forgot password?
                          </button>
                        </div>
                      )}

                      <button type="submit" disabled={busy} className={primaryButtonClass}>
                        {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                        {BUTTONS[mode]}
                      </button>
                    </form>

                    {showTabs && (
                      <div className="space-y-4">
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                          or
                          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                        </div>
                        <button
                          type="button"
                          onClick={handleGoogle}
                          className="flex items-center justify-center gap-2.5 w-full py-2.5 text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-500 cursor-pointer"
                        >
                          <GoogleLogo />
                          Continue with Google
                        </button>
                      </div>
                    )}

                    {mode === 'forgot' && (
                      <button type="button" onClick={() => switchMode('signIn')} className={`${linkClass} flex items-center gap-1.5 text-sm`}>
                        <ArrowLeft size={14} aria-hidden="true" /> Back to sign in
                      </button>
                    )}
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
};
