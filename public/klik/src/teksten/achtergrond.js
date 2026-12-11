/* teksten/achtergrond.js (M3-08, ontwerp 06 §7, advies 06-karakter/09 §3.1 en §3.6): de pagina Achtergrond en Mo's opdracht.
 * De kaartteksten zelf staan bij de gegevens (gedeeld/data/achtergronden.js). Draait in Node en in de browser
 * (OW.teksten.achtergrond).
 */
(function (wortel, maak) {
  'use strict';
  const t = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = t;
  else { wortel.OW = wortel.OW || {}; wortel.OW.teksten = wortel.OW.teksten || {}; wortel.OW.teksten.achtergrond = t; }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  return {
    titel: 'Waar kom je vandaan?',
    terug: 'Jij',
    mo: 'Je eerste klus zit erop. Voor ik je meer geef: wat deed je hiervoor?',
    moNaam: 'Mo',
    twijfel: 'Weet je het nog niet? Student is overal een beetje goed in. Je kunt drie dagen gratis wisselen.',
    veilig: 'Veilige keuze',
    goed: 'Goed in',
    minder: 'Minder in',
    speel: 'Speel je zo',
    getallen: 'Precies',
    regel: 'Telt het hele spel mee, voor leden en gratis spelers precies hetzelfde.',
    vanaf: rang => `Deze speelstijl gaat open vanaf ${rang}`,
    kies: naam => `Kies ${naam}`,
    wissel: (naam, bedrag) => `Word ${naam} voor ${bedrag}`,
    wisselGratis: naam => `Word ${naam}`,
    jij: 'Dit ben jij',
    nogNiet: 'Doe eerst je eerste klus. Daarna vraagt Mo waar je vandaan komt.',
    naarKlus: 'Naar de klussen',
    gratisTot: tijd => `Gratis wisselen tot ${tijd}`,
    prijs: bedrag => `Wisselen kost nu ${bedrag}`,
    wachtTot: tijd => `Wisselen kan weer vanaf ${tijd}`,
    werktVanaf: tijd => `Je nieuwe achtergrond werkt vanaf ${tijd}`,
    werktNa: 'Na een betaalde wissel werkt je nieuwe achtergrond pas na 24 uur. De oude stopt meteen.',
    gekozen: naam => `Je bent nu ${naam}`,
    gekozenZin: 'Dat telt vanaf nu mee bij je klussen.',
    laden: 'Even kijken wat je hebt gedaan.',
    opdracht: 'Kies je achtergrond',
    opdrachtSub: 'Opdracht van Mo'
  };
});
