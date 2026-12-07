import { useState } from 'react';
import { DatasetMetadata, EmployeeRecord } from '../types/hr';

interface DatasetAuditViewProps {
  records: EmployeeRecord[];
  metadata: DatasetMetadata;
}

export function DatasetAuditView({ records, metadata }: DatasetAuditViewProps) {
  const [showAllRows, setShowAllRows] = useState(false);
  const previewRows = showAllRows ? records.slice(0, 100) : records.slice(0, 12);

  const schemaFields = [
    { label: 'Exit Type (Voluntary/Involuntary)', active: metadata.availability.hasExitType },
    { label: 'Tenure Years', active: metadata.availability.hasTenure },
    { label: 'Overtime', active: metadata.availability.hasOvertime },
    { label: 'Job Satisfaction', active: metadata.availability.hasSatisfaction },
    { label: 'Manager Rating', active: metadata.availability.hasManagerRating },
    {
      label:
        metadata.availability.payUnit === 'lakh'
          ? `Annual CTC (${metadata.availability.payColumnLabel})`
          : `Compensation (${metadata.availability.payColumnLabel})`,
      active: metadata.availability.hasPay,
    },
    { label: 'Years Since Promotion', active: metadata.availability.hasPromotionGap },
    { label: 'Performance Rating', active: metadata.availability.hasPerformance },
    { label: 'Exit / Review Date (Trends)', active: metadata.availability.hasDates },
  ];

  return (
    <section
      id="dataset-audit"
      aria-label="Dataset schema coverage and anonymized record table"
      className="glass-panel p-5 sm:p-7"
    >
      <div className="flex flex-col gap-2 border-b border-slate-100 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800/80">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-cyan-400">
            Data Governance & Schema Coverage · {metadata.isDemo ? 'Illustrative Demo Data' : metadata.sourceName}
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
            Filtered Workforce Records & Field Availability
          </h2>
        </div>
        <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
          Displaying {previewRows.length} of {records.length.toLocaleString('en-IN')} filtered rows
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {schemaFields.map((f) => (
          <div
            key={f.label}
            className="glass-subcard flex items-center justify-between gap-2 px-3 py-2 text-xs"
          >
            <span className="truncate text-slate-700 dark:text-slate-300">{f.label}</span>
            <span
              className={`shrink-0 font-mono-tabular font-semibold ${
                f.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {f.active ? 'Mapped' : 'Absent'}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
              <th className="px-3.5 py-2.5 font-semibold">Employee ID</th>
              <th className="px-3.5 py-2.5 font-semibold">Department</th>
              <th className="px-3.5 py-2.5 font-semibold">Job Level</th>
              <th className="px-3.5 py-2.5 font-semibold">Location</th>
              <th className="px-3.5 py-2.5 font-semibold">Status</th>
              <th className="px-3.5 py-2.5 font-semibold">Exit Type</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">Tenure (yrs)</th>
              <th className="px-3.5 py-2.5 font-semibold">Overtime</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">Satisfaction</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">Manager</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">
                {metadata.availability.payUnit === 'lakh' ? 'Annual CTC (L)' : 'Pay'}
              </th>
              <th className="px-3.5 py-2.5 text-right font-semibold">Promo Gap</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">Perf</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {previewRows.length === 0 ? (
              <tr>
                <td colSpan={13} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                  No records match the current filter criteria.
                </td>
              </tr>
            ) : (
              previewRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-3.5 py-2.5 font-mono-tabular text-slate-700 dark:text-slate-300">
                    {row.id}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-900 dark:text-slate-100">{row.department}</td>
                  <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">{row.jobLevel}</td>
                  <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">{row.location}</td>
                  <td
                    className={`px-3.5 py-2.5 font-medium ${
                      row.attrition
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {row.attrition ? 'Exited' : 'Active'}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400">{row.exitType}</td>
                  <td className="px-3.5 py-2.5 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                    {row.tenureYears !== null ? row.tenureYears.toFixed(1) : '—'}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">
                    {row.overtime === null ? '—' : row.overtime ? 'Yes' : 'No'}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                    {row.jobSatisfaction ?? '—'}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                    {row.managerRating ?? '—'}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono-tabular text-slate-700 dark:text-slate-200">
                    {row.annualCtc !== null
                      ? metadata.availability.payUnit === 'lakh'
                        ? `₹${row.annualCtc.toFixed(2)} L`
                        : row.annualCtc.toLocaleString('en-IN')
                      : '—'}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                    {row.yearsSincePromotion !== null ? row.yearsSincePromotion.toFixed(1) : '—'}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                    {row.performanceRating ?? '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {records.length > 12 && (
        <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing {previewRows.length} rows (up to 100 previewed in browser; full filtered slice exports to CSV/Excel).
          </span>
          <button
            type="button"
            onClick={() => setShowAllRows((prev) => !prev)}
            className="font-medium text-blue-700 hover:underline dark:text-cyan-400"
          >
            {showAllRows ? 'Show Compact Preview (12 rows)' : `Expand Preview (${Math.min(100, records.length)} rows)`}
          </button>
        </div>
      )}
    </section>
  );
}
