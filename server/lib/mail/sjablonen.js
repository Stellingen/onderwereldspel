'use strict';
// Mailsjablonen (M5-05, ontwerp 08 §8 en §9, 08-teksten/16-mails.md).
//
// De teksten staan één keer, in gedeeld/site/teksten/16-mails.js. Dit bestand maakt er per mail drie delen van:
// onderwerp, platte tekst en eenvoudige HTML (geen plaatjes, geen klik- of opentracking, geen externe stijl).
// De eerste regel van elke mail is "Onderwerp: …"; een regel die alleen {link} is, wordt in de HTML een link.
// {zin_verlengen} en {zin_terugbetaling} zijn hele zinnen uit hetzelfde tekstbestand; zonder waarde valt de regel weg.
// Onderaan staat de regel met de bedrijfsgegevens. Zolang die een open punt van de eigenaar is, laat dit bestand hem
// buiten productie weg; in productie geeft het dan een fout (de server mailt niet met een gat in de tekst).
//
//   maak(soort, waarden, {site, productie}) → {onderwerp, tekst, html}
//   SOORTEN: de namen die andere pakketten gebruiken (bevestigen, herstel, naam, ww_veranderd, bewijs, aankondiging,
//            jaar_af, mislukt, opzegging, herroeping, andere_prijs, verwijderd, opnieuw)

const T = require('../../../gedeeld/site/teksten');
const F = require('../../../gedeeld/site/feiten');

const M = () => T.pagina('mails');
const blok = (sectie, i = 0) => {
  const s = M()[sectie];
  if (!s || !s.blokken || !s.blokken[i]) throw new Error(`mail: tekst ${sectie} ontbreekt`);
  return s.blokken[i];
};
const regels = b => [].concat(b.tekst || []);

// soort → sectie in 16-mails.js
const SOORTEN = {
  bevestigen: 'e_mailadres_bevestigen',
  herstel: 'wachtwoord_herstellen',
  naam: 'je_gebruikersnaam',
  ww_veranderd: 'je_wachtwoord_is_veranderd',
  bewijs: 'je_bent_lid',
  aankondiging: 'aankondiging_van_een_afschrijving',
  jaar_af: 'je_jaar_loopt_af',
  mislukt: 'betaling_mislukt',
  opzegging: 'opzegging_bevestigd',
  herroeping: 'herroeping_ontvangen',
  andere_prijs: 'andere_prijs',
  verwijderd: 'account_wordt_verwijderd',
  opnieuw: 'het_spel_begint_opnieuw'
};

// {zin_verlengen}: waarden.verlengen = 'maand' (loopt door) | 'los' (één maand) | 'jaar'
const VERLENGEN = { maand: 0, los: 1, jaar: 2 };

const escH = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function maak(soort, waarden, opt) {
  opt = opt || {};
  const sectie = SOORTEN[soort];
  if (!sectie) throw new Error(`mail: onbekende soort ${soort}`);
  const vrij = Object.assign({}, waarden || {});
  if (opt.site && !vrij.site) vrij.site = opt.site;
  const alle = Object.assign(F.feiten(), vrij);
  const vul = s => F.vul(s, alle, { open: opt.productie ? 'fout' : 'weglaten' });

  // samengestelde zinnen
  if (soort === 'bewijs') {
    const i = VERLENGEN[vrij.verlengen];
    if (i === undefined) throw new Error('mail bewijs: verlengen moet maand, los of jaar zijn');
    alle.zin_verlengen = vul(regels(blok(sectie, 1))[i]);
  }
  if (soort === 'opzegging') alle.zin_terugbetaling = vrij.terugbetaling ? vul(regels(blok(sectie, 1))[0]) : '';

  const lijst = regels(blok(sectie, 0));
  const eerste = lijst[0];
  if (!/^Onderwerp: /.test(eerste)) throw new Error(`mail ${soort}: eerste regel is geen onderwerp`);
  const onderwerp = vul(eerste.replace(/^Onderwerp: /, ''));
  const delen = [];
  for (const r of lijst.slice(1)) {
    if (r === '{zin_terugbetaling}' && !alle.zin_terugbetaling) continue;
    const s = r === '{zin_terugbetaling}' ? alle.zin_terugbetaling : r === '{zin_verlengen}' ? alle.zin_verlengen : vul(r);
    if (s === null) throw new Error(`mail ${soort}: open punt in de tekst`);
    delen.push({ tekst: s, link: r.trim() === '{link}' });
  }
  const voet = vul(regels(blok('kop'))[0]);       // null buiten productie zolang de bedrijfsgegevens open zijn

  const tekst = delen.map(d => d.tekst).concat(voet ? ['--', voet] : []).join('\n\n') + '\n';
  const p = d => (d.link
    ? `<p><a href="${escH(d.tekst)}">${escH(d.tekst)}</a></p>`
    : `<p>${escH(d.tekst)}</p>`);
  const html = '<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
    `<title>${escH(onderwerp)}</title></head><body>` +
    '<div style="max-width:560px;margin:0 auto;padding:24px 16px;font:16px/1.5 system-ui,sans-serif;color:#1b1b1b">' +
    delen.map(p).join('') +
    (voet ? `<hr style="border:0;border-top:1px solid #ccc;margin:24px 0"><p style="font-size:13px;color:#555">${escH(voet)}</p>` : '') +
    '</div></body></html>';
  return { onderwerp, tekst, html };
}

module.exports = { maak, SOORTEN, VERLENGEN };
