import { ArrowRight, Bot, Code2, FileText, Globe, Workflow } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/components/ui/cn';
import type { Agent, AgentId } from '@/types';

const ICONS: Record<AgentId, React.ComponentType<{ className?: string }>> = {
  general: Bot,
  research: Globe,
  developer: Code2,
  document: FileText,
  automation: Workflow,
};

interface AgentCardProps {
  agent: Agent;
  selected?: boolean;
  onSelect: () => void;
  onOpen: () => void;
}

export function AgentCard({ agent, selected, onSelect, onOpen }: AgentCardProps) {
  const Icon = ICONS[agent.id];

  return (
    <article
      onClick={onSelect}
      className={cn(
        'group flex flex-col justify-between rounded-xl border bg-[#101016]/90 p-5 transition-all duration-200 cursor-pointer',
        selected
          ? 'border-white/[0.24] bg-[#14141f] shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_10px_28px_rgba(0,0,0,0.4)]'
          : 'border-white/[0.08] hover:border-white/[0.16] hover:bg-[#13131b]'
      )}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] transition-transform duration-200 group-hover:scale-105"
            style={{ backgroundColor: agent.accentBg, color: agent.accent }}
          >
            <Icon className="h-5 w-5" />
          </div>
          <Badge variant={agent.status === 'online' ? 'emerald' : 'amber'} dot>
            {agent.status === 'online' ? 'Online' : 'Standby'}
          </Badge>
        </div>

        <h3 className="mt-4 font-display text-[15px] font-semibold text-zinc-100">{agent.name}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{agent.description}</p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {agent.capabilities.slice(0, 3).map((cap) => (
            <span
              key={cap}
              className="rounded-md border border-white/[0.06] bg-white/[0.03] px-2 py-0.5 text-[10.5px] text-zinc-400"
            >
              {cap}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-white/[0.06] space-y-3">
        <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
          <span>Mode: {agent.avgLatency}</span>
          <span>Gemini Ready</span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
          className={cn(
            'flex w-full items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition-all cursor-pointer',
            selected
              ? 'border-[#F4F3EE] bg-[#F4F3EE] text-[#0A0A0B] hover:bg-white'
              : 'border-white/[0.1] bg-white/[0.03] text-zinc-200 hover:border-white/[0.22] hover:bg-white/[0.07] hover:text-[#F4F3EE]'
          )}
        >
          <span>Open Agent</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
    </article>
  );
}
