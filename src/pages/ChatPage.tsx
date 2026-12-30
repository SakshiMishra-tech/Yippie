import { useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { TopBar } from '@/components/layout/TopBar';
import { WelcomeScreen } from '@/components/chat/WelcomeScreen';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { ChatMessage } from '@/components/chat/ChatMessage';
import { ChatInput } from '@/components/chat/ChatInput';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import type { AgentId, Attachment } from '@/types';

export function ChatPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    conversations,
    isLoadingConversations,
    isLoadingMessages,
    chatError,
    clearChatError,
    activeConversationId,
    setActiveConversationId,
    setActiveAgentId,
    sendMessage,
    regenerateLastResponse,
    setMessageFeedback,
    deleteConversation,
    settings,
  } = useApp();

  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Sync URL param -> activeConversationId & keep conversation's agent synced
  useEffect(() => {
    if (conversationId) {
      setActiveConversationId(conversationId);
      const match = conversations.find((c) => c.id === conversationId);
      if (match) {
        setActiveAgentId(match.agentId);
      }
    } else if (activeConversationId) {
      setActiveConversationId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  const activeConversation = conversations.find((c) => c.id === activeConversationId) ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeConversation?.messages.length, activeConversation?.messages[activeConversation.messages.length - 1]?.content]);

  const handleSend = async (content: string, attachments?: Attachment[], targetAgent?: AgentId) => {
    const convId = await sendMessage(content, attachments, targetAgent);
    if (convId && convId !== conversationId) {
      navigate(`/chat/${convId}`, { replace: true });
    }
  };

  const handleDeleteCurrent = () => {
    if (!activeConversation) return;
    void deleteConversation(activeConversation.id);
    navigate('/');
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <TopBar
        title={activeConversation ? 'Conversation' : 'yippie Workspace'}
        subtitle={
          activeConversation
            ? 'Connected to FastAPI + Gemini with Supabase history'
            : 'Orchestrate research, code, documents, and workflows'
        }
      />

      {chatError && (
        <div
          role="alert"
          className="mx-3 mt-2 sm:mx-6 flex items-center justify-between gap-2 rounded-lg border border-red-500/25 bg-red-500/[0.08] px-3 py-2 text-xs text-red-300"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{chatError}</span>
          </div>
          <button
            type="button"
            onClick={clearChatError}
            aria-label="Dismiss error"
            className="rounded p-0.5 text-red-300/80 hover:bg-white/[0.06] hover:text-red-200 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {activeConversation ? (
        <>
          <ChatHeader conversation={activeConversation} onDelete={handleDeleteCurrent} />

          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
              {isLoadingMessages && activeConversation.messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2 text-xs text-zinc-400">
                  <Loader2 className="h-4 w-4 animate-spin text-[#EBB43B]" />
                  <span>Loading conversation messages…</span>
                </div>
              ) : activeConversation.messages.length === 0 ? (
                <p className="py-12 text-center text-xs text-zinc-500">
                  No messages in this conversation yet. Ask something below to begin.
                </p>
              ) : (
                activeConversation.messages.map((msg, idx) => {
                  const isLastAssistant =
                    msg.role === 'assistant' &&
                    idx === activeConversation.messages.length - 1;
                  return (
                    <ChatMessage
                      key={msg.id}
                      message={msg}
                      isLastAssistant={isLastAssistant}
                      onRegenerate={() => void regenerateLastResponse(activeConversation.id)}
                      onFeedback={(fb) => setMessageFeedback(activeConversation.id, msg.id, fb)}
                    />
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>
          </div>
        </>
      ) : conversationId && isLoadingConversations ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-xs text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-[#EBB43B]" />
          <span>Loading conversation…</span>
        </div>
      ) : (
        <div className="flex flex-1 overflow-y-auto">
          <WelcomeScreen
            userName={
              (typeof user?.user_metadata?.full_name === 'string' &&
                user.user_metadata.full_name.trim()) ||
              user?.email?.split('@')[0] ||
              settings.profile.name
            }
            onSelectSuggestion={(prompt, agentId) => void handleSend(prompt, undefined, agentId)}
          />
        </div>
      )}

      <ChatInput onSend={(content, attachments) => void handleSend(content, attachments)} />
    </div>
  );
}
