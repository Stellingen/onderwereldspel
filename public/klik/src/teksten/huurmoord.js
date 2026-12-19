/* teksten/huurmoord.js (M2-19, ontwerp 03 §4.3, 01 §11): de teksten van Straat › Huurmoord.
 * Alleen computerdoelwitten uit de lijst van de server (server/routes/huurmoord.js). De toon is die van een bordspel:
 * een doelwit gaat "van het bord", nooit een beschrijving van geweld.
 *
 * In de browser: OW.teksten.huurmoord. In Node: require. Alles gaat door scripts/tekst-check.js.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.teksten = wortel.OW.teksten || {};
    wortel.OW.teksten.huurmoord = mod;
    if (wortel.OW.gestart && wortel.OW.na) wortel.OW.na(false);
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  return Object.freeze({
    titel: 'Huurmoord',
    zin: 'Contracten van het Schaduwcontract. Je bereidt je voor, je slaat toe en je zorgt dat niemand je terugziet.',
    beeldChip: Object.freeze({
      geen: 'Geen lopend contract',
      voorbereiding: 'Voorbereiding nog',
      klaar: 'Je kunt toeslaan',
      nieuw: 'Nieuw contract over'
    }),
    slot: function (rang, xp) { return 'Contracten gaan open bij ' + rang + '. Je hebt nog ' + xp + ' XP nodig.'; },
    slotZin: 'Tot die tijd: klussen, werk en training maken je klaar.',
    naarKlussen: 'Naar de klussen',

    doelwitten: Object.freeze({
      c01: Object.freeze({ naam: 'De Kassier', zin: 'Telt elke nacht het geld van een gokhal in de Tunnelbuurt en praat te veel.' }),
      c02: Object.freeze({ naam: 'Neef Ronnie', zin: 'Verkoopt jouw buurt aan de hoogste bieder.' }),
      c03: Object.freeze({ naam: 'De Notaris', zin: 'Zet zijn stempel onder alles, ook onder papieren die jou de das omdoen.' }),
      c04: Object.freeze({ naam: 'Mevrouw Lambrecht', zin: 'Beheert de sleutels van drie loodsen aan de Wielhaven.' }),
      c05: Object.freeze({ naam: 'De Tolk', zin: 'Vertaalt voor wie het best betaalt en vergeet nooit iets.' }),
      c06: Object.freeze({ naam: 'Bram de Bouwer', zin: 'Wint elke aanbesteding in Rijnstad, en niet omdat hij zo goedkoop is.' }),
      c07: Object.freeze({ naam: 'De Fotograaf', zin: 'Heeft foto’s van de verkeerde mensen op de verkeerde plek.' }),
      c08: Object.freeze({ naam: 'Kapitein Vos', zin: 'Bepaalt welk schip er voorgaat in de haven, en vraagt daar veel voor.' }),
      c09: Object.freeze({ naam: 'De Makelaar', zin: 'Koopt half De Gordel op met geld van anderen.' }),
      c10: Object.freeze({ naam: 'Madame Zilver', zin: 'Runt de mooiste salon van De Zuidkant en kent ieders geheim.' }),
      c11: Object.freeze({ naam: 'De Bankier', zin: 'Verplaatst geld sneller dan de FIOD kan kijken.' }),
      c12: Object.freeze({ naam: 'De Oude Baas', zin: 'Zat ooit op de stoel waar jij naartoe werkt, en wil hem terug.' })
    }),
    spellen: Object.freeze({ opdracht: 'Opdracht', sneak: 'Sluipen', follow: 'Volgen', peek: 'Meekijken', route: 'Route' }),

    lijst: Object.freeze({
      kop: 'Contracten',
      sub: 'Kies een doelwit. Na het aannemen begint de voorbereiding. Daarna sla je toe met een spel.',
      energie: function (n) { return n + ' energie'; },
      spel: function (naam) { return 'spel: ' + naam; },
      geenSpel: 'spel volgt',
      rang: function (naam) { return 'vanaf ' + naam; },
      rest: function (n) { return 'Daarna nog ' + n + (n === 1 ? ' contract' : ' contracten') + ' bij hogere rangen.'; }
    }),

    blad: Object.freeze({
      opdracht: function (naam) { return 'Haal ' + naam + ' van het bord.'; },
      kost: 'Kost',
      kostTekst: function (n) { return n + ' energie'; },
      kostUitleg: 'bij het toeslaan',
      voorbereiding: 'Voorbereiding',
      voorbereidingUitleg: 'loopt door als je weg bent',
      spel: 'Spel',
      spelUitleg: 'beter spelen, meer kans',
      spelKans: function (pct) { return 'basiskans ' + pct + ', beter spelen geeft meer'; },
      geenSpel: 'Voor dit contract is het spel er nog niet. Kies een contract met een spel.',
      gevolg: 'Gelukt: zwart geld en veel XP. Mislukt: gewond en soms de cel. Altijd veel hitte. Soms komen de mensen van je doelwit daarna verhaal halen.',
      buit: 'Beloning',
      buitUitleg: 'zwart, als het lukt',
      beslag: function (nu, max) { return 'Word je gepakt, dan neemt de politie 5% van je contant, hooguit ' + max + '. Nu zou dat ' + nu + ' zijn.'; },
      aannemen: 'Contract aannemen',
      ander: 'Je hebt al een contract lopen. Rond dat eerst af.',
      nieuwOver: 'Een nieuw contract kan over',
      rang: function (naam, xp) { return 'Gaat open bij ' + naam + '. Je hebt nog ' + xp + ' XP nodig.'; }
    }),

    lopend: Object.freeze({
      kop: 'Je contract',
      geenKop: 'Geen contract',
      geenZin: 'Kies een doelwit uit de lijst. Je ziet eerst wat het kost, hoe lang de voorbereiding duurt en welk spel je speelt.',
      voorbereiding: 'Voorbereiding',
      voorbereidingZin: 'Je volgt het doelwit, leert de route en zoekt het goede moment.',
      klaarOver: 'klaar over',
      klaar: 'Alles staat klaar',
      klaarZin: 'Het goede moment is nu. Speel het spel om toe te slaan.',
      bezig: 'Je bent bezig',
      bezigZin: 'Rond het spel af. Sluit je het tabblad, dan telt het na 15 minuten als slordig gespeeld.',
      toeslaan: 'Toeslaan',
      afzeggen: 'Afzeggen',
      vraag: 'Contract afzeggen?',
      vraagZin: function (tijd) { return 'Je voorbereiding is dan weg en een nieuw contract kan pas over ' + tijd + '.'; },
      vraagKnop: 'Afzeggen',
      houden: 'Contract houden',
      geenSpel: 'Het spel voor dit contract is er nog niet. Zeg het af en kies er een met een spel.',
      laden: 'Het spel wordt geladen',
      afronden: 'Uitslag ophalen',
      afrondenZin: 'Je spel werd onderbroken. Haal de uitslag op: het telt als slordig gespeeld.',
      meldAangenomen: function (naam) { return 'Contract aangenomen: ' + naam; },
      meldAfgezegd: 'Contract afgezegd'
    }),

    uitslag: Object.freeze({
      kop: 'Nasleep',
      gelukt: 'Van het bord',
      mislukt: 'Doelwit ontsnapt',
      gepakt: 'Gepakt!',
      geluktZin: function (naam) { return naam + ' speelt niet meer mee. Je bent weg voor iemand iets doorheeft.'; },
      misluktZin: function (naam) { return naam + ' glipte weg en jij liep een flinke klap op.'; },
      gepaktZin: function (min) { return 'De politie stond al klaar. ' + min + ' minuten cel.'; },
      kans: function (pct) { return 'Je kans was ' + pct + '.'; },
      xp: function (n) { return '+' + n + ' XP'; },
      hitte: function (n) { return '+' + n + ' hitte'; },
      gezondheid: function (n) { return '−' + Math.abs(n) + ' gezondheid'; },
      ziekenhuis: 'Je ligt in het ziekenhuis.',
      beslag: function (bedrag) { return 'In beslag genomen: ' + bedrag + '.'; },
      wraak: 'Pas op: de mensen van je doelwit komen verhaal halen.',
      teSnel: 'Dit ging sneller dan kan. Het telt als slordig gespeeld.',
      overgeslagen: 'Overgeslagen: het telt als slordig gespeeld.',
      gestopt: 'Gestopt: het telt als slordig gespeeld.',
      sluiten: 'Sluiten',
      naarBajes: 'Naar de bajes',
      meldGelukt: function (bedrag) { return 'Contract gelukt: ' + bedrag; },
      meldMislukt: 'Contract mislukt',
      meldGepakt: 'Opgepakt na een contract'
    }),

    wraak: Object.freeze({
      kop: 'Ze komen verhaal halen',
      zin: 'De mensen van je laatste doelwit staan voor de deur. Ga je erop af, of laat je het lopen?',
      tijd: 'nog',
      tijdUitleg: 'Deze tijd loopt alleen terwijl je speelt.',
      reageren: function (n) { return 'Erop af voor ' + n + ' energie'; },
      weigeren: 'Laat maar lopen',
      weigerenZin: 'Laten lopen kost geen geld, maar je familie vindt het niets.',
      gelukt: function (xp) { return 'Je stuurde ze met lege handen terug. +' + xp + ' XP.'; },
      mislukt: function (n) { return 'Ze waren met te veel. −' + Math.abs(n) + ' gezondheid.'; },
      geweigerd: 'Je liet het lopen.'
    }),

    lid: 'Wachttijden per lidmaatschap',
    lidVoorbereiding: 'Voorbereiding',
    lidNieuw: 'Nieuw contract',
    bereik: function (a, b) { return a + ' tot ' + b; },
    bereikMin: function (a, b) { return a + ' tot ' + b + ' min'; },
    lidNamen: Object.freeze({ gratis: 'Gratis', vip: 'VIP', hr: 'High roller' }),
    jij: 'jij',
    wat: 'Wat',
    cel: 'Je zit in de cel. Dat kan weer over',
    ziekenhuis: 'Je ligt in het ziekenhuis. Dat kan weer over',
    energie: function (heb, kost) { return 'Je hebt ' + heb + ' energie en dit kost ' + kost + '.'; },
    laden: 'Contracten laden',
    traag: 'Dit duurt langer dan normaal.',
    fout: 'Contracten konden niet laden.',
    opnieuw: 'Opnieuw proberen',
    foutAlgemeen: 'Er ging iets mis. Probeer het nog eens.',
    offline: 'Geen verbinding. Probeer het zo nog eens.'
  });
});
