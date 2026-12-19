'use strict';
// M1-27: speltest van het eerste uur (BOUWPLAN M1; ontwerp 03 §6 "de eerste vijf minuten", 01 §3). Eén nieuwe speler op een
// telefoon (390 × 844) doet alles via het scherm, zoals een echte speler:
//   registreren op /registreren → herstelcode → "Wie ben jij?" → Start → eerste klus met minigame (meteen, vanaf de
//   hoofdknop van Start) → een klus snel → klussen tot de energie op is (de wachttijd tussen klussen overbrugt de
//   nep-klok van de server) → wat kan intussen → eerste aankoop (koffie) → eerste dagdoel innen → wachten met de nep-klok →
//   opgepakt worden en de bajes uit → trainen → rang omhoog.
// Eisen die hier gemeten worden: eerste klus met spel binnen 30 s na "Wie ben jij?" (echte tijd), het geld telt zichtbaar
// op in de kop en er klinkt geluid; meldingen blokkeren nooit de klussenlijst (een tik op een melding komt bij de klus
// eronder, hooguit twee in beeld, weg na een paar seconden of na een tik elders); rang 1 binnen 25 minuten speltijd;
// geen boete of cel in de zachte start (de eerste G.BEGIN_ZACHT_TOT = 5 klussen); geen consolefout.
// Wat niet vanzelf gebeurt (opgepakt worden is toeval), zet de test in de database met de bibliotheek van de server zelf, en
// zegt dat in de uitvoer. Alles wat hapert, staat in de uitvoer als "# HAPERT:"; de bevindingen staan in
// docs/revamp/bouw/speeltest-eerste-uur.md, de schermbeelden in docs/revamp/bouw/beeld/eerste-uur2-*.png (bijwerken met
// OW_BEELD_EERSTE_UUR=1). Eigen poort: OW_POORT_UUR (standaard 3433).
//
// Laag `stromen` (alleen npm run test:alles; duurt ±12 minuten). Deze test start een EIGEN server (poort 3433, eigen database ow_uur_...) met OW_TEST_KLOK=1: de nep-klok van de server
// (server/routes/test.js) mag de gedeelde testserver op 3199 niet raken.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { tijdelijkeDb, dbEnv, geheimenEnv, SOCKET, GEBRUIKER } = require('../../hulp/omgeving');
const { startServer, wachtOp } = require('../../hulp/server');
const M = require('../../../server/db/migreer');
const { maakDb } = require('../../../server/db/pool');
const ZACHT = require('../../../gedeeld/regels/kans').G.BEGIN_ZACHT_TOT;

const POORT = +process.env.OW_POORT_UUR || 3433;
const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
const MIN = 60 * 1000;
const BIJWERKEN = process.env.OW_BEELD_EERSTE_UUR === '1' || !fs.existsSync(path.join(BEELD, 'eerste-uur2-01-registreren.png'));

let tdb, db, server, browser, context, page, URL;
let laatsteStart = 0;
const fouten = [];
const hapert = [];
const meting = {};
const noteer = (wat) => { hapert.push(wat); console.log('# HAPERT: ' + wat); };
const meld = (wat) => console.log('# ' + wat);

async function beeld(naam) {
  if (!BIJWERKEN) return;
  fs.mkdirSync(BEELD, { recursive: true });
  await page.screenshot({ path: path.join(BEELD, `eerste-uur2-${naam}.png`) });
}
const slaap = ms => new Promise(r => setTimeout(r, ms));
async function verschuif(ms) {
  const r = await page.request.post(URL + '/api/test/klok', { headers: { Origin: URL, 'X-OW': '1' }, data: { verschuif_ms: ms } });
  assert.equal(r.status(), 200, 'nep-klok');
  return (await r.json()).verschil;
}
const stand = () => page.evaluate(() => ({
  zwart: T.tegoed.zwart, bank: T.tegoed.bank, xp: T.tegoed.xp, rang: T.tegoed.rang,
  energie: T.bron && T.bron.energie, tank: T.bron && T.bron.tank, pad: location.pathname
}));
async function klaar() { await page.waitForFunction(() => window.OW && OW.gestart === true && OW.router && OW.router.huidig); }
async function ga(pad) { await page.evaluate(p => OW.ga(p), pad); await page.waitForFunction(p => location.pathname === p && OW.router.huidig, pad); }

test.before(async () => {
  tdb = await tijdelijkeDb('uur');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 2 });
  server = await startServer({ poort: POORT, env: Object.assign({ NODE_ENV: 'test', OW_TEST: '1', OW_TEST_KLOK: '1', OW_DEV: '0', OW_BETAAL: 'nep' },
    dbEnv(tdb.naam), geheimenEnv()), wachtMs: 30000 });
  URL = server.url;
  await wachtOp(async () => !server.gestopt() && (await fetch(URL + '/api/gezond').then(r => r.status === 200, () => false)), { ms: 60000, stap: 200 })
    .catch(() => { throw new Error(`eigen server niet gezond:\n${server.uitvoer().slice(-2000)}`); });
  browser = await chromium.launch();
  context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, colorScheme: 'dark' });
  page = await context.newPage();
  // een 4xx van de API (wacht, energie) is een gewoon antwoord; de browser meldt die als "Failed to load resource"
  page.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource: the server responded with a status of 4\d\d/.test(m.text())) fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', r => (r.request().url().startsWith(URL) || r.request().url().startsWith('data:') ? r.continue() : r.abort()));
});
test.after(async () => {
  if (browser) await browser.close();
  if (server) await server.stop();
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
  console.log(`# samenvatting: ${JSON.stringify(meting)}`);
  console.log(`# haperingen (${hapert.length}): ${hapert.join(' | ')}`);
});

// ---------------------------------------------------------------- klussen via het scherm
// Een klus is een kaart op Misdaden met Speel en Snel (eenvoudronde E1): één tik, de uitslag komt als banner op de kaart.
// Geeft {vorig} (de banner die er al stond) of {reden: tekst} als de kaart zegt waarom het nu niet kan.
const kaartSel = id => `[data-vak="kk-${id}"]`;
const bannerVan = id => page.evaluate(s => { const b = document.querySelector(s + ' .kk__uitslag'); return b ? b.getAttribute('data-k') : null; }, kaartSel(id));
async function doeKlus(id, keuze = 'snel') {
  // gepakt met een keuze (wegrennen of meegaan): deze speler gaat rustig mee
  const kiesNu = page.locator('[data-actie="kk-keuze"]:visible').first();
  if (!(await page.locator('dialog.blad--keuze[open]').count()) && await kiesNu.count()) await kiesNu.click();
  if (await page.locator('dialog.blad--keuze[open]').count()) {
    await page.locator('dialog.blad--keuze [data-actie="klus-vlucht-mee"]').click();
    await page.waitForFunction(() => !document.querySelector('dialog.blad--keuze[open]'), null, { timeout: 15000 });
    return { reden: 'vast: meegegaan met de politie' };
  }
  await sluitBlad();
  if (!/\/game\/straat\/klussen/.test(page.url())) await ga('/game/straat/klussen');
  const kaart = page.locator(kaartSel(id)).first();
  if (!(await kaart.count())) return { reden: 'niet op de pagina' };   // nog op slot (rang) of te oud
  const wacht = kaart.locator('.kk__wacht');
  if (await wacht.count()) return { reden: (await wacht.innerText()).replace(/\s+/g, ' ').trim() };
  if (!(await kaart.locator('.kk__snel').count())) return { reden: (await kaart.locator('.kk__knoppen').innerText()).replace(/\s+/g, ' ').trim() };
  // zoals een mens: niet sneller dan één klus per 2 s (de kaart wacht dat anders zelf af)
  const rust = 2100 - (Date.now() - laatsteStart);
  if (rust > 0) await slaap(rust);
  laatsteStart = Date.now();
  const vorig = await bannerVan(id);
  const knop = kaart.locator(keuze === 'spel' ? '.kk__speel' : '.kk__snel');
  try { await knop.click({ timeout: 4000 }); } catch (e) {
    // iets ligt over de kaart (390 px): een speler moet wachten tot het weg is; de test gaat via het toetsenbord
    if (!meting.meldingOverLijst) {
      // wat ligt er op het midden van de knop (zo weten we wat de tik opving)
      const wat = await knop.evaluate(b => {
        const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        const el = document.elementFromPoint(x, y);
        const naam = e => e ? e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '') : 'niets';
        return `${naam(el)} op ${Math.round(x)},${Math.round(y)}${el && b.contains(el) ? ' (de knop zelf)' : ''}${document.querySelector('dialog[open]') ? ', venster open: ' + naam(document.querySelector('dialog[open]')) : ''}`;
      }).catch(e => 'onbekend: ' + e.message);
      meting.meldingOverLijst = wat;
      noteer(`iets ligt over de kaarten en vangt de tik op (390 px): ${wat}`); await beeld('23-iets-over-lijst');
    }
    await knop.focus();
    await page.keyboard.press('Enter');
  }
  return { vorig };
}
async function sluitBlad() {
  for (let i = 0; i < 4; i++) {
    const open = await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return d ? d.className || 'dialog' : null; });
    if (!open) return;
    await page.keyboard.press('Escape');
    await slaap(250);
    if (i === 3) noteer(`een venster (${open}) gaat niet dicht met Escape`);
  }
}
// de nieuwe banner op de kaart (een andere dan `vorig`)
async function wachtUitslag(id, vorig = null) {
  await page.waitForFunction(([s, v]) => { const b = document.querySelector(s + ' .kk__uitslag'); return b && b.getAttribute('data-k') !== v; }, [kaartSel(id), vorig], { timeout: 20000 });
  return { kop: (await page.locator(kaartSel(id) + ' .kk__uitslag b').first().innerText()).trim() };
}
// de laatste uitslag van de server (zelfde als wat het blad toont)
const laatsteUitslag = async () => {
  const r = await db.q(`SELECT uitslag FROM klus_ticket WHERE status <> 'open' ORDER BY klaar_op DESC, id DESC LIMIT 1`);
  return r.length ? JSON.parse(r[0].uitslag) : null;
};

test('het eerste uur van een nieuwe speler', { timeout: 15 * MIN }, async () => {
  const t0 = Date.now();

  // ---- 1. registreren
  await page.goto(URL + '/registreren', { waitUntil: 'networkidle' });
  await beeld('01-registreren');
  const naam = `Uur${crypto.randomBytes(3).toString('hex')}`;
  await page.fill('#r-naam', naam);
  await page.fill('#r-ww', 'paars konijn op de fiets');
  await page.selectOption('#r-maand', '4');
  await page.fill('#r-jaar', '1996');
  await page.locator('form[data-formulier="registreren"] button[type="submit"]').click();
  await page.locator('[data-bewaard]').waitFor({ timeout: 15000 });
  await beeld('02-herstelcode');
  meting.registreren_s = Math.round((Date.now() - t0) / 100) / 10;
  await page.locator('[data-bewaard]').click();

  // ---- 2. "Wie ben jij?"
  await page.waitForURL(u => /\/game\/wie-ben-jij/.test(u.pathname), { timeout: 15000 });
  await klaar();
  await page.waitForFunction(() => { const c = document.querySelector('canvas'); return c && c.width > 1; }).catch(() => noteer('Wie ben jij?: geen pop getekend binnen de wachttijd'));
  assert.ok(await page.evaluate(() => { const d = document.querySelector('[data-s="doel-smal"]'); return !d || d.hidden; }), 'op "Wie ben jij?" staat nog geen doel in de strook');
  await beeld('03-wie-ben-jij');
  const kies = page.locator('[data-actie="wbj-opslaan"]').first();
  meld(`hoofdknop Wie ben jij?: "${(await kies.innerText()).trim()}"`);
  await slaap(1500);                                     // even rondkijken, zoals een speler (en de spelbundel laadt alvast)
  const tWbj = Date.now();
  await kies.click();
  await page.waitForURL(u => u.pathname === '/game', { timeout: 15000 });
  await page.waitForFunction(() => OW.router.huidig && OW.router.huidig.id === 'start');
  await slaap(300);
  await beeld('04-start');
  const startTekst = await page.locator('#pagina').innerText();
  meld(`Start zegt: ${startTekst.replace(/\s+/g, ' ').slice(0, 300)}`);
  assert.equal(await page.locator('[data-wijzer]').count(), 0, 'geen ballon over de groet van Start');

  // ---- 3. eerste klus: de hoofdknop van Start start meteen het spel (punt 4: binnen 30 s gespeeld, beloont, geld telt op, geluid)
  // Klus nu op Start is de kluskaart (eenvoudronde E1): Speel start het spel meteen, zonder blad ertussen
  const hoofd = page.locator('.kk__speel').first();
  assert.ok(await hoofd.count(), 'Start heeft een kaart met Speel');
  const eersteKlus = await hoofd.getAttribute('data-arg');
  const geluid0 = await page.evaluate(() => (OW.geluid && OW.geluid.stats ? OW.geluid.stats.gespeeld : 0));
  const zwart0 = (await stand()).zwart;
  await hoofd.click();
  await page.waitForFunction(() => window.MG && MG.huidig, null, { timeout: 20000 });
  meting.spelStart_s = Math.round((Date.now() - tWbj) / 100) / 10;
  meld(`eerste klus (${eersteKlus}): spel in beeld ${meting.spelStart_s} s na "Wie ben jij?"`);
  await slaap(400);
  await beeld('05-eerste-spel-uitleg');
  await page.keyboard.press('Enter');                    // Start in de uitleg van het spel
  const tSpel = Date.now();
  let plaatje = false;
  while (Date.now() - tSpel < 60000) {
    const f = await page.evaluate(() => (window.MG && MG.huidig ? MG.huidig.fase : 'dicht'));
    if (f === 'uitslag' || f === 'dicht') break;
    if (f === 'spelen' && !plaatje && Date.now() - tSpel > 2500) { await beeld('06-eerste-spel'); plaatje = true; }
    await page.keyboard.press(['Digit1', 'Digit2', 'Digit3', 'Space'][Math.floor(Math.random() * 4)]);
    await slaap(300);
  }
  if (await page.evaluate(() => !!(window.MG && MG.huidig && MG.huidig.fase === 'uitslag'))) {
    await slaap(300);
    await beeld('07-eerste-spel-uitslag');
    await page.keyboard.press('Enter');                  // Verder
  }
  // het geld in de kop telt zichtbaar op zodra het spel dicht is
  const telt = page.evaluate(() => new Promise(r => {
    const el = document.querySelector('[data-s="zwart"]'), t0 = performance.now();
    (function kijk() { if (el.classList.contains('is-telt')) return r(true); if (performance.now() - t0 > 4000) return r(false); requestAnimationFrame(kijk); })();
  }));
  const u1 = await wachtUitslag(eersteKlus);
  meting.eersteKlus_s = Math.round((Date.now() - tWbj) / 100) / 10;
  const geteld = await telt;
  const zwart1 = (await stand()).zwart;
  const geluid1 = await page.evaluate(() => (OW.geluid && OW.geluid.stats ? OW.geluid.stats.gespeeld : 0));
  meld(`eerste klus gespeeld na ${meting.eersteKlus_s} s: ${u1.kop}; contant ${zwart0} → ${zwart1}, kop telde: ${geteld}, geluiden ${geluid0} → ${geluid1}`);
  await slaap(600);
  await beeld('08-eerste-uitslag');
  assert.ok(meting.eersteKlus_s <= 30, `eerste klus met spel binnen 30 s na "Wie ben jij?" (${meting.eersteKlus_s} s)`);
  if (zwart1 > zwart0) assert.ok(geteld, 'het geld in de kop telt zichtbaar op');
  else noteer(`eerste klus leverde niets op (${u1.kop})`);
  assert.ok(geluid1 > geluid0, 'de eerste klus heeft geluid');
  await sluitBlad();
  // de eerste keer dat het doel verandert, wijst één ballon naar de doelstrook; een tik elders haalt hem weg, voorgoed
  const wijzer = await page.locator('[data-wijzer]').first().waitFor({ timeout: 4000 }).then(() => true, () => false);
  if (wijzer) {
    await beeld('09-wijzer-doelstrook');
    await page.touchscreen.tap(4, 520);                  // de rand van het scherm: niets eronder
    assert.equal(await page.locator('[data-wijzer]').count(), 0, 'de ballon gaat weg bij een tik elders');
  } else noteer('na de eerste klus wees niets naar de doelstrook');

  // ---- 4. een klus snel (zonder spel)
  const snelKlus = eersteKlus === 'zakkenrollen' ? 'winkeldief' : 'zakkenrollen';
  const r4 = await doeKlus(snelKlus, 'snel');
  if (r4 && r4.reden) noteer(`snelle klus kon niet: ${r4.reden}`);
  else {
    const u2 = await wachtUitslag(snelKlus, r4.vorig).catch(() => null);
    if (!u2) noteer('na de snelle klus geen uitslag op de kaart');
    else meld(`klus snel: ${u2.kop}`);
    await beeld('10-uitslag-snel');
    await sluitBlad();
  }

  // ---- 4b. meldingen blokkeren de kaarten nooit (punt 1)
  await ga('/game/straat/klussen');
  await page.evaluate(() => {
    OW.meld({ soort: 'winst', titel: 'Dagdoel gehaald', tekst: 'Probeer een klus die je nog nooit hebt gedaan', actie: { tekst: 'Ophalen', naam: 'test-niets' } });
    OW.meld({ soort: 'winst', titel: 'Gelukt: € 39 buit', tekst: 'Bedelen bij Centraal, 5 XP erbij' });
    OW.meld({ soort: 'info', titel: 'Een derde melding', tekst: 'duwt de oudste weg' });
  });
  await slaap(450);
  const inBeeld = await page.locator('.melding:not(.is-weg)').count();
  assert.ok(inBeeld >= 1 && inBeeld <= 2, `hooguit twee meldingen in beeld (${inBeeld})`);
  // meldingen staan in de HUD (schil, eenvoudronde E3), nooit over de kaarten
  const mb = await page.locator('.melding:not(.is-weg)').first().boundingBox();
  const kaartTop = await page.evaluate(() => Math.min(...[...document.querySelectorAll('.kk')].map(k => k.getBoundingClientRect().top)));
  await beeld('11-meldingen-over-lijst');
  meld(`melding van ${Math.round(mb.y)} tot ${Math.round(mb.y + mb.height)} px, eerste kaart vanaf ${Math.round(kaartTop)} px`);
  assert.ok(mb.y + mb.height <= kaartTop + 1, 'de melding ligt niet over de kaarten');
  const kn = await page.locator('.kk__naam').first().boundingBox();
  await page.touchscreen.tap(kn.x + 10, kn.y + kn.height / 2);
  await slaap(300);
  assert.equal(await page.locator('.melding:not(.is-weg)').count(), 0, 'na een tik op de kaarten zijn de meldingen weg');
  await page.evaluate(() => OW.meld({ soort: 'winst', titel: 'Gaat vanzelf weg' }));
  await slaap(5200);
  assert.equal(await page.locator('.melding:not(.is-weg)').count(), 0, 'een melding gaat na een paar seconden vanzelf weg');
  await page.evaluate(() => window.scrollTo(0, 0));

  // ---- 5. klussen tot de energie op is; de wachttijd tussen klussen overbrugt de nep-klok
  const lijst = ['bedelen', 'zakkenrollen', 'winkeldief', 'fiets', 'pakketjes', 'tikkie'];
  let klussen = 2, celIn10 = 0, boeteIn10 = 0, rang1Speltijd = null, energieOp = false, opgepakt = null;
  let speltijd = 0;
  const s0 = await stand();
  meld(`stand na 2 klussen: ${JSON.stringify(s0)}`);
  for (let ronde = 0; ronde < 80 && !energieOp; ronde++) {
    let gedaan = false;
    for (const id of lijst) {
      const r = await doeKlus(id, 'snel');
      if (r && r.reden) {
        if (/energie/i.test(r.reden)) { energieOp = true; meting.energieOpNaKlussen = klussen; await beeld('12-energie-op-lijst'); break; }
        if (/bajes|cel|vast|vrij over/i.test(r.reden)) break;
        continue;                                          // wacht of rang: volgende klus
      }
      const u = await wachtUitslag(id, r.vorig).catch(() => null);
      if (!u) { noteer(`geen uitslag bij ${id}`); continue; }
      klussen++;
      gedaan = true;
      const lu = await laatsteUitslag();
      if (klussen <= ZACHT && lu && lu.cel) celIn10++;
      if (klussen <= ZACHT && lu && lu.boete) boeteIn10++;
      if (lu && lu.cel && !opgepakt) { opgepakt = { klus: klussen, id, duurS: lu.cel.duurS }; await beeld('15-gepakt'); }
      await sluitBlad();
      const st = await stand();
      if (st.rang >= 1 && rang1Speltijd == null) { rang1Speltijd = Math.round((speltijd + (Date.now() - t0)) / MIN * 10) / 10; await beeld('16-rang-1'); }
      if (opgepakt) break;
    }
    if (opgepakt || energieOp) break;
    if (!gedaan) { await verschuif(MIN + 2000); speltijd += MIN + 2000; await page.reload(); await klaar(); }
  }
  meting.klussen = klussen;
  meting.celIn10 = celIn10;
  meting.boeteIn10 = boeteIn10;
  meting.rang1Speltijd_min = rang1Speltijd;
  meting.opgepakt = opgepakt;
  meld(`na ${klussen} klussen: ${JSON.stringify(await stand())}`);
  assert.equal(celIn10, 0, `geen cel in de eerste ${ZACHT} klussen (zachte start)`);
  assert.equal(boeteIn10, 0, `geen boete in de eerste ${ZACHT} klussen (zachte start)`);

  // ---- 5b. energie op: Start zegt wanneer het weer kan en wat je intussen kunt doen; eerste aankoop en eerste dagdoel
  if (energieOp) {
    await ga('/game');
    await slaap(400);
    await beeld('12-energie-op-start');
    // Klus nu zegt wanneer het weer kan (knop Bijkomen), Klaar voor je wat je intussen kunt doen (hooguit drie regels)
    await page.waitForSelector('.start-nu .klusnu--niet', { timeout: 10000 });
    const intussen = await page.locator('.start-klaar .klaar a').count();
    meld(`energie op, Start: ${(await page.locator('.start-nu').innerText()).replace(/\s+/g, ' ').slice(0, 200)} | ${(await page.locator('.start-klaar').innerText()).replace(/\s+/g, ' ').slice(0, 200)}`);
    assert.ok(intussen >= 2, 'bij energie op zegt Start wat je intussen kunt doen');
    await page.locator('.start-klaar a[href="/game/jij/trainen"]').first().click();
    await page.waitForFunction(() => location.pathname === '/game/jij/trainen');
    const koffie = page.locator('[data-actie="trainen-kikker"][data-arg="koffie"]').first();
    await koffie.waitFor({ timeout: 10000 }).catch(() => {});
    if (await koffie.count() && await koffie.getAttribute('aria-disabled') !== 'true') {
      const e0 = (await stand()).energie;
      await koffie.scrollIntoViewIfNeeded();
      await koffie.click();
      await page.waitForFunction(e => T.bron && T.bron.energie > e, e0, { timeout: 10000 }).catch(() => noteer('koffie gekocht maar geen energie erbij'));
      meting.eersteAankoop = 'koffie';
      await slaap(300);
      await beeld('13-eerste-aankoop');
      meld(`eerste aankoop: koffie, energie ${e0} → ${(await stand()).energie}`);
    } else noteer('bij energie op kan de speler geen koffie kopen');
    // de dagdoelen staan achter de chip Doelen op Start (vanaf klus 6), op Jij › Doelen
    await ga('/game/jij/doelen');
    await slaap(400);
    const ophalen = page.locator('[data-actie="doel-ophalen"]').first();
    if (await ophalen.count()) {
      const z0 = (await stand()).zwart, b0 = (await stand()).bank;
      await ophalen.scrollIntoViewIfNeeded();
      await ophalen.click();
      await page.waitForFunction(([z, b]) => T.tegoed.zwart > z || T.tegoed.bank > b, [z0, b0], { timeout: 10000 }).catch(() => noteer('dagdoel ophalen gaf niets'));
      meting.eersteDoel = true;
      await slaap(400);
      await beeld('14-eerste-doel');
      meld(`eerste dagdoel geïnd: contant ${z0} → ${(await stand()).zwart}, bank ${b0} → ${(await stand()).bank}`);
    } else noteer('na een volle tank is er nog geen dagdoel om op te halen');
  }

  // ---- 6. opgepakt worden en de bajes uit
  if (!opgepakt) {
    meld('niet vanzelf opgepakt; de test zet 4 minuten cel met de bibliotheek van de server');
    const opdracht = require('../../../server/lib/opdracht');
    const bron = require('../../../server/lib/bron');
    const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
    const nu = (await (await page.request.get(URL + '/api/test/klok')).json()).nu;
    await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/uur', nu }, async o => {
      const st = await bron.laad(o.c, id, nu);
      await bron.zetCel(o, st, { straf: 4, reden: 'klus:winkeldief', beslag: false });
      await bron.bewaar(o.c, id, st, nu);
    });
    await page.reload(); await klaar();
  }
  await ga('/game/bajes');
  await slaap(400);
  await beeld('17-bajes');
  const bajesTekst = (await page.locator('#pagina').innerText()).replace(/\s+/g, ' ');
  meld(`bajes: ${bajesTekst.slice(0, 300)}`);
  let vrij = false;
  for (const via of ['bank', 'zwart']) {
    const borg = page.locator(`[data-actie="bajes-borg"][data-arg="${via}"]`);
    if (await borg.count() && await borg.getAttribute('aria-disabled') !== 'true') {
      await borg.click();
      meld(`borg betaald (${via})`);
      meting.borg = via;
      vrij = true;
      break;
    }
    if (via === 'bank') noteer('borg van de bank kan niet: een nieuwe speler heeft alleen zwart geld (nog niets op de bank)');
  }
  if (!vrij) {
    const tot = await page.evaluate(() => (T.bron && T.bron.cel && T.bron.cel.tot) || 0);
    const nu = (await (await page.request.get(URL + '/api/test/klok')).json()).nu;
    const ms = Math.max(0, tot - nu) + 2000;
    noteer(`ook borg met zwart geld kan niet; de speler wacht ${Math.round(ms / 1000)} s cel uit`);
    await verschuif(ms); speltijd += ms;
    await page.reload(); await klaar();
  }
  await page.waitForFunction(() => !(T.bron && T.bron.cel), null, { timeout: 20000 }).catch(() => noteer('na borg of wachten nog steeds in de cel'));
  await slaap(300);
  await beeld('18-vrij');

  // ---- 7. wachten met de nep-klok tot de energie terug is
  await verschuif(45 * MIN); speltijd += 45 * MIN;
  await page.reload(); await klaar();
  const naWachten = await stand();
  meld(`na 45 minuten wachten: energie ${naWachten.energie} van ${naWachten.tank}`);
  meting.energieNa45min = naWachten.energie;

  // ---- 8. trainen (kan vanaf Straatschoffie, rang 1)
  if ((await stand()).rang < 1) noteer('trainen kan pas vanaf Straatschoffie; die rang is na een volle tank nog niet gehaald');
  await ga('/game/jij/trainen');
  await slaap(400);
  await beeld('19-trainen');
  const train = page.locator('[data-actie="trainen-start"]:not([aria-disabled="true"])').first();
  if (await train.count()) {
    const wat = await train.getAttribute('data-arg');
    await train.click();
    await slaap(800);
    await beeld('20-training-loopt');
    meld(`training ${wat} gestart`);
    await verschuif(15 * MIN); speltijd += 15 * MIN;
    await page.reload(); await klaar();
    await slaap(400);
    await beeld('21-training-klaar');
    const tr = await (await page.request.get(URL + '/api/training')).json();
    meld(`training na 15 min: ${JSON.stringify(tr).slice(0, 300)}`);
  } else {
    const reden = (await page.locator('#pagina').innerText()).replace(/\s+/g, ' ').slice(0, 200);
    noteer(`trainen kan niet: ${reden}`);
  }

  // ---- 9. rang omhoog
  const eind = await stand();
  meting.eind = eind;
  meting.speltijd_min = Math.round((speltijd + (Date.now() - t0)) / MIN);
  meld(`eind: ${JSON.stringify(eind)}, speltijd ${meting.speltijd_min} min`);
  await ga('/game');
  await slaap(400);
  await beeld('22-start-eind');
  if (eind.rang < 1) noteer(`geen rang omhoog in het eerste uur: rang ${eind.rang}, ${eind.xp} XP na ${meting.klussen} klussen (Straatschoffie: 90 XP)`);
  assert.deepEqual(fouten, [], 'geen consolefout');
});

// Eis van M1 (BOUWPLAN): rang 1 binnen 25 minuten speltijd. Sinds de balans van 12 december (de eerste rangen sneller)
// gehaald: 8,9 minuten in de run van 12 december op 390 px.
test('rang 1 binnen 25 minuten speltijd (eis M1)', () => {
  assert.ok(meting.rang1Speltijd_min != null && meting.rang1Speltijd_min <= 25, `rang 1 na ${meting.rang1Speltijd_min} min`);
});
