# 07 · Pixelstad: wat je er kunt doen (inventaris en voorstel)

Gebied: alles wat een speler in `/stad` kan doen. Niet de verhaalmodus `/verhaal`.
Bronnen: `public/js/stad/*.js` (25 gevraagde bestanden), `public/js/stad-entry.js`, `README.md` regels 1238-1606, en lokaal
spelen op `http://127.0.0.1:3100` met Playwright (Chromium, software-WebGL). Bewijs staat als `bestand:regel`. Paden zonder map
zijn `public/js/stad/`. Schermafbeeldingen staan in `/tmp/claude-0/stad-audit/` (namen tussen haakjes, bijvoorbeeld `[d10]`).

Testaccount: nieuw account via `POST /api/register`, daarna `users.tier = 2` gezet zoals gevraagd. Let op: tier 2 is
**High roller**, niet VIP (`stad-doen.js:25-28`, HUD toont "HR" en "+10%"). Voor het speelgedrag maakt dat bijna niets uit, zie 1.14.

---

## 0. In het kort

- De Pixelstad is een volwaardige 3D-pixelstad (800 × 660 m, 21 wijknamen) met verrassend veel systemen: 72 klussen als missies,
  straatroof, politie met sterren en wegversperringen, 9 verhaalmissies, 12 geheimen, 7 wijkbazen, vechtclub, 4 races, vissen,
  dobbelen, een hond, vastgoed op Oostland, dagklussen, prestaties, straatnaam met talenten, nieuws, omkopen, 72 vaste bewoners.
- Alles draait op dezelfde spelstand `S` als het klikspel. Beloningen schalen met je rang (`zScale`, `witPE` in `stad-doen.js:21-35`).
- De gebouwen zijn geen plekken: "naar binnen" opent het scherm van het klikspel over de stad heen (`stad-ui.js:120-135`) [d-binnen].
- Het probleem is niet te weinig inhoud maar **gebrek aan richting en samenhang**: vijf lagen tegelijk bij de eerste start [d01-d09],
  geen hoofddoel, klussen die zelden passen bij de plek, 28 van de 72 klussen die allemaal dezelfde koeriersrit worden, en
  High roller krijgt in de stad alleen een paar procent extra (`stad-doen.js:25`, `stad-naam.js:4`).

---

## 1. Alles wat je in de stad kunt doen

Per onderdeel: **start** (hoe), **levert op**, **koppeling met het klikspel**.

### 1.1 Toegang
| Onderdeel | Start | Levert op | Koppeling |
|---|---|---|---|
| Keuze Klikspel/Pixelstad | Na inloggen, 1× per sessie voor VIP/HR (`stad-entry.js:95-109`) | Naar `/stad` | `sessionStorage ow_mode`, `localStorage ow_mode_pref` |
| Gratis spelers | Link met slotje, 1× per 7 dagen een teaser (`stad-entry.js:71-93`) | Uitleg; tekst "Betalen kan nog niet." (`stad-entry.js:83`) | Geen |
| Keuze Stad of Verhaal | Eerste keer in `/stad` (`stad-keuze.js:14-22`) [d05] | Kies "Verhaal" = weg naar `/verhaal` | `localStorage stad_keuze` |

### 1.2 Gebouwen met een deur (16 vaste + 59 dynamische kavels)
Vaste deuren (uit de lokale sessie, `data.json`): De Bajes, Nederlandsche Onderbank, Casino Royaal, Politiebureau, Café Het Gat,
Notaris De Sleutel, Wasserette Schoon Geld, Het Contact, Wapenhandel Kogel & Zn, Kledingzaak Maatwerk, Sportschool De Bokszak,
Spa Zeezicht, Havenloods 7, Garage Van der Plaat, Autokerkhof De Sloop, Villa Cosa Nostra. Plus 59 kavels (woningen en zaken).
- **Start**: lopen tot de deur, `Spatie`/`E` of tik op de knop (`stad-ui.js:112-114`).
- **Wat er gebeurt**: vier uitzonderingen krijgen een eigen stadsmenu: Café Het Gat → klussenbord (`stad-ui.js:125`), notaris →
  vastgoedmenu (`:127`), garage/sloop → automenu (`:129`), kavels → notariskaartje (`:131-133`). Alle andere: het klikspelscherm
  (`location.hash`) schermvullend over de gepauzeerde stad met een balk "Naar buiten" (`stad-ui.js:120-122`) [d26, d-binnen].
- **Koppeling**: 1-op-1 de klikspelpagina's. Een plek zonder pagina geeft "Hier is nog niets te doen" (`stad-ui.js:135`).
- Echte interieurs bestaan wel, maar alleen voor het verhaal (`stad-binnen.js:1-4`, `stad-interieur.js:1-4`).

### 1.3 Klussen als missies (Café Het Gat of telefoon)
- **Start**: klussenbord met tabbladen per soort, "Start missie" of "Overslaan x%" (`stad-missions.js:236-256`) [d14, m04].
- **Zeven soorten** (`stad-missions.js:13-16`): Bedelen, Zakkenrollen, Graaien, Taggen, Inbraak, Overval, Koerier.
  Stappen: `go`, `hold` (vasthouden of minigame), `lift`, `beg`, `loot`, `deliver`, `getaway` (`:80-105`).
  Bewakers met zichtkegels, alarm stuurt agenten, stille agent bij koerierswerk (`:131`, `:163`).
- **Moeilijkheid** volgt de kans uit het klikspel: `D = 1 - kans/100` bepaalt aantal bewakers, kegelgrootte, kraaktijd (`:77-99`).
- **Tijdslimiet** = `70 + afstand/4,4 × (1,5 - D×0,4)` seconden (`:115`).
- **Levert op**: `crimeResolve` met het aantal fouten als `miss`, plus lidbonus 5% of 10% (`:118-120`). Mislukt = `crimeFail`
  (`:121`): zelfde straf, borg, cel als het klikspel.
- **Koppeling**: zelfde `CRIMES`, energie (`crEn`), wachttijd (`crimeCd`), rang-eis (`:108-112`). `S.pendingGame` wordt gezet,
  dus verversen tijdens een missie telt als betrapt (`:112`, README:1289).
- **Plekken**: 26 vaste punten in de stad (`:20-26`) plus 4 sluipgebieden (`:30-32`). Zie 4.3 over namen die niet kloppen.

### 1.4 Straatmisdaad buiten het bord
| Onderdeel | Start | Levert op | Koppeling |
|---|---|---|---|
| Straatroof | `E` bij een voorbijganger, keuze Beroven; wapen nodig (`stad-npc.js:213-221`) | Geld × "portemonnee" per soort (zakenman 1,3, student 0,3), 30% kans op spul voor de heler (`:226-227`) | Energie en wachttijd van de beste straatklus (`roofRef`, `:210`), `gearBest('wapen')` |
| Zakkenrollen, dealen | Gesprekskeuze bij NPC (README:1392-1394) | Buit van klus Zakkenrollen; dealen via `act.dlSell` | Zelfde voorraad en prijzen als Dealen |
| Auto's openbreken, stelen, carjacken | `E` bij geparkeerde of stilstaande auto (README:1311-1329) | Spullen, auto in garage, heler-bestelling | Regels en bedragen van Autokraak, stelen en carjacken uit het klikspel |
| Heler | Ome Henk bij Het Contact, Rooie Ron in de Westbuurt (`stad-npc.js:84-88`) | Contant voor `S.stadZak` (max 6 + talent, `:129`) | `S.stadZak`, in beslag bij arrestatie |
| Taggen | Cirkel bij een muur, 2 energie, timing (`stad-wijk.js:4-5`) | Respect in de wijk | `S.stadWijk` |

### 1.5 Politie en gezocht-niveau
- **Start**: een getuige belt 112 (`stad-npc.js:197-207`), een agent ziet het zelf (`:200`), of je bent in het klikspel gezocht
  en een agent herkent je (`stad-npc.js:191-193`).
- **Sterren 1-3**; politieauto na 7-13 s afhankelijk van de wijk (`stad-police.js:44`). Agenten zien 22 m (nacht 16 m) in een
  kegel van ±0,9 rad (`:87-88`). Kwijt na 8/14/20 s uit het zicht (`:32`, `:194`). Verstoppen bij containers (`:155-157`).
- **Wegversperring** bij 2-3 sterren in een auto: rammen, spijkermatten, stilstaan = gepakt (`stad-police.js:112-152`).
- **Gepakt**: arrestatie van het klikspel (`crimeFail` of `arrest`, `:163-166`), eerst kans op omkopen (`:168-169`, `stad-smeer.js:7-8`).
- **Ontkomen**: +3 XP en +1 straatcredit (`:174`).
- **Vluchten** bij een arrestatie gebeurt in de stad (`escapeGame` vervangen, `:219`), behalve autoachtervolgingen: die blijven
  het klikspelscherm (`:218-219`).
- **Klikspel-gezocht** (`S.wanted`, 1-5 sterren) en stadsterren (1-3) zijn twee verschillende schalen naast elkaar in de HUD
  (`stad-ui.js:77`, `stad-police.js:208`).

### 1.6 Mensen
- **Soorten** (`stad-npc.js:17-54`): toerist, zakenman, student, oma, zwerver, straatmuzikant, heler, agent, bendelid, hardloper,
  koffiekar, snackkar, visboer, dobbelaar, straatracer, voorbijganger. Verdeling per wijk en dag/nacht (`:57-71`).
  In de sessie: 70 NPC's tegelijk, waarvan 17 "burger" (`data.json`).
- **72 vaste bewoners** met naam, beroep, band −100…100, gunsten, verzoeken (`stad-volk.js:1-10`).
- **Wijkagenten** (7) met omkoopbaarheid en loonlijst van 24 uur (`stad-smeer.js:1-10`).
- **Gesprek**: dialoog met pixelportret en keuzes (README:1336-1339). **Emotes** met `T` (9 stuks, `stad-emote.js:1-3`) [d23].
- **Koppeling**: respect `S.stadRep`, band `S.stadBand`, korps `S.stadSmeer`. Getuigen bellen minder bij respect (`stad-npc.js:203`).

### 1.7 Verhaal en geheimen (stadsmissies met vaste inhoud)
- **Verhaal**: 9 missies in drie hoofdstukken, opdrachtgevers met letter boven het hoofd: Ome Joop (J), Kees Brouwer (K), Madame
  Lin (L) (`stad-verhaal.js:4`, `:45-117`). Start: `E` bij de opdrachtgever [d15-d17]. Levert één keer zwart geld (`k` × straatbuit:
  3 tot 14), XP 20-120 en straat-XP (`:5`, `:46-108`). Stappen: minigame, praten, vechten, auto stelen en rijden, schaduwen,
  foto's, achtervolgen, sluipen, kluis, politie afschudden. Na missie 9 ("De Onderbank") houdt het op: "Welkom bij de familie" (`:110`).
- **Geheimen**: 12 kleine missies zonder kaartmarkering (`stad-geheim.js:1-6`): De koffer in de steeg, Lekke band, De envelop onder
  het bankje, Balletje-balletje, De Natte Verf, Fietsendief, Lichtjes op het strand, De bouwkeet, Wat de zee teruggaf, Snelle Sem,
  De lunch, Onbekend nummer. Eenmalige beloning via `G.schaal.zwart`.
- **Koppeling**: `S.stadVerhaal`, `S.stadGeheim`. Geen rang-eis: missie l2 (bankoverval) kan een Rookie doen.

### 1.8 Wijken, vechten
- 7 wijken met een baas (`stad-wijk.js:24-31`): Westbuurt (Dikke Dries), Noordkant (Lange Loes), Boulevard (Surf-Sjors), Centrum
  (Kale Karel), Het Plein (Mooie Mo), De Haven (IJzeren Inge), Zuidas (De Advocaat).
- **Start**: 40 respect (`stad-wijk.js:23`), uitdagen, vechtspel. **Levert**: wijk van jou, 40% minder bellers, dagelijks
  beschermgeld bij 3 zaken (1 energie per zaak), minder rivalen (`:6-9`). Onder 15 respect kwijt.
- **Vechtclub De Kooi** in de haven: 5 tegenstanders per dag, inleg en prijzengeld, 4 energie (`:10`).

### 1.9 "Te doen" op straat (`stad-doen.js`)
| Plek (aantal in sessie) | Start | Levert op | Koppeling |
|---|---|---|---|
| Bankjes (59) | `E` | +1 energie en +1 gezondheid per 10 s, max 5, daarna 10 min niet (`:97-100`) | `S.energy`, `S.hp` |
| Prullenbak/container (231) | `E`, 1 energie, 1× per dag per bak (`:107-115`) | Statiegeld, spul, portemonnee, rat, pakkettip | `S.stadBak` |
| Geldautomaat (7) | `E` (`:120-132`) | Storten (alleen wit) en opnemen | Bank van het klikspel (`act.bkAll`, `act.bkQuick`) |
| Koffiekar, snackkar | Praten met Luigi/Ali (`:243-244`) | Zelfde als Ontspannen | `RELAX`, `relaxCost` |
| Vissen (11 stekken) | `E`, 2 energie (`:150-176`) | 14 soorten, visboek, verkopen bij Ouwe Jaap voor wit geld | `S.stadVis` |
| Uitkijkpunten (7) | `E` (`:191-195`) | Filmisch beeld, bonus bij alle 7 | `S.stadKijk` |
| Dobbelen met Snelle Eddy | Praten (`:199-216`) | Inzet winnen/verliezen, dagplafond 10× straatbuit | `S.stadDob` |
| Straatoptreden | Praten met muzikant, 3 energie (`:218-226`) | Fooi, respect, XP | wachttijd 4 min |
| Fotomodus | Telefoon (`:228-240`) | PNG-download | - |

### 1.10 Voertuigen
- **Auto's**: eigen auto uit `S.cars` (telefoon "Mijn auto" brengt hem), elke auto in- en uitstappen met `F`, schade, hitte,
  werkplaats (repareren, overspuiten, valse papieren) (README:1306-1329, 1532-1558).
- **Fiets**: alleen voor de bezorg-bijbaan bij Bella Napoli (`stad-fiets.js:1`, `stad-bezorg.js:1-10`).
- **Straatraces**: 4 routes (Rondje Centrum, Havensprint, Kustrace, Grote Prijs van Oostland), brons/zilver/goud, één keer premie en
  dagelijks startgeld (`stad-race.js:1-5`).
- **Taxi**: telefoon, €15 + €0,55/m, minimaal €20-25 (`stad-leven.js:96-100`).
- Geen boot, geen motor, geen OV.

### 1.11 Vastgoed
- **Notaris De Sleutel** of telefoon-app: mijn bezit, te koop, in aanbouw (`stad-vastgoed.js:1-4`). Kopen gebruikt dezelfde
  acties als het klikspel (`act.buyHouse`, `act.bizBuy`, `:80-81`). Panden verrijzen verdieping voor verdieping (README:1274-1280).
- Alles staat op Oostland, "jouw terrein": een wijk die alleen uit je eigen kavels bestaat (README:1293-1298, 1480).

### 1.12 Telefoon, kaart, nieuws
- **Telefoon (J)**: startscherm met verhaalbanner De Bezorger, dagklussen, laatste bericht, "Snel" (8 apps) en 4 mapjes met
  21 apps (23 apps in totaal in `stad-phone.js:14`, waarvan 8 het klikspelscherm openen), dock Berichten/Kaart/Klussen/Vastgoed (`stad-phone.js:1-35`) [d11, m02]. Apps met ↗ openen een klikspelscherm.
- **Kaart (M)**: lagen Verhaal, Plekken, Te doen, Bendes, Bezit, Auto, clusters, legenda, route zetten (`stad-kaart.js:1-13`) [d12, m03].
- **Nieuws**: De Grachtenbode schrijft over jou, maakt je bekender of geeft respect (`stad-nieuws.js:1-6`).

### 1.13 Terugkomen en voortgang
- **Dagklussen**: 3 per dag uit 29 (`stad-leven.js:33-41`), beloning 2,4× straatbuit en XP, bonus voor alle drie met reeks tot 7 (`:44-48`).
- **Pakketjes**: 30 verstopt (README:1374-1376). **Prestaties**: 53 (`stad-leven.js:52-56`).
- **Straatnaam**: 30 levels, 12 talenten die alleen in de stad werken, High roller +20% straat-XP (`stad-naam.js:1-4`).
- **Gebeurtenissen**: portemonnee, "Houd de dief!", gevallen lading, verdwaalde toerist (`stad-events.js:1-6`).
- **Hond**: zwerfhond in het Noorderpark adopteren, zoekt pakketjes, blaft bij politie (`stad-hond.js:1-5`).

### 1.14 Samenhang met de spelstand
- Eén spelstand: `stad.html` laadt alle klikspelscripts en daarna 39 stadsscripts (`public/stad.html:76`). Geld, XP, energie, cel,
  bank, bezit en auto's zijn gedeeld. In de sessie had `S` 17 eigen stadssleutels (`stadWijk`, `stadBand`, `stadNaam`, `stadDag`,
  `stadVerhaal`, `stadRep`, `stadSmeer`, `stadNieuws`, `stadCol`, `stadAch`, `stadCnt`, ...).
- Schaal: zwart = k × gemiddelde buit van je straatklus, wit = loon per energie van je beste baan (`stad-doen.js:21-35`).
- **VIP vs High roller in de stad**: +5% tegen +10% op buit en heling (`stad-doen.js:25-28`), +20% straat-XP voor HR (`stad-naam.js:4`).
  Verder niets: geen extra gebouw, missie of voertuig. `grep tier()` in `stad/` geeft alleen `stad-doen.js`, `stad-naam.js` en
  `stad-story.js:21`.

---

## 2. De eerste tien minuten (lokaal gespeeld, desktop 1366×768 en telefoon 390×844)

**Minuut 0-1: lagen op lagen.** Na het laden staan er tegelijk vijf dingen open of in de rij:
1. "Maak je karakter" [d01] (karakter.js). De 3D-voorvertoning toont het poppetje van achteren, het hoofd half buiten beeld [d01, d02].
2. Startoutfit kiezen [d02]. De knop "Kies een outfit" blijft grijs tot je een kaart kiest; dat is niet aangegeven.
3. "Stad of Verhaal?" [d05] (`stad-keuze.js:14`). Een nieuwe VIP krijgt dus meteen de vraag of hij weg wil naar een ander spel.
4. De **rondleiding van het klikspel** "1 / 16 · Welkom in Onderwereld ... op straat in Amsterdam" [d09]. `tour.js:66` start
   overal, ook in `/stad`; aan het eind zet hij `location.hash='crimes'` (`tour.js:62`), dat in de stad een klikspelscherm opent.
5. Onder alles "Welkom in de Pixelstad · Nieuw · beta" met toetsen (`stad-ui.js:214-219`) en een melding van Ome Joop.
Sluiten kost zes klikken. Daarna staat de speler op Het Plein bij een standbeeld [d10]. De melding van Ome Joop is dan al weg.

**Minuut 1-3: wat nu?** Er is geen doel in beeld: geen opdrachtregel, geen pijl, geen markering. De enige aanwijzing zat in de
weggeklikte melding ("Kom eens langs bij Café Het Gat"). Op de minikaart staat een kleine "J". De telefoon (badge 6) toont als
grootste blok "De Bezorger · Speel" (naar de verhaalmodus), dan de dagklus "Geef iemand een cadeau" [d11]: voor een Rookie met
€250 zonder bekenden onduidelijk. De kaart opent met de legenda over een derde van het beeld [d12], op de telefoon over de helft [m03].

**Minuut 3-5: Café Het Gat.** Lopen gaat goed (klik op het gebouw, 9 s). `E` bij de deur opent het klussenbord [d14], niet het
gesprek met Ome Joop die 4 m verderop staat (de deur gaat voor, `stad-doen.js:48`). Het bord toont zes klussen met kansen van
45-48%. Namen en plekken passen niet: "Bedelen bij Centraal" speel je bij de Onderbank, "Zakkenrollen op de Dam" op Het Plein,
"Fietsendiefstal bij het station" bij een fietsenrek aan de gracht [d14].

**Minuut 5-8: eerste klus.** "Statiegeld van andermans krat" (graaien). Route 487 m (portiek in de Westbuurt, dan de heler op de
Zuidas), tijd 213 s. Bij de krat staat een agent met kegel op een meter of vijf [d19]. Bij `Spatie` neemt de minigame "Pakken"
het scherm over met een wazige laag [d20]; de agent loopt intussen door en ziet je: "Een agent heeft je gezien!", alarm, gepakt.
Resultaat: −€90, de missie weg, op het scherm bleef niets over van de uitslag [d21]. Een nieuwe speler weet niet wat hij fout deed.

**Minuut 8-10: verhaal.** Ome Joop aanspreken werkt goed [d15-d17]: intro, titel "Hoofdstuk 1 · Eerste klus", opdrachtregel
onderin, route als stippen op straat. Dit is het beste moment van de eerste tien minuten. Herladen tijdens de missie: de missie is
weg en begint opnieuw (geen tussenstand), zie [m01].

**Waar je de weg kwijtraakt**: (1) bij het starten (te veel vensters, twee rondleidingen), (2) na het sluiten (geen doel), (3) bij
het eerste falen (geen uitleg), (4) in de telefoon (20+ apps, de helft opent het klikspel), (5) bij gebouwen: binnen ben je
ineens in het klikspel [d26].

---

## 3. Interface in de stad

**Desktop** [d10, d19]
- Linksboven een kaart van 250 × 180 px met naam, rang, lidbonus-chip, geld, bank, energie, gezondheid, straatnaam. De naam wordt
  afgekapt ("stadaudit1575"). Rechtsboven minikaart, wijk en klok, daaronder een rij van vier knoppen (Emote, Camera, Kaart, Telefoon).
- Onderin de toetsenbalk met het woord "beta" (`stad-ui.js:39`).
- Midden boven: missiebalk met titel, stap, tijd, "Afbreken" (`stad-missions.js:209-212`). De knop "Afbreken" valt over de titel
  ("KRAT") en de grote wijknaam ("WESTBUURT") valt over de missiebalk en de knoppen [d19].
- Krantenkop van De Grachtenbode midden in beeld boven de weg [d-raster-22-25].
- Ten minste zes soorten meldingen met elk een eigen plek: toast, banner (`sdArea`, gedeeld door wijknaam, missie en politie:
  `stad-missions.js:230`, `stad-police.js:220`, `stad-ui.js:85`), zwevende tekst (`stad-npc.js:109-119`), tekstwolkjes, telefoonmelding
  (`stad-leven.js:23`), prestatie-kaart (`stad-naam.js:39`). Twee banners overschrijven elkaar.

**Telefoon** [m01-m04, m-overzicht]
- HUD-kaart neemt bijna de halve breedte; naam afgekapt tot "stadaudi". Stick en renknop onderin werken; de knoppen rechtsboven
  zijn klein (34 px hoog, `sd-btns` 154 × 34).
- Het prompt-label "TIK · Ome Joop · Missie: Eerste klus" ligt boven het poppetje en dekt het gebouw af [m01].
- Kaart: legenda opent als onderblad over de helft van de kaart [m03].

**Het klikspel eroverheen** [d26, d-binnen]
- Elk gebouw opent het volledige klikspelscherm met een balk onderaan "Naar buiten · Telefoon · Kaart" (`stad-ui.js:54`, `:120-122`).
  Andere stijl, andere navigatie, en het casino zegt "Nog niet binnen" terwijl je net door de deur liep.
- Acht telefoon-apps openen ook het klikspelscherm (`stad-phone.js:1-3`, `:14`; in de oude telefoon `stad-ui.js:153-172`). De speler weet nooit of hij in de
  stad of in het klikspel zit.
- Pauzeren gebeurt door het DOM af te tasten naar klikspelvensters (`stad-missions.js:232-234`: lijst met klassen als `.chase-ov`,
  elke 700 ms). Een nieuw venster in het klikspel dat niet in die lijst staat, laat de stad doorlopen.

**Rommelig of onduidelijk**
- Drie sterrenschalen: klikspel-gezocht (5 sterren, `stad-ui.js:77`), stadspolitie (3 sterren, `stad-police.js:208`) en het
  "Opgemerkt"-balkje van missies (`stad-missions.js:211`).
- Twee "verhalen": Stadsverhalen (Joop/Kees/Lin) en De Bezorger, met bijna dezelfde naam in de telefoon (README:1268-1269).
- Twee klussen-ingangen met andere regels: klussenbord en dagklussen.
- Labels mengen `E`, `Spatie`, `Tik`, `Houd vast` (`stad-missions.js:225`).

---

## 4. Fouten en zwakke plekken (met bewijs)

### 4.1 Vastlopen en verlies
1. **Minigame verbergt de wereld terwijl bewakers doorlopen.** `G.mini.hold` legt een wazige laag over het scherm
   (`stad-mini.js:1-2`) maar `missionStep` blijft draaien: bewakers kijken, de klok loopt (`stad-game.js:296`,
   `stad-missions.js:150-157`, `:172-177`). Gespeeld: alarm tijdens "Pakken" [d19-d21].
2. **Bewakers op de buit.** Bij graaien staan 1-3 bewakers/agenten binnen ±10 m van de buit (`stad-missions.js:87`), met kegels
   van 7-12 m. Bij een kans van 45% begin je praktisch in hun blikveld [d19].
3. **Uitslag verdwijnt.** Na mislukken: banner 3,2 s (`stad-missions.js:230`), dan alleen nog het lagere saldo [d21].
4. **Verversen = betrapt** (`stad-missions.js:112`, `S.pendingGame`). Op een telefoon (tabwissel, scherm uit) is dat een val.
5. **Verhaalmissies hebben geen tussenstand**: na herladen begint "Eerste klus" opnieuw [m01]. Alleen `S.stadVerhaal.d` met
   afgeronde missies wordt bewaard (`stad-verhaal.js:6`).
6. **Klikspel-rondleiding in de stad** zet aan het eind `location.hash='crimes'` (`tour.js:62`, `:66`).

### 4.2 Missies die niet of slecht kunnen
7. **Dagklussen zonder eisen.** Trekking puur op datum en naam (`stad-leven.js:40`). "Beroof een zakenman" vraagt een wapen
   (`stad-npc.js:213`), "Carjack" een rang, "Geef iemand een cadeau" een bekende, "Rijd een straatrace" een auto (`stad-leven.js:33-37`).
   Een Rookie kreeg op dag 1 "Geef iemand een cadeau" [d11].
8. **28 van de 72 klussen worden dezelfde koeriersrit** (`stad-missions.js:17`: alles buiten `KIND` = `courier`). Gemeten in de
   sessie (`crimes.json`): telefoonfraude, "Hoi mam", valse tickets, beschermgeld, valse facturen, smokkelroute, envelop, pokerkelder,
   chantage, kunstvervalsing, havenbaas, voorkennis, aanbesteding, lobbyist, cryptobeurs, Kaaimaneilanden, kartelvrede, nepwebshop,
   bouwfraude, matchfixing, losgeld, online casino, rechter, bankpas verhuren, valse briefjes, ondergrondse bank, Dubai, Wereldbank.
   Ophalen, soms praten, afleveren (`:100-105`).
9. **Plek en naam botsen.** "Diamantroof in Antwerpen", "Vrijhavenkluis in Genève" en "Opslag van een rivaal" spelen alle drie op
   het containerterrein (`stad-missions.js:32`); "Veilinghuis in Londen" en "De kroonjuwelen" in het Noorderpark; "Villa in Wassenaar"
   en "Kasteel in de Ardennen" in hetzelfde Villapark; "De haven van Rotterdam", "olietanker", "superjacht" op dezelfde pier (`:26`).
10. **Overval en bankoverval zijn hetzelfde patroon**: deur, vasthouden, (kluis), 1-3 zakjes, vluchten (`stad-missions.js:96-99`).
    Een avondwinkel en De Centrale Bank verschillen alleen in getallen.
11. **Verhaal zonder rang-eis**: l2 "De Onderbank" (bankoverval) kan op Rookie (`stad-verhaal.js:108`).
12. **Autoachtervolging valt terug op het klikspelscherm** (`stad-police.js:218-219`).

### 4.3 Dingen die niets of weinig doen
13. "Hier is nog niets te doen" bij een deur zonder pagina (`stad-ui.js:135`).
14. Casino: door de deur, dan "Nog niet binnen" [d-binnen]. De deur zou dicht moeten zijn met uitleg ervoor.
15. De teaser voor gratis spelers zegt "Betalen kan nog niet." (`stad-entry.js:83`).
16. Hard-coded nieuwsbericht "Nieuw in de stad: emotes (T), vissen, ..." voor iedereen die het nog niet zag (`stad-doen.js:281`).
17. NPC-teksten verwijzen naar Amsterdam ("waar is de Dam?", `stad-npc.js:20`), de rondleiding ook (`tour.js:7`), terwijl de stad
    fictief is.
18. `G.lidBonus` is het enige verschil tussen VIP en HR (`stad-doen.js:27`), zie 1.14.

### 4.4 Techniek die de herbouw raakt
19. Elke module haakt zich in `G.onFrame` met een `setInterval` die wacht op `G.ready` (`stad-police.js:217`, `stad-doen.js:265`,
    `stad-events.js:84`): volgorde van frames hangt af van laadvolgorde.
20. `E` wordt via een keten van `G.interact` overschreven (`stad-doen.js:64-68`): wie wint (deur, NPC, plek, verstoppen) is
    niet voorspelbaar voor de speler (gespeeld: deur won van Ome Joop).
21. Getuigen, politie en missies gebruiken elk een eigen zicht- en padcode (`stad-missions.js:46-62`, `stad-police.js:87-93`, `stad-npc.js:13`).

---

## 5. Wat het "beta" maakt

- **Geen ruggengraat.** Er is geen hoofdlijn die zegt wat je vandaag in de stad moet doen. Het verhaal stopt na 9 missies; daarna
  zijn er alleen herhaalbare systemen naast elkaar. De sterkste prikkel om verder te spelen (rang in het klikspel) zit buiten de stad.
- **Breed en dun.** 25+ systemen die elk één ding doen (zitten, bak, vis, dobbel, uitkijk, foto, hond, race, tag, kooi), maar
  weinig die op elkaar ingrijpen. Je gaat vissen omdat het kan, niet omdat het iets oplevert voor je doel.
- **Herhaling.** Zeven missiepatronen voor 72 klussen, en 28 daarvan zijn hetzelfde. 231 prullenbakken met dezelfde uitkomsttabel
  (`stad-doen.js:109-115`).
- **Gebouwen zijn decor.** 16 deuren openen een menu uit een ander spel. Nergens loop je echt een bank, casino of politiebureau in.
- **Lege stukken.** Oostland is een wijk van alleen je eigen kavels, leeg tot je koopt (README:1297). Noorderpark, Villapark en het
  containerterrein zijn alleen missie-arena's.
- **Beloning voelt klein.** Alles schaalt met de straatbuit van je rang (`zScale`), dus de stad betaalt hetzelfde als het klikspel.
  Wat je alleen in de stad krijgt (respect, band, straatnaam-talenten) werkt ook alleen in de stad.
- **Lidmaatschap zonder smaak.** VIP en HR zien dezelfde stad (1.14). Er is niets om naar te verlangen.
- **Zichtbaar beta**: het woord "beta" in de toetsenbalk en de welkomstkaart (`stad-ui.js:39`, `:215`), knoppen die elkaar overlappen [d19].

---

## 6. Voorstel: de nieuwe stad als hoofdspel voor VIP en High roller

### 6.1 Uitgangspunten
1. **De stad is het spel, het klikspel is je telefoon.** Alles wat je in het klikspel doet, kan in de stad op een plek. Het
   klikspel blijft de snelle manier (en voor gratis spelers de enige).
2. **Eén doel tegelijk in beeld.** Altijd een actieve opdracht onderin met markering; de speler kiest welke (verhaal, klus,
   dagelijks) in de telefoon of bij de opdrachtgever.
3. **Gebouwen zijn plekken.** Met de interieur-motor van het verhaal (`stad-binnen.js`) krijgt elk belangrijk gebouw een kleine
   binnenruimte met loket, mensen en een handeling. Menu's verschijnen als paneel aan de zijkant, niet als ander spel.
4. **Elke klus een eigen vorm.** Niet 7 patronen voor 72 klussen maar ±14 missiesjablonen die passen bij wat de klus is (6.5).
5. **Drie stadsdelen met eigen karakter** (brief punt 15): Maashaven (Rotterdam), Domstad (Utrecht), Grachtengordel (Amsterdam).
   Fictieve namen die je herkent, geen echte merken of personen.
6. **Lidmaatschap als menukaart** (brief punt 9 en 16): VIP krijgt de stad, High roller krijgt er duidelijk meer bij (6.7).

### 6.2 Opbouw: drie stadsdelen, twaalf wijken
De kaart wordt breder (bijvoorbeeld 1400 × 900 m), met water als natuurlijke grenzen en elk stadsdeel met een eigen kleur,
bouwstijl, muziek en soort klussen. Verbindingen: een grote brug (Maashaven-Domstad), een snelweg met tunnel, een tram en een veerpont.

**Zuid: Maashaven (Rotterdams).** Hoog, modern, havens, beton en staal. Thema: smokkel, transport, havenmacht.
- *Kop van de Maas*: torens, de grote brug, het cruiseschip. Rijke kant.
- *Katendrecht*: oude zeemanswijk, nachtleven, cafés aan het water.
- *Waalhaven*: containers, kranen, loodsen, de douane. Grootste open misdaadgebied.
- *Delfshaven*: oud stukje met molen en grachtje, kleine handel, helers.

**Midden: Domstad (Utrechts).** Middeleeuws hart, werven langs de gracht, station en kantoren. Thema: geld, fraude, studenten.
- *Domkwartier*: de toren, de werven met kelders onder de straat (sluiproutes), de oude bank.
- *Stationskwartier*: groot station met winkelcentrum, kantoren, parkeergarages, de beurs.
- *Lombok*: volkswijk, markt, eethuisjes, scooters, buurtbazen.
- *Rijnstad*: nieuwbouw aan de rand, villa's en rijtjeshuizen: jouw woningen (vervangt Oostland als wijk die ook bewoners heeft).

**Noord: Grachtengordel (Amsterdams).** Smalle grachtenpanden, bruggetjes, toerisme, kunst en luxe. Thema: kunst, casino, elite.
- *De Gordel*: grachten, juweliers, veilinghuis, musea, rondvaartboten.
- *Het Wallenkwartier*: nachtbuurt met neon, coffeeshops, gokhallen (zonder expliciete inhoud, spel is 16+).
- *De Zuidkant*: zakendistrict met glazen torens en het casino.
- *IJ-Noord*: oude werf, kraakpanden, kunstenaars, veerpont, De Kooi.

### 6.3 Gebouwen en locaties (36)
Legenda: **V** = vanaf VIP, **HR** = alleen High roller. "Binnen" = echte binnenruimte; "Loket" = deur met paneel.

| # | Locatie | Stadsdeel/wijk | Wat je er doet | Lid |
|---|---|---|---|---|
| 1 | Café Het Gat (thuisbasis) | Domstad · Lombok | Klussenbord, opdrachtgevers, dagklussen ophalen, je crew ontmoeten | V |
| 2 | Onderbank (hoofdkantoor) | Domstad · Domkwartier | Binnen: storten, deposito, beleggen aan het loket; doelwit van de grote kraak | V |
| 3 | Beurs van de Dom | Domstad · Stationskwartier | Beleggen op een koersbord, voorkennis-missies, handelaars omkopen | V |
| 4 | Station en winkelcentrum | Domstad · Stationskwartier | Zakkenrollen, kluisjes, tram nemen, pakketjes, winkeldiefstal | V |
| 5 | Werfkelders | Domstad · Domkwartier | Sluiproutes onder de straat, verstopplekken, illegale pokerkelder | V |
| 6 | Markt van Lombok | Domstad · Lombok | Heler, dealen, eten (energie), straatgeld, buurtbaas | V |
| 7 | Studentenflat | Domstad · Lombok | Fraudecentrale ("Hoi mam", valse tickets): computer-minigame | V |
| 8 | Politiebureau Domstad | Domstad | Borg betalen, aangifte doen, agenten omkopen, bewijs laten verdwijnen | V |
| 9 | De Bajes | Domstad · rand | Je straf binnen uitzitten (cel, binnenplaats, werk), ontsnappen in fases | V |
| 10 | Rijnstad woningen | Domstad · Rijnstad | Je huis: binnen inrichten, kledingkast, garage, slapen = energie | V |
| 11 | Notariskantoor | Domstad · Domkwartier | Vastgoed kopen en verkopen, aktes vervalsen | V |
| 12 | Kledingzaak en kapper | Grachtengordel · De Gordel | Kleding passen voor de spiegel, outfit-perks, uiterlijk aanpassen | V |
| 13 | Juwelier Van Gelder | Grachtengordel · De Gordel | Overval (binnen), sieraden kopen en helen | V |
| 14 | Veilinghuis De Hamer | Grachtengordel · De Gordel | Kunstvervalsing veilen, kunstroof, bieden op buit | V |
| 15 | Stadsmuseum | Grachtengordel · De Gordel | Kunstroof met lasers en bewaking (sluipmissie) | V |
| 16 | Casino Royaal | Grachtengordel · De Zuidkant | Binnen: tafels lopen, alle casinospellen, kluis als missie | V |
| 17 | Gokhal De Gouden Draak | Grachtengordel · Wallenkwartier | Fruitautomaten, ondergronds online casino runnen | V |
| 18 | Coffeeshop/club Neon | Grachtengordel · Wallenkwartier | Dealen, beschermgeld, informanten, nachtwerk | V |
| 19 | Rondvaartsteiger | Grachtengordel · De Gordel | Boot huren, grachtenroutes, smokkel per boot | V |
| 20 | Werf IJ-Noord en De Kooi | Grachtengordel · IJ-Noord | Vechtclub, kraakpanden, tags, veerpont | V |
| 21 | Wapenhandel (achterkamer) | Grachtengordel · IJ-Noord | Wapens kopen en testen op een schietbaan | V |
| 22 | Sportschool De Bokszak | Domstad · Lombok | Trainen als minigame, sparren | V |
| 23 | Garage Van der Plaat | Maashaven · Waalhaven | Auto's wegzetten, werkplaats, overspuiten, papieren | V |
| 24 | Autokerkhof De Sloop | Maashaven · Waalhaven | Slopen, onderdelen, auto's laten verdwijnen | V |
| 25 | Containerterminal | Maashaven · Waalhaven | Containers omleiden, wapenlading, smokkelroute | V |
| 26 | Douanepost | Maashaven · Waalhaven | Inspecteurs omkopen, papieren, havenbaas | V |
| 27 | Katendrecht cafés | Maashaven · Katendrecht | Informanten, heling, beschermgeld, dobbelen | V |
| 28 | Molen van Delfshaven | Maashaven · Delfshaven | Opslag voor heling, verstopte buit | V |
| 29 | Havenloods 7 | Maashaven · Waalhaven | Gewoon werk (lossen met de heftruck), wit geld | V |
| 30 | Wasserette Schoon Geld | Maashaven · Katendrecht | Witwassen als dagelijkse taak | V |
| 31 | Spa Zeezicht | Maashaven · Kop van de Maas | Herstel, contacten met rijke klanten | V |
| 32 | Villa Cosa Nostra (familie) | Rijnstad · eiland | Familiehoofdkwartier, familieklussen | V |
| 33 | Penthouse in De Toren | Maashaven · Kop van de Maas | HR-woning met uitzicht, eigen lift, kluis en helipad | **HR** |
| 34 | Privéhaven en jacht | Maashaven · Kop van de Maas | Jacht als vluchtroute en feestlocatie, jachtroute-missies | **HR** |
| 35 | Vliegveld Polderveld (hangar) | buitenrand Maashaven | Privéjet, goudtransport, internationale klussen (Antwerpen, Genève, Londen als reis-missie) | **HR** |
| 36 | Privéclub De Kroon | Grachtengordel · De Zuidkant | High-stakes tafel, rechters en ministers omkopen, elite-verhaallijn | **HR** |

Daarnaast op straat (geen gebouw): geldautomaten, kranten, kraampjes, visstekken, uitkijkpunten, bankjes, tramhaltes, parkeerplaatsen.

### 6.4 Interactie
- **Eén actietoets met prioriteit die je ziet**: de dichtstbijzijnde handeling krijgt het label; staan er meer, dan kies je met
  een klein rad (`E` vasthouden). Nooit meer een deur die een persoon wegdrukt (4.4 punt 20).
- **Deuren**: open (binnenruimte), loket (paneel), dicht (met reden: "Vanaf Loopjongen", "Alleen High roller", "'s Nachts dicht").
- **Winkels**: binnen een toonbank en rekken; je pakt iets uit het rek en rekent af (of steelt het en loopt weg).
- **NPC's**: vaste mensen met rol (opdrachtgever, heler, agent, barman) staan op vaste plekken met naam en icoon; voorbijgangers
  houden hun korte keuzes (praten, beroven, zakkenrollen). Bewoners en band blijven (`stad-volk.js`).
- **Voertuigen**: auto, scooter, fiets (nu alleen bezorgen), boot op de grachten en havens, tram en veerpont als snelle reis.
  HR: jacht, helikopter-taxi naar het penthouse.
- **Telefoon**: het menu van het hele spel, in de stad: Opdrachten (één lijst met verhaal, klussen, dagelijks), Kaart, Berichten,
  Bank, Bezit, Crew, Instellingen. Geen apps meer die een ander spel openen; de klikspelfuncties krijgen een stadsvenster.

### 6.5 Elke misdaad uit het klikspel speelbaar in de stad
De 72 klussen blijven (zelfde kans, buit, energie, wachttijd en straf), maar krijgen één van 14 sjablonen en een passende plek.

| Sjabloon | Wat je doet | Klussen (id) | Plek |
|---|---|---|---|
| Bedelen | Mensen aanspreken, timing | bedelen | Station |
| Zakkenrollen | Achter het doelwit, timing | zakken, horloge | Station, terrassen De Gordel |
| Graaien | Pakken als niemand kijkt, wegwezen | winkeldief, flessen, pakket | Winkelcentrum, portieken Lombok |
| Fietsen/scooters | Slot knippen, wegrijden op de buit | fiets, scooter | Stationsstalling, Lombok |
| Auto | Openbreken, onderdelen, kortsluiten | autokraak, parkeer, katalysator, garagebox | Parkeergarage, Rijnstad |
| Bouwplaats | Kabel of stroom aftappen met bewaking | koper, stroom, bouwfraude | Bouwplaats Rijnstad |
| Taggen/heling | Muren, spullen verkopen | spuiten, heling | IJ-Noord, markt |
| Inbraak | Sluipen, slot, buit, vluchtauto | inbraak, pand, kasteel, rivaal, apotheek | Rijnstad villa's, kantoren Stationskwartier |
| Overval | Binnen: bedreigen, kassa/kluis, vluchten | winkel, ramkraak, juwelier, stadion | Avondwinkel, elektronica, Juwelier, stadion |
| Grote kraak (meerdelig) | Voorbereiden (plannen, crew, spullen), dan uitvoeren | bank, casino, centralebank, goudreserve, kunst, kroon | Onderbank, Casino, Museum |
| Transport onderscheppen | Rijden, klemrijden, overvallen | transport, vrachtwagen, goud, jet | Snelweg, Waalhaven, vliegveld (HR) |
| Haven en smokkel | Container omleiden, boot, douane | container, wapenlading, smokkel, tanker, rotterdam, jacht, scheepswerf, havenbaas | Waalhaven, Douane, werf |
| Fraude achter een scherm | Computer-minigame (bellen, phishing, tickets, webshop, facturen), dan geld ophalen bij een pinautomaat met een geldezel | telefoon, fruitautomaat, tickets, webshop, deurbel, witwas, drukkerij, datalek, cryptobeurs, renbaan, satelliet | Studentenflat, kantoor, drukkerij in IJ-Noord |
| Invloed en omkoping | Afspraak volgen, gesprek met keuzes, foto/bewijs verzamelen, envelop afgeven ongezien | snackbar, envelop, gokhal, afpersing, veiling, voorkennis, aanbesteding, minister, rechter, matchfix, kaaiman, kartelvrede, olympisch, wereldbank | Katendrecht, Beurs, stadhuis, Privéclub (HR) |

Klussen die in het buitenland spelen (diamant Antwerpen, geneve, londen) worden **reis-missies** vanaf het vliegveld (HR) of de trein
(VIP): je speelt de voorbereiding in de stad, het korte uitvoeringsdeel in een aparte kleine kaart.

### 6.6 Missiestructuur
**Drie lagen**
1. **Verhaallijnen** (eenmalig, met tussenstand opslaan per stap): per stadsdeel een opdrachtgever met 6 missies, daarna een
   gezamenlijke finale. HR heeft een vierde lijn.
2. **Klussen** (herhaalbaar, het klikspel in de stad): het bord in Café Het Gat en in de telefoon, met de sjablonen uit 6.5.
3. **Dagelijks**: 3 dagklussen die passen bij je rang, je spullen en je lidmaatschap (filter op wapen, auto, rang; oplossing voor
   4.2 punt 7), plus één "stadsevenement" per speldag (een transport, een veiling, een razzia) waar iedereen tegelijk aan mee kan doen.

**Verhaal en missies (30)**

*Lijn A · Domstad: "Het Gat" (opdrachtgever Ome Joop, start bij rang Rookie)*
1. Eerste klus: beschermgeld ophalen bij drie zaken op de markt (bestaat als j1).
2. Wielen: scooter stelen en naar Van der Plaat (j2, nu met scooter).
3. De verklikker: Benny schaduwen en fotograferen (j3).
4. Kelderwerk: via de werfkelders een pokerkelder leeghalen.
5. Les voor de Slangen: kluis op de bouwplaats, politie afschudden (j4).
6. De markt is van ons: buurtbaas van Lombok verslaan en de markt overnemen.

*Lijn B · Maashaven: "Kees en de haven" (vanaf Dief)*
7. Lossen: busje met drie adressen tegen de klok (k1).
8. Douane: hek kraken en pakket in de hangar leggen (k2).
9. Een rat aan boord: Wout op de pier (k3).
10. Nachtboot: smokkelboot door de havens sturen zonder zoeklicht.
11. Container 7: een container omleiden met de kraan.
12. De havenbaas: bewijs verzamelen in Katendrecht en de havenbaas laten tekenen.

*Lijn C · Grachtengordel: "Madame Lin" (vanaf Boef)*
13. Fiches: pasje rollen en camera's fotograferen (l1).
14. Valse meester: een vervalst schilderij in het veilinghuis laten verkopen.
15. Rondvaart: buit ophalen per boot langs vijf bruggen.
16. Het museum: kunstroof met lasers.
17. De Onderbank: de grote kraak (l2, nu met voorbereiding).
18. Finale "De Slang": drie lijnen komen samen, achtervolging door alle drie de stadsdelen.

*Lijn D · High roller: "De Kroon" (vanaf Gangster, alleen HR)*
19. Lidmaatschap van De Kroon: binnenkomen in de privéclub met de juiste outfit.
20. De rechter: een rechter volgen en een gesprek afdwingen.
21. Goud op Polderveld: goudtransport onderscheppen op het vliegveld.
22. Wolken: privéjet vol cash kapen.
23. Kaaiman: een geldstroom wegsluizen via het penthouse.
24. De kroonjuwelen: het grootste werk, met crew en jacht als vluchtroute.

*Losse stadsmissies (herhaalbaar, gebonden aan een plek)*
25. Razzia: de politie valt Café Het Gat binnen; vlucht met de buit door de werfkelders.
26. Transport: een geldtransport rijdt een route; klemrijden en overvallen (stadsevenement).
27. De veiling: bieden of stelen op de veilingavond (stadsevenement in De Gordel).
28. Straatrace door drie stadsdelen (bestaande races uitgebreid).
29. Verklikker in de wijk: zoek de getuige voor hij praat (na een arrestatie).
30. Geheimen van de stad: de 12 bestaande geheimen, verdeeld over de drie stadsdelen, plus 6 nieuwe per stadsdeel.

**Dagklussen (voorbeelden, 3 per dag uit een pool van 30+)**: haal beschermgeld op in je wijk, verkoop 3 spullen bij de heler,
lever een gestolen auto af, vang 3 vissen in de haven, schud de politie af, doe 2 klussen van het bord, breng een agent koffie,
help een toerist, win in De Kooi, witwas een bedrag in de wasserette. Alleen klussen die je met je huidige spullen kunt doen.

### 6.7 VIP tegenover High roller in de stad
Brief punt 9 en 16: VIP is de "filler", HR voelt als de echte stad.

| Onderdeel | VIP | High roller |
|---|---|---|
| Stadsdelen | Alle drie | Alle drie plus Polderveld (vliegveld) en Privéhaven |
| Gebouwen | 32 (tabel 6.3, #1-32) | 36: plus Penthouse, Jacht, Vliegveld, Privéclub De Kroon |
| Verhaallijnen | A, B, C en finale (18 missies) | Plus lijn D (6 missies) |
| Klussen | Alle 72 op het bord, reis-missies per trein (Antwerpen) | Plus reis-missies per jet (Genève, Londen, Dubai), sneller beschikbaar |
| Dagklussen | 3 per dag | 4 per dag, plus één HR-dagklus met grotere buit |
| Voertuigen | Auto's, scooter, fiets, huurboot, tram | Plus eigen speedboot, jacht, helikopter-taxi, sportauto uit de showroom |
| Crew | 1 crewlid mee op een klus | 2 crewleden, eigen specialist (hacker, chauffeur) |
| Woning | Rijnstad tot villa | Plus penthouse met kluis (bewaren zonder risico) en helipad |
| Wachttijden | VIP-korting van het klikspel | HR-korting plus snelle reis gratis |
| Lidbonus buit | +5% | +10% (bestaand) |
| Uiterlijk | Kleding uit de winkels | Plus exclusieve kledinglijn met perks |

### 6.8 HUD
Vaste plekken, minder lagen, één taal.
- **Linksboven (klein)**: portret, geld (contant/bank), energie en gezondheid als twee dunne balken. Naam en rang alleen in de telefoon.
- **Rechtsboven**: minikaart met wijknaam en klok; daaronder hooguit twee knoppen (Telefoon, Kaart). Emote en camera via toetsen
  of het telefoonmenu.
- **Onderin midden**: de actieve opdracht (één regel + afstand), tijdens een missie uitgebreid tot stap, tijd en "opgemerkt".
- **Boven het poppetje**: alleen het actielabel van de dichtstbijzijnde handeling.
- **Politie**: één sterrenschaal (1-5) voor stad en klikspel samen, rechtsboven bij de minikaart.
- **Meldingen**: één wachtrij rechts, hooguit twee tegelijk; grote banners alleen voor wijk binnenkomen, missie gelukt/mislukt en
  arrestatie, met uitleg waarom het misging ("De bewaker bij de krat zag je. Wacht tot hij wegkijkt.").
- **Start**: eerste keer één ingang: karakter maken (met voorvertoning van voren), dan direct de eerste verhaalmissie met Ome Joop
  op straat. Geen klikspel-rondleiding, geen keuze voor de verhaalmodus (die staat in de telefoon), geen woord "beta".
- **Telefoon (mobiel)**: HUD-kaart op een derde van de breedte, knoppen minstens 44 px, legenda van de kaart standaard dicht.

### 6.9 Wat we hergebruiken
- Missiemotor van het verhaal (`stad-verhaal.js`: stappen `go`, `talk`, `fight`, `car`, `drive`, `tail`, `foto`, `run`, `choice`,
  `mini`, `loot`, `wanted`) is rijker dan die van de klussen (`stad-missions.js`) en moet de basis worden voor alle missies.
- Interieurs (`stad-binnen.js`) voor de gebouwen uit 6.3.
- Minigames (`stad-mini.js`, `stad-kraak.js`): wel de wereld pauzeren of bewakers bevriezen zolang een minigame het scherm vult.
- Politie, getuigen, omkopen, wijken, bewoners, nieuws: blijven, maar delen één zicht- en padmodule.
- Opslag: de 17 `S.stad*`-sleutels kunnen bij een database-reset (brief punt 4) worden samengevoegd tot `S.stad = {...}` met
  per missie een tussenstand.

### 6.10 Open punten voor overleg
- Moet de stad de klikspelfuncties volledig vervangen voor VIP/HR (telefoon = klikspel), of blijven beide naast elkaar?
- Hoe groot wordt de kaart echt (prestaties op telefoon met software-WebGL lieten bij 800 × 660 m al GPU-stalls zien in de console)?
- Gratis spelers: een korte proefrit in de stad (bijvoorbeeld de eerste verhaalmissie) of alleen de teaser?
