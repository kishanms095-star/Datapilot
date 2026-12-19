import {
  Rows3,
  Columns3,
  AlertCircle,
  Copy,
  Hash,
  ShieldCheck,
  Clock,
  FileSpreadsheet,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  BarChart3,
  Table2,
} from 'lucide-react';
import type {
  Dataset,
  DatasetAnalysis,
  PageId,
  RecentDatasetEntry,
} from '../types';
import { StatCard } from '../components/StatCard';
import { FileUpload } from '../components/FileUpload';
import { Charts } from '../components/Charts';
import { DataQuality } from '../components/DataQuality';
import { InsightPanel } from '../components/InsightPanel';
import { formatFileSize } from '../utils/csvParser';

interface DashboardProps {
  dataset: Dataset | null;
  analysis: DatasetAnalysis | null;
  isProcessing: boolean;
  uploadError: string | null;
  theme: 'light' | 'dark';
  recentDatasets: RecentDatasetEntry[];
  hasCleaningChanges: boolean;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  onNavigate: (page: PageId) => void;
}

export function Dashboard({
  dataset,
  analysis,
  isProcessing,
  uploadError,
  theme,
  recentDatasets,
  hasCleaningChanges,
  onFileSelected,
  onLoadSample,
  onNavigate,
}: DashboardProps) {
  if (!dataset || !analysis) {
    return (
      <div className="animate-fade-in space-y-6">
        {/* Welcome Hero */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 px-3 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300">
              <Sparkles className="h-3.5 w-3.5" />
              Browser-Based CSV Analytics Platform
            </div>
            <h2 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Welcome to DataPilot
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Upload your data. Discover insights. Make better decisions.
              Automatically analyze CSV datasets, uncover missing values and duplicates,
              visualize trends with interactive charts, clean records safely, and export reports —
              all directly in your browser.
            </p>
          </div>

          <div className="mt-6">
            <FileUpload
              onFileSelected={onFileSelected}
              onLoadSample={onLoadSample}
              isProcessing={isProcessing}
              error={uploadError}
              currentDataset={null}
            />
          </div>
        </div>

        {/* Feature Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: BarChart3,
              title: 'Interactive Visualizations',
              desc: 'Bar, line, area, pie, and numeric distribution charts generated automatically from your columns.',
            },
            {
              icon: ShieldCheck,
              title: 'Data Quality Scoring',
              desc: 'Detects missing cells, duplicate rows, invalid numbers, extra spaces, and mixed date formats.',
            },
            {
              icon: Table2,
              title: 'Fast Data Explorer',
              desc: 'Search, filter, sort, and paginate large CSV files smoothly with filtered CSV export.',
            },
            {
              icon: CheckCircle2,
              title: 'Safe Data Cleaning',
              desc: 'Clean a separate working copy with audit history and reset to original anytime.',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                  {feat.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </div>

        {/* Recent Dataset Metadata */}
        {recentDatasets.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="h-4 w-4 text-slate-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Recent Session Metadata
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              Open <strong>My Files</strong> anytime to access your previously uploaded CSV &amp; Excel files and their statistical analysis reports.
            </p>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentDatasets.map((entry) => (
                <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span className="font-medium text-slate-800 dark:text-slate-200">{entry.fileName}</span>
                    {entry.isSample && (
                      <span className="rounded bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                        Sample
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 text-slate-500 dark:text-slate-400">
                    <span>{entry.rowCount.toLocaleString()} rows × {entry.columnCount} cols</span>
                    <span>{formatFileSize(entry.fileSize)}</span>
                    <span>Score: {entry.qualityScore}/100</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6">
      {/* Sample Data or Working Copy Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4 shadow-xs">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">
              {dataset.metadata.fileName}
            </h2>
            {dataset.metadata.isSample && (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                <Sparkles className="h-3 w-3" />
                Demonstration Sample Data
              </span>
            )}
            {hasCleaningChanges && (
              <span className="inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Cleaned Working Copy
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Upload your data. Discover insights. Make better decisions. ·{' '}
            {formatFileSize(dataset.metadata.fileSize)} · Delimiter:{' '}
            {dataset.metadata.delimiter === '\t' ? 'Tab' : `"${dataset.metadata.delimiter}"`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('explorer')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            Explore Records
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
          >
            Full Analytics
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          label="Total Records"
          value={analysis.totalRows.toLocaleString()}
          subtitle={`${analysis.emptyRowCount} empty row(s)`}
          icon={Rows3}
          tone="blue"
          onClick={() => onNavigate('explorer')}
        />
        <StatCard
          label="Total Columns"
          value={analysis.totalColumns}
          subtitle={`${analysis.categoricalColumns.length} cat · ${analysis.dateColumns.length} date`}
          icon={Columns3}
          tone="indigo"
          onClick={() => onNavigate('analytics')}
        />
        <StatCard
          label="Missing Values"
          value={analysis.missingCells.toLocaleString()}
          subtitle={`${analysis.missingPercentage.toFixed(1)}% of all cells`}
          icon={AlertCircle}
          tone={analysis.missingCells > 0 ? 'amber' : 'emerald'}
          badge={analysis.columnsWithMissing.length > 0 ? `${analysis.columnsWithMissing.length} cols` : 'Clean'}
          onClick={() => onNavigate('quality')}
        />
        <StatCard
          label="Duplicate Rows"
          value={analysis.duplicateRowCount.toLocaleString()}
          subtitle={analysis.duplicateRowCount > 0 ? 'Review recommended' : 'All unique'}
          icon={Copy}
          tone={analysis.duplicateRowCount > 0 ? 'rose' : 'emerald'}
          onClick={() => onNavigate('quality')}
        />
        <StatCard
          label="Numeric Columns"
          value={analysis.numericColumns.length}
          subtitle={
            analysis.numericColumns.length > 0
              ? analysis.numericColumns.slice(0, 2).join(', ')
              : 'None detected'
          }
          icon={Hash}
          tone="slate"
          onClick={() => onNavigate('analytics')}
        />
        <StatCard
          label="Quality Score"
          value={`${analysis.qualityScore.overall}/100`}
          subtitle={analysis.qualityScore.status}
          icon={ShieldCheck}
          tone={
            analysis.qualityScore.overall >= 85
              ? 'emerald'
              : analysis.qualityScore.overall >= 65
                ? 'blue'
                : 'amber'
          }
          onClick={() => onNavigate('quality')}
        />
      </div>

      {/* Main Chart + Quality Side-by-Side */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2">
          <Charts
            dataset={dataset}
            analysis={analysis}
            theme={theme}
            defaultMode="bar"
            compact
            title="Primary Data Visualization"
          />
        </div>
        <DataQuality
          analysis={analysis}
          compact
          onManageQuality={() => onNavigate('quality')}
        />
      </div>

      {/* Intelligent Insights */}
      <InsightPanel insights={analysis.insights} compact />

      {/* Replace Upload Area & Recent History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <FileUpload
            onFileSelected={onFileSelected}
            onLoadSample={onLoadSample}
            isProcessing={isProcessing}
            error={uploadError}
            currentDataset={dataset}
            compact
          />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-3">
            <Clock className="h-4 w-4 text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recent Datasets
            </h3>
          </div>
          {recentDatasets.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No recent history recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentDatasets.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-800 dark:text-slate-200">
                      {entry.fileName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {entry.rowCount.toLocaleString()} rows · {formatFileSize(entry.fileSize)}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    {entry.qualityScore}/100
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
