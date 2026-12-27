import { isAuthError, isAuthWeakPasswordError } from '@supabase/supabase-js';
import { PASSWORD_RULE } from '../../lib/password';

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Email or password is incorrect.',
  user_already_exists: 'An account with this email already exists. Sign in instead.',
  email_address_invalid: 'That email address was not accepted. Check it for typing mistakes.',
  email_address_not_authorized: 'We cannot send email to this address yet. Please contact the app owner.',
  over_email_send_rate_limit: 'Too many emails were requested. Wait a while, then try again.',
  over_request_rate_limit: 'Too many attempts. Wait a few minutes, then try again.',
  same_password: 'Choose a password that is different from your current one.',
  signup_disabled: 'New sign-ups are turned off.'
};

export function friendlyError(error: unknown, isSignIn: boolean): string {
  if (isAuthWeakPasswordError(error)) {
    if (isSignIn) {
      return `Your password is too weak to sign in. Choose "Forgot password?" to set a new one. ${PASSWORD_RULE}`;
    }
    return error.reasons.includes('pwned')
      ? 'This password has appeared in a data breach. Please choose a different one.'
      : `Your password is not strong enough. ${PASSWORD_RULE}`;
  }
  if (isAuthError(error)) {
    if (error.name === 'AuthRetryableFetchError') {
      return 'Could not reach the server. Check your internet connection and try again.';
    }
    if (error.code && MESSAGES[error.code]) return MESSAGES[error.code];
  }
  return error instanceof Error && error.message ? error.message : 'Something went wrong. Please try again.';
}
