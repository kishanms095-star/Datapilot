import type {
  CleaningLogEntry,
  DataRow,
  Dataset,
  DatasetAnalysis,
} from '../types';
import { formatNumber } from './dataAnalyzer';
import { formatFileSize } from './csvParser';

/**
 * Escapes a single CSV field according to RFC 4180.
 */
function escapeCsvField(value: string): string {
  const str = value ?? '';
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function rowsToCsv(headers: string[], rows: DataRow[]): string {
  const headerLine = headers.map(escapeCsvField).join(',');
  const dataLines = rows.map((row) =>
    headers.map((h) => escapeCsvField(row[h] ?? '')).join(',')
  );
  return [headerLine, ...dataLines].join('\r\n');
}

function triggerDownload(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function baseName(fileName: string): string {
  return fileName.replace(/\.(csv|tsv)$/i, '').replace(/[^\w\-]+/g, '_');
}

export function downloadCsv(
  headers: string[],
  rows: DataRow[],
  fileName: string
): void {
  // Include UTF-8 BOM for proper Excel rendering of Unicode symbols (₹, accented names)
  const csv = '\uFEFF' + rowsToCsv(headers, rows);
  triggerDownload(csv, fileName, 'text/csv;charset=utf-8;');
}

export function downloadDatasetCsv(dataset: Dataset, suffix: 'original' | 'cleaned'): void {
  const name = `${baseName(dataset.metadata.fileName)}_${suffix}.csv`;
  downloadCsv(dataset.headers, dataset.rows, name);
}

export function downloadFilteredCsv(
  headers: string[],
  filteredRows: DataRow[],
  originalFileName: string
): void {
  const name = `${baseName(originalFileName)}_filtered.csv`;
  downloadCsv(headers, filteredRows, name);
}

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function generateSummaryReportHtml(
  dataset: Dataset,
  analysis: DatasetAnalysis,
  cleaningLog: CleaningLogEntry[]
): string {
  const generatedOn = new Date().toLocaleString();
  const numericProfiles = analysis.columnProfiles.filter(
    (p) => p.displayType === 'numeric' && p.numericStats && p.numericStats.count > 0
  );

  const columnRows = analysis.columnProfiles
    .map(
      (p) => `
      <tr>
        <td><strong>${escapeHtml(p.name)}</strong></td>
        <td><span class="badge">${escapeHtml(p.displayType)}</span></td>
        <td class="num">${p.nonEmptyCount.toLocaleString()}</td>
        <td class="num">${p.emptyCount.toLocaleString()} (${p.emptyPercentage.toFixed(1)}%)</td>
        <td class="num">${p.uniqueCount.toLocaleString()}</td>
      </tr>`
    )
    .join('');

  const numericRows = numericProfiles
    .map((p) => {
      const s = p.numericStats!;
      return `
      <tr>
        <td><strong>${escapeHtml(p.name)}</strong></td>
        <td class="num">${formatNumber(s.sum, 2, s.currencySymbol)}</td>
        <td class="num">${formatNumber(s.mean, 2, s.currencySymbol)}</td>
        <td class="num">${formatNumber(s.median, 2, s.currencySymbol)}</td>
        <td class="num">${formatNumber(s.min, 2, s.currencySymbol)}</td>
        <td class="num">${formatNumber(s.max, 2, s.currencySymbol)}</td>
        <td class="num">${formatNumber(s.stdDev, 2, s.currencySymbol)}</td>
      </tr>`;
    })
    .join('');

  const insightItems = analysis.insights
    .map(
      (ins) => `
      <div class="insight ${ins.kind}">
        <div class="insight-tag">${ins.kind === 'observation' ? 'Observation' : 'Recommendation'}</div>
        <h4>${escapeHtml(ins.title)}</h4>
        <p>${escapeHtml(ins.detail)}</p>
      </div>`
    )
    .join('');

  const issueRows = analysis.issues
    .slice(0, 15)
    .map(
      (issue) => `
      <tr>
        <td><span class="sev ${issue.severity}">${escapeHtml(issue.severity)}</span></td>
        <td><strong>${escapeHtml(issue.title)}</strong><div class="muted">${escapeHtml(issue.recommendation)}</div></td>
        <td class="num">${issue.affectedCount.toLocaleString()}</td>
      </tr>`
    )
    .join('');

  const cleaningRows = cleaningLog
    .map(
      (entry) => `
      <tr>
        <td>${escapeHtml(new Date(entry.timestamp).toLocaleTimeString())}</td>
        <td><strong>${escapeHtml(entry.action)}</strong></td>
        <td>${escapeHtml(entry.description)}</td>
        <td class="num">${entry.affectedCount.toLocaleString()}</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>DataPilot Report — ${escapeHtml(dataset.metadata.fileName)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #f8fafc;
      margin: 0;
      padding: 32px;
      line-height: 1.5;
    }
    .page {
      max-width: 960px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 40px;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 20px;
      margin-bottom: 28px;
    }
    .brand { font-size: 22px; font-weight: 700; color: #0f172a; }
    .brand span { color: #2563eb; }
    .subtitle { color: #64748b; font-size: 13px; margin-top: 4px; }
    .meta { text-align: right; font-size: 12px; color: #475569; }
    .sample-banner {
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      color: #1e40af;
      padding: 10px 14px;
      border-radius: 8px;
      font-size: 13px;
      margin-bottom: 24px;
    }
    h2 { font-size: 16px; margin: 28px 0 12px; color: #0f172a; border-left: 3px solid #2563eb; padding-left: 10px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 20px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; background: #f8fafc; }
    .kpi-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; font-weight: 600; }
    .kpi-value { font-size: 24px; font-weight: 700; color: #0f172a; margin-top: 4px; }
    .kpi-sub { font-size: 11px; color: #64748b; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 8px; }
    th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 600; color: #334155; font-size: 11.5px; text-transform: uppercase; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; background: #eff6ff; color: #1d4ed8; font-size: 11px; font-weight: 600; text-transform: capitalize; }
    .sev { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; text-transform: capitalize; }
    .sev.critical { background: #fef2f2; color: #b91c1c; }
    .sev.warning { background: #fffbeb; color: #b45309; }
    .sev.info { background: #eff6ff; color: #1d4ed8; }
    .muted { color: #64748b; font-size: 11.5px; margin-top: 2px; }
    .insight { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; margin-bottom: 10px; }
    .insight.recommendation { border-left: 3px solid #f59e0b; background: #fffbeb40; }
    .insight.observation { border-left: 3px solid #2563eb; background: #eff6ff40; }
    .insight-tag { font-size: 10px; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; color: #475569; }
    .insight h4 { margin: 4px 0; font-size: 13.5px; }
    .insight p { margin: 0; font-size: 12.5px; color: #475569; }
    footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .page { border: none; padding: 0; max-width: 100%; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="page">
    <header>
      <div>
        <div class="brand">Data<span>Pilot</span> Analytics Report</div>
        <div class="subtitle">Turn Raw Data Into Smart Decisions.</div>
      </div>
      <div class="meta">
        <div><strong>File:</strong> ${escapeHtml(dataset.metadata.fileName)}</div>
        <div><strong>Size:</strong> ${escapeHtml(formatFileSize(dataset.metadata.fileSize))}</div>
        <div><strong>Generated:</strong> ${escapeHtml(generatedOn)}</div>
      </div>
    </header>

    ${dataset.metadata.isSample ? '<div class="sample-banner"><strong>Note:</strong> This report was generated from the built-in demonstration sample dataset.</div>' : ''}

    <h2>Executive Summary</h2>
    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-label">Total Records</div><div class="kpi-value">${analysis.totalRows.toLocaleString()}</div></div>
      <div class="kpi"><div class="kpi-label">Total Columns</div><div class="kpi-value">${analysis.totalColumns.toLocaleString()}</div><div class="kpi-sub">${analysis.numericColumns.length} numeric</div></div>
      <div class="kpi"><div class="kpi-label">Quality Score</div><div class="kpi-value">${analysis.qualityScore.overall}/100</div><div class="kpi-sub">${analysis.qualityScore.status}</div></div>
      <div class="kpi"><div class="kpi-label">Missing Cells</div><div class="kpi-value">${analysis.missingCells.toLocaleString()}</div><div class="kpi-sub">${analysis.missingPercentage.toFixed(1)}% of all cells</div></div>
      <div class="kpi"><div class="kpi-label">Duplicate Rows</div><div class="kpi-value">${analysis.duplicateRowCount.toLocaleString()}</div></div>
      <div class="kpi"><div class="kpi-label">Data Issues</div><div class="kpi-value">${analysis.issues.length}</div></div>
    </div>

    <h2>Key Observations &amp; Recommendations</h2>
    ${insightItems || '<p class="muted">No automated insights generated.</p>'}

    <h2>Column Schema Overview</h2>
    <table>
      <thead>
        <tr>
          <th>Column</th><th>Type</th><th class="num">Non-Empty</th><th class="num">Missing</th><th class="num">Unique</th>
        </tr>
      </thead>
      <tbody>${columnRows}</tbody>
    </table>

    ${numericProfiles.length > 0 ? `
    <h2>Numeric Statistics</h2>
    <table>
      <thead>
        <tr>
          <th>Column</th><th class="num">Sum</th><th class="num">Average</th><th class="num">Median</th><th class="num">Min</th><th class="num">Max</th><th class="num">Std Dev</th>
        </tr>
      </thead>
      <tbody>${numericRows}</tbody>
    </table>` : ''}

    ${analysis.issues.length > 0 ? `
    <h2>Data Quality Issues</h2>
    <table>
      <thead>
        <tr>
          <th>Severity</th><th>Issue &amp; Recommendation</th><th class="num">Affected</th>
        </tr>
      </thead>
      <tbody>${issueRows}</tbody>
    </table>` : ''}

    ${cleaningLog.length > 0 ? `
    <h2>Data Cleaning Audit Log</h2>
    <table>
      <thead>
        <tr>
          <th>Time</th><th>Operation</th><th>Details</th><th class="num">Affected</th>
        </tr>
      </thead>
      <tbody>${cleaningRows}</tbody>
    </table>` : ''}

    <footer>
      <span>Generated locally in browser by DataPilot (no data uploaded to any server).</span>
      <span>Rule-based statistical summary</span>
    </footer>
  </div>
</body>
</html>`;
}

export function downloadSummaryReportHtml(
  dataset: Dataset,
  analysis: DatasetAnalysis,
  cleaningLog: CleaningLogEntry[]
): void {
  const html = generateSummaryReportHtml(dataset, analysis, cleaningLog);
  const name = `${baseName(dataset.metadata.fileName)}_summary_report.html`;
  triggerDownload(html, name, 'text/html;charset=utf-8;');
}

export function openPrintableReport(
  dataset: Dataset,
  analysis: DatasetAnalysis,
  cleaningLog: CleaningLogEntry[]
): boolean {
  const html = generateSummaryReportHtml(dataset, analysis, cleaningLog);
  const win = window.open('', '_blank', 'width=1024,height=768');
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  setTimeout(() => {
    win.print();
  }, 300);
  return true;
}
