'use strict';
// M5-T / (08-teksten/01, STIJL §2): het openingsbeeld over de volle breedte en echte schermen in telefoonkaders.
const test = require('node:test');
const assert = require('node:assert/strict');
const { URL, controleer } = require('./_pagina');

test('/: vaste controles (≤ 8 verzoeken en ≤ 120 KB tot load)', async t => { await controleer(t, '/'); });

test('openingsbeeld inline in de banner, "Zo ziet het eruit" met twee echte schermen, site alleen donker', async () => {
  const html = await (await fetch(URL + '/')).text();
  assert.match(html, /<section class="banner"[^>]*><div class="banner__beeld" aria-hidden="true"><svg/);
  assert.equal((html.match(/<figure class="telefoon/g) || []).length, 2);
  assert.match(html, /<meta name="color-scheme" content="dark">/);
  assert.doesNotMatch(html.match(/<style>([\s\S]*?)<\/style>/)[1], /prefers-color-scheme:light/);
});
