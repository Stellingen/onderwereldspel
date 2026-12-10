'use strict';
// De bundelaar (M1-01, ontwerp 02 §2.1 en §2.2, advies 02-techniek/01).
//
// Bij het opstarten leest de server public/klik/bundels.json en plakt per bundel de bronbestanden in die volgorde aan
// elkaar: BOM eraf, regeleinde erachter, een kop `/* ==== public/klik/src/kern/klok.js ==== */` en bij js `;\n`
// ertussen. Niets weglaten, niets verkleinen, commentaar blijft. Alles blijft in het geheugen.
//
// bundels.json: { "<naam>": { "js": [pad, …], "css": [pad, …] }, … }. Een pad is relatief aan de projectmap. Eindigt het
// op '/', dan is het een map: alle .js (of .css) daarin op alfabet, zonder submappen en zonder bestanden die in dezelfde
// bundel met naam genoemd staan (zo kan start.js als laatste en 00-lagen.css ook vooraan mg.css). Een map die (nog) niet bestaat telt als leeg; een genoemd bestand dat ontbreekt is
// een fout. Een bundel zonder bestanden wordt niet gemaakt.
//
// Controle: elke js-bundel gaat door `new vm.Script` (syntaxfout of dubbele let/const op het hoogste niveau); css mag geen
// @import of @charset bevatten. `'use strict'` bovenaan een bestand geeft een waarschuwing (in een bundel telt dat niet).
// Versie: eerste 10 tekens van sha256 van de inhoud → /b/<naam>.<hash>.<js|css>. APP_VER = 12 tekens sha256 over alle
// bundelhashes en de sjablonen (sjabloon.js geeft die door). Compressie: gzip 9 meteen, brotli 11 op de achtergrond
// (threadpool); tot brotli klaar is gzip. Regelkaart per bundel: [[beginregel, bestand], …] om een regelnummer uit de
// browser terug te rekenen.
//
// Ontwikkeling (OW_DEV=1): opnieuw bundelen als een wijzigingstijd veranderde, hooguit eens per 500 ms, zonder compressie.
//
// Afspraak met andere pakketten:
//   maakBundelaar({root, lijst, dev, log}) → b
//   b.bouw()                  alles (opnieuw) bundelen; gooit BundelFout bij een kapotte bundel
//   b.vers()                  in ontwikkeling: opnieuw bouwen als er iets veranderde (geeft de fout terug, gooit niet)
//   b.geef(naam, soort)       {naam, soort, hash, url, ruw, gz, br, kaart} of null
//   b.zoek(naam, hash, soort) dezelfde als de hash klopt, anders null
//   b.url(naam, soort)        '/b/klik.3fa9c1d2e0.js' of null
//   b.hashes()                {'kern.js': '3fa9…', …}
//   b.fout                    laatste BundelFout of null
//   b.terug(naam, regel)      {bestand, regel} bij een regelnummer in de bundel

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..', '..');
const LIJST = path.join(ROOT, 'public', 'klik', 'bundels.json');
const SOORTEN = ['js', 'css'];
const DEV_PAUZE_MS = 500;

class BundelFout extends Error {
  constructor(msg, extra = {}) { super(msg); this.name = 'BundelFout'; Object.assign(this, extra); }
}

const sha = (buf, n) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, n);
const telRegels = s => { let n = 0; for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) === 10) n++; return n; };
const naarPosix = p => p.split(path.sep).join('/');

// welke bestanden, op volgorde, per bundel en soort; mappen uitgeklapt
function leesLijst(root, lijstPad) {
  let def;
  try { def = JSON.parse(fs.readFileSync(lijstPad, 'utf8')); } catch (e) {
    throw new BundelFout(`${naarPosix(path.relative(root, lijstPad))} is onleesbaar: ${e.message}`);
  }
  const uit = {};
  for (const [naam, b] of Object.entries(def)) {
    if (!/^[a-z][a-z0-9-]{0,23}$/.test(naam)) throw new BundelFout(`ongeldige bundelnaam ${naam}`);
    const genoemd = new Set();
    for (const s of SOORTEN) for (const p of (b[s] || [])) if (!p.endsWith('/')) genoemd.add(p);
    uit[naam] = {};
    for (const soort of SOORTEN) {
      const bestanden = [];
      for (const p of (b[soort] || [])) {
        if (p.includes('..') || path.isAbsolute(p)) throw new BundelFout(`${naam}.${soort}: pad ${p} mag niet`);
        if (p.endsWith('/')) {
          const map = path.join(root, p);
          if (!fs.existsSync(map)) continue;
          for (const f of fs.readdirSync(map).sort()) {
            const rel = p + f;
            if (f.endsWith('.' + soort) && !genoemd.has(rel) && fs.statSync(path.join(map, f)).isFile()) bestanden.push(rel);
          }
        } else bestanden.push(p);
      }
      const dubbel = bestanden.find((f, i) => bestanden.indexOf(f) !== i);
      if (dubbel) throw new BundelFout(`${naam}.${soort}: ${dubbel} staat er twee keer in`);
      uit[naam][soort] = bestanden;
    }
  }
  return uit;
}

const STRIKT = /^(\s*(\/\/[^\n]*|\/\*[\s\S]*?\*\/))*\s*['"]use strict['"]/;

function plak(root, naam, soort, bestanden, waarschuw) {
  let tekst = '';
  let regel = 0;
  const kaart = [];
  for (const rel of bestanden) {
    let src;
    try { src = fs.readFileSync(path.join(root, rel), 'utf8'); } catch (e) {
      throw new BundelFout(`${naam}.${soort}: ${rel} ontbreekt`, { bestand: rel });
    }
    if (src.charCodeAt(0) === 0xfeff) src = src.slice(1);
    if (!src.endsWith('\n')) src += '\n';
    if (soort === 'css') {
      const m = /@(import|charset)\b/.exec(src.replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' ')));
      if (m) throw new BundelFout(`${rel}:${telRegels(src.slice(0, m.index)) + 1}: @${m[1]} mag niet in een bundel`, { bestand: rel, regel: telRegels(src.slice(0, m.index)) + 1 });
    }
    if (soort === 'js' && STRIKT.test(src)) waarschuw(`${rel}: 'use strict' bovenaan telt niet in een bundel`);
    const kop = `/* ==== ${rel} ==== */\n`;
    kaart.push([regel + 2, rel]);                    // eerste regel van het bestand zelf (1-geteld)
    tekst += kop + src + (soort === 'js' ? ';\n' : '\n');
    regel += 1 + telRegels(src) + 1;
  }
  return { tekst, kaart };
}

function terugRekenen(kaart, regel) {
  let hit = null;
  for (const [begin, bestand] of kaart) { if (begin <= regel) hit = [begin, bestand]; else break; }
  return hit ? { bestand: hit[1], regel: regel - hit[0] + 1 } : null;
}

function controleerJs(naam, tekst, kaart) {
  try {
    new vm.Script(tekst, { filename: `${naam}.js` });
  } catch (e) {
    const m = /:(\d+)\s*$/m.exec(String(e.stack || '').split('\n')[0]) || /\.js:(\d+)/.exec(String(e.stack || ''));
    const waar = m ? terugRekenen(kaart, +m[1]) : null;
    throw new BundelFout(`${naam}.js: ${e.message}${waar ? ` (${waar.bestand}:${waar.regel})` : ''}`,
      waar ? { bestand: waar.bestand, regel: waar.regel } : {});
  }
}

function maakBundelaar({ root = ROOT, lijst = LIJST, dev = false, log = null, comprimeer = !dev } = {}) {
  const waarschuw = msg => { if (log) log.let('bundel', { melding: msg }); };
  let bundels = new Map();                      // 'kern.js' → bundel
  let bronnen = [];                             // alle gelezen bestanden (absolute paden) voor de wijzigingscontrole
  let laatsteBlik = 0;
  let stempel = '';

  function stempelNu() {
    const delen = [];
    for (const f of [lijst, ...bronnen]) {
      try { delen.push(f + ':' + fs.statSync(f).mtimeMs); } catch (e) { delen.push(f + ':weg'); }
    }
    // nieuwe bestanden in een map tellen ook
    try {
      const def = JSON.parse(fs.readFileSync(lijst, 'utf8'));
      for (const b of Object.values(def)) for (const s of SOORTEN) for (const p of (b[s] || [])) {
        if (!p.endsWith('/')) continue;
        const map = path.join(root, p);
        delen.push(p + ':' + (fs.existsSync(map) ? fs.readdirSync(map).join(',') : '-'));
      }
    } catch (e) { delen.push('lijst:kapot'); }
    return delen.join('|');
  }

  const b = {
    fout: null,
    bouw() {
      const def = leesLijst(root, lijst);
      const nieuw = new Map();
      const gelezen = [];
      for (const [naam, d] of Object.entries(def)) {
        for (const soort of SOORTEN) {
          const bestanden = d[soort];
          if (!bestanden.length) continue;
          const { tekst, kaart } = plak(root, naam, soort, bestanden, waarschuw);
          if (soort === 'js') controleerJs(naam, tekst, kaart);
          const ruw = Buffer.from(tekst, 'utf8');
          const hash = sha(ruw, 10);
          const bundel = {
            naam, soort, hash, url: `/b/${naam}.${hash}.${soort}`, ruw, gz: null, br: null, kaart, bestanden,
            type: soort === 'js' ? 'text/javascript; charset=utf-8' : 'text/css; charset=utf-8'
          };
          const vorige = bundels.get(`${naam}.${soort}`);
          if (vorige && vorige.hash === hash) { bundel.gz = vorige.gz; bundel.br = vorige.br; }
          else if (comprimeer) {
            bundel.gz = zlib.gzipSync(ruw, { level: 9 });
            zlib.brotliCompress(ruw, {
              params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: ruw.length }
            }, (e, z) => { if (!e) bundel.br = z; else waarschuw(`${naam}.${soort}: brotli mislukt`); });
          }
          nieuw.set(`${naam}.${soort}`, bundel);
          for (const f of bestanden) gelezen.push(path.join(root, f));
        }
      }
      bundels = nieuw;
      bronnen = gelezen;
      b.fout = null;
      if (dev) { stempel = stempelNu(); laatsteBlik = Date.now(); }
      return b;
    },
    // ontwikkeling: opnieuw bouwen als er iets veranderde; een fout blijft in b.fout staan (de pagina toont hem)
    vers() {
      if (!dev) return b.fout;
      const nu = Date.now();
      if (nu - laatsteBlik < DEV_PAUZE_MS) return b.fout;
      laatsteBlik = nu;
      const st = stempelNu();
      if (st === stempel) return b.fout;
      stempel = st;
      try { b.bouw(); } catch (e) { b.fout = e; stempel = st; if (log) log.fout('bundel kapot', { melding: e.message }); }
      return b.fout;
    },
    geef(naam, soort) { return bundels.get(`${naam}.${soort}`) || null; },
    zoek(naam, hash, soort) { const x = bundels.get(`${naam}.${soort}`); return x && x.hash === hash ? x : null; },
    url(naam, soort) { const x = bundels.get(`${naam}.${soort}`); return x ? x.url : null; },
    hashes() { const uit = {}; for (const [k, x] of bundels) uit[k] = x.hash; return uit; },
    alle() { return [...bundels.values()]; },
    terug(naam, regel) { const x = bundels.get(`${naam}.js`); return x ? terugRekenen(x.kaart, regel) : null; }
  };
  return b;
}

module.exports = { maakBundelaar, leesLijst, BundelFout, terugRekenen, LIJST, ROOT };
