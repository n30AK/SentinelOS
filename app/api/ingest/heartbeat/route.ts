import { NextResponse } from 'next/server';
import { parseBearer } from '@/lib/ingest';
import { isValidAgentTokenShape } from '@/lib/tokens';
import { createAnonClient } from '@/lib/supabase/anon';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/ingest/heartbeat — agent mengirim sinyal hidup. */
export async function POST(req: Request) {
  const token = parseBearer(req.headers.get('authorization'));
  if (!token || !isValidAgentTokenShape(token)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const { data, error } = await createAnonClient().rpc('ingest_heartbeat', { p_token: token });
  if (error) {
    if (error.code === '28000') return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, host_id: data }, { status: 200 });
}
