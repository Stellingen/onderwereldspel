'use strict';
// M1-20 in de browser: de schil-UI (ontwerp 03 §3 en §5, adviezen 03-ui/01, 06, 07 en 09).
//  1. de schil staat er: vijf plekken in tabbalk en zijbalk, HUD, doelstrook, precies één role=status en één role=alert,
//     de iconen één keer in de pagina en gelijk aan ui/iconen.svg, geen consolefout of CSP-melding, geen zijwaarts scrollen
//     op 390 en 1440 px in Nacht en Dag, raakdoelen ≥ 44 px, geen icoon kleiner dan 20 px in de schil;
//  2. tabbalk (390) en zijbalk (1440) met het toetsenbord: Tab tot de plek, Enter gaat erheen, focus zichtbaar in beide thema's;
//  3. een venster (postvak achter de bel) houdt de focus vast, Escape sluit, de focus gaat terug naar de bel;
//  4. een wijziging van het geld laat de teller lopen en verandert niets anders in de schil;
//  5. melding: in de HUD onder de rij (nooit over de pagina), voorgelezen via #sr-status, in het postvak met een badge; een
//     klusuitslag wordt nooit een melding; bajes: de tab Misdaden heet Bajes en terug;
//  6. eenvoudronde (besluit 19 december): tabs Start, Misdaden, Casino, Geld, Jij, Geld pas vanaf Loopjongen, onderdelen
//     alleen als ze open zijn, geen onderdelen op Misdaden, kleur per plek, Nacht altijd standaard, HUD op de telefoon
//     alleen contant, energie, hitte en buste, hooguit drie lagen boven de inhoud, Mo alleen als zijn opdracht nu kan,
//     hooguit één uitlegvak per sessie.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const persoonHulp = require('../hulp/persoon');
const RANG = require('../../gedeeld/regels/rangen');

const SPRITE = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'klik', 'src', 'ui', 'iconen.svg'), 'utf8');
let browser;
let staat;          // een nieuwe speler (Groentje)
let staatVerder;    // een speler op Sjacheraar: Geld en het casino zijn open

async function nieuwAccount(xp) {
  const ctx = await browser.newContext();
  const naam = `Schil_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  // een nieuw account gaat eerst naar "Wie ben jij?" (M1-24); dit account krijgt meteen een personage
  await persoonHulp.geefPersoon(ctx.request, URL);
  const st = await ctx.storageState();
  await ctx.close();
  if (xp) {
    const db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, timezone: 'Z' });
    try {
      const [[a]] = await db.query('SELECT id FROM accounts WHERE naam = ?', [naam]);
      await db.query('UPDATE tegoed SET xp = ?, rang = ? WHERE account_id = ?', [xp, RANG.stand(xp).rang, a.id]);
    } finally { await db.end(); }
  }
  return st;
}

test.before(async () => {
  browser = await chromium.launch();
  staat = await nieuwAccount(0);
  staatVerder = await nieuwAccount(RANG.RANGEN[3].xp + 10);
});
test.after(async () => { if (browser) await browser.close(); });

async function open({ breed = 390, thema = 'nacht', pad = '/game', verder = false, st = null } = {}) {
  const context = await browser.newContext({ storageState: st || (verder ? staatVerder : staat), viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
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
        tabs: [...document.querySelectorAll('.tabbalk__knop')].filter(a => !a.hidden).map(a => a.textContent.trim()),
        zij: [...document.querySelectorAll('.zijbalk__groep')].filter(g => !g.hidden).map(g => g.querySelector('.zijbalk__hoofd').textContent.trim()),
        deel: document.body.getAttribute('data-deel'),
        thema: document.documentElement.getAttribute('data-thema'),
        scroll: [document.documentElement.scrollWidth, innerWidth],
        zwart: document.querySelector('[data-s="zwart"]').textContent,
        doel: (d => (d.hidden ? '' : d.textContent.trim().replace(/\s+/g, ' ')))(document.querySelector(innerWidth < 1024 ? '.doelstrook' : '.hud__doel')),
        hudNaam: document.querySelector('.hud__geld').textContent.trim().replace(/[ \n\t]+/g, ' ')
      }));
      assert.equal(uit.status, 1, 'precies één role=status');
      assert.equal(uit.alarm, 1, 'precies één role=alert');
      assert.equal(uit.live, 0, 'de zichtbare meldingen zijn zelf geen live-regio');
      assert.equal(uit.sprites, 1, 'de iconen staan één keer in de pagina');
      // een nieuwe speler: vier tabs, Geld komt bij Loopjongen
      assert.deepEqual(uit.tabs, ['Start', 'Misdaden', 'Casino', 'Jij']);
      assert.deepEqual(uit.zij, ['Start', 'Misdaden', 'Casino', 'Jij']);
      assert.equal(uit.deel, 'start', 'Start heeft ook een kleur (neutraal)');
      assert.equal(uit.thema, null, 'Nacht is altijd de standaard, ook op een toestel in lichte stand');
      assert.ok(uit.scroll[0] <= uit.scroll[1], `zijwaarts scrollen op ${breed} ${thema}: ${uit.scroll}`);
      assert.match(uit.zwart, /^€ \d/, 'contant geld uit OW.geld');
      // een nieuw account met personage krijgt eerst de opdrachten van Mo (M1-24, prioriteit mo); de strook op de telefoon
      // toont alleen Mo en wijkt op Start (daar is zijn klus Klus nu). Op de computer staat in de HUD het volgende doel, maar
      // niet Mo's opdracht die Start al toont (anders stond hij er dubbel)
      assert.match(uit.doel, breed < 1024 ? /^$/ : /^(|Word Straatschoffie nog \d+ XP)$/);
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
    // op Jij: op Start wijkt Mo's strook (hij staat daar in Klaar voor je of als Klus nu)
    const { context, page, fouten } = await open({ breed, pad: '/game/jij' });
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
      await page.waitForFunction(() => /mld/.test(document.querySelector('[data-s="bank"]').textContent));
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
    const { context, page, fouten } = await open({ thema, verder: true });
    try {
      // Dag alleen als de speler hem kiest (Jij › Instellingen zet S.inst.thema)
      if (thema === 'dag') await page.evaluate(() => { S.inst.thema = 'dag'; OW.na(); });
      await page.waitForFunction(t => document.documentElement.getAttribute('data-thema') === t, thema === 'dag' ? 'dag' : null);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.tabbalk__knop')].filter(a => !a.hidden).map(a => a.textContent.trim())),
        ['Start', 'Misdaden', 'Casino', 'Geld', 'Jij'], 'vanaf Loopjongen vijf tabs');
      let f = null;
      for (let i = 0; i < 90; i++) {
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
      assert.equal(await page.locator('.tabs--plek:visible .tab').count(), 4, 'Bank, Beurs, Bezit, Witwassen (Beurs vanaf Sjacheraar)');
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
    const { context, page, fouten } = await open({ breed: 1440, thema, verder: true });
    try {
      if (thema === 'dag') await page.evaluate(() => { S.inst.thema = 'dag'; OW.na(); });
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
      // Casino heeft geen onderdelen meer in de zijbalk (E8): de plek zelf is de huidige pagina
      assert.equal(await page.locator('.zijbalk a[data-plek="casino"]').getAttribute('aria-current'), 'page');
      assert.equal(await page.locator('.zijbalk__groep[data-groep="casino"] .zijbalk__sub').count(), 0);
      // de eerste keer het welkom (één knop), daarna de lobby; Je grenzen zit achter Over het casino
      await page.waitForSelector('[data-lobby-over], [data-lobby-bevestig]', { timeout: 15000 });
      if (await page.locator('[data-lobby-bevestig]').count()) { await page.focus('[data-lobby-bevestig]'); await page.keyboard.press('Enter'); }
      await page.waitForSelector('[data-lobby-over]', { timeout: 15000 });
      await page.focus('[data-lobby-over]');
      f = await focusInfo(page);
      assert.ok(f.zichtbaar, 'focus zichtbaar op Over het casino');
      await page.keyboard.press('Enter');
      await page.waitForSelector('dialog[open] a[href="/game/casino/grenzen"]');
      await page.focus('dialog[open] a[href="/game/casino/grenzen"]');
      f = await focusInfo(page);
      assert.equal(f.tekst.trim().startsWith('Je grenzen'), true, `focus op Je grenzen: ${f.tekst}`);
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
      // de bel staat er pas na de eerste melding
      assert.equal(await page.locator('.hud__bel[data-actie="schil-postvak"]').isVisible(), false, 'nog geen bel');
      await page.evaluate(() => OW.meld({ soort: 'info', titel: 'Je kluis is gevuld' }));
      await page.locator('.hud__bel[data-actie="schil-postvak"]').waitFor();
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

test('melding in de HUD, voorgelezen en in het postvak; klusuitslag nooit; bajes als toestand van de tab Misdaden', async () => {
  const { context, page, fouten } = await open();
  try {
    await page.evaluate(() => OW.meld({ soort: 'winst', titel: 'Opgehaald: ' + OW.geld.tekst(184000), tekst: 'Kas van de snackbar' }));
    await page.locator('.melding--winst').waitFor();
    await page.waitForFunction(() => /^Opgehaald: € 1\.840\. Kas van de snackbar$/.test(document.getElementById('sr-status').textContent));
    await page.waitForFunction(() => document.querySelector('[data-s="badge"]').textContent === '1' && !document.querySelector('[data-s="badge"]').hidden);
    // de melding staat in de HUD onder de rij, op de plek van de strook, en ligt over niets van de pagina
    const plek = await page.evaluate(() => {
      const m = document.querySelector('.melding'), rij = document.querySelector('.hud__rij'), pag = document.getElementById('pagina');
      const r = m.getBoundingClientRect();
      const onder = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { inHud: !!m.closest('#hud'), onderRij: r.top >= rij.getBoundingClientRect().bottom - 1, bovenPagina: r.bottom <= pag.getBoundingClientRect().top + 1,
        strook: getComputedStyle(document.querySelector('.doelstrook')).display, raakt: !!onder && m.contains(onder) };
    });
    assert.deepEqual(plek, { inHud: true, onderRij: true, bovenPagina: true, strook: 'none', raakt: true });
    // één tegelijk: een tweede vervangt de eerste
    await page.evaluate(() => OW.meld({ soort: 'info', titel: 'Tweede melding' }));
    await page.waitForFunction(() => document.querySelectorAll('.melding:not(.is-weg)').length === 1 && /Tweede/.test(document.querySelector('.melding:not(.is-weg)').textContent));
    // sluiten met de knop van 44 px
    const knop = page.locator('.melding:not(.is-weg) [data-melding-sluit]');
    const k = await knop.boundingBox();
    assert.ok(k.width >= 44 && k.height >= 44);
    await knop.click();
    await page.locator('.melding').first().waitFor({ state: 'detached' });
    // in het postvak; na sluiten gelezen
    await page.locator('.hud__bel[data-actie="schil-postvak"]').click();
    await page.locator('dialog .rij.is-nieuw', { hasText: 'Opgehaald' }).waitFor();
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('[data-s="badge"]').hidden);
    // een klusuitslag (groep 'klus') wordt nooit een melding: niet in beeld, niet in het postvak, wel voorgelezen
    const voor = await page.evaluate(() => S.log.length);
    await page.evaluate(() => {
      for (let i = 0; i < 5; i++) OW.meld({ soort: 'winst', titel: 'Gelukt: € 38', groep: 'klus', postvak: false });
      OW.meld({ soort: 'verlies', titel: 'Gepakt', tekst: 'Je gaat de bajes in.', groep: 'klus' });
    });
    await page.waitForFunction(() => document.getElementById('sr-status').textContent === 'Gepakt. Je gaat de bajes in.');
    assert.equal(await page.locator('.melding').count(), 0, 'geen melding voor een klus');
    assert.equal(await page.evaluate(() => S.log.length), voor);
    assert.equal(await page.evaluate(() => document.querySelector('[data-s="badge"]').hidden), true);
    // de oude vorm uit de kern komt ook hier terecht
    await page.evaluate(() => OW.melding('Er ging iets mis. Probeer het nog eens.', 'slecht'));
    await page.locator('.melding--fout').waitFor();

    // bajes: de tab Misdaden heet Bajes, met een afteller en een rode kleur; na de cel weer Misdaden. De strook zegt het
    // niet nog een keer (de tab staat al in beeld)
    await page.evaluate(() => OW.tegoed.neem({ bronnen: Object.assign({}, T.bron, { nu: OW.nu(), cel: { tot: OW.nu() + 2500 } }) }));
    const straat = page.locator('.tabbalk__knop[data-plek="straat"]');
    await page.waitForFunction(() => document.querySelector('.tabbalk__knop[data-plek="straat"] .tabbalk__naam').textContent === 'Bajes');
    assert.equal(await straat.getAttribute('href'), '/game/bajes');
    assert.match(await straat.locator('.tijdstip').textContent(), /^0:0\d$/);
    assert.doesNotMatch(await page.locator('.doelstrook').textContent(), /bajes/);
    await straat.click();
    await page.waitForURL(URL + '/game/bajes');
    assert.equal(await page.locator('h1').textContent(), 'Bajes');
    await page.waitForFunction(() => document.querySelector('.tabbalk__knop[data-plek="straat"] .tabbalk__naam').textContent === 'Misdaden', null, { timeout: 6000 });
    assert.equal(await straat.getAttribute('href'), '/game/straat/klussen');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('eenvoud op 390 px: Misdaden zonder onderdelen, kleur per plek, HUD met vier dingen, hooguit drie lagen boven de inhoud', async () => {
  // een verse speler: nog nooit een melding, dus ook geen bel
  const { context, page, fouten } = await open({ pad: '/game/straat/klussen', st: await nieuwAccount(0) });
  try {
    await page.waitForFunction(() => document.querySelector('#pagina h1'));
    const uit = await page.evaluate(() => {
      const zicht = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
      const h1 = document.querySelector('#pagina h1');
      // alles wat boven de kop van de pagina staat en de volle breedte neemt: de lagen
      const lagen = ['.hud__rij', '.doelstrook', '.melding', '.tabs--plek', '.balk', '#pagina .tipvak'].flatMap(k => [...document.querySelectorAll(k)])
        .filter(zicht).filter(el => el.getBoundingClientRect().bottom <= h1.getBoundingClientRect().top + 1).map(el => el.className);
      const kleur = k => getComputedStyle(document.body).getPropertyValue(k).trim();
      return {
        onderdelen: [...document.querySelectorAll('.tabs--plek')].filter(zicht).length,
        subZij: document.querySelectorAll('[data-groep="straat"] .zijbalk__sub').length,
        lagen, deel: document.body.getAttribute('data-deel'), kleur: kleur('--deel'), oranje: kleur('--deel-misdaden'),
        tabKleur: getComputedStyle(document.querySelector('.tabbalk__knop[aria-current="page"] .ico')).color,
        hud: [...document.querySelectorAll('.hud__rij > *')].filter(zicht).map(el => el.classList[el.classList.contains('hud__vak') ? 1 : 0])
      };
    });
    assert.equal(uit.onderdelen, 0, 'geen onderdelen op Misdaden');
    assert.equal(uit.subZij, 0, 'Werk, Auto’s en Huurmoord niet meer in de schil');
    assert.ok(uit.lagen.length >= 1 && uit.lagen.length <= 2, `HUD en hooguit Mo boven de kop: ${uit.lagen}`);
    assert.equal(uit.deel, 'straat');
    assert.equal(uit.kleur, uit.oranje, 'Misdaden is oranje');
    assert.notEqual(uit.tabKleur, '', 'de actieve tab in de kleur van de plek');
    assert.deepEqual(uit.hud, ['hud__portret', 'hud__geld', 'hud__energie', 'hud__gezocht'], 'contant, energie, hitte en de buste; meer niet');
    // elke plek een andere kleur
    const kleuren = {};
    for (const pad of ['/game', '/game/straat/klussen', '/game/casino', '/game/jij']) {
      await page.evaluate(p => OW.ga(p), pad);
      await page.waitForFunction(p => location.pathname === p, pad);
      kleuren[pad] = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--deel').trim());
    }
    assert.equal(new Set(Object.values(kleuren)).size, 4, JSON.stringify(kleuren));
    // Casino voor een nieuwe speler: dicht, dus geen onderdelen
    assert.equal(await page.locator('.tabs--plek:visible').count(), 0, 'geen onderdelen bij een dicht casino');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('Mo alleen als zijn opdracht nu kan; hooguit één uitlegvak per sessie', async () => {
  // op Start wijkt Mo (hij staat daar in Klaar voor je of als Klus nu); op Jij staat hij in de strook
  const { context, page, fouten } = await open();
  try {
    await page.waitForFunction(() => OW.eersteDag && OW.eersteDag.laatst);
    assert.equal(await page.locator('.doelstrook').isHidden(), true, 'geen Mo-strook op Start');
    await page.evaluate(() => OW.ga('/game/jij'));
    await page.waitForFunction(() => location.pathname === '/game/jij' && !document.querySelector('.doelstrook').hidden);
    assert.match(await page.locator('.doelstrook').textContent(), /Opdracht van Mo/);
    // de server zegt: niets open op je rang, eerst Loopjongen. Dat is geen opdracht: geen strook
    await page.evaluate(() => {
      OW.eersteDag.vraag = () => Promise.resolve(OW.eersteDag.laatst);          // geen nieuw antwoord van de server
      OW.eersteDag.laatst = Object.assign({}, OW.eersteDag.laatst, { opdracht: null, wachtRang: 2, klaar: false });
      OW.na(false);
    });
    await page.waitForFunction(() => document.querySelector('.doelstrook').hidden);
    assert.equal(await page.evaluate(() => OW.doel.strook(S, T, OW.nu())), null);
    // de strook brengt je met één tik naar de plek
    await page.evaluate(() => { OW.eersteDag.laatst = Object.assign({}, OW.eersteDag.laatst, { opdracht: 'klus1', wachtRang: null }); OW.na(false); });
    await page.waitForFunction(() => !document.querySelector('.doelstrook').hidden);
    await page.locator('.doelstrook').click();
    await page.waitForURL(URL + '/game/straat/klussen');
    // uitleg: na één tipvak deze sessie geen tweede
    const n = await page.evaluate(() => [OW.uitleg.tipvak('e3-een', { titel: 'Een', tekst: 'een' }), OW.uitleg.tipvak('e3-twee', { titel: 'Twee', tekst: 'twee' })]
      .map(r => String((r && r.html) || r || '')).filter(x => x.includes('tipvak')).length);
    assert.ok(n <= 1, `hooguit één uitlegvak (${n})`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('eenvoud op 390 px: ook op Geld en Casino hooguit drie lagen boven de inhoud', async () => {
  for (const pad of ['/game/geld/bank', '/game/casino']) {
    const { context, page, fouten } = await open({ pad, verder: true });
    try {
      await page.waitForFunction(() => document.querySelector('#pagina h1'));
      const lagen = await page.evaluate(() => {
        const zicht = el => el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none';
        const kop = document.querySelector('#pagina h1').getBoundingClientRect().top;
        return ['.hud__rij', '.doelstrook', '.melding', '.tabs--plek'].flatMap(k => [...document.querySelectorAll(k)])
          .filter(zicht).filter(el => el.getBoundingClientRect().bottom <= kop + 1).map(el => el.className.split(' ')[0]);
      });
      // Geld: HUD en de onderdelen, de kop is de derde; Mo wijkt daar. Casino heeft geen onderdelen meer (E8, Over het
      // casino in de lobby): HUD en hooguit Mo's strook boven de kop
      if (pad === '/game/casino') assert.ok(lagen[0] === 'hud__rij' && lagen.length <= 2 && !lagen.includes('tabs'), `${pad}: ${lagen}`);
      else assert.deepEqual(lagen, ['hud__rij', 'tabs'], `${pad}: ${lagen}`);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});
