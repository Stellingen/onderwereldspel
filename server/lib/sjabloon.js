'use strict';
// Sjablonen (M1-01, ontwerp 02 §2.2 en §2.4, advies 02-techniek/01 §4.3).
//
// Een sjabloon is een HTML-bestand met plekhouders. Vaste plekhouders worden één keer ingevuld als het sjabloon (opnieuw)
// gemaakt wordt; per verzoek alleen de rest, door stukken aan elkaar te plakken (geen regex per verzoek).
//   vast:          {{JS:kern}} {{CSS:klik}}       url van een bundel (/b/kern.<hash>.js)
//                  {{ASSET:/fonts/x.woff2}}       /fonts/x.woff2?v=<10 tekens sha1 van het bestand>
//                  {{VER}}                        APP_VER
//   per verzoek:   {{NONCE}} en elke andere {{NAAM}} uit de waarden van vul(); ontbreekt er één, dan is dat een fout
// Waarden per verzoek worden NIET geëscapet: geef alleen tekst die al veilig is (nonce, jsonInScript(), escH()).
//
//   maakSjabloon(tekst, {bundelaar, ver, public})   → {vul(waarden), vrij: ['NONCE', 'OPSTART', …]}
//   asset(url, publicMap)                           → url met ?v=<hash> (of de url zelf als het bestand er niet is)
//   assetHash(url, publicMap)                       → 10 tekens of null
//   appVer(bundelaar, sjabloonTeksten)              → 12 tekens
//   jsonInScript(waarde)                            JSON die veilig in <script type="application/json"> staat
//   escH(tekst)                                     tekst voor in HTML

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PUBLIC = path.join(__dirname, '..', '..', 'public');

const hashCache = new Map();          // pad → {mtime, hash}

function assetHash(url, publicMap = PUBLIC) {
  const schoon = String(url).split('?')[0];
  if (!/^\/[A-Za-z0-9_\-./]+$/.test(schoon) || schoon.includes('..')) return null;
  const pad = path.join(publicMap, schoon);
  let st;
  try { st = fs.statSync(pad); } catch (e) { return null; }
  const c = hashCache.get(pad);
  if (c && c.mtime === st.mtimeMs) return c.hash;
  const hash = crypto.createHash('sha1').update(fs.readFileSync(pad)).digest('hex').slice(0, 10);
  hashCache.set(pad, { mtime: st.mtimeMs, hash });
  return hash;
}

function asset(url, publicMap = PUBLIC) {
  const h = assetHash(url, publicMap);
  return h ? `${String(url).split('?')[0]}?v=${h}` : url;
}

function appVer(bundelaar, teksten = []) {
  const h = crypto.createHash('sha256');
  const hashes = bundelaar ? bundelaar.hashes() : {};
  for (const k of Object.keys(hashes).sort()) h.update(`${k}=${hashes[k]};`);
  for (const t of teksten) h.update(crypto.createHash('sha256').update(t).digest('hex'));
  return h.digest('hex').slice(0, 12);
}

const escH = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// '<' en '>' en '&' als \u-code, plus U+2028/U+2029: zo kan geen tekst van een speler het scriptblok sluiten
function jsonInScript(x) {
  return JSON.stringify(x === undefined ? null : x)
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

const PLEK = /\{\{([A-Z_]+)(?::([^}]+))?\}\}/g;

function maakSjabloon(tekst, { bundelaar = null, ver = '', publicMap = PUBLIC } = {}) {
  const stukken = [];               // afwisselend vaste tekst en {naam}
  const vrij = new Set();
  let vorige = 0;
  let vast = '';
  for (const m of tekst.matchAll(PLEK)) {
    vast += tekst.slice(vorige, m.index);
    vorige = m.index + m[0].length;
    const [, soort, arg] = m;
    if (soort === 'JS' || soort === 'CSS') {
      const url = bundelaar && bundelaar.url(arg, soort.toLowerCase());
      if (!url) throw new Error(`sjabloon: bundel ${arg}.${soort.toLowerCase()} bestaat niet`);
      vast += url;
    } else if (soort === 'ASSET') {
      if (!assetHash(arg, publicMap)) throw new Error(`sjabloon: ${arg} bestaat niet`);
      vast += asset(arg, publicMap);
    } else if (soort === 'VER') {
      vast += ver;
    } else {
      if (arg) throw new Error(`sjabloon: {{${soort}:${arg}}} kent geen argument`);
      stukken.push(vast); vast = '';
      stukken.push({ naam: soort });
      vrij.add(soort);
    }
  }
  stukken.push(vast + tekst.slice(vorige));
  return {
    vrij: [...vrij],
    vul(waarden) {
      let uit = '';
      for (const s of stukken) {
        if (typeof s === 'string') { uit += s; continue; }
        const w = waarden[s.naam];
        if (w === undefined || w === null) throw new Error(`sjabloon: waarde ${s.naam} ontbreekt`);
        uit += w;
      }
      return uit;
    }
  };
}

module.exports = { maakSjabloon, asset, assetHash, appVer, jsonInScript, escH, PUBLIC };
