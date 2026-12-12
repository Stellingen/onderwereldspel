'use strict';
// M1-23 in de browser: Straat › Klussen met het klusblad en de uitslag (ontwerp 03 §4.2, adviezen 03-ui/06, 08, 09, 10).
//  1. de lijst staat standaard op "Kan nu", "Alles" toont de volgende twee rangen ingeklapt en de keuze blijft na herladen;
//     geen fout en geen zijwaarts scrollen op 390 en 1440 px in Nacht en Dag;
//  2. met het toetsenbord: Tab naar een klus, Enter opent het blad, Tab naar "Doe de klus", Enter doet de klus via de
//     server; de uitslag staat in het blad; geld, energie en XP in de schil zijn bijgewerkt zonder dat de lijst opnieuw
//     is opgebouwd (dezelfde knopen); de klus staat daarna op wacht met een afteller en zegt dat in gewone woorden;
//  3. een klus die je niet kunt doen (te weinig energie, in de database gezet) zegt waarom, met het tekort erbij;
//  4. een einde dat te snel is (422 te_snel van de server) toont toch de uitslag, met de reden. Het minigame-raamwerk is
//     echt (MG.klus uit de bundel mg); alleen het spelen zelf is vervangen door een spel dat meteen klaar is, omdat er
//     voor de klussen van rang 0 nog geen spel gebouwd is.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const persoonHulp = require('../hulp/persoon');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');

let browser;

async function nieuwAccount(voor) {
  const ctx = await browser.newContext();
  const naam = `${voor}_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  const staat = await ctx.storageState();
  await ctx.close();
  await geefPersoon(staat);
  return { naam, staat };
}

// een nieuw account gaat eerst naar "Wie ben jij?" (M1-24); deze test geeft het een personage, zoals dat scherm doet
async function geefPersoon(staat) {
  const context = await browser.newContext({ storageState: staat });
  await persoonHulp.geefPersoon(context.request, URL);
  await context.close();
}

test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

async function open(acc, { breed = 390, thema = 'nacht', pad = '/game/straat/klussen' } = {}) {
  const context = await browser.newContext({ storageState: acc.staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.router.huidig && OW.router.huidig.id === 'straat-klussen');
  return { context, page, fouten };
}

const rijen = page => page.evaluate(() => [...document.querySelectorAll('.klus-lijsten [data-vak^="klus-"]')].map(li => li.getAttribute('data-vak').slice(5)));

async function tabNaar(page, sel, max = 60) {
  for (let i = 0; i < max; i++) {
    if (await page.evaluate(s => document.activeElement && document.activeElement.matches(s), sel)) return true;
    await page.keyboard.press('Tab');
  }
  return page.evaluate(s => document.activeElement && document.activeElement.matches(s), sel);
}

test('lijst: Kan nu standaard, Alles met de volgende rangen ingeklapt, keuze onthouden; 390 en 1440 in Nacht en Dag', async () => {
  const acc = await nieuwAccount('Lijst');
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open(acc, { breed, thema });
    try {
      const uit = await page.evaluate(() => ({
        titel: document.title, h1: document.querySelectorAll('#pagina h1').length,
        knop: [...document.querySelectorAll('.schakel button')].map(b => [b.innerText.replace(/\s+/g, ' ').trim(), b.getAttribute('aria-pressed')]),
        scroll: [document.documentElement.scrollWidth, innerWidth], fouten: OW.fouten.length,
        kans: [...document.querySelectorAll('.klus-rij .rij__meta b')].map(b => b.textContent)
      }));
      assert.equal(uit.titel, 'Klussen · Onderwereld');
      assert.equal(uit.h1, 1);
      assert.deepEqual(uit.knop, [['Kan nu 3', 'true'], ['Alles 3', 'false']]);
      assert.deepEqual((await rijen(page)).sort(), ['bedelen', 'winkeldief', 'zakkenrollen']);
      assert.ok(uit.kans.every(k => /^\d+%$/.test(k)), 'kans als getal met %');
      assert.ok(uit.scroll[0] <= uit.scroll[1], `zijwaarts scrollen op ${breed} ${thema}: ${uit.scroll}`);
      assert.equal(uit.fouten, 0);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
  // Alles: rang 1 en 2 ingeklapt als groep, de rest als één regel; keuze blijft na herladen
  const { context, page, fouten } = await open(acc, { breed: 390 });
  try {
    await page.click('.schakel button[data-arg="alles"]');
    await page.waitForFunction(() => document.querySelectorAll('details.klus-rang').length === 2);
    const alles = await page.evaluate(() => ({
      groepen: [...document.querySelectorAll('details.klus-rang')].map(d => [d.open, d.querySelector('summary').textContent.replace(/\s+/g, ' ').trim()]),
      rest: document.querySelector('.klus-rest').textContent.trim(),
      scroll: [document.documentElement.scrollWidth, innerWidth]
    }));
    assert.deepEqual(alles.groepen.map(g => g[0]), [false, false], 'ingeklapt');
    assert.match(alles.groepen[0][1], /^Straatschoffie: 3 klussen vanaf 90 XP|^Straatschoffie: 3 klussen\s*Nog 90 XP nodig$/);
    assert.match(alles.rest, /^Daarna nog 17 rangen met 51 klussen\.$/);
    assert.ok(alles.scroll[0] <= alles.scroll[1]);
    // openklappen met het toetsenbord en een klus op slot zegt wanneer hij opengaat
    await page.focus('details.klus-rang summary');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('details.klus-rang').open);
    await page.click('details.klus-rang .klus-rij >> nth=0');
    await page.waitForSelector('dialog.blad--klus[open] .klusblad__reden');
    assert.match(await page.textContent('dialog.blad--klus .klusblad__reden'), /^Gaat open bij Straatschoffie\. Je hebt nog 90 XP nodig\.$/);
    assert.equal(await page.getAttribute('dialog.blad--klus [data-actie="klus-doe"]', 'aria-disabled'), 'true');
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog.blad--klus', { state: 'detached' });
    await page.evaluate(() => OW.bewaar.nu());                        // de keuze meteen opslaan (kern/bewaar.js), geen wachttijd
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true);
    assert.equal(await page.getAttribute('.schakel button[data-arg="alles"]', 'aria-pressed'), 'true', 'keuze onthouden');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('toetsenbord: klus doen via de server, uitslag in het blad, schil bijgewerkt zonder de lijst opnieuw te bouwen', async () => {
  const acc = await nieuwAccount('Doen');
  const { context, page, fouten } = await open(acc, { breed: 390 });
  try {
    const voor = await page.evaluate(() => {
      window.__lijst = [...document.querySelectorAll('.klus-lijsten [data-vak^="klus-"]')];
      window.__groep = document.querySelector('.klus-groep');
      return { zwart: T.tegoed.zwart, xp: T.tegoed.xp, energie: T.bron.energie, hud: document.querySelector('[data-s="energie"]').textContent };
    });
    assert.ok(await tabNaar(page, '.klus-rij'), 'een klus is met Tab te bereiken');
    const id = await page.evaluate(() => document.activeElement.getAttribute('data-arg'));
    await page.keyboard.press('Enter');
    await page.waitForSelector('dialog.blad--klus[open]');
    // met een spel staat "Speel het spel" voorop (de knop heet dan Beginnen); kies met de pijltjes "Snel doen"
    if (await page.$('dialog.blad--klus input[name="klus-keuze"]')) {
      assert.ok(await tabNaar(page, 'dialog.blad--klus input[name="klus-keuze"]', 20), 'de keuze is met Tab te bereiken');
      await page.keyboard.press('ArrowDown');
      await page.waitForFunction(() => { const r = document.querySelector('dialog.blad--klus input[value="snel"]'); return r && r.checked; });
    }
    assert.ok(await tabNaar(page, 'dialog.blad--klus [data-actie="klus-doe"]', 20), 'Doe de klus is met Tab te bereiken');
    assert.equal((await page.evaluate(() => document.activeElement.textContent.trim())), 'Doe de klus');
    const t0 = Date.now();
    await page.keyboard.press('Enter');
    // de knop reageert in dezelfde handler
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-busy') || (document.querySelector('.uitslag') ? 'klaar' : null)) !== null, true);
    await page.waitForSelector('dialog.blad--klus .uitslag__kop');
    console.log(`# klus gedaan en uitslag in beeld na ${Date.now() - t0} ms`);
    const na = await page.evaluate(() => ({
      kop: document.querySelector('.uitslag__kop').textContent, focus: document.activeElement.className,
      zwart: T.tegoed.zwart, xp: T.tegoed.xp, energie: T.bron.energie,
      hudZwart: (OW.teller.af && OW.teller.af(), document.querySelector('[data-s="zwart"]').textContent),
      hudEnergie: document.querySelector('[data-s="energie"]').textContent,
      zelfde: window.__lijst.every((li, i) => li.isConnected && li === document.querySelectorAll('.klus-lijsten [data-vak^="klus-"]')[i]) && window.__groep.isConnected,
      tekst: document.querySelector('dialog.blad--klus .klusblad__inhoud').textContent.replace(/\s+/g, ' ')
    }));
    assert.match(na.kop, /^(Je eerste buit!|Gelukt|Schone klus!|Mislukt|Weggestuurd)$/);
    assert.match(na.focus, /uitslag__kop/, 'de focus staat op de uitslag');
    assert.ok(na.energie < voor.energie, 'energie eraf');
    assert.ok(na.xp > voor.xp, 'XP erbij');
    assert.equal(na.hudEnergie, String(na.energie), 'energie in de schil');
    assert.equal(na.hudZwart, await page.evaluate(z => OW.geld.tekst(z, { soort: 'bezit', ruimte: 'krap' }), na.zwart), 'geld in de schil');
    assert.equal(na.zelfde, true, 'de lijst is niet opnieuw opgebouwd');
    assert.match(na.tekst, /Je kans was \d+%\./);
    // de klus staat nu op wacht: in de rij een afteller, in het blad de reden in gewone woorden
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog.blad--klus', { state: 'detached' });
    await page.waitForFunction(i => /nog \d+:\d\d/.test(document.querySelector(`[data-vak="klus-${i}"]`).textContent), id);
    await page.click(`[data-vak="klus-${id}"] .klus-rij`);
    await page.waitForSelector('dialog.blad--klus[open] .klusblad__reden');
    assert.match(await page.textContent('dialog.blad--klus .klusblad__reden'), /^Deze klus kan weer over \d+:\d\d\.$/);
    assert.deepEqual(fouten, []);
    assert.deepEqual(await page.evaluate(() => OW.fouten), []);
  } finally { await context.close(); }
});

test('een klus die niet kan zegt waarom, met het tekort: te weinig energie', async () => {
  const acc = await nieuwAccount('Moe');
  const db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, timezone: 'Z' });
  try {
    const [r] = await db.query('UPDATE bron b JOIN accounts a ON a.id = b.account_id SET b.energie_w = 2, b.energie_t = UTC_TIMESTAMP(3), b.pot_w = 0 WHERE a.naam = ?', [acc.naam]);
    assert.equal(r.affectedRows, 1);
  } finally { await db.end(); }
  for (const breed of [390, 1440]) {
    const { context, page, fouten } = await open(acc, { breed });
    try {
      // Kan nu is leeg: één zin met wanneer het weer kan en een knop
      const leeg = await page.innerText('.klus-lijsten .leeg');
      assert.match(leeg.replace(/\s+/g, ' '), /Nu kun je geen klus doen Genoeg energie voor je volgende klus over \d+:\d\d\./);
      await page.click('.schakel button[data-arg="alles"]');
      await page.waitForSelector('[data-vak="klus-bedelen"] .klus-rij');
      assert.match(await page.textContent('[data-vak="klus-bedelen"]'), /5 energie nodig, je hebt 2/);
      await page.click('[data-vak="klus-bedelen"] .klus-rij');
      const blad = breed < 1024 ? 'dialog.blad--klus' : '.klusblad--vast';
      await page.waitForSelector(`${blad} .klusblad__reden`);
      assert.match((await page.textContent(`${blad} .klusblad__reden`)).trim(), /^Je hebt 2 energie en dit kost 5\. Genoeg energie over \d+:\d\d\.$/);
      assert.equal(await page.getAttribute(`${blad} [data-actie="klus-doe"]`, 'aria-disabled'), 'true');
      assert.equal(await page.getAttribute(`${blad} [data-actie="klus-doe"]`, 'aria-describedby'), 'klus-reden');
      assert.equal((await page.textContent(`${blad} a[href="/game/jij/trainen"]`)).trim(), 'Trainen en bijkomen');
      assert.deepEqual(fouten, []);
      // terug naar Kan nu voor de volgende breedte
      if (breed < 1024) { await page.keyboard.press('Escape'); await page.waitForSelector('dialog.blad--klus', { state: 'detached' }); }
      await page.click('.schakel button[data-arg="nu"]');
      await page.waitForTimeout(1200);
    } finally { await context.close(); }
  }
});

test('einde te snel (422): de uitslag staat toch in het blad, met de reden, en de schil is bijgewerkt', async () => {
  const acc = await nieuwAccount('Snel');
  const { context, page, fouten } = await open(acc, { breed: 1440 });
  try {
    // de bundel mg laadt de pagina zelf; daarna doen we alsof er voor deze klus een spel is dat meteen klaar is
    await page.waitForFunction(() => window.MG && typeof MG.klus === 'function' && typeof MG.speel === 'function');
    await page.evaluate(() => {
      MG.def = () => ({ titel: 'Proefspel' });
      MG.speel = async (id, o) => {
        const u = { ok: true, s: 1, treffers: 5, missers: 0, fouten: 0, precies: 5, duur_ms: 50, voorServer: { invoer: [], stats: {} } };
        await o.naAfloop(u);
        return u;
      };
      OW.na(false);
    });
    await page.waitForSelector('.klusblad--vast input[value="spel"]');
    const voor = await page.evaluate(() => ({ energie: T.bron.energie, xp: T.tegoed.xp }));
    assert.equal((await page.textContent('.klusblad--vast [data-actie="klus-doe"]')).trim(), 'Beginnen');
    await page.click('.klusblad--vast [data-actie="klus-doe"]');
    await page.waitForSelector('.klusblad--vast .uitslag__kop');
    const na = await page.evaluate(() => ({
      tekst: document.querySelector('.klusblad--vast .uitslag').textContent.replace(/\s+/g, ' '),
      energie: T.bron.energie, xp: T.tegoed.xp, hud: document.querySelector('[data-s="energie"]').textContent,
      fouten: OW.fouten.length
    }));
    assert.match(na.tekst, /Dit ging sneller dan kan\. Het telt als slordig gespeeld\./);
    assert.match(na.tekst, /Gespeeld: Slordig\./);
    assert.ok(na.energie < voor.energie, 'energie eraf');
    assert.ok(na.xp > voor.xp, 'XP erbij');
    assert.equal(na.hud, String(na.energie));
    assert.equal(na.fouten, 0);
    // de browser meldt het antwoord 422 zelf in de console; dat is hier de bedoeling
    assert.deepEqual(fouten.filter(f => !/status of 422/.test(f)), []);
  } finally { await context.close(); }
});
