// Data left in localStorage by the earlier browser-only version of the app.
import { AppData, DEFAULT_SETTINGS } from './database';

const KEYS = {
  transactions: 'smart_expense_transactions',
  savingsGoals: 'smart_expense_savings',
  billReminders: 'smart_expense_reminders',
  budget: 'smart_expense_budget',
  settings: 'smart_expense_settings'
};

// Returns null when there is nothing worth importing.
export function readBrowserData(): AppData | null {
  try {
    const read = (key: string, fallback: unknown) => JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback;
    const data: AppData = {
      transactions: read(KEYS.transactions, []),
      savingsGoals: read(KEYS.savingsGoals, []),
      billReminders: read(KEYS.billReminders, []),
      budget: Number(read(KEYS.budget, 0)) || 0,
      settings: { ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) }
    };
    const hasData =
      data.transactions.length > 0 ||
      data.savingsGoals.length > 0 ||
      data.billReminders.length > 0 ||
      data.budget > 0;
    return hasData ? data : null;
  } catch (e) {
    console.error('Error reading data from localStorage', e);
    return null;
  }
}

export function removeBrowserData() {
  Object.values(KEYS).forEach(key => localStorage.removeItem(key));
}
