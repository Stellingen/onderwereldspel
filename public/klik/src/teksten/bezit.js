/* teksten/bezit.js (M2-16, ontwerp 03 §4.5, 01 §9.8 tot §9.10): de teksten van Geld › Bezit.
 *
 * Een functie geeft een zin met de getallen erin; bedragen komen als tekst binnen (OW.geld.tekst), tijden als afteller
 * (de pagina zet die achter de zin). Draait in Node (tekst-check, tests) en in de browser (OW.teksten.bezit).
 */
(function (wortel, maak) {
  'use strict';
  const t = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = t;
  else { wortel.OW = wortel.OW || {}; wortel.OW.teksten = wortel.OW.teksten || {}; wortel.OW.teksten.bezit = t; }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const meer = (n, een, veel) => (n === 1 ? een : veel);

  return {
    titel: 'Bezit',
    zin: 'Wat je bezit levert vanzelf geld op, ook als je niet speelt.',
    perDag: 'Levert per dag op',
    inKas: 'In de kas',
    kasKnop: b => `Kas ophalen: ${b}`,
    kasLeeg: 'De kas is leeg',
    kasLeegSub: 'Je zaken en panden vullen hem vanzelf weer.',
    kasNaarBank: 'Wat je ophaalt gaat wit naar je bank.',
    opgehaald: b => `${b} opgehaald. Het staat wit op je bank.`,
    nietsOpTeHalen: 'Er zit nog niets in de kas.',
    stromen: 'Alle geldstromen',
    laden: 'Je bezit wordt geladen.',
    traag: 'Dit duurt langer dan normaal.',
    fout: 'Je bezit kon niet worden geladen.',
    opnieuw: 'Opnieuw proberen',

    // zaken
    zaken: 'Zaken',
    zakenTeller: (n, max) => `${n} van ${max}`,
    zakenVol: max => `Je hebt ${max} zaken, het hoogste aantal. Verkoop er een als je een andere wilt.`,
    geenZaken: 'Nog geen zaak',
    geenZakenZin: (naam, prijs, dagen) => `De goedkoopste is de ${naam} voor ${prijs}. Die heb je in ${dagen} dagen terugverdiend.`,
    geenZakenSlot: (naam, rang) => `Je eerste zaak, de ${naam}, kun je kopen vanaf ${rang}.`,
    teKoop: 'Te koop',
    teKoopZaken: n => (n ? `Te koop: ${n} ${meer(n, 'zaak', 'zaken')} die je nu kunt kopen` : 'Te koop'),
    teKoopPanden: n => (n ? `Te koop: ${n} ${meer(n, 'pand', 'panden')}` : 'Te koop'),
    verhuizen: 'Verhuizen',
    niveau: n => `Niveau ${n}`,
    netto: b => `${b} per dag`,
    terug: d => `Terug in ${d} dagen`,
    kasZaak: 'In de kas',
    kasVol: 'Kas vol',
    kasVolZin: 'Haal hem op, dan gaat hij weer verder vol.',
    bouwt: n => `Wordt verbouwd naar niveau ${n}, klaar over`,
    verbouw: b => `Verbouwen: ${b}`,
    verbouwSub: (n, b) => `Naar niveau ${n}, daarna ${b} per dag.`,
    verbouwMax: 'Helemaal verbouwd',
    verkopen: 'Verkopen',
    koop: b => `Kopen: ${b}`,
    wasCap: b => `Wast tot ${b} per dag`,
    gekocht: naam => `De ${naam} is van jou.`,
    verbouwBegonnen: (naam, n) => `De ${naam} wordt verbouwd naar niveau ${n}.`,
    verkochtZaak: (naam, b) => `De ${naam} is verkocht. ${b} staat op je bank.`,
    vraagVerkoop: naam => `${naam} verkopen?`,
    vraagVerkoopZin: (terug, inleg) => `Je krijgt ${terug} terug van de ${inleg} die erin zit. De kas gaat eerst naar je bank.`,
    vraagKoop: naam => `${naam} kopen?`,
    vraagKoopZin: (prijs, bank) => `Dat is ${prijs} van de ${bank} op je bank.`,
    vanaf: rang => `Vanaf ${rang}`,
    slotRest: (n, rang) => `Daarna nog ${n} ${meer(n, 'zaak', 'zaken')} vanaf ${rang}.`,
    teWeinig: 'Te weinig op de bank',

    // panden
    panden: 'Panden',
    pandenZin: 'Een pand levert elke dag huur op en volgt de vastgoedprijs van zijn stadsdeel.',
    geenPanden: 'Nog geen pand',
    geenPandenZin: (naam, prijs) => `Het goedkoopste is de ${naam} voor ${prijs}.`,
    geenPandenSlot: (naam, rang) => `Panden kun je kopen vanaf ${rang}. Het eerste is de ${naam}.`,
    waarde: 'Waarde nu',
    gekochtVoor: b => `Gekocht voor ${b}`,
    huur: b => `${b} huur per dag`,
    verkopenOver: 'Verkopen kan over',
    verkoopPand: b => `Verkopen: ${b}`,
    overdracht: b => `plus ${b} overdrachtsbelasting`,
    pandKoopTitel: naam => `${naam} kopen`,
    pandKoopZin: 'Je betaalt van je bank. Een deel zwart onder de tafel kan ook: dan wast de notaris het mee, voor 12%.',
    koopsom: 'Koopsom',
    overdrachtLabel: 'Overdrachtsbelasting (4%)',
    zwartLabel: 'Zwart onder de tafel',
    zwartHulp: max => `Hooguit 30% van de koopsom: ${max}. Je hebt het contant nodig.`,
    zwartDekt: (zwart, dekt) => `${zwart} zwart dekt ${dekt} van de koopsom.`,
    vanBank: 'Van je bank',
    zwartRisico: 'Er is 5% kans dat de notaris door de mand valt. Dan is het zwarte deel weg en gaat de koop niet door.',
    pandKoopKnop: b => `Koop voor ${b}`,
    teWeinigBank: b => `Daarvoor moet er ${b} op je bank staan.`,
    pandGekocht: naam => `De ${naam} is van jou.`,
    pandMislukt: b => `De notaris viel door de mand. Je ${b} zwart is weg en de koop ging niet door.`,
    vraagPandVerkoop: naam => `${naam} verkopen?`,
    vraagPandVerkoopZin: (terug, waarde) => `De waarde is nu ${waarde}. Na 1% notaris krijg je ${terug} op je bank.`,
    pandVerkocht: (naam, b) => `De ${naam} is verkocht. ${b} staat op je bank.`,
    pandRest: (n, rang) => `Daarna nog ${n} ${meer(n, 'pand', 'panden')} vanaf ${rang}.`,
    pandenVol: max => `Je hebt ${max} panden, het hoogste aantal.`,
    stadsdelen: { maasoever: 'Maasoever', werfstad: 'Werfstad', grachtenring: 'Grachtenring' },

    // woning
    woning: 'Woning',
    woningZin: 'Waar je woont bepaalt hoe groot je tank is, hoe snel je opknapt en hoe groot je kluis mag worden.',
    hierWoon: 'Hier woon je',
    gratis: 'Gratis',
    gehuurd: b => `Gehuurd voor ${b} per dag`,
    gekochtWoning: 'Gekocht',
    achterstand: n => `Je loopt ${n} ${meer(n, 'dag', 'dagen')} achter met de huur. Na 3 dagen word je eruit gezet.`,
    tank: n => (n ? `+${n} tank` : 'Geen extra tank'),
    herstel: p => `${p} sneller opknappen`,
    kluis: n => `Kluis tot niveau ${n}`,
    huren: b => `Huren: ${b} per dag`,
    kopen: b => `Kopen: ${b}`,
    verhuisd: naam => `Je woont nu in: ${naam}.`,
    vraagVerhuis: naam => `Verhuizen naar ${naam}?`,
    vraagVerhuisHuur: (b, oud) => `De huur is ${b} per dag, elke ochtend om 05:00 van je bank.${oud ? ' ' + oud : ''}`,
    vraagVerhuisKoop: (b, oud) => `Je betaalt ${b} van je bank, daarna een klein bedrag aan lasten per dag.${oud ? ' ' + oud : ''}`,
    oudVerkocht: (naam, b) => `Je ${naam} wordt verkocht: ${b} terug op je bank.`,
    verhuisKnop: 'Verhuizen',
    alleenHr: 'High roller',
    woningRest: (n, rang) => `Daarna nog ${n} ${meer(n, 'woning', 'woningen')} vanaf ${rang}.`,
    terugNaarBrug: 'Terug onder de brug',

    // belasting en auto's
    belasting: 'Vermogensbelasting',
    belastingMorgen: b => `Morgen om 05:00 gaat er ${b} van je bank.`,
    belastingGeen: b => `Je vermogen blijft onder de vrijstelling van ${b}. Je betaalt niets.`,
    vermogen: 'Vermogen',
    vrijstelling: 'Vrij tot',
    autos: 'Auto’s',
    autosZin: n => (n ? `Je hebt ${n} ${meer(n, 'auto', 'auto’s')} in je garage.` : 'Je garage is nog leeg.'),
    naarAutos: 'Naar je garage',

    geenBedrag: 'Dat is geen bedrag. Typ bijvoorbeeld 25.000.',
    teVeelZwart: 'Zoveel zwart heb je niet bij je.',
    boven30: 'Hooguit 30% van de koopsom kan zwart.',
    niets: 'Niets',
    annuleren: 'Annuleren'
  };
});
