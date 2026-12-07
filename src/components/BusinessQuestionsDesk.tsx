import { useState } from 'react';
import { BusinessQuestionAnswer } from '../types/hr';

interface BusinessQuestionsDeskProps {
  questions: BusinessQuestionAnswer[];
  isDemo: boolean;
}

export function BusinessQuestionsDesk({ questions, isDemo }: BusinessQuestionsDeskProps) {
  const [activeId, setActiveId] = useState<string>(questions[0]?.id ?? 'overall-attrition');

  const activeQuestion =
    questions.find((q) => q.id === activeId) ?? questions[0];

  if (!activeQuestion) return null;

  return (
    <section
      id="business-questions"
      aria-label="Twelve HR business questions and data-backed answers"
      className="glass-panel p-5 sm:p-7"
    >
      <div className="flex flex-col gap-2 border-b border-slate-100 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800/80">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-cyan-400">
            12-Point Executive Inquiry · {isDemo ? 'Illustrative Demo Data' : 'Uploaded Dataset Analysis'}
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
            HR Business Question Desk
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Select any question to inspect cohort figures and observed associations
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
            {questions.map((q) => {
              const isSelected = q.id === activeQuestion.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setActiveId(q.id)}
                  className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 text-slate-900 dark:border-cyan-400/70 dark:bg-cyan-500/15 dark:text-slate-50'
                      : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {String(q.number).padStart(2, '0')}. {q.topic}
                    </span>
                    <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                      {q.question}
                    </p>
                  </div>
                  <span
                    className={`font-mono-tabular shrink-0 text-xs font-semibold ${
                      q.available
                        ? isSelected
                          ? 'text-blue-700 dark:text-cyan-300'
                          : 'text-slate-800 dark:text-slate-200'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {q.headlineMetric}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="glass-subcard p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-4 dark:border-slate-800">
              <div className="max-w-xl">
                <p className="text-xs font-medium text-blue-700 dark:text-cyan-400">
                  Question {activeQuestion.number} of 12 · {activeQuestion.topic}
                </p>
                <h3 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
                  {activeQuestion.question}
                </h3>
              </div>

              <div className="text-left sm:text-right">
                <p className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-cyan-300">
                  {activeQuestion.headlineMetric}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeQuestion.headlineLabel}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Observed Finding
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {activeQuestion.answerSummary}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Interpretation & Context
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {activeQuestion.associationDetail}
                </p>
              </div>
            </div>

            {activeQuestion.cohorts.length > 0 && (
              <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/90">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
                      <th className="px-3.5 py-2.5 font-semibold">Cohort Segment</th>
                      <th className="px-3.5 py-2.5 text-right font-semibold">Headcount</th>
                      <th className="px-3.5 py-2.5 text-right font-semibold">Exits</th>
                      <th className="px-3.5 py-2.5 text-right font-semibold">Attrition Rate</th>
                      {activeQuestion.cohorts.some((c) => c.extraMetric) && (
                        <th className="px-3.5 py-2.5 text-right font-semibold">Notes</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {activeQuestion.cohorts.map((row) => (
                      <tr key={row.segment} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                          {row.segment}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                          {row.headcount.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                          {row.exits.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono-tabular font-semibold text-slate-900 dark:text-cyan-300">
                          {row.rate}
                        </td>
                        {activeQuestion.cohorts.some((c) => c.extraMetric) && (
                          <td className="px-3.5 py-2.5 text-right font-mono-tabular text-slate-500 dark:text-slate-400">
                            {row.extraMetric ?? '—'}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="mt-4 border-t border-slate-200/80 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Method Note: {activeQuestion.methodNote}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
