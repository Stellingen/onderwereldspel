'use strict';
// Hulp voor tien-rondes-1 tot -6.test.js (gesplitst op 13 dec: twaalf spellen samen duren ruim 400 s, de grens is 180 s per
// bestand; roulette alleen al 77 s). Elk bestand speelt twee spellen in één tabblad.
// Tien rondes achter elkaar in elk van de twaalf spellen, met echte tikken op een telefoon (390, aanraken), zonder herladen
// (A2-7, speeltest mobiel punt 2). Roulette en baccarat: alleen in de eerste ronde een fiche; daarna speelt Draai of Delen de
// inzet die op de tafel blijft staan. Na elke ronde: het saldo in de kop is het saldo op de server, en er staat geen fout.
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const H = require('./casino-hulp');
const E = require('./eindronde-hulp');

const RONDES = 10;
// één speler in één tabblad die van spel naar spel gaat via de lobby, zoals een speler
let browser, sp, pagina;

const fase = page => page.evaluate(() => { const s = OW.casino.schil.huidig().spel; return s && s._ && s._.fase ? s._.fase() : null; });
const klaarN = page => page.evaluate(() => (window.__klaar || []).length);
const melding = page => page.evaluate(() => { const m = document.querySelector('[data-melding]'); return m && !m.hidden ? m.textContent : ''; });
const kop = page => page.evaluate(() => Number(document.querySelector('[data-saldo]').textContent.replace(/[^0-9]/g, '')));
async function tik(page, sel) {
  const loc = page.locator(sel).first();
  if (!(await loc.isVisible().catch(() => false)) || await loc.isDisabled().catch(() => true)) return false;
  await loc.tap({ timeout: 3000 });
  return true;
}

// één tik zoals een speler die doorspeelt; geeft true als er getikt is
async function stap(page, id, eerste, voor) {
  // fase en teller in één keer: is de uitslag er net, dan niet meteen de volgende ronde starten
  const [f, n] = await page.evaluate(() => { const s = OW.casino.schil.huidig().spel; return [s && s._ && s._.fase ? s._.fase() : null, (window.__klaar || []).length]; });
  if (n !== voor) return false;
  switch (id) {
    case 'roulette':
      if (eerste && f === 'zetten') { await tik(page, '[data-zet="rood"]'); return tik(page, '[data-rl="draai"]'); }
      return f === 'uitslag' || f === 'zetten' ? tik(page, '[data-rl="draai"]') : false;
    case 'baccarat':
      if (eerste && f === 'inzet') { await tik(page, '[data-bc="vak"][data-vak="bank"]'); return tik(page, '[data-bc="delen"]'); }
      if (await page.evaluate(() => OW.casino.schil.huidig().spel._.knijpt())) return tik(page, '[data-bc="delen"]');
      return f === 'uitslag' || f === 'inzet' ? tik(page, '[data-bc="delen"]') : false;
    case 'suikerbaron': case 'visdief': case 'draak':
      return f === 'rust' ? tik(page, '[data-sl="draai"]') : false;
    case 'hoogvlieger':
      return f === 'rust' || f === 'klaar' ? tik(page, '[data-hv="hoofd"]') : false;
    case 'mijnenveld':
      if (f === 'spel') {
        const open = await page.evaluate(() => OW.casino.schil.huidig().spel._.vak().filter(v => v && v !== 'dicht').length);
        if (!open) return tik(page, '[data-vak="12"]');
        return tik(page, '[data-mv="hoofd"]');
      }
      return f === 'rust' || f === 'klaar' ? tik(page, '[data-mv="hoofd"]') : false;
    case 'kraslot':
      return f === 'rust' || f === 'klaar' || f === 'kras' ? tik(page, '[data-ks="hoofd"]') : false;
    case 'blackjack':
      if (await tik(page, '[data-bj="pas"]')) return true;
      return tik(page, '[data-bj="delen"]');
    case 'holdem':
      if (await tik(page, '[data-he="mee"]')) return true;
      return tik(page, '[data-he="delen"]');
    case 'videopoker':
      return tik(page, '[data-vp="hoofd"]');
    case 'rad':
      return tik(page, '[data-rd="draai"]');
  }
  return false;
}

// maakt de tests voor deel nr (0 tot 5): twee spellen per bestand, elk bestand met een eigen speler in één tabblad
function deel(nr) {
  test.before(async () => {
    browser = await chromium.launch();
    sp = await H.speler(browser);
    pagina = await H.open(browser, sp.staat, { breed: 390, pad: '/game/casino' });
  });
  test.after(async () => { if (pagina) await pagina.context.close(); if (browser) await browser.close(); await H.sluit(); });
  for (const id of E.SPELLEN.slice(nr * 2, nr * 2 + 2)) {
  test(`${id}: ${RONDES} rondes achter elkaar met aanraking, zonder herladen`, async () => {
    const { page, fouten } = pagina;
    await page.evaluate(id => OW.ga('/game/casino/' + id), id);
    {
      await page.waitForFunction(id => OW.casino.schil.huidig() && OW.casino.schil.huidig().id === id && OW.casino.schil.huidig().spel && OW.casino.speler, id, { timeout: 20000 });
      await page.waitForTimeout(600);
      await E.telKlaar(page);
      await page.evaluate(() => { window.__klaar = []; });
      for (let n = 0; n < RONDES; n++) {
        if (id === 'rad' && n > 0) {
          // één draai per dag: de dag op de server terugzetten, en de pagina laten weten dat het weer kan
          await H.dbNu().q('UPDATE casino_speler SET rad_dag = NULL WHERE account_id = ?', [sp.id]);
          await page.evaluate(() => { OW.casino.speler.rad = { vandaag: false }; OW.casino.schil.huidig().spel.limieten(); });
        }
        const voor = await klaarN(page);
        const tot = Date.now() + 45000;
        let laatste = 0;
        while (await klaarN(page) === voor) {
          assert.ok(Date.now() < tot, `${id} ronde ${n + 1}: geen uitslag (fase ${await fase(page)}, melding "${await melding(page)}")`);
          if (Date.now() - laatste > 700 && !(await page.evaluate(() => OW.casino.schil.huidig().bezig))) {
            if (await stap(page, id, n === 0, voor)) laatste = Date.now();
          }
          await page.waitForTimeout(100);
        }
        await page.waitForTimeout(200);
        assert.equal(await melding(page), '', `${id} ronde ${n + 1}: geen foutmelding`);
        assert.equal(await kop(page), Math.floor(await H.saldo(sp.id) / 100), `${id} ronde ${n + 1}: saldo in de kop ${await page.evaluate(() => JSON.stringify([OW.casino.schil.saldo, OW.casino.schil.huidig().toonSaldo]))}`);
        if (id !== 'rad') await page.waitForTimeout(id === 'hoogvlieger' ? 3200 : id === 'mijnenveld' ? 1500 : 700);   // het tempo van de server
      }
      assert.deepEqual(fouten, []);
    }
  });
}
}

module.exports = { deel };
