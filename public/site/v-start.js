'use strict';
// Startpagina `/` (BOUWPLAN M5-T, 08-teksten/01-start.md, stijlbesluit 11 december: docs/revamp/bouw/STIJL.md §2).
// Teksten en blokken van het raamwerk (renderStart in server/routes/site.js), met drie veranderingen:
//   1. de vier cijfers staan in het openingsbeeld, groot onder de knop;
//   2. de zes tegels worden brede banden: per onderdeel het sfeerbeeld van M5-04 (public/site/beeld/tab-<tab>.svg), de kop
//      en de zin van de tegel en, waar er een is, een echt scherm uit het spel in een telefoonkader; om en om links en rechts;
//   3. "Zo ziet het eruit": drie scherpe schermen met onderschrift (Start, een minigame, de stad), na de banden, zodat ze pas
//      laden als je scrolt (budget tot load, FEITEN §11.5).
// Het scherm "Wie ben jij?" (karaktermaker) staat er niet bij: dat toont de personages die de eigenaar afkeurde (STIJL §1).

const V = require('./v-tab');
const { renderStart, TABS } = require('../../server/routes/site');

// een echt scherm per onderdeel, waar er een is (bron: docs/revamp/bouw/beeld/)
const SCHERM = { spel: 'spel-bajes.webp', klussen: 'mg-talk.webp', pixelstad: 'stad-boven.webp', families: 'spel-familie.webp' };

module.exports = function start(h) {
  const s = h.T.pagina('start');
  let html = renderStart(h);

  // 1. de cijfers in het openingsbeeld
  const fBegin = html.indexOf('<div class="muur"><ul class="feiten">');
  const fEind = html.indexOf('</ul></div>', fBegin) + '</ul></div>'.length;
  const feiten = html.slice(fBegin, fEind).replace('<div class="muur"><ul class="feiten">', '<ul class="feiten feiten--banner">').replace('</ul></div>', '</ul>');
  html = html.slice(0, fBegin) + html.slice(fEind);
  const bEind = html.indexOf('</div></section>');
  html = html.slice(0, bEind) + feiten + html.slice(bEind);

  // 2. de banden in plaats van de tegels
  const banden = s.tegels.map((t, i) => {
    const tab = TABS.find(x => x.naam === t.tab);
    const beeld = V.beeldUrl(`tab-${t.tab}.svg`);
    const scherm = SCHERM[t.tab] ? V.telefoon(h, SCHERM[t.tab], null, 'band__telefoon') : '';
    return `<section class="band tab--${t.tab}${i % 2 ? ' band--om' : ''}" aria-labelledby="band-${t.tab}">` +
      (beeld ? `<img class="band__beeld" src="${h.esc(beeld)}" width="1600" height="686" alt="" loading="lazy" decoding="async">` : '') +
      `<div class="muur band__muur"><div class="band__tekst"><p class="band__label">${h.icoon(t.tab)}</p>` +
      `<h2 id="band-${t.tab}"><a href="${tab.pad}">${h.esc(t.kop)}${V.ico('i-pijl-r', 'band__pijl')}</a></h2>` +
      `<p>${h.html(t.tekst)}</p></div>${scherm}</div></section>`;
  }).join('\n');
  const oBegin = html.indexOf('<section class="blok" id="onderdelen">');
  const oEind = html.indexOf('</section>', oBegin) + '</section>'.length;

  // 3. drie schermen met onderschrift
  const [start, klus] = s.zo.onderschriften;
  const stad = `**${h.T.tekst('kader.tabbalk.tabs.2')}.** ${s.tegels.find(t => t.tab === 'pixelstad').tekst}`;
  const zo = h.blok('zo-ziet-het-eruit', `<h2>${h.esc(s.zo.kop)}</h2><div class="telefoons telefoons--drie telefoons--zo">` +
    V.telefoon(h, 'spel-start.webp', start) + V.telefoon(h, 'mg-grab.webp', klus, 'telefoon--hoog') + V.telefoon(h, 'stad-achter.webp', stad) + `</div>`);

  return V.symbolen(['i-pijl-r']) + html.slice(0, oBegin) + `<div class="banden">${banden}</div>\n${zo}` + html.slice(oEind);
};
