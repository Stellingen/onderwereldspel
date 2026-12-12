# Speeltest mobiel (A2-10)

Een nieuwe speler op een telefoon (Playwright, 390 × 844, aanraking, eerst Nacht, daarna Dag) op een eigen server (poort 3400,
database ow_a2_10, nep-klok van de server aan), 12 december, tak werk/revamp. Schermafdrukken in
`/tmp/claude-0/-home-claude/d46faa7c-a7d0-52d2-adad-6f3dcc84633d/scratchpad/a2-10/shots/` (hieronder `shots/`). Er is niets
aan de code veranderd.

Wat ik zelf heb bijgestuurd (zodat het niet voor een fout wordt aangezien): de klok van de server 35 minuten en daarna in stapjes
van 4 tot 5 minuten vooruit gezet (rang 2, wachttijden van klussen), later 31 minuten (witwassen); het ziekenhuis een keer in de
database gezet om het scherm te zien; XP op 995 gezet om rang 3 (auto's) te halen. Halverwege viel de machine weg; daarna draaide
mijn server met nieuwe geheimen, waardoor het casino 500 gaf tot ik de oude casinozaden van mijn account wiste (mijn opzet, geen
spelfout). Na de herstart heb ik de schermen herladen en de zwaarste punten opnieuw getoetst: zie "opnieuw getoetst" per punt. Om ver te komen speelde een hulpje in de pagina de minigames mee (via de testhaak `MG.huidig`); de knoppen, tikken
en schermen gingen gewoon via aanraking. De machine stond op load 20, dus tijden zijn traag gemeten.

## Bevindingen (ernstigste eerst)

1. **Je personage draagt overal iets anders** (jij, kern). Bij "Wie ben jij?" koos ik persoon 3 (groene jas, grijze broek).
   Start, het klusblad en de minigames tonen hem zo. Maar Uitrusting toont hem in een fel oranje werkpak (bodywarmer, werkbroek,
   werkschoenen "Aan" in de kast), dat erg op een gevangenispak lijkt. Een gekochte en aangetrokken kersttrui is op Uitrusting
   niet te zien (de bodywarmer zit eroverheen) en op Start ook niet: daar blijft de groene jas. Wat je koopt zie je dus nergens
   terug. Opnieuw getoetst na de update van de schermen: nog steeds zo (`shots/154-vergelijk-opnieuw.png`).
   `shots/46-uitrusting.png`, `shots/48-start-boven.png`, `shots/83-vergelijk-trui.png`.
2. **Tafelspellen lopen vast na de eerste ronde** (casino). Roulette: na een draai staat er "Draai € 6", maar tikken geeft
   "Zet eerst fiches op de tafel, of druk op Herhalen". Er is geen knop Herhalen (wel "Verdubbelen"). Eén keer nam de tafel daarna
   ook geen nieuwe fiches meer aan en deed Draai niets, tot ik herlaadde. Baccarat precies zo: de fiche van de vorige ronde staat
   nog op Speler, "Delen € 1" doet niets, de tekst noemt een knop Herhalen die er niet is. `shots/71-roulette-draai-2.png`,
   `shots/76-baccarat-delen-leeg.png`, `shots/72-roulette-derde.png`. Opnieuw getoetst na de update: roulette (1 op 17, drie keer
   Draai) speelt één ronde en daarna niets meer; baccarat speelt de eerste ronde pas bij de tweede tik op Delen en daarna niets
   meer (`shots/150-baccarat-derde.png`, `shots/151-roulette-opnieuw.png`).
3. **Herladen midden in een minigame: klus stil kwijt** (kern, straat). Zakkenrollen gestart, tijdens het spel herladen: geen
   uitslag, geen melding, de 5 energie is weg, het kaartje staat op "verlopen" en de klus staat langer op wacht. Meteen opnieuw
   proberen gaf 429 en de melding "Dat kan nog niet. Even wachten." zonder te zeggen wat er gebeurd was. De terugknop van de
   telefoon tijdens een spel doet niets (geen pauze, geen vraag). `shots/139-herladen-in-spel.png`, `shots/140-na-429.png`.
4. **Minigame: "Dat ging mis, 0 van 100" en meteen "Gelukt. Je buit: € 45"** (minigames, kern). Zakkenrollen, niets
   aangeraakt: kop "Dat ging mis", +€ 45, "Gelukt". Eerste klus (2 van 3 goed): "Net niet" en "Gelukt". Uitkijken, Slot en
   Rennen ("Dat ging mis" boven "Ontkomen!") idem. De kop gaat over de score, de zin over de klus; voor een speler spreken ze
   elkaar tegen. Niets doen gaf ook méér buit (€ 45) dan matig spelen (€ 36): "hoe beter je speelt, hoe meer buit" voelt leeg.
   `shots/12-eerste-klus-uitslag.png`, `shots/20-grijpen-alles-mis.png`.
5. **Weglopen bij "Gepakt! Wegkomen?" zet je in een limbo** (straat, kern). Ik sloot het blad (Escape, zoals de terugknop). Daarna
   zegt Start "Je bent vrij en de wijk is rustig" en "Doe deze klus", maar elke klus weigert met "Rond eerst af waar je mee bezig
   bent", zonder link of uitleg waarmee. Pas na herladen van Klussen kwam het vluchtblad terug. `shots/98-klus-na-vlucht-open.png`.
6. **Meegaan scheelt niets, al zegt de tekst van wel** (straat). Envelop: "Ren weg... of ga mee: dan zit je 5 minuten vast".
   Ik ging mee: "Je ging rustig mee. Dat scheelt in je straf. Je zit 6 minuten vast" (de volle straf van het klusblad). Ook
   wordt "plankgas met je auto" genoemd terwijl ik geen auto heb en alleen Rennen en Meegaan kan kiezen. `shots/103-meegaan.png`.
7. **Kopen in de kledingwinkel kan pas vanaf Loopjongen, maar dat zie je niet** (jij). Prijzen staan gewoon in de etalage, de knop
   "Kopen voor € 340" is grijs en de reden ("Kopen kan vanaf Loopjongen") staat onder de rand van het scherm. Bij het passen
   schuift het passpaneel bovendien half over het kledingstuk (`shots/51-koop-uit.png`).
8. **"Direct ontslag voor € 1.014" uit het ziekenhuis is grijs zonder reden** (jij, trainen). Ik had € 1.228 contant en € 908 op de
   bank. Geen tekst waarom (vermoedelijk alleen van de bank). `shots/116-ziekenhuis-trainen.png`.
9. **Mo houdt na drie opdrachten op** (kern, jij). Na "Start je eerste training" (rang 1, nog geen half uur gespeeld): "Mo heeft
   niets meer voor je. Je redt je wel." Precies als er veel opengaat (training, kliniek, kluis, daarna familie, casino, zaken)
   valt de begeleiding weg. `shots/33-trainen-tweede.png`.
10. **"Mail me als het kan" bij het lidmaatschap zonder e-mailadres** (jij, lid). Ik heb me zonder e-mail geregistreerd. Tik:
    "Goed. Je krijgt één mail zodra je lid kunt worden." Dat kan niet. De stadspagina zegt bovendien "We sturen je geen mail".
    `shots/89-lid-mail.png`.
11. **Bedragen kloppen een euro niet** (geld, kern). Eerste klus: buit € 36 (blad en minigame), de kop telt +€ 35 op. In het
    grootboek € 35,60: het blad rondt af, de kop kapt af. Bajeswerk: "+€ 34" in het spel, "Goed gewerkt: € 33" eronder.
    Mijnenveld ×1,10 op € 5: "€ 5,51". `shots/13-na-eerste-klus.png`, `shots/105-cel-bajeswerk-was.png`.
12. **"Doe 3 klusjes": niemand weet wat een klusje is** (jij, doelen). Dagdoel en contract "Klusjesman" spreken van klusjes; op het
    scherm heet het een baantje of dienst. Ik had een dienst lopen, het doel stond op 0 van 3. Na ruilen werd het "Probeer een klus
    die je nog nooit hebt gedaan" terwijl ik alle klussen van rang 1 al had gedaan. `shots/36-doelen.png`, `shots/38-doel-ruil.png`.
13. **Kans zakt na vijf klussen van 90% naar ±75% zonder uitleg** (straat). De zachte start staat nergens; het blad noemt alleen
    "Je hitte kost je nu 2% kans". In het blad ook drie getallen door elkaar: groot "Kans 78%", "Snel doen: 72% kans" en "met het
    spel 63 tot 93%". `shots/25-kans-zakt.png`.
14. **Grote tekst breekt de groet midden in een woord** (start). Instellingen, Tekstgrootte Groot: "Goedemidda- / g, Kees de
    Snelle." `shots/95-dag-overzicht.png` (midden).
15. **Foutpagina zonder opmaak en zonder weg terug** (server, site). Tijdens de halve minuut dat de database wegviel: wit scherm,
    Times-letter, "Er ging iets mis... Kenmerk", geen knop terug naar het spel. In de console: de inline stijl van die pagina wordt
    door de CSP geblokkeerd. `shots/109-na-vlucht2.png`.
16. **Achtergrond Markthandelaar "gaat open vanaf Loopjongen", maar kiezen kan gewoon** (jij). Als Groentje: "Je bent nu
    Markthandelaar". Of op slot, of zeggen dat het voordeel pas vanaf Loopjongen telt. `shots/16-markthandelaar-kies.png`.
17. **Meldingen lopen vol met elke klus** (kern). Na 25 klussen: bel "9+", allemaal "Gelukt: € 59 buit". "Nieuwe rang:
    Straatschoffie" verdwijnt ertussen; ik zag de rang pas aan de kop. `shots/29-meldingen.png`.
18. **Families staan in "Utrecht", "Amsterdam" en "Rotterdam"** (jij, familie). De site zegt dat de stad verzonnen is en elders
    heten de stadsdelen Maasoever, Werfstad, Delfshoek. Lid worden is één tik zonder bevestiging, terwijl je een week vastzit.
    Spelfout: "Een slag kan alleen in de oorlog. de oorlog begint over 2 uur 9 min." `shots/86-familie-lid.png`.
19. **Klusblad en lijst noemen een andere buit** (straat). Lijst: Zakkenrollen € 35 tot € 70; blad: € 30 tot € 88.
    `shots/18-klusblad-zakkenrollen.png`.
20. **Toetsuitleg op een telefoon** (minigames, casino). Elke uitleg toont "Escape of P: pauze", "Spatie, Enter of tik", onderin
    "Toets 1, 2 of 3"; roulette "Enter: een fiche. M: alle inzetten op dit getal." Op een telefoon is dat ruis.
    `shots/10-eerste-klus-uitleg.png`.
21. **Kleine dingen**: gesprek bij "Bedelen bij Centraal" speelt in een kroeg met flessen (`shots/10-eerste-klus-uitleg.png`);
    de intro op Start staat over de ramen van het decor (`shots/09-start-eerste.png`); "Precies" als los woord boven elke
    kies-knop bij de achtergronden (`shots/15-achtergrond-slot.png`); hitte als "+2,3" en "+13,5"; "Terug in 19.2 dagen" met een
    punt bij Bezit (`shots/42-bezit.png`); "-10 gezondheid" met een streepje; dagdoel "10 punten" wordt na ophalen "20 punten";
    stadspagina noemt de tijd twee keer (`shots/35-stad.png`); het roulettewiel
    staat over de titel ("Ooulette", `shots/71-roulette-draai-2.png`); "VERLOREN" ligt over je eigen kaarten bij blackjack
    (`shots/68-blackjack-rondes.png`); de ranglijst zegt "Alleen echte spelers" en toont "Rivalen: computer"; bij de herstelcode
    staat "Toegang" onder Profiel en instellingen, maar daar is geen Toegang (die zit op Mijn account); "Deposito’s kan vanaf
    Sjacheraar" (kunnen); "De koersen staan even stil" op de beurs zonder uitleg; tik op een vakje bij Mijnenveld start meteen
    een ronde van € 5 zonder op Beginnen te drukken; tik op tab Start opent Start halverwege (oude scrollplek); de bajes zegt
    na vrijlating door het verhoor "Je straf zit erop"; de melding "Toch gepakt" blijft staan nadat je vrij bent; herhaaldelijk
    409 op /api/spel/bewaar in de console; witwassen bij Ome Kees belooft "om 22:51" en zegt na bevestigen "om 22:52"; sparen van
    € 1.000 belooft "ongeveer € 0 rente" (0,1% is € 1); na uitloggen en inloggen kom je terug op Instellingen, waar je uitlogde;
    één keer bleef het spel tijdens het werk van andere pakketten hangen op "Het spel kon niet starten" (na de herstart weg).

## Hersteld tijdens de test

- Hoogvlieger liep één uitbetaling achter in het saldo (voor de herstart elke ronde, `shots/62-hoogvlieger-saldo.png`); na de
  update van de schermen klopt het (`shots/148-hoogvlieger-opnieuw.png`).

## Wat goed ging

- Registreren: duidelijke fouten per veld, "nog 6 te gaan" bij het wachtwoord, leeftijdsgrens netjes, dubbel tikken maakt
  één account. Herstelcode duidelijk.
- "Wie ben jij?": meteen een persoon en een naam, eigen straatnaam typen werkt, dubbel tikken op opslaan geeft geen fout.
- Eerste klus met spel binnen een minuut. Dubbel tikken op training, doelen ophalen, borg en kleding kopen: steeds één keer
  betaald.
- Bajes is helder: hoe lang, borg van de bank of via de advocaat (bedragen kloppen), werken, verhoor, ontsnappen.
- Witwassen bij Ome Kees (€ 500 → € 325 wit na 30 minuten), sparen, dealen (inkopen, verkopen, lege verkoop netjes geweigerd),
  baantje ophalen, auto stelen met echte tikken, garage en heler: bedragen kloppen met het grootboek.
- Uitloggen, terugknop na uitloggen (naar inloggen), fout wachtwoord met duidelijke melding, inloggen met kleine letters.
- Slots, Mijnenveld, Krasloten (echt krassen met de vinger werkt), Blackjack, Videopoker, Hold'em en het rad werken; saldo klopt
  met de server.
- "Naar de stad" (via Start en via Jij) is een nette pagina "in aanbouw, opent 25 december" (`shots/35-stad.png`).
- Dagthema leest goed (`shots/95-dag-overzicht.png`).

## Niet of maar half getest

- Klussen boven rang 3 (geen tijd; minigames van rang 0 tot 3 wel: gesprek, grijpen, sluipen, slot, uitkijken, bellen, route,
  zagen, hacken; plus bajeswerk, verhoor, ontsnappen, rennen, oefenen en auto stelen). Zaken, panden, beurs kopen en deposito's
  (rang en geld te laag). Proefweek High roller. Huurmoord. Toetsenbord niet apart getest.
- Punten 4 tot en met 21 heb ik na de update van de schermen niet allemaal opnieuw getoetst.

## Oordeel

Nee, nog niet klaar om aan de eigenaar te laten zien.
Het begin (registreren, eerste klus, bajes, geld) zit goed in elkaar en leest prettig, ook in Dag.
Maar wat hij meteen ziet, is stuk: zijn personage draagt op elke pagina iets anders en gekochte kleding verschijnt nergens.
Roulette en baccarat lopen na één ronde vast, en herladen of weglopen tijdens een klus laat je zonder uitleg in de steek.
Eerst: kleding (1), tafelspellen (2), herladen en weglopen (3, 5), dan de tegenstrijdige uitslagteksten (4) en Mo (9).
