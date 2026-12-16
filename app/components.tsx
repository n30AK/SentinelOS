import Link from 'next/link';
import type { Severity } from '@/lib/severity';

const COLOR: Record<Severity, string> = { info: '#4f8cff', warning: '#ffb020', critical: '#ff5c5c' };

/** Penanda warna kecil untuk tingkat severity. */
export function SeverityBar({ severity }: { severity: Severity }) {
  return (
    <span
      aria-label={`severity ${severity}`}
      style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: COLOR[severity], marginRight: 6 }}
    />
  );
}

/** Menampilkan token agent sekali. Token tidak disimpan di server maupun di cookie. */
export function TokenBanner({
  title,
  token,
  onDismiss,
  link,
}: {
  title: string;
  token: string;
  onDismiss: () => void;
  link?: { href: string; label: string };
}) {
  return (
    <section role="status" style={{ border: '1px solid #ffb020', padding: '0.75rem', display: 'grid', gap: '0.5rem' }}>
      <strong>{title}</strong>
      <p style={{ margin: 0 }}>Salin sekarang. Token ini tidak akan ditampilkan lagi.</p>
      <code style={{ wordBreak: 'break-all', background: '#141a2e', padding: '0.5rem' }}>{token}</code>
      <div style={{ display: 'flex', gap: '1rem' }}>
        <button type="button" onClick={onDismiss}>Sudah saya salin</button>
        {link && <Link href={link.href}>{link.label}</Link>}
      </div>
    </section>
  );
}
