'use strict';
// Hulp voor de eindronde van het casino (M4-08/M4-09). Geen testbestand zelf.
//
// - telKlaar(page): telt elke schil.klaar van een nieuwe ronde (niet een hervatte) in window.__klaar.
// - speelEen(page, id): speelt precies één ronde van een spel via de knoppen van het spel zelf (zoals een speler: tikken op
//   de hoofdknop, bij keuzerondes de eenvoudigste keuze) en wacht tot de uitslag getoond is. Geeft de Ronde.
// - vastZaad(dbNu, id, sleutelHex): zet een vast serverzaad voor dit account, zodat dezelfde volgorde van spellen
//   dezelfde uitslagen geeft (voor schermafdrukken voor en na). Alleen voor een eigen server met een eigen OW_CASINO_SLEUTEL.
const crypto = require('node:crypto');

const SPELLEN = ['roulette', 'suikerbaron', 'visdief', 'draak', 'hoogvlieger', 'mijnenveld', 'kraslot', 'blackjack', 'holdem',
  'videopoker', 'baccarat', 'rad'];

async function telKlaar(page) {
  await page.evaluate(() => {
    const st = OW.casino.schil.huidig();
    if (!st || !st.schil || st.schil.__geteld) return;
    const oud = st.schil.klaar;
    window.__klaar = window.__klaar || [];
    st.schil.klaar = function (r) { if (r && !r._hervat) window.__klaar.push(r); return oud.apply(this, arguments); };
    st.schil.__geteld = true;
  });
}

const zichtbaar = (page, sel) => page.evaluate(s => {
  const k = document.querySelector(s);
  if (!k || k.disabled || k.closest('[hidden]') || k.closest('[inert]')) return false;
  const b = k.getBoundingClientRect();
  return b.width > 0 && b.height > 0;
}, sel);

// één tik zoals een vinger of muis: pointerdown (de spellen reageren daarop) en daarna click met detail 1
async function tik(page, sel) {
  await page.evaluate(s => {
    const k = document.querySelector(s);
    const b = k.getBoundingClientRect();
    const o = { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse', isPrimary: true, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 };
    k.dispatchEvent(new PointerEvent('pointerdown', o));
    k.dispatchEvent(new PointerEvent('pointerup', o));
    k.dispatchEvent(new MouseEvent('click', Object.assign({ detail: 1 }, o)));
  }, sel);
}

// per spel: welke knop nu (de eerste die zichtbaar en bruikbaar is)
const STAPPEN = {
  roulette: ['@inzet', '[data-rl="draai"]'],
  suikerbaron: ['[data-sl="draai"]'], visdief: ['[data-sl="draai"]'], draak: ['[data-sl="draai"]'],
  hoogvlieger: ['@hv'],
  mijnenveld: ['@mv'],
  kraslot: ['@ks'],
  blackjack: ['[data-bj="pas"]', '[data-bj="delen"]'],
  holdem: ['[data-he="mee"]', '[data-he="delen"]'],
  videopoker: ['[data-vp="hoofd"]'],
  baccarat: ['@bc', '[data-bc="delen"]'],
  rad: ['[data-rd="draai"]']
};

async function stap(page, id) {
  const fase = await page.evaluate(() => { const s = OW.casino.schil.huidig().spel; return s && s._ && s._.fase ? s._.fase() : null; });
  for (const s of STAPPEN[id]) {
    if (s === '@inzet') {
      const leeg = await page.evaluate(() => OW.casino.schil.huidig().spel._.inzetten().size === 0);
      if (leeg) { await tik(page, '[data-zet="nummer:17"]'); return 'inzet'; }
      continue;
    }
    if (s === '@bc') {
      const leeg = await page.evaluate(() => Object.values(OW.casino.schil.huidig().spel._.inzetten()).every(x => !x));
      if (leeg) { await tik(page, '[data-bc="vak"][data-vak="speler"]'); return 'inzet'; }
      continue;
    }
    if (s === '@hv') {
      if (fase === 'vlucht') { await tik(page, '[data-hv="hoofd"]'); return 'uit'; }
      if (fase === 'rust' || fase === 'klaar') { await tik(page, '[data-hv="hoofd"]'); return 'op'; }
      return null;
    }
    if (s === '@mv') {
      if (fase === 'spel') {
        const open = await page.evaluate(() => OW.casino.schil.huidig().spel._.vak().filter(v => v && v !== 'dicht').length);
        if (!open) { await tik(page, '[data-vak="0"]'); return 'vak'; }
        await tik(page, '[data-mv="hoofd"]'); return 'uit';
      }
      if (await zichtbaar(page, '[data-mv="hoofd"]')) { await tik(page, '[data-mv="hoofd"]'); return 'begin'; }
      return null;
    }
    if (s === '@ks') {
      if (fase === 'kras') { await page.evaluate(() => OW.casino.schil.huidig().spel._.allesOpen()); return 'kras'; }
      if (await zichtbaar(page, '[data-ks="hoofd"]')) { await tik(page, '[data-ks="hoofd"]'); return 'koop'; }
      return null;
    }
    if (await zichtbaar(page, s)) { await tik(page, s); return s; }
  }
  return null;
}

async function speelEen(page, id, o = {}) {
  const maxMs = o.maxMs || 60000;
  await telKlaar(page);
  const voor = await page.evaluate(() => (window.__klaar || []).length);
  const tot = Date.now() + maxMs;
  let laatste = 0;
  while (Date.now() < tot) {
    const n = await page.evaluate(() => (window.__klaar || []).length);
    if (n > voor) return page.evaluate(() => { const r = window.__klaar[window.__klaar.length - 1]; return { ronde_id: r.ronde_id, spel: r.spel, inzet: r.inzet, uit: r.uit, status: r.status }; });
    const bezig = await page.evaluate(() => OW.casino.schil.huidig().bezig && OW.casino.schil.huidig().bezig);
    if (!bezig && Date.now() - laatste > (o.tussen || 700)) { await stap(page, id); laatste = Date.now(); }
    await page.waitForTimeout(120);
  }
  throw new Error(`${id}: geen uitslag binnen ${maxMs} ms`);
}

// vast serverzaad (AES-256-GCM zoals server/lib/casino.js versleutel)
async function vastZaad(db, accountId, sleutelHex, hex = 'ab'.repeat(32), klant = 'eindronde0000000') {
  const sleutel = Buffer.from(sleutelHex, 'hex');
  const iv = Buffer.alloc(12, 7);
  const c = crypto.createCipheriv('aes-256-gcm', sleutel, iv);
  const ct = Buffer.concat([c.update(Buffer.from(hex, 'hex')), c.final()]);
  const enc = Buffer.concat([iv, c.getAuthTag(), ct]);
  const RNG = require('../../../gedeeld/casino/rng');
  await db.q("DELETE FROM casino_zaad WHERE account_id = ? AND soort = 'actief'", [accountId]);
  await db.q(`INSERT INTO casino_zaad (account_id, server_zaad, zaad_hash, klant_zaad, nonce, soort, gemaakt_op) VALUES (?, ?, ?, ?, 0, 'actief', ?)`,
    [accountId, enc, RNG.zaadHash(hex), klant, new Date()]);
}

module.exports = { SPELLEN, telKlaar, speelEen, stap, tik, zichtbaar, vastZaad };
