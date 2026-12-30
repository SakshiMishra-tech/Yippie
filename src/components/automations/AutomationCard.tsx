import { Clock, Pause, Play, Workflow } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/components/ui/cn';
import type { AutomationWorkflow } from '@/types';

interface AutomationCardProps {
  workflow: AutomationWorkflow;
  selected?: boolean;
  onSelect: () => void;
  onToggleStatus: () => void;
}

export function AutomationCard({
  workflow,
  selected,
  onSelect,
  onToggleStatus,
}: AutomationCardProps) {
  const statusVariant =
    workflow.status === 'active'
      ? 'emerald'
      : workflow.status === 'paused'
      ? 'amber'
      : 'violet';

  return (
    <article
      onClick={onSelect}
      className={cn(
        'flex flex-col justify-between rounded-xl border p-4 transition-all cursor-pointer',
        selected
          ? 'border-white/[0.24] bg-[#14141f] shadow-[0_0_0_1px_rgba(255,255,255,0.12)]'
          : 'border-white/[0.08] bg-[#101016]/85 hover:border-white/[0.16] hover:bg-[#13131b]'
      )}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] text-zinc-200">
            <Workflow className="h-4 w-4" />
          </div>
          <Badge variant={statusVariant} dot className="capitalize">
            {workflow.status}
          </Badge>
        </div>

        <h3 className="mt-3 font-display text-sm font-semibold text-zinc-100">{workflow.name}</h3>
        <p className="mt-1 text-xs leading-relaxed text-zinc-400 line-clamp-2">
          {workflow.description}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[11px]">
        <span className="inline-flex items-center gap-1 text-zinc-500">
          <Clock className="h-3 w-3" />
          {workflow.lastRun}
        </span>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleStatus();
          }}
          className="inline-flex items-center gap-1 rounded-md border border-white/[0.09] bg-white/[0.03] px-2 py-1 text-[10.5px] font-medium text-zinc-300 hover:border-white/[0.2] hover:text-[#F4F3EE] cursor-pointer"
          title={workflow.status === 'active' ? 'Pause workflow' : 'Resume workflow'}
        >
          {workflow.status === 'active' ? (
            <>
              <Pause className="h-3 w-3" />
              Pause
            </>
          ) : (
            <>
              <Play className="h-3 w-3" />
              Activate
            </>
          )}
        </button>
      </div>
    </article>
  );
}
