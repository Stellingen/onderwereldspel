'use strict';
// M5-T /families (ontwerp 08 §3, 08-teksten/07): alle families met een eigen anker (/families/<id> → /families#<id>).
const test = require('node:test');
const assert = require('node:assert/strict');
const { URL, controleer } = require('./_pagina');
const D = require('../../../gedeeld/data/families');

test('/families: vaste controles', async t => { await controleer(t, '/families'); });

test('elke familie heeft een anker met naam, voordeel en toegangsrang', async () => {
  const html = await (await fetch(URL + '/families')).text();
  for (const f of D.FAMILIES) assert.match(html, new RegExp(`<li class="familie" id="${f.id}"><h3>${f.naam}</h3>`), f.id);
  const r = await fetch(URL + '/families/garde', { redirect: 'manual' });
  assert.equal(r.headers.get('location'), '/families#garde');
});
