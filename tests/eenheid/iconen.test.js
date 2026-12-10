// Iconen deel 1 en 2 en het woordmerk (BOUWPLAN M1-19 en M2-24; ontwerp 03 §2.4, advies 03-ui/05, advies 08-website/10 §3, besluit D95).
// Draai met: node --test tests/eenheid/iconen.test.js
// Controleert public/klik/src/ui/iconen.svg:
//  - elk symbool heeft een uniek id; iconen heten i-naam en hebben viewBox 0 0 24 24, het merk heet logo-naam;
//  - geen losse kleuren: alleen currentColor, none of een token (var(--naam) met hooguit currentColor als terugval);
//  - geen tekstelementen en geen emoji of tekensymbolen;
//  - kleur en lijn alleen via de klassen ic-l, ic-d, ic-v (en ic-m, ic-mz in het merk), nooit per element;
//  - de lijst van verplichte namen is compleet en er staat niets onbekends in de sprite.
// En de losse merkbestanden in public/icons bestaan. Onderaan een bewust fout voorbeeld: de controle moet elke fout vinden.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SPRITE = path.join(ROOT, 'public', 'klik', 'src', 'ui', 'iconen.svg');
const MERK = ['merk-favicon.svg', 'merk-app.svg'].map(n => path.join(ROOT, 'public', 'icons', n));

// Alle 138 iconen van advies 03-ui/05 §3.5 en ontwerp 03 §2.4: de 63 uit het prototype (deel 1, M1-19; vier hertekend:
// straat, stad, koevoet, tandwiel) en de 75 nieuwe (deel 2, M2-24; de fiets stond al in deel 1). Dobbel is i-casino;
// kluis, stad, koevoet en fiche zijn gedeeld tussen groepen en staan hier één keer. lach en koffer vervangen de tekens in de
// gesprekskeuzes en tellen onder Straat.
const VERPLICHT = {
  hoofdplekken: ['start', 'straat', 'geld', 'casino', 'jij', 'stad', 'boek'],
  toestand: ['energie', 'hart', 'gezocht', 'ster', 'bel', 'klok', 'doel', 'zwartgeld', 'aanzien', 'xp', 'rente', 'pand'],
  geld: ['bank', 'beleggen', 'daling', 'deposito', 'witwassen', 'sleutel', 'zaak', 'munt', 'zak', 'kluis'],
  straat: ['masker', 'boeien', 'auto', 'koevoet', 'vizier', 'handel', 'kans', 'tralies', 'fiets', 'scooter', 'boot',
    'politie', 'rennen', 'pakket', 'telefoon', 'laptop', 'mes', 'pistool', 'geweer', 'vest', 'helm', 'verrekijker',
    'gereedschap', 'tas', 'lach', 'koffer'],
  jij: ['hanger', 'halter', 'familie', 'trofee', 'kroon', 'bed', 'koffie', 'medaille', 'pet', 'bril', 'shirt', 'jas',
    'broek', 'schoen', 'handschoen', 'horloge'],
  casino: ['fiche', 'kaarten', 'rol', 'rad', 'raket', 'diamant', 'vis', 'mijn', 'kraslot', 'snoep', 'gong', 'roulette',
    'schoppen', 'harten', 'ruiten', 'klaveren', 'muntworp', 'beker'],
  site: ['gleufhoed', 'pizzadoos', 'zegelring', 'bekers', 'reddingsboei', 'krant', 'envelop', 'hamer', 'schild', 'deur'],
  interface: ['pijl-l', 'pijl-r', 'pijl-o', 'pijl-b', 'pijl-op', 'pijl-neer', 'kruis', 'vink', 'plus', 'min', 'info', 'slot',
    'slot-open', 'tandwiel', 'zoek', 'menu', 'draai', 'speel', 'pauze', 'snel', 'geluid', 'geluid-uit', 'oog', 'oog-dicht',
    'let-op', 'fout', 'extern', 'delen', 'kopieer', 'filter', 'sorteer', 'meer', 'uitloggen', 'pin'],
  zeldzaamheid: ['stip', 'ruit', 'zeskant', 'ster-vol', 'kroon-klein'],
};
// De site-tabs (ontwerp 03 §9.2) en de namen die de site in elk geval gebruikt.
const SITE_TABS = ['gleufhoed', 'stad', 'pizzadoos', 'koevoet', 'fiche', 'zegelring', 'bekers', 'reddingsboei', 'deur'];
const ICONEN = Object.values(VERPLICHT).flat().map(n => 'i-' + n);
// Merk: woordmerk in twee maten (stenen vanaf 32 px, dichte boog daaronder) en het teken (de O) voor favicon en laadscherm.
const MERKTEKENS = { 'logo-woord': '-2 -80 662 86', 'logo-woord-klein': '-2 -80 662 86', 'logo-teken': '0 0 32 32' };

const KLASSEN_ICOON = new Set(['ic-l', 'ic-d', 'ic-v']);
const KLASSEN_MERK = new Set(['ic-l', 'ic-d', 'ic-v', 'ic-m', 'ic-mz']);
const KLEUR_EIGENSCHAP = /^(fill|stroke|stop-color|flood-color|lighting-color|color)$/i;
const KLEUR_GOED = /^(none|currentcolor|inherit|transparent|var\(--[a-z0-9-]+(\s*,\s*currentcolor)?\))$/i;
const KLEUR_FUNCTIE = /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/i;
// Pijlen, tekensymbolen, dingbats, sterren en alle emoji (ook wat geen Extended_Pictographic is, zoals ✓ en ♠).
const TEKENS = /[←-➿⬀-⯿\u{1F000}-\u{1FAFF}\u{FE0F}]|\p{Extended_Pictographic}/u;

// ---------------------------------------------------------------- lezen

function zonderCommentaar(svg) {
  return svg.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '));
}

function attributen(tag) {
  const uit = {};
  for (const m of tag.matchAll(/([a-zA-Z_:][-\w:.]*)\s*=\s*"([^"]*)"/g)) uit[m[1]] = m[2];
  return uit;
}

function symbolen(svg) {
  const lijst = [];
  for (const m of svg.matchAll(/<symbol\b([^>]*)>([\s\S]*?)<\/symbol>/g)) {
    lijst.push({ ...attributen(m[1]), binnen: m[2] });
  }
  return lijst;
}

// Alle fouten in één sprite, als lijst met zinnen. Leeg is goed.
function controleer(bron, verplicht = ICONEN) {
  const fouten = [];
  const svg = zonderCommentaar(bron);

  if (TEKENS.test(bron)) fouten.push('emoji of tekensymbool in het bestand: ' + bron.match(TEKENS)[0]);
  if (/<(text|tspan|textPath)\b/.test(svg)) fouten.push('tekstelement in de sprite');
  if ((svg.match(/<symbol\b/g) || []).length !== (svg.match(/<\/symbol>/g) || []).length) {
    fouten.push('symbool zonder sluittag');
  }

  // id's: uniek over het hele bestand
  const ids = [...svg.matchAll(/\sid="([^"]*)"/g)].map(m => m[1]);
  const dubbel = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dubbel.length) fouten.push('dubbel id: ' + [...new Set(dubbel)].join(', '));

  // kleuren: attributen en css-declaraties (in style-blokken en style-attributen); href="#…" is geen kleur
  const zonderHref = svg.replace(/\bhref="[^"]*"/g, '');
  if (/#[0-9a-f]{3,8}\b/i.test(zonderHref)) fouten.push('losse kleur (hex): ' + zonderHref.match(/#[0-9a-f]{3,8}\b/i)[0]);
  if (KLEUR_FUNCTIE.test(zonderHref)) fouten.push('losse kleur (functie): ' + zonderHref.match(KLEUR_FUNCTIE)[0]);
  const waarden = [];
  for (const m of svg.matchAll(/\s(fill|stroke|stop-color|flood-color|lighting-color|color)="([^"]*)"/gi)) waarden.push(m[2]);
  const css = [...svg.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1])
    .concat([...svg.matchAll(/\sstyle="([^"]*)"/g)].map(m => m[1])).join(';');
  for (const m of css.matchAll(/([-\w]+)\s*:\s*([^;{}]+)/g)) if (KLEUR_EIGENSCHAP.test(m[1])) waarden.push(m[2].trim());
  for (const w of waarden) if (!KLEUR_GOED.test(w)) fouten.push('losse kleur: ' + w);

  // symbolen
  const syms = symbolen(svg);
  const gezien = new Set();
  for (const s of syms) {
    const id = s.id || '(zonder id)';
    gezien.add(id);
    const icoon = /^i-[a-z0-9]+(-[a-z0-9]+)*$/.test(id);
    const merk = Object.hasOwn(MERKTEKENS, id);
    if (!icoon && !merk) fouten.push(`onbekend symbool ${id}: iconen heten i-naam, het merk staat in MERKTEKENS`);
    const verwacht = merk ? MERKTEKENS[id] : '0 0 24 24';
    if ((s.viewBox || '').trim().replace(/\s+/g, ' ') !== verwacht) {
      fouten.push(`${id}: viewBox "${s.viewBox || ''}", moet "${verwacht}" zijn`);
    }
    const toegestaan = merk ? KLASSEN_MERK : KLASSEN_ICOON;
    for (const m of s.binnen.matchAll(/<(\w+)\b([^>]*)>/g)) {
      const a = attributen(m[2]);
      if (a.class) for (const k of a.class.split(/\s+/)) if (!toegestaan.has(k)) fouten.push(`${id}: klasse ${k} hoort hier niet`);
      for (const naam of ['fill', 'stroke', 'stroke-width', 'style', 'opacity', 'fill-opacity']) {
        if (naam in a) fouten.push(`${id}: ${naam} op een element; kleur en lijn gaan via de klassen ic-*`);
      }
      if (['path', 'circle', 'rect', 'ellipse', 'line', 'polyline', 'polygon'].includes(m[1]) && !a.class) {
        fouten.push(`${id}: <${m[1]}> zonder klasse`);
      }
    }
    if (icoon && !/class="ic-l"/.test(s.binnen)) fouten.push(`${id}: geen lijn (ic-l)`);
  }
  for (const naam of verplicht) if (!gezien.has(naam)) fouten.push('verplicht icoon ontbreekt: ' + naam);
  for (const naam of Object.keys(MERKTEKENS)) if (!gezien.has(naam)) fouten.push('merk ontbreekt: ' + naam);
  return fouten;
}

// ---------------------------------------------------------------- tests

const bron = fs.readFileSync(SPRITE, 'utf8');

test('de sprite voldoet aan alle regels', () => {
  assert.deepEqual(controleer(bron), []);
});

test('de lijst van verplichte namen is compleet: 138 iconen (63 uit het prototype, 75 nieuw) en 3 merktekens, niets dubbel', () => {
  assert.equal(ICONEN.length, 138);
  for (const n of SITE_TABS) assert.ok(ICONEN.includes('i-' + n), 'site-tab ' + n);
  assert.equal(new Set(ICONEN).size, ICONEN.length);
  const ids = symbolen(zonderCommentaar(bron)).map(s => s.id);
  assert.deepEqual(ids.filter(id => id.startsWith('i-')).sort(), [...ICONEN].sort());
  assert.deepEqual(ids.filter(id => id.startsWith('logo-')).sort(), Object.keys(MERKTEKENS).sort());
});

test('de stijl zet lijn en vlak via klassen met voorvoegsel, lijn via --ico-lijn, vlak weg in contrastmodus', () => {
  const style = (bron.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
  assert.match(style, /\.ic-l\{[^}]*stroke:currentColor[^}]*stroke-width:var\(--ico-lijn,1\.75\)/);
  assert.match(style, /\.ic-l\{[^}]*stroke-linecap:round[^}]*stroke-linejoin:round/);
  assert.match(style, /\.ic-d\{[^}]*fill-opacity:\.22/);
  assert.match(style, /@media \(forced-colors:active\)\{\.ic-d\{fill-opacity:0\}/);
  assert.doesNotMatch(bron, /class="(l|d|v)"/, 'oude klassen zonder voorvoegsel');
});

test('het woordmerk deelt de letters en heeft de brugboog in messing', () => {
  const syms = Object.fromEntries(symbolen(zonderCommentaar(bron)).map(s => [s.id, s.binnen]));
  assert.match(bron, /<defs><path id="logo-letters" class="ic-v"/);
  for (const id of ['logo-woord', 'logo-woord-klein']) {
    assert.match(syms[id], /<use href="#logo-letters"\/>/, id);
    assert.match(syms[id], /class="ic-m"/, id);
    assert.match(syms[id], /class="ic-mz"/, id);
  }
  // groot: negen stenen (negen deelpaden), klein: één dichte boog
  const stenen = p => (p.match(/<path class="ic-m" d="([^"]*)"/)[1].match(/M/g) || []).length;
  assert.equal(stenen(syms['logo-woord']), 9);
  assert.equal(stenen(syms['logo-woord-klein']), 1);
});

test('de losse merkbestanden voor de browser bestaan en zijn SVG zonder tekst', () => {
  for (const f of MERK) {
    assert.ok(fs.existsSync(f), f);
    const s = fs.readFileSync(f, 'utf8');
    assert.match(s, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 (32 32|512 512)">/);
    assert.doesNotMatch(zonderCommentaar(s), /<(text|tspan|textPath)\b/);
    assert.doesNotMatch(s, TEKENS);
    assert.doesNotMatch(s, /<!--(?:(?!-->)[\s\S])*--(?!>)/, 'dubbel streepje in commentaar is geen geldige XML');
  }
});

test('de controle vindt elke soort fout in een bewust fout voorbeeld', () => {
  const fout = `<svg xmlns="http://www.w3.org/2000/svg"><defs><style>.ic-l{stroke:#ff7a1a}.x{fill:red}</style></defs>
<symbol id="i-een" viewBox="0 0 24 24"><path class="ic-l" d="M1 1h2"/></symbol>
<symbol id="i-een" viewBox="0 0 24 24"><path class="ic-l" d="M1 1h2"/></symbol>
<symbol id="i-twee" viewBox="0 0 48 48"><path class="ic-l" fill="rgb(1 2 3)" d="M1 1h2"/><text>A</text></symbol>
<symbol id="i-drie" viewBox="0 0 24 24"><path class="l" d="M1 1h2"/><circle cx="1" cy="1" r="1"/>✓</symbol>
<symbol id="raar" viewBox="0 0 24 24"><path class="ic-l" style="stroke:var(--x,#fff)" d="M1 1"/></symbol></svg>`;
  const f = controleer(fout, ['i-een', 'i-ontbreekt']).join('\n');
  for (const verwacht of [/emoji of tekensymbool/, /tekstelement/, /dubbel id: i-een/, /losse kleur \(hex\)/,
    /losse kleur \(functie\)/, /losse kleur: red/, /i-twee: viewBox/, /i-twee: fill op een element/, /klasse l hoort/,
    /<circle> zonder klasse/, /onbekend symbool raar/, /raar: style op een element/, /verplicht icoon ontbreekt: i-ontbreekt/,
    /merk ontbreekt: logo-woord/, /i-drie: geen lijn/]) {
    assert.match(f, verwacht);
  }
});
