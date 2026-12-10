/*
 * Sunday Water Co. — "Thanks, we'll call you shortly" email.
 *
 *   renderThankYouEmail(lead, options) -> { subject, preheader, html, text }
 *
 * `lead` is the same object a site form already posts to Web3Forms:
 *   - homepage water plan (index.html):  Name, email, Phone, Town, "Plan shown", "Best time",
 *                                         "What do you notice at home?", "Where does your water come from?",
 *                                         "Who lives at home?", "What matters most to you?"
 *   - booking page (/book):               name, email, phone, town, interests, preferred_time
 *   - water check quiz (/start):          name, email, phone, town, tags
 *
 * The "reading for your water" cards are picked from what the homeowner told us.
 * To add or swap a post, edit READING below. Nothing else needs to change.
 *
 * Works in Node (require) and in the browser (window.SundayThankYou).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SundayThankYou = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SITE = 'https://www.sundaywaterct.com';

  var BRAND = {
    name: 'Sunday Water Co.',
    phone: '475-241-4486',
    tel: '+14752414486',
    email: 'silas@sundaywaterct.com',
    signoff: 'Silas',
    signoffRole: 'Founder, Sunday Water Co.',
    hic: '' // CT HIC license number, e.g. 'HIC.0123456'. Shown in the footer when set.
  };

  // Colors from the live site (site.css).
  var C = {
    page: '#eef6f3', card: '#ffffff', ink: '#16302a', soft: '#4f6660',
    seafoam: '#4a7c6c', deep: '#2c5a4d', navy: '#1f3d35', mint: '#b9e0d2', line: '#dbe7e2', wash: '#f4f9f7'
  };
  var FONT = "'Plus Jakarta Sans','Helvetica Neue',Helvetica,Arial,sans-serif";

  /*
   * Reading list. One card per topic, at most three per email.
   * `post: true` marks a real article on the site. Topics without an article yet link to the
   * closest section of the homepage; when you publish a post for one, paste its URL and set post: true.
   * Order here is the order cards appear in (real articles first).
   */
  var READING = {
    stains: {
      post: true,
      label: 'Orange stains',
      title: 'Orange stains from well water: what causes them and how to fix them',
      blurb: 'Rust-colored stains are usually iron. What the color tells you, when to test, and how the right filter stops it.',
      url: SITE + '/orange-stains-well-water',
      img: 'stains.jpg',
      cta: 'Read the guide'
    },
    well: {
      post: true,
      label: 'Private well',
      title: 'Your well, your water: what Connecticut says to test for',
      blurb: 'No water company tests a private well. Here is what the state recommends checking and when: arsenic, uranium, radon, bacteria and more.',
      url: SITE + '/well-water',
      img: 'well.jpg',
      cta: 'Read the well guide'
    },
    pfas: {
      post: true,
      label: 'Forever chemicals',
      title: 'PFAS in Connecticut water, explained',
      blurb: 'What PFAS are, the federal and Connecticut limits, what local water reports show, and how to lower them at your tap.',
      url: SITE + '/pfas',
      img: 'pfas.jpg',
      cta: 'Read the explainer'
    },
    hard: {
      post: false,
      label: 'Hard water',
      title: 'Why hard water leaves white crust and spotty glasses',
      blurb: 'That crust is minerals left behind when water dries. A whole-house softener takes them out before they reach your faucets, dishwasher and water heater.',
      url: SITE + '/#systems',
      img: 'hard-water.jpg',
      cta: 'See how a softener helps'
    },
    chlorine: {
      post: false,
      label: 'Pool smell',
      title: 'Why your tap water tastes like a pool',
      blurb: 'Water companies add chlorine to keep water clean on its way to you. A whole-house filter cuts the taste and smell at every tap, showers included.',
      url: SITE + '/#systems',
      img: 'chlorine.jpg',
      cta: 'See the whole-house filter'
    },
    grit: {
      post: false,
      label: 'Sand and grit',
      title: 'Sand or grit in your water',
      blurb: 'Grit often comes from a well or older pipes. A whole-house filter catches sand, rust and dirt before it reaches your faucets and appliances.',
      url: SITE + '/#systems',
      img: 'grit.jpg',
      cta: 'See the whole-house filter'
    }
  };
  var ORDER = ['stains', 'well', 'pfas', 'hard', 'chlorine', 'grit'];
  var MAX_CARDS = 3;

  // Towns with their own page on the site. Add a line when a new town page goes live.
  var TOWN_PAGES = {
    berlin: '/berlin-ct', cromwell: '/cromwell-ct', guilford: '/guilford-ct',
    essex: '/essex-ct', centerbrook: '/essex-ct', ivoryton: '/essex-ct'
  };

  /* ---------------- Reading the form ---------------- */

  function pick(lead, keys) {
    for (var i = 0; i < keys.length; i++) {
      var v = lead[keys[i]];
      if (v != null && String(v).trim() !== '') return String(v).trim();
    }
    return '';
  }

  function listOf(v) {
    if (!v) return [];
    if (Array.isArray(v)) return v.map(String);
    return String(v).split(/\s*,\s*/).filter(Boolean);
  }

  function readLead(lead) {
    lead = lead || {};
    var tags = listOf(lead.tags);
    var noticed = listOf(lead['What do you notice at home?'])
      .filter(function (x) { return !/^nothing/i.test(x); });
    return {
      fullName: pick(lead, ['Name', 'name', 'full_name']),
      email: pick(lead, ['email', 'Email']),
      phone: pick(lead, ['Phone', 'phone']),
      town: pick(lead, ['Town', 'town']),
      source: pick(lead, ['Where does your water come from?', 'source_type']),
      home: listOf(lead['Who lives at home?']).filter(function (x) { return !/just adults|pets/i.test(x); }),
      goal: pick(lead, ['What matters most to you?']),
      interests: listOf(lead.interests).filter(function (x) { return !/not sure/i.test(x); }),
      bestTime: pick(lead, ['Best time', 'preferred_time']),
      plan: pick(lead, ['Plan shown', 'recommended']),
      noticed: noticed,
      tags: tags,
      all: [lead['What do you notice at home?'], lead['Where does your water come from?'], lead['Who lives at home?'],
            lead.interests].join(' ').toLowerCase()
    };
  }

  function topicsFor(r) {
    var t = r.tags, has = function (x) { return t.indexOf(x) !== -1; };
    var seen = r.all;                                   // answers about the water and the home
    var goal = (r.goal || '').toLowerCase();            // "what matters most" only nudges
    // Strong: something they told us directly.
    var strong = {
      stains: /orange|brown stain|\brust\b/.test(seen) || has('sed'),
      well: /private well/.test(seen) || has('well') || has('sulfur'),
      pfas: /kids|baby|drinking water \(ro\)/.test(seen) ||
            has('pfas') || has('baby') || has('kids') || has('formula') || has('lead'),
      hard: /crust|spots|dry skin|dull hair|water softener/.test(seen) || has('hard'),
      chlorine: /pool|chlorine/.test(seen) || has('chlorine'),
      grit: /sand|grit/.test(seen)
    };
    // Weak: inferred from a goal or a general interest. Used only to fill empty slots.
    var weak = {
      pfas: /safe/.test(goal) || /nothing yet/.test(seen) || has('health'),
      hard: /pipes|softer skin/.test(goal),
      chlorine: /better-tasting/.test(goal) || /whole-house filter/.test(seen) || has('taste'),
      grit: /whole-house filter/.test(seen) && /well/.test(seen)
    };
    var out = ORDER.filter(function (k) { return strong[k]; });
    ORDER.forEach(function (k) { if (weak[k] && out.indexOf(k) === -1) out.push(k); });
    out = out.slice(0, MAX_CARDS);
    if (!out.length) out = ['pfas'];
    return out;
  }

  /* ---------------- Helpers ---------------- */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function firstName(full) {
    var f = String(full || '').trim().split(/\s+/)[0] || '';
    f = f.replace(/[^\p{L}'\-]/gu, '');
    if (!f) return '';
    return f.charAt(0).toUpperCase() + f.slice(1);
  }
  function prettyPhone(p) {
    var d = String(p || '').replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    return d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : String(p || '');
  }
  function withUtm(url, utm) {
    var i = url.indexOf('#');
    return i === -1 ? url + utm : url.slice(0, i) + utm + url.slice(i);
  }
  function timePhrase(s) {
    // "Weekday morning" -> "weekday mornings", "Saturday" -> "Saturdays"
    s = String(s).trim();
    if (/^weekday/i.test(s)) s = s.charAt(0).toLowerCase() + s.slice(1);
    return /s$/i.test(s) ? s : s + 's';
  }
  function sourceLabel(s) {
    if (/well/i.test(s)) return 'Private well';
    if (/city|public/i.test(s)) return 'City water';
    if (/not sure/i.test(s)) return 'Water source to check';
    return '';
  }

  /* ---------------- Building blocks ---------------- */

  function p(html, extra) {
    return '<p style="margin:0 0 16px;font-family:' + FONT + ';font-size:16px;line-height:25px;color:' + C.soft + ';' + (extra || '') + '">' + html + '</p>';
  }

  function step(n, title, body, last) {
    return '<tr>' +
      '<td width="44" valign="top" style="padding:0 0 ' + (last ? '0' : '18px') + ';">' +
        '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>' +
        '<td width="32" height="32" align="center" valign="middle" bgcolor="' + C.mint + '" style="width:32px;height:32px;border-radius:16px;background:' + C.mint + ';font-family:' + FONT + ';font-size:15px;font-weight:800;color:' + C.deep + ';line-height:32px;">' + n + '</td>' +
        '</tr></table>' +
      '</td>' +
      '<td valign="top" style="padding:4px 0 ' + (last ? '0' : '18px') + ';font-family:' + FONT + ';">' +
        '<div style="font-size:16px;line-height:22px;font-weight:700;color:' + C.ink + ';">' + title + '</div>' +
        '<div style="font-size:15px;line-height:22px;color:' + C.soft + ';padding-top:2px;">' + body + '</div>' +
      '</td>' +
    '</tr>';
  }

  function chip(text) {
    return '<span style="display:inline-block;margin:0 6px 8px 0;padding:6px 12px;border-radius:999px;background:#ffffff;border:1px solid ' + C.line + ';font-family:' + FONT + ';font-size:13px;line-height:18px;font-weight:600;color:' + C.ink + ';white-space:nowrap;">' + esc(text) + '</span>';
  }

  function card(t, img, utm) {
    var href = esc(withUtm(t.url, utm));
    return '<tr><td style="padding:0 0 14px;">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background:#ffffff;border:1px solid ' + C.line + ';border-radius:16px;">' +
      '<tr>' +
        '<td class="stack thumb" width="196" valign="top" style="width:196px;padding:16px 0 16px 16px;">' +
          '<a href="' + href + '" style="text-decoration:none;"><img src="' + esc(img) + '" width="180" height="120" alt="" style="display:block;width:180px;height:120px;border-radius:10px;border:0;"></a>' +
        '</td>' +
        '<td class="stack cardtext" valign="top" style="padding:16px 20px 18px 16px;font-family:' + FONT + ';">' +
          '<div style="font-size:11px;line-height:16px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:' + C.seafoam + ';padding-bottom:6px;">' + esc(t.label) + '</div>' +
          '<a href="' + href + '" style="text-decoration:none;color:' + C.ink + ';font-size:17px;line-height:23px;font-weight:700;">' + esc(t.title) + '</a>' +
          '<div style="font-size:14px;line-height:21px;color:' + C.soft + ';padding:6px 0 10px;">' + esc(t.blurb) + '</div>' +
          '<a href="' + href + '" style="text-decoration:none;color:' + C.deep + ';font-size:14px;line-height:20px;font-weight:700;">' + esc(t.cta) + ' &rarr;</a>' +
        '</td>' +
      '</tr></table>' +
    '</td></tr>';
  }

  function button(label, href, bg, color) {
    return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>' +
      '<td align="center" bgcolor="' + bg + '" style="border-radius:12px;background:' + bg + ';">' +
        '<a href="' + href + '" style="display:inline-block;padding:15px 28px;font-family:' + FONT + ';font-size:16px;line-height:20px;font-weight:800;color:' + color + ';text-decoration:none;border-radius:12px;">' + label + '</a>' +
      '</td></tr></table>';
  }

  /* ---------------- The email ---------------- */

  function renderThankYouEmail(lead, options) {
    var o = options || {};
    var imgBase = o.imgBase || (SITE + '/img/email/');
    var imgSrc = o.imgSrc || function (name) { return imgBase + name; };
    var logoSrc = o.logoSrc || (SITE + '/img/logo.png');
    var utm = '?utm_source=email&utm_medium=autoresponder&utm_campaign=thank-you';

    var r = readLead(lead);
    var first = firstName(r.fullName);
    var town = r.town;
    var topics = topicsFor(r);

    var subject = first ? 'Thanks, ' + first + '! We’ll call you shortly.' : 'Thanks! We’ll call you shortly.';
    var preheader = 'Your free water test request' + (town ? ' for ' + town : '') +
      ' came through. Here’s what happens next, plus a little reading picked for your water.';

    // Lead paragraph
    var intro = 'Your request for a free water test' + (town ? ' in <strong style="color:' + C.ink + ';">' + esc(town) + '</strong>' : '') +
      ' came through. Someone from our team will call ' +
      (r.phone ? 'you at <strong style="color:' + C.ink + ';white-space:nowrap;">' + esc(prettyPhone(r.phone)) + '</strong>' : 'you') +
      ' shortly to pick a time' + (r.bestTime ? ' (you said ' + esc(timePhrase(r.bestTime)) + ' work best).' : ' that works for you.');

    // What you told us
    var chips = [];
    if (town) chips.push(town);
    var src = sourceLabel(r.source); if (src) chips.push(src);
    r.noticed.forEach(function (x) { chips.push(x); });
    r.home.forEach(function (x) { chips.push(x); });
    r.interests.forEach(function (x) { chips.push(x); });
    if (r.goal) chips.push(r.goal);

    var told = '';
    if (chips.length > 1 || r.plan) {
      told = '<tr><td class="px" style="padding:6px 40px 30px;">' +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="' + C.wash + '" style="background:' + C.wash + ';border-radius:14px;">' +
        '<tr><td style="padding:20px 20px 12px;font-family:' + FONT + ';">' +
          '<div style="font-size:12px;line-height:16px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:' + C.seafoam + ';padding-bottom:12px;">What you told us</div>' +
          '<div>' + chips.map(chip).join('') + '</div>' +
          (r.plan ? '<div style="font-size:14px;line-height:21px;color:' + C.soft + ';padding:6px 0 8px;">Your starting plan: <strong style="color:' + C.ink + ';">' + esc(r.plan) + '</strong>. We’ll confirm it at your test.</div>' : '') +
        '</td></tr></table>' +
      '</td></tr>';
    }

    // Town page link
    var townKey = (town || '').toLowerCase().trim();
    var townRow = '';
    if (TOWN_PAGES[townKey]) {
      townRow = '<tr><td style="padding:2px 8px 0;font-family:' + FONT + ';font-size:14px;line-height:21px;color:' + C.soft + ';">' +
        'Plus: <a href="' + esc(SITE + TOWN_PAGES[townKey] + utm) + '" style="color:' + C.deep + ';font-weight:700;text-decoration:none;">what we know about water in ' + esc(town) + ' &rarr;</a></td></tr>';
    }

    var cards = topics.map(function (k) { return card(READING[k], imgSrc(READING[k].img), utm); }).join('');
    var readingHead = topics.length === 1 ? 'A good read while you wait' : 'A little reading while you wait';

    var html = '<!DOCTYPE html>' +
'<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">' +
'<head>' +
'<meta charset="utf-8">' +
'<meta name="viewport" content="width=device-width,initial-scale=1">' +
'<meta http-equiv="X-UA-Compatible" content="IE=edge">' +
'<meta name="x-apple-disable-message-reformatting">' +
'<meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">' +
'<meta name="color-scheme" content="light only">' +
'<meta name="supported-color-schemes" content="light only">' +
'<title>' + esc(subject) + '</title>' +
'<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->' +
'<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">' +
'<style>' +
'body{margin:0!important;padding:0!important;width:100%!important;background:' + C.page + ';-webkit-text-size-adjust:100%;}' +
'table{border-collapse:separate;mso-table-lspace:0;mso-table-rspace:0;}' +
'img{border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;}' +
'a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;}' +
'@media (max-width:620px){' +
  '.w{width:100%!important;}' +
  '.px{padding-left:22px!important;padding-right:22px!important;}' +
  '.h1{font-size:28px!important;line-height:34px!important;}' +
  '.stack{display:block!important;width:100%!important;box-sizing:border-box;}' +
  '.thumb{padding:14px 14px 0 14px!important;}' +
  '.thumb img{width:100%!important;height:auto!important;}' +
  '.cardtext{padding:14px 18px 18px!important;}' +
  '.hero img{border-radius:16px 16px 0 0!important;}' +
'}' +
'</style>' +
'</head>' +
'<body style="margin:0;padding:0;background:' + C.page + ';">' +
'<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">' + esc(preheader) + new Array(60).join('&#847;&zwnj;&nbsp;') + '</div>' +
'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="' + C.page + '" style="background:' + C.page + ';">' +
'<tr><td align="center" style="padding:24px 12px 40px;">' +
'<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->' +
'<table role="presentation" class="w" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">' +

// Logo
'<tr><td align="center" style="padding:4px 0 20px;">' +
  '<a href="' + SITE + utm + '"><img src="' + esc(logoSrc) + '" width="130" height="60" alt="Sunday Water Co." style="display:block;width:130px;height:auto;border:0;font-family:' + FONT + ';font-size:22px;font-weight:800;color:' + C.seafoam + ';"></a>' +
'</td></tr>' +

// Main card
'<tr><td>' +
'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background:#ffffff;border-radius:20px;">' +
  '<tr><td class="hero" style="padding:0;">' +
    '<img src="' + esc(imgSrc('hero.jpg')) + '" width="600" alt="A Sunday water test at a kitchen sink" style="display:block;width:100%;max-width:600px;height:auto;border-radius:20px 20px 0 0;border:0;">' +
  '</td></tr>' +
  '<tr><td class="px" style="padding:30px 40px 6px;font-family:' + FONT + ';">' +
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>' +
      '<td bgcolor="' + C.mint + '" style="background:' + C.mint + ';border-radius:999px;padding:6px 14px;font-family:' + FONT + ';font-size:12px;line-height:16px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:' + C.deep + ';">&#10003;&nbsp; Request received</td>' +
    '</tr></table>' +
    '<h1 class="h1" style="margin:18px 0 14px;font-family:' + FONT + ';font-size:34px;line-height:40px;font-weight:800;letter-spacing:-0.6px;color:' + C.ink + ';">' +
      (first ? 'Thanks, ' + esc(first) + '.' : 'Thank you.') + '<br><span style="color:' + C.seafoam + ';">We’ll be calling you shortly.</span></h1>' +
    p(intro) +
    p('Expect a call or text from <a href="tel:' + BRAND.tel + '" style="color:' + C.deep + ';font-weight:700;text-decoration:none;white-space:nowrap;">' + BRAND.phone + '</a>. Save it so you know it’s us.', 'margin-bottom:26px;') +
  '</td></tr>' +

  // What happens next
  '<tr><td class="px" style="padding:0 40px 24px;">' +
    '<div style="font-family:' + FONT + ';font-size:12px;line-height:16px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:' + C.seafoam + ';padding:0 0 16px;border-top:1px solid ' + C.line + ';padding-top:24px;">What happens next</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
      step(1, 'We call you', 'A quick call to pick a time that fits your week.') +
      step(2, 'We test at your sink', 'A local Sunday expert checks your water at home for hardness, iron, chlorine and more. It’s free.') +
      step(3, 'You get a written report', 'We explain what we found in plain English. We only suggest a system if you need one.', true) +
    '</table>' +
  '</td></tr>' +

  told +

  // Sign-off
  '<tr><td class="px" style="padding:0 40px 34px;font-family:' + FONT + ';">' +
    p('Talk soon,', 'margin-bottom:4px;') +
    '<div style="font-family:' + FONT + ';font-size:16px;line-height:22px;font-weight:700;color:' + C.ink + ';">' + esc(BRAND.signoff) + '</div>' +
    '<div style="font-family:' + FONT + ';font-size:14px;line-height:20px;color:' + C.soft + ';">' + esc(BRAND.signoffRole) + '</div>' +
  '</td></tr>' +
'</table>' +
'</td></tr>' +

// Reading
'<tr><td class="px" style="padding:34px 8px 6px;font-family:' + FONT + ';">' +
  '<div style="font-size:12px;line-height:16px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:' + C.seafoam + ';padding-bottom:8px;">Picked for your water</div>' +
  '<div style="font-size:24px;line-height:30px;font-weight:800;letter-spacing:-0.3px;color:' + C.ink + ';padding-bottom:6px;">' + readingHead + '</div>' +
  '<div style="font-size:15px;line-height:22px;color:' + C.soft + ';padding-bottom:18px;">Based on what you shared with us.</div>' +
'</td></tr>' +
'<tr><td>' +
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' + cards + townRow + '</table>' +
'</td></tr>' +

// Call band
'<tr><td style="padding:24px 0 0;">' +
'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="' + C.navy + '" style="background:' + C.navy + ';border-radius:20px;">' +
  '<tr><td class="px" align="center" style="padding:34px 40px 32px;font-family:' + FONT + ';">' +
    '<div style="font-size:24px;line-height:30px;font-weight:800;color:#ffffff;padding-bottom:8px;">Can’t wait for our call?</div>' +
    '<div style="font-size:15px;line-height:22px;color:' + C.mint + ';padding-bottom:22px;">Call or text us, or just reply to this email. A real person reads it.</div>' +
    button('Call ' + BRAND.phone, 'tel:' + BRAND.tel, '#ffffff', C.navy) +
  '</td></tr>' +
'</table>' +
'</td></tr>' +

// Footer
'<tr><td align="center" class="px" style="padding:30px 24px 0;font-family:' + FONT + ';font-size:13px;line-height:20px;color:' + C.soft + ';">' +
  '<strong style="color:' + C.ink + ';">' + BRAND.name + '</strong><br>' +
  'Water testing, filtration and softeners<br>' +
  'Based in Berlin, CT. Serving every town in Connecticut.<br>' +
  '<a href="' + SITE + utm + '" style="color:' + C.deep + ';text-decoration:none;font-weight:700;">sundaywaterct.com</a>' +
  ' &nbsp;&middot;&nbsp; <a href="tel:' + BRAND.tel + '" style="color:' + C.deep + ';text-decoration:none;font-weight:700;">' + BRAND.phone + '</a>' +
  (BRAND.hic ? '<br>CT license ' + esc(BRAND.hic) : '') +
  '<div style="padding-top:16px;font-size:12px;line-height:18px;color:#7a8c86;">You’re getting this email because you asked for a free water test at sundaywaterct.com. Water treatment systems are not intended to diagnose, treat or prevent disease.</div>' +
'</td></tr>' +

'</table>' +
'<!--[if mso]></td></tr></table><![endif]-->' +
'</td></tr></table>' +
'</body></html>';

    // Plain-text version
    var lines = [];
    lines.push(first ? 'Thanks, ' + first + '. We’ll be calling you shortly.' : 'Thank you. We’ll be calling you shortly.');
    lines.push('');
    lines.push('Your request for a free water test' + (town ? ' in ' + town : '') + ' came through. Someone from our team will call ' +
      (r.phone ? 'you at ' + prettyPhone(r.phone) : 'you') + ' shortly to pick a time.');
    lines.push('Expect a call or text from ' + BRAND.phone + '. Save it so you know it’s us.');
    lines.push('');
    lines.push('WHAT HAPPENS NEXT');
    lines.push('1. We call you to pick a time that fits your week.');
    lines.push('2. We test your water at your sink for hardness, iron, chlorine and more. It’s free.');
    lines.push('3. You get a written report. We only suggest a system if you need one.');
    lines.push('');
    lines.push('PICKED FOR YOUR WATER');
    topics.forEach(function (k) { var t = READING[k]; lines.push('- ' + t.title + ': ' + t.url); });
    if (TOWN_PAGES[townKey]) lines.push('- Water in ' + town + ': ' + SITE + TOWN_PAGES[townKey]);
    lines.push('');
    lines.push('Can’t wait? Call or text ' + BRAND.phone + ', or reply to this email.');
    lines.push('');
    lines.push('Talk soon,');
    lines.push(BRAND.signoff + ', ' + BRAND.signoffRole);
    lines.push('sundaywaterct.com');

    return { subject: subject, preheader: preheader, html: html, text: lines.join('\n'), topics: topics };
  }

  return { renderThankYouEmail: renderThankYouEmail, READING: READING, BRAND: BRAND };
});
