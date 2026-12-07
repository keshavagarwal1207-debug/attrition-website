import { EmployeeRecord, ExitType, HRDataset } from '../types/hr';

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildDemoDataset(): HRDataset {
  const rand = createRng(20261201);

  const departments = [
    { name: 'Sales & Revenue', weight: 0.24, baseRisk: 0.23 },
    { name: 'Engineering & Product', weight: 0.26, baseRisk: 0.14 },
    { name: 'Customer Operations', weight: 0.21, baseRisk: 0.20 },
    { name: 'Finance & Risk', weight: 0.11, baseRisk: 0.09 },
    { name: 'People & HR', weight: 0.08, baseRisk: 0.10 },
    { name: 'Supply & Logistics', weight: 0.10, baseRisk: 0.16 },
  ];

  const jobLevels = [
    { name: 'L1 Associate', weight: 0.36, riskMod: 0.07, baseCtcLakh: 4.8 },
    { name: 'L2 Specialist', weight: 0.34, riskMod: 0.02, baseCtcLakh: 8.2 },
    { name: 'L3 Manager', weight: 0.20, riskMod: -0.04, baseCtcLakh: 13.6 },
    { name: 'L4 Senior Lead', weight: 0.10, riskMod: -0.06, baseCtcLakh: 20.5 },
  ];

  const locations = [
    { name: 'Gurugram', weight: 0.30, riskMod: 0.03 },
    { name: 'Bengaluru', weight: 0.32, riskMod: 0.01 },
    { name: 'Noida', weight: 0.16, riskMod: 0.02 },
    { name: 'Mumbai', weight: 0.12, riskMod: -0.01 },
    { name: 'Hyderabad', weight: 0.10, riskMod: -0.02 },
  ];

  const pickWeighted = <T extends { weight: number }>(items: T[]): T => {
    const r = rand();
    let acc = 0;
    for (const item of items) {
      acc += item.weight;
      if (r <= acc) return item;
    }
    return items[items.length - 1];
  };

  const records: EmployeeRecord[] = [];
  const totalCount = 1200;

  for (let i = 1; i <= totalCount; i++) {
    const dept = pickWeighted(departments);
    const level = pickWeighted(jobLevels);
    const loc = pickWeighted(locations);

    const tenureRaw = Math.max(0.3, Math.min(14.5, Number((-Math.log(1 - rand() * 0.94) * 3.1).toFixed(1))));
    const overtime = rand() < (dept.name === 'Sales & Revenue' || dept.name === 'Customer Operations' ? 0.42 : 0.24);
    const jobSatisfaction = Math.min(4, Math.max(1, Math.floor(rand() * 4) + 1));
    const managerRating = Math.min(5, Math.max(1, Math.floor(1 + Math.pow(rand(), 0.72) * 4.2)));
    const perfRoll = rand();
    const performanceRating = perfRoll < 0.08 ? 5 : perfRoll < 0.30 ? 4 : perfRoll < 0.85 ? 3 : 2;
    const yearsSincePromotion = Number(Math.min(tenureRaw, Math.floor(rand() * 6.5)).toFixed(1));

    const payNoise = 0.82 + rand() * 0.44;
    const annualCtc = Math.round(level.baseCtcLakh * payNoise * 100) / 100;

    let attritionProb = dept.baseRisk + level.riskMod + loc.riskMod;
    if (overtime) attritionProb += 0.14;
    if (jobSatisfaction <= 2) attritionProb += 0.11;
    if (managerRating <= 2) attritionProb += 0.12;
    if (tenureRaw < 2.0) attritionProb += 0.08;
    if (yearsSincePromotion >= 3 && tenureRaw >= 3) attritionProb += 0.07;
    if (payNoise < 0.92) attritionProb += 0.06;
    if (performanceRating >= 4 && (overtime || yearsSincePromotion >= 3)) attritionProb += 0.05;

    attritionProb = Math.max(0.03, Math.min(0.68, attritionProb));
    const attrition = rand() < attritionProb;

    let exitType: ExitType = 'Active';
    let exitReason: string | null = null;
    if (attrition) {
      const invChance = performanceRating <= 2 ? 0.42 : 0.14;
      exitType = rand() < invChance ? 'Involuntary' : 'Voluntary';
      if (exitType === 'Involuntary') {
        exitReason = performanceRating <= 2 ? 'Performance Separation' : 'Role Restructuring';
      } else if (yearsSincePromotion >= 3 && performanceRating >= 4) {
        exitReason = 'Career Growth & Promotion Delay';
      } else if (overtime) {
        exitReason = 'Workload & Shift Burnout';
      } else if (payNoise < 0.94) {
        exitReason = 'Compensation & Market Benchmarking';
      } else if (managerRating <= 2) {
        exitReason = 'Manager & Team Alignment';
      } else {
        exitReason = 'External Opportunity / Relocation';
      }
    }

    const monthPool = [
      '2025-07', '2025-08', '2025-09', '2025-10', '2025-11', '2025-12',
      '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06',
    ];
    const recordDate = monthPool[(i + Math.floor(rand() * 3)) % monthPool.length];

    records.push({
      id: `DEMO-${String(i).padStart(4, '0')}`,
      department: dept.name,
      jobLevel: level.name,
      location: loc.name,
      attrition,
      exitType,
      exitReason,
      tenureYears: tenureRaw,
      overtime,
      jobSatisfaction,
      managerRating,
      annualCtc,
      yearsSincePromotion,
      performanceRating,
      recordDate,
    });
  }

  return {
    records,
    metadata: {
      isDemo: true,
      sourceName: 'Illustrative Demo Workforce Dataset (1,200 Sample Records)',
      loadedAt: new Date().toISOString(),
      totalRows: records.length,
      availability: {
        hasExitType: true,
        hasExitReason: true,
        hasTenure: true,
        hasOvertime: true,
        hasSatisfaction: true,
        hasManagerRating: true,
        hasPay: true,
        hasPromotionGap: true,
        hasPerformance: true,
        hasDates: true,
        satisfactionMax: 4,
        managerRatingMax: 5,
        performanceMax: 5,
        strongPerformerThreshold: 4,
        payUnit: 'lakh',
        payColumnLabel: 'Annual_CTC_Lakh',
        dateColumnLabel: 'ReviewMonth',
      },
      columnMapping: {
        id: 'EmployeeID',
        department: 'Department',
        jobLevel: 'JobLevel',
        location: 'Location',
        attrition: 'Attrition',
        exitType: 'ExitType',
        exitReason: 'ExitReason',
        tenureYears: 'TenureYears',
        overtime: 'OverTime',
        jobSatisfaction: 'JobSatisfaction',
        managerRating: 'ManagerRating',
        annualCtc: 'Annual_CTC_Lakh',
        yearsSincePromotion: 'YearsSinceLastPromotion',
        performanceRating: 'PerformanceRating',
        recordDate: 'ReviewMonth',
      },
    },
  };
}
