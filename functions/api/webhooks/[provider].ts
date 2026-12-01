// Payment platform callbacks. The signature is checked on the raw bytes before anything is read.
import type { Env } from '../../_lib/env.ts';
import { notifyAdmin, saleNotice } from '../../_lib/mail.ts';
import { applyEvent, productKind } from '../../_lib/payments/apply.ts';
import { adapters } from '../../_lib/payments/index.ts';
import { fail, json, nowIso, readBody } from '../../_lib/util.ts';

const MAX_BYTES = 256_000;
const REJECTED_LOG_PER_HOUR = 20; // enough to diagnose a wrong token, too few to fill the table

export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) => {
  const id = String(params.provider);
  const adapter = Object.hasOwn(adapters, id) ? adapters[id] : undefined;
  if (!adapter) return fail(404, 'unknown_provider', 'Unknown payment platform.');
  const raw = await readBody(request, MAX_BYTES);
  if (!raw) return fail(413, 'bad_payload', 'Payload too large.');

  const verdict = await adapter.verify(raw, new URL(request.url), request.headers, env);
  if (verdict === 'unconfigured') return fail(503, 'not_configured', 'Webhook secret is not set for this platform.');
  if (verdict === 'bad') {
    const now = nowIso();
    await env.DB.prepare(
      `INSERT INTO webhook_events (id, provider, event_key, event_type, outcome, detail, received_at, updated_at)
       SELECT ?, ?, ?, NULL, 'rejected', 'signature does not match the secret', ?, ?
        WHERE (SELECT COUNT(*) FROM webhook_events WHERE provider = ? AND outcome = 'rejected' AND received_at > ?) < ?`,
    ).bind(crypto.randomUUID(), adapter.id, `rejected:${crypto.randomUUID()}`, now, now, adapter.id,
      new Date(Date.now() - 3_600_000).toISOString(), REJECTED_LOG_PER_HOUR).run();
    return fail(401, 'bad_signature', 'Signature does not match.');
  }

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return fail(400, 'bad_payload', 'Body is not JSON.');
  }
  const ev = adapter.parse(body);
  if (!ev) return fail(400, 'bad_payload', 'Event not recognized.');
  const outcome = await applyEvent(env, adapter, ev);
  if (outcome === 'busy') return fail(503, 'busy', 'This event is still being processed. Retry later.');
  await notifyAdmin(env, saleNotice(ev, outcome, productKind(ev.productId, adapter.lifetimeProducts(env), adapter.builderProducts?.(env) ?? [])));
  return json({ ok: true, outcome });
};
