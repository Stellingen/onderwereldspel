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

### 2. Landing: knop Inloggen afgekapt in de kop (klein)
- Scherm: landing, 390 breed. De kop toont "Inlog..." naast Speel gratis. Verwacht: "Inloggen" heel, of alleen een icoon.
  `000-p01-landing.png`.

### 3. Wie ben jij?: vrouwennaam bij een mannelijk personage (klein)
- Het spel stelt de straatnaam "Stille Romy" voor bij een man met baard. Romy is een meisjesnaam; de eigenaar ziet die naam
  daarna overal ("Goedemiddag, Stille Romy."). Verwacht: alleen namen die bij het (mannelijke) personage passen.
  `004-p05-na-herstel.png`, `006-p07-start-nieuw.png`.

### 4. Start: "3 nieuwe klussen tot € 81" springt naar "tot € 228" (storend)
- Op Start na registreren: "Dan krijg je 3 nieuwe klussen tot € 81". Na één klus staat er "tot € 228". Terwijl de huidige
  klus Bedelen al "€ 175 hoogste buit" toont. Eerst lijkt de volgende rang minder op te leveren dan bedelen, daarna
  verandert het getal zonder reden. Verwacht: één vast getal dat hoger is dan wat je nu verdient.
  `006-p07-start-nieuw.png`, `011-p12-na-verder-1.png`.

### 5. Eerste klus mislukt: dubbele melding en een dagdoel na één klus (klein)
- Eerste klus met Speel, gesprek verprutst (8 van 100). Uitslag "MISLUKT, 2 XP" op de kaart, goed. Maar tijdens het spel kwam
  al een toast "Dagdoel gehaald. Probeer een klus die je nog nooit hebt gedaan" en de bel kreeg een 1. Het herontwerp zegt:
  dagdoelen pas na vijf klussen, bel pas bij een echte melding. Ook staat onderin nog een toast met dezelfde tekst als de
  banner ("Mislukt, 2 XP"), half achter de tabbalk. `010-p11-gesprek-uitslag.png`, `011-p12-na-verder-1.png`.

### 6. Speel tegen Snel: goed spelen levert minder op dan niets doen (storend)
- Klus 2 met Snel: 1 tik, direct "GELUKT, € 129 ERBIJ, 7 XP" (`013-p14-snel-1.png`). Klus 3 met Speel, gesprek 100 van 100:
  "SCHONE KLUS, € 119 ERBIJ, 6 XP" (`015-p16-banner-speel.png`). Een perfect spel geeft dus minder geld en minder XP dan op
  Snel drukken. De kans stijgt wel (61% zonder spel), maar dat zie je niet; wat je ziet is het getal. Verwacht: goed spelen
  geeft zichtbaar meer (meer buit of een bonusregel "Perfect: + € 40"), anders voelt de minigame als straf.
- Ritme: Snel = 1 tik, uitslag in 1 s. Speel = 2 tikken buiten het spel (Speel, Verder) plus 3 in het spel, 12,5 s van tik
  tot banner. Wachttijd 15 s. Dat is het oude ritme, goed.

### 7. Klus nu: draaiend icoon over de tekst "Weer over" (klein)
- Na de uitslag staat een laadrondje midden in "Weer over 0:10", over de spatie heen. `015-p16-banner-speel.png`.
  Banner "SCHONE KLUS, € 119 ERBIJ, 6 XP" breekt over twee regels en de pagina wordt 2 px hoger dan het scherm.

### 8. Speel doet niets meer na een paar klussen: knop blijft draaien tot je herlaadt (blokkerend)
- Scherm: Misdaden. Wat ik deed: vijf klussen achter elkaar (Speel, Snel, Speel, Speel Zakkenrollen, Speel Zakkenrollen), na de
  vijfde Verder, 15 s gewacht, dan Speel op Zakkenrollen. Wat er gebeurde: de knop Speel krijgt een draaiend rondje
  (`aria-busy="true"`) en blijft zo. Er gaat geen `POST /api/klus/start` naar de server (serverlog en netwerk leeg, 8 s
  geluisterd), geen spel, geen melding. Een tweede poging later: zelfde. Snel op een andere kaart werkt wel. Pas na
  herladen start Speel weer. `021-p22-speel-hangt.png`, `022-p23-snel-na-hang.png`.
- Verwacht: na een tik op Speel binnen een seconde het spel, of een melding waarom niet. De eigenaar denkt hier dat het spel
  kapot is. Vermoeden: de rij in `straat-klussen.js` (`doe` en `voer`) of het opruimen na de vijfde klus (zachte start
  voorbij, `verwerk`) laat iets hangen; het gebeurde precies na de klus met "Je eerste 5 klussen kon je niet worden
  opgepakt. Vanaf nu wel."

### 9. Buit zakt na vijf klussen van € 175 naar € 40 zonder uitleg (storend)
- Scherm: Misdaden en Start. Tot klus 5 staat bij elke Groentje-klus "€ 175 hoogste buit" en krijg je € 119 tot € 129. Daarna
  staat er bij dezelfde klussen "€ 40 hoogste buit" en krijg je € 20 tot € 29. Er staat nergens dat de eerste klussen een
  bonus hadden. De eerste indruk is dus: het spel geeft steeds minder. Verwacht: een regel bij de omslag ("Je
  beginnersbonus is op, vanaf nu verdien je het zelf") of een geleidelijke daling. `016-p17-misdaden.png`,
  `021-p22-speel-hangt.png`.

### 10. Gepakt en de keuze: werkt, helder (goed), met twee kleine punten
- Klus 8 (Zakkenrollen) mislukt: banner "GEPAKT! WEGKOMEN?" met knop "Kies nu", blad met "Rennen, 18 tot 48% kans" en
  "Meegaan". Rennen is een echte scène met agenten met zaklampen achter je personage (`026-p27-rennen-uitleg.png`).
  Verloren, dus "TOCH GEPAKT, 2 MINUTEN CEL, De politie nam € 27 van je contant in beslag". De tab Misdaden wordt "Bajes
  1:28". De bajes zelf is helder, personage achter tralies (`029-p30-bajes.png`). Advocaat € 30 met zwart geld: één tik, vrij.
- Klein: in het keuzeblad staat geen advocaat, alleen in de bajes. De opdracht noemt drie keuzes (vluchten, advocaat,
  meegaan); de speler ziet er twee.
- Klein: de Mo-balk zegt "Kies: wegrennen of meegaan de politie wacht" (leesteken ontbreekt, afgekapt op "wa...").
  De kop van de bajes kapt af: "Je zit vast. Hier zie je hoe la...". `025-p26-staat.png`, `029-p30-bajes.png`.
- Klein: na "Via een advocaat" staat er "Borg betaald" en "Je straf zit erop". Het was geen borg en de straf zat er niet op.

### 11. Jij: raster werkt, één rare regel (klein)
- Jij toont bovenaan het personage groot met rang, daaronder tegels per groep (Misdaden oranje, Leven turquoise, Macht goud)
  met een regel stand, en "Straks open" voor Trainen, Casino en Bank. In één blik zie je het hele spel. 12 getallen in beeld.
  `038-p39-jij.png`. Goed.
- Klein: de tegel Uitrusting zegt "Nog niets aan" terwijl het personage ernaast een T-shirt en spijkerbroek draagt. Beter:
  "Alleen je eigen kleren" of "Nog niets gekocht".

### 12. Uitrusting in de cel: kopen mag, aantrekken niet, terwijl de bajes zegt dat het kan (storend)
- Scherm: Uitrusting, terwijl ik 2 minuten vastzat. Pet gekocht voor € 200 (`041-p42-item.png`, passen met inzoomen op het
  hoofd: mooi). Daarna "Aantrekken": melding "In de cel draag je wat je krijgt." (`043-p44-aangetrokken.png`). Maar de
  bajes zegt onder "Wat je intussen kunt doen": "Uitrusting: Je kleding bekijken en wisselen." Verwacht: of het kan, of de
  bajes zegt "bekijken en kopen, aantrekken als je vrij bent" en de knop Aantrekken staat in de cel niet als hoofdknop.
- Klein: na het kopen verandert het plaatje van de pet in de winkellijst in een algemeen hoedje-icoon. `042-p43-gekocht.png`.
- Storend: bij scrollen door de winkels blijft het personagevak plakken en vult ±400 van de 844 px; van de winkel zie je
  dan één rij. `040-p41-winkels.png`. Verwacht: het vak krimpt bij scrollen of scrolt mee.
- Klein: de pijltjes om te draaien liggen over de handen van het personage. De winkeltab "Schapenstra..." is afgekapt.
  De keuze "Contant / Bank" staat bij kopen terwijl de bank voor een Groentje nog dicht is.

### 13. Doelen: geld ophalen en je ziet het niet (storend), bedragen kloppen niet (storend)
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

### 14. Rang omhoog: echt een feestmoment (goed), slotjes kloppen niet (klein)
- Straatschoffie: volledig scherm met stralen, "NIEUWE RANG STRAATSCHOFFIE" groot, personage staand, "DIT KRIJG JE NU" met
  drie nieuwe klussen en hun buit. `045-p46-doelen-na.png`. Dit is wat het oude spel had. Goed.
- Klein: Training, Kliniek en Kluis thuis staan met een gesloten slotje, terwijl je ze nu juist krijgt. Verwacht: open slot
  of vinkje.
- Klein: hij kwam midden op de pagina Doelen, terwijl ik in de cel zat; het personage draagt de net gekochte pet niet
  (die mocht in de cel niet aan, zie 12).

### 15. Tweede rang (Loopjongen) en Start daarna: goed
- Na 18 klussen met Snel (1 tik per klus, ±1 s ertussen omdat er zes kaarten zijn) kwam Loopjongen: zelfde feestscherm, nu
  met de pet op, drie nieuwe klussen en Eerste zaken, Ome Kees, Dealen, Familie, Sparen, Casino (18+). `053-p53-rang-loopjongen.png`.
  Start daarna: rangblok, "Doelen 3/3" als chip, Klus nu, Klaar voor je met "Een trainingsplek is vrij". 16 getallen in
  beeld, alles op één scherm. `054-p54-start-loopjongen.png`. Dit is het scherm dat de eigenaar wilde.
- Klein: de tabbalk wisselt van 4 naar 5 tabs al vóór Loopjongen, maar alleen zolang je op de bankpagina staat (via een tik
  op je geld in de HUD). Daarna weer 4. Tabs die komen en gaan voelen als een fout.

### 16. Trainen: helder, één ding klopt niet (klein)
- Trainen opent vanuit Klaar voor je, één tik op "Train 10 min", plek loopt. Oefenen is een getekende bokszaal met je eigen
  personage en een trainer. `056-p55-trainen.png`, `058-p57-oefenen.png`.
- Klein: Behendigheid oefen je door op een stootkussen te slaan; dat past bij Kracht, niet bij Behendigheid.
- Klein: de uitleg van Oefenen zegt "Spatie, Enter of tik: slaan / Escape of P: pauze", de andere spellen zeggen op de
  telefoon "Tik: ... / De knop Pauze: pauze". "De knop Pauze: pauze" is zelf ook stroef; beter: "Pauze: tik rechtsboven".
- Klein: de kop van Trainen snijdt het personage rechts af (half buiten beeld, voeten weg).

### 17. Bank: saldo en knoppen bovenaan (goed), maar "Storten" is niet wat je denkt (storend)
- Bank toont groot "Totaal bij de bank € 1.000" met Storten en Opnemen. `060-p59-bank.png`. Goed.
- Storend: Storten betekent hier "van je betaalrekening naar je spaarrekening". Je contante geld (€ 639) kun je niet storten;
  de kop zegt "Zwart geld komt hier alleen via witwassen." Wie van het oude spel komt, tikt Storten om zijn contant weg te
  zetten en krijgt iets anders. Verwacht: de knop heet "Sparen", of Storten legt uit dat contant eerst wit moet en brengt je
  met één tik naar Witwassen. `061-p60-storten.png`.
- Klein: Bezit en Witwassen staan als tabs naast Bank voor een Loopjongen. Bezit toont zaken van € 33.800 terwijl een klus
  € 30 oplevert, 4.434 px lang. Het herontwerp zei: pas tonen vanaf hun rang.

### 18. Drie bedragen voor je geld: HUD € 639, Bank € 1.000, Casino € 1.139 (storend)
- Op hetzelfde moment: HUD € 639 (contant), Bank "Totaal bij de bank € 1.000" (betaal € 500 plus spaar € 500), Casino
  "Speelsaldo € 1.139" (contant plus betaal). Drie getallen, drie definities, nergens uitgelegd.
  `060-p59-bank.png`, `066-p65-lobby.png`. Verwacht: één regel onder het speelsaldo ("contant € 639 + bank € 500").

### 19. Casino: rustig en het werkt (goed), twee kleine punten
- Eerste keer een welkomstpagina met drie regels en "Naar binnen" (`065-p64-casino.png`), daarna de lobby met covers.
  Visdief: zes draaien, winlijnen duidelijk, saldo telt mee (`069-p67-visdief-gespeeld.png`). Blackjack: vijf handen, knoppen
  groot, je eigen personage als "Jij" aan tafel (`072-p70-bj-beurt.png`, `074-p72-bj-uitslag.png`).
- Klein: "Jouw spellen" toont vier spellen terwijl ik er nog geen had gespeeld. Beter "Populair" tot je iets speelde.
- Klein: de croupier Mirella heeft een leeg donker rondje als portret.
- Klein: in Visdief kon de inzet niet boven € 2 met € 1.139 saldo, zonder uitleg waarom (+ grijs).

