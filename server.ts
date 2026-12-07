import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

interface AnalystRequestBody {
  question?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  analyticsContext?: unknown;
  datasetMeta?: {
    isDemo?: boolean;
    sourceName?: string;
    totalRows?: number;
  };
  filters?: {
    department?: string;
    jobLevel?: string;
    location?: string;
  };
}

app.post('/api/hr-analyst', async (req, res) => {
  const body = (req.body ?? {}) as AnalystRequestBody;
  const question = typeof body.question === 'string' ? body.question.trim() : '';

  if (!question) {
    res.status(400).json({ error: 'Please provide a question for the AI HR Analyst.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      aiAvailable: false,
      error: 'GEMINI_API_KEY is not configured in environment secrets.',
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const isDemo = Boolean(body.datasetMeta?.isDemo);
    const sourceName = body.datasetMeta?.sourceName || 'Active HR Dataset';
    const filterDesc = `Department=${body.filters?.department ?? 'All'}, Job Level=${body.filters?.jobLevel ?? 'All'}, Location=${body.filters?.location ?? 'All'}`;

    const systemInstruction = [
      'You are the AI HR Copilot for "AttritionLens: Enterprise HR Intelligence Platform" (Bennett University BBA Semester 5 Business Storytelling project).',
      'STRICT RULES:',
      '1. Ground every single number, percentage, count, salary figure, and cohort comparison EXCLUSIVELY in the provided CALCULATED_DATASET_CONTEXT JSON. NEVER invent, estimate, or extrapolate statistics not present in the context.',
      '2. Clearly note at the start if the active data is Illustrative Demo Data vs an Uploaded Dataset, and respect the active filter scope.',
      '3. Report statistical associations, NOT proven causes (use phrasing such as "is associated with", "co-occurs with", "shows higher observed attrition").',
      '4. NEVER evaluate, segment, or judge employees using age or gender, and NEVER recommend action against individual employees.',
      '5. Structure your answer concisely for an HR Head using clean lightweight markdown sections:',
      '   - **Direct Insight**: 2-3 sentence answer grounded in exact figures.',
      '   - **Numerical Evidence & Calculation Breakdown**: Show exact formulas and numerators/denominators from the dataset (e.g., `exits / headcount = rate%`, percentage-point gap `Rate A - Rate B`, or `Leavers Avg CTC - Stayed Avg CTC`).',
      '   - **Department-Level Comparison**: Compare the highest- and lowest-attrition departments in the active scope using exact counts and rates (or state when filtered to a single department).',
      '   - **Practical HR Recommendations**: 2-3 actionable, team/policy-level steps with measurable targets.',
      '6. If a requested metric is marked unavailable ("available: false" or null) in the context, explicitly state that it is not available in the current dataset.',
    ].join('\n');

    const recentHistory = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .map((m) => `${m.role === 'user' ? 'HR Head' : 'AI HR Analyst'}: ${m.content}`)
          .join('\n')
      : '';

    const prompt = [
      `ACTIVE_SOURCE: ${isDemo ? `ILLUSTRATIVE DEMO DATA (${sourceName})` : `UPLOADED DATASET (${sourceName})`}`,
      `ACTIVE_FILTERS: ${filterDesc}`,
      `CALCULATED_DATASET_CONTEXT:\n${JSON.stringify(body.analyticsContext ?? {}, null, 2)}`,
      recentHistory ? `RECENT_CONVERSATION:\n${recentHistory}` : '',
      `HR_HEAD_QUESTION: ${question}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
      },
    });

    const answer = response.text?.trim();
    if (!answer) {
      res.status(502).json({
        aiAvailable: false,
        error: 'Gemini returned an empty response.',
      });
      return;
    }

    res.json({
      aiAvailable: true,
      model: 'gemini-4-hydrogen',
      answer,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream Gemini AI request failed.';
    res.status(502).json({
      aiAvailable: false,
      error: message,
    });
  }
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`AttritionLens server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
