'use strict';
// M1-22 in de browser: de pagina Start op /game (ontwerp 03 §4.1, adviezen 03-ui/08, 09 en 10).
//  1. Start toont wat je nu kunt doen met precies één hoofdknop (voor een nieuwe speler "Speel je eerste klus", die
//     meteen het spel start; daarna "Doe deze klus"), met een klus die je echt kunt doen,
//     de groet met je straatnaam, je geld uit T, je personage als bitmap; geen fout, geen zijwaarts scrollen op 390 en
//     1440 px in Nacht en Dag;
//  2. met het toetsenbord: Tab naar de hoofdknop, Enter opent Klussen met het blad van die klus (na de eerste klus);
//  3. energie op (in de database gezet): dezelfde kaart zegt wanneer je weer kunt, met een afteller als tekst, wat je
//     intussen kunt doen, en de hoofdknop gaat naar Bijkomen;
//  4. een wijziging van het geld tekent alleen het getal opnieuw, niet de kaarten (geen tekenwerk op de klok).
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const persoonHulp = require('../hulp/persoon');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');

let browser;
let staat;
let naam;

test.before(async () => {
  browser = await chromium.launch();
  const ctx = await browser.newContext();
  naam = `Start_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  staat = await ctx.storageState();
  await ctx.close();
  await geefPersoon(staat);
});
// een nieuw account gaat eerst naar "Wie ben jij?" (M1-24); deze test geeft het een personage, zoals dat scherm doet
async function geefPersoon(staat) {
  const context = await browser.newContext({ storageState: staat });
  await persoonHulp.geefPersoon(context.request, URL);
  await context.close();
}

test.after(async () => { if (browser) await browser.close(); });

async function open({ breed = 390, thema = 'nacht', pad = '/game' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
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

test('Start: één hoofdknop met een klus die nu kan, groet, geld en personage; 390 en 1440 in Nacht en Dag', async () => {
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open({ breed, thema });
    try {
      // het personage is een bitmap: wacht tot hij getekend is
      await page.waitForFunction(() => { const c = document.querySelector('.straatbeeld__pop'); return c && !c.hidden && c.width > 1; });
      const uit = await page.evaluate(() => {
        const p = document.getElementById('pagina');
        const hoofd = [...p.querySelectorAll('.knop--hoofd')].filter(k => k.getClientRects().length);
        const k = hoofd[0];
        const klus = k && OW.regels.misdaden.klus(k.getAttribute('data-arg'));
        const d = klus && OW.klussen.doel(klus, OW.klussen.info());
        return {
          titel: document.title, h1: p.querySelectorAll('h1').length, groet: p.querySelector('h1').textContent,
          hoofd: hoofd.map(x => x.textContent.trim()), kan: d ? d.kan : null, kaart: p.querySelector('.nu-doen').innerText.replace(/\s+/g, ' '),
          meteen: k ? k.hasAttribute('data-meteen') : null,
          zwart: p.querySelector('[data-vak="start-zwart"]').textContent, tzwart: OW.geld.tekst(T.tegoed.zwart, { soort: 'bezit' }),
          svg: [...p.querySelectorAll('svg')].filter(s => !s.querySelector('use')).length,
          beeld: document.querySelector('.straatbeeld__beeld').width,
          scroll: [document.documentElement.scrollWidth, innerWidth],
          fouten: OW.fouten.length
        };
      });
      assert.equal(uit.titel, 'Start · Onderwereld');
      assert.equal(uit.h1, 1, 'één h1');
      assert.match(uit.groet, new RegExp(`^Goede(morgen|middag|navond|nacht), Start[ _][0-9a-f]{8}\\.$`));
      assert.deepEqual(uit.hoofd, ['Speel je eerste klus'], 'precies één hoofdknop');
      assert.equal(uit.meteen, true, 'de eerste klus begint meteen met het spel');
      assert.equal(uit.kan, true, 'de klus op de hoofdknop kan nu echt');
      assert.match(uit.kaart, /Je eerste klus .*\d+% kans .*€ \d+ tot € \d+/);
      assert.equal(uit.zwart, uit.tzwart, 'contant geld uit T');
      assert.equal(uit.zwart, '€\u00a0100', 'startgeld');
      assert.equal(uit.svg, 0, 'geen levende SVG op Start, alleen iconen');
      assert.equal(uit.beeld, 1200, 'straatbeeld als canvas');
      assert.ok(uit.scroll[0] <= uit.scroll[1], `zijwaarts scrollen op ${breed} ${thema}: ${uit.scroll}`);
      assert.equal(uit.fouten, 0);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('met het toetsenbord: Tab naar Doe deze klus, Enter opent het blad van die klus op Klussen', async () => {
  for (const breed of [390, 1440]) {
    const { context, page, fouten } = await open({ breed });
    try {
      // na de eerste klus: de hoofdknop opent het blad (de eerste klus zelf start meteen het spel)
      await page.evaluate(() => { OW.klussen.lokaal.klusNr = 5; OW.na(false); });
      await page.waitForFunction(() => /Doe deze klus/.test(document.querySelector('#pagina .knop--hoofd').textContent));
      const id = await page.getAttribute('#pagina .knop--hoofd', 'data-arg');
      const naamKlus = await page.evaluate(i => OW.regels.misdaden.klus(i).naam, id);
      let gevonden = false;
      for (let i = 0; i < 40 && !gevonden; i++) {
        await page.keyboard.press('Tab');
        gevonden = await page.evaluate(() => document.activeElement && document.activeElement.matches('#pagina .knop--hoofd'));
      }
      assert.ok(gevonden, 'de hoofdknop is met Tab te bereiken');
      await page.keyboard.press('Enter');
      await page.waitForURL(URL + '/game/straat/klussen');
      if (breed < 1024) {
        await page.waitForSelector('dialog.blad--klus[open]');
        assert.equal((await page.textContent('dialog.blad--klus h2')).trim(), naamKlus);
      } else {
        await page.waitForFunction(n => document.activeElement && document.activeElement.id === 'klusblad-t' && document.activeElement.textContent === n, naamKlus);
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('geld erbij: alleen het getal tekent opnieuw, de kaarten blijven staan', async () => {
  const { context, page } = await open({ breed: 1440 });
  try {
    const voor = await page.evaluate(() => {
      window.__kaart = document.querySelector('.nu-doen').firstElementChild;
      window.__rang = document.querySelector('[data-vak="start-rang"]').firstElementChild;
      return OW.vak.stats.getekend;
    });
    await page.evaluate(() => OW.tegoed.neem({ tegoed: Object.assign({}, T.tegoed, { zwart: T.tegoed.zwart + 12345 }) }));
    await page.waitForFunction(() => document.querySelector('[data-vak="start-zwart"]').textContent === '€\u00a0223');
    const na = await page.evaluate(() => ({
      getekend: OW.vak.stats.getekend,
      kaart: window.__kaart === document.querySelector('.nu-doen').firstElementChild && window.__kaart.isConnected,
      rang: window.__rang === document.querySelector('[data-vak="start-rang"]').firstElementChild,
      totaal: document.querySelector('[data-vak="start-totaal"]').textContent
    }));
    assert.equal(na.kaart, true, 'de klus-kaart is niet opnieuw gebouwd');
    assert.equal(na.rang, true, 'de rangkaart is niet opnieuw gebouwd');
    assert.equal(na.totaal, '€\u00a0223');
    assert.ok(na.getekend - voor <= 4, `te veel getekend: ${na.getekend - voor}`);
  } finally { await context.close(); }
});

test('energie op: de kaart zegt wanneer je weer kunt (afteller als tekst), wat intussen kan, en de hoofdknop gaat naar Bijkomen', async () => {
  const db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, timezone: 'Z' });
  try {
    const [r] = await db.query('UPDATE bron b JOIN accounts a ON a.id = b.account_id SET b.energie_w = 2, b.energie_t = UTC_TIMESTAMP(3), b.pot_w = 0 WHERE a.naam = ?', [naam]);
    assert.equal(r.affectedRows, 1, 'energie gezet');
  } finally { await db.end(); }
  const { context, page, fouten } = await open({ breed: 390 });
  try {
    const uit = await page.evaluate(() => {
      const p = document.getElementById('pagina');
      const hoofd = [...p.querySelectorAll('.knop--hoofd')];
      return {
        hoofd: hoofd.map(x => [x.textContent.trim(), x.getAttribute('href')]),
        kaart: p.querySelector('.nu-doen').innerText.replace(/\s+/g, ' ').trim(),
        tot: !!p.querySelector('.nu-doen [data-tot]'),
        status: p.querySelector('[data-vak="start-status"]').textContent,
        intussen: [...p.querySelectorAll('.intussen a')].map(a => a.getAttribute('href'))
      };
    });
    assert.deepEqual(uit.hoofd, [['Bijkomen', '/game/jij/trainen']]);
    assert.ok(uit.intussen.length >= 2 && uit.intussen.includes('/game/jij/trainen'), `wat je intussen kunt doen: ${uit.intussen}`);
    assert.match(uit.kaart, /^Je energie is op Genoeg energie voor je volgende klus over \d+:\d\d\./);
    assert.equal(uit.tot, true, 'de tijd is een afteller van de klok');
    assert.match(uit.status, /Je energie is op\.$/);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
