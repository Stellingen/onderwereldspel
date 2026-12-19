'use strict';
// M2-14 en M2-15 in de browser: Geld › Bank en Geld › Beurs (ontwerp 03 §4.4, 01 §8 en §9).
// Eigen database en eigen server op een vrije poort boven 3200 (BOUWERS.md, aanvulling 11 dec).
//  1. het bedragblad leest bedragen zoals mensen ze typen (Node, zonder browser);
//  2. Bank toont alles wat de server aanbiedt, zonder zijwaarts scrollen op 390 en 1440 in Nacht en Dag; saldo en de
//     handelingen staan op 390 × 844 in het eerste scherm en storten is 3 tikken (eenvoudronde, 19 december);
//  3. sparen: snelknoppen, toetsenbord, te veel, voorlopig beeld meteen, daarna de server; opnemen met Alles;
//  4. een fout van de server staat er in gewone woorden en het voorlopige beeld valt terug;
//  5. deposito openen en stoppen, kluis kopen en vullen, lenen bij Ome Sjors met bevestiging en aflossen;
//  6. op slot onder de rang: de reden staat erbij;
//  7. Beurs: lijst, detail met grafiek op de pixelmaat, periode, kopen en verkopen, koers veranderd;
//  8. de grafiek: een nieuwe koers zet alleen het pad opnieuw, pijltjes tonen koers en tijd.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const net = require('node:net');
const { chromium } = require('playwright');
const mysql = require('mysql2/promise');
const { SOCKET, GEBRUIKER, geheimenEnv } = require('../hulp/omgeving');
const { startServer } = require('../hulp/server');
const { migreer } = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const markt = require('../../server/lib/markt');
const opdracht = require('../../server/lib/opdracht');

const DB = `ow_m214_${process.pid}_${crypto.randomBytes(2).toString('hex')}`;
let browser, db, srv, URL;

const vrij = poort => new Promise(r => { const s = net.connect({ port: poort, host: '127.0.0.1' }); s.once('connect', () => { s.destroy(); r(false); }); s.once('error', () => r(true)); });
// fouten van deze pakketten (andere pakketten die nog in aanbouw zijn, tellen hier niet)
const VAN_ONS = /geld|gb-|gbe-|bank|beurs|bedragblad|grafiek/i;

async function speler({ xp = 48000, bank = 0, zwart = 0 } = {}) {
  assert.ok(!srv.gestopt(), 'server draait nog: ' + srv.uitvoer().slice(-800));
  const ctx = await browser.newContext();
  const naam = `Geld_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', { headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1990 } });
  assert.equal(r.status(), 201, 'registreren');
  const staat = await ctx.storageState();
  await ctx.close();
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/geld', nu: Date.now() }, async o => {
    if (xp) await o.boek('xp', xp, 'start');
    if (bank) await o.boek('bank', bank, 'start');
    if (zwart) await o.boek('zwart', zwart, 'start');
  });
  return { id, staat };
}

async function open(staat, { breed = 390, thema = 'nacht', pad = '/game/geld/bank' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 }, colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('pageerror', e => { if (VAN_ONS.test(e.stack || e.message)) fouten.push(e.message); });
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.teksten && OW.teksten.bank && OW.teksten.beurs);
  const eigen = async () => fouten.concat(await page.evaluate(re => (OW.fouten || []).filter(f => new RegExp(re, 'i').test(f.waar)).map(f => f.waar + ': ' + f.tekst.slice(0, 200)), VAN_ONS.source));
  return { context, page, eigen };
}
const tekst = (page, sel) => page.$eval(sel, el => el.textContent.replace(/\s+/g, ' ').trim());
const OW_euro = c => require('../../public/klik/src/kern/geld.js').tekst(c).replace(/\s/g, ' ');

test.before(async () => {
  const c = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER });
  await c.query(`CREATE DATABASE \`${DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await c.end();
  const pool = mysql.createPool({ socketPath: SOCKET, user: GEBRUIKER, database: DB, connectionLimit: 1, timezone: 'Z' });
  try { await migreer(pool); } finally { await pool.end(); }
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: DB, naam: DB }, null, { connectionLimit: 3 });
  // een dag koersen, zodat er grafieken en vonklijntjes zijn
  const nu = Date.now();
  await markt.tik(db, nu - 864e5);
  await markt.tik(db, nu);
  let poort = 3281 + (process.pid % 15);
  while (!(await vrij(poort))) poort++;
  srv = await startServer({ poort, env: Object.assign({ NODE_ENV: 'test', OW_TEST: '1', OW_DEV: '0', OW_BETAAL: 'nep',
    OW_DB_SOCKET: SOCKET, OW_DB_GEBRUIKER: GEBRUIKER, OW_DB_NAAM: DB }, geheimenEnv()), wachtMs: 30000 });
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

test('het bedragblad leest bedragen zoals mensen ze typen', () => {
  global.OW = { h: () => '', geld: {} };
  require('../../public/klik/src/ui/bedragblad.js');
  const lees = global.OW.bedragblad.lees;
  const c = x => lees(x);
  assert.equal(c('250'), 25000);
  assert.equal(c('€ 1.250'), 125000);
  assert.equal(c('1.250.000'), 125000000);
  assert.equal(c('2,5k'), 250000);
  assert.equal(c('2.5m'), 250000000);
  assert.equal(c('1,2 mln'), 120000000);
  assert.equal(c('3mld'), 300000000000);
  assert.equal(c('12,50'), 1250);
  assert.ok(Number.isNaN(c('abc')));
  assert.ok(Number.isNaN(c('1.2.3')));
  assert.ok(Number.isNaN(c('1,2,3')));
  delete global.OW;
});

test('Bank: alles wat de server aanbiedt staat erop; 390 en 1440 in Nacht en Dag', async () => {
  const { staat } = await speler({ bank: 5000000, zwart: 300000 });
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, eigen } = await open(staat, { breed, thema });
    try {
      await page.waitForSelector('.bank-top__som .getal');
      await page.waitForSelector('.leen-lijst');
      const uit = await page.evaluate(() => ({
        h1: [...document.querySelectorAll('#pagina h1')].map(x => x.textContent),
        plekkop: !!document.querySelector('#pagina .plekkop h1'),
        kaarten: [...document.querySelectorAll('.bank .rek__titel')].map(x => x.textContent),
        som: document.querySelector('.bank-top__som').textContent.trim(),
        knoppen: [...document.querySelectorAll('.bank-knoppen .bank-knop')].map(x => x.textContent.trim()),
        lenen: [...document.querySelectorAll('.leen .rij__titel')].map(x => x.textContent),
        hoofd: document.querySelectorAll('.bank .bank-knop--hoofd').length,
        plaat: !!document.querySelector('.bank canvas'),
        // het eerste scherm: tot de bovenkant van de tabbalk (telefoon) of het venster
        onder: Math.max(...[...document.querySelectorAll('.bank-top__som, .bank-knop')].map(x => x.getBoundingClientRect().bottom)),
        rand: (() => { const t = document.querySelector('.tabbalk'); const r = t && t.getBoundingClientRect(); return r && r.height && getComputedStyle(t).display !== 'none' ? r.top : innerHeight; })(),
        scroll: [document.documentElement.scrollWidth, innerWidth]
      }));
      assert.deepEqual(uit.h1, ['Bank']);
      assert.ok(uit.plekkop, 'de grote kop van de plek');
      assert.deepEqual(uit.kaarten, ['Spaarrekening', 'Deposito’s', 'Kluis thuis', 'Lenen']);
      assert.equal(uit.som, '€\u00a050.000');
      assert.deepEqual(uit.knoppen, ['Sparen', 'Terug naar betaal', 'Vastzetten', 'Beleggen']);   // speeltest eenvoud punt 17: naar wat ze doen
      assert.deepEqual(uit.lenen, ['Ome Sjors, De Haak', 'De bank']);
      assert.equal(uit.hoofd, 1, 'één hoofdknop');
      assert.equal(uit.plaat, false, 'geen plaat van een bankgebouw');
      assert.ok(uit.onder <= uit.rand, `saldo en knoppen in het eerste scherm op ${breed}: ${uit.onder} ≤ ${uit.rand}`);
      assert.equal(uit.scroll[0], uit.scroll[1], `geen zijwaarts scrollen op ${breed} ${thema}`);
      assert.deepEqual(await eigen(), []);
    } finally { await context.close(); }
  }
});

test('sparen is drie tikken op de telefoon: Sparen, Alles, bevestigen', async () => {
  const { id, staat } = await speler({ bank: 1000000 });
  const { context, page, eigen } = await open(staat, { breed: 390 });
  try {
    await page.waitForSelector('.bank-knop--hoofd[data-actie="bank-stort"]:not([aria-disabled]):not(.is-uit)');
    // Opnemen zonder spaargeld kan niet, en zegt waarom
    await page.click('.bank-knop.is-uit[data-actie="bank-haal"]');
    await page.waitForFunction(() => /niets op je spaarrekening/.test(document.getElementById('meldingen').textContent));
    assert.equal(await page.$('dialog[open]'), null);
    // tik 1, 2 en 3
    await page.click('.bank-knop--hoofd[data-actie="bank-stort"]');
    await page.waitForSelector('dialog.blad--bedrag[open] [data-snel="1"]');
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.tagName), 'INPUT', 'het bedragveld is meteen klaar');
    await page.click('dialog.blad--bedrag[open] [data-snel="1"]');
    await page.click('.bedragblad__knop');
    await page.waitForFunction(() => T.tegoed.bank === 0);
    assert.equal(Number((await db.q('SELECT spaar FROM bank_rekening WHERE account_id = ?', [id]))[0].spaar), 1000000);
    assert.deepEqual(await eigen(), []);
  } finally { await context.close(); }
});

test('sparen: snelknoppen, toetsenbord, te veel, meteen zichtbaar en daarna de server; opnemen met Alles', async () => {
  const { id, staat } = await speler({ bank: 1000000 });
  const { context, page, eigen } = await open(staat, { breed: 1440 });
  try {
    await page.waitForSelector('[data-actie="bank-stort"].bank-knop--hoofd');
    await page.click('[data-actie="bank-stort"].bank-knop--hoofd');
    await page.waitForSelector('dialog.blad--bedrag input');
    // de snelknoppen tonen het echte maximum
    assert.deepEqual(await page.$$eval('[data-snel] small', a => a.map(x => x.textContent)), ['€\u00a02.500', '€\u00a05.000', '€\u00a07.500', '€\u00a010.000']);
    await page.fill('dialog input', '20k');
    assert.match(await tekst(page, '.bedragblad__fout'), /^Dat is te veel\. Hooguit € 10\.000\.$/);
    assert.equal(await page.getAttribute('.bedragblad__knop', 'aria-disabled'), 'true');
    await page.fill('dialog input', '2,5k');
    assert.equal(await tekst(page, '.bedragblad__knop'), 'Spaar € 2.500');
    assert.equal(await tekst(page, '.bedragblad__is'), 'Dat is € 2.500');
    await page.keyboard.press('ArrowUp');
    assert.equal(await page.inputValue('dialog input'), '3.000');
    await page.click('[data-snel="0.5"]');
    assert.equal(await page.inputValue('dialog input'), '5.000');
    // Enter: blad dicht, spaarkaart meteen op € 5.000 (voorlopig), dan het antwoord van de server
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !document.querySelector('dialog.blad--bedrag'));
    await page.waitForFunction(() => /€\s5\.000/.test(document.querySelector('[data-vak="gb-spaar"] .stat__getal--groot').textContent), null, { timeout: 2000 });
    await page.waitForFunction(() => !document.querySelector('[data-vak="gb-spaar"] .bezig-chip'));
    const r = await db.q('SELECT spaar FROM bank_rekening WHERE account_id = ?', [id]);
    assert.equal(Number(r[0].spaar), 500000);
    assert.equal(await page.evaluate(() => T.tegoed.bank), 500000);
    // opnemen: Alles
    await page.click('[data-actie="bank-haal"]');
    await page.waitForSelector('dialog.blad--bedrag input');
    await page.click('[data-snel="1"]');
    assert.equal(await tekst(page, '.bedragblad__knop'), 'Zet € 5.000 terug');
    await page.click('.bedragblad__knop');
    await page.waitForFunction(() => T.tegoed.bank === 1000000);
    assert.deepEqual(await eigen(), []);
  } finally { await context.close(); }
});

test('een fout van de server staat er in gewone woorden en het voorlopige beeld valt terug', async () => {
  const { staat } = await speler({ bank: 1000000 });
  const { context, page, eigen } = await open(staat);
  try {
    await page.route('**/api/bank/stort', r => r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ fout: 'Meer past er niet op deze rekening.', code: 'plafond' }) }));
    await page.waitForSelector('[data-actie="bank-stort"]:not([aria-disabled])');
    await page.click('[data-actie="bank-stort"]');
    await page.fill('dialog input', '1000');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => [...document.querySelectorAll('.melding')].some(m => m.textContent.includes('Meer past er niet op deze rekening.')));
    await page.waitForFunction(() => /€\s0$/.test(document.querySelector('[data-vak="gb-spaar"] .stat__getal--groot').textContent.trim()));
    assert.deepEqual(await eigen(), []);
  } finally { await context.close(); }
});

test('deposito openen en stoppen, kluis kopen en vullen, Ome Sjors met bevestiging en aflossen', async () => {
  const { id, staat } = await speler({ bank: 2000000, zwart: 500000 });
  const { context, page, eigen } = await open(staat, { breed: 1440, thema: 'dag' });
  try {
    // hertest punt 3: de knop Vastzetten kiest geen looptijd voor je
    await page.waitForSelector('[data-actie="bank-dep"]');
    await page.click('[data-actie="bank-dep"]');
    await page.waitForSelector('dialog .looptijden--blad');
    assert.equal(await page.$$eval('dialog [data-dagen][aria-checked="true"]', x => x.length), 0);
    await page.fill('dialog input', '1000');
    assert.match(await tekst(page, '.bedragblad__fout'), /Kies eerst hoe lang/);
    assert.equal(await page.getAttribute('.bedragblad__knop', 'aria-disabled'), 'true');
    // deposito van 7 dagen: 1 dag aantikken, dan twee keer pijl naar rechts
    await page.click('dialog [data-dagen="1"]');
    await page.waitForSelector('dialog [data-dagen="1"][aria-checked="true"]');
    await page.focus('dialog [data-dagen="1"]');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.getAttribute('dialog [data-dagen="7"]', 'aria-checked'), 'true');
    assert.equal(await page.$$eval('dialog [data-dagen][aria-checked="true"]', x => x.length), 1);
    await page.fill('dialog input', '500');
    assert.match(await tekst(page, '.bedragblad__fout'), /Minimaal € 1\.000/);
    await page.fill('dialog input', '1000');
    assert.match(await tekst(page, '.bedragblad__uitkomst'), /^Je krijgt € 16 rente, op je bank op \d+ \w+ om \d\d:\d\d\.$/);
    await page.click('.bedragblad__knop');
    await page.waitForSelector('.dep:not(.is-voorlopig) [data-actie="bank-dep-stop"]');
    assert.match(await tekst(page, '.dep__kop'), /^€ 1\.000 ?7 dagen ?\+€ 16$/);
    // stoppen kost 1%
    await page.click('[data-actie="bank-dep-stop"]');
    await page.waitForSelector('dialog.blad--midden');
    assert.match(await tekst(page, 'dialog.blad--midden .blad__uitleg'), /^Je krijgt € 990 terug\. Je mist de rente en betaalt € 10 boete\.$/);
    await page.click('dialog.blad--midden [data-knop="0"]');
    await page.waitForFunction(() => !document.querySelector('.dep') && !document.querySelector('[data-vak="gb-dep"] .bezig-chip'));
    assert.equal(Number((await db.q("SELECT COUNT(*) AS n FROM deposito WHERE account_id = ? AND status = 'opgezegd'", [id]))[0].n), 1);

    // kluis kopen (klein bedrag op deze rang: zonder vraag) en vullen
    await page.click('[data-actie="bank-kluis-koop"]');
    await page.waitForSelector('[data-actie="bank-kluis-in"]');
    await page.click('[data-actie="bank-kluis-in"]');
    await page.click('[data-snel="1"]');
    // al je contante geld (5.000 plus het startgeld)
    const zwart0 = await page.evaluate(() => T.tegoed.zwart);
    assert.equal(await tekst(page, '.bedragblad__knop'), 'Leg ' + OW_euro(zwart0) + ' weg');
    await page.click('.bedragblad__knop');
    await page.waitForFunction(z => T.tegoed.kluis === z && T.tegoed.zwart === 0, zwart0);

    // Ome Sjors: altijd een tweede stap met wat er gebeurt als je niet betaalt
    await page.click('[data-actie="bank-leen"][data-arg="woeker"]');
    await page.fill('dialog input', '1000');
    await page.click('.bedragblad__knop');
    await page.waitForSelector('.bedragblad__vraag:not([hidden])');
    assert.equal(await tekst(page, '.bedragblad__vraag h3'), 'Lenen bij Ome Sjors?');
    assert.match(await tekst(page, '.bedragblad__vraag p'), /knokploeg/);
    assert.ok(await page.$eval('.bedragblad__knop', b => b.classList.contains('knop--gevaar')));
    await page.click('.bedragblad__knop');
    await page.waitForSelector('[data-actie="bank-aflos"][data-arg="woeker"]');
    assert.equal(await page.evaluate(() => T.tegoed.zwart), 100000);
    // aflossen: het blad begint met wat je kunt betalen
    await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/geld', nu: Date.now() }, o => o.boek('zwart', 10000, 'start'));
    await page.evaluate(() => OW.bank.haal());
    await page.click('[data-actie="bank-aflos"]');
    await page.waitForSelector('dialog.blad--bedrag input');
    assert.equal(await page.inputValue('dialog input'), '1.020');
    assert.equal(await tekst(page, '.bedragblad__uitkomst'), 'Daarna ben je van deze lening af.');
    await page.click('.bedragblad__knop');
    await page.waitForFunction(() => !document.querySelector('[data-actie="bank-aflos"]') && !document.querySelector('[data-vak="gb-leen"] .bezig-chip'));
    assert.equal(Number((await db.q("SELECT COUNT(*) AS n FROM lening WHERE account_id = ? AND status = 'afgelost'", [id]))[0].n), 1);
    // de bank leent alleen op onderpand
    assert.equal(await page.getAttribute('[data-actie="bank-leen"][data-arg="bank"]', 'aria-disabled'), 'true');
    assert.deepEqual(await eigen(), []);
  } finally { await context.close(); }
});

test('op slot onder de rang: de reden staat erbij, op Bank en op Beurs', async () => {
  const { staat } = await speler({ xp: 0, bank: 50000 });
  const { context, page, eigen } = await open(staat);
  try {
    await page.waitForSelector('[data-vak="gb-spaar"] .slotregel');
    assert.match(await tekst(page, '[data-vak="gb-spaar"] .slotregel'), /^Vanaf Loopjongen Je hebt nog [\d.]+ XP nodig\.$/);
    assert.match(await tekst(page, '[data-vak="gb-leen"] .leen--woeker .slotregel'), /Vanaf Dief/);
    assert.equal(await page.getAttribute('[data-actie="bank-stort"].bank-knop--hoofd', 'aria-disabled'), 'true');
    assert.equal(await page.$('.bank-knop[data-actie="bank-dep"]'), null, 'Vastzetten pas vanaf zijn rang');
    assert.equal(await page.$('.bank-knop[href="/game/geld/beurs"]'), null, 'Beleggen pas vanaf zijn rang');
    await page.evaluate(() => OW.ga('/game/geld/beurs'));
    await page.waitForSelector('.fonds-rij');
    await page.click('.fonds-rij[data-arg="OBL"]');
    await page.waitForSelector('dialog .beurs-detail [data-actie="beurs-koop"]');
    assert.equal(await page.getAttribute('dialog [data-actie="beurs-koop"]', 'aria-disabled'), 'true');
    assert.match(await tekst(page, 'dialog .slotregel'), /Obligatie kun je kopen vanaf Inbreker\. Je hebt nog [\d.]+ XP nodig\./);
    assert.deepEqual(await eigen(), []);
  } finally { await context.close(); }
});

test('Beurs: lijst, detail met grafiek op de pixelmaat, kopen en verkopen, en een veranderde koers; 390 en 1440', async () => {
  const { id, staat } = await speler({ bank: 10000000 });
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, eigen } = await open(staat, { breed, thema, pad: '/game/geld/beurs' });
    try {
      await page.waitForSelector('.fonds-rij .vonk path');
      const uit = await page.evaluate(() => ({
        h1: [...document.querySelectorAll('#pagina h1')].map(x => x.textContent),
        filter: [...document.querySelectorAll('.beurs-filter button')].map(b => b.firstChild.textContent),
        rijen: document.querySelectorAll('[data-vak="gbe-lijst"] .fonds-rij').length,
        koers: document.querySelector('.fonds-rij[data-arg="OBL"] .fonds-rij__koers b').textContent,
        scroll: [document.documentElement.scrollWidth, innerWidth]
      }));
      assert.deepEqual(uit.h1, ['Beurs']);
      assert.deepEqual(uit.filter, ['Alles', 'Mijn', 'Aandelen', 'Crypto']);
      assert.equal(uit.rijen, 10);
      assert.match(uit.koers, /^€\u00a0\d+,\d\d$/);
      assert.equal(uit.scroll[0], uit.scroll[1], `geen zijwaarts scrollen op ${breed} ${thema}`);
      assert.deepEqual(await eigen(), []);
    } finally { await context.close(); }
  }

  const { context, page, eigen } = await open(staat, { breed: 1440, pad: '/game/geld/beurs' });
  try {
    // computer: detail als kolom, standaard de staatsobligatie
    await page.waitForSelector('.beurs-kolom .grafiek__lijn[d^="M"]');
    const g = await page.evaluate(() => {
      const svg = document.querySelector('.beurs-kolom .grafiek__svg');
      return { breed: svg.getAttribute('width'), vb: svg.getAttribute('viewBox'), echt: Math.round(svg.getBoundingClientRect().width), par: svg.getAttribute('preserveAspectRatio'),
        punten: document.querySelector('.beurs-kolom .grafiek__lijn').getAttribute('d').split('L').length, zin: document.querySelector('.beurs-kolom .grafiek__zin').textContent };
    });
    assert.equal(+g.breed, g.echt, 'svg op de echte pixelmaat');
    assert.equal(g.vb, `0 0 ${g.breed} 210`);
    assert.equal(g.par, null);
    assert.ok(g.punten <= g.echt / 2 + 1, 'uitgedund tot 1 punt per 2 px');
    assert.match(g.zin.replace(/\s/g, " "), /^Koers van Staatsobligatie NL in 1 dag: van € [\d.,]+ naar € [\d.,]+\. Hoogste € [\d.,]+, laagste € [\d.,]+\.$/);
    // 1 uur kiezen; 30 dagen zit op slot voor gratis spelers
    await page.click('.beurs-kolom [data-periode="0"]');
    await page.waitForSelector('.beurs-kolom [data-periode="0"][aria-pressed="true"]');
    await page.click('.beurs-kolom [data-periode="3"]', { force: true });
    assert.equal(await tekst(page, '.beurs-kolom [data-d="slot"]'), 'Verder terugkijken kan met High roller.');

    // kopen voor € 1.000 tegen een koers die net veranderd is: de pagina vraagt het opnieuw
    let eerste = true;
    await page.route('**/api/markt/handel', async r => {
      if (eerste) { eerste = false; return r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ fout: 'De koers is veranderd. Nog een keer?', code: 'koers_veranderd', prijs: JSON.parse(r.request().postData()).prijs_gezien }) }); }
      return r.continue();
    });
    await page.click('.beurs-kolom [data-actie="beurs-koop"]');
    await page.fill('dialog input', '1000');
    assert.match(await tekst(page, '.bedragblad__uitkomst'), /^Je krijgt ongeveer [\d,]+ stuks?\. Kosten € 4\.$/);   // € 4,xx: naar beneden (besluit naronde, 13 dec)
    await page.click('.bedragblad__knop');
    await page.waitForSelector('dialog.blad--midden');
    assert.match(await tekst(page, 'dialog.blad--midden .blad__uitleg'), /^De koers is nu € [\d.,]+\. Toch kopen\?$/);
    await page.click('dialog.blad--midden [data-knop="0"]');
    await page.waitForFunction(() => document.querySelector('.beurs-kolom .beurs-positie .stat__getal') && !document.querySelector('.beurs-kolom .bezig-chip'));
    await page.waitForFunction(() => /Staatsobligatie NL gekocht voor €\s1\.000/.test(document.getElementById('meldingen').textContent));
    assert.equal(Number((await db.q("SELECT COUNT(*) AS n FROM markt_positie WHERE account_id = ? AND fonds_id = 'OBL'", [id]))[0].n), 1);
    assert.equal(await page.evaluate(() => T.tegoed.bank), 10000000 - 100000);
    // Mijn telt 1; alles verkopen
    await page.waitForFunction(() => document.querySelector('[data-arg="mijn"] small').textContent === '1');
    await page.click('.beurs-kolom [data-actie="beurs-verkoop"]');
    await page.click('[data-snel="1"]');
    assert.match(await tekst(page, '.bedragblad__knop'), /^Verkoop voor € 9[89]\d$/);
    await page.click('.bedragblad__knop');
    await page.waitForFunction(() => /Je hebt hier nog niets van/.test(document.querySelector('.beurs-kolom .beurs-positie').textContent));
    // het beeld is voorlopig (meteen na de tik); de server rondt de verkoop daarna af: wachten tot de bezig-chip weg is
    await page.waitForFunction(() => !document.querySelector('.beurs-kolom .bezig-chip'));
    let over = 1;
    for (let i = 0; i < 50 && over; i++) {
      over = Number((await db.q("SELECT COUNT(*) AS n FROM markt_positie WHERE account_id = ?", [id]))[0].n);
      if (over) await new Promise(r => setTimeout(r, 100));
    }
    assert.equal(over, 0);
    assert.deepEqual(await eigen(), []);
  } finally { await context.close(); }
});

test('de grafiek: een nieuwe koers zet alleen het pad opnieuw, het eindpunt schuift; pijltjes tonen koers en tijd', async () => {
  const { staat } = await speler({ bank: 1000 });
  const { context, page, eigen } = await open(staat, { breed: 1440, pad: '/game/geld/beurs' });
  try {
    await page.waitForSelector('.beurs-kolom .grafiek__lijn[d^="M"]');
    const uit = await page.evaluate(async () => {
      const doos = document.createElement('div');
      doos.style.inlineSize = '400px';
      document.getElementById('pagina').append(doos);
      const t0 = OW.nu() - 3600e3;
      const p = Array.from({ length: 61 }, (_, i) => [t0 + i * 60e3, 100 + Math.sin(i / 5)]);
      const g = OW.grafiek(doos, { hoogte: 200, koers: OW.beurs.koers });
      g.zet(p, { naam: 'Test', periode: '1 uur' });
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const lijn = doos.querySelector('.grafiek__lijn'), eind = doos.querySelector('.grafiek__eind'), svg = doos.querySelector('svg');
      const voor = { d: lijn.getAttribute('d'), t: eind.style.transform, lijn, svg };
      g.voeg([t0 + 61 * 60e3, 101.5], 3600e3);
      const na = { d: lijn.getAttribute('d'), t: eind.style.transform };
      const doek = doos.querySelector('.grafiek__doek');
      doek.focus();
      doek.dispatchEvent(new KeyboardEvent('keydown', { code: 'Home', bubbles: true }));
      const tip = doos.querySelector('.grafiek__tip');
      const r = { zelfde: doos.querySelector('.grafiek__lijn') === voor.lijn && doos.querySelector('svg') === voor.svg, dAnders: voor.d !== na.d, schuift: voor.t !== na.t,
        tip: tip.hidden ? null : tip.textContent, lees: doos.querySelector('.grafiek__lees').textContent, groen: doos.querySelector('.grafiek').classList.contains('grafiek--op') };
      g.weg();
      return r;
    });
    assert.ok(uit.zelfde, 'geen nieuwe tekening, alleen het pad');
    assert.ok(uit.dAnders && uit.schuift);
    assert.ok(uit.groen, 'groen als de periode hoger eindigt');
    assert.match(uit.tip, /^€\s100,\d\d\d\d:\d\d$/);
    assert.match(uit.lees, /^€\s100,\d\d, \d\d:\d\d$/);
    assert.deepEqual(await eigen(), []);
  } finally { await context.close(); }
});

test('hertest punt 8: HUD, Start en Bank tellen je geld met dezelfde functie', async () => {
  const { staat } = await speler({ bank: 100000, zwart: 150000 });   // xp 48000: sparen kan, en Start toont het vermogen
  const { context, page, eigen } = await open(staat, { breed: 1440 });
  try {
    await page.waitForSelector('.bank-top__som .getal');
    await page.evaluate(() => OW.api.post('/api/bank/stort', { bedrag: 28200 }));
    await page.reload({ waitUntil: 'networkidle' });
    // betaal € 718 en spaar € 282: bovenaan de bank € 1.000, en de HUD ("op de bank") ook
    await page.waitForFunction(() => /718/.test(document.querySelector('.bank-top__delen').textContent));
    const tl = await page.evaluate(() => OW.geld.telling(T));
    assert.equal(tl.wit, 100000);
    assert.match(await tekst(page, '.bank-top__som'), /^€ 1\.000$/);
    await page.waitForFunction(() => /€\s1\.000/.test(document.querySelector('.hud__bank [data-s="bank"]').textContent));
    // Start: alles bij elkaar = contant + kluis + wit, uit dezelfde telling
    const totaal = OW_euro(tl.totaal);
    await page.evaluate(() => OW.ga('/game'));
    await page.waitForFunction(t => { const e = document.querySelector('[data-vak="start-vermogen"]'); return e && e.textContent.replace(/\s/g, ' ').includes(t); }, totaal);
    // ook na herladen (de opstart van de server zet T.wit)
    await page.goto(page.url().replace(/\/game.*$/, '/game/geld/bezit'), { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true);
    assert.equal((await page.evaluate(() => OW.geld.telling(T))).totaal, tl.totaal);
    await page.evaluate(() => OW.ga('/game'));
    await page.waitForFunction(t => { const e = document.querySelector('[data-vak="start-vermogen"]'); return e && e.textContent.replace(/\s/g, ' ').includes(t); }, totaal);
    assert.deepEqual(await eigen(), []);
  } finally { await context.close(); }
});

test('de telling zelf: contant, kluis, betaal, spaar, vast en belegd', () => {
  const g = require('../../public/klik/src/kern/geld.js');
  assert.deepEqual(g.telling({ tegoed: { zwart: 150000, kluis: 5000, bank: 71800 }, wit: { spaar: 28200, deposito: 100000, beleggen: 1234 } }),
    { contant: 150000, kluis: 5000, betaal: 71800, spaar: 28200, deposito: 100000, belegd: 1234, zwart: 155000, wit: 201234, totaal: 356234 });
  assert.equal(g.telling({ tegoed: { zwart: 100, bank: 200 }, wit: null }).totaal, 300, 'zonder T.wit (een oude server) telt wat er is');
  assert.equal(g.telling(null).totaal, 0);
});

test('hertest punt 11: een dubbele tik op de knop onderin een blad opent niet de tab eronder', async () => {
  const { staat } = await speler({ bank: 700000 });
  const { context, page, eigen } = await open(staat);
  try {
    await page.waitForSelector('[data-actie="bank-dep"]');
    await page.click('[data-actie="bank-dep"]');
    await page.waitForSelector('dialog .bedragblad input');
    await page.click('dialog [data-dagen="3"]');
    await page.fill('dialog .bedragblad input', '5000');
    const b = await page.locator('.bedragblad__knop').boundingBox();
    const tab = await page.evaluate(() => { const r = document.querySelector('.tabbalk').getBoundingClientRect(); return [r.top, r.bottom]; });
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    assert.ok(y >= tab[0] - 60, 'de knop ligt vlak boven of op de tabbalk');
    await page.mouse.click(x, y);
    await page.waitForTimeout(250);
    await page.mouse.click(x, y);
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => location.pathname), '/game/geld/bank');
    assert.deepEqual(await eigen(), []);
  } finally { await context.close(); }
});
