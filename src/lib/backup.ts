// Reads and checks a backup file before anything is changed.
import { AppSettings, BillReminder, CURRENCIES, SavingsGoal, Transaction } from '../types';

// A part that is missing from the file is left as it is.
export interface Backup {
  transactions?: Transaction[];
  savingsGoals?: SavingsGoal[];
  billReminders?: BillReminder[];
  budget?: number;
  currency?: string;
  theme?: AppSettings['theme'];
}

type Check = (value: unknown) => boolean;

const isText: Check = v => typeof v === 'string';
const isId: Check = v => typeof v === 'string' && v.length > 0;
// The database holds up to 12 digits before the decimal point.
const isNumber: Check = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e12;
const isAmount: Check = v => isNumber(v) && (v as number) >= 0;
const isDate: Check = v =>
  typeof v === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(v)) &&
  new Date(v).toISOString().startsWith(v); // rejects dates such as 31 February
const optional = (check: Check): Check => v => v === undefined || v === null || check(v);
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const LISTS = {
  transactions: {
    label: 'Transaction',
    fields: {
      id: isId,
      title: isText,
      amount: isAmount,
      category: isText,
      date: isDate,
      type: (v: unknown) => v === 'income' || v === 'expense',
      notes: optional(isText),
      paymentMethod: optional(isText)
    }
  },
  savingsGoals: {
    label: 'Savings goal',
    fields: {
      id: isId,
      name: isText,
      targetAmount: isAmount,
      currentSavings: isNumber,
      dateCreated: optional(isDate)
    }
  },
  billReminders: {
    label: 'Bill reminder',
    fields: { id: isId, name: isText, dueDate: isDate, amount: isAmount, category: isText }
  }
};

// Throws an Error with a message for the user if any part of the file is wrong.
export function parseBackup(json: string): Backup {
  let file: unknown;
  try {
    file = JSON.parse(json);
  } catch {
    throw new Error('This file is not a backup: it is not valid JSON.');
  }
  if (!isObject(file)) throw new Error('This file is not a SmartExpense backup.');

  const backup: Backup = {};

  for (const name of Object.keys(LISTS) as (keyof typeof LISTS)[]) {
    const items = file[name];
    if (items === undefined) continue;
    const { label, fields } = LISTS[name];
    if (!Array.isArray(items)) throw new Error(`The backup is damaged: "${name}" is not a list.`);

    const ids = new Set<unknown>();
    items.forEach((item, index) => {
      const bad = isObject(item)
        ? Object.entries(fields).find(([field, check]) => !(check as Check)(item[field]))?.[0]
        : 'entry';
      if (bad) throw new Error(`${label} ${index + 1} in the file has a missing or invalid "${bad}".`);
      if (ids.has(item.id)) throw new Error(`${label} ${index + 1} in the file is a duplicate.`);
      ids.add(item.id);
    });
    backup[name] = items as any;
  }

  if (file.budget !== undefined) {
    if (!isAmount(file.budget)) throw new Error('The budget in the file is not a valid amount.');
    backup.budget = file.budget as number;
  }
  if (isObject(file.settings)) {
    const { currency, theme } = file.settings;
    if (currency !== undefined) {
      if (!CURRENCIES.some(c => c.code === currency)) throw new Error('The currency in the file is not supported.');
      backup.currency = currency as string;
    }
    if (theme === 'light' || theme === 'dark') backup.theme = theme;
  }

  if (Object.keys(backup).length === 0) throw new Error('This file is not a SmartExpense backup.');
  return backup;
}
