// M1-17: de persoon in een echte browser (Playwright, Chromium). Draaien: node --test tests/visueel/persoon-teken.test.js
// - SVG- en canvasuitgang van dezelfde lijst geven hetzelfde beeld (pixelverschil onder een kleine grens);
// - elk van de acht voorbeeldpersonen tekent zonder fout in heel, buste en hoofd (canvas);
// - een heel lichaam op canvas binnen het tijdsbudget bij een viervoudig vertraagde processor;
// - een tweede aanvraag van hetzelfde beeld komt uit de tussenopslag;
// - de sprites (staan en lopen) worden gemaakt.
// Eigen statische server op een vrije poort (127.0.0.1, poort 0), alleen de bestanden van de persoon.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const SCRIPTS = ['gedeeld/persoon/persoon.js', 'public/klik/src/persoon/houding.js', 'public/klik/src/persoon/persoon-lijst.js', 'public/klik/src/persoon/gezicht.js',
  'public/klik/src/persoon/haar.js', 'public/klik/src/persoon/persoon-svg.js',
  'public/klik/src/persoon/persoon-canvas.js', 'public/klik/src/persoon/persoon-beeld.js', 'public/klik/src/persoon/persoon-sprites.js'];
const PAGINA = '<!doctype html><meta charset="utf-8"><body>' + SCRIPTS.map((s) => `<script src="/${s}"></script>`).join('') + '<script>window.klaar=true</script>';

// Tijdsbudget (ontwerp 06 v2 §2.5 en advies 06-02 §4.7): de pop in de maker ververst binnen 120 ms op een telefoon met
// 4× vertraging; de tekenlijst zelf (JavaScript) hoort onder één lange taak te blijven (16 ms; het advies streeft 8 ms).
const BUDGET_HEEL_MS = 120;
const BUDGET_LIJST_MS = 16;
// Pixelgrens SVG tegen canvas: hooguit 0,5% van de gevulde pixels mag meer dan 40 (van 255) verschillen.
const GRENS_DEEL = 0.005;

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
  page.fouten = [];
  page.on('pageerror', (e) => page.fouten.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') page.fouten.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.klaar === true);
});
test.after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((ok) => server.close(ok));
});

test('acht voorbeeldpersonen tekenen zonder fout op canvas in heel, buste en hoofd', async () => {
  const uit = await page.evaluate(() => {
    const P = OW.Persoon, r = [];
    P.VOORBEELDEN.forEach((p, i) => {
      for (const [beeld, maat] of [['heel', 400], ['buste', 200], ['hoofd', 48]]) {
        const c = P.beeldNu(p, { beeld, maat });
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let gevuld = 0; for (let j = 3; j < d.length; j += 4) if (d[j] > 0) gevuld++;
        r.push({ i, beeld, deel: gevuld / (c.width * c.height) });
      }
    });
    return r;
  });
  assert.deepEqual(page.fouten, []);
  for (const x of uit) assert.ok(x.deel > (x.beeld === 'heel' ? 0.12 : 0.3), `voorbeeld ${x.i} ${x.beeld}: maar ${(x.deel * 100).toFixed(1)}% gevuld`);
});

test('SVG- en canvasuitgang van dezelfde persoon verschillen minder dan de grens', async () => {
  const uit = await page.evaluate(async () => {
    const P = OW.Persoon, r = [];
    for (const [i, beeld, maat] of [[0, 'heel', 400], [3, 'heel', 400], [4, 'buste', 200], [1, 'hoofd', 96], [6, 'hoofd', 48], [7, 'buste', 300]]) {
      const l = P.lijst(P.VOORBEELDEN[i], { beeld, maat, stemming: i === 1 ? 'blij' : undefined }), w = Math.round(maat * l.vb[2] / l.vb[3]);
      const a = document.createElement('canvas'); a.width = w; a.height = maat; P.naarCanvas(a.getContext('2d'), l, { breedte: w });
      const img = new Image(); img.src = URL.createObjectURL(new Blob([P.naarSvg(l)], { type: 'image/svg+xml' })); await img.decode();
      const b = document.createElement('canvas'); b.width = w; b.height = maat; b.getContext('2d').drawImage(img, 0, 0, w, maat);
      const A = a.getContext('2d').getImageData(0, 0, w, maat).data, B = b.getContext('2d').getImageData(0, 0, w, maat).data;
      let groot = 0, som = 0, bezet = 0;
      for (let j = 0; j < A.length; j += 4) {
        let d = 0; for (let q = 0; q < 4; q++) d = Math.max(d, Math.abs(A[j + q] - B[j + q]));
        if (A[j + 3] || B[j + 3]) bezet++; som += d; if (d > 40) groot++;
      }
      r.push({ i, beeld, maat, deel: groot / bezet, gemiddeld: som / bezet });
    }
    return r;
  });
  for (const x of uit) {
    assert.ok(x.deel < GRENS_DEEL, `voorbeeld ${x.i} ${x.beeld} ${x.maat}: ${(x.deel * 100).toFixed(2)}% pixels wijken af`);
    assert.ok(x.gemiddeld < 2, `voorbeeld ${x.i} ${x.beeld}: gemiddeld verschil ${x.gemiddeld.toFixed(2)}`);
  }
});

test('een tweede aanvraag van hetzelfde beeld komt uit de tussenopslag', async () => {
  const r = await page.evaluate(async () => {
    const P = OW.Persoon; P.beeldOpslag.leeg();
    const voor = P.beeldOpslag.stats();
    const [a, b] = await Promise.all([P.portret(P.VOORBEELDEN[2], { maat: 48 }), P.portret(P.VOORBEELDEN[2], { maat: 48 })]);
    const c = await P.portret(P.VOORBEELDEN[2], { maat: 48 });
    const na = P.beeldOpslag.stats();
    const ander = await P.portret(P.VOORBEELDEN[2], { maat: 96 });
    const naAnder = P.beeldOpslag.stats();
    return { zelfde: a === b && b === c, gemaakt: na.gemaakt - voor.gemaakt, uitOpslag: na.uitOpslag - voor.uitOpslag, anderNieuw: naAnder.gemaakt - na.gemaakt, anderAnders: ander !== a, w: c.width };
  });
  assert.ok(r.zelfde, 'niet hetzelfde bitmap-object');
  assert.equal(r.gemaakt, 1, 'twee keer getekend');
  assert.equal(r.uitOpslag, 2);
  assert.equal(r.anderNieuw, 1, 'andere maat hoort een nieuw beeld te zijn');
  assert.ok(r.anderAnders);
  assert.ok(r.w >= 48);
});

test('sprites: staan, zij en acht loopbeelden uit de tekenlijst; ook achter en rennen, ook op 48 px', async () => {
  const r = await page.evaluate(() => {
    const P = OW.Persoon, s = P.spritesNu(P.VOORBEELDEN[3], { H: 192 });
    const t = P.spritesNu(P.VOORBEELDEN[4], { H: 48, rijen: ['achter', 'rennen'] });
    // op 48 px: het silhouet is er (genoeg dekkende pixels per beeld)
    const d = t.doek.getContext('2d').getImageData(0, 0, t.doek.width, t.doek.height).data;
    let gevuld = 0; for (let j = 3; j < d.length; j += 4) if (d[j] > 128) gevuld++;
    return { namen: Object.keys(s.beelden), w: s.doek.width, h: s.doek.height, maat: [P.spriteMaat(390, 1, 3), P.spriteMaat(900, 1, 1), P.spriteMaat(50, 1, 1)],
      klein: Object.keys(t.beelden).length, kleinGevuld: gevuld / 9, ms: s.ms };
  });
  console.log(`# sprites H 192, 10 beelden: ${r.ms.toFixed(0)} ms`);
  assert.equal(r.klein, 9);
  assert.ok(r.kleinGevuld > 150, 'te weinig silhouet op 48 px: ' + r.kleinGevuld);
  assert.deepEqual(r.namen, ['staan:0', 'zij:0'].concat([0, 1, 2, 3, 4, 5, 6, 7].map((i) => 'lopen:' + i)));
  assert.ok(r.w <= 2048 && r.h <= 2048);
  assert.deepEqual(r.maat, [384, 384, 96]);
  assert.deepEqual(page.fouten, []);
});

test('heel lichaam op canvas binnen het tijdsbudget bij 4× vertraagde processor', async () => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  try {
    const r = await page.evaluate(() => {
      const P = OW.Persoon, k = document.createElement('canvas'); k.width = 220; k.height = 430;
      const ctx = k.getContext('2d'), heel = [], lijst = [];
      for (let ronde = 0; ronde < 3; ronde++) for (let i = 0; i < 8; i++) {
        const s = P.spec(P.VOORBEELDEN[i]); ctx.clearRect(0, 0, 220, 430);
        const t0 = performance.now(); const l = P.lijst(s, { beeld: 'heel', maat: 430 }); const t1 = performance.now();
        P.naarCanvas(ctx, l); ctx.getImageData(0, 0, 1, 1); const t2 = performance.now();
        heel.push(t2 - t0); lijst.push(t1 - t0);
      }
      const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
      return { heelMediaan: med(heel), heelMax: Math.max(...heel), lijstMediaan: med(lijst) };
    });
    console.log(`# heel lichaam bij 4×: mediaan ${r.heelMediaan.toFixed(1)} ms, hoogste ${r.heelMax.toFixed(1)} ms; tekenlijst mediaan ${r.lijstMediaan.toFixed(1)} ms`);
    assert.ok(r.heelMediaan <= BUDGET_HEEL_MS, `heel lichaam ${r.heelMediaan.toFixed(1)} ms > ${BUDGET_HEEL_MS}`);
    assert.ok(r.lijstMediaan <= BUDGET_LIJST_MS, `tekenlijst ${r.lijstMediaan.toFixed(1)} ms > ${BUDGET_LIJST_MS}`);
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  }
});
