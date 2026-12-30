import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

const hasValidUrl = /^https?:\/\/.+/i.test(supabaseUrl);

/**
 * True when both VITE_SUPABASE_URL (http/https) and VITE_SUPABASE_ANON_KEY
 * are configured in the project root `.env` file.
 * Only use the public anon / publishable key here — never use service_role in frontend code.
 */
export const isSupabaseConfigured = hasValidUrl && supabaseAnonKey.length > 0;

if (!isSupabaseConfigured && import.meta.env.DEV) {
  console.warn(
    'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to the project root .env file and restart Vite.'
  );
}

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

/**
 * Returns the initialized Supabase client or throws a clear configuration error
 * when called before `.env` credentials are supplied.
 */
export function getSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the root .env file.'
    );
  }
  return supabase;
}
