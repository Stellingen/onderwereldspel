'use strict';
// M5-T /spel (ontwerp 08 §3, 08-teksten/02): zes uitlegblokken, de rangen als rail, ankers voor /rangen en /training.
const test = require('node:test');
const assert = require('node:assert/strict');
const { URL, controleer } = require('./_pagina');
const RANG = require('../../../gedeeld/regels/rangen');

test('/spel: vaste controles', async t => { await controleer(t, '/spel'); });

test('ankers, de rail met alle rangen en een echt spelbeeld', async () => {
  const html = await (await fetch(URL + '/spel')).text();
  for (const id of ['rangen', 'training', 'begin', 'energie']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.equal((html.match(/<span class="rail__nr"/g) || []).length, RANG.RANGEN.length);
  assert.ok(html.includes('href="/registreren?verder=%2Fspel"'));
});
