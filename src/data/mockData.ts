import type {
  ActivityLogItem,
  Agent,
  AutomationWorkflow,
  Conversation,
  DocumentItem,
  DocumentQA,
  ModelOption,
  ResearchReport,
  UserSettings,
} from '@/types';

export const MODELS: ModelOption[] = [
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash-Lite',
    provider: 'Google Gemini',
    contextWindow: 'Default',
    speed: 'Ultra Fast',
    badge: 'Default',
  },
  {
    id: 'gemini-3.1-flash-lite',
    name: 'Gemini 3.1 Flash-Lite',
    provider: 'Google Gemini',
    contextWindow: 'Live',
    speed: 'Ultra Fast',
  },
  {
    id: 'gemini-3.6-flash',
    name: 'Gemini 3.6 Flash',
    provider: 'Google Gemini',
    contextWindow: 'Live',
    speed: 'Balanced',
  },
];

export const AGENTS: Agent[] = [
  {
    id: 'general',
    name: 'General Assistant',
    shortName: 'General',
    description: 'General questions, everyday conversations, explanations, and brainstorming.',
    longDescription:
      'Versatile everyday assistant backed by Gemini with balanced reasoning temperature. Best for general questions, planning, explanations, and multi-topic discussions.',
    status: 'online',
    accent: '#EBB43B',
    accentBg: 'rgba(235, 180, 59, 0.1)',
    capabilities: ['General Q&A', 'Explanations', 'Brainstorming', 'Planning'],
    tools: ['FastAPI Backend', 'Gemini LLM'],
    avgLatency: 'Live',
    tasksCompleted: 0,
    defaultModel: 'gemini-3.5-flash-lite',
    starterPrompts: [
      'Help me structure a product launch checklist for our Q2 release.',
      'Explain the trade-offs between monolithic and modular backend services.',
      'Give me 5 practical ways to stay focused during deep engineering work.',
    ],
  },
  {
    id: 'research',
    name: 'Research Agent',
    shortName: 'Research',
    description: 'Structured research briefs, comparisons, trade-offs, and analytical summaries.',
    longDescription:
      'Responds like a structured research analyst (Executive Summary → Key Findings → Trade-offs → Next Steps). Powered by Gemini reasoning; live web search is not yet integrated.',
    status: 'online',
    accent: '#d4d4d8',
    accentBg: 'rgba(255, 255, 255, 0.06)',
    capabilities: ['Executive Summaries', 'Structured Briefs', 'Trade-off Analysis', 'Comparisons'],
    tools: ['FastAPI Backend', 'Gemini LLM', 'Research Prompt'],
    avgLatency: 'Live',
    tasksCompleted: 0,
    defaultModel: 'gemini-3.5-flash-lite',
    starterPrompts: [
      'Compare SQL vs NoSQL databases for a SaaS chatbot platform.',
      'Create a structured brief on multi-agent AI orchestration patterns.',
      'Summarize pros, cons, and risks of serverless vs container backends.',
    ],
  },
  {
    id: 'developer',
    name: 'Coding Agent',
    shortName: 'Coding',
    description: 'Programming, debugging, architecture reviews, and clear code explanations.',
    longDescription:
      'Senior software engineer persona with low temperature (0.2) for precise code generation, root-cause debugging, refactoring guidance, and clean fenced examples. Does not execute code in a sandbox.',
    status: 'online',
    accent: '#a7d7b8',
    accentBg: 'rgba(167, 215, 184, 0.09)',
    capabilities: ['Code Generation', 'Debugging', 'Code Explanation', 'API Design'],
    tools: ['FastAPI Backend', 'Gemini LLM', 'Coding Prompt'],
    avgLatency: 'Live',
    tasksCompleted: 0,
    defaultModel: 'gemini-3.5-flash-lite',
    starterPrompts: [
      'Write a typed React custom hook with AbortController cleanup.',
      'Explain why stale closures happen in React useEffect and how to fix them.',
      'Debug a FastAPI CORS error between localhost:5173 and localhost:8000.',
    ],
  },
  {
    id: 'document',
    name: 'Writing Agent',
    shortName: 'Writing',
    description: 'Emails, documents, reports, editing, and clear audience-ready content creation.',
    longDescription:
      'Editorial writing specialist with warmer creativity (0.7) for crisp emails, proposals, documentation, and announcements. Note: paste document text in chat; binary PDF/DOCX server parsing is not yet connected.',
    status: 'online',
    accent: '#d6c5a5',
    accentBg: 'rgba(214, 197, 165, 0.1)',
    capabilities: ['Emails & Replies', 'Documents & Specs', 'Editing & Rewriting', 'Content Creation'],
    tools: ['FastAPI Backend', 'Gemini LLM', 'Writing Prompt'],
    avgLatency: 'Live',
    tasksCompleted: 0,
    defaultModel: 'gemini-3.5-flash-lite',
    starterPrompts: [
      'Draft a concise launch email announcing our new AI workspace beta.',
      'Rewrite a rough project update into a crisp executive memo.',
      'Create a clear README introduction for a React + FastAPI project.',
    ],
  },
  {
    id: 'automation',
    name: 'Data Analysis Agent',
    shortName: 'Data',
    description: 'Analyze user-provided CSV, JSON, tables, metrics, and trends directly in chat.',
    longDescription:
      'Analytical persona (temperature 0.2) focused strictly on numbers, tables, CSV, or JSON pasted into the conversation. Surfaces trends, calculations, and anomalies without inventing data.',
    status: 'online',
    accent: '#e4e4e7',
    accentBg: 'rgba(255, 255, 255, 0.06)',
    capabilities: ['Trend Analysis', 'CSV / JSON Review', 'Metric Breakdowns', 'Anomaly Notes'],
    tools: ['FastAPI Backend', 'Gemini LLM', 'Analysis Prompt'],
    avgLatency: 'Live',
    tasksCompleted: 0,
    defaultModel: 'gemini-3.5-flash-lite',
    starterPrompts: [
      'Analyze this monthly revenue data: Jan 1200, Feb 1450, Mar 1380, Apr 1720.',
      'Spot trends and anomalies in a JSON list of API response times I paste.',
      'Suggest key KPIs and formulas to track churn and retention for a SaaS app.',
    ],
  },
];

export const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-arch-fastapi',
    title: 'FastAPI Agent Orchestration Architecture',
    group: 'Today',
    agentId: 'developer',
    modelId: 'gemini-3.5-flash-lite',
    createdAt: '2026-12-29T09:12:00Z',
    updatedAt: '2026-12-29T09:28:00Z',
    pinned: true,
    messages: [
      {
        id: 'm-101',
        role: 'user',
        content:
          'Design a clean FastAPI backend contract so this yippie frontend can stream agent execution steps and assistant tokens over SSE.',
        timestamp: '09:12',
        agentId: 'developer',
      },
      {
        id: 'm-102',
        role: 'assistant',
        content: `Here is a production-ready **SSE event contract** designed to plug directly into \`src/services/apiClient.ts\` without changing your UI components.

### Event Envelope Schema

Every streamed chunk is a typed JSON payload emitted on \`POST /api/v1/chat/stream\`:

| Event Type | Purpose | Key Fields |
| :--- | :--- | :--- |
| \`agent.step\` | Updates the right-side Activity Monitor | \`stepId\`, \`label\`, \`status\`, \`tool\` |
| \`token.delta\` | Streams assistant markdown text | \`conversationId\`, \`delta\` |
| \`citation.add\` | Attaches verified source cards | \`title\`, \`domain\`, \`url\` |
| \`run.complete\` | Finalizes latency & token telemetry | \`tokens\`, \`durationMs\` |

### FastAPI Endpoint Skeleton

\`\`\`python
from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import json, asyncio

router = APIRouter(prefix="/api/v1/chat", tags=["chat"])

class ChatStreamRequest(BaseModel):
    conversation_id: str | None = None
    agent_id: str = "general"
    model_id: str = "nexora-v2-pro"
    message: str

@router.post("/stream")
async def stream_chat(payload: ChatStreamRequest):
    async def event_generator():
        yield f"data: {json.dumps({'type': 'agent.step', 'label': 'Routing to agent', 'status': 'running'})}\\n\\n"
        await asyncio.sleep(0.15)
        yield f"data: {json.dumps({'type': 'token.delta', 'delta': 'Streaming response ready.'})}\\n\\n"
        yield f"data: {json.dumps({'type': 'run.complete', 'tokens': 142})}\\n\\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")
\`\`\`

> **Demo Notice:** Currently yippie runs in **Local Demo Mode** using deterministic mock streams. Swapping \`USE_MOCK_API = false\` in \`apiClient.ts\` connects straight to this endpoint.`,
        timestamp: '09:12',
        agentId: 'developer',
        modelId: 'gemini-3.5-flash-lite',
        tokens: 348,
        durationMs: 1420,
      },
    ],
  },
  {
    id: 'conv-research-agents',
    title: 'Research on Multi-Agent Workflows',
    group: 'Today',
    agentId: 'research',
    modelId: 'gemini-3.5-flash-lite',
    createdAt: '2026-12-29T07:45:00Z',
    updatedAt: '2026-12-29T07:52:00Z',
    messages: [
      {
        id: 'm-201',
        role: 'user',
        content: 'What are the key architectural patterns making multi-agent systems reliable in production?',
        timestamp: '07:45',
        agentId: 'research',
      },
      {
        id: 'm-202',
        role: 'assistant',
        content: `*(Local Demo Output)* Reliability in production multi-agent systems rarely comes from adding more autonomous agents — it comes from **constraining orchestration boundaries**.

### 4 Proven Patterns

1. **Supervisor / Router Topology** — A lightweight triage model selects one specialized agent (Research, Developer, Document) instead of letting agents debate indefinitely.
2. **Deterministic Tool Contracts** — Strict JSON schemas with bounded retries prevent cascading parameter hallucinations.
3. **Observable Step Graphs** — Surfacing intermediate tool calls, progress, and stop controls (like yippie's Activity Monitor) keeps humans firmly in the loop.
4. **Scoped Context Memory** — Separating short-term scratchpad state from long-term user preferences reduces token bloat by 38–55%.

Would you like me to open this as a structured brief in the **Research Workspace**?`,
        timestamp: '07:46',
        agentId: 'research',
        modelId: 'gemini-3.5-flash-lite',
        tokens: 214,
        durationMs: 1840,
        sources: [
          { title: 'Patterns for Reliable Agent Orchestration', domain: 'arxiv.org', url: 'https://arxiv.org' },
          { title: 'Production AI Engineering Benchmarks', domain: 'engineering.example', url: 'https://example.com' },
        ],
      },
    ],
  },
  {
    id: 'conv-project-ideas',
    title: 'Q1 Product Launch Strategy',
    group: 'Yesterday',
    agentId: 'general',
    modelId: 'gemini-3.5-flash-lite',
    createdAt: '2026-12-28T16:20:00Z',
    updatedAt: '2026-12-28T16:35:00Z',
    messages: [
      {
        id: 'm-301',
        role: 'user',
        content: 'Give me a crisp 3-phase rollout plan for launching yippie in private beta.',
        timestamp: '16:20',
        agentId: 'general',
      },
      {
        id: 'm-302',
        role: 'assistant',
        content: `Here is a focused **3-phase beta rollout plan**:

- **Phase 1 — Design Partners (Weeks 1–2):** Invite 25 power users across engineering and product teams. Instrument task completion rate, stop/regenerate frequency, and Activity Panel engagement.
- **Phase 2 — Guided Workspaces (Weeks 3–4):** Unlock Document Intelligence uploads and 4 pre-built Automation templates with read-only webhooks.
- **Phase 3 — Public Waitlist Wave (Week 5+):** Ship FastAPI production streaming, persistent workspace memory, and OAuth integrations.`,
        timestamp: '16:20',
        agentId: 'general',
        modelId: 'gemini-3.5-flash-lite',
        tokens: 126,
        durationMs: 980,
      },
    ],
  },
  {
    id: 'conv-market-trends',
    title: 'AI Developer Tooling Market Trends',
    group: 'Yesterday',
    agentId: 'research',
    modelId: 'gemini-3.5-flash-lite',
    createdAt: '2026-12-28T11:10:00Z',
    updatedAt: '2026-12-28T11:18:00Z',
    messages: [
      {
        id: 'm-401',
        role: 'user',
        content: 'Summarize the shift from standalone chatbots to agentic workspaces.',
        timestamp: '11:10',
        agentId: 'research',
      },
      {
        id: 'm-402',
        role: 'assistant',
        content: `The market is transitioning across three clear axes:

1. **From Chat Threads → Structured Workspaces:** Users expect dedicated surfaces for documents, research reports, and workflow graphs rather than burying everything in a linear chat.
2. **From Black-Box Answers → Auditable Runs:** Transparent execution traces, source links, and progress meters build enterprise trust.
3. **From Prompting → Reusable Automations:** One-off prompts are converting into scheduled \`Trigger → AI → Action\` pipelines.`,
        timestamp: '11:11',
        agentId: 'research',
        modelId: 'gemini-3.5-flash-lite',
        tokens: 142,
        durationMs: 1320,
      },
    ],
  },
  {
    id: 'conv-study-plan',
    title: 'Distributed Systems Study Plan',
    group: 'Previous',
    agentId: 'document',
    modelId: 'gemini-3.5-flash-lite',
    createdAt: '2026-12-25T14:00:00Z',
    updatedAt: '2026-12-25T14:15:00Z',
    messages: [
      {
        id: 'm-501',
        role: 'user',
        content: 'Create a 4-week study roadmap based on my Study Notes.docx document.',
        timestamp: '14:00',
        agentId: 'document',
      },
      {
        id: 'm-502',
        role: 'assistant',
        content: `Based on the sections indexed in **Study Notes.docx** (mock preview):

- **Week 1:** Consensus fundamentals (Raft, leader election, log replication).
- **Week 2:** Replication strategies, quorum reads/writes, and eventual consistency.
- **Week 3:** Distributed transactions, idempotency keys, and outbox pattern.
- **Week 4:** Backpressure, rate limiting, and observability with OpenTelemetry.`,
        timestamp: '14:01',
        agentId: 'document',
        modelId: 'gemini-3.5-flash-lite',
        tokens: 118,
        durationMs: 840,
      },
    ],
  },
];

export const INITIAL_RESEARCH_REPORTS: ResearchReport[] = [
  {
    id: 'rep-ai-2027',
    topic: 'Enterprise Adoption of Agentic AI Workspaces in 2027',
    depth: 'Standard',
    status: 'completed',
    progress: 100,
    createdAt: '2026-12-29 08:30',
    duration: '14.2s',
    summary:
      '*(Sample Mock Report)* Enterprise teams are rapidly consolidating fragmented single-purpose AI chat tools into unified agentic workspaces. Key adoption drivers include auditable execution logs, grounded document retrieval with inline citations, and deterministic workflow automation across existing developer and operations stacks.',
    keyMetrics: [
      { label: 'Sources Indexed', value: '18' },
      { label: 'Confidence Score', value: '91%' },
      { label: 'Key Themes', value: '4' },
      { label: 'Mode', value: 'Mock Data' },
    ],
    findings: [
      {
        id: 'f-1',
        title: 'Shift Toward Specialized Multi-Agent Routing',
        summary:
          'Teams report higher task accuracy when routing requests across domain-tuned agents (Research, Coding, Document Q&A) rather than relying on one undifferentiated prompt wrapper.',
        confidence: 'High',
        category: 'Architecture',
      },
      {
        id: 'f-2',
        title: 'Observability Is the Primary Procurement Gate',
        summary:
          'Security and platform leads prioritize live execution traces, tool permission scopes, and one-click halt controls over marginal benchmark gains.',
        confidence: 'High',
        category: 'Governance',
      },
      {
        id: 'f-3',
        title: 'Document Intelligence Drives Daily Retention',
        summary:
          'Grounded Q&A with clickable section citations increases repeat weekly usage significantly compared to ungrounded conversational chat.',
        confidence: 'Medium',
        category: 'Product',
      },
      {
        id: 'f-4',
        title: 'Workflow Automation Converts Ad-Hoc Prompts',
        summary:
          'High-performing teams turn recurring prompts into scheduled Trigger → AI Processing → Action pipelines reviewed via compact run histories.',
        confidence: 'High',
        category: 'Operations',
      },
    ],
    sources: [
      {
        id: 's-1',
        title: 'State of Agentic Workflows Report (Mock Study)',
        domain: 'research.yippie-demo.local',
        url: '#mock-source-1',
        relevance: 96,
        snippet:
          'Surveyed engineering organizations highlighted observability panels and role-specific agents as top requirements for 2027 rollouts.',
        publishedAt: 'Dec 2026',
      },
      {
        id: 's-2',
        title: 'Designing Human-in-the-Loop AI Interfaces',
        domain: 'hci-notes.example.org',
        url: '#mock-source-2',
        relevance: 91,
        snippet:
          'Exposing intermediate agent steps lowers perceived latency and allows users to abort misrouted operations before side effects occur.',
        publishedAt: 'Nov 2026',
      },
      {
        id: 's-3',
        title: 'RAG Evaluation & Citation Grounding Patterns',
        domain: 'ml-systems.example.dev',
        url: '#mock-source-3',
        relevance: 88,
        snippet:
          'Semantic chunking paired with transparent section references reduces verification time for legal and technical document review.',
        publishedAt: 'Oct 2026',
      },
      {
        id: 's-4',
        title: 'Event-Driven Automation Architectures at Scale',
        domain: 'cloud-arch.example.io',
        url: '#mock-source-4',
        relevance: 83,
        snippet:
          'Visual node graphs remain the clearest mental model for configuring retryable AI pipelines triggered by webhooks or schedules.',
        publishedAt: 'Sep 2026',
      },
    ],
  },
  {
    id: 'rep-local-first',
    topic: 'Local-First Architecture Patterns for Modern Web Apps',
    depth: 'Quick',
    status: 'completed',
    progress: 100,
    createdAt: '2026-12-27 19:15',
    duration: '8.4s',
    summary:
      '*(Sample Mock Report)* Local-first web interfaces combine optimistic UI writes, typed local persistence, and clean sync service layers to deliver instant perceived performance while remaining ready for cloud API synchronization.',
    keyMetrics: [
      { label: 'Sources Indexed', value: '9' },
      { label: 'Confidence Score', value: '87%' },
      { label: 'Key Themes', value: '3' },
      { label: 'Mode', value: 'Mock Data' },
    ],
    findings: [
      {
        id: 'lf-1',
        title: 'Optimistic Local State Eliminates Spinners',
        summary:
          'Storing drafts, conversation metadata, and UI preferences locally keeps navigation under 50ms even on unstable connections.',
        confidence: 'High',
        category: 'Performance',
      },
      {
        id: 'lf-2',
        title: 'Typed Service Boundaries Simplify Backend Cutover',
        summary:
          'Abstracting persistence behind a single async service interface enables seamless migration from mock adapters to FastAPI endpoints.',
        confidence: 'High',
        category: 'Engineering',
      },
    ],
    sources: [
      {
        id: 'ls-1',
        title: 'Local-First Software Principles (Mock Reference)',
        domain: 'systems.example.org',
        url: '#mock-ls-1',
        relevance: 94,
        snippet: 'Instant UI responsiveness is best achieved by treating local storage as the immediate read/write cache.',
        publishedAt: 'Nov 2026',
      },
    ],
  },
];

export const INITIAL_DOCUMENTS: DocumentItem[] = [
  {
    id: 'doc-project-report',
    name: 'Project Report.pdf',
    format: 'PDF',
    sizeBytes: 2516582,
    sizeLabel: '2.4 MB',
    status: 'processed',
    uploadedAt: 'Today, 09:40 AM',
    pages: 24,
    wordCount: 8420,
    chunks: 68,
    tags: ['Strategy', 'Q4 Review', 'Executive'],
    summary:
      '*(Demo Metadata)* Comprehensive Q4 product execution report covering platform latency improvements, multi-agent adoption metrics, upcoming FastAPI migration milestones, and resource allocation for Q1.',
    keyInsights: [
      'Median assistant first-token latency improved from 1.9s to 0.85s after routing optimization.',
      'Document Q&A accounts for 34% of active workspace sessions among enterprise pilots.',
      'Recommended Q1 priority: complete SSE backend streaming contract and audit log exports.',
      'Zero critical security regressions reported across 142 automated workflow templates.',
    ],
    previewSections: [
      {
        heading: '1. Executive Summary',
        content:
          'Over the past quarter, the yippie platform transitioned from a single-thread conversational prototype into a multi-workspace agentic system. Key milestones include introducing specialized agent profiles, structured research brief generation, and an interactive node-based automation console.',
      },
      {
        heading: '2. Platform Telemetry & Adoption',
        content:
          'Internal pilot teams executed 3,784 mock-to-live orchestration runs across five specialized agents. The right-hand Activity Monitor reduced user uncertainty during multi-step tasks, with 78% of power users keeping it pinned during developer sessions.',
      },
      {
        heading: '3. Next Quarter Roadmap',
        content:
          'Priority engineering deliverables include integrating the FastAPI backend streaming endpoints, expanding semantic document chunking for large technical PDFs, and launching workspace-level RBAC controls.',
      },
    ],
  },
  {
    id: 'doc-study-notes',
    name: 'Study Notes.docx',
    format: 'DOCX',
    sizeBytes: 1153433,
    sizeLabel: '1.1 MB',
    status: 'processed',
    uploadedAt: 'Yesterday, 04:12 PM',
    pages: 14,
    wordCount: 4180,
    chunks: 36,
    tags: ['Architecture', 'Distributed Systems'],
    summary:
      '*(Demo Metadata)* Structured technical study notes covering consensus algorithms, event-driven messaging queues, idempotent API design, and observability pipelines.',
    keyInsights: [
      'Raft separates consensus into leader election, log replication, and safety guarantees.',
      'Idempotency keys prevent duplicate side effects when retrying webhook-driven automations.',
      'Backpressure policies are essential when connecting high-throughput triggers to LLM workers.',
    ],
    previewSections: [
      {
        heading: 'Consensus & Replication',
        content:
          'Distributed state machines achieve fault tolerance by replicating an ordered log of commands. Every node applies identical transitions once a majority quorum commits the entry.',
      },
      {
        heading: 'Reliable Webhook Execution',
        content:
          'When an external event triggers an AI workflow, wrap outbound actions with exponential backoff, dead-letter queues, and deterministic idempotency tokens derived from the event ID.',
      },
    ],
  },
  {
    id: 'doc-resume',
    name: 'Product_Engineer_Resume.pdf',
    format: 'PDF',
    sizeBytes: 870400,
    sizeLabel: '850 KB',
    status: 'processed',
    uploadedAt: 'Dec 26, 2026',
    pages: 2,
    wordCount: 685,
    chunks: 7,
    tags: ['Profile', 'Career'],
    summary:
      '*(Demo Metadata)* Two-page software engineering CV highlighting TypeScript, React, Python/FastAPI experience, design systems, and applied AI interface architecture.',
    keyInsights: [
      '5+ years building production React + TypeScript web applications and design systems.',
      'Delivered streaming AI interfaces, workflow canvases, and FastAPI microservices.',
      'Strong focus on accessibility, micro-interactions, and clean modular architecture.',
    ],
    previewSections: [
      {
        heading: 'Experience Highlights',
        content:
          'Led frontend architecture for developer-focused AI tooling serving 40K+ monthly active users. Built reusable component libraries, reduced bundle size by 32%, and authored typed SSE streaming clients.',
      },
    ],
  },
  {
    id: 'doc-sla-draft',
    name: 'Vendor_Security_Checklist.docx',
    format: 'DOCX',
    sizeBytes: 512000,
    sizeLabel: '500 KB',
    status: 'indexing',
    uploadedAt: 'Just now',
    pages: 9,
    wordCount: 2340,
    chunks: 18,
    tags: ['Security', 'Compliance'],
    summary:
      '*(Demo Metadata)* Security assessment questionnaire currently undergoing simulated semantic chunking and PII redaction pass.',
    keyInsights: [
      'Encryption at rest and in transit verification items identified.',
      'Data retention controls aligned with 30/90/365-day workspace policies.',
    ],
    previewSections: [
      {
        heading: 'Indexing Preview',
        content:
          'Document sections are being segmented into overlapping semantic chunks for accurate citation matching inside Document Q&A.',
      },
    ],
  },
];

export const INITIAL_DOCUMENT_QA: DocumentQA[] = [
  {
    id: 'qa-1',
    documentId: 'doc-project-report',
    question: 'What was the biggest latency improvement highlighted in the report?',
    answer:
      'Median first-token latency dropped from **1.9s to 0.85s** (a 55% improvement) following routing optimization across specialized agents.',
    citation: 'Project Report.pdf · Section 1 & Executive Summary',
    timestamp: '09:45 AM',
  },
  {
    id: 'qa-2',
    documentId: 'doc-study-notes',
    question: 'How should webhook retries avoid duplicate actions?',
    answer:
      'Use deterministic **idempotency keys** derived from the triggering event ID, paired with exponential backoff and a dead-letter queue for repeated failures.',
    citation: 'Study Notes.docx · Reliable Webhook Execution',
    timestamp: 'Yesterday',
  },
];

export const INITIAL_AUTOMATIONS: AutomationWorkflow[] = [
  {
    id: 'wf-email-assistant',
    name: 'Email Assistant',
    description: 'Triages incoming priority emails, extracts action items, and drafts context-aware replies.',
    category: 'Email Assistant',
    status: 'active',
    schedule: 'On new email · Every 5 min',
    lastRun: '12 mins ago',
    runCount: 184,
    successRate: 98.9,
    nodes: [
      {
        id: 'n-1',
        category: 'trigger',
        title: 'Inbox Webhook',
        subtitle: 'Schedule / Event',
        description: 'Triggers when a new message matches VIP senders or priority labels.',
        configSummary: 'Label: Priority · Filter: Unread',
        status: 'success',
      },
      {
        id: 'n-2',
        category: 'ai',
        title: 'AI Processing',
        subtitle: 'Analyze & Draft',
        description: 'Summarizes thread context, detects urgency, and drafts a concise reply in your tone.',
        configSummary: 'Agent: General · Tone: Concise',
        status: 'success',
      },
      {
        id: 'n-3',
        category: 'action',
        title: 'Save Draft & Notify',
        subtitle: 'Email / Slack',
        description: 'Creates a Gmail draft for human review and posts a 2-line digest to Slack.',
        configSummary: 'Target: Drafts + #triage',
        status: 'success',
      },
    ],
    history: [
      {
        id: 'h-101',
        timestamp: 'Today, 09:42 AM',
        duration: '2.1s',
        status: 'success',
        summary: 'Drafted reply for "Q1 API Contract Review" and flagged 1 deadline.',
      },
      {
        id: 'h-102',
        timestamp: 'Today, 08:15 AM',
        duration: '1.8s',
        status: 'success',
        summary: 'Summarized 3 investor update threads; zero urgent escalations.',
      },
      {
        id: 'h-103',
        timestamp: 'Yesterday, 06:05 PM',
        duration: '2.4s',
        status: 'failed',
        summary: 'Mock timeout waiting on downstream notification webhook (retried ok).',
      },
    ],
  },
  {
    id: 'wf-daily-research',
    name: 'Daily Research Summary',
    description: 'Compiles curated morning AI & engineering developments into an executive brief.',
    category: 'Daily Research',
    status: 'active',
    schedule: 'Daily at 08:00 AM',
    lastRun: '2 hours ago',
    runCount: 64,
    successRate: 100,
    nodes: [
      {
        id: 'n-r1',
        category: 'trigger',
        title: 'Cron Schedule',
        subtitle: '08:00 AM Local',
        description: 'Runs every weekday morning before team standup.',
        configSummary: 'Cron: 0 8 * * 1-5',
        status: 'success',
      },
      {
        id: 'n-r2',
        category: 'ai',
        title: 'Research Synthesis',
        subtitle: 'Rank & Summarize',
        description: 'Groups top stories by impact, deduplicates sources, and extracts citations.',
        configSummary: 'Agent: Research · Depth: Standard',
        status: 'success',
      },
      {
        id: 'n-r3',
        category: 'action',
        title: 'Publish Brief',
        subtitle: 'Workspace / Email',
        description: 'Saves report inside Research Workspace and sends markdown summary.',
        configSummary: 'Dest: Research + Email',
        status: 'success',
      },
    ],
    history: [
      {
        id: 'h-201',
        timestamp: 'Today, 08:00 AM',
        duration: '11.4s',
        status: 'success',
        summary: 'Compiled 12 mock sources into 4 key themes and saved report.',
      },
      {
        id: 'h-202',
        timestamp: 'Yesterday, 08:00 AM',
        duration: '10.8s',
        status: 'success',
        summary: 'Delivered morning brief covering agent benchmarks and developer tooling.',
      },
    ],
  },
  {
    id: 'wf-doc-analyzer',
    name: 'Document Analyzer',
    description: 'Automatically parses newly uploaded PDFs and extracts risks, tables, and key dates.',
    category: 'Document Analyzer',
    status: 'paused',
    schedule: 'On file upload',
    lastRun: 'Yesterday',
    runCount: 41,
    successRate: 97.5,
    nodes: [
      {
        id: 'n-d1',
        category: 'trigger',
        title: 'Upload Watcher',
        subtitle: 'PDF / DOCX Added',
        description: 'Monitors Documents workspace for incoming files under 25 MB.',
        configSummary: 'Formats: .pdf, .docx',
        status: 'idle',
      },
      {
        id: 'n-d2',
        category: 'ai',
        title: 'Document Agent',
        subtitle: 'Chunk & Extract',
        description: 'Runs semantic segmentation and extracts structured executive takeaways.',
        configSummary: 'Agent: Document · Citations: On',
        status: 'idle',
      },
      {
        id: 'n-d3',
        category: 'action',
        title: 'Tag & Index',
        subtitle: 'Knowledge Base',
        description: 'Applies topic tags and makes document searchable inside Chat.',
        configSummary: 'Target: Local Vector Mock',
        status: 'idle',
      },
    ],
    history: [
      {
        id: 'h-301',
        timestamp: 'Yesterday, 04:12 PM',
        duration: '4.6s',
        status: 'success',
        summary: 'Indexed Study Notes.docx (36 chunks, 3 key insights extracted).',
      },
    ],
  },
  {
    id: 'wf-task-manager',
    name: 'Smart Task Manager',
    description: 'Converts meeting transcripts and chat notes into prioritized tasks with owners.',
    category: 'Task Manager',
    status: 'completed',
    schedule: 'Manual / Webhook',
    lastRun: 'Dec 27, 2026',
    runCount: 29,
    successRate: 100,
    nodes: [
      {
        id: 'n-t1',
        category: 'trigger',
        title: 'Meeting Note Event',
        subtitle: 'Transcript Ready',
        description: 'Fires when a new meeting recap is pasted or synced.',
        configSummary: 'Source: Manual / Linear Hook',
        status: 'success',
      },
      {
        id: 'n-t2',
        category: 'ai',
        title: 'Action Extractor',
        subtitle: 'Assign & Prioritize',
        description: 'Identifies owners, due dates, dependencies, and priority level.',
        configSummary: 'Agent: Automation · Schema: Strict',
        status: 'success',
      },
      {
        id: 'n-t3',
        category: 'action',
        title: 'Create Tasks',
        subtitle: 'Linear / Notion',
        description: 'Pushes formatted tasks with summaries back to the project board.',
        configSummary: 'Target: Sprint Backlog',
        status: 'success',
      },
    ],
    history: [
      {
        id: 'h-401',
        timestamp: 'Dec 27, 2026 03:30 PM',
        duration: '3.2s',
        status: 'success',
        summary: 'Created 7 structured tasks from Q1 Planning sync.',
      },
    ],
  },
];

export const INITIAL_ACTIVITY_LOGS: ActivityLogItem[] = [
  {
    id: 'act-1',
    category: 'conversation',
    title: 'FastAPI Agent Orchestration Architecture',
    description: 'Designed typed SSE event contract and endpoint skeleton for streaming tokens.',
    agentId: 'developer',
    timestamp: '2026-12-29 09:28',
    relativeTime: '14 mins ago',
    status: 'completed',
    meta: '348 tokens · 1.4s',
    targetPath: '/chat/conv-arch-fastapi',
  },
  {
    id: 'act-2',
    category: 'automation',
    title: 'Email Assistant workflow executed',
    description: 'Drafted contextual reply for "Q1 API Contract Review" and sent Slack summary.',
    agentId: 'automation',
    timestamp: '2026-12-29 09:42',
    relativeTime: '12 mins ago',
    status: 'completed',
    meta: '3 nodes · 2.1s',
    targetPath: '/automations',
  },
  {
    id: 'act-3',
    category: 'document',
    title: 'Indexing Vendor_Security_Checklist.docx',
    description: 'Running simulated semantic chunking and compliance tagging pipeline.',
    agentId: 'document',
    timestamp: '2026-12-29 09:50',
    relativeTime: 'Just now',
    status: 'running',
    meta: '18 chunks · 9 pages',
    targetPath: '/documents',
  },
  {
    id: 'act-4',
    category: 'research',
    title: 'Enterprise Adoption of Agentic AI Workspaces',
    description: 'Generated structured brief with 4 findings and 4 verified demo sources.',
    agentId: 'research',
    timestamp: '2026-12-29 08:30',
    relativeTime: '1 hour ago',
    status: 'completed',
    meta: 'Standard · 14.2s',
    targetPath: '/research',
  },
  {
    id: 'act-5',
    category: 'automation',
    title: 'Daily Research Summary delivered',
    description: 'Compiled morning briefing and archived inside Research Workspace.',
    agentId: 'research',
    timestamp: '2026-12-29 08:00',
    relativeTime: '2 hours ago',
    status: 'completed',
    meta: '12 sources · 11.4s',
    targetPath: '/automations',
  },
  {
    id: 'act-6',
    category: 'agent',
    title: 'Document Agent processed Study Notes.docx',
    description: 'Extracted 3 key insights and built grounded citation index.',
    agentId: 'document',
    timestamp: '2026-12-28 16:12',
    relativeTime: 'Yesterday',
    status: 'completed',
    meta: '36 chunks · 4.6s',
    targetPath: '/documents',
  },
  {
    id: 'act-7',
    category: 'automation',
    title: 'Document Analyzer paused by user',
    description: 'Automatic PDF upload watcher temporarily paused during batch cleanup.',
    agentId: 'automation',
    timestamp: '2026-12-28 15:40',
    relativeTime: 'Yesterday',
    status: 'paused',
    meta: '41 lifetime runs',
    targetPath: '/automations',
  },
  {
    id: 'act-8',
    category: 'conversation',
    title: 'Q1 Product Launch Strategy',
    description: 'Generated 3-phase private beta rollout checklist.',
    agentId: 'general',
    timestamp: '2026-12-28 16:20',
    relativeTime: 'Yesterday',
    status: 'completed',
    meta: '126 tokens · 0.9s',
    targetPath: '/chat/conv-project-ideas',
  },
];

export const DEFAULT_SETTINGS: UserSettings = {
  profile: {
    name: 'Sakshi Mishra',
    email: 'sakshi.mishra.dev@gmail.com',
    role: 'Product Engineer',
    workspace: 'yippie Studio',
    bio: 'Building intelligent agentic interfaces, automation pipelines, and developer tools.',
    avatarInitials: 'SM',
  },
  appearance: {
    theme: 'dark',
    accent: 'violet',
    density: 'comfortable',
    reducedMotion: false,
    showActivityByDefault: false,
  },
  model: {
    defaultModel: 'gemini-3.5-flash-lite',
    defaultAgent: 'general',
    temperature: 0.4,
    maxTokens: 4096,
    streamResponses: true,
  },
  aiPreferences: {
    tone: 'balanced',
    citations: true,
    codeComments: true,
    autoSuggestFollowups: true,
    customInstructions:
      'Prefer structured responses with clear headings, concise executive summaries, and production-grade TypeScript or Python examples.',
  },
  memory: {
    enabled: true,
    crossConversation: true,
    retentionDays: 90,
    savedFacts: [
      {
        id: 'mem-1',
        fact: 'Prefers React, TypeScript, Tailwind CSS, and FastAPI backend contracts.',
        updatedAt: 'Dec 29, 2026',
      },
      {
        id: 'mem-2',
        fact: 'Values dark, high-contrast UI inspired by Linear and Vercel without visual clutter.',
        updatedAt: 'Dec 28, 2026',
      },
      {
        id: 'mem-3',
        fact: 'Requests explicit distinction between local mock demo data and live backend APIs.',
        updatedAt: 'Dec 26, 2026',
      },
    ],
  },
  integrations: [
    {
      id: 'int-github',
      name: 'GitHub',
      description: 'Sync pull requests, issues, and repository context for the Developer Agent.',
      connected: true,
      category: 'Engineering',
      lastSynced: '4 mins ago',
    },
    {
      id: 'int-slack',
      name: 'Slack',
      description: 'Deliver automation digests, triage alerts, and research briefs to channels.',
      connected: true,
      category: 'Comms',
      lastSynced: '12 mins ago',
    },
    {
      id: 'int-notion',
      name: 'Notion',
      description: 'Export structured research summaries and meeting notes to databases.',
      connected: false,
      category: 'Productivity',
    },
    {
      id: 'int-gdrive',
      name: 'Google Drive',
      description: 'Continuously index PDFs and DOCX specs inside Document Intelligence.',
      connected: false,
      category: 'Storage',
    },
    {
      id: 'int-linear',
      name: 'Linear',
      description: 'Convert chat action items into prioritized engineering tickets.',
      connected: true,
      category: 'Productivity',
      lastSynced: '1 hour ago',
    },
    {
      id: 'int-gmail',
      name: 'Gmail',
      description: 'Power the Email Assistant workflow with read-only triage and draft creation.',
      connected: false,
      category: 'Comms',
    },
  ],
  privacy: {
    localHistoryOnly: true,
    anonymousTelemetry: false,
    maskPII: true,
    autoDeleteDrafts: false,
  },
};
