import { FileDown, FileText } from 'lucide-react';
import { StoryDeskContent } from '../types/hr';

interface StoryDeskPanelProps {
  story: StoryDeskContent;
  onDownloadStory: () => void;
  onDownloadPdf?: () => void;
}

export function StoryDeskPanel({ story, onDownloadStory, onDownloadPdf }: StoryDeskPanelProps) {
  return (
    <section
      id="story-desk"
      aria-label="Business storytelling narrative: Context, Insight, Recommended Action"
      className="glass-panel p-5 sm:p-7"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800/80">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-cyan-400">
            {story.isDemo ? 'Illustrative Demo Narrative' : 'Uploaded Dataset Narrative'} · {story.scopeLabel}
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
            HR Executive Story Desk: Context, Insight & Recommended Action
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={onDownloadStory}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <FileText className="h-3.5 w-3.5 text-blue-700 dark:text-cyan-400" aria-hidden="true" />
            Download Story (.txt)
          </button>

          {onDownloadPdf && (
            <button
              type="button"
              onClick={onDownloadPdf}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-violet-600 px-4 text-xs font-medium text-white transition-colors hover:bg-violet-500 whitespace-nowrap shrink-0"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              Download PDF Report
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 01. Context */}
        <div className="glass-subcard flex flex-col p-5">
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-3 dark:border-slate-800">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              01. Context
            </h3>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Workforce Baseline
            </span>
          </div>
          <div className="mt-3.5 space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {story.contextParagraphs.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
        </div>

        {/* 02. Insight */}
        <div className="glass-subcard flex flex-col p-5">
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-3 dark:border-slate-800">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              02. Insight
            </h3>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Observed Associations
            </span>
          </div>
          {story.insightPoints.length > 0 ? (
            <div className="mt-3.5 space-y-4">
              {story.insightPoints.map((pt) => (
                <div key={pt.title} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {pt.title}
                    </p>
                    <span className="font-mono-tabular text-xs font-medium text-blue-700 dark:text-cyan-400 shrink-0">
                      {pt.metricBadge}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {pt.detail}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3.5 text-sm text-slate-500 dark:text-slate-400">
              Adjust filters to inspect cohort-level insights.
            </p>
          )}
        </div>

        {/* 03. Recommended Action */}
        <div className="glass-subcard flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                03. Recommended Action
              </h3>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Structural Focus
              </span>
            </div>
            <p className="mt-3.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {story.recommendedActionSummary}
            </p>
          </div>

          <div className="mt-5 border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Analytical & Ethical Safeguards
            </p>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {story.ethicalGuardrails.map((rule, idx) => (
                <li key={idx}>• {rule}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
