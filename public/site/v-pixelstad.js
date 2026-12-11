'use strict';
// Tab Pixelstad `/pixelstad` (BOUWPLAN M5-T, ontwerp 08 §3, 08-teksten/04-pixelstad.md, STIJL §2).
// Lidbalk · banner · drie stadsdelen · van boven of door je eigen ogen (drie echte beelden uit de stad in telefoonkaders,
// met de drie camerastanden als onderschrift) · wat je alleen hier kunt · VIP of High roller · proefweek · wat je nodig hebt
// · slot · verder lezen.
// De beelden komen uit de nieuwe stad zoals die nu in de bouw is (docs/revamp/bouw/beeld/stad2-e2-*). Het onderschrift
// "Beeld van de huidige stad" uit 08-teksten/04 hoort bij beelden van de oude stad en staat er daarom niet bij.

const V = require('./v-tab');

module.exports = function pixelstad(h) {
  const p = h.T.pagina('pixelstad');
  const b = V.blokVan(p, 'banner');
  const delen = [V.symbolen(['i-auto', 'i-sleutel'])];

  // de lidbalk staat bovenaan in het openingsbeeld (eerlijk vooraf), zonder de knop omlaag te duwen
  const lid = V.alineas(h, V.blokVan(p, 'lidbalk').tekst, 'lidbalk__tekst');
  const [speel, lidmaatschap] = V.knoppen(b.links);
  delen.push(V.bannerTab(h, {
    kop: V.zonderSterren(b.kop), tekst: b.tekst, icoon: V.tabIcoon('pixelstad'),
    knoppen: [V.speel(h, speel.label, '/pixelstad'), h.knop(lidmaatschap.href, lidmaatschap.label)]
  }).replace('<div class="muur banner__muur">', `${lid ? `<div class="lidbalk" role="note"><div class="muur">${lid}</div></div>` : ''}<div class="muur banner__muur">`));

  const delenBlok = V.blokVan(p, 'een_stad_uit_drie_delen');
  const [inleiding, ...steden] = V.lijst(delenBlok.tekst);
  const kolommen = steden.map(t => h.html(t)).filter(Boolean).map(x => `<li class="stadsdeel"><p>${x}</p></li>`).join('');
  delen.push(h.blok('stadsdelen', `<h2>${V.kop(h, delenBlok.kop)}</h2>${V.alineas(h, [inleiding], 'blok__tekst')}<ul class="stadsdelen">${kolommen}</ul>`));

  const ogen = p.van_boven_of_door_je_eigen_ogen.blokken;
  const [boven, achter, eigen] = V.knoppen(ogen[1].knop).map(k => k.label);
  delen.push(h.blok('camera', `<div class="zo"><h2>${V.kop(h, ogen[0].kop)}</h2>${V.alineas(h, ogen[0].tekst, 'blok__tekst')}</div><div class="telefoons telefoons--drie">` +
    V.telefoon(h, 'stad-boven.webp', boven) + V.telefoon(h, 'stad-achter.webp', achter, 'telefoon--hoog') +
    V.telefoon(h, 'stad-ogen.webp', eigen) + `</div>`));

  const hier = V.blokVan(p, 'wat_je_alleen_hier_kunt');
  const lijst = hier.lijst.map(t => h.html(t)).filter(Boolean).map(x => `<li><p>${x}</p></li>`).join('');
  delen.push(h.blok('alleen-hier', `<h2>${V.kop(h, hier.kop)}</h2><ul class="hier">${lijst}</ul>`));

  const vh = V.blokVan(p, 'vip_of_high_roller_in_de_stad');
  delen.push(V.uitleg(h, { id: 'vip-of-high-roller', icoon: V.tabIcoon('lidmaatschap'), kop: vh.kop, tekst: vh.tekst,
    na: `<p class="blok__link">${h.html(vh.links)}</p>` }));
  const proef = V.blokVan(p, 'een_week_proberen');
  const nodig = V.blokVan(p, 'wat_je_nodig_hebt');
  delen.push(h.blok('proberen', `<div class="twee-uitleg">${V.kaart(h, 'i-sleutel', proef, 'proefweek')}${V.kaart(h, 'i-auto', nodig, 'nodig')}</div>`));

  delen.push(V.slotEnVerder(h, p));
  return delen.join('\n');
};
