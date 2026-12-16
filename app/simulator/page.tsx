'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  CODECS, DEFAULT_INPUT, RESOLUTIONS, SENSORS, calculate,
  type CodecName, type SensorName, type SimInput,
} from '@/lib/cctv';
import { PlanView, SideView, Scene3D, type PlanImage } from './views';

const fmt = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '∞');

export default function SimulatorPage() {
  const [input, setInput] = useState<SimInput>(DEFAULT_INPUT);
  const [resIndex, setResIndex] = useState(3);
  const [yawDeg, setYawDeg] = useState(0);
  const [orbitDeg, setOrbitDeg] = useState(35);
  const [camX, setCamX] = useState(0);
  const [camY, setCamY] = useState(0);
  const [planImg, setPlanImg] = useState<{ url: string; aspect: number } | null>(null);
  const [planWidthM, setPlanWidthM] = useState(20);
  const [planError, setPlanError] = useState<string | null>(null);
  const result = useMemo(() => calculate(input), [input]);

  // Hapus object URL lama saat denah diganti atau komponen dilepas.
  useEffect(() => () => { if (planImg) URL.revokeObjectURL(planImg.url); }, [planImg]);

  const plan: PlanImage | null = planImg ? { url: planImg.url, aspect: planImg.aspect, widthM: planWidthM } : null;

  const set = <K extends keyof SimInput>(key: K, value: SimInput[K]) =>
    setInput((prev) => ({ ...prev, [key]: value }));
  const num = (key: keyof SimInput) => (e: ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    if (Number.isFinite(v)) set(key, v as never);
  };

  function onResolution(index: number) {
    setResIndex(index);
    const r = RESOLUTIONS[index];
    setInput((prev) => ({ ...prev, resW: r.w, resH: r.h }));
  }

  function onPlanFile(e: ChangeEvent<HTMLInputElement>) {
    setPlanError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|svg\+xml)$/.test(file.type)) {
      setPlanError('Format denah harus PNG, JPG, atau SVG. Berkas AutoCAD (DWG) dan Visio (VSDX) belum didukung; ekspor dulu sebagai gambar.');
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setPlanImg((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return { url, aspect: img.naturalHeight / img.naturalWidth };
      });
      setCamX(0);
      setCamY(0);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setPlanError('Gambar denah tidak bisa dibaca.');
    };
    img.src = url;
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

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 1fr) minmax(300px, 1.5fr)', gap: '1.5rem', alignItems: 'start' }}>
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
          <label>Arah kamera / yaw (°) · {yawDeg}°
            <input type="range" min={0} max={359} step={1} value={yawDeg} onChange={(e) => setYawDeg(Number(e.target.value))} style={{ width: '100%' }} />
          </label>
          <label>Orbit tampilan 3D (°) · {orbitDeg}°
            <input type="range" min={0} max={359} step={1} value={orbitDeg} onChange={(e) => setOrbitDeg(Number(e.target.value))} style={{ width: '100%' }} />
          </label>

          <h2 style={{ margin: '0.5rem 0 0' }}>Denah</h2>
          <label>Gambar denah (PNG, JPG, SVG)
            <input type="file" accept="image/png,image/jpeg,image/svg+xml" onChange={onPlanFile} style={{ width: '100%' }} />
          </label>
          {planError && <p role="alert" style={{ color: '#ff8a8a', margin: 0 }}>{planError}</p>}
          {planImg && (
            <label>Lebar denah sebenarnya (m)
              <input type="number" min={1} max={500} step={0.5} value={planWidthM} onChange={(e) => setPlanWidthM(Number(e.target.value) || 1)} style={{ width: '100%' }} />
            </label>
          )}
          <p style={{ margin: 0, color: '#8a93a8', fontSize: 13 }}>
            Denah hanya ditampilkan di browser Anda dan tidak diunggah ke server. Klik di denah untuk meletakkan kamera.
          </p>
          <button type="button" onClick={() => { setCamX(0); setCamY(0); }}>Reset posisi kamera</button>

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
            <strong>Denah 2D</strong>
            <PlanView
              input={input}
              result={result}
              camX={camX}
              camY={camY}
              yawDeg={yawDeg}
              plan={plan}
              onPlace={(dx, dy) => { setCamX((x) => x + dx); setCamY((y) => y + dy); }}
            />
            <strong>Tampilan 3D</strong>
            <Scene3D input={input} result={result} yawDeg={yawDeg} orbitDeg={orbitDeg} />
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
