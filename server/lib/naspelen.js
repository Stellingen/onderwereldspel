'use strict';
// Naspelen van een minigame op de server (A2-9, besluit groepseigenaar 12 dec; zoals routes/autos.js voor carjacken).
//
// De browser stuurt de opname van elke druk zoals het raamwerk hem aan de logica gaf (`MG.drukRegel` in
// public/klik/src/mg/mg-lus.js, één plek, A2-5): [actie, t, waarde, bron, x, y, los], met t de speltijd na de correctie van de
// bron (het tijdstip waarop de logica oordeelt), bron 'k' toets / 't' tik / 'm' muis, x en y in spel-eenheden (tik op het
// veld; de logica kiest dan zelf uit de plek), los 1 bij loslaten, en (vraag aan A2-5) v: de speltijd van de stap waarin de
// lus hem aan de logica gaf (een druk komt pas bij het volgende beeld binnen; sommige spellen kijken naar ctx.t). Plus de kalibratie ({ruw, toets: {ms, gekalibreerd}, ...}):
// welke bron een gekalibreerd venster had (de late kant is anders × 1,2).
//
// De server draait dezelfde code als de browser: `MG.maakSim` uit mg-lus.js met de logica uit gedeeld/mg/, de stand uit de
// tabel, het zaad van het ticket en dezelfde vensters. Hij bepaalt zelf treffers, fouten, precies, de speelduur en de score.
// De uitslag van de server geldt. Wat de browser over de uitslag zegt, telt alleen als controle: een klein verschil (hooguit
// één treffer en 0,03 in de score) is geen overtreding; een groter verschil, een ontbrekende of onmogelijke opname (drukken
// na het inleveren, te veel drukken, een speelduur die niet bij het ticket past) is een uitslag die niet klopt.
//
//   naspelen.beoordeel({ tabel, logica, opties, zaad, drukken, kalibratie, claim, duurServerMs })
//     → { ok: true, u: {treffers, missers, fouten, precies, duur_ms, s}, klaar }
//     | { ok: false, reden: 'opname' | 'niet_af' | 'te_laat_gedrukt' | 'duur' | 'meer_dan_gespeeld', u? }
//   naspelen.drukkenUit(body)   de opname uit het lijf: `drukken` en `kalibratie`, of (oude browser) uit `stats`
//   naspelen.MAX_DRUKKEN        300 (zoals het raamwerk hooguit bewaart)
//
// Rekentijd: alleen hier, één keer bij het inleveren (een spel van een minuut is 7.200 stappen van 8,3 ms, enkele ms).
// In de browser kost opnemen niets extra: de regel ontstaat al in sim.geef.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const MAX_DRUKKEN = 300;
const SPELING_MS = 1500;
// zoveel mag de bewering van de browser beter zijn dan het naspelen zonder dat het telt als niet kloppend (FEITEN §13)
const VERSCHIL = Object.freeze({ TREFFERS: 1, S: 0.03 });            // de speelduur mag zoveel boven de tijd tussen uitgifte en inleveren komen (afronding, klok)
const NA_MS = 120000;               // na de laatste druk speelt de server hooguit zoveel door tot het spel klaar is
const BRON = { k: 'toets', t: 'tik', m: 'muis' };

let kern = null;
function laadKern() {
  if (kern) return kern;
  const mg = { tabel: require(path.join(ROOT, 'gedeeld/mg/tabel.js')) };
  for (const f of fs.readdirSync(path.join(ROOT, 'gedeeld/mg'))) {
    if (!f.endsWith('.js') || f === 'tabel.js') continue;
    const naam = f.slice(0, -3);
    try { mg[naam.replace(/-([a-z])/g, (x, c) => c.toUpperCase())] = mg[naam] = require(path.join(ROOT, 'gedeeld/mg', f)); } catch (e) { /* geen logica */ }
  }
  const ctx = { OW: { mg }, Math, JSON, Object, Array, Number, String, Error, Map, Set, isFinite };
  vm.createContext(ctx);
  for (const f of ['mg-oordeel.js', 'mg-lus.js']) {
    new vm.Script(fs.readFileSync(path.join(ROOT, 'public/klik/src/mg', f), 'utf8'), { filename: f }).runInContext(ctx);
  }
  kern = { MG: ctx.MG, T: mg.tabel, mg };
  return kern;
}

// De logica bij een spel: de naam van een bestand in gedeeld/mg/ (lock, ontsnap, oefen, opdracht, ...) of een variant van
// bajeswerk ({bajeswerk: 'was'}).
function logicaVan(l) {
  const { mg } = laadKern();
  if (l && typeof l === 'object' && l.bajeswerk) {
    const v = mg.bajeswerk && mg.bajeswerk.VARIANTEN[l.bajeswerk];
    return v || null;
  }
  const x = typeof l === 'string' ? mg[l] : null;
  return x && typeof x.maak === 'function' ? x : null;
}

// De opname uit het lijf van een einde-route. Geeft {drukken, kalibratie} (drukken null als er geen is).
function drukkenUit(body) {
  const b = body || {};
  const st = b.stats && typeof b.stats === 'object' ? b.stats : {};
  const drukken = b.drukken !== undefined ? b.drukken : st.drukken;
  const kalibratie = b.kalibratie !== undefined ? b.kalibratie : st.kalibratie;
  return { drukken: drukken === undefined ? null : drukken, kalibratie: kalibratie || null };
}

const getal = x => typeof x === 'number' && isFinite(x);
// Eén regel controleren en omzetten naar een ev zoals het raamwerk hem maakt. null bij rommel.
function evVan(r, i, acties, maxT, minT) {
  if (!Array.isArray(r) || r.length < 2 || r.length > 8) return null;
  const [actie, t, waarde = null, bron = 'k', x = null, y = null, los = 0, v = null] = r;
  if (v !== null && !(getal(v) && v >= Math.max(0, t) - 1e-6 - 20 && v <= maxT + 1000)) return null;
  if (typeof actie !== 'string' || !acties.has(actie)) return null;
  // een druk direct na het aftellen krijgt na de correctie van de bron een iets negatieve t (tik: tot −95 ms); de browser
  // gaf hem gewoon aan de logica (die telt hem als te vroeg of Wacht). Geldig tot −CORRECTIE.max (A2-6, 12 dec).
  if (!getal(t) || t < minT || t > maxT) return null;
  if (waarde !== null && !(Number.isInteger(waarde) && waarde >= -1 && waarde < 100) && !(typeof waarde === 'string' && waarde.length <= 12)) return null;
  if (!BRON[bron]) return null;
  if ((x !== null && !(getal(x) && Math.abs(x) < 1e4)) || (y !== null && !(getal(y) && Math.abs(y) < 1e4))) return null;
  if (los !== 0 && los !== 1 && los !== true && los !== false) return null;
  // een achtste veld dat leeg is: de browser gaf deze druk nooit aan de logica (het spel was al klaar); niet meespelen
  return { id: i + 1, actie, t, t_ruw: t, waarde, bron: BRON[bron], x, y, los: !!los, v, nooit: r.length === 8 && v === null };
}

/*
 * o = { tabel (id in de minigametabel), logica (zie logicaVan), opties (wat de browser aan MG.speel gaf: de stand-opties
 *       uit het ticket, zaad, mg), zaad, drukken, kalibratie, claim ({treffers, fouten, precies} van de browser of null),
 *       duurServerMs (tijd tussen uitgifte en inleveren van het ticket) }
 */
function beoordeel(o) {
  const { MG, T } = laadKern();
  const L = logicaVan(o.logica);
  if (!L) throw new Error('naspelen: geen logica voor ' + JSON.stringify(o.logica));
  const opties = Object.assign({}, o.opties || {}, { zaad: o.zaad >>> 0 });
  const st = T.stand(o.tabel, opties);
  if (!Array.isArray(o.drukken) || o.drukken.length > MAX_DRUKKEN) return { ok: false, reden: 'opname' };
  const def = (T.SPELLEN[o.tabel] && T.SPELLEN[o.tabel].invoer) || {};
  const acties = new Set(Object.keys(def).concat(L.ACTIES ? Object.keys(L.ACTIES) : [], ['kies', 'druk', 'klaar', 'links', 'rechts', 'op', 'neer', 'spring', 'knop']));
  const duurServer = Math.max(0, Number(o.duurServerMs) || 0);
  const evs = [];
  for (let i = 0; i < o.drukken.length; i++) {
    const ev = evVan(o.drukken[i], i, acties, duurServer + SPELING_MS, -T.CORRECTIE.max);
    if (!ev) return { ok: false, reden: 'opname' };
    if (!ev.nooit) evs.push(ev);
  }
  const k = o.kalibratie && typeof o.kalibratie === 'object' ? o.kalibratie : {};
  const ruw = k.ruw === true;
  const gek = b => !!(k[b] && k[b].gekalibreerd === true);
  const sim = MG.maakSim({
    def: { logica: L }, id: o.tabel, tabelId: o.tabel, st, zaad: o.zaad >>> 0, opties,
    venster: b => MG.venster(st, b, { gekalibreerd: gek(b), ruw })
  });
  // Een druk gaat naar de logica in de stap waarin de browser hem verwerkte (v, de speltijd van die stap; de lus verwerkt een
  // druk pas bij het volgende beeld). Zonder v (oudere browser): in de eerste stap na zijn tijdstip t.
  const wanneer = ev => (ev.v == null ? ev.t : ev.v);
  evs.sort((a, b) => wanneer(a) - wanneer(b) || a.id - b.id);
  const laatste = evs.length ? Math.max(...evs.map(wanneer)) : 0;
  const grens = Math.min(duurServer + SPELING_MS + NA_MS, laatste + NA_MS);
  const STAP = MG.STAP;
  let i = 0;
  while (!sim.klaar && sim.t < grens) {
    while (i < evs.length && wanneer(evs[i]) <= sim.t + STAP * 1.5) sim.geef(evs[i++]);      // v staat op 0,1 ms afgerond
    sim.tot(sim.t + STAP);
  }
  const u = sim.uitslag();
  const uit = { treffers: u.treffers, missers: u.missers, fouten: u.fouten, precies: u.precies, duur_ms: u.duur_ms, s: u.s };
  if (!sim.klaar) return { ok: false, reden: 'niet_af', u: uit };
  if (u.duur_ms > duurServer + SPELING_MS) return { ok: false, reden: 'duur', u: uit };
  const c = o.claim || null;
  // de score uit wat de server naspeelde (met de speelduur van het naspelen; hooguit zo snel als de tabel toelaat)
  uit.s = T.score(o.tabel, Object.assign({}, uit, { duur_ms: Math.max(uit.duur_ms, st.minDuurMs || 0) }), st);
  // Veiligheid voor de eerlijke speler gaat voor (besluit groepseigenaar 12 dec, FEITEN §13): de uitslag van de server
  // geldt. Zegt de browser iets beters, dan is een klein verschil (hooguit één treffer en hooguit 0,03 in de score) geen
  // overtreding; alleen een groot verschil is een uitslag die niet klopt.
  const meer = c && ((getal(c.treffers) && c.treffers > uit.treffers) || (getal(c.precies) && c.precies > uit.precies) ||
      (getal(c.fouten) && c.fouten < uit.fouten) || (getal(c.s) && c.s > uit.s + 1e-9));
  const groot = meer && ((getal(c.treffers) && c.treffers - uit.treffers > VERSCHIL.TREFFERS) ||
      (getal(c.precies) && c.precies - uit.precies > VERSCHIL.TREFFERS) || (getal(c.fouten) && uit.fouten - c.fouten > VERSCHIL.TREFFERS) ||
      (getal(c.s) && c.s - uit.s > VERSCHIL.S + 1e-9));
  if (groot) return { ok: false, reden: 'meer_dan_gespeeld', u: uit };
  return { ok: true, u: uit, klaar: true, afwijking: !!meer };
}

/*
 * Voor de einde-routes (klus, huurmoord, bajes, oefenen), na de controles op te laat en te snel. o = { c, accountId, nu,
 * tabel, logica, mg (de stand-opties uit het ticket), zaad, body, duurServerMs, wat (voor het signaal) }.
 * Geeft { inv: {s, telt, nagespeeld?}, fout } met fout null of {status 422, code 'uitslag_klopt_niet', fout}: zoals te snel
 * telt een uitslag die niet bij de opname past als slordig gespeeld (s = KLUS_WEGLOPEN_S), en de bewaker krijgt een signaal.
 */
async function einde(o) {
  const { G: GRENS } = require('../../gedeeld/grenzen');
  const b = o.body || {};
  const { drukken, kalibratie } = drukkenUit(b);
  const claim = { treffers: b.treffers, fouten: b.fouten, precies: b.precies, s: b.s };
  const n = beoordeel({ tabel: o.tabel, logica: o.logica, opties: Object.assign({}, o.mg || {}, { mg: o.tabel }), zaad: o.zaad,
    drukken, kalibratie, claim, duurServerMs: o.duurServerMs });
  if (n.ok) return { inv: { s: n.u.s, telt: 'gespeeld', nagespeeld: n.u }, fout: null };
  await require('./signalen').schrijf(o.c, { accountId: o.accountId, soort: 'score',
    detail: `${o.wat || o.tabel}: ${n.reden}`, getallen: { spel: o.tabel, reden: n.reden, browser: claim, server: n.u || null }, nu: o.nu });
  return {
    inv: { s: GRENS.KLUS_WEGLOPEN_S, telt: 'klopt_niet' },
    fout: { status: 422, code: 'uitslag_klopt_niet', fout: 'Deze uitslag past niet bij wat je speelde. Het telt als slordig gespeeld.', reden: n.reden }
  };
}

// De velden van de opname, voor VELDEN.eis in de einde-routes.
const VELDEN = Object.freeze(['drukken', 'kalibratie', 'stats']);

module.exports = { VERSCHIL, beoordeel, einde, drukkenUit, logicaVan, laadKern, VELDEN, MAX_DRUKKEN, SPELING_MS };
