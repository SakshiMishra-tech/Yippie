import { AGENTS } from '@/data/mockData';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type {
  AgentId,
  DocumentContextItem,
  ExecutionStep,
  HistoryMessageItem,
  ModelId,
} from '@/types';

const envApiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
const fallbackDevUrl = import.meta.env.DEV ? 'http://localhost:8000' : '';

export const API_CONFIG = {
  baseUrl: envApiBaseUrl || fallbackDevUrl,
  useMockAdapter: false,
};

/**
 * Return the normalized production/dev backend base URL.
 * Never falls back to localhost in production builds.
 */
export function getApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const baseUrl = configured || (import.meta.env.DEV ? 'http://localhost:8000' : '');

  if (!baseUrl) {
    throw new Error(
      'Backend API URL is not configured. Set VITE_API_BASE_URL in your Vercel environment variables (e.g. https://yippie-backend.onrender.com) and redeploy.'
    );
  }

  if (typeof window !== 'undefined') {
    const isLocalHost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isLocalHost && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(baseUrl)) {
      throw new Error(
        `Invalid production backend URL (${baseUrl}). Set VITE_API_BASE_URL on Vercel to your deployed Render URL and trigger a fresh redeploy.`
      );
    }
  }

  return baseUrl;
}

export function buildApiUrl(path: string): string {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

export interface SourceCitation {
  title: string;
  domain: string;
  url: string;
  snippet?: string;
}

export interface StreamChatParams {
  conversationId: string;
  agentId: AgentId;
  modelId: ModelId;
  prompt: string;
  history: HistoryMessageItem[];
  fileIds?: string[];
  documentContext?: DocumentContextItem[];
  signal: AbortSignal;
  onStepUpdate: (steps: ExecutionStep[], progress: number, tools: string[]) => void;
  onToken: (partialContent: string) => void;
  onComplete: (meta: {
    content: string;
    tokens: number;
    durationMs: number;
    steps: ExecutionStep[];
    tools: string[];
    actions: string[];
    agentId?: string;
    agentName?: string;
    model?: string;
    sources?: SourceCitation[];
    webSearchUsed?: boolean;
    webSearchWarning?: string;
  }) => void;
}

function buildNetworkErrorMessage(endpointUrl: string, err: unknown): Error {
  if (err instanceof DOMException && err.name === 'AbortError') {
    return err;
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : 'this origin';
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (
    rawMessage.toLowerCase().includes('failed to fetch') ||
    rawMessage.toLowerCase().includes('networkerror') ||
    rawMessage.toLowerCase().includes('load failed')
  ) {
    return new Error(
      `Unable to reach the FastAPI backend at ${endpointUrl} from ${origin}. Verify the backend is running and allows CORS from ${origin}.`
    );
  }
  return err instanceof Error ? err : new Error(rawMessage || 'Unexpected request error.');
}

async function postJson(
  url: string,
  payload: Record<string, unknown>,
  signal: AbortSignal,
  authToken?: string
): Promise<Record<string, unknown>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal,
    });
  } catch (err) {
    throw buildNetworkErrorMessage(url, err);
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    if (!response.ok) {
      throw new Error(`Backend error (HTTP ${response.status}) from ${url}.`);
    }
    throw new Error(`Backend returned invalid JSON from ${url}.`);
  }

  if (!response.ok) {
    const detail = typeof data?.detail === 'string' && data.detail.trim() ? data.detail.trim() : '';
    throw new Error(detail || `Backend returned HTTP ${response.status} from ${url}.`);
  }

  if (!data || data.success !== true) {
    const detail = typeof data?.detail === 'string' && data.detail.trim() ? data.detail.trim() : '';
    throw new Error(detail || 'Backend returned an unsuccessful response.');
  }

  return data;
}

function normalizeSources(raw: unknown): SourceCitation[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : 'Web Source',
      domain: typeof item.domain === 'string' ? item.domain.trim() : '',
      url: typeof item.url === 'string' ? item.url.trim() : '',
      snippet: typeof item.snippet === 'string' ? item.snippet : undefined,
    }))
    .filter((src) => /^https?:\/\//i.test(src.url));
}

export async function streamChatCompletion(params: StreamChatParams): Promise<void> {
  const startTime = performance.now();
  const selectedAgent = AGENTS.find((a) => a.id === params.agentId) ?? AGENTS[0];
  const isResearch = params.agentId === 'research';
  const apiBaseUrl = getApiBaseUrl();
  const attachedDocCount = Math.max(
    params.documentContext?.length ?? 0,
    params.fileIds?.length ?? 0
  );

  const dispatchSteps: ExecutionStep[] = isResearch
    ? [
        {
          id: 'step-search',
          label: 'Searching the web (Tavily)',
          detail: `Calling ${apiBaseUrl}/research/search`,
          status: 'running',
          tool: 'Tavily Web Search',
        },
        {
          id: 'step-gemini',
          label: 'Synthesizing with Gemini',
          detail: 'Waiting for retrieved web sources',
          status: 'pending',
          tool: 'Gemini AI',
        },
      ]
    : [
        {
          id: 'step-route',
          label: `Routing to ${selectedAgent.name}`,
          detail:
            attachedDocCount > 0
              ? `Calling /chat with ${attachedDocCount} attached document(s)`
              : `Calling ${apiBaseUrl}/chat (agent=${params.agentId})`,
          status: 'running',
          tool: attachedDocCount > 0 ? 'Document Analyzer' : 'FastAPI Backend',
        },
        {
          id: 'step-gemini',
          label:
            attachedDocCount > 0
              ? 'Analyzing extracted document content'
              : 'Applying agent system instruction',
          detail: 'Waiting for live Gemini response',
          status: 'pending',
          tool: 'Gemini AI',
        },
      ];

  params.onStepUpdate(
    dispatchSteps,
    20,
    isResearch
      ? ['FastAPI Backend', 'Tavily Web Search']
      : attachedDocCount > 0
        ? ['FastAPI Backend', 'Document Analyzer', selectedAgent.name]
        : ['FastAPI Backend', selectedAgent.name]
  );

  let replyText = '';
  let resolvedModel: string | undefined;
  let resolvedAgentId: string = params.agentId;
  let resolvedAgentName: string = selectedAgent.name;
  let realSources: SourceCitation[] = [];
  let webSearchUsed = false;
  let webSearchWarning: string | undefined;

  if (isResearch) {
    // Research Agent uses dedicated POST /research/search -> summary + sources + memory + model
    const endpoint = buildApiUrl('/research/search');
    const data = await postJson(
      endpoint,
      {
        query: params.prompt,
        depth: 'Standard',
        model: params.modelId,
        history: params.history,
      },
      params.signal
    );

    replyText = typeof data.summary === 'string' ? data.summary.trim() : '';
    if (!replyText) {
      throw new Error('Research endpoint returned an empty summary.');
    }

    resolvedModel = typeof data.model === 'string' ? data.model : params.modelId;
    resolvedAgentId = 'research';
    resolvedAgentName = 'Research Agent';
    realSources = normalizeSources(data.sources);
    webSearchUsed = Boolean(data.web_search_used);
  } else {
    // General, Coding, Writing, and Data Analysis agents use POST /chat with { message, agent, model, history, conversation_id, file_ids, document_context }
    const endpoint = buildApiUrl('/chat');
    let authToken: string | undefined;
    if ((params.fileIds?.length ?? 0) > 0 && isSupabaseConfigured && supabase) {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      authToken = session?.access_token;
    }
    const cleanDocs = (params.documentContext ?? []).filter(
      (d) => d.filename.trim().length > 0 && d.content.trim().length > 0
    );
    const data = await postJson(
      endpoint,
      {
        message: params.prompt,
        agent: params.agentId,
        model: params.modelId,
        history: params.history,
        conversation_id: params.conversationId || undefined,
        file_ids: params.fileIds ?? [],
        document_context: cleanDocs,
      },
      params.signal,
      authToken
    );

    replyText = typeof data.reply === 'string' ? data.reply.trim() : '';
    if (!replyText) {
      throw new Error('Chat endpoint returned an empty reply.');
    }

    resolvedModel = typeof data.model === 'string' ? data.model : params.modelId;
    resolvedAgentId = typeof data.agent_id === 'string' ? data.agent_id : params.agentId;
    resolvedAgentName = typeof data.agent_name === 'string' ? data.agent_name : selectedAgent.name;
    realSources = normalizeSources(data.sources);
    webSearchUsed = Boolean(data.web_search_used);
    webSearchWarning =
      typeof data.web_search_warning === 'string' && data.web_search_warning.trim()
        ? data.web_search_warning.trim()
        : undefined;
  }

  const elapsedSec = `${((performance.now() - startTime) / 1000).toFixed(1)}s`;
  const tools = webSearchUsed
    ? ['FastAPI Backend', 'Tavily Web Search', 'Gemini AI']
    : ['FastAPI Backend', 'Gemini AI', resolvedAgentName];

  const completedSteps: ExecutionStep[] = isResearch
    ? [
        {
          id: 'step-search',
          label: `Retrieved ${realSources.length} web source(s)`,
          detail: 'Grounded via live Tavily Search API',
          status: 'completed',
          tool: 'Tavily Web Search',
          duration: elapsedSec,
        },
        {
          id: 'step-gemini',
          label: 'Synthesized research summary',
          detail: `Model: ${resolvedModel || 'Gemini'} · ${resolvedAgentName}`,
          status: 'completed',
          tool: 'Gemini AI',
          duration: elapsedSec,
        },
      ]
    : [
        {
          id: 'step-route',
          label: `Routed to ${resolvedAgentName}`,
          detail: `POST /chat completed (agent=${resolvedAgentId})`,
          status: 'completed',
          tool: 'FastAPI Backend',
          duration: elapsedSec,
        },
        {
          id: 'step-gemini',
          label: 'Generated Gemini response',
          detail: `Model: ${resolvedModel || 'Gemini'} · System instruction applied`,
          status: 'completed',
          tool: 'Gemini AI',
          duration: elapsedSec,
        },
      ];

  params.onStepUpdate(
    [completedSteps[0], { ...completedSteps[1], status: 'running' }],
    75,
    tools
  );

  // Progressively render the real response
  const words = replyText.split(/(\s+)/);
  let accumulated = '';

  for (let i = 0; i < words.length; i++) {
    if (params.signal.aborted) return;
    accumulated += words[i];
    if (i % 3 === 0 || i === words.length - 1) {
      params.onToken(accumulated);
    }
  }

  if (params.signal.aborted) return;

  const durationMs = Math.round(performance.now() - startTime);
  const tokens = Math.max(1, Math.round(replyText.length / 4));

  params.onStepUpdate(completedSteps, 100, tools);

  params.onComplete({
    content: replyText,
    tokens,
    durationMs,
    steps: completedSteps,
    tools,
    actions: webSearchUsed
      ? [
          `Searched live web via Tavily (${realSources.length} sources)`,
          `Synthesized answer with ${resolvedAgentName}`,
        ]
      : [
          `Executed ${resolvedAgentName} via FastAPI backend`,
          'Received live Gemini response',
        ],
    agentId: resolvedAgentId,
    agentName: resolvedAgentName,
    model: resolvedModel,
    sources: realSources,
    webSearchUsed,
    webSearchWarning,
  });
}
