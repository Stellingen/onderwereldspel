'use strict';
/*
 * tests/eenheid/regels.test.js (pakket M1-03)
 * Regels als data: eenheden, rangen, LID, TIMERS, de 60 klussen en de kansformule (ontwerp 01 §3, §5, §6; FEITEN §1 tot §5).
 * Draaien: node --test tests/eenheid/regels.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const MAP = path.join(__dirname, '..', '..', 'gedeeld', 'regels');
const TAB = path.join(__dirname, 'tabellen');
const E = require(path.join(MAP, 'eenheden.js'));
const R = require(path.join(MAP, 'rangen.js'));
const M = require(path.join(MAP, 'misdaden.js'));
const K = require(path.join(MAP, 'kans.js'));
const LID = require(path.join(MAP, 'lid.js'));
const T = require(path.join(MAP, 'tijden.js'));
const lees = (n) => JSON.parse(fs.readFileSync(path.join(TAB, n), 'utf8'));

const TIERS = ['gratis', 'vip', 'hr'];
const SCORES = Array.from({ length: 21 }, (_, i) => i / 20);

// ---------------------------------------------------------------------------------------------------------------------
// De 60 klussen

test('alle 60 klussen kloppen exact met de vastgelegde tabel uit 01 §6.3', () => {
  const tabel = lees('klussen.json').rijen;
  assert.equal(tabel.length, 60);
  assert.equal(M.KLUSSEN.length, 60);
  const velden = ['rang', 'id', 'naam', 'soort', 'spel', 'en', 'kans', 'lo', 'hi', 'xp', 'wacht', 'hitte', 'cel',
    'inleg', 'steekpenning', 'boete', 'aangifte', 'gezondheid', 'fiod', 'pak'];
  tabel.forEach((verwacht, i) => {
    const k = M.KLUSSEN[i];
    for (const v of velden) assert.deepEqual(k[v], verwacht[v], `${verwacht.id}.${v}`);
  });
});

test('klussen: unieke ids, 3 per rang, aantallen per soort, basiskans per soort', () => {
  const ids = new Set(M.KLUSSEN.map((k) => k.id));
  assert.equal(ids.size, 60);
  for (let r = 0; r < 20; r++) assert.equal(M.vanRang(r).length, 3, `rang ${r}`);
  const tel = {};
  M.KLUSSEN.forEach((k) => { tel[k.soort] = (tel[k.soort] || 0) + 1; });
  assert.deepEqual(tel, { straat: 7, kraak: 12, geweld: 12, fraude: 11, smokkel: 9, invloed: 9 });
  const bereik = { straat: [72, 80], kraak: [58, 66], geweld: [52, 60], fraude: [68, 70], smokkel: [58, 66], invloed: [65, 67] };
  for (const k of M.KLUSSEN) {
    assert.ok(k.kans >= bereik[k.soort][0] && k.kans <= bereik[k.soort][1], k.id);
    assert.ok(Math.abs(k.hitte[1] - 3 * k.hitte[0]) < 0.011, `${k.id}: hitte mislukt = 3 x gelukt`);
    // eenvoudronde: een klus kost 3 tot 8 energie en staat 15 s op wacht (alleen die klus)
    assert.ok(k.en >= 3 && k.en <= 8, k.id);
    assert.equal(k.wacht, 15, k.id);
    assert.ok(k.cel <= 60, k.id);
    if (M.SOORTEN[k.soort].cel) assert.ok(k.cel >= 1, `${k.id}: elke klus met een celstraf, ook op rang 0`);
    // hitte, pakkans, schade en FIOD per klus schalen met de energie (per energiepunt zoals in 01 §6.3)
    const d = M.deel(k.rang, k.soort, k.en);
    assert.ok(d > 0.25 && d <= 1, `${k.id}: deel ${d}`);
    assert.ok(Math.abs(k.pak - M.SOORTEN[k.soort].pak * d) < 0.006, k.id);
    if (k.soort === 'straat') assert.ok(k.rang <= 4, k.id);
    if (k.soort === 'invloed') assert.ok(k.rang >= 8, k.id);
    assert.strictEqual(M.klus(k.id), k);
  }
  assert.equal(M.klus('bestaat-niet'), null);
});

test('alle bedragen zijn hele centen', () => {
  for (const k of M.KLUSSEN) {
    for (const v of ['lo', 'hi', 'gem', 'inleg', 'steekpenning', 'boete']) assert.ok(E.isCent(k[v]), `${k.id}.${v} = ${k[v]}`);
    assert.ok(k.lo < k.hi, k.id);
  }
  // buit() geeft altijd hele centen tussen lo × kleinste en hi × grootste factor
  let zaad = 12345;
  const rnd = () => ((zaad = (zaad * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (const k of M.KLUSSEN) {
    for (let i = 0; i < 200; i++) {
      const o = {
        klus: k, rang: Math.min(19, k.rang + Math.floor(rnd() * 6)), stap: 1 + Math.floor(rnd() * 5), s: rnd(),
        overslaan: rnd() < 0.2, sterren: Math.floor(rnd() * 6), kledingBuit: rnd() * 0.2, familieBuit: rnd() * 0.1,
        peetvaderSterren: Math.floor(rnd() * 15)
      };
      const b = K.buit(o, rnd());
      assert.ok(E.isCent(b), `${k.id}: buit ${b}`);
      assert.ok(b >= Math.floor(k.lo * K.G.BUIT_S_BASIS) && b <= Math.ceil(k.hi * 2), `${k.id}: buit ${b} buiten bereik`);
    }
    // Snel: het lage deel van het bereik (± BUIT_GELUK rond het midden); perfect gespeeld altijd boven het hoogste van Snel
    const mid = (k.lo + k.hi) / 2, g = K.G.BUIT_GELUK;
    assert.equal(K.buit({ klus: k, rang: k.rang, stap: 1, overslaan: true }, 0), Math.floor(mid * (1 - g)));
    assert.equal(K.buit({ klus: k, rang: k.rang, stap: 1, overslaan: true }, 0.999999999), Math.floor(mid * (1 + g - 2e-9 * g)));
    for (const s of [0.85, 0.9, 1]) {
      assert.ok(K.buit({ klus: k, rang: k.rang, stap: 1, s }, 0) > K.buit({ klus: k, rang: k.rang, stap: 1, overslaan: true }, 0.999999999), `${k.id}: s ${s} boven Snel`);
    }
    assert.ok(K.buit({ klus: k, rang: k.rang, stap: 1, s: 1 }, 0.999999999) <= k.hi * K.buitFactor({ klus: k, rang: k.rang, stap: 1, s: 1 }) + 1);
  }
  for (const t of ['vip', 'hr']) for (const v of ['maand', 'jaar', 'los']) assert.ok(E.isCent(LID.prijs[t][v]));
  for (let r = 0; r < 20; r++) for (const f of [E.W, E.U, E.I]) assert.ok(E.isCent(E.centen(f(r))));
  assert.throws(() => E.centen(NaN));
  assert.throws(() => E.centen(Infinity));
  assert.equal(Object.is(E.centen(-0.4), 0), true);
});

// ---------------------------------------------------------------------------------------------------------------------
// Eenheden en rangen

test('eenheden: W, U, I en X volgen FEITEN §1', () => {
  const f = lees('eenheden.json');
  f.r.forEach((r, i) => {
    assert.equal(Math.round(E.W(r) / 100), f.W[i], `W(${r})`);
    assert.equal(Math.round(E.U(r) / 100), f.U[i], `U(${r})`);
    assert.equal(Math.round(E.I(r) / 100), f.I[i], `I(${r})`);
  });
  for (let r = 0; r < 20; r++) {
    assert.ok(Math.abs(E.U(r) - 60 * E.W(r)) < 1e-6);
    assert.ok(Math.abs(E.I(r) - 1000 * E.W(r)) < 1e-6);
  }
  assert.equal(E.W(0), 1000);
  assert.equal(E.X(0), 1);
  assert.equal(E.PLAFOND_CENT, f.plafondCent, 'plafond 1e15 cent (FEITEN §1)');
  assert.ok(E.isCent(f.plafondCent) && !E.isCent(f.plafondCent + 1));
  assert.throws(() => E.centen(f.plafondCent + 1), RangeError);
  assert.equal(E.STARTGELD_CENT, f.startgeldCent, 'startgeld € 250 = 25 × W(0) (D102, eenvoudronde 19 dec)');
  assert.equal(Math.round(E.X(19) * 10) / 10, 8.6);
  assert.throws(() => E.W(20));
  assert.throws(() => E.W(1.5));
  assert.throws(() => E.W(-1));
});

test('geen andere macht van de rang dan W en X (01 §0)', () => {
  for (const f of fs.readdirSync(MAP)) {
    if (!f.endsWith('.js') || f === 'eenheden.js') continue;
    const bron = fs.readFileSync(path.join(MAP, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.ok(!/Math\.pow|\*\*|Math\.exp/.test(bron), `${f} rekent zelf een macht uit`);
  }
});

test('rangen: namen, XP en tempo volgen FEITEN §2', () => {
  const f = lees('rangen.json').rangen;
  assert.equal(R.RANGEN.length, 20);
  const tekst = (x) => (x === null ? 'start' : x.min ? `${x.min} min` : x.avond ? '1e avond' : `dag ${x.dag}`);
  f.forEach((v, i) => {
    const r = R.RANGEN[i];
    assert.equal(r.nr, v.nr);
    assert.equal(r.naam, v.naam);
    assert.equal(r.xp, v.xp);
    for (const t of TIERS) assert.equal(tekst(r.tempo[t]), v[t], `${v.naam} ${t}`);
  });
  for (let i = 1; i < 20; i++) assert.ok(R.RANGEN[i].xp > R.RANGEN[i - 1].xp);
});

test('rangen: stappen, sterren en daggrens', () => {
  // rang 1 op 90 XP en rang 2 op 250 (M2-25, speltest eerste uur: rang 1 binnen 10 tot 15 minuten)
  assert.deepEqual(R.stand(0), { rang: 0, naam: 'Groentje', stap: 1, trede: 0, sterren: 0, volgendeXp: 18 });
  assert.equal(R.stand(89).rang, 0);
  assert.equal(R.stand(90).rang, 1);
  assert.equal(R.stand(1000).naam, 'Sjacheraar');
  // stap k van rang r begint op xp[r] + (k-1)/5 x (xp[r+1] - xp[r]); Peetvader 630k / 673k / 716k / 759k / 802k
  // (XP-tabel × 1,07 vanaf Dief, M2-25; was 589k tot 750k)
  [630000, 673000, 716000, 759000, 802000].forEach((x, i) => {
    assert.ok(Math.abs(R.stapBegin(19, i + 1) - x) <= 1000, `Peetvader stap ${i + 1}`);
    assert.equal(R.stand(R.stapBegin(19, i + 1)).stap, i + 1);
  });
  for (let r = 0; r < 20; r++) for (let k = 1; k <= 5; k++) {
    const x = R.stapBegin(r, k);
    assert.ok(Number.isInteger(x), `stap ${r}/${k}`);
    const s = R.stand(x);
    assert.equal(s.rang, r);
    assert.equal(s.stap, k);
    assert.equal(s.trede, r * 5 + k - 1);
    if (x > 0) assert.equal(R.stand(x - 1).trede, r * 5 + k - 2);
  }
  assert.equal(R.stand(844999).sterren, 0);
  assert.equal(R.stand(905000).sterren, 1);
  assert.equal(R.stand(845000 + 10 * 60000).sterren, 10);
  assert.equal(R.sterBonus(10), 0.05);
  assert.equal(R.sterBonus(25), 0.05);
  // daggrens: volledig tot 0,4 x 1.000 x X(r), daarboven 25%
  assert.equal(R.xpGrensDag(0), 400);
  assert.equal(R.xpBuitenKlus(0, 0, 100), 100);
  assert.equal(R.xpBuitenKlus(0, 350, 100), 50 + 50 * 0.25);
  assert.equal(R.xpBuitenKlus(0, 500, 100), 25);
  // buitbonus: +2% per stap boven de klus, hooguit +40%
  assert.equal(R.bonusKlus(0, 0), 0);
  assert.equal(R.bonusKlus(4, 0), 0.08);
  assert.equal(R.bonusKlus(20, 0), 0.4);
  assert.equal(R.bonusKlus(99, 0), 0.4);
  assert.equal(R.bonusKlus(3, 1), 0);
});

// ---------------------------------------------------------------------------------------------------------------------
// Kans, buit en promotie

function alleSpelers(fn) {
  for (const k of M.KLUSSEN) for (let rang = k.rang; rang < 20; rang++) for (let stap = 1; stap <= 5; stap++) fn(k, rang, stap);
}

test('promotie verlaagt de buit nooit (01 §3)', () => {
  for (const k of M.KLUSSEN) {
    for (const s of [0, 0.3, 0.6, 0.9, 1]) for (const overslaan of [false, true]) for (const extra of [{}, { sterren: 5, kledingBuit: 0.12, familieBuit: 0.05, peetvaderSterren: 10 }]) {
      let vorigeF = -1, vorigeEV = -1, vorigeKans = -1;
      for (let rang = k.rang; rang < 20; rang++) for (let stap = 1; stap <= 5; stap++) {
        const o = Object.assign({ klus: k, rang, stap, s, overslaan }, extra);
        const f = K.buitFactor(o);
        const kans = K.kans(o);
        const ev = kans / 100 * K.verwachteBuit(o);
        assert.ok(f >= vorigeF - 1e-12, `${k.id} ${rang}/${stap}: factor ${f} < ${vorigeF}`);
        assert.ok(kans >= vorigeKans - 1e-12, `${k.id} ${rang}/${stap}: kans daalt`);
        assert.ok(ev >= vorigeEV - 1e-9, `${k.id} ${rang}/${stap}: verwachte buit daalt`);
        vorigeF = f; vorigeEV = ev; vorigeKans = kans;
      }
    }
  }
  // en de getrokken buit bij dezelfde worp daalt ook niet
  for (const k of M.KLUSSEN) for (const u of [0, 0.5, 0.999]) {
    let vorige = -1;
    for (let rang = k.rang; rang < 20; rang++) for (let stap = 1; stap <= 5; stap++) {
      const b = K.buit({ klus: k, rang, stap, s: 0.6 }, u);
      assert.ok(b >= vorige, `${k.id} ${rang}/${stap}`);
      vorige = b;
    }
  }
});

test('de buitvermenigvuldiger blijft hooguit x2,0 en kleding en familie houden hun plafond', () => {
  alleSpelers((k, rang, stap) => {
    const f = K.buitFactor({ klus: k, rang, stap, s: 1, sterren: 5, kledingBuit: 1, familieBuit: 1, peetvaderSterren: 99 });
    assert.ok(f <= 2.0 + 1e-12);
  });
  const k = M.klus('bedelen');
  const kaal = K.buitFactor({ klus: k, rang: 0, stap: 1, s: 0.5 });
  // M2-25: alle buitbonussen samen onder één plafond (K.G.BONUS_MAX); elk apart ook onder zijn eigen plafond
  const B = K.G.BONUS_MAX;
  assert.ok(Math.abs(K.buitFactor({ klus: k, rang: 0, stap: 1, s: 0.5, kledingBuit: 0.5 }) / kaal - (1 + Math.min(B, 0.12))) < 1e-12);
  assert.ok(Math.abs(K.buitFactor({ klus: k, rang: 0, stap: 1, s: 0.5, familieBuit: 0.5 }) / kaal - (1 + Math.min(B, 0.05))) < 1e-12);
  assert.ok(Math.abs(K.buitFactor({ klus: k, rang: 0, stap: 1, s: 0.5, kledingBuit: 0.12, familieBuit: 0.05, sterren: 5, achtergrondBuit: 0.04 }) / kaal - (1 + B)) < 1e-12);
});

test('de kans blijft binnen de grenzen voor alle rangen, klussen en scores', () => {
  const uitersten = [
    {},
    { sterren: 5, training: 10, uitrusting: 8, kleding: 4, familie: 3, achtergrond: 4, misOpRij: 5 },
    { kleding: -4, hitte: 100, gezondheid: 0 },
    { sterren: 99, training: 99, uitrusting: 99, kleding: 99, familie: 99, achtergrond: 99, misOpRij: 99 },
    { sterren: -9, training: -9, uitrusting: -9, kleding: -99, familie: -9, achtergrond: -9, hitte: 999, gezondheid: -5 },
    { sterren: NaN, training: 'x', hitte: NaN, gezondheid: undefined }
  ];
  let n = 0;
  for (const k of M.KLUSSEN) for (let rang = 0; rang < 20; rang++) for (const u of uitersten) {
    const voor = K.kansVoor(Object.assign({ klus: k, rang }, u));
    assert.ok(voor >= 5 && voor <= 90, `${k.id} rang ${rang}: kansVoor ${voor}`);
    for (const s of SCORES.concat([NaN, -1, 2])) for (const overslaan of [false, true]) {
      const x = K.kans(Object.assign({ klus: k, rang, s, overslaan }, u));
      // niets doen (s onder NIETS_S, ook NaN en −1) is 0, anders 5..95
      const niets = !overslaan && !(K.score(s) >= K.G.NIETS_S);
      assert.ok(Number.isFinite(x) && (niets ? x === 0 : x >= 5 && x <= 95), `${k.id} rang ${rang} s ${s}: kans ${x}`);
      const p = K.pakkans({ klus: k, s, overslaan });
      assert.ok(p >= 0 && p <= 0.65 * 1.3 + 1e-12);
      n++;
    }
  }
  assert.ok(n > 100000);
  // de grenzen worden ook echt geraakt
  assert.equal(K.kansVoor({ klus: 'bedelen', rang: 19, sterren: 5, training: 10, uitrusting: 8 }), 90);
  assert.equal(K.kans({ klus: 'bedelen', rang: 19, sterren: 5, training: 10, uitrusting: 8, s: 1 }), 95);
  assert.equal(K.kans({ klus: 'bankoverval', rang: 11, hitte: 100, gezondheid: 0, kleding: -4, s: 0.2 }), 5);
});

test('inzet (eenvoudronde): Snel rond de helft, goed spelen boven 90%, slecht spelen onder Snel, niets doen nooit buit', () => {
  const snel = [];
  for (const k of M.KLUSSEN) {
    const o = { klus: k, rang: k.rang, stap: 1 };
    const s = K.kans({ ...o, overslaan: true });
    snel.push(s);
    assert.equal(s, K.kansVoor(o), `${k.id}: Snel = de kans vooraf`);
    assert.ok(s >= 45 && s <= 65, `${k.id}: Snel ${s}`);
    assert.ok(K.kans({ ...o, s: 0.85 }) >= 90 && K.kans({ ...o, s: 0.9 }) >= 90, `${k.id}: goed spelen`);
    assert.ok(K.kans({ ...o, s: 0.25 }) < s, `${k.id}: slordig spelen onder Snel`);
    assert.equal(K.kans({ ...o, s: K.G.S_GELIJK }), s, `${k.id}: bij S_GELIJK even goed als Snel`);
    for (const x of [0, 0.05, 0.149]) assert.equal(K.kans({ ...o, s: x }), 0, `${k.id}: niets doen (s ${x})`);
    assert.equal(K.kans({ ...o, s: 0.9, niets: true }), 0, `${k.id}: weglopen of opgeven`);
    for (const u of [0, 0.5, 0.999]) assert.equal(K.gelukt({ ...o, s: 0 }, u), false);
    // meer spel is nooit minder kans
    let vorige = -1;
    for (const x of SCORES) { const p = K.kans({ ...o, s: x }); assert.ok(p >= vorige, `${k.id} s ${x}`); vorige = p; }
  }
  const gem = snel.reduce((a, b) => a + b) / snel.length;
  assert.ok(gem >= 50 && gem <= 56, `Snel gemiddeld ${gem}`);
  // moeilijk lager dan makkelijk; kleding en training tellen 1 op 1 mee
  assert.ok(K.kansVoor({ klus: 'bankoverval', rang: 11 }) < K.kansVoor({ klus: 'bedelen', rang: 0 }));
  assert.equal(K.kansVoor({ klus: 'zakkenrollen', rang: 0, training: 10, kleding: 4 }), K.kansVoor({ klus: 'zakkenrollen', rang: 0 }) + 14);
});

test('kansformule: voorbeeld zakkenrollen (eenvoudronde)', () => {
  const o = { klus: 'zakkenrollen', rang: 0, stap: 1 };
  // Snel: 54 + ½ × (74 − 64) = 59; spel: 59 + 41 × (s − 0,3) / 0,55, begrensd op 95
  assert.equal(K.kansVoor(o), 59);
  assert.equal(K.kans({ ...o, overslaan: true }), 59);
  assert.equal(K.kans({ ...o, s: 0.9 }), 95);
  assert.ok(Math.abs(K.kans({ ...o, s: 0.6 }) - (59 + 41 * 0.3 / 0.55)) < 1e-9);
  assert.ok(Math.abs(K.kans({ ...o, s: 0.2 }) - (59 - 41 * 0.1 / 0.55)) < 1e-9);
  assert.ok(Math.abs(K.buitFactor({ ...o, s: 0.9 }) - 1.15) < 1e-12);
  assert.ok(Math.abs(K.buitFactor({ ...o, s: 0.6 }) - 1.09) < 1e-12);
  assert.ok(Math.abs(K.buitFactor({ ...o, overslaan: true }) - 1) < 1e-12);
  // termen
  assert.equal(K.kansVoor({ ...o, rang: 2 }), 67);
  assert.equal(K.kansVoor({ klus: 'bankoverval', rang: 19 }), 48 + 16);
  assert.equal(K.kansVoor({ ...o, sterren: 2, training: 3, uitrusting: 2, kleding: -1, familie: 1, achtergrond: 2 }), 59 + 4 + 3 + 2 - 1 + 1 + 2);
  assert.equal(K.kansVoor({ ...o, hitte: 40 }), 51);
  assert.equal(K.kansVoor({ ...o, gezondheid: 29 }), 49);
  assert.equal(K.kansVoor({ ...o, gezondheid: 30 }), 59);
  // uitslagwoorden
  assert.deepEqual([0.95, 0.9, 0.7, 0.65, 0.5, 0.35, 0.2].map(K.oordeel), ['Perfect', 'Perfect', 'Goed', 'Goed', 'Matig', 'Matig', 'Slordig']);
});

test('pechbuffer: +6 na 2 mislukte klussen op rij', () => {
  const o = { klus: 'autokraak', rang: 2 };
  assert.equal(K.kansVoor({ ...o, misOpRij: 0 }), 55);
  assert.equal(K.kansVoor({ ...o, misOpRij: 1 }), 55);
  assert.equal(K.kansVoor({ ...o, misOpRij: 2 }), 61);
  assert.equal(K.kansVoor({ ...o, misOpRij: 7 }), 61);
});

test('zachte start: de eerste 5 klussen geen boete en geen cel en een beginnersbuit; daarna kan ook rang 0 de cel in', () => {
  for (const k of M.KLUSSEN) for (const s of [0, 0.5, 1]) for (const overslaan of [false, true]) {
    for (let nr = 1; nr <= 8; nr++) {
      const o = { klus: k, rang: k.rang, s, overslaan, hitte: 100, gezondheid: 0, klusNr: nr };
      const x = K.kans(o);
      // de allereerste klus lukt altijd (speeltest eenvoud punt 27), behalve als je in het spel niets doet
      if (nr === 1) assert.equal(x, !overslaan && s < K.G.NIETS_S ? 0 : 100);
      else assert.ok(x >= 0 && x <= 95);
      if (nr <= 5) {
        assert.equal(K.pakkans(o), 0);
        assert.deepEqual(K.boete(o), { bedrag: 0, kans: 0 });
      } else {
        assert.equal(K.pakkans(o) > 0, k.pak > 0, `${k.id} klus ${nr}`);
      }
    }
  }
  // de eerste buit ligt rond de helft van het startgeld (bereik € 100 tot € 150 bij rang 0; Snel € 117,50 tot € 132,49), daarna de gewone buit
  for (let nr = 1; nr <= 5; nr++) {
    const o = { klus: 'bedelen', rang: 0, overslaan: true, klusNr: nr };
    assert.deepEqual(K.buitBereik(o), [10000, 15000]);
    assert.equal(K.buit(o, 0), 11750);
    assert.equal(K.buit(o, 0.999999), 13249);
    assert.ok(Math.abs(K.verwachteBuit(o) - E.STARTGELD_CENT / 2) <= 0.05 * E.STARTGELD_CENT);
  }
  const k = M.klus('bedelen');
  assert.deepEqual(K.buitBereik({ klus: k, klusNr: 6 }), [k.lo, k.hi]);
  assert.deepEqual(K.buitBereik({ klus: k }), [k.lo, k.hi]);
  assert.equal(K.buitMax({ klus: k, klusNr: 1 }), 15000 * K.G.BUIT_MAX);
  assert.ok(K.pakkans({ klus: 'bedelen', s: 0.5, klusNr: 6 }) > 0, 'rang 0 kan na de zachte start opgepakt worden');
  assert.ok(Math.abs(K.pakkans({ klus: 'autokraak', s: 0.5, klusNr: 6 }) - M.klus('autokraak').pak * K.pakLaag(2)) < 1e-12);
  assert.deepEqual(K.boete({ klus: 'tikkie', klusNr: 6 }), { bedrag: M.klus('tikkie').boete, kans: 1 });
  assert.deepEqual(K.boete({ klus: 'bedelen', klusNr: 6 }), { bedrag: 0, kans: 0 });
  assert.deepEqual(K.zacht(undefined), { geenStraf: false, beginBuit: false, zekerRaak: false });
  assert.deepEqual(K.zacht(5), { geenStraf: true, beginBuit: true, zekerRaak: false });
  assert.deepEqual(K.zacht(1), { geenStraf: true, beginBuit: true, zekerRaak: true });
});

test('pakkans, hitte en XP volgen 01 §6.2', () => {
  // pakkans = pak van de klus x (1,3 - 0,6 s), Snel: s telt als 0,3; bij s = 0,5 de pak van de klus. De pak van de klus is
  // de soortkans van 01 x het deel van de energie (minder energie per klus, dus per klus minder kans om gepakt te worden).
  const soortkans = { autokraak: 0.55, snackbar: 0.65, envelop: 0.5, katalysator: 0.35, bedelen: 0.35, tikkie: 0, chanteren: 0 };
  for (const [id, p] of Object.entries(soortkans)) {
    const k = M.klus(id);
    assert.ok(Math.abs(k.pak - Math.round(p * M.deel(k.rang, k.soort, k.en) * 100) / 100) < 1e-12, id);
    assert.ok(Math.abs(K.pakkans({ klus: id, s: 0.5 }) - k.pak * K.pakLaag(k.rang)) < 1e-12, id);
  }
  // lage rangen minder vaak de cel in (speeltest eenvoud punt 20): × 0,3 tot en met rang 3, oplopend tot × 1 op rang 8
  assert.deepEqual([0, 3, 4, 8, 19].map(r => Math.round(K.pakLaag(r) * 100) / 100), [0.3, 0.3, 0.44, 1, 1]);
  const ak = M.klus('autokraak').pak * K.pakLaag(2);
  assert.ok(Math.abs(K.pakkans({ klus: 'autokraak', overslaan: true }) - ak * 1.12) < 1e-12);
  assert.ok(Math.abs(K.pakkans({ klus: 'autokraak', s: 1 }) - ak * 0.7) < 1e-12);
  // hitte: (1,5 - s), s >= 0,9: x 0,5; Snel x 1,2; mislukt x 3; kleding hooguit -15%; op elke rang (ook 0 en 1) zonder plafond
  const h = M.klus('autokraak').hitte[0] * 0.5;              // rang 2: de helft aan hitte (speeltest eenvoud punt 28)
  assert.ok(Math.abs(K.hitte({ klus: 'autokraak', s: 0.5 }) - h) < 1e-12);
  assert.ok(Math.abs(K.hitte({ klus: 'autokraak', s: 0.9 }) - h / 2) < 1e-12);
  assert.ok(Math.abs(K.hitte({ klus: 'autokraak', overslaan: true }) - h * 1.2) < 1e-12);
  assert.ok(Math.abs(K.hitte({ klus: 'autokraak', s: 0.5, gelukt: false }) - h * 3) < 1e-12);
  assert.ok(Math.abs(K.hitte({ klus: 'autokraak', s: 0.5, kledingHeat: 0.5 }) - h * 0.85) < 1e-12);
  assert.ok(Math.abs(K.hitte({ klus: 'bedelen', s: 0.5, gelukt: false, rang: 1, hitte: 15 }) - 3 * 0.5 * M.klus('bedelen').hitte[0]) < 1e-12);
  // punt 28: op rang 0 tot 3 brengen klussen je niet boven drie sterren (79) en kost hitte hooguit 10 punten kans; rang 8 vol
  assert.equal(K.hitte({ klus: 'autokraak', s: 0, gelukt: false, hitte: 78 }), 1);
  assert.equal(K.hitte({ klus: 'autokraak', s: 0, gelukt: false, hitte: 85 }), 0);
  assert.ok(K.hitte({ klus: 'juwelier', s: 0, gelukt: false, hitte: 85 }) > 1, 'rang 8: de volle regels');
  assert.equal(K.hitteKans(100, 2), 10);
  assert.equal(K.hitteKans(30, 2), 6);
  assert.equal(K.hitteKans(100, 8), 20);
  assert.ok(K.kansVoor({ klus: 'autokraak', rang: 2 }) - K.kansVoor({ klus: 'autokraak', rang: 2, hitte: 100 }) <= 10 + 1e-9);
  // xp: (0,66 + 0,2 s); mislukt x 0,25; Snel x 0,66; Uitgerust x 1,5; kleding hooguit +10%
  const x = M.klus('autokraak').xp;
  assert.ok(Math.abs(K.xp({ klus: 'autokraak', s: 0.5 }) - x * 0.76) < 1e-12);
  assert.ok(Math.abs(K.xp({ klus: 'autokraak', s: 0.5, gelukt: false }) - x * 0.76 * 0.25) < 1e-12);
  assert.ok(Math.abs(K.xp({ klus: 'autokraak', overslaan: true }) - x * 0.66) < 1e-12);
  assert.ok(Math.abs(K.xp({ klus: 'autokraak', s: 0.5, uitgerust: true, kledingXp: 1 }) - x * 0.76 * 1.5 * 1.1) < 1e-12);
  // XP per klus: minstens XP_MIN, en minstens de XP van XP_EN_MIN energie
  for (const k of M.KLUSSEN) assert.equal(k.xp, Math.max(M.F.XP_MIN, Math.round(Math.max(k.en, M.F.XP_EN_MIN) * E.X(k.rang))), k.id);
  assert.throws(() => K.kans({ klus: 'bestaat-niet', rang: 0 }));
});

// Verwachte netto opbrengst van één poging (cent), zoals de ijking van 01 §6.3 hem telt.
function netto(k, o) {
  const p = K.kans(o) / 100;
  const b = K.boete(o);
  return p * K.verwachteBuit(o) - k.inleg - k.steekpenning - (1 - p) * b.bedrag * b.kans;
}

test('ijking (01 test 2): beste klus op eigen rang bij s = 0,6 levert 0,8 tot 1,3 x W(r) per energie', () => {
  for (let r = 0; r < 20; r++) {
    let beste = 0;
    for (const k of M.vanRang(r)) beste = Math.max(beste, netto(k, { klus: k, rang: r, stap: 1, s: 0.6 }) / k.en);
    const w = beste / E.W(r);
    assert.ok(w >= 0.8 && w <= 1.3, `rang ${r}: ${w.toFixed(3)} x W`);
  }
});

test('spelen loont (01 test 3): overslaan 30 tot 45% minder, perfect 20 tot 40% meer (smokkel tot 60%)', () => {
  for (const k of M.KLUSSEN) {
    const o = { klus: k, rang: k.rang, stap: 1 };
    const gem = netto(k, { ...o, s: 0.6 });
    const over = netto(k, { ...o, overslaan: true }) / gem;
    const perf = netto(k, { ...o, s: 0.9 }) / gem;
    if (k.soort === 'kraak' || k.soort === 'geweld' || (k.soort === 'straat' && k.rang >= 2)) {
      assert.ok(over >= 0.55 && over <= 0.70, `${k.id}: overslaan ${over.toFixed(3)}`);
    }
    if (k.soort === 'smokkel') assert.ok(perf >= 1.2 && perf <= 1.6, `${k.id}: perfect ${perf.toFixed(3)}`);
    else if (k.soort !== 'fraude' && k.soort !== 'invloed') assert.ok(perf >= 1.2 && perf <= 1.4, `${k.id}: perfect ${perf.toFixed(3)}`);
    assert.ok(perf > 1 && over < 1, k.id);
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// LID en TIMERS

test('LID: lidfactoren, menukaart en prijzen volgen FEITEN §3', () => {
  assert.deepEqual(LID.tiers, TIERS);
  // de lijn (besluit eigenaar 19 dec): 100 / 120 / 140%; per uur maal, duur gedeeld door
  assert.deepEqual({ ...LID.lijn }, { gratis: 1, vip: 1.2, hr: 1.4 });
  for (const t of TIERS) assert.ok(Math.abs(LID.L[t] * LID.lijn[t] - 1) < 1e-12, t);
  assert.deepEqual({ ...LID.lidK }, { ...LID.lijn });
  assert.deepEqual({ ...LID.loon }, { ...LID.lijn });
  // energie volgt de lijn half (1 / 1,1 / 1,2): geld en tempo samen verdubbelen niet (besluit 19 dec avond)
  assert.deepEqual({ ...LID.energie }, { gratis: 1, vip: 1.1, hr: 1.2 });
  assert.deepEqual({ ...LID.energiePerUur }, { gratis: 60, vip: 66, hr: 72 });
  assert.deepEqual({ ...LID.trainingPlekken }, { gratis: 1, vip: 2, hr: 3 });
  assert.equal(LID.procent('vip'), 120);
  assert.equal(LID.plus(2), 40);
  assert.equal(LID.korter(15, 'vip'), 12.5);
  for (const t of TIERS) assert.equal(LID.basistank[t], 3 * LID.energiePerUur[t]);
  assert.deepEqual({ ...LID.outfits }, { gratis: 2, vip: 4, hr: 6 });
  assert.deepEqual({ ...LID.casinoLimiet }, { gratis: 1, vip: 1.2, hr: 1.4 });
  assert.deepEqual({ ...LID.stadPlekken }, { gratis: 0, vip: 58, hr: 68 });
  assert.equal(LID.prijs.vip.maand, 599);
  assert.equal(LID.prijs.hr.maand, 799);
  assert.equal(LID.prijs.verschilMaand, LID.prijs.hr.maand - LID.prijs.vip.maand);
  for (const t of ['vip', 'hr']) assert.equal(LID.prijs[t].jaar, LID.prijs.jaarMaanden * LID.prijs[t].maand);
  assert.equal(LID.proef.rang, 3);
  assert.equal(LID.proef.dagen, 7);
  assert.equal(LID.van('garage', 1), 8);
  assert.equal(LID.van('garage', '__proto__'), 4);
  assert.throws(() => LID.van('kans', 'hr'));
  // geen getal waar VIP meer heeft dan High roller of Gratis meer dan VIP (L is korter = beter)
  for (const sleutel of Object.keys(LID)) {
    const w = LID[sleutel];
    if (!w || typeof w.gratis !== 'number' || typeof w.vip !== 'number' || typeof w.hr !== 'number') continue;
    if (sleutel === 'L') assert.ok(w.gratis >= w.vip && w.vip >= w.hr);
    else assert.ok(w.gratis <= w.vip && w.vip <= w.hr, sleutel);
  }
  // elke rij van de menukaart heeft een cel voor elk lidmaatschap; geen gedachtestreepjes in tekst
  assert.ok(LID.rijen.length >= 25);
  const ids = new Set();
  for (const r of LID.rijen) {
    assert.ok(!ids.has(r.id), r.id);
    ids.add(r.id);
    for (const t of TIERS) {
      assert.ok(typeof r[t] === 'string' || typeof r[t] === 'number', `${r.id}.${t}`);
      assert.ok(!/[–—]/.test(String(r[t])) && !/[–—]/.test(r.label), r.id);
    }
  }
  assert.equal(LID.rijen.find((r) => r.id === 'energie').vip, '66 (198)');
  assert.equal(LID.rijen.find((r) => r.id === 'wacht').hr, '71%');
  assert.equal(LID.rijen.find((r) => r.id === 'lijn').hr, '140%');
  // LID kent geen kans, buit of pakkans
  for (const s of Object.keys(LID)) assert.ok(!/kans|buit|pak/i.test(s), s);
});

test('TIMERS: elke timer één keer, waarden volgen FEITEN §3.1 en 01 §5', () => {
  const f = lees('tijden.json');
  const dicht = (a, b) => Math.abs(a - b) < 1e-9;
  for (const [naam, waarden] of Object.entries(f.timers)) {
    TIERS.forEach((t, i) => assert.ok(dicht(T.duur(naam, t), waarden[i]), `${naam} ${t}: ${T.duur(naam, t)}`));
  }
  TIERS.forEach((t, i) => {
    // eenvoudronde: elke klus 15 s op wacht (× de lidfactor)
    for (const k of M.KLUSSEN) assert.ok(dicht(T.duur('klusWacht', t, { klus: k }), f.klusWacht[i]), `${k.id} ${t}`);
    assert.ok(dicht(T.duur('training', t, { niveau: 0 }), f.training.niveau0[i]));
    assert.ok(dicht(T.duur('training', t, { niveau: 24 }), f.training.niveau24[i]));
    assert.ok(dicht(T.duur('energie', t, { beginnersdag: true }), f.energieBeginnersdag[i]));
    assert.ok(dicht(T.duur('cel', t, { klus: { cel: 999 } }), f.celMax[i]));
  });
  assert.equal(T.duur('cel', 'gratis', { klus: M.klus('tanker') }), M.klus('tanker').cel * 60);
  assert.equal(M.klus('tanker').cel, Math.round((2 + 1.6 * 18) * 1.5 * M.F.CEL_DEEL));
  assert.throws(() => T.duur('weggestuurd', 'gratis', { klus: M.klus('bedelen') }));
  assert.equal(T.duur('energie', 'gratis', { inCel: true }), 120);
  assert.equal(T.duur('onderduiken', 'hr', { basis: 30 * 60 }), 30 * 60);
  assert.equal(T.duur('energie', 2), 3600 / 72);
  assert.equal(T.duur('energie', 'onzin'), 60);
  assert.throws(() => T.duur('onderduiken', 'gratis', { basis: 17 * 60 }));
  assert.throws(() => T.duur('bestaat-niet', 'gratis'));
  // de lidfactor komt alleen uit LID: geen 0,8, 0,65 of 1,2 / 1,4 in tijden.js
  const bron = fs.readFileSync(path.join(MAP, 'tijden.js'), 'utf8');
  assert.ok(!/0\.8\b|0\.65\b|1\.2\b|1\.4\b/.test(bron));
  // elke ×L-timer duurt voor VIP en High roller de duur van Gratis gedeeld door de lijn (1,2 en 1,4)
  for (const [naam, def] of Object.entries(T.TIMERS)) {
    if (def.schaal !== 'L' || def.s === null) continue;
    assert.ok(dicht(T.duur(naam, 'vip') * 1.2, T.duur(naam, 'gratis')), naam);
    assert.ok(dicht(T.duur(naam, 'hr') * 1.4, T.duur(naam, 'gratis')), naam);
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// Laden in de browser

test('de regels laden als bundel zonder Node (alleen de global OW) en rekenen hetzelfde', () => {
  const bestanden = fs.readdirSync(MAP).filter((f) => f.endsWith('.js')).sort();
  assert.deepEqual(bestanden, ['bank.js', 'eenheden.js', 'justitie.js', 'kans.js', 'lid.js', 'misdaden.js', 'rangen.js', 'tijden.js', 'vaardigheid.js']);
  const code = 'var OW = {};\n' + bestanden.map((f) => `/* ==== gedeeld/regels/${f} ==== */\n` +
    fs.readFileSync(path.join(MAP, f), 'utf8') + '\n;\n').join('');
  const ctx = vm.createContext({});
  new vm.Script(code, { filename: 'kern.js' }).runInContext(ctx);
  const OW = vm.runInContext('OW', ctx);
  assert.deepEqual(Object.keys(OW.regels).sort(), ['bank', 'eenheden', 'justitie', 'kans', 'lid', 'misdaden', 'rangen', 'tijden', 'vaardigheid']);
  assert.equal(vm.runInContext('typeof module + typeof require + typeof exports', ctx), 'undefinedundefinedundefined');
  assert.equal(vm.runInContext('Object.keys(globalThis).join()', ctx), 'OW');
  assert.equal(JSON.stringify(OW.regels.misdaden.KLUSSEN), JSON.stringify(M.KLUSSEN));
  const o = { klus: 'havenroute', rang: 9, stap: 3, s: 0.7, sterren: 2, hitte: 30 };
  assert.equal(OW.regels.kans.kans(o), K.kans(o));
  assert.equal(OW.regels.kans.buit(o, 0.42), K.buit(o, 0.42));
  assert.equal(OW.regels.tijden.duur('klusWacht', 'hr', { klus: M.klus('rechter') }), T.duur('klusWacht', 'hr', { klus: M.klus('rechter') }));
  assert.equal(JSON.stringify(OW.regels.rangen.stand(30000)), JSON.stringify(R.stand(30000)));
  assert.equal(JSON.stringify(OW.regels.bank), JSON.stringify(require('../../gedeeld/regels/bank')));
});

test('speeltest eenvoud punt 20: op rang 0 tot 3 hooguit 1 op de 15 klussen de cel in en hooguit 2 minuten, oplopend met de rang', () => {
  for (let rang = 0; rang <= 3; rang++) {
    for (const hitte of [0, 30, 59]) {                         // onder de vier sterren (dan is elke mislukte klus raak)
      const lijst = M.KLUSSEN.filter(k => k.rang === rang && k.pak > 0);
      let som = 0;
      for (const k of lijst) {
        const o = { klus: k, rang, hitte, klusNr: 20, overslaan: true };
        som += (1 - K.kans(o) / 100) * K.pakkans(o);
      }
      assert.ok(som / lijst.length <= 1 / 15, `rang ${rang}, hitte ${hitte}: 1 op ${(lijst.length / som).toFixed(1)}`);
    }
    assert.equal(M.celKapS(rang), 120);
  }
  // daarna oplopend
  assert.ok(M.celKapS(4) > M.celKapS(3) && M.celKapS(7) > M.celKapS(4));
  assert.equal(M.celKapS(8), Infinity);
  assert.ok(K.pakLaag(4) > K.pakLaag(3) && K.pakLaag(8) === 1);
});
