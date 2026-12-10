'use strict';
// Tab Families `/families` (BOUWPLAN M5-T, ontwerp 08 §3, teksten 08-teksten/07-families.md, advies 08-website/01 §3.4).
// Banner · alle families (ankers #<id>) · binnenkomen en opklimmen · de grote klus · wie heeft de macht · slot · verder.
//
// "Alle families": de twaalf uit gedeeld/data/families.js (M2-08), elk met een eigen anker (/families#garde, de route stuurt
// /families/<id> hierheen). Per familie de naam, "Voordeel: …" (sterk) en "Binnenkomen vanaf …" (vanafRang). De zin per
// familie ({familie_zin}) staat nog niet in de data; die regel valt weg tot hij er is (geen verzonnen zinnen).

const fs = require('fs');
const path = require('path');
const V = require('./v-tab');
const RANG = require('../../gedeeld/regels/rangen');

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
    const w = { familie: f.naam, familie_zin: f.zin, familie_voordeel: f.sterk, familie_rang: RANG.RANGEN[f.vanafRang].naam };
    // een regel waarvan de waarde (nog) niet in de data staat, valt weg
    const regels = V.lijst(per.tekst).filter(t => h.F.plaatshouders(t).every(k => w[k] || h.f[k]))
      .map(t => h.html(t, w)).filter(Boolean).map(x => `<p>${x}</p>`).join('');
    return `<li class="familie" id="${h.esc(f.id)}"><h3>${h.html(V.zonderSterren(per.kop), w)}</h3>${regels}</li>`;
  }).join('');
  return h.blok('alle', `<h2>${V.kop(h, kopBlok.kop)}</h2><ul class="families">${items}</ul>`);
}
