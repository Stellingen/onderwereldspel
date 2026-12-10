# 08-teksten / 01: startpagina `/`

Doel: in vijf seconden zien dat dit een gratis Nederlands misdaadspel in de browser is, en op "Speel gratis" kunnen drukken
zonder te scrollen. Hooguit zes schermen op 390 px en vier op 1440 px.

## Voor zoekmachines

> titel: Onderwereld · Gratis maffiaspel in je browser
> beschrijving: Een Nederlands misdaadspel: begin met {startgeld} onder een brug en werk je met klussen op tot {rang_laatste}. Gratis op je telefoon en computer. 16+, alleen spelgeld.

Deelbeeld `og/start.jpg`: het straatbeeld van Start met een gemaakt personage, woordmerk op de band. Alt-tekst:

> Avond aan de gracht. Een personage staat bij een lantaarn voor een rij grachtenpanden.

## Opbouw

| # | Blok | 390 px | 1440 px | Beeld |
|---|---|---|---|---|
| 1 | Banner | beeld 3:2 boven, dan kop, tekst, knop volle breedte | beeld volle breedte 520 px hoog, tekst links op 5/12 | het straatbeeld van Start uit het klikspel, met voorbeeldpersoon 3 uit "Wie ben jij?" |
| 2 | Feitenrij | 2 × 2 | 4 naast elkaar, nog boven de vouw | geen |
| 3 | Zo ziet het eruit | schuifrij met drie telefoonschermen | drie naast elkaar | echte schermen uit het spel (poster, clip pas na tik of in beeld) |
| 4 | Zes tegels | 2 kolommen | 3 × 2 | uitsnede uit de banner van elke tab |
| 5 | Zo begin je | onder elkaar | 3 naast elkaar | geen |
| 6 | De menukaart in het kort | High roller, VIP, Gratis onder elkaar | S, M, L naast elkaar | bekers S, M, L |
| 7 | Wat je krijgt en wat we niet doen | twee lijsten onder elkaar | twee kolommen | geen |
| 8 | Vier vragen en het laatste nieuws | uitklappers, daaronder één bericht | vragen 8/12, nieuws 4/12 | geen |
| 9 | Slotblok | | | geen |

Het beeld van de banner is het echte straatbeeld uit het klikspel: dezelfde bouwdoos en dezelfde `persoon.js` als op Start
in het spel. Wie op "Speel gratis" drukt, ziet dat beeld een minuut later terug. De Pixelstad staat hier niet in de banner,
want die is voor leden.

## 1. Banner

> **Gratis misdaadspel in je browser**
> Je begint met {startgeld} onder een brug en werkt je met klussen omhoog. Alles speelt in een verzonnen stad die lijkt op Amsterdam, Utrecht en Rotterdam.
> [Speel gratis]
> Al een account? [Inloggen](/inloggen)
> 16+ · casino 18+ · alleen spelgeld

Ingelogd: de knop wordt "Verder spelen" en de regel "Al een account?" verdwijnt.

## 2. Feitenrij

> **{aantal_rangen}** rangen · **{aantal_klussen}** klussen · **{aantal_minigames}** minigames · **{aantal_families}** families

Geen casinospellen in de feitenrij: het casino hoort niet in het eerste scherm van een site voor 16-jarigen.

## 3. Zo ziet het eruit

> **Zo ziet het eruit**
> Drie schermen uit het spel, zonder iets erbij getekend.

Onderschriften bij de drie schermen:

> **Start.** Bovenin zie je je geld, je energie en je volgende doel.
> **Een klus.** Bij zakkenrollen wacht je tot je doelwit wegkijkt.
> **Wie ben jij?** Hier maak je je personage, en dat zie je daarna overal terug.

Knop op een clip als die niet vanzelf speelt (Save-Data, trage verbinding, minder beweging):

> [Bekijk clip]

## 4. Zes tegels

De hele tegel is een link. Lidmaatschap en Hulp hebben eigen blokken op deze pagina en krijgen geen tegel.

> **Spel** · Hoe een dag in het spel loopt en hoe je hogerop komt.
> **Klussen** · Van bedelen bij Centraal tot de kroonjuwelen. Elke klus speel je zelf.
> **Pixelstad** · Loop en rijd zelf door de stad. Voor VIP en High roller.
> **Verhaal** · De Bezorger: Luca is zestien en bezorgt pizza’s. Seizoen 1 is gratis.
> **Families** · Sluit je aan bij een familie en werk je op aan de lange tafel.
> **Casino** · {aantal_casinospellen} spellen met spelgeld, voor 18+. Er valt niets echts te winnen.

## 5. Zo begin je

> **Zo begin je**
> 1. **Maak een account.** Je kiest een naam en een wachtwoord en vult je geboortemaand en geboortejaar in. Een e-mailadres is niet nodig.
> 2. **Maak je personage.** Kies een van de voorbeelden of pas alles zelf aan. Je ziet je personage overal terug, ook in de minigames.
> 3. **Doe je eerste klus.** Bedelen bij Centraal levert weinig op. Maar ergens moet je beginnen.
> [Speel gratis]

## 6. De menukaart in het kort

Drie kaarten zonder de lijst met voordelen. De prijzen zijn plaatshouders tot de eigenaar ze bevestigt (voorstel € 5,99 en
€ 7,99).

> **Gratis** · S
> € 0
> Het hele klikspel en seizoen 1 van het verhaal.

> **VIP** · M
> {prijs_vip} per maand
> De Pixelstad, en minder wachten.

> **High roller** · L · Alles erin
> {prijs_hr} per maand
> Alles van VIP, en de rijke kant van de stad.

> Je kans en je buit zijn voor iedereen gelijk, ook in het casino.
> [Alles over het lidmaatschap](/lidmaatschap)

## 7. Wat je krijgt en wat we niet doen

> **Wat je krijgt**
> - Het hele klikspel, voor altijd gratis
> - Je voortgang op onze server, zodat je op elk apparaat verder speelt
> - Niets om te installeren

> **Wat we niet doen**
> - Spelgeld verkopen
> - Je echt geld laten inzetten of winnen
> - Reclame tonen of je volgen

## 8. Vier vragen en het laatste nieuws

De vier vragen komen uit `hulp-data.js` (zelfde tekst als op `/hulp`): `kost-het-iets`, `echt-geld`, `downloaden`,
`leeftijd`. Daaronder:

> [Alle vragen](/hulp)

Nieuwsblok, rechts op de computer en onder de vragen op de telefoon:

> **Nieuws**
> {datum_bericht} · [{kop_bericht}](/nieuws/{slug})
> [Al het nieuws](/nieuws)

## 9. Slotblok

> **Je eerste klus wacht bij Centraal.**
> [Speel gratis]

Ingelogd:

> **Je personage staat nog waar je het liet.**
> [Verder spelen]

Onder het slotblok, zoals op elke pagina, "Verder lezen" met de twee eerste tabs:

> **Verder lezen**
> [Zo werkt het spel](/spel) · [Alle klussen](/klussen)
