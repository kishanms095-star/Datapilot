import type {
  CleaningLogEntry,
  DataRow,
  Dataset,
  FillMissingOptions,
} from '../types';
import { parseNumericValue } from './dataAnalyzer';

export interface CleaningResult {
  dataset: Dataset;
  affectedCount: number;
  logEntry: CleaningLogEntry;
}

function makeLogEntry(action: string, description: string, affectedCount: number): CleaningLogEntry {
  return {
    id: `clean_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    action,
    description,
    affectedCount,
  };
}

function cloneDatasetWithRows(dataset: Dataset, headers: string[], rows: DataRow[]): Dataset {
  return {
    metadata: {
      ...dataset.metadata,
      rowCount: rows.length,
      columnCount: headers.length,
    },
    headers: [...headers],
    rows,
  };
}

export function removeDuplicateRows(dataset: Dataset): CleaningResult {
  const seen = new Set<string>();
  const uniqueRows: DataRow[] = [];
  let removed = 0;

  for (const row of dataset.rows) {
    const values = dataset.headers.map((h) => row[h] ?? '');
    const isEmpty = values.every((v) => v.trim() === '');
    if (isEmpty) {
      uniqueRows.push({ ...row });
      continue;
    }
    const key = values.join('\u0001');
    if (seen.has(key)) {
      removed++;
    } else {
      seen.add(key);
      uniqueRows.push({ ...row });
    }
  }

  return {
    dataset: cloneDatasetWithRows(dataset, dataset.headers, uniqueRows),
    affectedCount: removed,
    logEntry: makeLogEntry(
      'Remove Duplicates',
      removed > 0
        ? `Removed ${removed.toLocaleString()} exact duplicate row(s).`
        : 'No duplicate rows were found.',
      removed
    ),
  };
}

export function removeEmptyRows(dataset: Dataset): CleaningResult {
  let removed = 0;
  const kept: DataRow[] = [];

  for (const row of dataset.rows) {
    const isEmpty = dataset.headers.every((h) => (row[h] ?? '').trim() === '');
    if (isEmpty) {
      removed++;
    } else {
      kept.push({ ...row });
    }
  }

  return {
    dataset: cloneDatasetWithRows(dataset, dataset.headers, kept),
    affectedCount: removed,
    logEntry: makeLogEntry(
      'Remove Empty Rows',
      removed > 0
        ? `Removed ${removed.toLocaleString()} completely empty row(s).`
        : 'No completely empty rows were found.',
      removed
    ),
  };
}

export function removeEmptyColumns(dataset: Dataset): CleaningResult {
  const emptyCols = dataset.headers.filter((col) =>
    dataset.rows.every((row) => (row[col] ?? '').trim() === '')
  );

  if (emptyCols.length === 0) {
    return {
      dataset: cloneDatasetWithRows(
        dataset,
        dataset.headers,
        dataset.rows.map((r) => ({ ...r }))
      ),
      affectedCount: 0,
      logEntry: makeLogEntry('Remove Empty Columns', 'No completely empty columns were found.', 0),
    };
  }

  const emptySet = new Set(emptyCols);
  const keptHeaders = dataset.headers.filter((h) => !emptySet.has(h));
  const nextRows = dataset.rows.map((row) => {
    const copy: DataRow = {};
    for (const h of keptHeaders) {
      copy[h] = row[h] ?? '';
    }
    return copy;
  });

  return {
    dataset: cloneDatasetWithRows(dataset, keptHeaders, nextRows),
    affectedCount: emptyCols.length,
    logEntry: makeLogEntry(
      'Remove Empty Columns',
      `Removed ${emptyCols.length} empty column(s): ${emptyCols.join(', ')}.`,
      emptyCols.length
    ),
  };
}

export function trimWhitespace(dataset: Dataset): CleaningResult {
  let affectedCells = 0;

  const nextRows = dataset.rows.map((row) => {
    const copy: DataRow = {};
    for (const h of dataset.headers) {
      const raw = row[h] ?? '';
      const trimmed = raw.trim().replace(/\s{2,}/g, ' ');
      if (trimmed !== raw) affectedCells++;
      copy[h] = trimmed;
    }
    return copy;
  });

  return {
    dataset: cloneDatasetWithRows(dataset, dataset.headers, nextRows),
    affectedCount: affectedCells,
    logEntry: makeLogEntry(
      'Trim Whitespace',
      affectedCells > 0
        ? `Trimmed and normalized spacing in ${affectedCells.toLocaleString()} cell(s).`
        : 'All cells already had clean spacing.',
      affectedCells
    ),
  };
}

function computeColumnFillValue(dataset: Dataset, options: FillMissingOptions): string {
  const { column, strategy, customValue = '' } = options;
  if (strategy === 'custom') return customValue;

  if (strategy === 'mode') {
    const counts = new Map<string, number>();
    for (const row of dataset.rows) {
      const v = (row[column] ?? '').trim();
      if (!v) continue;
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    let bestVal = '';
    let bestCount = 0;
    counts.forEach((c, v) => {
      if (c > bestCount) {
        bestCount = c;
        bestVal = v;
      }
    });
    return bestVal;
  }

  const nums: number[] = [];
  let currency: string | null = null;
  for (const row of dataset.rows) {
    const parsed = parseNumericValue(row[column] ?? '');
    if (parsed.value !== null) {
      nums.push(parsed.value);
      if (!currency && parsed.currency) currency = parsed.currency;
    }
  }

  if (nums.length === 0) return '';

  let result: number;
  if (strategy === 'mean') {
    result = nums.reduce((a, b) => a + b, 0) / nums.length;
  } else {
    const sorted = [...nums].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    result = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  }

  const formatted = Number.isInteger(result) ? String(result) : result.toFixed(2);
  return currency ? `${currency}${formatted}` : formatted;
}

export function fillMissingValues(dataset: Dataset, options: FillMissingOptions): CleaningResult {
  const replacement = computeColumnFillValue(dataset, options);
  let affectedCells = 0;

  if (replacement === '' && options.strategy !== 'custom') {
    return {
      dataset: cloneDatasetWithRows(
        dataset,
        dataset.headers,
        dataset.rows.map((r) => ({ ...r }))
      ),
      affectedCount: 0,
      logEntry: makeLogEntry(
        'Fill Missing Values',
        `Could not calculate a valid ${options.strategy} replacement for "${options.column}".`,
        0
      ),
    };
  }

  const nextRows = dataset.rows.map((row) => {
    const val = row[options.column] ?? '';
    if (val.trim() === '') {
      affectedCells++;
      return { ...row, [options.column]: replacement };
    }
    return { ...row };
  });

  return {
    dataset: cloneDatasetWithRows(dataset, dataset.headers, nextRows),
    affectedCount: affectedCells,
    logEntry: makeLogEntry(
      'Fill Missing Values',
      affectedCells > 0
        ? `Replaced ${affectedCells.toLocaleString()} missing cell(s) in "${options.column}" with "${replacement}" (${options.strategy}).`
        : `No missing cells found in "${options.column}".`,
      affectedCells
    ),
  };
}

export function standardizeColumnCasing(
  dataset: Dataset,
  column: string,
  mode: 'title' | 'upper' | 'lower'
): CleaningResult {
  let affectedCells = 0;

  const toTitleCase = (str: string) =>
    str
      .toLowerCase()
      .replace(/\b\w/g, (ch) => ch.toUpperCase());

  const nextRows = dataset.rows.map((row) => {
    const raw = row[column] ?? '';
    if (!raw.trim()) return { ...row };
    const next =
      mode === 'upper'
        ? raw.trim().toUpperCase()
        : mode === 'lower'
          ? raw.trim().toLowerCase()
          : toTitleCase(raw.trim());
    if (next !== raw) {
      affectedCells++;
      return { ...row, [column]: next };
    }
    return { ...row };
  });

  return {
    dataset: cloneDatasetWithRows(dataset, dataset.headers, nextRows),
    affectedCount: affectedCells,
    logEntry: makeLogEntry(
      'Standardize Casing',
      affectedCells > 0
        ? `Updated ${affectedCells.toLocaleString()} cell(s) in "${column}" to ${mode} case.`
        : `All values in "${column}" already matched ${mode} case.`,
      affectedCells
    ),
  };
}
