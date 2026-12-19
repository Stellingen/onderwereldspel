'use strict';
// Hertest punt 20 (speeltest mobiel): op een telefoon legt elk spel uit hoe je tikt, niet welke toetsen je drukt.
// MG.voorTik (mg-kern.js) zet de toetsenlijst van elk spel om; het uitlegpaneel op een telefoon gebruikt die. Op een computer
// blijven de toetsen staan.
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const H = require('./mg-klus-hulp');

const TOETS = /\b(Spatie|Enter|Escape|Esc|Toets|Pijl|pijlen|Cijfers)\b|[←→↑↓]|\b[A-F] tot\b|\b\d (tot|of) \d\b/;
let browser, staat;

test.before(async () => {
  browser = await chromium.launch();
  staat = await H.registreer(browser, URL);
});
test.after(async () => { if (browser) await browser.close(); });

test('telefoon: geen toetsen in de uitleg van een spel, wel hoe je tikt; computer: de toetsen blijven', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'grab', { telefoon: true, nepklok: false });
  try {
    const uit = await page.evaluate(async () => {
      const ids = ['deal', 'call', 'check', 'grab', 'follow', 'heist', 'lookout', 'oefen', 'opdracht', 'hack', 'peek', 'lock', 'route',
        'memory', 'saw', 'ontsnap', 'sneak', 'talk', 'plankgas', 'wire', 'rennen', 'safe', 'slag', 'sort', 'verhoor', 'carjack', 'bajeswerk'];
      const r = {};
      for (const id of ids) {
        if (MG.laadSpel) { try { await MG.laadSpel(id); } catch (e) { /* een spel dat niet laadt telt elders */ } }
        const d = MG.def(id);
        const u = d && ((typeof d.uitlegVoor === 'function' && d.uitlegVoor({}, {})) || d.uitleg);
        if (u && u.toetsen) r[id] = { toetsen: u.toetsen, tik: MG.voorTik(u.toetsen) };
      }
      return { telefoon: MG.telefoon(), r };
    });
    assert.equal(uit.telefoon, true);
    assert.ok(Object.keys(uit.r).length >= 20, 'alle spellen: ' + Object.keys(uit.r).join(','));
    for (const [id, x] of Object.entries(uit.r)) {
      assert.ok(x.tik.length >= 1, `${id}: er blijft iets over`);
      for (const [t, w] of x.tik) {
        assert.doesNotMatch(t + ' ' + w, TOETS, `${id}: ${t}: ${w}`);
        assert.match(t, /^(Tik|Pauze$)/, `${id}: ${t}`);
      }
      assert.ok(x.tik.some(([t, w]) => t === 'Pauze' && w === 'de knop bovenin'), `${id}: pauze`);
    }
    // het paneel zelf op de telefoon
    await page.evaluate(() => { MG.speel('grab', { zaad: 3 }).catch(() => {}); });
    await H.tot(page, () => MG.huidig && MG.huidig.fase === 'uitleg');
    const paneel = await page.evaluate(() => document.querySelector('.mg-paneel').innerText);
    assert.doesNotMatch(paneel, TOETS, paneel);
    assert.match(paneel, /Tik: grijpen/);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
  // computer (muis, geen aanraking): de toetsen blijven staan
  const ctx = await browser.newContext({ storageState: staat, viewport: { width: 1440, height: 900 } });
  try {
    const page = await ctx.newPage();
    await page.goto(URL + '/game/proef', { waitUntil: 'load' });
    await H.tot(page, () => window.OW && OW.gestart === true);
    await page.addScriptTag({ url: await page.evaluate(() => OW.opstart.bundels.mg) });
    await H.tot(page, () => window.MG && MG.def && !!MG.def('grab'));
    await page.evaluate(() => { MG.speel('grab', { zaad: 3 }).catch(() => {}); });
    await H.tot(page, () => MG.huidig && MG.huidig.fase === 'uitleg');
    assert.match(await page.evaluate(() => document.querySelector('.mg-paneel').innerText), /Spatie, Enter of tik/);
  } finally { await ctx.close(); }
});
