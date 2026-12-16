import { beforeEach, describe, expect, it, vi } from 'vitest';

// Klien Supabase palsu: setiap pemanggilan rpc dicatat dan hasilnya diatur per test.
const rpc = vi.fn();
vi.mock('@/lib/supabase/anon', () => ({ createAnonClient: () => ({ rpc }) }));

import { POST as heartbeat } from '@/app/api/ingest/heartbeat/route';
import { POST as event } from '@/app/api/ingest/event/route';
import { generateAgentToken } from '@/lib/tokens';

function req(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const validEvent = { severity: 'warning', kind: 'login_failed', message: '5 percobaan gagal' };

describe('ingest routes', () => {
  beforeEach(() => {
    rpc.mockReset();
  });

  it('heartbeat: token tidak valid ditolak 401 tanpa menyentuh database', async () => {
    const res = await heartbeat(req('/api/ingest/heartbeat', undefined, { authorization: 'Bearer salah' }));
    expect(res.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('heartbeat: token valid dan dalam batas mengembalikan 200', async () => {
    const token = generateAgentToken();
    rpc.mockImplementation(async (name: string) =>
      name === 'ingest_rate_check' ? { data: true, error: null } : { data: 'host-1', error: null });
    const res = await heartbeat(req('/api/ingest/heartbeat', undefined, { authorization: `Bearer ${token}`, 'x-forwarded-for': '10.0.0.1' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, host_id: 'host-1' });
  });

  it('heartbeat: melebihi batas token mengembalikan 429 dengan Retry-After', async () => {
    const token = generateAgentToken();
    rpc.mockImplementation(async (name: string, args: { p_key?: string }) =>
      name === 'ingest_rate_check' && args.p_key?.startsWith('ip:') ? { data: true, error: null } : { data: false, error: null });
    const res = await heartbeat(req('/api/ingest/heartbeat', undefined, { authorization: `Bearer ${token}` }));
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('60');
    expect(rpc.mock.calls.some(([n]) => n === 'ingest_heartbeat')).toBe(false);
  });

  it('event: melebihi batas IP mengembalikan 429', async () => {
    const token = generateAgentToken();
    rpc.mockResolvedValue({ data: false, error: null });
    const res = await event(req('/api/ingest/event', validEvent, { authorization: `Bearer ${token}`, 'x-forwarded-for': '203.0.113.9' }));
    expect(res.status).toBe(429);
    expect(rpc.mock.calls[0][1]).toMatchObject({ p_key: 'ip:203.0.113.9' });
  });

  it('event: kegagalan penghitung tidak menghalangi event (gagal terbuka)', async () => {
    const token = generateAgentToken();
    rpc.mockImplementation(async (name: string) =>
      name === 'ingest_rate_check' ? { data: null, error: { code: 'XX000' } } : { data: 42, error: null });
    const res = await event(req('/api/ingest/event', validEvent, { authorization: `Bearer ${token}` }));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true, event_id: 42 });
  });

  it('event: payload tidak valid ditolak 400 tanpa menulis event', async () => {
    const token = generateAgentToken();
    rpc.mockResolvedValue({ data: true, error: null });
    const res = await event(req('/api/ingest/event', { severity: 'fatal' }, { authorization: `Bearer ${token}` }));
    expect(res.status).toBe(400);
    expect(rpc.mock.calls.some(([n]) => n === 'ingest_event')).toBe(false);
  });
});
