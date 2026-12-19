import { useMemo } from 'react';
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Filter,
  X,
  Download,
} from 'lucide-react';
import type { ColumnProfile, DataRow, FilterState } from '../types';
import { parseNumericValue } from '../utils/dataAnalyzer';

interface DataTableProps {
  headers: string[];
  rows: DataRow[];
  columnProfiles: ColumnProfile[];
  filterState: FilterState;
  onFilterChange: (next: Partial<FilterState>) => void;
  onClearFilters: () => void;
  onExportFiltered: (filteredRows: DataRow[]) => void;
  duplicateRowIndices?: number[];
  compact?: boolean;
}

export function applyFiltersAndSort(
  rows: DataRow[],
  headers: string[],
  columnProfiles: ColumnProfile[],
  filterState: FilterState
): DataRow[] {
  const query = filterState.searchQuery.trim().toLowerCase();
  const activeColFilters = Object.entries(filterState.columnFilters).filter(
    ([, v]) => v.trim() !== ''
  );

  let result = rows;

  if (query || activeColFilters.length > 0) {
    result = rows.filter((row) => {
      if (query) {
        const matchesSearch = headers.some((h) =>
          (row[h] ?? '').toLowerCase().includes(query)
        );
        if (!matchesSearch) return false;
      }

      for (const [col, val] of activeColFilters) {
        const cell = row[col] ?? '';
        if (val === '__EMPTY__') {
          if (cell.trim() !== '') return false;
        } else if (val === '__NON_EMPTY__') {
          if (cell.trim() === '') return false;
        } else {
          if (!cell.toLowerCase().includes(val.trim().toLowerCase())) return false;
        }
      }

      return true;
    });
  }

  if (filterState.sortColumn) {
    const col = filterState.sortColumn;
    const profile = columnProfiles.find((p) => p.name === col);
    const isNumeric = profile?.displayType === 'numeric';
    const dir = filterState.sortDirection === 'asc' ? 1 : -1;

    result = [...result].sort((a, b) => {
      const av = (a[col] ?? '').trim();
      const bv = (b[col] ?? '').trim();
      if (!av && !bv) return 0;
      if (!av) return 1;
      if (!bv) return -1;

      if (isNumeric) {
        const an = parseNumericValue(av).value;
        const bn = parseNumericValue(bv).value;
        if (an !== null && bn !== null) return (an - bn) * dir;
        if (an !== null) return -1 * dir;
        if (bn !== null) return 1 * dir;
      }
      return av.localeCompare(bv, undefined, { numeric: true, sensitivity: 'base' }) * dir;
    });
  }

  return result;
}

export function DataTable({
  headers,
  rows,
  columnProfiles,
  filterState,
  onFilterChange,
  onClearFilters,
  onExportFiltered,
  compact = false,
}: DataTableProps) {
  const filteredRows = useMemo(
    () => applyFiltersAndSort(rows, headers, columnProfiles, filterState),
    [rows, headers, columnProfiles, filterState]
  );

  const totalFiltered = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / filterState.rowsPerPage));
  const safePage = Math.min(Math.max(1, filterState.page), totalPages);
  const startIndex = (safePage - 1) * filterState.rowsPerPage;
  const endIndex = Math.min(startIndex + filterState.rowsPerPage, totalFiltered);
  const visibleRows = filteredRows.slice(startIndex, endIndex);

  const activeFilterCount =
    (filterState.searchQuery.trim() ? 1 : 0) +
    Object.values(filterState.columnFilters).filter((v) => v.trim() !== '').length;

  const filterableColumns = useMemo(
    () =>
      columnProfiles
        .filter((p) => p.displayType !== 'empty')
        .slice(0, 6),
    [columnProfiles]
  );

  const handleSort = (col: string) => {
    if (filterState.sortColumn === col) {
      if (filterState.sortDirection === 'asc') {
        onFilterChange({ sortDirection: 'desc', page: 1 });
      } else {
        onFilterChange({ sortColumn: null, sortDirection: 'asc', page: 1 });
      }
    } else {
      onFilterChange({ sortColumn: col, sortDirection: 'asc', page: 1 });
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={filterState.searchQuery}
              onChange={(e) => onFilterChange({ searchQuery: e.target.value, page: 1 })}
              placeholder="Search across all columns..."
              aria-label="Search table records"
              className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              Showing <strong className="text-slate-900 dark:text-white">{totalFiltered.toLocaleString()}</strong> of{' '}
              {rows.length.toLocaleString()} records
            </span>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={onClearFilters}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                Clear Filters ({activeFilterCount})
              </button>
            )}

            <button
              type="button"
              onClick={() => onExportFiltered(filteredRows)}
              disabled={totalFiltered === 0}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 px-3 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Export Filtered CSV
            </button>
          </div>
        </div>

        {/* Column Filters */}
        {!compact && filterableColumns.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
              <Filter className="h-3 w-3" />
              Filters
            </span>
            {filterableColumns.map((col) => {
              const current = filterState.columnFilters[col.name] ?? '';
              const hasDropdown =
                (col.displayType === 'categorical' || col.displayType === 'boolean') &&
                col.categoricalStats &&
                col.categoricalStats.uniqueCount <= 25;

              if (hasDropdown) {
                return (
                  <select
                    key={col.name}
                    aria-label={`Filter by ${col.name}`}
                    value={current}
                    onChange={(e) =>
                      onFilterChange({
                        columnFilters: {
                          ...filterState.columnFilters,
                          [col.name]: e.target.value,
                        },
                        page: 1,
                      })
                    }
                    className={`h-8 rounded-lg border px-2.5 text-xs transition-colors focus:border-blue-500 focus:outline-none ${
                      current
                        ? 'border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200 font-medium'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <option value="">{col.name}: All</option>
                    <option value="__EMPTY__">(Missing / Empty)</option>
                    {col.categoricalStats!.distribution.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.value} ({item.count})
                      </option>
                    ))}
                  </select>
                );
              }

              return (
                <input
                  key={col.name}
                  type="text"
                  value={current}
                  onChange={(e) =>
                    onFilterChange({
                      columnFilters: {
                        ...filterState.columnFilters,
                        [col.name]: e.target.value,
                      },
                      page: 1,
                    })
                  }
                  placeholder={`Filter ${col.name}...`}
                  aria-label={`Filter ${col.name}`}
                  className={`h-8 w-36 rounded-lg border px-2.5 text-xs transition-colors focus:border-blue-500 focus:outline-none ${
                    current
                      ? 'border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 placeholder:text-slate-400'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="table-scroll-container overflow-x-auto max-h-[560px]">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700">
              <th className="w-12 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50 dark:bg-slate-800">
                #
              </th>
              {headers.map((header) => {
                const profile = columnProfiles.find((p) => p.name === header);
                const isSorted = filterState.sortColumn === header;
                return (
                  <th
                    key={header}
                    className="whitespace-nowrap px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort(header)}
                      className="group inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                    >
                      <span>{header}</span>
                      {profile && (
                        <span className="rounded bg-slate-200/70 dark:bg-slate-700 px-1 py-0 text-[9px] font-medium normal-case text-slate-500 dark:text-slate-300">
                          {profile.displayType === 'numeric'
                            ? 'num'
                            : profile.displayType === 'categorical'
                              ? 'cat'
                              : profile.displayType.slice(0, 4)}
                        </span>
                      )}
                      {isSorted ? (
                        filterState.sortDirection === 'asc' ? (
                          <ArrowUp className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600 group-hover:text-slate-500" />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={headers.length + 1}
                  className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                >
                  No records match your current search or filter criteria.
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={onClearFilters}
                      className="ml-2 font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Reset filters
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              visibleRows.map((row, rowIdx) => (
                <tr
                  key={startIndex + rowIdx}
                  className="hover:bg-blue-50/40 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="px-3 py-2 text-xs text-slate-400 tabular-nums border-r border-slate-100 dark:border-slate-800/60">
                    {startIndex + rowIdx + 1}
                  </td>
                  {headers.map((header) => {
                    const raw = row[header] ?? '';
                    const isEmpty = raw.trim() === '';
                    const hasEdgeWhitespace = !isEmpty && raw !== raw.trim();
                    const profile = columnProfiles.find((p) => p.name === header);
                    const isNum = profile?.displayType === 'numeric';
                    const isInvalidNum =
                      isNum && !isEmpty && parseNumericValue(raw).value === null;

                    return (
                      <td
                        key={header}
                        className={`max-w-[240px] truncate px-3.5 py-2 text-[13px] ${
                          isNum ? 'tabular-nums text-right' : 'text-left'
                        } ${
                          isInvalidNum
                            ? 'bg-amber-50/80 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 font-medium'
                            : isEmpty
                              ? 'text-slate-300 dark:text-slate-600 italic'
                              : 'text-slate-700 dark:text-slate-200'
                        }`}
                        title={
                          isInvalidNum
                            ? `Invalid numeric value: "${raw}"`
                            : hasEdgeWhitespace
                              ? `Contains extra spaces: "${raw}"`
                              : raw
                        }
                      >
                        {isEmpty ? (
                          '—'
                        ) : hasEdgeWhitespace ? (
                          <span className="rounded bg-blue-50 dark:bg-blue-950/60 px-1 ring-1 ring-blue-200 dark:ring-blue-800">
                            {raw}
                          </span>
                        ) : (
                          raw
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span>Rows per page:</span>
          <select
            aria-label="Rows per page"
            value={filterState.rowsPerPage}
            onChange={(e) =>
              onFilterChange({ rowsPerPage: Number(e.target.value), page: 1 })
            }
            className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
          >
            {[10, 25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
          <span className="ml-2 tabular-nums">
            {totalFiltered > 0
              ? `${(startIndex + 1).toLocaleString()}–${endIndex.toLocaleString()} of ${totalFiltered.toLocaleString()}`
              : '0 results'}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onFilterChange({ page: 1 })}
            disabled={safePage <= 1}
            aria-label="First page"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronsLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onFilterChange({ page: safePage - 1 })}
            disabled={safePage <= 1}
            aria-label="Previous page"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-3 font-medium text-slate-700 dark:text-slate-200 tabular-nums">
            Page {safePage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => onFilterChange({ page: safePage + 1 })}
            disabled={safePage >= totalPages}
            aria-label="Next page"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onFilterChange({ page: totalPages })}
            disabled={safePage >= totalPages}
            aria-label="Last page"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronsRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
