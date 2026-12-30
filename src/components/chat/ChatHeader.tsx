import { useState } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  Code2,
  FileText,
  Globe,
  Pencil,
  Trash2,
  Workflow,
  X,
} from 'lucide-react';
import { AGENTS } from '@/data/mockData';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/hooks/useToast';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/components/ui/cn';
import type { AgentId, Conversation } from '@/types';

const AGENT_ICON: Record<AgentId, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  general: Bot,
  research: Globe,
  developer: Code2,
  document: FileText,
  automation: Workflow,
};

interface ChatHeaderProps {
  conversation: Conversation;
  onDelete: () => void;
}

export function ChatHeader({ conversation, onDelete }: ChatHeaderProps) {
  const { updateConversationAgent, renameConversation } = useApp();
  const { pushToast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(conversation.title);

  const currentAgent = AGENTS.find((a) => a.id === conversation.agentId) ?? AGENTS[0];
  const Icon = AGENT_ICON[currentAgent.id];

  const handleRenameSubmit = () => {
    if (draftTitle.trim() && draftTitle.trim() !== conversation.title) {
      void renameConversation(conversation.id, draftTitle.trim());
    }
    setEditing(false);
  };

  return (
    <div className="flex items-center justify-between gap-2 sm:gap-3 border-b border-white/[0.06] bg-[#09090B]/60 px-3 sm:px-5 py-2.5 backdrop-blur-sm">
      <div className="min-w-0 flex items-center gap-2.5 flex-1">
        {/* Agent Switcher */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            title={`Active agent: ${currentAgent.name} — ${currentAgent.description}`}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.09] bg-[#121218] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-white/[0.18] transition-colors cursor-pointer"
          >
            <span
              className="flex h-4 w-4 items-center justify-center rounded"
              style={{ color: currentAgent.accent }}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <span className="hidden sm:inline">{currentAgent.name}</span>
            <ChevronDown className="h-3 w-3 text-zinc-500" />
          </button>

          {menuOpen && (
            <div
              className="absolute left-0 top-full z-30 mt-1.5 w-64 rounded-xl border border-white/[0.1] bg-[#12121a] p-1.5 shadow-2xl"
              onMouseLeave={() => setMenuOpen(false)}
            >
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Switch Conversation Agent
              </p>
              {AGENTS.map((agent) => {
                const AIcon = AGENT_ICON[agent.id];
                const active = agent.id === conversation.agentId;
                return (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => {
                      updateConversationAgent(conversation.id, agent.id);
                      setMenuOpen(false);
                      pushToast({
                        title: `Switched to ${agent.name}`,
                        description: agent.description,
                        tone: 'info',
                      });
                    }}
                    className={cn(
                      'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer',
                      active
                        ? 'bg-white/[0.08] text-[#F4F3EE]'
                        : 'text-zinc-300 hover:bg-white/[0.05]'
                    )}
                  >
                    <AIcon
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      style={{ color: agent.accent }}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium">{agent.name}</p>
                      <p className="line-clamp-1 text-[10.5px] text-zinc-500">
                        {agent.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <span className="text-zinc-700 shrink-0">/</span>

        {/* Inline Renameable Title */}
        {editing ? (
          <div className="flex items-center gap-1.5 flex-1 min-w-0 max-w-md">
            <input
              type="text"
              autoFocus
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRenameSubmit();
                if (e.key === 'Escape') {
                  setDraftTitle(conversation.title);
                  setEditing(false);
                }
              }}
              aria-label="Edit conversation title"
              className="h-7 flex-1 min-w-0 rounded-md border border-white/[0.24] bg-[#0d0d13] px-2 text-xs text-zinc-100 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleRenameSubmit}
              className="flex h-6 w-6 items-center justify-center rounded text-emerald-400 hover:bg-white/[0.06] cursor-pointer"
              aria-label="Save title"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftTitle(conversation.title);
                setEditing(false);
              }}
              className="flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:bg-white/[0.06] cursor-pointer"
              aria-label="Cancel rename"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraftTitle(conversation.title);
              setEditing(true);
            }}
            className="group inline-flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
            title="Click to rename conversation"
          >
            <p className="truncate text-xs font-medium text-zinc-300 group-hover:text-zinc-100">
              {conversation.title}
            </p>
            <Pencil className="h-3 w-3 shrink-0 text-zinc-600 opacity-0 transition-opacity group-hover:opacity-100" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <span className="hidden lg:inline max-w-[200px] truncate text-[10.5px] text-zinc-500">
          {currentAgent.description}
        </span>
        <Badge variant="violet" className="hidden md:inline-flex">
          {currentAgent.shortName}
        </Badge>
        <button
          type="button"
          onClick={onDelete}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.07] text-zinc-500 hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400 transition-colors cursor-pointer"
          title="Delete conversation"
          aria-label="Delete conversation"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
