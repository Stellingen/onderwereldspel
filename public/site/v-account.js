'use strict';
// Mijn account en herroepen (M5-03, ontwerp 08 §8 en §9, 08-teksten/15-account.md en 08-lidmaatschap.md).
//
// Draait op de server, zoals v-toegang.js: elke functie krijgt h en de gegevens van routes/auth.js en geeft
// {pad, titel, beschrijving, main}. Alle knoppen zijn gewone formulieren (POST /account met een veld doe), dus alles werkt
// zonder script. Account verwijderen heeft een eigen scherm met de uitleg en bevestigen met wachtwoord of herstelcode.
//   account(h, d)     d = {naam, email, ranglijst_uit, profiel_publiek, sessies:[{id, apparaat, wanneer, hier}],
//                          lid:{tier, tot, herroepen}, fouten, gedaan, open}
//   verwijderen(h, d) · verwijderd(h, {datum}) · herroepen(h, d) · bevestigd(h, {weg})

const V = require('./v-toegang');
const { veld, melding, kader, formulier, hoofdknop, zonder, knopTekst, knoppen } = V;

const A = h => h.T.pagina('account');
const L = h => h.T.pagina('lidmaatschap');
const LIDNAAM = { vip: 'VIP', hr: 'High roller' };

// korte bevestiging na een gelukte actie (?gedaan=…)
const GEDAAN = {
  ww: h => A(h).mijn_account.toegang.blokken[2].tekst[3],
  sessie: () => 'Dat apparaat is uitgelogd.',
  anderen: () => 'Je bent op je andere apparaten uitgelogd.',
  voorkeur: () => 'Opgeslagen.',
  email: () => 'Je e-mailadres is bevestigd.'
};

function blok(h, id, kop, binnen) {
  return `<section class="deel" id="${id}" aria-labelledby="h-${id}"><h2 id="h-${id}">${h.esc(zonder(kop))}</h2>${binnen}</section>`;
}

function account(h, d) {
  const m = A(h).mijn_account;
  const f = d.fouten || {};
  const gedaan = GEDAAN[d.gedaan] ? melding(h, GEDAAN[d.gedaan](h), 'goed') : '';

  // ---- kop: ingelogd als, uitloggen
  const kop = m.blokken[0];
  const bovenaan = '<div class="account__wie">' +
    `<p>${h.html(kop.tekst, { naam: d.naam })}</p>` +
    formulier('/uitloggen', 'uitloggen', `<button class="knop knop--klein" type="submit">${h.esc(knopTekst(kop.knop))}</button>`) +
    '</div>';

  // ---- lidmaatschap
  const lb = m.lidmaatschap.blokken;
  // M5-07: opzeggen, doorgaan en herroepen. Klik 1 hier, klik 2 op een eigen scherm (routes/contact.js) met de einddatum
  // of het bedrag vooraf; daar staat na opzeggen ook Toch doorgaan. Met betalen uit (fase 0) staat er geen koopknop.
  let lid;
  const lk = knoppen(lb[1].knop);
  const lidGedaan = d.gedaan === 'lid-door' ? melding(h, 'Je lidmaatschap loopt weer door. Er verandert verder niets.', 'goed') : '';
  if (d.lid && d.lid.tier !== 'gratis' && LIDNAAM[d.lid.tier]) {
    lid = lidGedaan + `<p>${h.html(lb[2].tekst, { lidnaam: LIDNAAM[d.lid.tier], einddatum: d.lid.tot || '' })}</p>` +
      '<div class="knoppen-rij knoppen-rij--gelijk">' +
      `<a class="knop" href="/account/lidmaatschap/opzeggen">${h.esc(lk[0])}</a>` +
      (d.lid.herroepen ? `<a class="knop" href="/account/lidmaatschap/herroepen">${h.esc(lk[1])}</a>` : '') + '</div>';
  } else {
    lid = lidGedaan + `<p>${h.html(lb[0].tekst)}</p>` +
      (require('./v-betaald').betaalAan() ? '' : `<p class="deel__tekst">${h.esc('Lid worden kan nog niet. Zodra het kan, zie je het hier.')}</p>`) +
      `<p>${h.html(lb[0].links)}</p>`;
  }

  // ---- toegang: wachtwoord, herstelcode, e-mailadres
  const tb = m.toegang.blokken;
  const ww = tb[2], code = tb[3];
  const tk = knoppen(tb[0].knop[0]);
  const toegang =
    `<p>${d.email ? h.html(tb[0].tekst, { email: d.email }) : h.html(h.betalen ? tb[1].tekst : tb[1].uit)}</p>` +
    `<details class="uitklap"${d.open === 'ww' ? ' open' : ''}><summary class="uitklap__kop">${h.esc(tk[0])}</summary>` +
    formulier('/account#toegang', 'ww',
      '<input type="hidden" name="doe" value="ww">' +
      '<input type="text" name="naam" autocomplete="username" value="' + h.esc(d.naam) + '" hidden>' +
      veld(h, { id: 'a-huidig', naam: 'huidig', type: 'password', label: ww.tekst[0], auto: 'current-password', fout: f.huidig, extra: 'data-verberg="Verberg"' }) +
      veld(h, { id: 'a-nieuw', naam: 'nieuw', type: 'password', label: ww.tekst[1], auto: 'new-password', fout: f.nieuw, extra: 'maxlength="64" data-verberg="Verberg" data-teller' }) +
      `<label class="vinkje"><input type="checkbox" name="overal" value="1"> <span>${h.esc(ww.tekst[2])}</span></label>` +
      hoofdknop(h, knopTekst(ww.knop), ' data-bezig')) +
    '</details>' +
    `<details class="uitklap"${d.open === 'code' ? ' open' : ''}><summary class="uitklap__kop">${h.esc(tk[1])}</summary>` +
    formulier('/account#toegang', 'herstelcode',
      '<input type="hidden" name="doe" value="herstelcode">' +
      `<p class="deel__tekst">${h.html(code.tekst[0])}</p>` +
      veld(h, { id: 'a-codeww', naam: 'ww', type: 'password', label: code.tekst[1], auto: 'current-password', fout: f.codeww, extra: 'data-verberg="Verberg"' }) +
      `<button class="knop formulier__knop" type="submit" data-bezig>${h.esc(knopTekst(code.knop))}</button>`) +
    '</details>';

  // ---- waar je bent ingelogd
  const wb = tb[4];
  const wk = wb.knop.map(knopTekst);
  const apparaten = '<ul class="apparaten">' + (d.sessies || []).map(s =>
    '<li class="apparaat">' +
    `<div><p class="apparaat__naam">${h.esc(h.vul(wb.tekst[0], { apparaat: s.apparaat, wanneer: s.wanneer }))}</p>` +
    (s.hier ? `<p class="apparaat__hier">${h.esc(wb.tekst[1])}</p>` : '') + '</div>' +
    (s.hier ? '' : formulier('/account#apparaten', 'sessie',
      `<input type="hidden" name="doe" value="sessie"><input type="hidden" name="sessie" value="${h.esc(s.id)}">` +
      `<button class="knop knop--klein" type="submit" aria-label="${h.esc(wk[0])}: ${h.esc(s.apparaat)}">${h.esc(wk[0])}</button>`)) +
    '</li>').join('') + '</ul>' +
    ((d.sessies || []).length > 1 ? formulier('/account#apparaten', 'anderen',
      `<input type="hidden" name="doe" value="anderen"><button class="knop" type="submit">${h.esc(wk[1])}</button>`) : '');

  // ---- mijn gegevens
  const gb = m.mijn_gegevens.blokken[0];
  const gegevens = `<p class="deel__tekst">${h.html(gb.tekst[0])}</p>` +
    melding(h, f.gegevens) +
    `<p><a class="knop" href="/account/gegevens.json" download>${h.esc(knopTekst(gb.knop))}</a></p>` +
    formulier('/account#gegevens', 'voorkeur',
      '<input type="hidden" name="doe" value="voorkeur">' +
      `<label class="vinkje"><input type="checkbox" name="ranglijst_uit" value="1"${d.ranglijst_uit ? ' checked' : ''}> <span>${h.esc(gb.tekst[1])}</span></label>` +
      `<label class="vinkje"><input type="checkbox" name="profiel_publiek" value="1"${d.profiel_publiek ? ' checked' : ''}> <span>${h.esc(gb.tekst[2])}</span></label>` +
      '<button class="knop knop--klein" type="submit">Opslaan</button>');

  // ---- account verwijderen: naar een eigen scherm
  const vb = m.account_verwijderen.blokken[0];
  const weg = `<p class="deel__tekst">${h.html(vb.tekst[0], { verwijder_dagen: h.f.verwijder_dagen })}</p>` +
    `<p><a class="knop knop--gevaar" href="/account/verwijderen">${h.esc(knoppen(vb.knop)[0])}</a></p>`;

  const paneel = gedaan + bovenaan +
    blok(h, 'lidmaatschap', lb[0].kop, lid) +
    blok(h, 'toegang', tb[0].kop, toegang) +
    blok(h, 'apparaten', wb.kop, apparaten) +
    blok(h, 'gegevens', gb.kop, gegevens) +
    blok(h, 'verwijderen', 'Account verwijderen', weg);
  return {
    pad: '/account', titel: A(h).voor_zoekmachines.blokken[0].titel[3], beschrijving: 'Je lidmaatschap, je wachtwoord, je herstelcode en waar je bent ingelogd.',
    main: kader(h, { kop: kop.kop, paneel }).replace('class="toegang"', 'class="toegang toegang--account"')
  };
}

function verwijderen(h, d) {
  const b = A(h).mijn_account.account_verwijderen.blokken[0];
  const k = knoppen(b.knop);
  const f = d.fouten || {};
  const paneel = formulier('/account/verwijderen', 'verwijderen',
    `<p>${h.html(b.tekst[0], { verwijder_dagen: h.f.verwijder_dagen })}</p>` +
    `<p>${h.html(b.tekst[1])}</p>` +
    veld(h, { id: 'w-bevestig', naam: 'bevestig', type: 'password', label: b.tekst[2], auto: 'current-password', fout: f.bevestig, extra: 'data-verberg="Verberg"' }) +
    '<div class="knoppen-rij knoppen-rij--gelijk">' +
    `<button class="knop knop--gevaar" type="submit" name="doe" value="verwijderen" data-bezig>${h.esc(k[0])}</button>` +
    `<button class="knop" type="submit" name="doe" value="houden" formnovalidate>${h.esc(k[1])}</button>` +
    '</div>');
  return { pad: '/account/verwijderen', titel: 'Account verwijderen · Onderwereld', beschrijving: h.tekst(b.tekst[1]), main: kader(h, { kop: b.kop, paneel }) };
}

function verwijderd(h, d) {
  const t = A(h).mijn_account.account_verwijderen.blokken[1].tekst;
  const paneel = `<div class="code-kaart"><p>${h.html(t, { datum: d.datum })}</p><a class="knop formulier__knop" href="/">${h.esc('Naar de startpagina')}</a></div>`;
  return { pad: '/account', titel: 'Account dicht · Onderwereld', beschrijving: h.tekst(h.vul(t, { datum: d.datum })), main: kader(h, { kop: 'Je account is dicht', paneel }) };
}

function herroepen(h, d) {
  const b = L(h).herroepen.herroepen_zonder_in_te_loggen.blokken;
  let paneel, kop = b[0].kop;
  if (d.binnen) {
    kop = b[1].kop;
    paneel = `<div class="code-kaart"><p>${h.html(b[1].tekst)}</p><a class="knop formulier__knop" href="/">${h.esc('Naar de startpagina')}</a></div>`;
  } else {
    const f = d.fouten || {};
    const w = d.waarden || {};
    paneel = formulier('/herroepen', 'herroepen',
      melding(h, f.algemeen) +
      veld(h, { id: 'h-naam', naam: 'naam', label: b[0].tekst[1], auto: 'username', waarde: w.naam, fout: f.naam, extra: 'autocapitalize="none" spellcheck="false" maxlength="32"' }) +
      veld(h, { id: 'h-email', naam: 'email', type: 'email', label: b[0].tekst[2], auto: 'email', waarde: w.email, fout: f.email, extra: 'maxlength="254" spellcheck="false"' }) +
      veld(h, { id: 'h-bewijs', naam: 'bewijs', label: b[0].tekst[3], waarde: w.bewijs, fout: f.bewijs, extra: 'autocapitalize="characters" spellcheck="false" maxlength="20"' }) +
      hoofdknop(h, knopTekst(b[0].knop), ' data-bezig'));
  }
  return {
    pad: '/herroepen', titel: `${zonder(b[0].kop)} · Onderwereld`, beschrijving: h.tekst(b[0].tekst[0]),
    main: kader(h, { kop, intro: d.binnen ? [] : [h.html(b[0].tekst[0])], paneel })
  };
}

function bevestigd(h) {
  const t = A(h).nieuw_wachtwoord_via_de_link.blokken[2].tekst;
  return {
    pad: '/e-mail-bevestigen', titel: 'E-mailadres bevestigen · Onderwereld', beschrijving: 'Bevestig het e-mailadres van je account bij Onderwereld.',
    main: kader(h, { kop: 'E-mailadres bevestigen', paneel: melding(h, t.replace(/\s*\[.*$/, ''), 'let-op') + '<p><a class="knop" href="/account">Naar Mijn account</a></p>' })
  };
}

module.exports = { account, verwijderen, verwijderd, herroepen, bevestigd };
