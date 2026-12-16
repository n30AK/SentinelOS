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
