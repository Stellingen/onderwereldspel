/* Persoon: spritebladen voor minigames (M1-17, herbouwd in M3-04, overgenomen door M3-10; ontwerp 06 v2 §2.3, advies 06-06,
 * STIJL.md §1 "klein formaat").
 *
 *   Persoon.spriteMaat(schermHoogte, zoom, dpr)  → H in apparaatpixels: ceil32(hoogte × zoom × min(dpr; 1,5)), 96..384
 *   Persoon.spritesNu(spec, {H, rijen, aan})      → { doek, beelden, sleutel, H, ms }       (meteen, zonder tussenopslag)
 *   Persoon.sprites(spec, {H, rijen, aan})        → Promise<{ bitmap, beelden, sleutel, H, ms, bron }>
 *   Persoon.vooraf(spelId | {rijen, hoogte, doek}) → Promise: bouwt het blad van jouw personage in rustige stukjes, zodat
 *                                                   Persoon.sprites bij het openen van het spel uit de tussenopslag komt
 *                                                   (met je kleren uit de kast: OW.schil.kleding(), zoals het raamwerk)
 *   Persoon.spriteOpslag: { stats(), leeg(), MAX_BYTES }
 *
 * Rijen (beeld 'rij:i'; anker ax, ay = midden tussen de voeten, op de vloer, in elke cel van een rij gelijk):
 *   staan (voor), zij, achter                    stilstaan, één beeld
 *   lopen, rennen (8)                            cycli opzij; ook lopen-achter, rennen-achter, lopen-voor, rennen-voor
 *   sluipen (4)  bukken (1)  grijpen (2: reiken, gepakt)  springen (2)  vallen (4: struikelen tot plat)   opzij
 *   juichen (2)  balen (2)                       van voren
 *   elke rij ook met -voor, -zij of -achter (bijvoorbeeld 'sluipen-achter', 'juichen-zij')
 *   borst (6)                                    borstbeeld van voren in de zes stemmingen; ook 'borst:blij' enz.
 * Standaard: staan, zij, lopen.
 *
 * Hoe een beeld ontstaat. Elk lijf komt uit de tekenlijst met houding en fase (houding.js), dus met dezelfde verhoudingen,
 * kleding en snitten als het grote personage. Het hoofd (gezicht, haar, hoed) wordt per aanzicht één keer op volle kwaliteit
 * gerasterd en per beeld om de nek gezet en gedraaid: losse delen, het duurste deel maar één keer. Het lijf tekent dit
 * bestand zelf in de lichtregel van STIJL.md op spritemaat: per vlak licht, basis, schaduwband en koel randlicht (met
 * knippaden en verschuiven, zonder nieuwe paden), een dikkere omtrek aan de schaduwkant, en van de details alleen wat op
 * 96 tot 160 px nog leest (plooien, naden, rits, zakken; geen lijntjes onder een halve pixel).
 *
 * Nieuwe houdingen (sp-…) staan hieronder als tabellen in de vorm van houding.js en worden alleen toegevoegd als houding.js
 * ze nog niet heeft (overleg personage: M3-04 mag ze overnemen).
 *
 * Tussenopslag: geheugen in bytes (telefoon 8 MB, computer 16 MB), het langst niet gebruikte eruit; elke aanvraag krijgt een
 * eigen kopie van het bitmap (het raamwerk sluit het zijne na het spel). Daaronder IndexedDB via Persoon.schijf (PNG).
 * Een blad op H' tussen H en 1,34 H met minstens de gevraagde rijen telt ook (het raamwerk schaalt met blad.H).
 * Tijdens een spel wordt hier niets gebouwd: alles gebeurt in vooraf of bij het openen (uitleg).
 */
(function (wortel) {
  'use strict';
  const P = (wortel.OW || {}).Persoon;
  if (!P || !P.manSpec) throw new Error('persoon-sprites: laad eerst persoon-beeld.js');
  const Man = () => wortel.OW.Man;

  const SPRITE_VERSIE = 4;                 // 4: de man (PC5, 18 december); 3: dekkend binnen de omtrek
  const nu = () => (typeof performance !== 'undefined' ? performance : Date).now();
  function maakDoek(w, h) {
    if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  function spriteMaat(schermHoogte, zoom, dpr) {
    const h = Math.ceil(schermHoogte * (zoom || 1) * Math.min(dpr || 1, 1.5) / 32) * 32;
    return Math.max(96, Math.min(384, h));
  }

  /* ================================================================ houdingen ==== */
  // De houdingen (sp-sluipen, sp-bukken, ...) staan sinds 18 december in de man zelf (man-lijf.js, HOUDING), met dezelfde namen.
  const registreerHoudingen = () => true;
  const SP_CYCLI = {}, SP_HOUDINGEN = {};

  /* ================================================================ rijen ==== */
  // b: per beeld {houding, fase, draai (graden, om het anker), kop (extra hoofdhoek), op (lijf omhoog in eenheden)}
  // cel: breedte en hoogte in H; ax: het anker als deel van de celbreedte
  const STAAND = { w: 0.72, h: 1.12, ax: 0.5 };
  const reeks = (houding, n, stap) => Array.from({ length: n }, (_, i) => ({ houding, fase: i * (stap || 1) }));
  const BASIS = {
    staan: { kant: 'voor', b: [{ houding: null }], cel: STAAND },
    lopen: { kant: 'zij', b: reeks('lopen', 8), cel: STAAND },
    rennen: { kant: 'zij', b: reeks('rennen', 8), cel: STAAND },
    sluipen: { kant: 'zij', b: reeks('sp-sluipen', 4, 2), cel: STAAND },
    bukken: { kant: 'zij', b: [{ houding: 'sp-bukken', fase: 0, kop: -18 }], cel: { w: 0.86, h: 1.12, ax: 0.42 } },
    grijpen: { kant: 'zij', b: [{ houding: 'sp-grijpen', fase: 0, kop: -6 }, { houding: 'sp-grijpen', fase: 1, kop: -4 }], cel: { w: 0.86, h: 1.12, ax: 0.42 } },
    springen: { kant: 'zij', b: [{ houding: 'sp-springen', fase: 0, kop: -6 }, { houding: 'sp-springen', fase: 1, kop: 4 }], cel: { w: 0.72, h: 1.4, ax: 0.5 } },
    vallen: { kant: 'zij', b: [{ houding: 'sp-vallen', fase: 0, draai: 14, kop: 8 }, { houding: 'sp-vallen', fase: 1, draai: 38, kop: 14 },
      { houding: 'sp-vallen', fase: 2, draai: 66, kop: 18 }, { houding: 'sp-vallen', fase: 3, draai: 82, kop: 6 }], cel: { w: 1.6, h: 1.12, ax: 0.22 } },
    juichen: { kant: 'voor', b: [{ houding: 'sp-juichen' }, { houding: 'sp-juichen2', op: 16 }], cel: { w: 0.8, h: 1.42, ax: 0.5 } },
    balen: { kant: 'voor', b: [{ houding: 'sp-balen' }, { houding: 'sp-balen2' }], cel: STAAND },
  };
  const ALIAS = { zij: 'staan-zij', achter: 'staan-achter' };
  const STEMMINGEN = P.STEMMINGEN || ['rustig', 'blij', 'boos', 'gespannen', 'bang', 'pijn'];
  // naam → {basis, kant, b, cel, borst}
  function rijDef(naam) {
    if (naam === 'borst') return { naam, borst: true, kant: 'voor', b: STEMMINGEN.map((s) => ({ stemming: s })), cel: { w: 1, h: 1, ax: 0.5 } };
    const echt = ALIAS[naam] || naam;
    const m = /^([a-z]+)(?:-(voor|zij|achter))?$/.exec(echt);
    if (!m || !BASIS[m[1]]) return null;
    const B = BASIS[m[1]];
    return { naam, basis: m[1], kant: m[2] || B.kant, b: B.b, cel: B.cel };
  }
  // lijst van alle bekende rijnamen (voor tests en het overzicht)
  const RIJNAMEN = ['staan', 'zij', 'achter', 'borst'].concat(...Object.keys(BASIS).map((b) => [b, b + '-voor', b + '-zij', b + '-achter']))
    .filter((n, i, a) => a.indexOf(n) === i);
  // terug te lezen zoals voorheen: SPRITE_RIJEN[naam] = {houding, kant, n}
  const SPRITE_RIJEN = {};
  for (const n of RIJNAMEN) { const d = rijDef(n); SPRITE_RIJEN[n] = { houding: d.borst ? null : d.b[0].houding, kant: d.kant, n: d.b.length }; }

  /* ================================================================ tekenen op spritemaat ==== */
  // Dekkend maken (M2-MG vlucht, 12 dec): elke pixel van de figuur met minstens DEK dekking wordt helemaal dekkend; daaronder
  // schaalt de dekking mee (×255/DEK), zodat de rand zacht blijft. Zonder dit is een rennend lijf voor ±15 tot 30% halfdoorzichtig
  // (randen van dunne ledematen en de naden waar vlakken elkaar raken) en schijnt het decor door de romp.
  const DEK = 128;
  function dekkend(g, x, y, w, h) {
    if (!g.getImageData || !g.putImageData || w < 1 || h < 1) return;
    let im = null;
    try { im = g.getImageData(x, y, w, h); } catch (e) { return; }
    if (!im || !im.data) return;                     // een nepdoek zonder pixels (Node-tests): niets te doen
    const d = im.data;
    for (let i = 3; i < d.length; i += 4) { const a = d[i]; if (a !== 0 && a !== 255) d[i] = a >= DEK ? 255 : Math.round(a * 255 / DEK); }
    // een gaatje van één pixel tussen dekkende buren (een naad waar twee zachte randen elkaar net niet dekken): dicht, in de
    // kleur van de buren
    const r = w * 4;
    for (let yy = 1; yy < h - 1; yy++) {
      for (let xx = 1; xx < w - 1; xx++) {
        const i = yy * r + xx * 4;
        if (d[i + 3] === 255 || d[i - 4 + 3] !== 255 || d[i + 4 + 3] !== 255 || d[i - r + 3] !== 255 || d[i + r + 3] !== 255) continue;
        for (let k = 0; k < 3; k++) d[i + k] = (d[i - 4 + k] + d[i + 4 + k] + d[i - r + k] + d[i + r + k]) >> 2;
        d[i + 3] = 255;
      }
    }
    g.putImageData(im, x, y);
  }
  // De grondschaduw (halfdoorzichtig, zo hoort het) onder de dekkende figuur: plat op de vloer, ook bij vallen en een sprongetje.
  function grondschaduw(g, c, X, Y, sch, b) {
    g.save();
    g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip();
    g.globalCompositeOperation = 'destination-over';
    g.translate(X, Y);
    const rad = (b.draai || 0) * Math.PI / 180, lang = 700 * sch * Math.sin(rad);
    const gs = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gs.addColorStop(0, 'rgba(2,4,10,0.45)'); gs.addColorStop(0.6, 'rgba(2,4,10,0.25)'); gs.addColorStop(1, 'rgba(2,4,10,0)');
    g.translate(lang * 0.5, -2 * sch); g.scale(Math.max(80 * sch, lang * 0.62), 12 * sch); g.fillStyle = gs; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  /* ================================================================ een blad bouwen ==== */
  function testAan(spec) { const t = P.testkleding; return t && t.sleutel === spec.sleutel && t.aan ? t.aan : null; }
  function voorbereid(x, opties) {
    const o = opties || {};
    const spec = x && x.soort === 'spec' ? x : P.spec(x);
    const H = Math.max(48, Math.min(384, Math.round(o.H || 192)));
    const gevraagd = Array.isArray(o.rijen) && o.rijen.length ? o.rijen : ['staan', 'zij', 'lopen'];
    const rijen = gevraagd.filter((r, i) => rijDef(r) && gevraagd.indexOf(r) === i);
    const aan = o.aan || testAan(spec) || null;
    return { spec, H, rijen, aan, sleutel: bladSleutel(spec, aan, H, rijen) };
  }
  function bladSleutel(spec, aan, H, rijen) {
    return ['sp', P.TEKENAAR_VERSIE, SPRITE_VERSIE, spec.sleutel, JSON.stringify(aan), 'H' + H, rijen.join(',')].join('|');
  }

  // De bouw als reeks stappen (één beeld per stap), zodat vooraf hem in stukjes kan doen en spritesNu hem in één keer.
  // Elk beeld is de man zelf (OW.Man.teken) in de houding en fase van de rij, met de voeten op het anker.
  const MAN_H = 0.93;                            // de man (kruin tot vloer) is 0,93 H, zoals het oude personage met haar
  function* bouw(v) {
    const t0 = nu();
    const { spec, H, rijen, aan } = v;
    const M = Man();
    if (!M || !M.teken) throw new Error('persoon-sprites: OW.Man ontbreekt (bundel persoon)');
    const sch = H * MAN_H / 750;                 // pixels per eenheid van de man
    const ms = P.manSpec(spec, { aan });
    const cellen = [];
    for (const r of rijen) {
      const d = rijDef(r);
      d.b.forEach((b, i) => cellen.push({ naam: r + ':' + i, d, b, w: Math.ceil(d.cel.w * H), h: Math.ceil(d.cel.h * H) }));
    }
    let x = 0, y = 0, plank = 0, breed = 0;
    for (const c of cellen) {
      if (x + c.w > 2048 && x > 0) { x = 0; y += plank; plank = 0; }
      c.x = x; c.y = y; x += c.w; plank = Math.max(plank, c.h); breed = Math.max(breed, x);
    }
    const doek = maakDoek(Math.max(1, breed), Math.max(1, y + plank)), g = doek.getContext('2d', { willReadFrequently: true });
    const beelden = {};
    const schaduwen = [];
    const K = M.KADER.heel;
    for (const c of cellen) {
      const ax = Math.round(c.d.cel.ax * c.w), ay = c.h - Math.round(0.04 * H);
      beelden[c.naam] = { x: c.x, y: c.y, w: c.w, h: c.h, ax, ay };
      if (c.d.borst) {
        const stm = c.b.stemming;
        M.teken(g, ms, { beeld: 'buste', x: c.x, y: c.y, breedte: c.w, hoogte: c.h, stemming: stm });
        beelden['borst:' + stm] = beelden[c.naam];
        beelden[c.naam].stemming = stm;
        yield c.naam;
        continue;
      }
      const kant = c.d.kant, b = c.b;
      const houding = b.houding || null, fase = b.houding ? (b.fase || 0) : 0;
      const X = c.x + ax, Y = c.y + ay;
      g.save();
      g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip();
      g.translate(X, Y);
      if (b.draai) { const rad = b.draai * Math.PI / 180; g.translate(0, -Math.sin(rad) * 60 * sch); g.rotate(rad); }
      if (b.op) g.translate(0, -b.op * 2 * sch);
      // het kader van de man zo leggen dat x = 0 en de vloer (y = 750) op het anker vallen
      M.teken(g, ms, { beeld: 'heel', kant, houding, fase, knip: false, schaduw: false,
        x: K[0] * sch, y: (K[1] - 750) * sch, breedte: K[2] * sch, hoogte: K[3] * sch });
      g.restore();
      schaduwen.push([c, X, Y, b]);
      beelden[c.naam].p = punten(M, ms, kant, houding, fase, ax, ay, sch, b);
      yield c.naam;
    }
    dekkend(g, 0, 0, doek.width, doek.height);
    for (const [c, X, Y, b] of schaduwen) grondschaduw(g, c, X, Y, sch, b);
    return { doek, beelden, sleutel: spec.sleutel + '|H' + H + '|' + rijen.join(','), H, ms: nu() - t0 };
  }
  // punten in het beeld (pixels in de cel): hoofd, nek en handen, voor raakzones en wat de hand vasthoudt
  function punten(M, ms, kant, houding, fase, ax, ay, sch, b) {
    if (b.draai) return null;
    const a = M.ankers(M.leeftijdVan(ms), kant, houding, fase);
    const P2 = (p) => (p ? [Math.round(ax + p[0] * sch), Math.round(ay + (p[1] - 750) * sch - (b.op || 0) * 2 * sch)] : null);
    const kruin = a.kruin, mid = [kruin[0], kruin[1] + 50];
    return { hoofd: P2(mid), kruin: P2(kruin), nek: P2(a.nek), handL: P2(a.hand && a.hand.l), handR: P2(a.hand && a.hand.r) };
  }

  function spritesNu(x, opties) {
    const v = voorbereid(x, opties);
    const it = bouw(v);
    let r = it.next();
    while (!r.done) r = it.next();
    stats.nu++; stats.msNu += r.value.ms;          // spritesNu (anderen in een spel, of meteen): telt apart van de opslag
    return r.value;
  }

  /* ================================================================ tussenopslag ==== */
  const telefoon = () => { try { return !!(wortel.matchMedia && wortel.matchMedia('(pointer: coarse)').matches); } catch (e) { return false; } };
  const MAX_BYTES = () => (telefoon() ? 8 : 16) * 1024 * 1024;
  const bladen = new Map();          // sleutel → {bitmap, beelden, H, rijen, spec, aanSl, bytes, ms}
  const bezig = new Map();           // sleutel → {gen, v, belofte, stappen}
  const stats = { gebouwd: 0, uitOpslag: 0, uitSchijf: 0, vooraf: 0, msBouwen: 0, kopie: 0, nu: 0, msNu: 0 };
  let bytes = 0;
  function bewaar(sl, item) {
    if (bladen.has(sl)) vrij(sl);
    item.sl = sl;
    bladen.set(sl, item); bytes += item.bytes;
    while (bytes > MAX_BYTES() && bladen.size > 1) vrij(bladen.keys().next().value);
  }
  function vrij(sl) {
    const v = bladen.get(sl); if (!v) return;
    bladen.delete(sl); bytes -= v.bytes;
    if (v.bitmap && v.bitmap.close) v.bitmap.close(); else if (v.bitmap) { v.bitmap.width = 1; v.bitmap.height = 1; }
  }
  // een blad dat dit verzoek kan bedienen: zelfde persoon en kleding, H ≤ H' ≤ 1,34 H, alle gevraagde rijen
  function zoek(v) {
    const ex = bladen.get(v.sleutel); if (ex) return ex;
    const kern = ['sp', P.TEKENAAR_VERSIE, SPRITE_VERSIE, v.spec.sleutel, JSON.stringify(v.aan)].join('|') + '|';
    for (const [sl, b] of bladen) {
      if (sl.indexOf(kern) !== 0 || b.H < v.H || b.H > v.H * 1.34) continue;
      if (v.rijen.every((r) => b.rijen.includes(r))) return b;
    }
    return null;
  }
  function zoekBezig(v) {
    if (bezig.has(v.sleutel)) return bezig.get(v.sleutel);
    for (const b of bezig.values()) {
      if (b.v.spec.sleutel !== v.spec.sleutel || JSON.stringify(b.v.aan) !== JSON.stringify(v.aan)) continue;
      if (b.v.H >= v.H && b.v.H <= v.H * 1.34 && v.rijen.every((r) => b.v.rijen.includes(r))) return b;
    }
    return null;
  }
  const naarBitmap = (bron) => (typeof createImageBitmap === 'function' ? createImageBitmap(bron) : Promise.resolve(bron));
  // een eigen kopie voor de aanvrager: die mag hem sluiten zonder dat de opslag hem kwijt is
  function kopie(b) {
    stats.kopie++;
    const uit = (bm) => ({ bitmap: bm, beelden: b.beelden, sleutel: b.sleutel, H: b.H, ms: b.ms, bron: b.bron });
    if (typeof createImageBitmap !== 'function' || !(b.bitmap && b.bitmap.close)) return Promise.resolve(uit(b.bitmap));
    return createImageBitmap(b.bitmap).then(uit);
  }
  // een af gebouwd blad in de opslag (bitmap), daarna in rustige tijd als PNG naar de schijf
  function opslaan(v, r, bron) {
    return naarBitmap(r.doek).then((bm) => {
      const item = { bitmap: bm, beelden: r.beelden, H: r.H, rijen: v.rijen.slice(), sleutel: r.sleutel, ms: r.ms, bron,
        bytes: r.doek.width * r.doek.height * 4 };
      bewaar(v.sleutel, item);
      if (bm !== r.doek) {
        const B = P._beeld;
        if (B && P.schijf && bron !== 'schijf') B.inRust(() => P.schijf.schrijf(v.sleutel, r.doek, { beelden: r.beelden, H: r.H, rijen: v.rijen, ms: r.ms })
          .then(() => { r.doek.width = 1; r.doek.height = 1; }));
      }
      return item;
    });
  }
  function maakBezig(v) {
    const b = { v, gen: bouw(v), klaar: null, stappen: 0 };
    b.belofte = new Promise((ok, mis) => { b.ok = ok; b.mis = mis; });
    bezig.set(v.sleutel, b);
    return b;
  }
  // de rest van een lopende bouw in één keer afmaken (het spel wacht erop)
  function afmaken(b) {
    if (b.klaar) return b.belofte;
    try {
      let r = b.gen.next(); b.stappen++;
      while (!r.done) { r = b.gen.next(); b.stappen++; }
      b.klaar = r.value; stats.gebouwd++; stats.msBouwen += r.value.ms;
      opslaan(b.v, r.value, b.bron || 'gebouwd').then((it) => { bezig.delete(b.v.sleutel); b.ok(it); }, (e) => { bezig.delete(b.v.sleutel); b.mis(e); });
    } catch (e) { bezig.delete(b.v.sleutel); b.mis(e); }
    return b.belofte;
  }

  function sprites(x, opties) {
    let v;
    try { v = voorbereid(x, opties); } catch (e) { return Promise.reject(e); }
    const er = zoek(v);
    if (er) { stats.uitOpslag++; bladen.delete(er.sl); bladen.set(er.sl, er); return kopie(er); }
    const lopend = zoekBezig(v);
    if (lopend) return afmaken(lopend).then(kopie);
    const b = maakBezig(v);
    // eerst de schijf (PNG, decoderen buiten de hoofddraad); anders meteen bouwen
    const schijf = P.schijf && typeof indexedDB !== 'undefined' ? P.schijf.lees(v.sleutel) : Promise.resolve(null);
    return schijf.then((s) => {
      if (b.klaar) return b.belofte;
      if (!s || !s.meta) return afmaken(b);
      return naarBitmap(s.blob).then((bm) => {
        if (b.klaar) return b.belofte;
        b.klaar = true; stats.uitSchijf++;
        const item = { bitmap: bm, beelden: s.meta.beelden, H: s.meta.H, rijen: s.meta.rijen, sleutel: v.spec.sleutel + '|H' + s.meta.H + '|' + s.meta.rijen.join(','),
          ms: 0, bron: 'schijf', bytes: (bm.width || 1) * (bm.height || 1) * 4 };
        bewaar(v.sleutel, item); bezig.delete(v.sleutel); b.ok(item);
        return item;
      }, () => afmaken(b));
    }, () => afmaken(b)).then(kopie);
  }

  /* ================================================================ vooraf (klusblad) ==== */
  // De maat zoals het raamwerk hem straks uitrekent (mg-doek: het veld is het venster min de spelbalk, dpr ≤ 1,5).
  function planVan(spel) {
    if (spel && typeof spel === 'object') return spel;
    const def = wortel.MG && typeof wortel.MG.def === 'function' ? wortel.MG.def(spel) : null;
    const tabel = ((wortel.OW || {}).mg || {}).persoonInSpel;
    const rij = tabel && tabel.SPELLEN ? tabel.SPELLEN[spel] : null;
    if (def && def.persoon) return { rijen: def.persoon.rijen, hoogte: def.persoon.hoogte, doek: def.doek };
    if (rij && rij.jij) return { rijen: rij.jij.rijen, hoogte: rij.jij.hoogte, doek: rij.doek ? { breed: rij.doek[0], hoog: rij.doek[1] } : null };
    return null;
  }
  function geschatteH(plan) {
    const d = plan.doek && plan.doek.breed ? plan.doek : { breed: 360, hoog: 640 };
    const vb = wortel.innerWidth || d.breed, vh = Math.max(1, (wortel.innerHeight || d.hoog) - 52);
    const s = Math.max(0.01, Math.min(vb / d.breed, vh / d.hoog));
    const css = Math.max(1, Math.round(d.breed * s)) / d.breed;
    const zuinig = !!(wortel.S && wortel.S.inst && wortel.S.inst.zuinig);
    const dpr = zuinig ? 1 : Math.min(wortel.devicePixelRatio || 1, 1.5);
    return spriteMaat(plan.hoogte * css, 1, dpr);
  }
  function eigenPersoon() {
    const c = wortel.S && wortel.S.profiel ? wortel.S.profiel.char : null;
    return P.spec(c && typeof c === 'object' ? c : {});
  }
  // de kleding uit de kast van de server, net als het raamwerk (mg-kern kledingNu): anders past het blad niet bij het spel
  function eigenKleding() {
    try { const S = wortel.OW && wortel.OW.schil; return S && typeof S.kleding === 'function' ? S.kleding() || undefined : undefined; } catch (e) { return undefined; }
  }
  // In stukjes: één beeld per taak (onder 16 ms), tot het af is; vraagt het spel er eerder om, dan maakt sprites() het af.
  function vooraf(spel, opties) {
    const plan = planVan(spel);
    if (!plan) return Promise.resolve(null);
    const o = opties || {};
    let v;
    try { v = voorbereid(o.spec || eigenPersoon(), { H: o.H || geschatteH(plan), rijen: plan.rijen, aan: o.aan || (o.spec ? undefined : eigenKleding()) }); } catch (e) { return Promise.resolve(null); }
    const er = zoek(v); if (er) return Promise.resolve(er);
    const lopend = zoekBezig(v); if (lopend) return lopend.belofte;
    stats.vooraf++;
    const b = maakBezig(v); b.bron = 'vooraf';
    const naTaak = P._beeld ? P._beeld.naTaak : (f) => setTimeout(f, 0);
    const stap = () => {
      if (b.klaar) return;
      if (wortel.MG && wortel.MG.bezig && !(wortel.MG.huidig && wortel.MG.huidig.fase === 'uitleg')) { setTimeout(stap, 500); return; }
      try {
        const t0 = nu();
        let r;
        do { r = b.gen.next(); b.stappen++; } while (!r.done && nu() - t0 < 6);
        if (r.done) {
          b.klaar = r.value; stats.gebouwd++; stats.msBouwen += r.value.ms;
          opslaan(v, r.value, 'vooraf').then((it) => { bezig.delete(v.sleutel); b.ok(it); }, (e) => { bezig.delete(v.sleutel); b.mis(e); });
        } else naTaak(stap);
      } catch (e) { bezig.delete(v.sleutel); b.mis(e); }
    };
    // eerst kijken of de schijf hem heeft
    const schijf = P.schijf && typeof indexedDB !== 'undefined' ? P.schijf.lees(v.sleutel) : Promise.resolve(null);
    schijf.then((s) => {
      if (b.klaar) return;
      if (!s || !s.meta) return naTaak(stap);
      naarBitmap(s.blob).then((bm) => {
        if (b.klaar) return;
        b.klaar = true; stats.uitSchijf++;
        const item = { bitmap: bm, beelden: s.meta.beelden, H: s.meta.H, rijen: s.meta.rijen, sleutel: v.spec.sleutel + '|H' + s.meta.H + '|' + s.meta.rijen.join(','),
          ms: 0, bron: 'schijf', bytes: (bm.width || 1) * (bm.height || 1) * 4 };
        bewaar(v.sleutel, item); bezig.delete(v.sleutel); b.ok(item);
      }, () => naTaak(stap));
    }, () => naTaak(stap));
    return b.belofte;
  }
  // Tot het klusblad zelf vooraf() aanroept (overleg minigames): een tik op een klusrij start de bouw van dat spel, na de tik.
  if (typeof document !== 'undefined' && document.addEventListener && !wortel.__owSpriteVooraf) {
    wortel.__owSpriteVooraf = true;
    document.addEventListener('pointerdown', (e) => {
      const rijEl = e.target && e.target.closest ? e.target.closest('.klus-lijst [data-k]') : null;
      if (!rijEl) return;
      const id = rijEl.getAttribute('data-k');
      setTimeout(() => {
        try {
          const R = wortel.OW && wortel.OW.regels, k = R && R.misdaden && R.misdaden.klus ? R.misdaden.klus(id) : null;
          if (k && k.spel) vooraf(k.spel);
        } catch (err) { /* geen klus, geen bouw */ }
      }, 0);
    }, { capture: true, passive: true });
  }

  const spriteOpslag = {
    MAX_BYTES, SPRITE_VERSIE,
    stats: () => Object.assign({ bladen: bladen.size, bytes, bezig: bezig.size }, stats),
    leeg() { for (const sl of [...bladen.keys()]) vrij(sl); },
    heeft: (x, opties) => !!zoek(voorbereid(x, opties)),
  };

  Object.assign(P, { sprites, spritesNu, spriteMaat, vooraf, spriteOpslag, SPRITE_RIJEN, SPRITE_RIJNAMEN: RIJNAMEN, spriteRij: rijDef,
    _sprites: { registreerHoudingen, SP_CYCLI, SP_HOUDINGEN, geschatteH, planVan } });
}(typeof globalThis !== 'undefined' ? globalThis : this));
