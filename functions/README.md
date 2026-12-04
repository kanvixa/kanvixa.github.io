# Accounts and sales: Cloudflare Pages Functions

The storefront stays static. Everything under `/api/*` runs as Pages Functions (TypeScript, no framework) in the same
Cloudflare Pages project. D1 (binding `DB`) keeps accounts, purchases and access; R2 (binding `CONTENT`) keeps the paid
prompts and code packs, which never enter the public repository. Payment data stays with the payment platform: the
database keeps the buyer e-mail and name and the facts of the order, nothing else. Schema: `migrations/` (0001 tables,
0002 sign-in hardening and indexes, 0003 cookie-notice consent, 0004 Meta outbox and UTMs; `wrangler d1 migrations apply`
runs them in order).

## Endpoints

JSON in and out unless noted. Errors: `{ "error": "<code>", "message": "<English sentence>" }` with the HTTP status.
Every POST/PATCH except webhooks must carry an `Origin` header equal to the site origin and `Content-Type: application/json`.

| Method and path | Result |
|---|---|
| `GET /api/config` | `{ mail, devLinks, google, checkout: [{ provider, currency, price }] }`. `price` is a display string or `null`. |
| `GET /api/me` | Signed out: `{ user: null }`. Signed in: `{ user: { id, email, name, createdAt }, plan, access: { all, admin }, credits: null, purchases: [...], entitlements: [...] }`. `plan` = `free` \| `lifetime` \| `builder`. `access.all` = may open every paid item. |
| `PATCH /api/me` `{ name }` | Saves the display name (1 to 80 characters), returns the same as `GET /api/me`. |
| `POST /api/auth/email` `{ email, lang }` | Sends a one-time sign-in link and sets a 20-minute cookie (`alh_link`) that ties the link to this browser. `{ ok: true }`, plus `devLink` on localhost when `DEV_LOGIN_LINKS=on` and no e-mail can go out. Errors: 400 `invalid_email`, 429 `too_many` (with `retryAfter` seconds), 502 `mail_failed`, 503 `mail_off`. |
| `POST /api/auth/verify` `{ token, confirm }` | Same browser that asked: consumes the token, sets the session cookie, `{ ok: true }`. Another browser: 409 `confirm` with the masked `email`, and nothing is consumed until the call is repeated with `confirm: true`. Error: 400 `invalid_token` (expired, used or unknown). The storefront keeps its return route in localStorage (`signinNext`, 30 minutes). |
| `POST /api/auth/logout` | Ends the session, clears the cookie, `{ ok: true }`. |
| `GET /api/auth/google?next=#/route` | 302 to Google (state, nonce and PKCE in a 10-minute cookie). 503 `google_off` when not configured. |
| `GET /api/auth/google/callback` | 302 to `/` + `next` (default `#/account`), or to `/#/account/google-error`. |
| `GET /api/checkout/:provider?eid=` | Signed in: 302 to the platform checkout, e-mail and name prefilled. `eid` (optional, letters, digits and `-`, 8 to 64) is the event id the pixel used for InitiateCheckout. On Kiwify, an account with consent and stored UTMs also carries `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`; without consent, none. Signed out: 302 to `/#/account` (an account comes before paying). 404 `no_checkout` when not configured. |
| `POST /api/ads/consent` `{ consent, fbp?, fbc?, eid?, utm? }` | Signed in: stores the cookie-notice choice on the account, `{ ok: true }`. `consent: true` keeps `fbp`/`fbc` (Meta cookie values, `fb.<digit>.…`, up to 500 characters; anything else is dropped), the IP, the User-Agent and `utm` (`{ source, medium, campaign, content, term }`, each a printable text of up to 120 characters; a call without `utm` keeps the stored ones); `consent: false` clears them all and marks that account's waiting outbox rows `dropped`. `eid` is accepted and no longer used. 401 `signin`, 400 `bad_request` when `consent` is not a boolean. See "Meta Conversions API". |
| `GET /api/items/:slug/code` | `text/plain`, every file of the item with its path. 401 `signin`, 403 `no_access`, 404 `not_found`, 429 `daily_limit` (in the 7 days after a purchase: `EARLY_DAILY_ITEMS` other items already opened in the last 24 h). |
| `GET /api/items/:slug/prompts/:tool` | `text/markdown`. `tool` = `claude-code` \| `cursor` \| `codex` \| `lovable`. Same errors. |
| `GET /api/items/:slug/download` | `application/zip` (`<slug>.zip`). Same errors. |
| `POST /api/items/:slug/unlock` | Builder: spends this week's credits to open the item's prompts for good. `{ ok, slug, cost, balance }`. 401 `signin`, 404 `not_found`, 403 `unlock_no_plan`, 402 `unlock_no_credits`, 409 `unlock_already` / `unlock_lifetime`, each with `{ balance, cost }`. |
| `GET /api/admin/usage?limit=` | Admin. `{ usage: [{ email, items, codes, prompts, downloads, firstAt, lastAt, refunded }] }`, one row per account that opened paid content. |
| `POST /api/webhooks/:provider` | Payment platform callbacks (`kiwify`, `creem`). Signature checked; never for browsers. |
| `GET /api/admin/summary` | `{ users, lifetime, sales: { paid, refunded, chargeback }, revenue: [{ currency, cents, count }], lastEvent }` |
| `GET /api/admin/users?q=&limit=` | `{ users: [{ id, email, name, createdAt, lastLoginAt, plan, grants: [{ id, kind, source, startsAt, note }] }] }` |
| `GET /api/admin/sales?limit=` | `{ sales: [{ id, provider, orderId, productCode, email, status, amountCents, netCents, currency, paidAt, refundedAt }] }` |
| `GET /api/admin/events?limit=` | `{ events: [{ id, provider, eventType, orderId, email, outcome, detail, receivedAt }] }` |
| `POST /api/admin/grant` `{ email, note }` | Grants Lifetime by hand (creates the account if needed). `{ ok: true, entitlementId }` |
| `POST /api/admin/revoke` `{ entitlementId, reason }` | Revokes one grant. `{ ok: true }` |
| `POST /api/admin/meta-drain` | Sends up to 50 due rows of the Meta outbox now. `{ ok: true, configured, processed: { pending, sent, failed, dropped }, counts: { pending, sent, failed, dropped } }`: `processed` = how the rows taken by this call ended, `counts` = the whole table, `configured` = `META_CAPI_TOKEN` is set. |

Admin endpoints answer 401 `signin` or 403 `not_admin` unless the signed-in e-mail is listed in `ADMIN_EMAILS`.

`/api/me` lists: `purchases: [{ id, provider, orderId, productCode, status, amountCents, currency, paidAt, refundedAt }]`,
`entitlements: [{ id, kind, source, startsAt, endsAt, revokedAt, note }]` (active and revoked).

Webhook answers: 200 `{ ok: true, outcome }` with outcome `granted` | `revoked` | `recorded` | `ignored` | `unmatched` |
`duplicate`; 401 `bad_signature`; 400 `bad_payload`; 404 `unknown_provider`; 503 `not_configured`; 503 `busy` while another
delivery of the same event is still being processed (a stuck claim expires after 2 minutes); 500 on an internal error (the
platform retries). Bodies over 256 KB are refused before they are read.

Error codes the storefront translates: `invalid_email`, `too_many`, `mail_off`, `mail_failed`, `invalid_token`, `confirm`,
`signin`, `no_access`, `lifetime_only`, `unlock_no_plan`, `unlock_no_credits`, `unlock_lifetime`, `daily_limit`, `not_found`, `not_admin`, `google_off`, `no_checkout`, `origin`, `bad_request`, `server_error`.

Session: cookie `alh_session`, HttpOnly, SameSite=Lax, Path=/, 30 days, `Secure` on https. Sign-in link:
`<SITE_URL>/#/signin/<token>`, valid 20 minutes, works once. Limits, checked in the same statement that stores the link (parallel
calls cannot all pass): 1 per minute and 5 per hour per inbox (Gmail dots and `+tags` count as one address), 20 per hour per
network (IPv6 by /64; only when `HASH_SALT` is set, otherwise no network data is stored) and 20 per minute for the whole site.

Storefront routes that use this API: `#/account`, `#/signin/<token>`, `#/admin`, plus the locked buttons of paid items.

## Payments

`functions/_lib/payments/` has one adapter per platform behind one interface (`types.ts`): `verify` checks the
signature on the raw body, `parse` turns the platform JSON into a `PaymentEvent`, `checkoutUrl` builds the buy link.
`apply.ts` is shared: idempotency by `(provider, event key)`, purchase upsert, Lifetime granted on `paid`, revoked on
`refunded` and `chargeback` (only the grant that came from that purchase; manual grants stay). Adding a platform = one
adapter file plus one line in `payments/index.ts`.

- Kiwify: `?signature=` = HMAC-SHA1 (hex) of the raw body with the webhook token. Events used: `order_approved`,
  `order_refunded`, `chargeback`. Idempotency key = `order_id:webhook_event_type`.
- Creem: header `creem-signature` = HMAC-SHA256 (hex) of the raw body with the webhook secret. Events used:
  `checkout.completed`, `refund.created`, `dispute.created`. Idempotency key = event `id`.

## Meta Conversions API

`_lib/meta.ts` sends server events to `https://graph.facebook.com/v26.0/<pixel>/events`, and only for accounts with
`users.ads_consent = 1` (set by `POST /api/ads/consent`; migration 0003). Nothing is sent straight from a request: every
event goes through an outbox, the table `meta_events` (migration 0004).

| Event | When | `event_id` | `event_time` | `custom_data` |
|---|---|---|---|---|
| `CompleteRegistration` | `consent: true` of an account created less than 24 h ago | `reg-<account id>` | now | none |
| `InitiateCheckout` | `GET /api/checkout/:provider` that redirects to a checkout, account with consent (also refreshes `ads_ip`, `ads_ua`) | `eid` of the query, or a new uuid | now | `content_type: 'product'`, `content_name`, `content_ids`, `num_items: 1`, `value` and `currency` of the platform's price (`adapter.price` / `adapter.currency`: BRL on Kiwify, USD on Creem) |
| `Purchase` | Verified paid webhook with outcome `granted`, first one of the order | the order id | payment time of the webhook | `value` (major units), `currency`, `order_id`, `content_ids: ['lifetime' \| 'builder']`, `content_type: 'product'`, `content_name`, `contents: [{ id, quantity: 1, item_price }]`, `num_items: 1` |
| `SubscriptionRenewal` (custom) | Same as Purchase, when the buyer already had an earlier Builder charge under another order id | the renewal's order id | payment time | same as Purchase |

`user_data`: `em` and `external_id` (SHA-256 of the e-mail and of the account id), plus `fbp`, `fbc`, `client_ip_address`
and `client_user_agent` when stored. `action_source: 'website'`.

Purchase rules. The account is the checkout's `clientRef` (Kiwify `sck`): an order without it sends nothing and logs one
warning. The amount must be above zero and the currency three letters, otherwise no row is created and one warning is
logged. A payment time that is missing, in the future or older than 7 days becomes now. "First one of the order" is the
unique key (`Purchase`, order id) of the outbox, so two notifications of one order arriving at the same instant
(`order_approved` and `subscription_renewed`) still make one event. Pending, refused, refund, chargeback and duplicate
events never create a row. A buyer who lets Builder lapse and subscribes again later also counts as a renewal (there is no
subscription id in `purchases` to tell them apart). The outbox runs after the grant, in `waitUntil`: it never changes who
gets access, and grants, refunds and e-mails work the same with it on, off or failing.

### Outbox (`meta_events`)

- Columns: `event_name`, `event_id`, `account_id`, `payload` (the event JSON **without** `user_data`), `event_time` (seconds,
  the moment of the conversion, kept on every retry), `status` (`pending` | `sent` | `failed` | `dropped`), `attempts`,
  `next_at` (seconds), `last_error` (HTTP status and Meta error code only), `created_at`, `sent_at`.
  `UNIQUE (event_name, event_id)` is the idempotency: the insert is `INSERT OR IGNORE`, and a second insert of the same
  event does nothing and sends nothing.
- `enqueue` inserts the row and makes the first send in the same `waitUntil` (3-second limit). `user_data` is built at send
  time from the `users` row, so consent is checked again on every attempt: no `ads_consent = 1`, no stored User-Agent or no
  such account = `dropped`, nothing sent.
- Result of a send: 2xx = `sent`. Network error, timeout, HTTP 5xx or 429 = stays `pending`, `attempts + 1`, `next_at` = now
  plus 1 min, 5 min, 30 min, 2 h, 6 h, 24 h (`BACKOFF_S`); a failure after the 24 h wait (the 7th send), or an event older
  than 7 days, = `failed`. Any other 4xx = `failed` at once.
- A row being sent is claimed in one statement (`UPDATE … WHERE status = 'pending' AND next_at <= now … RETURNING`, moving
  `next_at` 2 minutes ahead), so two workers never send the same row; a run that dies frees its rows after those 2 minutes.
  A new row is born already claimed by the request that created it.
- Draining. Pages Functions have no cron, so requests are the clock: `api/_middleware.ts` calls `drainSoon` on every `/api`
  request, inside `waitUntil` (the answer never waits), which sends up to 5 due rows at most once every 30 seconds per
  isolate. `POST /api/admin/meta-drain` sends up to 50 at once. If traffic is ever too low for retries to go out in time, a
  free external pinger hitting any `GET /api/config`, or a small Cloudflare Cron Worker bound to the same D1, can do it;
  neither is set up.
- Withdrawing consent marks the account's `pending` rows `dropped`.
- Logs (`meta capi: …`) carry the event name, the event id, the HTTP status and Meta's error code. Never a token, e-mail,
  name, IP or payload.
- Limits known and accepted: a drain of 50 makes 50 calls to Meta, the subrequest limit of the Workers free plan (a call
  over the limit counts as a network error and the row waits for its next turn); events are sent one per call so one
  refused event never blocks the others.

Homologation on localhost with `META_TEST_EVENT_CODE`: in `.dev.vars` set `META_CAPI_TOKEN` and `META_TEST_EVENT_CODE`
(the code shown in Events Manager > the pixel > Test events > Server), `npm run dev`, sign in, accept the cookie notice
(CompleteRegistration), click buy (InitiateCheckout) and post a signed Kiwify test webhook carrying the account id as
`sck` (Purchase; `npm run e2e` shows how to sign one). Each event shows in the Test events tab within seconds and does not
count. Then `wrangler d1 execute ailibraryhub --local --persist-to .wrangler/state --command "SELECT event_name, event_id,
status, attempts, last_error FROM meta_events"` shows the rows as `sent`. To see the retries without Meta, point
`META_CAPI_URL` to a local address that answers 503 and call `POST /api/admin/meta-drain`. Remove the test code afterwards.

Production: apply migration 0004 before the deploy (`npx wrangler d1 migrations apply ailibraryhub --remote`); without it
the consent route and the UTM lookup fail (the checkout redirect still works, without UTMs). Rollback: delete
`META_CAPI_TOKEN` and redeploy: no row is created and nothing is sent, the table and the columns can stay. Rows left
`pending` are sent if the token comes back within their retry window; to discard them first:
`UPDATE meta_events SET status = 'dropped', last_error = 'rollback' WHERE status = 'pending'`.

## R2 layout (bucket `ailibraryhub-content`)

`items/<slug>/code.txt`, `items/<slug>/prompts/<tool>.md`, `items/<slug>/<slug>.zip`. Built and uploaded from the
private repository by `node tools/accounts/content.mjs local|remote` (paid items only; free items stay public files).

## Settings

Plain variables (dashboard or `.dev.vars`): `SITE_URL`, `MAIL_ENABLED` (`on` to send e-mail; off by default), `MAIL_FROM`,
`MAIL_REPLY_TO`, `KIWIFY_CHECKOUT_URL`, `KIWIFY_PRODUCT_LIFETIME` (comma list; empty = any approved Kiwify order is
Lifetime), `CREEM_CHECKOUT_URL`, `CREEM_PRODUCT_LIFETIME`, `CREEM_API_URL`, `PRICE_LIFETIME_BRL`, `PRICE_LIFETIME_USD`,
`KIWIFY_PRODUCT_BUILDER`, `KIWIFY_CHECKOUT_URL_BUILDER`, `PRICE_BUILDER_BRL` (Builder: the monthly subscription; product id and
checkout link together or the card stays "Coming soon"; once the product id is set, `KIWIFY_PRODUCT_LIFETIME` must be set too,
because an order of an unlisted product is then `unmatched` instead of Lifetime),
`NOTIFY_ADMIN` (`on` = each new account, sale, refund and chargeback sends a notice to `ADMIN_EMAILS`; off by default; needs mail on),
`EARLY_DAILY_ITEMS` (paid items an account may open per 24 h during the 7 days after its purchase; unset = 10, `0` or `off` = no
limit; the number is also written in the storefront text; e2e checks it with the server at `1` and `E2E_DAILY_LIMIT=1`).
Secrets: `ADMIN_EMAILS` (comma list), `RESEND_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
`KIWIFY_WEBHOOK_TOKEN`, `KIWIFY_CLIENT_ID`, `KIWIFY_CLIENT_SECRET`, `KIWIFY_ACCOUNT_ID` (optional, to read a sale back
when a webhook has no e-mail), `CREEM_WEBHOOK_SECRET`, `CREEM_API_KEY`, `HASH_SALT`.
Meta Conversions API: secret `META_CAPI_TOKEN` (unset = the whole feature is inert: no row, no send); optional `META_PIXEL_ID`
(unset = 1162487563306491), `META_TEST_EVENT_CODE` (never in production: while set it goes as `test_event_code`, events show in
Events Manager > Test events and do not count) and `META_CAPI_URL` (another base address, for a local test double).
Local only: `DEV_LOGIN_LINKS=on`, `GOOGLE_AUTH_URL`, `GOOGLE_TOKEN_URL` (test doubles).

## Local run

`npm run dev` builds the public site into `.dev-site/`, applies the D1 migrations and serves it with
`wrangler pages dev` on http://localhost:8798 (state in `.wrangler/state`). `npm run content:local` packs and uploads the
paid content to the local R2. `npm test` runs the unit tests, `npm run e2e` the end-to-end check against the running
server, `npm run check` the TypeScript check.

## Builder (monthly subscription)

- Each paid charge of a Builder product (`order_approved` or its twin `subscription_renewed`, same order id) is a purchase with
  `product_code` 'builder' and an entitlement kind 'builder' from the paid time to one month plus 5 days. Nothing is done on
  cancellation: without a new charge the plan lapses. A refund or chargeback revokes that charge and the items unlocked with
  its credits (from its start to the next charge, or to its own end).
- Credits are computed, never granted by a job (`_lib/credits.ts`): 250 per week, four weeks per charge counted from the paid
  time, the fourth running to the end; spending in a week comes from `credit_ledger` rows with reason 'unlock'.
- An item unlocked with credits (`entitlements` kind 'item', source 'credits') opens its prompts only; code and download answer
  403 `lifetime_only`. Costs by size are in `COSTS` (same table as `CREDITS` in app.js; a unit test compares them) and need the
  `items` table filled (`npm run content:remote` does it).
- `/api/me` adds `credits: { balance, weekly } | null` and `unlocked: [slug]`; `/api/config` adds `builder: [{ provider, currency, price }]`;
  `/api/checkout/:provider?plan=builder` goes to the subscription checkout.
- e2e: start the server with `KIWIFY_PRODUCT_BUILDER=prod-e2e-builder` and `KIWIFY_PRODUCT_LIFETIME=prod-e2e-lifetime` in
  `.dev.vars`, load the items table (`wrangler d1 execute ailibraryhub --local --persist-to .wrangler/state --file .content-build/items.sql`)
  and run with `E2E_BUILDER_PRODUCT=prod-e2e-builder`. Without that variable the Builder block is skipped.
