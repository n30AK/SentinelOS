import type { SupabaseClient } from '@supabase/supabase-js';

export const IP_LIMIT = { limit: 300, windowSeconds: 60 };
export const HEARTBEAT_LIMIT = { limit: 30, windowSeconds: 60 };
export const EVENT_LIMIT = { limit: 120, windowSeconds: 60 };

/** Mengambil alamat klien dari header proxy. Mengembalikan 'unknown' bila tidak ada. */
export function clientIp(headers: Headers): string {
  const fwd = headers.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first.slice(0, 100);
  }
  return headers.get('x-real-ip')?.trim().slice(0, 100) || 'unknown';
}

/**
 * Memeriksa batas permintaan lewat fungsi ingest_rate_check di database.
 * Gagal terbuka: bila penghitung tidak bisa diakses, permintaan tetap diterima
 * agar telemetri tidak hilang. Kegagalan dicatat di log server.
 */
export async function withinRateLimit(
  client: SupabaseClient,
  key: string,
  cfg: { limit: number; windowSeconds: number },
): Promise<boolean> {
  const { data, error } = await client.rpc('ingest_rate_check', {
    p_key: key,
    p_limit: cfg.limit,
    p_window_seconds: cfg.windowSeconds,
  });
  if (error) {
    console.error('rate limit check failed, allowing request', error.code);
    return true;
  }
  return data === true;
}

export function tooManyRequests() {
  return new Response(JSON.stringify({ error: 'too many requests' }), {
    status: 429,
    headers: { 'content-type': 'application/json', 'retry-after': '60' },
  });
}
