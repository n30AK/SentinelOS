'use client';

import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Klien Supabase untuk browser. Sesi disimpan di localStorage (bukan cookie) karena
 * preview berjalan di dalam frame lintas-domain, yang sering memblokir cookie pihak ketiga.
 * RLS tetap membatasi data per pemilik.
 */
let client: SupabaseClient | null = null;

export function createClient(): SupabaseClient {
  if (!client) {
    client = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          storageKey: 'sentinelos-auth',
          storage: globalThis.localStorage,
        },
      },
    );
  }
  return client;
}
