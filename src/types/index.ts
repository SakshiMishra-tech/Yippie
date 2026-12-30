export type AgentId =
  | 'general'
  | 'research'
  | 'developer'
  | 'document'
  | 'automation';

export type ModelId =
  | 'gemini-3.5-flash-lite'
  | 'gemini-3.1-flash-lite'
  | 'gemini-3.6-flash';

export interface HistoryMessageItem {
  role: 'user' | 'assistant';
  content: string;
}

export type MessageRole = 'user' | 'assistant' | 'system';

export type FeedbackType = 'like' | 'dislike' | null;

export interface Attachment {
  id: string;
  fileId?: string;
  name: string;
  size: number;
  type: string;
  fileType?: 'PDF' | 'DOCX' | 'TXT' | 'CSV' | 'XLSX';
  status?: 'uploading' | 'processing' | 'ready' | 'error';
  progress?: number;
  error?: string;
  extractedText?: string;
  preview?: string;
  pageCount?: number | null;
  rowCount?: number | null;
  sheetNames?: string[];
  storagePersisted?: boolean;
  dbPersisted?: boolean;
}

export interface DocumentContextItem {
  filename: string;
  file_type: string;
  content: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
  agentId: AgentId;
  modelId?: ModelId;
  attachments?: Attachment[];
  feedback?: FeedbackType;
  isStreaming?: boolean;
  isError?: boolean;
  tokens?: number;
  durationMs?: number;
  sources?: { title: string; domain: string; url: string; snippet?: string }[];
  webSearchUsed?: boolean;
  webSearchWarning?: string;
}

export type ConversationGroup = 'Today' | 'Yesterday' | 'Previous';

export interface Conversation {
  id: string;
  title: string;
  group: ConversationGroup;
  agentId: AgentId;
  modelId: ModelId;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  pinned?: boolean;
}

export interface Agent {
  id: AgentId;
  name: string;
  shortName: string;
  description: string;
  longDescription: string;
  status: 'online' | 'busy' | 'standby';
  accent: string;
  accentBg: string;
  capabilities: string[];
  tools: string[];
  avgLatency: string;
  tasksCompleted: number;
  defaultModel: ModelId;
  starterPrompts: string[];
}

export interface ModelOption {
  id: ModelId;
  name: string;
  provider: string;
  contextWindow: string;
  speed: 'Ultra Fast' | 'Balanced' | 'Reasoning';
  badge?: string;
}

export type ExecutionStepStatus = 'completed' | 'running' | 'pending' | 'error';

export interface ExecutionStep {
  id: string;
  label: string;
  detail: string;
  status: ExecutionStepStatus;
  tool?: string;
  duration?: string;
}

export interface AgentActivityState {
  activeAgentId: AgentId;
  currentTask: string;
  status: 'idle' | 'executing' | 'completed' | 'stopped';
  progress: number;
  steps: ExecutionStep[];
  toolsUsed: string[];
  completedActions: string[];
  startedAt?: string;
}

export type ResearchDepth = 'Quick' | 'Standard' | 'Deep';

export interface ResearchSource {
  id: string;
  title: string;
  domain: string;
  url: string;
  relevance: number;
  snippet: string;
  publishedAt: string;
}

export interface ResearchFinding {
  id: string;
  title: string;
  summary: string;
  confidence: 'High' | 'Medium';
  category: string;
}

export interface ResearchReport {
  id: string;
  topic: string;
  depth: ResearchDepth;
  status: 'completed' | 'running' | 'draft';
  progress: number;
  createdAt: string;
  duration: string;
  summary: string;
  findings: ResearchFinding[];
  sources: ResearchSource[];
  keyMetrics?: { label: string; value: string }[];
}

export interface DocumentItem {
  id: string;
  name: string;
  format: 'PDF' | 'DOCX' | 'TXT' | 'MD';
  sizeBytes: number;
  sizeLabel: string;
  status: 'processed' | 'indexing' | 'queued' | 'error';
  processingStage?: 'queued' | 'parsing' | 'chunking' | 'ready';
  uploadedAt: string;
  pages: number;
  wordCount: number;
  chunks: number;
  summary: string;
  keyInsights: string[];
  previewSections: { heading: string; content: string }[];
  rawTextPreview?: string;
  previewUrl?: string;
  tags: string[];
}

export interface DocumentQA {
  id: string;
  documentId: string;
  question: string;
  answer: string;
  citation: string;
  timestamp: string;
}

export type AutomationStatus = 'active' | 'paused' | 'completed';

export type NodeCategory = 'trigger' | 'ai' | 'action';

export interface WorkflowNode {
  id: string;
  category: NodeCategory;
  title: string;
  subtitle: string;
  description: string;
  configSummary: string;
  status?: 'idle' | 'running' | 'success';
}

export interface WorkflowExecution {
  id: string;
  timestamp: string;
  duration: string;
  status: 'success' | 'failed' | 'running';
  summary: string;
}

export interface WorkflowEdge {
  id: string;
  from: string;
  to: string;
}

export interface AutomationWorkflow {
  id: string;
  name: string;
  description: string;
  category: 'Email Assistant' | 'Daily Research' | 'Document Analyzer' | 'Task Manager' | 'Custom';
  status: AutomationStatus;
  schedule: string;
  lastRun: string;
  runCount: number;
  successRate: number;
  nodes: WorkflowNode[];
  edges?: WorkflowEdge[];
  history: WorkflowExecution[];
}

export type ActivityCategory = 'conversation' | 'agent' | 'automation' | 'research' | 'document';

export interface ActivityLogItem {
  id: string;
  category: ActivityCategory;
  title: string;
  description: string;
  agentId: AgentId;
  timestamp: string;
  relativeTime: string;
  status: 'completed' | 'running' | 'paused' | 'failed';
  meta: string;
  targetPath: string;
}

export interface UserSettings {
  profile: {
    name: string;
    email: string;
    role: string;
    workspace: string;
    bio: string;
    avatarInitials: string;
  };
  appearance: {
    theme: 'dark' | 'midnight' | 'light';
    accent: 'violet' | 'indigo' | 'fuchsia' | 'emerald';
    density: 'compact' | 'comfortable';
    reducedMotion: boolean;
    showActivityByDefault: boolean;
  };
  model: {
    defaultModel: ModelId;
    defaultAgent: AgentId;
    temperature: number;
    maxTokens: number;
    streamResponses: boolean;
  };
  aiPreferences: {
    tone: 'concise' | 'balanced' | 'detailed' | 'technical';
    citations: boolean;
    codeComments: boolean;
    autoSuggestFollowups: boolean;
    customInstructions: string;
  };
  memory: {
    enabled: boolean;
    crossConversation: boolean;
    retentionDays: 30 | 90 | 365;
    savedFacts: { id: string; fact: string; updatedAt: string }[];
  };
  integrations: {
    id: string;
    name: string;
    description: string;
    connected: boolean;
    category: 'Productivity' | 'Engineering' | 'Storage' | 'Comms';
    lastSynced?: string;
  }[];
  privacy: {
    localHistoryOnly: boolean;
    anonymousTelemetry: boolean;
    maskPII: boolean;
    autoDeleteDrafts: boolean;
  };
}
