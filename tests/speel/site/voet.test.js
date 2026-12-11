'use strict';
// M5-08: de pagina’s uit de voet (contact als tekst, spelregels, privacy, voorwaarden, cookies, toegankelijkheid, nieuws).
// Geen link in de voet geeft een foutpagina; elk juridisch concept heeft bovenaan het kader voor de jurist; open punten
// blijven open (nooit verzonnen bedrijfsgegevens).
const test = require('node:test');
const assert = require('node:assert/strict');
const { URL, haal, controleer } = require('./_pagina');
const SITE = require('../../../server/routes/site');
const F = require('../../../gedeeld/site/feiten');

for (const p of SITE.VOET) test(`${p.pad}: vaste controles`, async t => { await controleer(t, p.pad); });

test('elke link in de voet geeft 200 (of 301), behalve /account van M5-03', async () => {
  const { html } = await haal('/');
  const voet = html.slice(html.indexOf('<footer'));
  const links = [...voet.matchAll(/<a href="(\/[^"#]*)/g)].map(m => m[1]);
  assert.ok(links.length >= 13);
  const fout = [];
  for (const l of new Set(links)) {
    if (/^\/account/.test(l)) continue;                    // Mijn account (M5-03) heeft de database nodig; die test M5-03
    const r = await fetch(URL + l, { redirect: 'manual' });
    if (![200, 301].includes(r.status)) fout.push(`${l} ${r.status}`);
  }
  assert.deepEqual(fout, []);
});

test('concepten: het kader voor de jurist staat bovenaan; geen open punt is ingevuld', async () => {
  for (const pad of ['/privacy', '/voorwaarden', '/spelregels']) {
    const { html } = await haal(pad);
    const main = html.slice(html.indexOf('<main'));
    assert.match(main, /class="banner__label concept" role="note">[^]*?Dit is een concept\. Een jurist loopt deze tekst na[^]*?<h1 /, pad);
  }
  // bedrijfsgegevens blijven open punten: geen KvK-nummer of adres op de pagina’s
  for (const pad of ['/privacy', '/voorwaarden', '/contact']) {
    const { html } = await haal(pad);
    assert.doesNotMatch(html, /KvK \d|btw NL/, pad);
  }
  assert.equal(F.soortVan('bedrijf_kvk'), 'open');
});

test('spelregels genummerd over de koppen heen; nieuws linkt naar elk bericht', async () => {
  const { html } = await haal('/spelregels');
  const nrs = [...html.matchAll(/<li value="(\d+)">/g)].map(m => +m[1]);
  assert.ok(nrs.length >= 7 && nrs.every((n, i) => i === 0 || n > nrs[i - 1]), nrs.join(','));
  assert.ok(nrs.includes(9));
  const nieuws = (await haal('/nieuws')).html;
  for (const p of SITE.VOET.filter(x => x.slug)) {
    assert.ok(nieuws.includes(`href="${p.pad}"`), p.pad);
    assert.equal((await haal(p.pad)).status, 200);
  }
});
