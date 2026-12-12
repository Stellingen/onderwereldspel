'use strict';
// M2-16 en M2-17 in de browser: Geld › Bezit, Geld › Witwassen en Alle geldstromen (ontwerp 03 §4.5).
//  1. alle drie de pagina's tekenen zonder consolefout en zonder zijwaarts scrollen op 390 en 1440 px in Nacht en Dag;
//     bedragen staan als "€ 250", aftellers als tekst;
//  2. Bezit: een zaak kopen, verbouwen, de kas ophalen en verkopen (met de vraag), een pand kopen met een zwart deel, een
//     woning huren; elke knop reageert meteen (aria-busy in dezelfde klik) en een fout van de server staat in gewone woorden
//     in het venster;
//  3. Witwassen: een ronde starten met een snelknop, de afteller loopt, na de tijd "Innen" en het wit staat op de bank;
//     een te klein bedrag geeft "Minstens € 100." in het blad;
//  4. Alle geldstromen: inkomsten en lasten met wanneer het volgende komt; de chips filteren.
// De stand (rang, geld) zet de test in de database van de testserver met de bibliotheek van de server zelf.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const { maakDb } = require('../../server/db/pool');
const opdracht = require('../../server/lib/opdracht');
const RANG = require('../../gedeeld/regels/rangen');

let browser, db;
const BEDRAG = /^[−+]?€\u00a0\d{1,3}(\.\d{3})*$/;

async function speler({ rang = 12, bank = 5e9, zwart = 5e7 } = {}) {
  const ctx = await browser.newContext();
  const naam = `Geld_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  const staat = await ctx.storageState();
  await ctx.close();
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  const s = fn => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/geld', nu: Date.now() }, fn);
  if (rang) await s(o => o.boek('xp', RANG.RANGEN[rang].xp, 'start'));
  if (bank) await s(o => o.boek('bank', bank, 'start'));
  if (zwart) await s(o => o.boek('zwart', zwart, 'start'));
  return { id, staat };
}

async function open(staat, { breed = 390, thema = 'nacht', pad = '/game/geld/bezit' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => {
    const u = route.request().url();
    return !u.startsWith(URL) && !u.startsWith('data:') ? route.abort() : route.continue();
  });
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.teksten && OW.teksten.bezit && OW.teksten.witwassen && OW.teksten.stromen);
  return { context, page, fouten };
}

// klik en kijk in dezelfde taak of de knop meteen bezig is (kern/actie.js zet aria-busy in de klik)
async function klikDirect(page, sel) {
  return page.evaluate(s => {
    const el = document.querySelector(s);
    el.click();
    return el.getAttribute('aria-busy') === 'true' || !el.isConnected;
  }, sel);
}
// wacht tot een melding met deze tekst in beeld staat
// (hooguit twee meldingen tegelijk in beeld; de derde gaat naar het postvak en wordt voorgelezen via #sr-status)
const wachtMelding = (page, re) => page.waitForFunction(r => new RegExp(r).test((document.querySelector('#meldingen').textContent +
  ((document.getElementById('sr-status') || {}).textContent || '')).replace(/\u00a0/g, ' ')), re.source);
// fouten van het personage (persoon-lijst, pakket van een ander dat nog in aanbouw is) tellen hier niet mee
const eigen = f => f.filter(x => !/persoon-lijst: laad eerst/.test(x));
const melding = page => page.evaluate(() => document.querySelector('#meldingen').textContent.replace(/\u00a0/g, ' '));
// tekst zonder vaste spaties, om makkelijk te vergelijken (de pagina zet € 250 met U+00A0)
const tekst = async (page, sel) => String(await page.textContent(sel)).replace(/\u00a0/g, ' ');

test.before(async () => {
  browser = await chromium.launch();
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, naam: DB_NAAM }, null, { connectionLimit: 3 });
});
test.after(async () => {
  if (browser) await browser.close();
  if (db) await db.sluit();
});

test('drie pagina’s: geen fout en geen zijwaarts scrollen op 390 en 1440 in Nacht en Dag', async () => {
  const { staat } = await speler();
  // iets bezit en een lopende ronde, zodat alle blokken gevuld zijn
  {
    const { context, page } = await open(staat, { breed: 1440 });
    const uit = await page.evaluate(async () => {
      const r = [];
      for (const [u, b] of [['/api/bezit/zaak/koop', { zaak: 'fietsenmaker' }], ['/api/bezit/zaak/koop', { zaak: 'kapper' }],
        ['/api/bezit/pand/koop', { pand: 'garagebox' }], ['/api/witwas', { route: 'kees', bedrag: 500000 }]]) {
        r.push(await OW.api.post(u, b).then(() => 'ok', e => e.fout));
      }
      return r;
    });
    assert.deepEqual(uit, ['ok', 'ok', 'ok', 'ok']);
    await context.close();
  }
  for (const [pad, h1] of [['/game/geld/bezit', 'Bezit'], ['/game/geld/witwassen', 'Witwassen'], ['/game/geld/stromen', 'Alle geldstromen']]) {
    for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
      const { context, page, fouten } = await open(staat, { breed, thema, pad });
      try {
        await page.waitForSelector('.geldpagina .geldbeeld__doek');
        await page.waitForFunction(() => !document.querySelector('.geld-laden'));
        await page.waitForSelector(pad.endsWith('bezit') ? '.zaak' : pad.endsWith('witwassen') ? '.ww-ronde' : '.st-rij');
        const uit = await page.evaluate(() => ({
          h1: [...document.querySelectorAll('#pagina h1')].map(x => x.textContent),
          scroll: [document.documentElement.scrollWidth, innerWidth],
          bedragen: [...document.querySelectorAll('#pagina .getal')].map(x => x.textContent.trim()).filter(x => x.includes('€')),
          beeld: (() => { const c = document.querySelector('.geldbeeld__doek'); return [c.width, c.height]; })()
        }));
        assert.deepEqual(uit.h1, [h1]);
        assert.equal(uit.scroll[0], uit.scroll[1], `geen zijwaarts scrollen op ${pad} ${breed} ${thema}`);
        assert.deepEqual(uit.beeld, [1200, 320], 'sfeerbeeld getekend');
        assert.ok(uit.bedragen.length >= 3, 'bedragen in beeld');
        for (const b of uit.bedragen) assert.match(b.replace(/\u00a0(mln|mld)$/, ''), /^[−+]?€\u00a0[\d.,]+$/, `bedrag ${b}`);
        assert.deepEqual(eigen(fouten), [], `${pad} ${breed} ${thema}`);
      } finally { await context.close(); }
    }
  }
});

test('Bezit: zaak kopen, verbouwen, kas ophalen en verkopen; pand met zwart deel; woning huren; fout in gewone woorden', async () => {
  const { id, staat } = await speler();
  const { context, page, fouten } = await open(staat, { breed: 390 });
  try {
    await page.waitForSelector('.bz-kas');
    // geen zaken: de lege toestand noemt de echte prijs van de goedkoopste
    assert.match(await tekst(page, '.bz-sectie .leeg'), /De goedkoopste is de Fietsenmaker voor € [\d.]+\./);
    // kopen (de lijst staat open als je nog niets hebt)
    const bank0 = await page.evaluate(() => T.tegoed.bank);
    assert.ok(await klikDirect(page, '[data-actie="bezit-zaak-koop"][data-arg="fietsenmaker"]'), 'knop reageert meteen');
    await page.waitForSelector('.zaak[data-zaak="fietsenmaker"]');
    assert.ok(await page.evaluate(() => T.tegoed.bank) < bank0, 'de prijs is van de bank');
    await wachtMelding(page, /De Fietsenmaker is van jou\./);
    // kas laten oplopen, opnieuw laden: knop met bedrag, ophalen zet het op de bank
    await db.q("UPDATE bezit SET kas_sinds = DATE_SUB(kas_sinds, INTERVAL 6 HOUR) WHERE account_id = ? AND soort = 'zaak'", [id]);
    await page.evaluate(() => OW.geldbron.haal('bezit'));
    await page.waitForFunction(() => /^Kas ophalen: € [\d.]+$/.test(document.querySelector('[data-actie="bezit-ophalen"]').textContent.trim().replace(/\u00a0/g, ' ')));
    const bank1 = await page.evaluate(() => T.tegoed.bank);
    await page.click('[data-actie="bezit-ophalen"]');
    await wachtMelding(page, /opgehaald\. Het staat wit op je bank\./);
    assert.ok(await page.evaluate(() => T.tegoed.bank) > bank1, 'kas op de bank');
    // verbouwen: de kaart zegt dat er verbouwd wordt, met een afteller
    await page.click('[data-actie="bezit-verbouw"][data-arg="fietsenmaker"]');
    await page.waitForSelector('.zaak[data-zaak="fietsenmaker"] .zaak__bouw [data-tot]');
    assert.match(await tekst(page, '.zaak__bouw'), /Wordt verbouwd naar niveau 2, klaar over (\d+ uur|\d+:\d\d)/);
    // verkopen met de vraag
    await page.click('[data-actie="bezit-zaak-verkoop"][data-arg="fietsenmaker"]');
    await page.waitForSelector('dialog.blad--geld[open]');
    assert.match(await tekst(page, 'dialog.blad--geld .blad__uitleg'), /Je krijgt € [\d.]+ terug van de € [\d.]+ die erin zit\./);
    await page.click('dialog.blad--geld .knop--gevaar');
    await page.waitForSelector('.zaak[data-zaak="fietsenmaker"]', { state: 'detached' });
    await wachtMelding(page, /De Fietsenmaker is verkocht\./);

    // pand met een zwart deel: snelknop 10%, de som klopt en de koop gaat (de notaris valt soms door de mand)
    await page.evaluate(() => { const d = document.querySelector('.bz-meer[data-blok="panden"]'); if (!d.open) d.querySelector('summary').click(); });
    await page.click('[data-actie="bezit-pand-koop"][data-arg="garagebox"]');
    // sinds afwerkronde 2 (A2-2) het bedragblad: het bedrag is het zwarte deel, leeg laten mag
    await page.waitForSelector('dialog.blad--pand[open] input');
    assert.match((await tekst(page, 'dialog.blad--pand .pandkoop__som')).replace(/\s+/g, ''), /^Koopsom€[\d.]+Overdrachtsbelasting\(4%\)€[\d.]+Vanjebank€[\d.]+$/);
    await page.click('dialog.blad--pand [data-snel="0.25"]');
    const som = await tekst(page, 'dialog.blad--pand .pandkoop__som');
    assert.match(som, /Zwart onder de tafel−€ [\d.]+/);
    assert.match(await tekst(page, 'dialog.blad--pand .bedragblad__knop'), /^Koop voor € [\d.]+$/);
    await page.click('dialog.blad--pand .bedragblad__knop');
    await page.waitForSelector('dialog.blad--pand', { state: 'detached' });
    await wachtMelding(page, /De Garagebox in Delfshoek is van jou\.|De notaris viel door de mand\./);

    // fout van de server in gewone woorden: de bank is leeg terwijl de pagina nog denkt van niet
    await page.evaluate(() => { const d = document.querySelector('.bz-meer[data-blok="woning"]'); if (!d.open) d.querySelector('summary').click(); });
    await db.q('UPDATE tegoed SET bank = 0 WHERE account_id = ?', [id]);
    await page.click('[data-actie="bezit-woning"][data-arg="kamer:huur"]');
    await page.waitForSelector('dialog.blad--geld[open]');
    await page.click('dialog.blad--geld .knop--hoofd');
    await page.waitForSelector('dialog.blad--geld .geld-fout:not([hidden])');
    assert.match(await tekst(page, 'dialog.blad--geld .geld-fout'), /niet genoeg/);
    await page.click('dialog.blad--geld .knop--stil');
    // met geld lukt het wel
    await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/geld', nu: Date.now() }, o => o.boek('bank', 1e8, 'start'));
    await page.evaluate(() => OW.geldbron.haal('bezit'));
    await page.click('[data-actie="bezit-woning"][data-arg="kamer:huur"]');
    await page.click('dialog.blad--geld .knop--hoofd');
    await page.waitForFunction(() => document.querySelector('.woning-nu__naam') && document.querySelector('.woning-nu__naam').textContent === 'Kamer in de Tunnelbuurt');
    assert.match(await tekst(page, '.woning-nu'), /Gehuurd voor € [\d.]+ per dag/);
    assert.deepEqual(eigen(fouten).filter(f => !/409/.test(f)), []);
  } finally { await context.close(); }
});

test('Witwassen: ronde starten met een snelknop, afteller, innen; te klein bedrag geeft een gewone fout', async () => {
  const { id, staat } = await speler();
  const { context, page, fouten } = await open(staat, { breed: 1440, thema: 'dag', pad: '/game/geld/witwassen' });
  try {
    await page.waitForSelector('[data-actie="witwas-open"][data-arg="kees"]');
    // dichte routes zeggen waarom
    assert.match(await tekst(page, '.ww-routes'), /Hiervoor heb je een eigen zaak nodig\./);
    await page.click('[data-actie="witwas-open"][data-arg="kees"]');
    // sinds afwerkronde 2 (A2-2) hetzelfde bedragblad als op de bank
    await page.waitForSelector('dialog.blad--was[open] input');
    await page.fill('dialog.blad--was input', '50');
    assert.equal((await tekst(page, 'dialog.blad--was .bedragblad__fout')).replace(/\u00a0/g, ' '), 'Dat is te weinig. Minimaal € 100.');
    assert.equal(await page.getAttribute('dialog.blad--was .bedragblad__knop', 'aria-disabled'), 'true');
    await page.click('dialog.blad--was [data-snel="0.5"]');       // de helft
    const uitkomst = (await tekst(page, '.bedragblad__uitkomst')).trim();
    assert.match(uitkomst, /^Je krijgt € [\d.]+ wit, om \d\d:\d\d\.$/);
    const zwart0 = await page.evaluate(() => T.tegoed.zwart);
    await page.click('dialog.blad--was .bedragblad__knop');
    await page.waitForSelector('dialog.blad--was', { state: 'detached' });
    await page.waitForSelector('.ww-ronde [data-tot]');
    assert.ok(await page.evaluate(() => T.tegoed.zwart) < zwart0, 'het zwart is eraf');
    assert.match(await tekst(page, '.ww-ronde .teller'), /^\d{1,2}:\d\d$/);
    const t0 = await tekst(page, '.ww-ronde .teller');
    await page.waitForFunction(t => document.querySelector('.ww-ronde .teller').textContent !== t, t0, { timeout: 3000 });
    // dezelfde route nog eens: de rij zegt dat er al een loopt
    assert.match(await tekst(page, '.ww-routes'), /Er loopt al een ronde/);
    // de tijd is om: Innen
    await db.q("UPDATE witwas SET klaar_op = DATE_SUB(NOW(3), INTERVAL 1 SECOND), start_op = DATE_SUB(NOW(3), INTERVAL 31 MINUTE) WHERE account_id = ?", [id]);
    await page.evaluate(() => OW.geldbron.neem('witwas', Object.assign({}, OW.geldbron.data('witwas'), {
      rondes: OW.geldbron.data('witwas').rondes.map(r => Object.assign({}, r, { klaar: OW.nu() - 1000 })) })));
    await page.waitForSelector('[data-actie="witwas-innen"]');
    const bank0 = await page.evaluate(() => T.tegoed.bank);
    await page.click('[data-actie="witwas-innen"]');
    await wachtMelding(page, /wit staat op je bank|Kees was ermee vandoor/);
    const ronde = (await db.q('SELECT status, uit FROM witwas WHERE account_id = ?', [id]))[0];
    if (ronde.status === 'gelukt') assert.equal(await page.evaluate(() => T.tegoed.bank), bank0 + Number(ronde.uit));
    await page.waitForSelector('.ww-oud');
    assert.deepEqual(eigen(fouten), []);
  } finally { await context.close(); }
});

test('Alle geldstromen: binnen en eraf met wanneer, chips filteren', async () => {
  const { staat } = await speler();
  const { context, page, fouten } = await open(staat, { breed: 390, pad: '/game/geld/bezit' });
  try {
    await page.evaluate(async () => {
      await OW.api.post('/api/bezit/zaak/koop', { zaak: 'snackbar' });
      await OW.api.post('/api/bezit/woning', { woning: 'appartement', wijze: 'huur' });
      await OW.api.post('/api/witwas', { route: 'kees', bedrag: 200000 });
      await OW.api.post('/api/bank/deposito', { dagen: 1, bedrag: 1000000 });
    });
    await page.click('a[href="/game/geld/stromen"]');
    await page.waitForSelector('.st-rij');
    const uit = await page.evaluate(() => ({
      binnen: [...document.querySelectorAll('[aria-labelledby="st-in-t"] .rij__titel')].map(x => x.textContent),
      eraf: [...document.querySelectorAll('[aria-labelledby="st-uit-t"] .rij__titel')].map(x => x.textContent),
      wanneer: [...document.querySelectorAll('.st-wanneer')].map(x => x.textContent.replace(/\u00a0/g, ' ').trim()),
      kop: [...document.querySelectorAll('.st-stats .stat__getal')].map(x => x.textContent)
    }));
    assert.ok(uit.binnen.includes('Snackbar'));
    assert.ok(uit.binnen.includes('Witwassen via Ome Kees'));
    assert.ok(uit.binnen.includes('Deposito van 1 dag'));
    assert.ok(uit.eraf.includes('Huur van Appartement'));
    assert.ok(uit.wanneer.some(x => /in de kas$/.test(x)), 'kas van de zaak');
    assert.ok(uit.wanneer.some(x => /^over \d{1,2}:\d\d$/.test(x)), 'witwasronde met afteller');
    assert.ok(uit.wanneer.some(x => /^om 05:00, over \d+ uur( \d+ min)?$|^om 05:00, over \d{1,2}:\d\d$/.test(x)), 'huur om 05:00');
    assert.equal(uit.kop.length, 3);
    assert.match(uit.kop[0], /^\+€\u00a0[\d.]+$/);
    // filter: alleen witwassen
    await page.click('[data-actie="stromen-filter"][data-arg="witwas"]');
    await page.waitForFunction(() => document.querySelector('[data-arg="witwas"]').getAttribute('aria-pressed') === 'true');
    const na = await page.evaluate(() => [...document.querySelectorAll('.st-rij .rij__titel')].map(x => x.textContent));
    assert.deepEqual(na, ['Witwassen via Ome Kees']);
    assert.equal((await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])).reduce((a, b) => a - b), 0);
    assert.deepEqual(eigen(fouten), []);
  } finally { await context.close(); }
});
