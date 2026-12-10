# Ontwerp 03: UI en UX van het klikspel, en de familie eromheen

Lead UI/UX. Gebaseerd op `BRIEF.md`, `00-koers.md`, de samenvattingen en UX-hoofdstukken van inventaris 01 tot en met 08,
de concepten 01 (spel en economie), 02 (techniek), 05 (stad) en 08 (website), de tekenproef van ontwerp 06
(`proef-persoon/`), en eigen kijken: schermafbeeldingen in `/tmp/claude-0/{tour,kar-shots,lp-shots,stad-audit}` en lokaal
op `127.0.0.1:3100`.

Het werkende prototype staat in `docs/revamp/ontwerp/proto/` (zie §12). Alle getallen in de schermen komen uit ontwerp 01;
waar 01 nog verandert, verandert het prototype mee. Het prototype is de maatstaf voor hoe het eruitziet: de css-bestanden
`tokens.css` en `componenten.css` gaan zo goed als ongewijzigd naar de bouw.

---

## 0. In het kort

1. **Nieuwe identiteit "Gracht bij avond"**: een diepe grachtkleur in plaats van nachtzwart, messing als enige actiekleur,
   vaste betekeniskleuren voor zwart geld, bank, energie en hitte. Licht valt overal van linksboven, net als in de
   personages van ontwerp 06. Een licht thema "Dag" bestaat ook (zelfde tokens, ander palet).
2. **Letters**: Bitter (koppen, eigen server, 31 KB) en Schibsted Grotesk (tekst en bedragen). Big Shoulders alleen nog voor
   het woordmerk. JetBrains Mono en hoofdletterlabels verdwijnen; dat is wat het spel nu "gegenereerd" laat ogen.
3. **Eén iconenset** van 63 inline SVG-iconen op een raster van 24, lijn 1,75, met één halfdoorzichtig vlak per icoon.
4. **Vijf hoofdplekken** in plaats van twintig pagina's: Start, Straat, Geld, Casino, Jij. Telefoon: tabbalk onderin.
   Computer: zijbalk links met de onderdelen van de open plek. Cel en gezocht zijn toestanden, geen pagina's.
5. **Altijd in beeld (HUD)**: portret met rangring, contant zwart geld (plus bank), energie, sterren, het volgende doel en de
   bel. Gezondheid alleen als die onder 100% is.
6. **Meldingen op één plek**: hooguit twee meldingen tegelijk onderin (telefoon boven de tabbalk, computer rechtsonder),
   daarna in het postvak achter de bel. Geen vensters voor informatie, alleen voor keuzes.
7. **Elk scherm volgt hetzelfde patroon**: tabs bovenaan, paginakop met één zin, dan "wat kan nu", dan de rest. Een detail
   opent als blad: op de telefoon van onderen, op de computer als vast paneel rechts.
8. **De eerste vijf minuten** zonder stapel vensters: karaktermaker als volledig scherm, dan meteen één klus met uitleg in
   het klusblad zelf, dan het startscherm met één doel. De rondleiding van zestien stappen verdwijnt.
9. **Pixelstad en website** gebruiken dezelfde tokens, letters, iconen en onderdelen (blad, knop, melding). Regels in §9.
10. **Toegankelijk**: WCAG 2.2 AA gemeten per tokenpaar, raakdoelen van 44 px, zichtbare focus, minder beweging, grotere
    tekst als instelling.

---

## 1. Wat er nu mis is (wat ik zag)

| Probleem | Waar | Gevolg |
|---|---|---|
| Vensters op vensters bij de start: karaktermaker, startoutfit, rondleiding van 16 stappen, toast | `kar-shots/07`, `tour/shots/d_0z_na` | Een nieuwe speler ziet het spel pas na vier keer wegklikken |
| Twintig pagina's in zes menugroepen, plus een rechterkolom met nog een overzicht | `tour/shots3/d_01_dash`, inv. 01 §1 | Alles is overal: geld staat drie keer op het bankscherm (inv. 02 §5) |
| Alles in hoofdletters, met tracking en een monospace letter voor kleine labels | `style.css:56-60`, `.label`, `.chip small` | Lezen kost moeite; het voelt als een sjabloon |
| Eén accentkleur (oranje) voor actie, geld, rang en waarschuwing tegelijk | `--acc` overal | Je ziet niet wat belangrijk is |
| Kansuitleg met formules op elke klus ("0,40 × vakmanschap") | inv. 01 §8.3 | Rekenwerk in plaats van een keuze |
| Telefoon: dashboard van ±11.600 px hoog, kluslijst begint pas na drie schermen uitleg | `tour/shots3/m_01_dash` | Scrollen in plaats van spelen |
| Stad: zes soorten meldingen op zes plekken, namen afgekapt, knoppen van 34 px | inv. 07 §3 | Andere stijl dan het klikspel, geen familie |
| 26 css-bestanden, 3.500 regels in `style.css`, eigen kleuren per pagina | `public/css/` | Elke pagina ziet er een beetje anders uit |

Wat goed is en blijft: de donkere basis, het idee van een kaart per onderwerp, de bank als "app", de casinobanners met
eigen illustraties, de Nederlandse plekken en toon, en de sneltoets van een vaste onderbalk op de telefoon.

---

## 2. Visuele identiteit

### 2.1 Sfeer

Een Nederlandse binnenstad na zonsondergang: grachtenpanden met verlichte ramen, natte klinkers, groene voordeuren, messing
deurbeslag. Cartoon, maar met licht en schaduw zoals in een geschilderde achtergrond: elk vlak heeft een lichte en een
donkere kant, een zachte schaduw eronder en een omtrek in een donkere tint van de eigen kleur (nooit puur zwart). Geen
neon, geen glitch, geen "hacker"-groen, geen rasterlijnen op de achtergrond.

Waarom niet de huidige "Natriumnacht": oranje op bijna-zwart met dunne HUD-lijnen en hoofdletters is precies het beeld dat
de eigenaar "door AI in elkaar gezet" noemt. Een eigen, Nederlandse plek geeft het spel een gezicht dat niemand anders heeft.

Het ene opvallende element is het **straatbeeld**: een getekende rij grachtenpanden met jouw personage ervoor, bovenaan het
startscherm, achter de klus die je opent en als banner op de website. De lucht volgt het dagdeel van de speldag. Al het
andere is rustig en strak.

### 2.2 Kleur

Tokens in `tokens.css` (`proto/tokens.css`). Nacht is standaard; Dag via `<html data-thema="dag">`, gekozen in
Jij → Instellingen ("Donker", "Licht", "Zoals mijn toestel").

| Token | Nacht | Dag | Waarvoor |
|---|---|---|---|
| `--bg` | `#0E161B` | `#E9EEEC` | pagina |
| `--bg-diep` | `#0A1115` | `#DCE3E0` | zijbalk, tabbalk, HUD, invoervelden |
| `--vlak` | `#152129` | `#FFFFFF` | kaarten, lijsten |
| `--vlak-2` | `#1C2B35` | `#F3F6F4` | verhoogd: knop, rij bij hover |
| `--vlak-3` | `#243642` | `#E4EBE8` | gekozen, meterbak, icoonvakje |
| `--lijn` / `--lijn-sterk` | `#2A3B47` / `#3A4F5C` | `#D3DCD8` / `#B7C4BF` | scheidingen (decoratief) |
| `--lijn-invoer` | `#5F7683` | `#7F8F96` | rand van invoer en schakelaar (≥ 3:1) |
| `--tekst` | `#EEF0EA` | `#13212A` | lopende tekst |
| `--tekst-2` | `#AAB7BC` | `#43555E` | tweede regel, labels |
| `--tekst-3` | `#82929A` | `#56666E` | meta, nooit iets wat je moet lezen om te spelen |
| `--messing` | `#E9B949` | `#E2AA33` | **enige actiekleur**: hoofdknop, actieve tab, rang, voortgang |
| `--messing-tekst` | `#E9B949` | `#835A0C` | messing als tekstkleur |
| `--op-messing` | `#1D1505` | `#1D1505` | tekst op een messing knop |
| `--gracht` | `#2E6B58` | idem | merkgroen voor vlakken (schakelaar aan, deuren in illustraties) |
| `--geld` | `#62CC94` | `#1C7A4B` | winst, plus, "ophalen", gelukt |
| `--zwart` | `#B3A3F0` | `#5B47B8` | zwart geld, kluis, witwassen |
| `--bank` | `#86BFE8` | `#1F66A0` | bank, wit geld |
| `--energie` | `#5BB8F0` | `#17699F` | energie |
| `--gezocht` | `#F2605C` | `#BF2D2A` | hitte, sterren, verlies, gevaar, fout |
| `--let-op` | `#F39A4B` | `#A8520D` | waarschuwing (zelden), lange wachttijd |
| `--vip` | `#8EC9DD` | `#1F6E89` | VIP |
| `--hr` op `--hr-vlak` | `#E7C873` op `#2A1A3A` | `#8A6412` op `#F6EEDC` | High roller: goud op fluweel |
| zeldzaamheid | `#AAB7BC` `#62CC94` `#5BB8F0` `#B88CF5` `#F0B648` | eigen donkere varianten | gewoon tot legendarisch (zelfde volgorde als wapenskins) |

**Regels.** Kleur betekent altijd hetzelfde: groen is erbij, rood is eraf of gevaar, lavendel is zwart geld, blauw is bank
of energie. Messing is de enige kleur die zegt "druk hier". Er is per scherm hooguit één messing hoofdknop. Kleur staat
nooit alleen: elke kleur heeft ook een icoon of een woord (plus en min, "kans", sterren). Achtergronden van chips en
icoonvakjes zijn 14% van de tekstkleur (`--tint-*`). Geen verlopen als decoratie; verlopen alleen om licht te tekenen
(knop, meter, illustratie).

**Contrast, gemeten** (`proto/controle-contrast.js`, WCAG 2.2):

| Paar | Nacht | Dag |
|---|---|---|
| tekst op vlak | 14,3 | 16,4 |
| tekst-2 op vlak | 8,0 | 7,8 |
| tekst-3 op vlak / op vlak-2 | 5,1 / 4,5 | 6,0 / 5,5 |
| op-messing op messing | 9,9 | 8,6 |
| messing-tekst op vlak | 9,0 | 6,1 |
| geld / zwart / bank / energie op vlak | 8,3 / 7,4 / 8,3 / 7,5 | 5,3 / 6,9 / 6,1 / 5,9 |
| gezocht op vlak | 5,2 | 5,8 |
| hr op hr-vlak | 9,9 | 4,7 |
| lijn-invoer op vlak / vlak-2 | 3,4 / 3,1 | 3,4 / 3,1 |

Alles haalt AA voor tekst (4,5) en voor randen van bedieningselementen (3,0). `--lijn` en `--lijn-sterk` zijn decoratief
en hoeven dat niet. De test in §11 draait het script bij elke wijziging van `tokens.css`.

**Dagdeel.** De lucht in illustraties volgt de speldag, niet het thema: `<html data-dagdeel="ochtend|middag|avond|nacht">`
zet `--lucht-1..3` (vier sets in `tokens.css`). Zo blijft het straatbeeld 's avonds een avondbeeld, ook in het lichte thema.

### 2.3 Letters

| Rol | Letter | Bestand | Gewicht |
|---|---|---|---|
| Koppen, groot getal, kaarttitel | **Bitter** (slab, OFL) | `fonts/bitter-latin-600-800.woff2` (variabel 600-800, latin, 31 KB) | 700 kop, 800 paginatitel en heldengetal |
| Tekst, knoppen, bedragen, tabellen | **Schibsted Grotesk** (OFL, staat er al) | `schibsted-grotesk-latin-{400,600}-normal.woff2` | 400 tekst, 600 nadruk en knop |
| Alleen het woordmerk "Onderwereld" | Big Shoulders Display 900 (staat er al) | `big-shoulders-display-latin-900-normal.woff2` | 900 |

Vier bestanden, binnen de grens van zes uit ontwerp 02 §2.3. JetBrains Mono en Big Shoulders Text vallen weg. Bitter komt
uit de OFL-map van het systeem (`/usr/share/fonts/truetype/google-fonts/ofl/bitter`), is met fontTools ingeperkt tot
latijn en 600-800, en staat met licentie in `proto/fonts/`. Bitter is gekozen omdat een stevige schreef met platte voeten
leest als een geschilderd uithangbord: stoer, warm, ouderwets Nederlands, en goed leesbaar op 16 px. Schibsted heeft
tabelcijfers (`tnum`), nodig voor tellers.

**Schaal** (±1,25, regelhoogte op een veelvoud van 4):

| Token | px / regel | Gebruik |
|---|---|---|
| `--t-xs` | 12 / 16 | meta onder een getal, nooit belangrijk |
| `--t-s` | 13,5 / 20 | tweede regel, labels, chips |
| `--t-m` | 15 / 22 | lopende tekst, knoppen |
| `--t-l` | 18 / 24 | sectiekop, kaarttitel klein |
| `--t-xl` | 22 / 28 | kaarttitel, bladkop |
| `--t-2xl` | 28 / 32 | paginatitel telefoon (computer 34 / 40) |
| `--t-3xl` | 40 / 44 | groot getal (vermogen, prijs) |
| `--t-4xl` | 56 / 56 | heldengetal, alleen computer |

**Regels.** Zinsletter overal, ook in knoppen, tabs en labels. Geen hoofdletterlabels met spatiëring, geen bovenkopjes boven
koppen, geen monospace. Bedragen als `€ 12.450` (spatie na het euroteken, punt voor duizendtallen), procenten als `70%`,
tijd als `3:15` of `2 d 4 u`. Tabelcijfers alleen in tellers, tabellen en de energiewaarde (`.teller`, `.tabel .r`); in
lopende tekst gewone cijfers, anders krijgen punten en komma's te veel ruimte. Regels in lopende tekst niet langer dan
±70 tekens (`max-width: 60ch` in paginakop en blad).

### 2.4 Iconen

Eén set, `iconen.svg`, als sprite van `<symbol>`-elementen die de bundel inline bovenaan `<body>` zet; gebruik met
`<svg class="ico"><use href="#i-naam"/></svg>`. Geen icoonfont, geen emoji, geen losse bestanden.

- Raster 24 × 24, 2 px marge, lijn 1,75 met ronde uiteinden en hoeken (`.l`), één vlak per icoon in 22% van de lijnkleur
  (`.d`), kleine stippen massief (`.v`). Dat ene vlak geeft het iets stoffelijks: het verschil tussen een getekend
  voorwerp en een pictogram uit een standaardset.
- Kleur via `currentColor`; maten `.ico--s` 16, `.ico` 20, `.ico--l` 24, `.ico--xl` 32.
- Een icoon met betekenis krijgt een `aria-label` op de knop eromheen; een icoon naast een woord is `aria-hidden`.

Set (63, uit te breiden in dezelfde stijl): hoofdplekken `start straat geld casino jij`; toestand `energie gezocht hart ster
bel klok doel`; geld `bank beleggen deposito witwassen sleutel zaak munt zak`; straat `masker boeien auto koevoet vizier
handel kans`; jij `hanger halter familie trofee kroon stad boek tralies`; casino `fiche kaarten rol rad raket diamant kluis
vis mijn kraslot`; interface `pijl-l pijl-r pijl-o pijl-op pijl-neer kruis vink plus min info slot tandwiel zoek menu draai
speel snel geluid`. Ontbrekend voor de bouw (zelfde regels): `woning, wapen (silhouet zonder loop naar de kijker), dealen,
training-soorten (8), familie-wapen per familie (12), weer`.

### 2.5 Illustraties

Drie soorten, alle in dezelfde lichtregel (licht linksboven, warm hoofdlicht, koel randlicht rechts, omtrek in een donkere
tint van de eigen kleur):

1. **Personage**: altijd uit `persoon.js` van ontwerp 06 (`Persoon.svg(spec, {beeld:'heel'|'buste'})`). Het prototype
   gebruikt de tekenproef van 06 ongewijzigd. Geen ander poppetje, nergens.
2. **Straatbeeld en plekken**: getekende gevels, gemaakt door `proto/maakbeeld.js` als `<symbol id="gevels">`. In de bouw
   komt er per plek een eigen beeld (parkeergarage, Dam, haven, casino) in dezelfde opbouw: lucht, gevels, kade, water met
   weerspiegeling, één lichtbron. 1200 × 330, `preserveAspectRatio="xMidYMax slice"` zodat de onderrand altijd klopt.
3. **Voorwerpen** (kleding, wapens, auto's in lijsten): 48 × 48, twee tonen plus licht en schaduw, zie `k-*` in `beeld.svg`.
   Voor kleding komt het beeld in de bouw uit `persoon.js` (stuk los getekend), zodat kast en paspop gelijk zijn.

Casinospellen houden hun grote illustraties uit `covers.js`, opnieuw ingekleurd naar dit palet.

### 2.6 Vorm: hoeken, schaduw, diepte

| Token | Waarde | Gebruik |
|---|---|---|
| `--r-xs` | 4 | meterstreepje |
| `--r-s` | 8 | focusring, kleine knop in lijst |
| `--r-m` | 12 | knop, invoer, icoonvakje |
| `--r-l` | 16 | kaart, lijst |
| `--r-xl` | 22 | blad, straatbeeld, venster |
| `--r-rond` | 999 | chip, meter, badge |

Hoe groter het voorwerp, hoe ronder de hoek. Schaduw in drie stappen (`--schaduw-1` rust, `-2` erboven bij hover, `-3`
blad, melding), altijd met een lichte bovenrand (`--rand-licht`, 1 px wit op 5,5%) zodat een kaart iets van het licht
vangt. De hoofdknop heeft een donkere onderrand van 3 px (`inset 0 -3px 0 --messing-diep`) die bij indrukken naar 1 px gaat:
de knop zakt echt in. Dat is het "cartoon met realistischere toets" in de interface.

### 2.7 Beweging

| Token | Duur | Curve | Voor |
|---|---|---|---|
| `--d-snel` | 120 ms | `--e-uit` | knop indrukken, hover, schakelaar |
| `--d-mid` | 200 ms | `--e-uit` | tab wisselen, venster vervagen |
| `--d-traag` | 320 ms | `--e-uit` | blad schuift in, melding komt binnen, meter vult |
| `--e-veer` | 320-480 ms | `cubic-bezier(.34,1.4,.5,1)` | alleen beloning: buit-getal, ster erbij, promotie |

Wat beweegt: alleen wat de speler net deed of wat net veranderde. Een meter loopt naar zijn nieuwe stand, een bedrag in de
HUD telt in 400 ms op en licht één keer groen of rood op, een blad schuift in. Niets beweegt uit zichzelf, behalve de
teller die aftelt en de sterren als je net gezocht wordt (één puls, niet herhalen). Promotie is het ene grote moment: volle
breedte, rangnaam in Bitter 56 px, de ring om je portret loopt vol, 1,6 s, daarna een melding. Alleen `transform` en
`opacity`; geen `filter` of `backdrop-filter` in bewegende delen (inv. 04 §3).

Minder beweging (`prefers-reduced-motion` of Instellingen → "Minder beweging", `data-beweging="weinig"`): alle duren 0, het
skelet laden staat stil, promotie wordt een statisch scherm met dezelfde tekst.

### 2.8 Geluid

Uit bij de eerste start, met in de karaktermaker één schakelaar "Geluid aan". Drie volumes in Instellingen: Spel (klussen,
minigames), Casino, Meldingen. Geen klikgeluid op gewone knoppen.

| Naam | Wanneer | Lengte | Karakter |
|---|---|---|---|
| `buit` | klus gelukt, ophalen | 0,4 s | munten op hout |
| `mis` | klus mislukt | 0,5 s | doffe tik, geen sirene |
| `sirene-kort` | je krijgt een ster erbij | 0,8 s | verre sirene, één keer |
| `promotie` | nieuwe rang | 1,6 s | korte koperblazers |
| `klaar` | training, kas of deposito klaar (alleen als het tabblad zichtbaar is) | 0,3 s | deurbel |
| `fout` | actie kan niet | 0,2 s | lage tik |

Bestanden: `public/audio/ui/*.ogg` en `.m4a`, samen onder 120 KB, pas geladen na de eerste klik. Casino- en minigamegeluid
hoort bij ontwerp 04 en 07.

---

## 3. Informatiearchitectuur

### 3.1 Vijf hoofdplekken

| Plek | Onderdelen (tabs) | Komt van (huidige pagina) |
|---|---|---|
| **Start** | geen tabs | dash |
| **Straat** | Klussen · Werk en dealen · Huurmoorden · Auto's · Uitrusting | crimes · werk · hits · cars · shop |
| **Geld** | Bank en beleggen · Bezit · Witwassen · Geldstromen | bank · biz + verblijf (woning) · wit · nieuw (grootboek, 01 §14.3) |
| **Casino** | Alle spellen · Casinokaart · Je grenzen | casino (+ caskaart) |
| **Jij** | Personage en kleding · Trainen en bijkomen · Familie · Ranglijst · Lidmaatschap · Profiel en instellingen | look · skills + relax · fam · rank · lid · profiel |
| *toestand* | Cel (vult het hele scherm zolang je vastzit), Gezocht (blad vanuit de sterren in de HUD) | jail · politie |

Twintig pagina's worden vijf plekken met negentien onderdelen, waarvan je er nooit meer dan zes tegelijk ziet. Wapenkisten
verhuizen uit het casino naar Straat → Uitrusting (inv. 03 §7.1). Vastgoed staat op één plek: Geld → Bezit (inv. 02 §5).

Adressen (ontwerp 02 §3.4): `/game`, `/game/straat/klussen`, `/game/geld/bank`, `/game/casino/roulette`,
`/game/jij/kleding`. Elke tab is een eigen adres; terug in de browser werkt.

### 3.2 Indeling op telefoon (390 × 844)

```
┌──────────────────────────────────┐
│ (portret) €3.100  E112  ●○○○○ bel│  HUD 60 px, plakt bovenaan
│ (vlag) Word Dief  nog 380 XP   › │  doelstrook 44 px (verdwijnt bij omlaag scrollen, terug bij omhoog)
├──────────────────────────────────┤
│ Tabs van de plek (schuiven)      │  44 px
│ Paginakop                        │
│ …inhoud, 16 px marge…            │
│                                  │
├──────────────────────────────────┤
│ Start  Straat  Geld  Casino  Jij │  tabbalk 64 px + veilige rand
└──────────────────────────────────┘
```

Vaste hoogte bovenin 104 px, onderin 64 px: 80% van het scherm blijft voor inhoud. Een stip op een tab in de tabbalk
betekent "hier is iets klaar" (kas, training, cooldown voorbij), nooit een getal.

### 3.3 Indeling op computer (1440 × 900)

```
┌────────────┬──────────────────────────────────────────────────────────────────────┐
│ Onderwereld│ (portret) Sjacheraar │ €3.100 contant │ €80.000 bank │ E 112/156 │ ●○○○○ │ (vlag) Word Dief … › │ bel │ 68 px
│            ├──────────────────────────────────────────────────────────────────────┤
│ Start      │  Tabs                                                                 │
│ Straat ▾   │  Paginakop                                                            │
│   Klussen  │  ┌─────────────── inhoud ────────────────┐ ┌── paneel 400 ──┐         │
│   Werk …   │  │                                       │ │ (open detail)   │         │
│ Geld       │  └───────────────────────────────────────┘ └─────────────────┘         │
│ Casino     │                                                     max 1120 breed     │
│ Jij        │                                                                         │
│ ────────── │                                                                         │
│ Pixelstad  │                                                                         │
│ Verhaal    │                                                                         │
└────────────┴──────────────────────────────────────────────────────────────────────┘
  244 px
```

De zijbalk toont de vijf plekken; de open plek klapt uit met zijn onderdelen. Onderaan de zijbalk "Naar de Pixelstad"
(VIP en High roller; gratis spelers zien dezelfde regel met een slotje en "Wat is dit?") en "Verhaal". Tussen 640 en
1023 px geldt de telefoonindeling met twee kolommen in rasters.

### 3.4 Altijd in beeld

| Onderdeel | Telefoon | Computer | Tik of klik |
|---|---|---|---|
| Portret met ring | 44 px, ring = voortgang naar de volgende rang | 48 px plus rangnaam en spelersnaam | Jij → Personage |
| Contant (zwart) | bedrag in `--zwart`, eronder "bank € 80.000" | eigen vak "contant" | Geld → Bank |
| Bank (wit) | onder contant | eigen vak "op de bank" | Geld → Bank |
| Energie | `112/156` en een meter van 46 px | meter van 96 px; tooltip "vol om 21:40" | blad Bijkomen (koffie, broodje, sauna) |
| Sterren (hitte) | vijf stippen, rood gevuld | plus woord: "niemand zoekt je", "licht gezocht", "gezocht", "actief gezocht", "zwaar gezocht" | blad Gezocht |
| Gezondheid | alleen onder 100%: hart met getal | idem | blad Ziekenhuis |
| Volgende doel | doelstrook onder de HUD | vak in de HUD | het scherm waar het doel gehaald wordt |
| Bel | badge met aantal ongelezen | idem | postvak |

Zwart en wit volgen ontwerp 01 §8: zwart is contant, wit staat op de bank. "Contant wit" bestaat niet meer.

**Volgende doel.** Eén regel, gekozen door `volgendDoel(S, T)` in `klik/src/kern/doel.js` met de volgorde uit 01 §2.1:
cel of ziekenhuis > kas vol > dagdoel bijna af > promotie binnen 10% > nieuwe klus vrij > goedkoopste nuttige aankoop.
Gegevensvorm: `{ id, tekst: 'Word Dief', sub: 'nog 380 XP', voortgang: 0.58, naar: '/game/straat/klussen' }`. De tekst is
altijd een gebiedende zin of een doel ("Haal je kas op", "Word Dief", "Koop een kluis"), nooit een melding.

### 3.5 Meldingen op één plek

| Soort | Waar | Hoelang | Voorbeelden |
|---|---|---|---|
| **Uitslag** van wat je net deed | melding onderin (telefoon boven de tabbalk, computer rechtsonder), plus het bedrag in de HUD telt op | 4 s, sluitbaar, blijft staan zolang de muis erop staat | "Goed gespeeld: € 214 buit" |
| **Iets is klaar** terwijl je speelt | melding + stip op de tab + regel in "Klaar voor je" op Start | 4 s | "Training klaar" |
| **Iets gebeurde** terwijl je weg was | alleen postvak en Start ("Terwijl je weg was") | | "De kas van de snackbar is vol" |
| **Keuze nodig** (controle, wraak, familie-uitnodiging) | venster in het midden, het enige soort venster | tot je kiest | "Controle op de Albert Cuyp: meewerken, vluchten of omkopen" |
| **Groot moment** (promotie, cel, ontsnapt) | volledig scherm, één keer | tot je klikt | "Je bent nu Dief" |

Hooguit twee meldingen tegelijk; een derde duwt de oudste naar het postvak. Elke melding staat ook in het postvak (laatste
100, gegroepeerd per dag). `aria-live="polite"` voor uitslagen, `assertive` alleen voor "Je bent opgepakt".

Gegevensvorm: `OW.meld({ soort: 'winst'|'verlies'|'info', titel, tekst, ico, naar?, bewaar: true })`.

### 3.6 Toestanden van de speler

| Toestand | Wat verandert in de interface |
|---|---|
| Vrij | niets |
| Gezocht (1-5 sterren) | sterren rood; vanaf 3 een dunne rode rand boven de HUD; klussen tonen "−x kans door hitte"; blad Gezocht met Onderduiken en Omkopen |
| In de cel | volledig scherm Cel met teller, borg, ontsnappen, taakstraf, verhoor; tabbalk blijft, maar Straat en Casino tonen "Je zit vast" met de teller |
| Ziekenhuis | idem, met de kliniek in plaats van de cel |
| Onderduiken | HUD toont "Ondergedoken, nog 42 min"; klussen, dealen en witwassen op slot met die reden |
| Minigame of casinoronde bezig | HUD en tabbalk weg (minigame-schil van ontwerp 02 §4), terugknop vraagt "Stoppen? Dan telt het als overslaan." |

---

## 4. Schermen

Elk scherm hieronder heeft dezelfde opbouw: tabs (als de plek er heeft), paginakop met één zin, dan het belangrijkste.
"Telefoon" is 390 px, "computer" 1440 px. Voor alle lijsten geldt: leeg = `.leeg` met een icoon, één zin wat er kan en
één knop; bezig = skeletregels op de plek van de inhoud (nooit een draaiend wiel over het hele scherm); fout = `.foutvak`
boven de lijst met wat er misging en "Opnieuw proberen".

### 4.1 Start (prototype: `start.html`)

**Doel**: in twee seconden zien wat je nu kunt doen. **Onderdelen**: straatbeeld met groet en status, kaart "Doe een klus"
met de beste klus voor je energie, "Klaar voor je" (ophalen met één tik), "Loopt nog" (tellers), "Je geld", rangkaart,
kaart naar de Pixelstad.
**Telefoon**: alles in één kolom in deze volgorde. **Computer**: straatbeeld over de volle breedte, daaronder 1,65 : 1:
links klus, klaar, loopt; rechts geld, rang, stad.
**Toestanden**: niets klaar → "Klaar voor je" verdwijnt; energie op → de klus-kaart wordt "Je energie is over 38 minuten
weer bruikbaar" met knoppen "Trainen" en "Casino"; terug na langer dan een uur → bovenaan "Terwijl je weg was" (één kaart,
samengevat: "€ 3.680 aan kas, 2 trainingen klaar, 1 deposito klaar") met "Alles ophalen".
**Teksten**: groet volgt de speldag ("Goedemorgen", "Goedemiddag", "Goedenavond", "Nog wakker?"). Statusregel: "Je bent
vrij en de wijk is rustig." / "Ze zoeken je. Hou het even rustig." / "Je zit nog 4 minuten vast."

### 4.2 Straat → Klussen (prototype: `misdaden.html?open=klus`)

**Doel**: een klus kiezen en doen. **Onderdelen**: filter "Kan nu / Beste kans / Alles", energie-chip, lijst per soort
(kraak, straat, fraude, geweld, smokkel, invloed) met per soort het gevolg bij mislukken in de kop. Rij: icoon, naam, buit,
energie, eventueel wachttijd of inleg, rechts de kans in kleur (≥ 72 groen, 55-71 messing, < 55 rood) met het woord "kans".
Klussen boven je rang: één regel per soort "Vanaf Dief", niet de hele lijst.
**Klusblad** (tik op een rij): plekbeeld, één alinea sfeer, drie vakken Kans / Buit / Kost, twee keuzes als radioknoppen
("Speel het: slot openen" met de bandbreedte, "Snel doen" met kans −6 en 80% buit), één regel risico, hoofdknop "Start het
spel" of "Doe de klus". Telefoon: blad van onderen (max 88% hoogte), lijst blijft erachter. Computer: vast paneel rechts
van 400 px, de lijst blijft bruikbaar, de gekozen rij heeft een messing streep.
**Uitslag** na de klus: het blad wordt de uitslag (geen nieuw venster): uitslagwoord (Perfect, Goed, Matig, Slordig), buit
die optelt, XP, hitte erbij, en twee knoppen "Nog een keer" (als de wachttijd 0 is) en "Volgende klus". Mislukt: wat er
gebeurt ("Je zit 5 minuten vast") met één knop naar de cel.
**Toestanden**: geen energie → rijen grijs met "nog 38 min"; wachttijd → teller in de rij; 4 sterren → regel bovenaan
"Bij een mislukte klus word je nu altijd opgepakt".
**Teksten**: geen formules. "70%. Met het spel 55 tot 85%." Het spel staat in de taal van de speler: "Tik als de pin in
het groen staat."

### 4.3 Straat → Werk en dealen, Huurmoorden, Auto's, Uitrusting

| Onderdeel | Doel | Indeling (telefoon / computer) | Belangrijkste toestand |
|---|---|---|---|
| Werk en dealen | wit klusje met wachttijd; dealen per buurt | twee secties: "Baantje" (één kaart met teller) en "Dealen" (lijst buurten met prijs en risico); computer twee kolommen | baantje loopt → teller en "Stoppen" |
| Huurmoorden | contract kiezen, methode, wraak | lijst contracten als klusrijen; blad met methode-keuze als radiorijen | wraak open → rode balk bovenaan met teller van 30 min |
| Auto's | stelen, garage, verkopen of wassen | tabs binnen het onderdeel: Stelen · Garage · Verkopen; garage als raster van autokaarten (beeld 16:9, naam, waarde, schade) | garage vol → "Verkoop of sloop er een" |
| Uitrusting | wapens, gereedschap, kisten (VIP/HR) | raster van voorwerpkaarten zoals de kledingkast | te lage rang → kaart met slot en "Vanaf Boef" |

### 4.4 Geld → Bank en beleggen (prototype: `bank.html`)

**Doel**: zien wat je hebt en geld laten werken. **Onderdelen**: saldokaart met verdeling (betaal, spaar, deposito, belegd)
als één gestapelde balk plus legenda, vier acties (Overboeken, Vastzetten, Witwassen, Lenen), Beleggen (tabs per fonds,
koers, chip met verandering, periode 24 uur / 7 dagen / 30 dagen, grafiek, nieuws dat de koers raakte, jouw positie,
Kopen / Verkopen, kosten in één zin), Deposito's (lopend met teller, "Nieuw deposito"), tabel "Wat levert € 10.000 per
dag op?" (spaar, deposito, aandeel, crypto, met risico als chip), laatste bewegingen.
**Telefoon**: saldo, vier acties in één rij van vier, dan beleggen, deposito's, vergelijking, bewegingen. **Computer**:
saldo naast de acties (2 × 2), daaronder 1,6 : 1 met beleggen links.
**Grafiek** zonder bibliotheek: SVG-pad uit de punten van de server, vlak eronder 28% → 0%, drie stippellijnen, één
verticale lijn bij het nieuwsmoment; `role="img"` met een `aria-label` die de beweging in woorden zegt. Groen als de
periode hoger eindigt, rood als lager. Periodes boven het lidmaatschap staan erbij met de uitleg in de titel.
**Toestanden**: geen beleggingen → "Je hebt nog niets belegd. Begin met een paar aandelen Domstad Bankgroep: weinig
schommeling."; markt dicht of verbinding weg → koers grijs met "koers van 14:05"; Lenen op slot tot Luitenant.
**Teksten**: "Op de bank is je geld wit en veilig. Zwart geld komt hier alleen via witwassen." Bedragen per dag, niet per
uur (01 §9).
**Overboeken** (venster in het midden, het enige invoervenster): veld met euroteken, snelbedragen (€ 1.000, € 5.000, De
helft, Alles), hulpregel met het saldo, knop die het bedrag noemt: "Boek € 5.000 over".

### 4.5 Geld → Bezit, Witwassen, Geldstromen

| Onderdeel | Doel | Indeling | Toestanden en teksten |
|---|---|---|---|
| Bezit | zaken, vastgoed, woning, kluis | bovenaan "Wat je bezit oplevert per dag" (één getal), dan secties Zaken (rijen met kas-meter en "Ophalen"), Vastgoed, Woning (één kaart), Kluis | kas vol → rij met messing rand; geen zaken → "Je eerste zaak kan vanaf Loopjongen. Een snackbar kost € 4.000." |
| Witwassen | zwart naar wit | routes als vergelijkbare rijen: kosten in %, duur, dagplafond, risico; één lijst "Lopend" (niet twee keer, inv. 02 §5) | plafond bereikt → "Morgen om 05:00 weer € 25.000" |
| Geldstromen | elke boeking | drie getallen bovenaan (vandaag verdiend, uitgegeven, vermogen), filter op soort, lijst per dag; tik op een regel → de boeking | gratis 7 dagen terug, VIP 30, HR 90 (01 §13); verder terug → regel met slot |

### 4.6 Casino (prototype: `casino.html`)

**Doel**: spelen, met de grenzen in zicht. **Onderdelen**: kop met "Je speelt met spelgeld" en de 18+-chip, "Verder spelen"
(lopende bonus of laatste spel), casinokaart (kaartniveau, voortgang, netto deze sessie, speeltijd), spellen per soort
(Kasten, Snel, Aan tafel), regel naar "Je grenzen".
**Spelkaart**: illustratie 16:10 met lampjesrand, naam in Bitter, terugbetaling in procenten en schommeling als drie
streepjes; chip linksboven voor "Bonus loopt" of "Gratis". Op slot: grijs met de reden ("Alleen High roller").
**Telefoon**: kaarten in twee kolommen, nooit een spel met vakjes kleiner dan 44 px (inv. 03 §7.3). **Computer**: vier
kolommen.
**Spelscherm** (alle spellen gelijk): bord bovenaan, eronder één balk met saldo, inzet (stapper plus snelbedragen),
hoofdknop, snelheid; uitleg in een `<details>` "Zo werkt het". Op de telefoon zit de balk onderin binnen duimbereik en
scrolt het scherm niet tijdens een ronde. De HUD verdwijnt tijdens een ronde; saldo en netto staan in de balk.
**Toestanden**: gezocht → "De portier herkent je. Kom terug als het rustiger is." (als 01 dat zo vastlegt); grens bereikt →
volledige kaart "Je grens voor vandaag is bereikt" zonder knop om door te spelen.

### 4.7 Jij → Personage en kleding (prototype: `karakter.html`)

**Doel**: zien en kiezen wat je draagt, met wat het doet. **Onderdelen**: paspop (naam, achtergrond, 2D/3D, het personage,
tien plekken als vakjes met zeldzaamheidsstreep, knop "Uiterlijk aanpassen"), kast (tabs per plek, wissel "Jouw kast /
Winkels", raster van stukken met beeld, naam, zeldzaamheid, plus in groen en min in rood, "Aan"), "Wat je outfit doet"
(per effect een meter tot het plafond, gestreept vlak = ruimte tot het maximum, nadelen in rood; setvoortgang als tip;
bewaarde outfits als chips).
**Telefoon**: paspop, effecten, kast onder elkaar. **Computer**: drie kolommen 330 / rest / 300.
**Stuk aanklikken**: blad met groot beeld, kleurvarianten als rondjes, effect vóór en na in twee kolommen ("Inkomen + 9%
wordt + 14%"), knop "Aantrekken" of "Kopen voor € 15.000".
**Toestanden**: lege plek → vakje met plus en "Niets op je hoofd"; plafond bereikt → meter vol, regel "Meer helpt hier
niet".
**Teksten**: "Elk stuk geeft iets en kost iets. Per effect is er een maximum." Geen "perks" of "nerfs" (08 §6.5).

### 4.8 Jij → Trainen en bijkomen, Familie, Ranglijst, Profiel en instellingen

| Onderdeel | Indeling | Toestanden |
|---|---|---|
| Trainen en bijkomen | bovenaan plekken tegelijk (1 / 2 / 3) als vakken met teller; daaronder 8 vaardigheden als rijen met level-meter en "Train 25 min"; sectie "Bijkomen" met koffie, broodje, sauna, weekendje weg (prijs en energie) | alle plekken bezet → knoppen uit met "Plek vrij over 12 min" |
| Familie | geen familie: twaalf families als kaarten met wapen, sfeerregel en eis; in een familie: kop met wapen en jouw familierang, dan Missies van vandaag, Leden, Oorlog | uitnodiging → venster met keuze |
| Ranglijst | schakel Week / Altijd en Gratis / VIP / High roller / Alles (01 §13); jouw regel altijd zichtbaar onderaan als je buiten beeld staat | |
| Profiel en instellingen | profielkaart (portret, naam, rang, titel), codes invoeren, Instellingen: thema, tekstgrootte (normaal, groot), minder beweging, geluid (drie schuiven), meldingen, latentietest voor minigames (ontwerp 02 §4.2) | |

### 4.9 Jij → Lidmaatschap (prototype: `lidmaatschap.html`)

**Doel**: de menukaart (BRIEF punt 9). Drie kaarten die groter worden: S Gratis, M VIP, L High roller. De letter in een
rondje wordt groter per maat (48, 56, 64 px), de kaart ook (520, 560, 604 px hoog op de computer). High roller: fluweel met
goud, lint "Beste keuze", de zin "Voor € 2 per maand meer dan VIP." direct onder de prijs, gouden knop. VIP: gewone kaart met
een gewone knop: bewust de tussenmaat. Gratis: "Dit heb je nu" als uitgeschakelde knop.
**Telefoon**: High roller eerst, dan VIP, dan Gratis (wie op een telefoon scrolt, ziet het grootste aanbod voor hij afhaakt;
de letters S, M, L houden de volgorde duidelijk). **Computer**: S, M, L naast elkaar, onderkant gelijk.
Daaronder drie geruststellingen (opzeggen per maand, geen betere casinokansen, spelgeld blijft spelgeld) en de tabel "Alles
naast elkaar". Prijzen en getallen uit `LID` (01 §13); het prototype gebruikt € 6,99 en € 8,99.

### 4.10 Cel, Gezocht en minigames

- **Cel**: volledig scherm. Illustratie celdeur met je personage (buste), teller groot in Bitter, eronder vier rijen:
  Borg betalen (bedrag, knop), Ontsnappen (kans, minigame), Taakstraf (sneller vrij), Verhoor (als dat speelt). Tabbalk
  blijft, Straat en Casino tonen de teller.
- **Gezocht**: blad vanuit de sterren: uitleg per ster in één zin, hitte-meter met "zakt 1 per 2 min", knoppen
  Onderduiken (duur kiezen) en Omkopen (prijs).
- **Minigames**: eigen schil van ontwerp 02 §4 en 04. UI-regels: uitleg in één zin met een plaatje vóór de start, aftellen
  3-2-1, tijdens het spel alleen tijd en score, uitslag in het klusblad. Knoppen in een spel minstens 56 px op de telefoon.

---

## 5. Componentenbibliotheek

Alle klassen staan in `proto/componenten.css` en worden zo overgenomen in `klik/src/css/10-componenten.css`.

| Onderdeel | Klassen | Varianten en toestanden | Regels |
|---|---|---|---|
| Knop | `.knop` | `--hoofd` (messing), `--stil`, `--gevaar`, `--geld`, `--hr`, `--groot` (52), `--klein` (36, raakvlak 44 via `::after`), `--icoon`, `--breed`; `[disabled]`, `.is-bezig` (draaiertje in de knop) | Tekst zegt wat er gebeurt: "Boek € 5.000 over", niet "OK". Eén hoofdknop per scherm of blad |
| Knoppenrij | `.knoppen`, `.knoppen--vol` | | Hoofdknop links op telefoon (volle breedte boven de tweede), rechts in een venster op de computer |
| Kaart | `.kaart`, `__kop`, `__titel`, `__sub` | `--ruim`, `--klik`, `--hr`, `--vip` | Een kaart is één onderwerp. Niet alles in kaarten: lijsten zijn lijsten |
| Getal | `.stat`, `__label`, `__getal`, `__getal--groot`, `__extra` | | Label boven het getal, verklaring eronder |
| Lijst en rij | `.lijst`, `.rij`, `__icoon` (`--messing --geld --energie --gezocht --zwart`), `__tekst`, `__titel`, `__sub`, `__meta`, `__pijl` | `.is-gekozen`, `.is-op-slot`, `.is-nieuw` | Rij minstens 64 px; hele rij is klikbaar als hij ergens heen gaat; actieknop rechts als hij iets doet |
| Tabs | `.tabs`, `.tab` met `role="tab"` en `aria-selected` | `.teller-stip` | Schuift op de telefoon met een vervaging rechts; actieve tab in beeld bij laden |
| Schakel | `.schakel` met knoppen en `aria-pressed` | | Twee of drie keuzes die elkaar uitsluiten, op dezelfde pagina |
| Chip | `.chip` | `--geld --gezocht --energie --messing --zwart --vip --hr` | Toestand of kenmerk, niet klikbaar tenzij het een `button` is (dan 36 px) |
| Badge en stip | `.badge`, `.tabbalk__stip`, `.zijbalk__stip` | | Badge = aantal ongelezen (alleen bel), stip = iets klaar |
| Sterren | `.sterren` met vijf `i`, `.aan` | | Eén schaal voor klikspel en stad |
| Zeldzaamheid | `.zeld--gewoon … --legendarisch`, streep in `.vak` via `--z` | | Altijd met het woord erbij |
| Meter (balk) | `.meter`, `> i` met `--w` | `--dun` (4), `--dik` (12), `--messing --energie --geld --gezocht`, `--plafond` (gestreepte bak) | Met `.meter__rij` erboven als de waarde ertoe doet |
| Teller | `.teller` | `--klaar` (groen, "Nu"), `--lang` (oranje) | Tabelcijfers; telt per seconde onder 1 uur, per minuut daarboven |
| Melding | `.meldingen` (houder), `.melding`, `__ico`, `__tekst` | `--winst --verlies --info` | Zie §3.5 |
| Blad | `.blad`, `__kop`, `__inhoud`, `__voet`, `.scherm-donker` | `--midden` (venster op computer), `--vast` (vast paneel in een pagina) | Focus naar de kop bij openen, Esc sluit, focus terug naar de knop die opende |
| Veld | `.veld`, `__label`, `__hulp`, `__fout`, `.invoer`, `.invoer-groep`, `__voor` | `.is-fout` | Label altijd zichtbaar boven het veld; fout onder het veld met wat je moet doen |
| Snelbedrag, stapper, schakelaar | `.snelbedrag`, `.stapper`, `.schakelaar[role=switch]` | | Bedragen typ je nooit als het niet hoeft |
| Tabel | `.tabel-wrap`, `.tabel`, `.r` | `--stapel` (wordt kaartjes onder 640 px) | Getallen rechts, kop plakt |
| Leeg, laden, fout | `.leeg`, `__ico`; `.skelet`; `.foutvak`; `.tipvak` | | Zie §4 |
| Schil | `.app`, `.zijbalk`, `.hud`, `.doelstrook`, `.tabbalk`, `.paginakop`, `.sectie` | | Eén keer gebouwd in `klik/src/ui/schil.js` |

Css-volgorde in de bundel: `00-fonts.css`, `01-tokens.css`, `10-componenten.css`, `20-schil.css` (uit componenten gehaald),
`30-<plek>.css` per plek (uit `schermen.css`), `40-minigames.css`, `50-casino.css`. Geen `!important` behalve in de
regels voor minder beweging; geen id-selectoren; geen kleuren buiten tokens (test in §11).

---

## 6. De eerste vijf minuten

Doel: na vijf minuten heeft de speler een eigen personage, twee klussen gedaan, een beloning opgehaald en weet hij wat
zijn volgende doel is. Geen rondleiding, geen stapel vensters. Uitleg staat op de plek waar je hem nodig hebt, één keer.

| Tijd | Wat de speler ziet | Wat hij doet |
|---|---|---|
| 0:00 | Na registreren meteen de **karaktermaker** als volledig scherm (geen venster over het spel). Stappen uit ontwerp 06 §6.3, met bovenaan een balk "1 van 5" en onderin "Willekeurig" en "Volgende". Telefoon: personage boven (40% van de hoogte), keuzes eronder; computer: personage links, keuzes rechts | kiest uiterlijk, naam, achtergrond (met voor- en nadeel), geluid aan of uit |
| 1:30 | Laatste stap "Zo zien anderen je": personage in het straatbeeld, knop **"De straat op"** | één tik |
| 1:40 | Startscherm, met één verschil: de kaart "Doe een klus" is groter, met de zin "Ome Joop heeft een klusje voor je." en de makkelijkste klus (Zakkenrollen op de Dam). De rest van Start staat al op zijn plek maar is nog leeg en stil | tikt "Doe deze klus" |
| 1:50 | Het klusblad, met een extra regel bovenaan in een `.tipvak`: "Speel het spel voor een betere kans. Lukt het niet, dan is het geen ramp: je krijgt alleen een boete." | "Start het spel" |
| 2:00 | Minigame met uitleg in één zin en een plaatje | speelt 8-20 s |
| 2:20 | Uitslag in het blad: buit telt op, het bedrag in de HUD telt mee, XP-ring om het portret loopt een stuk. Eén keer een regel onder de uitslag: "Bovenin zie je altijd je geld, je energie en je doel." De HUD licht 1 s op | "Volgende klus" |
| 3:00 | Tweede klus naar keuze (lijst "Kan nu" met drie klussen); bij de eerste mislukking één tip over hitte en sterren | |
| 4:00 | Promotie naar Straatschoffie (dag 1 is snel, 01 §3): het grote moment, met wat er nu open is ("Training en de kliniek") | "Verder" |
| 4:20 | Startscherm toont "Klaar voor je: startgeld ophalen" en het doel "Start je eerste training" | haalt op, begint training |
| 5:00 | Speler weet: klus, HUD, doel, ophalen | |

Daarna verschijnt nieuwe uitleg alleen als iets voor het eerst open gaat: een `.tipvak` bovenaan dat onderdeel, met "Begrepen"
om hem weg te halen (onthouden in de spelstand, `S.uitleg[id] = 1`). Hooguit één tip per scherm. Wie wil, vindt alle tips
terug in Jij → Instellingen → "Uitleg opnieuw tonen".

Bestaande spelers bestaan niet na de reset (koers 2.6). De karaktermaker opent daarna alleen nog via "Uiterlijk aanpassen".

---

## 7. Teksten in de interface

Toon en vaste termen volgen ontwerp 08 §6 (de stijlgids). Aanvullend voor de interface:

| Plek | Regel | Voorbeeld |
|---|---|---|
| Knop | werkwoord + wat, het bedrag als dat ertoe doet | "Doe deze klus", "Haal € 1.840 op", "Word High roller" |
| Zelfde actie, zelfde woord | de melding herhaalt het werkwoord van de knop | knop "Ophalen" → melding "Opgehaald: € 1.840" |
| Fout | wat er misging en wat je kunt doen, zonder excuses | "Je hebt 6 energie te weinig. Over 6 minuten kan het." |
| Leeg | uitnodiging, met de goedkoopste eerste stap | "Je hebt nog geen auto. Steel er een in Straat → Auto's." |
| Op slot | wanneer het open gaat | "Vanaf Luitenant" |
| Getal met uitleg | getal eerst, uitleg erachter | "70%. Met het spel 55 tot 85%." |

Niet: hoofdletters als nadruk, uitroeptekens in gewone meldingen, "Succes!", "Oeps", Engelse woorden waar Nederlands kan,
gedachtestreepjes.

---

## 8. Toegankelijkheid

| Eis | Hoe |
|---|---|
| Contrast | AA voor alle tekst en bediening, gemeten per tokenpaar (§2.2) in beide thema's |
| Raakdoelen | minstens 44 × 44 px; kleine knoppen (36) en snelbedragen krijgen een groter raakvlak met `::after`; tussen twee doelen minstens 8 px |
| Toetsenbord | alles bereikbaar met Tab in leesvolgorde; tabs met pijltjes (roving tabindex); bladen en vensters vangen de focus, Esc sluit, focus terug naar de opener; sneltoetsen 1-5 voor de hoofdplekken en `/` voor zoeken, uit te zetten in Instellingen |
| Focus | `:focus-visible` met een ring van 2 px `--messing-licht` om een rand van 2 px `--bg` (`--focus`), zichtbaar op elke ondergrond; nooit `outline: none` zonder vervanging |
| Schermlezer | één `h1` per scherm; HUD-vakken met een `aria-label` in woorden ("Energie 112 van 156, vol over 44 minuten"); meters met `role="meter"` en `aria-valuenow`; uitslagen in `aria-live="polite"`; grafieken met een beschrijving in woorden |
| Minder beweging | `prefers-reduced-motion` en een eigen schakelaar; alle duren naar 0, geen pulsen, geen tellende bedragen |
| Tekstgrootte | Instellingen → "Grote tekst" (`data-tekst="groot"`): schaal 13 / 15 / 17 / 20; alle maten in tokens, dus alles schuift mee; inzoomen tot 200% zonder horizontaal scrollen op 1280 px |
| Kleur niet alleen | elk kleurverschil heeft ook een icoon of woord (plus en min, sterren met tekst, zeldzaamheid met naam) |
| Tijd | geen tijdslimiet in de interface zelf; minigames met tijd hebben een "Rustig"-stand met 1,5 × zo ruime vensters (ontwerp 04) zonder beloningsverschil voor het klusresultaat boven "Goed" |
| Taal | `lang="nl"`; getallen in Nederlandse notatie, ook voor schermlezers |

---

## 9. Eén familie: Pixelstad en website

### 9.1 HUD van de Pixelstad (details in ontwerp 05 §10)

- Leest dezelfde `tokens.css` en `iconen.svg`. Op het 3D-beeld krijgen HUD-vlakken `--bg-diep` op 88% met de bovenrand van
  `--rand-licht`, geen `backdrop-filter` (prestaties).
- Zelfde vakken als het klikspel: portret met rangring, contant en bank, energie, sterren (dezelfde `.sterren`), bel.
  Linksboven, hooguit 30% van de breedte op de telefoon, namen nooit afgekapt (naam en rang alleen in de telefoon-app).
- De opdrachtregel onderin is de doelstrook van het klikspel (`.doelstrook`, zelfde vorm, met afstand in plaats van XP).
- Meldingen: dezelfde `.melding` en dezelfde wachtrij-regels (twee tegelijk, telefoon één), plek volgens 05 §10.2.
- Panelen in gebouwen (bank, kleding, notaris) zijn `.blad` uit deze bibliotheek: computer rechts 440 px, telefoon onderblad.
  Wat erin staat is hetzelfde scherm als in het klikspel (§4.4, §4.7), zodat een speler het herkent.
- Knoppen in de stad (stick, actie, telefoon) zijn rond, 56-72 px, `--vlak` met een messing rand voor de actieknop; het
  label van de actie in Schibsted 600, zinsletter ("Praat", "Open", "Pak").
- De telefoon-app in de stad gebruikt `.lijst` en `.rij` en de tabs; het is visueel een klikspelscherm in een telefoonrand.

### 9.2 Website (details in ontwerp 08 §3)

- Zelfde `tokens.css` (de site kiest het thema "Nacht" vast), zelfde letters, zelfde `iconen.svg`. Ontwerp 08 kiest per tab
  een kleur en een icoon; in dit palet worden dat:

| Tab | Icoon | Kleur | Contrast op `--bg` |
|---|---|---|---|
| Spel | `start` (gevel) | `#E9B949` messing | 10,0 |
| Pixelstad | `stad` | `#5CC8B0` | 9,0 |
| Verhaal | `boek` | `#F07A6A` | 6,7 |
| Misdaden | `koevoet` | `#F39A4B` | 8,3 |
| Casino | `fiche` | `#62CC94` | 9,2 |
| Families | `familie` (zegelring komt erbij) | `#B3A3F0` | 8,2 |
| Lidmaatschap | `kroon` (drie bekers S, M, L komen erbij) | `#E7C873` goud | 11,2 |
| Hulp | `info` | `#86BFE8` | 9,3 |

- De tabkleur kleurt alleen de streep onder de tab, het icoon en de bannerrand; knoppen blijven messing (één actiekleur).
- Banners gebruiken het straatbeeld (§2.5) met een eigen plek per tab en een gemaakt personage, tekst links op een donker
  verloop, zoals op Start. De lidmaatschapspagina is dezelfde menukaart als §4.9, met dezelfde css.
- Knoppen, kaarten, chips en de uitklapper zijn dezelfde klassen; de site laadt `tokens.css` en `componenten.css` en heeft
  daarnaast alleen `site.css` voor kop, tabbalk, banner en voet.

---

## 10. Wat er verdwijnt

`style.css` en de 25 andere stylesheets in hun huidige vorm, `fitText`, de rechterkolom op de computer, de rondleiding
(`tour.js`) en het beginnersdossier, JetBrains Mono, Big Shoulders Text, de korrelruis over het hele scherm
(`body::after`), het rasterpatroon op de achtergrond, `clip-path`-hoeken, hoofdletterlabels, `backdrop-filter` in de schil,
losse kleuren per pagina (`--sec-rgb`), het "Meer"-menu met zoeken (vervangen door vijf plekken plus `/` voor zoeken).

---

## 11. Prototype

`docs/revamp/ontwerp/proto/`:

| Bestand | Wat |
|---|---|
| `tokens.css` | alle tokens, Nacht en Dag, dagdelen, tekstgrootte, minder beweging, `@font-face` |
| `componenten.css` | de bibliotheek uit §5 plus de schil |
| `schermen.css` | indeling per scherm |
| `iconen.svg` | 63 iconen |
| `beeld.svg`, `maakbeeld.js` | gevels en kledingvoorwerpen; `node maakbeeld.js beeld.svg` maakt hem opnieuw |
| `persoon.js` | de tekenaar van ontwerp 06 (ongewijzigd) en de prototype-speler Kees |
| `proto.js` | bouwt zijbalk, HUD en tabbalk, regelt bladen, tabs en `?thema=dag` |
| `start.html`, `misdaden.html`, `bank.html`, `karakter.html`, `casino.html`, `lidmaatschap.html`, `index.html` | de schermen |
| `fonts/` | Bitter (nieuw, met OFL), Schibsted 400 en 600, Big Shoulders Display 900 |
| `maak-shots.js`, `controle-contrast.js` | schermafbeeldingen met controle op horizontaal scrollen; contrastmeting |
| `shots/` | elk scherm op 390 (beeld en hele pagina) en 1440 px, plus Dag-varianten en open bladen |

Bekijken: `cd docs/revamp/ontwerp/proto && python3 -m http.server 3199`, dan `http://127.0.0.1:3199/`.
`?open=klus` (misdaden), `?open=overboeken` (bank), `?open=postvak` (elke pagina) en `?melding=1` (Start) openen de
bladen en de melding. Alle schermen zijn op 390 en 1440 px nagekeken: geen horizontaal scrollen, geen overlappende tekst.

---

## Raakvlakken

| Ontwerp | Ik lever | Ik heb nodig |
|---|---|---|
| 01 spel en economie | schermen voor elke regel; `volgendDoel()`-vorm (§3.4); uitslagwoorden in het klusblad | rangnamen, `LID`, timers en bedragen als data; per klus een plekbeeld-id; tekst per gevolg bij mislukken |
| 02 techniek | css-bestanden en volgorde (§5), klassen, de schil als vakken (HUD, doel, bel en tellers zijn `{klok:true}`-vakken), `OW.meld`-vorm, adressen | `OW.vak`, `OW.lijst`, router, `S.uitleg`, `prefers`-instellingen in de spelstand, preload van Bitter en Schibsted 400 |
| 04 stad-engine en 05 stad | HUD-regels en onderdelen (§9.1), panelen als `.blad`, dezelfde sterren en meldingen | plek van HUD-vlakken, de telefoon-app in dezelfde lijsten, geen eigen stijl per stadsscherm |
| 06 personage en kleding | paspop, kast en effectenpaneel; maker als volledig scherm in vijf stappen | `persoon.js` met `beeld: 'heel'|'buste'|'stuk'`, plafonds per effect als data, kledingbeelden per stuk |
| 04 minigames en 07 casino | spelscherm-indeling, knopmaten, uitslag in het klusblad, lobby | per spel een uitleg van één zin en een plaatje, terugbetaling en schommeling uit `casino-data.js` |
| 08 website | tokens, letters, iconen, menukaart, banners met straatbeeld, tabkleuren in dit palet (§9.2) | eindredactie van alle teksten in §4, §6 en §7 |

---

## Bouwvolgorde

1. **Fundament** (0,5 dag): `public/fonts/bitter-latin-600-800.woff2` + `OFL-bitter.txt`; `klik/src/css/00-fonts.css`,
   `01-tokens.css` (uit `proto/tokens.css`), `10-componenten.css` (uit `proto/componenten.css` zonder schil); sprite
   `klik/src/ui/iconen.svg` (de bundel zet hem inline). Test: contrast en "geen losse kleuren".
2. **Schil** (2 dagen): `klik/src/ui/schil.js` (zijbalk, HUD, doelstrook, tabbalk, bel, postvak, meldingen) met
   `20-schil.css`; `klik/src/kern/doel.js`; router-adressen uit §3.1.
3. **Start en Klussen** (2 dagen): `klik/src/paginas/start.js`, `straat-klussen.js` met klusblad en uitslag;
   `30-start.css`, `30-straat.css`; plekbeelden via `maakbeeld.js` uitgebreid (`klik/src/ui/beeld.svg`).
4. **Eerste vijf minuten** (1 dag): maker als volledig scherm (met 06), tips `S.uitleg`, promotiemoment.
5. **Geld** (2 dagen): `geld-bank.js` (grafiek in `klik/src/ui/grafiek.js`), `geld-bezit.js`, `geld-witwassen.js`,
   `geld-stromen.js`; `30-geld.css`.
6. **Jij** (2 dagen): `jij-kleding.js`, `jij-conditie.js`, `jij-familie.js`, `jij-ranglijst.js`, `jij-lid.js`,
   `jij-instellingen.js`; `30-jij.css`.
7. **Casino-lobby en spelscherm-kader** (1 dag, de spellen zelf bij 07): `casino-lobby.js`, `50-casino.css`.
8. **Overige Straat-onderdelen, Cel en Gezocht** (2 dagen).
9. **Website en stad-HUD** overzetten op tokens en componenten (bij 08 en 05).
10. **Afwerking**: geluid (`public/audio/ui/`), minder beweging, grote tekst, toetsenbord, schermlezer.

---

## Hoe we testen dat het af is

1. `node controle-contrast.js tokens.css` geeft voor alle paren in §2.2 minstens 4,5 (tekst) of 3,0 (randen), Nacht en Dag.
2. Een test zoekt in `klik/src/css/*` naar kleurwaarden buiten `01-tokens.css` (hex, `rgb(`, `hsl(`) en faalt bij een treffer
   (uitzondering: illustratie-svg's).
3. Playwright opent elk adres uit §3.1 op 390 × 844 en 1440 × 900 in beide thema's: `scrollWidth === innerWidth`, geen
   element buiten beeld behalve in `.tabs` en `.tabel-wrap`, geen tekst die een ander tekstelement overlapt (doorsnede van
   `getBoundingClientRect` van bladelementen), geen consolefouten. Schermafbeeldingen gaan naar `tests/ui/shots/` en worden
   bij elke versie naast de vorige gezet.
4. Elk klikbaar element is minstens 44 × 44 px (gemeten inclusief `::after`-raakvlak), behalve tekstlinks in lopende tekst.
5. Toetsenbordtest: van Start met alleen Tab, Enter en Esc een klus doen, een deposito vastzetten en een kledingstuk
   aantrekken; de focusring is bij elke stap zichtbaar (pixelcontrole rond het actieve element).
6. axe-core (lokaal gebundeld) op elk scherm: 0 fouten van niveau "serious" of "critical".
7. Met `prefers-reduced-motion` duurt geen enkele animatie langer dan 1 ms (`getAnimations()`).
8. Met "Grote tekst" en 200% zoom op 1280 px: geen horizontaal scrollen, HUD past op één rij (anders valt bank weg, niet
   energie of sterren).
9. Eerste vijf minuten met een nieuw account in Playwright: maker → twee klussen → promotie → training, zonder één venster
   dat informatie toont (alleen bladen en het promotiescherm), binnen 5 minuten speeltijd voor een speler die alles leest.
10. Op de telefoon (4× CPU-vertraging) reageert een tik op een tab of rij binnen 100 ms zichtbaar (INP), en blijft het
    tekenen van de HUD per kloktik onder 2 ms.
11. Een lezer van ontwerp 08 loopt alle teksten in §4, §6 en §7 na; geen gedachtestreepjes, geen hoofdletterlabels.

---

## Vragen voor de eigenaar

1. **Licht thema**: willen we "Dag" bij de lancering aanbieden (het kost vooral testwerk), of beginnen we alleen met Nacht?
   Mijn advies: wel aanbieden, standaard Nacht.
2. **Letter**: Bitter voor koppen geeft het spel een warme, Nederlandse uitstraling in plaats van de huidige smalle
   blokletter. Akkoord, of wil je de oude Big Shoulders terug in koppen?
3. **Geluid**: standaard uit bij de eerste start (mijn advies, mensen spelen op het werk en in de trein), of aan?

---

## Bezwaar tegen de koers

Geen bezwaar. Eén kanttekening bij koers 3.5 en ontwerp 01 §13: de kaart High roller werkt alleen als het verschil met VIP
in één zin te zeggen is. "Voor € 2 per maand meer" staat daarom op de kaart zelf; als de prijzen veranderen, moet die zin
uit `LID` komen en niet met de hand geschreven worden.
