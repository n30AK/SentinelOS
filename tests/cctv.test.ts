import { describe, expect, it } from 'vitest';
import { calculate, DEFAULT_INPUT, identificationLevel, type SimInput } from '../lib/cctv';

const base: SimInput = { ...DEFAULT_INPUT, sensor: '1/3"', focalMm: 4.8, installHeightM: 3, targetHeightM: 1.5, distanceM: 0, tiltDeg: 45, resW: 1920, resH: 1080, fps: 25, codec: 'H.264', retentionDays: 30, cameras: 1 };

describe('calculate', () => {
  it('sudut pandang horizontal untuk sensor 1/3" dan fokus 4.8 mm = 53.13°', () => {
    expect(calculate(base).hfovDeg).toBeCloseTo(53.13, 1);
  });
  it('pixel per meter mengikuti jarak miring', () => {
    // jarak miring = 1.5 m, lebar bidang = 2 * 1.5 * tan(26.565°) = 1.5 m
    const r = calculate(base);
    expect(r.footprintWM).toBeCloseTo(1.5, 3);
    expect(r.ppm).toBeCloseTo(1920 / 1.5, 1);
    expect(r.ppf).toBeCloseTo(r.ppm * 0.3048, 3);
  });
  it('bandwidth dan penyimpanan sesuai rumus', () => {
    const r = calculate({ ...base, distanceM: 8, cameras: 2 });
    expect(r.bitrateMbps).toBeCloseTo(1920 * 1080 * 25 * 0.08 / 1e6, 4);
    expect(r.totalBandwidthMbps).toBeCloseTo(r.bitrateMbps * 2, 4);
    expect(r.gbPerDayPerCamera).toBeCloseTo(r.bitrateMbps * 10.8, 3);
    expect(r.totalStorageTb).toBeCloseTo((r.gbPerDayPerCamera * 30 * 2) / 1000, 4);
  });
  it('jangkauan dekat dan jauh untuk kamera miring 45°', () => {
    const r = calculate({ ...base, installHeightM: 3, tiltDeg: 45, sensor: '1/2.8"', focalMm: 4 });
    expect(r.farM).toBeGreaterThan(r.nearM);
    expect(Number.isFinite(r.farM)).toBe(true);
    expect(r.nearM).toBeGreaterThan(0);
  });
  it('cakrawala terlihat (jauh tak hingga) saat kamera hampir horizontal', () => {
    const r = calculate({ ...base, tiltDeg: 5, sensor: '1/2"', focalMm: 2.8 });
    expect(r.farM).toBe(Infinity);
  });
  it('sudut kemiringan ideal dihitung dari selisih tinggi dan jarak', () => {
    const r = calculate({ ...base, installHeightM: 3, targetHeightM: 0, distanceM: 3 });
    expect(r.requiredTiltDeg).toBeCloseTo(45, 3);
  });
});

describe('identificationLevel', () => {
  it('memetakan ambang ppm', () => {
    expect(identificationLevel(300)).toBe('Identifikasi');
    expect(identificationLevel(130)).toBe('Pengenalan');
    expect(identificationLevel(30)).toBe('Deteksi');
    expect(identificationLevel(10)).toBe('Di bawah deteksi');
  });
});
