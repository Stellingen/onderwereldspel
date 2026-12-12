'use strict';
// Afwerkronde 2 (A2-2), de geldschermen als speler. Eigen database en eigen server op een vrije poort boven 3200.
//  1. Beurs zonder koersen: één duidelijke lege toestand ("De beurs is nog dicht"), geen filter met nullen, geen
//     tegenstrijdige zin; na de eerste koers staat de lijst er;
//  2. Beurs: een deel verkopen (het voorlopige beeld liep vast in een eindeloze lus) en de rest; het grootboek klopt;
//  3. het bedragblad: twee keer Enter opent het blad niet opnieuw; een dubbeltik op de hoofdknop boekt één keer en de
//     tweede tik landt niet op de tabbalk eronder;
//  4. een goedkope kluis kopen met een dubbeltik koopt er één;
//  5. Alle geldstromen: "Wat er gebeurde" toont de boekingen uit het grootboek met het saldo erna;
//  6. Witwassen: een route op slot heeft het slot onder de tekst en geen meter;
//  7. na alles: elk saldo is gelijk aan de som van zijn grootboekregels.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const net = require('node:net');
const { chromium } = require('playwright');
const mysql = require('mysql2/promise');
const { SOCKET, GEBRUIKER, geheimenEnv } = require('../hulp/omgeving');
const { startServer, wachtOp } = require('../hulp/server');
const { geefPersoon } = require('../hulp/persoon');
const { migreer } = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const markt = require('../../server/lib/markt');
const opdracht = require('../../server/lib/opdracht');

const DB = `ow_a22_${process.pid}_${crypto.randomBytes(2).toString('hex')}`;
let browser, db, srv, URL;
const accounts = [];

const vrij = poort => new Promise(r => { const s = net.connect({ port: poort, host: '127.0.0.1' }); s.once('connect', () => { s.destroy(); r(false); }); s.once('error', () => r(true)); });
const VAN_ONS = /geld|gb-|gbe-|bank|beurs|bedragblad|grafiek|bezit|witwas|stromen/i;
const tekst = (page, sel) => page.$eval(sel, el => el.textContent.replace(/\s+/g, ' ').replace(/\u00a0/g, ' ').trim());

async function speler({ xp = 48000, bank = 0, zwart = 0 } = {}) {
  const ctx = await browser.newContext();
  const naam = `Afw_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', { headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1990 } });
  assert.equal(r.status(), 201, 'registreren');
  await geefPersoon(ctx.request, URL);
  const staat = await ctx.storageState();
  await ctx.close();
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/afwerk', nu: Date.now() }, async o => {
    if (xp) await o.boek('xp', xp, 'start');
    if (bank) await o.boek('bank', bank, 'start');
    if (zwart) await o.boek('zwart', zwart, 'start');
  });
  accounts.push(id);
  return { id, staat };
}

async function open(staat, { breed = 390, thema = 'nacht', pad = '/game/geld/bank' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 }, colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('pageerror', e => { if (VAN_ONS.test(e.stack || e.message)) fouten.push(e.message); });
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.teksten && OW.teksten.bank && OW.teksten.beurs && OW.teksten.stromen);
  const eigen = async () => fouten.concat(await page.evaluate(re => (OW.fouten || []).filter(f => new RegExp(re, 'i').test(f.waar + ' ' + f.tekst)).map(f => f.waar + ': ' + f.tekst.slice(0, 200)), VAN_ONS.source));
  return { context, page, eigen };
}

// koersen van een dag (test 1 begint juist zonder); elke test die de beurs nodig heeft, roept dit aan
let getikt = false;
async function koersen() {
  if (getikt) return;
  getikt = true;
  const nu = Date.now();
  await markt.tik(db, nu - 864e5);
  await markt.tik(db, nu);
}
const regels = async (id, soort) => (await db.q('SELECT munt, bedrag FROM grootboek WHERE account_id = ? AND soort = ? ORDER BY id', [id, soort])).map(r => Number(r.bedrag));
async function grootboekKlopt(id) {
  const t = (await db.q('SELECT zwart, kluis, bank FROM tegoed WHERE account_id = ?', [id]))[0];
  for (const m of ['zwart', 'kluis', 'bank']) {
    const som = Number((await db.q('SELECT COALESCE(SUM(bedrag), 0) AS s FROM grootboek WHERE account_id = ? AND munt = ?', [id, m]))[0].s);
    assert.equal(Number(t[m]), som, `account ${id}: ${m} is gelijk aan de som van het grootboek`);
  }
}

test.before(async () => {
  const c = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER });
  await c.query(`CREATE DATABASE \`${DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await c.end();
  const pool = mysql.createPool({ socketPath: SOCKET, user: GEBRUIKER, database: DB, connectionLimit: 1, timezone: 'Z' });
  try { await migreer(pool); } finally { await pool.end(); }
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: DB, naam: DB }, null, { connectionLimit: 3 });
  let poort = 3321 + (process.pid % 15);
  while (!(await vrij(poort))) poort++;
  srv = await startServer({ poort, env: Object.assign({ NODE_ENV: 'test', OW_TEST: '1', OW_DEV: '0', OW_BETAAL: 'nep',
    OW_DB_SOCKET: SOCKET, OW_DB_GEBRUIKER: GEBRUIKER, OW_DB_NAAM: DB }, geheimenEnv()), wachtMs: 60000 });
  assert.ok(!srv.gestopt(), 'server start: ' + srv.uitvoer().slice(-500));
  URL = srv.url;
  browser = await chromium.launch();
});
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.stop();
  if (db) await db.sluit();
  const c = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER });
  try { await c.query(`DROP DATABASE IF EXISTS \`${DB}\``); } finally { await c.end(); }
});

test('Beurs zonder koersen: de beurs is dicht, zonder filter met nullen of tegenstrijdige zin; daarna de lijst', async () => {
  const { staat } = await speler({ bank: 1000000 });
  for (const breed of [390, 1440]) {
    const { context, page, eigen } = await open(staat, { breed, pad: '/game/geld/beurs' });
    try {
      await page.waitForSelector('.beurs-dicht');
      const uit = await page.evaluate(() => ({
        lijst: document.querySelector('[data-vak="gbe-lijst"]').textContent.replace(/\s+/g, ' ').trim(),
        filter: document.querySelectorAll('.beurs-filter button').length,
        filterZichtbaar: getComputedStyle(document.querySelector('.beurs-filter')).display,
        chip: document.querySelector('[data-vak="gbe-chips"]').textContent.trim(),
        pagina: document.getElementById('pagina').textContent.replace(/\s+/g, ' '),
        kolommen: getComputedStyle(document.querySelector('.beurs-raster')).gridTemplateColumns.split(' ').length,
        scroll: [document.documentElement.scrollWidth, innerWidth]
      }));
      assert.match(uit.lijst, /^De beurs is nog dicht ?Er zijn nog geen koersen\./);
      assert.equal(uit.filter, 0, 'geen filter zonder producten');
      assert.equal(uit.filterZichtbaar, 'none', 'ook geen lege balk');
      assert.equal(uit.chip, 'Nog geen koersen');
      assert.doesNotMatch(uit.pagina, /Kies een product onder Alles|staan even stil/);
      assert.match(uit.pagina, /Beleggen kan zodra de beurs open is\./);
      assert.equal(uit.kolommen, 1, `${breed}: geen leeg vak rechts`);
      assert.equal(uit.scroll[0], uit.scroll[1]);
      assert.deepEqual(await eigen(), []);
    } finally { await context.close(); }
  }
  // de eerste koersen: de lijst staat er, de lege toestand is weg
  await koersen();
  const { context, page, eigen } = await open(staat, { breed: 390, pad: '/game/geld/beurs' });
  try {
    await page.waitForSelector('.fonds-rij');
    assert.equal(await page.$('.beurs-dicht'), null);
    assert.ok((await page.$$('.beurs-filter button')).length === 4);
    assert.deepEqual(await eigen(), []);
  } finally { await context.close(); }
});

test('Beurs: een deel verkopen en daarna de rest; het voorlopige beeld werkt en het grootboek klopt', async () => {
  await koersen();
  const { id, staat } = await speler({ bank: 5000000 });
  const { context, page, eigen } = await open(staat, { breed: 1440, pad: '/game/geld/beurs' });
  try {
    await page.waitForSelector('.fonds-rij[data-arg="GOUD"]');
    await page.click('.fonds-rij[data-arg="GOUD"]');
    await page.waitForSelector('.beurs-kolom [data-actie="beurs-koop"]:not([aria-disabled])');
    await page.click('.beurs-kolom [data-actie="beurs-koop"]');
    await page.fill('dialog.blad--bedrag[open] input', '1000');
    await page.keyboard.press('Enter');
    await wachtOp(async () => (await regels(id, 'markt_koop')).length === 1);
    const verkoop = '.beurs-kolom [data-actie="beurs-verkoop"]:not([aria-disabled])';
    await page.waitForSelector(verkoop);
    await page.click(verkoop);
    await page.click('dialog.blad--bedrag[open] [data-snel="0.5"]');
    const helft = await tekst(page, '.bedragblad__knop');
    await page.keyboard.press('Enter');
    // het voorlopige beeld: de positie is meteen kleiner, zonder fout
    await page.waitForSelector('.beurs-kolom .beurs-positie .bezig-chip', { timeout: 3000 }).catch(() => {});
    await wachtOp(async () => (await regels(id, 'markt_verkoop')).length === 1);
    const v1 = await regels(id, 'markt_verkoop');
    assert.equal(helft, 'Verkoop voor € ' + Math.round(v1[0] / 100).toLocaleString('nl-NL'), 'het bedrag op de knop is wat er geboekt werd');
    await page.waitForSelector(verkoop);
    await page.click(verkoop);
    await page.click('dialog.blad--bedrag[open] [data-snel="1"]');
    await page.keyboard.press('Enter');
    await wachtOp(async () => (await regels(id, 'markt_verkoop')).length === 2);
    await page.waitForFunction(() => /Je hebt nu niets belegd\./.test(document.querySelector('[data-vak="gbe-port"]').textContent));
    assert.equal((await db.q('SELECT COUNT(*) AS n FROM markt_positie WHERE account_id = ? AND aantal > 0', [id]))[0].n, 0);
    assert.deepEqual(await eigen(), [], 'geen fout in het voorlopige beeld (vroeger: Maximum call stack size exceeded)');
    await grootboekKlopt(id);
  } finally { await context.close(); }
});

test('bedragblad: twee keer Enter opent het niet opnieuw; een dubbeltik boekt één keer en raakt de tabbalk niet', async () => {
  const { id, staat } = await speler({ bank: 1000000 });
  const { context, page, eigen } = await open(staat, { breed: 390 });
  try {
    await page.waitForSelector('[data-actie="bank-stort"].knop--hoofd:not([aria-disabled])');
    await page.click('[data-actie="bank-stort"].knop--hoofd');
    await page.fill('dialog.blad--bedrag[open] input', '2,5k');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await wachtOp(async () => (await regels(id, 'stort')).length === 1);
    await page.waitForTimeout(300);
    assert.equal(await page.$('dialog[open]'), null, 'het blad is dicht en niet opnieuw open');
    assert.deepEqual(await regels(id, 'stort'), [-250000]);
    // opnemen: Alles en een dubbeltik op de hoofdknop (die op de telefoon boven de tabbalk staat)
    await page.waitForSelector('[data-actie="bank-haal"]:not([aria-disabled])');
    await page.click('[data-actie="bank-haal"]');
    await page.click('dialog.blad--bedrag[open] [data-snel="1"]');
    await page.dblclick('.bedragblad__knop');
    await wachtOp(async () => (await regels(id, 'haal')).length === 1);
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => location.pathname), '/game/geld/bank', 'de tweede tik opende geen andere pagina');
    assert.deepEqual(await regels(id, 'haal'), [250000]);
    assert.deepEqual(await eigen(), []);
    await grootboekKlopt(id);
  } finally { await context.close(); }
});

test('een goedkope kluis kopen met een dubbeltik koopt er één', async () => {
  const { id, staat } = await speler({ bank: 100000000 });
  const { context, page, eigen } = await open(staat, { breed: 1440 });
  try {
    await page.waitForSelector('[data-actie="bank-kluis-koop"]:not([aria-disabled])');
    await page.dblclick('[data-actie="bank-kluis-koop"]');
    await wachtOp(async () => (await regels(id, 'kluis_koop')).length >= 1);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    assert.equal((await regels(id, 'kluis_koop')).length, 1, 'één kluis');
    assert.equal(Number((await db.q('SELECT kluis_niveau FROM bank_rekening WHERE account_id = ?', [id]))[0].kluis_niveau), 1);
    assert.deepEqual(await eigen(), []);
    await grootboekKlopt(id);
  } finally { await context.close(); }
});

test('Alle geldstromen: Wat er gebeurde toont de boekingen met het saldo erna', async () => {
  const { id, staat } = await speler({ bank: 5000000, zwart: 300000 });
  const { context, page, eigen } = await open(staat, { breed: 390, pad: '/game/geld/stromen' });
  try {
    const ok = await page.evaluate(() => OW.api.post('/api/bank/stort', { bedrag: 1234500 }).then(() => 'ok', e => e.fout));
    assert.equal(ok, 'ok');
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.st-boeking');
    const uit = await page.evaluate(() => ({
      eerste: document.querySelector('.st-boeking').textContent.replace(/\s+/g, ' ').replace(/\u00a0/g, ' ').trim(),
      n: document.querySelectorAll('.st-boeking').length,
      samen: [...document.querySelectorAll('.st-samen tbody tr')].map(r => [...r.children].map(c => c.textContent.replace(/\u00a0/g, ' ').trim()).join(' | ')),
      scroll: [document.documentElement.scrollWidth, innerWidth]
    }));
    // nieuwste eerst: het sparen, met het saldo van ná de boeking
    assert.match(uit.eerste, /^\d\d:\d\d ?Naar je spaarrekening ?Wit ?−€ 12\.345 ?daarna € 37\.655$/);
    assert.equal(uit.n, 4, 'startgeld bij registreren, start wit, start contant en het sparen (geen XP)');
    assert.deepEqual(uit.samen, ['Wit | +€ 50.000 | −€ 12.345', 'Contant | +€ 3.100 | € 0', 'Kluis | € 0 | € 0']);
    await page.click('[data-actie="stromen-periode"][data-arg="d7"]');
    assert.equal(await page.getAttribute('[data-actie="stromen-periode"][data-arg="d7"]', 'aria-pressed'), 'true');
    assert.equal(uit.scroll[0], uit.scroll[1]);
    assert.deepEqual(await eigen(), []);
    await grootboekKlopt(id);
  } finally { await context.close(); }
});

test('Witwassen: een route op slot heeft het slot onder de tekst en geen meter', async () => {
  const { staat } = await speler({ xp: 0, zwart: 100000 });
  const { context, page, eigen } = await open(staat, { breed: 390, pad: '/game/geld/witwassen' });
  try {
    await page.waitForSelector('.ww-route.is-dicht');
    const uit = await page.evaluate(() => [...document.querySelectorAll('.ww-route.is-dicht')].filter(r => r.querySelector('.chip--slot')).map(r => ({
      slotInTekst: !!r.querySelector('.rij__tekst .ww-route__slot .chip--slot'),
      meter: !!r.querySelector('.meter'),
      tekstBreed: r.querySelector('.rij__tekst').getBoundingClientRect().width
    })));
    assert.ok(uit.length >= 3, 'routes op slot');
    for (const r of uit) {
      assert.ok(r.slotInTekst, 'slot onder de tekst');
      assert.equal(r.meter, false, 'geen dagmeter op een route die op slot zit');
      assert.ok(r.tekstBreed > 250, 'de tekst heeft de volle breedte: ' + r.tekstBreed);
    }
    assert.match(await tekst(page, '[data-vak="ww-lopend"]'), /^Lopend Er loopt niets\. Kies een route\./);
    assert.deepEqual(await eigen(), []);
  } finally { await context.close(); }
});

test('na alles: elk saldo is de som van zijn grootboekregels', async () => {
  for (const id of accounts) await grootboekKlopt(id);
});
