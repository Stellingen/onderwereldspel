'use strict';
// M1-01 en M1-02: de bundelaar, de sjablonen en de bundels zelf (ontwerp 02 §2.1 tot §2.4, advies 02-techniek/01).
//  - bundels.json klopt, elke genoemde map en elk bestand bestaat of is een map die later komt;
//  - plakken zonder iets weg te laten, kop per bestand, hash in de naam, regelkaart terug naar bestand en regel;
//  - een syntaxfout of @import houdt de bundel tegen, met bestand en regel; 'use strict' geeft een waarschuwing;
//  - kern en klik draaien in een vm met een kaal document zonder ReferenceError en zetten geen andere globals dan OW, S, T, MG;
//  - het sjabloon van /game: alleen scripts met src, geen inline script, niets van /js/ of /css/, zeven verzoeken.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const { maakBundelaar, leesLijst, BundelFout, LIJST, ROOT } = require('../../server/lib/bundel');
const { maakSjabloon, jsonInScript, appVer, asset, assetHash } = require('../../server/lib/sjabloon');

function tijdelijkeMap(bestanden) {
  const map = fs.mkdtempSync(path.join(os.tmpdir(), 'ow-bundel-'));
  for (const [rel, inhoud] of Object.entries(bestanden)) {
    const p = path.join(map, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, inhoud);
  }
  return map;
}

test('bundels.json: kern en klik bestaan, elk genoemd bestand bestaat, niets dubbel', () => {
  const def = leesLijst(ROOT, LIJST);
  assert.ok(def.kern.js.length > 5);
  assert.equal(def.kern.js[0], 'public/klik/src/kern/ow.js', 'ow.js eerst');
  assert.equal(def.klik.js[def.klik.js.length - 1], 'public/klik/src/kern/start.js', 'start.js laatst');
  assert.ok(def.klik.css.length >= 1);
  assert.equal(def.klik.css[0], 'public/klik/src/css/00-lagen.css', 'de lagen staan vooraan');
  for (const naam of Object.keys(def)) for (const soort of ['js', 'css']) {
    for (const f of def[naam][soort]) {
      assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} bestaat`);
      assert.ok(!/^public\/(js|css)\//.test(f), `${f}: nooit iets van het bevroren verhaal`);
    }
  }
});

test('plakken: kop per bestand, BOM eraf, regeleinde erachter, hash in de url, regelkaart', () => {
  const map = tijdelijkeMap({
    'b.json': JSON.stringify({ een: { js: ['src/a.js', 'src/map/', 'src/z.js'], css: ['src/s.css'] } }),
    'src/a.js': '﻿// a\nvar a = 1',
    'src/map/b.js': 'var b = 2;\nvar b2 = 3;\n',
    'src/map/c.js': 'var c = 3;\n',
    'src/map/niet.css': 'x{}',
    'src/z.js': 'var z = a + b + c;\n',
    'src/s.css': '@layer basis{x{color:red}}'
  });
  try {
    const b = maakBundelaar({ root: map, lijst: path.join(map, 'b.json') }).bouw();
    const js = b.geef('een', 'js');
    const tekst = js.ruw.toString('utf8');
    assert.ok(tekst.startsWith('/* ==== src/a.js ==== */\n// a\nvar a = 1\n;\n/* ==== src/map/b.js ==== */\n'));
    assert.ok(!tekst.includes('﻿'));
    assert.deepEqual(js.bestanden, ['src/a.js', 'src/map/b.js', 'src/map/c.js', 'src/z.js']);
    assert.match(js.url, /^\/b\/een\.[0-9a-f]{10}\.js$/);
    assert.equal(b.url('een', 'css'), b.geef('een', 'css').url);
    assert.equal(zlib.gunzipSync(js.gz).toString(), tekst);
    // regel 3 van de bundel is regel 2 van a.js? Nee: regel 1 kop, 2 en 3 zijn a.js
    const regels = tekst.split('\n');
    const plek = regels.indexOf('var b2 = 3;') + 1;
    assert.deepEqual(b.terug('een', plek), { bestand: 'src/map/b.js', regel: 2 });
    assert.ok(b.zoek('een', js.hash, 'js'));
    assert.equal(b.zoek('een', '0000000000', 'js'), null);
  } finally { fs.rmSync(map, { recursive: true, force: true }); }
});

test('kapot: syntaxfout en dubbele const met bestand en regel; @import in css; ontbrekend bestand', () => {
  const geval = (bestanden, verwacht) => {
    const map = tijdelijkeMap(bestanden);
    try {
      assert.throws(() => maakBundelaar({ root: map, lijst: path.join(map, 'b.json') }).bouw(),
        e => e instanceof BundelFout && verwacht.test(e.message), verwacht.toString());
    } finally { fs.rmSync(map, { recursive: true, force: true }); }
  };
  geval({ 'b.json': '{"x":{"js":["a.js","b.js"]}}', 'a.js': 'var a = 1;\n', 'b.js': 'var b = 1;\nvar c = (;\n' }, /b\.js:2/);
  geval({ 'b.json': '{"x":{"js":["a.js","b.js"]}}', 'a.js': 'const a = 1;\n', 'b.js': '\nconst a = 2;\n' }, /b\.js:2/);
  geval({ 'b.json': '{"x":{"css":["a.css"]}}', 'a.css': '/* @import in commentaar telt niet */\n@import url(x.css);\n' }, /a\.css:2: @import/);
  geval({ 'b.json': '{"x":{"js":["weg.js"]}}' }, /weg\.js ontbreekt/);
  geval({ 'b.json': '{"x":{"js":["../buiten.js"]}}' }, /mag niet/);
});

test("'use strict' bovenaan een bestand geeft een waarschuwing, geen fout", () => {
  const map = tijdelijkeMap({ 'b.json': '{"x":{"js":["a.js"]}}', 'a.js': "// kop\n'use strict';\nvar a;\n" });
  const meldingen = [];
  try {
    maakBundelaar({ root: map, lijst: path.join(map, 'b.json'), log: { let: (m, x) => meldingen.push(x.melding), fout() {} } }).bouw();
    assert.ok(meldingen.some(m => /use strict/.test(m)));
  } finally { fs.rmSync(map, { recursive: true, force: true }); }
});

test('ontwikkeling: een gewijzigd bestand geeft een nieuwe bundel; een kapot bestand een fout zonder te gooien', async () => {
  const map = tijdelijkeMap({ 'b.json': '{"x":{"js":["a.js"]}}', 'a.js': 'var a = 1;\n' });
  try {
    const b = maakBundelaar({ root: map, lijst: path.join(map, 'b.json'), dev: true, log: { let() {}, fout() {} } }).bouw();
    const eerst = b.url('x', 'js');
    assert.equal(b.geef('x', 'js').gz, null, 'geen compressie in ontwikkeling');
    await new Promise(r => setTimeout(r, 550));
    fs.writeFileSync(path.join(map, 'a.js'), 'var a = 2;\n');
    fs.utimesSync(path.join(map, 'a.js'), new Date(), new Date(Date.now() + 2000));
    assert.equal(b.vers(), null);
    assert.notEqual(b.url('x', 'js'), eerst);
    await new Promise(r => setTimeout(r, 550));
    fs.writeFileSync(path.join(map, 'a.js'), 'var a = (;\n');
    fs.utimesSync(path.join(map, 'a.js'), new Date(), new Date(Date.now() + 4000));
    const f = b.vers();
    assert.ok(f instanceof BundelFout && /a\.js:1/.test(f.message));
  } finally { fs.rmSync(map, { recursive: true, force: true }); }
});

test('sjabloon: vaste plekken bij het maken, NONCE en OPSTART per verzoek, JSON veilig in een scriptblok', () => {
  const b = maakBundelaar({ log: { let() {}, fout() {} }, comprimeer: false }).bouw();
  const sj = maakSjabloon('<script src="{{JS:kern}}"></script><b>{{VER}}</b><i nonce="{{NONCE}}">{{OPSTART}}</i><a href="{{ASSET:/fonts/bitter-nl-700.woff2}}">',
    { bundelaar: b, ver: 'abc' });
  assert.deepEqual(sj.vrij.sort(), ['NONCE', 'OPSTART']);
  const html = sj.vul({ NONCE: 'n1', OPSTART: jsonInScript({ x: '</script><!-- ' }) });
  assert.ok(html.includes(`src="${b.url('kern', 'js')}"`));
  assert.ok(html.includes('<b>abc</b>'));
  assert.ok(html.includes(`/fonts/bitter-nl-700.woff2?v=${assetHash('/fonts/bitter-nl-700.woff2')}`));
  assert.ok(!html.includes('</script><!--'), 'geen afsluiter uit de gegevens');
  assert.equal(JSON.parse(html.match(/<i nonce="n1">(.*)<\/i>/)[1]).x, '</script><!-- ');
  assert.throws(() => sj.vul({ NONCE: 'x' }), /OPSTART ontbreekt/);
  assert.throws(() => maakSjabloon('{{JS:bestaatniet}}', { bundelaar: b }), /bestaat niet/);
  assert.equal(asset('/fonts/bestaat-niet.woff2'), '/fonts/bestaat-niet.woff2');
  assert.match(appVer(b, ['x']), /^[0-9a-f]{12}$/);
  assert.notEqual(appVer(b, ['x']), appVer(b, ['y']));
});

test('public/klik/game.html: strikt, zeven verzoeken, niets van het verhaal', () => {
  const html = fs.readFileSync(path.join(ROOT, 'public', 'klik', 'game.html'), 'utf8');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  for (const [, attr, inhoud] of scripts) {
    if (/type="application\/json"/.test(attr)) { assert.match(attr, /nonce="\{\{NONCE\}\}"/); continue; }
    assert.match(attr, /src="\{\{JS:[a-z]+\}\}"/, 'alleen scripts uit een bundel');
    assert.equal(inhoud.trim(), '', 'geen inline script');
  }
  assert.ok(!/\son[a-z]+=/i.test(html), 'geen inline handler');
  assert.ok(!/(href|src)="\/?(js|css)\//.test(html), 'niets van /js/ of /css/');
  assert.ok(!/fonts\.googleapis|fonts\.gstatic/.test(html));
  const verzoeken = [
    ...html.matchAll(/<script\b[^>]*\ssrc="/g), ...html.matchAll(/<link rel="stylesheet"/g), ...html.matchAll(/<link rel="preload"/g)
  ].length;
  assert.equal(verzoeken + 1, 7, 'HTML, 2 scripts, 1 stylesheet, 3 fonts');
  for (const m of html.matchAll(/<link rel="preload" href="([^"]+)" as="font"/g)) {
    const css = fs.readFileSync(path.join(ROOT, 'public', 'klik', 'src', 'css', '01-fonts.css'), 'utf8');
    assert.ok(css.includes(`url(${m[1]})`), `${m[1]} staat precies zo in 01-fonts.css (anders twee keer geladen)`);
  }
  assert.match(html, /<style nonce="\{\{NONCE\}\}">/);
});

// kaal document: genoeg om de bundels te laden zonder browser
function kaleWereld() {
  const luisteraars = [];
  const el = () => ({ classList: { add() {}, toggle() {} }, setAttribute() {}, removeAttribute() {}, append() {}, querySelector: () => null,
    querySelectorAll: () => [], cloneNode() { return el(); }, content: {}, textContent: '', hidden: true });
  const document = {
    hidden: false, documentElement: el(), activeElement: null,
    createElement: el, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
    addEventListener: (s, f) => luisteraars.push(s), title: ''
  };
  const ctx = {
    console: { log() {}, warn() {}, error() {} }, document, location: { pathname: '/game', hash: '', reload() {}, assign() {} },
    history: { pushState() {}, replaceState() {} }, navigator: { onLine: true }, performance: { timeOrigin: 1.7e12, now: () => 5 },
    setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    addEventListener() {}, crypto: { getRandomValues: a => a }, CSS: { escape: s => s }, Node: function Node() {},
    sessionStorage: { getItem: () => null, setItem() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    Intl, Date, Math, JSON, Promise, Map, Set, Array, Object, String, Number, Boolean, RegExp, Error, TypeError, RangeError,
    Uint8Array, Symbol, encodeURIComponent, isFinite, parseInt, parseFloat
  };
  ctx.window = ctx;
  return { ctx, luisteraars };
}

test('kern en klik draaien in een vm zonder ReferenceError en maken alleen OW, S en T globaal', () => {
  const b = maakBundelaar({ log: { let() {}, fout() {} }, comprimeer: false }).bouw();
  const { ctx, luisteraars } = kaleWereld();
  vm.createContext(ctx);
  const voor = new Set(Object.getOwnPropertyNames(ctx));
  new vm.Script(b.geef('kern', 'js').ruw.toString(), { filename: 'kern.js' }).runInContext(ctx);
  new vm.Script(b.geef('klik', 'js').ruw.toString(), { filename: 'klik.js' }).runInContext(ctx);
  const erbij = Object.getOwnPropertyNames(ctx).filter(k => !voor.has(k)).sort();
  assert.deepEqual(erbij.filter(k => !['OW', 'S', 'T', 'MG'].includes(k)), [], 'geen andere globals');
  const OW = ctx.OW;
  for (const f of ['h', 'ruw', 'nu', 'tot', 'wekker', 'cdBalk', 'na', 'eens', 'naTekenen', 'vak', 'tekst', 'lijst', 'actie', 'doe',
    'brug', 'pagina', 'ga', 'morph', 'ulid', 'yield']) assert.equal(typeof OW[f], 'function', `OW.${f}`);
  for (const x of ['api', 'klok', 'staat', 'tegoed', 'bewaar', 'router', 'tijd', 'standSchema', 'regels', 'bronnen', 'grenzen']) assert.ok(OW[x], `OW.${x}`);
  // de opstart faalt netjes (geen opstartgegevens in een kaal document) en wordt vastgelegd
  assert.ok(OW.fouten.some(f => f.waar === 'start'));
  // één luisteraar per soort op document
  for (const s of ['click', 'input', 'change', 'submit', 'keydown']) assert.equal(luisteraars.filter(x => x === s).length, 1, s);
  // T is alleen te lezen
  assert.throws(() => vm.runInContext('T = {}', ctx), /alleen van de server/);
  assert.throws(() => vm.runInContext('"use strict"; T.tegoed = 1', ctx), e => e.name === 'TypeError');
  // OW.h escapet, ruw niet, lijsten worden aan elkaar gezet
  assert.equal(OW.h`<b title="${'"x"'}">${'<i>'}${OW.ruw('<u>')}${['a', OW.ruw('<s>')]}</b>`.html, '<b title="&quot;x&quot;">&lt;i&gt;<u>a<s></b>');
  // ULID: 26 tekens Crockford
  assert.match(OW.ulid(), /^[0-9A-HJKMNP-TV-Z]{26}$/);
  // de brug leest alleen letterlijke waarden
  assert.equal(JSON.stringify(OW.brug.lees(`'a', 2, -1.5, true, null, "b\\"c"`)), JSON.stringify(['a', 2, -1.5, true, null, 'b"c']));
  assert.throws(() => OW.brug.lees('alert(1)'), /letterlijke/);
  assert.throws(() => OW.brug.lees('x'), /letterlijke/);
});
