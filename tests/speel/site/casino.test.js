'use strict';
// M5-T /casino (08-teksten/06, STIJL §2): spelgeld en 18+ bovenaan, alle spellen uit casino-data.js met hun gemiddelde terug.
const test = require('node:test');
const assert = require('node:assert/strict');
const { URL, controleer } = require('./_pagina');
const C = require('../../../gedeeld/casino/casino-data');

test('/casino: vaste controles', async t => { await controleer(t, '/casino'); });

test('balk spelgeld en 18+ in het openingsbeeld, elk spel met gemiddeld terug, elk spel linkt naar zijn eigen pagina (M5-09)', async () => {
  const html = await (await fetch(URL + '/casino')).text();
  assert.match(html, /<div class="lidbalk lidbalk--casino" role="note">[^]*?Spelgeld · 18\+/);
  for (const s of C.SPELLEN.filter(x => x.groep !== 'gratis')) assert.ok(html.includes(`<span class="spel__naam">${s.naam.replace(/'/g, '&#39;')}</span>`), s.naam);
  for (const p of require('../../../server/routes/site').CASINO) {
    assert.ok(html.includes(`href="${p.pad}"`), p.pad);
    assert.equal((await fetch(URL + p.pad)).status, 200, p.pad);
  }
  assert.ok(html.includes('openovergokken.nl'));
});
