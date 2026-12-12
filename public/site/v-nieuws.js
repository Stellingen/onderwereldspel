'use strict';
// Nieuws (BOUWPLAN M5-08, ontwerp 08 §1, 08-teksten/18-nieuws.md): /nieuws met de berichten, nieuwste bovenaan, en
// /nieuws/<slug> per bericht. Eén bericht per bestand in content/nieuws/<slug>.md (de route maakt de adressen).
// Een bestand wijst met `tekst` en `sectie` naar een tekst in gedeeld/site/teksten/ (zo staat het eerste bericht erin),
// of heeft zelf `titel`, `beschrijving`, `datum` en de tekst onder de streep (## voor een kop). Een datum met een open punt
// ({lanceerdatum}) valt weg; een datum als JJJJ-MM-DD wordt "10 december 2026".

const fs = require('fs');
const path = require('path');
const V = require('./v-tab');
const { leesKop } = require('./v-juridisch');

const MAP = path.join(__dirname, '..', '..', 'content', 'nieuws');
const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

// Een bericht: { slug, titel, beschrijving, datum (tekst of null), sortering, blokken: [{kop, tekst: []}] }
function bericht(h, slug) {
  const { kop, lijf } = leesKop(path.join(MAP, slug + '.md'));
  let titel, beschrijving, blokken;
  if (kop.tekst && kop.sectie) {
    const b = h.T.pagina(kop.tekst)[kop.sectie].blokken;
    const meta = b.find(x => x.titel);
    titel = meta.titel; beschrijving = meta.beschrijving;
    // de regel *{datum}* bovenaan het eerste blok is de datum, geen alinea
    // "Je kunt nu lid worden" alleen als dat kan (betalen aan, A2-8)
    blokken = b.filter(x => x.kop && (h.betalen || x.kop !== '**VIP en High roller**')).map(x => ({ kop: x.kop, tekst: V.lijst(x.tekst).filter(t => !/^\*\{[a-z_]+\}\*$/.test(t)) }));
  } else {
    titel = kop.titel; beschrijving = kop.beschrijving;
    blokken = [];
    let nu = { kop: `**${kop.kop || String(titel).replace(/ · Onderwereld$/, '')}**`, tekst: [] };
    for (const alinea of lijf.split(/\n\s*\n/).map(s => s.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean)) {
      if (/^## /.test(alinea)) { blokken.push(nu); nu = { kop: `**${alinea.slice(3)}**`, tekst: [] }; } else nu.tekst.push(alinea);
    }
    blokken.push(nu);
  }
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(kop.datum || '') ? kop.datum : null;
  const datum = iso ? `${+iso.slice(8)} ${MAANDEN[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}` : (kop.datum ? h.tekst(kop.datum) : null);
  return { slug, titel, beschrijving, iso, datum, blokken };
}

function alleBerichten(h) {
  const slugs = fs.existsSync(MAP) ? fs.readdirSync(MAP).filter(f => /^[a-z0-9-]+\.md$/.test(f)).map(f => f.slice(0, -3)) : [];
  // nieuwste bovenaan; een bericht zonder datum (nog niet gepland) staat bovenaan
  return slugs.map(s => bericht(h, s)).sort((a, b) => (b.iso || '9') .localeCompare(a.iso || '9'));
}

const tijd = (h, b) => b.datum ? `<p class="bericht__datum">${b.iso ? `<time datetime="${b.iso}">${h.esc(b.datum)}</time>` : h.esc(b.datum)}</p>` : '';

function nieuws(h) {
  const p = h.pagina;
  const tekst = h.T.pagina('nieuws');
  if (p.slug) {
    const b = bericht(h, p.slug);
    const [eerste, ...rest] = b.blokken;
    const delen = [h.banner({ kop: V.zonderSterren(eerste.kop), tekst: eerste.tekst, teken: false, label: b.datum ? 'x' : null })
      .replace(/<p class="banner__label">x<\/p>/, tijd(h, b).replace('bericht__datum', 'banner__label'))];
    const lijf = rest.map(x => {
      const al = V.alineas(h, x.tekst);
      const k = V.kop(h, x.kop);
      return al && k ? `<section class="artikel"><h2>${k}</h2>${al}</section>` : '';
    }).join('');
    delen.push(`<div class="muur"><div class="juridisch">${lijf}</div></div>`);
    const lijst = tekst.voor_zoekmachines.blokken.find(x => x.kop);
    delen.push(h.blok('terug', `<p class="blok__link"><a href="/nieuws">${h.esc(V.zonderSterren(lijst.kop))}</a></p>`));
    return delen.join('\n');
  }
  const kop = tekst.voor_zoekmachines.blokken.find(x => x.kop);
  const lees = V.knoppen(tekst.voor_zoekmachines.blokken.find(x => x.knop).knop)[0].label;
  const items = alleBerichten(h).map(b => {
    const eerste = b.blokken[0];
    const zin = V.alineas(h, eerste.tekst.slice(0, 1));
    return `<li class="bericht"><article aria-labelledby="b-${b.slug}">${tijd(h, b)}<h2 id="b-${b.slug}">` +
      `<a href="/nieuws/${b.slug}">${V.kop(h, eerste.kop)}</a></h2>${zin}` +
      `<p><a class="bericht__verder" href="/nieuws/${b.slug}" aria-describedby="b-${b.slug}">${h.esc(lees)}</a></p></article></li>`;
  }).join('');
  return [h.banner({ kop: V.zonderSterren(kop.kop), tekst: kop.tekst, teken: false }),
    h.blok('berichten', `<ul class="berichten">${items}</ul>`)].join('\n');
}

module.exports = nieuws;

// titel en beschrijving van een bericht (de lijst zelf gebruikt voor_zoekmachines)
module.exports.meta = function meta(h) {
  if (!h.pagina.slug) return null;
  const b = bericht(h, h.pagina.slug);
  return { titel: b.titel, beschrijving: b.beschrijving };
};
