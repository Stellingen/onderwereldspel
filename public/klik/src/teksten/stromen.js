/* teksten/stromen.js (M2-17, ontwerp 03 §4.5, 01 §14.3): de teksten van Geld › Alle geldstromen.
 *
 * Draait in Node (tekst-check, tests) en in de browser (OW.teksten.stromen).
 */
(function (wortel, maak) {
  'use strict';
  const t = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = t;
  else { wortel.OW = wortel.OW || {}; wortel.OW.teksten = wortel.OW.teksten || {}; wortel.OW.teksten.stromen = t; }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const meer = (n, een, veel) => (n === 1 ? een : veel);

  return {
    titel: 'Alle geldstromen',
    zin: 'Wat er vanzelf binnenkomt en wat er vanzelf afgaat, en wanneer.',
    terug: 'Bank',
    binnenPerDag: 'Komt binnen per dag',
    uitPerDag: 'Gaat eraf per dag',
    vermogen: 'Vermogen',
    netto: b => `Netto ${b} per dag`,
    laden: 'Je geldstromen worden geladen.',
    traag: 'Dit duurt langer dan normaal.',
    fout: 'Je geldstromen konden niet worden geladen.',
    opnieuw: 'Opnieuw proberen',

    filters: { alles: 'Alles', zaken: 'Zaken', panden: 'Panden', bank: 'Bank', witwas: 'Witwassen', lasten: 'Vaste lasten' },
    binnen: 'Komt binnen',
    uit: 'Gaat eraf',
    geenBinnen: 'Er komt nog niets vanzelf binnen',
    geenBinnenZin: 'Een zaak, een pand of geld op je spaarrekening levert elke dag iets op.',
    naarBezit: 'Naar Bezit',
    geenUit: 'Je hebt geen vaste lasten.',
    geenFilter: 'Hier staat nu niets.',

    // regels
    zaak: naam => naam,
    zaakBouwt: 'Wordt verbouwd',
    kasOphalen: 'Ophalen',
    pand: naam => naam,
    pandSub: perDag => `${perDag} huur per dag`,
    spaar: 'Rente op je spaarrekening',
    spaarSub: (saldo) => `Over het laagste saldo van vandaag, ${saldo}`,
    deposito: n => `Deposito van ${n} ${meer(n, 'dag', 'dagen')}`,
    depositoSub: (bedrag, rente) => `${bedrag} terug plus ${rente} rente`,
    witwas: route => `Witwassen via ${route}`,
    witwasSub: b => `${b} zwart wordt wit`,
    huur: naam => `Huur van ${naam}`,
    lasten: naam => `Lasten van ${naam}`,
    stalling: n => `Stalling van ${n} ${meer(n, 'auto', 'auto’s')}`,
    belasting: 'Vermogensbelasting',
    belastingSub: (verm, vrij) => `Over ${verm}, vrij tot ${vrij}`,
    lening: soort => (soort === 'woeker' ? 'Rente aan de woekeraar' : 'Rente op je lening'),
    leningSub: (open) => `Nog ${open} open, aflossen voor`,

    // wanneer
    over: 'over',
    om: k => `om ${k}`,
    elkeDag: k => `elke dag om ${k}`,
    loopt: 'loopt elke minuut op',
    nu: 'nu klaar',
    ongeveer: b => `ongeveer ${b}`,

    inKas: 'in de kas',
    perDagKort: 'per dag',
    eenmalig: 'eenmalig'
  };
});
