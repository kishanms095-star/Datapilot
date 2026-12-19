import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type { DataRow, Dataset, FileKind } from '../types';

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_ROW_COUNT = 250_000;
export const LARGE_DATASET_WARNING_ROWS = 50_000;

export interface ParseCsvResult {
  dataset: Dataset;
  warnings: string[];
}

const CSV_EXTENSIONS = ['.csv', '.tsv'];
const EXCEL_EXTENSIONS = ['.xlsx', '.xls'];
const ALLOWED_EXTENSIONS = [...CSV_EXTENSIONS, ...EXCEL_EXTENSIONS];
const ALLOWED_MIME_TYPES = [
  'text/csv',
  'text/plain',
  'text/tab-separated-values',
  'application/csv',
  'application/vnd.ms-excel',
  'application/x-csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream',
];

export function detectFileKind(fileName: string): FileKind {
  const lower = fileName.toLowerCase();
  if (EXCEL_EXTENSIONS.some((ext) => lower.endsWith(ext))) return 'excel';
  return 'csv';
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function generateDatasetId(): string {
  return `ds_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function validateCsvFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasValidExtension = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasValidMime = !file.type || ALLOWED_MIME_TYPES.includes(file.type.toLowerCase());

  if (!hasValidExtension) {
    return `Unsupported file format ("${file.name}"). Please upload a .csv, .xlsx, or .xls file.`;
  }

  if (!hasValidMime && file.type) {
    return `Invalid file MIME type (${file.type}). Only CSV and Excel (.xlsx / .xls) files are supported.`;
  }

  if (file.size === 0) {
    return 'The selected file is empty (0 bytes). Please choose a file with data.';
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File size (${formatFileSize(file.size)}) exceeds the supported browser processing limit of ${formatFileSize(MAX_FILE_SIZE_BYTES)}.`;
  }

  return null;
}

/**
 * Checks if the first row looks like actual data rather than column headers.
 * Used to detect CSV files that are missing headers.
 */
function looksLikeHeaderlessRow(row: string[]): boolean {
  if (row.length === 0) return false;
  const nonEmpty = row.map((v) => v.trim()).filter((v) => v !== '');
  if (nonEmpty.length === 0) return true;

  // If all values are empty or purely blank
  const numericOrDateCount = nonEmpty.filter((v) => {
    const cleaned = v.replace(/[$,€£₹%\s]/g, '');
    if (/^-?\d+(\.\d+)?$/.test(cleaned)) return true;
    if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(v)) return true;
    if (/^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(v)) return true;
    return false;
  }).length;

  // If >= 60% of cells in row 0 are numbers/dates, treat as likely missing headers
  return numericOrDateCount / nonEmpty.length >= 0.6;
}

function makeUniqueHeaders(rawHeaders: string[]): {
  headers: string[];
  hadMissingHeaders: boolean;
  renamedCount: number;
} {
  const seen = new Map<string, number>();
  let hadMissingHeaders = false;
  let renamedCount = 0;

  const headers = rawHeaders.map((raw, idx) => {
    const cleaned = (raw ?? '').replace(/\uFEFF/g, '').trim();
    let base = cleaned;
    if (!base) {
      hadMissingHeaders = true;
      base = `Column_${idx + 1}`;
    }

    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    if (count > 0) {
      renamedCount++;
      return `${base}_${count + 1}`;
    }
    return base;
  });

  return { headers, hadMissingHeaders, renamedCount };
}

export function parseCsvString(
  rawText: string,
  meta: {
    fileName: string;
    fileSize: number;
    isSample?: boolean;
  }
): ParseCsvResult {
  const warnings: string[] = [];
  const text = stripBom(rawText);

  if (!text.trim()) {
    throw new Error('The CSV file contains no readable data.');
  }

  const parsed = Papa.parse<string[]>(text, {
    header: false,
    skipEmptyLines: false,
    dynamicTyping: false,
    delimitersToGuess: [',', ';', '\t', '|'],
  });

  if (parsed.errors && parsed.errors.length > 0) {
    const criticalErrors = parsed.errors.filter(
      (err) => err.type === 'Quotes' || err.type === 'FieldMismatch'
    );
    if (criticalErrors.length > 0) {
      const sample = criticalErrors
        .slice(0, 3)
        .map((e) => `Row ${(e.row ?? 0) + 1}: ${e.message}`)
        .join('; ');
      warnings.push(
        `Detected ${criticalErrors.length} CSV formatting notice(s). ${sample}${criticalErrors.length > 3 ? '…' : ''}`
      );
    }
  }

  const rawRows = parsed.data;
  if (!rawRows || rawRows.length === 0) {
    throw new Error('No rows could be parsed from this CSV file.');
  }

  // Drop trailing single empty newline row generated by standard CSV trailing newline
  while (
    rawRows.length > 0 &&
    rawRows[rawRows.length - 1].length === 1 &&
    rawRows[rawRows.length - 1][0] === ''
  ) {
    rawRows.pop();
  }

  if (rawRows.length === 0) {
    throw new Error('The CSV file contains only blank lines.');
  }

  // Determine max column width across first 500 rows + full scan for inconsistent rows
  const maxCols = rawRows.reduce((max, r) => Math.max(max, r.length), 0);
  if (maxCols === 0) {
    throw new Error('The CSV file has no columns.');
  }

  const firstRow = rawRows[0];
  let headers: string[];
  let dataStartIndex = 1;
  let hadMissingHeaders = false;

  if (looksLikeHeaderlessRow(firstRow)) {
    hadMissingHeaders = true;
    headers = Array.from({ length: maxCols }, (_, i) => `Column_${i + 1}`);
    dataStartIndex = 0;
    warnings.push(
      'Header row appeared missing or contained mostly numeric/date values. Generic column names (Column_1, Column_2, …) were generated automatically.'
    );
  } else {
    const paddedFirst = Array.from({ length: maxCols }, (_, i) => firstRow[i] ?? '');
    const headerInfo = makeUniqueHeaders(paddedFirst);
    headers = headerInfo.headers;
    hadMissingHeaders = headerInfo.hadMissingHeaders;

    if (headerInfo.hadMissingHeaders) {
      warnings.push(
        'One or more column headers were blank and automatically named (e.g., Column_1).'
      );
    }
    if (headerInfo.renamedCount > 0) {
      warnings.push(
        `${headerInfo.renamedCount} duplicate column header(s) were renamed with numeric suffixes to prevent overwriting data.`
      );
    }
  }

  const dataRowsRaw = rawRows.slice(dataStartIndex);
  if (dataRowsRaw.length === 0) {
    throw new Error('The CSV file contains headers but no data rows.');
  }

  if (dataRowsRaw.length > MAX_ROW_COUNT) {
    throw new Error(
      `This dataset has ${dataRowsRaw.length.toLocaleString()} rows, which exceeds the browser processing limit of ${MAX_ROW_COUNT.toLocaleString()} rows.`
    );
  }

  if (dataRowsRaw.length > LARGE_DATASET_WARNING_ROWS) {
    warnings.push(
      `Large dataset detected (${dataRowsRaw.length.toLocaleString()} rows). Table pagination and chart sampling are enabled for smooth performance.`
    );
  }

  let inconsistentRowCount = 0;
  const rows: DataRow[] = dataRowsRaw.map((rawRow) => {
    if (rawRow.length !== headers.length) {
      inconsistentRowCount++;
    }
    const obj: DataRow = {};
    for (let i = 0; i < headers.length; i++) {
      // Preserve exact raw string (no silent trim) so whitespace cleaning is accurate
      obj[headers[i]] = rawRow[i] ?? '';
    }
    return obj;
  });

  if (inconsistentRowCount > 0) {
    warnings.push(
      `${inconsistentRowCount.toLocaleString()} row(s) had inconsistent column counts and were normalized with empty cells.`
    );
  }

  const dataset: Dataset = {
    metadata: {
      id: generateDatasetId(),
      fileName: meta.fileName,
      fileKind: 'csv',
      fileSize: meta.fileSize,
      uploadedAt: new Date().toISOString(),
      isSample: Boolean(meta.isSample),
      delimiter: parsed.meta.delimiter || ',',
      rowCount: rows.length,
      columnCount: headers.length,
      warnings,
      hadMissingHeaders,
      inconsistentRowCount,
    },
    headers,
    rows,
  };

  return { dataset, warnings };
}

export async function parseExcelFile(file: File): Promise<ParseCsvResult> {
  const warnings: string[] = [];
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('This Excel workbook contains no readable worksheets.');
  }

  const sheetName = workbook.SheetNames[0];
  if (workbook.SheetNames.length > 1) {
    warnings.push(
      `Workbook contains ${workbook.SheetNames.length} sheets. Loaded the first sheet ("${sheetName}").`
    );
  }

  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
    blankrows: true,
  });

  if (!rawRows || rawRows.length === 0) {
    throw new Error(`Worksheet "${sheetName}" is empty.`);
  }

  const stringRows: string[][] = rawRows.map((r) =>
    Array.isArray(r) ? r.map((cell) => (cell === null || cell === undefined ? '' : String(cell))) : []
  );

  // Drop trailing completely empty rows exported by Excel formatting ranges
  while (stringRows.length > 0 && stringRows[stringRows.length - 1].every((c) => c.trim() === '')) {
    stringRows.pop();
  }

  if (stringRows.length === 0) {
    throw new Error(`Worksheet "${sheetName}" contains only blank rows.`);
  }

  const maxCols = stringRows.reduce((m, r) => Math.max(m, r.length), 0);
  if (maxCols === 0) {
    throw new Error(`Worksheet "${sheetName}" has no columns.`);
  }

  const firstRow = Array.from({ length: maxCols }, (_, i) => stringRows[0][i] ?? '');
  let headers: string[];
  let dataStartIndex = 1;
  let hadMissingHeaders = false;

  if (looksLikeHeaderlessRow(firstRow)) {
    hadMissingHeaders = true;
    headers = Array.from({ length: maxCols }, (_, i) => `Column_${i + 1}`);
    dataStartIndex = 0;
    warnings.push(
      'Header row appeared missing or numeric. Generic column names (Column_1, Column_2, …) were generated automatically.'
    );
  } else {
    const headerInfo = makeUniqueHeaders(firstRow);
    headers = headerInfo.headers;
    hadMissingHeaders = headerInfo.hadMissingHeaders;
    if (headerInfo.hadMissingHeaders) {
      warnings.push('One or more blank Excel headers were automatically named (e.g., Column_1).');
    }
    if (headerInfo.renamedCount > 0) {
      warnings.push(`${headerInfo.renamedCount} duplicate Excel header(s) were renamed with suffixes.`);
    }
  }

  const dataRowsRaw = stringRows.slice(dataStartIndex);
  if (dataRowsRaw.length === 0) {
    throw new Error(`Worksheet "${sheetName}" contains headers but no data rows.`);
  }

  if (dataRowsRaw.length > MAX_ROW_COUNT) {
    throw new Error(
      `This worksheet has ${dataRowsRaw.length.toLocaleString()} rows, exceeding the limit of ${MAX_ROW_COUNT.toLocaleString()} rows.`
    );
  }

  let inconsistentRowCount = 0;
  const rows: DataRow[] = dataRowsRaw.map((rawRow) => {
    if (rawRow.length !== headers.length) inconsistentRowCount++;
    const obj: DataRow = {};
    for (let i = 0; i < headers.length; i++) {
      obj[headers[i]] = rawRow[i] ?? '';
    }
    return obj;
  });

  const dataset: Dataset = {
    metadata: {
      id: generateDatasetId(),
      fileName: file.name,
      fileKind: 'excel',
      sheetName,
      fileSize: file.size,
      uploadedAt: new Date().toISOString(),
      isSample: false,
      delimiter: 'Excel',
      rowCount: rows.length,
      columnCount: headers.length,
      warnings,
      hadMissingHeaders,
      inconsistentRowCount,
    },
    headers,
    rows,
  };

  return { dataset, warnings };
}

export async function parseCsvFile(file: File): Promise<ParseCsvResult> {
  const validationError = validateCsvFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  if (detectFileKind(file.name) === 'excel') {
    return parseExcelFile(file);
  }

  const rawText = await file.text();
  return parseCsvString(rawText, {
    fileName: file.name,
    fileSize: file.size,
    isSample: false,
  });
}
