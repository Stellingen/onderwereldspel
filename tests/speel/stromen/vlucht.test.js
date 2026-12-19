'use strict';
// Speltest vluchten (Rennen te voet, Plankgas met je auto) na een mislukte klus.
// Wat er nu is en hier getest wordt:
//   1. de spellen in de browser van begin tot eind met de bots `perfect` (s ≥ 0,9, gewonnen) en `niets` (s 0, verloren), op de
//      nep-klok van Playwright, met de tabelrijen `rennen` en `plankgas`;
//   2. de beelden van je eigen personage zijn dekkend binnen de omtrek: in elke rij (ook `rennen`, `springen`, `bukken`, `vallen`)
//      hooguit een paar losse halfdoorzichtige pixels binnen het lijf (echte spleten) en een smalle zachte rand (dekkend()).
//   3. (integrator ronde 2, eenvoudronde E1) de keuze in het keuzeblad van Misdaden na een mislukte klus (een open vluchtticket, zoals routes/klus.js hem
//      maakt) en de routes /api/klus/vlucht/{start,einde,stop}: Rennen, Plankgas of Meegaan; perfect en niets met de score in
//      de kans; verversen midden in het spel (Speel verder), overslaan, dubbel en vervalst.
// Eigen server op een vrije poort (OW_STROOM_POORT, standaard 5372) met een eigen database en de nep-klok van de server
// (OW_TEST_KLOK=1); met OW_STROOM_URL (zonder database) slaan de tests van 3 over.
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { tijdelijkeDb, dbEnv, geheimenEnv } = require('../../hulp/omgeving');
const { startServer, wachtOp } = require('../../hulp/server');
const H = require('../mg/mg-klus-hulp');
const M = require('../../../server/db/migreer');
const crypto = require('node:crypto');
const { SOCKET, GEBRUIKER } = require('../../hulp/omgeving');
const { maakDb } = require('../../../server/db/pool');
const { geefPersoon } = require('../../hulp/persoon');
const S = require('./mg-stroom-hulp');

const POORT = Number(process.env.OW_STROOM_POORT) || 5372;
let tdb, server, browser, URL, staat, db;

test.before(async () => {
  if (process.env.OW_STROOM_URL) URL = process.env.OW_STROOM_URL;
  else {
    tdb = await tijdelijkeDb('vlucht');
    await M.migreer(tdb.pool);
    db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 3 });
    server = await startServer({ poort: POORT, env: Object.assign({ NODE_ENV: 'test', OW_TEST: '1', OW_TEST_KLOK: '1', OW_DEV: '0', OW_BETAAL: 'nep' },
      dbEnv(tdb.naam), geheimenEnv()), wachtMs: 60000 });
    URL = server.url;
    await wachtOp(async () => !server.gestopt() && /"database verbonden"/.test(server.uitvoer()) &&
      (await fetch(URL + '/api/gezond').then(r => r.status === 200, () => false)), { ms: 90000, stap: 250 })
      .catch(() => { throw new Error(`eigen server niet gezond:\n${server.uitvoer().slice(-2000)}`); });
  }
  browser = await chromium.launch();
  staat = await H.registreer(browser, URL);
});
test.after(async () => {
  if (browser) await browser.close();
  if (server) await server.stop();
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

// het plan voor de volgende ronde: Rennen (de goede beweging) en Plankgas (sturen naar de vrije strook of remmen)
async function plan(page, vorige) {
  for (let i = 0; i < 600; i++) {
    const p = await page.evaluate(v => {
      const h = MG.huidig;
      if (!h || h.fase !== 'spelen') return { klaar: true };
      const st = h.staat();
      if (st.ronde === v || st.fase === 'klaar' || st.teken == null) return null;
      return { ts: Math.round(h.naarPerf(st.teken + 40) + h.correctie('toets')), ronde: st.ronde, rondes: st.rondes, nodig: st.nodig,
        blok: st.gebeurtenis === 'blok', d: st.stap != null ? (st.baan + st.stap) % 3 - st.baan : 0 };
    }, vorige);
    if (p) return p;
    await page.clock.runFor(32);
  }
  throw new Error('geen nieuwe ronde');
}
const RENNEN = { spring: 'Space', buk: 'ArrowDown', wijk: 'ArrowRight' };
const PLANKGAS = { links: 'ArrowLeft', rechts: 'ArrowRight', rem: 'ArrowDown' };

async function speel(page, spel, bot, zaad) {
  await H.start(page, spel, { zaad, mg: spel, rangKlus: 6, rang: 6 });
  if (bot === 'perfect') {
    let vorige = -1;
    for (;;) {
      const p = await plan(page, vorige);
      if (p.klaar) break;
      const codes = spel === 'rennen' ? [RENNEN[p.nodig]]
        : (p.blok ? ['rem'] : Array(Math.abs(p.d)).fill(p.d < 0 ? 'links' : 'rechts')).map(a => PLANKGAS[a]);
      for (let i = 0; i < codes.length; i++) {
        await H.naar(page, p.ts + i * 64);
        await page.keyboard.press(codes[i]);
        await page.clock.runFor(16);
      }
      vorige = p.ronde;
      if (p.ronde + 1 >= p.rondes) break;
    }
  }
  for (let i = 0; i < 800 && await page.evaluate(() => MG.huidig && MG.huidig.fase === 'spelen'); i++) await page.clock.runFor(50);
  return H.sluitUitslag(page);
}

for (const spel of ['rennen', 'plankgas']) {
  test(`${spel}: perfect wint, niets verliest (browser, nep-klok, tabelrij ${spel})`, async () => {
    const { context, page, fouten } = await H.open(browser, URL, staat, spel);
    try {
      for (const zaad of [3, 8]) {
        const p = await speel(page, spel, 'perfect', zaad);
        assert.ok(p.gewonnen && p.s >= 0.9, `${spel} perfect zaad ${zaad}: ${JSON.stringify({ s: p.s, t: p.treffers, f: p.fouten, r: p.reden })}`);
        assert.equal(p.voorServer.stats.spel, spel, 'de stand komt uit de eigen tabelrij');
        const n = await speel(page, spel, 'niets', zaad);
        assert.ok(!n.gewonnen && n.s === 0, `${spel} niets zaad ${zaad}: ${n.s}`);
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}

test('sprites: dekkend binnen de omtrek in elke rij; de rand blijft smal (geen decor door de romp)', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'rennen');
  try {
    const r = await page.evaluate(() => {
      const P = OW.Persoon, uit = {};
      const rijen = P.SPRITE_RIJNAMEN.filter(n => n !== 'borst');
      for (const spec of [P.spec(S.profiel.char), P.VOORBEELDEN[3]]) {
        for (const H of [96, 192]) {
          const s = P.spritesNu(spec, { H, rijen });
          const g = s.doek.getContext('2d');
          for (const [naam, b] of Object.entries(s.beelden)) {
            const d = g.getImageData(b.x, b.y, b.w, b.h).data, W = b.w;
            let vol = 0, half = 0, binnen = 0, binnenHalf = 0;
            for (let y = 2; y < Math.min(b.h - 2, b.ay - 2); y++) for (let x = 2; x < W - 2; x++) {
              const a = d[(y * W + x) * 4 + 3];
              if (!a) continue;
              vol++; if (a < 250) half++;
              let omringd = true;
              for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [-1, 1], [1, -1]]) if (d[((y + dy) * W + x + dx) * 4 + 3] < 250) omringd = false;
              if (omringd) { binnen++; if (a < 250) binnenHalf++; }
            }
            const k = H + ':' + naam;
            uit[k] = { half: half / Math.max(1, vol), binnen: binnenHalf, vol };
          }
        }
      }
      return uit;
    });
    const namen = Object.keys(r);
    assert.ok(namen.some(n => /:rennen:7$/.test(n)) && namen.some(n => /:vallen:3$/.test(n)), namen.slice(0, 8).join(', '));
    // hooguit een paar losse pixels per beeld: echte spleten van 2 px tussen arm en lijf of tussen de benen (voor het herstel
    // 1 tot 6% van het lijf, tientallen pixels per beeld)
    const slecht = namen.filter(n => r[n].binnen > 5);
    assert.deepEqual(slecht, [], 'halfdoorzichtig binnen het lijf: ' + slecht.map(n => `${n} (${r[n].binnen})`).join(', '));
    const rand = namen.filter(n => r[n].half > (n.startsWith('96:') ? 0.2 : 0.15));
    assert.deepEqual(rand, [], 'te veel zachte rand: ' + rand.map(n => `${n} ${(r[n].half * 100).toFixed(0)}%`).join(', '));
    const ren = namen.filter(n => /^192:rennen:/.test(n)).map(n => r[n].half);
    const binnen = namen.filter(n => /^192:rennen:/.test(n)).reduce((m, n) => Math.max(m, r[n].binnen), 0);
    console.log(`# rennen H 192: rand hooguit ${Math.round(Math.max(...ren) * 100)}% van de pixels, binnen het lijf hooguit ${binnen} pixel(s) per beeld`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// ---------------------------------------------------------------- 3. vluchten in de Klussen-pagina (integrator ronde 2)

// een speler met personage; `auto` zet een auto in zijn garage
async function vluchter({ auto = null } = {}) {
  const ctx = await browser.newContext();
  const naam = `Vl_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', { headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 } });
  assert.equal(r.status(), 201, 'registreren');
  await geefPersoon(ctx.request, URL);
  const st = await ctx.storageState();
  await ctx.close();
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  const nu = await S.serverNu(URL);
  let autos = [];
  if (auto) {
    const b = await db.q("INSERT INTO bezit (account_id, soort, ref, inleg, sinds, data) VALUES (?, 'auto', ?, 0, ?, '{}')", [id, auto, new Date(nu - 3600000)]);
    autos = [{ id: Number(b.insertId), klasse: auto, bonus: { brik: 2, stad: 4, midden: 5, sport: 7, luxe: 8, exoot: 10 }[auto] }];
  }
  return { id, staat: st, autos };
}
// een open vluchtticket zoals routes/klus.js hem na een mislukte klus maakt (opgepakt, straf 5 min, geen sterren); de klus is
// er een van rang 0, zodat zijn kaart op Misdaden staat en de uitslag van de vlucht daar als banner komt (eenvoudronde E1)
async function zetVlucht(sp) {
  const nu = await S.serverNu(URL);
  const t = require('../../../server/routes/klus').maakUlid(nu);
  await db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, motor, zaad, start_op, status, uitslag)
    VALUES (?, ?, 'vlucht', 'zakkenrollen', 'klik', NULL, 1, ?, ?, 'open', ?)`, [t, sp.id, crypto.randomInt(0, 2 ** 31), new Date(nu),
    JSON.stringify({ _start: { klusTicket: 'x', klus: 'zakkenrollen', straf: 5, sterren: 0, vl: 0, autos: sp.autos, klusNr: 20 } })]);
  return t;
}
const vluchtRij = async t => { const r = (await db.q('SELECT status, spel, uitslag FROM klus_ticket WHERE id = ?', [t]))[0]; return Object.assign(r, { u: JSON.parse(r.uitslag) }); };
async function openKlussen(sp) {
  const o = { browser, URL };
  const r = await S.open(o, sp.staat, '/game/straat/klussen');
  await S.H.tot(r.page, () => !!document.querySelector('.vlucht__keuzes .knop'), null, 30000);
  return r;
}
// de uitslag van de vlucht staat als banner op de kaart van de klus; het keuzeblad is dicht
const BANNER = '[data-vak="kk-zakkenrollen"] .kk__uitslag';
const banner = page => S.H.tot(page, s => { const b = document.querySelector(s); return b && !/Wegkomen\?/i.test(b.innerText) && !document.querySelector('dialog.blad--keuze[open]') ? b.innerText : null; }, BANNER, 15000);
const knoppen = page => page.evaluate(() => [...document.querySelectorAll('.vlucht__keuzes .knop')].map(b => b.innerText.replace(/\s+/g, ' ').trim()));
// de vlucht spelen in de pagina: perfect (de goede beweging net na het teken) of niets
async function speelVlucht(page, spel, bot) {
  await S.begin(page);
  await S.verschuif(URL, 30000);                 // de server meet de speelduur op zijn eigen (nep-)klok
  if (bot === 'perfect') {
    let vorige = -1;
    for (;;) {
      const p = await plan(page, vorige);
      if (p.klaar) break;
      const codes = spel === 'rennen' ? [RENNEN[p.nodig]]
        : (p.blok ? ['rem'] : Array(Math.abs(p.d)).fill(p.d < 0 ? 'links' : 'rechts')).map(a => PLANKGAS[a]);
      for (let i = 0; i < codes.length; i++) { await H.naar(page, p.ts + i * 64); await page.keyboard.press(codes[i]); await page.clock.runFor(16); }
      vorige = p.ronde;
      if (p.ronde + 1 >= p.rondes) break;
    }
  }
  for (let i = 0; i < 800 && await page.evaluate(() => MG.huidig && MG.huidig.fase === 'spelen'); i++) await page.clock.runFor(50);
  return S.eind(page);
}

test('na een mislukte klus met kans op ontsnappen: keuze Rennen, Plankgas (met een auto in de garage) of Meegaan', { skip: process.env.OW_STROOM_URL ? 'geen database (OW_STROOM_URL)' : false }, async () => {
  const sp = await vluchter({ auto: 'sport' });
  const t = await zetVlucht(sp);
  const { context, page, fouten } = await openKlussen(sp);
  try {
    assert.deepEqual(await knoppen(page), ['Rennen, 33 tot 88% kans', 'Plankgas met je sport, 42 tot 88% kans', 'Meegaan']);
    assert.match(await page.evaluate(() => document.querySelector('.vlucht').innerText), /De politie heeft je\. Ren weg, geef plankgas met je auto of ga mee: dan zit je 4 minuten vast\./);
    await page.click('[data-actie="klus-vlucht-mee"]');
    assert.match(await banner(page), /^Meegegaan, \d+ minu(?:ut|ten) cel/i);
    const r = await vluchtRij(t);
    assert.deepEqual([r.status, r.u.meegegaan, r.u.ontsnapt], ['klaar', true, false]);
    assert.ok(r.u.cel && r.u.cel.duurS > 0);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('vlucht perfect en niets: de score telt in de vluchtkans (kans vooraf 45 + vaardigheid + autobonus + kleding − 6 × sterren bij s 0,3, 88 bij s 0,85; speeltest eenvoud punt 22)', { skip: process.env.OW_STROOM_URL ? 'geen database (OW_STROOM_URL)' : false }, async () => {
  for (const [spel, bot] of [['rennen', 'perfect'], ['plankgas', 'perfect'], ['rennen', 'niets']]) {
    const sp = await vluchter({ auto: 'sport' });
    const t = await zetVlucht(sp);
    const { context, page, fouten } = await openKlussen(sp);
    try {
      await page.click(`[data-actie="klus-vlucht"][data-arg="${spel === 'rennen' ? 'rennen' : 'plankgas:' + sp.autos[0].id}"]`);
      await S.wachtUitleg(page);
      const zin = await speelVlucht(page, spel, bot);
      const r = await vluchtRij(t);
      assert.equal(r.spel, spel);
      assert.equal(r.u.telt, 'gespeeld', JSON.stringify(r.u));
      const kv = 45 + (spel === 'plankgas' ? 7 : 0);
      if (bot === 'perfect') assert.ok(r.u.s >= 0.9, `${spel} perfect: ${r.u.s}`);
      else assert.equal(r.u.s, 0);
      assert.equal(r.u.kansVoor, kv);
      const top = Math.max(88, kv);
      assert.equal(r.u.kans, Math.round(Math.min(top, Math.max(5, r.u.s < 0.15 ? 5 : kv + (top - kv) * (r.u.s - 0.3) / 0.55)) * 10) / 10);
      assert.match(zin, r.u.ontsnapt ? /Ontkomen!/ : /Gepakt\./);
      assert.match(await banner(page), r.u.ontsnapt ? /^Ontkomen/i : /^Toch gepakt, \d+ minu(?:ut|ten) cel/i);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('vlucht: verversen midden in het spel zet je terug (Speel verder), overslaan geeft de overslaan-uitkomst, dubbele en vervalste einden', { skip: process.env.OW_STROOM_URL ? 'geen database (OW_STROOM_URL)' : false }, async () => {
  const sp = await vluchter();
  const t = await zetVlucht(sp);
  const { context, page, fouten } = await openKlussen(sp);
  try {
    assert.deepEqual(await knoppen(page), ['Rennen, 33 tot 88% kans', 'Meegaan']);
    await page.click('[data-actie="klus-vlucht"][data-arg="rennen"]');
    await S.begin(page);
    await page.clock.runFor(1500);
    // verversen: de keuze is gemaakt, dus Speel verder
    await page.clock.resume();
    await S.naar(page, URL + '/game/straat/klussen');
    await S.H.tot(page, () => !!document.querySelector('.vlucht__keuzes .knop'), null, 30000);
    assert.deepEqual(await knoppen(page), ['Speel verder']);
    // een vervalst einde (alles raak zonder invoer) en twee keer hetzelfde: één uitslag, de overslaan-uitkomst
    await S.verschuif(URL, 30000);
    const lijf = { ticket: t, s: 1, duur_ms: 9000, treffers: 5, missers: 0, fouten: 0, precies: 5, invoer: [], opdracht: Array.from(crypto.randomBytes(26), x => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[x & 31]).join('') };
    const [a, b] = await page.evaluate(async l => {
      const p = () => fetch('/api/klus/vlucht/einde', { method: 'POST', headers: { 'content-type': 'application/json', 'X-OW': '1' }, body: JSON.stringify(l) }).then(async r => [r.status, await r.json()]);
      return Promise.all([p(), p()]);
    }, lijf);
    assert.deepEqual([a[0], a[1].code, a[1].uitslag.telt, a[1].uitslag.s], [422, 'uitslag_klopt_niet', 'klopt_niet', 0.3]);
    assert.deepEqual(b[1].uitslag, a[1].uitslag, 'dubbel: dezelfde uitslag');
    const r = await vluchtRij(t);
    assert.deepEqual([r.status, r.u.s, r.u.kans], ['klaar', 0.3, 45]);

    // overslaan in de uitleg van een nieuwe vlucht: de overslaan-uitkomst
    const t2 = await zetVlucht(sp);
    await S.naar(page, URL + '/game/straat/klussen');
    await S.H.tot(page, () => !!document.querySelector('.vlucht__keuzes [data-arg="rennen"]'), null, 30000);
    await page.click('[data-actie="klus-vlucht"][data-arg="rennen"]');
    await S.overslaan(page);
    await banner(page);
    const r2 = await vluchtRij(t2);
    assert.deepEqual([r2.u.telt, r2.u.s, r2.u.kans], ['overgeslagen', 0.3, 45]);
    assert.deepEqual(fouten.filter(f => !/422/.test(f)), []);
  } finally { await context.close(); }
});
