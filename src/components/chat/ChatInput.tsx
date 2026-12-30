import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Square,
  Upload,
  X,
} from 'lucide-react';
import { AGENTS, MODELS } from '@/data/mockData';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/hooks/useToast';
import {
  deleteUploadedFile,
  formatAttachmentSize,
  getFileTypeLabel,
  uploadFileWithProgress,
  validateAttachmentFile,
} from '@/services/fileUploadService';
import { cn } from '@/components/ui/cn';
import type { Attachment } from '@/types';

interface ChatInputProps {
  onSend: (content: string, attachments?: Attachment[]) => void;
  placeholder?: string;
}

export function ChatInput({ onSend, placeholder }: ChatInputProps) {
  const {
    activeConversationId,
    activeAgentId,
    setActiveAgentId,
    activeModelId,
    setActiveModelId,
    isGenerating,
    stopGeneration,
  } = useApp();
  const { pushToast } = useToast();

  const [value, setValue] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const prevConvIdRef = useRef<string | null>(activeConversationId);

  // Clear pending unsent attachments when switching between different existing conversations
  // so files attached in one chat can never leak into another chat.
  useEffect(() => {
    const prevId = prevConvIdRef.current;
    prevConvIdRef.current = activeConversationId;
    if (prevId !== null && prevId !== activeConversationId) {
      setAttachments([]);
    }
  }, [activeConversationId]);

  const selectedModel = MODELS.find((m) => m.id === activeModelId) ?? MODELS[0];
  const selectedAgent = AGENTS.find((a) => a.id === activeAgentId) ?? AGENTS[0];

  const hasUploadingFiles = attachments.some(
    (a) => a.status === 'uploading' || a.status === 'processing'
  );
  const readyAttachments = attachments.filter((a) => a.status === 'ready');

  const adjustHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  const handleSubmit = () => {
    if (isGenerating || hasUploadingFiles) return;
    if (!value.trim() && readyAttachments.length === 0) return;
    onSend(value, readyAttachments);
    setValue('');
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList).slice(0, 5);

    for (const file of files) {
      const validationError = validateAttachmentFile(file);
      const localId = `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const typeLabel = getFileTypeLabel(file.name) ?? undefined;

      if (validationError) {
        setAttachments((prev) => [
          ...prev,
          {
            id: localId,
            name: file.name,
            size: file.size,
            type: file.type || 'application/octet-stream',
            fileType: typeLabel,
            status: 'error',
            progress: 0,
            error: validationError,
          },
        ]);
        pushToast({ title: 'File rejected', description: validationError, tone: 'error' });
        continue;
      }

      // Add uploading card immediately
      setAttachments((prev) => [
        ...prev,
        {
          id: localId,
          name: file.name,
          size: file.size,
          type: file.type || 'application/octet-stream',
          fileType: typeLabel,
          status: 'uploading',
          progress: 5,
        },
      ]);

      try {
        const result = await uploadFileWithProgress({
          file,
          conversationId: activeConversationId,
          onProgress: (percent, stage) => {
            setAttachments((prev) =>
              prev.map((a) =>
                a.id === localId ? { ...a, progress: percent, status: stage } : a
              )
            );
          },
        });

        setAttachments((prev) =>
          prev.map((a) =>
            a.id === localId
              ? {
                  ...a,
                  fileId: result.file.id,
                  fileType: result.file.file_type,
                  status: 'ready',
                  progress: 100,
                  extractedText: result.extracted_text,
                  preview: result.file.preview,
                  pageCount: result.file.page_count,
                  rowCount: result.file.row_count,
                  sheetNames: result.file.sheet_names,
                  storagePersisted: result.storage_persisted,
                  dbPersisted: result.db_persisted,
                }
              : a
          )
        );

        pushToast({
          title: `${result.file.filename} ready`,
          description: `Extracted ${result.file.extracted_chars.toLocaleString()} chars (${result.file.file_type}).`,
          tone: 'success',
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'File processing failed.';
        setAttachments((prev) =>
          prev.map((a) =>
            a.id === localId ? { ...a, status: 'error', progress: 0, error: msg } : a
          )
        );
        pushToast({ title: 'Upload failed', description: msg, tone: 'error' });
      }
    }
  };

  const handleRemoveAttachment = (att: Attachment) => {
    setAttachments((prev) => prev.filter((a) => a.id !== att.id));
    if (att.fileId) {
      void deleteUploadedFile(att.fileId).catch(() => {
        // Non-fatal cleanup error
      });
    }
  };

  const toggleVoice = () => {
    if (voiceActive) {
      setVoiceActive(false);
      return;
    }
    setVoiceActive(true);
    pushToast({
      title: 'Voice input simulation',
      description: 'Transcribing sample prompt locally…',
      tone: 'info',
    });
    window.setTimeout(() => {
      setValue((prev) =>
        prev
          ? `${prev} Summarize the key architecture recommendations.`
          : 'Summarize the key architecture recommendations for a scalable FastAPI agent backend.'
      );
      setVoiceActive(false);
      window.setTimeout(adjustHeight, 10);
    }, 1000);
  };

  const renderFileIcon = (fileType?: Attachment['fileType']) => {
    if (fileType === 'CSV' || fileType === 'XLSX') {
      return <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400 shrink-0" />;
    }
    return <FileText className="h-3.5 w-3.5 text-[#EBB43B] shrink-0" />;
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-3 pb-3 pt-2 sm:px-6 sm:pb-5 shrink-0 safe-bottom">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
          setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void processFiles(e.dataTransfer.files);
        }}
        className={cn(
          'relative rounded-2xl border bg-[#121215] p-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.35)] transition-colors',
          isDragging
            ? 'border-[#EBB43B]/60 bg-[#18181c]'
            : 'border-white/[0.1] focus-within:border-white/[0.22]'
        )}
      >
        {/* Drag-and-drop overlay */}
        {isDragging && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#EBB43B]/60 bg-[#0d0d10]/90 backdrop-blur-xs">
            <Upload className="h-5 w-5 text-[#EBB43B]" />
            <p className="mt-1.5 text-xs font-medium text-[#F4F3EE]">
              Drop PDF, DOCX, TXT, CSV, or XLSX files to analyze
            </p>
          </div>
        )}

        {/* Attachments strip with progress, type, size, status & remove button */}
        {attachments.length > 0 && (
          <div className="mb-2 flex flex-col gap-1.5 px-1">
            {attachments.map((file) => (
              <div
                key={file.id}
                className={cn(
                  'rounded-lg border px-2.5 py-2 text-[11px] transition-colors',
                  file.status === 'error'
                    ? 'border-red-500/30 bg-red-500/[0.07]'
                    : file.status === 'ready'
                    ? 'border-white/[0.1] bg-white/[0.035]'
                    : 'border-white/[0.08] bg-white/[0.02]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {file.status === 'uploading' || file.status === 'processing' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#EBB43B] shrink-0" />
                    ) : file.status === 'error' ? (
                      <AlertCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />
                    ) : (
                      renderFileIcon(file.fileType)
                    )}
                    <span className="truncate font-medium text-zinc-100">{file.name}</span>
                    {file.fileType && (
                      <span className="rounded border border-white/[0.09] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9.5px] text-zinc-400 shrink-0">
                        {file.fileType}
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-zinc-500 shrink-0">
                      {formatAttachmentSize(file.size)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {file.status === 'ready' && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        Ready
                      </span>
                    )}
                    {file.status === 'uploading' && (
                      <span className="font-mono text-[10px] text-[#EBB43B]">
                        {file.progress ?? 0}%
                      </span>
                    )}
                    {file.status === 'processing' && (
                      <span className="text-[10px] text-[#EBB43B]">Extracting…</span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(file)}
                      className="rounded p-0.5 text-zinc-500 hover:bg-white/[0.08] hover:text-zinc-200 cursor-pointer"
                      aria-label={`Remove ${file.name}`}
                      title="Remove attachment"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Real upload progress bar */}
                {(file.status === 'uploading' || file.status === 'processing') && (
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className="h-full rounded-full bg-[#EBB43B] transition-all duration-200"
                      style={{ width: `${Math.max(6, file.progress ?? 0)}%` }}
                    />
                  </div>
                )}

                {file.status === 'error' && file.error && (
                  <p className="mt-1 text-[10.5px] text-red-300">{file.error}</p>
                )}

                {file.status === 'ready' && (file.pageCount || file.rowCount) && (
                  <p className="mt-0.5 text-[10px] text-zinc-500">
                    {file.pageCount ? `${file.pageCount} page(s) extracted` : ''}
                    {file.rowCount ? `${file.rowCount} data row(s) extracted` : ''}
                    {file.sheetNames && file.sheetNames.length > 0
                      ? ` · Sheets: ${file.sheetNames.join(', ')}`
                      : ''}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            adjustHeight();
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            placeholder ??
            (readyAttachments.length > 0
              ? `Ask ${selectedAgent.name} about your attached file(s)…`
              : `Ask ${selectedAgent.name} anything… or drop a file`)
          }
          className="max-h-40 min-h-[40px] w-full resize-none bg-transparent px-2.5 py-2 text-[13.5px] leading-relaxed text-[#F4F3EE] placeholder:text-zinc-500 focus:outline-none"
        />

        <div className="mt-1 flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.txt,.csv,.xlsx"
              className="hidden"
              onChange={(e) => {
                void processFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-200 cursor-pointer"
              title="Attach files (PDF, DOCX, TXT, CSV, XLSX)"
              aria-label="Attach files"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleVoice}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer',
                voiceActive
                  ? 'bg-[#EBB43B]/15 text-[#EBB43B] animate-pulse'
                  : 'text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200'
              )}
              title={voiceActive ? 'Listening (simulated)' : 'Voice input (simulated)'}
              aria-label="Voice input"
            >
              {voiceActive ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            {/* Clean minimal agent selector dropdown */}
            <div className="relative ml-1">
              <button
                type="button"
                onClick={() => {
                  setAgentOpen((o) => !o);
                  setModelOpen(false);
                }}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-white/[0.16] hover:text-[#F4F3EE] cursor-pointer"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#EBB43B]" />
                <span>{selectedAgent.shortName}</span>
                <ChevronDown className="h-3 w-3 text-zinc-500" />
              </button>

              {agentOpen && (
                <div
                  className="absolute bottom-full left-0 z-30 mb-2 w-56 rounded-xl border border-white/[0.1] bg-[#141417] p-1.5 shadow-2xl"
                  onMouseLeave={() => setAgentOpen(false)}
                >
                  <p className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    Active Agent
                  </p>
                  {AGENTS.map((ag) => (
                    <button
                      key={ag.id}
                      type="button"
                      onClick={() => {
                        setActiveAgentId(ag.id);
                        setAgentOpen(false);
                      }}
                      className={cn(
                        'flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left transition-colors cursor-pointer',
                        ag.id === activeAgentId
                          ? 'bg-white/[0.09] text-[#F4F3EE]'
                          : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100'
                      )}
                    >
                      <span className="text-xs font-medium">{ag.name}</span>
                      <span className="truncate text-[10px] text-zinc-500">{ag.description}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Model selector */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setModelOpen((o) => !o);
                  setAgentOpen(false);
                }}
                className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11.5px] font-medium text-zinc-400 transition-colors hover:bg-white/[0.05] hover:text-[#F4F3EE] cursor-pointer"
              >
                <span className="truncate max-w-[88px] sm:max-w-[125px]">{selectedModel.name}</span>
                <ChevronDown className="h-3 w-3 text-zinc-500" />
              </button>

              {modelOpen && (
                <div
                  className="absolute bottom-full right-0 z-30 mb-2 w-60 rounded-xl border border-white/[0.1] bg-[#141417] p-1.5 shadow-2xl"
                  onMouseLeave={() => setModelOpen(false)}
                >
                  <p className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    Gemini Models Only (Live)
                  </p>
                  {MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setActiveModelId(m.id);
                        setModelOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer',
                        m.id === activeModelId
                          ? 'bg-white/[0.09] text-[#F4F3EE]'
                          : 'text-zinc-300 hover:bg-white/[0.05]'
                      )}
                    >
                      <div>
                        <p className="text-xs font-medium">{m.name}</p>
                        <p className="text-[10px] text-zinc-500">
                          {m.provider} · {m.contextWindow}
                        </p>
                      </div>
                      <span className="text-[10px] text-zinc-500">{m.speed}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {isGenerating ? (
              <button
                type="button"
                onClick={stopGeneration}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/30 bg-red-500/12 text-red-300 hover:bg-red-500/20 transition-colors cursor-pointer"
                title="Stop generation"
                aria-label="Stop generation"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={hasUploadingFiles || (!value.trim() && readyAttachments.length === 0)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F4F3EE] text-[#0A0A0B] transition-all hover:bg-white disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                title={hasUploadingFiles ? 'Waiting for file upload…' : 'Send message'}
                aria-label="Send message"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-[10.5px] text-zinc-600">
        Supports PDF, DOCX, TXT, CSV &amp; XLSX (max 10 MB) · Live FastAPI + Gemini analysis
      </p>
    </div>
  );
}
