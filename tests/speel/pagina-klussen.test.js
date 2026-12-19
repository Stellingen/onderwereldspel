'use strict';
// Misdaden en de kluskaart in de browser (eenvoudronde E1, herontwerp "De weg naar een misdaad" in oud-tegen-nieuw.md):
//  1. de pagina: kop MISDADEN zonder sfeerbeeld; alleen de klussen van je rang en de rang eronder als kaart met precies
//     drie getallen, Speel, Snel en een i; de volgende rangen als dichte tegel met hoeveel XP nog; oudere klussen achter één
//     tik; Werk, Auto's en Huurmoord als blokken onderaan zodra ze open zijn. Op 390 × 844 staat de eerste Speel in het
//     eerste scherm; geen zijwaarts scrollen op 390 en 1440;
//  2. Snel is één tik: de uitslag staat als banner op de kaart (geen blad), de wachttijd als aftellende knop; geld, energie
//     en XP in de HUD zijn bijgewerkt; de andere kaarten blijven speelbaar en de lijst wordt niet opnieuw opgebouwd;
//  3. Speel start meteen de minigame: de eerste keer met de uitleg vooraf, daarna meteen aftellen met één regel uitleg;
//     onthouden per speler (S.ui.uitleg); stoppen in het spel geeft de uitslag op de kaart;
//  4. een klus die niet kan zegt waarom (te weinig energie): de knop telt af, een tik zegt het tekort, het klusblad
//     achter de i noemt het ook;
//  5. een einde dat te snel is (422 te_snel) zet toch de uitslag op de kaart, met de reden. Het raamwerk is echt (MG.klus);
//     alleen het spelen zelf is vervangen door een spel dat meteen klaar is.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const persoonHulp = require('../hulp/persoon');
const RANG = require('../../gedeeld/regels/rangen');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');

let browser, db;
test.before(async () => {
  browser = await chromium.launch();
  db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, timezone: 'Z' });
});
test.after(async () => { if (browser) await browser.close(); if (db) await db.end(); });

async function nieuwAccount(voor, xp) {
  const ctx = await browser.newContext();
  const naam = `${voor}_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  // een nieuw account gaat eerst naar "Wie ben jij?"; deze test geeft het een personage, zoals dat scherm doet
  await persoonHulp.geefPersoon(ctx.request, URL);
  const staat = await ctx.storageState();
  await ctx.close();
  const [[a]] = await db.query('SELECT id FROM accounts WHERE naam = ?', [naam]);
  if (xp) await db.query('UPDATE tegoed SET xp = ?, rang = ? WHERE account_id = ?', [xp, RANG.stand(xp).rang, a.id]);
  return { naam, staat, id: a.id };
}

async function open(acc, { breed = 390, pad = '/game/straat/klussen' } = {}) {
  const context = await browser.newContext({ storageState: acc.staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 }, colorScheme: 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.router.huidig && OW.router.huidig.id === 'straat-klussen' && document.querySelector('.kk'));
  return { context, page, fouten };
}

const kaarten = page => page.evaluate(() => [...document.querySelectorAll('.misdaden__lijst > .kk-rang [data-vak^="kk-"]')].map(el => el.getAttribute('data-vak').slice(3)));
const tekst = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }, sel).then(x => x.replace(/\s+/g, ' ').trim());

test('pagina: kop MISDADEN, kaarten van je rang en de rang eronder met drie getallen, tegels, oudere klussen en blokken', async () => {
  const nieuw = await nieuwAccount('Kaart');
  for (const breed of [390, 1440]) {
    const { context, page, fouten } = await open(nieuw, { breed });
    try {
      const uit = await page.evaluate(() => {
        const k = document.querySelector('.kk');
        const speel = document.querySelector('.kk__speel').getBoundingClientRect();
        return {
          titel: document.title, h1: [...document.querySelectorAll('#pagina h1')].map(x => x.innerText), canvas: document.querySelectorAll('#pagina canvas').length,
          getallen: [...k.querySelectorAll('.kk__feit b')].map(b => b.textContent),
          cijfers: (k.innerText.match(/\d+(?:[.,]\d+)?/g) || []).length,
          knoppen: [...k.querySelectorAll('button')].map(b => b.getAttribute('aria-label') || b.textContent.trim()),
          speelOnder: speel.bottom, hoog: innerHeight,
          sloten: [...document.querySelectorAll('.kk-slot b')].map(b => b.textContent),
          oud: !!document.querySelector('[data-actie="kk-oud"]'),
          blokken: [...document.querySelectorAll('.kk-blok b')].map(b => b.textContent),
          scroll: [document.documentElement.scrollWidth, innerWidth]
        };
      });
      assert.equal(uit.titel, 'Misdaden · Onderwereld');
      assert.deepEqual(uit.h1, ['MISDADEN'], 'grote kop in kapitalen');
      assert.equal(uit.canvas, 0, 'geen sfeerbeeld');
      assert.deepEqual((await kaarten(page)).sort(), ['bedelen', 'winkeldief', 'zakkenrollen']);
      assert.equal(uit.getallen.length, 3);
      assert.match(uit.getallen[0], /^\d+%$/, 'kans');
      assert.match(uit.getallen[1], /^€\s\d/, 'buit');
      assert.match(uit.getallen[2], /^\d+$/, 'energie');
      assert.equal(uit.cijfers, 3, 'hooguit drie getallen op de kaart');
      assert.deepEqual(uit.knoppen, ['Meer over Bedelen bij Centraal', 'Speel', 'Snel']);
      assert.ok(uit.speelOnder <= uit.hoog, `de eerste Speel staat in het eerste scherm (${Math.round(uit.speelOnder)} van ${uit.hoog})`);
      assert.deepEqual(uit.sloten, ['Straatschoffie: nog 90 XP', 'Loopjongen: nog 250 XP']);
      assert.equal(uit.oud, false, 'een nieuwe speler heeft geen oudere klussen');
      assert.deepEqual(uit.blokken, ['Werk'], 'Auto’s en Huurmoord zijn nog dicht');
      assert.ok(uit.scroll[0] <= uit.scroll[1], `zijwaarts scrollen op ${breed}: ${uit.scroll}`);
      if (breed === 390) console.log(`# 390 × 844: eerste Speel tot ${Math.round(uit.speelOnder)} px`);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
  // gevorderd (rang 10): zijn rang en de rang eronder, oudere klussen achter één tik, alle drie de blokken
  const oud = await nieuwAccount('Oud', RANG.RANGEN[10].xp);
  const { context, page, fouten } = await open(oud, { breed: 390, pad: '/game/misdaden' });
  try {
    const M = require('../../gedeeld/regels/misdaden');
    assert.deepEqual(await kaarten(page), [...M.vanRang(10), ...M.vanRang(9)].map(k => k.id));
    assert.match(await tekst(page, '[data-actie="kk-oud"]'), /^Oudere klussen \(27\)$/);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.kk-blok b')].map(b => b.textContent)), ['Werk', 'Auto’s', 'Huurmoord']);
    await page.click('[data-actie="kk-oud"]');
    await page.waitForFunction(() => document.querySelectorAll('.kk-oud__lijst .kk').length === 27);
    assert.equal(await page.getAttribute('[data-actie="kk-oud"]', 'aria-expanded'), 'true');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('Snel: één tik, de uitslag als banner op de kaart, de wachttijd telt af, de HUD is bij en de andere kaarten blijven', async () => {
  const acc = await nieuwAccount('Snel');
  const { context, page, fouten } = await open(acc, { breed: 390 });
  try {
    const voor = await page.evaluate(() => {
      window.__plekken = [...document.querySelectorAll('.kk-plek')];
      return { xp: T.tegoed.xp, energie: T.bron.energie, zwart: T.tegoed.zwart };
    });
    const t0 = Date.now();
    await page.click('[data-vak="kk-zakkenrollen"] .kk__snel');
    await page.waitForSelector('[data-vak="kk-zakkenrollen"] .kk__uitslag');
    console.log(`# Snel: uitslag op de kaart na ${Date.now() - t0} ms`);
    const na = await page.evaluate(() => ({
      banner: document.querySelector('[data-vak="kk-zakkenrollen"] .kk__uitslag b').textContent,
      knop: document.querySelector('[data-vak="kk-zakkenrollen"] .kk__knoppen').innerText.replace(/\s+/g, ' ').trim(),
      blad: !!document.querySelector('dialog[open]'),
      xp: T.tegoed.xp, energie: T.bron.energie, zwart: T.tegoed.zwart,
      hudEnergie: document.querySelector('[data-s="energie"]').textContent,
      zelfde: window.__plekken.every((el, i) => el.isConnected && el === document.querySelectorAll('.kk-plek')[i]),
      anderen: [...document.querySelectorAll('[data-vak="kk-bedelen"] .kk__speel, [data-vak="kk-winkeldief"] .kk__snel')].filter(b => !b.hasAttribute('aria-disabled')).length
    }));
    assert.match(na.banner, /^(Je eerste buit|Gelukt|Schone klus), €\s[\d.]+ erbij, \d+ XP$|^(Mislukt|Weggestuurd), \d+ XP$/);
    assert.match(na.knop, /^Weer over \d+:\d\d$/, 'de wachttijd als aftellende knop');
    assert.equal(na.blad, false, 'geen blad');
    assert.ok(na.energie < voor.energie, 'energie eraf');
    assert.ok(na.xp > voor.xp, 'XP erbij');
    assert.equal(na.hudEnergie, String(na.energie), 'energie in de HUD');
    if (/erbij/.test(na.banner)) assert.ok(na.zwart > voor.zwart, 'geld erbij');
    assert.equal(na.zelfde, true, 'de lijst is niet opnieuw opgebouwd');
    assert.equal(na.anderen, 2, 'de andere kaarten blijven speelbaar');
    // een tik op de wachtknop zegt waarom, in gewone woorden
    await page.click('[data-vak="kk-zakkenrollen"] .kk__wacht');
    await page.waitForFunction(() => [...document.querySelectorAll('.melding, [role="alert"], [role="status"]')].some(e => /Deze klus kan weer over \d+:\d\d/.test(e.textContent)));
    // meteen een tweede klus: ook één tik (de kaart wacht zelf de 2 s rust van de server af)
    await page.click('[data-vak="kk-bedelen"] .kk__snel');
    await page.waitForSelector('[data-vak="kk-bedelen"] .kk__uitslag', { timeout: 10000 });
    assert.deepEqual(fouten, []);
    assert.deepEqual(await page.evaluate(() => OW.fouten), []);
  } finally { await context.close(); }
});

test('Speel: de eerste keer met uitleg, daarna meteen aftellen met één regel; stoppen zet de uitslag op de kaart', async () => {
  const acc = await nieuwAccount('Speel');
  const { context, page, fouten } = await open(acc, { breed: 390 });
  try {
    await page.waitForFunction(() => window.MG && typeof MG.klus === 'function', null, { timeout: 20000 });
    // de eerste keer: de uitleg vooraf
    await page.click('[data-vak="kk-bedelen"] .kk__speel');
    await page.waitForFunction(() => MG.huidig && MG.huidig.fase === 'uitleg', null, { timeout: 10000 });
    assert.ok(await page.$('.mg-paneel .mg-start'), 'de uitleg met Start');
    await page.click('.mg-paneel button:has-text("Overslaan")');
    await page.waitForSelector('[data-vak="kk-bedelen"] .kk__uitslag', { timeout: 10000 });
    assert.equal(await page.evaluate(() => !!(S.ui.uitleg && S.ui.uitleg['spel:talk'])), true, 'onthouden per speler');
    // de tweede keer (een ander spel dat de speler al kent): meteen aftellen, één regel uitleg erbij
    await page.evaluate(() => { S.ui.uitleg['spel:grab'] = 1; });
    await page.click('[data-vak="kk-zakkenrollen"] .kk__speel');
    await page.waitForFunction(() => MG.huidig && MG.huidig.fase !== 'laden', null, { timeout: 10000 });
    const kort = await page.evaluate(() => ({ fase: MG.huidig.fase, regel: (document.querySelector('.mg-regel') || {}).textContent || '', start: !!document.querySelector('.mg-start') }));
    assert.ok(['aftellen', 'spelen'].includes(kort.fase), `geen uitleg vooraf: ${kort.fase}`);
    assert.equal(kort.start, false);
    if (kort.fase === 'aftellen') assert.ok(kort.regel.length > 10 && kort.regel.length <= 120, `één regel: ${kort.regel}`);
    await page.waitForFunction(() => MG.huidig && MG.huidig.fase === 'spelen', null, { timeout: 15000 });
    await page.keyboard.press('Escape');
    await page.click('.mg-paneel button:has-text("Stoppen")');
    await page.waitForSelector('[data-vak="kk-zakkenrollen"] .kk__uitslag', { timeout: 10000 });
    assert.match(await tekst(page, '[data-vak="kk-zakkenrollen"] .kk__uitslag'), /XP/);
    assert.equal(await page.evaluate(() => !!document.querySelector('dialog[open]')), false, 'geen blad');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('een klus die niet kan zegt waarom: te weinig energie op de knop, bij een tik en in het klusblad', async () => {
  const acc = await nieuwAccount('Moe');
  // de kosten komen uit de regels (E2 kan ze veranderen); de speler heeft er net één te weinig
  const kost = require('../../gedeeld/regels/misdaden').klus('bedelen').en;
  const [r] = await db.query('UPDATE bron SET energie_w = ?, energie_t = UTC_TIMESTAMP(3), pot_w = 0 WHERE account_id = ?', [kost - 1, acc.id]);
  const zin = new RegExp(`Je hebt \\d+ energie en dit kost ${kost}\\.`);
  assert.equal(r.affectedRows, 1);
  for (const breed of [390, 1440]) {
    const { context, page, fouten } = await open(acc, { breed });
    try {
      assert.match(await tekst(page, '.misdaden__status'), /^Je energie is op\. Genoeg voor een klus over \d+:\d\d\. Bijkomen$/);
      assert.match(await tekst(page, '[data-vak="kk-bedelen"] .kk__knoppen'), /^Energie over \d+:\d\d$/);
      await page.click('[data-vak="kk-bedelen"] .kk__wacht');
      await page.waitForFunction(z => [...document.querySelectorAll('.melding, [role="alert"], [role="status"]')].some(e => new RegExp(z).test(e.textContent)), zin.source);
      await page.click('[data-vak="kk-bedelen"] .kk__i');
      await page.waitForSelector('dialog.blad--klus[open] .klusblad__reden');
      assert.match(await tekst(page, 'dialog.blad--klus .klusblad__reden'), new RegExp(`^${zin.source} Genoeg energie over \\d+:\\d\\d\\.$`));
      assert.equal(await page.$('dialog.blad--klus [data-actie="kk-speel"]'), null, 'geen Speel als het niet kan');
      await page.keyboard.press('Escape');
      await page.waitForSelector('dialog.blad--klus', { state: 'detached' });
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('klusblad achter de i: kans met en zonder spel, buit en kosten; Snel vanuit het blad sluit het blad en zet de banner', async () => {
  const acc = await nieuwAccount('Blad');
  const { context, page, fouten } = await open(acc, { breed: 1440 });
  try {
    await page.click('[data-vak="kk-winkeldief"] .kk__i');
    await page.waitForSelector('dialog.blad--klus[open] .uitkomst');
    const blad = await tekst(page, 'dialog.blad--klus');
    assert.match(blad, /Winkeldiefstal bij de drogist/i);
    assert.match(blad, /\d+ tot \d+% met het spel/);
    assert.match(blad, /Snel zonder spel: \d+% kans en minder buit\./);
    assert.match(blad, /daarna \d+ (min|s)/);
    await page.click('dialog.blad--klus [data-actie="kk-snel"]');
    await page.waitForSelector('dialog.blad--klus', { state: 'detached' });
    await page.waitForSelector('[data-vak="kk-winkeldief"] .kk__uitslag', { timeout: 10000 });
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('einde te snel (422): de uitslag staat toch op de kaart, met de reden, en de HUD is bijgewerkt', async () => {
  const acc = await nieuwAccount('Vlug');
  const { context, page, fouten } = await open(acc, { breed: 1440 });
  try {
    await page.waitForFunction(() => window.MG && typeof MG.klus === 'function' && typeof MG.speel === 'function');
    await page.evaluate(() => {
      MG.speel = async (id, o) => {
        const u = { ok: true, s: 1, treffers: 5, missers: 0, fouten: 0, precies: 5, duur_ms: 50, voorServer: { invoer: [], stats: {} } };
        await o.naAfloop(u);
        return u;
      };
    });
    const voor = await page.evaluate(() => ({ energie: T.bron.energie, xp: T.tegoed.xp }));
    await page.click('[data-vak="kk-bedelen"] .kk__speel');
    await page.waitForSelector('[data-vak="kk-bedelen"] .kk__uitslag');
    const na = await page.evaluate(() => ({
      tekst: document.querySelector('[data-vak="kk-bedelen"] .kk__uitslag').textContent.replace(/\s+/g, ' '),
      energie: T.bron.energie, xp: T.tegoed.xp, hud: document.querySelector('[data-s="energie"]').textContent, fouten: OW.fouten.length
    }));
    assert.match(na.tekst, /Dit ging sneller dan kan\./);
    assert.ok(na.energie < voor.energie, 'energie eraf');
    assert.ok(na.xp > voor.xp, 'XP erbij');
    assert.equal(na.hud, String(na.energie));
    assert.equal(na.fouten, 0);
    // de browser meldt het antwoord 422 zelf in de console; dat is hier de bedoeling
    assert.deepEqual(fouten.filter(f => !/status of 422/.test(f)), []);
  } finally { await context.close(); }
});
