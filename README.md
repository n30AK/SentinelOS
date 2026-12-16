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

## Simulator desain CCTV (`/simulator`)

Halaman ini berjalan sepenuhnya di browser dan tidak memerlukan login.

- Sudut pandang horizontal dan vertikal dari ukuran sensor dan panjang fokus.
- Pixel per meter (PPM) dan pixel per kaki (PPF) pada jarak target, dengan tingkat deteksi, pengenalan, atau identifikasi.
- Jangkauan lantai dekat dan jauh, serta kemiringan ideal ke target.
- Estimasi bitrate, total bandwidth, dan penyimpanan untuk H.264, MPEG-4, atau MJPEG.
- Denah 2D: unggah gambar denah (PNG, JPG, SVG), atur lebar sebenarnya, lalu klik untuk meletakkan kamera. Arah kamera diatur dengan slider yaw.
- Tampilan 3D perspektif: frustum kamera, bidang target, dan orang, dengan orbit yang bisa diputar. Dibuat dengan proyeksi sendiri, bukan engine 3D.
- Tampilan 2D samping.
- DWG (AutoCAD) dan VSDX (Visio) belum didukung. Ekspor dulu sebagai gambar.

Rumus adalah pendekatan geometri dan estimasi bitrate, bukan pengganti perangkat lunak desain profesional.

## API ingestion (agent)

Setiap host punya token agent (ditampilkan sekali saat dibuat di halaman host; bisa diganti kapan saja).

```bash
# Heartbeat: tandai host online
curl -X POST https://<domain>/api/ingest/heartbeat \
  -H "Authorization: Bearer <TOKEN>"

# Event keamanan
curl -X POST https://<domain>/api/ingest/event \
  -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
  -d '{"severity":"critical","kind":"malware_detected","message":"..."}'
```

Respons: `401` untuk token salah, `400` untuk payload tidak valid, `201` untuk event tersimpan.

## Pengujian

- `npm test`: unit test logika murni (parsing, token, severity).
- `supabase/tests/rls_and_ingestion.sql`: 8 pengujian integrasi RLS dan ingestion. Dibungkus transaksi dan di-rollback. Jalankan di SQL editor Supabase.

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

- [x] Endpoint ingestion heartbeat dan event dari agent (token per host, disimpan sebagai SHA-256)
- [x] Acknowledge alert dan halaman detail host
- [x] Pengujian RLS dan ingestion (SQL) serta CI GitHub Actions
- [ ] Rate limiting pada endpoint ingestion
- [ ] Notifikasi (email/webhook) untuk alert critical
- [ ] Grafik event dan retensi data

## Keamanan ingestion

- Rate limit per IP (300/menit) dan per token agent (heartbeat 30/menit, event 120/menit). Melebihi batas: `429` dengan `Retry-After: 60`.
- Notifikasi critical: atur `SENTINEL_ALERT_WEBHOOK_URL` di server untuk menerima POST JSON setiap event critical.

## Simulator: multi-kamera dan ekspor

- Tambahkan beberapa kamera, lalu atur posisi tiap kamera di denah (klik atau isi X/Y).
- Ringkasan sistem menjumlahkan bandwidth dan penyimpanan tiap kamera dengan retensinya sendiri.
- Unduh hasil sebagai CSV (dibuka di Excel) atau Word (.doc). Nilai yang diawali `=`, `+`, `-`, `@` diberi apostrof agar tidak dieksekusi sebagai formula.

## Rancangan agen AI

Rancangan multi-agen (pembaca denah, analisis cakupan, pelapor, triage alert) ada di [`docs/AI_AGENTS_DESIGN.md`](docs/AI_AGENTS_DESIGN.md). Belum diimplementasikan.
