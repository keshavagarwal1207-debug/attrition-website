import { useState } from 'react';
import { AnalyticsSnapshot, DatasetMetadata, FilterState } from '../types/hr';
import { formatPayValue } from '../utils/analyticsEngine';

interface ChartsGridProps {
  snapshot: AnalyticsSnapshot;
  metadata: DatasetMetadata;
  filters: FilterState;
  onSelectFilter: (partial: Partial<FilterState>) => void;
}

export function ChartsGrid({ snapshot, metadata, filters, onSelectFilter }: ChartsGridProps) {
  const [hoveredDept, setHoveredDept] = useState<string | null>(null);
  const [hoveredLevel, setHoveredLevel] = useState<string | null>(null);
  const [hoveredTenure, setHoveredTenure] = useState<string | null>(null);
  const [hoveredDonut, setHoveredDonut] = useState<string | null>(null);
  const [hoveredPeriod, setHoveredPeriod] = useState<string | null>(null);

  const {
    kpis,
    byDepartment,
    byJobLevel,
    byLocation,
    byTenureBucket,
    byOvertime,
    bySatisfaction,
    byManagerRating,
    byPromotionGap,
    byPerformance,
    strongPerformerSummary,
    payAnalysis,
    byTrendPeriod,
    driverComparisons,
  } = snapshot;

  const maxDeptRate = Math.max(25, ...byDepartment.map((d) => d.attritionRate));
  const maxLevelCount = Math.max(1, ...byJobLevel.map((l) => l.headcount));
  const maxLocRate = Math.max(25, ...byLocation.map((l) => l.attritionRate));
  const maxBandRate = Math.max(25, ...payAnalysis.bands.map((b) => b.attritionRate));
  const maxOtRate = Math.max(25, ...byOvertime.map((o) => o.attritionRate));
  const maxSatRate = Math.max(25, ...bySatisfaction.map((s) => s.attritionRate));
  const maxMgrRate = Math.max(25, ...byManagerRating.map((m) => m.attritionRate));

  const totalHc = Math.max(1, kpis.totalHeadcount);
  const activeCount = Math.max(0, kpis.totalHeadcount - kpis.employeeExits);
  const donutSegments = metadata.availability.hasExitType
    ? [
        { label: 'Voluntary Exits', count: kpis.voluntaryExits, color: '#f43f5e' },
        { label: 'Involuntary Exits', count: kpis.involuntaryExits, color: '#f59e0b' },
        ...(kpis.unspecifiedExits > 0
          ? [{ label: 'Unspecified Exits', count: kpis.unspecifiedExits, color: '#8b5cf6' }]
          : []),
        { label: 'Retained Workforce', count: activeCount, color: '#06b6d4' },
      ]
    : [
        { label: 'Employee Exits', count: kpis.employeeExits, color: '#f43f5e' },
        { label: 'Retained Workforce', count: activeCount, color: '#06b6d4' },
      ];

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  // Area/Line Chart Calculations (Tenure Curve)
  const tenurePoints = byTenureBucket;
  const maxTenureRate = Math.max(25, ...tenurePoints.map((t) => t.attritionRate));
  const svgW = 520;
  const svgH = 190;
  const padL = 40;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const coords = tenurePoints.map((pt, idx) => {
    const x =
      tenurePoints.length <= 1
        ? padL + plotW / 2
        : padL + (idx / (tenurePoints.length - 1)) * plotW;
    const y = padT + plotH - (pt.attritionRate / maxTenureRate) * plotH;
    return { ...pt, x, y };
  });

  const linePath =
    coords.length > 0
      ? coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ')
      : '';
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const hoveredTenureObj = coords.find((c) => c.label === hoveredTenure) ?? null;
  const hoveredLevelObj = byJobLevel.find((l) => l.label === hoveredLevel) ?? null;
  const hoveredDonutObj = donutSegments.find((s) => s.label === hoveredDonut) ?? null;

  // Computed per-chart business takeaways (strictly data-backed)
  const topDept = byDepartment[0];
  const lowDept = byDepartment[byDepartment.length - 1];
  const deptTakeaway = topDept
    ? byDepartment.length > 1 && lowDept
      ? `${topDept.label} leads observed attrition at ${topDept.attritionRate.toFixed(1)}% (${topDept.exits}/${topDept.headcount}), ${(topDept.attritionRate - lowDept.attritionRate).toFixed(1)} pp higher than ${lowDept.label} (${lowDept.attritionRate.toFixed(1)}%).`
      : `${topDept.label} records ${topDept.attritionRate.toFixed(1)}% attrition (${topDept.exits}/${topDept.headcount} staff).`
    : 'No department breakdown available.';

  const sortedLevels = [...byJobLevel].sort((a, b) => b.attritionRate - a.attritionRate);
  const topLvl = sortedLevels[0];
  const lowLvl = sortedLevels[sortedLevels.length - 1];
  const levelTakeaway = topLvl
    ? sortedLevels.length > 1 && lowLvl
      ? `${topLvl.label} has the highest exit rate at ${topLvl.attritionRate.toFixed(1)}% (${topLvl.exits}/${topLvl.headcount}), compared with ${lowLvl.attritionRate.toFixed(1)}% in ${lowLvl.label}.`
      : `${topLvl.label} shows ${topLvl.attritionRate.toFixed(1)}% attrition (${topLvl.exits}/${topLvl.headcount}).`
    : 'No job level breakdown available.';

  const topLoc = byLocation[0];
  const lowLoc = byLocation[byLocation.length - 1];
  const volSharePct =
    kpis.employeeExits > 0 ? ((kpis.voluntaryExits / kpis.employeeExits) * 100).toFixed(1) : '0.0';
  const donutLocTakeaway = `${
    metadata.availability.hasExitType
      ? `Voluntary departures represent ${volSharePct}% of exits (${kpis.voluntaryExits}/${kpis.employeeExits}). `
      : `${kpis.employeeExits} exits (${kpis.attritionRate.toFixed(1)}% overall). `
  }${
    topLoc
      ? byLocation.length > 1 && lowLoc
        ? `Location risk peaks in ${topLoc.label} (${topLoc.attritionRate.toFixed(1)}%) vs ${lowLoc.label} (${lowLoc.attritionRate.toFixed(1)}%).`
        : `${topLoc.label} sits at ${topLoc.attritionRate.toFixed(1)}% attrition.`
      : ''
  }`;

  const peakTenure = [...byTenureBucket].sort((a, b) => b.attritionRate - a.attritionRate)[0];
  const topDriver = driverComparisons.find((d) => d.available);
  const tenureTakeaway = peakTenure
    ? `Attrition peaks in the ${peakTenure.label} tenure cohort at ${peakTenure.attritionRate.toFixed(1)}% (${peakTenure.exits}/${peakTenure.headcount})${
        topDriver ? `; strongest binary gap is ${topDriver.driver} (+${topDriver.rateGapPp.toFixed(1)} pp).` : '.'
      }`
    : topDriver
    ? `Strongest binary association is ${topDriver.driver} (${topDriver.groupA.rate.toFixed(1)}% vs ${topDriver.groupB.rate.toFixed(1)}%, +${topDriver.rateGapPp.toFixed(1)} pp).`
    : 'Map Tenure or factor columns to quantify cohort curves.';

  const otDriver = driverComparisons.find((d) => d.id === 'overtime' && d.available);
  const satDriver = driverComparisons.find((d) => d.id === 'satisfaction' && d.available);
  const mgrDriver = driverComparisons.find((d) => d.id === 'managerRating' && d.available);
  const expTakeawayParts: string[] = [];
  if (otDriver) expTakeawayParts.push(`Overtime adds +${otDriver.rateGapPp.toFixed(1)} pp (${otDriver.groupA.rate.toFixed(1)}% vs ${otDriver.groupB.rate.toFixed(1)}%)`);
  if (satDriver) expTakeawayParts.push(`Lower satisfaction adds +${satDriver.rateGapPp.toFixed(1)} pp (${satDriver.groupA.rate.toFixed(1)}% vs ${satDriver.groupB.rate.toFixed(1)}%)`);
  if (mgrDriver) expTakeawayParts.push(`Lower manager rating adds +${mgrDriver.rateGapPp.toFixed(1)} pp (${mgrDriver.groupA.rate.toFixed(1)}% vs ${mgrDriver.groupB.rate.toFixed(1)}%)`);
  const experienceTakeaway =
    expTakeawayParts.length > 0
      ? `${expTakeawayParts.join(' · ')}.`
      : 'Map OverTime, JobSatisfaction, and ManagerRating columns to inspect experience and leadership gaps.';

  const topBand = [...payAnalysis.bands].sort((a, b) => b.attritionRate - a.attritionRate)[0];
  const payTakeaway =
    payAnalysis.available && payAnalysis.avgLeavers !== null && payAnalysis.avgStayed !== null
      ? `Leavers averaged ${formatPayValue(payAnalysis.avgLeavers, payAnalysis.unit)} vs ${formatPayValue(payAnalysis.avgStayed, payAnalysis.unit)} for stayers (${
          (payAnalysis.avgDiffPct ?? 0) >= 0 ? '+' : ''
        }${(payAnalysis.avgDiffPct ?? 0).toFixed(1)}%); ${
          topBand ? `highest band attrition is ${topBand.label} at ${topBand.attritionRate.toFixed(1)}% (${topBand.exits}/${topBand.headcount}).` : ''
        }`
      : 'Compensation data unavailable or incomplete in this selection.';

  const peakPromo = [...byPromotionGap].sort((a, b) => b.attritionRate - a.attritionRate)[0];
  const topStrongReason = strongPerformerSummary.reasons[0];
  const mobilityTakeaway = (() => {
    const parts: string[] = [];
    if (peakPromo) parts.push(`Promotion wait peaks in ${peakPromo.label} (${peakPromo.attritionRate.toFixed(1)}%)`);
    if (strongPerformerSummary.available) {
      parts.push(
        `${strongPerformerSummary.exits}/${strongPerformerSummary.totalStrong} strong performers departed (${strongPerformerSummary.attritionRate.toFixed(1)}%${
          topStrongReason ? `, top reason/type: ${topStrongReason.label}` : ''
        })`
      );
    }
    return parts.length > 0
      ? `${parts.join(' · ')}.`
      : 'Map Promotion Gap and Performance Rating columns to inspect career mobility and strong-performer retention.';
  })();

  const peakPeriod = [...byTrendPeriod].sort((a, b) => b.attritionRate - a.attritionRate)[0];
  const lowPeriod = [...byTrendPeriod].sort((a, b) => a.attritionRate - b.attritionRate)[0];
  const trendTakeaway =
    byTrendPeriod.length >= 2 && peakPeriod && lowPeriod
      ? `Attrition ranged from ${lowPeriod.attritionRate.toFixed(1)}% (${lowPeriod.label}) to ${peakPeriod.attritionRate.toFixed(1)}% (${peakPeriod.label}), while retention stayed between ${peakPeriod.retentionRate.toFixed(1)}% and ${lowPeriod.retentionRate.toFixed(1)}%.`
      : 'Upload a file with a Date or Exit Date column spanning multiple periods to inspect retention over time.';

  if (kpis.totalHeadcount === 0) {
    return (
      <div className="glass-panel p-10 text-center">
        <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          No workforce records match your current filter selection
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Reset one or more filters to restore visual charts and cohort comparisons.
        </p>
      </div>
    );
  }

  return (
    <section aria-label="Attrition analytics visualizations" className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      {/* CHART 1: Horizontal Bar Chart — Department Attrition */}
      <article className="glass-panel-interactive p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Attrition Rate by Department
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Horizontal bar comparison · Click a department bar to filter
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-slate-500 dark:text-cyan-400">
            Overall avg: {kpis.attritionRate.toFixed(1)}%
          </span>
        </div>

        <div className="mt-5 space-y-3.5">
          {byDepartment.map((dept) => {
            const widthPct = Math.max(2, (dept.attritionRate / maxDeptRate) * 100);
            const avgLeftPct = Math.min(98, (kpis.attritionRate / maxDeptRate) * 100);
            const isSelected = filters.department === dept.label;
            const isAboveAvg = dept.attritionRate > kpis.attritionRate;
            const isHovered = hoveredDept === dept.label;

            return (
              <button
                key={dept.label}
                type="button"
                onClick={() =>
                  onSelectFilter({ department: isSelected ? 'All' : dept.label })
                }
                onMouseEnter={() => setHoveredDept(dept.label)}
                onMouseLeave={() => setHoveredDept(null)}
                className={`group relative block w-full rounded-lg p-1.5 text-left transition-colors ${
                  isSelected
                    ? 'bg-blue-50/90 dark:bg-cyan-500/15'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span
                    className={`font-medium truncate ${
                      isSelected
                        ? 'text-blue-800 dark:text-cyan-300'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {dept.label}
                  </span>
                  <span className="font-mono-tabular shrink-0 text-slate-600 dark:text-slate-400">
                    <strong
                      className={
                        isAboveAvg
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }
                    >
                      {dept.attritionRate.toFixed(1)}%
                    </strong>{' '}
                    ({dept.exits}/{dept.headcount})
                  </span>
                </div>
                <div className="relative mt-1.5 h-3 w-full overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded transition-all duration-300 ${
                      isSelected
                        ? 'bg-blue-600 dark:bg-cyan-400'
                        : isAboveAvg
                        ? isHovered
                          ? 'bg-rose-600 dark:bg-rose-400'
                          : 'bg-rose-600 dark:bg-rose-500'
                        : isHovered
                        ? 'bg-blue-600 dark:bg-blue-400'
                        : 'bg-blue-600/85 dark:bg-blue-500'
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 w-px bg-slate-900/50 dark:bg-slate-200/70"
                    style={{ left: `${avgLeftPct}%` }}
                  />
                </div>
                {isHovered && (
                  <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-cyan-300">
                    {dept.exits} exits · {dept.headcount - dept.exits} retained
                    {dept.avgTenureLeavers !== null ? ` · ${dept.avgTenureLeavers} yrs leaver tenure` : ''}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-600 dark:bg-rose-500" aria-hidden="true" />
            Above average attrition
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-blue-600 dark:bg-blue-500" aria-hidden="true" />
            At or below average
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-px bg-slate-900/60 dark:bg-slate-200/70" aria-hidden="true" />
            Filtered benchmark ({kpis.attritionRate.toFixed(1)}%)
          </span>
        </div>

        <p className="mt-3 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <strong className="font-semibold text-blue-700 dark:text-cyan-400">Key Takeaway:</strong> {deptTakeaway}
        </p>
      </article>

      {/* CHART 2: 3D-Shaded Stacked Column Chart — Job Level & Exit Type */}
      <article className="glass-panel-interactive p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Headcount & Exits by Job Level
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Elevated 3D column view · Click a level column to filter
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-slate-500 dark:text-violet-300">
            {hoveredLevelObj
              ? `${hoveredLevelObj.label}: ${hoveredLevelObj.exits}/${hoveredLevelObj.headcount} (${hoveredLevelObj.attritionRate}%)`
              : `${byJobLevel.length} level cohorts`}
          </span>
        </div>

        <div className="mt-5">
          <div className="flex h-52 items-end justify-around gap-3 border-b border-slate-200 px-2 pb-1 dark:border-slate-800">
            {byJobLevel.map((lvl) => {
              const totalH = Math.max(16, Math.round((lvl.headcount / maxLevelCount) * 168));
              const activeInLvl = Math.max(0, lvl.headcount - lvl.exits);
              const volExits = metadata.availability.hasExitType ? lvl.voluntaryExits : lvl.exits;
              const invExits = metadata.availability.hasExitType
                ? lvl.involuntaryExits + Math.max(0, lvl.exits - lvl.voluntaryExits - lvl.involuntaryExits)
                : 0;

              const volH = lvl.headcount > 0 ? Math.round((volExits / lvl.headcount) * totalH) : 0;
              const invH = lvl.headcount > 0 ? Math.round((invExits / lvl.headcount) * totalH) : 0;
              const retH = Math.max(0, totalH - volH - invH);
              const isSelected = filters.jobLevel === lvl.label;
              const isHovered = hoveredLevel === lvl.label;

              return (
                <button
                  key={lvl.label}
                  type="button"
                  onClick={() =>
                    onSelectFilter({ jobLevel: isSelected ? 'All' : lvl.label })
                  }
                  onMouseEnter={() => setHoveredLevel(lvl.label)}
                  onMouseLeave={() => setHoveredLevel(null)}
                  className={`group relative flex flex-1 max-w-[96px] flex-col items-center rounded-t-lg px-1 pt-2 transition-transform duration-200 ${
                    isSelected
                      ? 'bg-blue-50/80 dark:bg-cyan-500/10'
                      : 'hover:-translate-y-1 hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <span className="mb-1.5 font-mono-tabular text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                    {lvl.attritionRate.toFixed(1)}%
                  </span>
                  <div className="flex w-11 sm:w-13 flex-col overflow-hidden rounded-t-md border border-slate-200/80 shadow-[4px_4px_12px_rgba(15,23,42,0.12)] dark:border-slate-700/80 dark:shadow-[4px_6px_16px_rgba(2,6,23,0.75)]">
                    {volH > 0 && (
                      <div
                        style={{ height: `${volH}px` }}
                        className="w-full bg-gradient-to-r from-rose-500 to-rose-600"
                        title={`Voluntary/Exits: ${volExits}`}
                      />
                    )}
                    {invH > 0 && (
                      <div
                        style={{ height: `${invH}px` }}
                        className="w-full bg-gradient-to-r from-amber-400 to-amber-500"
                        title={`Involuntary/Other exits: ${invExits}`}
                      />
                    )}
                    <div
                      style={{ height: `${retH}px` }}
                      className={`w-full transition-colors ${
                        isSelected
                          ? 'bg-gradient-to-r from-blue-300 to-cyan-300 dark:from-cyan-500/70 dark:to-blue-600/70'
                          : isHovered
                          ? 'bg-gradient-to-r from-slate-300 to-slate-400 dark:from-slate-600 dark:to-slate-700'
                          : 'bg-gradient-to-r from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-800'
                      }`}
                      title={`Retained: ${activeInLvl}`}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-start justify-around gap-3 px-2">
            {byJobLevel.map((lvl) => (
              <div key={lvl.label} className="flex-1 max-w-[96px] text-center">
                <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-200" title={lvl.label}>
                  {lvl.label}
                </p>
                <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {lvl.exits}/{lvl.headcount}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" aria-hidden="true" />
            {metadata.availability.hasExitType ? 'Voluntary Exits' : 'Employee Exits'}
          </span>
          {metadata.availability.hasExitType && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" aria-hidden="true" />
              Involuntary / Other
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
            Retained Staff
          </span>
        </div>

        <p className="mt-3 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <strong className="font-semibold text-blue-700 dark:text-cyan-400">Key Takeaway:</strong> {levelTakeaway}
        </p>
      </article>

      {/* CHART 3: Donut Ring Chart (Exit Composition) + Location Comparison */}
      <article className="glass-panel-interactive p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Exit Composition & Office Locations
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Donut breakdown of departures paired with regional hub rates
            </p>
          </div>
          {hoveredDonutObj && (
            <span className="font-mono-tabular text-xs text-cyan-700 dark:text-cyan-300">
              {hoveredDonutObj.label}: {hoveredDonutObj.count} ({((hoveredDonutObj.count / totalHc) * 100).toFixed(1)}%)
            </span>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-12 sm:items-center">
          {/* Donut Ring */}
          <div className="flex flex-col items-center sm:col-span-5">
            <div className="relative h-40 w-40">
              <svg viewBox="0 0 150 150" className="h-full w-full -rotate-90" role="img" aria-label="Exit composition donut chart">
                {donutSegments.map((seg) => {
                  const fraction = seg.count / totalHc;
                  const dashLen = fraction * circumference;
                  const dashOffset = -runningOffset;
                  runningOffset += dashLen;
                  const isHov = hoveredDonut === seg.label;
                  return (
                    <circle
                      key={seg.label}
                      cx="75"
                      cy="75"
                      r={radius}
                      fill="transparent"
                      stroke={seg.color}
                      strokeWidth={isHov ? '21' : '18'}
                      strokeDasharray={`${dashLen} ${circumference}`}
                      strokeDashoffset={dashOffset}
                      className="cursor-pointer transition-all duration-150"
                      onMouseEnter={() => setHoveredDonut(seg.label)}
                      onMouseLeave={() => setHoveredDonut(null)}
                    />
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-slate-50">
                  {kpis.attritionRate.toFixed(1)}%
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Exit Rate</span>
              </div>
            </div>

            <div className="mt-3 w-full space-y-1.5 text-xs">
              {donutSegments.map((seg) => (
                <div
                  key={seg.label}
                  onMouseEnter={() => setHoveredDonut(seg.label)}
                  onMouseLeave={() => setHoveredDonut(null)}
                  className="flex items-center justify-between gap-2 rounded px-1.5 py-0.5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <span
                      className="h-2.5 w-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    {seg.label}
                  </span>
                  <span className="font-mono-tabular font-medium text-slate-900 dark:text-slate-100">
                    {seg.count} ({((seg.count / totalHc) * 100).toFixed(1)}%)
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Location Breakdown */}
          <div className="sm:col-span-7 sm:border-l sm:border-slate-100 sm:pl-6 dark:sm:border-slate-800">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Attrition by Location (Click to filter)
            </p>
            <div className="mt-3 space-y-2.5">
              {byLocation.map((loc) => {
                const isSelected = filters.location === loc.label;
                const wPct = Math.max(3, (loc.attritionRate / maxLocRate) * 100);
                return (
                  <button
                    key={loc.label}
                    type="button"
                    onClick={() =>
                      onSelectFilter({ location: isSelected ? 'All' : loc.label })
                    }
                    className={`block w-full rounded-lg p-1.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-blue-50/80 dark:bg-cyan-500/15'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={`font-medium ${
                          isSelected
                            ? 'text-blue-800 dark:text-cyan-300'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {loc.label}
                      </span>
                      <span className="font-mono-tabular text-slate-600 dark:text-slate-400">
                        {loc.attritionRate.toFixed(1)}% ({loc.exits}/{loc.headcount})
                      </span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded transition-all duration-300 ${
                          isSelected
                            ? 'bg-blue-600 dark:bg-cyan-400'
                            : loc.attritionRate > kpis.attritionRate
                            ? 'bg-amber-500'
                            : 'bg-violet-500'
                        }`}
                        style={{ width: `${wPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <p className="mt-4 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <strong className="font-semibold text-blue-700 dark:text-cyan-400">Key Takeaway:</strong> {donutLocTakeaway}
        </p>
      </article>

      {/* CHART 4: Area/Line Tenure Curve + Observed Driver Associations */}
      <article className="glass-panel-interactive p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Tenure Attrition Curve & Key Factor Associations
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Area line across tenure cohorts paired with comparative driver gaps
            </p>
          </div>
          {hoveredTenureObj && (
            <span className="font-mono-tabular text-xs text-cyan-700 dark:text-cyan-300">
              {hoveredTenureObj.label}: {hoveredTenureObj.attritionRate.toFixed(1)}% ({hoveredTenureObj.exits}/{hoveredTenureObj.headcount})
            </span>
          )}
        </div>

        {metadata.availability.hasTenure && coords.length > 0 ? (
          <div className="mt-4">
            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="h-44 w-full min-w-[360px]"
                role="img"
                aria-label="Attrition rate curve across employee tenure buckets"
              >
                <defs>
                  <linearGradient id="tenureAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                {[0, 0.5, 1].map((frac) => {
                  const yVal = padT + plotH * (1 - frac);
                  const tickVal = Math.round(maxTenureRate * frac);
                  return (
                    <g key={frac}>
                      <line
                        x1={padL}
                        x2={svgW - padR}
                        y1={yVal}
                        y2={yVal}
                        stroke="currentColor"
                        className="text-slate-200 dark:text-slate-800"
                        strokeDasharray={frac === 0 ? undefined : '3 3'}
                      />
                      <text
                        x={padL - 8}
                        y={yVal + 4}
                        textAnchor="end"
                        className="fill-slate-400 dark:fill-slate-500 text-[10px]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {tickVal}%
                      </text>
                    </g>
                  );
                })}

                {areaPath && <path d={areaPath} fill="url(#tenureAreaGrad)" />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#06b6d4"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {coords.map((pt) => {
                  const isHov = hoveredTenure === pt.label;
                  return (
                    <g
                      key={pt.label}
                      onMouseEnter={() => setHoveredTenure(pt.label)}
                      onMouseLeave={() => setHoveredTenure(null)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHov ? 6.5 : 4.5}
                        fill="#0f172a"
                        stroke="#22d3ee"
                        strokeWidth="2.5"
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 10}
                        textAnchor="middle"
                        className="fill-slate-800 dark:fill-slate-100 text-[10px] font-semibold"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {pt.attritionRate.toFixed(1)}%
                      </text>
                      <text
                        x={pt.x}
                        y={svgH - 10}
                        textAnchor="middle"
                        className="fill-slate-600 dark:fill-slate-400 text-[10px]"
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        ) : (
          <div className="glass-subcard mt-4 p-4 text-xs text-slate-500 dark:text-slate-400">
            Tenure column is not available in the uploaded dataset. Factor associations below reflect mapped columns.
          </div>
        )}

        <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800/80">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Observed Factor Associations (Attrition Rate Gap in Percentage Points)
          </p>
          {driverComparisons.filter((d) => d.available).length > 0 ? (
            <div className="mt-2.5 space-y-2">
              {driverComparisons
                .filter((d) => d.available)
                .slice(0, 5)
                .map((d) => (
                  <div
                    key={d.id}
                    className="glass-subcard flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{d.driver}</span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {d.groupA.label}:{' '}
                        <span className="font-mono-tabular font-medium text-slate-700 dark:text-slate-200">
                          {d.groupA.rate}%
                        </span>
                        {' · '}
                        {d.groupB.label}:{' '}
                        <span className="font-mono-tabular font-medium text-slate-700 dark:text-slate-200">
                          {d.groupB.rate}%
                        </span>
                      </p>
                    </div>
                    <span
                      className={`font-mono-tabular font-semibold ${
                        d.rateGapPp >= 5
                          ? 'text-rose-700 dark:text-rose-400'
                          : d.rateGapPp > 0
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {d.rateGapPp >= 0 ? '+' : ''}
                      {d.rateGapPp.toFixed(1)} pp
                    </span>
                  </div>
                ))}
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              No optional factor columns (Overtime, Satisfaction, Manager Rating, Pay, Promotion Gap) mapped in this dataset.
            </p>
          )}
        </div>

        <p className="mt-4 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <strong className="font-semibold text-blue-700 dark:text-cyan-400">Key Takeaway:</strong> {tenureTakeaway}
        </p>
      </article>

      {/* CHART 4B: Overtime, Job Satisfaction & Manager Ratings */}
      <article className="glass-panel-interactive p-5 sm:p-6 xl:col-span-2">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800/80">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Workforce Experience & Leadership Drivers (Overtime · Satisfaction · Manager Ratings)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Cohort attrition rates across overtime workload, job satisfaction scores, and upward manager rating tiers
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-slate-500 dark:text-cyan-400">
            Filtered benchmark: {kpis.attritionRate.toFixed(1)}%
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Overtime Chart */}
          <div>
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Attrition by Overtime Status
            </p>
            {metadata.availability.hasOvertime && byOvertime.length > 0 ? (
              <div className="mt-3 space-y-3">
                {byOvertime.map((ot) => {
                  const wPct = Math.max(3, (ot.attritionRate / maxOtRate) * 100);
                  const isHigh = ot.attritionRate > kpis.attritionRate;
                  return (
                    <div key={ot.label} className="glass-subcard p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800 dark:text-slate-200">{ot.label}</span>
                        <span className="font-mono-tabular text-slate-600 dark:text-slate-400">
                          <strong className={isHigh ? 'text-rose-700 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'}>
                            {ot.attritionRate.toFixed(1)}%
                          </strong>{' '}
                          ({ot.exits}/{ot.headcount})
                        </span>
                      </div>
                      <div className="mt-2 h-2.5 w-full overflow-hidden rounded bg-slate-200 dark:bg-slate-800">
                        <div
                          className={`h-full rounded transition-all duration-300 ${
                            isHigh
                              ? 'bg-gradient-to-r from-rose-500 to-rose-600'
                              : 'bg-gradient-to-r from-cyan-500 to-blue-500'
                          }`}
                          style={{ width: `${wPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="glass-subcard mt-3 p-3.5 text-xs text-slate-500 dark:text-slate-400">
                Overtime column not mapped in active dataset.
              </div>
            )}
          </div>

          {/* Job Satisfaction Chart */}
          <div className="lg:border-l lg:border-slate-100 lg:pl-6 dark:lg:border-slate-800">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Attrition by Job Satisfaction Score
            </p>
            {metadata.availability.hasSatisfaction && bySatisfaction.length > 0 ? (
              <div className="mt-3 space-y-2.5">
                {bySatisfaction.map((sat) => {
                  const wPct = Math.max(3, (sat.attritionRate / maxSatRate) * 100);
                  const isHigh = sat.attritionRate > kpis.attritionRate;
                  return (
                    <div key={sat.label}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800 dark:text-slate-200">{sat.label}</span>
                        <span className="font-mono-tabular text-slate-600 dark:text-slate-400">
                          <strong className={isHigh ? 'text-rose-700 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'}>
                            {sat.attritionRate.toFixed(1)}%
                          </strong>{' '}
                          ({sat.exits}/{sat.headcount})
                        </span>
                      </div>
                      <div className="mt-1 h-2.5 w-full overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded transition-all duration-300 ${
                            isHigh
                              ? 'bg-gradient-to-r from-rose-500 to-amber-500'
                              : 'bg-gradient-to-r from-emerald-500 to-cyan-500'
                          }`}
                          style={{ width: `${wPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="glass-subcard mt-3 p-3.5 text-xs text-slate-500 dark:text-slate-400">
                Job Satisfaction column not mapped in active dataset.
              </div>
            )}
          </div>

          {/* Manager Rating Chart */}
          <div className="lg:border-l lg:border-slate-100 lg:pl-6 dark:lg:border-slate-800">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Attrition by Manager Rating Tier
            </p>
            {metadata.availability.hasManagerRating && byManagerRating.length > 0 ? (
              <div className="mt-3 space-y-2.5">
                {byManagerRating.map((mgr) => {
                  const wPct = Math.max(3, (mgr.attritionRate / maxMgrRate) * 100);
                  const isHigh = mgr.attritionRate > kpis.attritionRate;
                  return (
                    <div key={mgr.label}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800 dark:text-slate-200">{mgr.label}</span>
                        <span className="font-mono-tabular text-slate-600 dark:text-slate-400">
                          <strong className={isHigh ? 'text-rose-700 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'}>
                            {mgr.attritionRate.toFixed(1)}%
                          </strong>{' '}
                          ({mgr.exits}/{mgr.headcount})
                        </span>
                      </div>
                      <div className="mt-1 h-2.5 w-full overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded transition-all duration-300 ${
                            isHigh
                              ? 'bg-gradient-to-r from-rose-500 to-violet-500'
                              : 'bg-gradient-to-r from-blue-500 to-violet-500'
                          }`}
                          style={{ width: `${wPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="glass-subcard mt-3 p-3.5 text-xs text-slate-500 dark:text-slate-400">
                Manager Rating column not mapped in active dataset.
              </div>
            )}
          </div>
        </div>

        <p className="mt-4 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <strong className="font-semibold text-blue-700 dark:text-cyan-400">Key Takeaway:</strong> {experienceTakeaway}
        </p>
      </article>

      {/* CHART 5: Pay & Compensation (Annual CTC) — Left vs Stayed & Salary Bands */}
      <article className="glass-panel-interactive p-5 sm:p-6 xl:col-span-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Pay & Compensation Analysis ({payAnalysis.unit === 'lakh' ? 'Annual CTC in Lakh' : payAnalysis.columnLabel})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Comparison of average compensation (Left vs Stayed) and attrition rates across salary bands
            </p>
          </div>
          {payAnalysis.available && (
            <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
              Source column: {payAnalysis.columnLabel} · {payAnalysis.validCount.toLocaleString('en-IN')} valid
              {payAnalysis.missingCount > 0 ? ` · ${payAnalysis.missingCount} missing excluded` : ''}
            </span>
          )}
        </div>

        {payAnalysis.available ? (
          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="flex flex-col justify-between gap-4 lg:col-span-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="glass-subcard p-4">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Avg Annual CTC — Left
                  </p>
                  <p className="mt-1.5 font-mono-tabular text-2xl font-semibold text-rose-700 dark:text-rose-400">
                    {payAnalysis.avgLeavers !== null
                      ? formatPayValue(payAnalysis.avgLeavers, payAnalysis.unit)
                      : 'No exits'}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    n={payAnalysis.leaversCount} leavers
                    {payAnalysis.medianLeavers !== null
                      ? ` · median ${formatPayValue(payAnalysis.medianLeavers, payAnalysis.unit)}`
                      : ''}
                  </p>
                </div>

                <div className="glass-subcard p-4">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Avg Annual CTC — Stayed
                  </p>
                  <p className="mt-1.5 font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-cyan-300">
                    {payAnalysis.avgStayed !== null
                      ? formatPayValue(payAnalysis.avgStayed, payAnalysis.unit)
                      : 'No active'}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    n={payAnalysis.stayedCount} active
                    {payAnalysis.medianStayed !== null
                      ? ` · median ${formatPayValue(payAnalysis.medianStayed, payAnalysis.unit)}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="glass-subcard p-3.5 text-xs text-slate-600 dark:text-slate-300">
                {payAnalysis.avgDiff !== null && payAnalysis.avgDiffPct !== null ? (
                  <p>
                    <strong className="font-semibold text-slate-900 dark:text-slate-100">
                      Observed CTC Gap:
                    </strong>{' '}
                    Employees who left averaged{' '}
                    <span
                      className={`font-mono-tabular font-semibold ${
                        payAnalysis.avgDiff < 0
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-blue-700 dark:text-cyan-300'
                      }`}
                    >
                      {payAnalysis.avgDiff >= 0 ? '+' : ''}
                      {formatPayValue(Math.abs(payAnalysis.avgDiff), payAnalysis.unit)}{' '}
                      {payAnalysis.avgDiff < 0 ? 'lower' : payAnalysis.avgDiff > 0 ? 'higher' : 'equal'} (
                      {payAnalysis.avgDiffPct >= 0 ? '+' : ''}
                      {payAnalysis.avgDiffPct.toFixed(1)}%)
                    </span>{' '}
                    than employees who stayed. Reported as an observed association; pay varies with Job Level.
                  </p>
                ) : (
                  <p>
                    Both exited and active employees with valid salary entries are required to compute a Left vs Stayed gap in this filtered view.
                  </p>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 lg:border-l lg:border-slate-100 lg:pl-6 dark:lg:border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <p className="font-medium text-slate-700 dark:text-slate-300">
                  Attrition Rate by Salary Band
                </p>
                <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                  Benchmark: {kpis.attritionRate.toFixed(1)}%
                </span>
              </div>

              <div className="mt-3 space-y-3">
                {payAnalysis.bands.map((band) => {
                  const widthPct = Math.max(2, (band.attritionRate / maxBandRate) * 100);
                  const avgLeftPct = Math.min(98, (kpis.attritionRate / maxBandRate) * 100);
                  const isAboveAvg = band.attritionRate > kpis.attritionRate;
                  return (
                    <div key={band.label} className="rounded-lg p-1">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {band.label}
                        </span>
                        <span className="font-mono-tabular text-slate-600 dark:text-slate-400">
                          <strong
                            className={
                              isAboveAvg
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }
                          >
                            {band.attritionRate.toFixed(1)}%
                          </strong>{' '}
                          ({band.exits}/{band.headcount})
                        </span>
                      </div>
                      <div className="relative mt-1.5 h-3 w-full overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded transition-all duration-300 ${
                            isAboveAvg
                              ? 'bg-gradient-to-r from-rose-500 to-rose-600'
                              : 'bg-gradient-to-r from-violet-500 to-cyan-500'
                          }`}
                          style={{ width: `${widthPct}%` }}
                        />
                        <div
                          aria-hidden="true"
                          className="absolute top-0 bottom-0 w-px bg-slate-900/50 dark:bg-slate-200/70"
                          style={{ left: `${avgLeftPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="glass-subcard mt-4 p-4 text-xs text-slate-500 dark:text-slate-400">
            No valid salary values mapped ({payAnalysis.columnLabel}). Upload a file with Annual_CTC_Lakh or map your salary column to inspect compensation associations. Missing values are never estimated.
          </div>
        )}

        <p className="mt-4 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <strong className="font-semibold text-blue-700 dark:text-cyan-400">Key Takeaway:</strong> {payTakeaway}
        </p>
      </article>

      {/* CHART 5B: Promotion Gap & Strong Performer Attrition */}
      <article className="glass-panel-interactive p-5 sm:p-6 xl:col-span-2">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800/80">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Career Mobility: Promotion Gap & Strong Performer Attrition
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Cohort-level exit rates segmented by time since last promotion and appraisal performance tier
            </p>
          </div>
          <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
            Strong performer threshold: &ge; {metadata.availability.strongPerformerThreshold}/{metadata.availability.performanceMax}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Promotion Gap Bars */}
          <div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Attrition by Years Since Last Promotion
            </p>
            {metadata.availability.hasPromotionGap && byPromotionGap.length > 0 ? (
              <div className="mt-3 space-y-2.5">
                {byPromotionGap.map((item) => {
                  const maxPromo = Math.max(25, ...byPromotionGap.map((p) => p.attritionRate));
                  const wPct = Math.max(3, (item.attritionRate / maxPromo) * 100);
                  const isHigh = item.attritionRate > kpis.attritionRate;
                  return (
                    <div key={item.label}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800 dark:text-slate-200">{item.label}</span>
                        <span className="font-mono-tabular text-slate-600 dark:text-slate-400">
                          <strong className={isHigh ? 'text-rose-700 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'}>
                            {item.attritionRate.toFixed(1)}%
                          </strong>{' '}
                          ({item.exits}/{item.headcount})
                        </span>
                      </div>
                      <div className="mt-1 h-2.5 w-full overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded transition-all duration-300 ${
                            isHigh
                              ? 'bg-gradient-to-r from-rose-500 to-amber-500'
                              : 'bg-gradient-to-r from-blue-500 to-cyan-500'
                          }`}
                          style={{ width: `${wPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="glass-subcard mt-3 p-3.5 text-xs text-slate-500 dark:text-slate-400">
                Years Since Last Promotion column not mapped in active dataset.
              </div>
            )}
          </div>

          {/* Strong Performer vs Standard Performer */}
          <div className="lg:border-l lg:border-slate-100 lg:pl-6 dark:lg:border-slate-800">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Strong Performer vs Standard Performer Exits
            </p>
            {metadata.availability.hasPerformance && byPerformance.length > 0 ? (
              <div className="mt-3 space-y-3">
                {byPerformance.map((perf) => {
                  const maxPerf = Math.max(25, ...byPerformance.map((p) => p.attritionRate));
                  const wPct = Math.max(3, (perf.attritionRate / maxPerf) * 100);
                  const isStrong = perf.label.startsWith('Strong');
                  return (
                    <div key={perf.label} className="glass-subcard p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{perf.label}</span>
                        <span className="font-mono-tabular font-semibold text-cyan-700 dark:text-cyan-300">
                          {perf.attritionRate.toFixed(1)}% ({perf.exits}/{perf.headcount})
                        </span>
                      </div>
                      <div className="mt-2 h-2.5 w-full overflow-hidden rounded bg-slate-200 dark:bg-slate-800">
                        <div
                          className={`h-full rounded transition-all duration-300 ${
                            isStrong
                              ? 'bg-gradient-to-r from-violet-500 to-cyan-400'
                              : 'bg-gradient-to-r from-slate-400 to-slate-500'
                          }`}
                          style={{ width: `${wPct}%` }}
                        />
                      </div>
                      {perf.voluntaryRate !== null && (
                        <p className="mt-1.5 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          Voluntary exits: {perf.voluntaryExits} ({perf.voluntaryRate.toFixed(1)}% of tier)
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="glass-subcard mt-3 p-3.5 text-xs text-slate-500 dark:text-slate-400">
                Performance Rating column not mapped in active dataset.
              </div>
            )}
          </div>
        </div>

        <p className="mt-4 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <strong className="font-semibold text-blue-700 dark:text-cyan-400">Key Takeaway:</strong> {mobilityTakeaway}
        </p>
      </article>

      {/* Chart 6: Retention & Attrition Trend Analysis (Whenever Dates Are Available) */}
      <article className="glass-panel-interactive p-5 sm:p-6 xl:col-span-2">
        <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800/80">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Retention & Attrition Trend Analysis
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {metadata.availability.hasDates
                ? `Chronological period retention vs attrition rate (${metadata.availability.dateColumnLabel || 'Date'}) · ${
                    metadata.isDemo ? 'Illustrative Demo Dates' : metadata.sourceName
                  }`
                : 'Time-series retention trend activates automatically when a Date / Exit Date / Period column is mapped'}
            </p>
          </div>
          {byTrendPeriod.length > 0 && (
            <div className="flex items-center gap-4 text-[11px] text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-cyan-500" aria-hidden="true" />
                Retention Rate (%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" aria-hidden="true" />
                Attrition Rate (%)
              </span>
            </div>
          )}
        </div>

        {metadata.availability.hasDates && byTrendPeriod.length >= 2 ? (
          <div className="mt-4">
            {(() => {
              const tW = 760;
              const tH = 190;
              const pL = 42;
              const pR = 24;
              const pT = 18;
              const pB = 34;
              const plotW = tW - pL - pR;
              const plotH = tH - pT - pB;

              const retentionPts = byTrendPeriod.map((pt, i) => {
                const x = pL + (i / Math.max(1, byTrendPeriod.length - 1)) * plotW;
                const y = pT + (1 - pt.retentionRate / 100) * plotH;
                return { ...pt, x, y };
              });
              const attritionPts = byTrendPeriod.map((pt, i) => {
                const x = pL + (i / Math.max(1, byTrendPeriod.length - 1)) * plotW;
                const y = pT + (1 - pt.attritionRate / 100) * plotH;
                return { ...pt, x, y };
              });

              const retPath = retentionPts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
              const attPath = attritionPts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
              const activeHover = byTrendPeriod.find((p) => p.periodKey === hoveredPeriod);

              return (
                <>
                  <div className="mb-2 min-h-[20px] text-xs font-mono-tabular text-slate-600 dark:text-cyan-300">
                    {activeHover
                      ? `${activeHover.label}: Retention ${activeHover.retentionRate.toFixed(1)}% · Attrition ${activeHover.attritionRate.toFixed(1)}% (${activeHover.exits}/${activeHover.headcount} exits)`
                      : 'Hover any period node to inspect exact retention and attrition counts'}
                  </div>
                  <svg
                    viewBox={`0 0 ${tW} ${tH}`}
                    role="img"
                    aria-label="Retention and attrition trend over time"
                    className="h-auto w-full overflow-visible"
                  >
                    {[0, 25, 50, 75, 100].map((tick) => {
                      const y = pT + (1 - tick / 100) * plotH;
                      return (
                        <g key={tick}>
                          <line
                            x1={pL}
                            y1={y}
                            x2={tW - pR}
                            y2={y}
                            stroke="currentColor"
                            className="text-slate-200 dark:text-slate-800"
                            strokeDasharray={tick > 0 ? '3 3' : undefined}
                          />
                          <text
                            x={pL - 6}
                            y={y + 3}
                            textAnchor="end"
                            className="fill-slate-500 text-[10px] font-mono-tabular dark:fill-slate-400"
                          >
                            {tick}%
                          </text>
                        </g>
                      );
                    })}

                    <path d={retPath} fill="none" stroke="#06b6d4" strokeWidth={2.5} strokeLinecap="round" />
                    <path d={attPath} fill="none" stroke="#f43f5e" strokeWidth={2.5} strokeLinecap="round" />

                    {retentionPts.map((pt, idx) => {
                      const attPt = attritionPts[idx];
                      const isHot = hoveredPeriod === pt.periodKey;
                      return (
                        <g
                          key={pt.periodKey}
                          onMouseEnter={() => setHoveredPeriod(pt.periodKey)}
                          onMouseLeave={() => setHoveredPeriod(null)}
                          className="cursor-pointer"
                        >
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isHot ? 5.5 : 4}
                            fill="#06b6d4"
                            stroke="#0f172a"
                            strokeWidth={1.5}
                          />
                          <circle
                            cx={attPt.x}
                            cy={attPt.y}
                            r={isHot ? 5.5 : 4}
                            fill="#f43f5e"
                            stroke="#0f172a"
                            strokeWidth={1.5}
                          />
                          <text
                            x={pt.x}
                            y={tH - 8}
                            textAnchor="middle"
                            className="fill-slate-600 text-[10px] font-medium dark:fill-slate-400"
                          >
                            {pt.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </>
              );
            })()}
          </div>
        ) : (
          <div className="glass-subcard mt-4 p-4 text-xs text-slate-500 dark:text-slate-400">
            No multi-period Date / Month column detected in the current filter slice. Retention trends are strictly derived from actual dataset dates and are never fabricated.
          </div>
        )}

        <p className="mt-4 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <strong className="font-semibold text-blue-700 dark:text-cyan-400">Key Takeaway:</strong> {trendTakeaway}
        </p>
      </article>
    </section>
  );
}
