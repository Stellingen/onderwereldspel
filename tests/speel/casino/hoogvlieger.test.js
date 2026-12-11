'use strict';
// Hoogvlieger in de browser (M4-S, ontwerp 07 v2 §2.4, §4.5, §8 en "hoe we testen" 5, 6, 7, 8 en 12).
//  1. geen geheim: in geen antwoord van een open vlucht (ronde, open, wacht) staat het knalpunt; `wacht` antwoordt niet vóór
//     t_knal + W; wie na het knalbericht nog uitstapt (een script dat de afloop afwacht) wint niets
//  2. "Uitstappen" reageert in dezelfde handler (getal stil, knop anders); de server rekent met x_gezien en betaalt
//     floor(inzet × x); nooit feest bij uitbetaling ≤ inzet
//  3. verversen midden in een vlucht: dezelfde vlucht loopt verder en uitstappen kan nog
//  4. zelfde ronde_id drie keer is één afschrijving
//  5. toetsenbord, raakvlakken, breedte, DOM, 0 animatiebeelden tussen vluchten, beeldsnelheid (gemeten, gemeld); eindbeelden
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const H = require('./casino-hulp');

const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
const tijdVan = x100 => 1000 * Math.log(x100 / 100) / 0.12;
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });

const wachtHv = page => page.waitForFunction(() => OW.casino && OW.casino.schil && OW.casino.schil.huidig() && OW.casino.schil.huidig().spel
  && OW.casino.schil.huidig().spel._ && document.querySelector('[data-hv="hoofd"]'), null, { timeout: 20000 });
const sp = (page, wat) => page.evaluate(w => OW.casino.schil.huidig().spel._[w](), wat);
const wachtFase = (page, f, ms) => page.waitForFunction(f2 => OW.casino.schil.huidig().spel._.fase() === f2, f, { timeout: ms || 30000 });
const wachtX = (page, x) => page.waitForFunction(x2 => { const s = OW.casino.schil.huidig().spel._; return s.fase() !== 'vlucht' || s.x() >= x2; }, x, { timeout: 60000 });
async function knalpunt(accountId, rondeId) {
  const r = await H.dbNu().q('SELECT toestand FROM casino_ronde WHERE account_id = ? AND ronde_id = ?', [accountId, rondeId]);
  const t = typeof r[0].toestand === 'string' ? JSON.parse(r[0].toestand) : r[0].toestand;
  return t ? t.m.c : null;
}
function luister(page) {
  const lijst = [];
  page.on('response', async r => {
    if (!/\/api\/casino\/(ronde|actie|open)/.test(r.url())) return;
    try { lijst.push({ url: r.url(), tijd: +r.headers()['x-ow-tijd'], tekst: await r.text() }); } catch (e) { /* weg */ }
  });
  return lijst;
}
const post = (page, pad, lijf) => page.evaluate(async ([p, l]) => {
  const r = await fetch(p, { method: 'POST', credentials: 'same-origin', headers: { 'X-OW': '1', 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(l) });
  return { status: r.status, j: await r.json().catch(() => null) };
}, [pad, lijf]);
const telRaf = (page, ms) => page.evaluate(ms2 => new Promise(r => {
  let n = 0; const orig = window.requestAnimationFrame;
  window.requestAnimationFrame = f => { if (/casino/.test(new Error().stack || '')) n++; return orig.call(window, f); };
  setTimeout(() => { window.requestAnimationFrame = orig; r(n); }, ms2);
}), ms);
// opstijgen tot er een vlucht is met een knalpunt van minstens `min`; tussendoor de rem van 4 s
async function vluchtMet(page, id, min, doel) {
  for (let i = 0; i < 25; i++) {
    await page.evaluate(d => OW.casino.schil.huidig().spel._.zetDoel(d), doel || 100000);
    await page.waitForFunction(() => !document.querySelector('[data-hv="hoofd"]').disabled, null, { timeout: 30000 });
    await page.evaluate(() => OW.casino.schil.huidig().spel._.opstijgen());
    await wachtFase(page, 'vlucht');
    const r = await sp(page, 'ronde');
    const c = await knalpunt(id, r.ronde_id);
    if (c >= min) return { r, c };
    await wachtFase(page, 'klaar', 90000);
  }
  throw new Error('geen vlucht hoog genoeg');
}

test('geen knalpunt in een open antwoord, wacht niet voor de knal plus het venster, en na de knal uitstappen wint niets', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/hoogvlieger' });
  const antwoorden = luister(page);
  try {
    await wachtHv(page);
    const { r, c } = await vluchtMet(page, id, 100, 100000);
    assert.deepEqual(Object.keys(r.zicht).sort(), ['doel', 'inzet', 'motor', 'spel', 'status', 't_srv', 't_start', 'uit', 'w'].sort());
    if (c > 400) { await wachtX(page, 120); await sp(page, 'uitstappen'); }
    await wachtFase(page, 'klaar', 90000);
    const klaar = await sp(page, 'ronde');
    const start = new Map();
    for (const a of antwoorden) { try { const j = JSON.parse(a.tekst); if (j && j.spel === 'hoogvlieger' && j.status === 'open') start.set(j.ronde_id, j.zicht); } catch (e) { /* geen json */ } }
    let gecontroleerd = 0;
    for (const a of antwoorden) {
      let j; try { j = JSON.parse(a.tekst); } catch (e) { continue; }
      for (const x of Array.isArray(j) ? j : [j.ronde || j]) {
        if (!x || x.spel !== 'hoogvlieger') continue;
        if (x.status === 'open') {
          assert.ok(!('c' in x.zicht) && !('hoe' in x.zicht) && !('x' in x.zicht), 'open zicht zonder knalpunt');
          assert.doesNotMatch(JSON.stringify(x), /"c":|"toestand"/);
        }
        // het knalbericht (zonder winst) komt pas na t_knal + W
        if (/\/wacht/.test(a.url) && x.status === 'klaar' && x.uit === 0 && start.has(x.ronde_id)) {
          const z = start.get(x.ronde_id), grens = z.t_start + tijdVan(x.zicht.c) + z.w;
          assert.ok(a.tijd >= grens - 2, `wacht antwoordde ${Math.round(grens - a.tijd)} ms te vroeg`);
          gecontroleerd++;
        }
      }
    }
    if (klaar.uit === 0) assert.ok(gecontroleerd >= 1, 'minstens één knalbericht gecontroleerd');
    // een script dat de afloop afwacht en dan uitstapt: wint niets, saldo blijft gelijk
    const voor = await H.saldo(id);
    const s = await post(page, '/api/casino/actie', { ronde_id: r.ronde_id, stap: 1, actie: 'uit', x_gezien: Math.max(101, Math.min(c, 150)) });
    assert.equal(s.status, 200);
    assert.equal(s.j.status, 'klaar');
    assert.equal(s.j.uit, klaar.uit, 'de afgeronde vlucht telt');
    assert.equal(await H.saldo(id), voor);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('uitstappen reageert in dezelfde handler, de server betaalt inzet × x, nooit feest bij ≤ inzet', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/hoogvlieger' });
  try {
    await wachtHv(page);
    const { r } = await vluchtMet(page, id, 160, 100000);
    const voor = await H.saldo(id);
    await wachtX(page, 125);
    // pointerdown en meteen kijken, nog in dezelfde taak: getal stil, knop "Uitgestapt op …"
    const direct = await page.evaluate(() => {
      const k = document.querySelector('[data-hv="hoofd"]'), b = k.getBoundingClientRect();
      k.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'touch', clientX: b.x + 20, clientY: b.y + 20 }));
      k.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'touch', clientX: b.x + 20, clientY: b.y + 20 }));
      const s = OW.casino.schil.huidig().spel._;
      return { fase: s.fase(), knop: k.textContent.trim(), x: s.x(), teller: document.querySelector('[data-teller]').textContent };
    });
    assert.equal(direct.fase, 'uit');
    assert.match(direct.knop, /^Uitgestapt op \d+,\d\d×/);
    await wachtFase(page, 'klaar');
    const k = await sp(page, 'ronde');
    assert.equal(k.ronde_id, r.ronde_id);
    assert.equal(k.zicht.hoe, 'hand');
    assert.ok(k.zicht.x <= direct.x && k.zicht.x >= 101, `x ${k.zicht.x} ≤ gezien ${direct.x}`);
    assert.equal(k.uit, Math.floor(k.inzet * k.zicht.x / 100));
    assert.equal(await H.saldo(id), voor + k.uit, 'één uitbetaling, ook bij dubbel tikken');
    assert.match(await page.textContent('[data-onder]'), /Uitgestapt op|verbinding/);
    const log = await page.evaluate(() => OW.casino.schil.feestLog.slice());
    for (const f of log) if (f.uit <= f.inzet) assert.equal(f.feest, false);
    assert.ok(log.some(f => f.uit > f.inzet && f.feest), 'winst wordt gevierd');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('verversen midden in de vlucht: dezelfde vlucht loopt verder; zelfde ronde_id drie keer is één afschrijving', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/hoogvlieger' });
  try {
    await wachtHv(page);
    const { r } = await vluchtMet(page, id, 300, 100000);
    await wachtX(page, 125);
    await page.reload({ waitUntil: 'load' });
    await wachtHv(page);
    await wachtFase(page, 'vlucht');
    assert.equal((await sp(page, 'ronde')).ronde_id, r.ronde_id);
    const x0 = await sp(page, 'x');
    assert.ok(x0 >= 125, `de teller loopt door vanaf ${x0}`);
    await wachtX(page, 170);
    await page.tap('[data-hv="hoofd"]');
    await wachtFase(page, 'klaar');
    assert.ok((await sp(page, 'ronde')).uit > 0);
    // zelfde ronde_id drie keer
    await page.waitForTimeout(4100);
    const voor = await H.saldo(id), n = await H.rondes(id);
    const rid = await page.evaluate(() => OW.ulid());
    const lijf = { ronde_id: rid, spel: 'hoogvlieger', motor: 'hoogvlieger@1', inzet: 1000, keuze: { doel: 101, rtt: 40 }, betaal: 'auto', gezien: [] };
    const res = [];
    for (let i = 0; i < 3; i++) res.push(await post(page, '/api/casino/ronde', lijf));
    for (const x of res) { assert.equal(x.status, 200); assert.equal(x.j.ronde_id, rid); }
    assert.equal(await H.rondes(id), n + 1);
    await page.waitForTimeout(800);
    const eind = await post(page, '/api/casino/ronde', lijf);
    assert.equal(eind.j.status, 'klaar');
    assert.equal(await H.saldo(id), voor - 1000 + eind.j.uit, 'één afschrijving');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('toetsenbord, raakvlakken, breedte, DOM, stil tussen vluchten, beeldsnelheid en eindbeelden', async () => {
  fs.mkdirSync(BEELD, { recursive: true });
  const { id, staat } = await H.speler(browser);
  for (const breed of [390, 1440]) {
    const { page, context, fouten } = await H.open(browser, staat, { breed, pad: '/game/casino/hoogvlieger' });
    try {
      await wachtHv(page);
      await page.evaluate(() => { const e = document.getElementById('opstartfout'); if (e) e.remove(); });
      await page.waitForTimeout(1500);
      const klein = await page.$$eval('.hv-balk button', l => l.filter(b => b.getClientRects().length).map(b => { const r = b.getBoundingClientRect(); return [b.textContent.trim(), r.width, r.height]; }).filter(x => x[1] < 44 || x[2] < 44));
      assert.deepEqual(klein, []);
      const [sw, iw] = await H.geenZijwaarts(page);
      assert.ok(sw <= iw, `geen zijwaarts scrollen: ${sw} > ${iw}`);
      assert.ok(await page.evaluate(() => document.querySelector('.cspel').getElementsByTagName('*').length) <= 150);
      assert.equal(await telRaf(page, 1500), 0, 'tussen vluchten geen animatiebeelden');
      await page.screenshot({ path: path.join(BEELD, `casino-hoogvlieger-${breed}-nacht-rust.png`) });
      // een hoge vlucht: midden in beeld, dan met het toetsenbord uitstappen
      await page.evaluate(() => { window.__bordMeet = { frames: [], log: [] }; });
      const { c } = await vluchtMet(page, id, 330, 100000);
      await page.evaluate(() => { window.__bordMeet.frames.length = 0; });
      await wachtX(page, 260);
      const meet = await page.evaluate(() => window.__bordMeet.frames.slice());
      const ms = meet.map(f => f.ms).filter(x => x > 0);
      const fps = ms.length ? Math.round(1000 / (ms.reduce((a, b) => a + b, 0) / ms.length)) : 0;
      console.log(`# hoogvlieger ${breed}: ${fps} fps gemiddeld over ${ms.length} frames, ${ms.filter(x => x > 33).length} boven 33 ms (belasting ${H.drukte().join(' ')})`);
      await page.screenshot({ path: path.join(BEELD, `casino-hoogvlieger-${breed}-nacht.png`) });
      await page.focus('[data-hv="hoofd"]');
      await page.keyboard.press('Space');
      await wachtFase(page, 'klaar');
      const k = await sp(page, 'ronde');
      assert.ok(k.uit > 0 && k.zicht.x <= c, 'uitstappen met de spatie');
      await page.waitForTimeout(1600);
      await page.screenshot({ path: path.join(BEELD, `casino-hoogvlieger-${breed}-nacht-uitslag.png`) });
      assert.equal(await telRaf(page, 1000), 0, 'na de vlucht weer stil');
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});
