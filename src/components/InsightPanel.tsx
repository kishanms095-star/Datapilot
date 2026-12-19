import { Lightbulb, TrendingUp, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { InsightItem } from '../types';

interface InsightPanelProps {
  insights: InsightItem[];
  compact?: boolean;
}

export function InsightPanel({ insights, compact = false }: InsightPanelProps) {
  const observations = insights.filter((i) => i.kind === 'observation');
  const recommendations = insights.filter((i) => i.kind === 'recommendation');
  const visible = compact ? insights.slice(0, 6) : insights;

  const getIcon = (item: InsightItem) => {
    if (item.category === 'trend') return TrendingUp;
    if (item.severity === 'warning') return AlertTriangle;
    if (item.severity === 'positive') return CheckCircle2;
    return Info;
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
            <Lightbulb className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Intelligent Insights
            </h3>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
              Rule-based statistical observations &amp; recommendations from your actual data
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-medium">
          <span className="rounded-full bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 text-blue-700 dark:text-blue-300">
            {observations.length} Observations
          </span>
          <span className="rounded-full bg-amber-50 dark:bg-amber-950/60 px-2.5 py-0.5 text-amber-700 dark:text-amber-300">
            {recommendations.length} Recommendations
          </span>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
          No insights could be derived from the current dataset.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((item) => {
            const Icon = getIcon(item);
            const isRec = item.kind === 'recommendation';
            return (
              <div
                key={item.id}
                className={`rounded-lg border p-3.5 transition-colors ${
                  isRec
                    ? 'border-amber-200/80 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 mt-0.5 ${
                      isRec
                        ? 'text-amber-600 dark:text-amber-400'
                        : item.severity === 'positive'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-blue-600 dark:text-blue-400'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          isRec
                            ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300'
                            : 'bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-300'
                        }`}
                      >
                        {isRec ? 'Recommendation' : 'Observation'}
                      </span>
                      {item.column && (
                        <span className="truncate text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                          {item.column}
                        </span>
                      )}
                    </div>
                    <h4 className="text-[13px] font-semibold text-slate-900 dark:text-white leading-snug">
                      {item.title}
                    </h4>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
