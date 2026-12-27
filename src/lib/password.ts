// Must match the password settings in Supabase (see docs/SUPABASE.md).
export const PASSWORD_CHECKS: { label: string; test: (password: string) => boolean }[] = [
  { label: '10 or more characters', test: p => p.length >= 10 },
  { label: 'Uppercase letter', test: p => /[A-Z]/.test(p) },
  { label: 'Lowercase letter', test: p => /[a-z]/.test(p) },
  { label: 'Number', test: p => /[0-9]/.test(p) },
  // The characters Supabase counts as symbols. A space does not count.
  { label: 'Symbol, such as ! @ #', test: p => /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/.test(p) }
];

export const PASSWORD_RULE =
  'At least 10 characters, with uppercase, lowercase, a number and a symbol.';

export function isStrongPassword(password: string): boolean {
  return PASSWORD_CHECKS.every(check => check.test(password));
}
