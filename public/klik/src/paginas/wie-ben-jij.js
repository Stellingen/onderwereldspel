/* paginas/wie-ben-jij.js (M1-24): het scherm "Wie ben jij?" en Mo's eerste dag in de doelstrook.
 *
 * Bronnen: ontwerp 03 §6 (de eerste vijf minuten), 01 §3.1, 06 §5.1 tot §5.5; adviezen 03-ui/09 §3.1 en §3.2,
 * 06-karakter/01 §3.2 tot §3.6, 01-spel/09 §3.1.
 *
 * Wat dit bestand doet:
 *  1. Bij het opstarten (dit bestand draait vóór kern/start.js): een account zonder personage dat /game opent, komt op
 *     /game/wie-ben-jij. Leest daarvoor alleen de opstartgegevens die al in de pagina staan (geen extra verzoek).
 *  2. De pagina: een grote pop, acht kant-en-klare personen (nr. 1 al gekozen, dus de hoofdknop werkt meteen), snelle keuzes
 *     voor huid, kapsel, haarkleur en baard, de straatnaam (al ingevuld met een vrije naam, gecontroleerd tijdens het typen),
 *     "Vorige persoon", "Nog 8 andere" en "Alles aanpassen": een uitbreiding met de keuzes die het model kent en de
 *     tekenaar laat zien (lijf, gezicht, haar, opmaak en kenmerken). De volledige maker met vijf tabs is van M3.
 *     De hoofdknop bewaart via POST /api/persoon (de server controleert personage en straatnaam) en gaat naar Start.
 *  3. Mo's eerste dag: één opdracht tegelijk in de doelstrook (OW.doel, prioriteit mo). De browser onthoudt alleen het
 *     nummer van de opdracht (S.profiel.gids); de server rekent uit wat er echt gebeurde (GET /api/eerste-dag), en dat
 *     vraagt de browser pas als T verandert (na een klus of training), nooit bij het opstarten.
 *
 * Snel reageren (06-karakter/01 §3.4): een tik zet de tegel meteen aan (click, alleen een attribuut; :active geeft al bij het indrukken een zichtbare druk); de pop wordt in
 * de taak na het volgende beeld getekend, zodat de tegel eerst op het scherm staat. Alleen de laatste tik telt; de oude
 * pop blijft staan tot de nieuwe klaar is (tekenen gebeurt in één taak op hetzelfde doek). Miniaturen komen uit een
 * wachtrij die per keer één tegel tekent, alleen als de browser niets anders te doen heeft en niet vlak na een tik.
 * Gemeten tijden staan in OW.wieBenJij.stats (tegel en pop, in ms vanaf de tik).
 *
 *   OW.eersteDag.opdracht()   {id, titel, zin, stap, van} van de opdracht van nu, of null
 *   OW.eersteDag.laatst       het laatste antwoord van GET /api/eerste-dag (of van POST /api/persoon)
 *   OW.eersteDag.vraag()      dat antwoord opnieuw ophalen
 *   OW.wieBenJij              {stats, st} voor tests
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const PAD = '/game/wie-ben-jij';
  const TK = () => (OW.teksten && OW.teksten.eersteDag) || null;
  const P = () => OW.Persoon;
  const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const heeftPersoon = stand => !!(isObj(stand) && isObj(stand.profiel) && isObj(stand.profiel.char) && Object.keys(stand.profiel.char).length);
  const nu = () => OW.nu();
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);

  // ---------------------------------------------------------------- 1. nieuw account: naar dit scherm
  (function omleiden() {
    try {
      const pad = location.pathname.replace(/\/+$/, '');
      if (pad !== '/game' || /^#\/?[a-z]/i.test(location.hash)) return;
      const el = document.getElementById('opstart');
      const d = el ? JSON.parse(el.textContent) : null;
      if (!d || !d.ik || heeftPersoon(d.stand)) return;
      history.replaceState({ pad: PAD }, '', PAD);
    } catch (e) { /* de opstart meldt zelf wat er mis is */ }
  })();

  // ---------------------------------------------------------------- 3. Mo's eerste dag
  const ED = OW.eersteDag = { laatst: null, bezig: false, sig: null, timer: 0, gemeld: false };

  ED.vraag = function () {
    if (ED.bezig || !OW.api) return Promise.resolve(ED.laatst);
    ED.bezig = true;
    return OW.api.get('/api/eerste-dag').then(d => { neemEersteDag(d); return d; }, () => ED.laatst)
      .finally(() => { ED.bezig = false; });
  };

  function neemEersteDag(d) {
    if (!isObj(d) || typeof d.stap !== 'number') return;
    const was = ED.laatst;
    ED.laatst = d;
    const S = w.S;
    if (S && S.profiel && d.persoon && (S.profiel.gids | 0) !== d.stap) {
      const klaarNu = d.klaar && (S.profiel.gids | 0) < d.stap && (S.profiel.gids | 0) >= 1;
      S.profiel.gids = d.stap;
      if (klaarNu && !ED.gemeld && was && OW.meld && TK()) { ED.gemeld = true; OW.meld({ soort: 'winst', titel: TK().mo.naam, tekst: TK().mo.klaar, ico: 'ster' }); }
      OW.na();
    } else OW.na(false);
  }

  function opdracht(S, T) {
    const tk = TK();
    if (!tk || !S || !S.profiel || !heeftPersoon(S)) return null;
    const lijst = tk.mo.opdrachten;
    // de server zegt welke opdracht op jouw rang kan (hertest punt 4); niets open: eerst de rang waarop het volgende opengaat
    const L = ED.laatst;
    if (L && L.persoon) {
      if (L.klaar) return null;
      const rang = T && T.tegoed ? +T.tegoed.rang : 0;
      if (L.opdracht) {
        const i = lijst.findIndex(x => x.id === L.opdracht);
        if (i >= 0 && !(lijst[i].id === 'rang1' && rang >= 1)) return Object.assign({ stap: i, van: lijst.length }, lijst[i]);
      } else if (L.wachtRang != null && rang < L.wachtRang) {
        const R = OW.regels && OW.regels.rangen && OW.regels.rangen.RANGEN[L.wachtRang];
        const naam = R ? R.naam : '';
        return { id: 'rang' + L.wachtRang, wacht: L.wachtRang, titel: tk.mo.wacht.titel(naam), zin: tk.mo.wacht.zin(naam), stap: L.stap, van: lijst.length };
      }
    }
    let stap = Math.max(1, S.profiel.gids | 0);
    if (ED.laatst && ED.laatst.persoon && ED.laatst.stap > stap) stap = ED.laatst.stap;
    // de rang ziet de browser zelf (T komt van de server)
    if (lijst[stap] && lijst[stap].id === 'rang1' && T && T.tegoed && +T.tegoed.rang >= 1) stap++;
    if (stap >= lijst.length) return null;
    return Object.assign({ stap, van: lijst.length }, lijst[stap]);
  }
  ED.opdracht = () => opdracht(w.S, w.T);

  // na een klus of training verandert T: dan pas vragen wat er klaar is (één verzoek, 600 ms na de laatste wijziging)
  function kijkNaarT(T) {
    const t = T && T.tegoed;
    const sig = t ? [t.xp, t.zwart, t.rang, JSON.stringify(T.wacht || {})].join('|') : '';
    // bij het laden één keer vragen wat er klaar is: wie in een andere browser speelde, ziet meteen de goede opdracht
    if (ED.sig === null) { ED.sig = sig; clearTimeout(ED.timer); ED.timer = setTimeout(() => ED.vraag(), 600); return; }
    if (sig === ED.sig) return;
    ED.sig = sig;
    clearTimeout(ED.timer);
    ED.timer = setTimeout(() => ED.vraag(), 600);
  }

  // de Mo-balk brengt je naar de plek van de opdracht (hertest punt 4)
  const NAAR = { klus1: '/game/straat/klussen', klus3: '/game/straat/klussen', rang1: '/game/straat/klussen', train1: '/game/jij/trainen',
    familie1: '/game/jij/familie', casino1: '/game/casino', bank1: '/game/geld/witwassen', kluis1: '/game/geld/bank', zaak1: '/game/geld/bezit' };
  ED.NAAR = NAAR;

  // na een handeling (lid worden, storten, een ronde spelen) opnieuw vragen wat er klaar is, zodat de balk niet blijft
  // vragen om iets wat je net deed (hertest punt 4); alleen zolang Mo nog opdrachten heeft
  if (OW.api && OW.api.naPost) OW.api.naPost(url => {
    if (!ED.laatst || ED.laatst.klaar || /\/api\/(eerste-dag|spel\/bewaar|persoon)/.test(url)) return;
    clearTimeout(ED.timer);
    ED.timer = setTimeout(() => ED.vraag(), 400);
  });
  if (OW.doel && OW.doel.meld) {
    OW.doel.meld(OW.doel.PRIO.mo, 'mo', (S, T) => {
      const o = opdracht(S, T);
      if (!o) return null;
      kijkNaarT(T);
      const tk = TK();
      let sub = tk.mo.van, voortgang = null;
      if (o.id === 'klus3' && ED.laatst) {
        const n = Math.min(ED.laatst.tellers.klussen, 3);
        sub = o.telt(n, 3);
        voortgang = n / 3;
      } else if ((o.id === 'rang1' || o.wacht) && OW.doel.rangDoel) {
        const d = OW.doel.rangDoel((T && T.tegoed && +T.tegoed.xp) || 0);
        sub = d.sub; voortgang = d.voortgang;
      }
      return { id: 'mo-' + o.id, tekst: o.titel, sub, voortgang, naar: o.wacht ? '/game/straat/klussen'
        : o.id === 'bank1' && T && T.tegoed && +T.tegoed.bank > 0 ? '/game/geld/bank' : (NAAR[o.id] || '/game') };
    });
  }

  // ---------------------------------------------------------------- 2. de pagina
  const stats = { tegel: [], pop: [], getekend: 0, miniaturen: 0, verzoekNaam: 0 };
  const MAX_STAPPEN = 50;
  const POP_H = { smal: 250, breed: 560 };     // gelijk aan --wbj-pop in css/40-schermen/wie-ben-jij.css
  const VB = { b: 64, h: 80 };                 // tegel van een voorbeeld (css-pixels)
  const KOP = 56;                              // tegel met een hoofd
  const SNEL = ['huid', 'kapsel', 'haarkleur', 'baard'];
  const BEDEKKING_KLEUREN = ['zwart', 'marine', 'grijs', 'room', 'bordeaux', 'flessengroen', 'mosterd', 'oudroze'];
  const KENMERK = { sproeten: { soort: 'sproeten', mate: 'licht' }, moedervlek: { soort: 'moedervlek', plek: 'wang' }, litteken: { soort: 'litteken', plek: 'wenkbrauw' } };
  const LIJF_KANT = () => (w.matchMedia && w.matchMedia('(min-width: 1024px)').matches ? 'breed' : 'smal');

  // De keuzes. soort: bol (kleur), hoofd (miniatuur van je eigen hoofd), lijf (heel), chip (woord).
  // waarden(p) mag van de persoon afhangen (kapsels van je figuur eerst, structuren die bij het kapsel passen).
  const KEUZES = {
    huid: { soort: 'bol', waarden: () => Object.keys(P().HUID), kleur: v => P().HUID[v].b, lees: p => p.huid, zet: (p, v) => { p.huid = v; } },
    kapsel: { soort: 'hoofd', beperkt: 12, waarden: p => P().kapselVolgorde(p.lijf.figuur), lees: p => p.haar.kapsel,
      zet: (p, v) => { p.haar.kapsel = v; if (!P().KAPSELS[v].texturen.includes(p.haar.textuur)) p.haar.textuur = P().KAPSELS[v].texturen[0]; } },
    haarkleur: { soort: 'bol', waarden: () => Object.keys(P().HAAR), kleur: v => P().HAAR[v].b, lees: p => p.haar.kleur, zet: (p, v) => { p.haar.kleur = v; p.haar.verf = null; } },
    baard: { soort: 'hoofd', waarden: () => P().BAARDEN, lees: p => p.haar.baard, zet: (p, v) => { p.haar.baard = v; }, alleen: p => p.lijf.figuur !== 'v' },
    figuur: { soort: 'chip', waarden: () => ['m', 'v', 'n'], lees: p => p.lijf.figuur, zet: (p, v) => { p.lijf.figuur = v; if (v === 'v') p.haar.baard = 'geen'; } },
    bouw: { soort: 'chip', waarden: () => ['smal', 'gemiddeld', 'stevig', 'breed'], lees: p => p.lijf.bouw, zet: (p, v) => { p.lijf.bouw = v; } },
    leeftijd: { soort: 'chip', waarden: () => [0, 1, 2, 3], lees: p => p.lijf.leeftijd, zet: (p, v) => { p.lijf.leeftijd = v; } },
    lengte: { soort: 'chip', waarden: () => [0, 1, 2, 3, 4], lees: p => p.lijf.lengte, zet: (p, v) => { p.lijf.lengte = v; } },
    gezicht: { soort: 'hoofd', waarden: () => Object.keys(P().GEZICHTEN), lees: p => p.gezicht.preset,
      zet: (p, v) => { Object.assign(p.gezicht, P().GEZICHTEN[v]); p.gezicht.preset = v; } },
    oogKleur: { soort: 'bol', waarden: () => Object.keys(P().OOG), kleur: v => P().OOG[v], lees: p => p.gezicht.oogKleur, zet: (p, v) => { p.gezicht.oogKleur = v; } },
    uitstraling: { soort: 'chip', waarden: () => ['rustig', 'vrolijk', 'koel', 'nors'], lees: p => p.gezicht.uitstraling, zet: (p, v) => { p.gezicht.uitstraling = v; } },
    textuur: { soort: 'chip', waarden: p => P().KAPSELS[p.haar.kapsel].texturen, lees: p => p.haar.textuur, zet: (p, v) => { p.haar.textuur = v; } },
    baardKleur: { soort: 'bol', waarden: () => ['haar'].concat(Object.keys(P().HAAR)), lees: p => p.haar.baardKleur, zet: (p, v) => { p.haar.baardKleur = v; },
      kleur: (v, p) => P().HAAR[v === 'haar' ? p.haar.kleur : v].b, alleen: p => p.lijf.figuur !== 'v' && p.haar.baard !== 'geen' },
    hoofdbedekking: { soort: 'chip', waarden: () => ['geen'].concat(P().HOOFDBEDEKKING), lees: p => (p.haar.hoofdbedekking ? p.haar.hoofdbedekking.soort : 'geen'),
      zet: (p, v) => { p.haar.hoofdbedekking = v === 'geen' ? null : { soort: v, kleur: (p.haar.hoofdbedekking && p.haar.hoofdbedekking.kleur) || 'zwart' }; } },
    bedekkingKleur: { soort: 'bol', waarden: () => BEDEKKING_KLEUREN, kleur: v => P().STOF[v].c, lees: p => (p.haar.hoofdbedekking ? p.haar.hoofdbedekking.kleur : null),
      zet: (p, v) => { if (p.haar.hoofdbedekking) p.haar.hoofdbedekking.kleur = v; }, alleen: p => !!p.haar.hoofdbedekking },
    lip: { soort: 'bol', waarden: () => Object.keys(P().LIP_NAAM), lees: p => p.gezicht.lip, zet: (p, v) => { p.gezicht.lip = v; },
      kleur: (v, p) => (v === 'l0' ? P().HUID[p.huid].lip : v === 'l1' ? P().HUID[p.huid].nude : P().LIP[v]) },
    oogschaduw: { soort: 'bol', waarden: () => ['geen'].concat(Object.keys(P().OOGSCHADUW)), lees: p => p.gezicht.makeup.oogschaduw || 'geen',
      zet: (p, v) => { p.gezicht.makeup.oogschaduw = v === 'geen' ? null : v; }, kleur: v => (v === 'geen' ? null : P().OOGSCHADUW[v]) },
    liner: { soort: 'chip', waarden: () => ['geen', 'dun', 'vleugel'], lees: p => p.gezicht.makeup.liner || 'geen', zet: (p, v) => { p.gezicht.makeup.liner = v === 'geen' ? null : v; } }
  };
  const DELEN = [
    ['lijf', ['figuur', 'bouw', 'leeftijd', 'lengte']],
    ['gezicht', ['gezicht', 'oogKleur', 'uitstraling']],
    ['haar', ['textuur', 'baardKleur', 'hoofdbedekking', 'bedekkingKleur']],
    ['opmaak', ['lip', 'oogschaduw', 'liner', 'kenmerken']]
  ];

  const kopie = p => JSON.parse(JSON.stringify(p));
  const naamVan = (groep, v) => {
    const n = TK().namen[groep];
    if (typeof n === 'function') return n(Object.keys(P().GEZICHTEN).indexOf(v) + 1);
    return (n && n[v]) || String(v);
  };
  const metWaarde = (p, groep, v) => { const q = kopie(p); KEUZES[groep].zet(q, v); return P().schoon(q); };
  const echteWaarde = (groep, p, s) => { const lijst = KEUZES[groep].waarden(p); for (const x of lijst) if (String(x) === s) return x; return null; };

  // een vrije naam bedenken ("Kees de Mol", "Stille Kees", "Kees van Zuid"); de server kiest zelf als hij toch bezet is
  function bedenkNaam(zaad) {
    const M = TK().namenMaker, r = P().stroom(zaad);
    for (let i = 0; i < 20; i++) {
      const vn = r.kies(M.voornamen), vorm = Math.floor(r() * 3);
      const n = vorm === 0 ? `${vn} de ${r.kies(M.dieren)}` : vorm === 1 ? `${r.kies(M.bijnamen)} ${vn}` : `${vn} ${r.kies(M.plekken)}`;
      if (n.length <= 16) return n;
    }
    return 'Kees de Mol';
  }
  const zaadNu = () => { const a = new Uint32Array(1); w.crypto.getRandomValues(a); return a[0]; };
  const NAAM_RE = /^\p{L}[\p{L}\p{N} '’-]{2,15}$/u;
  const naamVormOk = n => typeof n === 'string' && n === n.trim() && !/\s{2}/.test(n) && NAAM_RE.test(n);

  // acht nieuwe: minstens twee van elk figuur, huid verspreid over drie banden, geen kenmerken (06 §5.1)
  function andereAcht(zaad) {
    const Pp = P(), r = Pp.stroom(zaad);
    const figuren = ['m', 'm', 'v', 'v', 'n', 'n', r() < 0.5 ? 'm' : 'v', r() < 0.5 ? 'v' : 'm'];
    for (let i = figuren.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [figuren[i], figuren[j]] = [figuren[j], figuren[i]]; }
    const huid = Object.keys(Pp.HUID), banden = [huid.slice(0, 4), huid.slice(4, 8), huid.slice(8)];
    return figuren.map((f, i) => {
      const basis = Pp.maak({ figuur: f, huid: r.kies(banden[i % 3]) });
      const p = Pp.willekeurig(zaad + ':' + i, { basis, slotjes: ['figuur', 'huid', 'kenmerken'] });
      return Pp.schoon(Object.assign({}, p, { kenmerken: [], naam: null }));
    });
  }

  // ---------------------------------------------------------------- tekenen: pop en miniaturen
  function maakCache(max) {
    const m = new Map();
    return {
      geef(k) { const v = m.get(k); if (v) { m.delete(k); m.set(k, v); } return v; },
      zet(k, v) { m.set(k, v); while (m.size > max) { const [oud, d] = m.entries().next().value; m.delete(oud); if (d && d.width) { d.width = 1; d.height = 1; } } }
    };
  }
  const popCache = maakCache(12);
  const kleinCache = maakCache(160);
  const voorspelCache = maakCache(24);      // de pop met elke keuze uit het open paneel, vooraf in middelste detail
  const dpr = () => Math.min(2, Math.max(1, Math.round(w.devicePixelRatio || 1)));

  // een persoon als doek, uit de cache of meteen getekend (Persoon.beeldNu, canvasuitgang van de tekenaar)
  const cacheSleutel = (spec, o) => [spec.sleutel, o.beeld, o.maat, o.dpr, o.lod || ''].join('|');
  function doekVan(cache, spec, o) {
    const k = cacheSleutel(spec, o);
    let d = cache.geef(k);
    if (!d) { d = P().beeldNu(spec, o); cache.zet(k, d); }
    return d;
  }
  function plak(doel, bron) {
    const ctx = doel.getContext('2d');
    ctx.clearRect(0, 0, doel.width, doel.height);
    const s = Math.min(doel.width / bron.width, doel.height / bron.height);
    const bw = bron.width * s, bh = bron.height * s;
    ctx.drawImage(bron, (doel.width - bw) / 2, doel.height - bh, bw, bh);
  }

  // "eerst het beeld, dan het werk": de callback komt na het volgende tekenen van de browser
  const naBeeld = fn => w.requestAnimationFrame(() => setTimeout(fn, 0));
  const RUST_NA_TIK = 700;          // zo lang na een tik geen miniaturen of fijn tekenen (dat zijn taken van ±50 ms bij 4 × vertraagd)

  let st = null;          // toestand van de pagina zolang hij open is

  // De pop: eerst in middelste detail (half zo duur), daarna, als er even niets gebeurt, in vol detail op hetzelfde doek.
  // Staat het volle beeld al klaar (voorbeelden, terug naar een eerdere keuze), dan meteen dat.
  function popOpties(lod) { return { beeld: 'heel', maat: POP_H[LIJF_KANT()], dpr: dpr(), lod }; }
  function tekenPop(meteenFijn) {
    if (!st || !st.el.isConnected) return;
    st.popGepland = false;
    const spec = P().spec(st.persoon);
    if (spec.sleutel !== st.popSleutel) {
      const hoog = popOpties('hoog');
      const klaar = meteenFijn === true ? doekVan(popCache, spec, hoog) : popCache.geef(cacheSleutel(spec, hoog));
      const lod = klaar ? 'hoog' : 'midden';
      const mid = popOpties('midden');
      plak(st.pop, klaar || voorspelCache.geef(cacheSleutel(spec, mid)) || doekVan(popCache, spec, mid));
      st.popSleutel = spec.sleutel;
      st.popLod = lod;
      stats.getekend++;
    }
    const t0 = st.meetPop;
    st.meetPop = 0;
    if (t0) naBeeld(() => { stats.pop.push(Math.round(performance.now() - t0)); if (stats.pop.length > 200) stats.pop.shift(); });
    planMiniaturen();
  }
  function planPop(t0) {
    if (t0 && !st.meetPop) st.meetPop = t0;
    if (st.popGepland) return;
    st.popGepland = true;
    naBeeld(tekenPop);
  }
  function popFijn() {
    if (!st || st.popLod === 'hoog' || !st.popSleutel) return false;
    const spec = P().spec(st.persoon);
    if (spec.sleutel !== st.popSleutel) return false;
    plak(st.pop, doekVan(popCache, spec, popOpties('hoog')));
    st.popLod = 'hoog';
    return true;
  }

  // nagekomen werk (fijne pop, miniaturen, voorbeelden voorbereiden): één taak per keer, alleen als de browser rust heeft
  // en nooit vlak na een tik
  const rust = (fn) => (w.requestIdleCallback ? w.requestIdleCallback(fn, { timeout: 1000 }) : setTimeout(() => fn({ timeRemaining: () => 8, didTimeout: true }), 60));
  function planMiniaturen() {
    if (!st || st.miniGepland) return;
    st.miniGepland = true;
    rust(miniWerk);
  }
  function miniWerk() {
    if (!st || !st.el.isConnected) return;
    st.miniGepland = false;
    const wacht = st.rustTot - performance.now();
    if (wacht > 0) { st.miniGepland = true; setTimeout(() => rust(miniWerk), wacht); return; }
    if (popFijn()) { planMiniaturen(); return; }
    const t = volgendeMini();
    if (t) { tekenMini(t); planMiniaturen(); return; }
    if (st.warm < st.voorbeelden.length) {
      doekVan(popCache, P().spec(st.voorbeelden[st.warm++]), popOpties('hoog'));
      planMiniaturen();
      return;
    }
    if (voorspel()) planMiniaturen();
  }
  // Wat de speler waarschijnlijk hierna kiest: elke keuze in het open paneel (op de computer de vier snelle groepen), als
  // pop in middelste detail. Een tik daarop hoeft de pop dan alleen nog neer te zetten. Eén per rustmoment, 24 per persoon.
  function voorspel() {
    if (st.voorVersie !== st.versie) { st.voorVersie = st.versie; st.voorLijst = null; st.voorN = 0; }
    if (!st.voorLijst) {
      const groepen = LIJF_KANT() === 'smal' ? [st.paneel] : SNEL;
      st.voorLijst = [];
      for (const g of groepen) if (!KEUZES[g].alleen || KEUZES[g].alleen(st.persoon)) {
        for (const b of st.el.querySelectorAll(`[data-rij="${g}"] [role="radio"]`)) st.voorLijst.push([g, b.getAttribute('data-w')]);
      }
    }
    const mid = popOpties('midden');
    while (st.voorN < 24 && st.voorLijst.length) {
      const [g, v] = st.voorLijst.shift();
      const q = metKeuze(st.persoon, g, v);
      if (!q) continue;
      const spec = P().spec(q), k = cacheSleutel(spec, mid);
      if (voorspelCache.geef(k) || popCache.geef(cacheSleutel(spec, popOpties('hoog')))) continue;
      voorspelCache.zet(k, P().beeldNu(spec, mid));
      st.voorN++;
      return true;
    }
    return false;
  }
  // Sleutel van een miniatuur zonder de persoon telkens schoon te maken: per groep één keer per versie van de persoon
  // de sleutel van "de persoon zonder deze groep", plus de waarde van de tegel.
  function restSleutel(groep) {
    if (st.restVersie !== st.versie) { st.rest = {}; st.restVersie = st.versie; }
    if (!(groep in st.rest)) st.rest[groep] = P().sleutel(metWaarde(st.persoon, groep, KEUZES[groep].waarden(st.persoon)[0]));
    return st.rest[groep];
  }
  // de eerste zichtbare tegel waarvan het beeld niet meer klopt
  function volgendeMini() {
    const smal = LIJF_KANT() === 'smal';
    for (const el of st.el.querySelectorAll('canvas[data-mini]')) {
      if (el.closest('[hidden]') || (smal && el.closest('[data-dicht]'))) continue;
      const knop = el.parentElement, groep = knop.getAttribute('data-groep'), v = knop.getAttribute('data-w');
      const k = groep === 'voorbeeld' ? st.vbSleutels[+v] : restSleutel(groep) + '|' + v;
      if (el.__k !== k) return { el, groep, v, k };
    }
    return null;
  }
  function tekenMini(t) {
    const { el, groep, v, k } = t;
    let p, o;
    if (groep === 'voorbeeld') { p = st.voorbeelden[+v]; o = { beeld: 'heel', maat: VB.h, dpr: dpr(), lod: 'laag' }; }
    else { p = metWaarde(st.persoon, groep, echteWaarde(groep, st.persoon, v)); o = { beeld: 'hoofd', maat: KOP, dpr: dpr(), lod: 'midden' }; }
    const b = Math.round(el.clientWidth || +el.getAttribute('width')), hh = Math.round(el.clientHeight || +el.getAttribute('height'));
    if (el.width !== b * o.dpr) el.width = b * o.dpr;
    if (el.height !== hh * o.dpr) el.height = hh * o.dpr;
    plak(el, doekVan(kleinCache, P().spec(p), o));
    el.__k = k;
    el.classList.add('is-klaar');
    stats.miniaturen++;
  }

  // ---------------------------------------------------------------- html
  function tegelsHtml(groep, p) {
    const def = KEUZES[groep], tk = TK();
    let waarden = def.waarden(p);
    const huidig = def.lees(p);
    const alleKapsels = groep === 'kapsel' && st && st.alleKapsels;
    let meer = 0;
    if (def.beperkt && !alleKapsels && waarden.length > def.beperkt) {
      // de gekozen waarde blijft altijd zichtbaar
      const eerste = waarden.slice(0, def.beperkt);
      if (!eerste.includes(huidig)) eerste[def.beperkt - 1] = huidig;
      meer = waarden.length;
      waarden = eerste;
    }
    const iemand = waarden.some(v => v === huidig);
    const tegels = waarden.map((v, i) => {
      const aan = v === huidig, tab = aan || (!iemand && i === 0) ? '0' : '-1', naam = naamVan(groep, v);
      if (def.soort === 'bol') {
        const c = def.kleur(v, p);
        return h`<button type="button" role="radio" class="wbj__bol${c ? '' : ' wbj__bol--geen'}" data-groep="${groep}" data-w="${String(v)}" aria-checked="${aan ? 'true' : 'false'}" tabindex="${tab}"${c ? OW.ruw(` style="--c:${c}"`) : ''}><span class="vh">${naam}</span></button>`;
      }
      if (def.soort === 'hoofd') {
        return h`<button type="button" role="radio" class="wbj__tegel wbj__tegel--hoofd" data-groep="${groep}" data-w="${String(v)}" aria-checked="${aan ? 'true' : 'false'}" tabindex="${tab}"><canvas data-mini width="${KOP}" height="${KOP}" aria-hidden="true"></canvas><span class="vh">${naam}</span></button>`;
      }
      return h`<button type="button" role="radio" class="wbj__chip" data-groep="${groep}" data-w="${String(v)}" aria-checked="${aan ? 'true' : 'false'}" tabindex="${tab}">${naam}</button>`;
    });
    const meerKnop = meer ? h`<button type="button" class="wbj__meer" data-actie="wbj-kapsels">${tk.meerKapsels(meer)}</button>` : '';
    return h`${tegels}${meerKnop}`;
  }

  function groepHtml(groep, p, extraKlasse) {
    const tk = TK(), def = KEUZES[groep];
    const zichtbaar = !def.alleen || def.alleen(p);
    return h`<div class="wbj__groep ${extraKlasse || ''}" data-groep-vak="${groep}"${zichtbaar ? '' : OW.ruw(' hidden')}>
      <p class="wbj__groepkop" id="wbj-k-${groep}"><span>${tk.groepen[groep]}</span> <b data-naam="${groep}">${def.lees(p) == null ? '' : naamVan(groep, def.lees(p))}</b></p>
      <div role="radiogroup" class="wbj__tegels wbj__tegels--${def.soort}" aria-labelledby="wbj-k-${groep}" data-rij="${groep}">${tegelsHtml(groep, p)}</div></div>`;
  }

  function kenmerkenHtml(p) {
    const tk = TK();
    return h`<div class="wbj__groep" data-groep-vak="kenmerken"><p class="wbj__groepkop"><span>${tk.groepen.kenmerken}</span></p>
      <div class="wbj__tegels wbj__tegels--chip">${Object.keys(KENMERK).map(k => h`<button type="button" class="wbj__chip" data-kenmerk="${k}" aria-pressed="${p.kenmerken.some(x => x.soort === k) ? 'true' : 'false'}">${tk.namen.kenmerken[k]}</button>`)}</div></div>`;
  }

  function vbHtml() {
    const tk = TK(), sl = P().sleutel(st.persoon);
    const iemand = st.vbSleutels.includes(sl);
    return h`${st.voorbeelden.map((v, i) => {
      const aan = st.vbSleutels[i] === sl;
      return h`<button type="button" role="radio" class="wbj__tegel wbj__tegel--vb" data-groep="voorbeeld" data-w="${String(i)}" aria-checked="${aan ? 'true' : 'false'}" tabindex="${aan || (!iemand && i === 0) ? '0' : '-1'}"><canvas data-mini width="${VB.b}" height="${VB.h}" aria-hidden="true"></canvas><span class="vh">${tk.voorbeeld(i + 1)}</span></button>`;
    })}`;
  }

  function gratisTekst() {
    const tk = TK(), tot = st.gratisTot;
    if (!tot) return '';
    if (tot <= nu()) return tk.gratisVoorbij;
    const T = OW.tijd, a = T.delen(nu()), b = T.delen(tot);
    const zelfde = a.j === b.j && a.m === b.m && a.d === b.d;
    return tk.gratisTot(zelfde ? tk.vandaag(T.klok(tot)) : tk.morgen(T.klok(tot)));
  }

  function paginaHtml() {
    const tk = TK(), p = st.persoon;
    const snel = SNEL.map((g, i) => h`<button type="button" role="tab" class="tab wbj__tab" id="wbj-t-${g}" data-tab="${g}" aria-controls="wbj-p-${g}" aria-selected="${st.paneel === g ? 'true' : 'false'}" tabindex="${st.paneel === g ? '0' : '-1'}"${g === 'baard' && !KEUZES.baard.alleen(p) ? OW.ruw(' hidden') : ''}>${tk.groepen[g]}</button>`);
    const panelen = SNEL.map(g => h`<div role="tabpanel" class="wbj__paneel" id="wbj-p-${g}" aria-labelledby="wbj-t-${g}" data-paneel="${g}"${st.paneel === g ? '' : OW.ruw(' data-dicht')}>${groepHtml(g, p)}</div>`);
    return h`<div class="wbj" data-wbj>
      <header class="paginakop wbj__kop">
        <div><h1 tabindex="-1">${tk.titel}</h1><p>${tk.zin}</p></div>
        <div class="wbj__kopknoppen">
          <button type="button" class="knop knop--klein" data-actie="wbj-vorige" data-s="vorige"${st.geschiedenis.length ? '' : OW.ruw(' aria-disabled="true"')}>${ico('pijl-l')}<span>${tk.vorige}</span></button>
          <button type="button" class="knop knop--klein" data-actie="wbj-andere">${ico('draai')}<span>${tk.andere}</span></button>
        </div>
      </header>
      <figure class="wbj__podium">
        <canvas class="wbj__pop" data-pop role="img" aria-label="${tk.pop(st.naam.waarde)}"></canvas>
        <figcaption class="wbj__naambord" data-s="naambord">${st.naam.waarde}</figcaption>
      </figure>
      <section class="wbj__voorbeelden" aria-labelledby="wbj-vb-t">
        <p class="wbj__groepkop" id="wbj-vb-t"><span>${tk.voorbeelden}</span></p>
        <div role="radiogroup" class="wbj__tegels wbj__tegels--vb" aria-labelledby="wbj-vb-t" data-rij="voorbeeld">${vbHtml()}</div>
      </section>
      <section class="wbj__keuzes">
        <div role="tablist" class="tabs wbj__tabs" aria-label="${tk.titel}">${snel}</div>
        ${panelen}
      </section>
      <div class="wbj__naam veld" data-s="naamveld">
        <label class="veld__label" for="wbj-naam">${tk.naam.label}</label>
        <div class="wbj__naamrij">
          <input class="invoer" id="wbj-naam" name="straatnaam" autocomplete="off" autocapitalize="words" spellcheck="false" maxlength="16" value="${st.naam.waarde}" aria-describedby="wbj-naam-s">
          <button type="button" class="knop knop--icoon" data-actie="wbj-naam-nieuw" title="${tk.naam.nieuw}">${ico('draai')}<span class="vh">${tk.naam.nieuw}</span></button>
        </div>
        <div class="wbj__naamstatus" id="wbj-naam-s" data-s="naamstatus">${naamStatusHtml()}</div>
      </div>
      <button type="button" class="knop knop--breed wbj__allesknop" data-actie="wbj-alles" aria-expanded="${st.alles ? 'true' : 'false'}" aria-controls="wbj-alles">${ico(st.alles ? 'min' : 'plus')}<span>${st.alles ? tk.minder : tk.alles}</span></button>
      <section class="wbj__alles" id="wbj-alles" aria-label="${tk.alles}"${st.alles ? '' : OW.ruw(' hidden')}>${allesHtml()}</section>
      <div class="wbj__actie">
        <button type="button" class="knop knop--hoofd knop--groot knop--breed" data-actie="wbj-opslaan">${st.nieuw ? tk.hoofdknop : tk.opslaan}</button>
        <p class="wbj__gratis" data-s="gratis">${gratisTekst()}</p>
      </div>
    </div>`;
  }

  function allesHtml() {
    const tk = TK(), p = st.persoon;
    return h`${DELEN.map(([deel, groepen]) => h`<div class="wbj__deel"><h2 class="wbj__deelkop">${tk.delen[deel]}</h2>
      ${groepen.map(g => (g === 'kenmerken' ? kenmerkenHtml(p) : groepHtml(g, p)))}</div>`)}`;
  }

  function naamStatusHtml() {
    const tk = TK(), n = st.naam;
    if (n.status === 'bezig') return h`<p class="wbj__status">${tk.naam.controleren}</p>`;
    if (n.status === 'vrij') return h`<p class="wbj__status wbj__status--goed">${ico('vink')}<span>${tk.naam.vrij}</span></p>`;
    if (n.status === 'eigen') return h`<p class="wbj__status wbj__status--goed">${ico('vink')}<span>${tk.naam.eigen}</span></p>`;
    if (n.status && tk.naam[n.status]) {
      return h`<p class="wbj__status wbj__status--fout">${ico('info')}<span>${tk.naam[n.status]}</span></p>
        ${n.voorstel && n.voorstel.length ? h`<div class="wbj__voorstel">${n.voorstel.map(v => h`<button type="button" class="wbj__chip" data-actie="wbj-voorstel" data-arg="${v}">${v}</button>`)}</div>` : ''}`;
    }
    return h`<p class="wbj__status">${tk.naam.hulp}</p>`;
  }

  // ---------------------------------------------------------------- bijwerken zonder opnieuw te bouwen
  const veld = s => st.el.querySelector(`[data-s="${s}"]`);

  function zetGekozen(groep, waarde) {
    const rij = st.el.querySelectorAll(`[data-rij="${groep}"] [role="radio"]`);
    for (const b of rij) {
      const aan = b.getAttribute('data-w') === String(waarde);
      if ((b.getAttribute('aria-checked') === 'true') !== aan) b.setAttribute('aria-checked', aan ? 'true' : 'false');
    }
  }

  // alles wat van de persoon afhangt: gekozen tegels, namen, groepen die verschijnen of andere waarden krijgen
  function werkBij(vorige) {
    const p = st.persoon;
    for (const groep of Object.keys(KEUZES)) {
      const def = KEUZES[groep];
      const vak = st.el.querySelector(`[data-groep-vak="${groep}"]`);
      if (!vak) continue;
      const v = def.lees(p);
      const sig = groep + ':' + def.waarden(p).join(',') + (groep === 'kapsel' ? '|' + st.alleKapsels : '') + (def.soort === 'bol' && (groep === 'lip' || groep === 'baardKleur') ? '|' + p.huid + p.haar.kleur : '');
      const zichtbaar = !def.alleen || def.alleen(p);
      if (vak.hidden === zichtbaar) vak.hidden = !zichtbaar;
      if (vak.__sig !== undefined && vak.__sig !== sig) {
        const rij = vak.querySelector('[data-rij]');
        const focus = rij.contains(document.activeElement);
        OW.morph(rij, tegelsHtml(groep, p).html);
        // morph haalt `is-klaar` weg (de miniatuur wordt onzichtbaar) of laat het beeld van de vorige tegel staan: opnieuw tekenen
        for (const c of rij.querySelectorAll('canvas[data-mini]')) c.__k = null;
        if (focus) { const f = rij.querySelector('[tabindex="0"]'); if (f) f.focus({ preventScroll: true }); }
      } else zetGekozen(groep, v);
      vak.__sig = sig;
      const naam = vak.querySelector(`[data-naam="${groep}"]`);
      const tekst = v == null ? '' : naamVan(groep, v);
      if (naam && naam.textContent !== tekst) naam.textContent = tekst;
      // roving: de gekozen tegel is de tabstop
      const rij = vak.querySelector('[data-rij]');
      const aan = rij.querySelector('[aria-checked="true"]') || rij.querySelector('[role="radio"]');
      for (const b of rij.querySelectorAll('[role="radio"]')) { const t = b === aan ? '0' : '-1'; if (b.getAttribute('tabindex') !== t) b.setAttribute('tabindex', t); }
    }
    for (const b of st.el.querySelectorAll('[data-kenmerk]')) {
      const aan = p.kenmerken.some(x => x.soort === b.getAttribute('data-kenmerk')) ? 'true' : 'false';
      if (b.getAttribute('aria-pressed') !== aan) b.setAttribute('aria-pressed', aan);
    }
    // voorbeeld: aan als de persoon er precies een is
    const sl = P().sleutel(p);
    const i = st.vbSleutels.indexOf(sl);
    zetGekozen('voorbeeld', i);
    const vbRij = st.el.querySelector('[data-rij="voorbeeld"]');
    const vbAan = vbRij.querySelector('[aria-checked="true"]') || vbRij.querySelector('[role="radio"]');
    for (const b of vbRij.querySelectorAll('[role="radio"]')) b.setAttribute('tabindex', b === vbAan ? '0' : '-1');
    // baard-tab alleen bij figuur m en n
    const bt = st.el.querySelector('[data-tab="baard"]');
    const baardMag = KEUZES.baard.alleen(p);
    if (bt.hidden === baardMag) bt.hidden = !baardMag;
    if (!baardMag && st.paneel === 'baard') kiesPaneel('huid');
    const vk = veld('vorige');
    if (st.geschiedenis.length) vk.removeAttribute('aria-disabled'); else vk.setAttribute('aria-disabled', 'true');
    if (vorige !== undefined) planPop();
  }

  // een nieuwe persoon: versie omhoog (miniaturen kijken daarnaar) en in de geschiedenis
  function zetPersoon(nieuw, t0) {
    st.geschiedenis.push(st.persoon);
    if (st.geschiedenis.length > MAX_STAPPEN) st.geschiedenis.shift();
    st.persoon = nieuw;
    st.versie++;
    if (!st.meetPop) st.meetPop = t0 || performance.now();
  }

  function kiesPaneel(g) {
    st.paneel = g;
    st.voorLijst = null;
    st.rustTot = performance.now() + RUST_NA_TIK;
    for (const t of st.el.querySelectorAll('[data-tab]')) {
      const aan = t.getAttribute('data-tab') === g;
      t.setAttribute('aria-selected', aan ? 'true' : 'false');
      t.setAttribute('tabindex', aan ? '0' : '-1');
    }
    for (const pn of st.el.querySelectorAll('[data-paneel]')) pn.toggleAttribute('data-dicht', pn.getAttribute('data-paneel') !== g);
    planMiniaturen();
  }

  // ---------------------------------------------------------------- keuzes maken
  // geeft de nieuwe persoon, of null als er niets verandert
  function metKeuze(p, groep, s) {
    let nieuw;
    if (groep === 'voorbeeld') nieuw = st.voorbeelden[+s];
    else {
      const v = echteWaarde(groep, p, s);
      if (v === null || KEUZES[groep].lees(p) === v) return null;
      nieuw = metWaarde(p, groep, v);
    }
    return nieuw && P().sleutel(nieuw) !== P().sleutel(p) ? nieuw : null;
  }

  function zetKenmerk(k) {
    const p = kopie(st.persoon);
    const i = p.kenmerken.findIndex(x => x.soort === k);
    if (i >= 0) p.kenmerken.splice(i, 1); else p.kenmerken.push(Object.assign({}, KENMERK[k]));
    st.rustTot = performance.now() + RUST_NA_TIK;
    zetPersoon(P().schoon(p));
    werkBij(true);
  }

  // Tegel meteen aan (dezelfde handler, alleen een attribuut). De keuze zelf, het bijwerken van de rest en de pop komen in
  // de taak na het volgende beeld; tikken die eerder binnenkomen, gaan in dezelfde ronde mee en alleen het eindresultaat
  // wordt getekend.
  function tikTegel(b, t0) {
    const groep = b.getAttribute('data-groep'), v = b.getAttribute('data-w');
    zetGekozen(groep, v);
    st.rustTot = performance.now() + RUST_NA_TIK;
    naBeeld(() => { stats.tegel.push(Math.round(performance.now() - t0)); if (stats.tegel.length > 200) stats.tegel.shift(); });
    st.wacht.push([groep, v]);
    if (!st.meetPop) st.meetPop = t0;
    if (st.verwerkGepland) return;
    st.verwerkGepland = true;
    naBeeld(verwerk);
  }
  function verwerk() {
    if (!st || !st.el.isConnected) return;
    st.verwerkGepland = false;
    const lijst = st.wacht.splice(0);
    let p = st.persoon, anders = false;
    for (const [groep, v] of lijst) { const n = metKeuze(p, groep, v); if (n) { p = n; anders = true; } }
    if (anders) { const t0 = st.meetPop; st.meetPop = 0; zetPersoon(p, t0); }
    werkBij();
    tekenPop();
  }

  // ---------------------------------------------------------------- straatnaam
  function zetNaamStatus(status, voorstel) {
    st.naam.status = status;
    st.naam.voorstel = voorstel || [];
    OW.morph(veld('naamstatus'), naamStatusHtml().html);
    const vv = veld('naamveld');
    vv.classList.toggle('is-fout', !!status && status !== 'vrij' && status !== 'eigen' && status !== 'bezig');
    const inp = st.el.querySelector('#wbj-naam');
    if (vv.classList.contains('is-fout')) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid');
  }
  function zetNaam(n, auto) {
    st.naam.waarde = n;
    st.naam.auto = !!auto;
    const inp = st.el.querySelector('#wbj-naam');
    if (inp.value !== n) inp.value = n;
    naamBord();
  }
  function naamBord() {
    const b = veld('naambord'), n = st.naam.waarde.trim();
    if (b.textContent !== n) b.textContent = n;
    st.pop.setAttribute('aria-label', TK().pop(n));
  }
  function naamGetypt() {
    st.naam.waarde = st.el.querySelector('#wbj-naam').value;
    st.naam.auto = false;
    naamBord();
    clearTimeout(st.naamTimer);
    const n = st.naam.waarde.trim();
    if (!naamVormOk(n)) { zetNaamStatus(n.length ? 'vorm' : null); return; }
    if (st.eigenNaam && n.toLowerCase() === st.eigenNaam.toLowerCase()) { zetNaamStatus('eigen'); return; }
    st.naamTimer = setTimeout(() => controleerNaam(n), 350);
  }
  async function controleerNaam(n) {
    if (!st || !st.el.isConnected) return;
    zetNaamStatus('bezig');
    stats.verzoekNaam++;
    let a;
    try { a = await OW.api.get('/api/straatnaam?n=' + encodeURIComponent(n)); } catch (e) {
      if (!st || st.naam.waarde.trim() !== n) return;
      zetNaamStatus(e.code === 'te_vaak' ? 'teVaak' : null);
      return;
    }
    if (!st || !st.el.isConnected || st.naam.waarde.trim() !== n) return;     // alleen het laatste antwoord telt
    if (a.vrij) zetNaamStatus(a.eigen ? 'eigen' : 'vrij');
    else zetNaamStatus(a.reden, a.voorstel);
    if (OW.zeg) OW.zeg(a.vrij ? TK().naam.vrij : TK().naam[a.reden] || '');
  }

  // ---------------------------------------------------------------- opslaan
  async function opslaan(arg, knop) {
    const tk = TK();
    const n = st.naam.waarde.trim();
    if (!st.naam.auto && !naamVormOk(n)) { zetNaamStatus('vorm'); st.el.querySelector('#wbj-naam').focus(); return; }
    let a;
    try {
      a = await OW.api.post('/api/persoon', { persoon: st.persoon, straatnaam: n, naam_auto: !!st.naam.auto });
    } catch (e) {
      if (e && e.lijf && ['bezet', 'ongepast', 'gereserveerd', 'vorm'].includes(e.code)) {
        zetNaamStatus(e.code, e.lijf.voorstel);
        st.el.querySelector('#wbj-naam').focus();
        return;
      }
      throw e;            // kern/actie.js toont de tekst van de server
    }
    const S = w.S;
    const eerste = !heeftPersoon(S);
    S.profiel.char = a.stand.profiel.char;
    S.profiel.gids = Math.max(S.profiel.gids | 0, a.stand.profiel.gids | 0);
    // de server heeft nu deze stand met deze rev; wat de browser verder anders heeft, stuurt kern/bewaar.js zelf na
    OW.bewaar.zetRev(a.rev, JSON.stringify(a.stand));
    if (OW.opstart && OW.opstart.ik) OW.opstart.ik.straatnaam = a.straatnaam;
    st.eigenNaam = a.straatnaam;
    st.gratisTot = a.gratis_tot;
    if (a.eerste_dag) neemEersteDag(a.eerste_dag);
    OW.na();
    if (a.gekozen_naam && OW.meld) OW.meld({ soort: 'info', titel: tk.naam.opnieuwGekozen(a.straatnaam) });
    if (eerste || st.nieuw) {
      if (knop) knop.removeAttribute('aria-busy');
      OW.ga('/game');
      // Start zegt in één kaart wat nu: de eerste klus. Geen melding erover heen, alleen voorlezen.
      if (OW.zeg) OW.zeg(tk.opgeslagen);
      // De wijzer naar Mo's opdracht in de doelstrook komt van de schil, op het moment dat er een nieuwe opdracht staat
      // (na de eerste klus); hier zou hij over de groet van Start vallen.
    } else {
      zetNaam(a.straatnaam, false);
      zetNaamStatus('eigen');
      OW.morph(veld('gratis'), h`${gratisTekst()}`.html);
      if (OW.meld) OW.meld({ soort: 'winst', titel: tk.bewaard });
    }
  }

  // ---------------------------------------------------------------- invoer (click en keydown met e.code; pointerdown is
  // van de minigames). Een veeg door een rij geeft geen click, dus kiest niets.
  function koppel(el) {
    el.addEventListener('click', e => {
      const b = e.target.closest('[role="radio"][data-groep]');
      if (b && el.contains(b)) { tikTegel(b, e.timeStamp); return; }
      const tab = e.target.closest('[data-tab]');
      if (tab) { kiesPaneel(tab.getAttribute('data-tab')); return; }
      const km = e.target.closest('[data-kenmerk]');
      if (km) zetKenmerk(km.getAttribute('data-kenmerk'));
    });
    el.addEventListener('keydown', e => {
      const b = e.target.closest && e.target.closest('[role="radio"][data-groep], [role="tab"][data-tab]');
      if (!b) {
        if (e.code === 'Escape' && e.target.id !== 'wbj-naam' && !document.querySelector('dialog[open]')) { e.preventDefault(); OW.doe('wbj-opslaan'); }
        return;
      }
      const rij = b.parentElement;
      const alle = [...rij.querySelectorAll(b.getAttribute('role') === 'tab' ? '[role="tab"]:not([hidden])' : '[role="radio"]')];
      let i = alle.indexOf(b);
      const stap = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code];
      let doel = null;
      if (stap) doel = alle[(i + stap + alle.length) % alle.length];
      else if (e.code === 'Home') doel = alle[0];
      else if (e.code === 'End') doel = alle[alle.length - 1];
      else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') doel = b;
      if (!doel) return;
      e.preventDefault();
      if (doel.getAttribute('role') === 'tab') { kiesPaneel(doel.getAttribute('data-tab')); doel.focus(); return; }
      for (const x of alle) x.setAttribute('tabindex', x === doel ? '0' : '-1');
      doel.focus();
      tikTegel(doel, e.timeStamp);
    });
    el.addEventListener('input', e => { if (e.target.id === 'wbj-naam') naamGetypt(); });
  }

  // ---------------------------------------------------------------- de pagina aanmelden
  OW.pagina('wie-ben-jij', {
    pad: PAD, titel: 'Wie ben jij?',
    bouw(root, p) {
      const tk = TK();
      if (!tk || !P()) { OW.fout(new Error('wie-ben-jij: teksten of personage ontbreken'), 'wie-ben-jij'); return; }
      const S = w.S;
      const nieuw = !heeftPersoon(S);
      const persoon = nieuw ? P().VOORBEELDEN[0] : P().schoon(S.profiel.char);
      const eigen = (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || '';
      st = {
        el: null, pop: null, persoon, nieuw, geschiedenis: [], voorbeelden: P().VOORBEELDEN.slice(), paneel: 'huid', alles: false,
        alleKapsels: false, popSleutel: null, popLod: null, popGepland: false, meetPop: 0, miniGepland: false, rustTot: 0, naamTimer: 0,
        versie: 0, rest: {}, restVersie: -1, voorVersie: -1, voorLijst: null, voorN: 0, wacht: [], verwerkGepland: false, warm: 0, vbSleutels: P().VOORBEELDEN.map(v => P().sleutel(v)),
        eigenNaam: eigen, gratisTot: nieuw ? nu() + 24 * 3600 * 1000 : null,
        naam: nieuw ? { waarde: bedenkNaam(zaadNu()), auto: true, status: null, voorstel: [] } : { waarde: eigen, auto: false, status: 'eigen', voorstel: [] }
      };
      const doos = document.createElement('div');
      OW.morph(doos, paginaHtml().html);
      const el = doos.firstElementChild;
      root.append(el);
      st.el = el;
      st.pop = el.querySelector('[data-pop]');
      // het doek krijgt zijn maat één keer (en bij een andere breedte van het scherm): css-maat × dpr
      const zetMaat = () => {
        const kant = LIJF_KANT(), hh = POP_H[kant];
        const l = P().lijst(P().spec(st.persoon), { beeld: 'heel', maat: hh });
        const bb = Math.round(hh * l.vb[2] / l.vb[3]);
        st.pop.style.setProperty('--pop-b', bb + 'px');
        st.pop.width = bb * dpr(); st.pop.height = hh * dpr();
        st.popSleutel = null;
      };
      zetMaat();
      const mq = w.matchMedia ? w.matchMedia('(min-width: 1024px)') : null;
      if (mq) {
        const wissel = () => { if (!st || !el.isConnected) { mq.removeEventListener('change', wissel); return; } zetMaat(); tekenPop(true); };
        mq.addEventListener('change', wissel);
      }
      for (const vak of el.querySelectorAll('[data-groep-vak]')) vak.__sig = undefined;
      werkBij();
      koppel(el);
      tekenPop(true);             // de eerste pop meteen, in vol detail (geen tik om op te wachten)
      st.rustTot = performance.now() + 1200;   // eerst de pagina laten zien, daarna pas miniaturen
      // een nieuwe speler: het spel van de eerste klus alvast laden (paginas/straat-klussen.js), zodat het na Start
      // meteen begint
      // meteen, op een rustig moment (niet midden in het kiezen: dan wacht het tot je even niets tikt)
      if (nieuw && OW.klussen && OW.klussen.laadMg) {
        const laad = () => { if (!st || !el.isConnected) return; if (performance.now() < st.rustTot) { setTimeout(laad, 1000); return; } OW.klussen.laadMg(); };
        setTimeout(laad, 1500);
      }
      // wie terugkomt: tot wanneer gratis veranderen kan, en wat Mo nog wil
      if (!nieuw) ED.vraag().then(d => { if (d && st && el.isConnected) { st.gratisTot = d.gratis_tot; OW.morph(veld('gratis'), h`${gratisTekst()}`.html); } });

      p.actie('wbj-opslaan', opslaan);
      p.actie('wbj-vorige', () => {
        if (!st.geschiedenis.length) { if (OW.zeg) OW.zeg(TK().vorigeLeeg); return; }
        st.persoon = st.geschiedenis.pop();
        st.versie++;
        st.meetPop = performance.now();
        werkBij(true);
      });
      p.actie('wbj-andere', () => {
        st.voorbeelden = andereAcht(zaadNu());
        st.vbSleutels = st.voorbeelden.map(v => P().sleutel(v));
        st.warm = 0;
        zetPersoon(st.voorbeelden[0]);
        const rij = el.querySelector('[data-rij="voorbeeld"]');
        OW.morph(rij, vbHtml().html);
        for (const c of rij.querySelectorAll("canvas[data-mini]")) c.__k = null;
        werkBij(true);
      });
      p.actie('wbj-alles', (arg, knop) => {
        st.alles = !st.alles;
        const sec = el.querySelector('#wbj-alles');
        if (st.alles && !sec.childElementCount) { OW.morph(sec, allesHtml().html); for (const v of sec.querySelectorAll('[data-groep-vak]')) v.__sig = undefined; }
        sec.hidden = !st.alles;
        knop.setAttribute('aria-expanded', st.alles ? 'true' : 'false');
        OW.morph(knop, h`${ico(st.alles ? 'min' : 'plus')}<span>${st.alles ? TK().minder : TK().alles}</span>`.html);
        werkBij();
        planMiniaturen();
        if (st.alles) OW.naTekenen(() => sec.scrollIntoView({ block: 'start', behavior: w.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
      });
      p.actie('wbj-kapsels', () => {
        st.alleKapsels = true;
        werkBij();
        planMiniaturen();
        const f = el.querySelector('[data-rij="kapsel"] [tabindex="0"]');
        if (f) f.focus({ preventScroll: true });
      });
      p.actie('wbj-naam-nieuw', () => {
        zetNaam(bedenkNaam(zaadNu()), true);
        zetNaamStatus(null);
      });
      p.actie('wbj-voorstel', v => {
        zetNaam(v, false);
        zetNaamStatus('vrij');
      });
    }
  });

  OW.wieBenJij = { stats, get st() { return st; }, PAD };
})(globalThis);
