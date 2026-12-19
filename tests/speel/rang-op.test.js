'use strict';
// Het moment van een nieuwe rang (ui/rang-op.js, eenvoudronde E5) in de browser:
//  1. de lijst komt uit de regels: de nieuwe klussen bij naam met hun hoogste buit en wat opengaat, zonder de Pixelstad
//     zolang die dicht is; bij een sprong over twee rangen alles van beide;
//  2. 390 en 1440 in Nacht: schermvullend, de rang in grote letters in de kleur van de plek, past in de breedte, het
//     personage groot getekend, de lijst in beeld, het geluid rang-omhoog; één tik (ergens) sluit en de focus gaat terug;
//  3. het wacht: niet tijdens een minigame, niet over een ander venster, en na een spel eerst 1,1 s voor de uitslag;
//  4. een leeftijdstrap ouder: de regel van de nieuwe trap en de overgang van B4 (.moment__persoon met data-trap);
//     binnen dezelfde trap geen regel; een beloning (als de server die meegeeft) bovenaan;
//  5. minder beweging: niets beweegt.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const persoonHulp = require('../hulp/persoon');
const RANG = require('../../gedeeld/regels/rangen');
const M = require('../../gedeeld/regels/misdaden');

let browser, staat;

test.before(async () => {
  browser = await chromium.launch();
  const ctx = await browser.newContext();
  const naam = `RangOp_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', { headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 } });
  assert.equal(r.status(), 201, 'registreren');
  await persoonHulp.geefPersoon(ctx.request, URL);
  staat = await ctx.storageState();
  await ctx.close();
  // op Sjacheraar: de trap van het personage wisselt bij Dief (rang 4)
  const db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, timezone: 'Z' });
  try {
    const [[a]] = await db.query('SELECT id FROM accounts WHERE naam = ?', [naam]);
    await db.query('UPDATE tegoed SET xp = ?, rang = 3 WHERE account_id = ?', [RANG.RANGEN[3].xp + 10, a.id]);
  } finally { await db.end(); }
});
test.after(async () => { if (browser) await browser.close(); });

async function open({ breed = 390, pad = '/game/straat/klussen', beweging = null } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 }, colorScheme: 'dark',
    hasTouch: breed < 1024, isMobile: breed < 1024 });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.rangOp && OW.schil && OW.schil.stats.rondes > 0);
  if (beweging) await page.evaluate(b => document.documentElement.setAttribute('data-beweging', b), beweging);
  // het geluid: alleen kijken wat er gevraagd wordt (dat geluid.js uit en aan respecteert, testen de geluidstests)
  await page.evaluate(() => { window.__geluid = []; const s = OW.geluid.speel; OW.geluid.speel = (n, o) => { window.__geluid.push(n); return s(n, o); }; });
  return { context, page, fouten };
}

test('de lijst komt uit de regels: klussen bij naam met buit, wat opengaat, zonder de Pixelstad', async () => {
  const { context, page, fouten } = await open();
  try {
    const uit = await page.evaluate(() => ({ een: OW.rangOp.wat(1, 2), twee: OW.rangOp.wat(0, 2), stad: OW.rangNieuw('training, Pixelstad, kliniek') }));
    const namen = M.vanRang(2).map(k => k.naam);
    assert.deepEqual(uit.een.filter(d => d.soort === 'klus').map(d => d.naam), namen, 'de klussen van Loopjongen bij naam');
    for (const d of uit.een.filter(d => d.soort === 'klus')) assert.match(d.sub, /^Nieuwe klus, buit tot €\s\d/);
    assert.deepEqual(uit.een.filter(d => d.soort === 'open').map(d => d.naam), RANG.RANGEN[2].nieuw.split(', ').map(x => x[0].toUpperCase() + x.slice(1)));
    assert.equal(uit.twee.filter(d => d.soort === 'klus').length, M.vanRang(1).length + M.vanRang(2).length, 'twee rangen omhoog: alles van beide');
    assert.ok(!/pixelstad/i.test(uit.stad), 'de Pixelstad niet zolang hij dicht is');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

for (const breed of [390, 1440]) {
  test(`${breed}: schermvullend, rang groot in de kleur van de plek, personage, lijst, geluid; één tik sluit`, async () => {
    const { context, page, fouten } = await open({ breed });
    try {
      const opener = await page.evaluate(() => { const k = document.querySelector('.kk__speel'); k.focus(); return !!k; });
      assert.ok(opener);
      assert.equal(await page.evaluate(() => OW.rangOp(2, 1, { meteen: true })), true);
      await page.waitForSelector('dialog[open].rang-op');
      // het personage is getekend (de bestaande tekenaar) en de binnenkomst is voorbij
      await page.waitForFunction(() => { const c = document.querySelector('dialog.rang-op canvas'); return c && c.width > 1 && !c.hidden; }, null, { timeout: 15000 });
      await page.waitForTimeout(1300);
      const m = await page.evaluate(() => {
        const d = document.querySelector('dialog.rang-op'), r = d.getBoundingClientRect(), kop = d.querySelector('h2'), c = d.querySelector('canvas').getBoundingClientRect();
        const kleur = getComputedStyle(kop).color;
        const plek = getComputedStyle(document.body).getPropertyValue('--deel').trim();
        const proef = document.createElement('i'); proef.style.color = plek; document.body.append(proef); const plekKleur = getComputedStyle(proef).color; proef.remove();
        const lijst = [...d.querySelectorAll('.rang-op__klussen b')].map(b => b.textContent);
        const open = [...d.querySelectorAll('.rang-op__open li')].map(b => b.textContent.trim());
        const knop = d.querySelector('.blad__voet .knop').getBoundingClientRect();
        return { vol: Math.round(r.width) === innerWidth && Math.round(r.height) === innerHeight, kop: kop.textContent, uitleg: d.querySelector('.blad__uitleg').textContent,
          letters: parseFloat(getComputedStyle(kop).fontSize), past: kop.scrollWidth <= kop.clientWidth + 1, kleur, plekKleur, transform: getComputedStyle(kop).textTransform,
          persoon: Math.round(c.height), lijst, open, zij: document.documentElement.scrollWidth <= innerWidth, knopInBeeld: knop.bottom <= innerHeight + 1 };
      });
      console.log(`# ${breed}: rang ${m.letters}px, personage ${m.persoon}px, ${m.lijst.length} klussen, ${m.open.length} open`);
      assert.equal(m.vol, true, 'schermvullend');
      assert.equal(m.kop, RANG.RANGEN[2].naam);
      assert.equal(m.uitleg, 'Nieuwe rang');
      assert.equal(m.transform, 'uppercase');
      assert.ok(m.letters >= 40, `de rang in grote letters (${m.letters} px)`);
      assert.ok(m.past, 'de rang past in de breedte');
      assert.equal(m.kleur, m.plekKleur, 'in de kleur van de plek (Misdaden)');
      assert.ok(m.persoon >= (breed < 1024 ? 180 : 400), `het personage groot (${m.persoon} px)`);
      assert.deepEqual(m.lijst, M.vanRang(2).map(k => k.naam));
      assert.ok(m.open.includes('Ome Kees'));
      assert.equal(m.zij, true, 'geen zijwaarts scrollen');
      assert.equal(m.knopInBeeld, true, 'Verder staat in beeld');
      assert.deepEqual(await page.evaluate(() => window.__geluid), ['rang-omhoog']);
      // één tik, ergens op het moment (niet op de knop), sluit; de focus gaat terug
      const lijst = await page.locator('dialog.rang-op .rang-op__lijstkop').boundingBox();
      if (breed < 1024) await page.touchscreen.tap(lijst.x + 10, lijst.y + 5); else await page.mouse.click(lijst.x + 10, lijst.y + 5);
      await page.waitForFunction(() => !document.querySelector('dialog.rang-op'));
      assert.equal(await page.evaluate(() => [OW.rangOp.open, document.activeElement && document.activeElement.classList.contains('kk__speel')].join('|')), '|true');
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}

test('het wacht: niet tijdens een minigame of over een venster, na een spel eerst de uitslag', async () => {
  const { context, page, fouten } = await open();
  try {
    // tijdens een spel (MG.bezig): niets, ook niet na lang wachten
    await page.evaluate(() => { window.MG = window.MG || {}; MG.bezig = true; OW.rangOp(2, 1); });
    await page.waitForTimeout(2000);
    assert.equal(await page.locator('dialog.rang-op').count(), 0, 'niet midden in een minigame');
    // het spel is klaar: eerst 1,1 s de uitslag, dan het moment
    const t = await page.evaluate(() => new Promise(r => {
      MG.bezig = false;
      const t0 = performance.now();
      const kijk = () => (document.querySelector('dialog.rang-op') ? r(performance.now() - t0) : requestAnimationFrame(kijk));
      kijk();
    }));
    console.log(`# na het spel: moment na ${Math.round(t)} ms`);
    assert.ok(t >= 1000 && t < 2000, `na de uitslag (${Math.round(t)} ms)`);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('dialog.rang-op'));
    // over een ander venster (zoals de keuze na gepakt): pas als dat dicht is
    await page.evaluate(() => { window.__v = OW.venster({ titel: 'Gepakt', inhoud: 'Kies' }); OW.rangOp(3, 2, { meteen: true }); });
    await page.waitForTimeout(800);
    assert.equal(await page.locator('dialog.rang-op').count(), 0, 'niet over een ander venster');
    await page.evaluate(() => window.__v.sluit());
    await page.waitForSelector('dialog[open].rang-op', { timeout: 2000 });
    assert.equal(await page.locator('dialog[open]').count(), 1, 'één venster tegelijk');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('een trap ouder: de regel en de overgang van B4; binnen de trap geen regel; beloning bovenaan', async () => {
  const { context, page, fouten } = await open({ pad: '/game' });
  try {
    await page.evaluate(() => OW.rangOp(4, 3, { meteen: true, beloning: 15000 }));
    await page.waitForSelector('dialog[open].rang-op .moment__persoon[data-trap]', { timeout: 15000 });
    const begin = await page.evaluate(() => document.querySelector('dialog.rang-op .moment__persoon').getAttribute('data-trap'));
    assert.equal(begin, '0', 'eerst zijn oude gezicht');
    await page.waitForFunction(() => document.querySelector('dialog.rang-op .moment__persoon').getAttribute('data-trap') === '1', null, { timeout: 6000 });
    const m = await page.evaluate(() => ({ regel: document.querySelector('dialog.rang-op .moment__tekst').textContent,
      eerste: document.querySelector('.rang-op__lijst > .rang-op__rij b').textContent.replace(/\s/g, ' '), kleur: getComputedStyle(document.querySelector('dialog.rang-op h2')).color,
      goud: (() => { const p = document.createElement('i'); p.style.color = 'var(--messing)'; document.body.append(p); const k = getComputedStyle(p).color; p.remove(); return k; })() }));
    assert.equal(m.regel, require('../../public/klik/src/teksten/eerste-dag').jaren[1]);
    assert.equal(m.eerste, 'Beloning € 150');
    assert.equal(m.kleur, m.goud, 'op Start goud');
    await page.keyboard.press('Escape');
    await page.evaluate(() => OW.rangOp(5, 4, { meteen: true }));
    await page.waitForSelector('dialog[open].rang-op');
    assert.equal(await page.locator('dialog.rang-op .moment__tekst').count(), 0, 'binnen dezelfde trap geen regel');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('minder beweging: niets beweegt', async () => {
  const { context, page, fouten } = await open({ beweging: 'weinig' });
  try {
    await page.evaluate(() => OW.rangOp(2, 1, { meteen: true }));
    await page.waitForSelector('dialog[open].rang-op');
    const anim = await page.evaluate(() => [...document.querySelectorAll('dialog.rang-op, dialog.rang-op h2, .rang-op__persoon, .rang-op__rij, .rang-op__open li')]
      .map(el => getComputedStyle(el).animationName).concat(getComputedStyle(document.querySelector('dialog.rang-op'), '::before').animationName));
    assert.ok(anim.every(a => a === 'none'), 'geen animatie: ' + anim.join(','));
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
