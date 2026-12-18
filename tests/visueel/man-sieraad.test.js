// PC8 (18 dec): hoofddeksels, brillen, grills, oorbellen, kettingen, dassen, horloges, armbanden en ringen van de man,
// in een echte browser (Playwright, Chromium). Draaien: node --test tests/visueel/man-sieraad.test.js
// - elk stuk uit de catalogus op plek hoofd, gezicht, mond, oor, nek, pols en ring heeft een eigen snit van PC8 (geen terugval);
// - elk stuk in elke kleurvariant tekent voor, zij en achter, ook in een houding, zonder fout;
// - elk stuk tekent echt iets, van voren en van opzij (horloge en ring op de hand, ketting aan de hals, grill in de mond;
//   een oorknopje is klein: daar volstaan een paar pixels);
// - een sieraad geeft op een hele man van 150 px nog een lichtpunt;
// - het losse beeld voor winkel en Uitrusting (Man.stukDoek) is voor elk stuk gevuld;
// - de stukken van PC8 kosten samen hooguit een paar milliseconden per hele man.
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
const PLEKKEN = ['hoofd', 'gezicht', 'mond', 'oor', 'nek', 'pols', 'ring'];
const kleur = (id) => (id ? { id, c: (P.STOF[id] && P.STOF[id].c) || P.METAAL[id] || '#777777' } : undefined);
const STUKKEN = C.ALLE.filter((s) => PLEKKEN.includes(s.plek) && s.pakket <= 1).map((s) => ({
  plek: s.plek, id: s.id, snit: s.snit,
  varianten: s.varianten.map((v) => JSON.parse(JSON.stringify({ variant: v.id, c: kleur(v.c), c2: kleur(v.c2), mat: v.mat, pat: v.pat }))),
}));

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

test('elk stuk op mijn plekken heeft een eigen snit (geen terugval, geen voorbeeld)', async () => {
  assert.ok(STUKKEN.length >= 70, 'stukken gevonden: ' + STUKKEN.length);
  const uit = await page.evaluate((st) => st.map((s) => {
    const v = OW.Man.snitVan({ plek: s.plek, id: s.id, snit: s.snit });
    return [s.id, !!(v && v.echt), !!(v && v.def && !v.def.voorbeeld), !!((OW.Man.sieraad.DEFS[s.id]) || OW.Man.hoofddeksel.DEFS[s.id])];
  }), STUKKEN);
  for (const [id, echt, eigen, pc8] of uit) { assert.ok(echt, id + ': snit gevonden'); assert.ok(eigen, id + ': geen voorbeeld'); assert.ok(pc8, id + ': snit van PC8'); }
});

test('elk stuk in elke kleur tekent voor, zij, achter en in een houding zonder fout', async () => {
  const fouten = await page.evaluate((st) => {
    const M = OW.Man, d = document.createElement('canvas'); d.width = 160; d.height = 380;
    const g = d.getContext('2d'), uit = [];
    M.fouten = [];
    for (const s of st) for (const v of s.varianten) {
      const stuk = Object.assign({ plek: s.plek, id: s.id, snit: s.snit }, v);
      const lijst = M.OUTFITS.midden.filter((x) => x.plek !== s.plek).concat([stuk]);
      for (const [kant, houding, fase] of [['voor'], ['zij'], ['achter'], ['zij', 'lopen', 3], ['voor', 'rennen', 2], ['voor', 'sp-juichen'], ['zij', 'sp-bukken']]) {
        for (const trap of [0, 4]) {
          g.clearRect(0, 0, 160, 380);
          try { M.teken(g, { leeftijd: trap, haar: { snit: trap ? 'krul' : 'achterover', kleur: 'zwart' }, stukken: lijst }, { kant, houding, fase, hoogte: 360 }); } catch (e) { uit.push(s.id + ' ' + kant + ': ' + e); }
        }
      }
    }
    for (const f of M.fouten) uit.push(f.join(': '));
    M.fouten = null;
    return uit;
  }, STUKKEN);
  assert.deepEqual(fouten, []);
});

test('elk stuk tekent iets op zijn plek, van voren en van opzij', async () => {
  const leeg = await page.evaluate((st) => {
    const M = OW.Man, uit = [];
    M.KADER.pc8test = [-110, -40, 220, 520];
    const telVerschil = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++; return n; };
    const beeld = (lijst, kant) => { const d = document.createElement('canvas'); d.width = 220; d.height = 520; const g = d.getContext('2d', { willReadFrequently: true }); M.teken(g, { leeftijd: 2, stukken: lijst }, { kant, beeld: 'pc8test', hoogte: 520, breedte: 220 }); return g.getImageData(0, 0, 220, 520).data; };
    // een basis zonder jas, met een effen trui (een ketting ligt er dan bovenop, ook van opzij)
    const basis = [{ plek: 'bovenlijf', id: 'sweater', snit: 'sweater', c: { id: 'x', c: '#5a6070' } }, { plek: 'broek', id: 'spijker', snit: 'jeans', c: { id: 'x', c: '#2e3747' } }];
    for (const kant of ['voor', 'zij']) {
      const zonder = beeld(basis, kant);
      for (const s of st) {
        const stuk = Object.assign({ plek: s.plek, id: s.id, snit: s.snit }, s.varianten[0]);
        const n = telVerschil(zonder, beeld(basis.concat([stuk]), kant));
        if (n < (s.plek === 'oor' ? 5 : 12)) uit.push(s.id + ' ' + kant + ': ' + n + ' pixels anders');
      }
    }
    return uit;
  }, STUKKEN);
  assert.deepEqual(leeg, []);
});

test('een sieraad geeft op een hele man van 150 px nog een lichtpunt', async () => {
  const uit = await page.evaluate(() => {
    const M = OW.Man, r = [];
    const helder = (lijst) => {
      const d = document.createElement('canvas'); d.width = 65; d.height = 150; const g = d.getContext('2d', { willReadFrequently: true });
      M.teken(g, { leeftijd: 2, stukken: lijst }, { hoogte: 150, breedte: 65 });
      const p = g.getImageData(0, 0, 65, 150).data; let n = 0;
      for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 200 && p[i] + p[i + 1] + p[i + 2] > 560) n++;
      return n;
    };
    const basis = M.OUTFITS.midden.filter((x) => x.plek !== 'nek');
    const zonder = helder(basis);
    for (const [plek, id, variant] of [['nek', 'dunketting', 'goud'], ['nek', 'cuban', 'goud'], ['pols', 'regent', 'goud'], ['pols', 'icedw', 'goud'], ['ring', 'peetvader', 'goud-met-onyx'], ['oor', 'knopjes', 'wit'], ['mond', 'diagrill', 'zilver']]) {
      const met = helder(basis.concat([{ plek, id, variant }]));
      r.push([id, met - zonder]);
    }
    return r;
  });
  for (const [id, n] of uit) assert.ok(n >= 1, id + ': ' + n + ' felle pixels erbij');
});

test('het losse beeld voor winkel en Uitrusting is voor elk stuk gevuld', async () => {
  const leeg = await page.evaluate((st) => {
    const M = OW.Man, uit = [];
    for (const s of st) {
      const d = M.stukDoek(Object.assign({ plek: s.plek, id: s.id }, s.varianten[0]), 64, 1);
      const p = d.getContext('2d').getImageData(0, 0, 64, 64).data; let n = 0;
      for (let i = 3; i < p.length; i += 4) if (p[i] > 128) n++;
      if (n < 60) uit.push(s.id + ': ' + n);
    }
    return uit;
  }, STUKKEN);
  assert.deepEqual(leeg, []);
});

test('de stukken van PC8 kosten weinig tekentijd', async (t) => {
  const r = await page.evaluate(() => {
    const M = OW.Man, d = document.createElement('canvas'); d.width = 172; d.height = 400; const g = d.getContext('2d', { willReadFrequently: true });
    const mijn = [['hoofd', 'vilthoed', 'antraciet'], ['gezicht', 'piloot', 'goud'], ['mond', 'steengrill', 'goud'], ['oor', 'zwareknop', 'goud'], ['nek', 'iced', 'zilver'],
      ['pols', 'icedw', 'goud'], ['ring', 'drieringen', 'goud']].map(([plek, id, variant]) => ({ plek, id, variant }));
    const basis = M.OUTFITS.midden.filter((x) => x.plek !== 'nek');
    const meet = (lijst) => { const t = []; for (let i = 0; i < 15; i++) { const t0 = performance.now(); M.teken(g, { leeftijd: i % 5, stukken: lijst }, { kant: i % 2 ? 'zij' : 'voor', hoogte: 400 }); g.getImageData(0, 0, 1, 1); t.push(performance.now() - t0); } t.sort((a, b) => a - b); return t[7]; };
    meet(basis);
    return [meet(basis), meet(basis.concat(mijn))];
  });
  t.diagnostic('mediaan hele man 400 px: zonder ' + r[0].toFixed(1) + ' ms, met zeven stukken van PC8 ' + r[1].toFixed(1) + ' ms');
  assert.ok(r[1] - r[0] < 8, 'zeven sieraden en een hoed kosten ' + (r[1] - r[0]).toFixed(1) + ' ms extra');
});
