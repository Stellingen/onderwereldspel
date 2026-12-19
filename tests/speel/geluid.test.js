'use strict';
// M2-23 in een echte browser (Chromium, echte Web Audio), zonder server: ow.js en ui/geluid.js in een lege pagina.
//  1. vóór een aanraking geen context; na één klik draait de context en speelt elke naam zonder consolefout;
//  2. elk geluid offline gerenderd (OfflineAudioContext, 48 kHz): hoorbaar, nooit oversturen, geen NaN, kort genoeg,
//     en elke stem wordt weer stil (geen hangende toon);
//  3. de knop: één klik zet het geluid uit (aria-pressed, icoon), daarna speelt niets; nog een klik zet het weer aan;
//  4. het allereerste geluid na het laden (in de klik die het geluid vrijgeeft) klinkt ook, kort na die klik;
//  5. geld erbij (eenvoudronde E5): een grotere buit klinkt voller en langer, een kleine blijft kort.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const OW_JS = fs.readFileSync(path.join(ROOT, 'public', 'klik', 'src', 'kern', 'ow.js'), 'utf8');
const GELUID_JS = fs.readFileSync(path.join(ROOT, 'public', 'klik', 'src', 'ui', 'geluid.js'), 'utf8');

// hoe lang elk geluid hooguit hoorbaar is (s, boven -50 dB), naar ontwerp 03 §2.8 en wat het geluid is
const MAX_DUUR = {
  klik: 0.12, bevestiging: 0.8, fout: 0.4, 'geld-erbij': 0.5, 'geld-eraf': 0.5, 'rang-omhoog': 1.9, afteller: 0.25,
  'slot-open': 0.6, sirene: 0.85, kaart: 0.2, fiche: 0.25, rol: 1.2
};

let browser, page;
const fouten = [];

test.before(async () => {
  browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
  page = await browser.newPage();
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.setContent('<!doctype html><html><body><div id="hud"></div></body></html>');
  await page.addScriptTag({ content: OW_JS });
  await page.addScriptTag({ content: 'OW.actie = (n, f) => { (OW.__acties = OW.__acties || {})[n] = f; }; document.addEventListener("click", e => { const k = e.target.closest("[data-actie]"); if (k) OW.__acties[k.dataset.actie](); });' });
  await page.addScriptTag({ content: GELUID_JS });
  await page.evaluate(() => { document.getElementById('hud').innerHTML = String(OW.geluid.knop('hud__vak')); });
});
test.after(async () => { if (browser) await browser.close(); });

test('pas na de eerste aanraking een context; daarna speelt elke naam', async () => {
  const voor = await page.evaluate(() => ({ stand: OW.geluid.stand().context, speel: OW.geluid.speel('klik') }));
  assert.deepEqual(voor, { stand: 'geen', speel: false });
  await page.mouse.click(5, 300);
  await page.waitForFunction(() => OW.geluid.stand().context === 'running', null, { timeout: 3000 });
  const uit = await page.evaluate(async () => {
    const r = {};
    for (const n of OW.geluid.namen) {
      const t0 = performance.now();
      r[n] = OW.geluid.speel(n);
      r[n + ':ms'] = performance.now() - t0;
      await new Promise(k => setTimeout(k, 40));
    }
    return { r, stand: OW.geluid.stand(), stats: OW.geluid.stats };
  });
  for (const n of Object.keys(uit.r).filter(k => !k.endsWith(':ms'))) {
    assert.equal(uit.r[n], true, n);
    assert.ok(uit.r[n + ':ms'] < 16, `${n} is binnen één frame gepland (${uit.r[n + ':ms'].toFixed(2)} ms)`);
  }
  assert.equal(uit.stats.fouten, 0);
  assert.equal(uit.stand.hoofd, 0.6);
  assert.deepEqual(fouten, []);
});

test('elk geluid offline gerenderd: hoorbaar, niet overstuurd, kort en schoon', async () => {
  const metingen = await page.evaluate(async () => {
    const uit = {};
    const proeven = OW.geluid.namen.map(n => [n, {}]).concat([['geld-erbij', { groot: true }], ['geld-erbij', { maat: 0.6, label: 'midden' }], ['afteller', { laatste: true }]]);
    for (const [n, o] of proeven) {
      const sr = 48000, ctx = new OfflineAudioContext(2, sr * 2.5, sr);
      OW.geluid._intern.bouw(ctx, n, Object.assign({ variatie: false }, o));
      const buf = await ctx.startRendering();
      let piek = 0, som = 0, nan = false, laatsteHoorbaar = 0, eerste = -1;
      for (let k = 0; k < 2; k++) {
        const d = buf.getChannelData(k);
        for (let i = 0; i < d.length; i++) {
          const v = d[i];
          if (!Number.isFinite(v)) { nan = true; continue; }
          const a = Math.abs(v);
          if (a > piek) piek = a;
          som += v * v;
          if (a > 0.00316) { laatsteHoorbaar = Math.max(laatsteHoorbaar, i); if (eerste < 0 || i < eerste) eerste = i; }
        }
      }
      uit[n + (o.groot ? ' groot' : o.laatste ? ' laatste' : o.label ? ' ' + o.label : '')] = {
        piek, rms: Math.sqrt(som / (buf.length * 2)), nan, duur: laatsteHoorbaar / sr, begin: eerste / sr
      };
    }
    return uit;
  });
  for (const [naam, m] of Object.entries(metingen)) {
    const basis = naam.split(' ')[0];
    assert.equal(m.nan, false, naam + ': geen NaN');
    assert.ok(m.piek > 0.05, `${naam}: hoorbaar (piek ${m.piek.toFixed(3)})`);
    assert.ok(m.piek < 0.95, `${naam}: stuurt niet over (piek ${m.piek.toFixed(3)})`);
    assert.ok(m.begin < 0.01, `${naam}: begint meteen (${m.begin.toFixed(4)} s)`);
    const max = MAX_DUUR[basis] + (naam.endsWith('groot') ? 0.8 : naam.endsWith('midden') ? 0.6 : naam.endsWith('laatste') ? 0.6 : 0);
    assert.ok(m.duur <= max, `${naam}: hoorbaar ${m.duur.toFixed(2)} s, hooguit ${max} s`);
  }
});

test('geld erbij: een grotere buit klinkt voller en langer', async () => {
  const m = await page.evaluate(async () => {
    const uit = [];
    for (const maat of [0, 0.35, 0.7, 1]) {
      const sr = 48000, ctx = new OfflineAudioContext(2, sr * 2, sr);
      OW.geluid._intern.bouw(ctx, 'geld-erbij', { variatie: false, maat });
      const buf = await ctx.startRendering();
      let energie = 0, laatst = 0;
      for (let k = 0; k < 2; k++) { const d = buf.getChannelData(k); for (let i = 0; i < d.length; i++) { energie += d[i] * d[i]; if (Math.abs(d[i]) > 0.00316) laatst = Math.max(laatst, i); } }
      uit.push({ maat, energie, duur: laatst / sr });
    }
    return uit;
  });
  console.log('# geld erbij: ' + m.map(x => `maat ${x.maat}: ${x.duur.toFixed(2)} s, energie ${x.energie.toFixed(0)}`).join('; '));
  for (let i = 1; i < m.length; i++) assert.ok(m[i].energie > m[i - 1].energie, `maat ${m[i].maat} klinkt voller dan ${m[i - 1].maat}`);
  assert.ok(m[0].duur <= MAX_DUUR['geld-erbij'], `een kleine buit is kort (${m[0].duur.toFixed(2)} s)`);
  assert.ok(m[3].duur > m[0].duur + 0.4, `een grote buit klinkt langer na (${m[3].duur.toFixed(2)} s)`);
});

test('de knop zet het geluid uit en weer aan', async () => {
  const knop = page.locator('[data-geluid-knop]');
  assert.equal(await knop.getAttribute('aria-pressed'), 'true');
  await knop.click();
  assert.equal(await knop.getAttribute('aria-pressed'), 'false');
  assert.equal(await knop.locator('use').getAttribute('href'), '#i-geluid-uit');
  assert.equal(await knop.getAttribute('title'), 'Geluid staat uit');
  const stil = await page.evaluate(() => OW.geluid.namen.map(n => OW.geluid.speel(n)));
  assert.ok(stil.every(x => x === false), 'met geluid uit speelt niets');
  await knop.click();
  assert.equal(await knop.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.evaluate(() => OW.geluid.speel('fiche')), true);
  assert.deepEqual(fouten, []);
});

test('het allereerste geluid na het laden klinkt, ook in de klik die het geluid vrijgeeft', async () => {
  const p = await browser.newPage();
  const eigen = [];
  p.on('console', m => { if (m.type() === 'error') eigen.push(m.text()); });
  p.on('pageerror', e => eigen.push(e.message));
  try {
    await p.setContent('<!doctype html><html><body><button id="b" style="width:200px;height:60px">Klik</button></body></html>');
    await p.addScriptTag({ content: OW_JS });
    await p.addScriptTag({ content: GELUID_JS });
    // zoals een pagina: de klik op een knop vraagt meteen een geluid, de eerste keer dat er iets aangeraakt wordt
    await p.evaluate(() => {
      window.__r = [];
      document.getElementById('b').addEventListener('click', () => { window.__t0 = performance.now(); window.__r.push(OW.geluid.speel('bevestiging')); });
    });
    assert.equal(await p.evaluate(() => OW.geluid.stand().context), 'geen');
    await p.click('#b');
    await p.waitForFunction(() => OW.geluid.stats.gespeeld >= 1, null, { timeout: 3000 });
    const uit = await p.evaluate(() => ({ r: window.__r, ms: performance.now() - window.__t0, stand: OW.geluid.stand(), stats: OW.geluid.stats }));
    console.log(`# eerste geluid gespeeld, context ${uit.stand.context}`);
    assert.deepEqual(uit.r, [true], 'het eerste geluid wordt aangenomen');
    assert.equal(uit.stand.context, 'running');
    assert.equal(uit.stats.gespeeld, 1);
    assert.equal(uit.stats.fouten, 0);
    // een geluid dat pas veel later gevraagd wordt dan de eerste aanraking is gewoon meteen te horen
    assert.equal(await p.evaluate(() => OW.geluid.speel('klik')), true);
    assert.deepEqual(eigen, []);
  } finally { await p.close(); }
});
