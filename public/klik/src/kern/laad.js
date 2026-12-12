/* kern/laad.js (afwerkronde 2, koude start; FEITEN §11.1): bundels per scherm laden.
 *
 * De koude /game laadt alleen kern.js en klik.css (schil, Start, Klussen, Bajes, Wie ben jij, het casino). De rest komt
 * pas als een scherm hem nodig heeft. Welke bundel bij welk pad hoort, staat in public/klik/bundels.json ("paden", "na",
 * "rust"); de bundelaar zet die kaart als OW.bundelKaart vooraan in kern.js. De url's staan in OW.opstart.bundels.
 *
 *   OW.laad(naam)        → Promise<bool>: css en js van de bundel (en eerst wat hij in "na" noemt); één keer per bundel.
 *                          De css staat er voordat de belofte waar wordt, dus een pagina tekent nooit zonder haar stijl.
 *   OW.laad.voor(pad)    → Promise als er voor dat pad nog een bundel moet komen, anders null (de router wacht erop)
 *   OW.laad.bundelVoor(pad)  de naam van de bundel van een pad (het langste pad dat past) of null
 *   OW.laad.klaar(naam)  is hij er?
 *   OW.laad.opKlaar(naam)  → Promise die waar wordt zodra hij er is (laadt zelf niets)
 *   OW.laad.rust()       na het eerste beeld: de bundels met "rust" laden en die van de plekken alvast ophalen (alleen
 *                        downloaden, nog niet uitvoeren), in rustige tijd en niet bij Databesparing
 *   OW.laad.stats        {geladen: [...], vooruit: [...], ms: {naam: ms}, rustKlaar}
 *
 * Een link met data-nav onder de muis, met focus of ingedrukt laadt zijn bundel al voor de klik. Mislukt een bundel (404
 * na een uitrol), dan zegt de balk "nieuwe versie" (kern/start.js) en geeft de belofte onwaar.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const doc = w.document;
  const geladen = new Set(['kern', 'klik']);
  const bezig = new Map();               // naam → Promise
  const mislukt = new Set();
  const vooruitGedaan = new Set();
  const stats = { geladen: [], vooruit: [], ms: {} };

  const kaart = () => OW.bundelKaart || {};
  const urls = () => (OW.opstart && OW.opstart.bundels) || {};
  const urlVan = (naam, soort) => (soort === 'css' ? urls()[naam + '.css'] : urls()[naam]) || null;

  function bundelVoor(pad) {
    pad = String(pad || '');
    let beste = null, lengte = -1;
    const k = kaart();
    for (const naam in k) {
      for (const p of k[naam].paden || []) {
        if ((pad === p || pad.startsWith(p + '/')) && p.length > lengte) { beste = naam; lengte = p.length; }
      }
    }
    return beste;
  }

  function stijl(url) {
    return new Promise(klaar => {
      const er = doc.querySelector(`link[rel="stylesheet"][href="${url}"]`);
      if (er && er.sheet) return klaar(true);
      const l = er || doc.createElement('link');
      l.rel = 'stylesheet';
      l.href = url;
      l.addEventListener('load', () => klaar(true), { once: true });
      l.addEventListener('error', () => klaar(false), { once: true });
      if (!er) doc.head.append(l);
    });
  }
  function script(url) {
    return new Promise(klaar => {
      const s = doc.createElement('script');
      s.src = url;
      s.async = false;                   // volgorde van invoegen = volgorde van uitvoeren (eerst wat in "na" staat)
      s.addEventListener('load', () => klaar(true), { once: true });
      s.addEventListener('error', () => klaar(false), { once: true });
      doc.head.append(s);
    });
  }

  function laad(naam) {
    if (!naam || geladen.has(naam)) return Promise.resolve(true);
    if (bezig.has(naam)) return bezig.get(naam);
    const def = kaart()[naam] || {};
    const begin = w.performance.now();
    const eerst = (def.na || []).map(laad);             // voegt hun scripts nu al in, dus vóór dit script
    const css = urlVan(naam, 'css'), js = urlVan(naam, 'js');
    if (!css && !js) { mislukt.add(naam); return Promise.resolve(false); }
    const delen = [css ? stijl(css) : true, js ? script(js) : true];
    const p = Promise.all(eerst.concat(delen)).then(uit => {
      const ok = uit.every(Boolean);
      bezig.delete(naam);
      if (ok) {
        geladen.add(naam);
        for (const k of wachters.get(naam) || []) k(true);
        wachters.delete(naam);
        stats.geladen.push(naam);
        stats.ms[naam] = Math.round(w.performance.now() - begin);
        if (OW.na) OW.na(false);
      } else mislukt.add(naam);
      return ok;
    });
    bezig.set(naam, p);
    return p;
  }

  // alleen downloaden (in de cache), niet uitvoeren: uitvoeren gebeurt pas als het scherm opengaat
  function vooruit(naam) {
    if (geladen.has(naam) || bezig.has(naam) || vooruitGedaan.has(naam)) return;
    vooruitGedaan.add(naam);
    const def = kaart()[naam] || {};
    for (const n of def.na || []) vooruit(n);
    for (const [url, als] of [[urlVan(naam, 'js'), 'script'], [urlVan(naam, 'css'), 'style']]) {
      if (!url) continue;
      const l = doc.createElement('link');
      l.rel = 'prefetch';
      l.as = als;
      l.href = url;
      doc.head.append(l);
    }
    stats.vooruit.push(naam);
  }

  // wacht tot de bundel er is, zonder hem zelf te laden (wie hem nodig heeft of de rust laadt hem)
  const wachters = new Map();
  laad.opKlaar = function (naam) {
    if (geladen.has(naam)) return Promise.resolve(true);
    return new Promise(k => { if (!wachters.has(naam)) wachters.set(naam, []); wachters.get(naam).push(k); });
  };

  laad.voor = function (pad) {
    const naam = bundelVoor(pad);
    if (!naam || geladen.has(naam) || mislukt.has(naam)) return null;
    return laad(naam);
  };
  laad.bundelVoor = bundelVoor;
  laad.klaar = naam => geladen.has(naam);
  laad.vooruit = vooruit;
  laad.stats = stats;

  const rustig = fn => (w.requestIdleCallback ? w.requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 200));
  const zuinig = () => { const c = w.navigator && w.navigator.connection; return !!(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))); };
  let rustGedaan = false;
  laad.rust = function () {
    if (rustGedaan) return;
    rustGedaan = true;
    const k = kaart();
    const eerst = Object.keys(k).filter(n => k[n].rust);
    // alvast ophalen: de bundels met pagina's (een eigen js), niet de losse stijlen van één scherm
    const daarna = Object.keys(k).filter(n => !k[n].rust && (k[n].paden || []).length && urlVan(n, 'js'));
    let i = 0;
    const volgende = () => {
      if (i < eerst.length) { const n = eerst[i++]; laad(n).then(() => rustig(volgende)); return; }
      if (!zuinig()) for (const n of daarna) vooruit(n);
      stats.rustKlaar = true;
    };
    rustig(volgende);
  };

  // de bundel van een link alvast laden als de speler er naartoe gaat (muis, focus, indrukken)
  function bijLink(e) {
    const a = e.target && e.target.closest && e.target.closest('a[data-nav][href^="/game"]');
    if (!a) return;
    const naam = bundelVoor(a.getAttribute('href').split(/[?#]/)[0]);
    if (naam && !geladen.has(naam) && !mislukt.has(naam)) laad(naam);
  }
  if (doc) for (const s of ['pointerover', 'focusin', 'pointerdown']) doc.addEventListener(s, bijLink, { passive: true, capture: true });

  OW.laad = laad;
})(globalThis);
