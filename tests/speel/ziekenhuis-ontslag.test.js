'use strict';
// Naronde (H3): "Direct ontslag" uit het ziekenhuis (Jij › Trainen en bijkomen), gespeeld zoals een speler het doet.
//  1. Genoeg op de bank: één tik betaalt R.ontslag van de bank (één boeking 'ontslag'), het ziekenhuis is weg uit de
//     database en uit beeld, de melding zegt het, en een dubbele tik betaalt niet twee keer.
//  2. Te weinig op de bank: de knop staat uit met de reden eronder (wat je hebt en wat het kost, zoals de HUD het afrondt);
//     een tik doet niets: geen verzoek, geen boeking, je blijft liggen.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const persoonHulp = require('../hulp/persoon');
const RANG = require('../../gedeeld/regels/rangen');
const R = require('../../gedeeld/bronnen');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');

let browser, db;
test.before(async () => {
  browser = await chromium.launch();
  db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, timezone: 'Z' });
});
test.after(async () => { if (browser) await browser.close(); if (db) await db.end(); });

const RANG_NR = 4;
const PRIJS = R.ontslag({ rang: RANG_NR });

async function inZiekenhuis(bank) {
  const ctx = await browser.newContext();
  const naam = `Zh_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', { headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 } });
  assert.equal(r.status(), 201, 'registreren');
  await persoonHulp.geefPersoon(ctx.request, URL);
  const staat = await ctx.storageState();
  await ctx.close();
  const [[a]] = await db.query('SELECT id FROM accounts WHERE naam = ?', [naam]);
  await db.query('UPDATE tegoed SET xp = ?, rang = ?, bank = ? WHERE account_id = ?', [RANG.RANGEN[RANG_NR].xp, RANG_NR, bank, a.id]);
  const tot = new Date(Date.now() + 40 * 60000);
  const [j] = await db.query('UPDATE justitie SET ziekenhuis_tot = ? WHERE account_id = ?', [tot, a.id]);
  if (!j.affectedRows) await db.query('INSERT INTO justitie (account_id, ziekenhuis_tot, bijgewerkt_op) VALUES (?, ?, ?)', [a.id, tot, new Date()]);
  return { id: a.id, staat };
}
async function open(staat, breed) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 } });
  const page = await context.newPage();
  const fouten = [], verzoeken = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  page.on('request', q => { if (q.url().includes('/api/justitie/ziekenhuis')) verzoeken.push(q.method()); });
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.goto(URL + '/game/jij/trainen', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.router.huidig);
  await page.waitForSelector('.tr-zh [data-actie="trainen-ontslag"]', { timeout: 20000 });
  return { context, page, fouten, verzoeken };
}
const tekst = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }, sel).then(x => x.replace(/\s+/g, ' ').trim());
const ontslagen = async id => Number((await db.query("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort = 'ontslag'", [id]))[0][0].n);
const bankNu = async id => Number((await db.query('SELECT bank FROM tegoed WHERE account_id = ?', [id]))[0][0].bank);
const ligt = async id => !!(await db.query('SELECT ziekenhuis_tot FROM justitie WHERE account_id = ?', [id]))[0][0].ziekenhuis_tot;

for (const breed of [390, 1440]) {
  test(`Direct ontslag met genoeg op de bank (${breed}): één betaling, uit het ziekenhuis, ook in beeld`, async () => {
    const s = await inZiekenhuis(PRIJS * 3);
    const { context, page, fouten, verzoeken } = await open(s.staat, breed);
    try {
      const knop = await tekst(page, '[data-actie="trainen-ontslag"]');
      const euro = await page.evaluate(c => OW.geld.tekst(c).replace(/\s/g, ' '), PRIJS);
      assert.equal(knop, `Direct ontslag voor ${euro}`);
      assert.equal(await page.getAttribute('[data-actie="trainen-ontslag"]', 'aria-disabled'), null, 'de knop staat aan');
      // dubbel tikken: één verzoek dat betaalt
      await page.evaluate(() => { const k = document.querySelector('[data-actie="trainen-ontslag"]'); k.click(); k.click(); });
      await page.waitForFunction(() => !document.querySelector('.tr-zh'), null, { timeout: 15000 });
      await page.waitForTimeout(500);
      assert.equal(await ontslagen(s.id), 1, 'één boeking ontslag');
      assert.equal(await bankNu(s.id), PRIJS * 2, 'de prijs ging van de bank');
      assert.equal(await ligt(s.id), false, 'niet meer in het ziekenhuis');
      assert.match(await tekst(page, '#postvak, .meldingen, .melding, [data-meldingen]') + ' ' + await page.evaluate(() => JSON.stringify(S.postvak || S.meldingen || '')), /Ontslagen uit het ziekenhuis/);
      assert.equal(await page.evaluate(() => T.tegoed.bank), PRIJS * 2, 'de HUD kent het nieuwe saldo');
      assert.ok(verzoeken.length >= 1);
      assert.deepEqual(fouten.filter(f => !/409/.test(f)), []);
    } finally { await context.close(); }
  });
}

test('Direct ontslag met te weinig op de bank: de knop staat uit met de reden, een tik doet niets', async () => {
  const bank = PRIJS - 12345;
  const s = await inZiekenhuis(bank);
  const { context, page, fouten, verzoeken } = await open(s.staat, 390);
  try {
    assert.equal(await page.getAttribute('[data-actie="trainen-ontslag"]', 'aria-disabled'), 'true');
    const [heb, kost] = await page.evaluate(([b, p]) => [OW.geld.tekst(b, { soort: 'bezit' }), OW.geld.tekst(p)].map(x => x.replace(/\s/g, ' ')), [bank, PRIJS]);
    assert.equal(await tekst(page, '#tr-ontslag-r'), `Ontslag betaal je van je bank. Daar staat ${heb}, dit kost ${kost}.`);
    assert.equal(await page.getAttribute('[data-actie="trainen-ontslag"]', 'aria-describedby'), 'tr-ontslag-r');
    await page.click('[data-actie="trainen-ontslag"]', { force: true });
    await page.waitForTimeout(800);
    assert.deepEqual(verzoeken, [], 'geen verzoek naar de server');
    assert.equal(await ontslagen(s.id), 0);
    assert.equal(await bankNu(s.id), bank);
    assert.equal(await ligt(s.id), true, 'je blijft liggen');
    assert.ok(await page.$('.tr-zh'), 'het ziekenhuis staat nog in beeld');
    // de server weigert het ook als iemand toch post
    const r = await page.evaluate(() => fetch('/api/justitie/ziekenhuis', { method: 'POST', credentials: 'same-origin', headers: { 'X-OW': '1', 'Content-Type': 'application/json' }, body: '{}' }).then(x => x.status));
    assert.ok(r >= 400, `server weigert: ${r}`);
    assert.equal(await bankNu(s.id), bank, 'de server boekt niets bij te weinig');
    assert.deepEqual(fouten.filter(f => !/\b4\d\d\b/.test(f)), []);
  } finally { await context.close(); }
});
