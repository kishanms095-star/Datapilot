import {
  Menu,
  Search,
  Upload,
  Sun,
  Moon,
  User,
  FileSpreadsheet,
} from 'lucide-react';
import type { Dataset, PageId } from '../types';

interface HeaderProps {
  activePage: PageId;
  onOpenSidebar: () => void;
  dataset: Dataset | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onQuickSearchSubmit: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onUploadClick: () => void;
}

const PAGE_TITLES: Record<PageId, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview Dashboard',
    subtitle: 'Turn Raw Data Into Smart Decisions.',
  },
  explorer: {
    title: 'Data Explorer',
    subtitle: 'Search, filter, sort, and inspect dataset records.',
  },
  analytics: {
    title: 'Analytics & Visualizations',
    subtitle: 'Interactive charts and statistical summaries.',
  },
  quality: {
    title: 'Data Quality & Cleaning',
    subtitle: 'Detect issues and clean a safe working copy.',
  },
  export: {
    title: 'Export Reports',
    subtitle: 'Download original, cleaned, or filtered datasets and reports.',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Workspace preferences, display options, and session history.',
  },
};

export function Header({
  activePage,
  onOpenSidebar,
  dataset,
  searchQuery,
  onSearchChange,
  onQuickSearchSubmit,
  theme,
  onToggleTheme,
  onUploadClick,
}: HeaderProps) {
  const info = PAGE_TITLES[activePage];

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-4 sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h1 className="truncate text-base sm:text-lg font-semibold text-slate-900 dark:text-white tracking-tight">
              {info.title}
            </h1>
            {dataset && (
              <span
                title={dataset.metadata.fileName}
                className="hidden md:inline-flex items-center gap-1.5 max-w-[210px] rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="truncate">{dataset.metadata.fileName}</span>
                {dataset.metadata.isSample && (
                  <span className="shrink-0 rounded bg-blue-100 dark:bg-blue-900/60 px-1.5 py-0 text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                    DEMO
                  </span>
                )}
              </span>
            )}
          </div>
          <p className="hidden sm:block truncate text-xs text-slate-500 dark:text-slate-400">
            {info.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {dataset && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onQuickSearchSubmit();
            }}
            className="hidden xl:flex relative"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search records..."
              aria-label="Search dataset records"
              className="h-9 w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
            />
          </form>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
        >
          {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onUploadClick}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-3 sm:px-3.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 active:bg-blue-800 transition-colors"
        >
          <Upload className="h-4 w-4" />
          <span className="hidden sm:inline">{dataset ? 'Replace CSV' : 'Upload Dataset'}</span>
          <span className="sm:hidden">Upload</span>
        </button>

        <div
          title="Local Browser Workspace (No account required)"
          className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
        >
          <User className="h-4 w-4" />
        </div>
      </div>
    </header>
  );
}
