# 08 · Website: sitemap, indeling en alle teksten

Ontwerp voor de publieke site rond het spel (alles behalve `/game`, `/stad`, `/verhaal` en `/admin`). Onderbouwing:
`docs/revamp/inventaris/08-website-server.md` (verder "inv. 08"). De teksten in dit document zijn bedoeld om zo te plaatsen.

Afspraken in dit document:

- `{naam}` is een getal of naam die de server uit de code haalt bij het renderen. De lijst met bronnen staat in hoofdstuk 5.
  Waar het definitieve getal uit een ander ontwerp moet komen, staat dat erbij.
- `[[EIGENAAR: ...]]` moet de eigenaar zelf invullen (bedrijfsgegevens, e-mailadres, keuzes). Zolang er nog één in de site
  staat, weigert de controle (hoofdstuk 9) de bouw.
- Teksten voor spelers staan in blokken met `>`; alles daarbuiten is uitleg voor de bouwer.

---

## 1. Keuzes in het kort

1. **Acht tabs, elk een eigen adres**: Spel, Pixelstad, Verhaal, Misdaden, Casino, Families, Lidmaatschap, Hulp. Een tab is
   een gewone pagina met een eigen adres, titel en deelafbeelding; de tabbalk is navigatie, geen JavaScript-wisselaar. Zo is
   elke tab deelbaar, vindbaar en werkt hij zonder script. Rangen en training gaan op in Spel (minder tabs, en een nieuwe
   speler snapt "rangen" pas als hij weet wat een klus is).
2. **Alles kant-en-klaar van de server**, ook de onderpagina's (nu lege hulzen, inv. 08 §1.1). Zelfde aanpak als
   `lp-views.js`: pure functies die HTML teruggeven, met getallen uit de code.
3. **De voorpagina is kort**: banner, acht tegels, drie stappen, de menukaart, vier vragen. De uitleg staat in de tabs.
4. **Eén vaste opbouw per tab**: banner met kop en twee zinnen, drie tot zes blokken met beeld, één knop onderaan.
5. **E-mailadres bij registreren is optioneel, bij betalen verplicht.** Zonder e-mail geen wachtwoordherstel; dat zeggen we
   eerlijk in het formulier. Wie betaalt, moet een bevestiging en een herroepingsformulier kunnen krijgen (inv. 08 §3.2.4).
6. **Het casino krijgt een eigen leeftijdsvraag (18+)** bij de eerste keer openen, op de server bewaard. Nu kan iedere
   16-jarige erin (inv. 08 §3.2.3).
7. **Geen cookiebanner**, zolang de site alleen functionele opslag gebruikt. Wel een korte cookiepagina.

---

## 2. Sitemap

Kolom "Render": **S** = volledig door de server gerenderd (inhoud staat in de HTML), **S+** = server rendert, een klein
script voegt gedrag toe (tabs, uitklappen, clips), **N** = noindex.

| Adres | Doel | Render | Bron (nieuwe bestanden in `public/js/site/`) |
|---|---|---|---|
| `/` | Eerste indruk, naar de tabs en naar registreren | S+ | `v-home.js` |
| `/spel` | Hoe het klikspel werkt: speldag, energie, rangen, geld, personage, bezit, training | S+ | `v-spel.js` |
| `/pixelstad` | De stad voor VIP en High roller: wat je er kunt en wat alleen daar kan | S+ | `v-pixelstad.js` |
| `/verhaalmodus` | Uitleg over De Bezorger; het spel zelf blijft op `/verhaal` | S | `v-verhaal.js` |
| `/misdaden` | Alle klussen per rang, minigames, wat er gebeurt als het misgaat | S+ | `v-misdaden.js` |
| `/casino` | Alle casinospellen, spelgeld en 18+ bovenaan | S+ | `v-casino.js` |
| `/casino/<spel>` | Regels en uitbetaling per spel | S | `v-casino.js` |
| `/families` | Alle families, familierangen, grote klus, macht | S | `v-families.js` |
| `/families/<id>` | Eén familie: verhaal, voordeel, eis om binnen te komen | S | `v-families.js` |
| `/lidmaatschap` | De menukaart, alle verschillen, betalen en opzeggen | S+ | `v-lid.js` (leest `lid-data.js`) |
| `/hulp` | Beginnersgids, alle vragen, problemen oplossen | S+ | `v-hulp.js` |
| `/contact` | Contactformulier, e-mailadres, bedrijfsgegevens | S+ | `v-contact.js` |
| `/spelregels` | Gedragsregels, valsspelen, straffen, bezwaar | S | `v-regels.js` |
| `/nieuws`, `/nieuws/<slug>` | Updates met datum | S | `v-nieuws.js`, berichten in `content/nieuws/*.md` |
| `/privacy` | Privacyverklaring | S | `v-juridisch.js` |
| `/voorwaarden` | Algemene voorwaarden | S | `v-juridisch.js` |
| `/cookies` | Welke opslag de site gebruikt | S | `v-juridisch.js` |
| `/inloggen`, `/registreren` | Losse pagina's voor het venster (werken zonder script, deelbaar) | S+, N | `v-auth.js` |
| `/wachtwoord-vergeten`, `/wachtwoord-herstellen` | Herstel via e-mail | S+, N | `v-auth.js` |
| `/e-mail-bevestigen` | Link uit de bevestigingsmail | S, N | `v-auth.js` |
| 404 | Doodlopende steeg | S, N | `v-404.js` |

Doorsturen (301): `/start` → `/registreren`, `/rangen` → `/spel#rangen`, `/training` → `/spel#training`,
`/casino/zoete-buit` → `/casino/suikerbaron` (bestaat), `/index`, `/index.html` → `/`, `/game.html` → `/game`.

Kop op elke pagina: logo (naar `/`), tabbalk, "Inloggen", knop "Speel gratis" (ingelogd: naam en "Verder spelen").
Voet op elke pagina: zie §4.20.

**Waarom `/verhaalmodus` en niet `/verhaal`**: `/verhaal` is het spel zelf en blijft ongewijzigd (koers §2.1).

---

## 3. Vormgeving van de site

### 3.1 Tabs, kleuren en iconen

De site blijft donker (huidige `--bg`), met per tab één accentkleur voor de streep in de tabbalk, het icoon, de rand van de
banner en de knop. Lopende tekst blijft altijd `--fg`; gekleurde tekst alleen in koppen van 20 px en groter. Alle kleuren
hieronder halen minstens 4,5:1 op `--bg`.

| Tab | Icoon (eigen SVG-sprite `public/img/site/iconen.svg`) | Kleur (token) |
|---|---|---|
| Spel | gleufhoed | `--w-jij` #f2c230 |
| Pixelstad | drie gevels naast elkaar | `--w-leven` #5ce1c4 |
| Verhaal | pizzadoos | `--w-verhaal` #ff6b6b (nieuw) |
| Misdaden | koevoet | `--w-straat` #ff7a1a |
| Casino | fiche | `--w-geld` #3fe395 |
| Families | zegelring | `--w-macht` #b8a1ff |
| Lidmaatschap | drie bekers (S, M, L) | `--w-hr` #a855f7 |
| Hulp | reddingsboei | `--w-politie` #a9dcff |

Iconen: 24 × 24, lijn 2 px, ronde uiteinden, één kleur (`currentColor`). Geen emoji.

### 3.2 Tabbalk

- **Desktop** (≥ 1024 px): logo links, acht tabs met icoon en woord, rechts Inloggen en de knop. Actieve tab: streep van
  3 px in de tabkleur onder het woord, `aria-current="page"`.
- **Tablet en telefoon**: kop van 56 px met logo, Inloggen en de knop. Daaronder een plakkende tabbalk van 48 px die
  horizontaal schuift (`overflow-x: auto`, `scroll-snap`), icoon boven woord, actieve tab bij het laden in beeld geschoven.
  Een zachte vervaging rechts laat zien dat er meer is. Geen hamburgermenu voor de tabs; voor de voetlinks wel een "Meer".
- Doelgrootte overal minstens 44 × 44 px.

### 3.3 Banners

Elke tab opent met een banner van volle breedte: 21:9 op desktop (max. 480 px hoog), 4:5 op telefoon met de tekst onder het
beeld in plaats van eroverheen. Links (desktop) of onder (telefoon) de kop, twee zinnen en de knop. Beelden komen uit het
spel zelf: `scripts/lp-build.js` (stilstaand) en `scripts/lp-rec.js` (clips) maken ze na elke grote versie opnieuw, met een
eigen gemaakt personage in beeld waar dat kan. Formaten: AVIF en JPEG, 1600, 1200 en 800 px breed, `srcset`, en een
`?v=<appversie>` in plaats van het vaste `?v=1` (inv. 08 §1.3). Wat er op elke banner staat, staat bij de pagina.

### 3.4 Vaste blokken

- **Feitenrij**: drie tot vier getallen met een onderschrift (zoals nu de rij onder de hero).
- **Kaart**: beeld boven, kop, één of twee zinnen. Op telefoon onder elkaar, op desktop twee of drie naast elkaar.
- **Clipblok**: video uit het spel, `preload="none"`, poster, speelt pas in beeld, niet bij Save-Data (bestaat al).
- **Uitklapper**: `<details>` voor lange lijsten (alle klussen, alle verschillen, alle vragen). Werkt zonder script.
- **Slotblok**: één zin en één knop. Ingelogd verandert "Speel gratis" in "Verder spelen".

---

## 4. Pagina's: indeling, beeld en teksten

### 4.1 Voorpagina `/`

| # | Blok | Telefoon | Desktop | Beeld |
|---|---|---|---|---|
| 1 | Banner | beeld boven, tekst eronder | tekst links, beeld rechts | Avond in de Pixelstad: jouw personage op een grachtenbrug, achter hem drie gevels en in de verte de Domtoren en een havenkraan. Tot de nieuwe stad er is: de huidige scène onder de Berlagebrug. |
| 2 | Feitenrij | 2 × 2 | 4 naast elkaar | geen |
| 3 | Acht tegels | 2 kolommen | 4 × 2 | per tab een uitsnede uit zijn eigen banner |
| 4 | Zo begin je | onder elkaar | 3 naast elkaar | karaktermaker, eerste klus |
| 5 | Menukaart (kort) | onder elkaar, HR bovenaan | 3 naast elkaar | bekers S, M, L |
| 6 | Vier vragen | uitklappers | twee kolommen | geen |
| 7 | Slotblok | | | geen |

> **Van {rang_eerste} tot {rang_laatste}**
> Onderwereld is een Nederlands maffiaspel in je browser. Je begint met {startgeld} onder de Berlagebrug en werkt je met klussen omhoog. Gratis te spelen, op je telefoon en op je computer.
> [Speel gratis] [Inloggen]
> 16+ · casino 18+ · alleen spelgeld

Feitenrij:

> **{aantal_rangen}** rangen · **{aantal_misdaden}** klussen · **{aantal_families}** families · **{aantal_casinospellen}** casinospellen

Tegels (kop en één zin, de hele tegel is een link):

> **Spel** · Hoe een speldag werkt en hoe je hogerop komt.
> **Pixelstad** · Loop en rijd zelf door een stad met stukjes Rotterdam, Utrecht en Amsterdam.
> **Verhaal** · De Bezorger: een pizzakoerier van zestien die de verkeerde mensen leert kennen.
> **Misdaden** · Van bedelen bij Centraal tot een bankoverval. Je speelt de klus zelf.
> **Casino** · {aantal_casinospellen} spellen met spelgeld. Er valt niets echts te winnen.
> **Families** · Kies een familie en werk je op naar het hoofd van de tafel.
> **Lidmaatschap** · Gratis, VIP of High roller. Wat je krijgt en wat het kost.
> **Hulp** · Vragen, spelregels en hoe je ons bereikt.

> **Zo begin je**
> 1. **Maak een account.** Een naam en een wachtwoord is genoeg. Een e-mailadres is handig, want dan kun je je wachtwoord herstellen.
> 2. **Maak je personage.** Kies je gezicht, haar en bouw, en een achtergrond die je een klein voordeel en een klein nadeel geeft.
> 3. **Doe je eerste klus.** Bedelen bij Centraal levert weinig op. Maar ergens moet je beginnen.
> [Speel gratis]

Menukaart kort: de drie kaarten uit §4.8 zonder de lijst met voordelen, alleen naam, maat, prijs en de regel eronder.
Daaronder de link "Alles over het lidmaatschap".

Vier vragen: "Kost het iets?", "Speel ik met echt geld?", "Moet ik iets downloaden?", "Vanaf welke leeftijd?" (teksten in
§4.9), plus de link "Alle vragen".

> **Klaar voor je eerste klus?**
> [Speel gratis]

### 4.2 Spel `/spel`

| # | Blok | Beeld |
|---|---|---|
| 1 | Banner | Het dashboard van het klikspel op een telefoon, schuin in beeld, met je personage en het volgende doel bovenaan. |
| 2 | Een speldag | klok met zes vakjes (een tekening, geen schermafdruk) |
| 3 | Energie en wachttijden | energiebalk uit het spel |
| 4 | Rangen (`#rangen`) | de rangenrail van nu, schuifbaar, met per rang wat er opengaat |
| 5 | Wit en zwart geld | twee stapels geld, een met wikkel, een met elastiekje |
| 6 | Je personage en kleding | drie keer hetzelfde personage in andere kleding, met bij elk een voordeel en nadeel |
| 7 | Bezit | woningen van matras tot penthouse, als rij (bestaat al als `lp-klim`) |
| 8 | Training en ontspannen (`#training`) | sportschool uit het spel |
| 9 | Slotblok | |

> **Zo werkt Onderwereld**
> Je bent een nobody met {startgeld} en een matras onder de brug. Met klussen verdien je geld en ervaring, en met ervaring stijg je in rang.

> **Een speldag**
> Een speldag duurt {speldag_uur} uur, dus er gaan er {speldagen_per_dag} in een echte dag. Aan het eind van elke speldag betalen je zaken uit en lopen er nieuwe opdrachten. Je hoeft er niet de hele dag bij te zijn: wat je zaken verdienen, staat klaar als je terugkomt.

> **Energie en wachttijden**
> Elke klus kost energie. Je begint met {energie_start} punten en er komt er elke {energie_seconden} seconden een bij, dus na {energie_vol_min} minuten is je tank weer vol. Na een klus moet je even wachten voor je hem opnieuw doet. Intussen kun je trainen, werken of een andere klus doen.

> **{aantal_rangen} rangen** (`#rangen`)
> Iedereen begint als {rang_eerste}. Het is de enige rang die je krijgt zonder er iets voor te doen. Met elke rang gaan er nieuwe klussen, winkels en plekken open. Vanaf {rang_carjacken} mag je auto's stelen, vanaf {rang_huurmoord} neem je huurmoorden aan.
> (De rail toont per rang: naam, benodigde ervaring en wat er opengaat. Gegenereerd uit `RANKS` en de `r` van klussen en spullen.)

> **Wit en zwart geld**
> Wat je met misdaad verdient, is zwart. Daar kun je niet alles mee kopen: een woning of een zaak wil wit geld zien. Zwart geld maak je wit met je zaken, of je laat het iemand anders doen tegen een flinke vergoeding. Wit geld zet je op de bank, waar het veilig staat als je wordt opgepakt.

> **Je personage en kleding**
> Je maakt je eigen personage en dat zie je overal terug: in het spel, in de minigames en in de Pixelstad. Kleding doet meer dan er goed uitzien. Een maatpak maakt je geloofwaardiger bij fraude, maar valt op als je wegrent. Een trainingspak is precies andersom. Elk stuk heeft een voordeel en een nadeel, en een complete set geeft nog wat extra.
> Er zijn {aantal_kleding} kledingstukken in {aantal_stijlen} stijlen.

> **Wat je bezit**
> Je begint onder de Berlagebrug en kunt doorgroeien tot {woning_laatste}. Er zijn {aantal_woningen} woningen, die je zelf inricht. Daarnaast koop je zaken die elke speldag uitbetalen, en auto's die je zelf steelt of koopt.

> **Training en ontspannen** (`#training`)
> Bij {aantal_trainingen} trainingen word je blijvend beter in een vak, zoals sloten openen of vluchten. Ontspannen werkt de andere kant op: het haalt de spanning weg, zodat je minder fouten maakt. Een middag in de sauna of een weekend weg, dat kost geld en tijd.

> **Klaar om te beginnen?** [Speel gratis]

### 4.3 Pixelstad `/pixelstad`

Teksten over gebouwen, missies en stadsdelen volgen het ontwerp van de Pixelstad (ontwerp 06 en 07). Namen hieronder komen
uit inventaris 07 §6.2; veranderen ze, dan ook hier.

| # | Blok | Beeld |
|---|---|---|
| 1 | Banner | Schemer boven de stad, camera van boven: links havenkranen bij de Maas, midden de Domtoren, rechts grachtenpanden. |
| 2 | Drie stadsdelen | drie kaarten, elk met een straatbeeld op ooghoogte |
| 3 | Lopen, rijden, eerste persoon | clip van 8 s: lopen, in een auto stappen, wisselen naar eerste persoon |
| 4 | Wat je alleen hier kunt | zes kaarten met een binnenruimte |
| 5 | VIP en High roller in de stad | twee kolommen, HR met kader |
| 6 | Wat heb je nodig | korte lijst |
| 7 | Slotblok | |

> **De Pixelstad**
> In de Pixelstad loop je zelf door de straten. Je stapt binnen bij de bank, rijdt met een gestolen auto naar de haven en zit 's nachts in de achterkamer van het casino.
> [Bekijk het lidmaatschap]
> Voor VIP en High roller. Zelfde account, zelfde personage, zelfde geld als in het klikspel.

> **Drie steden in één**
> **Maashaven** lijkt op Rotterdam: hoog, modern en altijd bezig. Hier gaat het om smokkel en de haven.
> **Domstad** lijkt op Utrecht, met de werven langs de gracht en kelders onder de straat. Hier zit het geld: de bank, de beurs en het station.
> **Grachtengordel** lijkt op Amsterdam, met smalle panden en bruggetjes. Kunst, het casino en de mensen die alles al hebben.

> **Lopen, rijden of door je eigen ogen**
> Je bekijkt de stad van boven, van achter je personage of door zijn ogen. Wisselen kan altijd. Op je telefoon stuur je met je duim, op de computer met toetsenbord en muis.

> **Wat je alleen hier kunt**
> - **Binnen bij de bank.** Je staat aan het loket voor je geld, en op een dag sta je er met een plan.
> - **In de haven.** Containers omleiden, de douane omkopen en een lading wegrijden voor de dag begint.
> - **Kunst stelen.** In het museum sluip je tussen de lasers door, in het veilinghuis verkoop je wat je hebt meegenomen.
> - **Je eigen huis.** Je richt het in, zet je auto's in de garage en slaapt er om energie te krijgen.
> - **Achtervolgingen.** Wie in de stad een klus verprutst, heeft de politie in de achteruitkijkspiegel.
> - **{stad_missies_vip} missies** met een eigen opdrachtgever, die je in het klikspel niet tegenkomt.

> **VIP of High roller in de stad**
> Met VIP heb je de stad en {stad_gebouwen_vip} gebouwen. High roller krijgt er {stad_gebouwen_extra} bij, waaronder een penthouse met uitzicht over de Maas, een jacht in de privéhaven, een hangar op het vliegveld en een besloten club waar rechters aan tafel zitten. Daarmee komen er {stad_missies_extra} missies bij die je als VIP niet kunt doen.

> **Wat heb je nodig?**
> Een computer of een telefoon van de laatste vijf jaar en een recente browser. Je hoeft niets te installeren. Op een oudere telefoon zet het spel zelf het beeld wat eenvoudiger.

> **De stad ligt open.** [Word VIP of High roller]
> Nog geen lid? Het klikspel is gratis. [Speel gratis]

### 4.4 Verhaal `/verhaalmodus`

| # | Blok | Beeld |
|---|---|---|
| 1 | Banner | Luca op zijn scooter met de pizzadoos achterop, avond, Westbuurt, flats op de achtergrond. Cutscènebeeld uit `/verhaal`. |
| 2 | Waar gaat het over | twee alinea's naast een portret van Luca |
| 3 | Seizoenen | rij met drie kaarten, de eerste "gratis" |
| 4 | Hoe het speelt | clip van een keuze in de ondertitel |
| 5 | Slotblok | |

> **De Bezorger**
> Luca De Santis is zestien en bezorgt pizza's in de Westbuurt. Op een avond staat hij met een doos voor de verkeerde deur.
> [Speel hoofdstuk 1 gratis]

> **Waar gaat het over?**
> De Bezorger is een verhaal dat je speelt, los van het klikspel en de Pixelstad. Je volgt Luca van zijn eerste bezorgrit tot de keuzes die hij later liever anders had gemaakt. Wat je kiest, komt later terug.
> Luca heeft zijn eigen geld en zijn eigen spullen. Wat je in het verhaal doet, verandert niets aan je spelstand in het klikspel.

> **Seizoenen**
> **Hoofdstuk 1 · Dozen.** Gratis voor iedereen.
> **Hoofdstuk 2 · Twee bazen.** Voor VIP en High roller.
> **Hoofdstuk 3 · De hoek.** Voor VIP en High roller.
> (Lijst gegenereerd uit de hoofdstukken in de verhaalbestanden; titels uit README §Verhaalmodus.)

> **Hoe het speelt**
> Je rijdt zelf door de stad, praat met mensen en kiest wat Luca zegt. Tussendoor zie je korte filmpjes. Ondertitels staan altijd aan, en filmpjes kun je overslaan.

> **Begin bij de eerste doos.** [Speel hoofdstuk 1 gratis]

Ingelogd zonder lidmaatschap verandert de knop bij hoofdstuk 2 en 3 in "Word VIP om verder te lezen" naar `/lidmaatschap`.

### 4.5 Misdaden `/misdaden`

| # | Blok | Beeld |
|---|---|---|
| 1 | Banner | Je personage bij een kluis, zaklamp in de mond, het minigame-scherm half zichtbaar. |
| 2 | Feitenrij | klussen, minigames, rangen |
| 3 | Je speelt de klus zelf | vier clips, op telefoon schuifbaar |
| 4 | Alle klussen | filter op rang, lijst (server rendert de volledige lijst, script filtert) |
| 5 | Als het misgaat | drie stappen: betrapt, gepakt, bajes |
| 6 | Auto's en huurmoorden | twee kaarten |
| 7 | Slotblok | |

> **Misdaden**
> Er zijn {aantal_misdaden} klussen, van bedelen bij Centraal tot een overval op de bank. Bij de meeste speel je een kort spel, en hoe beter je dat doet, hoe groter je kans en je buit.

Feitenrij: `{aantal_misdaden} klussen` · `{aantal_minigames} soorten minigames` · `{aantal_rangen} rangen`.

> **Je speelt de klus zelf**
> Een slot kraken doe je met gevoel en timing. Zakkenrollen draait om het juiste moment. Bij een overval moet je snel kiezen wat je meeneemt. Hoe beter je speelt, hoe meer het oplevert. Je kunt een spel ook overslaan, maar dan is je kans kleiner.

> **Alle klussen**
> Kies een rang om te zien wat je dan kunt doen.
> (Per klus: naam, plek, één zin, energie, wachttijd, buit van/tot. Kolom "kans" weg: die hangt van te veel af en wekt verkeerde verwachtingen. Lege waarden als "nee", niet als streepje.)

> **Als het misgaat**
> **Betrapt.** Je rent weg of je trapt het gaspedaal in. Dat speel je zelf.
> **Gepakt.** Je wordt verhoord en krijgt een straf. Met een goede advocaat of een lagere borg ben je sneller buiten.
> **In de bajes.** Je zit je tijd uit, werkt in de werkplaats of probeert te ontsnappen. Het spel gaat gewoon door.

> **Auto's en huurmoorden**
> Vanaf {rang_carjacken} steel je auto's. Je verkoopt ze aan een heler of zet ze in je garage. Vanaf {rang_huurmoord} neem je huurmoorden aan. Die betalen goed, maar iemand komt ooit verhaal halen.

> **Eerste klus vandaag nog.** [Speel gratis]

### 4.6 Casino `/casino` en `/casino/<spel>`

De lijst met spellen en de uitbetalingen komen uit één bron (`casino-data.js`, ontwerp 03). Bovenaan, niet in de kleine letters:

| # | Blok | Beeld |
|---|---|---|
| 1 | Melding spelgeld en 18+ (balk in casinokleur) | icoon fiche |
| 2 | Banner | De speelzaal van Casino Royaal: roulettetafel op de voorgrond, gokkasten met eigen namen achterin. |
| 3 | De spellen | tegels per groep (Kasten, Snel, Tafels), elk met eigen afbeelding |
| 4 | Zo werkt een spel | drie stappen |
| 5 | Speel met je hoofd erbij | korte tekst |
| 6 | Slotblok | |

> **Alleen spelgeld · 18+**
> In het casino speel je met het geld uit het spel. Je kunt geen echt geld inzetten, winnen of opnemen. Het casino is voor spelers van 18 jaar en ouder.

> **Casino**
> {aantal_casinospellen} spellen, van roulette tot een kast vol vissen. Het huis wint op den duur, ook hier.

> **Zo werkt een spel**
> 1. Je kiest je inzet. Hoeveel je mag inzetten, hangt af van je casinokaart.
> 2. Je speelt. De uitslag komt van de server, niet van je eigen browser.
> 3. Winst gaat meteen naar je contante geld.

> **Speel met je hoofd erbij**
> Het is spelgeld, maar het blijft gokken. Je ziet altijd hoe lang je speelt en hoeveel je deze keer hebt gewonnen of verloren. Je kunt zelf een grens per speldag instellen. Merk je dat gokken in het echt een probleem wordt, kijk dan op loketkansspel.nl.

([[BOUWER: link en naam van het loket controleren voor de lancering.]])

Per spel (`/casino/<spel>`): kop met naam, soort (bijvoorbeeld "Kast met 6 × 5 vakjes"), de korte uitleg uit de bron, regels in
drie tot vijf zinnen, uitbetaaltabel, "Gemiddeld komt {rtp}% van je inzet terug." en de knop "Speel {naam}". Geen
woorden als "jackpot" of "gokkast" (de controle bestaat al). Lidmaatschap verandert de terugbetaling niet (koers §3.5); de tabel
toont dus één percentage.

> **Gemiddeld komt {rtp}% van je inzet terug.** Dat is een gemiddelde over heel veel rondes. In één avond kan het alle kanten op.

### 4.7 Families `/families` en `/families/<id>`

| # | Blok | Beeld |
|---|---|---|
| 1 | Banner | Lange tafel in de villa, je personage aan het eind, de anderen in donker pak. |
| 2 | Alle families | tegels met embleem, naam, één zin, rang om binnen te komen |
| 3 | Binnenkomen en opklimmen | ladder met de familierangen |
| 4 | De grote klus | kaart met beeld van een geldtransport |
| 5 | Wie heeft de macht | uitleg, volgt ontwerp families/klikspel |
| 6 | Slotblok | |

> **Families**
> Alleen kom je niet ver. Er zijn {aantal_families} families, van een straatbende uit West tot de oudste familie van Europa. Je kunt maar bij één tegelijk horen.

> **Binnenkomen en opklimmen**
> Elke familie wil eerst zien wat je kunt. Heb je de rang die ze vragen, dan mag je op gesprek. Daarna begin je als {famrang_eerste} en klim je via opdrachten naar {famrang_laatste}. Wie de baas wil worden, moet de huidige baas verslaan.

> **De grote klus**
> Elke dag heeft je familie één grote klus. Die doe je samen, en wat hij oplevert hangt af van hoe groot de familie is en welke spullen jullie hebben.

> **Wie heeft de macht?**
> [[ONTWERP 01: tekst volgt het definitieve ontwerp van familieoorlog en wijken. Niet plaatsen voor dat er is.]]

Per familie: naam, embleem, de zin uit `FAMILIES[].d` (na herschrijving, zie §6.4), voordeel in gewone woorden ("Je wachttijd
bij klussen is korter"), rang om binnen te komen, knop "Sluit je aan in het spel".

> **Op zoek naar een familie?** [Speel gratis]

### 4.8 Lidmaatschap `/lidmaatschap`

De menukaart. Drie kaarten in drie maten, zoals bekers in een koffiezaak: S, M en L. De maat zie je aan de beker in de kop van
de kaart (klein, middel, groot) en aan de kaart zelf: op desktop is de L-kaart 8% hoger dan de andere twee, heeft hij een
kader in `--w-hr` en een label. Op telefoon staat High roller bovenaan, daarna VIP, dan Gratis.

| # | Blok | Beeld |
|---|---|---|
| 1 | Banner (smal, alleen kop en twee zinnen) | geen beeld, wel de drie bekers als tekening |
| 2 | De menukaart | drie kaarten |
| 3 | Wat het verschil is | korte tabel, 8 rijen |
| 4 | Alle verschillen | uitklapper met de hele tabel uit `lid-data.js` |
| 5 | Betalen, opzeggen en herroepen | vier korte blokken |
| 6 | Vragen | zes uitklappers |

> **Lidmaatschap**
> Het klikspel is gratis. Wil je meer, dan kies je VIP of High roller. Opzeggen kan elke maand.

De kaarten:

> **Gratis** · S
> **€0**
> Het hele klikspel.
> - Alle {aantal_misdaden} klussen, {aantal_rangen} rangen en {aantal_families} families
> - Het casino, met spelgeld
> - Hoofdstuk 1 van De Bezorger
> - Normale wachttijden
> [Speel gratis]

> **VIP** · M
> **{prijs_vip}** per maand
> Sneller spelen, en de Pixelstad.
> - De Pixelstad met {stad_gebouwen_vip} gebouwen
> - Het hele verhaal van De Bezorger
> - Wachttijden {vip_wacht}% van normaal
> - {vip_buit}% meer buit
> - VIP-kleding in de winkels
> [Word VIP]

> **High roller** · L · *Beste keuze*
> **{prijs_hr}** per maand
> Alles van VIP, en de hele stad.
> - Alle {stad_gebouwen_hr} gebouwen in de Pixelstad, met penthouse, jacht en privéjet
> - {stad_missies_extra} missies die alleen High rollers kunnen doen
> - Wachttijden {hr_wacht}% van normaal
> - {hr_buit}% meer buit
> - Een eigen kledinglijn en het label HIGH ROLLER
> [Word High roller]

Onder de kaarten, gecentreerd, in normale tekstgrootte:

> Voor {prijs_verschil} per maand meer dan VIP heb je alles.

Korte tabel (8 rijen, waarden uit `lid-data.js`): Klikspel · Pixelstad · Gebouwen in de stad · Missies in de stad · Verhaal ·
Wachttijden · Buit · Kleding. Kolommen Gratis, VIP, High roller. "Nee" voluit, geen streepje; "ja" als vinkje met
`aria-label="ja"`.

> **Alle verschillen** (uitklapper)
> Hier staat alles wat verschilt, met de echte getallen uit het spel.

> **Betalen**
> Je betaalt met iDEAL, creditcard of [[EIGENAAR: betaalmethoden van de gekozen betaalprovider]]. Daarna wordt het elke maand automatisch afgeschreven. Prijzen zijn inclusief btw.
>
> **Opzeggen**
> Je zegt op in het spel onder Profiel, Lidmaatschap, of hier op de site als je bent ingelogd. Eén klik en een bevestiging. Je houdt je lidmaatschap tot het eind van de maand waarvoor je al hebt betaald.
>
> **Bedenktijd**
> Bij het afsluiten vragen we of je meteen wilt beginnen. Zeg je ja, dan begint je lidmaatschap direct en vervalt de bedenktijd van {bedenktijd_dagen} dagen. Zeg je nee, dan begint het pas na die {bedenktijd_dagen} dagen en kun je tot dan zonder kosten afzien.
>
> **Overstappen**
> Van VIP naar High roller kan altijd. Je betaalt dan alleen het verschil voor de rest van de maand. Terug naar VIP gaat in bij de volgende maand.

([[EIGENAAR: kies de regel bij bedenktijd. Gangbaar is: direct beginnen met afstand van herroeping, met een vinkje en een bevestiging per e-mail. De tekst hierboven past daarbij.]])

Vragen op deze pagina: "Kun je winnen door te betalen?", "Krijg ik in het casino meer terug als ik betaal?", "Wat gebeurt
er met mijn spullen als ik opzeg?", "Kan ik een lidmaatschap cadeau geven?", "Wat als het spel opnieuw begint?", "Hoe zeg ik
op?" (teksten in §4.9).

### 4.9 Hulp `/hulp` en alle veelgestelde vragen

Indeling: banner (smal, reddingsboei), zoekveld (script filtert de vragen; zonder script werkt `Ctrl+F`), dan zes groepen
met uitklappers, dan "Je eerste kwartier" (beginnersgids), dan "Lukt het niet?" met een knop naar contact. Elke vraag heeft
een eigen anker (`/hulp#wachtwoord-vergeten`) zodat we ernaar kunnen linken.

> **Hulp**
> Zoek je antwoord hieronder. Staat het er niet bij, stuur ons dan een bericht.

**Beginnen**

> **Wat is Onderwereld?**
> Een Nederlands maffiaspel dat je in je browser speelt. Je begint als {rang_eerste} met {startgeld} spelgeld en werkt je met klussen op tot {rang_laatste}. Alle personen, families en verhalen zijn verzonnen.

> **Kost het iets?**
> Nee. Het klikspel is gratis. Wil je de Pixelstad en het hele verhaal, dan kun je VIP of High roller worden. Dat kost {prijs_vip} of {prijs_hr} per maand.

> **Vanaf welke leeftijd?**
> Vanaf 16 jaar, want het spel gaat over misdaad. Voor het casino moet je 18 zijn. Betalen kan ook pas vanaf 18; ben je jonger, dan moet een ouder het lidmaatschap afsluiten.

> **Moet ik iets downloaden?**
> Nee. Je speelt in de browser op je computer of je telefoon. Op je telefoon kun je het spel op je beginscherm zetten. Het opent dan zonder adresbalk, net als een app.

> **Op welke apparaten werkt het?**
> Op elke computer en telefoon met een recente browser, zoals Chrome, Safari, Firefox of Edge. Voor de Pixelstad is een apparaat van de laatste vijf jaar beter.

> **Hoe begin ik het snelst?**
> Doe de klussen die op je beginscherm staan. Het spel laat je zien wat nu kan en wat je volgende doel is. Train tussendoor, want dat maakt elke klus daarna makkelijker.

**Spelen**

> **Wat is het verschil tussen het klikspel en de Pixelstad?**
> In het klikspel kies je wat je doet uit menu's. In de Pixelstad loop en rijd je zelf door de stad en zijn er gebouwen en missies die het klikspel niet heeft. Je geld, je personage en je rang zijn in allebei hetzelfde.

> **Waarom mislukt mijn klus zo vaak?**
> In het begin lukt niet alles, en dat hoort zo. Je kans wordt groter als je het spel bij de klus goed speelt, als je traint en als je hoger in rang komt. Kies ook klussen die bij je rang passen.

> **Wat is het verschil tussen wit en zwart geld?**
> Zwart geld verdien je met misdaad. Voor een woning, een zaak of de bank heb je wit geld nodig. Je maakt zwart geld wit via je zaken of bij iemand die dat voor je regelt.

> **Wat gebeurt er als ik in de bajes zit?**
> Je kunt een tijd geen klussen doen. Je kunt je straf uitzitten, werken in de werkplaats, borg betalen of proberen te ontsnappen. Na je straf ga je gewoon verder.

> **Gaat mijn energie verloren als ik niet speel?**
> Je energie loopt op tot je tank vol is. Daarna komt er niets meer bij. Wat je zaken verdienen, loopt wel door.

> **Wie staan er op de ranglijst?**
> Alleen echte spelers. Wie vals speelt, halen we eraf.

(Dit vraagt dat de ranglijst geen rivalen van het spel meer toont, zoals inventaris 01 §9 voorstelt. Blijven ze, dan:
"Echte spelers en een paar rivalen die het spel zelf speelt. Echte spelers herken je aan het label SPELER.")

**Account en inloggen**

> **Wordt mijn voortgang bewaard?**
> Ja, op onze server bij je account. Je kunt op een ander apparaat inloggen en verder spelen. Je speelt op één apparaat tegelijk: open je het spel ergens anders, dan stopt het op het eerste.

> **Ik ben mijn wachtwoord vergeten.**
> Heb je een e-mailadres aan je account gekoppeld, kies dan bij het inloggen voor "Wachtwoord vergeten" en je krijgt een link. Zonder e-mailadres kunnen we niet controleren dat het account van jou is. Neem dan contact op; als je lid bent, kunnen we je via je betaling terugvinden.

> **Kan ik mijn naam veranderen?**
> Je accountnaam niet. Je bijnaam in het spel wel, onder Profiel.

> **Hoe verwijder ik mijn account?**
> In het spel onder Profiel, Account, Account verwijderen. Je vult je wachtwoord in en bevestigt. Binnen {verwijder_dagen} dagen zijn je account en je spelstand weg. Heb je een lidmaatschap, zeg dat dan eerst op.

**Lidmaatschap en betalen**

> **Kun je winnen door te betalen?**
> Een beetje sneller, ja. VIP en High roller hebben kortere wachttijden en wat meer buit, en ze krijgen de Pixelstad. Maar elke rang en elke klus in het klikspel is ook gratis te halen. Spelgeld, munten of kisten kun je nooit kopen.

> **Krijg ik in het casino meer terug als ik betaal?**
> Nee. De kansen in het casino zijn voor iedereen gelijk.

> **Hoe zeg ik op?**
> In het spel onder Profiel, Lidmaatschap, Opzeggen. Of hier op de site, als je bent ingelogd, onder Mijn account. Je houdt alles tot het eind van de betaalde maand.

> **Wat gebeurt er met mijn spullen als ik opzeg?**
> Alles wat je hebt verdiend, blijft van jou. Wat alleen voor leden is, zoals VIP-kleding en gebouwen in de stad, kun je pas weer gebruiken als je opnieuw lid wordt.

> **Kan ik mijn geld terugkrijgen?**
> Ben je dubbel afgeschreven of klopt er iets niet door een fout van ons, dan krijg je het terug. Neem contact op met de datum van de betaling. Een lopende maand betalen we niet terug als je zelf opzegt.

> **Kan ik een lidmaatschap cadeau geven?**
> [[EIGENAAR: ja of nee. Zo nee: "Nog niet." Zo ja: "Ja, met een cadeaucode voor één, drie of twaalf maanden. Die koop je op deze pagina."]]

**Veilig en eerlijk**

> **Speel ik met echt geld?**
> Nee. Alle bedragen in het spel zijn spelgeld. Je kunt geen echt geld inzetten, winnen of opnemen, ook niet in het casino.

> **Wat als iemand vals speelt?**
> Meld het via het contactformulier, met de naam van de speler en wat je zag. We kijken ernaar en laten je niet weten wat eruit komt, want dat gaat alleen die speler aan.

> **Ik ben verbannen. Wat nu?**
> Denk je dat het niet klopt, stuur ons dan binnen 30 dagen een bericht met je gebruikersnaam. Een tweede account maken mag niet; dat verbannen we ook.

> **Wat gebeurt er als het spel opnieuw begint?**
> Soms moet een spel opnieuw beginnen, bijvoorbeeld na een grote verandering. Dat kondigen we minstens {reset_aankondiging_dagen} dagen vooraf aan op de nieuwspagina. Je account en je lidmaatschap blijven, je voortgang in het spel niet.

> **Wat doen jullie met mijn gegevens?**
> Zo weinig mogelijk. We bewaren je naam, je wachtwoord (versleuteld), je spelstand en, als je die opgeeft, je e-mailadres. Alles staat in de [privacyverklaring](/privacy).

> **Hoe neem ik contact op?**
> Via het formulier op de [contactpagina](/contact). We antwoorden meestal binnen {reactietijd}.

Dat zijn 28 vragen. Ze worden als `FAQPage` aangeboden (§7.3).

**Je eerste kwartier** (beginnersgids, onder de vragen):

> **Je eerste kwartier**
> 1. **Maak je personage af.** Je achtergrond geeft je een voordeel en een nadeel. Kies iets wat past bij hoe je wilt spelen.
> 2. **Doe drie klussen.** Begin met bedelen en zakkenrollen. Speel het spel bij de klus, want overslaan kost je kans.
> 3. **Train één keer.** Kies een vak dat past bij de klussen die je het meest doet.
> 4. **Zet geld op de bank.** Wat op de bank staat, ben je niet kwijt als je wordt opgepakt.
> 5. **Kom terug als je energie vol is.** Dat is na {energie_vol_min} minuten.

> **Lukt het niet?** [Neem contact op]

### 4.10 Contact `/contact`

| # | Blok | Telefoon | Desktop |
|---|---|---|---|
| 1 | Kop en uitleg | | |
| 2 | Eerst even kijken | link naar hulp | links |
| 3 | Formulier | volle breedte | links, 2/3 |
| 4 | Gegevens | onder het formulier | rechts, 1/3 |

> **Contact**
> Heb je een vraag, gaat er iets mis of wil je een speler melden? Stuur ons een bericht. We antwoorden meestal binnen {reactietijd}.
>
> Veel antwoorden staan al bij [Hulp](/hulp).

Formulier (`POST /api/contact`, rem 3 per uur per IP en per account, opgeslagen in tabel `berichten` en doorgestuurd per e-mail):

| Veld | Label | Hulptekst | Foutmelding |
|---|---|---|---|
| keuze | Waar gaat het over? | | Kies een onderwerp. |
| | opties: Vraag over het spel · Iets werkt niet · Lidmaatschap of betaling · Een speler melden · Ban of bezwaar · Mijn gegevens (privacy) · Iets anders | | |
| tekst | Je gebruikersnaam | Als je een account hebt. Ingelogd vullen we hem in. | |
| e-mail | Je e-mailadres | Hier sturen we ons antwoord naartoe. | Vul een geldig e-mailadres in. |
| tekst | Naam van de speler | Alleen bij een melding. | Vul de naam in van de speler die je meldt. |
| tekstvak | Je bericht | Vertel wat er gebeurde en wanneer. Bij een fout: op welk apparaat en in welke browser. | Schrijf minstens 20 tekens. / Je bericht is te lang: hooguit 4.000 tekens. |
| knop | Verstuur | | |

Na versturen:

> **Bedankt, je bericht is binnen.**
> We sturen een kopie naar {e-mail}. Je hoort binnen {reactietijd} van ons.

Fout bij versturen: "Het versturen lukte niet. Probeer het over een paar minuten opnieuw, of mail ons op [[EIGENAAR: e-mailadres]]."
Te vaak: "Je hebt net al een bericht gestuurd. Wacht een uur voor je er nog een stuurt."

Blok gegevens:

> **Liever mailen?**
> [[EIGENAAR: e-mailadres, bijvoorbeeld hulp@domein.nl]]
>
> **Wie maakt Onderwereld?**
> Onderwereld wordt gemaakt door [[EIGENAAR: naam onderneming]], een klein bedrijf uit [[EIGENAAR: plaats]].
> [[EIGENAAR: adres]]
> KvK [[EIGENAAR: KvK-nummer]] · btw [[EIGENAAR: btw-id]]
>
> We hebben geen telefoon voor spelers. Een bericht komt het snelst bij de juiste persoon.

(Een adres op de site is verplicht bij verkoop op afstand. Vraag de jurist welk adres volstaat als je niet je
woonadres wilt tonen.)

### 4.11 Spelregels `/spelregels`

Eén kolom, maximaal 70 tekens breed, met genummerde regels zodat we bij een ban naar een nummer kunnen verwijzen.

> **Spelregels**
> Onderwereld gaat over misdaad, maar tussen spelers gelden gewone regels. Hieronder staat wat niet mag en wat we doen als het toch gebeurt.

> **Zo gaan we met elkaar om**
> 1. Schelden, bedreigen en discrimineren mag niet. Ook niet in je naam, je bijnaam of je familienaam.
> 2. Geen persoonlijke gegevens van jezelf of anderen in het spel: geen adres, telefoonnummer of school.
> 3. Geen reclame, geen links naar andere spellen en geen handel in accounts.
> 4. Doe je niet voor als iemand van Onderwereld. Wij vragen nooit om je wachtwoord.
>
> **Eerlijk spelen**
> 5. Eén account per persoon. Een tweede account om jezelf te helpen, is valsspelen.
> 6. Geen programma's of scripts die voor je klikken of spelen.
> 7. Een fout gevonden die je geld of voordeel geeft? Meld hem. Gebruik je hem, dan zetten we je stand terug. Meld je hem als eerste, dan krijg je een beloning in spelgeld.
> 8. Je account is van jou alleen. Je mag het niet verkopen, ruilen of uitlenen.
> 9. Spelgeld en spullen kun je niet verkopen voor echt geld. Ook niet buiten het spel.
>
> **Wat we doen**
> We kijken naar wat er gebeurde en hoe vaak. Mogelijke gevolgen, van licht naar zwaar:
> - een waarschuwing;
> - je stand of een deel ervan terugzetten;
> - je tijdelijk uitsluiten, voor een dag tot een maand;
> - je account voorgoed sluiten.
> Bij valsspelen met een betaald lidmaatschap krijg je de betaalde maand niet terug.
>
> **Bezwaar maken**
> Ben je het er niet mee eens, stuur ons dan binnen 30 dagen een bericht via [contact](/contact) met als onderwerp "Ban of bezwaar". Iemand die er de eerste keer niet over besliste, kijkt er opnieuw naar. Je hoort binnen 14 dagen wat we besluiten.

### 4.12 Nieuws `/nieuws`

Lijst met berichten, nieuwste boven: datum, kop, twee regels, "Lees verder". Bericht in Markdown in `content/nieuws/`, met
kop-gegevens `datum`, `titel`, `samenvatting`. Eerste bericht, te plaatsen bij de lancering:

> **Onderwereld is terug**
> *{lanceerdatum}*
>
> Sinds 5 december lag het spel stil. We hebben de tijd gebruikt om het grotendeels opnieuw te bouwen, en vandaag gaat het weer open.
>
> **Wat er nieuw is**
> De Pixelstad is groter en lijkt nu op Rotterdam, Utrecht en Amsterdam tegelijk. Je personage maak je veel uitgebreider, en je kleding geeft je voordelen én nadelen. De minigames reageren direct, ook op je telefoon. Het casino rekent zijn uitslagen op de server uit.
>
> **Iedereen begint opnieuw**
> Omdat zoveel is veranderd, begint iedereen weer als {rang_eerste} met {startgeld}. [[EIGENAAR: kies één van de twee zinnen: "Je account en je naam zijn er nog; log gewoon in." of "Ook de accounts zijn gewist. Maak een nieuw account aan; je oude naam is weer vrij."]] Gebruikte codes zijn weer vrij.
>
> **VIP en High roller**
> Je kunt nu echt lid worden. Wat je krijgt, staat op de pagina [Lidmaatschap](/lidmaatschap).
>
> Vind je een fout? Laat het ons weten via [contact](/contact). Je kunt er spelgeld mee verdienen.

### 4.13 Inloggen en registreren

Het venster (`lp-auth.js`) blijft, met het politiebord links. Dezelfde formulieren staan ook op `/inloggen` en `/registreren`
(werken zonder script, `method="post"`, server stuurt door naar `/game`).

**Registreren**

> Gratis · 16+ · Alleen spelgeld
> **Begin je carrière**
> - Je start als {rang_eerste} met {startgeld} spelgeld
> - Je maakt je eigen personage
> - Je voortgang wordt bewaard, op elk apparaat

| Veld | Label | Hulptekst | Fouten |
|---|---|---|---|
| naam | Gebruikersnaam | {naam_min} tot {naam_max} tekens: letters, cijfers of _ | Vul een gebruikersnaam in. · Te kort: minstens {naam_min} tekens. · Te lang: hooguit {naam_max} tekens. · Alleen letters, cijfers en _ mogen. · Deze naam is al bezet. Probeer bijvoorbeeld {naam}_7. · Deze naam mag niet. Kies een andere. |
| wachtwoord | Wachtwoord | Minstens {ww_min} tekens | Vul een wachtwoord in. · Je wachtwoord moet minstens {ww_min} tekens hebben. · Dit wachtwoord is te makkelijk te raden. Kies een ander. |
| e-mail | E-mailadres (mag leeg blijven) | Alleen nodig als je je wachtwoord wilt kunnen herstellen of lid wordt. We sturen geen reclame. | Dit lijkt geen e-mailadres. Controleer of je het goed hebt getypt. |
| vinkje | Ik ben 16 jaar of ouder. | | Je moet 16 jaar of ouder zijn om te spelen. |
| vinkje | Ik ga akkoord met de [voorwaarden](/voorwaarden) en heb de [privacyverklaring](/privacy) gelezen. | | Je moet akkoord gaan met de voorwaarden. |
| knop | Account aanmaken | | |

"Goede naam." vervalt; de server kijkt tijdens het typen (vertraagd, `GET /api/naam-vrij?n=`) of de naam vrij is en toont
dan "Deze naam is nog vrij." of de bezet-melding.

Onder de knop:

> Zonder e-mailadres kun je je wachtwoord niet herstellen. Laat je browser het dan bewaren.
> Heb je al een account? [Inloggen]

**Inloggen**

> **Welkom terug**

| Veld | Label | Fouten |
|---|---|---|
| naam | Gebruikersnaam | Vul je gebruikersnaam in. |
| wachtwoord | Wachtwoord | Vul je wachtwoord in. |
| knop | Inloggen | |

Na de knop: "Wachtwoord vergeten?" en "Nog geen account? [Maak er gratis een]".

**Meldingen van de server** (in de API als `error`, getoond in het venster; vervangen de teksten uit inv. 08 §2.6 en §2.7):

| Situatie | Tekst |
|---|---|
| 401 | Deze combinatie van naam en wachtwoord kennen we niet. |
| 429 | Je hebt het te vaak geprobeerd. Wacht {rem_minuten} minuten en probeer het dan opnieuw. |
| geen verbinding (browser) | We krijgen geen verbinding met de server. Kijk of je internet het doet en probeer het opnieuw. |
| database weg (503) | Het spel is even niet bereikbaar. Probeer het over een paar minuten opnieuw. |
| verbannen | Dit account is gesloten. Reden: {reden}. Denk je dat dit niet klopt? Neem [contact](/contact) op. |
| tijdelijk uitgesloten | Je kunt weer spelen vanaf {datum} om {tijd}. Reden: {reden}. |
| sessie verlopen | Je bent uitgelogd. Log opnieuw in om verder te spelen. |
| ander apparaat | Je speelt nu op een ander apparaat verder. |
| account bestaat niet meer | Dit account bestaat niet meer. Maak een nieuw account aan. |
| onbekende fout | Er ging iets mis. Probeer het opnieuw. Blijft het misgaan, laat het ons dan weten. |
| gelukt (registreren) | Welkom in de onderwereld |
| gelukt (inloggen) | Welkom terug |

**Wachtwoord vergeten** (`/wachtwoord-vergeten`):

> **Wachtwoord vergeten**
> Vul je gebruikersnaam of je e-mailadres in. Hoort er een e-mailadres bij, dan sturen we een link waarmee je een nieuw wachtwoord kiest. De link werkt een uur.
> [Stuur de link]

Na versturen, altijd dezelfde tekst (zodat niemand kan uitzoeken welke namen bestaan):

> Als we een account met een e-mailadres bij deze gegevens hebben, staat de link nu in je mailbox. Niets ontvangen? Kijk in je spammap, of neem [contact](/contact) op.

**Nieuw wachtwoord** (`/wachtwoord-herstellen`): kop "Kies een nieuw wachtwoord", velden "Nieuw wachtwoord" en "Nog een keer",
knop "Opslaan". Fouten: "De twee wachtwoorden zijn niet gelijk." · "Deze link is verlopen of al gebruikt. Vraag een nieuwe
aan." Gelukt: "Je wachtwoord is veranderd. Je bent op je andere apparaten uitgelogd."

**Leeftijdsvraag casino** (eerste keer, in het spel, op de server bewaard als `users.age18_at`):

> **Het casino is voor 18+**
> Hier speel je met spelgeld, maar het blijft gokken. Ben je 18 jaar of ouder?
> [Ja, ik ben 18 of ouder] [Nee, terug]
> Bij "Nee": "Dan zien we je hier over een paar jaar. De rest van het spel kun je gewoon spelen."

### 4.14 E-mails

Afzender: "Onderwereld" <[[EIGENAAR: noreply-adres]]>, antwoorden gaan naar het hulpadres. Platte tekst plus eenvoudige HTML.
Altijd onderaan: "Je krijgt deze mail omdat je een account hebt bij Onderwereld. [[EIGENAAR: naam onderneming]], [[EIGENAAR: adres]]."

**1. E-mailadres bevestigen**
> Onderwerp: Bevestig je e-mailadres
> Hoi {naam},
> Klik op de link hieronder om je e-mailadres aan je account te koppelen. Daarna kun je je wachtwoord herstellen als je het vergeet.
> {link}
> De link werkt 24 uur. Heb je geen account aangemaakt? Dan kun je deze mail negeren.

**2. Wachtwoord herstellen**
> Onderwerp: Je nieuwe wachtwoord
> Hoi {naam},
> Iemand vroeg om een nieuw wachtwoord voor je account. Was jij dat? Kies dan hier een nieuw wachtwoord:
> {link}
> De link werkt een uur. Was jij het niet, dan hoef je niets te doen. Je oude wachtwoord blijft gewoon werken.

**3. Welkom als lid** (verplicht bij betaling, met herroepingsinformatie)
> Onderwerp: Je bent nu {lidnaam}
> Hoi {naam},
> Bedankt. Je lidmaatschap {lidnaam} is ingegaan op {datum}. Je betaalt {prijs} per maand, inclusief btw. De volgende afschrijving is op {volgende_datum}.
> Je hebt gevraagd om meteen te beginnen. Daarmee is je bedenktijd van {bedenktijd_dagen} dagen vervallen.
> Opzeggen doe je in het spel onder Profiel, Lidmaatschap, of op {site}/account. Je houdt alles tot het eind van de betaalde maand.
> De voorwaarden waaronder je lid bent, zitten als pdf bij deze mail.
> Veel plezier in de stad.

**4. Betaling mislukt**
> Onderwerp: Je betaling is niet gelukt
> Hoi {naam},
> We konden {prijs} voor je lidmaatschap niet afschrijven. Je houdt je lidmaatschap nog {coulance_dagen} dagen. Betaal je in die tijd, dan merk je er niets van:
> {link}
> Daarna ga je terug naar Gratis. Je voortgang blijft bewaard.

**5. Opzegging bevestigd**
> Onderwerp: Je hebt opgezegd
> Hoi {naam},
> Je lidmaatschap {lidnaam} stopt op {einddatum}. Tot die dag kun je alles blijven gebruiken. Er wordt niets meer afgeschreven.
> Bedacht? Je kunt tot {einddatum} met één klik weer doorgaan: {link}

**6. Account verwijderd**
> Onderwerp: Je account is verwijderd
> Hoi {naam},
> Zoals je vroeg, hebben we je account en je spelstand verwijderd. Betaalgegevens die we volgens de wet moeten bewaren, houden we nog {fiscaal_jaren} jaar en daarna gooien we ze weg.
> Was jij dit niet? Antwoord dan binnen 7 dagen op deze mail.

### 4.15 404

| Blok | Beeld |
|---|---|
| Kop, zin, drie links | Een steeg met een hek aan het eind en een verbogen straatnaambord, avond. Uit de Pixelstad. |

> **Doodlopende steeg**
> Deze straat staat op geen enkele kaart. Misschien een typfout, misschien heeft iemand het bord weggehaald.
> [Naar de voorpagina] [Hoe werkt het spel] [Hulp]

Status 404, noindex, eigen stylesheet van de site (niet de huls van `index.html`, inv. 08 §2.5).

### 4.16 Privacyverklaring `/privacy` (concept)

Bovenaan, in een kader dat pas weggaat als de eigenaar het weghaalt:

> [[EIGENAAR: concept. Laat deze tekst nakijken door een jurist voor de lancering. Vul alles tussen dubbele haken in.]]

> **Privacyverklaring**
> *Laatst gewijzigd: {datum_privacy}*
>
> **Wie zijn wij?**
> Onderwereld is een spel van [[EIGENAAR: naam onderneming]], [[EIGENAAR: adres]], KvK [[EIGENAAR: KvK-nummer]]. Wij bepalen welke gegevens we verwerken en waarom. Vragen over je gegevens stuur je naar [[EIGENAAR: e-mailadres voor privacy]].
>
> **Welke gegevens, en waarom**
>
> | Gegevens | Waarvoor | Grond | Hoe lang |
> |---|---|---|---|
> | Gebruikersnaam en wachtwoord (versleuteld) | Je account | Overeenkomst | Tot je je account verwijdert |
> | Spelstand en wat je in het spel doet | Het spel laten werken, valsspelen opsporen | Overeenkomst, gerechtvaardigd belang | Tot je je account verwijdert |
> | Tijdstip waarop je bevestigde 16+ (en 18+ voor het casino) te zijn | Laten zien dat we naar je leeftijd vroegen | Wettelijke plicht, gerechtvaardigd belang | Tot je je account verwijdert |
> | E-mailadres, als je dat opgeeft | Wachtwoord herstellen, bevestigingen, antwoord op je vragen | Overeenkomst | Tot je het weghaalt of je account verwijdert |
> | IP-adres | Inlogpogingen beperken, beveiliging | Gerechtvaardigd belang | [[EIGENAAR: bijvoorbeeld 30 dagen]] |
> | Betaalgegevens en facturen | Je lidmaatschap | Overeenkomst, wettelijke plicht | 7 jaar (fiscale bewaarplicht) |
> | Berichten aan ons | Je vraag beantwoorden | Gerechtvaardigd belang | 1 jaar na het laatste bericht |
>
> We gebruiken je gegevens niet voor reclame en verkopen ze aan niemand.
>
> **Met wie we gegevens delen**
> Alleen met partijen die we nodig hebben om het spel te laten draaien. Met elk hebben we een verwerkersovereenkomst.
> - [[EIGENAAR: Railway Corp., hosting en database, locatie van de servers]]
> - [[EIGENAAR: betaalprovider, bijvoorbeeld Mollie B.V., Amsterdam]]
> - [[EIGENAAR: e-mailprovider]]
> - [[EIGENAAR: foutmeldingen, als je die dienst gebruikt]]
> Gaan gegevens buiten de Europese Economische Ruimte, dan gebeurt dat met de afspraken die de Europese Commissie daarvoor heeft goedgekeurd.
>
> **Cookies en opslag**
> We gebruiken alleen opslag die nodig is om het spel te laten werken. Zie de [cookiepagina](/cookies).
>
> **Je rechten**
> Je mag je gegevens inzien, laten verbeteren, laten verwijderen en meenemen. Je kunt ook bezwaar maken tegen wat we doen op grond van gerechtvaardigd belang. Je account verwijder je zelf in het spel. Voor de rest stuur je een mail naar [[EIGENAAR: e-mailadres voor privacy]]. We reageren binnen een maand.
> Ben je niet tevreden over hoe we met je gegevens omgaan, dan kun je een klacht indienen bij de Autoriteit Persoonsgegevens.
>
> **Jonger dan 16?**
> Dan mag je Onderwereld niet spelen. Merken we dat iemand jonger is, dan sluiten we het account.
>
> **Beveiliging**
> Wachtwoorden slaan we versleuteld op. Alle verbindingen lopen via https. Toegang tot de database hebben alleen de mensen die het spel beheren.
>
> **Wijzigingen**
> Veranderen we iets belangrijks, dan zie je dat bovenaan deze pagina en op de nieuwspagina.

### 4.17 Algemene voorwaarden `/voorwaarden` (concept)

> [[EIGENAAR: concept. Laat deze tekst nakijken door een jurist voor de lancering, zeker de artikelen over betalen, herroepen en aansprakelijkheid.]]

> **Algemene voorwaarden**
> *Versie {versie_voorwaarden}, geldig vanaf {datum_voorwaarden}*
>
> **1. Wie we zijn**
> Deze voorwaarden gelden tussen jou en [[EIGENAAR: naam onderneming]], [[EIGENAAR: adres]], KvK [[EIGENAAR: KvK-nummer]], e-mail [[EIGENAAR: e-mailadres]] ("wij"), voor het gebruik van Onderwereld op [[EIGENAAR: domein]].
>
> **2. Het spel**
> 2.1 Onderwereld is een spel. Alle personen, families en gebeurtenissen zijn verzonnen.
> 2.2 Je moet 16 jaar of ouder zijn om te spelen en 18 jaar of ouder voor het casino in het spel.
> 2.3 We werken het spel regelmatig bij. Daarbij kunnen onderdelen veranderen, bijkomen of verdwijnen.
>
> **3. Je account**
> 3.1 Je mag één account hebben. Het is persoonlijk: je mag het niet verkopen, ruilen of aan een ander geven.
> 3.2 Je bent zelf verantwoordelijk voor je wachtwoord.
> 3.3 Je houdt je aan de [spelregels](/spelregels). Die horen bij deze voorwaarden.
>
> **4. Spelgeld heeft geen waarde**
> 4.1 Alle bedragen, spullen en voortgang in het spel zijn spelgeld en hebben geen waarde buiten het spel. Je kunt ze niet omzetten in echt geld, ook niet in het casino.
> 4.2 Spelgeld en spullen zijn niet te koop, en je mag ze ook buiten het spel niet verkopen.
> 4.3 Spelgeld en spullen blijven van ons. Je krijgt het recht om ze in het spel te gebruiken.
>
> **5. Lidmaatschap**
> 5.1 VIP en High roller zijn abonnementen per maand. Wat je krijgt, staat op de pagina [Lidmaatschap](/lidmaatschap) op het moment dat je afsluit.
> 5.2 Prijzen zijn inclusief btw. Het bedrag wordt elke maand vooraf afgeschreven via [[EIGENAAR: betaalprovider]].
> 5.3 Je moet 18 jaar of ouder zijn om af te sluiten, of toestemming hebben van een ouder of voogd.
> 5.4 Een prijsverhoging melden we minstens 30 dagen vooraf. Je mag dan opzeggen tegen de datum waarop de nieuwe prijs ingaat.
>
> **6. Bedenktijd**
> 6.1 Je hebt {bedenktijd_dagen} dagen bedenktijd na het afsluiten.
> 6.2 Vraag je bij het afsluiten uitdrukkelijk om meteen te beginnen en verklaar je dat je dan geen bedenktijd meer hebt, dan vervalt de bedenktijd zodra je lidmaatschap ingaat. We bevestigen dat per e-mail.
>
> **7. Opzeggen**
> 7.1 Je kunt op elk moment opzeggen, in het spel of op de site. Het lidmaatschap loopt door tot het eind van de maand waarvoor je hebt betaald.
> 7.2 Mislukt een betaling, dan houd je je lidmaatschap nog {coulance_dagen} dagen. Daarna ga je terug naar Gratis.
>
> **8. Opnieuw beginnen en stoppen**
> 8.1 Soms moet het spel opnieuw beginnen. We kondigen dat minstens {reset_aankondiging_dagen} dagen vooraf aan. Je lidmaatschap loopt dan gewoon door; je voortgang niet.
> 8.2 Stoppen we met Onderwereld, dan melden we dat minstens 30 dagen vooraf en betalen we het deel van je lidmaatschap terug dat je niet meer kunt gebruiken.
>
> **9. Maatregelen**
> 9.1 Houd je je niet aan deze voorwaarden of de spelregels, dan mogen we je waarschuwen, je stand terugzetten, je tijdelijk uitsluiten of je account sluiten.
> 9.2 Sluiten we je account wegens valsspelen of misbruik, dan betalen we de lopende maand niet terug.
> 9.3 Je kunt binnen 30 dagen bezwaar maken via de contactpagina.
>
> **10. Aansprakelijkheid**
> 10.1 We doen ons best om het spel goed te laten werken, maar het kan soms niet beschikbaar zijn of fouten bevatten.
> 10.2 Verlies je door een fout van ons voortgang of een deel van je lidmaatschap, dan zetten we dat waar mogelijk terug of compenseren we het in tijd.
> 10.3 [[EIGENAAR/JURIST: beperking van aansprakelijkheid, voor zover de wet die toestaat tegenover consumenten.]]
>
> **11. Klachten**
> Klachten stuur je via de [contactpagina](/contact). We reageren binnen 14 dagen. Komen we er samen niet uit, dan kun je naar [[EIGENAAR/JURIST: geschillencommissie of de rechter]]. Voor aankopen online kun je ook het Europese ODR-platform gebruiken.
>
> **12. Recht**
> Op deze voorwaarden is Nederlands recht van toepassing. Je behoudt de bescherming die het recht van je eigen land je geeft.
>
> **Bijlage: modelformulier voor herroeping**
> [[JURIST: wettelijk modelformulier invoegen, met de gegevens uit artikel 1.]]

### 4.18 Cookies `/cookies`

> **Cookies en opslag**
> Onderwereld gebruikt geen cookies om je te volgen en laat geen advertenties zien. We gebruiken alleen opslag in je browser die nodig is om het spel te laten werken. Daarvoor hoeven we je geen toestemming te vragen.
>
> | Naam | Wat het doet | Hoe lang |
> |---|---|---|
> | `ow_sessie` | Houdt je ingelogd | 30 dagen, of tot je uitlogt |
> | `ow_lpname` | Onthoudt je naam voor het inlogvenster | Tot je uitlogt |
> | `ow_pwa_hide` | Onthoudt dat je de melding over het beginscherm hebt weggeklikt | Tot je je browser leegmaakt |
> | `ow_instellingen` | Je instellingen in het spel, zoals geluid en beeldkwaliteit | Tot je je browser leegmaakt |
>
> Lettertypes en beelden komen van onze eigen server. We gebruiken geen diensten van Google, Facebook of andere partijen die je kunnen volgen.
> [[BOUWER: tabel genereren uit één lijst in `site/opslag.js`, zodat een nieuwe sleutel niet vergeten wordt. Namen volgen het ontwerp van de server (cookie of localStorage).]]

### 4.19 Mijn account (op de site, ingelogd)

Kleine pagina `/account` (noindex): naam, lidmaatschap met einddatum, knoppen "Opzeggen" / "Lid worden", e-mailadres
toevoegen of veranderen, wachtwoord veranderen, "Mijn gegevens downloaden" (JSON), "Account verwijderen". Teksten:

> **Opzeggen** · "Weet je het zeker? Je houdt {lidnaam} tot {einddatum}." [Ja, zeg op] [Nee, toch niet]
> **Verwijderen** · "Je account en je spelstand worden verwijderd. Dit kun je niet terugdraaien. Vul je wachtwoord in om te bevestigen." [Verwijder mijn account]

### 4.20 Voet

Vier kolommen op desktop, onder elkaar op telefoon:

> **Het spel**: Spel · Pixelstad · Verhaal · Misdaden · Casino · Families
> **Meedoen**: Lidmaatschap · Nieuws · Spelregels
> **Hulp**: Hulp · Contact · Mijn account
> **Juridisch**: Privacy · Voorwaarden · Cookies
>
> Onderwereld is een Nederlands maffiaspel voor in de browser. Alle personen en families zijn verzonnen.
> 16+ · casino 18+ · alleen spelgeld, niets te winnen of op te nemen
> © {jaar} [[EIGENAAR: naam onderneming]] · KvK [[EIGENAAR: KvK-nummer]]

---

## 5. Getallen in teksten

Elke plaatshouder komt uit één functie, `site/feiten.js` → `feiten()`, die de server bij het opstarten in de `vm` draait
(zoals nu `LPV.facts`) en die de rendering aan elke pagina doorgeeft. Teksten staan in `site/teksten.js` als sjablonen;
`tekst('home.banner.lede', N)` vervangt de plaatshouders. Een onbekende plaatshouder of een ontbrekende waarde laat de start
**falen** (geen terugval op verzonnen getallen zoals nu `crimes: 60`, inv. 08 §1.1).

| Plaatshouder | Bron in de code | Wie bepaalt het getal |
|---|---|---|
| `{aantal_rangen}`, `{rang_eerste}`, `{rang_laatste}` | `RANKS.length`, `RANKS[0][0]`, `RANKS.at(-1)[0]` | ontwerp 01 |
| `{rang_carjacken}`, `{rang_huurmoord}` | `RANKS[GAME_CONST.jackR][0]`, `RANKS[GAME_CONST.hitR][0]` | ontwerp 01 |
| `{aantal_misdaden}` | `CRIMES.length` | ontwerp 01 |
| `{aantal_minigames}` | aantal geregistreerde spellen in `MG` (ontwerp 04) | ontwerp 04 |
| `{startgeld}` | `GAME_CONST.startCash`, als `€250` | ontwerp 01/02 |
| `{energie_start}`, `{energie_seconden}`, `{energie_vol_min}` | `GAME_CONST.enBase`, `.enRegenS`, `enBase × enRegenS / 60` | ontwerp 01 |
| `{speldag_uur}`, `{speldagen_per_dag}` | `DAY_MS / 3600000`, `24 / speldag_uur` | ontwerp 01 |
| `{aantal_families}`, `{famrang_eerste}`, `{famrang_laatste}` | `FAMILIES.length`, `FAM_RANKS[0][0]`, `FAM_RANKS.at(-1)[0]` | ontwerp 01 |
| `{aantal_casinospellen}`, `{rtp}` | `casino-data.js`: aantal spellen, RTP per spel | ontwerp 03 |
| `{aantal_trainingen}` | `TRAININGS.length` | ontwerp 01 |
| `{aantal_woningen}`, `{woning_laatste}` | `HOUSES.length`, naam van de laatste | ontwerp 02 |
| `{aantal_kleding}`, `{aantal_stijlen}` | kledingbron uit ontwerp 05 (nu `OUTFITS`, `lp-facts.js`) | ontwerp 05 |
| `{prijs_vip}`, `{prijs_hr}`, `{prijs_verschil}` | `lid-data.js` `PRICE`, als `€4,99` | eigenaar |
| `{vip_wacht}`, `{hr_wacht}`, `{vip_buit}`, `{hr_buit}` | `lid-data.js`, dat zelf uit `TIER_WAIT`, `TIER_LOOT` leest | ontwerp 01 en lidmaatschap |
| `{stad_gebouwen_vip}`, `{stad_gebouwen_hr}`, `{stad_gebouwen_extra}` | gebouwenlijst van de stad, geteld op `lid` | ontwerp 07 |
| `{stad_missies_vip}`, `{stad_missies_extra}` | missielijst van de stad, geteld op `lid` | ontwerp 07 |
| `{naam_min}`, `{naam_max}`, `{ww_min}`, `{rem_minuten}` | constanten in `server/auth.js` (één bron voor server en formulier) | server |
| `{reactietijd}` | `brand.json` `reactietijd`, bijvoorbeeld "twee werkdagen" | eigenaar |
| `{bedenktijd_dagen}` | vast 14 (wet), in `site/juridisch.js` | wet |
| `{coulance_dagen}`, `{verwijder_dagen}`, `{reset_aankondiging_dagen}`, `{fiscaal_jaren}` | `site/juridisch.js` | eigenaar (voorstel 3, 30, 14, 7) |
| `{lanceerdatum}`, `{datum_privacy}`, `{datum_voorwaarden}`, `{versie_voorwaarden}` | `brand.json` | eigenaar |

Regels voor de schrijfwijze bij het invullen (in `feiten.js`): bedragen met `nl-NL` (`€1.500`, `€4,99`; ronde euro's zonder
`,00`), percentages zonder spatie (`75%`), en rangnamen precies zoals in `RANKS`.

---

## 6. Stijlgids voor alle teksten in spel en site

### 6.1 Aanspreekvorm en toon

- Altijd **je** en **jij**, nooit u. Ook in de voorwaarden en de privacyverklaring.
- Wij zijn **we**. Geen "het team", geen "Onderwereld vindt".
- Schrijf zoals je een vriend uitlegt hoe het spel werkt: concreet, rustig, met hier en daar een droge opmerking. Eén grap
  per pagina is genoeg.
- Over geld, leeftijd en betalen: nuchter en altijd met dezelfde woorden ("alleen spelgeld", "16+", "casino 18+").
- Geen uitroeptekens, behalve in het spel bij een echte gebeurtenis ("Gepakt!").

### 6.2 Zinnen

- Gemiddeld 8 tot 15 woorden. Een zin van meer dan 25 woorden splits je.
- Eén gedachte per zin. Begin bij wat de speler doet, niet bij het systeem ("Je kiest je inzet", niet "De inzet wordt
  gekozen").
- Lijdende vorm alleen als de dader er niet toe doet.
- Koppen: een gewone zin of een benaming ("Een speldag", "Als het misgaat"). Geen hoofdletters per woord. Hooguit één kop
  per pagina met een woordspeling.

### 6.3 Getallen, bedragen en tijd

- Getallen uit de code altijd in cijfers. Losse telwoorden in gewone zinnen tot en met twintig voluit ("drie stappen",
  "twee keer").
- Bedragen: `€250`, `€1.500`, `€4,99`. Grote bedragen in tekst als `€1,5 miljoen`; in tabellen `€1,5 mln.`.
- Percentages: `25%`, verschil als "25% meer buit", niet "+25% buit" in lopende tekst (in tabellen mag `+25%`).
- Bereik: "3 tot 20", nooit "3-20" of "3–20".
- Keer: "×1,4" alleen in tabellen; in tekst "1,4 keer zo groot".
- Tijd: "10 minuten", "4 uur", "na 20 minuten". Klok: "om 21.00 uur".
- Datum: "10 december 2026", in tabellen "10-12-2026".

### 6.4 Wat we niet schrijven

| Niet | Waarom | Wel |
|---|---|---|
| Gedachtestreepje (— of –) in zinnen | Mensen typen dat zelden; het is het bekendste kenmerk van AI-tekst | punt, komma of dubbele punt |
| Drie bijvoeglijke naamwoorden op een rij ("Snel, brutaal en loyaal") | Klinkt als een sjabloon | één eigenschap met een voorbeeld |
| Steeds een rijtje van drie ("rook, muziek en een achterkamer") | Zelfde | twee dingen, of één beeld |
| "Niet alleen ..., maar ook ..." | Reclamezin | twee gewone zinnen |
| Kop als formule "Korte zin. Tweede korte zin." | Stond tien keer op de oude site | gewone kop |
| Reclamewoorden: beleef, beleving, ontdek, episch, ultiem, next level, uniek, naadloos, avontuur, de wereld van | Zegt niets | zeg wat je doet |
| "en meer", "en nog veel meer", "en zoveel meer" | Vaag | noem het, of laat het weg |
| Retorische vragen in reeksen ("Heb jij wat nodig is?") | Reclametaal | stelling |
| Engels waar Nederlands gewoon is: game over, grinden, pay-to-win, win, skins, cashback, side bet, free spins, tumble, level up, unlock, boost | Onnodig | voorbij, oefenen, betalen om te winnen, winst, uiterlijk, geld terug, bijzet, gratis draaien, vallen door, stijgen, vrijspelen, voordeel |
| Woorden voor de makers: "uit de code", "echte getallen", "gesimuleerd" | Interesseert een speler niet | weglaten |
| Witwassen en gokken als grap in één zin | 16+-site | apart en zakelijk |
| Namen van concurrenten en echte merken | Juridisch en smaak | weglaten |
| "Klik hier" | Zegt niets, slecht voor toegankelijkheid | linktekst die zegt waar je heen gaat |
| Smiley's en emoji | Past niet bij de toon | geen |

Toegestaan Engels, omdat het in het Nederlands gangbaar is of een naam is: VIP, High roller (naam), Rookie (rangnaam),
blackjack, roulette, poker, Texas Hold'em, Three Card Poker, Mines (spelnaam), e-mail, browser, app, online.

### 6.5 Vaste termen

| Term | Zo | Niet zo |
|---|---|---|
| Spelnaam | Onderwereld | OnderWereld, onderwereld (behalve als gewoon woord: "welkom in de onderwereld") |
| Klikspel | het klikspel | Klikspel midden in een zin, de klikgame |
| Pixelstad | de Pixelstad | pixelstad, Pixel-stad, de stad in pixel-3D |
| Verhaal | De Bezorger (titel), de verhaalmodus | Story mode |
| Lidmaatschap | lidmaatschap, lid worden | abonnement (alleen in voorwaarden en betaalteksten), membership |
| Gratis | Gratis (als naam van het niveau), gratis (bijvoeglijk) | Free |
| VIP | VIP, VIP-kleding, VIP-lid | Vip, V.I.P. |
| High roller | High roller (een woord met hoofdletter, een zonder), High rollers, High roller-kleding, als label HIGH ROLLER | High Roller, highroller, HR (alleen in kleine labels) |
| Rangen | precies als in `RANKS`, met hoofdletter: Rookie, Straatschoffie, Loopjongen, Sjacheraar, Dief, Inbreker, Boef, Ritselaar, Gangster, Handhaver, Soldaat, Luitenant, Huurmoordenaar, Kapitein, Capo, Rechterhand, Onderbaas, Schaduwbaas, Consigliere, Peetvader | kleine letter als het om de rang gaat |
| Familierangen | Aspirant, Lid, Vertrouweling, Luitenant, Rechterhand, Erelid, Onderbaas, Baas | |
| Geld | zwart geld, wit geld, witwassen, contant, de bank, spelgeld | zwartgeld, black money, cash |
| Misdaad | klus (een misdaad in het spel), klusje (wit werk), buit | crime, missie (alleen in de Pixelstad) |
| Gevangenis | de bajes (in het spel), de cel | jail |
| Kans | slaagkans, kans | succesrate |
| Casino | kast, tafel, inzet, winst, terugbetaling (RTP alleen tussen haakjes) | gokkast, slot, jackpot, win |
| Energie | energie, je tank | stamina |
| Speldag | speldag | gamedag, in-game dag |
| Personage | je personage (in teksten), karakter alleen in "karaktermaker" | avatar, character |
| Kleding | kleding, outfit (gangbaar), set, voordeel en nadeel | perks, nerfs, buffs |

Samenstellingen schrijf je aan elkaar: speldag, spelgeld, slaagkans, wachttijd, kledingstuk, familieoorlog, startgeld,
casinokaart, beginnersgids, leeftijdsgrens. Met streepje bij afkortingen en namen: VIP-kleding, 16-jarige, High
roller-kleding, e-mailadres. Klinkerbotsing: privé-eiland, auto-onderdelen.

### 6.6 Tien voorbeelden: van de oude site naar nu

| # | Waar | Was | Wordt | Waarom |
|---|---|---|---|---|
| 1 | Voorpagina, grind | Van een op de drie. Naar bijna altijd. | Eerst lukt een op de drie keer. Later bijna alles. | Formulekop, en "keer" ontbrak |
| 2 | Voorpagina, hero | Je begint met €250 onder de Berlagebrug en klimt via de misdaad door 20 rangen naar de top. | Je begint met {startgeld} onder de Berlagebrug en werkt je met klussen omhoog. | "via de misdaad" is stijf, getallen vast in de tekst |
| 3 | Voorpagina, lus | De bajes is geen game over. | In de bajes is het nog niet voorbij. | Engels |
| 4 | Voorpagina, zaken | En je zwarte geld was je er wit mee, inclusief btw. | Je zaken betalen elke speldag uit, en je kunt er zwart geld mee witwassen. | Grap over witwassen op een 16+-site |
| 5 | Voorpagina, slot | De stad wacht niet. Je begint onder de brug. Waar je eindigt, bepaal jij. | Klaar voor je eerste klus? | Reclametaal |
| 6 | Lidmaatschap | Sneller vooruit, iets meer ruimte. / Alles van VIP, en flink meer. | Sneller spelen, en de Pixelstad. / Alles van VIP, en de hele stad. | Vaag, "flink meer" is spreektaal |
| 7 | Lidmaatschap | Pixelstad: +5% op buit en heling, als bedankje | 5% meer buit en heling in de Pixelstad | "als bedankje" klinkt raar bij iets waarvoor je betaalt |
| 8 | Casino | Tien spellen. Eén huis. Echte regels, doorgerekende kansen. | {aantal_casinospellen} spellen, van roulette tot een kast vol vissen. Het huis wint op den duur, ook hier. | Fout getal, formulekop, reclametaal |
| 9 | FAQ | Is het pay-to-win? | Kun je winnen door te betalen? | Engels, en het antwoord is nu eerlijk |
| 10 | Families (data) | Jonge honden uit Amsterdam-West. Snel, brutaal en loyaal tot op het bot. | Jonge honden uit Amsterdam-West. Ze doen alles net iets sneller dan de rest en laten nooit een van hen vallen. | Drieslag |

Andere gevonden zinnen voor de herschrijfronde in het spel staan in inventaris 01 §8 en inv. 08 §2; de schrijvers van
ontwerp 01 tot 07 gebruiken deze gids voor hun teksten.

---

## 7. Vindbaarheid

### 7.1 Titel en beschrijving per pagina

Titel ≤ 60 tekens, beschrijving 120 tot 160 tekens (na invullen; de controle meet). Merknaam aan het eind van de titel,
behalve op de voorpagina.

| Adres | Titel | Beschrijving |
|---|---|---|
| `/` | Onderwereld · Nederlands maffiaspel in je browser | Begin met {startgeld} onder de Berlagebrug en werk je op tot {rang_laatste}. Gratis te spelen op je telefoon en je computer. 16+, alleen spelgeld. |
| `/spel` | Zo werkt het spel · Onderwereld | Speldagen, energie, {aantal_rangen} rangen, wit en zwart geld, je eigen personage en wat je kunt bezitten. Alles wat je moet weten om te beginnen. |
| `/pixelstad` | De Pixelstad · Onderwereld | Loop en rijd zelf door een stad met stukjes Rotterdam, Utrecht en Amsterdam. Met gebouwen en missies die het klikspel niet heeft. |
| `/verhaalmodus` | De Bezorger, het verhaal · Onderwereld | Speel het verhaal van Luca, een pizzakoerier van zestien in de Westbuurt. Hoofdstuk 1 is gratis. |
| `/misdaden` | Alle {aantal_misdaden} klussen · Onderwereld | Van bedelen bij Centraal tot een bankoverval. Per rang wat je kunt doen, wat het oplevert en wat er gebeurt als het misgaat. |
| `/casino` | Casino met spelgeld · Onderwereld | {aantal_casinospellen} casinospellen met spelgeld, van roulette tot blackjack. Niets echts te winnen of te verliezen. Alleen voor 18+. |
| `/casino/<spel>` | {spel}: regels en uitbetaling · Onderwereld | uit `casino-data.js`: korte uitleg + "Gemiddeld {rtp}% terug. Alleen spelgeld, 18+." |
| `/families` | {aantal_families} families · Onderwereld | Sluit je aan bij een familie, klim van {famrang_eerste} tot {famrang_laatste} en doe elke dag de grote klus. |
| `/families/<id>` | {familie} · Onderwereld | de beschrijving van de familie + "Binnenkomen vanaf {rang}." |
| `/lidmaatschap` | Gratis, VIP of High roller · Onderwereld | Het klikspel is gratis. VIP kost {prijs_vip} en High roller {prijs_hr} per maand. Wat je krijgt, en hoe je opzegt. |
| `/hulp` | Hulp en veelgestelde vragen · Onderwereld | Antwoorden over beginnen, je account, betalen, opzeggen en spelregels. Staat je vraag er niet bij, stuur ons dan een bericht. |
| `/contact` | Contact · Onderwereld | Een vraag, een fout of een speler melden? Stuur ons een bericht. We antwoorden meestal binnen {reactietijd}. |
| `/spelregels` | Spelregels · Onderwereld | Wat mag en wat niet, wat we doen bij valsspelen en hoe je bezwaar maakt tegen een ban. |
| `/nieuws` | Nieuws · Onderwereld | Wat er nieuw is in Onderwereld, met datum. Updates, veranderingen en aankondigingen. |
| `/privacy` | Privacyverklaring · Onderwereld | Welke gegevens we bewaren, waarom, hoe lang en wat je rechten zijn. |
| `/voorwaarden` | Algemene voorwaarden · Onderwereld | De voorwaarden voor het spel en het lidmaatschap: betalen, opzeggen, bedenktijd en spelgeld. |
| `/cookies` | Cookies en opslag · Onderwereld | We volgen je niet. Dit is de opslag die het spel nodig heeft om te werken. |

De vier juridische beschrijvingen zijn korter dan 120 tekens; dat mag voor deze pagina's (de controle maakt daar een
uitzondering voor).

### 7.2 Deelafbeelding

Per tab een eigen `og/<tab>.jpg` van 1200 × 630, gemaakt door `scripts/lp-build.js` uit de banner: bijsnijden op het
midden, links onder het logo en de tabnaam in wit op een donkere band van 120 px. Per casinospel en per familie een eigen
afbeelding uit de bestaande tegels. `og:image:alt` beschrijft wat er echt te zien is, uit dezelfde lijst als de banners
(niet meer vast "Berlagebrug" voor alles, inv. 08 §1.2). Daarbij `twitter:card=summary_large_image`.

### 7.3 Gestructureerde gegevens (JSON-LD, door de server)

| Pagina | Type | Inhoud |
|---|---|---|
| `/` | `VideoGame` | name, description, url, genre "Misdaad", gamePlatform "Webbrowser", inLanguage "nl", `contentRating` "16+", `offers`: drie `Offer` (Gratis €0, VIP, High roller, `priceCurrency` EUR, `eligibleDuration` P1M) |
| `/` | `Organization` | naam, url, logo, e-mail, adres (pas na invullen door eigenaar) |
| `/hulp` | `FAQPage` | alle 28 vragen uit §4.9, tekst zonder HTML |
| `/lidmaatschap` | `FAQPage` | de zes vragen op die pagina |
| alle tabs en onderpagina's | `BreadcrumbList` | Onderwereld › Tab › (onderpagina) |
| `/nieuws/<slug>` | `NewsArticle` | kop, datum, auteur = organisatie |

### 7.4 Overig

- `sitemap.xml` met alle indexeerbare adressen hierboven, met `lastmod` = datum van de laatste deploy (of van het bericht).
- `robots.txt` zoals nu, plus `/account`, `/inloggen`, `/registreren`, `/wachtwoord-*`, `/e-mail-bevestigen` uitsluiten.
- `canonical` op elke pagina; `/casino/zoete-buit` en de andere doorverwijzingen als 301.
- Elke pagina heeft precies één `<h1>`, de kop van de banner.

---

## 8. Wat wettelijk verstandig is op de site zelf

Geen juridisch advies; een lijst van wat er op de site moet staan, om na te lopen met een jurist.

1. **Leeftijd**: "16+" in de kop van het registratieformulier, op de voorpagina en in de voet; een verplicht vinkje bij
   registreren (bestaat). Voor het casino "18+" bovenaan de casinopagina en een eigen bevestiging bij de eerste keer in het
   spel, op de server bewaard.
2. **Alleen spelgeld**: één vaste zin ("Je kunt geen echt geld inzetten, winnen of opnemen") op de voorpagina, de
   casinopagina, in de voorwaarden (art. 4) en in de FAQ. Nooit spelgeld, kisten of munten verkopen.
3. **Geen betaald voordeel in het casino**: terugbetaling gelijk voor iedereen, zo ook op de lidmaatschapspagina.
4. **Hulp bij gokproblemen**: een verwijzing op de casinopagina (Loket Kansspel). Niet verplicht bij spelgeld, wel netjes.
5. **Bedrijfsgegevens**: naam, adres, KvK, btw-id en e-mail op de contactpagina en in de voet.
6. **Prijzen inclusief btw**, met "per maand", op de lidmaatschapspagina en bij het afrekenen.
7. **Bij afsluiten**: vinkje voor de voorwaarden, een apart vinkje "Ik wil meteen beginnen en weet dat mijn bedenktijd dan
   vervalt", een knop met de tekst "Betalen" of "Lid worden met betaalplicht" (geen "Verder"), en direct daarna een
   bevestiging per e-mail met de voorwaarden.
8. **Opzeggen**: even makkelijk als afsluiten, op de site en in het spel, zonder inloggen bij een derde partij. Een
   bevestiging per e-mail.
9. **Herroepingsformulier**: als bijlage bij de voorwaarden en in de bevestigingsmail.
10. **Minderjarigen**: betalen alleen voor 18+ of met toestemming van een ouder; vraag het bij het afrekenen.
11. **AVG**: privacyverklaring, account zelf verwijderen, gegevens zelf downloaden, verwerkersovereenkomsten met hosting,
    betaalprovider en mailprovider, bewaartermijnen, geen fonts of scripts van derden.
12. **Cookies**: alleen functionele opslag, dus geen banner; wel de cookiepagina. Komt er ooit statistiek of reclame bij,
    dan eerst toestemming vragen.
13. **Inhoud**: "Alle personen en families zijn verzonnen" in de voet; geen echte merken of personen.
14. **Reset**: in voorwaarden (art. 8) en vooraf op de nieuwspagina.

---

## 9. Hoe teksten in de code komen en bewaakt worden

- `public/js/site/teksten.js`: alle teksten uit hoofdstuk 4 als object met sleutels (`home.banner.kop`), sjablonen met
  plaatshouders. Spelerteksten staan dus op één plek, niet verspreid door de renderfuncties.
- `public/js/site/feiten.js`: `feiten()` uit hoofdstuk 5.
- `public/js/site/v-*.js`: renderfuncties per pagina, die `tekst()` en `feiten()` gebruiken.
- `content/nieuws/*.md` en `content/juridisch/{privacy,voorwaarden,cookies}.md`: Markdown, door de server bij het opstarten
  omgezet (eenvoudige omzetter, geen externe pakketten nodig voor koppen, alinea's, lijsten, tabellen en links).
- `scripts/site-check.js` (vervangt en breidt `lp-facts.js --check` uit), draait in `npm test`:
  1. rendert elke pagina uit de sitemap zoals de server dat doet;
  2. faalt bij een overgebleven `{...}` of `[[...]]`;
  3. faalt bij `—` of `–` in tekst (niet in code of attributen), bij `!` buiten de lijst met toegestane plekken, en bij
     woorden uit de verboden lijst van §6.4 (hoofdletterongevoelig, hele woorden);
  4. faalt bij de formulekop: een `<h1>` of `<h2>` met twee zinnen van elk hooguit vier woorden;
  5. waarschuwt bij zinnen van meer dan 25 woorden en bij drie of meer opsommingen per pagina met precies drie leden
     ("a, b en c");
  6. controleert titels en beschrijvingen op lengte en uniekheid;
  7. controleert dat elke interne link 200 of 301 geeft.

---

## Raakvlakken

| Ontwerp | Ik heb nodig | Ik lever |
|---|---|---|
| 01 Klikspel | Rangnamen, aantallen, energie en speldag, familiesystemen (tekst "Wie heeft de macht"), of rivalen op de ranglijst blijven | Stijlgids, herschreven familie- en klusbeschrijvingen volgens §6 |
| 02 Geld en bezit | Woningen, zaken, wit/zwart-uitleg in het definitieve model | Teksten "Wit en zwart geld" en "Wat je bezit" om na te lopen |
| 03 Casino | `casino-data.js` met namen, slugs, regels, RTP; besluit dat lidmaatschap de RTP niet verandert; verlieslimiet per speldag | Casinopagina's, 18+-vraag, verwijzing Loket Kansspel |
| 04 Minigames | Aantal spellen (`MG`-register), clips voor de misdaadpagina | Tekst over overslaan ("dan is je kans kleiner") moet kloppen met de regel |
| 05 Karakter en kleding | Aantal kledingstukken en stijlen, achtergronden met voor- en nadeel | Teksten op de site over personage en kleding |
| 06 en 07 Pixelstad | Namen van stadsdelen, aantallen gebouwen en missies per lidmaatschap, minimale hardware, beelden voor banners | Pixelstadpagina, menukaartregels voor de stad |
| Server en lidmaatschap | Tabellen `subscriptions`, `berichten`, kolommen `email`, `email_ok`, `age18_at`; routes `/api/contact`, `/api/naam-vrij`, wachtwoordherstel, opzeggen, verwijderen, export; mailprovider | Alle meldingen, mails en formulieren |
| Verhaal | Hoofdstuktitels en welke hoofdstukken gratis zijn | Uitlegpagina; verandert niets aan `/verhaal` |

## Bouwvolgorde

1. **Teksten en feiten**: `site/teksten.js`, `site/feiten.js`, `scripts/site-check.js`. Controle draait vanaf dag één.
2. **Raamwerk**: sjabloon met kop, tabbalk, voet; `site/render.js` met de routetabel; CSS `css/site.css` (één bestand,
   tokens uit `lp.css`); iconensprite `img/site/iconen.svg`. Doorverwijzingen in `server.js`.
3. **Voorpagina en tabs** in deze volgorde: `/`, `/lidmaatschap`, `/hulp`, `/spel`, `/misdaden`, `/casino`, `/families`,
   `/pixelstad`, `/verhaalmodus` (de laatste twee zodra de beelden van de nieuwe stad er zijn; tot dan bestaande beelden).
4. **Overige pagina's**: contact (met `/api/contact`), spelregels, nieuws, 404, cookies.
5. **Account**: inloggen en registreren (pagina's en venster), e-mail, wachtwoordherstel, `/account`, mails.
6. **Juridisch**: privacy en voorwaarden met de ingevulde gegevens van de eigenaar, na de jurist.
7. **Vindbaarheid**: JSON-LD, deelafbeeldingen, sitemap met `lastmod`.
8. **Eindredactie**: alle gerenderde pagina's als platte tekst exporteren (`site-check.js --tekst`) en één keer hardop
   doorlezen met de eigenaar.

## Hoe we testen dat het af is

1. `npm test` met `site-check.js` slaagt: geen plaatshouders, geen gedachtestreepjes, geen verboden woorden, alle links
   goed, titels en beschrijvingen binnen de maat.
2. Elke pagina uit de sitemap geeft zonder JavaScript (Playwright met `javaScriptEnabled: false`) dezelfde koppen en
   teksten als met.
3. Op 360 × 740 geen horizontale scroll op welke pagina dan ook; de tabbalk schuift en de actieve tab is in beeld.
4. Lighthouse op `/`, `/lidmaatschap` en `/misdaden` (telefoon): toegankelijkheid ≥ 95, SEO 100, LCP ≤ 2,5 s lokaal met
   4× vertraging.
5. Voorpagina ≤ 300 KB bij eerste bezoek (zonder clips), elke tab ≤ 400 KB.
6. Rich Results Test (handmatig, één keer) herkent `VideoGame`, `FAQPage` en `BreadcrumbList` zonder fouten.
7. Registreren met en zonder e-mail, inloggen, wachtwoord vergeten, opzeggen en account verwijderen lukken lokaal en
   tonen precies de teksten uit §4.13 en §4.14.
8. Casino in het spel toont de 18+-vraag één keer per account; bij "Nee" blijft het casino dicht en de rest open.
9. Het getal op de site verandert mee als je lokaal een klus toevoegt aan `CRIMES` en de server herstart.
10. `/verhaal` werkt na alle wijzigingen nog (rooktest van de koers).

## Vragen voor de eigenaar

1. Bedrijfsgegevens voor contact, voet, privacy en voorwaarden: naam, adres, KvK, btw-id, e-mailadressen (hulp, privacy,
   afzender).
2. Prijzen VIP en High roller. Voorstel: VIP €4,99 en High roller €7,99, zodat het verschil €3 is ("Voor €3 per maand meer
   heb je alles"). Wil je €5 verschil, dan VIP €4,99 en High roller €9,99, maar dan weegt "maar weinig meer" minder.
3. Bij een reset: blijven de accounts, of begint iedereen helemaal opnieuw? (Bepaalt de zin in het nieuwsbericht.)
4. Cadeaucodes voor lidmaatschap: ja of nee.
5. Reactietijd die je echt kunt waarmaken (voorstel: "twee werkdagen").
6. Laat je de voorwaarden en privacyverklaring nakijken door een jurist, en wie is dat? Zonder dat gaan ze niet live.

## Bezwaar tegen de koers

Geen bezwaar. Eén kanttekening bij koers §3.5: "nooit betere kansen in het casino" staat er, maar VIP en High roller hebben
nu ook een hogere slaagkans en meer buit bij klussen. De FAQ zegt daarom eerlijk "een beetje sneller, ja". Wil de koers dat
lidmaatschap alleen tempo en inhoud geeft, dan moet de slaagkansbonus uit `lid-data.js`; anders blijft deze tekst staan.
