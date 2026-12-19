'use strict';
// Roulette in de browser (M4-S, ontwerp 07 v2 §2.8, advies 07-casino/05 §3 en §6).
//  1. elke inzetsoort is op 390 px met een duim te plaatsen; in de vergrote stand is elk raakvlak minstens 44 × 44 px en
//     raakt een tik in het midden een nummer, op een rand een split, op een kruispunt een hoek, op de rail een rij of zes
//  2. keuzeblad (lang drukken) met alle inzetten op een getal; groepen; de som op de tafel is de inzet op de server
//  3. ongedaan en herhalen; grens per draai met een zin
//  4. alles met het toetsenbord: pijltjes over de getallen, Enter = fiche, M = keuzeblad, D = draaien
//  5. eindbeelden voor docs/revamp/bouw/beeld/ (casino-*.png), lobby en roulette, telefoon en computer
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const H = require('./casino-hulp');

const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });

const inzetten = page => page.evaluate(() => Array.from(OW.casino.schil.huidig().spel._.inzetten().entries()));
const wachtUitslag = page => page.waitForFunction(() => OW.casino.schil.huidig().spel._.fase() === 'uitslag', null, { timeout: 20000 });

test('vergroot: elk raakvlak ≥ 44 px en elke inzetsoort met een duim te plaatsen (390 px)', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/roulette' });
  try {
    await H.wachtSpel(page);
    // buiten de getallen: kansvakken, dozijnen, kolommen; alles ≥ 44 px hoog en breed
    for (const k of ['rood', 'zwart', 'even', 'oneven', 'laag', 'hoog', 'dozijn:1', 'dozijn:3', 'kolom:1', 'kolom:3']) {
      const b = await page.locator(`[data-zet="${k}"]`).boundingBox();
      assert.ok(b.width >= 44 && b.height >= 44, `${k}: ${Math.round(b.width)} × ${Math.round(b.height)}`);
      await page.tap(`[data-zet="${k}"]`);
    }
    await page.tap('[data-rl="groot"]');
    await page.waitForTimeout(200);
    const vlakken = await page.evaluate(() => OW.casino.schil.huidig().spel._.raakvlakken());
    for (const v of vlakken) assert.ok(v.b >= 44 && v.h >= 44, `${v.soort}: ${v.b.toFixed(1)} × ${v.h.toFixed(1)}`);
    // tikken op een plek in de laag: midden, rand, kruispunt, rail
    const laag = await page.locator('[data-laag]').boundingBox();
    const pu = laag.width / 3, pv = laag.height / 12;
    const tik = async (x, y) => {
      await page.evaluate(([x, y]) => window.scrollTo(0, Math.max(0, y - 400)), [x, y]);
      const sy = await page.evaluate(() => scrollY);
      await page.touchscreen.tap(x, y - sy);
      await page.waitForTimeout(80);
    };
    const doelen = [
      [laag.x + pu * 1.5, laag.y + pv * 5.5, 'nummer:17'],
      [laag.x + pu * 2, laag.y + pv * 5.5, 'split:17-18'],
      [laag.x + pu * 1.5, laag.y + pv * 5, 'split:14-17'],
      [laag.x + pu * 1, laag.y + pv * 6, 'hoek:16-17-19-20'],
      [laag.x + pu * 0.5, laag.y + 4, 'split:0-1'],
      [laag.x + pu * 1, laag.y + 4, 'rij:0-1-2'],
      [laag.x - 22, laag.y + pv * 3.5, 'rij:10-11-12'],
      [laag.x - 22, laag.y + pv * 4, 'zes:10-11-12-13-14-15'],
      [laag.x - 22, laag.y + 6, 'hoek:0-1-2-3']
    ];
    // de laag zelf vangt geen tikken: de getallen eronder doen dat (de rail apart); zo raak je de plek onder je duim
    for (const [x, y, sleutel] of doelen) {
      const laagNu = await page.evaluate(() => { const r = document.querySelector('[data-laag]').getBoundingClientRect(); return [r.left, r.top + scrollY]; });
      await tik(x - laag.x + laagNu[0], y - laag.y + laagNu[1]);
      const m = new Map(await inzetten(page));
      assert.ok(m.has(sleutel), `${sleutel} geplaatst (heb ${Array.from(m.keys()).join(', ')})`);
    }
    await page.tap('[data-rl="groot"]');
    // groepen via het blad
    await page.tap('[data-rl="groepen"]');
    await page.tap('dialog[open] [data-blad="groep:nulspel"]');
    await page.keyboard.press('Escape');
    const m = new Map(await inzetten(page));
    assert.ok(m.has('groep:nulspel'));
    // de inzet op de server is de som op de tafel
    const antw = page.waitForResponse(r => r.url().endsWith('/api/casino/ronde'));
    await page.tap('[data-rl="draai"]');
    const r = await (await antw).json();
    const som = await page.evaluate(() => { const m = OW.casino.schil.huidig().spel._.inzetten(); let t = 0; for (const [k, b] of m) t += k === 'groep:nulspel' ? b * 4 : b; return t; });
    assert.equal(r.inzet, som);
    assert.equal(r.zicht.inzetten.length, m.size);
    await wachtUitslag(page).catch(async () => { await page.tap('[data-rl="draai"]'); await wachtUitslag(page); });
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('keuzeblad met lang drukken, ongedaan, herhalen en de grens per draai', async () => {
  const { staat } = await H.speler(browser, { rang: 2 });          // rang 2: hooguit € 500 per draai aan de roulettetafel
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/roulette' });
  try {
    await H.wachtSpel(page);
    const b = await page.locator('[data-zet="nummer:17"]').boundingBox();
    await page.dispatchEvent('[data-zet="nummer:17"]', 'pointerdown', { button: 0, pointerType: 'touch', clientX: b.x + b.width / 2, clientY: b.y + b.height / 2, bubbles: true });
    await page.waitForSelector('dialog[open] .rl-blad', { timeout: 3000 });
    await page.dispatchEvent('[data-zet="nummer:17"]', 'pointerup', { bubbles: true }).catch(() => {});
    const knoppen = await page.$$eval('dialog[open] [data-blad]', l => l.map(x => [x.getAttribute('data-blad'), x.getBoundingClientRect().height]));
    const sleutels = knoppen.map(k => k[0]);
    for (const k of ['nummer:17', 'split:14-17', 'split:16-17', 'split:17-18', 'split:17-20', 'rij:16-17-18', 'hoek:13-14-16-17', 'hoek:16-17-19-20', 'zes:13-14-15-16-17-18', 'zes:16-17-18-19-20-21']) {
      assert.ok(sleutels.includes(k), `${k} in het keuzeblad`);
    }
    for (const [, h] of knoppen) assert.ok(h >= 48, 'knoppen van 48 px');
    assert.equal(new Map(await inzetten(page)).size, 0, 'lang drukken legt geen fiche');
    await page.tap('dialog[open] [data-blad="split:17-20"]');
    await page.keyboard.press('Escape');
    assert.deepEqual(await inzetten(page), [['split:17-20', 100]]);
    await page.tap('[data-zet="rood"]');
    await page.tap('[data-rl="terug"]');
    assert.deepEqual(await inzetten(page), [['split:17-20', 100]], 'ongedaan haalt de laatste fiche weg');
    // grens: meer dan je hoogste inzet per draai kan niet, met een zin (sinds slotblik S6 volgt die de rang: rang 2 € 500)
    const grens = await page.evaluate(() => OW.casino.speler.limieten.maxInzet.roulette);
    const max = await page.evaluate(() => Math.max(...[...document.querySelectorAll('[data-fiche]')].map(x => +x.getAttribute('data-fiche'))));
    await page.tap(`[data-fiche="${max}"]`);
    for (let i = 0; i <= Math.ceil(grens / max); i++) await page.tap('[data-zet="rood"]');
    const melding = await page.textContent('[data-melding]');
    assert.match(melding, new RegExp('Je maximale inzet hier is €\\s' + (grens / 100).toLocaleString('nl-NL') + ' per draai\\.|mag maximaal'));
    const totaal = (await inzetten(page)).reduce((s, x) => s + x[1], 0);
    assert.ok(totaal <= grens, `totaal ${totaal}`);
    // draaien: na de uitslag blijft de inzet staan (Draai speelt hem opnieuw, de knop heet Verdubbelen);
    // na Wissen zet Herhalen de vorige inzet terug op de lege tafel (A2-7: Draai liep hier vast)
    const voor = await inzetten(page);
    await page.tap('[data-rl="draai"]');
    await page.waitForTimeout(400);
    await page.tap('[data-rl="draai"]');
    await wachtUitslag(page);
    assert.deepEqual(await inzetten(page), voor, 'de inzet blijft na de uitslag staan');
    assert.equal((await page.textContent('[data-herhaal]')).trim(), 'Verdubbelen');
    await page.tap('[data-rl="wis"]');
    assert.equal((await inzetten(page)).length, 0, 'Wissen maakt de tafel leeg');
    assert.equal((await page.textContent('[data-herhaal]')).trim(), 'Herhalen');
    await page.tap('[data-rl="herhaal"]');
    assert.deepEqual(await inzetten(page), voor, 'herhalen zet de vorige inzet terug');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('hertest punt 9: een tik vlak na de uitslag gaat nooit verloren; het grote wiel vangt geen tik voor de tafel', async () => {
  const { staat } = await H.speler(browser, { rang: 3 });
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/roulette' });
  try {
    await H.wachtSpel(page);
    await page.tap('[data-zet="zwart"]');
    await page.tap('[data-rl="draai"]');
    await page.waitForTimeout(300);
    await page.tap('[data-rl="draai"]');                      // het draaien overslaan
    await wachtUitslag(page);
    assert.equal(await page.evaluate(() => document.querySelector('.rl').classList.contains('is-wielgroot')), true, 'het grote wiel ligt over de tafel');
    // wat de tester deed: Wissen, een ander fiche, een getal; met echte tikken op het scherm, waar het wiel nog ligt
    const midden = async sel => { const b = await page.locator(sel).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    await page.touchscreen.tap(...(await midden('[data-rl="wis"]')));
    const fiches = await page.$$eval('[data-fiche]', x => x.map(e => +e.getAttribute('data-fiche')));
    const f = fiches[1] || fiches[0];
    await page.touchscreen.tap(...(await midden(`[data-fiche="${f}"]`)));
    await page.touchscreen.tap(...(await midden('[data-zet="nummer:17"]')));
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => document.querySelector('.rl').classList.contains('is-wielgroot')), false, 'het wiel ging weg');
    assert.deepEqual(await inzetten(page), [['nummer:17', f]], 'het fiche en het getal telden');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('alles met het toetsenbord', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440, pad: '/game/casino/roulette' });
  try {
    await H.wachtSpel(page);
    await page.focus('[data-zet="nummer:17"]');
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowUp');                     // computer: 18 ligt boven 17
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-n')), '18');
    await page.keyboard.press('Space');
    await page.keyboard.press('KeyM');
    await page.waitForSelector('dialog[open] .rl-blad');
    await page.keyboard.press('Tab');
    await page.focus('dialog[open] [data-blad="split:17-18"]');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    const m = new Map(await inzetten(page));
    assert.deepEqual([...m.keys()].sort(), ['nummer:17', 'nummer:18', 'split:17-18']);
    const n = await H.rondes(id);
    await page.focus('[data-rl="draai"]');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');                     // overslaan
    await wachtUitslag(page);
    assert.equal(await H.rondes(id), n + 1);
    await page.waitForFunction(() => document.querySelector('[data-live]').textContent.length > 0);
    const zin = await page.textContent('[data-live]');
    assert.match(zin, /^\d+ (rood|zwart|groen)\. Je krijgt/);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('eindbeelden: lobby en roulette op telefoon en computer', async () => {
  fs.mkdirSync(BEELD, { recursive: true });
  const { staat } = await H.speler(browser);
  const schiet = async (o, naam, doe) => {
    const { page, context } = await H.open(browser, staat, o);
    try {
      if (o.pad === '/game/casino') await H.wachtLobby(page); else await H.wachtSpel(page);
      await page.evaluate(() => { const e = document.getElementById('opstartfout'); if (e) e.remove(); });
      if (doe) await doe(page);
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(BEELD, naam) });
    } finally { await context.close(); }
  };
  const fiches = async page => {
    await page.tap('[data-fiche="1000"]'); await page.tap('[data-zet="rood"]'); await page.tap('[data-zet="nummer:17"]');
    await page.tap('[data-fiche="500"]'); await page.tap('[data-zet="dozijn:2"]'); await page.tap('[data-zet="kolom:3"]');
  };
  await schiet({ breed: 390, thema: 'nacht', pad: '/game/casino/roulette' }, 'casino-roulette-390-nacht.png', async page => {
    await fiches(page);
    await page.tap('[data-rl="draai"]');
    await wachtUitslag(page);
  });
  await schiet({ breed: 390, thema: 'nacht', pad: '/game/casino' }, 'casino-lobby-390-nacht.png');
  await schiet({ breed: 1440, thema: 'dag', pad: '/game/casino' }, 'casino-lobby-1440-dag.png');
  await schiet({ breed: 1440, thema: 'nacht', pad: '/game/casino/roulette' }, 'casino-roulette-1440-nacht.png', async page => {
    await page.click('[data-fiche="1000"]'); await page.click('[data-zet="rood"]'); await page.click('[data-zet="nummer:17"]');
    await page.click('[data-zet="dozijn:2"]'); await page.click('[data-zet="kolom:3"]');
  });
  for (const f of ['casino-roulette-390-nacht.png', 'casino-lobby-390-nacht.png', 'casino-lobby-1440-dag.png', 'casino-roulette-1440-nacht.png']) {
    assert.ok(fs.statSync(path.join(BEELD, f)).size > 20000, f);
  }
});
