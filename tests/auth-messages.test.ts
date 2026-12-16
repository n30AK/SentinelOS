import { describe, expect, it } from 'vitest';
import { loginErrorMessage } from '../lib/auth-messages';

describe('loginErrorMessage', () => {
  it('membedakan gagal jaringan dari kredensial salah', () => {
    expect(loginErrorMessage({ message: 'Failed to fetch' })).toMatch(/tidak bisa menghubungi/);
    expect(loginErrorMessage({ message: 'Invalid login credentials' })).toBe('Email atau kata sandi salah.');
  });
  it('mengenali email belum dikonfirmasi dan rate limit', () => {
    expect(loginErrorMessage({ message: 'Email not confirmed' })).toMatch(/belum dikonfirmasi/);
    expect(loginErrorMessage({ message: 'Too many requests' })).toMatch(/Terlalu banyak/);
  });
  it('fallback untuk error tak dikenal', () => {
    expect(loginErrorMessage(undefined)).toBe('Gagal masuk: kesalahan tidak diketahui');
  });
});
