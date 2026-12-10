// Contrast (WCAG 2.2) en kleurenblindheid van de tokens in Nacht en Dag. Gebruik: node controle-contrast.js tokens.css
// Faalt (exitcode 1) als een tekstpaar onder 4,5, een rand- of focuspaar onder 3 of een HUD-paar onder de afstand zakt.
// Kleurenblindheid: simulatie volgens Machado, Oliveira en Fernandes (2009), ernst 1,0; afstand in Oklab × 100.
const fs = require('fs');
const css = fs.readFileSync(process.argv[2] || __dirname + '/tokens.css', 'utf8');
function blok(sel) { const i = css.indexOf(sel); if (i < 0) return ''; const s = css.indexOf('{', i); let d = 0, j = s; for (; j < css.length; j++) { if (css[j] == '{') d++; if (css[j] == '}') { d--; if (!d) break } } return css.slice(s + 1, j) }
function vars(b) { const o = {}; for (const m of b.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})\b/g)) o[m[1]] = m[2]; return o }
const nacht = vars(blok(':root{')); const dag = Object.assign({}, nacht, vars(blok(':root[data-thema="dag"]')));

const lin = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
const L = h => { const c = lin(h); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2] };
const R = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) };
const M = {
  normaal: null,
  deuteranopie: [[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.011820, .042940, .968881]],
  protanopie: [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]],
  tritanopie: [[1.255528, -.076749, -.178779], [-.078411, .930809, .147602], [.004733, .691367, .303900]],
};
function oklab([r, g, b]) {
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .7936177850 * m - .0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .8086757660 * s];
}
const sim = (h, m) => { const c = lin(h); if (!m) return c; return m.map(r => Math.min(1, Math.max(0, r[0] * c[0] + r[1] * c[1] + r[2] * c[2]))) };
const afstand = (a, b, m) => { const x = oklab(sim(a, m)), y = oklab(sim(b, m)); return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) };

// [voorgrond, achtergrond, minimum]: 4,5 voor tekst, 3 voor randen, focus, meters en grote koppen
const T = 4.5, G = 3;
const paren = [
  ['tekst', 'bg', T], ['tekst', 'vlak', T], ['tekst', 'vlak-3', T], ['tekst-2', 'vlak', T], ['tekst-2', 'vlak-2', T], ['tekst-2', 'vlak-3', T],
  ['tekst-3', 'bg', T], ['tekst-3', 'vlak', T], ['tekst-3', 'vlak-2', T],
  ['op-messing', 'messing', T], ['messing-tekst', 'vlak', T], ['messing-tekst', 'bg', T], ['messing-lijn', 'vlak', G], ['messing-lijn', 'bg', G], ['messing-lijn', 'vlak-3', G],
  ['geld', 'vlak', T], ['geld', 'vlak-2', T], ['zwart', 'vlak', T], ['zwart', 'vlak-2', T], ['energie', 'vlak', T], ['energie', 'bg-diep', T],
  ['gezocht', 'vlak', T], ['gezocht', 'vlak-2', T], ['let-op', 'vlak', T],
  ['hitte-1', 'bg-diep', G], ['hitte-2', 'bg-diep', G], ['hitte-3', 'bg-diep', G], ['hitte-4', 'bg-diep', G], ['hitte-5', 'bg-diep', G],
  ['gratis', 'vlak', T], ['vip', 'vlak', T], ['vip', 'vip-vlak', T], ['hr', 'hr-vlak', T], ['hr', 'hr-vlak-2', T],
  ['deel-straat', 'bg-diep', G], ['deel-geld', 'bg-diep', G], ['deel-casino', 'bg-diep', G], ['deel-jij', 'bg-diep', G], ['deel-stad', 'bg-diep', G],
  ['deel-straat', 'bg', G], ['deel-casino', 'bg', G],
  ['zeld-gewoon', 'vlak', T], ['zeld-ongewoon', 'vlak', T], ['zeld-zeldzaam', 'vlak', T], ['zeld-episch', 'vlak', T], ['zeld-legendarisch', 'vlak', T],
  ['lijn-invoer', 'bg-diep', G], ['lijn-invoer', 'vlak', G], ['lijn-invoer', 'vlak-2', G],
  ['focus-kleur', 'bg', G], ['focus-kleur', 'vlak', G], ['focus-kleur', 'vlak-2', G], ['focus-kleur', 'bg-diep', G],
];
// HUD-set: staan naast elkaar in de HUD, moeten bij elke vorm van zien uit elkaar te houden zijn
const HUD = ['geld', 'zwart', 'energie', 'gezocht', 'messing'], HUD_MIN = 7;
const DEEL = ['deel-straat', 'deel-geld', 'deel-casino', 'deel-jij', 'deel-stad'], DEEL_MIN = 5;

let fout = 0;
for (const [naam, t] of [['Nacht', nacht], ['Dag', dag]]) {
  console.log('## ' + naam);
  for (const [a, b, min] of paren) {
    if (!t[a] || !t[b]) { console.log(`ONTBREEKT ${a} of ${b}`); fout++; continue }
    const r = R(t[a], t[b]), ok = r >= min; if (!ok) fout++;
    console.log(`${ok ? '  ' : 'X '}${a} op ${b}: ${t[a]} / ${t[b]} = ${r.toFixed(2)} (min ${min})`);
  }
  for (const [set, min, titel] of [[HUD, HUD_MIN, 'HUD'], [DEEL, DEEL_MIN, 'plekken']]) {
    const regels = [];
    for (const [vorm, m] of Object.entries(M)) {
      let laag = [1e9, ''];
      for (let i = 0; i < set.length; i++) for (let j = i + 1; j < set.length; j++) { const d = afstand(t[set[i]], t[set[j]], m); if (d < laag[0]) laag = [d, set[i] + '/' + set[j]] }
      const ok = laag[0] >= min; if (!ok) fout++;
      regels.push(`${ok ? '' : 'X '}${vorm} ${laag[0].toFixed(1)} (${laag[1]})`);
    }
    console.log(`  kleinste afstand ${titel} (min ${min}): ` + regels.join(' · '));
  }
}
console.log(fout ? `\n${fout} fout(en)` : '\nAlles in orde');
process.exitCode = fout ? 1 : 0;
