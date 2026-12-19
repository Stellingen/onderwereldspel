# Oud tegen nieuw: waarom het vorige klikspel leuker voelde (V1)

Stand 19 december. Het oude spel is commit `4c9281e` ("Seizoen 1: fixes uit het spelen", 17 november), gespeeld vanuit een
eigen werkmap op poort 3810 met een lege database. Het nieuwe klikspel is tak `werk/revamp` zoals die vanochtend op schijf
stond, op poort 3811 met een eigen database. Beide gespeeld met Playwright op 390 × 844 (aanraking) en 1440 × 900 (muis),
als nieuwe speler en als gevorderde speler (oud: Onderbaas met € 25 mln contant en € 200 mln bank, in de spelstand gezet;
nieuw: Onderbaas, High roller, € 30 mln zwart en € 250 mln bank, in de database gezet). Het nieuwe spel in het thema Nacht,
behalve waar Dag erbij staat. Aan de code van het spel is niets veranderd.

Het beeld met twaalf schermparen: `docs/revamp/bouw/beeld/oud-tegen-nieuw.png`. Alle schermafdrukken (±200) staan in
`/home/claude/klad/v1/shots/` (`oud/` en `nieuw/`, met `rond.tsv` en `meting.tsv` voor de tellingen).

Hoe ik tel: "knoppen" zijn tikbare dingen die echt in het venster te zien zijn, "getallen" zijn bedragen, percentages,
tijden en tellers in het venster. Tikken tel ik vanaf het openen van de site; typen telt niet mee.

## Eerst de verrassing

Het oude spel was niet leger. Zijn dashboard is 4.335 px hoog (nieuw Start: 1.846 px), zijn misdaadpagina toont op het
eerste scherm alleen meters (buit ×1, straatcredit, hitte) en de eerste knop Uitvoeren staat 2.690 px naar beneden, drie
schermen diep. In het nieuwe spel staat de eerste klus op 433 px. Per scherm staan er in beide spellen ongeveer evenveel
getallen in beeld (oud 20 tot 27, nieuw 22 tot 26 op de telefoon). "Onoverzichtelijk" gaat dus niet over de hoeveelheid
op één scherm. Het gaat over vijf andere dingen, en die staan hieronder.

## Naast elkaar

| Onderdeel | Oud | Nieuw | Wat het verschil doet met de speler |
|---|---|---|---|
| Schermen en tabs | 19 pagina's. Telefoon: 5 tabs (Start, Misdaden, Auto's, Casino, Meer). Meer opent één raster met alle 19 plekken in 6 kleurgroepen, elk met een regel stand ("100% gezond", "11 spellen", "€ 200 mln"). Computer: alle 19 altijd in de zijbalk. | ±25 pagina's. 5 tabs (Start, Straat, Geld, Casino, Jij), daaronder subtabs (Straat 4, Geld 4 plus Stromen, Casino 3) en een lijst in Jij (6 plus Doelen, Uiterlijk, Achtergrond). | Oud: één scherm laat de hele kaart van het spel zien, met hoe je ervoor staat. Nieuw: je moet weten dat Witwassen onder Geld zit en Trainen onder Jij. Dat voelt als zoeken. |
| Kleur en kop per plek | Elke groep een eigen kleur (Straat oranje, Geld groen, Leven turquoise, Macht paars), elke pagina een grote kop in kapitalen ("MISDADEN", "OUTFIT"). | Elke pagina dezelfde opbouw: kaart met sfeerbeeld van grachtenpanden, daaronder witte of donkere kaarten in één stijl. Start, Klussen en het klusblad tonen bijna hetzelfde beeld. | Oud: je weet in een halve seconde waar je bent. Nieuw: alles lijkt op elkaar, dus je raakt de draad kwijt. Dit is volgens mij de kern van "onoverzichtelijk". |
| Lagen over de pagina | Statusbalk, kop, inhoud. Uitslag van een klus als banner op de kaart zelf. | HUD, Mo-balk op elke pagina, subtabs, sfeerbeeld, uitlegvak "Nieuw: Klussen ... Begrepen", meldingen met een bel (9+ na 25 klussen), meldingen onderin, en een blad over de pagina voor elke klus, elke uitslag en elke keuze. | Nieuw: er praat steeds iets tussendoor. Speeltests noemden al: meldingen over de lijst (eerste uur punt 4), uitlegballon over de titel (punt 5), Mo vraagt iets wat nog niet kan (hertest 4). |
| Eerste scherm na registreren | Karakter maken, startoutfit kiezen (3 met voordeel), rondleiding van 16 stappen (of Overslaan), dan het dashboard: 17 knoppen, 25 getallen. | Herstelcode, "Wie ben jij?" (één tik), Start: 12 knoppen, 23 getallen. Op een telefoon in licht thema opent het spel in Dag en lijkt het een bankapp. | Nieuw is hier korter en rustiger. Oud gaf je wel meteen een keuze met gevolg (de outfit). |
| Tikken tot de eerste misdaad | 11 tikken tot het eerste spel (4 registreren, 1 karakter, 2 outfit, 1 rondleiding overslaan, 1 Naar de klussen, scrollen, 1 Uitvoeren, 1 Start). | 10 tikken tot het eerste spel (1 Speel gratis, 5 formulier, 1 herstelcode, 1 Zo ga ik de straat op, 1 Speel je eerste klus, 1 Start). Het formulier moet minstens 3 s open staan. | Gelijk. Het begin is niet het probleem. |
| Tikken per volgende klus | 2 tikken (Uitvoeren, Start), spel ±9 s, uitslag zonder tik. Zonder spel: 1 tik (Overslaan). | 4 tikken (rij, Beginnen, spel, Verder, dan in het blad Volgende klus of sluiten). Zonder spel: 3 tikken (rij, Snel doen, Doe de klus) plus sluiten. | Dit is het grootste gemis. Het oude spel is een ritme van tik, spel, geld. Het nieuwe is een formulier per klus. |
| Wachten tussen klussen | Per klus 10 s afkoelen, andere klussen meteen klaar. Energie 100, 1 punt per 12 s: tank vol in 20 min. 7 energie per klus: ±14 klussen per tank, ±43 per uur. | Per klus 1 min. Energie 180 + rang, 60 per uur (VIP 75, HR 90, eerste dag × 3). 5 energie per klus: ±36 per tank, daarna ±12 per uur. Tank vol in 3 uur. | Oud: korte sessies die vaak terugkomen. Nieuw: één lange sessie en dan uren niets. |
| Wat de minigame doet | Overslaan 32% kans, spelen 53% (spel 50% × daarna 63%). Mislukt: "Betrapt!" met vluchten (Rennen), advocaat of politiecel, bewijsmeter, verhoor. | 90% kans met of zonder spel (spel 90 tot 95%). Eerste 10 klussen geen boete of cel, rang 0 kan niet de cel in. Niets doen bij Grijpen (0 van 100) gaf € 37, snel doen € 31. | Oud: je spel beslist of je wegkomt. Dat is spanning. Nieuw: het spel maakt bijna niets uit, dus waarom zou je spelen. Saaier. |
| Beloning | Eerste klus +€ 169 (+13 XP, +2 straatcredit) bij € 250 startgeld, in een oranje banner in kapitalen. Volgende rang toont een lijst: "5 nieuwe klussen, Ademhaling, Oude revolver te koop, Rangbeloning € 150". | Eerste klus +€ 31 tot € 37 (+7 XP) bij € 100 startgeld, in een blad. Volgende rang: "Groentje, stap 1 van 5. Als Straatschoffie krijg je: training, kliniek, kluis thuis". | Oud: groter getal, groter feest, en je ziet wat je bij de volgende rang wint. Nieuw: kleine stapjes zonder buit om naar uit te kijken. |
| Status | Dashboard: rang in letters van 60 px ("ONDERBAAS"), XP-balk, "Totaal vermogen € 225.008.000" groot. | Start: "Goedemorgen, Gladde Saar.", "Onderbaas, stap 1 van 5", "623 van 18.200 XP 3%". Vermogen in een kaart "Je geld". | Oud voelt als "kijk wat ik ben". Nieuw voelt als een agenda. |
| Misdaad op de telefoon | Kaart per klus met kans groot in rood, buit, XP, mislukt, vluchten en twee knoppen. Klussen per rang in tegels (6 per rang). | Lijst per soort met drie getallen per rij. Gevorderd: "Kan nu 51" in één lange lijst plus "Oudere klussen (36)". | Nieuw is korter tot de eerste klus, maar bij 51 rijen zie je door de bomen het bos niet. Oud toonde alleen jouw rang. |
| Casino | Lobby: lange lijst grote covers (Kluiskraker, Visdief, Gouden Draak ...), saldo en cashback bovenaan. Spellen klein tussen de balken van het spel. | Eerst een pagina "Welkom in Casino Royaal" met drie uitleggen en "Naar het casino", dan een raster met covers en "Jouw spellen". Spellen schermvullend. | Nieuw is echt beter: rustiger lobby, spellen groter, eerlijke kansen te controleren. De welkomstpagina mag na één keer weg. |
| Bank | Bovenaan groot het saldo en vier ronde knoppen (Storten, Opnemen, Vastzetten, Beleggen), daaronder tabs. | Plaat van een bankgebouw, uitleg, "Je witte geld € 248.859.324", dan pas de rekeningen. Start en Bank tellen je geld verschillend (hertest 8). | Oud: wat kan ik hier doen, staat bovenaan. Nieuw: eerst lezen. |
| Winkel en kast | Outfit: kledingkast plus een winkelstraat met namen (Albert Cuypmarkt, Kalverstraat), elk met een eigen sfeer. Wapens apart. | Uitrusting: het personage groot met vakken eromheen (hoofd tot schoenen), tabs Jouw kast, Winkels, Verzameling. | Nieuw is hier sterker: het nieuwe personage staat centraal en je ziet meteen wat je draagt. |
| Profiel | Dossier met foto, rang, XP, skills, bezit, bank, woning. | "Jij": personage groot, rang, label High roller, zoekveld, lijst met plekken. | Gelijkwaardig. Nieuw mooier, oud meer cijfers. |
| Energie op | Alleen "1/100" in de balk, de knop zegt "Nog 0:14". | "Je energie is op. Genoeg voor de volgende klus over 0:58. Intussen kun je: Bijkomen, Achtergrond kiezen, Kleding passen." | Nieuw is hier beter. |
| Geluid en beweging | Web Audio, ±350 aanroepen (chip, win, verlies, tik, groot). Rennen als 3D-steeg met politie achter je. | Geluid per spel en voor de schil; minigames getekend op canvas met avondstraten, licht en figuren. | Gelijk tot beter in nieuw. Het verschil zit niet in de techniek. |
| Computer (1440) | Zijbalk met 19 plekken, rechts een rail met je stand en "Snelle klus: Uitvoeren". Misdaden: 74 getallen in beeld. | Zijbalk met 5 plekken, HUD bovenaan, rechts het klusblad. Klussen: 35 getallen. | Op de computer is het nieuwe spel rustiger. De klacht komt dus vooral van de telefoon. |
| Fraude | Spelstand in de browser, de server bewaart wat de browser stuurt. | De server rekent alles en speelt elke minigame na. | Onzichtbaar voor de speler, maar nodig. Blijft. |

## Waar het nieuwe spel slechter is, kort

1. **Ritme.** 4 tikken en een blad per klus tegen 2 tikken en een banner. 1 min wachten per klus tegen 10 s. ±12 klussen per
   uur tegen ±43.
2. **Inzet.** De kans is 90% met of zonder spel en de eerste tien klussen kun je niets verliezen. Je minigame beslist niets.
3. **Oriëntatie.** Elke pagina dezelfde kaart met hetzelfde sfeerbeeld, plekken verstopt in subtabs, geen kleur per plek, geen
   overzicht van alles zoals Meer.
4. **Tussendoor.** Mo-balk, uitlegvakken, meldingen met teller en bladen over bladen. Er is steeds iets dat om aandacht vraagt.
5. **Feest.** Kleinere getallen in een blad in plaats van een grote banner, en "stap 1 van 5" in plaats van een rang in
   reuzenletters met een lijst van wat je wint.

## Waar het nieuwe spel echt beter is

Het casino (rust in de lobby, schermvullende spellen, controleerbare kansen), de minigames als getekende scènes met
directe invoer die de server naspeelt, het personage in de kast, de weg naar de eerste klus (433 px tegen 2.690 px), de
hulp als je energie op is, de computerweergave, en een server die niet te bedriegen is. Dat moet allemaal blijven.

---

# Herontwerp: het oude plezier terug, met de nieuwe techniek

## Het idee in één zin
Het nieuwe spel krijgt het ritme, de inzet en de herkenbaarheid van het oude terug: misdaad is weer tik, spel, geld; je
spel beslist weer of je wegkomt; en elke plek ziet er anders uit.

## Indeling
Vijf tabs, met de oude volgorde van belang: **Start, Misdaden, Casino, Geld, Jij.** "Straat" heet weer "Misdaden" en
opent meteen de klussen. Werk, Auto's en Huurmoord worden blokken onderaan Misdaden en verschijnen pas als ze opengaan.
Geld verschijnt als tab bij Loopjongen (eerste bank, Ome Kees); daarvoor staan er vier tabs.

Elke tab krijgt een eigen kleur uit het nachtpalet (Misdaden oranje, Casino rood, Geld groen, Jij goud) in de tab, de kop
en de randen, en een grote kop zoals vroeger. Jij krijgt bovenaan het raster van het oude Meer: elke plek een tegel met
een regel stand. Dat is het overzicht van het hele spel op één scherm.

## Het eerste scherm (Start)
Van boven naar onder, en niets meer:
1. **Rangblok**: rang in grote letters, XP-balk naar de volgende rang (geen stappen), daaronder in één regel wat die rang
   geeft ("3 nieuwe klussen, € 150 beloning"). Links een kleine buste van je personage.
2. **Klus nu**: de beste klus als kaart met twee knoppen, **Speel** en **Snel**. Eén tik en je bent bezig.
3. **Klaar voor je**: hooguit drie regels (training klaar, kas vol, Mo's opdracht als die nu kan).
Dagdoelen, Je geld, Vaste klant en de Pixelstad gaan achter een tik ("Doelen 1/3" als chip in het rangblok; geld staat al in
de HUD). Het grote sfeerbeeld met de groet gaat weg; de groet wordt één regel boven het rangblok.

## De weg naar een misdaad
- Op Misdaden staan alleen de klussen van je eigen rang en de rang eronder, als kaarten zoals vroeger, met per kaart drie
  getallen (kans, buit, energie) en de knoppen Speel en Snel. Hogere rangen als dichte tegel met slotje ("Straatschoffie: nog
  137 XP"). Oudere klussen achter één tik.
- **Speel**: de minigame start meteen. De uitleg komt alleen de eerste keer per spel, daarna een regel in het spel zelf.
- **Snel**: de klus gebeurt meteen, zonder blad.
- **Uitslag**: geen blad. Een banner op de kaart ("Gelukt +€ 169, +13 XP") en het geld telt op in de HUD. Bij mislukken
  opent alleen het keuzeblad (vluchten, advocaat, meegaan), want daar valt iets te kiezen.
- Het klusblad blijft bestaan voor wie meer wil weten, achter een i op de kaart.
Daarmee is een klus 2 tikken met spel en 1 zonder, zoals vroeger.

## Inzet en tempo (keuze voor de eigenaar)
- Je spel beslist weer: snel doen geeft een lage kans (rond 40 tot 60%), goed spelen tilt hem naar 90%+. Niets doen levert
  nooit buit op. De server blijft de uitslag bepalen.
- Zachte start: alleen de eerste vijf klussen zonder cel, daarna echte spanning, met vluchten als minigame.
- Tempo: wachttijd per klus van 1 min naar 10 tot 15 s, en energie zo dat een lege tank in 20 tot 30 min weer genoeg geeft
  voor een ronde (kleinere tank, snellere aanvulling). Het verschil tussen gratis, VIP en HR blijft in verhouding gelijk.
- Startgeld en eerste buit omhoog, zodat de eerste uitslag voelt als geld (richtgetal: eerste buit rond de helft van het
  startgeld, zoals vroeger).

## Wat een nieuwe speler niet ziet tot hij het nodig heeft
Geld-tab tot Loopjongen. Beurs, Bezit, Witwassen en Stromen tot hun rang (nu al geregeld, maar ze staan als tab in beeld).
Familie tot de rang waarop lid worden kan. Casinokaart, grenzen en de welkomstuitleg achter één tik na de eerste keer.
Dagdoelen na de eerste vijf klussen. De meldingenbel pas na de eerste melding die geen klusuitslag is; klusuitslagen worden
nooit een melding. Mo-balk alleen als zijn opdracht op dat moment kan, en hij brengt je met één tik naar de plek. Hooguit
één uitlegvak per sessie.

## Hoeveel tegelijk
Op de telefoon hooguit 12 getallen in beeld: HUD 3 (contant, energie, hitte), rangblok 2, en per kaart 3. Op de computer
hooguit 20. Bedragen boven € 1 mln afgerond in de lijst (€ 4,7 mln), precies in het detail.

## Waar het personage staat
Groot in Jij (kast, winkel, profiel) en in de minigames. Klein als buste in het rangblok en in de HUD. Weg uit de sfeerbeelden
van Start en Misdaden. Dit raakt niets aan het personage zelf, alleen waar het getoond wordt.

## Per scherm

| Scherm | Besluit |
|---|---|
| Start | vereenvoudigen tot rangblok, Klus nu en Klaar voor je |
| Straat › Klussen | houden als tab Misdaden, kaarten per rang, uitslag op de kaart |
| Straat › Werk, Auto's, Huurmoord | samenvoegen met Misdaden als blokken onderaan, pas zichtbaar als open |
| Klusblad | vereenvoudigen tot detail achter de i; niet meer nodig om te spelen |
| Uitslagblad | weg; banner op de kaart. Alleen het keuzeblad bij mislukken blijft |
| Bajes | houden (testers vonden hem helder) |
| Geld › Bank | vereenvoudigen: saldo en vier knoppen bovenaan, plaat en uitleg weg |
| Geld › Beurs, Bezit, Witwassen | houden, maar pas tonen vanaf hun rang |
| Geld › Stromen | samenvoegen met Bank (tab Rekening) |
| Casino › Spellen | houden; welkomstpagina alleen de eerste keer |
| Casino › Casinokaart, Je grenzen, Eerlijk, Stats | samenvoegen achter één knop "Over het casino" |
| Jij | houden, met het raster van alle plekken bovenaan |
| Jij › Uitrusting, Uiterlijk, Achtergrond | houden als kast; Achtergrond samenvoegen met Uitrusting |
| Jij › Trainen | houden; ook als tegel in Klaar voor je |
| Jij › Doelen | vereenvoudigen tot chip op Start plus deze pagina |
| Jij › Familie, Ranglijst, Lidmaatschap, Instellingen | houden |
| Mo-balk | vereenvoudigen: alleen als de opdracht nu kan |
| Meldingen | vereenvoudigen: geen klusuitslagen meer |
| Sfeerbeeld boven elke pagina | weg op Start en Misdaden, klein (hooguit 120 px) elders. Botst met STIJL §3, dus keuze voor de eigenaar |
| Dag-thema als standaard op lichte telefoons | weg: Nacht is altijd de standaard, Dag alleen als je hem kiest |

## Werkpakketten, belangrijkste eerst
Elk pakket heeft eigen bestanden, zodat bouwers elkaar niet raken. Tekstbestanden onder `public/klik/src/teksten/` horen
bij het pakket van hun pagina.

1. **Klusloop** (het belangrijkst): kaarten met Speel en Snel, uitslag op de kaart, uitleg alleen de eerste keer, klusblad
   achter de i. Bestanden: `public/klik/src/paginas/straat-klussen.js`, `public/klik/src/teksten/klussen.js`,
   `public/klik/src/css/40-schermen/straat.css`, `public/klik/src/mg/mg-oordeel.js`, `public/klik/src/mg/mg-kern.js`.
2. **Inzet en tempo** (na keuze van de eigenaar): kans met en zonder spel, zachte start naar vijf klussen, wachttijd,
   energie, startgeld en eerste buit. Bestanden: `gedeeld/regels/kans.js`, `gedeeld/regels/misdaden.js`,
   `gedeeld/regels/tijden.js`, `gedeeld/regels/lid.js` (alleen tank en aanvulling), `server/routes/klus.js`,
   `server/routes/eerste-dag.js`, met hun eenheidstests.
3. **Schil en navigatie**: tabs Start, Misdaden, Casino, Geld, Jij; Geld pas bij Loopjongen; kleur per tab; Mo-balk alleen
   als het kan; meldingen zonder klusuitslagen; Nacht als standaard. Bestanden: `public/klik/src/ui/schil.js`,
   `public/klik/src/kern/doel.js`, `public/klik/src/ui/uitleg.js`, `public/klik/src/css/20-schil/*`,
   `public/klik/src/css/02-tokens.css`.
4. **Start als statusscherm**: rangblok, Klus nu, Klaar voor je, Doelen als chip. Bestanden:
   `public/klik/src/paginas/start.js`, `public/klik/src/teksten/start.js`, `public/klik/src/css/40-schermen/start.css`,
   `public/klik/src/ui/doelen.js`.
5. **Feest bij buit en rang**: optellen in de HUD, banner met geluid, rangscherm met wat je nu krijgt. Bestanden:
   `public/klik/src/ui/teller.js`, `public/klik/src/ui/geluid.js`, `public/klik/src/css/30-componenten/teller.css`, een
   nieuw `public/klik/src/ui/rang-op.js`.
6. **Jij als overzicht en kast**: raster van alle plekken bovenaan Jij, Achtergrond in Uitrusting. Bestanden:
   `public/klik/src/paginas/jij.js`, `public/klik/src/paginas/jij-uitrusting.js`, `public/klik/src/paginas/achtergrond.js`,
   `public/klik/src/css/40-schermen/jij.css`, `public/klik/src/css/40-schermen/uitrusting.css`.
7. **Geld eenvoudiger**: bank met saldo en vier knoppen bovenaan, Stromen in Bank, één telling van je geld. Bestanden:
   `public/klik/src/paginas/geld-bank.js`, `public/klik/src/paginas/geld-stromen.js`, `public/klik/src/teksten/bank.js`,
   `public/klik/src/css/40-schermen/geld.css`.
8. **Casino-ingang**: welkomstpagina één keer, kaart, grenzen, eerlijk en stats achter één knop. Bestanden:
   `public/klik/src/casino/lobby.js`, `public/klik/src/casino/grenzen.js`, `public/klik/src/casino/css/*`.

Pakket 1, 3 en 4 samen geven het grootste verschil en kunnen tegelijk. Pakket 2 wacht op de keuze van de eigenaar, maar
zonder pakket 2 blijft de minigame zonder gevolg en mist het spel zijn spanning.

## Keuzes voor de eigenaar
1. Tempo: wachttijd per klus naar 10 tot 15 s en een tank die in 20 tot 30 min terugkomt? Dit raakt het verschil tussen
   gratis en lid.
2. Inzet: mag een klus zonder spel weer vaak mislukken (rond 40 tot 60%), en de zachte start naar vijf klussen?
3. Sfeerbeeld boven elke pagina (STIJL §3): weg op Start en Misdaden, klein elders?
4. "Misdaden" in plaats van "Straat" als naam van de tab?
