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
 * Ingang (eenvoudronde, 19 december): te lage rang → één scherm met wat je nodig hebt en Naar Misdaden (zonder het casino
 * te laden); pauze of uit → dicht; de eerste keer → drie korte regels en Naar binnen (bevestigd_op op de server); daarna
 * opent Casino meteen de lobby.
 * Lobby: kop CASINO in de kleur van de plek met de spelgeldregel en de knop "Over het casino" (blad met vier delen:
 * Casinokaart, Je grenzen, Eerlijk spel, Statistieken), je speelsaldo groot, Jouw spellen (lopende ronde, favorieten,
 * laatst gespeeld), tabs Alles · Slots · Snel · Tafels (plakt) en tegels met eigen beeld, "96% terug" en de schommeling.
 * Telefoon twee kolommen, computer vier.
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

  // ---------------------------------------------------------------- 18+ en rang
  const mag = () => !(OW.opstart && OW.opstart.ik && OW.opstart.ik.casino === false);
  C.mag = mag;
  const VANAF_RANG = 2;                       // Loopjongen (server/lib/casino.js VANAF_RANG, gedeeld/regels/rangen.js)
  C.VANAF_RANG = VANAF_RANG;
  // rang uit T (de server zegt het ook: speler.open); zonder T of regels nooit dicht op gok
  C.teLaag = function () {
    const RG = OW.regels && OW.regels.rangen, t = w.T && w.T.tegoed;
    if (!RG || !t || t.xp == null) return false;
    return RG.stand(+t.xp || 0).rang < VANAF_RANG;
  };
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
  const STIJL = { suikerbaron: 'slot', draak: 'slot', visdief: 'slot', blackjack: 'kaarten', holdem: 'kaarten', videopoker: 'kaarten', baccarat: 'kaarten' };
  C.laad = function (spel) {
    const b = bundels();
    const kern = Promise.all([laadUrl(b['casino.css'], 'css'), laadUrl(b.casino, 'js')]);
    // per spel alleen zijn eigen stijl (css/spel/), tegelijk met de js; de js wacht op de kern. Slots en kaartspellen
    // delen hun stijl (bundels casino-slot en casino-kaarten), zodat de browser die één keer haalt.
    const mod = spel && b['casino-' + spel]
      ? Promise.all([STIJL[spel] ? laadUrl(b['casino-' + STIJL[spel] + '.css'], 'css') : true,   // gedeelde stijl eerst in de cascade
        laadUrl(b['casino-' + spel + '.css'], 'css'), kern.then(() => laadUrl(b['casino-' + spel], 'js'))]) : kern;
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
    if (!vers && spelerP && OW.klok.lokaal() - spelerT < 20000) return spelerP;
    spelerT = OW.klok.lokaal();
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
      // te lage rang: één scherm met wat je nodig hebt, zonder het casino te laden (de server houdt het ook dicht)
      if (C.teLaag()) return OW.morph(root, C.grenzen.teLaagHtml().html);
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
      // kern er al (vanuit de lobby): de schil staat er in dezelfde tik, het spel komt erin zodra zijn bundel er is
      if (C.schil && C.data && C.covers) return C.schil.open(root, spel);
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
    // nog niets gespeeld, geen favoriet en niets open: dan zijn het niet "jouw" spellen maar de populaire
    const eigen = loopt.size > 0 || (sp.favorieten || []).length > 0 || C.recent().length > 0;
    return { lijst: lijst.slice(0, 6), loopt, open, kop: eigen ? 'Jouw spellen' : 'Populair' };
  }

  function strookHtml() {
    const { lijst, loopt, open, kop } = jouwSpellen();
    const fav = new Set((C.speler && C.speler.favorieten) || []);
    const breedte = lijst.length <= 2;
    const VAST = { roulette: 'Europees wiel, la partage', blackjack: 'Zes spellen, 3 tegen 2', suikerbaron: '8 gelijke overal', visdief: '20 lijnen, vissen vangen',
      draak: 'Munten en een reuzensymbool', hoogvlieger: 'Stap uit voor de knal', mijnenveld: 'Jij kiest het aantal bommen', kraslot: 'Drie gelijke bedragen',
      holdem: 'Poker tegen de bank', videopoker: 'Jacks or Better', baccarat: 'Speler, Bank of Gelijk' };
    if (breedte) return h`<section class="lobby__jouw" aria-labelledby="lj-t"><h2 id="lj-t" class="lobby__kop">${kop}</h2>
      <ul class="jouw jouw--breed" role="list">${lijst.map(id => {
        const s = info(id);
        const laatst = id === 'roulette' && C.voorkeur().roulette && Array.isArray(C.voorkeur().roulette.laatste) ? C.voorkeur().roulette.laatste[0] : null;
        return h`<li><a class="jouw__kaart" href="/game/casino/${id}" data-nav data-spel="${id}">
          <span class="jouw__beeld"><img src="${C.covers.url(id, 'mini')}" alt="" width="72" height="72" decoding="async">${loopt.has(id) ? h`<span class="jouw__stip" aria-hidden="true"></span>` : ''}</span>
          <span class="jouw__tekst"><span class="jouw__titel">${s.naam}</span><span class="jouw__sub">${open.has(id) ? 'Je ronde loopt nog' : loopt.has(id) ? 'Je uitslag staat klaar' : laatst != null ? `Laatst gevallen: ${laatst}` : VAST[id] || ''}</span>
</span>
          <span class="jouw__speel">${open.has(id) ? 'Verder' : loopt.has(id) ? 'Bekijken' : 'Spelen'}${ico('pijl-r', 'ico ico--s')}</span></a></li>`;
      })}</ul></section>`;
    return h`<section class="lobby__jouw" aria-labelledby="lj-t"><h2 id="lj-t" class="lobby__kop">${kop}</h2>
      <ul class="jouw" role="list">${lijst.map(id => {
        const s = info(id);
        return h`<li><a class="jouw__spel" href="/game/casino/${id}" data-nav data-spel="${id}">
          <span class="jouw__beeld"><img src="${C.covers.url(id, 'mini')}" alt="" width="72" height="72" decoding="async">${loopt.has(id) ? h`<span class="jouw__stip" aria-hidden="true"></span>` : ''}</span>
          <span class="jouw__naam">${s.naam}</span>${loopt.has(id) ? h`<span class="vh">, ronde loopt nog</span>` : fav.has(id) ? h`<span class="vh">, favoriet</span>` : ''}</a></li>`;
      })}</ul></section>`;
  }

  // wat elk spel heeft, als labels op de banner (C1): soort, één zin, en Bonus kopen, Ante en de hoogste inzet met de kaart
  const SOORT = { suikerbaron: 'Snoepslot', visdief: 'Videoslot', draak: 'Videoslot', hoogvlieger: 'Vluchtspel',
    mijnenveld: 'Durfspel', kraslot: 'Kraslot', blackjack: 'Kaarttafel', roulette: 'Tafelspel', holdem: 'Kaarttafel',
    videopoker: 'Videopoker', baccarat: 'Kaarttafel', rad: 'Gratis' };
  const KORT = { roulette: 'Europees wiel met één nul. Op een getal, een rij of een kleur.', blackjack: 'Zo dicht mogelijk bij 21. Blackjack betaalt 3 tegen 2.',
    suikerbaron: "Acht of meer gelijke snoepjes, waar ze ook liggen. In de bonus maken kauwgomballen je winst tot 1.000 keer groter.",
    visdief: 'Elke vis heeft een prijskaartje. Valt de Visdief erbij, dan pakt hij ze allemaal.',
    draak: 'Drie gongs maken het midden één reuzendraak. Zes munten geven de Muntenbonus.', hoogvlieger: 'Stap uit voordat hij knalt.',
    mijnenveld: 'Jij kiest het aantal bommen. Elk veilig vakje is meer waard.', kraslot: 'Drie gelijke bedragen en je wint.',
    holdem: 'Poker tegen de bank: speel mee na de flop of pas.', videopoker: 'Jacks or Better: houd vast wat je wilt.',
    baccarat: 'Speler, Bank of Gelijk.', rad: 'Eén keer per dag gratis draaien.' };
  function labels(id) {
    const D = C.data && C.data.v1 && C.data.v1[id];
    const uit = [];
    if (D && (D.koopPrijs || D.koop)) uit.push(['koop', 'Bonus kopen']);
    if (D && D.ante && D.ante.prijs) uit.push(['ante', 'Ante']);
    // jouw eigen hoogste inzet hier (rang, kaart en lidmaatschap; je eigen grens gaat voor), niet het plafond van Zwart
    const lim = C.speler && C.speler.limieten;
    const eigen = C.speler && C.speler.grenzen && C.speler.grenzen.nu ? C.speler.grenzen.nu.inzet : null;
    let max = lim && lim.maxInzet ? lim.maxInzet[id] : null;
    if (max && eigen) max = Math.min(max, eigen);
    if (id !== 'rad' && max) uit.push(['max', 'Jouw max ' + geld(max)]);
    return uit;
  }
  function tegelHtml(id) {
    const s = info(id);
    const lopend = (C.open || []).filter(r => r.spel === id);
    const loopt = lopend.length > 0, nogOpen = lopend.some(r => r.status === 'open');
    const fav = ((C.speler && C.speler.favorieten) || []).includes(id);
    const chip = loopt ? h`<span class="chip chip--messing tegel__chip">${nogOpen ? 'Ronde loopt' : 'Uitslag klaar'}</span>` : '';
    const regel = id === 'rad' ? h`<span>Gratis, één draai per dag</span>`
      : h`<span>${procent(s.rtp)} terug</span><span aria-hidden="true">·</span>${volHtml(s.vol)}<span aria-hidden="true">·</span><span>max ${s.max.toLocaleString('nl-NL')}×</span>`;
    const beeld = C.banners ? C.banners.url(id) : C.covers.url(id);
    return h`<li class="tegel tegel--${id}${fav ? ' is-fav' : ''}" data-k="${id}" data-groep="${s.groep}">
      <a class="tegel__link" href="/game/casino/${id}" data-nav data-spel="${id}" aria-describedby="tg-${id}">
        <span class="tegel__beeld"><img src="${beeld}" alt="" width="640" height="260" decoding="async"></span>
        <span class="tegel__over">
          <span class="tegel__soort">${SOORT[id] || ''}</span>
          <span class="tegel__naam">${s.naam}${fav ? h` ${ico('hart', 'ico ico--s tegel__fav')}<span class="vh">, favoriet</span>` : ''}</span>
          <span class="tegel__kort">${KORT[id] || ''}</span>
          <span class="tegel__labels">${labels(id).map(([k, t]) => h`<span class="tegel__label tegel__label--${k}">${t}</span>`)}</span>
          <span class="tegel__regel" id="tg-${id}">${regel}</span>
          <span class="tegel__speel" aria-hidden="true">Spelen${ico('pijl-r', 'ico ico--s')}</span>
        </span></a>
      ${chip}
      <button type="button" class="tegel__info" data-uitleg="${id}"><span class="tegel__i" aria-hidden="true">i</span><span class="vh">Zo werkt ${s.naam}</span></button>
    </li>`;
  }

  // speelsaldo: je betaalrekening en je contant, zoals de spellen ermee spelen, uit dezelfde telling als HUD, Start en Bank
  // (OW.geld.telling; T volgt de spellen; anders wat de server gaf)
  function speelsaldo() {
    const t = w.T && w.T.tegoed;
    if (t && (t.bank != null || t.zwart != null)) { const tl = OW.geld.telling(w.T); return tl.betaal + tl.contant; }
    const g = C.speler && C.speler.tegoed;
    return g ? (+g.wit || 0) + (+g.zwart || 0) : 0;
  }

  // waar het speelsaldo uit bestaat, zodat HUD (contant), Bank en Casino niet drie raadsels zijn (speeltest eenvoud punt 18)
  function saldoUitHtml() {
    const t = w.T && w.T.tegoed;
    if (!(t && (t.bank != null || t.zwart != null))) return '';
    const tl = OW.geld.telling(w.T);
    return h`<span class="lobby__saldo-uit">Contant ${geld(tl.contant)} en betaalrekening ${geld(tl.betaal)}</span>`;
  }

  // casinokaart onder het speelsaldo (C1): niveau, hoogste inzet en hoeveel nog tot het volgende niveau; tik = de kaart
  function kaartBlokHtml() {
    const k = C.speler && C.speler.kaartstand;
    if (!k || !C.kaartRegelHtml) return '';
    return h`<a class="lobby__kaart" href="/game/casino/kaart" data-nav aria-label="Casinokaart ${k.naam}${k.volgende ? `, nog ${geld(k.volgende.nog)} inzetten tot ${k.volgende.naam}` : ''}. Naar je casinokaart.">
      <span class="lobby__kaart-kop">Casinokaart</span>${C.kaartRegelHtml(k, true)}</a>`;
  }

  function lobbyHtml() {
    const zichtbaar = IDS.filter(id => keus === 'alles' || info(id).groep === keus);
    return h`<div class="lobby">
      <header class="plekkop lobby__plek"><h1 tabindex="-1">Casino</h1>
        <button type="button" class="knop lobby__over" data-lobby-over aria-haspopup="dialog">${ico('info', 'ico ico--s')}<span>Over het casino</span></button>
        <p class="spelgeld">${REGEL}</p></header>
      <p class="lobby__saldo"><span class="lobby__saldo-naam">Speelsaldo</span><b class="lobby__saldo-getal getal">${geld(speelsaldo())}</b>${saldoUitHtml()}</p>
      ${kaartBlokHtml()}
      ${strookHtml()}
      <div class="lobby__tabs" role="tablist" aria-label="Soort spel">${TABS.map(([id, naam]) => h`<button type="button" role="tab" class="lobby__tab" id="lt-${id}"
        aria-selected="${id === keus ? 'true' : 'false'}" tabindex="${id === keus ? '0' : '-1'}" aria-controls="lobby-raster" data-groepkeus="${id}">${naam}</button>`)}</div>
      <ul class="lobby__raster" id="lobby-raster" role="list" aria-labelledby="lt-${keus}">${zichtbaar.map(tegelHtml)}</ul>
      <p class="lobby__voet">${C.grenzen.HULP}</p></div>`;
  }

  // eerste bezoek en dicht (pauze, uit, rang): casino/grenzen.js (M4-05)
  function eersteBezoekHtml() { return C.grenzen.eersteBezoekHtml(); }
  function dichtHtml(sp) { return C.grenzen.dichtHtml(sp); }

  // één luisteraar per soort op de lobby; tekent met een vak (alleen bij een andere sleutel)
  function lobby(root) {
    const sleutel = () => {
      const sp = C.speler;
      if (!sp) return 'wacht';
      return [keus, JSON.stringify(sp.favorieten || []), sp.kaart, sp.punten, sp.kaartstand ? sp.kaartstand.stand : 0, sp.rad && sp.rad.vandaag, sp.bevestigd, sp.open,
        sp.pauze_tot || 0, sp.uit, sp.vandaag ? sp.vandaag.netto + ':' + sp.vandaag.rondes : '', (C.open || []).map(r => r.spel).join(','),
        C.recent().join(','), speelsaldo()].join('|');
    };
    OW.morph(root, '<div data-vak="casino-lobby"></div>');
    const doos = root.firstElementChild;
    const teken = () => {
      const sp = C.speler;
      if (!sp) return h`<div class="casino-wacht"><div class="skelet" style="block-size:28px"></div><div class="skelet" style="block-size:104px"></div><div class="skelet" style="block-size:240px"></div></div>`;
      if (!sp.open) return C.grenzen.teLaagHtml();
      if (sp.uit || sp.pauze_tot) return dichtHtml(sp);
      if (!sp.bevestigd) return eersteBezoekHtml();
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
      if (a) { lang = null; return; }
      const u = e.target.closest('[data-uitleg]');
      if (u) { C.schil.uitleg(u.getAttribute('data-uitleg'), u); return; }
      const t = e.target.closest('[data-groepkeus]');
      if (t) { zetFilter(t.getAttribute('data-groepkeus'), false); return; }
      if (e.target.closest('[data-lobby-over]')) { over(e.target.closest('[data-lobby-over]')); return; }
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
    // Over het casino: één blad met vier delen; elk deel één tik naar zijn pagina (Je grenzen dus 2 tikken vanaf de lobby)
    function over(opener) {
      const sp = C.speler || {};
      const KAARTEN = ['Basis', 'Brons', 'Zilver', 'Goud', 'Platina', 'Zwart'];
      const g = (sp.grenzen && sp.grenzen.nu) || {};
      const v = sp.vandaag || { netto: 0, rondes: 0 };
      const deel = (pad, icoon, titel, sub) => h`<li><a class="rij" href="${pad}" data-nav>${ico(icoon, 'rij__icoon ico')}<span class="rij__tekst">
        <span class="rij__titel">${titel}</span><span class="rij__sub">${sub}</span></span>${ico('pijl-r', 'ico kleur-3')}</a></li>`;
      const vb = OW.venster({
        titel: 'Over het casino', opener, klasse: 'blad--casino casino-over',
        inhoud: h`<ul class="lijst casino-over__delen" role="list">
          ${deel('/game/casino/kaart', 'fiche', 'Casinokaart', sp.kaartstand ? `${sp.kaartstand.naam}${sp.kaartstand.volgende ? `, nog ${geld(sp.kaartstand.volgende.nog)} tot ${sp.kaartstand.volgende.naam}` : ''}. Hoe meer je inzet, hoe hoger je mag inzetten.` : `${KAARTEN[sp.kaart || 0]}.`)}
          ${deel('/game/casino/grenzen', 'slot', 'Je grenzen', g.verlies != null ? `Verlies per dag hooguit ${geld(g.verlies)}. Ook inzet, speeltijd en pauze.`
            : 'Verlies, inzet en speeltijd per dag. Ook pauze of uitzetten.')}
          ${deel('/game/casino/eerlijk', 'schild', 'Eerlijk spel', 'Vaste kansen voor iedereen. Reken elke ronde zelf na.')}
          ${deel('/game/casino/stats', 'daling', 'Statistieken', v.rondes ? `Vandaag ${geld(v.netto, { teken: true })} in ${v.rondes} ${v.rondes === 1 ? 'ronde' : 'rondes'}.` : 'Wat je inzette en terugkreeg, per spel.')}
        </ul><p class="casino-over__voet">${REGEL} ${C.grenzen.HULP}</p>`
      });
      // een tik op een deel: het blad dicht, de router gaat naar de pagina
      vb.doos.addEventListener('click', e => { if (e.target.closest('a[data-nav]')) vb.sluit(); });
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
