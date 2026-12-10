# 08 · Specialist landingspagina's: startpagina en tabs

Advies voor ontwerp 08 (`08-website-teksten.md`, verder "concept"). Bekeken: inventaris 08, `03-ui-ux.md` §2 en §9.2,
`public/js/lp-views.js`, de schermen in `/tmp/claude-0/lp-shots` (pc-home, pc-misdaden, pc-lidmaatschap) en het prototype
(`proto/shots/start-1440.png`, `lidmaatschap-390.png`). Maten: telefoon 390 × 844 (zichtbaar in Safari ±390 × 660 tot 750),
computer 1440 × 900.

## 1. Wat de beste praktijk is

1. **De eerste seconden gaan over drie vragen: wat is dit, is het voor mij, wat moet ik doen.** Bezoekers vormen hun
   oordeel over de vormgeving vrijwel direct, maar het *doel* van een site herkennen ze pas beter na 5 tot 10 seconden, en
   bij een drukke pagina slechter. Dus: weinig elementen boven de vouw, de soort site in gewone woorden.
   [Five-Second Testing (Smashing, 2023)](https://smashingmagazine.com/2023/12/five-second-testing-case-study)
2. **Eén duidelijke knop die zegt wat er gebeurt.** "Get started" trekt klikken maar breekt vertrouwen als er iets anders
   achter zit; noem de stap en toon prijzen vooraf. [NN/g: "Get Started" Stops Users](https://nngroup.com/articles/get-started/)
   Voor gratis spellen werkt "Play for free" beter dan "Submit" of "Download", en minder formuliervelden gaven een
   stijging in conversie met dubbele cijfers. [Game Developer: high converting landing pages for F2P](https://gamedeveloper.com/business/learn-ten-techniques-to-creating-high-converting-landing-pages-for-free-to-play-mmo-games)
3. **Laat het echte spel zien.** Steam eist dat schermafdrukken alleen gameplay tonen: geen conceptkunst, geen
   voorgerenderde filmbeelden, geen tekst of prijzen erin. Sleutelbeeld (capsule) mag getekend zijn, maar moet iets over de
   gameplay zeggen. [Steamworks: Graphical Assets](https://partner.steamgames.com/doc/store/assets/standard)
4. **Laat spelers eerst snappen wat het spel is, vraag dan pas gegevens.** Registratie vóór begrip verhoogt aanmeldingen
   maar kost spelers die blijven; als registreren moet, maak het licht.
   [Enclave Games: Do not ask players to register before they understand the game](https://enclavegames.com/p/ask-players-register.html),
   [UI-Patterns: Lazy Registration](https://ui-patterns.com/patterns/LazyRegistration)
5. **Zichtbare navigatie bij weinig onderdelen; schuivende tabbalk verbergt de rest.** Vier tot vijf punten passen
   zichtbaar; een schuivende rij werkt (Google Play) maar wat buiten beeld valt, wordt gemist.
   [NN/g: Mobile Navigation Patterns](https://www.nngroup.com/articles/mobile-navigation-patterns/)
6. **Vertrouwen komt uit vier dingen**: verzorgde vormgeving zonder fouten, alles vooraf vertellen (prijs, regels),
   volledige en actuele inhoud, en verbinding met de rest van het web.
   [NN/g: Trustworthiness in Web Design](https://nngroup.com/articles/trustworthy-design/)
7. **Nepreviews zijn in Nederland altijd verboden** (sinds 28 mei 2022). Wie echte reviews toont, moet zeggen hoe hij
   controleert dat ze echt zijn. [ACM: strengere regels voor online verkopers](https://www.acm.nl/nl/publicaties/acm-strengere-regels-voor-online-verkopers)
8. **Laadtijd: LCP ≤ 2,5 s.** Het bannerbeeld staat in de HTML, krijgt `fetchpriority="high"`, nooit `loading="lazy"`,
   in AVIF of WebP; hooguit één of twee beelden met hoge prioriteit.
   [web.dev: Optimize LCP](https://web.dev/articles/optimize-lcp)

## 2. Toets

**Huidige site (goed):** server rendert `/` en `/lidmaatschap`; getallen uit de code; clips met `preload="none"` en poster;
fonts zelf gehost; de knop heet al "Speel gratis"; het blok "Wat je wel en niet krijgt" (pc-home onderaan) is eerlijk en
wekt vertrouwen zonder grote woorden; geen nepcijfers of nepquotes gevonden.

**Huidige site (fout of zwak):**
- `/` is 10.986 px hoog met elf secties (pc-home): het doel zakt weg, en de stijl (hoofdletters, Big Shoulders, oranje,
  monospace-labels) is precies wat 03 §2.1 schrapt. Site en spel lijken straks niet meer op elkaar.
- Bovenaan de hero staat een getekende skyline met isometrische kamertjes: illustratie, geen spel. Wie het klikspel opent,
  ziet iets heel anders. De echte spelbeelden (clips) staan pas op ±2.700 px.
- "Probeer het zelf" (`lp-views.js:257`) belooft oefenen, maar opent het registratievenster. Een link is een belofte.
- Vier cijfers in de feitenrij zijn goed, maar "90 auto's" zegt een nieuwe speler niets.

**Concept, goed:**
- §1.1 tabs als echte adressen, zonder script: deelbaar, vindbaar, snel. §1.3 korte voorpagina. §1.4 één vast sjabloon per tab.
- §3.2 geen hamburger voor de tabs, actieve tab in beeld geschoven, 44 px doelen. §3.4 vaste blokken met `<details>`.
- §3.3 en §7.2 beelden en deelafbeeldingen uit het spel via `lp-build.js` en `lp-rec.js`, met `?v=<appversie>`.
- Budget (§Testen 5) ≤ 300 KB voor `/`, ≤ 400 KB per tab. Casino: spelgeld en 18+ bovenaan, niet in de kleine letters.

**Concept, fout of zwak:**
1. **§3.1 kleuren en knoppen** botsen met 03 §9.2: andere hexwaarden en "knop in tabkleur". Neem 03 over: tabkleur alleen
   voor streep, icoon en bannerrand; elke hoofdknop messing.
2. **§3.3 banner 4:5 op de telefoon** (390 × 488) duwt de knop onder de vouw: kop 56 + tabbalk 56 + beeld 488 + kop en
   tekst ±150 = knop op ±750 px. Op een iPhone zonder scrollen niet te zien. Zie §3.3 hieronder: 3:2.
3. **§4.1 banner voorpagina toont de Pixelstad**, die alleen voor leden is. Het eerste beeld belooft dan iets wat een
   gratis speler niet krijgt. Toon het klikspel (het straatbeeld van Start met eigen personage, `start-1440.png`) en de
   Pixelstad als tweede, kleiner beeld met het label "VIP en High roller".
4. **§4.1 kop "Van {rang_eerste} tot {rang_laatste}"**: mooi, maar "Rookie" en "Peetvader" zeggen in vijf seconden niet
   wat dit is. De eerste zin moet het zeggen: "Een Nederlands maffiaspel in je browser. Gratis." (Zie §3.2.)
5. **§4.1 geen blok met echte schermen** op de voorpagina; het "bewijs" zit alleen in de tabs. En het wel/niet-blok
   verdwijnt, terwijl dat het beste vertrouwensblok van de oude site is.
6. **§4.1 acht tegels** herhalen de tabbalk één op één. Op 390 zijn dat vier rijen zonder nieuwe informatie.
7. **§4.1 feitenrij met casinospellen** zet gokken in het eerste scherm van een 16+-site. Vervang door minigames.
8. **§4.3 Pixelstad: hoofdknop "Bekijk het lidmaatschap"** stuurt iemand zonder account naar prijzen. De weg is: gratis
   account, dan pas lid worden. Hoofdknop "Speel gratis", prijs als tweede link.
9. **§4.8 kaarten noemen "{vip_buit}% meer buit"**, §4.9 zegt "wat meer buit". Ontwerp 01 regel 22 zegt: nooit kans of buit.
   Prijzen: concept €4,99 en €7,99, ontwerp 01 en prototype €6,99 en €8,99. De site moet alles uit één `LID` lezen.
10. **§4.4 Verhaal**: banner "Luca op zijn scooter"; in `verhaal-s1.js` fietst hij (10 keer "fiets"). Titels en "Westbuurt"
    nalopen in de verhaalbestanden zelf, niet in de README. De tab beschrijft wat er is; `/verhaal` verandert niet.
11. **§4.13 registratie met vijf velden** (naam, wachtwoord, e-mail, twee vinkjes). Dat is de grootste drempel op de weg
    naar spelen. Zie beslispunt 2.
12. **Geen regel voor de lengte**: geen maximum aantal blokken of schermhoogte per pagina. Zonder grens groeit elke tab
    terug naar de oude lange pagina.

## 3. Aanbevelingen

### 3.1 Vaste kop en tabbalk

| | 390 px | 1440 px |
|---|---|---|
| Kop | 56 px: woordmerk links, "Inloggen" (tekstlink, 44 px doel), knop "Speel gratis" (messing, 40 × 44) | 72 px: woordmerk, acht tabs met icoon links van het woord, rechts "Inloggen" en "Speel gratis" |
| Tabbalk | onder de kop, 56 px, plakt; icoon 20 px boven woord (13,5 px); breedte per tab = woord + 24 px | in de kop; actieve tab 3 px streep in tabkleur |
| Scrollen | kop schuift weg bij omlaag scrollen, komt terug bij omhoog (klein script); zonder script staan beide stil | kop plakt, 72 px |
| Meer zien | vervaging van 24 px rechts en de volgende tab half in beeld | n.v.t. |

Bij icoon boven woord is de rij ±650 px breed (Lidmaatschap 110, Hulp 56); op 390 zie je er vijf en een halve. Volgorde
zoals de eigenaar vraagt, maar zet bij het laden de actieve tab met `scrollIntoView({inline:'center'})` in beeld (zonder
script: `scroll-padding` en een anker). Ingelogd: knop wordt "Verder spelen" naar `/game`, "Inloggen" wordt de naam.

### 3.2 Startpagina `/`: blokken in volgorde

Doel van de pagina: in vijf seconden snappen dat het een gratis Nederlands maffiaspel in de browser is, en op "Speel
gratis" kunnen drukken zonder te scrollen. Hooguit 6 schermen op 390 (±4.500 px) en 4 op 1440 (±3.600 px).

| # | Blok | Doel | 390 px | 1440 px |
|---|---|---|---|---|
| 1 | Banner | wat is het, knop | beeld 390 × 260 (3:2), daaronder h1 (2 regels), lede, knop volle breedte 52 px, "Al een account? Inloggen", regel 16+ | straatbeeld volle breedte, 520 px hoog; tekst links op 5/12 op donker verloop (03 §9.2), personage rechts |
| 2 | Zo ziet het eruit | bewijs: het echte spel | schuifrij met drie telefoonschermen (240 × 520, poster, clip pas na tik): Start, een minigame, de karaktermaker | drie schermen naast elkaar, clip speelt in beeld (bestaand gedrag) |
| 3 | Feitenrij | schaal, zonder op te scheppen | 2 × 2 | 4 naast elkaar, direct onder de banner (nog boven de vouw) |
| 4 | Zes tegels | kiezen wat je wil lezen | 2 kolommen, 171 px breed, beeld 3:2 | 3 × 2 |
| 5 | Zo begin je | de drempel laag laten lijken | drie stappen onder elkaar + knop | drie naast elkaar + knop |
| 6 | Menukaart kort | prijs vooraf, geen verrassing | High roller, VIP, Gratis onder elkaar, elk ±120 px | drie kaarten S, M, L (03 §4.9) |
| 7 | Wat we wel en niet doen | vertrouwen | twee lijsten onder elkaar | twee kolommen |
| 8 | Vier vragen + laatste nieuws | twijfel wegnemen, laten zien dat het leeft | uitklappers; één nieuwsbericht met datum | vragen links 8/12, nieuws rechts 4/12 |
| 9 | Slotblok | tweede kans op de knop | "Klaar voor je eerste klus?" + knop | idem |

Banner, tekst (vervangt concept §4.1 eerste blok):

> **Van {rang_eerste} tot {rang_laatste}**
> Een Nederlands maffiaspel in je browser, gratis op je telefoon en je computer. Je begint met {startgeld} onder de Berlagebrug en werkt je met klussen omhoog.
> [Speel gratis]
> 16+ · casino 18+ · alleen spelgeld

Feitenrij: `{aantal_rangen} rangen · {aantal_misdaden} klussen · {aantal_minigames} minigames · {aantal_families} families`.
Tegels: Spel, Misdaden, Pixelstad, Verhaal, Families, Casino (Lidmaatschap en Hulp hebben al blok 6 en 8). Elke tegel een
uitsnede uit de echte banner van die tab, niet een losse tekening.

Blok 7, kort (uit het oude wel/niet-blok, herschreven):

> **Wat je krijgt:** het hele klikspel gratis · je voortgang op onze server, op elk apparaat · niets te downloaden
> **Wat we niet doen:** geen echt geld inzetten of winnen · geen spelgeld te koop · geen reclame en niemand die je volgt

### 3.3 Sjabloon voor elke tab

| # | Blok | Doel | 390 px | 1440 px |
|---|---|---|---|---|
| 1 | Banner | waar ben ik, wat kan ik | beeld 3:2 (390 × 260); h1 28/32; twee zinnen; knop; samen ≤ 620 px vanaf de bovenkant | 21:9, max. 480 px; tekst links 5/12 op verloop; bannerrand onderaan 3 px in tabkleur |
| 2 | Feitenrij of hoofdbeeld | in één blik de kern | 2 × 2 of één clip | 3 tot 4 naast elkaar |
| 3 tot 6 | Uitlegblokken | één onderwerp per blok, kop + 2 tot 4 zinnen + echt beeld | beeld boven tekst | om en om beeld links en rechts, 6/12 + 6/12 |
| 7 | Slotblok | de knop | één zin + knop | idem |

Regels: hooguit zes uitlegblokken; lange lijsten in `<details>`; elk blok heeft een anker (`/spel#rangen`); onder het
slotblok "Verder lezen" met de twee volgende tabs (voorkomt doodlopen); één h1. Rekensom 390: 112 kop/tabbalk (of 56 na
wegschuiven) + 260 beeld + 16 + 64 h1 + 66 lede + 16 + 52 knop = 586 px. De knop staat dus in beeld.

### 3.4 Per tab: volgorde van de blokken (verschillen met het sjabloon)

| Tab | Blokken in volgorde (doel) | 390 px | 1440 px |
|---|---|---|---|
| **Spel** | banner: Start-scherm met eigen personage · speldag en energie samen (hoe lang kan ik spelen) · rangen (waar werk ik naartoe) · wit en zwart geld · personage en kleding · bezit · training · slot | rangenrail schuift horizontaal, actieve rang links; kleding als drie poppen in een schuifrij | rangenrail volle breedte; kleding drie naast elkaar met voordeel en nadeel |
| **Pixelstad** | 1 lidbalk "Voor VIP en High roller" (eerlijk vooraf) · banner: stad van boven · clip 8 s lopen, rijden, eerste persoon · drie stadsdelen · alleen hier · VIP tegenover HR · wat heb je nodig · slot | clip 16:9 volle breedte, eerste frame als poster; stadsdelen onder elkaar | clip 8/12 met de drie camera's als knoppen ernaast 4/12 |
| **Verhaal** | banner: beeld uit een cutscène van `/verhaal` · waar gaat het over · hoofdstukken (eerste "gratis") · hoe het speelt (clip keuze) · slot "Speel hoofdstuk 1 gratis" | portret Luca boven de tekst | portret 4/12, tekst 8/12 |
| **Misdaden** | banner: minigame in actie · feitenrij · je speelt de klus zelf (clips) · alle klussen · als het misgaat · auto's en huurmoorden · slot | clips schuifrij; klussen per rang in `<details>`, Rookie open, rest dicht | clips 4 naast elkaar; klussen als tabel met rangfilter |
| **Casino** | 18+-balk boven de banner · banner: speelzaal · spellen per groep · zo werkt een spel · speel met je hoofd erbij (Loket Kansspel) · slot | tegels 2 kolommen | tegels 4 kolommen |
| **Families** | banner: de lange tafel · alle families (embleem, één zin, rang) · binnenkomen en opklimmen · grote klus · macht (pas als 01 klaar is) · slot | families in `<details>` per zes | 4 × 3 tegels |
| **Lidmaatschap** | smalle kop · menukaart · korte tabel 8 rijen · alle verschillen (dicht) · betalen, opzeggen, bedenktijd · vragen · slot | HR, VIP, Gratis onder elkaar (03 §4.9) | S, M, L naast elkaar, onderkant gelijk |
| **Hulp** | smalle kop met zoekveld · "Je eerste kwartier" · vragen in zes groepen · lukt het niet: contact | zoekveld plakt onder de tabbalk | groepen in een kolom links (3/12) als inhoudsopgave, vragen 9/12 |

### 3.5 Echte beelden tegenover illustraties

| Plek | Soort | Regel |
|---|---|---|
| Banners en tegels | echt spelbeeld, gemaakt door `lp-build.js` met een gemaakt personage | mag bijgesneden en belicht, niet bijgetekend |
| "Zo ziet het eruit", clips | echte opname (`lp-rec.js`), 6 tot 10 s, zonder geluid, geen tekst erin | elk beeld met onderschrift waar het in het spel zit |
| Iconen, bekers S M L, stappen | illustratie uit `iconen.svg` (03 §2.4) | nooit iets wat op een spelscherm lijkt maar het niet is |
| Pixelstad vóór de nieuwe stad af is | huidige stad, met regel "Beeld van de huidige stad, de nieuwe komt bij de lancering" | geen render van iets wat nog niet bestaat |

Een beeld dat niet uit het spel komt, mag er ook niet zo uitzien. `lp-build.js` krijgt per beeld een bronveld (`spel` of
`tekening`) en `site-check.js` weigert een tekening in een banner of tegel.

### 3.6 De knop en de weg naar spelen

- Overal hetzelfde woord: **"Speel gratis"** (uitgelogd), **"Verder spelen"** (ingelogd). Geen "Begin", "Start", "Probeer".
  Lidknoppen "Word VIP" en "Word High roller" alleen op Lidmaatschap en Pixelstad.
- Per scherm één messing knop. Tweede actie is een tekstlink.
- De weg nu: knop → venster → vijf velden → `/game` → karaktermaker → eerste klus. Doel: **twee velden en één vinkje**
  (naam, wachtwoord, "Ik ben 16 of ouder"), onder de knop "Met Account aanmaken ga je akkoord met de voorwaarden en de
  privacyverklaring" (laten nakijken door de jurist). E-mail vragen we in het spel na de eerste klus ("Zet een
  e-mailadres op je account, dan kun je je wachtwoord herstellen") en verplicht bij lid worden.
- Na registreren direct naar de karaktermaker, daarna de eerste klus zonder tussenscherm. Meetdoel lokaal: van klik op de
  knop tot de eerste klus ≤ 60 s en ≤ 4 schermen.
- Elke knop onthoudt waar hij vandaan kwam (`?verder=/verhaal`): "Speel hoofdstuk 1 gratis" gaat na registreren naar
  `/verhaal`, niet naar `/game`.
- Weg met "Probeer het zelf" naar registratie. Wel kan: de bestaande demo van Mines (`landing.js:364`) als voorbeeld van
  een oefenspel op de Casino-pagina, en later één minigame zonder account op Misdaden (beslispunt 3).

### 3.7 Vertrouwen zonder verzonnen cijfers

Wel: getallen uit `feiten()`; echte schermen; prijzen vooraf op de startpagina; "wat we niet doen"; wie de maker is (KvK)
in de voet; nieuws met datum; de spelregels openbaar; geen trackers (de cookiepagina zegt het).
Niet: aantallen spelers, "duizenden spelers", "online nu", sterren, citaten, logo's van pers, "#1 maffiaspel". Ook geen
ranglijst op de site zolang rivalen van het spel erop staan (inv. 01 §9). Echte cijfers (spelers deze week) pas als de
server ze telt, met de datum erbij en dezelfde regel in `site-check.js` als voor andere getallen. Reviews alleen als ze
echt zijn, met bron en een link, en met de uitleg die de ACM eist.

### 3.8 Laadtijd

| | `/` | elke tab |
|---|---|---|
| HTML (gzip) | ≤ 20 KB | ≤ 30 KB (Misdaden met 72 rijen ≤ 40 KB) |
| CSS `tokens` + `componenten` + `site` (gzip) | ≤ 25 KB, één bestand, gebundeld | idem, uit cache |
| Fonts | twee met preload: Bitter 700 en Schibsted 400 (±60 KB); Schibsted 600 zonder preload; Big Shoulders alleen als SVG-woordmerk | idem |
| Bannerbeeld | AVIF, 800 w ≤ 45 KB (telefoon), 1600 w ≤ 120 KB, `fetchpriority="high"`, in de HTML met `srcset` | idem |
| Overige beelden | `loading="lazy"`, ≤ 25 KB per tegel | idem |
| Script | ≤ 10 KB, `defer`, alleen kop, venster, uitklappers, clips | idem |
| Clips | nooit boven de vouw laden; poster ≤ 20 KB | idem |
| LCP | ≤ 2,5 s op een middenklasse telefoon met 4G-vertraging | idem |

Totaal eerste bezoek `/` zonder clips ±220 KB, binnen het budget van het concept. HTML mag kort in de cache
(`max-age=60, stale-while-revalidate=600`, inv. 08 §5.7).

### 3.9 Zelfde stijl als het spel

De site laadt dezelfde `tokens.css`, `componenten.css` en `iconen.svg` als het klikspel en daarnaast alleen `site.css`
(03 §9.2). Thema vast Nacht. Letters Bitter en Schibsted, zinsletter, geen hoofdletterlabels, geen monospace. Banners zijn
het straatbeeld van Start met een eigen plek per tab (03 §2.5): wie op "Speel gratis" drukt, ziet in het spel hetzelfde
beeld terug als in de banner. Dat is het sterkste bewijs dat de site het spel laat zien. `site-check.js` controleert dat
`site.css` geen eigen kleurwaarden heeft buiten de tokens.

## 4. Wat eruit kan en wat moet blijven

**Eruit:** de lange voorpagina met elf secties; de getekende skyline als hero; Big Shoulders in koppen en hoofdletters;
"Probeer het zelf" naar registratie; "90 auto's" in de feitenrij; casinospellen in de feitenrij; acht tegels die de tabbalk
herhalen; de 4:5-banner op de telefoon; de spreidingsgrafiek bovenaan Misdaden (mag in een `<details>`); e-mail als veld
bij registreren.

**Blijven:** "Speel gratis" als enige knoptekst; server-rendering met getallen uit de code; het wel/niet-blok (korter);
de clips met poster en `preload="none"`; "Doodlopende steeg"; de menukaart van 03 §4.9; het 18+-balkje bovenaan Casino;
tabs als eigen adressen; het politiebord in het venster.

## 5. Vijf beslispunten

1. **Eerste beeld op de startpagina: klikspel of Pixelstad.** Advies: klikspel (Start-straatbeeld met personage), de
   Pixelstad als tweede beeld met lidlabel. *Risico als niet:* het eerste beeld belooft wat gratis spelers niet krijgen;
   teleurstelling direct na registreren en een klacht over misleiding.
2. **Registreren met twee velden en één vinkje, e-mail later.** Advies: ja; e-mail vragen na de eerste klus en verplicht
   bij lid worden. *Risico als niet:* vijf velden voor iemand die het spel nog niet heeft gezien; elke extra drempel kost
   aanmeldingen.
3. **Eén minigame zonder account op de site** (Misdaden, "Probeer een slot"). Advies: ja, na de lancering, met het
   minigame-raamwerk van de koers §2.3. *Risico als niet:* de site kan alleen vertellen, niet laten voelen; als wel zonder
   raamwerk: dubbele code.
4. **Telefoonbanner 3:2 in plaats van 4:5, en een maximum aan blokken.** Advies: 3:2, hooguit zes uitlegblokken per tab,
   startpagina ≤ 6 schermen op 390. *Risico als niet:* knop onder de vouw en pagina's die weer uitdijen.
5. **Eén bron voor lidmaatschap en geen buit- of kansvoordeel op de site.** Advies: alle prijzen en voordelen uit `LID`
   (ontwerp 01), kaarten en FAQ zonder "meer buit" zolang 01 dat niet geeft. *Risico als niet:* site, prototype en spel
   noemen drie verschillende prijzen; tegenstrijdige teksten zijn het snelste vertrouwensverlies en bij betaling ook een
   probleem met het consumentenrecht.
