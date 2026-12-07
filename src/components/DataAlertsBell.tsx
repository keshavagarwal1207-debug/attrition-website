import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bell, Check, Database, FileWarning, Info, Upload } from 'lucide-react';
import { AnalyticsSnapshot, DatasetMetadata, FilterState } from '../types/hr';

interface DataAlertsBellProps {
  snapshot: AnalyticsSnapshot;
  metadata: DatasetMetadata;
  filters: FilterState;
  filteredCount: number;
  onNavigateSection: (href: string) => void;
  onOpenUpload: () => void;
}

interface DataAlertItem {
  id: string;
  severity: 'info' | 'warning' | 'highlight';
  title: string;
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function DataAlertsBell({
  snapshot,
  metadata,
  filters,
  filteredCount,
  onNavigateSection,
  onOpenUpload,
}: DataAlertsBellProps) {
  const [open, setOpen] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);

  const alerts = useMemo<DataAlertItem[]>(() => {
    const items: DataAlertItem[] = [];

    if (metadata.isDemo) {
      items.push({
        id: 'demo-mode',
        severity: 'warning',
        title: 'Illustrative Demo Dataset Active',
        detail:
          'Metrics currently reflect 240 illustrative sample records. Upload your university Excel/CSV file for actual findings.',
        actionLabel: 'Upload Dataset',
        onAction: () => {
          setOpen(false);
          onOpenUpload();
        },
      });
    } else {
      items.push({
        id: `uploaded-${metadata.sourceName}`,
        severity: 'info',
        title: 'Uploaded Dataset Active',
        detail: `${metadata.sourceName} (${metadata.totalRows.toLocaleString('en-IN')} rows loaded) is preserved across filters and tools.`,
        actionLabel: 'Audit Schema',
        onAction: () => {
          setOpen(false);
          onNavigateSection('#dataset-audit');
        },
      });
    }

    if (filteredCount === 0) {
      items.push({
        id: 'empty-filter',
        severity: 'warning',
        title: 'No Records Match Active Filters',
        detail: `Current selection (${filters.department} / ${filters.jobLevel} / ${filters.location}) returned 0 rows.`,
        actionLabel: 'View Filters',
        onAction: () => {
          setOpen(false);
          onNavigateSection('#overview');
        },
      });
    } else if (filteredCount < 15) {
      items.push({
        id: 'small-sample',
        severity: 'warning',
        title: `Small Filtered Sample (${filteredCount} records)`,
        detail: 'Percentages over small cohorts can fluctuate sharply. Interpret differences cautiously.',
      });
    }

    if (snapshot.payAnalysis.available && snapshot.payAnalysis.missingCount > 0) {
      items.push({
        id: `missing-pay-${snapshot.payAnalysis.missingCount}`,
        severity: 'info',
        title: `${snapshot.payAnalysis.missingCount} Missing Compensation Values Excluded`,
        detail: `Missing values in ${snapshot.payAnalysis.columnLabel} are excluded from CTC averages and salary bands—never estimated.`,
        actionLabel: 'Dataset Audit',
        onAction: () => {
          setOpen(false);
          onNavigateSection('#dataset-audit');
        },
      });
    }

    const absentFields: string[] = [];
    if (!metadata.availability.hasExitType) absentFields.push('Exit Type');
    if (!metadata.availability.hasOvertime) absentFields.push('Overtime');
    if (!metadata.availability.hasSatisfaction) absentFields.push('Job Satisfaction');
    if (!metadata.availability.hasPay) absentFields.push('Annual CTC');
    if (!metadata.availability.hasDates) absentFields.push('Date / Period');

    if (absentFields.length > 0) {
      items.push({
        id: `unmapped-${absentFields.join('-')}`,
        severity: 'info',
        title: `${absentFields.length} Optional Schema Field(s) Absent`,
        detail: `Not mapped in active file: ${absentFields.join(', ')}. Dependent charts mark these transparently as unavailable.`,
        actionLabel: 'View Schema',
        onAction: () => {
          setOpen(false);
          onNavigateSection('#dataset-audit');
        },
      });
    }

    const topDept = snapshot.byDepartment[0];
    if (
      topDept &&
      snapshot.byDepartment.length > 1 &&
      topDept.attritionRate - snapshot.kpis.attritionRate >= 3
    ) {
      const gap = (topDept.attritionRate - snapshot.kpis.attritionRate).toFixed(1);
      items.push({
        id: `high-dept-${topDept.label}`,
        severity: 'highlight',
        title: `Elevated Attrition Cohort: ${topDept.label}`,
        detail: `${topDept.attritionRate.toFixed(1)}% attrition (${topDept.exits}/${topDept.headcount}) is +${gap} pp above the active slice average.`,
        actionLabel: 'Open Heatmap',
        onAction: () => {
          setOpen(false);
          onNavigateSection('#department-heatmap');
        },
      });
    }

    return items;
  }, [snapshot, metadata, filters, filteredCount, onNavigateSection, onOpenUpload]);

  const visibleAlerts = alerts.filter((a) => !dismissedIds.includes(a.id));

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-expanded={open}
        aria-label={`Data alerts notification panel (${visibleAlerts.length} alerts)`}
        title="Data integrity & cohort alerts"
        className="relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
      >
        <Bell className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
        <span className="hidden xl:inline">Alerts</span>
        {visibleAlerts.length > 0 && (
          <span className="font-mono-tabular text-[11px] font-bold text-amber-700 dark:text-amber-300">
            {visibleAlerts.length}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Data-related alerts"
          className="absolute right-0 z-50 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700/90 dark:bg-slate-950"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <div>
              <h3 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                Data Governance & Cohort Alerts
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Real-time dataset integrity & slice observations
              </p>
            </div>
            {dismissedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setDismissedIds([])}
                className="text-[11px] font-medium text-blue-700 hover:underline dark:text-cyan-400"
              >
                Restore All
              </button>
            )}
          </div>

          <div className="mt-2.5 max-h-80 space-y-2 overflow-y-auto">
            {visibleAlerts.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                All active data alerts acknowledged.
              </div>
            ) : (
              visibleAlerts.map((alert) => {
                const Icon =
                  alert.severity === 'warning'
                    ? AlertTriangle
                    : alert.severity === 'highlight'
                    ? FileWarning
                    : metadata.isDemo
                    ? Info
                    : Database;
                const iconColor =
                  alert.severity === 'warning'
                    ? 'text-amber-600 dark:text-amber-400'
                    : alert.severity === 'highlight'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-cyan-600 dark:text-cyan-400';

                return (
                  <div
                    key={alert.id}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/80"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${iconColor}`} aria-hidden="true" />
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {alert.title}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                            {alert.detail}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDismissedIds((p) => [...p, alert.id])}
                        title="Dismiss alert"
                        aria-label={`Dismiss ${alert.title}`}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                    </div>

                    {alert.actionLabel && alert.onAction && (
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={alert.onAction}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline dark:text-cyan-400"
                        >
                          {alert.id === 'demo-mode' && <Upload className="h-3 w-3" aria-hidden="true" />}
                          {alert.actionLabel} -&gt;
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
