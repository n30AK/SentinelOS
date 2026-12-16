# SentinelOS

Platform monitoring dan keamanan host. Dibangun dengan **Next.js (App Router) + TypeScript** dan **Supabase** sebagai backend (Auth, Postgres, RLS).

## Struktur

```
app/                 Halaman dan Server Actions (dashboard, login)
lib/severity.ts      Logika murni: severity, status host dari heartbeat
lib/supabase/        Klien Supabase untuk server (SSR cookies)
supabase/migrations/ Skema database (tabel hosts & events, RLS, trigger)
tests/               Unit test (Vitest)
docs/                Status proyek dan catatan
```

## Menjalankan secara lokal

```bash
npm install
cp .env.example .env.local   # isi URL dan publishable key Supabase
npm run dev                  # http://localhost:3000
```

Buat user di Supabase Auth (Dashboard > Authentication > Users) untuk masuk.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run lint` | Type-check (`tsc --noEmit`) |
| `npm test` | Unit test Vitest |
| `npm run build` | Build produksi |

## Model keamanan

- Setiap baris di `hosts` dan `events` memiliki `owner_id`. RLS membatasi akses hanya untuk pemilik.
- Trigger `events_host_owner_check` memastikan event hanya merujuk host milik pemilik yang sama.
- Kunci yang dipakai aplikasi adalah publishable key. Jangan pernah menaruh secret key di kode klien.

## Roadmap singkat

- [ ] Endpoint ingestion heartbeat dan event dari agent (Route Handler dengan token per host)
- [ ] Aturan alert dan notifikasi
- [ ] Halaman detail host dan grafik event
- [ ] Pengujian end-to-end dan CI
