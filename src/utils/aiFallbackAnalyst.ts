import { AnalyticsSnapshot, CohortStat, DatasetMetadata, FilterState } from '../types/hr';
import { formatPayValue } from './analyticsEngine';

export function buildAnalystContextPayload(
  snapshot: AnalyticsSnapshot,
  metadata: DatasetMetadata,
  filters: FilterState
) {
  return {
    source: {
      isDemo: metadata.isDemo,
      sourceName: metadata.sourceName,
      totalRows: metadata.totalRows,
      availability: metadata.availability,
    },
    filters,
    kpis: snapshot.kpis,
    byDepartment: snapshot.byDepartment,
    departmentHeatmap: snapshot.departmentHeatmap,
    byJobLevel: snapshot.byJobLevel,
    byLocation: snapshot.byLocation,
    byTenureBucket: snapshot.byTenureBucket,
    byOvertime: snapshot.byOvertime,
    bySatisfaction: snapshot.bySatisfaction,
    byManagerRating: snapshot.byManagerRating,
    payAnalysis: snapshot.payAnalysis,
    byPromotionGap: snapshot.byPromotionGap,
    byPerformance: snapshot.byPerformance,
    strongPerformerSummary: snapshot.strongPerformerSummary,
    byTrendPeriod: snapshot.byTrendPeriod,
    driverComparisons: snapshot.driverComparisons,
    storyInsights: snapshot.story.insightPoints,
    recommendedActions: snapshot.actions.map((a) => ({
      priority: a.priority,
      title: a.title,
      targetCohort: a.targetCohort,
      identifiedProblem: a.identifiedProblem,
      supportingData: a.supportingData,
      recommendedAction: a.recommendedAction,
      owner: a.owner,
      milestones: a.milestones,
      successMeasurement: a.successMeasurement,
      successIndicators: a.successIndicators,
    })),
  };
}

function formatScope(filters: FilterState): string {
  return `Department: ${filters.department} · Job Level: ${filters.jobLevel} · Location: ${filters.location}`;
}

function highestRateCohort(cohorts: CohortStat[]): CohortStat | null {
  if (cohorts.length === 0) return null;
  return [...cohorts].sort((a, b) => b.attritionRate - a.attritionRate || b.exits - a.exits)[0];
}

function lowestRateCohort(cohorts: CohortStat[]): CohortStat | null {
  if (cohorts.length === 0) return null;
  return [...cohorts].sort((a, b) => a.attritionRate - b.attritionRate || a.exits - b.exits)[0];
}

function buildDeptComparisonLines(snapshot: AnalyticsSnapshot): string[] {
  const depts = snapshot.byDepartment;
  if (depts.length === 0) return ['- No department cohorts available in current selection.'];
  if (depts.length === 1) {
    const d = depts[0];
    return [
      `- Filtered to single department **${d.label}**: ${d.exits} / ${d.headcount} exits = **${d.attritionRate.toFixed(1)}%**`,
    ];
  }
  const top = highestRateCohort(depts)!;
  const low = lowestRateCohort(depts)!;
  const spread = (top.attritionRate - low.attritionRate).toFixed(1);
  return [
    `- Highest Department: **${top.label}** (${top.exits} / ${top.headcount} = ${top.attritionRate.toFixed(1)}%)`,
    `- Lowest Department: **${low.label}** (${low.exits} / ${low.headcount} = ${low.attritionRate.toFixed(1)}%)`,
    `- Inter-Department Spread: **+${spread} pp** (${top.attritionRate.toFixed(1)}% - ${low.attritionRate.toFixed(1)}%)`,
  ];
}

function formatActionRecs(snapshot: AnalyticsSnapshot): string[] {
  return snapshot.actions.slice(0, 3).map((act) => {
    const firstKpi = act.successIndicators[0];
    const targetText = firstKpi ? ` (Target: ${firstKpi.targetGoal})` : '';
    return `- **${act.title}** (${act.targetCohort}): ${act.actionSteps[0]}${targetText}`;
  });
}

export function generateCalculatedFallbackAnswer(
  question: string,
  snapshot: AnalyticsSnapshot,
  metadata: DatasetMetadata,
  filters: FilterState
): string {
  const q = question.toLowerCase();
  const { kpis, payAnalysis, driverComparisons } = snapshot;
  const sourceLabel = metadata.isDemo
    ? `Illustrative Demo Data (${metadata.sourceName})`
    : `Uploaded Dataset (${metadata.sourceName})`;
  const scope = formatScope(filters);

  if (kpis.totalHeadcount === 0) {
    return [
      `**Scope**: ${sourceLabel} · ${scope}`,
      '',
      '**Direct Insight**: Zero employee records match the current filter combination, so no attrition rates or cohort comparisons can be calculated.',
      '',
      '**Practical HR Recommendations**:',
      '- Reset one or more filters (Department, Job Level, or Location) to inspect a populated cohort.',
    ].join('\n');
  }

  const header = `**Calculated Dataset Scope**: ${sourceLabel} · ${scope}`;
  const deptComparisonSection = ['**Department-Level Comparison**:', ...buildDeptComparisonLines(snapshot)];

  // 1. Compare voluntary vs involuntary exits
  if (
    q.includes('voluntary') ||
    q.includes('involuntary') ||
    q.includes('exit type') ||
    q.includes('resign')
  ) {
    if (!metadata.availability.hasExitType) {
      return [
        header,
        '',
        `**Direct Insight**: The active dataset reports ${kpis.employeeExits} total exits out of ${kpis.totalHeadcount} employees (${kpis.attritionRate.toFixed(1)}% overall attrition), but does not include an Exit Type column separating Voluntary and Involuntary exits.`,
        '',
        '**Numerical Evidence & Calculation Breakdown**:',
        `- Overall Attrition Formula: ${kpis.employeeExits} exits / ${kpis.totalHeadcount} headcount × 100 = **${kpis.attritionRate.toFixed(1)}%**`,
        '- Voluntary vs Involuntary breakdown: Unavailable (no Exit Type column mapped)',
        '',
        ...deptComparisonSection,
        '',
        '**Practical HR Recommendations**:',
        ...formatActionRecs(snapshot).slice(0, 2),
      ].join('\n');
    }

    const volShare =
      kpis.employeeExits > 0 ? ((kpis.voluntaryExits / kpis.employeeExits) * 100).toFixed(1) : '0.0';
    const involShare =
      kpis.employeeExits > 0 ? ((kpis.involuntaryExits / kpis.employeeExits) * 100).toFixed(1) : '0.0';

    return [
      header,
      '',
      `**Direct Insight**: Out of ${kpis.employeeExits} total exits (${kpis.attritionRate.toFixed(1)}% overall attrition), ${kpis.voluntaryExits} are voluntary (${volShare}% of exits, ${kpis.voluntaryAttritionRate?.toFixed(1) ?? '0.0'}% of headcount) compared to ${kpis.involuntaryExits} involuntary exits (${involShare}% of exits).`,
      '',
      '**Numerical Evidence & Calculation Breakdown**:',
      `- Voluntary Rate: ${kpis.voluntaryExits} voluntary exits / ${kpis.totalHeadcount} headcount × 100 = **${kpis.voluntaryAttritionRate?.toFixed(1) ?? '0.0'}%** (${volShare}% share of total exits)`,
      `- Involuntary Share: ${kpis.involuntaryExits} involuntary exits / ${kpis.employeeExits} total exits × 100 = **${involShare}%**`,
      ...(kpis.unspecifiedExits > 0 ? [`- Unspecified Exits: ${kpis.unspecifiedExits} employees`] : []),
      '',
      ...deptComparisonSection,
      '',
      '**Practical HR Recommendations**:',
      '- Conduct structured exit interviews and stay interviews in cohorts with elevated voluntary turnover to address preventable drivers such as workload, compensation gaps, and career progression.',
      ...formatActionRecs(snapshot).slice(0, 2),
    ].join('\n');
  }

  // 2. Salary bands / Annual CTC
  if (
    q.includes('salary') ||
    q.includes('ctc') ||
    q.includes('pay') ||
    q.includes('compensation') ||
    q.includes('lakh') ||
    q.includes('band')
  ) {
    if (!payAnalysis.available || payAnalysis.avgLeavers === null || payAnalysis.avgStayed === null) {
      return [
        header,
        '',
        '**Direct Insight**: Compensation analysis (`Annual_CTC_Lakh`) is unavailable or has insufficient valid non-missing values in the current filtered scope. No salary values have been estimated.',
        '',
        '**Numerical Evidence & Calculation Breakdown**:',
        `- Headcount in scope: ${kpis.totalHeadcount} (${kpis.employeeExits} exits)`,
        `- Valid pay records: ${payAnalysis.validCount} · Missing pay records excluded: ${payAnalysis.missingCount}`,
        '',
        ...deptComparisonSection,
        '',
        '**Practical HR Recommendations**:',
        ...formatActionRecs(snapshot).slice(0, 2),
      ].join('\n');
    }

    const highBand = highestRateCohort(payAnalysis.bands);
    const lowBand = lowestRateCohort(payAnalysis.bands);
    const unit = payAnalysis.unit;
    const diffDir = (payAnalysis.avgDiff ?? 0) < 0 ? 'lower' : 'higher';

    return [
      header,
      '',
      `**Direct Insight**: Employees who left had an average annual CTC of ${formatPayValue(payAnalysis.avgLeavers, unit)} versus ${formatPayValue(payAnalysis.avgStayed, unit)} among employees who stayed (${Math.abs(payAnalysis.avgDiffPct ?? 0).toFixed(1)}% ${diffDir}). ${highBand ? `Observed attrition is highest in the **${highBand.label}** band at ${highBand.attritionRate.toFixed(1)}% (${highBand.exits}/${highBand.headcount}).` : ''}`,
      '',
      '**Numerical Evidence & Calculation Breakdown**:',
      `- Mean CTC Comparison: ${formatPayValue(payAnalysis.avgLeavers, unit)} (Leavers, n=${payAnalysis.leaversCount}) − ${formatPayValue(payAnalysis.avgStayed, unit)} (Stayed, n=${payAnalysis.stayedCount}) = **${payAnalysis.avgDiff !== null && payAnalysis.avgDiff >= 0 ? '+' : '-'}${formatPayValue(Math.abs(payAnalysis.avgDiff ?? 0), unit)}** (${payAnalysis.avgDiffPct ?? 0}%)`,
      `- Median CTC Comparison: Leavers ${payAnalysis.medianLeavers !== null ? formatPayValue(payAnalysis.medianLeavers, unit) : 'N/A'} vs Stayed ${payAnalysis.medianStayed !== null ? formatPayValue(payAnalysis.medianStayed, unit) : 'N/A'}`,
      ...payAnalysis.bands.map(
        (b) => `- Band ${b.label}: ${b.exits} exits / ${b.headcount} headcount = **${b.attritionRate.toFixed(1)}%**`
      ),
      ...(payAnalysis.missingCount > 0
        ? [`- Excluded missing pay entries (never estimated): ${payAnalysis.missingCount}`]
        : []),
      '',
      ...deptComparisonSection,
      '',
      '**Practical HR Recommendations**:',
      `- Benchmark market pay competitiveness specifically within the **${highBand?.label ?? 'highest-attrition'}** salary band (${lowBand ? `compared with ${lowBand.label} at ${lowBand.attritionRate.toFixed(1)}%` : 'against internal benchmarks'}).`,
      '- Pair compensation band reviews with promotion-readiness and skill-progression checks rather than broad across-the-board changes.',
    ].join('\n');
  }

  // 3. Overtime relationship
  if (q.includes('overtime') || q.includes('workload') || q.includes('hours') || q.includes('burnout')) {
    const otDriver = driverComparisons.find((d) => d.id === 'overtime');
    if (!otDriver || !otDriver.available) {
      return [
        header,
        '',
        '**Direct Insight**: Overtime data is not available or lacks both Yes/No cohorts in the current dataset/filter scope.',
        '',
        ...deptComparisonSection,
        '',
        '**Practical HR Recommendations**:',
        ...formatActionRecs(snapshot).slice(0, 2),
      ].join('\n');
    }

    return [
      header,
      '',
      `**Direct Insight**: Overtime is strongly associated with higher observed attrition in the current scope: employees working overtime show ${otDriver.groupA.rate.toFixed(1)}% attrition (${otDriver.groupA.exits}/${otDriver.groupA.headcount}) versus ${otDriver.groupB.rate.toFixed(1)}% (${otDriver.groupB.exits}/${otDriver.groupB.headcount}) for non-overtime staff—a ${otDriver.rateGapPp >= 0 ? '+' : ''}${otDriver.rateGapPp.toFixed(1)} percentage-point gap.`,
      '',
      '**Numerical Evidence & Calculation Breakdown**:',
      `- ${otDriver.groupA.label}: ${otDriver.groupA.exits} / ${otDriver.groupA.headcount} × 100 = **${otDriver.groupA.rate.toFixed(1)}%**`,
      `- ${otDriver.groupB.label}: ${otDriver.groupB.exits} / ${otDriver.groupB.headcount} × 100 = **${otDriver.groupB.rate.toFixed(1)}%**`,
      `- Observed Rate Gap: ${otDriver.groupA.rate.toFixed(1)}% − ${otDriver.groupB.rate.toFixed(1)}% = **${otDriver.rateGapPp >= 0 ? '+' : ''}${otDriver.rateGapPp.toFixed(1)} pp** (association, not proven causation)`,
      '',
      ...deptComparisonSection,
      '',
      '**Practical HR Recommendations**:',
      '- Audit sustained overtime schedules in high-attrition departments and introduce workload rebalancing or rotational shift coverage.',
      '- Set a quarterly guard-rail metric reducing chronic overtime exposure among high-risk teams.',
    ].join('\n');
  }

  // 4. Department needs attention
  if (q.includes('department') || q.includes('dept') || q.includes('team') || q.includes('attention')) {
    const topDept = highestRateCohort(snapshot.byDepartment);
    const lowDept = lowestRateCohort(snapshot.byDepartment);

    return [
      header,
      '',
      `**Direct Insight**: **${topDept?.label ?? 'N/A'}** shows the highest observed attrition at **${topDept?.attritionRate.toFixed(1) ?? 0}%** (${topDept?.exits ?? 0}/${topDept?.headcount ?? 0} employees), compared against the filtered average of ${kpis.attritionRate.toFixed(1)}%${lowDept ? ` and lowest department ${lowDept.label} at ${lowDept.attritionRate.toFixed(1)}%` : ''}.`,
      '',
      '**Numerical Evidence & Calculation Breakdown**:',
      ...snapshot.departmentHeatmap.slice(0, 6).map(
        (d) =>
          `- **${d.department}**: ${d.exits} / ${d.headcount} = **${d.attritionRate.toFixed(1)}%**${
            d.overtimePct !== null ? ` · OT ${d.overtimePct.toFixed(1)}%` : ''
          }${d.avgSatisfaction !== null ? ` · Sat ${d.avgSatisfaction.toFixed(2)}` : ''}${
            d.avgTenureLeavers !== null ? ` · Leaver Tenure ${d.avgTenureLeavers.toFixed(1)}y` : ''
          }`
      ),
      '',
      ...deptComparisonSection,
      '',
      '**Practical HR Recommendations**:',
      ...formatActionRecs(snapshot).slice(0, 3),
    ].join('\n');
  }

  // 5. Retention recommendations / What can HR do
  if (
    q.includes('improve') ||
    q.includes('retention') ||
    q.includes('retain') ||
    q.includes('recommend') ||
    q.includes('action') ||
    q.includes('what can hr')
  ) {
    const topDrivers = driverComparisons
      .filter((d) => d.available)
      .sort((a, b) => Math.abs(b.rateGapPp) - Math.abs(a.rateGapPp))
      .slice(0, 3);

    return [
      header,
      '',
      `**Direct Insight**: To reduce the current **${kpis.attritionRate.toFixed(1)}%** attrition rate (${kpis.employeeExits} exits across ${kpis.totalHeadcount} employees), HR should prioritize interventions aligned with the largest observed cohort rate gaps in this scope.`,
      '',
      '**Numerical Evidence & Calculation Breakdown**:',
      `- Baseline Attrition: ${kpis.employeeExits} exits / ${kpis.totalHeadcount} headcount × 100 = **${kpis.attritionRate.toFixed(1)}%**`,
      ...topDrivers.map(
        (d) =>
          `- ${d.driver}: ${d.groupA.rate.toFixed(1)}% (${d.groupA.exits}/${d.groupA.headcount}) vs ${d.groupB.rate.toFixed(1)}% (${d.groupB.exits}/${d.groupB.headcount}) = **${d.rateGapPp >= 0 ? '+' : ''}${d.rateGapPp.toFixed(1)} pp**`
      ),
      '',
      ...deptComparisonSection,
      '',
      '**Practical HR Recommendations**:',
      ...formatActionRecs(snapshot),
    ].join('\n');
  }

  // 6. Specific driver checks (satisfaction / manager / tenure / location / level / promotion / performance)
  if (q.includes('satisfaction') || q.includes('morale') || q.includes('happy')) {
    const sat = snapshot.bySatisfaction;
    const top = highestRateCohort(sat);
    return [
      header,
      '',
      sat.length > 0
        ? `**Direct Insight**: Observed attrition is highest in the **${top?.label}** satisfaction cohort at **${top?.attritionRate.toFixed(1)}%** (${top?.exits}/${top?.headcount}).`
        : '**Direct Insight**: Job satisfaction data is not available in the current filtered dataset.',
      '',
      '**Numerical Evidence & Calculation Breakdown**:',
      ...(sat.length > 0
        ? sat.map((s) => `- ${s.label}: ${s.exits} / ${s.headcount} = **${s.attritionRate.toFixed(1)}%**`)
        : ['- Satisfaction field unavailable']),
      '',
      ...deptComparisonSection,
      '',
      '**Practical HR Recommendations**:',
      ...formatActionRecs(snapshot).slice(0, 2),
    ].join('\n');
  }

  if (q.includes('manager') || q.includes('supervisor')) {
    const mgr = snapshot.byManagerRating;
    const top = highestRateCohort(mgr);
    return [
      header,
      '',
      mgr.length > 0
        ? `**Direct Insight**: Teams associated with **${top?.label}** manager ratings record **${top?.attritionRate.toFixed(1)}%** observed attrition (${top?.exits}/${top?.headcount}).`
        : '**Direct Insight**: Manager rating data is not available in the current filtered dataset.',
      '',
      '**Numerical Evidence & Calculation Breakdown**:',
      ...(mgr.length > 0
        ? mgr.map((m) => `- ${m.label}: ${m.exits} / ${m.headcount} = **${m.attritionRate.toFixed(1)}%**`)
        : ['- Manager rating field unavailable']),
      '',
      ...deptComparisonSection,
      '',
      '**Practical HR Recommendations**:',
      '- Invest in people-manager coaching and structured 1-on-1 feedback cadences across elevated-attrition cohorts rather than punitive scoring.',
      ...formatActionRecs(snapshot).slice(0, 1),
    ].join('\n');
  }

  if (q.includes('tenure') || q.includes('early') || q.includes('new hire') || q.includes('year')) {
    const ten = snapshot.byTenureBucket;
    const top = highestRateCohort(ten);
    return [
      header,
      '',
      `**Direct Insight**: Average tenure of leavers is **${kpis.avgTenureLeavers !== null ? `${kpis.avgTenureLeavers.toFixed(1)} years` : 'N/A'}** (vs ${kpis.avgTenureActive !== null ? `${kpis.avgTenureActive.toFixed(1)} years` : 'N/A'} for active staff). ${top ? `The **${top.label}** tenure cohort shows the highest attrition at ${top.attritionRate.toFixed(1)}% (${top.exits}/${top.headcount}).` : ''}`,
      '',
      '**Numerical Evidence & Calculation Breakdown**:',
      ...ten.map((t) => `- ${t.label}: ${t.exits} / ${t.headcount} = **${t.attritionRate.toFixed(1)}%**`),
      '',
      ...deptComparisonSection,
      '',
      '**Practical HR Recommendations**:',
      ...formatActionRecs(snapshot).slice(0, 2),
    ].join('\n');
  }

  if (q.includes('location') || q.includes('city') || q.includes('office') || q.includes('site')) {
    const top = highestRateCohort(snapshot.byLocation);
    return [
      header,
      '',
      `**Direct Insight**: Among locations in this scope, **${top?.label ?? 'N/A'}** shows the highest observed attrition at **${top?.attritionRate.toFixed(1) ?? 0}%** (${top?.exits ?? 0}/${top?.headcount ?? 0}).`,
      '',
      '**Numerical Evidence & Calculation Breakdown**:',
      ...snapshot.byLocation.map((l) => `- ${l.label}: ${l.exits} / ${l.headcount} = **${l.attritionRate.toFixed(1)}%**`),
      '',
      ...deptComparisonSection,
      '',
      '**Practical HR Recommendations**:',
      ...formatActionRecs(snapshot).slice(0, 2),
    ].join('\n');
  }

  if (q.includes('level') || q.includes('junior') || q.includes('senior') || q.includes('role')) {
    const top = highestRateCohort(snapshot.byJobLevel);
    return [
      header,
      '',
      `**Direct Insight**: Across job levels, **${top?.label ?? 'N/A'}** exhibits the highest observed attrition rate at **${top?.attritionRate.toFixed(1) ?? 0}%** (${top?.exits ?? 0}/${top?.headcount ?? 0}).`,
      '',
      '**Numerical Evidence & Calculation Breakdown**:',
      ...snapshot.byJobLevel.map((l) => `- ${l.label}: ${l.exits} / ${l.headcount} = **${l.attritionRate.toFixed(1)}%**`),
      '',
      ...deptComparisonSection,
      '',
      '**Practical HR Recommendations**:',
      ...formatActionRecs(snapshot).slice(0, 2),
    ].join('\n');
  }

  if (q.includes('promotion') || q.includes('growth') || q.includes('career')) {
    const prom = snapshot.byPromotionGap;
    const top = highestRateCohort(prom);
    return [
      header,
      '',
      prom.length > 0
        ? `**Direct Insight**: Employees with a promotion gap of **${top?.label}** show **${top?.attritionRate.toFixed(1)}%** attrition (${top?.exits}/${top?.headcount}).`
        : '**Direct Insight**: Promotion gap data is not available in this dataset.',
      '',
      '**Numerical Evidence & Calculation Breakdown**:',
      ...prom.map((p) => `- ${p.label}: ${p.exits} / ${p.headcount} = **${p.attritionRate.toFixed(1)}%**`),
      '',
      ...deptComparisonSection,
      '',
      '**Practical HR Recommendations**:',
      ...formatActionRecs(snapshot).slice(0, 2),
    ].join('\n');
  }

  if (q.includes('performer') || q.includes('performance') || q.includes('strong')) {
    const perf = snapshot.byPerformance;
    const sp = snapshot.strongPerformerSummary;
    const reasonLines = sp.reasons.map(
      (r) =>
        `- ${
          sp.reasonSource === 'exitReason'
            ? 'Recorded Exit Reason'
            : sp.reasonSource === 'exitType'
            ? 'Recorded Exit Type'
            : 'Co-occurring Risk Factor'
        } — **${r.label}**: ${r.count} / ${sp.exits} strong-performer exits (**${r.sharePct.toFixed(1)}%**)`
    );
    return [
      header,
      '',
      sp.available
        ? `**Direct Insight**: Out of ${sp.totalStrong} strong performers (rating ≥ ${metadata.availability.strongPerformerThreshold}/${metadata.availability.performanceMax}), **${sp.exits} departed** (**${sp.attritionRate.toFixed(1)}%** attrition rate).${
            sp.reasons[0] ? ` The leading recorded driver/type is **${sp.reasons[0].label}** (${sp.reasons[0].count} exits, ${sp.reasons[0].sharePct.toFixed(1)}%).` : ''
          }`
        : perf.length > 0
        ? '**Direct Insight**: Observed attrition segmented by performance tier (cohort-level association only, never individual scoring):'
        : '**Direct Insight**: Performance rating data is not available in this dataset.',
      '',
      '**Numerical Evidence & Calculation Breakdown**:',
      ...perf.map((p) => `- ${p.label}: ${p.exits} / ${p.headcount} = **${p.attritionRate.toFixed(1)}%**`),
      ...reasonLines,
      '',
      ...deptComparisonSection,
      '',
      '**Practical HR Recommendations**:',
      ...formatActionRecs(snapshot).slice(0, 2),
    ].join('\n');
  }

  // Default: "Why is employee attrition high?" / general workforce summary
  const topDept = highestRateCohort(snapshot.byDepartment);
  const topLevel = highestRateCohort(snapshot.byJobLevel);
  const topDrivers = driverComparisons
    .filter((d) => d.available)
    .sort((a, b) => Math.abs(b.rateGapPp) - Math.abs(a.rateGapPp))
    .slice(0, 3);

  return [
    header,
    '',
    `**Direct Insight**: Overall attrition in this selection is **${kpis.attritionRate.toFixed(1)}%** (${kpis.employeeExits} exits / ${kpis.totalHeadcount} employees${
      kpis.voluntaryAttritionRate !== null ? `; voluntary rate ${kpis.voluntaryAttritionRate.toFixed(1)}%` : ''
    }). Elevated turnover is most strongly associated with ${
      topDrivers[0]
        ? `**${topDrivers[0].driver}** (${topDrivers[0].groupA.label}: ${topDrivers[0].groupA.rate.toFixed(1)}% vs ${topDrivers[0].groupB.label}: ${topDrivers[0].groupB.rate.toFixed(1)}%)`
        : 'cohort concentration'
    } and department concentration in **${topDept?.label ?? 'key units'}** (${topDept?.attritionRate.toFixed(1) ?? 0}%).`,
    '',
    '**Numerical Evidence & Calculation Breakdown**:',
    `- Overall Attrition: ${kpis.employeeExits} / ${kpis.totalHeadcount} × 100 = **${kpis.attritionRate.toFixed(1)}%**`,
    `- Average Tenure of Leavers: **${kpis.avgTenureLeavers !== null ? `${kpis.avgTenureLeavers.toFixed(1)} yrs` : 'N/A'}**`,
    ...(topLevel ? [`- Highest Job Level: ${topLevel.label} (${topLevel.exits} / ${topLevel.headcount} = ${topLevel.attritionRate.toFixed(1)}%)`] : []),
    ...topDrivers.map(
      (d) =>
        `- ${d.driver}: ${d.groupA.rate.toFixed(1)}% (${d.groupA.exits}/${d.groupA.headcount}) − ${d.groupB.rate.toFixed(1)}% (${d.groupB.exits}/${d.groupB.headcount}) = **${d.rateGapPp >= 0 ? '+' : ''}${d.rateGapPp.toFixed(1)} pp**`
    ),
    ...(payAnalysis.available && payAnalysis.avgLeavers !== null && payAnalysis.avgStayed !== null
      ? [
          `- Annual CTC Comparison: Leavers ${formatPayValue(payAnalysis.avgLeavers, payAnalysis.unit)} vs Stayed ${formatPayValue(payAnalysis.avgStayed, payAnalysis.unit)}`,
        ]
      : []),
    '',
    ...deptComparisonSection,
    '',
    '**Practical HR Recommendations**:',
    ...formatActionRecs(snapshot),
  ].join('\n');
}
