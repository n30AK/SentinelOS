// Perhitungan desain sistem CCTV. Semua rumus adalah pendekatan geometri sederhana,
// bukan pengganti perangkat lunak desain profesional.

/** Ukuran sensor aktif (mm), berdasarkan format optik umum. */
export const SENSORS = {
  '1/3"': { w: 4.8, h: 3.6 },
  '1/2.8"': { w: 5.37, h: 4.04 },
  '1/2.7"': { w: 5.27, h: 3.96 },
  '1/2.5"': { w: 5.76, h: 4.29 },
  '1/2"': { w: 6.4, h: 4.8 },
  '1/1.8"': { w: 7.18, h: 5.32 },
} as const;
export type SensorName = keyof typeof SENSORS;

/** Faktor bit per piksel per frame (estimasi kasar untuk perencanaan awal). */
export const CODECS = { 'H.264': 0.08, 'MPEG-4': 0.12, MJPEG: 0.25 } as const;
export type CodecName = keyof typeof CODECS;

export const RESOLUTIONS = [
  { label: 'QVGA 320×240', w: 320, h: 240 },
  { label: 'VGA 640×480', w: 640, h: 480 },
  { label: 'HD 1280×720', w: 1280, h: 720 },
  { label: 'FHD 1920×1080', w: 1920, h: 1080 },
  { label: '5 MP 2560×1920', w: 2560, h: 1920 },
  { label: '4K 3840×2160', w: 3840, h: 2160 },
] as const;

export type SimInput = {
  sensor: SensorName;
  resW: number;
  resH: number;
  focalMm: number;
  installHeightM: number;
  distanceM: number;
  targetHeightM: number;
  tiltDeg: number;
  fps: number;
  codec: CodecName;
  retentionDays: number;
  cameras: number;
};

export type SimResult = {
  hfovDeg: number;
  vfovDeg: number;
  slantM: number;
  footprintWM: number;
  ppm: number;
  ppf: number;
  idLevel: 'Identifikasi' | 'Pengenalan' | 'Deteksi' | 'Di bawah deteksi';
  nearM: number;
  farM: number;
  requiredTiltDeg: number;
  bitrateMbps: number;
  totalBandwidthMbps: number;
  gbPerDayPerCamera: number;
  totalStorageTb: number;
};

export const rad = (deg: number) => (deg * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;

/** Level pengenalan berdasarkan pixel per meter (nilai ambang umum: deteksi 25, pengenalan 125, identifikasi 250). */
export function identificationLevel(ppm: number): SimResult['idLevel'] {
  if (ppm >= 250) return 'Identifikasi';
  if (ppm >= 125) return 'Pengenalan';
  if (ppm >= 25) return 'Deteksi';
  return 'Di bawah deteksi';
}

export function calculate(i: SimInput): SimResult {
  const s = SENSORS[i.sensor];
  const hfov = 2 * Math.atan(s.w / (2 * i.focalMm));
  const vfov = 2 * Math.atan(s.h / (2 * i.focalMm));

  // Jarak miring dari kamera ke titik target (pusat bidang target).
  const dropM = i.installHeightM - i.targetHeightM;
  const slantM = Math.hypot(i.distanceM, dropM);
  const footprintWM = 2 * slantM * Math.tan(hfov / 2);
  const ppm = footprintWM > 0 ? i.resW / footprintWM : 0;

  // Jangkauan lantai yang terlihat. Sudut diukur ke bawah dari horizontal.
  const t = rad(i.tiltDeg);
  const upper = t - vfov / 2; // sinar paling jauh
  const lower = t + vfov / 2; // sinar paling dekat
  const nearM = lower < Math.PI / 2 && lower > 0 ? i.installHeightM / Math.tan(lower) : 0;
  const farM = upper > 0 ? i.installHeightM / Math.tan(upper) : Infinity;

  const bitrateMbps = (i.resW * i.resH * i.fps * CODECS[i.codec]) / 1e6;
  const totalBandwidthMbps = bitrateMbps * i.cameras;
  // Mbps → MB/detik → GB/hari (desimal).
  const gbPerDayPerCamera = (bitrateMbps * 86400) / 8 / 1000;
  const totalStorageTb = (gbPerDayPerCamera * i.retentionDays * i.cameras) / 1000;

  return {
    hfovDeg: deg(hfov),
    vfovDeg: deg(vfov),
    slantM,
    footprintWM,
    ppm,
    ppf: ppm * 0.3048,
    idLevel: identificationLevel(ppm),
    nearM,
    farM,
    requiredTiltDeg: deg(Math.atan2(dropM, i.distanceM)),
    bitrateMbps,
    totalBandwidthMbps,
    gbPerDayPerCamera,
    totalStorageTb,
  };
}

export const DEFAULT_INPUT: SimInput = {
  sensor: '1/2.8"',
  resW: 1920,
  resH: 1080,
  focalMm: 4,
  installHeightM: 3,
  distanceM: 8,
  targetHeightM: 1.5,
  tiltDeg: 20,
  fps: 25,
  codec: 'H.264',
  retentionDays: 30,
  cameras: 4,
};

export type SystemTotals = {
  cameraCount: number;
  totalBandwidthMbps: number;
  totalStorageTb: number;
  weakestCamera: string | null;
};

/**
 * Menjumlahkan beberapa kamera yang berbeda konfigurasinya. Setiap entri memakai retensinya sendiri.
 * weakestCamera adalah nama kamera dengan PPM terendah, sebagai petunjuk titik paling lemah.
 */
export function summarize(cams: { name: string; input: SimInput }[]): SystemTotals {
  let bw = 0;
  let tb = 0;
  let weakest: { name: string; ppm: number } | null = null;
  for (const c of cams) {
    const r = calculate({ ...c.input, cameras: 1 });
    bw += r.bitrateMbps;
    tb += (r.gbPerDayPerCamera * c.input.retentionDays) / 1000;
    if (!weakest || r.ppm < weakest.ppm) weakest = { name: c.name, ppm: r.ppm };
  }
  return {
    cameraCount: cams.length,
    totalBandwidthMbps: bw,
    totalStorageTb: tb,
    weakestCamera: weakest?.name ?? null,
  };
}
