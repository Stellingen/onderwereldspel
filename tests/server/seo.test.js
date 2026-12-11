'use strict';
// M5-09: vindbaarheid op de testserver (OW_TEST_URL) en robots.txt in productie op een eigen kleine app.
// Titel, beschrijving, canonical, Open Graph met het deelbeeld van de tab, Twitter-kaart, hreflang nl, JSON-LD (WebSite en
// VideoGame op /, BreadcrumbList elders, FAQPage op /hulp zolang FAQ_AAN), sitemap.xml, robots.txt, 404 en 410 in de stijl
// van de site, de twaalf pagina’s /casino/<spel> en de Pixelstad die niet meer op de site staat.
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { URL } = require('../hulp/omgeving');
const SITE = require('../../server/routes/site');
const SEO = require('../../server/lib/seo');
const C = require('../../gedeeld/casino/casino-data');
const LID = require('../../gedeeld/regels/lid');
const H = require('../../gedeeld/site/hulp-data');
const CS = require('../../scripts/site-check');

const haal = (pad, opt = {}) => fetch(URL + pad, Object.assign({ redirect: 'manual' }, opt));
const meta = (t, sleutel) => (t.match(new RegExp(`<meta (?:property|name)="${sleutel.replace(/[:.]/g, '\\$&')}" content="([^"]*)">`)) || [])[1];
const ld = t => [...t.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));

const html = {};
test.before(async () => {
  for (const p of SITE.ALLE) html[p.pad] = await (await haal(p.pad)).text();
});

test('elke pagina: eigen titel en beschrijving, canonical, Open Graph met deelbeeld, Twitter-kaart en hreflang nl', async () => {
  const titels = new Set(), beschr = new Set(), beelden = new Set();
  for (const p of SITE.ALLE) {
    const t = html[p.pad];
    const titel = t.match(/<title>([^<]+)<\/title>/)[1];
    titels.add(titel); beschr.add(meta(t, 'description'));
    assert.equal(meta(t, 'og:title'), titel, p.pad);
    assert.match(t, new RegExp(`<link rel="canonical" href="[^"]*${p.pad}">`), p.pad);
    assert.equal(meta(t, 'og:url'), t.match(/<link rel="canonical" href="([^"]+)">/)[1], `${p.pad}: og:url = canonical`);
    assert.match(meta(t, 'og:image'), /\/site\/beeld\/og\/og-[a-z]+\.jpg\?v=[0-9a-f]{10}$/, p.pad);
    assert.equal(meta(t, 'og:image:width'), '1200'); assert.equal(meta(t, 'og:image:height'), '630');
    assert.ok(meta(t, 'og:image:alt'), `${p.pad}: alt bij het deelbeeld`);
    assert.equal(meta(t, 'twitter:card'), 'summary_large_image');
    assert.equal(meta(t, 'twitter:image'), meta(t, 'og:image'));
    assert.match(t, /<link rel="alternate" hreflang="nl" href="[^"]+">/);
    if (p.tab) assert.ok(meta(t, 'og:image').includes(`og-${p.tab}.jpg`), `${p.pad}: deelbeeld van de tab ${p.tab}`);
    beelden.add(meta(t, 'og:image').replace(/^https?:\/\/[^/]+/, ''));
    assert.equal(meta(t, 'og:type'), p.slug ? 'article' : 'website', p.pad);
  }
  assert.equal(titels.size, SITE.ALLE.length, 'titels uniek');
  assert.equal(beschr.size, SITE.ALLE.length, 'beschrijvingen uniek');
  for (const b of beelden) {
    const r = await haal(b);
    assert.equal(r.status, 200, b);
    assert.equal(r.headers.get('content-type'), 'image/jpeg');
    assert.equal(r.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  }
});

test('JSON-LD: WebSite en VideoGame op /, BreadcrumbList op elke andere pagina, nooit een beoordeling', () => {
  const start = ld(html['/']);
  assert.deepEqual(start.map(x => x['@type']), ['WebSite', 'VideoGame']);
  const spel = start[1];
  assert.equal(spel.inLanguage, 'nl');
  assert.equal(spel.offers.length, 3);
  for (const [i, t] of LID.tiers.entries()) {
    const verwacht = t === 'gratis' ? '0.00' : (LID.prijs[t].maand / 100).toFixed(2);
    assert.equal(spel.offers[i].price, verwacht, t);
    if (t !== 'gratis') assert.equal(spel.offers[i].priceSpecification.billingDuration, 'P1M');
  }
  for (const p of SITE.ALLE.filter(x => x.pad !== '/')) {
    const lijst = ld(html[p.pad]).find(x => x['@type'] === 'BreadcrumbList');
    assert.ok(lijst, `${p.pad}: BreadcrumbList`);
    const items = lijst.itemListElement;
    assert.equal(items[0].name, 'Onderwereld');
    assert.ok(items[items.length - 1].item.endsWith(p.pad), `${p.pad}: laatste kruimel`);
    if (p.view === 'casino-spel') assert.deepEqual(items.map(x => x.name).slice(1, 2), ['Casino']);
  }
  for (const t of Object.values(html)) assert.doesNotMatch(t, /aggregateRating|"review"|ratingValue/);
});

test('FAQPage op /hulp (alleen zolang FAQ_AAN, zie overleg site.md)', () => {
  const faq = ld(html['/hulp']).find(x => x['@type'] === 'FAQPage');
  if (!SEO.FAQ_AAN) return assert.equal(faq, undefined);
  assert.ok(faq.mainEntity.length >= H.VRAGEN.length - 5, 'de hulpvragen staan erin');
  for (const v of faq.mainEntity) { assert.ok(v.name && v.acceptedAnswer.text); assert.doesNotMatch(v.acceptedAnswer.text, /\{|\*\*|\]\(/); }
  for (const p of SITE.ALLE.filter(x => x.pad !== '/hulp')) assert.ok(!ld(html[p.pad]).some(x => x['@type'] === 'FAQPage'), p.pad);
});

test('sitemap.xml: elke indexeerbare pagina één keer, geen spel, account of Pixelstad', async () => {
  const r = await haal('/sitemap.xml');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /^application\/xml/);
  const locs = [...(await r.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new globalThis.URL(m[1]).pathname);
  assert.deepEqual(locs.slice().sort(), SITE.ALLE.filter(p => p.index).map(p => p.pad).sort());
  for (const p of locs) assert.doesNotMatch(p, /^\/(game|stad|verhaal$|beheer|api|account|pixelstad)/);
  for (const s of C.SPELLEN) assert.ok(locs.some(l => l.startsWith('/casino/') && l !== '/casino'), s.id);
});

test('robots.txt: buiten productie alles dicht; in productie spel, account, beheer en api uitgesloten met de sitemap', async () => {
  const r = await haal('/robots.txt');
  assert.equal(await r.text(), 'User-agent: *\nDisallow: /\n');
  const app = express();
  SEO.routes(app, {}, { klaar: () => null, ALLE: SITE.ALLE, siteUrl: 'https://voorbeeld.nl', productie: true });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(ok => server.once('listening', ok));
  try {
    const t = await (await fetch(`http://127.0.0.1:${server.address().port}/robots.txt`)).text();
    for (const d of ['/game', '/stad', '/verhaal$', '/verhaal/', '/beheer', '/api/', '/account']) assert.ok(t.includes(`Disallow: ${d}\n`), d);
    assert.doesNotMatch(t, /Disallow: \/\n|Disallow: \/verhaal\n/, 'de site zelf en /verhaalmodus blijven open');
    assert.match(t, /Sitemap: https:\/\/voorbeeld\.nl\/sitemap\.xml/);
    const s = await (await fetch(`http://127.0.0.1:${server.address().port}/sitemap.xml`)).text();
    assert.match(s, /<loc>https:\/\/voorbeeld\.nl\/casino\/blackjack<\/loc>/);
  } finally { server.close(); }
});

test('404 en 410 in de stijl van de site; API en doorverwijzingen blijven zoals ze zijn', async () => {
  for (const [pad, code, kop] of [['/bestaat-niet', 404, 'Doodlopende steeg'], ['/casino/onbekend', 404, 'Doodlopende steeg'],
    ['/casino/kluiskraker', 410, 'Dit is er niet meer']]) {
    const r = await haal(pad, { headers: { Accept: 'text/html' } });
    assert.equal(r.status, code, pad);
    const t = await r.text();
    assert.match(t, /<html lang="nl" data-tab="voet">/, pad);
    assert.match(t, new RegExp(`<h1 id="h1">${kop}</h1>`), pad);
    assert.match(t, /<meta name="robots" content="noindex">/);
    assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
    assert.deepEqual(CS.controleerHtml(t, pad, { kortMag: true }).vondsten, [], `${pad}: site-check`);
  }
  const api = await haal('/api/bestaat-niet');
  assert.equal(api.status, 404);
  assert.match(api.headers.get('content-type'), /json/);
  for (const [van, naar] of [['/casino/mines', '/casino/mijnenveld'], ['/casino/texas-holdem', '/casino/holdem'], ['/casino/zoete-buit', '/casino/suikerbaron']]) {
    const r = await haal(van);
    assert.equal(r.status, 301, van);
    assert.equal(new globalThis.URL(r.headers.get('location'), URL).pathname, naar);
  }
});

test('/casino/<spel>: twaalf pagina’s met cover, eerlijke percentages, spelgeld en 18+, en een knop naar het spel', async () => {
  assert.equal(SITE.CASINO.length, C.SPELLEN.length);
  assert.equal(SITE.CASINO.length, 12);
  const casino = html['/casino'];
  for (const p of SITE.CASINO) {
    const s = C.SPELLEN.find(x => x.id === p.spel);
    const t = html[p.pad];
    assert.ok(casino.includes(`href="${p.pad}"`), `/casino linkt naar ${p.pad}`);
    assert.match(t, /<a class="tab tab--casino" href="\/casino" aria-current="page">/);
    assert.match(t, /<div class="lidbalk lidbalk--casino" role="note">[\s\S]*?Spelgeld · 18\+ · Je kunt hier geen echt geld inzetten, winnen of opnemen\./);
    assert.match(t, /<img class="spelkaart__cover" src="data:image\/svg\+xml,[^"]+" width="320" height="200" alt=""/);
    assert.ok(t.includes(`href="/game/casino/${s.id}"`), `${p.pad}: knop naar het spel`);
    assert.ok(t.includes('Het casino gaat open als je 18 bent'), `${p.pad}: 18+`);
    if (s.groep !== 'gratis') {
      const pct = String(s.rtp / 100).replace('.', ',') + '%';
      assert.ok(t.includes(`<strong>Gemiddeld komt ${pct} van je inzet terug.</strong>`), `${p.pad}: ${pct}`);
    }
    assert.equal((t.match(/<h1[ >]/g) || []).length, 1);
  }
  // getallen in de tabel komen uit casino-data.js
  assert.ok(html['/casino/videopoker'].includes(`${C.v1.videopoker.tabel.royal} tegen 1`));
  assert.ok(html['/casino/roulette'].includes('35 tegen 1'));
});

test('de Pixelstad staat niet op de site (besluit eigenaar 12 december)', async () => {
  for (const [pad, t] of Object.entries(html)) assert.doesNotMatch(t, /href="\/pixelstad|og-pixelstad|tab-pixelstad|stad-(boven|achter|ogen)\.webp/, pad);
  const r = await haal('/pixelstad');
  assert.equal(r.status, 302);
});
