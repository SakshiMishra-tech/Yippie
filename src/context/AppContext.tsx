import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_AUTOMATIONS,
  INITIAL_DOCUMENT_QA,
  INITIAL_DOCUMENTS,
  MODELS,
} from '@/data/mockData';
import { useAuth } from '@/context/AuthContext';
import { isSupabaseConfigured } from '@/lib/supabase';
import { streamChatCompletion } from '@/services/apiClient';
import {
  createConversationRecord,
  deleteConversationRecord,
  deriveConversationGroup,
  fetchConversationMessages,
  fetchUserConversations,
  isValidUuid,
  renameConversationRecord,
  saveMessageRecord,
  touchConversationUpdatedAt,
} from '@/services/chatHistoryService';
import { storageService } from '@/services/storageService';
import type {
  ActivityLogItem,
  AgentActivityState,
  AgentId,
  Attachment,
  AutomationStatus,
  AutomationWorkflow,
  ChatMessage,
  Conversation,
  DocumentContextItem,
  DocumentItem,
  DocumentQA,
  FeedbackType,
  HistoryMessageItem,
  ModelId,
  ResearchReport,
  UserSettings,
} from '@/types';

const VALID_MODEL_IDS = new Set<string>(MODELS.map((m) => m.id));
const DEFAULT_MODEL_ID: ModelId = 'gemini-3.5-flash-lite';
const MAX_CLIENT_HISTORY_MESSAGES = 20;
const MAX_CLIENT_HISTORY_CHARS = 24000;

function normalizeModelId(raw: unknown): ModelId {
  if (typeof raw === 'string' && VALID_MODEL_IDS.has(raw)) {
    return raw as ModelId;
  }
  return DEFAULT_MODEL_ID;
}

function buildConversationHistory(messages: ChatMessage[]): HistoryMessageItem[] {
  const valid = messages.filter(
    (m): m is ChatMessage & { role: 'user' | 'assistant' } =>
      (m.role === 'user' || m.role === 'assistant') &&
      !m.isStreaming &&
      !m.isError &&
      m.content.trim().length > 0
  );

  if (valid.length === 0) return [];

  const firstUserIdx = valid.findIndex((m) => m.role === 'user');
  const recent: HistoryMessageItem[] = [];
  let totalChars = 0;

  for (let i = valid.length - 1; i >= 0; i--) {
    const item = valid[i];
    const text = item.content.trim();
    if (recent.length >= MAX_CLIENT_HISTORY_MESSAGES) break;
    if (recent.length > 0 && totalChars + text.length > MAX_CLIENT_HISTORY_CHARS) break;
    recent.push({ role: item.role, content: text });
    totalChars += text.length;
  }
  recent.reverse();

  // Preserve the very first user question even in very long conversations
  if (firstUserIdx !== -1) {
    const firstUserText = valid[firstUserIdx].content.trim();
    const alreadyIncluded = recent.some(
      (r) => r.role === 'user' && r.content === firstUserText
    );
    if (!alreadyIncluded && totalChars + firstUserText.length <= MAX_CLIENT_HISTORY_CHARS + 2000) {
      recent.unshift({ role: 'user', content: firstUserText });
    }
  }

  return recent;
}

interface AppContextValue {
  // Conversations & Chat
  conversations: Conversation[];
  isLoadingConversations: boolean;
  isLoadingMessages: boolean;
  chatError: string | null;
  clearChatError: () => void;
  refreshConversations: () => Promise<void>;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  activeAgentId: AgentId;
  setActiveAgentId: (id: AgentId) => void;
  activeModelId: ModelId;
  setActiveModelId: (id: ModelId) => void;
  isGenerating: boolean;
  sendMessage: (content: string, attachments?: Attachment[], targetAgent?: AgentId) => Promise<string>;
  stopGeneration: () => void;
  regenerateLastResponse: (conversationId: string) => Promise<void>;
  setMessageFeedback: (conversationId: string, messageId: string, feedback: FeedbackType) => void;
  deleteConversation: (id: string) => Promise<void>;
  renameConversation: (id: string, title: string) => Promise<void>;
  updateConversationAgent: (id: string, agentId: AgentId) => void;
  togglePinConversation: (id: string) => void;
  createNewChat: (agentId?: AgentId) => void;

  // Shell UI
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;
  activityPanelOpen: boolean;
  setActivityPanelOpen: (open: boolean) => void;

  // Right-side live Activity Monitor
  agentActivity: AgentActivityState;

  // Research
  researchReports: ResearchReport[];
  addResearchReport: (report: ResearchReport) => void;
  deleteResearchReport: (id: string) => void;

  // Documents
  documents: DocumentItem[];
  addDocument: (doc: DocumentItem) => void;
  updateDocument: (id: string, patch: Partial<DocumentItem>) => void;
  updateDocumentStatus: (id: string, status: DocumentItem['status']) => void;
  deleteDocument: (id: string) => void;
  documentQAs: DocumentQA[];
  addDocumentQA: (qa: DocumentQA) => void;

  // Automations
  automations: AutomationWorkflow[];
  addAutomation: (wf: AutomationWorkflow) => void;
  updateAutomationStatus: (id: string, status: AutomationStatus) => void;
  updateAutomation: (wf: AutomationWorkflow) => void;
  deleteAutomation: (id: string) => void;
  recordAutomationRun: (id: string, summary: string, duration: string) => void;

  // Activity logs
  activityLogs: ActivityLogItem[];
  addActivityLog: (entry: Omit<ActivityLogItem, 'id' | 'timestamp' | 'relativeTime'>) => void;

  // Settings
  settings: UserSettings;
  updateSettings: (updater: (prev: UserSettings) => UserSettings) => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function formatClockTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatFullTimestamp() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d} ${formatClockTime()}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user, session } = useAuth();
  const userId = user?.id ?? null;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoadingConversations, setIsLoadingConversations] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [settings, setSettings] = useState<UserSettings>(() =>
    storageService.get('settings', DEFAULT_SETTINGS)
  );
  const [activeAgentId, setActiveAgentId] = useState<AgentId>(settings.model.defaultAgent);
  const [activeModelId, setActiveModelId] = useState<ModelId>(() =>
    normalizeModelId(settings.model.defaultModel)
  );

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    storageService.get('sidebar_collapsed', false)
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activityPanelOpen, setActivityPanelOpen] = useState<boolean>(() =>
    storageService.get('activity_open', DEFAULT_SETTINGS.appearance.showActivityByDefault)
  );

  const [researchReports, setResearchReports] = useState<ResearchReport[]>(() => {
    const saved = storageService.get<ResearchReport[]>('research_reports', []);
    // Strip any legacy mock reports that used fake local domains
    return saved.filter(
      (r) => !r.sources.some((s) => s.domain.includes('demo.local') || s.url.startsWith('#mock'))
    );
  });
  const [documents, setDocuments] = useState<DocumentItem[]>(() =>
    storageService.get('documents', INITIAL_DOCUMENTS)
  );
  const [documentQAs, setDocumentQAs] = useState<DocumentQA[]>(() =>
    storageService.get('document_qas', INITIAL_DOCUMENT_QA)
  );
  const [automations, setAutomations] = useState<AutomationWorkflow[]>(() =>
    storageService.get('automations', INITIAL_AUTOMATIONS)
  );
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>(() =>
    storageService.get('activity_logs', INITIAL_ACTIVITY_LOGS)
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const loadedMessageConvIdsRef = useRef<Set<string>>(new Set());
  const conversationDocsRef = useRef<
    Map<string, { fileIds: string[]; docs: DocumentContextItem[] }>
  >(new Map());
  const inFlightSendRef = useRef(false);
  const defaultAgentRef = useRef<AgentId>(settings.model.defaultAgent);
  const defaultModelRef = useRef<ModelId>(settings.model.defaultModel);

  useEffect(() => {
    defaultAgentRef.current = settings.model.defaultAgent;
    defaultModelRef.current = normalizeModelId(settings.model.defaultModel);
  }, [settings.model.defaultAgent, settings.model.defaultModel]);

  const clearChatError = useCallback(() => setChatError(null), []);

  const refreshConversations = useCallback(async () => {
    if (!userId || !session || !isSupabaseConfigured) {
      setConversations([]);
      setIsLoadingConversations(false);
      return;
    }

    setIsLoadingConversations(true);
    setChatError(null);
    try {
      const rows = await fetchUserConversations(
        userId,
        defaultAgentRef.current,
        defaultModelRef.current
      );
      setConversations((prev) => {
        const existingMap = new Map(prev.map((c) => [c.id, c]));
        return rows.map((row) => {
          const existing = existingMap.get(row.id);
          if (!existing) return row;
          return {
            ...row,
            agentId: existing.agentId,
            modelId: existing.modelId,
            pinned: existing.pinned,
            messages: existing.messages,
          };
        });
      });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to load conversations from Supabase.');
    } finally {
      setIsLoadingConversations(false);
    }
  }, [userId, session]);

  // Clear mock local conversations key once and load real conversations per authenticated user
  useEffect(() => {
    storageService.remove('conversations');

    if (!userId || !session || !isSupabaseConfigured) {
      setConversations([]);
      setActiveConversationId(null);
      setChatError(null);
      loadedMessageConvIdsRef.current.clear();
      conversationDocsRef.current.clear();
      setIsLoadingConversations(false);
      return;
    }

    loadedMessageConvIdsRef.current.clear();
    conversationDocsRef.current.clear();
    void refreshConversations();
  }, [userId, session, refreshConversations]);

  // Lazily load real messages from Supabase when selecting an existing UUID conversation
  useEffect(() => {
    if (!userId || !session || !isSupabaseConfigured) return;
    if (!activeConversationId || !isValidUuid(activeConversationId)) return;
    if (loadedMessageConvIdsRef.current.has(activeConversationId)) return;

    let cancelled = false;
    const convId = activeConversationId;
    const target = conversations.find((c) => c.id === convId);
    const agentId = target?.agentId ?? defaultAgentRef.current;
    const modelId = target?.modelId ?? defaultModelRef.current;

    setIsLoadingMessages(true);
    setChatError(null);

    fetchConversationMessages(convId, userId, agentId, modelId)
      .then((dbMessages) => {
        if (cancelled) return;
        loadedMessageConvIdsRef.current.add(convId);
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== convId) return c;
            // Deduplicate by ID and preserve any active in-flight streaming placeholder
            const streamingPlaceholders = c.messages.filter((m) => m.isStreaming);
            const seen = new Set(dbMessages.map((m) => m.id));
            const merged = [
              ...dbMessages,
              ...streamingPlaceholders.filter((m) => !seen.has(m.id)),
            ];
            return { ...c, messages: merged };
          })
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setChatError(err instanceof Error ? err.message : 'Unable to load conversation messages.');
      })
      .finally(() => {
        if (!cancelled) setIsLoadingMessages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeConversationId, userId, session]);

  const [agentActivity, setAgentActivity] = useState<AgentActivityState>({
    activeAgentId: 'general',
    currentTask: 'Ready for multi-agent orchestration',
    status: 'idle',
    progress: 0,
    steps: [
      {
        id: 'idle-1',
        label: 'Multi-agent router ready',
        detail: '5 specialized agents connected to FastAPI + Gemini',
        status: 'completed',
        tool: 'FastAPI Backend',
      },
      {
        id: 'idle-2',
        label: 'Chat history persistence ready',
        detail: 'Conversations & messages synced with Supabase',
        status: 'completed',
        tool: 'Supabase DB',
      },
    ],
    toolsUsed: ['FastAPI Backend', 'Gemini AI', 'Supabase DB'],
    completedActions: ['Connected to live FastAPI + Gemini backend'],
  });

  // Persist workspace settings/demo sections locally (conversations live in Supabase)
  useEffect(() => {
    storageService.set('settings', settings);
    const root = document.documentElement;
    root.classList.remove('light', 'midnight');
    if (settings.appearance.theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else if (settings.appearance.theme === 'midnight') {
      root.classList.add('dark', 'midnight');
    } else {
      root.classList.add('dark');
    }
    root.setAttribute('data-reduced-motion', String(settings.appearance.reducedMotion));
  }, [settings]);

  useEffect(() => {
    storageService.set('sidebar_collapsed', sidebarCollapsed);
  }, [sidebarCollapsed]);

  useEffect(() => {
    storageService.set('activity_open', activityPanelOpen);
  }, [activityPanelOpen]);

  useEffect(() => {
    storageService.set('research_reports', researchReports);
  }, [researchReports]);

  useEffect(() => {
    storageService.set('documents', documents);
  }, [documents]);

  useEffect(() => {
    storageService.set('document_qas', documentQAs);
  }, [documentQAs]);

  useEffect(() => {
    storageService.set('automations', automations);
  }, [automations]);

  useEffect(() => {
    storageService.set('activity_logs', activityLogs);
  }, [activityLogs]);

  const addActivityLog = useCallback(
    (entry: Omit<ActivityLogItem, 'id' | 'timestamp' | 'relativeTime'>) => {
      const next: ActivityLogItem = {
        ...entry,
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: formatFullTimestamp(),
        relativeTime: 'Just now',
      };
      setActivityLogs((prev) => [next, ...prev.slice(0, 49)]);
    },
    []
  );

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
    setConversations((prev) =>
      prev.map((c) => ({
        ...c,
        messages: c.messages.map((m) =>
          m.isStreaming
            ? {
                ...m,
                isStreaming: false,
                content: m.content ? `${m.content}\n\n*— Generation stopped.*` : '*Generation stopped before output started.*',
              }
            : m
        ),
      }))
    );
    setAgentActivity((prev) => ({
      ...prev,
      status: 'stopped',
      steps: prev.steps.map((s) => (s.status === 'running' ? { ...s, status: 'pending' } : s)),
      completedActions: [...prev.completedActions, 'Stopped active generation stream'],
    }));
  }, []);

  const executeStream = useCallback(
    async (
      convId: string,
      prompt: string,
      agentId: AgentId,
      modelId: ModelId,
      assistantMsgId: string,
      history: HistoryMessageItem[],
      fileIds?: string[],
      documentContext?: DocumentContextItem[]
    ) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsGenerating(true);

      const docCount = Math.max(documentContext?.length ?? 0, fileIds?.length ?? 0);
      setAgentActivity({
        activeAgentId: agentId,
        currentTask: prompt.length > 64 ? `${prompt.slice(0, 64)}…` : prompt,
        status: 'executing',
        progress: 10,
        steps: [
          {
            id: 'boot-1',
            label: 'Dispatching request',
            detail:
              docCount > 0
                ? `Routing to ${agentId} agent (${modelId}) with ${docCount} file(s)`
                : `Routing to ${agentId} agent (${modelId})`,
            status: 'running',
            tool: docCount > 0 ? 'Document Analyzer' : 'Context Router',
          },
        ],
        toolsUsed: docCount > 0 ? ['Context Router', 'Document Analyzer'] : ['Context Router'],
        completedActions: [],
        startedAt: formatClockTime(),
      });

      try {
        await streamChatCompletion({
          conversationId: convId,
          agentId,
          modelId,
          prompt,
          history,
          fileIds,
          documentContext,
          signal: controller.signal,
          onStepUpdate: (steps, progress, tools) => {
            setAgentActivity((prev) => ({
              ...prev,
              status: 'executing',
              progress,
              steps,
              toolsUsed: tools,
            }));
          },
          onToken: (partial) => {
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId ? { ...m, content: partial, isStreaming: true } : m
                      ),
                    }
                  : c
              )
            );
          },
          onComplete: (meta) => {
            const nowIso = new Date().toISOString();
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      group: deriveConversationGroup(nowIso),
                      updatedAt: nowIso,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId
                          ? {
                              ...m,
                              content: meta.content,
                              isStreaming: false,
                              modelId: (meta.model as ModelId | undefined) ?? m.modelId,
                              tokens: meta.tokens,
                              durationMs: meta.durationMs,
                              sources: meta.sources,
                              webSearchUsed: meta.webSearchUsed,
                              webSearchWarning: meta.webSearchWarning,
                            }
                          : m
                      ),
                    }
                  : c
              )
            );
            setAgentActivity((prev) => ({
              ...prev,
              status: 'completed',
              progress: 100,
              steps: meta.steps,
              toolsUsed: meta.tools,
              completedActions: meta.actions,
            }));
            setIsGenerating(false);
            abortControllerRef.current = null;

            // Persist completed assistant message to Supabase and replace placeholder ID with real UUID
            if (userId && isValidUuid(convId) && meta.content.trim()) {
              void saveMessageRecord({
                conversationId: convId,
                userId,
                role: 'assistant',
                content: meta.content,
                agentId,
                modelId,
              })
                .then((savedAssistantMsg) => {
                  setConversations((prev) =>
                    prev.map((c) => {
                      if (c.id !== convId) return c;
                      // Guard against duplicates if already replaced
                      const alreadyHasSavedId = c.messages.some(
                        (m) => m.id === savedAssistantMsg.id
                      );
                      if (alreadyHasSavedId) {
                        return {
                          ...c,
                          messages: c.messages.filter((m) => m.id !== assistantMsgId),
                        };
                      }
                      return {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId
                            ? {
                                ...m,
                                id: savedAssistantMsg.id,
                                timestamp: savedAssistantMsg.timestamp,
                              }
                            : m
                        ),
                      };
                    })
                  );
                  return touchConversationUpdatedAt(convId, userId);
                })
                .catch((err) => {
                  setChatError(
                    err instanceof Error
                      ? `Reply received, but failed to save to Supabase: ${err.message}`
                      : 'Reply received, but failed to save to Supabase.'
                  );
                });
            }

            addActivityLog({
              category: 'conversation',
              title: prompt.slice(0, 56),
              description: `Completed Gemini turn with ${agentId} agent.`,
              agentId,
              status: 'completed',
              meta: `${meta.tokens} tokens · ${(meta.durationMs / 1000).toFixed(1)}s`,
              targetPath: `/chat/${convId}`,
            });
          },
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setIsGenerating(false);
          abortControllerRef.current = null;
          return;
        }
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to complete generation. Please retry or check backend status.';
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          isStreaming: false,
                          isError: true,
                          content: message,
                        }
                      : m
                  ),
                }
              : c
          )
        );
        setAgentActivity((prev) => ({
          ...prev,
          status: 'stopped',
          steps: prev.steps.map((s) =>
            s.status === 'running' ? { ...s, status: 'error', detail: message } : s
          ),
        }));
        setIsGenerating(false);
        abortControllerRef.current = null;
      }
    },
    [addActivityLog, userId]
  );

  const sendMessage = useCallback(
    async (content: string, attachments?: Attachment[], targetAgent?: AgentId): Promise<string> => {
      const trimmed = content.trim();
      if (!trimmed && (!attachments || attachments.length === 0)) return activeConversationId ?? '';

      if (inFlightSendRef.current || isGenerating) {
        return activeConversationId ?? '';
      }

      if (!userId || !session || !isSupabaseConfigured) {
        setChatError('Please sign in with Supabase to send and save messages.');
        return activeConversationId ?? '';
      }

      inFlightSendRef.current = true;
      setChatError(null);

      try {
        const chosenAgent = targetAgent ?? activeAgentId;
        const chosenModel = normalizeModelId(activeModelId);
        const readyAttachments = (attachments ?? []).filter(
          (a) => a.status === 'ready' && typeof a.extractedText === 'string' && a.extractedText.trim().length > 0
        );
        if (!trimmed && readyAttachments.length === 0) {
          setChatError('No processed file content is ready to send. Please wait for upload or remove failed files.');
          return activeConversationId ?? '';
        }
        const userText =
          trimmed ||
          `Please summarize and analyze the attached file(s): ${readyAttachments.map((a) => a.name).join(', ')}.`;

        let convId = activeConversationId;
        let existingConv = convId ? conversations.find((c) => c.id === convId) : undefined;

        // Snapshot prior chronological history strictly from THIS conversation ONLY
        const priorHistory: HistoryMessageItem[] = existingConv
          ? buildConversationHistory(existingConv.messages)
          : [];

        // Create a real UUID conversation row in Supabase if starting a new chat
        if (!convId || !isValidUuid(convId) || !existingConv) {
          const derivedTitle = trimmed
            ? trimmed.length > 44
              ? `${trimmed.slice(0, 44)}…`
              : trimmed
            : readyAttachments[0]?.name
              ? `File: ${readyAttachments[0].name.slice(0, 38)}`
              : 'New Document Review';
          const createdConv = await createConversationRecord(
            userId,
            derivedTitle,
            chosenAgent,
            chosenModel
          );
          convId = createdConv.id;
          existingConv = createdConv;
          loadedMessageConvIdsRef.current.add(convId);
          setConversations((prev) => [
            createdConv,
            ...prev.filter((c) => c.id !== createdConv.id),
          ]);
          setActiveConversationId(convId);
        }

        // Scope document context strictly to this conversation and current turn.
        // If new file(s) are explicitly attached on this turn, prioritize them as the active
        // document context so older unrelated files in the chat cannot hijack the summary.
        const prevDocEntry = conversationDocsRef.current.get(convId) ?? {
          fileIds: [],
          docs: [],
        };
        const newDocs: DocumentContextItem[] = readyAttachments
          .map((a) => ({
            filename: a.name,
            file_type: (a.fileType || a.type || 'TXT').toUpperCase(),
            content: (a.extractedText ?? '').trim().slice(0, 32000),
          }))
          .filter((d) => d.content.length > 0);
        const newFileIds: string[] = readyAttachments
          .map((a) => a.fileId)
          .filter((fid): fid is string => Boolean(fid));

        const mergedDocs: DocumentContextItem[] =
          newDocs.length > 0 ? newDocs.slice(0, 5) : prevDocEntry.docs;
        const mergedFileIds: string[] =
          newDocs.length > 0 ? newFileIds.slice(0, 5) : prevDocEntry.fileIds;

        if (newDocs.length > 0) {
          conversationDocsRef.current.set(convId, {
            fileIds: mergedFileIds,
            docs: mergedDocs,
          });
        }

        // Persist user message to Supabase FIRST to get its real UUID
        const savedUserMsg = await saveMessageRecord({
          conversationId: convId,
          userId,
          role: 'user',
          content: userText,
          agentId: chosenAgent,
        });
        const userMsgWithAttachments: ChatMessage = {
          ...savedUserMsg,
          attachments: readyAttachments.length > 0 ? readyAttachments : undefined,
        };

        const assistantMsgId = `pending-assistant-${Date.now()}`;
        const placeholderMsg: ChatMessage = {
          id: assistantMsgId,
          role: 'assistant',
          content: '',
          timestamp: formatClockTime(),
          agentId: chosenAgent,
          modelId: chosenModel,
          isStreaming: true,
        };

        const targetConvId = convId;
        const nowIso = new Date().toISOString();
        setConversations((prev) => {
          const updated = prev.map((c) => {
            if (c.id !== targetConvId) return c;
            const seenIds = new Set(c.messages.map((m) => m.id));
            const nextMessages = seenIds.has(userMsgWithAttachments.id)
              ? [...c.messages, placeholderMsg]
              : [...c.messages, userMsgWithAttachments, placeholderMsg];
            return {
              ...c,
              agentId: chosenAgent,
              modelId: chosenModel,
              group: deriveConversationGroup(nowIso),
              updatedAt: nowIso,
              messages: nextMessages,
            };
          });
          // Move active conversation to top for immediate recency feedback
          const active = updated.find((c) => c.id === targetConvId);
          if (!active) return updated;
          return [active, ...updated.filter((c) => c.id !== targetConvId)];
        });

        void touchConversationUpdatedAt(targetConvId, userId).catch(() => {
          // Non-fatal timestamp touch error
        });

        if (targetAgent) {
          setActiveAgentId(targetAgent);
        }

        void executeStream(
          targetConvId,
          userText,
          chosenAgent,
          chosenModel,
          assistantMsgId,
          priorHistory,
          mergedFileIds,
          mergedDocs
        );
        return targetConvId;
      } catch (err) {
        setChatError(
          err instanceof Error
            ? err.message
            : 'Unable to save message to Supabase. Please check your connection and try again.'
        );
        return activeConversationId ?? '';
      } finally {
        inFlightSendRef.current = false;
      }
    },
    [activeAgentId, activeConversationId, activeModelId, conversations, executeStream, isGenerating, session, userId]
  );

  const regenerateLastResponse = useCallback(
    async (conversationId: string) => {
      const conv = conversations.find((c) => c.id === conversationId);
      if (!conv || isGenerating) return;
      const lastUserIdx = [...conv.messages]
        .map((m, idx) => ({ m, idx }))
        .reverse()
        .find((entry) => entry.m.role === 'user')?.idx;
      if (lastUserIdx === undefined) return;
      const lastUser = conv.messages[lastUserIdx];

      // History strictly before the retried user message
      const priorHistory = buildConversationHistory(conv.messages.slice(0, lastUserIdx));
      const chosenModel = normalizeModelId(activeModelId);
      const chosenAgent = activeAgentId;

      const assistantMsgId = `pending-assistant-${Date.now()}`;
      const newPlaceholder: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: formatClockTime(),
        agentId: chosenAgent,
        modelId: chosenModel,
        isStreaming: true,
      };

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conversationId) return c;
          const msgs = [...c.messages];
          if (msgs.length > 0 && msgs[msgs.length - 1].role === 'assistant') {
            msgs.pop();
          }
          return { ...c, messages: [...msgs, newPlaceholder] };
        })
      );

      const docEntry = conversationDocsRef.current.get(conversationId);
      await executeStream(
        conversationId,
        lastUser.content,
        chosenAgent,
        chosenModel,
        assistantMsgId,
        priorHistory,
        docEntry?.fileIds,
        docEntry?.docs
      );
    },
    [activeAgentId, activeModelId, conversations, executeStream, isGenerating]
  );

  const setMessageFeedback = useCallback(
    (conversationId: string, messageId: string, feedback: FeedbackType) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === messageId
                    ? { ...m, feedback: m.feedback === feedback ? null : feedback }
                    : m
                ),
              }
            : c
        )
      );
    },
    []
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      const previous = conversations;
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        setActiveConversationId(null);
      }
      loadedMessageConvIdsRef.current.delete(id);
      conversationDocsRef.current.delete(id);

      if (userId && isValidUuid(id)) {
        try {
          await deleteConversationRecord(id, userId);
        } catch (err) {
          setConversations(previous);
          setChatError(
            err instanceof Error ? err.message : 'Failed to delete conversation from Supabase.'
          );
        }
      }
    },
    [activeConversationId, conversations, userId]
  );

  const renameConversation = useCallback(
    async (id: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const previous = conversations;
      const nowIso = new Date().toISOString();
      setConversations((prev) =>
        prev.map((c) =>
          c.id === id ? { ...c, title: trimmed, updatedAt: nowIso } : c
        )
      );

      if (userId && isValidUuid(id)) {
        try {
          await renameConversationRecord(id, userId, trimmed);
        } catch (err) {
          setConversations(previous);
          setChatError(
            err instanceof Error ? err.message : 'Failed to rename conversation in Supabase.'
          );
        }
      }
    },
    [conversations, userId]
  );

  const updateConversationAgent = useCallback((id: string, agentId: AgentId) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, agentId } : c))
    );
    setActiveAgentId(agentId);
  }, []);

  const togglePinConversation = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))
    );
  }, []);

  const createNewChat = useCallback(
    (agentId?: AgentId) => {
      if (isGenerating) stopGeneration();
      setActiveConversationId(null);
      if (agentId) setActiveAgentId(agentId);
      setMobileSidebarOpen(false);
    },
    [isGenerating, stopGeneration]
  );

  const addResearchReport = useCallback(
    (report: ResearchReport) => {
      setResearchReports((prev) => [report, ...prev]);
      addActivityLog({
        category: 'research',
        title: report.topic,
        description: `Completed ${report.depth.toLowerCase()} mock research brief with ${report.sources.length} sources.`,
        agentId: 'research',
        status: 'completed',
        meta: `${report.depth} · ${report.duration}`,
        targetPath: '/research',
      });
    },
    [addActivityLog]
  );

  const deleteResearchReport = useCallback((id: string) => {
    setResearchReports((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const addDocument = useCallback(
    (doc: DocumentItem) => {
      setDocuments((prev) => [doc, ...prev]);
      addActivityLog({
        category: 'document',
        title: `Uploaded ${doc.name}`,
        description: `Queued ${doc.format} (${doc.sizeLabel}) for simulated semantic indexing.`,
        agentId: 'document',
        status: doc.status === 'processed' ? 'completed' : 'running',
        meta: `${doc.pages} pages`,
        targetPath: '/documents',
      });
    },
    [addActivityLog]
  );

  const updateDocument = useCallback((id: string, patch: Partial<DocumentItem>) => {
    setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }, []);

  const updateDocumentStatus = useCallback((id: string, status: DocumentItem['status']) => {
    setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, status } : d)));
  }, []);

  const deleteDocument = useCallback((id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const addDocumentQA = useCallback((qa: DocumentQA) => {
    setDocumentQAs((prev) => [...prev, qa]);
  }, []);

  const addAutomation = useCallback(
    (wf: AutomationWorkflow) => {
      setAutomations((prev) => [wf, ...prev]);
      addActivityLog({
        category: 'automation',
        title: `Created workflow: ${wf.name}`,
        description: wf.description,
        agentId: 'automation',
        status: wf.status === 'active' ? 'completed' : 'paused',
        meta: `${wf.nodes.length} nodes`,
        targetPath: '/automations',
      });
    },
    [addActivityLog]
  );

  const updateAutomationStatus = useCallback((id: string, status: AutomationStatus) => {
    setAutomations((prev) => prev.map((w) => (w.id === id ? { ...w, status } : w)));
  }, []);

  const updateAutomation = useCallback((wf: AutomationWorkflow) => {
    setAutomations((prev) => prev.map((w) => (w.id === wf.id ? wf : w)));
  }, []);

  const deleteAutomation = useCallback((id: string) => {
    setAutomations((prev) => prev.filter((w) => w.id !== id));
  }, []);

  const recordAutomationRun = useCallback(
    (id: string, summary: string, duration: string) => {
      const target = automations.find((w) => w.id === id);
      setAutomations((prev) =>
        prev.map((w) =>
          w.id === id
            ? {
                ...w,
                lastRun: 'Just now',
                runCount: w.runCount + 1,
                history: [
                  {
                    id: `h-${Date.now()}`,
                    timestamp: `Today, ${formatClockTime()}`,
                    duration,
                    status: 'success',
                    summary,
                  },
                  ...w.history,
                ],
              }
            : w
        )
      );
      if (target) {
        addActivityLog({
          category: 'automation',
          title: `Executed ${target.name}`,
          description: summary,
          agentId: 'automation',
          status: 'completed',
          meta: `${target.nodes.length} nodes · ${duration}`,
          targetPath: '/automations',
        });
      }
    },
    [addActivityLog, automations]
  );

  const updateSettings = useCallback((updater: (prev: UserSettings) => UserSettings) => {
    setSettings((prev) => updater(prev));
  }, []);

  const resetDemoData = useCallback(() => {
    storageService.clearAll();
    setActiveConversationId(null);
    setResearchReports([]);
    setDocuments(INITIAL_DOCUMENTS);
    setDocumentQAs(INITIAL_DOCUMENT_QA);
    setAutomations(INITIAL_AUTOMATIONS);
    setActivityLogs(INITIAL_ACTIVITY_LOGS);
    setSettings(DEFAULT_SETTINGS);
    void refreshConversations();
  }, [refreshConversations]);

  return (
    <AppContext.Provider
      value={{
        conversations,
        isLoadingConversations,
        isLoadingMessages,
        chatError,
        clearChatError,
        refreshConversations,
        activeConversationId,
        setActiveConversationId,
        activeAgentId,
        setActiveAgentId,
        activeModelId,
        setActiveModelId,
        isGenerating,
        sendMessage,
        stopGeneration,
        regenerateLastResponse,
        setMessageFeedback,
        deleteConversation,
        renameConversation,
        updateConversationAgent,
        togglePinConversation,
        createNewChat,
        sidebarCollapsed,
        setSidebarCollapsed,
        mobileSidebarOpen,
        setMobileSidebarOpen,
        activityPanelOpen,
        setActivityPanelOpen,
        agentActivity,
        researchReports,
        addResearchReport,
        deleteResearchReport,
        documents,
        addDocument,
        updateDocument,
        updateDocumentStatus,
        deleteDocument,
        documentQAs,
        addDocumentQA,
        automations,
        addAutomation,
        updateAutomationStatus,
        updateAutomation,
        deleteAutomation,
        recordAutomationRun,
        activityLogs,
        addActivityLog,
        settings,
        updateSettings,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
