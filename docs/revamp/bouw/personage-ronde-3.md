# Personage, ronde 3: beweging (19 december)

Lees eerst: `docs/revamp/bouw/afwerkronde-2.md` (regels en grenzen), het besluit van de eigenaar onderaan `docs/revamp/bouw/STIJL.md`, `docs/revamp/bouw/personage-ronde-2.md`, en `docs/revamp/bouw/overleg/personage.md` (register, ankers, houdingen, wat elke bouwer overdroeg). Bekijk met de Read-tool `docs/revamp/bouw/beeld/persoon-6-lichaam.png`, `persoon-6-boven.png` en `persoon-6-in-het-spel.png`.

## Opdracht van de eigenaar (19 december, 00:46)
"Movement moet beter waar dat kan, animatie ook, vooral voor de minigames. Verder zie je de character vooral in kledingkast of winkel, maar bouw hem wel dus zo goed mogelijk uit."

De man staat nu goed en ziet er goed uit. Hij beweegt nog als een pop met scharnieren. Deze ronde gaat over beweging die gewicht heeft.

## Wat goede beweging hier betekent
- **Gewicht.** Een stap begint in de heup. Het bekken zakt en kantelt, de romp draait tegen de benen in, de schouders tegen het bekken, het hoofd blijft rustig. Een voet komt neer op de hiel, rolt af en zet af op de bal; de standvoet schuift nooit over de grond.
- **Timing.** Geen lineaire overgangen: aanzetten en uitlopen. Een actie heeft een aanloop (even terug), de actie zelf (snel) en een uitloop (doorveren). Rennen heeft een zweeffase.
- **Overlap.** Niet alles beweegt tegelijk: de arm volgt de schouder, de hand de arm, de jaspand en de capuchon lopen een fractie achter en veren na. Een ketting zwaait.
- **Karakter.** Hij is een gangster: zuinig, zwaar, zelfverzekerd. Geen huppel, geen zwaaiende polsen, geen wiegende heupen. Lopen is een rustige, brede tred met de schouders die meerollen; rennen is laag en hard.
- **Leeftijd.** De man van zestig beweegt zwaarder en korter dan die van twintig (zelfde cyclus, andere uitslag en tempo).
- **Direct.** Beweging mag invoer nooit vertragen: de reactie op een tik of toets begint in hetzelfde beeld. Een aanloop zit in de beweging ná het oordeel, niet ervoor.

## Techniek
- De houdingen en looppassen staan in `public/klik/src/persoon/man/man-lijf.js` (ankers per houding en fase), de sprites in `persoon-sprites.js`, de voorraad via `OW.Persoon.vooraf`. De minigames tekenen de speler uit spritebladen; een beeld per frame komt uit de voorraad, nooit een hele man opnieuw tekenen in een spel.
- Meer tussenbeelden mag (een looppas van 12 tot 16 beelden), binnen het geheugen: meet de grootte van een spriteblad en houd de voorraad van één speler met alle bewegingen van één spel onder 6 MB aan pixels; bouw bladen per spel op in rust of bij de uitleg, niet tijdens het spelen (er is een test "niets bijgebouwd tijdens het spelen").
- Kleding beweegt mee via de ankers (`snit-*.js`); een snit die een houding niet volgt, meld je in het overlegbestand bij de naam van de kleermaker en herstel je zelf als het klein is.
- De rekentijd per beeld in een minigame blijft onder 8 ms bij 4 keer vertraagde processor. De naspeeltests (server speelt de invoer na) en de invoertests blijven groen: beweging is beeld, de regels in `gedeeld/mg/` veranderen niet.
- Eén browser tegelijk en sluit hem na elk blad; de machine heeft weinig geheugen en is vannacht twee keer herstart. Schrijf tussentijds in het overlegbestand wat af is, zodat een herstart geen werk kost.

## Wie doet wat (blijf in je eigen bestanden)
| Wie | Deel | Bestanden |
|---|---|---|
| B1 | het bewegingsapparaat: lopen, rennen, sluipen, stilstaan (ademen, knipperen, gewicht verplaatsen), omdraaien, overgangen tussen houdingen, en de hulpjes waarmee anderen een beweging uit sleutelstanden maken (aanzetten, uitlopen, naveren) | `man-lijf.js`, `man-zij.js`, `man-kern.js`, `persoon-sprites.js`, `persoon-beeld.js` |
| B2 | de 18 klusminigames (grab, sneak, talk, lock, lookout, call, hack, saw, heist, wire, deal, sort, peek, route, follow, safe, check, memory): per spel de beweging van de speler bij wat hij doet, en een reactie op raak, mis en klaar | `public/klik/src/mg/teken/` van die spellen |
| B3 | actiespellen en de rest: rennen, plankgas, de zes carjack-aanpakken, ontsnap, de vier bajeswerken, verhoor, oefen, opdracht (huurmoord), slag | `public/klik/src/mg/teken/` van die spellen |
| B4 | kledingkast, winkel, maker en kapper: de man omdraaien (voor, opzij, achter), rustig leven terwijl je kiest, een overgang bij aantrekken en bij een nieuwe leeftijdstrap, het portret in de bovenbalk; en de resten van ronde 2 (de spijkerbroek knikt van voren bij de knie naar binnen, het puntje op de schouder van de bomber, tekentijd van de eerste tekening) | `paginas/jij-uitrusting.js`, `maker.js`, `wie-ben-jij.js`, `jij-uiterlijk.js`, `ui/man-kiezer.js`, `ui/kleding.js`, hun css; `snit-onder.js` en `snit-boven.js` alleen voor de genoemde resten |

B1 levert binnen het eerste halfuur de hulpjes en de namen van nieuwe houdingen en fasen in het overlegbestand; B2, B3 en B4 lezen dat en vragen daar wat ze missen. Alleen B1 wijzigt `man-lijf.js`, `man-zij.js`, `man-kern.js` en `persoon-sprites.js`.

## Laten zien
Beweging beoordeel je niet op één plaatje. Maak per beweging een strip van alle beelden naast elkaar (met een grondlijn en een verticale lijn door het zwaartepunt) en bekijk hem met de Read-tool; maak daarnaast per groep één korte film (mp4, 30 beelden per seconde, 720 px hoog, hooguit 20 seconden; filmen door de klok van de pagina te stappen en per beeld een JPEG te nemen, daarna één keer coderen met ffmpeg) zodat de eigenaar het kan zien: `docs/revamp/bouw/beeld/beweging-<jouw deel>.mp4` en de strips als `beweging-<jouw deel>.png`.

## Eindantwoord
Hooguit 12 regels: welke bewegingen af zijn, de paden van strip en film, rekentijd en geheugen, tests met uitslag, wat je zelf nog zwak vindt, en wat een ander moet doen.
