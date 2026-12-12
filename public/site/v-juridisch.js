'use strict';
// De pagina’s uit de voet (BOUWPLAN M5-08, ontwerp 08 §1 en §11, adviezen 08-website/04, /05 en /06):
// /spelregels, /privacy, /voorwaarden, /cookies, /toegankelijkheid en, tot M5-07 er een formulier van maakt, /contact als
// tekst. Welke tekst bij welke pagina hoort, staat bovenaan content/juridisch/<naam>.md (tekst, secties, concept, meta);
// de teksten zelf staan in gedeeld/site/teksten/ en worden hier niet herschreven.
//
// Een concept (privacy, voorwaarden, en de spelregels die erbij horen) krijgt bovenaan het kader uit het tekstbestand: "Dit
// is een concept. Een jurist loopt deze tekst na…". De tweede regel van dat kader is een open punt van de jurist, dus in
// productie start de server niet tot de jurist het heeft weggehaald (ontwerp 08 §4). Open punten (bedrijfsgegevens, datums)
// worden nooit ingevuld: een regel met een open punt valt weg, en een kop zonder iets eronder ook.

const fs = require('fs');
const path = require('path');
const V = require('./v-tab');

const MAP = path.join(__dirname, '..', '..', 'content', 'juridisch');

// kop van een .md-bestand: regels "sleutel: waarde" tussen twee regels "---"
function leesKop(bestand) {
  const s = fs.readFileSync(bestand, 'utf8');
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(s);
  if (!m) throw new Error(`site: ${bestand} heeft geen kop tussen ---`);
  const kop = {};
  for (const r of m[1].split('\n')) { const i = r.indexOf(':'); if (i > 0) kop[r.slice(0, i).trim()] = r.slice(i + 1).trim(); }
  return { kop, lijf: s.slice(m[0].length) };
}

const bron = naam => leesKop(path.join(MAP, naam + '.md')).kop;

// eigen opmaak bovenop T.alsHtml: *schuin* en `code`
const extra = s => s.replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s.,)]|$)/g, '$1<em>$2</em>').replace(/`([^`]+)`/g, '<code>$1</code>');
const html = (h, t) => { const x = h.html(t); return x === null ? null : extra(x); };
const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^\d+\.\s*/, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// één blok uit een tekstbestand: kop (h2), alinea’s, genummerde regels, lijst, tabel, links
function blok(h, b, st) {
  const delen = [];
  for (const t of V.lijst(b.tekst)) { const x = html(h, t); if (x) delen.push(`<p>${x}</p>`); }
  if (b.stappen) {
    // de nummers lopen over de koppen door; een regel met een open punt valt weg, maar de nummers erna blijven gelijk
    const li = b.stappen.map((t, i) => [html(h, t), st.regel + i]).filter(x => x[0]).map(([x, n]) => `<li value="${n}">${x}</li>`).join('');
    if (li) delen.push(`<ol class="regels">${li}</ol>`);
    st.regel += b.stappen.length;
  }
  if (b.lijst) {
    const li = b.lijst.map(t => html(h, t)).filter(Boolean).map(x => `<li>${x}</li>`).join('');
    if (li) delen.push(`<ul>${li}</ul>`);
  }
  if (b.tabel) delen.push(tabel(h, b.tabel));
  if (b.links) delen.push(`<p>${b.links.split(' · ').map(l => html(h, l)).filter(Boolean).join(' · ')}</p>`);
  // een kop zonder iets eronder (alles was een open punt) valt weg; een blok zonder kop blijft als het iets heeft
  if (!delen.length) return '';
  const k = b.kop ? V.kop(h, b.kop) : null;
  if (b.kop && !k) return '';
  return k ? `<section class="artikel" id="${slug(V.zonderSterren(b.kop))}"><h2>${k}</h2>${delen.join('')}</section>`
    : `<div class="artikel">${delen.join('')}</div>`;
}

// tabel: eerste rij is de koprij; een rij met een open punt valt weg. Op de telefoon worden de rijen kaarten (site.css),
// met de kop van elke kolom als data-kop.
function tabel(h, rijen) {
  const kop = rijen[0].map(c => h.tekst(c));
  const th = kop.map(c => `<th scope="col">${h.esc(c)}</th>`).join('');
  const tr = rijen.slice(1).map(r => {
    const cellen = r.map(c => html(h, c));
    if (cellen.some(c => c === null)) return '';
    return `<tr>${cellen.map((c, i) => i === 0 ? `<th scope="row">${c}</th>` : `<td data-kop="${h.esc(kop[i])}">${c}</td>`).join('')}</tr>`;
  }).join('');
  return `<div class="tabel-kader"><table class="tabel tabel--tekst"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}

// het kader "Dit is een concept…" uit het tekstbestand (eerste regel; de tweede is het open punt van de jurist)
function conceptRegel(h, sleutel) {
  const [pagina, sectie] = sleutel.split('.');
  const b = V.blokVan(h.T.pagina(pagina), sectie);
  const regels = V.lijst(b.tekst).map(t => h.html(t));
  return regels.filter(Boolean).join(' ');
}

function juridisch(h) {
  const p = h.pagina;
  if (p.naam === 'contact') return contact(h);
  const kop = bron(p.naam);
  const tp = h.T.pagina(kop.tekst);
  const secties = kop.secties.split(',').map(s => s.trim());
  const st = { regel: 1 };
  const blokken = [];
  for (const s of secties) for (const b of tp[s].blokken) if (!b.titel) blokken.push(b);
  // het eerste blok met een kop is de h1; wat eronder staat, gaat mee in de banner
  const eerste = blokken.shift();
  // in de banner alleen de eerste alinea; de rest van dat blok (alinea’s, tabel) komt bovenaan de tekst
  const [lede, ...verder] = V.lijst(eerste.tekst);
  const teksten = [lede].filter(Boolean).map(t => html(h, t)).filter(Boolean);
  const rest = Object.assign({}, eerste, { kop: null, tekst: verder });
  if (verder.length || rest.tabel || rest.lijst || rest.stappen) blokken.unshift(rest);
  let banner = h.banner({ kop: V.zonderSterren(eerste.kop), tekst: [], teken: false, label: kop.concept ? 'x' : null });
  if (kop.concept) {
    banner = banner.replace(/<p class="banner__label">x<\/p>/, `<p class="banner__label concept" role="note">${V.ico('i-info', 'concept__ico')}${conceptRegel(h, kop.concept)}</p>`);
  }
  banner = banner.replace('</h1>', `</h1>${teksten.map(t => `<p class="banner__tekst">${t}</p>`).join('')}`);
  const lijf = blokken.map(b => blok(h, b, st)).filter(Boolean).join('');
  return [V.symbolen(['i-info']), banner, `<div class="muur"><div class="juridisch">${lijf}</div></div>`].join('\n');
}

// /contact als tekst (M5-08), zonder formulier: kop, "Misschien staat het hier al" met de meest gevraagde vragen, en
// mailen, bellen en wie we zijn. Wat een open punt van de eigenaar heeft (e-mail, telefoon, bedrijf), valt weg.
function contact(h) {
  const p = h.T.pagina('contact');
  const k = V.blokVan(p, 'kop');
  const delen = [V.symbolen(['i-info', 'i-pijl-r'])];
  delen.push(h.banner({ kop: V.zonderSterren(k.kop), tekst: k.tekst, teken: false }));

  // de meest gevraagde vragen, als links naar /hulp; een vraag die op /hulp wegvalt (open punt), ook hier
  const vragen = h.hulp.VRAGEN.filter(v => v.top && h.html(v.antwoord)).map(v =>
    `<li><a class="snel" href="/hulp#${h.esc(v.id)}"><span>${h.html(v.vraag)}</span>${V.ico('i-pijl-r')}</a></li>`).join('');
  const lid = p.waar_gaat_het_over.blokken[1];
  const misschien = V.blokVan(p, 'misschien_staat_het_hier_al');
  delen.push(h.blok('misschien', `<h2>${V.kop(h, misschien.kop)}</h2><ul class="snel-lijst">${vragen}</ul>` +
    V.alineas(h, h.betalen ? lid.tekst : [], 'blok__tekst')));   // opzeggen en herroepen alleen met betalen aan (A2-8)

  const wie = p.liever_mailen_of_bellen_en_wie_we_zijn.blokken.filter(b => b.kop);
  const st = { regel: 1 };
  const lijf = wie.map(b => blok(h, b, st)).filter(Boolean).join('');
  if (lijf) delen.push(h.blok('wie', `<div class="juridisch">${lijf}</div>`));
  return delen.join('\n');
}

module.exports = juridisch;

// titel en beschrijving voor pagina’s waarvan het tekstbestand ze in een andere sectie heeft (cookies, toegankelijkheid)
module.exports.meta = function meta(h) {
  if (h.pagina.naam === 'contact') return null;
  const kop = bron(h.pagina.naam);
  return kop.meta ? V.blokVan(h.T.pagina(kop.tekst), kop.meta) : null;
};
module.exports.leesKop = leesKop;
