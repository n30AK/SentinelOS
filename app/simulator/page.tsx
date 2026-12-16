'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  CODECS, DEFAULT_INPUT, RESOLUTIONS, SENSORS, calculate,
  type CodecName, type SensorName, type SimInput,
} from '@/lib/cctv';
import { SideView, TopView } from './views';

const fmt = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '∞');

export default function SimulatorPage() {
  const [input, setInput] = useState<SimInput>(DEFAULT_INPUT);
  const [resIndex, setResIndex] = useState(3);
  const result = useMemo(() => calculate(input), [input]);

  const set = <K extends keyof SimInput>(key: K, value: SimInput[K]) =>
    setInput((prev) => ({ ...prev, [key]: value }));
  const num = (key: keyof SimInput) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    if (Number.isFinite(v)) set(key, v as never);
  };

  function onResolution(index: number) {
    setResIndex(index);
    const r = RESOLUTIONS[index];
    setInput((prev) => ({ ...prev, resW: r.w, resH: r.h }));
  }

  return (
    <div style={{ display: 'grid', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0 }}>Simulator Desain CCTV</h1>
        <Link href="/">← Dashboard</Link>
      </header>
      <p style={{ margin: 0 }}>
        Estimasi sudut pandang, pixel density, bandwidth, dan penyimpanan untuk satu kamera. Hasil adalah pendekatan geometri, bukan pengganti perangkat lunak desain profesional.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 1fr) minmax(280px, 1.4fr)', gap: '1.5rem', alignItems: 'start' }}>
        <section style={{ display: 'grid', gap: '0.6rem' }}>
          <h2 style={{ margin: 0 }}>Parameter</h2>
          <label>Ukuran sensor
            <select value={input.sensor} onChange={(e) => set('sensor', e.target.value as SensorName)} style={{ width: '100%' }}>
              {Object.keys(SENSORS).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label>Resolusi
            <select value={resIndex} onChange={(e) => onResolution(Number(e.target.value))} style={{ width: '100%' }}>
              {RESOLUTIONS.map((r, i) => <option key={r.label} value={i}>{r.label}</option>)}
            </select>
          </label>
          <label>Panjang fokus (mm)
            <input type="number" min={1} max={50} step={0.1} value={input.focalMm} onChange={num('focalMm')} style={{ width: '100%' }} />
          </label>
          <label>Tinggi pemasangan (m)
            <input type="number" min={0.5} max={50} step={0.1} value={input.installHeightM} onChange={num('installHeightM')} style={{ width: '100%' }} />
          </label>
          <label>Jarak horizontal ke target (m)
            <input type="number" min={0} max={200} step={0.5} value={input.distanceM} onChange={num('distanceM')} style={{ width: '100%' }} />
          </label>
          <label>Tinggi target (m)
            <input type="number" min={0} max={3} step={0.1} value={input.targetHeightM} onChange={num('targetHeightM')} style={{ width: '100%' }} />
          </label>
          <label>Kemiringan kamera ke bawah (°)
            <input type="number" min={0} max={89} step={1} value={input.tiltDeg} onChange={num('tiltDeg')} style={{ width: '100%' }} />
          </label>
          <h2 style={{ margin: '0.5rem 0 0' }}>Bandwidth &amp; penyimpanan</h2>
          <label>Frame per detik
            <input type="number" min={1} max={60} step={1} value={input.fps} onChange={num('fps')} style={{ width: '100%' }} />
          </label>
          <label>Kompresi
            <select value={input.codec} onChange={(e) => set('codec', e.target.value as CodecName)} style={{ width: '100%' }}>
              {(Object.keys(CODECS) as CodecName[]).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>Retensi rekaman (hari)
            <input type="number" min={1} max={365} step={1} value={input.retentionDays} onChange={num('retentionDays')} style={{ width: '100%' }} />
          </label>
          <label>Jumlah kamera
            <input type="number" min={1} max={256} step={1} value={input.cameras} onChange={num('cameras')} style={{ width: '100%' }} />
          </label>
        </section>

        <section style={{ display: 'grid', gap: '1rem' }}>
          <h2 style={{ margin: 0 }}>Hasil</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              <Row label="Sudut horizontal" value={`${fmt(result.hfovDeg)}°`} />
              <Row label="Sudut vertikal" value={`${fmt(result.vfovDeg)}°`} />
              <Row label="Lebar bidang di target" value={`${fmt(result.footprintWM, 2)} m`} />
              <Row label="Pixel per meter (PPM)" value={fmt(result.ppm, 0)} />
              <Row label="Pixel per kaki (PPF)" value={fmt(result.ppf, 0)} />
              <Row label="Tingkat pengenalan" value={result.idLevel} />
              <Row label="Jangkauan lantai" value={`${fmt(result.nearM)} m – ${fmt(result.farM, 1)} m`} />
              <Row label="Kemiringan ideal ke target" value={`${fmt(result.requiredTiltDeg)}°`} />
              <Row label="Bitrate per kamera" value={`${fmt(result.bitrateMbps, 2)} Mbps`} />
              <Row label={`Total bandwidth (${input.cameras} kamera)`} value={`${fmt(result.totalBandwidthMbps, 1)} Mbps`} />
              <Row label="Penyimpanan per kamera per hari" value={`${fmt(result.gbPerDayPerCamera, 1)} GB`} />
              <Row label={`Total penyimpanan (${input.retentionDays} hari)`} value={`${fmt(result.totalStorageTb, 2)} TB`} />
            </tbody>
          </table>
          <p style={{ margin: 0, color: '#8a93a8', fontSize: 13 }}>
            Ambang pengenalan umum: deteksi ≥ 25 PPM, pengenalan ≥ 125 PPM, identifikasi ≥ 250 PPM.
          </p>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            <strong>Tampilan 2D atas</strong>
            <TopView input={input} result={result} />
            <strong>Tampilan 2D samping</strong>
            <SideView input={input} result={result} />
          </div>
        </section>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <tr style={{ borderTop: '1px solid #232b45' }}>
      <td style={{ padding: '0.35rem 0' }}>{label}</td>
      <td style={{ padding: '0.35rem 0', textAlign: 'right' }}><strong>{value}</strong></td>
    </tr>
  );
}
