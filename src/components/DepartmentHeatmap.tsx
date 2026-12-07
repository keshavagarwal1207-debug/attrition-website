import { useState } from 'react';
import { Grid, RotateCcw, X } from 'lucide-react';
import { AnalyticsSnapshot, DatasetMetadata, DepartmentHeatmapRow, FilterState } from '../types/hr';
import { formatPayValue } from '../utils/analyticsEngine';

interface DepartmentHeatmapProps {
  snapshot: AnalyticsSnapshot;
  metadata: DatasetMetadata;
  filters: FilterState;
  onSelectDepartment: (dept: string) => void;
}

function getThermalClass(ratio: number, invert = false): string {
  const r = Math.max(0, Math.min(1, invert ? 1 - ratio : ratio));
  if (r >= 0.78) {
    return 'bg-rose-500/20 text-rose-900 border-rose-300/70 dark:bg-rose-500/25 dark:text-rose-200 dark:border-rose-500/40';
  }
  if (r >= 0.55) {
    return 'bg-amber-500/18 text-amber-900 border-amber-300/70 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/35';
  }
  if (r >= 0.32) {
    return 'bg-blue-500/12 text-blue-900 border-blue-200/80 dark:bg-blue-500/18 dark:text-blue-200 dark:border-blue-500/30';
  }
  return 'bg-cyan-500/12 text-cyan-900 border-cyan-200/80 dark:bg-cyan-500/15 dark:text-cyan-200 dark:border-cyan-500/30';
}

export function DepartmentHeatmap({
  snapshot,
  metadata,
  filters,
  onSelectDepartment,
}: DepartmentHeatmapProps) {
  const [inspectedDept, setInspectedDept] = useState<string | null>(null);

  const rows = snapshot.departmentHeatmap;
  const maxRate = Math.max(20, ...rows.map((r) => r.attritionRate));
  const maxExits = Math.max(1, ...rows.map((r) => r.exits));
  const maxOt = Math.max(25, ...rows.map((r) => r.overtimePct ?? 0));
  const maxTenure = Math.max(1, ...rows.map((r) => r.avgTenureLeavers ?? 0));
  const satMax = metadata.availability.satisfactionMax || 4;
  const mgrMax = metadata.availability.managerRatingMax || 5;

  const activeDetailRow: DepartmentHeatmapRow | undefined =
    rows.find((r) => r.department === (filters.department !== 'All' ? filters.department : inspectedDept)) ||
    undefined;

  const handleRowClick = (dept: string) => {
    setInspectedDept(dept);
    onSelectDepartment(dept);
  };

  return (
    <section
      id="department-heatmap"
      aria-label="Interactive department risk comparison heatmap"
      className="glass-panel p-5 sm:p-7"
    >
      <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800/80">
        <div>
          <p className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
            Multi-Metric Risk Matrix · {metadata.isDemo ? 'Illustrative Demo Data' : metadata.sourceName}
          </p>
          <h2 className="mt-1 flex items-center gap-2 font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
            <Grid className="h-5 w-5 text-blue-600 dark:text-cyan-400" aria-hidden="true" />
            Department Comparison Heatmap
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Compares attrition rate, retention rate, exits, leaver tenure, overtime share, and job satisfaction. Click any department to view detailed analytics and drill down across the dashboard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filters.department !== 'All' && (
            <button
              type="button"
              onClick={() => {
                setInspectedDept(null);
                onSelectDepartment('All');
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-cyan-300 bg-cyan-50 px-3 text-xs font-medium text-cyan-900 transition-colors hover:bg-cyan-100 dark:border-cyan-500/40 dark:bg-cyan-500/15 dark:text-cyan-200 dark:hover:bg-cyan-500/25"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Show All Departments ({filters.department} active)
            </button>
          )}
        </div>
      </div>

      {/* Color Scale Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>Thermal Intensity Scale (Relative Cohort Risk):</span>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-cyan-500/60" aria-hidden="true" /> Lower Risk / Higher Retention
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-blue-500/60" aria-hidden="true" /> Moderate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-amber-500/70" aria-hidden="true" /> Elevated
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-rose-500/80" aria-hidden="true" /> High Priority
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="glass-subcard mt-4 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          No departments match the current filter selection.
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] border-separate border-spacing-y-2 text-left text-xs">
            <thead>
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-3 py-1.5">Department</th>
                <th className="px-2 py-1.5 text-center">Attrition Rate</th>
                <th className="px-2 py-1.5 text-center">Retention Rate</th>
                <th className="px-2 py-1.5 text-center">Employee Exits</th>
                <th className="px-2 py-1.5 text-center">Avg Tenure (Leavers)</th>
                <th className="px-2 py-1.5 text-center">Overtime</th>
                <th className="px-2 py-1.5 text-center">Job Satisfaction</th>
                <th className="px-3 py-1.5 text-right">Drill Down</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isSelected = filters.department === row.department;
                const retentionRate = Math.round((100 - row.attritionRate) * 10) / 10;
                const rateClass = getThermalClass(row.attritionRate / maxRate);
                const retentionClass = getThermalClass(retentionRate / 100, true);
                const exitsClass = getThermalClass(row.exits / maxExits);
                const tenureClass =
                  row.avgTenureLeavers !== null
                    ? getThermalClass(row.avgTenureLeavers / maxTenure, true)
                    : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-900 dark:text-slate-500 dark:border-slate-800';
                const otClass =
                  row.overtimePct !== null
                    ? getThermalClass(row.overtimePct / maxOt)
                    : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-900 dark:text-slate-500 dark:border-slate-800';
                const satClass =
                  row.avgSatisfaction !== null
                    ? getThermalClass(row.avgSatisfaction / satMax, true)
                    : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-900 dark:text-slate-500 dark:border-slate-800';

                return (
                  <tr
                    key={row.department}
                    onClick={() => handleRowClick(row.department)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleRowClick(row.department);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isSelected}
                    title={`Click to ${isSelected ? 'clear filter for' : 'drill down into'} ${row.department}`}
                    className={`cursor-pointer transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-cyan-500 ${
                      isSelected
                        ? 'bg-blue-50/90 dark:bg-cyan-500/12'
                        : 'bg-slate-50/70 hover:bg-slate-100/90 dark:bg-slate-950/55 dark:hover:bg-slate-900/90'
                    }`}
                  >
                    <td className="rounded-l-lg border-y border-l border-slate-200/80 px-3 py-3 dark:border-slate-800/80">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {row.department}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                        {row.headcount.toLocaleString('en-IN')} staff
                        {row.voluntaryRate !== null ? ` · ${row.voluntaryRate.toFixed(1)}% vol` : ''}
                      </div>
                    </td>

                    <td className="border-y border-slate-200/80 px-2 py-2 text-center dark:border-slate-800/80">
                      <div className={`rounded-md border px-2 py-2 font-mono-tabular font-semibold ${rateClass}`}>
                        {row.attritionRate.toFixed(1)}%
                      </div>
                    </td>

                    <td className="border-y border-slate-200/80 px-2 py-2 text-center dark:border-slate-800/80">
                      <div className={`rounded-md border px-2 py-2 font-mono-tabular font-semibold ${retentionClass}`}>
                        {retentionRate.toFixed(1)}%
                      </div>
                    </td>

                    <td className="border-y border-slate-200/80 px-2 py-2 text-center dark:border-slate-800/80">
                      <div className={`rounded-md border px-2 py-2 font-mono-tabular font-semibold ${exitsClass}`}>
                        {row.exits} / {row.headcount}
                      </div>
                    </td>

                    <td className="border-y border-slate-200/80 px-2 py-2 text-center dark:border-slate-800/80">
                      <div className={`rounded-md border px-2 py-2 font-mono-tabular font-semibold ${tenureClass}`}>
                        {row.avgTenureLeavers !== null ? `${row.avgTenureLeavers.toFixed(1)} yrs` : 'N/A'}
                      </div>
                    </td>

                    <td className="border-y border-slate-200/80 px-2 py-2 text-center dark:border-slate-800/80">
                      <div className={`rounded-md border px-2 py-2 font-mono-tabular font-semibold ${otClass}`}>
                        {row.overtimePct !== null ? `${row.overtimePct.toFixed(1)}%` : 'N/A'}
                      </div>
                    </td>

                    <td className="border-y border-slate-200/80 px-2 py-2 text-center dark:border-slate-800/80">
                      <div className={`rounded-md border px-2 py-2 font-mono-tabular font-semibold ${satClass}`}>
                        {row.avgSatisfaction !== null ? `${row.avgSatisfaction.toFixed(2)} / ${satMax}` : 'N/A'}
                      </div>
                    </td>

                    <td className="rounded-r-lg border-y border-r border-slate-200/80 px-3 py-3 text-right dark:border-slate-800/80">
                      <span
                        className={`text-[11px] font-medium ${
                          isSelected
                            ? 'text-cyan-700 dark:text-cyan-300'
                            : 'text-blue-700 dark:text-blue-400'
                        }`}
                      >
                        {isSelected ? 'Selected (Reset)' : 'View Details ->'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Selected Department Detailed Analytics Panel */}
      {activeDetailRow && (
        <div className="mt-5 rounded-xl border border-cyan-300/70 bg-blue-50/50 p-4 sm:p-5 dark:border-cyan-500/35 dark:bg-slate-950/80">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3 dark:border-slate-800">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                Department Detailed Analytics
              </p>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                {activeDetailRow.department} ({activeDetailRow.headcount.toLocaleString('en-IN')} employees)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setInspectedDept(null);
                if (filters.department !== 'All') {
                  onSelectDepartment('All');
                }
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Department
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
            <div className="glass-subcard p-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Attrition / Retention</p>
              <p className="mt-1 font-mono-tabular text-base font-bold text-rose-700 dark:text-rose-400">
                {activeDetailRow.attritionRate.toFixed(1)}%
              </p>
              <p className="font-mono-tabular text-[11px] text-cyan-700 dark:text-cyan-300">
                {(100 - activeDetailRow.attritionRate).toFixed(1)}% retained
              </p>
            </div>

            <div className="glass-subcard p-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Exits Breakdown</p>
              <p className="mt-1 font-mono-tabular text-base font-bold text-slate-900 dark:text-slate-100">
                {activeDetailRow.exits} exits
              </p>
              <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                {metadata.availability.hasExitType
                  ? `${activeDetailRow.voluntaryExits} vol · ${activeDetailRow.exits - activeDetailRow.voluntaryExits} other`
                  : 'All recorded exits'}
              </p>
            </div>

            <div className="glass-subcard p-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Avg Leaver Tenure</p>
              <p className="mt-1 font-mono-tabular text-base font-bold text-slate-900 dark:text-slate-100">
                {activeDetailRow.avgTenureLeavers !== null
                  ? `${activeDetailRow.avgTenureLeavers.toFixed(1)} yrs`
                  : 'N/A'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Among departed</p>
            </div>

            <div className="glass-subcard p-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Overtime Share</p>
              <p className="mt-1 font-mono-tabular text-base font-bold text-slate-900 dark:text-slate-100">
                {activeDetailRow.overtimePct !== null
                  ? `${activeDetailRow.overtimePct.toFixed(1)}%`
                  : 'N/A'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Staff working OT</p>
            </div>

            <div className="glass-subcard p-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Avg Satisfaction & Mgr</p>
              <p className="mt-1 font-mono-tabular text-base font-bold text-slate-900 dark:text-slate-100">
                {activeDetailRow.avgSatisfaction !== null
                  ? `${activeDetailRow.avgSatisfaction.toFixed(2)}/${satMax}`
                  : 'N/A'}
              </p>
              <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                Mgr:{' '}
                {activeDetailRow.avgManagerRating !== null
                  ? `${activeDetailRow.avgManagerRating.toFixed(2)}/${mgrMax}`
                  : 'N/A'}
              </p>
            </div>

            <div className="glass-subcard p-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Avg Annual CTC</p>
              <p className="mt-1 font-mono-tabular text-base font-bold text-slate-900 dark:text-cyan-300">
                {activeDetailRow.avgCtc !== null
                  ? formatPayValue(activeDetailRow.avgCtc, metadata.availability.payUnit)
                  : 'N/A'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Department mean</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
