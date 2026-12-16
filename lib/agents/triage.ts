// Triage alert deterministik: mengurutkan alert terbuka berdasarkan severity, pengulangan, dan kebaruan.
// Hasilnya adalah urutan kerja untuk operator; model bahasa tidak diperlukan untuk langkah ini.

export type AlertRow = {
  id: number;
  host_name: string;
  severity: 'info' | 'warning' | 'critical';
  kind: string;
  message: string;
  created_at: string;
  acknowledged_at: string | null;
};

export type Triaged = AlertRow & { score: number; reasons: string[] };

const SEV_WEIGHT = { critical: 30, warning: 15, info: 0 } as const;
const HOUR = 3600_000;

/** Mengurutkan alert terbuka (belum diakui). Alert info diabaikan. */
export function triageAlerts(rows: AlertRow[], now: Date = new Date()): Triaged[] {
  const open = rows.filter((r) => !r.acknowledged_at && r.severity !== 'info');
  // Jumlah kemunculan per (host, kind) untuk mendeteksi pola berulang.
  const repeats = new Map<string, number>();
  for (const r of open) {
    const k = `${r.host_name}|${r.kind}`;
    repeats.set(k, (repeats.get(k) ?? 0) + 1);
  }

  return open
    .map((r) => {
      const reasons: string[] = [`severity ${r.severity}`];
      let score = SEV_WEIGHT[r.severity];
      const rep = repeats.get(`${r.host_name}|${r.kind}`) ?? 1;
      if (rep > 1) {
        score += Math.min(rep, 5) * 4;
        reasons.push(`berulang ${rep}× pada host ini`);
      }
      const ageH = (now.getTime() - new Date(r.created_at).getTime()) / HOUR;
      if (ageH < 1) { score += 10; reasons.push('kurang dari 1 jam'); }
      else if (ageH < 24) { score += 4; reasons.push('kurang dari 24 jam'); }
      return { ...r, score, reasons };
    })
    .sort((a, b) => b.score - a.score || b.created_at.localeCompare(a.created_at));
}
