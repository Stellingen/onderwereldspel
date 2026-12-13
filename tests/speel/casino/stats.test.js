'use strict';
// M4-06 in de browser: statistieken en geschiedenis (ontwerp 07 v2 §3.5).
//  1. het grote getal is netto (terug min ingezet) en klopt tot op de cent met de database; rood bij verlies
//  2. per spel: rondes, ingezet, terug, netto, jouw terugbetaling naast de echte; "Bij deze inzetten verlies je gemiddeld"
//  3. periodes met het toetsenbord; geschiedenis met de uitslag terugkijken, Controleer en CSV
//  4. geen woorden die aansporen; geen zijwaarts scrollen op 390 en 1440; schermafdruk casino-stats-390-nacht.png
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const H = require('./casino-hulp');

const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });

// rondes spelen via de echte route (roulette op rood en krasloten), met de rem van de server
async function speel(page, lijst) {
  return page.evaluate(async lijst => {
    const C = OW.casino;
    await C.laad();
    const uit = [];
    for (const [spel, inzet, keuze] of lijst) {
      const r = await C.vraag('/api/casino/ronde', { ronde_id: OW.ulid(), spel, motor: C.motoren.HUIDIG[spel], inzet, keuze, betaal: 'auto',
        gezien: uit.length ? [[uit[uit.length - 1].ronde_id, uit[uit.length - 1].stappen]] : [] });
      uit.push(r);
    }
    return uit.map(r => ({ ronde_id: r.ronde_id, spel: r.spel, inzet: r.inzet, uit: r.uit, stappen: r.stappen }));
  }, lijst);
}
async function metStijl(page, sel) {
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector(sel, { timeout: 20000 });
    const ok = await page.evaluate(() => { const k = document.querySelector('.cpag__kop'); return !!k && getComputedStyle(k).borderTopLeftRadius === '16px'; });
    if (ok) return;
    await page.reload({ waitUntil: 'load' });
  }
  throw new Error('casinostijl laadt niet');
}
const zonderMime = f => f.filter(x => !/MIME type/.test(x));
const ROUL = c => ['roulette', c, { inzetten: [['rood', c]] }];
const KRAS = c => ['kraslot', c, {}];

test('netto, per spel en geschiedenis kloppen met de database', async () => {
  const { staat, id } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/stats' });
  try {
    await metStijl(page, '.st-top__getal');
    const rondes = await speel(page, [ROUL(2000), ROUL(1000), KRAS(500), ROUL(2000), KRAS(1000), ROUL(500)]);
    const db = await H.dbNu().q(`SELECT CAST(SUM(inzet) AS CHAR) AS i, CAST(SUM(uit) AS CHAR) AS u, COUNT(*) AS n FROM casino_ronde WHERE account_id = ? AND soort = 'gewoon'`, [id]);
    const netto = Number(db[0].u) - Number(db[0].i);
    await page.evaluate(() => OW.ga('/game/casino/stats'));
    await page.waitForSelector('.st-spel');
    const getal = (await page.textContent('.st-top__getal')).replace(/\s/g, ' ');
    const verwacht = await page.evaluate(c => OW.geld.tekst(c, { soort: 'gewoon', teken: true }), netto);
    assert.equal(getal.replace(/ /g, ' '), verwacht.replace(/ /g, ' '));
    assert.equal(await page.evaluate(() => document.querySelector('.st-top__getal').classList.contains('is-min')), netto < 0);
    const top = await page.textContent('.st-top');
    assert.match(top, /Bij deze inzetten verlies je gemiddeld €/);
    assert.match(top, /Gekregen zonder inzet \(rad en uitdagingen\)/);
    assert.match(top, new RegExp('Rondes\\s*' + rondes.length));
    // per spel
    const spellen = await page.$$eval('.st-spel h3', l => l.map(x => x.textContent));
    assert.deepEqual(spellen.sort(), ['Krasloten', 'Roulette']);
    const rl = await page.textContent('.st-spel:has(h3:text("Roulette"))');
    assert.match(rl, /Rondes\s*4/);
    assert.match(rl, /echt 97,3%/);
    // geen aansporing en geen "raak %"
    const alles = await page.textContent('#pagina');
    assert.ok(!/nog één keer|bijna|raak|probeer je geluk|win nu/i.test(alles), 'geen aansporing');
    assert.ok(!/—/.test(alles));
    // periodes met het toetsenbord
    await page.focus('[data-st-periode="vandaag"]');
    await page.keyboard.press('ArrowRight');
    await page.waitForSelector('.st-dagen svg');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-st-periode')), '7');
    assert.equal(await page.locator('.st-dagen rect').count(), 7);
    // geschiedenis: terugkijken en Controleer
    assert.equal(await page.locator('.st-ronde').count(), 6);
    await page.click('.st-ronde:has-text("Roulette") .st-ronde__knop');
    await page.waitForFunction(() => /De bal viel op \d+/.test((document.querySelector('.st-ronde__detail') || {}).textContent || ''));
    assert.equal(await page.locator('.st-ronde__detail [data-controleer]').count(), 1);
    // filter en CSV
    await page.selectOption('[data-st-filter]', 'kraslot');
    await page.waitForFunction(() => document.querySelectorAll('.st-ronde').length === 2, null, { timeout: 5000 });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-st-csv]')]);
    const csv = await require('node:fs/promises').readFile(await dl.path(), 'utf8');
    assert.equal(csv.trim().split(/\r\n/).length, 3, 'kop en twee krasloten');
    assert.match(csv, /rondecode;tijd;spel/);
    const [sw, iw] = await H.geenZijwaarts(page);
    assert.ok(sw <= iw, `390: ${sw} > ${iw}`);
    assert.deepEqual(zonderMime(fouten), []);
  } finally { await context.close(); }
});

test('1440 px: geen zijwaarts scrollen; schermafdruk op 390 in Nacht', async () => {
  const { staat } = await H.speler(browser);
  let ctx = await H.open(browser, staat, { breed: 1440, pad: '/game/casino/stats' });
  try {
    await metStijl(ctx.page, '.st-top__getal');
    await speel(ctx.page, [ROUL(2000), ROUL(5000), KRAS(500), ROUL(1000), KRAS(2500), ROUL(10000), ROUL(2000), KRAS(500)]);
    await ctx.page.evaluate(() => OW.ga('/game/casino/stats'));
    await ctx.page.waitForSelector('.st-spel');
    const [sw, iw] = await H.geenZijwaarts(ctx.page);
    assert.ok(sw <= iw, `1440: ${sw} > ${iw}`);
    assert.deepEqual(zonderMime(ctx.fouten), []);
  } finally { await ctx.context.close(); }
  ctx = await H.open(browser, staat, { breed: 390, pad: '/game/casino/stats' });
  try {
    await metStijl(ctx.page, '.st-spel');
    await ctx.page.evaluate(() => scrollTo(0, 0));
    await ctx.page.waitForTimeout(300);
    await ctx.page.screenshot({ path: path.join(BEELD, 'casino-stats-390-nacht.png') });
  } finally { await ctx.context.close(); }
});
