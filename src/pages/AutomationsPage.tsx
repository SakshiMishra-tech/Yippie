import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileSearch,
  Mail,
  Newspaper,
  Plus,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { TopBar } from '@/components/layout/TopBar';
import { AutomationCard } from '@/components/automations/AutomationCard';
import { WorkflowBuilder } from '@/components/automations/WorkflowBuilder';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/hooks/useToast';
import {
  buildSequentialEdges,
  createWorkflowNode,
  normalizeWorkflowEdges,
  runDemoWorkflowExecution,
} from '@/services/automationService';
import { cn } from '@/components/ui/cn';
import type { AutomationStatus, AutomationWorkflow, NodeCategory, WorkflowNode } from '@/types';

const TEMPLATES = [
  {
    name: 'Email Assistant',
    subtitle: 'Triage & draft replies',
    icon: Mail,
    accent: 'text-zinc-200 bg-white/[0.04] border-white/[0.09]',
    wfId: 'wf-email-assistant',
  },
  {
    name: 'Daily Research Summary',
    subtitle: '8 AM executive brief',
    icon: Newspaper,
    accent: 'text-[#EBB43B] bg-[#EBB43B]/[0.07] border-[#EBB43B]/20',
    wfId: 'wf-daily-research',
  },
  {
    name: 'Document Analyzer',
    subtitle: 'Auto-parse PDF uploads',
    icon: FileSearch,
    accent: 'text-zinc-200 bg-white/[0.04] border-white/[0.09]',
    wfId: 'wf-doc-analyzer',
  },
  {
    name: 'Smart Task Manager',
    subtitle: 'Notes → action items',
    icon: CheckCircle2,
    accent: 'text-zinc-200 bg-white/[0.04] border-white/[0.09]',
    wfId: 'wf-task-manager',
  },
];

export function AutomationsPage() {
  const {
    automations,
    addAutomation,
    updateAutomation,
    updateAutomationStatus,
    deleteAutomation,
    recordAutomationRun,
  } = useApp();
  const { pushToast } = useToast();

  const [selectedId, setSelectedId] = useState<string>(automations[0]?.id ?? '');
  const [filter, setFilter] = useState<'all' | AutomationStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newSchedule, setNewSchedule] = useState('Daily at 09:00 AM');
  const [isDirty, setIsDirty] = useState(false);

  const [isSimulating, setIsSimulating] = useState(false);
  const [runningIdx, setRunningIdx] = useState<number | null>(null);
  const [simPhase, setSimPhase] = useState<'idle' | 'trigger' | 'ai' | 'action' | 'completed'>('idle');
  const [simLabel, setSimLabel] = useState('');
  const cancelSimRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cancelSimRef.current?.();
    };
  }, []);

  const filtered =
    filter === 'all' ? automations : automations.filter((w) => w.status === filter);
  const activeWf =
    automations.find((w) => w.id === selectedId) ?? filtered[0] ?? automations[0] ?? null;

  const activeEdges = activeWf ? normalizeWorkflowEdges(activeWf) : [];

  const handleSelectWorkflow = (id: string) => {
    cancelSimRef.current?.();
    setIsSimulating(false);
    setRunningIdx(null);
    setSimPhase('idle');
    setSimLabel('');
    setIsDirty(false);
    setSelectedId(id);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const nodes: WorkflowNode[] = [
      { ...createWorkflowNode('trigger'), configSummary: newSchedule.trim() || 'Manual' },
      createWorkflowNode('ai'),
      createWorkflowNode('action'),
    ];
    const wf: AutomationWorkflow = {
      id: `wf-${Date.now()}`,
      name: newName.trim(),
      description: newDesc.trim() || 'Custom automated Trigger → AI → Action pipeline (simulated).',
      category: 'Custom',
      status: 'active',
      schedule: newSchedule.trim() || 'Manual trigger',
      lastRun: 'Never',
      runCount: 0,
      successRate: 100,
      nodes,
      edges: buildSequentialEdges(nodes),
      history: [],
    };
    addAutomation(wf);
    handleSelectWorkflow(wf.id);
    setNewName('');
    setNewDesc('');
    setModalOpen(false);
    pushToast({ title: `Created "${wf.name}"`, description: 'Saved locally.', tone: 'success' });
  };

  const handleUpdateMeta = (
    patch: Partial<Pick<AutomationWorkflow, 'name' | 'description' | 'schedule'>>
  ) => {
    if (!activeWf) return;
    updateAutomation({ ...activeWf, ...patch });
    setIsDirty(true);
  };

  const handleAddNode = (category: NodeCategory) => {
    if (!activeWf || activeWf.nodes.length >= 6) return;
    const nextNode = createWorkflowNode(category);
    const nextNodes =
      category === 'trigger'
        ? [nextNode, ...activeWf.nodes]
        : category === 'ai' && activeWf.nodes.length >= 2
        ? [...activeWf.nodes.slice(0, -1), nextNode, activeWf.nodes[activeWf.nodes.length - 1]]
        : [...activeWf.nodes, nextNode];
    updateAutomation({
      ...activeWf,
      nodes: nextNodes,
      edges: buildSequentialEdges(nextNodes),
    });
    setIsDirty(true);
    pushToast({ title: `Added ${category} node`, tone: 'info' });
  };

  const handleUpdateNode = (nodeId: string, patch: Partial<WorkflowNode>) => {
    if (!activeWf) return;
    updateAutomation({
      ...activeWf,
      nodes: activeWf.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
    });
    setIsDirty(true);
  };

  const handleRemoveNode = (nodeId: string) => {
    if (!activeWf) return;
    const nextNodes = activeWf.nodes.filter((n) => n.id !== nodeId);
    updateAutomation({
      ...activeWf,
      nodes: nextNodes,
      edges: buildSequentialEdges(nextNodes),
    });
    setIsDirty(true);
    pushToast({ title: 'Node removed from workflow', tone: 'info' });
  };

  const handleMoveNode = (nodeId: string, direction: 'left' | 'right') => {
    if (!activeWf) return;
    const idx = activeWf.nodes.findIndex((n) => n.id === nodeId);
    if (idx === -1) return;
    const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= activeWf.nodes.length) return;
    const nextNodes = [...activeWf.nodes];
    const [moved] = nextNodes.splice(idx, 1);
    nextNodes.splice(targetIdx, 0, moved);
    updateAutomation({
      ...activeWf,
      nodes: nextNodes,
      edges: buildSequentialEdges(nextNodes),
    });
    setIsDirty(true);
  };

  const handleConnectEdge = (fromId: string, toId: string) => {
    if (!activeWf) return;
    const currentEdges = normalizeWorkflowEdges(activeWf).filter((e) => e.from !== fromId);
    if (toId) {
      currentEdges.push({ id: `edge-${fromId}-${toId}`, from: fromId, to: toId });
    }
    updateAutomation({ ...activeWf, edges: currentEdges });
    setIsDirty(true);
    pushToast({
      title: toId ? 'Node connection updated' : 'Outgoing connection cleared',
      tone: 'info',
    });
  };

  const handleSaveWorkflow = () => {
    if (!activeWf) return;
    updateAutomation({ ...activeWf });
    setIsDirty(false);
    pushToast({
      title: `Saved "${activeWf.name}"`,
      description: 'Persisted in local storage (ready for FastAPI sync).',
      tone: 'success',
    });
  };

  const handleSimulateRun = () => {
    if (!activeWf || isSimulating) return;
    setIsSimulating(true);
    cancelSimRef.current?.();
    cancelSimRef.current = runDemoWorkflowExecution(
      activeWf,
      (stageLabel, activeIndex, phase) => {
        setSimLabel(stageLabel);
        setRunningIdx(activeIndex);
        setSimPhase(phase);
      },
      (duration, summary) => {
        setIsSimulating(false);
        setRunningIdx(null);
        recordAutomationRun(activeWf.id, summary, duration);
        pushToast({
          title: `Demo completed: ${activeWf.name}`,
          description: `Simulated in ${duration}. No external actions performed.`,
          tone: 'success',
        });
      }
    );
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <TopBar
        title="Automations"
        subtitle="Visual workflow builder with simulated Trigger → AI Processing → Action execution"
        rightSlot={
          <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New Automation
          </Button>
        }
      />

      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-6xl space-y-6 animate-fade-in-up">
          {/* Templates Row */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-sm font-semibold text-zinc-100">Templates</h2>
                <p className="text-[11.5px] text-zinc-500">Select a pre-built workflow to inspect or customize</p>
              </div>
              <Badge variant="violet" className="hidden sm:inline-flex">
                <Sparkles className="h-3 w-3" />4 Templates
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {TEMPLATES.map((tpl) => {
                const Icon = tpl.icon;
                const exists = automations.some((w) => w.id === tpl.wfId);
                return (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => {
                      if (exists) {
                        handleSelectWorkflow(tpl.wfId);
                      } else {
                        setNewName(tpl.name);
                        setNewDesc(tpl.subtitle);
                        setModalOpen(true);
                      }
                    }}
                    className={cn(
                      'flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer',
                      activeWf?.id === tpl.wfId
                        ? 'border-white/[0.22] bg-white/[0.05]'
                        : 'border-white/[0.08] bg-[#101016]/85 hover:border-white/[0.16]'
                    )}
                  >
                    <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border', tpl.accent)}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-zinc-100">{tpl.name}</p>
                      <p className="truncate text-[10.5px] text-zinc-500">{tpl.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Visual Workflow Builder */}
          {activeWf && (
            <WorkflowBuilder
              key={activeWf.id}
              workflow={activeWf}
              edges={activeEdges}
              isDirty={isDirty}
              onUpdateMeta={handleUpdateMeta}
              onAddNode={handleAddNode}
              onUpdateNode={handleUpdateNode}
              onRemoveNode={handleRemoveNode}
              onMoveNode={handleMoveNode}
              onConnectEdge={handleConnectEdge}
              onSaveWorkflow={handleSaveWorkflow}
              onToggleStatus={() => {
                const next = activeWf.status === 'active' ? 'paused' : 'active';
                updateAutomationStatus(activeWf.id, next);
                pushToast({
                  title: `Workflow ${next === 'active' ? 'resumed' : 'paused'}`,
                  description: activeWf.name,
                  tone: 'info',
                });
              }}
              onRunSimulation={handleSimulateRun}
              isSimulating={isSimulating}
              runningNodeIndex={runningIdx}
              simulationPhase={simPhase}
              simulationLabel={simLabel}
            />
          )}

          {/* Filter + Workflow Cards + History */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-zinc-100">
                  Configured Workflows
                </h2>
                <div className="flex items-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.02] p-0.5">
                  {(['all', 'active', 'paused', 'completed'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setFilter(status)}
                      className={cn(
                        'rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition-colors cursor-pointer',
                        filter === status
                          ? 'bg-white/[0.09] text-[#F4F3EE]'
                          : 'text-zinc-500 hover:text-zinc-200'
                      )}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {filtered.length === 0 ? (
                <EmptyState
                  icon={<Sparkles className="h-5 w-5" />}
                  title={`No ${filter} workflows`}
                  description="Switch status filter or create a new automation to get started."
                />
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {filtered.map((wf) => (
                    <AutomationCard
                      key={wf.id}
                      workflow={wf}
                      selected={wf.id === activeWf?.id}
                      onSelect={() => handleSelectWorkflow(wf.id)}
                      onToggleStatus={() => {
                        const next = wf.status === 'active' ? 'paused' : 'active';
                        updateAutomationStatus(wf.id, next);
                        pushToast({
                          title: `${wf.name} ${next === 'active' ? 'activated' : 'paused'}`,
                          tone: 'info',
                        });
                      }}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Execution History */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-zinc-100">
                  Execution History
                </h2>
                {activeWf && automations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      deleteAutomation(activeWf.id);
                      const fallback = automations.find((w) => w.id !== activeWf.id)?.id ?? '';
                      handleSelectWorkflow(fallback);
                      pushToast({ title: `Deleted "${activeWf.name}"`, tone: 'info' });
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete Workflow
                  </button>
                )}
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-[#101016]/85 p-4 space-y-3">
                {activeWf && (
                  <div className="grid grid-cols-3 gap-2 border-b border-white/[0.06] pb-3 text-center">
                    <div>
                      <p className="text-[10px] text-zinc-500">Demo Runs</p>
                      <p className="font-mono text-sm font-semibold text-zinc-100">
                        {activeWf.runCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-500">Success</p>
                      <p className="font-mono text-sm font-semibold text-emerald-400">
                        {activeWf.successRate}%
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-500">Schedule</p>
                      <p className="truncate text-[11px] font-medium text-zinc-300 mt-0.5">
                        {activeWf.schedule.split('·')[0]}
                      </p>
                    </div>
                  </div>
                )}

                {activeWf?.history.length ? (
                  <ul className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                    {activeWf.history.map((run) => (
                      <li
                        key={run.id}
                        className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
                            {run.status === 'success' ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 text-red-400" />
                            )}
                            {run.status === 'success' ? 'Completed (Simulated)' : 'Recovered Error'}
                          </span>
                          <span className="font-mono text-[10px] text-zinc-500">
                            {run.duration}
                          </span>
                        </div>
                        <p className="mt-1 text-[11.5px] leading-snug text-zinc-400">
                          {run.summary}
                        </p>
                        <p className="mt-1.5 inline-flex items-center gap-1 font-mono text-[10px] text-zinc-600">
                          <Clock className="h-2.5 w-2.5" />
                          {run.timestamp}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="py-6 text-center text-xs text-zinc-500">
                    Click <strong>Run Demo</strong> above to record a simulated execution.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Create Automation Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create New Automation"
        description="Configure a Trigger → AI Processing → Action pipeline (simulated locally)."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="text-xs font-medium text-zinc-300">Workflow Name</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Weekly Release Digest"
              className="mt-1.5 h-9 w-full rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-white/[0.24] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-zinc-300">Description</label>
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="What should this workflow automate?"
              className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-white/[0.03] p-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-white/[0.24] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-zinc-300">Trigger Schedule / Rule</label>
            <input
              type="text"
              value={newSchedule}
              onChange={(e) => setNewSchedule(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 font-mono text-xs text-zinc-200 focus:border-white/[0.24] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Workflow
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
