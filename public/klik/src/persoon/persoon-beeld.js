/* Persoon: bitmaps per sleutel en maat (M1-17; ontwerp 06 v2 §2.2, advies 06-02 §4.7). M3-05 neemt dit bestand over
 * (IndexedDB-laag, silhouet als plaatshouder, wachtrij van 4 per beeldje).
 *
 *   Persoon.beeld(spec, {beeld:'heel'|'buste'|'hoofd', maat, stemming, dpr, aan}) → Promise<ImageBitmap | canvas>
 *   Persoon.portret(spec, {maat: 24|48|96, stemming, dpr})                       → idem, beeld 'hoofd'
 *   Persoon.beeldNu(spec, opties)                                                → canvas, meteen (zonder tussenopslag)
 *   Persoon.beeldOpslag: { stats(), leeg(), MAX }
 *
 * Lijsten (ranglijst, familie, berichten) tonen alleen deze bitmaps, nooit levende SVG. De sleutel is
 * TEKENAAR_VERSIE + persoonsleutel + beeld + maat + dpr + stemming (+ kleding als die is meegegeven), dus een nieuwe
 * tekenaarversie maakt alles vanzelf ongeldig. Tussenopslag in het geheugen: hooguit 200 bitmaps, de oudste gaat eruit
 * (en krijgt close()). Een aanvraag die al loopt, wordt gedeeld in plaats van twee keer getekend.
 */
(function (wortel) {
  'use strict';
  const P = (wortel.OW || {}).Persoon;
  if (!P || !P.naarCanvas) throw new Error('persoon-beeld: laad eerst persoon-lijst.js en persoon-canvas.js');

  const MAX = 200;
  const opslag = new Map();          // sleutel → {bitmap} of {belofte}
  const stats = { gemaakt: 0, uitOpslag: 0, weg: 0, msTekenen: 0 };

  function maakDoek(w, h) {
    if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  function specVan(x) { return x && x.soort === 'spec' ? x : P.spec(x); }
  function sleutelVan(spec, o) {
    return [P.TEKENAAR_VERSIE, spec.sleutel, o.beeld || 'heel', o.maat || '', o.dpr || 1, o.stemming || '', o.aan ? JSON.stringify(o.aan) : ''].join('|');
  }

  // Tekent meteen op een nieuw doek (apparaatpixels = maat × dpr).
  function beeldNu(x, opties) {
    const o = Object.assign({ beeld: 'heel' }, opties || {});
    const spec = specVan(x);
    const t0 = (typeof performance !== 'undefined' ? performance : Date).now();
    const l = P.lijst(spec, o), dpr = o.dpr || 1;
    const h = l.maat, w = Math.round(h * l.vb[2] / l.vb[3]);
    const doek = maakDoek(Math.round(w * dpr), Math.round(h * dpr));
    P.naarCanvas(doek.getContext('2d'), l, { dpr, breedte: w, hoogte: h });
    stats.msTekenen += (typeof performance !== 'undefined' ? performance : Date).now() - t0;
    stats.gemaakt++;
    return doek;
  }

  function bewaar(sl, item) {
    opslag.set(sl, item);
    while (opslag.size > MAX) {
      const [oud, v] = opslag.entries().next().value;
      opslag.delete(oud); stats.weg++;
      if (v.bitmap && typeof v.bitmap.close === 'function') v.bitmap.close();
    }
  }

  function beeld(x, opties) {
    const o = Object.assign({ beeld: 'heel' }, opties || {});
    const spec = specVan(x), sl = sleutelVan(spec, o);
    const er = opslag.get(sl);
    if (er) {
      opslag.delete(sl); opslag.set(sl, er);        // meest recent gebruikt achteraan
      stats.uitOpslag++;
      return er.bitmap ? Promise.resolve(er.bitmap) : er.belofte;
    }
    const doek = beeldNu(spec, o);
    const belofte = (typeof createImageBitmap === 'function' ? createImageBitmap(doek) : Promise.resolve(doek)).then((bm) => {
      if (bm !== doek) { doek.width = 1; doek.height = 1; }      // geheugen meteen terug (iOS)
      const item = opslag.get(sl);
      if (item && item.belofte === belofte) { item.bitmap = bm; delete item.belofte; }
      return bm;
    });
    bewaar(sl, { belofte });
    return belofte;
  }

  function portret(x, opties) { return beeld(x, Object.assign({ maat: 48 }, opties || {}, { beeld: 'hoofd' })); }

  const beeldOpslag = {
    MAX,
    stats: () => Object.assign({ aantal: opslag.size }, stats),
    heeft: (x, opties) => opslag.has(sleutelVan(specVan(x), Object.assign({ beeld: 'heel' }, opties || {}))),
    leeg() { for (const v of opslag.values()) if (v.bitmap && v.bitmap.close) v.bitmap.close(); opslag.clear(); },
  };

  Object.assign(P, { beeld, portret, beeldNu, beeldOpslag });
}(typeof globalThis !== 'undefined' ? globalThis : this));
