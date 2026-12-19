'use strict';
// M1-01 en M1-02 in de browser: de kale /game met de schil-kern (ontwerp 02 §2.4 en §3, advies 02-techniek/04 en 09).
//  1. /game doet tot speelbaar hooguit 6 verzoeken, niets van /js/ of /css/, geen consolefout en geen CSP-melding;
//  2. een tik van de klok vervangt geen knoop buiten de afteller en tekent geen vak opnieuw (kloktik ≤ 2 ms bij CPU 4 ×);
//  3. focus op een knop blijft staan als het vak eromheen opnieuw getekend wordt;
//  4. een klik op de proefknop reageert binnen 100 ms zichtbaar, met de processor 4 × vertraagd (het getal staat in de uitvoer);
//  5. de stand wordt alleen opgeslagen na een wijziging (niet bij stilstand, niet na een klik zonder wijziging, niet als
//     de wijziging weer teruggedraaid is).
//  6. twee keer snel herladen na een wijziging verliest niets; een tweede tabblad geeft het eerste de balk, ook na een storing.
// Eén Chromium, één account met personage (via de API registreren en POST /api/persoon); de proefpagina staat op /game/proef.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { URL } = require('../hulp/omgeving');
const persoonHulp = require('../hulp/persoon');

let browser;
let staat;                       // cookies van het testaccount

test.before(async () => {
  browser = await chromium.launch();
  const ctx = await browser.newContext();
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam: `Schil_${crypto.randomBytes(4).toString('hex')}`, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  // een nieuw account gaat eerst naar "Wie ben jij?" (M1-24); dit account krijgt meteen een personage
  await persoonHulp.geefPersoon(ctx.request, URL);
  // één keer de proefpagina openen en bewaren: de stand onthoudt de laatste pagina (S.ui.laatste), daarna is er bij het
  // openen niets meer op te slaan
  const p0 = await ctx.newPage();
  await p0.goto(URL + '/game/proef', { waitUntil: 'networkidle' });
  await p0.waitForFunction(() => window.OW && OW.gestart === true);
  await p0.evaluate(() => OW.bewaar.nu());
  staat = await ctx.storageState();
  await ctx.close();
});
test.after(async () => { if (browser) await browser.close(); });

async function open({ cpu = 1 } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const fouten = [];
  const verzoeken = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  page.on('request', r => { if (!r.url().startsWith('data:')) verzoeken.push({ methode: r.method(), url: r.url().replace(URL, '') }); });
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
  });
  if (cpu > 1) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  }
  await page.goto(URL + '/game/proef', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true);
  // wat na het eerste beeld in rust laadt (tekenaar, bundels van de plekken) is klaar: meet de stilstand daarna
  await page.waitForFunction(() => !OW.laad || OW.laad.stats.rustKlaar, null, { timeout: 60000 });
  await page.waitForLoadState('networkidle');
  return { context, page, fouten, verzoeken };
}

const bewaarVerzoeken = v => v.filter(x => x.methode === 'POST' && x.url === '/api/spel/bewaar').length;

test('/game/proef: hooguit 6 verzoeken tot speelbaar, niets van /js/ of /css/, geen fout en geen CSP-melding', async () => {
  const { context, page, fouten, verzoeken } = await open();
  try {
    const lijst = verzoeken.map(v => v.url);
    // FEITEN §11.1: tot speelbaar hooguit 6 (HTML, 3 fonts, klik.css, kern.js); wat daarna komt (gegevens, de tekenaar en de
    // bundels van de plekken in rust) telt niet mee
    const voor = await page.evaluate(() => performance.getEntriesByType('resource').filter(e => e.startTime <= OW.gestartMs).map(e => new URL(e.name).pathname));
    console.log(`# tot speelbaar ${voor.length + 1} verzoeken: /game/proef, ${voor.join(', ')}; daarna ${lijst.length - voor.length - 1}: ${lijst.slice(voor.length + 1).join(', ')}`);
    assert.ok(voor.length + 1 <= 6, `te veel verzoeken tot speelbaar: ${voor.join(', ')}`);
    assert.ok(!lijst.some(u => /^\/(js|css)\//.test(u)), 'iets van het bevroren verhaal geladen');
    assert.equal(lijst[0], '/game/proef');
    assert.equal(lijst.filter(u => /^\/b\/kern\.[0-9a-f]{10}\.js$/.test(u)).length, 1);
    assert.equal(lijst.filter(u => /^\/b\/klik\.[0-9a-f]{10}\.(js|css)$/.test(u)).length, 1, 'klik is alleen nog stijl');
    assert.equal(new Set(lijst).size, lijst.length, 'geen bundel twee keer');
    // het proefvak toont de opstartgegevens
    const tekst = await page.locator('[data-vak="proef"]').innerText();
    assert.match(tekst, /Straatnaam\s+Schil /);
    assert.match(tekst, /Zwart geld\s+€ \d/);
    assert.match(tekst, /nieuwe dag over \d/);
    assert.equal(await page.title(), 'Start · Onderwereld');
    assert.deepEqual(await page.evaluate(() => window.__csp), []);
    assert.deepEqual(fouten, []);
    assert.deepEqual(await page.evaluate(() => OW.fouten), []);
  } finally { await context.close(); }
});

test('een tik van de klok vervangt geen knoop buiten de afteller en tekent geen vak opnieuw (CPU 4 ×)', async () => {
  const { context, page, fouten, verzoeken } = await open({ cpu: 4 });
  try {
    const voor = verzoeken.length;
    const uit = await page.evaluate(() => new Promise(klaar => {
      const buiten = [], binnen = [];
      const tijden = [];
      const getekend = OW.vak.stats.getekend, geparst = OW.morph.tel.html, tik0 = OW.klok.tikken;
      const af = OW.klok.op(() => setTimeout(() => tijden.push(OW.klok.laatsteTikMs), 0));
      const mo = new MutationObserver(lijst => {
        for (const m of lijst) {
          const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
          const plek = el && el.closest('[data-tot]');
          (plek ? binnen : buiten).push(`${m.type} ${el ? el.tagName + (el.id ? '#' + el.id : '') : '?'}`);
          for (const n of m.removedNodes) if (!plek) buiten.push('weg ' + n.nodeName);
        }
      });
      mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
      setTimeout(() => {
        mo.disconnect(); af();
        klaar({ buiten, binnen: binnen.length, tikken: OW.klok.tikken - tik0, getekend: OW.vak.stats.getekend - getekend,
          geparst: OW.morph.tel.html - geparst, tijden, aftellers: OW.klok.aftellers.size });
      }, 5300);
    }));
    const tijden = uit.tijden.slice().sort((a, b) => a - b);
    const mediaan = tijden[Math.floor(tijden.length / 2)];
    console.log(`# kloktik bij CPU 4×: ${uit.tikken} tikken, ${uit.binnen} wijzigingen in ${uit.aftellers} aftellers, ` +
      `mediaan ${mediaan.toFixed(2)} ms, langste ${tijden[tijden.length - 1].toFixed(2)} ms`);
    assert.ok(uit.tikken >= 5, 'de klok tikt');
    // een tik die een fractie te vroeg valt, toont dezelfde seconde nog een keer: één tik zonder wijziging mag
    assert.ok(uit.binnen >= uit.tikken - 1, 'de afteller "Op deze pagina" telt per seconde');
    assert.deepEqual(uit.buiten, [], 'geen wijziging buiten een afteller');
    assert.equal(uit.getekend, 0, 'geen vak opnieuw getekend');
    assert.equal(uit.geparst, 0, 'geen HTML geparst');
    // budget FEITEN §11.1: kloktik ≤ 2 ms; de mediaan, want één tik kan een vuilnisronde van de browser treffen
    assert.ok(mediaan <= 2, `kloktik ≤ 2 ms (mediaan ${mediaan})`);
    assert.equal(verzoeken.length, voor, 'geen verzoek tijdens stilstand');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('focus op een knop blijft staan als het vak eromheen opnieuw getekend wordt', async () => {
  const { context, page, fouten } = await open();
  try {
    const knop = page.getByRole('button', { name: 'Gegevens ophalen' });
    await knop.focus();
    await page.evaluate(() => { document.activeElement.__merk = 'zelfde knop'; window.__getekend = OW.vak.stats.getekend; });
    // 1. met het toetsenbord: Enter op de knop, het antwoord van de server tekent het vak opnieuw
    await page.keyboard.press('Enter');
    await page.getByText(/1 keer, het laatst om/).waitFor();
    let st = await page.evaluate(() => ({ merk: document.activeElement.__merk, tekst: document.activeElement.textContent,
      getekend: OW.vak.stats.getekend - window.__getekend, busy: document.activeElement.getAttribute('aria-busy') }));
    assert.ok(st.getekend >= 1, 'het vak is opnieuw getekend');
    assert.equal(st.merk, 'zelfde knop', 'dezelfde knoop heeft nog focus');
    assert.equal(st.busy, null, 'aria-busy is weer weg');
    // 2. een wijziging van buiten (nieuw tegoed van de server) terwijl de knop focus heeft
    await page.evaluate(() => { window.__getekend = OW.vak.stats.getekend; OW.tegoed.neem({ tegoed: Object.assign({}, T.tegoed, { zwart: T.tegoed.zwart + 4200 }) }); });
    await page.waitForFunction(() => OW.vak.stats.getekend > window.__getekend);
    st = await page.evaluate(() => ({ merk: document.activeElement.__merk, focusZichtbaar: document.activeElement.matches(':focus') }));
    assert.equal(st.merk, 'zelfde knop');
    assert.equal(st.focusZichtbaar, true);
    // 3. nog een keer met Enter: de knop werkt nog
    await page.keyboard.press('Enter');
    await page.getByText(/2 keer, het laatst om/).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.__merk), 'zelfde knop');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// speeltest eenvoud 7 en 8: een knop die in de html bezig was en daarna iets anders werd, hield aria-busy (morph liet het
// staan) en kern/actie.js negeert een tik op een knop met aria-busy: Speel deed niets meer tot je herlaadde
test('aria-busy uit de html volgt de html; alleen de actielaag houdt hem vast', async () => {
  const { context, page, fouten } = await open();
  try {
    const st = await page.evaluate(async () => {
      const doos = document.createElement('div');
      document.body.append(doos);
      OW.morph(doos, '<button type="button" class="knop" aria-busy="true">Speel</button>');
      const knop = doos.querySelector('button');
      OW.morph(doos, '<button type="button" class="knop">Weer over 0:10</button>');
      const naWacht = { zelfde: doos.querySelector('button') === knop, busy: knop.getAttribute('aria-busy') };
      OW.morph(doos, '<button type="button" class="knop" aria-busy="true">Speel</button>');
      const weerBezig = knop.getAttribute('aria-busy');
      // de actielaag: aria-busy blijft staan zolang de handler loopt, ook als de html hem niet noemt
      let klaar;
      OW.actie('i3-proef', () => new Promise(r => { klaar = r; }));
      OW.morph(doos, '<button type="button" class="knop" data-actie="i3-proef">Speel</button>');
      knop.click();
      OW.morph(doos, '<button type="button" class="knop" data-actie="i3-proef">Speel</button>');
      const tijdens = knop.getAttribute('aria-busy');
      klaar();
      await new Promise(r => setTimeout(r, 0));
      const na = knop.getAttribute('aria-busy');
      doos.remove();
      return { naWacht, weerBezig, tijdens, na };
    });
    assert.deepEqual(st.naWacht, { zelfde: true, busy: null }, 'de knop is niet meer bezig als de html dat niet meer zegt');
    assert.equal(st.weerBezig, 'true');
    assert.equal(st.tijdens, 'true', 'de actielaag houdt aria-busy vast tijdens de handler');
    assert.equal(st.na, null);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('een klik op de proefknop reageert binnen 100 ms zichtbaar, met de processor 4 × vertraagd', async () => {
  const { context, page, fouten } = await open({ cpu: 4 });
  try {
    await page.evaluate(() => {
      window.__metingen = [];
      let begin = 0;
      window.addEventListener('pointerdown', e => { begin = e.timeStamp; }, true);
      const mo = new MutationObserver(lijst => {
        for (const m of lijst) {
          if (m.attributeName === 'aria-busy' && m.target.getAttribute('aria-busy') === 'true' && begin) {
            const b = begin; begin = 0;
            const gezet = performance.now();
            // het frame waarin de wijziging getekend wordt: rAF loopt vlak voor het tekenen, de timeout erna
            requestAnimationFrame(() => setTimeout(() => window.__metingen.push({ gezet: gezet - b, getekend: performance.now() - b }), 0));
          }
        }
      });
      mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['aria-busy'] });
    });
    const knop = page.getByRole('button', { name: 'Gegevens ophalen' });
    for (let i = 1; i <= 5; i++) {
      await knop.click();
      await page.getByText(new RegExp(`^${i} keer, het laatst om`)).waitFor();
      await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'));
    }
    const m = await page.evaluate(() => window.__metingen);
    assert.equal(m.length, 5, 'elke klik gemeten');
    const getekend = m.map(x => x.getekend).sort((a, b) => a - b);
    const gezet = m.map(x => x.gezet).sort((a, b) => a - b);
    console.log(`# tik tot beeld bij CPU 4×: mediaan ${getekend[2].toFixed(1)} ms, hoogste ${getekend[4].toFixed(1)} ms ` +
      `(reactie in de handler na ${gezet[2].toFixed(1)} ms)`);
    assert.ok(getekend[4] <= 100, `hoogste tik tot beeld ${getekend[4].toFixed(1)} ms`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('de stand wordt alleen opgeslagen na een wijziging', async () => {
  const { context, page, fouten, verzoeken } = await open();
  try {
    // stilstand: niets
    await page.waitForTimeout(3000);
    assert.equal(bewaarVerzoeken(verzoeken), 0, 'niet opslaan zonder wijziging');
    // een klik die S niet verandert (wel een verzoek, wel OW.na): niets opslaan
    await page.getByRole('button', { name: 'Gegevens ophalen' }).click();
    await page.getByText(/1 keer, het laatst om/).waitFor();
    await page.waitForTimeout(2600);
    assert.equal(bewaarVerzoeken(verzoeken), 0, 'een actie zonder wijziging in S slaat niet op');
    // tabblad verborgen zonder wijziging: niets, ook geen klad in localStorage
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(300);
    assert.equal(bewaarVerzoeken(verzoeken), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('ow_klad')), null);

    // een echte wijziging: één keer opslaan, ongeveer 2 s later (niet meteen)
    const rev0 = await page.evaluate(() => OW.bewaar.rev);
    const t0 = Date.now();
    await page.getByLabel('Lichtere weergave').click();
    await page.waitForTimeout(1200);
    assert.equal(bewaarVerzoeken(verzoeken), 0, 'niet meteen: 2 s na de laatste wijziging');
    await page.waitForFunction(r => OW.bewaar.rev === r + 1, rev0);
    const na = Date.now() - t0;
    assert.ok(na >= 1800, `opgeslagen na ${na} ms`);
    assert.equal(bewaarVerzoeken(verzoeken), 1);
    assert.equal(await page.evaluate(() => S.inst.zuinig), true);
    await page.waitForFunction(r => /Opgeslagen versie\s+(\d+)/.exec(document.querySelector('[data-vak="proef"]').innerText)[1] === String(r + 1), rev0);

    // twee keer wisselen (terug naar wat de server al heeft): niets opslaan
    await page.getByLabel('Lichtere weergave').click();
    await page.getByLabel('Lichtere weergave').click();
    await page.waitForTimeout(3000);
    assert.equal(bewaarVerzoeken(verzoeken), 1, 'zelfde stand als op de server: geen verzoek');
    const st = await page.evaluate(() => OW.bewaar.stats);
    assert.equal(st.verstuurd, 1);
    assert.ok(st.overgeslagen >= 1);
    assert.equal(st.klad, 0, 'geen localStorage tijdens gewoon spelen');

    // herladen: de keuze is bewaard, en opstarten slaat niets op
    const voor = bewaarVerzoeken(verzoeken);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true);
    assert.equal(await page.getByLabel('Lichtere weergave').isChecked(), true);
    await page.waitForTimeout(2500);
    assert.equal(bewaarVerzoeken(verzoeken), voor, 'opstarten slaat niet op');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// afwerkronde 2: twee keer snel herladen na een wijziging. Het keepalive-verzoek van de oude pagina kan na de HTML van de
// nieuwe aankomen; de nieuwe pagina bouwt dan voort op een rev die net achterloopt. De wijziging mag niet verloren gaan.
test('herladen vlak na een wijziging, twee keer achter elkaar: de wijziging blijft', async () => {
  const ctx = await browser.newContext();
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam: `Herlaad_${crypto.randomBytes(4).toString('hex')}`, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201);
  await persoonHulp.geefPersoon(ctx.request, URL);
  const page = await ctx.newPage();
  const fouten = [];
  page.on('pageerror', e => fouten.push(e.message));
  try {
    await page.goto(URL + '/game/proef', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true);
    // de eerste keer herladen bewaart S.ui.laatste (keepalive)
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true);
    await page.getByLabel('Lichtere weergave').click();
    await page.waitForTimeout(300);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true);
    await page.waitForTimeout(2500);
    assert.equal(await page.evaluate(() => S.inst.zuinig), true, 'de wijziging is er na herladen');
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true);
    assert.equal(await page.evaluate(() => S.inst.zuinig), true, 'en staat op de server');
    assert.deepEqual(fouten, []);
  } finally { await ctx.close(); }
});

test('een tweede tabblad: het eerste krijgt de balk, en een korte storing in de verbinding haalt hem niet weg', async () => {
  const context = await browser.newContext({ storageState: staat, viewport: { width: 390, height: 844 } });
  try {
    const balk = p => p.evaluate(() => { const e = document.getElementById('balk'); return e && !e.hidden ? e.textContent.trim() : null; });
    const a = await context.newPage();
    await a.goto(URL + '/game/proef', { waitUntil: 'networkidle' });
    await a.waitForFunction(() => window.OW && OW.gestart === true);
    const b = await context.newPage();
    await b.goto(URL + '/game/proef', { waitUntil: 'networkidle' });
    await b.waitForFunction(() => window.OW && OW.gestart === true);
    await a.waitForFunction(() => !document.getElementById('balk').hidden);
    assert.match(await balk(a), /^Je speelt op een ander apparaat verder\.Hier verder spelen$/);
    assert.equal(await balk(b), null);
    await a.evaluate(() => window.dispatchEvent(new Event('offline')));
    assert.match(await balk(a), /^Geen verbinding/);
    await a.evaluate(() => window.dispatchEvent(new Event('online')));
    assert.match(await balk(a), /^Je speelt op een ander apparaat verder/, 'de balk komt terug na de storing');
  } finally { await context.close(); }
});

// speeltest desktop: een bundel die na een uitrol (of opnieuw bundelen) niet meer bestaat, laat de pagina niet hangen
test('een bundel die niet meer bestaat: de balk biedt herladen aan', async () => {
  const { context, page } = await open();
  try {
    await page.evaluate(() => { const s = document.createElement('script'); s.src = '/b/mg.0000000000.js'; document.head.append(s); });
    await page.waitForFunction(() => !document.getElementById('balk').hidden);
    const uit = await page.evaluate(() => ({ tekst: document.getElementById('balk').textContent.trim(), knop: document.querySelector('#balk button').getAttribute('data-actie') }));
    assert.match(uit.tekst, /^Er is een nieuwe versie van het spel\./);
    assert.equal(uit.knop, 'herlaad');
  } finally { await context.close(); }
});

// speeltest desktop: na "Kopen" verdween de knop en viel de focus op body; de volgende Tab begon dan bovenaan
test('verdwijnt de knop met focus bij een hertekening, dan blijft de focus in hetzelfde stuk scherm', async () => {
  const { context, page, fouten } = await open();
  try {
    await page.evaluate(() => {
      const kaart = document.createElement('section');
      kaart.className = 'kaart';
      kaart.innerHTML = '<h2>Proefzaak</h2><div data-vak="koop-proef"></div><a href="/game" data-nav>Verder</a>';
      document.getElementById('pagina').append(kaart);
      window.__gekocht = false;
      OW.vak('koop-proef', () => window.__gekocht, () => (window.__gekocht
        ? OW.h`<p>Gekocht.</p><button type="button" data-actie="proef-verkoop" data-arg="z1">Verkopen</button>`
        : OW.h`<button type="button" data-actie="proef-koop" data-arg="z1">Kopen</button>`));
    });
    await page.waitForSelector('[data-actie="proef-koop"]');
    await page.focus('[data-actie="proef-koop"]');
    await page.evaluate(() => { window.__gekocht = true; OW.na(false); });
    await page.waitForSelector('[data-actie="proef-verkoop"]');
    const f = await page.evaluate(() => ({ tag: document.activeElement.tagName, tekst: document.activeElement.textContent }));
    assert.notEqual(f.tag, 'BODY', 'de focus valt niet op body');
    assert.equal(f.tekst, 'Verkopen', 'de focus staat op de knop die nu in hetzelfde vak staat');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
