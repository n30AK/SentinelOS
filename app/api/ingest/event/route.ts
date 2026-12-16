import { NextResponse } from 'next/server';
import { parseBearer, parseEventInput } from '@/lib/ingest';
import { isValidAgentTokenShape } from '@/lib/tokens';
import { createAnonClient } from '@/lib/supabase/anon';
import { EVENT_LIMIT, HEARTBEAT_LIMIT, IP_LIMIT, clientIp, tooManyRequests, withinRateLimit } from '@/lib/rate-limit';
import { hashAgentToken } from '@/lib/tokens';
import { notifyCritical } from '@/lib/notify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/ingest/event — agent mengirim event keamanan. Body: { severity, kind, message }. */
export async function POST(req: Request) {
  const token = parseBearer(req.headers.get('authorization'));
  if (!token || !isValidAgentTokenShape(token)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const client = createAnonClient();
  // Batas per alamat IP (melindungi dari tebakan token) dan per token agent.
  if (!(await withinRateLimit(client, `ip:${clientIp(req.headers)}`, IP_LIMIT))) return tooManyRequests();
  if (!(await withinRateLimit(client, `agent:${await hashAgentToken(token)}`, EVENT_LIMIT))) return tooManyRequests();

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: 'body bukan JSON valid' }, { status: 400 });
  }
  const parsed = parseEventInput(json);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const { severity, kind, message } = parsed.value;
  const { data, error } = await client.rpc('ingest_event', {
    p_token: token,
    p_severity: severity,
    p_kind: kind,
    p_message: message,
  });
  if (error) {
    if (error.code === '28000') return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
  // Notifikasi dijalankan tanpa menggagalkan respons; hasilnya tidak memengaruhi status ingestion.
  await notifyCritical(Number(data), parsed.value);
  return NextResponse.json({ ok: true, event_id: data }, { status: 201 });
}
