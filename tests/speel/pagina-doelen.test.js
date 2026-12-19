'use strict';
// M2-22 in de browser: dagdoelen, reeks, extra XP, contracten, gebeurtenissen en seizoen in beeld
// (ui/doelen.js, paginas/jij-doelen.js; ontwerp 01 §2.1 en §9.7, 03 §3.4 en §7).
// Eigen server op poort 3222 met een eigen tijdelijke database (ow_dl_...), niet de gedeelde testserver.
//  1. Jij › Doelen op 390 en 1440 in Nacht en Dag: drie dagdoelen, reeks met vrije dagen, extra XP, contracten,
//     gebeurtenissen, 50 treden; afteller tot de dagwissel om 05:00; geen zijwaarts scrollen, geen consolefout;
//  2. de chip Doelen op Start telt mee direct na een klus (zonder herladen) en het volgende doel in de HUD kent de dagdoelen;
//  3. ophalen: in dezelfde frame het nieuwe beeld met de animatie, geld-erbij klinkt, bank en melding van de server;
//     bij minder beweging geen animatie;
//  4. ruilen, focus en een fout van de server in gewone woorden (het beeld valt terug);
//  5. extra XP aanzetten geeft meteen een afteller van 30 minuten; contracten kiezen, volgen en ophalen;
//  6. seizoenstreden ophalen; de pagina zegt dat het pad voor iedereen gelijk is.
// Met OW_DOELEN_BEELD=<map> bewaart test 1 schermbeelden (pagina-doelen-390-nacht.png en -1440-dag.png) in die map.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const net = require('node:net');
const { chromium } = require('playwright');
const { SOCKET, GEBRUIKER, dbEnv, geheimenEnv, tijdelijkeDb } = require('../hulp/omgeving');
const { startServer } = require('../hulp/server');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const opdracht = require('../../server/lib/opdracht');
const RANG = require('../../gedeeld/regels/rangen');
const TIJD = require('../../gedeeld/tijd');
const D = require('../../gedeeld/data/doelen');
const Persoon = require('../../gedeeld/persoon/persoon');

const POORT = 3222;
const BEELD = process.env.OW_DOELEN_BEELD || '';
let browser, db, tdb, srv, URL;

const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');
const vrij = poort => new Promise(r => { const s = net.connect(poort, '127.0.0.1'); s.once('connect', () => { s.destroy(); r(false); }); s.once('error', () => r(true)); });

async function speler({ rang = 4, bank = 2e6, zwart = 5e5 } = {}) {
  const ctx = await browser.newContext();
  const naam = `Doel_${crypto.randomBytes(4).toString('hex')}`;
  const kop = { Origin: URL, 'X-OW': '1' };
  const r = await ctx.request.post(URL + '/api/registreer', { headers: kop, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 } });
  assert.equal(r.status(), 201, 'registreren');
  const p = await ctx.request.post(URL + '/api/persoon', { headers: kop, data: { persoon: Persoon.VOORBEELDEN[2], naam_auto: true } });
  assert.equal(p.status(), 200, 'personage');
  const staat = await ctx.storageState();
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/doelen', nu: Date.now() }, async o => {
    if (rang) await o.boek('xp', RANG.RANGEN[rang].xp, 'start');
    if (bank) await o.boek('bank', bank, 'start');
    if (zwart) await o.boek('zwart', zwart, 'start');
  });
  const post = async (pad, data) => {
    const x = await ctx.request.post(URL + pad, { headers: kop, data: Object.assign({ opdracht: ulid() }, data) });
    return { status: x.status(), json: await x.json() };
  };
  const get = async pad => (await ctx.request.get(URL + pad)).json();
  await get('/api/doelen');                       // doelen van vandaag trekken
  return { id, naam, staat, ctx, post, get };
}

// een speler met wat geschiedenis: reeks van 5 dagen, één doel gehaald, punten in het seizoen, gebeurtenissen
async function vulAan(s) {
  const vandaag = TIJD.dag(Date.now());
  for (let i = 1; i <= 5; i++) {
    const dag = D.plusDagen(vandaag, -i), t = new Date(Date.now() - i * TIJD.DAG);
    await db.q(`INSERT IGNORE INTO doel (account_id, dag, vak, doel_id, n, van, tot, af_op, af_dag, opgehaald_op) VALUES (?, ?, 1, 'klus_n', 8, ?, ?, ?, ?, ?)`,
      [s.id, dag, t, new Date(t.getTime() + TIJD.DAG), t, dag, t]);
  }
  // vak 1: Perfect of 6 klussen (de andere weg telt elke klus); vak 3 gehaald
  await db.q("UPDATE doel SET doel_id = 'klus_schoon', n = 2, alt_n = 6 WHERE account_id = ? AND dag = ? AND vak = 1", [s.id, vandaag]);
  await db.q('UPDATE doel SET af_op = ?, af_dag = ? WHERE account_id = ? AND dag = ? AND vak = 3', [new Date(), vandaag, s.id, vandaag]);
  await db.q('INSERT INTO seizoen_punt (account_id, bron, seizoen, punten, basis, t) VALUES (?, ?, ?, ?, ?, ?)',
    [s.id, 'test:' + s.id, D.seizoen(Date.now()).nr, 430, 430, new Date()]);
  const nu = Date.now();
  for (const [ref, soort, deel, start] of [[`t${s.id}:1`, 'razzia', 'rdam', nu - 3600e3], [`t${s.id}:2`, 'feestavond', 'utr', nu + 2 * 3600e3]]) {
    await db.q(`INSERT IGNORE INTO gebeurtenis (ref, soort, deel, aangekondigd_op, start_op, eind_op, effect, gepland_op) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [ref, soort, deel, new Date(start - 6 * 3600e3), new Date(start), new Date(start + 4 * 3600e3), '{}', new Date()]);
  }
  await db.q("INSERT IGNORE INTO boost (account_id, sleutel, bron, gekregen_op) VALUES (?, 'reeks:test', 'reeks', ?)", [s.id, new Date()]);
}

async function open(staat, { breed = 390, thema = 'nacht', pad = '/game/jij/doelen', beweging } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark', reducedMotion: beweging === 'weinig' ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.router.huidig);
  if (thema === 'dag') await page.evaluate(() => document.documentElement.setAttribute('data-thema', 'dag'));
  if (pad === '/game/jij/doelen') await page.waitForFunction(() => OW.doelen.st.d && OW.doelen.st.c && OW.doelen.st.s && OW.doelen.st.g && document.querySelector('.pad .trede'));
  // geluid opnemen
  await page.evaluate(() => { window.__klank = []; const o = OW.geluid.speel; OW.geluid.speel = (n, x) => { window.__klank.push(n); return o.call(OW.geluid, n, x); }; });
  return { context, page, fouten };
}

test.before(async () => {
  assert.ok(await vrij(POORT), `poort ${POORT} is bezet`);
  tdb = await tijdelijkeDb('dl');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 3 });
  srv = await startServer({ poort: POORT, env: Object.assign(dbEnv(tdb.naam), geheimenEnv(), { OW_TEST: '1' }), wachtMs: 90000 });
  assert.ok(/"server luistert"/.test(srv.uitvoer()), 'server start niet: ' + srv.uitvoer().slice(-2000));
  URL = srv.url;
  browser = await chromium.launch();
});
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.stop();
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('Jij › Doelen op 390 en 1440 in Nacht en Dag: alle onderdelen, afteller tot 05:00, geen zijwaarts scrollen', async () => {
  const s = await speler();
  await vulAan(s);
  for (const [breed, thema] of [[390, 'nacht'], [1440, 'dag'], [390, 'dag'], [1440, 'nacht']]) {
    const { context, page, fouten } = await open(s.staat, { breed, thema });
    try {
      await page.waitForTimeout(300);
      const uit = await page.evaluate(() => {
        const p = document.getElementById('pagina');
        const tekst = p.innerText;
        return {
          titel: document.title, h1: [...p.querySelectorAll('h1')].map(x => x.textContent),
          vandaag: p.querySelectorAll('[data-vak="dg-dag"] .doelen:not(.doelen--eerder) > .doel').length,
          ophalen: [...p.querySelectorAll('[data-actie="doel-ophalen"]')].length,
          reeks: p.querySelector('.reeks__getal b').textContent, vrij: p.querySelectorAll('.reeks__vrijdag').length,
          extra: !!p.querySelector('[data-actie="doel-extra"]'),
          aanbod: p.querySelectorAll('.doelen--aanbod > .contract').length,
          gebeurt: p.querySelectorAll('.gebeurt').length, bezig: p.querySelectorAll('.gebeurt.is-bezig').length,
          treden: p.querySelectorAll('.pad .trede').length, klaar: p.querySelectorAll('.pad .trede.is-klaar').length,
          wissel: +(p.querySelector('[data-vak="dg-wissel"] [data-tot]') || {}).getAttribute('data-tot'),
          verwacht: OW.tijd.volgendeWissel(OW.nu()),
          scroll: [document.documentElement.scrollWidth, innerWidth],
          streep: /\s[–—-]\s/.test(tekst), gelijk: /Eén pad voor iedereen/.test(p.textContent), fout: OW.fouten.length,
          kop: getComputedStyle(p.querySelector('h1')).textTransform, hoogte: document.documentElement.scrollHeight,
          meer: !document.getElementById('dg-meer').hidden
        };
      });
      assert.equal(uit.titel, 'Doelen · Onderwereld');
      assert.deepEqual(uit.h1, ['Doelen']);
      assert.equal(uit.vandaag, 3, 'drie dagdoelen van vandaag');
      assert.equal(uit.ophalen, 1, 'het gehaalde doel heeft Ophalen');
      assert.equal(uit.reeks, '6', 'reeks: 5 dagen plus vandaag');
      assert.equal(uit.vrij, 2, 'twee vrije dagen in beeld');
      assert.ok(uit.extra, 'extra XP uit de reeks kan aan');
      assert.equal(uit.aanbod, 5, 'vijf contracten in het aanbod');
      assert.ok(uit.gebeurt >= 2, 'gebeurtenissen: ' + uit.gebeurt); assert.ok(uit.bezig >= 1, 'een bezig');
      assert.equal(uit.treden, 50); assert.equal(uit.klaar, 7, '430 punten = 7 treden');
      assert.equal(uit.wissel, uit.verwacht, 'afteller tot de dagwissel om 05:00');
      assert.ok(uit.scroll[0] <= uit.scroll[1], `zijwaarts scrollen op ${breed} ${thema}: ${uit.scroll}`);
      assert.equal(uit.streep, false, 'geen gedachtestreepjes');
      assert.ok(uit.gelijk, 'het seizoenspad is gelijk voor iedereen');
      // speeltest eenvoud punt 13: de grote kop in kapitalen, kort op de telefoon, de rest achter één knop (computer: open)
      assert.equal(uit.kop, 'uppercase');
      if (breed === 390) assert.ok(uit.hoogte < 2000, `Doelen op de telefoon ${uit.hoogte} px`);
      assert.equal(uit.meer, breed >= 1024, 'de rest open op de computer, dicht op de telefoon');
      assert.equal(uit.fout, 0); assert.deepEqual(fouten, []);
      if (BEELD && ((breed === 390 && thema === 'nacht') || (breed === 1440 && thema === 'dag'))) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: path.join(BEELD, `pagina-doelen-${breed}-${thema}.png`), fullPage: true });
      }
    } finally { await context.close(); }
  }
});

test('Start: de chip Doelen telt mee direct na een klus; de HUD kent het dagdoel', async () => {
  const s = await speler({ rang: 0 });
  const vandaag = TIJD.dag(Date.now());
  await db.q("UPDATE doel SET doel_id = 'klus_schoon', n = 2, alt_n = 1 WHERE account_id = ? AND dag = ? AND vak = 1", [s.id, vandaag]);
  const { context, page, fouten } = await open(s.staat, { pad: '/game' });
  try {
    await page.waitForFunction(() => OW.router.huidig.id === 'start' && document.querySelector('.rangblok__doelen'));
    // de chip staat er pas na de eerste vijf klussen
    await page.evaluate(() => { OW.klussen.lokaal.klusNr = 9; OW.na(false); });
    await page.waitForFunction(() => /^Doelen 0\/3$/.test(document.querySelector('.rangblok__doelen').textContent.trim()));
    const voor = await page.evaluate(() => ({ href: document.querySelector('.rangblok__doelen').getAttribute('href'),
      hoofd: [...document.querySelectorAll('#pagina .knop--hoofd')].filter(k => k.getClientRects().length).length, doelblok: !!document.querySelector('.doelblok') }));
    assert.equal(voor.href, '/game/jij/doelen');
    assert.equal(voor.doelblok, false, 'geen blok Dagdoelen meer op Start');
    assert.ok(voor.hoofd <= 1, 'de chip voegt geen hoofdknop toe');
    // een klus (snel doen), zoals de klussenpagina hem doet: het doel van één klus is gehaald
    const klus = await page.evaluate(() => OW.api.post('/api/klus/overslaan', { klus: 'bedelen', bron: 'klik' }).then(a => !!a.uitslag, e => String(e && (e.code || e.message))));
    assert.equal(klus, true, 'de klus is gedaan');
    const t0 = Date.now();
    // (de klus zet het klusnummer van de server terug op 2; houd hem voor deze test boven de vijf)
    await page.waitForFunction(() => {
      if (OW.klussen.lokaal.klusNr <= 5) { OW.klussen.lokaal.klusNr = 9; OW.na(false); }
      return /^Doelen [1-3]\/3\b/.test(document.querySelector('.rangblok__doelen').textContent.trim());
    }, null, { timeout: 5000 }).catch(async e => { throw new Error(e.message + ' ' + await page.evaluate(() => JSON.stringify([OW.doelen.stand(), document.querySelector('.rangblok__doelen').textContent, OW.klussen.lokaal.klusNr]))); });
    assert.ok(Date.now() - t0 < 5000);
    if (BEELD) await page.locator('.rangblok').screenshot({ path: path.join(BEELD, 'doelchip-start-390.png') });
    // een doel bijna af: de HUD noemt het
    await db.q("UPDATE doel SET doel_id = 'klus_schoon', n = 2, alt_n = 1 WHERE account_id = ? AND dag = ? AND vak = 2", [s.id, vandaag]);
    await page.evaluate(() => OW.doelen.haal('d'));
    const hud = await page.evaluate(() => OW.doelen.hud());
    assert.ok(hud && hud.naar === '/game/jij/doelen' && hud.voortgang >= 0.6, `HUD: ${JSON.stringify(hud)}`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('ophalen: meteen beeld en geluid, dan bank en melding; bij minder beweging geen animatie', async () => {
  const s = await speler();
  const vandaag = TIJD.dag(Date.now());
  await db.q('UPDATE doel SET af_op = ?, af_dag = ? WHERE account_id = ? AND dag = ? AND vak IN (2, 3)', [new Date(), vandaag, s.id, vandaag]);
  const { context, page, fouten } = await open(s.staat);
  try {
    const bank0 = await page.evaluate(() => T.tegoed.bank);
    const knop = page.locator('.doel[data-k$=":2"] [data-actie="doel-ophalen"]');
    const direct = await knop.evaluate(k => new Promise(r => {
      k.click();
      const busy = k.getAttribute('aria-busy');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const rij = document.querySelector('.doel[data-k$=":2"]');
        r({ busy, binnen: rij.classList.contains('is-binnen'), innen: rij.classList.contains('is-innen'),
          munten: getComputedStyle(rij.querySelector('.doel-munten')).display, klank: window.__klank.slice() });
      }));
    }));
    assert.equal(direct.busy, 'true', 'de knop reageert in dezelfde handler');
    assert.ok(direct.binnen && direct.innen, 'in de volgende frame staat het doel als opgehaald, met de animatie');
    assert.equal(direct.munten, 'block');
    assert.ok(direct.klank.includes('geld-erbij'), 'geld-erbij klinkt');
    await page.waitForFunction(() => OW.doelen.st.d.doelen.find(x => x.vak === 2).opgehaald === true);
    // speeltest eenvoud punt 13: de feestbanner van een klus met het bedrag (OW.uitslagLos), geen toast
    await page.waitForFunction(() => /Opgehaald: €\s?[\d.]+ op je bank/.test((document.querySelector('.los-uitslag') || {}).textContent || ''));
    const rij = await db.q('SELECT opgehaald_op FROM doel WHERE account_id = ? AND dag = ? AND vak = 2', [s.id, vandaag]);
    assert.ok(rij[0].opgehaald_op, 'opgehaald in de database');
    const bank = await page.evaluate(() => T.tegoed.bank);
    assert.ok(bank > bank0, 'bank uit het antwoord van de server');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
  // minder beweging
  const r2 = await open(s.staat, { beweging: 'weinig' });
  try {
    const d = await r2.page.locator('.doel[data-k$=":3"] [data-actie="doel-ophalen"]').evaluate(k => new Promise(r => {
      k.click();
      requestAnimationFrame(() => requestAnimationFrame(() => r(getComputedStyle(document.querySelector('.doel[data-k$=":3"] .doel-munten')).display)));
    }));
    assert.equal(d, 'none', 'geen munten bij minder beweging');
    await r2.page.waitForFunction(() => OW.doelen.st.d.doelen.find(x => x.vak === 3).opgehaald === true);
  } finally { await r2.context.close(); }
});

test('ruilen, focus en een fout van de server in gewone woorden', async () => {
  const s = await speler();
  const { context, page, fouten } = await open(s.staat);
  try {
    // eerst een fout: de server zegt nee, het beeld valt terug en de melding zegt waarom
    await page.route('**/api/doelen/ruil', r => r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ fout: 'Je hebt vandaag al geruild.', code: 'ruil_op' }) }));
    await page.click('.doel[data-k$=":3"] [data-actie="doel-ruil"]');
    await page.waitForFunction(() => /Je hebt vandaag al geruild\./.test(document.getElementById('meldingen').textContent));
    assert.equal(await page.locator('.doel[data-k$=":3"]').evaluate(x => x.classList.contains('is-ruilt')), false, 'beeld valt terug');
    await page.unroute('**/api/doelen/ruil');
    // echt ruilen
    const oud = await page.evaluate(() => OW.doelen.st.d.doelen.find(x => x.vak === 3).id);
    await page.click('.doel[data-k$=":3"] [data-actie="doel-ruil"]');
    await page.waitForFunction(o => OW.doelen.st.d.doelen.find(x => x.vak === 3).id !== o && OW.doelen.st.d.ruil.gedaan === 1, oud);
    assert.equal(await page.locator('[data-actie="doel-ruil"]').count(), 0, 'gratis: één keer ruilen per dag');
    assert.match(await page.textContent('[data-vak="dg-focus"]'), /Ruilen kan na de dagwissel weer\./);
    // focus: achter de knop met de rest (speeltest eenvoud punt 13)
    if (await page.isHidden('#dg-meer')) await page.click('[data-actie="dg-meer"]');
    await page.click('[data-actie="doel-focus"][data-arg="training"]');
    assert.equal(await page.getAttribute('[data-actie="doel-focus"][data-arg="training"]', 'aria-pressed'), 'true', 'meteen gekozen');
    await page.waitForFunction(() => OW.doelen.st.d.focus === 'training');
    const f = await db.q('SELECT focus FROM doel_speler WHERE account_id = ?', [s.id]);
    assert.equal(f[0].focus, 'training');
    assert.deepEqual(fouten.filter(x => !/409/.test(x)), []);
  } finally { await context.close(); }
});

test('extra XP aanzetten, contracten kiezen en ophalen, seizoenstreden ophalen', async () => {
  const s = await speler();
  await vulAan(s);
  const { context, page, fouten } = await open(s.staat, { breed: 1440 });
  try {
    // extra XP: meteen een afteller van 30 minuten
    await page.click('[data-actie="doel-extra"]');
    await page.waitForSelector('.extra--aan [data-tot]', { timeout: 500 });
    const tot = +(await page.getAttribute('.extra--aan [data-tot]', 'data-tot'));
    const nu = await page.evaluate(() => OW.nu());
    assert.ok(Math.abs(tot - nu - 30 * 60e3) < 5000, 'afteller van 30 minuten');
    await page.waitForFunction(() => OW.doelen.st.d.boost.actief);
    const b = await db.q('SELECT start_op FROM boost WHERE account_id = ? AND start_op IS NOT NULL', [s.id]);
    assert.equal(b.length, 1, 'aangezet op de server');

    // contracten: drie kiezen
    for (let i = 0; i < 3; i++) {
      const nr = await page.getAttribute('.doelen--aanbod [data-actie="contract-kies"]', 'data-arg');
      await page.click(`.doelen--aanbod [data-actie="contract-kies"][data-arg="${nr}"]`);
      await page.waitForFunction(n => OW.doelen.st.c.lopend.some(x => x.nr === n), +nr);
    }
    const c = await page.evaluate(() => ({ lopend: document.querySelectorAll('[data-vak="dg-contract"] .doelen:not(.doelen--aanbod) > .contract').length,
      aanbod: document.querySelectorAll('.doelen--aanbod').length, tekst: document.querySelector('[data-vak="dg-contract"]').innerText }));
    assert.equal(c.lopend, 3); assert.equal(c.aanbod, 0, 'na drie geen aanbod meer');
    assert.match(c.tekst, /3 van 3 gekozen/);
    // één regel per contract; een tik klapt de delen uit (speeltest eenvoud punt 13)
    assert.equal(await page.locator('.contract__meer').count(), 0);
    await page.click('.contract__klap >> nth=0');
    await page.waitForSelector('.contract__meer .contract__delen li');
    assert.equal(await page.getAttribute('.contract__klap >> nth=0', 'aria-expanded'), 'true');
    // één contract af: ophalen
    const r = await db.q('SELECT DATE_FORMAT(week, \'%Y-%m-%d\') AS week, nr FROM contract WHERE account_id = ? AND gekozen_op IS NOT NULL LIMIT 1', [s.id]);
    await db.q('UPDATE contract SET af_op = ? WHERE account_id = ? AND week = ? AND nr = ?', [new Date(), s.id, r[0].week, r[0].nr]);
    await page.evaluate(() => OW.doelen.haal('c'));
    await page.click(`[data-actie="contract-ophalen"][data-arg="${r[0].week}|${r[0].nr}"]`);
    await page.waitForFunction(() => OW.doelen.st.c.lopend.every(x => !x.af || x.opgehaald));
    const op = await db.q('SELECT opgehaald_op FROM contract WHERE account_id = ? AND week = ? AND nr = ?', [s.id, r[0].week, r[0].nr]);
    assert.ok(op[0].opgehaald_op);

    // seizoen: 7 treden ophalen
    await page.click('[data-actie="seizoen-ophalen"]');
    await page.waitForFunction(() => OW.doelen.st.s.spoor.filter(x => x.opgehaald).length >= 7, null, { timeout: 10000 });
    const t = await db.q('SELECT COUNT(*) AS n FROM seizoen_trede WHERE account_id = ?', [s.id]);
    assert.ok(Number(t[0].n) >= 7);
    assert.equal(await page.locator('.pad .trede.is-klaar').count(), 0);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
