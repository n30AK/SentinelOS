import { describe, expect, it } from 'vitest';
import { deriveHostStatus, isSeverity, worstSeverity, HEARTBEAT_TIMEOUT_MS } from '../lib/severity';

describe('isSeverity', () => {
  it('menerima nilai yang valid', () => {
    expect(isSeverity('info')).toBe(true);
    expect(isSeverity('critical')).toBe(true);
  });
  it('menolak nilai tidak valid', () => {
    expect(isSeverity('fatal')).toBe(false);
    expect(isSeverity(undefined)).toBe(false);
  });
});

describe('worstSeverity', () => {
  it('mengembalikan null untuk daftar kosong', () => {
    expect(worstSeverity([])).toBeNull();
  });
  it('memilih severity tertinggi', () => {
    expect(worstSeverity(['info', 'critical', 'warning'])).toBe('critical');
    expect(worstSeverity(['info', 'warning'])).toBe('warning');
  });
});

describe('deriveHostStatus', () => {
  const now = new Date('2026-12-16T12:00:00Z');
  it('unknown jika belum pernah heartbeat', () => {
    expect(deriveHostStatus(null, now)).toBe('unknown');
  });
  it('online jika heartbeat masih dalam batas waktu', () => {
    const seen = new Date(now.getTime() - HEARTBEAT_TIMEOUT_MS);
    expect(deriveHostStatus(seen, now)).toBe('online');
  });
  it('offline jika heartbeat sudah lewat batas waktu', () => {
    const seen = new Date(now.getTime() - HEARTBEAT_TIMEOUT_MS - 1);
    expect(deriveHostStatus(seen, now)).toBe('offline');
  });
});
