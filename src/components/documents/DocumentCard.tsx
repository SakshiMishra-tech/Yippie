import { CheckCircle2, FileText, Loader2, Trash2 } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import type { DocumentItem } from '@/types';

interface DocumentCardProps {
  document: DocumentItem;
  selected?: boolean;
  onSelect: () => void;
  onDelete: () => void;
}

export function DocumentCard({ document, selected, onSelect, onDelete }: DocumentCardProps) {
  const formatColor =
    document.format === 'PDF'
      ? 'bg-rose-500/12 text-rose-300 border-rose-500/25'
      : document.format === 'DOCX'
      ? 'bg-blue-500/12 text-blue-300 border-blue-500/25'
      : 'bg-zinc-500/12 text-zinc-300 border-zinc-500/25';

  return (
    <div
      onClick={onSelect}
      className={cn(
        'group flex items-center gap-3 rounded-xl border p-3 transition-all cursor-pointer',
        selected
          ? 'border-white/[0.22] bg-white/[0.06]'
          : 'border-white/[0.07] bg-[#111117] hover:border-white/[0.15] hover:bg-[#15151d]'
      )}
    >
      <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border', formatColor)}>
        <FileText className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-zinc-100">{document.name}</p>
        <p className="mt-0.5 text-[10.5px] text-zinc-500">
          {document.sizeLabel} · {document.pages} pages · {document.uploadedAt}
        </p>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {document.status === 'processed' ? (
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
        ) : (
          <Loader2 className="h-4 w-4 animate-spin text-[#EBB43B]" />
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="hidden group-hover:flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:bg-white/[0.07] hover:text-red-400 cursor-pointer"
          title="Remove document"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
