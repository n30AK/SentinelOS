# SentinelOS — Project Status

Dokumen ini mencatat kondisi proyek dan langkah berikutnya. Diperbarui secara otomatis oleh agen saat sesi kerja.

## Kondisi saat ini (2026-12-16)

| Sumber | Temuan |
|---|---|
| Repo `n30AK/SentinelOS` (branch `main`) | Hanya `README.md` berisi `# SentinelOS`. Tidak ada kode, tidak ada issue/PR. |
| Branch kerja `arena/075c75a0-sentinelos` | Berbasis commit `4888774`, belum ada pekerjaan sebelumnya. |
| Supabase project `SentinelOS` (ref `pnznrpsmpqpckozyfogc`, region `ap-northeast-2`) | Aktif dan sehat, tetapi kosong: 0 migration, 0 edge function, tidak ada tabel di schema `public`. |
| Google Drive | Tidak ditemukan file terkait "SentinelOS". |
| Dropbox | Tidak ditemukan file terkait "SentinelOS". |

## Yang belum diketahui (perlu konfirmasi pemilik proyek)

1. **Tujuan produk**: SentinelOS itu apa? (sistem operasi, platform monitoring/keamanan, aplikasi, dll.)
2. **Stack teknologi**: bahasa, framework, dan target runtime.
3. **Peran Supabase**: apakah project Supabase dipakai sebagai backend, dan skema apa yang diharapkan.
4. **Lingkup MVP**: fitur minimum untuk iterasi pertama.

## Langkah berikutnya yang disarankan

- [ ] Konfirmasi tujuan, stack, dan lingkup MVP (lihat daftar di atas).
- [ ] Tentukan struktur direktori kode sesuai stack yang dipilih.
- [ ] Rancang skema database Supabase dan simpan sebagai migration di repo.
- [ ] Siapkan pipeline CI dasar (lint + test).
