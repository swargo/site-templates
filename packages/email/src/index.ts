import 'server-only';

/*
 * Email through Resend's API (resend.com), with fetch: no SDK needed.
 *
 * RESEND_API_KEY: added by Vercel's Resend integration (one Resend account per client).
 * EMAIL_FROM: who it's from, like "Acme <bookings@acme.com>". The domain must be verified
 *   in Resend. Until it is, "onboarding@resend.dev" works, but only to your own address.
 * Without a key (local development), emails are printed to the server log instead.
 */

export interface Email {
  to: string | string[];
  subject: string;
  /** The message as plain text: every email client shows it. */
  text: string;
  /** The same message as HTML. */
  html: string;
  /** Where replies go, like the business's address. */
  replyTo?: string;
}

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/** Sends one email. Never throws: a failed email is logged, and the caller carries on. */
export async function sendEmail(email: Email): Promise<{ ok: boolean }> {
  const to = [email.to].flat().filter(Boolean);
  if (!to.length) return { ok: false };
  if (!emailConfigured()) {
    console.info(`[email] Not sent (RESEND_API_KEY or EMAIL_FROM unset). To: ${to.join(', ')}. Subject: ${email.subject}\n${email.text}`);
    return { ok: false };
  }
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject: email.subject, text: email.text, html: email.html, reply_to: email.replyTo }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) console.error(`[email] Resend refused "${email.subject}" (${response.status}): ${(await response.text()).slice(0, 300)}`);
    return { ok: response.ok };
  } catch (error) {
    console.error(`[email] Could not send "${email.subject}":`, error);
    return { ok: false };
  }
}

/** Escapes text for HTML. */
export function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** A link in an email. */
export interface EmailLink {
  label: string;
  href: string;
}

/** A label and value; empty values (like `phone && ['Phone', phone]`) are left out. */
export type EmailRow = [string, string] | false | null | undefined | '';

/**
 * A plain, readable email body: a heading, paragraphs, a list of label/value rows, and an
 * optional button. Inline styles only (email clients ignore stylesheets). Values are
 * escaped here.
 */
export function layout({
  heading,
  intro,
  rows: given = [],
  button,
  links = [],
  outro,
}: {
  heading: string;
  intro?: string;
  rows?: EmailRow[];
  button?: EmailLink;
  /** Smaller links under the button. */
  links?: EmailLink[];
  outro?: string;
}) {
  const rows = given.filter((row): row is [string, string] => !!row);
  const p = (t: string) => `<p style="margin:0 0 16px">${escapeHtml(t)}</p>`;
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f6f6f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#222;line-height:1.5">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:8px;padding:32px">
<h1 style="margin:0 0 16px;font-size:22px">${escapeHtml(heading)}</h1>
${intro ? p(intro) : ''}
${rows.length ? `<table style="border-collapse:collapse;margin:0 0 16px">${rows.map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#666;vertical-align:top">${escapeHtml(k)}</td><td style="padding:4px 0">${escapeHtml(v)}</td></tr>`).join('')}</table>` : ''}
${button ? `<p style="margin:24px 0"><a href="${escapeHtml(button.href)}" style="display:inline-block;background:#222;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px">${escapeHtml(button.label)}</a></p>` : ''}
${links.length ? `<p style="margin:0 0 16px">${links.map((l) => `<a href="${escapeHtml(l.href)}" style="color:#222">${escapeHtml(l.label)}</a>`).join(' &nbsp;·&nbsp; ')}</p>` : ''}
${outro ? p(outro) : ''}
</div></body></html>`;
  const text = [heading, intro, rows.map(([k, v]) => `${k}: ${v}`).join('\n'), button && `${button.label}: ${button.href}`, ...links.map((l) => `${l.label}: ${l.href}`), outro].filter(Boolean).join('\n\n');
  return { html, text };
}
