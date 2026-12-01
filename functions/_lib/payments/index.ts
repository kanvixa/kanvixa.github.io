import { creem } from './creem.ts';
import { kiwify } from './kiwify.ts';
import type { PaymentAdapter } from './types.ts';

/** Every payment platform the site knows. Order = order of the buy buttons. */
export const adapters: Record<string, PaymentAdapter> = { kiwify, creem };
export const adapterList: PaymentAdapter[] = [kiwify, creem];
