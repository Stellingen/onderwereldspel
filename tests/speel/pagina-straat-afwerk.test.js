'use strict';
// Afwerkronde 2 (A2-1): wat bij het spelen van de straatschermen stuk of tegenstrijdig was, blijft heel.
//  1. Werk: prijs per stuk met centen, zodat aantal × prijs het bedrag op de knop is; geen hoofdletterlabels; een dubbele tik
//     op Verkoop boekt één ronde en geeft geen foutmelding; het dagplafond (14 uur) zegt "Morgen kun je weer werken";
//     wachttijden per lidmaatschap in woorden ("1 min 36 s"), niet als kloktijd. De tijd tot de dagwissel is een afteller
//     zoals overal (OW.tot): "3 uur 10 min", en in het laatste uur voor 5:00 "49:30".
//  2. Auto's: de kans in het vak is dezelfde als "Snel zonder spel is het …" eronder; 12 van 12 pogingen zegt waarom.
//  3. Bajes: de reden van de cel is een zin, ook bij een reden zonder klus (vroeger stond er de broncode van een functie).
//  4. Klussen: kans, buit, celstraf en beslag op de kaart en in het klusblad zijn de getallen van GET /api/klus (A2-9).
//  5. Na Speel blijft Tab in het spel (de pagina erachter is inert); Werk en Huurmoord in één kolom op 1024.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const persoonHulp = require('../hulp/persoon');
const RANG = require('../../gedeeld/regels/rangen');
const TIJD = require('../../gedeeld/tijd');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');

let browser, db;
test.before(async () => {
  browser = await chromium.launch();
  db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, timezone: 'Z' });
});
test.after(async () => { if (browser) await browser.close(); if (db) await db.end(); });

async function nieuwAccount(voor, xp, zwart) {
  const ctx = await browser.newContext();
  const naam = `${voor}_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', { headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 } });
  assert.equal(r.status(), 201, 'registreren');
  await persoonHulp.geefPersoon(ctx.request, URL);
  const staat = await ctx.storageState();
  await ctx.close();
  const [[a]] = await db.query('SELECT id FROM accounts WHERE naam = ?', [naam]);
  await db.query('UPDATE tegoed SET xp = ?, rang = ?, zwart = ? WHERE account_id = ?', [xp, RANG.stand(xp).rang, zwart, a.id]);
  return { naam, staat, id: a.id };
}
async function open(acc, pad, id, breed = 390) {
  const context = await browser.newContext({ storageState: acc.staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 } });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(i => window.OW && OW.gestart === true && OW.router.huidig && OW.router.huidig.id === i, id);
  return { context, page, fouten };
}
const tekst = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }, sel).then(x => x.replace(/\s+/g, ' ').trim());
const euro = s => Number(String(s).replace(/[^\d,]/g, '').replace(',', '.'));

test('Werk: prijs per stuk telt op tot de knop, geen hoofdletters, dubbele tik op Verkoop is één ronde, plafond en wachttijden in woorden', async () => {
  const acc = await nieuwAccount('Deal', 9000, 500000);
  const { context, page, fouten } = await open(acc, '/game/straat/werk', 'straat-werk');
  try {
    await page.waitForSelector('.deal-buurt');
    const stuk = await tekst(page, '.deal-groot .stat__getal');
    const knop = await tekst(page, '[data-actie="deal-inkoop"]');
    const [, n, totaal] = knop.match(/^Koop (\d+) voor (€ [\d.]+)$/) || [];
    assert.ok(n, knop);
    assert.ok(Math.abs(euro(stuk) * Number(n) - euro(totaal)) < 1, `${n} × ${stuk} ≠ ${totaal}`);
    // geen hoofdletterlabels
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.deal-deel__kop')).textTransform), 'none');
    // de wachttijd na een ronde in woorden, met jouw kolom gemarkeerd
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.werk-deal .werk-lid tbody td')].map(td => td.textContent)), ['2 min', '1 min 40 s', '1 min 26 s']);
    // inkopen, dan twee keer snel op Verkoop: één ronde, geen foutmelding
    await page.click('[data-actie="deal-inkoop"]');
    await page.waitForFunction(() => /op voorraad/.test(document.querySelector('.deal-prod.is-gekozen').innerText));
    const b = page.locator('.deal-buurt.is-best [data-actie="deal-verkoop"]');
    await b.click();
    await b.click({ force: true });
    await page.waitForSelector('.deal-laatste');
    await page.waitForTimeout(600);
    const [[v]] = await db.query('SELECT COUNT(*) AS n FROM deal_verkoop WHERE account_id = ?', [acc.id]);
    assert.equal(Number(v.n), 1, 'één ronde geboekt');
    assert.ok(!(await page.evaluate(() => [...document.querySelectorAll('.melding')].some(m => /Koop eerst|over \d/.test(m.textContent)))), 'geen foutmelding na de dubbele tik');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
  // het dagplafond van 14 uur. De verkoop hierboven kan je in de cel brengen (dealen heeft een pakkans); de cel gaat voor
  // in de reden, dus eerst weer vrij, en dan een nieuwe pagina (de cel staat anders nog in de bronnen van de browser).
  await db.query('UPDATE justitie SET cel_tot = NULL WHERE account_id = ?', [acc.id]);
  const dag = TIJD.dag(Date.now());
  for (const u of [8, 4, 2]) {
    await db.query("INSERT INTO baantje (account_id, plek, ref, rang, uren, dag, loon, start_op, klaar_op, status, betaald) VALUES (?, 1, 'b01', 5, ?, ?, 100, DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 1 MINUTE), UTC_TIMESTAMP(3), 'klaar', 100)", [acc.id, u, dag]);
  }
  const p2 = await open(acc, '/game/straat/werk', 'straat-werk');
  try {
    const page = p2.page;
    await page.waitForFunction(() => /14 van 14 uur/.test((document.querySelector('.werk-uren') || {}).textContent || ''));
    assert.equal((await page.textContent('[data-actie="werk-start"]')).replace(/\s+/g, ' ').trim(), 'Morgen kun je weer werken');   // hoofdknop in kapitalen (T1): de tekst in de html
    assert.match(await tekst(page, '#werk-baan-reden'), /Je hebt vandaag genoeg gewerkt\. Om 5:00 begint een nieuwe dag, over (\d+ uur|\d+:\d\d)/);
    assert.match(await tekst(page, '.werk-uren'), /0 van 1 plek bezet/);
    assert.deepEqual(p2.fouten, []);
  } finally { await p2.context.close(); }
});

test('Auto’s: de kans in het vak is die van Snel zonder spel; 12 van 12 pogingen zegt wanneer het weer kan', async () => {
  const acc = await nieuwAccount('Auto', 9000, 100000);
  const dag = TIJD.dag(Date.now());
  for (let n = 0; n < 12; n++) {
    await db.query('INSERT INTO auto_poging (account_id, dag, t, gelukt, uitslag) VALUES (?, ?, DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ? MINUTE), 0, ?)', [acc.id, dag, 60 - n, JSON.stringify({ status: 'klaar', gelukt: false })]);
  }
  const { context, page, fouten } = await open(acc, '/game/straat/autos', 'straat-autos');
  try {
    await page.waitForSelector('.auto-stats');
    const vak = await tekst(page, '.auto-stats .stat:first-child .stat__getal');
    const zin = await tekst(page, '.aanpak__kans');
    assert.match(zin, new RegExp(`Snel zonder spel is het ${vak.replace('%', '')}%\\.`), `${vak} | ${zin}`);
    assert.match(await tekst(page, '#auto-reden'), /Je hebt alle pogingen van vandaag gedaan\. Over (\d+ uur|\d+:\d\d)/);
    assert.ok(await page.evaluate(() => document.querySelector('.auto-stats .stat:nth-child(2) .stat__getal').classList.contains('kleur-gezocht')));
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.auto-paneel .werk-lid tbody td')].map(td => td.textContent)), ['5 min', '4 min 10 s', '3 min 34 s', '4', '8', '12']);   // wachten ÷ de lijn (1,2 en 1,4; L1)
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('Bajes: de reden van je cel is altijd een zin', async () => {
  for (const [reden, zin] of [['auto', /^Gepakt bij het stelen van een auto\./], ['deal:p1', /^Gepakt bij het dealen\./], ['klus', /^Opgepakt\./], ['opdracht:c01', /^Gepakt bij een contract\./]]) {
    const acc = await nieuwAccount('Cel', 9000, 0);
    await db.query('UPDATE justitie SET cel_tot = DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 10 MINUTE), cel_sinds = UTC_TIMESTAMP(3), cel_reden = ? WHERE account_id = ?', [reden, acc.id]);
    const { context, page, fouten } = await open(acc, '/game/bajes', 'bajes');
    try {
      await page.waitForSelector('.bajes__reden');
      const t = await tekst(page, '.bajes__reden');
      assert.match(t, zin, `${reden}: ${t}`);
      assert.doesNotMatch(t, /function|=>|return/);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

async function oudeKlussen(id, n = 30) {
  for (let k = 0; k < n; k++) {
    const t = (Date.now().toString(36) + crypto.randomBytes(12).toString('hex')).toUpperCase().slice(0, 26);
    await db.query("INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, motor, zaad, start_op, status, klaar_op, uitslag) VALUES (?, ?, 'klus', 'fiets', 'klik', NULL, 1, 1, DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 2 DAY), 'klaar', DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 2 DAY), '{}')", [t, id]);
  }
}

test('Klussen: kans, buit, cel en beslag zijn de getallen van de server, op de kaart en in het klusblad', async () => {
  const acc = await nieuwAccount('Klus', 27000, 8000000);
  await oudeKlussen(acc.id);                                            // voorbij de zachte start
  const { context, page, fouten } = await open(acc, '/game/straat/klussen', 'straat-klussen', 1440);
  try {
    await page.waitForFunction(() => OW.klussen.lokaal.srv && document.querySelector('.kk__speel'));
    const kaart = page.locator('.kk:has(.kk__speel)').first();
    const id = await kaart.getAttribute('data-k');
    const sv = await page.evaluate(i => OW.klussen.lokaal.srv[i], id);
    const geld = (c, o) => page.evaluate(([x, y]) => OW.geld.tekst(x, Object.assign({ soort: 'gewoon' }, y)), [c, o || {}]).then(x => x.replace(/\s/g, ' '));
    // op de kaart drie getallen: de kans zonder spel, de hoogste buit met het spel en de energie
    const getallen = (await kaart.locator('.kk__feit b').allInnerTexts()).map(x => x.replace(/\s/g, ' '));
    assert.deepEqual(getallen.slice(0, 2), [Math.round(sv.kansSnel) + '%', await geld(sv.buitSpel[1], { ruimte: 'krap' })]);
    await kaart.locator('.kk__i').click();
    const naam = require('../../gedeeld/regels/misdaden').klus(id).naam;
    await page.waitForFunction(n => { const k = document.querySelector('dialog.blad--klus[open] h2'); return k && k.textContent === n && document.querySelector('.klusblad .uitkomst'); }, naam);
    const blad = await tekst(page, 'dialog.blad--klus');
    const min = Math.max(1, Math.round(sv.celS / 60));
    const buitSpel = `${await geld(sv.buitSpel[0])} tot ${await geld(sv.buitSpel[1])}`;
    assert.ok(blad.includes(`opgepakt: ${min} minu`), `cel ${min} min | ${blad.slice(0, 200)}`);
    assert.ok(blad.includes(`neemt de politie ook ${await geld(sv.beslag)} van je contant`), `beslag | ${blad.slice(0, 260)}`);
    assert.ok(blad.includes(buitSpel) && blad.includes(`${Math.round(sv.spelVan)} tot ${Math.round(sv.spelTot)}%`) && blad.includes(`${Math.round(sv.kansSnel)}% kans`), 'blad noemt dezelfde kans en buit');
    assert.match(blad, /daarna \d+ (min|s)( \d+ s)? wachten|plus € [\d.]+ (inleg|steekpenning)/);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('Na Speel blijft Tab in het spel; Werk en Huurmoord staan op 1024 in één kolom', async () => {
  const acc = await nieuwAccount('Tab', 70000, 8000000);
  const { context, page, fouten } = await open(acc, '/game/straat/klussen', 'straat-klussen', 1440);
  try {
    await page.waitForFunction(() => window.MG && MG.klus && document.querySelector('.kk__speel'), null, { timeout: 20000 });
    await page.focus('.kk__speel');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => { const o = document.querySelector('.mg-overlay'); return o && o.contains(document.activeElement); }, null, { timeout: 10000 });
    for (let n = 0; n < 6; n++) {
      await page.keyboard.press('Tab');
      assert.ok(await page.evaluate(() => document.querySelector('.mg-overlay').contains(document.activeElement)), `Tab ${n + 1} bleef niet in het spel`);
    }
    assert.ok(await page.evaluate(() => document.querySelector('.app').inert), 'de pagina achter het spel is inert');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
  for (const [pad, id, sel] of [['/game/straat/werk', 'straat-werk', '.werk-raster'], ['/game/straat/huurmoord', 'straat-huurmoord', '.hm-raster']]) {
    const o = await open(acc, pad, id, 1024);
    try {
      await o.page.waitForSelector(sel);
      await o.page.waitForTimeout(400);
      const kol = await o.page.evaluate(s => getComputedStyle(document.querySelector(s)).gridTemplateColumns.split(' ').length, sel);
      assert.equal(kol, 1, `${pad} op 1024: één kolom`);
      assert.equal(await o.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      assert.deepEqual(o.fouten, []);
    } finally { await o.context.close(); }
  }
});

test('Herladen midden in een klus: de klus wordt afgerond en de kaart zegt wat er gebeurde', async () => {
  const acc = await nieuwAccount('Herlaad', 1000, 100000);
  const { context, page, fouten } = await open(acc, '/game/straat/klussen', 'straat-klussen');
  try {
    await page.waitForFunction(() => window.MG && MG.klus && document.querySelector('.kk__speel'), null, { timeout: 20000 });
    const id = await page.locator('.kk:has(.kk__speel)').first().getAttribute('data-k');
    await page.click(`[data-vak="kk-${id}"] .kk__speel`);
    await page.waitForSelector('.mg-overlay', { state: 'visible' });
    await page.evaluate(() => OW.bewaar.nu());
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector(`[data-vak="kk-${id}"] .kk__uitslag`, { timeout: 15000 });
    assert.match(await tekst(page, `[data-vak="kk-${id}"] .kk__uitslag`), /Je liep weg\. De klus is mislukt, je energie is op\.|Je ging weg midden in het spel\./);
    assert.equal(await page.evaluate(() => !!document.querySelector('dialog[open]')), false, 'geen blad');
    const [[n]] = await db.query("SELECT COUNT(*) AS n FROM klus_ticket WHERE account_id = ? AND status = 'open'", [acc.id]);
    assert.equal(Number(n.n), 0, 'geen kaartje meer open');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
