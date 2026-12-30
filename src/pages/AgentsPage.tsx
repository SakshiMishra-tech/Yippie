import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, Cpu, Sparkles, Wrench } from 'lucide-react';
import { TopBar } from '@/components/layout/TopBar';
import { AgentCard } from '@/components/agents/AgentCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { AGENTS, MODELS } from '@/data/mockData';
import { useApp } from '@/context/AppContext';
import type { Agent, AgentId } from '@/types';

export function AgentsPage() {
  const navigate = useNavigate();
  const { createNewChat, setActiveModelId, sendMessage } = useApp();
  const [selectedId, setSelectedId] = useState<AgentId>('general');

  const selected: Agent = AGENTS.find((a) => a.id === selectedId) ?? AGENTS[0];
  const defaultModel = MODELS.find((m) => m.id === selected.defaultModel) ?? MODELS[0];

  const handleOpenAgent = (agent: Agent, prompt?: string) => {
    createNewChat(agent.id);
    setActiveModelId(agent.defaultModel);
    if (prompt) {
      void sendMessage(prompt, undefined, agent.id).then((convId) => {
        navigate(`/chat/${convId}`);
      });
    } else {
      navigate('/');
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <TopBar
        title="AI Agents"
        subtitle="Real specialized Gemini agents with distinct system instructions"
        rightSlot={
          <Badge variant="emerald" dot>
            {AGENTS.length} Agents Ready
          </Badge>
        }
      />

      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-6xl space-y-7 animate-fade-in-up">
          {/* Header block */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-50">
                Choose your specialized AI agent
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Each agent runs with scoped capabilities, tailored reasoning defaults, and observable tool execution.
              </p>
            </div>
            <Button variant="primary" size="md" onClick={() => handleOpenAgent(selected)}>
              <Sparkles className="h-4 w-4" />
              Launch {selected.shortName}
            </Button>
          </div>

          {/* 5-agent grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {AGENTS.map((agent) => (
              <AgentCard
                key={agent.id}
                agent={agent}
                selected={agent.id === selectedId}
                onSelect={() => setSelectedId(agent.id)}
                onOpen={() => handleOpenAgent(agent)}
              />
            ))}
          </div>

          {/* Inspector panel for selected agent */}
          <section className="grid grid-cols-1 gap-4 rounded-xl border border-white/[0.08] bg-[#0f0f15]/90 p-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className="inline-flex h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: selected.accent }}
                />
                <h3 className="font-display text-lg font-semibold text-zinc-100">
                  {selected.name}
                </h3>
                <Badge variant="violet">Default: {defaultModel.name}</Badge>
              </div>
              <p className="text-sm leading-relaxed text-zinc-400">{selected.longDescription}</p>

              <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <Cpu className="h-3.5 w-3.5 text-[#EBB43B]" />
                    Core Capabilities
                  </p>
                  <ul className="space-y-1.5">
                    {selected.capabilities.map((cap) => (
                      <li key={cap} className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400/90 shrink-0" />
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <Wrench className="h-3.5 w-3.5 text-[#EBB43B]" />
                    Execution Stack
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.tools.map((tool) => (
                      <span
                        key={tool}
                        className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] text-zinc-300"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 lg:border-l lg:border-white/[0.07] lg:pl-6 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Quick-Start Prompts
              </p>
              <div className="space-y-2">
                {selected.starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleOpenAgent(selected, prompt)}
                    className="group flex w-full items-start justify-between gap-3 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-left text-xs text-zinc-300 transition-colors hover:border-white/[0.18] hover:bg-white/[0.06] hover:text-zinc-100 cursor-pointer"
                  >
                    <span className="leading-relaxed">{prompt}</span>
                    <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-600 group-hover:text-zinc-200" />
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
