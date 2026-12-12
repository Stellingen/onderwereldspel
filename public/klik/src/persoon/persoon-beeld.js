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
  if (!P || !P.naarCanvas) throw new Error('persoon-beeld: laad eerst persoon-lijst.js en persoon-canvas.js');

  const BEELD_VERSIE = 2;            // van dit bestand (de rasterregels); samen met TEKENAAR_VERSIE in elke sleutel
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
    return [P.TEKENAAR_VERSIE, BEELD_VERSIE, spec.sleutel, o.beeld || 'heel', o.kant || '', o.houding || '', o.stemming || '',
      o.maat || '', o.dpr || 1, aan ? JSON.stringify(aan) : ''].join('|');
  }

  /* ---------------------------------------------------------------- nu tekenen (de maker) ---- */
  function beeldNu(x, opties) {
    const o = Object.assign({ beeld: 'heel' }, opties || {});
    const spec = specVan(x);
    const aan = aanVan(spec, o);
    if (aan && !o.aan) o.aan = aan;
    const t0 = nu();
    const l = P.lijst(spec, o), dpr = o.dpr || 1;
    const h = l.maat, w = Math.round(h * l.vb[2] / l.vb[3]);
    const doek = maakDoek(Math.round(w * dpr), Math.round(h * dpr));
    P.naarCanvas(doek.getContext('2d'), l, { dpr, breedte: w, hoogte: h });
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

  const beeldOpslag = {
    MAX, MAX_SCHIJF, BEELD_VERSIE,
    stats: () => Object.assign({ aantal: opslag.size }, stats),
    heeft: (x, opties) => opslag.has(sleutelVan(specVan(x), Object.assign({ beeld: 'heel' }, opties || {}))),
    sleutel: (x, opties) => sleutelVan(specVan(x), Object.assign({ beeld: 'heel' }, opties || {})),
    leeg() { for (const v of opslag.values()) if (v.bitmap && v.bitmap.close) v.bitmap.close(); opslag.clear(); },
  };

  // Bij het opstarten, in rustige tijd: oude versies uit IndexedDB.
  if (typeof indexedDB !== 'undefined' && typeof window !== 'undefined') inRust(() => { if (!opgeschoond) schijf.opschonen(); });

  Object.assign(P, { beeld, portret, beeldNu, beeldDirect, beeldIn, silhouet, beeldOpslag, schijf, _beeld: { naTaak, inRust, naarPng, BEELD_VERSIE } });
  if (!('testkleding' in P)) P.testkleding = null;
}(typeof globalThis !== 'undefined' ? globalThis : this));
