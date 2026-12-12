// Css-controles van het klikspel (ontwerp 03 §10 en "Hoe we testen" punt 1 en 2, BOUWPLAN M1-18).
// Draai met: node --test tests/eenheid/css.test.js
// Leest elk .css-bestand onder public/klik/src en faalt op:
//  - een losse kleur (hex, rgb(), hsl(), oklch(), ... of een kleurnaam) buiten 02-tokens.css en buiten een blok /* beeld */;
//  - !important buiten de laag hulp;
//  - een lettermaat onder 12 px, in px, of buiten de schaal (--t-*);
//  - transition of @keyframes op iets anders dan transform en opacity (ook transition zonder eigenschap: dat is "all");
//  - z-index buiten de stapel-tokens, breekpunten buiten 640/1024/1440, regels buiten een laag of in de verkeerde laag;
//  - tokens en fonts samen boven 8 KB (zonder commentaar).
// En draait scripts/kleur-check.js: Nacht en Dag moeten "Alles in orde" geven.
// Onderaan staat een bewust fout voorbeeld: de controle moet daar elke soort fout in vinden.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, 'public', 'klik', 'src');
const CSSMAP = path.join(SRC, 'css');
const KLEUR_CHECK = path.join(ROOT, 'scripts', 'kleur-check.js');

// ---------------------------------------------------------------- lezen

// Commentaar en strings worden spaties (regelnummers blijven kloppen). Een commentaar dat met "beeld" begint wordt een
// merkteken: vanaf daar tot het eind van het blok mogen eigen kleuren staan (illustraties, ontwerp 03 §10).
const BEELD = '\u0001';
function maakSchoon(css) {
  let uit = '';
  for (let i = 0; i < css.length;) {
    if (css.startsWith('/*', i)) {
      const eind = css.indexOf('*/', i + 2);
      const stuk = css.slice(i, eind < 0 ? css.length : eind + 2);
      const leeg = stuk.replace(/[^\n]/g, ' ');
      uit += /^\/\*\s*beeld\b/i.test(stuk) ? BEELD + leeg.slice(1) : leeg;
      i += stuk.length;
    } else if (css[i] === '"' || css[i] === "'") {
      const q = css[i];
      let j = i + 1;
      while (j < css.length && css[j] !== q) j += css[j] === '\\' ? 2 : 1;
      uit += q + css.slice(i + 1, j).replace(/[^\n]/g, ' ') + q;
      i = j + 1;
    } else uit += css[i++];
  }
  return uit;
}

// Loopt door de css en geeft declaraties en at-regels met hun omgeving terug.
function ontleed(css) {
  const schoon = maakSchoon(css);
  const decls = [], blokken = [], stapel = [];
  let begin = 0;
  const regel = pos => schoon.slice(0, pos).split('\n').length;
  const neemDecl = (eind) => {
    const ruw = schoon.slice(begin, eind);
    const tekst = ruw.replace(new RegExp(BEELD, 'g'), ' ').trim();
    if (stapel.length && tekst.includes(':') && !/^@/.test(tekst)) {
      const i = tekst.indexOf(':');
      const pos = begin + ruw.search(/\S/);
      decls.push({
        eigenschap: tekst.slice(0, i).trim().toLowerCase(),
        waarde: tekst.slice(i + 1).trim(),
        omgeving: stapel.map(s => s.kop),
        beeld: stapel.some(s => s.beeld),
        regel: regel(pos),
      });
    } else if (/^@/.test(tekst)) {
      blokken.push({ kop: tekst, omgeving: stapel.map(s => s.kop), regel: regel(begin), zonderBlok: true });
    }
  };
  let haakjes = 0;
  for (let i = 0; i < schoon.length; i++) {
    const c = schoon[i];
    if (c === '(') haakjes++;
    else if (c === ')') haakjes = Math.max(0, haakjes - 1);
    else if (c === BEELD && stapel.length) stapel[stapel.length - 1].beeld = true;
    if (haakjes) continue;
    if (c === '{') {
      const kop = schoon.slice(begin, i).replace(new RegExp(BEELD, 'g'), ' ').trim();
      blokken.push({ kop, omgeving: stapel.map(s => s.kop), regel: regel(i) });
      stapel.push({ kop, beeld: false });
      begin = i + 1;
    } else if (c === ';') {
      neemDecl(i);
      begin = i + 1;
    } else if (c === '}') {
      neemDecl(i);
      stapel.pop();
      begin = i + 1;
    }
  }
  if (schoon.slice(begin).trim()) neemDecl(schoon.length);
  return { decls, blokken };
}

// ---------------------------------------------------------------- regels

const KLEURNAMEN = ('aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood '
  + 'cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen '
  + 'darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray '
  + 'darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia '
  + 'gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender '
  + 'lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink '
  + 'lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta '
  + 'maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise '
  + 'mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid '
  + 'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red '
  + 'rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow '
  + 'springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen').split(' ');
const KLEURNAAM_RE = new RegExp(`(?<![\\w-])(${KLEURNAMEN.join('|')})(?![\\w-])`, 'i');
const KLEURFUNCTIE_RE = /(?<![\w-])(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;
const HEX_RE = /#[0-9a-f]{3,8}(?![\w-])/i;

const toegestaan = { stapel: /^var\(--stapel-[\w-]+\)$|^(auto|inherit|initial|unset|revert)$/ };
const BREEKPUNTEN = new Set([640, 1024, 1440]);
const TIJD_OF_CURVE = /^(-?[\d.]+m?s|ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end|normal|allow-discrete|(cubic-bezier|steps|linear|var|calc)\(.*\))$/i;
const BEWEEGBAAR = new Set(['transform', 'opacity']);

// Laag die bij een bestand hoort (ontwerp 03 §10, specialist 03-ui/02 §3.2).
function verwachteLaag(rel) {
  const r = rel.split(path.sep).join('/');
  if (/^css\/0[12]-/.test(r)) return 'tokens';
  if (/^css\/03-/.test(r)) return 'reset';
  if (/^css\/04-/.test(r)) return 'basis';
  if (/^css\/10-/.test(r)) return 'opbouw';
  if (/^css\/20-schil\//.test(r)) return 'schil';
  if (/^css\/30-componenten\//.test(r)) return 'componenten';
  if (/^css\/40-schermen\//.test(r)) return 'schermen';
  if (/^css\/90-/.test(r)) return 'hulp';
  if (/^(mg|casino)\/css\//.test(r)) return 'spellen';
  if (/^oud\/css\//.test(r)) return 'oud';
  return null;
}

// Zet een lengte om naar px voor de lettermaat; null als het geen vaste lengte is.
function naarPx(getal, eenheid) {
  const n = parseFloat(getal);
  switch (eenheid.toLowerCase()) {
    case 'px': return n;
    case 'pt': return n * 4 / 3;
    case 'rem': case 'em': return n * 16;
    case '%': return n * 16 / 100;
    default: return null;
  }
}

// Splitst op komma's buiten haakjes.
function splitsKomma(w) {
  const uit = []; let d = 0, s = 0;
  for (let i = 0; i < w.length; i++) {
    if (w[i] === '(') d++; else if (w[i] === ')') d--;
    else if (w[i] === ',' && !d) { uit.push(w.slice(s, i)); s = i + 1; }
  }
  uit.push(w.slice(s));
  return uit.map(x => x.trim()).filter(Boolean);
}
// Splitst op spaties buiten haakjes.
function splitsSpatie(w) {
  const uit = []; let d = 0, s = 0;
  for (let i = 0; i <= w.length; i++) {
    if (w[i] === '(') d++; else if (w[i] === ')') d--;
    else if ((i === w.length || /\s/.test(w[i])) && !d) { if (i > s) uit.push(w.slice(s, i)); s = i + 1; }
  }
  return uit;
}

// Geeft een lijst met fouten ("bestand:regel soort: uitleg") voor één css-bestand.
function controleerCss(rel, css) {
  const fouten = [];
  const naam = path.basename(rel);
  const isTokens = naam === '02-tokens.css';
  const fout = (regel, soort, tekst) => fouten.push(`${rel}:${regel} ${soort}: ${tekst}`);
  const { decls, blokken } = ontleed(css);
  const laag = verwachteLaag(rel);

  for (const d of decls) {
    const { eigenschap: e, waarde: w, regel } = d;
    const zonderUrl = w.replace(/url\([^)]*\)/gi, 'url()');
    const lagen = d.omgeving.filter(k => /^@layer\b/.test(k)).map(k => k.replace(/^@layer\s+/, '').trim());
    const inKeyframes = d.omgeving.some(k => /^@(-webkit-)?keyframes\b/.test(k));
    const isFontFace = d.omgeving.some(k => /^@font-face\b/.test(k));

    // laag
    if (!lagen.length) fout(regel, 'laag', `${e} staat buiten een @layer`);
    else if (laag && lagen[0] !== laag) fout(regel, 'laag', `hoort in laag ${laag}, staat in ${lagen[0]}`);

    // losse kleuren
    if (!isTokens && !d.beeld && !isFontFace) {
      const m = zonderUrl.match(HEX_RE) || zonderUrl.match(KLEURFUNCTIE_RE) || zonderUrl.replace(/var\([^)]*\)/g, '').match(KLEURNAAM_RE);
      if (m) fout(regel, 'kleur', `losse kleur "${m[0]}" in ${e}; gebruik een token uit 02-tokens.css`);
    }

    // !important
    if (/!\s*important/i.test(w) && !lagen.includes('hulp')) fout(regel, 'important', `!important in ${e} buiten de laag hulp`);

    // lettermaat
    const isMaatToken = /^--t-[\w-]+$/.test(e);
    if (e === 'font-size' || e === 'font' || isMaatToken) {
      const kaal = w.replace(/!\s*important/i, '').replace(/var\([^)]*\)/g, ' ');
      for (const m of kaal.matchAll(/(?<![\w.-])(\d*\.?\d+)(px|pt|rem|em|%)(?![\w-])/gi)) {
        if (e === 'font' && kaal.slice(0, m.index).includes('/')) continue; // regelhoogte na de schuine streep
        const px = naarPx(m[1], m[2]);
        if (px !== null && px < 12 - 1e-9) fout(regel, 'letter', `lettermaat ${m[0]} is onder 12 px`);
        if (/^(px|pt)$/i.test(m[2])) fout(regel, 'letter', `lettermaat ${m[0]} in ${m[2]}; letters in rem, zodat de instelling van de speler meetelt`);
      }
      if (e === 'font-size' && !isTokens && !/var\(--t-[\w-]+\)/.test(w) && !/^(inherit|initial|unset|revert)$/.test(w.trim()))
        fout(regel, 'letter', `font-size "${w}" komt niet uit de schaal (--t-xs tot --t-4xl)`);
    }

    // beweging
    if (e === 'transition' || e === 'transition-property') {
      for (const deel of splitsKomma(w.replace(/!\s*important/i, ''))) {
        if (deel === 'none') continue;
        const eig = splitsSpatie(deel).filter(t => !TIJD_OF_CURVE.test(t));
        const p = e === 'transition-property' ? deel : (eig[0] || 'all');
        if (!BEWEEGBAAR.has(p.toLowerCase())) fout(regel, 'beweging', `transition op "${p}"; alleen transform en opacity`);
      }
    }
    if (inKeyframes && !BEWEEGBAAR.has(e) && e !== 'animation-timing-function' && e !== 'animation-composition')
      fout(regel, 'beweging', `@keyframes verandert ${e}; alleen transform en opacity`);

    // stapel
    if (e === 'z-index' && !toegestaan.stapel.test(w.trim())) fout(regel, 'stapel', `z-index ${w}; alleen var(--stapel-*)`);
  }

  for (const b of blokken) {
    if (/^@media\b/.test(b.kop)) {
      for (const m of b.kop.matchAll(/(\d*\.?\d+)(px|em|rem)\b/g)) {
        if (m[2] !== 'px' || !BREEKPUNTEN.has(Number(m[1]))) fout(b.regel, 'breekpunt', `${m[0]} in "${b.kop}"; alleen 640, 1024 of 1440 px`);
      }
    }
    if (/^@layer\b/.test(b.kop) && b.zonderBlok && !/^00-/.test(naam)) fout(b.regel, 'laag', 'de volgorde van de lagen staat alleen in 00-lagen.css');
  }
  return fouten;
}

// ---------------------------------------------------------------- benoemde uitzonderingen
// Opruimronde 12 december (integrator): wat mechanisch kon is opgelost (beeldblokken gemarkeerd met /* beeld */, z-index
// -1/0/1 als stapel-token, !important vervangen door een preciezere kiezer). Wat hieronder staat zou het beeld veranderen
// als het "opgelost" werd. Elke uitzondering geldt voor één bestand en één soort, alleen voor de genoemde waarden, met de
// reden erbij. Een uitzondering die nergens meer nodig is, laat de test falen (zie onder): dan mag hij weg.
const PX_LETTER = m => new RegExp(`^(lettermaat (${m})px (is onder 12 px|in px)|font-size "(${m})px" komt niet uit de schaal)`);
const UITZONDERINGEN = [
  // getekende casinotafels en kaarten: de letters staan óp de tekening (kaartwaarde, vak op het laken, vermenigvuldiger in
  // de lucht) en schalen met de tekening mee in vaste pixels; met rem zou de tekst bij "grote letters" uit het vak lopen
  { bestand: 'casino/css/spel/spel-baccarat.css', soort: 'letter', mag: PX_LETTER('11|10'), reden: 'letters op het getekende laken' },
  { bestand: 'casino/css/spel/spel-holdem.css', soort: 'letter', mag: PX_LETTER('9'), reden: 'letters op het getekende laken' },
  { bestand: 'casino/css/spel/spel-hoogvlieger.css', soort: 'letter', mag: PX_LETTER('56|72'), reden: 'vermenigvuldiger in de getekende lucht' },
  { bestand: 'casino/css/spel/spel-kaarten.css', soort: 'letter', mag: PX_LETTER('15|11|10'), reden: 'waarde en kleur op de getekende kaart' },
  { bestand: 'casino/css/spel/spel-videopoker.css', soort: 'letter', mag: PX_LETTER('11'), reden: 'uitbetaaltabel op de getekende kast' },
  // het seizoenspad: het nummer staat in de hoek van een tegel van 1/10 van de breedte; groter past het niet
  { bestand: 'css/30-componenten/doelen.css', soort: 'letter', mag: PX_LETTER('10|8'), reden: 'nummer in de hoek van een trede' },
  // de paskamer is een beeld met vaste maten (--uit-pop): de namen onder de plekken naast de pop passen alleen zo
  { bestand: 'css/40-schermen/uitrusting.css', soort: 'letter', mag: PX_LETTER('10|9\\.5|11'), reden: 'namen op het podium (beeld)' },
  // de maker: aan het personage wordt niet meer ontwikkeld (STIJL.md, 12 december); 13 px valt tussen --t-xs en --t-s
  { bestand: 'css/40-schermen/maker.css', soort: 'letter', mag: /^font-size "\.8125rem" komt niet uit de schaal/, reden: 'personage bevroren' },
  // een lokale stapel binnen een sfeerbeeld met isolation:isolate (doek, verloop, pop, tekst): de getallen gelden alleen
  // binnen dat beeld en er zijn meer lagen dan stapel-onder, -basis en -boven
  { bestand: 'css/30-componenten/doelen.css', soort: 'stapel', mag: /^z-index 2;/, reden: 'lokale stapel in het sfeerbeeld' },
  { bestand: 'css/40-schermen/achtergrond.css', soort: 'stapel', mag: /^z-index 2;/, reden: 'lokale stapel in het sfeerbeeld' },
  { bestand: 'css/40-schermen/kopbeeld.css', soort: 'stapel', mag: /^z-index (2|-2|-3);/, reden: 'lokale stapel in het sfeerbeeld' },
  { bestand: 'css/40-schermen/maker.css', soort: 'stapel', mag: /^z-index (-2|-3);/, reden: 'lokale stapel in het toneel' },
  { bestand: 'css/40-schermen/uiterlijk.css', soort: 'stapel', mag: /^z-index 2;/, reden: 'lokale stapel in het sfeerbeeld' },
  { bestand: 'css/40-schermen/jij.css', soort: 'stapel', mag: /^z-index calc\(var\(--stapel-boven\) \+ 1\);/, reden: 'net boven een laag in het familiewapen en de kop' },
  // minder beweging: deze regels moeten elke animatie uit elke laag overschrijven
  { bestand: 'css/30-componenten/doelen.css', soort: 'important', mag: /^!important in (display|animation) buiten de laag hulp/, reden: 'minder beweging' },
  // eigen breekpunten waar het scherm op die breedte breekt (kop met tekst over het beeld, rijen die anders niet passen);
  // naar 640 of 1024 schuiven verandert hoe het scherm er op die breedtes uitziet
  { bestand: 'css/30-componenten/doelen.css', soort: 'breekpunt', mag: /^(520|420)px in /, reden: 'sfeerbeeld en contractrij op smalle telefoons' },
  { bestand: 'css/40-schermen/achtergrond.css', soort: 'breekpunt', mag: /^(520|1240)px in /, reden: 'sfeerbeeld op smalle telefoons; vier kaarten naast elkaar' },
  { bestand: 'css/40-schermen/autos.css', soort: 'breekpunt', mag: /^700px in /, reden: 'garage in twee kolommen' },
  { bestand: 'css/40-schermen/beurs.css', soort: 'breekpunt', mag: /^(360|400)px in /, reden: 'koerstabel op de smalste telefoons' },
  { bestand: 'css/40-schermen/jij.css', soort: 'breekpunt', mag: /^480px in /, reden: 'rijen van Jij op smalle telefoons' },
  { bestand: 'css/40-schermen/uiterlijk.css', soort: 'breekpunt', mag: /^520px in /, reden: 'sfeerbeeld en kassa op smalle telefoons' },
  { bestand: 'css/40-schermen/uitrusting.css', soort: 'breekpunt', mag: /^(700|1280)px in /, reden: 'lage telefoons (hoogte); drie kolommen op brede schermen' }
];
const gebruikt = new Set();
function uitgezonderd(f) {
  const m = /^(\S+):\d+ (\w+): (.*)$/.exec(f);
  if (!m) return false;
  const u = UITZONDERINGEN.find(x => x.bestand === m[1].split(path.sep).join('/') && x.soort === m[2] && x.mag.test(m[3]));
  if (u) gebruikt.add(u);
  return !!u;
}

function alleCss(map) {
  if (!fs.existsSync(map)) return [];
  const uit = [];
  for (const d of fs.readdirSync(map, { withFileTypes: true })) {
    const p = path.join(map, d.name);
    if (d.isDirectory()) uit.push(...alleCss(p));
    else if (d.name.endsWith('.css')) uit.push(p);
  }
  return uit.sort();
}

// ---------------------------------------------------------------- tests

test('de vaste bestanden van het css-fundament bestaan', () => {
  for (const n of ['00-lagen', '01-fonts', '02-tokens', '03-reset', '04-basis', '10-opbouw', '90-hulp'])
    assert.ok(fs.existsSync(path.join(CSSMAP, n + '.css')), `${n}.css ontbreekt`);
  assert.ok(fs.existsSync(path.join(ROOT, 'public', 'fonts', 'bitter-nl-700.woff2')), 'bitter-nl-700.woff2 ontbreekt');
});

test('00-lagen.css zet de volgorde van de lagen', () => {
  const css = maakSchoon(fs.readFileSync(path.join(CSSMAP, '00-lagen.css'), 'utf8'));
  assert.match(css.trim(), /^@layer reset, tokens, basis, opbouw, schil, componenten, schermen, spellen, hulp, oud;$/);
});

test('elk css-bestand van het klikspel volgt de regels', () => {
  const bestanden = alleCss(SRC);
  assert.ok(bestanden.length >= 7);
  const fouten = [];
  for (const p of bestanden) fouten.push(...controleerCss(path.relative(SRC, p), fs.readFileSync(p, 'utf8')));
  assert.deepEqual(fouten.filter(f => !uitgezonderd(f)), []);
  // elke uitzondering is nog nodig; anders mag hij uit de lijst
  assert.deepEqual(UITZONDERINGEN.filter(u => !gebruikt.has(u)).map(u => `${u.bestand} ${u.soort}`), [], 'uitzondering niet meer nodig');
  for (const u of UITZONDERINGEN) assert.ok(u.reden, `${u.bestand} ${u.soort}: reden ontbreekt`);
});

test('tokens en fonts samen hooguit 8 KB zonder commentaar', () => {
  let n = 0;
  for (const f of ['01-fonts.css', '02-tokens.css'])
    n += Buffer.byteLength(fs.readFileSync(path.join(CSSMAP, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''));
  assert.ok(n <= 8 * 1024, `${n} bytes`);
});

test('de lettermaten in de tokens zijn rem en minstens 12 px', () => {
  const css = fs.readFileSync(path.join(CSSMAP, '02-tokens.css'), 'utf8');
  const maten = [...css.matchAll(/--t-(xs|s|m|l|xl|2xl|3xl|4xl):\s*([\d.]+)rem/g)];
  assert.equal(maten.length, 8);
  for (const m of maten) assert.ok(parseFloat(m[2]) >= .75, `--t-${m[1]}`);
});

test('fonts: font-display swap en de bestanden bestaan', () => {
  const css = fs.readFileSync(path.join(CSSMAP, '01-fonts.css'), 'utf8');
  const { blokken, decls } = ontleed(css);
  const urls = [...css.matchAll(/url\((\/fonts\/[^)]+)\)/g)].map(m => m[1]);
  assert.deepEqual(urls.sort(), ['/fonts/bitter-nl-700.woff2', '/fonts/schibsted-grotesk-latin-400-normal.woff2', '/fonts/schibsted-grotesk-latin-600-normal.woff2']);
  for (const u of urls) assert.ok(fs.existsSync(path.join(ROOT, 'public', u)), u);
  const metUrl = blokken.filter(b => b.kop === '@font-face').length;
  assert.ok(metUrl >= 3);
  assert.equal(decls.filter(d => d.eigenschap === 'font-display' && d.waarde === 'swap').length, 3);
  // elke reserve heeft berekende maten
  const reserves = css.split('@font-face').filter(s => /local\(/.test(s));
  assert.ok(reserves.length >= 4);
  for (const r of reserves) for (const k of ['size-adjust', 'ascent-override', 'descent-override', 'line-gap-override']) assert.match(r, new RegExp(k + ':'));
});

test('kleur-check zegt "Alles in orde" voor Nacht en Dag', () => {
  const uit = execFileSync(process.execPath, [KLEUR_CHECK], { encoding: 'utf8' });
  assert.match(uit, /## Nacht/);
  assert.match(uit, /## Dag/);
  assert.match(uit, /Alles in orde\s*$/);
});

test('kleur-check faalt met een foutcode op een slecht paar', () => {
  const { controleer } = require(KLEUR_CHECK);
  const goed = fs.readFileSync(path.join(CSSMAP, '02-tokens.css'), 'utf8');
  assert.equal(controleer(goed).fouten, 0);
  // Dag: tweede tekstregel bijna even licht als het vlak, en energie gelijk aan geld (kleurenblind niet te scheiden)
  const fout = goed.replace('--tekst-2:#43555E', '--tekst-2:#C8D0CC').replace('--energie:#0A4468', '--energie:#00633F');
  const r = controleer(fout);
  assert.ok(r.fouten > 0);
  assert.ok(r.regels.some(l => /^X tekst-2 op vlak:/.test(l)));
  assert.ok(r.regels.some(l => /^\s+kleinste afstand HUD.*X normaal/.test(l)));
  // ontbrekend token telt als fout
  assert.ok(controleer(goed.replace(/--gezocht:#F7716A;/, '')).fouten > 0);
  // en het script zelf stopt met exitcode 1
  const tmp = path.join(require('os').tmpdir(), `kleur-check-${process.pid}.css`);
  fs.writeFileSync(tmp, fout);
  try {
    assert.throws(() => execFileSync(process.execPath, [KLEUR_CHECK, tmp], { encoding: 'utf8', stdio: 'pipe' }), e => e.status === 1);
  } finally { fs.unlinkSync(tmp); }
});

// Bewust fout voorbeeld: elke regel moet hier minstens één keer afgaan.
const FOUT_VOORBEELD = `
@layer componenten{
.knop{color:#ff0000;background:rgb(0 0 0 / .5);border-color:white;z-index:5}
.knop--hoofd{color:var(--tekst)!important}
.klein{font-size:11px}
.kleiner{font-size:.7rem}
.los{font-size:1.1rem}
.kaart{transition:background var(--d-snel) var(--e-std)}
.kaart--b{transition:var(--d-snel)}
.kaart--c{transition:all .2s}
@media (width >= 900px){.kaart{margin:0}}
}
@keyframes groei{from{width:0}to{width:100%}}
.buiten{margin:0}
`;
// Goed voorbeeld: alles wat mag, ook een beeldblok met eigen kleuren.
const GOED_VOORBEELD = `
@layer componenten{
.knop{color:var(--tekst);background:color-mix(in oklab,var(--messing) var(--tint),transparent);z-index:var(--stapel-boven)}
.knop{transition:transform var(--d-druk) var(--e-std),opacity var(--d-snel) linear}
.kaart__titel{font:var(--g-kop) var(--t-l)/var(--l-l) var(--f-kop);font-size:clamp(var(--t-xl),9cqi,var(--t-4xl))}
.icoon{fill:currentColor;background:url("#rood")}
.straatbeeld{
  /* beeld */
  --_beeld-lucht:#0F1A2C;--_beeld-raam:rgb(255 210 120)}
@media (width >= 1024px){.kaart{display:grid}}
@keyframes melding-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
}
`;

test('de controle vindt elke fout in het bewust foute voorbeeld', () => {
  const f = controleerCss(path.join('css', '30-componenten', 'fout.css'), FOUT_VOORBEELD);
  const soorten = s => f.filter(x => x.includes(` ${s}: `));
  assert.ok(soorten('kleur').some(x => x.includes('#ff0000')), 'hex');
  assert.ok(soorten('kleur').some(x => x.includes('rgb(')), 'rgb()');
  assert.ok(soorten('kleur').some(x => x.includes('white')), 'kleurnaam');
  assert.equal(soorten('important').length, 1);
  assert.ok(soorten('letter').some(x => x.includes('11px is onder 12 px')));
  assert.ok(soorten('letter').some(x => x.includes('.7rem is onder 12 px')));
  assert.ok(soorten('letter').some(x => x.includes('"1.1rem" komt niet uit de schaal')));
  assert.ok(soorten('beweging').some(x => x.includes('"background"')));
  assert.equal(soorten('beweging').filter(x => x.includes('"all"')).length, 2, 'transition zonder eigenschap en transition:all');
  assert.ok(soorten('beweging').some(x => x.includes('@keyframes verandert width')));
  assert.ok(soorten('stapel').length === 1);
  assert.ok(soorten('breekpunt').some(x => x.includes('900px')));
  assert.ok(soorten('laag').some(x => x.includes('buiten een @layer')));
  // zelfde regels in een bestand van een andere map: verkeerde laag
  assert.ok(controleerCss(path.join('css', '90-hulp.css'), FOUT_VOORBEELD).some(x => x.includes('hoort in laag hulp, staat in componenten')));
});

test('de controle laat het goede voorbeeld door', () => {
  assert.deepEqual(controleerCss(path.join('css', '30-componenten', 'goed.css'), GOED_VOORBEELD), []);
  assert.deepEqual(controleerCss(path.join('css', '90-hulp.css'), '@layer hulp{.vh{position:absolute!important}}'), []);
});

module.exports = { controleerCss, ontleed };
