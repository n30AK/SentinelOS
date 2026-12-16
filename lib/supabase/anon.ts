import { createClient } from '@supabase/supabase-js';

/** Klien tanpa sesi pengguna, dipakai agent lewat endpoint ingestion (autentikasi memakai token agent). */
export function createAnonClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
