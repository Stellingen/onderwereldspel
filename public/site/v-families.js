'use strict';
// Tab Families `/families` (BOUWPLAN M5-T, ontwerp 08 §3, teksten 08-teksten/07-families.md, advies 08-website/01 §3.4).
// Banner · alle families (ankers #<id>) · binnenkomen en opklimmen · de grote klus · wie heeft de macht · slot · verder.
//
// "Alle families" heeft per familie {familie}, {familie_zin}, {familie_voordeel} en {familie_rang} nodig uit de
// familiedata (FEITEN §7.6). Die staat nog niet in gedeeld/data/; zolang dat zo is, valt het blok weg (geen verzonnen
// families). Zodra gedeeld/data/families.js er is met FAMILIES = [{id, naam, zin, voordeel, rang}], staat het er vanzelf.

const fs = require('fs');
const path = require('path');
const V = require('./v-tab');

const DATA = path.join(__dirname, '..', '..', 'gedeeld', 'data', 'families.js');

module.exports = function families(h) {
  const p = h.T.pagina('families');
  const b = V.blokVan(p, 'banner');
  const delen = [V.symbolen(['i-sleutel', 'i-doel', 'i-trofee'])];

  delen.push(V.bannerTab(h, {
    kop: V.zonderSterren(b.kop), tekst: b.tekst, icoon: V.tabIcoon('families'),
    knoppen: [V.speel(h, V.knoppen(b.knop)[0].label, '/families')]
  }));

  const lijst = alleFamilies(h, p);
  if (lijst) delen.push(lijst);

  const binnen = V.blokVan(p, 'binnenkomen_en_opklimmen');
  delen.push(V.uitleg(h, { id: 'binnenkomen', icoon: 'i-sleutel', kop: binnen.kop, tekst: binnen.tekst }));
  const groot = V.blokVan(p, 'de_grote_klus');
  delen.push(V.uitleg(h, { id: 'grote-klus', icoon: 'i-doel', kop: groot.kop, tekst: groot.tekst }));
  const macht = V.blokVan(p, 'wie_heeft_de_macht');
  delen.push(V.uitleg(h, { id: 'macht', icoon: 'i-trofee', kop: macht.kop, tekst: macht.tekst }));

  delen.push(V.slotEnVerder(h, p));
  return delen.join('\n');
};

function alleFamilies(h, p) {
  if (!fs.existsSync(DATA)) return '';
  const D = require(DATA);
  const fam = D.FAMILIES || [];
  if (!fam.length) return '';
  const [kopBlok, per] = p.alle_families.blokken;
  const items = fam.map(f => {
    const w = { familie: f.naam, familie_zin: f.zin, familie_voordeel: f.voordeel, familie_rang: f.rang };
    const regels = V.lijst(per.tekst).map(t => h.html(t, w)).filter(Boolean).map(x => `<p>${x}</p>`).join('');
    return `<li class="familie" id="${h.esc(f.id)}"><h3>${h.html(V.zonderSterren(per.kop), w)}</h3>${regels}</li>`;
  }).join('');
  return h.blok('alle', `<h2>${V.kop(h, kopBlok.kop)}</h2><ul class="families">${items}</ul>`);
}
