import { NextResponse } from 'next/server';
import { parseBearer, parseEventInput } from '@/lib/ingest';
import { isValidAgentTokenShape } from '@/lib/tokens';
import { createAnonClient } from '@/lib/supabase/anon';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/ingest/event — agent mengirim event keamanan. Body: { severity, kind, message }. */
export async function POST(req: Request) {
  const token = parseBearer(req.headers.get('authorization'));
  if (!token || !isValidAgentTokenShape(token)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: 'body bukan JSON valid' }, { status: 400 });
  }
  const parsed = parseEventInput(json);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const { severity, kind, message } = parsed.value;
  const { data, error } = await createAnonClient().rpc('ingest_event', {
    p_token: token,
    p_severity: severity,
    p_kind: kind,
    p_message: message,
  });
  if (error) {
    if (error.code === '28000') return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, event_id: data }, { status: 201 });
}
