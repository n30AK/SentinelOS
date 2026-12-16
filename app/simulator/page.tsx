'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  CODECS, DEFAULT_INPUT, RESOLUTIONS, SENSORS, calculate, summarize,
  type CodecName, type SensorName, type SimInput,
} from '@/lib/cctv';
import { toCsv, toWordHtml } from '@/lib/export';
import { analyzeCoverage, type CamSpec } from '@/lib/agents/coverage';
import { coverageReportHtml } from '@/lib/agents/report';
import { PlanView, SideView, Scene3D, type PlanCam, type PlanImage } from './views';

type Cam = { id: string; name: string; input: SimInput; x: number; y: number; yawDeg: number };

const fmt = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '∞');
let camSeq = 1;
const newId = () => `cam-${camSeq++}`;

const resIndexOf = (i: SimInput) =>
  Math.max(0, RESOLUTIONS.findIndex((r) => r.w === i.resW && r.h === i.resH));

export default function SimulatorPage() {
  const [cams, setCams] = useState<Cam[]>([{ id: newId(), name: 'Kamera 1', input: { ...DEFAULT_INPUT, cameras: 1 }, x: 0, y: 0, yawDeg: 0 }]);
  const [activeId, setActiveId] = useState(cams[0].id);
  const [orbitDeg, setOrbitDeg] = useState(35);
  const [planImg, setPlanImg] = useState<{ url: string; aspect: number } | null>(null);
  const [planWidthM, setPlanWidthM] = useState(20);
  const [planError, setPlanError] = useState<string | null>(null);

  const active = cams.find((c) => c.id === activeId) ?? cams[0];
  const result = useMemo(() => calculate(active.input), [active.input]);
  const totals = useMemo(() => summarize(cams.map((c) => ({ name: c.name, input: c.input }))), [cams]);
  const planCams: PlanCam[] = cams.map((c) => ({ ...c, result: calculate(c.input) }));
  const findings = useMemo(() => analyzeCoverage(cams as CamSpec[]), [cams]);
  const sevColor = { critical: '#ff8a8a', warning: '#ffb020', info: '#8ab4ff' } as const;

  // Lepas object URL denah saat diganti atau komponen dilepas.
  useEffect(() => () => { if (planImg) URL.revokeObjectURL(planImg.url); }, [planImg]);
  const plan: PlanImage | null = planImg ? { url: planImg.url, aspect: planImg.aspect, widthM: planWidthM } : null;

  function patchActive(patch: Partial<Cam>) {
    setCams((cs) => cs.map((c) => (c.id === active.id ? { ...c, ...patch } : c)));
  }
  const setInput = <K extends keyof SimInput>(key: K, value: SimInput[K]) =>
    patchActive({ input: { ...active.input, [key]: value } });
  const num = (key: keyof SimInput) => (e: ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    if (Number.isFinite(v)) setInput(key, v as never);
  };

  function onResolution(index: number) {
    const r = RESOLUTIONS[index];
    setInput('resW', r.w);
    setInput('resH', r.h);
  }

  function addCamera() {
    const id = newId();
    const n = cams.length + 1;
    setCams((cs) => [...cs, { id, name: `Kamera ${n}`, input: { ...active.input }, x: active.x + 6, y: active.y, yawDeg: active.yawDeg }]);
    setActiveId(id);
  }

  function removeActive() {
    if (cams.length <= 1) return;
    const rest = cams.filter((c) => c.id !== active.id);
    setCams(rest);
    setActiveId(rest[0].id);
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
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setPlanError('Gambar denah tidak bisa dibaca.');
    };
    img.src = url;
  }

  function download(name: string, content: string, type: string) {
    const blob = new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const camHeader = ['Kamera', 'Sensor', 'Resolusi', 'Fokus (mm)', 'Tinggi (m)', 'Jarak (m)', 'Kemiringan (°)', 'Retensi (hari)', 'PPM', 'Tingkat pengenalan', 'Jangkauan jauh (m)', 'Bitrate (Mbps)', 'Penyimpanan per hari (GB)'];
  function cameraRows(): (string | number)[][] {
    return cams.map((c) => {
      const r = calculate(c.input);
      const res = RESOLUTIONS[resIndexOf(c.input)].label;
      return [c.name, c.input.sensor, res, c.input.focalMm, c.input.installHeightM, c.input.distanceM, c.input.tiltDeg, c.input.retentionDays,
        fmt(r.ppm, 0), r.idLevel, fmt(r.farM, 1), fmt(r.bitrateMbps, 2), fmt(r.gbPerDayPerCamera, 1)];
    });
  }
  const totalRows = (): (string | number)[][] => [
    ['Jumlah kamera', totals.cameraCount],
    ['Total bandwidth (Mbps)', fmt(totals.totalBandwidthMbps, 1)],
    ['Total penyimpanan (TB)', fmt(totals.totalStorageTb, 2)],
    ['Kamera dengan PPM terendah', totals.weakestCamera ?? '-'],
  ];

  function exportCsv() {
    download('simulasi-cctv.csv', '\uFEFF' + toCsv([camHeader, ...cameraRows(), [], ['Ringkasan sistem', ''], ...totalRows()]), 'text/csv;charset=utf-8');
  }
  function exportWord() {
    const html = toWordHtml('Laporan Simulasi CCTV', [
      { heading: 'Kamera', rows: [camHeader, ...cameraRows()] },
      { heading: 'Ringkasan sistem', rows: [['Item', 'Nilai'], ...totalRows()] },
    ]);
    download('simulasi-cctv.doc', html, 'application/msword');
  }

  function exportAnalysis() {
    download('analisis-cakupan-cctv.doc', coverageReportHtml(cams.map((c) => ({ name: c.name, input: c.input })), findings), 'application/msword');
  }

  return (
    <div style={{ display: 'grid', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0 }}>Simulator Desain CCTV</h1>
        <Link href="/">← Dashboard</Link>
      </header>
      <p style={{ margin: 0 }}>
        Estimasi sudut pandang, pixel density, bandwidth, dan penyimpanan untuk beberapa kamera. Hasil adalah pendekatan geometri, bukan pengganti perangkat lunak desain profesional.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 1fr) minmax(300px, 1.5fr)', gap: '1.5rem', alignItems: 'start' }}>
        <section style={{ display: 'grid', gap: '0.6rem' }}>
          <h2 style={{ margin: 0 }}>Daftar kamera</h2>
          <label>Kamera aktif
            <select value={active.id} onChange={(e) => setActiveId(e.target.value)} style={{ width: '100%' }}>
              {cams.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" onClick={addCamera}>+ Tambah kamera</button>
            <button type="button" onClick={removeActive} disabled={cams.length <= 1}>Hapus kamera aktif</button>
          </div>
          <label>Nama kamera
            <input type="text" value={active.name} onChange={(e) => patchActive({ name: e.target.value.slice(0, 40) })} style={{ width: '100%' }} />
          </label>

          <h2 style={{ margin: '0.5rem 0 0' }}>Parameter kamera aktif</h2>
          <label>Ukuran sensor
            <select value={active.input.sensor} onChange={(e) => setInput('sensor', e.target.value as SensorName)} style={{ width: '100%' }}>
              {Object.keys(SENSORS).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label>Resolusi
            <select value={resIndexOf(active.input)} onChange={(e) => onResolution(Number(e.target.value))} style={{ width: '100%' }}>
              {RESOLUTIONS.map((r, i) => <option key={r.label} value={i}>{r.label}</option>)}
            </select>
          </label>
          <label>Panjang fokus (mm)
            <input type="number" min={1} max={50} step={0.1} value={active.input.focalMm} onChange={num('focalMm')} style={{ width: '100%' }} />
          </label>
          <label>Tinggi pemasangan (m)
            <input type="number" min={0.5} max={50} step={0.1} value={active.input.installHeightM} onChange={num('installHeightM')} style={{ width: '100%' }} />
          </label>
          <label>Jarak horizontal ke target (m)
            <input type="number" min={0} max={200} step={0.5} value={active.input.distanceM} onChange={num('distanceM')} style={{ width: '100%' }} />
          </label>
          <label>Tinggi target (m)
            <input type="number" min={0} max={3} step={0.1} value={active.input.targetHeightM} onChange={num('targetHeightM')} style={{ width: '100%' }} />
          </label>
          <label>Kemiringan kamera ke bawah (°)
            <input type="number" min={0} max={89} step={1} value={active.input.tiltDeg} onChange={num('tiltDeg')} style={{ width: '100%' }} />
          </label>
          <label>Arah kamera / yaw (°) · {active.yawDeg}°
            <input type="range" min={0} max={359} step={1} value={active.yawDeg} onChange={(e) => patchActive({ yawDeg: Number(e.target.value) })} style={{ width: '100%' }} />
          </label>
          <label>Posisi X / Y di denah (m)
            <span style={{ display: 'flex', gap: '0.5rem' }}>
              <input type="number" step={0.5} value={active.x} onChange={(e) => patchActive({ x: Number(e.target.value) || 0 })} style={{ width: '50%' }} />
              <input type="number" step={0.5} value={active.y} onChange={(e) => patchActive({ y: Number(e.target.value) || 0 })} style={{ width: '50%' }} />
            </span>
          </label>

          <h2 style={{ margin: '0.5rem 0 0' }}>Rekaman</h2>
          <label>Frame per detik
            <input type="number" min={1} max={60} step={1} value={active.input.fps} onChange={num('fps')} style={{ width: '100%' }} />
          </label>
          <label>Kompresi
            <select value={active.input.codec} onChange={(e) => setInput('codec', e.target.value as CodecName)} style={{ width: '100%' }}>
              {(Object.keys(CODECS) as CodecName[]).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>Retensi rekaman (hari)
            <input type="number" min={1} max={365} step={1} value={active.input.retentionDays} onChange={num('retentionDays')} style={{ width: '100%' }} />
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
            Denah hanya ditampilkan di browser Anda dan tidak diunggah ke server. Klik di denah untuk memindahkan kamera aktif.
          </p>

          <h2 style={{ margin: '0.5rem 0 0' }}>Ekspor</h2>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={exportCsv}>Unduh CSV (Excel)</button>
            <button type="button" onClick={exportWord}>Unduh Word (.doc)</button>
          </div>
        </section>

        <section style={{ display: 'grid', gap: '1rem' }}>
          <h2 style={{ margin: 0 }}>Hasil · {active.name}</h2>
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
              <Row label="Bitrate kamera ini" value={`${fmt(result.bitrateMbps, 2)} Mbps`} />
              <Row label="Penyimpanan per hari" value={`${fmt(result.gbPerDayPerCamera, 1)} GB`} />
            </tbody>
          </table>
          <h2 style={{ margin: 0 }}>Ringkasan sistem ({totals.cameraCount} kamera)</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              <Row label="Total bandwidth" value={`${fmt(totals.totalBandwidthMbps, 1)} Mbps`} />
              <Row label="Total penyimpanan (sesuai retensi tiap kamera)" value={`${fmt(totals.totalStorageTb, 2)} TB`} />
              <Row label="Kamera dengan PPM terendah" value={totals.weakestCamera ?? '-'} />
            </tbody>
          </table>
          <h2 style={{ margin: 0 }}>Analisis cakupan</h2>
          {findings.length === 0 ? (
            <p style={{ margin: 0 }}>Tidak ada temuan. Desain memenuhi aturan dasar.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: '1.2rem', display: 'grid', gap: '0.35rem' }}>
              {findings.map((f, i) => (
                <li key={i}><strong style={{ color: sevColor[f.severity] }}>{f.severity}</strong> · {f.message}</li>
              ))}
            </ul>
          )}
          <div><button type="button" onClick={exportAnalysis}>Unduh laporan analisis (.doc)</button></div>
          <p style={{ margin: 0, color: '#8a93a8', fontSize: 13 }}>
            Analisis ini memakai aturan tetap (tanpa AI). Ringkasan laporan memakai templat.
          </p>
          <p style={{ margin: 0, color: '#8a93a8', fontSize: 13 }}>
            Ambang pengenalan umum: deteksi ≥ 25 PPM, pengenalan ≥ 125 PPM, identifikasi ≥ 250 PPM.
          </p>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            <strong>Denah 2D</strong>
            <PlanView cams={planCams} activeId={active.id} plan={plan} onPlace={(x, y) => patchActive({ x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) })} />
            <strong>Tampilan 3D (kamera aktif)</strong>
            <label>Orbit tampilan 3D (°) · {orbitDeg}°
              <input type="range" min={0} max={359} step={1} value={orbitDeg} onChange={(e) => setOrbitDeg(Number(e.target.value))} style={{ width: '100%' }} />
            </label>
            <Scene3D input={active.input} result={result} yawDeg={active.yawDeg} orbitDeg={orbitDeg} />
            <strong>Tampilan 2D samping (kamera aktif)</strong>
            <SideView input={active.input} result={result} />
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
