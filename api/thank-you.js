/*
 * POST /api/thank-you
 *
 * Sends the customer's confirmation as soon as a lead is accepted. The pages call
 * this only after Web3Forms has the submission, and they do not wait on the result,
 * so a mail failure never blocks Silas's inbox or the success screen.
 *
 * Web3Forms' autoresponder is a Pro dashboard setting (from-name and a short intro,
 * not this letter, and not a from address on sundaywaterct.com). sundaywaterct.com
 * is already verified in Resend, so this function sends the letter directly.
 *
 * Vercel environment variables:
 *   RESEND_API_KEY   required to actually send. Without it, the letter is logged and skipped.
 *   MAIL_FROM        optional. Default: Silas at Sunday Water <silas@sundaywaterct.com>
 *   MAIL_REPLY_TO    optional. Default: silas@sundaywaterct.com
 *   MAIL_BCC         optional. A copy of each letter, already set to Silas.
 */
const crypto = require('crypto');
const { renderThankYouEmail } = require('../email/thank-you-email.js');

const SUBJECT = 'Your free water test with Sunday Water';

function originHost(req) {
  const origin = req.headers.origin || '';
  if (!origin) return '';
  try { return new URL(origin).host.toLowerCase(); } catch (e) { return 'invalid'; }
}

function originAllowed(req) {
  const host = originHost(req);
  if (!host) return true;
  if (host === 'invalid') return false;
  if (host === 'www.sundaywaterct.com' || host === 'sundaywaterct.com') return true;
  if (host === 'localhost' || host.startsWith('localhost:') || host.startsWith('127.0.0.1')) return true;
  const self = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  return !!self && host === self;
}

function mailFrom() {
  const raw = process.env.MAIL_FROM || 'Silas at Sunday Water <silas@sundaywaterct.com>';
  return String(raw).replace(/Sunday Water Co\./g, 'Sunday Water');
}

function validEmail(to) {
  return /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(to) && to.length <= 200;
}

function send(res, code, obj) {
  res.statusCode = code;
  if (obj == null) return res.end();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (origin && originAllowed(req)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return send(res, 204);
  }
  if (req.method !== 'POST') return send(res, 405, { ok: false });
  if (!originAllowed(req)) return send(res, 403, { ok: false });

  let lead = req.body || {};
  if (typeof lead === 'string') {
    if (lead.length > 30000) return send(res, 400, { ok: false });
    try { lead = JSON.parse(lead); } catch (e) { lead = {}; }
  }
  if (!lead || typeof lead !== 'object' || Array.isArray(lead)) return send(res, 400, { ok: false });

  // Honeypot. Same fields the forms already use. Pretend it worked.
  if (lead._honey || lead.botcheck === true || lead.botcheck === 'true') {
    return send(res, 200, { ok: true, sent: false });
  }

  const to = String(lead.email || lead.Email || '').trim();
  if (!validEmail(to)) return send(res, 400, { ok: false, error: 'bad email' });

  const email = renderThankYouEmail(lead);
  if (email.subject !== SUBJECT || /Sunday Water Co\./.test(email.html + email.text + mailFrom())) {
    console.error('[thank-you] refused to send a letter that does not match the Sunday Water copy');
    return send(res, 500, { ok: false });
  }

  const body = {
    from: mailFrom(),
    to: [to],
    reply_to: process.env.MAIL_REPLY_TO || 'silas@sundaywaterct.com',
    subject: SUBJECT,
    html: email.html,
    text: email.text
  };
  if (process.env.MAIL_BCC && validEmail(process.env.MAIL_BCC)) body.bcc = [process.env.MAIL_BCC];

  if (!process.env.RESEND_API_KEY) {
    console.log('[thank-you] dry-run (RESEND_API_KEY is not set)\n' + email.text);
    return send(res, 200, { ok: true, sent: false, reason: 'missing_api_key' });
  }

  const idem = crypto.createHash('sha256').update(to.toLowerCase() + '\n' + email.text).digest('hex');

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
        'Content-Type': 'application/json',
        'Idempotency-Key': idem
      },
      body: JSON.stringify(body)
    });
    if (!r.ok) {
      console.error('[thank-you] Resend error', r.status);
      return send(res, 502, { ok: false, sent: false });
    }
    console.log('[thank-you] sent');
    return send(res, 200, { ok: true, sent: true });
  } catch (e) {
    console.error('[thank-you] send failed');
    return send(res, 502, { ok: false, sent: false });
  }
};
