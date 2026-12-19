# Lidmaatschap: één lijn (L1, 19 december)

Besluit eigenaar: een gratis speler speelt het spel gewoon. VIP en High roller gaan wat sneller, met één getal per maat.
**Gratis 100%, VIP 120%, High roller 140%.** Alles wat per uur gaat, gaat maal dat getal; alles wat duurt, duurt gedeeld
door dat getal. Per klus is alles gelijk. Eén spel, één ranglijst, het label VIP of High roller naast je naam.

De twee getallen staan op één plek: `LIJN` in `gedeeld/regels/lid.js` (`LID.lijn`). Daarvan leiden af: `L` (1 / lijn),
`energiePerUur` en `basistank` (60 en 180 maal de lijn), `loon`, `lidK`, `casinoLimiet` en `witwasPlafond` (de lijn zelf),
en de hulpjes `LID.procent(t)`, `LID.plus(t)` en `LID.korter(s, t)` voor de teksten. `gedeeld/regels/tijden.js` rekent elke
×L-timer met `LID.L`; `reisVer` is nu ook ×L (was een eigen rij 45 / 36 / 15 min).

## Wat lidmaatschap doet: voor en na

| Wat | Waar | Voor (Gratis / VIP / HR) | Na (Gratis / VIP / HR) | Soort |
|---|---|---|---|---|
| Energie-aanvulling per uur | lid.js `energiePerUur`, tijden.js `energie` | 60 / 75 / 90 (125%, 150%) | 60 / 72 / 84 | × lijn |
| Basistank | lid.js `basistank`, bronnen.js | 180 / 225 / 270 | 180 / 216 / 252 | × lijn |
| Klussen, buit en XP per dag | volgt de energie | 100 / 125 / 150% | 100 / 120 / 140% | × lijn (via energie) |
| Wachttijd per klus | tijden.js `klusWacht` | 15 / 12 / 9,75 s (80%, 65%) | 15 / 12,5 / 10,7 s | ÷ lijn |
| Cel | tijden.js `cel`, bronnen.js `celDuurS` | × 1 / 0,8 / 0,65 | × 1 / 0,833 / 0,714 | ÷ lijn |
| Training per niveau | tijden.js `training`, vaardigheid.js | 10 / 8 / 6,5 min (niveau 0) | 10 / 8:20 / 7:09 min | ÷ lijn |
| Trainingsplekken tegelijk | lid.js `trainingPlekken`, routes/training.js | 1 / 2 / 3 | 1 / 1 / 1 | gelijk (telde dubbel met ÷ lijn) |
| Trainingswachtrij | lid.js `trainingWachtrij` | 0 / 1 / 2 | 0 / 1 / 2 | vast gemak |
| Ziekenhuis, hitte −1, witwassen, auto stelen, dealen, huurmoord, familie, vastgoedoverdracht, zaak bouwen | tijden.js schaal `L` | × 0,8 / 0,65 | ÷ 1,2 / 1,4 | ÷ lijn |
| Reizen OV / auto | tijden.js `reisOV`, `reisAuto` | 5 / 4 / 3:15 min | 5 / 4:10 / 3:34 min | ÷ lijn |
| Reizen ver (Kluiszaal, Landhuis) | tijden.js `reisVer` | 45 / 36 / 15 min | 45 / 37:30 / 32:09 min | ÷ lijn (was eigen rij) |
| Loon per uur (baantje) | routes/klusje.js `loon` | gelijk (8,3 × W) | × 1 / 1,2 / 1,4 | × lijn |
| Baantjes tegelijk | lid.js `baantjes` | 1 / 1 / 2 | 1 / 1 / 2 | vast gemak (14 uur per dag voor iedereen) |
| XP-boost +25%, 30 min | lid.js `xpBoost`, routes/doelen.js | 1 per week / 1 per dag / 2 per dag | 1 per week (reeks) voor iedereen | gelijk (extra XP buiten de lijn) |
| Casino inzetlimiet, max uitbetaling, dagwinst, dagverlies | lid.js `lidK`, casino-data.js `limieten` | × 1 / 1,25 / 1,5 | × 1 / 1,2 / 1,4 | × lijn |
| Casino kansen en uitbetaling per ronde | gedeeld/casino | gelijk | gelijk | gelijk |
| Casino uiterlijk (rand, fiches, laken) | lid.js rij `uiterlijk` | geen / goud / zwart | idem | vast voordeel |
| Witwasplafond per dag | lid.js `witwasPlafond`, routes/witwas.js | × 1 / 1,25 / 1,5 | × 1 / 1,2 / 1,4 | × lijn |
| Kas van zaken vol (melding) | lid.js `kasVolUur` | 12 / 18 / 24 u | idem | vast gemak (zelfde netto) |
| Garage | lid.js `garage` | 4 / 8 / 12 | idem | vast voordeel |
| Outfits bewaren | lid.js `outfits` | 2 / 4 / 6 | idem | vast voordeel |
| Dagdoelen ruilen | lid.js `dagdoelenRuilen` | 1 / 2 / 3 | idem | vast gemak |
| Deposito's, koersen, geldstromen, meldingen, zwart naar kluis | lid.js | | idem | vast gemak |
| Doelen en contracten (beloning) | routes/doelen.js | gelijk | gelijk | gelijk |
| Eerste dag (energie × 3) | tijden.js `beginnersdag` | voor iedereen × 3 | idem | gelijk (op de eigen aanvulling) |
| Kans, buit en XP per klus, pakkans | kans.js | gelijk | gelijk | gelijk |
| Kans in minigames | gedeeld/mg | gelijk | gelijk | gelijk |
| Rente, winkelprijzen, zaken, panden, kleding | bank.js, winkel.js | gelijk | gelijk | gelijk |
| Ranglijst | routes/ranglijst.js | één lijst, label bij de naam | idem | vast (label) |
| Penthouse (woning) | data/woningen.js | alleen High roller | idem | vast voordeel (zelfde tank als het landgoed) |
| Pixelstad (plekken, vervoer, crew, missies) | lid.js | dicht tot 25 dec | idem | vast voordeel |

Waarom buit en XP per klus niet ook maal de lijn: een lid heeft al 20 of 40% meer energie, dus 20 of 40% meer klussen. Daar
nog eens × 1,4 bovenop geeft 1,4 × 1,4 = 1,96 × de XP per dag: de top bijna twee keer zo snel. De eigenaar wil "een klein
beetje" voordeel, de grens is ongeveer een derde. Zo blijft één getal ook echt één getal: 140% per uur.

## Simulatie (`npm run sim -- --streng`, zaad 7): groen

| Dag van Peetvader | Gratis | VIP | High roller |
|---|---|---|---|
| gewone speler (5 × per dag de tank leeg) | 83,5 | 72,5 (1,15 ×) | 65,5 (1,27 ×) |
| kernspeler (alleen klussen) | 92,2 | 80,4 (1,15 ×) | 72,5 (1,27 ×) |
| fanatiekeling | 63,0 | 55,0 (1,15 ×) | 49,0 (1,29 ×) |
| gelegenheidsspeler (16 min per dag) | 233,3 | 230,5 (1,01 ×) | 230,3 (1,01 ×) |
| was (12 dec, energie 125 / 150%, extra plekken en boosts) | 84,3 | 69,3 (1,22 ×) | 59,3 (1,42 ×) |

High roller haalt de top 1,27 × zo snel als een gratis speler die even vaak speelt: binnen "ongeveer een derde" (1,33).
Grenzen in de simulatie verlegd (`scripts/sim/balans.js` `GRENS.sneller`, `gedeeld/balans.js` `TEMPO`): VIP 1,15 tot 1,30
→ 1,10 tot 1,25; High roller 1,35 tot 1,55 → 1,20 tot 1,35 (fanatiek en gelegenheid dezelfde bovengrens). De oude grenzen
eisten juist méér voorsprong dan de eigenaar wil. Buit per energiepunt blijft voor leden gelijk aan gratis (verschil −0,4 tot
+0,9%, grens 3%), de geldband blijft binnen 1,25 × (High roller dag 84: € 93 mln, 0,94 × zijn band).
De verhouding is 1,15 en 1,27 en niet 1,2 en 1,4: training, doelen, contracten en opdrachten geven voor iedereen dezelfde
XP, en die tellen mee in de dagen tot de top.

Let op: de gelegenheidsspeler (twee korte sessies) maakt zijn tank niet leeg en heeft dus bijna niets aan de lijn (1,01 ×).
Voor hem scheelt alleen de kortere wachttijd. Wil de eigenaar dat ook hij "wat sneller" gaat, dan moet een deel van de lijn
op iets anders dan energie (bijvoorbeeld de pot Uitgerust of de dagdoelen); dat heb ik niet gedaan.

## In het spel

- Jij › Lidmaatschap: bovenaan drie kolommen (ook op 390 px) met groot 100%, 120%, 140%, daaronder loon per uur, wachten
  (de klus van 15 s: 12,5 s en 10,7 s) en energie, en de prijs. Daaronder de kaarten met de vaste voordelen. Prijzen uit
  `LID.prijs`, ongewijzigd; betalen staat uit.
- Misdaden en Start: bij een lid staat op de kluskaart en op de uitslagbanner klein "VIP +20%" of "High roller +40%".
- Gratis speler, rustige momenten, via `OW.aanbod.mag` (niet in de eerste drie dagen, hooguit één plek per dag, nooit na
  verlies of arrestatie, nooit in een spel, niet voor High roller): energie op (Misdaden, nieuw: "Met VIP had je over 21 min
  weer energie, met High roller over 18 min."), cel (Bajes) en training (Trainen), elk met "Bekijk lidmaatschap" en "Niet nu".
- Site (/lidmaatschap, /), FEITEN §3 en het beheerdashboard (Lidmaatschap: één regel met de lijn) noemen de nieuwe getallen.

Beeld: `beeld/lid-lijn.png` (390 × 844, Nacht: Lidmaatschap als gratis speler, en de banner bij een VIP).
