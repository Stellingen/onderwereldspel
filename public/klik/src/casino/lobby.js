/* casino/lobby.js (M4-04, ontwerp 07 v2 §3.1, advies 07-casino/06 §3.1 tot §3.6): de ingang en de lobby van het casino.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Dit bestand staat in de bundel `klik` (het moet er vanaf het opstarten zijn); de rest van het casino zit in de bundel
 * `casino` (kern, bord, geluid, covers, casino-data) en per spel in `casino-<spel>`, die pas laden als je het casino opent.
 *
 *   - Onder de 18 (OW.opstart.ik.casino === false) verdwijnt de plek Casino uit zijbalk, tabbalk en onderdelen; de
 *     pagina's zeggen dan alleen dat het casino voor 18+ is. De server weigert elke casinoroute toch (403 leeftijd).
 *   - OW.casino.laad(spel)  laadt css en js van de bundel casino (en casino-<spel>) één keer; geeft een belofte.
 *     De url's komen uit OW.opstart.bundels: `casino`, `casino-<spel>` en voor de stijl `casino.css`.
 *   - Pagina /game/casino: de lobby. Pagina /game/casino/<spel>: het spel in de spelschil (casino/kern.js).
 *
 * Lobby (telefoon, 390 px): regel "Spelgeld · 18+ · …" met ⋯, strook Jouw spellen (lopende ronde, favorieten, laatst
 * gespeeld), drie pillen (rad, kaart, vandaag), tabs Alles · Slots · Snel · Tafels (plakt), tegels in twee kolommen met
 * eigen beeld, "96% terug" en de schommeling. Computer: vier tegels breed en rechts een kolom van 304 px.
 * Tik op een tegel: de module laadt al bij pointerdown, het spel staat er meteen zonder laadscherm. "i" opent Zo werkt
 * het. Lang drukken (500 ms) of de toets F op een tegel maakt hem favoriet (hooguit 6, bewaard op de server).
 * Geen live tellers, geen winsten van anderen, geen aftelklokken, geen reclame.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino = OW.casino || {};
  const { h } = OW;

  // de spellen op volgorde van de lobby; namen, groep, RTP en schommeling komen uit casino-data.js (na het laden)
  const IDS = ['suikerbaron', 'visdief', 'draak', 'hoogvlieger', 'mijnenveld', 'kraslot', 'blackjack', 'roulette', 'holdem',
    'videopoker', 'baccarat', 'rad'];
  const TABS = [['alles', 'Alles'], ['slots', 'Slots'], ['snel', 'Snel'], ['tafels', 'Tafels']];
  const REGEL = 'Spelgeld · 18+ · Je kunt hier geen echt geld inzetten, winnen of opnemen.';
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);

  // ---------------------------------------------------------------- 18+
  const mag = () => !(OW.opstart && OW.opstart.ik && OW.opstart.ik.casino === false);
  C.mag = mag;
  let menuGedaan = false;
  function verbergMenu() {
    for (const el of document.querySelectorAll('a[data-plek="casino"], [data-groep="casino"], [data-onderdelen="casino"]')) {
      const weg = el.closest('[data-groep="casino"]') || el;
      weg.remove();
    }
    // de tabbalk heeft vijf vaste kolommen: met vier plekken verdelen we ze opnieuw
    const tb = document.getElementById('tabbalk');
    if (tb) tb.style.gridTemplateColumns = 'repeat(' + Math.max(1, tb.children.length) + ',minmax(0,1fr))';
  }
  const vorigeVervers = OW.ververs;
  OW.ververs = function () {
    vorigeVervers.apply(this, arguments);
    if (!menuGedaan && OW.opstart) { menuGedaan = true; if (!mag()) verbergMenu(); }
    if (C.schil && C.schil.ververs) C.schil.ververs();
  };

  // ---------------------------------------------------------------- bundels laden
  const geladen = new Map();          // url → belofte
  function bundels() { return (OW.opstart && OW.opstart.bundels) || {}; }
  function laadUrl(url, soort) {
    if (!url) return Promise.resolve(false);
    if (geladen.has(url)) return geladen.get(url);
    const p = new Promise(ja => {
      const el = document.createElement(soort === 'css' ? 'link' : 'script');
      if (soort === 'css') { el.rel = 'stylesheet'; el.href = url; } else { el.src = url; el.async = false; }
      el.onload = () => ja(true);
      el.onerror = () => { geladen.delete(url); ja(false); };
      document.head.append(el);
    });
    geladen.set(url, p);
    return p;
  }
  C.heeftModule = spel => !!bundels()['casino-' + spel];
  C.laad = function (spel) {
    const b = bundels();
    const kern = Promise.all([laadUrl(b['casino.css'], 'css'), laadUrl(b.casino, 'js')]);
    const mod = spel && b['casino-' + spel] ? kern.then(() => laadUrl(b['casino-' + spel], 'js')) : kern;
    return mod.then(() => !!(C.schil && C.data));
  };
  // in rust vooraf laden (requestIdleCallback waar die bestaat)
  C.voorLaden = function (spellen) {
    const doe = () => { C.laad(); for (const s of spellen || []) if (C.heeftModule(s)) C.laad(s); };
    if (typeof w.requestIdleCallback === 'function') w.requestIdleCallback(doe, { timeout: 1200 }); else setTimeout(doe, 200);
  };

  // ---------------------------------------------------------------- eigen verzoeken (kern/api.js zou T overschrijven:
  // de casinoroutes sturen tegoed als {wit, zwart}); casino/kern.js heeft de volle versie met opnieuw proberen
  C.haal = async function (pad, lijf) {
    const kop = { Accept: 'application/json' };
    if (lijf !== undefined) { kop['X-OW'] = '1'; kop['Content-Type'] = 'application/json'; }
    const r = await fetch(pad, { method: lijf === undefined ? 'GET' : 'POST', headers: kop, credentials: 'same-origin', cache: 'no-store',
      body: lijf === undefined ? undefined : JSON.stringify(lijf) });
    const t = +r.headers.get('x-ow-tijd');
    if (t && OW.klok && OW.klok.zet) OW.klok.zet(t, null, OW.klok.lokaal ? OW.klok.lokaal() : undefined);
    let j = null;
    try { j = await r.json(); } catch (e) { j = null; }
    if (r.status === 401) location.assign('/inloggen?terug=' + encodeURIComponent(location.pathname));
    if (!r.ok) { const f = new Error((j && j.fout) || 'Er ging iets mis. Probeer het nog eens.'); f.status = r.status; f.code = j && j.code; f.lijf = j; throw f; }
    return j;
  };
  // speler (limieten, kaart, rad, vandaag) en open rondes: één keer per 20 s vers
  C.speler = null; C.open = [];
  let spelerT = 0, spelerP = null;
  C.haalSpeler = function (vers) {
    if (!vers && spelerP && Date.now() - spelerT < 20000) return spelerP;
    spelerT = Date.now();
    spelerP = Promise.all([C.haal('/api/casino/speler'), C.haal('/api/casino/open').catch(() => [])])
      .then(([sp, open]) => { C.speler = sp; C.open = Array.isArray(open) ? open : []; OW.na(false); return sp; })
      .catch(e => { spelerP = null; throw e; });
    return spelerP;
  };

  // voorkeur in S (gedeeld/stand-schema.js: casino.voorkeur, vrij, hooguit 40 sleutels)
  C.voorkeur = function () {
    const S = w.S;
    if (!S || !S.casino) return {};
    if (!S.casino.voorkeur || typeof S.casino.voorkeur !== 'object') S.casino.voorkeur = {};
    return S.casino.voorkeur;
  };
  C.recent = function () { const r = C.voorkeur().recent; return Array.isArray(r) ? r.filter(x => IDS.includes(x)) : []; };
  C.gespeeld = function (spel) {
    const v = C.voorkeur();
    v.recent = [spel].concat(C.recent().filter(x => x !== spel)).slice(0, 6);
    OW.na();
  };

  // ---------------------------------------------------------------- pagina's
  function geenToegang(root) {
    OW.morph(root, h`<div class="stapel stapel--ruim"><header class="paginakop"><div><h1 tabindex="-1">Casino</h1></div></header>
      <section class="kaart leeg"><span class="leeg__ico">${ico('slot')}</span><h2 class="leeg__titel">Het casino is voor 18 jaar en ouder</h2>
      <p>De rest van het spel speel je gewoon.</p><a class="knop" href="/game" data-nav>Naar Start</a></section></div>`.html);
  }
  function wachtTekst(root) {
    // eerste keer laden: een geraamte in de vorm van de lobby, nooit een vol scherm "Laden"
    OW.morph(root, h`<div class="casino-wacht"><p class="vh">Het casino wordt geopend.</p>
      <div class="skelet" style="block-size:28px"></div><div class="skelet" style="block-size:104px"></div>
      <div class="skelet" style="block-size:240px"></div></div>`.html);
  }
  function kapot(root, tekst) {
    OW.morph(root, h`<section class="kaart leeg"><span class="leeg__ico">${ico('info')}</span><h2 class="leeg__titel">Het casino gaat niet open</h2>
      <p>${tekst || 'Er ging iets mis bij het laden. Probeer het nog eens.'}</p><a class="knop" href="/game/casino" data-nav>Opnieuw proberen</a></section>`.html);
  }

  OW.pagina('casino-lobby', {
    pad: '/game/casino', titel: 'Casino',
    bouw(root) {
      if (!mag()) return geenToegang(root);
      const pad = '/game/casino';
      if (!(C.schil && C.data && C.covers)) wachtTekst(root);
      C.laad().then(ok => {
        if (!OW.router.huidig || OW.router.huidig.pad !== pad || !root.isConnected) return;
        if (!ok) return kapot(root);
        lobby(root);
      });
    }
  });
  OW.pagina('casino-spel', {
    pad: IDS.map(s => '/game/casino/' + s), titel: 'Casino',
    bouw(root, p) {
      if (!mag()) return geenToegang(root);
      const spel = p.pad.split('/')[3];
      const klaar = C.schil && C.data && (!C.heeftModule(spel) || (C.schil.spellen && C.schil.spellen.has(spel)));
      if (klaar) return C.schil.open(root, spel);
      wachtTekst(root);
      C.laad(spel).then(ok => {
        if (!OW.router.huidig || OW.router.huidig.pad !== p.pad || !root.isConnected) return;
        if (!ok) return kapot(root);
        C.schil.open(root, spel);
      });
    }
  });

  // ---------------------------------------------------------------- de lobby
  let keus = 'alles';
  try { keus = w.sessionStorage.getItem('ow_casino_filter') || 'alles'; } catch (e) { keus = 'alles'; }

  const geld = (c, o) => OW.geld.tekst(c, Object.assign({ soort: 'bezit' }, o || {}));
  const procent = bp => (bp / 100).toLocaleString('nl-NL', { maximumFractionDigits: 2 }) + '%';
  const rtpKort = bp => Math.round(bp / 100) + '%';
  function info(id) { return C.data.SPELLEN.find(s => s.id === id); }
  function speelbaar(id) { return C.heeftModule(id); }
  function volHtml(v) {
    if (!v) return h`<span class="cvol" aria-label="schommeling kies je zelf"><i class="aan"></i><i class="half"></i><i class="half"></i></span>`;
    const woord = ['', 'laag', 'middel', 'hoog'][v];
    return h`<span class="cvol" role="img" aria-label="schommeling ${woord}">${[1, 2, 3].map(i => h`<i class="${i <= v ? 'aan' : ''}"></i>`)}</span>`;
  }

  // Jouw spellen: eerst wat nog loopt, dan favorieten, dan laatst gespeeld; aangevuld met wat te spelen is
  function jouwSpellen() {
    const sp = C.speler || {};
    const loopt = new Set((C.open || []).map(r => r.spel));
    const open = new Set((C.open || []).filter(r => r.status === 'open').map(r => r.spel));
    const lijst = [];
    const erbij = id => { if (IDS.includes(id) && id !== 'rad' && !lijst.includes(id)) lijst.push(id); };
    for (const id of loopt) erbij(id);
    for (const id of sp.favorieten || []) erbij(id);
    for (const id of C.recent()) erbij(id);
    for (const id of IDS) if (lijst.length < 4 && speelbaar(id)) erbij(id);
    return { lijst: lijst.slice(0, 6), loopt, open };
  }

  function strookHtml() {
    const { lijst, loopt, open } = jouwSpellen();
    const fav = new Set((C.speler && C.speler.favorieten) || []);
    const breedte = lijst.length <= 2;
    const VAST = { roulette: 'Europees wiel, la partage', blackjack: 'Zes spellen, 3 tegen 2', suikerbaron: '8 gelijke overal', visdief: '20 lijnen, vissen vangen',
      draak: 'Munten en een reuzensymbool', hoogvlieger: 'Stap uit voor de knal', mijnenveld: 'Jij kiest het aantal bommen', kraslot: 'Drie gelijke bedragen',
      holdem: 'Poker tegen de bank', videopoker: 'Jacks or Better', baccarat: 'Speler, Bank of Gelijk' };
    if (breedte) return h`<section class="lobby__jouw" aria-labelledby="lj-t"><h2 id="lj-t" class="lobby__kop">Jouw spellen</h2>
      <ul class="jouw jouw--breed" role="list">${lijst.map(id => {
        const s = info(id);
        const laatst = id === 'roulette' && C.voorkeur().roulette && Array.isArray(C.voorkeur().roulette.laatste) ? C.voorkeur().roulette.laatste[0] : null;
        return h`<li><a class="jouw__kaart" href="/game/casino/${id}" data-nav data-spel="${id}">
          <span class="jouw__beeld"><img src="${C.covers.url(id, 'mini')}" alt="" width="72" height="72" decoding="async">${loopt.has(id) ? h`<span class="jouw__stip" aria-hidden="true"></span>` : ''}</span>
          <span class="jouw__tekst"><span class="jouw__titel">${s.naam}</span><span class="jouw__sub">${open.has(id) ? 'Je ronde loopt nog' : loopt.has(id) ? 'Je uitslag staat klaar' : laatst != null ? `Laatst gevallen: ${laatst}` : VAST[id] || ''}</span>
          <span class="jouw__sub">${rtpKort(s.rtp)} terug · grootste winst ${s.max}×</span></span>
          <span class="jouw__speel">${open.has(id) ? 'Verder' : loopt.has(id) ? 'Bekijken' : 'Spelen'}${ico('pijl-r', 'ico ico--s')}</span></a></li>`;
      })}</ul></section>`;
    return h`<section class="lobby__jouw" aria-labelledby="lj-t"><h2 id="lj-t" class="lobby__kop">Jouw spellen</h2>
      <ul class="jouw" role="list">${lijst.map(id => {
        const s = info(id);
        const open = speelbaar(id);
        return h`<li><a class="jouw__spel${open ? '' : ' is-dicht'}" href="/game/casino/${id}" data-nav data-spel="${id}"${open ? '' : OW.ruw(' aria-disabled="true"')}>
          <span class="jouw__beeld"><img src="${C.covers.url(id, 'mini')}" alt="" width="72" height="72" decoding="async">${loopt.has(id) ? h`<span class="jouw__stip" aria-hidden="true"></span>` : ''}</span>
          <span class="jouw__naam">${s.naam}</span>${loopt.has(id) ? h`<span class="vh">, ronde loopt nog</span>` : fav.has(id) ? h`<span class="vh">, favoriet</span>` : ''}</a></li>`;
      })}</ul></section>`;
  }

  function pillenHtml() {
    const sp = C.speler || {};
    const rad = sp.rad && sp.rad.vandaag;
    const vandaag = sp.vandaag || { netto: 0, rondes: 0 };
    const kaarten = ['Basis', 'Brons', 'Zilver', 'Goud', 'Platina', 'Zwart'];
    return h`<div class="lobby__pillen">
      <a class="pil" href="/game/casino/rad" data-nav>${ico('rad', 'ico kleur-messing')}<span>${rad ? 'Rad: morgen weer om 05:00' : 'Rad: draai gratis'}</span></a>
      <a class="pil" href="/game/casino/kaart" data-nav>${ico('fiche')}<span>${kaarten[sp.kaart || 0]} · ${(sp.punten || 0).toLocaleString('nl-NL')} punten</span></a>
      <span class="pil pil--stil">${ico('klok')}<span>Vandaag ${vandaag.rondes ? h`<b class="${vandaag.netto < 0 ? 'kleur-gezocht' : ''}">${geld(vandaag.netto, { teken: true })}</b>` : 'nog niet gespeeld'}</span></span>
    </div>`;
  }

  function tegelHtml(id) {
    const s = info(id);
    const open = speelbaar(id);
    const lopend = (C.open || []).filter(r => r.spel === id);
    const loopt = lopend.length > 0, nogOpen = lopend.some(r => r.status === 'open');
    const fav = ((C.speler && C.speler.favorieten) || []).includes(id);
    const chip = loopt ? h`<span class="chip chip--messing tegel__chip">${nogOpen ? 'Ronde loopt' : 'Uitslag klaar'}</span>`
      : !open ? h`<span class="chip chip--slot tegel__chip">Binnenkort</span>` : '';
    const regel = id === 'rad' ? h`<span>Gratis, één draai per dag</span>`
      : h`<span>${rtpKort(s.rtp)} terug</span><span aria-hidden="true">·</span>${volHtml(s.vol)}`;
    return h`<li class="tegel${open ? '' : ' is-dicht'}${fav ? ' is-fav' : ''}" data-k="${id}" data-groep="${s.groep}">
      <a class="tegel__link" href="/game/casino/${id}" data-nav data-spel="${id}"${open ? '' : OW.ruw(' aria-disabled="true"')} aria-describedby="tg-${id}">
        <span class="tegel__beeld"><img src="${C.covers.url(id)}" alt="" width="320" height="200" decoding="async"></span>
        <span class="tegel__naam">${s.naam}${fav ? h` ${ico('hart', 'ico ico--s tegel__fav')}<span class="vh">, favoriet</span>` : ''}</span>
        <span class="tegel__regel" id="tg-${id}">${regel}</span></a>
      ${chip}
      <button type="button" class="tegel__info" data-uitleg="${id}"><span class="tegel__i" aria-hidden="true">i</span><span class="vh">Zo werkt ${s.naam}</span></button>
    </li>`;
  }

  function zijHtml() {
    const sp = C.speler || {};
    const vandaag = sp.vandaag || { netto: 0, rondes: 0, ingezet: 0, terug: 0, speeltijd_s: 0 };
    const grenzen = [0, 150, 600, 1800, 4000, 8000];
    const kaarten = ['Basis', 'Brons', 'Zilver', 'Goud', 'Platina', 'Zwart'];
    const k = sp.kaart || 0, p = sp.punten || 0;
    const volgende = grenzen[k + 1];
    const deel = volgende ? Math.min(1, (p - grenzen[k]) / (volgende - grenzen[k])) : 1;
    const min = Math.floor((vandaag.speeltijd_s || 0) / 60);
    return h`<aside class="lobby__zij" aria-label="Jouw casino">
      <section class="zijkaart"><h2 class="zijkaart__kop">Mijn kaart</h2>
        <p class="zijkaart__groot">${kaarten[k]}</p>
        <span class="meter meter--dun meter--messing" aria-hidden="true"><i style="--w:${deel.toFixed(3)}"></i></span>
        <p class="zijkaart__sub">${volgende ? `${p.toLocaleString('nl-NL')} van ${volgende.toLocaleString('nl-NL')} punten voor ${kaarten[k + 1]}` : `${p.toLocaleString('nl-NL')} punten`}</p>
        <a class="link" href="/game/casino/kaart" data-nav>Bekijk je kaart</a></section>
      <section class="zijkaart"><h2 class="zijkaart__kop">Dagelijks rad</h2>
        <p>${sp.rad && sp.rad.vandaag ? 'Je hebt vandaag al gedraaid. Morgen om 05:00 kan het weer.' : 'Eén gratis draai vandaag. Zonder inzet.'}</p></section>
      <section class="zijkaart"><h2 class="zijkaart__kop">Vandaag in het casino</h2>
        ${vandaag.rondes ? h`<p class="zijkaart__groot ${vandaag.netto < 0 ? 'kleur-gezocht' : ''}">${geld(vandaag.netto, { teken: true })}</p>
          <dl class="zijkaart__rij"><div><dt>Ingezet</dt><dd>${geld(vandaag.ingezet)}</dd></div><div><dt>Terug</dt><dd>${geld(vandaag.terug)}</dd></div>
          <div><dt>Rondes</dt><dd>${vandaag.rondes}</dd></div><div><dt>Speeltijd</dt><dd>${min} min</dd></div></dl>`
          : h`<p class="kleur-2">Je hebt vandaag nog niet gespeeld.</p>`}
        <a class="link" href="/game/casino/grenzen" data-nav>Je grenzen en pauze</a></section>
    </aside>`;
  }

  function lobbyHtml() {
    const zichtbaar = IDS.filter(id => keus === 'alles' || info(id).groep === keus);
    return h`<div class="lobby">
      <header class="lobby__sfeer"><img class="lobby__sfeerbeeld" src="${C.covers.url('sfeer')}" alt="" width="1600" height="400">
        <div class="lobby__titel"><h1 tabindex="-1">Casino Royaal</h1><p class="spelgeld">${REGEL}</p></div>
        <button type="button" class="lobby__meer" data-lobby-meer aria-haspopup="dialog">${ico('menu')}<span class="vh">Meer: kaart, grenzen en pauze</span></button></header>
      <div class="lobby__hoofd">
        <div class="lobby__links">
          ${strookHtml()}
          ${pillenHtml()}
          <div class="lobby__tabs" role="tablist" aria-label="Soort spel">${TABS.map(([id, naam]) => h`<button type="button" role="tab" class="lobby__tab" id="lt-${id}"
            aria-selected="${id === keus ? 'true' : 'false'}" tabindex="${id === keus ? '0' : '-1'}" aria-controls="lobby-raster" data-groepkeus="${id}">${naam}</button>`)}</div>
          <ul class="lobby__raster" id="lobby-raster" role="list" aria-labelledby="lt-${keus}">${zichtbaar.map(tegelHtml)}</ul>
          <p class="lobby__voet">Elk spel heeft een vaste terugbetaling, voor iedereen gelijk. Merk je dat spelen je meer kost dan plezier oplevert? Neem pauze of zet het casino uit onder <a class="link" href="/game/casino/grenzen" data-nav>Grenzen</a>. Praten over gokken kan op openovergokken.nl.</p>
        </div>
        ${zijHtml()}
      </div></div>`;
  }

  function eersteBezoekHtml() {
    return h`<div class="lobby lobby--ingang"><section class="ingang kaart">
      <img class="ingang__beeld" src="${C.covers.url('roulette')}" alt="" width="320" height="200">
      <h1 tabindex="-1">Welkom in het casino</h1>
      <p>Het casino is voor 18 jaar en ouder. Je speelt met spelgeld. Dat heeft geen waarde: je kunt het niet kopen, niet uitbetalen en niet aan iemand anders geven. Een lidmaatschap verandert niets aan je kansen.</p>
      <div class="knoppen knoppen--vol"><a class="knop" href="/game" data-nav>Liever niet</a><button type="button" class="knop knop--hoofd" data-lobby-bevestig>Naar het casino</button></div>
    </section></div>`;
  }
  function dichtHtml(sp) {
    let titel = 'Het casino is dicht', tekst = '';
    if (sp.uit) tekst = 'Je hebt het casino uitgezet. Weer aanzetten kan via hulp, na minstens 7 dagen.';
    else if (sp.pauze_tot) {
      const d = new Date(sp.pauze_tot);
      const dag = d.toLocaleDateString('nl-NL', { weekday: 'long', timeZone: 'Europe/Amsterdam' });
      tekst = `Je casino is dicht tot ${dag} ${OW.tijd ? OW.tijd.klok(sp.pauze_tot) : ''}. Eerder openen kan niet. De rest van het spel speel je gewoon.`;
    } else if (!sp.open) { titel = 'Het casino gaat open vanaf Loopjongen'; tekst = 'Speel nog wat klussen; bij de rang Loopjongen mag je naar binnen.'; }
    return h`<section class="kaart leeg"><span class="leeg__ico">${ico('slot')}</span><h1 class="leeg__titel" tabindex="-1">${titel}</h1><p>${tekst}</p>
      <a class="knop" href="/game" data-nav>Naar Start</a></section>`;
  }

  // één luisteraar per soort op de lobby; tekent met een vak (alleen bij een andere sleutel)
  function lobby(root) {
    const sleutel = () => {
      const sp = C.speler;
      if (!sp) return 'wacht';
      return [keus, JSON.stringify(sp.favorieten || []), sp.kaart, sp.punten, sp.rad && sp.rad.vandaag, sp.bevestigd, sp.open,
        sp.pauze_tot || 0, sp.uit, sp.vandaag ? sp.vandaag.netto + ':' + sp.vandaag.rondes : '', (C.open || []).map(r => r.spel).join(','),
        C.recent().join(',')].join('|');
    };
    OW.morph(root, '<div data-vak="casino-lobby"></div>');
    const doos = root.firstElementChild;
    const teken = () => {
      const sp = C.speler;
      if (!sp) return h`<div class="casino-wacht"><div class="skelet" style="block-size:28px"></div><div class="skelet" style="block-size:104px"></div><div class="skelet" style="block-size:240px"></div></div>`;
      if (!sp.bevestigd) return eersteBezoekHtml();
      if (sp.uit || sp.pauze_tot || !sp.open) return dichtHtml(sp);
      return lobbyHtml();
    };
    const af = OW.vak(doos, sleutel, teken);
    C.haalSpeler().then(() => {
      C.voorLaden(jouwSpellen().lijst);
    }).catch(e => {
      if (e && e.status === 403) return geenToegang(root);
      OW.melding(e.message || 'Het casino gaat niet open.', 'fout');
    });

    // invoer: pointerdown laadt de module en geeft het drukbeeld; lang drukken = favoriet
    let lang = null;
    const opDown = e => {
      const a = e.target.closest('[data-spel]');
      if (!a || !doos.contains(a)) return;
      const id = a.getAttribute('data-spel');
      a.classList.add('is-druk');
      if (speelbaar(id)) C.laad(id);
      if (!a.classList.contains('tegel__link')) return;
      const x = e.clientX, y = e.clientY;
      lang = { a, id, x, y, t: setTimeout(() => { lang.klaar = true; a.classList.remove('is-druk'); favoriet(id, a); }, 500) };
    };
    const losLaten = e => {
      for (const el of doos.querySelectorAll('.is-druk')) el.classList.remove('is-druk');
      if (lang && !lang.klaar) clearTimeout(lang.t);
      if (e && e.type === 'pointermove') return;
    };
    const opMove = e => { if (lang && !lang.klaar && (Math.abs(e.clientX - lang.x) > 10 || Math.abs(e.clientY - lang.y) > 10)) { clearTimeout(lang.t); lang = null; losLaten(); } };
    const opKlik = e => {
      const a = e.target.closest('[data-spel]');
      if (a && lang && lang.klaar && lang.a === a) { e.preventDefault(); e.stopPropagation(); lang = null; return; }
      if (a && a.getAttribute('aria-disabled') === 'true') { e.preventDefault(); e.stopPropagation(); OW.melding('Dit spel komt binnenkort.', 'info'); return; }
      if (a) { lang = null; return; }
      const u = e.target.closest('[data-uitleg]');
      if (u) { C.schil.uitleg(u.getAttribute('data-uitleg'), u); return; }
      const t = e.target.closest('[data-groepkeus]');
      if (t) { zetFilter(t.getAttribute('data-groepkeus'), false); return; }
      if (e.target.closest('[data-lobby-meer]')) { meer(e.target.closest('[data-lobby-meer]')); return; }
      const b = e.target.closest('[data-lobby-bevestig]');
      if (b) {
        b.setAttribute('aria-busy', 'true');
        C.haal('/api/casino/bevestig', {}).then(() => C.haalSpeler(true)).catch(f => OW.melding(f.message, 'fout'))
          .finally(() => b.removeAttribute('aria-busy'));
      }
    };
    const opToets = e => {
      const t = e.target.closest('[role="tab"]');
      if (t && (e.code === 'ArrowRight' || e.code === 'ArrowLeft' || e.code === 'Home' || e.code === 'End')) {
        e.preventDefault();
        const i = TABS.findIndex(x => x[0] === t.getAttribute('data-groepkeus'));
        const n = e.code === 'Home' ? 0 : e.code === 'End' ? TABS.length - 1 : (i + (e.code === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
        zetFilter(TABS[n][0], true);
        return;
      }
      const a = e.target.closest('.tegel__link');
      if (a && e.code === 'KeyF') { e.preventDefault(); favoriet(a.getAttribute('data-spel'), a); }
    };
    function zetFilter(f, focus) {
      keus = f;
      try { w.sessionStorage.setItem('ow_casino_filter', f); } catch (e) { /* uit */ }
      OW.nuTekenen ? OW.nuTekenen() : OW.na(false);
      OW.ververs();
      if (focus) { const t = doos.querySelector(`[data-groepkeus="${f}"]`); if (t) t.focus(); }
    }
    function favoriet(id, el) {
      if (id === 'rad') return;
      const sp = C.speler || {};
      const aan = !(sp.favorieten || []).includes(id);
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (x) { /* geen trillen */ } }
      C.haal('/api/casino/favoriet', { spel: id, aan }).then(r => {
        sp.favorieten = r.favorieten;
        OW.melding(aan ? `${info(id).naam} staat bij je spellen.` : `${info(id).naam} is geen favoriet meer.`, 'info');
        OW.na(false);
        if (el && el.isConnected) el.focus({ preventScroll: true });
      }).catch(f => OW.melding(f.message, 'fout'));
    }
    function meer(opener) {
      OW.venster({
        titel: 'Casino', opener,
        inhoud: h`<ul class="lijst" role="list">
          <li><a class="rij" href="/game/casino/kaart" data-nav>${ico('fiche', 'rij__icoon ico')}<span class="rij__tekst"><span class="rij__titel">Mijn kaart</span><span class="rij__sub">Punten en wat je kaart je geeft</span></span></a></li>
          <li><a class="rij" href="/game/casino/grenzen" data-nav>${ico('slot', 'rij__icoon ico')}<span class="rij__tekst"><span class="rij__titel">Je grenzen</span><span class="rij__sub">Verlies, inzet en speeltijd per dag</span></span></a></li>
          <li><a class="rij" href="/game/casino/grenzen" data-nav>${ico('klok', 'rij__icoon ico')}<span class="rij__tekst"><span class="rij__titel">Pauze nemen</span><span class="rij__sub">1 uur tot 30 dagen, of het casino uitzetten</span></span></a></li>
        </ul><p class="kleur-2">${REGEL}</p>`
      });
    }
    doos.addEventListener('pointerdown', opDown);
    doos.addEventListener('pointerup', losLaten);
    doos.addEventListener('pointercancel', losLaten);
    doos.addEventListener('pointermove', opMove);
    doos.addEventListener('click', opKlik, true);
    doos.addEventListener('keydown', opToets);
    doos.addEventListener('contextmenu', e => { if (e.target.closest('.tegel__link')) e.preventDefault(); });
    return af;
  }
  C.lobby = { IDS, REGEL, info: id => (C.data ? info(id) : null) };
})(globalThis);
