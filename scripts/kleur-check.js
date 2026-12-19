#!/usr/bin/env node
// Kleurcontrole van de tokens in Nacht en Dag (ontwerp 03 §2.2, "Hoe we testen" punt 1).
// Gebruik: node scripts/kleur-check.js [pad/naar/02-tokens.css]
// Rekent na:
//  - WCAG 2.2-contrast per paar: tekst minstens 4,5; randen, focus, meters, hitte en plekkleuren minstens 3;
//  - kleurenblindheid: de kleinste afstand tussen de HUD-kleuren (geld, zwart, energie, gezocht, messing) minstens 7 en
//    tussen de plekkleuren minstens 5, bij normaal zien, deuteranopie, protanopie en tritanopie. Simulatie volgens
//    Machado, Oliveira en Fernandes (2009), ernst 1,0; afstand in Oklab × 100.
// Eindigt met exitcode 1 als één paar de eis niet haalt of een token ontbreekt, anders "Alles in orde" en exitcode 0.
'use strict';
const fs = require('fs');
const path = require('path');

const STANDAARD = path.join(__dirname, '..', 'public', 'klik', 'src', 'css', '02-tokens.css');

// ---- tokens lezen ----

// Loopt door de css en geeft elk regelblok met zijn selector en de at-regels eromheen.
function blokken(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const uit = [], stapel = [];
  let begin = 0;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '{') {
      stapel.push({ kop: css.slice(begin, i).trim(), start: i + 1 });
      begin = i + 1;
    } else if (c === '}') {
      const b = stapel.pop();
      if (b) uit.push({ kop: b.kop, ouders: stapel.map(s => s.kop), inhoud: css.slice(b.start, i) });
      begin = i + 1;
    } else if (c === ';') begin = i + 1;
  }
  return uit;
}

// Alleen blokken die direct in een @layer staan (of los): niet binnen @media, want daar zitten voorkeuren, geen thema's.
function themaVars(css, selector) {
  const vars = {};
  for (const b of blokken(css)) {
    if (b.kop !== selector) continue;
    if (b.ouders.some(o => !/^@layer\b/.test(o))) continue;
    // alleen declaraties op het hoogste niveau van dit blok
    const plat = b.inhoud.replace(/\{[^{}]*\}/g, '');
    for (const m of plat.matchAll(/--([\w-]+)\s*:\s*([^;]+)/g)) vars[m[1]] = m[2].trim();
  }
  return vars;
}

function hexVan(vars, naam, diepte = 0) {
  const w = vars[naam];
  if (!w || diepte > 10) return null;
  if (/^#[0-9a-f]{6}$/i.test(w)) return w.toUpperCase();
  if (/^#[0-9a-f]{3}$/i.test(w)) return ('#' + w.slice(1).split('').map(x => x + x).join('')).toUpperCase();
  const v = w.match(/^var\(\s*--([\w-]+)\s*\)$/);
  return v ? hexVan(vars, v[1], diepte + 1) : null;
}

function leesThemas(css) {
  const nacht = themaVars(css, ':root');
  const dag = Object.assign({}, nacht, themaVars(css, ':root[data-thema="dag"]'));
  const los = vars => new Proxy(vars, { get: (t, k) => hexVan(t, k) });
  return { Nacht: los(nacht), Dag: los(dag) };
}

// ---- rekenen ----

const lin = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
const luminantie = h => { const c = lin(h); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
function contrast(a, b) { const x = luminantie(a), y = luminantie(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }

const ZIEN = {
  normaal: null,
  deuteranopie: [[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.011820, .042940, .968881]],
  protanopie: [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]],
  tritanopie: [[1.255528, -.076749, -.178779], [-.078411, .930809, .147602], [.004733, .691367, .303900]],
};
function oklab([r, g, b]) {
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .7936177850 * m - .0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .8086757660 * s];
}
function simuleer(h, m) {
  const c = lin(h);
  return m ? m.map(r => Math.min(1, Math.max(0, r[0] * c[0] + r[1] * c[1] + r[2] * c[2]))) : c;
}
function afstand(a, b, m) {
  const x = oklab(simuleer(a, m)), y = oklab(simuleer(b, m));
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

// ---- eisen ----

// [voorgrond, achtergrond, minimum]: 4,5 voor tekst, 3 voor randen, focus, meters, hitte en plekkleuren
const T = 4.5, G = 3;
const PAREN = [
  ['tekst', 'bg', T], ['tekst', 'bg-diep', T], ['tekst', 'vlak', T], ['tekst', 'vlak-2', T], ['tekst', 'vlak-3', T],
  ['tekst-2', 'bg', T], ['tekst-2', 'bg-diep', T], ['tekst-2', 'vlak', T], ['tekst-2', 'vlak-2', T], ['tekst-2', 'vlak-3', T],
  ['tekst-3', 'bg', T], ['tekst-3', 'bg-diep', T], ['tekst-3', 'vlak', T], ['tekst-3', 'vlak-2', T],
  ['op-messing', 'messing', T], ['op-messing', 'messing-licht', T],
  ['messing-tekst', 'vlak', T], ['messing-tekst', 'bg', T], ['messing-tekst', 'bg-diep', T],
  ['messing-lijn', 'vlak', G], ['messing-lijn', 'bg', G], ['messing-lijn', 'bg-diep', G], ['messing-lijn', 'vlak-3', G],
  ['geld', 'vlak', T], ['geld', 'vlak-2', T], ['geld', 'bg-diep', T],
  ['zwart', 'vlak', T], ['zwart', 'vlak-2', T], ['zwart', 'bg-diep', T],
  ['energie', 'vlak', T], ['energie', 'bg-diep', T],
  ['gezocht', 'vlak', T], ['gezocht', 'vlak-2', T], ['gezocht', 'bg-diep', T],
  ['let-op', 'vlak', T],
  ['hitte-1', 'bg-diep', G], ['hitte-2', 'bg-diep', G], ['hitte-3', 'bg-diep', G], ['hitte-4', 'bg-diep', G], ['hitte-5', 'bg-diep', G],
  ['gratis', 'vlak', T], ['vip', 'vlak', T], ['vip', 'vip-vlak', T], ['hr', 'hr-vlak', T], ['hr', 'hr-vlak-2', T],
  ['deel-misdaden', 'bg-diep', G], ['deel-geld', 'bg-diep', G], ['deel-casino', 'bg-diep', G], ['deel-jij', 'bg-diep', G], ['deel-stad', 'bg-diep', G],
  ['deel-misdaden', 'bg', G], ['deel-geld', 'bg', G], ['deel-casino', 'bg', G], ['deel-jij', 'bg', G], ['deel-stad', 'bg', G],
  ['zeld-gewoon', 'vlak', T], ['zeld-ongewoon', 'vlak', T], ['zeld-zeldzaam', 'vlak', T], ['zeld-episch', 'vlak', T], ['zeld-legendarisch', 'vlak', T],
  ['lijn-invoer', 'bg-diep', G], ['lijn-invoer', 'bg', G], ['lijn-invoer', 'vlak', G], ['lijn-invoer', 'vlak-2', G],
  ['focus-kleur', 'bg', G], ['focus-kleur', 'bg-diep', G], ['focus-kleur', 'vlak', G], ['focus-kleur', 'vlak-2', G],
];
// staan naast elkaar en moeten bij elke vorm van zien uit elkaar te houden zijn
const SETS = [
  { titel: 'HUD', namen: ['geld', 'zwart', 'energie', 'gezocht', 'messing'], min: 7 },
  { titel: 'plekken', namen: ['deel-misdaden', 'deel-geld', 'deel-casino', 'deel-jij', 'deel-stad'], min: 5 },
];

// Geeft {regels, fouten}; regels zijn de uitvoer per thema, fouten het aantal paren of sets dat niet slaagt.
function controleer(css) {
  const regels = [];
  let fouten = 0;
  for (const [naam, t] of Object.entries(leesThemas(css))) {
    regels.push('## ' + naam);
    for (const [a, b, min] of PAREN) {
      if (!t[a] || !t[b]) { regels.push(`X ontbreekt: --${!t[a] ? a : b}`); fouten++; continue; }
      const r = contrast(t[a], t[b]), ok = r >= min;
      if (!ok) fouten++;
      regels.push(`${ok ? '  ' : 'X '}${a} op ${b}: ${t[a]} / ${t[b]} = ${r.toFixed(2)} (min ${min})`);
    }
    for (const set of SETS) {
      const mist = set.namen.filter(n => !t[n]);
      if (mist.length) { regels.push(`X ontbreekt: ${mist.map(n => '--' + n).join(', ')}`); fouten++; continue; }
      const delen = [];
      for (const [vorm, m] of Object.entries(ZIEN)) {
        let laag = [Infinity, ''];
        for (let i = 0; i < set.namen.length; i++) for (let j = i + 1; j < set.namen.length; j++) {
          const d = afstand(t[set.namen[i]], t[set.namen[j]], m);
          if (d < laag[0]) laag = [d, set.namen[i] + '/' + set.namen[j]];
        }
        const ok = laag[0] >= set.min;
        if (!ok) fouten++;
        delen.push(`${ok ? '' : 'X '}${vorm} ${laag[0].toFixed(1)} (${laag[1]})`);
      }
      regels.push(`  kleinste afstand ${set.titel} (min ${set.min}): ${delen.join(' · ')}`);
    }
  }
  return { regels, fouten };
}

module.exports = { controleer, contrast, afstand, leesThemas, PAREN, SETS };

if (require.main === module) {
  const pad = process.argv[2] || STANDAARD;
  let css;
  try { css = fs.readFileSync(pad, 'utf8'); } catch (e) { console.error('Kan ' + pad + ' niet lezen'); process.exit(1); }
  const { regels, fouten } = controleer(css);
  console.log(regels.join('\n'));
  console.log(fouten ? `\n${fouten} fout(en)` : '\nAlles in orde');
  process.exitCode = fouten ? 1 : 0;
}
