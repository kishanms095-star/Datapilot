import {
  LayoutDashboard,
  FolderOpen,
  Table2,
  BarChart3,
  ShieldCheck,
  Shield,
  Download,
  Settings,
  X,
  Database,
  Sparkles,
  LogOut,
} from 'lucide-react';
import type { Dataset, PageId, SafeUser } from '../types';
import { formatFileSize } from '../utils/csvParser';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  isOpen: boolean;
  onClose: () => void;
  dataset: Dataset | null;
  issueCount: number;
  savedFileCount: number;
  hasCleaningChanges: boolean;
  currentUser: SafeUser;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  icon: typeof LayoutDashboard;
  adminOnly?: boolean;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'files', label: 'My Files', icon: FolderOpen },
  { id: 'explorer', label: 'Data Explorer', icon: Table2 },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'quality', label: 'Data Quality', icon: ShieldCheck },
  { id: 'export', label: 'Export Reports', icon: Download },
  { id: 'admin', label: 'Admin Panel', icon: Shield, adminOnly: true },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activePage,
  onNavigate,
  isOpen,
  onClose,
  dataset,
  issueCount,
  savedFileCount,
  hasCleaningChanges,
  currentUser,
  onLogout,
}: SidebarProps) {
  const handleSelect = (id: PageId) => {
    onNavigate(id);
    onClose();
  };

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || currentUser.role === 'admin'
  );

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-slate-900 text-slate-300 border-r border-slate-800 transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => handleSelect('overview')}
            className="flex items-center gap-3 text-left group"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm group-hover:bg-blue-500 transition-colors">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[15px] font-bold tracking-tight text-white leading-tight">
                Data<span className="text-blue-400">Pilot</span>
              </div>
              <div className="text-[10.5px] text-slate-400 leading-tight mt-0.5">
                CSV Data Intelligence
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          <div className="px-3 pb-2 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
            Workspace
          </div>
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : item.adminOnly
                      ? 'text-emerald-300 hover:bg-slate-800/80 hover:text-emerald-200'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-[18px] w-[18px] ${
                      isActive ? 'text-white' : item.adminOnly ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  />
                  {item.label}
                </span>
                {item.id === 'files' && savedFileCount > 0 && (
                  <span
                    className={`inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {savedFileCount}
                  </span>
                )}
                {item.id === 'quality' && dataset && issueCount > 0 && (
                  <span
                    className={`inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {issueCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active Dataset Summary Card */}
        <div className="p-3 border-t border-slate-800/80">
          {dataset ? (
            <div className="rounded-lg bg-slate-800/70 p-3 border border-slate-700/60">
              <div className="flex items-center gap-2 text-xs font-medium text-white">
                <Database className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                <span className="truncate" title={dataset.metadata.fileName}>
                  {dataset.metadata.fileName}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                <span>{dataset.rows.length.toLocaleString()} rows</span>
                <span>{dataset.headers.length} cols</span>
                <span>{formatFileSize(dataset.metadata.fileSize)}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {dataset.metadata.isSample && (
                  <span className="inline-flex items-center gap-1 rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-medium text-blue-300">
                    <Sparkles className="h-2.5 w-2.5" />
                    Sample Data
                  </span>
                )}
                {hasCleaningChanges && (
                  <span className="inline-flex items-center rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                    Working Copy
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-slate-800/40 p-3 border border-dashed border-slate-700 text-[11.5px] text-slate-400">
              No dataset loaded yet. Upload a CSV or explore with sample data.
            </div>
          )}
          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-slate-800/50 px-2.5 py-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-medium text-white">
                  {currentUser.displayName}
                </span>
                {currentUser.role === 'admin' && (
                  <span className="shrink-0 rounded bg-emerald-500/20 px-1 py-0 text-[9px] font-bold uppercase text-emerald-300">
                    Admin
                  </span>
                )}
              </div>
              <div className="truncate text-[10.5px] text-slate-400" title={currentUser.email}>
                {currentUser.email}
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="shrink-0 rounded-md p-1.5 text-slate-400 hover:bg-slate-700 hover:text-white transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
