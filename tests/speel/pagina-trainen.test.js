'use strict';
// M1-26 in de browser: Jij en Jij → Trainen en bijkomen (ontwerp 03 §4.7 en §4.8).
//  1. Trainen toont je plekken, de acht vaardigheden met duur en prijs, en een tabel met plekken, wachtrij en duur per
//     lidmaatschap; geen consolefout, geen zijwaarts scrollen op 390 en 1440 px in Nacht en Dag;
//  2. een training starten: de plek telt af, de knoppen zeggen dat je plekken vol zijn en tot wanneer;
//  3. een opkikker boven het dagmaximum zegt waarom het niet kan, een opkikker die past werkt;
//  4. het energieblad toont de opkikkers (de pagina Jij zelf: tests/speel/pagina-jij.test.js, M2-20).
// Teksten: zie tests/speel/pagina-bajes.test.js (zelfde aanvulling als de bundel ze nog niet heeft).
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const { maakDb } = require('../../server/db/pool');
const opdracht = require('../../server/lib/opdracht');
const TIJD = require('../../gedeeld/tijd');
const V = require('../../gedeeld/regels/vaardigheid');

const SRC = path.join(__dirname, '..', '..', 'public', 'klik', 'src', 'teksten');
const TEKSTEN = ['bajes.js', 'trainen.js'].map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n;\n');
let browser, db;

async function speler({ xp = 400, zwart = 500000 } = {}) {
  const ctx = await browser.newContext();
  const naam = `Train_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  const staat = await ctx.storageState();
  await ctx.close();
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/trainen', nu: Date.now() }, async o => {
    if (xp) await o.boek('xp', xp, 'start');
    if (zwart) await o.boek('zwart', zwart, 'start');
  });
  return { id, staat };
}

async function open(staat, { breed = 390, thema = 'nacht', pad = '/game/jij/trainen' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', async route => {
    const u = route.request().url();
    if (!u.startsWith(URL) && !u.startsWith('data:')) return route.abort();
    if (!/\/b\/klik\.[0-9a-f]+\.js/.test(u)) return route.continue();
    const resp = await route.fetch();
    let body = await resp.text();
    if (!body.includes('teksten/trainen.js')) body += '\n;\n' + TEKSTEN;
    const kop = Object.assign({}, resp.headers());
    delete kop['content-encoding']; delete kop['content-length'];
    return route.fulfill({ status: resp.status(), headers: kop, body });
  });
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.teksten && OW.teksten.trainen);
  return { context, page, fouten };
}

test.before(async () => {
  browser = await chromium.launch();
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, naam: DB_NAAM }, null, { connectionLimit: 3 });
});
test.after(async () => {
  if (browser) await browser.close();
  if (db) await db.sluit();
});

test('Trainen: plekken, vaardigheden met duur en prijs, en per lidmaatschap; 390 en 1440 in Nacht en Dag', async () => {
  const { staat } = await speler();
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open(staat, { breed, thema });
    try {
      await page.waitForSelector('.tr-v [data-actie="trainen-start"]');
      const uit = await page.evaluate(() => ({
        h1: document.querySelector('#pagina h1').textContent,
        plekken: document.querySelector('.tr-plekkaart .kaart__sub').textContent,
        namen: [...document.querySelectorAll('.tr-vaardig .tr-v__titel b')].map(b => b.textContent),
        knop: document.querySelector('[data-actie="trainen-start"][data-arg="kracht"]').textContent.replace(/\s+/g, ' ').trim(),
        tabel: [...document.querySelectorAll('.tr-tabel tbody tr')].map(r => [...r.children].map(c => c.textContent.replace(/\s+/g, ' ').trim())),
        kikkers: [...document.querySelectorAll('.tr-kikker .tr-v__titel')].map(b => b.textContent),
        scroll: [document.documentElement.scrollWidth, innerWidth]
      }));
      assert.equal(uit.h1, 'Trainen en bijkomen');
      assert.equal(uit.plekken, '0 van 1 plek bezig · geen wachtrij');
      assert.deepEqual(uit.namen, ['Conditie', 'Kracht', 'Behendigheid', 'Techniek', 'Charisma', 'Rijden', 'Schieten', 'Handel']);
      assert.match(uit.knop, /^Train 10 min ?€\s100$/);
      assert.deepEqual(uit.tabel.map(r => r.slice(0, 1).concat(r.slice(1).map(c => c.replace(/^(Plekken|Wachtrij|Duur per niveau)\s*/, '')))), [
        ['Gratis jij', '1', '0', '10 min tot 1 uur 10 min'],
        ['VIP', '1', '1', '8 min tot 58 min'],                  // de lijn (19 dec): gedeeld door 1,2 en 1,4, één plek
        ['High roller', '1', '2', '7 min tot 50 min']
      ]);
      assert.deepEqual(uit.kikkers, ['Sauna', 'Broodje en een blikje', 'Koffie op de hoek', 'Thuis uitrusten']);
      assert.equal(uit.scroll[0], uit.scroll[1], `geen zijwaarts scrollen op ${breed} ${thema}`);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('een training starten: de plek telt af en de knoppen zeggen tot wanneer je plekken vol zijn', async () => {
  const { id, staat } = await speler();
  const { context, page, fouten } = await open(staat);
  try {
    await page.waitForSelector('[data-actie="trainen-start"][data-arg="kracht"]');
    const zwart0 = await page.evaluate(() => T.tegoed.zwart);
    await page.click('[data-actie="trainen-start"][data-arg="kracht"]');
    await page.waitForSelector('.tr-plek__teller');
    const uit = await page.evaluate(() => ({
      plek: document.querySelector('.tr-plek').textContent.replace(/\s+/g, ' ').trim(),
      vol: document.querySelector('#tr-vol').textContent.trim(),
      uit: [...document.querySelectorAll('[data-actie="trainen-start"]')].every(k => k.getAttribute('aria-disabled') === 'true'),
      zwart: T.tegoed.zwart
    }));
    assert.match(uit.plek, /^Plek 1 Kracht naar niveau 1 (9:5\d|10:00) ?tot \d\d:\d\d( Oefenen Eén keer per niveau, gratis\..*)?$/);
    assert.match(uit.vol, /^Je plekken en je wachtrij zijn vol\. Over (9:5\d|10:00) is er weer ruimte\.$/);
    assert.ok(uit.uit, 'Gratis: 1 plek, geen wachtrij');
    assert.equal(uit.zwart, zwart0 - V.prijs(0));
    const t0 = await page.textContent('.tr-plek__teller');
    await page.waitForFunction(t => document.querySelector('.tr-plek__teller').textContent !== t, t0, { timeout: 3000 });
    // de training staat op de server
    assert.equal((await db.q('SELECT COUNT(*) AS n FROM training WHERE account_id = ?', [id]))[0].n, 1);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('een opkikker boven het dagmaximum zegt waarom het niet kan; een die past werkt', async () => {
  const { id, staat } = await speler();
  // vandaag al 150 energie uit opkikkers (als koffie geteld): sauna (60) past niet meer, broodje (30) nog wel
  await db.q('INSERT INTO opkikker (account_id, dag, soort, aantal, energie) VALUES (?, ?, ?, 1, 150)', [id, TIJD.dag(Date.now()), 'koffie']);
  const { context, page, fouten } = await open(staat);
  try {
    await page.waitForSelector('#tk-sauna');
    const uit = await page.evaluate(() => ({
      sauna: document.querySelector('#tk-sauna').textContent,
      saunaUit: document.querySelector('[data-actie="trainen-kikker"][data-arg="sauna"]').getAttribute('aria-disabled'),
      broodje: document.querySelector('[data-actie="trainen-kikker"][data-arg="broodje"]').getAttribute('aria-disabled'),
      dag: document.querySelector('.tr-dag').textContent.trim()
    }));
    assert.equal(uit.sauna, 'Dit past vandaag niet meer: samen hooguit 180 energie per dag, je hebt er al 150 en dit geeft 60. Na 5:00 kan het weer.');
    assert.equal(uit.saunaUit, 'true');
    assert.equal(uit.broodje, null);
    assert.equal(uit.dag, 'Vandaag 150 van 180 energie');
    // een tik op de uitgeschakelde knop doet niets (kern/actie.js slaat aria-disabled over); de reden staat er al
    await page.$eval('[data-actie="trainen-kikker"][data-arg="sauna"]', b => b.click());
    await page.click('[data-actie="trainen-kikker"][data-arg="broodje"]');
    await page.waitForFunction(() => /Broodje en een blikje: 30 energie erbij/.test(document.querySelector('#meldingen').textContent));
    await page.waitForFunction(() => document.querySelector('.tr-dag').textContent.trim() === 'Vandaag 180 van 180 energie');
    const r = await db.q("SELECT soort FROM grootboek WHERE account_id = ? AND soort = 'opkikker'", [id]);
    assert.equal(r.length, 1, 'alleen het broodje is betaald');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// De pagina Jij zelf (zes onderdelen, zoeken) is van M2-20 en staat in tests/speel/pagina-jij.test.js; hier alleen het
// energieblad, dat bij Trainen hoort.
test('het energieblad uit de schil toont de opkikkers en gaat naar Trainen', async () => {
  const { staat } = await speler();
  const { context, page, fouten } = await open(staat, { pad: '/game/jij' });
  try {
    await page.click('.hud__energie');
    await page.waitForSelector('.blad--energie .tr-kikker');
    assert.equal(await page.$$eval('.blad--energie .tr-kikker', l => l.length), 4);
    await page.click('.blad--energie .blad__voet .knop--hoofd');
    await page.waitForURL(URL + '/game/jij/trainen');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('rang 0: alleen Bijkomen en de uitleg, geen lege plekken of tabel; Thuis uitrusten zegt geen "0 energie"', async () => {
  const { staat } = await speler({ xp: 0, zwart: 0 });
  for (const [breed, thema] of [[390, 'nacht'], [1440, 'dag']]) {
    const { context, page, fouten } = await open(staat, { breed, thema });
    try {
      await page.waitForSelector('.tr-kikker');
      await page.waitForSelector('.trainen .leeg__titel');
      const uit = await page.evaluate(() => ({
        plekken: !!document.querySelector('.tr-plekkaart .tr-plekken'),
        tabel: !!document.querySelector('.tr-tabel'),
        dicht: document.querySelector('.trainen .leeg__titel').textContent,
        thuis: [...document.querySelectorAll('.tr-kikker')].find(k => /Thuis uitrusten/.test(k.textContent)).querySelector('.rij__sub').textContent,
        scroll: [document.documentElement.scrollWidth, innerWidth]
      }));
      assert.equal(uit.plekken, false, 'geen plekken zolang trainen dicht is');
      assert.equal(uit.tabel, false, 'geen tabel per lidmaatschap zolang trainen dicht is');
      assert.equal(uit.dicht, 'Trainen kan vanaf Straatschoffie');
      assert.ok(!/\b0 energie/.test(uit.thuis), uit.thuis);
      assert.match(uit.thuis, /^Vult je tank aan en geeft 20 gezondheid\. Eens per 3 uur, gratis\.$/);
      assert.equal(uit.scroll[0], uit.scroll[1]);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});
