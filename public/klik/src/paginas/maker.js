/* paginas/maker.js (M3-06): de personagemaker met vijf tabs en de straatnaam.
 *
 * Bronnen: ontwerp 06 §2.5, §5.2 tot §5.5, 03 §2.7 en §8, STIJL.md §1 en §3, FEITEN §11.4.
 *
 * Wat je ziet: je personage groot op een toneel (een straat bij nacht, licht van een lantaarn), met ongedaan maken, opnieuw,
 * "Verras me helemaal", draaien (voor, zij, achter), inzoomen op je gezicht en houdingen bekijken. Daaronder (telefoon) of
 * ernaast (computer) een blad met vijf tabs: Lichaam, Gezicht, Haar, Stijl en Naam. Elke keuze is een tegel met een
 * miniatuur van jouw eigen personage met die keuze, een kleurbol uit een vast palet of een woord. Per tab "Verras me".
 * Op het eind de straatnaam met controle tijdens het typen en een onthulling.
 *
 * Tekenen: alleen via de publieke API van de tekenaar (Persoon.spec, Persoon.beeldNu met kant, houding, beeld en lod).
 * Wordt de tekenaar mooier, dan deze pagina vanzelf. Een tik zet de tegel meteen aan (in dezelfde handler); de pop wordt
 * na het volgende beeld in middelste detail getekend en als de browser rust heeft in vol detail. Alleen de laatste tik telt.
 * Miniaturen komen uit een wachtrij: één per rustmoment, alleen wat in beeld is, nooit vlak na een tik.
 *
 * Bewaren: wie al een personage heeft, bewaart vanzelf 1,2 s na de laatste keuze (POST /api/profiel/persoon). Een nieuw
 * account bewaart zijn eerste personage met de straatnaam op de Naam-tab. De server controleert alles met Persoon.controle
 * en weigert na de eerste dag wat bij de kapper, de kliniek of de tatoeëerder hoort (M3-09).
 *
 *   OW.maker.open({tab})   naar de maker, op een tab
 *   OW.maker.stats         {tegel, pop} in ms vanaf de tik (voor tests)
 *   OW.maker.st            de toestand zolang de pagina open is (voor tests)
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const PAD = '/game/jij/maker';
  const TK = () => (OW.teksten && OW.teksten.maker) || null;
  const ED = () => (OW.teksten && OW.teksten.eersteDag) || null;
  const P = () => OW.Persoon;
  const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const heeftPersoon = S => !!(S && isObj(S.profiel) && isObj(S.profiel.char) && Object.keys(S.profiel.char).length);
  const kopie = x => JSON.parse(JSON.stringify(x));
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  // een paar eigen pictogrammen die de set niet heeft (dobbelsteen, terug, vooruit, inzoomen)
  const EIGEN_ICO = {
    dobbel: '<rect x="4" y="4" width="16" height="16" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8.5" cy="8.5" r="1.4"/><circle cx="15.5" cy="15.5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="15.5" cy="8.5" r="1.4"/><circle cx="8.5" cy="15.5" r="1.4"/>',
    terug: '<path d="M9 7 4.5 11.5 9 16M5 11.5h9a5 5 0 0 1 0 10h-2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    vooruit: '<path d="m15 7 4.5 4.5L15 16M19 11.5h-9a5 5 0 0 0 0 10h2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    kop: '<circle cx="12" cy="9.5" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4.5 21c1-3.6 4-5.5 7.5-5.5s6.5 1.9 7.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    lijf: '<circle cx="12" cy="4.6" r="2.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 7.5v7.5M7.5 10.5l4.5-1.5 4.5 1.5M9.5 21l2.5-6 2.5 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    haar: '<path d="M5 20c-1-6 0-12 7-14 6 1 8 6 7 14M8 20c-.5-5 .5-8 4-10M16 20c.3-4-.4-7-2.5-8.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    naam: '<path d="M3.5 7.5a2 2 0 0 1 2-2h9l5 6.5-5 6.5h-9a2 2 0 0 1-2-2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="14.5" cy="12" r="1.5"/>'
  };
  const eico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">${EIGEN_ICO[n]}</svg>`);

  const TABS = ['lichaam', 'gezicht', 'haar', 'stijl', 'naam'];
  // pictogram per tab: [eigen, naam]
  const TAB_ICO = { lichaam: [1, 'lijf'], gezicht: [0, 'lach'], haar: [1, 'haar'], stijl: [0, 'bril'], naam: [1, 'naam'] };
  // modelgroepen (Persoon.GROEPEN) per tab, voor "Verras me"
  const TAB_GROEPEN = {
    lichaam: ['figuur', 'bouw', 'lengte', 'leeftijd', 'houding', 'huid'],
    gezicht: ['gezicht', 'oogKleur', 'uitstraling'],
    haar: ['kapsel', 'haarkleur', 'baard'],
    stijl: ['hoofdbedekking', 'kenmerken', 'makeup'],
    naam: []
  };
  const KANTEN = ['voor', 'zij', 'achter'];
  const HOUDINGEN = ['rust', 'zakken', 'armen', 'duim'];
  const VAN_MODEL = { los: 'rust', recht: 'recht', breed: 'breed' };
  const MAX_STAPPEN = 50;
  const BEWAAR_NA = 1200;          // ms na de laatste keuze
  const RUST_NA_TIK = 650;         // zo lang na een tik geen miniaturen of fijn tekenen
  const KOP = 60, LIJF = { b: 52, h: 88 };
  const BEDEKKING_KLEUREN = ['zwart', 'antraciet', 'grijs', 'room', 'kameel', 'marine', 'petrol', 'bordeaux', 'rood', 'flessengroen', 'olijf', 'mosterd'];
  // Na de eerste dag nog gratis (06 §5.4; gelijk aan VRIJ in server/routes/profiel.js)
  const VRIJE_GROEPEN = new Set(['houding', 'uitstraling', 'lip', 'oogschaduw', 'liner', 'wimpers', 'blos', 'hoofdbedekking', 'bedekkingKleur', 'bril']);

  // ---------------------------------------------------------------- kenmerken als keuzes
  const KM = () => P().KENMERKEN;
  const kmVan = (p, soort) => p.kenmerken.filter(k => k.soort === soort);
  function zonder(p, soort, plek) { p.kenmerken = p.kenmerken.filter(k => !(k.soort === soort && (plek === undefined || k.plek === plek))); }
  // één waarde per soort (bril, sproeten, pigment, gouden tand): 'geen' haalt hem weg
  function enkel(soort, veld) {
    return {
      lees: p => { const k = kmVan(p, soort)[0]; return k ? (veld ? k[veld] : true) : (veld ? 'geen' : false); },
      zet: (p, v) => { zonder(p, soort); if (v !== 'geen' && v !== false) { const k = { soort }; if (veld) k[veld] = v; p.kenmerken.push(k); } }
    };
  }
  // meer plekken tegelijk (piercing, tattoo, litteken, moedervlek): aan of uit per plek
  function veel(soort, extra) {
    return {
      aanUit: true,
      lees: p => kmVan(p, soort).map(k => k.plek),
      zet: (p, v) => {
        if (kmVan(p, soort).some(k => k.plek === v)) zonder(p, soort, v);
        else { const k = Object.assign({ soort, plek: v }, extra ? extra(p) : {}); p.kenmerken.push(k); }
      }
    };
  }
  // eigenschap van alle kenmerken van een soort (metaal van de piercings, motief van de tattoos)
  function eigenschap(soort, veld) {
    return {
      lees: p => { const k = kmVan(p, soort)[0]; return k ? k[veld] : null; },
      zet: (p, v) => { for (const k of p.kenmerken) if (k.soort === soort) k[veld] = v; }
    };
  }

  // ---------------------------------------------------------------- de keuzes
  // soort: bol (kleur), kop (miniatuur van je hoofd), lijf (heel lichaam klein), chip (woord). details: onder "Meer keuzes".
  // Een keuze mag van de persoon afhangen: waarden(p), alleen(p).
  const V = veld => ({ lees: p => veld.split('.').reduce((x, k) => x[k], p), zet: (p, v) => { const d = veld.split('.'); let x = p; for (let i = 0; i < d.length - 1; i++) x = x[d[i]]; x[d[d.length - 1]] = v; } });
  const KEUZES = {
    // Lichaam
    figuur: Object.assign({ tab: 'lichaam', soort: 'lijf', waarden: () => ['m', 'v', 'n'] }, V('lijf.figuur'), {
      zet: (p, v) => { p.lijf.figuur = v; if (v === 'v') { p.haar.baard = 'geen'; p.haar.bakkebaarden = false; } } }),
    huid: Object.assign({ tab: 'lichaam', soort: 'bol', waarden: () => Object.keys(P().HUID), kleur: v => P().HUID[v].b }, V('huid')),
    bouw: Object.assign({ tab: 'lichaam', soort: 'lijf', waarden: () => ['smal', 'gemiddeld', 'stevig', 'breed'] }, V('lijf.bouw')),
    leeftijd: Object.assign({ tab: 'lichaam', soort: 'kop', waarden: () => [0, 1, 2, 3] }, V('lijf.leeftijd')),
    lengte: Object.assign({ tab: 'lichaam', soort: 'lijf', details: true, waarden: () => [0, 1, 2, 3, 4] }, V('lijf.lengte')),
    houding: Object.assign({ tab: 'lichaam', soort: 'lijf', details: true, waarden: () => ['los', 'recht', 'breed'] }, V('lijf.houding')),
    // Gezicht
    gezicht: { tab: 'gezicht', soort: 'kop', waarden: () => Object.keys(P().GEZICHTEN), lees: p => p.gezicht.preset,
      zet: (p, v) => { Object.assign(p.gezicht, P().GEZICHTEN[v]); p.gezicht.preset = v; } },
    oogKleur: Object.assign({ tab: 'gezicht', soort: 'bol', waarden: () => Object.keys(P().OOG), kleur: v => P().OOG[v] }, V('gezicht.oogKleur')),
    uitstraling: Object.assign({ tab: 'gezicht', soort: 'kop', waarden: () => ['rustig', 'vrolijk', 'koel', 'nors'] }, V('gezicht.uitstraling')),
    // Haar
    kapsel: { tab: 'haar', soort: 'kop', beperkt: 12, waarden: p => P().kapselVolgorde(p.lijf.figuur), lees: p => p.haar.kapsel,
      zet: (p, v) => { p.haar.kapsel = v; if (!P().KAPSELS[v].texturen.includes(p.haar.textuur)) p.haar.textuur = P().KAPSELS[v].texturen[0]; } },
    textuur: Object.assign({ tab: 'haar', soort: 'chip', waarden: p => P().KAPSELS[p.haar.kapsel].texturen, alleen: p => P().KAPSELS[p.haar.kapsel].texturen.length > 1 }, V('haar.textuur')),
    haarkleur: { tab: 'haar', soort: 'bol', waarden: () => Object.keys(P().HAAR), kleur: v => P().HAAR[v].b, lees: p => p.haar.kleur,
      zet: (p, v) => { p.haar.kleur = v; p.haar.verf = null; } },
    baard: Object.assign({ tab: 'haar', soort: 'kop', waarden: () => P().BAARDEN, alleen: p => p.lijf.figuur !== 'v' }, V('haar.baard')),
    tint: Object.assign({ tab: 'haar', soort: 'chip', details: true, waarden: () => ['geen', 'uitgroei', 'punten', 'grijze-slapen'] }, V('haar.tint')),
    baardKleur: Object.assign({ tab: 'haar', soort: 'bol', details: true, waarden: () => ['haar'].concat(Object.keys(P().HAAR)),
      kleur: (v, p) => P().HAAR[v === 'haar' ? p.haar.kleur : v].b, alleen: p => p.lijf.figuur !== 'v' && p.haar.baard !== 'geen' }, V('haar.baardKleur')),
    bakkebaarden: Object.assign({ tab: 'haar', soort: 'chip', details: true, waarden: () => [false, true], alleen: p => p.lijf.figuur !== 'v' }, V('haar.bakkebaarden')),
    // Stijl
    hoofdbedekking: { tab: 'stijl', soort: 'kop', waarden: () => ['geen'].concat(P().HOOFDBEDEKKING),
      lees: p => (p.haar.hoofdbedekking ? p.haar.hoofdbedekking.soort : 'geen'),
      zet: (p, v) => { p.haar.hoofdbedekking = v === 'geen' ? null : { soort: v, kleur: (p.haar.hoofdbedekking && p.haar.hoofdbedekking.kleur) || 'zwart' }; } },
    bedekkingKleur: { tab: 'stijl', soort: 'bol', waarden: () => BEDEKKING_KLEUREN, kleur: v => P().STOF[v].c,
      lees: p => (p.haar.hoofdbedekking ? p.haar.hoofdbedekking.kleur : null), zet: (p, v) => { if (p.haar.hoofdbedekking) p.haar.hoofdbedekking.kleur = v; },
      alleen: p => !!p.haar.hoofdbedekking },
    bril: Object.assign({ tab: 'stijl', soort: 'kop', waarden: () => ['geen'].concat(KM().bril.vorm) }, enkel('bril', 'vorm')),
    piercing: Object.assign({ tab: 'stijl', soort: 'kop', waarden: () => KM().piercing.plek, km: 'piercing' },
      veel('piercing', p => ({ metaal: (kmVan(p, 'piercing')[0] || {}).metaal || 'goud' }))),
    metaal: Object.assign({ tab: 'stijl', soort: 'bol', waarden: () => KM().piercing.metaal, kleur: v => P().METAAL[v], alleen: p => kmVan(p, 'piercing').length > 0 },
      eigenschap('piercing', 'metaal')),
    lip: { tab: 'stijl', soort: 'bol', waarden: () => Object.keys(P().LIP_NAAM), lees: p => p.gezicht.lip, zet: (p, v) => { p.gezicht.lip = v; },
      kleur: (v, p) => (v === 'l0' ? P().HUID[p.huid].lip : v === 'l1' ? P().HUID[p.huid].nude : P().LIP[v]) },
    tattoo: Object.assign({ tab: 'stijl', soort: 'chip', details: true, waarden: () => KM().tattoo.plek, km: 'tattoo' },
      veel('tattoo', p => ({ motief: (kmVan(p, 'tattoo')[0] || {}).motief || 'zwaluw' }))),
    motief: Object.assign({ tab: 'stijl', soort: 'chip', details: true, waarden: () => KM().tattoo.motief, alleen: p => kmVan(p, 'tattoo').length > 0 },
      eigenschap('tattoo', 'motief')),
    litteken: Object.assign({ tab: 'stijl', soort: 'kop', details: true, waarden: () => KM().litteken.plek, km: 'litteken' }, veel('litteken')),
    sproeten: Object.assign({ tab: 'stijl', soort: 'kop', details: true, waarden: () => ['geen'].concat(KM().sproeten.mate) }, enkel('sproeten', 'mate')),
    moedervlek: Object.assign({ tab: 'stijl', soort: 'kop', details: true, waarden: () => KM().moedervlek.plek, km: 'moedervlek' }, veel('moedervlek')),
    pigment: Object.assign({ tab: 'stijl', soort: 'chip', details: true, waarden: () => ['geen'].concat(KM().pigment.patroon) }, enkel('pigment', 'patroon')),
    gouden: Object.assign({ tab: 'stijl', soort: 'chip', details: true, waarden: () => [false, true] }, enkel('gouden-tand')),
    oogschaduw: { tab: 'stijl', soort: 'bol', details: true, waarden: () => ['geen'].concat(Object.keys(P().OOGSCHADUW)), lees: p => p.gezicht.makeup.oogschaduw || 'geen',
      zet: (p, v) => { p.gezicht.makeup.oogschaduw = v === 'geen' ? null : v; }, kleur: v => (v === 'geen' ? null : P().OOGSCHADUW[v]) },
    liner: { tab: 'stijl', soort: 'chip', details: true, waarden: () => ['geen', 'dun', 'vleugel'], lees: p => p.gezicht.makeup.liner || 'geen',
      zet: (p, v) => { p.gezicht.makeup.liner = v === 'geen' ? null : v; } },
    wimpers: Object.assign({ tab: 'stijl', soort: 'chip', details: true, waarden: () => ['natuurlijk', 'vol', 'lang'] }, V('gezicht.makeup.wimpers')),
    blos: Object.assign({ tab: 'stijl', soort: 'chip', details: true, waarden: () => ['uit', 'zacht', 'sterk'] }, V('gezicht.makeup.blos'))
  };
  // de 13 onderdelen van het gezicht onder "Meer keuzes", elk met een miniatuur van je hoofd
  for (const veld of ['vorm', 'kaak', 'kin', 'jukbeen', 'ogenVorm', 'ooglid', 'oogAfstand', 'wenkbrauw', 'brauwDikte', 'neus', 'mond', 'lippen', 'oren']) {
    KEUZES[veld] = { tab: 'gezicht', soort: 'kop', details: true, waarden: () => P().VELDEN.find(x => x.pad === 'gezicht.' + veld).waarden,
      lees: p => p.gezicht[veld], zet: (p, v) => { p.gezicht[veld] = v; } };
  }
  // volgorde van de groepen per tab
  const VOLGORDE = {
    lichaam: ['figuur', 'huid', 'bouw', 'leeftijd', 'lengte', 'houding'],
    gezicht: ['gezicht', 'oogKleur', 'uitstraling', 'vorm', 'kaak', 'kin', 'jukbeen', 'ogenVorm', 'ooglid', 'oogAfstand', 'wenkbrauw', 'brauwDikte', 'neus', 'mond', 'lippen', 'oren'],
    haar: ['kapsel', 'textuur', 'haarkleur', 'baard', 'baardKleur', 'tint', 'bakkebaarden'],
    stijl: ['hoofdbedekking', 'bedekkingKleur', 'bril', 'piercing', 'metaal', 'lip', 'oogschaduw', 'liner', 'wimpers', 'blos', 'tattoo', 'motief', 'litteken', 'sproeten', 'moedervlek', 'pigment', 'gouden'],
    naam: []
  };
  // waar een miniatuur van deze groep naar kijkt
  const MINI_BEELD = g => (KEUZES[g].soort === 'lijf' ? 'heel' : 'hoofd');

  function naamVan(groep, v) {
    const tk = TK(), ed = ED();
    if (groep === 'gezicht') return ed.namen.gezicht(Object.keys(P().GEZICHTEN).indexOf(v) + 1);
    const eigen = tk.namen[groep];
    if (eigen && eigen[String(v)] != null) return eigen[String(v)];
    const n = ed && ed.namen[groep];
    if (n && n[String(v)] != null) return n[String(v)];
    if (groep === 'bedekkingKleur' || groep === 'metaal') return (ed.namen.bedekkingKleur[v]) || (tk.namen.metaal[v]) || String(v)[0].toUpperCase() + String(v).slice(1);
    return String(v);
  }
  const groepNaam = g => TK().groepen[g] || (ED() && ED().groepen[g]) || g;
  const echteWaarde = (groep, p, s) => { for (const x of KEUZES[groep].waarden(p)) if (String(x) === s) return x; return undefined; };
  const isAan = (groep, p, v) => { const d = KEUZES[groep], x = d.lees(p); return d.aanUit ? x.includes(v) : x === v; };
  // een persoon met deze keuze erbij (of, bij aan of uit, omgezet); null als het niet mag (meer dan 6 kenmerken)
  function metKeuze(p, groep, v) {
    const q = kopie(p);
    KEUZES[groep].zet(q, v);
    if (q.kenmerken.length > P().KENMERK_MAX) return null;
    return P().schoon(q);
  }

  // ---------------------------------------------------------------- naam bedenken (zelfde bouwstenen als "Wie ben jij?")
  function bedenkNaam(zaad) {
    const M = ED().namenMaker, r = P().stroom(zaad);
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

  // ---------------------------------------------------------------- tekenen
  const stats = { tegel: [], pop: [], getekend: 0, miniaturen: 0, bewaard: 0 };
  const meet = (lijst, v) => { lijst.push(Math.round(v)); if (lijst.length > 200) lijst.shift(); };
  function maakCache(max) {
    const m = new Map();
    return {
      geef(k) { const v = m.get(k); if (v) { m.delete(k); m.set(k, v); } return v; },
      zet(k, v) { m.set(k, v); while (m.size > max) { const [oud, d] = m.entries().next().value; m.delete(oud); if (d && d.width && d !== v) { d.width = 1; d.height = 1; } } },
      heeft: k => m.has(k)
    };
  }
  const popCache = maakCache(32);
  const miniCache = maakCache(220);
  const dpr = () => Math.min(2, Math.max(1, Math.round(w.devicePixelRatio || 1)));
  const naBeeld = fn => w.requestAnimationFrame(() => setTimeout(fn, 0));
  const rust = fn => (w.requestIdleCallback ? w.requestIdleCallback(fn, { timeout: 900 }) : setTimeout(() => fn(), 60));
  function plak(doel, bron) {
    const ctx = doel.getContext('2d');
    ctx.clearRect(0, 0, doel.width, doel.height);
    const s = Math.min(doel.width / bron.width, doel.height / bron.height);
    const bw = bron.width * s, bh = bron.height * s;
    ctx.drawImage(bron, (doel.width - bw) / 2, doel.height - bh, bw, bh);
  }

  let st = null;

  // wat de pop nu laat zien
  const houdingNu = () => st.houding || VAN_MODEL[st.persoon.lijf.houding] || 'rust';
  function popOpties(lod) {
    const zoom = st.zoom;
    return { beeld: zoom ? 'buste' : 'heel', maat: zoom ? st.maat.kop : st.maat.heel, dpr: dpr(), lod, kant: st.kant, houding: houdingNu(), aan: st.aan };
  }
  const popSleutel = (spec, o) => [spec.sleutel, o.beeld, o.maat, o.dpr, o.lod, o.kant, o.houding, st.aanSl].join('|');
  function popDoek(spec, o) {
    const k = popSleutel(spec, o);
    let d = popCache.geef(k);
    if (!d) { d = P().beeldNu(spec, o); popCache.zet(k, d); }
    return d;
  }
  // de pop: meteen in middelste detail (of vol detail als dat al klaarstaat), later in vol detail
  function tekenPop(persoon) {
    if (!st || !st.el.isConnected) return;
    st.popGepland = false;
    const p = persoon || st.toon || st.persoon;
    const spec = P().spec(p);
    const hoog = popOpties('hoog');
    const doel = st.zoom ? st.doekKop : st.doekHeel;
    const sl = popSleutel(spec, hoog) + (st.zoom ? 'k' : 'h');
    if (sl !== st.popSl) {
      const klaar = popCache.geef(popSleutel(spec, hoog));
      plak(doel, klaar || popDoek(spec, popOpties('midden')));
      st.popSl = sl;
      st.popFijn = !!klaar;
      stats.getekend++;
    }
    if (st.meetPop) { const t0 = st.meetPop; st.meetPop = 0; naBeeld(() => meet(stats.pop, performance.now() - t0)); }
    planRust();
  }
  function planPop(t0) {
    if (t0 && !st.meetPop) st.meetPop = t0;
    if (st.popGepland) return;
    st.popGepland = true;
    naBeeld(() => tekenPop());
  }
  function popFijn() {
    if (st.popFijn || !st.popSl) return false;
    const p = st.toon || st.persoon, spec = P().spec(p), o = popOpties('hoog');
    plak(st.zoom ? st.doekKop : st.doekHeel, popDoek(spec, o));
    st.popFijn = true;
    return true;
  }

  // nagekomen werk: fijne pop, miniaturen in beeld, dan de andere kanten alvast. Eén taak per keer.
  function planRust() {
    if (!st || st.rustGepland) return;
    st.rustGepland = true;
    rust(rustWerk);
  }
  function rustWerk() {
    if (!st || !st.el.isConnected) return;
    st.rustGepland = false;
    const wacht = st.rustTot - performance.now();
    if (wacht > 0) { st.rustGepland = true; setTimeout(() => rust(rustWerk), wacht); return; }
    if (popFijn()) { planRust(); return; }
    // miniaturen: zolang het rustmoment duurt (hooguit 40 ms achter elkaar, dan weer ruimte voor de browser)
    const t0 = performance.now();
    let m = volgendeMini(), n = 0;
    while (m) {
      tekenMini(m); n++;
      if (performance.now() - t0 > 40 || st.rustTot > performance.now()) break;
      m = volgendeMini();
    }
    if (n) { planRust(); return; }
    // alvast de andere kanten in middelste detail (draaien voelt dan direct)
    if (st.warmSl !== st.popSl) {
      const spec = P().spec(st.persoon);
      for (const kant of KANTEN) {
        if (kant === st.kant) continue;
        const o = Object.assign(popOpties('midden'), { kant });
        if (!popCache.heeft(popSleutel(spec, o))) { popDoek(spec, o); planRust(); return; }
      }
      st.warmSl = st.popSl;
    }
    if (voorspel()) planRust();
  }
  // Wat de speler waarschijnlijk hierna kiest: elke tegel van de open tab die in beeld is, als pop in middelste detail.
  // Een tik daarop hoeft de pop dan alleen nog neer te zetten. Eén per rustmoment, hooguit 20 per persoon.
  function voorspel() {
    if (st.voorVersie !== st.versie + '|' + st.tab + '|' + st.kant + st.zoom + houdingNu()) {
      st.voorVersie = st.versie + '|' + st.tab + '|' + st.kant + st.zoom + houdingNu(); st.voorN = 0;
      st.voorLijst = [...st.el.querySelectorAll(`[data-paneel="${st.tab}"] [data-groep]`)].filter(inBeeld).map(b => [b.getAttribute('data-groep'), b.getAttribute('data-w')]);
    }
    const mid = popOpties('midden');
    while (st.voorN < 20 && st.voorLijst.length) {
      const [g, s] = st.voorLijst.shift();
      const v = echteWaarde(g, st.persoon, s);
      if (v === undefined || (!KEUZES[g].aanUit && isAan(g, st.persoon, v))) continue;
      const q = metKeuze(st.persoon, g, v);
      if (!q) continue;
      const spec = P().spec(q);
      if (popCache.heeft(popSleutel(spec, mid))) continue;
      popDoek(spec, mid);
      st.voorN++;
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- miniaturen
  function inBeeld(el) {
    if (!el.isConnected || el.closest('[hidden]')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.bottom > -40 && r.top < w.innerHeight + 120 && r.right > -40 && r.left < w.innerWidth + 40;
  }
  function volgendeMini() {
    const paneel = st.el.querySelector(`[data-paneel="${st.tab}"]`);
    if (!paneel) return null;
    for (const el of paneel.querySelectorAll('canvas[data-mini]')) {
      if (el.__v === st.versie) continue;
      if (!inBeeld(el)) continue;
      return el;
    }
    return null;
  }
  function tekenMini(el) {
    const knop = el.closest('[data-groep]');
    const groep = knop.getAttribute('data-groep'), s = knop.getAttribute('data-w');
    const v = echteWaarde(groep, st.persoon, s);
    let p = v === undefined ? null : (isAan(groep, st.persoon, v) ? st.persoon : metKeuze(st.persoon, groep, v));
    if (!p) p = st.persoon;
    const beeld = MINI_BEELD(groep);
    const o = beeld === 'heel' ? { beeld, maat: LIJF.h, dpr: dpr(), lod: 'laag', houding: groep === 'houding' ? VAN_MODEL[v] : undefined, aan: st.aan }
      : { beeld, maat: KOP, dpr: dpr(), lod: 'midden', aan: st.aan };
    const spec = P().spec(p);
    const k = [spec.sleutel, beeld, o.maat, o.dpr, o.houding || '', st.aanSl].join('|');
    let d = miniCache.geef(k);
    if (!d) { d = P().beeldNu(spec, o); miniCache.zet(k, d); }
    const b = Math.round(el.clientWidth), hh = Math.round(el.clientHeight);
    if (el.width !== b * o.dpr) el.width = b * o.dpr;
    if (el.height !== hh * o.dpr) el.height = hh * o.dpr;
    plak(el, d);
    el.__v = st.versie;
    el.classList.add('is-klaar');
    stats.miniaturen++;
  }

  // ---------------------------------------------------------------- html
  function tegelsHtml(groep, p) {
    const d = KEUZES[groep], tk = TK();
    let waarden = d.waarden(p);
    let meer = 0;
    if (d.beperkt && !st.alle[groep] && waarden.length > d.beperkt) {
      const eerste = waarden.slice(0, d.beperkt);
      const huidig = d.lees(p);
      if (!eerste.includes(huidig)) eerste[d.beperkt - 1] = huidig;
      meer = waarden.length;
      waarden = eerste;
    }
    const slot = st.gratis === false && !VRIJE_GROEPEN.has(groep);
    const rol = d.aanUit ? '' : 'radio';
    const iemand = !d.aanUit && waarden.some(v => isAan(groep, p, v));
    const tegels = waarden.map((v, i) => {
      const aan = isAan(groep, p, v), naam = naamVan(groep, v);
      const attr = d.aanUit
        ? OW.ruw(` aria-pressed="${aan ? 'true' : 'false'}"`)
        : OW.ruw(` role="radio" aria-checked="${aan ? 'true' : 'false'}" tabindex="${aan || (!iemand && i === 0) ? '0' : '-1'}"`);
      const uit = slot ? OW.ruw(' aria-disabled="true"') : '';
      if (d.soort === 'bol') {
        const c = d.kleur(v, p);
        return h`<button type="button" class="mk-bol${c ? '' : ' mk-bol--geen'}" data-groep="${groep}" data-w="${String(v)}"${attr}${uit} title="${naam}"${c ? OW.ruw(` style="--c:${c}"`) : ''}><span class="vh">${naam}</span></button>`;
      }
      if (d.soort === 'kop' || d.soort === 'lijf') {
        return h`<button type="button" class="mk-tegel mk-tegel--${d.soort}" data-groep="${groep}" data-w="${String(v)}"${attr}${uit}><canvas data-mini aria-hidden="true"></canvas><span class="mk-tegel__naam">${naam}</span></button>`;
      }
      return h`<button type="button" class="mk-chip" data-groep="${groep}" data-w="${String(v)}"${attr}${uit}>${naam}</button>`;
    });
    const meerKnop = meer ? h`<button type="button" class="mk-meer" data-mk="alle" data-arg="${groep}">${tk.alle(meer)}</button>` : '';
    return h`${tegels}${meerKnop}`;
  }
  function kopTekst(groep, p) {
    const d = KEUZES[groep], x = d.lees(p);
    if (d.aanUit) return x.length ? x.map(v => naamVan(groep, v)).join(', ') : naamVan('bril', 'geen');
    return x == null ? '' : naamVan(groep, x);
  }
  function groepHtml(groep, p) {
    const d = KEUZES[groep], tk = TK();
    const zichtbaar = !d.alleen || d.alleen(p);
    const slot = st.gratis === false && !VRIJE_GROEPEN.has(groep);
    return h`<div class="mk-groep" data-groep-vak="${groep}"${zichtbaar ? '' : OW.ruw(' hidden')}>
      <p class="mk-groep__kop" id="mk-k-${groep}"><span>${groepNaam(groep)}</span> <b data-naam="${groep}">${kopTekst(groep, p)}</b><span class="mk-groep__slot" data-slot${slot ? '' : OW.ruw(' hidden')}>${ico('slot')}${tk.slot}</span></p>
      <div${d.aanUit ? OW.ruw(' role="group"') : OW.ruw(' role="radiogroup"')} class="mk-rij mk-rij--${d.soort}" aria-labelledby="mk-k-${groep}" data-rij="${groep}">${tegelsHtml(groep, p)}</div></div>`;
  }
  function paneelHtml(tab) {
    const tk = TK(), p = st.persoon;
    if (tab === 'naam') return naamPaneelHtml();
    const open = VOLGORDE[tab].filter(g => !KEUZES[g].details), meer = VOLGORDE[tab].filter(g => KEUZES[g].details);
    const extra = tab === 'stijl' ? h`<section class="mk-kast" data-s="kast" aria-labelledby="mk-kast-titel"></section>
      <p class="mk-teller" data-s="teller">${tk.kenmerkTeller(p.kenmerken.length, P().KENMERK_MAX)}</p>` : '';
    return h`${extra}${open.map(g => groepHtml(g, p))}
      ${meer.length ? h`<details class="mk-details" data-details="${tab}"${st.details[tab] ? OW.ruw(' open') : ''}><summary class="mk-details__kop">${ico('plus', 'ico mk-details__plus')}<span>${tk.details}</span></summary>
        <div class="mk-details__inhoud">${meer.map(g => groepHtml(g, p))}</div></details>` : ''}
      <div class="mk-paneel__voet">${tab !== 'naam' ? h`<button type="button" class="knop knop--breed mk-volgende" data-mk="volgende">${tk.volgende(tk.tabs[TABS[TABS.indexOf(tab) + 1]])}${ico('pijl-r')}</button>` : ''}</div>`;
  }
  function naamPaneelHtml() {
    const tk = TK();
    return h`<div class="mk-naam veld" data-s="naamveld">
        <label class="veld__label mk-naam__label" for="mk-naam">${tk.naam.label}</label>
        <div class="mk-naam__rij">
          <input class="invoer mk-naam__invoer" id="mk-naam" name="straatnaam" autocomplete="off" autocapitalize="words" spellcheck="false" maxlength="16" value="${st.naam.waarde}" aria-describedby="mk-naam-s">
          <button type="button" class="knop knop--icoon" data-mk="naam-nieuw" title="${tk.naam.nieuw}">${eico('dobbel')}<span class="vh">${tk.naam.nieuw}</span></button>
        </div>
        <div class="mk-naam__status" id="mk-naam-s" data-s="naamstatus">${naamStatusHtml()}</div>
      </div>
      <p class="mk-naam__later">${tk.achtergrondLater}</p>
      <button type="button" class="knop knop--hoofd knop--groot knop--breed mk-klaar" data-actie="mk-klaar">${tk.klaar}</button>`;
  }
  function naamStatusHtml() {
    const tk = TK(), n = st.naam;
    if (n.status === 'bezig') return h`<p class="mk-status">${tk.naam.controleren}</p>`;
    if (n.status === 'vrij' || n.status === 'eigen') return h`<p class="mk-status mk-status--goed">${ico('vink')}<span>${tk.naam[n.status]}</span></p>`;
    if (n.status && tk.naam[n.status]) {
      return h`<p class="mk-status mk-status--fout">${ico('info')}<span>${tk.naam[n.status]}</span></p>
        ${n.voorstel && n.voorstel.length ? h`<div class="mk-voorstel">${n.voorstel.map(v => h`<button type="button" class="mk-chip" data-mk="voorstel" data-arg="${v}">${v}</button>`)}</div>` : ''}`;
    }
    return h`<p class="mk-status">${tk.naam.hulp}</p>`;
  }

  function bewaarStatusHtml() {
    const tk = TK(), s = st.bewaar.status;
    if (!st.heeft) return h`<span class="mk-bewaar mk-bewaar--concept">${tk.concept}</span>`;
    if (s === 'bezig') return h`<span class="mk-bewaar">${tk.bezig}</span>`;
    if (s === 'fout') return h`<span class="mk-bewaar mk-bewaar--fout">${ico('info', 'ico ico--s')}${st.bewaar.tekst || tk.nietBewaard}</span>`;
    if (s === 'klaar') return h`<span class="mk-bewaar mk-bewaar--goed">${ico('vink', 'ico ico--s')}${tk.bewaard}</span>`;
    return h`<span class="mk-bewaar">${gratisTekst()}</span>`;
  }
  function gratisTekst() {
    const tk = TK(), tot = st.gratisTot;
    if (st.gratis === false) return tk.gratisVoorbij;
    if (!tot) return '';
    const T = OW.tijd, a = T.delen(OW.nu()), b = T.delen(tot);
    const zelfde = a.j === b.j && a.m === b.m && a.d === b.d;
    return tk.gratisTot(zelfde ? tk.vandaag(T.klok(tot)) : tk.morgen(T.klok(tot)));
  }

  function paginaHtml() {
    const tk = TK();
    const tabs = TABS.map(t => h`<button type="button" role="tab" class="mk-tab" id="mk-t-${t}" data-tab="${t}" aria-controls="mk-p-${t}" aria-selected="${st.tab === t ? 'true' : 'false'}" tabindex="${st.tab === t ? '0' : '-1'}">${TAB_ICO[t][0] ? eico(TAB_ICO[t][1], 'ico mk-tab__ico') : ico(TAB_ICO[t][1], 'ico mk-tab__ico')}<span>${tk.tabs[t]}</span></button>`);
    const panelen = TABS.map(t => h`<div role="tabpanel" class="mk-paneel" id="mk-p-${t}" aria-labelledby="mk-t-${t}" data-paneel="${t}" tabindex="-1"${st.tab === t ? '' : OW.ruw(' hidden')}></div>`);
    const houdingen = HOUDINGEN.map(x => h`<button type="button" class="mk-houding" data-houding="${x}" aria-pressed="${houdingNu() === x ? 'true' : 'false'}">${tk.houdingen[x]}</button>`);
    return h`<div class="mk" data-mk-pagina data-tab-nu="${st.tab}">
      <section class="mk-toneel" aria-label="${tk.pop('')}" data-zoom="${st.zoom ? 'ja' : 'nee'}">
        <canvas class="mk-toneel__straat" width="1200" height="330" aria-hidden="true" data-straat></canvas>
        <div class="mk-toneel__licht" aria-hidden="true"></div>
        <div class="mk-toneel__vloer" aria-hidden="true"></div>
        <div class="mk-pop" data-popdoos>
          <canvas class="mk-pop__heel" data-pop="heel" role="img" aria-label="${tk.pop(st.naam.waarde)}"></canvas>
          <canvas class="mk-pop__kop" data-pop="kop" aria-hidden="true"></canvas>
        </div>
        <div class="mk-toneel__boven">
          <div class="mk-knoppen">
            <button type="button" class="mk-rond" data-mk="ongedaan" title="${tk.ongedaan}" aria-disabled="true">${eico('terug')}<span class="vh">${tk.ongedaan}</span></button>
            <button type="button" class="mk-rond" data-mk="opnieuw" title="${tk.opnieuw}" aria-disabled="true">${eico('vooruit')}<span class="vh">${tk.opnieuw}</span></button>
          </div>
          <p class="mk-toneel__naam" data-s="naambord">${st.naam.waarde}</p>
          <button type="button" class="mk-rond mk-rond--messing" data-mk="verras-alles" title="${tk.verrasAlles}">${eico('dobbel')}<span class="vh">${tk.verrasAlles}</span></button>
        </div>
        <div class="mk-toneel__onder">
          <div class="mk-draai" role="group" aria-label="${tk.kanten[st.kant]}">
            <button type="button" class="mk-rond" data-mk="draai" data-arg="-1" title="${tk.draaiL}">${ico('pijl-l')}<span class="vh">${tk.draaiL}</span></button>
            <span class="mk-draai__kant" data-s="kant">${tk.kanten[st.kant]}</span>
            <button type="button" class="mk-rond" data-mk="draai" data-arg="1" title="${tk.draaiR}">${ico('pijl-r')}<span class="vh">${tk.draaiR}</span></button>
          </div>
          <button type="button" class="mk-rond mk-zoom" data-mk="zoom" aria-pressed="${st.zoom ? 'true' : 'false'}" title="${tk.zoomIn}">${ico('zoek')}<span class="vh">${tk.zoomIn}</span></button>
        </div>
        <div class="mk-houdingen" role="group" aria-label="${tk.houdingKop}">${houdingen}</div>
      </section>
      <section class="mk-blad">
        <header class="mk-kop">
          <div class="mk-kop__tekst"><h1 tabindex="-1">${tk.titel}</h1><p data-s="bewaar">${bewaarStatusHtml()}</p></div>
          <button type="button" class="knop knop--klein mk-verras" data-mk="verras" data-s="verras"${st.tab === 'naam' ? OW.ruw(' hidden') : ''}>${eico('dobbel')}<span>${tk.verras}</span></button>
        </header>
        <div role="tablist" class="mk-tabs" aria-label="${tk.titel}">${tabs}</div>
        <p class="mk-tabzin" data-s="tabzin">${tk.tabZin[st.tab]}</p>
        ${panelen}
        <p class="mk-hulp">${tk.sneltoetsen}</p>
      </section>
      <div class="mk-onthul" data-s="onthul" role="dialog" aria-modal="true" aria-labelledby="mk-onthul-kop" hidden>
        <div class="mk-onthul__licht" aria-hidden="true"></div>
        <canvas class="mk-onthul__pop" data-onthulpop aria-hidden="true"></canvas>
        <div class="mk-onthul__tekst">
          <p class="mk-onthul__boven" id="mk-onthul-kop">${tk.onthulKop}</p>
          <p class="mk-onthul__naam" data-s="onthulnaam"></p>
          <p class="mk-onthul__zin" data-s="onthulzin"></p>
          <div class="mk-onthul__knoppen">
            <a class="knop knop--hoofd knop--groot" href="/game" data-nav>${tk.naarStart}</a>
            <button type="button" class="knop" data-mk="onthul-dicht">${tk.verderAanpassen}</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  // ---------------------------------------------------------------- bijwerken zonder opnieuw te bouwen
  const veld = s => st.el.querySelector(`[data-s="${s}"]`);
  function bouwPaneel(tab) {
    const pn = st.el.querySelector(`[data-paneel="${tab}"]`);
    if (pn.__gebouwd) return pn;
    OW.morph(pn, paneelHtml(tab).html);
    pn.__gebouwd = true;
    for (const v of pn.querySelectorAll('[data-groep-vak]')) v.__sig = sigVan(v.getAttribute('data-groep-vak'));
    if (tab === 'stijl') vulKast();
    return pn;
  }

  // ---------------------------------------------------------------- je kast (tab Stijl): wat je bezit, aan- en uittrekken
  // De kleding komt van de server (GET /api/uitrusting); aantrekken gaat via POST /api/uitrusting/aan, net als in Uitrusting.
  const CAT = () => OW.Catalogus || null;
  const UT = () => (OW.teksten && OW.teksten.uitrusting) || null;
  function kastHtml() {
    const tk = TK().kast, k = st.kast, C = CAT();
    const kop = h`<div class="mk-kast__kop"><h2 class="mk-kast__titel" id="mk-kast-titel">${tk.titel}</h2>
      <a class="link" href="/game/jij/uitrusting?tab=winkels" data-nav>${tk.winkel}${ico('pijl-r', 'ico ico--s')}</a></div>`;
    if (k.fout) return h`${kop}<div class="foutvak">${ico('fout')}<p>${tk.fout}</p><button type="button" class="knop knop--klein" data-mk="kast-opnieuw">${tk.opnieuw}</button></div>`;
    if (!k.d || !C) return h`${kop}<p class="skelet mk-kast__laden">${tk.laden}</p>`;
    const aan = k.lokaal || k.d.kast.aan || {};
    const lijst = k.d.bezit.filter(b => C.PER_ID[b.stuk]).sort((a, b) => C.PLEKKEN.indexOf(C.PER_ID[a.stuk].plek) - C.PLEKKEN.indexOf(C.PER_ID[b.stuk].plek));
    if (!lijst.length) return h`${kop}<p class="mk-kast__leeg">${tk.leeg}</p>`;
    const ut = UT();
    return h`${kop}<p class="mk-kast__zin">${tk.zin}</p>
      <ul class="mk-kast__lijst">${lijst.map(b => {
        const s = C.PER_ID[b.stuk], draagt = !!aan[s.plek] && aan[s.plek].id === b.stuk && aan[s.plek].variant === b.variant;
        const kl = OW.uitrusting && OW.uitrusting.kleur ? OW.uitrusting.kleur(b.stuk, b.variant) : { c: '#7c7f84' };
        const v = (s.varianten.find(x => x.id === b.variant) || { naam: b.variant }).naam;
        return h`<li><button type="button" class="mk-kleed${draagt ? ' is-aan' : ''}" data-mk="kast" data-arg="${b.stuk}|${b.variant}" aria-pressed="${draagt ? 'true' : 'false'}"${k.bezig ? OW.ruw(' aria-disabled="true"') : ''}>
          <span class="mk-kleed__staal" style="--k:${kl.c};--k2:${kl.c2 || kl.c}" aria-hidden="true"></span>
          <span class="mk-kleed__tekst"><b>${s.naam}</b><small>${ut ? ut.plekken[s.plek] : s.plek}, ${v}</small>
            ${OW.uitrusting && OW.uitrusting.chips ? h`<span class="mk-kleed__chips">${OW.uitrusting.chips(s.fx)}</span>` : ''}</span>
          <span class="mk-kleed__stand">${draagt ? h`${ico('vink', 'ico ico--s')}${tk.aan}` : tk.trekAan}</span></button></li>`;
      })}</ul>`;
  }
  function vulKast() {
    const vak = st && st.el && st.el.querySelector('[data-s="kast"]');
    if (vak && st.kast) OW.morph(vak, kastHtml().html);
  }
  // de kleding van de pop volgt wat je draagt; zonder iets aan de basiskleding van wie je was toen je binnenkwam
  function zetKleding() {
    const k = st.kast && st.kast.d ? st.kast.d.kast : null;
    const aan = k && OW.uitrusting && OW.uitrusting.kleding ? OW.uitrusting.kleding(st.kast.lokaal || k.aan, k.toon) : null;
    const nieuw = aan || st.basisAan;
    const sl = JSON.stringify(nieuw);
    if (sl === st.aanSl) return;
    st.aan = nieuw; st.aanSl = sl;
    st.versie++; st.popSl = null;
    planPop(0);
  }
  function haalKast() {
    const mijn = st;
    mijn.kast = { d: null, fout: null, lokaal: null, bezig: false };
    vulKast();
    OW.api.get('/api/uitrusting').then(d => {
      if (st !== mijn) return;
      mijn.kast.d = d; vulKast(); zetKleding();
    }, () => { if (st !== mijn) return; mijn.kast.fout = true; vulKast(); });
  }
  async function trekKast(arg) {
    const k = st.kast, C = CAT();
    if (!k || !k.d || k.bezig || !C) return;
    const [id, variant] = arg.split('|'), s = C.PER_ID[id];
    if (!s) return;
    const aan = Object.assign({}, k.d.kast.aan);
    if (aan[s.plek] && aan[s.plek].id === id && aan[s.plek].variant === variant) delete aan[s.plek];
    else aan[s.plek] = { id, variant };
    const mijn = st;
    k.lokaal = aan; k.bezig = true;               // meteen zo tonen; de server bevestigt of zet het terug
    vulKast(); zetKleding();
    try {
      const d = await OW.api.post('/api/uitrusting/aan', { aan });
      // één bron voor de kleding: de HUD, Start en de minigames lopen mee (ui/kleding.js)
      if (d && d.kast && OW.kleding && typeof OW.kleding.zet === 'function') OW.kleding.zet(d.kast);
      if (st !== mijn) return;
      if (d && d.kast) k.d = d;
    } catch (e) {
      if (st !== mijn) return;
      OW.meld({ soort: 'verlies', titel: (e && e.fout) || TK().kast.nietGelukt });
    }
    k.lokaal = null; k.bezig = false;
    vulKast(); zetKleding();
  }
  const sigVan = groep => {
    const d = KEUZES[groep], p = st.persoon;
    return d.waarden(p).join(',') + '|' + (st.alle[groep] ? 1 : 0) + '|' + st.gratis + (d.soort === 'bol' && (groep === 'lip' || groep === 'baardKleur') ? '|' + p.huid + p.haar.kleur : '');
  };
  function zetGekozen(groep, rij) {
    const d = KEUZES[groep], p = st.persoon;
    for (const b of rij.querySelectorAll('[data-groep]')) {
      const v = echteWaarde(groep, p, b.getAttribute('data-w'));
      const aan = v !== undefined && isAan(groep, p, v);
      const at = d.aanUit ? 'aria-pressed' : 'aria-checked';
      if ((b.getAttribute(at) === 'true') !== aan) b.setAttribute(at, aan ? 'true' : 'false');
    }
    if (!d.aanUit) {
      const aan = rij.querySelector('[aria-checked="true"]') || rij.querySelector('[role="radio"]');
      for (const b of rij.querySelectorAll('[role="radio"]')) { const t = b === aan ? '0' : '-1'; if (b.getAttribute('tabindex') !== t) b.setAttribute('tabindex', t); }
    }
  }
  function werkBij() {
    const p = st.persoon;
    for (const tab of TABS) {
      const pn = st.el.querySelector(`[data-paneel="${tab}"]`);
      if (!pn.__gebouwd) continue;
      for (const vak of pn.querySelectorAll('[data-groep-vak]')) {
        const groep = vak.getAttribute('data-groep-vak'), d = KEUZES[groep];
        const zichtbaar = !d.alleen || d.alleen(p);
        if (vak.hidden === zichtbaar) vak.hidden = !zichtbaar;
        const rij = vak.querySelector('[data-rij]');
        const sig = sigVan(groep);
        if (vak.__sig !== sig) {
          const focus = rij.contains(document.activeElement);
          OW.morph(rij, tegelsHtml(groep, p).html);
          vak.__sig = sig;
          // morph zet de attributen van de tegels gelijk aan de nieuwe html: een miniatuur verliest dan `is-klaar` (en blijft
          // onzichtbaar) of houdt het beeld van de tegel die hier eerst stond (andere volgorde, "Alle 20"). Dus opnieuw tekenen.
          for (const c of rij.querySelectorAll('canvas[data-mini]')) c.__v = -1;
          planRust();
          if (focus) { const f = rij.querySelector('[tabindex="0"]') || rij.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
        } else zetGekozen(groep, rij);
        const sl = vak.querySelector('[data-slot]'), dicht = st.gratis === false && !VRIJE_GROEPEN.has(groep);
        if (sl.hidden === dicht) sl.hidden = !dicht;
        const nm = vak.querySelector(`[data-naam="${groep}"]`);
        const t = kopTekst(groep, p);
        if (nm && nm.textContent !== t) nm.textContent = t;
      }
    }
    const tel = veld('teller');
    if (tel) tel.textContent = TK().kenmerkTeller(p.kenmerken.length, P().KENMERK_MAX);
    zetKnop('ongedaan', st.terug.length > 0);
    zetKnop('opnieuw', st.vooruit.length > 0);
    for (const b of st.el.querySelectorAll('[data-houding]')) { const a = b.getAttribute('data-houding') === houdingNu() ? 'true' : 'false'; if (b.getAttribute('aria-pressed') !== a) b.setAttribute('aria-pressed', a); }
  }
  function zetKnop(naam, aan) {
    const b = st.el.querySelector(`[data-mk="${naam}"]`);
    if (aan) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true');
  }

  // een nieuwe persoon: in de geschiedenis, versie omhoog, pop tekenen, straks bewaren
  function zetPersoon(nieuw, t0, { geenGeschiedenis, direct } = {}) {
    if (!nieuw || P().sleutel(nieuw) === P().sleutel(st.persoon)) { werkBij(); return false; }
    if (!geenGeschiedenis) {
      st.terug.push(st.persoon);
      if (st.terug.length > MAX_STAPPEN) st.terug.shift();
      st.vooruit = [];
    }
    const houdingWas = st.persoon.lijf.houding;
    st.persoon = nieuw;
    if (nieuw.lijf.houding !== houdingWas) st.houding = null;
    st.versie++;
    st.toon = null;
    werkBij();
    if (direct) { st.meetPop = t0 || performance.now(); tekenPop(); } else planPop(t0 || performance.now());
    planBewaar();
    return true;
  }

  // ---------------------------------------------------------------- keuzes maken
  function tikTegel(b, t0) {
    const groep = b.getAttribute('data-groep'), s = b.getAttribute('data-w'), d = KEUZES[groep];
    if (b.getAttribute('aria-disabled') === 'true') { OW.melding(TK().gratisVoorbij, 'info'); return; }
    const v = echteWaarde(groep, st.persoon, s);
    if (v === undefined) return;
    // zichtbaar in dezelfde handler
    if (d.aanUit) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
    else for (const x of b.parentElement.querySelectorAll('[role="radio"]')) x.setAttribute('aria-checked', x === b ? 'true' : 'false');
    naBeeld(() => meet(stats.tegel, performance.now() - t0));
    st.rustTot = performance.now() + RUST_NA_TIK;
    st.wacht.push([groep, v]);
    if (!st.meetPop) st.meetPop = t0;
    if (st.verwerkGepland) return;
    st.verwerkGepland = true;
    naBeeld(verwerk);
  }
  // tikken die binnenkomen voor het volgende beeld gaan samen; alleen het eindresultaat wordt getekend
  function verwerk() {
    if (!st || !st.el.isConnected) return;
    st.verwerkGepland = false;
    const lijst = st.wacht.splice(0);
    let p = st.persoon, vol = false;
    for (const [groep, v] of lijst) {
      if (!KEUZES[groep].aanUit && isAan(groep, p, v)) continue;
      const n = metKeuze(p, groep, v);
      if (n) p = n; else vol = true;
    }
    if (vol) OW.melding(TK().kenmerkVol(P().KENMERK_MAX), 'info');
    const t0 = st.meetPop; st.meetPop = 0;
    if (!zetPersoon(p, t0, { direct: true })) { st.meetPop = t0; tekenPop(); }
  }

  function verras(tab) {
    const alles = !tab;
    const open = alles ? P().GROEPEN : TAB_GROEPEN[tab];
    const slotjes = P().GROEPEN.filter(g => !open.includes(g));
    let p = P().willekeurig(zaadNu(), { basis: st.persoon, slotjes });
    if (p.lijf.figuur === 'v' && p.haar.baard !== 'geen') { p = kopie(p); p.haar.baard = 'geen'; p.haar.bakkebaarden = false; p = P().schoon(p); }
    // na de eerste dag alleen wat nog vrij is
    if (st.gratis === false) p = alleenVrij(st.persoon, p);
    st.rustTot = performance.now() + RUST_NA_TIK;
    if (alles && st.tab === 'naam' && !st.heeft) { zetNaam(bedenkNaam(zaadNu()), true); }
    zetPersoon(p, performance.now());
    OW.zeg(TK().verrast);
  }
  function alleenVrij(oud, nieuw) {
    const x = kopie(oud);
    x.lijf.houding = nieuw.lijf.houding;
    x.gezicht.uitstraling = nieuw.gezicht.uitstraling;
    x.gezicht.lip = nieuw.gezicht.lip;
    x.gezicht.makeup = kopie(nieuw.gezicht.makeup);
    x.haar.hoofdbedekking = nieuw.haar.hoofdbedekking ? kopie(nieuw.haar.hoofdbedekking) : null;
    x.kenmerken = oud.kenmerken.filter(k => k.soort !== 'bril').concat(nieuw.kenmerken.filter(k => k.soort === 'bril'));
    return P().schoon(x);
  }

  function ongedaan() {
    if (!st.terug.length) { OW.zeg(TK().leeg); return; }
    st.vooruit.push(st.persoon);
    const p = st.terug.pop();
    zetPersoon(p, performance.now(), { geenGeschiedenis: true });
  }
  function opnieuw() {
    if (!st.vooruit.length) { OW.zeg(TK().leegOpnieuw); return; }
    st.terug.push(st.persoon);
    const p = st.vooruit.pop();
    zetPersoon(p, performance.now(), { geenGeschiedenis: true });
  }

  function kiesTab(tab, focus) {
    if (!TABS.includes(tab)) return;
    st.tab = tab;
    st.el.setAttribute('data-tab-nu', tab);
    st.rustTot = performance.now() + RUST_NA_TIK;
    bouwPaneel(tab);
    werkBij();
    for (const t of st.el.querySelectorAll('[data-tab]')) {
      const aan = t.getAttribute('data-tab') === tab;
      t.setAttribute('aria-selected', aan ? 'true' : 'false');
      t.setAttribute('tabindex', aan ? '0' : '-1');
      if (aan && focus) t.focus();
    }
    for (const pn of st.el.querySelectorAll('[data-paneel]')) pn.hidden = pn.getAttribute('data-paneel') !== tab;
    veld('tabzin').textContent = TK().tabZin[tab];
    veld('verras').hidden = tab === 'naam';
    // het voorbeeld zoomt mee: gezicht en haar dichtbij, de rest heel (06 §5.2)
    const zoom = tab === 'gezicht';
    if (zoom !== st.zoom) zetZoom(zoom);
    if (tab === 'naam' && !st.naamGeopend) { st.naamGeopend = true; koppelNaam(); }
    planRust();
  }

  // ---------------------------------------------------------------- draaien, zoomen, houding
  function zetKant(kant) {
    st.kant = kant;
    const k = veld('kant');
    k.textContent = TK().kanten[kant];
    k.parentElement.setAttribute('aria-label', TK().kanten[kant]);
    const doos = st.el.querySelector('[data-popdoos]');
    doos.classList.remove('is-draai'); void doos.offsetWidth; doos.classList.add('is-draai');
    planPop(performance.now());
  }
  function zetZoom(aan) {
    st.zoom = aan;
    st.el.querySelector('.mk-toneel').setAttribute('data-zoom', aan ? 'ja' : 'nee');
    const b = st.el.querySelector('[data-mk="zoom"]');
    b.setAttribute('aria-pressed', aan ? 'true' : 'false');
    b.title = aan ? TK().zoomUit : TK().zoomIn;
    st.popSl = null;
    tekenPop();
  }

  // ---------------------------------------------------------------- bewaren
  function planBewaar() {
    if (!st.heeft) { bewaarConcept(); return; }
    clearTimeout(st.bewaar.timer);
    st.bewaar.timer = setTimeout(() => bewaarNu(), BEWAAR_NA);
  }
  function bewaarConcept() {
    try { w.sessionStorage.setItem('ow_maker_concept', JSON.stringify(st.persoon)); } catch (e) { /* privévenster */ }
  }
  function zetBewaarStatus(s, tekst) {
    st.bewaar.status = s; st.bewaar.tekst = tekst || null;
    OW.morph(veld('bewaar'), bewaarStatusHtml().html);
  }
  async function bewaarNu({ keepalive } = {}) {
    if (!st || !st.heeft) return null;
    clearTimeout(st.bewaar.timer);
    const p = st.persoon, sl = P().sleutel(p);
    if (sl === st.bewaar.sl) { return null; }
    if (st.bewaar.bezig) { st.bewaar.nog = true; return null; }
    st.bewaar.bezig = true;
    zetBewaarStatus('bezig');
    let a;
    try {
      a = await OW.api.post('/api/profiel/persoon', { persoon: p }, keepalive ? { keepalive: true } : undefined);
    } catch (e) {
      st.bewaar.bezig = false;
      if (!st) return null;
      if (e && e.code === 'betalen' && st.bewaar.goed) {
        // dit kost geld: terug naar wat bewaard is
        zetBewaarStatus('fout', e.fout);
        // de betaalde plek van M3-09: kapper, kliniek of tatoeëerder
        const waar = e.lijf && e.lijf.waar;
        OW.meld({ soort: 'info', titel: e.fout, naar: waar ? '/game/jij/uiterlijk?zaak=' + encodeURIComponent(waar) : undefined });
        zetPersoon(st.bewaar.goed, performance.now());
        return null;
      }
      zetBewaarStatus('fout', e && e.status && e.status < 500 ? e.fout : null);
      return null;
    }
    st.bewaar.bezig = false;
    neemAntwoord(a);
    stats.bewaard++;
    if (st && st.el.isConnected) {
      zetBewaarStatus('klaar');
      if (st.bewaar.nog) { st.bewaar.nog = false; planBewaar(); }
    }
    return a;
  }
  function neemAntwoord(a) {
    const S = w.S;
    S.profiel.char = a.stand.profiel.char;
    S.profiel.gids = Math.max(S.profiel.gids | 0, a.stand.profiel.gids | 0);
    OW.bewaar.zetRev(a.rev, JSON.stringify(a.stand));
    if (OW.opstart && OW.opstart.ik) OW.opstart.ik.straatnaam = a.straatnaam;
    if (st) {
      st.bewaar.sl = P().sleutel(a.persoon);
      st.bewaar.goed = a.persoon;
      st.gratisTot = a.gratis_tot;
      st.eigenNaam = a.straatnaam;
    }
    OW.na();
  }

  // ---------------------------------------------------------------- straatnaam
  function koppelNaam() {
    const inp = st.el.querySelector('#mk-naam');
    inp.addEventListener('input', naamGetypt);
    inp.addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); OW.doe('mk-klaar'); } });
  }
  function zetNaamStatus(status, voorstel) {
    st.naam.status = status;
    st.naam.voorstel = voorstel || [];
    const vak = veld('naamstatus');
    if (!vak) return;
    OW.morph(vak, naamStatusHtml().html);
    const vv = veld('naamveld');
    const fout = !!status && !['vrij', 'eigen', 'bezig'].includes(status);
    vv.classList.toggle('is-fout', fout);
    const inp = st.el.querySelector('#mk-naam');
    if (fout) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid');
  }
  function zetNaam(n, auto) {
    st.naam.waarde = n;
    st.naam.auto = !!auto;
    const inp = st.el.querySelector('#mk-naam');
    if (inp && inp.value !== n) inp.value = n;
    naamBord();
  }
  function naamBord() {
    const n = st.naam.waarde.trim();
    const b = veld('naambord');
    if (b.textContent !== n) b.textContent = n;
    st.doekHeel.setAttribute('aria-label', TK().pop(n));
  }
  function naamGetypt() {
    st.naam.waarde = st.el.querySelector('#mk-naam').value;
    st.naam.auto = false;
    naamBord();
    clearTimeout(st.naam.timer);
    const n = st.naam.waarde.trim();
    if (!naamVormOk(n)) { zetNaamStatus(n.length ? 'vorm' : null); return; }
    if (st.eigenNaam && n.toLowerCase() === st.eigenNaam.toLowerCase()) { zetNaamStatus('eigen'); return; }
    st.naam.timer = setTimeout(() => controleerNaam(n), 350);
  }
  async function controleerNaam(n) {
    if (!st || !st.el.isConnected) return;
    zetNaamStatus('bezig');
    let a;
    try { a = await OW.api.get('/api/straatnaam?n=' + encodeURIComponent(n)); } catch (e) {
      if (!st || st.naam.waarde.trim() !== n) return;
      zetNaamStatus(e.code === 'te_vaak' ? 'teVaak' : null);
      return;
    }
    if (!st || !st.el.isConnected || st.naam.waarde.trim() !== n) return;
    if (a.vrij) zetNaamStatus(a.eigen ? 'eigen' : 'vrij');
    else zetNaamStatus(a.reden, a.voorstel);
    OW.zeg(a.vrij ? TK().naam.vrij : TK().naam[a.reden] || '');
  }

  async function klaar() {
    const n = st.naam.waarde.trim();
    if (!naamVormOk(n)) { zetNaamStatus('vorm'); st.el.querySelector('#mk-naam').focus(); return; }
    clearTimeout(st.bewaar.timer);
    const eerste = !st.heeft;
    let a;
    try {
      a = await OW.api.post('/api/profiel/persoon', { persoon: st.persoon, straatnaam: n });
    } catch (e) {
      if (e && e.lijf && ['bezet', 'ongepast', 'gereserveerd', 'vorm'].includes(e.code)) {
        zetNaamStatus(e.code, e.lijf.voorstel);
        st.el.querySelector('#mk-naam').focus();
        return;
      }
      throw e;            // kern/actie.js toont de tekst van de server
    }
    st.heeft = true;
    try { w.sessionStorage.removeItem('ow_maker_concept'); } catch (e) { /* uit */ }
    neemAntwoord(a);
    zetNaam(a.straatnaam, false);
    zetNaamStatus('eigen');
    zetBewaarStatus('klaar');
    if (eerste && OW.eersteDag && OW.eersteDag.vraag) OW.eersteDag.vraag();
    onthul(a.straatnaam);
  }

  // ---------------------------------------------------------------- onthulling
  function onthul(naam) {
    const tk = TK(), o = veld('onthul');
    veld('onthulnaam').textContent = naam;
    veld('onthulzin').textContent = tk.onthulZin(naam);
    const c = o.querySelector('[data-onthulpop]');
    const hh = Math.min(560, Math.round(w.innerHeight * 0.62));
    const spec = P().spec(st.persoon);
    const d = P().beeldNu(spec, { beeld: 'heel', maat: hh, dpr: dpr(), lod: 'hoog', houding: houdingNu(), aan: st.aan });
    c.width = d.width; c.height = d.height;
    c.style.blockSize = hh + 'px';
    c.getContext('2d').drawImage(d, 0, 0);
    o.hidden = false;
    o.classList.remove('is-open'); void o.offsetWidth; o.classList.add('is-open');
    st.onthulTerug = document.activeElement;
    OW.naTekenen(() => { const k = o.querySelector('.knop--hoofd'); if (k) k.focus({ preventScroll: true }); });
  }
  function onthulDicht() {
    const o = veld('onthul');
    o.hidden = true;
    o.classList.remove('is-open');
    if (st.onthulTerug && st.onthulTerug.isConnected) st.onthulTerug.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- invoer
  const isTyp = el => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
  function koppel(el) {
    el.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-groep], .mk-rond, .mk-houding, .mk-tab');
      if (b) { b.classList.add('is-druk'); const weg = () => { b.classList.remove('is-druk'); }; b.addEventListener('pointerup', weg, { once: true }); b.addEventListener('pointerleave', weg, { once: true }); }
    });
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-groep]');
      if (b && el.contains(b)) { tikTegel(b, e.timeStamp); return; }
      const tab = e.target.closest('[data-tab]');
      if (tab) { kiesTab(tab.getAttribute('data-tab')); return; }
      const hd = e.target.closest('[data-houding]');
      if (hd) {
        st.houding = hd.getAttribute('data-houding');
        werkBij();
        planPop(e.timeStamp);
        return;
      }
      const k = e.target.closest('[data-mk]');
      if (!k || k.getAttribute('aria-disabled') === 'true') return;
      const wat = k.getAttribute('data-mk'), arg = k.getAttribute('data-arg');
      if (wat === 'ongedaan') ongedaan();
      else if (wat === 'opnieuw') opnieuw();
      else if (wat === 'verras') verras(st.tab);
      else if (wat === 'verras-alles') verras(null);
      else if (wat === 'draai') zetKant(KANTEN[(KANTEN.indexOf(st.kant) + (+arg) + 3) % 3]);
      else if (wat === 'zoom') zetZoom(!st.zoom);
      else if (wat === 'alle') { st.alle[arg] = true; werkBij(); planRust(); }
      else if (wat === 'volgende') { kiesTab(TABS[TABS.indexOf(st.tab) + 1], true); st.el.querySelector('.mk-tabs').scrollIntoView({ block: 'nearest' }); }
      else if (wat === 'naam-nieuw') { zetNaam(bedenkNaam(zaadNu()), true); naamGetypt(); }
      else if (wat === 'voorstel') { zetNaam(arg, false); zetNaamStatus('vrij'); }
      else if (wat === 'onthul-dicht') onthulDicht();
      else if (wat === 'kast') trekKast(arg);
      else if (wat === 'kast-opnieuw') haalKast();
    });
    el.addEventListener('toggle', e => {
      const d = e.target.closest && e.target.closest('[data-details]');
      if (d) { st.details[d.getAttribute('data-details')] = d.open; planRust(); }
    }, true);
    // aanwijzen met de muis: de keuze na 120 ms op de pop (06 §5.2)
    el.addEventListener('pointerover', e => {
      if (e.pointerType !== 'mouse') return;
      const b = e.target.closest('[data-groep]');
      clearTimeout(st.aanwijs);
      if (!b || b.getAttribute('aria-disabled') === 'true') { if (st.toon) { st.toon = null; planPop(); } return; }
      st.aanwijs = setTimeout(() => {
        if (!st || !b.isConnected) return;
        const groep = b.getAttribute('data-groep'), v = echteWaarde(groep, st.persoon, b.getAttribute('data-w'));
        if (v === undefined) return;
        const q = KEUZES[groep].aanUit || !isAan(groep, st.persoon, v) ? metKeuze(st.persoon, groep, v) : null;
        st.toon = q;
        planPop();
      }, 120);
    });
    el.addEventListener('pointerleave', () => { clearTimeout(st.aanwijs); if (st.toon) { st.toon = null; planPop(); } });
    el.addEventListener('keydown', e => {
      const b = e.target.closest && e.target.closest('[role="radio"][data-groep], [role="tab"][data-tab]');
      if (!b) return;
      const rij = b.parentElement;
      const alle = [...rij.querySelectorAll(b.getAttribute('role') === 'tab' ? '[role="tab"]' : '[role="radio"]')];
      const i = alle.indexOf(b);
      const stap = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code];
      let doel = null;
      if (stap) doel = alle[(i + stap + alle.length) % alle.length];
      else if (e.code === 'Home') doel = alle[0];
      else if (e.code === 'End') doel = alle[alle.length - 1];
      else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') doel = b;
      if (!doel) return;
      e.preventDefault();
      e.stopPropagation();
      if (doel.getAttribute('role') === 'tab') { kiesTab(doel.getAttribute('data-tab'), true); return; }
      for (const x of alle) x.setAttribute('tabindex', x === doel ? '0' : '-1');
      doel.focus();
      if (doel.getAttribute('aria-checked') !== 'true' || e.code === 'Space' || e.code === 'Enter') tikTegel(doel, e.timeStamp);
    });
  }
  // sneltoetsen voor de hele pagina; de luisteraar ruimt zichzelf op als de pagina weg is
  let sneltoetsWeg = null;
  function sneltoets(e) {
    if (!st || !st.el.isConnected) { if (sneltoetsWeg) { sneltoetsWeg(); sneltoetsWeg = null; } return; }
    const onthulOpen = !veld('onthul').hidden;
    if (onthulOpen) { if (e.code === 'Escape') { e.preventDefault(); onthulDicht(); } return; }
    if (isTyp(e.target) || document.querySelector('dialog[open]')) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) opnieuw(); else ongedaan(); return; }
    if (ctrl && e.code === 'KeyY') { e.preventDefault(); opnieuw(); return; }
    if (ctrl || e.altKey) return;
    if (e.code === 'KeyR') { e.preventDefault(); verras(e.shiftKey || st.tab === 'naam' ? null : st.tab); }
    else if (e.code === 'KeyQ') { e.preventDefault(); zetKant(KANTEN[(KANTEN.indexOf(st.kant) + 2) % 3]); }
    else if (e.code === 'KeyE') { e.preventDefault(); zetKant(KANTEN[(KANTEN.indexOf(st.kant) + 1) % 3]); }
    else if (e.code === 'KeyZ') { e.preventDefault(); zetZoom(!st.zoom); }
    else if (/^Digit[1-5]$/.test(e.code)) { e.preventDefault(); kiesTab(TABS[+e.code.slice(5) - 1], true); }
  }

  // ---------------------------------------------------------------- maat van het toneel
  function zetMaat() {
    const doos = st.el.querySelector('[data-popdoos]');
    const r = doos.getBoundingClientRect();
    const hh = Math.max(160, Math.round(r.height));
    const vb = P().BEELDEN.heel;
    const bb = Math.round(hh * vb[2] / vb[3]);
    if (st.maat.heel === hh && st.maat.b === bb) return false;
    st.maat.heel = hh; st.maat.b = bb;
    const kop = Math.min(Math.round(r.width), Math.round(hh * 0.92));
    st.maat.kop = kop;
    const d = dpr();
    st.doekHeel.style.blockSize = hh + 'px'; st.doekHeel.style.inlineSize = bb + 'px';
    st.doekHeel.width = bb * d; st.doekHeel.height = hh * d;
    st.doekKop.style.blockSize = kop + 'px'; st.doekKop.style.inlineSize = kop + 'px';
    st.doekKop.width = kop * d; st.doekKop.height = kop * d;
    st.popSl = null;
    return true;
  }

  // ---------------------------------------------------------------- de pagina
  OW.pagina('maker', {
    pad: PAD, titel: 'Je personage',
    bouw(root, p) {
      const tk = TK();
      if (!tk || !ED() || !P()) { OW.fout(new Error('maker: teksten of personage ontbreken'), 'maker'); return; }
      const S = w.S;
      const heeft = heeftPersoon(S);
      let persoon = heeft ? P().schoon(S.profiel.char) : null;
      if (!persoon) { try { const c = JSON.parse(w.sessionStorage.getItem('ow_maker_concept') || 'null'); if (c) persoon = P().schoon(c); } catch (e) { persoon = null; } }
      if (!persoon) persoon = P().VOORBEELDEN[0];
      const eigen = (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || '';
      const vraagTab = new URLSearchParams(location.search).get('tab');
      st = {
        el: null, persoon, heeft, tab: TABS.includes(vraagTab) ? vraagTab : 'lichaam', kant: 'voor', zoom: false, houding: null, toon: null,
        terug: [], vooruit: [], versie: 0, alle: {}, details: {}, wacht: [], verwerkGepland: false, popGepland: false, popSl: null, popFijn: false,
        meetPop: 0, rustTot: 0, rustGepland: false, warmSl: null, maat: {}, gratis: null, gratisTot: null, eigenNaam: eigen, naamGeopend: false,
        naam: eigen ? { waarde: eigen, auto: false, status: 'eigen', voorstel: [] } : { waarde: bedenkNaam(zaadNu()), auto: true, status: null, voorstel: [] },
        bewaar: { timer: 0, status: null, sl: heeft ? P().sleutel(persoon) : null, goed: heeft ? persoon : null, bezig: false, nog: false }
      };
      const doos = document.createElement('div');
      OW.morph(doos, paginaHtml().html);
      const el = doos.firstElementChild;
      root.append(el);
      st.el = el;
      // de kleding blijft in de hele maker gelijk (de basiskleding van wie je was toen je binnenkwam), zodat een andere bouw of
      // een ander gezicht je niet ook andere kleren geeft
      st.aan = st.basisAan = P().basisKleding(P().spec(persoon));
      st.aanSl = JSON.stringify(st.aan);
      st.doekHeel = el.querySelector('[data-pop="heel"]');
      st.doekKop = el.querySelector('[data-pop="kop"]');
      bouwPaneel(st.tab);
      for (const t of TABS) el.querySelector(`[data-paneel="${t}"]`).hidden = t !== st.tab;
      if (st.tab === 'naam') { st.naamGeopend = true; koppelNaam(); }
      if (st.tab === 'gezicht') { st.zoom = true; el.querySelector('.mk-toneel').setAttribute('data-zoom', 'ja'); }
      zetMaat();
      werkBij();
      koppel(el);
      if (sneltoetsWeg) sneltoetsWeg();
      sneltoetsWeg = OW.toets(sneltoets);        // centrale toetsafhandeling (kern/actie.js)
      tekenPop();
      st.rustTot = performance.now() + 900;
      // het decor: dezelfde grachtenstraat als op Start en Jij, één keer getekend
      const straat = el.querySelector('[data-straat]');
      OW.naTekenen(() => { if (OW.straatbeeld && st && straat.isConnected) OW.straatbeeld.teken(straat, { zaad: 23 }); });
      // een andere schermmaat: het doek opnieuw op maat
      if (w.ResizeObserver) {
        const ro = new ResizeObserver(() => { if (!st || !el.isConnected) { ro.disconnect(); return; } if (zetMaat()) tekenPop(); });
        ro.observe(el.querySelector('[data-popdoos]'));
      }
      w.addEventListener('scroll', function scr() { if (!st || !el.isConnected) { w.removeEventListener('scroll', scr); return; } planRust(); }, { passive: true });
      // je kast: wat je bezit en draagt (alleen met een account dat al een personage heeft)
      if (heeft) haalKast();
      // wat de server zegt over gratis veranderen (één verzoek)
      OW.api.get('/api/profiel').then(a => {
        if (!st || !el.isConnected) return;
        st.gratis = a.gratis; st.gratisTot = a.gratis_tot;
        if (!st.heeft && a.straatnaam && !st.naam.waarde) zetNaam(a.straatnaam, false);
        zetBewaarStatus(st.bewaar.status);
        werkBij();
      }, () => {});

      p.actie('mk-klaar', klaar);
      // weg van de pagina (of het tabblad dicht): wat nog niet bewaard is meteen sturen
      const mijn = st;
      const opruim = () => { if (mijn.heeft && mijn.bewaar.timer && P().sleutel(mijn.persoon) !== mijn.bewaar.sl) { clearTimeout(mijn.bewaar.timer); OW.api.post('/api/profiel/persoon', { persoon: mijn.persoon }, { keepalive: true }).then(neemAntwoord, () => {}); } };
      w.addEventListener('pagehide', opruim);
      const mo = new MutationObserver(() => {
        if (el.isConnected) return;
        mo.disconnect();
        w.removeEventListener('pagehide', opruim);
        opruim();
        if (st === mijn) st = null;
      });
      mo.observe(root, { childList: true });
    }
  });

  OW.maker = {
    PAD, stats, get st() { return st; },
    open(o) { OW.ga(PAD + (o && o.tab ? '?tab=' + encodeURIComponent(o.tab) : '')); },
    bewaarNu: () => bewaarNu()
  };
})(globalThis);
