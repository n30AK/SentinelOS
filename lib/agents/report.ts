// Pelapor: menyusun laporan dari data yang sudah dihitung. Narasi memakai templat;
// penulis narasi berbasis model bisa diganti di kemudian hari tanpa mengubah struktur laporan.
import { summarize, type SimInput } from '../cctv';
import { toWordHtml } from '../export';
import type { Finding } from './coverage';

export type Narrator = (facts: { cameraCount: number; totalBandwidthMbps: number; totalStorageTb: number; criticalCount: number; warningCount: number }) => string;

/** Narator templat: tidak memanggil layanan eksternal. */
export const templateNarrator: Narrator = (f) => {
  const issues = f.criticalCount + f.warningCount;
  const status = issues === 0
    ? 'Tidak ada temuan kritis atau peringatan pada desain ini.'
    : `Ditemukan ${f.criticalCount} temuan kritis dan ${f.warningCount} peringatan yang perlu ditindaklanjuti.`;
  return `Desain ini terdiri dari ${f.cameraCount} kamera dengan total bandwidth ${f.totalBandwidthMbps.toFixed(1)} Mbps dan penyimpanan ${f.totalStorageTb.toFixed(2)} TB. ${status}`;
};

export function buildCoverageReport(
  cams: { name: string; input: SimInput }[],
  findings: Finding[],
  narrate: Narrator = templateNarrator,
) {
  const totals = summarize(cams);
  const criticalCount = findings.filter((f) => f.severity === 'critical').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const summary = narrate({
    cameraCount: totals.cameraCount,
    totalBandwidthMbps: totals.totalBandwidthMbps,
    totalStorageTb: totals.totalStorageTb,
    criticalCount,
    warningCount,
  });
  return {
    summary,
    totals,
    findingRows: [['Tingkat', 'Pesan'], ...findings.map((f) => [f.severity, f.message])] as (string | number)[][],
  };
}

export function coverageReportHtml(
  cams: { name: string; input: SimInput }[],
  findings: Finding[],
  narrate?: Narrator,
): string {
  const r = buildCoverageReport(cams, findings, narrate);
  return toWordHtml('Laporan Analisis Cakupan CCTV', [
    { heading: 'Ringkasan', rows: [['Ringkasan'], [r.summary]] },
    { heading: 'Temuan', rows: r.findingRows },
  ]);
}
