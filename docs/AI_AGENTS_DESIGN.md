# Rancangan: multi-agen AI untuk SentinelOS

Status: **sebagian diimplementasikan.** Bagian deterministik sudah ada (lihat bagian "Sudah diimplementasikan"). Bagian model belum ada karena penyedia model dan kebijakan denah belum diputuskan.

Catatan istilah: "agent" di kode SentinelOS saat ini berarti *agent host* (program di mesin yang mengirim heartbeat dan event). Dokumen ini membahas *agen AI*, yaitu komponen yang memakai model bahasa atau visi.

## Prinsip

1. **Perhitungan tetap kode, bukan model.** PPM, FOV, bitrate, dan penyimpanan sudah deterministik di `lib/cctv.ts` dan `lib/geometry.ts`. Model tidak dipakai untuk aritmetika. Ini lebih cepat, murah, dan bisa diuji.
2. **Model hanya untuk penilaian dan bahasa.** Contoh: membaca denah, menilai celah cakupan, menulis laporan dan saran.
3. **Keluaran antar-agen harus berupa JSON yang divalidasi skema.** Tidak ada teks bebas yang diteruskan dari satu agen ke agen berikutnya.
4. **Pekerjaan berat tidak berjalan di jalur permintaan.** Dijalankan sebagai job asinkron, dengan hasil di-cache berdasarkan hash input.
5. **Manusia memverifikasi langkah yang berisiko.** Contoh: skala denah harus dikonfirmasi pengguna sebelum dipakai.

## Agen yang diusulkan

| Agen | Input | Output | Jenis |
|---|---|---|---|
| Pembaca denah | Gambar PNG/JPG/SVG | Dinding, bukaan, skala, daftar area (JSON) | Model visi + validasi |
| Pembangun 3D | JSON denah + posisi kamera | Scene 3D (data untuk three.js) | Kode deterministik |
| Analis cakupan | Hasil simulator semua kamera | Celah buta, kamera PPM rendah, tumpang tindih | Aturan kode + model untuk penjelasan |
| Perancang | Target pengenalan, ruangan | Usulan jumlah dan posisi kamera | Optimasi kode, model untuk alasan |
| Pelapor | Hasil simulasi, event, host | Dokumen Word/PDF, ringkasan eksekutif | Templat + model untuk narasi |
| Triage alert | Event critical/warning terbaru | Prioritas, kemungkinan penyebab, langkah awal | Model, dengan konteks host dan riwayat |
| Orkestrator | Permintaan pengguna | Rencana urutan agen | Aturan (router), bukan model, untuk tahap awal |

## Alur

```
Pengguna → Orkestrator (aturan)
              ├─ Pembaca denah ──► (konfirmasi skala oleh pengguna)
              ├─ Pembangun 3D (kode)
              ├─ Analis cakupan / Perancang
              ├─ Pelapor
              └─ Triage alert
```

## Infrastruktur ringan

- **Tabel `agent_jobs`** di Supabase: `id, owner_id, kind, status (queued|running|done|failed), input jsonb, output jsonb, input_hash, created_at`. RLS per `owner_id`, sama seperti tabel lain.
- **Worker**: Supabase Edge Function yang dipanggil oleh cron atau webhook, atau proses terpisah. Permintaan UI hanya membuat job dan membaca hasilnya.
- **Cache**: jika `input_hash` sama dengan job yang sudah `done`, hasil lama dipakai dan model tidak dipanggil.
- **Model kecil untuk tugas sederhana** (klasifikasi severity, ringkasan singkat). Model besar hanya untuk pembacaan denah dan analisis yang kompleks.
- **Batas biaya**: batas token per job dan batas job per pengguna per hari.
- **Dependensi berat dimuat lazy.** Tampilan 3D (three.js) dan pembaca denah dimuat hanya saat dibutuhkan, agar halaman awal tetap ringan.

## Hal yang perlu diputuskan

1. **Penyedia model dan kunci API.** Sandbox pengembangan hanya bisa mengakses github, npm, pypi, dan registry terkait. Panggilan ke penyedia model tidak bisa diuji dari sandbox ini.
2. **Denah dikirim ke penyedia model eksternal?** Denah adalah data sensitif tentang bangunan. Ini perlu persetujuan eksplisit, atau pemrosesan di server sendiri.
3. **Prioritas.** Usulan urutan: (a) triage alert, karena data sudah ada di sistem; (b) pelapor, karena tidak butuh visi; (c) analis cakupan; (d) pembaca denah dan 3D, yang paling kompleks.

## Yang belum dibuat

- Tidak ada pemanggilan model di kode. Tidak ada tabel `agent_jobs`. Tidak ada worker.
- Pembaca denah dan 3D berbasis gambar belum ada.

## Sudah diimplementasikan (tanpa model)

- `lib/agents/coverage.ts`: analis cakupan dengan aturan tetap. Temuan: di bawah deteksi (kritis), di bawah pengenalan, target di luar jangkauan lantai, kemiringan jauh dari ideal, dan kamera berdekatan yang searah. Ditampilkan di simulator.
- `lib/agents/triage.ts`: triage alert terbuka berdasarkan severity, pengulangan per host dan jenis, serta kebaruan. Belum ditampilkan di dashboard.
- `lib/agents/report.ts`: laporan analisis (.doc) dengan narasi templat. Narator dapat diganti dengan model nanti tanpa mengubah struktur laporan.
- 59 unit test lulus (`tests/agents.test.ts` dan lainnya).

Yang masih menunggu keputusan: penyedia model, kebijakan pengiriman denah, dan worker untuk job asinkron.
