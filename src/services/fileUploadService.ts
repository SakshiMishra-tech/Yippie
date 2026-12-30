import { buildApiUrl } from './apiClient';
import { getSupabaseClient } from '@/lib/supabase';

export const ACCEPTED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.csv', '.xlsx'] as const;
export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface UploadedFileRecord {
  id: string;
  user_id: string;
  conversation_id: string | null;
  filename: string;
  file_type: 'PDF' | 'DOCX' | 'TXT' | 'CSV' | 'XLSX';
  size_bytes: number;
  extracted_chars: number;
  page_count: number | null;
  row_count: number | null;
  sheet_names: string[];
  preview: string;
  truncated: boolean;
  status: 'processed';
  created_at: string;
}

export interface UploadFileResponse {
  success: boolean;
  file: UploadedFileRecord;
  extracted_text: string;
  storage_persisted: boolean;
  db_persisted: boolean;
  setup_note: string | null;
}

export function formatAttachmentSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getFileTypeLabel(filename: string): 'PDF' | 'DOCX' | 'TXT' | 'CSV' | 'XLSX' | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) return 'PDF';
  if (lower.endsWith('.docx')) return 'DOCX';
  if (lower.endsWith('.txt')) return 'TXT';
  if (lower.endsWith('.csv')) return 'CSV';
  if (lower.endsWith('.xlsx')) return 'XLSX';
  return null;
}

export function validateAttachmentFile(file: File): string | null {
  if (!getFileTypeLabel(file.name)) {
    return `Unsupported file type. Supported formats: PDF, DOCX, TXT, CSV, XLSX.`;
  }
  if (file.size <= 0) {
    return `"${file.name}" is empty.`;
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return `"${file.name}" exceeds the 10 MB upload limit.`;
  }
  return null;
}

async function getAccessToken(): Promise<string> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.getSession();
  if (error || !data.session?.access_token) {
    throw new Error('Please sign in to upload and analyze files.');
  }
  return data.session.access_token;
}

/**
 * Upload file to FastAPI POST /files/upload with real byte-level progress via XMLHttpRequest.
 * Sends the authenticated Supabase JWT in Authorization header.
 */
export async function uploadFileWithProgress(params: {
  file: File;
  conversationId: string | null;
  onProgress: (percent: number, stage: 'uploading' | 'processing') => void;
}): Promise<UploadFileResponse> {
  const token = await getAccessToken();
  const endpoint = buildApiUrl('/files/upload');

  const formData = new FormData();
  formData.append('file', params.file);
  if (params.conversationId) {
    formData.append('conversation_id', params.conversationId);
  }

  return new Promise<UploadFileResponse>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      const pct = Math.min(95, Math.round((event.loaded / event.total) * 95));
      params.onProgress(pct, pct >= 95 ? 'processing' : 'uploading');
    };

    xhr.upload.onload = () => {
      params.onProgress(96, 'processing');
    };

    xhr.onerror = () => {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'this origin';
      reject(
        new Error(
          `Cannot reach ${endpoint} from ${origin}. Verify FastAPI is running and allows CORS.`
        )
      );
    };

    xhr.ontimeout = () => {
      reject(new Error('File upload timed out. Try a smaller file or check backend status.'));
    };

    xhr.timeout = 60000;

    xhr.onload = () => {
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(xhr.responseText) as Record<string, unknown>;
      } catch {
        reject(new Error(`Invalid JSON response from server (HTTP ${xhr.status}).`));
        return;
      }

      if (xhr.status < 200 || xhr.status >= 300) {
        const detail =
          typeof parsed?.detail === 'string' && parsed.detail.trim()
            ? parsed.detail.trim()
            : `Upload failed (HTTP ${xhr.status}).`;
        reject(new Error(detail));
        return;
      }

      if (!parsed || parsed.success !== true) {
        reject(new Error('File upload did not succeed.'));
        return;
      }

      params.onProgress(100, 'processing');
      resolve(parsed as unknown as UploadFileResponse);
    };

    xhr.send(formData);
  });
}

export async function listUploadedFiles(conversationId?: string): Promise<UploadedFileRecord[]> {
  const token = await getAccessToken();
  const query = conversationId
    ? `?conversation_id=${encodeURIComponent(conversationId)}`
    : '';
  const endpoint = buildApiUrl(`/files${query}`);
  const response = await fetch(endpoint, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(
      typeof data?.detail === 'string' ? data.detail : `Failed to list files (HTTP ${response.status}).`
    );
  }
  const body = (await response.json()) as { files?: UploadedFileRecord[] };
  return Array.isArray(body.files) ? body.files : [];
}

export async function deleteUploadedFile(fileId: string): Promise<void> {
  const token = await getAccessToken();
  const endpoint = buildApiUrl(`/files/${encodeURIComponent(fileId)}`);
  const response = await fetch(endpoint, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(
      typeof data?.detail === 'string' ? data.detail : `Failed to delete file (HTTP ${response.status}).`
    );
  }
}
