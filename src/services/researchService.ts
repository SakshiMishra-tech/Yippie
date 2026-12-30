import { API_CONFIG } from './apiClient';
import type { ResearchDepth, ResearchReport } from '@/types';

export interface RunResearchParams {
  topic: string;
  depth: ResearchDepth;
  signal: AbortSignal;
  onProgress: (progress: number, stage: string) => void;
}

/**
 * Real Tavily + Gemini web research via FastAPI POST /research/search.
 * Never returns mock reports or fabricated URLs.
 */
export async function runWebResearch({
  topic,
  depth,
  signal,
  onProgress,
}: RunResearchParams): Promise<ResearchReport> {
  const startTime = performance.now();
  const endpoint = `${API_CONFIG.baseUrl}/research/search`;
  onProgress(25, 'Searching the web via Tavily…');

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: topic.trim(),
        depth,
      }),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : 'this origin';
    throw new Error(
      `Unable to reach ${endpoint} from ${origin}. Verify FastAPI is running on port 8000 and allows CORS from ${origin}.`
    );
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    if (!response.ok) {
      throw new Error(`Web search failed (HTTP ${response.status}).`);
    }
    throw new Error('Research backend returned invalid JSON.');
  }

  if (!response.ok) {
    const detail = typeof data?.detail === 'string' && data.detail.trim() ? data.detail.trim() : '';
    throw new Error(detail || `Web search failed (HTTP ${response.status}).`);
  }

  onProgress(80, 'Analyzing retrieved sources with Gemini…');

  const summary = typeof data?.summary === 'string' ? data.summary.trim() : '';
  if (!data || data.success !== true || !summary) {
    throw new Error('Research endpoint returned an empty summary.');
  }

  const rawSources: { title: string; url: string; domain: string; snippet?: string }[] =
    Array.isArray(data.sources) ? data.sources : [];

  const durationSec = `${((performance.now() - startTime) / 1000).toFixed(1)}s`;

  onProgress(100, 'Research complete');

  return {
    id: `rep-${Date.now()}`,
    topic: typeof data.query === 'string' && data.query.trim() ? data.query.trim() : topic.trim(),
    depth,
    status: 'completed',
    progress: 100,
    createdAt: new Date().toLocaleString(),
    duration: durationSec,
    summary,
    keyMetrics: [
      { label: 'Sources Found', value: String(rawSources.length) },
      { label: 'Model', value: typeof data.model === 'string' ? data.model : 'Gemini' },
      { label: 'Depth', value: depth },
      { label: 'Search', value: 'Tavily Live' },
    ],
    findings: [],
    sources: rawSources.map((src, idx) => ({
      id: `src-${Date.now()}-${idx}`,
      title: src.title,
      domain: src.domain,
      url: src.url,
      relevance: Math.max(70, 98 - idx * 4),
      snippet: src.snippet || '',
      publishedAt: 'Web result',
    })),
  };
}

export function exportReportMarkdown(report: ResearchReport): void {
  const md = [
    `# ${report.topic}`,
    `> Source: Tavily Web Search + Gemini | Depth: ${report.depth} | Generated: ${report.createdAt} | Duration: ${report.duration}`,
    '',
    report.summary,
    '',
    '## Sources',
    ...report.sources.map(
      (s, idx) => `${idx + 1}. [${s.title}](${s.url}) — ${s.domain}`
    ),
  ].join('\n');

  downloadBlob(md, 'text/markdown', `${slugify(report.topic)}.md`);
}

export function exportReportJSON(report: ResearchReport): void {
  const payload = {
    source: 'Tavily Web Search + Gemini',
    exportedAt: new Date().toISOString(),
    report,
  };
  downloadBlob(JSON.stringify(payload, null, 2), 'application/json', `${slugify(report.topic)}.json`);
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 52) || 'yippie-research';
}

function downloadBlob(content: string, type: string, filename: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
