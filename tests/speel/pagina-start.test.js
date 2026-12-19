'use strict';
// Start als statusscherm in de browser (eenvoudronde 19 december, oud-tegen-nieuw.md "Het eerste scherm").
//  1. nieuwe speler: één h1 met de rang, de groet als kleine regel, de buste als bitmap, de balk zonder stappen, wat de
//     volgende rang geeft, Klus nu als kaart met Speel en Snel voor een klus die nu kan; geen sfeerbeeld, geen blok
//     Dagdoelen, geen Je geld, geen kaart Pixelstad; geen chip Doelen voor de eerste vijf klussen; op 390 × 844 in Nacht
//     past alles zonder scrollen, met hooguit 12 getallen in beeld; geen zijwaarts scrollen op 390 en 1440 in Nacht en Dag;
//  2. met het toetsenbord: Tab naar Snel, Enter doet de klus hier op Start (XP erbij, zonder naar Misdaden te gaan);
//  3. geld erbij: het rangblok en de kaart tekenen niet opnieuw;
//  4. energie op: Klus nu zegt wanneer je weer kunt (afteller als tekst), de knop gaat naar Bijkomen en Klaar voor je
//     wijst naar trainen;
//  5. gevorderd (Onderbaas): totaal vermogen groot, chip Doelen naar de doelenpagina, Klaar voor je met hooguit drie
//     regels, pagina op 390 hooguit 1.000 px hoog.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const persoonHulp = require('../hulp/persoon');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const { maakDb } = require('../../server/db/pool');
const opdracht = require('../../server/lib/opdracht');
const RANG = require('../../gedeeld/regels/rangen');

let browser;
let staat;
let naam;

async function nieuweSpeler(voor) {
  const ctx = await browser.newContext();
  const n = `${voor}_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam: n, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  // een nieuw account gaat eerst naar "Wie ben jij?" (M1-24); dit geeft het een personage, zoals dat scherm doet
  await persoonHulp.geefPersoon(ctx.request, URL);
  const s = await ctx.storageState();
  await ctx.close();
  return { naam: n, staat: s };
}

test.before(async () => {
  browser = await chromium.launch();
  ({ naam, staat } = await nieuweSpeler('Start'));
});
test.after(async () => { if (browser) await browser.close(); });

async function open({ breed = 390, thema = 'nacht', pad = '/game', st = staat } = {}) {
  const context = await browser.newContext({ storageState: st, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.router.huidig && OW.router.huidig.id === 'start');
  return { context, page, fouten };
}

// getallen die echt in het venster te zien zijn (bedragen, percentages, tijden, tellers)
const getallenInBeeld = page => page.evaluate(() => {
  const vh = innerHeight, vw = innerWidth, uit = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), rg = document.createRange();
  while (tw.nextNode()) {
    const n = tw.currentNode, t = n.textContent.trim();
    if (!t || !n.parentElement || n.parentElement.closest('.vh')) continue;
    const s = getComputedStyle(n.parentElement);
    if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) continue;
    rg.selectNodeContents(n);
    const r = rg.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) continue;
    for (const m of t.match(/[€+\-−]?\s?\d[\d.,:%]*/g) || []) uit.push(m.trim());
  }
  return uit;
});

test('Start: rangblok, Klus nu met Speel en Snel, niets meer; 390 en 1440 in Nacht en Dag', async () => {
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open({ breed, thema });
    try {
      // de buste is een bitmap: wacht tot hij getekend is; de kaart komt van de klusloop
      await page.waitForFunction(() => { const c = document.querySelector('.rangblok__buste'); return c && c.width > 1; });
      await page.waitForSelector('#pagina .start-nu [data-actie="kk-speel"]');
      const uit = await page.evaluate(() => {
        const p = document.getElementById('pagina');
        const speel = p.querySelector('.start-nu [data-actie="kk-speel"]');
        const klus = OW.regels.misdaden.klus(speel.getAttribute('data-arg'));
        const d = OW.klussen.doel(klus, OW.klussen.info());
        return {
          titel: document.title, h1: [...p.querySelectorAll('h1')].map(x => x.textContent), groet: p.querySelector('#st-groet').textContent,
          knoppen: [...p.querySelectorAll('.start-nu button')].filter(k => k.getClientRects().length).map(k => k.getAttribute('data-actie')),
          kan: d.kan, nog: p.querySelector('.rangblok__nog').textContent, geeft: p.querySelector('.rangblok__geeft').textContent,
          balk: !!p.querySelector('.rangblok__balk i'), stap: /stap/i.test(p.querySelector('.rangblok').textContent),
          weg: ['.straatbeeld', '.doelblok', '.vermogen', '.stad-kaart', '.start-loopt'].filter(s => p.querySelector(s)),
          doelen: p.querySelector('.rangblok__doelen').getClientRects().length, vermogen: p.querySelector('.start-vermogen').getClientRects().length,
          stad: p.querySelector('.start-stad').textContent,
          svg: [...p.querySelectorAll('svg')].filter(s => !s.querySelector('use')).length,
          scroll: [document.documentElement.scrollWidth, innerWidth], hoogte: document.documentElement.scrollHeight,
          fouten: OW.fouten.length
        };
      });
      assert.equal(uit.titel, 'Start · Onderwereld');
      assert.deepEqual(uit.h1, ['Groentje'], 'één h1: de rang');
      assert.match(uit.groet, new RegExp(`^Goede(morgen|middag|navond|nacht), Start[ _][0-9a-f]{8}\\.$`));
      assert.deepEqual(uit.knoppen.filter(k => k === 'kk-speel' || k === 'kk-snel'), ['kk-speel', 'kk-snel'], 'Speel en Snel');
      assert.equal(uit.kan, true, 'de klus op de kaart kan nu echt');
      assert.match(uit.nog, /^Nog \d+ XP tot Straatschoffie$/);
      assert.match(uit.geeft, /^Dan krijg je \d+ nieuwe klussen tot €\s\d+, training/);
      assert.equal(uit.balk, true);
      assert.equal(uit.stap, false, 'geen stappen in het rangblok');
      assert.deepEqual(uit.weg, [], 'sfeerbeeld, dagdoelen, je geld, loopt nog en de kaart Pixelstad zijn weg');
      assert.equal(uit.doelen, 0, 'geen chip Doelen in de eerste vijf klussen');
      assert.equal(uit.vermogen, 0, 'geen vermogen voor een nieuwe speler');
      assert.equal(uit.svg, 0, 'geen levende SVG op Start, alleen iconen');
      assert.ok(uit.scroll[0] <= uit.scroll[1], `zijwaarts scrollen op ${breed} ${thema}: ${uit.scroll}`);
      if (breed === 390 && thema === 'nacht') {
        assert.ok(uit.hoogte <= 844, `past in één scherm: ${uit.hoogte}`);
        assert.match(uit.stad, /^De Pixelstad opent op \d+ \w+\.$|^Loop door de Pixelstad$/);
        const g = await getallenInBeeld(page);
        assert.ok(g.length <= 12, `hooguit 12 getallen in beeld: ${g.length} ${JSON.stringify(g)}`);
      }
      assert.equal(uit.fouten, 0);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('met het toetsenbord: Tab naar Snel, Enter doet de klus hier op Start', async () => {
  const { context, page, fouten } = await open({ breed: 390 });
  try {
    await page.waitForSelector('#pagina .start-nu [data-actie="kk-snel"]');
    const xp = await page.evaluate(() => T.tegoed.xp);
    let gevonden = false;
    for (let i = 0; i < 40 && !gevonden; i++) {
      await page.keyboard.press('Tab');
      gevonden = await page.evaluate(() => document.activeElement && document.activeElement.matches('#pagina .start-nu [data-actie="kk-snel"]'));
    }
    assert.ok(gevonden, 'Snel is met Tab te bereiken');
    await page.keyboard.press('Enter');
    await page.waitForFunction(x => T.tegoed.xp > x || document.querySelector('dialog[open]'), xp, { timeout: 10000 });
    assert.ok(/\/game$/.test(page.url()), 'de klus gebeurt op Start: ' + page.url());
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('geld erbij: het rangblok en de kaart tekenen niet opnieuw', async () => {
  const { context, page } = await open({ breed: 1440 });
  try {
    await page.waitForSelector('#pagina .start-nu .kk-plek');
    const voor = await page.evaluate(() => {
      window.__kaart = document.querySelector('.start-nu .kk-plek');
      window.__rang = document.querySelector('[data-vak="start-rang"]').firstElementChild;
      return OW.vak.stats.getekend;
    });
    await page.evaluate(() => OW.tegoed.neem({ tegoed: Object.assign({}, T.tegoed, { zwart: T.tegoed.zwart + 12345 }) }));
    await page.waitForFunction(() => /123/.test(document.querySelector('.hud').textContent));
    const na = await page.evaluate(() => ({
      getekend: OW.vak.stats.getekend,
      kaart: window.__kaart === document.querySelector('.start-nu .kk-plek') && window.__kaart.isConnected,
      rang: window.__rang === document.querySelector('[data-vak="start-rang"]').firstElementChild
    }));
    assert.equal(na.kaart, true, 'de kaart is niet opnieuw gebouwd');
    assert.equal(na.rang, true, 'het rangblok is niet opnieuw gebouwd');
    assert.ok(na.getekend - voor <= 6, `te veel getekend: ${na.getekend - voor}`);
  } finally { await context.close(); }
});

test('energie op: Klus nu zegt wanneer je weer kunt, de knop gaat naar Bijkomen, Klaar voor je wijst naar trainen', async () => {
  const db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, timezone: 'Z' });
  try {
    const [r] = await db.query('UPDATE bron b JOIN accounts a ON a.id = b.account_id SET b.energie_w = 0, b.energie_t = UTC_TIMESTAMP(3), b.pot_w = 0 WHERE a.naam = ?', [naam]);
    assert.equal(r.affectedRows, 1, 'energie gezet');
  } finally { await db.end(); }
  const { context, page, fouten } = await open({ breed: 390 });
  try {
    await page.waitForSelector('#pagina .klusnu--niet');
    const uit = await page.evaluate(() => {
      const p = document.getElementById('pagina');
      return {
        knop: [...p.querySelectorAll('.start-nu .knop--hoofd')].map(x => [x.textContent.trim(), x.getAttribute('href')]),
        kaart: p.querySelector('.start-nu').innerText.replace(/\s+/g, ' ').trim(),
        tot: !!p.querySelector('.start-nu [data-tot]'),
        klaar: [...p.querySelectorAll('.start-klaar a')].map(a => a.getAttribute('href'))
      };
    });
    assert.deepEqual(uit.knop, [['Bijkomen', '/game/jij/trainen']]);
    assert.match(uit.kaart, /Je energie is op Genoeg voor je volgende klus over \d+:\d\d\./);
    assert.equal(uit.tot, true, 'de tijd is een afteller van de klok');
    assert.ok(uit.klaar.length >= 1 && uit.klaar.length <= 3 && uit.klaar.includes('/game/jij/trainen'), `Klaar voor je: ${uit.klaar}`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('gevorderd: vermogen groot, chip Doelen, Klaar voor je hooguit drie regels, pagina hooguit 1.000 px', async () => {
  const sp = await nieuweSpeler('Baas');
  const db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, naam: DB_NAAM }, null, { connectionLimit: 2 });
  try {
    const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [sp.naam]))[0].id);
    await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/start', nu: Date.now() }, async o => {
      await o.boek('xp', RANG.RANGEN[16].xp + 20000, 'start');
      await o.boek('bank', 25e9, 'start');
      await o.boek('zwart', 3e9, 'start');
    });
  } finally { await db.sluit(); }
  const { context, page, fouten } = await open({ breed: 390, st: sp.staat });
  try {
    // na de eerste vijf klussen (zoals een echte gevorderde speler): de chip Doelen
    await page.evaluate(() => { OW.klussen.lokaal.klusNr = 40; OW.na(false); });
    await page.waitForFunction(() => /^Doelen \d\/\d$/.test(document.querySelector('.rangblok__doelen').textContent.trim()), null, { timeout: 10000 });
    await page.waitForFunction(() => document.querySelector('.start-klaar li'), null, { timeout: 10000 });
    const uit = await page.evaluate(() => {
      const p = document.getElementById('pagina');
      return {
        rang: p.querySelector('h1').textContent, doelen: p.querySelector('.rangblok__doelen').getAttribute('href'),
        vermogen: p.querySelector('.start-vermogen__getal').textContent, klaar: p.querySelectorAll('.start-klaar li').length,
        hoogte: document.documentElement.scrollHeight
      };
    });
    assert.equal(uit.rang, 'Onderbaas');
    assert.equal(uit.doelen, '/game/jij/doelen');
    assert.match(uit.vermogen, /^€\u00a0280\.000\.\d{3}$/, 'contant, bank en wat je had');
    assert.ok(uit.klaar >= 1 && uit.klaar <= 3, `Klaar voor je: ${uit.klaar}`);
    assert.ok(uit.hoogte <= 1000, `pagina ${uit.hoogte} px`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
