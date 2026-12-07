import { RecommendedActionPlan } from '../types/hr';

interface ActionRecommendationsProps {
  actions: RecommendedActionPlan[];
  isDemo: boolean;
}

export function ActionRecommendations({ actions, isDemo }: ActionRecommendationsProps) {
  if (actions.length === 0) return null;

  return (
    <section
      id="action-plan"
      aria-label="Three practical HR recommendations with measurable success indicators"
      className="glass-panel p-5 sm:p-7"
    >
      <div className="flex flex-col gap-2 border-b border-slate-100 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800/80">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-violet-400">
            Structural Interventions · {isDemo ? 'Illustrative Demo Plan' : 'Dataset-Grounded Plan'}
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
            Three Practical HR Actions & Measurable Success Indicators
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Policy and team-level initiatives · Zero punitive scoring of individuals
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {actions.map((act) => (
          <article
            key={act.id}
            className="glass-subcard flex flex-col justify-between p-5 transition-all duration-200 hover:-translate-y-0.5 dark:hover:border-violet-500/40"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-blue-700 dark:text-cyan-400">
                  {act.priority}
                </span>
                <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                  {act.timeframe}
                </span>
              </div>

              <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {act.title}
              </h3>

              <div className="mt-3 space-y-2 text-xs leading-relaxed">
                <p className="text-slate-600 dark:text-slate-300">
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    Identified Problem:
                  </strong>{' '}
                  {act.identifiedProblem}
                </p>

                <p className="text-slate-600 dark:text-slate-300">
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    Supporting Data:
                  </strong>{' '}
                  {act.supportingData}
                </p>

                <p className="text-slate-600 dark:text-slate-300">
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    Recommended HR Action:
                  </strong>{' '}
                  {act.recommendedAction}
                </p>

                <p className="text-slate-600 dark:text-slate-300">
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    Responsible Department:
                  </strong>{' '}
                  {act.owner}
                </p>
              </div>

              <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  30 / 90 / 180-Day Targets
                </p>
                <div className="mt-2 space-y-1.5 text-xs">
                  <div className="rounded-md border border-slate-200/80 bg-white/80 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900/70">
                    <span className="font-mono-tabular font-semibold text-blue-700 dark:text-cyan-400">
                      30-Day:
                    </span>{' '}
                    <span className="text-slate-600 dark:text-slate-300">{act.milestones.day30}</span>
                  </div>
                  <div className="rounded-md border border-slate-200/80 bg-white/80 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900/70">
                    <span className="font-mono-tabular font-semibold text-violet-700 dark:text-violet-400">
                      90-Day:
                    </span>{' '}
                    <span className="text-slate-600 dark:text-slate-300">{act.milestones.day90}</span>
                  </div>
                  <div className="rounded-md border border-slate-200/80 bg-white/80 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900/70">
                    <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                      180-Day:
                    </span>{' '}
                    <span className="text-slate-600 dark:text-slate-300">{act.milestones.day180}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 border-t border-slate-200/80 pt-4 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Success Measurement
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                {act.successMeasurement}
              </p>
              <div className="mt-2.5 space-y-2">
                {act.successIndicators.map((si) => (
                  <div
                    key={si.indicator}
                    className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/80"
                  >
                    <p className="font-medium text-slate-800 dark:text-slate-200">{si.indicator}</p>
                    <div className="mt-1 flex items-center justify-between gap-2 font-mono-tabular text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400">
                        Baseline: {si.currentBaseline}
                      </span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Target: {si.targetGoal}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
