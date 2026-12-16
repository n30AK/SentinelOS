import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { deriveHostStatus, isSeverity, worstSeverity, type Severity } from '@/lib/severity';
import { addHost } from './actions';
import { signOut } from './login/actions';

type HostRow = { id: string; name: string; hostname: string | null; last_seen_at: string | null };
type EventRow = { id: number; host_id: string; severity: string; kind: string; message: string; created_at: string };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [hostsRes, eventsRes] = await Promise.all([
    supabase.from('hosts').select('id, name, hostname, last_seen_at').order('created_at', { ascending: false }),
    supabase.from('events').select('id, host_id, severity, kind, message, created_at').order('created_at', { ascending: false }).limit(50),
  ]);

  const hosts = (hostsRes.data ?? []) as HostRow[];
  const events = (eventsRes.data ?? []) as EventRow[];
  const now = new Date();
  const hostName = new Map(hosts.map((h) => [h.id, h.name]));

  return (
    <div style={{ display: 'grid', gap: '2rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0 }}>SentinelOS</h1>
        <form action={signOut}><button type="submit">Keluar</button></form>
      </header>

      {error === 'host' && <p role="alert" style={{ color: '#ff8a8a' }}>Host gagal ditambahkan. Periksa nama (1–100 karakter).</p>}

      <section>
        <h2>Tambah host</h2>
        <form action={addHost} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input name="name" placeholder="Nama host" required maxLength={100} />
          <input name="hostname" placeholder="Hostname / IP (opsional)" />
          <button type="submit">Tambah</button>
        </form>
      </section>

      <section>
        <h2>Host ({hosts.length})</h2>
        {hosts.length === 0 ? <p>Belum ada host.</p> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th align="left">Nama</th><th align="left">Hostname</th><th align="left">Status</th><th align="left">Terakhir terlihat</th><th align="left">Event</th></tr></thead>
            <tbody>
              {hosts.map((h) => {
                const seen = h.last_seen_at ? new Date(h.last_seen_at) : null;
                const hostEvents = events.filter((e) => e.host_id === h.id);
                const worst = worstSeverity(hostEvents.map((e) => e.severity).filter(isSeverity) as Severity[]);
                return (
                  <tr key={h.id} style={{ borderTop: '1px solid #232b45' }}>
                    <td>{h.name}</td>
                    <td>{h.hostname ?? '—'}</td>
                    <td>{deriveHostStatus(seen, now)}</td>
                    <td>{seen ? seen.toLocaleString('id-ID') : '—'}</td>
                    <td>{worst ?? '—'}</td>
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
            {events.map((e) => (
              <li key={e.id} style={{ borderLeft: `4px solid ${e.severity === 'critical' ? '#ff5c5c' : e.severity === 'warning' ? '#ffb020' : '#4f8cff'}`, paddingLeft: '0.75rem' }}>
                <strong>[{e.severity}] {e.kind}</strong> — {hostName.get(e.host_id) ?? 'host tidak dikenal'}
                <div>{e.message}</div>
                <small>{new Date(e.created_at).toLocaleString('id-ID')}</small>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
