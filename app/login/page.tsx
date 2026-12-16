'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { createClient } from '@/lib/supabase/browser';
import { loginErrorMessage } from '@/lib/auth-messages';

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get('reason');
    if (reason === 'no-session') {
      setError('Sesi masuk tidak terbaca di browser. Pastikan cookie dan penyimpanan lokal tidak diblokir, lalu masuk lagi.');
    }
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get('email') ?? '').trim();
    const password = String(fd.get('password') ?? '');
    if (!email || !password) {
      setError('Isi email dan kata sandi.');
      return;
    }
    setBusy(true);
    const { error: authError } = await createClient().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (authError) {
      setError(loginErrorMessage(authError));
      return;
    }
    // Pastikan sesi benar-benar tersimpan sebelum pindah halaman.
    const { data: { session } } = await createClient().auth.getSession();
    if (!session) {
      setError('Login berhasil di server, tetapi sesi tidak tersimpan di browser. Periksa pengaturan cookie browser.');
      return;
    }
    // Navigasi penuh agar halaman berikutnya membaca cookie sesi yang baru.
    window.location.assign('/');
  }

  return (
    <section>
      <h1>Masuk ke SentinelOS</h1>
      {error && <p role="alert" style={{ color: '#ff8a8a' }}>{error}</p>}
      <form onSubmit={onSubmit} style={{ display: 'grid', gap: '0.75rem', maxWidth: 360 }}>
        <label>Email<input name="email" type="email" required autoComplete="email" style={{ width: '100%' }} /></label>
        <label>Kata sandi<input name="password" type="password" required autoComplete="current-password" style={{ width: '100%' }} /></label>
        <button type="submit" disabled={busy}>{busy ? 'Memproses…' : 'Masuk'}</button>
      </form>
    </section>
  );
}
