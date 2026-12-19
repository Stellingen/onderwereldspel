'use strict';
// M1-20 in de browser: de schil-UI (ontwerp 03 §3 en §5, adviezen 03-ui/01, 06, 07 en 09).
//  1. de schil staat er: vijf plekken in tabbalk en zijbalk, HUD, doelstrook, precies één role=status en één role=alert,
//     de iconen één keer in de pagina en gelijk aan ui/iconen.svg, geen consolefout of CSP-melding, geen zijwaarts scrollen
//     op 390 en 1440 px in Nacht en Dag, raakdoelen ≥ 44 px, geen icoon kleiner dan 20 px in de schil;
//  2. tabbalk (390) en zijbalk (1440) met het toetsenbord: Tab tot de plek, Enter gaat erheen, focus zichtbaar in beide thema's;
//  3. een venster (postvak achter de bel) houdt de focus vast, Escape sluit, de focus gaat terug naar de bel;
//  4. een wijziging van het geld laat de teller lopen en verandert niets anders in de schil;
//  5. melding: onderin, voorgelezen via #sr-status, in het postvak met een badge; bajes: de tab Straat heet Bajes en terug.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { URL } = require('../hulp/omgeving');
const persoonHulp = require('../hulp/persoon');

const SPRITE = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'klik', 'src', 'ui', 'iconen.svg'), 'utf8');
let browser;
let staat;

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
  staat = await ctx.storageState();
  await ctx.close();
});
test.after(async () => { if (browser) await browser.close(); });

async function open({ breed = 390, thema = 'nacht', pad = '/game' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
  });
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.schil && OW.schil.stats.rondes > 0);
  return { context, page, fouten };
}

// het element met focus: zichtbaar omringd (box-shadow of outline) en niet onder een vaste balk
const focusInfo = page => page.evaluate(() => {
  const el = document.activeElement;
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  const boven = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { tag: el.tagName, tekst: (el.textContent || '').trim().slice(0, 40), href: el.getAttribute('href'), cls: el.className && String(el.className),
    zichtbaar: cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && cs.outlineColor !== 'rgba(0, 0, 0, 0)'), boven: !!boven && (boven === el || el.contains(boven)) };
});

test('de schil staat er, één keer, zonder fouten; geen zijwaarts scrollen op 390 en 1440 in Nacht en Dag', async () => {
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open({ breed, thema });
    try {
      const uit = await page.evaluate(() => ({
        status: document.querySelectorAll('[role="status"]').length, alarm: document.querySelectorAll('[role="alert"]').length,
        live: document.querySelectorAll('[aria-live]').length,
        sprites: document.querySelectorAll('svg symbol#i-bel').length,
        tabs: [...document.querySelectorAll('.tabbalk__knop')].map(a => a.textContent.trim()),
        zij: [...document.querySelectorAll('.zijbalk__hoofd[data-plek]')].map(a => a.textContent.trim()),
        thema: document.documentElement.getAttribute('data-thema'),
        scroll: [document.documentElement.scrollWidth, innerWidth],
        zwart: document.querySelector('[data-s="zwart"]').textContent,
        doel: document.querySelector(innerWidth < 1024 ? '.doelstrook' : '.hud__doel').textContent.trim().replace(/\s+/g, ' '),
        hudNaam: document.querySelector('.hud__geld').textContent.trim().replace(/[ \n\t]+/g, ' ')
      }));
      assert.equal(uit.status, 1, 'precies één role=status');
      assert.equal(uit.alarm, 1, 'precies één role=alert');
      assert.equal(uit.live, 0, 'de zichtbare meldingen zijn zelf geen live-regio');
      assert.equal(uit.sprites, 1, 'de iconen staan één keer in de pagina');
      assert.deepEqual(uit.tabs, ['Start', 'Straat', 'Geld', 'Casino', 'Jij']);
      assert.deepEqual(uit.zij, ['Start', 'Straat', 'Geld', 'Casino', 'Jij']);
      assert.equal(uit.thema, thema === 'dag' ? 'dag' : null, 'thema volgt het toestel (S.inst.thema = auto)');
      assert.ok(uit.scroll[0] <= uit.scroll[1], `zijwaarts scrollen op ${breed} ${thema}: ${uit.scroll}`);
      assert.match(uit.zwart, /^€ \d/, 'contant geld uit OW.geld');
      // een nieuw account met personage krijgt eerst de opdrachten van Mo (M1-24, prioriteit mo); daarna het volgende doel
      assert.match(uit.doel, /^(Word Straatschoffie nog \d+ XP|.+ Opdracht van Mo)$/);
      assert.match(uit.hudNaam, /^Contant, zwart geld: € \d/, 'de naam begint met wat er staat, met de uitleg ervoor in .vh');
      // de zichtbare plek: tabbalk op de telefoon, zijbalk op de computer
      assert.equal(await page.locator(breed < 1024 ? '.tabbalk' : '.zijbalk').isVisible(), true);
      assert.equal(await page.locator(breed < 1024 ? '.zijbalk' : '.tabbalk').isVisible(), false);
      // raakdoelen ≥ 44 px, iconen ≥ 20 px in de schil
      const klein = await page.evaluate(() => {
        const uit = [];
        for (const el of document.querySelectorAll('.hud a, .hud button, .tabbalk a, .zijbalk a, .doelstrook')) {
          const r = el.getBoundingClientRect();
          if (!r.width) continue;
          if (r.height < 44 || r.width < 44) uit.push(`${el.className || el.tagName} ${Math.round(r.width)}×${Math.round(r.height)}`);
        }
        for (const s of document.querySelectorAll('.hud svg.ico, .tabbalk svg.ico, .zijbalk svg.ico, .doelstrook svg.ico')) {
          const r = s.getBoundingClientRect();
          if (r.width && r.width < 20) uit.push(`icoon ${s.querySelector('use').getAttribute('href')} ${r.width}`);
        }
        return uit;
      });
      assert.deepEqual(klein, []);
      assert.deepEqual(await page.evaluate(() => window.__csp), []);
      assert.deepEqual(fouten, []);
      assert.deepEqual(await page.evaluate(() => OW.fouten), []);
    } finally { await context.close(); }
  }
});

test('HUD op 390 tot 1440 px: niets over elkaar, de opdracht van het doel heel, --hud-h is de echte hoogte', async () => {
  for (const breed of [390, 768, 1024, 1280, 1366, 1440]) {
    const { context, page, fouten } = await open({ breed });
    try {
      await page.waitForFunction(() => document.documentElement.style.getPropertyValue('--hud-h') !== '');
      const uit = await page.evaluate(() => {
        const hud = document.getElementById('hud');
        const zichtbaar = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
        const vakken = [...hud.querySelectorAll('.hud__rij > *')].filter(zichtbaar).map(el => ({ k: el.className.baseVal === undefined ? el.className : el.className.baseVal, r: el.getBoundingClientRect() }));
        const over = [];
        for (let i = 0; i < vakken.length; i++) for (let j = i + 1; j < vakken.length; j++) {
          const a = vakken[i].r, b = vakken[j].r;
          if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) over.push(`${vakken[i].k} / ${vakken[j].k}`);
        }
        const doel = document.querySelector(innerWidth < 1024 ? '.doelstrook' : '.hud__doel');
        const b = doel.querySelector('.doelstrook__regel b');
        const regel = doel.querySelector('.doelstrook__regel');
        const rb = b.getBoundingClientRect(), rr = regel.getBoundingClientRect();
        return { over, hoogte: Math.ceil(hud.getBoundingClientRect().height), hudH: getComputedStyle(document.documentElement).getPropertyValue('--hud-h').trim(),
          opdrachtHeel: rb.right <= rr.right + 0.5, opdracht: b.textContent, rijen: new Set(vakken.map(v => Math.round(v.r.top / 10))).size };
      });
      assert.deepEqual(uit.over, [], `vakken over elkaar op ${breed} px`);
      assert.ok(uit.opdrachtHeel, `"${uit.opdracht}" is afgekapt op ${breed} px`);
      assert.equal(uit.hudH, uit.hoogte + 'px', `--hud-h op ${breed} px`);
      // computer: één regel van 68 px als de vakken en het doel naast elkaar passen, anders het doel op een eigen regel
      if (breed >= 1366) assert.ok(uit.hoogte <= 70, `één regel op ${breed} px (${uit.hoogte})`);
      // een rijke speler (speeltest desktop): bedragen in miljarden laten de HUD niet groeien en niets loopt uit zijn vak
      await page.evaluate(() => OW.tegoed.neem({ tegoed: Object.assign({}, T.tegoed, { zwart: 42000000000, kluis: 5000000000, bank: 536974529900 }) }));
      await page.waitForFunction(() => /mld/.test(document.querySelector('[data-s="bank-klein"]').textContent + document.querySelector('[data-s="bank"]').textContent));
      await page.waitForTimeout(1200);                       // de teller loopt naar het nieuwe bedrag
      const rijk = await page.evaluate(() => {
        const hud = document.getElementById('hud');
        const uit = [...document.querySelectorAll('.hud__waarde b, #pagina .stat__getal')].filter(e => e.getClientRects().length)
          .filter(e => { const p = e.closest('.hud__vak, .kaart'); if (!p) return false; const r = e.getBoundingClientRect(), q = p.getBoundingClientRect(); return r.right > q.right + 1 || r.left < q.left - 1; })
          .map(e => e.textContent.trim());
        return { hoogte: Math.ceil(hud.getBoundingClientRect().height), uit };
      });
      assert.deepEqual(rijk.uit, [], `bedragen buiten hun vak op ${breed} px`);
      assert.ok(rijk.hoogte <= Math.max(uit.hoogte, breed >= 1024 ? 117 : 105), `HUD op ${breed} px met grote bedragen ${rijk.hoogte} px`);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('de iconen in de pagina zijn gelijk aan ui/iconen.svg', async () => {
  const { context, page } = await open();
  try {
    const inPagina = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('svg symbol')].map(s => [s.id, s.innerHTML.replace(/\s+/g, ' ').trim()])));
    // geen DOM in node: vergelijk de ids en het aantal vormen per symbool
    const bron = {};
    for (const m of SPRITE.matchAll(/<symbol id="([^"]+)"[^>]*>([\s\S]*?)<\/symbol>/g)) bron[m[1]] = (m[2].match(/<(path|circle|rect|ellipse|line|polyline|polygon|use)\b/g) || []).length;
    assert.deepEqual(Object.keys(inPagina).sort(), Object.keys(bron).sort(), 'dezelfde symbolen');
    for (const [id, n] of Object.entries(bron)) assert.equal((inPagina[id].match(/<(path|circle|rect|ellipse|line|polyline|polygon|use)\b/g) || []).length, n, id);
  } finally { await context.close(); }
});

test('tabbalk op 390 px met het toetsenbord, focus zichtbaar in Nacht en Dag', async () => {
  for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open({ thema });
    try {
      let f = null;
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press('Tab');
        f = await focusInfo(page);
        assert.ok(f.zichtbaar, `focus zichtbaar op ${f.tag} ${f.cls} ${f.tekst} (${thema})`);
        if (f.cls === 'tabbalk__knop' && f.tekst === 'Geld') break;
      }
      assert.equal(f.tekst, 'Geld', 'de tab Geld is met Tab te bereiken');
      assert.ok(f.boven, 'de tab met focus ligt bovenop');
      await page.keyboard.press('Enter');
      await page.waitForURL(URL + '/game/geld/bank');
      assert.equal(await page.title(), 'Bank · Onderwereld');
      assert.equal(await page.locator('.tabbalk__knop[aria-current="page"]').textContent(), 'Geld');
      assert.equal(await page.locator('body').getAttribute('data-deel'), 'geld');
      assert.equal(await page.locator('h1').textContent(), 'Bank');
      assert.equal(await page.locator('.tabs--plek:visible .tab').count(), 4, 'Bank, Beurs, Bezit, Witwassen');
      // de onderdelen passen op 390 px zonder schuiven
      assert.ok(await page.evaluate(() => { const n = document.querySelector('.tabs--plek:not([hidden])'); return n.scrollWidth <= n.clientWidth; }));
      // de plek onthoudt zijn onderdeel; nog een keer op de actieve plek gaat naar het begin
      await page.locator('.tabs--plek:visible .tab', { hasText: 'Bezit' }).click();
      await page.waitForURL(URL + '/game/geld/bezit');
      await page.locator('.tabbalk__knop', { hasText: 'Start' }).click();
      await page.waitForURL(URL + '/game');
      assert.equal(await page.locator('.tabbalk__knop', { hasText: 'Geld' }).getAttribute('href'), '/game/geld/bezit');
      await page.locator('.tabbalk__knop', { hasText: 'Geld' }).click();
      await page.waitForURL(URL + '/game/geld/bezit');
      await page.locator('.tabbalk__knop', { hasText: 'Geld' }).click();
      await page.waitForURL(URL + '/game/geld/bank');
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('zijbalk op 1440 px met het toetsenbord, focus zichtbaar in Nacht en Dag', async () => {
  for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open({ breed: 1440, thema });
    try {
      // eerste tabstop: Naar de inhoud
      await page.keyboard.press('Tab');
      let f = await focusInfo(page);
      assert.equal(f.tekst, 'Naar de inhoud');
      assert.ok(f.zichtbaar && f.boven, 'Naar de inhoud is zichtbaar met focus');
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press('Tab');
        f = await focusInfo(page);
        assert.ok(f.zichtbaar, `focus zichtbaar op ${f.tag} ${f.tekst} (${thema})`);
        if (f.tekst === 'Casino') break;
      }
      assert.equal(f.tekst, 'Casino');
      await page.keyboard.press('Enter');
      await page.waitForURL(URL + '/game/casino');
      assert.equal(await page.locator('.zijbalk__groep.is-open').getAttribute('data-groep'), 'casino');
      assert.equal(await page.locator('.zijbalk__sub a[aria-current="page"]').textContent(), 'Spellen');
      // de focus staat nu op de pagina; terug (Shift+Tab) naar de onderdelen van de plek, met de focus zichtbaar
      assert.equal(await page.evaluate(() => document.activeElement.id), 'pagina');
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press('Shift+Tab');
        f = await focusInfo(page);
        if (f.tekst === 'Je grenzen') break;
      }
      assert.equal(f.tekst, 'Je grenzen');
      assert.ok(f.zichtbaar);
      await page.keyboard.press('Enter');
      await page.waitForURL(URL + '/game/casino/grenzen');
      assert.equal(await page.locator('h1').textContent(), 'Je grenzen');
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('een venster houdt de focus vast en geeft hem terug aan de knop die het opende', async () => {
  for (const breed of [390, 1440]) {
    const { context, page, fouten } = await open({ breed });
    try {
      await page.locator('.hud__bel[data-actie="schil-postvak"]').focus();
      await page.keyboard.press('Enter');
      await page.waitForSelector('dialog:modal');
      let st = await page.evaluate(() => ({ modal: !!document.querySelector('dialog:modal'), binnen: !!document.activeElement.closest('dialog'),
        kop: document.activeElement.tagName, titel: document.querySelector('dialog h2').textContent }));
      assert.deepEqual(st, { modal: true, binnen: true, kop: 'H2', titel: 'Meldingen' });
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press(i % 5 === 4 ? 'Shift+Tab' : 'Tab');
        assert.ok(await page.evaluate(() => !!document.activeElement.closest('dialog')), `Tab ${i + 1} blijft in het venster`);
      }
      await page.keyboard.press('Escape');
      await page.waitForSelector('dialog', { state: 'detached' });
      st = await page.evaluate(() => document.activeElement.classList.contains('hud__bel'));
      assert.ok(st, 'focus terug op de bel');
      // ook met de sluitknop, en vanuit de energie
      await page.locator('.hud__energie').click();
      await page.waitForSelector('dialog:modal');
      await page.locator('dialog [data-sluit]').click();
      await page.waitForSelector('dialog', { state: 'detached' });
      assert.ok(await page.evaluate(() => document.activeElement.classList.contains('hud__energie')));
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('een wijziging van het geld laat de teller lopen zonder dat de rest van de schil verandert', async () => {
  const { context, page, fouten } = await open({ breed: 1440 });
  try {
    // de wijziging hieronder bestaat alleen in de browser; een gewijzigd tegoed laat Doelen (en Mo) opnieuw ophalen, en
    // dat antwoord zet het echte tegoed van de server terug (een tweede teller). Hier telt alleen de schil: tegoed eruit.
    await page.route('**/api/**', async route => {
      const resp = await route.fetch();
      let body = await resp.text();
      try { const j = JSON.parse(body); if (j && typeof j === 'object' && 'tegoed' in j) { delete j.tegoed; body = JSON.stringify(j); } } catch (e) { /* geen JSON */ }
      const k = Object.assign({}, resp.headers()); delete k['content-encoding']; delete k['content-length'];
      return route.fulfill({ status: resp.status(), headers: k, body });
    });
    const uit = await page.evaluate(() => new Promise(klaar => {
      const veld = document.querySelector('[data-s="zwart"]');
      const geldVak = veld.closest('.hud__geld');
      const buiten = [];
      const tussen = new Set();
      const schil = [document.getElementById('zijbalk'), document.getElementById('hud'), document.getElementById('tabbalk'), document.getElementById('onderdelen')];
      const mo = new MutationObserver(lijst => {
        for (const m of lijst) {
          const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
          if (el && geldVak.contains(el)) { if (el === veld || veld.contains(el)) tussen.add(veld.textContent); continue; }
          buiten.push(`${m.type} ${el ? el.tagName + '.' + el.className : '?'}`);
        }
      });
      for (const s of schil) mo.observe(s, { subtree: true, childList: true, attributes: true, characterData: true });
      const voor = veld.textContent, telt0 = OW.teller.stats.gestart;
      OW.tegoed.neem({ tegoed: Object.assign({}, T.tegoed, { zwart: T.tegoed.zwart + 1234500 }) });
      let telt = false;
      const kijk = () => { if (veld.classList.contains('is-telt')) telt = true; };
      const iv = setInterval(kijk, 30);
      setTimeout(() => {
        clearInterval(iv); mo.disconnect();
        klaar({ voor, na: veld.textContent, buiten, tussen: tussen.size, telt, gestart: OW.teller.stats.gestart - telt0,
          verborgen: veld.getAttribute('aria-hidden'), tweeling: veld.nextElementSibling && veld.nextElementSibling.textContent });
      }, 1600);
    }));
    console.log(`# teller: ${uit.voor} → ${uit.na} in ${uit.tussen} tussenstanden`);
    assert.equal(uit.gestart, 1, 'de teller is gestart');
    assert.ok(uit.telt, 'tijdens het lopen tabelcijfers (.is-telt)');
    assert.ok(uit.tussen >= 3, `de teller liep (${uit.tussen} standen)`);
    assert.match(uit.na, /^€ 12\.\d{3}$/);
    assert.equal(uit.verborgen, null, 'na afloop weer gewoon leesbaar');
    assert.equal(uit.tweeling, '', 'de tweelingknoop voor de schermlezer is weer leeg');
    assert.deepEqual(uit.buiten, [], 'niets anders in de schil veranderde');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('melding onderin, voorgelezen en in het postvak; bajes als toestand van de tab Straat', async () => {
  const { context, page, fouten } = await open();
  try {
    await page.evaluate(() => OW.meld({ soort: 'winst', titel: 'Opgehaald: ' + OW.geld.tekst(184000), tekst: 'Kas van de snackbar' }));
    await page.locator('.melding--winst').waitFor();
    await page.waitForFunction(() => /^Opgehaald: € 1\.840\. Kas van de snackbar$/.test(document.getElementById('sr-status').textContent));
    await page.waitForFunction(() => document.querySelector('[data-s="badge"]').textContent === '1' && !document.querySelector('[data-s="badge"]').hidden);
    // de melding ligt boven de tabbalk en raakt hem niet
    const [m, t] = await page.evaluate(() => [document.querySelector('.melding').getBoundingClientRect().bottom, document.querySelector('.tabbalk').getBoundingClientRect().top]);
    assert.ok(m <= t, 'melding boven de tabbalk');
    // sluiten met de knop van 44 px
    const knop = page.locator('.melding [data-melding-sluit]');
    const k = await knop.boundingBox();
    assert.ok(k.width >= 44 && k.height >= 44);
    await knop.click();
    await page.locator('.melding').waitFor({ state: 'detached' });
    // in het postvak; na sluiten gelezen
    await page.locator('.hud__bel[data-actie="schil-postvak"]').click();
    await page.locator('dialog .rij.is-nieuw', { hasText: 'Opgehaald' }).waitFor();
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('[data-s="badge"]').hidden);
    // hertest punt 17: een gewone klus (postvak: false) staat even in beeld maar komt niet in de bel
    const voor = await page.evaluate(() => S.log.length);
    await page.evaluate(() => { for (let i = 0; i < 5; i++) OW.meld({ soort: 'winst', titel: 'Gelukt: € 38', groep: 'klus', postvak: false }); });
    await page.locator('.melding--winst', { hasText: 'Gelukt' }).first().waitFor();
    assert.equal(await page.evaluate(() => S.log.length), voor);
    assert.equal(await page.evaluate(() => document.querySelector('[data-s="badge"]').hidden), true);
    // de straatklussen geven postvak: false mee bij gelukt en mislukt, niet bij gepakt
    const bron = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../public/klik/src/paginas/straat-klussen.js'), 'utf8');
    assert.match(bron, /meldGelukt\(geld\(u\.buit\)\)[^\n]*postvak: false/);
    assert.match(bron, /titel: t\.meldMislukt[^\n]*postvak: false/);
    assert.doesNotMatch(bron, /meldGepakt[^\n]*postvak: false/);
    // de oude vorm uit de kern komt ook hier terecht
    await page.evaluate(() => OW.melding('Er ging iets mis. Probeer het nog eens.', 'slecht'));
    await page.locator('.melding--fout').waitFor();

    // bajes: de tab Straat heet Bajes, met een afteller en een rode kleur; na de cel weer Straat
    await page.evaluate(() => OW.tegoed.neem({ bronnen: Object.assign({}, T.bron, { nu: OW.nu(), cel: { tot: OW.nu() + 2500 } }) }));
    const straat = page.locator('.tabbalk__knop[data-plek="straat"]');
    await page.waitForFunction(() => document.querySelector('.tabbalk__knop[data-plek="straat"] .tabbalk__naam').textContent === 'Bajes');
    assert.equal(await straat.getAttribute('href'), '/game/bajes');
    assert.match(await straat.locator('.tijdstip').textContent(), /^0:0\d$/);
    assert.match(await page.locator('.doelstrook').textContent(), /Je zit in de bajes vrij over 0:0\d/);
    await straat.click();
    await page.waitForURL(URL + '/game/bajes');
    assert.equal(await page.locator('h1').textContent(), 'Bajes');
    await page.waitForFunction(() => document.querySelector('.tabbalk__knop[data-plek="straat"] .tabbalk__naam').textContent === 'Straat', null, { timeout: 6000 });
    assert.equal(await straat.getAttribute('href'), '/game/straat/klussen');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
