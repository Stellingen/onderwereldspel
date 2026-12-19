'use strict';
// M3-08 en M3-09 in de browser: Jij › Achtergrond en kapper, kliniek en tatoeëerder.
// Eigen server op poort 3642 (OW_M3089_SPEEL_POORT) met een eigen tijdelijke database (ow_m3089s_...).
//  1. beide pagina's op 390 en 1440 in Nacht en Dag: sfeerbeeld, h1, één hoofdknop, geen zijwaarts scrollen, geen consolefout;
//  2. achtergrond kiezen na de eerste klus: de server boekt niets, de kaart zegt "Dit ben jij", de doelstrook is leeg;
//  3. bij de kapper (één model: snit, haarkleur, baard): een tik verandert de man direct (zonder verzoek, met de leeftijd van
//     je rang), de kassa toont het bedrag als "€ 250", betalen boekt
//     één keer en het personage op de server is het nieuwe.
// Met OW_BEELD=1 schrijft de test de schermbeelden naar docs/revamp/bouw/beeld/pagina-{achtergrond,uiterlijk}-{390,1440}-nacht.png.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { SOCKET, GEBRUIKER, dbEnv, geheimenEnv, tijdelijkeDb } = require('../hulp/omgeving');
const { startServer } = require('../hulp/server');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const opdracht = require('../../server/lib/opdracht');
const RANG = require('../../gedeeld/regels/rangen');
const E = require('../../gedeeld/regels/eenheden');
const Persoon = require('../../gedeeld/persoon/persoon');

const POORT = Number(process.env.OW_M3089_SPEEL_POORT || 3642);
const ROOT = path.join(__dirname, '..', '..');
const BEELD = path.join(ROOT, 'docs', 'revamp', 'bouw', 'beeld');
const BUNDELS = JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'klik', 'bundels.json'), 'utf8')));
const ERBIJ = [].filter(f => !BUNDELS.includes(`"${f}"`))
  .map(f => ({ f, tekst: fs.readFileSync(path.join(ROOT, f), 'utf8') }));
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');
let browser, db, tdb, srv, URL;

async function speler({ rang = 6, bank = 5e7, zwart = 1e6, klussen = 1, achtergrond = null, persoon = Persoon.VOORBEELDEN[2] } = {}) {
  const ctx = await browser.newContext();
  const naam = `Uit_${crypto.randomBytes(4).toString('hex')}`;
  const kop = { Origin: URL, 'X-OW': '1' };
  const r = await ctx.request.post(URL + '/api/registreer', { headers: kop, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 } });
  assert.equal(r.status(), 201, 'registreren');
  const p = await ctx.request.post(URL + '/api/persoon', { headers: kop, data: { persoon, naam_auto: true } });
  assert.equal(p.status(), 200, 'personage');
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  // ouder dan een dag: dan kost de kapper geld
  await db.q('UPDATE accounts SET gemaakt_op = ? WHERE id = ?', [new Date(Date.now() - 3 * 864e5), id]);
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/uiterlijk', nu: Date.now() }, async o => {
    if (rang) await o.boek('xp', RANG.RANGEN[rang].xp, 'start');
    if (bank) await o.boek('bank', bank, 'start');
    if (zwart) await o.boek('zwart', zwart, 'start');
  });
  for (let i = 0; i < klussen; i++) {
    await db.q("INSERT INTO klus_ticket (id, account_id, soort, ref, bron, zaad, start_op, status) VALUES (?, ?, 'klus', 'bedelen', 'klik', 1, ?, 'klaar')",
      [ulid(), id, new Date(Date.now() - 60e3)]);
  }
  const post = async (pad, data) => {
    const x = await ctx.request.post(URL + pad, { headers: kop, data: Object.assign({ opdracht: ulid() }, data) });
    return { status: x.status(), json: await x.json() };
  };
  if (achtergrond) assert.equal((await post('/api/achtergrond/kies', { achtergrond })).status, 200);
  return { id, staat: await ctx.storageState(), ctx, post };
}

async function open(staat, pad, { breed = 390, thema = 'nacht' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [], verzoeken = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  page.on('request', q => { if (q.url().includes('/api/')) verzoeken.push(q.method() + ' ' + new globalThis.URL(q.url()).pathname); });
  await page.route('**/*', async route => {
    const u = route.request().url();
    if (!u.startsWith(URL) && !u.startsWith('data:')) return route.abort();
    if (!ERBIJ.length || !/\/b\/kern\.[0-9a-f]+\.js/.test(u)) return route.continue();
    const resp = await route.fetch();
    let body = await resp.text();
    for (const x of ERBIJ) body += '\n;\n' + x.tekst;
    const k = Object.assign({}, resp.headers());
    delete k['content-encoding']; delete k['content-length'];
    return route.fulfill({ status: resp.status(), headers: k, body });
  });
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true);
  return { context, page, fouten, verzoeken };
}

async function meet(page) {
  return page.evaluate(() => ({
    h1: [...document.querySelectorAll('#pagina h1')].map(x => x.textContent.trim()),
    hoofd: document.querySelectorAll('#pagina .knop--hoofd:not([disabled])').length,
    scroll: [document.documentElement.scrollWidth, innerWidth],
    beeld: (() => { const c = document.querySelector('#pagina canvas[data-eigen]'); return c ? c.getBoundingClientRect().height : 0; })(),
    pop: (() => { const c = document.querySelector('#pagina .uit-pop'); return c ? c.getBoundingClientRect().height : 0; })()
  }));
}

test.before(async () => {
  tdb = await tijdelijkeDb('m3089s');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 3 });
  srv = await startServer({ poort: POORT, wachtMs: 90000, env: Object.assign(dbEnv(tdb.naam), geheimenEnv(), { OW_TEST: '1' }) });
  if (srv.gestopt() || !/"server luistert"/.test(srv.uitvoer())) throw new Error('server start niet: ' + srv.uitvoer().slice(-1500));
  const tot = Date.now() + 60000;
  while (!/database verbonden/.test(srv.uitvoer()) && Date.now() < tot) await new Promise(r => setTimeout(r, 100));
  URL = srv.url;
  browser = await chromium.launch();
});
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.stop();
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('achtergrond en uiterlijk op 390 en 1440 in Nacht en Dag: sfeerbeeld, h1, geen zijwaarts scrollen, geen consolefout', async () => {
  const s = await speler();
  for (const [pad, wacht] of [['/game/jij/achtergrond', '.ag-kaart [data-actie="ag-kies"]'], ['/game/jij/uiterlijk?zaak=kapper', '.ui-kassa']]) {
    for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
      const { context, page, fouten } = await open(s.staat, pad, { breed, thema });
      try {
        await page.waitForSelector(wacht);
        const m = await meet(page);
        assert.equal(m.h1.length, 1, pad);
        assert.equal(m.scroll[0], m.scroll[1], `geen zijwaarts scrollen: ${pad} ${breed} ${thema}`);
        // 19 december: het sfeerbeeld boven Uiterlijk is hooguit 120 px; Achtergrond staat in Uitrusting, met de man groot
        if (pad.includes('uiterlijk')) assert.ok(m.beeld > 80 && m.beeld <= 120, 'sfeerbeeld ' + m.beeld);
        else assert.ok(m.pop > 200, 'de man in de kast ' + m.pop);
        assert.ok(m.hoofd <= 1, 'hooguit één hoofdknop: ' + m.hoofd);
        if (pad.includes('uiterlijk')) {
          for (const z of ['kliniek', 'tatoeeerder']) {
            await page.click(`[data-actie="ui-zaak"][data-arg="${z}"]`);
            await page.waitForFunction(x => OW.uiterlijk.st.zaak === x, z);
            const n = await meet(page);
            assert.equal(n.scroll[0], n.scroll[1], `geen zijwaarts scrollen: ${z} ${breed} ${thema}`);
          }
        }
        assert.deepEqual(fouten, []);
      } finally { await context.close(); }
    }
  }
});

test('achtergrond kiezen na de eerste klus: gratis, de kaart zegt "Dit ben jij", Mo is tevreden', async () => {
  const s = await speler();
  const { context, page, fouten } = await open(s.staat, '/game/jij/achtergrond');
  try {
    await page.waitForSelector('.ag-kaart [data-actie="ag-kies"]');
    await page.evaluate(() => OW.eersteDag.vraag());
    const doel = await page.evaluate(() => OW.doel.volgend(S, T, OW.nu()));
    assert.equal(doel && doel.id, 'mo-achtergrond', 'Mo’s opdracht staat bovenaan');
    const voor = (await db.q('SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ?', [s.id]))[0].n;
    await page.click('[data-actie="ag-kies"][data-arg="koerier"]');
    await page.waitForSelector('.ag-kaart.is-jij[data-ag="koerier"]');
    const na = (await db.q('SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ?', [s.id]))[0].n;
    assert.equal(Number(na), Number(voor), 'de eerste keuze kost niets');
    const st = JSON.parse((await db.q('SELECT stand FROM spelstand WHERE account_id = ?', [s.id]))[0].stand);
    assert.equal(st.profiel.char.achtergrond, 'koerier');
    const nu = await page.evaluate(() => { const d = OW.doel.volgend(S, T, OW.nu()); return d && d.id; });
    assert.notEqual(nu, 'mo-achtergrond');
    // de browser bewaart daarna gewoon verder (rev overgenomen, geen 422 persoon)
    const b = await page.evaluate(async () => { S.profiel.bijnaam = 'x'; OW.na(); await OW.bewaar.nu(); return OW.bewaar.stats; });
    assert.ok(b);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('kapper: tik verandert de pop meteen, kassa met "€ 250"-bedrag, betalen boekt één keer', async () => {
  const rang = 6;
  const s = await speler({ rang });
  const { context, page, fouten, verzoeken } = await open(s.staat, '/game/jij/uiterlijk?zaak=kapper');
  try {
    await page.waitForFunction(() => OW.uiterlijk.st && OW.uiterlijk.st.info);
    const eigen = () => verzoeken.filter(v => v.includes('/api/uiterlijk'));
    const n0 = eigen().length;
    // één model (18 dec): de kapper doet snit, haarkleur en baard; een tik tekent de man in dezelfde taak opnieuw
    const rijen = await page.evaluate(() => [...document.querySelectorAll('.ui-groep legend')].map(l => l.textContent));
    assert.deepEqual(rijen, ['Haar', 'Haarkleur', 'Baard']);
    const r = await page.evaluate(() => {
      const c = document.querySelector('[data-pop]'), voor = c.getAttribute('data-sleutel');
      document.querySelector('[data-actie="ui-kies"][data-arg="snit|millimeter"]').click();
      return { voor, na: c.getAttribute('data-sleutel'), trap: c.getAttribute('data-trap'), man: JSON.parse(c.getAttribute('data-man')) };
    });
    assert.notEqual(r.na, r.voor, 'het beeld veranderde direct');
    assert.equal(r.man.haar.snit, 'millimeter');
    assert.equal(r.trap, String(Persoon.trapVanRang(rang)), 'de leeftijd van je rang');
    assert.equal(eigen().length, n0, 'kiezen vraagt niets aan de server: ' + verzoeken.join(', '));
    const prijs = Math.round(0.02 * E.I(rang) / 100) * 100;
    const kassa = await page.textContent('.ui-kassa__prijs');
    assert.match(kassa, /^€ \d{1,3}(\.\d{3})*$/, 'bedrag als € 250: ' + kassa);
    assert.equal(kassa.replace(/\D/g, ''), String(prijs / 100));
    await page.click('[data-actie="ui-betaal"]');
    await page.waitForFunction(() => OW.Persoon.keuzes(OW.uiterlijk.st.oud).snit === 'millimeter');
    const regels = await db.q("SELECT bedrag, munt, detail, opdracht FROM grootboek WHERE account_id = ? AND (soort = 'uiterlijk' OR soort = 'winkel_koop')", [s.id]);
    assert.equal(regels.length, 1, JSON.stringify(regels));
    assert.equal(Number(regels[0].bedrag), -prijs);
    const st = JSON.parse((await db.q('SELECT stand FROM spelstand WHERE account_id = ?', [s.id]))[0].stand);
    assert.equal(Persoon.keuzes(st.profiel.char).snit, 'millimeter');
    assert.equal(Persoon.isMan(st.profiel.char), true);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('schermbeelden (alleen met OW_BEELD=1)', { skip: !process.env.OW_BEELD }, async () => {
  const s = await speler({ achtergrond: null, persoon: Persoon.VOORBEELDEN[0] });
  for (const breed of [390, 1440]) {
    for (const [naam, pad, klaar, voor] of [
      ['achtergrond', '/game/jij/achtergrond', '.ag-kaart [data-actie="ag-kies"]', null],
      ['uiterlijk', '/game/jij/uiterlijk?zaak=kapper', '.ui-kassa', async page => {
        await page.click('[data-actie="ui-kies"][data-arg="kapsel|undercut"]');
        await page.click('[data-actie="ui-kies"][data-arg="baard|kortebaard"]');
      }]]) {
      const { context, page } = await open(s.staat, pad, { breed, thema: 'nacht' });
      try {
        await page.waitForSelector(klaar);
        if (voor) await voor(page);
        await page.waitForTimeout(400);
        // de hele pagina in één beeld: het venster zo hoog als de inhoud (fullPage knipt de vaste schil verkeerd)
        const hoog = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
        await page.setViewportSize({ width: breed, height: Math.min(6000, hoog) });
        await page.waitForTimeout(400);
        await page.screenshot({ path: path.join(BEELD, `pagina-${naam}-${breed}-nacht.png`) });
      } finally { await context.close(); }
    }
  }
});
