// M1-16: personage-model (gedeeld/persoon/persoon.js). Draaien: node --test tests/eenheid/persoon.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const BESTAND = path.join(__dirname, '..', '..', 'gedeeld', 'persoon', 'persoon.js');
const P = require(BESTAND);

/* ---------- onafhankelijke controle: de lijsten van ontwerp 06 §1.2, hier met de hand overgeschreven ---------- */
const ONTWERP = {
  'lijf.figuur': ['m', 'v', 'n'],
  'lijf.bouw': ['smal', 'gemiddeld', 'stevig', 'breed'],
  'lijf.lengte': [0, 1, 2, 3, 4],
  'lijf.leeftijd': [0, 1, 2, 3, 4],
  'lijf.houding': ['recht', 'los', 'breed', 'zakken', 'armen', 'riem'],   // de laatste drie: stijlbesluit 11 dec
  huid: ['h01', 'h02', 'h03', 'h04', 'h05', 'h06', 'h07', 'h08', 'h09', 'h10', 'h11', 'h12'],
  'gezicht.preset': ['g01', 'g02', 'g03', 'g04', 'g05', 'g06', 'g07', 'g08', 'g09', 'g10', 'g11', 'g12', 'eigen'],
  'gezicht.vorm': ['ovaal', 'rond', 'hoekig', 'lang', 'hart', 'peer'],
  'gezicht.kaak': ['smal', 'gewoon', 'breed'],
  'gezicht.kin': ['rond', 'spits', 'gespleten'],
  'gezicht.jukbeen': ['vlak', 'gewoon', 'hoog'],
  'gezicht.ogenVorm': ['amandel', 'rond', 'smal', 'hangend', 'opgetrokken'],
  'gezicht.ooglid': ['dubbel', 'enkel', 'overhangend'],
  'gezicht.oogAfstand': ['dicht', 'gewoon', 'wijd'],
  'gezicht.oogKleur': ['bruin', 'donker', 'hazel', 'groen', 'blauw', 'lichtblauw', 'grijs', 'amber'],
  'gezicht.wenkbrauw': ['recht', 'boog', 'hoekig', 'rond', 'borstelig', 'getekend'],
  'gezicht.brauwDikte': ['dun', 'gewoon', 'dik'],
  'gezicht.neus': ['recht', 'breed', 'smal', 'haak', 'stomp', 'lang'],
  'gezicht.mond': ['gewoon', 'breed', 'smal', 'scheef', 'klein'],
  'gezicht.lippen': ['dun', 'gewoon', 'vol'],
  'gezicht.oren': ['klein', 'gewoon', 'groot', 'afstaand'],
  'gezicht.uitstraling': ['rustig', 'vrolijk', 'koel', 'nors'],
  'gezicht.lip': ['l0', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7'],
  'gezicht.makeup.liner': [null, 'dun', 'vleugel'],
  'gezicht.makeup.wimpers': ['natuurlijk', 'vol', 'lang'],
  'gezicht.makeup.blos': ['uit', 'zacht', 'sterk'],
  'haar.textuur': ['steil', 'golvend', 'krullend', 'kroes'],
  'haar.tint': ['geen', 'uitgroei', 'punten', 'grijze-slapen'],
  'haar.bakkebaarden': [false, true],
};
const LANCERING_KAPSELS = ['kaal', 'millimeter', 'kalend', 'fade', 'kort-klassiek', 'zijscheiding', 'undercut', 'krullen-kort',
  'kort-natuurlijk', 'bob', 'halflang-los', 'afro', 'afro-fade', 'twists', 'locs', 'cornrows', 'box-braids', 'lang-los',
  'paardenstaart', 'knot'];
const HEX = /^#[0-9a-f]{6}$/;

function lees(o, pad) { return pad.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o); }

// Geldig en volledig, los van de code in persoon.js.
function isVolledigEnGeldig(p) {
  const fout = [];
  if (!p || typeof p !== 'object') return ['geen object'];
  if (p.v !== 2) fout.push('v');
  if (!(p.naam === null || (typeof p.naam === 'string' && p.naam.length >= 3 && p.naam.length <= 16))) fout.push('naam');
  for (const [pad, w] of Object.entries(ONTWERP)) if (!w.includes(lees(p, pad))) fout.push(pad);
  const g = p.gezicht || {};
  if (!(g.makeup && (g.makeup.oogschaduw === null || Object.keys(P.OOGSCHADUW).includes(g.makeup.oogschaduw)))) fout.push('oogschaduw');
  const h = p.haar || {};
  if (!LANCERING_KAPSELS.includes(h.kapsel)) fout.push('kapsel');
  else if (!P.KAPSELS[h.kapsel].texturen.includes(h.textuur)) fout.push('textuur bij kapsel');
  if (!Object.keys(P.HAAR).includes(h.kleur) || Object.keys(P.HAAR).length !== 12) fout.push('haarkleur');
  if (h.verf !== null) fout.push('verf (pakket 2)');
  if (!P.BAARDEN.includes(h.baard) || P.BAARDEN.length !== 12) fout.push('baard');
  if (!(h.baardKleur === 'haar' || Object.keys(P.HAAR).includes(h.baardKleur))) fout.push('baardKleur');
  const hb = h.hoofdbedekking;
  if (!(hb === null || (hb && ['beanie', 'bandana', 'capuchon', 'durag', 'hoofdband'].includes(hb.soort)
    && Object.keys(P.STOF).includes(hb.kleur) && Object.keys(hb).length === 2))) fout.push('hoofdbedekking');
  if (!Array.isArray(p.kenmerken) || p.kenmerken.length > 6) fout.push('kenmerken');
  else for (const k of p.kenmerken) {
    const def = P.KENMERKEN[k && k.soort];
    if (!def) { fout.push('kenmerk soort'); continue; }
    for (const [veld, w] of Object.entries(def)) if (!w.includes(k[veld])) fout.push('kenmerk ' + veld);
    if (Object.keys(k).length !== Object.keys(def).length + 1) fout.push('kenmerk velden');
  }
  if (!(p.achtergrond === null || ['zakkenroller', 'bokser', 'croupier', 'koerier', 'markthandelaar', 'boekhouder', 'barkeeper',
    'student'].includes(p.achtergrond))) fout.push('achtergrond');
  // preset klopt met de onderdelen
  if (g.preset && g.preset !== 'eigen' && !P.VORM_VELDEN.every((v) => P.GEZICHTEN[g.preset][v] === g[v])) fout.push('preset');
  return fout;
}

// Rommelgenerator: per veld een geldige waarde, een ongeldige, of niets.
function rommel(r) {
  const kies = (a) => a[Math.floor(r() * a.length)];
  const slecht = [undefined, null, '', 'x', 7, -1, 2.5, NaN, {}, [], true, '__proto__', 'constructor'];
  const p = { v: r() < 0.9 ? 2 : kies(slecht), naam: r() < 0.5 ? null : kies(['Kees de Mol', 'ab', '1abc', 'Zoë', 'Ömer-ö', kies(slecht)]),
    lijf: {}, gezicht: { makeup: {} }, haar: {}, kenmerken: [], achtergrond: r() < 0.8 ? null : kies(['bokser', 'piraat', 3]) };
  for (const v of P.VELDEN) {
    const x = r();
    if (x < 0.75) setPad(p, v.pad, kies(v.waarden));
    else if (x < 0.9) setPad(p, v.pad, kies(slecht));
  }
  const pr = r(); p.gezicht.preset = pr < 0.5 ? kies(Object.keys(P.GEZICHTEN)) : pr < 0.8 ? 'eigen' : kies(slecht);
  p.haar.hoofdbedekking = r() < 0.7 ? null : r() < 0.7 ? { soort: kies(P.HOOFDBEDEKKING), kleur: kies(Object.keys(P.STOF)) } : kies(slecht.concat([{ soort: 'pet' }]));
  const n = Math.floor(r() * 9);
  for (let i = 0; i < n; i++) {
    const soort = kies(Object.keys(P.KENMERKEN).concat(['kroon'])), def = P.KENMERKEN[soort] || {}, k = { soort };
    for (const [veld, w] of Object.entries(def)) k[veld] = r() < 0.85 ? kies(w) : kies(slecht);
    if (r() < 0.05) k.extra = 1;
    p.kenmerken.push(r() < 0.95 ? k : kies(slecht));
  }
  if (r() < 0.05) p.onbekend = 1;
  if (r() < 0.05) delete p.lijf;
  return p;
}
function setPad(o, pad, w) {
  const d = pad.split('.'); let x = o;
  for (let i = 0; i < d.length - 1; i++) { if (typeof x[d[i]] !== 'object' || x[d[i]] === null) x[d[i]] = {}; x = x[d[i]]; }
  if (w === undefined) delete x[d[d.length - 1]]; else x[d[d.length - 1]] = w;
}
function kloon(x) { return JSON.parse(JSON.stringify(x)); }
// Zelfde inhoud, alle sleutels in omgekeerde volgorde (ook genest).
function omgekeerd(x) {
  if (Array.isArray(x)) return x.map(omgekeerd);
  if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).reverse().map((k) => [k, omgekeerd(x[k])]));
  return x;
}

/* ---------- laadwijze ---------- */
test('laadt in een kale vm-context zonder DOM en hangt aan OW.Persoon', () => {
  const code = fs.readFileSync(BESTAND, 'utf8');
  assert.doesNotMatch(code, /\b(document|window|navigator|localStorage|Math\.random|Date\.now)\b/);
  const ctx = vm.createContext({});
  new vm.Script(code, { filename: 'persoon.js' }).runInContext(ctx);
  assert.equal(typeof ctx.OW.Persoon.spec, 'function');
  const zelfde = ctx.OW.Persoon.sleutel(ctx.OW.Persoon.willekeurig(5));
  assert.equal(zelfde, P.sleutel(P.willekeurig(5)), 'vm en Node geven dezelfde sleutel');
  // Een persoon uit een andere realm (server leest JSON in de hoofdcontext) wordt gewoon goedgekeurd.
  assert.equal(ctx.OW.Persoon.controle(kloon(P.VOORBEELDEN[2])).ok, true);
  // Bestaande OW blijft staan.
  const ctx2 = vm.createContext({ OW: { al: 1 } });
  new vm.Script(code).runInContext(ctx2);
  assert.equal(ctx2.OW.al, 1);
  assert.ok(ctx2.OW.Persoon);
});

/* ---------- skelet ---------- */
test('SKELET volgt ontwerp 06 §1.4', () => {
  const S = P.SKELET;
  assert.deepEqual(S.punten, { kruin: 1.80, kin: 1.54, nekbasis: 1.47, schouder: 1.42, elleboog: 1.10, pols: 0.81, heup: 0.93,
    kruis: 0.79, knie: 0.44, enkel: 0.09 });
  assert.equal(S.eenheid, 0.005); assert.equal(S.vloer, 386); assert.equal(S.hoofd, 0.26);
  assert.ok(Math.abs(S.punten.kruin - S.punten.kin - S.hoofd) < 1e-9);
  assert.deepEqual(S.lengte, [1.71, 1.76, 1.80, 1.85, 1.89]);
  assert.deepEqual(S.figuurLengte, { m: 1, v: 0.93, n: 0.965 });
  assert.deepEqual(S.zones.schouder, { m: [0.95, 1, 1.07, 1.15], v: [0.84, 0.89, 0.96, 1.05] });
  assert.deepEqual(S.zones.borst, { m: [0.94, 1, 1.10, 1.22], v: [0.87, 0.93, 1.03, 1.15] });
  assert.deepEqual(S.zones.taille, { m: [0.93, 1, 1.15, 1.35], v: [0.78, 0.85, 1.02, 1.22] });
  assert.deepEqual(S.zones.heup, { m: [0.93, 1, 1.10, 1.25], v: [1.05, 1.12, 1.24, 1.37] });
  assert.deepEqual(S.zones.ledematen, { m: [0.90, 1, 1.12, 1.26], v: [0.80, 0.88, 0.98, 1.10] });
  assert.equal(S.hoofdBreedte.v, 0.94);
  assert.equal(S.diepte(1.25), 1.2);
  assert.ok(Object.isFrozen(S) && Object.isFrozen(S.zones.heup.v), 'tabellen zijn bevroren');
});

test('maten: lengte schaalt alles onder de nek, het hoofd niet; bouw per zone; n is het gemiddelde', () => {
  const basis = P.spec({}).maten;
  assert.equal(basis.s, 1);
  assert.deepEqual(basis.punten, P.SKELET.punten);
  for (const fig of ['m', 'v', 'n']) for (let l = 0; l <= 4; l++) {
    const m = P.spec({ figuur: fig, lengte: l }).maten;
    assert.ok(Math.abs(m.punten.kruin - m.punten.kin - 0.26) < 1e-3, 'hoofd blijft 0,26 m');
    assert.ok(Math.abs(m.s - P.SKELET.lengte[l] * P.SKELET.figuurLengte[fig] / 1.8) < 1e-4);
    assert.ok(Math.abs(m.punten.knie - 0.44 * m.s) < 1e-3);
  }
  const a = P.spec({ lengte: 0 }).maten.punten.kruin, b = P.spec({ lengte: 4 }).maten.punten.kruin;
  assert.ok(Math.abs((b - a) - 1.47 * (1.89 - 1.71) / 1.8) < 1e-3);
  for (const z of P.SKELET.zoneVolgorde) {
    const r = ['smal', 'gemiddeld', 'stevig', 'breed'].map((bouw) => P.spec({ bouw }).maten.zone[z]);
    assert.ok(r[0] < r[1] && r[1] < r[2] && r[2] < r[3], 'bouw loopt op in ' + z);
    const n = P.spec({ figuur: 'n', bouw: 'stevig' }).maten.zone[z];
    assert.ok(Math.abs(n - (P.SKELET.zones[z].m[2] + P.SKELET.zones[z].v[2]) / 2) < 1e-4);
  }
  assert.equal(P.spec({ figuur: 'v' }).maten.hoofdBreedte, 0.94);
});

/* ---------- paletten ---------- */
test('paletten: 12 huidtinten met ondertoon en schaduwtabel, vaste kleurlijsten zonder vrije waarden', () => {
  assert.deepEqual(Object.keys(P.HUID), ONTWERP.huid);
  const ondertonen = new Set(Object.values(P.HUID).map((h) => h.ondertoon));
  assert.deepEqual([...ondertonen].sort(), ['koel', 'neutraal', 'olijf', 'warm']);
  assert.deepEqual(P.HUID.h01, Object.assign({}, P.HUID.h01, { b: '#f6dccd', s: '#d2b4a7', d: '#b3968c', h: '#fff1e3', gl: '#ffffff',
    blos: '#fdc2bb', lip: '#eabaaf', l: '#604b43', L: 89, ondertoon: 'koel' }));
  assert.equal(P.HUID.h12.b, '#3a261e'); assert.equal(P.HUID.h12.l, '#220e06'); assert.equal(P.HUID.h07.gl, '#a0c0cc');
  const L = Object.values(P.HUID).map((h) => h.L);
  for (let i = 1; i < L.length; i++) assert.ok(L[i] < L[i - 1], 'L* loopt af');
  for (const h of Object.values(P.HUID)) {
    for (const k of ['b', 's', 'd', 'h', 'gl', 'blos', 'lip', 'l', 'nude']) assert.match(h[k], HEX, h.id + '.' + k);
    assert.equal(h.blosRadiaal, h.L > 55, 'blos radiaal alleen op lichte huid');
  }
  assert.equal(Object.keys(P.HAAR).length, 12);
  assert.deepEqual(P.HAAR.zwart, { b: '#1a161b', s: '#0e0c10', gl: '#4a5266' });
  assert.deepEqual(Object.keys(P.OOG).sort(), ONTWERP['gezicht.oogKleur'].slice().sort());
  assert.equal(Object.keys(P.STOF).length, 32);
  assert.equal(Object.keys(P.STOF_FAMILIES).length, 4);
  for (const f of Object.values(P.STOF_FAMILIES)) assert.equal(Object.keys(f).length, 8);
  assert.deepEqual(Object.keys(P.METAAL), ['goud', 'rose', 'zilver', 'staal', 'zwart']);
  assert.equal(Object.keys(P.OOGSCHADUW).length, 6);
  assert.deepEqual(Object.keys(P.LIP_NAAM), ONTWERP['gezicht.lip']);
  for (const c of P.paletKleuren()) assert.match(c, HEX);
  assert.ok(Object.isFrozen(P.HUID.h05) && Object.isFrozen(P.STOF));
});

test('kapsels, baarden, hoofdbedekking en gezichten volgen advies 03', () => {
  assert.equal(Object.keys(P.KAPSELS).length, 30);
  const lancering = Object.keys(P.KAPSELS).filter((k) => P.KAPSELS[k].pakket === 1);
  assert.deepEqual(lancering.slice().sort(), LANCERING_KAPSELS.slice().sort());
  for (const k of ['afro', 'twists', 'locs', 'cornrows', 'box-braids', 'kort-natuurlijk', 'afro-fade', 'krullen-kort']) {
    assert.ok(P.KAPSELS[k].texturen.includes('kroes'), k + ' kan kroes');
  }
  for (const k of Object.values(P.KAPSELS)) assert.ok(['plat', 'kort', 'volume', 'lang', 'staart'].includes(k.hoedprofiel), k.id);
  assert.deepEqual(P.BAARDEN[0], 'geen'); assert.equal(P.BAARDEN.length, 12);
  assert.equal(P.HOOFDBEDEKKING.length, 5, 'vijf soorten plus geen = zes keuzes');
  assert.equal(Object.keys(P.GEZICHTEN).length, 12);
  const vormen = new Set(Object.values(P.GEZICHTEN).map((g) => P.VORM_VELDEN.map((v) => g[v]).join()));
  assert.equal(vormen.size, 12, 'kant-en-klare gezichten zijn onderling verschillend');
  for (const g of Object.values(P.GEZICHTEN)) for (const v of P.VORM_VELDEN) assert.ok(ONTWERP['gezicht.' + v].includes(g[v]), v);
  const volgorde = P.kapselVolgorde('v');
  assert.equal(volgorde.length, 20);
  assert.ok(P.KAPSELS[volgorde[0]].voor.includes('v'));
});

/* ---------- schoon en controle ---------- */
test('schoon maakt van alles een volledig en geldig persoon, met standaarden per figuur', () => {
  for (const x of [undefined, null, 0, 'kees', [], [1, 2], {}, { lijf: 5 }, { v: 2 }, { haar: { kapsel: 'kuif' } }]) {
    const p = P.schoon(x);
    assert.deepEqual(isVolledigEnGeldig(p), [], JSON.stringify(x));
    assert.equal(P.controle(p).ok, true);
  }
  const m = P.schoon({}), v = P.schoon({ lijf: { figuur: 'v' } });
  assert.equal(m.lijf.bouw, 'gemiddeld'); assert.equal(m.lijf.lengte, 2); assert.equal(m.lijf.leeftijd, 1); assert.equal(m.huid, 'h05');
  assert.equal(m.gezicht.kaak, 'gewoon'); assert.equal(v.gezicht.kaak, 'smal');
  assert.equal(v.gezicht.brauwDikte, 'dun'); assert.equal(v.gezicht.makeup.wimpers, 'vol'); assert.equal(v.gezicht.makeup.blos, 'zacht');
  assert.equal(m.gezicht.makeup.wimpers, 'natuurlijk'); assert.equal(m.gezicht.makeup.blos, 'uit');
  assert.equal(P.schoon({ haar: { kapsel: 'afro', textuur: 'steil' } }).haar.textuur, 'kroes', 'textuur past zich aan het kapsel aan');
  assert.equal(P.schoon({ haar: { kapsel: 'kuif' } }).haar.kapsel, 'kort-klassiek', 'kapsel uit pakket 2 is nog niet geldig');
  assert.equal(P.schoon({ haar: { verf: 'blauw' } }).haar.verf, null, 'verf komt in pakket 2');
});

// Een oud (v2) persoon met een kenmerk: blijft geldig voor de controle, ook nu de speler altijd de man is.
const OUD = P.maak({ figuur: 'm', bouw: 'stevig', lengte: 3, leeftijd: 2, huid: 'h02', kapsel: 'zijscheiding', textuur: 'steil',
  haarkleur: 'donkerblond', baard: 'kortebaard', preset: 'g03', uitstraling: 'koel', oogKleur: 'blauw',
  kenmerken: [{ soort: 'sproeten', mate: 'licht' }] });
const OUD_BANDANA = P.maak({ figuur: 'v', bouw: 'smal', lengte: 1, leeftijd: 0, huid: 'h06', kapsel: 'knot', textuur: 'golvend',
  haarkleur: 'donkerbruin', hoofdbedekking: { soort: 'bandana', kleur: 'bordeaux' }, preset: 'g04' });

test('controle weigert elke ongeldige waarde en noemt het pad', () => {
  const goed = OUD;
  assert.equal(P.controle(goed).ok, true);
  for (const veld of P.VELDEN) {
    for (const slecht of ['x', 99, null, undefined, '', {}, true]) {
      if (veld.waarden.some((w) => w === slecht)) continue;
      const x = kloon(goed); setPad(x, veld.pad, slecht);
      const c = P.controle(x);
      assert.equal(c.ok, false, veld.pad + ' = ' + String(slecht));
      assert.ok(c.fouten.some((f) => f.pad === veld.pad), veld.pad + ' staat in de fouten');
      assert.deepEqual(isVolledigEnGeldig(c.persoon), []);
    }
  }
  const gevallen = [
    (x) => { x.v = 1; }, (x) => { delete x.naam; }, (x) => { x.naam = 'ab'; }, (x) => { x.naam = '1abc'; },
    (x) => { x.naam = 'a'.repeat(17); }, (x) => { x.achtergrond = 'piraat'; }, (x) => { x.extra = 1; }, (x) => { x.lijf.extra = 1; },
    (x) => { x.gezicht.preset = 'g99'; }, (x) => { x.gezicht.preset = 'g05'; }, (x) => { x.haar.kapsel = 'kuif'; },
    (x) => { x.haar.textuur = 'steil'; x.haar.kapsel = 'afro'; }, (x) => { x.haar.hoofdbedekking = { soort: 'pet', kleur: 'zwart' }; },
    (x) => { x.haar.hoofdbedekking = { soort: 'beanie', kleur: '#ff0000' }; }, (x) => { x.haar.hoofdbedekking = { soort: 'beanie' }; }, (x) => { x.haar.hoofdbedekking = { soort: 'hoofddoek', kleur: 'zwart' }; },
    (x) => { x.haar.hoofdbedekking = { soort: 'capuchon', kleur: 'rood', x: 1 }; }, (x) => { x.kenmerken = 'veel'; },
    (x) => { x.kenmerken.push({ soort: 'sproeten', mate: 'licht' }); }, (x) => { x.kenmerken.push({ soort: 'tattoo', plek: 'borst' }); },
    (x) => { x.kenmerken.push({ soort: 'kroon' }); }, (x) => { x.kenmerken.push({ soort: 'bril', vorm: 'rond', kleur: '#000000' }); },
    (x) => { x.kenmerken = Array.from({ length: 7 }, (_, i) => ({ soort: 'litteken', plek: P.KENMERKEN.litteken.plek[i % 6] })); },
    (x) => { x.haar.kleur = '#123456'; }, (x) => { x.huid = '#c99670'; }, (x) => { x.lijf.lengte = '2'; }, (x) => { x.lijf.lengte = 2.5; },
    (x) => { delete x.kenmerken; }, (x) => { delete x.haar.hoofdbedekking; }, (x) => { delete x.gezicht.makeup; },
  ];
  gevallen.forEach((g, i) => {
    const x = kloon(goed); g(x);
    const c = P.controle(x);
    assert.equal(c.ok, false, 'geval ' + i);
    assert.deepEqual(isVolledigEnGeldig(c.persoon), [], 'herstel van geval ' + i);
  });
  // prototypevervuiling via JSON
  const vuil = JSON.parse('{"v":2,"__proto__":{"vies":1},"lijf":{"__proto__":{"figuur":"v"}}}');
  const c = P.controle(vuil);
  assert.equal(c.ok, false);
  assert.equal(c.persoon.lijf.figuur, 'm');
  assert.equal({}.vies, undefined);
});

test('elke combinatie die de controle doorlaat is volledig en geldig (5.000 rommel, 3.000 bijna-geldig)', () => {
  const r = P.stroom('rommel');
  let doorgelaten = 0;
  for (let i = 0; i < 5000; i++) {
    const x = rommel(r);
    const c = P.controle(x);
    assert.deepEqual(isVolledigEnGeldig(c.persoon), [], 'herstel ' + i);
    assert.equal(P.controle(c.persoon).ok, true, 'herstel is goedgekeurd ' + i);
    assert.deepEqual(P.schoon(c.persoon), c.persoon, 'schoon is idempotent ' + i);
    if (c.ok) {
      doorgelaten++;
      assert.deepEqual(isVolledigEnGeldig(x), [], 'doorgelaten ' + i);
      assert.deepEqual(c.persoon, x);
    }
  }
  // Bijna-geldige invoer: een geldig persoon met 1 tot 3 velden op een andere toegestane waarde. Een deel gaat erdoor
  // (en moet dan volledig en geldig zijn), een deel niet (kapsel en textuur passen niet, preset klopt niet meer).
  for (let i = 0; i < 3000; i++) {
    const x = kloon(P.willekeurig('door' + i));
    for (let j = 0, n = 1 + Math.floor(r() * 3); j < n; j++) {
      const v = P.VELDEN[Math.floor(r() * P.VELDEN.length)];
      setPad(x, v.pad, v.waarden[Math.floor(r() * v.waarden.length)]);
    }
    const c = P.controle(x);
    if (c.ok) { doorgelaten++; assert.deepEqual(isVolledigEnGeldig(x), [], 'bijna-geldig ' + i); }
    else assert.ok(c.fouten.length > 0);
  }
  assert.ok(doorgelaten > 500, 'doorgelaten: ' + doorgelaten);
});

test('preset volgt uit de onderdelen; een losse keuze maakt het gezicht eigen', () => {
  const p = P.maak({ preset: 'g03' });
  assert.equal(p.gezicht.preset, 'g03');
  for (const v of P.VORM_VELDEN) assert.equal(p.gezicht[v], P.GEZICHTEN.g03[v]);
  const q = P.maak({ preset: 'g03', neus: 'haak' });
  assert.equal(q.gezicht.preset, 'eigen'); assert.equal(q.gezicht.neus, 'haak'); assert.equal(q.gezicht.vorm, P.GEZICHTEN.g03.vorm);
  const r = P.maak(Object.assign({ preset: 'eigen' }, P.GEZICHTEN.g07));
  assert.equal(r.gezicht.preset, 'g07');
  assert.equal(P.sleutel(r), P.sleutel(P.maak({ preset: 'g07' })), 'zelfde gezicht, zelfde sleutel');
});

/* ---------- sleutel ---------- */
test('sleutel: zelfde keuzes geven altijd dezelfde sleutel', () => {
  for (let i = 0; i < 200; i++) {
    const p = P.willekeurig(i);
    const k = P.sleutel(p);
    assert.equal(P.sleutel(kloon(p)), k);
    assert.equal(P.sleutel(omgekeerd(p)), k, 'volgorde van velden telt niet');
    const anders = kloon(p); anders.kenmerken.reverse(); anders.naam = 'Iemand Anders'; anders.achtergrond = 'bokser';
    assert.equal(P.sleutel(anders), k, 'naam, achtergrond en volgorde van kenmerken veranderen het uiterlijk niet');
    // de spec draagt de leeftijdstrap in zijn sleutel (zonder rang: die van de persoon)
    assert.equal(P.spec(p).sleutel, k + '.t' + p.lijf.leeftijd);
    assert.equal(P.sleutel(P.spec(p)), k + '.t' + p.lijf.leeftijd);
    assert.match(k, new RegExp('^p' + P.TEKENAAR_VERSIE + '\\.[0-9a-z]+(-[0-9a-z]+)?$'));
  }
  assert.equal(P.sleutel(P.maak({ figuur: 'v', huid: 'h03' })), P.sleutel(P.maak({ lijf: { figuur: 'v' }, huid: 'h03' })));
});

test('sleutel: elke andere keuze geeft een andere sleutel', () => {
  for (const basis of P.VOORBEELDEN) {
    const k0 = P.sleutel(basis), gezien = new Map([[k0, 'basis']]);
    const probeer = (naam, x) => {
      const c = P.controle(x);
      if (!c.ok) return;                                   // alleen geldige keuzes tellen
      const k = P.sleutel(x);
      assert.ok(!gezien.has(k), naam + ' botst met ' + gezien.get(k));
      gezien.set(k, naam);
    };
    for (const veld of P.VELDEN) for (const w of veld.waarden) {
      if (lees(basis, veld.pad) === w) continue;
      const x = kloon(basis); setPad(x, veld.pad, w);
      if (veld.pad.startsWith('gezicht.') && P.VORM_VELDEN.includes(veld.pad.slice(8))) x.gezicht.preset = P.schoon(x).gezicht.preset;
      probeer(veld.pad + '=' + w, x);
    }
    for (const soort of P.HOOFDBEDEKKING) for (const kleur of ['zwart', 'marine', 'mint']) {
      const x = kloon(basis); x.haar.hoofdbedekking = { soort, kleur };
      if (JSON.stringify(x.haar.hoofdbedekking) === JSON.stringify(basis.haar.hoofdbedekking)) continue;
      probeer('hoofdbedekking ' + soort + ' ' + kleur, x);
    }
    for (const [soort, def] of Object.entries(P.KENMERKEN)) {
      const velden = Object.keys(def);
      const combis = velden.reduce((acc, v) => acc.flatMap((a) => def[v].map((w) => Object.assign({}, a, { [v]: w }))), [{ soort }]);
      for (const k of combis) {
        const x = kloon(basis); x.kenmerken = x.kenmerken.concat([k]);
        probeer('kenmerk ' + JSON.stringify(k), x);
      }
    }
    assert.ok(gezien.size > 200);
  }
});

test('sleutel: duizend willekeurige uiterlijken, sleutel en uiterlijk horen één op één bij elkaar', () => {
  const opUiterlijk = new Map(), opSleutel = new Map();
  const uiterlijk = (p) => { const x = kloon(p); delete x.naam; delete x.achtergrond; x.kenmerken = x.kenmerken.map((k) => JSON.stringify(k)).sort(); return JSON.stringify(x); };
  for (let i = 0; i < 1000; i++) {
    const p = P.willekeurig('uniek-' + i), u = uiterlijk(p), k = P.sleutel(p);
    if (opUiterlijk.has(u)) assert.equal(opUiterlijk.get(u), k); else opUiterlijk.set(u, k);
    if (opSleutel.has(k)) assert.equal(opSleutel.get(k), u); else opSleutel.set(k, u);
  }
  assert.ok(opSleutel.size > 990, 'bijna allemaal verschillend: ' + opSleutel.size);
});

/* ---------- spec ---------- */
function kleurenIn(x, uit) {
  if (typeof x === 'string' && x[0] === '#') uit.push(x);
  else if (x && typeof x === 'object') for (const v of Object.values(x)) kleurenIn(v, uit);
  return uit;
}
test('spec: van losse keuzes een geldige spec met alleen paletkleuren', () => {
  const palet = P.paletKleuren();
  const s = P.spec({ figuur: 'n', huid: 'h12', kapsel: 'afro', haarkleur: 'platina', baard: 'sik', baardKleur: 'zwart',
    lip: 'l1', oogschaduw: 'goud', hoofdbedekking: { soort: 'durag', kleur: 'paars' },
    kenmerken: [{ soort: 'piercing', plek: 'oor' }, { soort: 'tattoo', plek: 'onderarm-l', motief: 'zwaluw' }] });
  assert.equal(s.soort, 'spec');
  assert.equal(s.haar.textuur, 'kroes');
  assert.equal(s.haar.kleur.b, P.HAAR.platina.b);
  assert.equal(s.haar.baardKleur.b, P.HAAR.zwart.b);
  assert.equal(s.huid.b, '#3a261e');
  assert.equal(s.gezicht.lip.c, P.HUID.h12.nude);
  assert.equal(s.haar.hoofdbedekking.kleur.c, P.STOF.paars.c);
  assert.equal(s.kenmerken[0].plek, 'oorlel');
  assert.equal(s.kenmerken[0].metaal.c, P.METAAL.goud);
  assert.deepEqual(s.stukken, []);
  for (const c of kleurenIn(s, [])) assert.ok(palet.has(c), 'paletkleur: ' + c);
  for (let i = 0; i < 300; i++) for (const c of kleurenIn(P.spec(P.willekeurig(i)), [])) assert.ok(palet.has(c), c);
  assert.deepEqual(P.spec(P.VOORBEELDEN[1]), P.spec(kloon(P.VOORBEELDEN[1])), 'spec is deterministisch');
  // rommel als invoer geeft nog steeds een spec
  assert.equal(P.spec('onzin').soort, 'spec');
  assert.equal(P.spec({ lijf: { lengte: 99 } }).maten.s, 1);
});

test('spec: situatie bajes maakt de hoofdbedekking effen grijs en krijgt een eigen sleutel', () => {
  const p = OUD_BANDANA;
  assert.equal(p.haar.hoofdbedekking.soort, 'bandana');
  const vrij = P.spec(p), bajes = P.spec(p, {}, { situatie: 'bajes' });
  assert.equal(vrij.haar.hoofdbedekking.kleur.id, 'bordeaux');
  assert.equal(bajes.haar.hoofdbedekking.soort, 'bandana', 'de hoofdbedekking blijft');
  assert.equal(bajes.haar.hoofdbedekking.kleur.id, 'grijs');
  assert.notEqual(bajes.sleutel, vrij.sleutel);
  assert.equal(bajes.persoon, vrij.persoon);
  assert.equal(P.spec(p, {}, { situatie: 'feest' }).situatie, null);
});

test('spec: stukken van de catalogus (later) komen in spec en sleutel', () => {
  const p = P.VOORBEELDEN[0];
  try {
    P.stukken = (persoon, aan) => Object.keys(aan).sort().map((plek) => ({ plek, snit: aan[plek].id, c: P.STOF[aan[plek].kleur].c }));
    const a = P.spec(p, { bovenlijf: { id: 'tee', kleur: 'rood' } }), b = P.spec(p, { bovenlijf: { id: 'tee', kleur: 'blauw' } });
    assert.equal(a.stukken.length, 1);
    assert.notEqual(a.sleutel, b.sleutel);
    assert.equal(a.sleutel, P.spec(p, { bovenlijf: { id: 'tee', kleur: 'rood' } }).sleutel);
  } finally { P.stukken = null; }
});

/* ---------- voorbeeldpersonen ---------- */
test('acht voorbeeldpersonen: allemaal dezelfde man (één model), elk met een eigen huid, haar of baard', () => {
  const V = P.VOORBEELDEN;
  assert.equal(V.length, 8);
  V.forEach((p, i) => {
    assert.equal(P.controle(p).ok, true, 'voorbeeld ' + (i + 1) + ' is geldig');
    assert.deepEqual(isVolledigEnGeldig(p), []);
    assert.equal(P.isMan(p), true, 'voorbeeld ' + (i + 1) + ' is de man');
    assert.equal(p.lijf.figuur, 'm'); assert.equal(p.lijf.bouw, 'stevig'); assert.equal(p.lijf.leeftijd, 0);
    assert.equal(p.haar.hoofdbedekking, null);
    assert.ok(P.KEUZE.huid.includes(p.huid));
  });
  assert.deepEqual(P.keuzes(V[0]), Object.assign({}, P.KEUZE_STD, { haarkleur: 'zwart' }));
  assert.equal(new Set(V.map((p) => P.sleutel(p))).size, 8);
  assert.equal(new Set(P.START_KLEUR).size, 8);
  for (const k of P.START_KLEUR) assert.ok(P.STOF[k], k);
  assert.ok(Object.isFrozen(V[0]) && Object.isFrozen(V[0].lijf), 'voorbeelden zijn bevroren');
});

/* ---------- één model en leeftijd (besluit eigenaar 18 december) ---------- */
test('man: alleen de keuzes van de speler, oude en onbekende waarden vallen stil terug op de standaard', () => {
  const k = { huid: 'h09', snit: 'krul', haarkleur: 'blond', baard: 'kort', litteken: 'kin', tattoo: 'nek', motief: 'anker' };
  const m = P.man(k);
  assert.equal(P.controle(m).ok, true);
  assert.equal(P.isMan(m), true);
  assert.deepEqual(P.keuzes(m), k, 'heen en terug');
  assert.deepEqual(P.man(m), m, 'man is idempotent');
  // het formaat van de tekenaar mag ook
  assert.deepEqual(P.keuzes(P.man({ huid: 'h02', haar: { snit: 'kaal', kleur: 'zwart' }, baard: 'snor' })),
    Object.assign({}, P.KEUZE_STD, { huid: 'h02', snit: 'kaal', haarkleur: 'zwart', baard: 'snor' }));
  // oud persoon (vrouw, ander kapsel, huid buiten de keuze) wordt de man met de standaard waar niets past
  const oud = P.man(OUD_BANDANA);
  assert.equal(oud.lijf.figuur, 'm'); assert.equal(oud.lijf.bouw, 'stevig'); assert.equal(oud.haar.hoofdbedekking, null);
  assert.equal(oud.huid, P.KEUZE_STD.huid); assert.equal(P.keuzes(oud).snit, P.KEUZE_STD.snit);
  assert.equal(P.keuzes(oud).haarkleur, 'donkerbruin', 'een haarkleur die past blijft');
  // rommel valt nooit om
  for (const x of [null, 3, 'x', [], { huid: '#fff', snit: 'hanenkam', baard: 99, kenmerken: 'veel', lijf: { leeftijd: 9 } },
    JSON.parse('{"__proto__":{"vies":1},"haar":{"__proto__":{"snit":"kaal"}}}')]) {
    const p = P.man(x);
    assert.deepEqual(isVolledigEnGeldig(p), []);
    assert.equal(P.isMan(p), true);
  }
  assert.equal({}.vies, undefined);
  assert.equal(P.controleMan(null).ok, false);
  assert.equal(P.controleMan({ figuur: 'v', bouw: 'breed', onzin: 1 }).ok, true);
  assert.equal(P.controleMan({ figuur: 'v' }).persoon.lijf.figuur, 'm');
});

test('leeftijd: vijf trappen over twintig rangen; de rang gaat mee naar de tekenaar en in de sleutel', () => {
  const trap = (r) => P.trapVanRang(r);
  assert.deepEqual([0, 3, 4, 7, 8, 11, 12, 15, 16, 19, 25, -1].map(trap), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 0]);
  const m = P.VOORBEELDEN[0];
  const s0 = P.spec(m, {}, { rang: 0 }), s8 = P.spec(m, {}, { rang: 8 }), s19 = P.spec(m, {}, { rang: 19 });
  assert.deepEqual([s0.leeftijd, s8.leeftijd, s19.leeftijd], [0, 2, 4]);
  assert.deepEqual([s0.man.leeftijd, s8.man.leeftijd, s19.man.leeftijd], [0, 2, 4]);
  assert.equal(s19.lijf.leeftijd, 3, 'de oude tekenaar kent 0..3');
  assert.equal(new Set([s0.sleutel, s8.sleutel, s19.sleutel]).size, 3, 'elke trap een eigen sleutel');
  assert.match(s8.sleutel, /\.t2$/);
  assert.equal(P.spec(m, {}, { leeftijd: 3 }).leeftijd, 3);
  assert.deepEqual(s8.man, { huid: 'h05', haar: { snit: 'opgeschoren', kleur: 'zwart' }, baard: 'stoppels', leeftijd: 2, kenmerken: [] });
  // de server zet de trap van een ander in de persoon; zonder rang in de opties telt die
  const ander = P.metLeeftijd(m, 13);
  assert.equal(ander.lijf.leeftijd, 3);
  assert.equal(P.spec(ander).leeftijd, 3);
  assert.equal(P.controle(ander).ok, true);
});

test('leeftijd: in de browser krijgt je eigen personage zonder opties de trap van je rang van nu', () => {
  const ch = P.man({ huid: 'h07', snit: 'kaal' });
  const oudS = globalThis.S, oudT = globalThis.T;
  try {
    globalThis.S = { profiel: { char: ch } };
    for (const [rang, t] of [[0, 0], [8, 2], [19, 4]]) {
      globalThis.T = { tegoed: { rang, xp: 0 } };
      assert.equal(P.spec(ch).leeftijd, t, 'rang ' + rang);
      assert.equal(P.spec(JSON.parse(JSON.stringify(ch))).leeftijd, t, 'ook een kopie (schoon) van je eigen personage');
    }
    assert.equal(P.spec(P.man({ huid: 'h02' })).leeftijd, 0, 'een ander niet');
  } finally { globalThis.S = oudS; globalThis.T = oudT; }
});

/* ---------- willekeurig ---------- */
test('willekeurig: duizend personen op een vast zaad zijn allemaal geldig en herhaalbaar', () => {
  const r = P.stroom(20261210);
  const sleutels = new Set();
  for (let i = 0; i < 1000; i++) {
    const zaad = Math.floor(r() * 1e9);
    const p = P.willekeurig(zaad);
    assert.equal(P.controle(p).ok, true, 'zaad ' + zaad);
    assert.deepEqual(isVolledigEnGeldig(p), [], 'zaad ' + zaad);
    assert.deepEqual(P.willekeurig(zaad), p, 'zelfde zaad, zelfde persoon');
    if (p.lijf.leeftijd < 2) assert.ok(!['grijs', 'wit'].includes(p.haar.kleur), 'geen grijs haar onder de veertig');
    if (p.lijf.figuur === 'v') assert.equal(p.haar.baard, 'geen');
    sleutels.add(P.sleutel(p));
  }
  assert.ok(sleutels.size > 990, 'genoeg verschil: ' + sleutels.size);
  assert.deepEqual(P.willekeurig('tekst'), P.willekeurig('tekst'));
  assert.notDeepEqual(P.willekeurig(1), P.willekeurig(2));
  // verdeling ziet er echt uit: alle figuren, huidtinten en lanceringskapsels komen voor
  const alle = Array.from({ length: 1000 }, (_, i) => P.willekeurig('verdeling' + i));
  assert.equal(new Set(alle.map((p) => p.lijf.figuur)).size, 3);
  assert.equal(new Set(alle.map((p) => p.huid)).size, 12);
  assert.equal(new Set(alle.map((p) => p.haar.kapsel)).size, 20);
  for (const rol of P.ROLLEN) assert.equal(P.controle(P.willekeurig(7, { rol })).ok, true, rol);
});

test('willekeurig: slotjes per groep houden de waarde van de basis (duizend keer)', () => {
  const r = P.stroom('slotjes');
  for (let i = 0; i < 1000; i++) {
    const basis = P.willekeurig(Math.floor(r() * 1e9));
    const slot = P.GROEPEN.filter(() => r() < 0.4);
    const opties = { basis, slotjes: i % 2 ? slot : Object.fromEntries(slot.map((g) => [g, true])) };
    const p = P.willekeurig(Math.floor(r() * 1e9), opties);
    assert.equal(P.controle(p).ok, true);
    for (const g of slot) for (const pad of P.groepPaden(g)) {
      assert.deepEqual(lees(p, pad), lees(basis, pad), 'slotje ' + g + ' houdt ' + pad);
    }
    assert.equal(p.naam, basis.naam);
  }
  // alles op slot = de basis; niets op slot = iets anders
  const b = P.VOORBEELDEN[4];
  assert.deepEqual(P.willekeurig(3, { basis: b, slotjes: P.GROEPEN }), kloon(b));
  assert.notEqual(P.sleutel(P.willekeurig(3, { basis: b })), P.sleutel(b));
  // elke groep heeft paden, en samen dekken ze elk veld
  const gedekt = new Set(P.GROEPEN.flatMap((g) => P.groepPaden(g)));
  for (const v of P.VELDEN) assert.ok(gedekt.has(v.pad), v.pad);
  for (const pad of ['haar.hoofdbedekking', 'kenmerken', 'gezicht.preset']) assert.ok(gedekt.has(pad), pad);
});

test('leeftijd: de regel in de schil (ui/man-kiezer.js, voor de tekenaar er is) is gelijk aan gedeeld/persoon/leeftijd.js', () => {
  const vm = require('node:vm');
  const fs = require('node:fs');
  const path = require('node:path');
  const L = require('../../gedeeld/persoon/leeftijd.js');
  const doos = { OW: { h: () => ({}) } };
  doos.globalThis = doos;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../public/klik/src/ui/man-kiezer.js'), 'utf8'), doos);
  for (let r = -2; r <= 25; r++) assert.equal(doos.OW.leeftijd.trapVan(r), L.trapVanRang(r), 'rang ' + r);
  assert.equal(require('../../public/klik/src/teksten/eerste-dag.js').jaren.length, L.TRAPPEN.length, 'één regel per trap');
});
