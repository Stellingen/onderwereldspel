# Speeltest eenvoud (P1), 19 december

Tester P1, laatste blik voor de eigenaar. Tak `werk/revamp` zoals hij vandaag op schijf staat, eigen server op poort 3831 met
een lege database `ow_p1` (OW_TEST=0, gewone tijden). Eén Playwright-browser, telefoon 390 × 844 met aanraking, thema Nacht;
aan het eind kort 1440 × 900. Schermafdrukken in `/home/claude/klad/p1/shots/` (genummerd), tellingen in
`/home/claude/klad/p1/meting.tsv`, console en mislukte verzoeken in `/home/claude/klad/p1/console.log`.

Ernst: **blokkerend** (de eigenaar loopt vast of haakt af), **storend** (hij merkt het en het irriteert), **klein**.

## Bevindingen (op volgorde van spelen)

### 1. Begin: van site tot eerste klus (goed)
- Scherm: landing, registreren, herstelcode, Wie ben jij?, Start. Tikken van site tot Start: 9 (1 Speel gratis, 5 formulier,
  1 Account aanmaken, 1 Ik heb hem bewaard, 1 Zo ga ik de straat op). Start is rustig: rangblok, Klus nu, verder niets.
  11 getallen in beeld (HUD 3, rangblok 2, kaart 3 plus wat tekst). `006-p07-start-nieuw.png`. Dit is echt beter dan het
  oude spel en beter dan de vorige versie.

### 2. Landing: knop Inloggen afgekapt in de kop (klein) [hersteld (ondertitel pas vanaf 420 px)] **bevestigd** (16:25, nieuwe context zonder cache: "Inloggen" heel, `102-q01-landing.png`)
- Scherm: landing, 390 breed. De kop toont "Inlog..." naast Speel gratis. Verwacht: "Inloggen" heel, of alleen een icoon.
  `000-p01-landing.png`.

### 3. Wie ben jij?: vrouwennaam bij een mannelijk personage (klein) [hersteld (alleen jongensnamen)] **bevestigd** (nieuwe speler kreeg "Yusuf de Mus")
- Het spel stelt de straatnaam "Stille Romy" voor bij een man met baard. Romy is een meisjesnaam; de eigenaar ziet die naam
  daarna overal ("Goedemiddag, Stille Romy."). Verwacht: alleen namen die bij het (mannelijke) personage passen.
  `004-p05-na-herstel.png`, `006-p07-start-nieuw.png`.

### 4. Start: "3 nieuwe klussen tot € 81" springt naar "tot € 228" (storend) [hersteld (altijd de gewone buit, springt niet meer)] **bevestigd** ("tot € 65" voor en na de eerste klus, `104-q03-start-na-snel.png`)
- Op Start na registreren: "Dan krijg je 3 nieuwe klussen tot € 81". Na één klus staat er "tot € 228". Terwijl de huidige
  klus Bedelen al "€ 175 hoogste buit" toont. Eerst lijkt de volgende rang minder op te leveren dan bedelen, daarna
  verandert het getal zonder reden. Verwacht: één vast getal dat hoger is dan wat je nu verdient.
  `006-p07-start-nieuw.png`, `011-p12-na-verder-1.png`.

### 5. Eerste klus mislukt: dubbele melding en een dagdoel na één klus (klein) [hersteld (geen dagdoelmelding in de zachte start); de toast onderin niet gevonden] **bevestigd** (geen dagdoelmelding tijdens de eerste vijf; de eerste kwam na klus 6; geen dubbele toast te zien)
- Eerste klus met Speel, gesprek verprutst (8 van 100). Uitslag "MISLUKT, 2 XP" op de kaart, goed. Maar tijdens het spel kwam
  al een toast "Dagdoel gehaald. Probeer een klus die je nog nooit hebt gedaan" en de bel kreeg een 1. Het herontwerp zegt:
  dagdoelen pas na vijf klussen, bel pas bij een echte melding. Ook staat onderin nog een toast met dezelfde tekst als de
  banner ("Mislukt, 2 XP"), half achter de tabbalk. `010-p11-gesprek-uitslag.png`, `011-p12-na-verder-1.png`.

### 6. Speel tegen Snel: goed spelen levert minder op dan niets doen (storend) [hersteld (buit ± 6% rond de verwachting: Snel laag, perfect altijd boven Snel, regel "Perfect gespeeld")] **bevestigd** (perfect gesprek € 141 met "Perfect gespeeld, dus meer buit dan met Snel.", Snel € 127)
- Klus 2 met Snel: 1 tik, direct "GELUKT, € 129 ERBIJ, 7 XP" (`013-p14-snel-1.png`). Klus 3 met Speel, gesprek 100 van 100:
  "SCHONE KLUS, € 119 ERBIJ, 6 XP" (`015-p16-banner-speel.png`). Een perfect spel geeft dus minder geld en minder XP dan op
  Snel drukken. De kans stijgt wel (61% zonder spel), maar dat zie je niet; wat je ziet is het getal. Verwacht: goed spelen
  geeft zichtbaar meer (meer buit of een bonusregel "Perfect: + € 40"), anders voelt de minigame als straf.
- Ritme: Snel = 1 tik, uitslag in 1 s. Speel = 2 tikken buiten het spel (Speel, Verder) plus 3 in het spel, 12,5 s van tik
  tot banner. Wachttijd 15 s. Dat is het oude ritme, goed.

### 7. Klus nu: draaiend icoon over de tekst "Weer over" (klein) [hersteld (kern/morph hield aria-busy vast)] **bevestigd** (geen draaiend rondje meer over "Weer over", `104-q03-start-na-snel.png`)
- Na de uitslag staat een laadrondje midden in "Weer over 0:10", over de spatie heen. `015-p16-banner-speel.png`.
  Banner "SCHONE KLUS, € 119 ERBIJ, 6 XP" breekt over twee regels en de pagina wordt 2 px hoger dan het scherm.

### 8. Speel doet niets meer na een paar klussen: knop blijft draaien tot je herlaadt (blokkerend) [hersteld (zelfde oorzaak als 7: de vastgehouden aria-busy liet kern/actie.js de tik negeren)] **bevestigd** (na de herstart 7 plus 2 klussen met Speel achter elkaar, ook dezelfde kaart twee keer: elk spel startte)
- Scherm: Misdaden. Wat ik deed: vijf klussen achter elkaar (Speel, Snel, Speel, Speel Zakkenrollen, Speel Zakkenrollen), na de
  vijfde Verder, 15 s gewacht, dan Speel op Zakkenrollen. Wat er gebeurde: de knop Speel krijgt een draaiend rondje
  (`aria-busy="true"`) en blijft zo. Er gaat geen `POST /api/klus/start` naar de server (serverlog en netwerk leeg, 8 s
  geluisterd), geen spel, geen melding. Een tweede poging later: zelfde. Snel op een andere kaart werkt wel. Pas na
  herladen start Speel weer. `021-p22-speel-hangt.png`, `022-p23-snel-na-hang.png`.
- Verwacht: na een tik op Speel binnen een seconde het spel, of een melding waarom niet. De eigenaar denkt hier dat het spel
  kapot is. Vermoeden: de rij in `straat-klussen.js` (`doe` en `voer`) of het opruimen na de vijfde klus (zachte start
  voorbij, `verwerk`) laat iets hangen; het gebeurde precies na de klus met "Je eerste 5 klussen kon je niet worden
  opgepakt. Vanaf nu wel."

### 9. Buit zakt na vijf klussen van € 175 naar € 40 zonder uitleg (storend) [hersteld (de regel na klus 5 noemt de beginnersbuit)] **bevestigd** ("Je eerste 5 klussen hadden beginnersbuit en geen cel. Vanaf nu is de buit gewoon ...", `105-q04-klus5.png`)
- Scherm: Misdaden en Start. Tot klus 5 staat bij elke Groentje-klus "€ 175 hoogste buit" en krijg je € 119 tot € 129. Daarna
  staat er bij dezelfde klussen "€ 40 hoogste buit" en krijg je € 20 tot € 29. Er staat nergens dat de eerste klussen een
  bonus hadden. De eerste indruk is dus: het spel geeft steeds minder. Verwacht: een regel bij de omslag ("Je
  beginnersbonus is op, vanaf nu verdien je het zelf") of een geleidelijke daling. `016-p17-misdaden.png`,
  `021-p22-speel-hangt.png`.

### 10. Gepakt en de keuze: werkt, helder (goed), met twee kleine punten [hersteld door F1: de zin onder BAJES mag over twee regels (kopbeeld.css), past nu heel op 390 px; advocaat in het keuzeblad blijft zoals hij is (de bajes heeft hem)] [deels hersteld (Mo-strook "Wegrennen of meegaan?", bajeskop korter, advocaat zegt advocaat, "Je bent vrij"); advocaat in het keuzeblad niet] **deels bevestigd**: Mo-strook en "De advocaat heeft je vrij gekregen" goed; de bajeskop kapt nog steeds af ("Hoe lang nog en wat je intus...", `112-q11-bajes.png`) **nog niet goed**
- Klus 8 (Zakkenrollen) mislukt: banner "GEPAKT! WEGKOMEN?" met knop "Kies nu", blad met "Rennen, 18 tot 48% kans" en
  "Meegaan". Rennen is een echte scène met agenten met zaklampen achter je personage (`026-p27-rennen-uitleg.png`).
  Verloren, dus "TOCH GEPAKT, 2 MINUTEN CEL, De politie nam € 27 van je contant in beslag". De tab Misdaden wordt "Bajes
  1:28". De bajes zelf is helder, personage achter tralies (`029-p30-bajes.png`). Advocaat € 30 met zwart geld: één tik, vrij.
- Klein: in het keuzeblad staat geen advocaat, alleen in de bajes. De opdracht noemt drie keuzes (vluchten, advocaat,
  meegaan); de speler ziet er twee.
- Klein: de Mo-balk zegt "Kies: wegrennen of meegaan de politie wacht" (leesteken ontbreekt, afgekapt op "wa...").
  De kop van de bajes kapt af: "Je zit vast. Hier zie je hoe la...". `025-p26-staat.png`, `029-p30-bajes.png`.
- Klein: na "Via een advocaat" staat er "Borg betaald" en "Je straf zit erop". Het was geen borg en de straf zat er niet op.

### 11. Jij: raster werkt, één rare regel (klein) [hersteld ("Alleen je eigen kleren")] **bevestigd** (tegel zegt nu "1 stuk aan" bij Pieter)
- Jij toont bovenaan het personage groot met rang, daaronder tegels per groep (Misdaden oranje, Leven turquoise, Macht goud)
  met een regel stand, en "Straks open" voor Trainen, Casino en Bank. In één blik zie je het hele spel. 12 getallen in beeld.
  `038-p39-jij.png`. Goed.
- Klein: de tegel Uitrusting zegt "Nog niets aan" terwijl het personage ernaast een T-shirt en spijkerbroek draagt. Beter:
  "Alleen je eigen kleren" of "Nog niets gekocht".

### 12. Uitrusting in de cel: kopen mag, aantrekken niet, terwijl de bajes zegt dat het kan (storend) [hersteld door F1: aantrekken mag in de cel (server en bajes gelijk: "Kleding kopen en aantrekken."); pijltjes ter hoogte van de benen; winkelnaam "Schapenstraat" heel; plakvak zie 25] [deels hersteld (bajes zegt "aantrekken als je vrij bent", vak plakt alleen tijdens passen); icoon, pijltjes, tab, Contant/Bank niet] **bevestigd** voor de bajestekst ("Bekijken en kopen. Aantrekken als je vrij bent."); plakvak: zie 25, **nog niet goed**
- Scherm: Uitrusting, terwijl ik 2 minuten vastzat. Pet gekocht voor € 200 (`041-p42-item.png`, passen met inzoomen op het
  hoofd: mooi). Daarna "Aantrekken": melding "In de cel draag je wat je krijgt." (`043-p44-aangetrokken.png`). Maar de
  bajes zegt onder "Wat je intussen kunt doen": "Uitrusting: Je kleding bekijken en wisselen." Verwacht: of het kan, of de
  bajes zegt "bekijken en kopen, aantrekken als je vrij bent" en de knop Aantrekken staat in de cel niet als hoofdknop.
- Klein: na het kopen verandert het plaatje van de pet in de winkellijst in een algemeen hoedje-icoon. `042-p43-gekocht.png`.
- Storend: bij scrollen door de winkels blijft het personagevak plakken en vult ±400 van de 844 px; van de winkel zie je
  dan één rij. `040-p41-winkels.png`. Verwacht: het vak krimpt bij scrollen of scrolt mee.
- Klein: de pijltjes om te draaien liggen over de handen van het personage. De winkeltab "Schapenstra..." is afgekapt.
  De keuze "Contant / Bank" staat bij kopen terwijl de bank voor een Groentje nog dicht is.

### 13. Doelen: geld ophalen en je ziet het niet (storend), bedragen kloppen niet (storend) [hersteld door F1: Doelen 1.430 px in plaats van 4.900 (grote kop, drie dagdoelen als regels, één regel per contract met uitklappen, de rest achter één knop); bedragen van de server zijn wat ophalen uitbetaalt (rang van het moment van halen, weekplafond, XP-daggrens); ophalen geeft de feestbanner "OPGEHAALD: € 338 OP JE BANK"] [deels hersteld (toast zegt "op je bank", eigen ophaalmeldingen niet in de bel); bedragen en lengte van Doelen niet] **deels bevestigd** (toast "Opgehaald: € 200 op je bank"); lengte van Doelen niet nagekeken als hersteld
- Scherm: Jij › Doelen. Drie dagdoelen klaar, "Ophalen" getikt. De rang ging omhoog (goed, zie 14), maar het contante geld
  in de HUD bleef € 414. Het geld (3 × € 200 plus € 400 bonus = € 1.000) ging naar de bank, die voor een Straatschoffie
  volgens Jij nog "vanaf Loopjongen" is. Je tikt dus op Ophalen en er gebeurt niets met je geld. Pas wie op het bedrag in de
  HUD tikt, ziet een Bank met € 1.000 en gesloten knoppen Storten en Opnemen (`048-p49-hud-geld.png`).
  Verwacht: het bedrag telt zichtbaar op (in de HUD of als "€ 1.000 naar je bank" in de toast), en een bank die je al ziet
  is niet tegelijk "straks open".
- Bedragen springen: vóór ophalen stond er per doel "€ 260, 45 XP" en "Alle drie: € 520"; na ophalen "€ 200, 40 XP" en de
  toast zegt "Extra € 400". `046-p47-doelen-alles.png`, `047-p48-doelen-klaar.png`.
- Storend: Doelen is 5.150 px hoog met dagdoelen, focus, weekplafond ("hooguit € 13.650 per week"), contracten van vijf
  personen, vaste klant en vrije dagen. Dat is precies de rommel waar de eigenaar over viel. De kop is ook een sfeerbeeld
  met "Doelen" in gewone letters, niet de grote kop in kapitalen van de andere schermen. `044-p45-doelen.png`.
- Klein: de bel loopt op tot 8 met alleen doelmeldingen.

### 14. Rang omhoog: echt een feestmoment (goed), slotjes kloppen niet (klein) [hersteld (vinkje)] **bevestigd** (vinkjes bij Training, Kliniek, Kluis thuis, `115-q14-rang-vinkje.png`)
- Straatschoffie: volledig scherm met stralen, "NIEUWE RANG STRAATSCHOFFIE" groot, personage staand, "DIT KRIJG JE NU" met
  drie nieuwe klussen en hun buit. `045-p46-doelen-na.png`. Dit is wat het oude spel had. Goed.
- Klein: Training, Kliniek en Kluis thuis staan met een gesloten slotje, terwijl je ze nu juist krijgt. Verwacht: open slot
  of vinkje.
- Klein: hij kwam midden op de pagina Doelen, terwijl ik in de cel zat; het personage draagt de net gekochte pet niet
  (die mocht in de cel niet aan, zie 12).

### 15. Tweede rang (Loopjongen) en Start daarna: goed [klein hersteld door F1: de tabbalk volgt alleen je rang, geen tab die komt en gaat op de bankpagina]
- Na 18 klussen met Snel (1 tik per klus, ±1 s ertussen omdat er zes kaarten zijn) kwam Loopjongen: zelfde feestscherm, nu
  met de pet op, drie nieuwe klussen en Eerste zaken, Ome Kees, Dealen, Familie, Sparen, Casino (18+). `053-p53-rang-loopjongen.png`.
  Start daarna: rangblok, "Doelen 3/3" als chip, Klus nu, Klaar voor je met "Een trainingsplek is vrij". 16 getallen in
  beeld, alles op één scherm. `054-p54-start-loopjongen.png`. Dit is het scherm dat de eigenaar wilde.
- Klein: de tabbalk wisselt van 4 naar 5 tabs al vóór Loopjongen, maar alleen zolang je op de bankpagina staat (via een tik
  op je geld in de HUD). Daarna weer 4. Tabs die komen en gaan voelen als een fout.

### 16. Trainen: helder, één ding klopt niet (klein) [deels hersteld (pauzeregel "Pauze: de knop bovenin")] **bevestigd** (uitleg zegt "Pauze: de knop bovenin", `116-q15-uitleg.png`)
- Trainen opent vanuit Klaar voor je, één tik op "Train 10 min", plek loopt. Oefenen is een getekende bokszaal met je eigen
  personage en een trainer. `056-p55-trainen.png`, `058-p57-oefenen.png`.
- Klein: Behendigheid oefen je door op een stootkussen te slaan; dat past bij Kracht, niet bij Behendigheid.
- Klein: de uitleg van Oefenen zegt "Spatie, Enter of tik: slaan / Escape of P: pauze", de andere spellen zeggen op de
  telefoon "Tik: ... / De knop Pauze: pauze". "De knop Pauze: pauze" is zelf ook stroef; beter: "Pauze: tik rechtsboven".
- Klein: de kop van Trainen snijdt het personage rechts af (half buiten beeld, voeten weg).

### 17. Bank: saldo en knoppen bovenaan (goed), maar "Storten" is niet wat je denkt (storend) [hersteld door F1: knoppen heten Sparen en Terug naar betaal; met contant geld één regel "Je € x contant zet je niet zomaar op de bank: dat gaat via witwassen." met knop Witwassen]
- Bank toont groot "Totaal bij de bank € 1.000" met Storten en Opnemen. `060-p59-bank.png`. Goed.
- Storend: Storten betekent hier "van je betaalrekening naar je spaarrekening". Je contante geld (€ 639) kun je niet storten;
  de kop zegt "Zwart geld komt hier alleen via witwassen." Wie van het oude spel komt, tikt Storten om zijn contant weg te
  zetten en krijgt iets anders. Verwacht: de knop heet "Sparen", of Storten legt uit dat contant eerst wit moet en brengt je
  met één tik naar Witwassen. `061-p60-storten.png`.
- Klein: Bezit en Witwassen staan als tabs naast Bank voor een Loopjongen. Bezit toont zaken van € 33.800 terwijl een klus
  € 30 oplevert, 4.434 px lang. Het herontwerp zei: pas tonen vanaf hun rang.

### 18. Drie bedragen voor je geld: HUD € 639, Bank € 1.000, Casino € 1.139 (storend) [hersteld (regel onder het speelsaldo)] **bevestigd** ("Contant € 614 en betaalrekening € 500" onder het speelsaldo)
- Op hetzelfde moment: HUD € 639 (contant), Bank "Totaal bij de bank € 1.000" (betaal € 500 plus spaar € 500), Casino
  "Speelsaldo € 1.139" (contant plus betaal). Drie getallen, drie definities, nergens uitgelegd.
  `060-p59-bank.png`, `066-p65-lobby.png`. Verwacht: één regel onder het speelsaldo ("contant € 639 + bank € 500").

### 19. Casino: rustig en het werkt (goed), twee kleine punten [deels hersteld ("Populair" tot je iets speelde)] **bevestigd** voor "Jouw spellen" (toont nu wat Pieter echt speelde: Blackjack, Visdief eerst)
- Eerste keer een welkomstpagina met drie regels en "Naar binnen" (`065-p64-casino.png`), daarna de lobby met covers.
  Visdief: zes draaien, winlijnen duidelijk, saldo telt mee (`069-p67-visdief-gespeeld.png`). Blackjack: vijf handen, knoppen
  groot, je eigen personage als "Jij" aan tafel (`072-p70-bj-beurt.png`, `074-p72-bj-uitslag.png`).
- Klein: "Jouw spellen" toont vier spellen terwijl ik er nog geen had gespeeld. Beter "Populair" tot je iets speelde.
- Klein: de croupier Mirella heeft een leeg donker rondje als portret.
- Klein: in Visdief kon de inzet niet boven € 2 met € 1.139 saldo, zonder uitleg waarom (+ grijs).

### 20. Als Loopjongen zit je meer in de cel dan dat je speelt (storend) [hersteld door F1: pakkans × 0,3 tot en met rang 3, oplopend tot × 1 op rang 8; vier sterren maakt een mislukte klus pas vanaf rang 4 oplopend (rang 8: altijd) raak, want na ±30 klussen stond de hitte al op 87; cel tot en met rang 3 hooguit 2 minuten, ook na een mislukte vlucht, daarna +2,5 min per rang. Een tank Snel op rang 0 tot 3: 1 cel per 18 tot 27 klussen (was 1 per 7 tot 11), gemiddeld 1,5 min; sim --streng groen]
- Scherm: Misdaden, Loopjongen, ±35 klussen met Snel tot de energie op was. Kans zonder spel 38 tot 50%, gezocht liep op
  naar 3 van 5. Ik werd 5 keer opgepakt, soms zonder keuzeblad ("GEPAKT, 2 MINUTEN CEL" direct op de kaart, of 3 minuten),
  en bij Autokraak is meegaan 5 minuten cel en een mislukte vlucht 8 minuten (`078-p76-energie-op.png`). Elke keer advocaat
  betaald om door te kunnen. Het ritme wordt: 4 tot 8 klussen, cel, bajes, advocaat, terug. Dat zijn 3 extra tikken en twee
  schermwissels per cel. Verwacht (oude maat): de cel is een uitzondering die spanning geeft, niet elke paar minuten.
  Voorstel: de kans zonder spel als Loopjongen rond 50 tot 55%, en een mislukte Snel vaker "mislukt" dan "gepakt".
- Klein: na de rang blijven de slottegels "Sjacheraar: nog 747 XP" staan terwijl de XP al opliep (pas na herladen goed).

### 21. Energie op: helder (goed)
- "Je energie is op. Genoeg voor een klus over 0:56." met een knop Bijkomen bovenaan Misdaden, en per kaart "Energie over
  1:16". `078-p76-energie-op.png`. Tank 180 was in ±45 klussen leeg (±12 minuten spelen, cel meegeteld).

### 22. Rennen: ik kreeg met de knoppen geen enkele ronde raak (onzeker, graag nakijken) [nagekeken en hersteld door F1: met aanraking op de knoppen (ook in de echte vlucht vanuit Misdaden) 5 van 5 raak bij 350, 500, 600 en 800 ms na het teken; de invoer reageert direct. Wel fout: 5 van 5 raak gaf toch "Gepakt" (kans 18 tot 48%). Nu beslist je spel: kans van de kans vooraf bij Snel naar 88% bij goed spelen, niets doen 5%]
- Twee vluchten, beide 0 van 5 en dus "Gepakt". Ik tikte de knop die de gele pil bovenin noemde (Spring, Buk, Wijk uit),
  één keer meteen toen de pil verscheen en één keer 0,45 s later. Volgens `gedeeld/mg/rennen.js` telt een beweging vóór het
  teken niet. Als de pil al verschijnt vóórdat de hindernis "in beeld" telt, dan leert het spel je precies het verkeerde
  moment. Ik kan niet uitsluiten dat het aan mijn tikmoment ligt; graag met de hand nakijken. `077-p75-rennen-zelf.png`.

### 23. Kapper: met een pet op zie je je nieuwe haar niet (storend) [hersteld (pet af in het voorbeeld, "Nieuwe look", "Tot morgen ...")] **bevestigd** (pet af in het voorbeeld, "Tot morgen 13:56", `110-q09-kapper-boven.png`)
- Scherm: Jij › Uiterlijk › Kapper (Kapsalon De Schaar). Ik droeg de gekochte pet. Haar op "Krullen" gezet: het voorbeeld
  blijft de pet tonen, je ziet geen verschil. `082-p80-kapper.png`, `083-p81-kapper-gekozen.png`. Verwacht: bij de kapper
  gaat de hoofddeksel af in het voorbeeld (zoals een echte kapper).
- Klein: na "Zo wil ik het" zegt de toast "Je haar zit weer goed", terwijl ik juist iets nieuws koos. Beter: "Nieuwe look".
- Klein: "Tot 13:56 is alles gratis." zonder dag; om 16:20 leest dat als verlopen. Beter "Tot morgen 13:56".

### 8 (nagekeken na de herstart, 16:15)
- Zeven klussen achter elkaar met Speel (verschillende kaarten, ook dezelfde kaart twee keer): elke keer ging
  `POST /api/klus/start` binnen een seconde de deur uit en startte het spel. Het hangen kwam niet terug. Ik weet niet of
  dat door een herstel komt of omdat de omstandigheden anders waren (herladen pagina); laat staan tot I3 de oorzaak noemt.
- I3: oorzaak gevonden en hersteld. De kaart zette `aria-busy` in zijn html terwijl hij bezig was; kern/morph.js liet
  `aria-busy` altijd staan op een knoop die bleef (bedoeld voor de actielaag). Werd de knop via een nieuwe knoop bezig
  getekend (na wisselen van pagina tijdens een klus), dan bleef `aria-busy` er na afloop op, en kern/actie.js negeert een tik
  op een knop met `aria-busy`. Nu houdt morph `aria-busy` alleen vast zolang de actielaag de knop bezig houdt. Hersteld.

### 24. Gevorderde speler (Onderbaas, € 30 mln contant, € 250 mln bank, in de database gezet) [hersteld door F1: "hoogste buit" rekent met de kleding die je aan hebt (ook binnen 60 s) en de zachte start, en zonder klusnummer met de beginnersbuit erbij; Start en rangmoment nemen het getal van de server; Klus nu is de best betalende klus van je eigen rang die nu kan, Mo's bedelen alleen voor een nieuwe speler op rang 0; test in klus.test.js]
- Start: "ONDERBAAS" groot, "Totaal vermogen € 280.000.000" groot in groen, Klus nu, Klaar voor je. Dit voelt als "kijk wat
  ik ben", zoals het oude dashboard. `086-p84-baas-start.png`. Goed.
- Storend: de allereerste Klus nu voor deze Onderbaas was "Bedelen bij Centraal, € 175". Na een paar klussen kiest hij wel
  een Onderbaas-klus (`097-p95-desk-start.png`). Verwacht: altijd de beste klus van je eigen rang.
- Misdaden: zes kaarten (eigen rang en de rang eronder) plus "Oudere klussen (45)" achter één tik. Rustig. `087-p85-baas-misdaden.png`.
- Storend: "hoogste buit" klopt niet. Vóór spelen stond bij alle drie Onderbaas-klussen "€ 11.678"; daarna 10.062, 5.967
  en 12.870. "De kluis van het casino" toonde "€ 4.563 hoogste buit" en gaf "GELUKT, € 5.531 ERBIJ". Een getal dat
  "hoogste" heet en dan overschreden wordt, maakt alle getallen ongeloofwaardig. `088-p86-baas-na-snel.png`.
- Klein: "De FIOD let op je: +3" en "zaken rij 6" (Start) zijn jargon zonder uitleg.
- Klein: na een klus van € 5.531 blijft de HUD "€ 30 mln" zeggen; de winst is alleen in het knipperende "+€ 5.531" te zien.
- Bank: groot saldo met Storten, Opnemen, Vastzetten, Beleggen bovenaan (`089-p87-baas-bank.png`). Goed. Opnemen staat
  grijs met € 250 mln op de betaalrekening (omdat de spaarrekening leeg is): zie 17, dezelfde verwarring.
- Klein: de waarschuwing "Op 20 december om 05:00 gaat er € 1.140.675 vermogensbelasting van je bank" komt als eerste
  bericht voor een nieuwe gevorderde speler; schrikt, maar is wel duidelijk.
- Uitrusting, Lindenstraat: kasjmier trui en vilten hoed gekocht en aangetrokken; het personage staat er geloofwaardig bij.
  `096-p94-baas-aangekleed.png`.
- Klein: in Lange Markt met filter "Top" staat "Hier heb je nog niets voor." voor een Onderbaas met € 30 mln. Het klopt
  (die winkel verkoopt geen topstukken), maar de zin zegt iets anders. Beter: "Topstukken vind je in de Lindenstraat."

### 25. Uitrusting: personagevak zakt weg en valt over de winkeltabs (storend) [hersteld door F1: oorzaak was `inset-block-start` op het vak met `position: relative` (schoof het omlaag over de tabs); het vak plakt alleen tijdens passen en zetMaat meet de vaste onderkant van HUD en strook]
- Na kopen en aantrekken, terug naar boven gescrold: onder de kop "UITRUSTING" staat 120 px leeg, het vak met het
  personage begint pas op 297 px en ligt over de rij winkeltabs (Lange Markt, Schapenstra..., Lindenstraat steken eronder
  uit). `096-p94-baas-aangekleed.png`. Zelfde plakgedrag als in 12.

### 26. Computer 1440 × 900: rustig en overzichtelijk (goed)
- Start: rangblok links, Klus nu en Klaar voor je rechts, HUD met contant en bank apart. 20 getallen. `097-p95-desk-start.png`.
- Misdaden: zes kaarten in twee rijen van drie, alles op één scherm, 33 getallen (boven de richtwaarde van 20 uit het
  herontwerp, maar leesbaar). `098-p96-desk-misdaden.png`. Jij en Bank: `099-p97-desk-jij.png`, `100-p98-desk-bank.png`.

### 27. De allereerste klus kan met Snel mislukken (storend) [hersteld door F1: klus 1 heeft kans 100 (ook Snel), alleen niets doen in het spel faalt; buit uit het beginnersbereik; klus 2 tot 5 gewoon, zonder cel; test in klus.test.js en regels.test.js]
- Nieuwe speler Kees (na de herstellingen), eerste tik ooit op Snel: "MISLUKT, 2 XP", € 0. `104-q03-start-na-snel.png`.
  De oude maat was: eerste klus = groot geld in een banner. Bij 61% kans mislukt dit bij vier op de tien nieuwe spelers als
  allereerste ervaring. Verwacht: de eerste klus lukt altijd (de zachte start mag de uitslag van klus 1 vastzetten).

## Getallen (telefoon 390 × 844)

| Wat | Gemeten |
|---|---|
| Tikken van site tot Start | 9 (waarvan 5 in het formulier) |
| Tikken per klus | Snel 1; Speel 2 buiten het spel (Speel, Verder) plus de invoer van het spel; uitleg alleen de eerste keer (+1) |
| Tijd van tik tot banner | Snel 1,1 tot 1,4 s; Speel 9 tot 18 s (gesprek 9,4 en 12,5 s) |
| Tijd tussen klussen | 15 s per kaart; met 3 kaarten ±5 s, met 6 kaarten ±1 s (Snel-reeks: 0,6 tot 1,9 s tussen tikken) |
| Klussen tot rang 2 en 3 | Straatschoffie na ±20 klussen (via dagdoelen), Loopjongen na ±40 |
| Cel als Loopjongen | 5 keer in ±45 klussen, 1 tot 8 minuten |
| Getallen in beeld | Start 11 (nieuw), 16 (Loopjongen), 14 (Onderbaas); Misdaden 15 tot 17; Bank 16 en 17; Jij 12; Doelen 31 tot 38; computer Start 20, Misdaden 33 |
| Console | geen fouten van het spel; één 409 bij Aantrekken in de cel (verwacht), verder alleen Canvas-waarschuwingen door mijn eigen meetscript |

## Oordeel P1

Het nieuwe klikspel is nu op de punten waar de eigenaar over viel beter dan het oude: Start is één scherm met rang, klus en
wat klaarstaat, een klus is 1 tik (Snel) of 2 tikken plus spel, de banner staat op de kaart, de rang komt als feestscherm met
wat je krijgt, Jij is de kaart van het hele spel, en het personage staat overal geloofwaardig (kast, rangscherm, gesprek,
bajes, blackjack). Wat nog rommelig voelt: Doelen (5.000 px), de cel die als Loopjongen te vaak komt, een eerste klus die kan
mislukken, het plakkende personagevak in Uitrusting en "hoogste buit" die niet klopt.

Akkoord voor livegang: **ja, onder voorwaarde** dat eerst 27 (eerste klus altijd raak) en 24 ("hoogste buit" mag nooit
overschreden worden) hersteld zijn. 20, 25, 13 (lengte Doelen), 17 en 22 mogen na livegang, maar vóór de eigenaar lang speelt.

## Hertest 17:40

Verse database `ow_p1h`, server 3831 opnieuw gestart (17:37), nieuwe speler Henk_P1h, telefoon 390 × 844, van registreren tot
Loopjongen (±55 klussen, vooral Snel, 6 met Speel). Schermafdrukken `118-h01` tot en met `132-h16` in `/home/claude/klad/p1/shots/`.

| Punt | Uitslag |
|---|---|
| 27 eerste klus altijd raak | **bevestigd**: kaart toonde "100% kans", Snel gaf "JE EERSTE BUIT, € 122 ERBIJ, 7 XP" (`118-h01-eerste-klus.png`) |
| 24 hoogste buit nooit overschreden | **bevestigd**: 12 gelukte klussen tegen het getal op de kaart: 28, 28, 26, 26, 27, 28, 29, 26 bij "€ 34"; 36, 38, 35 bij "€ 46"; 50 bij "€ 65". Nooit erboven |
| 20 cel | **deels bevestigd**: eerste cel pas na ±37 klussen, elke keer hooguit 2 minuten. Maar zodra gezocht op 4 of 5 van 5 staat ("klopjacht", na ±35 klussen al bereikt) komt de cel weer om de ±5 klussen (3 keer in de laatste 20). Zie nieuw punt 28 |
| 22 Rennen | **bevestigd**: knop getikt 0,45 s na het teken, 100 van 100, "ONTKOMEN, WEL WAT MEER HITTE" (`120-h03-rennen.png`) |
| 6 perfect boven Snel | **niet opnieuw gemeten**: een gesprek heeft nu 4 rondes en mijn meetscript speelde er 3, dus "Mislukt". Om 16:30 wel bevestigd (€ 141 tegen € 127) |
| 12 aantrekken in de cel | **bevestigd**: in de cel pet gekocht en aangetrokken, bajes zegt "Kleding kopen en aantrekken." |
| 25 personagevak | **bevestigd**: vak staat direct onder de kop, plakt niet bij scrollen door de winkel (`126-h09-uitrusting-na.png`, `125-h08-pet-in-cel.png`) |
| 12 icoon en tabnaam | "Schapenstraat" heel: **bevestigd**. Het plaatje van een gekocht stuk en ook van nog niet gekochte stukken in "Altijd te koop" (pet, mondkapje) is een algemeen icoon: **nog niet goed** (klein) |
| 13 Doelen | **bevestigd**: 1.537 px, grote kop "DOELEN", drie dagdoelen met "Ophalen € 200", banner "OPGEHAALD: € 200 OP JE BANK" (`127-h10-doelen.png`, `128-h11-doelen-ophalen.png`). Nieuw klein punt: de doeltekst staat in een smalle kolom van 4 tot 6 regels ("Haal 2 / keer / Perfect / bij een / klus, ...") omdat de knop te veel breedte neemt |
| 17 Bank | **bevestigd**: "Sparen" en "Terug naar betaal", en "Je € 641 contant zet je niet zomaar op de bank: dat gaat via witwassen." met knop Witwassen (`131-h15-bank.png`) |
| 10 kop bajes | **bevestigd**: "Hoe lang nog en wat je intussen kunt doen." heel op twee regels (`123-h06-bajes.png`) |
| 15 tabbalk | **bevestigd**: als Straatschoffie 4 tabs, Geld pas bij Loopjongen |

Nieuw:

### 28. Na ±35 klussen staat gezocht op 5 van 5 en mislukt bijna alles (storend) [hersteld door F1: op rang 0 tot 3 halve hitte per klus, klussen brengen je niet boven drie sterren en hitte kost hooguit 10 punten kans, oplopend tot de volle regels op rang 8 (tabel in overleg F1); tik op de sterren geeft wat de hitte nu doet en hoe hij zakt, met Train intussen en Onderduiken; Misdaden zegt bij vier sterren hoe lang het afkoelen duurt; dagdoeltekst over de volle breedte]
- Henk, Straatschoffie, alleen Snel: na ±35 klussen "Gezocht, 5 van 5: klopjacht". De kans op de kaarten zakte van ±55% naar
  36 tot 46%; daarna 10 van 11 klussen "MISLUKT, 1 XP" op rij, en elke ±5 klussen een cel van 2 minuten. Nergens staat hoe je
  de hitte omlaag krijgt (alleen borg en advocaat noemen "hitte zakt met 20"). Voor een nieuwe speler voelt dit als
  "het spel is kapot". Verwacht: de HUD of Misdaden zegt bij 4 en 5 sterren één regel als "Je bent te heet: wacht even,
  of koop je vrij" met de tijd tot de hitte zakt, of de hitte loopt bij Snel minder hard op. `121-h04-staat.png`, `129-h13.png`.

Oordeel na hertest: alle blokkerende en de voorwaardelijke punten (27, 24) zijn bevestigd hersteld. **Akkoord voor livegang**,
met 28 als eerste punt na livegang (vóór de eigenaar lang speelt); 13-kolom en de iconen zijn klein.

## Slotblik

Verse database `ow_p1s`, server 3831 (19:40 UTC). Nieuwe speler Sjaak_P1s plus drie Onderbazen met € 30 mln contant en
€ 250 mln bank (Gratis_P1s, Vip_P1s, Hr_P1s, rang en lid in de database gezet). Schermafdrukken vanaf `133-s00` in
`/home/claude/klad/p1/shots/`.

### S1. Lettertype Big Shoulders: koppen en knoppen staan goed (goed)
- Start, Misdaden, rangmoment, Gesprek: koppen en hoofdknoppen in Big Shoulders kapitalen, lopende tekst gewoon. Geen
  schreefletter meer gezien. "GROENTJE" en "STRAATSCHOFFIE" ogen nu als het oude spel. `135-s02-start.png`,
  `140-s07-misdaden.png`, `141-s08-rang.png`.
- Klein: klusnamen staan nu ook in kapitalen ("ZAKKENROLLEN OP HET DAMPLEIN", twee regels). [hersteld door I4: de naam op de kluskaart staat in Schibsted 600 in gewone letters (straat.css `.kk__naam`); koppen en knoppen blijven Big Shoulders; tegels in Jij stonden al in gewone letters] Bij lange namen voelt dat
  schreeuwerig; de oude kaarten hadden de naam in gewone letters. Overweeg klusnamen in gewone letters, alleen de kop in kapitalen.

### S2. Gesprek: figuren op schaal (goed)
- Jij en de gesprekspartner staan even groot aan de bar. `137-s04-gesprek.png`. Eerste klus met Speel: "JE EERSTE BUIT, € 140".

### S3. Uitkijken: titel afgekapt (storend)
- [hersteld door I4: onder 480 px toont de balk "2/5" (voorgelezen blijft "Ronde 2 van 5") en de titel staat in 22 px, zo nodig over twee regels, nooit afgekapt; gemeten in Big Shoulders 900: Uitkijken 85 px, Parkeergarage 135 px, Valse aanrijding twee regels (mg-kern.js, mg-stijl.js)]
- De titelbalk toont "UITKIJK..." naast "Ronde 2 van 5", Geluid en Pauze. Big Shoulders is breder dan het oude lettertype;
  de balk heeft geen ruimte. `144-s11-uitkijken-2.png`. Verwacht: titel heel (kleiner of de rondeteller korter, "2/5").
- Klein: je eigen figuur rechtsonder staat half onder de balk "Iemand te zien? Kies die plek".

### S4. Rangmoment, Doelen, Start, Misdaden in het nieuwe lettertype (goed)
- Rangmoment "STRAATSCHOFFIE" groot in Big Shoulders, personage staand, vinkjes. `141-s08-rang.png`. Doelen kort, tekst
  van een dagdoel nu op volle breedte. `145-s12-doelen.png`. Klein: "Ophalen € 200" naast "Per doel € 260 en 45 XP".
- Hoogste buit nooit overschreden in ±25 klussen (25 tot 28 bij € 34).

### S5. "Hoogste buit" afgekapt bij leden: "€ 12.3..." (storend)
- [hersteld door I4: de drie getallen op de kluskaart zijn zo breed als hun getal, de buit krijgt de ruimte, geen afkapping meer; vanaf € 1 mln de korte vorm van geld.js (straat.css `.kk__feiten`); de klusnaam in gewone letters neemt minder plek]
- VIP en High roller, Misdaden: het buitbedrag op de kaart toont "€ 12.3..." en het VIP-label duwt de klusnaam naar twee
  regels ("DE / VRIJHAVENKLUIS"). `161-s27-vip-banner.png`. Het getal waar het lid voor betaalt is juist het afgekapte.
- Banner "JE EERSTE BUIT, € 9.427 ERBIJ (VIP +20%)" en "(HIGH ROLLER +40%)": duidelijk, goed.

### S6. Casino: voelt weer als een casino (goed), maar "Tot € 50.000" klopt niet (storend)
- Lobby met grote banners (Suikerbaron lolly met hoed, Visdief vis met prijskaartje), labels Bonus kopen, Ante, Tot € 50.000,
  casinokaart bovenaan. `147-s15-lobby.png`, `171-s34-desk-lobby.png`. Suikerbaron met ante (knop wordt groen, "Aan · € 125")
  en bonus kopen (één bevestiging, 10 gratis spins, kauwgomballen ×2 tot ×6, € 3.736 terug) werkt. `150-s17-suiker-ante.png`,
  `153-s20-bonus.png`. Visdief met ante werkt. Blackjack: croupier Mirella heeft nu een gezicht, "JE WINT € 500". `158-s25-bj-uitslag.png`.
- De kaart stijgt zichtbaar: "nog € 25.000 tot Brons", na draaien en een bonus "nog € 13.861". Goed.
- [hersteld door I4: de hoogste inzet per draai volgt de rang, € 50 op Groentje tot € 5.000 op Peetvader in ronde bedragen (Onderbaas € 2.500), de kaart tilt dat tot € 50.000 (Zwart), het hoogste geldt; VIP × 1,2 en High roller × 1,4 (Onderbaas € 3.000 en € 3.500), nooit boven € 50.000; de hoogste inzet is altijd te kiezen, ook als hij tussen twee treden van de ladder valt. Brons vanaf € 10.000 ingezet bij de slots (±200 draaien van € 50 op rang 0). Banner: "Jouw max € 2.500" (je eigen grens gaat voor); het kaartblad zegt dat Zwart tot € 50.000 gaat. Kaart telt gewogen met het huisvoordeel, winst per draai hooguit € 25 mln. casino-data.js `RANG_DRAAI`, `limieten`, `treden`]
- Storend: een Onderbaas met € 280 mln kan op Suikerbaron hooguit **€ 100** per draai (VIP € 200, High roller € 250,
  Visdief € 50). Op elke banner staat "Tot € 50.000". Om Brons te halen moet je ±200 keer draaien. Het oude spel liet
  € 10 tot € 50.000 direct uit de lijst kiezen. De eigenaar vroeg precies om dit terug. Verwacht: de inzet volgens rang ligt
  voor een Onderbaas al in de duizenden, en "Tot € 50.000" staat er alleen als het met de kaart echt kan.
- [hersteld door I4: zie hierboven, de grens is nu precies × 1,2 en × 1,4]
- Storend: Lidmaatschap belooft "Inzetgrens in het casino 40% hoger" voor High roller; in het spel is VIP 100% hoger
  (€ 200 tegen € 100) en High roller 150% (€ 250). De lijn 100/120/140 is in het casino niet te zien.
- [hersteld door I4: geen tabelcijfers meer op het speelsaldo en de kaartregel (lobby.css, kern.css)]
- Klein: het speelsaldo "€ 280.000.000" staat in een letter met wijde punten ("€ 280 . 000 . 000"), anders dan alle andere
  bedragen. `147-s15-lobby.png`. "Draai" is de enige hoofdknop die niet in kapitalen staat.

### S7. Lidmaatschap: de lijn snap je in één blik (goed), de pagina is te lang (storend)
- "DE KAART" met Gratis 100%, VIP 120%, High roller 140%, wachttijd per klus (15 / 12,5 / 10,7 s) en energie per uur. Dat
  is precies wat de eigenaar vroeg. `168-s32-lid.png`. Op Misdaden staat bij elke klus "VIP +20%" of "High roller +40%".
- [hersteld door I4: bovenaan je stand, de lijn (100 / 120 / 140%) met één knop of stand per maat, het codeveld; de drie maten, de geruststelling, Gelijk voor iedereen en Alles naast elkaar staan achter één uitklapper "Meer". Getest: dicht hooguit 1.600 px op 390]
- Storend: de pagina is 4.510 px. Na de tabel komen dezelfde drie maten nog eens als kaarten (met "S", "M", "L" als
  etiket, wat nergens uitgelegd wordt), dan vier blokken uitleg, een codeveld, een lijst "Gelijk voor iedereen" en "Alles
  naast elkaar". `169-s32b-lid-vol.png`. Verwacht: tabel, één knop per maat, de rest achter "Meer".
- [hersteld door I4: `/game/jij/lidmaatschap` stuurt door naar `/game/jij/lid` (server 301 en in de router)]
- Klein: `/game/jij/lidmaatschap` geeft "Deze pagina bestaat niet (meer)"; de pagina zit op `/game/jij/lid`.

### S8. Uitkijken: zie S3. Verhoor niet gespeeld
- Verhoor zit achter de cel; in deze 30 minuten niet in de cel beland met de gevorderde accounts. Niet nagekeken.

### Slotblik, hertest 21:10 (verse database `ow_p1t`, server 3831 opnieuw gestart, 390 × 844)
- **S6 bevestigd.** Onderbaas op Suikerbaron, hoogste inzet en het label "Jouw max" in de lobby: gratis € 2.500, VIP € 3.000,
  High roller € 3.500 (precies 120% en 140%). Blackjack: € 25.000 / € 30.000 / € 35.000. Brons na 4 draaien op max
  (€ 10.000 ingezet). `174` tot `186-t-*.png`. Klein, nieuw: na Brons zegt de kaart "Brons: Tot € 250 per draai" terwijl je
  € 3.500 per draai zet; dat leest als een verlaging. Beter: "Brons: tot € 3.500 per draai" (het hoogste van rang en kaart).
- **S5 deels.** Bedragen staan heel ("€ 14.441", geen afgekapte bedragen gevonden), namen in gewone letters: **bevestigd**.
  Maar met het label "High roller +40%" ernaast breken lange klusnamen nu midden in een woord: "Een gemeentel / ijke
  aanbeste / ding", "De vrijhavenk / luis". `184-t-Hr-klussen.png`. **Nog niet goed** (storend): label onder de naam zetten,
  of de naam laten afbreken tussen woorden (`overflow-wrap: normal` met `hyphens`).
- **S3 bevestigd.** Rondeteller is nu "1/3"; titels Nakijken, Meekijken, Volgen, Kluis kraken, Overval, Hacken en Sluipen staan
  heel (gemeten: geen overloop). `187` tot `193-t-mg-*.png`. Uitkijken zelf zat niet in deze klussen, maar gebruikt dezelfde balk.
- **S7 bevestigd.** Lidmaatschap is 2.146 px (was 4.510): eigen lid, de tabel 100/120/140, code, "Meer". `195-t-lid-vol.png`.
  `/game/jij/lidmaatschap` brengt je nu naar de pagina. Klein: het rondje "Dit heb je nu, tot maandag 18 januari 2027, 21:08"
  staat in een smalle kolom van 7 regels.

Definitief oordeel P1: **akkoord voor livegang**, op voorwaarde dat het afbreken midden in klusnamen (S5) eerst hersteld is;
dat is een kleine CSS-wijziging maar staat op het scherm dat de eigenaar het meest ziet.
- [hersteld door I4, 21:45] Klusnamen breken alleen op spaties (`.kk__naam` overflow-wrap normal, hyphens manual, min-content);
  het lidlabel staat op een eigen regel als de naam de ruimte nodig heeft. Nagemeten met de langste namen van rang 0 en 16,
  Gratis en High roller, op 390 en 320: geen woord gebroken, geen bedrag afgekapt (klad/i4/kijk).
- [hersteld door I4] Kaart: de regel noemt de grens die echt geldt (je hoogste inzet bij de slots, rang, kaart en lid); een
  niveau onder je rang zegt "je rang geeft al meer". De trap schaalt met je rang: elk niveau kost minstens 100 draaien op de
  inzet die het jou geeft (Onderbaas: Brons € 250.000, Zwart € 120 mln; rang 0: Brons € 25.000). De kaart gaat nooit omlaag.
- [hersteld door I4] "Dit heb je nu" staat op Lidmaatschap over de volle breedte, één regel. Het codeveld en "Gelijk voor
  iedereen" staan nu ook achter Meer: dicht 1.553 px (Gratis) en 1.669 px (High roller met proefknop) op 390.
- [hersteld door I4] Minigametitels op 320: de titel gaat voor, een lange stand ("Meekijken", "Onthouden") wordt korter; alle
  35 titels heel op 390 en 320 (gemeten).
