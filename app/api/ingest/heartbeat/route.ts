import { NextResponse } from 'next/server';
import { parseBearer } from '@/lib/ingest';
import { isValidAgentTokenShape } from '@/lib/tokens';
import { createAnonClient } from '@/lib/supabase/anon';
import { EVENT_LIMIT, HEARTBEAT_LIMIT, IP_LIMIT, clientIp, tooManyRequests, withinRateLimit } from '@/lib/rate-limit';
import { hashAgentToken } from '@/lib/tokens';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/ingest/heartbeat — agent mengirim sinyal hidup. */
export async function POST(req: Request) {
  const token = parseBearer(req.headers.get('authorization'));
  if (!token || !isValidAgentTokenShape(token)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const client = createAnonClient();
  // Batas per alamat IP (melindungi dari tebakan token) dan per token agent.
  if (!(await withinRateLimit(client, `ip:${clientIp(req.headers)}`, IP_LIMIT))) return tooManyRequests();
  if (!(await withinRateLimit(client, `agent:${await hashAgentToken(token)}`, HEARTBEAT_LIMIT))) return tooManyRequests();

  const { data, error } = await client.rpc('ingest_heartbeat', { p_token: token });
  if (error) {
    if (error.code === '28000') return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, host_id: data }, { status: 200 });
}
