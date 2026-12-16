import type { EventInput } from './ingest';

export type AlertPayload = {
  event_id: number;
  severity: 'critical';
  kind: string;
  message: string;
  created_at: string;
};

/** Payload webhook untuk alert critical. Tidak menyertakan token atau data sensitif lain. */
export function buildAlertPayload(eventId: number, input: EventInput, now: Date = new Date()): AlertPayload {
  return {
    event_id: eventId,
    severity: 'critical',
    kind: input.kind,
    message: input.message.slice(0, 500),
    created_at: now.toISOString(),
  };
}

/**
 * Mengirim alert critical ke SENTINEL_ALERT_WEBHOOK_URL bila diatur.
 * Tidak pernah melempar error: kegagalan notifikasi tidak boleh menggagalkan ingestion.
 */
export async function notifyCritical(
  eventId: number,
  input: EventInput,
  fetchImpl: typeof fetch = fetch,
  url: string | undefined = process.env.SENTINEL_ALERT_WEBHOOK_URL,
): Promise<boolean> {
  if (input.severity !== 'critical' || !url) return false;
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(buildAlertPayload(eventId, input)),
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch (err) {
    console.error('alert webhook failed', err instanceof Error ? err.name : 'unknown');
    return false;
  }
}
