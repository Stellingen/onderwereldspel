# Balans van het klikspel (M2-25, 12 dec)

> **Eenvoudronde (19 dec, pakket E2): de poort is groen.** Snel lukt rond de helft, goed spelen 95%, niets doen 0; energie
> per klus 3 tot 8 (was 5 tot 24), wachttijd 15 s, startgeld € 250. Buit per soort 0,80 tot 0,86 × W, XP-factor 0,66 + 0,2 × s,
> cel × 0,55, hitte en pakkans per klus naar verhouding van de energie. Getallen en de tabel oud, vorige, nu:
> `docs/revamp/bouw/overleg/eenvoud.md` (E2) en FEITEN §5.1.
>
> | gewone speler | Gratis | VIP | High roller |
> |---|---|---|---|
> | Peetvader (82 tot 88) | dag 84,3 | 69,3 (1,22×) | 59,3 (1,42×) |
> | klussen × W per energiepunt (≤ 1,10) | 1,026 | 1,025 | 1,021 |
> | vermogen dag 84 (band × 1,30, ±25%) | € 55 mln (1,12×) | € 80 mln (1,08×) | € 101 mln (1,02×) |
>
> Kernspeler Peetvader gratis dag 93,1 (band 80 tot 95; was 90,9). Eerste uur: rang 1 na 6,5 min, rang 2 na 19,2 min. De tijd
> tot elke rang wijkt voor de kern-, af-en-toe-, vaker-, perfect- en gewone speler hooguit ±20% af van de stand van 12 dec,
> behalve rang 3 (beide op dag 1, nu vaak een sessie eerder). De bots "niets" en "overslaan" zijn bewust veel trager.


> **Derde ronde (12 dec): 1 regel rood van de poort.** Klussen × 0,92 per soort; bonussen van de speler (vakmanschap
> 1% per ster, kleding, familie, achtergrond) samen tot +10%; stapbonus 0; geldband 01 × 1,30 met ±25%.
>
> | gewone speler | Gratis | VIP | High roller |
> |---|---|---|---|
> | Peetvader (82 tot 88) | dag 84,0 | 69,3 (1,21×) | 57,0 (1,47×) |
> | klussen × W per energiepunt (≤ 1,10) | 1,061 | 1,068 | 1,062 |
> | vermogen dag 84 (band × 1,30, ±25%) | € 53 mln (1,08×) | € 81 mln (1,09×) | € 112 mln (1,13×) |
>
> Fanatiekeling 2,6 tot 4,0 × de band (grens 4,5). Eerste uur (simulatie): rang 1 na 7,9 min, rang 2 na 19,9 min.
> **Rood:** `aandeel-gelegenheid-gratis`: de gelegenheidsspeler haalt op rang 0 tot 5 39,2% uit klussen en 39,0% uit het
> baantje (grens: klussen ≥ 40%). Het baantje is niet mee gezakt met de klussen. Oplossing in `server/routes/klusje.js`
> (niet mijn bestand): `LOON_W` 9 → 8,3 (dezelfde −8%, proef 40,4%) of `UREN_PER_DAG` 16 → 12 (proef 43%).

## Tweede ronde

> **Tweede ronde (besluiten groepseigenaar 12 dec), stand na de laatste run:** 7 regels rood (was 8), zes daarvan de
> geldband. Bijgesteld: alle buitbonussen samen onder `BONUS_MAX` 0,005 (kans.js); zaken terugverdienen in 16 tot 32 dagen,
> verbouwen 2 en 4 × de prijs voor 1,25 en 1,5 × het netto; XP-tabel vanaf Dief × 1,07; rang 1 op 90 XP en rang 2 op 250 XP;
> opdracht-XP binnen de daggrens; witwaslek in winkel.js dicht. Zie FEITEN §13 voor oud → nieuw.
>
> | | Gratis | VIP | High roller |
> |---|---|---|---|
> | gewone speler: Peetvader (band 82 tot 88) | dag 83,0 | 69,0 (1,20×) | 58,3 (1,42×) |
> | gewone speler: klussen × W per energiepunt (≤ 1,10) | **1,103** | 1,097 | 1,087 |
> | gewone speler: vermogen dag 84 (band ±25%) | € 56 mln (**1,46×**) | € 84 mln (1,47×) | € 110 mln (1,44×) |
> | gelegenheid: Peetvader | dag 207 | 187 | 169 |
> | fanatiek: Peetvader | dag 62 | 51 | 43 |
> | eerste uur (simulatie): rang 1 / rang 2 | 7,8 / 19,8 min | 6,9 / 18,4 | 7,3 / 18,7 |
>
> - **Klussen 1,10 × W:** zonder één bonus haalt de gewone speler al 1,08 tot 1,10, omdat hij steeds de klussoort met de
>   hoogste buit kiest (smokkel 1,25, invloed 1,2, geweld 1,15 × W). Het plafond laat de bonussen daardoor maar 0,5% ruimte
>   en de gratis speler zit op de grens (1,103, binnen de ruis). Echte ruimte voor bonussen vraagt lagere soortfactoren
>   (FEITEN §5.1); dat heb ik niet gedaan.
> - **Geldband:** van 2,7× naar 1,46× op dag 84, maar niet binnen ±25%. Zaken leveren nu nog 2 tot 16% van het inkomen.
>   Wat overblijft, zit buiten wat ik mocht aanpassen: klussen (65% laat) met ±1.050 energie per dag, plus baantje 0,144 ×
>   I(r), bijverdiensten 0,15 × I(r) en opdrachten (1,7 × W per punt, routes). 01 §12.2 gaat uit van ±0,65 × I(r) netto
>   sparen per dag; de gewone speler spaart ±1,3 × I(r). Proef: baantje 12 uur en opdrachtbuit × 0,67 → 1,39×; zaken bijna
>   weg → 1,4×. Binnen ±25% komt het pas als de bijbronnen samen in I(r) vallen (de band rekent 1,0 × W en geen bijbronnen)
>   of als de klussoortfactoren omlaag gaan. **Besluit nodig.**
> - Rang 1 op 90 XP: de speltest mat 28,6 min bij 190 XP en de simulatie 17,7 min; met dezelfde verhouding wordt het ±12
>   min in het echt (doel 10 tot 15). Rang 2 ±32 min.

## Eerste ronde

Uitslag van `npm run sim -- --streng`: 16 kernspelers en 8 per stijl van M1-04, plus 4 spelers per spelerstype en
lidmaatschap over 365 dagen. Zaad 7, duur 48 s op 2 kernen. Alle bronnen die nu gebouwd zijn, doen mee
(`scripts/sim/bronnen.js`). De doelen staan in `gedeeld/balans.js` en in FEITEN §13. **Uitslag: 8 regels rood.** Daarvan
vragen 6 (de geldband) een besluit, 1 een wijziging in een route (witwassen via kleding) en 1 een kleine wijziging in een
route (tempo).

## Spelerstypes

| type | sessies | spel | gedrag |
|---|---|---|---|
| gelegenheidsspeler | 2 × 10 min (8 en 20 uur) | gewoon | 2 dagdoelen, 1 contract per week, kwart van de opkikkers |
| gewone speler | 5 × tot de tank leeg is (8, 12, 16, 20 en 23 uur) | gewoon | alles van FEITEN §2, halve opkikkers, half kledingplafond |
| fanatiekeling | 9 × tot 27 min (elke 2 uur) | perfect | alle opkikkers, vol kledingplafond, dealen, beleggen, 3 slagen |

Iedereen: baantje tot 16 uur per dag, auto's stelen, opdrachten (vanaf Soldaat), familie, zaken, panden, woning, witwassen
(zaak, crypto en Ome Kees, de goedkoopste eerst), sparen en deposito, casino als afvoer en vermogensbelasting.

## Dagen tot Peetvader

| | Gratis | VIP | High roller | doel |
|---|---|---|---|---|
| gelegenheid (gemeten 8 tot 10 min per dag) | 200,0 | 177,8 (1,13×) | 167,3 (1,20×) | ≤ 240; leden 1,0 tot 1,3× en 1,0 tot 1,55× |
| gewoon (gemeten 32 / 62 / 89 min per dag) | **79,3** | 63,5 (1,25×) | 55,0 (1,44×) | 80 tot 90; 1,15 tot 1,30× en 1,35 tot 1,55× |
| fanatiek (gemeten 32 / 41 / 57 min per dag) | 57,5 (1,38× de gewone) | 46,0 (1,25×) | 39,0 (1,47×) | ≤ 1,5× de gewone |
| kernspeler M1-04 (alleen klussen) | 86,4 | | | 80 tot 90 |

- De gewone speler met alle bronnen zit 0,7 dag onder de band: de XP van een opdracht (80 × X(r)) telt buiten de daggrens.
  Met die XP in de daggrens (route) wordt het dag 80,3 (proef `--vals opdrachtInGrens=1`).
- Een gelegenheidsspeler heeft weinig aan een lidmaatschap (1,13× en 1,20×): in korte sessies krijgt hij zijn extra
  energie niet weg, omdat de klussen op wacht staan. Dat is geen fout, wel iets om te weten bij de menukaart.
- Een fanatiekeling met 4 uur heeft per dag minder speeltijd nodig dan hij kreeg: zijn tank is eerder leeg.

## Aandeel per bron (bruto inkomen, gratis)

| fase | gelegenheid | gewoon | fanatiek |
|---|---|---|---|
| begin (rang 0-5) | klussen 42, baantjes 38, doelen 14, contracten 5 | klussen 72, baantjes 11, contracten 6, doelen 6, zaken 5 | klussen 84, baantjes 5, zaken 3 |
| midden (6-13) | klussen 50, baantjes 28, doelen 8, opdrachten 7 | klussen 47, zaken 31, baantjes 6, opdrachten 4 | klussen 63, zaken 19, opdrachten 6 |
| laat (14-19) | klussen 62, baantjes 16, opdrachten 7, bank 5 | klussen 53, zaken 30, opdrachten 5, baantjes 4 | klussen 63, zaken 19, opdrachten 7 |

Geen bron boven 40%, klussen overal minstens 40% (VIP en High roller lijken erop; zie het rapport van de poort).
Dealen, auto's, beurs, bank, panden en familie blijven elk onder 5%: ze maken niets overbodig, maar dealen wordt door de
fanatiekeling bijna nooit gebruikt (klussen staan zelden allemaal op wacht) en is dus vooral smaak.
Grootste putten laat in het spel: vermogensbelasting (34 tot 41% van het bruto inkomen bij gewoon en fanatiek),
witwassen 9 tot 11%, beslag 1 tot 3%, familieafdracht 1 tot 2%.

**Leden per energiepunt** (klussen, opdrachten, dealen, tot Peetvader): verschil met gratis −0,6% tot +1,9%, binnen de
tolerantie van 3%. Na Peetvader lijkt een lid meer te halen (meer stappen en vakmanschap), daarom telt de poort tot
Peetvader, zoals de kernspeler van M1-04.

**Bijverdiensten** (dagdoelen, reeks, contracten, seizoen): gewone speler en fanatiekeling 14,9 en 15,0% van I(r) per dag,
precies op het weekplafond; gelegenheid 7,1%. De route kapt het af; de rekensom van doelen.js zonder plafond is 18%.

## Geldlussen

| lus | verwacht per ronde |
|---|---|
| fonds kopen en meteen verkopen / crypto | −1,00% / −2,00% |
| een dag vasthouden (beste fonds, CDT) | −0,40% |
| dealwaar terug aan de groothandel | −20% |
| kleding kopen en binnen 15 min terug | 0% (wit blijft wit) |
| zaak kopen en verkopen / pand 72 uur / auto met papieren | −40% / −3,3% / −25% |
| lenen bij de bank en sparen / deposito / beleggen / pand (per dag) | −0,62% / −0,42% / −0,10% / −0,11% |
| lenen voor een zaak, bank / woekeraar (per dag) | +11,8% / +10,5%, **begrensd**: 9 zaken, lening 40% van het onderpand of 3 × I(r) 7 dagen, 1 tegelijk (01 §9.3) |
| witwassen in een kring (wit → auto → heler zwart) | −38,4% |
| casino (hoogste RTP) | −0,42% |
| opkikkers (energie voor 0,5 W per punt) | +100%, **begrensd**: 180 per dag (01 §4.1) |

Geen onbegrensde positieve lus. **Wel een witwaslek:** kleding met zwart gekocht op de Lange Markt gaat binnen 15 minuten
voor 100% terug naar de bank. Zwart wordt dan zonder kosten wit (regel: nooit onder 12%). Dat moet in
`server/routes/winkel.js` (zie overleg klikspel-server). De beurs: vasthouden levert de ladder van 01 §9 op (0,30 tot 0,60%
per dag, plafond 20 × I(r)); heen en weer handelen kost altijd geld.

## Geldband (01 §12.2)

| dag | 7 | 30 | 60 | 84 | 180 | 365 |
|---|---|---|---|---|---|---|
| band gratis | 0,1 | 2,9 | 18 | 38 | 142 | 269 |
| gewone speler gratis | 0,2 | 5,9 | 41 | 102 | 428 | 725 |
| verhouding | 1,8× | 2,0× | 2,3× | 2,7× | 3,0× | 2,7× |
| fanatiek gratis | 0,5 | 22 | 124 | 286 | 821 | 1.473 |
| gelegenheid gratis | 0,0 | 0,3 | 1,2 | 3,0 | 39 | 191 |

(€ mln; VIP en High roller 2,6 tot 2,9× de band.) De geldhoeveelheid groeit 2 tot 3 keer zo hard als 01 §12.2 en vlakt
pas na een jaar af. Oorzaken, gemeten: een klus levert per energiepunt 1,49 × W(r) op (stappen en vakmanschap, M1-04
geijkt) in plaats van de 1,0 × W waarmee 01 rekende; de speler vangt ±1.030 energie per dag; en zaken staan bij een speler
die rekent al rond dag 70 vol (9 op niveau 3 = 0,98 × I(19) per dag). Proeven: zaken half netto → dag 84 2,1×;
vermogensbelasting vanaf 5 × I(r) met 1% en 2% → dag 180 2,0×. Geen knop in gedeeld/ brengt het alleen binnen 1,25×; ik
heb daarom niets aan de economie veranderd. **Besluit nodig:** (a) de band in `gedeeld/balans.js` vervangen door de gemeten
waarden (dan bewaakt de poort tegen verdere groei), of (b) de bronnen terug naar 01: buitbonus per stap en vakmanschap
lager, zaken 12 tot 24 dagen terugverdienen en de vermogensbelasting eerder (die staat in `server/lib/belasting.js`).

## Minigames (gedeeld/mg/tabel.js)

- Eigen rijen voor rennen, plankgas, de zes carjackvarianten, bajeswerk (4, op rang 0), ontsnappen, verhoor, oefenen,
  opdracht en slag. Invoer van sort, peek en route zoals de spellen (`tik: 'veld'`); route `verwerk` 120 ms.
- follow en memory: 3 rondes op elke rang, 12,8 tot 13,8 s (was 17,2 en 16,7), in de band.
- Blind spelen getoetst voor elke rij (raden, rammen, altijd na dezelfde tijd): hooguit 0,29 na grab `wacht` 0,8-3,2 s
  (was 0,50-0,67) en de gokcorrectie voor drie banen of bewegingen. Open: saw en bajes-werk (vaste maat, metronoom 1,0),
  wasserij 0,02 (gokcorrectie 3). Slag (families.js, tegenpartij 300-500 ms): blind 0,36 punt per slag.

## Wat ik bijstelde

Zie FEITEN §13 (oud → nieuw met reden): grab `wacht`, follow en memory `rondes`, gokcorrectie en `verwerk` voor route,
rennen en plankgas, invoer van sort, peek en route, de nieuwe rijen, wasserij `fout` 3, families.js tegenpartij 300-500 ms.
In de economie heb ik geen getal veranderd.
