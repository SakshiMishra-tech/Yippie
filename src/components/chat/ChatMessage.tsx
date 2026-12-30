import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Paperclip,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { AGENTS } from '@/data/mockData';
import { formatAttachmentSize } from '@/services/fileUploadService';
import { MarkdownRenderer } from './MarkdownRenderer';
import { cn } from '@/components/ui/cn';
import type { ChatMessage as ChatMessageType, FeedbackType } from '@/types';

interface ChatMessageProps {
  message: ChatMessageType;
  isLastAssistant: boolean;
  onRegenerate?: () => void;
  onFeedback?: (feedback: FeedbackType) => void;
}

export function ChatMessage({
  message,
  isLastAssistant,
  onRegenerate,
  onFeedback,
}: ChatMessageProps) {
  const [copied, setCopied] = useState(false);

  const isUser = message.role === 'user';
  const agent = AGENTS.find((a) => a.id === message.agentId) ?? AGENTS[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (isUser) {
    return (
      <div className="group flex justify-end animate-fade-in-up">
        <div className="max-w-[90%] sm:max-w-[74%]">
          <div className="rounded-2xl rounded-br-sm border border-white/[0.12] bg-white/[0.06] px-4 py-3 text-[13.5px] leading-relaxed text-zinc-100 shadow-sm">
            <p className="whitespace-pre-wrap">{message.content}</p>
            {message.attachments && message.attachments.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {message.attachments.map((file) => (
                  <span
                    key={file.id}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.12] bg-black/25 px-2 py-1 text-[11px] text-[#F4F3EE]"
                  >
                    <Paperclip className="h-3 w-3 shrink-0 text-zinc-400" />
                    {file.fileType && (
                      <span className="rounded bg-white/[0.08] px-1 py-0.5 font-mono text-[9px] uppercase text-zinc-300">
                        {file.fileType}
                      </span>
                    )}
                    <span className="truncate max-w-[180px]">{file.name}</span>
                    {typeof file.size === 'number' && file.size > 0 && (
                      <span className="font-mono text-[10px] text-zinc-400">
                        {formatAttachmentSize(file.size)}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="mt-1 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="sm:opacity-0 sm:group-hover:opacity-100 inline-flex items-center gap-1 rounded px-1 py-0.5 text-[10px] text-zinc-500 transition-opacity hover:text-zinc-200 cursor-pointer"
              aria-label="Copy message"
            >
              {copied ? <Check className="h-2.5 w-2.5 text-emerald-400" /> : <Copy className="h-2.5 w-2.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <p className="font-mono text-[10px] text-zinc-500">You · {message.timestamp}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 animate-fade-in-up">
      <div
        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.1]"
        style={{ backgroundColor: agent.accentBg, color: agent.accent }}
        title={agent.name}
      >
        <Sparkles className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1 max-w-full sm:max-w-[88%]">
        <div className="mb-1.5 flex items-center gap-2 text-[11px]">
          <span className="font-semibold text-zinc-200">{agent.name}</span>
          <span className="rounded bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
            {message.modelId ?? 'gemini-3.5-flash-lite'}
          </span>
          <span className="font-mono text-[10px] text-zinc-600">{message.timestamp}</span>
        </div>

        <div
          className={cn(
            'rounded-xl border px-4 py-3.5',
            message.isError
              ? 'border-red-500/30 bg-red-500/[0.06]'
              : 'border-white/[0.07] bg-[#101016]/90'
          )}
        >
          {message.isError ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{message.content}</span>
              </div>
              {onRegenerate && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="inline-flex items-center gap-1 rounded-md border border-red-500/30 bg-red-500/15 px-2.5 py-1 text-[11px] font-medium text-red-200 hover:bg-red-500/25 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </button>
              )}
            </div>
          ) : message.content ? (
            <div>
              <MarkdownRenderer content={message.content} />
              {message.isStreaming && (
                <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 bg-[#EBB43B] animate-blink-cursor" />
              )}
            </div>
          ) : (
            <div className="space-y-2 py-1">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                {message.agentId === 'research' ? (
                  <Globe className="h-3.5 w-3.5 animate-spin text-[#EBB43B] [animation-duration:3s]" />
                ) : (
                  <span className="flex gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#EBB43B] animate-pulse" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[#EBB43B] animate-pulse [animation-delay:150ms]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[#EBB43B] animate-pulse [animation-delay:300ms]" />
                  </span>
                )}
                <span>
                  {message.agentId === 'research'
                    ? 'Searching the web & analyzing sources with Gemini…'
                    : `${agent.name} is generating a live response via Gemini…`}
                </span>
              </div>
              <div className="space-y-1.5 pt-1">
                <div className="h-2.5 w-3/4 rounded bg-white/[0.05] animate-pulse" />
                <div className="h-2.5 w-1/2 rounded bg-white/[0.04] animate-pulse" />
              </div>
            </div>
          )}

          {/* Optional honest web search warning (e.g., missing TAVILY_API_KEY) */}
          {message.webSearchWarning && !message.isStreaming && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#EBB43B]/20 bg-[#EBB43B]/[0.06] px-2.5 py-2 text-[11px] text-[#EBB43B]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{message.webSearchWarning}</span>
            </div>
          )}

          {/* Real Clickable Web Source Citations */}
          {message.sources && message.sources.length > 0 && !message.isStreaming && (
            <div className="mt-3.5 border-t border-white/[0.06] pt-3 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Sources ({message.sources.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {message.sources.map((src, idx) => (
                  <a
                    key={`${src.url}-${idx}`}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    title={src.snippet || src.url}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300 transition-colors hover:border-white/[0.2] hover:bg-white/[0.07] hover:text-[#F4F3EE]"
                  >
                    <span className="font-mono text-[10px] text-[#EBB43B]">[{idx + 1}]</span>
                    <span className="truncate max-w-[180px]">{src.title}</span>
                    <span className="text-zinc-500">· {src.domain}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-zinc-500" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Action bar */}
        {!message.isStreaming && message.content && !message.isError && (
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-zinc-500 transition-colors hover:bg-white/[0.05] hover:text-zinc-200 cursor-pointer"
                title="Copy response"
                aria-label="Copy response"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>

              {isLastAssistant && onRegenerate && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-zinc-500 transition-colors hover:bg-white/[0.05] hover:text-zinc-200 cursor-pointer"
                  title="Regenerate response"
                  aria-label="Regenerate response"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Regenerate</span>
                </button>
              )}

              {onFeedback && (
                <>
                  <button
                    type="button"
                    onClick={() => onFeedback('like')}
                    className={cn(
                      'rounded-md p-1 transition-colors cursor-pointer',
                      message.feedback === 'like'
                        ? 'bg-emerald-500/12 text-emerald-400'
                        : 'text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-200'
                    )}
                    title="Helpful response"
                    aria-label="Helpful response"
                  >
                    <ThumbsUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onFeedback('dislike')}
                    className={cn(
                      'rounded-md p-1 transition-colors cursor-pointer',
                      message.feedback === 'dislike'
                        ? 'bg-red-500/12 text-red-400'
                        : 'text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-200'
                    )}
                    title="Needs improvement"
                    aria-label="Needs improvement"
                  >
                    <ThumbsDown className="h-3 w-3" />
                  </button>
                </>
              )}
            </div>

            {message.tokens && (
              <span className="font-mono text-[10px] text-zinc-600">
                {message.tokens} tokens
                {message.durationMs ? ` · ${(message.durationMs / 1000).toFixed(1)}s` : ''}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
