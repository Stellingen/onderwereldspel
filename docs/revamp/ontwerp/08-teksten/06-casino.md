# 08-teksten / 06: tab Casino `/casino` en `/casino/<spel>`

Feiten uit ontwerp 07 (casino) en `specialisten/07-casino/07-regels-verantwoord.md`. Spellen, uitbetaling en RTP komen uit
één bron: `shared/casino/casino-data.js`. Tabkleur `--deel-casino`, icoon `fiche`.

Vaste regels voor deze pagina’s (besluit 2): een lidmaatschap raakt het casino alleen via de inzetlimiet en het uiterlijk. Er
staat nergens dat leden meer terugkrijgen, een eigen zaal met andere spellen hebben of vaker aan het rad draaien. Geen
woorden als "jackpot", "gokkast", "win" of "bonus" in titels, beschrijvingen of koppen. Elke casinopagina toont "spelgeld" en
"18+" boven de banner.

## Voor zoekmachines

> titel: Casinospellen met spelgeld · Onderwereld
> beschrijving: {aantal_casinospellen} casinospellen met spelgeld, zoals roulette en blackjack. Je kunt geen echt geld inzetten, winnen of opnemen. Alleen voor spelers van 18 jaar en ouder.

> Alt deelbeeld: Een roulettetafel in een donkere zaal met lampen boven het groene laken.

Per spel:

> titel: {spel}: regels en uitbetaling · Onderwereld
> beschrijving: {spel} in Onderwereld: de regels, {korte_uitleg} en wat elke uitkomst uitbetaalt. Gemiddeld {rtp}% terug. Alleen spelgeld, voor 18+.

## Opbouw `/casino`

| # | Blok | Beeld |
|---|---|---|
| 0 | Balk spelgeld en 18+ (in casinokleur, boven de banner) | icoon `fiche` |
| 1 | Banner | bouwdoos: speelzaal van Casino Royaal, roulettetafel op de voorgrond |
| 2 | Waarom een casino | geen |
| 3 | De spellen | tegels per groep (Kasten, Snel, Tafels), beelden uit `covers.js` |
| 4 | Zo werkt een spel | drie stappen |
| 5 | Speel met je hoofd erbij | geen |
| 6 | Lidmaatschap en het casino | geen |
| 7 | Slotblok | |

## 0. Balk

> Spelgeld · 18+ · Je kunt hier geen echt geld inzetten, winnen of opnemen.

## 1. Banner

> **Casino met spelgeld**
> {aantal_casinospellen} spellen, van roulette tot een kast vol vissen. Het huis wint op den duur, ook hier.

Geen knop in de banner. Het casino is geen reden om een account te maken.

## 2. Waarom een casino

> **Waarom een casino?**
> Het casino hoort bij de stad, net als de bank en de haven. Je speelt met het geld dat je in het spel verdient. Het gaat open als je 18 bent en rang {rang_casino} hebt gehaald. De kansen staan bij elk spel, en je kunt het casino ook op slot zetten.

## 3. De spellen

> **De spellen**

Groepskoppen:

> Kasten · Snel · Tafels

Per tegel: naam, soort in een paar woorden, "Gemiddeld {rtp}% terug", en een link naar `/casino/<spel>`. Het dagelijkse rad
staat er als losse tegel bij:

> **Het rad** · Eén keer per dag gratis draaien. Je zet niets in.

## 4. Zo werkt een spel

> **Zo werkt een spel**
> 1. Je kiest je inzet. Hoeveel je mag inzetten, hangt af van je rang en je lidmaatschap.
> 2. Je speelt. De uitslag bepaalt onze server, niet je browser.
> 3. Je winst staat meteen bij je geld.

Stap 3 krijgt pas een tweede zin over wit en zwart geld als ontwerp 01 (§10, casino als witwasroute met 12% heffing) en
ontwerp 07 (§5.5, "kleur volgt het geld") één regel hebben. Zie de bespreking, lijst voor de groepseigenaar.

## 5. Speel met je hoofd erbij

> **Speel met je hoofd erbij**
> Het is spelgeld, maar het blijft gokken. Je kunt zelf grenzen zetten aan je verlies, je inzet en je speeltijd per dag. Ook kun je een herinnering laten komen die zegt hoe lang je speelt en wat je netto hebt gewonnen of verloren.
> Wil je even niet, dan zet je het casino op pauze, voor een uur, een dag, een week of een maand. Eerder openen kan dan niet.
> Merk je dat spelen je meer kost dan het oplevert, ook zonder echt geld? Op [openovergokken.nl](https://www.openovergokken.nl) kun je erover praten, dag en nacht.

## 6. Lidmaatschap en het casino

> **En als je lid bent?**
> Een lidmaatschap verandert niets aan je kansen. Leden mogen hoger inzetten en krijgen een eigen kaartkleur. Wat een spel uitbetaalt, is voor iedereen gelijk.

## 7. Slotblok

> **Het casino vind je in het spel, vanaf rang {rang_casino}.**
> [Speel gratis]

> **Verder lezen**
> [Lidmaatschap](/lidmaatschap) · [Hulp over het casino](/hulp#casino)

## Per spel `/casino/<spel>`

Zelfde balk bovenaan. Daarna kop, soort, korte uitleg uit de bron, regels in drie tot vijf zinnen, de uitbetaaltabel en
één knop. De teksten per spel staan in `casino-data.js` en volgen deze stijlgids. Vaste stukken:

> **{spel}**
> {soort}

> **Wat het uitbetaalt**

> **Gemiddeld komt {rtp}% van je inzet terug.** Dat geldt over heel veel rondes. In één avond kan het alle kanten op.

> [Speel {spel} in het spel]

Uitgelogd gaat de knop naar `/registreren?verder=/game`. Het casino zelf opent pas bij 18 jaar en rang {rang_casino}; dat staat
onder de knop:

> Het casino gaat open als je 18 bent en rang {rang_casino} hebt gehaald.
