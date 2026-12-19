import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CleaningLogEntry,
  ColumnDataType,
  ColumnTypeOverrides,
  DataRow,
  Dataset,
  FillMissingOptions,
  FilterState,
  PageId,
  RecentDatasetEntry,
  ToastMessage,
  UserPreferences,
} from './types';
import { parseCsvFile } from './utils/csvParser';
import { analyzeDataset } from './utils/dataAnalyzer';
import {
  fillMissingValues,
  removeDuplicateRows,
  removeEmptyColumns,
  removeEmptyRows,
  standardizeColumnCasing,
  trimWhitespace,
} from './utils/dataCleaner';
import {
  downloadDatasetCsv,
  downloadFilteredCsv,
  downloadSummaryReportHtml,
  openPrintableReport,
} from './utils/csvExporter';
import { loadSampleDataset } from './utils/sampleData';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { ToastContainer } from './components/Toast';
import { applyFiltersAndSort } from './components/DataTable';
import { Dashboard } from './pages/Dashboard';
import { DataExplorer } from './pages/DataExplorer';
import { Analytics } from './pages/Analytics';
import { DataQualityPage } from './pages/DataQualityPage';
import { ExportReports } from './pages/ExportReports';
import { Settings } from './pages/Settings';

const PREFS_KEY = 'datapilot_preferences_v1';
const HISTORY_KEY = 'datapilot_recent_meta_v1';

const DEFAULT_PREFS: UserPreferences = {
  theme: 'light',
  defaultRowsPerPage: 25,
  maxRecentHistory: 8,
  showDecimals: 2,
};

function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

function loadRecentHistory(): RecentDatasetEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function createDefaultFilter(rowsPerPage: number): FilterState {
  return {
    searchQuery: '',
    columnFilters: {},
    sortColumn: null,
    sortDirection: 'asc',
    page: 1,
    rowsPerPage,
  };
}

export function App() {
  const [preferences, setPreferences] = useState<UserPreferences>(loadPreferences);
  const [recentDatasets, setRecentDatasets] = useState<RecentDatasetEntry[]>(loadRecentHistory);
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Original dataset is preserved untouched; cleaning modifies workingDataset only.
  const [originalDataset, setOriginalDataset] = useState<Dataset | null>(null);
  const [workingDataset, setWorkingDataset] = useState<Dataset | null>(null);
  const [cleaningLog, setCleaningLog] = useState<CleaningLogEntry[]>([]);
  const [typeOverrides, setTypeOverrides] = useState<ColumnTypeOverrides>({});

  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [filterState, setFilterState] = useState<FilterState>(() =>
    createDefaultFilter(preferences.defaultRowsPerPage)
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const headerFileInputRef = useRef<HTMLInputElement>(null);

  // Apply theme class to document element
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage quota errors
    }
  }, [preferences]);

  const addToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const recordRecentMetadata = useCallback(
    (dataset: Dataset, qualityScore: number) => {
      const entry: RecentDatasetEntry = {
        id: dataset.metadata.id,
        fileName: dataset.metadata.fileName,
        fileSize: dataset.metadata.fileSize,
        rowCount: dataset.rows.length,
        columnCount: dataset.headers.length,
        qualityScore,
        uploadedAt: dataset.metadata.uploadedAt,
        isSample: dataset.metadata.isSample,
      };
      setRecentDatasets((prev) => {
        const next = [entry, ...prev.filter((e) => e.fileName !== entry.fileName)].slice(
          0,
          preferences.maxRecentHistory
        );
        try {
          localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    },
    [preferences.maxRecentHistory]
  );

  // Memoized statistical analysis of working copy
  const analysis = useMemo(() => {
    if (!workingDataset) return null;
    return analyzeDataset(workingDataset, typeOverrides);
  }, [workingDataset, typeOverrides]);

  // Filtered rows count for Export Center
  const filteredRows = useMemo(() => {
    if (!workingDataset || !analysis) return [];
    return applyFiltersAndSort(
      workingDataset.rows,
      workingDataset.headers,
      analysis.columnProfiles,
      filterState
    );
  }, [workingDataset, analysis, filterState]);

  const hasActiveFilters =
    Boolean(filterState.searchQuery.trim()) ||
    Object.values(filterState.columnFilters).some((v) => v.trim() !== '');

  const activateDataset = useCallback(
    (dataset: Dataset) => {
      const initialAnalysis = analyzeDataset(dataset);
      setOriginalDataset(dataset);
      setWorkingDataset(dataset);
      setCleaningLog([]);
      setTypeOverrides({});
      setFilterState(createDefaultFilter(preferences.defaultRowsPerPage));
      setUploadError(null);
      recordRecentMetadata(dataset, initialAnalysis.qualityScore.overall);
    },
    [preferences.defaultRowsPerPage, recordRecentMetadata]
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      setIsProcessing(true);
      setUploadError(null);
      try {
        // Yield briefly so the loading spinner renders cleanly
        await new Promise((resolve) => setTimeout(resolve, 60));
        const { dataset, warnings } = await parseCsvFile(file);
        activateDataset(dataset);
        addToast(
          warnings.length > 0 ? 'warning' : 'success',
          `Loaded "${file.name}"`,
          `${dataset.rows.length.toLocaleString()} rows × ${dataset.headers.length} columns analyzed.${warnings.length > 0 ? ` (${warnings.length} parsing notice(s))` : ''}`
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to parse CSV file.';
        setUploadError(message);
        addToast('error', 'Upload failed', message);
      } finally {
        setIsProcessing(false);
      }
    },
    [activateDataset, addToast]
  );

  const handleLoadSample = useCallback(() => {
    setIsProcessing(true);
    setUploadError(null);
    setTimeout(() => {
      try {
        const sample = loadSampleDataset();
        activateDataset(sample);
        addToast(
          'info',
          'Sample dataset loaded',
          'Demonstration retail sales CSV loaded with intentional duplicates and missing values to showcase cleaning.'
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to load sample data.';
        setUploadError(message);
        addToast('error', 'Sample data error', message);
      } finally {
        setIsProcessing(false);
      }
    }, 60);
  }, [activateDataset, addToast]);

  const handleUpdatePreferences = useCallback((next: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...next }));
    if (next.defaultRowsPerPage) {
      setFilterState((prev) => ({ ...prev, rowsPerPage: next.defaultRowsPerPage!, page: 1 }));
    }
  }, []);

  const handleOverrideColumnType = useCallback(
    (column: string, type: ColumnDataType | null) => {
      setTypeOverrides((prev) => {
        const next = { ...prev };
        if (type === null) delete next[column];
        else next[column] = type;
        return next;
      });
      addToast(
        'info',
        type ? `Column "${column}" set to ${type}` : `Column "${column}" reset to inferred type`
      );
    },
    [addToast]
  );

  // Cleaning operations (always operate on workingDataset, never mutate originalDataset)
  const applyCleaning = useCallback(
    (result: { dataset: Dataset; affectedCount: number; logEntry: CleaningLogEntry }) => {
      setWorkingDataset(result.dataset);
      setCleaningLog((prev) => [result.logEntry, ...prev]);
      setFilterState((prev) => ({ ...prev, page: 1 }));
      addToast(
        result.affectedCount > 0 ? 'success' : 'info',
        result.logEntry.action,
        result.logEntry.description
      );
    },
    [addToast]
  );

  const handleRemoveDuplicates = useCallback(() => {
    if (!workingDataset) return;
    applyCleaning(removeDuplicateRows(workingDataset));
  }, [workingDataset, applyCleaning]);

  const handleRemoveEmptyRows = useCallback(() => {
    if (!workingDataset) return;
    applyCleaning(removeEmptyRows(workingDataset));
  }, [workingDataset, applyCleaning]);

  const handleRemoveEmptyColumns = useCallback(() => {
    if (!workingDataset) return;
    applyCleaning(removeEmptyColumns(workingDataset));
  }, [workingDataset, applyCleaning]);

  const handleTrimWhitespace = useCallback(() => {
    if (!workingDataset) return;
    applyCleaning(trimWhitespace(workingDataset));
  }, [workingDataset, applyCleaning]);

  const handleFillMissing = useCallback(
    (options: FillMissingOptions) => {
      if (!workingDataset) return;
      applyCleaning(fillMissingValues(workingDataset, options));
    },
    [workingDataset, applyCleaning]
  );

  const handleStandardizeCasing = useCallback(
    (column: string, mode: 'title' | 'upper' | 'lower') => {
      if (!workingDataset) return;
      applyCleaning(standardizeColumnCasing(workingDataset, column, mode));
    },
    [workingDataset, applyCleaning]
  );

  const handleResetToOriginal = useCallback(() => {
    if (!originalDataset) return;
    setWorkingDataset(originalDataset);
    setCleaningLog([]);
    setFilterState((prev) => ({ ...prev, columnFilters: {}, page: 1 }));
    addToast('info', 'Reset complete', 'Working copy restored to original uploaded dataset.');
  }, [originalDataset, addToast]);

  // Export handlers
  const handleDownloadOriginal = useCallback(() => {
    if (!originalDataset) return;
    downloadDatasetCsv(originalDataset, 'original');
    addToast('success', 'Original CSV downloaded');
  }, [originalDataset, addToast]);

  const handleDownloadCleaned = useCallback(() => {
    if (!workingDataset) return;
    downloadDatasetCsv(workingDataset, 'cleaned');
    addToast('success', 'Cleaned CSV downloaded');
  }, [workingDataset, addToast]);

  const handleExportFiltered = useCallback(
    (rows: DataRow[]) => {
      if (!workingDataset) return;
      downloadFilteredCsv(workingDataset.headers, rows, workingDataset.metadata.fileName);
      addToast('success', 'Filtered CSV exported', `${rows.length.toLocaleString()} record(s) saved.`);
    },
    [workingDataset, addToast]
  );

  const handleDownloadReportHtml = useCallback(() => {
    if (!workingDataset || !analysis) return;
    downloadSummaryReportHtml(workingDataset, analysis, cleaningLog);
    addToast('success', 'Summary report downloaded', 'Open the HTML file in any browser to view or print.');
  }, [workingDataset, analysis, cleaningLog, addToast]);

  const handleOpenPrintReport = useCallback(() => {
    if (!workingDataset || !analysis) return;
    const ok = openPrintableReport(workingDataset, analysis, cleaningLog);
    if (!ok) {
      addToast(
        'warning',
        'Pop-up blocked',
        'Allow pop-ups for this page or use "Download HTML Report" instead.'
      );
    }
  }, [workingDataset, analysis, cleaningLog, addToast]);

  const handleClearHistory = useCallback(() => {
    setRecentDatasets([]);
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch {
      // Ignore
    }
    addToast('info', 'History cleared', 'Recent session metadata removed.');
  }, [addToast]);

  const handleClearActiveDataset = useCallback(() => {
    setOriginalDataset(null);
    setWorkingDataset(null);
    setCleaningLog([]);
    setTypeOverrides({});
    setUploadError(null);
    setActivePage('overview');
    addToast('info', 'Dataset unloaded', 'Workspace memory cleared.');
  }, [addToast]);

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Hidden global file input triggered by Header Upload button */}
      <input
        ref={headerFileInputRef}
        type="file"
        accept=".csv,.tsv,text/csv"
        className="hidden"
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelected(file);
          e.target.value = '';
        }}
      />

      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        dataset={workingDataset}
        issueCount={analysis?.issues.length ?? 0}
        hasCleaningChanges={cleaningLog.length > 0}
      />

      <div className="flex flex-1 flex-col min-w-0">
        <Header
          activePage={activePage}
          onOpenSidebar={() => setSidebarOpen(true)}
          dataset={workingDataset}
          searchQuery={filterState.searchQuery}
          onSearchChange={(searchQuery) =>
            setFilterState((prev) => ({ ...prev, searchQuery, page: 1 }))
          }
          onQuickSearchSubmit={() => setActivePage('explorer')}
          theme={preferences.theme}
          onToggleTheme={() =>
            handleUpdatePreferences({
              theme: preferences.theme === 'light' ? 'dark' : 'light',
            })
          }
          onUploadClick={() => headerFileInputRef.current?.click()}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {activePage === 'overview' && (
            <Dashboard
              dataset={workingDataset}
              analysis={analysis}
              isProcessing={isProcessing}
              uploadError={uploadError}
              theme={preferences.theme}
              recentDatasets={recentDatasets}
              hasCleaningChanges={cleaningLog.length > 0}
              onFileSelected={handleFileSelected}
              onLoadSample={handleLoadSample}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'explorer' && (
            <DataExplorer
              dataset={workingDataset}
              analysis={analysis}
              filterState={filterState}
              onFilterChange={(next) =>
                setFilterState((prev) => ({ ...prev, ...next }))
              }
              onClearFilters={() =>
                setFilterState(createDefaultFilter(filterState.rowsPerPage))
              }
              onExportFiltered={handleExportFiltered}
              onFileSelected={handleFileSelected}
              onLoadSample={handleLoadSample}
              isProcessing={isProcessing}
              uploadError={uploadError}
            />
          )}

          {activePage === 'analytics' && (
            <Analytics
              dataset={workingDataset}
              analysis={analysis}
              theme={preferences.theme}
              decimals={preferences.showDecimals}
              typeOverrides={typeOverrides}
              onOverrideColumnType={handleOverrideColumnType}
              onFileSelected={handleFileSelected}
              onLoadSample={handleLoadSample}
              isProcessing={isProcessing}
              uploadError={uploadError}
            />
          )}

          {activePage === 'quality' && (
            <DataQualityPage
              dataset={workingDataset}
              analysis={analysis}
              hasCleaningChanges={cleaningLog.length > 0}
              cleaningLog={cleaningLog}
              onRemoveDuplicates={handleRemoveDuplicates}
              onRemoveEmptyRows={handleRemoveEmptyRows}
              onRemoveEmptyColumns={handleRemoveEmptyColumns}
              onTrimWhitespace={handleTrimWhitespace}
              onFillMissing={handleFillMissing}
              onStandardizeCasing={handleStandardizeCasing}
              onResetToOriginal={handleResetToOriginal}
              onDownloadCleaned={handleDownloadCleaned}
              onFileSelected={handleFileSelected}
              onLoadSample={handleLoadSample}
              isProcessing={isProcessing}
              uploadError={uploadError}
            />
          )}

          {activePage === 'export' && (
            <ExportReports
              originalDataset={originalDataset}
              workingDataset={workingDataset}
              analysis={analysis}
              filteredRowCount={filteredRows.length}
              hasActiveFilters={hasActiveFilters}
              cleaningLog={cleaningLog}
              onDownloadOriginal={handleDownloadOriginal}
              onDownloadCleaned={handleDownloadCleaned}
              onDownloadFiltered={() => handleExportFiltered(filteredRows)}
              onDownloadReportHtml={handleDownloadReportHtml}
              onOpenPrintReport={handleOpenPrintReport}
              onFileSelected={handleFileSelected}
              onLoadSample={handleLoadSample}
              isProcessing={isProcessing}
              uploadError={uploadError}
            />
          )}

          {activePage === 'settings' && (
            <Settings
              preferences={preferences}
              onUpdatePreferences={handleUpdatePreferences}
              recentDatasets={recentDatasets}
              onClearHistory={handleClearHistory}
              onClearActiveDataset={handleClearActiveDataset}
              hasActiveDataset={Boolean(workingDataset)}
            />
          )}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
