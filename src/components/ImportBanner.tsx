import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';

// Offers to move data saved by the browser-only version into the account.
export const ImportBanner: React.FC = () => {
  const { browserData, importBrowserData, discardBrowserData } = useApp();
  const { session } = useAuth();
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);

  if (!browserData || hidden) return null;

  const handleImport = async () => {
    setBusy(true);
    await importBrowserData();
    setBusy(false);
  };

  const handleDiscard = () => {
    if (confirm('Permanently delete the data saved in this browser? It will not be added to your account.')) {
      discardBrowserData();
    }
  };

  return (
    <div className="p-4 rounded-2xl border border-blue-200 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-950/30 text-xs space-y-3">
      <p className="text-slate-700 dark:text-slate-200">
        This browser has data saved from before accounts were added: {browserData.transactions.length} transactions,{' '}
        {browserData.savingsGoals.length} savings goals and {browserData.billReminders.length} bill reminders. Import it
        into <strong>{session?.user.email}</strong>?
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          onClick={handleImport}
          disabled={busy}
          className="px-3 py-1.5 font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg cursor-pointer"
        >
          {busy ? 'Importing...' : 'Import'}
        </button>
        <button
          onClick={handleDiscard}
          disabled={busy}
          className="px-3 py-1.5 font-semibold text-rose-600 dark:text-rose-400 cursor-pointer"
        >
          Delete it
        </button>
        <button
          onClick={() => setHidden(true)}
          disabled={busy}
          className="px-3 py-1.5 font-semibold text-slate-500 cursor-pointer"
        >
          Not now
        </button>
      </div>
    </div>
  );
};
