import { signIn } from './actions';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const message =
    error === 'invalid' ? 'Email atau kata sandi salah.' : error === 'missing' ? 'Isi email dan kata sandi.' : null;

  return (
    <section>
      <h1>Masuk ke SentinelOS</h1>
      {message && <p role="alert" style={{ color: '#ff8a8a' }}>{message}</p>}
      <form action={signIn} style={{ display: 'grid', gap: '0.75rem', maxWidth: 360 }}>
        <label>Email<input name="email" type="email" required autoComplete="email" style={{ width: '100%' }} /></label>
        <label>Kata sandi<input name="password" type="password" required autoComplete="current-password" style={{ width: '100%' }} /></label>
        <button type="submit">Masuk</button>
      </form>
    </section>
  );
}
