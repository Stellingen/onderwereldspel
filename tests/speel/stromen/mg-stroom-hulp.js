'use strict';
// Hulp voor de stroomtests van de spellen van M2-MG groep 5 in het spel (bajes, slag, trainen, opdracht). Geen testbestand.
// Elke stroomtest start een EIGEN server (poort 5250 tot 5259, eigen database ow_<voor>_...) met OW_TEST_KLOK=1: de klok van
// de server schuift mee met de speeltijd, want de browser speelt op een nep-klok (page.clock) zodat de bots precies kunnen
// drukken. De bots komen uit tests/speel/mg/mg-groep5-hulp.js (perfect: elke ronde precies; niets: nooit drukken).
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { tijdelijkeDb, dbEnv, geheimenEnv, SOCKET, GEBRUIKER } = require('../../hulp/omgeving');
const { startServer, wachtOp } = require('../../hulp/server');
const { geefPersoon } = require('../../hulp/persoon');
const M = require('../../../server/db/migreer');
const { maakDb } = require('../../../server/db/pool');
const RANG = require('../../../gedeeld/regels/rangen');
const G = require('../mg/mg-groep5-hulp');
const H = G.H;

const slaap = ms => new Promise(r => setTimeout(r, ms));

async function omgeving(poort, voor) {
  const tdb = await tijdelijkeDb(voor);
  await M.migreer(tdb.pool);
  const db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 3 });
  const server = await startServer({ poort, env: Object.assign({ NODE_ENV: 'test', OW_TEST: '1', OW_TEST_KLOK: '1', OW_DEV: '0', OW_BETAAL: 'nep' },
    dbEnv(tdb.naam), geheimenEnv()), wachtMs: 60000 });
  const URL = server.url;
  await wachtOp(async () => !server.gestopt() && (await fetch(URL + '/api/gezond').then(r => r.status === 200, () => false)), { ms: 60000, stap: 250 })
    .catch(() => { throw new Error(`eigen server niet gezond:\n${server.uitvoer().slice(-2000)}`); });
  const browser = await chromium.launch();
  return {
    URL, db, tdb, server, browser,
    async weg() {
      await browser.close().catch(() => {});
      await server.stop();
      await db.sluit();
      await tdb.weg();
    }
  };
}

// klok van de server vooruit (alleen met OW_TEST_KLOK); geeft het totale verschil
async function verschuif(URL, ms) {
  const r = await fetch(URL + '/api/test/klok', { method: 'POST', headers: { Origin: URL, 'X-OW': '1', 'content-type': 'application/json' },
    body: JSON.stringify({ verschuif_ms: Math.round(ms) }) });
  assert.equal(r.status, 200, 'nep-klok van de server');
  return (await r.json()).verschil;
}
async function serverNu(URL) { return Number((await fetch(URL + '/api/gezond')).headers.get('x-ow-tijd')) || Date.now(); }

async function speler(o, { voor = 'St', xp = 0 } = {}) {
  const ctx = await o.browser.newContext();
  const naam = `${voor}_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(o.URL + '/api/registreer', { headers: { Origin: o.URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 } });
  assert.equal(r.status(), 201, 'registreren');
  await geefPersoon(ctx.request, o.URL);
  const staat = await ctx.storageState();
  await ctx.close();
  const id = Number((await o.db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  if (xp) await o.db.q('UPDATE tegoed SET xp = ?, rang = ? WHERE account_id = ?', [xp, RANG.stand(xp).rang, id]);
  return { id, staat, naam };
}

// een pagina openen op een telefoon (390 × 844) met de nep-klok; geeft {context, page, fouten}
async function open(o, staat, pad) {
  const context = await o.browser.newContext({ storageState: staat, viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', r => (r.request().url().startsWith(o.URL) || r.request().url().startsWith('data:') ? r.continue() : r.abort()));
  await page.clock.install();
  await naar(page, o.URL + pad);
  return { context, page, fouten };
}
async function naar(page, url) {
  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  await H.tot(page, () => window.OW && OW.gestart === true && OW.router && OW.router.huidig, null, 60000);
}

// wacht tot de pagina het spel opende (uitleg, personage klaar)
async function wachtUitleg(page, ms = 30000) {
  await H.tot(page, () => window.MG && MG.huidig && MG.huidig.klaar && MG.huidig.fase === 'uitleg', null, ms);
}
// Start in de uitleg, 3-2-1 op de nep-klok; daarna draait alles op de nep-klok tot het eindscherm
async function begin(page) {
  await wachtUitleg(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 50);
  await page.keyboard.press('Enter');
  await H.spoel(page, 2000);
  await page.clock.runFor(1000 + 32);
  assert.equal(await page.evaluate(() => MG.huidig.fase), 'spelen');
}
// het eindscherm: wacht tot de server antwoordde (Verder kan weer), lees de zin, druk Verder en laat de klok weer lopen
async function eind(page) {
  await H.tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag', null, 30000);
  for (let i = 0; i < 400; i++) {
    const k = await page.evaluate(() => { const b = document.querySelector('.mg-klaar'); return b ? !b.disabled : false; });
    if (k) break;
    await page.clock.runFor(50);
    await slaap(25);
  }
  const zin = await page.evaluate(() => document.querySelector('.mg-eind').innerText.replace(/\s+/g, ' '));
  await page.click('.mg-klaar');
  await H.tot(page, () => !window.MG || !MG.bezig);
  await page.clock.resume();
  return zin;
}
// speelt als de bot `perfect` (elke ronde precies, met de toets), `mens` (zoals perfect, maar bij de slag en het duel elke ronde
// een andere, snelle mensenreactie van 200 tot 290 ms: de server telt een vaste reactie als script, A2-9) of `niets`
const GELIJK_REACTIE = [195, 205, 193, 204, 196, 195];
async function speel(page, id, bot) {
  await begin(page);
  if (bot === 'niets') {
    // in stukjes, met even echte tijd ertussen: een spel dat per ronde iets van de server haalt (slag) moet dat kunnen
    for (let t = 0; t < 60000; t += 200) {
      if (await page.evaluate(() => !MG.huidig || MG.huidig.fase !== 'spelen')) break;
      await page.clock.runFor(200);
      await slaap(10);
    }
  } else {
    const gedaan = new Set();
    for (let i = 0; i < 2000; i++) {
      const st = await page.evaluate(() => (MG.huidig && MG.huidig.fase === 'spelen' ? MG.huidig.staat() : null));
      if (!st || st.fase === 'klaar') break;
      const d = G.doel(id, st);
      const sl = d ? (d.sleutel || `${st.ronde}|${d.actie}`) : null;
      if (!d || gedaan.has(sl)) { await page.clock.runFor(40); await slaap(5); continue; }
      gedaan.add(sl);
      // mens: elke ronde een andere snelle reactie, 190 tot 290 ms (hertest punt 6); gelijk: steeds 193 tot 205 ms, zoals een automatische tik
      if (bot === 'mens' && id === 'slag' && typeof st.signaal === 'number') d.t = st.signaal + 190 + Math.floor(Math.random() * 101);
      if (bot === 'gelijk' && id === 'slag' && typeof st.signaal === 'number') d.t = st.signaal + GELIJK_REACTIE[(st.ronde || 0) % GELIJK_REACTIE.length];
      const ts = await page.evaluate(t => Math.round(MG.huidig.naarPerf(t) + MG.huidig.correctie('toets')), d.t);
      await H.druk(page, ts, { code: d.actie === 'kies' ? 'Digit' + (d.waarde + 1) : 'Space' });
    }
  }
  return eind(page);
}
// Overslaan in de uitleg
async function overslaan(page) {
  await wachtUitleg(page);
  await page.click('.mg-paneel .mg-knop:not(.mg-start)');
  await H.tot(page, () => !window.MG || !MG.bezig);
}

module.exports = { G, H, omgeving, verschuif, serverNu, speler, open, naar, begin, eind, speel, overslaan, wachtUitleg, slaap };
