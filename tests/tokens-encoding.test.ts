import { describe, expect, it } from 'vitest';
import { generateAgentToken, isValidAgentTokenShape } from '../lib/tokens';

describe('generateAgentToken encoding', () => {
  it('seratus token selalu valid dan hanya memakai karakter base64url', () => {
    for (let i = 0; i < 100; i++) {
      const t = generateAgentToken();
      expect(isValidAgentTokenShape(t)).toBe(true);
      expect(t).toMatch(/^ss_[A-Za-z0-9_-]+$/);
    }
  });
});
