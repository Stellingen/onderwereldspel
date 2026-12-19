'use strict';
// M1-25 in de browser: de pagina Bajes, het gezocht-blad en de controle (ontwerp 03 §3.6 en §4.10).
//  1. in de bajes zie je hoe lang nog (afteller), wanneer je vrij bent, wat borg kost (bank en advocaat) en wat je
//     intussen kunt doen; geen consolefout, geen zijwaarts scrollen op 390 en 1440 px in Nacht en Dag;
//  2. borg betalen zet je direct vrij en werkt geld en schil bij (tab Straat in plaats van Bajes, bank lager);
//  3. als de celtijd om is, ben je zonder herladen vrij;
//  4. het gezocht-blad: sterren, hitte, onderduiken met prijs; onderduiken werkt; een controle opent zelf een venster en
//     omkopen sluit hem af.
// Teksten: teksten/bajes.js en trainen.js. Staat de map public/klik/src/teksten/ (nog) niet in bundels.json, dan zet deze
// test ze achter de bundel klik (zelfde inhoud, alleen voor de test); zodra de bundel ze bevat, doet de test niets extra.
// De stand (geld, cel, hitte) zet de test in de database van de testserver met de bibliotheek van de server zelf.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const { maakDb } = require('../../server/db/pool');
const opdracht = require('../../server/lib/opdracht');
const bron = require('../../server/lib/bron');
const justitie = require('../../server/routes/justitie');

const SRC = path.join(__dirname, '..', '..', 'public', 'klik', 'src', 'teksten');
const TEKSTEN = ['bajes.js', 'trainen.js'].map(f => [f, fs.readFileSync(path.join(SRC, f), 'utf8')]);
let browser, db;

async function speler() {
  const ctx = await browser.newContext();
  const naam = `Bajes_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  const staat = await ctx.storageState();
  await ctx.close();
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  return { id, staat };
}
const server = (id, fn) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/bajes', nu: Date.now() }, fn);
const geef = (id, munt, bedrag) => server(id, o => o.boek(munt, bedrag, 'start'));
async function opsluiten(id, minuten, hitte = 50) {
  await server(id, async o => {
    const st = await bron.laad(o.c, id, o.nu);
    st.hitte.w = hitte;
    await bron.zetCel(o, st, { straf: minuten, reden: 'klus:fiets', beslag: false });
    await bron.bewaar(o.c, id, st, o.nu);
  });
}

async function open(staat, { breed = 390, thema = 'nacht', pad = '/game/bajes' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  let laden = 0;
  page.on('load', () => { laden++; });
  await page.route('**/*', async route => {
    const u = route.request().url();
    if (!u.startsWith(URL) && !u.startsWith('data:')) return route.abort();
    if (!/\/b\/(kern|klik)\.[0-9a-f]+\.js/.test(u)) return route.continue();
    const resp = await route.fetch();
    let body = await resp.text();
    // sinds de bundels per pad zijn opgesplitst staan de teksten van Trainen niet meer in de eerste bundel: elk bestand dat
    // er niet in zit, komt erachter
    for (const [f, inhoud] of TEKSTEN) if (!body.includes('teksten/' + f)) body += '\n;\n' + inhoud;
    const kop = Object.assign({}, resp.headers());
    delete kop['content-encoding']; delete kop['content-length'];
    return route.fulfill({ status: resp.status(), headers: kop, body });
  });
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.teksten && OW.teksten.bajes && OW.teksten.trainen);
  return { context, page, fouten, laden: () => laden };
}

test.before(async () => {
  browser = await chromium.launch();
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, naam: DB_NAAM }, null, { connectionLimit: 3 });
});
test.after(async () => {
  if (browser) await browser.close();
  if (db) await db.sluit();
});

test('in de bajes: hoe lang nog, wat borg kost en wat je intussen kunt doen; 390 en 1440 in Nacht en Dag', async () => {
  const { id, staat } = await speler();
  await geef(id, 'bank', 500000);
  await opsluiten(id, 8);
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open(staat, { breed, thema });
    try {
      await page.waitForSelector('.bajes__knop[data-arg="zwart"]');
      const uit = await page.evaluate(() => ({
        h1: document.querySelector('#pagina h1').textContent,
        teller: document.querySelector('.bajes__teller').textContent.trim(),
        vrij: document.querySelector('.bajes__vrij').textContent,
        reden: document.querySelector('.bajes__reden').textContent,
        bank: document.querySelector('.bajes__knop[data-arg="bank"]').textContent.replace(/\s+/g, ' ').trim(),
        zwart: document.querySelector('.bajes__knop[data-arg="zwart"]').textContent.replace(/\s+/g, ' ').trim(),
        intussen: [...document.querySelectorAll('.bajes__intussen .rij__titel')].map(x => x.textContent),
        scroll: [document.documentElement.scrollWidth, innerWidth],
        tab: document.querySelector('a[data-plek="straat"] .tabbalk__naam, a[data-plek="straat"] .zijbalk__naam').textContent
      }));
      assert.equal(uit.h1, 'Bajes');
      assert.match(uit.teller, /^\d{1,2}:\d\d$/, 'een afteller als 4:05');
      assert.match(uit.vrij, /^Vrij om \d\d:\d\d$/);
      assert.match(uit.reden, /Gepakt bij Fietsen jatten bij het station/);
      assert.match(uit.bank, /^Borg betalen: € [\d.]+ ?Van je bank$/);
      assert.match(uit.zwart, /^Via een advocaat: € [\d.]+ ?Met zwart geld/);
      assert.deepEqual(uit.intussen, ['Trainen', 'Bank', 'Uitrusting']);
      assert.equal(uit.tab, 'Bajes');
      assert.equal(uit.scroll[0], uit.scroll[1], `geen zijwaarts scrollen op ${breed} ${thema}`);
      // de afteller loopt per seconde zonder dat de pagina opnieuw tekent
      const t0 = await page.textContent('.bajes__teller');
      await page.waitForFunction(t => document.querySelector('.bajes__teller').textContent.trim() !== t, t0.trim(), { timeout: 3000 });
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('borg betalen zet je direct vrij en werkt geld en schil bij', async () => {
  const { id, staat } = await speler();
  await geef(id, 'bank', 500000);
  await opsluiten(id, 10);
  const { context, page, fouten, laden } = await open(staat, { breed: 390 });
  try {
    await page.waitForSelector('.bajes__knop[data-arg="bank"]');
    const bankVoor = await page.evaluate(() => T.tegoed.bank);
    const prijs = await page.evaluate(() => T.bron.cel.borg.bank);
    const hudVoor = await page.evaluate(() => document.querySelector('[data-s="bank"]').textContent);
    await page.click('.bajes__knop[data-arg="bank"]');
    await page.waitForSelector('text=Je bent vrij');
    const na = await page.evaluate(() => ({
      bank: T.tegoed.bank, cel: T.bron.cel, tab: document.querySelector('a[data-plek="straat"] .tabbalk__naam').textContent,
      href: document.querySelector('a[data-plek="straat"]').getAttribute('href'), melding: document.querySelector('#meldingen').textContent
    }));
    assert.equal(na.cel, null);
    assert.ok(bankVoor - na.bank >= prijs - 1000 && bankVoor - na.bank <= prijs, 'de borg is van de bank af');
    assert.equal(na.tab, 'Misdaden');
    assert.notEqual(na.href, '/game/bajes');
    assert.match(na.melding, /Borg betaald\. Je bent vrij\./);
    // het bedrag op de bank in de HUD (eenvoudronde: [data-s="bank"], één telling met Bank en Start) volgt zonder herladen
    await page.waitForFunction(v => document.querySelector('[data-s="bank"]').textContent !== v, hudVoor);
    assert.equal(laden(), 1, 'niet herladen');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('als de celtijd om is, ben je zonder herladen vrij', async () => {
  const { id, staat } = await speler();
  await opsluiten(id, 2);
  await db.q('UPDATE justitie SET cel_tot = ? WHERE account_id = ?', [new Date(Date.now() + 4000), id]);
  const { context, page, fouten, laden } = await open(staat, { breed: 1440, thema: 'dag' });
  try {
    await page.waitForSelector('.bajes__teller');
    await page.waitForSelector('text=Je bent vrij', { timeout: 12000 });
    const uit = await page.evaluate(() => ({ tab: document.querySelector('a[data-plek="straat"] .zijbalk__naam').textContent, knop: document.querySelector('#pagina .knop--hoofd').getAttribute('href') }));
    assert.equal(uit.tab, 'Misdaden');
    assert.equal(uit.knop, '/game/straat/klussen');
    // de server weet het ook: na de wekker één keer opgehaald, hitte −20 zit in T
    await page.waitForFunction(() => T.justitie && T.justitie.cel_tot === null);
    assert.equal(laden(), 1, 'niet herladen');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('gezocht-blad: sterren, hitte en onderduiken met prijs; een controle opent zelf een venster', async () => {
  const { id, staat } = await speler();
  await geef(id, 'zwart', 500000);
  await server(id, async o => { const st = await bron.laad(o.c, id, o.nu); st.hitte.w = 70; await bron.bewaar(o.c, id, st, o.nu); });
  const { context, page, fouten } = await open(staat, { breed: 390, pad: '/game' });
  try {
    await page.click('.hud__gezocht');
    await page.waitForSelector('.blad--gezocht .gezocht__duik', { timeout: 5000 });
    const blad = await page.evaluate(() => ({
      woord: document.querySelector('.gezocht__woord').textContent,
      knoppen: [...document.querySelectorAll('.gezocht__duik')].map(k => k.textContent.replace(/\s+/g, ' ').trim()),
      zakt: document.querySelector('.blad--gezocht .meter__rij').textContent + ' ' + document.querySelector('.blad--gezocht .gezocht__wacht').textContent,
      nu: (document.querySelector('.blad--gezocht .gezocht__nu') || {}).textContent || '',
      scroll: [document.documentElement.scrollWidth, innerWidth]
    }));
    assert.equal(blad.woord, '3 van 5: actief gezocht');
    assert.equal(blad.knoppen.length, 4);
    assert.match(blad.knoppen[0], /^15 minuten ?€ [\d.]+, hitte 30 lager$/);
    assert.match(blad.zakt, /Hitte 70 van 100.*1 punt per 2 minuten/);
    // speeltest eenvoud punt 28: wat de hitte nu doet, met de getallen uit de regels
    assert.match(blad.nu, /Je kans op klussen is nu \d+ punten lager\./);
    assert.equal(blad.scroll[0], blad.scroll[1]);
    await page.click('.gezocht__duik[data-arg="15"]');
    await page.waitForSelector('.blad--gezocht .chip--energie');
    assert.match(await page.textContent('.blad--gezocht .chip--energie'), /Je bent ondergedoken\. Nog 1\d:\d\d\./);
    assert.ok(await page.evaluate(() => T.justitie.ondergedoken > OW.nu()));
    await page.keyboard.press('Escape');

    // een controle (de klus zet die straks; hier de server zelf): het venster gaat vanzelf open
    await server(id, o => justitie.zetControle(o.c, id, o.nu));
    await page.evaluate(() => OW.gezocht.haal());
    await page.waitForSelector('.blad--controle .gezocht__keuze[data-arg="omkopen"]', { timeout: 5000 });
    await page.click('.blad--controle .gezocht__keuze[data-arg="omkopen"]');
    await page.waitForSelector('.blad--controle', { state: 'detached' });
    assert.equal(await page.evaluate(() => T.justitie.controle), null);
    assert.match(await page.textContent('#meldingen'), /Omgekocht voor €\s[\d.]+/);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
