# 07 · Casino, specialist 6: lobby, kaart, uitdagingen, toernooi, statistieken

Gelezen: BRIEF, 00-koers, inventaris 03, ontwerp 07 (§1 tot §7), 03-ui-ux (§2.4, §2.5, §3.2 tot §3.4, §4.6),
`proto/casino.html`, `proto/shots/casino-390*.png` en `casino-1440.png`, `public/js/covers.js`. Uitgangspunt: alleen spelgeld,
niets om echt geld, niets uit te betalen. Toch nemen we de regels van echte gokproducten als ondergrens, omdat jonge en
kwetsbare spelers hier hetzelfde gedrag aanleren.

## 1. Beste praktijk, toegespitst op dit spel

| Bron | Wat bewezen is | Wat wij ermee doen |
|---|---|---|
| [UKGC, RTS 14 Responsible product design](https://www.gamblingcommission.gov.uk/standards/remote-gambling-and-software-technical-standards/rts-14-responsible-product-design) | Niet aansporen tot verlies najagen of doorspelen (14A), geen twee spellen tegelijk (14C), slots minimaal 2,5 s per ronde (14D), geen turbo of slam stop (14E), **niets vieren wat ≤ de inzet teruggeeft** (14F) | 14A, 14C en 14F nemen we letterlijk over. Van 14D/14E houden we een ondergrens van 1,0 s per ronde (§3.7) |
| [UKGC, besluit over autoplay bij slots](https://www.gamblingcommission.gov.uk/manual/online-games-design-and-reverse-withdrawals/summary-of-responses-prohibiting-auto-play-functionality-for-online-slots) | 58% van de autoplay-gebruikers speelt sneller dan bedoeld, 42% verliest het overzicht. Autoplay is verboden | Automatisch draaien voor iedereen gelijk en kort (§3.7), nooit een voordeel van kaart of lidmaatschap |
| [UKGC, beloningsprogramma's voor grote spelers](https://www.gamblingcommission.gov.uk/manual/high-value-customers-industry-guidance/high-value-customers-industry-guidance-high-value-customer-reward-programmes) | Afgeraden: beloningen die samenvallen met zwaar spel of verlies, beloningen voor langer, groter of sneller spelen, **statusladders die je laten doorspelen om een status te halen of te houden** | Kaart zonder verval, punten met een dagplafond, geen geld terug op verlies, geen hogere inzet als beloning voor verlies |
| [UKGC, Gambling promotions to be safer and simpler](https://www.gamblingcommission.gov.uk/news/article/gambling-promotions-to-be-safer-and-simpler) | Sinds 19 januari 2026 verboden: acties die vragen om op twee of meer soorten spel te spelen (meer schade bij gemengd spelen) | Geen beloning voor "alle drie de uitdagingen" over verschillende spellen heen |
| [Scarfe, Stange & Dixon 2020, verlies vermomd als winst](https://pmc.ncbi.nlm.nih.gov/articles/PMC8144080) | Winstgeluid bij een uitkomst onder de inzet laat spelers hun winst overschatten (±7 winsten te hoog op een sessie). Een neutraal of negatief geluid haalt dat weg | Uitkomst ≤ inzet: geen winstgeluid, tekst "€ 40 terug" en niet "Gewonnen". "Raak %" eruit |
| [Review van het bijna-winst-effect (PMC7214505)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7214505) | Het bewijs dat bijna-winst langer spelen veroorzaakt is zwak en wisselend | Toch niet doen: het kost niets en het hoort bij het beeld van een eerlijk casino. Geen expres gemaakte bijna-winsten |
| [Rijksoverheid, 12 juni 2026: kabinet scherpt online kansspelen aan](https://www.rijksoverheid.nl/actueel/nieuws/2026/06/12/kabinet-scherpt-beleid-online-kansspelen-flink-aan) | Bonusverbod en reclameverbod voor online gokken in Nederland | Ons spel is geen kansspel, maar de website maakt geen reclame voor het casino met winstbedragen of "gratis spins" |
| [Gainsbury (SCU), sociale casinospellen en echte gokken](https://www.scu.edu.au/news/2015/research-highlights-risks-of-social-online-gaming-and-transition-to-real-life-gambling.php) | Casinospellen zonder echt geld kunnen bij jongeren en probleemspelers een aanleiding zijn om meer te gokken | 18+-poort uit 07 §7 blijft, eerlijke statistieken, geen glamour rond grote winsten |
| [Level Up or Game Over: dark patterns in mobiele spellen (arXiv 2412.05039)](https://arxiv.org/html/2412.05039v1) | Tijdgebonden dark patterns: verplicht dagelijks terugkomen, dagelijkse beloningen, grinden, angst om iets te missen, competitie | Geen reeksen die breken, uitdagingen die je mag laten liggen, geen aftelklokken |
| [Playtika, hoe slottoernooien werken](https://smdest-cdn.playtika.com/blog/how-do-slot-tournaments-work-the-ultimate-guide-for-beginners-and-enthusiasts) en [TalkAndroid, hoe klassementen scoren](https://www.talkandroid.com/533079-slot-tournaments-and-races-at-crypto-casinos-how-leaderboards-are-scored/) | Eerlijke toernooien geven iedereen **hetzelfde startkapitaal**. Scoren op inzet bevoordeelt grote spelers. Scoren op hoogste vermenigvuldiger bevoordeelt wie de meeste rondes speelt | Toernooi met een vast aantal rondes op toernooifiches (§3.4) |
| [EJAW, lobby-ontwerp zonder opjagen](https://ejaw.net/designing-a-game-lobby-ux-that-converts-without-hype) | Altijd zichtbare rij "laatst gespeeld" om in één tik verder te gaan, heldere filters boven de vouw, details in een infopaneel en niet op de tegel, vooraf laden | Strook "Jouw spellen", filterchips, "i" per tegel, vooraf laden bij aanraken |
| [Hoober, How do users really hold mobile devices](https://www.uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php) | 49% houdt de telefoon met één hand, een derde daarvan links. Gevaarlijke knoppen niet "verstoppen" in een hoek | Hoofdacties midden-onder, menu "⋯" rechtsboven, niets wat geld kost in een hoek |
| [MDN, Document.startViewTransition()](https://developer.mozilla.org/en-US/docs/Web/API/Document/startViewTransition) | Overgang tussen twee toestanden van dezelfde pagina zonder herladen | Tegel groeit uit tot het spelscherm (§3.6) |

## 2. Toets

### 2.1 Concept-ontwerp 07

**Goed**: vaste spelgeldregel in de lobby (§3.1); "Verder spelen" bovenaan; tegels met RTP, volatiliteit en maximale winst;
achterzaal voor gratis spelers als tegel met reden; punten naar verwacht verlies (§3.3), zodat geen spel een goedkope weg naar
een kaart is; geen verval van de kaart; uitdagingen nooit "verlies €…" of "zet €… in" (§3.4); statistieken met jouw RTP naast
de echte (§3.5) en totalen voor altijd; eigen grenzen, pauze en herinnering (§7); "Controleer een ronde".

**Fout of zwak**:
1. **§3.3 kaartgeld is geld terug op verlies.** Wie meer verliest, krijgt meer terug, de dag erna "bij je eerste bezoek": dat is
   een beloning die samenvalt met verlies en een reden om terug te komen en verder te spelen. Het tilt ook de echte RTP op
   (slots tot 98%), terwijl de koers "nooit betere kansen" belooft.
2. **§3.3 kaartK tot ×5** (met lidK ×3 samen ×15): hogere inzet als beloning voor meer verlies. Precies de statusladder die de UKGC afraadt.
3. **§3.3 punten zonder plafond**: één lange avond kan je twee kaarten laten stijgen. Tempo wordt zo "harder spelen".
4. **§3.4 uitdagingen te zeldzaam**: "full house of hoger bij videopoker" is ±1 op 70 handen, "20× in één spin bij Suikerbaron"
   vergelijkbaar. Dat is een opdracht om door te spelen tot het lukt. "Alle drie: nog een kraslot" beloont spelen op drie soorten
   spel (gemengd, zie UKGC).
5. **§3.4 toernooi**: de drie hoogste vermenigvuldigers zonder grens op het aantal rondes. De verwachte score stijgt met elke ronde,
   dus wie het meest speelt wint, en VIP/HR spelen sneller (3×) en langer automatisch (100/250). De eis "10% van je maximuminzet"
   dwingt bovendien om met je saldo in te zetten om mee te doen.
6. **§2.11 rad**: "zeven dagen achter elkaar" is een reeks die breekt: speel-op-afspraak.
7. **§2 "Raak 38,9%"** telt uitkomsten onder de inzet mee als raak: verlies vermomd als winst in de cijfers.
8. **§6 automatisch draaien 50/100/250 per lidmaatschap**: meer volume als betaald voordeel.
9. **§3.1 desktop met linkerkolom van 280 px** naast de zijbalk van 244 px (03 §3.3): twee linkerkolommen, spellen naar rechts gedrukt.
10. Lobby noemt geen "nieuw" of "populair" en geen favorieten.

### 2.2 Prototype `casino.html` en de beelden

| Wat | Waar | Oordeel |
|---|---|---|
| Op 390 px begint het eerste spel pas op ±730 px; boven de vouw alleen kop, "Verder" en kaart | `casino-390.png` | **Fout**: geen spel in één tik. De kop "Casino Royaal" met zin en losse 18+-chip kost 140 px |
| Tegels zijn interfaceicoontjes op een verloop (`#i-rol`, `#i-vis`, `#i-kluis`) | regels 38-61 | **Fout**: geen eigen beeld per spel, terwijl `covers.js` (30 KB) echte illustraties heeft |
| Kluiskraker en Hold'em staan erin, Videopoker ontbreekt | regels 41, 60 | Botst met 07 §1 |
| RTP's: Visdief en Draak 95%, Kluiskraker 94%, Hoogvlieger 96%, Blackjack 99,4%, Hold'em geen | regels 39-60 | Botst met 07 (96 / 96 / 97 / 99,58). Alles uit `casino-data.js` halen |
| Volatiliteitsstreepjes in de html, niet zichtbaar in het beeld | `casino-1440.png` | Tekenfout in de css (`.vol i`) |
| "Baccarat · Alleen High roller" | regel 61 | 07 §6: VIP en High roller |
| "Krasloten € 50, € 500 of € 5.000", "Rad 1 keer per speldag" | regels 48, 51 | Botst met inzetladder en kalenderdag; VIP 2, HR 3 |
| "Speeltijd 18 van 60 min" | regel 30 | Oude kaart-speeltijd; 07 §5.4 schrapte die. Alleen tonen als de speler zelf een tijdgrens zette |
| "Mijnenveld" naast "Mines" in 07 | regel 49 | Kies **Mijnenveld** (Nederlands, BRIEF) en pas 07 aan |
| Geen rad-status, uitdagingen, toernooi, statistieken, achterzaal-tab | hele scherm | Ontbreekt |
| "Netto deze sessie" in rood, kaart met meter | regels 26-31 | Goed, maar hoort klein in de rechterkolom (desktop) of in het menu (telefoon) |

## 3. Aanbevelingen

### 3.1 Lobby op 390 × 844 (bovenin 60 HUD + 44 doelstrook + 44 tabs, onderin 64 tabbalk + veilige rand)

```
148  Spelgeld · 18+ · Echt geld winnen kan hier niet.        ⋯     28 px  (⋯ = Mijn kaart, Statistieken, Grenzen, Pauze)
184  JOUW SPELLEN  [Suikerb.●][Roulette][Mijnenv.][+ alles]    104 px (vier mini-covers 72×72 + naam; ● = bonus loopt)
296  [ Rad: draai gratis ] [ Vandaag 1 van 3 ] [ Toernooi 14e ]  52 px  (drie pillen van 44 px hoog)
356  Alles · Slots · Snel · Tafels · Achterzaal                    44 px  (plakt onder de tabs bij scrollen)
408  ┌ tegel 173×168 ┐ ┌ tegel ┐   cover 173×108 (16:10), naam Bitter 16, regel "96% terug · ●●○"
588  ┌ tegel ┐ ┌ tegel ┐           tussenruimte 12, marge 16
746  (vouw)  daarna de rest, onderaan rijen Mijn kaart · Statistieken · Je grenzen · Pauze nemen
```

- **Eén tik naar je spel**: de strook toont eerst een lopende ronde (oranje stip, tekst "bonus loopt"), dan favorieten
  (hartje op de tegel), dan laatst gespeeld. Tik op een mini-cover opent het spel met jouw laatste inzet. Geen "Verder"-kaart
  van 158 px meer; de lopende bonus staat in dezelfde strook als eerste.
- Zonder doelstrook (die verdwijnt bij scrollen) passen zes tegels boven de vouw. Met: vier tegels plus de strook = 8 spellen.
- **Tegel**: tik = spel openen. Knop "i" (44 × 44, rechtsboven op de cover) = blad Zo werkt het. Lang drukken = favoriet.
  Chip linksboven, hooguit één: "Bonus loopt" > "Nieuw" > "Gratis". Achterzaal voor gratis spelers: tegel met slot en
  "Voor VIP en High roller", tik opent de uitleg, niet de winkel.
- **Kop**: geen grote titel; de tab "Alle spellen" zegt al waar je bent. De spelgeldregel is één regel van 12 px, altijd zichtbaar.

### 3.2 Lobby op 1440 × 900 (zijbalk 244, inhoud tot 1120)

```
68   HUD
136  Tabs: Alle spellen · Mijn kaart · Statistieken · Je grenzen                                       44
188  Spelgeld · 18+ · Echt geld winnen kan hier niet.                       wit € … · zwart € … · Betaal: Automatisch
224  ┌────────── hoofdkolom 800 ──────────────────────────┐  ┌── rechterkolom 304 ──────────┐
     │ Jouw spellen: 6 mini-covers 112×70 + naam      112 │  │ Mijn kaart: Zilver, 420/600   │
     │ Alles · Slots · Snel · Tafels · Achterzaal      52 │  │ Vandaag: rad + 3 uitdagingen  │
     │ raster 4 breed: tegel 188, cover 188×118, +56 tekst │  │   met balkje en beloning      │
     │ rij 1 (392-566), rij 2 (582-756), rij 3 (772-946)   │  │ Toernooi: Visdief, 14e van    │
     └─────────────────────────────────────────────────────┘  │   212, top 5, "tot zo 22:00"  │
                                                              │ Deze sessie: −€ 1.250, 18 min │
                                                              └───────────────────────────────┘
```

Rechterkolom in plaats van links: links staat de zijbalk al, en spellen zijn de hoofdtaak (lezen begint links).
Klik op "i" opent het paneel van 400 px uit 03 §3.3 rechts, over de rechterkolom heen. Hover op een tegel: lichte lift
(`--schaduw-2`), geen bewegend beeld. Tussen 640 en 1023 px: telefoonindeling met drie kolommen.

### 3.3 Nieuw, populair en favorieten

- **Nieuw**: `nieuwTot` per spel in `casino-data.js`, 21 dagen na het verschijnen. Bij de lancering krijgen Hoogvlieger (nieuw spel),
  Krasloten, Videopoker, Baccarat en het rad het label, omdat terugkerende spelers ze nog niet kennen.
- **Populair**: volgorde in "Alles" = aantal verschillende spelers per spel in de laatste 7 dagen, één keer per dag berekend.
  Label "Veel gespeeld" op de top 3. **Niet**: live tellers ("312 spelers nu"), een strook met winsten van anderen, "hot"/"koud".
- Favorieten: hooguit 6, bewaard op de server in `casino_speler.favorieten JSON`.

### 3.4 Spelkaart (cover) per spel

Elke cover is een SVG van 320 × 200 in de lichtregel van 03 §2.5, gemaakt uit de **symbolen van het spel zelf**, geen icoon:

| Spel | Beeld | Grondtoon |
|---|---|---|
| Suikerbaron | snoeppot met lolly en kauwgomballen uit `zoet-art.js` | roze-paars |
| Visdief | Visdief met hengel boven water, vis met prijskaartje | zeeblauw |
| Gouden Draak | draakkop achter gong, gouden munten | rood-goud |
| Hoogvlieger | vliegtuigje dat opstijgt boven de haven, vermenigvuldiger op de staart | avondblauw |
| Mijnenveld | 5×5-veld schuin, twee open vakjes, één bom | groen |
| Krasloten | half gekraste kaart met muntje | paars |
| Blackjack | aas en boer op groen laken, fiches | laken-groen |
| Roulette | wiel van boven met bal op de 0 | donkerrood |
| Videopoker | vijf kaarten, twee met "Vast" | petrol |
| Baccarat | twee kaartvakken "Speler" en "Bank", schoen | zwart-goud |
| Rad | rad met vakken in de kleuren van het rad | messing |

Naam niet in de tekening (staat eronder, leesbaar en vertaalbaar). Hooguit 8 KB per cover, in de bundel, één keer naar een
`ImageBitmap`/`<img>` gecachet. Dezelfde covers voor website (`/casino`) en spel, zoals `covers.js` nu al doet.

### 3.5 Uitleg en uitbetaaltabel bij elk spel

Blad "Zo werkt het" (telefoon: van onder, max 85% hoog; desktop: paneel 400 px), te openen uit de tegel en uit "⋯" in het spel:
1. Eén zin wat je doet ("Zet in, druk op Uitstappen voordat de motor uitvalt.").
2. Drie stappen met een klein plaatje uit dezelfde symbolen.
3. **Uitbetaaltabel** uit `casino-data.js`, in het spel omgerekend naar je huidige inzet (wissel × / €), de rij van je laatste
   uitslag gemarkeerd. Bij slots ook de bonuskans ("gratis spins gemiddeld 1 op 337 spins").
4. Vaste vier regels: "Terugbetaling 96%: van elke € 100 inzet krijg je op lange termijn gemiddeld € 96 terug. In één sessie
   kan het veel meer of veel minder zijn." · Schommeling laag/middel/hoog met één zin · Maximale winst · Jouw inzet van € … tot € ….
5. Link "Controleer een ronde". Geen "Tip"-knop (07 §2.9).

### 3.6 Van lobby naar spel en tussen spellen, zonder laadscherm

- Lobby, casinokern, `bord.js` en geluid in de hoofdbundel. Per spel een module van hooguit 60 KB.
- **Vooraf laden**: bij openen van de lobby laadt `requestIdleCallback` de modules van de strook "Jouw spellen"; bij
  `pointerdown`/hover van een tegel begint `import()` van dat spel (±100 ms voor de klik af is).
- **Overgang**: `document.startViewTransition()`; cover en spelkop delen `view-transition-name: spel-<id>`, de cover groeit in
  200 ms (`--d-mid`) uit tot de achtergrond van het speelveld. `prefers-reduced-motion`: gewoon wisselen, geen beweging.
- Het speelveld staat er meteen met de laatste toestand uit `GET /api/casino/open` (in de lobby al opgehaald) en de inzet die
  je in dat spel het laatst gebruikte. De spriteatlas wordt tijdens de overgang gemaakt.
- **Budget**: tik tot bruikbaar spel ≤ 300 ms met module in de cache, ≤ 1 s koud op 4G. Geen draaiend wieltje onder 400 ms;
  daarboven een skelet van het bord in de kleuren van de cover, nooit een vol scherm "Laden…".
- **Ander spel** in "⋯" van de spelkop opent een blad met dezelfde strook en het raster in klein; wisselen gaat direct, zonder
  terug naar de lobby. Een lopende ronde blijft op de server staan (07 §4.4). Terugknop = lobby op dezelfde scrollplek.
  Twee spellen tegelijk in beeld kan niet (RTS 14C).

### 3.7 Mijn kaart (loyaliteit): gemak en uiterlijk, geen kansen, geen geld

**Punten**: 1 punt per 0,01 U verwacht verlies (formule 07 §3.3 blijft), **hooguit 30 per dag uit spelen**. Daarnaast 20 per
voltooide uitdaging (max 60) en 15 voor een uitgespeeld toernooi. Geen punten voor het rad. Een rustige speler haalt ±70 per dag.

| Kaart | Punten | Dagen bij ±70/dag | Wat je krijgt |
|---|---|---|---|
| Basis | 0 | 0 | alle spellen, favorieten, statistieken, geschiedenis (07 §6) |
| Brons | 150 | 2 | eigen snelinzetten: drie vaste bedragen per spel in de balk |
| Zilver | 600 | 9 | intro's van bonussen overslaan (niet de uitslag), kleur van het laken kiezen |
| Goud | 1.800 | 26 | limietfactor kaartK 1,5, geschiedenis twee keer zo lang |
| Platina | 4.000 | 57 | kaartK 2, eigen fiches |
| Zwart | 8.000 | 115 | zwarte kaart met je naam, titel naast je naam in klassementen |

- **Kaartgeld schrappen** (07 §3.3 en §5.2). Het casino blijft daarmee een iets betere geldput; de economie wint.
- kaartK hooguit 2 (was 5). De inzet groeit vooral met je rang via U(r).
- Geen verval, geen "nog 40 punten voor Goud!" na een verloren ronde, geen melding over de kaart tijdens een spel. Stijgen
  meld je één keer in de lobby, met `--e-veer`.
- **Tempo voor iedereen gelijk**: 1× en 2× voor iedereen, 3× voor VIP/HR mag (koers 3.5), maar elke ronde duurt minstens
  1,0 s van druk tot uitslag, ook bij 3× en "bonus overslaan". Automatisch draaien: voor iedereen tot 25 rondes, met stopgrens,
  stopt bij elke bonus en elke winst boven 20×. Lidmaatschap geeft geen langere reeks.

### 3.8 Uitdagingen van de dag

- Drie per dag uit een lijst van ±30, voor iedereen gelijk, nieuw om 05:00 (Europe/Amsterdam, gelijk met de speldag van 01).
- **Regels voor de lijst** (gecontroleerd in `casino-sim`): elke uitdaging is in **één spel**; **elke inzet telt, ook de kleinste**;
  verwacht aantal rondes ≤ 25 en kans om binnen 60 rondes klaar te zijn ≥ 90%; nooit een eis op winstbedrag, verlies of inzet.
- Voorbeelden met kans: "Stap 3 keer uit op 2× of hoger bij Hoogvlieger" (p = 0,485 per vlucht, gemiddeld 6,2 vluchten);
  "Open 3 veilige vakjes in één ronde met 3 bommen" (p = 22/25 · 21/24 · 20/23 = 0,670); "Haal 3 keer twee paar of beter bij
  videopoker" (p ≈ 0,24 per hand, gemiddeld 12,5); "Win 5 handen blackjack" (gemiddeld ±11); "Kras 5 loten" (vast 5);
  "Lees de uitleg van Baccarat en speel 3 handen". Weg uit 07: full house of hoger, 20× in één spin.
- Beloning: 20 kaartpunten en een kraslot van 0,02 U per uitdaging. **Geen extra prijs voor alle drie.** Kosten bij
  minimuminzet: 25 × 0,001 U × 4% = 0,001 U verwacht verlies, dus nooit een reden om hoger in te zetten.
- Geen reeks, geen "je mist er een", geen tijd in beeld: alleen "Nieuwe uitdagingen morgen".

### 3.9 Weektoernooi: zelfde kansen voor gratis spelers en leden

- Maandag 05:00 tot zondag 22:00. Spel wisselt per week: Suikerbaron, Hoogvlieger, Visdief, Mijnenveld, Gouden Draak, Videopoker.
- **Iedereen krijgt hetzelfde: 100 toernooirondes** (Hoogvlieger en Mijnenveld 50) **op toernooifiches** met een vaste inzet van
  1 fiche. Geen eigen geld, geen inschrijving, niet bij te kopen, niet meer voor leden. Rondes lopen via dezelfde kern en RNG
  met `soort = 'toernooi'`; ze raken saldo, kaart en dagplafond niet.
- **Score** = alles wat je in je rondes terugkreeg, in fiches (gemiddeld 96 bij een slot). Gelijk: wie de score het eerst had.
  Omdat inzet, saldo, rang, snelheid en lidmaatschap geen verschil maken, is **één klassement** eerlijk; een filter
  "Vrienden" en "Familie" erbij.
- Prijzen in U van je eigen rang, maandag bij je eerste bezoek: 1e 10 U · 2e-3e 5 U · 4e-10e 2 U · beste 10% een kraslot van
  0,05 U · iedereen die alle rondes speelde 15 kaartpunten. Titel een week bij je naam. Totaal per week ±40 U voor de hele server.
- In beeld: "Je staat 14e van 212 · 131 fiches · loopt tot zondag 22:00". Geen tikkende klok, geen "nog 3 plekken tot de prijs".

### 3.10 Statistieken: eerlijk wat je won en verloor

Scherm "Statistieken" (tab op desktop, rij op telefoon). Bovenaan **één getal**: netto casino-uitslag, keuze Vandaag · 7 dagen ·
30 dagen · Altijd (standaard 30 dagen). Rood als negatief, gewone tekstkleur als positief, zonder feestelijke kleur. Eronder:

```
Ingezet € 2.480.000   Terug € 2.355.900   Rondes 1.240   Speeltijd 6 u 40 min
Bij deze inzetten verlies je gemiddeld € 99.200. Jij verloor € 124.100: € 24.900 meer dan gemiddeld (pech).
Gekregen zonder inzet (rad, uitdagingen, toernooi): € 18.000. Dat telt niet mee in je uitslag.
```

Daarna een lijn van je netto per dag (0-lijn zichtbaar, 14 of 90 dagen), en per spel: rondes, ingezet, terug, netto, jouw RTP
naast de echte, "meer dan je inzet terug" in % (niet "raak"), grootste winst klein onderaan. Geschiedenis met "Controleer".
Downloaden als CSV voor iedereen: het zijn de cijfers van de speler zelf.

### 3.11 Achterzaal (VIP en High roller)

Wat erin zit: Baccarat (VIP en HR), Privésalon voor HR (blackjack op drie vakken, kaarten knijpen, eigen laken), later Hold'em
(07 §1). Zelfde RTP, zelfde regels, zelfde kaart. Gratis spelers zien de tab met regels, uitbetaaltabel en RTP van elk spel
en één zin: "Hier speel je dezelfde kansen in een andere zaal. Lidmaatschap verandert niets aan wat je wint." Geen
"Je mist…", geen proefronde, geen aanbieding na verlies.

### 3.12 Wat we weglaten

| Weg | Waarom |
|---|---|
| Winstgeluid, -tekst of -animatie bij uitkomst ≤ inzet; "Raak %" | verlies vermomd als winst (RTS 14F, Dixon) |
| Expres gemaakte bijna-winsten (scatter net boven de lijn, kraskaart met twee hoogste prijzen) | eerlijkheid; server vult willekeurig |
| Aftelklokken, "nog 2 uur", "aanbieding verloopt" | tijdsdruk |
| Reeksen (rad 7 dagen achter elkaar wordt: elke 7e draai een extra kraslot) | speel-op-afspraak |
| Verliesreeksen of "pech" vieren, troostprijs na verlies, kaartgeld | beloning gekoppeld aan verlies |
| Strook met winsten van andere spelers, live spelertellers | sociale druk, alleen winsten zichtbaar |
| "Nog één keer", knop "geld van de bank halen" bij leeg saldo | najagen; tekst: "Je saldo is op. De bank vind je onder Geld." |
| Reclame voor VIP/HR in of na een spel ("met VIP had je…") | koppelt betalen aan winnen |
| Bonus kopen in de lobby of op de tegel | alleen in het spel zelf |

## 4. Wat eruit kan en wat moet blijven

**Eruit**: kaartgeld; kaartK boven 2; punten zonder dagplafond; extra prijs voor alle drie de uitdagingen; toernooi op
vermenigvuldigers met onbeperkt rondes; rad-reeks; automatisch draaien per lidmaatschap; "Raak %"; in het prototype
Kluiskraker, Hold'em, de kop van 140 px, de grote kaart-kaart op telefoon en de icoontegels.
**Blijven**: spelgeldregel en 18+; punten naar verwacht verlies; kaart zonder verval; achterzaal met dezelfde kansen;
statistieken met jouw RTP naast de echte; eigen grenzen, pauze, herinnering; `covers.js` als bron voor de beelden.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Kaartgeld schrappen.** Advies: weg, kaart geeft alleen gemak en uiterlijk (§3.7). Risico als we het houden: een
   beloning voor verlies, RTP's die de lobby niet meer kloppen, en "kom morgen je geld halen" als terugkomhaak.
2. **kaartK maximaal 2 en punten met dagplafond 30.** Advies: ja. Risico: wie het meest verliest mag het hoogst inzetten;
   een avond doorspelen voor een kaart wordt de normale weg.
3. **Toernooi met 100 vaste rondes op fiches, één klassement.** Advies: ja, in plaats van top-3-vermenigvuldigers. Risico:
   veelspelers en leden met 3× en lange autoplay winnen elke week; gratis spelers haken af en voelen het als betalen om te winnen.
4. **Uitdagingen per spel, ≤ 25 rondes verwacht, elke inzet telt, geen alles-bonus.** Advies: ja, met de controle in
   `casino-sim`. Risico: zeldzame doelen worden opdrachten om door te spelen tot het lukt.
5. **Lobby met strook "Jouw spellen" en echte covers boven de vouw, overgang zonder laadscherm.** Advies: prototype
   aanpassen volgens §3.1 tot §3.6 vóór de bouw, getallen uit `casino-data.js`. Risico: op de telefoon eerst twee kaarten
   wegscrollen, tegels die op elkaar lijken, en cijfers in de lobby die niet kloppen met het spel.
