# Balans van het klikspel (M2-25, 12 dec)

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
