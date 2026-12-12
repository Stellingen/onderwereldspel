'use strict';
// Speltest carjacken van begin tot eind (Straat › Auto’s, server/routes/autos.js, gedeeld/mg/carjack.js). Eén speler op
// een telefoon (390 × 844) doet alles via het scherm:
//   1. een aanpak kiezen (wat het is en wat het vraagt), het spel spelen met de bot `perfect`: de server rekent de invoer na,
//      de score telt mee in de kans en de uitslag toont de auto die je hebt (of waarom niet);
//   2. de bot `niets`: score 0, kansVoor − 15;
//   3. verversen midden in het spel: de poging staat bovenaan met Speel verder (zelfde ticket en zaad, uitslag gespeeld) of
//      Laat maar (de overslaan-uitkomst);
//   4. Overslaan in het spel en Snel zonder spel: de overslaan-uitkomst;
//   5. weglopen (pagina dicht, 16 minuten later terug): de poging telt als weggelopen, met de overslaan-uitkomst;
//   6. geen consolefout, geen zijwaarts scrollen; een schermbeeld van de keuze en van de uitslag in de kladmap (OW_BEELD_MAP).
// De spellen lopen op de nep-klok van Playwright; de server meet de speelduur met zijn eigen klok, die de test met de
// nep-klok van de server (OW_TEST_KLOK, routes/test.js) vooruit zet zodra het spel loopt.
// Eigen server op een vrije poort (OW_STROOM_POORT, standaard 5371) met een eigen database; of OW_STROOM_URL (een server met
// OW_TEST=1 en OW_TEST_KLOK=1 die al draait).
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const { tijdelijkeDb, dbEnv, geheimenEnv, SOCKET, GEBRUIKER } = require('../../hulp/omgeving');
const { startServer, wachtOp } = require('../../hulp/server');
const persoonHulp = require('../../hulp/persoon');
const H = require('../mg/mg-klus-hulp');
const RANG = require('../../../gedeeld/regels/rangen');
const CJ = require('../../../gedeeld/mg/carjack');
const M = require('../../../server/db/migreer');

const POORT = Number(process.env.OW_STROOM_POORT) || 5371;
const BEELD = process.env.OW_BEELD_MAP || null;
let tdb, db, server, browser, URL, dbNaam;

const slaap = ms => new Promise(r => setTimeout(r, ms));
async function verschuif(page, ms) {
  const r = await page.request.post(URL + '/api/test/klok', { headers: { Origin: URL, 'X-OW': '1' }, data: { verschuif_ms: ms } });
  assert.equal(r.status(), 200, 'nep-klok van de server');
}

test.before(async () => {
  if (process.env.OW_STROOM_URL) {
    URL = process.env.OW_STROOM_URL;
    dbNaam = process.env.OW_STROOM_DB;
  } else {
    tdb = await tijdelijkeDb('cjstroom');
    await M.migreer(tdb.pool);
    dbNaam = tdb.naam;
    server = await startServer({ poort: POORT, env: Object.assign({ NODE_ENV: 'test', OW_TEST: '1', OW_TEST_KLOK: '1', OW_DEV: '0', OW_BETAAL: 'nep' },
      dbEnv(tdb.naam), geheimenEnv()), wachtMs: 60000 });
    URL = server.url;
    await wachtOp(async () => !server.gestopt() && /"database verbonden"/.test(server.uitvoer()) &&
      (await fetch(URL + '/api/gezond').then(r => r.status === 200, () => false)), { ms: 90000, stap: 250 })
      .catch(() => { throw new Error(`eigen server niet gezond:\n${server.uitvoer().slice(-2000)}`); });
  }
  db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: dbNaam, timezone: 'Z' });
  browser = await chromium.launch();
});
test.after(async () => {
  if (browser) await browser.close();
  if (db) await db.end();
  if (server) await server.stop();
  if (tdb) await tdb.weg();
});

// een speler op Sjacheraar of hoger, met een personage, op een telefoon; de nep-klok staat klaar voor de spellen
async function speler(rang = 5) {
  const ctx = await browser.newContext();
  const naam = `Cj_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', { headers: { Origin: URL, 'X-OW': '1' },
    data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 } });
  assert.equal(r.status(), 201, 'registreren');
  await persoonHulp.geefPersoon(ctx.request, URL);
  const staat = await ctx.storageState();
  await ctx.close();
  const [[a]] = await db.query('SELECT id FROM accounts WHERE naam = ?', [naam]);
  await db.query('UPDATE tegoed SET xp = ?, rang = ? WHERE account_id = ?', [RANG.RANGEN[rang].xp, rang, a.id]);
  return { id: a.id, staat };
}
async function open(sp) {
  const context = await browser.newContext({ storageState: sp.staat, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, colorScheme: 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource: the server responded with a status of 4\d\d/.test(m.text())) fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.clock.install();
  await naarAutos(page);
  return { context, page, fouten };
}
async function naarAutos(page) {
  await page.goto(URL + '/game/straat/autos', { waitUntil: 'load', timeout: 90000 });
  await H.tot(page, () => window.OW && OW.gestart === true && OW.router && OW.router.huidig, null, 60000);
  await page.clock.runFor(200);
  await H.tot(page, () => !!document.querySelector('.aanpak__optie, .auto-open'), null, 30000);
  // de bundel mg laadt in de achtergrond
  await H.tot(page, () => window.MG && MG.def && !!MG.def('carjack-tank'), null, 60000);
}
async function kies(page, aanpak) {
  await page.click(`.aanpak__optie[data-arg="${aanpak}"]`);
  assert.equal(await page.getAttribute(`.aanpak__optie[data-arg="${aanpak}"]`, 'aria-checked'), 'true');
  assert.match(await page.textContent('#aanpak-uitleg'), /^\S+\. .+(Timing|Snel reageren|Goed kijken): .+\.$/s);
}
// het spel openen en starten (uitleg → Enter → 3-2-1 → spelen); daarna de klok van de server voorbij de minDuur
async function startSpel(page, knop = '[data-actie="auto-speel"]') {
  await page.click(knop);
  await H.tot(page, () => window.MG && MG.huidig && MG.huidig.klaar && MG.huidig.fase === 'uitleg', null, 60000).catch(async e => {
    const x = await page.evaluate(() => ({ huidig: !!(window.MG && MG.huidig), fase: window.MG && MG.huidig && MG.huidig.fase, klaar: window.MG && MG.huidig && MG.huidig.klaar,
      reden: (document.querySelector('#auto-reden') || {}).textContent, meld: [...document.querySelectorAll('[role=status], .melding, .toast')].map(m => m.textContent).join(' | ').slice(0, 300) }));
    throw new Error(e.message + ' ' + JSON.stringify(x));
  });
  // tijdens het spel staat de klok van de pagina stil en loopt alleen met runFor: elk beeld 16 ms, geen sprongen (dan blijft
  // de correctie van het raamwerk, de mediane beeldtijd, gelijk) en een druk valt precies op het geplande tijdstip
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);
  await page.keyboard.press('Enter');
  await page.clock.runFor(3000 + 32);
  assert.equal(await page.evaluate(() => MG.huidig.fase), 'spelen');
  await verschuif(page, 40 * 1000);
}
// het plan voor de volgende ronde (zoals tests/speel/mg/carjack.test.js)
async function plan(page, vorige) {
  for (let i = 0; i < 600; i++) {
    const p = await page.evaluate(v => {
      const h = MG.huidig;
      if (!h || h.fase !== 'spelen') return { klaar: true };
      const st = h.staat();
      if (st.ronde === v || st.fase === 'klaar') return null;
      if (st.fase !== 'ronde') return null;
      const doel = st.doel != null ? st.doel : st.teken != null ? st.teken + 30 : st.begin + 400;
      return { ts: Math.round(h.naarPerf(doel) + h.correctie('toets')), ronde: st.ronde, rondes: st.rondes,
        keus: st.plek != null && st.teken != null ? st.plek : st.goed != null ? st.goed : null };
    }, vorige);
    if (p) return p;
    await page.clock.runFor(32);
  }
  throw new Error('geen nieuwe ronde');
}
async function speelPerfect(page, aanpak, totRonde = Infinity) {
  const V = CJ.VARIANTEN[aanpak];
  let vorige = -1;
  for (;;) {
    const p = await plan(page, vorige);
    if (p.klaar) break;
    if (p.ronde >= totRonde) return;
    const metKeus = V.soort === 'keuze' || V.plekken;
    const rest = p.ts - await page.evaluate(() => performance.now());
    if (rest > 0) await page.clock.runFor(rest);
    await page.keyboard.press(metKeus ? 'Digit' + (p.keus + 1) : 'Space');
    await page.clock.runFor(16);
    vorige = p.ronde;
    if (p.ronde + 1 >= p.rondes) break;
  }
}
// tot het eindscherm er is en de server geantwoord heeft (Verder is dan weer aan); dan Verder
async function sluitEind(page) {
  for (let i = 0; i < 1200; i++) {
    const f = await page.evaluate(() => (MG.huidig ? MG.huidig.fase : 'dicht'));
    if (f !== 'spelen') break;
    await page.clock.runFor(50);
  }
  for (let i = 0; i < 600 && !await page.evaluate(() => { const k = document.querySelector('.mg-klaar'); return !!(k && !k.disabled); }); i++) {
    await page.clock.runFor(50);
    await slaap(20);
  }
  await page.clock.resume();
  const tekst = await page.evaluate(() => ({ score: document.querySelector('.mg-eind__getal').firstChild.textContent,
    zin: document.querySelector('.mg-eind p').textContent }));
  await page.keyboard.press('Enter');
  await H.tot(page, () => !window.MG.bezig && !!document.querySelector('.auto-uitslag'), null, 30000);
  return tekst;
}
async function uitslagKaart(page) {
  return page.evaluate(() => ({ kop: document.querySelector('.auto-uitslag .uitslag__kop').textContent,
    regels: [...document.querySelectorAll('.auto-uitslag .uitslag__regels li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()),
    heler: !!document.querySelector('.auto-uitslag [data-actie="auto-heler-nu"]'), canvas: !!document.querySelector('.auto-uitslag canvas') }));
}
async function laatstePoging(id) {
  const [r] = await db.query('SELECT * FROM auto_poging WHERE account_id = ? ORDER BY id DESC LIMIT 1', [id]);
  const u = typeof r[0].uitslag === 'string' ? JSON.parse(r[0].uitslag) : r[0].uitslag;
  return Object.assign({ id: String(r[0].id), gelukt: r[0].gelukt }, u);
}
async function geenZijscroll(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), 'geen zijwaarts scrollen');
}
async function beeld(page, naam) {
  if (!BEELD) return;
  fs.mkdirSync(BEELD, { recursive: true });
  await page.screenshot({ path: path.join(BEELD, `carjack-${naam}.png`), fullPage: true });
}
async function volgendePoging(page, id) {
  // opgepakt worden is toeval: de test haalt je uit de cel (in de database) en zegt dat in de uitvoer
  const [[j]] = await db.query('SELECT cel_tot FROM justitie WHERE account_id = ?', [id]);
  if (j && j.cel_tot) { console.log('# opgepakt: de test zet de speler weer vrij'); await db.query('UPDATE justitie SET cel_tot = NULL, cel_sinds = NULL WHERE account_id = ?', [id]); }
  await verschuif(page, 6 * 60 * 1000);                  // de wachttijd van 5 minuten voorbij
  await naarAutos(page);
}

test('perfect en niets, per aanpak: de server rekent na, de score telt in de kans, de uitslag toont de auto', async () => {
  const sp = await speler(6);
  const { context, page, fouten } = await open(sp);
  try {
    // de zes aanpakken met wat het is en wat het vraagt
    const opties = await page.evaluate(() => [...document.querySelectorAll('.aanpak__optie')].map(b => ({ id: b.dataset.arg, tekst: b.innerText.replace(/\s+/g, ' ') })));
    assert.deepEqual(opties.map(o => o.id), ['tank', 'bezorger', 'licht', 'garage', 'tik', 'oprit']);
    for (const o of opties) assert.match(o.tekst, /^\S+ (Timing|Snel reageren|Goed kijken)$/, o.tekst);
    assert.match(await page.textContent('#aanpak-uitleg'), /^Pomp\. .+\.\s*Snel reageren: .+\.$/);
    await geenZijscroll(page);
    await beeld(page, 'keuze');
    // pijltjes binnen de groep
    await page.focus('.aanpak__optie[data-arg="tank"]');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.arg), 'bezorger');
    const kansVoor = await page.evaluate(() => fetch('/api/autos').then(r => r.json()).then(a => a.kans));
    let autos = 0;
    for (const [aanpak, bot] of [['licht', 'perfect'], ['bezorger', 'perfect'], ['oprit', 'perfect'], ['tank', 'niets']]) {
      await kies(page, aanpak);
      assert.match(await page.textContent('[data-actie="auto-speel"]'), new RegExp('Steel bij '));
      await startSpel(page);
      if (bot === 'perfect') await speelPerfect(page, aanpak);
      const eind = await sluitEind(page);
      const p = await laatstePoging(sp.id);
      assert.equal(p.aanpak, aanpak);
      assert.equal(p.telt, 'gespeeld', `${aanpak}: ${JSON.stringify(p)}`);
      const kaart = await uitslagKaart(page);
      if (bot === 'perfect') {
        assert.ok(p.s >= 0.9, `${aanpak} perfect: s ${p.s} eind ${JSON.stringify(eind)}`);
        assert.equal(Number(eind.score), Math.round(p.s * 100), 'het eindscherm toont de score van de server');
        assert.equal(p.kans, Math.round(Math.min(0.95, p.kansVoor + 0.3 * (p.s - 0.5)) * 1000) / 1000, `${aanpak}: kans ${p.kans} kansVoor ${p.kansVoor}`);
        assert.match(kaart.regels[kaart.regels.length - 1], /gespeeld \((9\d|100) van 100\)\. Je kans was \d+% \(zonder spel \d+%\)\.$/);
      } else {
        assert.equal(p.s, 0);
        assert.equal(eind.score, '0');
        assert.equal(p.kans, Math.round(Math.max(0.05, p.kansVoor - 0.15) * 1000) / 1000);
        assert.match(kaart.regels[kaart.regels.length - 1], /\(0 van 100\)/);
      }
      assert.ok(p.kansVoor <= kansVoor);
      if (p.gelukt) {
        autos++;
        assert.equal(kaart.kop, 'Gelukt');
        assert.ok(kaart.canvas && kaart.heler, 'de auto staat in beeld met de heler');
        assert.match(kaart.regels[0], /^Een .+, staat \d+%\.$/);
        assert.match(eind.zin, /Gelukt: de .+ staat in je garage\./);
        if (autos === 1) await beeld(page, 'uitslag');
      } else assert.match(kaart.kop, /^(Mislukt|Gepakt!)$/);
      await geenZijscroll(page);
      await volgendePoging(page, sp.id);
    }
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('verversen midden in het spel: Speel verder (zelfde ticket en zaad) of Laat maar; weglopen telt als overgeslagen', async () => {
  const sp = await speler(5);
  let { context, page, fouten } = await open(sp);
  try {
    await kies(page, 'garage');
    await startSpel(page);
    await speelPerfect(page, 'garage', 1);              // één ronde, dan verversen
    const voor = await laatstePoging(sp.id);
    assert.equal(voor.status, 'open');
    await page.reload({ waitUntil: 'load' });
    await page.clock.resume();                          // het spel had de klok stilgezet
    await H.tot(page, () => window.OW && OW.gestart === true, null, 60000);
    await page.clock.runFor(200);
    await H.tot(page, () => !!document.querySelector('.auto-open'), null, 30000);
    await H.tot(page, () => window.MG && MG.def && !!MG.def('carjack-garage'), null, 60000);
    assert.match(await page.textContent('.auto-open'), /Je poging bij garage loopt nog\..*Speel verder.*Laat maar/s);
    assert.equal(await page.$('[data-actie="auto-speel"]'), null, 'geen nieuwe poging zolang deze open staat');
    await beeld(page, 'open');
    await startSpel(page, '[data-actie="auto-verder"]');
    assert.equal(await page.evaluate(() => MG.huidig.zaad), Number(voor.zaad), 'hetzelfde zaad');
    await speelPerfect(page, 'garage');
    await sluitEind(page);
    const na = await laatstePoging(sp.id);
    assert.deepEqual([na.id, na.telt], [voor.id, 'gespeeld']);
    assert.ok(na.s >= 0.9, String(na.s));
    // nog eens, nu Laat maar
    await volgendePoging(page, sp.id);
    await kies(page, 'tik');
    await startSpel(page);
    await page.reload({ waitUntil: 'load' });
    await page.clock.resume();                          // het spel had de klok stilgezet
    await H.tot(page, () => window.OW && OW.gestart === true, null, 60000);
    await page.clock.runFor(200);
    await H.tot(page, () => !!document.querySelector('.auto-open'), null, 30000);
    await page.click('[data-actie="auto-laat"]');
    await H.tot(page, () => !!document.querySelector('.auto-uitslag'), null, 30000);
    const laat = await laatstePoging(sp.id);
    assert.deepEqual([laat.telt, laat.overslaan, laat.kans], ['overgeslagen', true, Math.round((laat.kansVoor - 0.06) * 1000) / 1000]);
    assert.match((await uitslagKaart(page)).regels.pop(), /^Zonder spel\. Je kans was \d+%\.$/);
    // weglopen: midden in het spel de pagina dicht, 16 minuten later terug
    await volgendePoging(page, sp.id);
    await kies(page, 'oprit');
    await startSpel(page);
    const weg = await laatstePoging(sp.id);
    assert.deepEqual(fouten, []);
    await context.close();
    ({ context, page, fouten } = await open(sp));
    await verschuif(page, 16 * 60 * 1000);
    await naarAutos(page);
    assert.equal(await page.$('.auto-open'), null, 'na 15 minuten is de poging afgerond');
    const p = await laatstePoging(sp.id);
    assert.deepEqual([p.id, p.telt, p.overslaan], [weg.id, 'weggelopen', true]);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('Overslaan in het spel en Snel zonder spel geven de overslaan-uitkomst', async () => {
  const sp = await speler(5);
  const { context, page, fouten } = await open(sp);
  try {
    await kies(page, 'tank');
    await page.click('[data-actie="auto-speel"]');
    await H.tot(page, () => window.MG && MG.huidig && MG.huidig.klaar && MG.huidig.fase === 'uitleg', null, 60000);
    await page.evaluate(() => [...document.querySelectorAll('.mg-paneel button')].find(b => b.textContent === 'Overslaan').click());
    await H.tot(page, () => !window.MG.bezig && !!document.querySelector('.auto-uitslag'), null, 30000).catch(async e => {
      throw new Error(e.message + ' ' + JSON.stringify(await page.evaluate(() => ({ bezig: window.MG && MG.bezig, html: (document.querySelector('#auto-p-stelen') || {}).innerText }))));
    });
    let p = await laatstePoging(sp.id);
    assert.deepEqual([p.telt, p.overslaan, p.aanpak], ['overgeslagen', true, 'tank']);
    await volgendePoging(page, sp.id);
    await page.click('[data-actie="auto-stelen"]');
    await H.tot(page, () => !!document.querySelector('.auto-uitslag'), null, 30000);
    p = await laatstePoging(sp.id);
    assert.deepEqual([p.telt, p.overslaan], ['overgeslagen', true]);
    assert.equal(p.kans, Math.round((p.kansVoor - 0.06) * 1000) / 1000);
    // de wachttijd staat er nu, en beide knoppen zeggen waarom ze niet kunnen
    assert.match(await page.textContent('#auto-reden'), /^Weer proberen over \d+:\d\d\.$/);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
void slaap;
