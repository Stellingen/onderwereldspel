'use strict';
// M2-18 in de browser: Straat › Werk (baantje en dealen) en Straat › Auto’s (ontwerp 03 §4.3, 01 §11).
//  1. beide pagina's: één h1, sfeerbeeld, geen fout en geen zijwaarts scrollen op 390 en 1440 in Nacht en Dag;
//  2. baantje: kiezen en starten via de server, de dienst toont een afteller en Stoppen vraagt eerst; een afgelopen dienst
//     (in de database teruggezet) geeft "Haal € … op" en het loon staat daarna op de bank; de lidtabel klopt (1, 1, 2);
//  3. dealen: inkopen bij de groothandel, verkopen in een buurt; daarna de wachttijd als afteller, de prijsstand met een
//     afteller tot het volgende uur, en de wachttijden per lidmaatschap (2 min, 1 min 40 s, 1 min 26 s);
//  4. een knop die niet kan, zegt waarom (te weinig contant bij inkopen);
//  5. auto's: stelen via de server (een aanpak kiezen, "Snel, zonder spel": een poging met ticket die meteen de
//     overslaan-uitkomst krijgt; het spel zelf zit in stromen/carjack) met uitslag en wachttijd; een auto in de garage (database) staat als kaart en gaat via
//     Verkopen met een vraag vooraf naar de heler, zwart erbij; garage vol zegt "Verkoop of sloop er een".
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const persoonHulp = require('../hulp/persoon');
const RANG = require('../../gedeeld/regels/rangen');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');

let browser, db;

async function nieuwAccount(voor, xp = 0, zwart = 100000) {
  const ctx = await browser.newContext();
  const naam = `${voor}_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  await persoonHulp.geefPersoon(ctx.request, URL);
  const staat = await ctx.storageState();
  await ctx.close();
  const [[a]] = await db.query('SELECT id FROM accounts WHERE naam = ?', [naam]);
  await db.query('UPDATE tegoed SET xp = ?, rang = ?, zwart = ? WHERE account_id = ?', [xp, RANG.stand(xp).rang, zwart, a.id]);
  return { naam, staat, id: a.id };
}

test.before(async () => {
  browser = await chromium.launch();
  db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, timezone: 'Z' });
});
test.after(async () => { if (browser) await browser.close(); if (db) await db.end(); });

async function open(acc, pad, { breed = 390, thema = 'nacht', id } = {}) {
  const context = await browser.newContext({ storageState: acc.staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(i => window.OW && OW.gestart === true && OW.router.huidig && OW.router.huidig.id === i, id);
  return { context, page, fouten };
}
// een melding (of, als er al twee in beeld staan, de aankondiging voor de schermlezer) met deze tekst
const gemeld = (page, re) => page.waitForFunction(r => {
  const x = new RegExp(r);
  return [...document.querySelectorAll('.melding')].some(m => x.test(m.textContent)) || x.test((document.getElementById('sr-status') || {}).textContent || '');
}, re.source);
// de pagina opnieuw opbouwen zonder herladen (de pagina haalt alles opnieuw bij de server; herladen terwijl de stand
// wordt opgeslagen geeft een 409 van /api/spel/bewaar die niets met deze pagina te maken heeft)
async function herbouw(page, pad) {
  await page.evaluate(p => { OW.ga('/game'); OW.ga(p); }, pad);
  await page.waitForLoadState('networkidle');
}
const tekst = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }, sel).then(x => x.replace(/\s+/g, ' ').trim());
// de tekst zoals hij in de html staat (koppen en hoofdknoppen staan sinds T1 in kapitalen; innerText geeft die hoofdletters)
const bron = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent : ''; }, sel).then(x => x.replace(/\s+/g, ' ').trim());

test('Werk en Auto’s: één h1, sfeerbeeld, geen fout en geen zijwaarts scrollen op 390 en 1440 in Nacht en Dag', async () => {
  const acc = await nieuwAccount('Kijk', 1000, 500000);           // Sjacheraar: dealen en auto's open
  for (const [pad, id, titel] of [['/game/straat/werk', 'straat-werk', 'Werk'], ['/game/straat/autos', 'straat-autos', 'Auto’s']]) {
    for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
      const { context, page, fouten } = await open(acc, pad, { breed, thema, id });
      try {
        await page.waitForSelector(id === 'straat-werk' ? '.deal-buurt' : '.auto-stats');
        const uit = await page.evaluate(() => ({
          titel: document.title, h1: document.querySelectorAll('#pagina h1').length, h1t: document.querySelector('#pagina h1').textContent,
          scroll: [document.documentElement.scrollWidth, innerWidth], fouten: OW.fouten.length,
          beeld: (() => { const c = document.querySelector('.sfeer__beeld'); return c && c.width === 1200 && c.__sfeer ? c.__sfeer : null; })(),
          breder: [...document.querySelectorAll('#pagina *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className).slice(0, 3)
        }));
        assert.equal(uit.titel, `${titel} · Onderwereld`);
        assert.equal(uit.h1, 1);
        assert.equal(uit.h1t, titel);
        assert.ok(uit.beeld, 'sfeerbeeld getekend');
        assert.ok(uit.scroll[0] <= uit.scroll[1], `zijwaarts scrollen op ${pad} ${breed} ${thema}: ${uit.scroll} ${uit.breder}`);
        assert.deepEqual(uit.breder, [], `te breed op ${pad} ${breed}`);
        assert.equal(uit.fouten, 0);
        assert.deepEqual(fouten, []);
      } finally { await context.close(); }
    }
  }
});

test('baantje: starten, stoppen met een vraag, en het loon van een afgelopen dienst ophalen', async () => {
  const acc = await nieuwAccount('Baan', 1000);
  const { context, page, fouten } = await open(acc, '/game/straat/werk', { breed: 390, id: 'straat-werk' });
  try {
    await page.waitForSelector('.baan-rij input');
    // lidtabel: plekken 1 / 1 / 2, jouw kolom gemarkeerd
    await page.click('.werk-baan .werk-meer summary');
    const lid = await page.evaluate(() => [...document.querySelectorAll('.werk-baan .werk-lid tbody td')].map(td => [td.textContent, td.classList.contains('is-jij')]));
    assert.deepEqual(lid, [['1', true], ['1', false], ['2', false]]);
    // kies het eerste baantje en 1 uur, met het toetsenbord bediend
    await page.click('.baan-rij:last-of-type');
    await page.click('.baan-uren button[data-arg="1"]');
    const knop = await bron(page, '[data-actie="werk-start"]');
    assert.match(knop, /^Begin met werken voor € \d[\d.]*$/);
    await page.focus('[data-actie="werk-start"]');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.dienst .dienst__teller');
    assert.match(await tekst(page, '.dienst__teller'), /^nog \d+:\d\d$|^nog 1 uur$/);
    assert.match(await tekst(page, '.sfeer__chips'), /Dienst tot \d\d:\d\d/);
    // stoppen vraagt eerst; Doorwerken laat hem lopen
    await page.click('[data-actie="werk-stop"]');
    await page.waitForSelector('dialog.blad--midden[open]');
    assert.match(await tekst(page, 'dialog.blad--midden'), /Dienst stoppen\?.*Stoppen voor € \d+.*Doorwerken/i);   // kop en hoofdknop in kapitalen (T1)
    await page.click('dialog.blad--midden .knop--stil:not([data-sluit])');
    await page.waitForSelector('dialog.blad--midden', { state: 'detached' });
    assert.equal(await page.locator('.dienst').count(), 1);
    // de dienst is voorbij (in de database): ophalen zet het loon op de bank
    const [[b]] = await db.query("SELECT loon FROM baantje WHERE account_id = ? AND status = 'loopt'", [acc.id]);
    await db.query("UPDATE baantje SET start_op = DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 2 HOUR), klaar_op = DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 1 HOUR) WHERE account_id = ?", [acc.id]);
    await herbouw(page, '/game/straat/werk');
    await page.waitForSelector('[data-actie="werk-ophalen"]');
    const bank0 = await page.evaluate(() => T.tegoed.bank);
    const loon = Number(b.loon);
    assert.equal(await tekst(page, '[data-actie="werk-ophalen"]'), `Haal ${(await page.evaluate(c => OW.geld.tekst(c), loon)).replace(/\s/g, ' ')} op`);
    await page.click('[data-actie="werk-ophalen"]');
    await page.waitForFunction(() => !document.querySelector('[data-actie="werk-ophalen"]'));
    assert.equal(await page.evaluate(() => T.tegoed.bank), bank0 + loon, 'loon op de bank');
    assert.ok(await page.locator('[data-actie="werk-start"]').count(), 'de plek is weer vrij');
    assert.deepEqual(fouten, []);
    assert.deepEqual(await page.evaluate(() => OW.fouten), []);
  } finally { await context.close(); }
});

test('dealen: inkopen, verkopen in een buurt, wachttijd en prijzen met afteller; te weinig contant zegt waarom', async () => {
  const acc = await nieuwAccount('Deal', 400, 100000);               // Loopjongen, € 1.000 contant
  const { context, page, fouten } = await open(acc, '/game/straat/werk', { breed: 1440, id: 'straat-werk' });
  try {
    await page.waitForSelector('.deal-buurt');
    assert.match(await tekst(page, '.deal-uur'), /^nieuwe prijzen over \d+:\d\d$/);
    assert.equal(await page.locator('.deal-buurt').count(), 14);
    // de lidtabel van de wachttijd na een ronde
    await page.click('.werk-deal .werk-meer summary');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.werk-deal .werk-lid tbody td')].map(td => td.textContent)), ['2 min', '1 min 40 s', '1 min 26 s']);
    // inkopen: 10 stuks
    const zwart0 = await page.evaluate(() => T.tegoed.zwart);
    const knop = await tekst(page, '[data-actie="deal-inkoop"]');
    const m = /^Koop 10 voor € (\d+)$/.exec(knop);
    assert.ok(m, knop);
    await page.click('[data-actie="deal-inkoop"]');
    await page.waitForFunction(() => /^10 van 100$/.test(document.querySelector('.deal-groot .stat:nth-child(2) .stat__getal').textContent));
    const zwart1 = await page.evaluate(() => T.tegoed.zwart);
    // het scherm rondt elk bedrag naar beneden af op hele euro's (besluit naronde, 13 dec): de inkoop is hooguit 99 cent meer
    assert.ok(zwart0 - zwart1 > 0 && zwart0 - zwart1 < (+m[1] + 1) * 100, 'inkoop van het contante geld');
    // verkopen in de buurt met de beste prijs
    await page.click('.deal-buurt.is-best [data-actie="deal-verkoop"]');
    await page.waitForSelector('.deal-laatste');
    const laatste = await tekst(page, '.deal-laatste');
    assert.match(laatste, /^Laatste ronde: (10 stuks in .+ voor € \d+\.|Opgepakt in .+\..*)$/);
    if (/stuks/.test(laatste)) {
      assert.ok(await page.evaluate(z => T.tegoed.zwart > z, zwart1), 'opbrengst erbij');
      assert.match(await tekst(page, '.deal-wacht'), /^Volgende ronde over \d+:\d\d$/);
      // nog een ronde kan nu niet: de knop zegt waarom. Een tik binnen 400 ms na de ronde is de dubbele tik die het spel
      // sinds 12 december stil laat vallen (pagina-straat-afwerk.test.js); een echte tweede tik komt later.
      await page.waitForTimeout(450);
      await page.click('.deal-buurt [data-actie="deal-verkoop"]');
      await gemeld(page, /Koop eerst|Volgende ronde over/);
    }
    // te weinig contant: zet het contante geld op € 1 en probeer in te kopen
    await db.query('UPDATE tegoed SET zwart = 100 WHERE account_id = ?', [acc.id]);
    await herbouw(page, '/game/straat/werk');
    await page.waitForSelector('#deal-koop-r');
    assert.match(await tekst(page, '#deal-koop-r'), /^Je komt € \d+ contant tekort\.$/);
    await page.click('[data-actie="deal-inkoop"]');
    await gemeld(page, /contant tekort/);
    assert.deepEqual(fouten, []);
    assert.deepEqual(await page.evaluate(() => OW.fouten), []);
  } finally { await context.close(); }
});

test('auto’s: stelen via de server, garage als kaarten, verkopen aan de heler met een vraag, garage vol', async () => {
  const acc = await nieuwAccount('Auto', 1000, 100000);
  const { context, page, fouten } = await open(acc, '/game/straat/autos', { breed: 390, id: 'straat-autos' });
  try {
    // stelen loopt via een poging (ticket) met een aanpak; het spel zelf zit in de stroomtest (stromen/carjack). Hier: een
    // aanpak kiezen en "Snel, zonder spel" (start en einde in één, de overslaan-uitkomst) met die aanpak naar de server
    await page.waitForSelector('[data-actie="auto-stelen"]');
    const aanpak = await page.evaluate(() => { const b = document.querySelectorAll('.aanpak__optie')[1]; return b ? b.getAttribute('data-arg') : null; });
    assert.ok(aanpak, 'de aanpakken staan er');
    await page.click(`.aanpak__optie[data-arg="${aanpak}"]`);
    await page.waitForSelector(`.aanpak__optie[data-arg="${aanpak}"][aria-checked="true"]`);
    const [verzoek] = await Promise.all([
      page.waitForRequest(r => r.url().endsWith('/api/autos/stelen') && r.method() === 'POST'),
      page.click('[data-actie="auto-stelen"]')
    ]);
    assert.equal(JSON.parse(verzoek.postData()).aanpak, aanpak, 'de gekozen aanpak gaat mee');
    await page.waitForSelector('.auto-uitslag .uitslag__kop');
    assert.match(await bron(page, '.auto-uitslag .uitslag__kop'), /^(Gelukt|Mislukt|Gepakt!)$/);
    assert.match(await tekst(page, '.auto-uitslag'), /Zonder spel\./, 'zonder spel telt als overgeslagen');
    if (!/Gepakt/.test(await tekst(page, '.auto-uitslag .uitslag__kop'))) {
      assert.match(await tekst(page, '#auto-reden'), /^Weer proberen over \d+:\d\d\.$/);
    }
    // een auto in de garage zetten (zoals stelen dat doet) en verkopen via de tab Verkopen
    await db.query(`INSERT INTO bezit (account_id, soort, ref, inleg, sinds, data) VALUES (?, 'auto', 'stad', 800000, UTC_TIMESTAMP(3), ?)`,
      [acc.id, JSON.stringify({ staat: 0.5, gestolen: true, model: null })]);
    await herbouw(page, '/game/straat/autos');
    await page.waitForSelector('#auto-t-garage');
    await page.focus('#auto-t-stelen');
    await page.keyboard.press('ArrowRight');
    await page.waitForSelector('#auto-p-garage:not([hidden]) .garage__auto canvas');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'auto-t-garage');
    const kaarten = await page.evaluate(() => [...document.querySelectorAll('#auto-p-garage .garage__auto')].map(k => k.innerText.replace(/\s+/g, ' ')));
    assert.ok(kaarten.some(k => /Stadsauto.*Gestolen.*Waarde.*€\s[\d.]+.*Heler.*€\s[\d.]+/.test(k)), kaarten.join(' | '));
    await page.click('#auto-t-verkopen');
    await page.waitForSelector('#auto-p-verkopen:not([hidden]) .verkoop-rij');
    const zwart0 = await page.evaluate(() => T.tegoed.zwart);
    const rij = page.locator('.verkoop-rij').filter({ hasText: 'Stadsauto' }).first();
    await rij.locator('[data-arg$=":heler"]').click();
    await page.waitForSelector('dialog.blad--midden[open]');
    assert.match(await tekst(page, 'dialog.blad--midden'), /Stadsauto verkopen\?.*Verkopen voor € [\d.]+.*Houden/i);   // kop en hoofdknop in kapitalen (T1)
    await page.click('dialog.blad--midden .knop--hoofd');
    await page.waitForFunction(z => T.tegoed.zwart > z, zwart0);
    // garage vol: vier auto's (gratis) en stelen zegt wat je kunt doen
    for (let n = 0; n < 4; n++) {
      await db.query(`INSERT INTO bezit (account_id, soort, ref, inleg, sinds, data) VALUES (?, 'auto', 'brik', 200000, UTC_TIMESTAMP(3), ?)`,
        [acc.id, JSON.stringify({ staat: 1, gestolen: false, model: null })]);
    }
    await db.query("DELETE FROM wacht WHERE account_id = ? AND sleutel = 'auto:stelen'", [acc.id]);
    await db.query('UPDATE justitie SET cel_tot = NULL WHERE account_id = ?', [acc.id]);
    // de cel (bij "Gepakt!") en de wachttijd staan ook in de browser: opnieuw laden, zodat de pagina de database volgt.
    // Eerst de stand bewaren (de schil bewaart bijvoorbeeld een gesloten wijzer): herladen midden in een bewaarbeurt geeft
    // een 409 van /api/spel/bewaar die niets met deze pagina te maken heeft.
    await page.evaluate(() => OW.bewaar.nu());
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('#auto-t-stelen');
    await page.click('#auto-t-stelen');
    await page.waitForSelector('#auto-reden');
    assert.match(await tekst(page, '#auto-reden'), /Je garage is vol\. Verkoop of sloop er een/);
    await page.click('[data-actie="auto-stelen"]');
    await gemeld(page, /garage is vol/);
    await page.click('.auto-knoppen [data-arg="verkopen"]');
    await page.waitForSelector('#auto-p-verkopen:not([hidden])');
    assert.deepEqual(fouten, []);
    assert.deepEqual(await page.evaluate(() => OW.fouten), []);
  } finally { await context.close(); }
});
