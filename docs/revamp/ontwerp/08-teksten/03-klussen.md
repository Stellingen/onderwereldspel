# 08-teksten / 03: tab Klussen `/klussen`

De tab heet Klussen, net als het menu in het spel. Het oude adres `/misdaden` stuurt met een 301 hierheen. Het woord
"misdaden" staat wel in de titel, omdat mensen daarop zoeken. Feiten uit ontwerp 01 §6 en §7. Tabkleur `--deel-straat`,
icoon `koevoet`.

## Voor zoekmachines

> titel: Alle {aantal_klussen} klussen en misdaden · Onderwereld
> beschrijving: Alle klussen per rang: wat je kunt doen, wat het oplevert en wat er gebeurt als het misgaat. Bedelen bij Centraal is de eerste, de kroonjuwelen de laatste.

> Alt deelbeeld: Een open kluisdeur in een donkere kelder, verlicht door een zaklamp.

## Opbouw

| # | Blok | Anker | Beeld |
|---|---|---|---|
| 1 | Banner | | bouwdoos: kelder met kluisdeur en zaklamp, geen persoon met wapen |
| 2 | Feitenrij | | geen |
| 3 | Je speelt de klus zelf | `#zelf` | vier clips (zakkenrollen, slot, vluchten, bedelen), op telefoon schuifbaar |
| 4 | Zes soorten | `#soorten` | icoon per soort |
| 5 | Alle klussen | `#alle` | lijst per rang; server rendert alles, script filtert |
| 6 | Als het misgaat | `#misgaat` | drie stappen |
| 7 | Auto’s en huurmoorden | `#autos` | bouwdoos: garage met een auto onder een zeil |
| 8 | Slotblok | | |

## 1. Banner

> **Alle {aantal_klussen} klussen**
> Een klus is een misdaad die je zelf speelt. De kleinste is bedelen bij Centraal, de grootste zijn de kroonjuwelen.
> [Speel gratis]

## 2. Feitenrij

> **{aantal_klussen}** klussen · **{aantal_soorten}** soorten · **{aantal_minigames}** minigames · **{aantal_rangen}** rangen

## 3. Je speelt de klus zelf

> **Je speelt de klus zelf**
> Bij elke klus speel je een kort spel van een paar seconden. Bij zakkenrollen wacht je tot je doelwit wegkijkt, en zelfs bij bedelen moet je de juiste toon treffen. Hoe beter je speelt, hoe groter je kans en je buit. Je kunt het spel ook overslaan. Dan is je kans kleiner en je buit lager.

## 4. Zes soorten

> **Zes soorten klussen**
> Elke klus hoort bij een soort, en elke soort loopt op zijn eigen manier mis.
> - **Straat.** Zakkenrollen of fietsen jatten. In het begin word je weggestuurd of krijg je een boete, later een korte cel.
> - **Kraak.** Inbreken en kluizen openen. Mislukt het, dan kun je in de cel belanden.
> - **Geweld.** Overvallen. Het levert meer op, maar je raakt gewond en je zit langer.
> - **Fraude.** Nepwebshops en valse tickets. Geen cel, wel een aangifte met een boete.
> - **Smokkel.** Je legt vooraf geld in. Mislukt het, dan ben je dat kwijt.
> - **Invloed.** Omkopen en chanteren, vanaf rang {rang_invloed}. Je betaalt vooraf, en de FIOD houdt een dossier bij.

## 5. Alle klussen

> **Alle klussen**
> Kies een rang om te zien wat je dan kunt doen.

Per klus een rij: naam, soort, energie, wachttijd, buit van en tot. De kolom "kans" staat er niet in: de kans hangt af van te
veel dingen en wekt verkeerde verwachtingen. Lege waarden als "nee", nooit als streepje. Klussen die alleen in de Pixelstad
bestaan (Kroonklussen) staan er niet in. Kop van de rangkeuze:

> Rang
> Alle rangen

Tekst boven een klus die je pas in het buitenland kunt doen:

> Hiervoor moet je eerst naar {plaats} reizen.

## 6. Als het misgaat

> **Als het misgaat**
> **Betrapt.** Je vlucht, je probeert je eruit te praten of je gaat mee. Vluchten en praten speel je zelf.
> **Gepakt.** Je bent een deel kwijt van het zwarte geld op zak, en je gaat de cel in. Een straf duurt hooguit {cel_max}.
> **In de bajes.** Je zit je straf uit of doet klusjes om hem korter te maken. Je kunt ook borg betalen van je bank, of één keer proberen te ontsnappen. Daarna ga je verder waar je was.

> **Hitte**
> Elke klus maakt je wat bekender bij de politie. Dat heet hitte, en die zakt vanzelf weer. Met veel hitte word je vaker gecontroleerd. Bij de hoogste stand kan de politie bij je thuis binnenvallen, tenzij je bent ondergedoken.

## 7. Auto’s en huurmoorden

> **Auto’s en huurmoorden**
> Vanaf rang {rang_auto} steel je auto’s. Je verkoopt ze aan een heler, verkoopt ze met papieren of zet ze in je garage. Vanaf rang {rang_huurmoord} neem je huurmoorden aan. Die betalen goed, maar soms komen de mensen van je doelwit verhaal halen.

## 8. Slotblok

> **Bedelen bij Centraal kan meteen.**
> [Speel gratis]

> **Verder lezen**
> [Families](/families) · [Zo werkt het spel](/spel)
