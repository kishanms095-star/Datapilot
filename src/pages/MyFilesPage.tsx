import { useMemo, useState } from 'react';
import {
  FolderOpen,
  FileSpreadsheet,
  Search,
  BarChart3,
  Trash2,
  Download,
  ExternalLink,
  Sparkles,
  Calendar,
} from 'lucide-react';
import type { FileKind, StoredDatasetRecord } from '../types';
import { formatFileSize } from '../utils/csvParser';
import { FileUpload } from '../components/FileUpload';
import { ConfirmModal } from '../components/ConfirmModal';

interface MyFilesPageProps {
  records: StoredDatasetRecord[];
  activeRecordId: string | null;
  onOpenRecord: (record: StoredDatasetRecord, goToAnalytics?: boolean) => void;
  onDownloadRecordReport: (record: StoredDatasetRecord) => void;
  onDeleteRecord: (recordId: string) => void;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  isProcessing: boolean;
  uploadError: string | null;
}

export function MyFilesPage({
  records,
  activeRecordId,
  onOpenRecord,
  onDownloadRecordReport,
  onDeleteRecord,
  onFileSelected,
  onLoadSample,
  isProcessing,
  uploadError,
}: MyFilesPageProps) {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | FileKind>('all');
  const [deleteTarget, setDeleteTarget] = useState<StoredDatasetRecord | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      if (kindFilter !== 'all' && rec.fileKind !== kindFilter) return false;
      if (q && !rec.fileName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [records, search, kindFilter]);

  const totalStorage = useMemo(
    () => records.reduce((sum, r) => sum + r.fileSize, 0),
    [records]
  );

  return (
    <div className="animate-fade-in space-y-6">
      {/* Header Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
            <FolderOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              My Uploaded Files ({records.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All CSV &amp; Excel files uploaded under your account are saved here with their statistical analysis reports · {formatFileSize(totalStorage)} total
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search filenames..."
              aria-label="Search uploaded files"
              className="h-8 w-48 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-2.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-xs">
            {(['all', 'csv', 'excel'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`rounded-md px-2.5 py-1 font-medium capitalize transition-colors ${
                  kindFilter === k
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {k === 'all' ? 'All' : k === 'csv' ? 'CSV' : 'Excel'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Saved File Cards */}
      {filtered.length === 0 ? (
        <div className="space-y-5">
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center">
            <FileSpreadsheet className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
            <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
              {records.length === 0
                ? 'No saved files yet'
                : 'No files match your filter'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {records.length === 0
                ? 'Upload a CSV or Excel file below — it will be stored automatically so you can open its statistical report anytime.'
                : 'Try clearing your search term or switching the file type filter.'}
            </p>
          </div>
          {records.length === 0 && (
            <FileUpload
              onFileSelected={onFileSelected}
              onLoadSample={onLoadSample}
              isProcessing={isProcessing}
              error={uploadError}
              currentDataset={null}
            />
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((rec) => {
            const isActive = rec.id === activeRecordId;
            const scoreTone =
              rec.qualityScore >= 90
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : rec.qualityScore >= 75
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300';

            return (
              <div
                key={rec.id}
                className={`rounded-xl border bg-white dark:bg-slate-900 p-5 shadow-xs transition-all ${
                  isActive
                    ? 'border-blue-400 dark:border-blue-600 ring-1 ring-blue-100 dark:ring-blue-950'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                        rec.fileKind === 'excel'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                          : 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      <FileSpreadsheet className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white" title={rec.fileName}>
                          {rec.fileName}
                        </h3>
                        {isActive && (
                          <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="uppercase font-semibold">
                          {rec.fileKind === 'excel' ? `Excel${rec.sheetName ? ` (${rec.sheetName})` : ''}` : 'CSV'}
                        </span>
                        <span>·</span>
                        <span>{formatFileSize(rec.fileSize)}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {new Date(rec.uploadedAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${scoreTone}`}>
                    {rec.qualityScore}/100
                  </span>
                </div>

                {/* Stats Summary Row */}
                <div className="mt-4 grid grid-cols-4 gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2.5 text-center">
                  <div>
                    <div className="text-[10px] uppercase text-slate-400 font-semibold">Rows</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                      {rec.rowCount.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400 font-semibold">Columns</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                      {rec.columnCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400 font-semibold">Missing</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                      {rec.missingCells.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400 font-semibold">Dupes</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                      {rec.duplicateRowCount.toLocaleString()}
                    </div>
                  </div>
                </div>

                {rec.isSample && (
                  <div className="mt-2.5 inline-flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                    <Sparkles className="h-3 w-3" />
                    Demonstration sample dataset
                  </div>
                )}
                {rec.cleaningLog.length > 0 && (
                  <div className="mt-2 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                    {rec.cleaningLog.length} cleaning operation(s) saved in working copy
                  </div>
                )}

                {/* Action Buttons */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenRecord(rec, false)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Dataset
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenRecord(rec, true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      Statistical Report
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDownloadRecordReport(rec)}
                      title="Download HTML Summary Report"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rec)}
                      title="Delete saved file"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload another file directly from library */}
      {records.length > 0 && (
        <FileUpload
          onFileSelected={onFileSelected}
          onLoadSample={onLoadSample}
          isProcessing={isProcessing}
          error={uploadError}
          currentDataset={null}
          compact
        />
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.fileName ?? ''}"?`}
        description="This permanently removes this saved file and its cleaning history from your browser library."
        confirmLabel="Delete File"
        variant="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteRecord(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
