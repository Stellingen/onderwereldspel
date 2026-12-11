'use strict';
// M5-T /klussen (ontwerp 08 §3, 08-teksten/03): alle klussen per rang uit gedeeld/regels/misdaden.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const { URL, controleer } = require('./_pagina');
const M = require('../../../gedeeld/regels/misdaden');

test('/klussen: vaste controles', async t => { await controleer(t, '/klussen'); });

test('elke klus staat erin, per rang een uitklapper, de eerste open; geen kans-kolom', async () => {
  const html = await (await fetch(URL + '/klussen')).text();
  for (const k of M.KLUSSEN) assert.ok(html.includes(k.naam.replace(/&/g, '&amp;')), k.naam);
  assert.equal((html.match(/<details class="rang"/g) || []).length, 20);
  assert.equal((html.match(/<details class="rang" open/g) || []).length, 1);
  assert.match(html, /id="alle"/);
  assert.doesNotMatch(html, /<th scope="col">Kans/);
});
