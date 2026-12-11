'use strict';
// Betalen op de site (M5-07, ontwerp 08 §9, 08-teksten/08-lidmaatschap.md en 15-account.md).
//
// Draait op de server. routes/contact.js geeft de gegevens en zet de uitkomst in het site-sjabloon.
//   betaald(h, d)    /lidmaatschap/betaald?betaling=<id>
//                    d = {staat: 'betaald'|'open'|'lang'|'mislukt'|'uit'|'onbekend', tier, lidnaam, tot, volgende, prijs, bewijs, url}
//   opzeggen(h, d)   /account/lidmaatschap/opzeggen   d = {staat: 'vraag'|'opgezegd'|'geen'|'gratis', lidnaam, einddatum, terug, fout}
//   herroepen(h, d)  /account/lidmaatschap/herroepen  d = {lijst: [...], klaar: {terug_bedrag}, fout}
// Alles zijn gewone formulieren (POST naar hetzelfde adres met een veld doe) en werkt zonder script. Met betalen uit (fase 0)
// staat er nergens een koopknop.
// betaalAan(): of betalen aanstaat; contact.js zet dat bij het opstarten (zetBetaal), v-account.js leest het.

const V = require('./v-toegang');
const { melding, kader, formulier, zonder, knoppen } = V;

const L = h => h.T.pagina('lidmaatschap');
let BETAAL = { aan: false };

const EIGEN = {
  uit_kop: 'Betalen kan nog niet',
  uit: 'Lid worden kan nog niet. Je speelt gratis verder, met alles erop en eraan wat bij Gratis hoort.',
  onbekend_kop: 'Deze betaling kennen we niet',
  onbekend: 'Controleer de link uit je mail. Onder Mijn account zie je altijd of je lid bent.',
  los: 'Je betaling is binnen. De bevestiging staat in je mailbox, met de voorwaarden als pdf. Je bent {lidnaam} tot en met {einddatum}. Daarna stopt het vanzelf en schrijven we niets af.',
  nu_heb: 'Dit heb je nu',
  tot: 'Lid tot en met',
  volgende: 'Volgende afschrijving',
  bewijs: 'Bewijsnummer',
  naar_spel: 'Naar het spel',
  naar_account: 'Naar Mijn account',
  kijk: 'Opnieuw kijken',
  terug_account: 'Terug naar Mijn account',
  geen: 'Je lidmaatschap loopt niet vanzelf door. Het stopt op {einddatum} en we schrijven niets af. Opzeggen hoeft dus niet.',
  gratis: 'Je speelt gratis. Er is niets om op te zeggen.',
  opgezegd_kop: 'Opgezegd',
  herroep_geen: 'Er is geen aankoop die je nog kunt herroepen. Dat kan tot {bedenktijd_dagen} dagen na het betalen.',
  herroep_som: 'Je betaalde {bedrag}. Voor {dagen_lid} dagen lidmaatschap houden we {ingehouden} in.',
  herroep_tot: 'Herroepen kan tot en met {datum_herroepen}.'
};

function zetBetaal(b) { BETAAL = { aan: !!(b && b.aan) }; }
const betaalAan = () => BETAAL.aan;

// de lijst "Dit heb je nu" uit de kaarten van /lidmaatschap (dezelfde getallen als daar)
function lijstVan(h, tier) {
  const blokken = L(h).drie_kaarten.blokken;
  const b = blokken[tier === 'hr' ? 3 : 2];
  return (b && b.lijst ? b.lijst : []).map(x => h.html(x)).filter(Boolean);
}

function betaald(h, d) {
  const t = L(h).afrekenen.terug_van_de_betaalprovider.blokken;
  const tab = 'lidmaatschap';
  let kop, tekst = [], knop = [], onder = '';
  const spel = `<a class="knop knop--messing" href="/game">${h.esc(EIGEN.naar_spel)}</a>`;
  if (d.staat === 'betaald') {
    kop = h.vul(zonder(t[0].kop), { lidnaam: d.lidnaam });
    tekst = [d.volgende ? h.html(t[0].tekst, { datum: d.volgende }) : h.html(EIGEN.los, { lidnaam: d.lidnaam, einddatum: d.tot })];
    knop = [spel, `<a class="knop" href="/account#lidmaatschap">${h.esc(EIGEN.naar_account)}</a>`];
    const lijst = lijstVan(h, d.tier);
    const feiten = [[EIGEN.tot, d.tot], d.volgende ? [EIGEN.volgende, `${d.volgende}, ${d.prijs}`] : null, d.bewijs ? [EIGEN.bewijs, d.bewijs] : null]
      .filter(Boolean).map(([a, b]) => `<div><dt>${h.esc(a)}</dt><dd>${h.esc(b)}</dd></div>`).join('');
    onder = `<div class="betaald__kaart"><h2>${h.esc(EIGEN.nu_heb)}</h2><ul class="betaald__lijst">${lijst.map(x => `<li>${x}</li>`).join('')}</ul>` +
      `<dl class="betaald__feiten">${feiten}</dl></div>`;
  } else if (d.staat === 'open' || d.staat === 'lang') {
    kop = zonder(t[1].kop);
    tekst = [h.html(t[1].tekst)];
    if (d.staat === 'lang') tekst.push(h.html(t[3].tekst) + ` ${h.html(t[3].links)}`);
    knop = [`<a class="knop knop--messing" href="${h.esc(d.url || '/lidmaatschap')}">${h.esc(EIGEN.kijk)}</a>`];
  } else if (d.staat === 'mislukt') {
    kop = zonder(t[2].kop);
    tekst = [h.html(t[2].tekst)];
    knop = [`<a class="knop knop--messing" href="/lidmaatschap">${h.esc(knoppen(t[2].knop)[0])}</a>`, `<a class="knop" href="/game">${h.esc(EIGEN.naar_spel)}</a>`];
  } else if (d.staat === 'uit') {
    kop = EIGEN.uit_kop;
    tekst = [h.esc(EIGEN.uit)];
    knop = [spel];
  } else {
    kop = EIGEN.onbekend_kop;
    tekst = [h.esc(EIGEN.onbekend)];
    knop = [`<a class="knop knop--messing" href="/account#lidmaatschap">${h.esc(EIGEN.naar_account)}</a>`];
  }
  const main = h.banner({ kop, tekst: [], teken: false, knoppen: knop })
    .replace('</h1>', `</h1>${tekst.filter(Boolean).map(x => `<p class="banner__tekst"${d.staat === 'open' ? ' role="status"' : ''}>${x}</p>`).join('')}`) +
    (onder ? `<section class="blok betaald"><div class="muur">${onder}</div></section>` : '');
  return { pad: '/lidmaatschap/betaald', titel: `${kop} · Onderwereld`, beschrijving: 'Hoe het staat met je betaling voor het lidmaatschap van Onderwereld. Is hij binnen, dan zie je hier wat je nu hebt en tot wanneer je lid bent.', main, tab };
}

const enkel = x => String(x).replace(/\b1 dagen\b/g, '1 dag');
const terugLink = h => `<p class="toegang__wissel"><a href="/account#lidmaatschap">${h.esc(EIGEN.terug_account)}</a></p>`;

function opzeggen(h, d) {
  const b = L(h).opzeggen.blokken;
  const w = { lidnaam: d.lidnaam, einddatum: d.einddatum };
  let kop, paneel;
  if (d.staat === 'vraag') {
    kop = zonder(b[1].kop);
    const k = knoppen(b[1].knop);
    paneel = formulier('/account/lidmaatschap/opzeggen', 'opzeggen',
      melding(h, d.fout) + `<p>${h.html(b[1].tekst, w)}</p>` +
      '<div class="knoppen-rij knoppen-rij--gelijk">' +
      `<button class="knop knop--gevaar" type="submit" name="doe" value="opzeggen" data-bezig>${h.esc(k[0])}</button>` +
      `<button class="knop knop--messing" type="submit" name="doe" value="blijven">${h.esc(k[1])}</button></div>`);
  } else if (d.staat === 'opgezegd') {
    kop = EIGEN.opgezegd_kop;
    paneel = melding(h, d.fout) + `<div class="code-kaart"><p>${h.html(b[2].tekst, w)}</p>` +
      (d.terug ? `<p>${h.html(b[3].tekst)}</p>` : '') +
      formulier('/account/lidmaatschap/doorgaan', 'doorgaan', `<button class="knop knop--messing formulier__knop" type="submit" data-bezig>${h.esc(knoppen(b[2].knop)[0])}</button>`) +
      '</div>';
  } else {
    kop = zonder(b[1].kop).replace(/\?$/, '');
    paneel = melding(h, d.fout) + `<p>${d.staat === 'geen' ? h.html(EIGEN.geen, w) : h.esc(EIGEN.gratis)}</p>`;
  }
  return { pad: '/account/lidmaatschap/opzeggen', titel: 'Lidmaatschap opzeggen · Onderwereld', beschrijving: 'Zeg je lidmaatschap van Onderwereld op in twee klikken. Je blijft lid tot de einddatum, en tot die dag kun je het met één klik terugdraaien.',
    main: kader(h, { kop, paneel: paneel + terugLink(h) }) };
}

function herroepen(h, d) {
  const b = L(h).herroepen.blokken;
  let kop, paneel;
  if (d.klaar) {
    kop = zonder(b[2].kop);
    paneel = `<div class="code-kaart" role="status"><p>${h.html(b[2].tekst, { terug_bedrag: d.klaar.terug_bedrag })}</p></div>`;
  } else {
    kop = zonder(b[1].kop);
    const k = knoppen(b[1].knop);
    const lijst = d.lijst || [];
    paneel = melding(h, d.fout) + (lijst.length ? lijst.map(a => formulier('/account/lidmaatschap/herroepen', 'herroepen',
      `<input type="hidden" name="betaling" value="${a.betaling}">` +
      `<p>${enkel(h.html(b[1].tekst, a))}</p><p class="deel__tekst">${enkel(h.html(EIGEN.herroep_som, a))} ${h.html(EIGEN.herroep_tot, a)}</p>` +
      '<div class="knoppen-rij knoppen-rij--gelijk">' +
      `<button class="knop knop--gevaar" type="submit" name="doe" value="herroepen" data-bezig>${h.esc(k[0])}</button>` +
      `<a class="knop" href="/account#lidmaatschap">${h.esc(k[1])}</a></div>`)).join('')
      : `<p>${h.html(EIGEN.herroep_geen)}</p>`);
  }
  return { pad: '/account/lidmaatschap/herroepen', titel: 'Aankoop herroepen · Onderwereld', beschrijving: 'Herroep een aankoop van je lidmaatschap binnen de bedenktijd van 14 dagen. Je ziet vooraf welk bedrag je terugkrijgt, naar rato van de dagen.',
    main: kader(h, { kop, paneel: paneel + terugLink(h) }) };
}

module.exports = { betaald, opzeggen, herroepen, zetBetaal, betaalAan, EIGEN };
