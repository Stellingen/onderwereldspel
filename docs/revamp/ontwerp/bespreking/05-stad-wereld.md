# Bespreking 05 · Pixelstad: wereld en gameplay

Voorzitter van de bespreekronde voor wereld en gameplay van de Pixelstad. Gelezen: `BRIEF.md`, `00-koers.md`,
`LEESMIJ-ontwerpers.md`, het concept `05-stad-wereld.md` (v1) met `05-stad-kaart.svg`, de tien adviezen in
`specialisten/05-stad-wereld/`, `01-spel-economie.md` met `bespreking/01-spel.md`, en `04-stad-engine.md`. Een bespreking van
04 staat er nog niet; waar 04 iets anders zegt dan de adviezen, staat dat hieronder bij het onderwerp.

Afkortingen: **C** = concept 05 v1. **L** = leveldesign (advies 01), **M** = missieontwerp (02), **R** = Rotterdam (03),
**U** = Utrecht (04), **A** = Amsterdam (05), **B** = bewoners (06), **P** = politie (07), **H** = HUD, kaart en telefoon
(08), **I** = interieurs en winkels (09), **LD** = inhoud en leden (10). **E** = ontwerp 01 (spel en economie), **E-b** = de
bespreking daarvan, **T** = ontwerp 04 (engine).

De besluiten zijn verwerkt in `05-stad-wereld.md` versie 2 en `05-stad-kaart.svg` versie 2.

## 0. Vastgestelde besluiten van de groepseigenaar

Deze zes staan vast en zijn niet besproken, alleen uitgewerkt:

1. Kaart 2048 × 1536 m (16 × 12 chunks van 128 m), indeling van L: Amsterdams deel noordwest, Utrechts deel noordoost,
   Rotterdams deel zuid.
2. Leden kopen geen kans en geen buit. Stadsfactor 1,4, lidbonus op buit en beloningen die als percentage in geld doorwerken
   vervallen. Leden krijgen tempo, gemak, toegang en inhoud.
3. Ontwerp 01 bepaalt wat een klus is en wat hij oplevert (60 klussen). De stad bepaalt waar en hoe, met 8 motoren uit M.
4. Eén schaal voor gezocht: de hitte uit 01, met in de stad een aparte jacht zoals in P. De politie speelt nooit vals.
5. Plaatsnamen en merken zijn verzonnen; bakens roepen het gevoel op zonder een bestaand gebouw na te tekenen.
6. Elke deur leidt naar binnen of is geen deur; het klikspelscherm valt nooit over de wereld.

## 1. De voorstellen in het kort

| # | Onderwerp | Voorstel | Bron |
|---|---|---|---|
| 1 | Kaart | 2048 × 1536 m als L; Ring langs de zuidrand van de Soendabuurt; 14 wijken, De Tuinen en Graanbuurt als buurt met eigen stijl | besluit 1, L, U, A, R |
| 2 | Amsterdams deel | vier halve ringen rond Centraal (straal 120 / 195 / 270 / 345 m), de Amel erdoor, geen gebouw boven 25 m binnen de buitenste ring, torens alleen in de zuidoosthoek | A, L |
| 3 | Utrechts deel | De Wachter 95 m met twee vierkante blokken en een achtkantige open lantaarn; werf 29 m op twee hoogtes met een tweede navlaag; spoordijk door de Soendabuurt met drie tunneltjes | U |
| 4 | Rotterdams deel | Reigerbrug met pyloon 96 m; Graanbuurt als volkswijk met stadion en metro op palen (decor); watertaxi met 8 steigers bij de lancering; vier torenstijlen | R |
| 5 | Bakens | bakenmist 0,25 × de stadsmist; drie maten bakens; weenie-straten op elk groot baken | L, U |
| 6 | Snelheden | één tabel (T leidend): lopen 2,0, rennen 5,5, sprint 7,5 m/s; politie te voet 6,0 tot 7,2 m/s | L, P |
| 7 | Dichtheid | 14 kernen van ±6 ha; ≥ 4 deuren per kern, iets om op E te drukken binnen 80 m, aanloop van een klus ≤ 60 s | L, M |
| 8 | Plekken | VIP 58 plekken met een deur (35 interieurs, 23 hallen), High roller 68 plus 6 achterkamers; 2 reis-sets | I, L |
| 9 | Klussen | de 60 van 01 op 8 motoren; 12 Kroonklussen voor HR; 12 huurmoordcontracten licht bij de lancering | besluit 3, M, E-b |
| 10 | Geld in de stad | geen stadsfactor (1,0), prestatie via de score `s` van 01; beschermgeld kost energie; verhaal levert geen geld | besluit 2, M, LD |
| 11 | Bewoners | 49 in twee lagen (21 hoofdpersonages, 28 wijkfiguren), 42 buren uit een zaad, drie lagen gedrag, één prikkelbus | B |
| 12 | Politie | sterren = hitte van 01, jacht apart, tabel per ster van P, kenmerken in plaats van "−1 ster" | besluit 4, P |
| 13 | HUD | dynamische HUD van H, opdrachtregel en meldingen bovenin, 8 apps, actieknop met zichtbare voorrang | H |
| 14 | Lidmaatschap | High roller volledig bij de lancering, etalageregel, proefrit, één proefweek van 7 dagen, afloop zonder verlies | LD |
| 15 | Ritme | één dagelijkse lijst (dagdoelen van 01, 3 voor iedereen, tot 2 als stadsvariant), contracten, wijkaanval, tijdrit, maandlaag vanaf update 1 | LD, E-b |
| 16 | Omvang | lancering 421 bd, update 1 47 bd, later 83 bd plus 7 bd per maand | alle adviezen |

## 2. Toets per advies

| Advies | Wat het concept al goed doet | Wat het advies beter doet en overgenomen wordt | Wat niet wordt overgenomen, en waarom |
|---|---|---|---|
| L leveldesign | water als grens, stations als knopen, De Hef en pont als knelpunt, start in het midden, geheimen zonder markering | één kaartmaat, kernen met een dichtheidsnorm, bakenmist, weenie-straten, drie uitgangen per stadsdeel, reserveterrein binnen de rand, Het Gat 90 m van het perron | de norm "≥ 1 deur per 100 m gevel" (onhaalbaar met 58 deuren, zie §4); Atrium als groot baken van Amsterdam (dat wordt de Noorderkerktoren, A) |
| M missieontwerp | wereld stil tijdens een minigame, eerlijke startplekken, alarm als achtervolging, uitslagkaart, `VORM(...)` als bouwvorm | 8 motoren, tijdsbudget in vier fasen, moeilijkheid op twee assen, varianten met zaad, falen zonder wachttijd, één minigame per kern, 01 als bron | niets; alle vijf beslispunten zijn overgenomen |
| R Rotterdam | wijkkeuze, water als rand, drie bruggen, `boulevard-rdam`, passende plekken | verzonnen namen, Graanbuurt, watertaxi, pyloon 96 m, wederopbouw in lichtgeel, vier torenstijlen, nachtbeeld | Graanbuurt als eigen wijk (buurt van De Haak, zie §3.4); Rotterdamse maten op de oude kaart (omgerekend naar de nieuwe) |
| U Utrecht | eigen werk, werven als speelbaar idee, postkantoor als bank, start op het station, fietsen | torenvorm met achtkantige lantaarn, werf 29 m, tweede navlaag, spoor dóór de volkswijk, De Weide als tweede plein, pleister in het palet, fietsen als levende laag | 2400 × 1600 als leidende kaart (besluit 1); bakenmist 0,2 (wordt 0,25) |
| A Amsterdam | palet, bouwdoos, klinkers en paaltjes, nacht met ramen | halve ringen rond het station, zichtlijnregel, hoge stoepen, scheve panden, woonboten, verzonnen namen met knipoog | De Tuinen als 15e wijk (wordt buurt van De Gordel); stralen 150-405 m (passen niet op 2048 m, worden 120-345) |
| B bewoners | getuigenformule, herkenning, `wallet/tough/call`, emote-reacties | 49 in twee lagen, doel-lopers in plaats van dwalen, prikkelbus, budget per LOD, roosterregel, gesprekken met hooguit 3 keuzes | marktdag met +20% buit en Ron die 10% beter koopt (geld als percentage, besluit 2) |
| P politie | één schaal 0-5, zoekgebied, uitwegen, aanhouding in de wereld | sterren = hitte, jacht als laag, kenmerken, tabel per ster, geen kennis zonder waarneming, flow field, onderblad bij aanhouding | snelheden in absolute m/s (omgerekend naar de snelheidstabel van T, zie §6) |
| H HUD | één wachtrij, opdrachtregel met afstand, actieknop met label, panelen | dynamische HUD, alles bovenin, minikaart met snelheidsstraal, 3 zoomstanden, ontdekstanden, dicht in drie soorten, stil lidmaatschap | niets; afwijkingen van 03 staan bij de groepseigenaar |
| I interieurs | B/H/buiten, dichte deur met reden, paneel, pauzevlag | regel B of H, H-hallen in de chunk, sas-regel, camera per ruimte, bouwdoos met maten, eerlijke telling (53 B, 18 H, 92 bd), HR-achterkamers | alle 53 B bij de lancering (7 gaan naar H of update 1, zie §4) |
| LD leden | dichte HR-deur met één regel, dagklusfilter, geheimen zonder markering | vijf regels voor geld, HR volledig, etalageregel, D1 als gast, proefrit en proefweek, afloopregels, maandlaag, gerucht van de dag | 4 en 5 dagdoelen voor leden (E-b: 3 voor iedereen) |

### 2.1 Wat eruit gaat en wat blijft, per advies

| Advies | Eruit | Blijft |
|---|---|---|
| L | banden-indeling van T, 2400 × 1600, Rijnstad aan twee kanten van de Maas, landingsbaan buiten de kaart, "te voet ±7 minuten", lege helften van Blaakhaven en Maliekwartier | water en Ring als randen, L-vorm, start op het station, spoor als snelreis, brug en pont als knelpunt, werfkelders, geheimen zonder markering |
| M | 19 vormen als aparte code, schermvullende minigame bovenop sluipen, tijdslimiet als standaarddruk, stadsfactor en lidbonus, `S.pendingGame`, `KIND`/`LOC`/`ZLOC` | plek per klus met eigen regel, eerlijke start, wereld stil tijdens een minigame, alarm als achtervolging, uitslagkaart, stappenmotor |
| R | Kubussen in Katendrecht, echte namen, donkerbruine wederopbouw, generieke glazen dozen, Delfshaven met smalle gevels | alle wijken en plekken, drie bruggen in drie kleuren, `boulevard-rdam`, kranen, koele tint, lijn B in De Kaap |
| U | rechte Werfgracht, toren met drie vierkante geledingen, viaduct midden door de volksbuurt, rechthoekige Singel, vaste kelderboog, baksteen zonder pleister | werven met kelders, toren als baken, start op het station, bank in een postkantoor, fietsen, studenten, markt, Rijnstad als plek voor je huis |
| A | rechte gracht zonder eind, glazen torens in het grachtzicht, kwartbogen, stegen van 5 m, tweede plek van het museum, rode voordeuren | palet en bouwdoos van T, klinkers en paaltjes, groene lantaarn van 5 m, ophaalbrug, woonboten, pont, nacht met ramen |
| B | dwalen, spawnen in beeld, O(n²)-zoekwerk, menu met 9 keuzes, Amsterdam-grappen, wijkalarm op echte tijd, Van Gelder en Wout als personage | getuigenformule, band en herkenning, `wallet/tough/call`, emote-reacties, oma helpen, de beroofde die later belt |
| P | stadsterren 1-3 en `S.wanted`, kennis van je plek zonder zicht, kansworp bij verstoppen, Dijkstra per auto, klikspelvenster bij gepakt, vaste +3 XP, sterren naar hitte bij uitloggen | kegel met nacht, laatste plek, aanrijtijd per wijk, auto's alleen op de weg, verstoppen, versperring met rammen, wolkjes, sirene met richting, omkopen |
| H | rij van vier knoppen, HUD-kaart met lidbonus-chip, grote wijknaam, krantenkoppen midden in beeld, labels boven het doel, 23 apps in 4 mapjes, aparte renknop, roze route | draaiende minikaart met N-merk, randpijl, vorm-kleur-icoon, clusters, stippenroute, ver duwen is rennen, onderbalk van de telefoon |
| I | klikspelscherm achter een deur, handgeschreven bouwcode, `hoger` en `LMUL`, interieurs op x ≥ 5000, deuren zoeken met een timer, stations als interieur, "binnen is veilig" | iris rond het personage, wegzakkende muren, actieplekken, toestanden, `F.*` als begin van de catalogus, voorladen en poppenhuiscamera |
| LD | lidbonus, Kroonklus ×1,2, HR-dagklus ×2, zes percentagebeloningen, aparte stadslijst, dagelijks respectverlies, "Betalen kan nog niet", elke aftelklok | HR-plekken, lijn D, Kroonklussen, voertuigen, dichte deur met één regel, dagdoelfilter, geheimen zonder markering, album met aantallen |

## 3. De kaart en de wijken

### 3.1 Maat en indeling

**C**: 2400 × 1600 m, "19 × 13 chunks" (valt niet samen met de rand), L-vorm. **T** §0.3: 2048 × 1408 m in banden.
**L**: 2048 × 1536 m als L, met kaders per wijk en een rand die vastligt. **U**: wil de kaart van C leidend. **A** en **R**
rekenen op de maten van C. Besluit 1 kiest L; het werk zit nu in het omrekenen van de stadsadviezen naar de nieuwe kaders.

Gevolgen voor de stadsadviezen, door mij nagerekend:

- **Amsterdam** krijgt 1024 m breed en 448 m diep (z 208-656) tussen het Y en de Ring. De stralen van A (150-405 m rond een
  middelpunt op x 700) passen niet: de buitenste ring zou op x 1105 in De Vaart en op z 613 tegen de Ring lopen, zonder ruimte
  voor park, markt en zakenwijk. **Voorstel:** middelpunt op Centraal (600, 208), stralen 120 / 195 / 270 / 345 m (ringafstand
  75 m, blok tussen twee grachten ±33 m: twee rijen panden van 12-14 m zonder tuin). De buitenste gracht reikt tot z 574 en
  x 255-945. Buiten de ringen blijven over: De Tuinen in het westen (x 0-240), Lindenpark en Museumplein in het zuidwesten,
  de Lange Markt in het zuiden (z 585-650) en de zuidoosthoek (x 900-1024, z 440-656) voor De Zuidkant.
- **Utrecht** krijgt 984 m breed. De kaders van L (Stationskwartier x 1064-1344, Domkwartier 1344-1728, Laankwartier
  1728-2048, Soendabuurt 1064-1728 × 544-800, Rijnstad 1728-2048 × 544-928) laten de werf, De Weide, de Singel met bolwerken
  en De Wachter op (1600, 380) toe.
- **Rotterdam** krijgt de zuidstrook. De Maas wordt 144 m (z 928-1072), oost van de Ringbrug 96 m met uiterwaarden (L). De
  Reigerbrug komt op x 736, Wielhaven 0-512, Kop van de Maas 512-832, De Haak 832-1408 met de Graanbuurt in het zuiden.

### 3.2 Waar de Ring loopt

**L**: Ring verhoogd van x 0 tot 1180 op z 656-688, dan een boog naar x 1408-1440, met een viaduct over de westkant van Lombok.
**U**: het snelwegviaduct midden door Lombok moet weg, naar de zuidrand, met garages en een skateveld eronder; het spoor moet
juist dóór de wijk als spoordijk met tunneltjes.

- *Sterkste argument L*: de Ring is de rand tussen Amsterdam en Rotterdam en moet zo kort mogelijk naar de oostelijke
  Maasbrug; een viaduct over een volksbuurt is ook Utrecht.
- *Sterkste argument U*: het Utrechtse gevoel zit in het spoor dat de stad snijdt ("door het tunneltje kom je in een andere
  wereld"); twee grote wanden (dijk en viaduct) door één kleine wijk maken hem onleesbaar.

**Voorstel:** beide. De Ring loopt van west naar oost op z 656-688, kruist De Vaart, buigt naar de zuidrand van de Soendabuurt
(z 784-816) en gaat bij x 1408-1440 naar het zuiden over de Ringbrug. Het spoor loopt vanaf Domstation als dijk van 6 m op
x ±1170 door de Soendabuurt naar het zuiden, met drie tunneltjes en één overweg. Zo ligt de westrand van de wijk (markt langs
De Vaart, Het Gat, de eerste tien minuten) tussen het water en de dijk, en de rest erachter. Het viaduct is de grens met
Blaakhaven, zoals L wil.

### 3.3 Amsterdams deel: halve ringen en geen glazen torens in het grachtzicht

**C**: drie kwartbogen met rechte staarten (svg), Damplein tussen ring 1 en 2, torens van De Zuidkant midden in het stadsdeel.
**A**: halve ringen rond het station zijn hét kaartbeeld; de rechte gracht zonder eind en de glazen torens achter de gracht in
de proefbeelden breken het gevoel het meest; ook hoge stoepen, scheve panden, woonboten, bruglampjes en fietsen ontbreken.
**L**: Amsterdam mist een groot baken; Noorderkerktoren van 85 m aan de buitenste gracht.

Overgenomen: de vier ringen (§3.1), de Amel als rivier door de ringen met de Smalle Brug, het Damplein binnen de Binnensingel aan
de Stationsrak, de Noorderkerktoren (80-85 m) aan de Gravengracht als groot baken, de Tolpoort waar de Amel de Binnensingel
raakt, de zichtlijnregel (binnen de Gravengracht niets hoger dan 25 m behalve kerktorens en het paleis), de gevelverdeling
per buurt en de bouwregels (hoge stoep, voorover hellen, ramen die naar boven lager worden).

**Botsing: De Tuinen als eigen wijk.** *A*: zonder Jordaan mist de buurt waar Amsterdammers zelf wonen. *Tegen*: elke wijk kost
een baas, een wijkagent en een kern op de norm (L), en de bewonerstelling van B (49) rekent met 14 wijken. **Voorstel:** De
Tuinen wordt een buurt van De Gordel met eigen gevelverdeling, straatraster 15° gedraaid, markt en bruin café; geen eigen baas.

**Botsing: Stadsmuseum.** *L*: in De Zuidkant, voor de dichtheid daar. *A*: aan het Museumplein bij het Lindenpark (De Gordel).
De Zuidkant heeft in v2 al casino, Atrium, Centrale Bank, kliniek, De Kroon en Autosalon. **Voorstel:** A, Museumplein aan de
zuidrand van De Gordel; het Paleis blijft op het Damplein (Lichtkwartier).

**Torens.** De Zuidkant krijgt de zuidoosthoek (x 900-1024, z 440-656), zo ver mogelijk van de ringen en tegen de Ring. Torens
daar hooguit 90 m (Atrium) en 105 m (tweelingtorens), met een zichtkegeltoets in `controleer.js` vanaf elk grachtvak: komt een
toren boven de daklijn in beeld, dan zakt hij of schuift hij op. Dit is de enige manier om A's eerste punt hard te maken.

**Het Y** is 96 m (L). A wil 130-150 m; dat past niet. **Voorstel:** 96 m met lichte nevel op de overkant (A's alternatief).

### 3.4 Rotterdams deel: Zuid als volkswijk, watertaxi's

**C**: Maashaven is haven, glas, De Kaap; Kubussen in Blaakhaven (T: in Katendrecht). **R**: Zuid ontbreekt als volkswijk;
watertaxi is het meest Rotterdamse vervoer; wederopbouw is lichtgeel, niet donkerbruin; generieke glazen dozen moeten vier
vaste torenstijlen worden; echte namen eruit.

Overgenomen: Graanbuurt (portiekblokken, markt, metro op palen als decor, Maasstadion), Schildersstraat, Hofsingel van 52 m,
Parkmast bij de Maasbuis, Blaakse Kom met het Witte Torentje en De Dobbelstenen, voetbrug tussen Hotel Holland en De Haak,
watertaxi met 8 steigers, vier torenstijlen en de wederopbouwstijlen in `stijlen.json`, nachtbeeld met obstakellichten.

**Botsing: Graanbuurt als wijk.** *R*: De Kaap in tweeën delen kost geen kaartruimte. *Tegen*: zelfde als De Tuinen; en De
Haak is met 27 ha (L) de grootste wijk, dus de buurt helpt de dichtheid ook zonder eigen baas. **Voorstel:** buurt van De Haak,
met de kern van de wijk op het schiereiland en een tweede, kleinere kern op de markt van de Graanbuurt.

**Botsing: pyloon 120 of 96 m.** *L*: één hoogte in beide ontwerpen, 120 m, als groot baken naast de Kaaitoren. *R*: de
verhouding pyloon tot overspanning (0,49) maakt de brug herkenbaar; over 144 m water is de overspanning ±196 m, dus 96 m;
een pyloon van 120 m oogt dan als een andere brug. **Voorstel:** 96 m. Het grote baken van Maashaven is de Kaaitoren (140 m);
de brug wordt herkend aan zijn knik, niet aan zijn hoogte. T §4 en §5.9 gaan van 120 naar 96 m.

**Watertaxi.** LD en R willen hem bij de lancering; L heeft hem niet. De boot bestaat al als speedboot (T §7.1).
**Voorstel:** lancering, 8 steigers (Delfshoek, Parkmast, Blaakse Kom, Hotel Holland, Privéhaven, De Haak, Wielhaven,
Rijnoever), komt in 20-40 s. VIP betaalt `1 × W(r)` per rit, HR niets (gemak). Tot 3 sterren een uitweg (P), vanaf 4 niet.

### 3.5 Utrechts deel: toren met achtkantige top, werven op twee hoogtes

**C** en **T**: toren 90 of 95 m met drie vierkante geledingen; Werfgracht recht, 18 m (C) of 33 m (T); werfkelders als vaste
bogen om de 4,5 m; nav-raster met één vloerhoogte per cel. **U**: twee vierkante blokken plus een achtkantige open lantaarn;
werf 29 m gevel tot gevel met straat ±0, werf −3,6 en water −4,3; kelderbreedtes per pand; tweede navlaag alleen onder bruggen en
bij kelderingangen; Werfgracht met knikken, breed met bomen en smal zonder; De Weide als tweede plein.

Alles overgenomen, met één wijziging: U wil bakenmist 0,2, L 0,3 (§3.6). De speelregels van U voor de werf (agenten zien de
werf alleen binnen 8 m van de balie, geen auto's beneden, 1 op 6 kelders is een doorgang, bierboot als dekking) komen in v2
§1.5. De tweede navlaag is werk voor T (§3.5 daar).

### 3.6 Bakens en mist

**L**: bakenmist 0,3 × stadsmist; De Maastoren op 1 km overdag 46% mist. **U**: 0,2; dan blijft 76% over op 1 km en 54% op 1,5 km.
- *Sterkste argument L*: te weinig mist maakt de bakens vlak en neemt diepte weg.
- *Sterkste argument U*: de diagonaal van de kaart is 2,5 km; een toren die je op 1,5 km niet meer leest, is geen kompas.

**Voorstel: 0,25.** Met `FogExp2` overdag (0,0026) is dat ρ = 0,00065: op 1 km 34% mist, op 1,5 km 61%. Lampen op bakens
hooguit 50% mist (L). 's Nachts dragen de lichten het baken (aangelichte Wachter, rode kroon van de Kaaitoren, klok van de
Noorderkerk, kabels van de Reigerbrug).

### 3.7 Namen

C gebruikt veel echte namen (Domtoren, Maastoren, Markthal, Maastunnel, De Hef, Waalhaven, Lombok, Delfshaven, De Kaap, het IJ);
01 noemt in klusnamen de Dam, Wassenaar, de P.C. Hooft, de Zuidas, Schiphol, Noord en de haven van Rotterdam. Besluit 5 zegt
verzonnen. Ik neem de namen van A, R en U over en vul aan waar ze iets open lieten:

| Echt of in C | v2 | | Echt of in C | v2 |
|---|---|---|---|---|
| Het IJ | het Y | | Domtoren / Domplein | De Wachter / Torenplein |
| Amstel | de Amel | | Neude | De Weide |
| Westertoren | Noorderkerktoren | | Oudegracht | Werfgracht |
| Munttoren | Tolpoort | | Lombok | Soendabuurt |
| Jordaan | De Tuinen | | Maliekwartier, Malielaan | Laankwartier, Lange Laan |
| Vondelpark | Lindenpark | | Maastoren | Kaaitoren |
| Albert Cuyp | Lange Markt | | Zwaanbrug | Reigerbrug |
| Damrak / Kalverstraat | Stationsrak / Schapenstraat | | De Hef / Maastunnel | De Takel / Maasbuis |
| Herengracht, Keizersgracht, Prinsengracht | Regentengracht, Koningsgracht, Gravengracht | | Markthal / Kubussen | De Etensboog / De Dobbelstenen |
| IJtunnel | Y-tunnel | | Waalhaven / Delfshaven / De Kaap | Wielhaven / Delfshoek / De Haak |

De stadsdeelnamen Grachtengordel, Domstad en Maashaven staan in vijf ontwerpen (01 gebruikt ze ook voor fondsen) en zijn geen
plek die we natekenen. Ik houd ze, maar "Maashaven" is ook een echte havennaam; zie de lijst voor de groepseigenaar. Rivieren
(de Maas) tel ik als aardrijkskunde, niet als plaatsnaam. Voorstellen voor klusnamen in de stad staan in v2 §3.3; 01 beslist.

## 4. Dichtheid en looptijden

**C**: "kaart oversteken te voet ±7 minuten" (klopt niet: 2400 m bij 2,2 m/s is 18 minuten), perron naar Het Gat 320 m.
**L**: 60 deuren op ±324 ha is één deur per 5,4 ha; Kop van de Maas, Blaakhaven, De Gordel, Rijnstad en Maliekwartier zijn te
dun; kernen van ±6 ha met een norm; looptijden per rit; Het Gat 90 m van de zuiduitgang. **M**: aanloop ≤ 60 s, 80% van de
klussen ≤ 4 minuten inclusief aanloop, "Snel erheen" met een taxi. **H**: snelreizen alleen naar bekende stations,
uitkijkpunten en woning, prijs in de knop.

**Snelheden.** T §7 (lopen 2,0, rennen 5,5) en C (2,2 en 6,0) verschillen; P rekent met sprint 9,5 en uitgeput 7,2 uit de oude
code. **Voorstel:** één tabel, T leidend: lopen 2,0, rennen 5,5, sprint 7,5 m/s (12 s adem), fiets 7, scooter 12, auto in de
stad gemiddeld 11, Ring 25. De politie volgt de verhouding van P (§7), niet zijn absolute getallen.

**De deurnorm van L is te streng.** "≥ 1 deur per 100 m gevel in een kern": een kern van 250 × 250 m heeft langs zijn hoofdroute
al ±800 m gevel, dus 8 deuren per kern en 112 voor 14 kernen. Met 58 deuren (VIP) komt een kern op ±4. **Voorstel:** de norm
wordt per kern ≥ 4 deuren (B of H), ≥ 2 kleine dingen per 100 m stoep, nooit meer dan 80 m route zonder iets om op E te drukken,
2-3 doelen in zicht. Rekensom: ±250 dingen op straat plus 58 deuren, 70% in 84 ha kern: één per ±50 m route. `controleer.js`
toetst dit per kern. De rest van L's tabel (looptijden, uitgangen, knelpunten) blijft.

**Te dunne wijken**, opgelost in v2: Kop van de Maas krijgt de Cruiseterminal (hal) naast Hotel Holland, en de lift naar het
uitkijkpunt in de Kaaitoren; Rijnstad een rijtjeshuis (variant woning M) naast de villa; Delfshoek de praktijk van Dokter
Verbeek (hal) naast Molen De Hoop. Blaakhaven en het Laankwartier krimpen tot 20 en 21 ha (L).

## 5. Plekken en interieurs: één telling

**Drie tellingen.** T §9.1: 14 interieurs. C §2 en §13.1: "50 plekken met een deur", "±30 B en ±30 H" in 34 bd. I: in C staan
in werkelijkheid 37 B en 9 H voor VIP plus 10 B voor HR, zeven "plekken" hebben geen deur, en klussen spelen op plekken die niet in
de lijst staan (avondwinkel, internetcafé, snackstraat, loods van een rivaal). I komt op **53 B en 18 H** voor ±92 bd.

**Regel B of H (I).** B als er een missie binnen speelt, als je jezelf de kernhandeling ziet doen, als het van jou is, of als het
een uithangbord voor HR is; anders H. H wordt in de chunk zelf gebouwd (glazen pui, voorgevel en dak ditheren weg), zonder
scènewissel. Stations en De Etensboog zijn overdekte buitendelen. Overgenomen, met deze toepassing:

| | I | v2 lancering | Waarom |
|---|---|---|---|
| B voor VIP in de stad | 37 | 35 | sportschool, Familiehuis en studentenflat worden H (geen missie binnen, training is een schermvullende minigame); Nachtmarkt, Boetiek en Havenloods 7 naar update 1; rijtjeshuis Rijnstad erbij |
| B alleen HR | 11 | 10 | Atelier Lupo naar update 1 (geeft HR iets nieuws in de eerste update) |
| H | 18 | 23 | plus de drie van hierboven, Cruiseterminal en praktijk Verbeek |
| Reis-sets | 2 | 2 | Kluiszaal, Landhuis |
| HR-achterkamers in VIP-gebouwen | 6 | 6 | |
| **Plekken met een deur** | | **VIP 58, HR 68 + 6 achterkamers** | |
| Bouwersdagen | 92 | 90 | |

Een "plek met een deur" is in v2 een B of een H op de kaart. Reis-sets en achterkamers tellen apart. De twee
tellingen in E-b (VIP 50, HR 60) worden 58 en 68; zie §15.

**Binnen veilig?** *C*: in een H ben je veilig voor de politie. *I*: dan eindigt elke achtervolging bij de bakker; ongezien
binnen loopt de teller door, gezien binnen komt er na 4 s een agent. *P*: alleen een schuilplaats beëindigt de jacht.
**Voorstel:** I en P samen: binnen is niet vanzelf veilig; ongezien binnen telt als verstopplek (teller ×1,5), omkleden in een
paskamer ongezien zet de teller op 70% en wist het kenmerk kleding (P), een schuilplaats ongezien in beëindigt de jacht.

**Paneel.** C: rechts 440 px, telefoon onderblad 75%. I: dat valt over de spiegel; winkel, kapper en kast een onderblad van 45%
met het personage in het vrije deel. **Voorstel:** I.

## 6. Klussen en motoren

**C**: 72 klussen in 19 vormen, stadsfactor 1,4, prestatie ×1,15 / 1,0 / 0,85, lidbonus +5 / +10%, 40 bd voor de motor.
**M**: de 19 vormen zijn ±8 werkwoorden; 8 motoren met parameters; tijdsbudget per fase; moeilijkheid op twee assen;
"Nog een keer" zonder wachttijd na mislukken; geen stadsfactor; 72 bd. **E**: 60 klussen, minigame ±15 punten en ×0,85-1,25.
**E-b**: 60 + 12 Kroonklussen; stadsfactor 1,2 als voorkeur. **LD**: Kroonklus ×1,2 en HR-dagklus ×2 eruit.

Besluit 3 legt 60 klussen en 8 motoren vast. De verdeling van M telt op tot 60 en is overgenomen: Gesprek 9, Scherm 11,
Schaduwen 5, Ter plekke 7, Sluipen 10 (waarvan 3 in een reis-set), Overval 5, Rit 9, Grote kraak 4. Bij het plaatsen bleek dat C
twee Scherm-klussen in één pand had gezet (ransomware en verzekeraar in het kraakpand, cryptobeurs en kaaiman in Atrium); v2
geeft elke Scherm-klus een eigen werkplek, zodat de test "geen twee klussen met dezelfde motor en plek" slaagt.

**Botsing: stadsfactor.** *E-b*: 1,2, omdat niemand een klus van 4 minuten speelt als er een van 30 seconden is. *M en LD*:
energie is de enige kraan voor geld; tijd kost de economie niets. Besluit 2 schrapt 1,4. **Voorstel:** ook geen 1,2. De stad is
alleen voor leden, dus elke factor boven 1 is buit die leden kopen. De stad beloont met de score `s` van 01 (perfect gespeeld
1,24-1,30× gemiddeld), straatnaam, respect, verhaal en wijk. Missiescore van M: `s = 0,5 × minigame + 0,3 × (1 − piek
gezien-meter/100) + 0,2 × zonder fout weg`. Staat bij de groepseigenaar ter bevestiging, omdat E-b 1,2 voorstelde.

**Onderscheppen en huurmoorden.** *C*: Onderscheppen met rijdend doel en liquidaties met dagschema bij de lancering. *M*: beide
duur (verkeers-AI, schema's per doelwit); bij de lancering de stilstaande variant en het bestaande huurmoordspel op een plek.
**Voorstel:** M. E noemt 12 contracten (C had 9 uit `hits.js`); v2 rekent met 12. Rijdend onderscheppen in update 1,
dagschema's later.

**Kroonklussen.** De 12 van C blijven, met nieuwe plekken, maar buit en energie zoals een klus van dezelfde rang en soort,
zonder ×1,2 (besluit 2). Ze zijn inhoud, geen geldbron.

## 7. Bewoners

**C** §5.1: "36", maar de tabel telt er 50 (B); geen rooster; 12 bd. **B**: 21 hoofdpersonages met de hand (15 uit C, 5 crew,
Rico erbij; Van Gelder en Wout eraf), 28 wijkfiguren uit 3 sjablonen (14 agenten, 14 bazen), 42 buren uit een zaad; drie lagen
gedrag (rooster, bezigheid, reactie); doel-lopers uit bronnen buiten beeld; één prikkelbus en één `ziet()` voor getuigen,
politie, missies, herkenning en duiven; budget per LOD (telefoon midden 8 / 24 / 28, LOD0 één draw call); dagritme per
stadsdeel; geen functie langer dan één dagdeel dicht.

Alles overgenomen. Twee aanpassingen: marktdag geeft meer mensen en dus meer dekking, niet +20% buit; Ron's dagvraag geeft band
en straatnaam, geen betere prijs (besluit 2). Het budget van B is werk voor T (§6.1 en §11.4 daar): LOD0 naar één draw call.

**Speltijd en kalender.** B rekent met dagdelen in speltijd (1 speldag = 4 uur), E heeft de speldag van 4 uur afgeschaft voor de
economie, LD wil vaste tijden (05:00, maandag). **Voorstel:** twee klokken met een eigen taak. De zichtbare klok van de stad
(licht, openingstijden, roosters, dagdelen) blijft speltijd van 4 uur. Alles wat telt (dagdoelen, contracten, wijkaanval,
markt op zaterdag, maandlaag) volgt de echte kalender van Amsterdam. Op een echte zaterdag is elke speldag een marktdag.

**Bewoners kosten.** B geeft geen getal; ik reken 25 bd (brein, bus en doel-lopers 6, decor-mensen, fietsers en duiven 3, roosters
en dagritme 2, 21 hoofdpersonages met gesprekken 10,5, sjablonen 3, buren 1). C had 12.

## 8. Gezocht en politie

**C** §6.1: sterren 0-5 met eigen betekenis, zoekgebied tot "hele stadsdeel", kwijt na 20-120 s, sterren worden bij uitloggen
hitte (+10 per ster), schuilplaats direct 0, omkleden −1 ster, losrukken met 2 sterren. **E** §7.1: hitte 0-100, sterren bij
20 / 40 / 60 / 80 / 95, zakt 1 per 120 / 96 / 78 s. **P**: sterren = hitte, de jacht apart; tabel per ster; kenmerken; geen
kennis zonder melding of zicht; politie altijd langzamer dan je sprint; flow field; aanhouding als onderblad. **I**: binnen niet
vanzelf veilig. **H**: gezocht-toestand in de HUD.

Besluit 4 kiest P. Uitgewerkt met de snelheidstabel van §4 (sprint 7,5 m/s):

| ★ | Hitte | Aanrijden | Eenheden tegelijk | Te voet max | Agent te voet | Politieauto top | Zoekstraal | Kwijt na uit zicht |
|---|---|---|---|---|---|---|---|---|
| 1 | 20 | 10 s | 1 auto | 2 | 6,0 m/s | 85% gem. auto | 50 m | 12 s |
| 2 | 40 | 8 s | 2 auto's | 4 | 6,3 | 90% | 80 m | 18 s |
| 3 | 60 | 6 s | 3 auto's, 1 versperring als je rijdt | 5 | 6,6 | 95% | 120 m | 25 s |
| 4 | 80 | 6 s, heli na 20 s | 4 auto's, heli, boot, 1 versperring | 6 | 6,9 | 100% | 170 m | 35 s |
| 5 | 95 | 5 s | 4 auto's, heli, boot, 2 versperringen, ophaalbruggen | 6 | 7,2 | 100% | 230 m | 45 s |

Winst op een agent bij volle adem (12 s sprint): ★1 18 m, ★3 11 m, ★5 4 m (P: 23, 13, 4). Lage sterren win je met je benen,
hoge met de stad. **Uit C eruit**: sterren naar hitte bij uitloggen (ster is hitte), schuilplaats "direct 0" (de jacht stopt, de
hitte zakt alleen door de tijd of onderduiken), omkleden "−1 ster" (wordt kenmerk), losrukken bij 4-5 sterren (E: vanaf ★4 geen
vluchten). **Blijft uit C**: aanhouding na contact, keuzes in de wereld, politiedepot, verhoor in het Politiebureau (overslaan
kan, P), overspuiten tot ★3. Cel, borg en ziekenhuis volgen E §7 met ×L; De Bajes speelt de cel.

**Herladen.** P: binnen 15 minuten terug is de jacht er weer op dezelfde plek met teller 0; later is hij voorbij met hitte +5.
Overgenomen.

## 9. HUD, kaart en telefoon

**C** §10: opdrachtregel onder op desktop en boven op de telefoon, telefoon met bovenbalk vol balken en sterren, aparte renknop,
label boven het doel in de wereld, minikaart draait mee zonder keuze. **H**: dynamische HUD per onderdeel (Altijd / Dynamisch /
Uit), opdrachtregel en meldingen bovenin op elk scherm, geen tekst boven het doel, actieknop met zichtbare voorrang en een rad
voor riskante handelingen, minikaart met snelheidsstraal en hooguit 12 markeringen, grote kaart met 3 zoomstanden en
ontdekstanden, dicht in drie soorten (rang, tijd, lidmaatschap), 8 apps met Instellingen, lidmaatschap stil.

Alles van H overgenomen. **Botsing met 03:** 03 §3.5 zet meldingen onderin en §9.1 een plaat van 88% met dezelfde vakken als
het klikspel. *03*: één gewoonte tussen klikspel en stad. *H*: onderin is in de stad duimgebied (stick, actieknop); 88% laat
gevaar-rood zakken tot 3,78:1. **Voorstel:** H voor de stad, 90% plaat voor beide. Staat bij de groepseigenaar, omdat 03 het
UI-ontwerp heeft.

**Telefoon en pauze.** H: de wereld staat stil bij telefoon en kaart, behalve bij sterren of een missieklok. P: tab weg of
schermvullende minigame = wereld en teller stil. Samen één regel in v2 §10.

## 10. Gratis, VIP en High roller

**C** §11: VIP 50 plekken, HR 60; lidbonus buit +5 / +10%; straatnaam-XP +20% voor HR; Kroonklus ×1,2; HR-dagklus ×2;
vraag aan de eigenaar over een proefrit. In het slot: bij geldgebrek lijn D en Kroonklussen naar update 1. **LD**: vijf regels
(energie is de enige kraan voor geld; extra inhoud betaalt in iets anders dan geld; verhaalbeloningen zijn gemak of toegang;
verhaal opent op rang; wegblijven kost niets); HR volledig bij de lancering; etalageregel; D1 als gast voor VIP; proefrit,
proefweek van 7 dagen en kijkmodus; afloop zonder verlies. **H**: lidmaatschap stil tonen, nooit in meldingen of "Wat nu?".
**E-b**: menukaart met 50 / 60 plekken, proefweekend van 48 uur.

**Botsing: High roller bij de lancering of later.** *C (slot)*: liever lijn D en Kroonklussen deels naar update 1 dan een
stadsdeel minder. *LD*: zonder die twee bestaat het verschil dat de eigenaar letterlijk vraagt niet; HR voelt als €2 voor een
label. De eigenaar wil uitdrukkelijk dat HR meer gebouwen en meer missies heeft. **Voorstel:** LD. HR bij de lancering: 10 eigen
plekken, 6 achterkamers, lijn D (8), 12 Kroonklussen, Kroonklus van de dag, Kroon-contract, jacht, speedboot, heli, sportauto's.
Dat kost ±55 bd van de lancering (§14) en staat niet op de schaar.

**Etalageregel** (LD): elk HR-ding is te zien vanaf een plek waar VIP toch komt. De Kroon aan het casinoplein, Autosalon met
etalage, jacht 's avonds aan de kade, helikopter boven het Torenplein, penthouse in de Kaaitoren verlicht. Overgenomen.

**Botsing: proef van 48 uur of 7 dagen.** *E-b*: een proefweekend van 48 uur vanaf dag 3 en rang Sjacheraar. *LD*: 7 dagen vanaf
rang 3; een veldproef met 680.588 gebruikers gaf 21% meer betalers bij 7 dagen dan bij 3; ons verhaal opent op rang, dus in 48
uur zie je hooguit A1-A3. **Voorstel:** 7 dagen, één keer per account, zelf te starten, zonder betaalgegevens, zonder aftelklok;
daarna terug naar gratis. Moet in 01 en 08 hetzelfde worden; staat bij de groepseigenaar.

**Wat als percentage in geld doorwerkt en vervalt** (besluit 2): stadsfactor, lidbonus, Kroonklus ×1,2, HR-dagklus ×2, de zes
verhaalbeloningen van LD (heler +5%, douane −10%, terminal +10%, dealen +10%, cel −15%, witwassen goedkoper), huurboot half geld
(C3), korting bij winkels in je wijk, marktdag +20%, Ron +10%, straatnaam-XP +20% voor HR. Beschermgeld (C §4.4) blijft, maar
innen is een wijkronde die energie kost tegen dezelfde `W(r)`; daardoor zijn 5 wijken voor HR inhoud en geen geld zonder energie.

**Penthouse.** C: woningtrap 9. E kent 8 woningen. **Voorstel:** het penthouse geeft dezelfde tank en kluisruimte als de duurste
woning van E; het verschil is plek, helipad, uitzicht en schuilplaats.

## 11. Dag-, week- en maandritme

**C** §4.3: dagklussen 3 (VIP) en 4 plus één HR-dagklus met dubbele beloning, weekklussen 2 en 3, reeks tot 7 dagen. **E**:
dagdoelen 3 / 4 / 5. **E-b**: 3 voor iedereen (meer doelen is meer geld), contracten 3 voor iedereen, HR een vierde
Kroon-contract met inhoud als beloning. **LD**: één lijst, stadsvarianten, gerucht van de dag, wijkaanval, tijdrit, De Kooi-ladder,
vaste avonden, jachtfeest en pokeravond, maandkraak en Kroonnacht, respect zakt niet per dag.

**Botsing: aantal dagdoelen.** *LD*: VIP 4, HR 5, met stadsvarianten. *E-b*: 3 voor iedereen. **Voorstel:** E-b, want een
dagdoel betaalt `0,02 × I`. In de stad mogen tot 2 van de 3 een stadsvariant zijn. HR krijgt de Kroonklus van de dag (gewone buit
per energie, +1 Kroonreputatie) en het Kroon-contract (reputatie, kleding, inrichting; geen geld). Twee aparte afvinklijsten
(C) vervallen.

**Maandlaag.** LD: Maandkraak ±4 bd, geruchten en geheimen 1, tijdrit 0,5, Kroonnacht 1,5: ±7 bd per maand. Het gereedschap komt in
update 1, de eerste maandkraak in maand 2. Respect zakt niet meer per dag (LD); een wijk verlies je alleen door een wijkaanval
die je 3 dagen laat liggen, en dan zakt respect naar 30.

## 12. Verhaalmissies in de stad

**C** §4.1: 32 missies (A8, B7, C7, F2, D8), geen energie, beloning zwart geld als veelvoud van de straatbuit plus iets blijvends,
48 bd. **LD**: verhaal opent op rang, niet op kalender; blijvende beloningen als gemak; D1 als gast voor VIP. **M**: stappen
op de motoren, tussenstand na elk deel. **I**: interieurs met toestanden (dag, nacht, overval, razzia).

**Geld uit het verhaal.** Een missie kost geen energie. Geld zonder energie breekt de eerste regel van LD, en HR heeft 8 missies
meer. **Voorstel:** verhaalmissies leveren XP (`100 × X(r)`, als een familieklus van 01), straatnaam en iets blijvends, geen geld.
Buit in een verhaalmissie gaat naar de opdrachtgever. XP is tempo en mag voor leden meer zijn.

De zes percentagebeloningen worden die van LD (Ron belt terug en komt naar je toe, sluiproute door het hek van Wielhaven, tip
van de kraanmachinist, Club Neon als schuilplaats, Fatima één keer per week zonder wachtrij, witwassen in De Kelderbank). C3
"huurboot half geld" wordt "je sloep ligt klaar aan de Amel". D1 krijgt een gastavond voor VIP. Verder blijft de lijst van C,
met de nieuwe plekken.

## 13. Afloop van een lidmaatschap

C zegt er niets over. LD: afloop bij de volgende keer laden, een lopende missie maak je af; alles blijft van jou maar staat op
slot; wijken bevroren zonder verlies; heelwaar uit HR-schuilplaatsen verhuist naar de achterkamer van Het Gat; tweede crewlid
wacht; kleding blijft draagbaar; nooit "je raakt alles kwijt". **Voorstel:** volledig overgenomen in v2 §11.4, met één
toevoeging: de proefweek volgt dezelfde regels, zodat hij een voorproef is en geen val.

## 14. Omvang: alle bouwersdagen opnieuw geteld

**Aanpak.** Per onderdeel het getal van C, het getal van de specialist (of mijn schatting waar het advies geen getal gaf, met de
reden), en de verdeling over drie pakketten. Engine, gevels, bakens en modellen staan in T en tellen hier niet mee.

| Onderdeel | C | Specialist | Lancering | Update 1 | Later |
|---|---|---|---|---|---|
| Kaart, 14 wijken, kernen met norm, knelpunten, werfregels, plekken en ankerpunten | 20 | 30 (eigen schatting: L +4 normen en zicht, U +3 werf, A en R +3 buurten) | 30 | | |
| Missiemotoren, 60 klussen geplaatst en afgesteld, 12 contracten licht, familiemissies | 40 | 72 (M) | 72 | | |
| Onderscheppen met rijdend doel | in 40 | 10 (M: 8 + verkeer) | | 10 | |
| Huurmoord met dagschema's | in 40 | 8 (M) | | | 8 |
| Interieurs: bouwdoos, helden, standaard, varianten, hallen, achterkamers | 34 | 92 (I) | 90 | 2 | |
| Heftruck-minigame voor Havenloods 7 (wit werk) | | 2 (C §2.1 #27) | | 2 | |
| Reis-sets Genève en Londen met eigen indeling | (U1) 6 | 6 | | | 6 |
| Verhaal 32 missies, D1 als gast | 48 | 49 (LD +1) | 49 | | |
| Seizoen 2 van het verhaal (een lijn per stadsdeel) | later | 36 | | | 36 |
| Kroonklussen 12 | 12 | 12 | 12 | | |
| Extra Kroonklussen (6) | later | 6 | | | 6 |
| Dag en week: stadsvarianten, contracten, wijkaanval, tijdrit, Kooi-ladder, pokeravond, gerucht van de dag | 6 | 9 (LD +3) | 9 | | |
| Proefrit, proefweek, kijkmodus | | 6 (LD) | 6 | | |
| Kroonreputatie | | 3 (LD) | | 3 | |
| Maandkraak en Kroonnacht, gereedschap | | 4 (LD) | | 4 | |
| Jachtfeest | | 1 (LD) | | 1 | |
| Seizoen in de stad | | 3 (LD) | | 3 | |
| Gebeurtenissen (14) | 6 | 6 | 4 (8 stuks) | 2 (6 stuks) | |
| Verzamelingen, 12 geheimen herplaatst, gerucht en pech-bescherming | 7 | 8 | 8 | | |
| 12 nieuwe geheimen | (U1) 5 | 5 | | 5 | |
| Koppen van de werf, Lichtroute | | 3 (U) | | | 3 |
| Politie, aanhouding, Politiebureau, Bajes, ziekenhuis | 12 | 18 (eigen schatting naar P: kenmerken, flow field, heli als beeld, onderblad) | 18 | | |
| Bezit, schuilplaatsen, garages, kavels, woning-ankers, afloopregels | 10 | 15 (I +3, LD +2) | 15 | | |
| Bewoners en voorbijgangers | 12 | 25 (eigen schatting naar B, §7) | 25 | | |
| Wijken en 14 bazen | 8 | 8 | 8 | | |
| Voertuigen, snelreizen, watertaxi | 14 | 16 (R +2) | 16 | | |
| Tram rijdbaar, motor voor VIP | (U1) 6 | 6 | | 6 | |
| Hond | (U1) 3 | 3 | | 3 | |
| Metro rijdbaar | | 6 (R: decor tot later) | | | 6 |
| Straatraces | (U1) 4 | 4 | 2 (3 routes) | 2 (3 routes) | |
| Rangeerterrein: remise, tramstart, 2 plekken | | 4 (L) | | 4 | |
| Overkant-west: werfterrein en nachtmarkt-evenement | | 6 (L) | | | 6 |
| Stadsevenementen voor iedereen tegelijk via de server | (U1) 12 | 12 | | | 12 |
| HUD, meldingen, telefoon, kaart, panelen | 18 | 24 (eigen schatting naar H) | 24 | | |
| Eerste tien minuten | 5 | 5 | 5 | | |
| Teksten nalopen | 8 | 10 (49 bewoners) | 10 | | |
| Testen en balans | 15 | 18 (HR, proefweek, afloop) | 18 | | |
| **Totaal** | **275 + 36** | | **421** | **47** | **83** |

Maandlaag daarna: ±7 bd per maand (LD). Alles samen 551 bd tegen 311 in C. Van de 146 bd die de lancering meer kost dan in C,
zit ±70% in drie posten die C te laag had: missies (+32), interieurs (+56) en bewoners (+13).

### 14.1 De drie pakketten

**Lancering (421 bd).** Een compleet spel: alle drie de stadsdelen, 14 wijken met een kern op de norm, 58 plekken met een deur
voor VIP en 68 voor HR, alle 60 klussen op 8 motoren, 32 verhaalmissies, 12 Kroonklussen, 49 bewoners, politie met jacht, HUD en
telefoon, proefrit en proefweek, 8 gebeurtenissen, 105 dingen om te vinden (117 na update 1), watertaxi. Wat niet af is, staat er niet: geen
"binnenkort", geen gesloten deur zonder interieur. Achter de bouwhekken (rangeerterrein, Overkant-west) ligt een koffer.
Met 4 bouwers ±21 weken naast de engine, met 5 ±17 weken.

**Update 1 (47 bd, ±6 weken na de lancering).** Rijdend onderscheppen (geldtransport, privéjet, goudtransport), 12 nieuwe
geheimen, de andere 6 gebeurtenissen, Kroonreputatie, gereedschap voor maandkraak en Kroonnacht (eerste in maand 2), jachtfeest,
3 extra straatraces, tram rijdbaar en motor voor VIP, hond, rangeerterrein, Nachtmarkt, Boetiek, Havenloods 7 met de
heftruck, Atelier Lupo (HR), eerste seizoen in de stad.

**Later (83 bd plus 7 bd per maand).** Huurmoord met dagschema's, eigen reis-sets voor Genève en Londen, stadsevenementen voor
iedereen tegelijk, Overkant-west, metro rijdbaar, Koppen van de werf en Lichtroute, seizoen 2 van het verhaal, 6 extra
Kroonklussen.

### 14.2 Als de capaciteit vastligt

Als er niet meer dan 4 bouwers zijn en de lancering niet later mag, is dit de volgorde om te snijden. Ze laat de belofte heel
(alle drie de stadsdelen, alle 60 klussen, het verhaal, HR met zijn plekken en missies):

| # | Snede | bd | Wat de speler mist |
|---|---|---|---|
| 1 | Straatraces naar update 1 | 2 | races komen 6 weken later; tijdrit van de week ook |
| 2 | Gebeurtenissen 8 → 4 (de bestaande vier) | 2 | minder afwisseling op straat |
| 3 | Instellingen per HUD-onderdeel naar update 1 (alleen schaal en plaat bij de lancering) | 3 | minder keuze voor wie de HUD anders wil |
| 4 | 42 buren naar update 1 | 1 | band en gunsten alleen via hoofdpersonages |
| 5 | Varianten zonder missie binnen naar H (beurs, stadhuis, Molen De Hoop) | 1 | drie interieurs worden een hal |
| 6 | Watertaxi naar update 1 | 2 | Rotterdams vervoer op het water later |
| | **Samen** | **11** | |

Meer dan ±11 bd valt niet te snijden zonder de belofte te breken. Daaronder blijft alleen kiezen tussen meer bouwers of een
latere lancering. Een stadsdeel later of de klussen deels in de stad zou een halve stad zijn; dat wijs ik af.

## 15. Wat dit vraagt van de andere ontwerpen

| Ontwerp | Wat moet veranderen |
|---|---|
| 01 spel en economie | Menukaart: VIP 58 plekken, HR 68 plus 6 achterkamers, 60 + 12 klussen, 24 + 8 verhaalmissies; geen stadsfactor (E-b had 1,2); proefweek van 7 dagen in plaats van een proefweekend; klusnamen die de kaart volgen (v2 §3.3); HR-dagklus en Kroonklus zonder bonus; beschermgeld kost energie; verhaal levert geen geld. |
| 03 UI | HUD in de stad volgens H: meldingen en opdrachtregel bovenin, plaat 90%; nieuwe iconen `kaart`, `bericht`, `contact`, `woning`, `trein`, `boot`, `route`, `noord`. |
| 04 engine | Kaart 2048 × 1536 m (16 × 12 chunks) als L; werf 29 m met tweede navlaag; De Wachter met achtkantige lantaarn; Reigerbrug 96 m; Dobbelstenen in Blaakhaven; bakenmist 0,25; 35 + 10 interieurs als eigen scène, 23 hallen in de chunk; LOD0 van een persoon één draw call; budget voetgangers per LOD (B); snelheden lopen 2,0, rennen 5,5, sprint 7,5. |
| 06 karakter | Kledingwinkels met verzonnen namen (Maatwerk, Grachtwerk, marktkraam; Boetiek, Nachtmarkt en Atelier Lupo in update 1); geen echte straatnamen; kenmerk kleding bij de politie; kledingfilter per soort voor voorbijgangers. |
| 08 website | Getallen uit `LID`; proefweek; geen "% meer buit"; afloopregels in de voorwaarden. |

## 16. Voor de groepseigenaar

Punten die ik niet zelf kan beslissen, omdat ze een ander vakgebied, de eigenaar of geld raken.

1. **Capaciteit en datum.** De lancering is 421 bd: 4 bouwers ±21 weken of 5 bouwers ±17 weken, naast de engine. De schaar in
   §14.2 haalt er hooguit 11 bd af zonder de belofte te breken. *Voorkeur:* 5 bouwers.
2. **Stadsfactor 1,0.** Besluit 2 schrapt 1,4; E-b had 1,2 als voorkeur. Ik lees besluit 2 zo dat ook 1,2 vervalt, omdat de stad
   alleen voor leden is. Graag bevestigen, dan past E-b het in 01 aan.
3. **Proef van 7 dagen of 48 uur.** LD en ik willen 7 dagen, E-b 48 uur. Raakt 01, 05 en 08 en is een commerciële keuze.
   *Voorkeur:* 7 dagen.
4. **Stadsdeelnamen.** Grachtengordel, Domstad en Maashaven staan in vijf ontwerpen. Maashaven is ook een echte haven in
   Rotterdam. *Keuzes:* houden als namen voor een deel van een verzonnen stad, of hernoemen (bijvoorbeeld Maaskant) in alle
   ontwerpen tegelijk. *Voorkeur:* houden; alle plekken, wijken, straten en gebouwen zijn wel verzonnen.
5. **Buitenlandse plaatsnamen in klussen** (Antwerpen, Londen, Genève, Monaco, Zuid-Amerika, Balkan, Polen). Besluit 5 gaat over de
   stad; deze klussen spelen in een reis-set of verwijzen naar herkomst. *Voorkeur:* houden zoals 01 ze noemt; klusnamen die in de
   stad spelen volgen de kaart ("De haven overnemen" in plaats van "De haven van Rotterdam").
6. **HUD in de stad afwijkend van 03** (meldingen bovenin, plaat 90%). *Voorkeur:* zoals H; 03 beslist mee.
7. **High roller bij de lancering kost ±55 bd** (10 plekken, 6 achterkamers, lijn D, 12 Kroonklussen, HR-voertuigen). Ik zet het
   bewust buiten de schaar, omdat de eigenaar het uitdrukkelijk vraagt.
8. **Andere spelers in de stad** (samen een kraak, wijken tegen elkaar). Niet bij de lancering; het bepaalt wel nu of wijkbezit
   per speler of gedeeld wordt opgeslagen. v2 slaat het per speler op. *Vraag voor de eigenaar.*
