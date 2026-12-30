import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Link2,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Plus,
  Save,
  Send,
  Trash2,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { cn } from '@/components/ui/cn';
import type { AutomationWorkflow, NodeCategory, WorkflowEdge, WorkflowNode } from '@/types';

const CATEGORY_META: Record<
  NodeCategory,
  {
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    ring: string;
    iconBg: string;
  }
> = {
  trigger: {
    icon: Zap,
    label: 'Trigger',
    ring: 'border-amber-400/40',
    iconBg: 'bg-amber-500/15 text-amber-300 border-amber-400/25',
  },
  ai: {
    icon: BrainCircuit,
    label: 'AI Processing',
    ring: 'border-[#EBB43B]/45',
    iconBg: 'bg-white/[0.08] text-zinc-200 border-white/[0.14]',
  },
  action: {
    icon: Send,
    label: 'Action',
    ring: 'border-emerald-400/40',
    iconBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25',
  },
};

const PIPELINE_PHASES: { id: 'trigger' | 'ai' | 'action' | 'completed'; label: string }[] = [
  { id: 'trigger', label: 'Trigger' },
  { id: 'ai', label: 'AI Processing' },
  { id: 'action', label: 'Action' },
  { id: 'completed', label: 'Completed' },
];

interface WorkflowBuilderProps {
  workflow: AutomationWorkflow;
  edges: WorkflowEdge[];
  isDirty: boolean;
  onUpdateMeta: (patch: Partial<Pick<AutomationWorkflow, 'name' | 'description' | 'schedule'>>) => void;
  onAddNode: (category: NodeCategory) => void;
  onUpdateNode: (nodeId: string, patch: Partial<WorkflowNode>) => void;
  onRemoveNode: (nodeId: string) => void;
  onMoveNode: (nodeId: string, direction: 'left' | 'right') => void;
  onConnectEdge: (fromId: string, toId: string) => void;
  onSaveWorkflow: () => void;
  onToggleStatus: () => void;
  onRunSimulation: () => void;
  isSimulating: boolean;
  runningNodeIndex: number | null;
  simulationPhase: 'idle' | 'trigger' | 'ai' | 'action' | 'completed';
  simulationLabel: string;
}

export function WorkflowBuilder({
  workflow,
  edges,
  isDirty,
  onUpdateMeta,
  onAddNode,
  onUpdateNode,
  onRemoveNode,
  onMoveNode,
  onConnectEdge,
  onSaveWorkflow,
  onToggleStatus,
  onRunSimulation,
  isSimulating,
  runningNodeIndex,
  simulationPhase,
  simulationLabel,
}: WorkflowBuilderProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string>(workflow.nodes[0]?.id ?? '');
  const [zoom, setZoom] = useState(1);

  const selectedNode =
    workflow.nodes.find((n) => n.id === selectedNodeId) ?? workflow.nodes[0] ?? null;
  const selectedIndex = selectedNode
    ? workflow.nodes.findIndex((n) => n.id === selectedNode.id)
    : -1;
  const outgoingEdge = selectedNode
    ? edges.find((e) => e.from === selectedNode.id)
    : undefined;

  const phaseIndex =
    simulationPhase === 'idle'
      ? -1
      : PIPELINE_PHASES.findIndex((p) => p.id === simulationPhase);

  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0b0b10]">
      {/* Editable Workflow Header */}
      <div className="flex flex-col gap-3 border-b border-white/[0.07] bg-[#0e0e14] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={workflow.name}
              onChange={(e) => onUpdateMeta({ name: e.target.value })}
              aria-label="Workflow name"
              className="min-w-[180px] flex-1 max-w-xs rounded-md border border-transparent bg-transparent px-1.5 py-0.5 font-display text-sm font-semibold text-zinc-100 hover:border-white/[0.1] focus:border-white/[0.24] focus:bg-[#09090d] focus:outline-none"
            />
            <Badge
              variant={
                workflow.status === 'active'
                  ? 'emerald'
                  : workflow.status === 'paused'
                  ? 'amber'
                  : 'violet'
              }
              dot
              className="capitalize"
            >
              {workflow.status}
            </Badge>
            {isDirty && (
              <Badge variant="amber">Unsaved Changes</Badge>
            )}
          </div>
          <input
            type="text"
            value={workflow.description}
            onChange={(e) => onUpdateMeta({ description: e.target.value })}
            aria-label="Workflow description"
            className="w-full max-w-xl rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-xs text-zinc-400 hover:border-white/[0.08] focus:border-white/[0.22] focus:bg-[#09090d] focus:text-zinc-200 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={onToggleStatus}>
            {workflow.status === 'active' ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Resume
              </>
            )}
          </Button>
          <Button
            variant={isDirty ? 'outline' : 'secondary'}
            size="sm"
            onClick={onSaveWorkflow}
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={onRunSimulation}
            disabled={isSimulating || workflow.nodes.length === 0}
          >
            {isSimulating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Simulating…
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Run Demo
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Add Nodes Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#0c0c12] px-4 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">
            Add Node:
          </span>
          <button
            type="button"
            onClick={() => onAddNode('trigger')}
            disabled={isSimulating || workflow.nodes.length >= 6}
            className="inline-flex items-center gap-1 rounded-md border border-amber-500/25 bg-amber-500/[0.08] px-2.5 py-1 text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-500/15 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            Trigger
          </button>
          <button
            type="button"
            onClick={() => onAddNode('ai')}
            disabled={isSimulating || workflow.nodes.length >= 6}
            className="inline-flex items-center gap-1 rounded-md border border-white/[0.16] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-[#F4F3EE] transition-colors hover:bg-white/18 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            AI Processing
          </button>
          <button
            type="button"
            onClick={() => onAddNode('action')}
            disabled={isSimulating || workflow.nodes.length >= 6}
            className="inline-flex items-center gap-1 rounded-md border border-emerald-500/25 bg-emerald-500/[0.08] px-2.5 py-1 text-[11px] font-medium text-emerald-200 transition-colors hover:bg-emerald-500/15 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            Action
          </button>
        </div>

        <span className="font-mono text-[10.5px] text-zinc-500">
          {workflow.nodes.length}/6 nodes · {edges.length} connection(s)
        </span>
      </div>

      {/* Live Execution Pipeline Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#0a0a10] px-4 py-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {PIPELINE_PHASES.map((phase, idx) => {
            const active = phaseIndex === idx && simulationPhase !== 'completed';
            const done = phaseIndex > idx || simulationPhase === 'completed';
            return (
              <div key={phase.id} className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-medium transition-colors',
                    done
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : active
                      ? 'border-[#EBB43B]/45 bg-white/[0.09] text-[#F4F3EE]'
                      : 'border-white/[0.06] bg-white/[0.02] text-zinc-500'
                  )}
                >
                  {done && <CheckCircle2 className="h-3 w-3" />}
                  {active && <Loader2 className="h-3 w-3 animate-spin" />}
                  {phase.label}
                </span>
                {idx < PIPELINE_PHASES.length - 1 && (
                  <span className="text-zinc-600">→</span>
                )}
              </div>
            );
          })}
        </div>
        <span className="text-[10.5px] text-amber-300/80">
          {simulationLabel || 'Simulated execution only — no real external actions performed'}
        </span>
      </div>

      {/* Node Canvas */}
      <div className="relative bg-canvas-grid px-6 py-10 overflow-x-auto min-h-[210px] flex items-center">
        {workflow.nodes.length === 0 ? (
          <div className="w-full max-w-md mx-auto">
            <EmptyState
              icon={<Zap className="h-5 w-5" />}
              title="No nodes in this workflow"
              description="Add a Trigger, AI Processing, or Action node above to build your automation graph."
            />
          </div>
        ) : (
          <div
            className="mx-auto flex min-w-max items-center justify-center gap-2 transition-transform duration-200 origin-center"
            style={{ transform: `scale(${zoom})` }}
          >
            {workflow.nodes.map((node, idx) => {
              const meta = CATEGORY_META[node.category];
              const Icon = meta.icon;
              const isSelected = selectedNode?.id === node.id;
              const isRunning = runningNodeIndex === idx;
              const isDone =
                simulationPhase === 'completed' ||
                (runningNodeIndex !== null && idx < runningNodeIndex);
              const nextEdge = edges.find((e) => e.from === node.id);

              return (
                <div key={node.id} className="flex items-center gap-2">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedNodeId(node.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedNodeId(node.id);
                    }}
                    className={cn(
                      'group relative w-[212px] rounded-2xl border bg-[#111119]/95 p-4 text-left transition-all duration-200 cursor-pointer shadow-[0_8px_28px_rgba(0,0,0,0.4)] focus:outline-none focus:ring-2 focus:ring-[#EBB43B]/40',
                      isRunning
                        ? 'border-[#EBB43B]/60 shadow-[0_0_18px_rgba(235,180,59,0.18)] scale-[1.03]'
                        : isSelected
                        ? `${meta.ring} ring-1 ring-white/[0.16]`
                        : 'border-white/[0.1] hover:border-white/[0.22]'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                        {meta.label}
                      </span>
                      <div className="flex items-center gap-1">
                        {isRunning ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-200" />
                        ) : isDone ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        ) : null}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveNode(node.id);
                          }}
                          title="Remove node"
                          aria-label={`Remove ${node.title}`}
                          className="sm:opacity-0 sm:group-hover:opacity-100 rounded p-0.5 text-zinc-500 transition-opacity hover:bg-white/[0.08] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2.5">
                      <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border', meta.iconBg)}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-display text-xs font-semibold text-zinc-100">
                          {node.title}
                        </p>
                        <p className="truncate text-[10.5px] text-zinc-500">{node.subtitle}</p>
                      </div>
                    </div>

                    <p className="mt-3 rounded-md border border-white/[0.06] bg-black/25 px-2 py-1 font-mono text-[10px] text-zinc-400 truncate">
                      {node.configSummary}
                    </p>
                  </div>

                  {/* Connector edge arrow */}
                  {idx < workflow.nodes.length - 1 && (
                    <div className="flex items-center" title={nextEdge ? 'Connected edge' : 'Sequential edge'}>
                      <div className="h-px w-4 bg-gradient-to-r from-white/25 to-white/10" />
                      <div className="flex h-6 w-6 items-center justify-center rounded-full border border-white/[0.12] bg-[#14141d] text-zinc-200">
                        <ArrowRight className="h-3 w-3" />
                      </div>
                      <div className="h-px w-4 bg-gradient-to-r from-white/10 to-white/25" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Zoom controls */}
        <div className="absolute bottom-3 right-3 flex flex-col overflow-hidden rounded-lg border border-white/[0.09] bg-[#111118]/90 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.15, Number((z + 0.1).toFixed(2))))}
            className="p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 cursor-pointer"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.1).toFixed(2))))}
            className="border-t border-white/[0.06] p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 cursor-pointer"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="border-t border-white/[0.06] p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 cursor-pointer"
            title="Reset zoom"
            aria-label="Reset zoom"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Selected Node Inspector */}
      {selectedNode && (
        <div className="border-t border-white/[0.07] bg-[#0e0e14] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Node Configuration — Step {selectedIndex + 1}
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onMoveNode(selectedNode.id, 'left')}
                disabled={selectedIndex <= 0}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.02] px-2 text-[11px] text-zinc-300 hover:bg-white/[0.06] disabled:opacity-35 cursor-pointer"
                title="Move node earlier"
              >
                <ArrowLeft className="h-3 w-3" />
                Left
              </button>
              <button
                type="button"
                onClick={() => onMoveNode(selectedNode.id, 'right')}
                disabled={selectedIndex >= workflow.nodes.length - 1}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.02] px-2 text-[11px] text-zinc-300 hover:bg-white/[0.06] disabled:opacity-35 cursor-pointer"
                title="Move node later"
              >
                Right
                <ArrowRight className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onRemoveNode(selectedNode.id)}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-red-500/25 bg-red-500/10 px-2 text-[11px] text-red-300 hover:bg-red-500/20 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="text-[10.5px] font-medium uppercase tracking-wider text-zinc-500">
                Node Type
              </label>
              <select
                value={selectedNode.category}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, { category: e.target.value as NodeCategory })
                }
                className="mt-1 h-8 w-full rounded-lg border border-white/[0.08] bg-[#0a0a0f] px-2.5 text-xs text-zinc-100 focus:border-white/[0.22] focus:outline-none"
              >
                <option value="trigger">Trigger</option>
                <option value="ai">AI Processing</option>
                <option value="action">Action</option>
              </select>
            </div>

            <div>
              <label className="text-[10.5px] font-medium uppercase tracking-wider text-zinc-500">
                Title
              </label>
              <input
                type="text"
                value={selectedNode.title}
                onChange={(e) => onUpdateNode(selectedNode.id, { title: e.target.value })}
                className="mt-1 h-8 w-full rounded-lg border border-white/[0.08] bg-[#0a0a0f] px-2.5 text-xs text-zinc-100 focus:border-white/[0.22] focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[10.5px] font-medium uppercase tracking-wider text-zinc-500">
                Configuration Rule
              </label>
              <input
                type="text"
                value={selectedNode.configSummary}
                onChange={(e) => onUpdateNode(selectedNode.id, { configSummary: e.target.value })}
                className="mt-1 h-8 w-full rounded-lg border border-white/[0.08] bg-[#0a0a0f] px-2.5 font-mono text-[11px] text-zinc-200 focus:border-white/[0.22] focus:outline-none"
              />
            </div>

            <div>
              <label className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-wider text-zinc-500">
                <Link2 className="h-3 w-3 text-[#EBB43B]" />
                Connect To
              </label>
              <select
                value={outgoingEdge?.to ?? ''}
                onChange={(e) => onConnectEdge(selectedNode.id, e.target.value)}
                disabled={workflow.nodes.length < 2}
                className="mt-1 h-8 w-full rounded-lg border border-white/[0.08] bg-[#0a0a0f] px-2.5 text-xs text-zinc-100 focus:border-white/[0.22] focus:outline-none disabled:opacity-45"
              >
                <option value="">End of flow</option>
                {workflow.nodes
                  .filter((n) => n.id !== selectedNode.id)
                  .map((target) => (
                    <option key={target.id} value={target.id}>
                      → {target.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[10.5px] font-medium uppercase tracking-wider text-zinc-500">
              Step Description
            </label>
            <input
              type="text"
              value={selectedNode.description}
              onChange={(e) => onUpdateNode(selectedNode.id, { description: e.target.value })}
              className="mt-1 h-8 w-full rounded-lg border border-white/[0.08] bg-[#0a0a0f] px-2.5 text-xs text-zinc-300 focus:border-white/[0.22] focus:outline-none"
            />
          </div>
        </div>
      )}
    </div>
  );
}
