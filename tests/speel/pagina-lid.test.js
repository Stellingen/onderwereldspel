'use strict';
// M2-21 in de browser: Jij › Lidmaatschap en Jij › Profiel en instellingen (ontwerp 03 §4.8 en §4.9, FEITEN §3).
//  1. Lidmaatschap: de menukaart met S, M en L (op de telefoon een prijslijst), prijzen en regels uit LID, de eerlijke melding
//     dat kopen nog niet kan, de Pixelstad pas na STAD_OPENT op de kaart,
//     de tabel met elke rij van LID; geen consolefout, geen zijwaarts scrollen op 390 en 1440 in Nacht en Dag;
//  2. de proefweek: onder Sjacheraar de eis, vanaf Sjacheraar de knop; een tik geeft 7 dagen High roller (server);
//  3. codes: leeg, onbekend (melding van de server onder het veld) en een geldige actiecode voor VIP;
//  4. Instellingen: profiel, geluid (aan, uit, volume met het toetsenbord), thema Nacht en Dag, minder beweging, alles met
//     het toetsenbord; geen zijwaarts scrollen op 390 en 1440 in Nacht en Dag;
//  5. uitloggen.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const { maakDb } = require('../../server/db/pool');
const opdracht = require('../../server/lib/opdracht');
const LID = require('../../gedeeld/regels/lid');
const RANG = require('../../gedeeld/regels/rangen');
const { geefLid } = require('../hulp/lid');
const LID_T = require('../../public/klik/src/teksten/lid');

let browser, db;
const SJACHERAAR = RANG.RANGEN.findIndex(r => r.naam === 'Sjacheraar');

async function speler({ xp = 400 } = {}) {
  const ctx = await browser.newContext();
  const naam = `Lid_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  const staat = await ctx.storageState();
  await ctx.close();
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  if (xp) await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/lid', nu: Date.now() }, async o => { await o.boek('xp', xp, 'start'); });
  return { id, staat };
}

async function open(staat, { breed = 390, thema = 'nacht', pad = '/game/jij/lid' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.teksten && OW.teksten.lid && OW.teksten.instellingen);
  return { context, page, fouten };
}

const schoon = s => String(s).replace(/\s+/g, ' ').trim();
const nb = s => String(s).replace(/\u00a0/g, ' ');

test.before(async () => {
  browser = await chromium.launch();
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, naam: DB_NAAM }, null, { connectionLimit: 3 });
});
test.after(async () => {
  if (browser) await browser.close();
  if (db) await db.sluit();
});

test('Lidmaatschap: de kaart met S, M en L uit LID, kopen kan nog niet; 390 en 1440 in Nacht en Dag', async () => {
  const { staat } = await speler();
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open(staat, { breed, thema });
    try {
      await page.waitForSelector('.menukaart__voet');
      // slotblik S7: dicht hooguit ±1.500 px op 390 (de lijn met wat je hebt of kunt doen; de rest, ook het codeveld, achter Meer)
      const dicht = await page.evaluate(() => [document.querySelector('#pagina').scrollHeight, document.querySelector('.lid-meer').open, document.querySelectorAll('.lid-lijn__acties .lid-actie').length]);
      if (breed === 390) assert.ok(dicht[0] <= 1600, 'pagina dicht ' + dicht[0] + ' px');
      assert.equal(dicht[1], false, 'Meer staat dicht');
      assert.equal(dicht[2], 3, 'één knop of stand per maat');
      await page.click('.lid-meer summary');
      const uit = await page.evaluate(() => ({
        h1: document.querySelector('#pagina h1').textContent,
        namen: [...document.querySelectorAll('.maat__naam')].map(x => x.firstChild.textContent),
        prijzen: [...document.querySelectorAll('.maat__prijs b')].map(x => x.textContent.replace(/\u00a0/g, ' ')),
        jaar: [...document.querySelectorAll('.maat__jaar')].map(x => x.textContent.replace(/\u00a0/g, ' ')),
        verschil: document.querySelector('.maat__verschil').textContent.replace(/\u00a0/g, ' '),
        lint: document.querySelector('.maat--hr .maat__lint').textContent,
        vip: [...document.querySelectorAll('.maat--vip .maat__groep li')].map(x => x.textContent.trim()),
        hr: [...document.querySelectorAll('.maat--hr .maat__groep li')].map(x => x.textContent.trim()),
        nu: document.querySelector('.lid-actie[data-maat="gratis"] .maat__nu') && document.querySelector('.lid-actie[data-maat="gratis"] .maat__nu').textContent.trim(),
        voet: document.querySelector('.menukaart__voet').textContent,
        knoppen: [...document.querySelectorAll('.menukaart button, .menukaart a')].map(x => x.textContent.trim()),
        rijen: document.querySelectorAll('.lid-tabel tbody tr:not(.lt-groep)').length,
        gelijk: document.querySelectorAll('.lid-gelijk__lijst li').length,
        // de lijn bovenaan: drie kolommen met groot het percentage (besluit eigenaar 19 dec)
        lijn: [...document.querySelectorAll('.lijn')].map(x => ({ pct: x.querySelector('.lijn__pct').textContent, prijs: x.querySelector('.lijn__prijs b').textContent.replace(/\u00a0/g, ' '),
          regels: x.querySelector('.lijn__regels').textContent, top: Math.round(x.getBoundingClientRect().top) })),
        lijnNu: (document.querySelector('.lijn.is-nu .lijn__naam') || {}).textContent,
        later: (document.querySelector('.menukaart__later') || {}).textContent,
        // de trap zit in de kop van elke maat (subgrid: de maten zelf beginnen op dezelfde hoogte)
        eerste: [...document.querySelectorAll('.maat')].map(m => [m, (m.querySelector('.maat__kop') || m).getBoundingClientRect()]).sort(([, a], [, b]) => a.top - b.top || a.left - b.left)[0][0].id,
        scroll: [document.documentElement.scrollWidth, innerWidth],
        tekst: document.querySelector('#pagina').textContent
      }));
      assert.equal(uit.h1, 'Lidmaatschap');
      assert.deepEqual(uit.namen, ['Gratis', 'VIP', 'High roller']);
      assert.deepEqual(uit.prijzen, ['€ 0', '€ 5,99', '€ 7,99']);
      assert.deepEqual(uit.jaar.map(x => x.match(/€ [\d,]+/)[0]), ['€ 59,90', '€ 79,90']);
      assert.equal(uit.verschil, 'Voor € 2 per maand meer dan VIP.');
      assert.equal(uit.lint, 'Alles erin');
      // de lijn: 100%, 120%, 140% naast elkaar (ook op 390), daaronder energie, loon en wachten uit LID, en de prijs
      assert.deepEqual(uit.lijn.map(x => x.pct), ['100%', '120%', '140%']);
      assert.deepEqual(uit.lijn.map(x => x.prijs), ['€ 0', '€ 5,99', '€ 7,99']);
      assert.equal(new Set(uit.lijn.map(x => x.top)).size, 1, 'drie kolommen naast elkaar');
      assert.ok(uit.lijn[1].regels.includes(`${LID.energiePerUur.vip} per uur, tank ${LID.basistank.vip}`), uit.lijn[1].regels);
      assert.ok(uit.lijn[2].regels.includes(`${LID.energiePerUur.hr} per uur, tank ${LID.basistank.hr}`));
      assert.ok(uit.lijn[1].regels.includes('klus 12,5 s') && uit.lijn[2].regels.includes('klus 10,7 s') && uit.lijn[0].regels.includes('klus 15 s'));
      // verdiensten eerst (besluit 19 dec avond): geld per klus en loon × de lijn; energie met het eigen getal
      assert.match(uit.lijn[1].regels.trim(), /^Verdiensten\s*20% meer geld per klus/);
      assert.ok(uit.lijn[2].regels.includes('40% meer geld per klus'));
      assert.ok(uit.lijn[1].regels.includes('meer energie: 66 per uur'));
      assert.equal(uit.lijnNu, 'Gratis jij', 'je eigen maat is gemarkeerd');
      // de Pixelstad ligt stil tot LID.STAD_OPENT (besluit 12 dec): de kaart verkoopt hem niet, er staat alleen dat hij opent
      const stadDicht = Date.now() < LID.STAD_OPENT;
      if (stadDicht) {
        assert.ok(!uit.hr.some(x => /plekken met een deur|Kroonklussen|helikopter/.test(x)), 'geen stadsregels op de kaart: ' + uit.hr.join('|'));
        assert.match(uit.later, /^De Pixelstad opent op 25 december\. Leden krijgen daar dan meer\.$/);
        assert.ok(!/speel je de Pixelstad|rijke kant van de stad|ook de Pixelstad/.test(uit.tekst), 'niets belooft de stad als nu beschikbaar');
      } else {
        assert.ok(uit.hr.includes(`${LID.stadPlekken.hr} plekken met een deur, plus ${LID.stadAchterkamers.hr} achterkamers`));
      }
      assert.ok(uit.hr.includes('Inzetgrens en dagwinst in het casino 40% hoger'));
      // wat alleen High roller heeft staat op zijn kaart; een voordeel met een voorwaarde zegt die voorwaarde
      for (const r of ['2 baantjes tegelijk', 'Limietorders op de beurs', 'Je geldstromen van 90 dagen, om te downloaden', 'Koersen van 30 dagen terugkijken, met koersalarm', 'Een dagdoel ruilen: 3 keer per dag']) {
        assert.ok(uit.hr.includes(r), r + ' | ' + uit.hr.join('|'));
      }
      assert.ok(uit.vip.includes('Zwart geld gaat vanzelf naar je kluis thuis, als je er een hebt'));
      assert.match(uit.nu, /^Dit heb je nu$/);
      assert.match(uit.voet, /Kopen kan nog niet/);
      assert.ok(!uit.knoppen.some(k => /Betalen|Word VIP|Word High roller|Koop/.test(k)), 'geen koopknop in fase 0: ' + uit.knoppen.join('|'));
      // nergens kans of buit te koop: de woorden komen alleen voor in "gelijk" en de geruststelling
      assert.ok(!/meer kans|meer buit|betere kans/i.test(uit.tekst));
      assert.ok(!/[–—]/.test(uit.tekst), 'geen gedachtestreepjes');
      assert.equal(uit.rijen, LID.rijen.filter(r => !stadDicht || r.groep !== 'Pixelstad').length + 1, 'elke rij van LID plus de prijs (zonder de stad zolang die dicht is)');
      assert.equal(uit.gelijk, LID.gelijk.length);
      if (breed < 1024) assert.equal(uit.eerste, 'mk-hr', 'op de telefoon High roller eerst');
      else assert.equal(uit.eerste, 'mk-hr', 'op de computer staat L het hoogst (de trap)');
      assert.equal(uit.scroll[0], uit.scroll[1], `geen zijwaarts scrollen op ${breed} ${thema}`);
      // met Meer open (tabel erin) weer meten
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), uit.scroll[1], `tabel open: geen zijwaarts scrollen op ${breed} ${thema}`);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('proefweek: onder Sjacheraar de eis, vanaf Sjacheraar de knop; een tik geeft een week High roller', async () => {
  const laag = await speler({ xp: 0 });
  {
    const { context, page, fouten } = await open(laag.staat);
    try {
      await page.waitForFunction(() => /Vanaf rang/.test(document.querySelector('.lid-stand').textContent));
      assert.match(await page.textContent('.lid-stand'), /Vanaf rang Sjacheraar kun je een week High roller proberen\./);
      assert.equal(await page.$('[data-actie="lid-proef"]'), null);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
  const { id, staat } = await speler({ xp: RANG.RANGEN[SJACHERAAR].xp });
  const { context, page, fouten } = await open(staat);
  try {
    const knop = await page.waitForSelector('.lid-actie[data-maat="hr"] [data-actie="lid-proef"]');
    assert.equal(schoon(await knop.textContent()), 'Start je proefweek');
    await page.click('.lid-actie[data-maat="hr"] [data-actie="lid-proef"]');
    await page.waitForFunction(() => /Je proefweek loopt/.test(document.querySelector('#meldingen').textContent));
    await page.waitForFunction(() => /Je bent High roller\./.test(document.querySelector('.lid-stand').textContent));
    assert.match(await page.textContent('.lid-actie[data-maat="hr"] .maat__nu'), /^Dit heb je nu, tot \w+ \d+ \w+, \d\d:\d\d$/);
    assert.equal(await page.$('[data-actie="lid-proef"]'), null);
    assert.equal(await page.evaluate(() => T.tier), 2, 'T is bijgewerkt (schil en HUD)');
    const p = await db.q("SELECT tier, bron, TIMESTAMPDIFF(HOUR, van, tot) AS uur FROM lid_periode WHERE account_id = ?", [id]);
    assert.equal(p.length, 1);
    assert.equal(Number(p[0].tier), 2);
    assert.equal(p[0].bron, 'proef');
    assert.equal(Number(p[0].uur), 24 * LID.proef.dagen);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('hertest punt 5: proefweek als VIP; het scherm zegt dat je daarna VIP blijft tot je einddatum', async () => {
  const { id, staat } = await speler({ xp: RANG.RANGEN[SJACHERAAR].xp });
  await db.q(`INSERT INTO lid_periode (account_id, tier, van, tot, bron, reden) VALUES (?, 1, NOW() - INTERVAL 1 DAY, NOW() + INTERVAL 30 DAY, 'beheer', 'test')`, [id]);
  await db.q('UPDATE accounts SET tier = 1, tier_tot = NOW() + INTERVAL 30 DAY WHERE id = ?', [id]);
  const { context, page, fouten } = await open(staat);
  try {
    await page.waitForFunction(() => /Je bent VIP\./.test(document.querySelector('.lid-stand').textContent));
    await page.click('.lid-actie[data-maat="hr"] [data-actie="lid-proef"]');
    await page.waitForFunction(() => /Je bent High roller\./.test(document.querySelector('.lid-stand').textContent));
    const na = schoon(await page.textContent('[data-lid-na]'));
    assert.match(na, /^Je proefweek loopt tot .+\. Daarna ben je weer VIP, tot .+\.$/);
    assert.doesNotMatch(await page.textContent('.lid-stand'), /gratis verder/);
    // de einddatum is het einde van alle VIP-tijd samen (30 dagen plus de week onder de proefweek)
    const [r] = await db.q("SELECT MAX(tot) AS tot FROM lid_periode WHERE account_id = ? AND tier = 1", [id]);
    const d = new Date(r.tot);
    const maand = LID_T.maanden[Number(new Intl.DateTimeFormat('nl-NL', { month: 'numeric', timeZone: 'Europe/Amsterdam' }).format(d)) - 1];
    assert.ok(na.includes(maand), `${na} noemt ${maand}`);
    assert.equal((na.match(/VIP/g) || []).length, 1);
    assert.doesNotMatch(await page.textContent('.lid-stand'), /Daarna VIP van/, 'de extra VIP-week staat niet los nog eens');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('codes: leeg, onbekend en een geldige actiecode; fouten onder het veld in gewone woorden', async () => {
  const { id, staat } = await speler();
  const code = 'PROEF' + crypto.randomBytes(3).toString('hex').toUpperCase();
  await db.q(`INSERT INTO codes (code, soort, waarde, max_totaal, min_xp, actief, door, gemaakt_op) VALUES (?, 'lid', ?, NULL, 0, 1, ?, NOW())`,
    [code, JSON.stringify({ tier: 1, dagen: 3 }), id]);
  const { context, page, fouten } = await open(staat);
  try {
    await page.waitForSelector('#lid-code', { state: 'attached' });
    await page.click('.lid-meer summary');   // het codeveld staat achter Meer (slotblik S7)
    // leeg, met het toetsenbord: Enter in het veld
    await page.focus('#lid-code');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#lid-code-f');
    assert.equal(schoon(await page.textContent('#lid-code-f')), 'Vul eerst een code in.');
    assert.equal(await page.getAttribute('#lid-code', 'aria-invalid'), 'true');
    // onbekend
    await page.fill('#lid-code', 'OW-2222-3333-4444');
    await page.click('.lid-code [type=submit]');
    await page.waitForFunction(() => /werkt niet/.test((document.querySelector('#lid-code-f') || {}).textContent || ''));
    assert.equal(schoon(await page.textContent('#lid-code-f')), 'Deze code werkt niet.');
    assert.equal(await page.inputValue('#lid-code'), 'OW-2222-3333-4444', 'de code blijft staan om te verbeteren');
    // geldig
    await page.fill('#lid-code', code.toLowerCase());
    await page.click('.lid-code [type=submit]');
    await page.waitForFunction(() => /Gelukt: 3 dagen VIP/.test(document.querySelector('#meldingen').textContent));
    await page.waitForFunction(() => /Je bent VIP\./.test(document.querySelector('.lid-stand').textContent));
    assert.equal(await page.$('#lid-code-f'), null);
    assert.equal(await page.inputValue('#lid-code'), '');
    assert.equal(await page.evaluate(() => T.tier), 1);
    assert.deepEqual(fouten.filter(f => !/status of (404|400)/.test(f)), []);
  } finally { await context.close(); }
});

test('Instellingen: profiel, geluid, thema, minder beweging, alles met het toetsenbord; 390 en 1440 in Nacht en Dag', async () => {
  const { staat } = await speler();
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open(staat, { breed, thema, pad: '/game/jij/instellingen' });
    try {
      await page.waitForSelector('#inst-geluid');
      const uit = await page.evaluate(() => ({
        h1: document.querySelector('#pagina h1').textContent,
        naam: document.querySelector('.profiel__straatnaam').textContent,
        links: [...document.querySelectorAll('.profiel__links .rij__titel')].map(x => x.textContent),
        account: document.querySelector('a[href="/account"]') !== null,
        scroll: [document.documentElement.scrollWidth, innerWidth]
      }));
      assert.equal(uit.h1, 'Profiel en instellingen');
      assert.ok(uit.naam.length > 0);
      assert.deepEqual(uit.links, ['Uiterlijk en straatnaam wijzigen', 'Lidmaatschap', 'Code invullen']);
      assert.ok(uit.account);
      assert.equal(uit.scroll[0], uit.scroll[1], `geen zijwaarts scrollen op ${breed} ${thema}`);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }

  const { context, page, fouten } = await open(staat, { pad: '/game/jij/instellingen' });
  try {
    await page.waitForSelector('#inst-geluid');
    // geluid uit met de spatiebalk, daarna weer aan: wat er was komt terug
    const was = await page.evaluate(() => S.inst.geluid.slice());
    await page.focus('#inst-geluid');
    await page.keyboard.press('Space');
    assert.equal(await page.getAttribute('#inst-geluid', 'aria-checked'), 'false');
    assert.deepEqual(await page.evaluate(() => S.inst.geluid), [0, 0, 0]);
    await page.waitForSelector('.inst-uitleg');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#inst-vol-0');
    assert.deepEqual(await page.evaluate(() => S.inst.geluid), was);
    // terug naar de standaard: 60%
    await page.click('[data-actie="inst-standaard"]');
    assert.deepEqual(await page.evaluate(() => S.inst.geluid), [0.6, 0.6, 0.6]);
    assert.equal(await page.inputValue('#inst-vol-0'), '60');
    // volume met de pijltjes; het getal ernaast volgt meteen
    await page.focus('#inst-vol-0');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(() => S.inst.geluid[0]), 0.7);
    assert.equal(schoon(await page.textContent('#inst-vol-0 + output')), '70%');
    // thema Dag en weer Nacht: meteen, zonder herladen
    await page.focus('[data-actie="inst-thema"][data-arg="dag"]');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => [document.documentElement.getAttribute('data-thema'), S.inst.thema].join()), 'dag,dag');
    await page.click('[data-actie="inst-thema"][data-arg="nacht"]');
    assert.equal(await page.evaluate(() => [document.documentElement.getAttribute('data-thema'), S.inst.thema].join()), ',nacht');
    // minder beweging
    await page.click('label[for="inst-beweging"]');
    assert.equal(await page.getAttribute('#inst-beweging', 'aria-checked'), 'true');
    assert.equal(await page.evaluate(() => [document.documentElement.getAttribute('data-beweging'), S.inst.beweging].join()), 'weinig,minder');
    // tekstgrootte
    await page.click('[data-actie="inst-tekst"][data-arg="groot"]');
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-tekst')), 'groot');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('uitloggen: naar de voorpagina, de sessie is weg', async () => {
  const { staat } = await speler();
  const { context, page, fouten } = await open(staat, { pad: '/game/jij/instellingen' });
  try {
    await page.waitForSelector('[data-actie="inst-uitloggen"]');
    await Promise.all([page.waitForURL(URL + '/'), page.click('[data-actie="inst-uitloggen"]')]);
    const r = await page.request.get(URL + '/api/ik');
    assert.equal(r.status(), 401);
    assert.deepEqual(fouten.filter(f => !/401/.test(f)), []);
  } finally { await context.close(); }
});

test('"Code verzilveren" in Profiel en instellingen gaat naar het codeveld, met de focus erin', async () => {
  const { staat } = await speler();
  const { context, page, fouten } = await open(staat, { pad: '/game/jij/instellingen' });
  try {
    await page.click('[data-actie="inst-code"]');
    await page.waitForFunction(() => location.pathname === '/game/jij/lid' && document.activeElement && document.activeElement.id === 'lid-code');
    const [top, hoog] = await page.evaluate(() => [document.querySelector('#code').getBoundingClientRect().top, innerHeight]);
    assert.ok(top >= 0 && top < hoog, `het codeveld staat in beeld (${Math.round(top)})`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('een VIP ziet dat hij de proefweek van High roller één keer kan nemen; geen extra XP-boost per lidmaatschap meer', async () => {
  const { id, staat } = await speler({ xp: RANG.RANGEN[SJACHERAAR].xp });
  await geefLid(db, id, 'vip');
  const { context, page, fouten } = await open(staat, { breed: 1440, thema: 'dag' });
  try {
    await page.waitForSelector('.lid-actie[data-maat="hr"] [data-actie="lid-proef"]');
    assert.match(await page.textContent('.lid-stand'), /Ook als VIP kun je één keer 7 dagen High roller proberen, gratis\. Je VIP-tijd loopt intussen gewoon door\./);
    // de lijn (19 dec): de XP-boost is voor iedereen gelijk, dus hij staat niet als voordeel op de kaart
    const boost = await page.evaluate(() => [...document.querySelectorAll('.maat--hr .maat__groep li')].map(x => x.textContent.trim()).find(x => /Extra XP/.test(x)));
    assert.equal(boost, undefined);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
