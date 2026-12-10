# 05 · Pixelstad: de wereld en het spel in de stad

Definitief ontwerp van wat er in de nieuwe Pixelstad (`/stad`) staat en wat je er doet. Grondslag: inventaris 07 (helemaal,
met de beelden in `/tmp/claude-0/stad-audit`), 06 (engine), samenvattingen van 01, 02, 04 en 05, de BRIEF en `00-koers.md`.
Kaartschets: `docs/revamp/ontwerp/05-stad-kaart.svg` (1 eenheid = 1 m). Engine, tekenwerk en prestaties staan in het
engine-ontwerp; dit stuk gaat over de inhoud en het spel. Waar ik "klikspel" zeg bedoel ik de regels uit inventaris 01.

**Kern in vijf regels**
1. De stad is het spel, het klikspel is de snelle manier. Alles uit het klikspel heeft in de stad een plek, en de stad heeft
   veel dat het klikspel niet heeft: verhaallijnen, interieurs, voertuigen, wijken, bewoners, geheimen.
2. Altijd één doel in beeld. Wie niets kiest, krijgt een voorstel (verhaal, beste klus voor je energie, iets in de buurt).
3. Gebouwen zijn plekken: elke deur leidt naar binnen. Het klikspelscherm valt nooit meer over de wereld.
4. Elke klus speelt zich af op een plek die bij de naam past en in een vorm die bij de klus past. Goed spelen loont.
5. VIP heeft een volledig spel (44 plekken, 24 verhaalmissies, alle 72 klussen). High roller ziet zichtbaar meer:
   10 eigen plekken, een eigen verhaallijn, 12 eigen klussen, extra voertuigen en gemak.

---

## 1. De kaart

### 1.1 Opbouw

Kaart van **2400 × 1600 m** (19 × 13 chunks van 128 m, zoals het engine-voorstel). Drie stadsdelen die elk een eigen
bouwstijl, kleurpalet, muziek en soort werk hebben, met water als natuurlijke grens. Alle namen zijn verzonnen maar
herkenbaar; geen merken, geen bestaande personen.

| Stadsdeel | Lijkt op | Ligging | Bouw en kleur | Soort werk |
|---|---|---|---|---|
| **Grachtengordel** | Amsterdam | noordwest, x 0-1230, z 0-770 | smalle bakstenen grachtenpanden (6 m breed, 4-5 lagen), trap- en klokgevels, donkerbruin met witte kozijnen, bruggetjes met lantaarns, woonboten | kunst, luxe, casino, nachtleven |
| **Domstad** | Utrecht | noordoost, x 1270-2400, z 0-900, plus Rijnstad tot z 1600 | warme rode en okergele baksteen, middeleeuwse straatjes, werven 4 m onder de straat, de Domtoren als baken, veel fietsen | geld, fraude, studenten, je eigen huis |
| **Maashaven** | Rotterdam | zuidwest, x 0-1660, z 810-1600 | beton, glas en staal, brede boulevards, torens, havenkranen, grijsblauw met geel als steunkleur | smokkel, transport, havenmacht |

### 1.2 Wijken

Veertien wijken plus twee gebieden voor High roller. Maten zijn het rechthoekige kader; de grens volgt straten en water.

| Wijk | Stadsdeel | Kader (m) | Sfeer | Herkenningspunten | Straten en water |
|---|---|---|---|---|---|
| Overkant | Gracht. | 0-1230 × 0-150 | oude werf, kraakpanden, kunstenaars, rauw | loodsen met graffiti, De Kooi, drijvende kraan | kades van 12 m, loodsstraat 10 m; Het IJ (110 m breed) aan de zuidkant |
| De Gordel | Gracht. | 0-700 × 260-770 | grachten, toeristen, rijk en oud | drie halve grachtenringen, Damplein met paleis, Smalle Brug (ophaalbrug), woonboten | grachten 25 m water + kades 4 m + rijbaan 3,5 m eenrichting + stoep 2 m; 34 bruggetjes van 8 m |
| Lichtkwartier | Gracht. | 700-1230 × 260-500 | neon, kroegen, gokhallen, nachtbuurt (16+, niets expliciets) | Centraal Station aan het IJ, pont, Gouden Draak | steegjes van 3-5 m, één gracht, stationsplein 120 × 60 m |
| De Zuidkant | Gracht. | 700-1230 × 500-770 | glazen torens, zakenlui, geld | Casino Royaal, kantoortoren Atrium (90 m), Stadsmuseum | lanen van 20 m met middenberm, plein bij het casino |
| Stationskwartier | Domstad | 1270-1600 × 0-640 | spits, winkels, kantoren, rangeerterrein in het noorden | Domstation met overkapping, winkelcentrum Hoog Kwartier, fietsenstalling | stationsstraat 24 m met busbaan, De Vaart (40 m) aan de westkant |
| Domkwartier | Domstad | 1600-2050 × 120-640 | middeleeuws hart, kerken, terrassen op de werven | Domtoren (90 m), Domplein, Werfgracht met kelders, Onderbank in het oude postkantoor | straten 6-8 m met klinkers, Werfgracht 18 m met werven 5 m breed en 4 m lager, Singel 25 m eromheen |
| Maliekwartier | Domstad | 2050-2400 × 0-900 en 1600-2050 × 0-120 | statige lanen, villa's, universiteit, park | Malielaan met dubbele bomenrij, ziekenhuis Sint-Anna, De Bajes, atletiekbaan | lanen 26 m, park 300 × 120 m |
| Lombok | Domstad | 1270-2050 × 640-900 | volkswijk, markt, eethuisjes, scooters | Café Het Gat, Kanaalmarkt langs De Vaart, Ring-viaduct over de wijk | straten 9 m, markt 180 × 14 m langs de kade |
| Rijnstad | Domstad | 1700-2400 × 900-1060 en 1220-1600 | nieuwbouw, rijtjes, villapark aan het water, bouwplaatsen | villapark Rijnoever, bouwplaats De Kraan (torenkraan 60 m), Rijnstadbrug | woonstraten 12 m, villakavels 30 × 40 m; de Maas scheidt noord en zuid |
| Delfshaven | Maash. | 0-420 × 810-1060 | oud havenstadje, kleine handel, helers | Molen De Hoop, kerkje, smalle haven | haventje 30 m, kades 6 m |
| Blaakhaven | Maash. | 420-1660 × 810-1060 | stadscentrum, breed en modern | Maasboulevard, Markthal (boog), Kubussen, Oude Haven, Maasstation | boulevard 30 m (2×2 rijstroken, tram, fietspad), stoepen 5 m |
| Waalhaven | Maash. | 0-600 × 1220-1600 | containers, kranen, loodsen, douane | 6 containerkranen (50 m), drie havenbekkens, Havenloods 7 | havenwegen 16 m, bekkens 60 m breed en 300 m lang |
| Kop van de Maas | Maash. | 600-1150 × 1220-1600 | torens aan het water, cruiseschip, rijk | Maastoren (140 m, uitkijkpunt), Zwaanbrug, Hotel Holland | kade 20 m, torens 60-120 m |
| De Kaap | Maash. | 1150-1660 × 1220-1600 | oude zeemanswijk op een schiereiland, cafés aan het water | Kaapse haven, Café De Vuurtoren, Maasstadion | straten 10 m, haven 120 × 110 m |
| *Polderveld* (HR) | Domstad | 2000-2400 × 1250-1600 | klein vliegveld met privéterminal | landingsbaan 900 m (deels buiten de kaart), hangars | omheind terrein, eigen spoorhalte |
| *Privéhaven* (HR) | Maash. | 960-1140 × 1222-1292 | jachthaven met slagboom | jacht van de speler, steiger | steigers 3 m |

**Water**: Het IJ (110 m, deining), De Vaart (40 m, recht, scheidt Grachtengordel en Domstad), de Maas (160 m, over de hele
breedte, golfjes), grachten en Singel (25 m, donkergroen), havenbekkens (60 m). Boten varen overal waar water breder is dan 15 m.

### 1.3 Verbindingen

| Soort | Naam | Waar | Wat erover gaat |
|---|---|---|---|
| Snelweg | De Ring | west-oost op z 770-810, dan in een bocht naar het zuiden op x 1660-1700 | 2×2 rijstroken, 30 m breed met berm, 90 km/u; afritten Gordel (x 300), Zuidkant (x 1000), Lombok (1450, 840), Rijnstad-Noord (z 980), Polderveld (z 1400) |
| Brug | Zwaanbrug | x 860 over de Maas | auto, fiets, voet; witte schuine pyloon van 80 m |
| Brug | Rode Brug | x 1380 | auto, fiets, voet |
| Brug | De Hef | x 1520 | spoor plus voetpad; groene hefbrug, gaat soms omhoog voor schepen (90 s dicht) |
| Brug | Ringbrug | x 1680 | snelweg |
| Brug | Rijnstadbrug | x 2150 | auto, fiets, voet |
| Tunnel | Maastunnel | x 250, Delfshaven ↔ Waalhaven | alleen auto's; 600 m, geen ontsnapping zonder auto |
| Tunnel | IJtunnel | x 1150, Lichtkwartier ↔ Overkant | alleen auto's |
| Bruggen over De Vaart | Noordbrug (z 75), Spoorbrug (z 270), Stationsbrug (z 450), Vaartbrug (z 700, alleen fiets en voet), Maasboulevard (z 935) | | |
| Viaducten over De Ring | Gordelweg (x 300), Zuidkantlaan (x 1000) | | auto, fiets, voet |
| Spoor | De Sprinter | Centraal → Domstation → Maasstation → (De Hef) → Polderveld | snelreizen, zie 1.4 |
| Veer | Pont 1 en 2 | Centraal ↔ Overkant (x 650 en x 1050) | gratis, elke 90 s, auto's mogen mee |
| Veer | Waterbus | Blaakhaven ↔ Kop van de Maas ↔ De Kaap | €3, ook de snelle weg om de politie op het water kwijt te raken |

### 1.4 Afstand en snelreizen

Lopen 2,2 m/s, rennen 6 m/s, fiets 7 m/s, auto in de stad 14 m/s, op de Ring 25 m/s. De kaart oversteken kost te voet
±7 minuten en met de auto ±2 minuten. Daarom:
- **Trein** tussen de stations: korte rit met uitzicht (12 s, overslaan kan). VIP €25 per rit, High roller gratis.
- **Taxi** via de telefoon (bestaand tarief €15 + €0,55 per 10 m, `stad-leven.js:96-100`, omgerekend naar de nieuwe maten).
- **Eigen auto** laten brengen naar de dichtstbijzijnde parkeerplek (60 s).
- **Helikoptertaxi** (High roller): tussen vijf landingsplekken (penthouse, Polderveld, Atrium-dak, Maliepark, Waalhaven).
- Tijdens een missie met sterren kan je niet snelreizen.

### 1.5 Schets

Zie `05-stad-kaart.svg` voor de schets op schaal. Grof (één teken ≈ 100 m):

```
x→  0         400        800       1230|1270      1700       2100      2400
z 0 ┌────────── OVERKANT ─────────────┐║┌─STATIONS─┐┌─────────── MALIEKW. ─┐
    │ loodsen · De Kooi · Datacentrum │║│ KWARTIER  │   ┌~~~~ SINGEL ~~~~┐ │
150 ≈≈≈≈≈≈≈≈≈≈≈≈ HET IJ ≈≈ pont ≈≈≈≈≈≈≈║│ rangeer-  │   ~  DOMKWARTIER   ~ │
260 │ DE GORDEL   [CENTRAAL]═spoor═════╬╗ terrein  │   ~ ▲Domtoren      ~ │
    │ ) ) ) grachten    LICHTKWARTIER  ║║ ▣DOMST.★ │   ~ Werfgracht ║   ~ │
500 │ ) ) Damplein      DE ZUIDKANT    ║║ Hoog Kw.  │   └~~~~~~~~~~~~~~~~┘ │
    │                   casino, toren  ║║   LOMBOK · Het Gat · markt      │
770 ═══════════════ DE RING ═══════════╬╬══╗                              │
810 │DELFSH.│ BLAAKHAVEN  Markthal     ║▣MAASST.╚═╗ RIJNSTAD-NOORD villa's│
1060≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈ DE MAAS ≈≈≈≈≈≈≈≈≈≈≈≈║≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈≈
1220│WAALHAVEN│ KOP VAN DE MAAS │ DE KAAP     ║ RIJNSTAD-ZUID  bouwplaats│
    │ ║ ║ ║   │ Maastoren ⚓HR  │ Maasstadion ║          ┌ POLDERVELD HR ┐│
1600└─────────┴─────────────────┴─────────────╨──────────┴────────────────┘
★ = start (Domstation, perron 2)        ║ ═ = De Vaart / spoor / Ring
```

### 1.6 Waar de speler begint

- **Nieuwe speler**: op perron 2 van Domstation (1325, 410), uit de trein. Café Het Gat ligt 320 m verderop in Lombok.
  Het midden van de kaart, zodat elk stadsdeel binnen één treinrit ligt. Zie hoofdstuk 9.
- **Terugkerende speler**: waar hij het laatst veilig was (woning, schuilplaats, of zijn plek buiten als hij niet in een missie
  of achtervolging zat). Eén kaartje "Terwijl je weg was" (zaken uitbetaald, nieuwe dagklussen, berichten), één knop "Verder".
- **Na vrijlating**: voor De Bajes (Maliekwartier). **Na het ziekenhuis**: voor het dichtstbijzijnde ziekenhuis (zie 6.4).

---

## 2. Gebouwen en locaties

Elke deur leidt naar binnen. Drie soorten:
- **B** = echt interieur om rond te lopen, met mensen, een balie of toonbank, en missies die binnen spelen.
- **H** = halinterieur: één ruimte met een balie of toonbank waar een paneel opent (zie 10.4). Je staat binnen, de wereld
  blijft zichtbaar door het raam, je bent veilig voor de politie.
- **–** = buitenplek zonder deur.

Interieurs worden gemaakt uit zeven bouwdozen (zie 12): loket/hal, winkel, café/club, kantoor, woning, loods/kelder, grote zaal.
Openingstijden in speltijd (één speldag = 4 echte uren, bestaand). Een dichte deur zegt waarom ("Open vanaf 20:00",
"Vanaf rang Dief", "Alleen High roller").

### 2.1 Voor VIP en High roller (44)

| # | Locatie | Wijk | Wat je er doet | Binnen | Koppeling met de spelstand |
|---|---|---|---|---|---|
| 1 | Domstation + Hoog Kwartier | Stationskw. | trein, kluisjes (opslag tot 3 dingen), drogist, zakkenrollen in de spits | B | `S.stad.sleutels`, klussen `winkeldief`, `fiets` |
| 2 | Café Het Gat | Lombok | thuisbasis, Ome Joop (lijn A), klussenbord, crew ontmoeten | B | `S.stad.verhaal.A`, bord leest `CRIMES` |
| 3 | Kanaalmarkt | Lombok | heler Rooie Ron, eten (energie), training Vingervlugheid | – | `S.stad.zak`, `RELAX`, training `steal` |
| 4 | Sportschool De Bokszak | Lombok | training Conditie en Uithouding als minigame, sparren | B | `S.skills.conditie/duur` |
| 5 | Buurtsuper Yilmaz | Lombok | boodschappen (gezondheid, energie), achterplaats voor statiegeld | H | klus `flessen` |
| 6 | Apotheek De Gaper | Lombok | verband (gezondheid), na sluitingstijd een klus | B | klus `apotheek` |
| 7 | Onderbank, hoofdkantoor | Domkwartier | storten, opnemen, deposito's en beleggen aan het loket; doel van de grote kraak | B | bank uit ontwerp geld (`act.bk*`), verhaal C6 |
| 8 | Werfkelders | Domkwartier | sluiproutes onder de straat, pokerkelder, verstoppen | B | klus `gokhal`, schuilplaats |
| 9 | Notaris De Sleutel | Domkwartier | panden kopen, verkopen, aktes | H | `act.buyHouse`, `act.bizBuy` |
| 10 | Stadhuis | Domkwartier | vergunningen, aanbestedingen | B | klus `aanbesteding` |
| 11 | Paleis van Justitie | Domkwartier | zittingen bij fraudezaken, de rechter | H | gevolg `fraude` (01 §3), klus `rechter` |
| 12 | Beurs van de Dom | Stationskw. | koersbord, beleggen, Handelsgeest trainen | B | markt van de server, training `handel` |
| 13 | Politiebureau Domstad | Stationskw. | borg, inbeslagname terugvragen (verhoor), agenten omkopen | B | `arrest.js`-verloop, `pbVerhoor` |
| 14 | Garageboxen Zuilen | Stationskw. | box huren als opslag, boxen leeghalen | – | klus `garagebox`, `S.stad.schuil` |
| 15 | De Bajes | Maliekwartier | cel uitzitten, bajeswerk, ontsnappen | B | `S.jail`, `jailjobs`, `jailBreakGame` |
| 16 | Ziekenhuis Sint-Anna | Maliekwartier | herstel, wakker worden na knock-out | H | `S.hp`, kliniekprijs |
| 17 | Universiteit en bibliotheek | Maliekwartier | training Rechtenkennis, studentenflat met fraudecentrale | B | training `rechten`, klussen `telefoon`, `tickets` |
| 18 | Atletiekbaan | Maliekwartier | training Snelheid, straatrace-start | – | training `speed` |
| 19 | Familiehuis | Maliekwartier | zetel van je familie: familiemissies, gesprek, oorlogskaart | B | `S.fam`, families.js |
| 20 | Villapark Rijnoever | Rijnstad | villa's kopen of inbreken | B (villa) | `S.houses`, klus `inbraak` |
| 21 | Bouwplaats De Kraan | Rijnstad | koperkabel, bouwkeet, stroomkast | – | klussen `koper`, `bouwfraude`, `stroom` |
| 22 | Rijnstad woonwijk | Rijnstad | rijtjeshuizen kopen, pakketjes van de stoep, katalysatoren | B (woning) | `S.houses`, klussen `pakket`, `katalysator` |
| 23 | Garage Van der Plaat | Waalhaven | auto's wegzetten, repareren, overspuiten, valse papieren | B | `S.cars`, werkplaats (`stad-autos.js`) |
| 24 | Autokerkhof De Sloop | Waalhaven | slopen, onderdelen, auto's laten verdwijnen | – | heler-bestellingen auto's |
| 25 | Containerterminal | Waalhaven | containers omleiden, kraan bedienen | – | klussen `container`, `rotterdam` |
| 26 | Douanepost | Waalhaven | inspecteurs omkopen, papieren | H | klussen `havenbaas`, `smokkel` |
| 27 | Havenloods 7 | Waalhaven | wit werk: lossen met de heftruck (minigame) | B | klusjes (`werk.js`), wit geld |
| 28 | Truckparking De Poort | Waalhaven | vrachtwagens, chauffeurs, lading | – | klus `vrachtwagen` |
| 29 | Maaswerf | Waalhaven | megajacht in aanbouw, papieren | B (loods) | klus `scheepswerf` |
| 30 | Molen De Hoop | Delfshaven | heler Ome Henk, opslag, verstoppen | B | `S.stad.zak`, schuilplaats |
| 31 | Visboer Ouwe Jaap | Delfshaven | vis verkopen, visboek | H | `S.stad.verz.vis` |
| 32 | Markthal | Blaakhaven | eten en ontspannen, zakkenrollen onder de boog | B | `RELAX`, klus `zakken` (variant) |
| 33 | Elektronicazaak MegaPixel | Blaakhaven | spullen kopen, ramkraak | B | klus `ramkraak` |
| 34 | Onderbank Maasboulevard (filiaal) | Blaakhaven | bankzaken; bankoverval | B | klus `bank` |
| 35 | Hotel Holland & spa | Kop v.d. Maas | spa (herstel, Ademhaling trainen), diner met lobbyisten | B | training `ademhaling`, klus `minister` |
| 36 | Café De Vuurtoren | De Kaap | Kees Brouwer (lijn B), dobbelen met Snelle Eddy, informanten | B | `S.stad.verhaal.B`, `S.stad.dob` |
| 37 | Wasserette Schoon Geld | De Kaap | witwassen | H | witwassen (ontwerp geld) |
| 38 | Maasstadion | De Kaap | kassa, spelershotel, wedstrijden op vaste speltijden | B (gangen) | klussen `stadion`, `matchfix` |
| 39 | Kledingzaak Maatwerk + kapper | De Gordel | kleding passen voor de spiegel, kapsel | B | `S.fit`, kleding uit ontwerp karakter |
| 40 | Juwelier Van Gelder | De Gordel | sieraden kopen en verkopen, overval | B | klus `juwelier` |
| 41 | Veilinghuis De Hamer | De Gordel | bieden op buit, vervalsingen veilen | B | klus `veiling` |
| 42 | Stadsmuseum en Paleis op het Damplein | De Gordel | tentoonstellingen; kunstroof, kroonjuwelen | B | klussen `kunst`, `kroon` |
| 43 | Casino Royaal | De Zuidkant | alle casinospellen aan echte tafels, kluis | B | casino (ontwerp casino), klus `casino` |
| 44 | Centraal Station + Lichtkwartier | Lichtkwartier | trein, pont, bedelen; Club Neon (dealen, Charisma), Gokhal De Gouden Draak, Het Contact (heler, slotenwerkplaats), snackstraat | B (station, club), H (gokhal, Contact) | klussen `bedelen`, `snackbar`, `heling`, dealen, training `charisma`, `sloten` |

Plus in **Overkant** (horen bij #44 als stadsdeelplek maar staan apart op de kaart): De Kooi (vechtclub, B), Wapenhandel
Kogel & Zn met schietbaan (B, training Schieten), Drukkerij De Pers (B, klus `drukkerij`), kraakpand De Wolf (B, klus `datalek`).
En in **De Zuidkant**: kantoortoren Atrium (B, klussen `pand`, `cryptobeurs`, `kaaiman`), Centrale Bank (B, `centralebank`,
`goudreserve`). Met deze zes erbij heeft VIP **50 plekken met een deur**.

Op straat, zonder gebouw: 3 ziekenhuisposten (één per stadsdeel, H), 18 geldautomaten, 24 bankjes, 9 uitkijkpunten,
14 visstekken, 30 tagmuren, 3 parkeergarages, 6 tramhaltes (decor tot update 1), koffiekar Luigi (Domplein), snackkar Ali
(Maasboulevard), straatmuzikanten, prullenbakken (één per straatblok in plaats van 231 overal, zie 13).

### 2.2 Alleen High roller (10)

| # | Locatie | Wijk | Wat je er doet | Binnen | Koppeling |
|---|---|---|---|---|---|
| H1 | Penthouse De Wolk | Kop v.d. Maas | woning met lift, kluis zonder risico, helipad, uitzicht over de Maas, 3 outfitsets | B | woning-tier 9 (ontwerp geld), `S.stad.schuil` |
| H2 | Privéhaven + jacht De Zwaluw | Kop v.d. Maas | jacht als schuilplaats en vluchtroute, feest geven (respect), jachtklussen | B (jacht) | `S.stad.voertuig.jacht` |
| H3 | Polderveld terminal + hangar 3 | Polderveld | privéjet, reis-missies per jet, smokkel per vracht | B | reis-missies, Kroonklussen |
| H4 | Privéclub De Kroon | De Zuidkant | Meneer Kroon (lijn D), tafel met hoge inzet, ministers en rechters | B | `S.stad.verhaal.D` |
| H5 | Autosalon Prestige | De Zuidkant | sportauto's en motoren kopen, proefrit op de Ring | B | `S.cars` (eigen modellen, ontwerp geld) |
| H6 | Hotel Amstelhof, suite 1 | De Gordel | schuilplaats midden in de Gordel, conciërge regelt dingen | B | `S.stad.schuil` |
| H7 | Restaurant De Gouden Lepel | De Gordel | duurste ontspanning, afluisteren aan tafel | B | `RELAX` hoogste trap |
| H8 | De Kelderbank | Domkwartier | eigen ondergrondse bank na missie D5: witwassen met lagere kosten | B | witwassen (ontwerp geld) |
| H9 | Datacentrum Overkant | Overkant | eigen serverkamer: hackklussen sneller, crewlid Pixel woont hier | B | crew `hacker` |
| H10 | Atelier De Schaduw | Overkant | vervalser: papieren, kunst, kentekens | B | Kroonklus K5, werkplaats-korting |

Voor VIP zijn deze deuren dicht met één regel uitleg ("Alleen voor High roller") en een blik door het raam. Geen pop-up,
geen verkooppraat. Een paar VIP-klussen gebruiken een HR-terrein even als decor (de jet-klus speelt op het platform van
Polderveld, niet in de terminal).

---

## 3. Elke klus uit het klikspel in de stad

### 3.1 Regels die voor alle klussen gelden

- **Zelfde klus, zelfde regels**: energie (`crEn`), rang-eis, wachttijd (`crimeCd`, gedeeld met het klikspel) en straf soort
  (01 §3) blijven. Er is één bron voor de klusdata (ontwerp klikspel).
- **Moeilijkheid uit de kans**: `D = 1 - kans/100` stuurt het aantal bewakers (`1 + round(D×2)`), de kegel (8 + 6·D m), de
  tijdslimiet en de vensters van de minigame (via het minigame-raamwerk).
- **De uitkomst hangt af van hoe je speelt, niet van een dobbelsteen.** Haal je alle stappen zonder gepakt te worden, dan is
  de klus gelukt. Buit = klikspelbuit × **1,4 (stadsfactor)** × prestatie: schoon (nooit gezien, 0 fouten) ×1,15, gezien maar
  ontkomen ×1,0, met sterren ontkomen ×0,85. De stadsfactor maakt goed dat een stadsklus 2-6 minuten duurt tegen 30 seconden
  in het klikspel; energie blijft de rem. Getal ter goedkeuring bij het ontwerp geld.
- **Mislukken** gebeurt alleen bij arrestatie (dan `crimeFail` met de bestaande straf) of als de tijd op is (halve energie
  weg, geen straf). Afbreken kan altijd en kost halve energie.
- **Gezien-meter** (0-100) in de opdrachtregel. Vult in de kegel, sneller van dichtbij. Op 100 gaat het alarm en krijg je
  sterren (start per soort, zie 6.1). Alarm is dus geen game over maar een achtervolging.
- **Startplekken zijn eerlijk**: bewakers staan bij het begin nooit binnen 15 m van de buit of met hun kegel op de route
  (oplossing voor 07 §4.1 punt 2).
- **Minigame = wereld staat stil**. Een minigame die het scherm vult, pauzeert de simulatie (`wereld.pauze('mini')`).
  Alleen vormen waarin de wereld zelf het spel is (sluipen, rijden, varen) lopen door.
- **Elke minigame toont je eigen personage** via `persoon*` (ontwerp karakter): je handen en mouwen bij grijpen en sloten,
  jijzelf achter de toonbank bij een overval, je silhouet bij sluipen, jij aan het stuur bij rijden.
- **Uitslagkaart blijft staan** tot je hem sluit: buit of verlies, wat er misging in één zin ("De bewaker bij de krat zag je.
  Wacht tot hij wegkijkt."), knoppen "Nog een keer" en "Verder".
- **Herladen** tijdens een klus: zonder alarm = afgebroken zonder straf; na alarm = je staat weer buiten met je sterren.
  `S.pendingGame` wordt in de stad niet meer gebruikt.
- **Starten**: bij een klussenbord (Het Gat, Het Contact, De Vuurtoren; elk toont alle klussen) of in de telefoon onder
  Opdrachten. Starten zet het doel; je moet er zelf heen.

### 3.2 Missievormen

| Vorm | Verloop | Minigame | Wat de speler ziet |
|---|---|---|---|
| **Aanspreken** | naar de plek, mensen kiezen, praten, wegwezen als de beveiliging komt | gesprek (`talk`) | voorbijgangers met een praatje-icoon; je personage tegenover de ander in het gesprek |
| **Zakkenrollen** | doelwit herkennen (tip), achter hem aan in de menigte, op het goede moment pakken, opgaan in de massa | grijpen (`grab`) | doelwit met kader, afstandsring, de hand van je personage in close-up |
| **Graaien** | wachten tot niemand kijkt, pakken, rustig weglopen (rennen trekt aandacht) | uitkijken (`lookout`) | kegels van bewakers en camera's, een "rustig lopen"-meter |
| **Slot en weg** | slot of contact openen, wegrijden op de buit, afleveren bij heler of garage | slot (`lock`) of contact maken | slot in close-up met je handen, dan jij op de fiets, scooter of in de auto |
| **Zagen** | onder of naast de buit werken, ritme, tussendoor opkijken naar wie aankomt | ritme (`saw`) + uitkijken | zaag en vonken; bij elke 3e slag een kort overzicht van de straat |
| **Inbraak** | verkennen van buiten, binnen via deur, raam of dak, alarm, buit zoeken in kamers, dragen (trager lopen), weg | slot, meekijken (`peek`), alarm (`wire`) | interieur met kamers, zaklamp 's nachts, gewicht van de buit in de HUD |
| **Overval** | binnenstappen, bedreigen, keuzes onder tijdsdruk, kassa of kluis, vluchten met sterren | overval (`heist`) | jij achter de toonbank, klanten die reageren, sirenes na 30 s |
| **Grote kraak** | 3 delen: voorbereiden (verkennen, spullen kopen, crew kiezen), uitvoeren in het interieur, vluchten via een gekozen route | kluis (`safe`), alarm, sluipen | plattegrond die je zelf invult bij het verkennen; de crew doet zichtbaar zijn deel |
| **Koerier** | ophalen, afleveren tegen de klok, onderweg een controle of een staart | geen of gesprek bij de controle | route op straat, een agent in burger die je moet afschudden |
| **Onderscheppen** | doelvoertuig vinden, volgen, klemrijden of laten stoppen, lading pakken, weg | overval of keuren (`sort`) | voertuig met route op de kaart, schadebalk, lading in close-up |
| **Smokkel** | lading ophalen (haven), langs douane of politieboten, afleveren | volgen (`follow`), route | boot of vrachtwagen, zoeklichten op het water |
| **Scherm** | achter een laptop of telefoon de fraude doen, daarna het geld halen bij een automaat met een geldezel | bellen (`call`), hacken, nakijken (`check`), onthouden, keuren | het scherm van je laptop in de wereld; daarna de pinautomaat met camera |
| **Afpersen** | zaak binnen, eigenaar onder druk zetten, bij weigeren iets laten zien (ruit, vuilnis), terugkomen | gesprek | eigenaar met stemmingsmeter; jouw personage leunt over de toonbank |
| **Invloed** | doelwit schaduwen, foto's of gesprekken verzamelen, afspraak, envelop ongezien afgeven of gesprek winnen | gesprek, onthouden, nakijken | doelwit met afstandsring (niet te dichtbij, niet te ver), camera-modus voor foto's |
| **Handel** | kopers of bieders op afspraak ontmoeten, prijs onderhandelen, letten op undercover | dealen (`deal`) | koper met "verdacht"-teken als je goed kijkt (outfit en praatje verraden een agent) |
| **Sluipen** | binnen langs lasers, camera's en patrouilles zonder gezien te worden | sluipen (`sneak`), alarm | top-down binnenkaart met kegels; jouw silhouet in de schaduw |
| **Sabotage** | op de plek iets doen terwijl er gewacht wordt (taggen, stroom aftappen), wegwezen | uitkijken, alarm | tagmuur die vol loopt, stroomkast met draden |
| **Liquidatie** | doelwit met dagschema, plek en methode kiezen (4 methodes uit `hits.js`), uitvoeren, onderduiken | huurmoordspel uit het klikspel | dossier in de telefoon, doelwit met route; geen bloed (16+) |
| **Reis** | voorbereiden in de stad, per trein (VIP) of jet (HR) naar een aparte set, uitvoeren, terug | per klus | korte reisfilm, dan een losse binnenset (kluiszaal, landhuis) |

Reis-sets zijn interieurs uit dezelfde bouwdozen, geen extra kaarten. Bij de lancering twee: **Kluiszaal** (Antwerpen,
Genève) en **Landhuis** (Ardennen, Londen), elk met andere aankleding en indeling per klus.

### 3.3 Alle 72 klussen: vorm, plek en wat ze eigen maakt

Naam tussen haakjes = voorstel voor een nieuwe naam die bij de plek past (ontwerp klikspel beslist).

| id | Rang | Vorm | Plek | Eigen aan deze klus |
|---|---|---|---|---|
| bedelen | Rookie | Aanspreken | Centraal, stationshal | spits om de 2 speluur; beveiliging stuurt je na 60 s weg |
| flessen | Rookie | Graaien | achterplaats Buurtsuper Yilmaz | bezorger loopt heen en weer met kratten |
| zakken | Rookie | Zakkenrollen | Damplein, toeristen (Markthal als 2e plek) | tip: "man met camera en rugzak" |
| winkeldief | Rookie | Graaien (binnen) | drogist in Hoog Kwartier | rekken, camera's, poortje bij de uitgang |
| fiets | Rookie | Slot en weg | fietsenstalling Domstation (ondergronds) | 3 lagen, stallingswacht op een fietsje |
| pakket | Rookie | Graaien | Rijnstad woonwijk | volg het bezorgbusje, pak het pakket voor de deur opengaat |
| spuiten | Straatschoffie | Sabotage | tagmuren in Overkant | rivaliserende crew spuit je tag over als je te traag bent |
| deurbel | Straatschoffie | Scherm (licht) | Kanaalmarkt + geldautomaat Lombok | pas afgeven, wachten, ophalen terwijl de camera kijkt |
| envelop | Straatschoffie | Koerier (te voet) | Lichtkwartier → Overkant per pont ("Envelop naar de Overkant") | de pont vaart om de 90 s; missen = omlopen via de tunnel kan niet te voet |
| telefoon | Straatschoffie | Scherm (bellen) | studentenflat, Maliekwartier | drie gesprekken achter elkaar, kamergenoot komt binnen |
| autokraak | Straatschoffie | Slot en weg | parkeergarage Hoog Kwartier | kies de auto met spullen in zicht; alarmauto's knipperen |
| heling | Loopjongen | Handel | Het Contact + 3 afspraken in Lichtkwartier | één koper is een agent in burger |
| fruitautomaat | Loopjongen | Scherm (chat) | internetcafé Lichtkwartier | WhatsApp-achtige chat op je eigen telefoon |
| tickets | Loopjongen | Scherm (hacken) + Handel | studentenflat, verkopen bij het Maasstadion | twee delen in twee stadsdelen |
| katalysator | Loopjongen | Zagen | Rijnstad, 's nachts | bewoner laat de hond uit om de 3 minuten |
| koper | Loopjongen | Zagen | Bouwplaats De Kraan | kabelrol dragen naar je busje, bewaker met hond |
| scooter | Loopjongen | Slot en weg | e-bikewinkel Lombok, achterdeur | wegrijden naar heler in Delfshaven door de Maastunnel kan niet: via de Zwaanbrug |
| inbraak | Sjacheraar | Inbraak | Villapark Rijnoever ("Villa aan de Rijn") | tuin, waakhond, alarmpaneel, kluisje in de slaapkamer |
| webshop | Sjacheraar | Scherm (chat) | garagebox Zuilen als "kantoor" | daarna pakketjes ophalen bij een afhaalpunt |
| parkeer | Sjacheraar | Slot en weg (3 auto's) | parkeerdek Maasboulevard | 3 auto's in 2 minuten, beveiliger op een scooter |
| winkel | Dief | Overval | avondwinkel De Kaap | klant komt binnen tijdens de overval |
| apotheek | Dief | Inbraak | Apotheek De Gaper, na 23:00 | alarm met draden, lade met medicijnen |
| snackbar | Dief | Afpersen | snackstraat Lichtkwartier, 3 zaken | één eigenaar belt een neef; terugkomen de volgende speldag |
| ramkraak | Dief | Overval (met voertuig) | MegaPixel Blaakhaven | bestelbus stelen, pui rammen, 45 s grijpen |
| pand | Inbreker | Inbraak | kantoortoren Atrium ("Kantoor leeghalen op de Zuidkant") | pasje lenen, lift, code meekijken |
| garagebox | Inbreker | Inbraak (buiten) | Garageboxen Zuilen ("Garageboxen in Zuilen") | 8 boxen, je kiest er 3; eigenaar komt soms langs |
| gokhal | Inbreker | Handel | werfkelder Domkwartier | avond hosten, 5 rondes, kans op een inval |
| witwas | Boef | Scherm (nakijken) | boekhouder boven de wasserette, De Kaap | facturen die moeten kloppen met de kasboeken |
| drukkerij | Boef | Scherm (keuren) + Koerier | Drukkerij De Pers, daarna 3 winkels | valse briefjes uitgeven; een kassière kijkt na |
| horloge | Boef | Zakkenrollen (geweld) | terrassen De Gordel | met een maat op de scooter; jij rijdt, hij grijpt |
| smokkel | Ritselaar | Smokkel (boot) | Waalhaven → Molen De Hoop | sloep door de havenbekkens, politieboot met zoeklicht |
| afpersing | Ritselaar | Invloed (foto's) + bellen | vastgoedbaron in Kop van de Maas | foto's maken van de baron met de verkeerde mensen |
| bouwfraude | Ritselaar | Scherm (nakijken) | bouwkeet De Kraan | uitvoerder en inspecteur tegelijk te woord staan |
| container | Gangster | Smokkel (kraan) | Containerterminal | balletje-balletje op de monitors, dan zelf de kraan bedienen |
| juwelier | Gangster | Overval (zwaar) | Juwelier Van Gelder | vitrines, kluis met tijdslot, vlucht per boot door de grachten |
| wapenlading | Gangster | Smokkel (vrachtwagen) | Waalhaven → Overkant via Ring en IJtunnel | controle op de Ring; omrijden over de pont kan |
| vrachtwagen | Handhaver | Onderscheppen (stilstaand) | Truckparking De Poort | chauffeur slaapt; lading keuren op waarde |
| stroom | Handhaver | Sabotage (alarm) | stroomkast Rijnstad + kwekerij | busje van de netbeheerder komt kijken |
| veiling | Handhaver | Handel | Veilinghuis De Hamer | opbieden met stromannen, een expert kijkt mee |
| matchfix | Soldaat | Invloed | spelershotel Maasstadion | keeper alleen spreken, trainer ziet alles |
| rivaal | Soldaat | Inbraak (met vechten) | loods van een rivaliserende bende, Waalhaven | twee bendeleden, vechtspel, dan keuren wat mee kan |
| transport | Soldaat | Onderscheppen | geldtransport Domkwartier → Onderbank | klemrijden in de smalle straten rond de Singel |
| bank | Luitenant | Grote kraak | Onderbank filiaal Maasboulevard | verkennen als klant, kluis, vluchtauto of waterbus |
| kasteel | Luitenant | Reis (Landhuis) | "Kasteel in de Ardennen" | sluipen door een landhuis met jachthonden |
| jacht | Luitenant | Smokkel (boot) | superjacht bij de cruiseterminal Kop van de Maas ("Een superjacht stelen") | jacht losgooien en de Maas af varen langs twee politieboten |
| kunst | Huurmoordenaar | Sluipen | Stadsmuseum, 's nachts | lasers, nachtwaker met vaste ronde |
| stadion | Huurmoordenaar | Overval (grijpen) | kassagang Maasstadion tijdens een wedstrijd | menigte, stewards, doelpunt = 20 s afleiding |
| goud | Huurmoordenaar | Onderscheppen | goudtransport van Polderveld over de Ring ("Goudtransport op de Ring") | snelweg, wegversperring als je te laat bent |
| havenbaas | Kapitein | Invloed | Douanepost + Café De Vuurtoren | wie is de havenbaas? drie kandidaten, één klopt |
| diamant | Kapitein | Reis (Kluiszaal) | "Diamantroof in Antwerpen" | kluis met twee sloten, crew nodig |
| datalek | Kapitein | Scherm (hacken) | kraakpand De Wolf, Overkant | trace-balk, daarna onderhandelen over losgeld |
| londen | Capo | Reis (Landhuis) | "Veilinghuis in Londen" | sluipen tijdens een veilingavond, gasten overal |
| scheepswerf | Capo | Scherm (onthouden) + Inbraak | Maaswerf | papieren onthouden in het kantoor, dan het jacht ompapieren |
| voorkennis | Capo | Invloed + Handel | Beurs van de Dom | gesprek in de lift afluisteren, dan op tijd handelen |
| casino | Rechterhand | Grote kraak | Casino Royaal | kluis onder de speelzaal; crew speelt een afleiding aan tafel |
| renbaan | Rechterhand | Scherm (hacken) + Handel | kelder Gouden Draak ("Een illegaal online casino") | servers draaiend houden en spelers binnenhalen |
| jet | Rechterhand | Onderscheppen | platform Polderveld | cash van de jet naar het busje; slagboom dicht na 60 s |
| aanbesteding | Onderbaas | Invloed (nakijken) | Stadhuis | stukken verwisselen terwijl de wethouder praat |
| satelliet | Onderbaas | Handel (onthouden) | werfkelder nr. 9 ("Een eigen ondergrondse bank") | klanten en bedragen onthouden; voor HR wordt dit De Kelderbank |
| geneve | Onderbaas | Reis (Kluiszaal) | "Vrijhavenkluis in Genève" | codes meekijken bij een bewaker |
| centralebank | Schaduwbaas | Grote kraak | Centrale Bank, De Zuidkant | kluis op -2, tijdslot, crew van 2 (HR) of 1 + hulp (VIP) |
| minister | Schaduwbaas | Invloed (gesprek) | diner in Hotel Holland ("Een lobbyist op de loonlijst") | aan tafel de goede toon houden, drie gangen |
| rechter | Schaduwbaas | Invloed (schaduwen) | Paleis van Justitie → Singel | rechter volgen naar zijn vaste bankje, gesprek afdwingen |
| cryptobeurs | Consigliere | Scherm (hacken) | serverkamer Atrium, 30e verdieping | binnenkomen als glazenwasser |
| olympisch | Consigliere | Handel | Notaris De Sleutel + Beurs ("Vastgoed verkopen aan Dubai") | drie kopers op drie plekken in één avond |
| kaaiman | Consigliere | Scherm (onthouden) | trustkantoor Atrium | geldstroom in stappen onthouden en natekenen |
| kartelvrede | Peetvader | Invloed (gesprek) | rondvaartboot op de grachten | gesprek terwijl de boot vaart; elke brug een kans op een sluipschutter-alarm |
| tanker | Peetvader | Smokkel (boot) | tanker op de Maas | vanaf een speedboot aan boord, brug innemen |
| rotterdam | Peetvader | Grote kraak (haven) | Containerterminal + Douanepost ("De haven overnemen") | drie kranen en de douane tegelijk; crew verdeelt zich |
| goudreserve | Peetvader | Grote kraak | Centrale Bank, kluis op -4 | dieper dan `centralebank`, andere route: via de werfkelders |
| wereldbank | Peetvader | Invloed (onthouden) | congres in Hotel Holland | onderhandeling met cijfers die je moet onthouden |
| kroon | Peetvader | Sluipen (zwaarst) | Paleis op het Damplein, tentoonstelling | drie zalen, wisselende patrouilles, lasers die meebewegen |

**Liquidaties**: de 9 contracten uit `hits.js` worden vorm Liquidatie. Elk doelwit heeft een eigen dagschema in een ander
stadsdeel (bijvoorbeeld een wethouder die 's ochtends op het Domplein koffie haalt en 's avonds naar het casino gaat).
**Familiemissies** (5 per dag uit `families.js`) worden gespeeld als stadsmissie met een vorm uit 3.2, gestart in het Familiehuis.
**Dealen**: de 6 buurten worden Lombok, Lichtkwartier, De Kaap, Delfshaven, Overkant en Stationskwartier; afspraken zijn
ontmoetingen op straat (vorm Handel, kort).

---

## 4. Verhaal, missies en dingen om te ontdekken

### 4.1 Verhaallijnen (32 missies)

Eenmalig, met tussenstand na elke stap (`S.stad.missie.cp`). Kosten geen energie. Elke missie heeft een rang-eis
(oplossing voor 07 §4.2 punt 11). Beloning eenmalig: zwart geld als veelvoud van je straatbuit (`k`, bestaande `zScale`),
XP, en vaak iets dat blijft (plek, contact, voertuig, korting). Stappen gebruiken het bestaande stappenpakket van
`stad-verhaal.js` (`go`, `talk`, `fight`, `car`, `drive`, `tail`, `foto`, `run`, `choice`, `mini`, `loot`, `wanted`) plus nieuwe
(`sneak`, `carry`, `boat`, `hack`, `wait`, `phone`, `crew`).

**Lijn A · Domstad · "Het Gat"** · opdrachtgever Ome Joop (Café Het Gat)

| # | Missie | Rang | Wat je doet | Blijvend |
|---|---|---|---|---|
| A1 | Eerste klus | Rookie | beschermgeld ophalen bij drie kramen op de Kanaalmarkt (gesprek) | klussenbord open |
| A2 | Wielen | Rookie | scooter stelen bij de stalling, naar Van der Plaat rijden | scooter van jou |
| A3 | De verklikker | Straatschoffie | Benny schaduwen door het Domkwartier, drie foto's | heler Rooie Ron geeft 5% meer |
| A4 | Kelderwerk | Loopjongen | via de werfkelders een pokeravond leeghalen | werfkelders als schuilplaats |
| A5 | Les voor de Slangen | Sjacheraar | kluis op de bouwplaats, politie afschudden | crewlid Sanne (chauffeur) |
| A6 | Wie is de mol | Dief | drie crewleden verhoren, de juiste vinden | keuze met gevolg voor A8 |
| A7 | De markt is van ons | Inbreker | buurtbaas Bolle Bas verslaan, Lombok overnemen | Lombok van jou |
| A8 | Razzia | Boef | politie valt Het Gat binnen; met de kas door de kelders weg | Het Gat krijgt een achterkamer (veilige opslag) |

**Lijn B · Maashaven · "Kees en de haven"** · opdrachtgever Kees Brouwer (Café De Vuurtoren), opent na A2

| # | Missie | Rang | Wat je doet | Blijvend |
|---|---|---|---|---|
| B1 | Lossen | Straatschoffie | busje met drie adressen tegen de klok | busje in je garage |
| B2 | Douane | Loopjongen | hek kraken, pakket in de hangar leggen | douane kijkt 10% minder bij smokkel |
| B3 | Een rat aan boord | Sjacheraar | Wout op de pier ontmaskeren | Waterbus gratis |
| B4 | Nachtboot | Dief | smokkelboot door de bekkens zonder zoeklicht | sloep van jou |
| B5 | Container 7 | Boef | container omleiden met de kraan | Containerterminal-klussen +10% buit |
| B6 | Het stadion | Ritselaar | wedstrijd op het spel: keeper vinden voor de rivalen dat doen | kaart voor het stadion (klus `stadion` eerder) |
| B7 | De havenbaas | Gangster | bewijs verzamelen in De Kaap, de havenbaas laten tekenen | Waalhaven van jou |

**Lijn C · Grachtengordel · "Madame Lin"** · opdrachtgever Madame Lin (theehuis achter Casino Royaal), opent na B2

| # | Missie | Rang | Wat je doet | Blijvend |
|---|---|---|---|---|
| C1 | Fiches | Dief | pasje rollen, camera's in het casino fotograferen | casinokaart (geen wachtrij) |
| C2 | Valse meester | Inbreker | vervalst schilderij via De Hamer laten verkopen | veilinghuis neemt buit aan |
| C3 | Rondvaart | Boef | buit ophalen per boot langs vijf bruggen | huurboot half geld |
| C4 | Neon | Ritselaar | Club Neon overnemen van een rivaal, zonder vechten (praten, chanteren) | dealen in Lichtkwartier +10% |
| C5 | Het museum | Handhaver | kunstroof met lasers | Stadsmuseum-klussen sneller |
| C6 | De Onderbank | Luitenant | de grote kraak op het hoofdkantoor: verkennen, crew, uitvoeren, vluchten | titel "Bankier" in je profiel |
| C7 | Verraad | Huurmoordenaar | Lin wordt opgepakt; haal haar dossier uit het Politiebureau | contact Fatima (advocaat) |

**Finale** · na A8, B7 en C7

| # | Missie | Rang | Wat je doet | Blijvend |
|---|---|---|---|---|
| F1 | De Slang | Kapitein | de man achter de razzia en het verraad vinden: sporen in alle drie stadsdelen | |
| F2 | Drie steden | Capo | achtervolging door de hele stad: Domstad, Ring, Maas, Gordel, eindigt op de Zwaanbrug | standbeeld van jou op het Damplein, "Welkom bij de familie" |

**Lijn D · High roller · "De Kroon"** · opdrachtgever Meneer Kroon (Privéclub De Kroon), opent na C1

| # | Missie | Rang | Wat je doet | Blijvend |
|---|---|---|---|---|
| D1 | Lidmaatschap | Dief | De Kroon binnenkomen: juiste outfit, gastenlijst, deurman | Privéclub open |
| D2 | De Zwaluw | Boef | je jacht ophalen uit de werf, eerste tocht over de Maas | jacht + Privéhaven |
| D3 | Glazenwasser | Ritselaar | via de gevel van Atrium een laptop ophalen | helikoptertaxi |
| D4 | De rechter | Gangster | rechter volgen, gesprek afdwingen | rechter op je loonlijst: 15% kortere cel |
| D5 | Kelderbank | Handhaver | werfkelder nr. 9 inrichten als bank | De Kelderbank |
| D6 | Goud op Polderveld | Luitenant | goudtransport in de hangar onderscheppen | Polderveld hangar 3 |
| D7 | Wolken | Capo | privéjet vol cash kapen en laten landen waar jij wil | reis-missies per jet |
| D8 | De kroonjuwelen | Rechterhand | alles samen: crew van twee, jacht als vluchtroute, heli als afleiding | titel "Kroon" en een eigen tafel in De Kroon |

Na de finale: elke speldag een **stadsklus van de familie** bij de opdrachtgever die je wijken het meest nodig hebben, zodat
het verhaal niet ophoudt maar overgaat in wijkwerk (4.4).

### 4.2 Kroonklussen (12, alleen High roller)

Herhaalbaar, op het klussenbord in een eigen rij, met wachttijd en energie zoals een klikspelklus van dezelfde rang.
Buit en XP = de duurste klikspelklus van die rang × 1,2.

| Klus | Vanaf | Vorm | Plek |
|---|---|---|---|
| Valet | Rookie | Slot en weg | voor Hotel Amstelhof: gast geeft je zijn sleutel, jij brengt de auto naar Van der Plaat |
| Gastenlijst | Straatschoffie | Zakkenrollen | VIP-ruimte Club Neon |
| Kamer 412 | Loopjongen | Inbraak | Hotel Amstelhof met een geleend pasje |
| Jachtfeest | Dief | Inbraak | jacht van een gast in de Privéhaven, tijdens een feest |
| Kunstkoerier | Boef | Onderscheppen | vervalsing uit Atelier De Schaduw omwisselen in een rijdend busje |
| Helitour | Ritselaar | Koerier | pakket per heli afleveren op het dak van Atrium voor de politie er is |
| Hangar 3 | Gangster | Smokkel | vracht uit een vrachtvliegtuig op Polderveld |
| De tafel | Soldaat | Handel | valsspelen aan de pokertafel in De Kroon |
| Gouden Lepel | Luitenant | Invloed | afluisterapparaat plaatsen tijdens een diner |
| Kelderrun | Kapitein | Koerier | geld van derden in 4 minuten door drie stadsdelen naar De Kelderbank |
| Wolkenkrabber | Rechterhand | Inbraak | penthouse van een rivaal via de gevel |
| Nachtvlucht | Schaduwbaas | Grote kraak | kunst in een jet laden en opstijgen voor het platform dicht gaat |

### 4.3 Dagelijks en wekelijks

**Dagklussen**: elke dag om 06:00 (servertijd, Europe/Amsterdam) 3 nieuwe voor VIP, 4 voor High roller plus één HR-dagklus
met dubbele beloning. Getrokken uit de pool hieronder, **gefilterd** op rang, spullen en bezit (oplossing voor 07 §4.2 punt 7):
een klus die je nu niet kunt doen komt niet in je lijst. Beloning 2,4 × straatbuit + XP (bestaand), bonus voor alle drie met
reeks tot 7 dagen (bestaand, `stad-leven.js:44-48`). **Weekklussen**: 2 (VIP) of 3 (HR) per week, grotere opdrachten.

| Dagklus (pool van 26) | Eis |
|---|---|
| Haal beschermgeld op bij 3 zaken | een wijk van jou |
| Verkoop 3 spullen bij een heler | – |
| Lever een gestolen auto af bij De Sloop | rang Straatschoffie |
| Vang 3 vissen in een ander stadsdeel dan gisteren | – |
| Schud 2 sterren af zonder schuilplaats | rang Loopjongen |
| Doe 2 klussen van het bord in Maashaven | – |
| Breng Luigi een pakje uit Delfshaven | – |
| Help 2 toeristen de weg (gebeurtenis) | – |
| Win een gevecht in De Kooi | – |
| Was €X wit in de wasserette | zwart geld ≥ X |
| Zet 3 tags in een wijk die niet van jou is | – |
| Rijd een straatrace en eindig in de top 3 | een auto |
| Beroof een zakenman op de Zuidkant | een wapen |
| Kraak 2 auto's in een parkeergarage | rang Straatschoffie |
| Bezoek je zaak en los het voorval op | een zaak |
| Train één keer op een plek in de stad | – |
| Neem de pont, de waterbus en de trein in één speldag | – |
| Koop iets in de Markthal en eet het op een bankje aan de Maas | – |
| Vind 2 verloren koffers | – |
| Drink koffie met je wijkagent (band +5) | – |
| Speel een avond in Casino Royaal (inzet ≥ €X) | – |
| Smokkel een pakket over het water | rang Ritselaar |
| Doe een klus zonder gezien te worden | – |
| Rijd van Overkant naar Polderveld onder 3 minuten | HR |
| Geef een feest op je jacht | HR, jacht |
| Speel een hand aan de tafel in De Kroon | HR |

| Weekklus (pool van 10) | Eis |
|---|---|
| Neem een nieuwe wijk over | 40 respect ergens |
| Haal in elk stadsdeel 3 klussen | – |
| Voltooi een grote kraak | rang Luitenant |
| Verdien €X schoon (wit) in de stad | – |
| Vind alle koffers van één stadsdeel | – |
| Win de Grote Prijs (race) | een auto |
| Ontsnap uit De Bajes | in de cel |
| Rond 2 liquidaties af | rang Huurmoordenaar |
| Haal 7 dagen op rij alle dagklussen | – |
| Doe 5 Kroonklussen | HR |

### 4.4 Wijken en wijkbazen

Elke wijk heeft respect (0-100, `S.stad.wijk[id].resp`) en een baas. Respect komt van klussen, tags, gebeurtenissen,
feesten en het nieuws (bestaand). Bij 40 kun je de baas uitdagen (vechtspel met je eigen personage). Een wijk van jou geeft:
40% minder getuigen die bellen, dagelijks beschermgeld bij 3 zaken, korting bij de winkels in die wijk, en een eigen kleur op
de kaart. Onder 15 respect raak je hem kwijt (bestaand). VIP kan 3 wijken tegelijk houden, High roller 5.

Bazen: de zeven bestaande (Dikke Dries, Lange Loes, Surf-Sjors, Kale Karel, Mooie Mo, IJzeren Inge, De Advocaat) krijgen
een nieuwe wijk, plus zeven nieuwe: Bolle Bas (Lombok), Tante Truus (Delfshaven), De Kapitein (Waalhaven), Gekke Gijs
(Overkant), Zus Yasmina (Lichtkwartier), Stille Willem (Domkwartier), Rijke Rutger (Rijnstad).

### 4.5 Toevallige gebeurtenissen

Hooguit één tegelijk, niet tijdens een missie, gemiddeld één per 4 minuten vrij spelen. Elk duurt kort en is te negeren.

| Gebeurtenis | Waar | Wat je kunt doen | Levert op |
|---|---|---|---|
| Houd de dief! (bestaand) | drukke plekken | dief tackelen of laten lopen | geld of respect |
| Portemonnee op straat (bestaand) | overal | terugbrengen of houden | band of geld |
| Gevallen lading (bestaand) | Waalhaven, Ring | dozen pakken voor de politie er is | spul voor de heler |
| Verdwaalde toerist (bestaand) | Gordel, Domplein | brengen of beroven | fooi of buit |
| Brug open | Gordel, De Hef | wachten of omrijden; tijdens een achtervolging je redding | – |
| Ruzie op straat | Lichtkwartier, De Kaap | sussen, meedoen of filmen voor het nieuws | respect |
| Aanrijding | kruispunten | getuige zijn, of de auto meenemen | band met een agent of een auto |
| Overval op jouw zaak | je zaken | erheen en het oplossen (kort gevecht of gesprek) | zaak houdt zijn dagopbrengst |
| Rivaal in je wijk | je wijken | wegjagen | respect |
| Straatverkoper met gestolen spullen | markten | kopen onder de prijs (kans dat het een val is) | spul |
| Geldtransport rijdt voorbij | Domkwartier, Ring | niets, of klus `transport` meteen starten | – |
| Controle | overal bij hitte > 50 | doorlopen, praten of vluchten | hitte omhoog of omlaag |
| Feest op een dak | Blaakhaven, Kop | binnenkomen met de juiste outfit | contact, tip |
| Lekke band | overal | iemand helpen of zijn tas meenemen | band of buit |

### 4.6 Geheimen en verzamelingen

- **Geheimen** (24): de 12 bestaande uit `stad-geheim.js` krijgen een nieuwe plek (De koffer in de steeg → Lichtkwartier,
  Wat de zee teruggaf → Maasoever bij Delfshaven, Lichtjes op het strand → Kaapse haven, De bouwkeet → De Kraan, enzovoort)
  plus 12 nieuwe, vier per stadsdeel (bijvoorbeeld *De kelder onder de Dom*, *Het lege jacht*, *De woonboot zonder naam*,
  *Kraan 4 draait 's nachts*). Geen markering op de kaart; een gerucht van een bewoner of een krantenbericht wijst de weg.
  Eenmalige beloning en één regel in je stadsalbum.
- **Verloren koffers** (36, 12 per stadsdeel): vervangen de 30 pakketjes. Alle 12 van één stadsdeel geeft een kledingstuk dat
  bij dat stadsdeel hoort (havenjas, studentensjaal, grachtenhoed), met een kleine bonus volgens het ontwerp karakter.
- **Uitkijkpunten** (9, drie per stadsdeel): Maastoren, Domtoren, Westertoren-achtige kerktoren, Atrium-dak, kraan in Waalhaven,
  enzovoort. Filmisch beeld, alle 9 = fotolijst in je woning en snelreizen naar elk uitkijkpunt.
- **Vissen** (18 soorten, 14 bestaand + snoekbaars, paling, wolhandkrab, een fiets): elk stadsdeel heeft eigen soorten. Visboek
  bij Ouwe Jaap. Kost geen energie meer, wel speltijd.
- **Tags** (30 muren, 10 per stadsdeel): respect, en alle 30 geven je tag op de Zwaanbrug.
- **Stadsalbum** in de telefoon: alles wat je vond, per stadsdeel, met wat er nog ontbreekt (aantallen, geen plekken).

---

## 5. Bewoners

### 5.1 Vaste personages met een rol

Altijd op dezelfde plek (of volgens een vast schema), met naam boven het hoofd als je dichtbij bent en een icoon op de kaart
zodra je ze kent. 36 in totaal; de 72 bewoners van `stad-volk.js` gaan terug naar 36 die echt iets doen (namen blijven waar ze passen).

| Wie | Waar | Rol |
|---|---|---|
| Ome Joop | Café Het Gat | opdrachtgever lijn A, klussenbord |
| Kees Brouwer | Café De Vuurtoren | opdrachtgever lijn B |
| Madame Lin | theehuis achter Casino Royaal | opdrachtgever lijn C |
| Meneer Kroon | Privéclub De Kroon | opdrachtgever lijn D (HR) |
| Rooie Ron | Kanaalmarkt | heler, koopt alles, betaalt weinig |
| Ome Henk | Molen De Hoop | heler voor dure spullen en auto-onderdelen |
| Ouwe Jaap | Delfshaven | visboer, verhalen over de haven (geruchten naar geheimen) |
| Snelle Eddy | Café De Vuurtoren | dobbelen (bestaand, dagplafond) |
| Luigi en Ali | koffiekar Domplein, snackkar Maasboulevard | ontspannen, tips |
| Dirk | bar Het Gat | uitleg, geruchten, slaat na A8 de achterkamer open |
| Fatima Bakkali | Paleis van Justitie | advocaat: borg via de telefoon, korting op zittingen |
| Dokter Verbeek | achterdeur Delfshaven | zwarte dokter: herstel zonder vragen en zonder hitte, duurder |
| Sanne | Lombok | crew: chauffeur |
| Pixel | kraakpand De Wolf (HR: Datacentrum) | crew: hacker |
| Bram | De Kooi | crew: spierballen |
| Noor | Lichtkwartier | crew: uitkijk |
| Oude Wim | Het Contact | crew: kraker; slotentraining |
| Mevrouw Bakx | Kledingzaak Maatwerk | kleermaker, zegt eerlijk wat een outfit doet |
| Van Gelder | juwelier | koopt sieraden, wordt zenuwachtig bij hitte |
| 14 wijkagenten | één per wijk | omkoopbaar (bestaand `stad-smeer.js`), koffie drinken = band |
| 14 wijkbazen | hun wijk | zie 4.4 |
| Benny, Wout | verhaal | verklikker en rat; na hun missie elders in de stad te vinden |

### 5.2 Voorbijgangers

De 16 bestaande soorten blijven (toerist, zakenman, student, oma, zwerver, muzikant, agent, bendelid, hardloper, enzovoort),
met een verdeling per wijk en tijd (bestaand, `stad-npc.js:57-71`). Elk stadsdeel krijgt eigen kleding en eigen zinnen:
havenwerkers in Maashaven, studenten op de fiets in Domstad, toeristen met rolkoffers in de Gordel. Geen zinnen meer die naar
echte Amsterdamse plekken vragen (07 §4.3 punt 17).

### 5.3 Wat interactie inhoudt

Eén actietoets (`E`, tik op de actieknop). Wat het doet staat in het label boven het doel. Staan er meer dingen in de buurt,
dan kies je met een klein rad (`E` vasthouden). Volgorde bij gelijke afstand: persoon met missie > deur > persoon > ding.

| Keuze | Bij wie | Wat er gebeurt |
|---|---|---|
| Praten | iedereen | kort gesprek; vaste personages hebben een echt gesprek met keuzes en pixelportret |
| Vragen | voorbijgangers | gerucht, tip over een klus, de weg (met je respect stijgt de kans op iets bruikbaars) |
| Zakkenrollen | voorbijgangers | minigame grijpen; buit naar soort (bestaand portemonnee-model) |
| Beroven | voorbijgangers | met wapen; getuigen bellen |
| Ronselen | crew-personages | na hun kleine opdracht kunnen ze in je crew |
| Omkopen | agenten | prijs naar hitte (bestaand) |
| Emote | iedereen | 9 emotes (bestaand); sommige personages reageren ("Lach eens" bij Mooie Mo) |

Band (`S.stad.band`, −100 tot 100) blijft zoals in `stad-volk.js`: gunsten bij hoge band, verraad bij lage.

---

## 6. Politie, arrestatie, bajes en ziekenhuis

### 6.1 Eén gezocht-niveau: 0 tot 5 sterren

De drie schalen van nu (klikspel-gezocht 1-5, stadsterren 1-3, "opgemerkt") worden één: **sterren 0-5** rechtsboven bij de
minikaart, plus de gezien-meter alleen tijdens een missie.

| Sterren | Wanneer | Wie komt | Zoekgebied | Kwijt na uit het zicht |
|---|---|---|---|---|
| 1 | straatmisdaad gezien, getuige belt | agent te voet, na 8 s | 60 m | 20 s |
| 2 | kraak, inbraak-alarm, verzet | 2 auto's, motoragent | 120 m | 35 s |
| 3 | overval, geweld, liquidatie gezien | 4 auto's, wegversperring bij bruggen en afritten | 200 m | 60 s |
| 4 | grote kraak, agent geraakt | arrestatieteam, helikopter met zoeklicht ('s nachts), politieboot op het water | 300 m | 90 s |
| 5 | 4 sterren en nog doorgaan | alles, Ring dicht, ophaalbruggen omhoog | hele stadsdeel | 120 s, of schuilplaats |

Agenten zien 22 m in een kegel van ±50° ('s nachts 16 m, bestaand). Getuigen bellen minder bij respect en bij een wijk van
jou (bestaand). **Kwijtraken** kan ook door: een schuilplaats binnengaan zonder gezien te worden (direct 0 bij ≤3 sterren, −2
bij 4-5), een ander outfit aantrekken in een winkel of thuis (−1, niet onder 1), je auto laten overspuiten bij Van der Plaat
(≤3 sterren naar 0, €), de waterbus of een boot pakken (zoekgebied springt niet mee).

**Koppeling met het klikspel**: één veld `S.gezocht = {n, tot, bron}` (afspraak met ontwerp klikspel). Ben je in het klikspel
gezocht (huurmoorden), dan herkent een agent je op 10 m en krijg je die sterren. Log je uit met sterren, dan worden ze hitte
(+10 per ster) en bij 3 of meer een gezocht-niveau in het klikspel.

### 6.2 Arrestatie

Een agent pakt je na 1,5 s contact, of als je stilstaat bij een versperring. Close-up van je eigen personage met handboeien,
vier keuzes (geen apart scherm, in de wereld):

1. **Omkopen**: prijs uit de bestaande formule (hitte × rang), alleen als deze agent omkoopbaar is (je ziet dat aan zijn band).
2. **Praten**: kans uit Charisma (bestaand), één gespreksminigame.
3. **Losrukken**: korte reeks toetsen, daarna Rennen! in de echte straat met 2 sterren. Mislukt = straf +20% (bestaand).
4. **Meegaan**: het arrestatieverloop van het klikspel, maar gespeeld in het Politiebureau-interieur: verhoor (minigame met
   jouw borstbeeld tegenover de agent), piketadvocaat, uitspraak. Daarna cel of borg.

Wat je kwijtraakt: zoals het klikspel (01 §3), plus je heelwaar uit `S.stad.zak` en je voertuig gaat naar het politiedepot in
Waalhaven (ophalen €).

### 6.3 De Bajes

Celstraf duurt zoals in het klikspel (1-11 minuten). Je zit echt in De Bajes: cel, gang, binnenplaats, werkplaats. Je kunt
bajeswerk doen (de vier minigames uit `jailjobs.js`), praten met medegevangenen (tips, een crewlid), of ontsnappen: de vier
fases van `jailBreakGame` gespeeld in het interieur, met je eigen personage. Borg betalen kan via Fatima in je telefoon.
Vrij = je staat voor de poort, het doel staat weer in beeld.

### 6.4 Ziekenhuis

Gezondheid op 0 (vechten, aanrijding, val, vechtspel verloren): beeld wordt zwart, je wordt wakker in het dichtstbijzijnde
ziekenhuis (Sint-Anna in Domstad, Gasthuis in de Gordel, Maasziekenhuis in Blaakhaven). Kosten: kliniekprijs uit het ontwerp
geld. Gezondheid 60. Een lopende klus is mislukt zonder arrestatie; een verhaalmissie gaat terug naar het laatste punt.
Sterren 0, hitte +10. Dokter Verbeek is het dure alternatief zonder hitte (op tijd erheen gaan bij lage gezondheid).

---

## 7. Bezit in de stad

Bezit is van het klikspel (één spelstand); de stad laat het zien en geeft het een doel. Bedragen komen uit het ontwerp geld.

| Soort | Waar | Wat je ermee doet in de stad |
|---|---|---|
| **Woning** | Kamer (Lombok), appartement (De Kaap, Lichtkwartier), grachtenpand (De Gordel), rijtjeshuis en villa (Rijnstad), penthouse (HR) | binnen rondlopen en inrichten (inrichting uit het klikspel staat er echt), kledingkast (outfits wisselen), kluis (zwart geld veilig tot een plafond per woning), slapen (energie sneller terug zolang je slaapt), startplek, garage bij rijtjeshuis en villa |
| **Zaak** | elk zaaktype heeft vaste panden in de stad (drie per type, één per stadsdeel); je kiest bij aankoop welk | gevel met je naam, binnen de kas zien, voorvallen oplossen (overval, inspectie, staking: 4.5), beschermgeld van anderen wegnemen; opbrengst zelf blijft gelijk aan het klikspel |
| **Garage** | 3 openbare parkeergarages, garage bij je woning, Van der Plaat | auto's uit `S.cars` staan er echt; laten brengen; werkplaats bij Van der Plaat |
| **Schuilplaats** | werfkelders (na A4), Molen De Hoop (huur), garagebox Zuilen (huur), achterkamer Het Gat (na A8); HR: penthouse, suite Amstelhof, jacht | sterren kwijt (6.1), opslag van heelwaar (veilig bij arrestatie), outfit wisselen, opslaan zonder risico |
| **Bouwkavels** | Rijnstad-Zuid (12 kavels) | panden verrijzen verdieping voor verdieping (bestaand `stad-lots.js`); Oostland verdwijnt |

VIP kan 2 schuilplaatsen huren, High roller 4 plus de drie eigen.

---

## 8. Voertuigen

| Voertuig | Hoe je eraan komt | Wie |
|---|---|---|
| Lopen, rennen | – | allen |
| Fiets | stelen of kopen; snel in de Gordel en Domstad, fietspaden | VIP, HR |
| Scooter | A2 of stelen | VIP, HR |
| Auto | `S.cars` uit het klikspel, stelen, carjacken | VIP, HR |
| Sloep | huren aan de grachten (€), B4 geeft een eigen | VIP, HR |
| Trein, pont, waterbus, taxi | snelreizen, zie 1.4 | VIP (trein €25), HR (trein gratis) |
| Speedboot | Privéhaven | HR |
| Jacht De Zwaluw | D2 | HR |
| Sportauto's en motor | Autosalon Prestige | HR |
| Helikoptertaxi | D3; vijf landingsplekken, korte vlucht als filmpje | HR |
| Tram | rijdt als decor; instappen in update 1 | – |

Straatraces: de 4 bestaande routes worden 6 (een per stadsdeel en drie die stadsdelen verbinden, waaronder De Ring).

---

## 9. De eerste tien minuten

Doel: na tien minuten kan de speler lopen, praten, een klus doen, de politie kwijtraken, verkopen, en weet hij wat het
volgende doel is. Nooit meer dan één venster tegelijk. Geen rondleiding van het klikspel (`tour.js` laadt niet in `/stad`),
geen keuze "Stad of Verhaal" (de verhaalmodus staat in het hoofdmenu), geen welkomstkaart, nergens het woord "beta".

| Tijd | Wat de speler ziet | Wat hij doet |
|---|---|---|
| 0:00 | Laadscherm ≤ 5 s met de skyline van de drie stadsdelen. Heeft hij nog geen personage: de karaktermaker (ontwerp karakter), schermvullend, één keer. | personage maken of overslaan met een standaard |
| 0:30 | Filmpje van 12 s (overslaan kan): de trein rijdt Domstation binnen, camera zakt van bovenaf naar achter je schouder. Je stapt uit. | kijken |
| 0:45 | Je telefoon trilt in beeld, een bericht van Ome Joop: "Ben je er? Café Het Gat, in Lombok. Vijf minuten lopen. Joop". Onderin: **Ga naar Café Het Gat · 320 m**, met een lijn over de straat. Eén hint linksonder: "WASD of de stick om te lopen, Shift om te rennen". | lopen |
| 1:30 | Bij de uitgang van het station roept iemand "Mijn tas!". Een dief rent langs. Label boven hem: **E · Tackelen**. | optioneel: tackelen (leert `E`), €40 en respect, of doorlopen |
| 2:30 | Café Het Gat. Deur en Ome Joop zijn twee aparte dingen: de deur brengt je binnen, Joop staat aan de bar. | binnengaan, `E` bij Joop |
| 3:00 | Gesprek met pixelportret, drie regels, twee antwoorden. Joop: "Eerst kijken of je handen hebt. Drie kramen op de markt zijn me nog wat schuldig." Missie A1 start. | luisteren, kiezen |
| 3:30 | A1: drie kramen op de Kanaalmarkt, 120 m. Bij elke kraam het gesprekspel (jouw personage tegenover de koopman). De derde weigert: kiezen tussen dreigen en een dag uitstel geven. | gesprekken, keuze |
| 6:00 | Terug bij Joop: €150, 20 XP. "Wil je echt verdienen, kijk dan op het bord." Het klussenbord aan de muur licht op; het paneel opent rechts (telefoon: onderblad). Joop wijst één klus aan: **Statiegeld van andermans krat**. Het doel staat meteen onderin. | klus starten |
| 7:00 | Achterplaats Buurtsuper Yilmaz, 80 m. De bezorger loopt heen en weer, zijn kegel is zichtbaar, de gezien-meter staat onderin. Bij de kratten: minigame uitkijken, met jouw handen. Wereld staat stil zolang het spel loopt. | wachten, pakken, rustig weglopen |
| 8:30 | Wordt hij gezien: één ster, de zoekcirkel op de minikaart, hint "Uit het zicht blijven tot de cirkel weg is". Zo niet: hint over sterren komt later. | ontkomen |
| 9:00 | Kratten naar Rooie Ron op de markt: geld. Uitslagkaart: buit, "schoon gespeeld +15%". | verkopen |
| 9:30 | Joop belt (telefoon rinkelt): "Netjes. Open je telefoon eens." De telefoon opent op Opdrachten: bovenaan **A2 Wielen** (ster = volgende verhaalmissie), daaronder 3 dagklussen die bij een Rookie passen, en "Klussen in de buurt". | A2 kiezen of een dagklus |
| 10:00 | Het doel staat onderin. De speler heeft ±€400, weet hoe lopen, praten, een klus, sterren en verkopen werken. | verder spelen |

Hints verschijnen hooguit één per minuut, alleen als de speler het nog niet gedaan heeft, en zijn in de instellingen uit te zetten.

---

## 10. HUD en menu's

### 10.1 Vaste plekken

```
DESKTOP (1366×768 en groter)
┌──────────────────────────────────────────────────────────────────────┐
│[portret] €1.250  bank €8.400        ★★☆☆☆          ( minikaart 168 ) │
│ ▮▮▮▮▮▮▯ energie  ▮▮▮▮▮▮▮ gezondh.                   LOMBOK · 14:20 ☀  │
│                                                     ┌ melding ──────┐ │
│                                                     │ Zaak betaald  │ │
│                     [E · Praten met Ome Joop]       └───────────────┘ │
│                              (jij)                                    │
│                                                                       │
│        ┌──────────── A2 Wielen · Steel de scooter · 140 m ↗ ────┐      │
│        └──────── (in missie: stap · tijd · gezien-meter) ───────┘      │
│                                          [Telefoon J] [Kaart M] [Esc] │
└──────────────────────────────────────────────────────────────────────┘

TELEFOON STAAND (390×844)
┌────────────────────────────┐
│[p] €1.250 ▮▮▮ ▮▮▮  ★★  (96)│  bovenbalk 56 px, minikaart 96 px
│ A2 Wielen · 140 m ↗         │  opdrachtregel 40 px
│ (één melding schuift hier)  │
│                             │
│          (jij)              │
│                             │
│                     [☎ 48]  │  telefoon
│                     [⇧ 56]  │  rennen / instappen (wisselt)
│  ( stick, waar je   [● 72]  │  actieknop met label: "Praat", "Open", "Pak"
│    duimt, links )           │
└────────────────────────────┘
```

Regels: knoppen op telefoon minstens 44 px; de HUD beslaat staand hooguit 14% van de hoogte; naam en rang alleen in de
telefoon (geen afgekapte namen); de wijknaam komt bij binnenkomen één keer klein onder de minikaart, nooit groot over de
opdrachtregel (07 §3, beeld d19). Toetsenbalk alleen in het eerste kwartier, daarna in Esc → Bediening.

### 10.2 Meldingen op één plek

Eén wachtrij: desktop rechts onder de minikaart, telefoon onder de opdrachtregel. Hooguit twee tegelijk (telefoon één), 4 s
in beeld, daarna in Telefoon → Berichten → Meldingen. Grote banners (midden, 2,5 s) alleen voor: missie gelukt, missie mislukt
(met de reden), arrestatie, nieuwe wijk van jou. Krantenkoppen van De Stadsbode komen als melding, niet midden op de weg.

### 10.3 Kaart en navigatie

- **Minikaart** draait mee met de camera, toont doel (ruit), route (lijn), bekende personages, sterren-zoekgebied.
- **Grote kaart** (`M`): drie stadsdelen in hun kleur, wijken met eigenaar, alle bekende plekken met icoon. Lagen: Opdrachten,
  Plekken, Bezit, Verzameld. Legenda standaard dicht (knop "?"). Tik of klik op een plek: kaartje met wat je er doet en
  "Route" of "Snelreizen".
- **Route** = een lijn over de straat (bestaande stippen), en een pijl in de opdrachtregel met afstand.

### 10.4 Telefoon in het spel (`J`)

Acht apps, geen enkele opent het klikspel:

| App | Inhoud |
|---|---|
| Opdrachten | één lijst: actieve opdracht, verhaal (volgende per lijn), dagklussen, weekklussen, klussen (alle 72 + Kroonklussen), "Wat nu?" met drie voorstellen |
| Kaart | de grote kaart |
| Berichten | gesprekken met personages, meldingen-geschiedenis, De Stadsbode |
| Bank | saldo, laatste 20 transacties; VIP: storten en opnemen alleen bij een automaat of bank (de app wijst de dichtstbijzijnde aan); HR: alles overal |
| Bezit | woningen, zaken, schuilplaatsen, kavels; kopen bij de notaris (HR ook in de app) |
| Garage | je voertuigen, "laat brengen", taxi |
| Contacten | opdrachtgevers, crew, advocaat, helers; bellen = iets regelen (borg, crew, taxi) |
| Album | verzamelingen, prestaties, straatnaam en talenten, foto's |

Bovenin de telefoon: naam, rang, level, lidmaatschap. Instellingen via het tandwiel (camera, hints, geluid, kwaliteit).
De Bezorger (verhaalmodus) en "Naar het klikspel" staan in het Esc-menu, als echte wissel van spel, niet als laag.

### 10.5 Bank, kleding en de rest zonder klikspelscherm

Klikspelfuncties die je in de stad nodig hebt, verschijnen als **paneel** binnen in het gebouw: desktop rechts 440 px breed,
telefoon een onderblad van 75%. Het paneel gebruikt de onderdelen van de nieuwe klikspel-UI (ontwerp klikspel), dus dezelfde
regels en knoppen, maar je staat er in de wereld bij: aan het loket van de bank, voor de spiegel in de kledingzaak (je
personage draait mee in 3D), aan de toonbank bij de heler. Schermvullend zijn alleen minigames en de casinospellen (die
tonen je personage aan tafel). Pauzeren gebeurt via één vlag (`wereld.pauze(reden)`) die het paneel zelf zet, niet door het
scherm af te tasten (07 §3).

| Functie | Waar in de stad | Op afstand (telefoon) |
|---|---|---|
| Bank, deposito, beleggen | Onderbank, filialen, automaten (alleen storten en opnemen) | zien; HR ook handelen |
| Kleding | Kledingzaak, kast thuis of in een schuilplaats | HR: 3 opgeslagen sets wisselen |
| Training | 12 plekken (tabel 2.1) | – |
| Ontspannen | Markthal, koffiekar, spa, restaurant | – |
| Vastgoed en zaken | Notaris | zien; HR ook kopen |
| Wapens | Kogel & Zn | – |
| Witwassen | Wasserette (HR ook Kelderbank) | – |
| Casino | Casino Royaal, Gouden Draak | – |
| Familie | Familiehuis | berichten en oorlogsstand |

---

## 11. VIP tegenover High roller in de stad

| Onderdeel | VIP | High roller |
|---|---|---|
| Stadsdelen en wijken | alle 3, alle 14 wijken | plus Polderveld en de Privéhaven |
| Plekken met een deur | 50 | 60 (plus de 10 uit 2.2) |
| Verhaal | lijnen A, B, C en finale: 24 missies | plus lijn D: 32 missies |
| Klussen | alle 72 + 9 liquidaties + familiemissies | plus 12 Kroonklussen |
| Reis-missies | per trein | per jet: sneller, met een extra uitgang in de set |
| Dagklussen | 3 per dag | 4 per dag plus één HR-dagklus met dubbele beloning |
| Weekklussen | 2 | 3 |
| Voertuigen | fiets, scooter, eigen auto's, sloep, trein/pont/waterbus/taxi | plus speedboot, jacht, sportauto's en motor, helikoptertaxi |
| Snelreizen | trein €25 per rit | trein gratis, helikoptertaxi |
| Crew | 1 crewlid mee op een klus | 2 crewleden |
| Wijken tegelijk | 3 | 5 |
| Schuilplaatsen | 2 te huur + verdiende | 4 te huur + penthouse, suite, jacht |
| Woning | tot villa | plus penthouse met kluis zonder risico |
| Bank en vastgoed | zien in de telefoon, handelen ter plekke | alles in de telefoon |
| Kleding | wisselen thuis of in de winkel | plus 3 sets via de telefoon, eigen kledinglijn in De Kroon |
| Straatnaam-XP | +0% | +20% (bestaand) |
| Lidbonus buit in de stad | +5% (bestaand) | +10% (bestaand) |
| Casino | gelijk | gelijk (nooit betere kansen) |

---

## 12. Wat we hergebruiken en wat nieuw komt

Alles komt in de eigen map van de nieuwe stad (`public/stad2/`, engine-ontwerp). De verhaalmodus houdt zijn bevroren kopie.

### 12.1 Bestaande stad-code per bestand (op basis van inventaris 07)

| Bestand | Besluit | Wat precies |
|---|---|---|
| `stad-verhaal.js` | **logica overzetten** | stappenmotor wordt de basis van `spel/missie.js`; j1-j4, k1-k3, l1-l2 worden A1-A3, A5, B1-B3, C1, C6 |
| `stad-missions.js` | gedeeltelijk | formules voor D, kegels, tijdslimiet en bewakers naar `spel/vormen.js`; de 7 soorten en de koeriersterugval vervallen |
| `stad-police.js` | logica overzetten | sterren (naar 5), zicht, wegversperring, verstoppen, vluchten naar `spel/politie.js` |
| `stad-smeer.js` | overzetten | omkoopbaarheid en loonlijst van wijkagenten naar `spel/politie.js` |
| `stad-npc.js` | inhoud overzetten | soorten, portemonnee, getuigen, straatroof, gesprekskeuzes naar `spel/mensen.js` |
| `stad-volk.js` | inhoud inkrimpen | 72 bewoners naar 36 met rol (`data/bewoners.js`), band-logica blijft |
| `stad-wijk.js` | overzetten | respect, bazen, taggen, De Kooi; uitbreiden naar 14 wijken (`spel/wijk.js`) |
| `stad-doen.js` | overzetten | schaal (`zScale`, `witPE`), bankjes, automaten, vissen, uitkijken, dobbelen, optreden, foto (`spel/doen.js`); bakken naar één per blok met eigen tabel per stadsdeel |
| `stad-leven.js` | overzetten | dagklussen met filter (`spel/dag.js`), prestaties (53), taxi |
| `stad-geheim.js` | inhoud | 12 geheimen herplaatst, +12 nieuw (`data/geheimen.js`) |
| `stad-events.js` | inhoud | 4 gebeurtenissen + 10 nieuw (`spel/gebeurtenis.js`) |
| `stad-race.js` | overzetten | 4 routes naar 6 (`spel/race.js`) |
| `stad-vastgoed.js`, `stad-lots.js` | overzetten | kopen via notaris, kavels die groeien (`spel/bezit.js`); Oostland weg |
| `stad-nieuws.js` | overzetten | De Grachtenbode heet De Stadsbode, berichten als melding |
| `stad-naam.js` | overzetten | straatnaam, 30 levels, 12 talenten |
| `stad-hond.js` | overzetten in update 1 | hond, nu in het Maliepark |
| `stad-autos.js` | logica overzetten | eigen auto, inbreken, carjacken, werkplaats; tekenwerk nieuw (engine) |
| `stad-mini.js`, `stad-kraak.js` | vervangen | door het minigame-raamwerk (`MG.play`), met wereldpauze |
| `stad-vak.js` | overzetten | vakmanschap per klus |
| `stad-emote.js` | overzetten | 9 emotes |
| `stad-kit.js` | idee | dialoogkit wordt `ui/gesprek.js` |
| `stad-ui.js`, `stad-phone.js`, `stad-kaart.js` | **nieuw** | HUD, telefoon en kaart opnieuw (`ui/hud.js`, `ui/telefoon.js`, `ui/kaart.js`); kaartlagen als idee |
| `stad-keuze.js`, `stad-entry.js` (keuzedeel) | **weg** | keuze Stad/Verhaal en teaser met "Betalen kan nog niet" vervallen; de wissel komt in het klikspel |
| `stad-binnen.js`, `stad-interieur.js` | concept | blijven van het verhaal; de nieuwe interieurs gebruiken hetzelfde idee (aparte plek in de scène, eigen licht en botsing) in `spel/binnen.js` |
| `stad-fiets.js`, `stad-bezorg.js` | fiets-logica | fiets als stadsvoertuig; bezorgbaantje blijft van het verhaal |
| engine-bestanden (`stad-game`, `-gfx`, `-cam`, `-map`, `-cars`, `-sfeer`, `-sfx`, `-avatar`, `-face`) | engine-ontwerp | niet in dit ontwerp |

### 12.2 Nieuw

| Bestand | Wat |
|---|---|
| `stad2/data/plekken.js` | alle plekken met id, ankerpunten (`p`, `buit`, `bewaker`, `vlucht`), interieur, open-tijden, lidmaatschap |
| `stad2/data/klussen-stad.js` | per klus-id: vorm, plek, eigen regels (tabel 3.3) |
| `stad2/data/verhaal.js`, `kroon.js` | 32 verhaalmissies en 12 Kroonklussen als data |
| `stad2/data/bewoners.js`, `geheimen.js`, `verzamel.js`, `dag.js` | inhoud |
| `stad2/data/binnen/*.json` | interieurs, gebouwd uit 7 bouwdozen |
| `stad2/spel/missie.js` | motor: stappen, tussenstand, gezien-meter, uitslag |
| `stad2/spel/vormen.js` | 19 vormen: `VORM[naam](klus, plek, D) → stappen[]` |
| `stad2/spel/actie.js` | één actietoets met zichtbare voorrang en keuzerad |
| `stad2/spel/politie.js`, `bajes.js`, `ziekenhuis.js` | hoofdstuk 6 |
| `stad2/spel/crew.js`, `voertuig.js`, `snelreis.js`, `bezit.js`, `binnen.js` | hoofdstukken 7 en 8 |
| `stad2/ui/hud.js`, `paneel.js`, `melding.js`, `telefoon.js`, `kaart.js`, `gesprek.js`, `uitslag.js` | hoofdstuk 10 |
| `stad2/spel/start.js` | de eerste tien minuten |

**Gegevensvorm** (één sleutel in de spelstand, vervangt de 17 losse `S.stad*`; database begint leeg):

```js
S.stad = {
  v: 1,
  plek:    { x: 1325, z: 410, binnen: null, deel: 'dom' },
  doel:    'A2',                                   // actieve opdracht, null = vrij
  missie:  { id: 'A2', stap: 3, cp: 2, data: {}, t0: 0 },   // lopend, met tussenstand
  verhaal: { A: 1, B: 0, C: 0, F: 0, D: 0 },        // afgerond per lijn
  dag:     { d: '2026-12-10', lijst: ['vis3', 'heler3', 'bord2'], klaar: [], reeks: 0 },
  week:    { w: '2026-W50', lijst: [], klaar: [] },
  wijk:    { lombok: { resp: 12, van: null } },
  band:    { joop: 10 },
  crew:    [ { id: 'sanne', rol: 'chauffeur', lv: 1 } ],
  zak:     [ { soort: 'krat', waarde: 46 } ],      // heelwaar, weg bij arrestatie
  schuil:  [ 'werfkelders' ],
  sleutels:[ 'station.kluis12' ],
  verz:    { koffer: [], kijk: [], vis: {}, tag: [], geheim: [] },
  naam:    { lv: 1, xp: 0, tal: [] },
  inst:    { cam: 'schouder', hints: true }
}
S.gezocht = { n: 0, tot: 0, bron: '' }             // gedeeld met het klikspel
```

Plek en vorm, voorbeeld:

```js
PLEK['lombok.yilmaz.achter'] = { deel: 'dom', wijk: 'lombok', p: [1512, 712], binnen: null,
  buit: [[1515, 716], [1509, 720]], bewaker: [[1530, 705]], vlucht: [[1480, 700]], open: null, lid: 'V' }
KLUS_STAD.flessen = { vorm: 'graai', plek: 'lombok.yilmaz.achter', bewaker: 'bezorger' }
VORM.graai = (c, plek, D) => [
  { s: 'go', p: plek.p },
  { s: 'wait', tot: 'onbekeken' },
  { s: 'mini', spel: 'lookout', D },
  { s: 'carry', n: 1 },
  { s: 'weg', r: 60 } ]
```

---

## 13. Fasering

Omvang in bouwersdagen (bd) voor gameplay, inhoud en UI. Engine, modellen en texturen staan in het engine-ontwerp.

### 13.1 Lancering: dit moet er zijn om af te voelen

| Onderdeel | Omvang |
|---|---|
| Kaartindeling: 14 wijken + 2 HR-gebieden, plekken, routes, verkeer, voetgangersverdeling | 20 bd |
| Interieurs: 7 bouwdozen, ±30 B-interieurs en ±30 H-interieurs inrichten, 2 reis-sets | 34 bd |
| Missiemotor, 19 vormen, alle 72 klussen geplaatst, liquidaties, familiemissies | 40 bd |
| Verhaal: 32 missies (A, B, C, finale, D) met teksten | 48 bd |
| Kroonklussen (12) | 12 bd |
| Dag- en weekklussen met filter | 6 bd |
| Gebeurtenissen (14) | 6 bd |
| Geheimen: de 12 bestaande herplaatst; verzamelingen (koffers, uitkijk, vissen, tags, album) | 7 bd |
| Politie 0-5, arrestatie, Politiebureau, Bajes, ziekenhuis | 12 bd |
| Bezit, schuilplaatsen, garages, kavels | 10 bd |
| Bewoners (36), voorbijgangers, interactie en keuzerad | 12 bd |
| Wijken en 14 wijkbazen | 8 bd |
| Voertuigen: fiets, scooter, auto, sloep, speedboot, jacht, snelreizen (trein, pont, waterbus, taxi, heli als filmpje) | 14 bd |
| HUD, meldingen, telefoon, kaart, panelen | 18 bd |
| Eerste tien minuten | 5 bd |
| Teksten nalopen (eindredactie) | 8 bd |
| Testen en balans (alle 72 klussen gespeeld op telefoon en desktop) | 15 bd |
| **Totaal lancering** | **±275 bd** (met 4 bouwers ±14 weken naast de engine) |

### 13.2 Update 1 (±6 weken na de lancering)

| Onderdeel | Omvang |
|---|---|
| 12 nieuwe geheimen | 5 bd |
| Straatraces van 4 naar 6 | 4 bd |
| Hond (Maliepark) | 3 bd |
| Tram rijdbaar, motor voor VIP | 6 bd |
| 2 extra reis-sets (Genève en Londen eigen indeling) | 6 bd |
| Stadsevenementen die op hetzelfde moment voor iedereen gelden (transport, veiling, razzia) via de server | 12 bd |

### 13.3 Later

Seizoen 2 van het verhaal (een nieuwe lijn per stadsdeel), meer Kroonklussen, spelers die elkaar zien in de stad (zie vragen).

---

## Raakvlakken

| Ontwerp | Ik heb nodig | Ik lever |
|---|---|---|
| Engine Pixelstad | kaartformaat met plekken en ankerpunten; interieurs als aparte plek in de scène; `wereld.pauze(reden)`; snelreis-overgang; boten op water; schaal mens 1,80 m | kaartindeling (1, svg), lijst interieurs en bouwdozen (2, 12), voertuiglijst (8) |
| Klikspel kern | één bron voor klusdata en regels (`crimeResolve`, `crimeFail`, `crEn`, `crimeCd`) zonder DOM; `S.gezocht` als gedeeld veld; nieuwe klusnamen uit 3.3; paneel-onderdelen van de nieuwe UI; de wissel klikspel ↔ stad | stadsfactor 1,4 en prestatie (3.1); hoe sterren hitte worden (6.1) |
| Geld en bezit | prijzen woningen (incl. penthouse), kluisplafond, schuilplaatshuur, kliniekprijs, borgformule, akkoord op stadsfactor 1,4 | waar elk zaaktype en elke woning in de stad staat (7) |
| Minigames | `MG.play` met wereldpauze, de spellen uit 3.2, nieuwe kleine spellen (heftruck, tackelen, losrukken), latentiecorrectie | welke minigame bij welke vorm (3.2, 3.3) |
| Karakter en kleding | `persoon*` voor 3D en minigames; kleding-effecten die in de stad werken (gezien-meter, getuigen, deurman De Kroon); 3 stukken voor de koffer-verzamelingen | lijst plekken waar je jezelf ziet (3.1, 6.2, 10.5) |
| Casino | casinospellen als scherm in het casino-interieur, met personage aan tafel | interieur Casino Royaal en Gouden Draak |
| Website en lidmaatschap | tier alleen van de server; menukaart-teksten | tabel 11 |

## Bouwvolgorde

1. **Gegevens en motor**: `data/plekken.js` (proefwijk Lombok), `spel/missie.js`, `spel/vormen.js` (graai, aanspreken,
   slot), `spel/actie.js`, `ui/hud.js`, `ui/melding.js`, `ui/uitslag.js`. Test: flessen en bedelen spelen in Lombok.
2. **Eerste tien minuten** op de proefwijk: `spel/start.js`, A1, Het Gat-interieur, Rooie Ron, `spel/politie.js` (1-2 sterren).
3. **Domstad compleet**: alle Domstad-plekken, interieurs, klussen van Rookie tot Inbreker, lijn A, `ui/telefoon.js`,
   `ui/kaart.js`, `ui/paneel.js` (bank, kleding), `spel/dag.js`.
4. **Maashaven**: haven, boten (`spel/voertuig.js`), smokkel- en onderscheppen-vormen, lijn B, De Kaap, Waalhaven.
5. **Grachtengordel**: grachten, casino, museum, sluipen, grote kraak, lijn C, finale.
6. **High roller**: 10 plekken, lijn D, Kroonklussen, heli, jacht, `spel/crew.js` met 2 plaatsen.
7. **Rest**: politie 3-5, Bajes, ziekenhuis, bezit, wijkbazen, gebeurtenissen, geheimen, verzamelingen, reis-sets.
8. **Eindronde**: teksten, balans, alle klussen op twee telefoons en een desktop.

## Hoe we testen dat het af is

1. Elk van de 72 klussen start, speelt en eindigt (gelukt, mislukt, afgebroken) op telefoon en desktop; geen twee klussen met
   dezelfde vorm én plek (script controleert `KLUS_STAD`).
2. Elke klusnaam past bij zijn plek (lijst nagelopen door de eindredacteur).
3. Een nieuwe speler bereikt in een Playwright-run zonder hulp binnen 10 minuten het einde van A1 en de eerste klus; nooit
   meer dan één venster tegelijk open (DOM-telling).
4. Tijdens elke schermvullende minigame beweegt geen bewaker en loopt geen missieklok (test leest posities voor en na).
5. Herladen midden in een verhaalmissie gaat verder bij het laatste punt; herladen in een klus zonder alarm kost niets.
6. Elke deur in de stad leidt naar een interieur of zegt waarom hij dicht is; `location.hash` verandert nooit in `/stad`.
7. Eén sterrenschaal in de HUD; sterren worden hitte bij uitloggen.
8. Een VIP-account ziet 50 open deuren en 10 dichte met uitleg; een HR-account 60. Lijn D, Kroonklussen en HR-voertuigen
   alleen voor HR; tier komt van de server.
9. Dagklussen bevatten nooit iets wat de speler niet kan doen (test met een Rookie zonder auto, wapen of zaak).
10. Geen tekst met "beta", "Nog niet binnen", "Hier is nog niets te doen", gedachtestreepjes of verwijzingen naar echte plekken
    buiten de stad (behalve reis-missies).
11. HUD staand ≤ 14% van de hoogte, knoppen ≥ 44 px, geen overlappende elementen bij 360×640 tot 1920×1080 (schermafbeeldingen).

## Vragen voor de eigenaar

1. **Gratis spelers**: mogen zij één keer de eerste tien minuten (A1 en de eerste klus) in de stad spelen als proefrit, of alleen
   een uitleg met beelden?
2. **Herkenbare namen**: mag de stad namen gebruiken als Domtoren, Damplein, De Maas, Het IJ en De Hef (aardrijkskunde, geen
   merken), of wil je overal verzonnen namen?
3. **Andere spelers in de stad**: willen we later spelers elkaar laten zien (samen een kraak, wijken tegen elkaar)? Dat bepaalt
   nu al of wijkbezit per speler of gedeeld wordt opgeslagen.

## Bezwaar tegen de koers

Geen. Eén kanttekening voor de planning: ±275 bouwersdagen voor de inhoud is veel. Als er moet worden gesneden, dan liever
Kroonklussen en lijn D gedeeltelijk naar update 1 dan een stadsdeel minder, maar dan moet High roller bij de lancering op
een andere manier zichtbaar meer hebben (dat zijn dan minimaal de 10 plekken, voertuigen en gemak uit tabel 11).
