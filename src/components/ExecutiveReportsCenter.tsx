import { Download, FileDown, FileSpreadsheet, FileText } from 'lucide-react';
import { AnalyticsSnapshot, DatasetMetadata, FilterState } from '../types/hr';

interface ExecutiveReportsCenterProps {
  snapshot: AnalyticsSnapshot;
  metadata: DatasetMetadata;
  filters: FilterState;
  filteredCount: number;
  onDownloadPdf: () => void;
  onDownloadStory: () => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onDownloadTemplate: () => void;
}

export function ExecutiveReportsCenter({
  snapshot,
  metadata,
  filters,
  filteredCount,
  onDownloadPdf,
  onDownloadStory,
  onExportExcel,
  onExportCsv,
  onDownloadTemplate,
}: ExecutiveReportsCenterProps) {
  const reportDate = new Date().toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <section
      id="executive-reports"
      aria-label="Executive reports and dataset exports center"
      className="glass-panel p-5 sm:p-7"
    >
      <div className="flex flex-col gap-2 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800/80">
        <div>
          <p className="text-xs font-medium text-violet-700 dark:text-violet-400">
            Executive Briefing & Data Export Desk · {reportDate}
          </p>
          <h2 className="mt-1 flex items-center gap-2 font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
            <FileDown className="h-5 w-5 text-violet-600 dark:text-violet-400" aria-hidden="true" />
            Executive Reports & Exports
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Download board-ready PDF briefs, narrative summaries, or filtered Excel/CSV datasets matching your active selection.
          </p>
        </div>

        <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
          Scope: {filteredCount.toLocaleString('en-IN')} records · {snapshot.kpis.attritionRate.toFixed(1)}% attrition
        </span>
      </div>

      {/* Active Report Scope Summary */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
        <div className="glass-subcard p-3.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Dataset Included</p>
          <p className="mt-1 truncate font-semibold text-slate-900 dark:text-slate-100" title={metadata.sourceName}>
            {metadata.isDemo ? 'Illustrative Demo Data' : metadata.sourceName}
          </p>
        </div>
        <div className="glass-subcard p-3.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Selected Filters</p>
          <p className="mt-1 font-medium text-slate-800 dark:text-slate-200">
            Dept: {filters.department} · Level: {filters.jobLevel} · Loc: {filters.location}
          </p>
        </div>
        <div className="glass-subcard p-3.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Report Coverage</p>
          <p className="mt-1 font-medium text-slate-800 dark:text-slate-200">
            KPIs · Charts · Dept Findings · 3 Actions · Methodology
          </p>
        </div>
      </div>

      {/* Action Cards */}
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="glass-panel-interactive flex flex-col justify-between p-4">
          <div>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Executive PDF Report
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Multi-page PDF with KPI summary, department & CTC charts, Context–Insight–Action story, department table, 3 HR actions, and methodology.
            </p>
          </div>
          <button
            type="button"
            onClick={onDownloadPdf}
            disabled={filteredCount === 0}
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 text-xs font-medium text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            Download PDF Report
          </button>
        </div>

        <div className="glass-panel-interactive flex flex-col justify-between p-4">
          <div>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Business Story Brief (.txt)
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Complete text dossier covering Context, Insight, Action, Pay Summary, all 12 Business Questions, and ethical safeguards.
            </p>
          </div>
          <button
            type="button"
            onClick={onDownloadStory}
            disabled={filteredCount === 0}
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <FileText className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
            Download Story (.txt)
          </button>
        </div>

        <div className="glass-panel-interactive flex flex-col justify-between p-4">
          <div>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Filtered Excel Workbook (.xlsx)
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Exports the {filteredCount.toLocaleString('en-IN')} active filtered records with standardized Annual_CTC_Lakh and cohort attributes.
            </p>
          </div>
          <button
            type="button"
            onClick={onExportExcel}
            disabled={filteredCount === 0}
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            Export Filtered Excel
          </button>
        </div>

        <div className="glass-panel-interactive flex flex-col justify-between p-4">
          <div>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              CSV Export & Sample Template
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Download filtered CSV rows for external spreadsheet modeling or grab the clean university reference template.
            </p>
          </div>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={onExportCsv}
              disabled={filteredCount === 0}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              CSV
            </button>
            <button
              type="button"
              onClick={onDownloadTemplate}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Template
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
