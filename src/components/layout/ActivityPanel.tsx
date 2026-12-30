import {
  Activity,
  Bot,
  CheckCircle2,
  Circle,
  Clock,
  Code2,
  FileText,
  Globe,
  Loader2,
  Square,
  Workflow,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { AGENTS } from '@/data/mockData';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/components/ui/cn';
import type { AgentId } from '@/types';

const AGENT_ICONS: Record<AgentId, React.ComponentType<{ className?: string }>> = {
  general: Bot,
  research: Globe,
  developer: Code2,
  document: FileText,
  automation: Workflow,
};

export function ActivityPanel() {
  const { activityPanelOpen, setActivityPanelOpen, agentActivity, stopGeneration, isGenerating } =
    useApp();

  if (!activityPanelOpen) return null;

  const activeAgent = AGENTS.find((a) => a.id === agentActivity.activeAgentId) ?? AGENTS[0];
  const AgentIcon = AGENT_ICONS[activeAgent.id];

  const statusMeta =
    agentActivity.status === 'executing'
      ? { label: 'Executing', variant: 'violet' as const }
      : agentActivity.status === 'completed'
      ? { label: 'Completed', variant: 'emerald' as const }
      : agentActivity.status === 'stopped'
      ? { label: 'Stopped', variant: 'amber' as const }
      : { label: 'Standby', variant: 'default' as const };

  const panelBody = (
    <aside className="flex h-full w-[308px] max-w-[90vw] shrink-0 flex-col border-l border-white/[0.07] bg-[#0d0d0f] shadow-2xl xl:shadow-none">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.06] px-4">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#EBB43B]" />
          <span className="font-display text-xs font-semibold tracking-wide text-zinc-100">
            Agent Monitor
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant={statusMeta.variant} dot>
            {statusMeta.label}
          </Badge>
          <button
            type="button"
            onClick={() => setActivityPanelOpen(false)}
            className="rounded-md p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200 cursor-pointer"
            aria-label="Close monitor panel"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        <section className="rounded-xl border border-white/[0.07] bg-[#121215] p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
            Active Agent
          </p>
          <div className="mt-2.5 flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-zinc-200">
              <AgentIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-zinc-100">{activeAgent.name}</p>
              <p className="truncate text-[11px] text-zinc-500">
                {activeAgent.shortName} · FastAPI + Gemini
              </p>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-white/[0.06]">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-500">Current Task</span>
              {agentActivity.startedAt && (
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                  <Clock className="h-2.5 w-2.5" />
                  {agentActivity.startedAt}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-zinc-200">{agentActivity.currentTask}</p>
          </div>

          <div className="mt-3.5">
            <div className="flex items-center justify-between text-[10.5px] font-mono">
              <span className="text-zinc-500">Progress</span>
              <span className="text-zinc-200">{agentActivity.progress}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-300',
                  agentActivity.status === 'completed'
                    ? 'bg-emerald-400'
                    : agentActivity.status === 'stopped'
                    ? 'bg-amber-400'
                    : 'bg-[#EBB43B]'
                )}
                style={{ width: `${Math.max(agentActivity.status === 'idle' ? 0 : 6, agentActivity.progress)}%` }}
              />
            </div>
          </div>

          {isGenerating && (
            <button
              type="button"
              onClick={stopGeneration}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/25 bg-red-500/10 py-1.5 text-[11px] font-medium text-red-300 hover:bg-red-500/15 cursor-pointer"
            >
              <Square className="h-3 w-3 fill-current" />
              Halt Execution
            </button>
          )}
        </section>

        <section>
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
              Execution Steps
            </p>
            <span className="font-mono text-[10px] text-zinc-500">
              {agentActivity.steps.filter((s) => s.status === 'completed').length}/
              {agentActivity.steps.length}
            </span>
          </div>

          <div className="space-y-2">
            {agentActivity.steps.map((step, idx) => (
              <div
                key={step.id}
                className={cn(
                  'relative rounded-lg border px-3 py-2.5 transition-colors',
                  step.status === 'running'
                    ? 'border-[#EBB43B]/45 bg-white/[0.04]'
                    : step.status === 'completed'
                    ? 'border-white/[0.07] bg-[#121215]'
                    : 'border-white/[0.05] bg-transparent opacity-60'
                )}
              >
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 shrink-0">
                    {step.status === 'completed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    ) : step.status === 'running' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#EBB43B]" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 text-zinc-600" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[11.5px] font-medium text-zinc-200">
                        {idx + 1}. {step.label}
                      </p>
                      {step.duration && (
                        <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                          {step.duration}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[10.5px] leading-snug text-zinc-500">{step.detail}</p>
                    {step.tool && (
                      <span className="mt-1.5 inline-flex items-center gap-1 rounded bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9.5px] text-zinc-400">
                        <Wrench className="h-2.5 w-2.5 text-[#EBB43B]" />
                        {step.tool}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
            Tools Invoked
          </p>
          <div className="flex flex-wrap gap-1.5">
            {agentActivity.toolsUsed.map((tool) => (
              <span
                key={tool}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.07] bg-[#121215] px-2 py-1 font-mono text-[10.5px] text-zinc-300"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#EBB43B]" />
                {tool}
              </span>
            ))}
          </div>
        </section>

        {agentActivity.completedActions.length > 0 && (
          <section>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
              Completed Actions
            </p>
            <ul className="space-y-1.5">
              {agentActivity.completedActions.map((action, i) => (
                <li
                  key={`${action}-${i}`}
                  className="flex items-start gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 text-[11px] text-zinc-300"
                >
                  <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400/90" />
                  <span>{action}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="shrink-0 border-t border-white/[0.06] px-4 py-2.5">
        <p className="font-mono text-[10px] text-zinc-500">
          FastAPI + Gemini · Live agent execution
        </p>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop docked rail */}
      <div className="hidden xl:flex h-full shrink-0">{panelBody}</div>

      {/* Tablet & Mobile slide-over drawer */}
      <div
        className="fixed inset-0 z-40 flex justify-end xl:hidden bg-black/55 backdrop-blur-xs"
        onClick={() => setActivityPanelOpen(false)}
      >
        <div className="h-full" onClick={(e) => e.stopPropagation()}>
          {panelBody}
        </div>
      </div>
    </>
  );
}
