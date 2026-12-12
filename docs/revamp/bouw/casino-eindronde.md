# Casino: eindronde (M4-08 en M4-09, 12 december)

Wat er in de eindronde van het casino veranderd is, met de cijfers. Alles lokaal op een eigen server (poort 5548, database
`ow_m408_eind`), op een machine met 2 kernen die gedeeld wordt met andere bouwers. Elke meting staat met de belasting erbij
(loadavg over 1 minuut); bij een belasting boven 2 is de machine overbezet en zijn de tijden te hoog.

## 1. Css-budget

| | voor | na |
|---|---|---|
| Bundel `casino.css` (lobby, schil, grenzen, kaart, statistieken, Eerlijk spel) | 113,0 KB (alles, ook alle spellen) | 46,7 KB |
| Per spel erbij | 0 (zat in de bundel) | roulette 14,3 · mijnenveld 7,6 · hoogvlieger 4,7 · kraslot 4,5 · rad 4,2 · slots samen 6,9 · kaarttafel samen 12,4 + per kaartspel 2,0 tot 3,8 KB |
| Meeste css tegelijk geladen in één spel | 113 KB | 62,9 KB (videopoker: basis + kaarttafel + videopoker) |
| Alles samen (ongecomprimeerd) | 113,0 KB | 113,5 KB |

- Een spel laadt nu alleen zijn eigen stijl (`css/spel/`, bundels `casino-<spel>.css`, gedeeld `casino-slot.css` en
  `casino-kaarten.css`). Het budget van 90 KB voor wat een speler laadt wordt ruim gehaald; de som van alle bestanden is gelijk
  gebleven (er was weinig echt dubbel: de inzetstapper van Mijnenveld, Hoogvlieger en Krasloten stond al één keer, de kaartspellen
  delen al één tafelbestand). Echt ongebruikt waren alleen de regels voor "Binnenkort" en de dode regels die door de volgorde
  nooit golden (zie hieronder); die zijn weg.
- Beeld voor en na: schermafdrukken van de lobby en alle twaalf spellen (rust en na één ronde) op 390 en 1440 met een vast
  serverzaad, pixel voor pixel vergeleken. Na de splitsing veranderde de cascade bij drie kaartspellen (hun bestand stond in de
  oude bundel vóór de tafel): Bijzetten bij blackjack, de handen en Ongedaan/Herhalen bij baccarat. Die regels werden vroeger
  door de tafel overschreven en zijn verwijderd; daarna is elk spel in rust gelijk aan voor (0,000% verschil, op baccarat na
  0,095%, gelijk aan de ruis tussen twee meetrondes voor de wijziging). Verschillen na een ronde komen alleen van uitslagen die
  niet vast liggen (rad, baccarat, videopoker verschilden ook tussen twee rondes vóór de wijziging) en van de bewuste
  woordwijzigingen hieronder.
- Daarna bewust veranderd (eenheid): de inzetstapper van Mijnenveld, Hoogvlieger en Krasloten ziet er nu uit als die van de
  kaartspellen, de knop Auto van Hoogvlieger als de andere tweede knoppen, en de lucht van Hoogvlieger op de computer heeft een
  lijst zoals de andere speelvelden.
- Css-controle (`tests/eenheid/css.test.js`): de losse kleuren in de casinobestanden zijn nu beeld (`/* beeld */`, zoals kern,
  slot en roulette al hadden), z-index via `--stapel-*`, het breekpunt van 360 px en de letters van Eerlijk spel zijn opgelost.
  Over: lettermaten in px en onder 12 px op de tafels (9 tot 11 px op het vilt, 56 en 72 px voor de teller van Hoogvlieger).
  Die veranderen het beeld en zijn niet aangepast.

## 2. Geluid

`geluid.klank(naam, fn)` bestaat; Mijnenveld, Hoogvlieger, Krasloten en Rad meldden zich al aan en gebruiken nu hun eigen klanken.
De slots hebben geen eigen kanaal en compressor meer: hun recepten gaan als `sl.<naam>` door kanaal Casino (sterkte × 0,73, zodat
de verhouding met de rest gelijk blijft). Kaarten: `kaart` bij elke kaart die gedeeld wordt en `omdraai` als een kaart opengaat,
op het moment dat het in beeld gebeurt (`geluid.op`: meteen vast op de audioklok, zonder rAF). Tegen lawaai: 12 stemmen, dezelfde
naam niet binnen 50 ms en hooguit 4 keer per 250 ms, hooguit 8 geluiden die binnen 100 ms beginnen; feest gaat altijd voor.

## 3. Open verzoeken

| Verzoek | Stand |
|---|---|
| `schil.actie` geeft bij een fout de ronde terug | Ja: met `_fout = code`; geen `toon` meer vanuit de schil |
| Kaartspellen via `schil.actie` | Ja: `K.actie` is nog alleen "één tegelijk en de volgende stap" en roept `schil.actie` aan; Mijnenveld en Hoogvlieger ook |
| Zevende stempel geeft een kraslot | Server deed het al; de browser telde hem niet en zei het niet. Nu wel; de doorlooptest controleert het |
| Automatisch spelen bij Hoogvlieger | 10 of 25 vluchten, stopgrens zoals de slots, stopt bij 20× winst; spatie of de hoofdknop stopt |
| Spanningsrand Suikerbaron | Bewust weggelaten (kop van spel-suikerbaron.js): alle kolommen vallen tegelijk, een rand zou alleen "bijna" zeggen |
| Krasloten: vakken pas na krassen | Blijft zoals het is (besluit groepseigenaar); de todo in kraslot.test.js blijft staan |

## 4. Eenheid

- Lobby en alle spellen dezelfde schil: kop (terug, naam, saldo, geluid, ⋯), balk onderin met de inzet links en de hoofdknop rechts
  met het bedrag erin, de vaste regel "Spelgeld · 18+ · …" met "Netto deze sessie".
- Woorden gelijkgetrokken: "Inzet" (Krasloten zei "Lot van"), "Niets terug" (de slots zeiden "Geen winst"), de hoofdknop houdt
  zijn naam na een ronde ("Beginnen" in plaats van "Nog een keer", wat te dicht bij "Nog één keer" zat; "Koop een lot" in plaats
  van "Nieuw lot").
- Toetsen overal gelijk: spatie = hoofdknop (nieuw bij Mijnenveld en Krasloten), + en − of pijl omhoog en omlaag = inzet (nieuw bij
  Mijnenveld en Krasloten, pijlen nieuw bij Hoogvlieger), Esc = naar de uitslag, cijfers = fiche (nieuw bij roulette, baccarat had
  het al). "Zo werkt het" heeft overal dezelfde opbouw met een blok Toetsen.
- Niet gelijkgetrokken: de balk van de slots houdt zijn ronde knoppen rond Draai (snelheid, −, Draai, +, Auto, ⋯); de plek van de
  uitslag verschilt per speelveld (bord op het vilt, strook boven de kast, kaartje op het bord). Dat is een ontwerpkeuze per spel.

## 5. Lobby en overgang

Alle twaalf spellen speelbaar, met cover en het echte percentage ("99,58% terug", "97,3% terug"). Een tik op een tegel laadt de
bundel al bij pointerdown; de schil (kop, balk, spelgeldregel) staat er in dezelfde tik als de navigatie en het spel komt erin
zodra de bundel er is (tot dan de cover dof in het veld, geen laadscherm). Zwaar werk (sprites, atlas) deden de spellen al na het
eerste beeld en bewaren ze tussen twee keer openen.

## 6. Prestaties

Gemeten met `tests/speel/casino/meet-prestatie.js` (telefoon 390 × 844, DPR 3, aanraken, processor 4× vertraagd via CDP,
headless Chromium zonder echte GPU). Machine: 2 kernen, belasting (loadavg 1 min) 4,6 tot 7,1 tijdens de metingen: de machine
was steeds 2 tot 3,5 keer overbezet door andere bouwers. Geen enkel getal hieronder is daarom een oordeel over een echte telefoon;
de eis (gemiddeld ≥ 58 fps, 0 lange frames boven 50 ms) is hier niet te meten en niet gehaald.

**Derde meting, op een rustige machine** (12 december 11:31, net na een herstart, één andere bouwer actief; belasting 1,2 bij
de start, 3,4 aan het eind, oplopend door de meting zelf; alle wijzigingen hieronder zitten erin). Dit zijn de beste cijfers:

| Spel | tik tot speelbaar koud / warm (ms) | fps | p95 (ms) | > 33 ms | LoAF > 50 ms (max) | belasting |
|---|---|---|---|---|---|---|
| Roulette | 674 / 133 | 52,9 | 33 | 1,8% | 2 (84) | 1,2 → 1,3 |
| Suikerbaron | 170 / 123 | 50,2 | 33 | 4,2% | 1 (72) | 1,3 |
| Visdief | 92 / 72 | 54,0 | 33 | 1,2% | 0 | 1,3 → 1,4 |
| Gouden Draak | 156 / 75 | 58,0 | 17 | 1,2% | 0 | 1,4 |
| Hoogvlieger | 109 / 98 | 26,2 | 50 | 48,8% | 1 (52) | 1,4 → 1,7 |
| Mijnenveld | 379 / 103 | 36,1 | 67 | 26,8% | 2 (62) | 1,7 → 2,1 |
| Krasloten | 376 / 139 | 47,8 | 50 | 8,5% | 3 (157) | 2,1 → 2,2 |
| Blackjack | 184 / 51 | 56,6 | 33 | 1,3% | 2 (53) | 2,2 → 2,5 |
| Hold'em | 185 / 123 | 55,9 | 33 | 1,8% | 3 (110) | 2,5 → 3,3 |
| Videopoker | 185 / 39 | 55,7 | 33 | 3,6% | 1 (98) | 3,3 → 3,5 |
| Baccarat | 192 / 65 | 58,2 | 17 | 0,4% | 1 (56) | 3,5 → 3,4 |
| Rad | 572 / 60 | 28,2 | 67 | 40,5% | 3 (61) | 3,4 |

Warm haalt elk spel ruim de 300 ms (39 tot 139 ms), koud elk spel de 1 s (lokaal). Gouden Draak en Baccarat halen de 58 fps,
de andere slots en de kaartspellen zitten op 50 tot 57. Hoogvlieger (26) en Rad (28) blijven ver onder de eis, ook rustig: daar
zit het werk in rasteren van het grote doek zonder GPU (JavaScript per frame 5 ms). Lange frames boven 50 ms komen nog in elk spel
voor behalve Visdief en Draak (eis: 0). Eerdere metingen op een drukke machine:

**Tik tot speelbaar** (ms: schil in beeld / spel bruikbaar; koud = bundel van het spel nog niet geladen, warm = tweede keer).
Bij de slots en Hoogvlieger was "koud" al half warm: ze staan bij een nieuwe speler in Jouw spellen en laden in rust vooraf.

| Spel | koud (1e meting, last 4,6-5,7) | koud (2e meting, last 4,6-7,1) | warm (1e) | warm (2e) |
|---|---|---|---|---|
| Roulette | 397 / 1076 | 431 / 1106 | 102 / 172 | 82 / 118 |
| Suikerbaron | 179 / 211 | 231 / 280 | 110 / 149 | 118 / 146 |
| Visdief | 127 / 128 | 99 / 131 | 112 / 127 | 97 / 113 |
| Gouden Draak | 185 / 225 | 168 / 205 | 154 / 204 | 82 / 138 |
| Hoogvlieger | 117 / 141 | 60 / 106 | 99 / 167 | 101 / 162 |
| Mijnenveld | 35 / 578 | 69 / 514 | 104 / 150 | 156 / 192 |
| Krasloten | 20 / 483 | 52 / 558 | 158 / 268 | 152 / 255 |
| Blackjack | 45 / 449 | 47 / 323 | 32 / 91 | 118 / 154 |
| Hold'em | 41 / 332 | 39 / 287 | 97 / 145 | 37 / 201 |
| Videopoker | 32 / 629 | 55 / 309 | 68 / 158 | 50 / 120 |
| Baccarat | 55 / 298 | 60 / 424 | 102 / 194 | 52 / 138 |
| Rad | 40 / 610 | 48 / 713 | 107 / 126 | 150 / 175 |

Warm haalt elk spel de 300 ms (91 tot 268 ms); koud staat de schil er binnen 20 tot 430 ms en is het spel binnen 1,1 s bruikbaar
(lokaal, zonder 4G). `kern.test.js` (lobby naar roulette, warm, 4× vertraagd) slaagt nu ook op deze machine (was 642 en 733 ms).

**Beelden tijdens één ronde** (alle rAF-frames van de tik tot de uitslag): eerste meting (vóór de ingrepen hieronder) → tweede.

| Spel | fps | p95 frame (ms) | frames > 33 ms | lange frames > 50 ms (LoAF, max ms) |
|---|---|---|---|---|
| Roulette | 40,3 → 35,6 | 50 → 83 | 12% → 12% | 4 (182) → 3 (225) |
| Suikerbaron | 45,7 → 47,3 | 50 → 50 | 9% → 6% | 2 (80) → 2 (79) |
| Visdief | 40,4 → 43,1 | 67 → 50 | 13% → 12% | 2 (102) → 2 (78) |
| Gouden Draak | 39,6 → 48,0 | 67 → 50 | 17% → 7% | 2 (75) → 0 |
| Hoogvlieger | 20,9 → 19,6 | 100 → 100 | 56% → 64% | 3 (67) → 2 (68) |
| Mijnenveld | 27,4 → 34,2 | 100 → 83 | 37% → 23% | 2 (69) → 2 (63) |
| Krasloten | 30,7 → 31,0 | 67 → 83 | 22% → 26% | 4 (218) → 6 (117) |
| Blackjack | 38,0 → 38,8 | 50 → 67 | 20% → 18% | 6 (203) → 5 (157) |
| Hold'em | 38,6 → 49,1 | 50 → 33 | 16% → 7% | 6 (177) → 3 (164) |
| Videopoker | 42,5 → 43,8 | 50 → 67 | 12% → 11% | 5 (176) → 5 (138) |
| Baccarat | 52,1 → 47,8 | 33 → 33 | 4% → 5% | 4 (77) → 6 (133) |
| Rad | 16,1 → 18,0 | 117 → 117 | 71% → 65% | 0 → 3 (75) |

**JavaScript per frame** in de canvasspellen (bord.js meet het zelf): gemiddeld 0,5 (roulette) tot 5,1 ms (rad), p95 1,2 tot 24 ms,
bij een frametijd van gemiddeld 27 tot 72 ms. Het werk in de lus is dus klein; de rest van de frametijd gaat op aan rasteren en
samenstellen zonder GPU (een heel scherm van 1170 × 2532 pixels per frame in software) op een overbezette machine. Rad en Hoogvlieger
hebben de grootste doeken (bijna 0,5 MP) en zakken het verst weg; de lange frames bij de kaartspellen komen van het tekenen van
kaartgezichten (5 tot 16 ms per gezicht bij 4× vertraging).

Ingrepen:
- Hoogvlieger: de drie luchtlagen over elkaar zijn één verloop met gemengde kleuren (zelfde beeld, één vulling in plaats van drie
  doeken over het hele scherm); een css-variabele die elk frame op het hele spel werd gezet (en nergens gebruikt) is weg.
- Mijnenveld: de stille vakjes staan samen met de basis op één doek; per frame één kopie plus alleen de bewegende vakjes
  (was 50 geschaalde tekeningen per frame).
- Rad en roulette: tijdens het draaien eenvoudiger schalen (`imageSmoothingQuality` laag, stil weer hoog), het rad één veegkopie
  in plaats van twee.
- Kaartspellen: een kaartgezicht wordt getekend op het moment dat de kaart op zijn kant staat, niet alle gezichten in de tik van
  het antwoord.
- bord.js: één meetdoek voor labels in plaats van een nieuw doek per label. Geluid: kaartgeluiden direct op de audioklok, zodat
  de planner geen rAF meer draait op een stille tafel.

Niet gedaan: de doeken van Rad en Hoogvlieger kleiner maken (DPR omlaag) of hun sterrenlaag in delen tekenen. Dat verandert het
beeld en is pas zinvol na een meting op een echte middenklasse telefoon (07 hoe-we-testen 13).

### Gerichte ronde Hoogvlieger en Rad (12 december, na besluit groepseigenaar)

Meting met `tests/speel/casino/meet-zwaar.js`: drie vluchten tot 3,00× of de knal (met nabeweging) en drie draaien van het rad,
telefoon 390, DPR 3, processor 4× vertraagd, alle frames van de tik tot het doek stilstaat. Machine na een herstart, één andere
bouwer met browsertests actief.

| | voor | na (1e) | na (2e) |
|---|---|---|---|
| Hoogvlieger | 27,3 fps · p95 67 ms · 38,7% > 33 ms · 3 LoAF > 50 (max 121) · last 2,3→3,4 | 44,7 fps · p95 50 · 9,7% · 1 LoAF (59) · last 3,1→3,2 | 54,1 fps · p95 33 · 1,9% · 0 LoAF · last 3,3→2,8 |
| Rad | 42,8 fps · p95 50 ms · 11,3% · 2 LoAF > 50 (max 145) · last 3,4→3,2 | 47,3 fps · p95 33 · 7,4% · 0 LoAF · last 3,2→3,3 | 50,8 fps · p95 33 · 4,2% · 0 LoAF · last 2,8→2,7 |

Het doel (≥ 50 fps, geen frame boven 50 ms) wordt gehaald in de rustigste meting. De uitkomst schommelt met de belasting
(belasting boven 2 = machine overbezet). Losse frames boven 50 ms (max 67 tot 83 ms) zijn er bij belasting 3 nog. Long-animation-frames
boven 50 ms zijn er niet meer, op één na in de eerste meting.

Wat er veranderd is:
- Sterren: geen doek van twee schermhoogtes meer dat elk beeld over het hele scherm wordt samengesteld, maar een lijst sterren
  (zelfde plekken, groottes en kleuren) met zes kleine vooraf getekende sterretjes; alleen de zichtbare.
- Verlopen: de lucht komt uit een cache (stap 1/64), het vlak onder de curve gebruikt één vast verloop met de transformatie op
  de plek; geen nieuw verloop per beeld.
- Rad: de achtergrond met de 28 lampjes staat vooraf in de twee standen (om en om); per beeld één kopie in plaats van basis
  plus 28 lampjes. Het rad zelf was al één gedraaide bitmap.
- Beide doeken intern hooguit 1,5 keer de css-maat (`maxDpr` in bord.js).
- Lange frames bij de eerste tik kwamen van het maken van de AudioContext (29 ms bij 4× vertraging) en de ruisbuffer: de context
  wordt nu in rust gemaakt na het openen van het spel, de ruis in rust vooruit berekend.
- Geen schaduw- of vervagingsfilters (waren er niet). Tekst in de DOM werd al alleen bijgewerkt bij een andere waarde.
- Geprobeerd en teruggedraaid: alleen de ring rond de schijf opnieuw tekenen (met een clip; in software trager, 34 fps) en het
  doek een eigen laag geven (`will-change`; geen winst).

Beeld: schermafdrukken voor en na (rust, in beweging, uitslag; 390 en 1440). Rust Rad 0,000% verschil, Hoogvlieger 0,1 tot
0,9% (sterren een halve pixel anders afgerond; de knop "Opstijgen" past nu naast de stapper, die werd afgekapt). In beweging
gelijk op het oog.

## Weektoernooi: na de lancering

Het weektoernooi (M4-08 in het bouwplan, 07 §3.4) gaat niet mee in de lancering (besluit groepseigenaar, 12 december). In het
spel staat nergens meer een toernooi: de kaart noemt geen punten voor een toernooi meer, statistieken noemen alleen rad en
uitdagingen. In code blijft alleen een filter op rondes van soort `toernooi` (stats.js), zodat het later kan aanhaken.

## 7. Tests

Op de eigen server (poort 5548, database `ow_m408_eind`, daarna weggegooid), één bestand tegelijk:
- Browser: eindronde 2/2, kern 6/6 (ook de 300 ms), lobby 5/5, roulette 4/4, suikerbaron 6/6, draak 6/6, visdief 6/6, blackjack 4/4,
  holdem 4/4, videopoker 4/4, baccarat 4/4, mijnenveld 4/4, hoogvlieger 4/4, kraslot 3/3 + 1 todo (kraslot per kras, zie onder),
  rad 3/3, grenzen 6/6, stats 2/2, eerlijk 3/3, kaart 3/3.
- Server (eigen poort 5549 via `OW_CASINO_POORT`): casino-extra 11/11, geheim 1/1, grootboek 3/3, hoogvlieger 3/3, protocol 9/9,
  rondes-1 1/1. `npm run casino:sim`: "Alle regels kloppen." Eenheid: kern-regels 9/9, kern-bundel 8/8, casino-bron 5/5; css.test
  rood, voor het casino nog alleen lettermaten (zie 1).
- Hersteld in tests: kern (roulette staat niet meer in Jouw spellen), lobby (eerste bezoek komt uit grenzen.js, echt percentage).
  Hoogvlieger test 1 faalde wisselend: `X-OW-Tijd` van de long-poll `wacht` gaf de aankomsttijd, niet de tijd van het antwoord
  (ook de klok van de browser liep daardoor achter). Nu gezet bij het antwoord (server/routes/casino.js).

## Krasloten: waarom de vakken nog in het antwoord zitten

Een kraslot is een eenklapsronde: de motor (gedeeld/casino/kraslot/v1.js, niet te veranderen) trekt de hele kaart in één keer
en de server boekt de uitbetaling meteen. Alleen `zicht.vak` weglaten helpt niet: het antwoord heeft ook `uit`, en het saldo
(`tegoed`) staat al ná de uitbetaling met `nog_te_zien` = de prijs, ook in `/api/casino/open` en de geschiedenis. Netjes is:
het kraslot als keuzeronde (status open, `actie kras` met een bitmasker geeft de geopende vakken, de laatste kras rondt af),
met het saldo vóór de uitbetaling tot de ronde klaar is. Dat raakt de transactie, `open`, `gezien`, de hervatting en de tests:
ongeveer een bouwersdag. De uitkomst ligt nu al vast voor je krast, dus spelen met kennis kan niet; wie de netwerktab leest,
ziet alleen eerder wat hij gaat krassen.
