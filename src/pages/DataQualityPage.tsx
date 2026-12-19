import { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Copy,
  Trash2,
  Columns3,
  Sparkles,
  RotateCcw,
  Download,
  History,
  Wand2,
  Type,
  CheckCircle2,
} from 'lucide-react';
import type {
  CleaningLogEntry,
  Dataset,
  DatasetAnalysis,
  FillMissingOptions,
} from '../types';
import { DataQuality } from '../components/DataQuality';
import { FileUpload } from '../components/FileUpload';
import { ConfirmModal } from '../components/ConfirmModal';

interface DataQualityPageProps {
  dataset: Dataset | null;
  analysis: DatasetAnalysis | null;
  hasCleaningChanges: boolean;
  cleaningLog: CleaningLogEntry[];
  onRemoveDuplicates: () => void;
  onRemoveEmptyRows: () => void;
  onRemoveEmptyColumns: () => void;
  onTrimWhitespace: () => void;
  onFillMissing: (options: FillMissingOptions) => void;
  onStandardizeCasing: (column: string, mode: 'title' | 'upper' | 'lower') => void;
  onResetToOriginal: () => void;
  onDownloadCleaned: () => void;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  isProcessing: boolean;
  uploadError: string | null;
}

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  variant: 'primary' | 'danger';
  action: () => void;
}

export function DataQualityPage({
  dataset,
  analysis,
  hasCleaningChanges,
  cleaningLog,
  onRemoveDuplicates,
  onRemoveEmptyRows,
  onRemoveEmptyColumns,
  onTrimWhitespace,
  onFillMissing,
  onStandardizeCasing,
  onResetToOriginal,
  onDownloadCleaned,
  onFileSelected,
  onLoadSample,
  isProcessing,
  uploadError,
}: DataQualityPageProps) {
  const [fillColumn, setFillColumn] = useState<string>('');
  const [fillStrategy, setFillStrategy] = useState<FillMissingOptions['strategy']>('mode');
  const [customValue, setCustomValue] = useState<string>('Unknown');
  const [caseColumn, setCaseColumn] = useState<string>('');
  const [caseMode, setCaseMode] = useState<'title' | 'upper' | 'lower'>('title');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  useEffect(() => {
    if (!analysis) return;
    if (!fillColumn || !analysis.columnsWithMissing.includes(fillColumn)) {
      setFillColumn(analysis.columnsWithMissing[0] ?? dataset?.headers[0] ?? '');
    }
    const catCols = analysis.columnProfiles
      .filter((p) => (p.displayType === 'categorical' || p.displayType === 'text') && !p.isLikelyIdentifier)
      .map((p) => p.name);
    if (!caseColumn || !catCols.includes(caseColumn)) {
      setCaseColumn(catCols[0] ?? '');
    }
  }, [analysis, dataset, fillColumn, caseColumn]);

  if (!dataset || !analysis) {
    return (
      <div className="animate-fade-in space-y-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
            No Dataset to Audit
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upload a CSV file or load sample data to inspect quality issues and run safe data-cleaning operations.
          </p>
        </div>
        <FileUpload
          onFileSelected={onFileSelected}
          onLoadSample={onLoadSample}
          isProcessing={isProcessing}
          error={uploadError}
          currentDataset={null}
        />
      </div>
    );
  }

  const selectedFillProfile = analysis.columnProfiles.find((p) => p.name === fillColumn);
  const selectedIsNumeric = selectedFillProfile?.displayType === 'numeric';

  const requestConfirm = (cfg: PendingConfirm) => setPendingConfirm(cfg);

  return (
    <div className="animate-fade-in space-y-6">
      {/* Safe Working Copy Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 px-5 py-3.5 text-sm">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
          <div>
            <p className="font-semibold text-blue-950 dark:text-blue-100">
              {hasCleaningChanges
                ? `Working copy active (${cleaningLog.length} cleaning operation(s) applied)`
                : 'Original dataset is safely preserved'}
            </p>
            <p className="text-xs text-blue-800/80 dark:text-blue-200/80">
              All cleaning actions apply only to an in-memory working copy. Your original uploaded CSV is never overwritten.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasCleaningChanges && (
            <button
              type="button"
              onClick={() =>
                requestConfirm({
                  title: 'Reset working copy to original?',
                  description:
                    'This will discard all cleaning operations applied so far and restore the exact uploaded dataset.',
                  confirmLabel: 'Reset to Original',
                  variant: 'danger',
                  action: onResetToOriginal,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to Original
            </button>
          )}
          <button
            type="button"
            onClick={onDownloadCleaned}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-blue-700 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Download Cleaned CSV
          </button>
        </div>
      </div>

      {/* Main Split: Quality Analysis + Cleaning Tools */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <div className="xl:col-span-3 space-y-5">
          <DataQuality analysis={analysis} />

          {/* Column Missing-Value Breakdown */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Column Completeness Breakdown
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="px-4 py-2.5">Column</th>
                    <th className="px-4 py-2.5 text-right">Missing</th>
                    <th className="px-4 py-2.5">Completeness</th>
                    <th className="px-4 py-2.5 text-right">Issues</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {analysis.columnProfiles.map((p) => {
                    const completeness = 100 - p.emptyPercentage;
                    const issueSum =
                      p.emptyCount +
                      p.whitespaceIssueCount +
                      (p.numericStats?.invalidCount ?? 0) +
                      (p.dateStats?.inconsistentFormatCount ?? 0);
                    return (
                      <tr key={p.name}>
                        <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">
                          {p.name}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                          {p.emptyCount.toLocaleString()} ({p.emptyPercentage.toFixed(1)}%)
                        </td>
                        <td className="px-4 py-2.5 w-44">
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  completeness === 100
                                    ? 'bg-emerald-500'
                                    : completeness >= 90
                                      ? 'bg-blue-500'
                                      : 'bg-amber-500'
                                }`}
                                style={{ width: `${completeness}%` }}
                              />
                            </div>
                            <span className="w-10 text-right text-[11px] tabular-nums text-slate-500">
                              {completeness.toFixed(0)}%
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {issueSum > 0 ? (
                            <span className="rounded-full bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                              {issueSum}
                            </span>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400 text-[11px] font-medium">
                              Clean
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Interactive Cleaning Controls */}
        <div className="xl:col-span-2 space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                <Wand2 className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Data Cleaning Actions
                </h3>
                <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                  Apply one-click operations safely to your working copy
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {/* Remove Duplicates */}
              <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Copy className="h-4 w-4 text-rose-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Remove Duplicate Rows
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {analysis.duplicateRowCount.toLocaleString()} duplicate(s) found
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={analysis.duplicateRowCount === 0}
                  onClick={() =>
                    requestConfirm({
                      title: 'Remove duplicate rows?',
                      description: `This will remove ${analysis.duplicateRowCount.toLocaleString()} exact duplicate row(s) from the working copy. Your original upload stays untouched.`,
                      confirmLabel: 'Remove Duplicates',
                      variant: 'danger',
                      action: onRemoveDuplicates,
                    })
                  }
                  className="shrink-0 rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Remove
                </button>
              </div>

              {/* Remove Empty Rows */}
              <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Trash2 className="h-4 w-4 text-amber-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Remove Empty Rows
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {analysis.emptyRowCount.toLocaleString()} empty row(s) found
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={analysis.emptyRowCount === 0}
                  onClick={() =>
                    requestConfirm({
                      title: 'Remove empty rows?',
                      description: `This will remove ${analysis.emptyRowCount.toLocaleString()} completely blank row(s) from the working copy.`,
                      confirmLabel: 'Remove Rows',
                      variant: 'danger',
                      action: onRemoveEmptyRows,
                    })
                  }
                  className="shrink-0 rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Remove
                </button>
              </div>

              {/* Remove Empty Columns */}
              <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Columns3 className="h-4 w-4 text-slate-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Remove Empty Columns
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {analysis.emptyColumns.length} empty column(s) found
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={analysis.emptyColumns.length === 0}
                  onClick={() =>
                    requestConfirm({
                      title: 'Remove empty columns?',
                      description: `This will remove ${analysis.emptyColumns.length} completely blank column(s): ${analysis.emptyColumns.join(', ')}.`,
                      confirmLabel: 'Remove Columns',
                      variant: 'danger',
                      action: onRemoveEmptyColumns,
                    })
                  }
                  className="shrink-0 rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Remove
                </button>
              </div>

              {/* Trim Whitespace */}
              <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Sparkles className="h-4 w-4 text-blue-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Trim Extra Whitespace
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {analysis.whitespaceIssueCells.toLocaleString()} cell(s) with extra spaces
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={analysis.whitespaceIssueCells === 0}
                  onClick={onTrimWhitespace}
                  className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Trim
                </button>
              </div>
            </div>

            {/* Replace Missing Values Form */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-3">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Replace Missing Values in Column
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  aria-label="Column to fill missing values"
                  value={fillColumn}
                  onChange={(e) => {
                    const col = e.target.value;
                    setFillColumn(col);
                    const p = analysis.columnProfiles.find((c) => c.name === col);
                    if (p?.displayType !== 'numeric' && (fillStrategy === 'mean' || fillStrategy === 'median')) {
                      setFillStrategy('mode');
                    }
                  }}
                  className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
                >
                  {dataset.headers.map((h) => {
                    const prof = analysis.columnProfiles.find((p) => p.name === h);
                    return (
                      <option key={h} value={h}>
                        {h} ({prof?.emptyCount ?? 0} missing)
                      </option>
                    );
                  })}
                </select>
                <select
                  aria-label="Fill strategy"
                  value={fillStrategy}
                  onChange={(e) => setFillStrategy(e.target.value as FillMissingOptions['strategy'])}
                  className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
                >
                  <option value="mode">Most Frequent (Mode)</option>
                  {selectedIsNumeric && <option value="mean">Column Average (Mean)</option>}
                  {selectedIsNumeric && <option value="median">Column Median</option>}
                  <option value="custom">Custom Value</option>
                </select>
              </div>
              {fillStrategy === 'custom' && (
                <input
                  type="text"
                  value={customValue}
                  onChange={(e) => setCustomValue(e.target.value)}
                  placeholder="Enter replacement value..."
                  aria-label="Custom replacement value"
                  className="h-8 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
                />
              )}
              <button
                type="button"
                disabled={!fillColumn || (selectedFillProfile?.emptyCount ?? 0) === 0}
                onClick={() =>
                  requestConfirm({
                    title: `Fill missing values in "${fillColumn}"?`,
                    description: `This will replace ${selectedFillProfile?.emptyCount ?? 0} blank cell(s) in "${fillColumn}" using ${fillStrategy === 'custom' ? `"${customValue}"` : fillStrategy}.`,
                    confirmLabel: 'Apply Fill',
                    variant: 'primary',
                    action: () =>
                      onFillMissing({
                        column: fillColumn,
                        strategy: fillStrategy,
                        customValue,
                      }),
                  })
                }
                className="w-full rounded-lg bg-blue-600 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Fill Missing Cells ({selectedFillProfile?.emptyCount ?? 0})
              </button>
            </div>

            {/* Standardize Casing */}
            {caseColumn && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                  <Type className="h-3.5 w-3.5 text-slate-500" />
                  Standardize Text Casing
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Column for casing standardization"
                    value={caseColumn}
                    onChange={(e) => setCaseColumn(e.target.value)}
                    className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs text-slate-800 dark:text-slate-200"
                  >
                    {analysis.columnProfiles
                      .filter((p) => (p.displayType === 'categorical' || p.displayType === 'text') && !p.isLikelyIdentifier)
                      .map((p) => (
                        <option key={p.name} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                  <select
                    aria-label="Case mode"
                    value={caseMode}
                    onChange={(e) => setCaseMode(e.target.value as 'title' | 'upper' | 'lower')}
                    className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value="title">Title Case</option>
                    <option value="upper">UPPERCASE</option>
                    <option value="lower">lowercase</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => onStandardizeCasing(caseColumn, caseMode)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Apply Case Format
                </button>
              </div>
            )}
          </div>

          {/* Cleaning Audit Log */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <History className="h-4 w-4 text-slate-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Cleaning Audit Log
              </h3>
            </div>
            {cleaningLog.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No cleaning operations have been run yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {cleaningLog.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {entry.action}
                      </span>
                      <span className="text-[10.5px] text-slate-400 tabular-nums">
                        {new Date(entry.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                      {entry.description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel}
        variant={pendingConfirm?.variant}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          pendingConfirm?.action();
          setPendingConfirm(null);
        }}
      />
    </div>
  );
}
