import { BarChart3, Hash, Tag, Layers, RotateCcw } from 'lucide-react';
import type {
  ColumnDataType,
  ColumnTypeOverrides,
  Dataset,
  DatasetAnalysis,
} from '../types';
import { Charts } from '../components/Charts';
import { InsightPanel } from '../components/InsightPanel';
import { FileUpload } from '../components/FileUpload';
import { formatNumber } from '../utils/dataAnalyzer';

interface AnalyticsProps {
  dataset: Dataset | null;
  analysis: DatasetAnalysis | null;
  theme: 'light' | 'dark';
  decimals: number;
  typeOverrides: ColumnTypeOverrides;
  onOverrideColumnType: (column: string, type: ColumnDataType | null) => void;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  isProcessing: boolean;
  uploadError: string | null;
}

const DATA_TYPE_OPTIONS: ColumnDataType[] = [
  'numeric',
  'categorical',
  'date',
  'boolean',
  'text',
];

export function Analytics({
  dataset,
  analysis,
  theme,
  decimals,
  typeOverrides,
  onOverrideColumnType,
  onFileSelected,
  onLoadSample,
  isProcessing,
  uploadError,
}: AnalyticsProps) {
  if (!dataset || !analysis) {
    return (
      <div className="animate-fade-in space-y-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400">
            <BarChart3 className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
            Analytics Unavailable Without Data
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upload a CSV file or load the sample dataset to explore statistics and interactive charts.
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

  const numericProfiles = analysis.columnProfiles.filter(
    (p) => p.displayType === 'numeric' && p.numericStats
  );
  const categoricalProfiles = analysis.columnProfiles.filter(
    (p) =>
      (p.displayType === 'categorical' || p.displayType === 'boolean') &&
      !p.isLikelyIdentifier &&
      p.categoricalStats &&
      p.categoricalStats.uniqueCount > 0
  );

  return (
    <div className="animate-fade-in space-y-6">
      {/* Interactive Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Charts
          dataset={dataset}
          analysis={analysis}
          theme={theme}
          defaultMode="bar"
          title="Category Comparison & Breakdown"
        />
        <Charts
          dataset={dataset}
          analysis={analysis}
          theme={theme}
          defaultMode={analysis.dateColumns.length > 0 ? 'area' : 'pie'}
          title={
            analysis.dateColumns.length > 0
              ? 'Trend Over Time'
              : 'Distribution Overview'
          }
        />
      </div>

      {/* Distribution Histogram */}
      {analysis.numericColumns.length > 0 && (
        <Charts
          dataset={dataset}
          analysis={analysis}
          theme={theme}
          defaultMode="distribution"
          compact
          title="Numeric Value Distribution"
        />
      )}

      {/* Numeric Statistics Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
            <Hash className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Numeric Column Statistics
            </h3>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
              Computed across valid numeric entries only (empty and invalid text cells excluded safely)
            </p>
          </div>
        </div>

        {numericProfiles.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No numeric columns detected. If a column was classified differently, you can override its type in the Column Schema Inspector below.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-3">Column</th>
                  <th className="px-4 py-3 text-right">Valid</th>
                  <th className="px-4 py-3 text-right">Sum</th>
                  <th className="px-4 py-3 text-right">Average</th>
                  <th className="px-4 py-3 text-right">Median</th>
                  <th className="px-4 py-3 text-right">Min</th>
                  <th className="px-4 py-3 text-right">Max</th>
                  <th className="px-4 py-3 text-right">Std Dev</th>
                  <th className="px-4 py-3 text-right">Outliers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {numericProfiles.map((p) => {
                  const s = p.numericStats!;
                  return (
                    <tr key={p.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {p.name}
                        {s.invalidCount > 0 && (
                          <span className="ml-2 rounded bg-amber-100 dark:bg-amber-900/50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
                            {s.invalidCount} invalid
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {s.count.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-900 dark:text-white">
                        {s.count > 0 ? formatNumber(s.sum, decimals, s.currencySymbol) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700 dark:text-slate-200">
                        {s.count > 0 ? formatNumber(s.mean, decimals, s.currencySymbol) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700 dark:text-slate-200">
                        {s.count > 0 ? formatNumber(s.median, decimals, s.currencySymbol) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {s.count > 0 ? formatNumber(s.min, decimals, s.currencySymbol) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {s.count > 0 ? formatNumber(s.max, decimals, s.currencySymbol) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {s.count > 0 ? formatNumber(s.stdDev, decimals, s.currencySymbol) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {s.outlierCount > 0 ? (
                          <span className="rounded-full bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            {s.outlierCount}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Categorical Distribution Cards */}
      {categoricalProfiles.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Tag className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Categorical Column Summaries
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {categoricalProfiles.map((p) => {
              const cs = p.categoricalStats!;
              return (
                <div
                  key={p.name}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {p.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {cs.uniqueCount.toLocaleString()} unique values · Top:{' '}
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {cs.topValue}
                        </span>
                      </p>
                    </div>
                    <span className="rounded-full bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                      {cs.topPercentage.toFixed(1)}%
                    </span>
                  </div>
                  <div className="space-y-2">
                    {cs.distribution.slice(0, 5).map((item) => (
                      <div key={item.value} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="truncate max-w-[180px] text-slate-700 dark:text-slate-300" title={item.value}>
                            {item.value}
                          </span>
                          <span className="tabular-nums text-slate-500 dark:text-slate-400">
                            {item.count} ({item.percentage.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-500"
                            style={{ width: `${Math.min(100, item.percentage)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Intelligent Insights */}
      <InsightPanel insights={analysis.insights} />

      {/* Column Schema Inspector with Manual Type Override */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Column Schema &amp; Inferred Types
              </h3>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                Inspect automatically detected types and override any column classification if needed
              </p>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">Column</th>
                <th className="px-4 py-3">Inferred Type</th>
                <th className="px-4 py-3">Active Type</th>
                <th className="px-4 py-3 text-right">Non-Empty</th>
                <th className="px-4 py-3 text-right">Unique</th>
                <th className="px-4 py-3">Sample Values</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {analysis.columnProfiles.map((p) => {
                const isOverridden = Boolean(typeOverrides[p.name]);
                return (
                  <tr key={p.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {p.name}
                      {p.isLikelyIdentifier && (
                        <span className="ml-2 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                          ID-like
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 capitalize text-slate-600 dark:text-slate-300">
                      {p.inferredType}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={`Override data type for ${p.name}`}
                          value={p.displayType}
                          onChange={(e) => {
                            const next = e.target.value as ColumnDataType;
                            onOverrideColumnType(p.name, next === p.inferredType ? null : next);
                          }}
                          className="h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs font-medium capitalize text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
                        >
                          {p.inferredType === 'empty' && <option value="empty">empty</option>}
                          {DATA_TYPE_OPTIONS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        {isOverridden && (
                          <button
                            type="button"
                            onClick={() => onOverrideColumnType(p.name, null)}
                            title="Reset to inferred type"
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-blue-600"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {p.nonEmptyCount.toLocaleString()} / {p.totalRows.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {p.uniqueCount.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 max-w-[260px] truncate text-xs text-slate-500 dark:text-slate-400" title={p.sampleValues.join(', ')}>
                      {p.sampleValues.length > 0 ? p.sampleValues.join(', ') : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
