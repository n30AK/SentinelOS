'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useCallback, useEffect, useState, type FormEvent } from 'react';
import { createClient } from '@/lib/supabase/browser';
import { deriveHostStatus, toSeverity } from '@/lib/severity';
import { generateAgentToken, hashAgentToken } from '@/lib/tokens';
import { parseEventInput } from '@/lib/ingest';
import { SeverityBar, TokenBanner } from '@/app/components';

type HostRow = { id: string; name: string; hostname: string | null; last_seen_at: string | null };
type EventRow = { id: number; severity: string; kind: string; message: string; created_at: string; acknowledged_at: string | null };

export default function HostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [host, setHost] = useState<HostRow | null>(null);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [testSeverity, setTestSeverity] = useState('warning');
  const [testKind, setTestKind] = useState('test_event');
  const [testMessage, setTestMessage] = useState('Event uji dari dashboard');
  const [origin, setOrigin] = useState('https://<domain-sentinelos>');

  useEffect(() => setOrigin(window.location.origin), []);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.replace('/login?reason=no-session');
      return;
    }
    const { data: h, error: hostError } = await supabase
      .from('hosts').select('id, name, hostname, last_seen_at').eq('id', id).maybeSingle();
    if (hostError) {
      setError(`Gagal memuat host: ${hostError.message}`);
      return;
    }
    if (!h) {
      setNotFound(true);
      return;
    }
    const { data: e } = await supabase
      .from('events').select('id, severity, kind, message, created_at, acknowledged_at')
      .eq('host_id', id).order('created_at', { ascending: false }).limit(100);
    setHost(h as HostRow);
    setEvents((e ?? []) as EventRow[]);
    setNow(new Date());
  }, [id, router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onRotate() {
    setError(null);
    const token = generateAgentToken();
    const { data, error: updateError } = await createClient()
      .from('hosts')
      .update({ token_hash: await hashAgentToken(token) })
      .eq('id', id)
      .select('id')
      .maybeSingle();
    if (updateError || !data) {
      setError(`Gagal memperbarui token: ${updateError?.message ?? 'host tidak ditemukan'}`);
      return;
    }
    setNewToken(token);
  }

  async function onSendTestEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const parsed = parseEventInput({ severity: testSeverity, kind: testKind, message: testMessage });
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.replace('/login?reason=no-session');
      return;
    }
    const { error: insertError } = await supabase.from('events').insert({
      host_id: id,
      owner_id: session.user.id,
      severity: parsed.value.severity,
      kind: parsed.value.kind,
      message: parsed.value.message,
    });
    if (insertError) {
      setError(`Gagal mengirim event uji: ${insertError.message}`);
      return;
    }
    setNotice('Event uji tersimpan.');
    await load();
  }

  async function onTestHeartbeat() {
    setError(null);
    setNotice(null);
    const { data, error: hbError } = await createClient()
      .from('hosts')
      .update({ last_seen_at: new Date().toISOString(), status: 'online' })
      .eq('id', id)
      .select('id')
      .maybeSingle();
    if (hbError || !data) {
      setError(`Gagal mengirim heartbeat uji: ${hbError?.message ?? 'host tidak ditemukan'}`);
      return;
    }
    setNotice('Heartbeat uji tercatat. Status host sekarang online.');
    await load();
  }

  if (notFound) return <p>Host tidak ditemukan. <Link href="/">Kembali</Link></p>;
  if (!host) return <p>Memuat…</p>;

  const seen = host.last_seen_at ? new Date(host.last_seen_at) : null;
  const exampleToken = newToken ?? '<TOKEN>';

  return (
    <div style={{ display: 'grid', gap: '2rem' }}>
      <Link href="/">← Kembali</Link>
      <header>
        <h1 style={{ margin: 0 }}>{host.name}</h1>
        <p>
          {host.hostname ?? 'Tanpa hostname'} · status: <strong>{now ? deriveHostStatus(seen, now) : '—'}</strong> ·
          terakhir terlihat: {seen ? seen.toLocaleString('id-ID') : '—'}
        </p>
      </header>

      {error && <p role="alert" style={{ color: '#ff8a8a' }}>{error}</p>}
      {notice && <p role="status" style={{ color: '#8fd694' }}>{notice}</p>}

      <section style={{ display: 'grid', gap: '0.75rem' }}>
        <h2>Kirim uji</h2>
        <p style={{ margin: 0 }}>Mengirim data uji langsung dari dashboard, tanpa agent.</p>
        <button type="button" onClick={onTestHeartbeat}>Tandai online (heartbeat uji)</button>
        <form onSubmit={onSendTestEvent} style={{ display: 'grid', gap: '0.5rem', maxWidth: 480 }}>
          <label>Severity
            <select value={testSeverity} onChange={(e) => setTestSeverity(e.target.value)} style={{ marginLeft: 8 }}>
              <option value="info">info</option>
              <option value="warning">warning</option>
              <option value="critical">critical</option>
            </select>
          </label>
          <label>Kind<input value={testKind} onChange={(e) => setTestKind(e.target.value)} maxLength={60} style={{ width: '100%' }} /></label>
          <label>Pesan<input value={testMessage} onChange={(e) => setTestMessage(e.target.value)} maxLength={2000} style={{ width: '100%' }} /></label>
          <div><button type="submit">Kirim event uji</button></div>
        </form>
      </section>

      <section style={{ display: 'grid', gap: '0.75rem' }}>
        <h2>Token agent</h2>
        {newToken ? (
          <TokenBanner title="Token baru" token={newToken} onDismiss={() => setNewToken(null)} />
        ) : (
          <p>Token tersimpan dalam bentuk hash dan tidak bisa ditampilkan lagi. Buat token baru jika diperlukan.</p>
        )}
        <div>
          <button type="button" onClick={onRotate}>Buat token baru</button>
        </div>
        <details>
          <summary>Contoh penggunaan agent</summary>
          <pre style={{ overflowX: 'auto' }}>{`curl -X POST ${origin}/api/ingest/heartbeat \\
  -H "Authorization: Bearer ${exampleToken}"

curl -X POST ${origin}/api/ingest/event \\
  -H "Authorization: Bearer ${exampleToken}" \\
  -H "Content-Type: application/json" \\
  -d '{"severity":"warning","kind":"login_failed","message":"5 percobaan gagal"}'`}</pre>
        </details>
      </section>

      <section>
        <h2>Event ({events.length})</h2>
        {events.length === 0 ? <p>Belum ada event.</p> : (
          <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '0.5rem' }}>
            {events.map((ev) => (
              <li key={ev.id}>
                <SeverityBar severity={toSeverity(ev.severity)} />
                <strong>[{ev.severity}] {ev.kind}</strong>{ev.acknowledged_at ? ' (dibaca)' : ''}
                <div>{ev.message}</div>
                <small>{new Date(ev.created_at).toLocaleString('id-ID')}</small>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
