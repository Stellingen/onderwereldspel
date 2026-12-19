'use strict';
// M3-05, M3-10 en M3-11: je eigen personage in elke minigame (ontwerp 06 v2 §2.2, §2.3, §9 en "hoe we testen"; advies 06-06
// §3.10), het portret met tussenopslag en de spritebladen.
//
// Node (geen browser; voor de bladen een nep-canvas, dus alleen het rekenwerk van de tekenaar):
//   1. PERSOON_IN_SPEL (gedeeld/mg/persoon-in-spel.js) heeft elk spel dat zich met een persoon registreert, met dezelfde rijen
//      en hoogte als de registratie; elke rij (nu en straks) bestaat als sprite-rij;
//   2. in de spelcode staan de oude vaste huidkleuren en tekenfuncties niet meer; geen testpersoon in de minigametests draagt
//      religieuze kleding;
//   3. alle rijen bouwen zonder fout met de verwachte beeldnamen en ankers; nieuwe houdingen staan alleen als ze ontbraken;
//   4. CPU-tijd van een blad met je eigen sprites (rekenwerk, Node): mediaan onder 150 ms.
// Chromium, op een eigen server (poort 4100-4199, eigen database):
//   5. portret en beeld: tussenopslag in het geheugen, daarna uit IndexedDB; oude versies worden opgeruimd; het silhouet
//      staat meteen in het canvas op dezelfde maat; de pop (heel lichaam) blijft binnen 120 ms bij 4× vertraging;
//   6. elk spel met de testpersoon h12, platina haar, bovenlijf #00ff7f: de testkleur en de huid in beeld, 0 pixels in de oude
//      vaste huidkleuren, tijdens het spelen geen SVG, geen sprite, geen lijst en geen decode;
//   7. wisselen naar magenta geeft een ander blad (magenta wel, groen niet); nog eens zonder wijziging komt uit de opslag;
//      Persoon.vooraf en een tik op een klusrij bouwen het blad vooraf, zodat het spel het uit de opslag krijgt.
// Draaien: node --test tests/speel/mg/eigen-persoon.test.js   (OW_EP_POORT kiest de poort, standaard de eerste vrije vanaf 4150)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..', '..');
const PERSOON = require(path.join(ROOT, 'gedeeld/persoon/persoon.js'));
const PIS = require(path.join(ROOT, 'gedeeld/mg/persoon-in-spel.js'));
const TEKEN = path.join(ROOT, 'public/klik/src/mg/teken');

// de testpersoon van het ontwerp: huid h12, platina haar; het bovenlijf in #00ff7f komt via Persoon.testkleding (alleen hier)
const TESTPERSOON = PERSOON.maak({ figuur: 'm', bouw: 'gemiddeld', huid: 'h12', kapsel: 'halflang-los', haarkleur: 'platina' });
const KLEDING = (kleur) => ({ boven: 'tee', bovenKleur: kleur, onder: 'jeans', onderKleur: 'marine', schoen: 'sneaker', schoenKleur: 'wit' });
const GROEN = '#00ff7f', MAGENTA = '#ff00ff';
const OUDE_HUID = ['#c99b7a', '#c69a7a', '#e6b48a', '#d9a77c'];
const VERBODEN = ['flDrawRunner', 'jgMan', 'hitPerson', 'hitLook', 'HIT_SKIN', 'dollSvg'];
const RELIGIEUS = /hoofddoek|tulband|keppel|kruisje/;

// =====================================================================================================================
// Node: de tekenaar met een nep-canvas (alleen rekenwerk; geen pixels)
function nepCanvas() {
  const leeg = () => {};
  const grad = { addColorStop: leeg };
  const m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'getTransform' ? () => m : (/Gradient$/.test(k) ? () => grad : leeg)), set: (t, k, v) => { t[k] = v; return true; } });
  global.Path2D = class Path2D { moveTo() {} lineTo() {} bezierCurveTo() {} quadraticCurveTo() {} closePath() {} addPath() {} ellipse() {} rect() {} arc() {} };
  global.DOMMatrix = function DOMMatrix() {};
  global.OffscreenCanvas = function (w, h) { return { width: w, height: h, getContext: () => ctx }; };
}
let PN = null;
// de bundel persoon in Node: model, catalogus, de man (met de snitten van de kleermakers), beeld, canvas en sprites
function persoonNode() {
  if (PN) return PN;
  nepCanvas();
  global.OW = { Persoon: PERSOON, Catalogus: require(path.join(ROOT, 'gedeeld/persoon/catalogus.js')), PersoonLeeftijd: require(path.join(ROOT, 'gedeeld/persoon/leeftijd.js')) };
  const { leesLijst } = require(path.join(ROOT, 'server/lib/bundel.js'));
  for (const f of leesLijst(ROOT, path.join(ROOT, 'public/klik/bundels.json')).persoon.js.filter((x) => x.startsWith('public/'))) {
    vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
  }
  return (PN = global.OW.Persoon);
}

// def.persoon van elk tekenbestand, met een nep-MG (geen DOM); de logica uit gedeeld/mg is echt (carjack en bajeswerk
// registreren per variant met de id uit hun logica)
let REG = null;
function registraties() {
  if (REG) return REG;
  const uit = {};
  const prox = new Proxy(function () { return prox; }, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : prox), apply: () => prox });
  const OWecht = { mg: {} };
  const maakCtx = (reg) => {
    const MG = new Proxy({ registreer: (id, def) => { reg[id] = def; } }, { get: (t, k) => (k in t ? t[k] : prox) });
    const ctx = { MG, OW: new Proxy(OWecht, { get: (t, k) => (k in t ? t[k] : prox) }), Math, Object, Array, JSON, Number, String, Map, Set, Error, isFinite };
    ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
    return vm.createContext(ctx);
  };
  const lctx = maakCtx({});
  const GMG = path.join(ROOT, 'gedeeld/mg');
  for (const f of fs.readdirSync(GMG).filter((f) => f.endsWith('.js'))) {
    try { vm.runInContext(fs.readFileSync(path.join(GMG, f), 'utf8'), lctx, { filename: f }); } catch (e) { /* logica die meer nodig heeft: de registratie zegt het wel */ }
  }
  for (const f of fs.readdirSync(TEKEN).filter((f) => f.endsWith('.js'))) {
    const reg = {};
    vm.runInContext(fs.readFileSync(path.join(TEKEN, f), 'utf8'), maakCtx(reg), { filename: f });
    for (const [id, d] of Object.entries(reg)) {
      assert.ok(/^[a-z][a-z0-9-]{1,23}$/.test(String(id)), `${f}: registreert een spel zonder leesbare naam (${String(id)})`);
      uit[id] = d.persoon ? { rijen: [...d.persoon.rijen], hoogte: d.persoon.hoogte } : null;
    }
  }
  return (REG = uit);
}

test('Node: PERSOON_IN_SPEL heeft elk spel met een persoon, met de rijen en hoogte van de registratie', () => {
  const reg = registraties();
  const met = Object.keys(reg).filter((id) => reg[id]);
  assert.ok(met.length >= 10, 'te weinig spellen gevonden: ' + met.join(', '));
  for (const id of met) {
    const t = PIS.SPELLEN[id];
    assert.ok(t, `${id} staat niet in PERSOON_IN_SPEL`);
    assert.deepEqual(t.jij.rijen, reg[id].rijen, `${id}: rijen in de tabel wijken af van MG.registreer`);
    assert.equal(t.jij.hoogte, reg[id].hoogte, `${id}: hoogte in de tabel wijkt af van MG.registreer`);
    assert.ok(Array.isArray(t.H) && t.H[0] <= t.H[1], `${id}: H telefoon/computer`);
  }
  const P = persoonNode();
  // een rij bestaat als vaste sprite, of het tekenbestand van het spel registreert hem zelf als beweging (Persoon.beweging)
  const eigen = fs.readdirSync(TEKEN).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(TEKEN, f), 'utf8')).filter((s) => s.includes('.beweging('));
  const zelf = (r) => eigen.some((s) => s.includes(`'${r.replace(/-(voor|zij|achter)$/, '')}'`));
  for (const id of PIS.ids) for (const r of PIS.rijen(id)) assert.ok(P.spriteRij(r) || zelf(r), `${id}: rij ${r} bestaat niet als sprite`);
});

test('Node: geen oude huidkleuren of oude tekenfuncties in de spelcode, geen religieuze kleding in testpersonen', () => {
  const bestanden = [];
  for (const d of ['public/klik/src/mg', 'public/klik/src/mg/teken', 'gedeeld/mg']) {
    for (const f of fs.readdirSync(path.join(ROOT, d))) if (f.endsWith('.js')) bestanden.push(path.join(ROOT, d, f));
  }
  for (const f of bestanden) {
    const s = fs.readFileSync(f, 'utf8').toLowerCase();
    for (const k of OUDE_HUID) assert.ok(!s.includes(k), `${path.relative(ROOT, f)} bevat de oude huidkleur ${k}`);
    for (const n of VERBODEN) assert.ok(!s.includes(n.toLowerCase()), `${path.relative(ROOT, f)} bevat ${n}`);
  }
  const dir = path.join(ROOT, 'tests/speel/mg');
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
    const s = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of s.matchAll(/soort:\s*'([a-z-]+)'/g)) assert.ok(!RELIGIEUS.test(m[1]), `${f}: testpersoon met ${m[1]}`);
  }
  assert.equal(TESTPERSOON.haar.hoofdbedekking, null);
});

test('Node: alle sprite-rijen bouwen, met beeldnamen, ankers en borstbeelden per stemming', () => {
  const P = persoonNode();
  const r = P.spritesNu(TESTPERSOON, { H: 160, rijen: P.SPRITE_RIJNAMEN, aan: KLEDING(GROEN) });
  for (const n of P.SPRITE_RIJNAMEN) {
    const d = P.spriteRij(n);
    for (let i = 0; i < d.b.length; i++) {
      // een cyclus (lopen, rennen, sluipen: 16 beelden, B1) heet naar zijn fase (lopen:3.5); de rest naar het nummer
      const b = r.beelden[n + ':' + (d.cyclus ? String(d.b[i].fase) : i)];
      // alle rijen samen passen niet binnen 6 MB: dan heeft een cyclus alleen de hele fasen (8 beelden)
      if (!b && r.dun && d.cyclus && !Number.isInteger(d.b[i].fase)) continue;
      assert.ok(b, `${n}:${i} ontbreekt`);
      assert.ok(b.ax > 0 && b.ax < b.w && b.ay > 0 && b.ay <= b.h, `${n}:${i} anker buiten de cel`);
      assert.ok(b.x + b.w <= 2048, `${n}:${i} buiten het blad`);
    }
  }
  for (const s of P.spriteRij('borst').b.map((x) => x.stemming)) assert.ok(r.beelden['borst:' + s], 'borstbeeld ' + s);
  assert.equal(P.spriteRij('sluipen').b.length, 16);
  assert.equal(P.spriteRij('lopen').b.length, 16);
  // de oude namen van een cyclus (lopen:0..7, de hele fasen) blijven bestaan
  for (const rij of ['lopen', 'rennen', 'sluipen']) for (let i = 0; i < 8; i++) assert.ok(r.beelden[rij + ':' + i], `${rij}:${i} (oude naam)`);
  assert.equal(P.spriteRij('vallen').b.length, 4);
  assert.equal(P.spriteRij('sluipen-achter').kant, 'achter');
  assert.equal(P.spriteRij('juichen-zij').kant, 'zij');
  // standaard en oude namen blijven
  const s = P.spritesNu(P.VOORBEELDEN[3], { H: 192 });
  assert.deepEqual(Object.keys(s.beelden), ['staan:0', 'zij:0'].concat(Array.from({ length: 16 }, (_, i) => 'lopen:' + i / 2)));
  // afspelen op tijd: een cyclus loopt rond, de man van 60 loopt trager dan die van 20
  const D20 = P.bewegingDuur('lopen', { trap: 0 }), D60 = P.bewegingDuur('lopen', { trap: 4 });
  assert.ok(D60.duur > D20.duur && D60.pas < D20.pas, 'ouder: trager en kortere pas');
  assert.equal(P.beeldOp('lopen', 0, s), 'lopen:0');
  assert.equal(P.beeldOp('lopen', D20.duur * 0.5 + 1, { trap: 0, beelden: s.beelden }), 'lopen:4');
  assert.equal(P.beeldOp('lopen', D20.duur * 1.03, { trap: 0, beelden: s.beelden }), 'lopen:0');
  assert.equal(P.beeldOp('lopen', D20.duur / 16 + 1, { trap: 0, beelden: s.beelden }), 'lopen:0.5');
  // een beweging uit sleutelstanden: houding en rij, afspelen blijft op het laatste beeld staan
  const H = global.OW.Man.houding;
  P.beweging('proef-tik', { kant: 'zij', n: 5, duur: 300, sleutels: [{ t: 0, h: 'staan' }, { t: 0.4, h: { al: H.arm(80, 10, 'grijp') }, in: 'aanloop' }, { t: 1, h: 'staan', in: 'veer' }] });
  const tik = P.spritesNu(P.VOORBEELDEN[3], { H: 128, rijen: ['proef-tik', 'proef-tik-voor'] });
  for (let i = 0; i < 5; i++) assert.ok(tik.beelden['proef-tik:' + i] && tik.beelden['proef-tik-voor:' + i], 'proef-tik:' + i);
  assert.equal(P.beeldOp('proef-tik', 0, tik), 'proef-tik:0');
  assert.equal(P.beeldOp('proef-tik', 5000, tik), 'proef-tik:4');
  // stilstaan dat leeft: altijd twee bestaande beelden van de rij leven
  for (let t = 0; t < 20000; t += 700) { const l = P.levenOp(t); assert.ok(/^leven:[0-3]$/.test(l.a) && /^leven:[0-3]$/.test(l.b) && l.t >= 0 && l.t <= 1); }
  assert.deepEqual([P.spriteMaat(390, 1, 3), P.spriteMaat(900, 1, 1), P.spriteMaat(50, 1, 1)], [384, 384, 96]);
  // de houdingen van de rijen bestaan in de man (man-lijf.js), met dezelfde namen
  for (const n of ['lopen', 'rennen', 'sp-sluipen', 'sp-bukken', 'sp-grijpen', 'sp-springen', 'sp-vallen', 'sp-juichen', 'sp-juichen2', 'sp-balen', 'sp-balen2']) assert.ok(global.OW.Man.HOUDINGEN.includes(n), n);
});

test('Node: CPU-tijd van een blad met je eigen sprites (rekenwerk van de tekenaar) blijft onder 150 ms', () => {
  const P = persoonNode();
  const meet = (p, rijen, H) => { const c0 = process.cpuUsage(); P.spritesNu(p, { H, rijen, aan: KLEDING(GROEN) }); const c = process.cpuUsage(c0); return (c.user + c.system) / 1000; };
  meet(P.VOORBEELDEN[0], ['zij', 'lopen', 'staan'], 192);          // opwarmen
  const uit = {};
  for (const [naam, rijen, H] of [['grab', ['zij', 'lopen', 'staan'], 192], ['rennen', ['rennen', 'zij', 'staan'], 192], ['sneak straks', ['sluipen', 'bukken', 'zij', 'staan'], 160]]) {
    const t = [1, 2, 4, 5, 6].map((i) => meet(PERSOON.maak(Object.assign({}, PERSOON.VOORBEELDEN[i], { huid: 'h12' })), rijen, H)).sort((a, b) => a - b);
    uit[naam] = Math.round(t[2]);
  }
  const last = Math.round(os.loadavg()[0] * 10) / 10;
  console.log(`# blad eigen sprites, CPU in Node (mediaan van 5 personen): ${JSON.stringify(uit)} ms; belasting ${last} op ${os.cpus().length} kernen`);
  for (const [n, ms] of Object.entries(uit)) assert.ok(ms < 150, `${n}: ${ms} ms CPU (traag? belasting ${last})`);
});

// =====================================================================================================================
// Chromium op een eigen server
// elk spel dat zich met een persoon registreert (ook nieuwe spellen doen vanzelf mee)
const GROEP = Object.entries(registraties()).filter(([, d]) => d).map(([id]) => [id]);
let server = null, tdb = null, browser = null, staat = null, URL = null, H = null, chromium = null;
const vrij = (p) => new Promise((ok) => { const s = net.createServer(); s.once('error', () => ok(false)); s.listen(p, '127.0.0.1', () => s.close(() => ok(true))); });

test.before(async () => {
  ({ chromium } = require('playwright'));
  H = require('./mg-klus-hulp');
  const { dbEnv, geheimenEnv, tijdelijkeDb } = require('../../hulp/omgeving');
  const { startServer } = require('../../hulp/server');
  let poort = +process.env.OW_EP_POORT || 0;
  if (!poort) for (let p = 4150; p < 4200; p++) if (await vrij(p)) { poort = p; break; }
  // een eigen poort via OW_EP_POORT mag overal boven 3200 (de integrator draait op 5600-5699); zonder: 4150 tot 4199
  assert.ok((process.env.OW_EP_POORT ? poort > 3200 : poort >= 4100 && poort < 4200) && await vrij(poort), 'geen vrije poort (4100 tot 4199, of OW_EP_POORT)');
  tdb = await tijdelijkeDb('m311');
  server = await startServer({ poort, wachtMs: 120000, env: Object.assign(dbEnv(tdb.naam), geheimenEnv(), { OW_DEV: '1', OW_TEST: '1', OW_LOG_STIL: '0' }) });
  const eind = Date.now() + 120000;
  while (!/database verbonden/.test(server.uitvoer()) && Date.now() < eind && !server.gestopt()) await H.slaap(200);
  assert.match(server.uitvoer(), /database verbonden/, 'de eigen server is niet met de database verbonden');
  URL = server.url;
  browser = await chromium.launch();
  staat = await H.registreer(browser, URL);
});
test.after(async () => {
  if (browser) await browser.close();
  if (server) await server.stop();
  if (tdb) await tdb.weg();
});

// zet de testkleding van de testpersoon (alleen in deze test) en geeft de tonen van een kleur terug
async function kleed(page, kleur) {
  return page.evaluate(([p, aan]) => {
    const P = OW.Persoon, M = OW.Man, spec = P.spec(p);
    P.testkleding = { sleutel: spec.sleutel, aan };
    // de tonen zoals de man ze tekent: de stof gedempt naar zijn licht (Man.kleding.stof), de huid van gezicht en handen
    const t = M.kleding.stof(null, { c: { c: aan.bovenKleur } }), h = M.huidTonen({ huid: M.HUID[spec.man.huid] }), g = M.handTonen({ huid: M.HUID[spec.man.huid], spec: {} });
    return { stof: [t.b, t.l, t.s, t.r, t.d, aan.bovenKleur], huid: [h.b, h.s, h.l, h.d, g.b, g.s, g.l].filter(Boolean) };
  }, [TESTPERSOON, KLEDING(kleur)]);
}
// pixels in de laatste rechthoek van jou: hoeveel dicht bij de stof, bij de huid, en in een oude huidkleur (±3, twee pixels naast
// elkaar: een vlak in die kleur; één losse pixel in een verloop van het decor of een ander personage telt niet)
async function telPixels(page, tonen, marge = 60) {
  return page.evaluate(([stof, huid, oud, marge]) => {
    const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const S = stof.map(rgb), U = huid.map(rgb), O = oud.map(rgb);
    const c = MG.huidig.doek.canvas, s = c.width / MG.huidig.doek.breed;
    const r = MG.stats.persoon.jij.rechthoek; if (!r) return null;
    const x0 = Math.max(0, Math.floor(r[0] * s)), y0 = Math.max(0, Math.floor(r[1] * s));
    const x1 = Math.min(c.width, Math.ceil((r[0] + r[2]) * s)), y1 = Math.min(c.height, Math.ceil((r[1] + r[3]) * s));
    if (x1 <= x0 || y1 <= y0) return { n: 0, totaal: 0, stof: 0, huid: 0, oud: 0 };
    const d = c.getContext('2d').getImageData(x0, y0, x1 - x0, y1 - y0).data;
    const bij = (i, L, m) => L.some((k) => Math.abs(d[i] - k[0]) + Math.abs(d[i + 1] - k[1]) + Math.abs(d[i + 2] - k[2]) <= m);
    let st = 0, hu = 0, ou = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { n++; if (bij(i, S, marge)) st++; else if (bij(i, U, 22)) hu++; if (bij(i, O, 3) && i + 4 < d.length && bij(i + 4, O, 3)) ou++; }
    return { totaal: n, stof: st, huid: hu, oud: ou };
  }, [tonen.stof, tonen.huid, OUDE_HUID, marge]);
}
// spionnen op SVG en decoderen (naast die van de hulp op sprites, lijst en beelden)
async function spionSvg(page) {
  await page.evaluate(() => {
    window.__svg = { svg: 0, decode: 0, bitmap: 0 };
    const P = OW.Persoon;
    for (const f of ['svg', 'naarSvg']) if (typeof P[f] === 'function' && !P[f].__ep) { const e = P[f]; P[f] = function () { window.__svg.svg++; return e.apply(this, arguments); }; P[f].__ep = true; }
    if (!HTMLImageElement.prototype.decode.__ep) { const d = HTMLImageElement.prototype.decode; HTMLImageElement.prototype.decode = function () { window.__svg.decode++; return d.apply(this, arguments); }; HTMLImageElement.prototype.decode.__ep = true; }
    if (!window.createImageBitmap.__ep) { const c = window.createImageBitmap; window.createImageBitmap = function () { window.__svg.bitmap++; return c.apply(this, arguments); }; window.createImageBitmap.__ep = true; }
    window.__svgDom = document.querySelectorAll('svg image, img[src^="blob:"]').length;
  });
  return () => page.evaluate(() => Object.assign({ dom: document.querySelectorAll('svg image, img[src^="blob:"]').length - window.__svgDom }, window.__svg));
}

test('Chromium: portret uit geheugen en IndexedDB, opschonen, silhouet zonder sprong, pop binnen 120 ms bij 4×', async () => {
  const context = await browser.newContext({ storageState: staat, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const fouten = []; page.on('pageerror', (e) => fouten.push(e.message));
  try {
    await page.goto(URL + '/game/proef', { waitUntil: 'load', timeout: 90000 });
    await H.tot(page, () => window.OW && OW.gestart === true && !!(OW.Persoon && OW.Persoon.beeld), null, 60000);
    const r = await page.evaluate(async (p) => {
      const P = OW.Persoon;
      await P.schijf.leeg(); P.beeldOpslag.leeg();
      const st0 = P.beeldOpslag.stats();
      const [a, b] = await Promise.all([P.portret(p, { maat: 48 }), P.portret(p, { maat: 48 })]);
      const st1 = P.beeldOpslag.stats();
      // naar de schijf gaat het in rustige tijd; wachten tot het er staat
      for (let i = 0; i < 100 && P.beeldOpslag.stats().naarSchijf === st1.naarSchijf; i++) await new Promise((ok) => setTimeout(ok, 100));
      P.beeldOpslag.leeg();
      const c = await P.portret(p, { maat: 48 });
      const st2 = P.beeldOpslag.stats();
      // een oude versie in IndexedDB wordt opgeruimd
      const db = await new Promise((ok) => { const q = indexedDB.open('ow-persoon', 1); q.onsuccess = () => ok(q.result); });
      await new Promise((ok) => { const tx = db.transaction('beelden', 'readwrite'); tx.objectStore('beelden').put({ sl: 'oud|1', v: '0.0', blob: new Blob(['x']), t: 1 }); tx.oncomplete = ok; });
      const voor = await P.schijf.aantal(); const weg = await P.schijf.opschonen(); const na = await P.schijf.aantal();
      // silhouet: meteen pixels, maat blijft, daarna het beeld
      const doek = document.createElement('canvas'); doek.width = 96; doek.height = 96; doek.style.width = '48px';
      document.body.append(doek);
      const r0 = doek.getBoundingClientRect();
      const w = P.beeldIn(doek, P.VOORBEELDEN[5], { beeld: 'hoofd', maat: 48, dpr: 2 });
      const px = doek.getContext('2d').getImageData(0, 0, 96, 96).data; let vol = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 0) vol++;
      const meteen = doek.dataset.persoon;
      await w;
      const r1 = doek.getBoundingClientRect();
      return { zelfde: a === b, gemaakt: st1.gemaakt - st0.gemaakt, uitSchijf: st2.uitSchijf - st1.uitSchijf, gemaakt2: st2.gemaakt - st1.gemaakt, w: c.width,
        voor, weg, na, sil: vol / (96 * 96), meteen, daarna: doek.dataset.persoon, sprong: [r1.width - r0.width, r1.height - r0.height], maat: [doek.width, doek.height] };
    }, TESTPERSOON);
    assert.ok(r.zelfde && r.gemaakt === 1, 'twee gelijke aanvragen: één tekening, één bitmap');
    assert.equal(r.uitSchijf, 1, 'na het legen van het geheugen komt het portret uit IndexedDB');
    assert.equal(r.gemaakt2, 0, 'uit IndexedDB: niet opnieuw getekend');
    assert.ok(r.weg >= 1 && r.na === r.voor - r.weg, `opschonen: ${JSON.stringify(r)}`);
    assert.equal(r.meteen, 'silhouet');
    assert.equal(r.daarna, 'beeld');
    assert.ok(r.sil > 0.25, `silhouet vult te weinig: ${r.sil}`);
    assert.deepEqual(r.sprong, [0, 0]); assert.deepEqual(r.maat, [96, 96]);
    // de pop van de maker en de uitrusting: heel lichaam (beeldNu) bij 4× vertraging
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const t = await page.evaluate(() => {
      const P = OW.Persoon, uit = [];
      for (let ronde = 0; ronde < 2; ronde++) for (let i = 0; i < 8; i++) { const t0 = performance.now(); P.beeldNu(P.VOORBEELDEN[i], { beeld: 'heel', maat: 430, vers: true }); uit.push(performance.now() - t0); }
      uit.sort((a, b) => a - b); return { med: uit[uit.length >> 1], max: uit[uit.length - 1] };
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const last = Math.round(os.loadavg()[0] * 10) / 10;
    console.log(`# pop heel lichaam bij 4×: mediaan ${t.med.toFixed(0)} ms, hoogste ${t.max.toFixed(0)} ms (belasting ${last})`);
    assert.ok(t.med <= 120, `pop ${t.med.toFixed(0)} ms > 120 (traag? belasting ${last})`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// spellen die jou pas later in beeld zetten (geen meer: bij carjack-tik zit je vanaf het begin zichtbaar achter het stuur)
const PAS_LATER = new Set([]);
for (const [spel] of GROEP) {
  test(`Chromium: ${spel} toont jou (h12, platina, #00ff7f), geen oude huid, niets gebouwd en geen SVG tijdens het spelen`, async (t) => {
    const { context, page, fouten } = await H.open(browser, URL, staat, spel, { persoon: TESTPERSOON });
    try {
      const tonen = await kleed(page, GROEN);
      await H.start(page, spel, { zaad: 7, moeilijk: 0.3, oefen: true });
      const telBouw = await H.spionneer(page);
      const telSvg = await spionSvg(page);
      await page.clock.runFor(1500);
      // sommige spellen zetten jou pas later in beeld (carjacken: eerst de auto); hooguit 6 s speltijd wachten
      for (let i = 0; i < 9 && await page.evaluate(() => MG.huidig && MG.huidig.fase === 'spelen' && !MG.stats.persoon.jij.rechthoek); i++) await page.clock.runFor(500);
      const px = await telPixels(page, tonen);
      const st = await telBouw();
      const svg = await telSvg();
      const sl = await page.evaluate(() => ({ jij: MG.stats.persoon.jij && MG.stats.persoon.jij.sleutel, eigen: OW.Persoon.spec(S.profiel.char).sleutel,
        tek: MG.stats.persoon.tekeningen }));
      console.log(`# ${spel}: ${px ? `${px.stof} stof, ${px.huid} huid, ${px.oud} oud van ${px.totaal}` : 'niet getekend'}; svg ${JSON.stringify(svg)}`);
      assert.equal(sl.jij, sl.eigen, 'de sprites zijn van jou');
      if (PAS_LATER.has(spel) && !(px && px.totaal)) { t.todo('jij komt pas na twee keer raak in beeld'); H.geenBouw(st); return; }
      assert.ok(px && px.totaal > 0, 'je personage is niet getekend');
      assert.ok(px.stof / px.totaal >= 0.01, `${spel}: maar ${(100 * px.stof / px.totaal).toFixed(2)}% in de testkleur`);
      assert.ok(px.huid / px.totaal >= 0.005, `${spel}: maar ${(100 * px.huid / px.totaal).toFixed(2)}% huid`);
      // de man (18 december) heeft een huid met verloop die de oude vaste kleuren soms raakt: een vlak telt pas vanaf 0,1% van de rechthoek
      assert.ok(px.oud <= Math.max(4, px.totaal * 0.001), `${spel}: ${px.oud} pixels in een oude vaste huidkleur (een vlak)`);
      H.geenBouw(st);
      assert.deepEqual(svg, { dom: 0, svg: 0, decode: 0, bitmap: 0 }, 'tijdens het spelen geen SVG en niets decoderen');
      assert.deepEqual(fouten, []);
    } finally {
      await page.evaluate(() => { if (window.OW && OW.Persoon) OW.Persoon.testkleding = null; }).catch(() => {});
      await context.close();
    }
  });
}

test('Chromium: magenta geeft een ander blad, zonder wijziging uit de opslag; vooraf en een tik op een klusrij bouwen vooraf', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'grab', { persoon: TESTPERSOON });
  try {
    const groen = await kleed(page, GROEN);
    await H.start(page, 'grab', { zaad: 3, oefen: true });
    await page.clock.runFor(800);
    const a = await page.evaluate(() => Object.assign({ sl: MG.huidig.persoon.sleutel }, OW.Persoon.spriteOpslag.stats()));
    const pxA = await telPixels(page, groen, 24);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(2)').click());
    await H.tot(page, () => window.__u);
    // magenta: een ander blad, magenta in beeld en geen groen
    const magenta = await kleed(page, MAGENTA);
    await H.start(page, 'grab', { zaad: 3, oefen: true });
    await page.clock.runFor(800);
    const b = await page.evaluate(() => OW.Persoon.spriteOpslag.stats());
    const pxB = await telPixels(page, magenta, 24), groenB = await telPixels(page, groen, 24);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(2)').click());
    await H.tot(page, () => window.__u);
    // zonder wijziging nog eens: uit de opslag
    await H.start(page, 'grab', { zaad: 3, oefen: true });
    const c = await page.evaluate(() => OW.Persoon.spriteOpslag.stats());
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(2)').click());
    await H.tot(page, () => window.__u);
    assert.ok(pxA.stof > 0 && pxB.stof > 0, 'testkleur in beeld');
    console.log(`# wissel: groen ${pxA.stof} → ${groenB.stof}, magenta ${pxB.stof} (marge 24; wat overblijft is decor)`);
    assert.ok(groenB.stof * 20 < pxA.stof, 'na de wissel geen groen meer op het personage');
    assert.ok(pxB.stof * 2 > pxA.stof, 'magenta staat in beeld');
    assert.equal(b.gebouwd, a.gebouwd + 1, 'magenta: nieuw blad');
    assert.equal(c.gebouwd, b.gebouwd, 'zonder wijziging niet opnieuw gebouwd');
    assert.ok(c.uitOpslag > b.uitOpslag, 'zonder wijziging uit de opslag');
    // vooraf: het blad voor route (andere rijen dan grab) staat klaar voor het spel opent; het spel bouwt niets meer
    await kleed(page, GROEN);
    const v = await page.evaluate(async () => {
      const P = OW.Persoon, s0 = P.spriteOpslag.stats();
      const t0 = performance.now(); const p = P.vooraf('route');
      const duur = { start: performance.now() - t0 };
      // de klok staat stil (nep-klok); de bouw loopt in taken via MessageChannel
      await p; duur.klaar = performance.now() - t0;
      return { s0, s1: P.spriteOpslag.stats(), duur };
    });
    console.log(`# vooraf route: ${v.s1.uitSchijf > v.s0.uitSchijf ? 'uit IndexedDB' : `gebouwd in ${(v.s1.msBouwen - v.s0.msBouwen).toFixed(0)} ms (wand, browser)`}, klaar na ${v.duur.klaar.toFixed(0)} ms in stukjes`);
    assert.equal(v.s1.vooraf, v.s0.vooraf + 1);
    assert.ok(v.duur.start < 16, `vooraf blokkeert ${v.duur.start} ms`);
    await H.start(page, 'route', { zaad: 3, oefen: true });
    const w = await page.evaluate(() => OW.Persoon.spriteOpslag.stats());
    assert.equal(w.gebouwd, v.s1.gebouwd, 'het spel bouwde zelf opnieuw');
    assert.equal(w.uitOpslag, v.s1.uitOpslag + 1);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(2)').click());
    await H.tot(page, () => window.__u);
    // een tik op een klusrij met een spel start de bouw (tot het klusblad zelf vooraf() roept)
    const k = await page.evaluate(() => {
      const P = OW.Persoon; P.spriteOpslag.leeg();
      const klus = OW.regels.misdaden.KLUSSEN.find((x) => x.spel === 'lock');
      const ul = document.createElement('ul'); ul.className = 'klus-lijst'; const li = document.createElement('li'); li.setAttribute('data-k', klus.id);
      const knop = document.createElement('button'); li.append(knop); ul.append(li); document.body.append(ul);
      const s0 = P.spriteOpslag.stats();
      knop.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      ul.remove();
      return { s0, id: klus.id };
    });
    await page.clock.runFor(20);
    const k2 = await H.tot(page, (n) => { const s = OW.Persoon.spriteOpslag.stats(); return s.vooraf > n && s.bladen > 0 ? s : null; }, k.s0.vooraf, 20000);
    assert.ok(k2.bladen >= 1);
    assert.deepEqual(fouten, []);
  } finally {
    await page.evaluate(() => { if (window.OW && OW.Persoon) OW.Persoon.testkleding = null; }).catch(() => {});
    await context.close();
  }
});
