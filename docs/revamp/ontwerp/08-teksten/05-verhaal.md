# 08-teksten / 05: tab Verhaal `/verhaalmodus`

De verhaalmodus zelf (`/verhaal`) verandert niet. Deze pagina beschrijft hem, en alles hieronder is nagelopen in de
verhaalbestanden zelf, niet in de README:

| Bewering | Bron |
|---|---|
| Luca is zestien en bezorgt pizza’s op een rode fiets | `verhaal-titel.js` (logregel), `verhaal-s1a.js` |
| Rafiq van Lounge Sahara geeft hem driehonderd euro fooi, en een vraag | `verhaal-titel.js` |
| De stad heet Noordhaven; Luca woont in de Westbuurt | `verhaal-intro.js` (`STAD_NAAM`), `verhaal-s1a.js` |
| Seizoen 1: proloog en 15 hoofdstukken, ±2 à 3 uur, gratis voor iedereen | `verhaal-titel.js` (`HFD`), `verhaal.html` |
| Een misdaadverslaggever vertelt het verhaal | `verhaal-intro.js`, README "Intro" |
| Keuzes gaan mee naar het volgende seizoen | `stad-story.js` ("Jouw keuzes gaan mee naar Seizoen 2") |
| Ondertitels en overslaan staan in de instellingen | `verhaal-instellingen.js` |
| Eigen geld en spullen, het klikspel merkt er niets van | `stad-story.js` (welkomstkaart) |
| Alleen online, met een account | `verhaal.html` (zonder token naar inloggen; "Het verhaal kan alleen online") |

Niet op de site: de titels van de hoofdstukken (het spel zelf toont ze pas als je ze speelt), de scooter (in seizoen 1 fietst
Luca), en de datum van seizoen 2 (het titelscherm noemt 24 november, die datum is voorbij; de eigenaar vult hem in).

Tabkleur #F58350 (alleen op de site), icoon `pizzadoos`. Banner uit de bouwdoos (besluit 5): een rode fiets met een
bezorgtas voor een pizzeria bij avond. Geen flats als decor, geen persoon (Luca ziet er in het verhaal anders uit dan een
personage uit `persoon.js`).

## Voor zoekmachines

> titel: De Bezorger, de verhaalmodus · Onderwereld
> beschrijving: Speel het verhaal van Luca, een pizzabezorger van zestien in Noordhaven. Seizoen 1 is gratis voor iedereen, met een proloog en {verhaal_hoofdstukken} hoofdstukken.

> Alt deelbeeld: Een rode fiets met een bezorgtas staat bij avond voor een pizzeria.

## Opbouw

| # | Blok | Beeld |
|---|---|---|
| 1 | Banner, met het label "Een verhaal in Onderwereld" | bouwdoos: rode fiets voor de pizzeria |
| 2 | Waar het over gaat | geen |
| 3 | Seizoen 1 | geen |
| 4 | Hoe het speelt | clip van een keuze in een gesprek (echte opname uit `/verhaal`, zonder geluid) |
| 5 | Wat je nodig hebt | geen |
| 6 | Slotblok | |

## 1. Banner

> Een verhaal in Onderwereld
> **De Bezorger**
> Luca is zestien en bezorgt pizza’s op een rode fiets. Op een maandagavond geeft Rafiq van Lounge Sahara hem driehonderd euro fooi. En een vraag.
> [Speel seizoen 1 gratis]

De knop gaat naar `/verhaal`, en uitgelogd eerst naar `/registreren?verder=/verhaal`.

## 2. Waar het over gaat

> **Waar het over gaat**
> De Bezorger is een verhaal dat je speelt, los van het klikspel en de Pixelstad. Je volgt Luca vanaf zijn eerste bezorgrit door Noordhaven. Hij maakt keuzes die hij later liever anders had gemaakt, en wat jij kiest, komt later terug. Een misdaadverslaggever kijkt terug en vertelt.
> Luca heeft zijn eigen geld en zijn eigen spullen. Wat je in het verhaal doet, verandert niets aan je spelstand in het klikspel.

## 3. Seizoen 1

> **Seizoen 1** · gratis voor iedereen
> Een proloog en {verhaal_hoofdstukken} hoofdstukken, samen ongeveer {verhaal_duur} spelen. Je keuzes gaan mee naar het volgende seizoen.
> {verhaal_volgend}

`{verhaal_volgend}` komt uit `brand.json` en is een hele zin van de eigenaar, bijvoorbeeld "Seizoen 2 is in de maak." Zolang
hij leeg is, weigert de controle de bouw.

## 4. Hoe het speelt

> **Hoe het speelt**
> Je fietst zelf door de stad en praat met de mensen die je tegenkomt. In gesprekken kies je wat Luca zegt. Tussendoor zie je korte filmpjes. Ondertitels en overslaan zet je aan of uit bij de instellingen.

## 5. Wat je nodig hebt

> **Wat je nodig hebt**
> Een gratis account en een internetverbinding, want het verhaal speel je alleen online. Je speelt het op je telefoon of je computer.

## 6. Slotblok

> **Seizoen 1 speel je gratis.**
> [Speel seizoen 1 gratis]

> **Verder lezen**
> [De Pixelstad](/pixelstad) · [Zo werkt het spel](/spel)
