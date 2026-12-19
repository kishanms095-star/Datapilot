import {
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  Info,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import type { DatasetAnalysis } from '../types';

interface DataQualityProps {
  analysis: DatasetAnalysis;
  compact?: boolean;
  onManageQuality?: () => void;
}

export function DataQuality({
  analysis,
  compact = false,
  onManageQuality,
}: DataQualityProps) {
  const { qualityScore, issues, columnsWithMissing, columnProfiles } = analysis;

  const scoreTone =
    qualityScore.overall >= 90
      ? 'text-emerald-600 dark:text-emerald-400'
      : qualityScore.overall >= 75
        ? 'text-blue-600 dark:text-blue-400'
        : qualityScore.overall >= 55
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-rose-600 dark:text-rose-400';

  const barTone = (score: number) =>
    score >= 90
      ? 'bg-emerald-500'
      : score >= 75
        ? 'bg-blue-500'
        : score >= 55
          ? 'bg-amber-500'
          : 'bg-rose-500';

  const displayedIssues = compact ? issues.slice(0, 4) : issues;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
            <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Data Quality Overview
            </h3>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
              Completeness, uniqueness, validity &amp; consistency
            </p>
          </div>
        </div>
        <div className="text-right">
          <div className={`text-2xl font-bold tabular-nums leading-none ${scoreTone}`}>
            {qualityScore.overall}
            <span className="text-xs font-medium text-slate-400">/100</span>
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {qualityScore.status}
          </div>
        </div>
      </div>

      {/* Dimension Progress Bars */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        {[
          { label: 'Completeness', value: qualityScore.completeness },
          { label: 'Uniqueness', value: qualityScore.uniqueness },
          { label: 'Validity', value: qualityScore.validity },
          { label: 'Consistency', value: qualityScore.consistency },
        ].map((metric) => (
          <div key={metric.label} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2.5">
            <div className="flex items-center justify-between text-[11.5px] mb-1.5">
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                {metric.label}
              </span>
              <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                {metric.value}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barTone(metric.value)}`}
                style={{ width: `${metric.value}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Issues List */}
      <div className="space-y-2 flex-1">
        {displayedIssues.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>No data quality issues detected! Your dataset looks clean and ready for analysis.</span>
          </div>
        ) : (
          displayedIssues.map((issue) => {
            const Icon =
              issue.severity === 'critical'
                ? AlertCircle
                : issue.severity === 'warning'
                  ? AlertTriangle
                  : Info;
            const styles =
              issue.severity === 'critical'
                ? 'border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
                : issue.severity === 'warning'
                  ? 'border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200'
                  : 'border-blue-200 dark:border-blue-900/70 bg-blue-50/60 dark:bg-blue-950/30 text-blue-800 dark:text-blue-200';

            return (
              <div key={issue.id} className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs ${styles}`}>
                <Icon className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{issue.title}</div>
                  <p className="mt-0.5 opacity-90">{issue.recommendation}</p>
                </div>
                <span className="shrink-0 rounded-full bg-white/70 dark:bg-slate-900/60 px-2 py-0.5 text-[10.5px] font-semibold tabular-nums">
                  {issue.affectedCount.toLocaleString()}
                </span>
              </div>
            );
          })
        )}
      </div>

      {/* Missing columns summary on compact view */}
      {compact && columnsWithMissing.length > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11.5px] text-slate-500 dark:text-slate-400">
          Missing values found in:{' '}
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {columnProfiles
              .filter((p) => p.emptyCount > 0)
              .slice(0, 4)
              .map((p) => `${p.name} (${p.emptyCount})`)
              .join(', ')}
            {columnsWithMissing.length > 4 ? ` +${columnsWithMissing.length - 4} more` : ''}
          </span>
        </div>
      )}

      {compact && onManageQuality && (
        <button
          type="button"
          onClick={onManageQuality}
          className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          Open Data Cleaning Tools
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
