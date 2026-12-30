import { useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  CheckCircle2,
  CloudUpload,
  FileText,
  Loader2,
  MessageSquare,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { TopBar } from '@/components/layout/TopBar';
import { DocumentCard } from '@/components/documents/DocumentCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/hooks/useToast';
import {
  createDocumentFromFile,
  generateMockDocumentQA,
  simulateDocumentProcessing,
} from '@/services/documentService';
import { cn } from '@/components/ui/cn';

const STAGES: { key: 'queued' | 'parsing' | 'chunking' | 'ready'; label: string }[] = [
  { key: 'queued', label: 'Queued' },
  { key: 'parsing', label: 'Parsing' },
  { key: 'chunking', label: 'Chunking' },
  { key: 'ready', label: 'Ready' },
];

export function DocumentsPage() {
  const {
    documents,
    addDocument,
    updateDocument,
    deleteDocument,
    documentQAs,
    addDocumentQA,
  } = useApp();
  const { pushToast } = useToast();

  const [selectedId, setSelectedId] = useState<string>(documents[0]?.id ?? '');
  const [dragging, setDragging] = useState(false);
  const [search, setSearch] = useState('');
  const [question, setQuestion] = useState('');
  const [activeTab, setActiveTab] = useState<'preview' | 'qa'>('preview');

  const inputRef = useRef<HTMLInputElement | null>(null);

  const filteredDocuments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.format.toLowerCase().includes(q) ||
        d.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [documents, search]);

  const selectedDoc =
    documents.find((d) => d.id === selectedId) ?? filteredDocuments[0] ?? documents[0] ?? null;
  const docQuestions = documentQAs.filter((qa) => qa.documentId === selectedDoc?.id);

  const ingestFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    for (const file of Array.from(files)) {
      const newDoc = await createDocumentFromFile(file);
      addDocument(newDoc);
      setSelectedId(newDoc.id);
      setActiveTab('preview');

      simulateDocumentProcessing(
        (stage) => updateDocument(newDoc.id, { processingStage: stage, status: stage === 'ready' ? 'processed' : 'indexing' }),
        () => {
          updateDocument(newDoc.id, { status: 'processed', processingStage: 'ready' });
          pushToast({
            title: `${file.name} processed (Simulated)`,
            description: 'Preview and grounded mock Q&A are ready.',
            tone: 'success',
          });
        }
      );
    }
  };

  const handleDelete = (id: string, name: string) => {
    deleteDocument(id);
    if (selectedId === id) {
      const next = documents.find((d) => d.id !== id);
      setSelectedId(next?.id ?? '');
    }
    pushToast({ title: 'Document removed', description: name, tone: 'info' });
  };

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoc || !question.trim()) return;
    const qa = generateMockDocumentQA(selectedDoc, question.trim());
    addDocumentQA(qa);
    setQuestion('');
    setActiveTab('qa');
  };

  const currentStageIdx = selectedDoc
    ? STAGES.findIndex((s) => s.key === (selectedDoc.processingStage ?? (selectedDoc.status === 'processed' ? 'ready' : 'parsing')))
    : -1;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <TopBar
        title="Documents"
        subtitle="Upload PDF, DOCX, TXT, or MD files — simulated processing ready for FastAPI RAG"
        rightSlot={
          <Button variant="primary" size="sm" onClick={() => inputRef.current?.click()}>
            <CloudUpload className="h-3.5 w-3.5" />
            Upload Document
          </Button>
        }
      />

      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.txt,.md"
        className="hidden"
        onChange={(e) => {
          void ingestFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-6xl space-y-6 animate-fade-in-up">
          {/* Upload Dropzone + Searchable Document List */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  void ingestFiles(e.dataTransfer.files);
                }}
                onClick={() => inputRef.current?.click()}
                className={cn(
                  'flex h-full min-h-[228px] flex-col items-center justify-center rounded-xl border border-dashed p-7 text-center transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#EBB43B]/40',
                  dragging
                    ? 'border-[#EBB43B]/60 bg-white/[0.06] scale-[1.01]'
                    : 'border-white/[0.14] bg-[#101016]/80 hover:border-white/[0.22] hover:bg-[#13131d]'
                )}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.06] text-zinc-200">
                  <CloudUpload className="h-6 w-6" />
                </div>
                <p className="mt-4 font-display text-sm font-semibold text-zinc-100">
                  Drag &amp; drop your files here
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  or <span className="text-zinc-200 underline underline-offset-2">browse from device</span>
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                  {['PDF', 'DOCX', 'TXT', 'MD'].map((fmt) => (
                    <span
                      key={fmt}
                      className="rounded border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-zinc-400"
                    >
                      .{fmt.toLowerCase()}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-[10.5px] text-zinc-500">
                  Live preview supported for uploaded PDF, TXT &amp; MD
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-sm font-semibold text-zinc-100">
                    Your Documents
                  </h2>
                  <span className="font-mono text-[11px] text-zinc-500">
                    {filteredDocuments.length}/{documents.length}
                  </span>
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search documents…"
                    aria-label="Search documents"
                    className="h-8 w-full rounded-lg border border-white/[0.08] bg-[#101016] pl-8 pr-7 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-white/[0.22] focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Clear document search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              {filteredDocuments.length === 0 ? (
                <EmptyState
                  icon={<FileText className="h-5 w-5" />}
                  title={search ? 'No matching documents' : 'No documents uploaded'}
                  description={
                    search
                      ? `No files matched "${search}". Try clearing your search.`
                      : 'Upload a PDF, DOCX, TXT, or MD file to inspect previews and run mock Q&A.'
                  }
                  className="py-10"
                />
              ) : (
                <div className="space-y-2 max-h-[252px] overflow-y-auto pr-1">
                  {filteredDocuments.map((doc) => (
                    <DocumentCard
                      key={doc.id}
                      document={doc}
                      selected={doc.id === selectedDoc?.id}
                      onSelect={() => setSelectedId(doc.id)}
                      onDelete={() => handleDelete(doc.id, doc.name)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Preview & Q&A Workspace */}
          {selectedDoc && (
            <section className="rounded-xl border border-white/[0.08] bg-[#101016]/90 overflow-hidden">
              {/* Header + Processing Stage Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="h-4 w-4 text-[#EBB43B] shrink-0" />
                  <h3 className="truncate font-display text-sm font-semibold text-zinc-100">
                    {selectedDoc.name}
                  </h3>
                  <Badge variant={selectedDoc.status === 'processed' ? 'emerald' : 'violet'} dot>
                    {selectedDoc.status === 'processed' ? 'Processed' : 'Processing…'}
                  </Badge>
                </div>

                <div className="flex items-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.02] p-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('preview')}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                      activeTab === 'preview'
                        ? 'bg-white/[0.09] text-[#F4F3EE]'
                        : 'text-zinc-400 hover:text-zinc-200'
                    )}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Preview &amp; Insights
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('qa')}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                      activeTab === 'qa'
                        ? 'bg-white/[0.09] text-[#F4F3EE]'
                        : 'text-zinc-400 hover:text-zinc-200'
                    )}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Ask Document ({docQuestions.length})
                  </button>
                </div>
              </div>

              {/* Pipeline status strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#0b0b10] px-5 py-2">
                <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                  {STAGES.map((st, idx) => {
                    const done = currentStageIdx > idx || selectedDoc.status === 'processed';
                    const active = currentStageIdx === idx && selectedDoc.status !== 'processed';
                    return (
                      <div key={st.key} className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium',
                            done
                              ? 'bg-emerald-500/10 text-emerald-300'
                              : active
                              ? 'bg-white/[0.08] text-[#F4F3EE]'
                              : 'text-zinc-600'
                          )}
                        >
                          {done && <CheckCircle2 className="h-2.5 w-2.5" />}
                          {active && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
                          {st.label}
                        </span>
                        {idx < STAGES.length - 1 && <span className="text-zinc-700">→</span>}
                      </div>
                    );
                  })}
                </div>
                <span className="text-[10.5px] text-amber-300/80">
                  Frontend processing simulation
                </span>
              </div>

              {activeTab === 'preview' ? (
                <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-12">
                  <div className="lg:col-span-8 space-y-4">
                    {selectedDoc.previewUrl ? (
                      <div className="overflow-hidden rounded-lg border border-white/[0.08] bg-black/30">
                        <iframe
                          src={selectedDoc.previewUrl}
                          title={`Preview of ${selectedDoc.name}`}
                          className="h-[340px] w-full bg-zinc-900"
                        />
                      </div>
                    ) : selectedDoc.rawTextPreview ? (
                      <div className="rounded-lg border border-white/[0.08] bg-[#0a0a0f] p-4 max-h-[320px] overflow-y-auto">
                        <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[#EBB43B]">
                          Live Browser File Preview
                        </p>
                        <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-zinc-300">
                          {selectedDoc.rawTextPreview}
                        </pre>
                      </div>
                    ) : (
                      selectedDoc.previewSections.map((sec) => (
                        <div key={sec.heading}>
                          <h4 className="font-display text-sm font-semibold text-zinc-100">
                            {sec.heading}
                          </h4>
                          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                            {sec.content}
                          </p>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="lg:col-span-4 space-y-4 lg:border-l lg:border-white/[0.07] lg:pl-5">
                    <div>
                      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">
                        File Telemetry
                      </p>
                      <dl className="mt-2 grid grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                          <dt className="text-[10px] text-zinc-500">Words</dt>
                          <dd className="font-mono font-semibold text-zinc-200">
                            {selectedDoc.wordCount.toLocaleString()}
                          </dd>
                        </div>
                        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                          <dt className="text-[10px] text-zinc-500">Chunks</dt>
                          <dd className="font-mono font-semibold text-zinc-200">
                            {selectedDoc.chunks}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div>
                      <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">
                        <Sparkles className="h-3 w-3 text-[#EBB43B]" />
                        Extracted Insights
                      </p>
                      <ul className="mt-2 space-y-2">
                        {selectedDoc.keyInsights.map((insight) => (
                          <li
                            key={insight}
                            className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11.5px] leading-relaxed text-zinc-300"
                          >
                            {insight}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-5 space-y-3 max-h-[300px] overflow-y-auto">
                  {docQuestions.length === 0 ? (
                    <p className="py-6 text-center text-xs text-zinc-500">
                      Ask a question below about <strong>{selectedDoc.name}</strong> (simulated grounded Q&amp;A).
                    </p>
                  ) : (
                    docQuestions.map((qa) => (
                      <div key={qa.id} className="space-y-1.5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                        <p className="text-xs font-semibold text-[#F4F3EE]">Q: {qa.question}</p>
                        <p className="text-xs leading-relaxed text-zinc-300">
                          {qa.answer.replace(/\*\*/g, '').replace(/\*/g, '')}
                        </p>
                        <p className="font-mono text-[10px] text-zinc-500">
                          Citation: {qa.citation} · {qa.timestamp}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}

              <form
                onSubmit={handleAsk}
                className="flex items-center gap-2 border-t border-white/[0.06] bg-[#0c0c12] px-4 py-3"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={`Ask a question about ${selectedDoc.name}…`}
                  className="h-9 flex-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-white/[0.22] focus:outline-none"
                />
                <Button type="submit" variant="primary" size="sm" disabled={!question.trim()} className="h-9 px-3.5">
                  <ArrowUp className="h-3.5 w-3.5" />
                  Ask
                </Button>
              </form>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
