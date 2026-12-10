# 07-casino · Specialist regels en verantwoord spelen

> **Geen juridisch advies.** Ik ben geen advocaat. Dit stuk zet feiten, bronnen en risico's op een rij zodat de eigenaar en
> een jurist (kansspel- en consumentenrecht) kunnen beslissen. Elk punt met "jurist" in §6 moet vóór de lancering getoetst.

Basis: inventaris 03 (casino) en 08 (§3 juridisch, §4 lidmaatschap), ontwerp 07-casino (§1, §3, §5, §6, §7), 01-spel-economie §13,
specialist 02-techniek/07-betalingen, code `server.js:50-59`, `lp-auth.js:45`, `lp-views.js:365,377,466,489`,
`lid-data.js:20-23,53-66`, `pages/skins.js:1-5,79-82`.

## 1. Feiten met bronnen

### 1.1 Wanneer is iets in Nederland een kansspel?
- **Wet op de kansspelen (Wok), art. 1**: verboden zonder vergunning is "gelegenheid geven om mede te dingen naar prijzen of
  premiën" waarbij de winnaars worden aangewezen door een kansbepaling waarop deelnemers in het algemeen geen overwegende
  invloed hebben. De Kansspelautoriteit (Ksa) toetst in de praktijk op drie dingen: **inzet, kans, prijs met waarde** [1].
- **Prijs met waarde = overdraagbaar.** Ksa, *Onderzoek naar loot boxes* (april 2018): "Er is sprake van een economische
  waarde op het moment dat er sprake is van een in-game goed dat overdraagbaar is." Van tien onderzochte loot boxes waren er
  vier in strijd met de wet (inhoud overdraagbaar, dus geld waard); zes niet, omdat de inhoud niet uit het spel kon. Ook over
  die zes zegt de Ksa dat ze verslaving kunnen bevorderen, en dat leeftijdscontrole en maatregelen tegen verslaving ontbraken [2].
- **Grens in de rechtspraak.** Rechtbank Den Haag (okt. 2020) gaf de Ksa gelijk tegen EA (FIFA-packs, dwangsom tot €10 mln.);
  de **Raad van State (9 maart 2022, 202005769/1)** vernietigde dat: de packs zijn geen *zelfstandig* spel maar onderdeel van
  een behendigheidsspel, en losse packs zijn op de zwarte markt moeilijk te verhandelen (er worden vooral hele accounts
  verkocht) [3]. Let op: ons casino **is** een zelfstandig kansspel (een slot is geen onderdeel van een behendigheidsspel).
  Het enige dat ons buiten de wet houdt is dus dat er **niets met geldwaarde te winnen is**. Dat is één poot, geen drie.
- **Sociale casinospellen.** Ksa-studie *Wisselwerking social games en kansspelen* (Intraval, april 2018): bij social casino
  games "maken gebruikers niet de kans om prijzen van reële waarde te winnen"; tegelijk noemt de Ksa (jaarverslag 2016)
  dat spelers "regelmatig overstappen van social casino games naar betaalde kansspelen". Respondenten vragen om
  waarschuwingen, time-outs na speeltijd en openheid over het verdienmodel [4]. Geen verbod, wel een aandachtspunt.
- **Buitenland als vergelijking.** De Britse Gambling Commission ziet social casino zonder geldprijs niet als gokken, maar
  kijkt scherp zodra "additional spins, credits or tokens or even loyalty points are tradeable" (augustus 2016) [5].

### 1.2 Reclame en minderjarigen
- Sinds 2023 een **verbod op ongerichte reclame** voor online kansspelen (Besluit werving, reclame en verslavingspreventie,
  Stb. 2023, 120), sponsoring afgebouwd tot 2025; minderjarigen en kwetsbaren moeten beter beschermd worden [6]. Dat geldt
  voor vergunninghouders; wij zijn er geen. Maar: elke koppeling met echt gokken (advertenties, affiliatelinks, "speel nu
  echt") maakt ons een wervingskanaal voor kansspelen. De Ksa-leidraad over dit verbod (maart 2026) staat bij de bronnen [7].
- **Google Play** verbiedt gesimuleerd gokken in apps die reclame voor echt gokken tonen ("must not provide simulated gambling
  content (for example, social casino apps; apps with virtual slot machines)") en verbiedt geld innen in ruil voor een kans op
  een prijs met waarde [8].

### 1.3 Leeftijd
- **PEGI** (nieuwe criteria vanaf juni 2026): spellen met **gesimuleerd gokken krijgen sinds 2020 PEGI 18**, ook als je er
  geen echt geld uit kunt halen; **betaalde willekeurige items** krijgen standaard **PEGI 16**; dagelijkse beloningen en
  reeksen minimaal PEGI 7, en PEGI 12 als je gestraft wordt voor niet terugkomen [9]. PEGI is voor een browserspel niet
  verplicht, maar het is de maatstaf die app-winkels, ouders en een rechter zullen gebruiken.
- **EU-richtlijnen bescherming minderjarigen (DSA art. 28, 14 juli 2025)**: echte leeftijdsverificatie aanbevolen om
  toegang tot "adult content such as pornography and gambling" te beperken; leeftijdsschatting in andere gevallen;
  zelfverklaring wordt niet als voldoende genoemd. Micro- en kleine ondernemingen zijn uitgezonderd. Ook: geen
  manipulatieve praktijken met "certain virtual currencies or loot-boxes", functies voor overmatig gebruik standaard uit [10].
- **Burgerlijk recht**: een minderjarige mag alleen gebruikelijke aankopen doen zonder toestemming van een ouder; een
  abonnement van een 16-jarige is aantastbaar (inventaris 08 §3.3). Ontwerp betalingen eist al 18+ bij betalen.

### 1.4 App-winkels en betaalproviders
- **Apple 5.3**: echtgeldgokken alleen met vergunning, geo-beperkt en gratis in de winkel; geen in-app-aankoop van tegoed
  voor echtgeldgokken (5.3.3). Loot boxes: kansen vóór aankoop tonen (3.1.1) [11].
- **Mollie** accepteert niet: "Games of chance for which the provider does not have the correct permit", "Unlicensed
  alternative currencies" en "Deceptive, unfair or predatory products" [12]. Een lidmaatschap van een spel valt daar niet
  onder, maar alleen zolang het casino aantoonbaar geen kansspel is. Een afwijzing of bevriezing door Mollie is
  praktisch een groter risico dan een Ksa-handhaving.
- **Stripe**: verboden zijn "Games of chance including … casino games, sweepstakes and contests" met een prijs van waarde
  en "payments of an entry or player fee that promise … a prize of value"; verkoop van in-game valuta of items is
  *restricted* (vooraf goedkeuring) [13].
- **EU consumentenautoriteiten (CPC, maart 2025)**: prijzen in euro's, geen verwarrende eigen valuta, kinderen niet
  uitbuiten, herroepingsrecht noemen [14]. Raakt ons zodra iets voor echt geld te koop is.

### 1.5 Hulp
- Rijksoverheid verwijst naar **OpenOverGokken** (`openovergokken.nl`, 24 uur per dag telefonisch of online, ook voor familie)
  en naar **Cruks** (`cruksregister.nl`, gokstop voor legaal gokken) [15]. Telefoonnummer vóór publicatie op die site nalopen.

## 2. Toets

**Goed in het concept 07-casino**
- §6 en §5.2: RTP, kaartgeld en bonuskans gelijk voor iedereen; test 7 ("VIP en gratis met dezelfde seeds = dezelfde uitkomst").
- §5.5: munt met 0% weg en "kleur volgt het geld": het casino is geen wasstraat meer.
- §7: 18+-bevestiging op de server (403 zonder), pauze die niet eerder open kan, eigen limieten (strenger direct, ruimer na
  24 u), herinnering met netto resultaat, geen bijna-winst-lokkertjes, spelgeldregel in lobby en bij elk saldo.
- §3.4: uitdagingen nooit "verlies €…" of "zet €… in". §3.5 statistieken met "jouw RTP naast de echte RTP".

**Fout of zwak (nu in de code)**
1. `lp-views.js:466` en `lid-data.js:59-66`: leden krijgen **hogere RTP en cashback** ("De kasten betalen gemiddeld iets meer
   terug"). Betalen voor betere kansen is het sterkste argument dat het lidmaatschap een inzet in het casino is. Moet weg (§4).
2. `pages/skins.js:1-5,79-82`: **wapenkisten** (willekeurige skins) alleen voor VIP/HR, HR met betere verwachte waarde, in de
   casinobalk. Betaald lidmaatschap → toegang tot en betere kansen in een loot box: PEGI 16-terrein en precies de mix die
   de Ksa in 2018 aanwees. Economie §11 schrapt de kisten al; dat bevestig ik.
3. `server.js:54`, `lp-auth.js:45`: alleen een vinkje "16 jaar of ouder"; het casino zegt 18+ (`casino.js:3`,
   `lp-views.js:365`) maar controleert niets (inventaris 08 §3.3).
4. Codes `casino`, `jackpot`, `trainwreck` (inventaris 08 §4.1): openbare geldcodes rond het casino; worden al geschrapt.

**Fout of zwak (in de ontwerpen)**
5. 07-casino §1/§6 en 01-economie §13 spreken elkaar tegen: achterzaal VIP+HR tegenover "High roller-zaal alleen HR", lidK
   ×1/×1,5/×3 tegenover max inzet ×1/×2/×4. Eén tabel kiezen (voorstel §4).
6. §2.11 **Rad 1/2/3 draaien per lidmaatschap**: betaling koopt extra willekeurige trekkingen. Zonder geldwaarde geen
   kansspel, maar PEGI rekent items die je "direct of indirect" met echt geld krijgt tot betaalde willekeurige items (16+).
7. §7 18+ is een knop "Ik ben 18 of ouder": een 16-jarige klikt erdoorheen, en dat staat dan op ons conto als bewuste toelating.
8. §3.4 weektoernooi en §2.11 rad: prijzen zijn spelgeld (goed). Maar 07-betalingen §3.6 kent **cadeaucodes voor VIP/HR in
   winacties**. Valt zo'n code ooit als prijs uit het rad, een toernooi of een loting, dan is er een prijs met geldwaarde.
9. 01-economie §11 familiekas: spelgeld gaat van leden naar de top 10. Geld tussen spelers is zo'n route waarlangs spelgeld
   "overdraagbaar" wordt en dus handelswaarde krijgt (accounts verkopen, "zet 10 mln. op mijn account en ik betaal je").
10. Ontbreekt: verwijzing naar hulp, "casino voor altijd uit", een vaste uitleg over het verdienmodel, en wat er gebeurt met
    spelers die spelgeld of accounts voor echt geld verhandelen (voorwaarden).

## 3. Aanbevelingen

### 3.1 Het principe in één zin (voor voorwaarden, FAQ en codecommentaar)
"Spelgeld en alles wat je in het spel krijgt heeft geen waarde in echt geld, is niet te koop, niet uit te betalen en niet over
te dragen. Een lidmaatschap koopt tempo, gemak en inhoud, nooit een inzet of een betere kans in het casino."

### 3.2 Leeftijd: voorstel
| Onderdeel | Grens | Hoe |
|---|---|---|
| Spel (klikspel, stad) | **16+** blijft mogelijk | Bij registreren **geboortemaand en -jaar** (neutrale vraag, geen vooringevuld jaar, geen hint welk jaar "genoeg" is). Onder 16: geen account. Niet zelf te wijzigen; correctie alleen via hulp. |
| Casino | **18+** | Server rekent leeftijd uit geboortedatum. Onder 18: casino staat niet in het menu, API geeft 403, landingspagina-tab casino blijft zichtbaar (uitleg). Op de 18e verjaardag gaat het open met de bevestiging uit §7. |
| Betalen | **18+** | Zelfde geboortedatum plus het vinkje uit 07-betalingen §3.4. |
| Alternatief | hele spel 18+ | Eenvoudigst, één grens, past bij PEGI 18 voor gesimuleerd gokken. Kost de 16- en 17-jarigen. Beslispunt 1. |

`casino_speler.achttien_op` wordt `accounts.geboren` (`DATE`, dag = 1) plus `casino_bevestigd_op`. AVG: geboortemaand en
-jaar zijn nodig voor de leeftijdsgrens; in de privacyverklaring noemen. Echte leeftijdsverificatie (ID, iDIN) is voor
spelgeld zwaar en ongebruikelijk; de DSA-richtlijnen zonderen kleine bedrijven uit [10]. Vraag aan de jurist (§6).

### 3.3 Lidmaatschap en casino: wat kan en wat niet
Risico: **L** laag, **M** middel, **H** hoog. "Prijs" = juridische poot die erdoor sterker wordt.

| Koppeling | Advies | Risico en waarom |
|---|---|---|
| Hogere RTP, bonuskans, jackpotkans, cashback/kaartgeld | **Nooit** | H. Betalen voor betere kansen; maakt het lidmaatschap feitelijk een inzet, onverenigbaar met de eigen teksten, PEGI en Mollie-toets |
| Kisten, loot boxes of willekeurige items alleen voor leden of beter voor leden | **Nooit** | H. Ksa 2018 en PEGI 16. Kisten zijn al geschrapt |
| Spelgeld, fiches of "startkapitaal" bij een lidmaatschap of los te koop | **Nooit** | H. Dan is de inzet echt geld waard; met winst die je kunt gebruiken ontstaan alle drie de poten zodra iets overdraagbaar is |
| VIP/HR-tijd of cadeaucodes als prijs in rad, toernooi, kraslot of loting | **Nooit** | H. Prijs met geldwaarde (€7 tot €9 per maand) door toeval = kansspel of promotioneel kansspel |
| Spelgeld of casinowinst overdragen tussen spelers | **Nooit** in het casino; elders zo klein mogelijk | H als overdragen kan, want dan ontstaat een markt. Familiekas: vaste regels, plafond, geen vrije overboekingen |
| Hogere inzet- en dagwinstlimieten (lidK) | **Mag, beperkt**: ×1 / ×1,5 / ×2 | M. Kansen gelijk, maar "meer inzetten" is het opvallendste casinovoordeel. Niet bovenaan de menukaart; geen hogere verlieslimiet dan de speler zelf instelde |
| Achterzaal (baccarat) alleen voor leden | **Liever voor iedereen**, leden alleen uiterlijk (eigen laken) | M. Casino-inhoud achter betaalmuur; "betaal om meer te gokken" |
| Extra draaien aan het rad (2/3) | **Gelijk voor iedereen (1)**; leden krijgen in plaats daarvan iets vasts, niet willekeurig | M. PEGI telt indirect betaalde willekeurige items mee [9] |
| Meer automatisch draaien (50/100/250) | **Gelijk voor iedereen (50)**, altijd met stopgrens | M. Meer automatisch spelen is meer volume, het tegendeel van verantwoord spelen |
| Snelheid 3×, bonus overslaan | **Voor iedereen of weg** | L-M. Sneller spelen verhoogt tempo van verlies; 3× alleen voor betalers stuurt naar sneller gokken |
| Langere geschiedenis, CSV, statistieken | **Mag** | L. Inzicht is verantwoord spelen; beter: statistieken voor iedereen, alleen de CSV voor leden |
| Uiterlijk: kaartkleur, fiches, laken, lobbythema | **Mag** | L. Cosmetisch, geen kans, geen waarde |
| Ranglijst- of toernooilabel | **Mag** | L. Toernooi zelf gelijk voor iedereen; prijzen spelgeld en titels |

Voorstel voor de casinorij op de menukaart (één bron, `LID` in `regels.js`): *Inzetlimieten ×1 / ×1,5 / ×2 · uiterlijk ·
geschiedenis 50 / 500 / 2.000 + CSV · kansen voor iedereen gelijk*. Al het andere uit 07-casino §6 gaat naar "voor iedereen".

### 3.4 Verantwoord spelen: maatregelen die bij spelgeld passen
1. **Pauze** (§7 houden) plus **"Casino voor altijd uit"**: alleen weer aan via hulp, na 7 dagen.
2. **Eigen limieten** (§7 houden). Standaard aan voor nieuwe casinospelers: herinnering na 60 minuten.
3. **Herinnering ook zonder limiet**: na 2 uur onafgebroken casino één keer per sessie de melding uit §5.2 (zie teksten).
4. **Eerlijke statistieken** (§3.5 houden): netto per dag, jouw RTP naast de echte, ook als het negatief is. Nooit alleen winst tonen.
5. **Geen opjagen**: geen aftellers op casinoaanbiedingen, geen "bijna!"-animatie, winst onder de inzet niet vieren
   (geen geluid of vonken als uitbetaling < inzet), geen meldingen buiten het spel over het casino, het rad zonder
   reeksverlies (§2.11 zevende draai: bonus mag, maar niet "je reeks is weg").
6. **Geen koppeling met echt gokken**: geen advertenties, geen affiliatelinks, geen echte casinomerken, op de hele site.
7. **Verwijzing naar hulp** in "Zo werkt het", bij de pauzeknop en op `/casino` (OpenOverGokken).
8. **Signaal voor beheer**: wie 7 dagen achter elkaar meer dan 3 uur casino speelt, krijgt één keer een rustige melding;
   in het beheerpaneel zichtbaar, geen automatische straf.

### 3.5 Teksten (eindredactie: geen gedachtestreepjes, overal "je")
**A. Vaste regel in lobby en bij elk saldo**
"Spelgeld · 18+ · Je kunt hier geen echt geld inzetten, winnen of opnemen."

**B. Eerste bezoek (18+-scherm)**
"Het casino is voor 18 jaar en ouder. Je speelt met spelgeld. Dat heeft geen waarde: je kunt het niet kopen, niet
uitbetalen en niet aan iemand anders geven. Een lidmaatschap verandert niets aan je kansen."
Knoppen: "Naar het casino" · "Liever niet". (Leeftijd komt uit je account; geen eigen knop "Ik ben 18".)

**C. Zo werkt het (onderaan elk spel)**
"Elk spel heeft een vaste uitbetaling (RTP), voor iedereen gelijk, ook voor leden. Over veel rondes verlies je altijd een
klein deel. Merk je dat spelen je meer kost dan plezier oplevert, ook met nepgeld? Neem pauze of zet het casino uit. Wil je
praten over gokken, ook over spellen zonder echt geld? Kijk op openovergokken.nl."

**D. Herinnering**
"Je speelt nu 2 uur. Netto vandaag: −€12.400 spelgeld. Doorgaan of even stoppen?" Knoppen: "Stoppen" (links, groot) · "Doorgaan".

**E. Pauze**
"Je casino is dicht tot zaterdag 14:00. Eerder openen kan niet. De rest van het spel speel je gewoon."

**F. Lidmaatschapspagina, casinorij** (vervangt `lp-views.js:466`)
"En in het casino? Je mag hoger inzetten en krijgt een eigen kaartkleur. De kansen zijn voor iedereen precies gelijk. Het
casino is alleen spelgeld en voor 18+: je kunt niets winnen of uitbetalen, ook niet met een lidmaatschap."

**G. Voorwaarden, artikel spelgeld**
"Spelgeld, spullen, kleding, rangen en alles wat je in het spel krijgt, zijn geen eigendom en hebben geen waarde in geld. Je
kunt ze niet kopen, verkopen, ruilen of laten uitbetalen. Verkoop of koop je spelgeld, spullen of een account voor echt
geld, of bied je dat aan, dan mogen we je account sluiten zonder terugbetaling van een lopend lidmaatschap."

**H. Voet van de site**
"16+ · casino 18+ · alleen spelgeld, niets te winnen of uit te betalen · Hulp bij gokken: openovergokken.nl"

**I. `/casino` bovenaan** (inventaris 08 §6): A + "Waarom een casino in een misdaadspel? Omdat het bij de stad hoort.
Daarom zijn de kansen eerlijk, staan ze erbij, en kun je het casino uitzetten."

## 4. Wat eruit kan en wat moet blijven
**Eruit**: RTP en cashback per lidmaatschap (`lid-data.js:59-66`, `lp-views.js:466`, `lp-views.js:489` "zie RTP in de
tabel"); wapenkisten en hun VIP/HR-poort (`skins.js`); 16+-vinkje als enige leeftijdsgegeven (`server.js:54`, `lp-auth.js:45`);
knop "Ik ben 18 of ouder" als bewijs; rad-, automatisch- en snelheidsverschillen per lidmaatschap; achterzaal alleen voor leden;
geldcodes rond het casino.
**Blijven**: alles uit 07-casino §7, kansen gelijk (§6 eerste rij, test 7), kleur volgt het geld, RTP zichtbaar per spel,
uitdagingen zonder verlies- of inzetdoelen, rad zonder inzet, spelgeldregel op vaste plekken.

## 5. Vijf beslispunten voor de hoofdontwerper
1. **Leeftijd: geboortemaand en -jaar bij registreren, spel 16+, casino en betalen 18+ uit die datum** (of het hele spel 18+).
   *Risico als niet:* het casino blijft open voor iedereen die een knop durft te drukken; PEGI en de Ksa kijken juist naar
   gesimuleerd gokken bij jongeren [2][9].
2. **Lidmaatschap raakt het casino alleen via limieten (×1/×1,5/×2) en uiterlijk.** Rad, automatisch draaien, tempo en
   achterzaal gelijk voor iedereen. *Risico als niet:* het lidmaatschap ziet eruit als "betaal om meer te gokken"; zwakke
   positie bij Mollie, PEGI 16/18-discussie, slechte pers.
3. **Spelgeld nooit te koop, nooit uit te betalen, nooit vrij over te dragen; geen VIP-tijd als prijs.** In voorwaarden, in
   code (geen overboekingen) en als vaste test. *Risico als niet:* één poot (geen waarde) houdt ons buiten de Wok; die valt
   dan weg en het casino wordt een illegaal kansspel [1][2][3].
4. **Hulp en zelfbescherming standaard**: herinnering na 60 min standaard aan, "casino voor altijd uit", verwijzing naar
   OpenOverGokken, geen viering van verlies. *Risico als niet:* we hebben geen antwoord op de vraag van de Ksa uit 2018 wat
   we doen tegen verslaving [2][4].
5. **Nergens reclame of links voor echt gokken, ook niet later als verdienmodel.** *Risico als niet:* we worden een
   wervingskanaal voor kansspelen naar 16- en 17-jarigen; Google Play sluit dat combinatie uit [6][8].

## 6. Vragen voor een jurist
1. Valt ons casino (zelfstandig kansspel, inzet en winst in spelgeld zonder waarde, betaald lidmaatschap ernaast) buiten
   art. 1 Wok? Verandert dat als het lidmaatschap hogere inzetlimieten geeft?
2. Is een betaald lidmaatschap dat (onder meer) hogere casinolimieten geeft een "inzet" in de zin van de Wok?
3. Welke maatregelen tegen accounthandel en spelgeldverkoop door derden zijn nodig om "geen economische waarde" vol te
   houden (voorwaarden, detectie, sluiten)? Wat als een markt ontstaat buiten onze schuld?
4. Is de familiekas (automatische verdeling van spelgeld onder spelers) een vorm van overdraagbaarheid die telt?
5. Volstaat zelfopgave van geboortedatum voor 18+ in het casino en bij betalen, of is meer nodig (iDIN, ID)? Vallen wij
   onder art. 28 DSA (online platform? klein bedrijf?) [10]
6. Mag een 16- of 17-jarige met toestemming van een ouder een lidmaatschap nemen, en wat als dat lidmaatschap ook
   casinovoordelen geeft die hij niet mag gebruiken?
7. Winacties met cadeaucodes (07-betalingen §3.6): wanneer is dat een promotioneel kansspel, en welke regels gelden dan?
8. Moeten wij ons houden aan reclameregels voor kansspelen (Wrvk, Reclamecode) als we het casino op de landingspagina tonen
   aan bezoekers vanaf 16?
9. Welke tekst in de voorwaarden over "spelgeld is geen eigendom" houdt stand onder het consumentenrecht (oneerlijke bedingen)?
10. Wat moeten we doen bij een database-reset met spelgeld en lidmaatschap (geen waarde, maar wel betaalde voordelen)?

## Bronnen
1. Wet op de kansspelen, art. 1 (Stb. 1964, 483): [stb 1964 483](https://zoek.officielebekendmakingen.nl/stb-1964-483.pdf) ·
   CMS: [Kansspelautoriteit: loot boxes kunnen onder reikwijdte Wet op de kansspelen vallen](https://cms.law/nl/nld/publication/kansspelautoriteit-loot-boxes-kunnen-onder-reikwijdte-wet-op-de-kansspelen-vallen)
2. Kansspelautoriteit: [Onderzoek naar loot boxes, een buit of een last (2018)](https://kansspelautoriteit.nl/publish/library/17/onderzoek_naar_loot_boxes_-_een_buit_of_een_last_-_nl.pdf)
3. Raad van State: [Dwangsom onterecht opgelegd: loot boxes](https://www.raadvanstate.nl/actueel/nieuws/@130206/dwangsom-onterecht-opgelegd-loot-boxes/) ·
   NOS: [Overwinning voor maker FIFA-games](https://nos.nl/l/2420438)
4. Kansspelautoriteit / Intraval: [Wisselwerking social games en kansspelen (2018)](https://kansspelautoriteit.nl/publish/library/17/wisselwerking_social_games_en_kansspelen_2018_1.pdf)
5. Gambling Commission: [Shines light on virtual currencies, eSports and social gaming](https://www.gamblingcommission.gov.uk/news/article/gambling-commission-shines-light-on-virtual-currencies-esports-and-social)
6. Rijksoverheid: [Verbod op ongerichte gokreclames en sponsoring](https://www.rijksoverheid.nl/ministeries/ministerie-van-justitie-en-veiligheid/nieuws/2022/07/08/verbod-op-ongerichte-gokreclames-en-sponsoring) ·
   [Stb. 2023, 120](https://zoek.officielebekendmakingen.nl/stb-2023-120.pdf)
7. Kansspelautoriteit: [Leidraad verbod op ongerichte reclame](https://kansspelautoriteit.nl/sites/default/files/2026-03/Leidraad%20verbod%20op%20ongerichte%20reclame.pdf) (niet volledig gelezen)
8. Google Play: [Real-Money Gambling, Games, and Contests](https://support.google.com/googleplay/android-developer/answer/9877032?hl=en)
9. Osborne Clarke: [Games with loot boxes get 16-plus age rating in Europe under PEGI overhaul](https://www.osborneclarke.com/insights/games-loot-boxes-get-16-plus-age-rating-europe-under-pegi-overhaul)
10. Europese Commissie: [Commission publishes guidelines on the protection of minors](https://digital-strategy.ec.europa.eu/en/library/commission-publishes-guidelines-protection-minors)
11. Apple: [App Review Guidelines](https://developer.apple.com/APP-store/review/guidelines/) (3.1.1 en 5.3)
12. Mollie: [Which products and services does Mollie not accept?](https://help.mollie.com/hc/en-gb/articles/115000939369-Which-products-and-services-does-Mollie-not-accept)
13. Stripe: [Restricted businesses](https://stripe.com/legal/restricted-businesses?cId=cj)
14. Linklaters: [EU consumer protection guidance for in-game virtual currencies](https://techinsights.linklaters.com/post/102k6t4/game-changer-eu-introduces-consumer-protection-guidance-for-in-game-virtual-curr)
15. Rijksoverheid: [Waar vind ik hulp bij gokproblemen?](https://www.rijksoverheid.nl/documenten/vraag-en-antwoord/kansspelen/waar-vind-ik-hulp-bij-gokproblemen)
