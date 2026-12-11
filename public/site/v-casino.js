'use strict';
// Tab Casino `/casino` (BOUWPLAN M5-T, ontwerp 08 §3, 08-teksten/06-casino.md, STIJL §2).
// Balk spelgeld en 18+ bovenaan in het openingsbeeld · banner zonder knop · waarom een casino · de spellen in drie groepen
// (uit gedeeld/casino/casino-data.js: naam en gemiddeld terug) met het rad apart · zo werkt een spel · speel met je hoofd
// erbij (openovergokken.nl) · als je lid bent · slot · verder lezen.
// Elke tegel linkt naar zijn pagina /casino/<spel> (M5-09, v-casino-spel.js; adressen in CASINO van server/routes/site.js).

const V = require('./v-tab');
const adres = id => require('../../server/routes/site').CASINO.find(p => p.spel === id).pad;
const C = require('../../gedeeld/casino/casino-data');

const GROEP = { slots: 0, snel: 1, tafels: 2 };
const ICOON = { slots: 'i-kraslot', snel: 'i-raket', tafels: 'i-kaarten' };
const pct = rtp => String(rtp / 100).replace('.', ',');

module.exports = function casino(h) {
  const p = h.T.pagina('casino');
  const b = V.blokVan(p, 'banner');
  const delen = [V.symbolen(['i-kraslot', 'i-raket', 'i-kaarten', 'i-rad', 'i-slot', 'i-let-op'])];

  const balk = V.alineas(h, V.blokVan(p, 'balk').tekst, 'lidbalk__tekst');
  delen.push(h.banner({ kop: V.zonderSterren(b.kop), tekst: b.tekst })
    .replace('<div class="muur banner__muur">', `${balk ? `<div class="lidbalk lidbalk--casino" role="note"><div class="muur">${balk}</div></div>` : ''}<div class="muur banner__muur">`));

  const waarom = V.blokVan(p, 'waarom_een_casino');
  delen.push(V.uitleg(h, { id: 'waarom', icoon: 'i-slot', kop: waarom.kop, tekst: waarom.tekst }));

  // de spellen per groep
  const sp = p.de_spellen.blokken;
  const groepNamen = sp[1].tekst.split(' · ');
  const terug = p.per_spel.blokken[2].tekst.match(/\*\*(.+?)\*\*/)[1];
  const groepen = Object.keys(GROEP).map(g => {
    const tegels = C.SPELLEN.filter(s => s.groep === g).map(s =>
      `<li><a class="spel" href="${adres(s.id)}"><span class="spel__icoon">${V.ico(ICOON[g])}</span><span class="spel__naam">${h.esc(s.naam)}</span>` +
      `<span class="spel__terug">${h.esc(h.tekst(terug, { rtp: pct(s.rtp) }))}</span></a></li>`).join('');
    return `<section class="spelgroep" aria-labelledby="g-${g}"><h3 id="g-${g}">${h.esc(groepNamen[GROEP[g]])}</h3><ul class="spellen">${tegels}</ul></section>`;
  }).join('');
  const [radNaam, radZin] = V.zonderSterren(sp[2].kop).split(' · ');
  const radSpel = C.SPELLEN.find(s => s.groep === 'gratis');
  const rad = radSpel
    ? `<p class="rad">${V.ico('i-rad', 'rad__ico')}<span><a href="${adres(radSpel.id)}"><strong>${h.esc(radNaam)}</strong></a> ${h.esc(radZin)}</span></p>` : '';
  delen.push(h.blok('spellen', `<h2>${V.kop(h, sp[0].kop)}</h2><div class="spelgroepen">${groepen}</div>${rad}`));

  const zo = V.blokVan(p, 'zo_werkt_een_spel');
  delen.push(h.blok('zo-werkt-het', `<h2>${V.kop(h, zo.kop)}</h2><ol class="stappen">${zo.stappen.map(s => `<li>${h.html(s)}</li>`).join('')}</ol>`));

  const hoofd = V.blokVan(p, 'speel_met_je_hoofd_erbij');
  const lid = V.blokVan(p, 'lidmaatschap_en_het_casino');
  delen.push(h.blok('hoofd', `<div class="twee-uitleg">${V.kaart(h, 'i-let-op', hoofd, 'met-je-hoofd')}${V.kaart(h, V.tabIcoon('lidmaatschap'), lid, 'als-je-lid-bent')}</div>`));

  delen.push(V.slotEnVerder(h, p));
  return delen.join('\n');
};
