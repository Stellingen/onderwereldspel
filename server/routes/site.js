'use strict';
// De publieke site (BOUWPLAN M5-02, ontwerp 08 §1, §2, §6 en §7; adviezen 08-website/03 en /08).
//
// Eén routetabel (PAGINAS) voor de pagina’s, de doorverwijzingen en de tests. Elke pagina wordt bij het opstarten
// gerenderd uit public/site/sjabloon.html met de teksten van gedeeld/site/ en de feiten van gedeeld/site/feiten.js, en
// gaat als buffer (plus gzip en brotli) uit het geheugen de deur uit: zelfde HTML voor iedereen, sterke ETag,
// `Cache-Control: no-cache` (bfcache blijft heel). Geen inline script en geen nonce: de enige inline <style> is de
// kritieke css, en het beveiligingsbeleid van deze pagina’s noemt daarvan de sha256 (advies 08-website/08 §3.5).
//
//   GET /, /spel, /klussen, /verhaalmodus, /casino, /families, /lidmaatschap, /hulp
//   GET /pixelstad → 302 /spel (de stad staat niet op de site tot hij opent: besluit eigenaar 12 dec, STIJL.md)
//   GET /site/site.<hash>.css en /site/site.<hash>.js     uit het geheugen, een jaar immutable (onbekende hash: 404)
//   doorverwijzingen (OUD, één stap, 301): /misdaden, /families/<id>, /rangen, /training, /start, /?register=1, /index,
//   /index.html, /stad.html, /admin, /casino/zoete-buit; hoofdletters en een slash aan het eind weg; buiten de eigen host
//   (alleen in productie, met OW_SITE_URL) naar de eerste site-url.
//   GET /?login=1 (ook &verlopen=1): BOUWPLAN §3.2 punt 7. Met een geldige sessie 302 naar /verhaal/start, anders 302 naar
//   /inloggen?terug=/verhaal/start. (Stond tot de integratie ook in server/routes/verhaal.js; nu alleen hier.)
//   GET /.well-known/change-password → 302 /account#toegang
//
// Een pagina-pakket (M5-T) vult een pagina met public/site/v-<naam>.js: `module.exports = function (h) { return html }`,
// met h = { pagina, T, f, vul, tekst, html, esc, knop, icoon, banner, blok, verder, hulp } (zie maakHulpjes). Zonder
// dat bestand rendert deze route de startpagina uit 00/01 en elke tab als lege, werkende pagina (banner en slot).
// Een view mag ook `meta(h)` geven ({titel, beschrijving, alt}, als het tekstbestand geen voor_zoekmachines heeft) en
// `zoek(h, term)` (dezelfde pagina met zoekresultaten, voor GET <pad>?z=… zonder script; /hulp).
// VOET: de pagina’s uit de voet zonder tab (spelregels, privacy, voorwaarden, cookies, toegankelijkheid, nieuws, contact).
//
// Open punten (eigenaar, jurist, ontwerp 01) laten buiten productie het element weg waar ze in staan; in productie start
// de server niet zolang er één in een gerenderde pagina staat (ontwerp 08 §4).

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { maakSjabloon, escH, asset } = require('../lib/sjabloon');
const T = require('../../gedeeld/site/teksten');
const F = require('../../gedeeld/site/feiten');
const H = require('../../gedeeld/site/hulp-data');
const compat = require('../verhaal/compat');
const SEO = require('../lib/seo');            // M5-09: deelbeelden, Twitter-kaart, hreflang, JSON-LD, sitemap, robots, 404 en 410

const ROOT = path.join(__dirname, '..', '..');
const PUBLIC = path.join(ROOT, 'public');
const SITE = path.join(PUBLIC, 'site');
const KLIK_CSS = path.join(PUBLIC, 'klik', 'src', 'css');
const ICONEN = path.join(PUBLIC, 'klik', 'src', 'ui', 'iconen.svg');

// De zeven tabs (FEITEN §9 en §12, ontwerp 08 §2.2; de Pixelstad is eraf, besluit eigenaar 12 dec). icoon: eerst de naam uit het ontwerp, dan een terugval zolang
// iconen.svg die nog niet heeft (deur, pizzadoos, zegelring, bekers en reddingsboei komen met M2-24).
const TABS = [
  { naam: 'spel', pad: '/spel', tekst: 'spel', icoon: ['deur', 'start'] },
  { naam: 'klussen', pad: '/klussen', tekst: 'klussen', icoon: ['koevoet'] },
  { naam: 'verhaal', pad: '/verhaalmodus', tekst: 'verhaal', icoon: ['pizzadoos', 'fiets'] },
  { naam: 'casino', pad: '/casino', tekst: 'casino', icoon: ['fiche'] },
  { naam: 'families', pad: '/families', tekst: 'families', icoon: ['zegelring', 'familie'] },
  { naam: 'lidmaatschap', pad: '/lidmaatschap', tekst: 'lidmaatschap', icoon: ['bekers', 'kroon'] },
  { naam: 'hulp', pad: '/hulp', tekst: 'hulp', icoon: ['reddingsboei', 'info'] }
];

// De routetabel. index: mag in zoekmachines (sitemap komt met M5-09). kruimel: pad onder Onderwereld.
const PAGINAS = [{ naam: 'start', pad: '/', tekst: 'start', tab: null, index: true }]
  .concat(TABS.map(t => ({ naam: t.naam, pad: t.pad, tekst: t.tekst, tab: t.naam, index: true, kruimel: [t.naam] })));

// Pagina’s uit de voet, zonder eigen tab (M5-08; /contact als tekst zonder formulier tot M5-07 er v-contact.js van maakt).
// view: public/site/v-<view>.js rendert de pagina (krijgt deze regel als h.pagina); kleur: de tabkleur (data-tab) van de pagina.
// Nieuwsberichten: één pagina per bestand in content/nieuws/ (<slug>.md → /nieuws/<slug>).
const NIEUWS_MAP = path.join(__dirname, '..', '..', 'content', 'nieuws');
const VOET = [
  { naam: 'contact', pad: '/contact', tekst: 'contact', view: 'contact', kleur: 'hulp' },
  { naam: 'spelregels', pad: '/spelregels', tekst: 'spelregels', view: 'juridisch' },
  { naam: 'privacy', pad: '/privacy', tekst: 'privacy', view: 'juridisch' },
  { naam: 'voorwaarden', pad: '/voorwaarden', tekst: 'voorwaarden', view: 'juridisch' },
  { naam: 'cookies', pad: '/cookies', tekst: 'cookies', view: 'juridisch' },
  { naam: 'toegankelijkheid', pad: '/toegankelijkheid', tekst: 'cookies', view: 'juridisch' },
  { naam: 'nieuws', pad: '/nieuws', tekst: 'nieuws', view: 'nieuws' }
].concat((fs.existsSync(NIEUWS_MAP) ? fs.readdirSync(NIEUWS_MAP) : []).filter(f => /^[a-z0-9-]+\.md$/.test(f)).sort()
  .map(f => ({ naam: 'nieuws-' + f.slice(0, -3), pad: '/nieuws/' + f.slice(0, -3), tekst: 'nieuws', view: 'nieuws', slug: f.slice(0, -3) })))
  .map(p => Object.assign({ tab: null, index: true, kleur: 'voet' }, p));
// /casino/<spel> (M5-09): één pagina per spel uit casino-data.js, gerenderd door v-casino-spel.js. Adres: de naam van het spel.
const CASINO_ADRES = { draak: 'gouden-draak', kraslot: 'krasloten', rad: 'dagelijks-rad' };
const CASINO = require('../../gedeeld/casino/casino-data').SPELLEN.map(s => ({
  naam: 'casino-' + s.id, pad: '/casino/' + (CASINO_ADRES[s.id] || s.id), tekst: 'casino', view: 'casino-spel', tab: 'casino',
  index: true, spel: s.id, adres: CASINO_ADRES[s.id] || s.id
}));
const ALLE = PAGINAS.concat(VOET, CASINO);

// Oude en andere adressen: altijd één stap (ontwerp 08 §1, advies 08-website/03 §3.4 punt 4).
const OUD = {
  '/misdaden': '/klussen', '/rangen': '/spel#rangen', '/training': '/spel#training', '/start': '/registreren',
  '/index': '/', '/index.html': '/', '/stad.html': '/stad', '/admin': '/beheer', '/casino/zoete-buit': '/casino/suikerbaron',
  '/casino/mines': '/casino/mijnenveld', '/casino/texas-holdem': '/casino/holdem'
};
// Tijdelijk elders (302): de Pixelstad komt terug op zijn eigen adres zodra hij opent.
const TIJDELIJK = { '/pixelstad': '/spel' };

const ROBOTS_INDEX = 'index,follow,max-image-preview:large';
const JAAR = 'public, max-age=31536000, immutable';

// ---------------------------------------------------------------- bronnen lezen

const lees = p => fs.readFileSync(p, 'utf8');

// De site is altijd Nacht (stijlbesluit 11 december, docs/revamp/bouw/STIJL.md §2): het blok :root[data-thema="dag"] uit
// 02-tokens.css gaat niet mee in de kritieke css, en Dag volgt ook de systeemvoorkeur niet.
function zonderDag(tokens) {
  const begin = tokens.indexOf(':root[data-thema="dag"]{');
  if (begin < 0) return tokens;
  let i = tokens.indexOf('{', begin), diep = 0;
  for (; i < tokens.length; i++) {
    if (tokens[i] === '{') diep++;
    else if (tokens[i] === '}' && --diep === 0) break;
  }
  return tokens.slice(0, begin) + tokens.slice(i + 1);
}

// De fonts van het klikspel, zonder Schibsted 600 en Big Shoulders Text: de site houdt het bij twee bestanden (FEITEN §11.5).
// Zonder Text valt --f-sub terug op "BST-fb": Big Shoulders Display op de maat van Text (hetzelfde bestand als de koppen).
function fontsVoorSite(css) {
  let zonder = css;
  for (const [naam, rx] of [['Schibsted 600', /@font-face\{font-family:"Schibsted Grotesk";font-style:normal;font-weight:600;[^}]*\}/],
    ['Big Shoulders Text', /@font-face\{font-family:"Big Shoulders Text";[^}]*\}/]]) {
    const na = zonder.replace(rx, '');
    if (na === zonder) throw new Error(`site: ${naam} niet gevonden in 01-fonts.css`);
    zonder = na;
  }
  return zonder;
}

const zonderCommentaar = css => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*\n/g, '\n').trim();

// De kritieke css: lagen, fonts, tokens, reset, basis en hulp van het klikspel, de stijl van het sprite en site-kern.css
function maakKern(spriteStijl) {
  const delen = [
    lees(path.join(KLIK_CSS, '00-lagen.css')),
    fontsVoorSite(lees(path.join(KLIK_CSS, '01-fonts.css'))),
    zonderDag(lees(path.join(KLIK_CSS, '02-tokens.css'))),
    lees(path.join(KLIK_CSS, '03-reset.css')),
    lees(path.join(KLIK_CSS, '04-basis.css')),
    lees(path.join(KLIK_CSS, '90-hulp.css')),
    `@layer basis{${spriteStijl}}`,
    lees(path.join(SITE, 'site-kern.css'))
  ];
  return delen.map(zonderCommentaar).join('\n');
}

// Alleen de symbolen die de site gebruikt, uit het ene sprite (iconen.svg). De <style> van het sprite gaat naar de
// kritieke css, want een <style> in de body zou een eigen hash in het beveiligingsbeleid nodig hebben.
function maakSprite() {
  const svg = lees(ICONEN);
  const stijl = (svg.match(/<defs><style>([\s\S]*?)<\/style><\/defs>/) || [])[1];
  if (!stijl) throw new Error('site: iconen.svg heeft geen <style>');
  const symbool = id => (svg.match(new RegExp(`<symbol id="${id}"[\\s\\S]*?</symbol>`)) || [])[0] || null;
  const letters = (svg.match(/<defs><path id="logo-letters"[\s\S]*?<\/defs>/) || [])[0];
  if (!letters) throw new Error('site: iconen.svg heeft geen logo-letters');
  const ids = new Set(['logo-woord', 'logo-woord-klein', 'logo-teken']);
  const icoon = {};
  for (const t of TABS) {
    const gevonden = t.icoon.find(n => symbool('i-' + n));
    if (!gevonden) throw new Error(`site: geen icoon voor tab ${t.naam} (${t.icoon.join(', ')})`);
    icoon[t.naam] = 'i-' + gevonden;
    ids.add('i-' + gevonden);
  }
  const symbolen = [...ids].map(id => { const s = symbool(id); if (!s) throw new Error(`site: symbool ${id} ontbreekt`); return s; });
  return {
    html: `<svg class="sprite" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${letters}${symbolen.join('')}</svg>`,
    stijl, icoon
  };
}

// Een bestand voor /site/: buffer, hash, gzip en brotli
function maakBestand(naam, soort, inhoud) {
  const ruw = Buffer.from(inhoud);
  const hash = crypto.createHash('sha256').update(ruw).digest('hex').slice(0, 10);
  return {
    naam, soort, hash, url: `/site/${naam}.${hash}.${soort}`, ruw,
    gz: zlib.gzipSync(ruw, { level: 9 }),
    br: zlib.brotliCompressSync(ruw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: ruw.length } }),
    type: soort === 'css' ? 'text/css; charset=utf-8' : soort === 'js' ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8'
  };
}

function kiesCodering(req, b) {
  const mag = req.acceptsEncodings(['br', 'gzip', 'identity']);
  if (mag === 'br') return ['br', b.br];
  if (mag === 'gzip') return ['gzip', b.gz];
  return ['identity', b.ruw];
}

function stuurBuffer(req, res, b, cache, etag) {
  const [cod, buf] = kiesCodering(req, b);
  const tag = `"${etag || b.hash}-${cod === 'identity' ? 'id' : cod === 'gzip' ? 'gz' : 'br'}"`;
  res.set({ 'Content-Type': b.type, 'Cache-Control': cache, 'Vary': 'Accept-Encoding', 'ETag': tag, 'X-Content-Type-Options': 'nosniff' });
  if (cod !== 'identity') res.set('Content-Encoding', cod);
  const inm = req.get('if-none-match');
  if (inm && inm.split(',').map(s => s.trim()).includes(tag)) return res.status(304).end();
  res.set('Content-Length', String(buf.length));
  res.status(200).end(req.method === 'HEAD' ? undefined : buf);
}

// ---------------------------------------------------------------- hulpjes voor het renderen

function maakHulpjes({ feiten, productie, sprite, openGezien, betalen, open }) {
  const vul = (tekst, extra) => {
    const waarden = extra ? Object.assign({}, feiten, extra) : feiten;
    const uit = F.vul(tekst, waarden, { open: open || (productie ? 'fout' : 'weglaten') });
    if (uit === null) openGezien.add(tekst);
    return uit;
  };
  // tekst met opmaak → html; null als er een open punt in staat (dan laat de aanroeper het element weg)
  const html = (tekst, extra) => { const s = vul(tekst, extra); return s === null ? null : T.alsHtml(s); };
  const vlak = (tekst, extra) => { const s = vul(tekst, extra); return s === null ? null : T.alsTekst(s); };
  const esc = escH;
  const icoon = (naam, cls) => `<svg${cls ? ` class="${cls}"` : ''} aria-hidden="true" focusable="false"><use href="#${sprite.icoon[naam] || naam}"/></svg>`;
  const knop = (href, label, soort) => `<a class="knop${soort === 'messing' ? ' knop--messing' : ''}" href="${esc(href)}">${esc(vlak(label))}</a>`;
  const kader = T.pagina('kader');
  // het openingsbeeld: public/site/beeld/nachtstad.svg (M5-04 levert later de echte tekening op dezelfde plek), inline,
  // zodat het geen extra verzoek kost en niet verspringt; de lagen bewegen licht bij scrollen (site.js)
  const beeldBestand = path.join(SITE, 'beeld', 'nachtstad.svg');
  const beeld = fs.existsSync(beeldBestand) ? lees(beeldBestand).replace(/<\?xml[^>]*>\s*/, '').trim() : '';
  // banner volgens het sjabloon (ontwerp 08 §2.4): label, h1, tekst, knoppen, kleine regel
  const banner = ({ label, kop, tekst, knoppen = [], klein = [], teken = true }) => {
    const regels = [];
    regels.push('<section class="banner" aria-labelledby="h1">');
    regels.push('<div class="banner__beeld" aria-hidden="true"><!--banner-beeld--></div>');
    regels.push('<div class="muur banner__muur">');
    if (teken) regels.push('<svg class="banner__teken" aria-hidden="true" focusable="false"><use href="#logo-teken"/></svg>');
    if (label) regels.push(`<p class="banner__label">${html(label)}</p>`);
    regels.push(`<h1 id="h1">${html(kop)}</h1>`);
    for (const t of [].concat(tekst || [])) { const h = html(t); if (h) regels.push(`<p class="banner__tekst">${h}</p>`); }
    if (knoppen.length) regels.push(`<div class="banner__knoppen">${knoppen.join('')}</div>`);
    for (const k of klein) if (k) regels.push(`<p class="banner__klein"${k.attr || ''}>${k.html}</p>`);
    regels.push('</div></section>');
    return regels.join('');
  };
  const blok = (id, binnen) => `<section class="blok" id="${esc(id)}"><div class="muur">${binnen}</div></section>`;
  const verder = (kop, links) => blok('verder', `<nav class="verder" aria-labelledby="verder-kop"><h2 id="verder-kop">${esc(vlak(kop))}</h2>${links.map(l => html(l)).join(' ')}</nav>`);
  // Het beeld in de banner per pagina (M5-04, public/site/beeld/LEESMIJ.md): de start krijgt de vijf lagen uit
  // start-lagen.svg (één bestand, fragmenten #lucht … #regen, ze schuiven bij scrollen); een tab zijn eigen tab-<naam>.svg;
  // een pagina zonder tabbeeld (voet) de eenvoudige nachtstad, inline.
  const beeldUrl = naam => asset('/site/beeld/' + naam, PUBLIC);
  const LAGEN = ['lucht', 'verte', 'grachten', 'brug', 'regen'];
  const bannerBeeld = p => {
    if (p.naam === 'start' && fs.existsSync(path.join(SITE, 'beeld', 'start-lagen.svg'))) {
      // tot de personages van persoon.js er zijn (persoon-3): drie silhouetten vooraan op de kade, inline, vooraan, voor de regen
      const fig = path.join(SITE, 'beeld', 'silhouetten.svg');
      const lagen = LAGEN.map((l, i) => `<img class="laag laag--${i + 1}" src="${beeldUrl('start-lagen.svg')}#${l}" width="2560" height="1200" alt=""${i < 4 ? ' fetchpriority="high"' : ''}>`);
      if (fs.existsSync(fig)) lagen.push(lees(fig).trim());
      return lagen.join('');
    }
    const tab = p.tab || (p.kleur === 'hulp' ? 'hulp' : null);
    if (tab && fs.existsSync(path.join(SITE, 'beeld', `tab-${tab}.svg`))) {
      return `<img class="banner__tab" src="${beeldUrl(`tab-${tab}.svg`)}" width="1600" height="686" alt="" fetchpriority="high">`;
    }
    return beeld;
  };
  // naam van een tab zoals de tabbalk hem schrijft ('lidmaatschap' → 'Lidmaatschap')
  const tabNaam = naam => kader.tabbalk.tabs[TABS.findIndex(t => t.naam === naam)];
  // betalen: staat afrekenen aan (ctx.betaal.aan, OW_BETAAL nep of mollie)? Uit (de standaard) belooft de site niets over
  // afrekenen, opzeggen of herroepen (A2-8, besluit eigenaar 12 dec).
  const hulp = H.stand(!!betalen);
  return { T, F, H: hulp, f: feiten, vul, html, tekst: vlak, esc, knop, icoon, banner, blok, verder, hulp, kader, bannerBeeld, tabNaam, betalen: !!betalen };
}

// ---------------------------------------------------------------- de vaste delen: tabbalk en voet

function tabbalk(h, actief) {
  const namen = h.kader.tabbalk.tabs;
  const li = TABS.map((t, i) => {
    const huidig = t.naam === actief ? ' aria-current="page"' : '';
    return `<li><a class="tab tab--${t.naam}" href="${t.pad}"${huidig}>${h.icoon(t.naam)}<span>${h.esc(namen[i])}</span></a></li>`;
  }).join('');
  return `<nav class="tabbalk" aria-label="${h.esc(h.kader.tabbalk.naam)}"><ul class="tabbalk__lijst">${li}</ul></nav>`;
}

function voet(h, testfase) {
  const v = h.kader.voet;
  const kol = v.kolommen.map((k, i) => {
    // zonder betalen is er niets op te zeggen: de link Lidmaatschap opzeggen valt weg
    const links = k.links.split(' · ').filter(l => h.betalen || !/opzeggen\]/i.test(l)).map(l => `<li>${h.html(l)}</li>`).join('');
    return `<li><h2 id="voet-${i}">${h.esc(k.kop)}</h2><ul aria-labelledby="voet-${i}">${links}</ul></li>`;
  }).join('');
  const [over, regels, bedrijf] = [v.over, v.regels, v.bedrijf].map(t => h.html(t, { jaar: String(new Date().getFullYear()) }));
  // testfase: de bedrijfsgegevens van de eigenaar zijn nog open; dan zegt de voet dat ze bij de opening komen
  const onder = [over, regels, bedrijf || (testfase ? 'Bedrijfsgegevens volgen bij de opening.' : null)].filter(Boolean)
    .map(x => `<p>${x}</p>`).join('');
  return `<div class="muur voet__muur"><ul class="voet__kolommen">${kol}</ul><div class="voet__onder">${onder}</div></div>`;
}

// ---------------------------------------------------------------- standaardpagina’s (tot M5-T ze vult)

// de startpagina uit 08-teksten/01 (zonder blok 3 "Zo ziet het eruit": daar horen echte opnames uit het spel bij, M5-T)
function renderStart(h) {
  const s = h.T.pagina('start');
  const k = h.kader;
  const delen = [];
  delen.push(h.banner({
    kop: s.banner.kop, tekst: s.banner.tekst,
    knoppen: [
      `<a class="knop knop--messing" href="/registreren" data-uit>${h.esc(s.banner.knop)}</a>`,
      `<a class="knop knop--messing" href="/game" data-in hidden>${h.esc(s.slot.ingelogdKnop)}</a>`
    ],
    klein: [{ html: h.html(s.banner.inloggen), attr: ' data-uit' }, { html: h.html(s.banner.leeftijd) }]
  }));
  const feiten = s.feitenrij.map(([getal, woord]) => `<li><b>${h.esc(h.tekst(getal))}</b>${h.esc(woord)}</li>`).join('');
  delen.push(`<div class="muur"><ul class="feiten">${feiten}</ul></div>`);

  const tab = n => TABS.find(t => t.naam === n);
  const tegels = s.tegels.map(t => `<li><a class="tegel tab--${t.tab}" href="${tab(t.tab).pad}">${h.icoon(t.tab)}` +
    `<span class="tegel__kop">${h.esc(t.kop)}</span><span class="tegel__tekst">${h.html(t.tekst)}</span></a></li>`).join('');
  delen.push(h.blok('onderdelen', `<ul class="tegels">${tegels}</ul>`));

  const stappen = s.begin.stappen.map(x => `<li>${h.html(x)}</li>`).join('');
  delen.push(h.blok('beginnen', `<h2>${h.esc(s.begin.kop)}</h2><ol class="stappen">${stappen}</ol>` +
    `<a class="knop knop--messing" href="/registreren" data-uit>${h.esc(s.begin.knop)}</a>`));

  const kaarten = s.menukaart.kaarten.map(kt => {
    const prijs = h.html(kt.prijs);
    if (!prijs) return '';
    return `<li class="kaart kaart--${kt.tier}"><p class="kaart__kop">${h.esc(kt.kop)} <span class="kaart__maat">${h.esc(kt.maat)}</span>` +
      `${kt.label ? ` <span class="kaart__label">${h.esc(kt.label)}</span>` : ''}</p><p class="kaart__prijs">${prijs}</p>` +
      `<p class="kaart__tekst">${h.html(kt.tekst)}</p></li>`;
  }).join('');
  delen.push(h.blok('lidmaatschap', `<h2>${h.esc(h.tabNaam('lidmaatschap'))}</h2><ul class="kaarten kaarten--kort">${kaarten}</ul>` +
    `<p class="blok__tekst">${h.html(s.menukaart.gelijk)}</p><p>${h.html(s.menukaart.link)}</p>`));

  const lijst = b => `<div><h2>${h.esc(b.kop)}</h2><ul>${b.lijst.map(x => `<li>${h.html(x)}</li>`).join('')}</ul></div>`;
  delen.push(h.blok('eerlijk', `<div class="twee">${lijst(s.krijgen)}${lijst(s.nietDoen)}</div>`));

  const vragen = h.hulp.VOORPAGINA.map(id => {
    const v = h.hulp.vraag(id);
    const a = h.html(v.antwoord);
    return a ? `<details class="vraag" id="${h.esc(v.id)}"><summary>${h.html(v.vraag)}</summary><p class="vraag__antwoord">${a}</p></details>` : '';
  }).join('');
  delen.push(h.blok('vragen', `<h2>${h.esc(h.tabNaam('hulp'))}</h2><div class="vragen">${vragen}</div><p>${h.html(s.vragen.alleLink)}</p>`));

  delen.push(h.blok('slot', `<div class="slot"><p data-uit>${h.html(s.slot.kop)}</p><p data-in hidden>${h.html(s.slot.ingelogdKop)}</p>` +
    `<a class="knop knop--messing" href="/registreren" data-uit>${h.esc(s.slot.knop)}</a>` +
    `<a class="knop knop--messing" href="/game" data-in hidden>${h.esc(s.slot.ingelogdKnop)}</a></div>`));
  delen.push(h.verder(s.verder.kop, s.verder.links.split(' · ')));
  return delen.join('\n');
}

// eerste blok van een sectie in een omgezet tekstbestand
const eersteBlok = (pagina, sectie) => (pagina[sectie] && pagina[sectie].blokken && pagina[sectie].blokken[0]) || null;
const zonderSterren = s => String(s).replace(/\*\*/g, '');
const alsLijst = x => [].concat(x || []);

// Een lege, werkende tab: de banner uit het tekstbestand en het slotblok, verder niets (M5-T vult de blokken).
function renderTab(h, tab) {
  const p = h.T.pagina(tab.tekst);
  const b = eersteBlok(p, 'banner') || eersteBlok(p, 'kop') || eersteBlok(p, 'kop_en_zoeken');
  if (!b || !b.kop) throw new Error(`site: tab ${tab.naam} heeft geen banner met kop`);
  const teksten = alsLijst(b.tekst);
  // een kort eerste regeltje boven de kop is een label ("Een verhaal in Onderwereld")
  const label = teksten.length > 1 && !/[.?]$/.test(teksten[0]) ? teksten.shift() : null;
  const knoppen = [];
  for (const regel of alsLijst(b.knop).concat(alsLijst(b.links))) {
    for (const m of regel.matchAll(/\[([^\]]+)\](?:\(([^)]+)\))?/g)) {
      const label_ = m[1];
      if (label_ === 'Zoeken') continue;                 // het zoekveld van /hulp komt met M5-T
      const naar = m[2] || (/Speel/.test(label_) ? `/registreren?verder=${encodeURIComponent(tab.pad)}` : '/lidmaatschap');
      knoppen.push(h.knop(naar, label_, knoppen.length ? '' : 'messing'));
    }
  }
  const delen = [h.banner({ label, kop: zonderSterren(b.kop), tekst: teksten, knoppen })];
  const slot = eersteBlok(p, 'slotblok');
  if (slot && slot.kop) {
    const kop = alsLijst(slot.kop)[0];
    delen.push(h.blok('slot', `<div class="slot"><p>${h.html(zonderSterren(kop))}</p></div>`));
  }
  const verderBlok = p.slotblok && p.slotblok.blokken.find(x => x.kop === '**Verder lezen**');
  if (verderBlok && verderBlok.links) delen.push(h.verder(zonderSterren(verderBlok.kop), verderBlok.links.split(' · ')));
  return delen.join('\n');
}

// ---------------------------------------------------------------- testfase (OW_TESTFASE=aan)

// Het lintje staat vast linksonder, klein en niet over de kop of de tabbalk heen. Het staat na de voet in de html (de
// schermlezer leest het als laatste) en de css gaat mee in de kritieke css, zodat de hash in het beveiligingsbeleid klopt.
const TESTFASE_LINT = '<p class="testlint" role="note">Testversie</p>';
const TESTFASE_CSS = '@layer basis{.testlint{position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:50;margin:0;' +
  'padding:4px 10px;border-radius:999px;background:var(--bg-diep,#0a1115);color:var(--messing-tekst,#d9b25b);' +
  'border:1px solid color-mix(in oklab,var(--messing,#c9a14a) 55%,transparent);font-size:12px;line-height:1.4;letter-spacing:.06em;' +
  'text-transform:uppercase;pointer-events:none}.voet{padding-bottom:calc(56px + env(safe-area-inset-bottom,0px))}' +
  '.concept-regel{margin:0 0 var(--s-5,24px);padding:10px 14px;border-left:3px solid var(--messing,#c9a14a);' +
  'background:color-mix(in oklab,var(--bg-diep,#0a1115) 70%,transparent);color:var(--tekst,#e8e4da);font-weight:var(--g-half,600)}}';
const CONCEPT = new Set(['/voorwaarden', '/privacy']);

// in de testfase: geen gestructureerde gegevens, en bovenaan voorwaarden en privacy "Concept, nog niet volledig"
function metTestfase(html, pad) {
  let uit = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, '');
  if (CONCEPT.has(pad)) uit = uit.replace('<main id="inhoud" tabindex="-1">\n', '<main id="inhoud" tabindex="-1">\n<div class="muur"><p class="concept-regel">Concept, nog niet volledig</p></div>\n');
  return uit;
}

// ---------------------------------------------------------------- de route

module.exports = function site(app, ctx) {
  const cfg = ctx.config || {};
  const log = ctx.log;
  const productie = !!cfg.productie;
  // testfase (OW_TESTFASE=aan, server/config.js): open punten vallen weg in plaats van de start tegen te houden, niets
  // indexeren, geen sitemap, geen JSON-LD, een lintje "Testversie" en bovenaan voorwaarden en privacy een conceptregel
  const testfase = !!cfg.testfase;
  const indexeer = cfg.indexeer === undefined ? productie : !!cfg.indexeer;
  const siteUrl = (cfg.siteUrls && cfg.siteUrls[0]) || null;

  // ---- bij het opstarten alles klaarzetten; in productie start de server niet als er iets kapot is
  let klaar;
  try {
    klaar = bouw();
  } catch (e) {
    if (productie) throw e;
    log.fout('site kapot', { melding: e.message });
    klaar = null;
  }
  ctx.site = klaar;

  function bouw() {
    const sprite = maakSprite();
    const kern = maakKern(sprite.stijl) + (testfase ? '\n' + TESTFASE_CSS : '');
    const kernHash = crypto.createHash('sha256').update(kern).digest('base64');
    const css = maakBestand('site', 'css', zonderCommentaar(lees(path.join(SITE, 'site.css'))));
    const js = maakBestand('site', 'js', lees(path.join(SITE, 'site.js')));
    // toegang en account (M5-03): eigen css, alleen op die pagina’s
    const toegangPad = path.join(SITE, 'site-toegang.css');
    const toegangCss = fs.existsSync(toegangPad) ? maakBestand('toegang', 'css', zonderCommentaar(lees(toegangPad))) : null;
    const sj = maakSjabloon(lees(path.join(SITE, 'sjabloon.html')), { publicMap: PUBLIC });
    const feiten = F.feiten();
    const openGezien = new Set();
    const h = maakHulpjes({ feiten, productie, sprite, openGezien, betalen: !!(ctx.betaal && ctx.betaal.aan), open: cfg.open });
    const k = h.kader;
    const csp = ["default-src 'self'", "script-src 'self'", "script-src-attr 'none'", `style-src 'self' 'sha256-${kernHash}'`,
      "style-src-attr 'none'", "img-src 'self' data:", "font-src 'self'", "connect-src 'self'", "media-src 'self'",
      "manifest-src 'self'", "worker-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'self'",
      "frame-ancestors 'none'"].join('; ');
    const vast = {
      KERN: kern, SITE_CSS: css.url, SITE_JS: js.url, SPRITE: sprite.html,
      NAAR_INHOUD: escH(k.kop.naarInhoudKnop), MERK_LINK: escH(k.kop.merkLink), ONDERTITEL: escH(k.kop.ondertitel),
      INLOGGEN: escH(k.kop.inloggenKnop), SPEEL: escH(k.kop.speelKnop), VERDER: escH(k.kop.verderKnop),
      VOET: voet(h, testfase) + (testfase ? TESTFASE_LINT : ''), EXTRA_CSS: '', SEO: '', OG_TYPE: 'website'
    };
    const seo = SEO.maak({ siteUrl, productie, h, TABS });
    const paginas = new Map();
    for (const p of ALLE) {
      const tekstPagina = T.pagina(p.tekst);
      const viewBestand = path.join(SITE, `v-${p.view || p.naam}.js`);
      const view = fs.existsSync(viewBestand) ? require(viewBestand) : null;
      const hp = Object.assign({ pagina: p }, h);
      // een view mag zelf titel, beschrijving en alt geven (view.meta), voor pagina’s zonder blok voor_zoekmachines
      const meta = view && view.meta ? view.meta(hp) : null;
      const zoek = meta || tekstPagina.zoek || eersteBlok(tekstPagina, 'voor_zoekmachines') || {};
      const titel = h.tekst(zoek.titel);
      const beschrijving = h.tekst(zoek.beschrijving);
      if (!titel || !beschrijving) throw new Error(`site: ${p.pad} heeft geen titel of beschrijving`);
      const altBlok = meta || (tekstPagina.zoek ? tekstPagina.zoek : (((tekstPagina.voor_zoekmachines || {}).blokken || []).find(b => b.alt) || {}));
      const vulPagina = main => {
        let html = sj.vul(Object.assign({}, vast, {
          TAB: p.tab || p.kleur || 'start', TITEL: escH(titel), OG_TITEL: escH(titel), BESCHRIJVING: escH(beschrijving),
          OG_ALT: escH(h.tekst(altBlok.alt || '') || titel), CANONICAL: escH((siteUrl || '') + p.pad),
          ROBOTS: indexeer ? ROBOTS_INDEX : 'noindex,nofollow', TABBALK: tabbalk(h, p.tab), MAIN: main.replace('<!--banner-beeld-->', h.bannerBeeld(p)),
          SEO: seo.kop(p, { titel, beschrijving, alt: h.tekst(altBlok.alt || '') }), OG_TYPE: seo.ogType(p)
        }));
        if (/\{[a-z_][a-z0-9_]*\}|\[\[|\bundefined\b|\bNaN\b/.test(html.replace(/<style>[\s\S]*?<\/style>/, ''))) {
          throw new Error(`site: ${p.pad} heeft een plaatshouder of undefined in de html`);
        }
        if (testfase) html = metTestfase(html, p.pad);
        return html;
      };
      const main = view ? view(hp) : (p.naam === 'start' ? renderStart(h) : renderTab(h, TABS.find(t => t.naam === p.naam)));
      const b = maakBestand(p.naam, 'html', vulPagina(main));
      // zoeken zonder script (M5-T /hulp, ontwerp 08 §10): GET <pad>?z=… rendert de pagina opnieuw met view.zoek(h, term)
      if (view && view.zoek) {
        b.zoek = term => {
          const ruw = Buffer.from(vulPagina(view.zoek(hp, term)));
          return { ruw, gz: zlib.gzipSync(ruw, { level: 6 }), br: zlib.brotliCompressSync(ruw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }),
            hash: crypto.createHash('sha256').update(ruw).digest('hex').slice(0, 10), type: b.type };
        };
      }
      paginas.set(p.pad, Object.assign(b, { pagina: p, titel, beschrijving }));
    }
    if (openGezien.size) log.info('site: open punten weggelaten', { aantal: openGezien.size });
    // M5-03: pagina’s die per verzoek renderen (toegang en account, routes/auth.js met v-toegang.js en v-account.js).
    // Zelfde sjabloon, kop en voet; geen tab actief; altijd noindex,follow (08-teksten/15).
    // opties: tab (tabkleur in data-tab; een echte tab wordt ook actief in de tabbalk), robots (standaard noindex,follow),
    // css: false laat site-toegang.css weg (foutpagina’s)
    const losPagina = ({ pad, titel, beschrijving, main, tab, robots, css: extra }) => (testfase ? metTestfase : x => x)(sj.vul(Object.assign({}, vast, {
      TAB: tab || 'start', TITEL: escH(titel), OG_TITEL: escH(titel), BESCHRIJVING: escH(beschrijving), OG_ALT: escH(titel),
      CANONICAL: escH((siteUrl || '') + pad), ROBOTS: escH(robots || 'noindex,follow'),
      TABBALK: tabbalk(h, TABS.some(t => t.naam === tab) ? tab : null), MAIN: main,
      EXTRA_CSS: toegangCss && extra !== false ? `<link rel="stylesheet" href="${toegangCss.url}">` : '',
      SEO: seo.kop({ pad, tab: TABS.some(t => t.naam === tab) ? tab : null, geenKruimel: (!robots || /noindex/.test(robots)) && !ALLE.some(x => x.pad === pad) }, { titel, beschrijving })
    })), pad);
    return { paginas, css, js, toegangCss, csp, kern, kernHash, open: [...openGezien], h, losPagina };
  }

  // ---- /site/: css en js uit het geheugen
  app.get(/^\/site\/(site|toegang)\.([0-9a-f]{10})\.(css|js)$/, (req, res) => {
    const m = /^\/site\/(site|toegang)\.([0-9a-f]{10})\.(css|js)$/.exec(req.path);
    const b = klaar && (m[1] === 'toegang' ? (m[3] === 'css' ? klaar.toegangCss : null) : m[3] === 'css' ? klaar.css : klaar.js);
    if (!b || b.hash !== m[2]) return res.status(404).set('Cache-Control', 'no-store').type('text/plain').send('Niet gevonden');
    stuurBuffer(req, res, b, JAAR);
  });

  // ---- doorverwijzingen
  const naarSite = (req, pad) => (productie && siteUrl ? siteUrl + pad : pad);
  const BEKEND = new Set(ALLE.map(p => p.pad).concat(Object.keys(OUD), Object.keys(TIJDELIJK)));

  // productie: elke andere host dan de eigen site (Railway-adres, www.) gaat naar SITE_URL, voor de sitepagina’s
  function eigenHost(req) {
    if (!productie || !siteUrl) return true;
    return req.get('host') === new URL(siteUrl).host;
  }

  // beelden van de site (public/site/beeld/: sfeerbeelden van M5-04, telefoonkaders). Bij het opstarten in het geheugen,
  // SVG vooraf verpakt met brotli en gzip (de webp en jpg zijn al verpakt). Met ?v=<hash> uit de pagina een jaar immutable,
  // zonder een dag; sterke ETag.
  const BEELD_MAP = path.join(SITE, 'beeld');
  const BEELD_TYPE = { svg: 'image/svg+xml', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };
  const beelden = new Map();
  for (const f of fs.existsSync(BEELD_MAP) ? fs.readdirSync(BEELD_MAP) : []) {
    const m = /^[a-z0-9-]+\.(svg|webp|jpg|png)$/.exec(f);
    if (!m) continue;
    const ruw = fs.readFileSync(path.join(BEELD_MAP, f));
    const tekst = m[1] === 'svg';
    beelden.set(f, {
      ruw, type: BEELD_TYPE[m[1]], hash: crypto.createHash('sha1').update(ruw).digest('hex').slice(0, 10),
      gz: tekst ? zlib.gzipSync(ruw, { level: 9 }) : null,
      br: tekst ? zlib.brotliCompressSync(ruw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: ruw.length } }) : null
    });
  }
  app.get(/^\/site\/beeld\/([a-z0-9-]+\.(?:svg|webp|jpg|png))$/, (req, res, next) => {
    const b = beelden.get(req.params[0]);
    if (!b) return next();
    const cache = req.query.v === b.hash ? JAAR : 'public, max-age=86400';
    if (b.br) return stuurBuffer(req, res, b, cache);
    const tag = `"${b.hash}"`;
    res.set({ 'Content-Type': b.type, 'Cache-Control': cache, 'ETag': tag, 'X-Content-Type-Options': 'nosniff' });
    if ((req.get('if-none-match') || '').split(',').map(x => x.trim()).includes(tag)) return res.status(304).end();
    res.set('Content-Length', String(b.ruw.length)).status(200).end(req.method === 'HEAD' ? undefined : b.ruw);
  });

  // M5-09: robots.txt, sitemap.xml, deelbeelden, 410 voor geschrapte adressen en de 404 in de stijl van de site
  // testfase: geen sitemap (robots.txt sluit dan alles uit, want SEO.routes krijgt productie = indexeer)
  if (testfase) app.get('/sitemap.xml', (req, res) => res.status(404).set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }).type('text/plain').send('Niet gevonden'));
  SEO.routes(app, ctx, { klaar: () => klaar, ALLE, siteUrl, productie: indexeer });

  app.get('/.well-known/change-password', (req, res) => res.redirect(302, '/account#toegang'));

  // hoofdletters en een slash aan het eind weg, oude namen, andere host: in één stap naar het goede adres
  app.get(/^\/[^.]*$/i, (req, res, next) => {
    if (req.path === '/') return next();
    const schoon = req.path.toLowerCase().replace(/\/+$/, '') || '/';
    if (TIJDELIJK[schoon]) return res.set('Cache-Control', 'no-cache').redirect(302, naarSite(req, TIJDELIJK[schoon]));
    const famMatch = /^\/families\/([a-z0-9-]+)$/.exec(schoon);
    let doel = OUD[schoon] || (famMatch ? `/families#${famMatch[1]}` : null);
    if (!doel && schoon !== req.path && BEKEND.has(schoon)) doel = schoon;
    if (!doel && BEKEND.has(req.path) && !eigenHost(req)) doel = req.path;
    if (!doel) return next();
    const q = req.originalUrl.includes('?') && !doel.includes('#') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
    res.set('Cache-Control', 'no-cache').redirect(301, naarSite(req, doel) + q);
  });
  app.get(['/index.html', '/stad.html'], (req, res) => res.set('Cache-Control', 'no-cache').redirect(301, naarSite(req, OUD[req.path])));

  // ---- de pagina’s
  const asyncR = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  app.get(ALLE.map(p => p.pad), asyncR(async (req, res, next) => {
    if (req.path === '/') {
      // BOUWPLAN §3.2 punt 7
      if (req.query.login === '1') {
        const acc = ctx.db ? await compat.spelSessie(ctx, req) : null;
        return res.set('Cache-Control', 'no-store').redirect(302, acc && acc.status === 'actief' ? '/verhaal/start' : '/inloggen?terug=/verhaal/start');
      }
      if (req.query.register === '1') return res.set('Cache-Control', 'no-cache').redirect(301, naarSite(req, '/registreren'));
    }
    if (!eigenHost(req)) return res.set('Cache-Control', 'no-cache').redirect(301, naarSite(req, req.path));
    if (!klaar) return next(new Error('site niet gebouwd'));
    const b = klaar.paginas.get(req.path);
    if (!b) return next();
    res.set({
      'Content-Security-Policy': klaar.csp, 'Content-Language': 'nl', 'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Robots-Tag': indexeer ? ROBOTS_INDEX : 'noindex, nofollow'
    });
    // zoeken zonder script: een eigen antwoord per zoekterm, nooit in een zoekmachine
    const term = typeof req.query.z === 'string' ? req.query.z.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
    if (b.zoek && term) {
      res.set('X-Robots-Tag', 'noindex, nofollow');
      return stuurBuffer(req, res, b.zoek(term), 'private, no-cache');
    }
    stuurBuffer(req, res, b, 'no-cache');
  }));
};

module.exports.PAGINAS = PAGINAS;
module.exports.VOET = VOET;
module.exports.ALLE = ALLE;
module.exports.TABS = TABS;
module.exports.OUD = OUD;
module.exports.CASINO = CASINO;
module.exports.TIJDELIJK = TIJDELIJK;
module.exports.maakKern = maakKern;
module.exports.renderStart = renderStart;
module.exports.maakSprite = maakSprite;
module.exports.TESTFASE_LINT = TESTFASE_LINT;
