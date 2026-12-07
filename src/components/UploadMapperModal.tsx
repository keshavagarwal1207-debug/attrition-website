import { useState, useRef, DragEvent, ChangeEvent } from 'react';
import { CheckCircle2, FileSpreadsheet, Upload, X, AlertCircle, Download } from 'lucide-react';
import { CanonicalField, ColumnMapping, HRDataset } from '../types/hr';
import {
  buildDatasetFromMapping,
  ParsedSheetPreview,
  parseSpreadsheetFile,
} from '../utils/fileParser';
import { downloadSampleTemplateExcel } from '../utils/exportUtils';

interface UploadMapperModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDatasetLoaded: (dataset: HRDataset) => void;
}

const FIELD_META: Array<{ field: CanonicalField; label: string; required: boolean; hint: string }> = [
  { field: 'department', label: 'Department', required: true, hint: 'Functional unit / division' },
  { field: 'jobLevel', label: 'Job Level', required: true, hint: 'Role grade / seniority band' },
  { field: 'location', label: 'Location', required: true, hint: 'Office / city / work hub' },
  { field: 'attrition', label: 'Attrition Status', required: true, hint: 'Yes/No, 1/0, Left/Active' },
  { field: 'exitType', label: 'Exit Type (Optional)', required: false, hint: 'Voluntary vs Involuntary' },
  { field: 'exitReason', label: 'Exit Reason (Optional)', required: false, hint: 'Specific stated reason for leaving' },
  { field: 'tenureYears', label: 'Tenure in Years (Optional)', required: false, hint: 'Years at company' },
  { field: 'overtime', label: 'Overtime (Optional)', required: false, hint: 'Yes/No or True/False' },
  { field: 'jobSatisfaction', label: 'Job Satisfaction (Optional)', required: false, hint: 'Numeric survey score' },
  { field: 'managerRating', label: 'Manager Rating (Optional)', required: false, hint: 'Numeric manager score' },
  { field: 'annualCtc', label: 'Annual CTC (Lakh) / Salary (Optional)', required: false, hint: 'e.g. Annual_CTC_Lakh, CTC, Salary' },
  { field: 'yearsSincePromotion', label: 'Years Since Promotion (Optional)', required: false, hint: 'Numeric years' },
  { field: 'performanceRating', label: 'Performance Rating (Optional)', required: false, hint: 'Numeric appraisal rating' },
  { field: 'recordDate', label: 'Exit / Review Date (Optional)', required: false, hint: 'Date or Month column for trend analysis' },
  { field: 'id', label: 'Employee ID (Optional)', required: false, hint: 'Anonymized code' },
];

export function UploadMapperModal({ isOpen, onClose, onDatasetLoaded }: UploadMapperModalProps) {
  const [preview, setPreview] = useState<ParsedSheetPreview | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFile = async (file: File) => {
    setError(null);
    setIsParsing(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (!ext || !['csv', 'xlsx', 'xls'].includes(ext)) {
        throw new Error('Unsupported file format. Please upload a .csv, .xlsx, or .xls spreadsheet.');
      }
      const parsed = await parseSpreadsheetFile(file);
      setPreview(parsed);
      setMapping(parsed.suggestedMapping);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse spreadsheet file.');
    } finally {
      setIsParsing(false);
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const onFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
  };

  const handleConfirm = () => {
    if (!preview || !mapping) return;
    if (!mapping.attrition && !mapping.exitType) {
      setError('Please map at least the Attrition Status column (or Exit Type) so departures can be calculated.');
      return;
    }
    const dataset = buildDatasetFromMapping(preview.fileName, preview.rawRows, mapping);
    onDatasetLoaded(dataset);
    setPreview(null);
    setMapping(null);
    setError(null);
    onClose();
  };

  const handleClose = () => {
    setError(null);
    setPreview(null);
    setMapping(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 id="upload-modal-title" className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
              Upload HR Employee Dataset (Excel or CSV)
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Processed locally in your browser. Age and gender columns are automatically excluded from evaluation.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close upload dialog"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {!preview || !mapping ? (
          <div className="mt-5 space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
                isDragging
                  ? 'border-blue-600 bg-blue-50/50 dark:border-cyan-400 dark:bg-cyan-500/10'
                  : 'border-slate-300 bg-slate-50/50 dark:border-slate-700 dark:bg-slate-950/50'
              }`}
            >
              <FileSpreadsheet className="h-10 w-10 text-blue-700 dark:text-cyan-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                {isParsing ? 'Reading spreadsheet...' : 'Drag and drop your Excel (.xlsx, .xls) or CSV file here'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Supports standard HR attrition exports and Bennett University BBA project spreadsheets
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={onFileSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-4 text-xs font-medium text-white transition-colors hover:bg-blue-800 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Choose File from Computer
              </button>
            </div>

            <div className="glass-subcard flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                Need a clean reference format for your university dataset?
              </span>
              <button
                type="button"
                onClick={downloadSampleTemplateExcel}
                className="inline-flex items-center gap-1.5 font-medium text-blue-700 hover:text-blue-800 dark:text-cyan-400 dark:hover:text-cyan-300"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Sample Excel Template
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/60 px-4 py-3 text-xs dark:border-cyan-500/40 dark:bg-cyan-950/40">
              <div className="flex items-center gap-2 text-blue-900 dark:text-cyan-200">
                <CheckCircle2 className="h-4 w-4 text-blue-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
                <span>
                  Loaded <strong>{preview.fileName}</strong> · {preview.rawRows.length.toLocaleString('en-IN')} rows ·{' '}
                  {preview.headers.length} columns detected
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreview(null);
                  setMapping(null);
                }}
                className="font-medium text-blue-700 hover:underline dark:text-cyan-400"
              >
                Choose another file
              </button>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Verify Column Mapping
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Unmapped optional fields are marked as unavailable in analytics—no values are ever invented.
              </p>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {FIELD_META.map(({ field, label, required, hint }) => (
                  <div key={field} className="glass-subcard p-3">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor={`map-${field}`} className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        {label}
                      </label>
                      {required && (
                        <span className="text-[11px] font-medium text-blue-700 dark:text-cyan-400">
                          Required
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>
                    <select
                      id={`map-${field}`}
                      value={mapping[field] ?? ''}
                      onChange={(e) =>
                        setMapping({
                          ...mapping,
                          [field]: e.target.value || null,
                        })
                      }
                      className="mt-2 h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400"
                    >
                      <option value="">— Not Mapped / Unavailable —</option>
                      {preview.headers
                        .filter((h) => !/^(age|gender|sex)$/i.test(h.trim()))
                        .map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={handleClose}
                className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="h-10 rounded-lg bg-blue-700 px-5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
              >
                Load Dataset & Analyze
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
