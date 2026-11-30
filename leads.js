/* Sunday Water Co. — lead capture
   Every form on the site hands its lead to window.SundayLeads.send(). The lead is posted to a
   Google Form ("Sunday Water Co. – Website Leads"), which writes one row per lead into its linked
   Google Sheet and emails the form owner. No login, no API key, nothing to deploy or pay for.
   A copy of each lead is also kept in this browser's localStorage (sunday_leads_backup).

   Attribution: any page opened with #src=… or ?src=… (or utm_source) is remembered for 90 days,
   so a door-hanger scan that books two days later is still credited to the hanger.
     https://sundaywaterct.com/start#town=Cromwell&src=hanger
     https://sundaywaterct.com/#src=instagram
   Use the hash form on QR codes: Vercel's cleanUrls redirect drops a query string on *.html URLs.

   To move leads somewhere else later (Zapier, a CRM), change FORM below. Field ids come from the
   form's public page (FB_PUBLIC_LOAD_DATA_); adding a question to the form needs a new id here. */
(function () {
  'use strict';

  var FORM = {
    action: 'https://docs.google.com/forms/d/e/1FAIpQLSfWIuVhquF5UPRSN48F6tQY1tdP_7bVS77hYrbpRV9Z2HklhQ/formResponse',
    fields: {
      type: 'entry.572121466',
      name: 'entry.574558025',
      phone: 'entry.1998412254',
      email: 'entry.300320411',
      street: 'entry.655500359',
      town: 'entry.209561793',
      source: 'entry.650519547',
      details: 'entry.1570904571'
    }
  };
  var ATTR_KEY = 'sunday_attrib_v1';
  var BACKUP_KEY = 'sunday_leads_backup';
  var INTERNAL_SOURCES = { quiz: 1 }; // set by our own links (quiz -> book), not a marketing source
  var DAY = 864e5;

  function params() {
    var out = {};
    function add(str) {
      try { new URLSearchParams(str).forEach(function (v, k) { if (v) out[k] = v; }); } catch (e) {}
    }
    add((location.search || '').replace(/^\?/, ''));
    add((location.hash || '').replace(/^#/, ''));
    return out;
  }
  function read(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function write(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }

  function captureAttribution() {
    var p = params();
    var src = (p.src || p.utm_source || '').toLowerCase();
    if (INTERNAL_SOURCES[src]) src = '';
    var ref = '';
    try { if (document.referrer && new URL(document.referrer).host !== location.host) ref = new URL(document.referrer).host; } catch (e) {}
    var touch = {
      src: src,
      medium: p.utm_medium || '',
      campaign: p.utm_campaign || p.c || '',
      town: p.town || '',
      ref: ref,
      landing: location.pathname + (location.hash || ''),
      ts: new Date().toISOString()
    };
    var a = read(ATTR_KEY);
    var stale = !a || !a.first || !(Date.now() - Date.parse(a.first.ts) < 90 * DAY);
    if (stale) a = { first: touch, last: touch, visits: 1 };
    else {
      a.visits = (a.visits || 1) + (sessionStorage.getItem('sunday_seen') ? 0 : 1);
      if (src || ref) a.last = touch;
    }
    try { sessionStorage.setItem('sunday_seen', '1'); } catch (e) {}
    write(ATTR_KEY, a);
    return a;
  }

  function label(t) {
    if (!t) return 'direct';
    var s = t.src || (t.ref ? 'referral: ' + t.ref : 'direct');
    if (t.campaign) s += ' / ' + t.campaign;
    if (t.town && t.src) s += ' (' + t.town + ')';
    return s;
  }
  function sourceLine(a) {
    if (!a) return 'direct';
    var first = label(a.first), last = label(a.last);
    return first === last ? first : first + ' → last: ' + last;
  }
  function device() {
    var ua = navigator.userAgent || '';
    if (/iPhone/.test(ua)) return 'iPhone';
    if (/iPad/.test(ua)) return 'iPad';
    if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android phone' : 'Android tablet';
    if (/Mac OS X/.test(ua)) return 'Mac';
    if (/Windows/.test(ua)) return 'Windows PC';
    return 'Other';
  }
  function clean(v) { return v == null ? '' : String(v).trim(); }

  var attrib = captureAttribution();

  /* kind: short label for the "Lead type" column, e.g. "Booking form".
     lead: { name, phone, email, street, town, lines: [ 'Label: value', ... ] } */
  function send(kind, lead) {
    lead = lead || {};
    var a = read(ATTR_KEY) || attrib;
    var lines = (lead.lines || []).filter(Boolean).slice();
    lines.push('Page: ' + location.href);
    if (a && a.first) lines.push('First visit: ' + a.first.ts.slice(0, 10) + ' · landed on ' + a.first.landing + (a.visits > 1 ? ' · ' + a.visits + ' visits' : ''));
    lines.push('Device: ' + device());
    var row = {
      type: clean(kind),
      name: clean(lead.name),
      phone: clean(lead.phone),
      email: clean(lead.email),
      street: clean(lead.street),
      town: clean(lead.town),
      source: sourceLine(a),
      details: lines.join('\n').slice(0, 9000)
    };

    var backup = read(BACKUP_KEY) || [];
    backup.push({ ts: new Date().toISOString(), row: row });
    write(BACKUP_KEY, backup.slice(-50));

    var body = new URLSearchParams();
    Object.keys(FORM.fields).forEach(function (k) { body.append(FORM.fields[k], row[k]); });
    var sent = false;
    try {
      fetch(FORM.action, { method: 'POST', mode: 'no-cors', credentials: 'omit', keepalive: true, body: body })
        .catch(function () { beacon(body); });
      sent = true;
    } catch (e) {}
    if (!sent) beacon(body);
    // Ad conversion tracking: fires only if a Meta Pixel / Google tag snippet has been added to the page.
    try { if (window.fbq) window.fbq('track', 'Lead', { content_name: row.type }); } catch (e) {}
    try { if (window.gtag) window.gtag('event', 'generate_lead', { form_type: row.type }); } catch (e) {}
    return row;
  }
  function beacon(body) {
    try { if (navigator.sendBeacon) navigator.sendBeacon(FORM.action, body); } catch (e) {}
  }

  window.SundayLeads = { send: send, attribution: function () { return read(ATTR_KEY) || attrib; } };
})();
