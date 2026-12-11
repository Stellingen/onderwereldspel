'use strict';
// Hulp voor de tests van de kaartspellen (M4-S groep 2: blackjack, hold'em, videopoker, baccarat). Geen testbestand zelf.
//
// - luister(page): alle antwoorden van /api/casino/ (ronde, actie, open) als {pad, status, json}
// - geenGeheim(antwoorden, spel): geen enkel antwoord bevat iets wat nog dicht is (dichte kaart, turn, river, reserve)
// - spel(page): stand van het spel (fase, ronde) via OW.casino.schil.huidig().spel._
// - wachtFase(page, fasen): tot het spel in een van de fasen staat
// - drukbeeld(page, sel): pointerdown zoals een duim (zonder loslaten); twee keer = dubbel tikken
// - raakvlakken(page): elke zichtbare knop in het spelscherm (breedte, hoogte)
// - stil(page, ms): telt requestAnimationFrame en lopende animaties op een stille tafel
// - drieluik(browser, bestanden, uit, schaal): drie beelden naast elkaar in één png (delen, keuze, uitslag)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const H = require('./casino-hulp');

function luister(page) {
  const lijst = [];
  page.on('response', async r => {
    const u = r.url();
    if (!/\/api\/casino\/(ronde|actie|open)/.test(u)) return;
    try { lijst.push({ pad: new URL(u).pathname, status: r.status(), tekst: await r.text() }); } catch (e) { /* weg */ }
  });
  return lijst;
}

// velden die alleen de server kent; en per spel wat in een open ronde nooit mag
const NOOIT = ['"toestand"', '"schoen"', '"getrokken"', '"kaarten"', '"server_zaad"', '"tafelRest"', '"c":'];
function rondesIn(j) {
  if (!j) return [];
  if (Array.isArray(j)) return j.flatMap(rondesIn);
  if (j.zicht) return [j];
  if (j.ronde) return [j.ronde];
  return [];
}
function geenGeheim(antwoorden, spel) {
  let open = 0;
  for (const a of antwoorden) {
    for (const n of NOOIT) assert.ok(!a.tekst.includes(n), `${a.pad} bevat ${n}`);
    let j = null;
    try { j = JSON.parse(a.tekst); } catch (e) { continue; }
    for (const r of rondesIn(j)) {
      if (r.spel !== spel || r.status !== 'open') continue;
      open++;
      const z = r.zicht;
      assert.equal(r.uit, null, 'uit is null zolang open');
      if (spel === 'blackjack') {
        assert.equal(z.dealer.length, 1, 'alleen de open kaart van de bank');
        assert.ok(!('blackjack' in z) && !('dealerBlackjack' in z), 'geen vooruitblik op blackjack');
      }
      if (spel === 'holdem') {
        assert.ok(z.dealer == null && z.tafel == null, 'geen kaarten van de bank, turn of river');
        assert.equal(z.flop.length, 3);
      }
      if (spel === 'videopoker') { assert.equal(z.hand.length, 5); assert.ok(!('vast' in z) || z.vast == null); }
      const kaarten = JSON.stringify(z).match(/\d+/g) || [];
      assert.ok(kaarten.length < 40, 'geen lange lijst getallen (schoen)');
    }
  }
  return open;
}

const spel = page => page.evaluate(() => { const s = OW.casino.schil.huidig().spel._; const r = s.ronde(); return { fase: s.fase(), ronde: r ? { ronde_id: r.ronde_id, status: r.status, stap: r.stap, zicht: r.zicht, inzet: r.inzet, uit: r.uit } : null }; });
const wachtFase = (page, fasen, ms) => page.waitForFunction(f => { const h = OW.casino.schil.huidig(); return h && h.spel && h.spel._ && f.includes(h.spel._.fase()); }, fasen, { timeout: ms || 20000 });
const wachtSpel = (page, sel) => page.waitForFunction(s => OW.casino && OW.casino.schil && OW.casino.schil.huidig() && OW.casino.schil.huidig().spel && document.querySelector(s), sel, { timeout: 20000 });

function drukbeeld(page, sel, n) {
  return page.evaluate(([s, n]) => {
    const b = document.querySelector(s);
    const r = b.getBoundingClientRect();
    for (let i = 0; i < n; i++) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'touch', clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  }, [sel, n || 1]);
}

function raakvlakken(page) {
  return page.evaluate(() => Array.from(document.querySelectorAll('.cspel__veld button, .cspel__balk button')).filter(b => {
    const s = getComputedStyle(b); const r = b.getBoundingClientRect();
    return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && b.offsetParent !== null;
  }).map(b => { const r = b.getBoundingClientRect(); return { naam: (b.getAttribute('data-bj') || b.getAttribute('data-he') || b.getAttribute('data-vp') || b.getAttribute('data-bc') || b.getAttribute('data-fiche') || b.className), b: r.width, h: r.height }; }));
}

async function stil(page, ms) {
  await page.waitForTimeout(500);                    // laatste overgang van een knop (70 ms) en het portret dat na het eerste beeld tekent
  return page.evaluate(ms => new Promise(klaar => {
    let n = 0;
    const waar = [];
    const oud = window.requestAnimationFrame;
    window.requestAnimationFrame = f => {
      const st = (new Error().stack || '');
      // OW.na (opslaan van de stand, één keer na een ronde) is geen beeld van de tafel
      if (!/OW\.na /.test(st)) { n++; waar.push((new Error().stack || '').split('\n').slice(2, 4).join(' < ')); }
      return oud.call(window, f);
    };
    setTimeout(() => {
      window.requestAnimationFrame = oud;
      const anim = document.getAnimations().filter(a => a.playState === 'running').map(a => String(a.animationName || a.transitionProperty || 'el.animate') + ' ' + (a.effect && a.effect.target ? a.effect.target.className : '')).join(', ');
      klaar({ raf: n, waar, anim, dom: document.querySelector('.cspel').querySelectorAll('*').length, breed: [document.documentElement.scrollWidth, innerWidth] });
    }, ms);
  }), ms || 1500);
}

async function drieluik(browser, bestanden, uit, schaal) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const urls = bestanden.map(f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64'));
  await page.setContent(`<body style="margin:0;background:#0c0709;display:flex;gap:24px;padding:24px;width:max-content">${urls.map(u => `<img src="${u}" style="zoom:${schaal}">`).join('')}</body>`);
  await page.waitForFunction(() => Array.from(document.images).every(i => i.complete));
  const maat = await page.evaluate(() => [document.body.scrollWidth, document.body.scrollHeight]);
  await page.setViewportSize({ width: maat[0], height: maat[1] });
  await page.screenshot({ path: uit });
  await ctx.close();
  for (const f of bestanden) fs.rmSync(f, { force: true });
}

// zelfde ronde_id drie keer: één ronde, één afschrijving (de schil doet dit bij een storing ook)
async function drieKeer(page, id, verzoek) {
  const voor = await H.saldo(id), n = await H.rondes(id);
  const uit = await page.evaluate(async v => {
    v.ronde_id = OW.ulid();
    const stuur = () => fetch('/api/casino/ronde', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-OW': '1', Accept: 'application/json' }, body: JSON.stringify(v) }).then(r => r.json());
    const a = await Promise.all([stuur(), stuur()]);
    const b = await stuur();
    return a.concat([b]);
  }, verzoek);
  const ids = new Set(uit.map(r => r.ronde_id));
  assert.equal(ids.size, 1, 'drie keer dezelfde ronde');
  assert.equal(await H.rondes(id), n + 1, 'één ronde in de database');
  const r = uit[2];
  const na = await H.saldo(id);
  assert.equal(na - voor, (r.status === 'klaar' ? r.uit : 0) - r.inzet, 'één afschrijving');
  return r;
}

module.exports = { luister, geenGeheim, spel, wachtFase, wachtSpel, drukbeeld, raakvlakken, stil, drieluik, drieKeer };
