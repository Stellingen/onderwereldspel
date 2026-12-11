/* teksten/uiterlijk.js (M3-09, ontwerp 06 §5.4): kapper, kliniek en tatoeëerder op /game/jij/uiterlijk. De namen van de
 * keuzes komen uit OW.teksten.eersteDag.namen en OW.teksten.maker.namen. Draait in Node en in de browser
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
      kapper: { naam: 'Kapper', titel: 'Kapsalon De Schaar', zin: 'Knippen, verven, een fade of een baard in model. Je betaalt per bezoek.', bord: 'Kapsalon' },
      kliniek: { naam: 'Kliniek', titel: 'Kliniek Lindenstraat', zin: 'Een ander gezicht of een andere bouw. Littekens erbij of eraf, zonder vragen.', bord: 'Kliniek' },
      tatoeeerder: { naam: 'Tatoeëerder', titel: 'Tattooshop De Haak', zin: 'Inkt en piercings. Je betaalt per stuk, weghalen kost hetzelfde.', bord: 'Tattoo' }
    },
    prijsBezoek: bedrag => `${bedrag} per bezoek`,
    prijsStuk: bedrag => `${bedrag} per stuk`,
    gratis: tijd => `Tot ${tijd} is alles gratis.`,
    totaal: 'Te betalen',
    betalen: bedrag => `Betalen ${bedrag}`,
    gratisKnop: 'Zo wil ik het',
    niets: 'Kies wat je wilt veranderen',
    oud: 'Houd vast voor je oude look',
    terugOud: 'Terug naar hoe het was',
    munt: 'Betalen met',
    munten: { bank: 'Bank', zwart: 'Contant' },
    klaar: zaak => ({ kapper: 'Je haar zit weer goed', kliniek: 'Je bent behandeld', tatoeeerder: 'Klaar. Zit mooi.' }[zaak]),
    betaald: bedrag => `Betaald: ${bedrag}`,
    stukken: n => (n === 1 ? '1 stuk' : `${n} stukken`),
    geenPersoon: 'Kies eerst wie je bent.',
    nieuwe: 'Nieuwe tattoo',
    plek: 'Plek',
    motief: 'Motief',
    zetten: 'Zetten',
    weg: 'Weghalen',
    jouwInkt: 'Wat je al hebt',
    geenInkt: 'Je hebt nog geen tattoos of piercings.',
    vol: 'Je hebt al 6 kenmerken. Haal er eerst een weg.',
    gezicht: n => `Gezicht ${n}`,
    groepen: { lijf: 'Je lijf', gezicht: 'Je gezicht', huid: 'Huid en littekens', piercing: 'Piercings' }
  };
});
