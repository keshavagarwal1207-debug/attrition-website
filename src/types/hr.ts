export type ExitType = 'Voluntary' | 'Involuntary' | 'Unspecified' | 'Active';

export type PayUnit = 'lakh' | 'currency';

export interface EmployeeRecord {
  id: string;
  department: string;
  jobLevel: string;
  location: string;
  attrition: boolean;
  exitType: ExitType;
  exitReason?: string | null;
  tenureYears: number | null;
  overtime: boolean | null;
  jobSatisfaction: number | null;
  managerRating: number | null;
  annualCtc: number | null;
  yearsSincePromotion: number | null;
  performanceRating: number | null;
  recordDate?: string | null;
}

export interface DatasetFieldAvailability {
  hasExitType: boolean;
  hasExitReason: boolean;
  hasTenure: boolean;
  hasOvertime: boolean;
  hasSatisfaction: boolean;
  hasManagerRating: boolean;
  hasPay: boolean;
  hasPromotionGap: boolean;
  hasPerformance: boolean;
  hasDates: boolean;
  satisfactionMax: number;
  managerRatingMax: number;
  performanceMax: number;
  strongPerformerThreshold: number;
  payUnit: PayUnit;
  payColumnLabel: string;
  dateColumnLabel?: string;
}

export type CanonicalField =
  | 'id'
  | 'department'
  | 'jobLevel'
  | 'location'
  | 'attrition'
  | 'exitType'
  | 'exitReason'
  | 'tenureYears'
  | 'overtime'
  | 'jobSatisfaction'
  | 'managerRating'
  | 'annualCtc'
  | 'yearsSincePromotion'
  | 'performanceRating'
  | 'recordDate';

export type ColumnMapping = Record<CanonicalField, string | null>;

export interface DatasetMetadata {
  isDemo: boolean;
  sourceName: string;
  loadedAt: string;
  totalRows: number;
  availability: DatasetFieldAvailability;
  columnMapping: ColumnMapping;
}

export interface HRDataset {
  records: EmployeeRecord[];
  metadata: DatasetMetadata;
}

export interface FilterState {
  department: string;
  jobLevel: string;
  location: string;
}

export interface KpiSummary {
  totalHeadcount: number;
  employeeExits: number;
  voluntaryExits: number;
  involuntaryExits: number;
  unspecifiedExits: number;
  attritionRate: number;
  voluntaryAttritionRate: number | null;
  avgTenureLeavers: number | null;
  avgTenureActive: number | null;
}

export interface CohortStat {
  label: string;
  headcount: number;
  exits: number;
  voluntaryExits: number;
  involuntaryExits: number;
  attritionRate: number;
  voluntaryRate: number | null;
  avgTenureLeavers: number | null;
}

export interface DriverComparisonItem {
  id: string;
  driver: string;
  groupA: { label: string; headcount: number; exits: number; rate: number };
  groupB: { label: string; headcount: number; exits: number; rate: number };
  rateGapPp: number;
  available: boolean;
  note: string;
}

export interface BusinessQuestionAnswer {
  id: string;
  number: number;
  topic: string;
  question: string;
  headlineMetric: string;
  headlineLabel: string;
  available: boolean;
  answerSummary: string;
  associationDetail: string;
  cohorts: Array<{
    segment: string;
    headcount: number;
    exits: number;
    rate: string;
    extraMetric?: string;
  }>;
  methodNote: string;
}

export interface StoryDeskContent {
  isDemo: boolean;
  sourceName: string;
  scopeLabel: string;
  contextParagraphs: string[];
  insightPoints: Array<{
    title: string;
    detail: string;
    metricBadge: string;
  }>;
  recommendedActionSummary: string;
  ethicalGuardrails: string[];
}

export interface RecommendedActionPlan {
  id: string;
  priority: 'Priority 1' | 'Priority 2' | 'Priority 3';
  title: string;
  targetCohort: string;
  identifiedProblem: string;
  supportingData: string;
  recommendedAction: string;
  observedAssociation: string;
  actionSteps: string[];
  owner: string;
  timeframe: string;
  milestones: {
    day30: string;
    day90: string;
    day180: string;
  };
  successMeasurement: string;
  successIndicators: Array<{
    indicator: string;
    currentBaseline: string;
    targetGoal: string;
  }>;
}

export interface StrongPerformerExitSummary {
  available: boolean;
  totalStrong: number;
  exits: number;
  attritionRate: number;
  voluntaryExits: number;
  involuntaryExits: number;
  unspecifiedExits: number;
  reasonSource: 'exitReason' | 'exitType' | 'associatedFactors' | 'none';
  reasons: Array<{ label: string; count: number; sharePct: number }>;
}

export interface PayAnalysisSummary {
  available: boolean;
  unit: PayUnit;
  columnLabel: string;
  validCount: number;
  missingCount: number;
  leaversCount: number;
  stayedCount: number;
  avgLeavers: number | null;
  avgStayed: number | null;
  medianOverall: number | null;
  medianLeavers: number | null;
  medianStayed: number | null;
  avgDiff: number | null;
  avgDiffPct: number | null;
  bands: CohortStat[];
}

export interface DepartmentHeatmapRow {
  department: string;
  headcount: number;
  exits: number;
  voluntaryExits: number;
  attritionRate: number;
  voluntaryRate: number | null;
  avgTenureLeavers: number | null;
  overtimePct: number | null;
  avgSatisfaction: number | null;
  avgManagerRating: number | null;
  avgCtc: number | null;
}

export interface TrendPeriodStat {
  periodKey: string;
  label: string;
  headcount: number;
  exits: number;
  retained: number;
  attritionRate: number;
  retentionRate: number;
}

export interface AnalyticsSnapshot {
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
  departmentHeatmap: DepartmentHeatmapRow[];
  byTrendPeriod: TrendPeriodStat[];
  driverComparisons: DriverComparisonItem[];
  questions: BusinessQuestionAnswer[];
  story: StoryDeskContent;
  actions: RecommendedActionPlan[];
}
