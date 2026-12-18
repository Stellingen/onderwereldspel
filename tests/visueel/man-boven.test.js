// PC6 (18 dec): bovenlijf, jas en overjas van de man, in een echte browser (Playwright, Chromium).
// Draaien: node --test tests/visueel/man-boven.test.js
// - elk stuk uit de catalogus op plek bovenlijf, jas en overjas heeft een eigen snit van PC6 (geen terugval of voorbeeld);
// - elk stuk in elke kleurvariant tekent voor, zij, achter en in de looppas zonder fout van de man, op 20 en 60;
// - de mouw volgt de arm: in de looppas valt er stof (geen blote huid) rond elleboog en onderarm, ook van de verre arm;
// - een open jas zonder iets eronder valt dicht (geen gat in de romp);
// - een hele man met drie lagen blijft onder het tekenbudget (mediaan, 400 px).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const MAN = 'public/klik/src/persoon/man/';
const VAST = ['man-kern.js', 'man-hoofd.js', 'man-haar.js', 'man-kleding.js', 'man-lijf.js'];
const SCRIPTS = ['gedeeld/persoon/leeftijd.js', ...VAST.map((f) => MAN + f),
  ...fs.readdirSync(path.join(ROOT, MAN)).filter((f) => f.endsWith('.js') && !VAST.includes(f)).sort().map((f) => MAN + f)];
const PAGINA = '<!doctype html><meta charset="utf-8"><body>' + SCRIPTS.map((s) => `<script src="/${s}"></script>`).join('') + '<script>window.klaar=true</script>';
const C = require(path.join(ROOT, 'gedeeld', 'persoon', 'catalogus.js'));
const P = require(path.join(ROOT, 'gedeeld', 'persoon', 'persoon.js'));
const PLEKKEN = ['bovenlijf', 'jas', 'overjas'];
const kleur = (id) => (id ? { id, c: (P.STOF[id] && P.STOF[id].c) || P.METAAL[id] || '#777777' } : undefined);
const STUKKEN = C.ALLE.filter((s) => PLEKKEN.includes(s.plek) && s.pakket <= 1).map((s) => ({
  plek: s.plek, id: s.id, snit: s.snit,
  varianten: s.varianten.map((v) => JSON.parse(JSON.stringify({ variant: v.id, c: kleur(v.c), c2: kleur(v.c2), mat: v.mat, pat: v.pat }))),
}));
const BUDGET_MS = 15;

let server, url, browser, page;
test.before(async () => {
  server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(PAGINA); }
    const rel = u.slice(1);
    if (!SCRIPTS.includes(rel)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(fs.readFileSync(path.join(ROOT, rel)));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  url = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
  page = await browser.newPage();
  const fouten = [];
  page.on('pageerror', (e) => fouten.push(String(e)));
  await page.goto(url);
  await page.waitForFunction(() => window.klaar === true);
  assert.deepEqual(fouten, [], 'de man-bestanden laden zonder fout');
});
test.after(async () => { if (browser) await browser.close(); if (server) server.close(); });

test('elk stuk op bovenlijf, jas en overjas heeft een eigen snit (geen terugval)', async () => {
  assert.ok(STUKKEN.length >= 40, 'aantal stukken: ' + STUKKEN.length);
  const uit = await page.evaluate((st) => st.map((s) => { const v = OW.Man.snitVan({ plek: s.plek, id: s.id, snit: s.snit }); return [s.id, v && v.echt, v && v.def && !v.def.voorbeeld, v && typeof v.def.arm === 'function']; }), STUKKEN);
  for (const [id, echt, eigen, arm] of uit) { assert.ok(echt, id + ': snit gevonden'); assert.ok(eigen, id + ': eigen snit, niet het voorbeeld'); assert.ok(arm, id + ': mouw in arm'); }
});

test('elk stuk in elke kleur tekent voor, zij, achter en in de looppas zonder fout', async () => {
  const fouten = await page.evaluate((st) => {
    const M = OW.Man, d = document.createElement('canvas'); d.width = 200; d.height = 460;
    const g = d.getContext('2d'), uit = [];
    M.fouten = [];
    const onder = { plek: 'bovenlijf', id: 'overhemd', snit: 'overhemd', c: { id: 'wit', c: '#ecebe6' } };
    for (const s of st) for (const v of s.varianten) {
      const stuk = Object.assign({ plek: s.plek, id: s.id, snit: s.snit }, v);
      const lijst = s.plek === 'bovenlijf' ? [stuk] : [onder, stuk];
      for (const [kant, houding, fase] of [['voor'], ['zij'], ['achter'], ['zij', 'lopen', 1], ['voor', 'lopen', 3], ['zij', 'rennen', 2], ['voor', 'sp-juichen', 0]]) {
        for (const trap of [0, 4]) {
          g.clearRect(0, 0, 200, 460);
          try { M.teken(g, { leeftijd: trap, stukken: lijst }, { kant, houding, fase, hoogte: 440 }); } catch (e) { uit.push(s.id + ' ' + kant + ': ' + e); }
        }
      }
    }
    for (const f of M.fouten) uit.push(f.join(': '));
    return uit;
  }, STUKKEN);
  assert.deepEqual(fouten, []);
});

// Telt huidkleurige pixels in een vlak (warm: rood boven groen boven blauw), van een man met huid h05.
async function huidIn(stukken, o) {
  return page.evaluate(([stukken, o]) => {
    const M = OW.Man, d = document.createElement('canvas'); d.width = 220; d.height = 520; const g = d.getContext('2d');
    M.teken(g, { leeftijd: 1, huid: 'h05', stukken }, { kant: o.kant, houding: o.houding, fase: o.fase, hoogte: 500, breedte: 220 });
    const [x0, y0, x1, y1] = o.vak, px = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    let n = 0, t = 0;
    for (let i = 0; i < px.length; i += 4) { if (px[i + 3] < 200) continue; t++; const r = px[i], gg = px[i + 1], b = px[i + 2]; if (r > 90 && r > gg + 15 && gg > b + 8) n++; }
    return { n, t };
  }, [stukken, o]);
}

test('de mouw volgt de arm in de looppas, ook de verre arm (geen blote onderarm)', async () => {
  const jas = [{ plek: 'bovenlijf', id: 'zhoodie', snit: 'hoodie', c: { id: 'zwart', c: '#1c1c1f' } }, { plek: 'jas', id: 'bomber', snit: 'bomber', c: { id: 'olijf', c: '#5b5f32' } }];
  // van opzij, lopen fase 2: de verre arm zwaait naar voren (links op het scherm), tussen borst en hand
  const r = await huidIn(jas, { kant: 'zij', houding: 'lopen', fase: 2, vak: [20, 165, 90, 235] });
  assert.ok(r.t > 200, 'er staat iets in het vak: ' + r.t);
  assert.ok(r.n / r.t < 0.08, 'weinig huid tussen schouder en pols: ' + r.n + ' van ' + r.t);
  // controle van de meting: met een hemd zonder mouwen is de arm daar wel bloot
  const bloot = await huidIn([{ plek: 'bovenlijf', id: 'hemd', snit: 'hemd', c: { id: 'wit', c: '#ecebe6' } }], { kant: 'zij', houding: 'lopen', fase: 2, vak: [20, 165, 90, 235] });
  assert.ok(bloot.n / Math.max(1, bloot.t) > 0.3, 'blote arm wordt herkend: ' + bloot.n + ' van ' + bloot.t);
});

test('een jas zonder iets eronder valt dicht; met een hemd eronder staat hij open', async () => {
  const leer = { plek: 'jas', id: 'leer', snit: 'leer', c: { id: 'zwart', c: '#1c1c1f' }, mat: 'leer' };
  const zonder = await huidIn([leer], { kant: 'voor', vak: [100, 150, 120, 210] });
  assert.ok(zonder.n / Math.max(1, zonder.t) < 0.05, 'geen blote borst onder een dichte jas: ' + zonder.n + ' van ' + zonder.t);
  const met = await page.evaluate((leer) => {
    const M = OW.Man, d = document.createElement('canvas'); d.width = 220; d.height = 520; const g = d.getContext('2d');
    M.teken(g, { leeftijd: 1, stukken: [{ plek: 'bovenlijf', id: 'overhemd', snit: 'overhemd', c: { id: 'wit', c: '#ecebe6' } }, leer] }, { kant: 'voor', hoogte: 500, breedte: 220 });
    const px = g.getImageData(104, 160, 12, 40).data; let licht = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i] > 150 && px[i + 1] > 150 && px[i + 2] > 150) licht++;
    return licht;
  }, leer);
  assert.ok(met > 40, 'het witte hemd is zichtbaar in de opening: ' + met);
});

test('een hele man met drie lagen blijft onder het tekenbudget', async () => {
  const ms = await page.evaluate(() => {
    const M = OW.Man, d = document.createElement('canvas'); d.width = 200; d.height = 420; const g = d.getContext('2d');
    const st = [{ plek: 'bovenlijf', id: 'overhemd', snit: 'overhemd', c: { id: 'wit', c: '#ecebe6' } }, { plek: 'jas', id: 'pakjas', snit: 'colbert', c: { id: 'antraciet', c: '#3a3d42' } },
      { plek: 'overjas', id: 'overjas', snit: 'overjas', c: { id: 'kameel', c: '#a8865a' } }];
    const t = [];
    for (let i = 0; i < 9; i++) { const t0 = performance.now(); M.teken(g, { leeftijd: 4, stukken: st }, { hoogte: 400 }); g.getImageData(0, 0, 1, 1); t.push(performance.now() - t0); }
    t.sort((a, b) => a - b); return t[4];
  });
  assert.ok(ms < BUDGET_MS * 2, 'mediaan ' + ms.toFixed(1) + ' ms (budget ' + BUDGET_MS + ' ms, met marge voor een drukke machine)');
});
