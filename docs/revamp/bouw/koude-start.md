# Koude start van /game (A2-4, 12 december avond)

Doel: een koude /game binnen FEITEN §11.1, zonder dat er iets anders uitziet. Gemeten op een eigen server (poort 3340),
voor = de bundelindeling van commit e1bf903 met dezelfde bronbestanden van nu (poort 3341), na = de nieuwe indeling.

## Bytes per bundel (brotli 11, zoals de server)

| Bundel | Voor | Na | Budget (FEITEN §11.1) | Wanneer |
|---|---|---|---|---|
| kern.js | 239 KB | **198,7 KB** | kern + klik ≤ 250 (hard 280) | koud |
| klik.js | 253 KB | weg (zit in kern.js) | | |
| kern + klik samen | **492 KB** | **198,7 KB** | ≤ 250 | koud |
| klik.css | 49 KB br, 304 KB onverpakt | **19,3 KB br, 91 KB onverpakt** | ≤ 20 br, ≤ 110 onverpakt | koud |
| persoon.js (de man, snitten, catalogus, spritebladen; 18 dec) | in kern.js | 142,8 KB br (619 KB onverpakt) | | na het eerste beeld, in rust |
| klussen.css (Klussen, Bajes, kopbeeld) | in klik.css | 4,0 KB | | in rust, of bij /game/straat/klussen en /game/bajes |
| straat.js + .css (Werk, Auto's, Huurmoord) | in kern/klik | 30,9 + 6,3 KB | | bij het pad, alvast opgehaald in rust |
| geld.js + .css | in kern/klik | 46,0 + 7,7 KB | | idem |
| jij.js + .css | in kern/klik | 78,8 + 19,1 KB | | idem |
| stad.js + .css | in kern/klik | 8,8 + 1,7 KB | | idem |
| achtergrond.css, wbj.css | in klik.css | 1,4 en 2,7 KB | | bij het pad |
| mg.js | 178 KB | 170,8 KB | ≤ 120 | bij een minigame (minigamegroep) |
| casino.js | 28,7 KB | 28,7 KB | ≤ 140 | in de lobby |

## Verzoeken

- Terugkerende speler, koude cache, tot speelbaar: `/game`, 3 fonts, `klik.css`, `kern.js` = **6** (was 7). Daarna de
  gegevens van Start (`/api/doelen`, `/api/klus`), na het eerste beeld `persoon.js` en `klussen.css` in rust, en dan de
  bundels van Straat, Geld, Jij en de stad als prefetch (alleen downloaden, niet uitvoeren; niet bij Databesparing of 2G).
- Nieuwe speler extra: `/api/eerste-dag` (Mo), `wbj.css` en `persoon.js` meteen (Wie ben jij heeft de tekenaar nodig), en
  op Start `mg.js` (de eerste klus begint direct na de tik).
- Wie koud op een ander pad binnenkomt (bijvoorbeeld /game/geld/bank) laadt die bundel vóór het tekenen: één verzoek
  meer, het geraamte blijft zo lang staan.

## Rekentijd bij een 4 × trage processor (profiel, mediaan van 3, terugkerende speler, 390 px)

De machine was druk (belasting 12 tot 20 op 2 kernen); de verhouding zegt meer dan de getallen.

| | Voor | Na |
|---|---|---|
| Script uitvoeren vóór speelbaar (eigen tijd in kern.js + klik.js) | 3.026 + 1.659 = **4.685 ms** | **1.831 ms** |
| Ontleden, stijl en opmaak ("program") | 5.248 ms | 2.571 ms |
| Tekenaar van het personage | in de koude start | 1.315 ms, ná het eerste beeld |
| Tijd tot speelbaar (klok) | 8,2 tot 11,6 s | 3,3 tot 5,8 s |

## Hoe het werkt

- `public/klik/bundels.json`: per bundel `paden` (de router laadt hem vóór een pagina op dat pad; het langste pad wint),
  `na` (eerst die bundels) en `rust` (na het eerste beeld). De bundelaar zet die kaart als `OW.bundelKaart` vooraan in
  kern.js. `kern/laad.js` laadt (`OW.laad`), `kern/router.js` wacht erop, `kern/start.js` wacht bij een koude start op
  een ander pad en start de rust. Een link met `data-nav` onder de muis, met focus of ingedrukt laadt zijn bundel al.
- Personage: het eerste beeld (HUD, Start, kopbeelden) komt uit de voorraad van de vorige keer (IndexedDB `ow-beeld`,
  sleutel: versie van de tekenaar, beeld, maat, personage, kast van de server). De tekenaar tekent daarna in hetzelfde canvas,
  dus niets verspringt. Zonder voorraad (nieuw apparaat) blijft de plek gereserveerd tot de tekenaar er is.
- Minigames: `kern/mg-persoon.js` staat als laatste in mg.js en laat `MG.speel` en `MG.klus` wachten op de tekenaar als
  die nog niet geladen is. `persoon-sprites.js` zit nu in persoon.js.
- Oude versies: de server bewaart per bundel de vorige 3 versies, in het geheugen en op schijf (`OW_BUNDEL_MAP`, standaard
  `<tmp>/ow-bundels-<hash>`), dus ook na een herstart. De balk "nieuwe versie" blijft als vangnet.
- Bundeltest (`tests/eenheid/kern-bundel.test.js`): de budgetten hierboven zijn een harde grens voor kern.js, klik.css en
  casino.js; elke pagina en elk tekstbestand staat in precies één bundel; elk pad van een latere bundel staat in zijn kaart.
  Voor mg.js geeft de test een melding (de minigamegroep werkt eraan).

## Geen beeldverschil

Schermbeelden voor (3341) en na (3340) op 390 en 1440 px, Nacht, elf schermen (Start, Klussen, Werk, Bank, Bezit, Jij,
Uitrusting, Lidmaatschap, Maker, Stad, Casino): 22 van 22 paren pixel voor pixel gelijk (drempel 24 op 255).
