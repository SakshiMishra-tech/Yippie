import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Download,
  ExternalLink,
  FileJson,
  Globe,
  Loader2,
  Search,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { TopBar } from '@/components/layout/TopBar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { MarkdownRenderer } from '@/components/chat/MarkdownRenderer';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/hooks/useToast';
import {
  exportReportJSON,
  exportReportMarkdown,
  runWebResearch,
} from '@/services/researchService';
import { cn } from '@/components/ui/cn';
import type { ResearchDepth } from '@/types';

const DEPTHS: { value: ResearchDepth; desc: string }[] = [
  { value: 'Quick', desc: 'Up to 3 live sources · Fast summary' },
  { value: 'Standard', desc: 'Up to 5 live sources · Balanced brief' },
  { value: 'Deep', desc: 'Up to 8 live sources · Advanced depth' },
];

export function ResearchPage() {
  const { researchReports, addResearchReport, deleteResearchReport } = useApp();
  const { pushToast } = useToast();

  const [topic, setTopic] = useState('');
  const [depth, setDepth] = useState<ResearchDepth>('Standard');
  const [selectedId, setSelectedId] = useState<string>(researchReports[0]?.id ?? '');
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!selectedId && researchReports[0]) {
      setSelectedId(researchReports[0].id);
    }
  }, [researchReports, selectedId]);

  const activeReport = researchReports.find((r) => r.id === selectedId) ?? researchReports[0] ?? null;

  const handleStopResearch = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setProgress(0);
    setStage('Cancelled by user');
    pushToast({ title: 'Search cancelled', tone: 'info' });
  };

  const handleStartResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = topic.trim();
    if (!cleaned || isRunning) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setError(null);
    setIsRunning(true);
    setProgress(15);
    setStage('Connecting to Tavily web search…');

    try {
      const report = await runWebResearch({
        topic: cleaned,
        depth,
        signal: controller.signal,
        onProgress: (pct, lbl) => {
          setProgress(pct);
          setStage(lbl);
        },
      });

      addResearchReport(report);
      setSelectedId(report.id);
      setProgress(100);
      setStage('');
      pushToast({
        title: 'Research report ready',
        description: `Retrieved ${report.sources.length} real web source(s) via Tavily.`,
        tone: 'success',
      });
    } catch (err) {
      if (controller.signal.aborted) return;
      const message =
        err instanceof Error ? err.message : 'Unable to complete web search right now.';
      setError(message);
      setProgress(0);
      setStage('');
      pushToast({ title: 'Web search failed', description: message, tone: 'error' });
    } finally {
      setIsRunning(false);
      abortRef.current = null;
    }
  };

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset =
    circumference - (circumference * (isRunning ? progress : activeReport ? 100 : 0)) / 100;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <TopBar
        title="Research Workspace"
        subtitle="Real-time web search via Tavily synthesized with Gemini"
        rightSlot={
          activeReport && (
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  exportReportJSON(activeReport);
                  pushToast({ title: 'Exported JSON report', tone: 'success' });
                }}
              >
                <FileJson className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">JSON</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  exportReportMarkdown(activeReport);
                  pushToast({ title: 'Exported Markdown report', tone: 'success' });
                }}
              >
                <Download className="h-3.5 w-3.5" />
                Export .md
              </Button>
            </div>
          )
        }
      />

      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-6xl space-y-6 animate-fade-in-up">
          {/* Topic Input Console */}
          <section className="rounded-xl border border-white/[0.08] bg-[#101016]/95 p-5 sm:p-6">
            <form onSubmit={(e) => void handleStartResearch(e)} className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="Ask anything requiring current web information…"
                    aria-label="Research topic"
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#09090d] pl-10 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-white/[0.24] focus:outline-none"
                  />
                </div>
                {isRunning ? (
                  <Button type="button" variant="danger" size="lg" onClick={handleStopResearch} className="h-11 px-5">
                    <Square className="h-3.5 w-3.5 fill-current" />
                    Stop
                  </Button>
                ) : (
                  <Button type="submit" variant="primary" size="lg" disabled={!topic.trim()} className="h-11 px-5">
                    Search &amp; Analyze
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-zinc-500">Depth:</span>
                  {DEPTHS.map((d) => (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() => setDepth(d.value)}
                      className={cn(
                        'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                        depth === d.value
                          ? 'border-white/[0.22] bg-white/[0.08] text-[#F4F3EE]'
                          : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/[0.14] hover:text-zinc-200'
                      )}
                      title={d.desc}
                    >
                      {d.value}
                    </button>
                  ))}
                  <span className="hidden md:inline text-[11px] text-zinc-500 ml-1">
                    {DEPTHS.find((d) => d.value === depth)?.desc}
                  </span>
                </div>
                <Badge variant="violet" dot>Tavily + Gemini</Badge>
              </div>
            </form>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-500/25 bg-red-500/[0.08] px-3.5 py-2.5 text-xs text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </section>

          {/* Progress & Summary */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-4 rounded-xl border border-white/[0.08] bg-[#101016]/90 p-5 flex items-center gap-5">
              <div className="relative h-20 w-20 shrink-0">
                <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
                  <circle cx="40" cy="40" r={radius} stroke="rgba(255,255,255,0.08)" strokeWidth="6" fill="none" />
                  <circle
                    cx="40"
                    cy="40"
                    r={radius}
                    stroke={isRunning ? '#EBB43B' : activeReport ? '#34d399' : '#52525b'}
                    strokeWidth="6"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeOffset}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center font-mono text-sm font-semibold text-zinc-100">
                  {isRunning ? `${progress}%` : activeReport ? '100%' : '—'}
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <Badge variant={isRunning ? 'violet' : activeReport ? 'emerald' : 'default'} dot>
                  {isRunning ? 'Searching Web' : activeReport ? 'Completed' : 'Ready'}
                </Badge>
                <p className="text-xs font-medium text-zinc-200">
                  {isRunning
                    ? stage
                    : activeReport
                    ? `${activeReport.sources.length} source(s) · ${activeReport.duration}`
                    : 'Enter a query above'}
                </p>
                <div className="space-y-1 pt-1 text-[11px] text-zinc-500">
                  <div className="flex items-center gap-1.5">
                    {isRunning && progress < 50 ? (
                      <Loader2 className="h-3 w-3 animate-spin text-[#EBB43B]" />
                    ) : (
                      <CheckCircle2 className={cn('h-3 w-3', activeReport || progress >= 50 ? 'text-emerald-400' : 'text-zinc-600')} />
                    )}
                    <span>Tavily live search</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isRunning && progress >= 50 ? (
                      <Loader2 className="h-3 w-3 animate-spin text-[#EBB43B]" />
                    ) : (
                      <CheckCircle2 className={cn('h-3 w-3', activeReport && !isRunning ? 'text-emerald-400' : 'text-zinc-600')} />
                    )}
                    <span>Gemini grounded synthesis</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 rounded-xl border border-white/[0.08] bg-[#101016]/90 p-5 flex flex-col justify-between">
              {isRunning ? (
                <div className="space-y-3 animate-pulse">
                  <div className="h-3 w-36 rounded bg-white/[0.08]" />
                  <div className="h-5 w-2/3 rounded bg-white/[0.07]" />
                  <div className="h-3 w-full rounded bg-white/[0.05]" />
                  <div className="h-3 w-5/6 rounded bg-white/[0.05]" />
                </div>
              ) : activeReport ? (
                <>
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-[#EBB43B]" />
                        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                          Research Report
                        </span>
                      </div>
                      <span className="font-mono text-[10.5px] text-zinc-500">
                        {activeReport.depth} · {activeReport.createdAt}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-base font-semibold text-zinc-100">
                      {activeReport.topic}
                    </h3>
                  </div>

                  {activeReport.keyMetrics && (
                    <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/[0.06] pt-3.5 sm:grid-cols-4">
                      {activeReport.keyMetrics.map((m) => (
                        <div key={m.label}>
                          <p className="text-[10px] uppercase tracking-wider text-zinc-500">{m.label}</p>
                          <p className="mt-0.5 font-mono text-sm font-semibold text-zinc-100">{m.value}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <EmptyState
                  icon={<Globe className="h-5 w-5" />}
                  title="No live research reports yet"
                  description="Enter a topic above to run a real Tavily web search and Gemini synthesis. Requires TAVILY_API_KEY in backend/.env."
                  className="border-none py-6"
                />
              )}
            </div>
          </div>

          {/* Grounded Report Body + Clickable Sources + Saved Reports */}
          {activeReport && !isRunning && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#101016]/85 p-5">
                <MarkdownRenderer content={activeReport.summary} />
              </div>

              <div className="lg:col-span-5 space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-zinc-100">Web Sources</h3>
                    <span className="font-mono text-[11px] text-zinc-500">
                      {activeReport.sources.length} cited
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {activeReport.sources.map((src, idx) => (
                      <a
                        key={src.id}
                        href={src.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="block rounded-xl border border-white/[0.07] bg-[#101016]/80 p-3.5 transition-colors hover:border-white/[0.2] hover:bg-[#14141b]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 min-w-0">
                            <span className="font-mono text-[#EBB43B]">[{idx + 1}]</span>
                            <Globe className="h-3 w-3 shrink-0" />
                            <span className="truncate">{src.domain}</span>
                          </div>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        </div>
                        <p className="mt-1.5 text-xs font-medium text-zinc-200">{src.title}</p>
                        {src.snippet && (
                          <p className="mt-1 text-[11px] leading-relaxed text-zinc-400 line-clamp-3">
                            {src.snippet}
                          </p>
                        )}
                      </a>
                    ))}
                  </div>
                </div>

                {researchReports.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-1.5">
                      <Bookmark className="h-3.5 w-3.5 text-[#EBB43B]" />
                      <h3 className="font-display text-sm font-semibold text-zinc-100">Saved Reports</h3>
                    </div>
                    <div className="space-y-2">
                      {researchReports.map((rep) => (
                        <div
                          key={rep.id}
                          onClick={() => setSelectedId(rep.id)}
                          className={cn(
                            'group flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 transition-colors cursor-pointer',
                            rep.id === activeReport.id
                              ? 'border-white/[0.2] bg-white/[0.05]'
                              : 'border-white/[0.07] bg-white/[0.02] hover:border-white/[0.14]'
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-zinc-200">{rep.topic}</p>
                            <p className="text-[10.5px] text-zinc-500">
                              {rep.depth} · {rep.sources.length} sources · {rep.createdAt}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteResearchReport(rep.id);
                              if (selectedId === rep.id) {
                                const next = researchReports.find((r) => r.id !== rep.id);
                                setSelectedId(next?.id ?? '');
                              }
                              pushToast({ title: 'Report deleted', tone: 'info' });
                            }}
                            className="hidden group-hover:flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:bg-white/[0.06] hover:text-red-400 cursor-pointer"
                            title="Delete report"
                            aria-label="Delete report"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
