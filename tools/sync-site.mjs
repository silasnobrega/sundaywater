// Writes the values from site-config.js into the static HTML (phone, email, HIC, prices, deadline),
// so crawlers and no-JS visitors see the same facts the JS shows. Run after editing site-config.js.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const cfg = {}; new Function('window', readFileSync('site-config.js', 'utf8'))(cfg);
const S = cfg.SUNDAY;
const money = n => '$' + n.toLocaleString('en-US');
const files = [...readdirSync('.').filter(f => f.endsWith('.html')), ...readdirSync('towns').map(f => 'towns/' + f).filter(f => f.endsWith('.html'))];
let changed = 0;
for (const f of files) {
  let s = readFileSync(f, 'utf8'), o = s;
  s = s.replace(/href="tel:\+1\d{10}"/g, `href="${S.phoneHref}"`);
  s = s.replace(/(href="tel:[^"]+"[^>]*>[^<]*?)\d{3}-\d{3}-\d{4}/g, `$1${S.phone}`);
  s = s.replace(/aria-label="Call \d{3}-\d{3}-\d{4}"/g, `aria-label="Call ${S.phone}"`);
  s = s.replace(/(data-site="phone"[^>]*>)[^<]*/g, `$1${S.phone}`);
  s = s.replace(/href="mailto:[^"]+"([^>]*)>[^<]*</g, `href="mailto:${S.email}"$1>${S.email}<`);
  s = s.replace(/(data-site="email"[^>]*>)[^<]*/g, `$1${S.email}`);
  s = s.replace(/(data-site="hic"[^>]*>)[^<]*/g, `$1${S.hic}`);
  s = s.replace(/(data-site="legal"[^>]*>)[^<]*/g, `$1${S.legal}`);
  s = s.replace(/(data-site="deadline"[^>]*>)[^<]*/g, `$1${S.deadline}`);
  s = s.replace(/(data-site="price-one"[^>]*>)[^<]*/g, `$1${money(S.prices.one)}`);
  s = s.replace(/(data-site="price-whole"[^>]*>)[^<]*/g, `$1${money(S.prices.whole)}`);
  s = s.replace(/(data-site="deposit"[^>]*>)[^<]*/g, `$1${money(S.deposit)}`);
  if (s !== o) { writeFileSync(f, s); changed++; }
}
console.log(`sync-site: ${changed} file(s) updated from site-config.js`);
