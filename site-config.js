/* Sunday Water Co. — the one place the business facts live.
   Every page loads this first. Change a value here and every page follows (phone, email, HIC, prices).
   For search engines and no-JS visitors the same values are also written into the HTML:
   run `node tools/sync-site.mjs` after editing this file to rewrite them. */
window.SUNDAY = {
  name: 'Sunday Water Co.',
  legal: 'Sunday Water Co. is a d/b/a of Liska Capital LLC.',
  hic: 'HIC.0707727',
  phone: '475-241-4486',
  phoneHref: 'tel:+14752414486',
  email: 'garrett@sundaywaterct.com',
  leadEmails: ['silas@sundaywaterct.com', 'nino@sundaywaterct.com', 'garrett@sundaywaterct.com'],
  deadline: 'December 24',
  prices: { one: 3495, whole: 4795 },
  deposit: 500,
  guaranteeDays: 90
};
(function () {
  if (typeof document === 'undefined') return; // also loaded by the node tools
  function apply() {
    var S = window.SUNDAY;
    var money = function (n) { return '$' + n.toLocaleString('en-US'); };
    var phoneRe = /\d{3}-\d{3}-\d{4}/g;
    Array.prototype.forEach.call(document.querySelectorAll('a[href^="tel:"]'), function (a) {
      a.setAttribute('href', S.phoneHref);
      if (phoneRe.test(a.textContent)) a.textContent = a.textContent.replace(phoneRe, S.phone);
      if (a.getAttribute('aria-label')) a.setAttribute('aria-label', a.getAttribute('aria-label').replace(phoneRe, S.phone));
    });
    Array.prototype.forEach.call(document.querySelectorAll('a[href^="mailto:"]'), function (a) {
      a.setAttribute('href', 'mailto:' + S.email); a.textContent = S.email;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-site]'), function (el) {
      var k = el.getAttribute('data-site');
      if (k === 'phone') el.textContent = S.phone;
      else if (k === 'email') el.textContent = S.email;
      else if (k === 'hic') el.textContent = S.hic;
      else if (k === 'legal') el.textContent = S.legal;
      else if (k === 'deadline') el.textContent = S.deadline;
      else if (k === 'price-one') el.textContent = money(S.prices.one);
      else if (k === 'price-whole') el.textContent = money(S.prices.whole);
      else if (k === 'deposit') el.textContent = money(S.deposit);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
})();
