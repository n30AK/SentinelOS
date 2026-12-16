import { describe, expect, it } from 'vitest';
import { safeCell, toCsv, toWordHtml } from '../lib/export';
import { DEFAULT_INPUT, calculate, summarize } from '../lib/cctv';

describe('ekspor', () => {
  it('sel berbahaya diberi apostrof agar tidak menjadi formula', () => {
    expect(safeCell('=HYPERLINK("x")')).toBe(`'=HYPERLINK("x")`);
    expect(safeCell('+1')).toBe(`'+1`);
    expect(safeCell('Kamera 1')).toBe('Kamera 1');
    expect(safeCell(42)).toBe('42');
  });
  it('CSV meng-escape koma, kutip, dan baris baru', () => {
    expect(toCsv([['a,b', 'say "hi"'], ['line\nbreak', 3]])).toBe('"a,b","say ""hi"""\r\n"line\nbreak",3');
  });
  it('HTML Word meng-escape isi dan memuat header tabel', () => {
    const html = toWordHtml('Laporan <CCTV>', [{ heading: 'Kamera', rows: [['Nama', 'PPM'], ['A&B', 120]] }]);
    expect(html).toContain('Laporan &lt;CCTV&gt;');
    expect(html).toContain('<th>Nama</th>');
    expect(html).toContain('<td>A&amp;B</td>');
  });
});

describe('summarize', () => {
  it('total bandwidth dan penyimpanan adalah jumlah per kamera', () => {
    const a = { ...DEFAULT_INPUT, cameras: 1, retentionDays: 30 };
    const b = { ...DEFAULT_INPUT, cameras: 1, retentionDays: 14, resW: 640, resH: 480 };
    const t = summarize([{ name: 'A', input: a }, { name: 'B', input: b }]);
    const ra = calculate(a);
    const rb = calculate(b);
    expect(t.cameraCount).toBe(2);
    expect(t.totalBandwidthMbps).toBeCloseTo(ra.bitrateMbps + rb.bitrateMbps, 6);
    expect(t.totalStorageTb).toBeCloseTo((ra.gbPerDayPerCamera * 30 + rb.gbPerDayPerCamera * 14) / 1000, 6);
    expect(t.weakestCamera).toBe('B');
  });
  it('daftar kosong menghasilkan nol dan tanpa kamera terlemah', () => {
    expect(summarize([])).toEqual({ cameraCount: 0, totalBandwidthMbps: 0, totalStorageTb: 0, weakestCamera: null });
  });
});
