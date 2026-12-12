'use strict';
// Gedeelde stukken voor de pagina’s van M5-T en M5-08 (geen pagina zelf: server/routes/site.js laadt alleen
// v-<naam van een pagina>.js). Draait alleen op de server, bij het opstarten.
//
//   symbolen(ids)          → verborgen <svg> met de symbolen uit iconen.svg die het sprite van de kop nog niet heeft
//   tabIcoon(naam)         → id van het icoon van een tab, zoals het sprite het koos
//   ico(id, cls)           → <svg><use href="#i-…"/></svg>, altijd aria-hidden
//   blokVan(p, sectie, n)  → het n-de blok van een sectie in een tekstbestand (of null)
//   lijst(x)               → altijd een array
//   kop(h, s)              → kop zonder **, als veilige html (null bij een open punt)
//   alinea's(h, teksten)   → <p>…</p> per tekst, open punten weggelaten
//   knoppen(regel)         → [{label, href}] uit "[Knop] [Andere knop]" of "[tekst](/pad)"
//   speel(h, label, verder, naar) → messing knop: uitgelogd naar /registreren?verder=…, ingelogd naar `naar`
//   bannerTab(h, opt)      → h.banner met het icoon van de tab als teken (in de tabkleur via site.css)
//   slotEnVerder(h, p)     → slotblok (één zin en één knop) en "Verder lezen" uit de sectie slotblok
//   uitleg(h, opt)         → één uitlegblok: icoon in de tabkleur, h2, alinea's en wat er nog onder moet

const fs = require('fs');
const path = require('path');

const ICONEN = path.join(__dirname, '..', 'klik', 'src', 'ui', 'iconen.svg');
let SVG = null;
const svg = () => (SVG = SVG || fs.readFileSync(ICONEN, 'utf8'));
const symbool = id => (svg().match(new RegExp(`<symbol id="${id}"[\\s\\S]*?</symbol>`)) || [])[0] || null;

// Wat het sprite van de kop al heeft (server/routes/site.js maakSprite): de logo’s en per tab het eerste icoon dat bestaat.
function inSprite() {
  const { TABS } = require('../../server/routes/site');
  const ids = new Set(['logo-woord', 'logo-woord-klein', 'logo-teken']);
  for (const t of TABS) { const n = t.icoon.find(x => symbool('i-' + x)); if (n) ids.add('i-' + n); }
  return ids;
}

// id van het icoon van een tab (zelfde keuze als het sprite: het eerste dat in iconen.svg staat)
function tabIcoon(naam) {
  const { TABS } = require('../../server/routes/site');
  const t = TABS.find(x => x.naam === naam);
  return 'i-' + t.icoon.find(x => symbool('i-' + x));
}

function symbolen(ids) {
  const al = inSprite();
  const uit = [...new Set(ids)].filter(id => !al.has(id)).map(id => {
    const s = symbool(id);
    if (!s) throw new Error(`site: symbool ${id} staat niet in iconen.svg`);
    return s;
  });
  return uit.length ? `<svg class="sprite" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${uit.join('')}</svg>` : '';
}

const ico = (id, cls) => `<svg class="ico${cls ? ' ' + cls : ''}" aria-hidden="true" focusable="false"><use href="#${id}"/></svg>`;

const lijst = x => [].concat(x == null ? [] : x);
const blokVan = (p, sectie, n) => (p[sectie] && p[sectie].blokken && p[sectie].blokken[n || 0]) || null;
const zonderSterren = s => String(s).replace(/\*\*/g, '');
const kop = (h, s) => h.html(zonderSterren(s));

function alineas(h, teksten, cls) {
  return lijst(teksten).map(t => h.html(t)).filter(Boolean).map(x => `<p${cls ? ` class="${cls}"` : ''}>${x}</p>`).join('');
}

function knoppen(regel) {
  return [...String(regel || '').matchAll(/\[([^\]]+)\](?:\(([^)]+)\))?/g)].map(m => ({ label: m[1], href: m[2] || null }));
}

// De messing knop van een tab. Uitgelogd onthoudt hij waar hij vandaan kwam; ingelogd gaat hij meteen naar het spel.
function speel(h, label, verder, naar) {
  const v = `/registreren?verder=${encodeURIComponent(verder)}`;
  const l = h.esc(h.tekst(label));
  return `<a class="knop knop--messing" href="${h.esc(v)}" data-uit>${l}</a>` +
    `<a class="knop knop--messing" href="${h.esc(naar || '/game')}" data-in hidden>${naar && naar !== '/game' ? l : h.esc(h.tekst(h.T.tekst('kader.knoppen.verderKnop')))}</a>`;
}

function bannerTab(h, opt) {
  const html = h.banner(opt);
  return opt.icoon ? html.replace('<use href="#logo-teken"/>', `<use href="#${opt.icoon}"/>`) : html;
}

function slotEnVerder(h, p, opt) {
  opt = opt || {};
  const delen = [];
  const blokken = (p.slotblok && p.slotblok.blokken) || [];
  const slot = blokken.find(b => b.knop && b.kop);
  if (slot) {
    const zin = kop(h, lijst(slot.kop)[0]);
    const k = knoppen(slot.knop)[0];
    if (zin) delen.push(h.blok('slot', `<div class="slot"><p>${zin}</p>${k ? speel(h, k.label, opt.verder || h.pagina.pad, opt.naar) : ''}</div>`));
  }
  const verder = blokken.find(b => b.kop === '**Verder lezen**');
  if (verder && verder.links) delen.push(h.verder(zonderSterren(verder.kop), verder.links.split(' · ')));
  return delen.join('\n');
}

// Eén uitlegblok. opt: { id, icoon, kop (tekst met **), tekst ([…]), na (html), kopHtml, kopNiveau }
function uitleg(h, opt) {
  const k = opt.kopHtml || kop(h, opt.kop);
  const tekst = alineas(h, opt.tekst, 'blok__tekst');
  if (!k || (!tekst && !opt.na)) return '';
  return h.blok(opt.id, `<div class="uitleg${opt.breed ? ' uitleg--breed' : ''}">` +
    (opt.icoon ? `<span class="uitleg__icoon">${ico(opt.icoon)}</span>` : '') +
    `<div class="uitleg__lijf"><h2>${k}</h2>${tekst}${opt.na || ''}</div></div>`);
}

// Een kaart in een blok van twee (.twee-uitleg): icoon, h2 met eigen anker, alinea’s. b = blok uit een tekstbestand.
function kaart(h, icoon, b, id) {
  const tekst = alineas(h, b.tekst, 'blok__tekst');
  if (!tekst) return '';
  return `<div class="uitleg uitleg--kaart" id="${id}"><span class="uitleg__icoon">${ico(icoon)}</span>` +
    `<div class="uitleg__lijf"><h2>${kop(h, b.kop)}</h2>${tekst}</div></div>`;
}

// Een beeld onder de vouw dat pas na het load-event laadt (FEITEN §11.5: de start haalt tot load hooguit 8 verzoeken).
// Met script zet site.js src en srcset na load, zodra het beeld in de buurt komt; het lege beeld houdt zijn plek (width,
// height, aspect-ratio), dus er verspringt niets. Zonder script toont <noscript> hetzelfde beeld (klasse lui-nojs).
// a: { src, srcset, sizes, width, height, alt, cls }
function lui(h, a) {
  const vast = `${a.cls ? ` class="${a.cls}"` : ''}${a.sizes ? ` sizes="${a.sizes}"` : ''} width="${a.width}" height="${a.height}"`;
  return `<img data-src="${h.esc(a.src)}"${a.srcset ? ` data-srcset="${h.esc(a.srcset)}"` : ''}${vast} alt="${h.esc(a.alt || '')}" decoding="async">` +
    `<noscript><img class="${a.cls ? a.cls + ' ' : ''}lui-nojs" src="${h.esc(a.src)}"${a.srcset ? ` srcset="${h.esc(a.srcset)}"` : ''}` +
    `${a.sizes ? ` sizes="${a.sizes}"` : ''} width="${a.width}" height="${a.height}" alt="" loading="lazy" decoding="async"></noscript>`;
}

// Een echt beeld uit het spel in een telefoonkader (STIJL §2). bron: bestand in public/site/beeld/ (360 × 779, webp), met
// waar het er is <naam>-2x.webp (720 × 1558) voor scherpe schermen; beide maakt scripts/site-beelden.js. sizes volgt de
// breedte van het kader in site.css (band, drie naast elkaar of één). alt: zonder onderschrift beschrijft alt het scherm;
// met onderschrift zegt dat al wat je ziet en blijft alt leeg. Laadt na het load-event (lui).
const { asset } = require('../../server/lib/sjabloon');
const SIZES = {
  band__telefoon: '(min-width: 1024px) 234px, 112px',
  drie: '(min-width: 1024px) 248px, 30vw',
  een: '(min-width: 1024px) 268px, 228px'
};
function telefoon(h, bron, onderschrift, cls, opt) {
  opt = opt || {};
  const map = path.join(__dirname, '..');
  const src = asset('/site/beeld/' + bron, map);
  const dubbel = bron.replace(/\.webp$/, '-2x.webp');
  const heeft2x = dubbel !== bron && fs.existsSync(path.join(__dirname, 'beeld', dubbel));
  const o = onderschrift ? h.html(onderschrift) : null;
  const img = lui(h, {
    src, width: 360, height: 779, alt: o ? '' : (opt.alt || ''),
    srcset: heeft2x ? `${src} 360w, ${asset('/site/beeld/' + dubbel, map)} 720w` : null,
    sizes: heeft2x ? (SIZES[opt.maat || cls] || SIZES.een) : null
  });
  return `<figure class="telefoon${cls ? ' ' + cls : ''}"><div class="telefoon__kader">${img}</div>` +
    (o ? `<figcaption>${o}</figcaption>` : '') + `</figure>`;
}

// adres van een beeld in public/site/beeld/ met ?v=<hash>, of null als het (nog) niet bestaat
function beeldUrl(naam) {
  return fs.existsSync(path.join(__dirname, 'beeld', naam)) ? asset('/site/beeld/' + naam, path.join(__dirname, '..')) : null;
}

module.exports = { beeldUrl, lui, telefoon, kaart, tabIcoon, symbolen, ico, lijst, blokVan, zonderSterren, kop, alineas, knoppen, speel, bannerTab, slotEnVerder, uitleg };
