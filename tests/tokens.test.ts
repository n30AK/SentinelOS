import { describe, expect, it } from 'vitest';
import { generateAgentToken, hashAgentToken, isValidAgentTokenShape } from '../lib/tokens';

describe('tokens', () => {
  it('hash SHA-256 cocok dengan vektor uji standar', async () => {
    expect(await hashAgentToken('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('token hasil generate memiliki format yang valid dan unik', () => {
    const a = generateAgentToken();
    const b = generateAgentToken();
    expect(isValidAgentTokenShape(a)).toBe(true);
    expect(a.length).toBe(3 + 43);
    expect(a).not.toBe(b);
  });
  it('menolak token dengan format salah', () => {
    expect(isValidAgentTokenShape('abc')).toBe(false);
    expect(isValidAgentTokenShape('xx_' + 'a'.repeat(40))).toBe(false);
  });
});
