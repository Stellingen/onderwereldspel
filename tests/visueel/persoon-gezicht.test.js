// M3-02 en M3-03: gezicht en haar in een echte browser (Playwright, Chromium).
// Draaien: node --test tests/visueel/persoon-gezicht.test.js
// - SVG- en canvasuitgang geven hetzelfde beeld, ook voor kapsels, baarden, hoofdbedekking, hoeden en kenmerken;
// - de zes stemmingen zijn op 48 px paarsgewijs te onderscheiden (gemeten pixelverschil boven een vaste ondergrens);
// - een heel personage tekent niet trager dan in de eerste ronde (M1-17) bij een viervoudig vertraagde processor;
// - geen fouten in de console.
// Eigen statische server op 127.0.0.1, poort 0 (vrij), alleen de bestanden van de persoon.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
// houding.js (M3-04) staat vóór de tekenlijst zodra hij er is
const SCRIPTS = ['gedeeld/persoon/persoon.js'].concat(fs.existsSync(path.join(__dirname, '..', '..', 'public/klik/src/persoon/houding.js')) ? ['public/klik/src/persoon/houding.js'] : [], ['public/klik/src/persoon/persoon-lijst.js', 'public/klik/src/persoon/gezicht.js', 'public/klik/src/persoon/haar.js',
  'public/klik/src/persoon/persoon-svg.js', 'public/klik/src/persoon/persoon-canvas.js']);
const PAGINA = '<!doctype html><meta charset="utf-8"><body>' + SCRIPTS.map((s) => `<script src="/${s}"></script>`).join('') + '<script>window.klaar=true</script>';

// Ondergrens stemmingen: gemiddeld absoluut verschil per pixel (0..255, over RGB, alleen het gezicht: de middelste 60% van de
// tegel) tussen twee stemmingen van dezelfde persoon op 48 px. Gemeten bij de bouw (11 dec, ronde 3): kleinste paar 2,42 (Ricardo, h11,
// rustig tegen boos; op de donkerste huid liggen de standen het dichtst bij elkaar), lichte huid ±3 en hoger. Ruis is 0.
const GRENS_STEMMING = 2.0;
// Tijd: eerste ronde (M1-17) gemeten met dezelfde meting: mediaan 77 tot 92 ms bij 4× op deze machine (onder belasting);
// deze ronde 43 tot 68 ms;
// het budget van de maker is 120 ms (ontwerp 06 §2.5). Dit pakket mag de mediaan niet boven dat budget brengen.
const BUDGET_HEEL_MS = 120;
const GRENS_DEEL = 0.005;

let server, browser, page;
test.before(async () => {
  server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(PAGINA); }
    const rel = u.slice(1);
    if (!SCRIPTS.includes(rel)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(fs.readFileSync(path.join(ROOT, rel)));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  browser = await chromium.launch();
  page = await browser.newPage();
  page.fouten = [];
  page.on('pageerror', (e) => page.fouten.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') page.fouten.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.klaar === true);
});
test.after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((ok) => server.close(ok));
});

test('SVG en canvas geven hetzelfde beeld voor gezicht en haar', async () => {
  const uit = await page.evaluate(async () => {
    const P = OW.Persoon, r = [];
    const gevallen = [
      [{ kapsel: 'afro', textuur: 'kroes', huid: 'h10', baard: 'volle-baard' }, {}],
      [{ kapsel: 'lang-los', textuur: 'golvend', huid: 'h02', haarkleur: 'koper', figuur: 'v', liner: 'vleugel', lip: 'l4' }, {}],
      [{ kapsel: 'box-braids', textuur: 'kroes', huid: 'h08', figuur: 'v', kenmerken: [{ soort: 'piercing', plek: 'beide-oren', metaal: 'goud' }] }, { stemming: 'blij' }],
      [{ kapsel: 'paardenstaart', textuur: 'steil', huid: 'h04', hoofdbedekking: { soort: 'bandana', kleur: 'rood' } }, {}],
      [{ kapsel: 'kort-klassiek', huid: 'h06', baard: 'stoppels-zwaar', kenmerken: [{ soort: 'bril', vorm: 'rechthoek' }, { soort: 'sproeten', mate: 'veel' }] }, { hoed: 'pet' }],
      [{ kapsel: 'locs', textuur: 'kroes', huid: 'h12', baard: 'sik' }, { stemming: 'gespannen' }],
      [{ kapsel: 'afro', textuur: 'kroes', huid: 'h09', baard: 'volle-baard' }, { kant: 'zij' }],
      [{ kapsel: 'paardenstaart', textuur: 'steil', huid: 'h03', haarkleur: 'koper' }, { kant: 'achter' }],
      [{ kapsel: 'box-braids', textuur: 'kroes', huid: 'h11', hoofdbedekking: { soort: 'durag', kleur: 'zwart' } }, { kant: 'zij' }],
    ];
    for (const [keuze, extra] of gevallen) for (const maat of [96, 320]) {
      const l = P.lijst(P.maak(keuze), Object.assign({ beeld: 'hoofd', maat }, extra)), w = Math.round(maat * l.vb[2] / l.vb[3]);
      const a = document.createElement('canvas'); a.width = w; a.height = maat; P.naarCanvas(a.getContext('2d'), l, { breedte: w });
      const img = new Image(); img.src = URL.createObjectURL(new Blob([P.naarSvg(l)], { type: 'image/svg+xml' })); await img.decode();
      const b = document.createElement('canvas'); b.width = w; b.height = maat; b.getContext('2d').drawImage(img, 0, 0, w, maat);
      const A = a.getContext('2d').getImageData(0, 0, w, maat).data, B = b.getContext('2d').getImageData(0, 0, w, maat).data;
      let groot = 0, som = 0, bezet = 0;
      for (let j = 0; j < A.length; j += 4) {
        let d = 0; for (let q = 0; q < 4; q++) d = Math.max(d, Math.abs(A[j + q] - B[j + q]));
        if (A[j + 3] || B[j + 3]) bezet++; som += d; if (d > 40) groot++;
      }
      r.push({ geval: JSON.stringify(keuze).slice(0, 40), maat, deel: groot / bezet, gemiddeld: som / bezet });
    }
    return r;
  });
  for (const x of uit) {
    assert.ok(x.deel < GRENS_DEEL, `${x.geval} ${x.maat}: ${(x.deel * 100).toFixed(2)}% pixels wijken af`);
    assert.ok(x.gemiddeld < 2, `${x.geval} ${x.maat}: gemiddeld verschil ${x.gemiddeld.toFixed(2)}`);
  }
  assert.deepEqual(page.fouten, []);
});

test('de zes stemmingen zijn op 48 px paarsgewijs te onderscheiden', async () => {
  const r = await page.evaluate(() => {
    const P = OW.Persoon, st = ['rustig', 'blij', 'boos', 'gespannen', 'bang', 'pijn'], uit = [];
    for (const i of [0, 1, 4, 6]) {
      const px = st.map((s) => {
        const c = document.createElement('canvas'); c.width = 48; c.height = 48;
        const ctx = c.getContext('2d'); ctx.fillStyle = '#303746'; ctx.fillRect(0, 0, 48, 48);
        P.naarCanvas(ctx, P.lijst(P.VOORBEELDEN[i], { beeld: 'hoofd', maat: 48, stemming: s }), { breedte: 48 });
        return ctx.getImageData(10, 12, 28, 30).data;     // het gezicht, zonder de rand van het haar
      });
      for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) {
        let som = 0; for (let j = 0; j < px[a].length; j += 4) som += (Math.abs(px[a][j] - px[b][j]) + Math.abs(px[a][j + 1] - px[b][j + 1]) + Math.abs(px[a][j + 2] - px[b][j + 2])) / 3;
        uit.push({ i, paar: st[a] + '-' + st[b], verschil: som / (px[a].length / 4) });
      }
    }
    return uit;
  });
  const klein = r.slice().sort((a, b) => a.verschil - b.verschil);
  console.log('# kleinste verschillen op 48 px: ' + klein.slice(0, 4).map((x) => `v${x.i} ${x.paar} ${x.verschil.toFixed(2)}`).join(', '));
  for (const x of r) assert.ok(x.verschil >= GRENS_STEMMING, `voorbeeld ${x.i}: ${x.paar} verschilt maar ${x.verschil.toFixed(2)}`);
});

test('heel personage niet trager dan het budget bij 4× vertraagde processor', async () => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  try {
    const r = await page.evaluate(() => {
      const P = OW.Persoon, k = document.createElement('canvas'); k.width = 220; k.height = 430;
      const ctx = k.getContext('2d'), heel = [], hoofd = [];
      for (let ronde = 0; ronde < 3; ronde++) for (let i = 0; i < 8; i++) {
        const s = P.spec(P.VOORBEELDEN[i]); ctx.clearRect(0, 0, 220, 430);
        const t0 = performance.now(); P.naarCanvas(ctx, P.lijst(s, { beeld: 'heel', maat: 430 })); ctx.getImageData(0, 0, 1, 1); heel.push(performance.now() - t0);
        const t1 = performance.now(); P.naarCanvas(ctx, P.lijst(s, { beeld: 'hoofd', maat: 48 })); ctx.getImageData(0, 0, 1, 1); hoofd.push(performance.now() - t1);
      }
      const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
      return { heel: med(heel), hoofd: med(hoofd) };
    });
    console.log(`# bij 4×: heel personage mediaan ${r.heel.toFixed(1)} ms, portret 48 px mediaan ${r.hoofd.toFixed(1)} ms`);
    assert.ok(r.heel <= BUDGET_HEEL_MS, `heel ${r.heel.toFixed(1)} ms > ${BUDGET_HEEL_MS}`);
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  }
});
