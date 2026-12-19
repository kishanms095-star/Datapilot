import type {
  CategoricalStats,
  CategoryDistributionItem,
  ColumnDataType,
  ColumnProfile,
  ColumnTypeOverrides,
  Dataset,
  DatasetAnalysis,
  DateStats,
  InsightItem,
  NumericStats,
  QualityIssue,
  QualityScoreBreakdown,
} from '../types';

const CURRENCY_REGEX = /^([₹$€£¥])\s*/;
const NUMERIC_CLEAN_REGEX = /^[+-]?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?([eE][+-]?\d+)?$/;
const PLAIN_NUMBER_REGEX = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

const DATE_PATTERNS: Array<{ name: string; regex: RegExp; parse: (m: RegExpMatchArray) => Date | null }> = [
  {
    name: 'YYYY-MM-DD',
    regex: /^(\d{4})-(\d{1,2})-(\d{1,2})$/,
    parse: (m) => buildSafeDate(Number(m[1]), Number(m[2]), Number(m[3])),
  },
  {
    name: 'YYYY/MM/DD',
    regex: /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/,
    parse: (m) => buildSafeDate(Number(m[1]), Number(m[2]), Number(m[3])),
  },
  {
    name: 'DD/MM/YYYY',
    regex: /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
    parse: (m) => {
      const a = Number(m[1]);
      const b = Number(m[2]);
      const y = Number(m[3]);
      if (a > 12 && b <= 12) return buildSafeDate(y, b, a);
      if (b > 12 && a <= 12) return buildSafeDate(y, a, b);
      return buildSafeDate(y, b, a);
    },
  },
  {
    name: 'DD-MM-YYYY',
    regex: /^(\d{1,2})-(\d{1,2})-(\d{4})$/,
    parse: (m) => {
      const a = Number(m[1]);
      const b = Number(m[2]);
      const y = Number(m[3]);
      if (a > 12 && b <= 12) return buildSafeDate(y, b, a);
      if (b > 12 && a <= 12) return buildSafeDate(y, a, b);
      return buildSafeDate(y, b, a);
    },
  },
  {
    name: 'ISO DateTime',
    regex: /^(\d{4})-(\d{1,2})-(\d{1,2})[T\s]\d{2}:\d{2}(:\d{2})?/,
    parse: (m) => buildSafeDate(Number(m[1]), Number(m[2]), Number(m[3])),
  },
  {
    name: 'MMM DD, YYYY',
    regex: /^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/,
    parse: (m) => {
      const d = new Date(`${m[1]} ${m[2]}, ${m[3]}`);
      return Number.isNaN(d.getTime()) ? null : d;
    },
  },
];

const BOOLEAN_VALUES = new Set(['true', 'false', 'yes', 'no', 'y', 'n']);

function buildSafeDate(year: number, month: number, day: number): Date | null {
  if (year < 1900 || year > 2150 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d;
}

export function parseNumericValue(raw: string): { value: number | null; currency: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null, currency: null };

  // Check leading currency symbol
  let currency: string | null = null;
  let working = trimmed;
  const currencyMatch = working.match(CURRENCY_REGEX);
  if (currencyMatch) {
    currency = currencyMatch[1];
    working = working.slice(currencyMatch[0].length).trim();
  }

  // Handle negative sign before currency like -$120
  let isNegative = false;
  if (working.startsWith('-')) {
    const afterNeg = working.slice(1).trim();
    const negCurrency = afterNeg.match(CURRENCY_REGEX);
    if (negCurrency) {
      currency = negCurrency[1];
      working = afterNeg.slice(negCurrency[0].length).trim();
      isNegative = true;
    }
  }

  // Strip trailing %? We don't want to silently divide, just keep clean numbers
  if (NUMERIC_CLEAN_REGEX.test(working) || PLAIN_NUMBER_REGEX.test(working)) {
    const num = Number(working.replace(/,/g, ''));
    if (Number.isFinite(num)) {
      return { value: isNegative ? -num : num, currency };
    }
  }
  return { value: null, currency: null };
}

export function parseDateValue(raw: string): { date: Date | null; format: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { date: null, format: null };

  for (const pattern of DATE_PATTERNS) {
    const match = trimmed.match(pattern.regex);
    if (match) {
      const date = pattern.parse(match);
      if (date) {
        return { date, format: pattern.name };
      }
    }
  }
  return { date: null, format: null };
}

function isLikelyIdentifierColumn(name: string, values: string[], uniqueCount: number): boolean {
  const lower = name.toLowerCase();
  const idKeywords = ['_id', 'id', 'order id', 'customer id', 'sku', 'zip', 'postal', 'phone', 'mobile', 'code', 'invoice'];
  const matchesName = idKeywords.some(
    (k) => lower === k || lower.endsWith(` ${k}`) || lower.endsWith(`_${k}`) || lower.startsWith(`${k}_`) || lower.includes('order_id')
  );
  if (matchesName && uniqueCount / Math.max(values.length, 1) > 0.6) {
    return true;
  }
  // Check leading zero strings like "00123"
  const leadingZeroCount = values.filter((v) => /^0\d{2,}$/.test(v.trim())).length;
  if (values.length > 0 && leadingZeroCount / values.length > 0.3) {
    return true;
  }
  return false;
}

function calculatePercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (idx - lower);
}

function computeNumericStats(rawValues: string[]): NumericStats {
  const nums: number[] = [];
  let invalidCount = 0;
  const currencyCounts = new Map<string, number>();

  for (const raw of rawValues) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const { value, currency } = parseNumericValue(trimmed);
    if (value !== null) {
      nums.push(value);
      if (currency) {
        currencyCounts.set(currency, (currencyCounts.get(currency) ?? 0) + 1);
      }
    } else {
      invalidCount++;
    }
  }

  let dominantCurrency: string | null = null;
  let maxCurrencyCount = 0;
  currencyCounts.forEach((count, sym) => {
    if (count > maxCurrencyCount) {
      maxCurrencyCount = count;
      dominantCurrency = sym;
    }
  });

  if (nums.length === 0) {
    return {
      count: 0,
      invalidCount,
      sum: 0,
      mean: 0,
      min: 0,
      max: 0,
      median: 0,
      stdDev: 0,
      q1: 0,
      q3: 0,
      outlierCount: 0,
      currencySymbol: dominantCurrency,
    };
  }

  const sorted = [...nums].sort((a, b) => a - b);
  const sum = nums.reduce((acc, v) => acc + v, 0);
  const mean = sum / nums.length;
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const median = calculatePercentile(sorted, 0.5);
  const q1 = calculatePercentile(sorted, 0.25);
  const q3 = calculatePercentile(sorted, 0.75);
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const outlierCount = iqr > 0 ? nums.filter((v) => v < lowerFence || v > upperFence).length : 0;

  const variance =
    nums.length > 1
      ? nums.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (nums.length - 1)
      : 0;
  const stdDev = Math.sqrt(variance);

  return {
    count: nums.length,
    invalidCount,
    sum,
    mean,
    min,
    max,
    median,
    stdDev,
    q1,
    q3,
    outlierCount,
    currencySymbol: dominantCurrency,
  };
}

function computeCategoricalStats(nonEmptyValues: string[]): CategoricalStats {
  const counts = new Map<string, number>();
  for (const val of nonEmptyValues) {
    const key = val.trim();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const total = nonEmptyValues.length || 1;
  const [topValue, topCount] = entries[0] ?? ['', 0];

  const distribution: CategoryDistributionItem[] = entries.slice(0, 12).map(([value, count]) => ({
    value,
    count,
    percentage: (count / total) * 100,
  }));

  return {
    uniqueCount: entries.length,
    topValue,
    topCount,
    topPercentage: (topCount / total) * 100,
    distribution,
  };
}

function computeDateStats(nonEmptyValues: string[]): DateStats {
  let validCount = 0;
  let invalidCount = 0;
  let minTime = Infinity;
  let maxTime = -Infinity;
  const formatCounts = new Map<string, number>();

  for (const val of nonEmptyValues) {
    const { date, format } = parseDateValue(val);
    if (date && format) {
      validCount++;
      const t = date.getTime();
      if (t < minTime) minTime = t;
      if (t > maxTime) maxTime = t;
      formatCounts.set(format, (formatCounts.get(format) ?? 0) + 1);
    } else {
      invalidCount++;
    }
  }

  const sortedFormats = Array.from(formatCounts.entries()).sort((a, b) => b[1] - a[1]);
  const dominantCount = sortedFormats[0]?.[1] ?? 0;
  const inconsistentFormatCount = sortedFormats.length > 1 ? validCount - dominantCount : 0;

  return {
    validCount,
    invalidCount,
    minDate: Number.isFinite(minTime) ? new Date(minTime).toISOString().slice(0, 10) : '',
    maxDate: Number.isFinite(maxTime) ? new Date(maxTime).toISOString().slice(0, 10) : '',
    formatsDetected: sortedFormats.map(([fmt]) => fmt),
    inconsistentFormatCount,
  };
}

function inferColumnType(name: string, nonEmptyValues: string[]): {
  type: ColumnDataType;
  isLikelyIdentifier: boolean;
} {
  if (nonEmptyValues.length === 0) {
    return { type: 'empty', isLikelyIdentifier: false };
  }

  const uniqueValues = new Set(nonEmptyValues.map((v) => v.trim()));
  const isLikelyIdentifier = isLikelyIdentifierColumn(name, nonEmptyValues, uniqueValues.size);

  // Sample up to 2000 values for speed on huge datasets
  const sample = nonEmptyValues.length > 2000 ? nonEmptyValues.slice(0, 2000) : nonEmptyValues;

  let boolCount = 0;
  let dateCount = 0;
  let numCount = 0;

  for (const raw of sample) {
    const t = raw.trim();
    const lower = t.toLowerCase();
    if (BOOLEAN_VALUES.has(lower)) boolCount++;
    if (parseDateValue(t).date !== null) dateCount++;
    if (parseNumericValue(t).value !== null) numCount++;
  }

  const n = sample.length;
  if (boolCount / n >= 0.9) {
    return { type: 'boolean', isLikelyIdentifier: false };
  }
  if (dateCount / n >= 0.75) {
    return { type: 'date', isLikelyIdentifier: false };
  }
  if (numCount / n >= 0.8 && !isLikelyIdentifier) {
    return { type: 'numeric', isLikelyIdentifier: false };
  }
  if (numCount / n >= 0.8 && isLikelyIdentifier) {
    // Still mark as text/identifier-aware or numeric?
    // Prompt: "Do not assume every numeric-looking value is a measurement. Preserve original data and allow users to inspect inferred types."
    return { type: 'categorical', isLikelyIdentifier: true };
  }

  const maxCatCardinality = Math.min(40, Math.max(12, Math.floor(nonEmptyValues.length * 0.55)));
  if (uniqueValues.size <= maxCatCardinality && !isLikelyIdentifier) {
    return { type: 'categorical', isLikelyIdentifier: false };
  }

  return { type: 'text', isLikelyIdentifier };
}

function detectCasingIssues(nonEmptyValues: string[]): string[][] {
  const lowerMap = new Map<string, Set<string>>();
  for (const raw of nonEmptyValues) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    // Skip purely numeric or date strings
    if (PLAIN_NUMBER_REGEX.test(trimmed)) continue;
    const key = trimmed.toLowerCase();
    if (!lowerMap.has(key)) lowerMap.set(key, new Set());
    lowerMap.get(key)!.add(trimmed);
  }

  const groups: string[][] = [];
  lowerMap.forEach((variants) => {
    if (variants.size > 1) {
      groups.push(Array.from(variants));
    }
  });
  return groups.slice(0, 10);
}

export function formatNumber(value: number, decimals = 2, currencySymbol?: string | null): string {
  if (!Number.isFinite(value)) return '—';
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: Number.isInteger(value) ? 0 : Math.min(decimals, 2),
    maximumFractionDigits: decimals,
  }).format(value);
  return currencySymbol ? `${currencySymbol}${formatted}` : formatted;
}

export function formatCompactNumber(value: number, currencySymbol?: string | null): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  let text: string;
  if (abs >= 1_000_000_000) text = `${(value / 1_000_000_000).toFixed(2)}B`;
  else if (abs >= 1_000_000) text = `${(value / 1_000_000).toFixed(2)}M`;
  else if (abs >= 10_000) text = `${(value / 1_000).toFixed(1)}K`;
  else text = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value);
  return currencySymbol ? `${currencySymbol}${text}` : text;
}

function generateQualityIssues(
  profiles: ColumnProfile[],
  totalRows: number,
  duplicateRowCount: number,
  emptyRowCount: number,
  emptyColumns: string[]
): QualityIssue[] {
  const issues: QualityIssue[] = [];

  if (duplicateRowCount > 0) {
    const pct = ((duplicateRowCount / Math.max(totalRows, 1)) * 100).toFixed(1);
    issues.push({
      id: 'issue_duplicates',
      severity: duplicateRowCount / Math.max(totalRows, 1) > 0.05 ? 'critical' : 'warning',
      category: 'duplicates',
      title: `${duplicateRowCount.toLocaleString()} duplicate row(s) detected`,
      description: `${pct}% of rows are exact duplicates of earlier records.`,
      recommendation: 'Review and remove duplicate rows in the Data Cleaning panel before computing totals or averages.',
      affectedCount: duplicateRowCount,
    });
  }

  if (emptyRowCount > 0) {
    issues.push({
      id: 'issue_empty_rows',
      severity: 'warning',
      category: 'empty',
      title: `${emptyRowCount.toLocaleString()} completely empty row(s)`,
      description: 'Blank rows inflate total record counts and skew missing-value percentages.',
      recommendation: 'Use "Remove Empty Rows" to clean blank lines from the dataset.',
      affectedCount: emptyRowCount,
    });
  }

  if (emptyColumns.length > 0) {
    issues.push({
      id: 'issue_empty_cols',
      severity: 'info',
      category: 'empty',
      title: `${emptyColumns.length} completely empty column(s)`,
      description: `Empty column(s): ${emptyColumns.join(', ')}.`,
      recommendation: 'Consider removing empty columns to keep the dataset compact and readable.',
      affectedCount: emptyColumns.length,
    });
  }

  for (const p of profiles) {
    if (p.inferredType === 'empty') continue;

    if (p.emptyCount > 0) {
      issues.push({
        id: `issue_missing_${p.name}`,
        severity: p.emptyPercentage >= 15 ? 'critical' : p.emptyPercentage >= 5 ? 'warning' : 'info',
        category: 'missing',
        column: p.name,
        title: `Missing values in "${p.name}"`,
        description: `Column "${p.name}" contains ${p.emptyCount.toLocaleString()} missing value(s) (${p.emptyPercentage.toFixed(1)}%).`,
        recommendation:
          p.displayType === 'numeric'
            ? `Fill missing values in "${p.name}" using mean/median or review source records before analysis.`
            : `Review or fill missing entries in "${p.name}" with a default label such as "Unknown".`,
        affectedCount: p.emptyCount,
      });
    }

    if (p.numericStats && p.numericStats.invalidCount > 0) {
      issues.push({
        id: `issue_invalid_num_${p.name}`,
        severity: 'warning',
        category: 'invalid',
        column: p.name,
        title: `Invalid numeric entries in "${p.name}"`,
        description: `${p.numericStats.invalidCount.toLocaleString()} non-numeric value(s) were found inside a numeric column and excluded from statistical calculations.`,
        recommendation: `Inspect "${p.name}" in Data Explorer by filtering or sorting to locate non-numeric text (e.g., "N/A", "TBD").`,
        affectedCount: p.numericStats.invalidCount,
      });
    }

    if (p.dateStats && p.dateStats.inconsistentFormatCount > 0) {
      issues.push({
        id: `issue_date_fmt_${p.name}`,
        severity: 'warning',
        category: 'consistency',
        column: p.name,
        title: `Inconsistent date formats in "${p.name}"`,
        description: `Detected multiple date formats (${p.dateStats.formatsDetected.join(', ')}) affecting ${p.dateStats.inconsistentFormatCount.toLocaleString()} record(s).`,
        recommendation: `Standardize "${p.name}" to ISO format (YYYY-MM-DD) in your source file for reliable sorting and time-series charting.`,
        affectedCount: p.dateStats.inconsistentFormatCount,
      });
    }

    if (p.whitespaceIssueCount > 0) {
      issues.push({
        id: `issue_ws_${p.name}`,
        severity: 'info',
        category: 'consistency',
        column: p.name,
        title: `Leading or trailing spaces in "${p.name}"`,
        description: `${p.whitespaceIssueCount.toLocaleString()} cell(s) have extra whitespace that can break grouping and filters.`,
        recommendation: 'Run "Trim Whitespace" to normalize spacing across the entire dataset.',
        affectedCount: p.whitespaceIssueCount,
      });
    }

    if (p.casingIssueGroups.length > 0) {
      const examples = p.casingIssueGroups
        .slice(0, 2)
        .map((g) => g.map((v) => `"${v}"`).join(' vs '))
        .join('; ');
      issues.push({
        id: `issue_case_${p.name}`,
        severity: 'info',
        category: 'consistency',
        column: p.name,
        title: `Inconsistent capitalization in "${p.name}"`,
        description: `Found values differing only by letter case (${examples}).`,
        recommendation: `Consider standardizing capitalization in "${p.name}" for cleaner category aggregation.`,
        affectedCount: p.casingIssueGroups.length,
      });
    }
  }

  return issues.sort((a, b) => {
    const rank = { critical: 0, warning: 1, info: 2 };
    if (rank[a.severity] !== rank[b.severity]) return rank[a.severity] - rank[b.severity];
    return b.affectedCount - a.affectedCount;
  });
}

function calculateQualityScore(
  totalCells: number,
  missingCells: number,
  totalRows: number,
  duplicateRowCount: number,
  invalidNumericCells: number,
  inconsistentDateCells: number,
  whitespaceIssueCells: number
): QualityScoreBreakdown {
  const safeCells = Math.max(totalCells, 1);
  const safeRows = Math.max(totalRows, 1);

  const completeness = Math.max(0, Math.min(100, 100 - (missingCells / safeCells) * 100 * 1.4));
  const uniqueness = Math.max(0, Math.min(100, 100 - (duplicateRowCount / safeRows) * 100 * 1.8));
  const validityPenalty = ((invalidNumericCells + inconsistentDateCells) / safeCells) * 100 * 6;
  const validity = Math.max(0, Math.min(100, 100 - validityPenalty));
  const consistencyPenalty = (whitespaceIssueCells / safeCells) * 100 * 3;
  const consistency = Math.max(0, Math.min(100, 100 - consistencyPenalty));

  const overall = Math.round(
    completeness * 0.4 + uniqueness * 0.25 + validity * 0.2 + consistency * 0.15
  );

  let status: QualityScoreBreakdown['status'] = 'Needs Attention';
  if (overall >= 90) status = 'Excellent';
  else if (overall >= 75) status = 'Good';
  else if (overall >= 55) status = 'Fair';

  return {
    overall,
    completeness: Math.round(completeness),
    uniqueness: Math.round(uniqueness),
    validity: Math.round(validity),
    consistency: Math.round(consistency),
    status,
  };
}

function generateInsights(
  profiles: ColumnProfile[],
  totalRows: number,
  missingCells: number,
  missingPercentage: number,
  columnsWithMissing: string[],
  duplicateRowCount: number,
  qualityScore: QualityScoreBreakdown,
  invalidNumericCells: number
): InsightItem[] {
  const insights: InsightItem[] = [];

  // Summary observation
  insights.push({
    id: 'ins_summary',
    kind: 'observation',
    category: 'summary',
    severity: qualityScore.overall >= 85 ? 'positive' : qualityScore.overall >= 65 ? 'neutral' : 'warning',
    title: `Dataset health score is ${qualityScore.overall}/100 (${qualityScore.status})`,
    detail: `Analyzed ${totalRows.toLocaleString()} records across ${profiles.length} columns. Missing cells account for ${missingPercentage.toFixed(1)}% of all values (${missingCells.toLocaleString()} cells).`,
  });

  // Top numeric columns statistical observations
  const numericProfiles = profiles.filter((p) => p.displayType === 'numeric' && p.numericStats && p.numericStats.count > 0);
  const prioritizedNumeric = [...numericProfiles].sort((a, b) => {
    const scoreA = /total|sales|revenue|amount|profit|price/i.test(a.name) ? 1 : 0;
    const scoreB = /total|sales|revenue|amount|profit|price/i.test(b.name) ? 1 : 0;
    return scoreB - scoreA;
  });

  for (const col of prioritizedNumeric.slice(0, 3)) {
    const s = col.numericStats!;
    insights.push({
      id: `ins_num_${col.name}`,
      kind: 'observation',
      category: 'numeric',
      column: col.name,
      severity: 'neutral',
      title: `The "${col.name}" column averages ${formatNumber(s.mean, 2, s.currencySymbol)}`,
      detail: `Range spans from ${formatNumber(s.min, 2, s.currencySymbol)} to ${formatNumber(s.max, 2, s.currencySymbol)} (median ${formatNumber(s.median, 2, s.currencySymbol)}, total ${formatNumber(s.sum, 2, s.currencySymbol)} across ${s.count.toLocaleString()} valid records).`,
    });

    if (s.outlierCount > 0) {
      insights.push({
        id: `ins_outlier_${col.name}`,
        kind: 'recommendation',
        category: 'anomaly',
        column: col.name,
        severity: 'warning',
        title: `${s.outlierCount} potential outlier(s) in "${col.name}"`,
        detail: `Using the IQR method (1.5×IQR fence), ${s.outlierCount} value(s) sit outside the typical spread. Review these records to confirm whether they represent genuine high/low events or entry errors.`,
      });
    }
  }

  // Top categorical observations
  const catProfiles = profiles.filter(
    (p) => p.displayType === 'categorical' && !p.isLikelyIdentifier && p.categoricalStats && p.categoricalStats.uniqueCount > 1
  );
  for (const col of catProfiles.slice(0, 2)) {
    const cs = col.categoricalStats!;
    insights.push({
      id: `ins_cat_${col.name}`,
      kind: 'observation',
      category: 'categorical',
      column: col.name,
      severity: 'neutral',
      title: `"${cs.topValue}" leads "${col.name}" at ${cs.topPercentage.toFixed(1)}%`,
      detail: `Across ${cs.uniqueCount.toLocaleString()} distinct values in "${col.name}", "${cs.topValue}" appears ${cs.topCount.toLocaleString()} times.`,
    });
  }

  // Missing values observation + recommendation
  if (columnsWithMissing.length > 0) {
    insights.push({
      id: 'ins_missing_obs',
      kind: 'observation',
      category: 'quality',
      severity: 'warning',
      title: `${columnsWithMissing.length} column(s) contain missing information`,
      detail: `Affected columns: ${columnsWithMissing.slice(0, 5).join(', ')}${columnsWithMissing.length > 5 ? ` and ${columnsWithMissing.length - 5} more` : ''}. Overall missing rate is ${missingPercentage.toFixed(1)}%.`,
    });
    insights.push({
      id: 'ins_missing_rec',
      kind: 'recommendation',
      category: 'quality',
      severity: 'warning',
      title: 'Handle missing values before reporting aggregates',
      detail: 'Use the Data Quality & Cleaning workspace to impute missing numeric cells (mean/median) or label missing categories as "Unknown" without modifying your original upload.',
    });
  }

  // Duplicates
  if (duplicateRowCount > 0) {
    insights.push({
      id: 'ins_dup_rec',
      kind: 'recommendation',
      category: 'quality',
      severity: 'warning',
      title: `Remove ${duplicateRowCount.toLocaleString()} duplicate record(s) to avoid double-counting`,
      detail: 'Exact duplicate rows inflate record counts and numeric sums. You can safely deduplicate your working copy in Data Quality.',
    });
  }

  // Invalid numeric cells
  if (invalidNumericCells > 0) {
    insights.push({
      id: 'ins_inv_rec',
      kind: 'recommendation',
      category: 'quality',
      severity: 'warning',
      title: `Verify ${invalidNumericCells.toLocaleString()} non-numeric value(s) in numeric columns`,
      detail: 'Values such as "TBD" or "N/A" were safely excluded from averages and sums. Inspect them in Data Explorer to confirm source accuracy.',
    });
  }

  // Date coverage observation
  const dateProfile = profiles.find((p) => p.displayType === 'date' && p.dateStats && p.dateStats.validCount > 0);
  if (dateProfile?.dateStats) {
    const ds = dateProfile.dateStats;
    insights.push({
      id: `ins_date_${dateProfile.name}`,
      kind: 'observation',
      category: 'trend',
      column: dateProfile.name,
      severity: 'neutral',
      title: `"${dateProfile.name}" spans ${ds.minDate} to ${ds.maxDate}`,
      detail: `${ds.validCount.toLocaleString()} valid date entries detected${ds.formatsDetected.length > 1 ? ` across ${ds.formatsDetected.length} different date formats (${ds.formatsDetected.join(', ')})` : ` using consistent format (${ds.formatsDetected[0]})`}.`,
    });
  }

  return insights;
}

export function analyzeDataset(
  dataset: Dataset,
  typeOverrides: ColumnTypeOverrides = {}
): DatasetAnalysis {
  const { headers, rows } = dataset;
  const totalRows = rows.length;
  const totalColumns = headers.length;
  const totalCells = totalRows * totalColumns;

  // Duplicate rows & completely empty rows
  const seenRowKeys = new Set<string>();
  const duplicateRowIndices: number[] = [];
  const emptyRowIndices: number[] = [];

  for (let i = 0; i < totalRows; i++) {
    const row = rows[i];
    const values = headers.map((h) => row[h] ?? '');
    const isEmpty = values.every((v) => v.trim() === '');
    if (isEmpty) {
      emptyRowIndices.push(i);
      continue;
    }
    const key = values.join('\u0001');
    if (seenRowKeys.has(key)) {
      duplicateRowIndices.push(i);
    } else {
      seenRowKeys.add(key);
    }
  }

  // Column profiles
  let missingCells = 0;
  let whitespaceIssueCells = 0;
  let invalidNumericCells = 0;
  let inconsistentDateCells = 0;

  const emptyColumns: string[] = [];
  const numericColumns: string[] = [];
  const categoricalColumns: string[] = [];
  const dateColumns: string[] = [];
  const textColumns: string[] = [];
  const booleanColumns: string[] = [];
  const columnsWithMissing: string[] = [];

  const columnProfiles: ColumnProfile[] = headers.map((name, index) => {
    const rawValues: string[] = new Array(totalRows);
    const nonEmptyValues: string[] = [];
    const uniqueSet = new Set<string>();
    let emptyCount = 0;
    let wsCount = 0;

    for (let i = 0; i < totalRows; i++) {
      const val = rows[i][name] ?? '';
      rawValues[i] = val;
      const trimmed = val.trim();
      if (trimmed === '') {
        emptyCount++;
        if (val.length > 0) wsCount++;
      } else {
        nonEmptyValues.push(val);
        uniqueSet.add(trimmed);
        if (val !== trimmed) wsCount++;
      }
    }

    missingCells += emptyCount;
    whitespaceIssueCells += wsCount;
    if (emptyCount > 0) columnsWithMissing.push(name);

    const { type: inferredType, isLikelyIdentifier } = inferColumnType(name, nonEmptyValues);
    const displayType: ColumnDataType = typeOverrides[name] ?? inferredType;

    if (displayType === 'empty') emptyColumns.push(name);
    else if (displayType === 'numeric') numericColumns.push(name);
    else if (displayType === 'categorical') categoricalColumns.push(name);
    else if (displayType === 'date') dateColumns.push(name);
    else if (displayType === 'boolean') booleanColumns.push(name);
    else textColumns.push(name);

    let numericStats: NumericStats | undefined;
    let categoricalStats: CategoricalStats | undefined;
    let dateStats: DateStats | undefined;

    if (displayType === 'numeric') {
      numericStats = computeNumericStats(rawValues);
      invalidNumericCells += numericStats.invalidCount;
    } else if (displayType === 'categorical' || displayType === 'boolean') {
      categoricalStats = computeCategoricalStats(nonEmptyValues);
    } else if (displayType === 'date') {
      dateStats = computeDateStats(nonEmptyValues);
      inconsistentDateCells += dateStats.inconsistentFormatCount;
    } else if (displayType === 'text' && nonEmptyValues.length > 0) {
      categoricalStats = computeCategoricalStats(nonEmptyValues);
    }

    const casingIssueGroups =
      displayType === 'categorical' || displayType === 'text'
        ? detectCasingIssues(nonEmptyValues)
        : [];

    const sampleValues = Array.from(uniqueSet).slice(0, 5);

    return {
      name,
      index,
      inferredType,
      displayType,
      isLikelyIdentifier,
      totalRows,
      nonEmptyCount: nonEmptyValues.length,
      emptyCount,
      emptyPercentage: totalRows > 0 ? (emptyCount / totalRows) * 100 : 0,
      uniqueCount: uniqueSet.size,
      whitespaceIssueCount: wsCount,
      casingIssueGroups,
      sampleValues,
      numericStats,
      categoricalStats,
      dateStats,
    };
  });

  const missingPercentage = totalCells > 0 ? (missingCells / totalCells) * 100 : 0;

  const qualityScore = calculateQualityScore(
    totalCells,
    missingCells,
    totalRows,
    duplicateRowIndices.length,
    invalidNumericCells,
    inconsistentDateCells,
    whitespaceIssueCells
  );

  const issues = generateQualityIssues(
    columnProfiles,
    totalRows,
    duplicateRowIndices.length,
    emptyRowIndices.length,
    emptyColumns
  );

  const insights = generateInsights(
    columnProfiles,
    totalRows,
    missingCells,
    missingPercentage,
    columnsWithMissing,
    duplicateRowIndices.length,
    qualityScore,
    invalidNumericCells
  );

  return {
    totalRows,
    totalColumns,
    totalCells,
    missingCells,
    missingPercentage,
    duplicateRowCount: duplicateRowIndices.length,
    duplicateRowIndices,
    emptyRowCount: emptyRowIndices.length,
    emptyRowIndices,
    emptyColumns,
    numericColumns,
    categoricalColumns,
    dateColumns,
    textColumns,
    booleanColumns,
    columnsWithMissing,
    whitespaceIssueCells,
    invalidNumericCells,
    inconsistentDateCells,
    columnProfiles,
    qualityScore,
    issues,
    insights,
    analyzedAt: new Date().toISOString(),
  };
}
