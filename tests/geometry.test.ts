import { describe, expect, it } from 'vitest';
import { calculate, DEFAULT_INPUT } from '../lib/cctv';
import { buildScene, cameraForward, dot, frameFromForward, len, project, unit, type V3 } from '../lib/geometry';

describe('basis dan proyeksi', () => {
  it('basis kamera ortonormal untuk berbagai arah', () => {
    for (const yaw of [0, 37, 180, 290]) {
      for (const tilt of [0, 20, 60]) {
        const fr = frameFromForward(cameraForward(yaw, tilt));
        expect(len(fr.f)).toBeCloseTo(1, 6);
        expect(dot(fr.f, fr.r)).toBeCloseTo(0, 6);
        expect(dot(fr.f, fr.u)).toBeCloseTo(0, 6);
        expect(dot(fr.r, fr.u)).toBeCloseTo(0, 6);
      }
    }
  });
  it('titik tepat di depan mata diproyeksikan ke tengah layar', () => {
    const eye: V3 = [0, 1, 0];
    const fr = frameFromForward(unit([0, 0, -1]));
    const p = project([0, 1, -10], eye, fr, 500, 180, 180);
    expect(p).not.toBeNull();
    expect(p!.x).toBeCloseTo(180, 6);
    expect(p!.y).toBeCloseTo(180, 6);
  });
  it('titik di belakang kamera tidak diproyeksikan', () => {
    const fr = frameFromForward([0, 0, -1]);
    expect(project([0, 0, 5], [0, 0, 0], fr, 100, 0, 0)).toBeNull();
  });
});

describe('buildScene', () => {
  it('frustum terdiri dari empat titik lantai dan bidang target empat titik', () => {
    const input = { ...DEFAULT_INPUT, tiltDeg: 30 };
    const result = calculate(input);
    const scene = buildScene(input, result, 0);
    const ground = scene.polys[0].pts;
    const target = scene.polys[1].pts;
    expect(ground).toHaveLength(4);
    expect(target).toHaveLength(4);
    // Titik lantai harus berada di atas atau pada bidang lantai (y >= 0).
    expect(ground.every((g) => g[1] >= -1e-6)).toBe(true);
  });
  it('bidang target berada di sumbu optik pada jarak miring', () => {
    const input = { ...DEFAULT_INPUT, tiltDeg: 30 };
    const result = calculate(input);
    const scene = buildScene(input, result, 0);
    const cx = scene.polys[1].pts.reduce((s, p) => s + p[2], 0) / 4;
    // Pusat bidang target = kamera + arah optik * jarak miring; z-nya = f.z * S.
    expect(cx).toBeCloseTo(cameraForward(0, 30)[2] * result.slantM, 3);
  });
});
