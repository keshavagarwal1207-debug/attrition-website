import { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  CheckSquare,
  Database,
  FileDown,
  FileText,
  Grid,
  HelpCircle,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sliders,
  Sparkles,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { buildDemoDataset } from './data/demoDataset';
import { FilterState, HRDataset } from './types/hr';
import { buildAnalyticsSnapshot } from './utils/analyticsEngine';
import {
  downloadBusinessStoryBrief,
  downloadSampleTemplateExcel,
  exportFilteredToCsv,
  exportFilteredToExcel,
} from './utils/exportUtils';
import { generateExecutivePdfReport } from './utils/pdfReportGenerator';
import { GlobalSearchBar } from './components/GlobalSearchBar';
import { DataAlertsBell } from './components/DataAlertsBell';
import { FilterToolbar } from './components/FilterToolbar';
import { KpiStrip } from './components/KpiStrip';
import { ThreeAttritionCanvas } from './components/ThreeAttritionCanvas';
import { DepartmentHeatmap } from './components/DepartmentHeatmap';
import { WhatIfSimulator } from './components/WhatIfSimulator';
import { ChartsGrid } from './components/ChartsGrid';
import { AiHrAnalyst } from './components/AiHrAnalyst';
import { StoryDeskPanel } from './components/StoryDeskPanel';
import { BusinessQuestionsDesk } from './components/BusinessQuestionsDesk';
import { ActionRecommendations } from './components/ActionRecommendations';
import { DatasetAuditView } from './components/DatasetAuditView';
import { ExecutiveReportsCenter } from './components/ExecutiveReportsCenter';
import { UploadMapperModal } from './components/UploadMapperModal';

const NAV_ITEMS = [
  { href: '#overview', shortLabel: 'Overview', label: 'Overview', icon: LayoutDashboard },
  { href: '#ai-hr-analyst', shortLabel: 'AI HR Copilot', label: 'AI HR Copilot', icon: Bot },
  { href: '#story-desk', shortLabel: 'Story Desk', label: 'Story Desk', icon: FileText },
  { href: '#department-heatmap', shortLabel: 'Department Heatmap', label: 'Department Heatmap', icon: Grid },
  { href: '#what-if-simulator', shortLabel: 'What-If Simulator', label: 'What-If Simulator', icon: Sliders },
  { href: '#business-questions', shortLabel: '12 Questions', label: '12 Business Questions', icon: HelpCircle },
  { href: '#action-plan', shortLabel: 'HR Action Plan', label: 'HR Action Plan', icon: CheckSquare },
  { href: '#dataset-audit', shortLabel: 'Dataset Mgmt', label: 'Dataset Management', icon: Database },
  { href: '#executive-reports', shortLabel: 'Executive Reports', label: 'Executive Reports', icon: FileDown },
];

export default function App() {
  const [dataset, setDataset] = useState<HRDataset>(() => buildDemoDataset());
  const [filters, setFilters] = useState<FilterState>({
    department: 'All',
    jobLevel: 'All',
    location: 'All',
  });
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeNav, setActiveNav] = useState('#overview');
  const [isBooting, setIsBooting] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
    return true;
  });
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('attritionlens-theme');
      if (saved === 'light') return false;
      if (saved === 'dark') return true;
    } catch {
      // Ignore storage errors
    }
    return true;
  });

  useEffect(() => {
    if (!isBooting) return;
    const timer = window.setTimeout(() => setIsBooting(false), 480);
    return () => window.clearTimeout(timer);
  }, [isBooting]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem('attritionlens-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  const filterOptions = useMemo(() => {
    const deptSet = new Set<string>();
    const levelSet = new Set<string>();
    const locSet = new Set<string>();
    dataset.records.forEach((r) => {
      deptSet.add(r.department);
      levelSet.add(r.jobLevel);
      locSet.add(r.location);
    });
    return {
      departments: Array.from(deptSet).sort(),
      jobLevels: Array.from(levelSet).sort(),
      locations: Array.from(locSet).sort(),
    };
  }, [dataset.records]);

  const filteredRecords = useMemo(() => {
    return dataset.records.filter((r) => {
      if (filters.department !== 'All' && r.department !== filters.department) return false;
      if (filters.jobLevel !== 'All' && r.jobLevel !== filters.jobLevel) return false;
      if (filters.location !== 'All' && r.location !== filters.location) return false;
      return true;
    });
  }, [dataset.records, filters]);

  const snapshot = useMemo(
    () => buildAnalyticsSnapshot(dataset.records, filteredRecords, dataset.metadata, filters),
    [dataset.records, filteredRecords, dataset.metadata, filters]
  );

  const handleDatasetLoaded = (next: HRDataset) => {
    setDataset(next);
    setFilters({ department: 'All', jobLevel: 'All', location: 'All' });
  };

  const handleResetDemo = () => {
    setDataset(buildDemoDataset());
    setFilters({ department: 'All', jobLevel: 'All', location: 'All' });
  };

  const handleSelectPartialFilter = (partial: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...partial }));
  };

  const handleSelectDepartmentDrilldown = (dept: string) => {
    setFilters((prev) => ({
      ...prev,
      department: dept === 'All' ? 'All' : prev.department === dept ? 'All' : dept,
    }));
  };

  const navigateToSection = (href: string) => {
    setActiveNav(href);
    const id = href.replace('#', '');
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const renderSidebarContent = (collapsed: boolean, onNavigate?: () => void) => (
    <div className="flex h-full flex-col justify-between gap-4 p-3.5">
      <div className="space-y-4">
        {/* Brand Wordmark & Collapse Toggle */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-3.5 dark:border-slate-800/80">
          {!collapsed && (
            <a
              href="#overview"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('#overview');
                onNavigate?.();
              }}
              className="min-w-0"
            >
              <span className="block truncate font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
                AttritionLens
              </span>
              <span className="block truncate text-[11px] font-medium text-cyan-700 dark:text-cyan-400">
                AI HR Intelligence
              </span>
            </a>
          )}

          {!onNavigate && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((p) => !p)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {/* Active Dataset Provenance Summary */}
        {!collapsed ? (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/90 p-3 text-xs dark:border-slate-800/80 dark:bg-slate-950/70">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Active Source</p>
            <p
              className={`mt-0.5 font-semibold ${
                dataset.metadata.isDemo
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {dataset.metadata.isDemo ? 'Illustrative Demo Data' : 'Uploaded Dataset'}
            </p>
            <p
              className="mt-0.5 truncate text-[11px] text-slate-600 dark:text-slate-400"
              title={dataset.metadata.sourceName}
            >
              {dataset.metadata.sourceName}
            </p>
            <p className="mt-1.5 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
              {filteredRecords.length.toLocaleString('en-IN')} / {dataset.records.length.toLocaleString('en-IN')} records
            </p>
          </div>
        ) : (
          <div
            title={`${dataset.metadata.isDemo ? 'Demo Data' : dataset.metadata.sourceName} (${filteredRecords.length}/${dataset.records.length})`}
            className="flex items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50 py-2 font-mono-tabular text-[11px] font-bold text-cyan-700 dark:border-slate-800 dark:bg-slate-950 dark:text-cyan-400"
          >
            {filteredRecords.length}
          </div>
        )}

        {/* 9 Navigation Sections */}
        <nav aria-label="Dashboard sections" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                title={item.label}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToSection(item.href);
                  onNavigate?.();
                }}
                className={`flex items-center ${collapsed ? 'justify-center px-2' : 'gap-3 px-3'} rounded-lg py-2 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm dark:bg-cyan-500/15 dark:text-cyan-300 dark:ring-1 dark:ring-cyan-500/30'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-50'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </a>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Bottom Utilities */}
      <div className="space-y-2 border-t border-slate-200/80 pt-3.5 dark:border-slate-800/80">
        <button
          type="button"
          title="Upload Excel or CSV dataset"
          onClick={() => {
            setIsUploadOpen(true);
            onNavigate?.();
          }}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
        >
          <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {!collapsed && <span>Upload Excel / CSV</span>}
        </button>

        <button
          type="button"
          title="Generate Executive PDF Report"
          disabled={filteredRecords.length === 0}
          onClick={() => {
            generateExecutivePdfReport(snapshot, dataset.metadata, filters);
            onNavigate?.();
          }}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-3 text-xs font-medium text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
        >
          <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {!collapsed && <span>Download PDF Report</span>}
        </button>

        <button
          type="button"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Navy Theme'}
          onClick={() => setIsDark((prev) => !prev)}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-950/80 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {isDark ? (
            <Sun className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
          ) : (
            <Moon className="h-3.5 w-3.5 shrink-0 text-blue-700" aria-hidden="true" />
          )}
          {!collapsed && <span>{isDark ? 'Light Mode' : 'Dark Navy'}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-[#040816] dark:text-slate-100">
        {/* Professional Initialization Loading Overlay */}
        {isBooting && (
          <div
            aria-label="Initializing AttritionLens platform"
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#040816]/95 backdrop-blur-md transition-opacity duration-300"
          >
            <div className="relative flex h-16 w-16 items-center justify-center">
              <div className="absolute inset-0 animate-spin rounded-full border-2 border-cyan-500/20 border-t-cyan-400" />
              <Sparkles className="h-6 w-6 text-cyan-400" aria-hidden="true" />
            </div>
            <p className="mt-4 font-display text-lg font-bold tracking-tight text-slate-50">
              AttritionLens Intelligence Platform
            </p>
            <p className="mt-1 text-xs text-cyan-300">
              Calibrating 3D workforce analytics & AI HR Copilot...
            </p>
          </div>
        )}

        {/* Futuristic Dark Atmosphere Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 hidden overflow-hidden dark:block"
        >
          <div className="absolute -top-40 left-1/4 h-[480px] w-[480px] rounded-full bg-blue-600/12 blur-[120px]" />
          <div className="absolute top-1/3 right-10 h-[420px] w-[420px] rounded-full bg-cyan-500/10 blur-[120px]" />
          <div className="absolute bottom-0 left-1/3 h-[380px] w-[380px] rounded-full bg-violet-600/10 blur-[120px]" />
        </div>

        <div className="relative z-10 flex min-h-screen">
          {/* Desktop Collapsible Persistent Sidebar */}
          <aside
            aria-label="Primary sidebar navigation"
            className={`hidden lg:block shrink-0 border-r border-slate-200/80 bg-white/90 backdrop-blur-md transition-all duration-200 dark:border-slate-800/80 dark:bg-slate-950/75 no-print ${
              sidebarCollapsed ? 'w-20' : 'w-64'
            }`}
          >
            <div className="sticky top-0 h-screen overflow-y-auto">
              {renderSidebarContent(sidebarCollapsed)}
            </div>
          </aside>

          {/* Mobile Slide-Over Drawer */}
          {mobileDrawerOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden no-print">
              <div
                className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
                onClick={() => setMobileDrawerOpen(false)}
              />
              <aside className="relative z-10 h-full w-72 max-w-[85vw] overflow-y-auto border-r border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center justify-end px-4 pt-3">
                  <button
                    type="button"
                    onClick={() => setMobileDrawerOpen(false)}
                    aria-label="Close navigation menu"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {renderSidebarContent(false, () => setMobileDrawerOpen(false))}
              </aside>
            </div>
          )}

          {/* Main Workspace Column */}
          <div className="flex min-w-0 flex-1 flex-col">
            {/* Top Executive Bar with Global Search & Data Alerts Notification Panel */}
            <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85 no-print">
              <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
                <div className="flex flex-1 items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileDrawerOpen(true)}
                    aria-label="Open navigation menu"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 lg:hidden dark:border-slate-700 dark:text-slate-200 shrink-0"
                  >
                    <Menu className="h-4 w-4" />
                  </button>

                  <span className="font-display text-sm font-bold tracking-tight text-slate-900 sm:hidden dark:text-slate-50 shrink-0">
                    AttritionLens
                  </span>

                  <GlobalSearchBar
                    snapshot={snapshot}
                    departments={filterOptions.departments}
                    jobLevels={filterOptions.jobLevels}
                    locations={filterOptions.locations}
                    onNavigateSection={navigateToSection}
                    onApplyFilter={handleSelectPartialFilter}
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <DataAlertsBell
                    snapshot={snapshot}
                    metadata={dataset.metadata}
                    filters={filters}
                    filteredCount={filteredRecords.length}
                    onNavigateSection={navigateToSection}
                    onOpenUpload={() => setIsUploadOpen(true)}
                  />

                  <button
                    type="button"
                    onClick={() => generateExecutivePdfReport(snapshot, dataset.metadata, filters)}
                    disabled={filteredRecords.length === 0}
                    title="Download Executive PDF Report"
                    className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg border border-violet-300/70 bg-violet-50 px-3 text-xs font-medium text-violet-900 transition-colors hover:bg-violet-100 disabled:opacity-50 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-200 dark:hover:bg-violet-500/25 whitespace-nowrap shrink-0"
                  >
                    <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                    PDF Report
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsDark((prev) => !prev)}
                    aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                    title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    {isDark ? (
                      <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    ) : (
                      <Moon className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                    )}
                    <span className="hidden md:inline">{isDark ? 'Light' : 'Dark'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsUploadOpen(true)}
                    title="Upload Excel or CSV dataset"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white transition-colors hover:bg-blue-700 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Upload Dataset</span>
                  </button>
                </div>
              </div>
            </header>

            <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              {/* Futuristic Executive Intelligence Landing Hero */}
              <motion.section
                id="overview"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="glass-panel relative overflow-hidden p-5 sm:p-7"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 right-0 h-56 w-56 rounded-full bg-cyan-500/10 blur-3xl dark:bg-cyan-400/15"
                />

                <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                  <div className="max-w-3xl">
                    <p className="text-xs font-medium text-blue-700 dark:text-cyan-400">
                      Bennett University BBA Semester 5 · Enterprise AI HR Intelligence Platform
                    </p>
                    <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance dark:text-slate-50">
                      AttritionLens: HR Attrition Story Desk
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                      Interactive 3D workforce analytics, Department Risk Heatmap, What-If Retention Simulator, and grounded AI HR Copilot translating HR records into measurable executive action.
                    </p>
                  </div>

                  <div className="flex flex-col items-start gap-2 lg:items-end">
                    <div className="text-xs lg:text-right">
                      <span
                        className={
                          dataset.metadata.isDemo
                            ? 'font-semibold text-amber-700 dark:text-amber-300'
                            : 'font-semibold text-emerald-700 dark:text-emerald-400'
                        }
                      >
                        {dataset.metadata.isDemo
                          ? 'Mode: Illustrative Demo Data'
                          : 'Mode: Uploaded Dataset Active'}
                      </span>
                      <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                        {dataset.metadata.isDemo
                          ? 'Upload HR_Attrition_Dataset.xlsx or CSV for actual findings'
                          : dataset.metadata.sourceName}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => navigateToSection('#ai-hr-analyst')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white transition-colors hover:bg-blue-700 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
                      >
                        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                        Launch AI Copilot
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateToSection('#what-if-simulator')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Sliders className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
                        What-If Simulator
                      </button>
                      <button
                        type="button"
                        onClick={() => generateExecutivePdfReport(snapshot, dataset.metadata, filters)}
                        disabled={filteredRecords.length === 0}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <FileDown className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
                        Executive PDF
                      </button>
                    </div>
                  </div>
                </div>

                {/* All 9 Navigation Sections Quick Jump */}
                <nav
                  aria-label="Quick section jump bar"
                  className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 pt-3.5 dark:border-slate-800/80"
                >
                  <span className="mr-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Sections:
                  </span>
                  {NAV_ITEMS.map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToSection(item.href);
                      }}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        activeNav === item.href
                          ? 'bg-blue-50 text-blue-700 dark:bg-cyan-500/15 dark:text-cyan-300'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-slate-100'
                      }`}
                    >
                      {item.shortLabel}
                    </a>
                  ))}
                </nav>
              </motion.section>

              {/* Interactive Filter & Export Toolbar */}
              <FilterToolbar
                filters={filters}
                departments={filterOptions.departments}
                jobLevels={filterOptions.jobLevels}
                locations={filterOptions.locations}
                filteredCount={filteredRecords.length}
                totalCount={dataset.records.length}
                metadata={dataset.metadata}
                onFilterChange={setFilters}
                onResetFilters={() => setFilters({ department: 'All', jobLevel: 'All', location: 'All' })}
                onOpenUpload={() => setIsUploadOpen(true)}
                onResetDemo={handleResetDemo}
                onExportCsv={() => exportFilteredToCsv(filteredRecords, dataset.metadata)}
                onExportExcel={() => exportFilteredToExcel(filteredRecords, dataset.metadata)}
                onDownloadStory={() => downloadBusinessStoryBrief(snapshot, dataset.metadata, filters)}
                onDownloadPdf={() => generateExecutivePdfReport(snapshot, dataset.metadata, filters)}
              />

              {/* 4 Animated 3D KPI Cards */}
              <KpiStrip kpis={snapshot.kpis} metadata={dataset.metadata} />

              {/* Interactive 3D WebGL Workforce Stage */}
              <ThreeAttritionCanvas
                snapshot={snapshot}
                metadata={dataset.metadata}
                filters={filters}
                isDark={isDark}
                onSelectDepartment={handleSelectDepartmentDrilldown}
              />

              {/* Interactive Department Risk Comparison Heatmap */}
              <DepartmentHeatmap
                snapshot={snapshot}
                metadata={dataset.metadata}
                filters={filters}
                onSelectDepartment={handleSelectDepartmentDrilldown}
              />

              {/* Interactive What-If Retention Simulator */}
              <WhatIfSimulator
                filteredRecords={filteredRecords}
                snapshot={snapshot}
                metadata={dataset.metadata}
                filters={filters}
              />

              {/* Advanced Workforce Charts, Annual CTC Bands, Promotion/Performer & Retention Trend */}
              <div id="charts-section">
                <ChartsGrid
                  snapshot={snapshot}
                  metadata={dataset.metadata}
                  filters={filters}
                  onSelectFilter={handleSelectPartialFilter}
                />
              </div>

              {/* Dedicated AI HR Copilot Workspace */}
              <AiHrAnalyst
                snapshot={snapshot}
                metadata={dataset.metadata}
                filters={filters}
              />

              {/* Context, Insight, Recommended Action Story Panel */}
              <StoryDeskPanel
                story={snapshot.story}
                onDownloadStory={() => downloadBusinessStoryBrief(snapshot, dataset.metadata, filters)}
                onDownloadPdf={() => generateExecutivePdfReport(snapshot, dataset.metadata, filters)}
              />

              {/* 12 Business Questions Desk */}
              <BusinessQuestionsDesk
                questions={snapshot.questions}
                isDemo={dataset.metadata.isDemo}
              />

              {/* 3 Practical HR Actions with Measurable Success Indicators */}
              <ActionRecommendations
                actions={snapshot.actions}
                isDemo={dataset.metadata.isDemo}
              />

              {/* Dataset Management & Anonymized Preview */}
              <DatasetAuditView
                records={filteredRecords}
                metadata={dataset.metadata}
              />

              {/* Executive Reports & Exports Center (Section 9) */}
              <ExecutiveReportsCenter
                snapshot={snapshot}
                metadata={dataset.metadata}
                filters={filters}
                filteredCount={filteredRecords.length}
                onDownloadPdf={() => generateExecutivePdfReport(snapshot, dataset.metadata, filters)}
                onDownloadStory={() => downloadBusinessStoryBrief(snapshot, dataset.metadata, filters)}
                onExportExcel={() => exportFilteredToExcel(filteredRecords, dataset.metadata)}
                onExportCsv={() => exportFilteredToCsv(filteredRecords, dataset.metadata)}
                onDownloadTemplate={downloadSampleTemplateExcel}
              />
            </main>

            <footer className="border-t border-slate-200/80 bg-white/80 py-5 text-xs text-slate-500 dark:border-slate-800/80 dark:bg-slate-950/75 dark:text-slate-400">
              <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
                <span>
                  AttritionLens: Enterprise AI HR Intelligence Platform · Bennett University BBA Semester 5
                </span>
                <span>
                  Reports cohort associations only · Excludes age, gender, and individual employee scoring
                </span>
              </div>
            </footer>
          </div>
        </div>

        <UploadMapperModal
          isOpen={isUploadOpen}
          onClose={() => setIsUploadOpen(false)}
          onDatasetLoaded={handleDatasetLoaded}
        />
      </div>
    </MotionConfig>
  );
}
