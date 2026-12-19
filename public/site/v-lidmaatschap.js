'use strict';
// Tab Lidmaatschap `/lidmaatschap`: de menukaart (BOUWPLAN M5-T, ontwerp 08 §3 en §9, 08-teksten/08-lidmaatschap.md,
// advies 08-website/07 §4 en §5, besluit D56 in bespreking/09-dwars).
//
// Kop · menustrook (telefoon) · maand of jaar · drie kaarten · regel met getallen · drie geruststellingen · proefweek ·
// alles naast elkaar (anker #tabel) · gelijk voor iedereen · vijf blokken · zes vragen.
//
// - Kaarten: op de telefoon van groot naar klein (High roller, VIP, Gratis), op de computer S, M, L naast elkaar met de
//   knoppen op één lijn. High roller heeft het kader in --hr en het label "Alles erin". Niets voorgeselecteerd, geen
//   aftelklok. Maand of jaar is een schakelaar zonder script (twee keuzerondjes, css :has); standaard per maand.
// - Tabel: vier kolommen die op 390 px passen (wat 136 px, de maten elk 74 px), de kolom High roller getint, vet waar High
//   roller meer heeft dan VIP, "ja" als vinkje met aria-label. De koprij plakt bij scrollen.
//   D56: de tabel volgt LID (gedeeld/regels/lid.js). Elke rij van LID.rijen staat erin (data-lid op de <tr>): de rijen uit
//   08-teksten met hun eigen tekst, en de rijen die 08-teksten mist met een korte naam hieronder (AANVULLING; voor M5-01 om
//   in 08-lidmaatschap.js over te nemen). De getallen komen uit gedeeld/site/feiten.js, en voor de aanvulling uit LID zelf.

const V = require('./v-tab');
const LID = require('../../gedeeld/regels/lid');

const TIERS = ['gratis', 'vip', 'hr'];
const KAART_ID = { gratis: 'gratis', vip: 'vip', hr: 'high-roller' };

// rij in 08-teksten → rijen van LID die hij laat zien
const LID_VAN = {
  'Tempo': ['lijn'], 'Energie per uur': ['energie'], 'Wachttijden': ['wacht'], 'Geld per klus en loon per uur': ['loon'],
  'Trainingen tegelijk': ['training'], 'Trainingen in de wachtrij': ['training'], 'Baantjes tegelijk': ['baantjes'],
  'Kas van je zaken vol na': ['kasVol'], 'Zwart geld vanzelf in je kluis': ['zwartNaarKluis'], 'Outfits bewaren': ['outfits'],
  'Geldstromen terugkijken': ['geldstromen'], 'Koersen terugkijken': ['koersen'], 'Dagdoelen ruilen per dag': ['dagdoelenRuilen'],
  'Hoogste inzet in het casino': ['casinoLimiet'], 'Label bij je naam': ['label']
  // De Pixelstad is dicht (besluit eigenaar 12 dec): zijn rijen in LID staan niet in de tabel; onder de tabel staat alleen
  // wanneer hij opent (08-lidmaatschap.js, pixelstad).
};

// D56: rijen van LID die 08-teksten niet heeft. [groep in de tabel, na de rij, id in LID, naam, cel per maat]
const jn = sleutel => t => (LID[sleutel][t] ? 'ja' : 'nee');
const getal = sleutel => t => String(LID[sleutel][t]);
const maal = sleutel => t => '×' + String(LID[sleutel][t]).replace('.', ',');
const AANVULLING = [
  ['Klikspel', 'Zwart geld vanzelf in je kluis', 'meldingen', 'Meldingen bij volle kas en koersen', jn('meldingenGeld')],
  ['Klikspel', 'Dagdoelen ruilen per dag', 'depositoPlekken', 'Deposito’s tegelijk', getal('depositoPlekken')],
  ['Klikspel', 'Deposito’s tegelijk', 'garage', 'Plekken in je garage', getal('garage')],
  ['Klikspel', 'Plekken in je garage', 'witwasPlafond', 'Witwassen per dag', maal('witwasPlafond')],
  ['Klikspel', 'Hoogste inzet in het casino', 'uiterlijk', 'Eigen fiches in het casino', t => (t === 'gratis' ? 'nee' : 'ja')]
];

// Twee standen (A2-8, besluit eigenaar 12 dec). Betalen aan (h.betalen): de volledige tekst. Betalen uit (OW_BETAAL=uit, de
// standaard): prijzen, voordelen en de proefweek (die vraagt geen betaling), één zin dat lid worden binnenkort kan, en niets
// over afrekenen, opzeggen, herroepen of overstappen (geen koopknop, geen blokken daarover, geen vragen daarover).
const UIT = p => p.betalen_uit.blokken;   // 0 zoekmachines, 1 kop, 2 zin binnenkort, 3 geruststelling, 4 proefweek

module.exports = function lidmaatschap(h) {
  const p = h.T.pagina('lidmaatschap');
  const delen = [V.symbolen(['i-vink', 'i-slot', 'i-munt', 'i-kans', 'i-pijl-r'])];

  const k = h.betalen ? V.blokVan(p, 'kop') : UIT(p)[1];
  delen.push(V.bannerTab(h, { kop: V.zonderSterren(k.kop), tekst: k.tekst, icoon: V.tabIcoon('lidmaatschap') }));

  // menustrook (telefoon): drie vakjes naast elkaar, tikken springt naar de kaart
  const strook = V.blokVan(p, 'menustrook').tekst.map((t, i) => {
    const [maat, naam, prijs] = t.split(' · ');
    const tier = TIERS[i];
    return `<li><a class="strook__vak strook__vak--${tier}" href="#${KAART_ID[tier]}"><span class="strook__maat">${h.esc(maat)}</span> ` +
      `<span class="strook__naam">${h.esc(naam)}</span> <span class="strook__prijs">${h.esc(h.tekst(prijs))}</span></a></li>`;
  }).reverse().join('');

  // schakelaar per maand of per jaar
  const [perMaand, perJaar] = V.blokVan(p, 'schakelaar').tekst.split(' · ').map(t => h.esc(h.tekst(t)));
  const schakelaar = `<fieldset class="schakelaar"><legend class="vh">${perMaand}, ${perJaar}</legend>` +
    `<input type="radio" name="periode" id="per-maand" value="maand" checked><label for="per-maand">${perMaand}</label>` +
    `<input type="radio" name="periode" id="per-jaar" value="jaar"><label for="per-jaar">${perJaar}</label></fieldset>`;

  delen.push(`<div class="muur lid"><ul class="strook" aria-label="${h.esc(h.tabNaam('lidmaatschap'))}">${strook}</ul>${schakelaar}` +
    `<ul class="kaarten kaarten--lid">${kaarten(h, p)}</ul>${V.alineas(h, onderDeKaarten(h, p), 'lid__regel')}</div>`);

  // drie geruststellingen
  const rustTekst = V.blokVan(p, 'drie_geruststellingen').tekst.slice();
  if (!h.betalen) rustTekst[0] = UIT(p)[3].tekst;          // opzeggen kan pas als je lid kunt worden
  const rust = rustTekst.map((t, i) =>
    `<li>${V.ico(['i-slot', 'i-kans', 'i-munt'][i], 'rust__ico')}<p>${h.html(t)}</p></li>`).join('');
  delen.push(h.blok('zeker', `<ul class="rust">${rust}</ul>`));

  // proefweek: zonder script en zonder account de versie "vanaf rang …"
  const proef = p.proefweek.blokken;
  const proefTekst = h.betalen ? proef[0].tekst : UIT(p)[4].tekst;
  delen.push(h.blok('proefweek', `<div class="proef"><h2>${V.kop(h, proef[0].kop)}</h2>${V.alineas(h, [proefTekst, proef[1].tekst], 'blok__tekst')}` +
    `<div class="proef__knop">${V.speel(h, V.knoppen(proef[1].knop)[0].label, '/lidmaatschap')}</div></div>`));

  delen.push(tabel(h, p));

  const gelijk = V.blokVan(p, 'gelijk_voor_iedereen');
  delen.push(V.uitleg(h, { id: 'gelijk', icoon: 'i-kans', kop: gelijk.kop, tekst: gelijk.tekst }));

  // vijf blokken; "na een jaar" hoort onder Betalen
  const vijf = p.vijf_blokken.blokken;
  const naJaar = vijf.find(x => !x.kop);
  const blokken = vijf.filter(x => x.kop && (h.betalen || x.kop === '**Als je lidmaatschap afloopt**')).map(x => {
    const tekst = V.lijst(x.tekst).concat(x.kop === '**Betalen**' ? [naJaar.tekst] : []);
    const al = V.alineas(h, tekst);
    return al ? `<section class="vijf__blok" id="${x.kop === '**Bedenktijd en herroepen**' ? 'herroepen' : x.kop === '**Opzeggen**' ? 'opzeggen' : ''}"><h2>${V.kop(h, x.kop)}</h2>${al}</section>` : '';
  }).join('').replace(/ id=""/g, '');
  delen.push(h.blok('regels', `<div class="vijf">${blokken}</div>`));

  // zes vragen uit hulp-data.js, met dezelfde tekst als op /hulp
  const ids = ['winnen-betalen', 'casino-meer-terug', 'opzeggen-spullen', 'herroepen', 'cadeau', 'opnieuw-beginnen']
    .filter(id => h.betalen || !['opzeggen-spullen', 'herroepen', 'cadeau'].includes(id));
  const vragen = ids.map(id => h.hulp.vraag(id)).map(v => {
    const a = h.html(v.antwoord.replace(/\]\(#/g, '](/hulp#'));
    return a ? `<details class="vraag"><summary>${h.html(v.vraag)}</summary><p class="vraag__antwoord">${a}</p></details>` : '';
  }).join('');
  delen.push(h.blok('vragen', `<h2>${h.esc(h.tabNaam('hulp'))}</h2><div class="vragen">${vragen}</div>` +
    (h.betalen ? `<p class="blok__link">${h.html(V.blokVan(p, 'vragen').links)}</p>` : '')));
  return delen.join('\n');
};

// titel, beschrijving en alt: zonder betalen niets over betalen, opzeggen of herroepen
module.exports.meta = function (h) {
  return h.betalen ? null : UIT(h.T.pagina('lidmaatschap'))[0];
};

// de regels onder de kaarten: met betalen ook "Liever geen abonnement?", zonder betalen "Lid worden kan binnenkort."
function onderDeKaarten(h, p) {
  const t = V.lijst(V.blokVan(p, 'regel_onder_de_kaarten').tekst);
  return h.betalen ? t : [t[0], UIT(p)[2].tekst];
}

// De drie kaarten, van groot naar klein in de html (telefoon); de computer zet ze als S, M, L (site.css).
function kaarten(h, p) {
  const b = p.drie_kaarten.blokken;
  const def = {
    gratis: { blok: b[0], jaar: null, knop: V.speel(h, V.knoppen(b[0].knop)[0].label, '/lidmaatschap') },
    vip: { blok: b[2], jaar: b[4], knop: h.betalen ? lidKnop(h, b[2].knop, 'vip') : '' },
    hr: { blok: b[3], jaar: b[5], knop: h.betalen ? lidKnop(h, b[3].knop, 'hr') : '' }
  };
  return ['hr', 'vip', 'gratis'].map(t => {
    const { blok, jaar, knop } = def[t];
    const koppen = V.lijst(blok.kop);
    const [naam, maat, label] = koppen[0].split(' · ');
    const tekst = V.lijst(blok.tekst);
    let prijs, zinnen;
    if (t === 'gratis') { prijs = `<p class="kaart__prijs">${h.html(koppen[1])}</p>`; zinnen = tekst; } else {
      const jt = V.lijst(jaar.tekst);
      prijs = `<p class="kaart__prijs kaart__prijs--maand">${h.html(tekst[0])}</p><p class="kaart__prijs kaart__prijs--jaar">${h.html(jt[0])}</p>`;
      zinnen = [tekst[1]];
    }
    // onder de prijs: per maand de regel "Voor € 2 per maand meer", per jaar "Dat is … per maand."
    const onder = t === 'gratis' ? '' : (t === 'hr' ? `<p class="kaart__klein kaart__prijs--maand">${h.html(tekst[2])}</p>` : '') +
      `<p class="kaart__klein kaart__prijs--jaar">${h.html(V.lijst(jaar.tekst)[1])}</p>`;
    const voordelen = V.lijst(blok.lijst).map(x => h.html(x)).filter(Boolean).map(x => `<li>${V.ico('i-vink', 'kaart__vink')}<span>${x}</span></li>`).join('');
    return `<li class="kaart kaart--${t}" id="${KAART_ID[t]}"><div class="kaart__boven">${beker(t)}` +
      `<p class="kaart__kop"><span>${h.html(V.zonderSterren(naam))}</span> <span class="kaart__maat">${h.esc(maat.trim())}</span>` +
      `${label ? ` <span class="kaart__label">${h.esc(label.trim())}</span>` : ''}</p></div>` +
      `<div class="kaart__geld">${prijs}${onder}</div><div class="kaart__zin">${V.alineas(h, zinnen, 'kaart__tekst')}</div>` +
      `<div class="kaart__knop">${knop}</div><ul class="kaart__lijst">${voordelen}</ul></li>`;
  }).join('');
}

// "Word VIP" en "Word High roller": uitgelogd via registreren, ingelogd naar het lidmaatschap onder Mijn account (M5-03)
function lidKnop(h, regel, tier) {
  const label = h.esc(V.knoppen(regel)[0].label);
  const soort = tier === 'hr' ? 'knop knop--messing' : 'knop';
  return `<a class="${soort}" href="/registreren?verder=${encodeURIComponent('/account#lidmaatschap')}" data-uit>${label}</a>` +
    `<a class="${soort}" href="/account#lidmaatschap" data-in hidden>${label}</a>`;
}

// beker S, M, L: dezelfde tekening in drie maten, in de lijnstijl van iconen.svg
function beker(t) {
  const maat = { gratis: 28, vip: 36, hr: 46 }[t];
  return `<svg class="beker beker--${t}" width="${maat}" height="${maat}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">` +
    '<path class="ic-d" d="M5 4h14l-1.6 15.2a2 2 0 0 1-2 1.8H8.6a2 2 0 0 1-2-1.8z"/>' +
    '<path class="ic-l" d="M5 4h14l-1.6 15.2a2 2 0 0 1-2 1.8H8.6a2 2 0 0 1-2-1.8zM5.6 9h12.8M12 2v4"/></svg>';
}

// De vergelijkingstabel. Elke <tr> met een rij van LID heeft data-lid (een of meer ids).
function tabel(h, p) {
  const [kopBlok, tabelBlok] = p.alles_naast_elkaar.blokken;
  const rijen = tabelBlok.tabel.slice();
  const kop = rijen.shift();
  const onderschrift = h.tekst(String(kopBlok.tekst).replace(/^Onderschrift:\s*/, ''));
  // aanvulling invoegen na de rij die erboven hoort
  const alle = rijen.map(r => ({ label: r[0], cellen: r.slice(1), lid: LID_VAN[r[0]] || [] }));
  for (const [, na, id, label, cel] of AANVULLING) {
    const i = alle.findIndex(r => r.label === na);
    if (i < 0) throw new Error(`site: lidmaatschap, rij "${na}" niet gevonden voor de aanvulling ${id}`);
    alle.splice(i + 1, 0, { label, cellen: TIERS.map(cel), lid: [id], eigen: true });
  }
  const namen = kop.slice(1);
  const prijzen = rijen[0].slice(1).map(c => h.tekst(c));
  const th = namen.map((n, i) => `<th scope="col" class="tk tk--${TIERS[i]}"><span class="tk__naam">${h.esc(n)}</span>` +
    `<span class="tk__prijs">${h.esc(prijzen[i])}</span></th>`).join('');
  const cel = (c, i, vet) => {
    if (c === 'ja') return `<td class="c--${TIERS[i]}">${V.ico('i-vink', 'vink')}<span class="vh">ja</span></td>`;
    return `<td class="c--${TIERS[i]}">${vet ? `<strong>${h.esc(c)}</strong>` : h.esc(c)}</td>`;
  };
  const tr = alle.slice(1).map(r => {
    if (r.cellen.every(c => c === '')) return `<tr class="groep"><th scope="colgroup" colspan="4">${h.html(V.zonderSterren(r.label))}</th></tr>`;
    const label = h.html(r.label);
    const cellen = r.cellen.map(c => (r.eigen ? c : h.tekst(c)));
    if (!label || cellen.some(c => c === null)) return '';
    // vet waar High roller meer heeft dan VIP (nooit andersom: zie de test)
    const vet = cellen[2] !== cellen[1];
    return `<tr${r.lid.length ? ` data-lid="${r.lid.join(' ')}"` : ''}><th scope="row">${label}</th>${cellen.map((c, i) => cel(c, i, i === 2 && vet)).join('')}</tr>`;
  }).join('');
  return h.blok('tabel', `<h2>${V.kop(h, kopBlok.kop)}</h2><div class="tabel-kader tabel-kader--lid"><table class="tabel tabel--lid">` +
    `<caption>${h.esc(onderschrift)}</caption><thead><tr><td class="tk tk--leeg"></td>${th}</tr></thead><tbody>${tr}</tbody></table></div>` +
    V.alineas(h, V.blokVan(p, 'pixelstad').tekst, 'blok__tekst lid__stad'));
}

module.exports.AANVULLING = AANVULLING;
module.exports.LID_VAN = LID_VAN;
