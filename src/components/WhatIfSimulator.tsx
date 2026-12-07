import { useMemo, useState } from 'react';
import { AlertTriangle, Calculator, RotateCcw, Sliders } from 'lucide-react';
import { AnalyticsSnapshot, DatasetMetadata, EmployeeRecord, FilterState } from '../types/hr';

interface WhatIfSimulatorProps {
  filteredRecords: EmployeeRecord[];
  snapshot: AnalyticsSnapshot;
  metadata: DatasetMetadata;
  filters: FilterState;
}

export function WhatIfSimulator({
  filteredRecords,
  snapshot,
  metadata,
  filters,
}: WhatIfSimulatorProps) {
  const [overtimeReductionPct, setOvertimeReductionPct] = useState(35);
  const [satisfactionLiftPct, setSatisfactionLiftPct] = useState(30);
  const [managerUpliftPct, setManagerUpliftPct] = useState(25);
  const [retentionBoostPct, setRetentionBoostPct] = useState(10);
  const [showMethod, setShowMethod] = useState(true);

  const sim = useMemo(() => {
    const totalHc = filteredRecords.length;
    const baseExits = snapshot.kpis.employeeExits;
    const baseRate = snapshot.kpis.attritionRate;

    if (totalHc === 0 || baseExits === 0) {
      return {
        totalHc,
        baseExits,
        baseRate,
        simExits: baseExits,
        simRate: baseRate,
        avoidedExits: 0,
        avoidedPctOfExits: 0,
        ot: { available: false, affectedHc: 0, rateA: 0, rateB: 0, avoided: 0 },
        sat: { available: false, affectedHc: 0, rateA: 0, rateB: 0, avoided: 0 },
        mgr: { available: false, affectedHc: 0, rateA: 0, rateB: 0, avoided: 0 },
        ret: { avoided: 0 },
      };
    }

    // 1. Overtime Lever
    const otYes = filteredRecords.filter((r) => r.overtime === true);
    const otNo = filteredRecords.filter((r) => r.overtime === false);
    const otRateYes = otYes.length > 0 ? otYes.filter((r) => r.attrition).length / otYes.length : 0;
    const otRateNo = otNo.length > 0 ? otNo.filter((r) => r.attrition).length / otNo.length : 0;
    const otAvail = metadata.availability.hasOvertime && otYes.length > 0 && otNo.length > 0;
    const otGap = otAvail ? Math.max(0, otRateYes - otRateNo) : 0;
    const otAvoidedRaw = otYes.length * (overtimeReductionPct / 100) * otGap;

    // 2. Job Satisfaction Lever
    const satThresh = metadata.availability.satisfactionMax <= 4 ? 2 : 3;
    const satLow = filteredRecords.filter((r) => r.jobSatisfaction !== null && r.jobSatisfaction <= satThresh);
    const satHigh = filteredRecords.filter((r) => r.jobSatisfaction !== null && r.jobSatisfaction > satThresh);
    const satRateLow = satLow.length > 0 ? satLow.filter((r) => r.attrition).length / satLow.length : 0;
    const satRateHigh = satHigh.length > 0 ? satHigh.filter((r) => r.attrition).length / satHigh.length : 0;
    const satAvail = metadata.availability.hasSatisfaction && satLow.length > 0 && satHigh.length > 0;
    const satGap = satAvail ? Math.max(0, satRateLow - satRateHigh) : 0;
    const satAvoidedRaw = satLow.length * (satisfactionLiftPct / 100) * satGap;

    // 3. Manager Rating Lever
    const mgrThresh = 2;
    const mgrLow = filteredRecords.filter((r) => r.managerRating !== null && r.managerRating <= mgrThresh);
    const mgrHigh = filteredRecords.filter((r) => r.managerRating !== null && r.managerRating > mgrThresh);
    const mgrRateLow = mgrLow.length > 0 ? mgrLow.filter((r) => r.attrition).length / mgrLow.length : 0;
    const mgrRateHigh = mgrHigh.length > 0 ? mgrHigh.filter((r) => r.attrition).length / mgrHigh.length : 0;
    const mgrAvail = metadata.availability.hasManagerRating && mgrLow.length > 0 && mgrHigh.length > 0;
    const mgrGap = mgrAvail ? Math.max(0, mgrRateLow - mgrRateHigh) : 0;
    const mgrAvoidedRaw = mgrLow.length * (managerUpliftPct / 100) * mgrGap;

    // Overlap dampening across the 3 cohort levers so combined avoided exits never exceed overlapping cohorts unrealistically
    const rawSum = otAvoidedRaw + satAvoidedRaw + mgrAvoidedRaw;
    const overlapDampened =
      rawSum > 0 ? baseExits * (1 - Math.exp(-rawSum / Math.max(1, baseExits))) : 0;
    const scale = rawSum > 0 ? overlapDampened / rawSum : 0;

    const otAvoided = Math.round(otAvoidedRaw * scale * 10) / 10;
    const satAvoided = Math.round(satAvoidedRaw * scale * 10) / 10;
    const mgrAvoided = Math.round(mgrAvoidedRaw * scale * 10) / 10;

    const afterCohortExits = Math.max(0, baseExits - overlapDampened);
    const retAvoidedRaw = afterCohortExits * (retentionBoostPct / 100);
    const totalAvoided = Math.min(baseExits, Math.round(overlapDampened + retAvoidedRaw));
    const simExits = Math.max(0, baseExits - totalAvoided);
    const simRate = Math.round((simExits / totalHc) * 1000) / 10;
    const avoidedPctOfExits = Math.round((totalAvoided / baseExits) * 1000) / 10;

    return {
      totalHc,
      baseExits,
      baseRate,
      simExits,
      simRate,
      avoidedExits: totalAvoided,
      avoidedPctOfExits,
      ot: {
        available: otAvail,
        affectedHc: otYes.length,
        rateA: Math.round(otRateYes * 1000) / 10,
        rateB: Math.round(otRateNo * 1000) / 10,
        avoided: otAvoided,
      },
      sat: {
        available: satAvail,
        affectedHc: satLow.length,
        rateA: Math.round(satRateLow * 1000) / 10,
        rateB: Math.round(satRateHigh * 1000) / 10,
        avoided: satAvoided,
      },
      mgr: {
        available: mgrAvail,
        affectedHc: mgrLow.length,
        rateA: Math.round(mgrRateLow * 1000) / 10,
        rateB: Math.round(mgrRateHigh * 1000) / 10,
        avoided: mgrAvoided,
      },
      ret: { avoided: Math.round(retAvoidedRaw * 10) / 10 },
    };
  }, [
    filteredRecords,
    snapshot.kpis,
    metadata.availability,
    overtimeReductionPct,
    satisfactionLiftPct,
    managerUpliftPct,
    retentionBoostPct,
  ]);

  const handleReset = () => {
    setOvertimeReductionPct(0);
    setSatisfactionLiftPct(0);
    setManagerUpliftPct(0);
    setRetentionBoostPct(0);
  };

  return (
    <section
      id="what-if-simulator"
      aria-label="Hypothetical retention what-if simulator"
      className="glass-panel p-5 sm:p-7"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800/80">
        <div>
          <p className="text-xs font-medium text-violet-700 dark:text-violet-400">
            Hypothetical Scenario Modeling · {metadata.isDemo ? 'Illustrative Demo Scope' : metadata.sourceName}
          </p>
          <h2 className="mt-1 flex items-center gap-2 font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
            <Sliders className="h-5 w-5 text-blue-600 dark:text-cyan-400" aria-hidden="true" />
            What-If Retention Simulator
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Adjust hypothetical cohort improvements for {filters.department === 'All' ? 'all departments' : filters.department} to explore potential exit reductions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setShowMethod((p) => !p)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Calculator className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
            {showMethod ? 'Hide Methodology' : 'Show Methodology'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Zero Sliders
          </button>
        </div>
      </div>

      {/* Mandatory Hypothetical Simulation Notice */}
      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50/85 px-4 py-3 text-xs text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
        <div>
          <span className="font-semibold">Hypothetical Simulation Only — Not an Actual Prediction:</span>{' '}
          All figures below model theoretical cohort-rate convergence based on observed historical associations in the active slice. Correlation does not prove causation.
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Interactive Controls */}
        <div className="space-y-4 lg:col-span-7">
          {/* Slider 1: Overtime Reduction */}
          <div className="glass-subcard p-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label htmlFor="sim-overtime" className="font-semibold text-slate-900 dark:text-slate-100">
                1. Overtime Reduction (Shift OT staff to standard hours)
              </label>
              <span className="font-mono-tabular font-semibold text-cyan-700 dark:text-cyan-300">
                {sim.ot.available ? `${overtimeReductionPct}%` : 'Unavailable'}
              </span>
            </div>
            <input
              id="sim-overtime"
              type="range"
              min={0}
              max={100}
              step={5}
              disabled={!sim.ot.available}
              value={sim.ot.available ? overtimeReductionPct : 0}
              onChange={(e) => setOvertimeReductionPct(Number(e.target.value))}
              className="mt-2.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-cyan-500 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-800"
            />
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              {sim.ot.available
                ? `${sim.ot.affectedHc} overtime employees (${sim.ot.rateA}% attrition vs ${sim.ot.rateB}% non-OT) · ~${sim.ot.avoided.toFixed(1)} theoretical exits offset`
                : 'Overtime comparison requires both Yes and No records in the current slice.'}
            </p>
          </div>

          {/* Slider 2: Job Satisfaction Improvement */}
          <div className="glass-subcard p-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label htmlFor="sim-satisfaction" className="font-semibold text-slate-900 dark:text-slate-100">
                2. Job Satisfaction Improvement (Lift low-morale cohort)
              </label>
              <span className="font-mono-tabular font-semibold text-blue-700 dark:text-blue-400">
                {sim.sat.available ? `${satisfactionLiftPct}%` : 'Unavailable'}
              </span>
            </div>
            <input
              id="sim-satisfaction"
              type="range"
              min={0}
              max={100}
              step={5}
              disabled={!sim.sat.available}
              value={sim.sat.available ? satisfactionLiftPct : 0}
              onChange={(e) => setSatisfactionLiftPct(Number(e.target.value))}
              className="mt-2.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-blue-500 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-800"
            />
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              {sim.sat.available
                ? `${sim.sat.affectedHc} lower-satisfaction staff (${sim.sat.rateA}% attrition vs ${sim.sat.rateB}% satisfied) · ~${sim.sat.avoided.toFixed(1)} theoretical exits offset`
                : 'Job satisfaction comparison requires both low and high score records.'}
            </p>
          </div>

          {/* Slider 3: Manager Rating Uplift */}
          <div className="glass-subcard p-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label htmlFor="sim-manager" className="font-semibold text-slate-900 dark:text-slate-100">
                3. Manager Support Uplift (Coaching low-rated teams)
              </label>
              <span className="font-mono-tabular font-semibold text-violet-700 dark:text-violet-400">
                {sim.mgr.available ? `${managerUpliftPct}%` : 'Unavailable'}
              </span>
            </div>
            <input
              id="sim-manager"
              type="range"
              min={0}
              max={100}
              step={5}
              disabled={!sim.mgr.available}
              value={sim.mgr.available ? managerUpliftPct : 0}
              onChange={(e) => setManagerUpliftPct(Number(e.target.value))}
              className="mt-2.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-violet-500 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-800"
            />
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              {sim.mgr.available
                ? `${sim.mgr.affectedHc} employees under lower-rated teams (${sim.mgr.rateA}% vs ${sim.mgr.rateB}%) · ~${sim.mgr.avoided.toFixed(1)} theoretical exits offset`
                : 'Manager rating comparison requires both lower and higher rated records.'}
            </p>
          </div>

          {/* Slider 4: General Retention Program */}
          <div className="glass-subcard p-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label htmlFor="sim-retention" className="font-semibold text-slate-900 dark:text-slate-100">
                4. Broader Retention Program Impact (Career & Pay Mobility)
              </label>
              <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                {retentionBoostPct}%
              </span>
            </div>
            <input
              id="sim-retention"
              type="range"
              min={0}
              max={40}
              step={2}
              value={retentionBoostPct}
              onChange={(e) => setRetentionBoostPct(Number(e.target.value))}
              className="mt-2.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-emerald-500 dark:bg-slate-800"
            />
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              Applies hypothetical {retentionBoostPct}% reduction to remaining exits after cohort levers · ~{sim.ret.avoided.toFixed(1)} theoretical exits offset
            </p>
          </div>
        </div>

        {/* Right: Simulated Impact Output & Methodology */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <div className="rounded-xl border border-cyan-300/70 bg-gradient-to-br from-blue-50/90 via-white to-cyan-50/70 p-5 dark:border-cyan-500/35 dark:from-slate-950/90 dark:via-slate-900/90 dark:to-cyan-950/35">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
              Simulated Hypothetical Outcome
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="glass-subcard p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Observed Baseline</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {sim.baseExits} exits
                </p>
                <p className="font-mono-tabular text-xs text-rose-700 dark:text-rose-400">
                  {sim.baseRate.toFixed(1)}% attrition
                </p>
              </div>

              <div className="glass-subcard p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Simulated Scenario</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-700 dark:text-cyan-300">
                  {sim.simExits} exits
                </p>
                <p className="font-mono-tabular text-xs text-emerald-700 dark:text-emerald-400">
                  {sim.simRate.toFixed(1)}% simulated rate
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-emerald-300/60 bg-emerald-50/80 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-950/30">
              <p className="text-xs font-medium text-emerald-900 dark:text-emerald-200">
                Estimated Potential Reduction in Exits (Hypothetical)
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono-tabular text-3xl font-bold text-emerald-700 dark:text-emerald-300">
                  -{sim.avoidedExits}
                </span>
                <span className="font-mono-tabular text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                  exits ({sim.avoidedPctOfExits.toFixed(1)}% reduction from baseline)
                </span>
              </div>
            </div>

            {/* Visual Progress Bar Comparison */}
            <div className="mt-4 space-y-2 text-xs">
              <div>
                <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Baseline Exits ({sim.baseExits})</span>
                  <span className="font-mono-tabular">{sim.baseRate.toFixed(1)}%</span>
                </div>
                <div className="mt-1 h-2.5 w-full overflow-hidden rounded bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded bg-rose-500"
                    style={{ width: `${Math.min(100, Math.max(4, sim.baseRate * 2))}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Simulated Exits ({sim.simExits})</span>
                  <span className="font-mono-tabular">{sim.simRate.toFixed(1)}%</span>
                </div>
                <div className="mt-1 h-2.5 w-full overflow-hidden rounded bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(2, sim.simRate * 2))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {showMethod && (
            <div className="glass-subcard p-4 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                Assumptions & Calculation Methodology
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                <li>
                  <strong>Cohort Rate Differential:</strong> Each driver lever multiplies the affected cohort size by your slider % and the positive attrition-rate gap between high-risk and benchmark cohorts in the active filter slice.
                </li>
                <li>
                  <strong>Overlap Dampening:</strong> Because individual employees can experience overtime, low satisfaction, and low manager scores simultaneously, combined cohort effects are bounded via exponential saturation (`E * (1 - exp(-Sum/E))`) to prevent double-counting.
                </li>
                <li>
                  <strong>Strict Integrity:</strong> Missing columns contribute 0 exits; simulated counts are capped at observed exits ({sim.baseExits}).
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
