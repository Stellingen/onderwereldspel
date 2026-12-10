/* Gedrag van de site (BOUWPLAN M5-02, ontwerp 08 §2.3 en §7). Alles werkt ook zonder dit script: dan blijft de kop
   staan, laadt site.css via <noscript> en ziet iedereen de uitgelogde knoppen. Dit script:
   1. zet site.css aan (die laadt als media="print", zodat hij het eerste beeld niet ophoudt; geen inline onload, CSP);
   2. ingelogd (cookie ow_in=1, zonder inhoud): de knoppen worden "Verder spelen" en je naam, uit GET /api/ik;
   3. telefoon en tablet: de kop schuift weg als je omlaag scrolt en komt terug als je omhoog scrolt (alleen transform).
   Geen document.title of metatags: die staan vast in de HTML van de server. Geen unload (bfcache blijft heel). */
(function () {
  'use strict';
  var d = document;

  d.querySelectorAll('link[data-site-css]').forEach(function (l) { l.media = 'all'; });

  // ---- ingelogd of niet
  function ingelogd() { return /(?:^|;\s*)ow_in=1(?:;|$)/.test(d.cookie); }
  function toon(in_) {
    d.querySelectorAll('[data-uit]').forEach(function (e) { e.hidden = in_; });
    d.querySelectorAll('[data-in]').forEach(function (e) { e.hidden = !in_; });
  }
  function kopBijwerken() {
    if (!ingelogd()) { toon(false); return; }
    fetch('/api/ik', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (ik) {
        if (!ik || !ik.naam) { toon(false); return; }
        d.querySelectorAll('[data-naam]').forEach(function (e) { e.textContent = ik.naam; });
        toon(true);
      })
      .catch(function () { toon(false); });
  }
  kopBijwerken();
  addEventListener('pageshow', function (e) { if (e.persisted) kopBijwerken(); });

  // ---- kop weg bij omlaag scrollen (onder 1024 px)
  var kop = d.querySelector('[data-kop]');
  var smal = matchMedia('(width < 1024px)');
  var vorige = scrollY, wacht = false;
  function kijk() {
    wacht = false;
    var y = scrollY;
    var weg = smal.matches && y > vorige && y > 120 && !kop.contains(d.activeElement);
    if (y < vorige - 4 || y <= 120 || !smal.matches) weg = false;
    if (Math.abs(y - vorige) > 4 || !weg) kop.classList.toggle('is-weg', weg);
    vorige = y;
  }
  if (kop) {
    addEventListener('scroll', function () { if (!wacht) { wacht = true; requestAnimationFrame(kijk); } }, { passive: true });
    kop.addEventListener('focusin', function () { kop.classList.remove('is-weg'); });
  }
})();
