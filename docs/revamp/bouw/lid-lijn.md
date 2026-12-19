# Lidmaatschap: één lijn (L1, 19 december)

Besluit eigenaar, uitgewerkt door de groepsleiding (19 dec avond): een gratis speler speelt het spel gewoon. VIP en High
roller verdienen meer en wachten korter, met één getal per maat: **Gratis 100%, VIP 120%, High roller 140%.**
- Verdiensten maal dat getal: geld per gelukte klus en loon per uur (ook casinogrenzen en witwasplafond).
- Wachttijden en duur gedeeld door dat getal: klus, training, cel, reizen, witwassen.
- Energie (aanvulling en tank) maal 1 / 1,1 / 1,2: de enige afwijking, zodat geld en tempo samen niet verdubbelen.
- XP en kans per klus zijn voor iedereen gelijk: de rang is niet te koop. Eén spel, één ranglijst, het label naast je naam.

De getallen staan op één plek: `LIJN` in `gedeeld/regels/lid.js` (`LID.lijn`), met `ENERGIE` (`LID.energie`) daaruit
afgeleid als de halve lijn. Verder afgeleid: `L` (1 / lijn), `energiePerUur` en `basistank` (60 en 180 × energie), `loon`,
`lidK`, `casinoLimiet` en `witwasPlafond`, en de hulpjes `LID.procent(t)`, `LID.plus(t)` en `LID.korter(s, t)`. Het geld per
klus: `K.buit(o)` en `K.buitMax(o)` in `gedeeld/regels/kans.js` nemen `o.lijn` (begrensd op de hoogste lijn) buiten het
plafond van de speler; de server zet `lijn` uit de lidsoort (`routes/klus.js`), de uitslag krijgt `lijn` en `lid`, de
bewaker rekent ermee (`server/lib/bewaker.js`, oude kaartjes zonder lijn tellen als 1).

## Wat lidmaatschap doet: voor en na

| Wat | Waar | Voor (Gratis / VIP / HR) | Na (Gratis / VIP / HR) | Soort |
|---|---|---|---|---|
| Geld per gelukte klus | kans.js `buit`, routes/klus.js | gelijk | × 1 / 1,2 / 1,4 | × lijn |
| Loon per uur (baantje) | routes/klusje.js `loon` | gelijk (8,3 × W) | × 1 / 1,2 / 1,4 | × lijn |
| XP per klus, kans, pakkans | kans.js | gelijk | gelijk | gelijk |
| Energie-aanvulling per uur | lid.js `energiePerUur` | 60 / 75 / 90 | 60 / 66 / 72 | × energie (1 / 1,1 / 1,2) |
| Basistank | lid.js `basistank` | 180 / 225 / 270 | 180 / 198 / 216 | × energie |
| Wachttijd per klus | tijden.js `klusWacht` | 15 / 12 / 9,75 s | 15 / 12,5 / 10,7 s | ÷ lijn |
| Cel, ziekenhuis, hitte −1, witwassen, auto stelen, dealen, huurmoord, familie, vastgoed, bouwen | tijden.js schaal `L` | × 0,8 / 0,65 | ÷ 1,2 / 1,4 | ÷ lijn |
| Training per niveau | tijden.js `training` | 10 / 8 / 6,5 min | 10 / 8:20 / 7:09 min | ÷ lijn |
| Reizen OV / auto / ver | tijden.js | 5 / 4 / 3:15; ver 45 / 36 / 15 min | 5 / 4:10 / 3:34; ver 45 / 37:30 / 32:09 | ÷ lijn |
| Trainingsplekken / wachtrij | lid.js | 1/0, 2/1, 3/2 | idem | vast voordeel |
| Baantjes tegelijk | lid.js | 1 / 1 / 2 | idem | vast gemak (14 uur per dag voor iedereen) |
| XP-boost +25%, 30 min | lid.js `xpBoost` | 1 per week / 1 per dag / 2 per dag | 1 per week voor iedereen | gelijk (XP is niet te koop) |
| Casino inzet, max uitbetaling, dagwinst, dagverlies | lid.js `lidK` | × 1 / 1,25 / 1,5 | × 1 / 1,2 / 1,4 | × lijn |
| Casino kansen en uitbetaling per ronde | gedeeld/casino | gelijk | gelijk | gelijk |
| Witwasplafond per dag | lid.js | × 1 / 1,25 / 1,5 | × 1 / 1,2 / 1,4 | × lijn |
| Garage, outfits, ruilen, deposito's, kas vol, koersen, geldstromen, meldingen, uiterlijk casino, penthouse, Pixelstad | lid.js | | idem | vast voordeel |
| Doelen en contracten, rente, winkelprijzen, zaken, panden, kleding | | gelijk | gelijk | gelijk |
| Ranglijst | routes/ranglijst.js | één lijst, label bij de naam | idem | vast (label) |

## Simulatie (`npm run sim -- --streng`, zaad 7): groen

| Dag van Peetvader | Gratis | VIP | High roller |
|---|---|---|---|
| gewone speler (5 × per dag de tank leeg) | 83,5 | 77,3 (1,08 ×) | 72,5 (1,15 ×) |
| kernspeler (alleen klussen) | 92,2 | 86,0 (1,07 ×) | 81,7 (1,13 ×) |
| fanatiekeling | 63,0 | 59,0 (1,07 ×) | 56,0 (1,13 ×) |
| gelegenheidsspeler (16 min per dag) | 233,3 | 226,8 (1,03 ×) | 230,8 (1,01 ×) |
| was (12 dec: energie 125 / 150%, gelijke buit) | 84,3 | 69,3 (1,22 ×) | 59,3 (1,42 ×) |

Geld (gewone speler): per klus × 1,2 en × 1,4. Wie doorspeelt tot de tank leeg is, verdient met klussen per uur
1,2 × 1,1 = **1,32 ×** (VIP) en 1,4 × 1,2 = **1,68 ×** (High roller) zoveel als gratis. Vermogen op dag 84: € 57 mln,
€ 83 mln (1,46 ×), € 114 mln (2,0 ×); op dag 365: € 369, € 460 en € 557 mln. Een speler met twee korte sessies maakt zijn
tank niet leeg, maar krijgt nu wel 20 of 40% meer per klus.

Grenzen in de simulatie (uitgelegd met getallen):
- Tempo naar de top (`scripts/sim/balans.js` `GRENS.sneller`, `gedeeld/balans.js` `TEMPO`): VIP 1,05 tot 1,25 en High roller
  1,10 tot 1,35 (was 1,15 tot 1,30 en 1,35 tot 1,55). De top gaat alleen met XP, en XP per klus is gelijk; alleen de energie
  (× 1,1 en × 1,2) en de kortere wachttijden maken een lid sneller. Gemeten 1,07 en 1,13 tot 1,15. De bovengrens (een derde)
  blijft; de ondergrens volgt de energie. Moet High roller sneller naar de top, dan is de knop de energie: × 1,3 geeft naar
  schatting 1,2 ×, maar dan ook 1,82 × geld per uur.
- Buit per energiepunt (`lid-buit-*`, `eco-lid-buit-*`, `eco-klus-W-*`): gemeten zonder het deel dat de lijn gaf
  (`economie.js` `buitLijn`, `bronnen.js telBuit`). Wat overblijft is voor lid en gratis gelijk (−1,5 tot +0,7%): geen
  verborgen voordeel naast de lijn.
- Geldband van een lid (`geldBand` in `scripts/sim/balans.js`): de hoogste van de tabel van 01 en gratis × 1,32 of 1,68.
  Vroeg geeft 01 de ruimte (vaste kosten groeien niet mee, dus sparen stijgt sneller dan het inkomen), laat telt het
  inkomen: High roller op dag 180 € 349 mln tegen 01 € 269 mln (1,30 ×, rood), nu 1,13 × de band.

## In het spel

- Jij › Lidmaatschap: bovenaan drie kolommen (ook op 390 px) met groot 100%, 120%, 140%; daaronder Verdiensten ("20% meer
  geld per klus en loon per uur"), Wachten (klus 12,5 s, cel en training korter) en Energie ("meer energie: 66 per uur,
  tank 198"), dan de prijs (ongewijzigd, betalen staat uit). Daaronder de kaarten met de vaste voordelen.
- Misdaden en Start: bij een lid staat op de kluskaart klein "VIP +20%"; de banner zegt het bij het bedrag: "Gelukt, € 34
  erbij (VIP +20%), 6 XP". "Hoogste buit" op de kaart rekent de lijn mee (server `vooruitzicht`, en de reserveberekening in
  straat-klussen.js, start.js en rang-op.js).
- Gratis speler, rustige momenten, via `OW.aanbod.mag` (niet de eerste drie dagen, één plek per dag, niet na verlies of
  arrestatie, niet in een spel): energie op (Misdaden: "Met VIP had je over 23 min weer energie, met High roller over 21
  min."), cel (Bajes), training (Trainen), met "Bekijk lidmaatschap" en "Niet nu".
- Site (/, /lidmaatschap, voorwaarden 6.3), FEITEN §3 en het beheerdashboard noemen de nieuwe getallen.

Beeld: `beeld/lid-lijn.png` (390 × 844, Nacht: Lidmaatschap als gratis speler, en de banner bij een VIP).
