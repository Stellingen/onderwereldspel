# 08-teksten / 07: tab Families `/families`

Feiten uit ontwerp 01 §11 (families). Tabkleur `--deel-jij`, icoon `zegelring`.

**Regel (besluit 9)**: een familie wordt beschreven naar wat ze doet en waar ze sterk in is, nooit naar afkomst,
nationaliteit, huidskleur of een echte wijk. De zinnen per familie komen uit de herschreven familiedata van ontwerp 01; de
controle weigert een familietekst met een woord uit de lijst `AFKOMST` of `ECHTE_WIJKEN` in `site-check`.

Onderpagina’s per familie komen er pas als elke familie minstens 150 woorden eigen tekst heeft. Tot dan is elke familie een
anker op deze pagina (`/families#<id>`), en `/families/<id>` stuurt met een 301 daarheen.

## Voor zoekmachines

> titel: De {aantal_families} families en hun rangen · Onderwereld
> beschrijving: Sluit je aan bij een van de {aantal_families} families, verdien eer met klussen voor de familie en word ooit {famrang_laatste}. Elke dag wacht er een grote klus.

> Alt deelbeeld: Een lange gedekte tafel in een villa bij kaarslicht, met lege stoelen.

## Opbouw

| # | Blok | Beeld |
|---|---|---|
| 1 | Banner | bouwdoos: lange tafel in een villa, kaarsen, lege stoelen |
| 2 | Alle families | tegels met embleem, naam, één zin, rang om binnen te komen, voordeel |
| 3 | Binnenkomen en opklimmen | ladder met de familierangen |
| 4 | De grote klus | bouwdoos: geldtransport bij nacht, van achteren |
| 5 | Wie heeft de macht | kaart van de stad met de drie stadsdelen |
| 6 | Slotblok | |

## 1. Banner

> **Families**
> Alleen kom je niet ver. Er zijn {aantal_families} families, vier in elk stadsdeel, en elk heeft een eigen voordeel. Je hoort bij één familie tegelijk.
> [Speel gratis]

## 2. Alle families

> **Alle families**

Per familie (anker `#<id>`):

> **{familie}**
> {familie_zin}
> Voordeel: {familie_voordeel}
> Binnenkomen vanaf {familie_rang}

`{familie_voordeel}` is een gewone zin, bijvoorbeeld "Je wachttijd bij klussen is korter."

## 3. Binnenkomen en opklimmen

> **Binnenkomen en opklimmen**
> Elke familie wil eerst zien wat je kunt. Heb je de rang die ze vragen, dan mag je op gesprek. Daarin beantwoord je drie vragen, en als ze je nemen, begin je als {famrang_eerste}. Met klussen voor de familie verdien je eer, en met eer klim je op tot {famrang_laatste}. Wie de baas wil worden, moet de huidige baas verslaan in een duel.

## 4. De grote klus

> **De grote klus**
> Elke dag heeft je familie één grote klus. Die levert meer op dan een gewone klus van je rang, en je kunt hem één keer per dag doen.

## 5. Wie heeft de macht

> **Wie heeft de macht**
> Elke twee dagen strijden de families om de stad. De laatste 24 uur daarvan is het oorlog, en elk lid kan drie keer meevechten. De stand is voor alle spelers dezelfde. Eindigt je familie bij de beste drie, dan deel je in de beloning, als je zelf hebt meegevochten.

## 6. Slotblok

> **Een familie kies je in het spel, vanaf rang {rang_familie}.**
> [Speel gratis]

> **Verder lezen**
> [Alle klussen](/klussen) · [De Pixelstad](/pixelstad)
