import { useMemo, useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { BarChart3, Info } from 'lucide-react';
import type { Dataset, DatasetAnalysis } from '../types';
import {
  formatCompactNumber,
  parseDateValue,
  parseNumericValue,
} from '../utils/dataAnalyzer';

const CHART_COLORS = [
  '#2563eb',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#6366f1',
  '#ec4899',
  '#14b8a6',
  '#8b5cf6',
];

type ChartMode = 'bar' | 'line' | 'area' | 'pie' | 'distribution';

interface ChartsProps {
  dataset: Dataset;
  analysis: DatasetAnalysis;
  theme: 'light' | 'dark';
  defaultMode?: ChartMode;
  compact?: boolean;
  title?: string;
}

function truncateLabel(val: string, max = 16): string {
  return val.length > max ? `${val.slice(0, max - 1)}…` : val;
}

function ChartEmptyState({ message }: { message: string }) {
  return (
    <div className="flex h-[280px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 p-6 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400">
        <Info className="h-5 w-5" />
      </div>
      <p className="mt-3 max-w-sm text-sm font-medium text-slate-700 dark:text-slate-300">
        Chart not available for current selection
      </p>
      <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
        {message}
      </p>
    </div>
  );
}

export function Charts({
  dataset,
  analysis,
  theme,
  defaultMode = 'bar',
  compact = false,
  title,
}: ChartsProps) {
  const numericCols = analysis.numericColumns;
  const categoricalCols = useMemo(
    () =>
      analysis.columnProfiles
        .filter((p) => (p.displayType === 'categorical' || p.displayType === 'boolean') && !p.isLikelyIdentifier)
        .map((p) => p.name),
    [analysis.columnProfiles]
  );
  const dateCols = analysis.dateColumns;

  // Smart default column picking
  const preferredNumeric = useMemo(() => {
    return (
      numericCols.find((c) => /total|sales|revenue|amount|profit/i.test(c)) ??
      numericCols[0] ??
      ''
    );
  }, [numericCols]);

  const preferredCategory = useMemo(() => {
    return (
      categoricalCols.find((c) => /category|region|department|product|status/i.test(c)) ??
      categoricalCols[0] ??
      ''
    );
  }, [categoricalCols]);

  const preferredDate = dateCols[0] ?? '';

  const [mode, setMode] = useState<ChartMode>(defaultMode);
  const [groupCol, setGroupCol] = useState<string>(
    defaultMode === 'line' || defaultMode === 'area'
      ? preferredDate || preferredCategory
      : preferredCategory || preferredDate
  );
  const [valueCol, setValueCol] = useState<string>(preferredNumeric);
  const [aggregation, setAggregation] = useState<'sum' | 'avg' | 'count'>('sum');

  useEffect(() => {
    if (!valueCol && preferredNumeric) setValueCol(preferredNumeric);
    if (!groupCol) {
      setGroupCol(preferredCategory || preferredDate);
    } else if (!dataset.headers.includes(groupCol)) {
      setGroupCol(preferredCategory || preferredDate);
    }
    if (valueCol && !dataset.headers.includes(valueCol)) {
      setValueCol(preferredNumeric);
    }
  }, [dataset.headers, preferredNumeric, preferredCategory, preferredDate, groupCol, valueCol]);

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#1e293b' : '#e2e8f0';
  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    borderRadius: '10px',
    fontSize: '12px',
    color: isDark ? '#f1f5f9' : '#0f172a',
    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
  };

  const currencySymbol = useMemo(() => {
    const p = analysis.columnProfiles.find((col) => col.name === valueCol);
    return p?.numericStats?.currencySymbol ?? null;
  }, [analysis.columnProfiles, valueCol]);

  // Aggregated data for Bar / Line / Area / Pie
  const aggregatedData = useMemo(() => {
    if (!groupCol) return [];
    const isDateCol = dateCols.includes(groupCol);

    const bucketMap = new Map<string, { label: string; sum: number; count: number; sortKey: number | string }>();

    for (const row of dataset.rows) {
      const rawGroup = (row[groupCol] ?? '').trim();
      if (!rawGroup) continue;

      let key = rawGroup;
      let sortKey: number | string = rawGroup;

      if (isDateCol) {
        const { date } = parseDateValue(rawGroup);
        if (!date) continue;
        // Group by YYYY-MM if dataset spans many unique dates for clean trend charts
        const iso = date.toISOString().slice(0, 10);
        key = iso.slice(0, 7); // YYYY-MM
        sortKey = date.getUTCFullYear() * 100 + (date.getUTCMonth() + 1);
      } else {
        // Normalize slight case differences for visual grouping
        key = rawGroup;
      }

      if (!bucketMap.has(key)) {
        bucketMap.set(key, { label: key, sum: 0, count: 0, sortKey });
      }

      const bucket = bucketMap.get(key)!;
      if (aggregation === 'count' || !valueCol) {
        bucket.count += 1;
        bucket.sum += 1;
      } else {
        const num = parseNumericValue(row[valueCol] ?? '').value;
        if (num !== null) {
          bucket.sum += num;
          bucket.count += 1;
        }
      }
    }

    const entries = Array.from(bucketMap.values()).map((b) => ({
      name: b.label,
      value:
        aggregation === 'avg' && b.count > 0
          ? Number((b.sum / b.count).toFixed(2))
          : Number(b.sum.toFixed(2)),
      count: b.count,
      sortKey: b.sortKey,
    }));

    if (isDateCol) {
      entries.sort((a, b) => Number(a.sortKey) - Number(b.sortKey));
      // Limit to 60 points for smooth rendering
      if (entries.length > 60) {
        const step = Math.ceil(entries.length / 60);
        return entries.filter((_, i) => i % step === 0);
      }
      return entries;
    }

    entries.sort((a, b) => b.value - a.value);
    const maxItems = mode === 'pie' ? 8 : 12;
    if (entries.length > maxItems) {
      const top = entries.slice(0, maxItems - 1);
      const otherVal = entries.slice(maxItems - 1).reduce((s, e) => s + e.value, 0);
      const otherCount = entries.slice(maxItems - 1).reduce((s, e) => s + e.count, 0);
      return [...top, { name: 'Other', value: Number(otherVal.toFixed(2)), count: otherCount, sortKey: 'zzz' }];
    }
    return entries;
  }, [dataset.rows, groupCol, valueCol, aggregation, dateCols, mode]);

  // Histogram data for Distribution mode
  const distributionData = useMemo(() => {
    if (!valueCol) return [];
    const values: number[] = [];
    for (const row of dataset.rows) {
      const v = parseNumericValue(row[valueCol] ?? '').value;
      if (v !== null) values.push(v);
    }
    if (values.length < 2) return [];

    const min = Math.min(...values);
    const max = Math.max(...values);
    if (min === max) {
      return [{ range: formatCompactNumber(min, currencySymbol), count: values.length }];
    }

    const binCount = Math.min(10, Math.max(5, Math.ceil(Math.sqrt(values.length))));
    const binWidth = (max - min) / binCount;
    const bins = Array.from({ length: binCount }, (_, i) => {
      const start = min + i * binWidth;
      const end = i === binCount - 1 ? max : start + binWidth;
      return {
        range: `${formatCompactNumber(start, currencySymbol)}–${formatCompactNumber(end, currencySymbol)}`,
        count: 0,
      };
    });

    for (const v of values) {
      const idx = Math.min(binCount - 1, Math.floor((v - min) / binWidth));
      bins[idx].count += 1;
    }
    return bins;
  }, [dataset.rows, valueCol, currencySymbol]);

  const xOptions = mode === 'line' || mode === 'area' ? [...dateCols, ...categoricalCols] : [...categoricalCols, ...dateCols];
  const metricLabel =
    aggregation === 'count'
      ? 'Record Count'
      : aggregation === 'avg'
        ? `Average ${valueCol}`
        : `Total ${valueCol}`;

  const renderChart = () => {
    if (mode === 'distribution') {
      if (numericCols.length === 0 || !valueCol) {
        return <ChartEmptyState message="Upload a dataset containing at least one numeric column to plot a value distribution histogram." />;
      }
      if (distributionData.length === 0) {
        return <ChartEmptyState message={`Column "${valueCol}" does not have enough valid numeric entries for a distribution chart.`} />;
      }
      return (
        <ResponsiveContainer width="100%" height={compact ? 270 : 330}>
          <BarChart data={distributionData} margin={{ top: 10, right: 20, left: 6, bottom: 24 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey="range"
              tick={{ fill: axisColor, fontSize: 11 }}
              axisLine={{ stroke: gridColor }}
              tickLine={false}
              angle={-20}
              textAnchor="end"
              height={50}
            />
            <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [v.toLocaleString(), 'Records']} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="count" name={`${valueCol} Frequency`} fill="#2563eb" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      );
    }

    if (xOptions.length === 0 || !groupCol) {
      return <ChartEmptyState message="No suitable categorical or date columns were detected to group this chart." />;
    }

    if (aggregation !== 'count' && numericCols.length === 0) {
      return <ChartEmptyState message="No numeric columns detected. Switch aggregation to Record Count to visualize category frequencies." />;
    }

    if (aggregatedData.length === 0) {
      return <ChartEmptyState message="No valid records remain for the selected column combination." />;
    }

    if (mode === 'bar') {
      return (
        <ResponsiveContainer width="100%" height={compact ? 270 : 330}>
          <BarChart data={aggregatedData} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey="name"
              tickFormatter={(v) => truncateLabel(String(v), 14)}
              tick={{ fill: axisColor, fontSize: 11 }}
              axisLine={{ stroke: gridColor }}
              tickLine={false}
              interval={0}
              angle={aggregatedData.length > 6 ? -20 : 0}
              textAnchor={aggregatedData.length > 6 ? 'end' : 'middle'}
              height={aggregatedData.length > 6 ? 50 : 30}
            />
            <YAxis
              tickFormatter={(v) => formatCompactNumber(Number(v), aggregation === 'count' ? null : currencySymbol)}
              tick={{ fill: axisColor, fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={62}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(v: number) => [
                formatCompactNumber(v, aggregation === 'count' ? null : currencySymbol),
                metricLabel,
              ]}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="value" name={metricLabel} fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={56} />
          </BarChart>
        </ResponsiveContainer>
      );
    }

    if (mode === 'line') {
      return (
        <ResponsiveContainer width="100%" height={compact ? 270 : 330}>
          <LineChart data={aggregatedData} margin={{ top: 10, right: 20, left: 10, bottom: 16 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey="name"
              tickFormatter={(v) => truncateLabel(String(v), 12)}
              tick={{ fill: axisColor, fontSize: 11 }}
              axisLine={{ stroke: gridColor }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => formatCompactNumber(Number(v), aggregation === 'count' ? null : currencySymbol)}
              tick={{ fill: axisColor, fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={62}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(v: number) => [
                formatCompactNumber(v, aggregation === 'count' ? null : currencySymbol),
                metricLabel,
              ]}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line
              type="monotone"
              dataKey="value"
              name={metricLabel}
              stroke="#2563eb"
              strokeWidth={2.5}
              dot={{ r: 4, fill: '#2563eb', strokeWidth: 2, stroke: isDark ? '#0f172a' : '#fff' }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      );
    }

    if (mode === 'area') {
      return (
        <ResponsiveContainer width="100%" height={compact ? 270 : 330}>
          <AreaChart data={aggregatedData} margin={{ top: 10, right: 20, left: 10, bottom: 16 }}>
            <defs>
              <linearGradient id="dpAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey="name"
              tickFormatter={(v) => truncateLabel(String(v), 12)}
              tick={{ fill: axisColor, fontSize: 11 }}
              axisLine={{ stroke: gridColor }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => formatCompactNumber(Number(v), aggregation === 'count' ? null : currencySymbol)}
              tick={{ fill: axisColor, fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={62}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(v: number) => [
                formatCompactNumber(v, aggregation === 'count' ? null : currencySymbol),
                metricLabel,
              ]}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Area
              type="monotone"
              dataKey="value"
              name={metricLabel}
              stroke="#2563eb"
              strokeWidth={2.5}
              fill="url(#dpAreaGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      );
    }

    // Pie Chart
    return (
      <ResponsiveContainer width="100%" height={compact ? 270 : 330}>
        <PieChart>
          <Pie
            data={aggregatedData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={compact ? 52 : 66}
            outerRadius={compact ? 92 : 115}
            paddingAngle={2}
          >
            {aggregatedData.map((_, idx) => (
              <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(v: number) => [
              formatCompactNumber(v, aggregation === 'count' ? null : currencySymbol),
              metricLabel,
            ]}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    );
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {title ?? 'Interactive Chart Explorer'}
            </h3>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
              {mode === 'distribution'
                ? `Numeric distribution of ${valueCol || 'column'}`
                : `${metricLabel} by ${groupCol || 'column'}`}
            </p>
          </div>
        </div>

        {/* Chart type selector */}
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
          {(
            [
              { id: 'bar', label: 'Bar' },
              { id: 'line', label: 'Line' },
              { id: 'area', label: 'Area' },
              { id: 'pie', label: 'Pie' },
              { id: 'distribution', label: 'Dist.' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === tab.id
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2.5 mb-4">
        {mode !== 'distribution' && xOptions.length > 0 && (
          <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>{mode === 'line' || mode === 'area' ? 'Axis:' : 'Group by:'}</span>
            <select
              value={groupCol}
              onChange={(e) => setGroupCol(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              {xOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        )}

        {(mode === 'distribution' || aggregation !== 'count') && numericCols.length > 0 && (
          <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>Value:</span>
            <select
              value={valueCol}
              onChange={(e) => setValueCol(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              {numericCols.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        )}

        {mode !== 'distribution' && (
          <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>Metric:</span>
            <select
              value={aggregation}
              onChange={(e) => setAggregation(e.target.value as 'sum' | 'avg' | 'count')}
              className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              <option value="sum" disabled={numericCols.length === 0}>Sum</option>
              <option value="avg" disabled={numericCols.length === 0}>Average</option>
              <option value="count">Count</option>
            </select>
          </label>
        )}
      </div>

      {renderChart()}
    </div>
  );
}
