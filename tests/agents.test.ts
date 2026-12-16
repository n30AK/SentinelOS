import { describe, expect, it } from 'vitest';
import { DEFAULT_INPUT } from '../lib/cctv';
import { analyzeCoverage, type CamSpec } from '../lib/agents/coverage';
import { triageAlerts, type AlertRow } from '../lib/agents/triage';
import { buildCoverageReport, coverageReportHtml, templateNarrator } from '../lib/agents/report';

const cam = (over: Partial<CamSpec> & { id: string }): CamSpec => ({
  name: over.id, input: { ...DEFAULT_INPUT, cameras: 1 }, x: 0, y: 0, yawDeg: 0, ...over,
});

describe('analyzeCoverage', () => {
  it('desain default tidak memberi temuan kritis', () => {
    const f = analyzeCoverage([cam({ id: 'a' })]);
    expect(f.some((x) => x.severity === 'critical')).toBe(false);
  });
  it('jarak sangat jauh dengan resolusi rendah menghasilkan temuan kritis deteksi', () => {
    const far = cam({ id: 'far', input: { ...DEFAULT_INPUT, cameras: 1, distanceM: 60, resW: 320, resH: 240, focalMm: 2.8 } });
    const f = analyzeCoverage([far]);
    expect(f.find((x) => x.code === 'below_detection')?.severity).toBe('critical');
  });
  it('temuan diurutkan dari critical ke info', () => {
    const f = analyzeCoverage([
      cam({ id: 'far', input: { ...DEFAULT_INPUT, cameras: 1, distanceM: 60, resW: 320, resH: 240, focalMm: 2.8 } }),
      cam({ id: 'tilt', input: { ...DEFAULT_INPUT, cameras: 1, tiltDeg: 70 } }),
    ]);
    const order = { critical: 0, warning: 1, info: 2 };
    for (let i = 1; i < f.length; i++) expect(order[f[i - 1].severity]).toBeLessThanOrEqual(order[f[i].severity]);
  });
  it('dua kamera berdekatan dan searah diberi temuan redundansi', () => {
    const f = analyzeCoverage([cam({ id: 'a', x: 0, yawDeg: 0 }), cam({ id: 'b', x: 1, yawDeg: 10 })]);
    expect(f.some((x) => x.code === 'redundant_overlap' && x.camIds.join() === 'a,b')).toBe(true);
  });
  it('kamera berjauhan tidak dianggap tumpang tindih', () => {
    const f = analyzeCoverage([cam({ id: 'a', x: 0 }), cam({ id: 'b', x: 20 })]);
    expect(f.some((x) => x.code === 'redundant_overlap')).toBe(false);
  });
});

describe('triageAlerts', () => {
  const now = new Date('2026-12-16T12:00:00Z');
  const base = (over: Partial<AlertRow>): AlertRow => ({
    id: 1, host_name: 'h1', severity: 'warning', kind: 'login_failed', message: 'm',
    created_at: '2026-12-16T11:30:00Z', acknowledged_at: null, ...over,
  });

  it('critical terbaru di atas warning lama', () => {
    const t = triageAlerts([
      base({ id: 1, severity: 'warning', created_at: '2026-12-10T00:00:00Z' }),
      base({ id: 2, severity: 'critical', kind: 'ransomware', created_at: '2026-12-16T11:50:00Z' }),
    ], now);
    expect(t[0].id).toBe(2);
    expect(t[0].reasons).toContain('kurang dari 1 jam');
  });
  it('alert yang sudah diakui dan info dibuang', () => {
    const t = triageAlerts([
      base({ id: 1, acknowledged_at: '2026-12-16T11:00:00Z' }),
      base({ id: 2, severity: 'info' }),
    ], now);
    expect(t).toHaveLength(0);
  });
  it('pola berulang pada host yang sama dinaikkan skornya', () => {
    const rows = [1, 2, 3].map((id) => base({ id, kind: 'port_scan', created_at: '2026-12-01T00:00:00Z' }));
    rows.push(base({ id: 9, kind: 'other', created_at: '2026-12-01T00:00:00Z' }));
    const t = triageAlerts(rows, now);
    expect(t.find((x) => x.id === 1)!.score).toBeGreaterThan(t.find((x) => x.id === 9)!.score);
    expect(t.find((x) => x.id === 1)!.reasons.some((r) => r.startsWith('berulang'))).toBe(true);
  });
});

describe('laporan', () => {
  it('narasi templat menyebut jumlah kamera dan temuan', () => {
    const cams = [{ name: 'A', input: { ...DEFAULT_INPUT, cameras: 1 } }];
    const r = buildCoverageReport(cams, [{ severity: 'critical', camIds: ['a'], code: 'below_detection', message: 'x' }]);
    expect(r.summary).toContain('1 kamera');
    expect(r.summary).toContain('1 temuan kritis');
    expect(r.findingRows[1]).toEqual(['critical', 'x']);
  });
  it('templat tanpa temuan menyatakan tidak ada masalah', () => {
    expect(templateNarrator({ cameraCount: 1, totalBandwidthMbps: 1, totalStorageTb: 1, criticalCount: 0, warningCount: 0 }))
      .toContain('Tidak ada temuan');
  });
  it('HTML laporan memuat judul dan ringkasan', () => {
    const html = coverageReportHtml([{ name: 'A', input: { ...DEFAULT_INPUT, cameras: 1 } }], []);
    expect(html).toContain('Laporan Analisis Cakupan CCTV');
    expect(html).toContain('<h2>Temuan</h2>');
  });
});
