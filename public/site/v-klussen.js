'use strict';
// Tab Klussen `/klussen` (BOUWPLAN M5-T, ontwerp 08 §3, teksten 08-teksten/03-klussen.md, advies 08-website/01 §3.4).
// Banner · feitenrij · je speelt de klus zelf · zes soorten · alle klussen (anker #alle, per rang een uitklapper, de eerste
// open) · als het misgaat en hitte · auto’s en huurmoorden · slot · verder lezen. Vijf uitlegblokken.
// De klussen komen uit gedeeld/regels/misdaden.js: naam, soort, energie, wachttijd en buit van en tot. Geen kans (de tekst
// zegt waarom), geen Kroonklussen (die zijn van de Pixelstad). Bedragen via gedeeld/teksten/regels.js (€ met harde spatie).

const V = require('./v-tab');
const M = require('../../gedeeld/regels/misdaden');
const RANG = require('../../gedeeld/regels/rangen');
const R = require('../../gedeeld/teksten/regels');

const SOORT_ICOON = { straat: 'i-straat', kraak: 'i-sleutel', geweld: 'i-hart', fraude: 'i-masker', smokkel: 'i-zak', invloed: 'i-handel' };
const euro = cent => R.bedrag(cent / 100);
const klok = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const groot = s => s.charAt(0).toUpperCase() + s.slice(1);

module.exports = function klussen(h) {
  const p = h.T.pagina('klussen');
  const b = V.blokVan(p, 'banner');
  const delen = [V.symbolen(['i-gezocht', 'i-auto'].concat(Object.values(SOORT_ICOON)))];

  delen.push(V.bannerTab(h, {
    kop: V.zonderSterren(b.kop), tekst: b.tekst, icoon: V.tabIcoon('klussen'),
    knoppen: [V.speel(h, V.knoppen(b.knop)[0].label, '/klussen')]
  }));

  // feitenrij: **getal** woord · … (de stijl .feiten staat in de kritieke css, onder de banner)
  const feiten = V.blokVan(p, 'feitenrij').tekst.split(' · ').map(t => {
    const m = /^\*\*(.+?)\*\*\s*(.*)$/.exec(t);
    return `<li><b>${h.esc(h.tekst(m[1]))}</b>${h.esc(m[2])}</li>`;
  }).join('');
  delen.push(`<div class="muur"><ul class="feiten">${feiten}</ul></div>`);

  const zelf = V.blokVan(p, 'je_speelt_de_klus_zelf');
  // je speelt de klus zelf: links de tekst, rechts een echte klus uit het spel (STIJL §2)
  const s = h.T.pagina('start').zo.onderschriften[1];
  delen.push(h.blok('zelf', `<div class="zo"><h2>${V.kop(h, zelf.kop)}</h2>${V.alineas(h, zelf.tekst, 'blok__tekst')}</div>` +
    `<div class="telefoons telefoons--een">${V.telefoon(h, 'spel-klus.webp', s)}</div>`));

  // zes soorten: elke soort een tegel met zijn icoon
  const soorten = V.blokVan(p, 'zes_soorten');
  const tegels = soorten.lijst.map((t, i) => {
    const s = Object.keys(M.SOORTEN)[i];
    const x = h.html(t);
    return x ? `<li class="soort"><span class="soort__icoon">${V.ico(SOORT_ICOON[s])}</span><p>${x}</p></li>` : '';
  }).join('');
  delen.push(h.blok('soorten', `<h2>${V.kop(h, soorten.kop)}</h2>${V.alineas(h, soorten.tekst, 'blok__tekst')}<ul class="soorten">${tegels}</ul>`));

  // alle klussen per rang
  const alle = p.alle_klussen.blokken;
  const kol = ['Klus', 'Soort', 'Energie', 'Wachttijd', 'Buit'];
  const perRang = RANG.RANGEN.map((rang, r) => {
    const rijen = M.vanRang(r).map(k => `<tr><th scope="row">${h.esc(k.naam)}</th><td data-kop="${kol[1]}">${groot(k.soort)}</td>` +
      `<td data-kop="${kol[2]}">${k.en}</td><td data-kop="${kol[3]}">${klok(k.wacht)}</td>` +
      `<td data-kop="${kol[4]}">${h.esc(euro(k.lo))} tot ${h.esc(euro(k.hi))}</td></tr>`).join('');
    if (!rijen) return '';
    return `<details class="rang"${r === 0 ? ' open' : ''} id="rang-${r + 1}"><summary><span class="rang__nr" aria-hidden="true">${r + 1}</span>` +
      `${h.esc(rang.naam)}</summary><div class="tabel-kader"><table class="tabel tabel--klussen"><thead><tr>` +
      kol.map(c => `<th scope="col">${c}</th>`).join('') + `</tr></thead><tbody>${rijen}</tbody></table></div></details>`;
  }).join('');
  delen.push(h.blok('alle', `<h2>${V.kop(h, alle[0].kop)}</h2>${V.alineas(h, alle[0].tekst, 'blok__tekst')}<div class="rangen">${perRang}</div>`));

  const mis = p.als_het_misgaat.blokken;
  const stappen = mis[0].tekst.map(t => h.html(t)).filter(Boolean).map(x => `<li>${x}</li>`).join('');
  delen.push(V.uitleg(h, { id: 'misgaat', icoon: 'i-gezocht', kopHtml: V.kop(h, mis[0].kop), tekst: [],
    na: `<ol class="stappen stappen--drie">${stappen}</ol><h3 id="hitte">${V.kop(h, mis[1].kop)}</h3>${V.alineas(h, mis[1].tekst, 'blok__tekst')}` }));

  const auto = V.blokVan(p, 'auto_s_en_huurmoorden');
  delen.push(V.uitleg(h, { id: 'autos', icoon: 'i-auto', kop: auto.kop, tekst: auto.tekst }));

  delen.push(V.slotEnVerder(h, p));
  return delen.join('\n');
};
