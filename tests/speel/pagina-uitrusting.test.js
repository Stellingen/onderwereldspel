'use strict';
// M3-07 in de browser: Jij › Uitrusting (ontwerp 06 §6.7 en §6.8, 03 §4.7).
// Eigen server op poort 3373 met een eigen tijdelijke database (ow_uitr_...), niet de gedeelde testserver.
//  1. de paskamer staat op 390 en 1440 in Nacht en Dag zonder zijwaarts scrollen en zonder consolefout: pop, 15 plekken,
//     wat je outfit doet, outfits, tabs;
//  2. een tik op een stuk in de winkel past het meteen: de pop is binnen 50 ms opnieuw getekend en ziet er anders uit,
//     zonder verzoek naar de server; het vergelijkvak zegt in gewone woorden wat het oplevert en kost;
//  3. kopen en aantrekken gaan naar de server (grootboek, kast), de pagina zegt dat de outfit over een minuut meetelt;
//  4. een outfit bewaren en in één tik een andere dragen; de winkel toont de etalage van vandaag met een afteller.
//  5. (19 december) Achtergrond is een tabblad van Uitrusting; /game/jij/achtergrond komt daar uit. Wat je outfit doet staat
//     één keer in beeld: het vak "Je outfit nu" alleen tijdens het passen.
// De catalogus (gedeeld/persoon/catalogus.js) zit nog in geen bundel: zolang dat zo is, voegt deze test hem achter de
// bundel `kern` toe (net als houding.js, die er ook nog niet in zit) (zie het eindverslag van M3-07).
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { URL: Url } = require('node:url');
const { SOCKET, GEBRUIKER, dbEnv, geheimenEnv, tijdelijkeDb } = require('../hulp/omgeving');
const { startServer } = require('../hulp/server');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const opdracht = require('../../server/lib/opdracht');
const RANG = require('../../gedeeld/regels/rangen');
const Persoon = require('../../gedeeld/persoon/persoon');
const C = require('../../gedeeld/persoon/catalogus');
const rooster = require('../../server/lib/rooster');

const POORT = Number(process.env.OW_UITR_POORT || 3373);
const ROOT = path.join(__dirname, '..', '..');
// bestanden die (nog) in geen bundel zitten maar die deze pagina nodig heeft: achter `kern` plakken zolang dat zo is
const BUNDELS = JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'klik', 'bundels.json'), 'utf8')));
const ERBIJ = ['gedeeld/persoon/catalogus.js'].filter(f => !BUNDELS.includes(`"${f}"`))
  .map(f => ({ f, tekst: fs.readFileSync(path.join(ROOT, f), 'utf8') }));
let browser, db, tdb, srv, URL;

async function speler({ rang = 4, bank = 5e7, zwart = 1e6 } = {}) {
  const ctx = await browser.newContext();
  const naam = `Uitr_${crypto.randomBytes(4).toString('hex')}`;
  const kop = { Origin: URL, 'X-OW': '1' };
  const r = await ctx.request.post(URL + '/api/registreer', { headers: kop, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 } });
  assert.equal(r.status(), 201, 'registreren');
  const p = await ctx.request.post(URL + '/api/persoon', { headers: kop, data: { persoon: Persoon.VOORBEELDEN[4], naam_auto: true } });
  assert.equal(p.status(), 200, 'personage');
  const staat = await ctx.storageState();
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/uitrusting', nu: Date.now() }, async o => {
    if (rang) await o.boek('xp', RANG.RANGEN[rang].xp, 'start');
    if (bank) await o.boek('bank', bank, 'start');
    if (zwart) await o.boek('zwart', zwart, 'start');
  });
  const post = async (pad, data) => {
    const x = await ctx.request.post(URL + pad, { headers: kop, data: Object.assign({ opdracht: ulid() }, data) });
    return { status: x.status(), json: await x.json() };
  };
  return { id, staat, ctx, post };
}
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

async function open(staat, { breed = 390, thema = 'nacht' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  const verzoeken = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  page.on('request', q => { if (q.url().includes('/api/')) verzoeken.push(q.method() + ' ' + new Url(q.url()).pathname); });
  await page.route('**/*', async route => {
    const u = route.request().url();
    if (!u.startsWith(URL) && !u.startsWith('data:')) return route.abort();
    if (!/\/b\/kern\.[0-9a-f]+\.js/.test(u)) return route.continue();
    const resp = await route.fetch();
    let body = await resp.text();
    for (const x of ERBIJ) body += '\n;\n' + x.tekst;
    const kop = Object.assign({}, resp.headers());
    delete kop['content-encoding']; delete kop['content-length'];
    return route.fulfill({ status: resp.status(), headers: kop, body });
  });
  await page.goto(URL + '/game/jij/uitrusting', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.Catalogus && OW.uitrusting && OW.uitrusting.st && OW.uitrusting.st.d);
  await page.waitForSelector('.uit-slot');
  return { context, page, fouten, verzoeken };
}

test.before(async () => {
  tdb = await tijdelijkeDb('uitr');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 3 });
  srv = await startServer({ poort: POORT, wachtMs: 60000, env: Object.assign(dbEnv(tdb.naam), geheimenEnv(), { OW_TEST: '1' }) });
  if (srv.gestopt() || !/"server luistert"/.test(srv.uitvoer())) throw new Error('server start niet: ' + srv.uitvoer().slice(-1500));
  URL = srv.url;
  browser = await chromium.launch();
});
test.after(async () => {
  if (browser) await browser.close();
  if (srv) await srv.stop();
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('de paskamer op 390 en 1440 in Nacht en Dag: pop, 15 plekken, effect, outfits, tabs; geen zijwaarts scrollen', async () => {
  const s = await speler();
  await s.post('/api/uitrusting/koop', { stuk: 'tee', variant: 'wit', winkel: 'lange-markt' });
  await s.post('/api/uitrusting/aan', { aan: { bovenlijf: { id: 'tee', variant: 'wit' } } });
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open(s.staat, { breed, thema });
    try {
      const uit = await page.evaluate(() => ({
        h1: document.querySelector('#pagina h1').textContent,
        slots: document.querySelectorAll('.uit-slot').length,
        pop: [document.querySelector('.uit-pop').width, document.querySelector('.uit-pop').getBoundingClientRect().height],
        tabs: [...document.querySelectorAll('.uit-tabs .tab')].map(t => t.textContent.trim()),
        totaal: document.querySelector('.uit-totaal .kaart__titel').textContent,
        outfits: document.querySelectorAll('.uit-of__plek').length,
        kast: [...document.querySelectorAll('.uit-raster .uit-stuk__naam')].map(n => n.textContent),
        meters: [...document.querySelectorAll('.uit-meter')].map(m => m.textContent.replace(/\s+/g, ' ').trim()),
        scroll: [document.documentElement.scrollWidth, innerWidth],
        knopen: document.querySelectorAll('#pagina *').length
      }));
      assert.equal(uit.h1, 'Uitrusting');
      assert.equal(uit.slots, 15);
      assert.ok(uit.pop[0] > 100 && uit.pop[1] >= (breed < 1024 ? 220 : 440), `pop groot in beeld: ${uit.pop}`);
      assert.deepEqual(uit.tabs, ['Jouw kast', 'Winkels', 'Verzameling', 'Achtergrond'], 'Achtergrond hoort sinds 19 december bij Uitrusting');
      assert.equal(uit.totaal, 'Wat je outfit doet');
      assert.equal(uit.outfits, 2, 'gratis: 2 plaatsen');
      assert.deepEqual(uit.kast, ['Effen T-shirt']);
      assert.deepEqual(uit.meters, ['Kans +1', 'Buit −2%', 'Hitte −4%'], 'T-shirt: +1 kans, 4% minder hitte, 2% minder buit');
      assert.equal(uit.scroll[0], uit.scroll[1], `geen zijwaarts scrollen op ${breed} ${thema}`);
      assert.ok(uit.knopen <= 1500, `DOM-knopen ${uit.knopen}`);
      // de winkel en de verzameling ook
      for (const tab of ['winkels', 'verzameling', 'achtergrond']) {
        await page.click(`[data-actie="uit-tab"][data-arg="${tab}"]`);
        await page.waitForSelector({ winkels: '.uit-etalagekop', verzameling: '.uit-verzlijst', achtergrond: '.ag-kaart' }[tab]);
        const x = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.querySelectorAll('#pagina *').length]);
        assert.equal(x[0], x[1], `geen zijwaarts scrollen op ${breed} ${thema} ${tab}`);
        assert.ok(x[2] <= 1500, `DOM-knopen ${tab} ${x[2]}`);
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('passen: een tik tekent de pop binnen 50 ms opnieuw, zonder server, en zegt wat het oplevert en kost', async () => {
  const s = await speler();
  const { context, page, fouten, verzoeken } = await open(s.staat, { breed: 1440 });
  try {
    await page.click('[data-actie="uit-tab"][data-arg="winkels"]');
    await page.click('[data-actie="uit-filter"][data-arg="bovenlijf"]');
    await page.waitForSelector('.uit-stuk[data-arg^="winkel|tee|"]');
    await page.waitForTimeout(1500);              // zoals een mens: eerst kijken, dan tikken (de pagina bereidt dan voor)
    const voor = await page.evaluate(() => document.querySelector('.uit-pop').toDataURL());
    const n0 = verzoeken.length;
    // een lichte kleur (de garderobe van 18 december heeft geen felle kleuren meer), zodat het verschil in beeld zeker is
    const arg = await page.evaluate(() => { const l = [...document.querySelectorAll('.uit-stuk[data-arg^="winkel|"]')]; const b = l.find(x => /\|(rood|geel|oranje|wit)$/.test(x.dataset.arg)) || l.find(x => /\|(bordeaux|olijf)$/.test(x.dataset.arg)) || l[0]; return b.dataset.arg; });
    await page.click(`.uit-stuk[data-arg="${arg}"]`);
    await page.waitForSelector('.uit-pas');
    const uit = await page.evaluate(() => ({
      pop: OW.uitrusting.stats.pop.slice(-1)[0], frame: OW.uitrusting.stats.frame.slice(-1)[0],
      na: document.querySelector('.uit-pop').toDataURL(),
      pas: document.querySelector('.uit-pas').textContent.replace(/\s+/g, ' '),
      koop: document.querySelector('[data-actie="uit-koop"]').textContent.trim(),
      gedrukt: document.querySelector('.uit-stuk[aria-pressed="true"]').dataset.arg
    }));
    assert.ok(uit.pop <= 50, `pop na ${uit.pop} ms`);
    assert.notEqual(uit.na, voor, 'de pop ziet er anders uit');
    assert.equal(verzoeken.length, n0, 'passen vraagt niets aan de server');
    assert.equal(uit.gedrukt, arg);
    const [, id] = arg.split('|');
    const st = C.PER_ID[id];
    assert.match(uit.pas, /Levert op/);
    assert.match(uit.pas, /Kost je/);
    assert.match(uit.pas, /Vergeleken met wat je nu draagt:/);
    assert.doesNotMatch(uit.pas, /→/, 'geen pijlen met twee getallen');
    assert.match(uit.pas, new RegExp(C.STIJLEN[st.stijl].reden.replace(/[.:]/g, '.')));
    assert.match(uit.koop, /^Kopen voor €\s[\d.]+$/);
    // vijf snelle tikken: elke keer binnen 50 ms
    const knoppen = await page.$$eval('.uit-stuk[data-arg^="winkel|"]', l => l.slice(0, 5).map(b => b.dataset.arg));
    for (const a of knoppen) await page.click(`.uit-stuk[data-arg="${a}"]`);
    const tijden = await page.evaluate(() => OW.uitrusting.stats.pop.slice(-5));
    assert.ok(tijden.every(t => t <= 50), `tijden ${tijden}`);
    await page.click('[data-actie="uit-terug"]');
    assert.equal(await page.$('.uit-pas'), null);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// B4 (19 december): de man leeft, draait om en zoomt in; kleding heeft een eigen los beeld in de winkel
test('het toneel: omdraaien (knop en vegen), inzoomen op een ring, leven en stil bij minder beweging; los beeld per stuk', async () => {
  const s = await speler();
  const { context, page, fouten } = await open(s.staat, { breed: 390 });
  try {
    const pixels = () => page.evaluate(() => document.querySelector('.uit-pop').toDataURL());
    await page.waitForTimeout(2500);                 // het leven: drie beelden in rust
    const st0 = await page.evaluate(() => OW.uitrusting.st.toneel.stats);
    assert.ok(st0.beelden >= 3, `het leven heeft zijn beelden: ${JSON.stringify(st0)}`);
    // leeft: binnen een paar seconden verandert het beeld vanzelf (ademen), zonder tik
    const a = await pixels(); await page.waitForTimeout(2200); const b = await pixels();
    assert.notEqual(a, b, 'hij ademt');
    // omdraaien met de knop: meteen een ander beeld, en de kant staat op het doek
    const t0 = await pixels();
    await page.click('[data-actie="uit-draai"][data-arg="1"]');
    assert.equal(await page.getAttribute('.uit-pop', 'data-kant'), 'zij');
    await page.click('[data-actie="uit-draai"][data-arg="1"]');
    assert.equal(await page.getAttribute('.uit-pop', 'data-kant'), 'achter');
    await page.waitForTimeout(400);
    assert.notEqual(await pixels(), t0, 'van achteren ziet hij er anders uit');
    // vegen over de man draait hem terug
    const r = await page.evaluate(() => { const x = document.querySelector('.uit-pop').getBoundingClientRect(); return { x: x.left + x.width / 2, y: x.top + x.height / 2 }; });
    await page.mouse.move(r.x - 50, r.y); await page.mouse.down(); await page.mouse.move(r.x + 50, r.y, { steps: 4 }); await page.mouse.up();
    assert.equal(await page.getAttribute('.uit-pop', 'data-kant'), 'zij');
    // een ring passen: de camera gaat naar de hand; Hele man zet hem terug
    await page.click('[data-actie="uit-tab"][data-arg="winkels"]');
    await page.click('[data-actie="uit-filter"][data-arg="ring"]');
    await page.waitForSelector('.uit-stuk[data-arg^="winkel|"]');
    await page.evaluate(() => document.querySelector('.uit-stuk[data-arg^="winkel|"]').click());
    assert.equal(await page.getAttribute('.uit-pop', 'data-zoom'), 'ring');
    await page.click('[data-actie="uit-zoom"]');
    assert.equal(await page.getAttribute('.uit-pop', 'data-zoom'), '');
    // los beeld van kleding: niet leeg, met een doorzichtige rand (het stuk los op de ondergrond, geen uitsnede van een man)
    for (const [id, v] of [['spijker', 'marine'], ['sneakers', 'zwart'], ['bomber', 'zwart'], ['lederhand', 'zwart']]) {
      const m = await page.evaluate(([i, v2]) => {
        const d = OW.uitrusting.losBeeld(i, v2, 64); if (!d) return null;
        const px = d.getContext('2d').getImageData(0, 0, d.width, d.height).data;
        let vol = 0, rand = 0; const n = d.width;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a2 = px[(y * n + x) * 4 + 3]; if (a2 > 128) vol++; if ((x < 2 || y < 2 || x > n - 3 || y > n - 3) && a2 > 200) rand++; }
        return { vol: vol / (n * n), rand };
      }, [id, v]);
      assert.ok(m && m.vol > 0.04 && m.vol < 0.8, `${id}: los beeld ${JSON.stringify(m)}`);
      assert.ok(m.rand < 20, `${id}: geen man of achtergrond tot aan de rand ${m.rand}`);
    }
    // minder beweging: het beeld staat stil
    await page.evaluate(() => document.documentElement.setAttribute('data-beweging', 'weinig'));
    await page.click('[data-actie="uit-terug"]');
    await page.waitForTimeout(1500);
    const c = await pixels(); await page.waitForTimeout(2500);
    assert.equal(await pixels(), c, 'bij minder beweging staat hij stil');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('kopen en aantrekken gaan naar de server; de outfit telt na een minuut mee', async () => {
  const s = await speler();
  const { context, page, fouten } = await open(s.staat, { breed: 390 });
  try {
    await page.click('[data-actie="uit-tab"][data-arg="winkels"]');
    await page.click('[data-actie="uit-filter"][data-arg="bovenlijf"]');
    await page.click('.uit-stuk[data-arg="winkel|tee|wit|lange-markt"]');
    await page.click('[data-actie="uit-munt"][data-arg="bank"]');
    await page.click('[data-actie="uit-koop"]');
    await page.waitForFunction(() => OW.uitrusting.st.d.bezit.some(b => b.stuk === 'tee'));
    const gb = await db.q("SELECT munt, bedrag FROM grootboek WHERE account_id = ? AND soort = 'winkel_koop'", [s.id]);
    assert.deepEqual(gb.map(r => [r.munt, Number(r.bedrag)]), [['bank', -C.PER_ID.tee.prijs]]);
    // na het kopen pas je hem uit je kast: aantrekken
    await page.waitForSelector('[data-actie="uit-trek"][data-arg="aan"]');
    await page.click('[data-actie="uit-trek"][data-arg="aan"]');
    await page.waitForFunction(() => OW.uitrusting.st.d.kast.aan.bovenlijf && !OW.uitrusting.st.lokaal);
    const k = await db.q('SELECT aan FROM kast WHERE account_id = ?', [s.id]);
    const aan = typeof k[0].aan === 'string' ? JSON.parse(k[0].aan) : k[0].aan;
    assert.deepEqual(aan, { bovenlijf: { id: 'tee', variant: 'wit' } });
    const sub = await page.textContent('.uit-totaal .kaart__sub');
    assert.match(sub, /Telt mee voor je klussen over (1:00|0:[0-5]\d)/);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('outfits: bewaren en in één tik wisselen; de winkel heeft de etalage van vandaag en een afteller', async () => {
  const s = await speler();
  for (const st of ['tee', 'hemd', 'pet']) assert.equal((await s.post('/api/uitrusting/koop', { stuk: st, variant: C.PER_ID[st].varianten[0].id, winkel: 'lange-markt' })).status, 200);
  await s.post('/api/uitrusting/aan', { aan: { bovenlijf: { id: 'tee', variant: 'wit' }, hoofd: { id: 'pet', variant: 'zwart' } } });
  await s.post('/api/uitrusting/outfit', { plaats: 0, naam: 'Kraak' });
  await s.post('/api/uitrusting/aan', { aan: { bovenlijf: { id: 'hemd', variant: 'wit' } } });
  const { context, page, fouten } = await open(s.staat, { breed: 1440, thema: 'dag' });
  try {
    // tweede plaats: wat je nu draagt bewaren met een naam
    await page.click('[data-actie="uit-bewaar"][data-arg="1"]');
    await page.fill('#uit-of-naam', 'Straat');
    await page.click('.uit-of__form [type="submit"]');
    await page.waitForFunction(() => OW.uitrusting.st.d.outfits.length === 2 && !OW.uitrusting.st.d.outfits.some(o => !o));
    // één tik: Kraak aan
    const t0 = Date.now();
    await page.click('[data-actie="uit-draag"][data-arg="0"]');
    const pop = await page.evaluate(() => OW.uitrusting.stats.pop.slice(-1)[0]);
    assert.ok(pop <= 50, `pop ${pop}`);
    await page.waitForFunction(() => OW.uitrusting.st.d.kast.aan.hoofd && !OW.uitrusting.st.lokaal);
    assert.ok(Date.now() - t0 < 5000);
    const k = await db.q('SELECT aan FROM kast WHERE account_id = ?', [s.id]);
    const aan = typeof k[0].aan === 'string' ? JSON.parse(k[0].aan) : k[0].aan;
    assert.equal(aan.hoofd.id, 'pet');
    assert.equal(await page.textContent('.uit-of__plek.is-aan b'), 'Kraak');
    // winkel: afteller tot de wissel en de kleuren van vandaag
    await page.click('[data-actie="uit-tab"][data-arg="winkels"]');
    await page.waitForSelector('.uit-aftel [data-tot]');      // de winkels tekenen in het volgende beeld
    const w = await page.evaluate(() => ({
      tot: +document.querySelector('.uit-aftel [data-tot]').dataset.tot, wissel: OW.uitrusting.st.d.wissel,
      tekst: document.querySelector('.uit-aftel').textContent.replace(/\s+/g, ' ').trim(),
      etalage: [...document.querySelectorAll('.uit-stuk--etalage')].map(b => b.dataset.arg)
    }));
    assert.equal(w.tot, w.wissel);
    assert.match(w.tekst, /^Nieuwe etalage over \d/);
    const vandaag = new Set(rooster.etalage('lange-markt', rooster.dagNr(Date.now())).map(x => 'winkel|' + x.stuk + '|' + x.variant + '|lange-markt'));
    for (const a of w.etalage) assert.ok(vandaag.has(a), a);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('verkopen: binnen het kwartier in één tik, daarna eerst een vraag met het bedrag (een kwart terug)', async () => {
  const s = await speler();
  for (const st of ['tee', 'hemd']) assert.equal((await s.post('/api/uitrusting/koop', { stuk: st, variant: C.PER_ID[st].varianten[0].id, winkel: 'lange-markt', munt: 'bank' })).status, 200);
  // de hemd is al lang gekocht: alleen nog een kwart terug
  const rij = (await db.q("SELECT id, data FROM bezit WHERE account_id = ? AND soort = 'kleding' AND ref LIKE 'hemd%'", [s.id]))[0];
  assert.ok(rij, 'hemd in bezit');
  await db.q('UPDATE bezit SET sinds = ? WHERE id = ?', [new Date(Date.now() - 3600e3), rij.id]);
  const d = typeof rij.data === 'string' ? JSON.parse(rij.data) : rij.data;
  if (d && d.t) { d.t = Date.now() - 3600e3; await db.q('UPDATE bezit SET data = ? WHERE id = ?', [JSON.stringify(d), rij.id]); }
  const { context, page, fouten } = await open(s.staat, { breed: 390 });
  try {
    await page.waitForSelector('.uit-stuk[data-arg^="kast|hemd|"]');
    const hemd = await page.evaluate(() => OW.uitrusting.st.d.bezit.find(b => b.stuk === 'hemd'));
    assert.ok(!hemd.volTot, 'de hemd krijgt geen volle prijs meer terug');
    await page.click('.uit-stuk[data-arg^="kast|hemd|"]');
    await page.click('[data-actie="uit-verkoop"]');
    await page.waitForSelector('dialog.blad[open] .blad__voet');
    const vraag = await page.evaluate(() => ({ titel: document.querySelector('dialog.blad[open] h2').textContent, uitleg: document.querySelector('dialog.blad[open] .blad__uitleg').textContent,
      knoppen: [...document.querySelectorAll('dialog.blad[open] .blad__voet .knop')].map(k => k.textContent.trim()) }));
    assert.equal(vraag.titel, `${C.PER_ID.hemd.naam} verkopen?`);
    assert.match(vraag.uitleg.replace(/ /g, ' '), /^Je krijgt € [\d.,]+ terug op je bank\. Het stuk is dan weg uit je kast\.$/);
    assert.equal(vraag.knoppen[0], 'Houden');
    // houden: niets verkocht
    await page.click('dialog.blad[open] .blad__voet .knop >> nth=0');
    await page.waitForFunction(() => !document.querySelector('dialog.blad[open]'));
    assert.ok(await page.evaluate(() => OW.uitrusting.st.d.bezit.some(b => b.stuk === 'hemd')));
    // nu wel
    await page.click('[data-actie="uit-verkoop"]');
    await page.click('dialog.blad[open] .blad__voet .knop >> nth=1');
    await page.waitForFunction(() => !OW.uitrusting.st.d.bezit.some(b => b.stuk === 'hemd'));
    // de tee is net gekocht: één tik, geen vraag
    await page.click('.uit-stuk[data-arg^="kast|tee|"]');
    await page.click('[data-actie="uit-verkoop"]');
    await page.waitForFunction(() => !OW.uitrusting.st.d.bezit.some(b => b.stuk === 'tee'));
    assert.equal(await page.evaluate(() => !!document.querySelector('dialog.blad[open]')), false);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('één bron voor je kleding: wat je aantrekt, draagt je personage overal (HUD, Start, Jij), ook na herladen', async () => {
  const s = await speler();
  assert.equal((await s.post('/api/uitrusting/koop', { stuk: 'tee', variant: 'wit', winkel: 'lange-markt', munt: 'bank' })).status, 200);
  const { context, page, fouten } = await open(s.staat, { breed: 390 });
  // elk getekend personage (doek.__persoon = bundel|beeld|maat|dpr|personage|kleding) moet de kleding van de kast dragen
  const overal = async waar => {
    try {
      await page.waitForFunction(() => {
        // de schil zet de kast van de server in de sleutel (kast:{...}); zonder kast de kleding zelf
        const kast = OW.kleding.stand(), k = OW.schil.kleding ? OW.schil.kleding() : null;
        const staart = '|' + (kast ? 'kast:' + JSON.stringify(kast) : k ? JSON.stringify(k) : '');
        const doeken = [...document.querySelectorAll('canvas')].filter(c => typeof c.__persoon === 'string');
        return doeken.length > 0 && doeken.every(c => c.__persoon.endsWith(staart));
      }, null, { timeout: 15000 });
    } catch (e) {
      const dump = await page.evaluate(() => ({ k: OW.schil.kleding ? JSON.stringify(OW.schil.kleding()) : 'geen haak',
        doeken: [...document.querySelectorAll('canvas')].filter(c => typeof c.__persoon === 'string').map(c => c.className + ' ' + c.__persoon.split('|').slice(1, 3).join('/') + ' ' + c.__persoon.split('|').slice(5).join('|')) }));
      assert.fail(`${waar}: niet overal dezelfde kleding ${JSON.stringify(dump)}`);
    }
  };
  try {
    // aantrekken in Uitrusting: de schil kent het meteen, de HUD tekent het
    await page.click('.uit-stuk[data-arg^="kast|tee|"]');
    await page.click('[data-actie="uit-trek"][data-arg="aan"]');
    await page.waitForFunction(() => { const k = OW.kleding.stand(); return k && k.aan.bovenlijf && k.aan.bovenlijf.id === 'tee'; });
    const verwacht = await page.evaluate(() => JSON.stringify(OW.uitrusting.kleding({ bovenlijf: { id: 'tee', variant: 'wit' } }, {})));
    assert.equal(await page.evaluate(() => JSON.stringify(OW.schil.kleding())), verwacht, 'de schil tekent wat Uitrusting tekent');
    await overal('Uitrusting');
    // Start en Jij: dezelfde kleding
    for (const pad of ['/game', '/game/jij']) {
      await page.evaluate(p => OW.ga(p), pad);
      await overal(pad);
    }
    // herladen op Start: de kast komt van de server, niet uit een oude stand
    await page.evaluate(() => { try { localStorage.removeItem('ow_kast'); } catch (e) { /* geen opslag */ } });
    await page.goto(URL + '/game', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart && OW.kleding && OW.kleding.stand() && OW.Catalogus, null, { timeout: 20000 });
    assert.equal(await page.evaluate(() => JSON.stringify(OW.schil.kleding())), verwacht);
    await overal('na herladen');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('Achtergrond in Uitrusting: /game/jij/achtergrond opent het tabblad, wat je outfit doet staat één keer in beeld', async () => {
  const s = await speler();
  const { context, page, fouten } = await open(s.staat, { breed: 390 });
  try {
    // zonder passen geen tweede vak met hetzelfde effect
    assert.equal(await page.locator('.uit-som').count(), 0, 'Je outfit nu alleen tijdens het passen');
    assert.equal(await page.locator('.uit-totaal').count(), 1);
    await page.evaluate(() => OW.ga('/game/jij/achtergrond'));
    await page.waitForFunction(() => location.pathname === '/game/jij/uitrusting' && OW.uitrusting.st.tab === 'achtergrond');
    await page.waitForSelector('.ag-kaart');
    const uit = await page.evaluate(() => ({
      h1: [...document.querySelectorAll('#pagina h1')].map(x => x.textContent),
      kaarten: document.querySelectorAll('.ag-kaart').length,
      tab: document.querySelector('.uit-tabs [aria-selected="true"]').textContent.trim(),
      scroll: [document.documentElement.scrollWidth, innerWidth]
    }));
    assert.deepEqual(uit.h1, ['Uitrusting']);
    assert.equal(uit.kaarten, 8);
    assert.equal(uit.tab, 'Achtergrond');
    assert.equal(uit.scroll[0], uit.scroll[1]);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
