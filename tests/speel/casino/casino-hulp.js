'use strict';
// Hulp voor de casinotests in de browser (M4-03, M4-04, roulette). Geen testbestand zelf (eindigt niet op .test.js).
//
// - speler({rang, jaar, bevestigd, bank, zwart}): account via /api/registreer op de testserver, met rang en geld uit de
//   bibliotheek van de server; geeft {id, staat}.
// - open(browser, staat, {breed, thema, pad, cpu}): telefoon (390, DPR 3, aanraken) of computer; geeft {page, context, fouten}.
//   De browser kent de stijl van de casinobundel pas als de server hem in de opstartgegevens zet (bundels['casino.css']);
//   zolang dat nog niet zo is, zet deze hulp de url erin, uitgerekend met dezelfde bundelaar als de server. Zodra de server
//   hem zelf stuurt, doet de hulp niets extra.
// - fouten: alleen fouten van het casino (andere pakketten zijn tijdens de bouw nog in beweging); de test meldt de rest.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../../hulp/omgeving');
const { maakDb } = require('../../../server/db/pool');
const { maakBundelaar } = require('../../../server/lib/bundel');
const opdracht = require('../../../server/lib/opdracht');
const RANG = require('../../../gedeeld/regels/rangen');

let db = null;
function dbNu() {
  if (!db) db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, naam: DB_NAAM }, null, { connectionLimit: 3 });
  return db;
}
async function sluit() { if (db) { await db.sluit(); db = null; } }

const CSS_URL = maakBundelaar({ log: { let() {}, fout() {} }, comprimeer: false }).bouw().url('casino', 'css');

async function speler(browser, o = {}) {
  const { rang = 10, jaar = 1990, maand = 4, bevestigd = true, bank = 2500000, zwart = 840000 } = o;
  const ctx = await browser.newContext();
  const naam = `Cas_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', { headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand, jaar } });
  assert.equal(r.status(), 201, 'registreren');
  const staat = await ctx.storageState();
  await ctx.close();
  const d = dbNu();
  const id = Number((await d.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  const voer = fn => opdracht.voer(d, { accountId: id, sleutel: null, route: 'test/casino', nu: Date.now() }, fn);
  if (rang) await voer(x => x.boek('xp', RANG.RANGEN[rang].xp, 'start'));
  if (bank) await voer(x => x.boek('bank', bank, 'start'));
  if (zwart) await voer(x => x.boek('zwart', zwart, 'start'));
  if (bevestigd) await d.q('INSERT INTO casino_speler (account_id, bevestigd_op) VALUES (?, ?)', [id, new Date()]);
  return { id, staat, naam };
}

async function saldo(id) {
  const r = await dbNu().q('SELECT bank, zwart FROM tegoed WHERE account_id = ?', [id]);
  return Number(r[0].bank) + Number(r[0].zwart);
}
async function rondes(id) {
  return Number((await dbNu().q('SELECT COUNT(*) AS n FROM casino_ronde WHERE account_id = ?', [id]))[0].n);
}

async function open(browser, staat, o = {}) {
  const { breed = 390, thema = 'nacht', pad = '/game/casino', cpu = 0, beweging = null } = o;
  const telefoon = breed < 1024;
  const context = await browser.newContext({
    storageState: staat, viewport: { width: breed, height: telefoon ? 844 : 900 }, deviceScaleFactor: telefoon ? 3 : 1,
    isMobile: telefoon, hasTouch: telefoon, colorScheme: thema === 'dag' ? 'light' : 'dark', reducedMotion: beweging || 'no-preference'
  });
  const page = await context.newPage();
  const fouten = [], anderen = [];
  const noteer = t => (/casino|roulette|rl__|cspel|lobby/i.test(t) ? fouten : anderen).push(t);
  page.on('console', m => { if (m.type() === 'error') noteer(m.text()); });
  page.on('pageerror', e => noteer(e.message + ' ' + (e.stack || '')));
  await page.route('**/*', async route => {
    const u = route.request().url();
    if (!u.startsWith(URL) && !u.startsWith('data:')) return route.abort();
    if (route.request().resourceType() !== 'document') return route.continue();
    const resp = await route.fetch();
    let body = await resp.text();
    body = body.replace(/(<script type="application\/json" id="opstart"[^>]*>)([\s\S]*?)(<\/script>)/, (m, a, j, z) => {
      const d = JSON.parse(j);
      if (d.bundels && !d.bundels['casino.css']) d.bundels['casino.css'] = CSS_URL;
      return a + JSON.stringify(d).replace(/</g, '\\u003c') + z;
    });
    const kop = Object.assign({}, resp.headers());
    delete kop['content-encoding']; delete kop['content-length'];
    return route.fulfill({ status: resp.status(), headers: kop, body });
  });
  let cdp = null;
  if (cpu) { cdp = await context.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu }); }
  await page.goto(URL + pad, { waitUntil: 'load' });
  await page.waitForFunction(() => window.OW && OW.gestart === true);
  return { page, context, fouten, anderen, cdp, telefoon };
}

// wacht tot het spel er staat (roulette) of de lobby getekend is
const wachtSpel = page => page.waitForFunction(() => OW.casino && OW.casino.schil && OW.casino.schil.huidig() && OW.casino.schil.huidig().spel
  && document.querySelector('[data-rl="draai"]'), null, { timeout: 15000 });
const wachtLobby = page => page.waitForSelector('.lobby__raster .tegel', { timeout: 15000 });
const fase = page => page.evaluate(() => OW.casino.schil.huidig().spel._.fase());
const geenZijwaarts = page => page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);

// belasting van de machine (de eisen over beeldsnelheid gelden voor een rustige machine)
function drukte() { const os = require('node:os'); return os.loadavg().map(x => Math.round(x * 100) / 100); }

module.exports = { speler, open, saldo, rondes, wachtSpel, wachtLobby, fase, geenZijwaarts, sluit, dbNu, drukte, CSS_URL };
