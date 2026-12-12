#!/usr/bin/env node
'use strict';
// Maakt de schermbeelden van het spel voor de site opnieuw (A2-8): node scripts/site-beelden.js [opties]
//
//   --poort <n>      poort van de eigen server (standaard 3380; moet vrij zijn, boven 3200)
//   --alleen a,b     alleen deze beelden (namen zonder .webp, zie BEELDEN hieronder)
//   --kijk <map>     schrijft ook de ruwe PNG's daar (om te bekijken)
//   --uit <map>      schrijft de webp daar in plaats van in public/site/beeld/ (om eerst te vergelijken)
//
// Wat het doet, zonder iets van buiten: een tijdelijke database (ow_beeld_<pid>_…) met de migraties, een eigen server met
// OW_TEST=1, een gevulde stad (bewoners in elke familie) en één geloofwaardig account ("Dex Moreno", rang
// Gangster, geld op zak en op de bank, lid van Het Grote Huis, een paar klussen gedaan). Dan Chromium op 390 × 844 met
// pixelverhouding 2, en per beeld een scherm uit het spel zoals het nu is. Elk beeld komt in public/site/beeld/ als webp
// in twee maten: <naam>.webp (360 × 779) en <naam>-2x.webp (720 × 1558); de site kiest met srcset (public/site/v-tab.js).
// Daarna gaan server en database weer weg. Een beeld dat niet lukt, blijft zoals het was (het script meldt het en eindigt
// met code 1). Nodig: Playwright met Chromium en ImageMagick (convert met webp), net als scripts/beeld/maak.js.
//
// De groepseigenaar draait dit aan het eind van een ronde opnieuw, als de spelschermen zijn bijgewerkt. Daarna de server
// herstarten: de site leest public/site/beeld/ bij het opstarten (de ?v=<hash> in de pagina's verandert mee).

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const { tijdelijkeDb, dbEnv, geheimenEnv, SOCKET, GEBRUIKER } = require('../tests/hulp/omgeving');
const { startServer, wachtOp } = require('../tests/hulp/server');
const M = require('../server/db/migreer');
const { maakDb } = require('../server/db/pool');
const RANG = require('../gedeeld/regels/rangen');
const Persoon = require('../gedeeld/persoon/persoon');

const arg = process.argv.slice(2);
const optie = (n, d) => { const i = arg.indexOf('--' + n); return i >= 0 && arg[i + 1] ? arg[i + 1] : d; };
const POORT = Number(optie('poort', 3380));
const ALLEEN = optie('alleen', '') ? new Set(optie('alleen').split(',')) : null;
const KIJK = optie('kijk', null);
const UIT = path.resolve(optie('uit', path.join(ROOT, 'public', 'site', 'beeld')));

const BREED = 390, HOOG = 844, DPR = 2;                // telefoon; 360 × 779 en 720 × 1558 hebben dezelfde verhouding
const MATEN = [['', 360, 779, 76], ['-2x', 720, 1558, 72]];   // achtervoegsel, breedte, hoogte, webp-kwaliteit
const WW = 'nachtelijke rit langs de grachten';

const slaap = ms => new Promise(r => setTimeout(r, ms));
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function ulid() {
  let t = Date.now(), tijd = '';
  for (let i = 0; i < 10; i++) { tijd = ULID_TEKENS[t % 32] + tijd; t = Math.floor(t / 32); }
  let rest = '';
  for (const b of crypto.randomBytes(16)) rest += ULID_TEKENS[b % 32];
  return tijd + rest;
}
const sleutel = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

// ---------------------------------------------------------------- de stad vullen

// Bewoners: echte rijen in accounts, tegoed en familie_lid, zodat de families leden hebben en de ranglijst niet leeg is.
const VOOR = ['Sanne', 'Milo', 'Yara', 'Joey', 'Fenna', 'Rocco', 'Lotte', 'Kenzo', 'Noor', 'Bram', 'Demi', 'Tygo', 'Ilse',
  'Jairo', 'Romy', 'Sem', 'Lieke', 'Dani', 'Mats', 'Zoë', 'Ricardo', 'Esmee', 'Finn', 'Naomi', 'Joep', 'Liv'];
const ACHTER = ['Vlam', 'Kok', 'Bos', 'Dijk', 'Smit', 'Prins', 'Wolf', 'Ruiter', 'Mulder', 'de Haan', 'Visser', 'Bakker',
  'Jansen', 'Brands', 'Hendriks', 'Peeters', 'Koster', 'Graaf'];
const BIJNAAM = ['Rooie Ria', 'Kleine Bas', 'Gouden Gijs', 'Stille Willem', 'Tante Toos', 'Snelle Jelle', 'De Notaris',
  'Lange Leo', 'Mooie Mo', 'Harde Henk'];

async function vulStad(db, nu) {
  const FAM = require('../gedeeld/data/families');
  const rnd = (() => { let s = 1234567; return () => ((s = (s * 48271) % 2147483647) / 2147483647); })();
  const namen = new Set();
  const lijst = BIJNAAM.slice();
  while (lijst.length < 150) {
    const n = `${VOOR[Math.floor(rnd() * VOOR.length)]} ${ACHTER[Math.floor(rnd() * ACHTER.length)]}`;
    if (n.length <= 16 && !namen.has(n)) { namen.add(n); lijst.push(n); }
  }
  // grotere families onderaan de lijst (de lage rangen) en kleinere bovenin
  const gewicht = FAM.FAMILIES.map(f => Math.max(2, 26 - f.vanafRang * 2));
  const som = gewicht.reduce((a, b) => a + b, 0);
  let i = 0;
  for (const naam of lijst) {
    const nr = ++i;
    const xp = Math.round(300 + Math.pow(rnd(), 2.2) * 180000);
    const rang = RANG.stand(xp).rang;
    const dagen = 2 + Math.floor(rnd() * 40);
    const gemaakt = new Date(nu - dagen * 864e5);
    const r = await db.q(`INSERT INTO accounts (naam, naam_klein, straatnaam, straatnaam_sleutel, ww_hash, geboren, voorwaarden_versie,
      gemaakt_op, gezien_op) VALUES (?, ?, ?, ?, 'geen', '1994-05-01', 1, ?, ?)`,
    [`bewoner${nr}`, `bewoner${nr}`, naam, sleutel(naam) + nr, gemaakt, new Date(nu - Math.floor(rnd() * 6 * 3600e3))]);
    const id = r.insertId;
    const zwart = Math.round(rnd() * 60000) * 100, bank = Math.round(rnd() * 250000) * 100;
    await db.q('INSERT INTO tegoed (account_id, zwart, bank, xp, rang, vermogen, bijgewerkt_op) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, zwart, bank, xp, rang, zwart + bank, new Date(nu)]);
    // een familie die bij de rang past (gewogen); een deel hoort nergens bij
    if (rnd() < 0.12) continue;
    const mag = FAM.FAMILIES.filter(f => f.vanafRang <= rang && !f.eisen);
    if (!mag.length) continue;
    let t = rnd() * mag.reduce((a, f) => a + gewicht[f.nr], 0), f = mag[0];
    for (const x of mag) { t -= gewicht[x.nr]; if (t <= 0) { f = x; break; } }
    await db.q('INSERT INTO familie_lid (account_id, familie_id, eer, sinds, actief_op) VALUES (?, ?, ?, ?, ?)',
      [id, f.id, Math.round(rnd() * 900), gemaakt, new Date(nu - Math.floor(rnd() * 20 * 3600e3))]);
  }
  void som;
  return lijst.length;
}

// ---------------------------------------------------------------- de speler

function api(o, ctx) {
  const h = { Origin: o.URL, 'X-OW': '1', 'Sec-Fetch-Site': 'same-origin' };
  return {
    get: async p => { const r = await ctx.request.get(o.URL + p, { headers: h }); return { status: r.status(), body: await r.json().catch(() => null) }; },
    post: async (p, data) => {
      const r = await ctx.request.post(o.URL + p, { headers: h, data: Object.assign({ opdracht: ulid() }, data) });
      return { status: r.status(), body: await r.json().catch(() => null) };
    }
  };
}

async function serverNu(o) { return Number((await fetch(o.URL + '/api/gezond')).headers.get('x-ow-tijd')) || Date.now(); }

// Een klus snel doen (zonder spel). Opgepakt of op de vlucht: meegaan, en daarna weer vrij (de beelden willen een vrije speler).
async function klus(o, a, accountId, id) {
  await o.db.q('DELETE FROM wacht WHERE account_id = ?', [accountId]);     // geen wachttijd tussen twee klussen
  await slaap(2100);                                                       // hooguit één start per 2 s
  const r = await a.post('/api/klus/overslaan', { klus: id, bron: 'klik' });
  if (r.status !== 200) { console.warn(`  klus ${id}: ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`); return r; }
  const v = r.body && r.body.uitslag && r.body.uitslag.vlucht;
  if (v && v.ticket) await a.post('/api/klus/vlucht/stop', { ticket: v.ticket, keuze: 'meegaan' });
  return r;
}

async function maakSpeler(o, browser) {
  const ctx = await browser.newContext();
  const a = api(o, ctx);
  const reg = await ctx.request.post(o.URL + '/api/registreer', { headers: { Origin: o.URL, 'X-OW': '1' },
    data: { naam: 'Dex_Moreno', ww: WW, maand: 9, jaar: 1997 } });
  if (reg.status() !== 201) throw new Error(`registreren: ${reg.status()} ${await reg.text()}`);
  await a.post('/api/spel/claim', {});
  const persoon = Persoon.schoon(Persoon.VOORBEELDEN[2]);
  const p = await a.post('/api/persoon', { persoon, straatnaam: 'Dex Moreno', naam_auto: false });
  if (p.status !== 200) throw new Error(`personage: ${p.status} ${JSON.stringify(p.body)}`);
  const id = Number((await o.db.q("SELECT id FROM accounts WHERE naam_klein = 'dex_moreno'"))[0].id);

  // de eerste klussen echt (grootboek, opdracht van Mo, doelen)
  for (const k of ['bedelen', 'zakkenrollen', 'winkeldief']) { await klus(o, a, id, k); await vrij(o, id); }
  // Mo's tweede opdracht: een achtergrond kiezen
  const ag = await a.post('/api/achtergrond/kies', { achtergrond: 'zakkenroller' });
  if (ag.status !== 200) console.warn(`  achtergrond: ${ag.status} ${JSON.stringify(ag.body).slice(0, 160)}`);
  // hogerop: rang Gangster, een week in het spel, geld op zak en op de bank
  const xp = RANG.RANGEN[8].xp + 3400;
  const nu = await serverNu(o);
  await o.db.q('UPDATE tegoed SET xp = ?, rang = ?, zwart = ?, bank = ?, kluis = ? WHERE account_id = ?',
    [xp, RANG.stand(xp).rang, 1438000, 5210000, 860000, id]);
  await o.db.q('UPDATE accounts SET gemaakt_op = ? WHERE id = ?', [new Date(nu - 9 * 864e5), id]);
  for (const k of ['havenroute', 'zuidas', 'horloge', 'uithalen']) { await klus(o, a, id, k); await vrij(o, id); }
  // getraind (Mo's laatste opdracht, en de pagina Trainen is niet leeg)
  for (const [v, n] of [['conditie', 4], ['kracht', 3], ['behendigheid', 3], ['charisma', 2], ['rijden', 2]]) {
    await o.db.q("INSERT INTO vaardigheid (account_id, soort, sleutel, niveau, punten) VALUES (?, 'training', ?, ?, 0) ON DUPLICATE KEY UPDATE niveau = VALUES(niveau)", [id, v, n]);
  }
  // het casino: uitleg gelezen (18+), zoals bij de ingang
  await o.db.q('INSERT INTO casino_speler (account_id, bevestigd_op) VALUES (?, ?) ON DUPLICATE KEY UPDATE bevestigd_op = VALUES(bevestigd_op)', [id, new Date(nu)]);
  const f = await a.post('/api/familie/kies', { familie: 'gambrino' });
  if (f.status !== 200) console.warn(`  familie kiezen: ${f.status} ${JSON.stringify(f.body)}`);
  await o.db.q("UPDATE familie_lid SET eer = 412, sinds = ? WHERE account_id = ?", [new Date(nu - 6 * 864e5), id]);
  await vrij(o, id);
  const staat = await ctx.storageState();
  await ctx.close();
  // één keer het spel open: de browser hoort van de server wat Mo's opdrachten zijn en bewaart dat in de stand
  const w = await open(o, browser, staat, '/game');
  await w.page.evaluate(() => OW.eersteDag && OW.eersteDag.vraag());
  await slaap(3000);
  await w.context.close();
  return { id, staat };
}

// vrij, uitgerust en zonder open tickets (na de klussen van hierboven)
async function vrij(o, id) {
  const nu = await serverNu(o);
  await o.db.q('UPDATE justitie SET cel_tot = NULL, cel_sinds = NULL, cel_reden = NULL, ziekenhuis_tot = NULL WHERE account_id = ?', [id]);
  await o.db.q("UPDATE klus_ticket SET status = 'verlopen', klaar_op = ? WHERE account_id = ? AND status = 'open'", [new Date(nu), id]);
  await o.db.q('UPDATE bron SET energie_w = 148, energie_t = ?, hp_w = 100, hp_t = ?, hitte_w = 18, hitte_t = ? WHERE account_id = ?',
    [new Date(nu), new Date(nu), new Date(nu), id]);
  await o.db.q('DELETE FROM wacht WHERE account_id = ?', [id]);
}

async function opsluiten(o, id, minuten, reden) {
  const bron = require('../server/lib/bron');
  const opdracht = require('../server/lib/opdracht');
  const nu = await serverNu(o);
  await opdracht.voer(o.db, { accountId: id, sleutel: null, route: 'beeld/bajes', nu }, async c => {
    const st = await bron.laad(c.c, id, c.nu);
    st.cel = null;
    await bron.zetCel(c, st, { straf: minuten, reden, beslag: false });
    await bron.bewaar(c.c, id, st, c.nu);
  });
}

// ---------------------------------------------------------------- browser

async function tot(page, fn, arg, ms = 30000) {
  const eind = Date.now() + ms;
  for (;;) {
    const v = await page.evaluate(fn, arg).catch(() => null);
    if (v) return v;
    if (Date.now() > eind) throw new Error('niet gehaald: ' + fn.toString().slice(0, 100));
    await slaap(50);
  }
}

async function open(o, browser, staat, pad, opt = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: BREED, height: HOOG }, deviceScaleFactor: DPR,
    isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: opt.rustig ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  const fouten = [];
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', r => (r.request().url().startsWith(o.URL) || r.request().url().startsWith('data:') ? r.continue() : r.abort()));
  if (opt.nepklok) await page.clock.install();
  await page.goto(o.URL + pad, { waitUntil: 'load', timeout: 90000 });
  await tot(page, () => window.OW && OW.gestart === true && OW.router && OW.router.huidig, null, 60000);
  return { context, page, fouten };
}

// meldingen die toevallig open staan (toast, welkom) weg; het beeld laat het scherm zelf zien
async function rustig(page) {
  // uitlegwijzers voor nieuwe spelers: Begrepen, zoals een speler die al een week speelt ze heeft weggeklikt
  for (const k of await page.locator('button', { hasText: /^\s*Begrepen\s*$/ }).all()) {
    if (await k.isVisible().catch(() => false)) await k.click().catch(() => {});
  }
  await page.addStyleTag({ content: '.toast,.toasts,[data-toast],.melding-zwevend{display:none!important}' }).catch(() => {});
  await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  await slaap(400);
}

// Een minigame midden in het spelen, met je eigen personage, op de nep-klok van de browser (zoals tests/speel/mg/).
// na: hoeveel ms na de start van het spelen de foto valt.
async function minigame(o, b, sp, spel, zaad, na) {
  const { context, page } = await open(o, b, sp.staat, '/game/proef', { nepklok: true });
  const mg = await page.evaluate(() => OW.opstart.bundels && OW.opstart.bundels.mg);
  await page.addScriptTag({ url: mg });
  await tot(page, s => window.MG && MG.def && !!MG.def(s), spel);
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 2000);
  await page.clock.fastForward(2500);
  await page.evaluate(([s, z]) => { MG.speel(s, { zaad: z, rangKlus: 0 }).catch(() => {}); }, [spel, zaad]);
  await tot(page, () => MG.huidig && MG.huidig.klaar && MG.huidig.fase === 'uitleg');
  await page.keyboard.press('Enter');
  for (let t = 0; t < 2000; t += 200) await page.clock.fastForward(200);
  await page.clock.runFor(1032);
  for (let t = 0; t < na; t += 32) await page.clock.runFor(Math.min(32, na - t));
  await page.evaluate(() => document.fonts && document.fonts.ready);
  return { context, page };
}

const BEELDEN = {
  // Start: geld, energie en het volgende doel bovenin, je personage in de straat
  async 'spel-start'(o, b, sp) {
    const { context, page } = await open(o, b, sp.staat, '/game');
    await tot(page, () => { const c = document.querySelector('.straatbeeld__pop'); return c && !c.hidden && c.width > 1; });
    await rustig(page);
    return { context, page };
  },
  // Klussen: de lijst van je rang met kans en buit
  async 'spel-klus'(o, b, sp) {
    const { context, page } = await open(o, b, sp.staat, '/game/straat/klussen');
    await tot(page, () => document.querySelectorAll('#pagina [data-arg]').length > 3);
    await rustig(page);
    return { context, page };
  },
  // Familie: jouw familie, je eer en de strijd om de stad
  async 'spel-familie'(o, b, sp) {
    const { context, page } = await open(o, b, sp.staat, '/game/jij/familie');
    await tot(page, () => /Het Grote Huis/.test(document.querySelector('#pagina').innerText));
    await rustig(page);
    return { context, page };
  },
  // Casino: roulette met spelgeld, na een draai
  async 'casino-roulette'(o, b, sp) {
    const { context, page } = await open(o, b, sp.staat, '/game/casino/roulette');
    await tot(page, () => document.querySelector('.rl__vak[data-zet="rood"]'), null, 30000);
    await rustig(page);
    const zet = async () => {
      await page.locator('.rl__fiche-keus').nth(1).click();
      // € 20 op rood en € 5 op 17 en 23: rood of 17 is winst (meer terug dan de inzet van € 30)
      for (const z of ['rood', 'rood', 'rood', 'nummer:17', 'nummer:23']) await page.click(`.rl__vak[data-zet="${z}"]`);
    };
    await zet();
    // draaien tot er een keer iets gewonnen wordt (hooguit acht keer). De bal ligt na 6,5 s; de uitslag staat dan ruim een
    // seconde over het wiel: daar valt de foto.
    for (let i = 0; i < 8; i++) {
      await page.getByRole('button', { name: /^Draai/ }).click();
      await slaap(6900);
      if (await page.evaluate(() => /Je wint/.test(document.body.innerText))) break;
      await slaap(2500);
      const herhaal = page.locator('[data-rl="herhaal"]');
      if (await herhaal.isEnabled().catch(() => false)) await herhaal.click(); else await zet();
    }
    return { context, page };
  },
  // Zakkenrollen (grab): wachten tot je doelwit wegkijkt
  'mg-grab': (o, b, sp) => minigame(o, b, sp, 'grab', Number(process.env.ZAAD_GRAB || 9), Number(process.env.NA_GRAB || 1200)),
  // Gesprek (talk): kies wat past bij hoe hij zich voelt
  'mg-talk': (o, b, sp) => minigame(o, b, sp, 'talk', Number(process.env.ZAAD_TALK || 9), Number(process.env.NA_TALK || 2600)),
  // Bajes: als laatste, want daarna zit de speler vast
  async 'spel-bajes'(o, b, sp) {
    await opsluiten(o, sp.id, 38, 'klus:juwelier');
    const { context, page } = await open(o, b, sp.staat, '/game/bajes');
    await tot(page, () => document.querySelector('[data-actie="bajes-spel"]'));
    await rustig(page);
    return { context, page };
  }
};
const VOLGORDE = ['spel-start', 'spel-klus', 'spel-familie', 'casino-roulette', 'mg-grab', 'mg-talk', 'spel-bajes'];

function schrijfWebp(png, naam) {
  for (const [achter, b, h, q] of MATEN) {
    const doel = path.join(UIT, `${naam}${achter}.webp`);
    execFileSync('convert', [png, '-filter', 'Lanczos', '-resize', `${b}x${h}!`, '-strip', '-quality', String(q),
      '-define', 'webp:method=6', '-define', 'webp:sns-strength=40', doel]);
  }
}

async function main() {
  if (!(POORT > 3200)) throw new Error('kies een poort boven 3200');
  const tdb = await tijdelijkeDb('beeld');
  let server = null, browser = null, db = null;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ow-site-beelden-'));
  const mislukt = [];
  try {
    await M.migreer(tdb.pool);
    db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 3 });
    server = await startServer({ poort: POORT, env: Object.assign({ NODE_ENV: 'test', OW_TEST: '1', OW_DEV: '0',
      OW_BETAAL: 'nep' }, dbEnv(tdb.naam), geheimenEnv()), wachtMs: 60000 });
    const URL = server.url;
    await wachtOp(async () => !server.gestopt() && (await fetch(URL + '/api/gezond').then(r => r.status === 200, () => false)), { ms: 60000, stap: 250 })
      .catch(() => { throw new Error(`eigen server niet gezond:\n${server.uitvoer().slice(-2000)}`); });
    const o = { URL, db };
    browser = await chromium.launch();
    console.log(`server ${URL}, database ${tdb.naam}`);
    console.log(`stad: ${await vulStad(db, await serverNu(o))} bewoners`);
    const sp = await maakSpeler(o, browser);
    console.log('speler: Dex Moreno');
    for (const naam of VOLGORDE) {
      if (ALLEEN && !ALLEEN.has(naam)) continue;
      try {
        const { context, page } = await BEELDEN[naam](o, browser, sp);
        const png = path.join(tmp, naam + '.png');
        await page.screenshot({ path: png });
        await context.close();
        schrijfWebp(png, naam);
        if (KIJK) { fs.mkdirSync(KIJK, { recursive: true }); fs.copyFileSync(png, path.join(KIJK, naam + '.png')); }
        const g = MATEN.map(([a]) => `${(fs.statSync(path.join(UIT, `${naam}${a}.webp`)).size / 1024).toFixed(1)} KB`).join(' / ');
        console.log(`  ${naam}: ${g}`);
      } catch (e) {
        mislukt.push(naam);
        console.error(`  ${naam}: MISLUKT ${e.message}`);
      }
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) await server.stop();
    if (db) await db.sluit().catch(() => {});
    await tdb.weg();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  if (mislukt.length) { console.error(`niet gelukt: ${mislukt.join(', ')}`); process.exitCode = 1; }
}

main().catch(e => { console.error(e.stack || e.message); process.exitCode = 1; });
