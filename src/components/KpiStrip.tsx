import { MouseEvent, useEffect, useRef, useState } from 'react';
import { Clock, TrendingUp, UserMinus, Users } from 'lucide-react';
import { DatasetMetadata, KpiSummary } from '../types/hr';

interface KpiStripProps {
  kpis: KpiSummary;
  metadata: DatasetMetadata;
}

function useAnimatedNumber(target: number | null, durationMs = 420): number | null {
  const [display, setDisplay] = useState<number | null>(target);
  const currentRef = useRef<number>(target ?? 0);

  useEffect(() => {
    if (target === null) {
      setDisplay(null);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    const startVal = currentRef.current;
    const diff = target - startVal;
    if (Math.abs(diff) < 0.001) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = startVal + diff * eased;
      currentRef.current = val;
      setDisplay(val);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = target;
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return display;
}

function TiltKpiCard({
  label,
  value,
  subtext,
  valueClass,
  glowClass,
  accentBarClass,
  icon: Icon,
}: {
  label: string;
  value: string;
  subtext: string;
  valueClass: string;
  glowClass: string;
  accentBarClass: string;
  icon: typeof Users;
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Math.round(-py * 7 * 10) / 10,
      ry: Math.round(px * 7 * 10) / 10,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  return (
    <div className="[perspective:900px]">
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(0)`,
          transformStyle: 'preserve-3d',
        }}
        className={`glass-panel-interactive relative flex h-full flex-col justify-between overflow-hidden p-5 transition-transform duration-150 ease-out ${glowClass}`}
      >
        {/* Top Luminous Specular Edge */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${accentBarClass}`}
        />

        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
            {label}
          </p>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50/90 text-slate-600 dark:border-slate-800 dark:bg-slate-950/80 dark:text-cyan-400">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        <p className={`mt-2 font-mono-tabular text-3xl font-semibold tracking-tight ${valueClass}`}>
          {value}
        </p>

        <p className="mt-2.5 border-t border-slate-100 pt-2.5 text-xs text-slate-500 tabular-nums dark:border-slate-800/80 dark:text-slate-400">
          {subtext}
        </p>
      </div>
    </div>
  );
}

export function KpiStrip({ kpis, metadata }: KpiStripProps) {
  const animHeadcount = useAnimatedNumber(kpis.totalHeadcount);
  const animExits = useAnimatedNumber(kpis.employeeExits);
  const animRate = useAnimatedNumber(kpis.attritionRate);
  const animTenure = useAnimatedNumber(kpis.avgTenureLeavers);

  const retained = Math.max(0, kpis.totalHeadcount - kpis.employeeExits);
  const retentionRate =
    kpis.totalHeadcount > 0
      ? Math.round((retained / kpis.totalHeadcount) * 1000) / 10
      : 0;

  const cards = [
    {
      label: 'Total Headcount',
      value: Math.round(animHeadcount ?? kpis.totalHeadcount).toLocaleString('en-IN'),
      subtext: `${retained.toLocaleString('en-IN')} active · ${retentionRate}% retained`,
      valueClass: 'text-slate-900 dark:text-cyan-300',
      glowClass: 'dark:hover:border-cyan-500/50',
      accentBarClass: 'bg-gradient-to-r from-cyan-400 via-blue-500 to-transparent',
      icon: Users,
    },
    {
      label: 'Employee Exits',
      value: Math.round(animExits ?? kpis.employeeExits).toLocaleString('en-IN'),
      subtext: metadata.availability.hasExitType
        ? `${kpis.voluntaryExits} voluntary · ${kpis.involuntaryExits} involuntary`
        : 'Exit type breakdown not in file',
      valueClass: 'text-slate-900 dark:text-violet-300',
      glowClass: 'dark:hover:border-violet-500/50',
      accentBarClass: 'bg-gradient-to-r from-violet-400 via-blue-500 to-transparent',
      icon: UserMinus,
    },
    {
      label: 'Attrition Rate',
      value: `${(animRate ?? kpis.attritionRate).toFixed(1)}%`,
      subtext:
        metadata.availability.hasExitType && kpis.voluntaryAttritionRate !== null
          ? `${kpis.voluntaryAttritionRate.toFixed(1)}% voluntary attrition rate`
          : `${kpis.employeeExits} of ${kpis.totalHeadcount} employees exited`,
      valueClass:
        kpis.attritionRate >= 20
          ? 'text-rose-700 dark:text-rose-400'
          : kpis.attritionRate >= 12
          ? 'text-amber-700 dark:text-amber-300'
          : 'text-blue-700 dark:text-blue-400',
      glowClass: 'dark:hover:border-blue-500/50',
      accentBarClass:
        kpis.attritionRate >= 20
          ? 'bg-gradient-to-r from-rose-500 via-amber-400 to-transparent'
          : 'bg-gradient-to-r from-blue-500 via-cyan-400 to-transparent',
      icon: TrendingUp,
    },
    {
      label: 'Average Tenure of Leavers',
      value: animTenure !== null ? `${animTenure.toFixed(1)} yrs` : 'Not in File',
      subtext:
        kpis.avgTenureActive !== null
          ? `vs ${kpis.avgTenureActive.toFixed(1)} yrs avg active tenure`
          : metadata.availability.hasTenure
          ? 'No leavers in active filter'
          : 'Tenure column not mapped',
      valueClass: 'text-slate-900 dark:text-slate-100',
      glowClass: 'dark:hover:border-cyan-500/50',
      accentBarClass: 'bg-gradient-to-r from-emerald-400 via-cyan-500 to-transparent',
      icon: Clock,
    },
  ];

  return (
    <section aria-label="Key attrition metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <TiltKpiCard key={card.label} {...card} />
      ))}
    </section>
  );
}
