import { Database, AlertTriangle, Info } from 'lucide-react';
import type { DataRow, Dataset, DatasetAnalysis, FilterState } from '../types';
import { DataTable } from '../components/DataTable';
import { FileUpload } from '../components/FileUpload';

interface DataExplorerProps {
  dataset: Dataset | null;
  analysis: DatasetAnalysis | null;
  filterState: FilterState;
  onFilterChange: (next: Partial<FilterState>) => void;
  onClearFilters: () => void;
  onExportFiltered: (rows: DataRow[]) => void;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  isProcessing: boolean;
  uploadError: string | null;
}

export function DataExplorer({
  dataset,
  analysis,
  filterState,
  onFilterChange,
  onClearFilters,
  onExportFiltered,
  onFileSelected,
  onLoadSample,
  isProcessing,
  uploadError,
}: DataExplorerProps) {
  if (!dataset || !analysis) {
    return (
      <div className="animate-fade-in space-y-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400">
            <Database className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
            No Dataset Loaded
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upload a CSV file or load the demonstration dataset to search, filter, and sort records.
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

  return (
    <div className="animate-fade-in space-y-5">
      {/* Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-xs text-slate-600 dark:text-slate-300 shadow-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
            <Database className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            {dataset.metadata.fileName}
          </span>
          <span>{dataset.rows.length.toLocaleString()} total records</span>
          <span>{dataset.headers.length} columns</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11.5px]">
          {analysis.invalidNumericCells > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
              <AlertTriangle className="h-3.5 w-3.5" />
              Amber cells indicate invalid numeric values
            </span>
          )}
          {analysis.whitespaceIssueCells > 0 && (
            <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-medium">
              <Info className="h-3.5 w-3.5" />
              Outlined cells have extra spaces
            </span>
          )}
        </div>
      </div>

      {/* Main Interactive Table */}
      <DataTable
        headers={dataset.headers}
        rows={dataset.rows}
        columnProfiles={analysis.columnProfiles}
        filterState={filterState}
        onFilterChange={onFilterChange}
        onClearFilters={onClearFilters}
        onExportFiltered={onExportFiltered}
        duplicateRowIndices={analysis.duplicateRowIndices}
      />
    </div>
  );
}
