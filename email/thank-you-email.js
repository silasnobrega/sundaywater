/*
 * Instant confirmation for a free water test request.
 *
 *   renderThankYouEmail(lead) -> { subject, html, text }
 *
 * `lead` is the object a site form already posts (homepage water plan or /book).
 * Only mapped answers are quoted back. Free text and unknown fields are dropped.
 * The company name in this email is always "Sunday Water".
 *
 * Works in Node (require) and in the browser (window.SundayThankYou).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SundayThankYou = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SUBJECT = 'Your free water test with Sunday Water';
  var PHONE = '(475) 241-4486';
  var PHONE_TEL = '+14752414486';
  var SITE = 'sundaywaterct.com';
  var SITE_URL = 'https://www.sundaywaterct.com';

  // Short phrases we are willing to repeat. Keys are normalized answer values or labels.
  var NOTICED = {
    'white crust on faucets': 'white crust on faucets',
    crust: 'white crust on faucets',
    'spots on glasses and dishes': 'spots on glasses and dishes',
    'spots and scale': 'spots on glasses',
    spots: 'spots on glasses',
    scale: 'spots, scale, or dry skin',
    'dry skin or dull hair': 'dry skin or dull hair',
    'skin, hair, laundry': 'dry skin or dull hair',
    skin: 'dry skin or dull hair',
    'tastes or smells like a pool': 'a pool taste or smell',
    'chlorine. like a pool': 'a pool taste or smell',
    chlorine: 'a pool taste or smell',
    pool: 'a pool taste or smell',
    'orange or brown stains': 'orange or brown stains',
    'orange or brown staining': 'orange or brown stains',
    'orange staining too': 'orange or brown stains',
    staining: 'orange or brown stains',
    stain: 'orange or brown stains',
    'sand or grit in the water': 'sand or grit',
    grit: 'sand or grit',
    'shower doors and glasses': 'spots on shower doors and glasses',
    glass: 'spots on shower doors and glasses',
    'water heater or dishwasher': 'the water heater or dishwasher',
    heater: 'the water heater or dishwasher',
    'rotten-egg smell': 'a rotten-egg smell',
    'rotten egg': 'a rotten-egg smell',
    egg: 'a rotten-egg smell',
    metallic: 'a metallic taste',
    metal: 'a metallic taste',
    'just off. flat, stale': 'a flat or stale taste',
    flat: 'a flat or stale taste',
    'taste or smell': 'the taste or smell of the water',
    taste: 'the taste of the water'
  };

  var FLAGGED = {
    pfas: 'PFAS',
    tthm: 'disinfection byproducts',
    'tthm or disinfection byproducts': 'disinfection byproducts',
    lead: 'lead',
    'lead or copper': 'lead',
    hardness: 'hardness',
    hard: 'hardness'
  };

  var CURIOUS = {
    'water softener': 'a water softener',
    'drinking water (ro)': 'drinking water',
    'whole-house filter': 'a whole-house filter'
  };

  var NOTHING = {
    'nothing yet. i just want to know.': true,
    'nothing. that\'s what bothers me': true,
    'nothing yet': true,
    none: true
  };

  function clean(s, max) {
    var t = String(s == null ? '' : s).replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
    if (max && t.length > max) t = t.slice(0, max).trim();
    return t;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function firstName(full) {
    var token = clean(full, 80).split(' ')[0] || '';
    if (/[<>@]/.test(token)) return '';
    token = token.replace(/[^\p{L}\p{M}'’\-]/gu, '');
    if (token.length > 40) token = token.slice(0, 40);
    if (!token) return '';
    var rest = token.slice(1);
    if (rest && rest === rest.toUpperCase()) rest = rest.toLowerCase();
    return token.charAt(0).toUpperCase() + rest;
  }

  function norm(s) {
    return clean(s, 120).toLowerCase().replace(/[’]/g, "'");
  }

  function sourceFrom(raw) {
    var s = norm(raw);
    if (!s || s.length > 80) return '';
    if (s === 'report') return 'city';
    if (/^(not sure|unsure)$/.test(s) || /not sure/.test(s)) return 'unsure';
    if (s === 'well' || /\bprivate well\b/.test(s) || s === 'a private well') return 'well';
    if (s === 'city' || /\bcity\b/.test(s) || /\bpublic water\b/.test(s)) return 'city';
    return '';
  }

  function timePhrase(raw) {
    var s = norm(raw);
    if (/morning/.test(s)) return 'weekday mornings';
    if (/afternoon/.test(s)) return 'weekday afternoons';
    if (/evening/.test(s)) return 'weekday evenings';
    if (/^saturday\b/.test(s)) return 'Saturday';
    return '';
  }

  function isTimeKey(k) {
    var l = String(k || '').toLowerCase();
    return l === 'best time' || l === 'preferred_time' || l === 'slot';
  }

  function isSourceKey(k) {
    var key = String(k || '');
    if (key === 'Source') return false;
    var l = key.toLowerCase();
    return l === 'source' || /_source$/.test(l) || /water come from/.test(l);
  }

  function isNoticeKey(k) {
    var l = String(k || '').toLowerCase();
    return /what do you notice/.test(l) || l === 'see' || l === 'noticed' || l === 'taste' || /_(see|noticed|taste)$/.test(l) || /_where$/.test(l);
  }

  function isFlagKey(k) {
    var l = String(k || '').toLowerCase();
    return l === 'flag' || /_flag$/.test(l);
  }

  function isCuriousKey(k) {
    return String(k || '').toLowerCase() === 'interests';
  }

  function pushUnique(list, phrase) {
    if (phrase && list.indexOf(phrase) === -1) list.push(phrase);
  }

  function lookup(table, raw) {
    var key = norm(raw);
    return key && table[key] ? table[key] : '';
  }

  function readLead(lead) {
    var out = { name: '', source: '', noticed: [], flagged: [], curious: [], nothing: false, time: '' };

    function take(key, value) {
      if (value == null) return;
      var values = Array.isArray(value) ? value : [value];
      if (key === 'why') {
        values.forEach(function (v) {
          var s = sourceFrom(v);
          if (v === 'well' || v === 'report') { if (!out.source && s) out.source = s; return; }
          var noticed = lookup(NOTICED, v);
          if (noticed) pushUnique(out.noticed, noticed);
        });
        return;
      }
      if (isTimeKey(key)) {
        values.forEach(function (v) { if (!out.time) out.time = timePhrase(v); });
        return;
      }
      if (isSourceKey(key)) {
        values.forEach(function (v) { var s = sourceFrom(v); if (s) out.source = s; });
        return;
      }
      if (isNoticeKey(key)) {
        values.forEach(function (v) {
          if (NOTHING[norm(v)]) { out.nothing = true; return; }
          var phrase = lookup(NOTICED, v);
          if (phrase) pushUnique(out.noticed, phrase);
        });
        return;
      }
      if (isFlagKey(key)) {
        values.forEach(function (v) {
          if (NOTHING[norm(v)]) return;
          var phrase = lookup(FLAGGED, v);
          if (phrase) pushUnique(out.flagged, phrase);
        });
        return;
      }
      if (isCuriousKey(key)) {
        values.forEach(function (v) {
          String(v).split(/\s*,\s*/).forEach(function (part) {
            var phrase = lookup(CURIOUS, part);
            if (phrase) pushUnique(out.curious, phrase);
          });
        });
      }
    }

    function walk(obj) {
      if (!obj || typeof obj !== 'object') return;
      Object.keys(obj).forEach(function (k) {
        if (k === 'in_their_words' || k === 'access_key' || k === '_honey' || k === 'botcheck') return;
        var v = obj[k];
        if (k === 'answers') {
          if (v && typeof v === 'object') walk(v);
          else if (typeof v === 'string') { try { walk(JSON.parse(v)); } catch (e) {} }
          return;
        }
        if (k === 'tags' && Array.isArray(v) && !out.source) {
          if (v.indexOf('well') !== -1 && v.indexOf('city') === -1) out.source = 'well';
          else if (v.indexOf('city') !== -1 && v.indexOf('well') === -1) out.source = 'city';
          return;
        }
        if ((k === 'Name' || k === 'name' || k === 'full_name') && !out.name) {
          out.name = firstName(v);
          return;
        }
        if (v && typeof v === 'object' && !Array.isArray(v)) return;
        if (isNoticeKey(k) && typeof v === 'string' && v.indexOf(',') !== -1) {
          v.split(/\s*,\s*/).forEach(function (part) { take(k, part); });
          return;
        }
        take(k, v);
      });
    }

    walk(lead || {});
    if (out.noticed.length) out.nothing = false;
    out.noticed = out.noticed.slice(0, 3);
    out.flagged = out.flagged.slice(0, 3);
    out.curious = out.curious.slice(0, 3);
    return out;
  }

  function joinList(items) {
    if (items.length === 1) return items[0];
    if (items.length === 2) return items[0] + ' and ' + items[1];
    return items.slice(0, -1).join(', ') + ', and ' + items[items.length - 1];
  }

  function sourceBit(source) {
    if (source === 'well') return 'a private well';
    if (source === 'city') return 'city water';
    if (source === 'unsure') return "that you're not sure where your water comes from";
    return '';
  }

  function thanksLine(r) {
    var base = 'Thanks for reaching out to Sunday Water.';
    var src = sourceBit(r.source);
    var detail = '';
    if (r.noticed.length) detail = "that you've noticed " + joinList(r.noticed);
    else if (r.nothing) detail = "that you haven't noticed anything yet";
    else if (r.flagged.length) detail = 'that you flagged ' + joinList(r.flagged);
    else if (r.curious.length) detail = "that you're curious about " + joinList(r.curious);
    if (src && detail) return base + ' You mentioned ' + src + ', and ' + detail + '.';
    if (src) return base + ' You mentioned ' + src + '.';
    if (detail) return base + ' You mentioned ' + detail + '.';
    return base;
  }

  function nextLine(r) {
    var line = 'The next step is a free in-home water test. Reply with two or three days and times that work.';
    if (!r.time) return line;
    var verb = (r.time === 'Saturday') ? 'works' : 'work';
    return line + ' You said ' + r.time + ' ' + verb + ' well, so we can start from there.';
  }

  function paragraphs(lead) {
    var r = readLead(lead);
    var hi = r.name ? 'Hi ' + r.name + ',' : 'Hi,';
    return {
      name: r.name,
      body: [hi, thanksLine(r), nextLine(r), 'You can call or text me at ' + PHONE + '.']
    };
  }

  function renderThankYouEmail(lead) {
    var copy = paragraphs(lead);
    var sign = ['Silas', 'Sunday Water', PHONE, SITE];
    var text = copy.body.join('\n\n') + '\n\n' + sign.join('\n');

    var pStyle = 'margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;';
    var html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + esc(SUBJECT) + '</title></head>' +
      '<body style="margin:0;padding:16px;background:#ffffff;">' +
      '<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">Thanks for reaching out to Sunday Water. The next step is a free in-home water test.</div>' +
      copy.body.map(function (para) {
        return '<p style="' + pStyle + '">' + esc(para) + '</p>';
      }).join('') +
      '<p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;">' +
      'Silas<br>Sunday Water<br>' +
      '<a href="tel:' + PHONE_TEL + '" style="color:#1a1a1a;text-decoration:underline;">' + PHONE + '</a><br>' +
      '<a href="' + SITE_URL + '" style="color:#1a1a1a;text-decoration:underline;">' + SITE + '</a>' +
      '</p></body></html>';

    return { subject: SUBJECT, html: html, text: text };
  }

  return { renderThankYouEmail: renderThankYouEmail, paragraphs: paragraphs };
});
