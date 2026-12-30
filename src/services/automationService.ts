import type { AutomationWorkflow, NodeCategory, WorkflowEdge, WorkflowNode } from '@/types';

/**
 * FastAPI-Ready Automation Service (Local Simulation Helpers)
 * Manages node creation, sequential graph edge derivation, and demo runs.
 */

export function buildSequentialEdges(nodes: WorkflowNode[]): WorkflowEdge[] {
  const edges: WorkflowEdge[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    edges.push({
      id: `edge-${nodes[i].id}-${nodes[i + 1].id}`,
      from: nodes[i].id,
      to: nodes[i + 1].id,
    });
  }
  return edges;
}

export function createWorkflowNode(category: NodeCategory): WorkflowNode {
  const id = `n-${category}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

  if (category === 'trigger') {
    return {
      id,
      category: 'trigger',
      title: 'New Trigger',
      subtitle: 'Schedule / Webhook',
      description: 'Starts workflow execution when the configured event fires (simulated).',
      configSummary: 'Cron: 0 9 * * 1-5 · Demo',
      status: 'idle',
    };
  }

  if (category === 'ai') {
    return {
      id,
      category: 'ai',
      title: 'AI Processing Step',
      subtitle: 'Analyze & Transform',
      description: 'Runs a specialized yippie agent to structure or summarize incoming data.',
      configSummary: 'Agent: General · Mode: Structured',
      status: 'idle',
    };
  }

  return {
    id,
    category: 'action',
    title: 'Output Action',
    subtitle: 'Notify / Archive',
    description: 'Simulates publishing results to workspace logs, Slack, or email drafts.',
    configSummary: 'Target: Workspace Log (Simulated)',
    status: 'idle',
  };
}

export function normalizeWorkflowEdges(workflow: AutomationWorkflow): WorkflowEdge[] {
  if (workflow.edges && workflow.edges.length > 0) {
    const validIds = new Set(workflow.nodes.map((n) => n.id));
    const validEdges = workflow.edges.filter((e) => validIds.has(e.from) && validIds.has(e.to));
    if (validEdges.length > 0) return validEdges;
  }
  return buildSequentialEdges(workflow.nodes);
}

export function runDemoWorkflowExecution(
  workflow: AutomationWorkflow,
  onStage: (stageLabel: string, activeNodeIndex: number | null, phase: 'trigger' | 'ai' | 'action' | 'completed') => void,
  onFinish: (durationLabel: string, summary: string) => void
): () => void {
  const timers: number[] = [];
  const total = workflow.nodes.length;

  if (total === 0) {
    onStage('Completed (no nodes)', null, 'completed');
    onFinish('0.1s', 'Skipped empty workflow (no nodes configured).');
    return () => {};
  }

  const start = performance.now();
  workflow.nodes.forEach((node, idx) => {
    const delay = idx * 700;
    timers.push(
      window.setTimeout(() => {
        const phase = node.category === 'trigger' ? 'trigger' : node.category === 'ai' ? 'ai' : 'action';
        onStage(`${phase === 'trigger' ? 'Trigger' : phase === 'ai' ? 'AI Processing' : 'Action'}: ${node.title}`, idx, phase);
      }, delay)
    );
  });

  timers.push(
    window.setTimeout(() => {
      const elapsedSec = ((performance.now() - start) / 1000).toFixed(1);
      onStage('Completed (Simulated)', null, 'completed');
      onFinish(
        `${elapsedSec}s`,
        `Simulated ${total}-node flow (Trigger → AI Processing → Action → Completed). No real external actions were performed.`
      );
    }, total * 700 + 250)
  );

  return () => timers.forEach((t) => window.clearTimeout(t));
}
