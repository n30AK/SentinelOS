import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { deriveHostStatus, toSeverity } from '@/lib/severity';
import { readTokenFlash } from '@/lib/token-flash';
import { rotateToken } from '@/app/actions';
import { SeverityBar } from '@/app/components';

type HostRow = { id: string; name: string; hostname: string | null; last_seen_at: string | null };
type EventRow = { id: number; severity: string; kind: string; message: string; created_at: string; acknowledged_at: string | null };

export default async function HostPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: host } = await supabase
    .from('hosts').select('id, name, hostname, last_seen_at').eq('id', id).maybeSingle();
  if (!host) notFound();
  const h = host as HostRow;

  const { data: eventsData } = await supabase
    .from('events').select('id, severity, kind, message, created_at, acknowledged_at')
    .eq('host_id', id).order('created_at', { ascending: false }).limit(100);
  const events = (eventsData ?? []) as EventRow[];

  const flash = await readTokenFlash();
  const token = flash && flash.hostId === id ? flash.token : null;
  const seen = h.last_seen_at ? new Date(h.last_seen_at) : null;
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://YOUR-SENTINELOS-URL';

  return (
    <div style={{ display: 'grid', gap: '2rem' }}>
      <Link href="/">← Kembali</Link>
      <header>
        <h1 style={{ margin: 0 }}>{h.name}</h1>
        <p>{h.hostname ?? 'Tanpa hostname'} · status: <strong>{deriveHostStatus(seen, new Date())}</strong> · terakhir terlihat: {seen ? seen.toLocaleString('id-ID') : '—'}</p>
      </header>

      {error === 'rotate' && <p role="alert" style={{ color: '#ff8a8a' }}>Gagal memperbarui token.</p>}

      <section style={{ display: 'grid', gap: '0.5rem' }}>
        <h2>Token agent</h2>
        {token ? (
          <>
            <p>Salin token ini sekarang. Token hanya ditampilkan sekali (akan hilang dari halaman dalam 5 menit).</p>
            <code style={{ wordBreak: 'break-all', background: '#141a2e', padding: '0.5rem' }}>{token}</code>
          </>
        ) : (
          <p>Token tersimpan dalam bentuk hash dan tidak bisa ditampilkan lagi. Buat token baru jika diperlukan.</p>
        )}
        <form action={rotateToken.bind(null, h.id)}>
          <button type="submit">Buat token baru</button>
        </form>
        <details>
          <summary>Contoh penggunaan agent</summary>
          <pre style={{ overflowX: 'auto' }}>{`curl -X POST ${base}/api/ingest/heartbeat \\
  -H "Authorization: Bearer <TOKEN>"

curl -X POST ${base}/api/ingest/event \\
  -H "Authorization: Bearer <TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"severity":"warning","kind":"login_failed","message":"5 percobaan gagal"}'`}</pre>
        </details>
      </section>

      <section>
        <h2>Event ({events.length})</h2>
        {events.length === 0 ? <p>Belum ada event.</p> : (
          <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '0.5rem' }}>
            {events.map((e) => (
              <li key={e.id}>
                <SeverityBar severity={toSeverity(e.severity)} />
                <strong>[{e.severity}] {e.kind}</strong>{e.acknowledged_at ? ' (dibaca)' : ''}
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
