# Specialist 03-ui/09: instap, lege toestanden, laden, fouten en sloten

Gelezen: BRIEF, 00-koers, 02-techniek (2.4, 3.2, 3.7-3.9, 6.4), 06-karakter-kleding (5, 6.7), 01-spel/09-eerste-uur, proto
(`start.html`, `karakter.html`, `casino.html`, `misdaden.html`, `componenten.css` §Toestanden), code (`tour.js`, `karakter.js`,
`state.js` pushState/deviceLock/toast, `game.html` boot, lege teksten in `pages/*.js`) en de schermafbeeldingen in
`/tmp/claude-0/tour/shots`. Het concept `03-ui-ux.md` bestond nog niet; dit is een bouwsteen ervoor.

## 1. Wat de beste praktijk is

1. **Uitleg op het moment zelf, niet vooraf.** Kaartjes bij het openen ("deck of cards") worden weggeklikt en vergeten; help
   die verschijnt als de speler het onderdeel gebruikt werkt wel, en moet makkelijk weg te halen en terug te vinden zijn
   (NN/g, *Onboarding Tutorials vs. Contextual Help*). Bij spellen die je door proberen leert, voegt een rondleiding niets
   toe (Andersen e.a., CHI 2012).
2. **Een lege toestand doet drie dingen**: zeggen dat het echt leeg is (en niet laadt of stuk is), in één zin uitleggen wat
   hier komt, en één knop naar de handeling die het vult. Nooit "geen gegevens" terwijl er nog geladen wordt (NN/g, *Designing
   Empty States in Complex Applications*).
3. **Laden volgens de drie grenzen**: onder 0,1 s voelt direct, tot 1 s blijft de gedachte vast, boven 10 s haakt men af
   (Nielsen, *Response Times: The 3 Important Limits*). Onder 1 s geen spinner of geraamte (dat flitst alleen); 2-10 s een
   geraamte dat de echte opbouw toont; boven 10 s een voortgangsbalk met tijd (NN/g, *Skeleton Screens 101*).
4. **Niets mag verspringen.** Ruimte vooraf vrijhouden voor wat later komt; verschuivingen binnen 500 ms na een tik tellen
   niet mee, de rest wel; doel CLS ≤ 0,1 (web.dev, *Cumulative Layout Shift*).
5. **Zonder verbinding**: meteen zeggen wat er aan de hand is en wat nog wél kan, werk lokaal bewaren en later versturen,
   alleen uitzetten wat echt de server nodig heeft, geen schermvullende laadvensters, tekst plus icoon (web.dev, *Offline UX
   design guidelines*).
6. **Foutmeldingen**: bij de plek van de fout, gewone taal, het precieze probleem, een weg vooruit, geen schuld, geen grap,
   ingevulde waarden bewaren; een venster alleen bij ernstige fouten (NN/g, *Error-Message Guidelines*).
7. **Sloten zonder drammen**: wachten, terugkomen op afspraak en betalen om over te slaan zijn de bekende "donkere patronen"
   in spellen (Zagal, Björk en Lewis, *Dark Patterns in the Design of Games*, FDG 2013). Een slot mag uitleggen en een weg
   tonen, maar geen schuldgevoel, nepurgentie of herhaling.
8. **Karaktermaker**: spelers kiezen beter en sneller met goede voorbeelden dan met losse schuiven (Game Developer, *How to
   help non-professional players better customize their character faces*); een eerste karakter hoort in minuten klaar te zijn,
   met de mogelijkheid het later te verfijnen (Kotaku, *Character Creation Should Take 5 Minutes*).

## 2. Toets

**Goed**
- `tour.js` is overslaanbaar, werkt met toetsen en wijst echte onderdelen aan. `state.js` probeert opslaan opnieuw met
  terugvallende wachttijd en houdt een kopie in `localStorage`; `deviceLockShow` heeft heldere teksten per geval.
- Lege teksten in `pages/bezit.js:140` en `:161` zijn goed: ze zeggen wanneer en waar je begint ("Je eerste zaak... kun je
  kopen vanaf ..."), met een link. `bank.js:70` legt uit waaróm storten niet kan (alleen zwart geld). Dat is de toon.
- Proto: `componenten.css` heeft al `.leeg`, `.skelet` (met minder-beweging) en `.foutvak`; de HUD toont "vol over 16
  minuten" (afspraak, geen uitleg). 02-techniek 3.7-3.9 en 6.4 regelen opslaan, offline en het casinoprotocol goed.

**Fout of zwak**
- **De instap houdt de speler vast.** Maker → startoutfit → 16 kaartjes, eerste klus na ±3-6 minuten (01-spel/09 §2). In de
  schermafbeeldingen staat het startoutfitvenster op **alle 19 pagina's** (`m_00` t/m `m_19`, `d_15_fam`): het komt terug op elke
  pagina tot je kiest, en de hoofdknop "Kies een outfit" is grijs zolang je niets koos. Een knop die niets doet zonder te
  zeggen waarom, op een venster zonder uitweg.
- **Rondleiding** vertelt over 14 dichte onderdelen, zes kaartjes wijzen op de telefoon naar "Meer", en kaartje 4 klopt niet
  ("word je te heet, dan komt de politie langs").
- **Opslaan faalt stil.** `pushState` probeert tot 60 s opnieuw maar de speler ziet nooit iets; ook offline niet (geen
  `online`/`offline`-luisteraar). Een 401 stuurt zonder uitleg naar de voorpagina.
- **Opstart** (`game.html:49`): alleen de merknaam op een leeg scherm terwijl ±70 scripts laden, daarna verschijnt alles in één
  klap. Een geraamte dat niet op de echte opbouw lijkt (NN/g noemt dit "frame display": het lijkt stuk).
- **Meldingen** (`toast`, `state.js:361`) verdwijnen na 3,2 s, ook foutmeldingen; geen `aria-live`, geen sluitknop. De proto
  heeft dat wel (`.meldingen aria-live="polite"`).
- **Sloten in de proto** gebruiken `opacity:.6` (`.rij.is-op-slot`, Baccarat in `casino.html:61`): grijze tekst op donker haalt
  het contrast niet en zegt alleen "Alleen High roller" zonder wat het is of hoe je erbij komt.
- **Concept 06 §5.1** zet de volledige maker van zes stappen "zonder sluitknop" vóór de eerste klus. Mooi als maker, te zwaar als
  eerste scherm; het botst met 01-spel/09 (30 s). Zie 3.1 voor de afweging.
- 02-techniek zegt niet wat de speler ziet als de server journaalregels **weigert** (`geweigerd:[n]`): het geld staat er al.

## 3. Aanbevelingen

### 3.1 Karaktermaker: snel op straat, diepte op verzoek

Voorstel: **één scherm "Wie ben jij?"** met de nieuwe tekenaar groot in beeld, en de volledige maker van 06 achter één knop
op hetzelfde scherm. Wie wil spelen is in 20-60 s weg; wie wil bouwen kan meteen tien minuten bouwen. Zo krijgt de eigenaar
een veel betere maker aan het begin, zonder dat die een drempel wordt.

| Deel | Inhoud | Gedrag |
|---|---|---|
| Pop | Heel lichaam, 45% van de schermhoogte op telefoon; tik = draaien (voor, driekwart, zij) | hertekent < 50 ms per keuze |
| Voorbeelden | 8 kant-en-klare personen (gemengd figuur, huid, leeftijd), dobbelsteen "Nog 8 andere" | nr. 1 staat al gekozen: de hoofdknop werkt vanaf seconde één |
| Snelle keuzes | Huid (12), kapsel (8 bij je figuur + "Meer"), haarkleur (12), baard (alleen bij m en n) | miniaturen tonen je eigen hoofd |
| Diepte | Knop **Alles aanpassen** opent de maker van 06 (lichaam, gezicht, haar, kenmerken, bijnaam) | zelfde venster, Terug brengt je hier |
| Hoofdknop | **Zo ga ik de straat op** | slaat op, sluit, naar de eerste klus |
| Onder de knop | *Tot morgen 14:05 kun je alles gratis veranderen bij Jij › Uiterlijk.* | tijd = maakmoment + 24 u (06 §5.4) |

- Geen achtergrond en geen startoutfit op dit scherm: kleding is eerst T-shirt, spijkerbroek en sneakers; de achtergrond met
  plus en min komt na de eerste vlucht (01-spel/09 §3.2, minuut 7). In de volledige maker staat bij stap 5: *Je achtergrond kies
  je zo meteen, als je weet wat vluchten en buit betekenen.*
- Geen sluitknop nodig, want er is geen verplichte keuze: de knop is altijd actief. Escape of terug = hoofdknop met de huidige pop.
- Na de eerste rang, in het feestmoment: *Je ziet er nog uit zoals op dag één. Bij de kapper en in Uiterlijk maak je je af.*
- Meten: `maker_tijd` (mediaan streefwaarde ≤ 60 s), `maker_vol` (aandeel dat Alles aanpassen opent), `maker_wijzig_24u`.

### 3.2 Geen rondleiding meer: uitleg op het moment

`tour.js` vervalt (eens met 01-spel/09). In de plaats drie lagen, elk met één vaste vorm:

1. **Eerste keer**: één **wijzer** (klein ballonnetje, geen donker scherm, geen knop Volgende) aan het onderdeel, de eerste keer
   dat het ertoe doet. Weg na de handeling of een tik ernaast. Hooguit één tegelijk en drie per sessie. Opslag
   `S.gezien = {sleutel: tijd}`.
2. **Vraagteken** naast elk begrip (energie, hitte, wit/zwart, kans, speldag): opent een blad met 2-3 zinnen en "Meer in de
   spelregels". Altijd terug te vinden; dit vervangt "rondleiding op verzoek".
3. **Mo's opdracht** bovenaan (01-spel/09 §3.1): wat je nu doet, niet wat alles is.

| Sleutel | Wanneer | Tekst bij de wijzer |
|---|---|---|
| `energie` | eerste aftrek energie | *Elke klus kost energie. Die loopt vanzelf weer vol: 5 per minuut.* |
| `wacht` | eerste wachttijd op een knop | *Even wachten tot je dit weer kunt. Doe zolang een andere klus.* |
| `kans` | eerste keer dat de kaart een kans toont | *Dit is je kans op succes. Goed spelen in de minigame maakt hem hoger.* |
| `hitte` | eerste keer hitte > 0 | *Zo goed let de politie op je. Het zakt vanzelf, 2 per minuut.* |
| `zwart` | eerste buit | *Buit is zwart geld. Uitgeven op straat kan, de bank wil het niet.* |
| `wit` | eerste wit geld | *Dit is wit geld. Dit mag wel op de bank.* |
| `cel` | eerste keer in de cel | *Je zit 40 seconden vast. Praten met de bewaker kan het korter maken.* |
| `nieuw-onderdeel` | onderdeel gaat open | *Nieuw: Training. Hier word je blijvend beter.* (één zin per onderdeel) |

### 3.3 Lege toestanden

Vorm (`.leeg`): icoon 56 px, titel die zegt wat er (nog) niet is, één zin over wat het je oplevert, één knop. Staat iets nog
op slot, dan zegt de zin wanneer het opengaat. Een lege toestand toont nooit eerder dan het antwoord van de server.

| Scherm | Titel | Zin | Knop |
|---|---|---|---|
| Bezit, geen zaken, op slot | Nog geen zaken | Je eerste zaak, een wasserette, kun je kopen vanaf Straatschoffie. Hij verdient ook als je er niet bent. | Naar de klussen |
| Bezit, geen zaken, open | Nog geen zaken | Een wasserette kost € 4.000 wit en verdient zichzelf in 3 speldagen terug. | Bekijk de wasserette |
| Familie, geen lid | Je staat er nog alleen voor | Een familie geeft je dagklussen, bescherming en een aandeel in de buit. De Nieuwe Garde neemt mensen aan vanaf Loopjongen. | Bekijk families |
| Bank, niets gespaard, wel wit geld | Je spaarrekening is leeg | Wat hier staat raak je niet kwijt als je wordt opgepakt, en het krijgt rente. | € 120 storten |
| Bank, alleen zwart geld | De bank neemt geen zwart geld aan | Je hebt € 340 zwart. Was het eerst wit, of verdien wit geld met een klusje. | Naar witwassen |
| Bank, helemaal niets | Nog niets te sparen | Met een klusje verdien je wit geld zonder risico. | Doe een klusje |
| Beleggen | Je hebt nog niets belegd | Koersen gaan op en neer. Begin klein: elk fonds kan vanaf € 100. | Bekijk de fondsen |
| Garage | Je garage is leeg | Auto's vind je op straat. Hoe zeldzamer, hoe meer de heler betaalt. | Ga auto's zoeken |
| Kast, plek leeg (vak) | (alleen icoon +) | Aria: *Hoofd, leeg. Tik om te kiezen.* | opent winkel op die plek |
| Kast, alleen startkleren | Dit is alles wat je hebt | Elk stuk geeft iets en kost iets. Op de Albert Cuyp beginnen de prijzen bij € 40. | Naar de markt |
| Start, "Klaar voor je" leeg | (blok verbergen) | Nooit een leeg kopje; het blok verschijnt pas als er iets klaarstaat. | |
| Start, "Loopt nog" leeg, na rang 1 | Er loopt niets voor je | Een training of deposito loopt door terwijl jij weg bent. | Start een training |
| Meldingen | Alles gelezen | Hier komt wat er gebeurde terwijl je weg was. | |
| Ranglijst, familie of zoeken leeg | Niemand gevonden met "pie" | Controleer de spelling of zoek op een deel van de naam. | Wis zoekopdracht |
| Logboek | Nog niets gebeurd | Je eerste klus komt hier te staan. | |
| Dealers | Nog geen dealers | Mo laat je eerst zelf verkopen. Vanaf 10 verkopen kun je iemand aannemen. | Naar Mo |

Regel voor bedragen in lege toestanden: echte getallen uit de data (`BIZ[0].p`, `zwart()`), nooit verzonnen.

### 3.4 Sloten: rang, lidmaatschap en tijdelijke blokkades

**Wat je ziet.** Een dicht onderdeel houdt zijn naam, icoon en volle tekstkleur (contrast ≥ 4,5:1); het slot is een icoon
plus een **chip** met de eis. Geen `opacity`. Alleen sloten van de volgende twee rangen zijn zichtbaar; de rest als één regel
*En nog 14 dingen bij hogere rangen*. Tik op een slot opent een blad, nooit een melding die wegvliegt.

| Soort | Chip | Blad (titel, tekst, knoppen) |
|---|---|---|
| Rang | *Straatschoffie* | **Juwelier in de Kalverstraat** · *Gaat open bij Straatschoffie. Je hebt nog 160 XP nodig, ongeveer 18 klussen.* · [Naar de klussen] |
| Geld | *€ 4.000 wit* | *Je hebt € 1.250 wit. Nog € 2.750.* · [Doe een klusje] |
| Lidmaatschap | *High roller* | **Baccarat** · *Baccarat speel je als High roller. Je kansen zijn dezelfde als in elk ander spel; je krijgt er een extra tafel bij.* · [Bekijk lidmaatschap] [Niet nu] |
| Tijd | *over 2:10* | Geen blad; de knop telt af. Tik op de klok: *Je kunt dit om 14:32 weer doen.* |
| Cel | *vast, 0:40* | Bovenaan alle klussen: *Je zit nog 40 seconden vast. Wat wel kan: praten met de bewaker of een bajesklus.* |

Aantal klussen bij rang = `ceil(nodigXP / gemiddeldeXP van je laatste 20 klussen)`, minimaal 1; minder dan 5 klussen gedaan →
zin weglaten.

**Lidmaatschap zonder drammen** (koers 3.5, bron 7):
- Ongevraagd hooguit **één** vermelding per dag, en nooit in de eerste drie dagen (01-spel/09 §3.6), nooit direct na verlies,
  arrestatie of een mislukte klus, nooit tijdens een minigame.
- Op wachttijdknoppen staat geen reclame. Wie op de klok tikt, ziet in het blad één regel: *Als VIP wacht je 25% korter.*
- Geen aftellende aanbiedingen, geen "Nee, ik speel liever langzaam": de weigerknop heet altijd **Niet nu**. Drie keer Niet nu
  op hetzelfde onderdeel → dat slot vraagt het niet meer ongevraagd.
- De stad-kaart voor gratis spelers: *Loop zelf door de stad. Voor VIP en High roller. Kijk eerst rond.* [Rondje van 3 minuten].

### 3.5 Laden zonder verspringen

| Tijd | Wat de speler ziet |
|---|---|
| 0-100 ms | Knop ingedrukt (kleur, geen tekstwijziging). Dubbel tikken telt één keer (`OW.actie`, 02 §3.2). |
| 100 ms-1 s | Niets extra. Server-acties: knop blijft ingedrukt en uitgeschakeld, breedte vast. |
| > 400 ms | Kleine draaier ín de knop, tekst blijft staan (geen "Laden..." dat de breedte verandert). |
| > 2 s, hele pagina met serverdata (markt, ranglijst, familie, profiel) | Geraamte in de echte opbouw (rijen, grafiekvlak), `.skelet`. |
| > 8 s | Onder de knop: *Dit duurt langer dan normaal.* |
| > 30 s | Foutblok uit 3.6 met Opnieuw proberen. |

- **Opstart**: de server vult HUD en tabbalk al met echte waarden (geld, energie, rang uit `opstart`, 02 §2.4), en de inhoud
  krijgt een geraamte van de laatst bezochte pagina. Als de bundel draait, vervangt die alleen de inhoud. Geen merknaam op zwart.
- Pagina's die alleen `S` lezen (klussen, training, kast, bank-saldo) tekenen meteen: nooit een geraamte.
- Ruimte vooraf: elke kaart met variabele inhoud heeft een `min-height`; meldingen zweven (`position:fixed`), duwen niets
  weg; tellers en bedragen `font-variant-numeric: tabular-nums` zodat aftellen niet schuift; fonts met een `size-adjust`
  terugvaller; elk beeld en elke pop met vaste breedte en hoogte.
- Minigames: het raamwerk laadt sprites in de fase "uitleg"; de startknop is pas actief als alles klaar is, met de tekst
  *Klaar?* in plaats van een laadbalk. Duurt het > 1 s: draaier op de knop.
- Toets: Playwright meet CLS ≤ 0,05 op Start, Klussen, Bank en Kast op een telefoonviewport met 4× CPU-vertraging.

### 3.6 Verbinding weg en server zegt nee

Alles in gewone taal, zonder foutcodes in de hoofdtekst (een korte code mag klein onderaan voor hulp: *Code 7F3A*).
Ernst bepaalt de vorm: **balk** (bovenaan, blijft tot het over is), **melding** (onderaan, sluitknop, fouten blijven 8 s en
gaan niet weg bij hover of focus), **blok** (in de pagina), **venster** (alleen bij 409, 401 en een kapotte start).

| Toestand | Vorm | Tekst | Gedrag |
|---|---|---|---|
| Geen verbinding | balk, grijs, icoon wolk-streep | *Geen verbinding. Je kunt doorspelen; we bewaren alles en versturen het zodra je weer online bent.* | Na `offline` of 3 mislukte verzoeken. Online-only knoppen uit met *Kan alleen online* (02 §3.9). |
| Weer online | melding 3 s | *Je bent weer online. Alles is bewaard.* | Pas na geslaagde opslag tonen, niet bij het `online`-signaal. |
| Opslaan lukt 30 s niet | balk, oranje | *Opslaan lukt even niet. Je voortgang staat veilig op dit apparaat.* [Nu proberen] | Spelen gaat door. Sluiten van het tabblad: `beforeunload`-vraag alleen als er > 60 s onverstuurd is. |
| Traag (> 3 s per verzoek) | geen | | Geen balk voor traagheid alleen; knoppen volgen 3.5. |
| Sessie verlopen (401) | venster | *Je bent uitgelogd. Log opnieuw in; wat je deed is bewaard.* [Inloggen] | Klad blijft in `ow_klad`, na inloggen eerst versturen. Inloggen in een blad, niet naar de voorpagina. |
| Ander apparaat (409) | venster | Tekst uit 02 §3.8. [Hier verder spelen] | Ongewijzigd goed. |
| Te weinig geld (server) | melding bij de knop | *Je hebt € 1.250 wit, dit kost € 4.000.* | Kan alleen als `T` achterliep; `T` meteen bijwerken. |
| Prijs veranderd (markt 409) | blok in het koopblad | *De koers is net veranderd: € 12,40 werd € 12,95. Wil je voor de nieuwe prijs kopen?* [Kopen voor € 12,95] [Annuleren] | Bedrag blijft ingevuld. |
| Te snel (429) | melding | *Rustig aan. Over 5 seconden kan het weer.* | Knop telt af. |
| Journaal geweigerd | melding, blijft tot sluiten | *We hebben € 1.200 teruggezet. Die boeking paste niet bij de tijd die verstreek. Klopt dit niet? Meld het via Hulp.* | Eén melding per opslag, opgeteld. Nooit stil. |
| Casino zonder antwoord | in het spel | Rollen draaien door tot 30 s, daarna: *We halen je uitslag op zodra je verbinding hebt. Je inzet is niet weg.* | Protocol 02 §6.4; bij herstel de uitslag als melding. |
| Deel laadt niet (mg, casino) | blok | *Dit deel van het spel kon niet laden.* [Opnieuw proberen] | Twee keer stil opnieuw (02 §2.4). |
| Start mislukt | heel scherm | *Het spel kon niet starten. Meestal helpt opnieuw laden.* [Opnieuw laden] *Code 7F3A* | Melden aan `/api/fout`. |
| Onderhoud (503) | heel scherm | *We zijn even bezig met het spel. Over ongeveer 10 minuten zijn we terug. Je voortgang is veilig.* | Om de 30 s zelf opnieuw proberen. |
| Nieuwe versie | melding met knop | *Er is een nieuwe versie. Laad opnieuw als je klaar bent.* [Nu laden] | Nooit midden in een minigame of casinoronde tonen. |
| Onverwachte fout in een actie | melding | *Dat lukte niet. Er is niets afgeschreven. Probeer het nog eens.* | Alleen "niets afgeschreven" zeggen als dat waar is (actie was niet geboekt). |

**Optimistisch of wachten.** Lokaal (journaal) en dus direct: klussen, training, klusjes, dealen, kleding aantrekken.
Wachten op de server: casino, markt, bezit kopen/verkopen, codes, lidmaatschap, overboeken naar spelers. Bij die tweede soort
verschijnt geld pas na het antwoord; nooit eerst tonen en dan terugdraaien.

### 3.7 Schrijfregels voor deze teksten (voor 03-ui/10)

Eerst wat er is, dan wat je kunt doen. "Je" en werkwoorden, geen "Er is een fout opgetreden", geen "Oeps", geen uitroeptekens
in fouten. Getallen met eenheid en wit/zwart erbij. De knop zegt de handeling ("€ 120 storten"), niet "OK".

## 4. Wat eruit kan en wat moet blijven

**Eruit**: `tour.js`, `S.tour`, het zoekwoord "rondleiding"; het startoutfitvenster dat op elke pagina terugkomt; uitgeschakelde
hoofdknoppen zonder uitleg; `opacity` als slotteken; de merknaam op zwart bij het opstarten; stil falend opslaan; meldingen
die fouten na 3,2 s weghalen; doorsturen naar de voorpagina bij 401.

**Blijven**: de teksten van `deviceLockShow` (die per geval), de lege teksten van `bezit.js` als voorbeeld van toon, de
opslagwachtrij met terugval en `localStorage`-kopie, `.leeg`/`.skelet`/`.foutvak` uit de proto, de afteltekst in de HUD.

## 5. Vijf beslispunten

1. **Maker: één scherm met voorbeelden en "Alles aanpassen", in plaats van zes verplichte stappen (3.1).**
   Advies: ja; 06 houdt de volledige maker, alleen de ingang verandert. Achtergrond na de eerste vlucht.
   Risico als we het niet doen: de mooiste nieuwe functie wordt de grootste afhaakplek in minuut één.
2. **Rondleiding weg, wijzers en vraagtekens erin (3.2), met een harde grens van één wijzer tegelijk en drie per sessie.**
   Advies: ja. Risico: zonder grens groeien wijzers uit tot een nieuwe rondleiding in stukjes.
3. **Elk scherm heeft een ontworpen lege toestand met echte getallen en één knop (3.3); een test zoekt lege lijsten zonder `.leeg`.**
   Advies: ja. Risico: de nieuwe speler ziet op de helft van de pagina's "€ 0" en lege kaders en weet niet wat te doen.
4. **Lidmaatschapsregels als vaste code (`OW.aanbod.mag()`): 1× per dag, niet in de eerste drie dagen, niet na verlies,
   "Niet nu" zonder schuldgevoel (3.4).** Advies: ja. Risico: verkoop die voelt als drammen kost vertrouwen en recensies, juist
   bij een spel met een gratis kern.
5. **Zichtbare verbindingstoestanden en nooit stil falen (3.6), plus een CLS-toets ≤ 0,05 (3.5).**
   Advies: ja, samen met 02-techniek bouwen. Risico: spelers denken dat hun voortgang weg is, of tikken op een knop die net
   versprong, en geven het spel de schuld.

## Bronnen

1. NN/g, *Onboarding Tutorials vs. Contextual Help*: https://www.nngroup.com/articles/onboarding-tutorials/
2. Andersen e.a., *The Impact of Tutorials on Games of Varying Complexity* (CHI 2012): https://grail.cs.washington.edu/projects/game-abtesting/chi2012/
3. NN/g, *Designing Empty States in Complex Applications: 3 Guidelines*: https://www.nngroup.com/articles/empty-state-interface-design/
4. Nielsen, *Response Times: The 3 Important Limits*: https://www.nngroup.com/articles/response-times-3-important-limits/
5. NN/g, *Skeleton Screens 101*: https://www.nngroup.com/articles/skeleton-screens/
6. web.dev, *Cumulative Layout Shift (CLS)*: https://web.dev/articles/cls
7. web.dev, *Offline UX design guidelines*: https://web.dev/articles/offline-ux-design-guidelines
8. NN/g, *Error-Message Guidelines*: https://www.nngroup.com/articles/error-message-guidelines/
9. Zagal, Björk, Lewis, *Dark Patterns in the Design of Games* (FDG 2013): https://research.chalmers.se/en/publication/177148
10. Game Developer, *How to help non-professional players better customize their character faces*: https://www.gamedeveloper.com/design/how-to-help-non-professional-players-better-customize-their-character-faces-
11. Kotaku, *Character Creation Should Take 5 Minutes, No More, No Less*: https://kotaku.com/character-creation-should-take-5-minutes-no-more-no-l-1839135571
