# Accounts and sales: Cloudflare Pages Functions

The storefront stays static. Everything under `/api/*` runs as Pages Functions (TypeScript, no framework) in the same
Cloudflare Pages project. D1 (binding `DB`) keeps accounts, purchases and access; R2 (binding `CONTENT`) keeps the paid
prompts and code packs, which never enter the public repository. Payment data stays with the payment platform: the
database keeps the buyer e-mail and name and the facts of the order, nothing else. Schema: `migrations/` (0001 tables,
0002 sign-in hardening and indexes; `wrangler d1 migrations apply` runs both in order).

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
| `GET /api/checkout/:provider?eid=` | Signed in: 302 to the platform checkout, e-mail and name prefilled. `eid` (optional, letters, digits and `-`, 8 to 64) is the event id the pixel used for InitiateCheckout. Signed out: 302 to `/#/account` (an account comes before paying). 404 `no_checkout` when not configured. |
| `POST /api/ads/consent` `{ consent, fbp?, fbc?, eid? }` | Signed in: stores the cookie-notice choice on the account, `{ ok: true }`. `consent: true` keeps `fbp`/`fbc` (Meta cookie values, `fb.<digit>.…`, up to 200 characters; anything else is dropped), the IP and the User-Agent; `consent: false` clears them. 401 `signin`, 400 `bad_request` when `consent` is not a boolean. See "Meta Conversions API". |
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

`_lib/meta.ts` sends three server events to `https://graph.facebook.com/v26.0/<pixel>/events`, and only for accounts with
`users.ads_consent = 1` (set by `POST /api/ads/consent`; migration 0003). Each runs in `waitUntil`, with a 3-second limit;
a missing token, an error answer or a timeout is one `meta capi: …` log line without personal data.

| Event | When | `event_id` | `event_source_url` hash | `custom_data` |
|---|---|---|---|---|
| `CompleteRegistration` | First `consent: true` of an account created less than 24 h ago (`ads_reg_sent` 0 → 1) | `eid` of the body, or a new uuid | `#/account` | none |
| `InitiateCheckout` | `GET /api/checkout/:provider` that redirects to a checkout (also refreshes `ads_ip`, `ads_ua`) | `eid` of the query, or a new uuid | `#/pricing` | `content_type: 'product'`, `content_name: 'Lifetime' \| 'Builder'` |
| `Purchase` | Webhook outcome `granted`, first one of the order, account = the checkout's `clientRef` (Kiwify `sck`) | the order id | `#/account/welcome` | `value`, `currency`, `order_id`, `content_ids: ['lifetime' \| 'builder']`, `content_type: 'product'`, `content_name` |

`user_data`: `em` and `external_id` (SHA-256 of the e-mail and of the account id), plus `fbp`, `fbc`, `client_ip_address`
and `client_user_agent` when stored. `action_source: 'website'`. Refunds, chargebacks and duplicates send nothing.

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
Meta Conversions API: secret `META_CAPI_TOKEN`; optional `META_PIXEL_ID` (unset = 1162487563306491), `META_TEST_EVENT_CODE`
(while set, events go to Events Manager > Test events and do not count) and `META_CAPI_URL` (local test double).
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
