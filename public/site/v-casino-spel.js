'use strict';
// De pagina’s `/casino/<spel>` (M5-09, ontwerp 08 §1 en §3, 08-teksten/06 per_spel, teksten in 06b-casino-spellen.js).
// Eén pagina per spel uit gedeeld/casino/casino-data.js (de routetabel CASINO in server/routes/site.js):
//   balk spelgeld en 18+ · banner met naam, wat het is en één knop naar het spel · het cover uit het spel naast de feiten
//   (soort, gemiddeld terug, schommeling, hoogste uitbetaling) · zo werkt het · wat het uitbetaalt (tabel uit casino-data.js)
//   · gemiddeld terug in een zin · slot met de regel over 18 en rang · andere spellen in dezelfde groep.
// Het cover is dezelfde tekening als in de lobby (public/klik/src/casino/covers.js), hier bij het opstarten één keer
// gemaakt en als data-adres in de pagina gezet: geen extra verzoek en niets van een andere host.

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const V = require('./v-tab');
const C = require('../../gedeeld/casino/casino-data');

const GROEP_ICOON = { slots: 'i-kraslot', snel: 'i-raket', tafels: 'i-kaarten', gratis: 'i-rad' };

// covers.js is een script voor de browser (OW.casino.covers); hier draait het in een eigen, lege omgeving
let COVERS = null;
function covers() {
  if (COVERS) return COVERS;
  const omgeving = { OW: { casino: { data: C } } };
  vm.createContext(omgeving);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'klik', 'src', 'casino', 'covers.js'), 'utf8'), omgeving);
  return (COVERS = omgeving.OW.casino.covers);
}
// klein data-adres: dubbele aanhalingstekens worden enkele, alleen wat moet wordt gecodeerd
const dataSvg = svg => 'data:image/svg+xml,' + svg.replace(/"/g, '\'').replace(/[%#<>{}\n]/g, encodeURIComponent);

const keer = h100 => String(Math.round(h100) / 100).replace('.', ',') + '×';
const pct = rtp => String(rtp / 100).replace('.', ',');
const getal = n => Number(n).toLocaleString('nl-NL');

// vrije waarden per spel voor de regels ({n}, {aantal}, {van}, {tot}), uit casino-data.js
function waarden(s) {
  const v = C.v1;
  switch (s.id) {
    case 'suikerbaron': return { n: v.suikerbaron.min, aantal: v.suikerbaron.gratis.start, van: v.suikerbaron.gratis.trigger };
    case 'visdief': return { n: v.visdief.lijnen.length };
    case 'draak': return { n: v.draak.lijnen.length, aantal: v.draak.munt.trigger, tot: getal(v.draak.mega) };
    case 'hoogvlieger': return { van: String(v.hoogvlieger.minUit / 100).replace('.', ',') };
    case 'mijnenveld': return { n: v.mijnenveld.vakken, van: v.mijnenveld.bommen[0], tot: v.mijnenveld.bommen[1] };
    case 'kraslot': return { n: v.kraslot.vakken };
    case 'blackjack': return { n: v.blackjack.spellen };
    case 'holdem': return { n: v.holdem.meespelen };
    case 'baccarat': return { n: v.baccarat.spellen };
    default: return {};
  }
}

// de uitbetaaltabel: [koppen, rijen] met platte tekst, of null
function uitbetaling(h, s) {
  const t = h.T.pagina('casinospellen').tabel;
  const v = C.v1;
  const tegen = n => h.tekst(h.T.tekst('casinospellen.vast.tegen'), { n: String(n).replace('.', ',') });
  const tekst = x => h.tekst(x);
  switch (s.id) {
    case 'suikerbaron': {
      const m = v.suikerbaron.min;
      const kol = [{ n: m, aantal: m + 1 }, { van: m + 2, tot: m + 3 }, { van: m + 4, tot: m + 6 }, { n: m + 7 }]
        .map((w, i) => h.tekst(t.snoep[i], Object.fromEntries(Object.entries(w).map(([k, x]) => [k, String(x)]))));
      return [[tekst(t.teken)].concat(kol), v.suikerbaron.symbolen.slice().reverse().map(x => [x.n].concat(x.h.map(keer)))];
    }
    case 'visdief': case 'draak':
      return [[tekst(t.teken), '3', '4', '5'], v[s.id].symbolen.slice().sort((a, b) => b.h[2] - a.h[2]).map(x => [x.n].concat(x.h.map(keer)))];
    case 'kraslot':
      return [[tekst(t.prijs), h.tekst(h.T.tekst('casinospellen.vast.kansKop'))],
        v.kraslot.prijzen.map(([p, w]) => [`${getal(p)}×`, h.tekst(h.T.tekst('casinospellen.vast.kansWaarde'), { n: getal(Math.round(v.kraslot.noemer / w)) })])];
    case 'blackjack': {
      const pp = v.blackjack.perfectPairs, e = v.blackjack.eenentwintigPlus3;
      return [[tekst(t.hand), h.tekst(h.T.tekst('casinospellen.vast.terugKop'))], [
        [t.blackjack.blackjack, tegen('1,5')], [t.blackjack.winst, tegen(1)],
        ...Object.keys(pp).map(k => [`${t.perfectPairs.kop}: ${t.perfectPairs[k].toLowerCase()}`, tegen(pp[k])]),
        ...Object.keys(e).map(k => [`${t.eenentwintigPlus3.kop}: ${t.eenentwintigPlus3[k].toLowerCase()}`, tegen(e[k])])
      ]];
    }
    case 'roulette':
      // een inzet op n getallen betaalt (36 / n) − 1 tegen 1; de nul is het voordeel van het huis
      return [[tekst(t.inzetOp), h.tekst(h.T.tekst('casinospellen.vast.terugKop'))],
        [1, 2, 3, 4, 6, 12, 18].map((n, i) => [t.roulette[i], tegen(s.max / n - 1)])];
    case 'holdem': case 'videopoker': {
      const tab = s.id === 'holdem' ? v.holdem.ante : v.videopoker.tabel;
      return [[tekst(t.hand), h.tekst(h.T.tekst('casinospellen.vast.terugKop'))], Object.keys(tab).map(k => [t.poker[k], tegen(tab[k])])];
    }
    case 'baccarat':
      return [[tekst(t.inzetOp), h.tekst(h.T.tekst('casinospellen.vast.terugKop'))],
        [[t.baccarat[0], tegen(1)], [t.baccarat[1], tegen(v.baccarat.bankPer100 / 100)], [t.baccarat[2], tegen(v.baccarat.gelijkspel)]]];
    default: return null;
  }
}

function tabelHtml(h, kop, rijen) {
  const th = kop.map((k, i) => `<th scope="col"${i ? ' class="r"' : ''}>${h.esc(k)}</th>`).join('');
  const tr = rijen.map(r => `<tr><th scope="row">${h.esc(r[0])}</th>${r.slice(1).map(c => `<td class="r">${h.esc(c)}</td>`).join('')}</tr>`).join('');
  return `<div class="tabel-kader"><table class="tabel tabel--spel"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}

const spelVan = h => C.SPELLEN.find(x => x.id === h.pagina.spel);
const tekstVan = h => h.T.pagina('casinospellen').spellen[h.pagina.adres];

module.exports = function casinoSpel(h) {
  const s = spelVan(h);
  const st = tekstVan(h);
  const vast = h.T.pagina('casinospellen').vast;
  const casino = h.T.pagina('casino');
  const per = casino.per_spel.blokken;
  const w = Object.fromEntries(Object.entries(waarden(s)).map(([k, x]) => [k, String(x)]));
  const naam = { spel: s.naam };
  const delen = [V.symbolen(Object.values(GROEP_ICOON).concat(['i-let-op']))];

  // balk spelgeld en 18+ (zoals /casino) en de banner met één knop naar het spel
  const balk = V.alineas(h, V.blokVan(casino, 'balk').tekst, 'lidbalk__tekst');
  const knop = V.speel(h, h.tekst(V.knoppen(per[3].knop)[0].label, naam), `/game/casino/${s.id}`, `/game/casino/${s.id}`);
  delen.push(V.bannerTab(h, {
    label: `[${h.tekst(vast.kruimel)}](/casino) · ${st.soort}`, kop: s.naam, tekst: h.tekst(st.wat, w), knoppen: [knop],
    klein: [{ html: h.html(per[4].tekst) }], icoon: GROEP_ICOON[s.groep]
  }).replace('<div class="muur banner__muur">', `${balk ? `<div class="lidbalk lidbalk--casino" role="note"><div class="muur">${balk}</div></div>` : ''}<div class="muur banner__muur">`));

  // cover en feiten
  const feiten = [[vast.soortLabel, st.soort]];
  if (s.groep !== 'gratis') {
    feiten.push([vast.terugLabel, `${pct(s.rtp)}%`], [vast.schommelLabel, vast.schommeling[s.vol] || vast.schommeling[0]],
      [vast.maxLabel, h.tekst(vast.maxWaarde, { n: getal(s.max) })]);
  }
  const dl = feiten.map(([k, x]) => `<div><dt>${h.esc(h.tekst(k))}</dt><dd>${h.esc(h.tekst(x))}</dd></div>`).join('');
  const cover = `<img class="spelkaart__cover" src="${h.esc(dataSvg(covers().svg(s.id)))}" width="320" height="200" alt="" decoding="async">`;
  delen.push(h.blok('in-het-kort', `<div class="spelkaart">${cover}<div><h2>${h.esc(h.tekst(vast.feitenKop))}</h2><dl class="spelkaart__feiten">${dl}</dl></div></div>`));

  // zo werkt het
  delen.push(h.blok('zo-werkt-het', `<h2>${h.esc(h.tekst(vast.regelsKop))}</h2><ol class="stappen stappen--drie">` +
    st.regels.map(r => `<li>${h.html(r, w)}</li>`).join('') + '</ol>'));

  // wat het uitbetaalt
  const tabel = uitbetaling(h, s);
  const terug = s.groep === 'gratis'
    ? `<p class="blok__tekst">${h.html(vast.radTekst, { n: String(C.v1.rad.vakken.length) })}</p>`
    : `<p class="blok__tekst">${h.html(per[2].tekst, { rtp: pct(s.rtp) })}</p>`;
  delen.push(h.blok('uitbetaling', `<h2>${V.kop(h, per[1].kop)}</h2>${terug}${tabel ? tabelHtml(h, tabel[0], tabel[1]) : ''}`));

  // slot: één zin en één knop; daaronder de andere spellen uit dezelfde groep en de link naar alle spellen
  const slot = casino.slotblok.blokken[0];
  delen.push(h.blok('slot', `<div class="slot"><p>${V.kop(h, slot.kop)}</p>${knop}</div>`));
  const { CASINO } = require('../../server/routes/site');
  const andere = CASINO.filter(p => p.spel !== s.id && C.SPELLEN.find(x => x.id === p.spel).groep === s.groep)
    .map(p => `[${C.SPELLEN.find(x => x.id === p.spel).naam}](${p.pad})`);
  delen.push(h.verder(vast.andereKop, andere.concat([vast.alleSpellen])));
  return delen.join('\n');
};

// titel, beschrijving en alt voor zoekmachines en deelbeelden (08 §6.1, 06-casino.js per spel)
module.exports.meta = function (h) {
  const s = spelVan(h);
  const st = tekstVan(h);
  const blok = s.groep === 'gratis' ? h.T.pagina('casinospellen').zoek_rad : h.T.pagina('casino').voor_zoekmachines.blokken[2];
  const w = { spel: s.naam, korte_uitleg: st.korte_uitleg, rtp: pct(s.rtp) };
  return { titel: h.tekst(blok.titel, w), beschrijving: h.tekst(blok.beschrijving, w), alt: h.tekst(st.wat, waarden(s)) || s.naam };
};
