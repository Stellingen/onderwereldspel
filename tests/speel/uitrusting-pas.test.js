'use strict';
// Naronde (H3): Uitrusting.
//  1. Op 390 blijft het stuk dat je bekijkt helemaal zichtbaar tussen de plakkende pop en het passpaneel onderin
//     (eerder viel het er half onder). De plekken naast de pop houden hun naam voor de schermlezer. B4 (19 dec): de man staat
//     groter (330 px, 270 tijdens het passen) en de koopknop staat bovenin het blad, zodat man, stuk en Kopen samen in beeld zijn.
//  2. Voor- en nadelen in één oogopslag, op 390 en 1440: elke kaart heeft groene en rode chips die samen precies de effecten
//     van het stuk noemen, en het passpaneel zegt in zinnen wat het oplevert (pijl omhoog) en wat het kost (pijl omlaag).
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const Persoon = require('../../gedeeld/persoon/persoon');
const RANG = require('../../gedeeld/regels/rangen');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');

let browser, db;
test.before(async () => {
  browser = await chromium.launch();
  db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, timezone: 'Z' });
});
test.after(async () => { if (browser) await browser.close(); if (db) await db.end(); });

async function speler() {
  const ctx = await browser.newContext();
  const naam = `Pas_${crypto.randomBytes(4).toString('hex')}`;
  const kop = { Origin: URL, 'X-OW': '1' };
  const r = await ctx.request.post(URL + '/api/registreer', { headers: kop, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 } });
  assert.equal(r.status(), 201, 'registreren');
  const p = await ctx.request.post(URL + '/api/persoon', { headers: kop, data: { persoon: Persoon.VOORBEELDEN[4], naam_auto: true } });
  assert.equal(p.status(), 200, 'personage');
  const staat = await ctx.storageState();
  await ctx.close();
  const [[a]] = await db.query('SELECT id FROM accounts WHERE naam = ?', [naam]);
  await db.query('UPDATE tegoed SET xp = ?, rang = ?, bank = ?, zwart = ? WHERE account_id = ?', [RANG.RANGEN[6].xp, 6, 5e7, 1e6, a.id]);
  return staat;
}

async function open(staat, breed) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 }, colorScheme: 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.goto(URL + '/game/jij/uitrusting', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.uitrusting && OW.uitrusting.st && OW.uitrusting.st.d && OW.Catalogus);
  await page.click('.uit-tabs [data-arg="winkels"]');
  await page.waitForSelector('.uit-stuk');
  return { context, page, fouten };
}

test('Uitrusting op 390: het bekeken stuk staat helemaal tussen de pop en het passpaneel', async () => {
  const staat = await speler();
  const { context, page, fouten } = await open(staat, 390);
  try {
    const n = await page.$$eval('.uit-stuk', l => l.length);
    assert.ok(n >= 6, `genoeg stukken in de winkel: ${n}`);
    for (const i of [0, 2, 5, n - 1]) {
      const b = page.locator('.uit-stuk').nth(i);
      await b.scrollIntoViewIfNeeded();
      // zoals een speler scrolt: het stuk net onder de plakkende man (sinds B4 staat de man groter in beeld, ook tijdens
      // het passen; het midden van het scherm ligt dan onder het podium)
      await page.evaluate(i2 => {
        const k = document.querySelectorAll('.uit-stuk')[i2], pod = document.querySelector('.uit-podium').getBoundingClientRect();
        k.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const r = k.getBoundingClientRect();
        scrollBy(0, r.top - pod.bottom - 12);
      }, i);
      await b.click();
      await page.waitForSelector('.uit-pas');
      await page.waitForTimeout(250);   // twee beelden: het schuiven na de tik
      const m = await page.evaluate(i2 => {
        const r = document.querySelectorAll('.uit-stuk')[i2].getBoundingClientRect();
        return { boven: r.top, onder: r.bottom, pop: document.querySelector('.uit-podium').getBoundingClientRect().bottom,
          pas: document.querySelector('.uit-pas').getBoundingClientRect().top,
          koop: (() => { const k = document.querySelector('.uit-pas [data-actie="uit-koop"], .uit-pas [data-actie="uit-trek"]'); if (!k) return null; const r = k.getBoundingClientRect(); return { boven: r.top, onder: r.bottom }; })(),
          popH: document.querySelector('.uit-pop').getBoundingClientRect().height,
          namen: [...document.querySelectorAll('.uit-slot')].map(s => s.textContent.trim()).filter(Boolean).length };
      }, i);
      assert.ok(m.boven >= m.pop - 1 && m.onder <= m.pas + 1, `stuk ${i}: ${Math.round(m.boven)}–${Math.round(m.onder)}, vrij tussen ${Math.round(m.pop)} en ${Math.round(m.pas)}`);
      assert.equal(m.namen, 15, 'de plekken houden hun naam voor de schermlezer (vijftien sinds 18 dec avond)');
      assert.ok(m.koop && m.koop.boven >= m.pas && m.koop.onder <= 844 - 56, `de koopknop staat in beeld zonder scrollen: ${JSON.stringify(m.koop)}`);
      assert.ok(m.popH >= 260, `de man staat groot in beeld tijdens het passen: ${Math.round(m.popH)} px`);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'geen zijwaarts scrollen');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

for (const breed of [390, 1440]) {
  test(`Uitrusting op ${breed}: voor- en nadelen in één oogopslag, op de kaart en in het passpaneel`, async () => {
    const staat = await speler();
    const { context, page, fouten } = await open(staat, breed);
    try {
      // elke kaart: de chips noemen precies de effecten van het stuk, groen wat het oplevert en rood wat het kost
      const kaarten = await page.evaluate(() => [...document.querySelectorAll('.uit-stuk')].map(b => {
        const id = b.getAttribute('data-arg').split('|')[1], s = OW.Catalogus.PER_ID[id];
        const kleur = c => getComputedStyle(c).color;
        return { id, plus: Object.values(s.fx).filter(v => v > 0).length, min: Object.values(s.fx).filter(v => v < 0).length,
          chipsPlus: b.querySelectorAll('.uit-chip--plus').length, chipsMin: b.querySelectorAll('.uit-chip--min').length,
          kleurPlus: [...b.querySelectorAll('.uit-chip--plus')].map(kleur), kleurMin: [...b.querySelectorAll('.uit-chip--min')].map(kleur),
          zichtbaar: [...b.querySelectorAll('.uit-chip')].every(c => { const r = c.getBoundingClientRect(); const k = b.getBoundingClientRect(); return r.width > 0 && r.left >= k.left - 1 && r.right <= k.right + 1; }) };
      }));
      assert.ok(kaarten.length >= 6);
      for (const k of kaarten) {
        assert.equal(k.chipsPlus, k.plus, `${k.id}: elk voordeel als chip`);
        assert.equal(k.chipsMin, k.min, `${k.id}: elk nadeel als chip`);
        assert.ok(k.zichtbaar, `${k.id}: de chips staan binnen de kaart`);
        if (k.kleurPlus.length && k.kleurMin.length) assert.notEqual(k.kleurPlus[0], k.kleurMin[0], `${k.id}: voordeel en nadeel hebben elk hun kleur`);
      }
      // het passpaneel: wat het oplevert en wat het kost in zinnen, met pijlen
      const met = kaarten.findIndex(k => k.plus && k.min);
      assert.ok(met >= 0, 'een stuk met een voordeel en een nadeel');
      await page.locator('.uit-stuk').nth(met).click();
      await page.waitForSelector('.uit-pas .uit-zinnen');
      const pas = await page.evaluate(() => {
        const z = s => [...document.querySelectorAll('.uit-pas ' + s + ' li')].filter(li => li.getClientRects().length).map(li => li.textContent.trim());
        return { plus: z('.uit-zinnen__lijst--plus'), min: z('.uit-zinnen__lijst--min'),
          inBeeld: (() => { const r = document.querySelector('.uit-pas .uit-zinnen').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })() };
      });
      assert.equal(pas.plus.length, kaarten[met].plus, `voordelen in zinnen: ${pas.plus.join(' / ')}`);
      assert.equal(pas.min.length, kaarten[met].min, `nadelen in zinnen: ${pas.min.join(' / ')}`);
      assert.ok(pas.inBeeld, 'de zinnen staan in beeld zonder te scrollen');
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}
