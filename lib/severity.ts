export const SEVERITIES = ['info', 'warning', 'critical'] as const;
export type Severity = (typeof SEVERITIES)[number];

export type HostStatus = 'online' | 'offline' | 'unknown';

/** Batas waktu sejak heartbeat terakhir sebelum host dianggap offline. */
export const HEARTBEAT_TIMEOUT_MS = 5 * 60 * 1000;

export function isSeverity(value: unknown): value is Severity {
  return typeof value === 'string' && (SEVERITIES as readonly string[]).includes(value);
}

const RANK: Record<Severity, number> = { info: 0, warning: 1, critical: 2 };

/** Mengembalikan severity tertinggi dari daftar, atau null jika daftar kosong. */
export function worstSeverity(values: readonly Severity[]): Severity | null {
  let worst: Severity | null = null;
  for (const v of values) {
    if (worst === null || RANK[v] > RANK[worst]) worst = v;
  }
  return worst;
}

/** Menentukan status host dari waktu heartbeat terakhir. */
export function deriveHostStatus(
  lastSeenAt: Date | null,
  now: Date,
  timeoutMs: number = HEARTBEAT_TIMEOUT_MS,
): HostStatus {
  if (lastSeenAt === null) return 'unknown';
  const age = now.getTime() - lastSeenAt.getTime();
  return age <= timeoutMs ? 'online' : 'offline';
}

/** Mengubah string dari database menjadi Severity; nilai tak dikenal jadi 'info'. */
export function toSeverity(value: string): Severity {
  return isSeverity(value) ? value : 'info';
}
