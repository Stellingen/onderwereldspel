# 05 · specialist 08: HUD, minikaart, grote kaart en telefoon

Grondslag: BRIEF, `00-koers.md`, inventaris 07 (§2, §3, §6.4, §6.8), concept `05-stad-wereld.md` §9-11, `03-ui-ux.md` §2.4, §3.5,
§9.1, `proto/tokens.css`, `specialisten/03-ui/04-kleur.md` §3.7-3.10, code `stad-ui.js`, `stad-kaart.js`, `stad-phone.js`, beelden
in `/tmp/claude-0/stad-audit` (d10, d12, d19, m01-m03), `/tmp/claude-0/stad-shots` en `proef-stad/shots` (1, 3, 6).

## 1. Wat de beste praktijk is

1. **De HUD is er als je hem nodig hebt.** Rockstar stuurt de HUD van GTA 6 op "er als je hem nodig hebt, niet afleidend", met een
   knop voor minder beeld. Horizon Zero Dawn geeft elk onderdeel *Altijd / Dynamisch / Uit*: een balk verschijnt pas als er iets
   gebeurt. Voor ons betekent dat: tijdens het lopen alleen doel, minikaart en de telefoonknop. De rest komt bij een verandering.
2. **Duimen beneden, lezen boven.** Bovenhoeken zijn moeilijk te bereiken, de onderhoeken zijn het duimgebied (Hoober, Clark). Wat je
   aantikt gaat onderin, wat je alleen leest gaat bovenin. Lopen gebeurt op de linkerhelft, waar je duim neerkomt. Camera is vegen
   op de rechterhelft. Menu's staan bovenin (Apple HIG). Hooguit 5 à 6 knoppen tegelijk, en elk raakdoel minstens 44 × 44 (Epic, Apple).
3. **Eén knop voor één soort handeling.** Lopen en rennen zitten in één stick (ver duwen is rennen, dat bestaat al). Een knop met
   context mag nooit per ongeluk iets riskants doen. Het bekende voorbeeld is vechten bij een deur. Geef zulke handelingen een
   eigen invoer of zet er een bevestiging tussen (Game Developer, context-sensitive commands).
4. **Draaiende of vaste minikaart.** Een kaart die met je meedraait is beter om een route te volgen, zoals bij gps. Een kaart met het
   noorden boven is beter om een grote stad te leren kennen die je vaak doorkruist. Geef beide als keuze, met een vaste grote kaart
   (Game Developer, "Minimap rotation").
5. **Geen icoonsoep.** Te veel markeringen zorgen dat spelers vastlopen of alleen nog snelreizen. Laat markeringen pas verschijnen na
   een gerucht of een bezoek, houd de standaardweergave schoon en maak "alles tonen" een keuze (GDC 2025, Cameron Williams).
   Zoom met betekenis, gebruik drie ontdekstanden en laat kaarticonen lijken op het ding in de wereld (Stamen over de kaart van BotW).
6. **Het doel altijd terug te vinden.** Toon de opdracht met de afstand in een vaste hoek. Laat de kaart filteren per soort. Meldingen
   die niets met het doel te maken hebben, moet je kunnen uitstellen (XAG 109). Dicht wordt overal op dezelfde manier getoond:
   slot, gedimd en een woord (XAG 114).
7. **Tekst op een plaat.** Spelinformatie haalt 4,5:1 tegen het lichtste stuk van de achtergrond. Daarvoor dient een plaat achter de
   tekst, met instelbare dekking. Kaarticonen krijgen een omlijning (XAG 102, Forza). Elk HUD-onderdeel moet je kunnen vergroten,
   verbergen en spiegelen (accessible.games, Personal Interface).
8. **Snelreizen houdt het reizen in de wereld.** Het kost iets en blijft zichtbaar (trein, taxi). Het werkt niet in gevaar. Zo blijft
   de stad de moeite van het lopen waard (Game Developer, "Fast travel sucks").
9. **Veilige rand.** Gebruik `viewport-fit=cover` met `env(safe-area-inset-*)` en een terugval. Niets komt onder de notch of de
   thuisbalk, ook liggend niet (web.dev).

## 2. Toets

**Goed in het concept (§10)**: één wachtrij voor meldingen, een opdrachtregel met afstand, een actieknop met label en keuzerad,
knoppen ≥ 44 px, HUD ≤ 14%, panelen als `.blad` in plaats van klikspelschermen, dichte HR-deuren met één regel uitleg, de
toetsenbalk alleen in het eerste kwartier, de wijknaam klein. **Goed in de code**: de minikaart draait met `G.yaw` en heeft een
N-merk (`stad-ui.js:94-107`). Een doel buiten beeld krijgt een randpijl en een plek bestaat uit vorm, kleur en icoon. Clusters met
een getal, namen naar belang (`imp`) en "Ik ben hier" werken ook (`stad-kaart.js:1-13`, `:26-40`). De legendaregel is meteen een
filter en de telefoon heeft een onderbalk ‹ ▬ ✕ binnen duimbereik [m02].

**Fout of zwak**
| # | Waar | Probleem | Gevolg |
|---|---|---|---|
| 1 | 05 §10.1 | Opdrachtregel staat op de computer onderin en op de telefoon bovenin | twee gewoontes; onderin botst met de knoppen |
| 2 | 05 §10.1 telefoon | `▮▮▮ ▮▮▮` zonder icoon, sterren in dezelfde rij als de minikaart, telefoonknop in een rij met renknop | 390 px te vol: portret, geld, 2 balken, sterren en kaart 96 passen niet op één regel |
| 3 | 05 §10.1 | het budget van 14% telt de veilige rand niet mee en zegt niets over liggend | liggend (390 hoog) kan de HUD 30% vullen |
| 4 | 05 §10.1, beeld m01 | label "E · Praten met..." in de wereld boven het doel | op de telefoon dekt het label het gebouw af (inv. 07 §3) |
| 5 | 05 §10.1 | aparte renknop terwijl ver duwen al rennen is | een knop te veel in het duimgebied |
| 6 | 05 §10.3 | minikaart draait mee zonder keuze, geen zoom naar snelheid, geen grens op het aantal markeringen | in de auto zie je te laat waar je heen moet; icoonsoep |
| 7 | 05 §10.3 | lagen Opdrachten/Plekken/Bezit/Verzameld; geen laag Wijken, geen schakelaar voor wat dicht is | wijkbezit (§4.4) heeft geen plek |
| 8 | 05 §10.4 | onduidelijk of de wereld doorloopt, geen liggende telefoon, Instellingen alleen via tandwiel, Album als app | open punt voor de bouw; gevraagde app Instellingen ontbreekt |
| 9 | 03 §9.1 | plaat 88% dekking | 04-kleur rekent dat gevaar-rood bij 0,82 zakt naar 3,78; houd **90%** aan |
| 10 | 03 §3.5 | meldingen onderin | in de stad is onderin duimgebied; afwijking nodig (beslispunt 3) |
| 11 | code `stad-kaart.js:28-40` | eigen kleuren (#ff4fd8 roze route, #ff8a1f) buiten de tokens | breekt "zelfde kleuren als het klikspel" |
| 12 | code `stad-ui.js:39` [d10, d19] | vier knoppen (Camera, Emote, Kaart, Telefoon), kaart 250 × 180 met afgekapte naam, banner over de missiebalk | alles wat 07 §3 noemt |

## 3. Aanbevelingen

### 3.1 HUD-onderdelen en wanneer je ze ziet (standaard "Dynamisch")

| Onderdeel | Inhoud | Zichtbaar | Plek |
|---|---|---|---|
| Statusblok | portret 40 met rangring, contant (18 px, 600) | altijd | linksboven |
| Energie | icoon `energie` en balk 72 × 6 | bij verandering 4 s, altijd onder 25%, in missie | onder contant |
| Gezondheid | icoon `hart` en balk | onder 100 of bij schade, tot 10 s na herstel | onder energie |
| Bank, zwart geld | bedrag | alleen bij verandering 4 s, verder in de telefoon | naast contant |
| Opdrachtregel | icoon, stap, afstand, pijl | altijd; na 8 s lopen zonder wijziging klapt hij in tot icoon + afstand, open bij stilstaan of wijziging | onder statusblok (telefoon), midden boven (liggend, computer) |
| Minikaart | zie 3.3 | altijd buiten; binnen alleen als het interieur een plan heeft | rechtsboven |
| Sterren | `.sterren` 5 × 16 px | alleen als n > 0 | onder minikaart |
| Wijk en klok | "LOMBOK · 14:20" 13,5 px | 3 s bij binnenkomen, daarna als je op de minikaart tikt | onder minikaart |
| Gezien-meter | meter 0-100 | alleen in een missie | in de opdrachtregel |
| Actieknop | label en knop | alleen als er iets binnen bereik is | rechtsonder |
| Voertuigknop | `auto`, In/Uit | bij een voertuig (≤ 3 m) of erin | links van de actieknop |
| Telefoonknop | `bericht`-badge | altijd | rechtsonder boven actie |
| Stick | ring 120, knop 48 | alleen tijdens aanraken; eerste 5 min een vage ring als hint | waar je duimt, linkerhelft |
| Melding | `.melding` | 4 s | één plek, zie 3.5 |
| Toetsenhint | 3 toetsen | eerste kwartier, alleen computer | linksonder |

Toestanden zetten dit om: **Missie** (opdrachtregel open met gezien-meter en tijd, energie zichtbaar, andere meldingen wachten),
**Gezocht** (sterren, zoekcirkel, opdrachtregel "Raak ze kwijt · 35 s uit zicht", snelreizen uit), **Voertuig** (minikaart zoomt
uit, voertuigknop "Uit"), **Binnen met paneel** (HUD weg behalve sterren, paneel is `.blad`), **Gesprek of minigame** (alles weg),
**Filmmodus** (H of twee vingers tikken: alles weg tot de volgende aanraking). In de instellingen staat per onderdeel Altijd /
Dynamisch / Uit, en HUD-schaal 90-130%.

**Maat en kleur**: HUD-tekst minstens 13,5 px (`--t-s`), bedragen 18 px, actielabel 15 px 600. Elke plaat is `rgba(14,22,27,.90)`
met `--rand-licht`, `--r-m`, zonder `backdrop-filter`. De instelling "Plaat" gaat van 90 tot 100%. Iconen komen uit `iconen.svg`
(`.ico` 20) en kleuren uit tokens (`--geld-wit`, `--energie`, `--gevaar`, `--hitte-n`). Er komt geen eigen palet voor de stad.
**Budget**: tijdens het lopen beslaat de HUD hooguit 12% van het oppervlak (gemeten: staand 11,6%, liggend 10,9%, 1440 5,9%) en
staand hooguit 14% van de hoogte binnen de veilige rand (bovenstrook 8 + 96 + 8 = 112 px = 13,3%).

### 3.2 Schetsen

```
390 × 844 STAAND · vrij lopen            844 × 390 LIGGEND · in een missie (rand l/r 47, onder 21)
┌──────────────────────────────┐        ┌──────────────────────────────────────────────────────────────┐
│ (p) €1.250         ╭───────╮ │ y 55   │ (p) €1.250   ┌ A2 Wielen · Pak de scooter 140 m ↗ ┐ (☎) ╭────╮│
│ ⚡▬▬▬▬▭             │  ·N   │ │        │ ⚡▬▬▬▭ ♥▬▬▬▬ └ gezien ▓▓▓░░░░ · 1:40 ──────────┘     │ 80 ││
│ ◆ Naar Het Gat 320 m↗│  ▲ ◆ │ │ y 103  │              ┌ melding 320 × 44 ────────────────┐     ╰────╯│
│ (254 × 36)          ╰───────╯ │        │              └──────────────────────────────────┘      ★★  │
│ ┌ melding 254 × 44 ┐  LOMBOK  │        │                                                            │
│ └──────────────────┘          │        │                       (jij)        ◌ ring op doel          │
│                               │        │   ( stick, linkerhelft )                 [Pak · krat] (●64)│
│            (jij)              │        │                                                  (⇄52)     │
│             ◌ ring op doel    │        └──────────────────────────────────────────────────────────────┘
│                               │
│                         (☎48) │ y 650  1440 × 900 · vrij lopen
│      [Praat · Ome Joop] (●72) │ y 730  ┌──────────────────────────────────────────────────────────────────────┐
│ ( stick waar je duimt)  (⇄56) │        │ (p48) €1.250  bank €8.400    ┌ ◆ A2 Wielen · 140 m ↗ ┐   ╭─────────╮ │
│                               │        │ ⚡▬▬▬▬▬▭ 112                  └ (480 × 40) ──────────┘   │ 184     │ │
└──────────────────────────────┘ y 810  │                                                         ╰─────────╯ │
 ⇄ = voertuig, alleen bij een voertuig  │                                                   ★★ LOMBOK·14:20 │
                                        │                                                   ┌ melding 320 ┐ │
                                        │                     (jij)  ◌ ring op doel         └ (2 max) ────┘ │
                                        │                 ┌ E  Praat · Ome Joop ┐                            │
                                        │ WASD lopen · E doen · J telefoon (eerste kwartier)    J ☎  M kaart  │
                                        └──────────────────────────────────────────────────────────────────────┘
```
Liggend zet de telefoonknop naast de minikaart (secundair, bovenin volgens Apple) en de actieknop wordt 64. Bij "Linkshandig"
spiegelt alles. Een tik op de minikaart opent de grote kaart. Er is geen aparte kaartknop op de telefoon.

### 3.3 Minikaart

- **Richting**: standaard draait hij met de camera mee. Wat links op de minikaart ligt, ligt dan links op je scherm. Het N-merk
  loopt over de rand. In de stand Boven draait de camera niet, dus dan staat het noorden vanzelf boven. De instelling is
  "Minikaart: draait mee / noorden boven". De grote kaart heeft altijd het noorden boven.
- **Maat**: 96 staand, 80 liggend, 184 op de computer, rond, plaat 90%, rand `--lijn-invoer`.
- **Straal naar snelheid** (vloeiend over 0,6 s): lopen 60 m, rennen 80, fiets 110, auto 160, Ring 240, boot 200.
- **Inhoud, in volgorde van belang, hooguit 12 markeringen**: jij (pijl, `--tekst`), doel (ruit `--messing`, aan de rand een pijl
  als het buiten beeld ligt), route, zoekcirkel (`--gevaar` 25%), agenten met kegel bij sterren, opdrachtgevers die je kent, en
  plekken binnen de straal uit de laag Opdrachten. Verzamelingen alleen met het talent "Scherpe neus" (bestaat al).
- Grond in de tinten van het stadsdeel (`--kaart-gracht`, `--kaart-dom`, `--kaart-maas`, water `--kaart-water`), 35% donkerder
  zodat de iconen ervoor blijven.

### 3.4 Grote kaart (M, tik op minikaart, app Kaart)

- **Het noorden boven**, drie zoomstanden met betekenis. *Stad* toont de stadsdelen, stations, het doel, opdrachtgevers en
  clusters met een getal. *Wijk* voegt plekken met een icoon en wijknamen toe. *Straat* toont straatnamen, automaten, visstekken
  en bankjes. Namen staan op één punt per gebied.
- **Markering = vorm (soort) + kleur (onderdeel) + icoon uit `iconen.svg`**, met een omlijning van 2 px `--bg-diep`:

| Soort | Vorm | Kleur | Icoon |
|---|---|---|---|
| Doel, verhaal | ruit | `--messing` | `ster`, letter van de opdrachtgever |
| Klussen, klussenbord | vierkant | `--d-misdaad` | `masker` |
| Bank, automaat, wasserette | vierkant / rond | `--d-bank` | `bank`, `munt`, `witwassen` |
| Casino | vierkant | `--d-casino` | `fiche` |
| Familie | vierkant | `--d-familie` | `familie` |
| Winkels, training, ontspannen | vierkant | `--vlak-3` met icoon `--tekst` | `hanger`, `halter`, `zak` |
| Vervoer (station, pont, taxi, heli) | rond | `--d-stad` | nieuw: `trein`, `boot` |
| Bezit, schuilplaats | huisje | `--gracht` met icoon `--tekst` | nieuw: `woning`, `sleutel` |
| Politie, bajes | vierkant | `--gevaar` | `boeien`, `tralies` |
| Route | lijn 4 px `--tekst` met rand 2 px `--bg-diep` | | (vervangt roze #ff4fd8) |

- **Ontdekken**: onbekend staat niet op de kaart. Heb je erover gehoord, dan krijgt de plek een stippelrand met de vraag "Gerucht:
  ergens bij de Kanaalmarkt". Bekend is vol. Gedaan krijgt een kleine `vink`. Geheimen worden nooit gemarkeerd (concept §4.6).
- **Dicht, drie soorten en nooit alleen kleur**: `slot` + "Vanaf Dief · nog 380 XP" (rang, met voortgang), `klok` + "Open vanaf
  20:00", `kroon` in `--lid-hr` + "Alleen voor High roller". Gedimd tot 3:1 tekstcontrast (XAG 102).
- **Lagen** (knop `menu` rechtsboven, opent een blad dat tegelijk legenda is): Opdrachten, Winkels en diensten, Vervoer, Bezit,
  Wijken (jouw wijken met een rand `--messing-licht`, de baas van de andere als icoon), Verzameld. Daaronder de schakelaar "Ook wat
  nog dicht is" (standaard aan). Bovenin staat een zoekveld ("notaris").
- **Plekkaart** (telefoon onderblad 40% / 90%, computer zijpaneel 380): naam, wijk, wat je er doet in één zin, open of dicht met
  reden, afstand en looptijd, en knoppen in het duimgebied: **Route** (hoofdknop), **Snelreizen** of **Taxi hierheen** (`--stil`).
- **Route**: er loopt één lijn tegelijk. Een eigen punt (lang drukken op de kaart) gaat voor het missiedoel. De opdrachtregel houdt
  de missie en toont "eigen route · 220 m". De lijn volgt het wegennet (`wereld/nav.js`), staat op straat als stippen (bestaand),
  op de minikaart en op de kaart. Wie aankomt, laat het eigen punt vanzelf verdwijnen.
- **Snelreizen**: alleen naar bekende stations, uitkijkpunten en je woning. De knop zegt wat het kost: "Trein naar Maasstation ·
  € 25 · 12 s" (HR "gratis"). Bij sterren of met een missieklok staat de knop dicht met de reden "Niet als je gezocht wordt".
  Afstand afronden: < 100 m per 10 m, < 1 km per 50 m, daarna "1,4 km".

### 3.5 Meldingen op één plek

Er is één wachtrij `melding.js` met drie niveaus. **Groot** (midden, 2,5 s): missie gelukt of mislukt met de reden, arrestatie,
wijk van jou. **Gewoon** (`.melding`, 4 s): staand onder de opdrachtregel (1 tegelijk), liggend midden onder de opdrachtregel
(1), computer onder de minikaart (2). **Stil**: alleen een badge op de telefoonknop en een regel in Berichten → Meldingen.
Regels: hooguit één gewone melding per 6 s. Gelijke meldingen worden samengevoegd ("€ 340 uit 3 zaken"). Tijdens een missie,
achtervolging of rit boven 20 m/s gaat alles wat niet bij het doel hoort naar "stil" (XAG 109). Een bericht van een personage laat
de telefoonknop trillen (`navigator.vibrate(40)` waar dat kan) en tikken opent het gesprek. Nieuws van De Stadsbode is altijd
stil. Verzamelingen en prestaties zijn gewoon, nooit groot.

### 3.6 Actieknop met zichtbare voorrang

```js
// elke 100 ms; kandidaten binnen 3 m (voertuig apart via ⇄)
score = P[soort] - 1.0*afstand + 1.5*cos(hoek(kijkrichting, doel))
P = { missiedoel: 6, persoonMetMissie: 5, deur: 3, persoon: 2, ding: 1 }
winnaar wisselt pas als de nieuwe ≥ 0.5 hoger scoort én 250 ms bovenaan staat   // geen flikkeren
riskant = ['beroven','zakkenrollen','tackelen-onschuldig','omkopen'] // nooit op een tik: alleen via het rad
```
De winnaar krijgt een ring van `--messing` op de grond, de andere kandidaten een kleine stip. Het label staat bij de knop
("Praat · Ome Joop", "Open · Onderbank"), op de computer onderin het midden met de toets. In de wereld komt geen tekst boven het
doel. Bij 2 of meer kandidaten staat "+2" op de knop. Vasthouden (300 ms) of `E` vasthouden opent het rad met 2-6 vakken: Praten,
Vragen, Zakkenrollen, Beroven, Emote. Zonder doel geeft vasthouden de emotes. De knop is `--vlak` met een messing rand, licht op
bij het drukken en trilt kort.

### 3.7 Telefoon als menu in de wereld (J, knop ☎)

- **In de wereld**: je personage pakt zijn telefoon (animatie 0,3 s) en blijft zichtbaar. Staand is het een onderblad tot 64 px
  onder de bovenrand, met de wereld gedimd erboven. Liggend is het een blad van 400 px rechts. Op de computer is het een toestel
  van 380 × 760 rechts, met de wereld links. Zonder sterren en zonder missieklok staat de wereld stil. Anders loopt hij door en
  staat bovenin "De tijd loopt door" (beslispunt 4). Sluiten gaat met de onderbalk ‹ ▬ ✕ (blijft), omlaag vegen, J of Esc.
- **Startscherm**: bovenaan de profielkop (portret, naam, rang, lidmaatschap, contant/bank/zwart; tik = Jij met straatnaam,
  talenten en album). Daaronder een kaart **Nu** met de actieve opdracht en één voorstel "Wat nu?". Daarna 8 apps in 4 × 2,
  iconen 56 in een vakje van 64. Badges met een getal zijn er alleen voor Berichten en Opdrachten.

| App | Icoon | Inhoud | Lidmaatschap zonder dramen |
|---|---|---|---|
| Opdrachten | `doel` | tabs Nu, Verhaal, Klussen, Dag en week; filter "Kan nu" (energie, rang, wachttijd), gesorteerd op afstand; knop **Volgen** maakt er het doel van | VIP: één ingeklapte regel onderaan "Kroonklussen · alleen High roller" |
| Kaart | nieuw `kaart` | de grote kaart (3.4) | HR-plekken grijs met `kroon` |
| Berichten | nieuw `bericht` | gesprekken, Meldingen (postvak), De Stadsbode | geen lidberichten |
| Contacten | nieuw `contact` | bellen is iets regelen: taxi, borg via Fatima, crew, heler; prijs in de knop | |
| Bank | `bank` | contant, bank, zwart; laatste 20 posten; deposito en beleggen bekijken | VIP: "Storten en opnemen bij een automaat of de bank. Dichtstbij: automaat Lombok · 80 m" + **Route** |
| Garage | `auto` | voertuigen met staat, "Laat brengen · 60 s · € x", taxi; HR heli | HR-voertuigen niet in de lijst voor VIP |
| Bezit | nieuw `woning` | woningen, zaken, schuilplaatsen, kavels, elk met **Route** | VIP: kopen bij de notaris, met **Route** |
| Instellingen | `tandwiel` | camera, minikaart-richting, HUD per onderdeel, schaal, plaat, tekstgrootte, linkshandig, stick vast of zwevend, trillen, geluid, hints, meldingen in missie, latentietest; sectie Spel: Naar het klikspel, Verhaalmodus, Stoppen | |

Elke app gebruikt `.lijst`, `.rij` (≥ 64 px) en de tabs uit 03. Er is geen klikspelscherm. Een lidverschil staat op hooguit één
plek per app, in `--tekst-3` en zonder knop of pop-up. Het verschijnt nooit als melding, nooit in "Wat nu?" en heeft nooit een
badge. Een **gratis speler** komt de stad alleen in via een eventuele proefrit (concept, vraag 1). Daar geldt hetzelfde: de deur
zegt "Alleen voor VIP en High roller", met één stille link naar het lidmaatschap op de plekkaart.

### 3.8 Iconen die erbij moeten (zelfde raster 24, lijn 1,75, één vlak)

`kaart`, `bericht`, `contact` (hoorn), `woning`, `trein`, `boot`, `route`, `noord`, `stick`. Alle andere bestaan al in de set van 63.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: de rij van vier knoppen (Camera, Emote, Kaart, Telefoon), de HUD-kaart van 250 × 180 met naam en de lidbonus-chip
"+10%", de grote wijknaam over de missiebalk, krantenkoppen midden in beeld, "TIK ·"-labels boven het doel, het woord beta,
23 apps in 4 mapjes, de banner De Bezorger en de app Klikspel in de telefoon, de aparte renknop, de roze route en de eigen kleuren
in `stad-kaart.js`, en de legenda als apart blad over de halve kaart.
**Blijven**: de draaiende minikaart met N-merk (`stad-ui.js:94-107`) en de randpijl naar het doel. Vorm, kleur en icoon per soort,
clusters, namen naar belang, "Ik ben hier" en de legendaregel die meteen filter is (`stad-kaart.js`). Ook de stippenroute op straat,
ver duwen is rennen, de onderbalk ‹ ▬ ✕ van de telefoon en tikken op een gebouw om erheen te lopen.

## 5. Vijf beslispunten

1. **Minikaart draait mee, grote kaart heeft het noorden boven, met een instelling voor de minikaart.** Advies: zo bouwen, met een
   straal die meegroeit met je snelheid. Risico als we het niet doen: een vaste minikaart laat spelers in de auto verkeerd afslaan,
   en een kaart die alleen draait maakt de stad moeilijk te leren.
2. **Dynamische HUD als standaard**: bank, energie en gezondheid alleen bij een verandering of als ze laag staan. Advies: ja, met
   Altijd/Dynamisch/Uit per onderdeel. Dat wijkt af van 03 §9.1 ("dezelfde vakken als het klikspel"). Risico als we het niet doen:
   staand gaat de HUD over de 14% heen en hij staat voor de lichte lucht van de proef (`proef-stad/shots/6`).
3. **Opdrachtregel en meldingen bovenin, op elk scherm.** Advies: ja, de onderkant blijft vrij voor de duimen. Dit wijkt af van 03
   §3.5. Risico: meldingen onder de duim of achter de actieknop, en twee gewoontes tussen computer en telefoon (concept §10.1).
4. **Pauze bij telefoon en kaart**: de wereld staat stil, behalve bij sterren of een missieklok. Dan loopt hij door en staat dat in
   beeld. Advies: zo. Risico: overal pauze maakt een achtervolging te makkelijk, nergens pauze straft telefoonspelers die even
   gestoord worden.
5. **Lidmaatschap stil tonen**: HR-plekken staan grijs op de kaart met `kroon` en één regel, met hooguit één stille link per app.
   Ze komen nooit in meldingen, "Wat nu?" of badges. Een rangslot toont juist wel voortgang. Advies: ja. Risico: verbergen geeft
   "waarom is die deur dicht?", en dramen kost vertrouwen en botst met de koers ("menukaart").

## Bronnen

- Game Developer, "Minimap rotation": https://gamedeveloper.com/design/minimap-rotation
- Apple HIG, "Game controls": https://developer.apple.com/design/human-interface-guidelines/game-controls.md
- Epic Games, "Designing for mobile in Fortnite": https://dev.epicgames.com/documentation/fortnite/designing-for-mobile-in-fortnite
- Microsoft, XAG 102 Contrast: https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102
- Microsoft, XAG 109 Objective clarity: https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109
- Microsoft, XAG 114 UI context: https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/114
- accessible.games, "Personal Interface": https://accessible.games/accessible-player-experiences/access-patterns/personal-interface/
- Stamen, "Cartographers play video games: BotW": https://stamen.com/cartographers-play-video-games-a-review-of-the-map-in-the-legend-of-zelda-breath-of-the-wild/
- Final Boss, "Tired of icon soup?" (GDC 2025): https://finalboss.io/players-dont-explore-anymore-ex-rockstar-devs-gdc
- Smashing Magazine, "The Thumb Zone" (Hoober, Clark): https://smashingmagazine.com/2016/09/the-thumb-zone-designing-for-mobile-users
- Game Developer, "Implementing context-sensitive commands": https://gamedeveloper.com/design/implementing-context-sensitive-commands-in-ui-design
- Game Developer, "Fast travel sucks": https://gamedeveloper.com/design/fast-travel-sucks
- web.dev, "Screen configurations" (safe area): https://web.dev/learn/design/screen-configurations?hl=en
- TechRadar, Rockstar over de HUD van GTA 6: https://www.techradar.com/gaming/gta-6-dev-says-rockstar-evolved-the-hud-by-pushing-the-design-language-forward-keeping-the-player-immersed-while-keeping-the-heritage-of-gta-the-game-is-what-matters-most-and-the-ui-is-there-to-serve-that-experience
- Toptal, "Game UI" (diegetisch en ruimtelijk): https://www.toptal.com/designers/ui/game-ui
