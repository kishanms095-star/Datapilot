import { useState, type FormEvent } from 'react';
import {
  Sun,
  Moon,
  Trash2,
  Shield,
  Info,
  Clock,
  FileSpreadsheet,
  KeyRound,
  LogOut,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { RecentDatasetEntry, SafeUser, UserPreferences } from '../types';
import { formatFileSize, MAX_FILE_SIZE_BYTES, MAX_ROW_COUNT } from '../utils/csvParser';
import { changeUserPassword, MIN_PASSWORD_LENGTH } from '../utils/authService';

interface SettingsProps {
  currentUser: SafeUser;
  onLogout: () => void;
  preferences: UserPreferences;
  onUpdatePreferences: (next: Partial<UserPreferences>) => void;
  recentDatasets: RecentDatasetEntry[];
  onClearHistory: () => void;
  onClearActiveDataset: () => void;
  hasActiveDataset: boolean;
}

export function Settings({
  currentUser,
  onLogout,
  preferences,
  onUpdatePreferences,
  recentDatasets,
  onClearHistory,
  onClearActiveDataset,
  hasActiveDataset,
}: SettingsProps) {
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passMsg, setPassMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingPass, setSavingPass] = useState(false);

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    if (newPass.length < MIN_PASSWORD_LENGTH) {
      setPassMsg({ type: 'err', text: `New password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
      return;
    }
    if (newPass !== confirmPass) {
      setPassMsg({ type: 'err', text: 'New passwords do not match.' });
      return;
    }
    setSavingPass(true);
    try {
      await changeUserPassword(currentUser.id, currPass, newPass);
      setCurrPass('');
      setNewPass('');
      setConfirmPass('');
      setPassMsg({ type: 'ok', text: 'Password updated successfully.' });
    } catch (err) {
      setPassMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to update password.' });
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div className="animate-fade-in max-w-4xl space-y-6">
      {/* Account & Security */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                {currentUser.displayName}
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    currentUser.role === 'admin'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                      : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  }`}
                >
                  {currentUser.role}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {currentUser.email} · {currentUser.loginCount} login(s)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>

        <form onSubmit={handlePasswordChange} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Change Password (min. {MIN_PASSWORD_LENGTH} characters)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="password"
              required
              value={currPass}
              onChange={(e) => setCurrPass(e.target.value)}
              placeholder="Current password"
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
            <input
              type="password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="New password (8+ chars)"
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
            <input
              type="password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              placeholder="Confirm new password"
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
          </div>
          {passMsg && (
            <div
              className={`flex items-center gap-1.5 text-xs ${
                passMsg.type === 'ok'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {passMsg.type === 'ok' ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5" />
              )}
              <span>{passMsg.text}</span>
            </div>
          )}
          <button
            type="submit"
            disabled={savingPass}
            className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {savingPass ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
      {/* Appearance & Display */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Appearance &amp; Display
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Preferences are stored locally in your browser using localStorage.
          </p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {/* Theme */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                Interface Theme
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Choose between crisp light mode or low-glare dark mode.
              </div>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => onUpdatePreferences({ theme: 'light' })}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  preferences.theme === 'light'
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Light
              </button>
              <button
                type="button"
                onClick={() => onUpdatePreferences({ theme: 'dark' })}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  preferences.theme === 'dark'
                    ? 'bg-slate-900 text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Dark
              </button>
            </div>
          </div>

          {/* Default Rows Per Page */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                Default Table Page Size
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Number of rows displayed per page in Data Explorer.
              </div>
            </div>
            <select
              aria-label="Default rows per page"
              value={preferences.defaultRowsPerPage}
              onChange={(e) => onUpdatePreferences({ defaultRowsPerPage: Number(e.target.value) })}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n} rows
                </option>
              ))}
            </select>
          </div>

          {/* Decimal Precision */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                Statistical Decimal Precision
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Maximum decimal places shown in numeric statistics tables.
              </div>
            </div>
            <select
              aria-label="Decimal precision"
              value={preferences.showDecimals}
              onChange={(e) => onUpdatePreferences({ showDecimals: Number(e.target.value) })}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              <option value={0}>0 decimals</option>
              <option value={1}>1 decimal</option>
              <option value={2}>2 decimals</option>
              <option value={3}>3 decimals</option>
              <option value={4}>4 decimals</option>
            </select>
          </div>
        </div>
      </div>

      {/* Privacy & Data Handling */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Privacy &amp; Processing Limits
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              100% client-side processing — your data never leaves this device.
            </p>
          </div>
        </div>

        <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 list-disc pl-5">
          <li>All accounts, login logs, and uploaded CSV/Excel files are stored locally inside this browser&apos;s IndexedDB — no data is sent to any external server.</li>
          <li>Passwords are salted and hashed using the Web Crypto API (SHA-256) and are never stored in plaintext.</li>
          <li>You can delete any saved file anytime from <strong>My Files</strong>. Recommended limits: up to <strong>{formatFileSize(MAX_FILE_SIZE_BYTES)}</strong> per file and <strong>{MAX_ROW_COUNT.toLocaleString()}</strong> rows.</li>
        </ul>

        <div className="flex flex-wrap gap-2.5 pt-2">
          <button
            type="button"
            disabled={!hasActiveDataset}
            onClick={onClearActiveDataset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Unload Active Dataset
          </button>
          <button
            type="button"
            disabled={recentDatasets.length === 0}
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Recent Metadata History
          </button>
        </div>
      </div>

      {/* Recent Metadata History */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <Clock className="h-4 w-4 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Recent Dataset Metadata ({recentDatasets.length})
          </h3>
        </div>
        {recentDatasets.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No recent datasets recorded in local metadata history.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentDatasets.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileSpreadsheet className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                    {entry.fileName}
                  </span>
                  {entry.isSample && (
                    <span className="rounded bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                      Sample
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>{entry.rowCount.toLocaleString()} × {entry.columnCount}</span>
                  <span>{formatFileSize(entry.fileSize)}</span>
                  <span>Quality {entry.qualityScore}/100</span>
                  <span>{new Date(entry.uploadedAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* About */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-5 flex items-start gap-3">
        <Info className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
          <div className="font-semibold text-slate-900 dark:text-white">
            DataPilot v1.0.0 — Intelligent CSV Analytics &amp; Data Intelligence Platform
          </div>
          <p>
            Built with React, TypeScript, Vite, Tailwind CSS, PapaParse, Recharts, and Lucide Icons.
            Insights are generated using deterministic, rule-based statistical analysis — no external AI APIs are called.
          </p>
        </div>
      </div>
    </div>
  );
}
