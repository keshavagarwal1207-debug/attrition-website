import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Compass, Filter, HelpCircle, Search, X } from 'lucide-react';
import { AnalyticsSnapshot, FilterState } from '../types/hr';

interface SearchEntry {
  id: string;
  category: 'Section' | 'Filter: Department' | 'Filter: Job Level' | 'Filter: Location' | 'Business Question' | 'Action Plan';
  title: string;
  subtitle: string;
  href?: string;
  applyFilter?: Partial<FilterState>;
}

interface GlobalSearchBarProps {
  snapshot: AnalyticsSnapshot;
  departments: string[];
  jobLevels: string[];
  locations: string[];
  onNavigateSection: (href: string) => void;
  onApplyFilter: (partial: Partial<FilterState>) => void;
}

const SECTION_ENTRIES: SearchEntry[] = [
  { id: 'sec-overview', category: 'Section', title: '1. Overview & 3D KPIs', subtitle: 'Executive KPIs, 3D stage, charts & active filters', href: '#overview' },
  { id: 'sec-ai', category: 'Section', title: '2. AI HR Copilot', subtitle: 'Natural-language dataset chat & calculation evidence', href: '#ai-hr-analyst' },
  { id: 'sec-story', category: 'Section', title: '3. Story Desk', subtitle: 'Context, Observed Insights & Recommended Action', href: '#story-desk' },
  { id: 'sec-heatmap', category: 'Section', title: '4. Department Heatmap', subtitle: 'Compare attrition, retention, exits, tenure, overtime & satisfaction', href: '#department-heatmap' },
  { id: 'sec-sim', category: 'Section', title: '5. What-If Simulator', subtitle: 'Hypothetical exit reduction modeling sliders', href: '#what-if-simulator' },
  { id: 'sec-q', category: 'Section', title: '6. 12 Business Questions', subtitle: 'Data-backed answers to all 12 HR questions', href: '#business-questions' },
  { id: 'sec-act', category: 'Section', title: '7. HR Action Plan', subtitle: '3 practical retention actions & measurable targets', href: '#action-plan' },
  { id: 'sec-data', category: 'Section', title: '8. Dataset Management', subtitle: 'Mapped columns, missing values & anonymized preview', href: '#dataset-audit' },
  { id: 'sec-rep', category: 'Section', title: '9. Executive Reports', subtitle: 'Download PDF Report, Story Brief, Excel & CSV exports', href: '#executive-reports' },
  { id: 'sec-3d', category: 'Section', title: '3D Attrition Stage', subtitle: 'Interactive WebGL 3D departments, donut, salary & levels', href: '#three-analytics' },
  { id: 'sec-charts', category: 'Section', title: 'Advanced Workforce Charts', subtitle: 'Tenure, CTC bands, promotion gap, strong performers & trend', href: '#charts-section' },
];

export function GlobalSearchBar({
  snapshot,
  departments,
  jobLevels,
  locations,
  onNavigateSection,
  onApplyFilter,
}: GlobalSearchBarProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const allEntries = useMemo<SearchEntry[]>(() => {
    const deptEntries: SearchEntry[] = departments.map((d) => ({
      id: `dept-${d}`,
      category: 'Filter: Department',
      title: d,
      subtitle: 'Apply department filter and jump to heatmap',
      href: '#department-heatmap',
      applyFilter: { department: d },
    }));
    const levelEntries: SearchEntry[] = jobLevels.map((l) => ({
      id: `lvl-${l}`,
      category: 'Filter: Job Level',
      title: l,
      subtitle: 'Apply job level filter',
      href: '#overview',
      applyFilter: { jobLevel: l },
    }));
    const locEntries: SearchEntry[] = locations.map((loc) => ({
      id: `loc-${loc}`,
      category: 'Filter: Location',
      title: loc,
      subtitle: 'Apply location filter',
      href: '#overview',
      applyFilter: { location: loc },
    }));
    const qEntries: SearchEntry[] = snapshot.questions.map((q) => ({
      id: `q-${q.id}`,
      category: 'Business Question',
      title: `Q${q.number}: ${q.topic}`,
      subtitle: q.question,
      href: '#business-questions',
    }));
    const actEntries: SearchEntry[] = snapshot.actions.map((a) => ({
      id: `act-${a.id}`,
      category: 'Action Plan',
      title: `${a.priority}: ${a.title}`,
      subtitle: a.targetCohort,
      href: '#action-plan',
    }));

    return [
      ...SECTION_ENTRIES,
      ...deptEntries,
      ...levelEntries,
      ...locEntries,
      ...qEntries,
      ...actEntries,
    ];
  }, [departments, jobLevels, locations, snapshot.questions, snapshot.actions]);

  const results = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return SECTION_ENTRIES.slice(0, 8);
    }
    return allEntries
      .filter(
        (item) =>
          item.title.toLowerCase().includes(trimmed) ||
          item.subtitle.toLowerCase().includes(trimmed) ||
          item.category.toLowerCase().includes(trimmed)
      )
      .slice(0, 10);
  }, [query, allEntries]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, results.length]);

  // Global Ctrl+K / "/" keyboard shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === '/' && !isInput) {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Outside click closes dropdown
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const executeEntry = (entry: SearchEntry) => {
    if (entry.applyFilter) {
      onApplyFilter(entry.applyFilter);
    }
    if (entry.href) {
      onNavigateSection(entry.href);
    }
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400 dark:text-slate-500"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-label="Global search across sections, departments, questions, and filters"
          title="Search sections, departments, questions, or filters (Ctrl+K or /)"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActiveIdx((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen(true);
              setActiveIdx((prev) =>
                results.length > 0 ? (prev - 1 + results.length) % results.length : 0
              );
            } else if (e.key === 'Enter' && open && results[activeIdx]) {
              e.preventDefault();
              executeEntry(results[activeIdx]);
            } else if (e.key === 'Escape') {
              setOpen(false);
              inputRef.current?.blur();
            }
          }}
          placeholder="Search sections, departments, 12 questions... (Ctrl+K)"
          className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-14 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-500"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-2 hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono-tabular text-[10px] text-slate-400 sm:inline-block dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            Ctrl+K
          </kbd>
        )}
      </div>

      {open && (
        <div className="absolute right-0 left-0 z-50 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-slate-700/90 dark:bg-slate-950/98">
          {results.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching sections, filters, or questions found.
            </div>
          ) : (
            results.map((item, idx) => {
              const Icon = item.category.startsWith('Filter')
                ? Filter
                : item.category === 'Business Question'
                ? HelpCircle
                : Compass;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => executeEntry(item)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                    idx === activeIdx
                      ? 'bg-blue-50 text-blue-900 dark:bg-cyan-500/15 dark:text-cyan-200'
                      : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{item.title}</p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {item.category} · {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
