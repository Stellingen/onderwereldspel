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
 * Tekenen: de man via OW.Persoon.beeldNu (OW.Man) met de stukken uit de catalogus; op een lege plek de startkleren. Elk stuk
 * heeft een eigen beeld: OW.Man.stukBeeld (sieraden, hoofd, bril, grill) of een uitsnede van een man die alleen dat stuk draagt.
 * Filter op plek en op laag (straat, midden, top; een laag boven je rang staat op slot met de rang erbij). Op 'Alles' in de
 * winkel staat elke plek in een eigen rij.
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

  // vijftien plekken (18 dec avond: mond, overjas en riem erbij)
  const LINKS = ['hoofd', 'gezicht', 'mond', 'oor', 'nek', 'bovenlijf', 'jas', 'overjas'];
  const RECHTS = ['handen', 'pols', 'ring', 'riem', 'tas', 'broek', 'schoenen'];
  const ICO = { hoofd: 'pet', gezicht: 'bril', mond: 'lach', oor: 'stip', nek: 'diamant', bovenlijf: 'shirt', jas: 'jas', overjas: 'jas',
    handen: 'handschoen', pols: 'horloge', ring: 'zegelring', riem: 'broek', tas: 'tas', broek: 'broek', schoenen: 'schoen' };
  // Achtergrond hoort sinds 19 december bij Uitrusting (paginas/achtergrond.js tekent het paneel; /game/jij/achtergrond komt hier)
  const TABS = ['kast', 'winkels', 'verzameling', 'achtergrond'];
  const RIJ_MAX = 3;                            // stukken per rij op 'Alles' in de winkel
  const ZELD_KLASSE = { G: 'gewoon', O: 'ongewoon', Z: 'zeldzaam', E: 'episch', L: 'legendarisch' };
  // hoogte van de man in css-px; de pagina zet --uit-pop zelf (css/40-schermen/uitrusting.css heeft dezelfde standaard)
  const POP_H = { smal: 330, pas: 270, laag: 230, breed: 540 };
  const breed = () => !!(w.matchMedia && w.matchMedia('(min-width: 1024px)').matches);
  const dpr = () => Math.min(2, Math.max(1, Math.round(w.devicePixelRatio || 1)));

  const stats = { pop: [], frame: [] };
  OW.uitrusting = { stats, st: null };
  let st = null;

  // ---------------------------------------------------------------- gegevens
  function neem(d) {
    if (!d || !d.kast) return d;
    OW.kleding.zet(d.kast);                       // de bron voor elk personage in het spel (HUD, Start, Jij, ...)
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
  // wat je ziet en de kleur van een variant: dezelfde omzetting als overal waar je personage staat (ui/kleding.js)
  const zichtbaar = (aan, toon, pas) => OW.kleding.zichtbaar(aan, toon, pas);
  const kleurVan = (id, variant) => OW.kleding.kleur(id, variant);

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

  // wat de tekenaar krijgt: de stukken zoals je ze ziet, aangevuld met de startkleren (ui/kleding.js, één omzetting)
  const tekenAan = z => OW.kleding.metStart(z);

  // voor de maker en de kapper: de kleding die de tekenaar moet tonen voor wat je draagt, en de kleur van een stuk
  OW.uitrusting.kleding = (aan, toon) => (CAT() ? tekenAan(zichtbaar(aan || {}, toon || {}, null)) : null);
  OW.uitrusting.kleur = (id, variant) => kleurVan(id, variant);
  OW.uitrusting.chips = f => chips(f);

  // De man staat op het toneel (OW.manToneel, ui/man-kiezer.js): hij leeft rustig, draait om (pijltjes of vegen) en zoomt in op
  // de plek van het stuk dat je bekijkt. Elke tik tekent meteen, in dezelfde taak; het toneel bewaart de beelden.
  const KANT_NAAM = { voor: 'Voor', zij: 'Opzij', achter: 'Achter', 'zij-r': 'Opzij' };
  const ZOOM_PLEK = { hoofd: 1, gezicht: 1, mond: 1, oor: 1, nek: 1, pols: 1, ring: 1, handen: 1, schoenen: 1, riem: 1 };
  function toneel() {
    const c = st && st.pop;
    if (!c || !c.isConnected || !OW.manToneel) return null;
    if (!st.toneel || st.toneel.doek !== c) {
      if (st.toneel) st.toneel.stop();
      st.toneel = OW.manToneel(c, { maat: () => st.popH || POP_H.smal, dpr: () => st.dpr || dpr() });
      st.toneel.doek = c;
    }
    return st.toneel;
  }
  // de hoogte van de man: op de telefoon groter tijdens het passen niet (de plekken gaan weg, het blad komt eronder)
  function popMaat() {
    if (breed()) return POP_H.breed;
    const laag = w.innerHeight < 700;
    return st && st.pas ? (laag ? POP_H.laag : POP_H.pas) : (laag ? POP_H.laag : POP_H.smal);
  }
  // In rustige momenten alvast de beelden voor de eerste stukken in beeld maken (één per keer, nooit vlak na een tik).
  let voorTimer = 0, laatsteTik = 0;
  function voorbereiden() {
    clearTimeout(voorTimer);
    voorTimer = setTimeout(function stap() {
      if (!st || !st.d || !st.pop) return;
      if (performance.now() - laatsteTik < 400) { voorTimer = setTimeout(stap, 400); return; }
      const knoppen = [...document.querySelectorAll('.uit-stuk[data-arg]')].slice(0, 12);
      for (const b of knoppen) {
        if (bereid(b.dataset.arg)) { voorTimer = setTimeout(stap, 160); return; }
      }
    }, 900);
  }
  // het beeld voor één kaart klaarzetten; true als er iets gemaakt is
  function bereid(arg) {
    const [bron, id, variant] = String(arg).split('|');
    const s2 = stuk(id), T = toneel();
    if (!s2 || !st || !st.d || !st.popH || !T) return false;
    const z = zichtbaar(aanNu(), toonNu(), { bron, plek: s2.plek, w: { id, variant } });
    const aan = tekenAan(z), spec = specNu();
    if (T.heeft(spec, aan)) return false;
    T.bereid(spec, aan);
    return true;
  }

  function tekenPop(lod, overgang) {
    const c = st && st.pop;
    if (!c || !c.isConnected || !CAT() || !P() || !P().beeldNu || !st.popH) return;
    const T = toneel();
    if (!T) return;
    const h0 = popMaat();
    if (h0 !== st.popH) { st.popH = h0; zetPopVar(); }
    const aan = tekenAan(zichtbaar(aanNu(), toonNu(), st.pas));
    T.zet(specNu(), aan, { lod: lod || 'midden', overgang: overgang || 'geen', gebaar: overgang === 'stuk' });
    // inzoomen op de plek van het stuk dat je bekijkt (een ring: de hand; een grill: het gezicht)
    const plek = st.pas && st.zoom !== false && ZOOM_PLEK[st.pas.plek] ? st.pas.plek : null;
    if (T.zoomNu() !== plek) T.zoom(plek);
    zetToneelKnoppen();
    st.fijn = lod === 'hoog';
  }
  function zetPopVar() {
    const el = st.pop && st.pop.closest('.uit');
    if (el) el.style.setProperty('--uit-pop', st.popH + 'px');
  }
  // de knop om in te zoomen (in het vak van de uitstraling) volgt het toneel
  function zetToneelKnoppen() {
    const T = st.toneel;
    if (!T || !st.pop) return;
    const vak = st.pop.closest('.uit-podium');
    const z = vak && vak.querySelector('[data-actie="uit-zoom"]');
    if (z) { z.setAttribute('aria-pressed', T.zoomNu() ? 'true' : 'false'); z.textContent = T.zoomNu() ? 'Hele man' : 'Inzoomen'; }
    st.pop.setAttribute('aria-label', TX().pop(w.S && w.S.profiel && w.S.profiel.naam) + ' (' + (KANT_NAAM[T.kantNu()] || '').toLowerCase() + ')');
  }
  // na een tik: meteen, in dezelfde taak (overgang 'stuk': het nieuwe stuk komt er met een korte overgang in)
  function tekenNaTik(t0, overgang) {
    laatsteTik = t0;
    tekenPop('midden', overgang);
    stats.pop.push(Math.round((performance.now() - t0) * 10) / 10);
    if (stats.pop.length > 200) stats.pop.shift();
    w.requestAnimationFrame(() => { stats.frame.push(Math.round((performance.now() - t0) * 10) / 10); if (stats.frame.length > 200) stats.frame.shift(); });
  }
  function zetMaat() {
    if (!st || !st.pop) return;
    let boven = 0;
    // waar de onderkant ligt als het vastzit, niet waar het nu toevallig staat: een plakkende strook die nog niet vastzit,
    // gaf een te grote waarde en schoof het vak over de tabs met een gat erboven (speeltest eenvoud punt 25)
    for (const el of document.querySelectorAll('.hud, .doelstrook')) {
      const cs = w.getComputedStyle(el);
      if (cs.position === 'fixed') boven = Math.max(boven, el.getBoundingClientRect().bottom);
      else if (cs.position === 'sticky') boven = Math.max(boven, (parseFloat(cs.top) || 0) + el.getBoundingClientRect().height);
    }
    const uitEl = st.pop.closest('.uit');
    if (uitEl && boven) uitEl.style.setProperty('--uit-boven', Math.round(boven) + 'px');
    st.popH = popMaat();
    st.dpr = dpr();
    zetPopVar();
  }

  // ---------------------------------------------------------------- het beeld van één stuk (kaarten, plekken, verzameling)
  // Sieraden, hoofddeksels, brillen en grills tekent OW.Man.stukBeeld los en groot (PC8). Kleding (bovenlijf, jassen, broek,
  // schoenen, riem, tas, handen) krijgt een los beeld zoals in een etalage: het stuk zonder de man, op een neutrale ondergrond
  // (losBeeld). Dat komt uit twee tekeningen van een paspop met het stuk: één in de echte kleur en één in een sleutelkleur.
  // Alleen de pixels die verschillen zijn het stuk; kleine gaatjes (knopen en ritsen in een vaste kleur) gaan dicht.
  const STUKBEELD = new Map(), STUKBEELD_MAX = 300;
  const PASPOP = { huid: 'h05', haar: { snit: 'kaal', kleur: 'zwart' }, baard: 'glad', leeftijd: 1 };
  const SLEUTEL_KLEUR = { c: { id: 'k', c: '#ff00ff' }, c2: { id: 'k2', c: '#00ffff' } };
  // wat de paspop verder draagt (het valt weg in het masker); een riem zie je alleen op een ingestopt hemd, schoenen zonder broek
  function paspopRest(plek) {
    const b = [{ plek: 'bovenlijf', id: plek === 'riem' ? 'overhemd' : 'tee', snit: plek === 'riem' ? 'overhemd' : 'tee', c: { id: 'p', c: '#5b6168' } },
      { plek: 'broek', id: 'spijker', snit: 'jeans', c: { id: 'p', c: '#3b4250' } }, { plek: 'schoenen', id: 'sneakers', snit: 'sneaker', c: { id: 'p', c: '#2a2c30' } }];
    if (plek === 'schoenen') {
      const M = OW.Man;
      if (M.SNITTEN && !M.SNITTEN['paspop-leeg']) M.snit('paspop-leeg', { plek: 'broek', laag: 20, voor() {}, zij() {}, been() {}, rug() {} });
      b[1] = { plek: 'broek', id: 'paspop-leeg', snit: 'paspop-leeg', c: { id: 'p', c: '#000' } };
    }
    return b.filter(x => x.plek !== plek);
  }
  function paspopTeken(stukken, kant, box, m) {
    const M = OW.Man, Hd = M.houding;
    const d = document.createElement('canvas'); d.width = m; d.height = m;
    const g = d.getContext('2d', { willReadFrequently: true });
    const s = m / box[2];
    const houding = kant === 'voor' && Hd && Hd.arm ? { al: Hd.arm(0, 8, 'los', 9), ar: Hd.arm(0, 8, 'los', 9) } : null;
    M.teken(g, Object.assign({}, PASPOP, { stukken }), { beeld: 'heel', kant, houding, x: -(box[0] + 175) * s, y: -(box[1] + 32) * s, hoogte: 812 * s, breedte: 350 * s, schaduw: false });
    return g.getImageData(0, 0, m, m);
  }
  function masker(A, B, m) {
    const a = A.data, b = B.data, mk = new Uint8Array(m * m);
    let n = 0;
    for (let i = 0; i < m * m; i++) {
      const j = i * 4, d = Math.abs(a[j] - b[j]) + Math.abs(a[j + 1] - b[j + 1]) + Math.abs(a[j + 2] - b[j + 2]);
      mk[i] = d > 40 ? 255 : d > 12 ? Math.round((d - 12) / 28 * 255) : 0;
      if (mk[i] > 128) n++;
    }
    mk.n = n;
    return mk;
  }
  function losBeeld(stukV, n) {
    const plek = stukV.plek, rest = paspopRest(plek);
    const sleutel = Object.assign({}, stukV, { c: SLEUTEL_KLEUR.c }, stukV.c2 ? { c2: SLEUTEL_KLEUR.c2 } : {});
    const met = rest.concat([stukV]), key = rest.concat([sleutel]);
    // 1. grof (de hele man): waar ligt het stuk, en van welke kant zie je het het best (een tas: voor, opzij of achter)
    const m0 = 112, box0 = [-406, -32, 812];
    const kanten = plek === 'schoenen' ? ['zij'] : plek === 'tas' ? ['voor', 'zij', 'achter'] : ['voor'];
    let best = null;
    for (const kant of kanten) {
      const mk = masker(paspopTeken(met, kant, box0, m0), paspopTeken(key, kant, box0, m0), m0);
      if (!best || mk.n > best.mk.n) best = { kant, mk };
    }
    const mk0 = best.mk, half = plek === 'handen';
    let x0 = m0, y0 = m0, x1 = -1, y1 = -1;
    for (let y = 0; y < m0; y++) for (let x = half ? m0 / 2 : 0; x < m0; x++) if (mk0[y * m0 + x] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const e = 812 / m0;
    let bw = (x1 - x0 + 1) * e, bh = (y1 - y0 + 1) * e;
    const cx = box0[0] + x0 * e + bw / 2, cy = box0[1] + y0 * e + bh / 2;
    if (plek === 'riem') bw = Math.min(bw, bh * 3.2);          // een riem: de gesp groot, de band loopt het beeld uit
    const zijde = Math.max(bw, bh) * 1.14 + 8;
    const box = [cx - zijde / 2, cy - zijde / 2, zijde];
    // 2. fijn: alleen dat vak, op de maat van de tegel
    const A = paspopTeken(met, best.kant, box, n), mk = masker(A, paspopTeken(key, best.kant, box, n), n);
    const r = Math.max(1, Math.round(n / 64));
    const dil = new Uint8Array(n * n), dicht = new Uint8Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let v = 0;
      for (let dy = -r; dy <= r && v < 255; dy++) for (let dx = -r; dx <= r; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < n && yy < n && mk[yy * n + xx] > v) v = mk[yy * n + xx]; }
      dil[y * n + x] = v;
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let v = 255;
      for (let dy = -r; dy <= r && v > 0; dy++) for (let dx = -r; dx <= r; dx++) { const xx = x + dx, yy = y + dy; const q = xx >= 0 && yy >= 0 && xx < n && yy < n ? dil[yy * n + xx] : 0; if (q < v) v = q; }
      dicht[y * n + x] = Math.max(v, mk[y * n + x]);
    }
    const a = A.data;
    for (let i = 0; i < n * n; i++) a[i * 4 + 3] = Math.round(a[i * 4 + 3] * dicht[i] / 255);
    const tmp = document.createElement('canvas'); tmp.width = n; tmp.height = n; tmp.getContext('2d').putImageData(A, 0, 0);
    const uit = document.createElement('canvas'); uit.width = n; uit.height = n;
    const g = uit.getContext('2d');
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = n / 20; g.shadowOffsetY = n / 50;
    if (half) {
      // handschoenen: een paar, de hand en zijn spiegelbeeld schuin naast elkaar
      g.drawImage(tmp, n * 0.2, n * 0.04, n * 0.64, n * 0.64);
      g.save(); g.translate(n, 0); g.scale(-1, 1); g.drawImage(tmp, n * 0.2, n * 0.32, n * 0.64, n * 0.64); g.restore();
    } else g.drawImage(tmp, 0, 0);
    tmp.width = 1; tmp.height = 1;
    return uit;
  }
  const LOS = { bovenlijf: 1, jas: 1, overjas: 1, broek: 1, schoenen: 1, riem: 1, tas: 1, handen: 1 };
  function stukBron(id, variant, px) {
    const k = id + '|' + variant + '|' + px + '|' + st.dpr;
    let d = STUKBEELD.get(k);
    if (d) return d;
    const s = stuk(id), M = OW.Man;
    if (!s || !M) return null;
    const kl = kleurVan(id, variant);
    const stukV = { plek: s.plek, id: s.id, snit: s.snit, variant, c: { id: variant, c: kl.c }, mat: kl.mat || undefined };
    if (kl.c2) stukV.c2 = { id: variant, c: kl.c2 };
    const n = Math.round(px * st.dpr);
    let ok = false;
    if (LOS[s.plek]) {
      try { d = losBeeld(stukV, n); ok = !!d; } catch (e) { ok = false; }
    } else if (typeof M.stukBeeld === 'function') {
      d = document.createElement('canvas'); d.width = n; d.height = n;
      const g = d.getContext('2d');
      g.save(); g.scale(st.dpr, st.dpr); try { ok = M.stukBeeld(g, stukV, { x: 0, y: 0, breedte: px, hoogte: px }) !== false; } catch (e) { ok = false; } g.restore();
    }
    if (!ok) return null;
    STUKBEELD.set(k, d);
    if (STUKBEELD.size > STUKBEELD_MAX) STUKBEELD.delete(STUKBEELD.keys().next().value);
    return d;
  }
  OW.uitrusting.losBeeld = (id, variant, px) => (st ? stukBron(id, variant, px) : null);
  // Alle lege beelden in beeld vullen: de eerste paar meteen, de rest per stukje in rustige tijd (een tik gaat altijd voor).
  let vulTimer = 0;
  function vulBeelden(meteen) {
    clearTimeout(vulTimer);
    const werk = () => {
      if (!st || !CAT() || !P() || !OW.Man) return;
      const leeg = [...document.querySelectorAll('canvas.uit-beeld[data-stuk]')].filter(c => c.__stuk !== c.dataset.stuk);
      const t0 = performance.now();
      for (const c of leeg) {
        if (performance.now() - t0 > 12) { vulTimer = setTimeout(werk, performance.now() - laatsteTik < 300 ? 300 : 16); return; }
        const [id, variant] = c.dataset.stuk.split('|');
        const px = +c.dataset.px || 64;
        const d = stukBron(id, variant, px);
        c.__stuk = c.dataset.stuk;
        if (!d) { c.classList.add('is-leeg'); continue; }
        if (c.width !== d.width) c.width = d.width;
        if (c.height !== d.height) c.height = d.height;
        const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(d, 0, 0);
        c.classList.add('is-klaar');
      }
    };
    if (meteen) werk(); else vulTimer = setTimeout(werk, 0);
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
  // het beeld van een stuk: een canvas dat vulBeelden() tekent, met de kleur als achtergrond tot het beeld er is
  function staal(id, variant, plek, px) {
    const k = kleurVan(id, variant);
    const st2 = k.c2 ? `--k:${k.c};--k2:${k.c2}` : `--k:${k.c};--k2:${k.c}`;
    return h`<span class="uit-staal uit-staal--beeld${k.mat === 'metaal' || k.mat === 'glans' || k.mat === 'lak' ? ' uit-staal--glans' : ''}" style="${st2}" aria-hidden="true"><canvas class="uit-beeld" width="1" height="1" data-stuk="${id + '|' + variant}" data-px="${String(px || 64)}"></canvas>${ico(ICO[plek], 'ico uit-staal__ico')}</span>`;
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
          <button type="button" class="knop knop--hoofd" data-actie="uit-koop"${reden ? OW.ruw(' aria-disabled="true" aria-describedby="uit-reden"') : ''}>${st.d.rang < s.rang ? h`${ico('slot', 'ico ico--s')}${t.kopenVanaf(rangNaam(s.rang))}` : t.kopen(euro(prijs))}</button>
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
      <div class="uit-pas__kop">${s ? staal(s.id, pas.w.variant, s.plek, 96) : ''}
        <div><h2 class="kaart__titel" id="uit-pas-titel">${titel}</h2>
        ${s ? h`<p class="uit-pas__sub">${zeldLabel(s)}<span>${C.STIJLEN[s.stijl].naam}</span><span>${variantNaam(s, pas.w.variant)}</span></p>` : ''}
        ${sub ? h`<p class="kleur-2 uit-pas__plaats">${sub}</p>` : ''}</div>
        <button type="button" class="knop knop--stil knop--icoon uit-pas__sluit" data-actie="uit-terug" title="${t.terug}">${ico('kruis')}<span class="vh">${t.terug}</span></button></div>
      ${s ? h`<p class="uit-pas__chips">${chips(s.fx)}</p>` : ''}
      ${knoppen}
      ${s ? zinnen(s) : ''}
      ${s && fNieuw.bedekt.includes(s.id) ? h`<p class="uit-bedekt">${ico('info', 'ico ico--s')}${t.bedekt}</p>` : ''}
      <div class="uit-verschil">
        <p class="uit-verschil__kop">${t.verschilTitel}</p>
        ${s && !oud && vers.length ? h`<p class="kleur-2 uit-klein">${t.verschilErbij()}</p>` : vers.length ? h`<ul class="uit-verschil__lijst">${vers.map(x => h`<li class="${x.beter ? 'is-beter' : 'is-slechter'}">${t.effectZin(x.k, x.b - x.a)}</li>`)}</ul>`
          : h`<p class="kleur-2">${t.verschilGeen}</p>`}
        ${uitOud !== uitNieuw ? h`<p class="uit-verschil__uit">${ico('masker', 'ico ico--s')}${uitNieuw ? t.uitstraling[uitNieuw] : t.uitGeen}</p>` : ''}
      </div></section>`;
  }
  function rangNaam(r) { const R = OW.regels && OW.regels.rangen; return R && R.RANGEN && R.RANGEN[r] ? R.RANGEN[r].naam : 'rang ' + r; }

  // ---------------------------------------------------------------- bovenaan: het totaal van je outfit in gewone woorden
  // groen wat je outfit oplevert, rood wat het kost; tijdens het passen met het stuk dat je past erbij
  function somHtml() {
    const t = TX(), C = CAT();
    const f = fx(metPas(aanNu(), st.pas));
    const plus = C.EFFECTEN.filter(k => f.eff[k] >= 0.05), min = C.EFFECTEN.filter(k => f.eff[k] <= -0.05);
    const leeg = !plus.length && !min.length;
    // tijdens het passen eerst wat er aan je totaal verandert tegenover wat je nu draagt: groen beter, rood slechter
    const vers = st.pas ? verschillen(fx(aanNu()), f) : [];
    return h`<section class="kaart uit-som${st.pas ? ' is-pas' : ''}" aria-labelledby="uit-som-titel" aria-live="polite">
      <h2 class="uit-som__titel" id="uit-som-titel">${st.pas ? t.somPas : t.somTitel}</h2>
      ${st.pas ? h`<div class="uit-som__delta" data-delta>${vers.length ? vers.map(x => h`<span class="uit-chip ${x.beter ? 'uit-chip--plus' : 'uit-chip--min'}">${ico(x.beter ? 'pijl-op' : 'pijl-neer', 'ico ico--s')}${t.chip(x.k, x.b - x.a)}</span>`) : h`<span class="kleur-2 uit-klein">${t.verschilGeen}</span>`}</div>` : ''}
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
        : h`<p class="kleur-2 uit-klein">${t.uitGeenZin}</p>`}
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
      ${TABS.map(k => h`<button type="button" role="tab" class="tab" id="uit-tab-${k}" aria-controls="uit-paneel" aria-selected="${st.tab === k ? 'true' : 'false'}" tabindex="${st.tab === k ? '0' : '-1'}" data-actie="uit-tab" data-arg="${k}">${t.tabs[k]}</button>`)}</div>`;
  }
  function plekFilter(metAlles, telling) {
    const t = TX(), C = CAT();
    const lijst = (metAlles ? ['alles'] : []).concat(C.PLEKKEN);
    return h`<div class="uit-plekken" role="group" aria-label="${t.plekKies}">${lijst.map(p => h`<button type="button" class="uit-plekknop" data-actie="uit-filter" data-arg="${p}" aria-pressed="${st.plek === p ? 'true' : 'false'}">
      ${p === 'alles' ? '' : ico(ICO[p], 'ico ico--s')}<span>${p === 'alles' ? t.alles : t.plekken[p]}</span>${telling && telling[p] ? h`<small>${telling[p]}</small>` : ''}</button>`)}</div>`;
  }
  // Drie lagen (straat, midden, top) bij de rang: een laag boven je rang staat op slot, met de rang waarop hij opengaat.
  // Passen kan altijd; kopen pas vanaf de rang van het stuk.
  function laagFilter() {
    const t = TX(), C = CAT();
    return h`<div class="uit-lagen" role="group" aria-label="${t.laagKies}">${['alle'].concat(Object.keys(C.LAGEN)).map(l => {
      const L = C.LAGEN[l], slot = L && st.d.rang < L.rang[0];
      return h`<button type="button" class="uit-laag${slot ? ' is-slot' : ''}" data-actie="uit-laag" data-arg="${l}" aria-pressed="${st.laag === l ? 'true' : 'false'}">
        ${slot ? ico('slot', 'ico ico--s') : ''}<b>${t.lagen[l]}</b>${slot ? h`<small>${t.laagVanaf(rangNaam(L.rang[0]))}</small>` : ''}</button>`;
    })}</div>`;
  }
  const inLaag = s => st.laag === 'alle' || s.laag === st.laag;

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
    const lijst = b.filter(x => (plek === 'alles' || C.PER_ID[x.stuk].plek === plek) && inLaag(C.PER_ID[x.stuk]))
      .sort((a, c) => C.PLEKKEN.indexOf(C.PER_ID[a.stuk].plek) - C.PLEKKEN.indexOf(C.PER_ID[c.stuk].plek) || C.PER_ID[a.stuk].rang - C.PER_ID[c.stuk].rang);
    return h`${plekFilter(true, tel)}${laagFilter()}
      ${lijst.length ? h`<ul class="uit-raster">${lijst.map(x => kaart('kast', C.PER_ID[x.stuk], x.variant))}</ul>` : h`<p class="kleur-2 uit-plekleeg">${t.plekLeeg}</p>`}`;
  }

  function winkelsHtml() {
    const t = TX(), C = CAT();
    const wk = st.d.winkels.find(x => x.id === st.winkel) || st.d.winkels[0];
    const plek = st.plek === 'alles' || C.PLEKKEN.includes(st.plek) ? st.plek : 'alles';
    const hier = r => (plek === 'alles' || C.PER_ID[r.stuk].plek === plek) && inLaag(C.PER_ID[r.stuk]);
    const etalage = wk.rekken.filter(r => !r.basis && hier(r));
    const basis = wk.rekken.filter(r => r.basis && hier(r)).sort((a, b) => C.PER_ID[a.stuk].rang - C.PER_ID[b.stuk].rang);
    const tel = { alles: wk.rekken.length };
    for (const r of wk.rekken) { const p = C.PER_ID[r.stuk].plek; tel[p] = (tel[p] || 0) + 1; }
    const later = [];
    for (const r of basis) for (const [v, dag] of (wk.later[r.stuk] || [])) later.push({ s: C.PER_ID[r.stuk], v, dag });
    later.sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0));
    const kaartR = (r, nieuw) => kaart('winkel', C.PER_ID[r.stuk], r.variant, { winkel: wk.id, prijs: r.prijs, nieuw });
    // op 'Alles' elke plek een eigen rij (zijwaarts te schuiven), anders één raster
    const rijen = lijst => (plek !== 'alles' ? h`<ul class="uit-raster">${lijst.map(r => kaartR(r, !r.basis))}</ul>`
      : h`${C.PLEKKEN.filter(p => lijst.some(r => C.PER_ID[r.stuk].plek === p)).map(p => {
          const hier2 = lijst.filter(r => C.PER_ID[r.stuk].plek === p);
          // per rij de eerste vier; de rest achter "Alle" (dan alleen deze plek), zodat de pagina licht blijft
          return h`<div class="uit-rij">
          <p class="uit-rij__kop">${ico(ICO[p], 'ico ico--s')}<span>${t.plekken[p]}</span>${hier2.length > RIJ_MAX ? h`<button type="button" class="link uit-rij__meer" data-actie="uit-filter" data-arg="${p}">${t.alleVan(hier2.length)}</button>` : ''}</p>
          <ul class="uit-raster uit-raster--rij">${hier2.slice(0, RIJ_MAX).map(r => kaartR(r, !r.basis))}</ul></div>`;
        })}`);
    return h`<div class="uit-winkels" role="group" aria-label="${t.tabs.winkels}">${st.d.winkels.map(x => h`<button type="button" class="uit-winkel" data-actie="uit-winkel" data-arg="${x.id}" aria-pressed="${x.id === wk.id ? 'true' : 'false'}">
        <b>${x.naam}</b><small>${x.rekken.length}</small></button>`)}</div>
      ${(() => { const laagste = Math.min(...wk.rekken.map(r => C.PER_ID[r.stuk].rang)); return st.d.rang < laagste
        ? h`<p class="tipvak uit-nogniet">${ico('slot')}<span class="tipvak__tekst"><b>${t.kopenNogNiet(rangNaam(laagste))}</b> ${t.passenWel}</span></p>` : ''; })()}
      <div class="uit-etalagekop">
        <p class="uit-winkelzin">${t.winkelZin[wk.id] || ''}</p>
        <p class="uit-aftel">${ico('klok', 'ico ico--s')}<span>${t.nieuweEtalage} <b>${OW.tot(st.d.wissel)}</b></span></p>
      </div>
      ${plekFilter(true, tel)}${laagFilter()}
      <h3 class="uit-rekkop">${t.etalage} <span class="kleur-2">${t.etalageTot}</span></h3>
      ${etalage.length ? rijen(etalage) : h`<p class="kleur-2 uit-plekleeg">${t.etalageLeeg}</p>`}
      <h3 class="uit-rekkop">${t.altijd} <span class="kleur-2">${t.altijdZin}</span></h3>
      ${basis.length ? rijen(basis) : h`<p class="kleur-2 uit-plekleeg">${t.plekLeeg}</p>`}
      ${later.length ? h`<details class="uit-later"><summary>${t.etalageUitleg}</summary><ul>${later.slice(0, 40).map(x => h`<li>${staal(x.s.id, x.v, x.s.plek, 40)}<span>${x.s.naam}, ${variantNaam(x.s, x.v)}</span><span class="kleur-2">${t.weer(t.datum(x.dag))}</span></li>`)}</ul></details>` : ''}`;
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
    if (st.tab === 'achtergrond') return OW.achtergrond && OW.achtergrond.paneel ? OW.achtergrond.paneel() : '';
    return kastHtml();
  }

  // ---------------------------------------------------------------- de pagina
  OW.pagina('jij-uitrusting', {
    pad: PAD, titel: 'Uitrusting',
    bouw(root, p) {
      const vraagTab = (OW.achtergrond && OW.achtergrond.vraag && OW.achtergrond.vraag()) || new URLSearchParams(location.search).get('tab');
      st = OW.uitrusting.st = { d: null, fout: null, bezig: null, v: 0, tab: TABS.includes(vraagTab) ? vraagTab : 'kast', plek: 'alles', winkel: 'lange-markt', pas: null,
        munt: 'zwart', stijl: null, lokaal: null, naamVoor: null, naamWaarde: '', pop: null, popH: 0, dpr: 1, laag: 'alle', toneel: null, zoom: true };
      const mijn = st;
      p.vak(root, () => [!!TX(), !!CAT(), !!st.d, !!st.fout], () => {
        const t = TX();
        if (!t) return '';
        if (!CAT() || (!st.d && !st.fout)) return h`<div class="stapel uit"><header class="plekkop"><h1 tabindex="-1">${t.titel}</h1></header><p class="skelet uit-laden">${t.laden}</p></div>`;
        w.requestAnimationFrame(zoekDoek);
        if (!st.d) {
          return h`<div class="stapel uit"><header class="plekkop"><h1 tabindex="-1">${t.titel}</h1></header>
            <div class="foutvak"><p>${(st.fout && st.fout.fout) || t.fout}</p><button type="button" class="knop" data-actie="uit-opnieuw">${t.opnieuw}</button></div></div>`;
        }
        return h`<div class="uit">
          <header class="plekkop uit__kop"><h1 tabindex="-1">${t.titel}</h1><p>${t.zin}</p></header>
          <div class="uit-links"><section class="uit-podium" aria-label="${t.pop('')}">
            <div class="uit-podium__zaal" aria-hidden="true"><i class="uit-podium__lamp"></i><i class="uit-podium__lamp uit-podium__lamp--2"></i><i class="uit-podium__rek"></i><i class="uit-podium__vloer"></i></div>
            <div class="uit-slots uit-slots--links" data-vak="uit-links"></div>
            <div class="uit-podium__midden"><canvas class="uit-pop" data-pop role="img" aria-label="${t.pop(w.S && w.S.profiel && w.S.profiel.naam)}"></canvas>
              <button type="button" class="uit-toneel__knop uit-toneel__knop--l" data-actie="uit-draai" data-arg="-1" aria-label="Draai naar links" title="Draai naar links"></button>
              <button type="button" class="uit-toneel__knop uit-toneel__knop--r" data-actie="uit-draai" data-arg="1" aria-label="Draai naar rechts" title="Draai naar rechts"></button>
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
      p.vak('uit-links', () => [!!st.d, kast(), pasSl(), st.plek], () => { if (!st.d) return ''; OW.naTekenen(() => vulBeelden(true)); return h`${LINKS.map(slotHtml)}`; });
      p.vak('uit-rechts', () => [!!st.d, kast(), pasSl(), st.plek], () => { if (!st.d) return ''; OW.naTekenen(() => vulBeelden(true)); return h`${RECHTS.map(slotHtml)}`; });
      p.vak('uit-badge', () => [!!st.d, kast(), pasSl(), st.zoom], () => {
        if (!st.d) return '';
        const t = TX(), C = CAT();
        const f = fx(metPas(aanNu(), st.pas));
        // inzoomen of terug naar de hele man: alleen als je iets kleins past (een ring, een grill, schoenen)
        const zoom = st.pas && ZOOM_PLEK[st.pas.plek] ? h`<button type="button" class="uit-toneel__zoom" data-actie="uit-zoom" aria-pressed="${st.zoom !== false ? 'true' : 'false'}">${st.zoom !== false ? 'Hele man' : 'Inzoomen'}</button>` : '';
        if (!f.uit) return h`${zoom}<span class="uit-badge uit-badge--geen">${t.uitGeen}</span>`;
        const n = f.telt.reduce((s, id) => s + (C.STIJLEN[C.PER_ID[id].stijl].uit === f.uit ? (C.TELT_ALS[id] || 1) : 0), 0);
        return h`${zoom}<span class="uit-badge">${ico('masker', 'ico ico--s')}${t.uitBadge(t.uitstraling[f.uit], n)}</span>`;
      });
      p.vak('uit-zij', () => [!!st.d, kast(), pasSl(), st.munt, st.naamVoor == null ? -1 : st.naamVoor, st.d ? st.d.kast.teltVanaf > nu() : false, (w.T && w.T.tegoed && [w.T.tegoed.bank, w.T.tegoed.zwart].join(':')) || ''],
        () => { if (!st.d) return ''; OW.naTekenen(() => vulBeelden(true)); return h`${vergelijkHtml()}${totaalHtml()}`; });
      p.vak('uit-som', () => [!!st.d, kast(), pasSl()], () => (st.d && st.pas ? somHtml() : ''));
      p.vak('uit-of', () => [!!st.d, kast(), st.naamVoor == null ? -1 : st.naamVoor], () => (st.d ? outfitsHtml() : ''));
      p.vak('uit-tabs', () => [!!st.d, st.tab], () => (st.d ? tabsHtml() : ''));
      // het raster hangt niet van het passen af: een tik zet alleen aria-pressed (zie uit-pas), zodat de pop meteen staat
      p.vak('uit-paneel', () => [!!st.d, st.v, st.tab, st.plek, st.laag, st.winkel, st.stijl || '', JSON.stringify(aanNu()), JSON.stringify(toonNu()),
        st.tab === 'achtergrond' && OW.achtergrond ? OW.achtergrond.sleutel() : ''],
        () => { if (!st.d) return ''; voorbereiden(); OW.naTekenen(() => vulBeelden(false)); return paneelHtml(); });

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
        st.tab = TABS.includes(arg) ? arg : 'kast';
        if (st.tab === 'achtergrond' && OW.achtergrond) OW.achtergrond.haal();
      });
      if (OW.achtergrond && OW.achtergrond.koppel) OW.achtergrond.koppel(p);
      if (st.tab === 'achtergrond' && OW.achtergrond) OW.achtergrond.haal();
      p.actie('uit-filter', arg => { st.plek = arg; });
      p.actie('uit-laag', arg => { st.laag = ['alle', 'straat', 'midden', 'top'].includes(arg) ? arg : 'alle'; });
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
        st.zoom = true;
        tekenNaTik(t0, 'stuk');
        // op de telefoon ligt het passpaneel onderin: schuif het stuk dat je koos erboven, zodat je het blijft zien
        if (el && st.pas && !breed()) {
          w.requestAnimationFrame(() => w.requestAnimationFrame(() => {
            const paneel = root.querySelector('.uit-pas');
            if (!paneel || !el.isConnected) return;
            // tussen de plakkende pop bovenin (of de HUD) en het paneel onderin moet het stuk te zien zijn
            let plafond = 0;
            for (const x of document.querySelectorAll('.hud, .doelstrook, .uit-links, .uit-podium')) {
              const cs = w.getComputedStyle(x);
              // alles wat bovenin blijft staan (HUD, doelstrook, de plakkende pop); de pop staat onder de HUD, dus niet alleen bij top 0
              if (cs.position === 'sticky' || cs.position === 'fixed') { const r = x.getBoundingClientRect(); if (r.top < w.innerHeight / 2) plafond = Math.max(plafond, r.bottom); }
            }
            const r = el.getBoundingClientRect(), vloer = paneel.getBoundingClientRect().top;
            if (r.bottom > vloer - 8) w.scrollBy({ top: Math.min(r.bottom - vloer + 16, r.top - plafond - 8), behavior: 'instant' });
            else if (r.top < plafond + 8) w.scrollBy({ top: r.top - plafond - 8, behavior: 'instant' });
          }));
        }
      });
      p.actie('uit-terug', () => { const t0 = performance.now(); st.pas = null; for (const b of root.querySelectorAll('.uit-stuk[aria-pressed="true"]')) b.setAttribute('aria-pressed', 'false'); tekenNaTik(t0, 'stuk'); });
      // omdraaien (pijltjes; vegen over de man doet het toneel zelf) en inzoomen op de plek van het stuk
      p.actie('uit-draai', arg => { const T = toneel(); if (!T) return; T.draai(+arg < 0 ? -1 : 1); zetToneelKnoppen(); });
      p.actie('uit-zoom', () => {
        const T = toneel(); if (!T || !st.pas) return;
        st.zoom = T.zoomNu() ? false : true;
        T.zoom(st.zoom && ZOOM_PLEK[st.pas.plek] ? st.pas.plek : null);
        zetToneelKnoppen();
      });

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
        tekenNaTik(performance.now(), 'stuk');
        const vorige = OW.kleding.stand();
        OW.kleding.zet({ aan, toon: toonNu() });     // de HUD en de rest van het spel meteen mee
        try { await stuur('/api/uitrusting/aan', { aan }); } catch (e) { st.lokaal = was; if (vorige) OW.kleding.zet(vorige); tekenPop('hoog'); throw e; }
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
        tekenNaTik(performance.now(), 'stuk');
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
