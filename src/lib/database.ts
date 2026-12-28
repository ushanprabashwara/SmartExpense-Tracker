// Reads and writes the signed-in user's data, converting between the app's
// field names and the column names in supabase/schema.sql.
import { supabase } from './supabase';
import { AppSettings, BillReminder, SavingsGoal, Transaction } from '../types';
import { localDate } from './date';

export interface AppData {
  transactions: Transaction[];
  savingsGoals: SavingsGoal[];
  billReminders: BillReminder[];
  budget: number;
  settings: AppSettings;
}

export type ListName = 'transactions' | 'savingsGoals' | 'billReminders';

export const DEFAULT_SETTINGS: AppSettings = { theme: 'light', currency: 'USD' };

export const EMPTY_DATA: AppData = {
  transactions: [],
  savingsGoals: [],
  billReminders: [],
  budget: 0,
  settings: DEFAULT_SETTINGS
};

// Supabase returns at most 1000 rows per request by default.
const PAGE_SIZE = 1000;
const CHUNK_SIZE = 200;

const lists = {
  transactions: {
    table: 'transactions',
    newestFirst: true,
    toRow: (t: Transaction) => ({
      id: t.id,
      title: t.title,
      amount: t.amount,
      category: t.category,
      date: t.date,
      notes: t.notes || '',
      type: t.type,
      payment_method: t.paymentMethod || null
    }),
    fromRow: (r: any): Transaction => ({
      id: r.id,
      title: r.title,
      amount: Number(r.amount),
      category: r.category,
      date: r.date,
      notes: r.notes,
      type: r.type,
      paymentMethod: r.payment_method ?? undefined
    })
  },
  savingsGoals: {
    table: 'savings_goals',
    newestFirst: false,
    toRow: (g: SavingsGoal) => ({
      id: g.id,
      name: g.name,
      target_amount: g.targetAmount,
      current_savings: g.currentSavings,
      completed: Boolean(g.completed),
      date_created: g.dateCreated || localDate()
    }),
    fromRow: (r: any): SavingsGoal => ({
      id: r.id,
      name: r.name,
      targetAmount: Number(r.target_amount),
      currentSavings: Number(r.current_savings),
      completed: r.completed,
      dateCreated: r.date_created
    })
  },
  billReminders: {
    table: 'bill_reminders',
    newestFirst: false,
    toRow: (b: BillReminder) => ({
      id: b.id,
      name: b.name,
      due_date: b.dueDate,
      amount: b.amount,
      category: b.category,
      is_paid: Boolean(b.isPaid)
    }),
    fromRow: (r: any): BillReminder => ({
      id: r.id,
      name: r.name,
      dueDate: r.due_date,
      amount: Number(r.amount),
      category: r.category,
      isPaid: r.is_paid
    })
  }
};

function check<T extends { error: { message: string } | null }>(result: T): T {
  if (result.error) throw new Error(result.error.message);
  return result;
}

async function fetchRows(table: string, columns: string, newestFirst: boolean) {
  const rows: any[] = [];
  for (;;) {
    const { data } = check(
      await supabase
        .from(table)
        .select(columns)
        .order('created_at', { ascending: !newestFirst })
        .order('id')
        .range(rows.length, rows.length + PAGE_SIZE - 1)
    );
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

async function fetchList(name: ListName): Promise<any[]> {
  const { table, newestFirst, fromRow } = lists[name];
  const rows = await fetchRows(table, '*', newestFirst);
  return rows.map(fromRow as (r: any) => any);
}

export async function loadData(): Promise<AppData> {
  const [transactions, savingsGoals, billReminders, settings] = await Promise.all([
    fetchList('transactions'),
    fetchList('savingsGoals'),
    fetchList('billReminders'),
    supabase.from('user_settings').select('*').maybeSingle()
  ]);
  const row = check(settings).data;
  return {
    transactions,
    savingsGoals,
    billReminders,
    budget: row ? Number(row.budget) : 0,
    settings: row ? { theme: row.theme, currency: row.currency } : DEFAULT_SETTINGS
  };
}

export async function insertItem(name: ListName, item: any) {
  const { table, toRow } = lists[name];
  check(await supabase.from(table).insert((toRow as (i: any) => object)(item)));
}

export async function updateItem(name: ListName, item: any) {
  const { table, toRow } = lists[name];
  check(await supabase.from(table).update((toRow as (i: any) => object)(item)).eq('id', item.id));
}

export async function deleteItem(name: ListName, id: string) {
  check(await supabase.from(lists[name].table).delete().eq('id', id));
}

export async function saveSettings(userId: string, changes: Partial<AppSettings> & { budget?: number }) {
  check(await supabase.from('user_settings').upsert({ user_id: userId, ...changes }));
}

// Writes many items at once. With keepExisting, rows already in the account win.
async function writeMany(userId: string, name: ListName, items: any[], keepExisting: boolean) {
  const { table, newestFirst, toRow } = lists[name];
  const start = Date.now();
  // One row per id, and distinct timestamps so that the list order survives.
  const unique = Array.from(new Map(items.map(item => [item.id, item])).values());
  const rows = unique.map((item, index) => ({
    ...(toRow as (i: any) => object)(item),
    user_id: userId,
    created_at: new Date(start + (newestFirst ? -index : index)).toISOString()
  }));
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    check(
      await supabase
        .from(table)
        .upsert(rows.slice(i, i + CHUNK_SIZE), { onConflict: 'user_id,id', ignoreDuplicates: keepExisting })
    );
  }
}

// Makes the account's list match `items`. New rows are written before old ones
// are removed, so a failure part way through does not lose data.
export async function replaceList(userId: string, name: ListName, items: any[]) {
  await writeMany(userId, name, items, false);
  const keep = new Set(items.map(item => item.id));
  const { table } = lists[name];
  const stale = (await fetchRows(table, 'id', false)).map(r => r.id).filter(id => !keep.has(id));
  for (let i = 0; i < stale.length; i += CHUNK_SIZE) {
    check(await supabase.from(table).delete().in('id', stale.slice(i, i + CHUNK_SIZE)));
  }
}

// Adds data saved by the earlier browser-only version to the account.
export async function mergeData(userId: string, data: AppData) {
  await writeMany(userId, 'transactions', data.transactions, true);
  await writeMany(userId, 'savingsGoals', data.savingsGoals, true);
  await writeMany(userId, 'billReminders', data.billReminders, true);
  // Budget, currency and theme only apply if the account has none yet.
  check(
    await supabase
      .from('user_settings')
      .upsert({ user_id: userId, budget: data.budget, ...data.settings }, { onConflict: 'user_id', ignoreDuplicates: true })
  );
}

export async function deleteAllData(userId: string) {
  for (const table of ['transactions', 'savings_goals', 'bill_reminders', 'user_settings']) {
    check(await supabase.from(table).delete().eq('user_id', userId));
  }
}
