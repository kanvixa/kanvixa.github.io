// Bindings and settings of the Pages project. Plain variables and secrets both arrive as strings; see functions/README.md.
export interface Env {
  DB: D1Database;
  CONTENT: R2Bucket;
  SITE_URL?: string;
  ADMIN_EMAILS?: string;
  MAIL_ENABLED?: string;
  MAIL_FROM?: string;
  MAIL_REPLY_TO?: string;
  /** `on` = the owner (ADMIN_EMAILS) gets an e-mail for each new account, sale, refund and chargeback. Off by default. */
  NOTIFY_ADMIN?: string;
  RESEND_API_KEY?: string;
  DEV_LOGIN_LINKS?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_AUTH_URL?: string;
  GOOGLE_TOKEN_URL?: string;
  KIWIFY_WEBHOOK_TOKEN?: string;
  /** Second webhook token, accepted next to the first only while the token is being rotated. */
  KIWIFY_WEBHOOK_TOKEN_NEXT?: string;
  KIWIFY_CHECKOUT_URL?: string;
  KIWIFY_PRODUCT_LIFETIME?: string;
  KIWIFY_CLIENT_ID?: string;
  KIWIFY_CLIENT_SECRET?: string;
  KIWIFY_ACCOUNT_ID?: string;
  CREEM_WEBHOOK_SECRET?: string;
  CREEM_API_KEY?: string;
  CREEM_API_URL?: string;
  CREEM_CHECKOUT_URL?: string;
  CREEM_PRODUCT_LIFETIME?: string;
  PRICE_LIFETIME_BRL?: string;
  /** Builder (monthly subscription, weekly credits): product id(s), checkout link and display price. All three or none. */
  KIWIFY_PRODUCT_BUILDER?: string;
  KIWIFY_CHECKOUT_URL_BUILDER?: string;
  PRICE_BUILDER_BRL?: string;
  PRICE_LIFETIME_USD?: string;
  HASH_SALT?: string;
  /** Paid items one account may open per day during the 7 days after its purchase. Default 10; 0 or off = no limit.
   *  The number 10 is written on the Pricing card, in the Terms and in ERR.daily_limit (app.js, pt.js): change them together. */
  EARLY_DAILY_ITEMS?: string;
  /** Meta Conversions API (functions/_lib/meta.ts). Without the token no server event is sent. */
  META_CAPI_TOKEN?: string;
  /** Pixel that receives the events; unset = the storefront's pixel. */
  META_PIXEL_ID?: string;
  /** Another base address instead of https://graph.facebook.com (local test double). */
  META_CAPI_URL?: string;
  /** Code from Events Manager > Test events; while set, every event shows there and does not count. */
  META_TEST_EVENT_CODE?: string;
}

/** "on", "1", "true" or "yes" (any case) switch a setting on; anything else, or nothing, is off. */
export const isOn = (v: string | undefined): boolean => /^(1|on|true|yes)$/i.test((v ?? '').trim());

/** Comma-separated setting to a clean list. */
export const listOf = (v: string | undefined): string[] => (v ?? '').split(',').map(s => s.trim()).filter(Boolean);
