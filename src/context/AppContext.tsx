import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { 
  Transaction, 
  SavingsGoal, 
  BillReminder, 
  AppSettings, 
} from '../types';
import * as db from '../lib/database';
import { readBrowserData, removeBrowserData } from '../lib/browserData';
import { useAuth } from './AuthContext';

interface AppContextType {
  transactions: Transaction[];
  savingsGoals: SavingsGoal[];
  billReminders: BillReminder[];
  budget: number;
  settings: AppSettings;
  addTransaction: (tx: Omit<Transaction, 'id'>) => void;
  updateTransaction: (tx: Transaction) => void;
  deleteTransaction: (id: string) => void;
  addSavingsGoal: (goal: Omit<SavingsGoal, 'id' | 'completed' | 'dateCreated'>) => void;
  updateSavingsGoal: (goal: SavingsGoal) => void;
  deleteSavingsGoal: (id: string) => void;
  addBillReminder: (reminder: Omit<BillReminder, 'id' | 'isPaid'>) => void;
  updateBillReminder: (reminder: BillReminder) => void;
  deleteBillReminder: (id: string) => void;
  toggleBillReminder: (id: string) => void;
  updateBudget: (limit: number) => void;
  updateSettings: (settings: Partial<AppSettings>) => void;
  clearAllData: () => Promise<boolean>;
  exportToCSV: () => void;
  getBackupJSON: () => string;
  restoreFromJSON: (jsonStr: string) => Promise<boolean>;
  browserData: db.AppData | null; // left over from the browser-only version
  importBrowserData: () => Promise<boolean>;
  discardBrowserData: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const userId = useAuth().session!.user.id;
  const [data, setData] = useState<db.AppData>(db.EMPTY_DATA);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [syncError, setSyncError] = useState('');
  const [browserData, setBrowserData] = useState(readBrowserData);
  const { transactions, savingsGoals, billReminders, budget, settings } = data;

  // Writes run one at a time, in the order they were made.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const writeCount = useRef(0);

  const refresh = useCallback(async () => {
    await queue.current;
    const countBefore = writeCount.current;
    const loaded = await db.loadData();
    // Skip the result if something was changed while it was loading.
    if (countBefore === writeCount.current) setData(loaded);
  }, []);

  const load = useCallback(() => {
    setStatus('loading');
    refresh().then(
      () => setStatus('ready'),
      (e) => {
        console.error('Error loading data', e);
        setStatus('failed');
      }
    );
  }, [refresh]);

  useEffect(load, [load]);

  // Pick up changes made on other devices when the user comes back to the tab.
  useEffect(() => {
    const handleVisible = () => {
      if (document.visibilityState === 'visible') {
        refresh().catch(e => console.error('Error refreshing data', e));
      }
    };
    document.addEventListener('visibilitychange', handleVisible);
    return () => document.removeEventListener('visibilitychange', handleVisible);
  }, [refresh]);

  // Manage class on root for theme
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    return () => document.documentElement.classList.remove('dark');
  }, [settings.theme]);

  // Sends a change to the database. Returns false and shows a message if it fails.
  const save = (write: () => Promise<void>): Promise<boolean> => {
    writeCount.current += 1;
    const result = queue.current.then(write).then(
      () => true,
      (e) => {
        console.error('Error saving data', e);
        setSyncError(e instanceof Error ? e.message : String(e));
        // Show what is really stored.
        setTimeout(() => refresh().catch(err => console.error('Error refreshing data', err)));
        return false;
      }
    );
    queue.current = result;
    return result;
  };

  const setList = <K extends db.ListName>(name: K, change: (list: db.AppData[K]) => db.AppData[K]) => {
    setData(prev => ({ ...prev, [name]: change(prev[name]) }));
  };

  // Transaction Actions
  const addTransaction = (tx: Omit<Transaction, 'id'>) => {
    const newTx: Transaction = {
      ...tx,
      id: 'tx_' + Date.now() + Math.random().toString(36).substring(2, 7)
    };
    setList('transactions', prev => [newTx, ...prev]);
    save(() => db.insertItem('transactions', newTx));
  };

  const updateTransaction = (tx: Transaction) => {
    setList('transactions', prev => prev.map(item => item.id === tx.id ? tx : item));
    save(() => db.updateItem('transactions', tx));
  };

  const deleteTransaction = (id: string) => {
    setList('transactions', prev => prev.filter(item => item.id !== id));
    save(() => db.deleteItem('transactions', id));
  };

  // Savings Goal Actions
  const addSavingsGoal = (goal: Omit<SavingsGoal, 'id' | 'completed' | 'dateCreated'>) => {
    const newGoal: SavingsGoal = {
      ...goal,
      id: 'sg_' + Date.now() + Math.random().toString(36).substring(2, 7),
      completed: goal.currentSavings >= goal.targetAmount,
      dateCreated: new Date().toISOString().split('T')[0]
    };
    setList('savingsGoals', prev => [...prev, newGoal]);
    save(() => db.insertItem('savingsGoals', newGoal));
  };

  const updateSavingsGoal = (goal: SavingsGoal) => {
    const updatedGoal = {
      ...goal,
      completed: goal.currentSavings >= goal.targetAmount
    };
    setList('savingsGoals', prev => prev.map(item => item.id === goal.id ? updatedGoal : item));
    save(() => db.updateItem('savingsGoals', updatedGoal));
  };

  const deleteSavingsGoal = (id: string) => {
    setList('savingsGoals', prev => prev.filter(item => item.id !== id));
    save(() => db.deleteItem('savingsGoals', id));
  };

  // Bill Reminder Actions
  const addBillReminder = (reminder: Omit<BillReminder, 'id' | 'isPaid'>) => {
    const newReminder: BillReminder = {
      ...reminder,
      id: 'br_' + Date.now() + Math.random().toString(36).substring(2, 7),
      isPaid: false
    };
    setList('billReminders', prev => [...prev, newReminder]);
    save(() => db.insertItem('billReminders', newReminder));
  };

  const updateBillReminder = (reminder: BillReminder) => {
    setList('billReminders', prev => prev.map(item => item.id === reminder.id ? reminder : item));
    save(() => db.updateItem('billReminders', reminder));
  };

  const deleteBillReminder = (id: string) => {
    setList('billReminders', prev => prev.filter(item => item.id !== id));
    save(() => db.deleteItem('billReminders', id));
  };

  const toggleBillReminder = (id: string) => {
    const reminder = billReminders.find(item => item.id === id);
    if (reminder) updateBillReminder({ ...reminder, isPaid: !reminder.isPaid });
  };

  const updateBudget = (limit: number) => {
    setData(prev => ({ ...prev, budget: limit }));
    save(() => db.saveSettings(userId, { budget: limit }));
  };

  const updateSettings = (newSettings: Partial<AppSettings>) => {
    setData(prev => ({ ...prev, settings: { ...prev.settings, ...newSettings } }));
    save(() => db.saveSettings(userId, newSettings));
  };

  const clearAllData = async () => {
    const ok = await save(() => db.deleteAllData(userId));
    if (ok) setData(db.EMPTY_DATA);
    return ok;
  };

  const exportToCSV = () => {
    const headers = ['ID', 'Type', 'Title', 'Amount', 'Category', 'Date', 'Payment Method', 'Notes'];
    const rows = transactions.map(t => [
      t.id,
      t.type,
      `"${t.title.replace(/"/g, '""')}"`,
      t.amount,
      t.category,
      t.date,
      t.paymentMethod || '',
      `"${(t.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "smart_expense_transactions.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getBackupJSON = () => {
    const data = {
      transactions,
      savingsGoals,
      billReminders,
      budget,
      settings
    };
    return JSON.stringify(data, null, 2);
  };

  const restoreFromJSON = async (jsonStr: string): Promise<boolean> => {
    let parsed: any;
    try {
      parsed = JSON.parse(jsonStr);
    } catch (e) {
      console.error('Error parsing backup JSON', e);
      return false;
    }
    if (!parsed || typeof parsed !== 'object') return false;

    // Only the parts present in the file are replaced.
    const names = (['transactions', 'savingsGoals', 'billReminders'] as const)
      .filter(name => Array.isArray(parsed[name]));
    const changes: Partial<AppSettings> & { budget?: number } = {};
    if (parsed.budget !== undefined) changes.budget = Number(parsed.budget);
    if (parsed.settings?.theme) changes.theme = parsed.settings.theme;
    if (parsed.settings?.currency) changes.currency = parsed.settings.currency;
    if (names.length === 0 && Object.keys(changes).length === 0) return false;

    const ok = await save(async () => {
      for (const name of names) await db.replaceList(userId, name, parsed[name]);
      if (Object.keys(changes).length > 0) await db.saveSettings(userId, changes);
    });
    if (ok) await refresh().catch(e => console.error('Error refreshing data', e));
    return ok;
  };

  const importBrowserData = async () => {
    if (!browserData) return false;
    const ok = await save(() => db.mergeData(userId, browserData));
    if (ok) {
      // Remove the local copy only once it is safely in the account.
      removeBrowserData();
      setBrowserData(null);
      await refresh().catch(e => console.error('Error refreshing data', e));
    }
    return ok;
  };

  const discardBrowserData = () => {
    removeBrowserData();
    setBrowserData(null);
  };

  if (status === 'loading') {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Loading your data...</div>;
  }
  if (status === 'failed') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-4 text-center text-sm text-slate-600">
        <p>Could not load your data. Check your internet connection.</p>
        <button onClick={load} className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl cursor-pointer">
          Try again
        </button>
      </div>
    );
  }

  return (
    <AppContext.Provider value={{
      transactions,
      savingsGoals,
      billReminders,
      budget,
      settings,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addSavingsGoal,
      updateSavingsGoal,
      deleteSavingsGoal,
      addBillReminder,
      updateBillReminder,
      deleteBillReminder,
      toggleBillReminder,
      updateBudget,
      updateSettings,
      clearAllData,
      exportToCSV,
      getBackupJSON,
      restoreFromJSON,
      browserData,
      importBrowserData,
      discardBrowserData
    }}>
      {children}
      {syncError && (
        <div role="alert" className="fixed bottom-4 right-4 z-[60] max-w-sm p-4 rounded-xl bg-rose-600 text-white text-xs shadow-lg space-y-2">
          <p>Your change could not be saved: {syncError}</p>
          <button onClick={() => setSyncError('')} className="font-semibold underline cursor-pointer">Dismiss</button>
        </div>
      )}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
