// Tekstregels voor spel en site: de woordenlijst (FEITEN §10), verboden woorden, tekens en zinsdelen, de notatie van
// bedragen en tijden, en één functie `controleer(tekst, ctx)` die een tekst langs alle regels haalt.
//
// Eén bron voor `scripts/tekst-check.js` (spel, stad) en `scripts/site-check.js` (site), BOUWPLAN M1-21 en D11.
// Bronnen: FEITEN §10 en §7.3, ontwerp 03 §7, ontwerp 08 §5 en §12, specialisten 03-ui/10 (microcopy) en 08-website/02
// (eindredactie, de tien regels), en het voorstel 08-teksten/site-check.voorstel.js.
//
// Draait in Node en in de browser (geen DOM). In Node: `require('gedeeld/teksten/regels.js')`; in de browser hangt het
// aan `OW.tekstregels`.
//
// ctx (alles mag ontbreken):
//   soort         'spel' (standaard) of 'site'
//   knop          de tekst staat op een knop
//   kop           de tekst is een kop
//   titel         <title> van een pagina (site), hooguit 60 tekens
//   beschrijving  meta-beschrijving (site), 120 tot 160 tekens; kortMag laat korter toe
//   melding       toast, hooguit 90 tekens
//   juridisch     voorwaarden, privacy: puntkomma in lijsten mag, "abonnement" mag
//   betalen       afrekenen: "abonnement" mag
//   gerenderd     de tekst is al ingevuld: elke {plaatshouder} is dan een fout
//   uitzonderingen  extra uitzonderingen voor deze tekst, zelfde vorm als UITZONDERINGEN
//
// Een vondst is { regel, soort: 'fout' | 'let op', stuk, hint }. Een fout stopt de bouw; 'let op' moet ook naar nul, maar
// de bouw gaat door.

(function (wortel, maak) {
  'use strict';
  const R = maak();
  if (typeof module === 'object' && module.exports) module.exports = R;
  else { wortel.OW = wortel.OW || {}; wortel.OW.tekstregels = R; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const NBSP = ' ';   // vaste spatie tussen € en het bedrag
  const MIN = '−';    // minteken bij bedragen

  // ---------- woordenlijst (FEITEN §10) ----------

  // Eén begrip, één woord. Kolom "Zo" en kolom "Niet"; de controle hieronder dwingt de kolom "Niet" af.
  const WOORDENLIJST = [
    { begrip: 'een misdaad die je doet', zo: ['klus', 'klussen', 'menu Klussen', 'tab Klussen'], niet: ['misdaad (behalve misdaadspel en in titels)', 'crime'] },
    { begrip: 'opdracht van je familie in het klikspel', zo: ['familieklus'], niet: ['missie', 'familiemissie'] },
    { begrip: 'opdracht in de stad of het verhaal', zo: ['missie'], niet: ['quest'] },
    { begrip: 'de plek waar je vastzit / de straf', zo: ['de bajes', 'cel ("4 minuten cel")'], niet: ['gevangenis', 'jail'] },
    { begrip: 'bij 0 gezondheid', zo: ['ziekenhuis'], niet: [] },
    { begrip: 'betaald direct herstellen', zo: ['kliniek'], niet: [] },
    { begrip: 'opgepakt worden', zo: ['gepakt (uitslag)', 'opgepakt (zin)'], niet: [] },
    { begrip: 'geld', zo: ['contant', 'zwart geld', 'wit geld', 'witwassen', 'spelgeld'], niet: ['cash', 'zwartgeld'] },
    { begrip: 'eerste scherm', zo: ['Start'], niet: ['Dashboard', 'Overzicht'] },
    { begrip: 'treden in een rang', zo: ['stap ("stap 3 van 5")'], niet: ['level', 'lvl'] },
    { begrip: 'van een vaardigheid of zaak', zo: ['niveau'], niet: ['level'] },
    { begrip: 'verbeteren', zo: ['verbouwen', 'verbeteren'], niet: ['upgrade'] },
    { begrip: 'beloning nemen', zo: ['ophalen'], niet: ['claimen'] },
    { begrip: 'lidmaatschap', zo: ['Gratis', 'VIP', 'High roller', 'lid worden', 'opzeggen', 'herroepen'], niet: ['High Roller', 'HR in tekst', 'abonnement (alleen bij afrekenen en in de voorwaarden)'] },
    { begrip: 'tijd', zo: ['dag (wissel om 5.00 uur)', '4:05 onder een uur', '3 uur 15 min', '2 dagen 4 uur', 'klok 14:32'], niet: ['speldag', '4m 05s', '2 d 4 u'] },
    { begrip: 'casino', zo: ['winst', 'geld terug', 'rondecode', 'bijzet'], niet: ['cashback', 'seed', 'win', 'side bet'] },
    { begrip: 'personage', zo: ['personage', 'karaktermaker', 'straatnaam'], niet: ['avatar', 'karakter'] },
    { begrip: 'account', zo: ['gebruikersnaam', 'wachtwoord', 'herstelcode'], niet: ['accountnaam'] },
    { begrip: 'delen van het spel', zo: ['het klikspel', 'de Pixelstad', 'De Bezorger (het verhaal)', 'de verhaalmodus'], niet: ['pixelstad midden in een zin', 'story mode'] },
    { begrip: 'proberen', zo: ['kijkmodus', 'proefrit', 'proefweek'], niet: ['proefweekend', 'trial'] },
    { begrip: 'energie', zo: ['energie', 'opkikker', 'Uitgerust', 'tank'], niet: [] },
    { begrip: 'politie', zo: ['hitte', 'sterren', 'gezocht', 'onderduiken', 'omkopen'], niet: ['wanted'] },
    { begrip: 'knoppen', zo: ['Beginnen', 'Nog een keer', 'Overslaan', 'Opgeven', 'Sluiten', 'Terug', 'Annuleren', 'Ophalen', 'Betalen en lid worden', 'Opzeggen', 'Lid blijven', 'Aankoop herroepen', 'Herroeping bevestigen'], niet: ['OK, Ja, Nee op een knop die iets doet'] },
    { begrip: 'bedragen', zo: ['€ 250 met vaste spatie (U+00A0)', '+€ 45', '−€ 1.200 (minteken U+2212)', 'ronde euro’s zonder ,00', 'afkorten pas vanaf € 1,24 mln en nooit bij betalen'], niet: ['€250', '-€1200'] },
    { begrip: 'leestekens', zo: ['’ en “ ”', 'bereik met "tot"'], niet: ['gedachtestreepje', 'rechte aanhalingstekens', '"3-20" in zinnen'] },
  ];

  // Verboden hele woorden (hoofdletters maken niet uit), met wat het wel wordt.
  // [woord, wel, voor] met voor = 'beide' (standaard) of 'site'. Bron: FEITEN §10, 08 §5.4, 03-ui/10 §3.
  const VERBODEN_WOORDEN = [
    // FEITEN §10, kolom "Niet"
    ['crime', 'klus'], ['crimes', 'klussen'], ['quest', 'missie'], ['quests', 'missies'],
    ['familiemissie', 'familieklus'], ['familiemissies', 'familieklussen'],
    ['gevangenis', 'bajes (de plek) of cel (de straf)'], ['jail', 'bajes'],
    ['cash', 'contant'], ['zwartgeld', 'zwart geld'], ['witgeld', 'wit geld'],
    ['dashboard', 'Start'], ['level', 'stap (rang) of niveau (vaardigheid, zaak)'], ['levels', 'stappen of niveaus'],
    ['lvl', 'stap of niveau'], ['upgrade', 'verbeteren of verbouwen'], ['upgrades', 'verbeteringen'],
    ['upgraden', 'verbeteren of overstappen'], ['geüpgraded', 'verbeterd'], ['claim', 'ophalen'], ['claimen', 'ophalen'],
    ['geclaimd', 'opgehaald'], ['highroller', 'High roller'], ['highrollers', 'High rollers'],
    ['speldag', 'dag'], ['speldagen', 'dagen'], ['cashback', 'geld terug'], ['seed', 'rondecode'],
    ['avatar', 'personage'], ['avatars', 'personages'], ['karakter', 'personage'], ['accountnaam', 'gebruikersnaam'],
    ['proefweekend', 'proefweek'], ['trial', 'proefrit of proefweek'], ['wanted', 'gezocht'],
    // 03-ui/10 §3 en 08 §5.4: Engels waar Nederlands gewoon is
    ['skin', 'uiterlijk'], ['skins', 'uiterlijk'], ['scam', 'oplichterij'], ['cred', 'straatcredit'],
    ['boost', 'extra'], ['boosts', 'extra'], ['unlock', 'vrijspelen'], ['perk', 'voordeel'], ['perks', 'voordelen'],
    ['nerf', 'nadeel'], ['nerfs', 'nadelen'], ['buff', 'voordeel'], ['buffs', 'voordelen'], ['loot', 'buit'],
    ['stamina', 'energie'], ['heat', 'hitte'], ['fence', 'heler'], ['grinden', 'oefenen'],
    ['update', 'verandering'], ['updates', 'veranderingen'], ['nobody', 'niemand'], ['membership', 'lidmaatschap'],
    ['free', 'gratis'], ['refund', 'herroepen of geld terug'], ['gokkast', 'kast'], ['gokkasten', 'kasten'],
    ['pizzakoerier', 'pizzabezorger'], ['rookie', 'Groentje'],
    ['jackpot', 'hoofdprijs (in het spel alleen als naam van een prijs in een kast)', 'site'],
    ['bonus', 'iets extra', 'site'],
    // reclame en holle woorden (08 §5.4, 03-ui/10 §4)
    ['beleef', 'zeg wat je doet'], ['beleving', 'zeg wat je doet'], ['ontdek', 'zeg wat je doet'],
    ['ontdekken', 'zeg wat je doet'], ['episch', 'weglaten'], ['epische', 'weglaten'], ['ultiem', 'weglaten'],
    ['ultieme', 'weglaten'], ['uniek', 'weglaten'], ['unieke', 'weglaten'], ['naadloos', 'weglaten'],
    ['naadloze', 'weglaten'], ['moeiteloos', 'weglaten'], ['avontuur', 'zeg wat het is'], ['spannend', 'laat zien waarom'],
    ['spannende', 'laat zien waarom'], ['meeslepend', 'weglaten'], ['verslavend', 'nooit als compliment'],
    ['optimaal', 'weglaten'],
    // nooit nepbewijs (08 §5.4, ACM)
    ['duizenden', 'geen verzonnen aantallen'], ['populairst', 'geen nep-populariteit'],
    ['populairste', 'geen nep-populariteit'], ['recensie', 'geen recensies'], ['recensies', 'geen recensies'],
    ['review', 'geen recensies'], ['reviews', 'geen recensies'],
  ];
  // Bewust niet verboden: `slot` (een slot openen), `verdien` (spelgeld), `cel` (de straf), `missie` (stad en verhaal),
  // `win` als werkwoord ("win je"); zie de aparte regel voor `win`.

  // Zinsdelen, hoofdletters maken niet uit. [stuk, hint, voor].
  const VERBODEN_ZINSDELEN = [
    ['niet alleen', 'twee gewone zinnen'], ['en nog veel meer', 'noem het of laat het weg'], ['en zoveel meer', 'weglaten'],
    ['klaar om', 'een slotblok is een feit en een knop'], ['klaar voor', 'een slotblok is een feit en een knop', 'site'],
    ['de wereld van', 'zeg wat het is'], ['duik in', 'zeg wat je doet'], ['kortom', 'weglaten'],
    ['klik hier', 'linktekst die zegt waarheen'], ['beste keuze', 'een label dat waar is: “Alles erin”'],
    ['meest gekozen', 'geen nep-populariteit'], ['nog maar', 'geen schaarste', 'site'], ['alleen vandaag', 'geen schaarste'],
    ['op = op', 'geen schaarste'], ['next level', 'weglaten'], ['pay-to-win', 'betalen om te winnen'],
    ['pay to win', 'betalen om te winnen'], ['game over', 'voorbij'], ['free spins', 'gratis draaien'],
    ['level up', 'stijgen'], ['side bet', 'bijzet'], ['story mode', 'de verhaalmodus'],
    ['echte getallen', 'woorden voor de makers'], ['uit de code', 'woorden voor de makers'],
    ['koop nu', 'geen druk op 16-jarigen'], ['word nu', 'geen druk op 16-jarigen'], ['nu betalen', 'geen druk'],
    ['high roller-zaal', 'besluit 2: alleen limieten en uiterlijk'],
    ['meer buit', 'besluit 2: leden kopen nooit buit', 'site'], ['meer kans', 'besluit 2: leden kopen nooit kans', 'site'],
  ];

  // Echte merken, concurrenten en keurmerken (08 §5.4). Browsernamen mogen: dat is uitleg. Automerken staan in het spel.
  const MERKEN = ['google', 'facebook', 'instagram', 'tiktok', 'omerta', 'marktplaats', 'pegi', 'mollie', 'railway', 'stripe', 'paypal'];
  // Echte wijken: nooit als plek van misdaad (besluit 9).
  const ECHTE_WIJKEN = ['bijlmer', 'bijlmermeer', 'zuidoost', 'bos en lommer', 'amsterdam-west', 'nieuw-west', 'slotervaart',
    'osdorp', 'geuzenveld', 'delfshaven', 'katendrecht', 'feijenoord', 'charlois', 'tarwewijk', 'afrikaanderwijk', 'carnisse',
    'kanaleneiland', 'overvecht', 'ondiep', 'lombok', 'zuilen', 'schilderswijk', 'transvaal', 'kolenkit', 'poelenburg'];
  // Nooit naar afkomst (besluit 9).
  const AFKOMST = ['marokkaans', 'marokkaanse', 'turks', 'turkse', 'antilliaans', 'antilliaanse', 'surinaams', 'surinaamse',
    'italiaans', 'italiaanse', 'russisch', 'russische', 'albanees', 'albanese', 'oost-europees', 'oost-europese', 'japans',
    'japanse', 'colombiaans', 'colombiaanse', 'mocro', 'allochtoon', 'allochtone', 'buitenlands', 'buitenlandse'];

  // FEITEN §7.3: echte namen (of eerder gebruikt) en wat de teksten gebruiken. Hoofdlettergevoelig.
  const ECHTE_NAMEN = {
    'Grachtengordel': 'Grachtenring', 'Domstad': 'Werfstad', 'Maashaven': 'Maasoever', 'Domtoren': 'De Wachter',
    'Domplein': 'Torenplein', 'Domkwartier': 'Torenkwartier', 'Domstation': 'Torenstation', 'Soendabuurt': 'Tunnelbuurt',
    'Kanaalstraat': 'Dijkmarkt', 'Kanaalmarkt': 'Dijkmarkt', 'het IJ': 'het Y', 'Amstel': 'de Amel',
    'Westertoren': 'Noorderkerktoren', 'Munttoren': 'Tolpoort', 'Jordaan': 'De Tuinen', 'Vondelpark': 'Lindenpark',
    'Albert Cuyp': 'Lange Markt', 'Damrak': 'Stationsrak', 'Kalverstraat': 'Schapenstraat', 'P.C. Hooftstraat': 'Lindenstraat',
    'Herengracht': 'Regentengracht', 'Keizersgracht': 'Koningsgracht', 'Prinsengracht': 'Gravengracht', 'IJtunnel': 'Y-tunnel',
    'Neude': 'De Weide', 'Oudegracht': 'Werfgracht', 'Maliekwartier': 'Laankwartier', 'Malielaan': 'Lange Laan',
    'Maastoren': 'Kaaitoren', 'Erasmusbrug': 'Reigerbrug', 'Zwaanbrug': 'Reigerbrug', 'De Hef': 'De Takel',
    'Maastunnel': 'Maasbuis', 'Markthal': 'De Etensboog', 'Kubuswoningen': 'De Dobbelstenen', 'Waalhaven': 'Wielhaven',
    'Zuidas': 'De Zuidkant', 'Wassenaar': 'Rijnoever', 'Schiphol': 'Polderveld', 'Amstelhof': 'Hotel Amelhof', 'A12': 'de Ring',
    'Antwerpen': 'de Kluiszaal', 'Genève': 'de Kluiszaal', 'Londen': 'het Landhuis',
  };

  // Woorden van vier of meer hoofdletters die mogen (de rest regelt de css).
  const HOOFDLETTERS_OK = ['VIP', 'XP', 'FIOD', 'WCAG', 'HTTPS', 'BMW'];

  // Woorden die niet in OpenTaal staan maar goed zijn: namen, rangen, spelnamen. Alleen voor de spellingcontrole.
  const EIGEN_WOORDEN = `Onderwereld Pixelstad Bezorger Luca Rafiq Sahara Noordhaven Westbuurt Groentje Peetvader Sjacheraar Loopjongen
Straatschoffie Werfstad Grachtenring Maasoever Wachter Torenplein Torenkwartier Tunnelbuurt Kroonklus Kroonklussen Ome Joop Gat
Bella Napoli Royaal Centraal VIP XP FIOD WCAG HTTPS KvK btw btw-id openovergokken openovergokken.nl Mines blackjack roulette
Chrome Safari Firefox Edge Maas High roller rollers Jij Uitrusting Toegang Profiel Geldstromen klikspel minigame minigames Lounge
herstelcode herstelcodes e-mailadres e-mailadressen wachtwoordbeheerder H-nr ow_in ow_lft ow_apparaat ow_lpname ow_klad
ow_instellingen mg_corr ow_pwa_hide __Host-ow onderwereld-herstelcode.txt https AA S M L Café Kroonjuwelen kroonjuwelen ’s Eén`.split(/\s+/);

  // Uitzonderingen: { stuk, regel, reden } (of { bestand, regel, reden } in het script). Zonder reden telt een uitzondering
  // als fout. `stuk` is een letterlijk stuk tekst dat in de zin moet staan.
  const UITZONDERINGEN = [
    // woordenlijst
    { stuk: 'Een klus is een misdaad die je zelf speelt', regel: 'woord', reden: '08 §5.5: de ene zin die het woord uitlegt' },
    { stuk: 'Naar Misdaden', regel: 'woord', reden: 'Misdaden is de naam van de tab (besluit 19 december, STIJL.md)' },
    { stuk: 'Klaar voor je', regel: 'kop', reden: 'naam van het blok op Start uit het herontwerp (oud-tegen-nieuw.md, besluit 19 december)' },
    { stuk: 'Liever geen abonnement? Kies bij het betalen voor één maand', regel: 'woord', reden: 'keuze vlak voor het afrekenen: doorlopend of één maand (08-teksten/08, FEITEN §10 bij afrekenen)' },
    // knoppen
    { stuk: 'Ben je lid of was je dat?', regel: 'knop', reden: 'Ja en Nee zijn hier een antwoord op een vraag in een formulier, geen knop die iets doet (08-teksten/10)' },
    // drieslag (overgenomen uit het voorstel; informatie, geen ritme)
    ...[
      ['inzetten, winnen of opnemen', 'vaste zin over spelgeld: de drie dingen zijn alle drie nodig (08 §5)'],
      ['je verlies, je inzet en je speeltijd', 'de drie grenzen die je in het casino kunt zetten'],
      ['Amsterdam, Utrecht en Rotterdam', 'de drie steden van de stad: informatie'],
      ['je personage, je geld en je rang', 'wat er meegaat naar de Pixelstad: informatie'],
      ['Je personage, je geld en je rang', 'wat in klikspel en stad hetzelfde is: informatie'],
      ['je vlucht, je probeert je eruit te praten of je gaat mee', 'de drie keuzes als je wordt betrapt'],
      ['Je vlucht, je probeert je eruit te praten of je gaat mee', 'de drie keuzes als je wordt betrapt'],
      ['niet kopen, niet laten uitbetalen en niet aan iemand anders geven', 'wat spelgeld niet is (07-casino/07 tekst B)'],
      ['verkopen, ruilen of uitlenen', 'wat je met een account niet mag (spelregel 8)'],
      ['verkopen, ruilen of aan iemand anders geven', 'wat je met een account niet mag (voorwaarden 4.2)'],
      ['verkopen, kopen of ruilen', 'wat je met spelgeld niet mag (voorwaarden 5.2)'],
      ['Schelden, bedreigen en discrimineren', 'spelregel 1: alle drie verboden'],
      ['schelden, bedreigen of discrimineren', 'spelregel 1 in het kort'],
      ['beter, eerlijker of veiliger', 'voorwaarden 3.3: de gronden om te wijzigen (art. 7:50al BW)'],
      ['je geld, je rang, je zaken en je kleding', 'wat blijft als je opzegt: vier dingen, informatie'],
      ['een adres, een telefoonnummer of een school', 'spelregel 2: voorbeelden'],
      ['Chrome, Safari, Firefox of Edge', 'browsernamen'],
      ['geld, je energie en je volgende doel', 'wat bovenin Start staat (03-ui §3.4)'],
      ['je bijnaam, je personage, je rang', 'wat anderen zien: privacy-informatie'],
      ['Je gebruikersnaam, je bijnaam, je personage, je rang', 'wat anderen zien: privacy-informatie'],
      ['naam, wachtwoord, geboortemaand', 'de velden van het formulier'],
      ['de versie van het spel, je browser, je systeem', 'wat het contactformulier meestuurt'],
      ['een uur, een dag, een week of een maand', 'de vier pauzes van het casino'],
      ['Je wachtwoord, je IP-adres of je hele spelstand', 'wat we nooit meesturen'],
      ['je wachtwoord, je IP-adres of je hele spelstand', 'wat we nooit meesturen'],
      ['Kasten · Snel · Tafels', 'groepsnamen'],
      ['De stad, de personen en de families', 'vaste zin over wat verzonnen is (00, vast.verzonnen)'],
      ['Gratis, VIP of High roller', 'de drie maten van het lidmaatschap'],
      ['Gratis, VIP en High roller', 'de drie maten van het lidmaatschap'],
      ['klussen, X rangen en X families', 'wat Gratis krijgt, met aantallen'],
      ['Klussen, rangen en families', 'tabelrij: wat iedereen krijgt'],
      ['Jacht, helikopter en een eigen kledinglijn', 'drie dingen die alleen High roller heeft, met getal op de kaart erboven'],
      ['Penthouse, jacht en privéjet', 'tabelrij: plekken die alleen High roller heeft'],
      ['Jij, Profiel en instellingen', 'menupad in het spel, geen opsomming'],
      ['een gebruikersnaam, een wachtwoord, je geboortemaand', 'de vier velden van het formulier'],
      ['Gebruikersnaam, wachtwoord en herstelcode', 'privacytabel: wat bij je account hoort'],
      ['zonder naam, cookie of IP-adres', 'privacytabel: wat we niet bewaren'],
      ['betalen, opzeggen, herroepen en spelgeld', 'onderwerpen van de voorwaarden'],
      ['waarschuwen, je stand terugzetten', 'de maatregelen uit de spelregels'],
      ['Alleen letters, cijfers en _', 'welke tekens mogen in een naam'],
      ['Streepjes, spaties en kleine letters', 'wat niet uitmaakt bij de herstelcode'],
      ['met een schermlezer, alleen het toetsenbord of grote letters', 'drie manieren om te spelen: informatie'],
      ['rangen en {aantal_families} families', 'wat de Gratis-kaart op /lidmaatschap noemt: drie aantallen, informatie (M5-T)'],
      [' rangen en 12 families', 'idem, ingevuld zoals de site het toont (M5-T)'],
      ['Regels, melden en bans', 'naam van een groep op /hulp (hulp-data.js): informatie (M5-T)'],
    ].map(([stuk, reden]) => ({ stuk, regel: 'drieslag', reden })),
    // wij met nadruk
    ...[
      ['ook wij', 'nadruk: zelfs wij niet'], ['Wij vragen nooit', 'nadruk: wij, niet iemand anders'],
      ['Wij kunnen deze code niet terugzien', 'nadruk'], ['Wij kunnen hem niet terugzien', 'nadruk'],
      ['Wij verkopen geen spelgeld', 'nadruk'], ['Wij horen alleen', 'nadruk: tegenover de betaalprovider'],
      ['veranderen wij', 'nadruk: tegenover de speler zelf'], ['zijn wij “we”', 'voorwaarden 1: uitleg van de woorden'],
    ].map(([stuk, reden]) => ({ stuk, regel: 'wij', reden })),
    // ontkenning van "meer buit" en "meer kans" (besluit 2)
    { stuk: 'geen meer buit', regel: 'zinsdeel', reden: 'ontkenning' },
    { stuk: 'nooit meer kans', regel: 'zinsdeel', reden: 'ontkenning (voorwaarden 6.3)' },
    { stuk: 'meer buit of meer terug', regel: 'zinsdeel', reden: 'ontkenning (voorwaarden 6.3)' },
  ];

  // De regels zelf: id, soort en wat de regel zegt. De test eist voor elke id een goed en een fout voorbeeld.
  const REGELS = {
    streepje:        { soort: 'fout',   zegt: 'geen gedachtestreepje (– of —), geen " - " en geen "--"' },
    minteken:        { soort: 'fout',   zegt: 'geld eraf met het minteken U+2212: −€ 1.200' },
    euro:            { soort: 'fout',   zegt: 'bedrag als € 250: € dan een vaste spatie (U+00A0), punt voor duizendtallen, geen ,00 en geen “k”' },
    procent:         { soort: 'fout',   zegt: 'percentage zonder spatie: 20%' },
    tijd:            { soort: 'fout',   zegt: 'tijd als 4:05, “3 uur 15 min”, “2 dagen 4 uur” of klok 14:32; nooit “4m 05s” of “2 d 4 u”' },
    bereik:          { soort: 'fout',   zegt: 'een bereik schrijf je met “tot”: 3 tot 20' },
    puntjes:         { soort: 'fout',   zegt: 'geen “...”; het weglatingsteken … alleen bij laden (“Laden…”)' },
    uitroepteken:    { soort: 'fout',   zegt: 'op de site geen uitroepteken; in het spel alleen in een korte kop van een echte gebeurtenis (“Gepakt!”), nooit “!!” of “?!”' },
    apostrof:        { soort: 'fout',   zegt: 'apostrof als ’ (auto’s)' },
    aanhalingsteken: { soort: 'fout',   zegt: 'aanhalingstekens als “ ”' },
    emoji:           { soort: 'fout',   zegt: 'geen emoji als icoon: iconen zijn SVG' },
    spatie:          { soort: 'fout',   zegt: 'geen spatie voor een leesteken en geen dubbele spatie' },
    plaatshouder:    { soort: 'fout',   zegt: 'geen kapotte of overgebleven plaatshouder, undefined of NaN' },
    'u-vorm':        { soort: 'fout',   zegt: 'je en jij, nooit u of uw' },
    schrijfwijze:    { soort: 'fout',   zegt: 'High roller, VIP, Onderwereld, Pixelstad met hoofdletter, geen HR in tekst' },
    hoofdletters:    { soort: 'fout',   zegt: 'geen woorden van vier of meer hoofdletters (behalve VIP, XP, FIOD, WCAG, HTTPS, BMW): dat regelt de css' },
    woord:           { soort: 'fout',   zegt: 'één woord per ding: de woordenlijst (FEITEN §10) en de verboden woorden' },
    zinsdeel:        { soort: 'fout',   zegt: 'geen reclametaal, schaarste of druk' },
    merk:            { soort: 'fout',   zegt: 'geen echte merken of concurrenten' },
    wijk:            { soort: 'fout',   zegt: 'besluit 9: geen echte wijken' },
    afkomst:         { soort: 'fout',   zegt: 'besluit 9: nooit naar afkomst' },
    knop:            { soort: 'fout',   zegt: 'geen OK, Ja of Nee op een knop die iets doet' },
    kop:             { soort: 'fout',   zegt: 'een kop is een benaming of een gewone zin: niet “Klaar ...” en geen formulekop' },
    titel:           { soort: 'fout',   zegt: 'titel hooguit 60 tekens' },
    beschrijving:    { soort: 'fout',   zegt: 'beschrijving 120 tot 160 tekens' },
    'echte-naam':    { soort: 'let op', zegt: 'FEITEN §7.3: gebruik de verzonnen naam' },
    puntkomma:       { soort: 'let op', zegt: 'geen puntkomma in gewone zinnen (wel in lijsten van de voorwaarden)' },
    wij:             { soort: 'let op', zegt: 'wij zijn “we”; “wij” alleen met nadruk' },
    'lange zin':     { soort: 'let op', zegt: 'een zin van meer dan 25 woorden splits je' },
    melding:         { soort: 'let op', zegt: 'een melding heeft hooguit 90 tekens' },
    drieslag:        { soort: 'let op', zegt: 'drieslag? schrap er één, of zet hem met een reden bij de uitzonderingen' },
    'dubbel woord':  { soort: 'let op', zegt: 'hetzelfde woord twee keer achter elkaar' },
    mal:             { soort: 'let op', zegt: '“van X tot Y” hooguit één keer per pagina' },
    spelling:        { soort: 'let op', zegt: 'woord staat niet in OpenTaal en niet in EIGEN_WOORDEN (alleen met --woorden)' },
    uitzondering:    { soort: 'fout',   zegt: 'een uitzondering heeft een regel en een reden nodig' },
  };

  // ---------- notatie: bedragen en tijden ----------

  // Duizendtallen met een punt; geen Intl nodig, zodat Node en browser hetzelfde geven.
  function punten(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  // Bedrag in euro’s (mag een breuk zijn) naar tekst. opt.teken: true geeft +€ 45 bij winst; −€ 1.200 bij verlies altijd.
  // opt.kort: afkorten vanaf € 1,24 mln (nooit bij betalen: dan opt.kort weglaten).
  function bedrag(euro, opt) {
    opt = opt || {};
    const neg = euro < 0, abs = Math.abs(euro);
    let s;
    if (opt.kort && abs >= 1e6) {
      const [grens, woord] = abs >= 1e9 ? [1e9, 'mld'] : [1e6, 'mln'];
      s = (Math.floor(abs / grens * 100) / 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',') + ' ' + woord;
    } else {
      const centen = Math.round(abs * 100), heel = Math.floor(centen / 100), rest = centen % 100;
      s = punten(heel) + (rest ? ',' + String(rest).padStart(2, '0') : '');
    }
    return (neg ? MIN : opt.teken && abs > 0 ? '+' : '') + '€' + NBSP + s;
  }

  // Aftelling: 4:05 onder een uur, 1:04:05 vanaf een uur.
  function aftelling(sec) {
    sec = Math.max(0, Math.ceil(sec));
    const u = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    const ss = String(s).padStart(2, '0');
    return u ? `${u}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
  }

  // Duur in woorden: "4:05" onder een uur, "3 uur 15 min", "2 dagen 4 uur".
  function duur(sec) {
    sec = Math.max(0, Math.round(sec));
    if (sec < 3600) return aftelling(sec);
    const d = Math.floor(sec / 86400), u = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
    if (d) return `${d} ${d === 1 ? 'dag' : 'dagen'}` + (u ? ` ${u} uur` : '');
    return `${u} uur` + (m ? ` ${m} min` : '');
  }

  // Klok: 14:32.
  function klok(uur, minuut) { return `${uur}:${String(minuut).padStart(2, '0')}`; }

  // ---------- hulpjes ----------

  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const kort = s => (s.length > 90 ? s.slice(0, 87) + '…' : s);
  const L = 'A-Za-zÀ-ÖØ-öø-ÿ';   // letters, ook met accent
  // Heel woord: geen letter, cijfer of koppelteken ervoor of erna (zo telt "misdaadspel" niet als "misdaad").
  const heelWoord = (w, vlag) => new RegExp(`(?<![${L}0-9’'-])${esc(w)}(?![${L}0-9’'-])`, vlag || 'i');
  const geldtVoor = (voor, ctx) => !voor || voor === 'beide' || voor === (ctx.soort || 'spel');

  // ctx.omgeving: tekst rond de tekst (de vraag boven een knop), die ook mag passen bij `stuk`.
  function uitgezonderd(tekst, regel, ctx) {
    ctx = ctx || {};
    const lijst = UITZONDERINGEN.concat(ctx.uitzonderingen || []);
    const waar = ctx.omgeving ? tekst + '\n' + ctx.omgeving : tekst;
    return lijst.some(u => u.regel === regel && u.reden && (!u.stuk || waar.includes(u.stuk)));
  }

  function zinnen(tekst) {
    return tekst.split(/(?<=[.?!:])\s+(?=[A-Z“‘(0-9€])/).map(s => s.trim()).filter(Boolean);
  }

  // "a, b en c" met korte leden (a hooguit 3 woorden, b 4, c 5), niet in een langere opsomming (uit het voorstel).
  function drieslag(zin) {
    const delen = zin.split(/(,\s)/);
    const n = s => s.trim().split(/\s+/).filter(Boolean).length;
    for (let i = 2; i < delen.length; i += 2) {
      const m = delen[i].match(/^(.*?)\s(en|of)\s(.+)$/);
      if (!m) continue;
      const a = delen[i - 2], b = m[1], c = m[3];
      if (/^(dan|maar|want|en|of)\b/i.test(b.trim())) continue;
      if (i >= 4 && n(delen[i - 4]) <= 4) continue;
      if (n(a) <= 3 && n(b) <= 4 && n(c) <= 5 && n(a) > 0) return true;
    }
    return false;
  }

  // ---------- de controle ----------

  // Haalt één tekst langs alle regels. De tekst is platte tekst (geen html of markdown); {naam} is een plaatshouder.
  function controleer(tekst, ctx) {
    ctx = ctx || {};
    const vond = [];
    const site = ctx.soort === 'site';
    if (tekst == null) return vond;
    tekst = String(tekst);
    if (!tekst.trim()) return vond;
    const meld = (regel, stuk, hint) => {
      if (regel !== 'uitzondering' && uitgezonderd(tekst, regel, ctx)) return;
      vond.push({ regel, soort: REGELS[regel].soort, stuk: kort(String(stuk)), hint: hint || REGELS[regel].zegt });
    };
    const t = tekst.replace(/\{[a-z_][a-z0-9_.]*\}/gi, 'X');   // plaatshouders tellen als één woord
    const klein = t.toLowerCase();

    // uitzonderingen die meekomen zonder reden
    for (const u of ctx.uitzonderingen || []) if (!u.reden || !u.regel) meld('uitzondering', u.stuk || u.bestand || '?');

    // tekens
    if (/[–—]/.test(t)) meld('streepje', t, 'punt, komma, dubbele punt of “tot”');
    if (/\s-\s/.test(t) || /--/.test(t) || /^-\s/.test(t)) meld('streepje', t, 'een koppelteken is geen gedachtestreepje');
    if (/(^|[\s(])-\s?(€|\d)/.test(t) || /-€/.test(t)) meld('minteken', t);
    if (/€(?! |X)/.test(t)) meld('euro', t, '€ met een vaste spatie (U+00A0) voor het bedrag');
    if (/€ \d{4,}/.test(t)) meld('euro', t, 'duizendtallen met een punt: € 1.200');
    if (/€ [\d.]+,00(?!\d)/.test(t)) meld('euro', t, 'ronde euro’s zonder ,00');
    if (/€ [\d.,]+\s?k\b/i.test(t)) meld('euro', t, 'geen “k”: € 5.000 of vanaf € 1,24 mln');
    if (/\d\s%/.test(t)) meld('procent', t);
    if (/\b\d+\s?m\s?\d+\s?s\b/.test(t) || /\b\d+m\b/.test(t) || /\b\d+\s?sec\b/i.test(t)
      || /\b\d+\s?d\s\d+\s?u\b/.test(t) || /\b\d+\s?(h|hr|hrs|u)\b(?!-)/.test(t)) meld('tijd', t);
    if (/(?<![\d.,:/-])\d{1,4}-\d{1,4}(?![\d-])/.test(t)) meld('bereik', t);
    if (/\.\.\./.test(t)) meld('puntjes', t, 'maak de zin af');
    if (/…/.test(t) && !/^[A-Za-zÀ-ÿ]+…$/.test(t.trim())) meld('puntjes', t, '… alleen bij laden, als “Laden…”');
    if (/!/.test(t)) {
      if (site) meld('uitroepteken', t, 'geen uitroeptekens op de site');
      else if (/!!|\?!|!\?/.test(t)) meld('uitroepteken', t, 'nooit “!!” of “?!”');
      else {
        // alleen de kop van een echte gebeurtenis: het eerste stuk, hooguit drie woorden, en verder geen !
        const eerste = t.trim().split(/(?<=[.!?])\s+/)[0];
        const ok = /^[^!]*!$/.test(eerste) && eerste.split(/\s+/).length <= 3 && !/!/.test(t.trim().slice(eerste.length));
        if (!ok) meld('uitroepteken', t, 'een uitroepteken alleen in een korte kop: “Gepakt!”, “Schone klus!”');
      }
    }
    if (/'/.test(t)) meld('apostrof', t, 'gebruik ’ (pizza’s, auto’s)');
    if (/"/.test(t)) meld('aanhalingsteken', t, 'gebruik “ ”');
    if (/\p{Extended_Pictographic}/u.test(t.replace(/[©™®]/g, ''))) meld('emoji', t);
    if (/ [.,;:?!]/.test(t)) meld('spatie', t, 'geen spatie voor een leesteken');
    if (/ {2,}/.test(t)) meld('spatie', t, 'dubbele spatie');
    {
      const zonder = tekst.replace(/\{[a-z_][a-z0-9_.]*\}/gi, '');
      if (/\bundefined\b|\bNaN\b|\[object Object\]|\$\{|\[\[|\]\]|\{|\}/.test(zonder)) meld('plaatshouder', tekst, 'kapotte plaatshouder');
      else if (ctx.gerenderd && /\{[a-z_]/i.test(tekst)) meld('plaatshouder', tekst, 'plaatshouder niet ingevuld');
    }
    if (/(?<![\w’'-])(u|uw|uzelf)(?![\w’'-])/i.test(t)) meld('u-vorm', t);

    // schrijfwijze
    if (/\bHigh Roller|\bHigh-roller|\bhigh roller\b/.test(t) && !/^high roller/.test(t)) meld('schrijfwijze', t, 'High roller');
    if (/\bVip\b|\bvip\b|V\.I\.P\./.test(t)) meld('schrijfwijze', t, 'VIP');
    if (/\bOnderWereld\b|\bONDERWERELD\b/.test(t)) meld('schrijfwijze', t, 'Onderwereld');
    if (/(?<![/\w.-])pixelstad\b/.test(t)) meld('schrijfwijze', t, 'Pixelstad met hoofdletter');
    if (/(?<![\w-])HR(?![\w-])/.test(t)) meld('schrijfwijze', t, 'High roller voluit, geen HR in tekst');
    for (const w of t.match(/\b[A-Z]{4,}\b/g) || []) if (!HOOFDLETTERS_OK.includes(w)) meld('hoofdletters', w);

    // woorden uit de woordenlijst
    for (const [w, wel, voor] of VERBODEN_WOORDEN) {
      if (geldtVoor(voor, ctx) && heelWoord(w).test(t)) meld('woord', w, wel);
    }
    // "win" als zelfstandig naamwoord (casino) is fout; "win je" is een werkwoord en mag.
    if (/(?<![\w-])win(?![\w’'-])(?!\s+(je|jij|ik|we|jullie|ze)\b)/i.test(t) && !/\b(je|jij|ik|we|ze|jullie)\s+win\b/i.test(t)) meld('woord', 'win', 'winst');
    // "misdaad" als iets wat je doet ("een misdaad", "misdaden") is een klus; "gaat over misdaad" en "misdaadspel" mogen,
    // en in titels en beschrijvingen mag het als zoekwoord.
    if (!ctx.titel && !ctx.beschrijving) {
      if (/(?<![\w-])(een|de|je|die|deze|elke|jouw|welke)\s+misdaad\b/i.test(t) || heelWoord('misdaden').test(t)) meld('woord', 'misdaad', 'klus (misdaad alleen in “misdaadspel” en in titels)');
    }
    // "abonnement" alleen bij afrekenen en in de voorwaarden
    if (!ctx.betalen && !ctx.juridisch && heelWoord('abonnement').test(t)) meld('woord', 'abonnement', 'lidmaatschap (abonnement alleen bij afrekenen en in de voorwaarden)');
    // "Overzicht" als naam van het eerste scherm
    if (/(?<!^|[.?!:]\s)\bOverzicht\b/.test(t.trim()) || (ctx.knop && /^Overzicht$/.test(t.trim()))) meld('woord', 'Overzicht', 'Start');

    // zinsdelen
    for (const [stuk, hint, voor] of VERBODEN_ZINSDELEN) {
      if (geldtVoor(voor, ctx) && heelWoord(stuk).test(t)) meld('zinsdeel', stuk, hint);
    }
    for (const m of MERKEN) if (heelWoord(m).test(t) && !/openovergokken/.test(klein)) meld('merk', m, 'geen echte merken');
    for (const m of ECHTE_WIJKEN) if (heelWoord(m).test(t)) meld('wijk', m);
    for (const m of AFKOMST) if (heelWoord(m).test(t)) meld('afkomst', m);
    for (const [echt, verzonnen] of Object.entries(ECHTE_NAMEN)) if (heelWoord(echt, '').test(t)) meld('echte-naam', echt, verzonnen);

    // knoppen
    if (ctx.knop && /^(ok|oké|okay|ja|nee)$/i.test(t.trim())) meld('knop', t, 'een werkwoord dat zegt wat er gebeurt');

    // koppen
    if (ctx.kop) {
      const kop = t.replace(/\s*\(.*\)$/, '').trim();
      if (/^klaar\b/i.test(kop)) meld('kop', kop, 'geen “Klaar ...”');
      const delen = kop.split(/(?<=\.)\s+/);
      if (delen.length === 2 && delen.every(d => /\.$/.test(d) && d.split(/\s+/).length <= 4)) meld('kop', kop, 'geen formulekop: gewone kop of gewone zin');
    }

    // titels en beschrijvingen (site); ctx.meet vult plaatshouders in met een voorbeeld zo lang als het echt wordt
    const gemeten = ctx.meet ? ctx.meet(tekst) : tekst;
    if (ctx.titel && gemeten.length > 60) meld('titel', `${gemeten.length} tekens: ${tekst}`);
    if (ctx.beschrijving && (gemeten.length > 160 || (gemeten.length < 120 && !ctx.kortMag))) meld('beschrijving', `${gemeten.length} tekens: ${tekst}`);

    // waarschuwingen
    if (ctx.melding && gemeten.length > 90) meld('melding', `${gemeten.length} tekens: ${tekst}`, 'hooguit 90 tekens, of zet het op een kaart');
    if (/;/.test(t) && !ctx.juridisch && !ctx.lijst) meld('puntkomma', t, 'twee zinnen, of een komma');
    if (/\bwij\b/i.test(t)) meld('wij', t, 'wij zijn “we”; “wij” alleen met nadruk');
    for (const zin of zinnen(t)) {
      const n = zin.split(/\s+/).filter(w => /[A-Za-zÀ-ÿ0-9X]/.test(w)).length;
      if (n > 25) meld('lange zin', `${n} woorden: ${zin}`, 'splitsen');
      if (drieslag(zin) && !uitgezonderd(zin, 'drieslag', ctx)) meld('drieslag', zin);
      const dub = zin.match(/(?<![\wÀ-ÿ])([\wÀ-ÿ]+) \1(?![\wÀ-ÿ])/i);
      if (dub && !/^(je|die|dat|er|X|\d+)$/i.test(dub[1])) meld('dubbel woord', zin, 'tikfout?');
    }
    return vond;
  }

  // Regels die over een hele pagina of een heel bestand gaan. teksten: lijst platte teksten (zonder tabellen).
  function controleerPagina(teksten, ctx) {
    ctx = ctx || {};
    const vond = [];
    let vanTot = 0;
    for (const s of teksten) vanTot += (String(s).match(/\bvan [^.,;:]{1,30}? tot\b/gi) || []).length;
    if (vanTot > 1) vond.push({ regel: 'mal', soort: REGELS.mal.soort, stuk: `${vanTot} keer “van ... tot” op deze pagina`, hint: 'hooguit één keer per pagina' });
    return vond;
  }

  // Controleert de lijst met uitzonderingen zelf: elke uitzondering heeft een bekende regel en een reden.
  function controleerUitzonderingen(lijst) {
    const vond = [];
    for (const u of lijst || UITZONDERINGEN) {
      if (!u || !u.reden || !String(u.reden).trim() || !REGELS[u.regel]) {
        vond.push({ regel: 'uitzondering', soort: 'fout', stuk: (u && (u.stuk || u.bestand)) || '?', hint: REGELS.uitzondering.zegt });
      }
    }
    return vond;
  }

  return {
    NBSP, MIN, WOORDENLIJST, VERBODEN_WOORDEN, VERBODEN_ZINSDELEN, MERKEN, ECHTE_WIJKEN, AFKOMST, ECHTE_NAMEN,
    HOOFDLETTERS_OK, EIGEN_WOORDEN, UITZONDERINGEN, REGELS,
    controleer, controleerPagina, controleerUitzonderingen, uitgezonderd,
    bedrag, aftelling, duur, klok,
  };
});
