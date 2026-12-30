import { ArrowUpRight, Code2, FileSearch, Globe, Zap } from 'lucide-react';
import { OrbitalEmblem } from './OrbitalEmblem';
import type { AgentId } from '@/types';

interface SuggestionCard {
  id: string;
  title: string;
  description: string;
  prompt: string;
  agentId: AgentId;
  icon: React.ComponentType<{ className?: string }>;
}

const SUGGESTIONS: SuggestionCard[] = [
  {
    id: 'research',
    title: 'Research Agent',
    description: 'Structured research briefs, comparisons, and summaries.',
    prompt: 'Create a structured brief comparing SQL and NoSQL databases for a SaaS chatbot platform.',
    agentId: 'research',
    icon: Globe,
  },
  {
    id: 'coding',
    title: 'Coding Agent',
    description: 'Programming, debugging, architecture, and explanations.',
    prompt: 'Write a typed React custom hook for AbortController-safe API calls and explain how it works.',
    agentId: 'developer',
    icon: Code2,
  },
  {
    id: 'writing',
    title: 'Writing Agent',
    description: 'Draft crisp emails, documents, reports, and content.',
    prompt: 'Draft a clear, concise beta launch email introducing our new AI workspace.',
    agentId: 'document',
    icon: FileSearch,
  },
  {
    id: 'data',
    title: 'Data Analysis',
    description: 'Analyze CSV, JSON, tables, and metrics you paste.',
    prompt: 'Analyze this monthly revenue series: Jan 1200, Feb 1450, Mar 1380, Apr 1720, May 1910.',
    agentId: 'automation',
    icon: Zap,
  },
];

interface WelcomeScreenProps {
  userName: string;
  onSelectSuggestion: (prompt: string, agentId: AgentId) => void;
}

export function WelcomeScreen({ userName, onSelectSuggestion }: WelcomeScreenProps) {
  const firstName = userName.split(' ')[0] || 'there';

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-5 py-6 text-center animate-fade-in-up">
      <OrbitalEmblem size="lg" />

      <p className="mt-5 text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-500">
        Welcome back, {firstName}
      </p>

      <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.03em] text-[#F4F3EE] sm:text-[40px] sm:leading-[1.1]">
        Your Intelligence.{' '}
        <span className="text-zinc-400 font-normal">Beyond Limits.</span>
      </h1>

      <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-zinc-400">
        Think, research, create, and automate inside one calm, focused workspace.
      </p>

      {/* Four understated editorial suggestion cards */}
      <div className="mt-8 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-left">
        {SUGGESTIONS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSuggestion(item.prompt, item.agentId)}
              className="group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#111114] p-4 transition-all duration-150 hover:border-white/[0.18] hover:bg-[#16161a] cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between">
                  <Icon className="h-4 w-4 text-zinc-400 transition-colors group-hover:text-[#EBB43B]" />
                  <ArrowUpRight className="h-3.5 w-3.5 text-zinc-600 transition-colors group-hover:text-zinc-300" />
                </div>
                <h2 className="mt-3.5 font-display text-[13px] font-medium text-[#F4F3EE]">
                  {item.title}
                </h2>
                <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-500 group-hover:text-zinc-400 transition-colors">
                  {item.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
