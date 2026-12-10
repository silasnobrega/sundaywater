/*
 * POST /api/thank-you  (Vercel serverless function)
 *
 * The site's forms call this right after a lead is sent to Web3Forms. It builds the
 * personalized thank-you email and sends it to the homeowner through Resend.
 *
 * Vercel environment variables:
 *   RESEND_API_KEY   required. From resend.com (after verifying sundaywaterct.com there).
 *   MAIL_FROM        optional. Default: "Silas at Sunday Water Co. <silas@sundaywaterct.com>"
 *   MAIL_REPLY_TO    optional. Default: silas@sundaywaterct.com
 *   MAIL_BCC         optional. Send yourself a copy of every thank-you email.
 */
const { renderThankYouEmail } = require('../email/thank-you-email.js');

const ALLOWED_ORIGINS = ['https://www.sundaywaterct.com', 'https://sundaywaterct.com'];

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).end();
  }
  if (req.method !== 'POST') return res.status(405).json({ ok: false });

  // Only our own pages may trigger an email.
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return res.status(403).json({ ok: false });

  let lead = req.body || {};
  if (typeof lead === 'string') { try { lead = JSON.parse(lead); } catch (e) { lead = {}; } }

  // Bots: honeypot fields filled in. Pretend it worked.
  if (lead._honey || lead.botcheck === true || lead.botcheck === 'true') return res.status(200).json({ ok: true });

  const to = String(lead.email || lead.Email || '').trim();
  if (!/^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(to) || to.length > 200) {
    return res.status(400).json({ ok: false, error: 'bad email' });
  }

  if (!process.env.RESEND_API_KEY) {
    console.error('[thank-you] RESEND_API_KEY is not set');
    return res.status(500).json({ ok: false });
  }

  const email = renderThankYouEmail(lead);
  const body = {
    from: process.env.MAIL_FROM || 'Silas at Sunday Water Co. <silas@sundaywaterct.com>',
    to: [to],
    reply_to: process.env.MAIL_REPLY_TO || 'silas@sundaywaterct.com',
    subject: email.subject.replace(/[\r\n]+/g, ' '),
    html: email.html,
    text: email.text
  };
  if (process.env.MAIL_BCC) body.bcc = [process.env.MAIL_BCC];

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!r.ok) {
      console.error('[thank-you] Resend error', r.status, await r.text());
      return res.status(502).json({ ok: false });
    }
    return res.status(200).json({ ok: true, topics: email.topics });
  } catch (e) {
    console.error('[thank-you] send failed', e);
    return res.status(502).json({ ok: false });
  }
};
