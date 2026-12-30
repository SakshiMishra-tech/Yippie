import type { DocumentItem, DocumentQA } from '@/types';
import { API_CONFIG } from './apiClient';

/**
 * FastAPI-Ready Document Intelligence Service (Local Mock Adapter)
 * Replace the mock branches with multipart POST /documents/upload and
 * POST /documents/{id}/query when connecting the backend.
 */

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function createDocumentFromFile(file: File): Promise<DocumentItem> {
  const ext = file.name.split('.').pop()?.toUpperCase();
  const format: DocumentItem['format'] =
    ext === 'DOCX' ? 'DOCX' : ext === 'TXT' ? 'TXT' : ext === 'MD' ? 'MD' : 'PDF';
  const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  let rawTextPreview: string | undefined;
  let previewUrl: string | undefined;

  if (format === 'TXT' || format === 'MD' || file.type.startsWith('text/')) {
    try {
      const text = await file.text();
      rawTextPreview = text.slice(0, 6000);
    } catch {
      rawTextPreview = undefined;
    }
  } else if (format === 'PDF' || file.type === 'application/pdf') {
    try {
      previewUrl = URL.createObjectURL(file);
    } catch {
      previewUrl = undefined;
    }
  }

  const wordEstimate = rawTextPreview
    ? Math.max(1, rawTextPreview.trim().split(/\s+/).length)
    : Math.max(180, Math.round(file.size / 14));

  const sections = rawTextPreview
    ? [
        {
          heading: 'Live File Content Preview',
          content: rawTextPreview.slice(0, 1200) + (rawTextPreview.length > 1200 ? '…' : ''),
        },
      ]
    : [
        {
          heading: 'Extracted Metadata Preview',
          content: `File "${file.name}" (${formatFileSize(file.size)}) was registered locally in browser memory. Connect FastAPI + OCR/parser workers to extract full multi-page text and tables.`,
        },
      ];

  return {
    id,
    name: file.name,
    format,
    sizeBytes: file.size,
    sizeLabel: formatFileSize(file.size),
    status: 'indexing',
    processingStage: 'queued',
    uploadedAt: 'Just now',
    pages: Math.max(1, Math.round(file.size / 65000)),
    wordCount: wordEstimate,
    chunks: Math.max(2, Math.round(wordEstimate / 140)),
    tags: ['Uploaded', format],
    summary: `*(Simulated Frontend Ingestion)* Registered **${file.name}** locally for preview and demo Q&A. Ready to route through \`${API_CONFIG.baseUrl}/documents/ingest\`.`,
    keyInsights: [
      `Detected ${format} document (${formatFileSize(file.size)}) with ~${wordEstimate.toLocaleString()} words.`,
      rawTextPreview
        ? 'Inline text preview extracted directly in the browser.'
        : previewUrl
        ? 'Embedded browser PDF preview generated for this session.'
        : 'Metadata indexed; backend parser required for DOCX text body.',
      'Ready for simulated grounded Q&A inside this workspace.',
    ],
    previewSections: sections,
    rawTextPreview,
    previewUrl,
  };
}

export function simulateDocumentProcessing(
  onStage: (stage: NonNullable<DocumentItem['processingStage']>) => void,
  onComplete: () => void
): () => void {
  const timers: number[] = [];
  onStage('parsing');
  timers.push(window.setTimeout(() => onStage('chunking'), 650));
  timers.push(
    window.setTimeout(() => {
      onStage('ready');
      onComplete();
    }, 1500)
  );
  return () => timers.forEach((t) => window.clearTimeout(t));
}

export function generateMockDocumentQA(doc: DocumentItem, question: string): DocumentQA {
  const lower = question.toLowerCase();
  let answer = '';
  let citation = `${doc.name} · Section 1 (Demo Citation)`;

  if (doc.rawTextPreview && lower.includes('summary')) {
    answer = `*(Demo Answer)* Opening excerpt of **${doc.name}**: "${doc.rawTextPreview
      .slice(0, 220)
      .replace(/\s+/g, ' ')
      .trim()}…" — Full semantic summarization activates once connected to the FastAPI backend.`;
    citation = `${doc.name} · Lines 1–12`;
  } else if (lower.includes('size') || lower.includes('page') || lower.includes('word')) {
    answer = `*(Demo Metadata)* **${doc.name}** is a **${doc.format}** file (${doc.sizeLabel}) with approximately **${doc.pages} page(s)**, **${doc.wordCount.toLocaleString()} words**, and **${doc.chunks} simulated chunks**.`;
    citation = `${doc.name} · File Telemetry`;
  } else if (lower.includes('insight') || lower.includes('key') || lower.includes('takeaway')) {
    answer = `*(Demo Answer)* Key indexed highlights from **${doc.name}**: ${doc.keyInsights.join(' ')}`;
    citation = `${doc.name} · Extracted Insights`;
  } else {
    answer = `*(Simulated Grounded Q&A)* Based on **${doc.name}**'s preview index: ${
      doc.keyInsights[0] ?? 'Structured metadata is ready for analysis.'
    } No external LLM call was executed — connect FastAPI RAG endpoints for real semantic retrieval.`;
  }

  return {
    id: `qa-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    documentId: doc.id,
    question,
    answer,
    citation,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}
