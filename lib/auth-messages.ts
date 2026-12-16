/** Mengubah error autentikasi Supabase menjadi pesan yang bisa dipahami pengguna. */
export function loginErrorMessage(err: { message?: string } | null | undefined): string {
  const msg = err?.message ?? '';
  if (/failed to fetch|networkerror|load failed/i.test(msg)) {
    return 'Browser tidak bisa menghubungi Supabase. Periksa koneksi internet dan konfigurasi URL Supabase.';
  }
  if (/invalid login credentials/i.test(msg)) return 'Email atau kata sandi salah.';
  if (/email not confirmed/i.test(msg)) return 'Email belum dikonfirmasi. Konfirmasi user di Supabase Dashboard.';
  if (/rate limit|too many/i.test(msg)) return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.';
  return `Gagal masuk: ${msg || 'kesalahan tidak diketahui'}`;
}
