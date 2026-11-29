// Builds the town water pages and sitemap.xml from the site's own data files.
//   node scripts/build-seo.mjs        (or: npm run seo)
// Re-run after updating clear-water-report/data/ct-water-quality.json or data/ct-towns-map.js,
// then commit the output. No dependencies.
//
// Output:
//   water/index.html            /water                 hub: all 169 towns by county
//   water/private-wells.html    /water/private-wells   statewide well findings
//   water/<town>.html           /water/<town>          one page per town
//   sitemap.xml                                        indexable pages only
//
// Indexing rule: a town page is indexable only when the dataset has utility test results for
// that town. Towns without them still get a page (people land there from the map and the hub),
// but it is noindex,follow so Google doesn't see 80+ near-identical pages. When the dataset gains
// a utility for a town, its page becomes indexable and joins the sitemap on the next build.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://www.sundaywaterct.com';
const PHONE = '475-241-4486';
const PHONE_HREF = 'tel:+14752414486';
const CSS_V = 'styles.css?v=98';
const APP_V = 'app.js?v=37';
const PAGE_CSS = 'water-pages.css?v=2';

// ---------- load data ----------
const D = JSON.parse(readFileSync(path.join(ROOT, 'clear-water-report/data/ct-water-quality.json'), 'utf8'));
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(path.join(ROOT, 'data/ct-towns-map.js'), 'utf8'), sandbox);
const MAP = sandbox.window.CLEAR_MAP;
const F = Object.fromEntries(MAP.fields.map((f, i) => [f, i]));
const mapRows = MAP.towns.map((r) => ({
  town: r[F.town], county: r[F.county], profile: r[F.profile], systems: r[F.systems],
  largest: r[F.largest], cx: r[F.cx], cy: r[F.cy],
}));

// Sanity checks: the two files must describe the same 169 towns the same way.
const fail = (m) => { console.error('build-seo: ' + m); process.exit(1); };
if (mapRows.length !== 169) fail(`expected 169 towns in ct-towns-map.js, got ${mapRows.length}`);
for (const r of mapRows) {
  const t = D.towns[r.town];
  if (!t) fail(`${r.town} is in the map but not in ct-water-quality.json`);
  if (t.profile !== r.profile) fail(`${r.town}: profile ${t.profile} vs map ${r.profile}`);
}
const UTIL = Object.fromEntries(D.utilities.map((u) => [u.id, u]));
for (const [t, ids] of Object.entries(D.town_to_utilities)) for (const id of ids) if (!UTIL[id]) fail(`${t}: unknown utility ${id}`);

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fmt = (n) => (n == null || isNaN(n)) ? '' : n >= 1000 ? Math.round(n).toLocaleString('en-US') : String(Number(Number(n).toPrecision(3)));
const COUNTY = (c) => c.replace(/ County$/, '') + ' County';
const PROFILE_LABEL = { M: 'Public water system', S: 'Small systems only', N: 'Likely private wells' };

// Same logic as statusOf() in clear-water-report/water-report.js, so these pages and the
// homepage report never disagree. If you change one, change the other.
const COMPLIANCE_TYPES = ['avg', 'lraa', '90th'];
function statusOf(c) {
  if (c.level_type === 'nd') return { k: 'nd', label: 'Not detected', rank: 0 };
  const lim = c.limit, ct = c.ct_action_level, lv = c.level || 0;
  const hi = c.highest_result != null ? c.highest_result : lv;
  const isPfas = c.key === 'pfoa' || c.key === 'pfos';
  const isPlumbing = c.key === 'lead' || c.key === 'copper';
  const secondary = /Secondary/i.test(c.limit_label || '');
  if (lim && COMPLIANCE_TYPES.includes(c.level_type) && lv >= lim && !secondary)
    return { k: 'above', label: isPfas ? 'Average above new federal limit' : 'Above federal limit', rank: 5 };
  if (ct && hi > ct) return { k: 'warn', label: "A result topped CT's action level", rank: 4 };
  if (lim && hi >= lim) {
    if (isPlumbing) return { k: 'warn', label: 'Some homes over the action level', rank: 4 };
    if (secondary) return { k: 'near', label: 'Some samples over taste/stain standard', rank: 2 };
    if (isPfas) return { k: 'warn', label: 'Highest result above new federal limit', rank: 4 };
    return { k: 'warn', label: 'Some samples over the limit', rank: 3 };
  }
  if (lim && lv >= lim * 0.5) return { k: 'near', label: 'Over half the limit', rank: 2 };
  if (!lim && ct && hi >= ct * 0.25) return { k: 'near', label: "Detected — under CT's action level", rank: 2 };
  if (lv === 0 && hi) return { k: 'low', label: 'Mostly not detected', rank: 1 };
  return { k: 'low', label: 'Detected, under the limit', rank: 1 };
}

const isStateData = (u) => /^EWG/.test(u.source_type);

function nearest(row, n = 8) {
  return mapRows.filter((r) => r.town !== row.town)
    .map((r) => ({ r, d: Math.hypot(r.cx - row.cx, r.cy - row.cy) }))
    .sort((a, b) => a.d - b.d).slice(0, n).map((x) => x.r);
}

function title(town) {
  const full = `${town}, CT Water Quality Report & Filtration | Sunday`;
  return full.length <= 60 ? full : `${town}, CT Water Quality & Filtration | Sunday`;
}

// ---------- shared page chrome (mirrors sources.html, with root-absolute paths) ----------
function head({ title, desc, url, robots, jsonld }) {
  const social = robots ? '' : `
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Sunday Water Co.">
  <meta property="og:locale" content="en_US">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}/assets/opt/og-image.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Sunday Water Co. wordmark over an engraving of the Connecticut countryside">
  <meta name="twitter:card" content="summary_large_image">`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${url}">${robots ? `\n  <meta name="robots" content="${robots}">` : ''}${social}
  <meta name="theme-color" content="#0E2E2C">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Playball&display=swap" rel="stylesheet">
  <link rel="icon" href="/assets/favicon.png?v=4" type="image/png">
  <link rel="apple-touch-icon" href="/assets/favicon.png?v=4">
  <link rel="stylesheet" href="/${CSS_V}">
  <link rel="stylesheet" href="/${PAGE_CSS}">
  <script src="/${APP_V}" defer></script>
  <script type="application/ld+json">${JSON.stringify(jsonld)}</script>
</head>
<body>
`;
}

const navLink = (href, text) => `<a href="${href}" class="clear-navlink" style="text-decoration: none; color: #F3EDDC; min-height: 44px; display: inline-flex; align-items: center">${text}</a>`;
const menuLink = (href, text) => `<a href="${href}" style="text-decoration: none; padding: 0 14px; min-height: 52px; display: flex; align-items: center; border-radius: 14px">${text}</a>`;

const HEADER = `  <div class="utility-bar clear-caps">
    <p>Community driven<span class="utility-extra"><span class="utility-dot" aria-hidden="true">·</span>Connecticut</span><span class="utility-extra"><span class="utility-dot" aria-hidden="true">·</span>Free in-home water test</span></p>
    <a href="${PHONE_HREF}">${PHONE}</a>
  </div>

  <header style="position: relative; z-index: 20; background: #0E2E2C; color: #F3EDDC">
    <nav aria-label="Main" style="width: 100%; max-width: 1240px; margin: 0 auto; padding: 18px 20px; display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 56px">
      <a href="/" class="sunday-mark" aria-label="Sunday Water Co."><img src="/assets/opt/sunday-wordmark.png?v=3" alt="" width="141" height="64"></a>
      <div style="display: flex; align-items: center; gap: 10px">
        <div class="clear-navlinks clear-caps" style="display: flex; align-items: center; gap: 26px; font-size: 16px; margin-right: 10px">
          ${navLink('/water', 'Town reports')}
          ${navLink('/#filtration', 'Filtration')}
          ${navLink('/#pricing', 'Systems')}
          ${navLink('/about', 'About')}
        </div>
        <a href="/book" class="clear-caps clear-btn btn-butter clear-navbook" style="text-decoration: none; background: var(--ink); color: #fff; padding: 0 22px; border-radius: var(--r-btn); min-height: 44px; display: inline-flex; align-items: center; font-size: 16px">Test my water</a>
        <button type="button" id="menuBtn" class="clear-menubtn" aria-expanded="false" aria-controls="menu" aria-label="Open menu" style="width: 48px; height: 48px; border: 2px solid #0E2E2C; border-radius: var(--r-btn); background: #F3EDDC; color: #0E2E2C; cursor: pointer; padding: 0; box-shadow: var(--shadow)">
          <svg id="iconOpen" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 6h12M3 12h12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
          <svg id="iconClose" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" hidden><path d="M4.5 4.5l9 9M13.5 4.5l-9 9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
        </button>
      </div>
    </nav>
    <div id="menu" class="clear-menusheet clear-sticker clear-caps" hidden style="position: absolute; left: 16px; right: 16px; top: calc(100% + 10px); background: #F3EDDC; color: #0E2E2C; border-radius: 22px; padding: 10px; gap: 4px; font-size: 20px">
      ${menuLink('/start', 'Water check')}
      ${menuLink('/water', 'Town reports')}
      ${menuLink('/#filtration', 'Filtration')}
      ${menuLink('/#pricing', 'Systems')}
      ${menuLink('/about', 'About')}
      <div class="menu-actions" style="display: flex; flex-direction: column; gap: 8px; padding: 8px 4px 4px">
        <a href="/book" class="clear-caps btn-butter" style="text-decoration: none; background: #0E2E2C; color: #F3EDDC; border-radius: var(--r-btn); min-height: 52px; display: flex; align-items: center; justify-content: center; font-size: 16px; border: 1.5px solid var(--ink)">Book the free test</a>
        <a href="${PHONE_HREF}" class="clear-caps" style="text-decoration: none; background: #F3EDDC; color: #0E2E2C; border-radius: var(--r-btn); min-height: 50px; display: flex; align-items: center; justify-content: center; font-size: 15px; border: 1.5px solid var(--ink)">Call ${PHONE}</a>
      </div>
    </div>
  </header>
`;

const FOOTER = `
  <footer class="clear-foot" style="position: relative; background: #0E2E2C; color: #F3EDDC; padding: 40px 28px 28px">
    <div class="wp-foot">
      <a href="/" class="clear-navlink">Sunday Water Co.</a>
      <a href="/water" class="clear-navlink">Town water reports</a>
      <a href="/water/private-wells" class="clear-navlink">Private wells</a>
      <a href="/sources" class="clear-navlink">Sources</a>
      <a href="${PHONE_HREF}" class="clear-navlink">${PHONE}</a>
      <span>Data: EPA SDWIS, CT Department of Public Health, utility water quality reports, USGS</span>
    </div>
  </footer>

</body>
</html>
`;

function breadcrumbs(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })),
  };
}
const crumbsHtml = (items) => `<nav class="wp-crumbs clear-caps" aria-label="Breadcrumb">${items.map(([n, u], i) => i < items.length - 1 ? `<a href="${u.replace(SITE, '') || '/'}">${esc(n)}</a><span aria-hidden="true">/</span>` : `<span aria-current="page">${esc(n)}</span>`).join('')}</nav>`;

// ---------- page sections ----------
function contaminantTable(u, townName) {
  const rows = u.contaminants.map((c) => ({ c, s: statusOf(c), ref: D.contaminants[c.key] || {} }));
  const nd = rows.filter((x) => x.s.k === 'nd');
  const shown = rows.filter((x) => x.s.k !== 'nd').sort((a, b) => b.s.rank - a.s.rank || (b.c.pct_of_limit || 0) - (a.c.pct_of_limit || 0));
  const tr = shown.map(({ c, s, ref }) => {
    const result = c.level ? `${fmt(c.level)} ${esc(c.units)}` : 'ND';
    const label = c.level ? esc(c.level_label) : 'Average below detection';
    const hi = c.highest_result != null && c.highest_result !== c.level ? `<small>Highest ${fmt(c.highest_result)} ${esc(c.units)}</small>` : '';
    const range = c.range ? `<small>Range ${esc(c.range)}</small>` : '';
    const lim = c.limit != null ? `${fmt(c.limit)} ${esc(c.units)}<small>${esc(c.limit_label)}</small>` : '—';
    const ct = c.ct_action_level != null ? `${fmt(c.ct_action_level)} ${esc(c.units)}` : '—';
    return `<tr>
          <th scope="row">${esc(ref.name || c.name)}<small>${esc(ref.group || c.group || '')}</small></th>
          <td>${result}<small>${label}, ${esc(c.year)}</small>${hi}${range}</td>
          <td>${lim}</td>
          <td>${ct}</td>
          <td><span class="wp-status wp-status-${s.k}">${esc(s.label)}</span></td>
        </tr>`;
  }).join('\n        ');
  const ndLine = nd.length ? `<p class="wp-nd"><strong>Not detected:</strong> ${nd.map((x) => esc(x.ref.name || x.c.name)).join(', ')}.</p>` : '';
  return `<div class="wp-tablewrap" role="region" aria-label="${esc(u.name)} test results" tabindex="0">
      <table class="wp-table">
        <caption>What ${esc(u.name)} found in its water${townName ? ` (serves ${esc(townName)})` : ''}</caption>
        <thead><tr><th scope="col">Contaminant</th><th scope="col">Result</th><th scope="col">Federal limit</th><th scope="col">CT action level</th><th scope="col">How it compares</th></tr></thead>
        <tbody>
        ${tr}
        </tbody>
      </table>
    </div>
    ${ndLine}`;
}

function utilitySection(u, town) {
  const facts = [
    ['Where the water comes from', u.water_source],
    ['Disinfectant', u.disinfectant],
    ['Hardness', u.hardness_gpg != null ? `${fmt(u.hardness_gpg)} grains per gallon${u.hardness_range ? ` (range ${u.hardness_range})` : ''}${u.hardness_label ? `, ${u.hardness_label.toLowerCase()}` : ''}` : null],
    ['Fluoride added', u.fluoridated === true ? 'Yes' : u.fluoridated === false ? 'No' : null],
    ['People served (whole system)', u.population ? fmt(u.population) : null],
    ['EPA system ID', u.pwsid],
  ].filter(([, v]) => v);
  return `
    <section class="wp-util" id="${esc(u.id)}">
      <div class="wp-util-head">
        <h2 class="clear-display">${esc(u.name)}</h2>
        <span class="wp-badge clear-caps${isStateData(u) ? ' wp-badge-old' : ''}">${isStateData(u) ? 'State data ' + esc(u.data_years.split(' ')[0]) : '2025 report'}</span>
      </div>
      <dl class="wp-facts">
        ${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n        ')}
      </dl>
      ${u.notes && u.notes.length ? `<ul class="wp-notes">${u.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      ${contaminantTable(u, town)}
      <p class="wp-source">Source: <a href="${esc(u.source_url)}" target="_blank" rel="noopener">${esc(u.source_type)}</a>. Data years: ${esc(u.data_years)}.</p>
    </section>`;
}

function wellsSection(profile, town) {
  const W = D.private_wells;
  return `
    <section class="wp-panel wp-panel-dark">
      <div class="clear-caps wp-eyebrow">${profile === 'N' ? 'Most homes here are on private wells' : 'Many homes here are on private wells'}</div>
      <h2 class="clear-display">Nobody tests your well but you.</h2>
      <p>${esc(W.headline)} ${esc(W.advice)}</p>
      <div class="wp-stats">
        ${W.findings.map((f) => `<div class="wp-stat"><strong>${esc(f.value)}</strong><span>${esc(f.what)}</span><small>${esc(f.detail)} <a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.source)}</a></small></div>`).join('\n        ')}
      </div>
      <a class="wp-cta clear-caps" href="/book#town=${encodeURIComponent(town)}">Test my well for free</a>
    </section>`;
}

function treatmentSection(utils) {
  // Data-driven: what the dataset says reduces each contaminant that is at or near a limit.
  const flagged = new Map();
  for (const u of utils) for (const c of u.contaminants) {
    const s = statusOf(c); const ref = D.contaminants[c.key];
    if (s.rank >= 2 && ref && ref.reduced_by && !flagged.has(c.key)) flagged.set(c.key, { name: ref.name || c.name, by: ref.reduced_by, label: s.label });
  }
  if (!flagged.size) return '';
  return `
    <section class="wp-sec">
      <h2 class="clear-display">What would treat it</h2>
      <p>These results are at or near a limit in at least one sample. What reduces each one:</p>
      <ul class="wp-treat">
        ${[...flagged.values()].map((f) => `<li><strong>${esc(f.name)}</strong> <span class="wp-muted">(${esc(f.label.toLowerCase())})</span>: ${esc(f.by)}</li>`).join('\n        ')}
      </ul>
      <p class="wp-muted">A utility report describes the system, not your kitchen tap. The free in-home test shows what is actually coming out of yours before you pick anything.</p>
    </section>`;
}

const LEAD_NOTE = `
    <aside class="wp-callout">
      <p><b>Your utility’s report covers its system, not your pipes.</b> Lead and copper mostly come from plumbing inside homes, and some homes test far higher than the system average. The only way to know what comes out of your tap is to test it.</p>
    </aside>`;

// ---------- town page ----------
function townPage(row) {
  const t = row.town;
  const ids = D.town_to_utilities[t] || [];
  const utils = ids.map((id) => UTIL[id]);
  const indexable = utils.length > 0;
  const url = `${SITE}/water/${slug(t)}`;
  const county = COUNTY(row.county);

  let lede;
  if (utils.length) {
    lede = `${t} is served by ${utils.map((u) => u.name).join(' and ')}. Below is what ${utils.length > 1 ? 'those utilities' : 'that utility'} found in testing, set against federal limits and Connecticut's action levels.`;
  } else if (row.profile === 'M') {
    lede = `EPA lists ${row.systems} public water system${row.systems === 1 ? '' : 's'} serving ${t}${row.largest ? `; the largest is ${row.largest}` : ''}. We haven't added that system's test results to this page yet. Your utility's annual water quality report has them, and the free in-home test checks your own tap.`;
  } else if (row.profile === 'S') {
    lede = `${t} has only small public water systems${row.largest ? ` (the largest is ${row.largest})` : ''}, so many homes here are on private wells.`;
  } else {
    lede = `EPA lists no community water system serving ${t}, so most homes here are on private wells. No utility tests a private well. The owner does.`;
  }

  let desc;
  if (utils.length) {
    const names = utils.flatMap((u) => u.contaminants.filter((c) => statusOf(c).rank >= 1).sort((x, y) => statusOf(y).rank - statusOf(x).rank).map((c) => (D.contaminants[c.key] || c).name));
    const uniq = [...new Set(names)];
    for (let n = Math.min(3, uniq.length); n >= 0; n--) {
      desc = n
        ? `${t}, CT tap water report: ${uniq.slice(0, n).join(', ')} and more, measured against federal limits. Book a free in-home water test.`
        : `${t}, CT tap water report: what the local utility's testing found, measured against federal limits. Book a free in-home water test.`;
      if (desc.length <= 160) break;
    }
  } else {
    desc = row.profile === 'M'
      ? `${t}, CT is served by ${row.largest || 'a public water system'}. What that means for your tap, and a free in-home water test from Sunday Water Co.`
      : `Most homes in ${t}, CT are on private wells. What Connecticut well tests find (arsenic, uranium, radon) and a free in-home well water test.`;
  }

  const crumbs = [['Home', `${SITE}/`], ['Town water reports', `${SITE}/water`], [`${t}, CT`, url]];
  if (desc.length > 160) fail(`${t}: description is ${desc.length} chars`);
  const jsonld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': url, url, name: title(t), description: desc, inLanguage: 'en-US', isPartOf: { '@id': `${SITE}/#website` },
        about: { '@type': 'City', name: `${t}, Connecticut`, containedInPlace: { '@type': 'AdministrativeArea', name: `${county}, Connecticut` } },
        dateModified: D.generated },
      breadcrumbs(crumbs),
    ],
  };

  const facts = [
    ['County', county],
    ['Water on record', PROFILE_LABEL[row.profile]],
    ['Public systems listed', String(row.systems)],
    ['Largest system', row.largest || 'None listed'],
  ];

  const near = nearest(row);
  const body = `
  <main class="wp">
    <div class="wp-inner">
      ${crumbsHtml(crumbs)}
      <div class="clear-caps wp-eyebrow">Town water report · ${esc(county)}</div>
      <h1 class="clear-display">${esc(t)}, CT tap water</h1>
      <p class="wp-lede">${esc(lede)}</p>
      <dl class="wp-facts wp-facts-top">
        ${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n        ')}
      </dl>
      <div class="wp-actions">
        <a class="wp-cta clear-caps" href="/book#town=${encodeURIComponent(t)}">Test my tap in ${esc(t)}</a>
        <a class="wp-cta wp-cta-alt clear-caps" href="/start#town=${encodeURIComponent(t)}">Find my system</a>
      </div>
    </div>

    <div class="wp-inner">
      ${utils.map((u) => utilitySection(u, t)).join('\n')}
      ${utils.length ? LEAD_NOTE : ''}
      ${utils.length ? treatmentSection(utils) : ''}
      ${row.profile !== 'M' ? wellsSection(row.profile, t) : ''}

      <section class="wp-sec">
        <h2 class="clear-display">Nearby towns</h2>
        <ul class="wp-towns">${near.map((r) => `<li><a href="/water/${slug(r.town)}">${esc(r.town)}</a></li>`).join('')}</ul>
        <p><a href="/water">All 169 Connecticut towns</a></p>
      </section>

      <section class="wp-sec wp-method">
        <h2 class="clear-display">How this page is built</h2>
        <ul>${D.method.map((m) => `<li>${esc(m)}</li>`).join('')}<li>Town water profiles: EPA Safe Drinking Water Information System and CT Department of Public Health. EPA lists which towns a system serves, not how much of each town.</li></ul>
        <p class="wp-muted">Data compiled ${esc(D.generated)}. <a href="/sources">All sources</a>.</p>
      </section>
    </div>
  </main>
`;
  return { html: head({ title: title(t), desc, url, robots: indexable ? null : 'noindex, follow', jsonld }) + HEADER + body + FOOTER, indexable, url };
}

// ---------- hub ----------
function hubPage() {
  const url = `${SITE}/water`;
  const byCounty = {};
  for (const r of mapRows) (byCounty[COUNTY(r.county)] ||= []).push(r);
  const counties = Object.keys(byCounty).sort();
  const withData = mapRows.filter((r) => (D.town_to_utilities[r.town] || []).length).length;
  const t = 'Connecticut Water Quality by Town: All 169 Towns | Sunday';
  const desc = 'Look up your Connecticut town: which public water system serves it, what its latest tests found against federal limits, and where homes rely on private wells.';
  const crumbs = [['Home', `${SITE}/`], ['Town water reports', url]];
  const jsonld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', '@id': url, url, name: t, description: desc, inLanguage: 'en-US', isPartOf: { '@id': `${SITE}/#website` } },
    breadcrumbs(crumbs)] };
  const body = `
  <main class="wp">
    <div class="wp-inner">
      ${crumbsHtml(crumbs)}
      <div class="clear-caps wp-eyebrow">Town water reports</div>
      <h1 class="clear-display">Connecticut tap water, town by town</h1>
      <p class="wp-lede">169 towns, 169 different stories. Pick yours to see which public water system serves it and what that system's testing found, or what private wells in Connecticut tend to show. ${withData} towns have utility test results so far.</p>
      <p class="wp-legend"><span class="wp-key wp-key-M"></span>Public water system <span class="wp-key wp-key-S"></span>Small systems only <span class="wp-key wp-key-N"></span>Likely private wells · <a href="/water/private-wells">About private wells</a></p>
      ${counties.map((c) => `
      <section class="wp-county">
        <h2 class="clear-display">${esc(c)}</h2>
        <ul class="wp-towns">${byCounty[c].sort((a, b) => a.town.localeCompare(b.town)).map((r) => `<li><a href="/water/${slug(r.town)}"><span class="wp-key wp-key-${r.profile}" aria-hidden="true"></span>${esc(r.town)}</a></li>`).join('')}</ul>
      </section>`).join('')}
    </div>
  </main>
`;
  return head({ title: t, desc, url, jsonld }) + HEADER + body + FOOTER;
}

// ---------- private wells ----------
function wellsPage() {
  const url = `${SITE}/water/private-wells`;
  const W = D.private_wells;
  const towns = mapRows.filter((r) => r.profile !== 'M').sort((a, b) => a.town.localeCompare(b.town));
  const t = 'Private Well Water Testing in Connecticut | Sunday Water Co.';
  const desc = 'About 23% of Connecticut residents drink from private wells no utility tests. What USGS and CT DPH found (arsenic, uranium, radon) and a free in-home well test.';
  const crumbs = [['Home', `${SITE}/`], ['Town water reports', `${SITE}/water`], ['Private wells', url]];
  const jsonld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': url, url, name: t, description: desc, inLanguage: 'en-US', isPartOf: { '@id': `${SITE}/#website` }, dateModified: D.generated },
    breadcrumbs(crumbs)] };
  const body = `
  <main class="wp">
    <div class="wp-inner">
      ${crumbsHtml(crumbs)}
      <div class="clear-caps wp-eyebrow">Private wells</div>
      <h1 class="clear-display">Private well water in Connecticut</h1>
      <p class="wp-lede">${esc(W.headline)} ${esc(W.advice)}</p>
      <div class="wp-actions"><a class="wp-cta clear-caps" href="/book">Test my well for free</a></div>
      <section class="wp-sec">
        <h2 class="clear-display">What well tests in Connecticut find</h2>
        <div class="wp-stats wp-stats-light">
          ${W.findings.map((f) => `<div class="wp-stat"><strong>${esc(f.value)}</strong><span>${esc(f.what)}</span><small>${esc(f.detail)} <a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.source)}</a></small></div>`).join('\n          ')}
        </div>
        <p class="wp-muted">CT DPH advice: <a href="${esc(W.advice_source)}" target="_blank" rel="noopener">source</a>.</p>
      </section>
      <section class="wp-sec">
        <h2 class="clear-display">Towns where many homes are on wells</h2>
        <p>EPA lists no community water system, or only small ones, in these ${towns.length} towns.</p>
        <ul class="wp-towns">${towns.map((r) => `<li><a href="/water/${slug(r.town)}"><span class="wp-key wp-key-${r.profile}" aria-hidden="true"></span>${esc(r.town)}</a></li>`).join('')}</ul>
      </section>
    </div>
  </main>
`;
  return head({ title: t, desc, url, jsonld }) + HEADER + body + FOOTER;
}

// ---------- write ----------
const outDir = path.join(ROOT, 'water');
mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir)) if (f.endsWith('.html')) unlinkSync(path.join(outDir, f));

const slugs = new Set();
const sitemap = [
  { loc: `${SITE}/`, priority: '1.0' },
  { loc: `${SITE}/book`, priority: '0.9' },
  { loc: `${SITE}/water`, priority: '0.8', lastmod: D.generated },
  { loc: `${SITE}/water/private-wells`, priority: '0.7', lastmod: D.generated },
  { loc: `${SITE}/about`, priority: '0.5' },
  { loc: `${SITE}/sources`, priority: '0.3' },
];
let indexed = 0;
for (const row of mapRows) {
  const s = slug(row.town);
  if (slugs.has(s)) fail(`duplicate slug ${s}`);
  slugs.add(s);
  const p = townPage(row);
  writeFileSync(path.join(outDir, `${s}.html`), p.html);
  if (p.indexable) { indexed++; sitemap.push({ loc: p.url, priority: '0.7', lastmod: D.generated }); }
}
writeFileSync(path.join(outDir, 'index.html'), hubPage());
writeFileSync(path.join(outDir, 'private-wells.html'), wellsPage());

writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.map((u) => `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`);

console.log(`build-seo: ${mapRows.length} town pages (${indexed} indexable, ${mapRows.length - indexed} noindex), hub, private-wells, sitemap.xml with ${sitemap.length} URLs`);
