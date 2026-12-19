/* Persoon: bitmaps per sleutel en maat, met geheugen, IndexedDB en een silhouet als plaatshouder (M1-17, overgenomen door
 * M3-05; ontwerp 06 v2 §2.2, advies 06-02 §4.7).
 *
 *   Persoon.beeld(spec, {beeld:'heel'|'buste'|'hoofd', maat, stemming, dpr, aan, kant, houding}) → Promise<ImageBitmap | canvas>
 *   Persoon.portret(spec, {maat: 24|48|96, stemming, dpr})       → idem, beeld 'hoofd'
 *   Persoon.beeldNu(spec, opties)                                → canvas, meteen (zonder tussenopslag; de pop van de maker)
 *   Persoon.beeldDirect(spec, opties)                            → het bitmap als het al in het geheugen staat, anders null
 *   Persoon.silhouet(spec, opties)                               → canvas op precies de eindmaat: een plaatshouder in de huidskleur
 *   Persoon.beeldIn(canvas, spec, opties)                        → Promise<bitmap>; zet meteen het beeld of het silhouet in het
 *                                                                  canvas en daarna het echte beeld. De maat van het canvas blijft
 *                                                                  zoals de pagina hem zette: geen lege plek, geen sprong.
 *   Persoon.beeldOpslag: { stats(), heeft(spec, o), leeg(), MAX, MAX_SCHIJF }
 *   Persoon.schijf: { lees(sl), schrijf(sl, canvas|blob, meta), opschonen(), leeg() }   (ook voor de spritebladen)
 *
 * Lijsten (ranglijst, familie, berichten) tonen alleen deze bitmaps, nooit levende SVG.
 * Sleutel = TEKENAAR_VERSIE | BEELD_VERSIE | persoonsleutel | beeld | kant | houding | stemming | maat | dpr | kleding: een nieuwe
 * tekenaarversie maakt alles vanzelf ongeldig, en bij het opstarten ruimt `opschonen` oude versies uit IndexedDB op.
 * Geheugen: hooguit 200 bitmaps (de oudste gaat eruit en krijgt close()). Een aanvraag die al loopt, wordt gedeeld.
 * Nieuw tekenen: hooguit 4 beelden per taak; de rest in de volgende taak (MessageChannel), zodat twintig portretten in een
 * lijst nooit één lange taak worden. IndexedDB: PNG per sleutel, hooguit 300, het langst niet gebruikte eruit; schrijven pas
 * als er geen minigame loopt (MG.bezig) en in rustige tijd.
 */
(function (wortel) {
  'use strict';
  const P = (wortel.OW || {}).Persoon;
  if (!P) throw new Error('persoon-beeld: laad eerst gedeeld/persoon/persoon.js');

  const BEELD_VERSIE = 4;            // van dit bestand (de rasterregels); samen met TEKENAAR_VERSIE in elke sleutel. 4: fase erbij
  const MAX = 200, MAX_SCHIJF = 300, PER_TAAK = 4;
  const opslag = new Map();          // sleutel → {bitmap} of {belofte}
  const stats = { gemaakt: 0, uitOpslag: 0, uitSchijf: 0, naarSchijf: 0, weg: 0, msTekenen: 0, silhouet: 0 };
  const nu = () => (typeof performance !== 'undefined' ? performance : Date).now();

  function maakDoek(w, h) {
    if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  function specVan(x) { return x && x.soort === 'spec' ? x : P.spec(x); }
  // kleding: wat de pagina meegeeft, anders (alleen in de lokale testmodus) de testkleding van dit personage
  function aanVan(spec, o) {
    if (o.aan) return o.aan;
    const t = P.testkleding;
    return t && t.sleutel === spec.sleutel && t.aan ? t.aan : null;
  }
  function sleutelVan(spec, o) {
    const aan = aanVan(spec, o);
    return [P.TEKENAAR_VERSIE, BEELD_VERSIE, spec.sleutel, o.beeld || 'heel', o.kant || '', o.houding || '', o.fase || 0, o.stemming || '',
      o.maat || '', o.dpr || 1, aan ? JSON.stringify(aan) : ''].join('|');
  }

  /* ---------------------------------------------------------------- de man (PC5, 18 december) ---- */
  // Elk beeld komt uit OW.Man (public/klik/src/persoon/man/): één model, de leeftijd uit de rang (spec.leeftijd), het uiterlijk
  // uit spec.man (PC4) en de kleren als stukken uit de catalogus. Voorbijgangers, tegenspelers en bewakers zijn mannen uit
  // hetzelfde model, in andere kleren (per rol en per persoon vast gekozen).
  const Man = () => (wortel.OW && wortel.OW.Man) || null;
  const CAT = () => (wortel.OW && wortel.OW.Catalogus) || null;
  const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  // de rol van een persoon uit Persoon.willekeurig (zit niet in het model): onthouden op zijn sleutel
  const ROL = new Map();
  if (typeof P.willekeurig === 'function' && !P.willekeurig.__rol) {
    const oud = P.willekeurig;
    P.willekeurig = function (zaad, opties) {
      const p = oud.apply(this, arguments);
      try { if (opties && opties.rol && P.sleutel) { if (ROL.size > 500) ROL.clear(); ROL.set(P.sleutel(p), opties.rol); } } catch (e) { /* geen rol */ }
      return p;
    };
    P.willekeurig.__rol = true;
  }
  function hash(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  // Kleding per rol (ids uit de catalogus); per persoon kiest de hash een stuk en een kleur.
  const ROL_KLEDING = {
    agent: { bovenlijf: ['zwarthemd'], jas: ['donsjas', 'windjack'], broek: ['cargo', 'werkbroek'], schoenen: ['kisten', 'werkschoen'], kleur: ['zwart', 'marine'] },
    bewaker: { bovenlijf: ['zwarthemd', 'col'], jas: ['bomber', 'donsjas', null], broek: ['cargo', 'pantalon'], schoenen: ['kisten', 'werkschoen'], kleur: ['zwart', 'antraciet', 'marine'] },
    bestuurder: { bovenlijf: ['tee', 'polo', 'katoenhemd'], jas: ['leer', 'windjack', null], broek: ['spijker', 'chino'], schoenen: ['sneakers', 'instappers'] },
    doelwit: { bovenlijf: ['overhemd', 'polo', 'col'], jas: ['colbert', 'pakjas', 'leer'], broek: ['pantalon', 'pakbroek', 'chino'], schoenen: ['veterschoen', 'brogue', 'instappers'], pols: ['regent', 'chrono'] },
    gesprekspartner: { bovenlijf: ['overhemd', 'col', 'tee'], jas: ['colbert', 'leer', 'bomber'], broek: ['pantalon', 'donkerjeans'], schoenen: ['veterschoen', 'laarzen', 'sneakers'] },
    omstander: { bovenlijf: ['tee', 'hoodie', 'sweater', 'polo', 'longsleeve'], jas: ['bomber', 'windjack', 'spijkerjack', 'parka', null, null], broek: ['spijker', 'jogging', 'chino', 'cargo'], schoenen: ['sneakers', 'gympen', 'werkschoen'], hoofd: [null, null, null, 'pet', 'muts'] },
  };
  const LAAG_KLEDING = [
    { bovenlijf: ['tee', 'hoodie', 'zhoodie', 'sweater'], jas: ['bomber', 'windjack', null], broek: ['spijker', 'jogging', 'cargo'], schoenen: ['sneakers', 'gympen', 'grof'] },
    { bovenlijf: ['col', 'zwarthemd', 'polo'], jas: ['leer', 'parka', 'suede'], broek: ['donkerjeans', 'pantalon'], schoenen: ['laarzen', 'chelsea', 'brogue'], nek: ['dunketting', null] },
    { bovenlijf: ['overhemd', 'kasjmiertrui'], jas: ['pakjas', 'colbert'], overjas: ['overjas', null], broek: ['pakbroek', 'pantalon'], schoenen: ['veterschoen', 'lakschoen'], pols: ['regent', null] },
  ];
  function gekozenKleding(spec) {
    const rol = ROL.get(spec.persoon) || null;
    const h = hash(spec.persoon || '');
    const tabel = (rol && ROL_KLEDING[rol]) || LAAG_KLEDING[Math.min(2, Math.floor((spec.leeftijd || 0) * 0.75))];
    const aan = {}, C = CAT();
    let i = 0;
    for (const plek of Object.keys(tabel)) {
      if (plek === 'kleur') continue;
      const lijst = tabel[plek], id = lijst[(h >>> (i * 3)) % lijst.length]; i++;
      if (!id || !C || !C.ALLE_PER_ID[id]) continue;
      const vs = C.ALLE_PER_ID[id].varianten || [];
      const voorkeur = tabel.kleur ? vs.find((v) => tabel.kleur.includes(v.id)) : null;
      const v = voorkeur || vs[(h >>> (i * 5 + 1)) % Math.max(1, vs.length)];
      aan[plek] = { id, variant: v ? v.id : undefined };
    }
    return aan;
  }
  const isCatalogusAan = (aan) => isObj(aan) && CAT() && CAT().PLEKKEN.some((p) => Object.prototype.hasOwnProperty.call(aan, p));
  // Stukken uit de catalogus, ook voor stukken die (nog) niet in de winkel liggen: de man tekent ze met terugval.
  function stukkenUit(aan, spec, o) {
    const C = CAT();
    if (!C) return [];
    const r = [];
    for (const plek of C.PLEKKEN) {
      let w = aan[plek];
      if (!w) continue;
      if (o && o.toon && o.toon[plek] === false) continue;
      if (typeof w === 'string') w = { id: w };
      const s = C.ALLE_PER_ID[w.id];
      if (!s || s.plek !== plek) continue;
      const v = (s.varianten || []).find((x) => x.id === w.variant) || (s.varianten || []).find((x) => x.id === w.kleur) || (s.varianten || [])[0];
      const kl = v ? hexUit(v.c) : null;
      const st = { plek, id: s.id, snit: s.snit, laag: s.laag, zeldzaamheid: s.zeldzaamheid, variant: v ? v.id : null, c: v ? { id: v.c, c: kl || hexUit(v.c) } : null };
      if (v && v.c2) st.c2 = { id: v.c2, c: hexUit(v.c2) };
      if (v && v.mat) st.mat = v.mat;
      r.push(st);
    }
    return r;
  }
  function hexUit(naam) {
    if (typeof naam === 'string' && naam[0] === '#') return naam;
    const S = P.STOF && P.STOF[naam], M = P.METAAL && P.METAAL[naam];
    return (S && (S.c || (typeof S === 'string' ? S : null))) || (typeof M === 'string' ? M : M && M.c) || '#3a3d42';
  }
  // De oude vorm van kleding ({boven, bovenKleur, onder, onderKleur, schoen, schoenKleur, jas, jasMat}) als stukken: voor de
  // testkleding en voor pagina's die nog de oude vorm geven. Kleuren mogen een naam uit het palet of een hex zijn.
  function oudNaarStukken(aan) {
    const k = (x, std) => ({ id: typeof x === 'string' ? x : 'x', c: hexUit(x || std) });
    const st = [
      aan.boven === 'lang' ? { plek: 'bovenlijf', id: 'longsleeve', snit: 'longsleeve', c: k(aan.bovenKleur, 'zwart') } : { plek: 'bovenlijf', id: 'tee', snit: 'tee', c: k(aan.bovenKleur, 'zwart') },
      aan.onder === 'pantalon' ? { plek: 'broek', id: 'pantalon', snit: 'pantalon', c: k(aan.onderKleur, 'antraciet') } : { plek: 'broek', id: 'spijker', snit: 'jeans', c: k(aan.onderKleur, 'marine') },
      aan.schoen === 'net' ? { plek: 'schoenen', id: 'veterschoen', snit: 'net', c: k(aan.schoenKleur, 'zwart'), mat: 'leer' } : { plek: 'schoenen', id: 'sneakers', snit: 'sneaker', c: k(aan.schoenKleur, 'zwart') },
    ];
    if (aan.jas) st.push(aan.jasMat === 'leer' ? { plek: 'jas', id: 'leer', snit: 'leer', c: k(aan.jas), mat: 'leer' } : { plek: 'jas', id: 'bomber', snit: 'bomber', c: k(aan.jas) });
    return st;
  }
  // Wat de man aan heeft. o.aan in de vorm van de catalogus wint; de oude vorm ({boven, onder, ...}, uit OW.schil.kleding)
  // betekent: jouw eigen kast, dus de kast zelf; zonder iets: wat het personage al draagt (spec.stukken), anders gekozen kleren.
  function stukkenVoor(spec, o) {
    if (spec.situatie === 'bajes' || o.situatie === 'bajes') return [{ plek: 'bovenlijf', id: 'tee', snit: 'tee', c: { id: 'oranje', c: '#b8652a' } }, { plek: 'broek', id: 'jogging', snit: 'jogging', c: { id: 'oranje', c: '#b8652a' } }, { plek: 'schoenen', id: 'canvas', snit: 'sneaker', c: { id: 'wit', c: '#d8d4cb' } }];
    if (isCatalogusAan(o.aan)) return stukkenUit(o.aan, spec, o);
    if (isObj(o.aan) && o.aan.boven) {
      // de oude vorm komt van OW.schil.kleding() (jouw kast, omgezet): neem dan de kast zelf; de testkleding letterlijk
      const t = P.testkleding, test = t && t.aan === o.aan;
      const K = wortel.OW && wortel.OW.kleding, st = !test && K && K.stand ? K.stand() : null;
      if (st && K.zichtbaar) { const z = K.zichtbaar(st.aan, st.toon); if (Object.keys(z).length) return stukkenUit(z, spec, o); }
      return oudNaarStukken(o.aan);
    }
    if (Array.isArray(spec.stukken) && spec.stukken.length) return spec.stukken;
    const C = CAT();
    const eigen = wortel.S && wortel.S.profiel && wortel.S.profiel.char && P.sleutel ? (() => { try { return P.sleutel(wortel.S.profiel.char) === spec.persoon; } catch (e) { return false; } })() : false;
    // een rol (voorbijganger, bewaker): kleren van die rol; anders de startkleren, of vanaf veertig kleren van zijn laag
    if (!ROL.get(spec.persoon) && C && C.START && (eigen || (spec.leeftijd || 0) < 2)) return stukkenUit(C.START, spec, o);
    return stukkenUit(gekozenKleding(spec), spec, o);
  }
  // De spec voor OW.Man.teken: uiterlijk en leeftijd van PC4, de kleren als stukken.
  function manSpec(spec, o) {
    const m = spec.man || (P.man ? P.man(spec) : {}) || {};
    const lt = spec.leeftijd != null ? spec.leeftijd : m.leeftijd != null ? m.leeftijd : 1;
    return Object.assign({}, m, { leeftijd: Math.max(0, Math.min(4, lt | 0)), stukken: stukkenVoor(spec, o || {}) });
  }

  /* ---------------------------------------------------------------- nu tekenen (de maker) ---- */
  function beeldNu(x, opties) {
    const o = Object.assign({ beeld: 'heel' }, opties || {});
    const spec = specVan(x);
    const aan = aanVan(spec, o);
    if (aan && !o.aan) o.aan = aan;
    const t0 = nu();
    const M = Man();
    if (!M || !M.teken) throw new Error('persoon-beeld: OW.Man ontbreekt (bundel persoon)');
    const m = maatVan(o), dpr = m.dpr;
    const doek = maakDoek(Math.max(1, Math.round(m.w * dpr)), Math.max(1, Math.round(m.h * dpr)));
    const g = doek.getContext('2d');
    g.scale(dpr, dpr);
    M.teken(g, manSpec(spec, o), { beeld: m.beeld, kant: o.kant || 'voor', houding: o.houding || null, fase: o.fase || 0, hoogte: m.h, breedte: m.w, schaduw: o.schaduw });
    stats.msTekenen += nu() - t0;
    stats.gemaakt++;
    return doek;
  }

  /* ---------------------------------------------------------------- silhouet ---- */
  // Uitsnede zoals de tekenlijst (BEELDEN): heel 220 × 430, buste en hoofd vierkant. Maat en dpr zoals het echte beeld.
  function maatVan(o) {
    const beeld = o.beeld || 'heel';
    const h = o.maat || (beeld === 'heel' ? 430 : beeld === 'buste' ? 248 : 96);
    const w = beeld === 'heel' ? Math.round(h * 220 / 430) : h;
    return { w, h, dpr: o.dpr || 1, beeld };
  }
  function silhouet(x, opties) {
    const o = Object.assign({ beeld: 'heel' }, opties || {});
    const spec = specVan(x), m = maatVan(o);
    const doek = maakDoek(Math.round(m.w * m.dpr), Math.round(m.h * m.dpr));
    tekenSilhouet(doek.getContext('2d'), spec, m, 0, 0, doek.width, doek.height);
    stats.silhouet++;
    return doek;
  }
  // Een rustige vorm in de huidskleur (hoofd en hals) op een donkere romp: genoeg om de plek te vullen, nooit fel.
  function tekenSilhouet(g, spec, m, x, y, b, h) {
    const huid = (spec.huid && (spec.huid.s || spec.huid.b)) || '#8a6a55';
    const romp = P.mix ? P.mix(huid, '#1c2130', 0.72) : '#2b2f3b';
    const kop = P.mix ? P.mix(huid, '#1c2130', 0.35) : huid;
    g.save();
    g.translate(x, y);
    if (m.beeld === 'heel') {
      g.scale(b / 220, h / 430); g.translate(0, 30);
      g.fillStyle = romp;
      g.beginPath();
      g.moveTo(70, 112); g.quadraticCurveTo(110, 96, 150, 112); g.lineTo(158, 214); g.lineTo(142, 222); g.lineTo(140, 380);
      g.lineTo(116, 384); g.lineTo(110, 250); g.lineTo(104, 384); g.lineTo(80, 380); g.lineTo(78, 222); g.lineTo(62, 214); g.closePath();
      g.fill();
      g.fillStyle = kop;
      g.beginPath(); g.ellipse(110, 62, 24, 30, 0, 0, Math.PI * 2); g.fill();
      g.fillRect(101, 84, 18, 20);
    } else {
      const s = b / 78;
      g.scale(s, h / 78);
      const buste = m.beeld === 'buste';
      g.fillStyle = romp;
      g.beginPath();
      if (buste) { g.moveTo(4, 78); g.quadraticCurveTo(10, 50, 39, 50); g.quadraticCurveTo(68, 50, 74, 78); }
      else { g.moveTo(10, 78); g.quadraticCurveTo(16, 62, 39, 62); g.quadraticCurveTo(62, 62, 68, 78); }
      g.closePath(); g.fill();
      g.fillStyle = kop;
      g.beginPath();
      if (buste) g.ellipse(39, 30, 13, 16, 0, 0, Math.PI * 2); else g.ellipse(39, 36, 19, 23, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  /* ---------------------------------------------------------------- IndexedDB ---- */
  const DB_NAAM = 'ow-persoon', DB_WINKEL = 'beelden';
  let dbBelofte = null, opgeschoond = false;
  function db() {
    if (dbBelofte) return dbBelofte;
    dbBelofte = new Promise((ok) => {
      try {
        if (typeof indexedDB === 'undefined') return ok(null);
        const r = indexedDB.open(DB_NAAM, 1);
        r.onupgradeneeded = () => { const s = r.result.createObjectStore(DB_WINKEL, { keyPath: 'sl' }); s.createIndex('t', 't'); };
        r.onsuccess = () => ok(r.result);
        r.onerror = () => ok(null);
        r.onblocked = () => ok(null);
      } catch (e) { ok(null); }
    });
    return dbBelofte;
  }
  const versie = () => P.TEKENAAR_VERSIE + '.' + BEELD_VERSIE;
  function verzoek(r) { return new Promise((ok) => { r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }); }
  const schijf = {
    MAX: MAX_SCHIJF,
    async lees(sl) {
      const d = await db(); if (!d) return null;
      try {
        const tx = d.transaction(DB_WINKEL, 'readwrite'), st = tx.objectStore(DB_WINKEL);
        const v = await verzoek(st.get(sl));
        if (!v || v.v !== versie()) return null;
        v.t = wortel.OW.nu(); st.put(v);          // laatst gebruikt
        return { blob: v.blob, meta: v.meta || null };
      } catch (e) { return null; }
    },
    async schrijf(sl, bron, meta) {
      const d = await db(); if (!d) return false;
      try {
        const blob = bron instanceof Blob ? bron : await naarPng(bron);
        if (!blob) return false;
        const tx = d.transaction(DB_WINKEL, 'readwrite');
        tx.objectStore(DB_WINKEL).put({ sl, v: versie(), blob, meta: meta || null, t: wortel.OW.nu() });
        await new Promise((ok) => { tx.oncomplete = ok; tx.onerror = ok; tx.onabort = ok; });
        stats.naarSchijf++;
        if (!opgeschoond) schijf.opschonen();
        return true;
      } catch (e) { return false; }
    },
    // oude tekenaarversies weg, daarna hooguit MAX_SCHIJF (het langst niet gebruikte eerst)
    async opschonen() {
      opgeschoond = true;
      const d = await db(); if (!d) return 0;
      try {
        const tx = d.transaction(DB_WINKEL, 'readwrite'), st = tx.objectStore(DB_WINKEL);
        let weg = 0, n = 0;
        const houden = [];
        await new Promise((ok) => {
          const c = st.index('t').openCursor();
          c.onsuccess = () => {
            const cur = c.result; if (!cur) return ok();
            if (cur.value.v !== versie()) { cur.delete(); weg++; } else { houden.push(cur.primaryKey); n++; }
            cur.continue();
          };
          c.onerror = () => ok();
        });
        for (let i = 0; i < n - MAX_SCHIJF; i++) { st.delete(houden[i]); weg++; }
        await new Promise((ok) => { tx.oncomplete = ok; tx.onerror = ok; tx.onabort = ok; });
        return weg;
      } catch (e) { return 0; }
    },
    async leeg() { const d = await db(); if (!d) return; const tx = d.transaction(DB_WINKEL, 'readwrite'); tx.objectStore(DB_WINKEL).clear(); await new Promise((ok) => { tx.oncomplete = ok; tx.onerror = ok; }); },
    async aantal() { const d = await db(); if (!d) return 0; return verzoek(d.transaction(DB_WINKEL).objectStore(DB_WINKEL).count()); },
  };
  function naarPng(doek) {
    try {
      if (doek.convertToBlob) return doek.convertToBlob({ type: 'image/png' });
      if (doek.toBlob) return new Promise((ok) => doek.toBlob(ok, 'image/png'));
    } catch (e) { /* geen PNG */ }
    return Promise.resolve(null);
  }

  /* ---------------------------------------------------------------- planning ---- */
  // Volgende taak zonder klok (MessageChannel): ook als de klok stilstaat (nep-klok in tests, achtergrondtab) gaat het door.
  let kanaal = null; const taken = [];
  function naTaak(fn) {
    if (typeof MessageChannel !== 'function') { setTimeout(fn, 0); return; }
    if (!kanaal) { kanaal = new MessageChannel(); kanaal.port1.onmessage = () => { const f = taken.shift(); if (f) f(); }; }
    taken.push(fn); kanaal.port2.postMessage(0);
  }
  // In rustige tijd (schrijven naar de schijf): niet tijdens een minigame.
  function inRust(fn) {
    const probeer = () => {
      if (wortel.MG && wortel.MG.bezig) { setTimeout(probeer, 1500); return; }
      if (typeof requestIdleCallback === 'function') requestIdleCallback(() => fn(), { timeout: 3000 }); else setTimeout(fn, 200);
    };
    probeer();
  }
  // Hooguit PER_TAAK nieuwe tekeningen per taak; de rest wacht op de volgende taak.
  const rij = []; let dezeTaak = 0, gepland = false;
  function inRij(fn) {
    if (dezeTaak < PER_TAAK) { dezeTaak++; if (!gepland) { gepland = true; naTaak(volgende); } fn(); return; }
    rij.push(fn);
  }
  function volgende() {
    gepland = false; dezeTaak = 0;
    while (rij.length && dezeTaak < PER_TAAK) { dezeTaak++; rij.shift()(); }
    if (rij.length || dezeTaak) { gepland = true; naTaak(volgende); }
  }

  /* ---------------------------------------------------------------- opslag in het geheugen ---- */
  function bewaar(sl, item) {
    opslag.set(sl, item);
    while (opslag.size > MAX) {
      const [oud, v] = opslag.entries().next().value;
      opslag.delete(oud); stats.weg++;
      if (v.bitmap && typeof v.bitmap.close === 'function') v.bitmap.close();
    }
  }
  const naarBitmap = (bron) => (typeof createImageBitmap === 'function' ? createImageBitmap(bron) : Promise.resolve(bron));

  function beeld(x, opties) {
    const o = Object.assign({ beeld: 'heel' }, opties || {});
    const spec = specVan(x), sl = sleutelVan(spec, o);
    const er = opslag.get(sl);
    if (er) {
      opslag.delete(sl); opslag.set(sl, er);        // meest recent gebruikt achteraan
      stats.uitOpslag++;
      return er.bitmap ? Promise.resolve(er.bitmap) : er.belofte;
    }
    const belofte = new Promise((ok, mis) => {
      // eerst de schijf (decoderen gebeurt buiten de hoofddraad), anders tekenen in de rij
      const teken = () => inRij(() => {
        try {
          const doek = beeldNu(spec, o);
          naarBitmap(doek).then((bm) => {
            ok(bm);
            if (bm !== doek) inRust(() => schijf.schrijf(sl, doek).then(() => { doek.width = 1; doek.height = 1; }));
          }, mis);
        } catch (e) { mis(e); }
      });
      if (typeof indexedDB === 'undefined') return teken();
      schijf.lees(sl).then((v) => {
        if (!v) return teken();
        naarBitmap(v.blob).then((bm) => { stats.uitSchijf++; ok(bm); }, teken);
      }, teken);
    }).then((bm) => {
      const item = opslag.get(sl);
      if (item && item.belofte === belofte) { item.bitmap = bm; delete item.belofte; }
      return bm;
    }, (e) => { if (opslag.get(sl) && opslag.get(sl).belofte === belofte) opslag.delete(sl); throw e; });
    bewaar(sl, { belofte });
    return belofte;
  }

  function portret(x, opties) { return beeld(x, Object.assign({ maat: 48 }, opties || {}, { beeld: 'hoofd' })); }

  function beeldDirect(x, opties) {
    const o = Object.assign({ beeld: 'heel' }, opties || {});
    const er = opslag.get(sleutelVan(specVan(x), o));
    return er && er.bitmap ? er.bitmap : null;
  }

  // In een canvas van de pagina: meteen iets op de plek (beeld of silhouet), daarna het beeld. De pagina zet de maat.
  function beeldIn(canvas, x, opties) {
    const o = Object.assign({ beeld: 'heel' }, opties || {});
    const spec = specVan(x), m = maatVan(o);
    const g = canvas.getContext('2d');
    const zet = (bron) => { g.clearRect(0, 0, canvas.width, canvas.height); g.drawImage(bron, 0, 0, canvas.width, canvas.height); };
    const direct = beeldDirect(spec, o);
    if (direct) { zet(direct); return Promise.resolve(direct); }
    g.clearRect(0, 0, canvas.width, canvas.height);
    tekenSilhouet(g, spec, m, 0, 0, canvas.width, canvas.height);
    stats.silhouet++;
    canvas.dataset && (canvas.dataset.persoon = 'silhouet');
    return beeld(spec, o).then((bm) => { zet(bm); if (canvas.dataset) canvas.dataset.persoon = 'beeld'; return bm; });
  }

  /* ---------------------------------------------------------------- stilstaan dat leeft (B1, 19 december) ---- */
  // Persoon.leven(canvas, spec, opties): het beeld van beeldIn, en daarna ademt hij, knippert hij en verplaatst hij af en toe
  // zijn gewicht, uit vier bitmaps (rust, ingeademd, knipper, gewicht op links; houding 'staan' fase 0, 2, 5, 6) die op tijd
  // gemengd worden (Persoon.levenOp). Geen tekenwerk per beeld: ±10 keer per seconde twee drawImage. Stil (het rustbeeld) bij
  // minder beweging, als het tabblad verborgen is; weg als het canvas uit de pagina is. → { stop(), klaar: Promise }
  const minderBeweging = () => {
    try {
      const d = typeof document !== 'undefined' ? document.documentElement : null;
      if (d && d.getAttribute('data-beweging') === 'weinig') return true;
      const b = wortel.S && wortel.S.inst && wortel.S.inst.beweging;
      if (b === 'minder' || b === 'uit') return true;
      return !!(wortel.matchMedia && wortel.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { return false; }
  };
  const LEVEN_FASE = [null, 2, 5, 6];
  function leven(canvas, x, opties) {
    const o = Object.assign({ beeld: 'heel' }, opties || {});
    const spec = specVan(x), g = canvas.getContext('2d');
    const bm = [null, null, null, null];
    let uit = false, timer = 0, t0 = nu(), laatste = '';
    const zichtbaar = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
    const binnen = () => canvas.isConnected !== false;
    const teken = (a, b, t) => {
      const sl = (a ? 1 : 0) + '|' + (b ? 1 : 0) + '|' + bm.indexOf(a) + bm.indexOf(b) + '|' + Math.round(t * 40);
      if (sl === laatste) return;                       // niets veranderd: niets tekenen
      laatste = sl;
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.globalAlpha = 1; g.drawImage(a, 0, 0, canvas.width, canvas.height);
      if (b && b !== a && t > 0.02) { g.globalAlpha = Math.min(1, t); g.drawImage(b, 0, 0, canvas.width, canvas.height); g.globalAlpha = 1; }
    };
    const tik = () => {
      timer = 0;
      if (uit) return;
      if (!binnen()) { stop(); return; }
      if (!bm[0]) return;
      if (minderBeweging() || !zichtbaar() || !bm[1]) { teken(bm[0], null, 0); timer = setTimeout(tik, 1000); return; }
      const l = P.levenOp ? P.levenOp(nu() - t0) : { a: 'leven:0', b: 'leven:0', t: 0 };
      const i = (n) => +n.split(':')[1];
      const a = bm[i(l.a)] || bm[0], b = bm[i(l.b)] || null;
      teken(a, b, b ? l.t : 0);
      timer = setTimeout(tik, 100);
    };
    const wakker = () => { if (!uit && zichtbaar() && !timer) tik(); };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', wakker);
    function stop() {
      uit = true;
      if (timer) clearTimeout(timer);
      timer = 0;
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', wakker);
    }
    const klaar = beeldIn(canvas, spec, o).then((b0) => {
      bm[0] = b0;
      if (uit) return;
      // de andere drie in rustige tijd; tot ze er zijn staat hij stil
      return Promise.all(LEVEN_FASE.slice(1).map((f) => beeld(spec, Object.assign({}, o, { houding: 'staan', fase: f })))).then((r) => {
        bm[1] = r[0]; bm[2] = r[1]; bm[3] = r[2];
        t0 = nu();
        if (!uit && !timer) tik();
      });
    }).catch(() => {});
    return { stop, klaar };
  }

  /* ---------------------------------------------------------------- omdraaien (B1) ---- */
  // Persoon.draai(canvas, spec, {van, naar, ms, ...opties als beeldIn}): van voor naar zij of achter (of terug). Een korte
  // overgang (±260 ms, aanUit): het oude beeld wordt smaller en vervaagt terwijl het nieuwe van smal naar vol breed komt, de
  // schouders draaien zo mee. Bij minder beweging meteen het nieuwe beeld. → Promise (als hij klaar is)
  function draai(canvas, x, opties) {
    const o = Object.assign({ beeld: 'heel', van: 'voor', naar: 'zij', ms: 260 }, opties || {});
    const spec = specVan(x), g = canvas.getContext('2d');
    const opt = (kant) => { const r = Object.assign({}, o, { kant }); delete r.van; delete r.naar; delete r.ms; return r; };
    return Promise.all([beeld(spec, opt(o.van)), beeld(spec, opt(o.naar))]).then(([A, B]) => new Promise((ok) => {
      const W = canvas.width, H = canvas.height;
      const zet = (bron, sx, a) => {
        if (a <= 0.01) return;
        g.save(); g.globalAlpha = Math.min(1, a); g.translate(W / 2, 0); g.scale(sx, 1); g.drawImage(bron, -W / 2, 0, W, H); g.restore();
      };
      if (minderBeweging() || typeof requestAnimationFrame !== 'function') { g.clearRect(0, 0, W, H); zet(B, 1, 1); ok(); return; }
      const t0 = nu();
      const stap = () => {
        const t = Math.min(1, (nu() - t0) / o.ms);
        const u = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        g.clearRect(0, 0, W, H);
        zet(A, 1 - 0.22 * Math.min(1, u * 1.6), 1 - Math.min(1, u * 1.5));
        zet(B, 0.8 + 0.2 * u, Math.min(1, Math.max(0, u * 1.6 - 0.2)));
        if (t < 1) requestAnimationFrame(stap); else ok();
      };
      requestAnimationFrame(stap);
    }));
  }

  const beeldOpslag = {
    MAX, MAX_SCHIJF, BEELD_VERSIE,
    stats: () => Object.assign({ aantal: opslag.size }, stats),
    heeft: (x, opties) => opslag.has(sleutelVan(specVan(x), Object.assign({ beeld: 'heel' }, opties || {}))),
    sleutel: (x, opties) => sleutelVan(specVan(x), Object.assign({ beeld: 'heel' }, opties || {})),
    leeg() { for (const v of opslag.values()) if (v.bitmap && v.bitmap.close) v.bitmap.close(); opslag.clear(); },
  };

  // Bij het opstarten, in rustige tijd: oude versies uit IndexedDB.
  if (typeof indexedDB !== 'undefined' && typeof window !== 'undefined') inRust(() => { if (!opgeschoond) schijf.opschonen(); });

  Object.assign(P, { manSpec, stukkenVoor, beeld, portret, beeldNu, beeldDirect, beeldIn, silhouet, beeldOpslag, schijf, leven, draai, minderBeweging, _beeld: { naTaak, inRust, naarPng, BEELD_VERSIE } });
  if (!('testkleding' in P)) P.testkleding = null;
}(typeof globalThis !== 'undefined' ? globalThis : this));
