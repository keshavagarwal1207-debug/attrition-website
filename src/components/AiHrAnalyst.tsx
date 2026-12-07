import { FormEvent, useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, Trash2, Info } from 'lucide-react';
import { AnalyticsSnapshot, DatasetMetadata, FilterState } from '../types/hr';
import {
  buildAnalystContextPayload,
  generateCalculatedFallbackAnswer,
} from '../utils/aiFallbackAnalyst';

interface AiHrAnalystProps {
  snapshot: AnalyticsSnapshot;
  metadata: DatasetMetadata;
  filters: FilterState;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: 'gemini' | 'calculated-fallback';
  scopeSnapshot: string;
  timestamp: string;
}

const SUGGESTED_QUESTIONS = [
  'Why is employee attrition high?',
  'Which department needs attention?',
  'What is the relationship between overtime and attrition?',
  'What can HR do to improve employee retention?',
  'Compare voluntary and involuntary exits.',
  'Which salary bands have higher observed attrition?',
];

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-50">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedAnalystText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-xs bg-cyan-500" aria-hidden="true" />
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

export function AiHrAnalyst({ snapshot, metadata, filters }: AiHrAnalystProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [aiStatusNote, setAiStatusNote] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const scopeLabel = `${metadata.isDemo ? 'Illustrative Demo' : metadata.sourceName} · Dept: ${filters.department} · Level: ${filters.jobLevel} · Loc: ${filters.location}`;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, isLoading]);

  const askAnalyst = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isLoading) return;

    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      mode: 'gemini',
      scopeSnapshot: scopeLabel,
      timestamp: timeLabel,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsLoading(true);
    setAiStatusNote(null);

    try {
      const res = await fetch('/api/hr-analyst', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
          analyticsContext: buildAnalystContextPayload(snapshot, metadata, filters),
          datasetMeta: {
            isDemo: metadata.isDemo,
            sourceName: metadata.sourceName,
            totalRows: metadata.totalRows,
          },
          filters,
        }),
      });

      let data: {
        aiAvailable?: boolean;
        answer?: string;
        error?: string;
      } = {};
      try {
        data = (await res.json()) as typeof data;
      } catch {
        data = {
          aiAvailable: false,
          error: `AI endpoint returned HTTP ${res.status}`,
        };
      }

      if (res.ok && data.aiAvailable && data.answer) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: data.answer as string,
            mode: 'gemini',
            scopeSnapshot: scopeLabel,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      } else {
        const fallback = generateCalculatedFallbackAnswer(trimmed, snapshot, metadata, filters);
        setAiStatusNote(
          data.error
            ? `Live Gemini AI unavailable (${data.error}). Showing transparent calculated-dataset analysis.`
            : 'Live Gemini AI unavailable. Showing transparent calculated-dataset analysis.'
        );
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: fallback,
            mode: 'calculated-fallback',
            scopeSnapshot: scopeLabel,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch {
      const fallback = generateCalculatedFallbackAnswer(trimmed, snapshot, metadata, filters);
      setAiStatusNote(
        'Could not reach AI endpoint. Showing transparent calculated-dataset analysis.'
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: fallback,
          mode: 'calculated-fallback',
          scopeSnapshot: scopeLabel,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void askAnalyst(input);
  };

  return (
    <section
      id="ai-hr-analyst"
      aria-label="AI HR Analyst conversational analytics desk"
      className="glass-panel p-5 sm:p-7"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800/80">
        <div>
          <p className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
            AI HR Copilot · {metadata.isDemo ? 'Illustrative Demo Scope' : `Uploaded: ${metadata.sourceName}`}
          </p>
          <h2 className="mt-1 flex items-center gap-2 font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
            <Sparkles className="h-5 w-5 text-blue-600 dark:text-cyan-400" aria-hidden="true" />
            AI HR Copilot
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Dedicated executive chat workspace analyzing {snapshot.kpis.totalHeadcount} filtered employees ({snapshot.kpis.attritionRate.toFixed(1)}% attrition) with numerical evidence, calculation breakdowns, and department comparisons.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setAiStatusNote(null);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Chat ({messages.length})
            </button>
          )}
        </div>
      </div>

      {/* Live Scope Strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3.5 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
        <span>
          Active analysis scope: <strong className="text-slate-900 dark:text-slate-100">{scopeLabel}</strong>
        </span>
        <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
          Answers update dynamically with filters · Associations only
        </span>
      </div>

      {/* Suggested Question Buttons */}
      <div className="mt-4">
        <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          Suggested executive questions:
        </p>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isLoading}
              onClick={() => void askAnalyst(q)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-blue-400 hover:bg-blue-50/60 hover:text-blue-800 disabled:opacity-50 dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:border-cyan-500/60 dark:hover:bg-cyan-950/40 dark:hover:text-cyan-200"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Transparent AI Availability Notice (only when fallback triggered) */}
      {aiStatusNote && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-300/70 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>{aiStatusNote}</span>
        </div>
      )}

      {/* Conversation Thread */}
      <div className="mt-4 max-h-[420px] min-h-[200px] space-y-4 overflow-y-auto rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800/80 dark:bg-slate-950/65">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-700 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-400">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ready to analyze {metadata.isDemo ? 'Illustrative Demo Data' : metadata.sourceName}
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              Click any suggested prompt above or type a question in natural English. Every answer cites actual calculated figures from your current filters.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] sm:max-w-[84%] rounded-xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white dark:bg-cyan-600 dark:text-slate-950'
                    : 'border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900/90'
                }`}
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-3 text-[11px]">
                  <span
                    className={
                      msg.role === 'user'
                        ? 'font-semibold text-blue-100 dark:text-slate-900'
                        : 'font-semibold text-cyan-700 dark:text-cyan-400'
                    }
                  >
                    {msg.role === 'user'
                      ? 'HR Head'
                      : msg.mode === 'gemini'
                      ? 'AI HR Analyst (Gemini)'
                      : 'Calculated Dataset Analyst (Fallback)'}
                  </span>
                  <span
                    className={
                      msg.role === 'user'
                        ? 'font-mono-tabular text-blue-100/80 dark:text-slate-900/80'
                        : 'font-mono-tabular text-slate-400 dark:text-slate-500'
                    }
                  >
                    {msg.timestamp}
                  </span>
                </div>

                {msg.role === 'user' ? (
                  <p className="text-sm font-medium">{msg.content}</p>
                ) : (
                  <FormattedAnalystText text={msg.content} />
                )}

                {msg.role === 'assistant' && (
                  <p className="mt-2 border-t border-slate-100 pt-1.5 text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
                    Evaluated on: {msg.scopeSnapshot}
                  </p>
                )}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex items-start">
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              Analyzing {snapshot.kpis.totalHeadcount} filtered employee records...
            </div>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="ai-analyst-input" className="sr-only">
          Ask the AI HR Analyst a question
        </label>
        <input
          id="ai-analyst-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask e.g., Why is employee attrition high in Engineering? or Compare voluntary and involuntary exits..."
          className="h-11 flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-500"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap shrink-0"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Ask Analyst
        </button>
      </form>
    </section>
  );
}
