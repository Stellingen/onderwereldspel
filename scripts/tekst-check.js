#!/usr/bin/env node
// Controleert spelersteksten op de regels uit gedeeld/teksten/regels.js (BOUWPLAN M1-21, ontwerp 03 §7, 08 §12).
//
// Leest standaard public/klik/src/teksten/ en gedeeld/site/teksten/ (zodra die bestaan), plus elke map of elk bestand dat je
// meegeeft. Soorten bestanden:
//   .js .mjs  de tekenreeksen in de code (sleutels, commentaar en paden niet); ${...} telt als plaatshouder
//   .json     elke tekenreeks als waarde
//   .md       de regels die met `>` beginnen (zo staan de siteteksten in docs/revamp/ontwerp/08-teksten/)
//   .txt      elke regel
//
// Gebruik: node scripts/tekst-check.js [map of bestand ...] [--alleen] [--soort spel|site] [--streng] [--stil]
//                                      [--woorden pad/naar/opentaal-wordlist.txt]
//   --alleen   alleen de meegegeven paden, niet de standaardmappen
//   --soort    spel of site; zonder: site als het pad "site" of "08-teksten" bevat, anders spel
//   --streng   ook waarschuwingen geven een foutcode
//   --stil     alleen de telling
//   --woorden  woordenlijst van OpenTaal voor de spellingcontrole (waarschuwing); zonder lijst slaat hij die over
//
// Uitzonderingen (altijd met een reden, anders is de uitzondering zelf een fout):
//   - voor alle teksten: UITZONDERINGEN in gedeeld/teksten/regels.js, op een stuk tekst;
//   - in een .js-bestand: `// tekst-check: uitzondering <regel> <reden>` geldt voor de volgende regel (of de regel zelf als
//     het commentaar achter de tekst staat), `// tekst-check: uitzondering-bestand <regel> <reden>` voor het hele bestand;
//   - in een .md-bestand hetzelfde in `<!-- tekst-check: ... -->`.
//
// Uitvoer: per vondst `FOUT pad:regel [regel] stuk  → hint` of `let op ...`, en een telling. Foutcode 1 bij een fout.

'use strict';
const fs = require('fs');
const path = require('path');
const R = require('../gedeeld/teksten/regels.js');

const WORTEL = path.join(__dirname, '..');
const STANDAARD = ['public/klik/src/teksten', 'gedeeld/site/teksten'];
const SOORTEN = /\.(js|mjs|json|md|txt)$/;

// Voorbeeldwaarden om titels en beschrijvingen met plaatshouders te meten (zo lang als ze echt worden; uit het voorstel).
const VOORBEELD = {
  startgeld: '€ 100', rang_eerste: 'Groentje', rang_laatste: 'Peetvader', aantal_rangen: '20', aantal_klussen: '60',
  aantal_families: '12', aantal_casinospellen: '11', prijs_vip: '€ 5,99', prijs_hr: '€ 7,99', reactietijd: 'twee werkdagen',
  spel: 'Blackjack', korte_uitleg: 'hoe je delen en verdubbelen gebruikt', rtp: '99,4', famrang_laatste: 'Baas',
  verhaal_hoofdstukken: '15', familie: 'De Nieuwe Garde',
};
const meet = s => s.replace(/\{([a-z_][a-z0-9_]*)\}/g, (m, k) => VOORBEELD[k] || '12');

// ---------- uitzonderingen in een bestand ----------

const UITZ = /tekst-check:\s*(uitzondering(?:-bestand)?)\b\s*(\S*)\s*(.*?)\s*(?:-->|\*\/)?\s*$/;

// Leest een uitzonderingscommentaar. Geeft { bestand: bool, regel, reden } of een vondst als hij niet klopt.
function leesUitzondering(regelTekst) {
  const m = regelTekst.match(UITZ);
  if (!m) return null;
  const u = { bestand: m[1] === 'uitzondering-bestand', regel: m[2], reden: m[3].trim() };
  if (!u.regel || !R.REGELS[u.regel] || !u.reden) {
    return { fout: { regel: 'uitzondering', soort: 'fout', stuk: regelTekst.trim(), hint: 'schrijf: tekst-check: uitzondering <regel> <reden>' } };
  }
  return u;
}

// ---------- tekenreeksen uit JavaScript ----------

// Een kleine lezer: tekenreeksen, sjablonen en commentaar, met regelnummer en de sleutel waar de tekst onder staat.
// Geen volledige JavaScript-lezer; tekstbestanden zijn objecten met sleutels en tekst.
function leesJs(src) {
  const uit = [];
  const stapel = [];          // sleutels per { ... }
  let sleutel = null;         // laatste sleutel op dit niveau
  let wachtSleutel = null;    // sleutel die net gelezen is, wordt actief bij ':'
  let vorige = '';            // laatste betekenisvolle teken
  let regel = 1;
  let i = 0;
  const n = src.length;
  const volgendTeken = j => { while (j < n && /\s/.test(src[j])) j++; return src[j]; };

  while (i < n) {
    const c = src[i];
    if (c === '\n') { regel++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') {
      const eind = src.indexOf('*/', i + 2);
      const stuk = src.slice(i, eind < 0 ? n : eind + 2);
      regel += (stuk.match(/\n/g) || []).length;
      i += stuk.length;
      continue;
    }
    if (c === '/' && (vorige === '' || /^[(,=:[!&|?{};+\-*%<>~^]$/.test(vorige))) {
      // reguliere expressie: overslaan tot de afsluitende /, met [..] en \ erin
      let j = i + 1, klasse = false;
      while (j < n && src[j] !== '\n') {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === '[') klasse = true;
        else if (src[j] === ']') klasse = false;
        else if (src[j] === '/' && !klasse) break;
        j++;
      }
      i = j + 1;
      while (i < n && /[a-z]/.test(src[i])) i++;
      vorige = 'regex';
      continue;
    }
    if (c === '"' || c === '\'' || c === '`') {
      const begin = regel;
      let s = '', j = i + 1;
      while (j < n && src[j] !== c) {
        if (src[j] === '\\') {
          const e = src[j + 1];
          if (e === 'n') s += '\n';
          else if (e === 'u' && src[j + 2] === '{') { const k = src.indexOf('}', j); s += String.fromCodePoint(parseInt(src.slice(j + 3, k), 16)); j = k - 1; }
          else if (e === 'u') { s += String.fromCharCode(parseInt(src.slice(j + 2, j + 6), 16)); j += 4; }
          else if (e === '\n') regel++;
          else s += e;
          j += 2;
          continue;
        }
        if (c === '`' && src[j] === '$' && src[j + 1] === '{') {
          let diepte = 1; j += 2;
          while (j < n && diepte) { if (src[j] === '{') diepte++; else if (src[j] === '}') diepte--; else if (src[j] === '\n') regel++; j++; }
          s += '{x}';
          continue;
        }
        if (src[j] === '\n') regel++;
        s += src[j++];
      }
      i = j + 1;
      const isSleutel = volgendTeken(i) === ':' && (vorige === '{' || vorige === ',');
      if (isSleutel) wachtSleutel = s;
      else if (!/require\s*\($|import\b.*$|from\s*$/.test(src.slice(Math.max(0, i - s.length - 40), i - s.length - 1))) {
        uit.push({ tekst: s, regel: begin, sleutel: stapel.filter(Boolean).concat(sleutel ? [sleutel] : []).join('.') });
      }
      vorige = 'tekst';
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i; while (j < n && /[\w$]/.test(src[j])) j++;
      const woord = src.slice(i, j);
      if (volgendTeken(j) === ':' && (vorige === '{' || vorige === ',')) wachtSleutel = woord;
      i = j; vorige = 'woord';
      continue;
    }
    if (c === ':' && wachtSleutel !== null) { sleutel = wachtSleutel; wachtSleutel = null; }
    if (c === '{') { stapel.push(sleutel); sleutel = null; }
    if (c === '}') { sleutel = stapel.pop() || null; }
    if (c === ',') { /* sleutel blijft tot de volgende */ }
    vorige = c; i++;
  }
  return uit;
}

// Is dit een tekst voor de speler? Sleutels, paden, kleuren en lege reeksen niet.
function isSpelerstekst(s) {
  const t = s.trim();
  if (!t) return false;
  if (/^[\w.\-/:#%]+$/.test(t) && /[._/:#]/.test(t) && !/\s/.test(t)) return false;   // bank.fout.zwart, /pad, #fff, 10px
  if (/^[a-z][a-z0-9_-]*$/.test(t) && /[_-]/.test(t)) return false;                    // css-klasse of id
  if (/^\d+(px|rem|em|ms|s|%)?$/.test(t)) return false;
  return true;
}

// Haalt html eruit; alt, title en aria-label worden losse teksten.
function uitHtml(s) {
  const extra = [];
  const zonder = s.replace(/<[^>]*>/g, tag => {
    for (const m of tag.matchAll(/\b(alt|title|aria-label)\s*=\s*"([^"]*)"/g)) extra.push(m[2]);
    return '';
  }).replace(/&nbsp;/g, R.NBSP).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  return [zonder, ...extra];
}

// Context uit de sleutel: bank.knop.storten is een knop, start.banner.kop een kop.
function ctxUitSleutel(sleutel) {
  const d = sleutel.toLowerCase().split('.');
  const heeft = re => d.some(x => re.test(x));
  return {
    knop: heeft(/^knop|knop$|knoppen/),
    kop: heeft(/^kop$|kop$/),
    titel: heeft(/^titel$/),
    beschrijving: heeft(/^beschrijving$/),
    melding: heeft(/^melding|^toast/),
    betalen: heeft(/betaal|afreken/),
    juridisch: heeft(/voorwaarden|juridisch|privacy/),
  };
}

// ---------- markdown (siteteksten in de ontwerpmap) ----------

function schoon(r) {
  return r
    .replace(/\[\[[^\]]*\]\]/g, 'X')                 // open punten voor eigenaar en jurist
    .replace(/`[^`]*`/g, 'X')                         // code: sleutels, bestandsnamen
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')          // [tekst](pad)
    .replace(/\[([^\]]+)\]/g, '$1')                   // [Knop]
    .replace(/\*\*|\*/g, '')                          // vet en schuin
    .replace(/^\s*(\d+\.|-)\s+/, '')                  // lijsttekens
    .trim();
}

function leesMd(src, naam) {
  const uit = [];
  const kortMag = /(^|\/)(1[1-5]|17)-/.test(naam);                 // juridisch, account en foutpagina’s
  const juridisch = /(^|\/)1[1-4]-|voorwaarden|privacy/.test(naam);
  let vorige = '';
  src.split('\n').forEach((r, i) => {
    if (!/^>/.test(r)) { vorige = ''; return; }
    const omgeving = vorige; vorige = r.replace(/^>\s?/, '');
    let s = r.replace(/^>\s?/, '');
    if (/^\|\s*:?-/.test(s) || !s.trim()) return;
    const ctx = { kortMag, juridisch, lijst: /^\s*(\d+\.|-)\s/.test(s), meet };
    let m;
    if ((m = s.match(/^titel:\s*(.*)$/))) { ctx.titel = true; s = m[1]; }
    else if ((m = s.match(/^beschrijving:\s*(.*)$/))) { ctx.beschrijving = true; s = m[1]; }
    else if ((m = s.match(/^Alt deelbeeld:\s*(.*)$/))) { s = m[1]; }
    else if (/^\*\*[^*]+\*\*\s*(\(`[^`]*`\))?\s*$/.test(s) || /^\*\*[^*]+\*\*\s*·/.test(s)) ctx.kop = true;
    const open = (s.match(/\[\[/g) || []).length;
    if (/^\|/.test(s)) {
      s.split('|').map(c => c.trim()).filter(Boolean).forEach(c => uit.push({ tekst: schoon(c), regel: i + 1, ctx, tabel: true, open: 0 }));
      if (open) uit[uit.length - 1].open = open;
    } else {
      // een knop in de tekst: [Ophalen]
      for (const k of s.matchAll(/\[([^\]\[]+)\](?!\()/g)) uit.push({ tekst: k[1], regel: i + 1, ctx: { knop: true, omgeving }, open: 0, knop: true });
      uit.push({ tekst: schoon(s), regel: i + 1, ctx, open });
    }
  });
  return uit;
}

// ---------- json en txt ----------

function leesJson(src) {
  const uit = [];
  let cursor = 0;
  const regelVan = s => {
    const k = src.indexOf(JSON.stringify(s), cursor);
    if (k >= 0) cursor = k;
    return src.slice(0, Math.max(0, k)).split('\n').length;
  };
  const loop = (v, sleutel) => {
    if (typeof v === 'string') uit.push({ tekst: v, regel: regelVan(v), sleutel });
    else if (Array.isArray(v)) v.forEach(x => loop(x, sleutel));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { regelVan(k); loop(x, sleutel ? sleutel + '.' + k : k); }
  };
  loop(JSON.parse(src), '');
  return uit;
}

// ---------- spelling (optioneel, waarschuwing) ----------

function maakSpelling(woordenPad) {
  if (!woordenPad || !fs.existsSync(woordenPad)) return null;
  const woorden = new Set();
  const voeg = w => { if (w) { woorden.add(w); woorden.add(w.toLowerCase()); } };
  for (const w of fs.readFileSync(woordenPad, 'utf8').split('\n')) voeg(w.trim());
  for (const w of R.EIGEN_WOORDEN) voeg(w);
  const kent = w => woorden.has(w) || woorden.has(w.toLowerCase());
  const samengesteld = (w, diepte = 0) => {
    if (diepte > 2) return false;
    const l = w.toLowerCase();
    for (let i = 3; i <= l.length - 3; i++) {
      const links = l.slice(0, i), rechts = l.slice(i);
      const ok = kent(links) || (/s$/.test(links) && kent(links.slice(0, -1))) || (/en$/.test(links) && kent(links.slice(0, -2)))
        || (/e$/.test(links) && kent(links.slice(0, -1)));
      if (ok && (kent(rechts) || samengesteld(rechts, diepte + 1))) return true;
    }
    return false;
  };
  return tekst => {
    const vond = [];
    for (const ruw of tekst.match(/[A-Za-zÀ-ÿ’'][A-Za-zÀ-ÿ’'.\-_]*[A-Za-zÀ-ÿ]|[A-Za-zÀ-ÿ]/g) || []) {
      const w = ruw.replace(/’/g, '\'').replace(/\.$/, '');
      if (w.length < 3 || w === 'X' || /\d/.test(w)) continue;
      if (kent(w) || R.EIGEN_WOORDEN.includes(ruw)) continue;
      if (w.includes('-') && w.split('-').every(d => !d || kent(d) || samengesteld(d))) continue;
      if (/'s$/.test(w) && kent(w.slice(0, -2))) continue;
      if (samengesteld(w)) continue;
      vond.push({ regel: 'spelling', soort: 'let op', stuk: w, hint: 'niet in OpenTaal en niet in EIGEN_WOORDEN' });
    }
    return vond;
  };
}

// ---------- één bestand ----------

// Controleert de inhoud van één bestand. Geeft { teksten, open, vondsten: [{ waar, regel, soort, stuk, hint }] }.
function controleerBestand(naam, src, opt) {
  opt = opt || {};
  const soort = opt.soort || (/(^|[\\/])(site|08-teksten)([\\/]|$)/.test(naam) ? 'site' : 'spel');
  const vondsten = [];
  const voeg = (regel, lijst) => { for (const v of lijst) vondsten.push(Object.assign({ waar: `${naam}:${regel}` }, v)); };

  // uitzonderingscommentaar
  const bestandUitz = [];
  const regelUitz = new Map();   // regelnummer → [uitzondering]
  src.split('\n').forEach((r, i) => {
    const u = leesUitzondering(r);
    if (!u) return;
    if (u.fout) { voeg(i + 1, [u.fout]); return; }
    if (u.bestand) { bestandUitz.push(u); return; }
    // achter een tekst: deze regel; op een eigen regel: de volgende regel
    const doel = /^\s*(\/\/|<!--|\/\*)/.test(r) ? i + 2 : i + 1;
    if (!regelUitz.has(doel)) regelUitz.set(doel, []);
    regelUitz.get(doel).push(u);
  });

  let stukken;
  if (/\.md$/.test(naam)) stukken = leesMd(src, naam);
  else if (/\.json$/.test(naam)) {
    try { stukken = leesJson(src); } catch (e) { voeg(1, [{ regel: 'plaatshouder', soort: 'fout', stuk: 'kapotte json', hint: e.message }]); stukken = []; }
  } else if (/\.txt$/.test(naam)) stukken = src.split('\n').map((t, i) => ({ tekst: t, regel: i + 1 }));
  else stukken = leesJs(src);

  let teksten = 0, open = 0;
  const lopend = [];
  for (const st of stukken) {
    const delen = /\.md$/.test(naam) ? [st.tekst] : (isSpelerstekst(st.tekst) ? uitHtml(st.tekst) : []);
    open += st.open || 0;
    for (const tekst of delen) {
      if (!tekst || !tekst.trim()) continue;
      if (!st.knop) teksten++;
      const ctx = Object.assign({ soort }, st.sleutel ? ctxUitSleutel(st.sleutel) : {}, st.ctx || {});
      ctx.uitzonderingen = bestandUitz.concat(regelUitz.get(st.regel) || []);
      // een knop uit markdown wordt alleen op knopregels bekeken; de rest zit al in de hele regel
      const lijst = st.knop ? R.controleer(tekst, ctx).filter(v => v.regel === 'knop') : R.controleer(tekst, ctx);
      voeg(st.regel, lijst);
      if (opt.spelling && !st.knop) voeg(st.regel, opt.spelling(tekst.replace(/\{[a-z_][a-z0-9_.]*\}/gi, 'X')));
      if (!st.tabel && !st.knop) lopend.push(tekst);
    }
  }
  for (const v of R.controleerPagina(lopend, { soort })) vondsten.push(Object.assign({ waar: naam }, v));
  return { teksten, open, vondsten };
}

// ---------- bestanden zoeken en draaien ----------

function bestandenIn(p) {
  if (!fs.existsSync(p)) return [];
  const st = fs.statSync(p);
  if (st.isFile()) return SOORTEN.test(p) ? [p] : [];
  return fs.readdirSync(p).sort().flatMap(f => (f.startsWith('.') || f === 'node_modules' ? [] : bestandenIn(path.join(p, f))))
    .filter(f => !/\.voorstel\.js$/.test(f));
}

function draai(argv) {
  const args = argv.slice();
  const optie = naam => { const i = args.indexOf(naam); if (i < 0) return null; const w = args[i + 1]; args.splice(i, 2); return w; };
  const vlag = naam => { const i = args.indexOf(naam); if (i < 0) return false; args.splice(i, 1); return true; };
  const soort = optie('--soort');
  const woordenPad = optie('--woorden');
  const alleen = vlag('--alleen'), streng = vlag('--streng'), stil = vlag('--stil');
  const paden = (alleen ? [] : STANDAARD.map(p => path.join(WORTEL, p))).concat(args.map(p => path.resolve(p)));
  const spelling = maakSpelling(woordenPad);

  const regels = [];
  const zeg = s => regels.push(s);
  const alle = [];
  let bestanden = 0, teksten = 0, open = 0;
  for (const p of paden) {
    for (const f of bestandenIn(p)) {
      bestanden++;
      const naam = path.relative(WORTEL, f) || f;
      const uit = controleerBestand(naam, fs.readFileSync(f, 'utf8'), { soort, spelling });
      teksten += uit.teksten; open += uit.open;
      alle.push(...uit.vondsten);
    }
  }
  alle.push(...R.controleerUitzonderingen().map(v => Object.assign({ waar: 'gedeeld/teksten/regels.js UITZONDERINGEN' }, v)));

  const fouten = alle.filter(v => v.soort === 'fout');
  const waarsch = alle.filter(v => v.soort !== 'fout');
  if (!stil) {
    for (const v of fouten) zeg(`FOUT ${v.waar} [${v.regel}] ${v.stuk}  → ${v.hint}`);
    for (const v of waarsch) zeg(`let op ${v.waar} [${v.regel}] ${v.stuk}  → ${v.hint}`);
  }
  if (!bestanden) zeg('Geen tekstbestanden gevonden.');
  zeg(`${bestanden} bestanden, ${teksten} teksten, ${fouten.length} fouten, ${waarsch.length} waarschuwingen` +
    (open ? `, ${open} open punten [[...]]` : '') + (spelling ? '' : ' (spelling overgeslagen: geef --woorden met de lijst van OpenTaal)'));
  const code = fouten.length || (streng && waarsch.length) ? 1 : 0;
  return { code, regels, fouten, waarsch, bestanden, teksten, open };
}

module.exports = { leesJs, leesMd, leesJson, isSpelerstekst, controleerBestand, draai };

if (require.main === module) {
  const uit = draai(process.argv.slice(2));
  console.log(uit.regels.join('\n'));
  process.exit(uit.code);
}
