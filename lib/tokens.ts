import { createHash, randomBytes } from 'node:crypto';

/** Token agent: prefix "ss_" + 32 byte acak (base64url). Ditampilkan sekali ke pengguna. */
export function generateAgentToken(): string {
  return `ss_${randomBytes(32).toString('base64url')}`;
}

/** Hash SHA-256 (hex) yang disimpan di database. Harus identik dengan fungsi SQL ingest_*. */
export function hashAgentToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export const AGENT_TOKEN_PATTERN = /^ss_[A-Za-z0-9_-]{32,}$/;

export function isValidAgentTokenShape(token: string): boolean {
  return AGENT_TOKEN_PATTERN.test(token);
}
