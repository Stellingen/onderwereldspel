/* Gedrag van de site (BOUWPLAN M5-02, ontwerp 08 §2.3 en §7). Alles werkt ook zonder dit script: dan blijft de kop
   staan, laadt site.css via <noscript> en ziet iedereen de uitgelogde knoppen. Dit script:
   1. zet site.css aan (die laadt als media="print", zodat hij het eerste beeld niet ophoudt; geen inline onload, CSP);
   2. ingelogd (cookie ow_in=1, zonder inhoud): de knoppen worden "Verder spelen" en je naam, uit GET /api/ik;
   3. telefoon en tablet: de kop schuift weg als je omlaag scrolt en komt terug als je omhoog scrolt (alleen transform);
   4. de lagen van het openingsbeeld schuiven langzamer dan de pagina (diepte), niet bij "minder beweging";
   5. beelden onder de vouw (img[data-src]) laden pas na het load-event, als ze in de buurt komen.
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
    d.documentElement.classList.toggle('is-in', !!in_);
  }
  function kopBijwerken() {
    if (!ingelogd()) { toon(false); return; }
    fetch('/api/ik', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (ik) {
        if (!ik || !ik.naam) { toon(false); return; }
        // de straatnaam (zoals in het spel); de gebruikersnaam is alleen om in te loggen (D105)
        d.querySelectorAll('[data-naam]').forEach(function (e) { e.textContent = ik.straatnaam || ik.naam; e.title = ik.straatnaam || ik.naam; });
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
  // ---- het openingsbeeld: de lagen bewegen licht bij scrollen (diepte), alleen transform, uit bij minder beweging
  var lagen = d.querySelectorAll('.banner__beeld .laag');
  var rustig = matchMedia('(prefers-reduced-motion: reduce)');
  var snelheid = { 'laag--achter': 0.08, 'laag--midden': 0.16, 'laag--voor': 0.28, 'laag--1': 0.04, 'laag--2': 0.08, 'laag--3': 0.14, 'laag--4': 0.2, 'laag--5': 0, 'laag--6': 0.2 };
  var lwacht = false;
  function diepte() {
    lwacht = false;
    var y = Math.min(scrollY, 900);
    for (var i = 0; i < lagen.length; i++) {
      var f = snelheid[lagen[i].classList[1]] || 0;
      lagen[i].style.transform = rustig.matches ? '' : 'translateY(' + (y * f).toFixed(1) + 'px)';
    }
  }
  if (lagen.length) addEventListener('scroll', function () { if (!lwacht && scrollY < 1000) { lwacht = true; requestAnimationFrame(diepte); } }, { passive: true });

  if (kop) {
    addEventListener('scroll', function () { if (!wacht) { wacht = true; requestAnimationFrame(kijk); } }, { passive: true });
    kop.addEventListener('focusin', function () { kop.classList.remove('is-weg'); });
  }

  // ---- beelden onder de vouw (img[data-src], v-tab.js lui): pas na het load-event, zodra ze binnen 800 px komen
  function laadBeelden() {
    var lijst = d.querySelectorAll('img[data-src]');
    function zet(img) {
      if (img.getAttribute('data-srcset')) img.srcset = img.getAttribute('data-srcset');
      img.src = img.getAttribute('data-src');
      img.removeAttribute('data-src'); img.removeAttribute('data-srcset');
    }
    if (!('IntersectionObserver' in window)) { lijst.forEach(zet); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); zet(e.target); } });
    }, { rootMargin: '800px 0px' });
    lijst.forEach(function (img) { io.observe(img); });
  }
  if (d.readyState === 'complete') laadBeelden(); else addEventListener('load', laadBeelden);
})();

/* ---- M5-03: formulieren voor toegang en Mijn account. Alles werkt ook zonder dit blok (de server controleert en toont de
   fouten bij het veld); dit voegt toe: Toon en Verberg, de teller bij het wachtwoord, Caps Lock, de naamcontrole 400 ms na
   de laatste toets met voorstellen, Verzin er een, Kopieer, een fout verdwijnt zodra je het veld verandert, en de knop
   voorkomt dubbel versturen. Teksten komen uit data-attributen van de server, nooit uit dit script. */
(function () {
  'use strict';
  var d = document;
  if (!d.querySelector('[data-formulier]')) return;

  function zet(el, tekst) { if (el) { el.textContent = tekst; el.hidden = !tekst; } }
  function lengte(s) { return Array.from(s.normalize('NFKC')).length; }

  // Toon en Verberg
  d.querySelectorAll('[data-toon]').forEach(function (knop) {
    var veld = d.getElementById(knop.getAttribute('data-toon'));
    if (!veld) return;
    var toon = knop.textContent, verberg = veld.getAttribute('data-verberg') || toon;
    var stat = d.createElement('span'); stat.className = 'vh'; stat.setAttribute('role', 'status');
    knop.after(stat);
    knop.hidden = false;
    knop.setAttribute('aria-pressed', 'false');
    knop.addEventListener('click', function () {
      var zichtbaar = veld.type === 'password';
      veld.type = zichtbaar ? 'text' : 'password';
      knop.textContent = zichtbaar ? verberg : toon;
      knop.setAttribute('aria-pressed', String(zichtbaar));
      stat.textContent = (zichtbaar ? veld.getAttribute('data-zichtbaar') : veld.getAttribute('data-verborgen')) || '';
    });
  });

  // teller bij het nieuwe wachtwoord (alleen waar de server een tellerregel zette)
  d.querySelectorAll('input[data-teller]').forEach(function (veld) {
    var p = veld.closest('.veld').querySelector('[data-teller-tekst]');
    if (!p) return;
    var min = 10;
    function tel() {
      var n = lengte(veld.value);
      if (!n) { p.textContent = ''; p.removeAttribute('data-staat'); return; }
      if (n < min) { p.textContent = p.getAttribute('data-nog').replace('#', String(min - n)); p.removeAttribute('data-staat'); }
      else { p.textContent = p.getAttribute('data-genoeg'); p.setAttribute('data-staat', 'genoeg'); }
    }
    veld.addEventListener('input', tel);
  });

  // Caps Lock
  d.querySelectorAll('input[type="password"]').forEach(function (veld) {
    var w = veld.closest('.veld'), m = w && w.querySelector('[data-caps]');
    if (!m) return;
    function kijk(e) { if (e.getModifierState) m.hidden = !e.getModifierState('CapsLock'); }
    veld.addEventListener('keydown', kijk);
    veld.addEventListener('keyup', kijk);
    veld.addEventListener('blur', function () { m.hidden = true; });
  });

  // een fout verdwijnt zodra je het veld verandert
  d.querySelectorAll('.veld--fout .invoer').forEach(function (veld) {
    veld.addEventListener('input', function () {
      var w = veld.closest('.veld');
      veld.removeAttribute('aria-invalid');
      w.classList.remove('veld--fout');
      var f = w.querySelector('.veld__fout'); if (f) f.hidden = true;
    }, { once: true });
  });

  // naamcontrole en Verzin er een
  var naam = d.querySelector('input[data-naamcheck]');
  if (naam) {
    var w = naam.closest('.veld'), stat = w.querySelector('[data-naam-status]'), lijst = w.querySelector('.voorstel');
    var foutP = w.querySelector('.veld__fout'), foutT = foutP && foutP.querySelector('[data-fout-tekst]');
    var klok = 0, vraag = 0;
    function voorstellen(namen) {
      if (!lijst) { lijst = d.createElement('ul'); lijst.className = 'voorstel'; stat.after(lijst); }
      lijst.textContent = '';
      (namen || []).forEach(function (v) {
        var li = d.createElement('li'), b = d.createElement('button');
        b.type = 'button'; b.className = 'knop knop--klein'; b.textContent = v;
        b.addEventListener('click', function () { naam.value = v; controleer(); naam.focus(); });
        li.appendChild(b); lijst.appendChild(li);
      });
    }
    function toonFout(t) {
      if (!foutP) return;
      foutT.textContent = t || ''; foutP.hidden = !t;
      if (t) naam.setAttribute('aria-invalid', 'true'); else naam.removeAttribute('aria-invalid');
    }
    function controleer() {
      clearTimeout(klok);
      var v = naam.value.trim(), nr = ++vraag;
      if (v.length < 3) { stat.textContent = ''; stat.removeAttribute('data-staat'); voorstellen([]); toonFout(''); return; }
      fetch('/api/naam-vrij?naam=' + encodeURIComponent(v), { credentials: 'same-origin', headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
        .then(function (a) {
          if (nr !== vraag) return;
          if (a.vrij) { stat.textContent = stat.getAttribute('data-vrij'); stat.setAttribute('data-staat', 'vrij'); voorstellen([]); toonFout(''); return; }
          stat.textContent = ''; stat.removeAttribute('data-staat');
          toonFout(a.tekst); voorstellen(a.voorstel);
        })
        .catch(function () { if (nr === vraag) { stat.textContent = stat.getAttribute('data-stuk'); stat.removeAttribute('data-staat'); } });
    }
    w.querySelectorAll('[data-voorstel]').forEach(function (b) {
      b.addEventListener('click', function () { naam.value = b.getAttribute('data-voorstel'); controleer(); naam.focus(); });
    });
    naam.addEventListener('input', function () { clearTimeout(klok); stat.textContent = ''; stat.removeAttribute('data-staat'); klok = setTimeout(controleer, 400); });
    var verzin = w.querySelector('[data-verzin]');
    if (verzin) {
      verzin.hidden = false;
      verzin.addEventListener('click', function () {
        verzin.setAttribute('aria-busy', 'true');
        fetch('/api/naam-verzin', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
          .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
          .then(function (a) { naam.value = a.naam; controleer(); })
          .catch(function () {})
          .then(function () { verzin.removeAttribute('aria-busy'); });
      });
    }
  }

  // Kopieer (de herstelcode)
  d.querySelectorAll('[data-kopieer]').forEach(function (knop) {
    if (!navigator.clipboard) return;
    var stat = d.querySelector('[data-kopieer-status]'), oud = knop.textContent;
    knop.hidden = false;
    knop.addEventListener('click', function () {
      navigator.clipboard.writeText(knop.getAttribute('data-kopieer')).then(function () {
        knop.textContent = knop.getAttribute('data-gekopieerd');
        if (stat) stat.textContent = knop.getAttribute('data-gekopieerd');
        setTimeout(function () { knop.textContent = oud; }, 2000);
      }, function () {});
    });
  });

  // niet twee keer versturen; de knop zegt dat hij bezig is
  d.querySelectorAll('form[data-formulier]').forEach(function (f) {
    var bezig = false;
    f.addEventListener('submit', function (e) {
      if (bezig) { e.preventDefault(); return; }
      bezig = true;
      var k = e.submitter && e.submitter.hasAttribute('data-bezig') ? e.submitter : f.querySelector('[data-bezig]');
      if (k) k.setAttribute('aria-busy', 'true');
      setTimeout(function () { bezig = false; if (k) k.removeAttribute('aria-busy'); }, 8000);
    });
  });
  addEventListener('pageshow', function (e) {
    if (e.persisted) d.querySelectorAll('[aria-busy]').forEach(function (k) { k.removeAttribute('aria-busy'); });
  });
})();
