// Analis cakupan deterministik: menilai hasil simulator dan menghasilkan temuan.
// Tidak memakai model; aturan ini bisa diuji dan dijelaskan.
import { calculate, identificationLevel, type SimInput } from '../cctv';

export type CamSpec = { id: string; name: string; input: SimInput; x: number; y: number; yawDeg: number };
export type Finding = {
  severity: 'critical' | 'warning' | 'info';
  camIds: string[];
  code: 'below_detection' | 'below_recognition' | 'target_out_of_view' | 'tilt_off' | 'redundant_overlap';
  message: string;
};

export const THRESHOLDS = { detect: 25, recognize: 125 };

/** Jarak antar-kamera yang dianggap berdekatan untuk deteksi tumpang tindih (meter). */
const OVERLAP_DIST_M = 3;
/** Selisih arah (derajat) yang dianggap menghadap arah sama. */
const SAME_DIR_DEG = 30;
/** Selisih kemiringan (derajat) dari kemiringan ideal yang dilaporkan. */
const TILT_TOL_DEG = 15;

const angleDiff = (a: number, b: number) => {
  const d = Math.abs(((a - b) % 360 + 360) % 360);
  return Math.min(d, 360 - d);
};

export function analyzeCoverage(cams: CamSpec[]): Finding[] {
  const out: Finding[] = [];

  for (const c of cams) {
    const r = calculate(c.input);
    const level = identificationLevel(r.ppm);
    if (r.ppm < THRESHOLDS.detect) {
      out.push({
        severity: 'critical', camIds: [c.id], code: 'below_detection',
        message: `${c.name}: ${r.ppm.toFixed(0)} PPM di target ${c.input.distanceM} m, di bawah ambang deteksi (${THRESHOLDS.detect} PPM). Perkecil jarak, naikkan resolusi, atau gunakan fokus lebih panjang.`,
      });
    } else if (r.ppm < THRESHOLDS.recognize) {
      out.push({
        severity: 'warning', camIds: [c.id], code: 'below_recognition',
        message: `${c.name}: ${r.ppm.toFixed(0)} PPM (${level}), belum mencapai pengenalan (${THRESHOLDS.recognize} PPM).`,
      });
    }

    if (Number.isFinite(r.farM) && c.input.distanceM > r.farM) {
      out.push({
        severity: 'warning', camIds: [c.id], code: 'target_out_of_view',
        message: `${c.name}: target ${c.input.distanceM} m berada di luar jangkauan lantai (sampai ${r.farM.toFixed(1)} m).`,
      });
    }

    if (Math.abs(c.input.tiltDeg - r.requiredTiltDeg) > TILT_TOL_DEG) {
      out.push({
        severity: 'info', camIds: [c.id], code: 'tilt_off',
        message: `${c.name}: kemiringan ${c.input.tiltDeg}° berbeda dari ${r.requiredTiltDeg.toFixed(1)}° yang mengarah ke target.`,
      });
    }
  }

  for (let i = 0; i < cams.length; i++) {
    for (let j = i + 1; j < cams.length; j++) {
      const a = cams[i];
      const b = cams[j];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist <= OVERLAP_DIST_M && angleDiff(a.yawDeg, b.yawDeg) <= SAME_DIR_DEG) {
        out.push({
          severity: 'info', camIds: [a.id, b.id], code: 'redundant_overlap',
          message: `${a.name} dan ${b.name} berjarak ${dist.toFixed(1)} m dan menghadap arah yang sama. Pertimbangkan salah satunya dipindah.`,
        });
      }
    }
  }

  const rank = { critical: 0, warning: 1, info: 2 } as const;
  return out.sort((x, y) => rank[x.severity] - rank[y.severity]);
}
