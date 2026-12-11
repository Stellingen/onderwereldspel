'use strict';
// Tab Verhaal `/verhaalmodus` (BOUWPLAN M5-T, ontwerp 08 §3, teksten 08-teksten/05-verhaal.md, advies 08-website/01 §3.4).
// Deze pagina beschrijft De Bezorger alleen; het verhaal zelf (/verhaal, public/verhaal.html, js/, css/, stad/) blijft
// onaangeroerd en wordt hier nergens geladen. De knop gaat uitgelogd via registreren naar /verhaal, ingelogd meteen.
// Banner met label · waar het over gaat · seizoen 1 · hoe het speelt · wat je nodig hebt · slot · verder lezen.

const V = require('./v-tab');

module.exports = function verhaal(h) {
  const p = h.T.pagina('verhaal');
  const b = V.blokVan(p, 'banner');
  const [label, ...tekst] = V.lijst(b.tekst);
  const delen = [V.symbolen(['i-boek', 'i-ster', 'i-speel', 'i-sleutel'])];

  delen.push(V.bannerTab(h, {
    label, kop: V.zonderSterren(b.kop), tekst, icoon: V.tabIcoon('verhaal'),
    knoppen: [V.speel(h, V.knoppen(b.knop)[0].label, '/verhaal', '/verhaal')]
  }));

  // vier kaarten, twee aan twee op de computer
  const kaarten = [
    ['over', 'i-boek', 'waar_het_over_gaat'], ['seizoen-1', 'i-ster', 'seizoen_1'],
    ['spelen', 'i-speel', 'hoe_het_speelt'], ['nodig', 'i-sleutel', 'wat_je_nodig_hebt']
  ].map(([id, icoon, sectie]) => V.kaart(h, icoon, V.blokVan(p, sectie), id)).join('');
  delen.push(h.blok('verhaal', `<div class="twee-uitleg">${kaarten}</div>`));

  delen.push(V.slotEnVerder(h, p, { verder: '/verhaal', naar: '/verhaal' }));
  return delen.join('\n');
};
