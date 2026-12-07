import * as XLSX from 'xlsx';
import {
  CanonicalField,
  ColumnMapping,
  DatasetFieldAvailability,
  EmployeeRecord,
  ExitType,
  HRDataset,
} from '../types/hr';

export interface ParsedSheetPreview {
  fileName: string;
  headers: string[];
  rawRows: Record<string, unknown>[];
  suggestedMapping: ColumnMapping;
}

const FIELD_SYNONYMS: Record<CanonicalField, string[]> = {
  id: ['employeeid', 'empid', 'employeenumber', 'empno', 'id', 'staffid', 'workerid', 'code'],
  department: ['department', 'dept', 'division', 'businessunit', 'team', 'function', 'unit'],
  jobLevel: ['joblevel', 'level', 'grade', 'band', 'rolelevel', 'seniority', 'jobgrade', 'designationlevel'],
  location: ['location', 'office', 'city', 'worklocation', 'site', 'branch', 'region', 'campus'],
  attrition: ['attrition', 'left', 'exited', 'isattrited', 'separated', 'terminated', 'status', 'employeestatus', 'churn'],
  exitType: ['exittype', 'attritiontype', 'separationtype', 'voluntary', 'terminationtype'],
  exitReason: ['exitreason', 'leavingreason', 'attritionreason', 'reasonforleaving', 'separationreason', 'reason'],
  tenureYears: ['tenureyears', 'yearsatcompany', 'tenure', 'companytenure', 'serviceyears', 'yearsofservice', 'tenureyrs'],
  overtime: ['overtime', 'overtimehours', 'works_overtime', 'ot', 'extra_hours', 'extendedhours'],
  jobSatisfaction: ['jobsatisfaction', 'satisfaction', 'satisfactionscore', 'engagementscore', 'happiness', 'empsatisfaction'],
  managerRating: ['managerrating', 'managerscore', 'managerfeedback', 'supervisorrating', 'leaderrating', 'manager_eval'],
  annualCtc: [
    'annualctclakh',
    'annualctc',
    'ctclakh',
    'ctcinlakh',
    'ctclakhs',
    'ctc',
    'annualsalary',
    'annualpay',
    'compensation',
    'salary',
    'monthlypay',
    'monthlyincome',
    'monthlysalary',
    'pay',
    'income',
  ],
  yearsSincePromotion: ['yearssincelastpromotion', 'promotiongap', 'yearssincepromotion', 'lastpromotionyears', 'promotionwait'],
  performanceRating: ['performancerating', 'performance', 'perfscore', 'appraisalrating', 'performancescore', 'rating'],
  recordDate: ['exitdate', 'attritiondate', 'separationdate', 'leavingdate', 'recorddate', 'hiredate', 'joiningdate', 'dateofjoining', 'month', 'period', 'yearmonth', 'date'],
};

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function suggestColumnMapping(headers: string[]): ColumnMapping {
  const normalizedMap = new Map<string, string>();
  headers.forEach((h) => {
    normalizedMap.set(normalizeHeader(h), h);
  });

  const mapping: ColumnMapping = {
    id: null,
    department: null,
    jobLevel: null,
    location: null,
    attrition: null,
    exitType: null,
    exitReason: null,
    tenureYears: null,
    overtime: null,
    jobSatisfaction: null,
    managerRating: null,
    annualCtc: null,
    yearsSincePromotion: null,
    performanceRating: null,
    recordDate: null,
  };

  (Object.keys(FIELD_SYNONYMS) as CanonicalField[]).forEach((field) => {
    const synonyms = FIELD_SYNONYMS[field];
    // Exact normalized match first
    for (const syn of synonyms) {
      if (normalizedMap.has(syn)) {
        mapping[field] = normalizedMap.get(syn) || null;
        return;
      }
    }
    // Partial contains match second (avoid matching age/gender!)
    for (const h of headers) {
      const norm = normalizeHeader(h);
      if (norm.includes('age') || norm.includes('gender') || norm.includes('sex')) {
        continue;
      }
      if (synonyms.some((syn) => norm.includes(syn) && (syn.length >= 4 || syn === 'ctc'))) {
        mapping[field] = h;
        return;
      }
    }
  });

  return mapping;
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedSheetPreview> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded workbook contains no readable sheets.');
  }
  const worksheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: null,
    raw: true,
  });

  if (rawRows.length === 0) {
    throw new Error('The uploaded sheet is empty. Please upload a file with employee rows.');
  }

  const headerSet = new Set<string>();
  rawRows.slice(0, 25).forEach((row) => {
    Object.keys(row).forEach((k) => {
      if (k && !k.startsWith('__EMPTY')) headerSet.add(k);
    });
  });

  const headers = Array.from(headerSet);
  const suggestedMapping = suggestColumnMapping(headers);

  return {
    fileName: file.name,
    headers,
    rawRows,
    suggestedMapping,
  };
}

function parseBooleanAttrition(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val === 1;
  const s = String(val ?? '').trim().toLowerCase();
  if (!s) return false;
  if (['yes', 'y', 'true', '1', 'left', 'exited', 'separated', 'terminated', 'resigned', 'attrited', 'inactive'].includes(s)) {
    return true;
  }
  if (['no', 'n', 'false', '0', 'active', 'stayed', 'retained', 'current'].includes(s)) {
    return false;
  }
  return s.includes('exit') || s.includes('left') || s.includes('voluntary') || s.includes('involuntary');
}

function parseBooleanOvertime(val: unknown): boolean | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val > 0;
  const s = String(val).trim().toLowerCase();
  if (['yes', 'y', 'true', '1', 'high', 'frequent'].includes(s)) return true;
  if (['no', 'n', 'false', '0', 'none'].includes(s)) return false;
  return null;
}

function parseNumber(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  const str = String(val).trim();
  if (!str || /^(na|n\/a|null|none|nan|-|--)$/i.test(str)) {
    return null;
  }
  const cleaned = str.replace(/[^0-9.-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.' || cleaned === '-.') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseExitType(val: unknown, isAttrited: boolean): ExitType {
  if (!isAttrited) return 'Active';
  if (val === null || val === undefined || val === '') return 'Unspecified';
  const s = String(val).trim().toLowerCase();
  if (s.includes('invol') || s.includes('term') || s.includes('layoff') || s.includes('fired') || s.includes('dismiss')) {
    return 'Involuntary';
  }
  if (s.includes('vol') || s.includes('resign') || s.includes('quit') || s === 'yes' || s === 'true' || s === '1') {
    return 'Voluntary';
  }
  if (s === 'no' || s === 'false' || s === '0') {
    return 'Involuntary';
  }
  return 'Unspecified';
}

function normalizeJobLevel(val: unknown): string {
  if (val === null || val === undefined || String(val).trim() === '') return 'Unspecified Level';
  const raw = String(val).trim();
  if (/^[1-5]$/.test(raw)) {
    return `Level ${raw}`;
  }
  return raw;
}

function parseRecordMonth(val: unknown): string | null {
  if (val === null || val === undefined || val === '') return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    // Excel serial date (typical modern range 25000 - 65000)
    if (val > 20000 && val < 80000) {
      const parsed = XLSX.SSF.parse_date_code(val);
      if (parsed && parsed.y && parsed.m) {
        return `${parsed.y}-${String(parsed.m).padStart(2, '0')}`;
      }
    }
    // Plain 4-digit year e.g. 2024
    if (val >= 1990 && val <= 2100 && Number.isInteger(val)) {
      return `${val}-01`;
    }
    return null;
  }

  const str = String(val).trim();
  if (!str || /^(na|n\/a|null|none|nan|-|--)$/i.test(str)) return null;

  // YYYY-MM or YYYY/MM or YYYY-MM-DD
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12) {
      return `${y}-${String(m).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY or MM/DD/YYYY
  const slashMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    const y = Number(slashMatch[3]);
    const m = b > 12 ? a : a > 12 ? b : b;
    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12) {
      return `${y}-${String(m).padStart(2, '0')}`;
    }
  }

  // Fallback native Date parse (e.g. "Jan 2025", "2025-03-14T...")
  const ts = Date.parse(str);
  if (!Number.isNaN(ts)) {
    const d = new Date(ts);
    const y = d.getFullYear();
    if (y >= 1990 && y <= 2100) {
      return `${y}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }
  }
  return null;
}

export function buildDatasetFromMapping(
  fileName: string,
  rawRows: Record<string, unknown>[],
  mapping: ColumnMapping
): HRDataset {
  const records: EmployeeRecord[] = rawRows.map((row, idx) => {
    const get = (field: CanonicalField) => {
      const col = mapping[field];
      return col ? row[col] : null;
    };

    const attritionVal = get('attrition');
    const exitTypeRaw = get('exitType');
    const attrition = mapping.attrition
      ? parseBooleanAttrition(attritionVal)
      : mapping.exitType
      ? parseBooleanAttrition(exitTypeRaw)
      : false;

    const exitType = parseExitType(exitTypeRaw, attrition);
    const exitReasonRaw = get('exitReason');
    const exitReason =
      attrition && exitReasonRaw !== null && exitReasonRaw !== undefined && String(exitReasonRaw).trim() !== ''
        ? String(exitReasonRaw).trim()
        : null;
    const idRaw = get('id');
    const deptRaw = get('department');
    const levelRaw = get('jobLevel');
    const locRaw = get('location');

    return {
      id: idRaw ? String(idRaw).trim() : `ROW-${String(idx + 1).padStart(4, '0')}`,
      department: deptRaw && String(deptRaw).trim() ? String(deptRaw).trim() : 'Unspecified Dept',
      jobLevel: normalizeJobLevel(levelRaw),
      location: locRaw && String(locRaw).trim() ? String(locRaw).trim() : 'Unspecified Location',
      attrition,
      exitType,
      exitReason,
      tenureYears: parseNumber(get('tenureYears')),
      overtime: parseBooleanOvertime(get('overtime')),
      jobSatisfaction: parseNumber(get('jobSatisfaction')),
      managerRating: parseNumber(get('managerRating')),
      annualCtc: parseNumber(get('annualCtc')),
      yearsSincePromotion: parseNumber(get('yearsSincePromotion')),
      performanceRating: parseNumber(get('performanceRating')),
      recordDate: parseRecordMonth(get('recordDate')),
    };
  });

  const nonNullValues = (getter: (r: EmployeeRecord) => number | null) =>
    records.map(getter).filter((v): v is number => v !== null);

  const satVals = nonNullValues((r) => r.jobSatisfaction);
  const mgrVals = nonNullValues((r) => r.managerRating);
  const perfVals = nonNullValues((r) => r.performanceRating);
  const payVals = nonNullValues((r) => r.annualCtc);
  const dateVals = records.map((r) => r.recordDate).filter((v): v is string => Boolean(v));
  const satMax = satVals.length ? Math.max(...satVals) : 4;
  const mgrMax = mgrVals.length ? Math.max(...mgrVals) : 5;
  const perfMax = perfVals.length ? Math.max(...perfVals) : 4;

  // Detect whether compensation is in Lakhs (e.g. Annual_CTC_Lakh) or raw currency
  const mappedPayCol = mapping.annualCtc ?? '';
  const payColNorm = mappedPayCol.toLowerCase();
  const maxPay = payVals.length ? Math.max(...payVals) : 0;
  const isLakhUnit =
    payColNorm.includes('lakh') ||
    payColNorm.includes('lac') ||
    (payVals.length > 0 && maxPay <= 300);

  // Threshold for "strong performers": >= 4 on 4/5-point scale, or top 20% if 10-point/100-point scale
  const strongPerformerThreshold =
    perfMax <= 4 ? 4 : perfMax <= 5 ? 4 : Math.round(perfMax * 0.8);

  const availability: DatasetFieldAvailability = {
    hasExitType: Boolean(mapping.exitType) && records.some((r) => r.attrition && r.exitType !== 'Unspecified'),
    hasExitReason: Boolean(mapping.exitReason) && records.some((r) => r.attrition && Boolean(r.exitReason)),
    hasTenure: records.some((r) => r.tenureYears !== null),
    hasOvertime: records.some((r) => r.overtime !== null),
    hasSatisfaction: satVals.length > 0,
    hasManagerRating: mgrVals.length > 0,
    hasPay: payVals.length > 0,
    hasPromotionGap: records.some((r) => r.yearsSincePromotion !== null),
    hasPerformance: perfVals.length > 0,
    hasDates: dateVals.length >= 2 && new Set(dateVals).size >= 2,
    satisfactionMax: satMax <= 4 ? 4 : satMax <= 5 ? 5 : satMax,
    managerRatingMax: mgrMax <= 4 ? 4 : mgrMax <= 5 ? 5 : mgrMax,
    performanceMax: perfMax <= 4 ? 4 : perfMax <= 5 ? 5 : perfMax,
    strongPerformerThreshold,
    payUnit: isLakhUnit ? 'lakh' : 'currency',
    payColumnLabel: mappedPayCol || 'Annual_CTC_Lakh',
    dateColumnLabel: mapping.recordDate || undefined,
  };

  return {
    records,
    metadata: {
      isDemo: false,
      sourceName: fileName,
      loadedAt: new Date().toISOString(),
      totalRows: records.length,
      availability,
      columnMapping: mapping,
    },
  };
}
