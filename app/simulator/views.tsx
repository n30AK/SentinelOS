import { rad, type SimInput, type SimResult } from '@/lib/cctv';

const LIMIT_M = 60; // batas tampilan untuk jangkauan yang tak hingga

/** Tampilan 2D dari atas: posisi kamera, sudut pandang horizontal, dan lebar bidang target. */
export function TopView({ input, result }: { input: SimInput; result: SimResult }) {
  const W = 360;
  const H = 360;
  const x0 = W / 2;
  const y0 = 28;
  const far = Math.min(Number.isFinite(result.farM) ? result.farM : LIMIT_M, LIMIT_M);
  const span = Math.max(far, input.distanceM * 1.1, 1);
  const k = (H - 50) / span;
  const half = rad(result.hfovDeg / 2);

  const steps = 32;
  const pts: string[] = [`${x0},${y0}`];
  for (let i = 0; i <= steps; i++) {
    const a = -half + (2 * half * i) / steps;
    pts.push(`${(x0 + far * k * Math.sin(a)).toFixed(1)},${(y0 + far * k * Math.cos(a)).toFixed(1)}`);
  }
  const yT = y0 + input.distanceM * k;
  const targetW = result.footprintWM * k;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Tampilan 2D atas" style={{ width: '100%', maxWidth: W, background: '#0f1528', borderRadius: 6 }}>
      <polygon points={pts.join(' ')} fill="rgba(79,140,255,0.25)" stroke="#4f8cff" />
      <line x1={x0} y1={y0} x2={x0} y2={yT} stroke="#8ab4ff" strokeDasharray="4 4" />
      <rect x={x0 - targetW / 2} y={yT - 2} width={targetW} height={4} fill="#ffb020" />
      <circle cx={x0} cy={y0} r={6} fill="#8fd694" />
      <text x={x0 + 10} y={y0 + 4} fill="#e6e9f2" fontSize={12}>Kamera</text>
      <text x={x0 + 10} y={yT + 4} fill="#ffb020" fontSize={12}>Target {input.distanceM} m</text>
      <text x={8} y={H - 10} fill="#8a93a8" fontSize={11}>
        {Number.isFinite(result.farM) ? `Jauh ${result.farM.toFixed(1)} m` : `Jauh ≥ ${LIMIT_M} m (dibatasi tampilan)`}
      </text>
    </svg>
  );
}

/** Tampilan 2D samping: tinggi pemasangan, kemiringan, jangkauan lantai, dan tinggi target. */
export function SideView({ input, result }: { input: SimInput; result: SimResult }) {
  const W = 360;
  const H = 260;
  const groundY = 230;
  const h = input.installHeightM;
  const far = Math.min(Number.isFinite(result.farM) ? result.farM : LIMIT_M, LIMIT_M);
  const L = Math.max(far, input.distanceM * 1.2, 1);
  const ks = Math.min((W - 60) / L, (groundY - 30) / Math.max(h, 0.5));
  const cx = 30;
  const cy = groundY - h * ks;
  const xMax = W - 10;

  const t = rad(input.tiltDeg);
  const upper = t - rad(result.vfovDeg) / 2;
  const lower = t + rad(result.vfovDeg) / 2;

  const nearX = lower < Math.PI / 2 ? Math.min(cx + ks * h / Math.tan(lower), xMax) : cx + 1;
  const farPoint =
    upper > 0
      ? { x: Math.min(cx + ks * h / Math.tan(upper), xMax), y: groundY }
      : { x: xMax, y: Math.max(0, cy + (xMax - cx) * Math.tan(upper)) };

  const xD = cx + ks * input.distanceM;
  const yTop = groundY - input.targetHeightM * ks;
  const axisEnd = { x: xMax, y: Math.max(0, cy + (xMax - cx) * Math.tan(t)) };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Tampilan 2D samping" style={{ width: '100%', maxWidth: W, background: '#0f1528', borderRadius: 6 }}>
      <polygon
        points={`${cx},${cy} ${farPoint.x.toFixed(1)},${farPoint.y.toFixed(1)} ${nearX.toFixed(1)},${groundY}`}
        fill="rgba(79,140,255,0.25)"
        stroke="#4f8cff"
      />
      <line x1={0} y1={groundY} x2={W} y2={groundY} stroke="#2a3350" strokeWidth={2} />
      <line x1={cx} y1={cy} x2={axisEnd.x} y2={axisEnd.y} stroke="#8ab4ff" strokeDasharray="4 4" />
      <line x1={xD} y1={groundY} x2={xD} y2={yTop} stroke="#ffb020" strokeWidth={3} />
      <line x1={cx} y1={cy} x2={xD} y2={yTop} stroke="#8fd694" strokeDasharray="2 3" />
      <rect x={cx - 6} y={cy - 6} width={12} height={12} fill="#8fd694" />
      <text x={cx + 10} y={cy - 8} fill="#e6e9f2" fontSize={12}>Kamera {h} m</text>
      <text x={xD + 6} y={yTop + 12} fill="#ffb020" fontSize={12}>Target {input.targetHeightM} m</text>
      <text x={8} y={H - 10} fill="#8a93a8" fontSize={11}>
        Kemiringan {input.tiltDeg}° · ideal {result.requiredTiltDeg.toFixed(1)}°
      </text>
    </svg>
  );
}
