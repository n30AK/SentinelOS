import { cookies } from 'next/headers';

const COOKIE = 'sentinel_agent_token';

/** Menyimpan token baru sementara (5 menit) agar bisa ditampilkan di halaman host. */
export async function setTokenFlash(hostId: string, token: string) {
  const store = await cookies();
  store.set(COOKIE, JSON.stringify({ hostId, token }), {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 300,
  });
}

export async function readTokenFlash(): Promise<{ hostId: string; token: string } | null> {
  const store = await cookies();
  const raw = store.get(COOKIE)?.value;
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (typeof v?.hostId === 'string' && typeof v?.token === 'string') return v;
  } catch {
    // cookie rusak: abaikan
  }
  return null;
}
