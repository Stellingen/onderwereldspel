'use strict';
// Hulp `/hulp`: het hulpcentrum (BOUWPLAN M5-T, ontwerp 08 §3 en §10, teksten 08-teksten/09-hulp.md, advies 08-website/04 §3.1).
// Kop met zoeken · storingsregel · meest gevraagd · de acht groepen met alle vragen · lukt het niet?
//
// Zoeken werkt zonder script: het formulier doet GET /hulp?z=…; de route rendert dan deze pagina opnieuw met
// module.exports.zoek, met de treffers bovenaan (zelfde functie als het spel: hulp-data.js zoek(), hooguit 8).
// Elke vraag heeft zijn id als anker (/hulp#niet-inloggen) en elke groep ook (/hulp#lidmaatschap). Een vraag waarvan het
// antwoord een open punt heeft (eigenaar, ontwerp 01), valt weg, en een tegel die ernaar wijst ook.
// Op de computer staan de groepen links als inhoud (3/12) en de vragen rechts (9/12).
// Nog niet: "Had je hier iets aan?" (telt per vraag op de server, tabel hulp_stem) en het tellen van zoektermen zonder
// treffer (hulp_zoek); daar is een route voor nodig die er nog niet is.

const V = require('./v-tab');

const TEGEL_ICOON = { 'niet-inloggen': 'i-sleutel', opzeggen: 'i-kruis', 'fout-gevonden': 'i-bel', 'vals-spelen': 'i-gezocht', verbannen: 'i-tralies', verwijderen: 'i-min' };

function pagina(h, term) {
  const p = h.T.pagina('hulp');
  const k = p.kop_en_zoeken.blokken;
  const [lede, vraagLabel] = V.lijst(k[0].tekst);
  const zoekKnop = V.knoppen(k[0].knop)[0].label;
  const delen = [V.symbolen(['i-zoek', 'i-pijl-r', 'i-bel'].concat(Object.values(TEGEL_ICOON)))];

  // kop met het zoekveld (in de banner, zodat het in het eerste scherm staat)
  const zoekVorm = `<form class="zoek" action="/hulp" method="get" role="search">` +
    `<label class="zoek__label" for="z">${h.esc(vraagLabel)}</label><div class="zoek__rij">` +
    `<input class="zoek__veld" id="z" name="z" type="search" maxlength="80" autocomplete="off" enterkeyhint="search"` +
    `${term ? ` value="${h.esc(term)}"` : ''}>` +
    `<button class="knop knop--messing zoek__knop" type="submit">${V.ico('i-zoek', 'zoek__ico')}<span>${h.esc(zoekKnop)}</span></button></div></form>`;
  delen.push(V.bannerTab(h, { kop: V.zonderSterren(k[0].kop), tekst: [lede], icoon: V.tabIcoon('hulp') })
    .replace('</div></section>', `${zoekVorm}</div></section>`));

  const zichtbaar = v => !!h.html(v.antwoord);
  const vraagHtml = (v, open) => `<details class="vraag" id="${h.esc(v.id)}"${open ? ' open' : ''}><summary>${h.html(v.vraag)}</summary>` +
    `<div class="vraag__antwoord"><p>${h.html(v.antwoord)}</p></div></details>`;

  // treffers
  if (term) {
    const treffers = h.hulp.zoek(term, 8).filter(zichtbaar);
    const zin = treffers.length
      ? h.html(k[2].tekst, { aantal: String(treffers.length), zoekterm: term })
      : h.html(k[1].tekst, { zoekterm: term });
    delen.push(h.blok('treffers', `<div class="treffers" role="status"><h2 class="treffers__kop">${zin}</h2>` +
      `${treffers.length ? `<div class="vragen">${treffers.map(v => vraagHtml(Object.assign({}, v, { id: 'z-' + v.id }), true)).join('')}</div>` : ''}</div>`));
  }

  const storing = V.alineas(h, V.blokVan(p, 'storingsregel').tekst, 'storingsregel');
  if (storing) delen.push(`<div class="muur">${storing}</div>`);

  // meest gevraagd: zes tegels
  const meest = V.blokVan(p, 'meest_gevraagd');
  const tegels = meest.links.split(' · ').map(l => {
    const m = /\[([^\]]+)\]\(#([a-z0-9-]+)\)/.exec(l);
    const v = h.hulp.vraag(m[2]);
    if (!v || !zichtbaar(v)) return '';
    return `<li><a class="snel" href="#${m[2]}">${V.ico(TEGEL_ICOON[m[2]] || 'i-pijl-r', 'snel__ico')}<span>${h.esc(m[1])}</span></a></li>`;
  }).join('');
  delen.push(h.blok('meest', `<h2>${V.kop(h, meest.kop)}</h2><ul class="snel-lijst snel-lijst--tegels">${tegels}</ul>`));

  // de acht groepen: inhoud links op de computer, vragen rechts
  const groepen = h.hulp.GROEPEN.map(g => ({ g, vragen: h.hulp.inGroep(g.id).filter(zichtbaar) })).filter(x => x.vragen.length);
  const inhoud = groepen.map(({ g, vragen }) => `<li><a href="#${g.id}">${h.esc(g.naam)}</a></li>`).join('');
  const lijst = groepen.map(({ g, vragen }) => `<section class="groep" id="${g.id}" aria-labelledby="g-${g.id}"><h2 id="g-${g.id}">${h.esc(g.naam)}</h2>` +
    `<div class="vragen">${vragen.map(v => vraagHtml(v)).join('')}</div></section>`).join('');
  delen.push(h.blok('vragen', `<div class="hulp"><nav class="inhoud" aria-label="${h.esc(h.tabNaam('hulp'))}"><ul>${inhoud}</ul></nav>` +
    `<div class="hulp__vragen">${lijst}</div></div>`));

  // lukt het niet?
  const niet = V.blokVan(p, 'lukt_het_niet');
  const contact = V.knoppen(niet.links)[0];
  delen.push(h.blok('contact', `<div class="slot slot--hulp"><h2>${V.kop(h, niet.kop)}</h2>${V.alineas(h, niet.tekst, 'blok__tekst')}` +
    `<a class="knop knop--messing" href="${h.esc(contact.href)}">${h.esc(contact.label)}</a></div>`));
  return delen.join('\n');
}

module.exports = h => pagina(h, null);
module.exports.zoek = (h, term) => pagina(h, term);

// titel, beschrijving en alt: zolang betalen uit staat zonder betalen en opzeggen (A2-8)
module.exports.meta = function (h) {
  return h.betalen ? null : h.T.pagina('hulp').zonder_betalen.blokken[0];
};
