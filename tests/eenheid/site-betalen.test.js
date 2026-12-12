'use strict';
// A2-8, besluit eigenaar 12 dec: /lidmaatschap is eerlijk in beide standen van betalen.
//   - Uit (OW_BETAAL=uit, de standaard): prijzen, voordelen en de proefweek, één zin "Lid worden kan binnenkort.", geen
//     koopknop en niets over afrekenen, opzeggen, herroepen, overstappen of een abonnement; ook niet in titel, beschrijving
//     en voet.
//   - Aan (nep of mollie): de volledige tekst met Word VIP en Word High roller.
//   - In beide: de Pixelstad is geen voordeel (niet in kaart of tabel), alleen de datum waarop hij opent.
// Rendert de site in dit proces met een nagemaakte app (geen server, geen database).
const test = require('node:test');
const assert = require('node:assert/strict');

const LID = require('../../gedeeld/regels/lid');
const site = require('../../server/routes/site');

function bouw(aan) {
  const app = { get() {}, post() {}, use() {}, all() {}, head() {} };
  const ctx = { config: { productie: false }, log: { info() {}, fout() {}, let() {} }, betaal: { aan } };
  site(app, ctx);
  assert.ok(ctx.site, 'site gebouwd');
  return pad => ctx.site.paginas.get(pad).ruw.toString();
}
const zichtbaar = html => html.replace(/\u00a0|&nbsp;|&#160;/g, ' ').replace(/<style>[\s\S]*?<\/style>/, '').replace(/<script[\s\S]*?<\/script>/g, '');
const main = html => html.slice(html.indexOf('<main'), html.indexOf('</main>'));
const voet = html => html.slice(html.lastIndexOf('<footer'));

const datum = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', timeZone: 'Europe/Amsterdam' }).format(LID.STAD_OPENT);

test('betalen uit: prijzen en voordelen, één zin dat lid worden binnenkort kan, geen belofte over afrekenen of opzeggen', () => {
  const pagina = bouw(false);
  const html = zichtbaar(pagina('/lidmaatschap'));
  const m = main(html);
  const euro = c => '€ ' + (c / 100).toFixed(2).replace('.', ',');
  assert.ok(m.includes(euro(LID.prijs.vip.maand)) && m.includes(euro(LID.prijs.hr.maand)), 'prijzen');
  assert.equal((m.match(/Lid worden kan binnenkort\./g) || []).length, 1, 'één zin');
  assert.doesNotMatch(m, /Word VIP|Word High roller|account#lidmaatschap/, 'geen koopknop');
  assert.doesNotMatch(m, /[Oo]pzeg|[Hh]erroep|abonnement|betaalmethode|[Oo]verstappen|afschrijv|loopt .* door/, 'geen belofte over betalen');
  assert.match(m, /Probeer High roller een week/, 'de proefweek kan zonder betalen');
  assert.doesNotMatch(m, /tenzij je zelf lid wordt/);
  // titel, beschrijving en voet
  const kop = html.slice(0, html.indexOf('<body'));
  assert.doesNotMatch(kop.match(/<meta name="description" content="([^"]+)"/)[1], /betaal|opzeg|herroep/i);
  for (const pad of ['/lidmaatschap', '/', '/hulp']) assert.doesNotMatch(voet(zichtbaar(pagina(pad))), /Lidmaatschap opzeggen/, pad);
});

test('betalen aan: de volledige tekst met de koopknoppen, opzeggen en herroepen', () => {
  const pagina = bouw(true);
  const html = zichtbaar(pagina('/lidmaatschap'));
  const m = main(html);
  assert.match(m, /Word VIP/);
  assert.match(m, /Word High roller/);
  assert.match(m, /id="opzeggen"/);
  assert.match(m, /id="herroepen"/);
  assert.doesNotMatch(m, /Lid worden kan binnenkort/);
  assert.match(voet(html), /Lidmaatschap opzeggen/);
});

test('in beide standen: de Pixelstad is geen voordeel, alleen de datum waarop hij opent', () => {
  for (const aan of [false, true]) {
    const m = main(zichtbaar(bouw(aan)('/lidmaatschap')));
    for (const lijst of m.match(/<ul class="kaart__lijst">[\s\S]*?<\/ul>/g)) assert.doesNotMatch(lijst, /Pixelstad/, `kaart, betalen ${aan}`);
    const tabel = m.match(/<table class="tabel tabel--lid">[\s\S]*?<\/table>/)[0];
    assert.doesNotMatch(tabel, /Pixelstad/, `tabel, betalen ${aan}`);
    assert.equal((m.match(/Pixelstad/g) || []).length, 1, `één keer, betalen ${aan}`);
    assert.match(m, new RegExp(`De Pixelstad opent op ${datum}\\.`));
  }
});
