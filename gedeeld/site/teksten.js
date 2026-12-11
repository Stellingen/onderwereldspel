'use strict';
// Alle teksten van de site (ontwerp 08 §4 en §12, BOUWPLAN M5-01). Eén bestand per pagina in gedeeld/site/teksten/,
// letterlijk uit docs/revamp/ontwerp/08-teksten/ (versie 2); dit bestand voegt ze samen en geeft de hulpjes.
//
// Vorm van een tekst
//   - Platte tekst met drie soorten opmaak: **vet**, [tekst](/pad) voor een link en [Knop] voor een knop in een regel.
//   - {plaatshouder}: een feit uit gedeeld/site/feiten.js, een open punt (eigenaar, jurist, ontwerp 01) of een vrije
//     waarde die de pagina zelf invult. Een tekst krijgt nooit een los getal dat ook in de regels van het spel staat.
//   - Sleutels zeggen wat een tekst is: `titel`, `beschrijving`, `alt`, een sleutel die op `kop` eindigt, een sleutel die
//     op `knop` eindigt. Zo weten scripts/site-check.js en scripts/tekst-check.js welke regels gelden.
// Pagina 00 (kop en voet) en 01 (start) hebben namen als sleutel; de andere bestanden volgen de opbouw van hun .md-bestand
// (sectie → blokken → kop, tekst, knop, links, lijst, tabel). De pagina-pakketten (M5-T) mogen die per pagina hernoemen.
//
//   T.pagina('start')          → het object van 01-start.js
//   T.tekst('start.banner.kop') → 'Gratis misdaadspel in je browser' (fout als de sleutel niet bestaat)
//   T.alle()                    → [{bestand, pad, tekst, soort}] alle teksten, voor de controle
//   T.alsTekst(s), T.alsHtml(s) → opmaak weg, of opmaak als veilige HTML
//
// Draait in Node. Geen DOM.

const fs = require('fs');
const path = require('path');

const MAP = path.join(__dirname, 'teksten');

// paginanaam → bestand (00 tot en met 18, zoals 08-teksten/)
const PAGINAS = {
  kader: '00-kop-en-voet', start: '01-start', spel: '02-spel', klussen: '03-klussen', pixelstad: '04-pixelstad',
  verhaal: '05-verhaal', casino: '06-casino', casinospellen: '06b-casino-spellen', families: '07-families', lidmaatschap: '08-lidmaatschap', hulp: '09-hulp',
  contact: '10-contact', spelregels: '11-spelregels', privacy: '12-privacy', voorwaarden: '13-voorwaarden',
  cookies: '14-cookies-toegankelijkheid', account: '15-account', mails: '16-mails', fouten: '17-foutpaginas', nieuws: '18-nieuws'
};

const cache = {};
function pagina(naam) {
  if (!PAGINAS[naam]) throw new Error(`onbekende tekstpagina: ${naam}`);
  if (!cache[naam]) cache[naam] = require(path.join(MAP, PAGINAS[naam] + '.js'));
  return cache[naam];
}

function tekst(pad) {
  const [naam, ...rest] = String(pad).split('.');
  let v = pagina(naam);
  for (const d of rest) {
    if (v == null || !Object.prototype.hasOwnProperty.call(v, d)) throw new Error(`onbekende tekst: ${pad}`);
    v = v[d];
  }
  if (typeof v !== 'string') throw new Error(`geen tekst maar ${Array.isArray(v) ? 'lijst' : typeof v}: ${pad}`);
  return v;
}

// Soort uit het pad: welke regels gelden (zelfde namen als ctxUitSleutel in scripts/tekst-check.js)
function soortVan(pad) {
  const d = pad.toLowerCase().split('.').filter(x => !/^\d+$/.test(x));
  const laatste = d[d.length - 1] || '';
  if (laatste === 'titel') return 'titel';
  if (laatste === 'beschrijving') return 'beschrijving';
  if (laatste === 'alt') return 'alt';
  if (/kop$/.test(laatste)) return 'kop';
  if (/knop$|^knop/.test(laatste)) return 'knop';
  if (/^(lijst|stappen|regels)$/.test(laatste)) return 'lijst';
  if (laatste === 'tabel') return 'tabel';
  return 'tekst';
}

// Sleutels met een id of adres in plaats van tekst voor de speler
const GEEN_TEKST = new Set(['tab', 'tier', 'id', 'href', 'icoon']);

// Elke tekst met het pad erheen. Bestanden die bij de controle horen: alle paginabestanden.
function alle() {
  const uit = [];
  for (const [naam, bestand] of Object.entries(PAGINAS)) {
    const loop = (v, pad) => {
      if (typeof v === 'string') uit.push({ bestand: `gedeeld/site/teksten/${bestand}.js`, pagina: naam, pad, tekst: v, soort: soortVan(pad) });
      else if (Array.isArray(v)) v.forEach((x, i) => loop(x, `${pad}.${i}`));
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (!GEEN_TEKST.has(k)) loop(x, `${pad}.${k}`); }
    };
    loop(pagina(naam), naam);
  }
  return uit;
}

// Tabelrijen tellen per cel; een tabelpad eindigt op .tabel.<rij>.<cel>
const isTabelCel = pad => /\.tabel\.\d+\.\d+$/.test(pad);

const escH = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Opmaak weg: voor <title>, metatags, aria-label en de controle
function alsTekst(s) {
  return String(s)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/^\s*(\d+\.|-)\s+/, '')
    .trim();
}

// Opmaak als HTML. Links naar een andere host krijgen rel="noopener" en gaan niet in een nieuw venster open.
function alsHtml(s) {
  let h = escH(String(s).replace(/^\s*(\d+\.|-)\s+/, ''));
  h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, href) => {
    const extern = /^https:\/\//.test(href);
    return `<a href="${href}"${extern ? ' rel="noopener"' : ''}>${t}</a>`;
  });
  h = h.replace(/\[([^\]]+)\]/g, '$1');
  return h;
}

module.exports = { PAGINAS, pagina, tekst, alle, soortVan, isTabelCel, alsTekst, alsHtml, escH };
