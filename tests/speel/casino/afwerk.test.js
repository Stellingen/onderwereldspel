'use strict';
// Afwerkronde 2 van het casino (A2-7): wat bij het spelen als speler mis bleek, vastgelegd.
//  1. saldo in de kop: een laat antwoord met nog_te_zien (de wachtlus van Hoogvlieger na uitstappen, een tweede tik) zet
//     de winst van een getoonde ronde niet weer van het saldo af
//  2. Eerlijk spel: de nagerekende ronde zegt wat er gebeurde (de bal viel op …), bedragen tot op de cent, en hoe je
//     buiten de pagina narekent
//  3. statistieken en roulette: bedragen die geen hele euro's zijn staan met centen (la partage: € 0,50), zodat
//     ingezet, terug en netto met elkaar kloppen
//  4. VIP en High roller: eigen fiches en (High roller) een eigen laken, en "Zo werkt het" noemt de hogere limieten
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const H = require('./casino-hulp');
const E = require('./eindronde-hulp');
const { URL } = require('../../hulp/omgeving');

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });

const ulid = () => {
  const T = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  let t = Date.now(), s = '';
  for (let i = 0; i < 10; i++) { s = T[t % 32] + s; t = Math.floor(t / 32); }
  for (let i = 0; i < 16; i++) s += T[Math.floor(Math.random() * 32)];
  return s;
};
const kopEuro = page => page.evaluate(() => Number(document.querySelector('[data-saldo]').textContent.replace(/[^0-9]/g, '')));

test('saldo in de kop blijft gelijk aan de server als een laat antwoord de getoonde ronde nog als onbekeken telt', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/kraslot' });
  try {
    await page.waitForFunction(() => OW.casino.schil.huidig() && OW.casino.schil.huidig().spel, null, { timeout: 15000 });
    // tot er een ronde met uitbetaling is (een kraslot betaalt vaak iets)
    // precies één lot tegelijk: kopen, alles openkrassen, wachten op de uitslag en tot het spel stil is
    await E.telKlaar(page);
    const eenLot = async () => {
      const n = await page.evaluate(() => (window.__klaar || []).length);
      await page.waitForFunction(() => ['rust', 'klaar'].includes(OW.casino.schil.huidig().spel._.fase()) && !OW.casino.schil.huidig().bezig, null, { timeout: 15000 });
      await page.evaluate(() => OW.casino.schil.huidig().spel._.koop(true));
      await page.waitForFunction(() => OW.casino.schil.huidig().spel._.fase() === 'kras', null, { timeout: 20000 });
      await page.evaluate(() => OW.casino.schil.huidig().spel._.allesOpen());
      await page.waitForFunction(n => window.__klaar.length > n, n, { timeout: 20000 });
      await page.waitForTimeout(300);
      return page.evaluate(() => { const r = window.__klaar[window.__klaar.length - 1]; return { ronde_id: r.ronde_id, uit: r.uit }; });
    };
    let r = null;
    for (let i = 0; i < 15 && !(r && r.uit > 0); i++) { if (i) await page.waitForTimeout(1100); r = await eenLot(); }
    assert.ok(r.uit > 0, 'een kraslot met een prijs');
    const server = await H.saldo(id);
    assert.equal(await kopEuro(page), Math.floor(server / 100), 'kop na de uitslag');
    // het late antwoord: dezelfde ronde, met de server die hem nog als onbekeken telt (gezien gaat pas met het volgende verzoek)
    await page.evaluate(id => {
      const r = window.__klaar.find(x => x.ronde_id === id);
      OW.casino.schil.huidig().schil.neem(Object.assign({}, r, { nog_te_zien: r.uit }));
    }, r.ronde_id);
    assert.equal(await kopEuro(page), Math.floor(server / 100), 'kop na een laat antwoord');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('Eerlijk spel: de nagerekende ronde noemt de uitkomst en de bedragen tot op de cent', async () => {
  const { staat } = await H.speler(browser);
  const ctx = await browser.newContext({ storageState: staat });
  const api = (pad, data) => ctx.request.post(URL + pad, { headers: { Origin: URL, 'X-OW': '1' }, data });
  // € 1 op rood en € 1 op 17: valt de 0, dan € 0,50 terug (la partage)
  const r = await (await api('/api/casino/ronde', { ronde_id: ulid(), spel: 'roulette', inzet: 200, keuze: { inzetten: [['nummer:17', 100], ['rood', 100]] } })).json();
  assert.ok(r.ronde_id, 'ronde gespeeld');
  await ctx.close();
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/eerlijk' });
  try {
    await page.waitForSelector('[data-ee-nieuw] [type="submit"]', { timeout: 15000 });
    await page.locator('[data-ee-nieuw] [type="submit"]').click();
    await page.waitForSelector('[data-ee-ronde]', { timeout: 15000 });
    await page.locator(`[data-ee-ronde="${r.ronde_id}"]`).click();
    await page.waitForSelector('.ee-uitkomst', { timeout: 15000 });
    const tekst = await page.locator('.ee-uitslag').first().innerText();
    assert.match(tekst, /Deze ronde klopt/i);
    assert.match(tekst, new RegExp(`De bal viel op ${r.zicht.getal} \\((rood|zwart|groen)\\)`));
    const verwacht = r.uit % 100 ? (r.uit / 100).toFixed(2).replace('.', ',') : String(r.uit / 100);
    assert.ok(tekst.includes('€ ' + verwacht) || tekst.includes('€ ' + verwacht), `uitbetaling ${verwacht} tot op de cent in: ${tekst}`);
    assert.match(tekst, /Zelf narekenen/);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('statistieken: een bedrag dat geen hele euro is staat met centen', async () => {
  const { id, staat } = await H.speler(browser);
  const ctx = await browser.newContext({ storageState: staat });
  const api = (pad, data) => ctx.request.post(URL + pad, { headers: { Origin: URL, 'X-OW': '1' }, data });
  // slots geven vaak een uitbetaling met centen; speel tot er een is
  let uit = 0;
  for (let i = 0; i < 25 && !(uit % 100); i++) {
    const r = await (await api('/api/casino/ronde', { ronde_id: ulid(), spel: 'visdief', inzet: 200, keuze: {} })).json();
    if (r.ronde_id) uit = r.uit;
    await new Promise(z => setTimeout(z, 1050));
  }
  await ctx.close();
  assert.ok(uit % 100, 'een ronde met centen');
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/stats' });
  try {
    await page.waitForSelector('.st-ronde__geld', { timeout: 15000 });
    const tekst = await page.locator('main, body').first().innerText();
    const terug = (await H.dbNu().q("SELECT CAST(SUM(uit) AS CHAR) s FROM casino_ronde WHERE account_id = ? AND spel = 'visdief'", [id]))[0].s;
    const t = Number(terug);
    const vorm = t % 100 ? Math.floor(t / 100).toLocaleString('nl-NL') + ',' + String(t % 100).padStart(2, '0') : Math.floor(t / 100).toLocaleString('nl-NL');
    assert.ok(tekst.includes(vorm), `terug ${vorm} in de statistieken`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('High roller: eigen fiches en laken aan tafel, hogere limieten in "Zo werkt het"; VIP gouden fiches', async () => {
  for (const [tier, lid] of [[2, 'hr'], [1, 'vip']]) {
    const { id, staat } = await H.speler(browser);
    await H.dbNu().q('UPDATE accounts SET tier = ?, tier_tot = ? WHERE id = ?', [tier, new Date(Date.now() + 30 * 864e5), id]);
    const { page, context, fouten } = await H.open(browser, staat, { breed: 1440, pad: '/game/casino/roulette' });
    try {
      await page.waitForSelector(`.cspel[data-lid="${lid}"]`, { timeout: 15000 });
      const kleur = await page.evaluate(() => ({
        vilt: getComputedStyle(document.querySelector('.rl')).getPropertyValue('--rl-vilt').trim(),
        rand: getComputedStyle(document.querySelector('.rl__fiche-keus')).borderTopColor
      }));
      if (lid === 'hr') assert.equal(kleur.vilt, '#3A0F18', 'bordeauxrood laken');
      else { assert.equal(kleur.vilt, '#0E3B2A', 'gewoon laken'); assert.equal(kleur.rand, 'rgb(242, 193, 78)', 'gouden rand'); }
      await page.click('[data-cs="meer"]');
      await page.click('[data-cs="uitleg"]');
      const uitleg = await page.locator('.uitleg').innerText();
      assert.match(uitleg, lid === 'hr' ? /Als High roller rekent het casino met 1,4 keer de limieten van je rang/ : /Als VIP rekent het casino met 1,2 keer de limieten van je rang/);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('het gratis rad telt niet mee in "Netto deze sessie"', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/rad' });
  try {
    await page.waitForFunction(() => OW.casino.schil.huidig() && OW.casino.schil.huidig().spel, null, { timeout: 15000 });
    await page.evaluate(() => sessionStorage.removeItem('ow_casino_sessie'));
    const r = await E.speelEen(page, 'rad');
    assert.ok(r.uit > 0 || r.inzet === 0, 'rad gedraaid');
    assert.equal(await page.locator('[data-netto]').textContent(), '', 'geen netto voor een gratis draai');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('eigen grens per ronde: de inzet gaat niet hoger dan je grens', async () => {
  const { staat } = await H.speler(browser);
  const ctx = await browser.newContext({ storageState: staat });
  const r = await ctx.request.post(URL + '/api/casino/grenzen', { headers: { Origin: URL, 'X-OW': '1' }, data: { inzet: 1000 } });
  assert.equal(r.status(), 200);
  await ctx.close();
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440, pad: '/game/casino/blackjack' });
  try {
    await page.waitForFunction(() => OW.casino.speler && OW.casino.speler.grenzen && OW.casino.schil.huidig() && OW.casino.schil.huidig().spel, null, { timeout: 15000 });
    await page.waitForTimeout(500);
    await page.mouse.click(5, 300);
    for (let i = 0; i < 12; i++) await page.keyboard.press('Equal');
    assert.equal(await page.evaluate(() => OW.casino.schil.huidig().spel._.inzet()), 1000, 'blackjack stopt op € 10');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
