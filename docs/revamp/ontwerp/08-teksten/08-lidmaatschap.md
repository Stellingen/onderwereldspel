# 08-teksten / 08: tab Lidmaatschap `/lidmaatschap`, afrekenen, opzeggen en herroepen

Alle bedragen en aantallen komen uit `LID` in `public/js/kern/regels.js` (ontwerp 01 §13). De prijzen zijn plaatshouders tot
de eigenaar ze bevestigt (besluit 3). Voorstel: VIP € 5,99 en High roller € 7,99 per maand, een jaar voor tien maanden
(€ 59,90 en € 79,90), een losse maand zonder verlenging tegen dezelfde prijs, en een proefweek High roller zonder
betaalgegevens. Tabkleur `--hr` op `--hr-vlak`, icoon `bekers`.

Wat er nooit op deze pagina staat (besluiten 2 en 8): meer kans, meer buit of meer terug in het casino; een eigen casinozaal
of extra draaien aan het rad; "Beste keuze", "Meest gekozen" of "Populairst"; aftelklokken, "nog maar" of "alleen
vandaag"; doorgestreepte prijzen; een keuze die al aanstaat.

## Voor zoekmachines

> titel: Gratis, VIP of High roller · Onderwereld
> beschrijving: Het klikspel is gratis. VIP kost {prijs_vip} en High roller {prijs_hr} per maand. Zie wat je krijgt, hoe je betaalt en hoe je opzegt of herroept.

> Alt deelbeeld: Drie bekers van klein naar groot op een donkere bar, de grootste in goud.

## Opbouw

| # | Blok | 390 px | 1440 px |
|---|---|---|---|
| 1 | Kop (smal, zonder beeld) | kop en twee zinnen, bekers klein ernaast | kop links, bekers rechts |
| 2 | Menustrook | drie vakjes naast elkaar, tik springt naar de kaart | geen (de kaarten staan al naast elkaar) |
| 3 | Schakelaar per maand of per jaar | volle breedte | rechts boven de kaarten |
| 4 | Drie kaarten | High roller, VIP, Gratis onder elkaar; knop direct onder de prijs | S, M, L naast elkaar als trap, knoppen op één lijn |
| 5 | Regel onder de kaarten | | |
| 6 | Drie geruststellingen | onder elkaar | drie naast elkaar |
| 7 | Proefweek | | |
| 8 | Alles naast elkaar | tabel met plakkende kop | idem |
| 9 | Gelijk voor iedereen | | |
| 10 | Vijf blokken | onder elkaar | twee kolommen |
| 11 | Vragen | uitklappers | idem |

Kaarten: High roller met paars kader en gouden hoofdknop, VIP met een gewone knop met rand, Gratis met een tekstknop. Op de
telefoon staat High roller bovenaan; de menustrook laat alle drie tegelijk zien, zodat er niets wegvalt.

## 1. Kop

> **Kies je maat**
> Het klikspel is gratis. Met VIP of High roller ga je sneller en speel je de Pixelstad. Opzeggen kan altijd.

## 2. Menustrook (telefoon)

> S · Gratis · € 0
> M · VIP · {prijs_vip}
> L · High roller · {prijs_hr}

## 3. Schakelaar

> Per maand · Per jaar (2 maanden gratis)

Standaard staat "Per maand" aan. Bij "Per jaar" staat het jaarbedrag groot en het bedrag per maand klein eronder; andersom
leest als een maandprijs en is misleidend.

## 4. Drie kaarten

> **Gratis** · S
> **€ 0**
> Het hele klikspel en seizoen 1 van het verhaal.
> - Alle {aantal_klussen} klussen, {aantal_rangen} rangen en {aantal_families} families
> - Het casino met spelgeld, vanaf 18
> - Seizoen 1 van De Bezorger
> - {energie_uur_gratis} energie per uur
> - Een week High roller om te proberen
> [Speel gratis]

Ingelogd zonder lidmaatschap staat er geen knop maar een label:

> Dit heb je nu

> **VIP** · M
> **{prijs_vip}** per maand
> De Pixelstad, en minder wachten.
> - De Pixelstad: {stad_plekken_vip} plekken en {stad_missies_vip} missies
> - {stad_klussen_vip} klussen in de stad
> - {energie_uur_vip} energie per uur
> - Wachttijden {wacht_vip_korter} korter
> - VIP bij je naam
> [Word VIP]

> **High roller** · L · Alles erin
> **{prijs_hr}** per maand
> Alles van VIP, en de rijke kant van de stad.
> Voor {prijs_verschil} per maand meer dan VIP.
> - De Pixelstad: {stad_plekken_hr} plekken en {stad_missies_hr} missies
> - {stad_klussen_hr} klussen in de stad, waarvan {aantal_kroonklussen} Kroonklussen
> - {energie_uur_hr} energie per uur
> - Wachttijden {wacht_hr_korter} korter
> - Jacht, helikopter en een eigen kledinglijn
> [Word High roller]

Elke regel op de L-kaart staat op dezelfde plek als op de M-kaart, met een hoger getal. Zo zie je het verschil zonder te lezen.

Bij "Per jaar":

> **{prijs_vip_jaar}** per jaar
> Dat is {prijs_vip_jaar_maand} per maand.

> **{prijs_hr_jaar}** per jaar
> Dat is {prijs_hr_jaar_maand} per maand. Voor {prijs_verschil_jaar} per jaar meer dan VIP.

Labels voor wie al lid is:

> Dit heb je nu, tot {einddatum}
> [Stap over naar High roller]
> Je betaalt nu {bijbetalen} bij voor de rest van deze periode.

## 5. Regel onder de kaarten

> High roller heeft {stad_plekken_extra} plekken, {stad_missies_extra} missies en {aantal_kroonklussen} klussen meer in de stad, voor {prijs_verschil} per maand meer dan VIP.
> Liever geen abonnement? Kies bij het betalen voor één maand. Die stopt vanzelf.

## 6. Drie geruststellingen

> **Opzeggen kan altijd.** Op de site of in het spel, met twee klikken.
> **Kansen zijn niet te koop.** Je kans en je buit zijn voor iedereen gelijk, ook in het casino.
> **Spelgeld blijft spelgeld.** Je kunt het niet kopen en niet laten uitbetalen.

## 7. Proefweek

Alleen zichtbaar voor wie nog geen proefweek had en geen lid is of was.

> **Probeer High roller een week**
> Gratis en zonder betaalgegevens. Na die week speel je gratis verder, tenzij je zelf lid wordt.
> [Start je proefweek]

Uitgelogd of onder de rang:

> Vanaf rang {rang_proef} kun je een week High roller proberen.
> [Speel gratis]

## 8. Alles naast elkaar

Een echte tabel met onderschrift. Vier kolommen, op 390 px: wat 136 px, de drie maten elk 74 px. Waarden hooguit zes tekens,
"ja" als vinkje met `aria-label="ja"`, "nee" voluit. De kolom High roller licht getint; waar High roller meer heeft dan VIP,
staat de waarde vet. Groepskoppen als volle rij. De koprij plakt bij scrollen, met naam, prijs en een kleine knop per kolom.
De test van ontwerp 08 §12 faalt als een rij uit `LID` hier ontbreekt of andersom.

> **Alles naast elkaar**
> Onderschrift: Wat Gratis, VIP en High roller krijgen. Alles wat hier niet staat, is voor iedereen gelijk.

> | | Gratis | VIP | High roller |
> |---|---|---|---|
> | Prijs per maand | € 0 | {prijs_vip} | {prijs_hr} |
> | **Klikspel** | | | |
> | Klussen, rangen en families | ja | ja | ja |
> | Verhaal De Bezorger, seizoen 1 | ja | ja | ja |
> | Casino met spelgeld, vanaf 18 | ja | ja | ja |
> | Energie per uur | {energie_uur_gratis} | {energie_uur_vip} | {energie_uur_hr} |
> | Wachttijden | 100% | {wacht_vip} | {wacht_hr} |
> | Extra ervaring, 30 minuten | 1 per week | 1 per dag | 2 per dag |
> | Trainingen tegelijk | 1 | 2 | 3 |
> | Trainingen in de wachtrij | nee | 1 | 2 |
> | Baantjes tegelijk | 1 | 1 | 2 |
> | Kas van je zaken vol na | {kas_vol_gratis} | {kas_vol_vip} | {kas_vol_hr} |
> | Zwart geld vanzelf in je kluis | nee | ja | ja |
> | Outfits bewaren | 1 | 3 | 6 |
> | Geldstromen terugkijken | 7 dagen | 30 dagen | 90 dagen |
> | Koersen terugkijken | 1 dag | 7 dagen | 30 dagen |
> | Dagdoelen ruilen per dag | 1 | 2 | 3 |
> | Hoogste inzet in het casino | ×1 | {casino_limiet_vip} | {casino_limiet_hr} |
> | Label bij je naam | nee | VIP | High roller |
> | **Pixelstad** | | | |
> | Toegang | proefweek | ja | ja |
> | Plekken met een deur | nee | {stad_plekken_vip} | {stad_plekken_hr} |
> | Missies in verhaallijnen | nee | {stad_missies_vip} | {stad_missies_hr} |
> | Klussen in de stad | nee | {stad_klussen_vip} | {stad_klussen_hr} |
> | Mensen in je crew | nee | 1 | 2 |
> | Soorten vervoer | nee | {vervoer_vip} | {vervoer_hr} |
> | Penthouse, jacht en privéjet | nee | nee | ja |
> | Eigen kledinglijn | nee | nee | ja |

Dat zijn 25 rijen onder de prijs, in twee groepen. "Wachttijden" toont de tijd als deel van de gewone tijd (100%, 80%, 65%);
op de kaarten staat hetzelfde getal als "korter" (20%, 35%). Beide komen uit één waarde in `LID`.

## 9. Gelijk voor iedereen

> **Gelijk voor iedereen**
> Een paar dingen zijn voor iedereen gelijk, en die kun je niet kopen. Je kans bij een klus, de buit en de ervaring per klus zijn gelijk, en wat het casino uitbetaalt ook. Hetzelfde geldt voor de rente op de bank en voor hoeveel zaken en panden je mag hebben. Betalen maakt je sneller, niet beter.

## 10. Vijf blokken

> **Betalen**
> Je betaalt met [[EIGENAAR: betaalmethoden van de gekozen betaalprovider]]. Prijzen zijn inclusief btw, en er komt niets bij. Om te betalen heb je een e-mailadres nodig. Daar sturen we je bevestiging en je betaalbewijs naartoe. Betalen kan vanaf 18 jaar.

> **Opzeggen**
> Je zegt op in het spel onder Jij, Lidmaatschap, of op de site onder [Mijn account](/account). Dat zijn twee klikken. Je houdt alles tot het eind van de periode die je al hebt betaald, en daarna schrijven we niets meer af. Je krijgt een mail met de dag waarop het stopt.

> **Bedenktijd en herroepen**
> Je lidmaatschap begint meteen. Bedenk je je binnen {bedenktijd_dagen} dagen, dan herroep je de aankoop met de knop Aankoop herroepen. Die staat naast de knop Opzeggen. Je krijgt je geld terug, min de dagen dat je al lid was. Dat geldt voor elke nieuwe aankoop, ook voor een jaar. Een gewone verlenging heeft geen nieuwe bedenktijd.

> **Overstappen**
> Van VIP naar High roller kan altijd, en het gaat meteen in. Je betaalt dan alleen het verschil voor de rest van je periode. Terug naar VIP gaat in vanaf de volgende periode.

> **Als je lidmaatschap afloopt**
> Alles wat je hebt verdiend, blijft van jou: je geld, je rang, je zaken en je kleding, ook die van High roller. In de Pixelstad blijft je voortgang bewaard. Je kunt er alleen niet in tot je weer lid bent. Kom je terug, dan ga je verder waar je was.
> [[ONTWERP 01: zin over auto’s boven de garage van Gratis en over de kas en de outfits boven het aantal van Gratis.]]

Na een jaar (bij de jaarprijs, onder het blok Betalen):

> Na een jaar loopt je lidmaatschap per maand door, voor de prijs per maand, en kun je elke maand opzeggen. Een maand van tevoren krijg je daarover een mail.

## 11. Vragen

Zes vragen uit `hulp-data.js` met dezelfde tekst als op `/hulp`: `winnen-betalen`, `casino-meer-terug`, `opzeggen-spullen`,
`herroepen`, `cadeau`, `opnieuw-beginnen`. Daaronder:

> [Alle vragen over betalen](/hulp#lidmaatschap)

---

## Afrekenen (in het spel en op de site, zelfde schermen)

Stappen: kaart kiezen → inloggen (uitgelogd) → e-mailadres (als het er nog niet is) → afrekenscherm → betaalprovider →
bevestiging. Geen stap zonder terugknop. Niets staat vooraf aangevinkt of gekozen.

### Te jong

> **Betalen kan vanaf 18 jaar**
> Volgens je account ben je nog geen 18. Je kunt wel gratis verder spelen, en vanaf rang {rang_proef} kun je een week High roller proberen.
> [Terug]

### E-mailadres

> **Je e-mailadres**
> Hier sturen we je bevestiging, je betaalbewijs en de voorwaarden naartoe. Ben je je wachtwoord ooit kwijt, dan kun je het ook via dit adres herstellen. We sturen geen reclame.
> E-mailadres
> [Stuur de bevestigingslink]

> **Kijk in je mailbox**
> We hebben een link gestuurd naar {email}. Klik erop, dan ga je hier verder met betalen. De link werkt 24 uur.
> Niets ontvangen? Kijk in je spammap, of [stuur hem opnieuw].

Fout:

> Dit lijkt geen e-mailadres. Controleer of je het goed hebt getypt.

### Het afrekenscherm

Bovenaan, voor alles:

> Je betaalt met [[EIGENAAR: betaalmethoden]].

Keuze (verplicht, geen van drieën gekozen):

> **Hoe wil je betalen?**
> Elke maand, tot je opzegt · {prijs} per maand
> Eén maand, stopt vanzelf · {prijs}
> Een jaar, daarna per maand · {prijs_jaar}

Overzicht vlak boven de knop, in gewone tekstgrootte. Drie varianten:

> **{lidnaam}** · {prijs} per maand, inclusief btw
> {lid_zin} [Alle verschillen](/lidmaatschap#tabel)
> Je betaalt vandaag {bedrag}. Daarna elke maand {prijs}, tot je opzegt. Opzeggen kan altijd online, en je houdt alles tot het eind van de maand die je al betaalde.

> **{lidnaam}** · één maand, {prijs} inclusief btw
> Dit is één maand. Daarna stopt het vanzelf en schrijven we niets af.

> **{lidnaam}** · een jaar, {prijs_jaar} inclusief btw
> Je betaalt vandaag {prijs_jaar} voor twaalf maanden. Daarna loopt het per maand door voor {prijs} per maand, tot je opzegt. Een maand voor het eind krijg je een mail.

Onder elk overzicht:

> Je lidmaatschap begint meteen. Bedenk je je binnen {bedenktijd_dagen} dagen, dan krijg je je geld terug, min de dagen dat je lid was.
> [Voorwaarden (pdf)](/voorwaarden.pdf) · [Privacyverklaring](/privacy)

Vinkje (verplicht, leeg):

> Ik wil dat mijn lidmaatschap meteen begint.

Knop:

> [Betalen en lid worden]

Bij één maand:

> [Betalen]

([[JURIST: is "Betalen en lid worden" genoeg na HR 4 oktober 2024, of moet het "Bestelling met betalingsverplichting" zijn?]])

Fouten op het afrekenscherm:

> Kies hoe je wilt betalen.
> Vink aan dat je meteen wilt beginnen. Zonder dat vinkje kunnen we je lidmaatschap niet starten.

### Terug van de betaalprovider

> **Je bent nu {lidnaam}**
> Je betaling is binnen. De bevestiging staat in je mailbox, met de voorwaarden als pdf. Je volgende afschrijving is op {datum}.
> [Naar de Pixelstad]

> **We wachten nog op je bank**
> Dat duurt meestal minder dan een minuut. Je hoeft niets te doen. Deze pagina werkt zichzelf bij.

> **Je betaling is niet gelukt**
> Er is niets afgeschreven. Je kunt het opnieuw proberen of een andere manier van betalen kiezen.
> [Opnieuw proberen]

Duurt het langer dan een uur:

> Je betaling is nog niet bevestigd. Staat het geld wel van je rekening, stuur ons dan een bericht met het bewijsnummer uit je mail. Dan zoeken we het voor je uit.
> [Neem contact op](/contact?onderwerp=betaling)

---

## Opzeggen (twee klikken)

Klik 1, op `/account` en in het spel onder Jij, Lidmaatschap:

> [Lidmaatschap opzeggen]

Klik 2, één scherm. Geen aanbieding vooraf, geen tweede vraag. Beide knoppen even groot.

> **Lidmaatschap opzeggen?**
> Je blijft {lidnaam} tot {einddatum}. Daarna speel je gratis verder, met al je voortgang. We schrijven niets meer af.
> [Opzeggen] [Lid blijven]

Na opzeggen:

> **Opgezegd**
> Je blijft {lidnaam} tot {einddatum}. De bevestiging staat in je mailbox.
> [Toch doorgaan]

Liep er al een afschrijving voor de volgende periode:

> Er liep al een afschrijving voor de volgende periode. Die betalen we automatisch terug.

---

## Herroepen

De knop staat de hele bedenktijd naast de knop Opzeggen, op `/account` en in het spel. Hij heet altijd zo:

> [Aankoop herroepen]

Daarna één scherm:

> **Aankoop herroepen?**
> Je herroept je aankoop van {lidnaam} van {datum_aankoop}. Je lidmaatschap stopt meteen. Je betaalt alleen de {dagen_lid} dagen dat je lid was. Binnen 14 dagen krijg je {terug_bedrag} terug op de rekening of kaart waarmee je betaalde.
> [Herroeping bevestigen] [Terug]

Na bevestigen:

> **Herroepen**
> Je krijgt {terug_bedrag} terug. In je mailbox staat een bevestiging met de datum en de tijd.

### Herroepen zonder in te loggen `/herroepen`

> **Aankoop herroepen**
> Kun je niet inloggen, vul dan hieronder je gegevens in. Je vindt het bewijsnummer in de mail die je na je betaling kreeg.
> Gebruikersnaam
> E-mailadres waarmee je betaalde
> Bewijsnummer
> [Herroeping versturen]

> **Je herroeping is binnen**
> We sturen een bevestiging naar het e-mailadres van je account, met datum en tijd. Klopt alles, dan krijg je binnen 14 dagen je geld terug, min de dagen dat je lid was.

Fout:

> We vinden geen aankoop bij deze gegevens. Controleer het bewijsnummer in je mail. Lukt het niet, [stuur ons een bericht](/contact?onderwerp=betaling).

De bevestiging na versturen is altijd dezelfde, of de gegevens nu kloppen of niet. Zo kan niemand uitzoeken welke
accounts bestaan. De foutmelding hierboven verschijnt alleen voor een ingelogde speler.

---

## Proefweek (in het spel)

> **Een week High roller**
> Je krijgt zeven dagen alles van High roller, ook de Pixelstad. Het kost niets en je geeft geen betaalgegevens op. Na de week speel je gratis verder.
> [Start je proefweek] [Niet nu]

Aan het eind, als gewone melding in het spel (geen mail, geen aftellen):

> Je proefweek is voorbij. Je speelt weer gratis verder, met alles wat je in die week hebt verdiend.
> [Bekijk het lidmaatschap]
