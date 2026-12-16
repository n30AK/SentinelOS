'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { createClient } from '@/lib/supabase/browser';
import { loginErrorMessage } from '@/lib/auth-messages';

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
    router.replace('/');
    router.refresh();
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
