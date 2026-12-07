import { Download, FileDown, FileSpreadsheet, FileText, RotateCcw, Upload } from 'lucide-react';
import { DatasetMetadata, FilterState } from '../types/hr';

interface FilterToolbarProps {
  filters: FilterState;
  departments: string[];
  jobLevels: string[];
  locations: string[];
  filteredCount: number;
  totalCount: number;
  metadata: DatasetMetadata;
  onFilterChange: (next: FilterState) => void;
  onResetFilters: () => void;
  onOpenUpload: () => void;
  onResetDemo: () => void;
  onExportCsv: () => void;
  onExportExcel: () => void;
  onDownloadStory: () => void;
  onDownloadPdf: () => void;
}

export function FilterToolbar({
  filters,
  departments,
  jobLevels,
  locations,
  filteredCount,
  totalCount,
  metadata,
  onFilterChange,
  onResetFilters,
  onOpenUpload,
  onResetDemo,
  onExportCsv,
  onExportExcel,
  onDownloadStory,
  onDownloadPdf,
}: FilterToolbarProps) {
  const hasActiveFilter =
    filters.department !== 'All' || filters.jobLevel !== 'All' || filters.location !== 'All';

  return (
    <section
      aria-label="Workforce filters and data actions"
      className="glass-panel p-4 sm:p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-end lg:gap-4">
          <div className="min-w-[170px]">
            <label
              htmlFor="filter-department"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Department
            </label>
            <select
              id="filter-department"
              value={filters.department}
              onChange={(e) => onFilterChange({ ...filters, department: e.target.value })}
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950/80 dark:text-slate-100 dark:focus:border-cyan-400"
            >
              <option value="All">All Departments ({departments.length})</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[160px]">
            <label
              htmlFor="filter-job-level"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Job Level
            </label>
            <select
              id="filter-job-level"
              value={filters.jobLevel}
              onChange={(e) => onFilterChange({ ...filters, jobLevel: e.target.value })}
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950/80 dark:text-slate-100 dark:focus:border-cyan-400"
            >
              <option value="All">All Levels ({jobLevels.length})</option>
              {jobLevels.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[160px]">
            <label
              htmlFor="filter-location"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Location
            </label>
            <select
              id="filter-location"
              value={filters.location}
              onChange={(e) => onFilterChange({ ...filters, location: e.target.value })}
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950/80 dark:text-slate-100 dark:focus:border-cyan-400"
            >
              <option value="All">All Locations ({locations.length})</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Filters
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-blue-700 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Upload Excel / CSV
          </button>

          {!metadata.isDemo && (
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Use Demo Data
            </button>
          )}

          <button
            type="button"
            onClick={onExportCsv}
            disabled={filteredCount === 0}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={onExportExcel}
            disabled={filteredCount === 0}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            Export Excel
          </button>

          <button
            type="button"
            onClick={onDownloadStory}
            disabled={filteredCount === 0}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-800 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Download Story
          </button>

          <button
            type="button"
            onClick={onDownloadPdf}
            disabled={filteredCount === 0}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            PDF Report
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
        <span
          className={
            metadata.isDemo
              ? 'font-medium text-amber-700 dark:text-amber-400'
              : 'font-medium text-blue-700 dark:text-cyan-400'
          }
        >
          {metadata.isDemo ? 'Illustrative Demo Data' : 'Uploaded Dataset Active'}
        </span>
        <span aria-hidden="true">·</span>
        <span className="truncate max-w-md text-slate-700 dark:text-slate-200">
          {metadata.sourceName}
        </span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">
          Showing {filteredCount.toLocaleString('en-IN')} of {totalCount.toLocaleString('en-IN')} records
        </span>
      </div>
    </section>
  );
}
