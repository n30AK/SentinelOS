import { describe, expect, it } from 'vitest';
import { parseBearer, parseEventInput } from '../lib/ingest';

describe('parseBearer', () => {
  it('mengambil token dari header Bearer', () => {
    expect(parseBearer('Bearer abc123')).toBe('abc123');
    expect(parseBearer('bearer   abc123  ')).toBe('abc123');
  });
  it('null untuk header tidak valid', () => {
    expect(parseBearer(null)).toBeNull();
    expect(parseBearer('Basic abc')).toBeNull();
    expect(parseBearer('Bearer a b')).toBeNull();
  });
});

describe('parseEventInput', () => {
  const valid = { severity: 'warning', kind: 'login_failed', message: '5 percobaan gagal' };
  it('menerima payload valid dan merapikan spasi', () => {
    const r = parseEventInput({ ...valid, kind: '  login_failed ' });
    expect(r).toEqual({ ok: true, value: valid });
  });
  it('menolak body bukan objek', () => {
    expect(parseEventInput(null).ok).toBe(false);
    expect(parseEventInput([]).ok).toBe(false);
    expect(parseEventInput('x').ok).toBe(false);
  });
  it('menolak severity tidak dikenal', () => {
    expect(parseEventInput({ ...valid, severity: 'fatal' }).ok).toBe(false);
  });
  it('menolak kind dan message kosong atau terlalu panjang', () => {
    expect(parseEventInput({ ...valid, kind: '   ' }).ok).toBe(false);
    expect(parseEventInput({ ...valid, kind: 'x'.repeat(61) }).ok).toBe(false);
    expect(parseEventInput({ ...valid, message: '' }).ok).toBe(false);
    expect(parseEventInput({ ...valid, message: 'x'.repeat(2001) }).ok).toBe(false);
  });
});
