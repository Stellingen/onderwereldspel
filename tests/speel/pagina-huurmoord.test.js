'use strict';
// M2-19 in de browser: Straat › Huurmoord, alleen computerdoelwitten (ontwerp 03 §4.3, 01 §11).
//  1. onder Soldaat: een slot met wanneer het opengaat; vanaf Soldaat de contracten, één h1, geen fout en geen zijwaarts
//     scrollen op 390 en 1440 in Nacht en Dag; de wachttijden per lidmaatschap staan erbij;
//  2. aannemen via het blad (alleen het id van het contract gaat naar de server), de voorbereiding met afteller,
//     afzeggen met een vraag en daarna de wachttijd tot een nieuw contract;
//  3. toeslaan na de voorbereiding: energie eraf, het spel (MG.speel uit de bundel mg; het spelen zelf is vervangen door
//     een spel dat meteen klaar is) en de nasleep met de uitslag van de server;
//  4. de wraak: een rode balk met afteller, "Laat maar lopen" rondt hem af.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const persoonHulp = require('../hulp/persoon');
const RANG = require('../../gedeeld/regels/rangen');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');

const PAD = '/game/straat/huurmoord';
let browser, db;

async function nieuwAccount(voor, xp) {
  const ctx = await browser.newContext();
  const naam = `${voor}_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  await persoonHulp.geefPersoon(ctx.request, URL);
  const staat = await ctx.storageState();
  await ctx.close();
  const [[a]] = await db.query('SELECT id FROM accounts WHERE naam = ?', [naam]);
  await db.query('UPDATE tegoed SET xp = ?, rang = ? WHERE account_id = ?', [xp, RANG.stand(xp).rang, a.id]);
  return { naam, staat, id: a.id };
}

test.before(async () => {
  browser = await chromium.launch();
  db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, timezone: 'Z' });
});
test.after(async () => { if (browser) await browser.close(); if (db) await db.end(); });

async function open(acc, { breed = 390, thema = 'nacht' } = {}) {
  const context = await browser.newContext({ storageState: acc.staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.goto(URL + PAD, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.router.huidig && OW.router.huidig.id === 'straat-huurmoord');
  return { context, page, fouten };
}
async function herbouw(page) {
  await page.evaluate(p => { OW.ga('/game'); OW.ga(p); }, PAD);
  await page.waitForLoadState('networkidle');
}
const tekst = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }, sel).then(x => x.replace(/\s+/g, ' ').trim());

test('slot onder Soldaat; vanaf Soldaat contracten, één h1, geen fout en geen zijwaarts scrollen op 390 en 1440', async () => {
  const laag = await nieuwAccount('Laag', 1000);
  {
    const { context, page, fouten } = await open(laag);
    try {
      await page.waitForSelector('.werk-slot');
      assert.match(await tekst(page, '.werk-slot'), /^Contracten gaan open bij Soldaat\. Je hebt nog [\d.]+ XP nodig\./);
      assert.equal(await page.locator('#pagina h1').count(), 1);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
  const acc = await nieuwAccount('Hoog', RANG.RANGEN[10].xp);
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open(acc, { breed, thema });
    try {
      await page.waitForSelector('.hm-rij');
      const uit = await page.evaluate(() => ({
        titel: document.title, h1: document.querySelectorAll('#pagina h1').length,
        rijen: [...document.querySelectorAll('.hm-rij .rij__titel')].map(e => e.textContent),
        scroll: [document.documentElement.scrollWidth, innerWidth], fouten: OW.fouten.length,
        breder: [...document.querySelectorAll('#pagina *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className).slice(0, 3)
      }));
      assert.equal(uit.titel, 'Huurmoord · Onderwereld');
      assert.equal(uit.h1, 1);
      // Soldaat ziet de contracten tot Huurmoordenaar (twee rangen vooruit), de rest als één regel
      assert.equal(uit.rijen.length, 5);
      assert.ok(uit.rijen.includes('De Kassier'));
      assert.match(await tekst(page, '.klus-rest'), /^Daarna nog 7 contracten bij hogere rangen\.$/);
      assert.ok(uit.scroll[0] <= uit.scroll[1], `zijwaarts scrollen ${breed} ${thema}: ${uit.scroll}`);
      assert.deepEqual(uit.breder, []);
      assert.equal(uit.fouten, 0);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('aannemen, voorbereiden, afzeggen met een vraag, toeslaan met het spel en de nasleep', async () => {
  const acc = await nieuwAccount('Doel', RANG.RANGEN[10].xp);
  const { context, page, fouten } = await open(acc, { breed: 1440 });
  try {
    await page.waitForSelector('.hm-rij');
    // wachttijden per lidmaatschap
    await page.click('.hm-lopend .werk-meer summary');
    const lid = await page.evaluate(() => [...document.querySelectorAll('.hm-lopend .werk-lid tbody tr')].map(tr => [...tr.children].map(c => c.textContent)));
    // staand: per lidmaatschap een rij (op een telefoon breken de cellen anders woord voor woord)
    assert.deepEqual(lid, [['Gratis jij', '20 tot 60 min', '2 uur'], ['VIP', '17 tot 50 min', '1 uur 40 min'], ['High roller', '14 tot 43 min', '1 uur 26 min']]);   // wachten ÷ de lijn (1,2 en 1,4; L1)
    // het blad van De Kassier en aannemen. Het blad noemt het spel dat je echt speelt (Opdracht), de beloning en het beslag
    // met de grens (hertest punt 1 en 2; eerder stond hier het spel van de voorbereiding, Sluipen); de server krijgt alleen het id van het contract
    const verzoeken = [];
    page.on('request', r => { if (r.method() === 'POST' && r.url().includes('/api/huurmoord/')) verzoeken.push([r.url().split('/api')[1], r.postDataJSON()]); });
    await page.waitForFunction(() => window.MG && typeof MG.speel === 'function');
    await page.click('[data-actie="hm-kies"][data-arg="c01"]');
    await page.waitForSelector('dialog.blad--hm[open]');
    assert.match(await tekst(page, 'dialog.blad--hm'), /De Kassier.*Haal De Kassier van het bord\..*Kost\s*\d+ energie.*Voorbereiding\s*\d+ min.*Spel\s*Opdracht.*Beloning\s*€ [\d.]+ tot € [\d.]+/i);
    assert.match(await tekst(page, 'dialog.blad--hm [data-hm-beslag]'), /5% van je contant, hooguit € [\d.]+\. Nu zou dat € [\d.,]+ zijn\./);
    assert.match(await tekst(page, '.hm-rij'), /spel: Opdracht/);
    await page.click('dialog.blad--hm [data-actie="hm-aannemen"]');
    await page.waitForSelector('dialog.blad--hm', { state: 'detached' });
    await page.waitForSelector('.hm-dossier .hm-stap');
    assert.deepEqual(Object.keys(verzoeken[0][1]).sort(), ['contract', 'opdracht']);
    assert.equal(verzoeken[0][1].contract, 'c01');
    assert.match(await tekst(page, '.hm-stap .meter__rij'), /^Voorbereiding klaar over \d+:\d\d$/);
    // toeslaan kan nog niet: de knop zegt waarom
    await page.click('[data-actie="hm-toeslaan"]');
    await page.waitForFunction(() => /Voorbereiding klaar over/.test(document.getElementById('sr-status').textContent) || [...document.querySelectorAll('.melding')].some(m => /Voorbereiding klaar over/.test(m.textContent)));
    // afzeggen vraagt eerst
    await page.click('[data-actie="hm-afzeggen"]');
    await page.waitForSelector('dialog.blad--midden[open]');
    assert.match(await tekst(page, 'dialog.blad--midden'), /Contract afzeggen\?.*een nieuw contract kan pas over 2 uur\..*Afzeggen.*Contract houden/i);
    await page.click('dialog.blad--midden [data-actie="hm-afzeggen-ja"]');
    await page.waitForSelector('.hm-leeg__wacht');
    assert.match(await tekst(page, '.hm-leeg__wacht'), /^Een nieuw contract kan over \d+:\d\d:\d\d$|^Een nieuw contract kan over 1 uur \d+ min$|^Een nieuw contract kan over 2 uur$/);
    // de wachttijd weg (database), opnieuw aannemen en de voorbereiding voorbij laten zijn
    await db.query("DELETE FROM wacht WHERE account_id = ? AND sleutel = 'huurmoord:nieuw'", [acc.id]);
    await herbouw(page);
    await page.waitForSelector('[data-actie="hm-kies"][data-arg="c01"]');
    await page.click('[data-actie="hm-kies"][data-arg="c01"]');
    await page.click('dialog.blad--hm [data-actie="hm-aannemen"]');
    await page.waitForSelector('.hm-dossier .hm-stap');
    await db.query("UPDATE opdracht_doel SET klaar_op = DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 1 SECOND) WHERE account_id = ? AND status = 'voorbereiding'", [acc.id]);
    await herbouw(page);
    await page.waitForSelector('.hm-stap.is-klaar');
    // het spel zelf is vervangen door een spel dat meteen klaar is
    await page.evaluate(() => {
      MG.speel = async (id, o) => {
        window.__spel = { id, zaad: o.zaad, ticket: o.ticket };
        const u = { ok: true, s: 1, treffers: 5, missers: 0, fouten: 0, precies: 5, duur_ms: 50, voorServer: { invoer: [], stats: {} } };
        await o.naAfloop(u);
        return u;
      };
    });
    const voor = await page.evaluate(() => ({ energie: T.bron.energie, xp: T.tegoed.xp }));
    await page.click('[data-actie="hm-toeslaan"]');
    await page.waitForSelector('.hm-nasleep .uitslag__kop');
    const na = await page.evaluate(() => ({ spel: window.__spel, energie: T.bron.energie, xp: T.tegoed.xp,
      tekst: document.querySelector('.hm-nasleep').innerText.replace(/\s+/g, ' ') }));
    assert.equal(na.spel.id, 'opdracht');            // toeslaan speelt altijd het opdrachtspel (M2-MG groep 5)
    assert.match(na.spel.ticket, /^[0-9A-Z]{26}$/);
    assert.ok(na.energie < voor.energie, 'energie eraf');
    assert.ok(na.xp > voor.xp, 'XP erbij');
    assert.match(na.tekst, /Nasleep · De Kassier/i);
    assert.doesNotMatch(na.tekst, /-\d/, 'minteken, geen streepje');
    assert.match(na.tekst, /(Van het bord|Doelwit ontsnapt|Gepakt!)/i);
    assert.match(na.tekst, /Dit ging sneller dan kan\. Het telt als slordig gespeeld\./);
    assert.match(na.tekst, /\+\d+ XP.*\+15 hitte/);
    assert.match(na.tekst, /Je kans was \d+%\./);
    assert.deepEqual(verzoeken.map(v => v[0]), ['/huurmoord/aannemen', '/huurmoord/afzeggen', '/huurmoord/aannemen', '/huurmoord/start', '/huurmoord/einde']);
    for (const [, lijf] of verzoeken) for (const v of ['doelwit', 'speler', 'account', 'naam']) assert.equal(lijf[v], undefined);
    // de browser meldt het antwoord 422 (te snel) zelf in de console; dat is hier de bedoeling
    assert.deepEqual(fouten.filter(f => !/status of 422/.test(f)), []);
    assert.deepEqual(await page.evaluate(() => OW.fouten), []);
  } finally { await context.close(); }
});

test('wraak: rode balk met afteller, laten lopen rondt hem af', async () => {
  const acc = await nieuwAccount('Wraak', RANG.RANGEN[10].xp);
  const [r] = await db.query(`INSERT INTO opdracht_doel (account_id, contract, status, aangenomen_op, klaar_op, afgerond_op)
    VALUES (?, 'c01', 'klaar', DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 1 HOUR), DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 30 MINUTE), UTC_TIMESTAMP(3))`, [acc.id]);
  await db.query(`INSERT INTO wraak (account_id, opdracht_id, status, begin_op, resterend_ms, laatst_op) VALUES (?, ?, 'open', UTC_TIMESTAMP(3), 1500000, UTC_TIMESTAMP(3))`,
    [acc.id, r.insertId]);
  const { context, page, fouten } = await open(acc, { breed: 390 });
  try {
    await page.waitForSelector('.wraak');
    assert.equal(await page.getAttribute('.wraak', 'role'), 'alert');
    assert.match(await tekst(page, '.wraak'), /Ze komen verhaal halen.*nog 2\d:\d\d.*Deze tijd loopt alleen terwijl je speelt\..*Erop af voor \d+ energie.*Laat maar lopen/i);   // kop in kapitalen (T1)
    assert.match(await tekst(page, '.sfeer__chips'), /Ze komen verhaal halen/);
    await page.click('[data-actie="hm-wraak"][data-arg="weigeren"]');
    await page.waitForSelector('.wraak--klaar');
    assert.equal(await tekst(page, '.wraak--klaar'), 'Je liet het lopen.');
    const [[w]] = await db.query('SELECT status FROM wraak WHERE account_id = ?', [acc.id]);
    assert.equal(w.status, 'geweigerd');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
