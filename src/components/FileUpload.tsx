import { useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  Loader2,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import type { Dataset } from '../types';
import { formatFileSize, MAX_FILE_SIZE_BYTES } from '../utils/csvParser';

interface FileUploadProps {
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  isProcessing: boolean;
  error: string | null;
  currentDataset: Dataset | null;
  compact?: boolean;
}

export function FileUpload({
  onFileSelected,
  onLoadSample,
  isProcessing,
  error,
  currentDataset,
  compact = false,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        aria-label="Upload CSV file drop zone"
        className={`relative rounded-xl border-2 border-dashed transition-all duration-150 cursor-pointer ${
          isDragging
            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400 dark:hover:border-blue-500 hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
        } ${compact ? 'p-5' : 'px-6 py-10 sm:py-12'}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.tsv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          onChange={handleInputChange}
          className="hidden"
          aria-hidden="true"
        />

        <div className="flex flex-col items-center text-center">
          {isProcessing ? (
            <>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                Parsing &amp; analyzing your CSV...
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Detecting column types, quality issues, and summary statistics
              </p>
            </>
          ) : (
            <>
              <div
                className={`flex items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 ${
                  compact ? 'h-10 w-10' : 'h-14 w-14'
                }`}
              >
                <UploadCloud className={compact ? 'h-5 w-5' : 'h-7 w-7'} />
              </div>
              <p className={`mt-3 font-semibold text-slate-900 dark:text-white ${compact ? 'text-sm' : 'text-base'}`}>
                {currentDataset
                  ? 'Drop a CSV or Excel file to upload & save to your library'
                  : 'Drag and drop your CSV or Excel file here'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                or <span className="font-medium text-blue-600 dark:text-blue-400 underline underline-offset-2">browse from your computer</span> · Supports .csv, .xlsx, .xls up to {formatFileSize(MAX_FILE_SIZE_BYTES)} · Saved privately in your browser library
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    inputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 transition-colors"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Select CSV / Excel
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLoadSample();
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                >
                  <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  {currentDataset?.metadata.isSample ? 'Reload Sample Data' : 'Try Sample Dataset'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Validation / parse error */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 p-3.5 text-sm text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to process file</p>
            <p className="mt-0.5 text-xs opacity-90">{error}</p>
          </div>
        </div>
      )}

      {/* Active file metadata bar & parser warnings */}
      {currentDataset && !compact && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-medium text-slate-900 dark:text-white">
                {currentDataset.metadata.fileName}
              </span>
              {currentDataset.metadata.isSample && (
                <span className="rounded-full bg-blue-100 dark:bg-blue-900/60 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                  Demonstration Data
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-500 dark:text-slate-400">
              <span>Size: {formatFileSize(currentDataset.metadata.fileSize)}</span>
              <span>Delimiter: {currentDataset.metadata.delimiter === '\t' ? 'Tab' : `"${currentDataset.metadata.delimiter}"`}</span>
              <span>{currentDataset.rows.length.toLocaleString()} rows × {currentDataset.headers.length} columns</span>
            </div>
          </div>

          {currentDataset.metadata.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                CSV Parsing Notices
              </div>
              <ul className="mt-1.5 list-disc pl-5 space-y-0.5">
                {currentDataset.metadata.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
