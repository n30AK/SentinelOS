import { isSeverity, type Severity } from './severity';

export type EventInput = { severity: Severity; kind: string; message: string };
export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

/** Mengambil token dari header "Authorization: Bearer <token>". */
export function parseBearer(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

/** Validasi payload event dari agent. */
export function parseEventInput(body: unknown): ParseResult<EventInput> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'body harus berupa objek JSON' };
  }
  const b = body as Record<string, unknown>;
  if (!isSeverity(b.severity)) {
    return { ok: false, error: 'severity harus info, warning, atau critical' };
  }
  if (typeof b.kind !== 'string' || b.kind.trim().length < 1 || b.kind.trim().length > 60) {
    return { ok: false, error: 'kind harus 1–60 karakter' };
  }
  if (typeof b.message !== 'string' || b.message.trim().length < 1 || b.message.trim().length > 2000) {
    return { ok: false, error: 'message harus 1–2000 karakter' };
  }
  return {
    ok: true,
    value: { severity: b.severity, kind: b.kind.trim(), message: b.message.trim() },
  };
}
