// De man (PC5, 18 december) in een echte browser (Playwright, Chromium). Draaien: node --test tests/visueel/persoon-teken.test.js
// - elk van de voorbeeldpersonen tekent zonder fout in heel, buste en hoofd, op de maat die de pagina's verwachten;
// - beeldvergelijking: de man van 20, 40 en 60 van voren, opzij en van achteren en vier houdingen, met alleen het lichaam en de
//   voorbeeldsnitten (zonder de snitten van de kleermakers, die nog veranderen), tegen tests/visueel/beeld/man-*.png
//   (opnieuw vastleggen: OW_BIJWERKEN=1, of npm run test:visueel -- --bijwerken; ontbreekt een beeld, dan wordt het gemaakt);
// - een heel lichaam binnen het tijdsbudget bij een viervoudig vertraagde processor (met de echte bundel, ook de kleermakers);
// - een tweede aanvraag van hetzelfde beeld komt uit de tussenopslag;
// - de sprites (staan, zij, lopen; achter en rennen op 48 px) worden gemaakt.
// Eigen statische server op een vrije poort (127.0.0.1, poort 0), alleen de bestanden van de bundel persoon.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { leesLijst } = require('../../server/lib/bundel');

const ROOT = path.join(__dirname, '..', '..');
const BEELD = path.join(__dirname, 'beeld');
const BIJWERKEN = process.env.OW_BIJWERKEN === '1';
// de catalogus heeft twee regelbestanden uit de kern nodig
const BUNDEL = ['gedeeld/regels/eenheden.js', 'gedeeld/regels/lid.js'].concat(leesLijst(ROOT, path.join(ROOT, 'public/klik/bundels.json')).persoon.js);
const LIJF = ['gedeeld/persoon/leeftijd.js'].concat(BUNDEL.filter((f) => f.includes('/persoon/man/') && !/\/snit-/.test(f)));
const pagina = (lijst) => '<!doctype html><meta charset="utf-8"><body>' + lijst.map((s) => `<script src="/${s}"></script>`).join('') + '<script>window.klaar=true</script>';

const BUDGET_HEEL_MS = 120;          // de pop in de maker ververst binnen 120 ms op een telefoon met 4× vertraging
const GRENS = 0.01;                  // beeldvergelijking: hooguit 1% van de pixels mag meer dan 48 (van 255) verschillen

let server, url, browser, page, lijf;
async function open(pad) {
  const p = await browser.newPage();
  p.fouten = [];
  p.on('pageerror', (e) => p.fouten.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') p.fouten.push(m.text()); });
  await p.goto(url + pad);
  await p.waitForFunction(() => window.klaar === true);
  return p;
}
test.before(async () => {
  server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(pagina(BUNDEL)); }
    if (u === '/lijf') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(pagina(LIJF)); }
    const rel = u.slice(1);
    if (!BUNDEL.includes(rel) && !LIJF.includes(rel)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(fs.readFileSync(path.join(ROOT, rel)));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  url = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
  page = await open('');
  lijf = await open('lijf');
});
test.after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((ok) => server.close(ok));
});

test('de voorbeeldpersonen tekenen zonder fout in heel, buste en hoofd, op de maat van de pagina', async () => {
  const uit = await page.evaluate(() => {
    const P = OW.Persoon, r = [];
    P.VOORBEELDEN.forEach((p, i) => {
      for (const [beeld, maat] of [['heel', 400], ['buste', 200], ['hoofd', 48]]) {
        const c = P.beeldNu(P.spec(p, undefined, { leeftijd: i % 5 }), { beeld, maat });
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let gevuld = 0; for (let j = 3; j < d.length; j += 4) if (d[j] > 0) gevuld++;
        r.push({ i, beeld, w: c.width, h: c.height, deel: gevuld / (c.width * c.height) });
      }
    });
    return r;
  });
  for (const x of uit) {
    assert.ok(x.deel > (x.beeld === 'heel' ? 0.12 : 0.3), `persoon ${x.i} ${x.beeld}: te leeg (${x.deel.toFixed(2)})`);
    assert.equal(x.h, x.beeld === 'heel' ? 400 : x.beeld === 'buste' ? 200 : 48);
    if (x.beeld === 'heel') assert.equal(x.w, Math.round(400 * 220 / 430), 'heel: de verhouding die de pagina verwacht');
  }
  assert.deepEqual(page.fouten, []);
});

test('beeldvergelijking: lichaam, leeftijden, aanzichten en houdingen', async () => {
  fs.mkdirSync(BEELD, { recursive: true });
  const BEELDEN = [];
  for (const t of [0, 2, 4]) for (const kant of ['voor', 'zij', 'achter']) BEELDEN.push({ naam: `man-${t}-${kant}`, spec: { leeftijd: t, outfit: ['straat', 'midden', 'top'][t / 2] }, o: { kant } });
  for (const [h, kant, f] of [['zakken', 'voor', 0], ['lopen', 'zij', 2], ['rennen', 'zij', 5], ['sp-bukken', 'zij', 0]]) BEELDEN.push({ naam: `man-${h}-${kant}-${f}`, spec: { leeftijd: 1, outfit: 'straat' }, o: { kant, houding: h, fase: f } });
  const nu = await lijf.evaluate((lijst) => lijst.map((b) => {
    const c = document.createElement('canvas'); c.width = 160; c.height = 371;
    OW.Man.teken(c.getContext('2d'), Object.assign({ huid: 'h05', haar: { snit: 'scheiding', kleur: 'donkerbruin' }, baard: 'stoppels' }, b.spec), Object.assign({ beeld: 'heel', hoogte: 371, breedte: 160 }, b.o));
    return { naam: b.naam, png: c.toDataURL('image/png') };
  }), BEELDEN);
  const mis = [];
  for (const b of nu) {
    const f = path.join(BEELD, b.naam + '.png');
    if (BIJWERKEN || !fs.existsSync(f)) { fs.writeFileSync(f, Buffer.from(b.png.split(',')[1], 'base64')); continue; }
    const oud = 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
    const deel = await lijf.evaluate(async ([a, c]) => {
      const lees = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => { const d = document.createElement('canvas'); d.width = 160; d.height = 371; const g = d.getContext('2d'); g.drawImage(im, 0, 0); ok(g.getImageData(0, 0, 160, 371).data); }; im.src = src; });
      const [x, y] = await Promise.all([lees(a), lees(c)]);
      let anders = 0, n = 0;
      for (let i = 0; i < x.length; i += 4) { if (x[i + 3] || y[i + 3]) n++; else continue; if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2]), Math.abs(x[i + 3] - y[i + 3])) > 48) anders++; }
      return anders / Math.max(1, n);
    }, [oud, b.png]);
    if (deel > GRENS) { mis.push(`${b.naam}: ${(deel * 100).toFixed(1)}% anders`); fs.writeFileSync(path.join(BEELD, b.naam + '.nu.png'), Buffer.from(b.png.split(',')[1], 'base64')); }
  }
  assert.deepEqual(mis, [], 'anders dan het vastgelegde beeld (nieuw beeld staat ernaast als .nu.png; bewust veranderd: OW_BIJWERKEN=1)');
  assert.deepEqual(lijf.fouten, []);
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
    return { zelfde: a === b && b === c, gemaakt: na.gemaakt - voor.gemaakt, uitOpslag: na.uitOpslag - voor.uitOpslag, anderNieuw: naAnder.gemaakt - na.gemaakt, w: c.width };
  });
  assert.ok(r.zelfde, 'niet hetzelfde bitmap-object');
  assert.equal(r.gemaakt, 1, 'twee keer getekend');
  assert.equal(r.uitOpslag, 2);
  assert.equal(r.anderNieuw, 1, 'andere maat hoort een nieuw beeld te zijn');
  assert.ok(r.w >= 48);
});

test('sprites: staan, zij en zestien loopbeelden van de man (B1); ook achter en rennen, ook op 48 px', async () => {
  const r = await page.evaluate(() => {
    const P = OW.Persoon, s = P.spritesNu(P.VOORBEELDEN[3], { H: 192 });
    const t = P.spritesNu(P.VOORBEELDEN[4], { H: 48, rijen: ['achter', 'rennen'] });
    const d = t.doek.getContext('2d').getImageData(0, 0, t.doek.width, t.doek.height).data;
    let gevuld = 0; for (let j = 3; j < d.length; j += 4) if (d[j] > 128) gevuld++;
    const p = s.beelden['staan:0'].p;
    return { namen: Object.keys(s.beelden), w: s.doek.width, h: s.doek.height, maat: [P.spriteMaat(390, 1, 3), P.spriteMaat(900, 1, 1), P.spriteMaat(50, 1, 1)],
      klein: Object.keys(t.beelden).length, kleinGevuld: gevuld / 9, ms: s.ms, punten: p, staan: s.beelden['staan:0'] };
  });
  console.log(`# sprites H 192, 18 beelden: ${r.ms.toFixed(0)} ms`);
  assert.equal(r.klein, 17, 'achter (1) en rennen (16)');
  assert.ok(r.kleinGevuld > 150, 'te weinig silhouet op 48 px: ' + r.kleinGevuld);
  // de beelden van een cyclus heten naar hun fase (lopen:0 .. lopen:7.5); de oude namen lopen:0..7 bestaan dus nog
  assert.deepEqual(r.namen.slice().sort(), ['staan:0', 'zij:0'].concat(Array.from({ length: 16 }, (_, i) => 'lopen:' + i / 2)).sort());
  assert.ok(r.w <= 2048 && r.h <= 2048);
  assert.deepEqual(r.maat, [384, 384, 96]);
  // het hoofd boven in de cel, de handen op heuphoogte, alles binnen de cel
  const P = r.punten, S = r.staan;
  for (const k of ['hoofd', 'nek', 'handL', 'handR']) assert.ok(P[k][0] >= 0 && P[k][0] <= S.w && P[k][1] >= 0 && P[k][1] <= S.h, k);
  assert.ok(P.hoofd[1] < S.h * 0.25 && P.handL[1] > S.h * 0.45, 'hoofd boven, handen halverwege');
  assert.deepEqual(page.fouten, []);
});

test('heel lichaam binnen het tijdsbudget bij 4× vertraagde processor', async () => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  try {
    const r = await page.evaluate(() => {
      const P = OW.Persoon, heel = [];
      for (let ronde = 0; ronde < 3; ronde++) for (let i = 0; i < 8; i++) {
        const s = P.spec(P.VOORBEELDEN[i], undefined, { leeftijd: i % 5 });
        const t0 = performance.now(); const c = P.beeldNu(s, { beeld: 'heel', maat: 430 }); c.getContext('2d').getImageData(0, 0, 1, 1);
        heel.push(performance.now() - t0);
      }
      const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
      return { heelMediaan: med(heel), heelMax: Math.max(...heel) };
    });
    console.log(`# heel lichaam bij 4×: mediaan ${r.heelMediaan.toFixed(1)} ms, hoogste ${r.heelMax.toFixed(1)} ms`);
    assert.ok(r.heelMediaan <= BUDGET_HEEL_MS, `heel lichaam ${r.heelMediaan.toFixed(1)} ms > ${BUDGET_HEEL_MS}`);
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  }
});
