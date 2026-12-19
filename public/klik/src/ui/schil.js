/* ui/schil.js (M1-20, ontwerp 03 §3 en §5 "Schil", adviezen 03-ui/01, 06, 07, 08 en 09): de schil van het klikspel.
 *
 * De schil wordt één keer gebouwd (zijbalk, HUD, doelstrook, onderdelen, tabbalk) in de knopen die game.html al heeft.
 * Daarna werkt hij alleen getallen, teksten en attributen bij: na elke ronde van de vakken (OW.ververs, kern/vak.js)
 * kijkt de schil per veld of zijn sleutel veranderde en zet dan alleen dat veld. Geld loopt met OW.teller. Er draait
 * niets op de klok; aftellers (bajes) zijn [data-tot] van kern/klok.js en de energie gaat verder op een wekker.
 *
 * Wat andere pakketten gebruiken:
 *   OW.meld({ soort: 'winst'|'verlies'|'info'|'fout', titel, tekst, ico, naar, actie: {tekst, naam, arg}, alarm, groep, toon })
 *                       melding onderin (telefoon boven de tabbalk, computer rechtsonder), 4 s (fout 6 s, met actie 8 s),
 *                       hooguit twee tegelijk (de nieuwste duwt de oudste weg; zelfde titel of groep vervangt); laat
 *                       tikken door naar wat eronder ligt en gaat weg bij een tik elders; altijd ook in het postvak en
 *                       voorgelezen via OW.zeg. toon: false = alleen postvak en voorlezen (staat al groot in beeld)
 *   OW.melding(tekst, soort)  de oude vorm (kern), gaat naar OW.meld
 *   OW.zeg(tekst, {alarm})    aankondigen via #sr-status of #sr-alarm (150 ms later, ontdubbeld)
 *   OW.balk(tekst, knop)      grijze balk bovenaan (geen verbinding, ander apparaat); null haalt hem weg
 *   OW.postvak.open(opener)   het postvak achter de bel
 *   OW.klaar.meld(id, fn)     "Klaar voor je" in de zijbalk: fn() → [{ id, tekst, ico, kleur: 'messing'|'geld',
 *                             bedrag (centen), naar }]; leeg = het blok verdwijnt
 *   OW.stip.meld(id, fn)      stippen op de plekken: fn() → { straat: 'klaar' | getal (rood, moet nu) }
 *   OW.schil.PLEKKEN, OW.schil.plekVan(pad), OW.schil.tekenPersoon(canvas, {beeld, maat}), OW.schil.stats
 *
 * De vijf plekken staan er vanaf de eerste seconde. Zolang een pagina er nog niet is, toont de plek een lege toestand
 * met zijn titel (OW.pagina 'leeg-<plek>'); een pagina die later een pad aanmeldt, neemt het over.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);

  // ---------------------------------------------------------------- de vijf plekken (ontwerp 03 §3.1)
  const PLEKKEN = [
    { id: 'start', naam: 'Start', ico: 'start', wortel: '/game', sub: [] },
    { id: 'straat', naam: 'Straat', ico: 'straat', wortel: '/game/straat/klussen', zin: 'Hier verdien je je geld, met klussen en werk.',
      sub: [['klussen', 'Klussen', '/game/straat/klussen'], ['werk', 'Werk', '/game/straat/werk'], ['autos', 'Auto’s', '/game/straat/autos'], ['huurmoord', 'Huurmoord', '/game/straat/huurmoord']] },
    { id: 'geld', naam: 'Geld', ico: 'geld', wortel: '/game/geld/bank', zin: 'Alles wat je hebt en wat je ermee doet.',
      sub: [['bank', 'Bank', '/game/geld/bank'], ['beurs', 'Beurs', '/game/geld/beurs'], ['bezit', 'Bezit', '/game/geld/bezit'], ['witwassen', 'Witwassen', '/game/geld/witwassen']] },
    { id: 'casino', naam: 'Casino', ico: 'casino', wortel: '/game/casino', zin: 'Spellen met eerlijke kansen en vaste grenzen.',
      sub: [['spellen', 'Spellen', '/game/casino'], ['kaart', 'Casinokaart', '/game/casino/kaart'], ['grenzen', 'Je grenzen', '/game/casino/grenzen']] },
    { id: 'jij', naam: 'Jij', ico: 'jij', wortel: '/game/jij', zin: 'Je uitrusting, je conditie, je familie en je instellingen.', hub: true,
      sub: [['uitrusting', 'Uitrusting', '/game/jij/uitrusting'], ['trainen', 'Trainen en bijkomen', '/game/jij/trainen'], ['familie', 'Familie', '/game/jij/familie'],
        ['ranglijst', 'Ranglijst', '/game/jij/ranglijst'], ['lid', 'Lidmaatschap', '/game/jij/lid'], ['instellingen', 'Profiel en instellingen', '/game/jij/instellingen']] }
  ];
  const PLEK = Object.fromEntries(PLEKKEN.map(p => [p.id, p]));
  const BAJES = { naam: 'Bajes', ico: 'tralies', pad: '/game/bajes', zin: 'Je zit vast. Hier betaal je borg of probeer je te ontsnappen.' };
  const HIERNA_VOORUIT = 3;                // "Hierna: Huurmoord" vanaf drie rangen ervoor
  const HUURMOORD_RANG = 10;               // Soldaat: vanaf daar opent de server de contracten (routes/huurmoord.js, FEITEN §2 en §9)
  const GEZOCHT = ['niemand zoekt je', 'licht gezocht', 'gezocht', 'actief gezocht', 'zwaar gezocht', 'klopjacht'];

  function plekVan(pad) {
    pad = String(pad || '/game');
    if (pad === '/game/bajes') return 'straat';
    const m = /^\/game\/([a-z]+)/.exec(pad);
    return m && PLEK[m[1]] ? m[1] : 'start';
  }

  // ---------------------------------------------------------------- toestand uit T en S (alleen lezen)
  const nu = () => OW.nu();
  const tegoed = () => (w.T && w.T.tegoed) || {};
  const bron = () => (w.T && w.T.bron) || null;
  function celTot() {
    const b = bron(), j = w.T && w.T.justitie;
    const t = (b && b.cel && b.cel.tot) || (j && j.cel_tot) || 0;
    return t > nu() ? t : 0;
  }
  function energieNu() {
    const b = bron();
    if (!b || typeof b.energie !== 'number') return null;
    const tank = b.tank || 0, iv = +b.energiePerPuntS, t = nu();
    let e = b.energie, volgende = null, volOm = null;
    if (e < tank && iv > 0 && isFinite(iv)) {
      const stap = iv * 1000, sinds = Math.max(0, t - (b.nu || t));
      const n = Math.floor(sinds / stap);
      e = Math.min(tank, b.energie + n);
      if (e < tank) { volgende = (b.nu || t) + (n + 1) * stap; volOm = (b.nu || t) + (tank - b.energie) * stap; }
    }
    return { e: Math.floor(e), tank, volgende, volOm };
  }
  const rangen = () => OW.regels && OW.regels.rangen;
  function rangStand() {
    const R = rangen();
    const xp = +tegoed().xp || 0;
    if (!R) return null;
    const st = R.stand(xp);
    const d = OW.doel ? OW.doel.rangDoel(xp) : { voortgang: 0, tekst: '' };
    return { rang: st.rang, naam: st.naam, stap: st.stap, voortgang: d.voortgang, volgende: d.tekst.replace(/^Word /, '') };
  }

  // ---------------------------------------------------------------- kijkers: veld per veld bijwerken
  const kijkers = [];
  const stats = { rondes: 0, bijgewerkt: 0, gebouwd: 0 };
  function kijk(naam, sleutel, doe) { kijkers.push({ naam, sleutel, doe, laatste: undefined }); }
  const verversVak = OW.ververs;
  OW.ververs = function () {
    verversVak();
    if (!stats.gebouwd) return;
    stats.rondes++;
    for (const k of kijkers) {
      try {
        const s = String(k.sleutel());
        if (s === k.laatste) continue;
        const eerste = k.laatste === undefined;
        k.laatste = s;
        k.doe(eerste);
        stats.bijgewerkt++;
      } catch (e) { OW.fout(e, 'schil ' + k.naam); }
    }
  };

  // klein gereedschap voor velden
  const veld = {};                                      // data-s → element
  function zetTekst(naam, t) {
    const el = veld[naam];
    if (!el) return;
    t = String(t);
    const k = el.firstChild;
    if (k && k.nodeType === 3 && !k.nextSibling) { if (k.nodeValue !== t) k.nodeValue = t; }
    else if (el.textContent !== t) el.textContent = t;
  }
  function zetAttr(el, a, v) {
    if (!el) return;
    if (v === null || v === false || v === undefined) { if (el.hasAttribute(a)) el.removeAttribute(a); }
    else if (el.getAttribute(a) !== String(v)) el.setAttribute(a, String(v));
  }
  const geldTekst = c => OW.geld.tekst(c, { soort: 'bezit', ruimte: 'krap' });

  // ---------------------------------------------------------------- opbouw (één keer)
  function zijbalkHtml() {
    return h`<a class="logo" href="/game" data-nav><svg class="logo__teken" aria-hidden="true" focusable="false"><use href="#logo-teken"/></svg><svg class="logo__woord" role="img" aria-label="Onderwereld"><use href="#logo-woord-klein"/></svg></a>
      ${PLEKKEN.map(p => h`<div class="zijbalk__groep" data-groep="${p.id}">
        <a class="zijbalk__hoofd" href="${p.wortel}" data-nav data-plek="${p.id}"><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-${p.ico}"/></svg><span class="zijbalk__naam">${p.naam}</span><span class="tijdstip" hidden></span><span class="stip" hidden></span><span class="vh"></span></a>
        ${p.sub.length ? h`<ul class="zijbalk__sub" role="list">${p.sub.map(s => h`<li${s[0] === 'huurmoord' ? OW.ruw(' data-huurmoord hidden') : ''}><a href="${s[2]}" data-nav>${s[1]}</a></li>`)}</ul>` : ''}
      </div>`)}
      <section class="zijbalk__klaar" aria-labelledby="zk-t" hidden><h2 id="zk-t">Klaar voor je</h2><div data-s="klaar"></div></section>
      <div class="zijbalk__voet">
        <a class="zijbalk__hoofd" href="/game/stad" data-nav>${ico('stad')}<span class="zijbalk__naam">Naar de stad</span><span class="chip chip--slot" data-s="stad-chip" hidden></span></a>
        <a class="zijbalk__hoofd" href="/verhaal/start">${ico('boek')}<span class="zijbalk__naam">Verhaal</span></a>
      </div>`;
  }

  function hudHtml() {
    return h`<div class="hud__rij">
      <a class="hud__portret" href="/game/jij/uitrusting" data-nav>
        <svg class="hud__ring" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle class="hud__ring-bak" cx="24" cy="24" r="22" pathLength="100"/><circle class="hud__ring-v" cx="24" cy="24" r="22" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" data-s="ring"/></svg>
        <canvas class="hud__pop" width="1" height="1" aria-hidden="true" data-s="pop"></canvas>
        <span class="vh" data-s="portret-vh">Jouw personage</span>
      </a>
      <div class="hud__rang alleen-breed"><b data-s="rang"></b><small data-s="naam"></small></div>
      <a class="hud__vak hud__geld" href="/game/geld/bank" data-nav>${ico('zak', 'ico kleur-zwart')}<span class="hud__waarde">
        <b class="getal"><span class="vh">Contant, zwart geld: </span><span data-s="zwart"></span></b>
        <small class="alleen-smal">bank <span class="getal" data-s="bank-klein"></span></small><small class="alleen-breed">contant</small></span><span class="hud__plus" aria-hidden="true" data-s="plus"></span></a>
      <a class="hud__vak hud__bank alleen-breed" href="/game/geld/bank" data-nav>${ico('bank', 'ico kleur-2')}<span class="hud__waarde">
        <b class="getal"><span class="vh">Op de bank: </span><span data-s="bank"></span></b><small>op de bank</small></span></a>
      <button type="button" class="hud__vak hud__energie" data-actie="schil-energie">${ico('energie', 'ico kleur-energie')}<span class="hud__waarde">
        <b class="getal"><span class="vh">Energie </span><span data-s="energie">0</span><small>/<span data-s="tank">0</span></small><span class="vh" data-s="energie-vh"></span></b>
        <span class="meter meter--dun meter--energie" aria-hidden="true"><i data-s="energie-meter"></i></span>
        <small class="hud__gezond" data-s="gezond" hidden></small></span></button>
      <button type="button" class="hud__vak hud__gezocht" data-actie="schil-gezocht"><svg class="ico kleur-2" aria-hidden="true" focusable="false" data-s="gezocht-ico"><use href="#i-gezocht"/></svg><span class="hud__waarde">
        <span class="sterren" data-n="0" aria-hidden="true" data-s="sterren"><i></i><i></i><i></i><i></i><i></i></span>
        <small class="alleen-breed" data-s="gezocht-woord">niemand zoekt je</small><span class="vh" data-s="gezocht-vh">Gezocht, 0 van 5</span></span></button>
      <a class="hud__doel alleen-breed" href="/game" data-nav data-s="doel-breed"></a>
      <button type="button" class="hud__vak hud__bel" data-actie="schil-postvak">${ico('bel')}<span class="vh">Meldingen</span><span class="vh" data-s="bel-vh"></span><span class="badge" aria-hidden="true" data-s="badge" hidden></span></button>
      ${OW.geluid ? OW.geluid.knop('hud__vak hud__bel alleen-breed') : ''}
    </div>
    <a class="doelstrook alleen-smal" href="/game" data-nav data-s="doel-smal"></a>`;
  }

  function tabbalkHtml() {
    return h`${PLEKKEN.map(p => h`<a class="tabbalk__knop" href="${p.wortel}" data-nav data-plek="${p.id}"><svg class="ico ico--l" aria-hidden="true" focusable="false"><use href="#i-${p.ico}"/></svg><span class="tabbalk__naam">${p.naam}</span><span class="tijdstip" hidden></span><span class="stip" hidden></span><span class="vh"></span></a>`)}`;
  }

  function onderdelenHtml() {
    return h`${PLEKKEN.filter(p => p.sub.length && !p.hub).map(p => h`<nav class="tabs tabs--plek" data-onderdelen="${p.id}" aria-label="Onderdelen van ${p.naam}" hidden>
        ${p.sub.map(s => h`<a class="tab" href="${s[2]}" data-nav${s[0] === 'huurmoord' ? OW.ruw(' data-huurmoord hidden') : ''}>${s[1]}</a>`)}</nav>`)}
      <p class="hierna" data-s="hierna" hidden>${ico('slot')}<span>Hierna: Huurmoord, vanaf ${(rangen() && rangen().RANGEN[HUURMOORD_RANG].naam) || 'Huurmoordenaar'}</span></p>`;
  }

  // ---------------------------------------------------------------- personage als bitmap (nooit levende SVG in de schil)
  function specNu() {
    const P = OW.Persoon;
    const c = w.S && w.S.profiel && w.S.profiel.char;
    if (P && c && typeof c === 'object' && Object.keys(c).length) { try { return P.spec(c); } catch (e) { /* terug naar het voorbeeld */ } }
    return P && P.VOORBEELDEN ? P.VOORBEELDEN[0] : null;
  }
  // De tekenaar (bundel persoon) zit niet in kern.js; hij laadt na het eerste beeld (kern/laad.js). Tot hij er is, komt het
  // beeld uit de voorraad van de vorige keer (IndexedDB 'ow-beeld': een PNG per personage, beeld, maat en versie van de
  // tekenaar). Dezelfde maat, hetzelfde canvas: als de tekenaar daarna tekent, verspringt er niets.
  const voorraad = (() => {
    let db = null;
    const open = () => db || (db = new Promise(klaar => {
      try {
        const r = w.indexedDB.open('ow-beeld', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('b');
        r.onsuccess = () => klaar(r.result);
        r.onerror = () => klaar(null);
        r.onblocked = () => klaar(null);
      } catch (e) { klaar(null); }
    }));
    const zaak = (wat, ...a) => open().then(d => new Promise(klaar => {
      if (!d) return klaar(null);
      try {
        const t = d.transaction('b', wat === 'get' ? 'readonly' : 'readwrite');
        const r = t.objectStore('b')[wat](...a);
        r.onsuccess = () => klaar(r.result);
        r.onerror = () => klaar(null);
      } catch (e) { klaar(null); }
    }));
    return { lees: k => zaak('get', k), schrijf: (k, v) => zaak('put', v, k) };
  })();
  // de versie van de tekenaar zit in de naam van zijn bundel: een nieuwe tekenaar = een nieuwe sleutel
  // De kleding die het personage draagt (speeltest mobiel 1: overal dezelfde outfit). OW.schil.kleding = () => aan zet de
  // eigenaar van Uitrusting; zonder die functie tekent de tekenaar zoals voorheen. De kleding zit in de sleutel van de
  // voorraad: na aan- of uittrekken is er een nieuw beeld, nooit een oud uit de voorraad.
  const kledingNu = o => {
    if (o && o.aan) return o.aan;
    try { return typeof schilApi.kleding === 'function' ? schilApi.kleding() || null : null; } catch (e) { return null; }
  };
  function doekSleutel(o, dpr, aan) {
    const c = w.S && w.S.profiel && w.S.profiel.char;
    const b = (OW.opstart && OW.opstart.bundels && OW.opstart.bundels.persoon) || '';
    // de leeftijdstrap van je rang hoort erbij (besluit eigenaar 18 december): na een promotie naar een nieuwe trap een nieuw beeld
    const t = OW.leeftijd ? 't' + OW.leeftijd.trapNu() : '';
    return [b, o.beeld || 'hoofd', o.maat || 48, dpr, c ? JSON.stringify(c) : '', t, aan ? JSON.stringify(aan) : ''].join('|');
  }
  // de voorraad: de kast van de server (ui/kleding.js) is er al vóór de catalogus; die in de sleutel, zodat de voorraad
  // ook bij een koude start past (de kleding zelf kan pas uitgerekend worden als de catalogus er is)
  function voorraadSleutel(o, dpr, aan) {
    let kast = null;
    try { kast = o.aan ? null : (OW.kleding && OW.kleding.stand ? OW.kleding.stand() : null); } catch (e) { kast = null; }
    const k = doekSleutel(o, dpr, null);
    return k + (kast ? 'kast:' + JSON.stringify(kast) : aan ? JSON.stringify(aan) : '');
  }
  function zetBeeld(doek, bm) {
    if (doek.width !== bm.width) doek.width = bm.width;
    if (doek.height !== bm.height) doek.height = bm.height;
    const ctx = doek.getContext('2d');
    ctx.clearRect(0, 0, doek.width, doek.height);
    ctx.drawImage(bm, 0, 0);
    doek.hidden = false;
  }
  function tekenPersoon(doek, o) {
    if (!doek) return Promise.resolve(false);
    o = o || {};
    const dpr = Math.min(3, Math.max(1, Math.round(w.devicePixelRatio || 1)));
    const aan = kledingNu(o);
    // doek.__persoon = de sleutel van de voorraad: bundel|beeld|maat|dpr|personage|kast:{...} (of de kleding zonder kast);
    // ui/kleding.js en de test van Uitrusting lezen dat
    const vSleutel = voorraadSleutel(o, dpr, aan);
    const sleutel = vSleutel;
    if (doek.__persoon !== sleutel) doek.__echt = false;
    doek.__persoon = sleutel;
    const echt = () => {
      const P = OW.Persoon, spec = specNu();
      if (!P || !spec || typeof P.beeld !== 'function') return false;
      if (o.beeld === 'portret' && OW.manPortret) OW.manPortret();   // de uitsnede hoofd en schouders (ui/man-kiezer.js)
      return P.beeld(spec, Object.assign({ beeld: o.beeld || 'hoofd', maat: o.maat || 48, dpr }, aan ? { aan } : {})).then(bm => {
        if (!doek.isConnected || doek.__persoon !== sleutel) return false;
        doek.__echt = true;
        zetBeeld(doek, bm);
        // voor de volgende koude start, in rustige tijd
        const bewaar = () => { try { doek.toBlob(blob => { if (blob) voorraad.schrijf(vSleutel, blob); }, 'image/png'); } catch (e) { /* geen voorraad */ } };
        if (w.requestIdleCallback) w.requestIdleCallback(bewaar, { timeout: 4000 }); else setTimeout(bewaar, 500);
        return true;
      });
    };
    if (OW.Persoon && typeof OW.Persoon.beeld === 'function') {
      const r = echt();
      return Promise.resolve(r).catch(e => { OW.fout(e, 'schil personage'); doek.hidden = true; return false; });
    }
    // eerst de voorraad. Staat het beeld daar, dan tekent de tekenaar pas als hij in rust geladen is (kern/laad.js);
    // staat het er niet (nieuw apparaat), dan laadt hij meteen na het eerste beeld. Tot dan blijft de plek gereserveerd.
    const uitVoorraad = voorraad.lees(vSleutel).then(blob => (blob && w.createImageBitmap ? w.createImageBitmap(blob) : null))
      .then(bm => { if (bm && doek.isConnected && doek.__persoon === sleutel && !doek.__echt) zetBeeld(doek, bm); return !!bm; }, () => false);
    const naBeeld = () => new Promise(k => w.requestAnimationFrame(() => setTimeout(k, 0)));
    const metTekenaar = uitVoorraad.then(v => {
      if (!OW.laad) return false;
      return v && OW.laad.opKlaar ? OW.laad.opKlaar('persoon') : naBeeld().then(() => OW.laad('persoon'));
    }).then(ok => {
      if (!ok || !doek.isConnected || doek.__persoon !== sleutel) return false;
      return echt();
    });
    return Promise.all([uitVoorraad, metTekenaar]).then(([v, e]) => {
      if (!v && !e && doek.isConnected) doek.hidden = true;
      return v || e;
    }).catch(e => { OW.fout(e, 'schil personage'); return false; });
  }

  // ---------------------------------------------------------------- navigatie bijwerken
  const laatste = {};                                   // per plek het laatste onderdeel (onthouden, ontwerp 03 §3.1)
  let huidigePlek = null;

  function navBijwerken() {
    const pad = (OW.router.huidig && OW.router.huidig.pad) || location.pathname;
    const plek = plekVan(pad);
    const cel = !!celTot();
    huidigePlek = plek;
    const p = PLEK[plek];
    if (plek !== 'start' && pad !== p.wortel) laatste[plek] = pad;
    if (plek === 'start' || plek === 'casino' && pad === p.wortel) delete laatste[plek];
    if (plek !== 'start') document.body.setAttribute('data-deel', plek); else document.body.removeAttribute('data-deel');

    for (const q of PLEKKEN) {
      const actief = q.id === plek;
      const href = q.id === 'straat' && cel ? BAJES.pad : (actief ? q.wortel : (laatste[q.id] || q.wortel));
      for (const a of schil.querySelectorAll(`a[data-plek="${q.id}"]`)) {
        zetAttr(a, 'href', href);
        if (a.classList.contains('tabbalk__knop')) zetAttr(a, 'aria-current', actief ? 'page' : null);
        else zetAttr(a, 'aria-current', actief && (pad === q.wortel && (!q.sub.length || q.hub) || q.id === 'start' || pad === BAJES.pad) ? 'page' : null);
      }
      const groep = schil.querySelector(`[data-groep="${q.id}"]`);
      if (groep) groep.classList.toggle('is-open', actief && !(q.id === 'straat' && cel));
    }
    for (const a of schil.querySelectorAll('.zijbalk__sub a, .tabs--plek .tab')) zetAttr(a, 'aria-current', a.getAttribute('href') === pad ? 'page' : null);
    for (const n of schil.querySelectorAll('[data-onderdelen]')) n.hidden = !(n.getAttribute('data-onderdelen') === plek && !(plek === 'straat' && pad === BAJES.pad));
    const rang = (rangStand() || { rang: 0 }).rang;
    // "Hierna: Huurmoord" pas als het in zicht komt; een nieuwe speler heeft daar nog niets aan
    if (veld.hierna) veld.hierna.hidden = !(plek === 'straat' && pad !== BAJES.pad && rang < HUURMOORD_RANG && rang >= HUURMOORD_RANG - HIERNA_VOORUIT);
  }

  // de tab Straat heet Bajes zolang je vastzit (ontwerp 03 §3.6), met een rode stip en de tijd
  function bajesBijwerken() {
    const tot = celTot();
    for (const a of schil.querySelectorAll('a[data-plek="straat"]')) {
      const naam = a.querySelector('.tabbalk__naam, .zijbalk__naam');
      const tijd = a.querySelector('.tijdstip');
      const use = a.querySelector('svg use');
      if (naam && naam.textContent !== (tot ? BAJES.naam : 'Straat')) naam.textContent = tot ? BAJES.naam : 'Straat';
      zetAttr(use, 'href', '#i-' + (tot ? BAJES.ico : 'straat'));
      a.classList.toggle('is-vast', !!tot);
      if (tijd) {
        tijd.hidden = !tot;
        if (tot) {
          OW.morph(tijd, OW.h`${OW.tot(tot)}`.html);
          for (const t of tijd.querySelectorAll('[data-tot]')) OW.klok.aftellers.add(t);
        }
      }
    }
    if (tot) OW.wekker(tot);
  }

  function stippenBijwerken() {
    const wat = {};
    for (const s of stipBronnen) { try { Object.assign(wat, s.fn() || {}); } catch (e) { OW.fout(e, 'stip ' + s.id); } }
    for (const q of PLEKKEN) {
      const v = q.id === 'start' ? null : wat[q.id];              // Start krijgt nooit een stip
      for (const a of schil.querySelectorAll(`a[data-plek="${q.id}"]`)) {
        const stip = a.querySelector('.stip'), vh = a.querySelector(':scope > .vh');
        if (!stip) continue;
        stip.hidden = !v || a.classList.contains('is-vast');
        stip.classList.toggle('stip--nu', typeof v === 'number');
        stip.textContent = typeof v === 'number' ? String(v) : '';
        if (vh) vh.textContent = !v ? '' : typeof v === 'number' ? `, ${v} moet nu` : ', iets klaar';
      }
    }
  }

  // ---------------------------------------------------------------- doel
  function doelHtml(d) {
    if (!d) return '';
    return h`${ico('doel', 'ico doelstrook__ico')}<span class="doelstrook__tekst"><span class="doelstrook__regel"><b>${d.tekst}</b> <span>${d.sub}${d.tot ? h` ${OW.tot(d.tot)}` : ''}</span></span>${d.voortgang != null ? h`<span class="meter meter--dun meter--messing" aria-hidden="true"><i style="--w:${d.voortgang.toFixed(3)}"></i></span>` : ''}</span>${ico('pijl-r', 'ico kleur-2')}`.html;
  }

  // ---------------------------------------------------------------- meldingen (ontwerp 03 §3.5)
  // Een melding blokkeert nooit wat eronder ligt: de kaart zelf laat tikken door (pointer-events: none), alleen de
  // sluitknop en een eventuele actieknop vangen ze. Een tik ergens anders op de pagina haalt de meldingen weg (de tik zelf
  // gaat gewoon naar wat eronder lag), vegen vanaf een knop ook, en na 4 tot 8 seconden gaan ze vanzelf. Hooguit twee in
  // beeld: een nieuwe duwt de oudste weg, dezelfde titel of groep (m.groep) vervangt de vorige. Alles blijft in het postvak.
  const ICO = { winst: 'zak', verlies: 'pijl-neer', info: 'info', fout: 'kruis' };
  const DUUR = { winst: 4000, verlies: 4500, info: 4500, fout: 6000 };
  const DUUR_ACTIE = 8000;
  const MAX_IN_BEELD = 2;
  const actief = [];                                    // {el, rest, timer, sinds, sleutel, actie}
  let gepauzeerd = false;
  let volgNr = 0;

  function haalWeg(m) {
    const i = actief.indexOf(m);
    if (i >= 0) actief.splice(i, 1);
    clearTimeout(m.timer);
    m.el.classList.add('is-weg');
    m.el.setAttribute('aria-hidden', 'true');
    setTimeout(() => m.el.remove(), 160);
    if (!actief.length) gepauzeerd = false;
  }
  // een tik elders op de pagina: alles weg
  function veegWeg(behalve) {
    for (const m of actief.slice()) if (m.el !== behalve) haalWeg(m);
  }
  function plan(m) {
    clearTimeout(m.timer);
    if (m.rest == null || gepauzeerd) return;
    m.sinds = w.performance.now();
    m.timer = setTimeout(() => haalWeg(m), m.rest);
  }
  function pauze(aan) {
    if (aan === gepauzeerd) return;
    gepauzeerd = aan;
    for (const m of actief) {
      if (m.rest == null) continue;
      if (aan) { clearTimeout(m.timer); m.rest = Math.max(1500, m.rest - (w.performance.now() - m.sinds)); }
      else plan(m);
    }
  }

  function inPostvak(m) {
    const t = String(m.titel || '').slice(0, 120);
    const tekst = m.tekst ? String(m.tekst).slice(0, 199 - t.length) : '';
    // soort en icoon samen in c (hooguit 16 tekens): 'winst:ster'
    const c = (m.soort || 'info') + (m.ico && /^[a-z-]{1,9}$/.test(m.ico) ? ':' + m.ico : '');
    if (OW.log && w.S) OW.log(tekst ? t + '\n' + tekst : t, c);
  }

  OW.meld = function (m) {
    m = Object.assign({ soort: 'info' }, m || {});
    if (!ICO[m.soort]) m.soort = 'info';
    if (!m.titel) return null;
    // postvak: false = alleen even in beeld, niet in de bel (een gewone klus; hertest punt 17: elke klus kwam in de bel)
    if (m.postvak !== false) inPostvak(m);
    OW.zeg(m.tekst ? `${m.titel}. ${m.tekst}` : m.titel, { alarm: !!m.alarm });
    if (m.toon === false) return null;                  // staat al groot in beeld (de uitslag in het klusblad): alleen postvak
    const doos = document.getElementById('meldingen');
    if (!doos) return null;
    const sleutel = m.groep || m.titel;
    for (const x of actief.slice()) if (x.sleutel === sleutel) haalWeg(x);
    while (actief.length >= MAX_IN_BEELD) haalWeg(actief[0]);
    const el = document.createElement('div');
    el.className = 'melding melding--' + m.soort + (m.actie || m.naar ? ' melding--actie' : '');
    el.setAttribute('data-k', 'm' + (++volgNr));
    el.setAttribute('data-melding', m.soort);
    OW.morph(el, h`<span class="melding__ico">${ico(m.ico || ICO[m.soort])}</span>
      <div class="melding__tekst"><b>${m.titel}</b>${m.tekst ? h`<span>${m.tekst}</span>` : ''}</div>
      ${m.naar ? h`<a class="knop knop--klein melding__knop" href="${m.naar}" data-nav>Bekijken</a>` : ''}
      ${m.actie ? h`<button type="button" class="knop knop--klein melding__knop" data-actie="${m.actie.naam}" data-arg="${m.actie.arg || ''}">${m.actie.tekst}</button>` : ''}
      <button type="button" class="knop knop--stil knop--icoon melding__sluit" data-melding-sluit>${ico('kruis')}<span class="vh">Melding sluiten</span></button>`.html);
    doos.append(el);
    const r = { el, rest: m.actie || m.naar ? DUUR_ACTIE : DUUR[m.soort], timer: 0, sinds: 0, sleutel, actie: !!(m.actie || m.naar) };
    actief.push(r);
    plan(r);
    return { sluit: () => haalWeg(r) };
  };
  OW.meld.actief = () => actief.length;
  OW.melding = function (tekst, soort) {
    OW.meld({ titel: tekst, soort: soort === 'slecht' ? 'fout' : soort === 'goed' ? 'winst' : soort === 'fout' || soort === 'winst' || soort === 'verlies' ? soort : 'info' });
  };

  // aankondigen: twee vaste regio's, 150 ms later, dezelfde tekst niet twee keer binnen 2 s
  let laatsteZeg = '', laatsteZegT = -1e9;
  OW.zeg = function (tekst, o) {
    tekst = String(tekst || '').trim();
    if (!tekst) return;
    const alarm = !!(o && o.alarm);
    const t = w.performance.now();
    if (tekst === laatsteZeg && t - laatsteZegT < 2000) return;
    laatsteZeg = tekst; laatsteZegT = t;
    const el = document.getElementById(alarm ? 'sr-alarm' : 'sr-status');
    if (!el) return;
    setTimeout(() => { el.textContent = tekst; }, 150);
  };

  OW.balk = function (tekst, knop) {
    const el = document.getElementById('balk');
    if (!el) return;
    if (!tekst) { el.hidden = true; el.replaceChildren(); return; }
    const alarm = /^Geen verbinding/.test(tekst);
    el.className = 'balk' + (alarm ? ' balk--weg' : '');
    OW.morph(el, h`${ico('info')}<span class="balk__tekst">${tekst}</span>${knop ? h`<button type="button" class="knop knop--klein" data-actie="${knop.actie}" data-arg="${knop.arg || ''}">${knop.tekst}</button>` : ''}`.html);
    el.hidden = false;
    OW.zeg(tekst, { alarm });
  };

  // ---------------------------------------------------------------- postvak (S.log: laatste 30, per dag)
  function gelezenTot() { return (w.S && w.S.ui && w.S.ui.uitleg && w.S.ui.uitleg.postvak) || 0; }
  function ongelezen() {
    const t = gelezenTot();
    return w.S && w.S.log ? w.S.log.filter(r => r.t > t).length : 0;
  }
  function markeerGelezen() {
    if (!w.S || !w.S.log || !w.S.log.length) return;
    const laatst = w.S.log[w.S.log.length - 1].t;
    if (gelezenTot() >= laatst) return;
    w.S.ui.uitleg = w.S.ui.uitleg || {};
    w.S.ui.uitleg.postvak = laatst;
    OW.na();
  }
  const SOORT_KLEUR = { winst: 'geld', verlies: 'gezocht', fout: 'gezocht', info: 'messing' };
  function postvakHtml(gelezen) {
    const log = (w.S && w.S.log ? w.S.log.slice() : []).reverse();
    if (!log.length) return h`<div class="leeg"><span class="leeg__ico">${ico('bel')}</span><h3>Nog geen meldingen</h3><p>Wat er gebeurt terwijl je speelt, komt hier te staan.</p></div>`;
    const vandaag = OW.tijd.dag(nu()), gisteren = OW.tijd.dag(nu() - 864e5);
    const groepen = [];
    for (const r of log) {
      const dag = OW.tijd.dag(r.t);
      let g = groepen[groepen.length - 1];
      if (!g || g.dag !== dag) { g = { dag, rijen: [] }; groepen.push(g); }
      g.rijen.push(r);
    }
    const naam = d => (d === vandaag ? 'Vandaag' : d === gisteren ? 'Gisteren' : dagNaam(d));
    return h`<div class="postvak">${groepen.map(g => h`<h3 class="postvak__dag">${naam(g.dag)}</h3>
      <ul class="lijst lijst--lang postvak__lijst" role="list">${g.rijen.map(r => {
        const [titel, ...rest] = String(r.m).split('\n');
        const [s0, i0] = String(r.c || '').split(':');
        const soort = ICO[s0] ? s0 : 'info';
        return h`<li><div class="rij${r.t > gelezen ? ' is-nieuw' : ''}"><span class="rij__icoon rij__icoon--${SOORT_KLEUR[soort]}">${ico(/^[a-z-]{1,9}$/.test(i0 || "") ? i0 : ICO[soort])}</span>
          <span class="rij__tekst"><span class="rij__titel">${titel}</span>${rest.length ? h`<span class="rij__sub">${rest.join(' ')}</span>` : ''}</span>
          <span class="rij__meta"><span class="kleur-2">${OW.tijd.klok(r.t)}</span>${r.t > gelezen ? h`<span class="vh">, nieuw</span>` : ''}</span></div></li>`;
      })}</ul>`)}</div>`;
  }
  const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  function dagNaam(d) { const [, m, dd] = d.split('-').map(Number); return `${dd} ${MAANDEN[m - 1]}`; }

  OW.postvak = {
    open(opener) {
      const gelezen = gelezenTot();
      return OW.venster({
        titel: 'Meldingen', opener, klasse: 'blad--postvak',
        kop: ongelezen() ? h`<button type="button" class="knop knop--stil knop--klein" data-actie="schil-gelezen">Alles gelezen</button>` : '',
        inhoud: postvakHtml(gelezen),
        bijSluiten: markeerGelezen
      });
    },
    ongelezen
  };

  // ---------------------------------------------------------------- "Klaar voor je" en stippen: bronnen van andere pakketten
  const klaarBronnen = [], stipBronnen = [];
  OW.klaar = { meld(id, fn) { const b = { id, fn }; klaarBronnen.push(b); OW.na(false); return () => { const i = klaarBronnen.indexOf(b); if (i >= 0) klaarBronnen.splice(i, 1); OW.na(false); }; } };
  OW.stip = { meld(id, fn) { const b = { id, fn }; stipBronnen.push(b); OW.na(false); return () => { const i = stipBronnen.indexOf(b); if (i >= 0) stipBronnen.splice(i, 1); OW.na(false); }; } };
  function klaarLijst() {
    const uit = [];
    for (const b of klaarBronnen) { try { uit.push(...(b.fn() || [])); } catch (e) { OW.fout(e, 'klaar ' + b.id); } }
    return uit.slice(0, 3);
  }

  // ---------------------------------------------------------------- acties van de schil
  OW.actie('schil-postvak', (arg, el) => { OW.postvak.open(el); });
  OW.actie('schil-gelezen', (arg, el) => {
    markeerGelezen();
    const v = OW.venster.open;
    if (v) { OW.morph(v.doos, postvakHtml(gelezenTot()).html); if (el) el.remove(); v.el.querySelector('h2').focus(); }
  });
  OW.actie('schil-energie', (arg, el) => {
    const e = energieNu() || { e: 0, tank: 0 };
    const b = bron() || {};
    OW.venster({
      titel: 'Energie', opener: el,
      inhoud: h`<div class="stapel">
        <div><div class="meter__rij"><span>Energie</span><b>${e.e} van ${e.tank}</b></div><span class="meter meter--energie" aria-hidden="true"><i style="--w:${e.tank ? (e.e / e.tank).toFixed(3) : 0}"></i></span></div>
        <p>${e.volOm ? h`Je tank is vol om ${OW.tijd.klok(e.volOm)}.` : 'Je tank is vol.'}${typeof b.gezondheid === 'number' ? h` Gezondheid: ${b.gezondheid}%.` : ''}</p>
        <p class="kleur-2">${OW.uitleg ? OW.uitleg.BEGRIPPEN.energie.tekst.join(' ') : ''}</p></div>`,
      knoppen: [{ tekst: 'Trainen en bijkomen', soort: 'hoofd', doe: () => OW.ga('/game/jij/trainen') }]
    });
  });
  OW.actie('schil-gezocht', (arg, el) => {
    if (OW.gezocht && typeof OW.gezocht.open === 'function') { OW.gezocht.open(el); return; }
    const n = (bron() && bron().sterren) || 0;
    OW.venster({
      titel: 'Gezocht', opener: el,
      inhoud: h`<div class="stapel"><p class="cluster"><span class="sterren sterren--groot" data-n="${n}" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => h`<i class="${i <= n ? 'aan' : ''}"></i>`)}</span><b>${n} van 5: ${GEZOCHT[n]}</b></p>
        <p class="kleur-2">${OW.uitleg ? OW.uitleg.BEGRIPPEN.hitte.tekst.join(' ') : ''}</p></div>`,
      knoppen: [{ tekst: 'Sluiten', soort: 'stil' }]
    });
  });

  // ---------------------------------------------------------------- thema, tekstgrootte en beweging uit S.inst
  const mq = w.matchMedia ? w.matchMedia('(prefers-color-scheme: light)') : null;
  if (mq && mq.addEventListener) mq.addEventListener('change', () => OW.na(false));
  function themaBijwerken() {
    const i = (w.S && w.S.inst) || {};
    const html = document.documentElement;
    const thema = i.thema === 'dag' || (i.thema !== 'nacht' && mq && mq.matches) ? 'dag' : null;
    zetAttr(html, 'data-thema', thema);
    zetAttr(html, 'data-tekst', i.tekst === 'groot' ? 'groot' : null);
    zetAttr(html, 'data-beweging', i.beweging === 'minder' || i.beweging === 'uit' ? 'weinig' : null);
  }

  // ---------------------------------------------------------------- lege plekken: titel en een nette lege toestand
  const legePaden = new Map();                         // id → paden
  function legePagina(id, def) {
    legePaden.set(id, def.pad.slice());
    OW.pagina(id, def);
  }
  // een pagina die later een pad van een lege plek aanmeldt, neemt het over
  const paginaKern = OW.pagina;
  OW.pagina = function (id, def) {
    paginaKern(id, def);
    if (legePaden.has(id)) return;
    const neemt = new Set(Array.isArray(def.pad) ? def.pad : def.pad ? [def.pad] : []);
    for (const lid of legePaden.keys()) {
      const p = OW.router.paginas.get(lid);
      if (p) p.paden = p.paden.filter(x => !neemt.has(x));
    }
  };

  function leegHtml(titel, zin, icoon) {
    return h`<div class="stapel stapel--ruim">
      <header class="paginakop"><div><h1 tabindex="-1">${titel}</h1>${zin ? h`<p>${zin}</p>` : ''}</div></header>
      <section class="kaart leeg">
        <span class="leeg__ico">${ico(icoon)}</span>
        <h2 class="leeg__titel">Hier komt ${titel}</h2>
        <p>Dit deel van het spel is nog niet klaar. Tot die tijd kun je elders verder spelen.</p>
        <a class="knop" href="/game" data-nav>Naar Start</a>
      </section></div>`;
  }
  for (const p of PLEKKEN) {
    if (p.id === 'start') continue;
    const paden = p.sub.map(s => s[2]).concat(p.id === 'straat' ? ['/game/straat'] : p.id === 'geld' ? ['/game/geld'] : p.id === 'jij' ? ['/game/jij'] : []);
    legePagina('leeg-' + p.id, {
      pad: Array.from(new Set(paden)), titel: p.naam,
      bouw(root, ctx) {
        const s = p.sub.find(x => x[2] === ctx.pad) || (ctx.pad === p.wortel ? null : p.sub[0]);
        const titel = p.hub && ctx.pad === p.wortel ? p.naam : s ? s[1] : p.naam;
        document.title = titel + ' · Onderwereld';
        ctx.vak(root, () => ctx.pad, () => leegHtml(titel, p.zin, p.ico));
      }
    });
  }
  legePagina('leeg-bajes', {
    pad: [BAJES.pad], titel: BAJES.naam,
    bouw(root, ctx) { ctx.vak(root, () => 1, () => leegHtml(BAJES.naam, BAJES.zin, BAJES.ico)); }
  });

  // ---------------------------------------------------------------- bouwen en kijkers aanmelden
  let schil = null;
  let vorigeRang = null;

  function bouw() {
    const app = document.getElementById('app');
    const hud = document.getElementById('hud');
    if (!app || !hud) return false;
    schil = document.body;
    OW.morph(document.getElementById('zijbalk'), zijbalkHtml().html);
    OW.morph(hud, hudHtml().html);
    OW.morph(document.getElementById('tabbalk'), tabbalkHtml().html);
    OW.morph(document.getElementById('onderdelen'), onderdelenHtml().html);
    for (const el of document.querySelectorAll('[data-s]')) veld[el.getAttribute('data-s')] = el;
    stats.gebouwd++;
    hudHoogte(hud);

    // nogmaals tikken op de plek waar je al bent: naar het begin en bovenaan (advies 03-ui/01 regel 4)
    const opNav = e => {
      const a = e.target.closest && e.target.closest('a[data-plek]');
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.getAttribute('data-plek') !== huidigePlek || a.classList.contains('is-vast')) return;
      e.preventDefault();
      e.stopPropagation();
      const doel = PLEK[huidigePlek].wortel;
      if (!OW.router.huidig || OW.router.huidig.pad !== doel) OW.ga(doel);
      w.scrollTo(0, 0);
      OW.na(false);
    };
    document.getElementById('tabbalk').addEventListener('click', opNav);
    document.getElementById('zijbalk').addEventListener('click', opNav);

    // meldingen: sluitknop, vegen, pauze bij aanwijzen en focus; een tik elders haalt ze weg
    const doos = document.getElementById('meldingen');
    if (doos) {
      doos.addEventListener('click', e => {
        const k = e.target.closest('[data-melding-sluit]');
        const kaart = e.target.closest('.melding');
        const m = kaart && actief.find(x => x.el === kaart);
        if (k) { if (m) haalWeg(m); else if (kaart) kaart.remove(); pauze(false); return; }
        // de actieknop of Bekijken: de melding heeft zijn werk gedaan
        if (m && e.target.closest('.melding__knop')) setTimeout(() => haalWeg(m), 0);
      });
      // vegen: opzij of omlaag over een melding (begint op de sluitknop of de actieknop; de kaart zelf laat tikken door)
      let veeg = null;
      doos.addEventListener('pointerdown', e => {
        const kaart = e.target.closest('.melding');
        if (!kaart) return;
        veeg = { kaart, x: e.clientX, y: e.clientY, id: e.pointerId };
        try { e.target.setPointerCapture(e.pointerId); } catch (f) { /* zonder vangen werkt de tik gewoon */ }
      });
      doos.addEventListener('pointermove', e => {
        if (!veeg || e.pointerId !== veeg.id) return;
        const dx = e.clientX - veeg.x, dy = e.clientY - veeg.y;
        if (Math.abs(dx) > 8 || dy > 8) veeg.kaart.style.transform = `translate(${Math.round(dx)}px, ${Math.round(Math.max(0, dy))}px)`;
      });
      const veegEind = e => {
        if (!veeg || e.pointerId !== veeg.id) return;
        const dx = e.clientX - veeg.x, dy = e.clientY - veeg.y, kaart = veeg.kaart;
        veeg = null;
        kaart.style.transform = '';
        if (Math.abs(dx) > 48 || dy > 32) {
          const m = actief.find(x => x.el === kaart);
          if (m) haalWeg(m);
        }
      };
      doos.addEventListener('pointerup', veegEind);
      doos.addEventListener('pointercancel', veegEind);
      doos.addEventListener('pointerenter', () => pauze(true));
      doos.addEventListener('pointerleave', () => pauze(false));
      doos.addEventListener('focusin', () => pauze(true));
      doos.addEventListener('focusout', e => { if (!doos.contains(e.relatedTarget)) pauze(false); });
      OW.klik(e => { if (actief.length && !(e.target.closest && e.target.closest('#meldingen'))) veegWeg(); });
    }

    kijk('thema', () => { const i = (w.S && w.S.inst) || {}; return [i.thema, i.tekst, i.beweging, mq && mq.matches].join('|'); }, themaBijwerken);
    kijk('nav', () => [(OW.router.huidig && OW.router.huidig.pad) || '', !!celTot(), (rangStand() || { rang: 0 }).rang].join('|'), () => {
      navBijwerken();
      if (OW.uitleg && OW.uitleg.sluitWijzers) OW.uitleg.sluitWijzers();      // een wijzer hoort bij de pagina waar hij opkwam
      for (const el of schil.querySelectorAll('[data-huurmoord]')) el.hidden = (rangStand() || { rang: 0 }).rang < HUURMOORD_RANG;
    });
    kijk('bajes', () => celTot(), bajesBijwerken);
    kijk('stippen', () => { const s = []; for (const b of stipBronnen) { try { s.push(JSON.stringify(b.fn() || {})); } catch (e) { s.push('!'); } } return s.join('|') + '|' + !!celTot(); }, stippenBijwerken);

    // Geld in de kop: loopt zichtbaar op. Tijdens een minigame wacht de teller tot het spel dicht is (dan zie je hem
    // tellen); in een schermvullend casinospel is de kop niet te zien en springt het bedrag meteen (geen animatiebeelden).
    const casinoOpen = () => document.documentElement.classList.contains('in-casinospel');
    const inSpel = () => !!(w.MG && w.MG.bezig);
    kijk('zwart', () => [+tegoed().zwart || 0, inSpel()].join('|'), eerste => {
      const n = +tegoed().zwart || 0;
      const el = veld.zwart;
      const oud = typeof el.__naar === 'number' ? el.__naar : null;
      if (eerste || oud === null || casinoOpen()) { OW.teller.zet(el, n, geldTekst); return; }
      if (inSpel() || n === oud) return;
      OW.teller(el, n, { opmaak: geldTekst });
      // trede 1: "+€" zweeft op naast het bedrag
      if (n > oud && veld.plus) {
        const p = veld.plus;
        p.textContent = OW.geld.tekst(n - oud, { soort: 'bezit', teken: true, ruimte: 'krap' });
        p.classList.remove('is-op');
        w.requestAnimationFrame(() => p.classList.add('is-op'));
      }
    });
    kijk('bank', () => [+tegoed().bank || 0, inSpel()].join('|'), eerste => {
      const n = +tegoed().bank || 0;
      for (const el of [veld.bank, veld['bank-klein']]) {
        if (!el) continue;
        if (eerste || typeof el.__naar !== 'number' || casinoOpen()) OW.teller.zet(el, n, geldTekst);
        else if (!inSpel() && el.__naar !== n) OW.teller(el, n, { opmaak: geldTekst });
      }
    });
    kijk('rang', () => { const r = rangStand(); return r ? [r.rang, r.stap, Math.round(r.voortgang * 200)].join('|') : ''; }, eerste => {
      const r = rangStand();
      if (!r) return;
      zetAttr(veld.ring, 'stroke-dashoffset', (100 * (1 - r.voortgang)).toFixed(1));
      zetAttr(veld.ring, 'visibility', r.voortgang < 0.01 ? 'hidden' : null);   // geen losse stip bij nul
      zetTekst('rang', r.naam);
      zetTekst('portret-vh', `Jouw personage. ${r.naam}, stap ${r.stap} van 5, ${Math.round(r.voortgang * 100)} procent naar ${r.volgende}.`);
      if (!eerste && vorigeRang !== null && r.rang > vorigeRang) promotie(r, vorigeRang);
      vorigeRang = r.rang;
    });
    kijk('naam', () => (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || '', () => zetTekst('naam', (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || ''));
    // Naar de stad: zolang de Pixelstad dicht is (LID.STAD_OPENT) staat er de datum bij, daarna VIP voor wie geen lid is
    const stadOpent = () => { const L = OW.regels && OW.regels.lid; return (L && L.STAD_OPENT) || 0; };
    kijk('lid', () => [w.T ? w.T.tier : 0, nu() >= stadOpent()].join('|'), () => {
      // het portret krijgt de rand van je lidmaatschap (B4): VIP zilver, High roller goud
      const pr = veld.pop && veld.pop.closest('.hud__portret');
      if (pr) { const L = OW.regels && OW.regels.lid, tr = L && L.tier ? L.tier(w.T && w.T.tier) : 0; pr.setAttribute('data-lid', String({ vip: 1, hr: 2 }[tr] || 0)); }
      const el = veld['stad-chip'];
      if (!el) return;
      const t = stadOpent(), open = nu() >= t;
      if (!open) {
        const d = OW.tijd.delen(t);
        OW.morph(el, h`${d.d} ${MAANDEN[d.m - 1].slice(0, 3)}<span class="vh">, opent ${d.d} ${MAANDEN[d.m - 1]}</span>`.html);
        el.hidden = false;
        OW.wekker(t);
      } else {
        OW.morph(el, h`VIP<span class="vh">, voor leden</span>`.html);
        el.hidden = !!(w.T && w.T.tier);
      }
    });
    kijk('energie', () => { const e = energieNu(); return e ? [e.e, e.tank, e.volOm ? Math.round(e.volOm / 60000) : 0].join('|') : ''; }, () => {
      const e = energieNu();
      if (!e) return;
      zetTekst('energie', e.e);
      zetTekst('tank', e.tank);
      zetTekst('energie-vh', e.volOm ? `, vol om ${OW.tijd.klok(e.volOm)}` : ', je tank is vol');
      if (veld['energie-meter']) veld['energie-meter'].style.setProperty('--w', e.tank ? (e.e / e.tank).toFixed(3) : '0');
      if (e.volgende) OW.wekker(e.volgende);
    });
    kijk('gezond', () => { const b = bron(); return b && typeof b.gezondheid === 'number' && b.gezondheid < 60 ? b.gezondheid : ''; }, () => {
      const b = bron(), g = veld.gezond;
      const laag = b && typeof b.gezondheid === 'number' && b.gezondheid < 60;
      g.hidden = !laag;
      if (laag) zetTekst('gezond', `gezondheid ${b.gezondheid}%`);
    });
    kijk('sterren', () => (bron() && bron().sterren) || 0, () => {
      const n = Math.max(0, Math.min(5, (bron() && bron().sterren) || 0));
      zetAttr(veld.sterren, 'data-n', n);
      Array.from(veld.sterren.children).forEach((i, k) => i.classList.toggle('aan', k < n));
      zetTekst('gezocht-woord', GEZOCHT[n]);
      zetTekst('gezocht-vh', `Gezocht, ${n} van 5: ${GEZOCHT[n]}`);
      veld['gezocht-ico'].classList.toggle('kleur-gezocht', n > 0);
      veld['gezocht-ico'].classList.toggle('kleur-2', n === 0);
      document.getElementById('hud').classList.toggle('hud--heet', n >= 3);
    });
    // Doel: in de strook (telefoon) en in de HUD (computer). Op "Wie ben jij?" zonder personage nog niet: daar is het
    // enige doel die pagina zelf. De eerste keer dat het doel verandert (na je eerste klus), wijst een ballonnetje één
    // keer naar de strook, zodra er geen blad of spel meer open is.
    const zonderPersoon = () => !(w.S && w.S.profiel && w.S.profiel.char && Object.keys(w.S.profiel.char).length);
    const opWbj = () => /^\/game\/wie-ben-jij/.test((OW.router.huidig && OW.router.huidig.pad) || location.pathname);
    const doelNu = () => (zonderPersoon() && opWbj() ? null : OW.doel && OW.doel.volgend(w.S, w.T, nu()));
    let vorigDoel = null;
    kijk('doel', () => { const d = doelNu(); return d ? [d.id, d.tekst, d.sub, d.naar, d.tot || 0, d.voortgang == null ? '' : d.voortgang.toFixed(3)].join('|') : ''; }, () => {
      const d = doelNu();
      for (const el of [veld['doel-smal'], veld['doel-breed']]) {
        if (!el) continue;
        el.hidden = !d;
        if (!d) continue;
        zetAttr(el, 'href', d.naar);
        zetAttr(el, 'title', d.sub ? `${d.tekst}. ${d.sub}` : d.tekst);
        OW.morph(el, doelHtml(d));
        for (const t of el.querySelectorAll('[data-tot]')) OW.klok.aftellers.add(t);
      }
      if (d && d.tot) OW.wekker(d.tot);
      if (d && vorigDoel && vorigDoel !== d.id && !wijzer.gedaan) wijzer.wacht = true;
      if (d) vorigDoel = d.id;
    });
    const wijzer = { wacht: false, gedaan: false, later: 0 };
    kijk('doel-wijzer', () => [wijzer.wacht, !!document.querySelector('dialog[open]'), inSpel(), (OW.router.huidig && OW.router.huidig.pad) || ''].join('|'), () => {
      if (!wijzer.wacht || wijzer.gedaan || !OW.uitleg) return;
      if (OW.uitleg.gezien('mo')) { wijzer.gedaan = true; return; }
      // een blad dat net dichtgaat staat nog even open: kijk zo nog eens
      if (document.querySelector('dialog[open]') || inSpel()) { if (!wijzer.later) wijzer.later = setTimeout(() => { wijzer.later = 0; OW.na(false); }, 450); return; }
      const el = document.querySelector(w.matchMedia && w.matchMedia('(min-width: 1024px)').matches ? '.hud__doel' : '.doelstrook');
      const tk = OW.teksten && OW.teksten.eersteDag;
      if (!el || el.hidden || !tk || !tk.mo) return;
      wijzer.wacht = false;
      wijzer.gedaan = true;
      OW.naTekenen(() => OW.uitleg.wijzer('mo', el, tk.mo.wijzer, { klasse: 'wijzer--doel' }));
    });
    kijk('bel', () => [w.S && w.S.log ? w.S.log.length : 0, w.S && w.S.log && w.S.log.length ? w.S.log[w.S.log.length - 1].t : 0, gelezenTot()].join('|'), () => {
      const n = ongelezen();
      veld.badge.hidden = !n;
      zetTekst('badge', n > 9 ? '9+' : String(n));
      zetTekst('bel-vh', n ? `, ${n} nieuw` : '');
    });
    kijk('klaar', () => JSON.stringify(klaarLijst()), () => {
      const lijst = klaarLijst();
      const blok = veld.klaar.closest('section');
      blok.hidden = !lijst.length;
      OW.morph(veld.klaar, h`${lijst.map(k => h`<a href="${k.naar || '/game'}" data-nav data-k="${k.id}">${ico(k.ico || 'vink', 'ico kleur-' + (k.kleur === 'geld' ? 'geld' : 'messing'))}<span>${k.tekst}</span>${k.bedrag != null ? OW.ruw(OW.geld.html(k.bedrag, { soort: 'bezit', ruimte: 'krap' })) : ''}</a>`)}`.html);
    });
    kijk('portret', () => { const c = w.S && w.S.profiel && w.S.profiel.char; const k = kledingNu(); return (c ? JSON.stringify(c) : '') + '|' + (k ? JSON.stringify(k) : '') + '|' + (OW.leeftijd ? OW.leeftijd.trapNu() : ''); }, () => tekenPersoon(veld.pop, { beeld: OW.manPortret ? 'portret' : 'hoofd', maat: 48 }));
    kijk('dagdeel', () => (OW.tijd && OW.dagdeel ? OW.dagdeel() : ''), () => OW.klok.dagdeel && OW.klok.dagdeel.bijwerken());
    return true;
  }

  // --hud-h op <html> is de echte hoogte van de HUD die bovenin blijft staan (telefoon met doelstrook, computer één of twee
  // regels, 0 als hij meescrolt op een laag scherm). Plakkende kolommen en scroll-padding rekenen ermee (css/02-tokens.css
  // heeft de waarden tot deze meting). Alleen bij een andere maat; nooit op de klok.
  function hudHoogte(hud) {
    if (!w.ResizeObserver) return;
    const root = document.documentElement;
    let laatst = '';
    const meet = () => {
      const plakt = getComputedStyle(hud).position === 'sticky';
      const v = (plakt ? Math.ceil(hud.getBoundingClientRect().height) : 0) + 'px';
      if (v !== laatst) { laatst = v; root.style.setProperty('--hud-h', v); }
    };
    new w.ResizeObserver(meet).observe(hud);
    // de HUD kan van sticky naar meescrollen gaan zonder van maat te veranderen (scherm gedraaid, zoom)
    if (w.matchMedia) {
      const mq = w.matchMedia('(width < 1024px) and (height < 640px)');
      if (mq.addEventListener) mq.addEventListener('change', meet);
    }
  }

  function promotie(r, vorige) {
    const R = rangen();
    const ruw = R && R.RANGEN[r.rang] && R.RANGEN[r.rang].nieuw;
    const nieuw = OW.rangNieuw ? OW.rangNieuw(ruw) : ruw;      // zonder wat nog dicht is (paginas/start.js)
    // een trap ouder (vijf trappen over de rangen; besluit eigenaar 18 december): één rustige regel erbij
    const L = OW.leeftijd, ouder = L && vorige != null && L.trapVan(r.rang) > L.trapVan(vorige) ? L.zin(L.trapVan(r.rang)) : '';
    const tekst = [nieuw ? `Nieuw voor jou: ${nieuw}.` : '', ouder].filter(Boolean).join(' ');
    OW.meld({ soort: 'winst', titel: `Nieuwe rang: ${r.naam}`, tekst: nieuw ? `Nieuw voor jou: ${nieuw}` : ouder, ico: 'ster' });
    if ((w.MG && w.MG.bezig) || OW.venster.open) return;
    OW.moment({ kop: 'Nieuwe rang', titel: r.naam, tekst, knop: 'Verder', ouder: ouder ? { van: vorige, naar: r.rang } : null });
  }

  const schilApi = OW.schil = { PLEKKEN, plekVan, tekenPersoon, stats, kijkers, energieNu, bouw };
  schilApi.gebouwd = bouw();
})(globalThis);
