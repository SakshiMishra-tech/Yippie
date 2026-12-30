import { getSupabaseClient } from '@/lib/supabase';
import type { AgentId, ChatMessage, Conversation, ConversationGroup, ModelId } from '@/types';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface DbConversationRow {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface DbMessageRow {
  id: string;
  conversation_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export function isValidUuid(id: string | null | undefined): id is string {
  return typeof id === 'string' && UUID_REGEX.test(id);
}

export function deriveConversationGroup(isoTimestamp: string): ConversationGroup {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return 'Today';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

  if (target >= startOfToday) return 'Today';
  if (target >= startOfYesterday) return 'Yesterday';
  return 'Previous';
}

export function formatTimeLabel(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function mapDbConversation(
  row: DbConversationRow,
  agentId: AgentId = 'general',
  modelId: ModelId = 'gemini-3.5-flash-lite',
  messages: ChatMessage[] = []
): Conversation {
  return {
    id: row.id,
    title: row.title || 'New Conversation',
    group: deriveConversationGroup(row.updated_at || row.created_at),
    agentId,
    modelId,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messages,
  };
}

export function mapDbMessage(
  row: DbMessageRow,
  agentId: AgentId = 'general',
  modelId?: ModelId
): ChatMessage {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    timestamp: formatTimeLabel(row.created_at),
    agentId,
    modelId: row.role === 'assistant' ? modelId : undefined,
  };
}

export async function fetchUserConversations(
  userId: string,
  defaultAgentId: AgentId,
  defaultModelId: ModelId
): Promise<Conversation[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('conversations')
    .select('id, user_id, title, created_at, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to load conversations: ${error.message}`);
  }

  return ((data ?? []) as DbConversationRow[]).map((row) =>
    mapDbConversation(row, defaultAgentId, defaultModelId)
  );
}

export async function fetchConversationMessages(
  conversationId: string,
  userId: string,
  agentId: AgentId,
  modelId: ModelId
): Promise<ChatMessage[]> {
  if (!isValidUuid(conversationId)) {
    return [];
  }

  const client = getSupabaseClient();
  const { data, error } = await client
    .from('messages')
    .select('id, conversation_id, user_id, role, content, created_at')
    .eq('conversation_id', conversationId)
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Failed to load messages: ${error.message}`);
  }

  return ((data ?? []) as DbMessageRow[]).map((row) =>
    mapDbMessage(row, agentId, modelId)
  );
}

export async function createConversationRecord(
  userId: string,
  title: string,
  agentId: AgentId,
  modelId: ModelId
): Promise<Conversation> {
  const client = getSupabaseClient();
  const nowIso = new Date().toISOString();

  const { data, error } = await client
    .from('conversations')
    .insert({
      user_id: userId,
      title,
      created_at: nowIso,
      updated_at: nowIso,
    })
    .select('id, user_id, title, created_at, updated_at')
    .single();

  if (error || !data) {
    throw new Error(`Failed to create conversation: ${error?.message ?? 'No row returned'}`);
  }

  return mapDbConversation(data as DbConversationRow, agentId, modelId, []);
}

export async function saveMessageRecord(params: {
  conversationId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  agentId: AgentId;
  modelId?: ModelId;
}): Promise<ChatMessage> {
  if (!isValidUuid(params.conversationId)) {
    throw new Error('Cannot save message: invalid conversation UUID.');
  }

  const client = getSupabaseClient();
  const { data, error } = await client
    .from('messages')
    .insert({
      conversation_id: params.conversationId,
      user_id: params.userId,
      role: params.role,
      content: params.content,
    })
    .select('id, conversation_id, user_id, role, content, created_at')
    .single();

  if (error || !data) {
    throw new Error(`Failed to save message: ${error?.message ?? 'No row returned'}`);
  }

  return mapDbMessage(data as DbMessageRow, params.agentId, params.modelId);
}

export async function touchConversationUpdatedAt(
  conversationId: string,
  userId: string
): Promise<void> {
  if (!isValidUuid(conversationId)) return;

  const client = getSupabaseClient();
  const { error } = await client
    .from('conversations')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', conversationId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Failed to update conversation timestamp: ${error.message}`);
  }
}

export async function renameConversationRecord(
  conversationId: string,
  userId: string,
  title: string
): Promise<void> {
  if (!isValidUuid(conversationId)) {
    throw new Error('Cannot rename conversation: invalid UUID.');
  }

  const client = getSupabaseClient();
  const { error } = await client
    .from('conversations')
    .update({
      title,
      updated_at: new Date().toISOString(),
    })
    .eq('id', conversationId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Failed to rename conversation: ${error.message}`);
  }
}

export async function deleteConversationRecord(
  conversationId: string,
  userId: string
): Promise<void> {
  if (!isValidUuid(conversationId)) {
    throw new Error('Cannot delete conversation: invalid UUID.');
  }

  const client = getSupabaseClient();

  // Delete child messages first so deletion succeeds even without ON DELETE CASCADE
  const { error: msgError } = await client
    .from('messages')
    .delete()
    .eq('conversation_id', conversationId)
    .eq('user_id', userId);

  if (msgError) {
    throw new Error(`Failed to delete conversation messages: ${msgError.message}`);
  }

  const { error: convError } = await client
    .from('conversations')
    .delete()
    .eq('id', conversationId)
    .eq('user_id', userId);

  if (convError) {
    throw new Error(`Failed to delete conversation: ${convError.message}`);
  }
}
