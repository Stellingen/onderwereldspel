'use strict';
// Contact en melden (M5-07, ontwerp 08 §10, 08-teksten/10-contact.md).
//
// Draait op de server, zoals v-toegang.js: elke functie krijgt h (de hulpjes van server/routes/site.js) en de gegevens van
// routes/contact.js en geeft {pad, titel, beschrijving, main}. contact.js zet dat in het site-sjabloon (ctx.site.losPagina).
// Alles is een gewoon formulier en werkt zonder script. Zonder script staan alle onderwerpen als keuzerondjes boven één
// formulier; de vragen en velden die bij een onderwerp horen, toont css (:has) zodra je het onderwerp kiest.
//   contact(h, d)   d = {waarden, fouten, kaart, email (gemaskeerd adres van een ingelogde speler of null), klaar: {nr, email}}
//   melden(h, d)    d = {soort, over, plek, waarden, fouten, kaart, klaar}
//   module.exports(h) de statische versie (zonder kaart) als de routetabel van de site deze view gebruikt.

const V = require('./v-toegang');
const { veld, melding, formulier, hoofdknop, zonder, knopTekst, knoppen } = V;

const C = h => h.T.pagina('contact');

// De acht onderwerpen (10-contact.md §2), met de waarde in berichten.onderwerp en de vragen uit hulp-data.js (§3).
const ONDERWERPEN = [
  { k: 'inloggen', db: 'spel', vragen: ['niet-inloggen', 'wachtwoord-vergeten'] },
  { k: 'werkt-niet', db: 'fout', vragen: ['laadt-niet', 'traag'], techniek: true },
  { k: 'kwijt', db: 'spel', vragen: ['geld-kwijt', 'casino-weg'], techniek: true },
  { k: 'betaling', db: 'lid', vragen: ['opzeggen', 'herroepen', 'betaald-geen-lid'] },
  { k: 'speler', db: 'speler', vragen: ['vals-spelen'] },
  { k: 'ban', db: 'ban', vragen: ['verbannen'] },
  { k: 'privacy', db: 'privacy', vragen: ['verwijderen', 'gegevens-inzien', 'ouder'] },
  { k: 'vraag', db: 'overig', vragen: ['wat-is-onderwereld', 'klikspel-pixelstad'] }
];

// De redenen van de meldknop, in de volgorde van het meldblad, met de waarde in meldingen_speler.reden.
const REDENEN = ['naam', 'gegevens', 'reclame', 'beheer', 'accounts', 'valsspelen', 'strafbaar'];

const BERICHT = { min: 20, max: 2000 };
const MELD_TEKST_MAX = 500;

// teksten die niet in 10-contact.md staan (het e-mailadres mag leeg blijven, fouten bij het melden van een fout)
const EIGEN = {
  email_label: 'E-mailadres (mag leeg blijven)',
  email_hulp: 'Hier sturen we ons antwoord naartoe. Zonder adres kunnen we je niet antwoorden.',
  ander_adres: 'Ander adres',
  ander_adres_hulp: 'Laat leeg om naar het adres van je account te antwoorden.',
  geen_email: 'Je nummer is **H-{nr}**. Je gaf geen e-mailadres op, dus antwoorden kunnen we niet. Noem dit nummer als je ons later nog schrijft.',
  nog_een: 'Nog een bericht sturen',
  opnieuw: 'Je bericht is niet verstuurd. Lees het nog even na en druk opnieuw op Versturen.',
  druk: 'Versturen lukt nu niet. Probeer het over een paar minuten opnieuw.',
  bericht_leeg: 'Schrijf je bericht. Vertel wat er gebeurde en wanneer.',
  wat_mee: 'Dit sturen we mee',
  meld_kop_bug: 'Wat werkt er niet?',
  meld_intro_bug: 'Vertel wat je deed en wat er misging. We sturen zelf mee op welke plek in het spel je was.',
  meld_wat_bug: 'Wat zag je?',
  meld_naam: 'Naam van de speler',
  meld_naam_leeg: 'Vul de naam in zoals je hem in het spel ziet.',
  meld_naam_onbekend: 'We kennen geen speler met deze naam. Controleer hoe je hem schrijft.',
  meld_zelf: 'Jezelf melden kan niet.',
  meld_reden_leeg: 'Kies waarom je deze speler meldt.',
  meld_tekst_lang: `Hooguit ${MELD_TEKST_MAX} tekens.`,
  meld_bug_kort: 'Schrijf iets meer: minstens 10 tekens.',
  meld_bug_klaar: 'Bedankt. Je melding heeft nummer **H-{nr}**. We kijken ernaar.',
  naar_spel: 'Terug naar het spel',
  kop_iemand: 'Iemand melden',
  kop_wie: 'Wie maakt Onderwereld?'
};

const vh = '<span class="vh">Fout: </span>';
const foutRegel = (h, id, fout) => `<p class="veld__fout" id="${id}-fout"${fout ? '' : ' hidden'}>${vh}<span data-fout-tekst>${fout ? h.html(fout) : ''}</span></p>`;

// tekstvak in dezelfde vorm als veld() van v-toegang.js
function tekstvak(h, o) {
  const beschreven = [o.hulp ? `${o.id}-hulp` : '', o.fout ? `${o.id}-fout` : ''].filter(Boolean).join(' ');
  return `<div class="veld${o.fout ? ' veld--fout' : ''}" data-veld="${o.naam}">` +
    `<label class="veld__label" for="${o.id}">${h.esc(o.label)}</label>` +
    (o.hulp ? `<p class="veld__hulp" id="${o.id}-hulp">${o.hulp}</p>` : '') +
    `<textarea class="invoer invoer--vak" id="${o.id}" name="${o.naam}" rows="${o.rijen || 6}" maxlength="${o.max}"` +
    `${beschreven ? ` aria-describedby="${beschreven}"` : ''}${o.fout ? ' aria-invalid="true"' : ''}>${h.esc(o.waarde || '')}</textarea>` +
    foutRegel(h, o.id, o.fout) + '</div>';
}

const pot = '<div class="pot" aria-hidden="true"><label for="c-url">Website</label><input id="c-url" name="url" type="text" tabindex="-1" autocomplete="off"></div>';

function labels(h) {
  return knoppen(C(h).waar_gaat_het_over.blokken[0].knop.join(' '));
}

// "Misschien staat het hier al": per onderwerp de vragen als uitklappers; css toont alleen die van het gekozen onderwerp
function vragen(h) {
  const per = new Map();
  for (const o of ONDERWERPEN) for (const id of o.vragen) per.set(id, (per.get(id) || []).concat(o.k));
  const items = [...per.entries()].map(([id, bij]) => {
    const v = h.hulp.vraag(id);
    const a = v && h.html(v.antwoord);
    if (!a) return '';
    return `<details class="vraag" data-bij="${bij.join(' ')}"><summary>${h.html(v.vraag)}</summary><p class="vraag__antwoord">${a}</p></details>`;
  }).join('');
  return items;
}

function contactMain(h, d) {
  const p = C(h);
  const kop = p.kop.blokken[0];
  const w = d.waarden || {};
  const f = d.fouten || {};
  const lab = labels(h);
  const wg = p.waar_gaat_het_over.blokken;
  const fb = p.formulier.blokken;
  const veldTekst = fb[1].tekst;            // E-mailadres, hulp, Je bericht, hulp, vinkje
  const extra = fb[3], speler = fb[5];

  if (d.klaar) {
    const nb = p.formulier.na_versturen.blokken[0];
    const tekst = d.klaar.email ? h.html(nb.tekst, { nr: String(d.klaar.nr), email_gemaskeerd: d.klaar.email }) : h.html(EIGEN.geen_email, { nr: String(d.klaar.nr) });
    const paneel = `<div class="code-kaart contact__klaar" role="status"><h2 class="code-kaart__kop">${h.esc(zonder(nb.kop))}</h2><p>${tekst}</p>` +
      `<div class="knoppen-rij"><a class="knop knop--messing" href="/">${h.esc('Naar de startpagina')}</a><a class="knop" href="/contact">${h.esc(EIGEN.nog_een)}</a></div></div>`;
    return { main: banner(h, kop) + `<section class="blok contact"><div class="muur contact__muur"><div class="toegang__paneel contact__paneel">${paneel}</div></div></section>` };
  }

  const keuzes = ONDERWERPEN.map((o, i) =>
    `<label class="keuze"><input type="radio" name="onderwerp" value="${o.k}" id="o-${o.k}"${w.onderwerp === o.k ? ' checked' : ''}` +
    `${f.onderwerp ? ' aria-invalid="true" aria-describedby="c-onderwerp-fout"' : ''} required><span>${h.esc(lab[i])}</span></label>`).join('');
  const onderwerp = `<fieldset class="veld veld--groep keuzes${f.onderwerp ? ' veld--fout' : ''}" data-veld="onderwerp">` +
    `<legend class="veld__label"><h2 class="contact__vraag">${h.esc(zonder(wg[0].kop))}</h2></legend>` +
    `<div class="keuzes__rij">${keuzes}</div>${foutRegel(h, 'c-onderwerp', f.onderwerp)}</fieldset>`;

  // wat bij een onderwerp hoort: de korte weg bij betaling en bij een speler, de vragen, de extra velden
  // opzeggen en herroepen alleen als afrekenen aan staat (A2-8)
  const bij = `<div class="bij" data-bij="betaling">${(h.betalen ? wg[1].tekst : []).map(t => `<p>${h.html(t)}</p>`).join('')}</div>` +
    `<div class="bij" data-bij="speler"><p>${h.html(wg[2].tekst)}</p></div>`;
  const misschien = vragen(h);
  const extraVelden =
    `<div class="bij" data-bij="inloggen">${veld(h, { id: 'c-naam', naam: 'naam', label: extra.tekst[0], auto: 'username', waarde: w.naam, extra: 'autocapitalize="none" spellcheck="false" maxlength="32"' })}</div>` +
    `<div class="bij" data-bij="speler">${veld(h, { id: 'c-speler', naam: 'speler', label: speler.tekst[0], waarde: w.speler, extra: 'autocapitalize="none" spellcheck="false" maxlength="24"' })}</div>`;

  const email = d.email
    ? `<div class="veld"><p class="veld__label">${h.html(fb[2].tekst.replace(/\s*\[[^\]]+\]$/, ''), { email_gemaskeerd: d.email })}</p>` +
      `<details class="uitklap"${w.email || f.email ? ' open' : ''}><summary class="uitklap__kop">${h.esc(EIGEN.ander_adres)}</summary><div class="uitklap__binnen">` +
      veld(h, { id: 'c-email', naam: 'email', type: 'email', label: veldTekst[0], hulp: h.esc(EIGEN.ander_adres_hulp), auto: 'email', waarde: w.email, fout: f.email, extra: 'maxlength="254" spellcheck="false"' }) +
      '</div></details></div>'
    : veld(h, { id: 'c-email', naam: 'email', type: 'email', label: EIGEN.email_label, hulp: h.esc(EIGEN.email_hulp), auto: 'email', waarde: w.email, fout: f.email, extra: 'maxlength="254" spellcheck="false"' });

  const techniek = `<div class="veld"><label class="vinkje"><input type="checkbox" name="techniek" value="1"${w.techniek ? ' checked' : ''}> <span>${h.esc(veldTekst[4])}</span></label>` +
    `<p class="veld__hulp bij" data-bij="werkt-niet kwijt">${h.html(fb[0].tekst)}</p>` +
    `<details class="uitklap"><summary class="uitklap__kop">${h.esc(knopTekst(fb[1].knop[0]))}</summary><p class="uitklap__binnen veld__hulp">${h.html(fb[8].tekst)}</p></details></div>`;

  const formHtml = formulier('/contact', 'contact',
    melding(h, f.algemeen) +
    `<input type="hidden" name="kaart" value="${h.esc(d.kaart || '')}"><input type="hidden" name="van" value="${h.esc(w.van || '')}">` +
    onderwerp + bij + extraVelden +
    tekstvak(h, { id: 'c-bericht', naam: 'bericht', label: veldTekst[2], hulp: h.html(veldTekst[3]), waarde: w.bericht, fout: f.bericht, max: BERICHT.max }) +
    email + techniek + pot +
    hoofdknop(h, knopTekst(fb[1].knop[1]), ' data-bezig'), ' id="contactForm"');

  // rechts (onder op de telefoon): de vragen bij het onderwerp, en wie we zijn (alleen wat de eigenaar al invulde)
  const ms = p.misschien_staat_het_hier_al.blokken[0];
  const wie = p.liever_mailen_of_bellen_en_wie_we_zijn.blokken.filter(b => b.kop).map(b => {
    const t = [].concat(b.tekst).map(x => h.html(x)).filter(Boolean);
    return t.length ? `<section class="contact__wie"><h2>${h.esc(zonder(b.kop))}</h2>${t.map(x => `<p>${x}</p>`).join('')}</section>` : '';
  }).join('');
  const zij = `<aside class="contact__zij" aria-labelledby="c-misschien"><section class="contact__misschien"><h2 id="c-misschien">${h.esc(zonder(ms.kop))}</h2>` +
    `<p class="contact__eerst">${h.esc('Kies eerst waar het over gaat.')}</p><div class="vragen vragen--smal">${misschien}</div>` +
    `<p><a href="/hulp">${h.esc('Alle vragen en antwoorden')}</a></p></section>${wie}</aside>`;

  return {
    main: banner(h, kop) +
      `<section class="blok contact" aria-label="${h.esc('Je bericht')}"><div class="muur contact__muur">` +
      `<div class="toegang__paneel contact__paneel">${formHtml}</div>${zij}</div></section>`
  };
}

function banner(h, kop) {
  return h.banner({ kop: zonder(kop.kop), tekst: kop.tekst, teken: false });
}

function contact(h, d) {
  const z = C(h).voor_zoekmachines.blokken[0];
  return { pad: '/contact', titel: h.tekst(z.titel), beschrijving: h.tekst(z.beschrijving), main: contactMain(h, d || {}).main };
}

// ---------------------------------------------------------------- melden (de meldknop: een speler, een naam of een fout)

function melden(h, d) {
  const mb = C(h).de_meldknop_in_het_spel.blokken;
  const blad = mb[1];
  const f = d.fouten || {};
  const w = d.waarden || {};
  const bug = d.soort === 'bug';
  const k = knoppen(blad.knop);
  const terug = d.terug || '/game';
  let kop, paneel, intro = [];

  if (d.klaar) {
    kop = bug ? EIGEN.meld_kop_bug : EIGEN.kop_iemand;
    const t = bug ? h.html(EIGEN.meld_bug_klaar, { nr: String(d.klaar.nr) }) : h.html(mb[2].tekst);
    paneel = `<div class="code-kaart" role="status"><p>${t}</p><a class="knop knop--messing formulier__knop" href="${h.esc(terug)}">${h.esc(EIGEN.naar_spel)}</a></div>`;
  } else if (bug) {
    kop = EIGEN.meld_kop_bug;
    intro = [h.esc(EIGEN.meld_intro_bug)];
    paneel = formulier('/melden', 'melden',
      melding(h, f.algemeen) + verborgen(h, d) +
      tekstvak(h, { id: 'm-tekst', naam: 'tekst', label: EIGEN.meld_wat_bug, waarde: w.tekst, fout: f.tekst, max: MELD_TEKST_MAX, rijen: 5 }) +
      knoppenRij(h, k[0], terug, k[1]));
  } else {
    const naam = d.over || '';
    kop = naam ? h.vul(zonder(blad.kop), { naam }) : EIGEN.kop_iemand;
    const redenen = REDENEN.map((r, i) =>
      `<label class="keuze keuze--rij"><input type="radio" name="reden" value="${r}"${(w.reden || (d.soort === 'naam' ? 'naam' : '')) === r ? ' checked' : ''}` +
      `${f.reden ? ' aria-invalid="true" aria-describedby="m-reden-fout"' : ''} required><span>${h.esc(blad.tekst[i])}</span></label>`).join('');
    paneel = formulier('/melden', 'melden',
      melding(h, f.algemeen) + verborgen(h, d, naam) +
      (naam ? '' : veld(h, { id: 'm-over', naam: 'over', label: EIGEN.meld_naam, waarde: w.over, fout: f.over, extra: 'autocapitalize="none" spellcheck="false" maxlength="24"' })) +
      `<fieldset class="veld veld--groep${f.reden ? ' veld--fout' : ''}"><legend class="veld__label">${h.esc(naam ? 'Waarom?' : 'Waarom meld je deze speler?')}</legend>` +
      `<div class="keuzes__lijst">${redenen}</div>${foutRegel(h, 'm-reden', f.reden)}</fieldset>` +
      tekstvak(h, { id: 'm-tekst', naam: 'tekst', label: blad.tekst[7], waarde: w.tekst, fout: f.tekst, max: MELD_TEKST_MAX, rijen: 4 }) +
      knoppenRij(h, k[0], terug, k[1]));
  }
  return {
    pad: '/melden', titel: 'Melden · Onderwereld', beschrijving: 'Breekt een speler de spelregels, of werkt er iets niet in het spel? Meld het hier. We bekijken elke melding zelf en laten je weten wat we ermee deden.',
    main: V.kader(h, { kop, intro, paneel })
  };
}

function verborgen(h, d, over) {
  return `<input type="hidden" name="soort" value="${h.esc(d.soort === 'bug' ? 'bug' : d.soort === 'naam' ? 'naam' : 'speler')}">` +
    (over ? `<input type="hidden" name="over" value="${h.esc(over)}">` : '') +
    `<input type="hidden" name="plek" value="${h.esc(d.plek || '')}"><input type="hidden" name="terug" value="${h.esc(d.terug || '')}">` +
    `<input type="hidden" name="kaart" value="${h.esc(d.kaart || '')}">` +
    '<div class="pot" aria-hidden="true"><label for="m-url">Website</label><input id="m-url" name="url" type="text" tabindex="-1" autocomplete="off"></div>';
}

function knoppenRij(h, verstuur, terug, annuleer) {
  return '<div class="knoppen-rij knoppen-rij--gelijk">' +
    `<button class="knop knop--messing" type="submit" data-bezig>${h.esc(verstuur)}</button>` +
    `<a class="knop" href="${h.esc(terug)}">${h.esc(annuleer)}</a></div>`;
}

// de statische versie voor de routetabel van de site (zonder kaart: versturen toont het formulier dan nog één keer)
module.exports = function (h) { return contactMain(h, {}).main; };
module.exports.contact = contact;
module.exports.melden = melden;
module.exports.ONDERWERPEN = ONDERWERPEN;
module.exports.REDENEN = REDENEN;
module.exports.BERICHT = BERICHT;
module.exports.MELD_TEKST_MAX = MELD_TEKST_MAX;
module.exports.EIGEN = EIGEN;
