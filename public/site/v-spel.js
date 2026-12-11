'use strict';
// Tab Spel `/spel` (BOUWPLAN M5-T, ontwerp 08 §3, teksten 08-teksten/02-spel.md, advies 08-website/01 §3.4).
// Banner · een dag en energie · rangen (anker #rangen, de rail met alle rangen) · wit en zwart geld · personage en kleding ·
// bezit en training (anker #training) · je eerste kwartier (anker #begin) · slot · verder lezen. Zes uitlegblokken.
// De rangnamen komen uit gedeeld/regels/rangen.js; elk ander getal uit gedeeld/site/feiten.js.

const V = require('./v-tab');
const RANG = require('../../gedeeld/regels/rangen');

module.exports = function spel(h) {
  const p = h.T.pagina('spel');
  const b = V.blokVan(p, 'banner');
  const delen = [V.symbolen(['i-klok', 'i-energie', 'i-ster', 'i-geld', 'i-jij', 'i-zaak', 'i-halter'])];

  delen.push(V.bannerTab(h, {
    kop: V.zonderSterren(b.kop), tekst: b.tekst, icoon: V.tabIcoon('spel'),
    knoppen: [V.speel(h, V.knoppen(b.knop)[0].label, '/spel')]
  }));

  // een dag en je energie: twee kaarten naast elkaar
  const dag = p.een_dag_en_je_energie.blokken;
  delen.push(h.blok('dag', `<div class="twee-uitleg">` +
    V.kaart(h, 'i-klok', dag[0], 'nieuwe-dag') + V.kaart(h, 'i-energie', dag[1], 'energie') + `</div>`));

  // rangen: de rail met alle rangen, de eerste en de laatste uitgelicht
  const r = p.rangen.blokken;
  const rail = RANG.RANGEN.map((x, i) => `<li${i === 0 || i === RANG.RANGEN.length - 1 ? ' class="rail__uit"' : ''}>` +
    `<span class="rail__nr" aria-hidden="true">${i + 1}</span>${h.esc(x.naam)}</li>`).join('');
  delen.push(V.uitleg(h, { id: 'rangen', icoon: 'i-ster', kop: r[0].kop, tekst: r[0].tekst,
    na: `<ol class="rail">${rail}</ol><p class="blok__link">${h.html(r[1].links)}</p>` }));

  // wit en zwart geld, personage en kleding: twee kaarten naast elkaar op de computer
  delen.push(h.blok('geld', `<div class="twee-uitleg">` +
    V.kaart(h, 'i-geld', V.blokVan(p, 'wit_en_zwart_geld'), 'wit-en-zwart') +
    V.kaart(h, 'i-jij', V.blokVan(p, 'je_personage_en_je_kleding'), 'personage') + `</div>`));

  const bezit = p.wat_je_bezit_en_wat_je_leert.blokken;
  delen.push(h.blok('bezit', `<div class="twee-uitleg">` +
    V.kaart(h, 'i-zaak', bezit[0], 'wat-je-bezit') + V.kaart(h, 'i-halter', bezit[1], 'training') + `</div>`));

  const begin = V.blokVan(p, 'je_eerste_kwartier');
  const stappen = begin.stappen.map(s => h.html(s)).filter(Boolean).map(s => `<li>${s}</li>`).join('');
  // je eerste kwartier: de stappen links, het scherm Start uit het spel rechts (STIJL §2)
  delen.push(h.blok('begin', `<div class="zo"><h2>${V.kop(h, begin.kop)}</h2><ol class="stappen">${stappen}</ol></div>` +
    `<div class="telefoons telefoons--een">${V.telefoon(h, 'spel-start.webp', h.T.pagina('start').zo.onderschriften[0])}</div>`));

  delen.push(V.slotEnVerder(h, p));
  return delen.join('\n');
};
