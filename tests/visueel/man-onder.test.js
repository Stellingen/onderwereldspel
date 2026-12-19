// PC7 (18 dec): broeken, schoenen, riemen, tassen en handschoenen van de man, in een echte browser (Playwright, Chromium).
// Draaien: node --test tests/visueel/man-onder.test.js
// - elk stuk uit de catalogus op plek broek, schoenen, riem, tas en handen heeft een eigen snit van PC7 (geen terugval);
// - elk stuk in elke kleurvariant tekent voor, zij en achter, en in de looppas (8 fasen) zonder fout van de man;
// - de stukken tekenen echt iets op hun plek (pixels in het vlak van de benen, de voeten of de hand);
// - sneaker, kist en nette schoen verschillen ook op een hele man van 48 px hoog in de voeten;
// - een hele man met kleren blijft onder het tekenbudget (mediaan, 400 px).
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
const PLEKKEN = ['broek', 'schoenen', 'riem', 'tas', 'handen'];
const P = require(path.join(ROOT, 'gedeeld', 'persoon', 'persoon.js'));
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

test('elk stuk op mijn plekken heeft een eigen snit (geen terugval)', async () => {
  const uit = await page.evaluate((st) => st.map((s) => { const v = OW.Man.snitVan({ plek: s.plek, id: s.id, snit: s.snit }); return [s.id, v && v.echt, v && v.def && !v.def.voorbeeld]; }), STUKKEN);
  for (const [id, echt, eigen] of uit) { assert.ok(echt, id + ': snit gevonden'); assert.ok(eigen, id + ': snit van PC7, niet het voorbeeld'); }
});

test('elk stuk in elke kleur tekent voor, zij, achter en in de looppas zonder fout', async () => {
  const fouten = await page.evaluate((st) => {
    const M = OW.Man, d = document.createElement('canvas'); d.width = 200; d.height = 460;
    const g = d.getContext('2d'), uit = [];
    M.fouten = [];
    for (const s of st) for (const v of s.varianten) {
      const stuk = Object.assign({ plek: s.plek, id: s.id, snit: s.snit }, v);
      const lijst = [stuk];
      if (s.plek === 'riem') lijst.push({ plek: 'bovenlijf', id: 'overhemd', snit: 'overhemd', c: { id: 'wit', c: '#ecebe6' } });
      for (const [kant, houding, fase] of [['voor'], ['zij'], ['achter'], ['zij', 'lopen', 1], ['zij', 'lopen', 5], ['voor', 'lopen', 3], ['zij', 'rennen', 2]]) {
        for (const trap of [0, 4]) {
          g.clearRect(0, 0, 200, 460);
          try { M.teken(g, { leeftijd: trap, stukken: lijst }, { kant, houding, fase, hoogte: 440 }); } catch (e) { uit.push(s.id + ' ' + kant + ': ' + e); }
        }
      }
    }
    for (const f of M.fouten) if (/^(jeans|jogging|cargo|pantalon|skinny|riem|sneaker|sneaker-grof|kist|net|heuptas|rugzak|sporttas|aktetas|handschoen|wraps)$/.test(f[0])) uit.push(f.join(': '));
    return uit;
  }, STUKKEN);
  assert.deepEqual(fouten, []);
});

test('de stukken tekenen op hun plek', async () => {
  const leeg = await page.evaluate((st) => {
    const M = OW.Man, uit = [];
    const telVerschil = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++; return n; };
    const beeld = (lijst, kant) => { const d = document.createElement('canvas'); d.width = 172; d.height = 400; const g = d.getContext('2d'); M.teken(g, { leeftijd: 2, outfit: 'midden', stukken: lijst }, { kant, hoogte: 400 }); return g.getImageData(0, 0, 172, 400).data; };
    // een basis in een kleur die geen stuk heeft (magenta), zodat elk stuk ervan verschilt
    const basis = [{ plek: 'bovenlijf', id: 'overhemd', snit: 'overhemd', c: { id: 'wit', c: '#ecebe6' } }, { plek: 'broek', id: 'pakbroek', snit: 'pantalon', c: { id: 'x', c: '#ff00ff' } },
      { plek: 'schoenen', id: 'gympen', snit: 'sneaker', c: { id: 'x', c: '#ff00ff' } }];
    for (const kant of ['voor', 'zij']) {
      const zonder = beeld(basis, kant);
      for (const s of st) {
        const v = s.varianten[0];
        const stuk = Object.assign({ plek: s.plek, id: s.id, snit: s.snit }, v, { id: s.id });
        const met = beeld(basis.filter((x) => x.plek !== s.plek).concat([stuk]), kant);
        const n = telVerschil(zonder, met);
        if (n < 40) uit.push(s.id + ' ' + kant + ': ' + n + ' pixels anders');
      }
    }
    return uit;
  }, STUKKEN);
  assert.deepEqual(leeg, []);
});

test('sneaker, kist en nette schoen verschillen op een tegel van 48 px', async () => {
  const d = await page.evaluate(() => {
    const M = OW.Man;
    M.KADER.voetTest = [-52, 682, 80, 74];
    const voet = (id, snit, kleur) => {
      const c = document.createElement('canvas'); c.width = 52; c.height = 48; const g = c.getContext('2d');
      M.teken(g, { leeftijd: 1, stukken: [{ plek: 'schoenen', id, snit, c: { id: 'zwart', c: kleur } }, { plek: 'broek', id: 'spijker', snit: 'jeans', c: { id: 'blauw', c: '#2f5596' } }] }, { kant: 'zij', beeld: 'voetTest', hoogte: 48, breedte: 52 });
      return Array.from(g.getImageData(0, 0, 52, 48).data);
    };
    const a = voet('sneakers', 'sneaker', '#1c1c1f'), b = voet('kisten', 'kist', '#1c1c1f'), c = voet('veterschoen', 'net', '#1c1c1f');
    const dist = (p, q) => { let s = 0; for (let i = 0; i < p.length; i++) s += Math.abs(p[i] - q[i]); return s / p.length; };
    return [dist(a, b), dist(a, c), dist(b, c)];
  });
  for (const x of d) assert.ok(x > 6, 'voeten verschillen (gemiddeld verschil ' + x.toFixed(1) + ')');
});

test('een hele man met mijn stukken blijft binnen het tekenbudget', async (t) => {
  const ms = await page.evaluate(() => {
    const M = OW.Man, d = document.createElement('canvas'); d.width = 172; d.height = 400; const g = d.getContext('2d');
    const lijst = [{ plek: 'broek', id: 'spijker', snit: 'jeans', c: { id: 'blauw', c: '#2f5596' } }, { plek: 'schoenen', id: 'kisten', snit: 'kist', c: { id: 'zwart', c: '#1c1c1f' } },
      { plek: 'riem', id: 'gespriem', snit: 'riem', c: { id: 'bruin', c: '#5a3b26' }, mat: 'leer' }, { plek: 'tas', id: 'rugzak', snit: 'rugzak', c: { id: 'zwart', c: '#1c1c1f' } },
      { plek: 'handen', id: 'lederhand', snit: 'handschoen', c: { id: 'zwart', c: '#1c1c1f' }, mat: 'leer' }, { plek: 'bovenlijf', id: 'overhemd', snit: 'overhemd', c: { id: 'wit', c: '#ecebe6' } }];
    const t = [];
    for (let i = 0; i < 15; i++) { const t0 = performance.now(); M.teken(g, { leeftijd: i % 5, stukken: lijst }, { kant: i % 2 ? 'zij' : 'voor', hoogte: 400 }); g.getImageData(0, 0, 1, 1); t.push(performance.now() - t0); }
    t.sort((a, b) => a - b); return t[7];
  });
  t.diagnostic('mediaan hele man 400 px: ' + ms.toFixed(1) + ' ms');
  assert.ok(ms < BUDGET_MS * 2, 'mediaan ' + ms.toFixed(1) + ' ms (budget ' + BUDGET_MS + ' ms; ruimte voor een drukke testmachine)');
});

// B4 (19 dec): van voren is het been van heup tot enkel recht (geen X-benen) en de dij breder dan de kuit, in elke broek.
// Gemeten op het masker van één pijp (de broek in een sleutelkleur): per hoogte de linker- en rechterrand van de pijp.
test('een broek van voren: het been is recht van heup tot enkel, de dij breder dan de knie, de knie breder dan de kuit', async () => {
  const uit = await page.evaluate((ids) => ids.map(([id, snit]) => {
    const M = OW.Man, n = 800, B = 345;
    const teken = (kl) => {
      const d = document.createElement('canvas'); d.width = B; d.height = n;
      const g = d.getContext('2d', { willReadFrequently: true });
      const stukken = [{ plek: 'bovenlijf', id: 'tee', snit: 'tee', c: { id: 'z', c: '#101010' } }, { plek: 'schoenen', id: 'sneakers', snit: 'sneaker', c: { id: 'z', c: '#101010' } },
        { plek: 'broek', id, snit, c: { id: 'k', c: kl } }];
      M.teken(g, { huid: 'h05', leeftijd: 1, stukken }, { beeld: 'heel', kant: 'voor', hoogte: n, breedte: B });
      return g.getImageData(0, 0, B, n).data;
    };
    // de pijp is waar de tekening met een magenta broek verschilt van die met een groene (zelfde licht, andere kleur)
    const p1 = teken('#ff00ff'), p2 = teken('#00ff00'), s = n / 812, y0 = (u) => Math.round((u + 32) * s);
    const pijp = (x, y) => { const i = (y * B + x) * 4; return Math.abs(p1[i] - p2[i]) + Math.abs(p1[i + 1] - p2[i + 1]) + Math.abs(p1[i + 2] - p2[i + 2]) > 60; };
    // de pijp rechts op het scherm (zijn linkerbeen): randen per hoogte (eenheden van de man)
    const rij = (u) => { const y = y0(u); let a = -1, b = -1; for (let x = Math.round(B / 2) + 3; x < B; x++) { if (pijp(x, y)) { if (a < 0) a = x; b = x; } } return [a, b]; };
    const m = {}; for (const [n2, u] of [['dij', 450], ['knie', 562], ['kuit', 640], ['enkel', 688]]) m[n2] = rij(u);
    return { id, m };
  }), ['spijker', 'donkerjeans', 'pakbroek', 'jogging', 'cargo', 'chino'].map((id) => [id, C.ALLE_PER_ID[id].snit]));
  for (const { id, m } of uit) {
    const br = (k) => m[k][1] - m[k][0], mid = (k) => (m[k][0] + m[k][1]) / 2;
    assert.ok(br('dij') > br('knie') && br('knie') >= br('kuit') - 1, `${id}: dij ${br('dij')} > knie ${br('knie')} ≥ kuit ${br('kuit')}`);
    // recht: het midden van de knie ligt op de lijn van dij naar enkel (hooguit 2 px op 800, geen knik naar binnen)
    const t = (562 - 450) / (688 - 450), lijn = mid('dij') + (mid('enkel') - mid('dij')) * t;
    assert.ok(mid('knie') >= lijn - 2, `${id}: de knie knikt niet naar binnen (${mid('knie').toFixed(1)} tegen ${lijn.toFixed(1)})`);
    // beide randen zijn rechte lijnen: de knie ligt op de lijn van dij naar enkel (geen knik naar binnen, geen kuit die uitloopt)
    for (const z of [0, 1]) {
      const l = m.dij[z] + (m.enkel[z] - m.dij[z]) * t;
      assert.ok(Math.abs(m.knie[z] - l) <= 3, `${id}: ${z ? 'buitenkant' : 'binnenkant'} recht (${JSON.stringify(m)})`);
    }
  }
});
