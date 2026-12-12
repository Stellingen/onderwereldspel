/* paginas/jij-uitrusting.js (M3-07; ontwerp 06 §6.1 tot §6.8, 03 §4.7, STIJL.md §1 en §3): Jij › Uitrusting.
 *
 * Een paskamer: je personage groot in beeld met de twaalf plekken eromheen, daarnaast wat je outfit doet en je bewaarde
 * outfits, en daaronder Jouw kast, Winkels en Verzameling.
 *
 * Een tik op een stuk past het meteen: de pop wordt in dezelfde handler opnieuw getekend (zonder op de server te wachten)
 * en het vergelijkvak zegt in gewone woorden wat het oplevert, wat het kost en wat er verandert tegenover wat je nu draagt.
 * Pas daarna kies je Aantrekken (kast) of Kopen (winkel); die gaan naar de server, die alles beslist (prijs, voorraad van
 * vandaag, bezit, wat je draagt en het effect). De browser rekent het effect alleen voor het voorbeeld uit, met dezelfde
 * code als de server (OW.Catalogus.fx uit gedeeld/persoon/catalogus.js).
 *
 * Gegevens: GET /api/uitrusting; acties POST /api/uitrusting/{koop,verkoop,aan,toon,outfit,draag} (server/routes/winkel.js).
 * Teksten: teksten/uitrusting.js (OW.teksten.uitrusting).
 * Tekenen: OW.Persoon (spec, lijst, naarCanvas). Zolang de snitfamilies van M3-K er niet zijn, tekent de tekenaar alleen
 * de basiskleding (shirt, broek, schoenen, jas, hoed); `tekenAan` zet de stukken uit de catalogus daarop om.
 *
 *   OW.uitrusting.stats   {pop: [ms van tik tot getekend], frame: [ms van tik tot het volgende beeld]}
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const PAD = '/game/jij/uitrusting';
  const TX = () => (OW.teksten && OW.teksten.uitrusting) || null;
  const CAT = () => OW.Catalogus || null;
  const P = () => OW.Persoon;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const euro = (c, soort) => OW.geld.tekst(c, { soort: soort || 'kosten' });
  const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const nu = () => OW.nu();

  const LINKS = ['hoofd', 'gezicht', 'oor', 'nek', 'bovenlijf', 'jas'];
  const RECHTS = ['handen', 'pols', 'ring', 'tas', 'broek', 'schoenen'];
  const ICO = { hoofd: 'pet', gezicht: 'bril', oor: 'stip', nek: 'diamant', bovenlijf: 'shirt', jas: 'jas', handen: 'handschoen',
    pols: 'horloge', ring: 'zegelring', tas: 'tas', broek: 'broek', schoenen: 'schoen' };
  const ZELD_KLASSE = { G: 'gewoon', O: 'ongewoon', Z: 'zeldzaam', E: 'episch', L: 'legendarisch' };
  const POP_H = { smal: 300, breed: 470 };      // gelijk aan --uit-pop in css/40-schermen/uitrusting.css
  const breed = () => !!(w.matchMedia && w.matchMedia('(min-width: 1024px)').matches);
  const dpr = () => Math.min(2, Math.max(1, Math.round(w.devicePixelRatio || 1)));

  const stats = { pop: [], frame: [] };
  OW.uitrusting = { stats, st: null };
  let st = null;

  // ---------------------------------------------------------------- gegevens
  function neem(d) {
    if (!d || !d.kast) return d;
    st.d = d;
    st.fout = null;
    st.v++;
    if (st.lokaal && JSON.stringify(st.lokaal) === JSON.stringify(d.kast.aan)) st.lokaal = null;
    if (!st.munt || !st.d.winkels.some(x => x.munten.includes(st.munt))) st.munt = 'bank';
    OW.na(false);
    if (st.pop) tekenPop('hoog');
    return d;
  }
  function haal() {
    if (st.bezig) return st.bezig;
    const mijn = st;
    st.bezig = OW.api.get('/api/uitrusting').then(d => { if (mijn === st) neem(d); return d; },
      e => { if (mijn === st) { st.fout = e; st.v++; OW.na(false); } throw e; }).finally(() => { mijn.bezig = null; });
    return st.bezig;
  }

  const stuk = id => { const C = CAT(); return C && C.PER_ID[id] ? C.PER_ID[id] : null; };
  const verborgen = id => !!(st.d && st.d.verborgen.includes(id));
  const aanNu = () => (st.lokaal || (st.d ? st.d.kast.aan : {}));
  const toonNu = () => (st.d ? st.d.kast.toon : {});
  const heeft = (id, v) => !!(st.d && st.d.bezit.some(b => b.stuk === id && (v === undefined || b.variant === v)));
  const gelijk = (a, b) => !!a && !!b && a.id === b.id && a.variant === b.variant;

  // wat er aan is met het stuk dat je past (null = uittrekken)
  function metPas(aan, pas) {
    if (!pas) return aan;
    const x = Object.assign({}, aan);
    if (pas.w) x[pas.plek] = pas.w; else delete x[pas.plek];
    return x;
  }
  // wat je ziet: uiterlijk los van effect (toon) over wat je draagt
  function zichtbaar(aan, toon, pas) {
    const z = {};
    const C = CAT();
    for (const p of C.PLEKKEN) {
      if (pas && pas.plek === p) { if (pas.w) z[p] = pas.w; continue; }
      const t = toon && toon[p];
      if (t === false) continue;
      if (isObj(t)) z[p] = t;
      else if (aan[p]) z[p] = aan[p];
    }
    return z;
  }

  // kleur (hex) en materiaal van een variant, uit de paletten van het model via de catalogus
  const KLEUR = new Map();
  function kleurVan(id, variant) {
    const k = id + '|' + variant;
    let x = KLEUR.get(k);
    if (!x) {
      const s = stuk(id);
      const r = s ? CAT().stukken(persoon(), { [s.plek]: { id, variant } })[0] : null;
      x = r && r.c ? { c: r.c.c, c2: r.c2 ? r.c2.c : null, mat: r.mat || null } : { c: '#7c7f84', c2: null, mat: null };
      KLEUR.set(k, x);
    }
    return x;
  }

  // ---------------------------------------------------------------- de pop
  function persoon() {
    const ch = w.S && w.S.profiel && isObj(w.S.profiel.char) && Object.keys(w.S.profiel.char).length ? w.S.profiel.char : null;
    return ch || P().VOORBEELDEN[0];
  }
  let specCache = null;
  function specNu() {
    const p = persoon();
    const sl = JSON.stringify(p);
    if (!specCache || specCache.sl !== sl) specCache = { sl, spec: P().spec(p) };
    return specCache.spec;
  }

  // De stukken uit de catalogus omgezet naar de basiskleding die de tekenaar nu kent (persoon-lijst.js basisKleding).
  const TEE = ['hemd', 'tee', 'polo', 'tacshirt', 'croptop'];
  const JEANS = ['jeans', 'skinny', 'cargo', 'kort'];
  const SNEAK = ['sneaker', 'sneaker-grof', 'slipper'];
  const HOED = { pet: 'pet', kepie: 'pet', flatcap: 'pet', beanie: 'muts', bontmuts: 'muts', skimasker: 'muts', bandana: 'muts',
    gleufhoed: 'hoed', baret: 'hoed', bucket: 'hoed', helm: 'helm', bouwhelm: 'helm' };
  function tekenAan(z) {
    const b = z.bovenlijf, j = z.jas, br = z.broek, sc = z.schoenen, hd = z.hoofd;
    if (!b && !j && !br && !sc && !hd) return null;          // niets: de tekenaar kiest zelf de basiskleding van deze persoon
    const S = id => stuk(id);
    const aan = { boven: 'tee', bovenKleur: 'grijs', onder: 'jeans', onderKleur: 'blauw', schoen: 'sneaker', schoenKleur: 'wit' };
    if (b) { aan.boven = TEE.includes(S(b.id).snit) ? 'tee' : 'lang'; aan.bovenKleur = kleurVan(b.id, b.variant).c; }
    if (j) {
      const k = kleurVan(j.id, j.variant), sn = S(j.id).snit;
      aan.jas = k.c;
      aan.jasMat = k.mat === 'leer' || sn === 'leer' || sn === 'bontjas' ? 'leer' : 'bomber';
      if (S(j.id).bedekt && S(j.id).bedekt.includes('broek')) aan.onderKleur = k.c;
    }
    if (br) { aan.onder = JEANS.includes(S(br.id).snit) ? 'jeans' : 'pantalon'; aan.onderKleur = kleurVan(br.id, br.variant).c; }
    if (sc) { aan.schoen = SNEAK.includes(S(sc.id).snit) ? 'sneaker' : 'net'; aan.schoenKleur = kleurVan(sc.id, sc.variant).c; }
    if (hd && HOED[S(hd.id).snit]) aan.hoed = HOED[S(hd.id).snit];
    return aan;
  }

  // voor de maker (tab Stijl): de kleding die de tekenaar moet tonen voor wat je draagt, en de kleur van een stuk
  OW.uitrusting.kleding = (aan, toon) => (CAT() ? tekenAan(zichtbaar(aan || {}, toon || {}, null)) : null);
  OW.uitrusting.kleur = (id, variant) => kleurVan(id, variant);
  OW.uitrusting.chips = f => chips(f);

  // Tekenlijsten per (wat je ziet, detail): terug naar een stuk dat je net paste kost dan alleen het tekenen.
  const LIJSTEN = new Map(), LIJSTEN_MAX = 48;
  function lijstVoor(z, lod) {
    const aan = tekenAan(z);
    const sl = specNu().sleutel + '|' + lod + '|' + (aan ? JSON.stringify(aan) : '-');
    let l = LIJSTEN.get(sl);
    if (l) { LIJSTEN.delete(sl); LIJSTEN.set(sl, l); return l; }
    const opties = { beeld: 'heel', lod };
    if (aan) opties.aan = aan;
    l = P().lijst(specNu(), opties);
    LIJSTEN.set(sl, l);
    while (LIJSTEN.size > LIJSTEN_MAX) LIJSTEN.delete(LIJSTEN.keys().next().value);
    return l;
  }
  // In rustige momenten alvast de lijsten voor de eerste stukken in beeld maken (één per keer, nooit vlak na een tik).
  let voorTimer = 0, laatsteTik = 0;
  function voorbereiden() {
    clearTimeout(voorTimer);
    voorTimer = setTimeout(function stap() {
      if (!st || !st.d || !st.pop) return;
      if (performance.now() - laatsteTik < 400) { voorTimer = setTimeout(stap, 400); return; }
      const knoppen = [...document.querySelectorAll('.uit-stuk[data-arg]')].slice(0, 40);
      for (const b of knoppen) {
        if (bereid(b.dataset.arg)) { voorTimer = (w.requestIdleCallback || setTimeout)(stap, { timeout: 600 }); return; }
      }
    }, 300);
  }
  // de lijst voor één kaart klaarzetten; true als er iets gemaakt is
  function bereid(arg) {
    const [bron, id, variant] = String(arg).split('|');
    const s2 = stuk(id);
    if (!s2 || !st || !st.d) return false;
    const z = zichtbaar(aanNu(), toonNu(), { bron, plek: s2.plek, w: { id, variant } });
    const aan = tekenAan(z);
    if (LIJSTEN.has(specNu().sleutel + '|midden|' + (aan ? JSON.stringify(aan) : '-'))) return false;
    lijstVoor(z, 'midden');
    return true;
  }

  function tekenPop(lod) {
    const c = st && st.pop;
    if (!c || !c.isConnected || !CAT() || !P() || !P().naarCanvas) return;
    const l = lijstVoor(zichtbaar(aanNu(), toonNu(), st.pas), lod || 'midden');
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    P().naarCanvas(ctx, l, { dpr: st.dpr, breedte: st.popB, hoogte: st.popH });
    st.fijn = lod === 'hoog';
  }
  // na een tik: eerst snel (midden), als het daarna even rustig is in vol detail
  let fijnTimer = 0;
  function tekenNaTik(t0) {
    laatsteTik = t0;
    tekenPop('midden');
    stats.pop.push(Math.round((performance.now() - t0) * 10) / 10);
    if (stats.pop.length > 200) stats.pop.shift();
    w.requestAnimationFrame(() => { stats.frame.push(Math.round((performance.now() - t0) * 10) / 10); if (stats.frame.length > 200) stats.frame.shift(); });
    clearTimeout(fijnTimer);
    fijnTimer = setTimeout(() => { if (st) tekenPop('hoog'); }, 260);
  }
  function zetMaat() {
    if (!st || !st.pop) return;
    let boven = 0;
    for (const el of document.querySelectorAll('.hud, .doelstrook')) {
      const cs = w.getComputedStyle(el);
      if (cs.position === 'sticky' || cs.position === 'fixed') boven = Math.max(boven, el.getBoundingClientRect().bottom - Math.max(0, w.scrollY > 0 ? 0 : 0));
    }
    const uitEl = st.pop.closest('.uit');
    if (uitEl && boven) uitEl.style.setProperty('--uit-boven', Math.round(boven) + 'px');
    const hh = breed() ? POP_H.breed : POP_H.smal;
    const bb = Math.round(hh * 220 / 430);                        // uitsnede 'heel' van de tekenaar is 220 × 430
    st.popB = bb; st.popH = hh; st.dpr = dpr();
    st.pop.style.setProperty('--pop-b', bb + 'px');
    st.pop.width = bb * st.dpr; st.pop.height = hh * st.dpr;
  }

  // ---------------------------------------------------------------- effecten
  const fx = aan => CAT().fx(aan);
  function verschillen(oud, nieuw) {
    const C = CAT(), uit = [];
    for (const k of C.EFFECTEN) {
      const a = oud.eff[k], b = nieuw.eff[k];
      if (Math.abs(a - b) < 0.05) continue;
      uit.push({ k, a, b, beter: b > a });
    }
    return uit;
  }
  const effTekst = (k, n) => TX().waarde(k, n);

  function chips(f) {
    const t = TX(), C = CAT();
    const plus = C.EFFECTEN.filter(k => f[k] > 0), min = C.EFFECTEN.filter(k => f[k] < 0);
    return h`${plus.map(k => h`<span class="uit-chip uit-chip--plus">${t.chip(k, f[k])}</span>`)}${min.map(k => h`<span class="uit-chip uit-chip--min">${t.chip(k, f[k])}</span>`)}`;
  }
  function zinnen(s) {
    const t = TX(), C = CAT();
    const plus = C.EFFECTEN.filter(k => s.fx[k] > 0), min = C.EFFECTEN.filter(k => s.fx[k] < 0);
    const stijl = C.STIJLEN[s.stijl];
    return h`<div class="uit-zinnen">
      <p class="uit-zinnen__kop">${t.levert}</p>
      <ul class="uit-zinnen__lijst uit-zinnen__lijst--plus">${plus.map(k => h`<li>${ico('pijl-op', 'ico ico--s')}<span>${t.effectZin(k, s.fx[k])}</span></li>`)}</ul>
      <p class="uit-zinnen__kop">${t.kost}</p>
      <ul class="uit-zinnen__lijst uit-zinnen__lijst--min">${min.map(k => h`<li>${ico('pijl-neer', 'ico ico--s')}<span>${t.effectZin(k, s.fx[k])}</span></li>`)}</ul>
      <p class="uit-zinnen__reden">${t.reden(stijl.naam, stijl.reden)}</p></div>`;
  }

  // ---------------------------------------------------------------- stukjes html
  function staal(id, variant, plek) {
    const k = kleurVan(id, variant);
    const st2 = k.c2 ? `--k:${k.c};--k2:${k.c2}` : `--k:${k.c};--k2:${k.c}`;
    return h`<span class="uit-staal${k.mat === 'metaal' || k.mat === 'glans' || k.mat === 'lak' ? ' uit-staal--glans' : ''}" style="${st2}" aria-hidden="true">${ico(ICO[plek], 'ico uit-staal__ico')}</span>`;
  }
  const zeldLabel = s => h`<span class="uit-zeld uit-zeld--${ZELD_KLASSE[s.zeldzaamheid]}"><i aria-hidden="true"></i>${TX().zeld[s.zeldzaamheid]}</span>`;
  const variantNaam = (s, v) => { const x = s.varianten.find(y => y.id === v); return x ? x.naam : v; };

  function slotHtml(plek) {
    const t = TX();
    const aan = aanNu(), z = zichtbaar(aan, toonNu(), st.pas);
    const w2 = z[plek], s = w2 ? stuk(w2.id) : null;
    const f = fx(metPas(aan, st.pas));
    const bedekt = s && f.bedekt.includes(s.id);
    const pas = st.pas && st.pas.plek === plek;
    const verborgenT = toonNu()[plek] === false && !pas;
    const label = t.plekken[plek] + ': ' + (s ? s.naam : verborgenT ? t.verbergen : t.leegPlek);
    return h`<button type="button" class="uit-slot${s ? ' uit-slot--vol uit-slot--' + ZELD_KLASSE[s.zeldzaamheid] : ''}${pas ? ' is-pas' : ''}${bedekt ? ' is-bedekt' : ''}"
      data-actie="uit-plek" data-arg="${plek}" aria-pressed="${st.plek === plek ? 'true' : 'false'}" aria-label="${label}" title="${label}">
      ${s ? staal(s.id, w2.variant, plek) : h`<span class="uit-staal uit-staal--leeg" aria-hidden="true">${ico(ICO[plek], 'ico uit-staal__ico')}</span>`}
      <span class="uit-slot__naam" aria-hidden="true">${t.plekken[plek]}</span></button>`;
  }

  // ---------------------------------------------------------------- de kaart van een stuk in het raster
  function kaart(bron, s, variant, extra) {
    const t = TX();
    const aan = aanNu();
    const isAan = gelijk(aan[s.plek], { id: s.id, variant });
    const isToon = isObj(toonNu()[s.plek]) && gelijk(toonNu()[s.plek], { id: s.id, variant });
    const arg = [bron, s.id, variant, extra && extra.winkel ? extra.winkel : ''].join('|');
    const gekozen = st.pas && st.pas.w && st.pas.w.id === s.id && st.pas.w.variant === variant && st.pas.bron === bron;
    let stand = '';
    if (bron === 'winkel') {
      if (heeft(s.id, variant)) stand = h`<span class="uit-stand uit-stand--heb">${ico('vink', 'ico ico--s')}${t.inKast}</span>`;
      else if (st.d.rang < s.rang) stand = h`<span class="uit-stand uit-stand--slot">${ico('slot', 'ico ico--s')}${OW.geld.tekst(extra.prijs, { soort: 'kosten' })}</span>`;
      else stand = h`<span class="uit-stand uit-stand--prijs">${euro(extra.prijs)}</span>`;
    } else if (isAan) stand = h`<span class="uit-stand uit-stand--aan">${ico('vink', 'ico ico--s')}${t.aan}</span>`;
    else if (isToon) stand = h`<span class="uit-stand uit-stand--aan">${ico('oog', 'ico ico--s')}${t.getoond}</span>`;
    return h`<li><button type="button" class="uit-stuk uit-stuk--${ZELD_KLASSE[s.zeldzaamheid]}${extra && extra.nieuw ? ' uit-stuk--etalage' : ''}" data-actie="uit-pas" data-arg="${arg}" aria-pressed="${gekozen ? 'true' : 'false'}">
      ${staal(s.id, variant, s.plek)}
      <span class="uit-stuk__tekst">
        <span class="uit-stuk__naam">${s.naam}</span>
        <span class="uit-stuk__sub">${zeldLabel(s)}<span>${variantNaam(s, variant)}</span></span>
        <span class="uit-stuk__chips">${chips(s.fx)}</span>
      </span>
      ${stand}</button></li>`;
  }

  // ---------------------------------------------------------------- vergelijken (wat je past tegenover wat je draagt)
  function vergelijkHtml() {
    const t = TX(), C = CAT();
    const pas = st.pas;
    if (!pas) return '';
    const aan = aanNu();
    const oud = aan[pas.plek] ? stuk(aan[pas.plek].id) : null;
    const s = pas.w ? stuk(pas.w.id) : null;
    const fOud = fx(aan), fNieuw = fx(metPas(aan, pas));
    const vers = verschillen(fOud, fNieuw);
    const uitOud = fOud.uit, uitNieuw = fNieuw.uit;
    let knoppen = '';
    if (pas.bron === 'winkel' && s) {
      const r = st.d.winkels.find(x => x.id === pas.winkel);
      const rek = r && r.rekken.find(x => x.stuk === s.id && x.variant === pas.w.variant);
      const prijs = rek ? rek.prijs : s.prijs;
      const munten = r ? r.munten : ['bank'];
      const munt = munten.includes(st.munt) ? st.munt : munten[munten.length - 1];
      const saldo = (w.T && w.T.tegoed && +w.T.tegoed[munt]) || 0;
      let reden = '';
      if (heeft(s.id, pas.w.variant)) reden = t.inKast;
      else if (st.d.rang < s.rang) reden = t.rangSlot(rangNaam(s.rang));
      else if (saldo < prijs) reden = t.teWeinig(euro(saldo, 'bezit'), euro(prijs), munt);
      knoppen = h`<div class="uit-pas__knoppen">
          <button type="button" class="knop knop--hoofd" data-actie="uit-koop"${reden ? OW.ruw(' aria-disabled="true" aria-describedby="uit-reden"') : ''}>${t.kopen(euro(prijs))}</button>
          ${munten.length > 1 ? h`<div class="schakel" role="group" aria-label="${t.betaalMet}">
          ${munten.map(m => h`<button type="button" data-actie="uit-munt" data-arg="${m}" aria-pressed="${m === munt ? 'true' : 'false'}">${t.munt[m]}</button>`)}</div>` : ''}</div>
        ${reden ? h`<p class="uit-reden" id="uit-reden">${reden}</p>` : ''}`;
    } else if (pas.bron === 'kast') {
      const draagt = s ? gelijk(aan[pas.plek], pas.w) : !aan[pas.plek];
      const b = s ? st.d.bezit.find(x => x.stuk === s.id && x.variant === pas.w.variant) : null;
      const kanTonen = s && !draagt;
      knoppen = h`<div class="uit-pas__knoppen">
          ${draagt ? h`<button type="button" class="knop knop--hoofd" data-actie="uit-trek" data-arg="uit">${t.uittrekkenKnop}</button>`
            : h`<button type="button" class="knop knop--hoofd" data-actie="uit-trek" data-arg="aan">${s ? t.aantrekken : t.uittrekkenKnop}</button>`}
          ${kanTonen ? h`<button type="button" class="knop" data-actie="uit-toon" data-arg="stuk" title="${t.alleenTonenUitleg}">${t.alleenTonen}</button>` : ''}</div>
        ${b && !draagt ? h`<p class="uit-verkoop"><button type="button" class="link" data-actie="uit-verkoop">${t.verkopen(euro(b.terug, 'bezit'))}</button>
          <span class="kleur-2">${b.volTot && b.volTot > nu() ? t.verkopenVol(OW.tijd.klok(b.volTot)) : t.verkopenKwart}</span></p>` : ''}`;
    }
    if (pas.net) knoppen = h`<p class="uit-net">${ico('vink', 'ico ico--s')}<span>${t.gekochtZin}</span></p>${knoppen}`;
    const titel = s ? s.naam : t.uittrekken(oud ? oud.naam : t.plekken[pas.plek]);
    const sub = s ? (oud && oud.id !== s.id ? t.inPlaatsVan(oud.naam) : oud ? t.jeDraagt : t.legePlek) : '';
    return h`<section class="kaart uit-pas" aria-labelledby="uit-pas-titel">
      <div class="uit-pas__kop">${s ? staal(s.id, pas.w.variant, s.plek) : ''}
        <div><h2 class="kaart__titel" id="uit-pas-titel">${titel}</h2>
        ${s ? h`<p class="uit-pas__sub">${zeldLabel(s)}<span>${C.STIJLEN[s.stijl].naam}</span><span>${variantNaam(s, pas.w.variant)}</span></p>` : ''}
        ${sub ? h`<p class="kleur-2 uit-pas__plaats">${sub}</p>` : ''}</div>
        <button type="button" class="knop knop--stil knop--icoon uit-pas__sluit" data-actie="uit-terug" title="${t.terug}">${ico('kruis')}<span class="vh">${t.terug}</span></button></div>
      ${s ? zinnen(s) : ''}
      ${s && fNieuw.bedekt.includes(s.id) ? h`<p class="uit-bedekt">${ico('info', 'ico ico--s')}${t.bedekt}</p>` : ''}
      <div class="uit-verschil">
        <p class="uit-verschil__kop">${t.verschilTitel}</p>
        ${s && !oud && vers.length ? h`<p class="kleur-2 uit-klein">${t.verschilErbij()}</p>` : vers.length ? h`<ul class="uit-verschil__lijst">${vers.map(x => h`<li class="${x.beter ? 'is-beter' : 'is-slechter'}">${t.effectZin(x.k, x.b - x.a)}</li>`)}</ul>`
          : h`<p class="kleur-2">${t.verschilGeen}</p>`}
        ${uitOud !== uitNieuw ? h`<p class="uit-verschil__uit">${ico('masker', 'ico ico--s')}${uitNieuw ? t.uitstraling[uitNieuw] : t.uitGeen}</p>` : ''}
      </div>
      ${knoppen}</section>`;
  }
  function rangNaam(r) { const R = OW.regels && OW.regels.rangen; return R && R.RANGEN && R.RANGEN[r] ? R.RANGEN[r].naam : 'rang ' + r; }

  // ---------------------------------------------------------------- bovenaan: het totaal van je outfit in gewone woorden
  // groen wat je outfit oplevert, rood wat het kost; tijdens het passen met het stuk dat je past erbij
  function somHtml() {
    const t = TX(), C = CAT();
    const f = fx(metPas(aanNu(), st.pas));
    const plus = C.EFFECTEN.filter(k => f.eff[k] >= 0.05), min = C.EFFECTEN.filter(k => f.eff[k] <= -0.05);
    const leeg = !plus.length && !min.length;
    return h`<section class="kaart uit-som${st.pas ? ' is-pas' : ''}" aria-labelledby="uit-som-titel" aria-live="polite">
      <h2 class="uit-som__titel" id="uit-som-titel">${st.pas ? t.somPas : t.somTitel}</h2>
      ${leeg ? h`<p class="kleur-2 uit-klein">${t.somLeeg}</p>` : h`<div class="uit-som__kolommen">
        <div><p class="uit-som__kop uit-som__kop--plus">${ico('pijl-op', 'ico ico--s')}${t.somPlus}</p>
          ${plus.length ? h`<ul class="uit-som__lijst uit-som__lijst--plus">${plus.map(k => h`<li>${t.effectZin(k, f.eff[k])}</li>`)}</ul>` : h`<p class="kleur-2 uit-klein">${t.somGeenPlus}</p>`}</div>
        <div><p class="uit-som__kop uit-som__kop--min">${ico('pijl-neer', 'ico ico--s')}${t.somMin}</p>
          ${min.length ? h`<ul class="uit-som__lijst uit-som__lijst--min">${min.map(k => h`<li>${t.effectZin(k, f.eff[k])}</li>`)}</ul>` : h`<p class="kleur-2 uit-klein">${t.somGeenMin}</p>`}</div>
      </div>`}</section>`;
  }

  // ---------------------------------------------------------------- wat je outfit doet
  function totaalHtml() {
    const t = TX(), C = CAT();
    const aan = aanNu();
    const f = fx(aan);
    const fp = st.pas ? fx(metPas(aan, st.pas)) : null;
    const rijen = C.EFFECTEN.filter(k => f.plus[k] || f.min[k] || (fp && (fp.plus[k] || fp.min[k])));
    const uitN = f.uit ? f.telt.reduce((s, id) => s + (C.STIJLEN[C.PER_ID[id].stijl].uit === f.uit ? (C.TELT_ALS[id] || 1) : 0), 0) : 0;
    const past = C.KLUSSOORTEN.filter(s => f.uit && C.UITSTRALING[f.uit].past.includes(s));
    const niet = C.KLUSSOORTEN.filter(s => f.uit && C.UITSTRALING[f.uit].niet.includes(s));
    const sets = Object.keys(f.sets).filter(s => f.sets[s] >= 2).sort((a, b) => f.sets[b] - f.sets[a]);
    const teltVanaf = st.d.kast.teltVanaf;
    return h`<section class="kaart uit-totaal" aria-labelledby="uit-totaal-titel">
      <div class="kaart__kop"><div><h2 class="kaart__titel" id="uit-totaal-titel">${t.totaalTitel}</h2>
        <p class="kaart__sub">${teltVanaf > nu() ? h`${ico('klok', 'ico ico--s')} ${t.teltNog} ${OW.tot(teltVanaf)}` : t.teltWel}</p></div></div>
      ${f.uit ? h`<p class="uit-uit"><span class="chip chip--messing">${ico('masker', 'ico ico--s')}${t.uitBadge(t.uitstraling[f.uit], uitN)}</span></p>
          <ul class="uit-uit__lijst">${past.length ? h`<li class="is-beter">${t.uitPast(t.soortLijst(past.map(s => t.soorten[s])))}</li>` : ''}
          ${niet.length ? h`<li class="is-slechter">${t.uitNiet(t.soortLijst(niet.map(s => t.soorten[s])))}</li>` : ''}</ul>`
        : h`<p class="uit-uit"><span class="chip">${ico('masker', 'ico ico--s')}${t.uitGeen}</span></p><p class="kleur-2 uit-klein">${t.uitGeenZin}</p>`}
      ${rijen.length ? h`<ul class="uit-meters">${rijen.map(k => meter(k, f, fp))}</ul>` : ''}
      ${sets.length ? h`<div class="uit-sets"><p class="uit-zinnen__kop">${t.sets}</p><ul>${sets.map(s => {
        const m = f.sets[s];
        return h`<li><span>${t.set(C.STIJLEN[s].naam, m)}</span><span class="kleur-2">${m >= 5 ? t.setBonus(5) : m >= 3 ? t.setBonus(3) + ', ' + t.setNog(5 - m, 5) : t.setNog(3 - m, 3)}</span></li>`;
      })}</ul></div>` : ''}
      ${teltVanaf > nu() ? h`<p class="kleur-2 uit-klein">${t.teltUitleg}</p>` : ''}
    </section>`;
  }
  function meter(k, f, fp) {
    const t = TX(), C = CAT();
    const P2 = C.PLAFOND_STUKKEN[k] + (C.UITSTRALING_FX[k] || 0);
    const pos = x => (0.5 + Math.max(-1, Math.min(1, x / P2)) / 2).toFixed(3);
    const e = f.eff[k], n = fp ? fp.eff[k] : e;
    const anders = fp && Math.abs(n - e) >= 0.05;
    const zone = f.zone[k];
    return h`<li class="uit-meter${e < 0 ? ' is-min' : ''}">
      <span class="uit-meter__naam">${t.effectNaam[k]}</span>
      <span class="uit-meter__waarde">${anders ? h`<s>${effTekst(k, e)}</s> <b class="${n > e ? 'is-beter' : 'is-slechter'}">${effTekst(k, n)}</b>` : h`<b>${effTekst(k, e)}</b>`}</span>
      <span class="uit-meter__balk" aria-hidden="true" style="--a:${pos(Math.min(0, e))};--b:${pos(Math.max(0, e))}${anders ? `;--n:${pos(n)}` : ''}">
        <i class="uit-meter__vul"></i><i class="uit-meter__half"></i>${anders ? OW.ruw('<i class="uit-meter__nieuw"></i>') : ''}</span>
      ${zone !== 'vol' ? h`<span class="uit-meter__zone">${zone === 'max' ? t.vol : t.halfZone}</span>` : ''}</li>`;
  }

  // ---------------------------------------------------------------- outfits
  function outfitsHtml() {
    const t = TX();
    const d = st.d;
    const aan = aanNu();
    const n = Math.max(d.plaatsen, d.outfits.length);
    const lijst = [];
    for (let i = 0; i < n; i++) lijst.push(d.outfits[i] || null);
    return h`<section class="kaart uit-outfits" aria-labelledby="uit-of-titel">
      <div class="kaart__kop"><div><h2 class="kaart__titel" id="uit-of-titel">${t.outfitsTitel}</h2><p class="kaart__sub">${t.outfitsZin(d.plaatsen)}</p></div></div>
      <ol class="uit-of">${lijst.map((o, i) => {
        if (!o) {
          return h`<li class="uit-of__plek uit-of__plek--leeg"><span class="uit-of__nr">${i + 1}</span><span class="uit-of__naam kleur-2">${t.outfitLeeg}</span>
            ${i < d.plaatsen ? h`<button type="button" class="knop knop--klein" data-actie="uit-bewaar" data-arg="${i}">${t.outfitBewaarKort}</button>` : ''}</li>`;
        }
        const draagt = JSON.stringify(normaal(o.aan)) === JSON.stringify(normaal(aan));
        const stukken = Object.keys(o.aan || {}).filter(p => o.aan[p]).length;
        return h`<li class="uit-of__plek${draagt ? ' is-aan' : ''}"><span class="uit-of__nr">${i + 1}</span>
          <span class="uit-of__naam"><b>${o.naam}</b><span class="kleur-2">${draagt ? t.outfitDraagt : o.opSlot ? t.outfitSlot : t.outfitStukken(stukken)}</span></span>
          <span class="uit-of__knoppen">
            ${draagt ? '' : h`<button type="button" class="knop knop--klein" data-actie="uit-draag" data-arg="${i}">${t.outfitDraag}</button>`}
            ${o.opSlot ? '' : h`<button type="button" class="knop knop--klein knop--stil" data-actie="uit-bewaar" data-arg="${i}" title="${t.outfitBewaar}">${t.outfitBewaarKort}</button>`}
          </span></li>`;
      })}</ol>
      ${st.naamVoor != null ? h`<form class="uit-of__form" data-actie-submit="uit-bewaar-ok">
          <label class="veld"><span class="veld__label">${t.outfitNaam}</span>
          <input class="invoer" id="uit-of-naam" name="naam" maxlength="24" autocomplete="off" value="${st.naamWaarde}" data-actie-input="uit-naam"></label>
          <div class="uit-pas__knoppen"><button type="submit" class="knop knop--hoofd">${t.outfitBewaar}</button>
          <button type="button" class="knop knop--stil" data-actie="uit-bewaar-weg">${t.terug}</button></div></form>` : ''}
      ${d.plaatsen < 6 ? h`<p class="kleur-2 uit-klein">${t.outfitMeer}</p>` : ''}
    </section>`;
  }
  function normaal(aan) {
    const u = {};
    for (const p of CAT().PLEKKEN) if (aan && aan[p]) u[p] = { id: aan[p].id, variant: aan[p].variant };
    return u;
  }

  // ---------------------------------------------------------------- tabs en raster
  function tabsHtml() {
    const t = TX();
    return h`<div class="tabs uit-tabs" role="tablist" aria-label="${t.titel}">
      ${['kast', 'winkels', 'verzameling'].map(k => h`<button type="button" role="tab" class="tab" id="uit-tab-${k}" aria-controls="uit-paneel" aria-selected="${st.tab === k ? 'true' : 'false'}" tabindex="${st.tab === k ? '0' : '-1'}" data-actie="uit-tab" data-arg="${k}">${t.tabs[k]}</button>`)}</div>`;
  }
  function plekFilter(metAlles, telling) {
    const t = TX(), C = CAT();
    const lijst = (metAlles ? ['alles'] : []).concat(C.PLEKKEN);
    return h`<div class="uit-plekken" role="group" aria-label="${t.plekken.hoofd}">${lijst.map(p => h`<button type="button" class="uit-plekknop" data-actie="uit-filter" data-arg="${p}" aria-pressed="${st.plek === p ? 'true' : 'false'}">
      ${p === 'alles' ? '' : ico(ICO[p], 'ico ico--s')}<span>${p === 'alles' ? t.alles : t.plekken[p]}</span>${telling && telling[p] ? h`<small>${telling[p]}</small>` : ''}</button>`)}</div>`;
  }

  function kastHtml() {
    const t = TX(), C = CAT();
    const b = st.d.bezit.filter(x => C.PER_ID[x.stuk] && !verborgen(x.stuk));
    if (!b.length) {
      const goedkoop = Math.min(...st.d.winkels[0].rekken.map(r => r.prijs).filter(x => x > 0));
      return h`<div class="leeg uit-leeg"><span class="leeg__ico">${ico('hanger')}</span><h2 class="leeg__titel">${t.kastLeeg}</h2>
        <p>${t.kastLeegZin(euro(goedkoop))}</p><button type="button" class="knop knop--hoofd" data-actie="uit-tab" data-arg="winkels">${t.naarWinkels}</button></div>`;
    }
    const tel = { alles: b.length };
    for (const x of b) { const p = C.PER_ID[x.stuk].plek; tel[p] = (tel[p] || 0) + 1; }
    const plek = st.plek === 'alles' || tel[st.plek] || C.PLEKKEN.includes(st.plek) ? st.plek : 'alles';
    const lijst = b.filter(x => plek === 'alles' || C.PER_ID[x.stuk].plek === plek)
      .sort((a, c) => C.PLEKKEN.indexOf(C.PER_ID[a.stuk].plek) - C.PLEKKEN.indexOf(C.PER_ID[c.stuk].plek) || C.PER_ID[a.stuk].rang - C.PER_ID[c.stuk].rang);
    return h`${plekFilter(true, tel)}
      ${lijst.length ? h`<ul class="uit-raster">${lijst.map(x => kaart('kast', C.PER_ID[x.stuk], x.variant))}</ul>` : h`<p class="kleur-2 uit-plekleeg">${t.plekLeeg}</p>`}`;
  }

  function winkelsHtml() {
    const t = TX(), C = CAT();
    const wk = st.d.winkels.find(x => x.id === st.winkel) || st.d.winkels[0];
    const plek = C.PLEKKEN.includes(st.plek) ? st.plek : 'bovenlijf';
    const etalage = wk.rekken.filter(r => !r.basis && C.PER_ID[r.stuk].plek === plek);
    const basis = wk.rekken.filter(r => r.basis && C.PER_ID[r.stuk].plek === plek).sort((a, b) => C.PER_ID[a.stuk].rang - C.PER_ID[b.stuk].rang);
    const tel = {};
    for (const r of wk.rekken) { const p = C.PER_ID[r.stuk].plek; tel[p] = (tel[p] || 0) + 1; }
    const later = [];
    for (const r of basis) for (const [v, dag] of (wk.later[r.stuk] || [])) later.push({ s: C.PER_ID[r.stuk], v, dag });
    later.sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0));
    return h`<div class="uit-winkels" role="group" aria-label="${t.tabs.winkels}">${st.d.winkels.map(x => h`<button type="button" class="uit-winkel" data-actie="uit-winkel" data-arg="${x.id}" aria-pressed="${x.id === wk.id ? 'true' : 'false'}">
        <b>${x.naam}</b><small>${x.rekken.length}</small></button>`)}</div>
      <div class="uit-etalagekop">
        <p class="uit-winkelzin">${t.winkelZin[wk.id] || ''}</p>
        <p class="uit-aftel">${ico('klok', 'ico ico--s')}<span>${t.nieuweEtalage} <b>${OW.tot(st.d.wissel)}</b></span></p>
      </div>
      ${plekFilter(false, tel)}
      <h3 class="uit-rekkop">${t.etalage} <span class="kleur-2">${t.etalageTot}</span></h3>
      ${etalage.length ? h`<ul class="uit-raster">${etalage.map(r => kaart('winkel', C.PER_ID[r.stuk], r.variant, { winkel: wk.id, prijs: r.prijs, nieuw: true }))}</ul>`
        : h`<p class="kleur-2 uit-plekleeg">${t.etalageLeeg}</p>`}
      <h3 class="uit-rekkop">${t.altijd} <span class="kleur-2">${t.altijdZin}</span></h3>
      <ul class="uit-raster">${basis.map(r => kaart('winkel', C.PER_ID[r.stuk], r.variant, { winkel: wk.id, prijs: r.prijs }))}</ul>
      ${later.length ? h`<details class="uit-later"><summary>${t.etalageUitleg}</summary><ul>${later.slice(0, 40).map(x => h`<li>${staal(x.s.id, x.v, x.s.plek)}<span>${x.s.naam}, ${variantNaam(x.s, x.v)}</span><span class="kleur-2">${t.weer(t.datum(x.dag))}</span></li>`)}</ul></details>` : ''}`;
  }

  function verzamelingHtml() {
    const t = TX(), C = CAT();
    const alle = C.STUKKEN.filter(s => !verborgen(s.id) && s.pakket <= P().PAKKET);
    const heb = new Set(st.d.bezit.map(b => b.stuk));
    const stijlen = Object.keys(C.STIJLEN);
    const open = st.stijl && stijlen.includes(st.stijl) ? st.stijl : stijlen[0];
    const winkelNaam = id => C.WINKELS[id].naam;
    return h`<p class="uit-verz">${t.verzameling(alle.filter(s => heb.has(s.id)).length, alle.length)} <span class="kleur-2">${t.verzamelingZin}</span></p>
      <div class="uit-stijlen" role="group">${stijlen.map(s => {
        const van = alle.filter(x => x.stijl === s);
        const n = van.filter(x => heb.has(x.id)).length;
        return h`<button type="button" class="uit-stijl" data-actie="uit-stijl" data-arg="${s}" aria-pressed="${s === open ? 'true' : 'false'}">
          <b>${C.STIJLEN[s].naam}</b><small>${t.stijlTeller(n, van.length)}</small><i class="uit-stijl__balk" style="--w:${(n / van.length).toFixed(3)}" aria-hidden="true"></i></button>`;
      })}</div>
      <ul class="uit-verzlijst">${alle.filter(s => s.stijl === open).map(s => {
        const ja = heb.has(s.id);
        return h`<li class="${ja ? 'is-heb' : 'is-niet'}">${ja ? staal(s.id, st.d.bezit.find(b => b.stuk === s.id).variant, s.plek)
          : h`<span class="uit-staal uit-staal--silhouet" aria-hidden="true">${ico(ICO[s.plek], 'ico uit-staal__ico')}</span>`}
          <span class="uit-verzlijst__tekst"><b>${s.naam}</b><span class="uit-stuk__sub">${zeldLabel(s)}<span>${t.plekken[s.plek]}</span><span>${t.kleuren(s.varianten.length)}</span></span>
          <span class="kleur-2">${ja ? t.inKast : s.verdienen ? t.verdienen(s.verdienen) : t.teKoop(s.winkels.map(winkelNaam).join(', '))}</span></span></li>`;
      })}</ul>`;
  }

  function paneelHtml() {
    if (st.tab === 'winkels') return winkelsHtml();
    if (st.tab === 'verzameling') return verzamelingHtml();
    return kastHtml();
  }

  // ---------------------------------------------------------------- de pagina
  OW.pagina('jij-uitrusting', {
    pad: PAD, titel: 'Uitrusting',
    bouw(root, p) {
      const vraagTab = new URLSearchParams(location.search).get('tab');
      st = OW.uitrusting.st = { d: null, fout: null, bezig: null, v: 0, tab: ['kast', 'winkels', 'verzameling'].includes(vraagTab) ? vraagTab : 'kast', plek: 'alles', winkel: 'lange-markt', pas: null,
        munt: 'zwart', stijl: null, lokaal: null, naamVoor: null, naamWaarde: '', pop: null, popB: 0, popH: 0, dpr: 1 };
      const mijn = st;
      p.vak(root, () => [!!TX(), !!CAT(), !!st.d, !!st.fout], () => {
        const t = TX();
        if (!t) return '';
        if (!CAT() || (!st.d && !st.fout)) return h`<div class="stapel uit"><header class="paginakop"><div><h1 tabindex="-1">${t.titel}</h1><p>${t.zin}</p></div></header><p class="skelet uit-laden">${t.laden}</p></div>`;
        w.requestAnimationFrame(zoekDoek);
        if (!st.d) {
          return h`<div class="stapel uit"><header class="paginakop"><div><h1 tabindex="-1">${t.titel}</h1></div></header>
            <div class="foutvak"><p>${(st.fout && st.fout.fout) || t.fout}</p><button type="button" class="knop" data-actie="uit-opnieuw">${t.opnieuw}</button></div></div>`;
        }
        return h`<div class="uit">
          <header class="paginakop uit__kop"><div><h1 tabindex="-1">${t.titel}</h1><p>${t.zin}</p></div></header>
          <div class="uit-links"><section class="uit-podium" aria-label="${t.pop('')}">
            <div class="uit-podium__zaal" aria-hidden="true"><i class="uit-podium__lamp"></i><i class="uit-podium__lamp uit-podium__lamp--2"></i><i class="uit-podium__rek"></i><i class="uit-podium__vloer"></i></div>
            <div class="uit-slots uit-slots--links" data-vak="uit-links"></div>
            <div class="uit-podium__midden"><canvas class="uit-pop" data-pop role="img" aria-label="${t.pop(w.S && w.S.profiel && w.S.profiel.naam)}"></canvas>
              <p class="uit-podium__uit" data-vak="uit-badge"></p></div>
            <div class="uit-slots uit-slots--rechts" data-vak="uit-rechts"></div>
          </section>
          <div class="uit-of-vak" data-vak="uit-of"></div></div>
          <div class="uit-som-vak" data-vak="uit-som"></div>
          <div class="uit-zij" data-vak="uit-zij"></div>
          <div class="uit-hoofd">
            <div data-vak="uit-tabs"></div>
            <div id="uit-paneel" role="tabpanel" class="uit-paneel" data-vak="uit-paneel"></div>
          </div>
        </div>`;
      });
      const kast = () => [st.v, JSON.stringify(aanNu()), JSON.stringify(toonNu())].join('|');
      const pasSl = () => (st.pas ? [st.pas.bron, st.pas.plek, st.pas.w ? st.pas.w.id + ':' + st.pas.w.variant : '-', st.pas.winkel || ''].join(':') : '');
      p.vak('uit-links', () => [!!st.d, kast(), pasSl(), st.plek], () => (st.d ? h`${LINKS.map(slotHtml)}` : ''));
      p.vak('uit-rechts', () => [!!st.d, kast(), pasSl(), st.plek], () => (st.d ? h`${RECHTS.map(slotHtml)}` : ''));
      p.vak('uit-badge', () => [!!st.d, kast(), pasSl()], () => {
        if (!st.d) return '';
        const t = TX(), C = CAT();
        const f = fx(metPas(aanNu(), st.pas));
        if (!f.uit) return h`<span class="uit-badge uit-badge--geen">${t.uitGeen}</span>`;
        const n = f.telt.reduce((s, id) => s + (C.STIJLEN[C.PER_ID[id].stijl].uit === f.uit ? (C.TELT_ALS[id] || 1) : 0), 0);
        return h`<span class="uit-badge">${ico('masker', 'ico ico--s')}${t.uitBadge(t.uitstraling[f.uit], n)}</span>`;
      });
      p.vak('uit-zij', () => [!!st.d, kast(), pasSl(), st.munt, st.naamVoor == null ? -1 : st.naamVoor, st.d ? st.d.kast.teltVanaf > nu() : false, (w.T && w.T.tegoed && [w.T.tegoed.bank, w.T.tegoed.zwart].join(':')) || ''],
        () => (st.d ? h`${vergelijkHtml()}${totaalHtml()}` : ''));
      p.vak('uit-som', () => [!!st.d, kast(), pasSl()], () => (st.d ? somHtml() : ''));
      p.vak('uit-of', () => [!!st.d, kast(), st.naamVoor == null ? -1 : st.naamVoor], () => (st.d ? outfitsHtml() : ''));
      p.vak('uit-tabs', () => [!!st.d, st.tab], () => (st.d ? tabsHtml() : ''));
      // het raster hangt niet van het passen af: een tik zet alleen aria-pressed (zie uit-pas), zodat de pop meteen staat
      p.vak('uit-paneel', () => [!!st.d, st.v, st.tab, st.plek, st.winkel, st.stijl || '', JSON.stringify(aanNu()), JSON.stringify(toonNu())],
        () => { if (!st.d) return ''; voorbereiden(); return paneelHtml(); });

      // het doek: één keer opzetten zodra het er is (en bij een andere breedte)
      let mq = null;
      function zoekDoek() {
        if (mijn !== st) return;
        const c = root.querySelector('[data-pop]');
        if (c && c !== st.pop) {
          st.pop = c; zetMaat(); tekenPop('hoog');
          // op het element van deze pagina, zodat de luisteraars met de pagina verdwijnen
          const el = c.closest('.uit');
          if (el) {
            el.addEventListener('pointerover', klaar, { passive: true });
            el.addEventListener('pointerdown', klaar, { passive: true });
            el.addEventListener('focusin', klaar);
          }
          if (!mq && w.matchMedia) {
            mq = w.matchMedia('(min-width: 1024px)');
            const wissel = () => { if (mijn !== st || !c.isConnected) { mq.removeEventListener('change', wissel); return; } zetMaat(); tekenPop('hoog'); };
            mq.addEventListener('change', wissel);
          }
        }
      }

      // aanwijzen of indrukken van een kaart: de tekening alvast klaarzetten, zodat de tik alleen nog hoeft te tekenen
      const klaar = e => { const b = e.target.closest && e.target.closest('.uit-stuk[data-arg]'); if (b && mijn === st) bereid(b.dataset.arg); };
      // ---------------------------------------------------------------- acties
      p.actie('uit-opnieuw', () => haal());
      p.actie('uit-tab', arg => {
        st.tab = ['kast', 'winkels', 'verzameling'].includes(arg) ? arg : 'kast';
        if (st.tab === 'winkels' && !CAT().PLEKKEN.includes(st.plek)) st.plek = 'bovenlijf';
      });
      p.actie('uit-filter', arg => { st.plek = arg; });
      p.actie('uit-winkel', arg => { st.winkel = arg; });
      p.actie('uit-stijl', arg => { st.stijl = arg; });
      p.actie('uit-munt', arg => { st.munt = arg; });
      p.actie('uit-naam', (arg, el) => { st.naamWaarde = String((el && el.value) || '').slice(0, 24); });

      // Een plek naast de pop: het raster toont die plek; wat er nu zit, kun je daar uittrekken of wisselen.
      p.actie('uit-plek', arg => {
        const t0 = performance.now();
        if (!CAT().PLEKKEN.includes(arg)) return;
        st.plek = arg;
        if (st.tab === 'verzameling') st.tab = 'kast';
        const a = aanNu()[arg];
        st.pas = a ? { bron: 'kast', plek: arg, w: a } : null;
        tekenNaTik(t0);
        const paneel = root.querySelector('.uit-hoofd');
        if (paneel && !breed() && paneel.scrollIntoView) paneel.scrollIntoView({ block: 'start', behavior: 'instant' });
      });

      // Passen: de pop meteen, de rest in het volgende beeld
      p.actie('uit-pas', (arg, el) => {
        const t0 = performance.now();
        const [bron, id, variant, winkel] = String(arg).split('|');
        const s = stuk(id);
        if (!s) return;
        const zelfde = st.pas && st.pas.w && st.pas.w.id === id && st.pas.w.variant === variant && st.pas.bron === bron;
        if (zelfde && bron === 'kast') st.pas = null;
        else st.pas = { bron, plek: s.plek, w: { id, variant }, winkel: winkel || null };
        for (const b of root.querySelectorAll('.uit-stuk[aria-pressed="true"]')) if (b !== el) b.setAttribute('aria-pressed', 'false');
        if (el) el.setAttribute('aria-pressed', st.pas ? 'true' : 'false');
        tekenNaTik(t0);
      });
      p.actie('uit-terug', () => { const t0 = performance.now(); st.pas = null; for (const b of root.querySelectorAll('.uit-stuk[aria-pressed="true"]')) b.setAttribute('aria-pressed', 'false'); tekenNaTik(t0); });

      async function stuur(pad, lijf) {
        const d = await OW.api.post(pad, lijf);
        if (mijn === st) neem(d);
        return d;
      }
      p.actie('uit-trek', async arg => {
        if (!st.pas) return;
        const aan = Object.assign({}, aanNu());
        if (arg === 'aan' && st.pas.w) aan[st.pas.plek] = st.pas.w; else delete aan[st.pas.plek];
        const was = st.lokaal;
        st.lokaal = aan;                              // meteen zo tonen; de server bevestigt of zet het terug
        st.pas = null;
        tekenNaTik(performance.now());
        try { await stuur('/api/uitrusting/aan', { aan }); } catch (e) { st.lokaal = was; tekenPop('hoog'); throw e; }
        st.lokaal = null;
      });
      p.actie('uit-toon', async () => {
        if (!st.pas || !st.pas.w) return;
        const toon = Object.assign({}, toonNu(), { [st.pas.plek]: st.pas.w });
        st.pas = null;
        await stuur('/api/uitrusting/toon', { toon });
      });
      p.actie('uit-koop', async (arg, el) => {
        if (!st.pas || !st.pas.w || (el && el.getAttribute('aria-disabled') === 'true')) return;
        const r = st.d.winkels.find(x => x.id === st.pas.winkel);
        const munt = r && r.munten.includes(st.munt) ? st.munt : 'bank';
        const d = await stuur('/api/uitrusting/koop', { stuk: st.pas.w.id, variant: st.pas.w.variant, winkel: st.pas.winkel, munt });
        // Wat je kocht, pas je nog steeds: nu als stuk uit je kast, klaar om aan te trekken. De bevestiging staat in het
        // vak zelf (een melding onderin zou op de telefoon precies over de knop Aantrekken vallen); de schermlezer hoort hem.
        if (st.pas && d && d.gekocht) {
          st.pas = { bron: 'kast', plek: st.pas.plek, w: st.pas.w, net: true };
          if (OW.zeg) OW.zeg(TX().gekocht(stuk(d.gekocht.stuk).naam));
        }
      });
      async function verkoop(w2) {
        const d = await stuur('/api/uitrusting/verkoop', { stuk: w2.id, variant: w2.variant });
        if (st.pas && st.pas.w && st.pas.w.id === w2.id && st.pas.w.variant === w2.variant) st.pas = null;
        tekenPop('hoog');
        if (d && d.verkocht) OW.meld({ soort: 'winst', titel: TX().verkocht(euro(d.verkocht.terug, 'bezit')), ico: 'geld' });
      }
      // Binnen de eerste tijd krijg je alles terug en gaat het in één tik. Daarna krijg je een kwart: dan eerst een vraag.
      p.actie('uit-verkoop', async (arg, el) => {
        if (!st.pas || !st.pas.w) return;
        const w2 = st.pas.w;
        const b = st.d.bezit.find(x => x.stuk === w2.id && x.variant === w2.variant);
        if (!b || (b.volTot && b.volTot > nu())) { await verkoop(w2); return; }
        const t = TX();
        OW.venster({
          titel: t.verkoopVraag(stuk(w2.id).naam), uitleg: t.verkoopUitleg(euro(b.terug, 'bezit')), vorm: 'midden', opener: el, veilig: 0,
          knoppen: [{ tekst: t.verkoopNee, soort: 'stil' }, { tekst: t.verkopen(euro(b.terug, 'bezit')), soort: 'gevaar', doe: () => { verkoop(w2).catch(() => {}); } }]
        });
      });
      p.actie('uit-draag', async arg => {
        const i = +arg;
        const o = st.d.outfits[i];
        if (!o) return;
        st.lokaal = normaal(o.aan);                   // één tik: meteen zo in beeld
        st.pas = null;
        tekenNaTik(performance.now());
        let d;
        try { d = await stuur('/api/uitrusting/draag', { plaats: i }); } catch (e) { st.lokaal = null; tekenPop('hoog'); throw e; }
        st.lokaal = null;
        if (d && d.gedragen) OW.meld({ soort: 'info', titel: TX().gedragen(d.gedragen.naam), ico: 'hanger' });
      });
      p.actie('uit-bewaar', arg => {
        const i = +arg;
        st.naamVoor = i;
        st.naamWaarde = (st.d.outfits[i] && st.d.outfits[i].naam) || TX().outfitStandaard(i + 1);
        w.requestAnimationFrame(() => { const el = root.querySelector('#uit-of-naam'); if (el) { el.focus(); el.select(); } });
      });
      p.actie('uit-bewaar-weg', () => { st.naamVoor = null; });
      p.actie('uit-bewaar-ok', async (arg, el, e) => {
        if (e && e.preventDefault) e.preventDefault();
        if (st.naamVoor == null) return;
        const naam = st.naamWaarde.trim() || TX().outfitStandaard(st.naamVoor + 1);
        const d = await stuur('/api/uitrusting/outfit', { plaats: st.naamVoor, naam });
        st.naamVoor = null;
        if (d && d.bewaard) OW.meld({ soort: 'info', titel: TX().bewaard(d.bewaard.naam), ico: 'hanger' });
      });

      haal().catch(() => {});
    }
  });
})(globalThis);
