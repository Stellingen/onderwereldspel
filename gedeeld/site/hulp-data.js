'use strict';
// De veelgestelde vragen: één bron voor site en spel (ontwerp 08 §10, 08-teksten/09-hulp.md versie 2, BOUWPLAN M5-01).
// Per vraag {id, groep, vraag, antwoord, ook, top}. De tekst staat letterlijk zoals in 09-hulp.md, met twee verschillen:
// de twee puntkomma’s zijn gewone zinnen geworden, en leeftijden zijn plaatshouders uit gedeeld/site/feiten.js.
// Opmaak in een antwoord: [tekst](/pad) en {plaatshouder}. `ook` zijn woorden die spelers zelf typen; ze staan alleen
// in de data, nooit in beeld. 09-hulp.md geeft er geen per vraag, dus de lijsten zijn leeg tot de eigenaar ze aanvult.
// `top` = de zes van “Meest gevraagd”. VOORPAGINA = de vier vragen op de startpagina (01-start.md blok 8).
// Betalen (A2-8, besluit eigenaar 12 dec): `betalen: true` = alleen te zien als afrekenen aan staat; `uit` = het antwoord
// zolang betalen uit staat (zonder belofte over lid worden, opzeggen of herroepen). stand(betalen) geeft dezelfde vorm
// ({GROEPEN, VRAGEN, VOORPAGINA, vraag, inGroep, zoek}) voor die stand; de export zelf is alles, zoals in de bron.
//
// Draait in Node en in de browser (OW.site.hulp). Geen DOM.
(function (wortel, maak) {
  const mod = maak();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else { wortel.OW = wortel.OW || {}; wortel.OW.site = wortel.OW.site || {}; wortel.OW.site.hulp = mod; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const GROEPEN = [
    { id: 'beginnen', naam: 'Beginnen' },
    { id: 'spelen', naam: 'Spelen' },
    { id: 'casino', naam: 'Casino en spelgeld' },
    { id: 'account', naam: 'Account en inloggen' },
    { id: 'lidmaatschap', naam: 'Lidmaatschap en betalen' },
    { id: 'problemen', naam: 'Problemen oplossen' },
    { id: 'regels', naam: 'Regels, melden en bans' },
    { id: 'privacy', naam: 'Privacy en je gegevens' },
  ];

  const VRAGEN = [
    // Beginnen
    {
      id: 'wat-is-onderwereld', groep: 'beginnen', top: false, ook: [],
      vraag: 'Wat is Onderwereld?',
      antwoord: 'Een Nederlands misdaadspel dat je in je browser speelt. Je begint als {rang_eerste} met {startgeld} spelgeld en werkt je met klussen op tot {rang_laatste}. Er is ook een los verhaal: De Bezorger. Later komt de Pixelstad erbij voor leden. De stad, de personen en de families zijn verzonnen.',
    },
    {
      id: 'kost-het-iets', groep: 'beginnen', top: false, ook: [],
      vraag: 'Kost het iets?',
      antwoord: 'Nee. Het klikspel is gratis, en seizoen 1 van het verhaal ook. Wil je kortere wachttijden en meer energie, dan word je VIP voor {prijs_vip} of High roller voor {prijs_hr} per maand. Opzeggen kan altijd.',
      uit: 'Nee. Het klikspel is gratis, en seizoen 1 van het verhaal ook. Met VIP voor {prijs_vip} of High roller voor {prijs_hr} per maand ga je sneller. Lid worden kan binnenkort.',
    },
    {
      id: 'leeftijd', groep: 'beginnen', top: false, ook: [],
      vraag: 'Vanaf welke leeftijd mag ik spelen?',
      antwoord: 'Vanaf {leeftijd_min} jaar, want het spel gaat over misdaad. Voor het casino en om te betalen moet je {leeftijd_casino} zijn. Daarom vragen we bij het registreren je geboortemaand en geboortejaar. Ben je jonger dan {leeftijd_min}, dan kun je geen account maken.',
      uit: 'Vanaf {leeftijd_min} jaar, want het spel gaat over misdaad. Voor het casino moet je {leeftijd_casino} zijn. Daarom vragen we bij het registreren je geboortemaand en geboortejaar. Ben je jonger dan {leeftijd_min}, dan kun je geen account maken.',
    },
    {
      id: 'downloaden', groep: 'beginnen', top: false, ook: [],
      vraag: 'Moet ik iets downloaden?',
      antwoord: 'Nee. Je speelt in de browser op je computer of je telefoon. Op je telefoon kun je het spel op je beginscherm zetten. Het opent dan zonder adresbalk, net als een app.',
    },
    {
      id: 'apparaten', groep: 'beginnen', top: false, ook: [],
      vraag: 'Op welke apparaten werkt het?',
      antwoord: 'Op elke computer en telefoon met een recente browser, zoals Chrome, Safari, Firefox of Edge. Is het spel traag, kijk dan bij [Het spel is traag](#traag).',
    },
    {
      id: 'klikspel-pixelstad', groep: 'beginnen', top: false, ook: [],
      vraag: 'Wat is de Pixelstad?',
      antwoord: 'Een stad waar je zelf doorheen loopt, met je eigen personage. We bouwen er nog aan. Hij opent later voor VIP en High roller. Tot dan speel je alles in het klikspel.',
    },
    {
      id: 'verhaal', groep: 'beginnen', top: false, ook: [],
      vraag: 'Wat is De Bezorger?',
      antwoord: 'Een verhaal dat je speelt, los van het klikspel. Je bent Luca, een pizzabezorger van zestien, en je maakt keuzes die later terugkomen. Luca heeft zijn eigen geld en spullen, dus je spelstand in het klikspel merkt er niets van. Seizoen 1 is gratis voor iedereen. [Meer over het verhaal](/verhaalmodus)',
    },
    {
      id: 'verzonnen', groep: 'beginnen', top: false, ook: [],
      vraag: 'Bestaan de plekken en families echt?',
      antwoord: 'Nee. De stad lijkt op Amsterdam, Utrecht en Rotterdam, maar is verzonnen. Ook de families en de personen bestaan niet.',
    },
    // Spelen
    {
      id: 'klus-mislukt', groep: 'spelen', top: false, ook: [],
      vraag: 'Waarom mislukt mijn klus zo vaak?',
      antwoord: 'In het begin lukt niet alles, en dat hoort zo. Je kans wordt groter als je het spel bij de klus goed speelt en als je traint. Kies ook klussen die bij je rang passen. Sla je het spel over, dan is je kans kleiner en je buit lager. Mislukt een klus twee keer op rij, dan krijg je bij de volgende wat extra kans.',
    },
    {
      id: 'energie', groep: 'spelen', top: false, ook: [],
      vraag: 'Raak ik energie kwijt als ik niet speel?',
      antwoord: 'Nee. Je energie loopt op tot je tank vol is. Wat daarna nog bijkomt, gaat in een reserve, en die geeft je extra ervaring bij je volgende klussen. Je zaken verdienen door tot hun kas vol is, na {kas_vol_gratis}. Kom dus op tijd terug om de kas op te halen.',
    },
    {
      id: 'nieuwe-dag', groep: 'spelen', top: false, ook: [],
      vraag: 'Wanneer begint een nieuwe dag?',
      antwoord: 'Om {dagwissel} uur, Nederlandse tijd. Dan krijg je nieuwe dagdoelen en beginnen de dagelijkse grenzen opnieuw.',
    },
    {
      id: 'wit-zwart', groep: 'spelen', top: false, ook: [],
      vraag: 'Wat is het verschil tussen wit en zwart geld?',
      antwoord: 'Zwart geld verdien je met klussen en heb je contant op zak. Wit geld staat op de bank, en daarmee koop je een zaak of een pand. Zwart geld maak je wit via je zaken of bij een witwasser, en dat kost altijd iets. Word je opgepakt, dan ben je een deel kwijt van wat je op zak hebt. Wat in je kluis thuis ligt, raak je dan niet kwijt.',
    },
    {
      id: 'bajes', groep: 'spelen', top: false, ook: [],
      vraag: 'Wat gebeurt er als ik in de bajes zit?',
      antwoord: 'Je kunt een tijd geen klussen doen. Je zit je straf uit of doet klusjes in je cel om hem korter te maken. Je kunt ook borg betalen van je bank, of één keer proberen te ontsnappen. Een straf duurt hooguit {cel_max}.',
    },
    {
      id: 'hitte', groep: 'spelen', top: false, ook: [],
      vraag: 'Wat betekenen de sterren bij gezocht?',
      antwoord: 'Hoe meer sterren, hoe beter de politie je kent. Elke klus maakt je wat bekender, en dat zakt vanzelf weer. Met sterren word je vaker gecontroleerd, en bij vijf sterren kan de politie bij je thuis binnenvallen. Onderduiken laat de sterren sneller zakken.',
    },
    {
      id: 'familie', groep: 'spelen', top: false, ook: [],
      vraag: 'Hoe kom ik bij een familie?',
      antwoord: 'Vanaf rang {rang_familie} mag je op gesprek bij een familie. Elke familie vraagt een eigen rang. Je beantwoordt drie vragen, en als ze je nemen, begin je onderaan. Je hoort bij één familie tegelijk. [Meer over de families](/families)',
    },
    {
      id: 'ranglijst', groep: 'spelen', top: false, ook: [],
      vraag: 'Wie staan er op de ranglijst?',
      antwoord: 'Alleen echte spelers. Wie vals speelt, halen we eraf. De rivalen die het spel zelf speelt, staan in een eigen lijst met het label computer. Wil je niet op de ranglijst, zet dat dan uit onder Jij, Profiel en instellingen.',
    },
    // Casino en spelgeld
    {
      id: 'echt-geld', groep: 'casino', top: false, ook: [],
      vraag: 'Speel ik met echt geld?',
      antwoord: 'Nee. Alle bedragen in het spel zijn spelgeld. Je kunt geen echt geld inzetten, winnen of opnemen, ook niet in het casino.',
    },
    {
      id: 'spelgeld-kopen', groep: 'casino', top: false, ook: [],
      vraag: 'Kan ik spelgeld kopen of verkopen?',
      antwoord: 'Nee. Wij verkopen geen spelgeld. Spelgeld, spullen of een account aan elkaar verkopen mag ook niet, en wie dat doet of koopt, kan zijn account kwijtraken. Zie je iemand die het aanbiedt, [meld het dan](#verkoop).',
    },
    {
      id: 'casino-18', groep: 'casino', top: false, ook: [],
      vraag: 'Waarom is het casino voor {leeftijd_casino}+ als het spelgeld is?',
      antwoord: 'Omdat het nog steeds gokken is, ook zonder echt geld. De Europese leeftijdskeuring voor spellen zet gesimuleerd gokken daarom ook op 18 jaar.',
    },
    {
      id: 'casino-dicht', groep: 'casino', top: false, ook: [],
      vraag: 'Ik ben {leeftijd_casino}, maar het casino is dicht. Hoe kan dat?',
      antwoord: 'Het casino gaat open als je {leeftijd_casino} bent én rang {rang_casino} hebt gehaald. We rekenen je leeftijd uit je geboortemaand, dus het casino gaat open op de eerste dag van de maand na je verjaardag. Heb je het casino zelf op pauze gezet, dan gaat het pas open als die pauze voorbij is.',
    },
    {
      id: 'casino-pauze', groep: 'casino', top: false, ook: [],
      vraag: 'Kan ik het casino voor mezelf dichtzetten?',
      antwoord: 'Ja. In het casino kies je Pauze nemen, voor een uur, een dag, een week of een maand. Eerder openen kan dan niet. Je kunt ook grenzen zetten aan je verlies, je inzet en je speeltijd per dag.',
    },
    {
      id: 'casino-eerlijk', groep: 'casino', top: false, ook: [],
      vraag: 'Zijn de uitslagen eerlijk?',
      antwoord: 'Ja. De uitslag komt van onze server, niet van je browser, en elk spel heeft een vaste uitbetaling die bij het spel staat. Die is voor iedereen gelijk, ook voor leden. Over veel rondes verlies je altijd een klein deel.',
    },
    {
      id: 'casino-weg', groep: 'casino', top: false, ook: [],
      vraag: 'Mijn casinoronde viel weg. Ben ik mijn inzet kwijt?',
      antwoord: 'Nee. De uitslag lag al vast op de server toen je speelde. Zodra je weer verbinding hebt, zie je hoe de ronde afliep en staat het bedrag bij je geld.',
    },
    // Account en inloggen
    {
      id: 'niet-inloggen', groep: 'account', top: true, ook: [],
      vraag: 'Ik kan niet inloggen. Wat nu?',
      antwoord: 'Log in met je gebruikersnaam, niet met je e-mailadres, en let op hoofdletters. Staat er dat je het te vaak hebt geprobeerd, wacht dan de tijd uit die in de melding staat. Lukt het daarna nog niet, kies dan [Wachtwoord vergeten](/wachtwoord-vergeten). Werkt het spel voor niemand, dan is er waarschijnlijk een storing.',
    },
    {
      id: 'wachtwoord-vergeten', groep: 'account', top: false, ook: [],
      vraag: 'Ik ben mijn wachtwoord vergeten. Wat nu?',
      antwoord: 'Kies bij het inloggen [Wachtwoord vergeten](/wachtwoord-vergeten). Daar vul je je gebruikersnaam en je herstelcode in, en dan kies je een nieuw wachtwoord. Ben je lid of was je dat, dan kun je ook een link naar je e-mailadres laten sturen. Heb je geen van beide, dan kunnen we niet nagaan of het account van jou is, en kunnen we je wachtwoord niet herstellen.',
    },
    {
      id: 'herstelcode', groep: 'account', top: false, ook: [],
      vraag: 'Wat is een herstelcode?',
      antwoord: 'Een code van zestien tekens die je krijgt als je een account maakt. Met die code en je gebruikersnaam kies je een nieuw wachtwoord als je het vergeten bent. Bewaar hem in je wachtwoordbeheerder of als bestand. Wij kunnen hem niet terugzien. Een nieuwe maak je onder Jij, Profiel en instellingen, Toegang. Dan werkt de oude niet meer.',
    },
    {
      id: 'iemand-in-account', groep: 'account', top: false, ook: [],
      vraag: 'Iemand anders zit in mijn account. Wat moet ik doen?',
      antwoord: 'Verander meteen je wachtwoord. Dan ben je op alle andere apparaten uitgelogd. Kom je er zelf niet meer in, gebruik dan je herstelcode, of [stuur ons een bericht](/contact?onderwerp=inlog) met als onderwerp Inloggen lukt niet. Wij vragen nooit om je wachtwoord.',
    },
    {
      id: 'ander-apparaat', groep: 'account', top: false, ook: [],
      vraag: 'Waarom stopt het spel op mijn andere apparaat?',
      antwoord: 'Je speelt op één apparaat tegelijk. Open je het spel ergens anders, dan stopt het op het eerste apparaat. Alles is bewaard, dus je gaat verder waar je was.',
    },
    {
      id: 'voortgang', groep: 'account', top: false, ook: [],
      vraag: 'Wordt mijn voortgang bewaard?',
      antwoord: 'Ja, op onze server bij je account. Je kunt op een ander apparaat inloggen en verder spelen.',
    },
    {
      id: 'naam', groep: 'account', top: false, ook: [],
      vraag: 'Kan ik mijn naam veranderen?',
      antwoord: 'Je gebruikersnaam niet. Je bijnaam in het spel wel, bij Jij, Uitrusting. Een naam die tegen de spelregels ingaat, veranderen wij. Dan kies je bij het inloggen een nieuwe.',
    },
    {
      id: 'geboortedatum', groep: 'account', top: false, ook: [],
      vraag: 'Ik heb een verkeerde geboortedatum ingevuld. Wat nu?',
      antwoord: 'Dat kun je niet zelf veranderen, want je leeftijd bepaalt wat je mag spelen. [Stuur ons een bericht](/contact?onderwerp=privacy) met je gebruikersnaam en de juiste maand en het juiste jaar. We kunnen je dan om een bewijs vragen.',
    },
    {
      id: 'samen', groep: 'account', top: false, ook: [],
      vraag: 'Mogen mijn broer en ik allebei spelen?',
      antwoord: 'Ja, ieder met een eigen account, ook op hetzelfde wifi of dezelfde computer. Elkaar geld of spullen toespelen mag niet: dat telt als valsspelen.',
    },
    {
      id: 'verwijderen', groep: 'account', top: true, ook: [],
      vraag: 'Hoe verwijder ik mijn account?',
      antwoord: 'In het spel onder Jij, Profiel en instellingen, Account, of op de site onder [Mijn account](/account). Je bevestigt met je wachtwoord of je herstelcode. Je account gaat meteen dicht, en na {verwijder_dagen} dagen zijn je account en je spelstand voorgoed weg. Log je in die tijd in, dan kun je het nog terugdraaien. Een lidmaatschap stopt dan vanzelf, zonder dat je geld terugkrijgt.',
    },
    // Lidmaatschap en betalen
    {
      id: 'winnen-betalen', groep: 'lidmaatschap', top: false, ook: [],
      vraag: 'Kun je winnen door te betalen?',
      antwoord: 'Nee. Je gaat sneller, maar je wint niet makkelijker. VIP en High roller hebben kortere wachttijden, en krijgen sneller energie. Je kans en je buit zijn voor iedereen gelijk, ook in het casino. Elke rang en elke klus in het klikspel haal je ook gratis, en spelgeld kun je nooit kopen.',
    },
    {
      id: 'casino-meer-terug', groep: 'lidmaatschap', top: false, ook: [],
      vraag: 'Krijg ik in het casino meer terug als ik betaal?',
      antwoord: 'Nee. Wat een spel uitbetaalt, is voor iedereen gelijk. Leden mogen hoger inzetten en krijgen een eigen kaartkleur, maar hun kansen zijn dezelfde.',
    },
    {
      id: 'opzeggen', groep: 'lidmaatschap', top: true, ook: [], betalen: true,
      vraag: 'Hoe zeg ik op?',
      antwoord: 'In het spel onder Jij, Lidmaatschap, of op de site onder [Mijn account](/account). Dat zijn twee klikken. Je houdt alles tot het eind van de periode die je al hebt betaald. Je krijgt meteen een mail met de dag waarop het stopt. Kun je niet inloggen, dan is een [bericht](/contact?onderwerp=betaling) genoeg.',
    },
    {
      id: 'herroepen', groep: 'lidmaatschap', top: false, ook: [], betalen: true,
      vraag: 'Ik heb spijt van mijn aankoop. Krijg ik mijn geld terug?',
      antwoord: 'Ja, binnen {bedenktijd_dagen} dagen na je betaling. Kies Aankoop herroepen bij Mijn account of in het spel, naast de knop Opzeggen. Je lidmaatschap stopt dan meteen, en je krijgt je geld terug min de dagen dat je lid was. Na die {bedenktijd_dagen} dagen betalen we een lopende periode niet terug als je zelf opzegt. Ben je dubbel afgeschreven of ging er iets mis door ons, dan krijg je het altijd terug.',
    },
    {
      id: 'opzeggen-spullen', groep: 'lidmaatschap', top: false, ook: [], betalen: true,
      vraag: 'Wat gebeurt er met mijn spullen als ik opzeg?',
      antwoord: 'Alles wat je hebt verdiend, blijft van jou, ook de kleding van High roller.',
    },
    {
      id: 'betaald-geen-lid', groep: 'lidmaatschap', top: false, ook: [], betalen: true,
      vraag: 'Ik heb betaald, maar ik ben nog geen lid. Hoe kan dat?',
      antwoord: 'Meestal duurt het minder dan een minuut. Vernieuw de pagina. Is het na een uur nog niet in orde, stuur ons dan een [bericht](/contact?onderwerp=betaling) met het bewijsnummer uit je mail.',
    },
    {
      id: 'betaalbewijs', groep: 'lidmaatschap', top: false, ook: [], betalen: true,
      vraag: 'Krijg ik een betaalbewijs?',
      antwoord: 'Ja. Na elke betaling krijg je een mail met het bedrag, de btw en een bewijsnummer.',
    },
    {
      id: 'overstappen', groep: 'lidmaatschap', top: false, ook: [], betalen: true,
      vraag: 'Hoe stap ik over van VIP naar High roller?',
      antwoord: 'Kies Stap over naar High roller bij Mijn account of op de pagina [Lidmaatschap](/lidmaatschap). Je betaalt alleen het verschil voor de rest van je periode, en het gaat meteen in. Terug naar VIP gaat in vanaf de volgende periode.',
    },
    {
      id: 'proefweek', groep: 'lidmaatschap', top: false, ook: [],
      vraag: 'Hoe werkt de proefweek?',
      antwoord: 'Vanaf rang {rang_proef} kun je één keer een week High roller proberen. Het kost niets en je geeft geen betaalgegevens op. Na de week speel je gratis verder, met alles wat je in die week hebt verdiend. Er wordt nooit vanzelf iets afgeschreven.',
    },
    {
      id: 'jonger-dan-18', groep: 'lidmaatschap', top: false, ook: [], betalen: true,
      vraag: 'Ik ben {leeftijd_min}. Kan ik lid worden?',
      antwoord: 'Nog niet. Betalen kan vanaf {leeftijd_betalen} jaar. Je kunt wel gratis spelen, en vanaf rang {rang_proef} kun je een week High roller proberen.',
    },
    {
      id: 'cadeau', groep: 'lidmaatschap', top: false, ook: [], betalen: true,
      vraag: 'Kan ik een lidmaatschap cadeau geven?',
      antwoord: '{antwoord_cadeaucode}',
    },
    // Problemen oplossen
    {
      id: 'laadt-niet', groep: 'problemen', top: false, ook: [],
      vraag: 'Het spel laadt niet of blijft hangen. Wat kan ik doen?',
      antwoord: 'Vernieuw de pagina eerst. Helpt dat niet, probeer dan een andere browser. Werkt het spel voor niemand, dan is er een storing en zie je dat bovenaan de site. Blijft het misgaan, kies dan Meld dit bij de foutmelding in het spel. De code van de fout gaat dan vanzelf mee.',
    },
    {
      id: 'traag', groep: 'problemen', top: false, ook: [],
      vraag: 'Het spel is traag op mijn telefoon. Wat kan ik doen?',
      antwoord: 'Sluit andere apps en tabbladen. Zet bij Jij, Profiel en instellingen de beeldkwaliteit lager. Reageert een minigame te laat, meld het dan met het merk en het type van je telefoon.',
    },
    {
      id: 'geld-kwijt', groep: 'problemen', top: false, ook: [],
      vraag: 'Ik ben geld of spullen kwijt. Wat nu?',
      antwoord: 'Kijk eerst bij Geld, Geldstromen. Daar staat elke boeking, met wat er gebeurde. Klopt het niet, stuur ons dan binnen 7 dagen een [bericht](/contact?onderwerp=kwijt), want zo lang bewaren we een kopie van je spelstand.',
    },
    {
      id: 'fout-gevonden', groep: 'problemen', top: true, ook: [],
      vraag: 'Ik heb een fout in het spel gevonden. Waar meld ik die?',
      antwoord: 'Meld hem met Meld dit in het spel of via het [contactformulier](/contact?onderwerp=fout). Geeft de fout je geld of een voordeel, gebruik hem dan niet. Wie hem als eerste meldt, krijgt {beloning_fout} spelgeld.',
    },
    // Regels, melden en bans
    {
      id: 'vals-spelen', groep: 'regels', top: true, ook: [],
      vraag: 'Iemand speelt vals of gebruikt een grove naam. Hoe meld ik dat?',
      antwoord: 'Tik op de naam van die speler en kies Melden. Je kiest waarom je meldt, en je kunt erbij zetten wat je zag. We bekijken elke melding. Je hoort van ons of we iets hebben gedaan, niet wat, want dat gaat alleen die speler aan.',
    },
    {
      id: 'verkoop', groep: 'regels', top: false, ook: [],
      vraag: 'Iemand verkoopt spelgeld of een account. Wat doe ik?',
      antwoord: 'Koop het niet, maar meld het. Spelgeld en accounts verkopen mag niet, en wie koopt, kan zijn eigen account kwijtraken.',
    },
    {
      id: 'verbannen', groep: 'regels', top: true, ook: [],
      vraag: 'Ik ben verbannen. Wat nu?',
      antwoord: 'In de melding staat welke regel je volgens ons hebt overtreden en wat we zagen. Klopt dat niet, kies dan Bezwaar maken, tot 30 dagen na de ban, ook als je niet meer kunt inloggen. We kijken alles opnieuw na en je hoort binnen 14 dagen wat we besluiten. Een nieuw account maken mag niet. Dat sluiten we ook.',
    },
    {
      id: 'opnieuw-beginnen', groep: 'regels', top: false, ook: [],
      vraag: 'Wat gebeurt er als het spel opnieuw begint?',
      antwoord: 'Soms moet het spel opnieuw beginnen, bijvoorbeeld na een grote verandering. Dat zeggen we minstens 30 dagen van tevoren, per mail aan leden en op de nieuwspagina. Je account en je lidmaatschap blijven, je voortgang in het spel niet. Wil je als lid dan stoppen, dan krijg je het deel terug dat je nog niet hebt gebruikt.',
    },
    {
      id: 'spelregels', groep: 'regels', top: false, ook: [],
      vraag: 'Waar staan de spelregels?',
      antwoord: 'Op de pagina [Spelregels](/spelregels). Ze zijn genummerd, zodat we bij een maatregel kunnen zeggen om welke regel het gaat.',
    },
    // Privacy en je gegevens
    {
      id: 'gegevens', groep: 'privacy', top: false, ook: [],
      vraag: 'Wat doen jullie met mijn gegevens?',
      antwoord: 'Zo weinig mogelijk. We bewaren je gebruikersnaam, je wachtwoord en je herstelcode (alleen versleuteld), je geboortemaand en geboortejaar en je spelstand. Ben je lid, dan ook je e-mailadres en je betalingen. Alles staat in de [privacyverklaring](/privacy).',
    },
    {
      id: 'gegevens-inzien', groep: 'privacy', top: false, ook: [],
      vraag: 'Hoe zie ik welke gegevens jullie van mij hebben?',
      antwoord: 'Onder Jij, Profiel en instellingen, Mijn gegevens download je alles wat we van je hebben, als één bestand. Lukt dat niet, mail dan naar {email_privacy}. We antwoorden binnen een maand.',
    },
    {
      id: 'ouder', groep: 'privacy', top: false, ook: [],
      vraag: 'Ik ben ouder. Hoe sluit ik het account van mijn kind?',
      antwoord: 'Stuur ons een [bericht](/contact?onderwerp=privacy) met de gebruikersnaam van je kind. Is je kind jonger dan {leeftijd_min}, dan sluiten we het account. Heeft je kind zonder je toestemming betaald, dan betalen we het deel terug dat nog niet is gebruikt.',
      uit: 'Stuur ons een [bericht](/contact?onderwerp=privacy) met de gebruikersnaam van je kind. Is je kind jonger dan {leeftijd_min}, dan sluiten we het account.',
    },
    {
      id: 'contact', groep: 'privacy', top: false, ook: [],
      vraag: 'Hoe neem ik contact op?',
      antwoord: 'Via het formulier op de [contactpagina](/contact), of per mail naar {email_hulp}. We antwoorden binnen {reactietijd}, meestal eerder.',
    },
  ];

  const VOORPAGINA = ['kost-het-iets', 'echt-geld', 'downloaden', 'leeftijd'];

  function api(VRAGEN) {
  const vraag = id => VRAGEN.find(v => v.id === id) || null;
  const inGroep = id => VRAGEN.filter(v => v.groep === id);

  // Zoeken zonder hoofdletters en accenten (08 §10): woord in de vraag telt 3, in `ook` 2, in het antwoord 1; een treffer
  // als een woord ermee begint of (vanaf vijf tekens) één letter verschilt; hooguit 8 treffers.
  const schoon = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\{[a-z_]+\}|\]\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  function bijna(a, b) {
    if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, mis = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++mis > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return mis + (a.length - i) + (b.length - j) <= 1;
  }
  function telt(term, tekst) {
    const woorden = schoon(tekst).split(' ');
    return woorden.some(w => w.startsWith(term) || bijna(term, w));
  }
  function zoek(invoer, max) {
    const termen = schoon(invoer).split(' ').filter(t => t.length >= 2);
    if (!termen.length) return [];
    const uit = [];
    for (const v of VRAGEN) {
      let score = 0;
      for (const t of termen) {
        if (telt(t, v.vraag)) score += 3;
        if (v.ook.some(o => telt(t, o))) score += 2;
        if (telt(t, v.antwoord)) score += 1;
      }
      if (score) uit.push({ v, score });
    }
    uit.sort((a, b) => b.score - a.score || VRAGEN.indexOf(a.v) - VRAGEN.indexOf(b.v));
    return uit.slice(0, max || 8).map(x => x.v);
  }

  return { GROEPEN, VRAGEN, VOORPAGINA, vraag, inGroep, zoek };
  }

  const alles = api(VRAGEN);
  const zonderBetalen = api(VRAGEN.filter(v => !v.betalen).map(v => (v.uit ? Object.assign({}, v, { antwoord: v.uit }) : v)));
  alles.stand = betalen => (betalen ? alles : zonderBetalen);
  return alles;
});
