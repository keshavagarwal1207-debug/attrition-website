import * as XLSX from 'xlsx';
import { AnalyticsSnapshot, DatasetMetadata, EmployeeRecord, FilterState } from '../types/hr';

function sanitizeFileBase(name: string): string {
  return name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_');
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildExportRows(records: EmployeeRecord[]) {
  return records.map((r) => ({
    EmployeeID: r.id,
    Department: r.department,
    JobLevel: r.jobLevel,
    Location: r.location,
    Attrition: r.attrition ? 'Yes' : 'No',
    ExitType: r.exitType,
    ExitReason: r.exitReason ?? '',
    TenureYears: r.tenureYears ?? '',
    OverTime: r.overtime === null ? '' : r.overtime ? 'Yes' : 'No',
    JobSatisfaction: r.jobSatisfaction ?? '',
    ManagerRating: r.managerRating ?? '',
    Annual_CTC_Lakh: r.annualCtc ?? '',
    YearsSinceLastPromotion: r.yearsSincePromotion ?? '',
    PerformanceRating: r.performanceRating ?? '',
  }));
}

export function exportFilteredToCsv(records: EmployeeRecord[], metadata: DatasetMetadata) {
  const rows = buildExportRows(records);
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const base = metadata.isDemo ? 'AttritionLens_Demo_Filtered' : `${sanitizeFileBase(metadata.sourceName)}_Filtered`;
  triggerBlobDownload(blob, `${base}.csv`);
}

export function exportFilteredToExcel(records: EmployeeRecord[], metadata: DatasetMetadata) {
  const rows = buildExportRows(records);
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Filtered_Workforce');
  const wbOut = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbOut], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const base = metadata.isDemo ? 'AttritionLens_Demo_Filtered' : `${sanitizeFileBase(metadata.sourceName)}_Filtered`;
  triggerBlobDownload(blob, `${base}.xlsx`);
}

export function downloadSampleTemplateExcel() {
  const sampleRows = [
    {
      EmployeeID: 'EMP-1001',
      Department: 'Sales & Revenue',
      JobLevel: 'L1 Associate',
      Location: 'Gurugram',
      Attrition: 'Yes',
      ExitType: 'Voluntary',
      ExitReason: 'Workload & Shift Burnout',
      TenureYears: 1.4,
      OverTime: 'Yes',
      JobSatisfaction: 2,
      ManagerRating: 2,
      Annual_CTC_Lakh: 4.5,
      YearsSinceLastPromotion: 1.4,
      PerformanceRating: 4,
    },
    {
      EmployeeID: 'EMP-1002',
      Department: 'Engineering & Product',
      JobLevel: 'L2 Specialist',
      Location: 'Bengaluru',
      Attrition: 'No',
      ExitType: 'Active',
      ExitReason: '',
      TenureYears: 4.2,
      OverTime: 'No',
      JobSatisfaction: 4,
      ManagerRating: 4,
      Annual_CTC_Lakh: 8.6,
      YearsSinceLastPromotion: 1.0,
      PerformanceRating: 3,
    },
  ];
  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'HR_Attrition_Template');
  const wbOut = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbOut], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, 'AttritionLens_Sample_Template.xlsx');
}

export function downloadBusinessStoryBrief(
  snapshot: AnalyticsSnapshot,
  metadata: DatasetMetadata,
  filters: FilterState
) {
  const { kpis, story, actions, questions } = snapshot;
  const dateStr = new Date().toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const lines: string[] = [
    'ATTRITIONLENS: HR ATTRITION STORY DESK',
    'Bennett University BBA Semester 5 — Business Storytelling Executive Brief',
    `Generated: ${dateStr}`,
    `Dataset Source: ${metadata.isDemo ? `ILLUSTRATIVE DEMO DATA (${metadata.sourceName})` : metadata.sourceName}`,
    `Active Filter Scope: Department=${filters.department} | Job Level=${filters.jobLevel} | Location=${filters.location}`,
    '='.repeat(72),
    '',
    '1. EXECUTIVE KPI SNAPSHOT',
    `- Total Headcount: ${kpis.totalHeadcount}`,
    `- Employee Exits: ${kpis.employeeExits}${
      metadata.availability.hasExitType
        ? ` (Voluntary: ${kpis.voluntaryExits} | Involuntary: ${kpis.involuntaryExits})`
        : ''
    }`,
    `- Attrition Rate: ${kpis.attritionRate}%${
      kpis.voluntaryAttritionRate !== null ? ` (Voluntary Rate: ${kpis.voluntaryAttritionRate}%)` : ''
    }`,
    `- Average Tenure of Leavers: ${
      kpis.avgTenureLeavers !== null ? `${kpis.avgTenureLeavers} years` : 'Not available in dataset'
    }`,
    '',
    '2. BUSINESS STORY: CONTEXT -> INSIGHT -> RECOMMENDED ACTION',
    'CONTEXT:',
    ...story.contextParagraphs.map((p) => `  ${p}`),
    '',
    'KEY INSIGHTS (Observed Statistical Associations):',
    ...story.insightPoints.map((pt, i) => `  ${i + 1}. [${pt.metricBadge}] ${pt.title}: ${pt.detail}`),
    '',
    'RECOMMENDED ACTION SUMMARY:',
    `  ${story.recommendedActionSummary}`,
    '',
    '3. THREE PRACTICAL HR ACTIONS & MEASURABLE SUCCESS INDICATORS',
    ...actions.flatMap((act) => [
      `  [${act.priority}] ${act.title}`,
      `    Identified Problem: ${act.identifiedProblem}`,
      `    Supporting Data: ${act.supportingData}`,
      `    Recommended HR Action: ${act.recommendedAction}`,
      `    Responsible Department: ${act.owner}`,
      `    30-Day Target: ${act.milestones.day30}`,
      `    90-Day Target: ${act.milestones.day90}`,
      `    180-Day Target: ${act.milestones.day180}`,
      `    Success Measurement: ${act.successMeasurement}`,
      ...act.successIndicators.map(
        (si) => `      * ${si.indicator}: Baseline ${si.currentBaseline} -> Target ${si.targetGoal}`
      ),
      '',
    ]),
    '4. PAY & COMPENSATION (ANNUAL CTC) SUMMARY',
    ...(snapshot.payAnalysis.available
      ? [
          `- Source Column: ${snapshot.payAnalysis.columnLabel} (${snapshot.payAnalysis.validCount} valid records, ${snapshot.payAnalysis.missingCount} missing excluded)`,
          `- Avg CTC (Left): ${snapshot.payAnalysis.avgLeavers !== null ? snapshot.payAnalysis.avgLeavers.toFixed(2) : 'N/A'} | Avg CTC (Stayed): ${snapshot.payAnalysis.avgStayed !== null ? snapshot.payAnalysis.avgStayed.toFixed(2) : 'N/A'}`,
          ...snapshot.payAnalysis.bands.map(
            (b) => `  * Band ${b.label}: ${b.attritionRate}% attrition (${b.exits}/${b.headcount})`
          ),
        ]
      : ['- Compensation column not mapped or no valid entries']),
    '',
    '5. BUSINESS QUESTIONS & DATA-BACKED ANSWERS',
    ...questions.flatMap((q) => [
      `  Q${q.number} (${q.topic}): ${q.question}`,
      `    Metric: ${q.headlineMetric} (${q.headlineLabel})`,
      `    Answer: ${q.answerSummary}`,
      `    Note: ${q.associationDetail}`,
      '',
    ]),
    '6. METHODOLOGICAL & ETHICAL SAFEGUARDS',
    ...story.ethicalGuardrails.map((g) => `  - ${g}`),
    '',
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
  const filePrefix = metadata.isDemo ? 'AttritionLens_Demo_Business_Story' : 'AttritionLens_Business_Story';
  triggerBlobDownload(blob, `${filePrefix}.txt`);
}
