'use strict';
// M5-T /pixelstad (ontwerp 08 §3, 08-teksten/04, STIJL §2): lidbalk bovenaan, drie echte beelden uit de stad.
const test = require('node:test');
const assert = require('node:assert/strict');
const { URL, controleer } = require('./_pagina');

test('/pixelstad: vaste controles', async t => { await controleer(t, '/pixelstad'); });

test('lidbalk in het openingsbeeld, drie telefoonkaders met de camerastanden als onderschrift', async () => {
  const html = await (await fetch(URL + '/pixelstad')).text();
  assert.match(html, /<section class="banner"[\s\S]*?<div class="lidbalk" role="note">/);
  assert.equal((html.match(/<figure class="telefoon/g) || []).length, 3);
  for (const o of ['Van boven', 'Achter je personage', 'Door je eigen ogen']) assert.ok(html.includes(`<figcaption>${o}</figcaption>`), o);
  for (const m of html.matchAll(/<img src="([^"]+)"/g)) assert.equal((await fetch(URL + m[1].replace(/&amp;/g, '&'))).status, 200, m[1]);
});
