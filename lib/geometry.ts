// Geometri 3D untuk simulator CCTV. Sumbu: x kanan, y ke atas, z ke depan (denah).
import { rad, type SimInput, type SimResult } from './cctv';

export type V3 = [number, number, number];
export type Frame = { f: V3; r: V3; u: V3 };

const UP: V3 = [0, 1, 0];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => {
  const l = len(a);
  return l > 1e-12 ? mul(a, 1 / l) : [0, 0, 0];
};

/** Basis kamera dari arah pandang: r = f × up, u = r × f (ortonormal). */
export function frameFromForward(f: V3): Frame {
  const r = unit(cross(f, UP));
  const u = cross(r, f);
  return { f, r, u };
}

/** Arah optik kamera: yaw searah jarum jam dari sumbu +z, tilt = sudut ke bawah dari horizontal. */
export function cameraForward(yawDeg: number, tiltDeg: number): V3 {
  const y = rad(yawDeg);
  const t = rad(tiltDeg);
  return [Math.sin(y) * Math.cos(t), -Math.sin(t), Math.cos(y) * Math.cos(t)];
}

/** Proyeksi perspektif titik ke layar. Mengembalikan null bila di belakang bidang pandang. */
export function project(p: V3, eye: V3, fr: Frame, focal: number, cx: number, cy: number) {
  const d = sub(p, eye);
  const z = dot(d, fr.f);
  if (z <= 1e-3) return null;
  return { x: cx + (focal * dot(d, fr.r)) / z, y: cy - (focal * dot(d, fr.u)) / z, z };
}

export type Scene = {
  lines: { a: V3; b: V3; color: string }[];
  polys: { pts: V3[]; fill: string; stroke: string }[];
  center: V3;
  reach: number;
};

/** Membangun geometri adegan: kamera, frustum, bidang target, orang sebagai penanda tinggi, dan lantai. */
export function buildScene(input: SimInput, result: SimResult, yawDeg: number): Scene {
  const C: V3 = [0, input.installHeightM, 0];
  const f = cameraForward(yawDeg, input.tiltDeg);
  const fr = frameFromForward(f);
  const th = Math.tan(rad(result.hfovDeg / 2));
  const tv = Math.tan(rad(result.vfovDeg / 2));
  const capLen = 1.25 * (Number.isFinite(result.farM) ? Math.min(result.farM, 60) : 60);

  // Empat sudut frustum; titik diambil dari perpotongan dengan lantai, dibatasi jarak maksimum.
  const ground: V3[] = [];
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const dir = unit(add(add(f, mul(fr.r, sx * th)), mul(fr.u, sy * tv)));
    const tGround = dir[1] < -1e-6 ? -C[1] / dir[1] : capLen;
    ground.push(add(C, mul(dir, Math.min(tGround, capLen))));
  }

  // Bidang target tegak lurus sumbu optik pada jarak miring.
  const S = result.slantM;
  const T = add(C, mul(f, S));
  const target: V3[] = [];
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    target.push(add(add(T, mul(fr.r, sx * th * S)), mul(fr.u, sy * tv * S)));
  }

  // Posisi orang di lantai pada jarak horizontal D, dengan tinggi targetHeight.
  const hd = unit([f[0], 0, f[2]]);
  const Tg: V3 = [C[0] + hd[0] * input.distanceM, 0, C[2] + hd[2] * input.distanceM];
  const TTop: V3 = [Tg[0], input.targetHeightM, Tg[2]];

  const G = Math.max(input.distanceM * 1.5, 8);
  const lines: Scene['lines'] = [];
  const grid = '#2a3350';
  for (let i = -4; i <= 4; i++) {
    const v = (i * G) / 4;
    lines.push({ a: [v, 0, -G], b: [v, 0, G], color: grid });
    lines.push({ a: [-G, 0, v], b: [G, 0, v], color: grid });
  }
  const base: V3 = [C[0], 0, C[2]];
  lines.push({ a: base, b: C, color: '#8fd694' }); // tiang kamera
  for (const g of ground) lines.push({ a: C, b: g, color: '#4f8cff' });
  lines.push({ a: Tg, b: TTop, color: '#ffb020' }); // orang

  const polys: Scene['polys'] = [
    { pts: ground, fill: 'rgba(79,140,255,0.22)', stroke: '#4f8cff' },
    { pts: target, fill: 'rgba(255,176,32,0.22)', stroke: '#ffb020' },
  ];

  const center: V3 = [(C[0] + Tg[0]) / 2, 0, (C[2] + Tg[2]) / 2];
  return { lines, polys, center, reach: Math.max(G, input.installHeightM) };
}
