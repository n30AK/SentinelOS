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
- 32 unit test lulus (7 berkas: severity, ingest, tokens, auth-messages, cctv, geometry).
- Simulator desain CCTV di `/simulator` (tanpa login): FOV, PPM/PPF, tingkat pengenalan, jangkauan lantai, bitrate, bandwidth, penyimpanan. Tampilan 2D atas dan samping, tampilan 3D perspektif dengan orbit, dan denah 2D (PNG/JPG/SVG) dengan kamera yang diletakkan dengan klik. Denah tidak diunggah ke server. DWG dan VSDX belum didukung.
- Tombol uji di detail host: tandai online dan kirim event uji lewat RLS.

## Keterbatasan yang diketahui

- Endpoint ingestion belum diuji end-to-end lewat HTTP terhadap Supabase dari sandbox pengembangan karena sandbox tidak bisa menjangkau `supabase.co`. Jalur SQL sudah diuji langsung di database.
- Belum ada rate limiting pada endpoint ingestion.
- Token tampil di cookie httpOnly selama 5 menit setelah dibuat. Setelah itu tidak bisa dilihat lagi, hanya bisa diganti.

## Belum dikerjakan

- Rate limiting ingestion.
- Notifikasi (email/webhook) untuk alert critical.
- Grafik dan retensi data.
- Import denah DWG (AutoCAD) dan VSDX (Visio). Perlu parser atau layanan konversi di server.
- Banyak kamera dalam satu denah.
- Ekspor laporan Word dan Excel.
- Verifikasi visual tampilan SVG simulator di browser (sandbox tidak bisa menampilkan halaman dengan benar).
