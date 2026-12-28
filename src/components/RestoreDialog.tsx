import React, { useEffect, useRef } from 'react';
import { AlertTriangle, Download } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Backup } from '../lib/backup';

interface RestoreDialogProps {
  backup: Backup;
  fileName: string;
  onDownloadCurrent: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}

const LISTS = [
  ['transactions', 'Transactions'],
  ['savingsGoals', 'Savings goals'],
  ['billReminders', 'Bill reminders']
] as const;

// Shows what a restore will change, and asks before doing it.
export const RestoreDialog: React.FC<RestoreDialogProps> = ({
  backup,
  fileName,
  onDownloadCurrent,
  onCancel,
  onConfirm
}) => {
  const current = useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const rows = LISTS.map(([name, label]) => {
    const incoming = backup[name];
    if (!incoming) return { label, now: current[name].length, after: current[name].length, deleted: 0 };
    const ids = new Set(incoming.map(item => item.id));
    const deleted = current[name].filter(item => !ids.has(item.id)).length;
    return { label, now: current[name].length, after: incoming.length, deleted };
  });
  const totalDeleted = rows.reduce((sum, row) => sum + row.deleted, 0);

  const settingChanges = [
    backup.budget !== undefined && backup.budget !== current.budget && `Budget: ${current.budget} to ${backup.budget}`,
    backup.currency && backup.currency !== current.settings.currency && `Currency: ${current.settings.currency} to ${backup.currency}`
  ].filter(Boolean);

  return (
    <dialog
      ref={dialogRef}
      onClose={onCancel}
      aria-labelledby="restore-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-2xl backdrop:bg-slate-900/60"
    >
      <div className="p-6 space-y-4 text-xs">
        <h2 id="restore-title" className="font-display font-semibold text-lg">Replace your data?</h2>
        <p className="break-all text-slate-500 dark:text-slate-400">From file: {fileName}</p>

        <table className="w-full tabular-nums">
          <thead className="text-slate-500 dark:text-slate-400">
            <tr>
              <th className="text-left font-medium py-1"><span className="sr-only">Type</span></th>
              <th className="text-right font-medium">Now</th>
              <th className="text-right font-medium">After</th>
              <th className="text-right font-medium">Deleted</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map(row => (
              <tr key={row.label}>
                <th scope="row" className="text-left font-medium py-2">{row.label}</th>
                <td className="text-right">{row.now}</td>
                <td className="text-right">{row.after}</td>
                <td className={`text-right font-semibold ${row.deleted > 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}>
                  {row.deleted}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {settingChanges.length > 0 && <p>{settingChanges.join('. ')}.</p>}

        <p className="text-slate-500 dark:text-slate-400">
          Items that are both in your account and in the file take the file's version, so later edits to them are lost.
        </p>

        {totalDeleted > 0 && (
          <p className="flex gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300">
            <AlertTriangle size={15} className="shrink-0" aria-hidden="true" />
            <span>
              {totalDeleted} {totalDeleted === 1 ? 'item' : 'items'} will be deleted on all your devices. This cannot be undone.
            </span>
          </p>
        )}

        <button onClick={onDownloadCurrent} className="flex items-center gap-1.5 font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">
          <Download size={14} aria-hidden="true" /> Download my current data first
        </button>

        <div className="flex justify-end gap-2 pt-2">
          <button
            autoFocus
            onClick={onCancel}
            className="px-4 py-2 font-semibold rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            Cancel
          </button>
          <button onClick={onConfirm} className="px-4 py-2 font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl cursor-pointer">
            Replace my data
          </button>
        </div>
      </div>
    </dialog>
  );
};
