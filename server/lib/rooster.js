'use strict';
// Wisselrooster van de kledingwinkels (M3-07, ontwerp 06 §6.6, FEITEN §7.5 en §8).
//
// Wat nooit wisselt: elk stuk in zijn basiskleur (de eerste variant) ligt elke dag in elke winkel die het stuk verkoopt.
// Wat wel wisselt: de andere kleurvarianten. Per winkel staan ze in een vaste volgorde (een hash van winkel, stuk en
// variant) en elke variant krijgt één dag in een ronde van 28 speldagen. Zo ligt elke variant precies één keer per 28 dagen
// in de etalage, voor iedereen op dezelfde dag, zonder toeval en zonder opslag. De dag wisselt om 05:00 (gedeeld/tijd.js).
//
//   rooster.dagNr(ms)                         speldag als geheel getal (dagen sinds 1970-01-01 van de datum van de speldag)
//   rooster.datum(dagNr)                      'JJJJ-MM-DD'
//   rooster.etalage(winkel, dagNr)            [{stuk, variant}] van die dag (alleen de wisselende varianten)
//   rooster.ligtVandaag(winkel, stuk, variant, dagNr)   true als je dit vandaag in deze winkel kunt kopen (basis of etalage)
//   rooster.weer(winkel, stuk, variant, dagNr) eerstvolgende dagNr (≥ dagNr) waarop deze variant er weer ligt, of null
//   rooster.verkocht(stukId)                  false voor stukken die het spel niet verkoopt of toont (zie NIET_TONEN)
//   rooster.RONDE                             28
//
// Geen klok hier: wie aanroept geeft de tijd van de server mee.

const TIJD = require('../../gedeeld/tijd');
const C = require('../../gedeeld/persoon/catalogus');

const RONDE = 28;
const DAG_MS = 86400000;

// Stukken die we niet verkopen of tonen. Stijlbesluit 11 december (docs/revamp/bouw/STIJL.md §1): geen religieuze kleding
// of symbolen. De catalogus (M3-01) haalt ze er zelf uit; tot dan houdt de winkel ze buiten beeld.
const NIET_TONEN = new Set(['hoofddoek', 'kruisje', 'keppel', 'tulband']);
const verkocht = id => !NIET_TONEN.has(id);

function dagNr(ms) {
  const [j, m, d] = TIJD.dag(ms).split('-').map(Number);
  return Math.round(Date.UTC(j, m - 1, d) / DAG_MS);
}
function datum(n) {
  const x = new Date(n * DAG_MS);
  return x.getUTCFullYear() + '-' + String(x.getUTCMonth() + 1).padStart(2, '0') + '-' + String(x.getUTCDate()).padStart(2, '0');
}
const vak = n => ((n % RONDE) + RONDE) % RONDE;

// FNV-1a, 32 bit: een vaste volgorde die niet van de volgorde in de catalogus afhangt
function fnv(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h;
}

// per winkel: Map 'stuk|variant' → vak (0..27), en per vak de lijst
const PLAN = {};
for (const w of Object.keys(C.WINKELS)) {
  const lijst = [];
  for (const s of C.STUKKEN) {
    if (!s.winkels.includes(w) || !verkocht(s.id)) continue;
    for (let i = 1; i < s.varianten.length; i++) lijst.push({ stuk: s.id, variant: s.varianten[i].id, h: fnv(w + '|' + s.id + '|' + s.varianten[i].id) });
  }
  lijst.sort((a, b) => a.h - b.h || (a.stuk + a.variant < b.stuk + b.variant ? -1 : 1));
  const per = Array.from({ length: RONDE }, () => []);
  const plek = new Map();
  lijst.forEach((x, i) => { const v = i % RONDE; per[v].push({ stuk: x.stuk, variant: x.variant }); plek.set(x.stuk + '|' + x.variant, v); });
  PLAN[w] = { per, plek };
}

function etalage(winkel, n) {
  const p = PLAN[winkel];
  return p ? p.per[vak(n)].slice() : [];
}

function basis(stukId, variant) {
  const s = C.PER_ID[stukId];
  return !!s && s.varianten[0].id === variant;
}

function ligtVandaag(winkel, stukId, variant, n) {
  const s = C.PER_ID[stukId], p = PLAN[winkel];
  if (!s || !p || !s.winkels.includes(winkel) || !verkocht(stukId)) return false;
  if (basis(stukId, variant)) return true;
  return p.plek.get(stukId + '|' + variant) === vak(n);
}

function weer(winkel, stukId, variant, n) {
  const s = C.PER_ID[stukId], p = PLAN[winkel];
  if (!s || !p || !s.winkels.includes(winkel) || !verkocht(stukId)) return null;
  if (basis(stukId, variant)) return n;
  const v = p.plek.get(stukId + '|' + variant);
  if (v === undefined) return null;
  return n + vak(v - n);
}

module.exports = { RONDE, NIET_TONEN, verkocht, dagNr, datum, etalage, ligtVandaag, weer, fnv };
