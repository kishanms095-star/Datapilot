import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Users,
  Activity,
  AlertTriangle,
  FileSpreadsheet,
  Search,
  Download,
  RefreshCw,
  Trash2,
  BarChart3,
  CheckCircle2,
  LogOut,
  UserPlus,
} from 'lucide-react';
import type {
  LoginEvent,
  LoginEventType,
  StoredDatasetRecord,
  UserAccount,
} from '../types';
import {
  clearLoginEvents,
  getAllLoginEvents,
  getAllStoredDatasets,
  getAllUsers,
} from '../utils/database';
import { formatFileSize } from '../utils/csvParser';
import { downloadCsv } from '../utils/csvExporter';
import { StatCard } from '../components/StatCard';
import { ConfirmModal } from '../components/ConfirmModal';

interface AdminPanelProps {
  onOpenDataset: (record: StoredDatasetRecord, goToAnalytics?: boolean) => void;
  onDownloadReport: (record: StoredDatasetRecord) => void;
  onNotify: (type: 'success' | 'info' | 'warning', title: string, desc?: string) => void;
}

type AdminTab = 'logins' | 'users' | 'files';

const EVENT_LABELS: Record<LoginEventType, { label: string; style: string }> = {
  login_success: {
    label: 'Login Success',
    style: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  login_failed: {
    label: 'Failed Login',
    style: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
  signup: {
    label: 'New Sign Up',
    style: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  },
  admin_setup: {
    label: 'Admin Setup',
    style: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  },
  logout: {
    label: 'Logout',
    style: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
};

export function AdminPanel({
  onOpenDataset,
  onDownloadReport,
  onNotify,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('logins');
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [events, setEvents] = useState<LoginEvent[]>([]);
  const [datasets, setDatasets] = useState<StoredDatasetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState<'all' | LoginEventType>('all');
  const [confirmClearLog, setConfirmClearLog] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [u, e, d] = await Promise.all([
        getAllUsers(),
        getAllLoginEvents(),
        getAllStoredDatasets(),
      ]);
      setUsers(u.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setEvents(e);
      setDatasets(d);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const fileCountsByUser = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of datasets) {
      map.set(d.ownerId, (map.get(d.ownerId) ?? 0) + 1);
    }
    return map;
  }, [datasets]);

  const failedLoginCount = useMemo(
    () => events.filter((e) => e.eventType === 'login_failed').length,
    [events]
  );

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (eventFilter !== 'all' && e.eventType !== eventFilter) return false;
      if (q && !e.email.toLowerCase().includes(q) && !(e.note ?? '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [events, search, eventFilter]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q)
    );
  }, [users, search]);

  const filteredDatasets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return datasets;
    return datasets.filter(
      (d) =>
        d.fileName.toLowerCase().includes(q) ||
        d.ownerEmail.toLowerCase().includes(q)
    );
  }, [datasets, search]);

  const handleExportLogins = () => {
    const headers = ['Timestamp', 'Email', 'Role', 'Event Type', 'Browser', 'Note'];
    const rows = filteredEvents.map((e) => ({
      Timestamp: new Date(e.timestamp).toISOString(),
      Email: e.email,
      Role: e.role,
      'Event Type': e.eventType,
      Browser: e.userAgent,
      Note: e.note ?? '',
    }));
    downloadCsv(headers, rows, 'datapilot_login_activity.csv');
    onNotify('success', 'Login activity exported', `${rows.length} event(s) saved to CSV.`);
  };

  const handleClearLog = async () => {
    await clearLoginEvents();
    setEvents([]);
    onNotify('info', 'Login activity log cleared');
  };

  return (
    <div className="animate-fade-in space-y-6">
      {/* Admin Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Admin Console — Login &amp; Workspace Monitor
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Monitor every registered user, sign-in attempt, and uploaded CSV/Excel file on this browser instance.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Registered Users"
          value={users.length}
          subtitle={`${users.filter((u) => u.role === 'admin').length} admin · ${users.filter((u) => u.role === 'user').length} standard`}
          icon={Users}
          tone="blue"
          onClick={() => setTab('users')}
        />
        <StatCard
          label="Total Login Events"
          value={events.length}
          subtitle="All sign-ins, sign-ups & logouts"
          icon={Activity}
          tone="indigo"
          onClick={() => setTab('logins')}
        />
        <StatCard
          label="Failed Attempts"
          value={failedLoginCount}
          subtitle={failedLoginCount > 0 ? 'Review login log' : 'No failed logins'}
          icon={AlertTriangle}
          tone={failedLoginCount > 0 ? 'rose' : 'emerald'}
          onClick={() => {
            setTab('logins');
            setEventFilter('login_failed');
          }}
        />
        <StatCard
          label="Uploaded Files"
          value={datasets.length}
          subtitle="CSV & Excel files stored"
          icon={FileSpreadsheet}
          tone="emerald"
          onClick={() => setTab('files')}
        />
      </div>

      {/* Tabs + Table Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
            {(
              [
                { id: 'logins', label: `Login Activity (${events.length})` },
                { id: 'users', label: `Users (${users.length})` },
                { id: 'files', label: `All Files (${datasets.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setSearch('');
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === t.id
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search email or file..."
                className="h-8 w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-2.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {tab === 'logins' && (
              <>
                <select
                  aria-label="Filter login event type"
                  value={eventFilter}
                  onChange={(e) => setEventFilter(e.target.value as 'all' | LoginEventType)}
                  className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs text-slate-700 dark:text-slate-200"
                >
                  <option value="all">All Events</option>
                  <option value="login_success">Login Success</option>
                  <option value="login_failed">Failed Login</option>
                  <option value="signup">New Sign Up</option>
                  <option value="admin_setup">Admin Setup</option>
                  <option value="logout">Logout</option>
                </select>
                <button
                  type="button"
                  disabled={filteredEvents.length === 0}
                  onClick={handleExportLogins}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 px-2.5 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100 disabled:opacity-40 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
                <button
                  type="button"
                  disabled={events.length === 0}
                  onClick={() => setConfirmClearLog(true)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-2.5 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100 disabled:opacity-40 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        {/* Login Activity Table */}
        {tab === 'logins' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Email ID</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Browser</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredEvents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                      No login events match your current filter.
                    </td>
                  </tr>
                ) : (
                  filteredEvents.map((ev) => {
                    const meta = EVENT_LABELS[ev.eventType];
                    return (
                      <tr key={ev.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          {new Date(ev.timestamp).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">
                          {ev.email}
                        </td>
                        <td className="px-4 py-2.5 capitalize">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                              ev.role === 'admin'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {ev.role}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${meta.style}`}>
                            {ev.eventType === 'login_success' && <CheckCircle2 className="h-3 w-3" />}
                            {ev.eventType === 'login_failed' && <AlertTriangle className="h-3 w-3" />}
                            {ev.eventType === 'signup' && <UserPlus className="h-3 w-3" />}
                            {ev.eventType === 'logout' && <LogOut className="h-3 w-3" />}
                            {ev.eventType === 'admin_setup' && <ShieldCheck className="h-3 w-3" />}
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                          {ev.userAgent}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                          {ev.note ?? '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Registered Users Table */}
        {tab === 'users' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email ID</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3 text-right">Logins</th>
                  <th className="px-4 py-3 text-right">Files</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">
                      {u.displayName}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">{u.email}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold capitalize ${
                          u.role === 'admin'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                            : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-200">
                      {u.loginCount}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-200">
                      {fileCountsByUser.get(u.id) ?? 0}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* All Uploaded Files Table */}
        {tab === 'files' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-3">File Name</th>
                  <th className="px-4 py-3">Uploaded By</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Rows × Cols</th>
                  <th className="px-4 py-3 text-right">Size</th>
                  <th className="px-4 py-3 text-right">Quality</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredDatasets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                      No uploaded CSV or Excel files found yet.
                    </td>
                  </tr>
                ) : (
                  filteredDatasets.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white max-w-[220px] truncate" title={rec.fileName}>
                        {rec.fileName}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                        {rec.ownerEmail}
                      </td>
                      <td className="px-4 py-2.5 uppercase text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                        {rec.fileKind}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-xs text-slate-600 dark:text-slate-300">
                        {rec.rowCount.toLocaleString()} × {rec.columnCount}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-xs text-slate-500 dark:text-slate-400">
                        {formatFileSize(rec.fileSize)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-xs text-blue-600 dark:text-blue-400">
                        {rec.qualityScore}/100
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenDataset(rec, true)}
                            title="Open Statistical Report"
                            className="inline-flex items-center gap-1 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 px-2 py-1 text-[11px] font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100"
                          >
                            <BarChart3 className="h-3 w-3" />
                            Report
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadReport(rec)}
                            title="Download HTML Report"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Honest Architecture Note */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        <strong>Note on Local Browser Mode:</strong> Because DataPilot currently runs without a backend server,
        this Admin Console tracks all logins, users, and uploaded files stored in <em>this browser&apos;s</em> IndexedDB database.
        To see logins from other people across different computers and phones in real time, connect a cloud backend such as Supabase or Firebase.
      </div>

      <ConfirmModal
        open={confirmClearLog}
        title="Clear all login activity logs?"
        description="This will permanently delete all recorded sign-in, sign-up, and failed login events from this browser."
        confirmLabel="Clear Log"
        variant="danger"
        onCancel={() => setConfirmClearLog(false)}
        onConfirm={async () => {
          await handleClearLog();
          setConfirmClearLog(false);
        }}
      />
    </div>
  );
}
