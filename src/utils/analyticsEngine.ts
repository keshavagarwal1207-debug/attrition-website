import {
  AnalyticsSnapshot,
  BusinessQuestionAnswer,
  CohortStat,
  DatasetMetadata,
  DepartmentHeatmapRow,
  DriverComparisonItem,
  EmployeeRecord,
  FilterState,
  KpiSummary,
  PayAnalysisSummary,
  PayUnit,
  RecommendedActionPlan,
  StoryDeskContent,
  StrongPerformerExitSummary,
  TrendPeriodStat,
} from '../types/hr';

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function pct(exits: number, total: number): number {
  if (total <= 0) return 0;
  return round1((exits / total) * 100);
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const sum = nums.reduce((a, b) => a + b, 0);
  return round1(sum / nums.length);
}

function avg2(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const sum = nums.reduce((a, b) => a + b, 0);
  return round2(sum / nums.length);
}

function median(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

function formatNum(num: number): string {
  return num.toLocaleString('en-IN');
}

export function formatPayValue(val: number, unit: PayUnit): string {
  if (unit === 'lakh') {
    return `₹${val.toFixed(2)} L`;
  }
  return `₹${formatNum(Math.round(val))}`;
}

function computeSalaryBands(
  recordsWithPay: EmployeeRecord[],
  unit: PayUnit,
  hasExitType: boolean
): CohortStat[] {
  if (recordsWithPay.length === 0) return [];

  const values = recordsWithPay
    .map((r) => r.annualCtc as number)
    .sort((a, b) => a - b);
  const minVal = values[0];
  const maxVal = values[values.length - 1];

  if (unit === 'lakh') {
    const p90 = values[Math.floor(values.length * 0.9)];
    const spread = maxVal - minVal;

    let bandDefs: Array<{ label: string; match: (v: number) => boolean }> = [];

    if (spread >= 4) {
      if (p90 > 22 || maxVal > 28) {
        bandDefs = [
          { label: '< ₹6 L', match: (v) => v < 6 },
          { label: '₹6 – 12 L', match: (v) => v >= 6 && v < 12 },
          { label: '₹12 – 20 L', match: (v) => v >= 12 && v < 20 },
          { label: '₹20+ L', match: (v) => v >= 20 },
        ];
      } else {
        bandDefs = [
          { label: '< ₹6 L', match: (v) => v < 6 },
          { label: '₹6 – 10 L', match: (v) => v >= 6 && v < 10 },
          { label: '₹10 – 15 L', match: (v) => v >= 10 && v < 15 },
          { label: '₹15+ L', match: (v) => v >= 15 },
        ];
      }

      const populatedCount = bandDefs.filter((b) =>
        recordsWithPay.some((r) => b.match(r.annualCtc as number))
      ).length;

      // If current filtered slice (e.g. single Job Level) falls into only 1 band, refine into quartile bands
      if (populatedCount < 2 && values.length >= 6) {
        bandDefs = [];
      }
    }

    if (bandDefs.length === 0) {
      if (values.length < 4 || maxVal === minVal) {
        return computeCohortStats(
          recordsWithPay,
          () => `${formatPayValue(minVal, 'lakh')} – ${formatPayValue(maxVal, 'lakh')}`,
          hasExitType
        );
      }
      const q1 = round1(values[Math.floor(values.length * 0.33)]);
      const q2 = round1(values[Math.floor(values.length * 0.67)]);
      if (q1 === q2) {
        const med = round1(median(values) ?? minVal);
        bandDefs = [
          { label: `Below ₹${med} L`, match: (v) => v < med },
          { label: `₹${med}+ L`, match: (v) => v >= med },
        ];
      } else {
        bandDefs = [
          { label: `< ₹${q1} L`, match: (v) => v < q1 },
          { label: `₹${q1} – ${q2} L`, match: (v) => v >= q1 && v <= q2 },
          { label: `> ₹${q2} L`, match: (v) => v > q2 },
        ];
      }
    }

    const order = bandDefs.map((b) => b.label);
    return computeCohortStats(
      recordsWithPay,
      (r) => {
        const v = r.annualCtc as number;
        const found = bandDefs.find((b) => b.match(v));
        return found ? found.label : bandDefs[bandDefs.length - 1].label;
      },
      hasExitType
    ).sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
  }

  // Currency (non-Lakh) fallback bands
  if (values.length < 4 || maxVal === minVal) {
    return computeCohortStats(
      recordsWithPay,
      () => formatPayValue(minVal, 'currency'),
      hasExitType
    );
  }
  const q1 = Math.round(values[Math.floor(values.length * 0.33)]);
  const q2 = Math.round(values[Math.floor(values.length * 0.67)]);
  const b1 = `< ${formatPayValue(q1, 'currency')}`;
  const b2 = `${formatPayValue(q1, 'currency')} – ${formatPayValue(q2, 'currency')}`;
  const b3 = `> ${formatPayValue(q2, 'currency')}`;
  const order = [b1, b2, b3];
  return computeCohortStats(
    recordsWithPay,
    (r) => {
      const p = r.annualCtc as number;
      if (p < q1) return b1;
      if (p <= q2) return b2;
      return b3;
    },
    hasExitType
  ).sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
}

function computeCohortStats(
  records: EmployeeRecord[],
  keyFn: (r: EmployeeRecord) => string,
  hasExitType: boolean
): CohortStat[] {
  const groups = new Map<string, EmployeeRecord[]>();
  records.forEach((r) => {
    const key = keyFn(r);
    const list = groups.get(key) ?? [];
    list.push(r);
    groups.set(key, list);
  });

  const stats: CohortStat[] = [];
  groups.forEach((rows, label) => {
    const headcount = rows.length;
    const exitsList = rows.filter((r) => r.attrition);
    const exits = exitsList.length;
    const voluntaryExits = exitsList.filter((r) => r.exitType === 'Voluntary').length;
    const involuntaryExits = exitsList.filter((r) => r.exitType === 'Involuntary').length;
    const leaverTenures = exitsList
      .map((r) => r.tenureYears)
      .filter((v): v is number => v !== null);

    stats.push({
      label,
      headcount,
      exits,
      voluntaryExits,
      involuntaryExits,
      attritionRate: pct(exits, headcount),
      voluntaryRate: hasExitType ? pct(voluntaryExits, headcount) : null,
      avgTenureLeavers: avg(leaverTenures),
    });
  });

  return stats;
}

function computeKpis(records: EmployeeRecord[], hasExitType: boolean): KpiSummary {
  const totalHeadcount = records.length;
  const exitsList = records.filter((r) => r.attrition);
  const activeList = records.filter((r) => !r.attrition);

  const employeeExits = exitsList.length;
  const voluntaryExits = exitsList.filter((r) => r.exitType === 'Voluntary').length;
  const involuntaryExits = exitsList.filter((r) => r.exitType === 'Involuntary').length;
  const unspecifiedExits = exitsList.filter((r) => r.exitType === 'Unspecified').length;

  const leaverTenures = exitsList
    .map((r) => r.tenureYears)
    .filter((v): v is number => v !== null);
  const activeTenures = activeList
    .map((r) => r.tenureYears)
    .filter((v): v is number => v !== null);

  return {
    totalHeadcount,
    employeeExits,
    voluntaryExits,
    involuntaryExits,
    unspecifiedExits,
    attritionRate: pct(employeeExits, totalHeadcount),
    voluntaryAttritionRate: hasExitType ? pct(voluntaryExits, totalHeadcount) : null,
    avgTenureLeavers: avg(leaverTenures),
    avgTenureActive: avg(activeTenures),
  };
}

function getTenureBucket(years: number): string {
  if (years < 1) return '< 1 yr';
  if (years < 2) return '1–2 yrs';
  if (years < 5) return '2–5 yrs';
  if (years < 8) return '5–8 yrs';
  return '8+ yrs';
}

function getPromotionBucket(years: number): string {
  if (years < 1) return '< 1 yr';
  if (years < 3) return '1–2 yrs';
  if (years < 5) return '3–4 yrs';
  return '5+ yrs';
}

export function buildAnalyticsSnapshot(
  allRecords: EmployeeRecord[],
  filteredRecords: EmployeeRecord[],
  metadata: DatasetMetadata,
  filters: FilterState
): AnalyticsSnapshot {
  const { availability, isDemo, sourceName } = metadata;
  const kpis = computeKpis(filteredRecords, availability.hasExitType);

  const byDepartment = computeCohortStats(
    filteredRecords,
    (r) => r.department,
    availability.hasExitType
  ).sort((a, b) => b.attritionRate - a.attritionRate || b.exits - a.exits);

  const levelOrder = ['L1', 'L2', 'L3', 'L4', 'Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5'];
  const byJobLevel = computeCohortStats(
    filteredRecords,
    (r) => r.jobLevel,
    availability.hasExitType
  ).sort((a, b) => {
    const idxA = levelOrder.findIndex((p) => a.label.startsWith(p));
    const idxB = levelOrder.findIndex((p) => b.label.startsWith(p));
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return b.attritionRate - a.attritionRate;
  });

  const byLocation = computeCohortStats(
    filteredRecords,
    (r) => r.location,
    availability.hasExitType
  ).sort((a, b) => b.attritionRate - a.attritionRate || b.exits - a.exits);

  const tenureOrder = ['< 1 yr', '1–2 yrs', '2–5 yrs', '5–8 yrs', '8+ yrs'];
  const byTenureBucket = availability.hasTenure
    ? computeCohortStats(
        filteredRecords.filter((r) => r.tenureYears !== null),
        (r) => getTenureBucket(r.tenureYears as number),
        availability.hasExitType
      ).sort((a, b) => tenureOrder.indexOf(a.label) - tenureOrder.indexOf(b.label))
    : [];

  const byOvertime = availability.hasOvertime
    ? computeCohortStats(
        filteredRecords.filter((r) => r.overtime !== null),
        (r) => (r.overtime ? 'Overtime: Yes' : 'Overtime: No'),
        availability.hasExitType
      ).sort((a, b) => b.attritionRate - a.attritionRate)
    : [];

  const bySatisfaction = availability.hasSatisfaction
    ? computeCohortStats(
        filteredRecords.filter((r) => r.jobSatisfaction !== null),
        (r) => `Score ${r.jobSatisfaction} / ${availability.satisfactionMax}`,
        availability.hasExitType
      ).sort((a, b) => a.label.localeCompare(b.label))
    : [];

  const byManagerRating = availability.hasManagerRating
    ? computeCohortStats(
        filteredRecords.filter((r) => r.managerRating !== null),
        (r) => `Rating ${r.managerRating} / ${availability.managerRatingMax}`,
        availability.hasExitType
      ).sort((a, b) => a.label.localeCompare(b.label))
    : [];

  const recordsWithPay = filteredRecords.filter((r) => r.annualCtc !== null);
  const payValues = recordsWithPay
    .map((r) => r.annualCtc as number)
    .sort((a, b) => a - b);
  const payMed = median(payValues);
  const leaverPayValues = recordsWithPay
    .filter((r) => r.attrition)
    .map((r) => r.annualCtc as number);
  const stayedPayValues = recordsWithPay
    .filter((r) => !r.attrition)
    .map((r) => r.annualCtc as number);

  const avgLeavers =
    availability.payUnit === 'lakh' ? avg2(leaverPayValues) : avg(leaverPayValues);
  const avgStayed =
    availability.payUnit === 'lakh' ? avg2(stayedPayValues) : avg(stayedPayValues);
  const medianLeavers = median(leaverPayValues);
  const medianStayed = median(stayedPayValues);
  const avgDiff =
    avgLeavers !== null && avgStayed !== null
      ? availability.payUnit === 'lakh'
        ? round2(avgLeavers - avgStayed)
        : round1(avgLeavers - avgStayed)
      : null;
  const avgDiffPct =
    avgLeavers !== null && avgStayed !== null && avgStayed > 0
      ? round1(((avgLeavers - avgStayed) / avgStayed) * 100)
      : null;

  const byPayTier =
    availability.hasPay && recordsWithPay.length > 0
      ? computeSalaryBands(recordsWithPay, availability.payUnit, availability.hasExitType)
      : [];

  const payAnalysis: PayAnalysisSummary = {
    available: availability.hasPay && recordsWithPay.length > 0,
    unit: availability.payUnit,
    columnLabel: availability.payColumnLabel,
    validCount: recordsWithPay.length,
    missingCount: filteredRecords.length - recordsWithPay.length,
    leaversCount: leaverPayValues.length,
    stayedCount: stayedPayValues.length,
    avgLeavers,
    avgStayed,
    medianOverall: payMed !== null ? round2(payMed) : null,
    medianLeavers: medianLeavers !== null ? round2(medianLeavers) : null,
    medianStayed: medianStayed !== null ? round2(medianStayed) : null,
    avgDiff,
    avgDiffPct,
    bands: byPayTier,
  };

  const promoOrder = ['< 1 yr', '1–2 yrs', '3–4 yrs', '5+ yrs'];
  const byPromotionGap = availability.hasPromotionGap
    ? computeCohortStats(
        filteredRecords.filter((r) => r.yearsSincePromotion !== null),
        (r) => getPromotionBucket(r.yearsSincePromotion as number),
        availability.hasExitType
      ).sort((a, b) => promoOrder.indexOf(a.label) - promoOrder.indexOf(b.label))
    : [];

  const byPerformance = availability.hasPerformance
    ? computeCohortStats(
        filteredRecords.filter((r) => r.performanceRating !== null),
        (r) =>
          (r.performanceRating as number) >= availability.strongPerformerThreshold
            ? `Strong Performer (>=${availability.strongPerformerThreshold})`
            : `Standard Performer (<${availability.strongPerformerThreshold})`,
        availability.hasExitType
      ).sort((a, b) => b.attritionRate - a.attritionRate)
    : [];

  const strongRows = availability.hasPerformance
    ? filteredRecords.filter(
        (r) =>
          r.performanceRating !== null &&
          r.performanceRating >= availability.strongPerformerThreshold
      )
    : [];
  const strongExitsList = strongRows.filter((r) => r.attrition);
  const strongExitsCount = strongExitsList.length;
  const strongVolExits = strongExitsList.filter((r) => r.exitType === 'Voluntary').length;
  const strongInvExits = strongExitsList.filter((r) => r.exitType === 'Involuntary').length;
  const strongUnspecExits = strongExitsList.filter((r) => r.exitType === 'Unspecified').length;

  let strongReasonSource: StrongPerformerExitSummary['reasonSource'] = 'none';
  let strongReasons: StrongPerformerExitSummary['reasons'] = [];

  if (strongExitsCount > 0) {
    const explicitReasonCounts = new Map<string, number>();
    strongExitsList.forEach((r) => {
      if (r.exitReason && r.exitReason.trim()) {
        const key = r.exitReason.trim();
        explicitReasonCounts.set(key, (explicitReasonCounts.get(key) ?? 0) + 1);
      }
    });

    if (availability.hasExitReason && explicitReasonCounts.size > 0) {
      strongReasonSource = 'exitReason';
      strongReasons = Array.from(explicitReasonCounts.entries())
        .map(([label, count]) => ({
          label,
          count,
          sharePct: pct(count, strongExitsCount),
        }))
        .sort((a, b) => b.count - a.count);
    } else if (availability.hasExitType) {
      strongReasonSource = 'exitType';
      strongReasons = [
        { label: 'Voluntary Separation', count: strongVolExits, sharePct: pct(strongVolExits, strongExitsCount) },
        { label: 'Involuntary Separation', count: strongInvExits, sharePct: pct(strongInvExits, strongExitsCount) },
        ...(strongUnspecExits > 0
          ? [{ label: 'Unspecified Exit Type', count: strongUnspecExits, sharePct: pct(strongUnspecExits, strongExitsCount) }]
          : []),
      ].filter((item) => item.count > 0);
    } else {
      const assocCounts: Array<{ label: string; count: number }> = [];
      if (availability.hasOvertime) {
        assocCounts.push({
          label: 'Co-occurring Overtime Logged',
          count: strongExitsList.filter((r) => r.overtime === true).length,
        });
      }
      if (availability.hasPromotionGap) {
        assocCounts.push({
          label: 'Co-occurring 3+ Yr Promotion Gap',
          count: strongExitsList.filter((r) => r.yearsSincePromotion !== null && r.yearsSincePromotion >= 3).length,
        });
      }
      if (availability.hasSatisfaction) {
        const satThresh = availability.satisfactionMax <= 4 ? 2 : 3;
        assocCounts.push({
          label: 'Co-occurring Low Satisfaction',
          count: strongExitsList.filter((r) => r.jobSatisfaction !== null && r.jobSatisfaction <= satThresh).length,
        });
      }
      if (availability.hasManagerRating) {
        assocCounts.push({
          label: 'Co-occurring Lower Manager Rating',
          count: strongExitsList.filter((r) => r.managerRating !== null && r.managerRating <= 2).length,
        });
      }
      const populated = assocCounts
        .filter((a) => a.count > 0)
        .map((a) => ({ label: a.label, count: a.count, sharePct: pct(a.count, strongExitsCount) }))
        .sort((a, b) => b.count - a.count);
      if (populated.length > 0) {
        strongReasonSource = 'associatedFactors';
        strongReasons = populated;
      }
    }
  }

  const strongPerformerSummary: StrongPerformerExitSummary = {
    available: availability.hasPerformance && strongRows.length > 0,
    totalStrong: strongRows.length,
    exits: strongExitsCount,
    attritionRate: pct(strongExitsCount, strongRows.length),
    voluntaryExits: strongVolExits,
    involuntaryExits: strongInvExits,
    unspecifiedExits: strongUnspecExits,
    reasonSource: strongReasonSource,
    reasons: strongReasons,
  };

  // Driver comparisons (standardized binary splits for crisp executive visualization)
  const driverComparisons = buildDriverComparisons(filteredRecords, metadata, payMed);

  // Build 12 Business Questions
  const questions = buildBusinessQuestions({
    allRecords,
    filteredRecords,
    metadata,
    kpis,
    byDepartment,
    byJobLevel,
    byLocation,
    byTenureBucket,
    byOvertime,
    bySatisfaction,
    byManagerRating,
    byPayTier,
    payAnalysis,
    byPromotionGap,
    byPerformance,
    strongPerformerSummary,
    payMed,
  });

  // Build Context, Insight, Recommended Action Story
  const scopeParts: string[] = [];
  if (filters.department !== 'All') scopeParts.push(`Department: ${filters.department}`);
  if (filters.jobLevel !== 'All') scopeParts.push(`Job Level: ${filters.jobLevel}`);
  if (filters.location !== 'All') scopeParts.push(`Location: ${filters.location}`);
  const scopeLabel = scopeParts.length > 0 ? scopeParts.join(' · ') : 'All Departments, Levels & Locations';

  const story = buildStoryDesk({
    isDemo,
    sourceName,
    scopeLabel,
    kpis,
    byDepartment,
    byJobLevel,
    byLocation,
    byTenureBucket,
    byPerformance,
    driverComparisons,
    availability,
  });

  // Build 3 Practical HR Actions
  const actions = buildActionRecommendations({
    kpis,
    byDepartment,
    byJobLevel,
    byTenureBucket,
    byPerformance,
    driverComparisons,
    availability,
    isDemo,
  });

  // Department Heatmap enrichment (Attrition, Exits, Avg Tenure, Overtime %, Avg Satisfaction, Avg Manager, Avg CTC)
  const deptGroups = new Map<string, EmployeeRecord[]>();
  filteredRecords.forEach((r) => {
    const list = deptGroups.get(r.department) ?? [];
    list.push(r);
    deptGroups.set(r.department, list);
  });

  const departmentHeatmap: DepartmentHeatmapRow[] = Array.from(deptGroups.entries())
    .map(([department, rows]) => {
      const exitsList = rows.filter((r) => r.attrition);
      const exits = exitsList.length;
      const voluntaryExits = exitsList.filter((r) => r.exitType === 'Voluntary').length;
      const leaverTenures = exitsList.map((r) => r.tenureYears).filter((v): v is number => v !== null);
      const otRows = rows.filter((r) => r.overtime !== null);
      const otYes = otRows.filter((r) => r.overtime === true).length;
      const satVals = rows.map((r) => r.jobSatisfaction).filter((v): v is number => v !== null);
      const mgrVals = rows.map((r) => r.managerRating).filter((v): v is number => v !== null);
      const ctcVals = rows.map((r) => r.annualCtc).filter((v): v is number => v !== null);

      return {
        department,
        headcount: rows.length,
        exits,
        voluntaryExits,
        attritionRate: pct(exits, rows.length),
        voluntaryRate: availability.hasExitType ? pct(voluntaryExits, rows.length) : null,
        avgTenureLeavers: avg(leaverTenures),
        overtimePct: otRows.length > 0 ? pct(otYes, otRows.length) : null,
        avgSatisfaction: avg2(satVals),
        avgManagerRating: avg2(mgrVals),
        avgCtc: availability.payUnit === 'lakh' ? avg2(ctcVals) : avg(ctcVals),
      };
    })
    .sort((a, b) => b.attritionRate - a.attritionRate || b.exits - a.exits);

  // Retention Trend Analysis (only populated when dataset has parseable date/period entries)
  const byTrendPeriod: TrendPeriodStat[] = [];
  if (availability.hasDates) {
    const monthGroups = new Map<string, EmployeeRecord[]>();
    filteredRecords.forEach((r) => {
      if (!r.recordDate) return;
      const list = monthGroups.get(r.recordDate) ?? [];
      list.push(r);
      monthGroups.set(r.recordDate, list);
    });
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    Array.from(monthGroups.keys())
      .sort()
      .forEach((periodKey) => {
        const rows = monthGroups.get(periodKey) ?? [];
        const exits = rows.filter((r) => r.attrition).length;
        const retained = rows.length - exits;
        const [y, m] = periodKey.split('-');
        const mIdx = Number(m) - 1;
        const label = mIdx >= 0 && mIdx < 12 ? `${monthNames[mIdx]} ${y.slice(2)}` : periodKey;
        const attritionRate = pct(exits, rows.length);
        byTrendPeriod.push({
          periodKey,
          label,
          headcount: rows.length,
          exits,
          retained,
          attritionRate,
          retentionRate: round1(100 - attritionRate),
        });
      });
  }

  return {
    kpis,
    byDepartment,
    byJobLevel,
    byLocation,
    byTenureBucket,
    byOvertime,
    bySatisfaction,
    byManagerRating,
    byPayTier,
    payAnalysis,
    byPromotionGap,
    byPerformance,
    strongPerformerSummary,
    departmentHeatmap,
    byTrendPeriod,
    driverComparisons,
    questions,
    story,
    actions,
  };
}

function buildDriverComparisons(
  records: EmployeeRecord[],
  metadata: DatasetMetadata,
  payMed: number | null
): DriverComparisonItem[] {
  const { availability } = metadata;
  const items: DriverComparisonItem[] = [];

  // 1. Overtime
  if (availability.hasOvertime) {
    const yesRows = records.filter((r) => r.overtime === true);
    const noRows = records.filter((r) => r.overtime === false);
    const yesExits = yesRows.filter((r) => r.attrition).length;
    const noExits = noRows.filter((r) => r.attrition).length;
    const rA = pct(yesExits, yesRows.length);
    const rB = pct(noExits, noRows.length);
    items.push({
      id: 'overtime',
      driver: 'Overtime Workload',
      groupA: { label: 'Works Overtime', headcount: yesRows.length, exits: yesExits, rate: rA },
      groupB: { label: 'Standard Hours', headcount: noRows.length, exits: noExits, rate: rB },
      rateGapPp: round1(rA - rB),
      available: yesRows.length > 0 && noRows.length > 0,
      note: 'Observed difference in exit rate between overtime and non-overtime cohorts.',
    });
  }

  // 2. Satisfaction
  if (availability.hasSatisfaction) {
    const lowThresh = availability.satisfactionMax <= 4 ? 2 : 3;
    const lowRows = records.filter((r) => r.jobSatisfaction !== null && r.jobSatisfaction <= lowThresh);
    const highRows = records.filter((r) => r.jobSatisfaction !== null && r.jobSatisfaction > lowThresh);
    const lowExits = lowRows.filter((r) => r.attrition).length;
    const highExits = highRows.filter((r) => r.attrition).length;
    const rA = pct(lowExits, lowRows.length);
    const rB = pct(highExits, highRows.length);
    items.push({
      id: 'satisfaction',
      driver: 'Job Satisfaction',
      groupA: { label: `Lower Sat (≤${lowThresh}/${availability.satisfactionMax})`, headcount: lowRows.length, exits: lowExits, rate: rA },
      groupB: { label: `Higher Sat (>${lowThresh}/${availability.satisfactionMax})`, headcount: highRows.length, exits: highExits, rate: rB },
      rateGapPp: round1(rA - rB),
      available: lowRows.length > 0 && highRows.length > 0,
      note: 'Compares lower satisfaction responses against higher satisfaction responses.',
    });
  }

  // 3. Manager Rating
  if (availability.hasManagerRating) {
    const lowThresh = availability.managerRatingMax <= 4 ? 2 : 2;
    const lowRows = records.filter((r) => r.managerRating !== null && r.managerRating <= lowThresh);
    const highRows = records.filter((r) => r.managerRating !== null && r.managerRating > lowThresh);
    const lowExits = lowRows.filter((r) => r.attrition).length;
    const highExits = highRows.filter((r) => r.attrition).length;
    const rA = pct(lowExits, lowRows.length);
    const rB = pct(highExits, highRows.length);
    items.push({
      id: 'managerRating',
      driver: 'Manager Rating',
      groupA: { label: `Lower Rated (≤${lowThresh}/${availability.managerRatingMax})`, headcount: lowRows.length, exits: lowExits, rate: rA },
      groupB: { label: `Higher Rated (>${lowThresh}/${availability.managerRatingMax})`, headcount: highRows.length, exits: highExits, rate: rB },
      rateGapPp: round1(rA - rB),
      available: lowRows.length > 0 && highRows.length > 0,
      note: 'Examines team-level manager rating association with departures.',
    });
  }

  // 4. Compensation / Annual CTC
  if (availability.hasPay && payMed !== null) {
    const lowRows = records.filter((r) => r.annualCtc !== null && r.annualCtc < payMed);
    const highRows = records.filter((r) => r.annualCtc !== null && r.annualCtc >= payMed);
    const lowExits = lowRows.filter((r) => r.attrition).length;
    const highExits = highRows.filter((r) => r.attrition).length;
    const rA = pct(lowExits, lowRows.length);
    const rB = pct(highExits, highRows.length);
    const medFormatted = formatPayValue(payMed, availability.payUnit);
    items.push({
      id: 'pay',
      driver: availability.payUnit === 'lakh' ? 'Annual CTC vs Median' : 'Pay Position vs Median',
      groupA: { label: `Below Median (< ${medFormatted})`, headcount: lowRows.length, exits: lowExits, rate: rA },
      groupB: { label: `At/Above Median (≥ ${medFormatted})`, headcount: highRows.length, exits: highExits, rate: rB },
      rateGapPp: round1(rA - rB),
      available: lowRows.length > 0 && highRows.length > 0,
      note: `Splits records with reported ${availability.payColumnLabel} at median (${medFormatted}).`,
    });
  }

  // 5. Promotion Gap
  if (availability.hasPromotionGap) {
    const longRows = records.filter((r) => r.yearsSincePromotion !== null && r.yearsSincePromotion >= 3);
    const recentRows = records.filter((r) => r.yearsSincePromotion !== null && r.yearsSincePromotion < 3);
    const longExits = longRows.filter((r) => r.attrition).length;
    const recentExits = recentRows.filter((r) => r.attrition).length;
    const rA = pct(longExits, longRows.length);
    const rB = pct(recentExits, recentRows.length);
    items.push({
      id: 'promotionGap',
      driver: 'Promotion Gap (3+ yrs)',
      groupA: { label: '3+ Years Since Promo', headcount: longRows.length, exits: longExits, rate: rA },
      groupB: { label: '< 3 Years Since Promo', headcount: recentRows.length, exits: recentExits, rate: rB },
      rateGapPp: round1(rA - rB),
      available: longRows.length > 0 && recentRows.length > 0,
      note: 'Compares progression waiting intervals of 3+ years vs under 3 years.',
    });
  }

  // 6. Tenure (< 2 yrs vs 2+ yrs)
  if (availability.hasTenure) {
    const earlyRows = records.filter((r) => r.tenureYears !== null && r.tenureYears < 2);
    const tenuredRows = records.filter((r) => r.tenureYears !== null && r.tenureYears >= 2);
    const earlyExits = earlyRows.filter((r) => r.attrition).length;
    const tenuredExits = tenuredRows.filter((r) => r.attrition).length;
    const rA = pct(earlyExits, earlyRows.length);
    const rB = pct(tenuredExits, tenuredRows.length);
    items.push({
      id: 'tenure',
      driver: 'Early Tenure (< 2 yrs)',
      groupA: { label: 'Under 2 Years Tenure', headcount: earlyRows.length, exits: earlyExits, rate: rA },
      groupB: { label: '2+ Years Tenure', headcount: tenuredRows.length, exits: tenuredExits, rate: rB },
      rateGapPp: round1(rA - rB),
      available: earlyRows.length > 0 && tenuredRows.length > 0,
      note: 'Compares onboarding/early-tenure departures with established employees.',
    });
  }

  return items.sort((a, b) => Math.abs(b.rateGapPp) - Math.abs(a.rateGapPp));
}

function buildBusinessQuestions(params: {
  allRecords: EmployeeRecord[];
  filteredRecords: EmployeeRecord[];
  metadata: DatasetMetadata;
  kpis: KpiSummary;
  byDepartment: CohortStat[];
  byJobLevel: CohortStat[];
  byLocation: CohortStat[];
  byTenureBucket: CohortStat[];
  byOvertime: CohortStat[];
  bySatisfaction: CohortStat[];
  byManagerRating: CohortStat[];
  byPayTier: CohortStat[];
  payAnalysis: PayAnalysisSummary;
  byPromotionGap: CohortStat[];
  byPerformance: CohortStat[];
  strongPerformerSummary: StrongPerformerExitSummary;
  payMed: number | null;
}): BusinessQuestionAnswer[] {
  const {
    filteredRecords,
    metadata,
    kpis,
    byDepartment,
    byJobLevel,
    byLocation,
    byTenureBucket,
    byOvertime,
    bySatisfaction,
    byManagerRating,
    byPayTier,
    payAnalysis,
    byPromotionGap,
    byPerformance,
    strongPerformerSummary,
    payMed,
  } = params;
  const { availability } = metadata;
  const emptyGuard = filteredRecords.length === 0;

  // 1. Overall Attrition
  const q1: BusinessQuestionAnswer = {
    id: 'overall-attrition',
    number: 1,
    topic: 'Overall Attrition',
    question: 'What is the overall employee attrition rate across the selected workforce?',
    headlineMetric: emptyGuard ? '0.0%' : `${kpis.attritionRate}%`,
    headlineLabel: `${kpis.employeeExits} exits out of ${kpis.totalHeadcount} employees`,
    available: !emptyGuard,
    answerSummary: emptyGuard
      ? 'No employees match the current filter selection.'
      : `In the active selection of ${kpis.totalHeadcount} employees, ${kpis.employeeExits} employee exits are recorded, producing an overall attrition rate of ${kpis.attritionRate}% (${kpis.totalHeadcount - kpis.employeeExits} active employees retained).`,
    associationDetail:
      kpis.avgTenureLeavers !== null
        ? `Leavers averaged ${kpis.avgTenureLeavers} years at the organization${
            kpis.avgTenureActive !== null ? `, compared with ${kpis.avgTenureActive} years among active employees` : ''
          }.`
        : 'Tenure duration was not available in the loaded dataset for leavers.',
    cohorts: [
      {
        segment: 'Exited Employees',
        headcount: kpis.employeeExits,
        exits: kpis.employeeExits,
        rate: `${kpis.attritionRate}%`,
        extraMetric: kpis.avgTenureLeavers !== null ? `${kpis.avgTenureLeavers} yrs avg tenure` : undefined,
      },
      {
        segment: 'Retained (Active)',
        headcount: kpis.totalHeadcount - kpis.employeeExits,
        exits: 0,
        rate: `${round1(100 - kpis.attritionRate)}%`,
        extraMetric: kpis.avgTenureActive !== null ? `${kpis.avgTenureActive} yrs avg tenure` : undefined,
      },
    ],
    methodNote: 'Computed directly as (Employee Exits / Total Headcount) × 100 for the active filtered slice.',
  };

  // 2. Voluntary Attrition
  const volShare = kpis.employeeExits > 0 ? pct(kpis.voluntaryExits, kpis.employeeExits) : 0;
  const q2: BusinessQuestionAnswer = {
    id: 'voluntary-attrition',
    number: 2,
    topic: 'Voluntary Attrition',
    question: 'How much of total attrition is voluntary versus involuntary?',
    headlineMetric:
      !emptyGuard && availability.hasExitType
        ? `${kpis.voluntaryAttritionRate}%`
        : 'Not in File',
    headlineLabel:
      !emptyGuard && availability.hasExitType
        ? `${kpis.voluntaryExits} voluntary exits (${volShare}% of all exits)`
        : 'Exit type column not provided',
    available: !emptyGuard && availability.hasExitType,
    answerSummary:
      !emptyGuard && availability.hasExitType
        ? `Voluntary resignations account for ${kpis.voluntaryExits} of ${kpis.employeeExits} total exits (${volShare}% share of exits, or ${kpis.voluntaryAttritionRate}% of total headcount). Involuntary exits account for ${kpis.involuntaryExits} cases.`
        : 'The current dataset does not contain a Voluntary/Involuntary exit-type column, so voluntary separation cannot be isolated without assumptions.',
    associationDetail:
      availability.hasExitType && !emptyGuard
        ? 'Tracking voluntary exits separately helps HR focus retention investments on preventable resignations rather than performance or restructuring separations.'
        : 'Map an Exit Type / Attrition Type column on upload to unlock voluntary vs involuntary decomposition.',
    cohorts: availability.hasExitType
      ? [
          {
            segment: 'Voluntary Exits',
            headcount: kpis.totalHeadcount,
            exits: kpis.voluntaryExits,
            rate: `${kpis.voluntaryAttritionRate}%`,
            extraMetric: `${volShare}% of exits`,
          },
          {
            segment: 'Involuntary Exits',
            headcount: kpis.totalHeadcount,
            exits: kpis.involuntaryExits,
            rate: `${pct(kpis.involuntaryExits, kpis.totalHeadcount)}%`,
            extraMetric: `${kpis.employeeExits > 0 ? pct(kpis.involuntaryExits, kpis.employeeExits) : 0}% of exits`,
          },
        ]
      : [],
    methodNote: 'Voluntary rate reflects voluntary departures divided by total filtered headcount.',
  };

  // 3. Departments
  const topDept = byDepartment[0];
  const lowDept = byDepartment[byDepartment.length - 1];
  const q3: BusinessQuestionAnswer = {
    id: 'departments',
    number: 3,
    topic: 'Departments',
    question: 'Which departments show the highest and lowest observed attrition rates?',
    headlineMetric: topDept ? `${topDept.attritionRate}%` : '—',
    headlineLabel: topDept ? `Highest: ${topDept.label} (${topDept.exits}/${topDept.headcount})` : 'No department data',
    available: byDepartment.length > 0,
    answerSummary: topDept
      ? `${topDept.label} shows the highest observed attrition at ${topDept.attritionRate}% (${topDept.exits} exits out of ${topDept.headcount} employees)${
          lowDept && lowDept.label !== topDept.label
            ? `, while ${lowDept.label} shows the lowest at ${lowDept.attritionRate}% (${lowDept.exits}/${lowDept.headcount}).`
            : '.'
        }`
      : 'No department rows found in the active filter.',
    associationDetail:
      topDept && lowDept && byDepartment.length > 1
        ? `This represents a ${round1(topDept.attritionRate - lowDept.attritionRate)} percentage-point spread across departments, signaling localized operational pressures rather than uniform company-wide turnover.`
        : 'Select "All" departments to compare cross-functional spread.',
    cohorts: byDepartment.map((d) => ({
      segment: d.label,
      headcount: d.headcount,
      exits: d.exits,
      rate: `${d.attritionRate}%`,
      extraMetric: d.avgTenureLeavers !== null ? `${d.avgTenureLeavers} yrs leaver tenure` : undefined,
    })),
    methodNote: 'Department figures represent observed associations within each functional unit.',
  };

  // 4. Job Levels
  const sortedLevels = [...byJobLevel].sort((a, b) => b.attritionRate - a.attritionRate);
  const topLevel = sortedLevels[0];
  const lowLevel = sortedLevels[sortedLevels.length - 1];
  const q4: BusinessQuestionAnswer = {
    id: 'job-levels',
    number: 4,
    topic: 'Job Levels',
    question: 'How does attrition vary across job levels and organizational seniority?',
    headlineMetric: topLevel ? `${topLevel.attritionRate}%` : '—',
    headlineLabel: topLevel ? `Highest: ${topLevel.label}` : 'No job level data',
    available: byJobLevel.length > 0,
    answerSummary: topLevel
      ? `${topLevel.label} has the highest observed attrition rate at ${topLevel.attritionRate}% (${topLevel.exits} exits from ${topLevel.headcount} staff)${
          lowLevel && lowLevel.label !== topLevel.label
            ? `, compared with ${lowLevel.attritionRate}% in ${lowLevel.label}.`
            : '.'
        }`
      : 'No job level data available in current slice.',
    associationDetail:
      byJobLevel.length > 1
        ? 'Early-career and frontline levels typically exhibit higher mobility when onboarding support or progression pathways are constrained.'
        : 'Clear the Job Level filter to compare attrition across seniority bands.',
    cohorts: byJobLevel.map((l) => ({
      segment: l.label,
      headcount: l.headcount,
      exits: l.exits,
      rate: `${l.attritionRate}%`,
      extraMetric: l.voluntaryRate !== null ? `${l.voluntaryRate}% voluntary` : undefined,
    })),
    methodNote: 'Sorted in structural seniority order in charts; cohort table lists observed exit rates per level.',
  };

  // 5. Locations
  const topLoc = byLocation[0];
  const lowLoc = byLocation[byLocation.length - 1];
  const q5: BusinessQuestionAnswer = {
    id: 'locations',
    number: 5,
    topic: 'Locations',
    question: 'Are specific office locations experiencing elevated attrition?',
    headlineMetric: topLoc ? `${topLoc.attritionRate}%` : '—',
    headlineLabel: topLoc ? `Highest: ${topLoc.label} (${topLoc.exits} exits)` : 'No location data',
    available: byLocation.length > 0,
    answerSummary: topLoc
      ? `${topLoc.label} records the highest attrition rate at ${topLoc.attritionRate}% (${topLoc.exits} exits of ${topLoc.headcount} employees)${
          lowLoc && lowLoc.label !== topLoc.label
            ? `, whereas ${lowLoc.label} records ${lowLoc.attritionRate}% (${lowLoc.exits}/${lowLoc.headcount}).`
            : '.'
        }`
      : 'No location records in the active slice.',
    associationDetail:
      byLocation.length > 1
        ? 'Location differences often co-occur with local talent market competition, site shift patterns, or department mix concentrated at each hub.'
        : 'Reset the Location filter to evaluate regional differences.',
    cohorts: byLocation.map((loc) => ({
      segment: loc.label,
      headcount: loc.headcount,
      exits: loc.exits,
      rate: `${loc.attritionRate}%`,
      extraMetric: loc.avgTenureLeavers !== null ? `${loc.avgTenureLeavers} yrs leaver tenure` : undefined,
    })),
    methodNote: 'Reflects observed site-level headcount and exit proportions.',
  };

  // 6. Overtime
  const otYes = byOvertime.find((o) => o.label.includes('Yes'));
  const otNo = byOvertime.find((o) => o.label.includes('No'));
  const otGap = otYes && otNo ? round1(otYes.attritionRate - otNo.attritionRate) : 0;
  const q6: BusinessQuestionAnswer = {
    id: 'overtime',
    number: 6,
    topic: 'Overtime',
    question: 'Is overtime workload associated with higher employee attrition?',
    headlineMetric: availability.hasOvertime && otYes ? `${otYes.attritionRate}%` : 'Not in File',
    headlineLabel:
      availability.hasOvertime && otYes && otNo
        ? `vs ${otNo.attritionRate}% standard hours (${otGap >= 0 ? '+' : ''}${otGap} pp)`
        : 'Overtime column not mapped',
    available: availability.hasOvertime && byOvertime.length > 0,
    answerSummary:
      availability.hasOvertime && otYes && otNo
        ? `Employees working overtime show an observed attrition rate of ${otYes.attritionRate}% (${otYes.exits}/${otYes.headcount}), compared with ${otNo.attritionRate}% (${otNo.exits}/${otNo.headcount}) among employees on standard hours—a ${Math.abs(otGap)} percentage-point ${otGap >= 0 ? 'elevation' : 'difference'}.`
        : 'Overtime data is not available in the current uploaded dataset.',
    associationDetail:
      availability.hasOvertime && otYes && otNo
        ? 'This indicates a strong statistical association between extended hours and departures, though workload intensity may also co-occur with specific client-facing roles.'
        : 'Include an OverTime (Yes/No) column to examine workload associations.',
    cohorts: byOvertime.map((o) => ({
      segment: o.label,
      headcount: o.headcount,
      exits: o.exits,
      rate: `${o.attritionRate}%`,
      extraMetric: o.voluntaryRate !== null ? `${o.voluntaryRate}% voluntary` : undefined,
    })),
    methodNote: 'Reports association between overtime status and departure rate; not a causal proof.',
  };

  // 7. Satisfaction
  const satLow = bySatisfaction[0];
  const satHigh = bySatisfaction[bySatisfaction.length - 1];
  const q7: BusinessQuestionAnswer = {
    id: 'satisfaction',
    number: 7,
    topic: 'Satisfaction',
    question: 'How does job satisfaction correlate with observed employee exits?',
    headlineMetric: availability.hasSatisfaction && satLow ? `${satLow.attritionRate}%` : 'Not in File',
    headlineLabel:
      availability.hasSatisfaction && satLow
        ? `Lowest score cohort (${satLow.label})`
        : 'Satisfaction column not mapped',
    available: availability.hasSatisfaction && bySatisfaction.length > 0,
    answerSummary:
      availability.hasSatisfaction && satLow && satHigh
        ? `The lowest satisfaction group (${satLow.label}) records ${satLow.attritionRate}% attrition (${satLow.exits}/${satLow.headcount}), compared with ${satHigh.attritionRate}% (${satHigh.exits}/${satHigh.headcount}) in the highest satisfaction group (${satHigh.label}).`
        : 'Job satisfaction scores are not present in the uploaded dataset.',
    associationDetail:
      availability.hasSatisfaction
        ? 'Satisfaction scores capture aggregate sentiment across role clarity, environment, and workload; monitoring departmental averages helps spot friction early without profiling individuals.'
        : 'Upload a JobSatisfaction column to analyze sentiment-exit patterns.',
    cohorts: bySatisfaction.map((s) => ({
      segment: s.label,
      headcount: s.headcount,
      exits: s.exits,
      rate: `${s.attritionRate}%`,
    })),
    methodNote: 'Aggregated by survey score band; never used to score or single out individual employees.',
  };

  // 8. Manager Rating
  const mgrLow = byManagerRating[0];
  const mgrHigh = byManagerRating[byManagerRating.length - 1];
  const q8: BusinessQuestionAnswer = {
    id: 'manager-rating',
    number: 8,
    topic: 'Manager Rating',
    question: 'What is the association between manager ratings and team attrition?',
    headlineMetric: availability.hasManagerRating && mgrLow ? `${mgrLow.attritionRate}%` : 'Not in File',
    headlineLabel:
      availability.hasManagerRating && mgrLow
        ? `In ${mgrLow.label} cohort`
        : 'Manager rating column not mapped',
    available: availability.hasManagerRating && byManagerRating.length > 0,
    answerSummary:
      availability.hasManagerRating && mgrLow && mgrHigh
        ? `Employees reporting ${mgrLow.label} show ${mgrLow.attritionRate}% attrition (${mgrLow.exits}/${mgrLow.headcount}), versus ${mgrHigh.attritionRate}% (${mgrHigh.exits}/${mgrHigh.headcount}) for ${mgrHigh.label}.`
        : 'Manager rating data is not included in the current dataset.',
    associationDetail:
      availability.hasManagerRating
        ? 'Lower upward manager ratings are frequently associated with higher voluntary exits, pointing toward coaching, 1:1 cadence, and people-leader enablement opportunities.'
        : 'Map a ManagerRating column to analyze leadership feedback associations.',
    cohorts: byManagerRating.map((m) => ({
      segment: m.label,
      headcount: m.headcount,
      exits: m.exits,
      rate: `${m.attritionRate}%`,
    })),
    methodNote: 'Reported strictly at aggregated rating-tier level for systemic leadership support.',
  };

  // 9. Pay & Compensation (Annual CTC)
  const highestPayBand = [...byPayTier].sort((a, b) => b.attritionRate - a.attritionRate)[0];
  const lowestPayBand = [...byPayTier].sort((a, b) => a.attritionRate - b.attritionRate)[0];
  const payUnitLabel = payAnalysis.unit === 'lakh' ? 'Annual CTC (Lakh)' : 'Compensation';
  const hasLeaverAndStayerAvg =
    payAnalysis.avgLeavers !== null && payAnalysis.avgStayed !== null;

  const avgLeaversStr =
    payAnalysis.avgLeavers !== null
      ? formatPayValue(payAnalysis.avgLeavers, payAnalysis.unit)
      : 'N/A';
  const avgStayedStr =
    payAnalysis.avgStayed !== null
      ? formatPayValue(payAnalysis.avgStayed, payAnalysis.unit)
      : 'N/A';

  const q9HeadlineMetric =
    payAnalysis.available && hasLeaverAndStayerAvg
      ? `${avgLeaversStr} vs ${avgStayedStr}`
      : payAnalysis.available && highestPayBand
      ? `${highestPayBand.attritionRate}%`
      : 'Not in File';

  const q9HeadlineLabel =
    payAnalysis.available && hasLeaverAndStayerAvg && payAnalysis.avgDiffPct !== null
      ? `Leavers avg vs Stayed avg (${payAnalysis.avgDiffPct >= 0 ? '+' : ''}${payAnalysis.avgDiffPct}%)`
      : payAnalysis.available && payMed !== null
      ? `Overall median ${formatPayValue(payMed, payAnalysis.unit)}`
      : `${payAnalysis.columnLabel} column not mapped`;

  const q9AnswerSummary = (() => {
    if (!payAnalysis.available) {
      return `Compensation data (${payAnalysis.columnLabel}) is not available or contains no valid numeric entries in the active selection. Missing values are never estimated.`;
    }
    const parts: string[] = [];
    if (hasLeaverAndStayerAvg && payAnalysis.avgDiff !== null && payAnalysis.avgDiffPct !== null) {
      const direction =
        payAnalysis.avgDiff < 0 ? 'lower' : payAnalysis.avgDiff > 0 ? 'higher' : 'identical';
      parts.push(
        `Employees who left averaged ${avgLeaversStr} (n=${payAnalysis.leaversCount}) compared with ${avgStayedStr} (n=${payAnalysis.stayedCount}) for employees who stayed—${Math.abs(payAnalysis.avgDiffPct)}% ${direction} on average.`
      );
    } else if (payAnalysis.avgStayed !== null) {
      parts.push(
        `Active employees average ${avgStayedStr} (n=${payAnalysis.stayedCount}), with ${payAnalysis.leaversCount} exited employees having recorded salary values in this filtered view.`
      );
    }
    if (highestPayBand && lowestPayBand && byPayTier.length > 1) {
      parts.push(
        `Across salary bands, attrition peaks in the ${highestPayBand.label} band at ${highestPayBand.attritionRate}% (${highestPayBand.exits}/${highestPayBand.headcount}) versus ${lowestPayBand.attritionRate}% (${lowestPayBand.exits}/${lowestPayBand.headcount}) in ${lowestPayBand.label}.`
      );
    } else if (highestPayBand) {
      parts.push(
        `In the ${highestPayBand.label} band, observed attrition is ${highestPayBand.attritionRate}% (${highestPayBand.exits}/${highestPayBand.headcount}).`
      );
    }
    return parts.join(' ');
  })();

  const q9AssociationDetail = payAnalysis.available
    ? `Overall median ${payUnitLabel} is ${
        payAnalysis.medianOverall !== null
          ? formatPayValue(payAnalysis.medianOverall, payAnalysis.unit)
          : '—'
      }${
        payAnalysis.medianLeavers !== null && payAnalysis.medianStayed !== null
          ? ` (leavers median ${formatPayValue(payAnalysis.medianLeavers, payAnalysis.unit)} vs stayers median ${formatPayValue(payAnalysis.medianStayed, payAnalysis.unit)})`
          : ''
      }.${
        payAnalysis.missingCount > 0
          ? ` ${payAnalysis.missingCount} record(s) with blank salary were excluded without estimation.`
          : ''
      } Because compensation scales with seniority, review pay bands alongside Job Level before concluding pay alone drives exits.`
    : 'Map Annual_CTC_Lakh (or another salary column) during upload to evaluate salary bands and leaver vs stayer compensation.';

  const q9: BusinessQuestionAnswer = {
    id: 'pay',
    number: 9,
    topic: 'Pay & Compensation',
    question:
      payAnalysis.unit === 'lakh'
        ? 'How does Annual CTC (Lakh) associate with attrition, and how do leavers compare with stayers?'
        : 'Are lower compensation bands associated with higher employee departures?',
    headlineMetric: q9HeadlineMetric,
    headlineLabel: q9HeadlineLabel,
    available: payAnalysis.available && byPayTier.length > 0,
    answerSummary: q9AnswerSummary,
    associationDetail: q9AssociationDetail,
    cohorts: [
      ...(payAnalysis.available
        ? [
            {
              segment: 'Average CTC — Left vs Stayed',
              headcount: payAnalysis.validCount,
              exits: payAnalysis.leaversCount,
              rate: hasLeaverAndStayerAvg
                ? `${avgLeaversStr} vs ${avgStayedStr}`
                : avgLeaversStr !== 'N/A'
                ? avgLeaversStr
                : avgStayedStr,
              extraMetric:
                payAnalysis.avgDiffPct !== null
                  ? `${payAnalysis.avgDiffPct >= 0 ? '+' : ''}${payAnalysis.avgDiffPct}% diff`
                  : undefined,
            },
          ]
        : []),
      ...byPayTier.map((p) => ({
        segment: `Salary Band: ${p.label}`,
        headcount: p.headcount,
        exits: p.exits,
        rate: `${p.attritionRate}%`,
        extraMetric:
          p.voluntaryRate !== null ? `${p.voluntaryRate}% voluntary` : undefined,
      })),
    ],
    methodNote: `Computed strictly from non-missing ${payAnalysis.columnLabel} values (${payAnalysis.validCount} valid rows${
      payAnalysis.missingCount > 0 ? `, ${payAnalysis.missingCount} missing excluded` : ''
    }).`,
  };

  // 10. Tenure
  const sortedTenureRisk = [...byTenureBucket].sort((a, b) => b.attritionRate - a.attritionRate);
  const peakTenure = sortedTenureRisk[0];
  const q10: BusinessQuestionAnswer = {
    id: 'tenure',
    number: 10,
    topic: 'Tenure',
    question: 'At what tenure stages do employees leave most frequently?',
    headlineMetric:
      availability.hasTenure && kpis.avgTenureLeavers !== null
        ? `${kpis.avgTenureLeavers} yrs`
        : 'Not in File',
    headlineLabel: peakTenure ? `Peak cohort: ${peakTenure.label} (${peakTenure.attritionRate}%)` : 'Tenure column not mapped',
    available: availability.hasTenure && byTenureBucket.length > 0,
    answerSummary:
      availability.hasTenure && peakTenure
        ? `Leavers average ${kpis.avgTenureLeavers ?? '—'} years of company tenure. The highest exit concentration appears in the ${peakTenure.label} cohort at ${peakTenure.attritionRate}% (${peakTenure.exits} exits out of ${peakTenure.headcount} employees).`
        : 'Tenure (Years at Company) is not available in the current uploaded file.',
    associationDetail:
      availability.hasTenure
        ? 'Elevated attrition under 2 years typically highlights onboarding, role-expectation alignment, and early manager integration gaps; mid-tenure peaks suggest career ceiling effects.'
        : 'Map TenureYears / YearsAtCompany to view tenure-cohort curves.',
    cohorts: byTenureBucket.map((t) => ({
      segment: t.label,
      headcount: t.headcount,
      exits: t.exits,
      rate: `${t.attritionRate}%`,
    })),
    methodNote: 'Tenure buckets group employees by completed years of organizational service.',
  };

  // 11. Promotion Gap
  const sortedPromo = [...byPromotionGap].sort((a, b) => b.attritionRate - a.attritionRate);
  const peakPromo = sortedPromo[0];
  const recentPromo = byPromotionGap[0];
  const q11: BusinessQuestionAnswer = {
    id: 'promotion-gap',
    number: 11,
    topic: 'Promotion Gap',
    question: 'Does a longer gap since last promotion associate with higher attrition?',
    headlineMetric: availability.hasPromotionGap && peakPromo ? `${peakPromo.attritionRate}%` : 'Not in File',
    headlineLabel: peakPromo ? `Peak in ${peakPromo.label} wait cohort` : 'Promotion gap column not mapped',
    available: availability.hasPromotionGap && byPromotionGap.length > 0,
    answerSummary:
      availability.hasPromotionGap && peakPromo && recentPromo
        ? `Employees in the ${peakPromo.label} since-last-promotion cohort exhibit ${peakPromo.attritionRate}% attrition (${peakPromo.exits}/${peakPromo.headcount}), compared with ${recentPromo.attritionRate}% (${recentPromo.exits}/${recentPromo.headcount}) among those promoted within ${recentPromo.label}.`
        : 'Years Since Last Promotion is not available in the current dataset.',
    associationDetail:
      availability.hasPromotionGap
        ? 'Extended time without role progression or skill-level recognition frequently co-occurs with mid-tenure voluntary resignations.'
        : 'Map YearsSinceLastPromotion to analyze progression stagnation risks.',
    cohorts: byPromotionGap.map((p) => ({
      segment: p.label,
      headcount: p.headcount,
      exits: p.exits,
      rate: `${p.attritionRate}%`,
    })),
    methodNote: 'Compares attrition across elapsed years since an employee’s most recent promotion.',
  };

  // 12. Strong Performers Leaving & Exit Reasons
  const strongCohort = byPerformance.find((p) => p.label.startsWith('Strong Performer'));
  const stdCohort = byPerformance.find((p) => p.label.startsWith('Standard Performer'));
  const strongShareOfExits =
    strongCohort && kpis.employeeExits > 0 ? pct(strongCohort.exits, kpis.employeeExits) : 0;

  const topReasonText = (() => {
    if (!strongPerformerSummary.available || strongPerformerSummary.exits === 0) return '';
    if (strongPerformerSummary.reasonSource === 'exitReason' && strongPerformerSummary.reasons.length > 0) {
      const top2 = strongPerformerSummary.reasons
        .slice(0, 2)
        .map((r) => `${r.label} (${r.count}, ${r.sharePct}%)`)
        .join(' and ');
      return ` Leading recorded exit reasons among departing strong performers are ${top2}.`;
    }
    if (strongPerformerSummary.reasonSource === 'exitType') {
      return ` Of these ${strongPerformerSummary.exits} departures, ${strongPerformerSummary.voluntaryExits} were voluntary (${pct(
        strongPerformerSummary.voluntaryExits,
        strongPerformerSummary.exits
      )}%) and ${strongPerformerSummary.involuntaryExits} were involuntary; no separate descriptive Exit Reason column is mapped in this file.`;
    }
    if (strongPerformerSummary.reasonSource === 'associatedFactors' && strongPerformerSummary.reasons.length > 0) {
      const top2 = strongPerformerSummary.reasons
        .slice(0, 2)
        .map((r) => `${r.label} (${r.count}/${strongPerformerSummary.exits})`)
        .join(' and ');
      return ` No descriptive Exit Reason column is mapped; co-occurring risk attributes among these leavers include ${top2}.`;
    }
    return ' No Exit Type or Exit Reason column is mapped in this dataset.';
  })();

  const q12: BusinessQuestionAnswer = {
    id: 'strong-performers',
    number: 12,
    topic: 'Strong Performers Leaving',
    question: 'Are strong performers (performance rating 4 or 5) leaving, and what are their exit types and reasons?',
    headlineMetric:
      availability.hasPerformance && strongCohort ? `${strongCohort.exits} exits` : 'Not in File',
    headlineLabel:
      availability.hasPerformance && strongCohort
        ? `${strongCohort.attritionRate}% rate · ${strongShareOfExits}% of all exits`
        : 'Performance rating column not mapped',
    available: availability.hasPerformance && byPerformance.length > 0,
    answerSummary:
      availability.hasPerformance && strongCohort
        ? `${strongCohort.exits > 0 ? 'Yes' : 'No'}: ${strongCohort.exits} strong performers (rating ≥ ${availability.strongPerformerThreshold}/${availability.performanceMax}) departed out of ${strongCohort.headcount} high performers (${strongCohort.attritionRate}% attrition rate), representing ${strongShareOfExits}% of total exits in this view.${topReasonText}`
        : 'Performance rating is not available in the current uploaded dataset.',
    associationDetail:
      availability.hasPerformance && strongCohort
        ? `${
            stdCohort
              ? `Standard performers exited at ${stdCohort.attritionRate}% (${stdCohort.exits}/${stdCohort.headcount}). `
              : ''
          }Retaining high-performing talent requires structural career pathways, competitive compensation bands, and workload balance—never punitive individual tracking.`
        : 'Map PerformanceRating to quantify regrettable high-performer attrition and exit reasons.',
    cohorts: [
      ...byPerformance.map((p) => ({
        segment: p.label,
        headcount: p.headcount,
        exits: p.exits,
        rate: `${p.attritionRate}%`,
        extraMetric: p.voluntaryRate !== null ? `${p.voluntaryRate}% voluntary` : undefined,
      })),
      ...strongPerformerSummary.reasons.map((r) => ({
        segment:
          strongPerformerSummary.reasonSource === 'exitReason'
            ? `Strong Performer Reason: ${r.label}`
            : strongPerformerSummary.reasonSource === 'exitType'
            ? `Strong Performer Exit Type: ${r.label}`
            : `Strong Performer Factor: ${r.label}`,
        headcount: strongPerformerSummary.exits,
        exits: r.count,
        rate: `${r.sharePct}%`,
        extraMetric:
          strongPerformerSummary.reasonSource === 'exitReason'
            ? 'Share of strong exits'
            : strongPerformerSummary.reasonSource === 'exitType'
            ? 'Recorded separation type'
            : 'Co-occurring factor',
      })),
    ],
    methodNote:
      'Aggregates strong performers (rating ≥ 4 on 5-point scale) and their exact recorded exit types/reasons without inventing missing interview notes.',
  };

  return [q1, q2, q3, q4, q5, q6, q7, q8, q9, q10, q11, q12];
}

function buildStoryDesk(params: {
  isDemo: boolean;
  sourceName: string;
  scopeLabel: string;
  kpis: KpiSummary;
  byDepartment: CohortStat[];
  byJobLevel: CohortStat[];
  byLocation: CohortStat[];
  byTenureBucket: CohortStat[];
  byPerformance: CohortStat[];
  driverComparisons: DriverComparisonItem[];
  availability: DatasetMetadata['availability'];
}): StoryDeskContent {
  const {
    isDemo,
    sourceName,
    scopeLabel,
    kpis,
    byDepartment,
    byJobLevel,
    byLocation,
    byTenureBucket,
    byPerformance,
    driverComparisons,
    availability,
  } = params;

  if (kpis.totalHeadcount === 0) {
    return {
      isDemo,
      sourceName,
      scopeLabel,
      contextParagraphs: ['No employee records match the current filter criteria.'],
      insightPoints: [],
      recommendedActionSummary: 'Reset one or more active filters to view Context, Insight, and Recommended Action.',
      ethicalGuardrails: [
        'All findings are computed exclusively from loaded records with zero fabricated metrics.',
        'Patterns represent observed statistical associations, not proven cause-and-effect.',
        'Demographic attributes (age, gender) and individual employee risk scoring are excluded.',
      ],
    };
  }

  const topDept = byDepartment[0];
  const lowDept = byDepartment[byDepartment.length - 1];
  const topDriver = driverComparisons.find((d) => d.available);
  const secondDriver = driverComparisons.filter((d) => d.available)[1];
  const peakTenure = [...byTenureBucket].sort((a, b) => b.attritionRate - a.attritionRate)[0];
  const strongCohort = byPerformance.find((p) => p.label.startsWith('Strong Performer'));
  const sortedLevels = [...byJobLevel].sort((a, b) => b.attritionRate - a.attritionRate);
  const topLevel = sortedLevels[0];
  const topLoc = byLocation[0];

  const sourceBanner = isDemo
    ? `Illustrative Demo View (${sourceName})`
    : `Uploaded Dataset Findings (${sourceName})`;

  const contextParagraphs = [
    `${sourceBanner}: Within the selected scope (${scopeLabel}), the workforce comprises ${kpis.totalHeadcount} employees, of whom ${kpis.employeeExits} departed—yielding an overall attrition rate of ${kpis.attritionRate}%${
      availability.hasExitType && kpis.voluntaryAttritionRate !== null
        ? ` (${kpis.voluntaryExits} voluntary exits, or ${kpis.voluntaryAttritionRate}% voluntary attrition; ${kpis.involuntaryExits} involuntary)`
        : ''
    }.`,
    kpis.avgTenureLeavers !== null
      ? `Departing employees averaged ${kpis.avgTenureLeavers} years of tenure${
          kpis.avgTenureActive !== null ? ` compared to ${kpis.avgTenureActive} years for active employees` : ''
        }, indicating how early or mid-career mobility affects institutional continuity.`
      : `Structural slicing across departments, job levels, and locations highlights where attrition pressure is concentrated.`,
  ];

  const insightPoints: StoryDeskContent['insightPoints'] = [];

  if (topDept) {
    insightPoints.push({
      title: 'Structural Concentration by Function & Level',
      detail:
        byDepartment.length > 1 && lowDept
          ? `${topDept.label} exhibits the highest observed attrition at ${topDept.attritionRate}% (${topDept.exits}/${topDept.headcount}), outpacing ${lowDept.label} (${lowDept.attritionRate}%) by ${round1(topDept.attritionRate - lowDept.attritionRate)} percentage points.${
              topLevel ? ` Across seniority, ${topLevel.label} shows the highest exit rate (${topLevel.attritionRate}%).` : ''
            }`
          : `Within ${topDept.label}, attrition stands at ${topDept.attritionRate}% (${topDept.exits}/${topDept.headcount})${
              topLevel ? `, with ${topLevel.label} recording ${topLevel.attritionRate}%` : ''
            }${topLoc ? ` and ${topLoc.label} at ${topLoc.attritionRate}%` : ''}.`,
      metricBadge: `${topDept.attritionRate}% peak dept rate`,
    });
  }

  if (topDriver) {
    insightPoints.push({
      title: `Primary Associated Factor: ${topDriver.driver}`,
      detail: `${topDriver.groupA.label} shows an observed attrition rate of ${topDriver.groupA.rate}% (${topDriver.groupA.exits}/${topDriver.groupA.headcount}), compared with ${topDriver.groupB.rate}% (${topDriver.groupB.exits}/${topDriver.groupB.headcount}) in ${topDriver.groupB.label}—an observed gap of ${topDriver.rateGapPp >= 0 ? '+' : ''}${topDriver.rateGapPp} percentage points.${
        secondDriver
          ? ` Secondary association appears in ${secondDriver.driver} (${secondDriver.groupA.rate}% vs ${secondDriver.groupB.rate}%).`
          : ''
      }`,
      metricBadge: `${topDriver.rateGapPp >= 0 ? '+' : ''}${topDriver.rateGapPp} pp gap`,
    });
  }

  if (peakTenure || strongCohort) {
    const parts: string[] = [];
    if (peakTenure) {
      parts.push(
        `Peak departures cluster in the ${peakTenure.label} tenure band (${peakTenure.attritionRate}%, ${peakTenure.exits}/${peakTenure.headcount})`
      );
    }
    if (strongCohort) {
      const share = kpis.employeeExits > 0 ? pct(strongCohort.exits, kpis.employeeExits) : 0;
      parts.push(
        `${strongCohort.exits} strong performers exited (${strongCohort.attritionRate}% rate, ${share}% of all exits)`
      );
    }
    insightPoints.push({
      title: 'Tenure Window & Talent Impact',
      detail: `${parts.join('. ')}. These patterns reflect group-level associations rather than isolated individual causes.`,
      metricBadge: peakTenure ? `${peakTenure.label} peak` : `${strongCohort?.exits ?? 0} strong exits`,
    });
  }

  const recommendedActionSummary = topDriver
    ? `Focus structural retention interventions on ${topDept ? topDept.label : 'high-attrition cohorts'} and ${
        topLevel ? topLevel.label : 'affected role tiers'
      }, prioritizing ${topDriver.driver.toLowerCase()}${
        secondDriver ? ` alongside ${secondDriver.driver.toLowerCase()}` : ''
      }. Implement team-level policy changes with measurable 90- and 180-day indicators rather than employee-level risk scoring.`
    : `Prioritize structured exit interviews and workload/progression audits in ${
        topDept ? topDept.label : 'the highest-attrition cohorts'
      } to address structural drivers behind the ${kpis.attritionRate}% observed exit rate.`;

  return {
    isDemo,
    sourceName,
    scopeLabel,
    contextParagraphs,
    insightPoints,
    recommendedActionSummary,
    ethicalGuardrails: [
      isDemo
        ? 'Illustrative Demo Notice: Figures shown come from synthetic sample data for demonstration until a university dataset is uploaded.'
        : `Source Integrity: All metrics are computed directly from "${sourceName}" with no fabricated findings.`,
      'Association vs. Causation: Cohort differences highlight observed statistical associations, not proven single causes.',
      'Fairness & Privacy: Age and gender are excluded from evaluation, and recommendations never target or penalize individual employees.',
    ],
  };
}

function buildActionRecommendations(params: {
  kpis: KpiSummary;
  byDepartment: CohortStat[];
  byJobLevel: CohortStat[];
  byTenureBucket: CohortStat[];
  byPerformance: CohortStat[];
  driverComparisons: DriverComparisonItem[];
  availability: DatasetMetadata['availability'];
  isDemo: boolean;
}): RecommendedActionPlan[] {
  const {
    kpis,
    byDepartment,
    byJobLevel,
    byTenureBucket,
    byPerformance,
    driverComparisons,
    availability,
  } = params;

  if (kpis.totalHeadcount === 0) return [];

  const topDept = byDepartment[0];
  const topLevel = [...byJobLevel].sort((a, b) => b.attritionRate - a.attritionRate)[0];
  const peakTenure = [...byTenureBucket].sort((a, b) => b.attritionRate - a.attritionRate)[0];
  const strongCohort = byPerformance.find((p) => p.label.startsWith('Strong Performer'));

  const driverMap = new Map(driverComparisons.map((d) => [d.id, d]));
  const ot = driverMap.get('overtime');
  const mgr = driverMap.get('managerRating');
  const sat = driverMap.get('satisfaction');
  const promo = driverMap.get('promotionGap');
  const pay = driverMap.get('pay');
  const tenure = driverMap.get('tenure');

  const candidates: Array<{ score: number; plan: RecommendedActionPlan }> = [];

  if (ot && ot.available && ot.rateGapPp > 0) {
    const targetRate = Math.max(5, round1(ot.groupA.rate * 0.7));
    const otShare = pct(ot.groupA.headcount, ot.groupA.headcount + ot.groupB.headcount);
    candidates.push({
      score: ot.rateGapPp + 5,
      plan: {
        id: 'action-workload',
        priority: 'Priority 1',
        title: 'Rebalance Peak Overtime & Shift Capacity',
        targetCohort: `${topDept ? topDept.label : 'High-Overtime Functions'} (${ot.groupA.headcount} employees logging overtime)`,
        identifiedProblem: `Sustained overtime exposure is concentrated in ${topDept ? topDept.label : 'frontline delivery teams'} and is associated with elevated preventable exits.`,
        supportingData: `Overtime cohorts record ${ot.groupA.rate}% attrition (${ot.groupA.exits}/${ot.groupA.headcount}) vs ${ot.groupB.rate}% (${ot.groupB.exits}/${ot.groupB.headcount}) on standard hours (+${ot.rateGapPp} pp gap; ${otShare}% of slice logging overtime).`,
        recommendedAction: 'Deploy team-level overtime threshold triggers, cross-trained float capacity during peak cycles, and mandatory compensatory recovery time.',
        observedAssociation: `Overtime cohorts show ${ot.groupA.rate}% attrition vs ${ot.groupB.rate}% for standard hours (+${ot.rateGapPp} pp gap).`,
        actionSteps: [
          'Introduce monthly overtime threshold alerts at team/department level to trigger temporary workload redistribution.',
          'Deploy cross-trained float capacity or automated workflow handoffs during peak quarter-end cycles.',
          'Institute mandatory compensatory recovery days following sustained overtime weeks.',
        ],
        owner: 'Department Heads & HR Operations',
        timeframe: '30 / 90 / 180 Days',
        milestones: {
          day30: `Audit overtime rosters across ${topDept ? topDept.label : 'priority units'} and cap chronic OT weeks.`,
          day90: 'Deploy cross-trained float pools and cut overtime headcount share by ≥ 15%.',
          day180: `Bring overtime cohort attrition down from ${ot.groupA.rate}% toward ≤ ${targetRate}%.`,
        },
        successMeasurement: `Quarterly tracking of overtime cohort exit rate (${ot.groupA.rate}% → ≤ ${targetRate}%) and team overtime exposure share (${otShare}% → -25% relative reduction).`,
        successIndicators: [
          {
            indicator: 'Overtime cohort attrition rate',
            currentBaseline: `${ot.groupA.rate}%`,
            targetGoal: `≤ ${targetRate}% within 180 days`,
          },
          {
            indicator: 'Share of workforce logging sustained overtime',
            currentBaseline: `${otShare}%`,
            targetGoal: 'Reduce by ≥ 25% in target units',
          },
        ],
      },
    });
  }

  if (mgr && mgr.available && mgr.rateGapPp > 0) {
    const targetRate = Math.max(5, round1(mgr.groupA.rate * 0.72));
    const higherPct = pct(mgr.groupB.headcount, mgr.groupA.headcount + mgr.groupB.headcount);
    candidates.push({
      score: mgr.rateGapPp + 3,
      plan: {
        id: 'action-manager',
        priority: 'Priority 1',
        title: 'Launch People-Manager Coaching & 1:1 Cadence',
        targetCohort: `Teams & Supervisors across ${topDept ? topDept.label : 'All Departments'} (aggregated rating tiers)`,
        identifiedProblem: `Teams reporting lower upward manager ratings experience disproportionately higher voluntary attrition and weaker retention stability.`,
        supportingData: `Lower manager-rating cohorts (${mgr.groupA.label}) show ${mgr.groupA.rate}% attrition (${mgr.groupA.exits}/${mgr.groupA.headcount}) vs ${mgr.groupB.rate}% (${mgr.groupB.exits}/${mgr.groupB.headcount}) in ${mgr.groupB.label} (+${mgr.rateGapPp} pp gap).`,
        recommendedAction: 'Institutionalize bi-weekly structured 1:1 check-ins, first-time manager coaching workshops, and quarterly department climate pulses.',
        observedAssociation: `Teams with lower manager ratings (${mgr.groupA.label}) exhibit ${mgr.groupA.rate}% attrition vs ${mgr.groupB.rate}% in ${mgr.groupB.label}.`,
        actionSteps: [
          'Mandate structured bi-weekly 1:1 check-ins focused on workload clarity, blockers, and skill growth.',
          'Provide upward-feedback coaching workshops and peer mentoring for first-time people managers.',
          'Track aggregated team climate pulse trends quarterly at department level (never punitive individual scoring).',
        ],
        owner: 'Talent Development & HR Business Partners',
        timeframe: '30 / 90 / 180 Days',
        milestones: {
          day30: 'Enroll people managers in priority units into coaching cohorts and launch bi-weekly 1:1 templates.',
          day90: 'Achieve ≥ 85% 1:1 cadence adherence and run first mid-program upward pulse check.',
          day180: `Reduce lower manager-rating cohort attrition from ${mgr.groupA.rate}% to ≤ ${targetRate}%.`,
        },
        successMeasurement: `Semi-annual upward manager support index (${higherPct}% → ≥ 80%) paired with cohort attrition delta in priority departments.`,
        successIndicators: [
          {
            indicator: 'Attrition rate in lower manager-rating cohort',
            currentBaseline: `${mgr.groupA.rate}%`,
            targetGoal: `≤ ${targetRate}% in 180 days`,
          },
          {
            indicator: 'Upward manager effectiveness pulse score',
            currentBaseline: `${higherPct}% higher-rated`,
            targetGoal: '≥ 80% positive manager support index',
          },
        ],
      },
    });
  }

  if ((promo && promo.available && promo.rateGapPp > 0) || (strongCohort && strongCohort.exits > 0)) {
    const promoRate = promo && promo.available ? promo.groupA.rate : strongCohort?.attritionRate ?? kpis.attritionRate;
    const targetRate = Math.max(4, round1(promoRate * 0.7));
    const baselineDesc = promo && promo.available
      ? `${promo.groupA.rate}% attrition (${promo.groupA.exits}/${promo.groupA.headcount}) at 3+ yrs promotion gap vs ${promo.groupB.rate}% for <3 yrs`
      : `${strongCohort?.exits ?? 0} strong performers exited (${strongCohort?.attritionRate ?? 0}% rate)`;
    candidates.push({
      score: (promo?.rateGapPp ?? 6) + 2,
      plan: {
        id: 'action-progression',
        priority: 'Priority 2',
        title: 'Establish Transparent Career Pathways & Progression Reviews',
        targetCohort: `${topLevel ? topLevel.label : 'Mid-Tenure'} & Strong Performers (${
          promo ? `${promo.groupA.headcount} at 3+ yr wait` : `${strongCohort?.headcount ?? 0} strong performers`
        })`,
        identifiedProblem: 'Extended time in the same role without transparent growth milestones is driving regrettable exits among experienced staff and strong performers.',
        supportingData: `${baselineDesc}${strongCohort ? `; strong performers represent ${strongCohort.exits} departures (${strongCohort.attritionRate}% tier exit rate)` : ''}.`,
        recommendedAction: 'Publish role-level competency rubrics, decouple semi-annual career growth reviews from annual pay cycles, and create internal mobility tracks.',
        observedAssociation: promo && promo.available
          ? `3+ year promotion gaps are associated with ${promo.groupA.rate}% attrition vs ${promo.groupB.rate}% for recent promotions${
              strongCohort ? `; ${strongCohort.exits} strong performers exited` : ''
            }.`
          : `${strongCohort?.exits ?? 0} strong performers exited (${strongCohort?.attritionRate ?? 0}% rate), signaling regrettable high-performer loss.`,
        actionSteps: [
          'Publish transparent competency rubrics and lateral mobility tracks for roles with 24+ months in grade.',
          'Conduct semi-annual career-growth conversations separate from annual compensation appraisals.',
          'Introduce project-lead stretch assignments and micro-recognition milestones between formal promotions.',
        ],
        owner: 'Total Rewards & Talent Management',
        timeframe: '30 / 90 / 180 Days',
        milestones: {
          day30: 'Publish role progression matrices and flag cohorts with 24+ months since last promotion.',
          day90: 'Complete mid-cycle career development reviews and launch internal job-posting priority.',
          day180: `Cut 3+ yr wait / high-performer exit rate from ${promoRate}% to ≤ ${targetRate}% and hit ≥ 30% internal fills.`,
        },
        successMeasurement: `Tracked via internal mobility fill rate (≥ 30% of L2–L3 openings) and attrition reduction in 3+ year promotion-gap and strong-performer cohorts.`,
        successIndicators: [
          {
            indicator: promo && promo.available ? 'Attrition in 3+ yr promotion-gap cohort' : 'Strong-performer attrition rate',
            currentBaseline: `${promo && promo.available ? promo.groupA.rate : strongCohort?.attritionRate ?? kpis.attritionRate}%`,
            targetGoal: `≤ ${targetRate}% within 180 days`,
          },
          {
            indicator: 'Internal role mobility / progression fill rate',
            currentBaseline: 'Baseline captured at Day 30',
            targetGoal: '≥ 30% of L2–L3 openings filled internally',
          },
        ],
      },
    });
  }

  if (pay && pay.available && pay.rateGapPp > 0) {
    const targetRate = Math.max(5, round1(pay.groupA.rate * 0.75));
    candidates.push({
      score: pay.rateGapPp + 1,
      plan: {
        id: 'action-comp',
        priority: 'Priority 2',
        title: 'Conduct Role-Benchmarked Pay Band Calibration',
        targetCohort: `${topLevel ? topLevel.label : 'Entry & Mid-Level Bands'} below cohort median`,
        identifiedProblem: 'Employees positioned in lower compensation bands relative to cohort medians exhibit elevated departure pressure.',
        supportingData: `Below-median CTC cohorts record ${pay.groupA.rate}% attrition (${pay.groupA.exits}/${pay.groupA.headcount}) vs ${pay.groupB.rate}% (${pay.groupB.exits}/${pay.groupB.headcount}) at/above median (+${pay.rateGapPp} pp gap).`,
        recommendedAction: 'Audit compa-ratios by job level and city hub to correct pay compression and communicate total rewards value transparently.',
        observedAssociation: `Employees below the slice median pay show ${pay.groupA.rate}% attrition vs ${pay.groupB.rate}% at or above median (+${pay.rateGapPp} pp gap).`,
        actionSteps: [
          'Audit market compa-ratios per job level and location to eliminate below-band compression.',
          'Tie variable retention milestones or skills allowances to high-demand roles experiencing market poaching.',
          'Communicate total rewards structure clearly during onboarding and annual review cycles.',
        ],
        owner: 'Compensation & Benefits + Finance',
        timeframe: '30 / 90 / 180 Days',
        milestones: {
          day30: 'Complete salary-band compa-ratio audit across all locations and job levels.',
          day90: 'Approve targeted band-compression adjustments for roles below 0.85 market median.',
          day180: `Reduce below-median cohort attrition from ${pay.groupA.rate}% toward ≤ ${targetRate}%.`,
        },
        successMeasurement: `Post-calibration attrition rate in lower CTC bands (${pay.groupA.rate}% → ≤ ${targetRate}%) and 0% critical roles below 0.85 compa-ratio.`,
        successIndicators: [
          {
            indicator: 'Attrition in below-median pay cohort',
            currentBaseline: `${pay.groupA.rate}%`,
            targetGoal: `≤ ${targetRate}% post-calibration`,
          },
          {
            indicator: 'Employees below 0.85 market compa-ratio',
            currentBaseline: 'Audit at Day 30',
            targetGoal: '0% in critical high-attrition roles',
          },
        ],
      },
    });
  }

  if ((tenure && tenure.available && tenure.rateGapPp > 0) || (sat && sat.available && sat.rateGapPp > 0)) {
    const baseRate = tenure && tenure.available ? tenure.groupA.rate : sat?.groupA.rate ?? kpis.attritionRate;
    const targetRate = Math.max(5, round1(baseRate * 0.72));
    const dataStr =
      tenure && tenure.available
        ? `Under-2-year tenure staff exit at ${tenure.groupA.rate}% (${tenure.groupA.exits}/${tenure.groupA.headcount}) vs ${tenure.groupB.rate}% for 2+ yr staff (+${tenure.rateGapPp} pp gap)${
            sat && sat.available ? `; lower satisfaction shows ${sat.groupA.rate}% exits` : ''
          }.`
        : `Lower satisfaction cohorts record ${sat?.groupA.rate ?? kpis.attritionRate}% attrition vs ${sat?.groupB.rate ?? 0}% in higher satisfaction cohorts.`;
    candidates.push({
      score: Math.max(tenure?.rateGapPp ?? 0, sat?.rateGapPp ?? 0),
      plan: {
        id: 'action-onboarding',
        priority: 'Priority 3',
        title: 'Strengthen 30-60-90 Day Onboarding & Role-Expectation Alignment',
        targetCohort: `${peakTenure ? peakTenure.label : 'Early-Tenure'} hires across ${topDept ? topDept.label : 'Priority Hubs'}`,
        identifiedProblem: 'Early-tenure employees and lower-satisfaction cohorts are exiting before reaching full productivity, signaling onboarding and role-fit friction.',
        supportingData: dataStr,
        recommendedAction: 'Standardize 30-60-90 day onboarding milestones with peer buddies, confidential 45/90-day cohort surveys, and realistic job previews.',
        observedAssociation: dataStr,
        actionSteps: [
          'Standardize 30-60-90 day role clarity milestones and peer buddy pairing for every new joiner.',
          'Run confidential 45-day and 90-day onboarding experience surveys aggregated at cohort level.',
          'Align recruiting job previews with day-to-day shift and KPI realities to reduce early expectation mismatch.',
        ],
        owner: 'Talent Acquisition & People Experience',
        timeframe: '30 / 90 / 180 Days',
        milestones: {
          day30: 'Roll out standardized 30-60-90 role clarity checklists and peer buddy matching.',
          day90: 'Achieve ≥ 85% favorable 90-day onboarding clarity pulse across new hiring cohorts.',
          day180: `Reduce early-tenure / low-satisfaction exit rate from ${baseRate}% to ≤ ${targetRate}%.`,
        },
        successMeasurement: `Tracked via 90-day new-hire role clarity pulse (≥ 85% favorable) and cohort attrition rate (${baseRate}% → ≤ ${targetRate}%).`,
        successIndicators: [
          {
            indicator: tenure && tenure.available ? 'Under-2-year attrition rate' : 'Low-satisfaction cohort attrition',
            currentBaseline: `${baseRate}%`,
            targetGoal: `≤ ${targetRate}% within 180 days`,
          },
          {
            indicator: '90-day new-hire role clarity score',
            currentBaseline: 'Measured at Day 45 & 90',
            targetGoal: '≥ 85% favorable cohort rating',
          },
        ],
      },
    });
  }

  // Fallback structural plan if uploaded dataset only has minimal columns (Dept, Level, Location, Attrition)
  if (candidates.length < 3) {
    const existingIds = new Set(candidates.map((c) => c.plan.id));
    if (!existingIds.has('action-dept-audit')) {
      const deptRate = topDept?.attritionRate ?? kpis.attritionRate;
      const targetDeptRate = Math.max(4, round1(deptRate - 3));
      candidates.push({
        score: 2,
        plan: {
          id: 'action-dept-audit',
          priority: 'Priority 1',
          title: `Targeted Retention Diagnosis in ${topDept ? topDept.label : 'High-Exit Units'}`,
          targetCohort: `${topDept ? topDept.label : 'Highest-Attrition Department'} (${topDept?.headcount ?? kpis.totalHeadcount} staff)`,
          identifiedProblem: `Attrition is unevenly concentrated in ${topDept ? topDept.label : 'specific operational units'}, raising replacement and continuity costs.`,
          supportingData: `${topDept ? topDept.label : 'Selected scope'} shows ${deptRate}% observed attrition (${topDept?.exits ?? kpis.employeeExits}/${topDept?.headcount ?? kpis.totalHeadcount} employees).`,
          recommendedAction: 'Run confidential stay interviews, audit team span-of-control and shift patterns, and institute quarterly HR Head retention reviews.',
          observedAssociation: `${topDept ? topDept.label : 'Selected scope'} shows ${deptRate}% observed attrition (${topDept?.exits ?? kpis.employeeExits} exits).`,
          actionSteps: [
            'Conduct structured, confidential stay interviews across representative role cohorts.',
            'Review span of control, shift scheduling, and role scope changes over the past 12 months.',
            'Establish quarterly department-level retention scorecards reviewed by the HR Head.',
          ],
          owner: 'HR Head & Functional Leaders',
          timeframe: '30 / 90 / 180 Days',
          milestones: {
            day30: `Complete ≥ 85% confidential stay interviews in ${topDept ? topDept.label : 'priority units'}.`,
            day90: 'Implement workflow/scheduling adjustments and launch monthly department retention tracking.',
            day180: `Lower target unit attrition from ${deptRate}% toward ≤ ${targetDeptRate}%.`,
          },
          successMeasurement: `Stay-interview coverage (≥ 85%) and quarterly department attrition delta (${deptRate}% → ≤ ${targetDeptRate}%).`,
          successIndicators: [
            {
              indicator: `${topDept ? topDept.label : 'Target'} attrition rate`,
              currentBaseline: `${deptRate}%`,
              targetGoal: `≤ ${targetDeptRate}% in 180 days`,
            },
            {
              indicator: 'Stay-interview participation across cohort',
              currentBaseline: '0% baseline',
              targetGoal: '≥ 85% coverage in priority units',
            },
          ],
        },
      });
    }
    if (!existingIds.has('action-exit-feedback') && candidates.length < 3) {
      candidates.push({
        score: 1,
        plan: {
          id: 'action-exit-feedback',
          priority: 'Priority 2',
          title: 'Standardize Voluntary Exit Taxonomy & Root-Theme Tracking',
          targetCohort: `All Departing Cohorts (${kpis.employeeExits} exits in current slice)`,
          identifiedProblem: 'Inconsistent exit coding limits HR visibility into preventable voluntary departures versus structural separations.',
          supportingData: availability.hasExitType
            ? `${kpis.voluntaryExits} voluntary exits recorded out of ${kpis.employeeExits} total exits (${kpis.attritionRate}% overall rate).`
            : `Exit classification is not yet standardized in the current dataset (${kpis.employeeExits} total exits, ${kpis.attritionRate}% rate).`,
          recommendedAction: 'Standardize HRIS voluntary/involuntary exit codes and 60-day confidential post-exit feedback themes.',
          observedAssociation: availability.hasExitType
            ? `${kpis.voluntaryExits} voluntary exits recorded out of ${kpis.employeeExits} total exits.`
            : `Exit classification is not yet standardized in the current dataset (${kpis.employeeExits} total exits).`,
          actionSteps: [
            'Capture standardized voluntary vs involuntary exit codes and primary departure themes in HRIS.',
            'Track post-exit 60-day survey feedback to validate organizational friction points.',
            'Report aggregated cohort themes monthly without exposing individual respondent identities.',
          ],
          owner: 'People Analytics & HR Operations',
          timeframe: '30 / 90 / 180 Days',
          milestones: {
            day30: 'Deploy standardized exit-reason dropdown taxonomy in HRIS and exit survey.',
            day90: 'Reach ≥ 95% complete exit classification across all departing cohorts.',
            day180: 'Deliver 2-quarter downward trend in preventable voluntary attrition.',
          },
          successMeasurement: 'Exit coding completeness rate (≥ 95%) and rolling quarterly voluntary attrition trajectory.',
          successIndicators: [
            {
              indicator: 'Structured exit-reason capture completeness',
              currentBaseline: availability.hasExitType ? 'Mapped' : 'Not mapped in file',
              targetGoal: '≥ 95% complete exit coding',
            },
            {
              indicator: 'Quarterly voluntary attrition trend',
              currentBaseline: `${kpis.voluntaryAttritionRate ?? kpis.attritionRate}%`,
              targetGoal: 'Sustained downward trajectory over 180 days',
            },
          ],
        },
      });
    }
    if (!existingIds.has('action-stay-cadence') && candidates.length < 3) {
      const lvlRate = topLevel?.attritionRate ?? kpis.attritionRate;
      const lvlRetention = round1(100 - lvlRate);
      candidates.push({
        score: 0,
        plan: {
          id: 'action-stay-cadence',
          priority: 'Priority 3',
          title: `Strengthen Support for ${topLevel ? topLevel.label : 'High-Mobility Role Levels'}`,
          targetCohort: `${topLevel ? topLevel.label : 'Priority Job Levels'} (${topLevel?.headcount ?? kpis.totalHeadcount} staff)`,
          identifiedProblem: `${topLevel ? topLevel.label : 'High-mobility role tiers'} experience faster turnover than senior grades, eroding operational stability.`,
          supportingData: `${topLevel ? topLevel.label : 'Key job tier'} exhibits ${lvlRate}% exit rate (${topLevel?.exits ?? kpis.employeeExits}/${topLevel?.headcount ?? kpis.totalHeadcount}) in the active slice.`,
          recommendedAction: 'Clarify role expectations, introduce peer mentoring circles, and harmonize local office practices across hubs.',
          observedAssociation: `${topLevel ? topLevel.label : 'Key job tier'} exhibits ${lvlRate}% exit rate in the active slice.`,
          actionSteps: [
            'Clarify role expectations, skill-building budgets, and internal mentorship circles at cohort level.',
            'Benchmark local office practices across high-retention and high-attrition hubs.',
            'Review quarterly retention progress with HR leadership.',
          ],
          owner: 'HR Business Partners',
          timeframe: '30 / 90 / 180 Days',
          milestones: {
            day30: 'Benchmark hub practices and launch peer mentoring circles for target job level.',
            day90: 'Complete role-clarity & upskilling allocation across priority offices.',
            day180: `Lift ${topLevel ? topLevel.label : 'cohort'} retention from ${lvlRetention}% by ≥ 3.0 pp.`,
          },
          successMeasurement: `Quarterly ${topLevel ? topLevel.label : 'cohort'} retention rate (${lvlRetention}% → ≥ ${round1(lvlRetention + 3)}%).`,
          successIndicators: [
            {
              indicator: `${topLevel ? topLevel.label : 'Cohort'} retention rate`,
              currentBaseline: `${lvlRetention}%`,
              targetGoal: `≥ ${round1(lvlRetention + 3)}% over 180 days`,
            },
          ],
        },
      });
    }
  }

  const priorities: Array<'Priority 1' | 'Priority 2' | 'Priority 3'> = [
    'Priority 1',
    'Priority 2',
    'Priority 3',
  ];

  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item, idx) => ({
      ...item.plan,
      priority: priorities[idx],
    }));
}
