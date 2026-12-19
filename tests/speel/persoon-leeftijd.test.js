'use strict';
// Eén man die ouder wordt met zijn rang (besluit eigenaar 18 december, docs/revamp/bouw/STIJL.md) in de browser.
//  1. een speler op rang 0, 8 en 19 krijgt drie verschillende leeftijdstrappen (0, 2, 4), op Start en in de bovenbalk: de
//     trap gaat mee naar de tekenaar (Persoon.spec) en zit in de sleutel van het beeld en van de voorraad (koude start);
//  2. een promotie naar een nieuwe trap ververst het beeld in de bovenbalk en op Start, en "Nieuwe rang" zegt één rustige regel;
//  3. de maker: één scherm, een tik verandert het beeld direct, de keuze staat na het vanzelf bewaren op de server.
// Zolang de nieuwe tekenaar (PC1) er niet is, toetst dit de parameter die naar de tekenaar gaat, niet het beeld zelf.
// Draait tegen OW_TEST_URL met database OW_TEST_DB_NAAM.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const { maakDb } = require('../../server/db/pool');
const opdracht = require('../../server/lib/opdracht');
const RANGEN = require('../../gedeeld/regels/rangen');
const Persoon = require('../../gedeeld/persoon/persoon');
const TEKST = require('../../public/klik/src/teksten/eerste-dag');

let browser, db;

async function speler(rang) {
  const ctx = await browser.newContext();
  const naam = `Lft_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  const staat = await ctx.storageState();
  await ctx.close();
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  if (rang) await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/leeftijd', nu: Date.now() }, async o => { await o.boek('xp', RANGEN.RANGEN[rang].xp, 'start'); });
  return { id, staat };
}

// xp erbij in de database, van het begin van rang `van` naar het begin van rang `naar`
async function naarRang(id, van, naar) {
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/leeftijd', nu: Date.now() }, async o => { await o.boek('xp', RANGEN.RANGEN[naar].xp - RANGEN.RANGEN[van].xp, 'start'); });
}

async function open(staat, { breed = 390, pad = '/game' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 }, colorScheme: 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.schil && OW.schil.stats.rondes > 0);
  return { context, page, fouten };
}

// een man kiezen via "Wie ben jij?" en naar Start
async function kiesMan(page) {
  await page.waitForSelector('[data-mk2-man][data-sleutel]');
  await page.locator('[data-mk2-groep="snit"][data-w="achterover"]').click();
  await page.locator('[data-actie="wbj-opslaan"]').click();
  await page.waitForURL(URL + '/game');
}

// wat de bovenbalk en Start aan de tekenaar gaven: de trap in de sleutel van het beeld (en van de voorraad)
const trappen = page => page.evaluate(() => {
  const t = el => { const m = el && /\|t(\d)\|/.exec(el.__persoon || ''); return m ? Number(m[1]) : null; };
  return { hud: t(document.querySelector('.hud__pop')), start: t(document.querySelector('.rangblok__buste')),
    spec: OW.Persoon ? OW.Persoon.spec(S.profiel.char).leeftijd : null, nu: OW.leeftijd.trapNu() };
});

test.before(async () => {
  browser = await chromium.launch();
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, naam: DB_NAAM }, null, { connectionLimit: 2 });
});
test.after(async () => { if (browser) await browser.close(); if (db) await db.sluit(); });

test('rang 0, 8 en 19: drie leeftijdstrappen op Start en in de bovenbalk', async () => {
  const gezien = [];
  for (const [rang, trap] of [[0, 0], [8, 2], [19, 4]]) {
    const { staat } = await speler(rang);
    const { context, page, fouten } = await open(staat);
    try {
      await kiesMan(page);
      await page.waitForFunction(() => window.OW && OW.Persoon && document.querySelector('.rangblok__buste'));
      await page.waitForFunction(t => {
        const ok = el => el && new RegExp('\\|t' + t + '\\|').test(el.__persoon || '');
        return ok(document.querySelector('.hud__pop')) && ok(document.querySelector('.rangblok__buste'));
      }, trap, { timeout: 15000 });
      const t = await trappen(page);
      assert.deepEqual(t, { hud: trap, start: trap, spec: trap, nu: trap }, 'rang ' + rang);
      // de server bewaart de trap van zijn rang ook in het personage (voor anderen: ranglijst, profiel)
      assert.equal(await page.evaluate(() => S.profiel.char.lijf.leeftijd), trap);
      gezien.push(await page.evaluate(() => OW.Persoon.spec(S.profiel.char).sleutel));
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
  assert.equal(new Set(gezien.map(s => s.slice(-3))).size, 3, 'drie verschillende trappen in de sleutel: ' + gezien.join(', '));
});

test('promotie naar een nieuwe trap: bovenbalk en Start tekenen hem ouder, "Nieuwe rang" zegt één rustige regel', async () => {
  const { staat, id } = await speler(7);
  const { context, page, fouten } = await open(staat);
  try {
    await kiesMan(page);
    await page.waitForFunction(() => /\|t1\|/.test(document.querySelector('.hud__pop').__persoon || '') && /\|t1\|/.test((document.querySelector('.rangblok__buste') || {}).__persoon || ''), null, { timeout: 15000 });
    // de server geeft het tegoed van na de promotie (zoals na een klus); hij staat ook in de database, want het moment
    // (ui/rang-op.js) wacht 1,1 s en intussen haalt de pagina het tegoed opnieuw op
    await naarRang(id, 7, 8);
    await page.evaluate(xp => OW.tegoed.neem({ tegoed: Object.assign({}, T.tegoed, { xp, rang: 8 }) }), RANGEN.RANGEN[8].xp);
    await page.waitForFunction(() => /\|t2\|/.test(document.querySelector('.hud__pop').__persoon || '') && /\|t2\|/.test(document.querySelector('.rangblok__buste').__persoon || ''), null, { timeout: 15000 });
    await page.waitForSelector('dialog[open] .moment__tekst', { timeout: 10000 });
    const tekst = await page.locator('dialog[open] .moment__tekst').textContent();
    assert.ok(tekst.includes(TEKST.jaren[2]), 'de regel van trap 2: ' + tekst);
    // het beeld in de voorraad (koude start) heeft de trap in zijn sleutel
    assert.match(await page.evaluate(() => document.querySelector('.hud__pop').__persoon), /\|t2\|/);
    // binnen dezelfde trap geen regel
    await page.keyboard.press('Escape');
    await naarRang(id, 8, 9);
    await page.evaluate(xp => OW.tegoed.neem({ tegoed: Object.assign({}, T.tegoed, { xp, rang: 9 }) }), RANGEN.RANGEN[9].xp);
    await page.waitForSelector('dialog[open] .moment__tekst', { timeout: 10000 }).catch(() => null);
    const t9 = await page.evaluate(() => { const el = document.querySelector('dialog[open] .moment__tekst'); return el ? el.textContent : ''; });
    for (const z of TEKST.jaren) assert.ok(!t9.includes(z), 'geen leeftijdsregel binnen dezelfde trap: ' + t9);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// B4 (19 december): in "Nieuwe rang" gaat het oude gezicht rustig over in het nieuwe, daarna de hele man
test('promotie naar een nieuwe trap: in het venster eerst het oude gezicht, dan rustig het nieuwe, dan de hele man', async () => {
  const { staat, id } = await speler(7);
  const { context, page, fouten } = await open(staat);
  try {
    await kiesMan(page);
    await page.waitForFunction(() => /\|t1\|/.test(document.querySelector('.hud__pop').__persoon || ''), null, { timeout: 15000 });
    await naarRang(id, 7, 8);
    await page.evaluate(xp => OW.tegoed.neem({ tegoed: Object.assign({}, T.tegoed, { xp, rang: 8 }) }), RANGEN.RANGEN[8].xp);
    await page.waitForSelector('dialog[open] .moment__persoon[data-trap]', { timeout: 10000 });
    // B4: in het venster een rustige overgang van het oude naar het nieuwe gezicht: eerst trap 1 (dichtbij), daarna trap 2
    const vensterTrap = () => page.evaluate(() => { const c = document.querySelector('dialog[open] .moment__persoon'); return c ? [c.getAttribute('data-trap'), c.getAttribute('data-zoom') || ''] : null; });
    const begin = await vensterTrap();
    assert.equal(begin && begin[0], '1', 'eerst het gezicht van zijn oude trap: ' + JSON.stringify(begin));
    await page.waitForFunction(() => { const c = document.querySelector('dialog[open] .moment__persoon'); return c && c.getAttribute('data-trap') === '2'; }, null, { timeout: 6000 });
    await page.waitForFunction(() => { const c = document.querySelector('dialog[open] .moment__persoon'); return c && c.getAttribute('data-zoom') === ''; }, null, { timeout: 8000 });
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('maker: één scherm; een tik verandert het beeld direct; vanzelf bewaard op de server; geen fout (390 en 1440)', async () => {
  const { staat } = await speler(12);
  const { context, page, fouten } = await open(staat);
  try {
    await kiesMan(page);
    await context.close();
    for (const breed of [390, 1440]) {
      const o = await open(staat, { breed, pad: '/game/jij/maker' });
      try {
        await o.page.waitForSelector('[data-mk2-man][data-sleutel]');
        const uit = await o.page.evaluate(() => ({
          h1: document.querySelector('h1').textContent, trap: document.querySelector('[data-mk2-man]').getAttribute('data-trap'),
          rijen: [...document.querySelectorAll('[data-mk2-rij]')].filter(r => !r.hidden).length, scroll: document.documentElement.scrollWidth - innerWidth
        }));
        assert.deepEqual(uit, { h1: 'Jouw man', trap: '3', rijen: 6, scroll: 0 });
        assert.deepEqual(o.fouten, []);
      } finally { await o.context.close(); }
    }
    const { context: c2, page: p2, fouten: f2 } = await open(staat, { pad: '/game/jij/maker' });
    try {
      await p2.waitForSelector('[data-mk2-man][data-sleutel]');
      const r = await p2.evaluate(() => {
        const c = document.querySelector('[data-mk2-man]'), voor = c.getAttribute('data-sleutel');
        document.querySelector('[data-mk2-groep="baard"][data-w="snor"]').click();
        return { voor, na: c.getAttribute('data-sleutel'), man: JSON.parse(c.getAttribute('data-man')) };
      });
      assert.notEqual(r.na, r.voor, 'het beeld veranderde in dezelfde taak');
      assert.equal(r.man.baard, 'snor');
      assert.equal(r.man.leeftijd, 3, 'rang 12: trap 3');
      await p2.waitForFunction(() => OW.maker.stats.bewaard >= 1, null, { timeout: 10000 });
      const p = await p2.evaluate(() => OW.api.get('/api/profiel'));
      assert.equal(Persoon.keuzes(p.persoon).baard, 'snor');
      assert.equal(Persoon.isMan(p.persoon), true);
      assert.equal(p.persoon.lijf.leeftijd, 3);
      assert.deepEqual(f2, []);
    } finally { await c2.close(); }
    assert.deepEqual(fouten, []);
  } finally { await context.close().catch(() => {}); }
});
