import {
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Printer,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { CleaningLogEntry, Dataset, DatasetAnalysis } from '../types';
import { FileUpload } from '../components/FileUpload';
import { formatFileSize } from '../utils/csvParser';

interface ExportReportsProps {
  originalDataset: Dataset | null;
  workingDataset: Dataset | null;
  analysis: DatasetAnalysis | null;
  filteredRowCount: number;
  hasActiveFilters: boolean;
  cleaningLog: CleaningLogEntry[];
  onDownloadOriginal: () => void;
  onDownloadCleaned: () => void;
  onDownloadFiltered: () => void;
  onDownloadReportHtml: () => void;
  onOpenPrintReport: () => void;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  isProcessing: boolean;
  uploadError: string | null;
}

export function ExportReports({
  originalDataset,
  workingDataset,
  analysis,
  filteredRowCount,
  hasActiveFilters,
  cleaningLog,
  onDownloadOriginal,
  onDownloadCleaned,
  onDownloadFiltered,
  onDownloadReportHtml,
  onOpenPrintReport,
  onFileSelected,
  onLoadSample,
  isProcessing,
  uploadError,
}: ExportReportsProps) {
  if (!originalDataset || !workingDataset || !analysis) {
    return (
      <div className="animate-fade-in space-y-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400">
            <Download className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
            Nothing to Export Yet
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upload a CSV file or load the sample dataset to download processed CSVs and summary reports.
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

  const exportCards = [
    {
      title: 'Cleaned Working Copy (CSV)',
      description:
        cleaningLog.length > 0
          ? `Includes ${cleaningLog.length} cleaning operation(s) applied to your dataset with proper RFC 4180 escaping.`
          : 'Currently identical to your uploaded dataset. Apply cleaning actions in Data Quality anytime.',
      meta: `${workingDataset.rows.length.toLocaleString()} rows × ${workingDataset.headers.length} columns`,
      icon: Sparkles,
      buttonLabel: 'Download Cleaned CSV',
      action: onDownloadCleaned,
      primary: true,
      badge: cleaningLog.length > 0 ? `${cleaningLog.length} edits` : 'Ready',
    },
    {
      title: 'Original Uploaded Dataset (CSV)',
      description:
        'Unmodified original dataset preserved in memory exactly as uploaded, including headers and formatting.',
      meta: `${originalDataset.rows.length.toLocaleString()} rows × ${originalDataset.headers.length} columns · ${formatFileSize(originalDataset.metadata.fileSize)}`,
      icon: FileSpreadsheet,
      buttonLabel: 'Download Original CSV',
      action: onDownloadOriginal,
      primary: false,
      badge: originalDataset.metadata.isSample ? 'Sample' : 'Original',
    },
    {
      title: 'Filtered Records (CSV)',
      description: hasActiveFilters
        ? 'Exports only the records currently matching your Data Explorer search and column filters.'
        : 'No filters currently active in Data Explorer — exports all records in the working copy.',
      meta: `${filteredRowCount.toLocaleString()} matching record(s)`,
      icon: Filter,
      buttonLabel: 'Export Filtered CSV',
      action: onDownloadFiltered,
      primary: false,
      disabled: filteredRowCount === 0,
      badge: hasActiveFilters ? 'Filtered' : 'All Rows',
    },
    {
      title: 'Executive Summary Report (HTML)',
      description:
        'Standalone, print-friendly HTML analytics report with KPIs, schema overview, numeric statistics, insights, and audit log.',
      meta: `Quality score: ${analysis.qualityScore.overall}/100 · ${analysis.insights.length} insights`,
      icon: FileText,
      buttonLabel: 'Download HTML Report',
      action: onDownloadReportHtml,
      primary: false,
      badge: 'Printable',
    },
  ];

  return (
    <div className="animate-fade-in space-y-6">
      {/* Summary Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Export Center — {workingDataset.metadata.fileName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All CSV exports include UTF-8 BOM and RFC 4180 escaping for commas, quotes, and newlines.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenPrintReport}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
        >
          <Printer className="h-4 w-4" />
          Print / Save Report as PDF
        </button>
      </div>

      {/* Export Option Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {exportCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    {card.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
                  {card.title}
                </h3>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {card.description}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                <span className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  {card.meta}
                </span>
                <button
                  type="button"
                  disabled={card.disabled}
                  onClick={card.action}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    card.primary
                      ? 'bg-blue-600 text-white shadow-sm hover:bg-blue-700'
                      : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <Download className="h-3.5 w-3.5" />
                  {card.buttonLabel}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Included Report Checklist */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
          What is included in the HTML Summary Report?
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs text-slate-700 dark:text-slate-300">
          {[
            'Executive KPI overview & quality score',
            'Automated statistical observations',
            'Actionable quality recommendations',
            'Complete column schema & types',
            'Numeric statistics (sum, mean, median, std dev)',
            'Cleaning operations audit trail',
          ].map((item) => (
            <div key={item} className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
