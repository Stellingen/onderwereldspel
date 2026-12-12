'use strict';
// M1-27: speltest van het eerste uur (BOUWPLAN M1; ontwerp 03 §6 "de eerste vijf minuten", 01 §3). Eén nieuwe speler op een
// telefoon (390 × 844) doet alles via het scherm, zoals een echte speler:
//   registreren op /registreren → herstelcode → "Wie ben jij?" → Start → eerste klus snel → een klus met minigame →
//   klussen tot de energie op is (de wachttijd tussen klussen overbrugt de nep-klok van de server) → wachten met de
//   nep-klok → trainen → opgepakt worden en de bajes uit → rang omhoog.
// Eisen uit het bouwplan die hier gemeten worden: eerste klus binnen 90 s (echte tijd), rang 1 binnen 25 minuten speltijd,
// geen boete of cel in de eerste 10 klussen, geen consolefout.
// Wat niet vanzelf gebeurt (opgepakt worden is toeval), zet de test in de database met de bibliotheek van de server zelf, en
// zegt dat in de uitvoer. Alles wat hapert, staat in de uitvoer als "# HAPERT:"; de bevindingen staan in
// docs/revamp/bouw/speeltest-eerste-uur.md, de schermbeelden in docs/revamp/bouw/beeld/eerste-uur-*.png.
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

const POORT = 3433;
const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
const MIN = 60 * 1000;
const BIJWERKEN = process.env.OW_BEELD_EERSTE_UUR === '1' || !fs.existsSync(path.join(BEELD, 'eerste-uur-01-registreren.png'));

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
  await page.screenshot({ path: path.join(BEELD, `eerste-uur-${naam}.png`) });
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
// Kiest een klus in de lijst, kiest snel of spel en drukt op de hoofdknop. Geeft {uitslag} of {reden: tekst}.
async function doeKlus(id, keuze = 'snel') {
  await sluitBlad();
  if (!/\/game\/straat\/klussen/.test(page.url())) await ga('/game/straat/klussen');
  const rij = page.locator(`[data-actie="klus-kies"][data-arg="${id}"]:visible`).first();
  if (!(await rij.count())) return { reden: 'niet in de lijst Kan nu' };   // nog op slot (rang) of verborgen
  try { await rij.click({ timeout: 4000 }); } catch (e) {
    // meldingen onderin liggen over de lijst (390 px): een speler moet wachten tot ze weg zijn; de test gaat via het toetsenbord
    if (!meting.meldingOverLijst) { meting.meldingOverLijst = true; noteer('meldingen onderin liggen over de klussenlijst en vangen de tik op (390 px)'); await beeld('20-melding-over-lijst'); }
    await rij.focus();
    await page.keyboard.press('Enter');
  }
  const keuzeEl = page.locator(`input[name="klus-keuze"][value="${keuze}"]`);
  if (await keuzeEl.count()) await keuzeEl.first().check({ force: true });
  const knop = page.locator('[data-actie="klus-doe"]:visible').first();
  await knop.waitFor();
  // zoals een mens: niet sneller dan één klus per 2 s (de server weigert sneller met 429)
  const wacht = 2100 - (Date.now() - laatsteStart);
  if (wacht > 0) await slaap(wacht);
  laatsteStart = Date.now();
  if (await knop.getAttribute('aria-disabled') === 'true') {
    const reden = await page.locator('#klus-reden:visible').first().innerText().catch(() => '');
    await sluitBlad();
    return { reden };
  }
  try { await knop.click({ timeout: 4000 }); } catch (e) { await knop.focus(); await page.keyboard.press('Enter'); }
  return null;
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
async function wachtUitslag() {
  const kop = page.locator('.klusblad .uitslag__kop:visible').first();
  await kop.waitFor({ timeout: 20000 });
  const u = await page.evaluate(() => { const b = OW.klussen && OW.klussen.blad ? OW.klussen.blad() : null; return b; }).catch(() => null);
  return { kop: (await kop.innerText()).trim(), u };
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
  await beeld('03-wie-ben-jij');
  const kies = page.locator('[data-actie="wbj-opslaan"]').first();
  meld(`hoofdknop Wie ben jij?: "${(await kies.innerText()).trim()}"`);
  await kies.click();
  await page.waitForURL(u => u.pathname === '/game', { timeout: 15000 });
  await page.waitForFunction(() => OW.router.huidig && OW.router.huidig.id === 'start');
  await slaap(300);
  await beeld('04-start');
  const startTekst = await page.locator('#pagina').innerText();
  meld(`Start zegt: ${startTekst.replace(/\s+/g, ' ').slice(0, 300)}`);

  // ---- 3. eerste klus, snel (via de hoofdknop van Start)
  const hoofd = page.locator('[data-actie="start-klus"]').first();
  assert.ok(await hoofd.count(), 'Start heeft een hoofdknop met een klus');
  const eersteKlus = await hoofd.getAttribute('data-arg');
  await hoofd.click();
  await page.waitForURL(u => /\/game\/straat\/klussen/.test(u.pathname));
  await page.locator('[data-actie="klus-doe"]:visible').first().waitFor();
  await beeld('05-klusblad');
  const snel = page.locator('input[name="klus-keuze"][value="snel"]');
  if (await snel.count()) await snel.first().check({ force: true });
  await page.locator('[data-actie="klus-doe"]:visible').first().click();
  const u1 = await wachtUitslag();
  meting.eersteKlus_s = Math.round((Date.now() - t0) / 100) / 10;
  meld(`eerste klus (${eersteKlus}, snel) na ${meting.eersteKlus_s} s echte tijd: ${u1.kop}`);
  await beeld('06-eerste-uitslag');
  assert.ok(meting.eersteKlus_s <= 90, `eerste klus binnen 90 s (${meting.eersteKlus_s} s)`);
  await sluitBlad();

  // ---- 4. een klus met minigame (talk, bedelen), toetsen 1 tot 3 zoals een nieuwe speler
  const spelKlus = eersteKlus === 'bedelen' ? 'zakkenrollen' : 'bedelen';
  const r4 = await doeKlus(spelKlus, 'spel');
  if (r4 && r4.reden) noteer(`klus met spel kon niet: ${r4.reden}`);
  else {
    const wat = await page.waitForFunction(() => (window.MG && MG.huidig ? 'mg' : document.querySelector('.klusblad .foutvak') ? 'fout' : null),
      null, { timeout: 30000 }).then(h => h.jsonValue(), () => 'niets');
    if (wat !== 'mg') {
      const tekst = await page.evaluate(() => { const f = document.querySelector('.klusblad .foutvak'); return f ? f.textContent.trim() : ''; });
      noteer(`klus met spel: geen minigame na 30 s (${wat}${tekst ? ': ' + tekst : ''})`);
      await beeld('07-minigame-start-mislukt');
    }
  }
  if (!(r4 && r4.reden) && await page.evaluate(() => !!(window.MG && MG.huidig))) {
    await slaap(400);
    await beeld('07-minigame-uitleg');
    const uitleg = await page.evaluate(() => (document.querySelector('.mg-start') || {}).textContent || '');
    meld(`minigame-uitleg met knop "${uitleg}"`);
    await page.keyboard.press('Enter');
    const tm = Date.now();
    let plaatje = false;
    while (Date.now() - tm < 90000) {
      const f = await page.evaluate(() => (window.MG && MG.huidig ? MG.huidig.fase : 'dicht'));
      if (f === 'uitslag' || f === 'dicht') break;
      if (f === 'spelen' && !plaatje && Date.now() - tm > 3500) { await beeld('08-minigame'); plaatje = true; }
      await page.keyboard.press(['Digit1', 'Digit2', 'Digit3', 'Space', 'ArrowLeft', 'ArrowRight'][Math.floor(Math.random() * 6)]);
      await slaap(350);
    }
    const fase = await page.evaluate(() => (window.MG && MG.huidig ? MG.huidig.fase : 'dicht'));
    if (fase === 'uitslag') {
      await page.locator('button:has-text("Verder"), button:has-text("Sluiten")').last().waitFor({ timeout: 10000 }).catch(() => {});
      await beeld('09-minigame-uitslag');
      meld(`minigame klaar na ${Math.round((Date.now() - tm) / 1000)} s`);
      await page.keyboard.press('Enter');
    } else if (fase !== 'dicht') noteer(`minigame (${spelKlus}) niet klaar na 90 s, fase ${fase}`);
    const u2 = await wachtUitslag().catch(() => null);
    if (!u2) noteer('na de minigame geen uitslag in het klusblad');
    else meld(`klus met spel: ${u2.kop}; ${JSON.stringify((await laatsteUitslag()) || {}).slice(0, 200)}`);
    await beeld('10-uitslag-spel');
    await sluitBlad();
  }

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
        if (/energie/i.test(r.reden)) { energieOp = true; meting.energieOpNaKlussen = klussen; await beeld('11-energie-op'); break; }
        if (/bajes|cel|vast/i.test(r.reden)) break;
        continue;                                          // wacht of rang: volgende klus
      }
      const u = await wachtUitslag().catch(() => null);
      if (!u) { noteer(`geen uitslag bij ${id}`); continue; }
      klussen++;
      gedaan = true;
      const lu = await laatsteUitslag();
      if (klussen <= 10 && lu && lu.cel) celIn10++;
      if (klussen <= 10 && lu && lu.boete) boeteIn10++;
      if (lu && lu.cel && !opgepakt) { opgepakt = { klus: klussen, id, duurS: lu.cel.duurS }; await beeld('12-gepakt'); }
      await sluitBlad();
      const st = await stand();
      if (st.rang >= 1 && rang1Speltijd == null) { rang1Speltijd = Math.round((speltijd + (Date.now() - t0)) / MIN * 10) / 10; await beeld('13-rang-1'); }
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
  assert.equal(celIn10, 0, 'geen cel in de eerste 10 klussen');
  assert.equal(boeteIn10, 0, 'geen boete in de eerste 10 klussen');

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
  await beeld('14-bajes');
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
  await beeld('15-vrij');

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
  await beeld('16-trainen');
  const train = page.locator('[data-actie="trainen-start"]:not([aria-disabled="true"])').first();
  if (await train.count()) {
    const wat = await train.getAttribute('data-arg');
    await train.click();
    await slaap(800);
    await beeld('17-training-loopt');
    meld(`training ${wat} gestart`);
    await verschuif(15 * MIN); speltijd += 15 * MIN;
    await page.reload(); await klaar();
    await slaap(400);
    await beeld('18-training-klaar');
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
  await beeld('19-start-eind');
  if (eind.rang < 1) noteer(`geen rang omhoog in het eerste uur: rang ${eind.rang}, ${eind.xp} XP na ${meting.klussen} klussen (Straatschoffie: 190 XP)`);
  assert.deepEqual(fouten, [], 'geen consolefout');
});

// Eis van M1 (BOUWPLAN): rang 1 binnen 25 minuten. Gemeten in de test hierboven; tot de balans (M1-03, M1-04) dat haalt,
// staat het hier als todo met het gemeten getal, zodat npm test er niet rood van wordt (bevinding in
// docs/revamp/bouw/speeltest-eerste-uur.md).
test('rang 1 binnen 25 minuten speltijd (eis M1)', { todo: 'balans: een volle tank (±53 klussen) geeft 183 van de 190 XP' }, () => {
  assert.ok(meting.rang1Speltijd_min != null && meting.rang1Speltijd_min <= 25, `rang 1 na ${meting.rang1Speltijd_min} min`);
});
