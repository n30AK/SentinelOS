# SentinelOS — Project Status

Diperbarui: 2026-12-16

## Keputusan

| Aspek | Pilihan | Alasan |
|---|---|---|
| Jenis produk | Platform monitoring dan keamanan host | Dikonfirmasi pemilik proyek |
| Frontend/Backend | Next.js 15 (App Router) + TypeScript | Satu codebase untuk UI dan Server Actions |
| Backend data | Supabase (Auth, Postgres, RLS) | Dikonfirmasi pemilik proyek |
| Testing | Vitest | Ringan, native TypeScript |

## Yang sudah dikerjakan

- Skema awal di `supabase/migrations/20261216000000_init_monitoring_schema.sql`, sudah diterapkan ke project Supabase `SentinelOS` (`pnznrpsmpqpckozyfogc`). RLS aktif, 4 policy di `hosts`, 3 di `events`, dan trigger kepemilikan host.
- Login email dan kata sandi (Supabase Auth).
- Dashboard: tambah host, daftar host dengan status dari heartbeat, dan event terbaru.
- Logika murni `lib/severity.ts` dengan 7 unit test (lulus).
- `npm run build` dan type-check lulus.

- Migrasi 2 `agent_ingestion` diterapkan: token per host (SHA-256), fungsi `ingest_heartbeat` dan `ingest_event` (security definer, dapat dipanggil role anon), kolom `acknowledged_at`, dan policy acknowledge.
- Endpoint `POST /api/ingest/heartbeat` dan `POST /api/ingest/event`.
- Halaman detail host dengan tampilan token sekali (cookie 5 menit) dan rotasi token.
- Acknowledge alert dari dashboard.
- Pengujian integrasi SQL `supabase/tests/rls_and_ingestion.sql` lulus 8/8 di project live (dengan rollback). Kontrol negatif memastikan kegagalan terlapor.
- CI GitHub Actions (`.github/workflows/ci.yml`): type-check, unit test, build. Hijau pada setiap commit terakhir di branch.
- 59 unit test lulus (11 berkas, termasuk agents, ingest-routes, notify, export).
- Analis cakupan deterministik di simulator dan laporan analisis (.doc). Triage alert ada di `lib/agents/triage.ts` tetapi belum ditampilkan di dashboard.
- Rate limit ingestion: migrasi `20261216020000_ingest_rate_limit` (tabel `ingest_rate_limits` dan fungsi `ingest_rate_check`). Batas: 300/menit per IP, 30/menit heartbeat per token, 120/menit event per token. Pengujian SQL di `supabase/tests/rate_limit.sql` lulus di project live. Gagal terbuka bila penghitung error.
- Notifikasi webhook untuk alert critical lewat `SENTINEL_ALERT_WEBHOOK_URL` (opsional). Kegagalan webhook tidak menggagalkan ingestion.
- Simulator multi-kamera: daftar kamera dengan posisi di denah, total bandwidth dan penyimpanan sistem, serta ekspor CSV (Excel) dan Word (.doc).
- Simulator desain CCTV di `/simulator` (tanpa login): FOV, PPM/PPF, tingkat pengenalan, jangkauan lantai, bitrate, bandwidth, penyimpanan. Tampilan 2D atas dan samping, tampilan 3D perspektif dengan orbit, dan denah 2D (PNG/JPG/SVG) dengan kamera yang diletakkan dengan klik. Denah tidak diunggah ke server. DWG dan VSDX belum didukung.
- Tombol uji di detail host: tandai online dan kirim event uji lewat RLS.

## Keterbatasan yang diketahui

- Endpoint ingestion belum diuji end-to-end lewat HTTP terhadap Supabase dari sandbox pengembangan karena sandbox tidak bisa menjangkau `supabase.co`. Jalur SQL dan route (dengan klien palsu) sudah diuji.
- Rate limit gagal terbuka: bila database tidak bisa dijangkau, permintaan diterima.
- Token tampil di cookie httpOnly selama 5 menit setelah dibuat. Setelah itu tidak bisa dilihat lagi, hanya bisa diganti.

## Belum dikerjakan

- Notifikasi email (perlu pilihan penyedia pengiriman email).
- Grafik dan retensi data.
- Import denah DWG (AutoCAD) dan VSDX (Visio). Perlu parser atau layanan konversi di server.
- Verifikasi visual tampilan SVG simulator di browser (sandbox tidak bisa menampilkan halaman dengan benar).
