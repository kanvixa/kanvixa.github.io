// Outgoing e-mail through Resend. Two kinds exist: the sign-in link, sent only to the person who asked for it, and the
// owner's notices (new account, sale, refund, chargeback), sent only to ADMIN_EMAILS and only with NOTIFY_ADMIN=on.
// Nothing is ever sent to a customer besides the sign-in link. Off until MAIL_ENABLED=on and the Resend key and sender
// are set (house rule: anything that sends e-mail starts off).
import { isOn, listOf } from './env.ts';
import type { Env } from './env.ts';

export const mailReady = (env: Env): boolean => isOn(env.MAIL_ENABLED) && !!env.RESEND_API_KEY && !!env.MAIL_FROM;

const esc = (s: string): string => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

const COPY = {
  en: {
    subject: 'Your sign-in link for AI Library Hub',
    lead: 'Use the button below to sign in to AI Library Hub.',
    button: 'Sign in',
    note: 'The link expires in 20 minutes and works once. If you did not ask to sign in, ignore this e-mail; nothing changes in your account.',
    plain: 'Open this address to sign in:',
  },
  pt: {
    subject: 'Seu link de acesso ao AI Library Hub',
    lead: 'Use o botão abaixo para entrar no AI Library Hub.',
    button: 'Entrar',
    note: 'O link vale por 20 minutos e funciona uma única vez. Se você não pediu este acesso, ignore este e-mail: nada muda na sua conta.',
    plain: 'Abra este endereço para entrar:',
  },
} as const;

export async function sendSignInLink(env: Env, to: string, link: string, lang: 'en' | 'pt'): Promise<boolean> {
  const c = COPY[lang];
  const html = `<!doctype html><html><body style="margin:0;padding:32px 16px;background:#f4f5f0;font-family:Segoe UI,Arial,sans-serif;color:#1d231c">
<div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #dcdfd4;border-radius:14px;padding:28px">
<p style="margin:0 0 6px;font-weight:700;font-size:18px">AI Library Hub</p>
<p style="margin:0 0 22px;font-size:15px;line-height:1.5">${esc(c.lead)}</p>
<p style="margin:0 0 22px"><a href="${esc(link)}" style="display:inline-block;background:#1d231c;color:#f4f5f0;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:99px">${esc(c.button)}</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#586150">${esc(c.note)}</p>
</div></body></html>`;
  const text = `${c.lead}\n\n${c.plain}\n${link}\n\n${c.note}\n\nAI Library Hub`;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY ?? ''}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: [to],
        subject: c.subject,
        html,
        text,
        ...(env.MAIL_REPLY_TO ? { reply_to: env.MAIL_REPLY_TO } : {}),
      }),
    });
    if (!r.ok) console.error('resend failed', r.status, (await r.text().catch(() => '')).slice(0, 300));
    return r.ok;
  } catch (e) {
    console.error('resend unreachable', e);
    return false;
  }
}

export interface Notice { subject: string; lines: string[] }

const brl = (cents: number | null, currency: string | null): string =>
  cents === null ? 'valor não informado' : `${currency === 'BRL' || !currency ? 'R$' : currency} ${(cents / 100).toFixed(2).replace('.', ',')}`;

/** The owner's notice for a payment event. Written in Portuguese: it is read by the owner, never by a customer. */
export function saleNotice(e: { kind: string; provider: string; orderId: string | null; email: string | null; amountCents: number | null; currency: string | null },
  outcome: string, plan: string | null): Notice | null {
  if (!['paid', 'refunded', 'chargeback'].includes(e.kind) || outcome === 'duplicate' || outcome === 'busy' || outcome === 'ignored') return null;
  const what = e.kind === 'paid' ? (outcome === 'unmatched' ? 'Venda SEM acesso liberado' : 'Venda aprovada') : e.kind === 'refunded' ? 'Reembolso' : 'Contestação no cartão';
  const product = plan === 'builder' ? 'Builder' : plan === 'lifetime' ? 'Lifetime' : 'produto não reconhecido';
  return {
    subject: `${what}: ${product}, ${brl(e.amountCents, e.currency)}`,
    lines: [
      `${what} no AI Library Hub.`,
      `Produto: ${product}`,
      `Valor: ${brl(e.amountCents, e.currency)}`,
      `Comprador: ${e.email ?? 'e-mail não informado'}`,
      `Plataforma: ${e.provider}, pedido ${e.orderId ?? 'sem número'}`,
      `Resultado no site: ${outcome}`,
      ...(outcome === 'unmatched' ? ['Atenção: o pagamento entrou, mas ninguém recebeu acesso. Veja Admin > Eventos.'] : []),
    ],
  };
}

/** Sends a notice to the owner. Never throws and never delays the caller for long: a failed notice is only logged. */
export async function notifyAdmin(env: Env, n: Notice | null): Promise<void> {
  const to = listOf(env.ADMIN_EMAILS);
  if (!n || !isOn(env.NOTIFY_ADMIN) || !mailReady(env) || !to.length) return;
  const text = `${n.lines.join('\n')}\n\nPainel: ${(env.SITE_URL ?? '').replace(/\/$/, '')}/#/admin`;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY ?? ''}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM, to, subject: `[AI Library Hub] ${n.subject}`, text }),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) console.error('notice failed', r.status);
  } catch (e) {
    console.error('notice unreachable', e instanceof Error ? e.name : e);
  }
}
