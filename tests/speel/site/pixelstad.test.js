'use strict';
// De Pixelstad staat niet meer op de site (besluit eigenaar 12 december, docs/revamp/bouw/STIJL.md onderaan): geen tab, geen
// band, geen beeld. /pixelstad stuurt tijdelijk (302) door naar /spel, zodat het adres terug kan komen als de stad opent.
const test = require('node:test');
const assert = require('node:assert/strict');
const { URL, haal } = require('./_pagina');
const SITE = require('../../../server/routes/site');

test('/pixelstad: 302 naar /spel, ook met hoofdletters of een slash aan het eind', async () => {
  for (const pad of ['/pixelstad', '/Pixelstad', '/pixelstad/']) {
    const { status, r } = await haal(pad);
    assert.equal(status, 302, pad);
    assert.equal(new globalThis.URL(r.headers.get('location'), URL).pathname, '/spel', pad);
  }
});

test('geen tab, link of beeld van de stad op de pagina’s van de site', async () => {
  assert.ok(!SITE.TABS.some(t => t.naam === 'pixelstad'));
  for (const p of SITE.ALLE) {
    const { html } = await haal(p.pad);
    assert.doesNotMatch(html, /href="\/pixelstad|tab-pixelstad|stad-(boven|achter|ogen)\.webp/, p.pad);
  }
});
