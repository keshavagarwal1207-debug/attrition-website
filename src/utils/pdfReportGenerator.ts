import { jsPDF } from 'jspdf';
import { AnalyticsSnapshot, DatasetMetadata, FilterState } from '../types/hr';
import { formatPayValue } from './analyticsEngine';

export function generateExecutivePdfReport(
  snapshot: AnalyticsSnapshot,
  metadata: DatasetMetadata,
  filters: FilterState
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 16;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - 16) {
      doc.addPage();
      y = 18;
    }
  };

  const dateStr = new Date().toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  // Top Executive Header Banner
  doc.setFillColor(10, 18, 42);
  doc.rect(0, 0, pageW, 38, 'F');
  doc.setFillColor(6, 182, 212);
  doc.rect(0, 36.5, pageW, 1.5, 'F');

  doc.setTextColor(103, 232, 249);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('ATTRITIONLENS · ENTERPRISE AI HR INTELLIGENCE PLATFORM', margin, 11);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('Executive HR Attrition Intelligence Report', margin, 19.5);

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Generated: ${dateStr} · Bennett University BBA Semester 5 Business Storytelling Project`, margin, 26.5);
  doc.text(
    `Dataset: ${metadata.isDemo ? 'ILLUSTRATIVE DEMO DATA — ' : ''}${metadata.sourceName}`,
    margin,
    31.5
  );

  y = 45;

  // Filter Scope Strip
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentW, 10, 1.5, 1.5, 'FD');
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(
    `Active Filters: Department = ${filters.department}   |   Job Level = ${filters.jobLevel}   |   Location = ${filters.location}`,
    margin + 3.5,
    y + 6.3
  );
  y += 15;

  // 1. KPI Summary Cards
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Executive Workforce KPI Summary', margin, y);
  y += 4;

  const { kpis } = snapshot;
  const kpiCards = [
    {
      label: 'Total Headcount',
      value: kpis.totalHeadcount.toLocaleString('en-IN'),
      sub: `${kpis.totalHeadcount - kpis.employeeExits} active staff`,
    },
    {
      label: 'Employee Exits',
      value: kpis.employeeExits.toLocaleString('en-IN'),
      sub: metadata.availability.hasExitType
        ? `${kpis.voluntaryExits} vol · ${kpis.involuntaryExits} invol`
        : 'Total departures',
    },
    {
      label: 'Attrition Rate',
      value: `${kpis.attritionRate.toFixed(1)}%`,
      sub:
        kpis.voluntaryAttritionRate !== null
          ? `${kpis.voluntaryAttritionRate.toFixed(1)}% voluntary rate`
          : 'Overall exit share',
    },
    {
      label: 'Avg Tenure (Leavers)',
      value: kpis.avgTenureLeavers !== null ? `${kpis.avgTenureLeavers.toFixed(1)} yrs` : 'N/A',
      sub:
        kpis.avgTenureActive !== null
          ? `vs ${kpis.avgTenureActive.toFixed(1)} yrs active`
          : 'Tenure metric',
    },
  ];

  const cardW = (contentW - 9) / 4;
  kpiCards.forEach((c, idx) => {
    const cx = margin + idx * (cardW + 3);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(cx, y, cardW, 20, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(c.label, cx + 3, y + 5.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(c.value, cx + 3, y + 12.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(c.sub, cx + 3, y + 17.5);
  });
  y += 27;

  // 2. Vector Charts: Department Attrition & Salary Bands
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Department & Compensation Charts', margin, y);
  y += 5;

  const depts = snapshot.byDepartment.slice(0, 6);
  const maxDeptRate = Math.max(25, ...depts.map((d) => d.attritionRate));
  const chartBoxH = Math.max(32, depts.length * 7.5 + 12);

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentW, chartBoxH, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('Attrition Rate by Department (vs Filtered Average)', margin + 4, y + 6);

  depts.forEach((d, idx) => {
    const rowY = y + 11 + idx * 7.2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(51, 65, 85);
    doc.text(d.label.slice(0, 24), margin + 4, rowY + 3.5);

    const barX = margin + 46;
    const barMaxW = contentW - 76;
    doc.setFillColor(241, 245, 249);
    doc.rect(barX, rowY, barMaxW, 4, 'F');

    const fillW = Math.max(2, (d.attritionRate / maxDeptRate) * barMaxW);
    if (d.attritionRate > kpis.attritionRate) {
      doc.setFillColor(225, 29, 72);
    } else {
      doc.setFillColor(37, 99, 235);
    }
    doc.rect(barX, rowY, fillW, 4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${d.attritionRate.toFixed(1)}% (${d.exits}/${d.headcount})`, barX + barMaxW + 2.5, rowY + 3.3);
  });

  y += chartBoxH + 6;

  // Pay Analysis & Salary Band Vector Chart
  const { payAnalysis } = snapshot;
  if (payAnalysis.available && payAnalysis.bands.length > 0) {
    const bands = payAnalysis.bands.slice(0, 5);
    const maxBandRate = Math.max(25, ...bands.map((b) => b.attritionRate));
    const payBoxH = Math.max(34, bands.length * 7.5 + 18);
    ensureSpace(payBoxH + 8);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentW, payBoxH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(`Pay & Compensation (${payAnalysis.columnLabel}) — Salary Band Attrition`, margin + 4, y + 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(71, 85, 105);
    const avgLeftStr =
      payAnalysis.avgLeavers !== null ? formatPayValue(payAnalysis.avgLeavers, payAnalysis.unit) : 'N/A';
    const avgStayStr =
      payAnalysis.avgStayed !== null ? formatPayValue(payAnalysis.avgStayed, payAnalysis.unit) : 'N/A';
    doc.text(
      `Avg Annual CTC — Left: ${avgLeftStr} vs Stayed: ${avgStayStr} (Valid records: ${payAnalysis.validCount}, Missing excluded: ${payAnalysis.missingCount})`,
      margin + 4,
      y + 11.5
    );

    bands.forEach((b, idx) => {
      const rowY = y + 16 + idx * 7.2;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(51, 65, 85);
      doc.text(b.label.slice(0, 22), margin + 4, rowY + 3.5);

      const barX = margin + 46;
      const barMaxW = contentW - 76;
      doc.setFillColor(241, 245, 249);
      doc.rect(barX, rowY, barMaxW, 4, 'F');

      const fillW = Math.max(2, (b.attritionRate / maxBandRate) * barMaxW);
      if (b.attritionRate > kpis.attritionRate) {
        doc.setFillColor(225, 29, 72);
      } else {
        doc.setFillColor(124, 58, 237);
      }
      doc.rect(barX, rowY, fillW, 4, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`${b.attritionRate.toFixed(1)}% (${b.exits}/${b.headcount})`, barX + barMaxW + 2.5, rowY + 3.3);
    });

    y += payBoxH + 8;
  }

  // 3. Key Findings & Executive Narrative (Context, Insight & Recommended Action)
  ensureSpace(45);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Executive Story: Context, Insight & Recommended Action', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  snapshot.story.contextParagraphs.forEach((p) => {
    const lines = doc.splitTextToSize(p, contentW) as string[];
    ensureSpace(lines.length * 4.2 + 2);
    doc.text(lines, margin, y);
    y += lines.length * 4.2 + 2;
  });

  snapshot.story.insightPoints.forEach((pt, idx) => {
    const lineText = `${idx + 1}. [${pt.metricBadge}] ${pt.title}: ${pt.detail}`;
    const lines = doc.splitTextToSize(lineText, contentW - 3) as string[];
    ensureSpace(lines.length * 4.1 + 2);
    doc.setFont('helvetica', 'bold');
    doc.text(lines[0], margin + 2, y);
    if (lines.length > 1) {
      doc.setFont('helvetica', 'normal');
      doc.text(lines.slice(1), margin + 2, y + 4.1);
    }
    y += lines.length * 4.1 + 2;
  });

  const actionSummaryLines = doc.splitTextToSize(
    `Recommended Action Summary: ${snapshot.story.recommendedActionSummary}`,
    contentW
  ) as string[];
  ensureSpace(actionSummaryLines.length * 4.2 + 4);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 58, 138);
  doc.text(actionSummaryLines, margin, y + 1);
  y += actionSummaryLines.length * 4.2 + 5;

  // 4. Department-Wise Findings Table
  if (snapshot.departmentHeatmap.length > 0) {
    const deptRows = snapshot.departmentHeatmap.slice(0, 10);
    ensureSpace(22 + deptRows.length * 6.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('4. Department-Wise Findings Matrix', margin, y);
    y += 5;

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentW, 6.5, 'F');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    doc.text('Department', margin + 2, y + 4.4);
    doc.text('Headcount', margin + 52, y + 4.4);
    doc.text('Exits', margin + 74, y + 4.4);
    doc.text('Attrition', margin + 92, y + 4.4);
    doc.text('Retention', margin + 114, y + 4.4);
    doc.text('Avg Tenure', margin + 136, y + 4.4);
    doc.text('Overtime', margin + 160, y + 4.4);
    y += 6.5;

    doc.setFont('helvetica', 'normal');
    deptRows.forEach((d, idx) => {
      ensureSpace(7);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentW, 6, 'F');
      }
      doc.setTextColor(15, 23, 42);
      doc.text(d.department.slice(0, 26), margin + 2, y + 4.2);
      doc.text(String(d.headcount), margin + 52, y + 4.2);
      doc.text(String(d.exits), margin + 74, y + 4.2);
      doc.text(`${d.attritionRate.toFixed(1)}%`, margin + 92, y + 4.2);
      doc.text(`${(100 - d.attritionRate).toFixed(1)}%`, margin + 114, y + 4.2);
      doc.text(d.avgTenureLeavers !== null ? `${d.avgTenureLeavers.toFixed(1)}y` : 'N/A', margin + 136, y + 4.2);
      doc.text(d.overtimePct !== null ? `${d.overtimePct.toFixed(1)}%` : 'N/A', margin + 160, y + 4.2);
      y += 6;
    });
    y += 6;
  }

  // 5. Recommended HR Actions
  ensureSpace(40);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('5. Three Measurable Practical HR Recommendations', margin, y);
  y += 5;

  snapshot.actions.forEach((act) => {
    const titleWrapped = doc.splitTextToSize(
      `[${act.priority}] ${act.title} — Dept: ${act.owner}`,
      contentW - 6
    ) as string[];
    const detailLines = [
      `Problem: ${act.identifiedProblem}`,
      `Supporting Data: ${act.supportingData}`,
      `Action: ${act.recommendedAction}`,
      `30-Day: ${act.milestones.day30} | 90-Day: ${act.milestones.day90} | 180-Day: ${act.milestones.day180}`,
      `Success Measurement: ${act.successMeasurement}`,
    ];
    const bodyWrapped = detailLines.flatMap(
      (line) => doc.splitTextToSize(line, contentW - 8) as string[]
    );
    const blockH = titleWrapped.length * 4.4 + bodyWrapped.length * 3.9 + 7;

    ensureSpace(blockH + 3);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, contentW, blockH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(15, 23, 42);
    doc.text(titleWrapped, margin + 3, y + 5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(71, 85, 105);
    doc.text(bodyWrapped, margin + 4, y + 5.5 + titleWrapped.length * 4.4);

    y += blockH + 3.5;
  });

  // 6. Methodology, Limitations & Ethical Safeguards
  ensureSpace(36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('6. Methodology, Limitations & Ethical Safeguards', margin, y + 2);
  y += 7;

  const limitations = [
    ...snapshot.story.ethicalGuardrails,
    `Missing Data Handling: ${payAnalysis.missingCount} missing compensation entries and any unmapped optional columns are excluded from rate calculations rather than estimated.`,
    'Analytical Limitations: Observed rate differences reflect historical cohort associations within the selected filters and do not prove causal links; What-If scenarios represent hypothetical models only.',
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  limitations.forEach((g) => {
    const wrapped = doc.splitTextToSize(`• ${g}`, contentW) as string[];
    ensureSpace(wrapped.length * 4 + 1.5);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 4 + 1.5;
  });

  // Page Footer Numbers
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `AttritionLens Executive Report · ${metadata.isDemo ? 'Illustrative Demo Data' : metadata.sourceName}`,
      margin,
      pageH - 7
    );
    doc.text(`Page ${p} of ${pageCount}`, pageW - margin - 18, pageH - 7);
  }

  const base = metadata.isDemo
    ? 'AttritionLens_Demo_Executive_Report'
    : 'AttritionLens_Executive_Report';
  doc.save(`${base}.pdf`);
}
