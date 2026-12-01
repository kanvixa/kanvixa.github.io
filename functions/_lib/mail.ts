// Outgoing e-mail through Resend. Only one message exists: the sign-in link, sent only to the person who asked for it.
// Off until MAIL_ENABLED=on and the Resend key and sender are set (house rule: anything that sends e-mail starts off).
import { isOn } from './env.ts';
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
