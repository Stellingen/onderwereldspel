'use strict';
// M2-20 in de browser: Jij (lijst met zoeken), Jij › Familie en Jij › Ranglijst (ontwerp 03 §3.1 en §4.8, 01 §11).
//  1. Jij (19 december): kop JIJ, compact blok met personage, rang en lidlabel, het raster van alle open plekken in
//     gekleurde groepen met een regel stand, dicht hooguit één rij; voor een nieuwe speler binnen anderhalf scherm op 390;
//     zoeken vindt ook wat dicht is (met de rang), / zet de focus in het veld, Enter gaat naar de eerste uitkomst.
//  2. Familie: de twaalf families met hun eis, lid worden en weggaan (met vraag), stand en afteller, slag en duel eerlijk
//     uit zolang het spel er niet is, een fout van de server in gewone woorden.
//  3. Ranglijst: vijf lijsten met tabs (ook met de pijltjes), filter alleen gratis, je eigen plek met buren, verder laden
//     bij het einde zonder dat rijen verspringen, rivalen met het label computer.
// Draait tegen OW_TEST_URL met database OW_TEST_DB_NAAM (eigen server: zie het eindverslag van M2-20).
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const { maakDb } = require('../../server/db/pool');
const opdracht = require('../../server/lib/opdracht');
const taak = require('../../server/taken/ranglijst');
const RANGEN = require('../../gedeeld/regels/rangen');
const LID = require('../../gedeeld/regels/lid');

const DAG = 864e5;
let browser, db;

async function speler({ xp = RANGEN.RANGEN[7].xp } = {}) {   // Ritselaar, stap 1 (XP uit rangen.js, M2-25)
  const ctx = await browser.newContext();
  const naam = `Jij_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  const staat = await ctx.storageState();
  await ctx.close();
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/jij', nu: Date.now() }, async o => {
    if (xp) await o.boek('xp', xp, 'start');
  });
  return { id, naam, staat };
}

// andere spelers met verschillende XP, zodat de ranglijst meer dan één pagina heeft
async function buren(n) {
  const nu = Date.now(), tag = crypto.randomBytes(3).toString('hex');
  for (let i = 0; i < n; i++) {
    const nm = `Buur ${tag} ${i}`;
    const xp = 200000 - i * 1500;
    const r = await db.q('INSERT INTO accounts SET ?', [{ naam: `B${tag}${i}`, naam_klein: `b${tag}${i}`, straatnaam: nm, straatnaam_sleutel: nm.toLowerCase(),
      ww_hash: 'x', geboren: '1995-03-01', voorwaarden_versie: 1, tier: i % 5 === 0 ? 1 : 0, gemaakt_op: new Date(nu - 30 * DAG) }]);
    await db.q('INSERT INTO tegoed (account_id, xp, rang, bijgewerkt_op) VALUES (?, ?, ?, ?)', [r.insertId, xp, RANGEN.stand(xp).rang, new Date(nu)]);
  }
}

async function open(staat, { breed = 390, thema = 'nacht', pad = '/game/jij' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  // de tekenaar van personen (M3) wordt verbouwd; zijn fouten horen niet bij deze pagina's
  const vreemd = t => /status of 409|persoon-lijst|houding\.js|schil personage/.test(t);
  page.on('console', m => { if (m.type() === 'error' && !vreemd(m.text())) fouten.push(m.text()); });
  page.on('pageerror', e => { if (!vreemd(e.message)) fouten.push(e.message); });
  await page.route('**/*', route => {
    const u = route.request().url();
    if (!u.startsWith(URL) && !u.startsWith('data:')) return route.abort();
    return route.continue();
  });
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.teksten && OW.teksten.jij);
  return { context, page, fouten };
}
const breedte = page => page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);

test.before(async () => {
  browser = await chromium.launch();
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, naam: DB_NAAM }, null, { connectionLimit: 3 });
});
test.after(async () => {
  if (browser) await browser.close();
  if (db) await db.sluit();
});

test('Jij: kop, compact blok met personage, het raster van alle plekken met stand; 390 en 1440 in Nacht en Dag', async () => {
  // eenvoudronde 19 december: Jij is de kaart van het hele spel, zoals Meer in het oude spel
  const { staat } = await speler();
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open(staat, { breed, thema });
    try {
      await page.waitForSelector('.jij-raster .jij-tegel');
      // de stand komt van de server (training, werk, ranglijst): wachten tot hij er staat
      await page.waitForFunction(() => /\d/.test(document.querySelector('[data-k="werk"] .jij-tegel__stand').textContent)
        && /#/.test(document.querySelector('[data-k="ranglijst"] .jij-tegel__stand').textContent));
      const tekent = await page.evaluate(() => { try { OW.Persoon.beeldNu(OW.Persoon.VOORBEELDEN[0], { beeld: 'hoofd', maat: 48 }); return true; } catch (e) { return false; } });
      if (tekent) await page.waitForFunction(() => !document.querySelector('.jij-held__pop').hidden);
      const uit = await page.evaluate(() => ({
        h1: [...document.querySelectorAll('#pagina h1')].map(x => x.textContent),
        kop: getComputedStyle(document.querySelector('.plekkop h1')).textTransform,
        rang: document.querySelector('.jij-held__rang').textContent.trim(),
        lid: document.querySelector('.jij-held [data-lid]').textContent.trim(),
        held: document.querySelector('.jij-held').getBoundingClientRect().height,
        groepen: [...document.querySelectorAll('.jij-groep')].map(g => g.dataset.groep),
        open: [...document.querySelectorAll('a.jij-tegel')].map(a => [a.dataset.k, a.getAttribute('href'), a.querySelector('.jij-tegel__stand').textContent.trim()]),
        dicht: [...document.querySelectorAll('.jij-tegel.is-dicht')].map(a => [a.dataset.k, a.querySelector('.jij-tegel__stand').textContent.trim()]),
        rasterOnder: document.querySelector('.jij-raster').getBoundingClientRect().bottom + scrollY,
        kleuren: new Set([...document.querySelectorAll('.jij-groep:not([data-groep="straks"]) .jij-groep__kop')].map(k => getComputedStyle(k).color)).size
      }));
      assert.deepEqual(uit.h1, ['Jij']);
      assert.equal(uit.kop, 'uppercase', 'grote kop in kapitalen');
      assert.equal(uit.rang, 'Ritselaar');
      assert.equal(uit.lid, 'Gratis');
      assert.ok(uit.held <= 220, `compact blok: ${uit.held}`);
      assert.deepEqual(uit.groepen, ['misdaden', 'casino', 'geld', 'leven', 'macht', 'overig', 'straks']);
      assert.ok(uit.kleuren >= 5, 'elke groep een eigen kleur: ' + uit.kleuren);
      const k = Object.fromEntries(uit.open.map(x => [x[0], x]));
      // elke open plek in één tik, met een regel stand
      assert.deepEqual(Object.keys(k), ['klussen', 'werk', 'autos', 'bajes', 'casino', 'bank', 'beurs', 'bezit', 'witwassen', 'uitrusting', 'uiterlijk', 'trainen',
        'familie', 'ranglijst', 'doelen', 'lid', 'instellingen', 'stad', 'verhaal', 'hulp']);
      assert.equal(k.uitrusting[1], '/game/jij/uitrusting');
      assert.equal(k.uitrusting[2], 'Alleen je eigen kleren');
      assert.equal(k.bajes[2], 'vrij');
      assert.match(k.ranglijst[2], /^(ongeveer )?#\d+$/);
      assert.match(k.werk[2], /^€\s[\d.]+ per uur$/);
      assert.match(k.trainen[2], /^100% gezond$|klaar/);
      assert.match(k.klussen[2], /kunnen nu|kan nu|weer over/);
      assert.equal(k.lid[2], 'Gratis');
      // de Pixelstad ligt stil: de tegel zegt wanneer hij opent
      if (Date.now() < LID.STAD_OPENT) assert.equal(k.stad[2], 'Opent 25 december');
      for (const x of uit.open) assert.ok(x[2].length > 0, `${x[0]}: een regel stand`);
      // wat dicht is: één rij, met de rang
      assert.deepEqual(uit.dicht, [['huurmoord', 'vanaf Soldaat']]);
      if (breed === 390) assert.ok(uit.rasterOnder <= 844 * 1.5 + 400, `raster gevorderd op 390: ${uit.rasterOnder}`);
      assert.deepEqual(await breedte(page), [breed, breed], `geen zijwaarts scrollen op ${breed} ${thema}`);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('Jij voor een nieuwe speler: het hele raster in anderhalf scherm op 390, dichte plekken hooguit één rij', async () => {
  const { staat } = await speler({ xp: 0 });
  const { context, page, fouten } = await open(staat, { breed: 390 });
  try {
    await page.waitForSelector('.jij-raster .jij-tegel');
    const uit = await page.evaluate(() => ({
      onder: document.querySelector('.jij-raster').getBoundingClientRect().bottom + scrollY,
      open: [...document.querySelectorAll('a.jij-tegel')].map(a => a.dataset.k),
      dicht: [...document.querySelectorAll('.jij-tegel.is-dicht')].map(a => [a.dataset.k, a.querySelector('.jij-tegel__stand').textContent.trim()]),
      rijen: new Set([...document.querySelectorAll('.jij-tegel.is-dicht')].map(a => Math.round(a.getBoundingClientRect().top))).size,
      held: document.querySelector('.jij-held').getBoundingClientRect().height
    }));
    assert.ok(uit.onder <= 844 * 1.5, `raster eindigt op ${Math.round(uit.onder)} px`);
    assert.ok(uit.held <= 220);
    assert.deepEqual(uit.open, ['klussen', 'werk', 'bajes', 'uitrusting', 'uiterlijk', 'ranglijst', 'doelen', 'lid', 'instellingen', 'stad', 'verhaal', 'hulp']);
    assert.deepEqual(uit.dicht, [['trainen', 'vanaf Straatschoffie'], ['casino', 'vanaf Loopjongen'], ['bank', 'vanaf Loopjongen']]);
    assert.equal(uit.rijen, 1, 'dicht: één rij');
    // een tik op een dichte tegel zegt in één regel vanaf welke rang (geen pagina, niet in het postvak)
    await page.click('.jij-tegel.is-dicht[data-k="casino"]');
    await page.waitForFunction(() => /Casino opent vanaf Loopjongen\. Nog [\d.]+ XP\./.test(document.body.textContent));
    assert.equal(await page.evaluate(() => location.pathname), '/game/jij');
    // één tik naar een plek van een andere tab
    await page.click('a.jij-tegel[data-k="werk"]');
    await page.waitForFunction(() => location.pathname === '/game/straat/werk');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('Jij: zoeken vindt ook wat dicht is, / en Enter werken', async () => {
  const { staat } = await speler();
  const { context, page, fouten } = await open(staat);
  try {
    await page.waitForSelector('#jij-zoek');
    await page.keyboard.press('Slash');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'jij-zoek');
    await page.keyboard.type('huurmoord');
    await page.waitForFunction(() => document.querySelectorAll('.jij-inhoud .jij-rij').length === 1);
    const dicht = await page.textContent('.jij-inhoud .jij-rij');
    assert.match(dicht, /Huurmoord/);
    assert.match(dicht, /vanaf Soldaat/);
    await page.fill('#jij-zoek', 'xyzzy');
    await page.waitForSelector('.jij-inhoud .leeg');
    assert.match(await page.textContent('.jij-inhoud .leeg'), /Niets gevonden met “xyzzy”/);
    await page.fill('#jij-zoek', 'ranglijst');
    await page.waitForFunction(() => (document.querySelector('.jij-inhoud .jij-rij .rij__titel') || {}).textContent === 'Ranglijst');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.pathname === '/game/jij/ranglijst');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('Familie: twaalf families met eis, lid worden, stand met afteller, slag uit met reden, weggaan', async () => {
  const { id, staat } = await speler();
  for (const [breed, thema] of [[390, 'nacht'], [1440, 'dag']]) {
    const { context, page, fouten } = await open(staat, { breed, thema, pad: '/game/jij/familie' });
    try {
      await page.waitForSelector('.fam-kaart h3');
      const uit = await page.evaluate(() => ({
        n: document.querySelectorAll('.fam-kaart').length,
        dicht: document.querySelector('.fam-kaart[data-k="erven"] .knop').textContent.trim(),
        dichtVanaf: (document.querySelector('.fam-kaart[data-k="erven"]').textContent.match(/Vanaf Luitenant/g) || []).length,
        eisen: [...document.querySelectorAll('.fam-kaart[data-k="schaduw"] .fam-eisen li')].map(x => x.textContent.replace(/\s+/g, ' ').trim()),
        eisKnop: document.querySelector('.fam-kaart[data-k="schaduw"] .knop').textContent.trim(),
        open: !!document.querySelector('[data-actie="fam-kies"][data-arg="garde"]'),
        stand: document.querySelectorAll('.fam-stand__rij').length,
        teller: !!document.querySelector('.fam-fase [data-tot]')
      }));
      assert.equal(uit.n, 12);
      assert.equal(uit.dicht, 'Vanaf Luitenant');
      assert.equal(uit.dichtVanaf, 1, 'een familie boven je rang zegt "Vanaf Luitenant" één keer');
      // extra eisen staan op de kaart, met wat je al hebt, en de knop zegt waarom het nog niet kan (geen 403 na een klik)
      assert.deepEqual(uit.eisen, ['250 klussen afgerond · jij 0']);
      assert.equal(uit.eisKnop, 'Eerst de eisen hierboven');
      assert.ok(uit.open, 'een familie onder je rang kun je kiezen');
      assert.equal(uit.stand, 12);
      assert.ok(uit.teller, 'afteller naar de oorlog of het einde');
      assert.deepEqual(await breedte(page), [breed, breed], `geen zijwaarts scrollen op ${breed} ${thema}`);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }

  const { context, page, fouten } = await open(staat, { pad: '/game/jij/familie' });
  try {
    // een fout van de server komt in gewone woorden in beeld
    await page.waitForSelector('[data-actie="fam-kies"][data-arg="garde"]');
    await page.route('**/api/familie/kies', r => r.fulfill({ status: 409, contentType: 'application/json',
      body: JSON.stringify({ fout: 'Je kunt pas een week nadat je erbij kwam van familie wisselen.', code: 'te_vroeg' }) }));
    await page.click('[data-actie="fam-kies"][data-arg="garde"]');
    // lid worden vraagt eerst: daarna zit je een week vast
    await page.waitForSelector('dialog [data-actie="fam-kies-ja"]');
    assert.equal(await page.textContent('dialog h2'), 'Lid worden van De Nieuwe Garde?');
    await page.click('dialog [data-actie="fam-kies-ja"]');
    await page.waitForFunction(() => /Je kunt pas een week nadat je erbij kwam/.test(document.body.textContent));
    await page.unroute('**/api/familie/kies');

    await page.click('[data-actie="fam-kies"][data-arg="garde"]');
    await page.click('dialog [data-actie="fam-kies-ja"]');
    await page.waitForSelector('.fam-kop__wapen');
    assert.equal(await page.textContent('.fam-kop h1'), 'De Nieuwe Garde');
    const lid = await db.q('SELECT familie_id FROM familie_lid WHERE account_id = ?', [id]);
    assert.equal(lid[0].familie_id, 'garde');
    const slag = await page.evaluate(() => ({
      knop: document.querySelector('.fam-actie .knop').getAttribute('aria-disabled'),
      reden: document.querySelector('#fam-slag-r').textContent,
      stoelen: document.querySelectorAll('.fam-stoel').length
    }));
    // buiten de oorlog staat de knop uit met de reden, in de oorlog aan met de uitleg van het spel (hangt af van de klok)
    if (slag.knop === 'true') assert.match(slag.reden, /oorlog|nog niet klaar/);
    else assert.match(slag.reden, /Vier rondes of meer is winst/);
    assert.equal(slag.stoelen, 3);
    // geen knop "Overstappen" de eerste week: één regel zegt tot wanneer
    assert.match(await page.textContent('.fam-vast'), /Overstappen naar een andere familie kan vanaf/);

    await page.click('[data-actie="fam-weg"]');
    await page.waitForSelector('dialog [data-actie="fam-weg-ja"]');
    await page.click('dialog [data-actie="fam-weg-ja"]');
    await page.waitForFunction(() => !document.querySelector('.fam-kop__wapen') && document.querySelector('[data-actie="fam-kies"]'));
    assert.equal((await db.q('SELECT COUNT(*) AS n FROM familie_lid WHERE account_id = ?', [id]))[0].n, 0);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('Ranglijst: zes lijsten, eigen plek met buren, verder laden zonder verspringen, rivalen met label computer', async () => {
  await buren(70);
  // buiten de eerste 50 (62 buren staan hoger, 8 lager): sinds 12 december herhaalt Jouw plek je buurt niet als die al in
  // de eerste bladzijde staat (dan "Je staat met je buren al in de lijst."); met 150.000 xp stond je op een lege database op plek 34
  const { naam, staat } = await speler({ xp: 108000 });
  await db.q('UPDATE accounts SET straatnaam = ? WHERE naam = ?', [naam, naam]);
  await taak.momentopname(db, Date.now());
  for (const [breed, thema] of [[390, 'nacht'], [1440, 'dag']]) {
    const { context, page, fouten } = await open(staat, { breed, thema, pad: '/game/jij/ranglijst' });
    try {
      await page.waitForSelector('.rl-hoofd .rl-rij:not(.rl-rij--skelet)');
      await page.click('[data-actie="rl-lijst"][data-arg="altijd"]');
      // wachten op de lijst Altijd zelf: de buurt van de vorige lijst staat er nog even en wordt dan vervangen
      await page.waitForFunction(() => document.querySelector('#rl-tab-altijd[aria-selected="true"]') && document.querySelectorAll('.rl-hoofd .rl-rij:not(.rl-rij--skelet)').length === 50 && document.querySelectorAll('.rl-lijst--buurt .rl-rij').length === 11 && document.querySelector('.rl-lijst--buurt .rl-rij.is-jij'));
      const uit = await page.evaluate(() => ({
        tabs: [...document.querySelectorAll('.rl-tab')].map(x => x.textContent),
        buurt: document.querySelectorAll('.rl-lijst--buurt .rl-rij').length,
        rijen: document.querySelectorAll('.rl-hoofd .rl-rij').length,
        hoogtes: [...new Set([...document.querySelectorAll('.rl-hoofd .rl-rij')].map(r => Math.round(r.getBoundingClientRect().height)))]
      }));
      assert.deepEqual(uit.tabs, ['Seizoen', 'Altijd', 'Week', 'Vermogen', 'Aanzien', 'Families']);
      assert.equal(uit.buurt, 11, 'vijf boven, jij, vijf onder');
      assert.equal(uit.rijen, 50);
      assert.deepEqual(uit.hoogtes, [56], 'elke rij even hoog');

      // naar het einde: de volgende rijen komen erbij, de eerste rij blijft op zijn plek
      const y0 = await page.evaluate(() => document.querySelector('.rl-hoofd .rl-rij').getBoundingClientRect().top + scrollY);
      await page.evaluate(() => document.querySelector('.rl-meer').scrollIntoView({ block: 'end' }));
      await page.waitForFunction(() => document.querySelectorAll('.rl-hoofd .rl-rij:not(.rl-rij--skelet)').length > 50);
      const y1 = await page.evaluate(() => document.querySelector('.rl-hoofd .rl-rij').getBoundingClientRect().top + scrollY);
      assert.equal(Math.round(y1), Math.round(y0));

      // rivalen: twaalf, met label computer, los van de spelers
      await page.evaluate(() => { document.querySelector('.rl-rivalen').open = true; });
      await page.waitForFunction(() => document.querySelectorAll('.rl-lijst--rivalen .rl-computer').length === 12);
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('.rl-hoofd .rl-rij')].some(r => /computer/.test(r.textContent))), false);

      // toetsenbord: pijl naar rechts gaat naar Week, filter met spatie
      await page.focus('#rl-tab-altijd');
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => document.activeElement.id === 'rl-tab-week' && document.activeElement.getAttribute('aria-selected') === 'true');
      await page.focus('.rl-schakel');
      await page.keyboard.press('Space');
      await page.waitForFunction(() => document.querySelector('.rl-schakel').getAttribute('aria-checked') === 'true');
      await page.waitForFunction(() => /gratis=1/.test(performance.getEntriesByType('resource').map(e => e.name).join(' ')));
      assert.deepEqual(await breedte(page), [breed, breed], `geen zijwaarts scrollen op ${breed} ${thema}`);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('Ranglijst: het podium zijn de eerste drie van de lijst eronder; lege plekken tonen een silhouet met "Nog vrij"', async () => {
  // hertest punt 7 (besluit 18 dec): eerder sloeg het podium nieuwe accounts over (dan stond hier een leeg podium boven een
  // lijst met Nieuweling op 1); nu staan boven en onder dezelfde namen, in elke lijst
  const { staat } = await speler();
  for (const [breed, thema] of [[390, 'nacht'], [1440, 'dag']]) {
    const { context, page, fouten } = await open(staat, { breed, thema, pad: '/game/jij/instellingen' });
    try {
      const rijen = [{ plek: 1, naam: 'Nieuweling', waarde: 857, lid: 0, nieuw: true, podium: false, jij: true },
        { plek: 2, naam: 'Rocco de Das', waarde: 301, lid: 0, podium: true }];
      for (const l of ['seizoen', 'aanzien']) {
        await page.route(`**/api/ranglijst?lijst=${l}*`, r => r.fulfill({ status: 200, contentType: 'application/json',
          body: JSON.stringify({ rijen: l === 'aanzien' ? rijen.map((x, i) => Object.assign({}, x, { waarde: i ? 0 : 5000000 })) : rijen, volgende: null,
            jij: { plek: 1, van: 2, geschat: false, naam: 'Nieuweling', waarde: 0 }, buurt: [], aantal: 2, t: Date.now() }) }));
      }
      await page.evaluate(() => OW.ga('/game/jij/ranglijst'));
      for (const l of ['seizoen', 'aanzien']) {
        if (l !== 'seizoen') await page.click(`#rl-tab-${l}`);
        await page.waitForFunction(l => document.querySelector(`#rl-tab-${l}[aria-selected="true"]`)
          && document.querySelectorAll('.rl-podium__plek.is-leeg .rl-podium__silhouet').length === 1
          && document.querySelector('.rl-podium__plek--1 .rl-podium__naam').textContent === 'Nieuweling'
          && (l !== 'aanzien' || /€/.test(document.querySelector('.rl-podium__plek--1 .rl-podium__waarde').textContent)), l);
        const uit = await page.evaluate(() => ({
          podium: [1, 2, 3].map(i => document.querySelector(`.rl-podium__plek--${i} .rl-podium__naam`).textContent),
          lijst: [...document.querySelectorAll('[data-vak="rl-lijst"] .rl-rij__naam')].slice(0, 3).map(x => x.textContent)
        }));
        assert.deepEqual(uit.podium, ['Nieuweling', 'Rocco de Das', 'Nog vrij'], l);
        assert.deepEqual(uit.podium.slice(0, uit.lijst.length), uit.lijst, l);
      }
      // de zes tabs passen: geen woord afgekapt
      assert.deepEqual(await page.$$eval('.rl-tab', x => x.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)), []);
      assert.deepEqual(await breedte(page), [breed, breed]);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('Ranglijst Aanzien: lege lijst legt uit hoe je aanzien krijgt en wijst naar Bezit; titel en rand bij de naam', async () => {
  const { staat } = await speler();
  const { context, page, fouten } = await open(staat, { breed: 390, pad: '/game/jij/instellingen' });
  try {
    await page.route('**/api/ranglijst?lijst=aanzien*', r => r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ rijen: [], volgende: null, jij: { plek: 1, van: 1, geschat: true, naam: 'x', waarde: 0 }, buurt: [], aantal: 0, t: Date.now() }) }));
    await page.route('**/api/ranglijst?lijst=vermogen*', r => r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ rijen: [{ plek: 1, naam: 'Rijke Rik', waarde: 5e9, lid: 'hr', podium: true, rangNaam: 'Peetvader', titel: 'Eilandbezitter', rand: 'diamant' }],
        volgende: null, jij: { plek: 2, van: 2, geschat: false, naam: 'x', waarde: 0 }, buurt: [], aantal: 2, t: Date.now() }) }));
    await page.evaluate(() => OW.ga('/game/jij/ranglijst'));
    await page.click('[data-actie="rl-lijst"][data-arg="aanzien"]');
    await page.waitForSelector('.rl-hoofd .leeg a[href="/game/geld/bezit"]');
    const leeg = await page.textContent('.rl-hoofd .leeg');
    assert.match(leeg, /Nog niemand heeft aanzien dit seizoen/);
    assert.match(leeg, /Aanzien krijg je met statusbezit, te beginnen met een speedboot vanaf \w+/);
    await page.click('[data-actie="rl-lijst"][data-arg="vermogen"]');
    await page.waitForSelector('.rl-hoofd .rl-rij[data-rand="diamant"] .aztitel');
    const rij = await page.evaluate(() => ({ titel: document.querySelector('.rl-hoofd .rl-rij .aztitel').textContent.trim(),
      lid: document.querySelector('.rl-hoofd .rl-rij .rl-rij__lid').textContent.trim(),
      podium: !!document.querySelector('.rl-podium__plek[data-rand="diamant"]') }));
    assert.deepEqual(rij, { titel: 'Eilandbezitter', lid: 'High roller', podium: true });
    assert.deepEqual(await breedte(page), [390, 390], 'zes tabs passen op 390');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('Familie: label aan tafel, een Rechterhand neemt een vrije Onderbaas-stoel met één knop', async () => {
  const { id, staat } = await speler({ xp: RANGEN.RANGEN[15].xp });
  await db.q('UPDATE accounts SET gemaakt_op = ? WHERE id = ?', [new Date(Date.now() - 9 * DAG), id]);
  await db.q("UPDATE fam_stoel SET account_id = NULL, sinds = NULL, beschermd_tot = NULL WHERE familie_id = 'garde' AND stoel IN ('onder1', 'onder2')");
  const { context, page, fouten } = await open(staat, { breed: 1440, thema: 'dag', pad: '/game/jij/familie' });
  try {
    await page.waitForSelector('[data-actie="fam-kies"][data-arg="garde"]');
    await page.click('[data-actie="fam-kies"][data-arg="garde"]');
    await page.click('dialog [data-actie="fam-kies-ja"]');
    await page.waitForSelector('[data-actie="fam-stoel"]');
    assert.equal(await page.locator('[data-actie="fam-stoel"]').count(), 1, 'één knop, ook als beide stoelen vrij zijn');
    await page.click('[data-actie="fam-stoel"]');
    await page.waitForFunction(() => OW.familie.data() && OW.familie.data().jij && /^onder/.test(OW.familie.data().jij.stoel || ''));
    const s = await db.q("SELECT stoel FROM fam_stoel WHERE account_id = ?", [id]);
    assert.match(s[0].stoel, /^onder[12]$/);
    assert.match(await page.textContent('.fam-kop__chips'), /Onderbaas/);
    assert.equal(await page.locator('[data-actie="fam-stoel"]').count(), 0, 'met een stoel geen knop meer');
    assert.deepEqual(fouten, []);
  } finally {
    await context.close();
    await db.q('UPDATE fam_stoel SET account_id = NULL, sinds = NULL, beschermd_tot = NULL WHERE account_id = ?', [id]).catch(() => {});
  }
});
