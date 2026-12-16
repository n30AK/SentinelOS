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

## Belum dikerjakan

- Endpoint ingestion dari agent (heartbeat dan event).
- Alert dan notifikasi.
- CI.
- Pengujian RLS secara otomatis terhadap database.
