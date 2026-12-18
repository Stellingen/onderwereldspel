# Personage, ronde 2 (18 december, avond)

Lees eerst: `docs/revamp/bouw/afwerkronde-2.md` (regels en grenzen), het hoofdstuk "Besluit eigenaar, 18 december: nieuw personage" in `docs/revamp/bouw/STIJL.md`, `docs/revamp/bouw/overleg/personage.md` (parameters, ankers, het voorbeeld van de bomber) en `docs/revamp/bouw/garderobe.md` (elk stuk met zijn tekenbriefje). Bekijk met de Read-tool `docs/revamp/bouw/beeld/persoon-5.png` en `persoon-5-gezicht.png`: dat is de stand na ronde 1.

## Oordeel van de groepseigenaar over ronde 1
Goed: echte verhoudingen, volume, dezelfde man door vijf leeftijden, een echt profiel, de overjas valt recht. Op 150 px en kleiner leest hij als een man.
Niet goed genoeg:
- Het gezicht van dichtbij (400 px) is een brede, afgeronde doos met kleine oogjes, een masker van klei. De schedel mist vorm (slapen, jukbeenderen, kaakhoek, kin), de oren zijn puntige flappen, het haar is een helm, de baard van zestig een grijs lapje.
- Handen zijn wanten. Van opzij is de romp een plank.
- De bomber is een vlak. Stof mist plooien en naden.

## Wie doet wat (blijf in je eigen bestanden)
| Wie | Deel | Bestanden |
|---|---|---|
| PC1 | hoofd: schedel, gezicht, oren, haar, baard, wenkbrauwen, de vijf leeftijden in het gezicht, littekens en tatoeages in hals en gezicht | `public/klik/src/persoon/man/man-hoofd.js`, `man-haar.js` |
| PC5 | integrator: lichaam, handen, profiel, houdingen en looppassen voor de minigames, het register waar snitten zich aanmelden, en het spel laten tekenen met `OW.Man` (`Persoon.beeld`, `beeldNu`, `vooraf`, sprites, `willekeurig`: voorbijgangers en tegenspelers zijn ook mannen uit dit model) | `man-kern.js`, `man-lijf.js`, `man-zij.js`, `man-kleding.js` (alleen het register en de drie voorbeeldoutfits), `persoon-beeld.js`, `persoon-sprites.js`, `persoon-canvas.js`, `persoon-lijst.js`, `public/klik/bundels.json` |
| PC6 | kleermaker boven: plekken `bovenlijf`, `jas`, `overjas` | `man/snit-boven.js` (en zo nodig `snit-jas.js`, `snit-overjas.js`) |
| PC7 | kleermaker onder en leer: plekken `broek`, `schoenen`, `riem`, `tas`, `handen` | `man/snit-onder.js`, `snit-schoenen.js`, `snit-bij.js` |
| PC8 | hoofd en sieraden: plekken `hoofd`, `gezicht` (brillen), `mond` (grills), `oor`, `nek`, `pols`, `ring` | `man/snit-hoofd.js`, `snit-sieraad.js` |

## Afspraken
- **Register.** PC5 zet binnen het eerste kwartier in `man-kleding.js` een register neer en schrijft het in het overlegbestand: `OW.Man.snit(id of snitnaam, { plek, laag, voor(ctx, m, stuk), zij(ctx, m, stuk) })`, waarbij `m` de maten en ankers van de man op zijn leeftijd geeft en `stuk` de kleur en variant uit de catalogus. Kleermakers schrijven tot dan tegen dit voorstel en passen zich aan wat PC5 opschrijft. Alleen PC5 wijzigt `man-kern.js`, `man-lijf.js`, `man-zij.js` en `man-kleding.js`; heb je een anker of maat nodig die er niet is, vraag het in het overlegbestand en ga door met wat er is.
- **Elk stuk van voren én van opzij.** Eerst alle stukken van voren, dan opzij.
- **Stof.** Elk stuk heeft vorm: naden, boorden, kraag, sluiting, zakken, plooien bij elleboog, taille en knie, een schaduw waar het over iets anders valt. Leer glanst, denim heeft stiksel, wol is mat, goud vangt licht in één punt. Kleur ingetogen; licht van linksboven; lijnen dun en in de kleur van het vlak.
- **Het past.** Een jas valt over wat eronder zit (trui, overhemd) en is ruimer bij de man van zestig. Teken tegen de ankers, nooit tegen vaste getallen.
- **Klein blijft leesbaar.** Controleer elk stuk ook op 128 px hele man en 48 px rondje.
- **Aanzetten.** Is een stuk getekend, zet zijn id dan in `GETEKEND` in `gedeeld/persoon/catalogus.js` (alleen die lijst; de rest van de catalogus is van PC2) en draai `node gedeeld/persoon/catalogus.js`. Zolang het nieuwe model nog niet in het spel tekent, houdt PC5 bij welke lijst geldt; lees zijn aanwijzing in het overlegbestand.
- **Zelf kijken.** Maak met een eigen script in je kladmap een blad van je stukken op de man van 20, 40 en 60 (voor en opzij), bekijk het elke ronde met de Read-tool en verbeter. Minstens vier rondes. Zet je eindblad in `docs/revamp/bouw/beeld/` (`persoon-6-<jouw deel>.png`).
- **Tekentijd.** Een hele man met kleren mag eenmalig tot ongeveer 15 ms kosten (het beeld wordt bewaard); een beeld per frame in een minigame komt uit de voorraad.
- Geen religieuze kleding of symbolen, geen merken, geen jurken of rokken.
- /game moet op elk moment blijven laden. Draai alleen je eigen tests. Niets committen.

## Eindantwoord
Hooguit 12 regels: wat af is (aantallen per plek), het pad van je blad, wat je zelf nog zwak vindt, tekentijd, tests, en wat een ander moet doen.
