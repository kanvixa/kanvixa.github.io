// Tolerant readers for platform JSON: field names and number formats vary between platforms and over time.
export type Obj = Record<string, unknown>;

export const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Value at a dotted path ("Customer.email"), or undefined. */
export function at(v: unknown, path: string): unknown {
  let cur = v;
  for (const k of path.split('.')) {
    if (!isObj(cur)) return undefined;
    cur = cur[k];
  }
  return cur;
}

/** First path that holds a non-empty value. */
export function first(v: unknown, ...paths: string[]): unknown {
  for (const p of paths) {
    const x = at(v, p);
    if (x !== undefined && x !== null && x !== '') return x;
  }
  return undefined;
}

/** Non-empty trimmed text; numbers become text; anything else null. */
export function str(v: unknown): string | null {
  if (typeof v === 'string') return v.trim() || null;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return null;
}

/**
 * Money to integer cents. Integers (number or digit-only text) are already cents, as platforms send them.
 * Text with a decimal part of 1 or 2 digits is a currency amount: "97.00", "97,00", "1.234,56", "1,234.56".
 */
export function toCents(v: unknown): number | null {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return null;
    return Number.isInteger(v) ? v : Math.round(v * 100);
  }
  if (typeof v !== 'string') return null;
  const s = v.replace(/[^\d.,-]/g, '');
  if (/^-?\d+$/.test(s)) return parseInt(s, 10);
  const m = s.match(/^(-?[\d.,]*?)[.,](\d{1,2})$/);
  if (!m) return null;
  const whole = (m[1] ?? '').replace(/[.,]/g, '');
  if (!/^-?\d*$/.test(whole)) return null;
  const units = parseInt(whole === '' || whole === '-' ? `${whole}0` : whole, 10);
  const frac = parseInt((m[2] ?? '0').padEnd(2, '0'), 10);
  return units < 0 || whole.startsWith('-') ? units * 100 - frac : units * 100 + frac;
}

/**
 * Date to ISO 8601 UTC. Accepts epoch milliseconds, ISO strings with a zone, and the zone-less
 * "YYYY-MM-DD HH:mm[:ss]" that Kiwify sends in Brasília time (UTC-3, no daylight saving since 2019).
 */
export function toIso(v: unknown, zoneLess = '-03:00'): string | null {
  if (typeof v === 'number' && Number.isFinite(v)) {
    const d = new Date(v < 1e12 ? v * 1000 : v);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const s = str(v);
  if (!s) return null;
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(:\d{2}(?:\.\d+)?)?$/);
  const d = m ? new Date(`${m[1]}T${m[2]}${m[3] ?? ':00'}${zoneLess}`) : new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
