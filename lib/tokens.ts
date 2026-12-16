// Berjalan di browser dan Node: memakai Web Crypto (globalThis.crypto).

const B64URL_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Token agent: prefix "ss_" + 32 byte acak (base64url). Ditampilkan sekali ke pengguna. */
export function generateAgentToken(): string {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    const n = (a << 16) | (b << 8) | c;
    const chunk = [(n >> 18) & 63, (n >> 12) & 63, (n >> 6) & 63, n & 63];
    const count = i + 2 < bytes.length ? 4 : i + 1 < bytes.length ? 3 : 2;
    for (let k = 0; k < count; k++) out += B64URL_CHARS[chunk[k]];
  }
  return `ss_${out}`;
}

/** Hash SHA-256 (hex) yang disimpan di database. Harus identik dengan fungsi SQL ingest_*. */
export async function hashAgentToken(token: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export const AGENT_TOKEN_PATTERN = /^ss_[A-Za-z0-9_-]{32,}$/;

export function isValidAgentTokenShape(token: string): boolean {
  return AGENT_TOKEN_PATTERN.test(token);
}
