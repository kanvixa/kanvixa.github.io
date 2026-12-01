import type { Env } from '../env.ts';

/** What an event means for access. Only paid, refunded and chargeback change anything. */
export type EventKind = 'paid' | 'refunded' | 'chargeback' | 'pending' | 'rejected' | 'other';

/** One platform callback, already read from the platform's own JSON shape. */
export interface PaymentEvent {
  provider: string;
  key: string;                 // idempotency key, unique per provider ('' = the platform gave none)
  type: string;                // the platform's own event name
  kind: EventKind;
  orderId: string | null;
  productId: string | null;
  email: string | null;        // buyer e-mail, lower case
  name: string | null;
  amountCents: number | null;  // charged to the buyer
  netCents: number | null;     // left for the seller, when reported
  currency: string | null;
  occurredAt: string | null;   // ISO 8601 UTC
  clientRef: string | null;    // value we sent to the checkout (user id), when it comes back
}

export type Verdict = 'ok' | 'bad' | 'unconfigured';

export interface Buyer { id: string; email: string; name: string | null }

/** One payment platform. Adding a platform = one file with this shape plus one line in index.ts. */
export interface PaymentAdapter {
  id: string;
  currency: string;
  /** Checks the signature over the raw body exactly as received. */
  verify(raw: Uint8Array, url: URL, headers: Headers, env: Env): Promise<Verdict>;
  /** Reads the platform JSON. null = not an object this adapter understands. */
  parse(body: unknown): PaymentEvent | null;
  /** Platform product ids that grant Lifetime. Empty = every approved order counts (launch: Lifetime is the only product). */
  lifetimeProducts(env: Env): string[];
  /** Platform product ids of the Builder subscription. Checked before the Lifetime list. Absent = this platform has no Builder. */
  builderProducts?(env: Env): string[];
  /** Checkout address and display price of the Builder subscription. null = not configured. */
  builderCheckout?(env: Env, buyer: Buyer | null): { url: string; price: string | null } | null;
  /** True when a buy button for this platform can be shown. */
  hasCheckout(env: Env): boolean;
  /** Checkout address for the Lifetime product, prefilled for a signed-in buyer. null = not configured. */
  checkoutUrl(env: Env, buyer: Buyer | null, site: string): Promise<string | null>;
  /** Display price for the pricing page, or null. */
  price(env: Env): string | null;
  /** Reads the buyer back from the platform API when the callback carried no e-mail. */
  lookupBuyer?(env: Env, orderId: string): Promise<{ email: string; name: string | null } | null>;
}
