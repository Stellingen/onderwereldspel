'use strict';
// Mijnenveld in de browser (M4-S, ontwerp 07 v2 §2.5, §4.5 en "hoe we testen" 5, 6, 7 en 12).
//  1. geen geheim: zolang de ronde open is staat in geen antwoord (ook niet in het zicht van de pagina) waar de bommen liggen;
//     uitbetalen geeft precies de breuk uit de motor; een bom geeft 0; nooit feest bij uitbetaling ≤ inzet
//  2. zelfde ronde_id drie keer is één afschrijving; verversen midden in een ronde zet je terug in dezelfde ronde;
//     dubbel tikken op een vakje is één actie
//  3. alles met het toetsenbord
//  4. raakvlakken ≥ 44 px, geen zijwaarts scrollen op 390 en 1440, DOM ≤ 150, stil bord 0 animatiebeelden; eindbeelden
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const H = require('./casino-hulp');
const M = require('../../../gedeeld/casino/mijnenveld/v1');
const D = require('../../../gedeeld/casino/casino-data');

const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });

const wachtMv = page => page.waitForFunction(() => OW.casino && OW.casino.schil && OW.casino.schil.huidig() && OW.casino.schil.huidig().spel
  && OW.casino.schil.huidig().spel._ && document.querySelector('[data-mv="hoofd"]'), null, { timeout: 20000 });
const sp = (page, wat) => page.evaluate(w => { const s = OW.casino.schil.huidig().spel._; return typeof s[w] === 'function' ? s[w]() : s[w]; }, wat);
const wachtFase = (page, f) => page.waitForFunction(f2 => OW.casino.schil.huidig().spel._.fase() === f2, f, { timeout: 20000 });
const wachtRust = page => page.waitForFunction(() => !OW.casino.schil.huidig().spel._.bezig(), null, { timeout: 20000 });
async function bommenVan(accountId, rondeId) {
  const r = await H.dbNu().q('SELECT toestand, acties FROM casino_ronde WHERE account_id = ? AND ronde_id = ?', [accountId, rondeId]);
  const t = typeof r[0].toestand === 'string' ? JSON.parse(r[0].toestand) : r[0].toestand;
  const a = typeof r[0].acties === 'string' ? JSON.parse(r[0].acties) : r[0].acties;
  return { bommen: t ? t.m.bommen : null, acties: a };
}
function luister(page) {
  const lijst = [];
  page.on('response', async r => {
    if (!/\/api\/casino\/(ronde|actie|open)/.test(r.url())) return;
    try { lijst.push({ url: r.url(), tekst: await r.text() }); } catch (e) { /* weg */ }
  });
  return lijst;
}
const post = (page, pad, lijf) => page.evaluate(async ([p, l]) => {
  const r = await fetch(p, { method: 'POST', credentials: 'same-origin', headers: { 'X-OW': '1', 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(l) });
  return { status: r.status, j: await r.json().catch(() => null) };
}, [pad, lijf]);
// animatiebeelden tellen, alleen die van het casino (andere delen van de pagina zijn niet van dit pakket)
const telRaf = (page, ms) => page.evaluate(ms2 => new Promise(r => {
  let n = 0; const orig = window.requestAnimationFrame, wie = [];
  window.requestAnimationFrame = f => { const s = new Error().stack || ''; if (/casino/.test(s)) n++; else wie.push(s.split('\n')[2]); return orig.call(window, f); };
  setTimeout(() => { window.requestAnimationFrame = orig; window.__rafAnders = wie; r(n); }, ms2);
}), ms);
// geen open antwoord mag bommen bevatten
function eisGeenGeheim(lijst) {
  for (const x of lijst) {
    let j; try { j = JSON.parse(x.tekst); } catch (e) { continue; }
    for (const r of Array.isArray(j) ? j : [j.ronde || j]) {
      if (!r || r.spel !== 'mijnenveld' || r.status !== 'open') continue;
      assert.ok(!('bommen' in (r.zicht || {})) && !('bom' in (r.zicht || {})), 'open zicht zonder bommen');
      assert.doesNotMatch(JSON.stringify(r), /"bommen"|"toestand"/, 'open antwoord zonder bommen');
    }
  }
}

test('geen geheim, uitbetalen op de breuk, bom geeft 0, nooit feest bij ≤ inzet', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/mijnenveld' });
  const antwoorden = luister(page);
  try {
    await wachtMv(page);
    await page.evaluate(() => OW.casino.schil.huidig().spel._.kiesBommen(3));
    await page.tap('[data-mv="hoofd"]');
    await wachtFase(page, 'spel');
    const r0 = await sp(page, 'ronde');
    assert.equal(r0.status, 'open');
    assert.deepEqual(Object.keys(r0.zicht).sort(), M.ZICHT_OPEN.slice().sort(), 'zicht van een open ronde: alleen de open lijst');
    const { bommen } = await bommenVan(id, r0.ronde_id);
    const veilig = [...Array(25).keys()].filter(i => !bommen.includes(i));
    for (const v of veilig.slice(0, 2)) {
      await page.tap(`[data-vak="${v}"]`);
      await wachtRust(page);
    }
    assert.deepEqual((await sp(page, 'ronde')).zicht.open, veilig.slice(0, 2));
    const knop = await page.textContent('[data-mv="hoofd"]');
    const P = D.v1.mijnenveld;
    const verwacht = M.uitNa(P, r0.inzet, 3, 2);
    assert.match(knop.replace(/\s/g, ' '), /Uitbetalen/);
    await page.tap('[data-mv="hoofd"]');
    await wachtFase(page, 'klaar');
    const r1 = await sp(page, 'ronde');
    assert.equal(r1.uit, verwacht, 'uitbetaling is de breuk uit de motor, naar beneden op de cent');
    assert.deepEqual(r1.zicht.bommen.slice().sort((a, b) => a - b), bommen.slice().sort((a, b) => a - b), 'na afloop zie je de bommen');
    // een bom
    await page.waitForTimeout(2100);                                  // rem van Mijnenveld: 2 s van start tot start
    await page.tap('[data-mv="hoofd"]');
    await wachtFase(page, 'spel');
    const r2 = await sp(page, 'ronde');
    const b2 = (await bommenVan(id, r2.ronde_id)).bommen;
    await page.tap(`[data-vak="${b2[0]}"]`);
    await wachtFase(page, 'klaar');
    const r3 = await sp(page, 'ronde');
    assert.equal(r3.uit, 0);
    assert.equal(r3.zicht.bom, b2[0]);
    assert.match(await page.textContent('[data-uitslag]'), /Boem/);
    eisGeenGeheim(antwoorden);
    const log = await page.evaluate(() => OW.casino.schil.feestLog.slice());
    assert.ok(log.length >= 2);
    for (const f of log) if (f.uit <= f.inzet) assert.equal(f.feest, false, `geen feest bij ${f.uit} op ${f.inzet}`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('zelfde ronde_id drie keer is één afschrijving; verversen zet je terug in de ronde; dubbel tikken is één actie', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/mijnenveld' });
  try {
    await wachtMv(page);
    const voor = await H.saldo(id), n = await H.rondes(id);
    const rid = await page.evaluate(() => OW.ulid());
    const lijf = { ronde_id: rid, spel: 'mijnenveld', motor: 'mijnenveld@1', inzet: 1000, keuze: { bommen: 5 }, betaal: 'auto', gezien: [] };
    const a = await post(page, '/api/casino/ronde', lijf), b = await post(page, '/api/casino/ronde', lijf), c = await post(page, '/api/casino/ronde', lijf);
    for (const x of [a, b, c]) { assert.equal(x.status, 200); assert.equal(x.j.ronde_id, rid); }
    assert.equal(await H.saldo(id), voor - 1000, 'één afschrijving');
    assert.equal(await H.rondes(id), n + 1, 'één ronde');
    // verversen: de open ronde staat er weer
    await page.reload({ waitUntil: 'load' });
    await wachtMv(page);
    await page.waitForFunction(() => OW.casino.schil.huidig().spel._.fase() === 'spel', null, { timeout: 20000 });
    assert.equal((await sp(page, 'ronde')).ronde_id, rid);
    // dubbel tikken: twee pointerdowns in hetzelfde moment op een veilig vakje
    const { bommen } = await bommenVan(id, rid);
    const v = [...Array(25).keys()].find(i => !bommen.includes(i));
    await page.evaluate(v2 => {
      const k = document.querySelector(`[data-vak="${v2}"]`), r = k.getBoundingClientRect();
      const o = { bubbles: true, button: 0, pointerType: 'touch', clientX: r.x + 20, clientY: r.y + 20 };
      k.dispatchEvent(new PointerEvent('pointerdown', o)); k.dispatchEvent(new PointerEvent('pointerdown', o));
    }, v);
    await wachtRust(page);
    await page.waitForTimeout(300);
    assert.equal((await bommenVan(id, rid)).acties.length, 1, 'één actie op de server');
    // nog een keer verversen: het open vakje is er nog
    await page.reload({ waitUntil: 'load' });
    await wachtMv(page);
    await page.waitForFunction(v2 => OW.casino.schil.huidig().spel._.vak()[v2] === 'edel', v, { timeout: 20000 });
    assert.equal(await sp(page, 'fase'), 'spel');
    await page.tap('[data-mv="hoofd"]');
    await wachtFase(page, 'klaar');
    assert.equal(await H.rondes(id), n + 1);
    assert.equal(await H.saldo(id), voor - 1000 + (await sp(page, 'ronde')).uit, 'saldo klopt tot op de cent');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('alles met het toetsenbord', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440, pad: '/game/casino/mijnenveld' });
  try {
    await wachtMv(page);
    const n = await H.rondes(id);
    await page.evaluate(() => OW.casino.schil.huidig().spel._.kiesBommen(1));
    await page.focus('[data-vak="12"]');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-vak')), '13');
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-vak')), '18');
    await page.keyboard.press('Enter');                               // begint de ronde en opent dit vakje
    await page.waitForFunction(() => { const s = OW.casino.schil.huidig().spel._; return !s.bezig() && s.ronde() && (s.fase() === 'klaar' || s.ronde().zicht.open.length > 0); }, null, { timeout: 20000 });
    if (await sp(page, 'fase') === 'spel') { await page.keyboard.press('KeyU'); await wachtFase(page, 'klaar'); }
    assert.equal(await H.rondes(id), n + 1);
    await page.waitForFunction(() => document.querySelector('[data-live]').textContent.length > 0);
    assert.match(await page.textContent('[data-live]'), /Je krijgt|Bom/);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('raakvlakken, breedte, DOM, stil bord en eindbeelden (390 en 1440)', async () => {
  fs.mkdirSync(BEELD, { recursive: true });
  const { id, staat } = await H.speler(browser);
  for (const breed of [390, 1440]) {
    const { page, context, fouten } = await H.open(browser, staat, { breed, pad: '/game/casino/mijnenveld' });
    try {
      await wachtMv(page);
      await page.evaluate(() => { const e = document.getElementById('opstartfout'); if (e) e.remove(); });
      await page.waitForTimeout(1500);
      const [bw, bh] = await sp(page, 'raakvlak');
      assert.ok(bw >= 44 && bh >= 44, `vakje ${bw} × ${bh}`);
      const klein = await page.$$eval('.mv button, .mv-balk button', l => l.filter(b => b.getClientRects().length && !b.closest('[hidden]')).map(b => { const r = b.getBoundingClientRect(); return [b.textContent.trim(), r.width, r.height]; }).filter(x => x[1] < 44 || x[2] < 44));
      assert.deepEqual(klein, [], 'knoppen ≥ 44 px');
      const [sw, iw] = await H.geenZijwaarts(page);
      assert.ok(sw <= iw, `geen zijwaarts scrollen: ${sw} > ${iw}`);
      const dom = await page.evaluate(() => document.querySelector('.cspel').getElementsByTagName('*').length);
      assert.ok(dom <= 150, `DOM ${dom}`);
      assert.equal(await telRaf(page, 1500), 0, 'een stil bord vraagt geen animatiebeelden');
      await page.screenshot({ path: path.join(BEELD, `casino-mijnenveld-${breed}-nacht-rust.png`) });
      // midden in het spel: drie veilige vakjes open
      await page.evaluate(() => OW.casino.schil.huidig().spel._.kiesBommen(5));
      await page.waitForTimeout(2100);
      await (breed < 1024 ? page.tap('[data-mv="hoofd"]') : page.click('[data-mv="hoofd"]'));
      await wachtFase(page, 'spel');
      const { bommen } = await bommenVan(id, (await sp(page, 'ronde')).ronde_id);
      const veilig = [6, 12, 18, 8, 16, 2, 22].filter(i => !bommen.includes(i)).slice(0, 3);
      for (const v of veilig) { await (breed < 1024 ? page.tap(`[data-vak="${v}"]`) : page.click(`[data-vak="${v}"]`)); await wachtRust(page); }
      await page.waitForTimeout(700);
      assert.equal(await telRaf(page, 1200), 0, 'na het omdraaien weer stil');
      await page.screenshot({ path: path.join(BEELD, `casino-mijnenveld-${breed}-nacht.png`) });
      await (breed < 1024 ? page.tap('[data-mv="hoofd"]') : page.click('[data-mv="hoofd"]'));
      await wachtFase(page, 'klaar');
      await page.waitForTimeout(1600);
      await page.screenshot({ path: path.join(BEELD, `casino-mijnenveld-${breed}-nacht-uitslag.png`) });
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});
