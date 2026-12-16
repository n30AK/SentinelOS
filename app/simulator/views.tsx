import { rad, type SimInput, type SimResult } from '@/lib/cctv';
import { buildScene, frameFromForward, project, unit, type V3 } from '@/lib/geometry';

const LIMIT_M = 60;
const W = 360;
const H = 360;

export type PlanImage = { url: string; aspect: number; widthM: number };

export type PlanCam = {
  id: string;
  name: string;
  input: SimInput;
  result: SimResult;
  x: number;
  y: number;
  yawDeg: number;
};

/** Denah 2D: semua kamera dengan sudut pandangnya. Kamera aktif disorot. Klik untuk memindahkan kamera aktif. */
export function PlanView({
  cams, activeId, plan, onPlace,
}: {
  cams: PlanCam[]; activeId: string; plan: PlanImage | null; onPlace: (x: number, y: number) => void;
}) {
  const farOf = (c: PlanCam) => Math.min(Number.isFinite(c.result.farM) ? c.result.farM : LIMIT_M, LIMIT_M);
  // Skala: muat semua frustum dan posisi kamera dalam bidang gambar.
  let span = 10;
  for (const c of cams) {
    span = Math.max(span, Math.abs(c.x) + farOf(c), Math.abs(c.y) + farOf(c), c.input.distanceM * 1.2);
  }
  if (plan) span = Math.max(span, plan.widthM / 2);
  const k = W / 2 / span;
  const cx = W / 2;
  const cy = H / 2;
  const sx = (wx: number) => cx + wx * k;
  const sy = (wy: number) => cy + wy * k;

  function onClick(e: React.MouseEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * W) / rect.width;
    const y = ((e.clientY - rect.top) * H) / rect.height;
    onPlace((x - cx) / k, (y - cy) / k);
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Denah 2D; klik untuk memindahkan kamera aktif"
      onClick={onClick}
      style={{ width: '100%', maxWidth: W, background: '#0f1528', borderRadius: 6, cursor: 'crosshair' }}
    >
      {plan && (
        <image
          href={plan.url}
          x={sx(0)}
          y={sy(0)}
          width={plan.widthM * k}
          height={plan.widthM * plan.aspect * k}
          preserveAspectRatio="none"
          opacity={0.85}
        />
      )}
      {cams.map((c) => {
        const active = c.id === activeId;
        const far = farOf(c);
        const half = rad(c.result.hfovDeg / 2);
        const base = rad(c.yawDeg);
        const pts: string[] = [`${sx(c.x).toFixed(1)},${sy(c.y).toFixed(1)}`];
        for (let i = 0; i <= 32; i++) {
          const a = base - half + (2 * half * i) / 32;
          pts.push(`${sx(c.x + far * Math.sin(a)).toFixed(1)},${sy(c.y + far * Math.cos(a)).toFixed(1)}`);
        }
        const tx = c.x + c.input.distanceM * Math.sin(base);
        const ty = c.y + c.input.distanceM * Math.cos(base);
        const pw = c.result.footprintWM / 2;
        const color = active ? '#4f8cff' : '#6b7896';
        return (
          <g key={c.id}>
            <polygon points={pts.join(' ')} fill={active ? 'rgba(79,140,255,0.25)' : 'rgba(107,120,150,0.15)'} stroke={color} />
            <line x1={sx(c.x)} y1={sy(c.y)} x2={sx(tx)} y2={sy(ty)} stroke={color} strokeDasharray="4 4" />
            <line
              x1={sx(tx + pw * Math.cos(base))} y1={sy(ty - pw * Math.sin(base))}
              x2={sx(tx - pw * Math.cos(base))} y2={sy(ty + pw * Math.sin(base))}
              stroke="#ffb020" strokeWidth={active ? 4 : 2}
            />
            <circle cx={sx(c.x)} cy={sy(c.y)} r={active ? 7 : 5} fill={active ? '#8fd694' : '#5a7a60'} />
            <text x={sx(c.x) + 10} y={sy(c.y) + 4} fill="#e6e9f2" fontSize={12}>{c.name}</text>
          </g>
        );
      })}
      <text x={8} y={H - 10} fill="#8a93a8" fontSize={11}>Klik untuk memindahkan kamera aktif · origin = sudut kiri atas denah</text>
    </svg>
  );
}

/** Tampilan 2D samping: tinggi pemasangan, kemiringan, jangkauan lantai, dan tinggi target. */
export function SideView({ input, result }: { input: SimInput; result: SimResult }) {
  const VW = 360;
  const VH = 260;
  const groundY = 230;
  const h = input.installHeightM;
  const far = Math.min(Number.isFinite(result.farM) ? result.farM : LIMIT_M, LIMIT_M);
  const L = Math.max(far, input.distanceM * 1.2, 1);
  const ks = Math.min((VW - 60) / L, (groundY - 30) / Math.max(h, 0.5));
  const cx = 30;
  const cy = groundY - h * ks;
  const xMax = VW - 10;

  const t = rad(input.tiltDeg);
  const upper = t - rad(result.vfovDeg) / 2;
  const lower = t + rad(result.vfovDeg) / 2;

  const nearX = lower < Math.PI / 2 ? Math.min(cx + (ks * h) / Math.tan(lower), xMax) : cx + 1;
  const farPoint =
    upper > 0
      ? { x: Math.min(cx + (ks * h) / Math.tan(upper), xMax), y: groundY }
      : { x: xMax, y: Math.max(0, cy + (xMax - cx) * Math.tan(upper)) };

  const xD = cx + ks * input.distanceM;
  const yTop = groundY - input.targetHeightM * ks;
  const axisEnd = { x: xMax, y: Math.max(0, cy + (xMax - cx) * Math.tan(t)) };

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label="Tampilan 2D samping" style={{ width: '100%', maxWidth: VW, background: '#0f1528', borderRadius: 6 }}>
      <polygon
        points={`${cx},${cy} ${farPoint.x.toFixed(1)},${farPoint.y.toFixed(1)} ${nearX.toFixed(1)},${groundY}`}
        fill="rgba(79,140,255,0.25)"
        stroke="#4f8cff"
      />
      <line x1={0} y1={groundY} x2={VW} y2={groundY} stroke="#2a3350" strokeWidth={2} />
      <line x1={cx} y1={cy} x2={axisEnd.x} y2={axisEnd.y} stroke="#8ab4ff" strokeDasharray="4 4" />
      <line x1={xD} y1={groundY} x2={xD} y2={yTop} stroke="#ffb020" strokeWidth={3} />
      <line x1={cx} y1={cy} x2={xD} y2={yTop} stroke="#8fd694" strokeDasharray="2 3" />
      <rect x={cx - 6} y={cy - 6} width={12} height={12} fill="#8fd694" />
      <text x={cx + 10} y={cy - 8} fill="#e6e9f2" fontSize={12}>Kamera {h} m</text>
      <text x={xD + 6} y={yTop + 12} fill="#ffb020" fontSize={12}>Target {input.targetHeightM} m</text>
      <text x={8} y={VH - 10} fill="#8a93a8" fontSize={11}>
        Kemiringan {input.tiltDeg}° · ideal {result.requiredTiltDeg.toFixed(1)}°
      </text>
    </svg>
  );
}

/** Tampilan 3D: ruang perspektif dengan frustum kamera, bidang target, dan orang. Dapat diputar. */
export function Scene3D({
  input, result, yawDeg, orbitDeg,
}: { input: SimInput; result: SimResult; yawDeg: number; orbitDeg: number }) {
  const VW = 360;
  const VH = 300;
  const scene = buildScene(input, result, yawDeg);
  const R = scene.reach * 2.1 + 4;
  const orb = rad(orbitDeg);
  const eye: V3 = [
    scene.center[0] + R * Math.sin(orb),
    scene.reach * 0.6 + 2,
    scene.center[2] + R * Math.cos(orb),
  ];
  const fr = frameFromForward(unit([scene.center[0] - eye[0], scene.center[1] - eye[1], scene.center[2] - eye[2]]));

  // Skala fokus otomatis agar seluruh adegan muat di layar.
  let maxX = 1e-6;
  let maxY = 1e-6;
  const allPts: V3[] = [...scene.lines.flatMap((l) => [l.a, l.b]), ...scene.polys.flatMap((p) => p.pts)];
  for (const p of allPts) {
    const q = project(p, eye, fr, 1, 0, 0);
    if (q) {
      maxX = Math.max(maxX, Math.abs(q.x));
      maxY = Math.max(maxY, Math.abs(q.y));
    }
  }
  const focal = Math.min((VW / 2 - 10) / maxX, (VH / 2 - 10) / maxY);
  const cx = VW / 2;
  const cy = VH / 2;
  const P = (p: V3) => project(p, eye, fr, focal, cx, cy);

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label="Tampilan 3D" style={{ width: '100%', maxWidth: VW, background: '#0f1528', borderRadius: 6 }}>
      {scene.polys.map((poly, i) => {
        const pts = poly.pts.map(P);
        if (pts.some((p) => p === null)) return null;
        return (
          <polygon
            key={`poly-${i}`}
            points={pts.map((p) => `${p!.x.toFixed(1)},${p!.y.toFixed(1)}`).join(' ')}
            fill={poly.fill}
            stroke={poly.stroke}
          />
        );
      })}
      {scene.lines.map((l, i) => {
        const a = P(l.a);
        const b = P(l.b);
        if (!a || !b) return null;
        return <line key={`ln-${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={l.color} strokeWidth={l.color === '#ffb020' ? 3 : 1} />;
      })}
      <text x={8} y={VH - 10} fill="#8a93a8" fontSize={11}>Putar dengan slider orbit · biru: frustum, oranye: target</text>
    </svg>
  );
}
