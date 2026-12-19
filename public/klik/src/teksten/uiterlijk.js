/* teksten/uiterlijk.js (M3-09, ontwerp 06 §5.4): kapper, kliniek en tatoeëerder op /game/jij/uiterlijk. De namen van de
 * keuzes komen uit OW.teksten.eersteDag.namen (één model, besluit eigenaar 18 december). Draait in Node en in de browser
 * (OW.teksten.uiterlijk).
 */
(function (wortel, maak) {
  'use strict';
  const t = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = t;
  else { wortel.OW = wortel.OW || {}; wortel.OW.teksten = wortel.OW.teksten || {}; wortel.OW.teksten.uiterlijk = t; }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  return {
    terug: 'Jij',
    zaken: {
      kapper: { naam: 'Kapper', titel: 'Kapsalon De Schaar', zin: 'Knippen, verven of je baard in model. Je betaalt per bezoek.', bord: 'Kapsalon' },
      kliniek: { naam: 'Kliniek', titel: 'Kliniek Lindenstraat', zin: 'Een litteken erbij of eraf. Zonder vragen.', bord: 'Kliniek' },
      tatoeeerder: { naam: 'Tatoeëerder', titel: 'Tattooshop De Haak', zin: 'Een tattoo zetten of weghalen. Je betaalt per stuk.', bord: 'Tattoo' }
    },
    prijsBezoek: bedrag => `${bedrag} per bezoek`,
    prijsStuk: bedrag => `${bedrag} per stuk`,
    gratis: (tijd, morgen) => `Tot ${morgen ? 'morgen ' : ''}${tijd} is alles gratis.`,
    totaal: 'Te betalen',
    betalen: bedrag => `Betalen ${bedrag}`,
    gratisKnop: 'Zo wil ik het',
    niets: 'Kies wat je wilt veranderen',
    oud: 'Houd vast voor je oude look',
    terugOud: 'Terug naar hoe het was',
    munt: 'Betalen met',
    munten: { bank: 'Bank', zwart: 'Contant' },
    klaar: zaak => ({ kapper: 'Nieuwe look', kliniek: 'Je bent behandeld', tatoeeerder: 'Klaar. Zit mooi.' }[zaak]),
    betaald: bedrag => `Betaald: ${bedrag}`,
    stukken: n => (n === 1 ? '1 stuk' : `${n} stukken`),
    geenPersoon: 'Kies eerst wie je bent.'
  };
});
