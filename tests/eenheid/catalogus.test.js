// M3-01 en PC2 (18 dec, garderobe van één man): kledingcatalogus, Persoon.fx en de balanscontrole (ontwerp 06 v2 §6 en §8, FEITEN §8 en §9).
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

/* ---------- onafhankelijk overgeschreven uit FEITEN §8 en §9 en docs/revamp/bouw/garderobe.md (18 dec) ---------- */
const FEIT = {
  stukken: 172, snitten: 59, varianten: 459,
  plekken: ['hoofd', 'gezicht', 'mond', 'oor', 'nek', 'bovenlijf', 'jas', 'overjas', 'handen', 'pols', 'ring', 'riem', 'tas', 'broek', 'schoenen'],
  plekkenKlaar: ['hoofd', 'gezicht', 'mond', 'oor', 'nek', 'bovenlijf', 'jas', 'overjas', 'handen', 'pols', 'ring', 'riem', 'tas', 'broek', 'schoenen'],   // 18 dec avond: alle vijftien (PC4)
  stijlen: ['Grijze muis', 'Atleet', 'Patser', 'Zakenman', 'Tactisch', 'Nachtvlinder', 'Dievenpak', 'Straatvechter', 'Werkvolk', 'Oud geld'],
  plafond: { kans: 4, buit: 12, ink: 12, xp: 10, en: 10, cd: 10, vl: 20, heat: 15 },
  stukkenPlafond: { kans: 2, buit: 12, ink: 12, xp: 10, en: 10, cd: 10, vl: 20, heat: 10 },
  perStuk: { kans: 1, buit: 6, ink: 6, xp: 5, en: 5, cd: 5, vl: 10, heat: 5 },
  netto: { G: 2, O: 2.75, Z: 3.5, E: 4.25, L: 5 },
  band: { G: [0, 2], O: [2, 6], Z: [7, 11], E: [12, 16], L: [16, 19] },
  f: { G: 0.02, O: 0.06, Z: 0.16, E: 0.45 },
  laag: { G: 'straat', O: 'straat', Z: 'midden', E: 'top', L: 'top' },
};
// De drie outfits die PC1 tekent (overleg/personage.md, 18 dec): vaste ids.
const OUTFITS = {
  straat: ['zhoodie', 'bomber', 'spijker', 'sneakers'],
  midden: ['leer', 'col', 'donkerjeans', 'laarzen', 'dunketting'],
  top: ['pakjas', 'pakbroek', 'overhemd', 'overjas', 'veterschoen', 'regent'],
};
const SOORTEN = ['straat', 'kraak', 'geweld', 'fraude', 'smokkel', 'invloed'];
// Grenzen uit ontwerp 06 §8 (tabel Balans): alleskunner niet overal boven 85%; alleen Gewoon ≥ 55%, t/m Ongewoon ≥ 75%.
const GRENS = { alleskunner: 0.85, gewoon: 0.55, ongewoon: 0.75 };
// Bestaande merken die nooit in een naam mogen: de lijst van het spel plus wat 06 §4 en D87 vervingen en grote kledingmerken.
const ECHTE_MERKEN = R.MERKEN.concat(['noorderzon', 'air', 'borsalino', 'presidentshorloge', 'rode zool', 'nachtwacht', 'iced',
  'nike', 'adidas', 'puma', 'gucci', 'louis vuitton', 'rolex', 'lacoste', 'ralph lauren', 'burberry', 'moncler', 'canada goose',
  'stone island', 'carhartt', 'dickies', 'timberland', 'ray-ban', 'oakley', 'casio', 'cartier', 'versace', 'prada', 'chanel',
  'hermès', 'louboutin', 'the north face', 'patagonia', 'fila', 'kappa', 'champion', 'thuisbezorgd', 'deliveroo', 'uber']);
// Wat niet bij één man in een misdaadspel hoort (besluit eigenaar 18 dec), onafhankelijk van de lijst in de catalogus.
const NIET_VOOR_HEM = ['jurk', 'rok', 'mantelpak', 'hak', 'pumps', 'blouse', 'legging', 'topje', 'croptop', 'creolen', 'parels',
  'werkpak', 'overall', 'regenpak', 'hesje', 'kersttrui', 'kanten'];

const heelWoord = (w) => new RegExp('(^|[^a-z0-9à-ÿ])' + w.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&') + '($|[^a-z0-9à-ÿ])', 'i');

// Alles wat ontworpen is (ook nog niet getekend) en wat daarvan klaar is voor winkel en kast.
const LANC = C.ALLE.filter((s) => s.pakket <= P.PAKKET);

test('garderobe: 172 stukken, 59 snitten, 459 varianten, unieke ids en namen, controle leeg', () => {
  assert.equal(LANC.length, FEIT.stukken);
  assert.equal(new Set(C.ALLE.map((s) => s.id)).size, C.ALLE.length, 'unieke ids');
  assert.equal(new Set(C.ALLE.map((s) => s.naam)).size, C.ALLE.length, 'unieke namen');
  assert.equal(new Set(LANC.map((s) => s.snit)).size, FEIT.snitten);
  assert.equal(LANC.reduce((n, s) => n + s.varianten.length, 0), FEIT.varianten);
  assert.deepEqual(C.LANCERING, { stukken: FEIT.stukken, snitten: FEIT.snitten, varianten: FEIT.varianten });
  assert.deepEqual(C.PLEKKEN, FEIT.plekken);
  assert.deepEqual(C.PLEKKEN_KLAAR, FEIT.plekkenKlaar);
  assert.deepEqual(Object.values(C.STIJLEN).map((s) => s.naam).sort(), FEIT.stijlen.slice().sort());
  for (const p of FEIT.plekken) assert.ok(LANC.some((s) => s.plek === p), 'stukken op ' + p);
  for (const p of FEIT.plekkenKlaar) assert.ok(C.STUKKEN.some((s) => s.plek === p), 'klaar op ' + p);
  assert.deepEqual(C.controle(), []);
});

test('alleen wat getekend is en op een plek van de kast staat, ligt in winkel, kast en tekenaar', () => {
  for (const s of C.ALLE) {
    assert.equal(s.klaar, C.GETEKEND.includes(s.id) && FEIT.plekkenKlaar.includes(s.plek), s.id);
    if (!s.klaar) {
      assert.deepEqual(s.winkels, [], s.id + ' ligt nergens');
      assert.equal(C.PER_ID[s.id], undefined, s.id + ' bestaat niet voor het spel');
      assert.equal(C.ALLE_PER_ID[s.id], s);
      assert.deepEqual(P.fx({ [s.plek]: s.id }, 'kraak').telt, [], s.id + ' telt niet');
      assert.deepEqual(P.spec(P.VOORBEELDEN[0], { [s.plek]: s.id }).stukken, [], s.id + ' wordt niet getekend');
    }
  }
  assert.deepEqual(C.STUKKEN, C.ALLE.filter((s) => s.klaar));
  // trilby en homburg: getekend (PC8, 18 dec), plek hoofd staat in PLEKKEN_KLAAR
  for (const id of ['trilby', 'homburg']) assert.equal(C.ALLE_PER_ID[id].klaar, true, id);
  // gilet en overjas: getekend (PC6, 18 dec); de overjas ligt pas in de winkel als de plek overjas in PLEKKEN_KLAAR staat
  assert.equal(C.ALLE_PER_ID.gilet.klaar, true);
  assert.equal(C.ALLE_PER_ID.overjas.klaar, C.PLEKKEN_KLAAR.includes('overjas'));
  // riem: getekend (PC7), maar de plek riem staat nog niet in PLEKKEN_KLAAR; aktetas: getekend en in de winkel (PC7, 18 dec)
  assert.equal(C.ALLE_PER_ID.riem.klaar, C.PLEKKEN_KLAAR.includes('riem'));
  assert.ok(C.STUKKEN.length >= 140, 'de winkel blijft gevuld: ' + C.STUKKEN.length);
});

test('besluit 18 december: één man, drie lagen, geen jurk of werkpak, geen religieus teken, geen bestaand merk', () => {
  for (const id of ['kruisje', 'hoofddoek', 'zomerjurk', 'kokerjurk', 'plooirok', 'kokerrok', 'lakpumps', 'satijn', 'croptop',
    'legging', 'regenpak', 'hesje', 'werkjas', 'dievenoverall', 'kersttrui', 'kanthand', 'creolen', 'parels']) {
    assert.equal(C.ALLE_PER_ID[id], undefined, id + ' is weg');
  }
  for (const s of C.ALLE) {
    assert.equal(s.voor, 'm', s.id);
    assert.equal(s.laag, FEIT.laag[s.zeldzaamheid], s.id);
    for (const t of [s.id, s.naam, s.snit].concat(s.varianten.map((v) => v.naam))) {
      for (const w of NIET_VOOR_HEM.concat(['hoofddoek', 'wikkel', 'kruis', 'kruisje', 'keppel', 'kippa', 'tulband', 'boerka', 'niqab', 'sluier', 'rozenkrans', 'davidster'])) {
        assert.ok(!heelWoord(w).test(t), `${s.id}: "${t}" bevat "${w}"`);
      }
    }
    // geen oranje of signaalkleur als basiskleur: ingetogen bij het donkere thema
    assert.ok(!['oranje', 'geel', 'roze', 'lila', 'mint', 'koraal'].includes(s.varianten[0].c), s.id + ' basiskleur ' + s.varianten[0].c);
  }
  assert.ok(C.religieus('Klein kruisje') && C.religieus('Hoofddoek van jersey') && !C.religieus('Krijtstreep'));
  assert.ok(C.nietVoorHem('Zomerjurk met bloemen') && C.nietVoorHem('Lakpumps') && !C.nietVoorHem('Riem met grote zilveren gesp'));
  assert.ok(C.echtMerk('Rolex Submariner') && !C.echtMerk('Stalen duikhorloge'));
  for (const w of ['hoofddoek', 'tulband', 'keppel']) assert.ok(!P.HOOFDBEDEKKING.includes(w), w);
  // het plaatje (ooit het kruisje) bleef met hetzelfde effect
  assert.deepEqual(C.PER_ID.plaatje.fx, { heat: 4, kans: 1, buit: -2 });
  // elke laag heeft de stukken die de eigenaar noemde
  const in_ = (laag, plek, snit) => C.ALLE.some((s) => s.laag === laag && s.plek === plek && (!snit || s.snit === snit));
  assert.ok(in_('straat', 'bovenlijf', 'hoodie') && in_('straat', 'jas', 'bomber') && in_('straat', 'bovenlijf', 'tracktop'));
  assert.ok(in_('straat', 'broek', 'jeans') && in_('straat', 'broek', 'cargo') && in_('straat', 'schoenen', 'sneaker') && in_('straat', 'hoofd', 'beanie'));
  assert.ok(in_('midden', 'jas', 'leer') && in_('midden', 'bovenlijf', 'col') && in_('midden', 'broek', 'jeans') && in_('midden', 'schoenen', 'kist'));
  assert.ok(in_('top', 'jas', 'colbert') && in_('top', 'overjas') && in_('top', 'bovenlijf', 'overhemd') && in_('top', 'schoenen', 'net') && in_('top', 'hoofd'));
  assert.ok(in_('straat', 'mond', 'grill') && in_('top', 'mond', 'grill') && in_('straat', 'riem') && in_('top', 'riem'));
});

test('de drie outfits van PC1 bestaan met vaste ids in de juiste laag', () => {
  for (const laag of Object.keys(OUTFITS)) {
    for (const id of OUTFITS[laag]) assert.ok(C.ALLE_PER_ID[id], id);
  }
  assert.equal(C.ALLE_PER_ID.leer.laag, 'midden');
  assert.equal(C.ALLE_PER_ID.col.laag, 'midden');
  assert.equal(C.ALLE_PER_ID.pakjas.laag, 'top');
  assert.equal(C.ALLE_PER_ID.overjas.plek, 'overjas');
  assert.equal(C.ALLE_PER_ID.overhemd.varianten[0].id, 'wit');
  assert.equal(C.ALLE_PER_ID.leer.varianten[0].c, 'zwart');
  // de startkleren van een nieuwe speler: eenvoudig, donker, zonder effect
  for (const plek of Object.keys(C.START)) {
    const w = C.START[plek], s = C.PER_ID[w.id];
    assert.ok(s && s.plek === plek && s.klaar, plek);
    assert.ok(s.varianten.some((v) => v.id === w.variant), w.id + '/' + w.variant);
    assert.equal(w.geenEffect, true);
    assert.ok(['zwart', 'marine', 'antraciet'].includes(s.varianten.find((v) => v.id === w.variant).c), w.id + ' is donker');
  }
  assert.deepEqual(P.fx(C.START, 'kraak').telt, []);
});

test('prijzen stijgen met de laag en elk stuk heeft een voordeel en een nadeel; geen stuk is in alles beter', () => {
  const laagste = {}, hoogste = {};
  for (const s of C.ALLE) {
    if (s.prijs === null) continue;
    laagste[s.laag] = Math.min(laagste[s.laag] ?? Infinity, s.prijs);
    hoogste[s.laag] = Math.max(hoogste[s.laag] ?? 0, s.prijs);
  }
  assert.ok(hoogste.straat < laagste.midden, `straat tot ${hoogste.straat}, midden vanaf ${laagste.midden}`);
  assert.ok(hoogste.midden < laagste.top, `midden tot ${hoogste.midden}, top vanaf ${laagste.top}`);
  for (const s of C.ALLE) {
    const ks = Object.keys(s.fx);
    assert.ok(ks.some((k) => s.fx[k] > 0), s.id + ' voordeel');
    assert.equal(ks.filter((k) => s.fx[k] < 0).length, 1, s.id + ' nadeel');
    assert.ok(typeof s.naam === 'string' && s.naam.length > 2 && s.plek && s.laag && Number.isInteger(s.rang), s.id);
  }
  for (const a of C.ALLE) for (const b of C.ALLE) {
    if (a === b || a.plek !== b.plek) continue;
    const ks = new Set(Object.keys(a.fx).concat(Object.keys(b.fx)));
    const beter = [...ks].some((k) => (a.fx[k] || 0) > (b.fx[k] || 0)), slechter = [...ks].some((k) => (a.fx[k] || 0) < (b.fx[k] || 0));
    assert.ok(!beter || slechter, `${a.id} is in alles minstens zo goed als ${b.id}`);
  }
  // de logica van de eigenaar: pak helpt bij praten (inkomen, XP) en schaadt bij rennen; hoodie en handschoenen helpen
  // bij sluipen en inbreken; zwaar goud geeft aanzien maar trekt hitte
  const fx = (id) => C.ALLE_PER_ID[id].fx;
  assert.ok(fx('pakjas').ink > 0 && fx('pakjas').vl < 0);
  assert.ok(fx('zhoodie').kans > 0 && fx('zhoodie').heat > 0);
  assert.ok(fx('lederhand').kans > 0 && C.STIJLEN[C.ALLE_PER_ID.lederhand.stijl].uit === 'onopvallend');
  assert.ok(fx('cuban').buit > 0 && fx('cuban').heat < 0);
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
      if (s.klaar) assert.ok(s.winkels.length >= 1, w + ' in het klikspel te koop');
    }
  }
  // voorbeelden uit 06 §6.5
  const prijs = (z, r) => C.ALLE.find((s) => s.zeldzaamheid === z && s.rang === r).prijs;
  assert.equal(prijs('G', 0), 200 * 100);
  assert.equal(prijs('O', 4), 1700 * 100);
  assert.equal(prijs('Z', 9), 17000 * 100);
  assert.equal(prijs('E', 12), 100000 * 100);
});

test('netto waarde per zeldzaamheid binnen de band (bedekkers uitgezonderd)', () => {
  for (const s of C.ALLE) {
    if (C.BEDEKT[s.snit]) continue;
    const netto = Object.keys(s.fx).reduce((n, k) => n + s.fx[k] * C.GEWICHT[k], 0);
    assert.ok(Math.abs(netto - FEIT.netto[s.zeldzaamheid]) <= 0.6, `${s.id}: netto ${netto}`);
  }
});

test('kleurvarianten komen alleen uit de paletten van het model', () => {
  const palet = new Set(Object.values(P.STOF).map((x) => x.c).concat(Object.values(P.METAAL)));
  for (const s of C.ALLE) {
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
  for (const plek of C.PLEKKEN_KLAAR) aan[plek] = { id: C.STUKKEN.find((s) => s.plek === plek).id };
  for (const s of C.STUKKEN) {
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
  const namen = C.ALLE.map((s) => s.naam).concat(C.MERKEN, C.ALLE.map((s) => s.merk));
  for (const n of namen) for (const m of ECHTE_MERKEN) assert.ok(!heelWoord(m).test(n), `"${n}" bevat "${m}"`);
  assert.ok(C.MERKEN.includes('Nachtuil') && !C.MERKEN.includes('Nachtwacht'), 'D87');
  // spelersteksten van de catalogus door de tekstregels van het spel
  const teksten = C.ALLE.map((s) => s.naam).concat(C.ALLE.map((s) => s.verdienen).filter(Boolean),
    Object.values(C.STIJLEN).map((s) => s.reden));
  for (const t of teksten) assert.deepEqual(R.controleer(t).filter((x) => x.soort === 'fout'), [], t);
});

test('winkels: elk stuk met effect is voor iedereen te krijgen in het klikspel', () => {
  for (const s of C.STUKKEN) {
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
  // dievenset: skimasker bedekt het mondkapje, vijf dievenstukken, uitstraling onopvallend past bij kraak
  const aan = { hoofd: 'skimask', gezicht: 'mondkap', bovenlijf: 'zhoodie', handen: 'lederhand', ring: 'matring', schoenen: 'zstealth' };
  const r = P.fx(aan, 'kraak');
  assert.deepEqual(r.bedekt.sort(), ['mondkap']);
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
  assert.deepEqual(P.fx(['skimask', 'mondkap', 'zhoodie', 'lederhand', 'matring', 'zstealth'], 'kraak'), r);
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
  const aan = { hoofd: 'pet', bovenlijf: { id: 'tee', kleur: 'bordeaux' }, broek: 'spijker', tas: 'rugzak' };
  const a = P.spec(p, aan);
  assert.deepEqual(a.stukken.map((s) => s.plek), ['hoofd', 'bovenlijf', 'tas', 'broek']);
  assert.equal(a.stukken[1].variant, 'bordeaux');
  assert.equal(a.stukken[1].c.c, P.STOF.bordeaux.c);
  assert.equal(a.stukken[2].tasPlek, 'rug');
  assert.equal(a.sleutel, P.spec(p, JSON.parse(JSON.stringify(aan))).sleutel);
  assert.notEqual(a.sleutel, P.spec(p, Object.assign({}, aan, { bovenlijf: { id: 'tee', kleur: 'zwart' } })).sleutel);
  // uiterlijk los van effect: andere pet tonen, tas verbergen; broek kan niet verborgen worden
  const b = P.spec(p, aan, { toon: { hoofd: 'muts', tas: false, broek: false } });
  assert.deepEqual(b.stukken.map((s) => s.id), ['muts', 'tee', 'spijker']);
  assert.deepEqual(P.fx(aan, 'kraak'), P.fx(aan, 'kraak'), 'toon verandert fx niet');
  // bedekt: onder het skimasker
  const c = P.spec(p, Object.assign({}, aan, { hoofd: 'skimask', gezicht: 'mondkap' }));
  assert.equal(c.stukken.find((s) => s.plek === 'gezicht').bedekt, true);
  // bajes: geen eigen kleding
  assert.deepEqual(P.spec(p, aan, { situatie: 'bajes' }).stukken, []);
  // elk stuk in elke variant geeft een tekenregel
  for (const s of C.STUKKEN) assert.equal(P.spec(p, { [s.plek]: s.id }).stukken.length, 1, s.id);
});
