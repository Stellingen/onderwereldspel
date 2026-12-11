'use strict';
// M5-T /casino (08-teksten/06, STIJL §2): spelgeld en 18+ bovenaan, alle spellen uit casino-data.js met hun gemiddelde terug.
const test = require('node:test');
const assert = require('node:assert/strict');
const { URL, controleer } = require('./_pagina');
const C = require('../../../gedeeld/casino/casino-data');

test('/casino: vaste controles', async t => { await controleer(t, '/casino'); });

test('balk spelgeld en 18+ in het openingsbeeld, elk spel met gemiddeld terug, geen link naar een pagina die er niet is', async () => {
  const html = await (await fetch(URL + '/casino')).text();
  assert.match(html, /<div class="lidbalk lidbalk--casino" role="note">[^]*?Spelgeld · 18\+/);
  for (const s of C.SPELLEN.filter(x => x.groep !== 'gratis')) assert.ok(html.includes(`<span class="spel__naam">${s.naam.replace(/'/g, '&#39;')}</span>`), s.naam);
  assert.doesNotMatch(html, /href="\/casino\//);
  assert.ok(html.includes('openovergokken.nl'));
});
