'use strict';
// Feest bij buit (eenvoudronde E5) in de browser: de teller van het geld in de HUD (ui/teller.js) en de losse uitslag.
//  1. erbij: het geld telt zichtbaar op, hooguit 600 ms, en licht groen op; eraf: rood, 300 ms; daarna weer gewoon;
//  2. minder beweging: het bedrag springt meteen (geen tussenstanden), de kleur licht wel even op;
//  3. geen vertraging van invoer: een tik op Snel terwijl de teller loopt, start de klus meteen;
//  4. de losse uitslag (OW.uitslagLos): onder de HUD, je tikt erdoorheen, verdwijnt vanzelf, niet als de kaart van de klus
//     op de pagina staat; 390 en 1440 in Nacht.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { URL } = require('../hulp/omgeving');
const persoonHulp = require('../hulp/persoon');

let browser, staat;

test.before(async () => {
  browser = await chromium.launch();
  const ctx = await browser.newContext();
  const naam = `Teller_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', { headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 } });
  assert.equal(r.status(), 201, 'registreren');
  await persoonHulp.geefPersoon(ctx.request, URL);
  staat = await ctx.storageState();
  await ctx.close();
});
test.after(async () => { if (browser) await browser.close(); });

async function open({ breed = 390, pad = '/game/straat/klussen', beweging = null, eigenTegoed = false } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 }, colorScheme: 'dark',
    hasTouch: breed < 1024, isMobile: breed < 1024 });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.schil && OW.schil.stats.rondes > 0 && document.querySelector('[data-s="zwart"]'));
  // het geld hieronder verandert alleen in de browser; een gewijzigd tegoed laat Doelen en Mo opnieuw ophalen, en dat
  // antwoord zou het echte tegoed terugzetten (een tweede teller, omlaag). Daarom gaat het tegoed uit de antwoorden.
  if (eigenTegoed) {
    await page.route('**/api/**', async route => {
      const resp = await route.fetch();
      let body = await resp.text();
      try { const j = JSON.parse(body); if (j && typeof j === 'object' && 'tegoed' in j) { delete j.tegoed; body = JSON.stringify(j); } } catch (e) { /* geen JSON */ }
      const k = Object.assign({}, resp.headers()); delete k['content-encoding']; delete k['content-length'];
      return route.fulfill({ status: resp.status(), headers: k, body });
    });
  }
  if (beweging) await page.evaluate(b => document.documentElement.setAttribute('data-beweging', b), beweging);
  return { context, page, fouten };
}

// verandert het contante geld zoals een antwoord van de server en kijkt elk beeld hoe de teller loopt
const meet = (page, plus) => page.evaluate(plus => new Promise(klaar => {
  const el = document.querySelector('[data-s="zwart"]');
  const standen = new Set(), kleur = new Set();
  const t0 = performance.now();
  let eind = 0, begin = 0;
  OW.tegoed.neem({ tegoed: Object.assign({}, T.tegoed, { zwart: T.tegoed.zwart + plus }) });
  const kijk = () => {
    standen.add(el.textContent);
    if (el.classList.contains('telt-erbij')) kleur.add('erbij');
    if (el.classList.contains('telt-eraf')) kleur.add('eraf');
    // de duur van de telling zelf: van het eerste beeld waarin hij loopt tot het beeld waarin hij klaar is
    if (!begin && el.classList.contains('is-telt')) begin = performance.now();
    if (!eind && !el.classList.contains('is-telt') && (begin || performance.now() - t0 > 100)) eind = begin ? performance.now() - begin : -1;
    if (performance.now() - t0 < 1500) requestAnimationFrame(kijk);
    else klaar({ standen: standen.size, kleur: [...kleur], eind, na: el.textContent, licht: el.classList.contains('telt-erbij') || el.classList.contains('telt-eraf'),
      verborgen: el.getAttribute('aria-hidden'), kleurNu: getComputedStyle(el).color });
  };
  requestAnimationFrame(kijk);
}), plus);

test('erbij telt op in hooguit 600 ms en licht groen op; eraf rood in 300 ms', async () => {
  const { context, page, fouten } = await open({ eigenTegoed: true });
  try {
    assert.deepEqual(await page.evaluate(() => [OW.teller.duur(0, 100, 100), OW.teller.duur(0, 16900, 100), OW.teller.duur(0, 1e9, 100), OW.teller.duur(500, 100, 100)]),
      [323, 467, 600, 300], 'de duur: kort voor een paar euro, nooit langer dan 600 ms, eraf 300 ms');
    // groene kleur tijdens het tellen
    const groen = await page.evaluate(() => {
      const el = document.querySelector('[data-s="zwart"]');
      OW.tegoed.neem({ tegoed: Object.assign({}, T.tegoed, { zwart: T.tegoed.zwart + 2500000 }) });
      return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r({ kleur: getComputedStyle(el).color, geld: getComputedStyle(document.documentElement).getPropertyValue('--geld').trim() }))));
    });
    assert.equal(groen.kleur, 'rgb(142, 227, 168)', 'groen tijdens het tellen (--geld ' + groen.geld + ')');
    await page.waitForTimeout(1200);
    const op = await meet(page, 1690000);
    console.log(`# erbij: ${op.standen} standen, klaar na ${Math.round(op.eind)} ms`);
    assert.ok(op.standen >= 4, `het bedrag loopt zichtbaar op (${op.standen} standen)`);
    assert.ok(op.eind > 300 && op.eind <= 600 + 50, `klaar binnen 600 ms (plus een beeld): ${Math.round(op.eind)} ms`);
    assert.deepEqual(op.kleur, ['erbij']);
    assert.equal(op.licht, false, 'na afloop weer de gewone kleur');
    assert.equal(op.verborgen, null);
    const af = await meet(page, -500000);
    console.log(`# eraf: klaar na ${Math.round(af.eind)} ms`);
    assert.deepEqual(af.kleur, ['eraf']);
    assert.ok(af.eind > 0 && af.eind <= 300 + 50, `eraf binnen 300 ms: ${Math.round(af.eind)} ms`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('minder beweging: het bedrag springt meteen, de kleur licht wel even op', async () => {
  const { context, page, fouten } = await open({ beweging: 'weinig', eigenTegoed: true });
  try {
    const op = await meet(page, 1690000);
    assert.ok(op.standen <= 2, `geen tussenstanden (${op.standen})`);
    assert.equal(op.eind, -1, 'de teller liep niet');
    assert.deepEqual(op.kleur, ['erbij']);
    assert.equal(op.licht, false);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('geen vertraging: een tik op Snel terwijl de teller loopt, start de klus meteen', async () => {
  const { context, page, fouten } = await open();
  try {
    await page.locator('.kk__snel').first().waitFor();
    const verzoek = page.waitForRequest(r => r.method() === 'POST' && /\/api\/klus/.test(r.url()), { timeout: 3000 });
    await page.evaluate(() => OW.tegoed.neem({ tegoed: Object.assign({}, T.tegoed, { zwart: T.tegoed.zwart + 90000000 }) }));
    await page.waitForFunction(() => document.querySelector('[data-s="zwart"]').classList.contains('is-telt'));
    const t0 = Date.now();
    await page.locator('.kk__snel').first().tap();
    const telt = await page.evaluate(() => document.querySelector('[data-s="zwart"]').classList.contains('is-telt'));
    await verzoek;
    const ms = Date.now() - t0;
    console.log(`# klus gevraagd ${ms} ms na de tik, teller liep nog: ${telt}`);
    assert.ok(ms < 1000, `de klus start meteen (${ms} ms)`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

for (const breed of [390, 1440]) {
  test(`losse uitslag op ${breed}: onder de HUD, je tikt erdoorheen, gaat vanzelf weg; niet als de kaart er staat`, async () => {
    const { context, page, fouten } = await open({ breed });
    try {
      const uit = await page.evaluate(() => {
        const r = OW.uitslagLos({ soort: 'gepakt', tekst: 'Toch gepakt', regel: '3 minuten cel', ms: 900 });
        const el = document.querySelector('.los-uitslag');
        const b = el.getBoundingClientRect(), hud = document.getElementById('hud').getBoundingClientRect();
        const onder = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        return { r, soort: el.className, tekst: el.textContent, onderHud: b.top >= hud.bottom - 1, binnen: b.left >= 0 && b.right <= innerWidth,
          doorheen: !!onder && !el.contains(onder), blad: !!document.querySelector('dialog[open]'), voorlezen: el.getAttribute('aria-hidden') };
      });
      assert.deepEqual(uit, { r: true, soort: 'los-uitslag feest feest--gepakt', tekst: 'Toch gepakt3 minuten cel', onderHud: true, binnen: true,
        doorheen: true, blad: false, voorlezen: 'true' });
      await page.waitForFunction(() => !document.querySelector('.los-uitslag'), null, { timeout: 2000 });
      // de kaart van deze klus staat op Misdaden: dan zegt de kaart het al
      const metKaart = await page.evaluate(() => { const id = document.querySelector('.kk[data-k]').getAttribute('data-k'); return OW.uitslagLos({ soort: 'goed', tekst: 'Ontkomen', klus: id }); });
      assert.equal(metKaart, false);
      const zonder = await page.evaluate(() => OW.uitslagLos({ soort: 'goed', tekst: 'Ontkomen', klus: 'bestaat-hier-niet' }));
      assert.equal(zonder, true);
      // een tweede vervangt de eerste
      await page.evaluate(() => OW.uitslagLos({ soort: 'perfect', tekst: 'Perfect' }));
      assert.equal(await page.locator('.los-uitslag').count(), 1);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}
