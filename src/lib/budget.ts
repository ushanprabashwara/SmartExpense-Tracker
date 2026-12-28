// The budget is monthly: only expenses dated in the month in question count.
import { Transaction } from '../types';

// 'YYYY-MM' for today, in the device's local time.
export function currentMonth(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function expensesInMonth(transactions: Transaction[], month = currentMonth()): Transaction[] {
  return transactions.filter(t => t.type === 'expense' && t.date.startsWith(month));
}

// excludeId leaves out the expense being edited, so it is not counted twice.
export function spentInMonth(transactions: Transaction[], month = currentMonth(), excludeId?: string): number {
  return expensesInMonth(transactions, month)
    .filter(t => t.id !== excludeId)
    .reduce((sum, t) => sum + t.amount, 0);
}

export function incomeInMonth(transactions: Transaction[], month = currentMonth()): number {
  return transactions
    .filter(t => t.type === 'income' && t.date.startsWith(month))
    .reduce((sum, t) => sum + t.amount, 0);
}
