'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createClient } from '@/lib/supabase/browser';
import { deriveHostStatus, toSeverity } from '@/lib/severity';
import { generateAgentToken, hashAgentToken } from '@/lib/tokens';
import { SeverityBar, TokenBanner } from './components';

type HostRow = { id: string; name: string; hostname: string | null; last_seen_at: string | null };
type EventRow = { id: number; host_id: string; severity: string; kind: string; message: string; created_at: string };
type NewToken = { hostId: string; hostName: string; token: string };

export default function DashboardPage() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [hosts, setHosts] = useState<HostRow[]>([]);
  const [alerts, setAlerts] = useState<EventRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [now, setNow] = useState<Date | null>(null);
  const [newToken, setNewToken] = useState<NewToken | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.replace('/login?reason=no-session');
      return;
    }
    const [h, a, e] = await Promise.all([
      supabase.from('hosts').select('id, name, hostname, last_seen_at').order('created_at', { ascending: false }),
      supabase.from('events').select('id, host_id, severity, kind, message, created_at')
        .is('acknowledged_at', null).in('severity', ['warning', 'critical'])
        .order('created_at', { ascending: false }).limit(20),
      supabase.from('events').select('id, host_id, severity, kind, message, created_at')
        .order('created_at', { ascending: false }).limit(50),
    ]);
    const failed = h.error ?? a.error ?? e.error;
    if (failed) setError(`Gagal memuat data: ${failed.message}`);
    setHosts((h.data ?? []) as HostRow[]);
    setAlerts((a.data ?? []) as EventRow[]);
    setEvents((e.data ?? []) as EventRow[]);
    setNow(new Date());
    setLoaded(true);
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onAddHost(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = e.currentTarget;
    const fd = new FormData(form);
    const name = String(fd.get('name') ?? '').trim();
    const hostname = String(fd.get('hostname') ?? '').trim() || null;
    if (!name || name.length > 100) {
      setError('Nama host harus 1–100 karakter.');
      return;
    }
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.replace('/login');
      return;
    }
    const token = generateAgentToken();
    const { data, error: insertError } = await supabase
      .from('hosts')
      .insert({ name, hostname, owner_id: user.id, token_hash: await hashAgentToken(token) })
      .select('id, name')
      .single();
    if (insertError || !data) {
      setError(`Host gagal ditambahkan: ${insertError?.message ?? 'tidak diketahui'}`);
      return;
    }
    form.reset();
    setNewToken({ hostId: data.id, hostName: data.name, token });
    await load();
  }

  async function onAcknowledge(eventId: number) {
    setError(null);
    const { error: ackError } = await createClient()
      .from('events')
      .update({ acknowledged_at: new Date().toISOString() })
      .eq('id', eventId);
    if (ackError) setError(`Gagal menandai alert: ${ackError.message}`);
    else await load();
  }

  async function onSignOut() {
    await createClient().auth.signOut();
    router.replace('/login');
    router.refresh();
  }

  if (!loaded) return <p>Memuat…</p>;

  const hostName = new Map(hosts.map((h) => [h.id, h.name]));

  return (
    <div style={{ display: 'grid', gap: '2rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0 }}>SentinelOS</h1>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <Link href="/simulator">Simulator CCTV</Link>
          <button type="button" onClick={onSignOut}>Keluar</button>
        </div>
      </header>

      {error && <p role="alert" style={{ color: '#ff8a8a' }}>{error}</p>}

      {newToken && (
        <TokenBanner
          title={`Token agent untuk ${newToken.hostName}`}
          token={newToken.token}
          onDismiss={() => setNewToken(null)}
          link={{ href: `/hosts/${newToken.hostId}`, label: 'Buka host' }}
        />
      )}

      <section>
        <h2>Tambah host</h2>
        <form onSubmit={onAddHost} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input name="name" placeholder="Nama host" required maxLength={100} />
          <input name="hostname" placeholder="Hostname / IP (opsional)" />
          <button type="submit">Tambah</button>
        </form>
      </section>

      <section>
        <h2>Alert terbuka ({alerts.length})</h2>
        {alerts.length === 0 ? <p>Tidak ada alert terbuka.</p> : (
          <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '0.5rem' }}>
            {alerts.map((ev) => (
              <li key={ev.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
                <span>
                  <SeverityBar severity={toSeverity(ev.severity)} />
                  <strong>{ev.kind}</strong> — {hostName.get(ev.host_id) ?? 'host tidak dikenal'}
                  <br /><small>{ev.message}</small>
                </span>
                <button type="button" onClick={() => onAcknowledge(ev.id)}>Tandai dibaca</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>Host ({hosts.length})</h2>
        {hosts.length === 0 ? <p>Belum ada host.</p> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th align="left">Nama</th><th align="left">Hostname</th><th align="left">Status</th><th align="left">Terakhir terlihat</th></tr></thead>
            <tbody>
              {hosts.map((h) => {
                const seen = h.last_seen_at ? new Date(h.last_seen_at) : null;
                return (
                  <tr key={h.id} style={{ borderTop: '1px solid #232b45' }}>
                    <td><Link href={`/hosts/${h.id}`}>{h.name}</Link></td>
                    <td>{h.hostname ?? '—'}</td>
                    <td>{now ? deriveHostStatus(seen, now) : '—'}</td>
                    <td>{seen ? seen.toLocaleString('id-ID') : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <h2>Event terbaru</h2>
        {events.length === 0 ? <p>Belum ada event.</p> : (
          <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '0.5rem' }}>
            {events.map((ev) => (
              <li key={ev.id}>
                <SeverityBar severity={toSeverity(ev.severity)} />
                <strong>[{ev.severity}] {ev.kind}</strong> — {hostName.get(ev.host_id) ?? 'host tidak dikenal'}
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
