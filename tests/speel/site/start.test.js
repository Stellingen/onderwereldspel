'use strict';
// M5-T / (08-teksten/01, STIJL §2): het openingsbeeld over de volle breedte en echte schermen in telefoonkaders.
const test = require('node:test');
const assert = require('node:assert/strict');
const { URL, controleer } = require('./_pagina');

test('/: vaste controles (≤ 8 verzoeken en ≤ 120 KB tot load)', async t => { await controleer(t, '/'); });

test('openingsbeeld met cijfers, vijf banden, drie echte schermen, site alleen donker', async () => {
  const html = await (await fetch(URL + '/')).text();
  // de vijf lagen van M5-04 uit één bestand (start-lagen.svg#lucht … #regen)
  const lagen = [...html.matchAll(/<img class="laag laag--(\d)" src="(\/site\/beeld\/start-lagen\.svg\?v=[0-9a-f]{10})#([a-z]+)"/g)];
  assert.deepEqual(lagen.map(m => m[3]), ['lucht', 'verte', 'grachten', 'brug', 'regen']);
  assert.equal((await fetch(URL + lagen[0][2])).status, 200);
  // zes brede banden in plaats van tegels, elk met het sfeerbeeld van zijn tab; drie scherpe schermen bij "Zo ziet het eruit"
  assert.equal((html.match(/<section class="band /g) || []).length, 5, 'vijf banden: de Pixelstad staat niet meer op de site');
  assert.doesNotMatch(html, /\/pixelstad|stad-(boven|achter|ogen)\.webp|tab-pixelstad/);
  assert.doesNotMatch(html, /<ul class="tegels">/);
  for (const m of html.matchAll(/<img class="band__beeld" src="([^"]+)"/g)) assert.equal((await fetch(URL + m[1])).status, 200, m[1]);
  const zo = html.slice(html.indexOf('id="zo-ziet-het-eruit"'), html.indexOf('id="beginnen"'));
  assert.equal((zo.match(/<figure class="telefoon/g) || []).length, 3);
  assert.equal((zo.match(/<figcaption>/g) || []).length, 3);
  // de cijfers staan in het openingsbeeld
  assert.match(html.slice(0, html.indexOf('</section>')), /<ul class="feiten feiten--banner">/);
  assert.match(html, /<meta name="color-scheme" content="dark">/);
  assert.doesNotMatch(html.match(/<style>([\s\S]*?)<\/style>/)[1], /prefers-color-scheme:light/);
});
