import { describe, expect, it, vi } from 'vitest';
import { buildAlertPayload, notifyCritical } from '../lib/notify';

const crit = { severity: 'critical' as const, kind: 'ransomware', message: 'enkripsi terdeteksi' };
const warn = { severity: 'warning' as const, kind: 'login_failed', message: 'gagal' };
const okFetch = vi.fn(async () => new Response('ok', { status: 200 }));

describe('buildAlertPayload', () => {
  it('memuat id, severity, kind, pesan, dan waktu; memotong pesan panjang', () => {
    const p = buildAlertPayload(7, { ...crit, message: 'x'.repeat(900) }, new Date('2026-12-16T00:00:00Z'));
    expect(p).toEqual({ event_id: 7, severity: 'critical', kind: 'ransomware', message: 'x'.repeat(500), created_at: '2026-12-16T00:00:00.000Z' });
  });
});

describe('notifyCritical', () => {
  it('mengirim POST JSON untuk event critical', async () => {
    const f = vi.fn(async () => new Response('ok', { status: 200 }));
    const sent = await notifyCritical(9, crit, f as unknown as typeof fetch, 'https://hooks.example/a');
    expect(sent).toBe(true);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://hooks.example/a');
    expect(JSON.parse(init.body as string)).toMatchObject({ event_id: 9, severity: 'critical' });
  });
  it('tidak mengirim untuk severity selain critical', async () => {
    okFetch.mockClear();
    expect(await notifyCritical(1, warn, okFetch as unknown as typeof fetch, 'https://hooks.example/a')).toBe(false);
    expect(okFetch).not.toHaveBeenCalled();
  });
  it('tidak mengirim bila URL belum diatur', async () => {
    okFetch.mockClear();
    expect(await notifyCritical(1, crit, okFetch as unknown as typeof fetch, undefined)).toBe(false);
    expect(okFetch).not.toHaveBeenCalled();
  });
  it('kegagalan jaringan ditelan dan mengembalikan false', async () => {
    const failing = vi.fn(async () => { throw new TypeError('network down'); });
    expect(await notifyCritical(1, crit, failing as unknown as typeof fetch, 'https://hooks.example/a')).toBe(false);
  });
});
