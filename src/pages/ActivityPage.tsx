import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Bot,
  Clock,
  FileText,
  Globe,
  MessageSquare,
  Search,
  Workflow,
  X,
} from 'lucide-react';
import { TopBar } from '@/components/layout/TopBar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { useApp } from '@/context/AppContext';
import { AGENTS } from '@/data/mockData';
import { cn } from '@/components/ui/cn';
import type { ActivityCategory, ActivityLogItem } from '@/types';

const CATEGORY_TABS: { value: 'all' | ActivityCategory; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'conversation', label: 'Chats' },
  { value: 'agent', label: 'Agents' },
  { value: 'automation', label: 'Workflows' },
  { value: 'research', label: 'Research' },
  { value: 'document', label: 'Documents' },
];

const STATUS_FILTERS: { value: 'all' | ActivityLogItem['status']; label: string }[] = [
  { value: 'all', label: 'Any Status' },
  { value: 'completed', label: 'Completed' },
  { value: 'running', label: 'Running' },
  { value: 'paused', label: 'Paused' },
  { value: 'failed', label: 'Failed' },
];

const CATEGORY_ICON: Record<ActivityCategory, React.ComponentType<{ className?: string }>> = {
  conversation: MessageSquare,
  agent: Bot,
  automation: Workflow,
  research: Globe,
  document: FileText,
};

export function ActivityPage() {
  const navigate = useNavigate();
  const { activityLogs } = useApp();

  const [category, setCategory] = useState<'all' | ActivityCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ActivityLogItem['status']>('all');
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<ActivityLogItem | null>(null);

  const stats = useMemo(() => {
    return {
      total: activityLogs.length,
      completed: activityLogs.filter((i) => i.status === 'completed').length,
      running: activityLogs.filter((i) => i.status === 'running').length,
      automations: activityLogs.filter((i) => i.category === 'automation').length,
      research: activityLogs.filter((i) => i.category === 'research').length,
    };
  }, [activityLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activityLogs.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q)
      );
    });
  }, [activityLogs, category, statusFilter, search]);

  const getStatusVariant = (status: ActivityLogItem['status']) =>
    status === 'completed'
      ? 'emerald'
      : status === 'running'
      ? 'violet'
      : status === 'paused'
      ? 'amber'
      : 'red';

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <TopBar
        title="Activity Dashboard"
        subtitle="Audit log of chats, agent runs, workflows, research, and document indexing"
      />

      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-6xl space-y-5 animate-fade-in-up">
          {/* Compact Summary KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: 'Total Events', value: stats.total, accent: 'text-zinc-100' },
              { label: 'Completed', value: stats.completed, accent: 'text-emerald-400' },
              { label: 'Running', value: stats.running, accent: 'text-[#EBB43B]' },
              { label: 'Workflow Runs', value: stats.automations, accent: 'text-amber-300' },
              { label: 'Research Runs', value: stats.research, accent: 'text-blue-300' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-white/[0.07] bg-[#101016]/85 px-4 py-3"
              >
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-zinc-500">
                  {stat.label}
                </p>
                <p className={cn('mt-1 font-mono text-xl font-semibold', stat.accent)}>
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          {/* Filter Bar */}
          <div className="flex flex-col gap-3 rounded-xl border border-white/[0.07] bg-[#0e0e14]/90 p-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setCategory(tab.value)}
                  className={cn(
                    'rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                    category === tab.value
                      ? 'bg-white/[0.09] text-[#F4F3EE]'
                      : 'text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                aria-label="Filter by status"
                className="h-8 rounded-lg border border-white/[0.08] bg-[#101016] px-2.5 text-xs text-zinc-200 focus:border-white/[0.22] focus:outline-none"
              >
                {STATUS_FILTERS.map((sf) => (
                  <option key={sf.value} value={sf.value}>
                    {sf.label}
                  </option>
                ))}
              </select>

              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search events…"
                  aria-label="Search activity"
                  className="h-8 w-full rounded-lg border border-white/[0.08] bg-[#101016] pl-8 pr-7 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-white/[0.22] focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Activity List */}
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-5 w-5" />}
              title="No matching activity"
              description="Try adjusting your category, status filter, or search query."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setCategory('all');
                    setStatusFilter('all');
                    setSearch('');
                  }}
                >
                  Clear Filters
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-[#101016]/85">
              {filtered.map((item) => {
                const Icon = CATEGORY_ICON[item.category];
                const agent = AGENTS.find((a) => a.id === item.agentId);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className="group flex w-full items-start justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.025] cursor-pointer"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-zinc-200">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-zinc-100">
                            {item.title}
                          </p>
                          <Badge variant={getStatusVariant(item.status)} dot className="capitalize">
                            {item.status}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-400">{item.description}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[10.5px] text-zinc-500">
                          <span className="capitalize">{item.category}</span>
                          <span>·</span>
                          <span>{agent?.name ?? 'yippie'}</span>
                          <span>·</span>
                          <span>{item.meta}</span>
                          <span>·</span>
                          <span>{item.timestamp}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 pt-1">
                      <span className="hidden sm:inline text-[11px] text-zinc-500">
                        {item.relativeTime}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-zinc-600 transition-colors group-hover:text-zinc-200" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Activity Detail Modal */}
      <Modal
        open={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem?.title ?? 'Activity Details'}
        description={selectedItem ? `${selectedItem.category.toUpperCase()} · ${selectedItem.timestamp}` : undefined}
      >
        {selectedItem && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={getStatusVariant(selectedItem.status)} dot className="capitalize">
                {selectedItem.status}
              </Badge>
              <Badge variant="violet">
                {AGENTS.find((a) => a.id === selectedItem.agentId)?.name ?? 'yippie'}
              </Badge>
              <Badge variant="default">{selectedItem.meta}</Badge>
            </div>

            <p className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-3.5 text-xs leading-relaxed text-zinc-300">
              {selectedItem.description}
            </p>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                <dt className="text-[10px] uppercase tracking-wider text-zinc-500">Recorded At</dt>
                <dd className="mt-0.5 font-mono text-zinc-200">{selectedItem.timestamp}</dd>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                <dt className="text-[10px] uppercase tracking-wider text-zinc-500">Execution Mode</dt>
                <dd className="mt-0.5 font-mono text-amber-300">Local Demo Log</dd>
              </div>
            </dl>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setSelectedItem(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const target = selectedItem.targetPath;
                  setSelectedItem(null);
                  navigate(target);
                }}
              >
                Open Workspace
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
