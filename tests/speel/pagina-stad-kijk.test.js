'use strict';
// /game/stad in de browser: de Pixelstad in aanbouw (besluit eigenaar 12 dec, docs/revamp/bouw/STIJL.md).
//  1. de pagina toont het getekende beeld, de kop, de datum uit LID.STAD_OPENT voluit en een afteller in dagen en uren, wat
//     er komt en voor wie, één hoofdknop terug naar de klussen; geen link naar /stad2, geen koopknop, geen consolefout, geen
//     zijwaarts scrollen op 390 en 1440 in Nacht en Dag;
//  2. "Laat het me weten" met het toetsenbord: alleen S.inst.meldingen.stad verandert, er gaat geen verzoek weg behalve het
//     gewone bewaren van de stand; na herladen staat hij nog aan; weer uit met Enter;
//  3. met het toetsenbord naar de hoofdknop: Enter opent Klussen;
//  4. na de datum: de stad komt eraan, zonder datum en zonder afteller;
//  5. /stad2 voor spelers gaat naar deze pagina (server/routes/stad-dicht.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const persoonHulp = require('../hulp/persoon');
const { URL } = require('../hulp/omgeving');
const LID = require('../../gedeeld/regels/lid');

let browser, staat;
const OPENT = Number.isFinite(+LID.STAD_OPENT) ? +LID.STAD_OPENT : Date.UTC(2026, 11, 25, 11, 0, 0);

test.before(async () => {
  browser = await chromium.launch();
  const ctx = await browser.newContext();
  const naam = `Stad_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  await persoonHulp.geefPersoon(ctx.request, URL);
  staat = await ctx.storageState();
  await ctx.close();
});
test.after(async () => { if (browser) await browser.close(); });

async function open({ breed = 390, thema = 'nacht', pad = '/game/stad', verzoeken } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  if (verzoeken) page.on('request', q => { if (q.url().startsWith(URL + '/api/')) verzoeken.push(q.method() + ' ' + q.url().slice(URL.length)); });
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.router.huidig && OW.router.huidig.id === 'stad-kijk' && OW.teksten.stadKijk);
  await page.waitForSelector('.stadkijk-weten__knop');
  return { context, page, fouten };
}

// wat de pagina hoort te tonen, uitgerekend met de klok van de browser
async function verwacht(page) {
  return page.evaluate(opent => {
    const uren = Math.ceil(Math.max(0, opent - OW.nu()) / 3600000);
    const f = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Amsterdam' });
    return { dagen: Math.floor(uren / 24), uur: uren % 24, datum: f.format(new Date(opent)) };
  }, OPENT);
}

test('de stad in aanbouw: beeld, datum, afteller, wat er komt; 390 en 1440 in Nacht en Dag', async () => {
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open({ breed, thema });
    try {
      await page.waitForFunction(() => { const c = document.querySelector('.stadkijk-beeld__doek'); return c && c.__bouw; });
      const v = await verwacht(page);
      const uit = await page.evaluate(() => {
        const p = document.getElementById('pagina');
        const hoofd = [...p.querySelectorAll('.knop--hoofd')].filter(k => k.getClientRects().length);
        // een paar pixels in het beeld: er is echt getekend (geen leeg of effen vlak)
        const c = p.querySelector('.stadkijk-beeld__doek'), g = c.getContext('2d');
        const px = [[100, 50], [720, 470], [930, 200], [725, 500], [1250, 92]].map(([x, y]) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3).join(','));
        const r = c.getBoundingClientRect();
        return {
          titel: document.title, h1: [...p.querySelectorAll('h1')].map(x => x.textContent),
          datum: p.querySelector('.stadkijk-open__datum').textContent.replace(/\s+/g, ' ').trim(),
          teller: [...p.querySelectorAll('.stadkijk-teller__vak b')].map(x => +x.textContent),
          tellerZin: p.querySelector('.stadkijk-open .vh').textContent,
          wat: [...p.querySelectorAll('.stadkijk-wat h3')].map(x => x.textContent),
          hoofd: hoofd.map(k => [k.textContent.trim(), k.getAttribute('href')]),
          links: [...p.querySelectorAll('a')].map(a => a.getAttribute('href')),
          knoppen: [...p.querySelectorAll('button, a')].map(x => x.textContent.trim()),
          weten: p.querySelector('.stadkijk-weten__knop').getAttribute('aria-pressed'),
          beeld: [c.width, c.height, Math.round(r.width), Math.round(r.height)], px: new Set(px).size,
          tekst: p.textContent,
          scroll: [document.documentElement.scrollWidth, innerWidth],
          fouten: OW.fouten.length
        };
      });
      assert.equal(uit.titel, 'De Pixelstad · Onderwereld');
      assert.deepEqual(uit.h1, ['De Pixelstad is in aanbouw']);
      assert.ok(uit.datum.toLowerCase().startsWith(v.datum.toLowerCase()), `datum voluit: ${uit.datum} / ${v.datum}`);
      assert.match(uit.datum, /om \d\d:\d\d$/);
      assert.deepEqual(uit.teller, [v.dagen, v.uur], 'afteller in dagen en uren');
      assert.match(uit.tellerZin, /^Nog \d+ dag(en)? en \d+ uur\.$/);
      assert.deepEqual(uit.wat, ['Lopen en rijden', 'Klussen op locatie', 'Voor VIP en High roller']);
      assert.deepEqual(uit.hoofd, [['Terug naar de klussen', '/game/straat/klussen']], 'één hoofdknop');
      assert.ok(!uit.links.some(h => /stad2|^\/stad/.test(h || '')), 'geen link naar de stad zelf: ' + uit.links.join('|'));
      assert.ok(!uit.knoppen.some(k => /Betalen|Word VIP|Word High roller|Koop|Lid worden/i.test(k)), 'geen koopknop');
      assert.ok(!/[–—]/.test(uit.tekst), 'geen gedachtestreepjes');
      assert.ok(!/\b(beta|development|binnenkort beschikbaar)\b/i.test(uit.tekst));
      assert.equal(uit.weten, 'false');
      assert.deepEqual(uit.beeld.slice(0, 2), [1440, 600]);
      assert.ok(uit.beeld[2] > 300 && uit.beeld[3] >= 200, 'het beeld staat groot in beeld: ' + uit.beeld);
      assert.ok(uit.px >= 4, 'het beeld is getekend');
      assert.equal(uit.scroll[0], uit.scroll[1], `geen zijwaarts scrollen op ${breed} ${thema}`);
      assert.equal(uit.fouten, 0);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('Laat het me weten: met het toetsenbord aan en uit, alleen een vlag in S.inst, niets verstuurd', async () => {
  const verzoeken = [];
  {
    const { context, page, fouten } = await open({ verzoeken });
    try {
      verzoeken.length = 0;
      await page.focus('.stadkijk-weten__knop');
      await page.keyboard.press('Space');
      assert.equal(await page.getAttribute('.stadkijk-weten__knop', 'aria-pressed'), 'true');
      assert.equal(await page.evaluate(() => S.inst.meldingen.stad), true);
      assert.match(await page.textContent('#sk-weten-uitleg'), /Staat aan/);
      await page.evaluate(() => OW.bewaar.nu());
      assert.ok(verzoeken.every(v => /^POST \/api\/spel\/bewaar/.test(v)), 'alleen de stand bewaren: ' + verzoeken.join('|'));
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
  const { context, page, fouten } = await open();
  try {
    assert.equal(await page.getAttribute('.stadkijk-weten__knop', 'aria-pressed'), 'true', 'na herladen nog aan');
    await page.focus('.stadkijk-weten__knop');
    await page.keyboard.press('Enter');
    assert.equal(await page.getAttribute('.stadkijk-weten__knop', 'aria-pressed'), 'false');
    assert.equal(await page.evaluate(() => !!S.inst.meldingen.stad), false);
    assert.match(await page.textContent('#sk-weten-uitleg'), /sturen je geen mail/);
    await page.evaluate(() => OW.bewaar.nu());
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('met het toetsenbord naar de hoofdknop: Enter opent Klussen', async () => {
  const { context, page, fouten } = await open({ breed: 1440 });
  try {
    let gevonden = false;
    for (let i = 0; i < 60 && !gevonden; i++) {
      await page.keyboard.press('Tab');
      gevonden = await page.evaluate(() => document.activeElement && document.activeElement.matches('.stadkijk-knoppen .knop--hoofd'));
    }
    assert.ok(gevonden, 'de hoofdknop is met Tab te bereiken');
    const zichtbaar = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none' || getComputedStyle(document.activeElement).boxShadow !== 'none');
    assert.ok(zichtbaar, 'focus is zichtbaar');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.pathname === '/game/straat/klussen');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('na de datum: de stad komt eraan, zonder datum en zonder afteller', async () => {
  const { context, page, fouten } = await open({ breed: 390 });
  try {
    await page.evaluate(t => { for (let i = 0; i < 6; i++) OW.klok.zet(t, 0); OW.router.open('/game/stad'); }, OPENT + 2 * 3600000);
    await page.waitForFunction(() => /komt eraan/.test(document.querySelector('#pagina h1').textContent));
    const uit = await page.evaluate(() => ({
      h1: document.querySelector('#pagina h1').textContent,
      tekst: document.getElementById('pagina').textContent,
      teller: document.querySelectorAll('.stadkijk-teller').length,
      weten: !!document.querySelector('.stadkijk-weten__knop')
    }));
    assert.equal(uit.h1, 'De Pixelstad komt eraan');
    assert.equal(uit.teller, 0);
    assert.ok(!/december|2026|\d\d:\d\d/.test(uit.tekst), 'geen verlopen datum');
    assert.ok(uit.weten);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('/stad2 en /stad gaan voor spelers naar deze pagina', async () => {
  const ctx = await browser.newContext({ storageState: staat });
  try {
    for (const pad of ['/stad2/', '/stad']) {
      const r = await ctx.request.get(URL + pad, { maxRedirects: 0 });
      if (Date.now() < OPENT) {
        assert.equal(r.status(), 302, pad);
        assert.equal(r.headers().location, '/game/stad');
      }
    }
  } finally { await ctx.close(); }
});
