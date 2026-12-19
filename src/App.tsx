import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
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
  SafeUser,
  StoredDatasetRecord,
  ToastMessage,
  UserPreferences,
} from './types';
import { detectFileKind, parseCsvFile } from './utils/csvParser';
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
import { hasAdminAccount, logoutUser, restoreSession } from './utils/authService';
import {
  deleteStoredDataset,
  getStoredDatasetsByOwner,
  saveStoredDataset,
} from './utils/database';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { ToastContainer } from './components/Toast';
import { applyFiltersAndSort } from './components/DataTable';
import { LoginPage } from './pages/LoginPage';
import { Dashboard } from './pages/Dashboard';
import { MyFilesPage } from './pages/MyFilesPage';
import { DataExplorer } from './pages/DataExplorer';
import { Analytics } from './pages/Analytics';
import { DataQualityPage } from './pages/DataQualityPage';
import { ExportReports } from './pages/ExportReports';
import { AdminPanel } from './pages/AdminPanel';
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

function buildStoredRecord(
  user: SafeUser,
  originalDataset: Dataset,
  workingDataset: Dataset,
  cleaningLog: CleaningLogEntry[],
  typeOverrides: ColumnTypeOverrides
): StoredDatasetRecord {
  const result = analyzeDataset(workingDataset, typeOverrides);
  return {
    id: originalDataset.metadata.id,
    ownerId: user.id,
    ownerEmail: user.email,
    fileName: originalDataset.metadata.fileName,
    fileKind: originalDataset.metadata.fileKind ?? detectFileKind(originalDataset.metadata.fileName),
    sheetName: originalDataset.metadata.sheetName,
    fileSize: originalDataset.metadata.fileSize,
    rowCount: workingDataset.rows.length,
    columnCount: workingDataset.headers.length,
    qualityScore: result.qualityScore.overall,
    qualityStatus: result.qualityScore.status,
    missingCells: result.missingCells,
    duplicateRowCount: result.duplicateRowCount,
    numericColumnCount: result.numericColumns.length,
    uploadedAt: originalDataset.metadata.uploadedAt,
    updatedAt: new Date().toISOString(),
    isSample: originalDataset.metadata.isSample,
    originalDataset,
    workingDataset,
    cleaningLog,
    typeOverrides,
  };
}

export function App() {
  const [preferences, setPreferences] = useState<UserPreferences>(loadPreferences);
  const [recentDatasets, setRecentDatasets] = useState<RecentDatasetEntry[]>(loadRecentHistory);

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<SafeUser | null>(null);
  const [hasAdmin, setHasAdmin] = useState(false);

  // Saved datasets library (per-user IndexedDB records)
  const [savedRecords, setSavedRecords] = useState<StoredDatasetRecord[]>([]);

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

  // Restore session & check admin existence on startup
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [sessionUser, adminExists] = await Promise.all([
          restoreSession(),
          hasAdminAccount(),
        ]);
        if (!active) return;
        setHasAdmin(adminExists);
        if (sessionUser) {
          setCurrentUser(sessionUser);
          const records = await getStoredDatasetsByOwner(sessionUser.id);
          if (!active) return;
          setSavedRecords(records);
          if (records.length > 0) {
            const latest = records[0];
            setOriginalDataset(latest.originalDataset);
            setWorkingDataset(latest.workingDataset);
            setCleaningLog(latest.cleaningLog);
            setTypeOverrides(latest.typeOverrides);
          }
        }
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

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

  const refreshSavedRecords = useCallback(async (userId: string) => {
    try {
      const records = await getStoredDatasetsByOwner(userId);
      setSavedRecords(records);
    } catch {
      // Ignore read errors
    }
  }, []);

  const persistDatasetToLibrary = useCallback(
    async (
      user: SafeUser,
      orig: Dataset,
      work: Dataset,
      log: CleaningLogEntry[],
      overrides: ColumnTypeOverrides
    ) => {
      try {
        const record = buildStoredRecord(user, orig, work, log, overrides);
        await saveStoredDataset(record);
        await refreshSavedRecords(user.id);
      } catch {
        addToast('warning', 'Library save skipped', 'Browser storage limit reached or unavailable.');
      }
    },
    [refreshSavedRecords, addToast]
  );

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

  const handleAuthenticated = useCallback(
    async (user: SafeUser, isNewAdmin?: boolean) => {
      setCurrentUser(user);
      if (isNewAdmin || user.role === 'admin') {
        setHasAdmin(true);
      }
      const records = await getStoredDatasetsByOwner(user.id);
      setSavedRecords(records);
      if (records.length > 0) {
        const latest = records[0];
        setOriginalDataset(latest.originalDataset);
        setWorkingDataset(latest.workingDataset);
        setCleaningLog(latest.cleaningLog);
        setTypeOverrides(latest.typeOverrides);
      } else {
        setOriginalDataset(null);
        setWorkingDataset(null);
        setCleaningLog([]);
        setTypeOverrides({});
      }
      setActivePage(isNewAdmin ? 'admin' : 'overview');
      addToast(
        'success',
        isNewAdmin ? 'Admin account configured' : `Welcome back, ${user.displayName}`,
        isNewAdmin
          ? 'You can monitor all logins, users, and uploaded files in the Admin Panel.'
          : records.length > 0
            ? `Restored ${records.length} saved file(s) from your library.`
            : 'Upload a CSV or Excel file to begin analyzing.'
      );
    },
    [addToast]
  );

  const handleLogout = useCallback(async () => {
    if (currentUser) {
      await logoutUser(currentUser);
    }
    setCurrentUser(null);
    setSavedRecords([]);
    setOriginalDataset(null);
    setWorkingDataset(null);
    setCleaningLog([]);
    setTypeOverrides({});
    setActivePage('overview');
    setUploadError(null);
    addToast('info', 'Signed out');
  }, [currentUser, addToast]);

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
      if (currentUser) {
        void persistDatasetToLibrary(currentUser, dataset, dataset, [], {});
      }
    },
    [preferences.defaultRowsPerPage, recordRecentMetadata, currentUser, persistDatasetToLibrary]
  );

  const handleOpenSavedRecord = useCallback(
    (record: StoredDatasetRecord, goToAnalytics = false) => {
      setOriginalDataset(record.originalDataset);
      setWorkingDataset(record.workingDataset);
      setCleaningLog(record.cleaningLog);
      setTypeOverrides(record.typeOverrides);
      setFilterState(createDefaultFilter(preferences.defaultRowsPerPage));
      setUploadError(null);
      setActivePage(goToAnalytics ? 'analytics' : 'overview');
      addToast('info', `Opened "${record.fileName}"`, goToAnalytics ? 'Viewing statistical analysis report.' : 'Dataset loaded.');
    },
    [preferences.defaultRowsPerPage, addToast]
  );

  const handleDownloadSavedRecordReport = useCallback(
    (record: StoredDatasetRecord) => {
      const recAnalysis = analyzeDataset(record.workingDataset, record.typeOverrides);
      downloadSummaryReportHtml(record.workingDataset, recAnalysis, record.cleaningLog);
      addToast('success', 'Report downloaded', `Statistical report saved for "${record.fileName}".`);
    },
    [addToast]
  );

  const handleDeleteSavedRecord = useCallback(
    async (recordId: string) => {
      await deleteStoredDataset(recordId);
      if (currentUser) {
        await refreshSavedRecords(currentUser.id);
      }
      if (originalDataset?.metadata.id === recordId) {
        setOriginalDataset(null);
        setWorkingDataset(null);
        setCleaningLog([]);
        setTypeOverrides({});
      }
      addToast('info', 'File deleted from library');
    },
    [currentUser, refreshSavedRecords, originalDataset, addToast]
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      setIsProcessing(true);
      setUploadError(null);
      try {
        await new Promise((resolve) => setTimeout(resolve, 60));
        const { dataset, warnings } = await parseCsvFile(file);
        activateDataset(dataset);
        addToast(
          warnings.length > 0 ? 'warning' : 'success',
          `Saved & analyzed "${file.name}"`,
          `${dataset.rows.length.toLocaleString()} rows × ${dataset.headers.length} columns.${warnings.length > 0 ? ` (${warnings.length} notice(s))` : ''}`
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to parse file.';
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
          'Sample dataset loaded & saved',
          'Demonstration retail sales CSV added to your file library.'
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
        if (currentUser && originalDataset && workingDataset) {
          void persistDatasetToLibrary(currentUser, originalDataset, workingDataset, cleaningLog, next);
        }
        return next;
      });
      addToast(
        'info',
        type ? `Column "${column}" set to ${type}` : `Column "${column}" reset to inferred type`
      );
    },
    [addToast, currentUser, originalDataset, workingDataset, cleaningLog, persistDatasetToLibrary]
  );

  // Cleaning operations (always operate on workingDataset, never mutate originalDataset)
  const applyCleaning = useCallback(
    (result: { dataset: Dataset; affectedCount: number; logEntry: CleaningLogEntry }) => {
      const nextLog = [result.logEntry, ...cleaningLog];
      setWorkingDataset(result.dataset);
      setCleaningLog(nextLog);
      setFilterState((prev) => ({ ...prev, page: 1 }));
      if (currentUser && originalDataset) {
        void persistDatasetToLibrary(currentUser, originalDataset, result.dataset, nextLog, typeOverrides);
      }
      addToast(
        result.affectedCount > 0 ? 'success' : 'info',
        result.logEntry.action,
        result.logEntry.description
      );
    },
    [addToast, cleaningLog, currentUser, originalDataset, typeOverrides, persistDatasetToLibrary]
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
    if (currentUser) {
      void persistDatasetToLibrary(currentUser, originalDataset, originalDataset, [], typeOverrides);
    }
    addToast('info', 'Reset complete', 'Working copy restored to original uploaded dataset.');
  }, [originalDataset, addToast, currentUser, typeOverrides, persistDatasetToLibrary]);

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
    addToast('info', 'Dataset unloaded from view', 'It remains safely saved in My Files.');
  }, [addToast]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          Loading DataPilot...
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginPage
          hasAdmin={hasAdmin}
          theme={preferences.theme}
          onToggleTheme={() =>
            handleUpdatePreferences({
              theme: preferences.theme === 'light' ? 'dark' : 'light',
            })
          }
          onAuthenticated={handleAuthenticated}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Hidden global file input triggered by Header Upload button */}
      <input
        ref={headerFileInputRef}
        type="file"
        accept=".csv,.tsv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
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
        savedFileCount={savedRecords.length}
        hasCleaningChanges={cleaningLog.length > 0}
        currentUser={currentUser}
        onLogout={handleLogout}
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
          currentUser={currentUser}
          onLogout={handleLogout}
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

          {activePage === 'files' && (
            <MyFilesPage
              records={savedRecords}
              activeRecordId={originalDataset?.metadata.id ?? null}
              onOpenRecord={handleOpenSavedRecord}
              onDownloadRecordReport={handleDownloadSavedRecordReport}
              onDeleteRecord={handleDeleteSavedRecord}
              onFileSelected={handleFileSelected}
              onLoadSample={handleLoadSample}
              isProcessing={isProcessing}
              uploadError={uploadError}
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

          {activePage === 'admin' && currentUser.role === 'admin' && (
            <AdminPanel
              onOpenDataset={handleOpenSavedRecord}
              onDownloadReport={handleDownloadSavedRecordReport}
              onNotify={(type, title, desc) => addToast(type, title, desc)}
            />
          )}

          {activePage === 'settings' && (
            <Settings
              currentUser={currentUser}
              onLogout={handleLogout}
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
