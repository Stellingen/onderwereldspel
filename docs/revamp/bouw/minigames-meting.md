# Meting minigames

## Klusspellen

A2-5, afwerkronde 2, 12 december. Gespeeld in Chromium (Playwright) op mijn eigen server (poort 3350, database `ow_a2_5`), met
toetsenbord op 1440 breed (rang 19) en met aanraking op 390 breed (DPR 3, rang 0). De processor stond 4 keer vertraagd. Het
oordeel is ook in Node gemeten met de echte logica, op rang 0 en 19, toets en tik.

### Hoe er gemeten is, en wat de getallen wel en niet zeggen
- **De machine was overvol**: belasting 17 tot 33 op 2 kernen. Gemeten in wandtijd met 4 keer vertraging liep zelfs het
  proefspel van het raamwerk op 9,5 beelden per seconde. Wandtijden (beelden per seconde, druk tot beeld) zeggen hier dus vooral
  iets over de machine. Ze staan erbij, maar het oordeel over een spel rust op twee dingen die niet van de belasting afhangen:
  1. **Beelden tussen druk en oordeel**: in welk beeld de uitslag van een druk verwerkt wordt, geteld vanaf het beeld na de
     handler (0 = het eerstvolgende beeld).
  2. **Rekentijd per beeld**: processortijd (`tdur` uit een Chrome-spoor) van de hoofddraad per beeld tijdens het spelen,
     zonder vertraging gemeten. Bij 4 keer vertraging is dat ongeveer 4 keer zoveel. De grens van 8 ms bij 4 keer vertraging is
     dus ongeveer 2 ms processortijd.
- Headless Chromium tekent het canvas in software. Het rasteren van de tekenopdrachten valt dan in de stap `Commit` van de
  hoofddraad (een proef met een los canvas liet zien: een kleine rechthoek 0,6 ms, een vol doek plakken 1,2 ms, een gedraaid vol
  doek 4,5 ms). Op een telefoon of laptop met GPU gebeurt dat op de GPU. De getallen hieronder zijn daarom streng: met een GPU
  is de hoofddraad per beeld duidelijk lichter.
- **Bij 4 keer vertraging zit geen enkel klusspel onder 8 ms per beeld** in deze meting; het kleinste is ±2,2 ms processortijd
  (± 9 ms bij 4 keer). Alleen al de vaste kosten van de pagina (commit zonder tekenen) zijn ±0,5 ms.

### Invoer en oordeel (alle spellen)
- **Toets of tik op het juiste moment wordt goed gerekend** (`tests/speel/mg/klus-invoer.test.js`, Node, de echte logica en
  vensters, rang 0 en 19, toets en tik): timingspellen geven op tijd `precies` en 50 ms te vroeg of te laat `raak`. Bij de
  reactiespellen is 50 ms vóór het teken te vroeg en 50 ms erna `precies`. Bij de keuzespellen telt het goede antwoord als raak,
  behalve in check en memory: daar is een keuze binnen 150 ms na de vraag te vroeg (een fout), want zo snel leest niemand.
- **Twee drukken 15 ms na elkaar**: de eerste telt, de tweede krijgt "Wacht"; niets wordt dubbel geteld (alle 18 spellen).
- **Ingedrukt houden** telt één keer (`e.repeat` doet niets).
- **Het oordeel staat in het eerstvolgende beeld** na de handler, behalve na een hapering (een gat van meer dan 250 ms tussen
  twee beelden). Op 1440 breed liep het oordeel daardoor bij call, hack, saw, wire, deal en peek 1 beeld en bij sort 2
  beelden later. **Hersteld** in `mg-lus.js` (`sim.klem`): een druk uit het gat gaat naar het moment waarop het scherm stilstond,
  en ook de opname voor de server krijgt die tijd. Test in `raamwerk.test.js`.
- **Server gelijk aan het scherm**: `tests/speel/mg/klus-server.test.js` speelt elk spel in Chromium met echte invoer (toets: rang
  19, elke druk dubbel, halverwege het tabblad weg; tik: rang 0, CPU 4×, elke tik dubbel) en speelt de opname na met
  `server/lib/naspelen.js`. Uitslag: zie het eindantwoord en de uitvoer van de test.

### Per spel

Kolommen: druk tot beeld en druk tot oordeel zijn medianen in wandtijd (390 tik CPU 4× / 1440 toets CPU 4×, op de volle
machine). Bij "beelden later" staat hoe vaak het oordeel later kwam dan het eerstvolgende beeld, vóór de hersteling van de
hapering. "Rekentijd" is processortijd van de hoofddraad per beeld zonder vertraging, voor en na; × 4 is ongeveer de tijd bij
4 keer vertraging.

| Spel | Druk tot beeld (ms) 390 / 1440 | Druk tot oordeel (ms) 390 / 1440 | Beelden later (voor) | Rekentijd per beeld voor → na (ms) | Wat hersteld |
|---|---|---|---|---|---|
| grab | 220 / 133 | 209 / 133 | 0 / 0 | 4,4 → 4,4 | tekent alleen wat verandert; niets nodig |
| sneak | 285 / 259 | 263 / 239 | 0 / 0 | 7,9 → 7,9 | niet aangeraakt (zie open punten) |
| talk | 189 / 213 | 161 / 140 | 0 / 0 | 3,3 → 3,3 | niets nodig |
| lock | 220 / 153 | 219 / 142 | 0 / 0 | 6,8 → 6,8 | niet aangeraakt (zie open punten) |
| lookout | 298 / 108 | 270 / 108 | 0 / 0 | 5,6 → 5,6 | niet aangeraakt |
| call | 355 / 274 | 274 / 273 | 0 / 1 | 7,9 → 7,9 | hapering (raamwerk) |
| hack | 115 / 104 | 106 / 116 | 0 / 1 | 3,2 → 3,2 | hapering (raamwerk) |
| saw | 170 / 167 | 167 / 167 | 0 / 1 | 3,0 → 3,0 | hapering (raamwerk) |
| heist | 328 / 219 | 328 / 187 | 0 / 0 | 2,8 → 2,8 | niets nodig |
| wire | 600 / 256 | 593 / 310 | 0 / 1 | 3,4 → 3,4 | hapering (raamwerk) |
| deal | 322 / 79 | 287 / 129 | 0 / 1 | 3,1 → 3,1 | hapering (raamwerk) |
| sort | 280 / 124 | 280 / 152 | 0 / 2 | 2,3 → 2,3 | hapering (raamwerk) |
| peek | 360 / 208 | 359 / 220 | 0 / 1 | 4,8 → 4,8 | hapering (raamwerk) |
| route | 851 / 158 | 851 / 152 | 0 / 0 | 12,2 → ±12 | decor op hele pixels plakken (`tk.plak`); alle panden per kleur in één pad bundelen bleek trager (A/B: mediaan 14,3 → 19,9 ms) en is teruggedraaid |
| follow | 440 / 130 | 251 / 114 | 0 / 0 | 4,2 → 4,2 | niets nodig |
| safe | 547 / 78 | 492 / 78 | 0 / 0 | 9,0 → 4,5 | de draaiknop: geen gedraaide bitmap meer per beeld (die kostte bijna alles: zonder draaien 0,5 ms raster in plaats van 8), maar een vaste laag plus ribbels, streepjes, cijfers en greep als lijnen op de juiste hoek; plakken op hele pixels. Beeld scherper, licht van de lamp blijft linksboven |
| check | 212 / 314 | 135 / 221 | 0 / 0 | 2,2 → 2,2 | de nieuwe brief stond in de pauze al leesbaar op tafel (met de markering van de vorige ronde erop), en een keuze vlak na het begin telde dan als te vroeg. Nu ligt in de pauze de nagekeken brief met de uitslag, en voor de eerste ronde een leeg papier |
| memory | 219 / 122 | 213 / 122 | 0 / 0 | 4,2 → 4,2 | niets nodig (de vraag verschijnt pas bij het begin) |

### Raamwerk (geldt voor alle spellen)
- **Geluidsknop** in de spelbalk ontbrak: hij werd in een `<template>` gezet, en `OW.morph` vult daar niet de inhoud van. Nu in een
  gewone div; test in `raamwerk.test.js`.
- **Escape en P** gaan in de pauze weer verder (uit de speeltest op desktop); test in `raamwerk.test.js`.
- **`tk.plak`** (doek.plak): lagen op hele apparaatpixels plakken, zonder herbemonstering (voorstel van A2-6).
- **Opname voor de server** (A2-9): `MG.drukRegel` in `sim.geef`, met `v` (de stap waarin de logica de druk kreeg); `MG.klus` stuurt
  `drukken` en `kalibratie` als eigen velden.
- **Uitleg per optie** (`def.uitlegVoor`): het duel heet nu Duel en zegt "tegen je eigen Baas".

### Nagekeken zonder iets te vinden
Uitleg, aftellen (3-2-1, een druk geeft "Nog niet"), eindscherm met score, pips, je personage en Verder; overslaan en stoppen
vanuit de pauze; een verborgen tabblad pauzeert (speltijd stil, veld uit beeld, invoer telt niet); scherm draaien (de spellen die
alleen tekenen wat verandert, hebben de doekmaat in hun sleutel en tekenen na een nieuwe maat alles opnieuw); je eigen personage
staat in elk spel (eigen-persoon en de speltests).

### Open
- sneak (7,9), call (7,9), lock (6,8), lookout (5,6) en route (±12 ms processortijd per beeld) blijven zwaar in software. Bij
  sneak en route schuift het hele decor elk beeld; dat kan alleen lichter met een ander ontwerp van het decor (bijvoorbeeld de
  panden van route als vooraf getekende stroken die alleen verschuiven), en dat maakt het beeld anders. Niet gedaan.
- Op deze machine kon ik geen betrouwbare beelden per seconde bij 4 keer vertraging meten. Een herhaling op een rustige machine,
  liefst met GPU, is nodig voor een oordeel over vloeiendheid.
- Een eindscherm zonder `naAfloop` (alleen in tests) kan met een doorgehamerde Spatie meteen sluiten. In een echte klus staat
  Verder uit tot de server antwoordt, dus daar niet.
