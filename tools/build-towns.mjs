// Builds towns/<town>.html from clear-water-report/data (one page per town in TOWNS). Re-run after data changes.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const w = {}; new Function('window', readFileSync('clear-water-report/data/ct-water-quality.js', 'utf8'))(w); const D = w.CLEAR_WQ;
const cfg = {}; new Function('window', readFileSync('site-config.js', 'utf8'))(cfg); const S = cfg.SUNDAY;
const money = n => '$' + n.toLocaleString('en-US');
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TOWNS = ['Cromwell', 'Berlin', 'Newington', 'Wethersfield'];
mkdirSync('towns', { recursive: true });
for (const town of TOWNS) {
  const slug = town.toLowerCase();
  const info = D.towns[town] || {};
  const utils = (D.town_to_utilities[town] || []).map(id => D.utilities.find(u => u.id === id)).filter(Boolean);
  const u = utils[0];
  const readings = (u && u.contaminants || []).filter(c => c.limit || c.level_type === 'nd');
  const over = readings.filter(c => c.limit && c.pct_of_limit >= 100);
  const srcN = 13 + TOWNS.indexOf(town); // sources.html#source-13..16
  const facts = u ? [
    ['Water supplier', u.name],
    ['Water source', u.water_source || '—'],
    u.disinfectant ? ['Disinfectant', u.disinfectant] : null,
    ['Data years', u.data_years || '—'],
    ['County', info.county || (u.counties || [])[0] || '—']
  ].filter(Boolean) : [['County', info.county || '—']];
  const readingHtml = readings.length ? readings.map(c => {
    const isOver = c.limit && c.pct_of_limit >= 100;
    const val = c.level_type === 'nd' ? 'Not detected' : `${c.level} ${c.units || ''}`.trim();
    const lim = c.limit ? `${c.limit_label || 'Limit'}: ${c.limit} ${c.units || ''}` : (c.limit_label || '');
    return `<div class="reading${isOver ? ' is-over' : ''}"><span>${esc(c.name)}<small>${esc(c.level_label || '')}${c.year ? ' · ' + esc(c.year) : ''}</small></span><b>${esc(val)}</b>${lim ? `<small>${esc(lim)}${c.pct_of_limit != null && c.limit ? ' · ' + Math.round(c.pct_of_limit) + '% of limit' : ''}</small>` : ''}</div>`;
  }).join('\n            ') : `<div class="reading"><span>No published test figures loaded for this supplier yet.</span><b>—</b><small>We’ll quote the supplier’s own report once it is on file. The free in-home test measures your tap either way.</small></div>`;
  const headline = over.length
    ? `${over[0].name} was over the federal limit in ${town}’s latest sample.`
    : (u && u.id === 'mdc') ? `${town} is on MDC water. The plant’s report is not your tap.`
    : u ? `${town} is on ${u.name.replace(/ Department$/, '')} water.` : `${town} water, in plain English.`;
  const lead = over.length
    ? `${esc(u.name)} reported ${esc(over[0].name)} at ${over[0].level} ${over[0].units} (${esc(over[0].level_label || 'highest result')}, ${esc(over[0].year)}), against a federal limit of ${over[0].limit} ${over[0].units}. Compliance is judged on averages, so the utility is not in violation. A reverse osmosis system at the kitchen sink is the stage that takes PFAS out at the glass, and it comes with both of our packages.`
    : (u && u.id === 'mdc') ? `The Metropolitan District serves ${town} from the Barkhamsted and Nepaug reservoirs and reports meeting every state and federal standard, with no PFAS detected in 2023–2024 testing. What the report does not cover is your pipes, chlorine taste at the faucet, and hardness, which is what we test for in about ten minutes at your sink.`
    : u ? `${esc(u.water_source || '')} ${(u.notes || [])[0] ? esc(u.notes[0]) : ''} The free in-home test measures hardness, iron, chlorine and more at your tap in about ten minutes.`
    : `The free in-home test measures hardness, iron, chlorine and more at your tap in about ten minutes.`;
  const notes = (u && u.notes || []).map(n => `<p class="town-note">${esc(n)}</p>`).join('\n          ');
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(town)} water filtration — ${esc(money(S.prices.one))} or ${esc(money(S.prices.whole))} installed — Sunday Water Co.</title>
  <meta name="description" content="What’s on record for ${esc(town)}, Connecticut tap water, and the two Sunday Water Co. packages: one tank plus drinking water for ${esc(money(S.prices.one))}, or the whole home for ${esc(money(S.prices.whole))}, installed by a licensed CT plumber. Free ten-minute in-home test.">
  <meta name="theme-color" content="#0E2E2C">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Playball&display=swap" rel="stylesheet">
  <link rel="icon" href="../assets/favicon.png?v=4" type="image/png">
  <link rel="stylesheet" href="../styles.css?v=98">
  <script src="../site-config.js?v=1"></script>
  <script src="../leads.js?v=1" defer></script>
</head>
<body data-page="town-${slug}">
  <div class="utility-bar clear-caps">
    <p>Community driven<span class="utility-extra"><span class="utility-dot" aria-hidden="true">·</span>Connecticut</span><span class="utility-extra"><span class="utility-dot" aria-hidden="true">·</span>Free in-home water test</span></p>
    <a href="${S.phoneHref}">${S.phone}</a>
  </div>
  <header style="background: #0E2E2C">
    <nav aria-label="Main" style="max-width: 1240px; margin: 0 auto; padding: 18px 20px; display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 56px">
      <a href="../index.html" class="sunday-mark" aria-label="Sunday Water Co."><img src="../assets/sunday-wordmark.png?v=2" alt="" width="141" height="64"></a>
      <div style="display: flex; align-items: center; gap: 10px">
        <div class="clear-navlinks clear-caps" style="display: flex; align-items: center; gap: 26px; font-size: 16px; margin-right: 10px">
          <a href="../index.html#map" class="clear-navlink" style="text-decoration: none; color: #fff; min-height: 44px; display: inline-flex; align-items: center">Water map</a>
          <a href="../index.html#pricing" class="clear-navlink" style="text-decoration: none; color: #fff; min-height: 44px; display: inline-flex; align-items: center">Pricing</a>
          <a href="../about.html" class="clear-navlink" style="text-decoration: none; color: #fff; min-height: 44px; display: inline-flex; align-items: center">About</a>
        </div>
        <a href="../book.html#town=${encodeURIComponent(town)}" class="clear-caps clear-btn btn-butter" style="text-decoration: none; padding: 0 22px; border-radius: var(--r-btn); min-height: 44px; display: inline-flex; align-items: center; font-size: 16px">Test my water</a>
      </div>
    </nav>
  </header>
  <main>
    <section class="town-hero">
      <div style="max-width: 1100px; margin: 0 auto">
        <div class="clear-caps eyebrow" style="font-size: 14px; color: #A9D4C4">${esc(town)}, Connecticut</div>
        <h1 class="clear-display">${esc(headline)}</h1>
        <p>${lead}</p>
      </div>
    </section>
    <section class="clear-sec" style="padding: 56px 20px 40px">
      <div class="town-grid" style="max-width: 1100px; margin: 0 auto">
        <div>
          <div class="clear-caps eyebrow" style="font-size: 14px; color: #3E8F74">On record</div>
          <h2 class="clear-display" style="font-size: clamp(32px, 4.4vw, 56px); margin: 10px 0 18px">What the <span class="clear-script" style="color: #3E8F74; font-size: 1.15em">published</span> numbers say.</h2>
          <div class="town-read">
            ${readingHtml}
          </div>
          ${notes}
          <p class="town-note">Source: ${u ? esc(u.source_type) : 'EPA SDWIS; CT DPH'}${u && u.source_url ? ` &middot; <a href="${esc(u.source_url)}" target="_blank" rel="noopener noreferrer">${esc(u.source_url.replace(/^https?:[/][/]/, ''))}</a>` : ''} &middot; <a href="../sources.html#source-${srcN}">full citation</a>. A utility report covers the water leaving the plant, not your tap.</p>
        </div>
        <div>
          <div class="clear-caps eyebrow" style="font-size: 14px; color: #3E8F74">At a glance</div>
          <h2 class="clear-display" style="font-size: clamp(32px, 4.4vw, 56px); margin: 10px 0 18px">${esc(town)} <span class="clear-script" style="color: #3E8F74; font-size: 1.15em">water.</span></h2>
          <div class="town-facts">
            ${facts.map(([k, v]) => `<div><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join('\n            ')}
          </div>
        </div>
      </div>
    </section>
    <section class="clear-sec" style="padding: 40px 20px 90px">
      <div style="max-width: 1100px; margin: 0 auto">
        <div style="text-align: center; max-width: 760px; margin: 0 auto 36px">
          <div class="clear-caps eyebrow" style="font-size: 14px; color: #3E8F74">Pricing</div>
          <h2 class="clear-display" style="font-size: clamp(38px, 5.6vw, 72px); margin: 12px 0 16px">Upfront, <span class="clear-script" style="color: #3E8F74; font-size: 1.15em">clear</span> pricing.</h2>
          <p style="font-size: 18px; line-height: 1.5; color: #3D564C; margin: 0">Two packages for ${esc(town)} homes, installed by a licensed Connecticut plumber. The free ten-minute test tells us which one your tap needs.</p>
        </div>
        <div class="systems-row systems-row-2">
          <div class="clear-sticker clear-card price-card" style="background: #F3EDDC; border-radius: 26px; padding: 22px 18px 28px; display: flex; flex-direction: column; gap: 14px">
            <div class="clear-display" style="font-size: 28px">One tank + drinking water</div>
            <p class="price-tag clear-display"><span data-site="price-one">${esc(money(S.prices.one))}</span><span class="price-tag-note">installed</span></p>
            <div style="font-size: 15px; color: #3D564C">A softener <strong>or</strong> a carbon filter at the main, plus a reverse osmosis drinking water system at the kitchen sink.</div>
            <a href="../book.html#town=${encodeURIComponent(town)}&plan=one" class="clear-caps clear-btn btn-paper" style="margin-top: auto; display: flex; justify-content: center; align-items: center; text-decoration: none; border-radius: var(--r-btn); padding: 14px; min-height: 52px; font-size: 16px">Book my free test</a>
          </div>
          <div class="clear-sticker clear-card clear-featured price-card" style="background: #0E2E2C; color: #F3EDDC; border-radius: 26px; padding: 22px 18px 28px; display: flex; flex-direction: column; gap: 14px">
            <span class="system-flag clear-caps">Most complete</span>
            <div class="clear-display" style="font-size: 28px">Whole home</div>
            <p class="price-tag clear-display"><span data-site="price-whole">${esc(money(S.prices.whole))}</span><span class="price-tag-note">installed</span></p>
            <div style="font-size: 15px; color: rgba(243,237,220,.85)">A softener <strong>and</strong> a carbon filter at the main, plus the reverse osmosis drinking water system.</div>
            <a href="../book.html#town=${encodeURIComponent(town)}&plan=whole" class="clear-caps clear-btn btn-butter" style="margin-top: auto; display: flex; justify-content: center; align-items: center; text-decoration: none; border-radius: var(--r-btn); padding: 14px; min-height: 52px; font-size: 16px">Book my free test</a>
          </div>
        </div>
        <div class="offer-terms">
          <div class="offer-terms-col"><p class="clear-caps offer-terms-label">Included with every system</p><ul class="offer-list"><li>The reverse osmosis drinking water system</li><li>A spare filter set</li><li>Fridge and ice maker hookup where the fridge is within reach</li></ul></div>
          <div class="offer-terms-col"><p class="clear-caps offer-terms-label">Our guarantee</p><p class="offer-guarantee clear-display">90 days.</p><p class="offer-text">Not happy, we take it out and refund you.</p></div>
          <div class="offer-terms-col"><p class="clear-caps offer-terms-label">Terms</p><p class="offer-text"><span data-site="deposit">${esc(money(S.deposit))}</span> deposit at signing, balance due on install. You can cancel any in-home agreement until midnight of the third business day.</p><p class="offer-deadline"><span class="clear-caps">Sign by <span data-site="deadline">${esc(S.deadline)}</span></span> to lock this price.</p></div>
        </div>
      </div>
    </section>
  </main>
  <footer class="clear-foot" style="position: relative; background: #0E2E2C; color: #F3EDDC; padding: 40px 28px 28px">
    <div style="max-width: 1200px; margin: 0 auto; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; font-size: 14px">
      <a href="../index.html" class="clear-navlink" style="text-decoration: none; color: #F3EDDC; min-height: 44px; display: inline-flex; align-items: center">Back to Sunday</a>
      <span style="color: rgba(243,237,220,.7); display: inline-flex; align-items: center; min-height: 44px; flex-wrap: wrap; gap: 6px 14px">© 2026 Sunday Water Co. · <a href="${S.phoneHref}" style="color: inherit; text-decoration: none">${S.phone}</a> · <a href="mailto:${S.email}" style="color: inherit; text-decoration: none">${S.email}</a> · CT <span data-site="hic">${S.hic}</span> · <span data-site="legal">${esc(S.legal)}</span></span>
    </div>
  </footer>
</body>
</html>
`;
  writeFileSync(`towns/${slug}.html`, html);
  console.log(`towns/${slug}.html  (${readings.length} readings${over.length ? ', ' + over.length + ' over limit' : ''})`);
}
