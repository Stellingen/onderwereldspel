/* kern/router.js (M1-02, ontwerp 02 §3.5, advies 02-techniek/04 §3.2).
 *
 * Echte paden: /game, /game/straat/klussen, /game/casino/roulette, … De server geeft voor elk /game/* dezelfde HTML.
 * Links zijn <a href="/game/…" data-nav>; kern/actie.js vangt de klik en roept OW.ga. Terug en vooruit via popstate.
 *
 *   OW.pagina(id, { pad, titel, bouw(root, p), reserve })
 *        pad: string of lijst. reserve: deze pagina neemt /game als geen andere pagina dat doet (de proefpagina).
 *        bouw krijgt p = { vak, tekst, lijst, actie, toets, ui, el(sel), pad }: alles wat via p is aangemeld, verdwijnt bij
 *        het verlaten van de pagina.
 *   OW.ga(pad, {vervang})   naar een pad; een onbekend pad wordt /game met een melding
 *   OW.router.open(pad)     de pagina van dit pad tekenen zonder de geschiedenis te raken (start.js)
 *   OW.router.huidig        {id, pad}
 *
 * Scrollpositie per pad in sessionStorage. Een oud #-adres (/game#klussen) wordt bij het opstarten /game/klussen.
 * Is er een minigame bezig (MG.bezig), dan gaat de router niet weg.
 *
 * Bundels per scherm (kern/laad.js): hoort er bij een pad een bundel die er nog niet is, dan laadt OW.ga (en terug of
 * vooruit) eerst die bundel en opent dan pas de pagina; de oude pagina blijft tot dan staan (html.laadt zet een
 * bezig-cursor). router.open zelf wacht niet; kern/start.js wacht bij het opstarten met OW.laad.voor.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const paginas = new Map();         // id → def
  const router = OW.router = { huidig: null };
  let opruimers = [];
  let ui = {};

  OW.pagina = function (id, def) {
    const pad = Array.isArray(def.pad) ? def.pad : def.pad ? [def.pad] : [];
    paginas.set(id, Object.assign({ id, paden: pad }, def));
  };

  const schoon = pad => {
    let p = String(pad || '/game').split('#')[0].split('?')[0];
    if (p.length > 5 && p.endsWith('/')) p = p.slice(0, -1);
    return p;
  };

  function zoek(pad) {
    let reserve = null;
    for (const p of paginas.values()) {
      if (p.paden.includes(pad)) return p;
      if (p.reserve && !reserve) reserve = p;
    }
    if (pad === '/game' && reserve) return reserve;
    return null;
  }

  function scrollSleutel(pad) { return 'ow_scroll:' + pad; }
  function bewaarScroll() {
    if (!router.huidig) return;
    try { w.sessionStorage.setItem(scrollSleutel(router.huidig.pad), String(Math.round(w.scrollY))); } catch (e) { /* uit */ }
  }
  function herstelScroll(pad) {
    let y = 0;
    try { y = +w.sessionStorage.getItem(scrollSleutel(pad)) || 0; } catch (e) { y = 0; }
    w.scrollTo(0, y);
  }

  function verlaat() {
    for (const f of opruimers) { try { f(); } catch (e) { OW.fout(e, 'pagina verlaten'); } }
    opruimers = [];
    ui = {};
  }

  router.open = function (pad, opties) {
    pad = schoon(pad);
    let def = zoek(pad);
    let onbekend = false;
    if (!def) { onbekend = true; pad = '/game'; def = zoek(pad); }
    const root = document.getElementById('pagina');
    verlaat();
    router.huidig = { id: def ? def.id : null, pad };
    if (!root) return router.huidig;
    root.replaceChildren();
    if (!def) return router.huidig;
    document.title = (def.titel ? def.titel + ' · ' : '') + 'Onderwereld';
    const meld = f => { opruimers.push(f); return f; };
    const p = {
      pad, ui,
      vak: (doel, s, t) => meld(OW.vak(doel, s, t, { wortel: root })),
      tekst: (doel, f) => meld(OW.tekst(doel, f, { wortel: root })),
      lijst: (doel, items, idVan, s, t) => meld(OW.lijst(doel, items, idVan, s, t, { wortel: root })),
      actie: (naam, fn) => meld(OW.actie(naam, fn)),
      toets: fn => meld(OW.toets(fn)),
      el: sel => root.querySelector(sel)
    };
    try { def.bouw(root, p); } catch (e) { OW.fout(e, 'pagina ' + def.id); }
    OW.nuTekenen();
    if (onbekend && !(opties && opties.stil)) OW.melding('Deze pagina bestaat niet (meer). Je bent terug op Start.', 'info');
    if (w.S && w.S.ui && w.S.ui.laatste !== pad) { w.S.ui.laatste = pad; OW.na(); }
    return router.huidig;
  };

  let gewenst = null;                 // het pad waar de speler het laatst naartoe wilde (terwijl een bundel laadt)
  function eerstBundel(pad, verder) {
    const wacht = OW.laad && OW.laad.voor ? OW.laad.voor(pad) : null;
    if (!wacht) return false;
    gewenst = pad;
    document.documentElement.classList.add('laadt');
    wacht.then(() => {
      if (gewenst !== pad) return;
      gewenst = null;
      document.documentElement.classList.remove('laadt');
      verder();
    });
    return true;
  }

  OW.ga = function (pad, opties) {
    if (w.MG && w.MG.bezig) { OW.melding('Maak eerst je spel af.', 'info'); return false; }
    pad = schoon(pad);
    if (eerstBundel(pad, () => OW.ga(pad, opties))) return true;
    gewenst = null;
    bewaarScroll();
    const uit = router.open(pad, opties);
    const url = uit.pad;
    if (opties && opties.vervang) history.replaceState({ pad: url }, '', url);
    else if (location.pathname !== url) history.pushState({ pad: url }, '', url);
    herstelScroll(url);
    const root = document.getElementById('pagina');
    if (root) root.focus({ preventScroll: true });
    return true;
  };

  w.addEventListener('popstate', () => {
    if (w.MG && w.MG.bezig) { history.pushState({ pad: router.huidig && router.huidig.pad }, '', router.huidig ? router.huidig.pad : '/game'); return; }
    const pad = schoon(location.pathname);
    if (eerstBundel(pad, () => { if (schoon(location.pathname) === pad) { bewaarScroll(); router.open(pad); herstelScroll(router.huidig.pad); } })) return;
    gewenst = null;
    bewaarScroll();
    router.open(location.pathname);
    herstelScroll(router.huidig.pad);
  });

  // oud adres met # (het oude klikspel): /game#klussen → /game/klussen
  router.vanHash = function () {
    const h = location.hash.replace(/^#\/?/, '');
    if (location.pathname === '/game' && /^[a-z0-9_\-/]+$/i.test(h)) return '/game/' + h;
    return null;
  };
  router.paginas = paginas;
})(globalThis);
