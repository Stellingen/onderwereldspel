'use strict';
// M5-T /verhaalmodus (ontwerp 08 §3, 08-teksten/05): beschrijft De Bezorger; het verhaal zelf wordt niet geladen.
const test = require('node:test');
const assert = require('node:assert/strict');
const { URL, controleer } = require('./_pagina');

test('/verhaalmodus: vaste controles (ook: geen verzoek naar /js/, /css/ of /stad/ van het verhaal)', async t => {
  await controleer(t, '/verhaalmodus');
});

test('de knop gaat via registreren naar /verhaal, ingelogd meteen; label boven de kop', async () => {
  const html = await (await fetch(URL + '/verhaalmodus')).text();
  assert.ok(html.includes('href="/registreren?verder=%2Fverhaal" data-uit'));
  assert.ok(html.includes('href="/verhaal" data-in hidden'));
  assert.match(html, /<p class="banner__label">Een verhaal in Onderwereld<\/p><h1 id="h1">De Bezorger<\/h1>/);
});
