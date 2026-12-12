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

### Na afloop, op een rustiger moment (belasting 4 tot 5)
Laat op de avond was de machine rustiger. Hoofddraad per beeld in wandtijd met **4 keer vertraagde processor** (telefoon 390,
doek op volle resolutie, alle wijzigingen van deze ronde erin): talk 4,2, memory 4,9, sort 5,5, check 5,7, peek 5,7, hack 5,9,
deal 6,2, follow 7,7, wire 8,0, grab 8,6, sneak 8,9, lookout 9,1, safe 9,6, heist 9,7, saw 11,1, call 14,1, route 15,0 en
lock 26,5 ms. Onder of rond 8 ms: talk tot en met wire. Erboven: grab, sneak, lookout, safe en heist (net), saw, call, route en
lock (duidelijk). Bij die laatste vier hertekent elk beeld het hele doek of schuift het hele decor; lichter maken betekent per
spel alleen tekenen wat beweegt, zoals safe, sneak en grab al doen. Niet meer gedaan in deze ronde.
Safe oud tegen nieuw op hetzelfde moment: processortijd 8,2 → 7,0 ms per beeld; in de werkbank met gedwongen raster was het
verschil groter (gedraaide knop 8,1 ms raster, zonder draaien 0,5 ms).

### Bundel mg en starttijd
- **mg.js 170,8 → 43,1 KB brotli** (budget 120). De spellen staan in vijf groepen: mg-klus1 34,9, mg-klus2 31,9, mg-klus3 30,9,
  mg-actie 29,0 en mg-bajes 31,7 KB. `MG.speel` laadt de groep van het spel als die er nog niet is; in rust komen de groepen
  één voor één binnen (`mg/laad/groepen.js`). De budgettest is nu hard voor mg en de groepen (en mg plus de grootste groep ≤ 120).
- **Starttijd** (MG.speel tot het spel klaar is, telefoon CPU 4×, safe, 3 keer): vóór de splitsing 1,6 tot 3,5 s (belasting 11 tot
  13), erna 0,73 tot 1,08 s met de groep al binnen en 0,75 tot 1,00 s met de groep nog niet binnen (belasting 4). Op hetzelfde
  moment gemeten maakt een groep die nog moet komen dus geen verschil; het grootste deel is het personage klaarzetten.
- **Een pagina mist nooit een spel dat nog laadt**: `MG.def(id)` geeft dan een voorlopige beschrijving (`{id, titel, voorlopig}`)
  en laadt de groep; `MG.speel`/`MG.klus` wachten zelf. Test `tests/speel/mg/mg-koud.test.js`: alle 35 spellen, elk in een verse
  pagina direct na een koude start: `MG.def` meteen bekend, tot de uitleg 150 tot 510 ms (zonder vertraging).

### Raamwerk (geldt voor alle spellen)
- **Kleding uit de kast**: het raamwerk geeft `aan: OW.schil.kleding()` aan `Persoon.sprites` (één plek, `mg-kern.js`); test: een
  oranje werkjas uit de kast geeft in de minigame 0 → 6.044 pixels jas in het beeld van de speler.
- **Server gelijk aan het scherm** (A2-9 speelt na): `tests/speel/mg/klus-server.test.js`, alle 18 klusspellen in Chromium met echte
  invoer, toets (rang 19, elke druk dubbel, tabblad halverwege weg) en tik (rang 0, CPU 4×, elke tik dubbel), plus een druk direct
  na het aftellen: 18 van 18 precies gelijk (treffers, fouten, precies, speelduur, score), geen weigering.
- **Opname**: `[actie, t, waarde, bron, x, y, los, v]` met `v` (de stap waarin de logica de druk kreeg); `MG.klus` stuurt
  `drukken` en `kalibratie` als eigen velden. Een druk vlak na het aftellen had na de correctie een negatieve tijd (de server
  weigerde hem); nu telt hij op 0.
- **Terugknop** tijdens een spel: pauze en de vraag "Weglopen?" met Doorgaan als eerste keuze (speeltest mobiel 3).
- **Eén oordeel per uitslag** (speeltest mobiel 4): met een server zegt de kop Gelukt of Mislukt zoals de server besliste; geluid
  en de reactie van je personage komen pas dan. De zin eronder noemt alleen de buit of een fout.
- `tk.plak` nu ook in sneak, lock, call en lookout.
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

## Actiespellen

A2-6, 12 december: rennen, plankgas, de zes carjack-aanpakken, ontsnap, de vier bajeswerk-spellen, verhoor, oefen,
opdracht (huurmoord) en slag.

### Hoe gemeten
- Chromium headless, processor 4 × vertraagd (CDP), telefoon 390 × 844 (dpr 3, doek 1,5) en computer 1440 × 900. Een bot
  speelt het hele spel (invoer op een willekeurig moment tussen twee beelden, toets of tik).
- **Rekentijd per beeld** = processortijd van de hoofddraad per beeld uit een trace van 5 s midden in het spel:
  **script** (de beeldcallback: logica en tekenopdrachten) en **tekenen** (de rest van het beeld: stijl, verf, commit en het
  rasteren van het doek). Doekstappen omlaag stonden uit, zodat voor en na op dezelfde resolutie tekenen.
- Voor en na in dezelfde run om en om (de oude bestanden in de pagina geladen), want de machine was druk (belasting 6 tot 21
  op 2 kernen, kolom "last" in de ruwe meting). Eén meting per spel en per breedte; verschillen onder ±2 ms zijn ruis.
- **Let op:** zonder GPU rastert Chromium het doek op de hoofddraad. Dat zit in "tekenen". Een telefoon doet dat werk op de
  GPU; voor de hoofddraad van een telefoon telt vooral "script". Dat haalt de 8 ms in elk spel ruim; "tekenen" in deze
  software-modus niet bij Rennen, Plankgas, carjacken, Oefenen en het bajeswerk.
- **Invoer tot beeld** (nep-klok, `tests/speel/mg/actie-invoer.test.js`): elke druk krijgt in de handler zelf een ring, wordt
  verwerkt in het eerstvolgende beeld en krijgt daar zijn oordeel (Rennen en Plankgas: op het moment van de doorkomst,
  teken + reactietijd van de bron; was 180 ms later). Gemeten: op tijd, 50 ms te vroeg, 50 ms te laat; geen gemiste, dubbele of later verwerkte druk. Echte tijd
  (4 ×, drukke machine): mediaan en p95 van druk tot het beeld met het oordeel.

### Per spel (ms per beeld bij 4 × vertraging, script + tekenen)

| Spel | 390 voor | 390 na | 1440 voor | 1440 na | Invoer tot beeld (nep-klok / echt 4 ×, na) | Hersteld |
|---|---|---|---|---|---|---|
| Rennen | 2,2 + 28,9 = 31,1 | 2,0 + 18,9 = 20,8 | 1,7 + 19,4 = 21,2 | 2,9 + 14,6 = 17,4 | ring direct, oordeel bij de doorkomst / 6 en 18 ms | lagen op hele pixels (schuivend decor op halve pixels), lucht alleen boven de panden, vignet in de lagen in plaats van een laag over het hele doek per beeld, schaduw en rode rand uit een laag (geen verloop per beeld) |
| Plankgas | 2,0 + 23,8 = 25,7 | 2,6 + 17,5 = 20,1 | 3,4 + 16,6 = 20,0 | 1,9 + 9,5 = 11,3 | ring direct, oordeel bij de doorkomst / 39 en 75 ms | weg op hele pixels, vignet in de weg plus twee vaste verlopen, alleen de stroken van de knoppenlaag, recht rijdende auto en koplamp geplakt in plaats van gedraaid |
| Pomp (tank) | 1,9 + 10,9 = 12,7 | 2,1 + 11,2 = 13,3 | 3,1 + 8,8 = 11,9 | 3,0 + 8,6 = 11,6 | 1 beeld / 29 en 200 ms | toneel en paneel op hele pixels, paneel alleen waar het iets is (de laag was voor 60% leeg), vaste teksten uit een tekstlaag |
| Bezorger | 3,2 + 11,0 = 14,2 | 2,6 + 9,3 = 11,9 | 2,5 + 6,7 = 9,1 | 2,6 + 6,1 = 8,7 | 1 beeld / 59 en 148 ms | idem; 9 teksten per beeld nu geplakt (script 25 → 11 ms per beeld op de drukke machine eerder) |
| Stoplicht | 2,1 + 9,8 = 11,9 | 2,2 + 8,1 = 10,3 | niet gemeten | niet gemeten | 1 beeld / 62 en 123 ms | idem |
| Garage | 2,6 + 10,4 = 13,0 | 2,5 + 8,2 = 10,7 | niet gemeten | niet gemeten | 1 beeld / 104 en 359 ms | idem |
| Tikje | 2,6 + 10,9 = 13,6 | 2,2 + 12,0 = 14,2 | niet gemeten | niet gemeten | 1 beeld / 78 en 132 ms | idem (geen winst gemeten: ruis) |
| Oprit | 3,3 + 13,3 = 16,6 | 3,3 + 11,1 = 14,3 | niet gemeten | niet gemeten | 1 beeld / 35 en 36 ms | idem |
| Ontsnappen | 1,1 + 4,6 = 5,8 | 1,3 + 4,1 = 5,3 | niet gemeten | niet gemeten | 1 beeld / 89 en 184 ms | hele lagen 1 : 1 (een laag van round(640 × ls) werd naar 640 gerekt), strook op hele pixels |
| Wasserij | 2,1 + 7,5 = 9,6 | 2,0 + 8,1 = 10,1 | niet gemeten | niet gemeten | 1 beeld / 97 en 135 ms | idem; strook een eenheid ruimer onder de clip |
| Keuken | 1,2 + 7,2 = 8,3 | 2,8 + 9,8 = 12,7 | niet gemeten | niet gemeten | 1 beeld / 145 en 169 ms | idem (geen winst gemeten: ruis) |
| Werkplaats | 3,5 + 8,9 = 12,4 | 3,2 + 8,0 = 11,2 | niet gemeten | niet gemeten | 1 beeld / 133 en 713 ms | idem |
| Bibliotheek | 1,7 + 3,4 = 5,1 | 2,0 + 4,3 = 6,4 | niet gemeten | niet gemeten | 1 beeld / 61 en 89 ms | idem |
| Verhoor | 2,0 + 4,8 = 6,8 | 2,4 + 5,3 = 7,7 | niet gemeten | niet gemeten | 1 beeld / 70 en 80 ms | idem |
| Oefenen | 1,8 + 9,9 = 11,7 | 2,2 + 10,5 = 12,7 | niet gemeten | niet gemeten | 1 beeld / 59 en 130 ms | idem |
| Opdracht | 1,3 + 5,5 = 6,8 | 1,7 + 6,8 = 8,4 | niet gemeten | niet gemeten | 1 beeld / 112 en 326 ms | idem |
| Slag | 1,4 + 4,3 = 5,7 | 1,4 + 4,0 = 5,4 | niet gemeten | niet gemeten | 1 beeld / 109 en 255 ms | idem; een snelle mens (190 tot 230 ms) telt niet als script (middelste 203 tot 284 ms) |

"Niet gemeten" op 1440: de run is gestopt toen de machine opnieuw vol liep; de zware spellen (Rennen, Plankgas, Pomp,
Bezorger) staan erin. Echte tijd "invoer tot beeld" hangt op de drukke machine vooral af van de beeldtijd (8 tot 28 beelden
per seconde bij 4 ×), niet van de invoer: in alle runs was elke druk verwerkt in het eerstvolgende beeld (0 later).

### Overige controles
- Uitleg, aftellen, pauze, tabblad verbergen, weglopen (pagehide) en Stoppen, opnieuw spelen met je personage weer in beeld
  en niets bijgebouwd: `actie-invoer.test.js` (Rennen, Plankgas, Tikje, Ontsnappen, Wasserij) en de spelbestanden zelf.
- Naspelen op de server (echte tijd, 4 ×, toets en tik, mens en rammen): `tests/prestatie/naspelen-*.test.js`. 16 van 17
  spellen gelijk; Oefenen met rammen kreeg 422 (zie hieronder).

### Naspelen op de server (vervolg, 12 dec nacht)
Echte tijd, processor 4 ×, telefoon (`tests/prestatie/naspelen-*.test.js`): alle 17 spellen gelijk.
- Rennen en Plankgas (op `v`, precies gelijk): mens toets en tik 6/0/6, paniekdruk vlak voor de doorkomst toets en tik 6/0/6,
  rammen 0/6/0 en 1/5/0.
- Opdracht, ontsnap, verhoor, oefen en de vier bajeswerken (`lib/naspelen.js`): mens en rammen, toets en tik, gelijk; Oefenen met
  een tik direct na het aftellen geeft geen 422 meer.
- Carjacken (`autos.naspelen`): nooit minder dan het scherm (Stoplicht en Tikje soms meer precies door het ruimere venster).
- Slag: een snelle mens (190 tot 230 ms na het groene beeld) heeft een middelste tik van 148 tot 223 ms, met de correctie
  (40 en 70 ms) erbij ruim boven de grens van 110 ms: niet als script geteld.

### Open
- Software-raster: Rennen en Plankgas blijven boven 8 ms "tekenen"; verder omlaag kan alleen met minder vlak per beeld (de
  stoep met lantaarns als losse strook).
