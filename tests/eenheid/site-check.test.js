'use strict';
// M5-01: de siteteksten (gedeeld/site/), de feiten en de controle (scripts/site-check.js).
// - site-check geeft 0 fouten en 0 waarschuwingen op gedeeld/site/;
// - elke plaatshouder bestaat (feit, open punt of vrije waarde); feiten komen uit de regels van het spel;
// - de verplichte aanpassingen: verzonnen namen in 04-pixelstad, geen puntkomma in de hulp, geen [[...]];
// - 57 hulpvragen in acht groepen, zoeken werkt;
// - de controle vindt echte fouten (in bron en in gerenderde html).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const R = require('../../gedeeld/teksten/regels.js');
const T = require('../../gedeeld/site/teksten.js');
const F = require('../../gedeeld/site/feiten.js');
const H = require('../../gedeeld/site/hulp-data.js');
const LID = require('../../gedeeld/regels/lid.js');
const RANG = require('../../gedeeld/regels/rangen.js');
const E = require('../../gedeeld/regels/eenheden.js');
const M = require('../../gedeeld/regels/misdaden.js');
const C = require('../../scripts/site-check.js');

const WORTEL = path.join(__dirname, '..', '..');
const BRON = fs.readdirSync(path.join(WORTEL, 'gedeeld/site/teksten')).map(f => fs.readFileSync(path.join(WORTEL, 'gedeeld/site/teksten', f), 'utf8'));
const tekstVan = src => src.split('\n').filter(r => !/^\s*\/\//.test(r)).join('\n');   // zonder commentaar

test('site-check: 0 fouten en 0 waarschuwingen op gedeeld/site', async () => {
  const uit = await C.draai([]);
  assert.deepEqual(uit.fouten.map(v => `${v.waar} [${v.regel}] ${v.stuk}`), []);
  assert.deepEqual(uit.waarsch.map(v => `${v.waar} [${v.regel}] ${v.stuk}`), []);
  assert.equal(uit.code, 0);
  assert.ok(uit.teksten > 1300, `alle teksten gelezen (${uit.teksten})`);
});

test('alle 20 tekstbestanden zijn er en elke tekst is bereikbaar', () => {
  assert.equal(Object.keys(T.PAGINAS).length, 20, '19 uit 08-teksten plus 06b, de pagina’s per casinospel (M5-09)');
  for (const naam of Object.keys(T.PAGINAS)) assert.ok(T.pagina(naam));
  assert.equal(T.tekst('start.banner.kop'), 'Gratis misdaadspel in je browser');
  assert.equal(T.tekst('kader.kop.ondertitel'), 'Een Nederlands misdaadspel');
  assert.throws(() => T.tekst('start.bestaat.niet'), /onbekende tekst/);
  assert.equal(T.alsTekst('**Vet** en [een link](/hulp) en [Knop]'), 'Vet en een link en Knop');
  assert.equal(T.alsHtml('**a** [b](/c) <d>'), '<strong>a</strong> <a href="/c">b</a> &lt;d&gt;');
});

test('elke plaatshouder in de teksten bestaat: feit, open punt of vrije waarde', () => {
  const onbekend = new Set();
  for (const s of BRON.map(tekstVan).concat(H.VRAGEN.map(v => v.vraag + v.antwoord))) {
    for (const k of F.plaatshouders(s)) if (!F.soortVan(k)) onbekend.add(k);
  }
  assert.deepEqual([...onbekend], []);
  for (const s of BRON.map(tekstVan)) assert.doesNotMatch(s, /\[\[|\]\]/, 'geen [[...]] meer in de teksten');
});

test('feiten komen uit de regels van het spel en veranderen mee', () => {
  const f = F.feiten();
  assert.equal(f.startgeld, R.bedrag(E.STARTGELD_CENT / 100));
  assert.equal(f.rang_eerste, RANG.RANGEN[0].naam);
  assert.equal(f.rang_laatste, RANG.RANGEN[RANG.RANGEN.length - 1].naam);
  assert.equal(f.aantal_klussen, String(M.KLUSSEN.length));
  assert.equal(f.prijs_vip, R.bedrag(LID.prijs.vip.maand / 100));
  assert.equal(f.prijs_hr, R.bedrag(LID.prijs.hr.maand / 100));
  assert.equal(f.rang_proef, RANG.RANGEN[LID.proef.rang].naam);
  // de tabel op /lidmaatschap: uit LID, niet de oude getallen uit de tekst (outfits 1/3/6 was fout, FEITEN zegt 2/4/6)
  for (const t of LID.tiers) {
    assert.equal(f[`outfits_${t}`], String(LID.outfits[t]));
    assert.equal(f[`energie_uur_${t}`], String(LID.energiePerUur[t]));
  }
  // de lijn (besluit eigenaar 19 dec): 100 / 120 / 140%, wachttijden ÷ 1,2 = 17% korter
  assert.equal(f.lijn_vip, '120%');
  assert.equal(f.lijn_hr, '140%');
  assert.equal(f.wacht_vip_korter, '17%');
  assert.equal(f.stadsdeel_utr, 'Werfstad');
  // elk feit heeft een bron en een waarde zonder undefined of NaN
  for (const [k, x] of Object.entries(F.overzicht())) {
    assert.ok(x.bron, `${k} heeft een bron`);
    if (x.status !== 'open') assert.doesNotMatch(String(x.waarde), /undefined|NaN|^$/, k);
  }
});

test('vul: onbekend en leeg is een fout, een open punt valt weg of faalt', () => {
  const f = F.feiten();
  assert.equal(F.vul('Je begint met {startgeld}.', f), `Je begint met ${f.startgeld}.`);
  assert.throws(() => F.vul('{bestaat_niet}', f), /geen waarde/);
  assert.throws(() => F.vul('{naam}', f), /geen waarde/, 'een vrije waarde moet de pagina zelf geven');
  assert.equal(F.vul('{naam}', Object.assign({ naam: 'Sjaak' }, f)), 'Sjaak');
  assert.equal(F.vul('© {bedrijf_naam}', f), null);
  assert.throws(() => F.vul('© {bedrijf_naam}', f, { open: 'fout' }), /open punt \{bedrijf_naam\} \(eigenaar/);
  assert.throws(() => F.vul('[[EIGENAAR: iets]]', f), /open punt/);
});

test('04-pixelstad: verzonnen namen uit FEITEN §7.3, geen echte', () => {
  const p = T.pagina('pixelstad');
  const alle = JSON.stringify(p);
  for (const echt of ['Domtoren', 'Grachtengordel', 'Domstad', 'Maashaven']) assert.ok(!alle.includes(echt), echt);
  const f = F.feiten();
  const delen = p.een_stad_uit_drie_delen.blokken[0].tekst.map(t => F.vul(t, f));
  assert.match(delen[1], /^\*\*Grachtenring\*\* lijkt op Amsterdam/);
  assert.match(delen[2], /^\*\*Werfstad\*\* lijkt op Utrecht, met werven langs de gracht en De Wachter boven alles uit\./);
  assert.match(delen[3], /^\*\*Maasoever\*\* lijkt op Rotterdam/);
  const alt = p.voor_zoekmachines.blokken.find(b => b.alt).alt;
  assert.match(F.vul(alt, f), /De Wachter in het midden/);
});

test('hulp: 57 vragen in acht groepen, zonder puntkomma, en zoeken werkt', () => {
  assert.equal(H.VRAGEN.length, 57);
  assert.equal(H.GROEPEN.length, 8);
  const per = id => H.inGroep(id).length;
  assert.deepEqual(H.GROEPEN.map(g => per(g.id)), [8, 8, 7, 10, 11, 4, 5, 4]);
  for (const v of H.VRAGEN) {
    assert.match(v.vraag, /\?$/, v.id);
    assert.doesNotMatch(v.antwoord, /;/, v.id);
  }
  assert.match(H.vraag('herstelcode').antwoord, /Toegang\. Dan werkt de oude niet meer\./);
  assert.match(H.vraag('verbannen').antwoord, /mag niet\. Dat sluiten we ook\./);
  assert.equal(H.VRAGEN.filter(v => v.top).length, 6);
  assert.equal(H.zoek('wachtwoord')[0].id, 'wachtwoord-vergeten');
  assert.equal(H.zoek('wachtwoort')[0].id, 'wachtwoord-vergeten', 'één letter verschil vindt het ook');
  assert.ok(H.zoek('wachtwoord').length <= 8);
  assert.deepEqual(H.zoek('   '), []);
});

test('site-check vindt fouten in gerenderde html', () => {
  const html = `<!doctype html><html><head><title>Een titel die veel te lang is voor een zoekmachine, echt veel te lang dus</title>
    <meta name="description" content="Kort."></head><body><main><h1>Klaar om te spelen?</h1>
    <p>Speel nu - het is gratis!</p><p>Je begint met {startgeld}.</p><p>Het kost €5.</p><img alt="Vip kaart"></main></body></html>`;
  const regels = C.controleerHtml(html, 'proef').vondsten.map(v => v.regel);
  for (const r of ['titel', 'beschrijving', 'kop', 'streepje', 'uitroepteken', 'plaatshouder', 'euro', 'schrijfwijze']) assert.ok(regels.includes(r), r);
});

test('site-check vindt fouten in de bron (via een tijdelijke tekst)', () => {
  // dezelfde regels als de bron: controleer() met de context die site-check meegeeft
  const vond = R.controleer('Dit is een upgrade; koop nu!', { soort: 'site' }).map(v => v.regel);
  for (const r of ['woord', 'zinsdeel', 'uitroepteken', 'puntkomma']) assert.ok(vond.includes(r), r);
});

test('--tekst geeft alle teksten als platte tekst met de feiten ingevuld', () => {
  const t = C.alsPlatteTekst();
  assert.ok(t.includes(`start.banner.tekst: Je begint met ${F.feiten().startgeld} onder een brug`));
  assert.match(t, /\(open punt\)/);
});
