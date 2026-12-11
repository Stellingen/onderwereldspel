// M3-01: kledingcatalogus, Persoon.fx en de balanscontrole (ontwerp 06 v2 §6 en §8, FEITEN §8 en §9).
// Draaien: node --test tests/eenheid/catalogus.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const WORTEL = path.join(__dirname, '..', '..');
const P = require(path.join(WORTEL, 'gedeeld', 'persoon', 'persoon.js'));
const C = require(path.join(WORTEL, 'gedeeld', 'persoon', 'catalogus.js'));
const R = require(path.join(WORTEL, 'gedeeld', 'teksten', 'regels.js'));
const eenheden = require(path.join(WORTEL, 'gedeeld', 'regels', 'eenheden.js'));

/* ---------- onafhankelijk overgeschreven uit FEITEN §8 en §9 ---------- */
const FEIT = {
  stukken: 183, snitten: 85, varianten: 654,
  plekken: ['hoofd', 'gezicht', 'oor', 'nek', 'bovenlijf', 'jas', 'handen', 'pols', 'ring', 'tas', 'broek', 'schoenen'],
  stijlen: ['Grijze muis', 'Atleet', 'Patser', 'Zakenman', 'Tactisch', 'Nachtvlinder', 'Dievenpak', 'Straatvechter', 'Werkvolk', 'Oud geld'],
  plafond: { kans: 4, buit: 12, ink: 12, xp: 10, en: 10, cd: 10, vl: 20, heat: 15 },
  stukkenPlafond: { kans: 2, buit: 12, ink: 12, xp: 10, en: 10, cd: 10, vl: 20, heat: 10 },
  perStuk: { kans: 1, buit: 6, ink: 6, xp: 5, en: 5, cd: 5, vl: 10, heat: 5 },
  netto: { G: 2, O: 2.75, Z: 3.5, E: 4.25, L: 5 },
  band: { G: [0, 2], O: [2, 6], Z: [7, 11], E: [12, 16], L: [16, 19] },
  f: { G: 0.02, O: 0.06, Z: 0.16, E: 0.45 },
};
const SOORTEN = ['straat', 'kraak', 'geweld', 'fraude', 'smokkel', 'invloed'];
// Grenzen uit ontwerp 06 §8 (tabel Balans): alleskunner niet overal boven 85%; alleen Gewoon ≥ 55%, t/m Ongewoon ≥ 75%.
const GRENS = { alleskunner: 0.85, gewoon: 0.55, ongewoon: 0.75 };
// Bestaande merken die nooit in een naam mogen: de lijst van het spel plus wat 06 §4 en D87 vervingen en grote kledingmerken.
const ECHTE_MERKEN = R.MERKEN.concat(['noorderzon', 'air', 'borsalino', 'presidentshorloge', 'rode zool', 'nachtwacht', 'iced',
  'nike', 'adidas', 'puma', 'gucci', 'louis vuitton', 'rolex', 'lacoste', 'ralph lauren', 'burberry', 'moncler', 'canada goose',
  'stone island', 'carhartt', 'dickies', 'timberland', 'ray-ban', 'oakley', 'casio', 'cartier', 'versace', 'prada', 'chanel',
  'hermès', 'louboutin', 'the north face', 'patagonia', 'fila', 'kappa', 'champion', 'thuisbezorgd', 'deliveroo', 'uber']);

const heelWoord = (w) => new RegExp('(^|[^a-z0-9à-ÿ])' + w.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&') + '($|[^a-z0-9à-ÿ])', 'i');

// De lancering is pakket 1; wat al klaarstaat voor pakket 2 (kanthand) telt niet en ligt in geen winkel.
const LANC = C.STUKKEN.filter((s) => s.pakket <= P.PAKKET);

test('catalogus: 183 stukken, 85 snitten, 654 varianten bij de lancering, unieke ids en namen, controle leeg', () => {
  assert.equal(LANC.length, FEIT.stukken);
  assert.equal(new Set(C.STUKKEN.map((s) => s.id)).size, C.STUKKEN.length, 'unieke ids');
  assert.equal(new Set(C.STUKKEN.map((s) => s.naam)).size, C.STUKKEN.length, 'unieke namen');
  assert.equal(new Set(LANC.map((s) => s.snit)).size, FEIT.snitten);
  assert.equal(LANC.reduce((n, s) => n + s.varianten.length, 0), FEIT.varianten);
  assert.deepEqual(C.LANCERING, { stukken: FEIT.stukken, snitten: FEIT.snitten, varianten: FEIT.varianten });
  assert.deepEqual(C.PLEKKEN, FEIT.plekken);
  assert.deepEqual(Object.values(C.STIJLEN).map((s) => s.naam).sort(), FEIT.stijlen.slice().sort());
  for (const p of FEIT.plekken) assert.ok(LANC.some((s) => s.plek === p), 'stukken op ' + p);
  assert.deepEqual(C.controle(), []);
});

test('stijlbesluit 11 december: geen religieuze kleding of symbolen; kruisje is een plaatje, kanthand is pakket 2', () => {
  assert.equal(C.PER_ID.kruisje, undefined);
  assert.equal(C.PER_ID.hoofddoek, undefined);
  assert.ok(!C.STUKKEN.some((s) => s.snit === 'hoofddoek'), 'de hoofddoek-snit is weg');
  const pl = C.PER_ID.plaatje;
  assert.ok(pl && pl.plek === 'nek' && pl.snit === 'ketting' && pl.pakket === 1 && /plaatje/i.test(pl.naam));
  assert.deepEqual(pl.fx, { heat: 4, kans: 1, buit: -2 }, 'zelfde effect als het oude stuk');
  const kant = C.PER_ID.kanthand;
  assert.equal(kant.pakket, 2);
  assert.deepEqual(kant.winkels, [], 'een stuk uit pakket 2 ligt nergens');
  assert.deepEqual(C.fx({ handen: 'kanthand' }, 'kraak').telt, [], 'en telt niet mee');
  // het doorzichtige regenpak is een variant van pakket 2: niet te kiezen, niet te tekenen, wel bewaard voor later
  const rp = C.PER_ID.regenpak;
  assert.ok(!rp.varianten.some((v) => v.id === 'doorzichtig'));
  assert.deepEqual(rp.later.map((v) => [v.id, v.pakket]), [['doorzichtig', 2]]);
  const sp = P.spec(P.VOORBEELDEN[0], { jas: { id: 'regenpak', variant: 'doorzichtig' } }).stukken.find((x) => x.plek === 'jas');
  assert.equal(sp.variant, rp.varianten[0].id, 'een variant uit pakket 2 valt terug op de basiskleur');
  // de wikkel is geen hoofdbedekking meer (besluit 11 december)
  assert.ok(!P.HOOFDBEDEKKING.includes('wikkel'));
  // onafhankelijk: geen woord uit de lijst in id, naam, snit of kleurvariant (heel woord)
  const woorden = ['hoofddoek', 'wikkel', 'kruis', 'kruisje', 'keppel', 'kippa', 'tulband', 'boerka', 'niqab', 'sluier', 'rozenkrans', 'davidster'];
  for (const s of C.STUKKEN) {
    for (const t of [s.id, s.naam, s.snit].concat(s.varianten.map((v) => v.naam))) {
      for (const w of woorden) assert.ok(!heelWoord(w).test(t), `${s.id}: "${t}" bevat "${w}"`);
    }
  }
  assert.ok(C.religieus('Klein kruisje') && C.religieus('Hoofddoek van jersey') && !C.religieus('Krijtstreep'));
  // het personagemodel kent ook geen religieuze hoofdbedekking
  for (const w of ['hoofddoek', 'tulband', 'keppel']) assert.ok(!P.HOOFDBEDEKKING.includes(w), w);
});

test('elk stuk: plek, stijl, zeldzaamheid in zijn rangband, snit, variant, prijs of route, en precies één nadeel', () => {
  for (const s of LANC) {
    const w = s.id;
    assert.ok(FEIT.plekken.includes(s.plek), w);
    assert.ok(C.STIJLEN[s.stijl], w);
    assert.ok(FEIT.netto[s.zeldzaamheid] !== undefined, w);
    const [lo, hi] = FEIT.band[s.zeldzaamheid];
    assert.ok(Number.isInteger(s.rang) && s.rang >= lo && s.rang <= hi, `${w}: rang ${s.rang}`);
    assert.ok(typeof s.snit === 'string' && s.snit.length > 0, w);
    assert.ok(s.varianten.length >= 1, w);
    assert.ok(C.MERKEN.includes(s.merk), w);
    // effecten: één tot drie voordelen, precies één nadeel, per stuk hooguit half plafond
    const ks = Object.keys(s.fx);
    assert.ok(ks.length >= 2, w + ' heeft een effect en dus een nadeel');
    assert.equal(ks.filter((k) => s.fx[k] < 0).length, 1, w + ' precies één nadeel');
    for (const k of ks) {
      assert.ok(FEIT.plafond[k] !== undefined, w + ' effect ' + k);
      if (s.fx[k] > 0) assert.ok(s.fx[k] <= FEIT.perStuk[k], `${w}: ${k} ${s.fx[k]} boven half plafond`);
    }
    // prijs: f × I(rang van het stuk), onafhankelijk nagerekend; Legendarisch alleen verdienen
    if (s.zeldzaamheid === 'L') {
      assert.equal(s.prijs, null, w);
      assert.ok(typeof s.verdienen === 'string' && s.verdienen.length > 5, w + ' route in het klikspel');
    } else {
      const euro = FEIT.f[s.zeldzaamheid] * 10000 * Math.pow(1.3, s.rang);
      const m = euro < 1000 ? 10 : Math.pow(10, Math.floor(Math.log10(euro)) - 1);
      assert.equal(s.prijs, Math.round(euro / m) * m * 100, w + ' prijs in cent');
      assert.equal(s.prijs, C.prijsRond(FEIT.f[s.zeldzaamheid] * eenheden.I(s.rang)), w + ' prijs uit gedeeld/regels');
      assert.ok(s.variantPrijs >= 5000, w);
      assert.ok(s.winkels.length >= 1, w + ' in het klikspel te koop');
    }
  }
  // voorbeelden uit 06 §6.5
  const prijs = (z, r) => C.STUKKEN.find((s) => s.zeldzaamheid === z && s.rang === r).prijs;
  assert.equal(prijs('G', 0), 200 * 100);
  assert.equal(prijs('O', 4), 1700 * 100);
  assert.equal(prijs('Z', 9), 17000 * 100);
  assert.equal(prijs('E', 12), 100000 * 100);
});

test('netto waarde per zeldzaamheid binnen de band (bedekkers uitgezonderd)', () => {
  for (const s of C.STUKKEN) {
    if (C.BEDEKT[s.snit]) continue;
    const netto = Object.keys(s.fx).reduce((n, k) => n + s.fx[k] * C.GEWICHT[k], 0);
    assert.ok(Math.abs(netto - FEIT.netto[s.zeldzaamheid]) <= 0.6, `${s.id}: netto ${netto}`);
  }
});

test('kleurvarianten komen alleen uit de paletten van het model', () => {
  const palet = new Set(Object.values(P.STOF).map((x) => x.c).concat(Object.values(P.METAAL)));
  for (const s of C.STUKKEN) {
    assert.equal(new Set(s.varianten.map((v) => v.id)).size, s.varianten.length, s.id);
    for (const v of s.varianten) {
      for (const k of ['c', 'c2', 'c3']) {
        if (v[k] === undefined) continue;
        assert.ok(P.STOF[v[k]] || P.METAAL[v[k]], `${s.id}/${v.id}: ${v[k]} is geen palet-id`);
        assert.ok(!/^#/.test(v[k]), 'nooit een hexwaarde in de catalogus');
      }
    }
  }
  // en in de tekenregels van spec: alleen paletkleuren
  const pk = P.paletKleuren();
  const aan = {};
  for (const plek of C.PLEKKEN) aan[plek] = { id: C.STUKKEN.find((s) => s.plek === plek).id };
  for (const s of LANC) {
    for (const v of s.varianten) {
      const sp = P.spec(P.VOORBEELDEN[0], Object.assign({}, aan, { [s.plek]: { id: s.id, variant: v.id } }));
      const r = sp.stukken.find((x) => x.plek === s.plek);
      assert.equal(r.id, s.id);
      assert.equal(r.variant, v.id);
      for (const k of ['c', 'c2', 'c3']) if (r[k]) assert.ok(pk.has(r[k].c), `${s.id}/${v.id} ${k}`);
    }
  }
});

test('geen merknaam of stuknaam bevat een bestaand merk', () => {
  const namen = C.STUKKEN.map((s) => s.naam).concat(C.MERKEN, C.STUKKEN.map((s) => s.merk));
  for (const n of namen) for (const m of ECHTE_MERKEN) assert.ok(!heelWoord(m).test(n), `"${n}" bevat "${m}"`);
  assert.ok(C.MERKEN.includes('Nachtuil') && !C.MERKEN.includes('Nachtwacht'), 'D87');
  // spelersteksten van de catalogus door de tekstregels van het spel
  const teksten = C.STUKKEN.map((s) => s.naam).concat(C.STUKKEN.map((s) => s.verdienen).filter(Boolean),
    Object.values(C.STIJLEN).map((s) => s.reden));
  for (const t of teksten) assert.deepEqual(R.controleer(t).filter((x) => x.soort === 'fout'), [], t);
});

test('winkels: elk stuk met effect is voor iedereen te krijgen in het klikspel', () => {
  for (const s of LANC) {
    if (s.zeldzaamheid === 'L') continue;
    for (const w of s.winkels) assert.ok(C.WINKELS[w], w);
    if (s.zeldzaamheid === 'E') assert.ok(s.winkels.includes('lindenstraat'), s.id);
    if (s.zeldzaamheid === 'Z') assert.ok(s.winkels.includes('schapenstraat'), s.id);
    if (s.zeldzaamheid === 'G') assert.ok(s.winkels.includes('lange-markt'), s.id);
  }
});

test('catalogus.json is gelijk aan wat catalogus.js maakt', () => {
  const j = JSON.parse(fs.readFileSync(path.join(WORTEL, 'gedeeld', 'persoon', 'catalogus.json'), 'utf8'));
  assert.deepEqual(j, C.alsJson());
});

/* ---------- Persoon.fx ---------- */
const stuk = (id) => C.PER_ID[id];
test('fx: telling volgens 06 §6.2 (zacht boven de helft, nadelen vol, uitstraling, bedekt telt niet)', () => {
  assert.equal(P.fx, C.fx, 'Persoon.fx staat op het model');
  assert.equal(P.stukken, C.stukken);
  const leeg = P.fx({}, 'kraak');
  for (const k of C.EFFECTEN) assert.equal(leeg.eff[k], 0);
  assert.equal(leeg.uit, null);
  // één stuk: precies zijn effecten
  const t = P.fx({ bovenlijf: 'tee' }, 'kraak');
  for (const k of C.EFFECTEN) assert.equal(t.eff[k], stuk('tee').fx[k] || 0, k);
  // dievenset: overall telt als 3, skimasker bedekt het mondkapje, uitstraling onopvallend past bij kraak
  const aan = { jas: 'dievenoverall', hoofd: 'skimask', gezicht: 'mondkap', bovenlijf: 'tee', schoenen: 'zstealth' };
  const r = P.fx(aan, 'kraak');
  assert.deepEqual(r.bedekt.sort(), ['mondkap', 'tee']);
  assert.equal(r.sets.dief, 5);
  assert.equal(r.uit, 'onopvallend');
  assert.equal(r.past, 1);
  assert.equal(P.fx(aan, 'geweld').past, -1);
  assert.equal(P.fx(aan, 'smokkel').past, 0);
  assert.equal(P.fx(aan, 'geweld').eff.kans, r.eff.kans - 4, 'past ±2 kans');
  // nadeel telt vol: een stuk met alleen +x erbij en -y verliest y volledig
  // nadelen tellen vol, voordelen boven de helft van het stukkenplafond half (twee Grijze muis-stukken, nog geen set)
  const twee = P.fx({ bovenlijf: 'tee', hoofd: 'muts' }, null), a = stuk('tee').fx, b = stuk('muts').fx;
  assert.equal(twee.eff.buit, a.buit + b.buit);
  const h = a.heat + b.heat, p = FEIT.stukkenPlafond.heat;
  assert.equal(twee.eff.heat, h <= p / 2 ? h : p / 2 + (h - p / 2) / 2);
  assert.ok(h > p / 2, 'het voorbeeld komt boven de helft');
  assert.equal(twee.zone.heat, 'half');
  // geenEffect (startkleren) en een stuk op de verkeerde plek tellen niet
  assert.deepEqual(P.fx({ bovenlijf: { id: 'tee', geenEffect: true } }, 'kraak').eff, leeg.eff);
  assert.deepEqual(P.fx({ hoofd: 'tee' }, 'kraak').eff, leeg.eff);
  assert.deepEqual(P.fx({ hoofd: 'bestaat-niet' }, 'kraak').eff, leeg.eff);
  // lijstvorm geeft hetzelfde als plekvorm
  assert.deepEqual(P.fx(['dievenoverall', 'skimask', 'mondkap', 'tee', 'zstealth'], 'kraak'), r);
});

// willekeurige outfits uit een vaste stroom
const PER_PLEK = C.PLEKKEN.map((p) => [null].concat(C.STUKKEN.filter((s) => s.plek === p)));
const naarAan = (rij) => { const a = {}; rij.forEach((s, i) => { if (s) a[C.PLEKKEN[i]] = s.id; }); return a; };
function willekeurig(r) { return PER_PLEK.map((opties) => opties[Math.floor(r() * opties.length)]); }

test('lid en gratis speler met dezelfde stukken krijgen precies dezelfde fx', () => {
  assert.equal(C.fx.length, 2, 'fx kent alleen aan en soort');
  assert.ok(!/tier|lid\b|vip|hr\b/i.test(C.fx.toString()), 'fx leest geen lidmaatschap');
  assert.deepEqual([C.outfitPlaatsen('gratis'), C.outfitPlaatsen('vip'), C.outfitPlaatsen('hr')], [2, 4, 6]);
  const r = P.stroom('lid-gelijk');
  for (let i = 0; i < 300; i++) {
    const aan = naarAan(willekeurig(r)), soort = SOORTEN[i % 6];
    const gratis = P.fx(aan, soort, { tier: 'gratis' });
    assert.deepEqual(P.fx(aan, soort, { tier: 'vip' }), gratis);
    assert.deepEqual(P.fx(aan, soort, { tier: 'hr' }), gratis);
    assert.deepEqual(P.fx(JSON.parse(JSON.stringify(aan)), soort), gratis);
  }
});

/* ---------- zoeken ---------- */
// Bergbeklimmen over de 12 plekken: per plek het beste stuk (of leeg) tot niets meer verbetert.
function klim(start, f) {
  let cur = start.slice(), v = f(cur), beter = true;
  while (beter) {
    beter = false;
    for (let i = 0; i < cur.length; i++) {
      for (const o of PER_PLEK[i]) {
        if (o === cur[i]) continue;
        const t = cur.slice(); t[i] = o;
        const w = f(t);
        if (w > v + 1e-9) { v = w; cur = t; beter = true; }
      }
    }
  }
  return { v, cur };
}
function beste(f, starts, r, extra, filter) {
  let b = null;
  const kies = (opties) => { const ok = opties.filter((s) => !s || !filter || filter(s)); return ok[Math.floor(r() * ok.length)]; };
  const begin = (extra || []).concat(Array.from({ length: starts }, () => PER_PLEK.map(kies)));
  for (const st of begin) { const x = klim(st, f); if (!b || x.v > b.v) b = x; }
  return b;
}
const DOEL_GEWICHT = Object.assign({}, C.GEWICHT, { ink: 0.15 });     // tijdens een klus telt inkomen uit zaken weinig (proef)
const score = (rij, soort, filter) => {
  if (filter && rij.some((s) => s && !filter(s))) return -1e9;
  return C.speelwaarde(C.fx(naarAan(rij), soort), DOEL_GEWICHT);
};

test('geen effect komt ooit boven zijn plafond: gerichte zoektocht per effect en per klussoort', () => {
  const r = P.stroom('plafond');
  const gevonden = {};
  for (const soort of SOORTEN.concat([null])) {
    for (const k of C.EFFECTEN) {
      for (const teken of [1, -1]) {
        // gericht: begin met per plek het stuk met het meeste (of het minste) van dit effect, plus een stijlset die het geeft
        const gericht = PER_PLEK.map((opties) => opties.reduce((b, s) => (s && (s.fx[k] || 0) * teken > ((b && b.fx[k]) || 0) * teken ? s : b), null));
        const f = (rij) => { const x = C.fx(naarAan(rij), soort); return teken * x.eff[k] + 0.001 * teken * (x.plus[k] - x.min[k]); };
        const b = beste(f, 6, r, [gericht]);
        const eff = C.fx(naarAan(b.cur), soort).eff[k];
        assert.ok(eff <= FEIT.plafond[k] + 1e-9 && eff >= -FEIT.plafond[k] - 1e-9, `${k} ${soort}: ${eff}`);
        const sleutel = k + (teken > 0 ? '+' : '-');
        gevonden[sleutel] = teken > 0 ? Math.max(gevonden[sleutel] ?? -1e9, eff) : Math.min(gevonden[sleutel] ?? 1e9, eff);
      }
    }
  }
  // De zoektocht is echt: de meeste plafonds worden gehaald, dus de begrenzing wordt geraakt en houdt.
  for (const k of C.EFFECTEN) assert.ok(gevonden[k + '+'] > FEIT.plafond[k] / 2, `${k}: zoektocht vond maar ${gevonden[k + '+']}`);
  // en zonder uitstraling blijven kans en hitte binnen het stukkenplafond
  const r2 = P.stroom('plafond-2');
  for (let i = 0; i < 2000; i++) {
    const x = C.fx(naarAan(willekeurig(r2)), null);
    for (const k of C.EFFECTEN) assert.ok(Math.abs(x.eff[k]) <= FEIT.stukkenPlafond[k] + 1e-9, k);
  }
  console.log('# hoogste en laagste per effect over alle klussoorten:',
    C.EFFECTEN.map((k) => `${k} ${gevonden[k + '-']}..${gevonden[k + '+']}`).join(', '));
});

test('balans: alleskunner tegen de beste specialist, en alleen gewone stukken', () => {
  const r = P.stroom('balans');
  const best = {};
  for (const s of SOORTEN) best[s] = beste((rij) => score(rij, s), 30, r);
  // alleskunner: het hoogste minimum over de zes soorten, gemeten tegen de beste specialist; specialisten als extra start
  const verhouding = (rij) => Math.min(...SOORTEN.map((s) => score(rij, s) / best[s].v));
  const alles = beste(verhouding, 30, r, SOORTEN.map((s) => best[s].cur));
  const per = {};
  for (const s of SOORTEN) per[s] = score(alles.cur, s) / best[s].v;
  console.log('# beste per soort:', SOORTEN.map((s) => `${s} ${best[s].v.toFixed(1)} (${C.fx(naarAan(best[s].cur), s).uit || 'geen'})`).join(', '));
  console.log('# alleskunner:', SOORTEN.map((s) => `${s} ${Math.round(per[s] * 100)}%`).join(', '));
  assert.ok(Math.min(...Object.values(per)) <= GRENS.alleskunner, 'alleskunner mag niet overal boven 85% komen');
  // per soort wint een andere uitstraling dan bij de buren: geen enkele uitstraling past bij alles
  const uits = SOORTEN.map((s) => C.fx(naarAan(best[s].cur), s).uit);
  assert.ok(new Set(uits).size >= 3, 'beste outfits hebben verschillende uitstralingen: ' + uits.join(','));
  // alleen Gewoon, en t/m Ongewoon (gemiddeld over de soorten, in % van het beste)
  const deel = (toegestaan) => {
    const filter = (s) => toegestaan.includes(s.zeldzaamheid);
    return SOORTEN.reduce((n, s) => n + beste((rij) => score(rij, s, filter), 12, r, null, filter).v / best[s].v, 0) / SOORTEN.length;
  };
  const g = deel(['G']), o = deel(['G', 'O']);
  console.log(`# alleen Gewoon ${Math.round(g * 100)}%, t/m Ongewoon ${Math.round(o * 100)}%`);
  assert.ok(g >= GRENS.gewoon, `alleen Gewoon haalt ${g}`);
  assert.ok(o >= GRENS.ongewoon, `t/m Ongewoon haalt ${o}`);
});

/* ---------- tekenregels ---------- */
test('stukken voor spec: toon, verbergen, bedekt, situatie, deterministisch', () => {
  const p = P.VOORBEELDEN[2];
  const aan = { hoofd: 'pet', bovenlijf: { id: 'tee', kleur: 'rood' }, broek: 'spijker', tas: 'rugzak' };
  const a = P.spec(p, aan);
  assert.deepEqual(a.stukken.map((s) => s.plek), ['hoofd', 'bovenlijf', 'tas', 'broek']);
  assert.equal(a.stukken[1].variant, 'rood');
  assert.equal(a.stukken[1].c.c, P.STOF.rood.c);
  assert.equal(a.stukken[2].tasPlek, 'rug');
  assert.equal(a.sleutel, P.spec(p, JSON.parse(JSON.stringify(aan))).sleutel);
  assert.notEqual(a.sleutel, P.spec(p, Object.assign({}, aan, { bovenlijf: { id: 'tee', kleur: 'zwart' } })).sleutel);
  // uiterlijk los van effect: andere pet tonen, tas verbergen; broek kan niet verborgen worden
  const b = P.spec(p, aan, { toon: { hoofd: 'muts', tas: false, broek: false } });
  assert.deepEqual(b.stukken.map((s) => s.id), ['muts', 'tee', 'spijker']);
  assert.deepEqual(P.fx(aan, 'kraak'), P.fx(aan, 'kraak'), 'toon verandert fx niet');
  // bedekt: onder het regenpak
  const c = P.spec(p, Object.assign({}, aan, { jas: 'regenpak' }));
  assert.equal(c.stukken.find((s) => s.plek === 'bovenlijf').bedekt, true);
  // bajes: geen eigen kleding
  assert.deepEqual(P.spec(p, aan, { situatie: 'bajes' }).stukken, []);
  // elk stuk in elke variant geeft een tekenregel
  for (const s of LANC) assert.equal(P.spec(p, { [s.plek]: s.id }).stukken.length, 1, s.id);
});
