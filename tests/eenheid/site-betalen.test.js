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

// /hulp (ook de FAQPage-gegevens), /contact, het nieuws en de voet volgen dezelfde stand
const BETAALVRAGEN = ['opzeggen', 'herroepen', 'opzeggen-spullen', 'betaald-geen-lid', 'betaalbewijs', 'overstappen', 'jonger-dan-18', 'cadeau'];
const faq = html => {
  const m = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(x => JSON.parse(x[1]))
    .flatMap(x => [].concat(x)).find(x => x['@type'] === 'FAQPage');
  return m ? m.mainEntity.map(q => q.name + ' ' + q.acceptedAnswer.text).join('\n') : '';
};
const BELOFTE = /[Oo]pzeg|[Hh]erroep|betaalbewijs|[Ii]k heb betaald|[Ss]tap over|[Kk]an ik lid worden|cadeau|Je kunt nu lid worden|Lid worden kan binnenkort/;

test('betalen uit: /hulp, FAQPage, /contact en nieuws zonder vragen of beloften over afrekenen, opzeggen of herroepen', () => {
  const pagina = bouw(false);
  const ruw = pagina('/hulp');
  const m = main(zichtbaar(ruw));
  for (const id of BETAALVRAGEN) assert.doesNotMatch(m, new RegExp(`id="${id}"`), id);
  assert.match(m, /id="winnen-betalen"/, 'vragen over eerlijk spel blijven');
  assert.match(m, /id="proefweek"/, 'de proefweek kan zonder betalen');
  assert.match(m, /Lid worden kan binnenkort\./, 'Kost het iets? zegt dat lid worden binnenkort kan');
  assert.doesNotMatch(m.replace(/Lid worden kan binnenkort\./g, ''), BELOFTE);
  const f = faq(ruw);
  assert.ok(f.length > 0, 'FAQPage staat er');
  assert.doesNotMatch(f.replace(/Lid worden kan binnenkort\./g, ''), BELOFTE, 'FAQPage');
  assert.doesNotMatch(ruw.match(/<meta name="description" content="([^"]+)"/)[1], /betal|opzeg/i);
  assert.doesNotMatch(main(zichtbaar(pagina('/contact'))), /[Oo]pzeg|[Hh]erroep/, '/contact');
  assert.doesNotMatch(main(zichtbaar(pagina('/nieuws/onderwereld-is-terug'))), /Je kunt nu lid worden/, 'nieuws');
  assert.doesNotMatch(main(zichtbaar(pagina('/'))), /[Oo]pzeggen kan altijd|Word VIP/, 'start');
});

test('betalen aan: /hulp en FAQPage met alle vragen, /contact met opzeggen en herroepen, het nieuws met lid worden', () => {
  const pagina = bouw(true);
  const ruw = pagina('/hulp');
  const m = main(zichtbaar(ruw));
  // cadeau heeft nog een open punt van de eigenaar en valt buiten productie weg, ook met betalen aan
  for (const id of BETAALVRAGEN.filter(x => x !== 'cadeau')) assert.match(m, new RegExp(`id="${id}"`), id);
  assert.match(faq(ruw), /Hoe zeg ik op\?/);
  assert.match(main(zichtbaar(pagina('/contact'))), /Lidmaatschap opzeggen/);
  assert.match(main(zichtbaar(pagina('/nieuws/onderwereld-is-terug'))), /Je kunt nu lid worden/);
});
