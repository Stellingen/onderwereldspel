# Speeltest hertest (T2)

Stand: 18 december, 19:40 tot ongeveer 23:30 (op de nep-klok van mijn server liep het tot zaterdag 19 december in de ochtend).

## Opzet

- Eigen server op 3530 (`OW_TEST=1`, `OW_TEST_KLOK=1`, `OW_DEV=0`, `OW_BETAAL=nep`), database `ow_t2`, code van tak
  werk/revamp zoals die om 19:39 op schijf stond (de server is daarna niet herstart). Playwright (Chromium) op 390 × 844
  met aanraking (tikken via `touchscreen`, krassen met echte vingerbewegingen) en op 1440 × 900 en 1024 × 768 met
  toetsenbord en muis. Schermafdrukken in `/home/claude/klad/t2/shots/` (hieronder `shots/`).
- Aan de code van het spel is niets veranderd.
- Wat ik zelf aan de stand heb gedraaid (zodat het niet voor een fout wordt aangezien):
  - de klok van de server in stappen vooruit gezet (wachttijden, witwassen, training, kas, voorbereiding huurmoord);
  - account 1 (Tessa_T2, nieuwe speler op de telefoon): XP op 246 en later 992 gezet (rang 2 en 3), € 3.000 wit en
    € 3.000 zwart erbij en later € 40.000 wit voor de eerste zaak, één keer het ziekenhuis in de database gezet;
  - drie accounts met een script aangemaakt (registreren via de API, daarna in de database): T2_Gratis (Soldaat,
    € 80.100 zwart), T2_Vip (VIP, Rechterhand, € 30 mln zwart, € 250 mln bank), T2_Hr (High roller, Peetvader,
    € 420 mln zwart, € 5 mld bank), alle drie 40 dagen oud met 30 oude klussen, zodat de zachte start voorbij is;
  - in testmodus draait de takenplanner niet. Voor de beurs en de ranglijst heb ik `markt-tik` en `ranglijst` met de hand
    op mijn database gedraaid. Rente, vermogensbelasting, oorlog en kas van de familie heb ik dus niet zien lopen;
  - halverwege kwam er een nieuwe migratie (063, van een ander) in de map; mijn server gaf toen 503 op `/api/gezond`
    tot ik die migratie op `ow_t2` draaide. De speler merkte er niets van.
- Minigames: de tik of toets ging steeds echt via aanraking of toetsenbord. Om het juiste moment te kiezen las ik de
  stand van het spel (`MG.huidig.staat()`, alleen lezen) en tikte ik met een menselijke reactietijd (ongeveer 200 tot 300
  ms na een teken, of met een paar tientallen ms speling rond het doel). Het spel zelf heb ik niet bediend via de testhaak.

## 1. Hertest van de vorige verslagen

### Speeltest mobiel (21 punten)

| # | Punt | Stand | Wat ik zag |
|---|---|---|---|
| 1 | Personage draagt overal iets anders | opgelost | Bodywarmer en kersttrui gekocht en aangetrokken: Uitrusting, Start, Klussen en minigames tonen hetzelfde (`shots/043-vergelijk-bodywarmer.png`, `shots/051-vergelijk-trui.png`). Wel: zodra je iets aantrekt wordt de grijze broek van persoon 3 een spijkerbroek, en de kast zegt "Verkopen voor € 0". |
| 2 | Roulette en baccarat lopen vast | opgelost | Roulette 10 rondes, baccarat 10 rondes, ook met Verdubbelen en een andere inzet. Saldo klopt met de database (€ 2.455 na beide). |
| 3 | Herladen in een minigame: klus stil kwijt, terugknop doet niets | opgelost | Herladen: "Je ging weg midden in het spel. De klus is afgerond alsof je het spel opgaf." Terugknop: venster "Weglopen?" met Doorgaan en Weglopen (`shots/028-na-herladen-in-spel.png`, `shots/029-terugknop-in-spel.png`). |
| 4 | "Dat ging mis" boven "Gelukt", niets doen geeft meer buit | deels | De tegenstrijdige kop zag ik niet meer. Maar niets doen bij Grijpen (0 van 100) gaf € 38, Sluipen met 3 van 4 raak (38 van 100) gaf € 37; pas bij 84 van 100 (€ 60) voel je verschil (`shots/022-grijpen-uitslag.png`, `shots/026-sluipen-uitslag.png`). |
| 5 | Weglopen bij "Gepakt! Wegkomen?" zet je in een limbo | opgelost | Na sluiten zegt de balk "Kies: wegrennen of meegaan, de politie wacht" en Start "De politie heeft je nog vast"; een tik op de balk opent het vluchtblad weer (`shots/106-start-na-wegklikken.png`, `shots/107-vlucht-terug.png`). |
| 6 | Meegaan scheelt niets | opgelost | Telefoon: blad 6 min, meegaan 5, vlucht mislukt 7 (database 425 s). HR: blad 23, meegaan 19 (database 1.110 s), mislukt 29. Plankgas wordt nu alleen genoemd als je een auto hebt. |
| 7 | Kopen kan pas vanaf Loopjongen, zie je niet | deels | "Kopen vanaf Loopjongen" met slotje staat nu in het blad en bij de prijs. Het passpaneel schuift nog over de bovenste rij van de lijst (`shots/047-kersttrui-passen.png`). |
| 8 | Direct ontslag grijs zonder reden | opgelost | Knop werkt (€ 1.318, van de bank). Er staat niet bij dat het van je bank gaat. |
| 9 | Mo houdt na drie opdrachten op | opgelost | Mo gaat door: kluis, spaarrekening, familie, casino, eerste zaak. Zie wel nieuw punt 4. |
| 10 | "Mail me als het kan" zonder e-mailadres | opgelost | Nu: "Zet eerst een e-mailadres bij Mijn account". |
| 11 | Bedragen kloppen een euro niet | deels | Klusbuit (€ 38,45 → € 38 overal), Kees (€ 282,93 → € 282) en dealen kloppen. Kleine verschillen blijven: baantje "€ 729" voor 4 × € 182, bank na ontslag € 1.247 waar € 1.248 verwacht, dealen "ongeveer € 132" en daarna € 131. |
| 12 | "Klusjes" | opgelost | Doelen zeggen "klussen" en "diensten van je baantje". |
| 13 | Kans zakt van 90 naar 75 zonder uitleg | deels | Uitgelegd: "Je eerste vijf klussen had je extra kans" en "Tot je tiende klus geen boete en geen cel". Het blad toont nog drie getallen: groot "Kans 60%", "met het spel 45 tot 75%" en "Snel doen: 54% kans". |
| 14 | Grote tekst breekt de groet | opgelost | Groet goed. Nieuw: in de kop staat "bank € 1…" afgekapt (`shots/127-groot-vgl.png`). |
| 15 | Foutpagina zonder opmaak en zonder weg terug | niet | Niet live gezien (de database viel niet weg). In `server/mw/fouten.js` krijgt alleen 404 een link; de 500-pagina heeft alleen "Kenmerk". De inline stijl van die pagina heeft een andere hash dan de enige hash in de CSP-kop, dus vermoedelijk nog steeds zonder opmaak. De 404 van de site is wel netjes. |
| 16 | Markthandelaar kiezen als Groentje | niet | Kaart zegt "Deze speelstijl gaat open vanaf Loopjongen", tik geeft "Je bent nu Markthandelaar. Dat telt vanaf nu mee bij je klussen." |
| 17 | Meldingen lopen vol met elke klus | niet | Na ±25 klussen "9+", elke klus een melding, "Nieuwe rang: Straatschoffie" zit ertussen (`shots/032-meldingen.png`). |
| 18 | Families in Utrecht/Amsterdam/Rotterdam, lid worden zonder vraag, spelfout | opgelost | Stadsdelen Werfstad, Grachtenring, Maasoever; venster "Lid worden van De Nieuwe Garde? Daarna kun je een week niet wisselen"; een slag kan nu ook in de voorbereiding, de spelfout zag ik niet meer (`shots/063-lid-worden.png`). |
| 19 | Klusblad en lijst noemen andere buit | opgelost | Lijst en blad € 23 tot € 84; Start, lijst en blad bij HR ook gelijk. |
| 20 | Toetsuitleg op een telefoon | niet | Elke uitleg toont nog "Spatie, Enter of tik", "Escape of P: pauze", onderin "Toets 1, 2 of 3", roulette "Enter: een fiche. M: alle inzetten", Rennen "↑ of spatie" op de knoppen (`shots/010-eerste-klus-uitleg.png`, `shots/145-rennen.png`). |
| 21 | Kleine dingen | deels | Opgelost: "Terug in 16 dagen", "Vanaf Sjacheraar", Kees-tijd (21:11 voor en na), inloggen na uitloggen gaat naar Start, geen 409 op `/api/spel/bewaar` gezien, deposito-tekst. Nog: "Precies" boven elke kies-knop bij achtergronden, hitte "+8,5", "-10 gezondheid" met streepje, "VERLOREN" over je eigen kaarten bij blackjack, "Alleen echte spelers" boven "Rivalen: computer", tik op een vak bij Mijnenveld start meteen een ronde van € 1, "Bedelen bij Centraal" speelt in een kroeg, spaarrente "ongeveer € 0". Niet nagelopen: intro over de ramen op Start, Start halverwege na tab, stadspagina. |

### Speeltest desktop (16 punten)

| # | Punt | Stand | Wat ik zag |
|---|---|---|---|
| 1 | Drie tijden voor één arrestatie, reden "op de vlucht" | opgelost | Blad 23, meegaan 19, vlucht mislukt 29, database 1.110 s; reden na meegaan "Gepakt bij De kroonjuwelen", na een vlucht "Op de vlucht gepakt". |
| 2 | 5% van al je contant in beslag | deels | Bij klussen begrensd en vooraf genoemd ("neemt de politie ook € 547.500 van je contant"). Bij een mislukte huurmoord niet: "In beslag genomen: € 20.993.854" (zie nieuw punt 1). |
| 3 | XP zonder extra XP | opgelost | "+158 XP, Waarvan 32 XP door je extra XP"; database 126 + 32. Drie keer nagerekend. |
| 4 | Grote bedragen op 1024 | opgelost | "€ 5,42 mld", "€ 420 mln", niets loopt uit zijn vak (`shots/202-hr-start-1024.png`). |
| 5 | HUD in twee regels op 1024 | opgelost | Eén regel, 117 px hoog; "Naar de stad" met losse "25 dec". |
| 6 | Late spel: geld zonder bestemming | deels | Statusbezit is er (Speedboot tot Eigen eiland, titel en rand op de ranglijst, lijst Aanzien) en Bezit kondigt de vermogensbelasting vooraf aan ("Morgen om 05:00 gaat er € 29.210.396 van je bank"). Beleggen blijft voor een VIP met € 250 mln op € 10,2 mln steken. |
| 7 | Lidmaatschap: verschil klein en deels onzichtbaar | deels | HR-kaart noemt nu 2 baantjes, limietorders, 90 dagen geldstromen, 30 dagen koersen. Geen HR-label in de kop. Proefweek als VIP zegt iets wat niet klopt (nieuw punt 5). |
| 8 | Familie-eisen pas na de klik, 403 | opgelost | Eisen met je eigen stand op de kaart ("1.000 klussen afgerond · jij 35"), knop "Eerst de eisen hierboven", "Ga zitten" bij een vrije stoel, duel "tegen je eigen Baas". Geen 403 gezien. |
| 9 | Lege vlaktes op 1440 | deels | Ranglijst en casinokaart gevuld. Familie: rechts alleen "De strijd om de stad", daaronder ±800 px leeg (`shots/207-hr-familie-1440.png`). Bezit op 1024 heeft nu een rechterkolom, maar de kop breekt als "Vermogensbelastin / g" (`shots/222-bezit-1024.png`). |
| 10 | Kansen en buit verschillen tussen Start, lijst en blad | opgelost | De haven overnemen: Start, lijst en blad 57% en € 51.100 tot € 182.500. |
| 11 | Huurmoord zonder kans, buit of echte duur | deels | Blad noemt nu "Voorbereiding 39 min" en "basiskans 55%". Geen buitbedrag ("Gelukt: zwart geld en veel XP"), en het genoemde spel klopt niet (nieuw punt 2). |
| 12 | Minigame laadt soms niet (404 op de bundel) | niet getest | Mijn server draaide met `OW_DEV=0`; dit speelt bij herbundelen of uitrollen. |
| 13 | Cijfers ogen gespatieerd | deels | Klusregels en knoppen nu gewone cijfers. In het casino nog "Netto deze sessie −€ 62 , 45" (`.cspel__netto`, tabular-nums; `shots/219-netto-zoom.png`). |
| 14 | Kleinere tekstfouten | deels | Opgelost: dagdoel toont "10 punten ×2", meldknop heet "Melden", smokkel noemt de inleg. Nog: kop "92 procent naar Haal ster 1." bij Peetvader; Jij "31 van 32 XP 97%, Hierna: Loopjongen" terwijl de kop "19 procent naar Loopjongen" zegt; tijden in drie vormen ("1:27", "4 min 40 s", "nog 0:55"); straatnaam "Mila de Fret" voor een mannelijk figuur; meldingen 9+. |
| 15 | Console en verzoeken | opgelost | Geen JavaScript-fouten op alle bezochte pagina's. Geen 409 op `/api/spel/bewaar`, geen 403 bij familie. Wel: 409 op `/api/training/start` bij dubbel tikken, één 409 op `/api/casino/ronde` (Mijnenveld), 401 bij een fout wachtwoord. |
| 16 | Toetsenbord | opgelost | Escape in de pauze hervat nu (aftellen), na een zaak kopen staat de focus op "Verbouwen" van de nieuwe zaak, vensters beginnen op Annuleren. Tab na Beginnen niet opnieuw nagelopen. |

Totaal: van de 37 punten zijn er 20 opgelost, 12 deels, 4 niet en 1 niet getest.

## 2. Nieuwe punten (ernstigste eerst)

1. **Mislukte huurmoord neemt 5% van al je contant, zonder grens en zonder waarschuwing** (server, straat)
   - Waar: Straat › Huurmoord, T2_Hr (€ 420 mln zwart).
   - Wat ik deed: contract De Oude Baas, 40 min vooruit, toegeslagen met Opdracht (5 van 7 raak, 57 van 100).
   - Wat ik zag: "Gepakt! De politie stond al klaar. 35 minuten cel. In beslag genomen: € 20.993.854." Grootboek `beslag`
     −20.993.854,86. Het blad zei alleen "Mislukt: gewond en soms de cel".
   - Verwacht: dezelfde grens als bij klussen (daar € 202.500 tot € 547.500) en vooraf in het blad.
   - `shots/213-hm-na.png`, `shots/211-hm-blad.png`

2. **Huurmoord noemt een ander spel dan je speelt** (straat, minigames)
   - Waar: lijst en blad van elk contract.
   - Wat ik deed: De Oude Baas ("spel: Route") als HR, De Kassier ("Spel: Sluipen") als T2_Gratis.
   - Wat ik zag: beide keren het spel Opdracht (schijf over een rail). De Kassier liep daarna af als "Ontsnapt", een kop
     die elders betekent dat jíj ontsnapte.
   - Verwacht: het spel dat in de lijst staat, of de lijst noemt Opdracht.
   - `shots/211-hm-blad.png`, `shots/152-hm-gratis-na.png`

3. **Deposito: je tikt 3 dagen, het venster staat op 14 dagen** (geld)
   - Waar: Geld › Bank › Deposito's, telefoon, Sjacheraar.
   - Wat ik deed: tik op de rij "3 dagen 0,75%", bedrag € 5.000.
   - Wat ik zag: venster met 14 dagen gekozen ("Je krijgt € 196 rente, op je bank op 2 januari"). Pas na nog een tik op
     3 dagen: "€ 30 rente, 22 december". Wie meteen bevestigt, zet zijn geld 14 dagen vast.
   - Verwacht: de rij die je tikt is gekozen.
   - `shots/120-deposito-blad.png`

4. **Mo vraagt iets wat nog niet kan, en de balk brengt je er niet heen** (kern, jij)
   - Waar: Mo-balk bovenaan, nieuwe speler.
   - Wat ik deed: als Straatschoffie na de eerste training de opdracht "Zet geld in je kluis" gevolgd.
   - Wat ik zag: de kluis kost € 2.000 van je bank, maar geld komt pas op de bank via Ome Kees vanaf Loopjongen. Als
     Straatschoffie kun je de opdracht dus niet doen. Tik op de balk bij "Zet geld in je kluis" en bij "Word lid van een
     familie" brengt je naar Start in plaats van naar de bank of de familie. Daarna "Koop je eerste zaak": de goedkoopste
     kost € 33.800 als je als Loopjongen ±€ 50 per klus haalt. Na het lid worden bleef de balk "Word lid van een familie"
     zeggen tot ik herlaadde.
   - Verwacht: een opdracht die op dat moment kan, en een balk die naar de plek gaat.
   - `shots/044-kluis.png`, `shots/045-geld.png`, `shots/059-familie.png`

5. **Proefweek als VIP: het scherm zegt dat je daarna gratis speelt** (jij)
   - Waar: Jij › Lidmaatschap, T2_Vip (VIP tot 17 januari).
   - Wat ik deed: "Probeer High roller een week" (de kaart zegt: "Je VIP-tijd loopt intussen gewoon door").
   - Wat ik zag: "Je proefweek loopt tot zaterdag 26 december. Daarna speel je gratis verder" en "Daarna VIP van zondag
     17 januari 2027 tot zondag 24 januari 2027". De VIP van 26 december tot 17 januari staat nergens. In `lid_periode`
     staan de VIP tot 17 januari, de proef tot 26 december en een extra VIP-week tot 24 januari: het geheel klopt, de
     tekst niet, en hij spreekt de kaart tegen.
   - `shots/131-vip-proefweek-tekst.png`

6. **Duel om de Baas: 100 van 100, toch 0 van 6 gewonnen, zonder uitleg** (minigames, server)
   - Waar: Jij › Familie › Duel om de Baas, T2_Hr, met het toetsenbord.
   - Wat ik zag: zes keer "precies", eindscherm "Mislukt 100 van 100" en "Je won 0 van 6 rondes". De server schreef in
     `signalen`: "duel: geen mens, reacties 195, 205, 193, 204, 196, 195 ms". Mijn reacties waren te gelijk (mijn
     opzet), dus de afwijzing is te begrijpen. Maar een snelle, gelijkmatige speler krijgt hetzelfde scherm: 100 van 100
     en verloren, zonder één woord waarom. Het duel kan één keer per dag.
   - Verwacht: het eindscherm volgt de server, of zegt dat de rondes niet telden.
   - `shots/209-duel-uitslag.png`

7. **Ranglijst: het podium klopt niet met de lijst** (jij)
   - Waar: Jij › Ranglijst, telefoon (VIP) en 1440 (HR).
   - Wat ik zag: Seizoen: podium 1 Mila de Fret 857 XP, 2 Gladde Rik 0 XP, 3 "Nog vrij"; de lijst eronder: 2 Rocco de Das
     301 XP, 3 Gladde Rik 0 XP. Aanzien: podium 1 Gladde Rik, 2 en 3 "Nog vrij" terwijl de lijst vier spelers heeft.
     De lijst toont seizoens-XP (857), de rivalen ernaast totaal-XP (900.857) zonder dat te zeggen. Tab "Vermo…" is op
     390 afgekapt.
   - `shots/140-ranglijst-seizoen.png`, `shots/139-ranglijst-aanzien.png`, `shots/220-ranglijst-1440.png`

8. **Start en Bank tellen je geld verschillend** (geld, start)
   - Waar: Start › Je geld en Geld › Bank, account 1.
   - Wat ik zag: Start "Alles bij elkaar € 4.000" (contant 1.500, kluis 1.500, bank 1.000) zonder de € 282 op de
     spaarrekening. Bank: bovenin "Wit € 1.000", in het blok eronder "Je witte geld € 1.282".
   - Verwacht: € 4.282 op Start; bovenin de bank ook € 1.282 of een ander label.
   - `shots/060-start-alles-bij-elkaar.png`, `shots/061-bank-totaal.png`

9. **Roulette: tikken vlak na een draai gaan verloren onder het wiel** (casino)
   - Waar: Casino › Roulette, telefoon.
   - Wat ik deed: direct na de uitslag Wissen, fiche 10, getal 17 en Zwart getikt, daarna Draai.
   - Wat ik zag: het grote wiel ligt nog ±3 s over de tafel; Wissen werkte, fiche 10 en getal 17 niet. Gedraaid werd
     € 5 op zwart. Ook: "Op 15 mag maximaal € 2" bij een fiche van € 5 als Loopjongen.
   - Verwacht: het wiel schuift weg zodra je de tafel aanraakt, of de tik telt.
   - `shots/071-roulette-r10.png`, `shots/074-roulette-vgl.png`

10. **Statusbezit: duurder is niet beter** (geld)
    - Kunstwerk (€ 13,3 mln, gouden rand, vanaf Onderbaas) is goedkoper dan Renpaard (€ 15,7 mln, zilveren rand,
      vanaf Capo). Bedragen als "€ 4.659.617" en "€ 584.768.116" ogen als rekenuitkomst, niet als prijs.
    - `shots/095-bezit.png`

11. **Dubbel tikken op een knop onderin een blad opent een andere tab** (kern)
    - Deposito bevestigd met een dubbele tik: één deposito (goed), maar de tweede tik viel op de tab Casino en ik stond
      in het casino. Dezelfde plek onderin hebben Wassen, Vastzetten, Sparen en Lenen.

12. **Werk: tweede baantje van 8 uur kiezen werkt niet, zonder uitleg** (straat)
    - Met 8 van 14 uur al gepland tikte ik "8 uur" voor het tweede baantje; er startte een dienst van 4 uur. Dat er nog
      6 uur over is, staat er niet bij.
    - `shots/129-werk-twee.png`

13. **Hold'em: teksten die je op het verkeerde been zetten** (casino)
    - "Delen € 1 · je hebt € 3 nodig" op een uitgeschakelde knop leest als geldgebrek terwijl ik € 2.400 had (de knop is
      alleen even uit tussen twee handen). Na Passen: "Jij kleur, heer hoog, bank paar boeren. Je krijgt niets terug",
      zonder dat er staat dat je paste. Bij "Jij twee paar, zessen en vieren, bank twee paar, zessen en vieren" kreeg ik
      € 6 terug zonder dat de bijkaart genoemd wordt.
    - `shots/093-holdem-keuze.png`

14. **Kop "Vermogensbelastin / g" breekt midden in het woord op 1024** (geld)
    - `shots/222-bezit-1024.png`

15. **Doelen: "Nog 3 dagen tot 3 dagen: extra XP"** (jij, tekst)

16. **Oefenen: 5 van 5 raak, "gemiddeld 79 ms te vroeg", 50 van 100** (minigames)
    - Ik tikte op het moment zelf. De correctie gaat uit van ±70 ms aanraakvertraging, die de testbrowser niet heeft. Op
      een echte telefoon nameten; als het daar ook zo uitvalt, voelt een goede tik als te vroeg.
    - `shots/036-oefenen-uitslag.png`

17. **Begin voelt hard en traag** (straat, balans)
    - De allereerste klus kan mislukken (bij mij "Weggestuurd, geen buit" met 90% kans en een slordig gesprek). Na vijf
      klussen zakt de kans naar ±65% en mislukten er drie van de vier op rij, 2 XP per mislukte klus. Straatschoffie
      haalde ik na ±21 klussen; daarna heb ik XP in de database gezet. Als Loopjongen haal je ±€ 50 per klus terwijl Mo
      om een zaak van € 33.800 vraagt.
    - `shots/014-eerste-klus-na.png`

18. **Kleine dingen**
    - Site op 390: in de kop staat "Inlog…" afgekapt naast Speel gratis (`shots/001-landing.png`).
    - Wie ben jij: persoon 3 gekozen, naam blijft "Rocco de Das" (de naam bij persoon 1).
    - Blackjack: croupier Mirella is een lege donkere cirkel (`shots/088-blackjack-r10.png`).
    - "+€ 43" bleef minutenlang naast het saldo in de kop staan, ook op andere pagina's.
    - Uitrusting: "Vergeleken met wat je nu draagt: Je draagt hier nu niets" terwijl je een bodywarmer aan hebt.
    - Bajes: "Over 2 minuten kun je weer" en tegelijk "Weer werken over 1:17".
    - Lening: "Terugbetalen voor 7 dagen" (bedoeld: binnen 7 dagen of vóór 26 december).
    - Klussen voor een nieuw account van rang 15: tip "in het begin geen ramp: je wordt hooguit weggestuurd".
    - Pand: Garagebox € 41.600 voor € 224 per dag (186 dagen terugverdienen) naast zaken van 16 dagen.
    - Een perfecte Rennen (7 van 7) geeft hooguit 60% vluchtkans; ik werd toch gepakt (29 min, € 131.250 beslag). Klopt
      met de tekst, maar voelt als straf voor goed spelen.
    - Kopen en borg van grote bedragen zonder vraag (borg € 26.314, zaak € 33.800 bij een rijk account); kluis € 2.000
      zonder vraag. Zaak kopen vraagt alleen bevestiging als het een groot deel van je bank is.

## 3. Wat goed ging

- Registreren, herstelcode, eerste klus binnen een minuut; dubbel tikken maakt één account, één training, één kledingstuk,
  één deposito, één zaak, één inkoop.
- Kleding: wat je koopt en aantrekt zie je overal terug.
- Herladen, terugknop en wegklikken midden in een klus of vlucht: steeds een duidelijke vraag of uitleg.
- Alle elf casinospellen tien rondes (Hold'em 13, rad 1 omdat het één keer per dag is) zonder vastlopers; saldo en
  `casino_ronde` kloppen. Uitstappen bij Hoogvlieger is op de cent; krassen met de vinger werkt.
- Minigames met echte tikken en toetsen, en de server nam de uitslag over (geen "opname geweigerd"): Gesprek, Grijpen,
  Sluipen, Slot, Zagen, Kluis kraken, Route (6 van 6, "Schone klus!"), Rennen (7 van 7), Auto stelen (Pomp, 100 van
  100), Ontsnappen (5 van 5), Opdracht, Slag, Oefenen. Raak is raak.
- Cel, borg, beslag bij klussen, extra XP, witwassen, sparen, dealen, zaken, kas, beurs (kopen en half verkopen, winst
  en verlies op de euro), lening bij Ome Sjors met twee bevestigingen en aflossen, statusbezit, pand met zwart deel:
  bedragen kloppen met het grootboek.
- Familie: eisen op de kaart, bevestiging, stoel, slag in de voorbereiding. Bezit en Start op 1024 netjes.
- Geen JavaScript-fouten in de console.

## 4. Wat ik niet getest heb

- De Pixelstad (dicht tot 25 december) en het verhaal.
- Een familie oprichten: dat bestaat niet (twaalf vaste families). Slag tijdens de oorlogsfase, kas van de familie, wraak
  na een huurmoord.
- Alles wat de takenplanner doet buiten wat ik met de hand draaide: rente om 05:00, vermogensbelasting, dividend,
  memecoins, crypto-witwassen, oorlog.
- Minigames zonder echt goed spel: Uitkijken, Volgen, Overval, Wasserij en Verhoor speelde ik slecht of met een fout in
  mijn opzet; Hacken, Bellen, Alarm, Sorteren, Meekijken, Dealen, Geheugen en Controle niet gespeeld. Plankgas één keer
  met verkeerde invoer.
- Auto met papieren, verbouwen van zaken, pand verkopen, vastgoedprijzen.
- Dag- en nachtthema naast elkaar (alles stond op het thema dat het spel koos), echte telefoonvertraging, de 500-pagina
  live, de bundel-404 van punt 12.

## 5. Oordeel

Nog niet helemaal: de eigenaar kan het begin en het midden spelen zonder zich vaak te ergeren, het grootste deel van de
vorige klachten is weg en geld, cel en casino kloppen.
Hij ergert zich wel zodra hij huurmoorden doet: een mislukte huurmoord kost een rijke speler € 21 mln en het genoemde spel klopt niet.
Ook de eerste uren schuren: Mo vraagt een kluis voordat het kan, de balk brengt je niet waar hij zegt en elke klus komt in de bel.
Eerst: beslag bij huurmoord begrenzen (1), spel bij huurmoord gelijk trekken (2), deposito-keuze (3), Mo-volgorde en balk (4), proefweektekst voor VIP (5).
Daarna: uitleg bij een afgewezen duel (6), podium van de ranglijst (7), Start-totaal met spaarrekening (8), meldingen en toetsuitleg op de telefoon.
