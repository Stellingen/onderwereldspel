/* teksten/stromen.js (M2-17, ontwerp 03 §4.5, 01 §14.3): de teksten van Geld › Bank › In en uit.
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
    binnenPerDag: 'Komt binnen per dag',
    uitPerDag: 'Gaat eraf per dag',
    laden: 'Je geldstromen worden geladen.',
    traag: 'Dit duurt langer dan normaal.',
    fout: 'Je geldstromen konden niet worden geladen.',
    opnieuw: 'Opnieuw proberen',

    binnen: 'Komt binnen',
    uit: 'Gaat eraf',
    geenBinnenZin: 'Een zaak, een pand of geld op je spaarrekening levert elke dag iets op.',
    naarBezit: 'Naar Bezit',
    geenUit: 'Je hebt geen vaste lasten.',

    // regels
    zaak: naam => naam,
    zaakBouwt: 'Wordt verbouwd',
    pand: naam => naam,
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
    leningSub: (open) => `Nog ${open} open, aflossen binnen`,

    // wanneer
    over: 'over',
    om: k => `om ${k}`,
    loopt: 'loopt elke minuut op',
    nu: 'nu klaar',
    ongeveer: b => `ongeveer ${b}`,

    // ---------------------------------------------------------------- wat er gebeurde (GET /api/grootboek)
    boekTitel: 'Wat er gebeurde',
    boekZin: 'Elke boeking op je rekeningen, de nieuwste bovenaan. Een nieuwe dag begint om 05:00.',
    boekPeriode: { vandaag: 'Vandaag', d7: '7 dagen', d30: '30 dagen', d90: '90 dagen' },
    boekPeriodeLabel: 'Periode',
    boekMunt: { bank: 'Wit', zwart: 'Contant', kluis: 'Kluis' },
    boekIn: 'Erbij',
    boekUit: 'Eraf',
    boekSaldo: b => `daarna ${b}`,
    boekLeeg: 'Nog geen boekingen. Alles wat je verdient en uitgeeft, staat hier.',
    boekMeer: 'Toon oudere boekingen',
    boekFout: 'De boekingen konden niet worden geladen.',
    boekSoort: {
      start: 'Startgeld', beheer: 'Van de beheerder', correctie: 'Correctie', terugdraai: 'Teruggedraaid',
      klus: 'Klus', klus_inleg: 'Inleg voor een klus', steekpenning: 'Steekpenning', boete: 'Boete', aangifte: 'Aangifte',
      beslag: 'Beslag', controle: 'Controle', fiod: 'Inval van de FIOD', borg: 'Borg', advocaat: 'Advocaat', omkoop: 'Omkoping',
      onderduiken: 'Onderduiken', ziekenhuis: 'Ziekenhuis', ontslag: 'Ontslag', kliniek: 'Kliniek', bajeswerk: 'Werk in je cel',
      opkikker: 'Opkikker', training: 'Training',
      stort: 'Naar je spaarrekening', haal: 'Van je spaarrekening', kluis_in: 'In je kluis', kluis_uit: 'Uit je kluis',
      kluis_koop: 'Kluis gekocht', deposito_in: 'Deposito geopend', deposito_uit: 'Deposito terug', rente: 'Rente', dividend: 'Dividend',
      lening_in: 'Lening van de bank', lening_aflos: 'Lening afgelost', woeker_in: 'Lening van Ome Sjors', woeker_aflos: 'Ome Sjors afbetaald',
      witwas_in: 'Witwassen gestart', witwas_uit: 'Witgewassen',
      winkel_koop: 'Gekocht in de winkel', winkel_verkoop: 'Verkocht aan de winkel', uiterlijk: 'Kapper of kliniek', achtergrond: 'Achtergrond',
      zaak_koop: 'Zaak gekocht', zaak_verkoop: 'Zaak verkocht', zaak_bouw: 'Verbouwing', zaak_kas: 'Kas opgehaald',
      pand_koop: 'Pand gekocht', pand_verkoop: 'Pand verkocht', huur: 'Huur', auto_koop: 'Auto gekocht', auto_verkoop: 'Auto verkocht',
      heler: 'Heler', woning_koop: 'Woning gekocht', woning_verkoop: 'Woning verkocht', reis: 'Reis',
      belasting: 'Belasting', belasting_vermogen: 'Vermogensbelasting', onderhoud: 'Onderhoud',
      markt_koop: 'Gekocht op de beurs', markt_verkoop: 'Verkocht op de beurs', deal_in: 'Deal', deal_uit: 'Deal', baantje: 'Baantje',
      huurmoord: 'Huurmoord', dagdoel: 'Dagdoel', contract: 'Contract', seizoen: 'Seizoen', rangbeloning: 'Beloning voor je rang',
      lidbeloning: 'Beloning voor leden', code: 'Code', missie: 'Missie', familie_in: 'Van je familie', familie_uit: 'Aan je familie'
    },
    boekOverig: 'Boeking',
    boekOverdracht: 'Overdrachtsbelasting',

    inKas: 'in de kas',
    perDagKort: 'per dag',
    eenmalig: 'eenmalig'
  };
});
