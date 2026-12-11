'use strict';
// Startpagina `/` (BOUWPLAN M5-T, stijlbesluit 11 december: docs/revamp/bouw/STIJL.md §2). De blokken en teksten zijn die
// van het raamwerk (renderStart in server/routes/site.js, 08-teksten/01-start.md); deze view zet er blok 3 tussen:
// "Zo ziet het eruit", echte schermen uit het spel in telefoonkaders, na de zes tegels.
// Twee van de drie schermen: het derde (Wie ben jij?) toont de personages die de eigenaar afkeurde (STIJL §1); het komt
// erbij zodra de nieuwe personages er zijn. Daarom ook niet de zin "Drie schermen uit het spel".

const V = require('./v-tab');
const { renderStart } = require('../../server/routes/site');

module.exports = function start(h) {
  const s = h.T.pagina('start');
  const [start, klus] = s.zo.onderschriften;
  // links de kop en wat je ziet, rechts de twee schermen (op de telefoon eronder)
  const lijst = [start, klus].map(t => h.html(t)).filter(Boolean).map(x => `<li>${x}</li>`).join('');
  const zo = h.blok('zo-ziet-het-eruit', `<div class="zo"><h2>${h.esc(s.zo.kop)}</h2><ol class="zo__lijst">${lijst}</ol></div>` +
    `<div class="telefoons">${V.telefoon(h, 'spel-start.webp')}${V.telefoon(h, 'spel-klus.webp', null, 'telefoon--hoog')}</div>`);
  const html = renderStart(h);
  // na de zes tegels, voor "Zo begin je": zo laden de schermen pas als je scrolt (budget tot load, FEITEN §11.5)
  const i = html.indexOf('<section class="blok" id="beginnen">');
  return html.slice(0, i) + zo + '\n' + html.slice(i);
};
