'use strict';
// Toegang (M5-03, ontwerp 08 §8, 08-teksten/15-account.md): registreren, herstelcode, te jong, inloggen, wachtwoord
// vergeten (herstelcode en mail), nieuw wachtwoord via de link en gebruikersnaam vergeten.
//
// Draait op de server. Elke functie krijgt h (de hulpjes van server/routes/site.js) en de gegevens van het verzoek, en geeft
// {pad, titel, beschrijving, main}. routes/auth.js zet dat in het site-sjabloon (ctx.site.losPagina).
// De formulieren posten als gewoon formulier naar hun eigen adres en werken zonder script. site.js (blok M5-03) voegt
// daarbovenop toe: Toon en Verberg, de teller bij het wachtwoord, Caps Lock, de naamcontrole, Verzin er een, Kopieer en
// Download. Fouten staan bij het veld, met een verborgen "Fout:" ervoor voor schermlezers, en het veld krijgt aria-invalid.

const A = h => h.T.pagina('account');
const zonder = s => String(s).replace(/\*\*/g, '');
const knopTekst = s => String(s).replace(/^\[|\]$/g, '');
const knoppen = s => [...String(s).matchAll(/\[([^\]]+)\]/g)].map(m => m[1]);
const MAANDEN = h => A(h).registreren.het_formulier.blokken[1].tekst[8].split(' · ');

// ---------------------------------------------------------------- bouwstenen (ook gebruikt door v-account.js)

// één veld met label, hulptekst en foutmelding; o.fout is de tekst van de server
function veld(h, o) {
  const id = o.id;
  const beschreven = [o.hulp ? `${id}-hulp` : '', o.fout ? `${id}-fout` : '', o.extraBeschreven || ''].filter(Boolean).join(' ');
  const attr = [
    `id="${id}"`, `name="${o.naam}"`, `type="${o.type || 'text'}"`,
    o.auto ? `autocomplete="${o.auto}"` : '',
    o.waarde !== undefined && o.waarde !== '' && o.type !== 'password' ? `value="${h.esc(o.waarde)}"` : '',
    beschreven ? `aria-describedby="${beschreven}"` : '',
    o.fout ? 'aria-invalid="true"' : '',
    o.extra || ''
  ].filter(Boolean).join(' ');
  const invoer = o.type === 'password'
    ? `<div class="invoer-ww"><input class="invoer" ${attr}><button class="knop knop--klein invoer-ww__toon" type="button" data-toon="${id}" hidden>${h.esc(o.toon || 'Toon')}</button></div>`
    : `<input class="invoer" ${attr}>`;
  return `<div class="veld${o.fout ? ' veld--fout' : ''}" data-veld="${o.naam}">` +
    `<label class="veld__label" for="${id}">${h.esc(o.label)}</label>` +
    (o.hulp ? `<p class="veld__hulp" id="${id}-hulp">${o.hulp}</p>` : '') +
    invoer +
    `<p class="veld__fout" id="${id}-fout" data-fout-voor="${id}"${o.fout ? '' : ' hidden'}><span class="vh">Fout: </span><span data-fout-tekst>${o.fout ? h.html(o.fout) : ''}</span></p>` +
    (o.na || '') + '</div>';
}

// melding boven een formulier (algemene fout of een uitkomst)
const melding = (h, tekst, soort = 'fout') => (tekst
  ? `<div class="melding melding--${soort}" role="${soort === 'fout' ? 'alert' : 'status'}">${soort === 'fout' ? '<span class="vh">Fout: </span>' : ''}<p>${h.html(tekst)}</p></div>`
  : '');

// het kader van elke toegangspagina: links de kop en een korte uitleg, rechts (of eronder) het paneel
function kader(h, { kop, label, intro = [], lijst = [], paneel, onder = '' }) {
  return '<section class="toegang" aria-labelledby="h1"><div class="muur toegang__muur">' +
    '<div class="toegang__kop">' +
    (label ? `<p class="toegang__label">${h.html(label)}</p>` : '') +
    `<h1 id="h1">${h.esc(zonder(kop))}</h1>` +
    intro.filter(Boolean).map(t => `<p class="toegang__intro">${t}</p>`).join('') +
    (lijst.length ? `<ul class="toegang__lijst">${lijst.map(t => `<li>${t}</li>`).join('')}</ul>` : '') +
    '</div>' +
    `<div class="toegang__paneel">${paneel}</div>` +
    (onder ? `<div class="toegang__onder">${onder}</div>` : '') +
    '</div></section>';
}

const formulier = (actie, naam, binnen, extra = '') =>
  `<form class="formulier" method="post" action="${actie}" novalidate data-formulier="${naam}"${extra}>${binnen}</form>`;
const hoofdknop = (h, tekst, extra = '') => `<button class="knop knop--messing formulier__knop" type="submit"${extra}>${h.esc(tekst)}</button>`;

// ---------------------------------------------------------------- registreren

function registreren(h, d) {
  const a = A(h).registreren.het_formulier.blokken;
  const [kop0, regels, onder, naamCheck, teller, caps] = a;
  const t = regels.tekst;
  const k = regels.knop;
  const f = d.fouten || {};
  const w = d.waarden || {};
  const toonKnoppen = knoppen(k[1]);

  const voorstel = (d.voorstel || []).length
    ? `<ul class="voorstel" aria-label="Voorstellen">${d.voorstel.map(v => `<li><button class="knop knop--klein" type="button" data-voorstel="${h.esc(v)}">${h.esc(v)}</button></li>`).join('')}</ul>`
    : '';
  const naamVeld = veld(h, {
    id: 'r-naam', naam: 'naam', label: t[0], hulp: h.html(t[1]), auto: 'username', waarde: w.naam, fout: f.naam,
    extra: 'autocapitalize="none" spellcheck="false" maxlength="20" data-naamcheck',
    na: `<p class="veld__status" id="r-naam-status" aria-live="polite" data-naam-status data-vrij="${h.esc(naamCheck.tekst[0])}" data-bezet="${h.esc(naamCheck.tekst[1])}" data-stuk="${h.esc(naamCheck.tekst[2])}"></p>` +
      voorstel +
      `<button class="knop knop--klein veld__verzin" type="button" data-verzin hidden>${h.esc(knopTekst(k[0]))}</button>`,
    extraBeschreven: 'r-naam-status'
  });
  const wwVeld = veld(h, {
    id: 'r-ww', naam: 'ww', type: 'password', label: t[2], hulp: h.html(t[3]), auto: 'new-password', fout: f.ww,
    toon: toonKnoppen[0], extra: `maxlength="64" data-teller data-verberg="${h.esc(toonKnoppen[1])}" data-zichtbaar="${h.esc(a[6].tekst[0])}" data-verborgen="${h.esc(a[6].tekst[1])}"`,
    na: `<p class="veld__teller" id="r-ww-teller" aria-live="polite" data-teller-tekst data-nog="${h.esc(h.vul(teller.tekst[0], { n: '#' }))}" data-genoeg="${h.esc(teller.tekst[1])}"></p>` +
      `<p class="veld__let-op" data-caps hidden>${h.esc(caps.tekst)}</p>`,
    extraBeschreven: 'r-ww-teller'
  });
  const maanden = MAANDEN(h).map((m, i) => `<option value="${i + 1}"${String(w.maand) === String(i + 1) ? ' selected' : ''}>${h.esc(m)}</option>`).join('');
  const gebFout = f.maand || f.jaar;
  const geboren = `<fieldset class="veld veld--groep${gebFout ? ' veld--fout' : ''}" data-veld="geboren" aria-describedby="r-geb-hulp${gebFout ? ' r-geb-fout' : ''}">` +
    `<legend class="veld__label">${h.esc(t[4])}</legend><p class="veld__hulp" id="r-geb-hulp">${h.html(t[5])}</p>` +
    '<div class="veld__rij">' +
    `<div class="veld__deel"><label class="veld__label veld__label--klein" for="r-maand">${h.esc(t[6])}</label>` +
    `<select class="invoer" id="r-maand" name="maand" autocomplete="bday-month"${f.maand ? ' aria-invalid="true"' : ''}><option value="">${h.esc(t[7])}</option>${maanden}</select></div>` +
    `<div class="veld__deel veld__deel--jaar"><label class="veld__label veld__label--klein" for="r-jaar">${h.esc(t[9])}</label>` +
    `<input class="invoer" id="r-jaar" name="jaar" type="text" inputmode="numeric" maxlength="4" autocomplete="bday-year"${w.jaar ? ` value="${h.esc(w.jaar)}"` : ''}${f.jaar ? ' aria-invalid="true"' : ''}></div>` +
    '</div>' +
    `<p class="veld__fout" id="r-geb-fout"${gebFout ? '' : ' hidden'}><span class="vh">Fout: </span><span data-fout-tekst>${gebFout ? h.esc(gebFout) : ''}</span></p>` +
    '</fieldset>';
  // honingpot: onzichtbaar voor mensen, niet in de tabvolgorde
  const pot = '<div class="pot" aria-hidden="true"><label for="r-url">Website</label><input id="r-url" name="url" type="text" tabindex="-1" autocomplete="off"></div>';

  const paneel = formulier('/registreren', 'registreren',
    melding(h, f.algemeen) +
    `<input type="hidden" name="kaart" value="${h.esc(d.kaart || '')}">` +
    naamVeld + wwVeld + geboren + pot +
    hoofdknop(h, knopTekst(k[2]), ' data-bezig') +
    `<p class="formulier__klein">${h.html(onder.tekst[0])}</p>`,
    ' name="regForm" id="regForm"') +
    `<p class="toegang__wissel">${h.html(onder.tekst[1])}</p>`;

  return {
    pad: '/registreren', titel: A(h).voor_zoekmachines.blokken[0].titel[0],
    beschrijving: h.tekst(kop0.tekst) + '. ' + h.tekst(kop0.lijst[0]) + '.',
    main: kader(h, {
      label: kop0.tekst, kop: kop0.kop,
      lijst: kop0.lijst.map(x => h.html(x)), paneel
    })
  };
}

// ---------------------------------------------------------------- herstelcode (na registreren, na herstellen, nieuw gemaakt)

function herstelBestand(h, { naam, code, datum, site }) {
  const r = A(h).registreren.gelukt_je_herstelcode.blokken[2].tekst;
  return r.map(x => h.vul(x, { naam, herstelcode: code, datum, site })).join('\n') + '\n';
}

function herstelcode(h, d) {
  const b = A(h).registreren.gelukt_je_herstelcode.blokken;
  const g = A(h).wachtwoord_vergeten.met_je_herstelcode.blokken[1];
  const [kopjes, tekst] = d.soort === 'hersteld'
    ? [[g.kop], [g.tekst[0]]]
    : [b[0].kop, [b[0].tekst[0]]];
  const onderTekst = d.soort === 'hersteld' ? '' : `<p class="formulier__klein">${h.html(b[0].tekst[2])}</p>`;
  const kk = knoppen(b[0].knop[0]);
  const verder = d.soort === 'hersteld' ? knopTekst(g.knop[1]) : d.soort === 'opnieuw' ? 'Terug' : knopTekst(b[0].knop[1]);
  const titel = zonder(kopjes[kopjes.length - 1]);
  const paneel = '<div class="code-kaart">' +
    (kopjes.length > 1 ? `<h2 class="code-kaart__kop">${h.esc(zonder(kopjes[1]))}</h2>` : '') +
    tekst.map(x => `<p>${h.html(x)}</p>`).join('') +
    `<p class="code" data-code aria-label="Herstelcode ${h.esc(d.code.split('').join(' '))}">${h.esc(d.code)}</p>` +
    '<div class="code-kaart__knoppen">' +
    `<button class="knop" type="button" data-kopieer="${h.esc(d.code)}" data-gekopieerd="${h.esc(b[1].tekst)}" hidden>${h.esc(kk[0])}</button>` +
    formulier('/herstelcode.txt', 'bestand',
      `<input type="hidden" name="naam" value="${h.esc(d.naam)}"><input type="hidden" name="code" value="${h.esc(d.code)}">` +
      `<button class="knop" type="submit" data-download>${h.esc(kk[1])}</button>`) +
    '</div>' +
    '<p class="vh" role="status" data-kopieer-status></p>' +
    onderTekst +
    `<a class="knop knop--messing formulier__knop" href="${h.esc(d.naar)}" data-bewaard>${h.esc(verder)}</a>` +
    '</div>';
  return {
    pad: '/registreren', titel: `${titel} · Onderwereld`, beschrijving: h.tekst(tekst[0]).slice(0, 160),
    main: kader(h, { kop: zonder(kopjes[0]), paneel })
  };
}

// ---------------------------------------------------------------- te jong

function teJong(h) {
  const b = A(h).registreren.te_jong.blokken[0];
  const paneel = `<div class="code-kaart"><p>${h.html(b.tekst[0])}</p><p>${h.html(b.tekst[1])}</p>` +
    `<a class="knop formulier__knop" href="/">${h.esc(knopTekst(b.knop))}</a></div>`;
  return { pad: '/registreren', titel: `${zonder(b.kop)} · Onderwereld`, beschrijving: h.tekst(b.tekst[0]), main: kader(h, { kop: b.kop, paneel }) };
}

// ---------------------------------------------------------------- inloggen

function inloggen(h, d) {
  const a = A(h).inloggen;
  const b = a.blokken[0];
  const m = a.meldingen_bij_inloggen.blokken;
  const f = d.fouten || {};
  const w = d.waarden || {};
  let binnen;
  if (d.verwijderd) {
    // "Je account wordt op {datum} verwijderd. Wil je het toch houden? [Account houden]"
    const zin = h.vul(m[0].tekst[6], { datum: d.verwijderd.datum });
    binnen = formulier('/inloggen', 'houden',
      `<div class="melding melding--let-op" role="alert"><p>${h.esc(h.tekst(zin).replace(/\s*Account houden$/, ''))}</p></div>` +
      `<input type="hidden" name="naam" value="${h.esc(w.naam || '')}"><input type="hidden" name="houden" value="${h.esc(d.verwijderd.houden)}">` +
      `<input type="hidden" name="terug" value="${h.esc(d.terug || '/game')}">` +
      hoofdknop(h, knoppen(m[0].tekst[6])[0]));
  } else {
    const hulpNa = (d.pogingen || 0) >= 3 ? `<p class="veld__hulp veld__hulp--na">${h.html(m[1].tekst)}</p>` : '';
    binnen = formulier('/inloggen', 'inloggen',
      melding(h, d.verlopen && !f.algemeen ? a.meldingen_in_het_spel_over_je_sessie.blokken[0].tekst[0] : null, 'let-op') +
      melding(h, f.algemeen) +
      `<input type="hidden" name="terug" value="${h.esc(d.terug || '/game')}">` +
      `<input type="hidden" name="pogingen" value="${d.pogingen || 0}">` +
      veld(h, { id: 'l-naam', naam: 'naam', label: b.tekst[0], auto: 'username', waarde: w.naam, fout: f.naam, extra: 'autocapitalize="none" spellcheck="false" maxlength="32"' }) +
      veld(h, { id: 'l-ww', naam: 'ww', type: 'password', label: b.tekst[1], auto: 'current-password', fout: f.ww, toon: knopTekst(b.knop[0]),
        extra: 'data-verberg="Verberg"', na: `<p class="veld__let-op" data-caps hidden>${h.esc(A(h).registreren.het_formulier.blokken[5].tekst)}</p>` + hulpNa }) +
      hoofdknop(h, knopTekst(b.knop[1]), ' data-bezig') +
      `<p class="formulier__links">${b.links.split(' · ').map(l => h.html(l)).join('')}</p>`,
      ' name="logForm" id="logForm"');
  }
  const paneel = binnen + `<p class="toegang__wissel">${h.html(b.tekst[2])}</p>`;
  return {
    pad: '/inloggen', titel: A(h).voor_zoekmachines.blokken[0].titel[1], beschrijving: 'Log in op Onderwereld en speel verder waar je gebleven was.',
    main: kader(h, { kop: b.kop, paneel })
  };
}

// ---------------------------------------------------------------- wachtwoord vergeten

function vergeten(h, d) {
  const a = A(h).wachtwoord_vergeten;
  const c = a.met_je_herstelcode.blokken[0];
  const m = a.met_je_e_mailadres.blokken;
  const g = a.geen_van_beide.blokken[0];
  const fc = d.code.fouten || {}, wc = d.code.waarden || {};
  const fm = d.mail.fouten || {};
  const metCode = '<section class="deel" aria-labelledby="h-code">' +
    `<h2 id="h-code">${h.esc(zonder(c.kop))}</h2>` +
    formulier('/wachtwoord-vergeten#h-code', 'herstel',
      '<input type="hidden" name="soort" value="code">' +
      melding(h, fc.algemeen) +
      veld(h, { id: 'v-naam', naam: 'naam', label: c.tekst[0], auto: 'username', waarde: wc.naam, fout: fc.naam, extra: 'autocapitalize="none" spellcheck="false" maxlength="32"' }) +
      veld(h, { id: 'v-code', naam: 'code', label: c.tekst[1], hulp: h.html(c.tekst[2]), auto: 'one-time-code', waarde: wc.code, fout: fc.code,
        extra: 'autocapitalize="characters" spellcheck="false" maxlength="40"' }) +
      veld(h, { id: 'v-ww', naam: 'ww', type: 'password', label: c.tekst[3], auto: 'new-password', fout: fc.ww, toon: knopTekst(c.knop[0]), extra: 'maxlength="64" data-verberg="Verberg"' }) +
      hoofdknop(h, knopTekst(c.knop[1]), ' data-bezig')) +
    '</section>';
  const metMail = '<section class="deel" aria-labelledby="h-mail">' +
    `<h2 id="h-mail">${h.esc(zonder(m[0].kop))}</h2>` +
    (d.mail.verstuurd
      ? melding(h, m[1].tekst, 'goed')
      : `<p class="deel__tekst">${h.html(m[0].tekst[0])}</p>` +
        formulier('/wachtwoord-vergeten#h-mail', 'herstel-mail',
          '<input type="hidden" name="soort" value="mail">' +
          veld(h, { id: 'v-wie', naam: 'wie', label: m[0].tekst[1], auto: 'username', fout: fm.wie, extra: 'autocapitalize="none" spellcheck="false" maxlength="254"' }) +
          `<button class="knop formulier__knop" type="submit" data-bezig>${h.esc(knopTekst(m[0].knop))}</button>`)) +
    '</section>';
  const geen = `<section class="deel deel--stil" aria-labelledby="h-geen"><h2 id="h-geen">${h.esc(zonder(g.kop))}</h2><p class="deel__tekst">${h.html(g.tekst)}</p></section>`;
  return {
    pad: '/wachtwoord-vergeten', titel: A(h).voor_zoekmachines.blokken[0].titel[2],
    beschrijving: 'Kies een nieuw wachtwoord met je herstelcode, of vraag als lid een link aan per mail.',
    main: kader(h, { kop: a.blokken[0].kop, paneel: metCode + metMail + geen })
  };
}

// ---------------------------------------------------------------- nieuw wachtwoord via de link

function herstellen(h, d) {
  const b = A(h).nieuw_wachtwoord_via_de_link.blokken;
  let paneel, kop = b[0].kop;
  if (d.weg) {
    paneel = melding(h, b[2].tekst, 'let-op');
  } else if (d.gelukt) {
    kop = b[1].kop;
    paneel = `<div class="code-kaart"><p>${h.html(b[1].tekst)}</p><a class="knop knop--messing formulier__knop" href="/inloggen">${h.esc(knopTekst(b[1].knop))}</a></div>`;
  } else {
    const f = d.fouten || {};
    paneel = formulier('/wachtwoord-herstellen', 'herstel-link',
      `<input type="hidden" name="t" value="${h.esc(d.t)}">` +
      veld(h, { id: 'n-naam', naam: 'naam', label: b[0].tekst[0], auto: 'username', waarde: d.naam, extra: 'readonly' }) +
      veld(h, { id: 'n-ww', naam: 'ww', type: 'password', label: b[0].tekst[1], auto: 'new-password', fout: f.ww, toon: knopTekst(b[0].knop[0]), extra: 'maxlength="64" data-verberg="Verberg" data-teller' }) +
      hoofdknop(h, knopTekst(b[0].knop[1]), ' data-bezig'));
  }
  return {
    pad: '/wachtwoord-herstellen', titel: `${zonder(kop)} · Onderwereld`, beschrijving: 'Kies een nieuw wachtwoord voor je account bij Onderwereld.',
    main: kader(h, { kop, paneel })
  };
}

// ---------------------------------------------------------------- gebruikersnaam vergeten

function naamVergeten(h, d) {
  const b = A(h).gebruikersnaam_vergeten.blokken;
  const f = d.fouten || {};
  const paneel = (d.verstuurd
    ? melding(h, b[1].tekst, 'goed')
    : formulier('/gebruikersnaam-vergeten', 'naam-vergeten',
      veld(h, { id: 'g-email', naam: 'email', type: 'email', label: b[0].tekst[1], auto: 'email', waarde: (d.waarden || {}).email, fout: f.email, extra: 'maxlength="254" spellcheck="false"' }) +
      hoofdknop(h, knopTekst(b[0].knop), ' data-bezig'))) +
    `<p class="toegang__wissel">${h.html(b[2].tekst)}</p>`;
  return {
    pad: '/gebruikersnaam-vergeten', titel: `${zonder(b[0].kop)} · Onderwereld`, beschrijving: h.tekst(b[0].tekst[0]),
    main: kader(h, { kop: b[0].kop, intro: [h.html(b[0].tekst[0])], paneel })
  };
}

module.exports = { registreren, herstelcode, herstelBestand, teJong, inloggen, vergeten, herstellen, naamVergeten, veld, melding, kader, formulier, hoofdknop, zonder, knopTekst, knoppen };
