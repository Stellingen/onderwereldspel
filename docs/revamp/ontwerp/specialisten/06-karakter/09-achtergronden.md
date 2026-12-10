# Specialist 06-karakter/09: achtergronden bij het begin van een spel

Gelezen: BRIEF, 00-koers, inventaris 05 (§3.7, §5, §6.3), ontwerp 06 (§1, §5.3, §6.2, §8), ontwerp 01 (§1-§7, §9.8, §10,
§11, §12, §13), 05-stad-wereld §5, 07-casino §3.3 en §5, 01-spel/09 en 03-ui/09. Rekenwerk met een klein model in mijn kladmap
(`ach.js`, kan weg zijn); de formules en aannames staan in §3.2, zodat iemand anders het kan nabouwen in `scripts/sim/`.

## 1. Wat de beste praktijk is

1. **Een trek is een ander regelset, geen ander getal.** De traits van Fallout zijn bewust "waardeneutraal": elk voordeel heeft
   een nadeel, en de goede traits veranderen hoe je speelt (Gifted: betere eigenschappen, zwakkere vaardigheden). Trekken die
   alleen een getal verschuiven worden overgeslagen of altijd gekozen.
2. **Een keuze is interessant als hij iets kost, past bij je eigen speelstijl en lang meegaat**, en de speler genoeg weet om
   de gevolgen te zien (Sid Meier, GDC 2012). Voor ons: de kaart moet in woorden zeggen voor wie hij is.
3. **Startkeuzes moeten eerlijk zijn, keuzes onderweg niet** (Sirlin): wat je vóór het spel vastlegt moet bij gelijke
   vaardigheid een gelijke kans geven. Hoe ongelijker de opties, hoe meer rekenwerk nodig is om ze eerlijk te houden.
4. **Achtergrond werkt het sterkst in gesprekken.** Baldur's Gate 3 geeft per achtergrond twee vaardigheden, eigen
   gespreksopties en een eigen manier om inspiratie te verdienen; de keuze ligt vast na het begin. RimWorld doet het met
   vaste plussen en minnen per vaardigheid en soms een verboden soort werk: klein, leesbaar, met echte gevolgen.
5. **Een achtergrond die na het begin niets meer doet, voelt als nep.** De levenspaden van Cyberpunk 2077 kregen kritiek
   omdat ze na de eerste missie samenvallen en vooral wat extra zinnen opleveren.
6. **Omscholen mag, maar moet iets kosten dat meegroeit.** Diablo 4 maakt respecs duurder per level zodat je aan je personage
   gehecht raakt, en verlaagde de prijs na kritiek: duur genoeg om na te denken, niet zo duur dat je opnieuw begint. Torn laat
   je van baan wisselen met een nieuw sollicitatiegesprek; sommige baanvoordelen blijven daarna (passief).
7. **Geen eigenschap koppelen aan afkomst, huidskleur of buurt.** Verdeel huidtinten niet naar regio, koppel kapsels niet aan
   huidskleur, generaliseer niet over groepen (Culturalization guide, racism vs colorism). Een achtergrond is dus een beroep of
   levensfase, nooit een wijk of herkomst.

## 2. Toets

**Goed in ontwerp 06 §5.3**: elke achtergrond heeft een voordeel én een nadeel, telt mee onder de kledingplafonds en bepaalt
de startoutfit. Wisselen kost geld en tijd. Achtergrond staat in `S.persoon.achtergrond`, één veld, makkelijk te bouwen.

**Fout of zwak**
- **Stereotypen van buurt en herkomst**: "Straatkind uit de Bijlmer", "Monteur uit Rotterdam-Zuid", "Ex-bokser uit de Pijp",
  "Teler uit het Westland" (dat laatste leest in een misdaadspel als wietteelt in een echte regio). Inventaris 05 §6.3 heeft
  hetzelfde. Eruit, zie §3.4.
- **Alleen getallen, geen speelstijl.** Alle acht geven 1 of 2 van dezelfde 8 kledingeffecten. Niemand speelt anders als
  Barman dan als Monteur; casino, handel, familie en stad komen niet voor.
- **De waarde klopt niet met ontwerp 01.** 06 rekent in kledingpunten (buit 1,0, XP 0,8, energie 0,6, vluchten 0,5). Met de
  getallen van 01 is 1% energie over 90 dagen ±3× zoveel waard als 1% buit, en 10% vluchten minder dan 1% buit (tabel §3.2).
  Daardoor is Student (+6% XP) in mijn model ±7% van het inkomen waard en Straat (−3% inkomen, +4% energie) veel meer dan
  Boekhouder. "Netto 1,8 tot 3 punten" zegt dus niets over wat de speler echt krijgt.
- **Voordelen die verdwijnen**: XP is na Peetvader (dag ±90) niets meer waard, inkomen uit zaken is de eerste weken bijna
  niets. Een achtergrond die op één van die twee leunt is vroeg of laat duidelijk de beste of de slechtste.
- **Plafond slokt de achtergrond op.** Gaat de achtergrond in dezelfde som als de kleding (06 §6.2), dan is hij bij iemand
  met veel kleding op hetzelfde effect half of niets waard, en verdwijnt het nadeel helemaal (ruw 70 − 3 is nog steeds 12).
- **Startoutfit met effecten** (06: "vier stukken tot rang 4") maakt de vergelijking scheef: Bokswraps geven +5% energie,
  dat is volgens §3.2 meer waard dan de hele achtergrond.
- **Moment van kiezen botst**: 06 §5.1 en 03-ui-ux §9 zetten de keuze in de maker op seconde één; 01-spel/09 en 03-ui/09
  willen hem na de eerste vlucht. **Wisselprijs** € 2.500 × (1 + rang) is op Peetvader € 50.000 bij € 1,1 mln per dag: gratis.
- **Plafonds 01 en 06 verschillen**: 01 §6.2 kleding kans max 6, buit max 10%; 06 §6.2 kans 4, buit 12%.

## 3. Aanbevelingen

### 3.1 De definitieve acht

Elke achtergrond heeft **één speelstijl** (welke klussen, handel, casino, familie of stad), **één voordeel**, **één regel** die
anders laat spelen, **één nadeel** en startkleren. Getallen zijn hoe het spel ze toont; `soort` = alleen op die soort klussen.

| Achtergrond | Speelstijl | Voordeel | Regel | Nadeel |
|---|---|---|---|---|
| **Zakkenroller** | klussen: straat en kraak | +4 kans op straat- en kraakklussen | na een mislukte klus 25% minder kans dat je wordt opgepakt (alle soorten) | −2% buit |
| **Bokser** | klussen: geweld | +3 kans op geweldklussen | mislukte geweldklus kost 10 gezondheid in plaats van 15; in de stad knok je met één slag extra | +12% wachttijd, +15% hitte |
| **Croupier** | klussen: fraude en invloed, casino | +4 kans op fraude- en invloedklussen | casino: kaartpunten ×1,5 en een vierde uitdaging per dag (kansen en kaartgeld blijven gelijk, 07 §5.2) | −14% vluchten |
| **Koerier** | klussen: smokkel, de stad | +3 kans op smokkelklussen, +15% vluchten | reizen tussen stadsdelen 30% korter; in de stad rijdt je scooter of fiets 10% harder | +15% hitte |
| **Markthandelaar** | handel (dealen) | +3% dealprijs | jouw verkoop drukt de buurtprijs half zo hard (0,1% in plaats van 0,2%) | −4% buit, +15% hitte |
| **Boekhouder** | geld en zaken | +2% inkomen uit zaken | witwassen kost 3 punten minder (niet onder de vloer van 10%) | −5% vluchten |
| **Barkeeper** | familie | −15% wachttijd, +1,5% buit | familie-eer +25%; bij het toelatingsgesprek mag één antwoord fout | +10% hitte |
| **Student** | snel groeien, alles een beetje | +2,5% XP | vanaf Peetvader: je XP-voordeel wordt +4% buit; training 15% korter | −1% energie |

**Tekst op de kaart** (twee zinnen, geen plaats of herkomst):

| Achtergrond | Tekst |
|---|---|
| Zakkenroller | Je werkte jaren op drukke pleinen en in volle trams. Je weet wanneer iemand niet oplet, en wanneer je beter kunt doorlopen. |
| Bokser | Je stond jaren in de ring en daarna aan de deur van een club. Een klap vang je op, maar onopvallend ben je niet. |
| Croupier | Je deelde kaarten in het casino en zag elke avond hoeveel geld er langs de tafel ging. Je leest mensen en cijfers, maar hard wegrennen is niets voor jou. |
| Koerier | Je kent elke straat van de stad vanaf je scooter, met een pakketje achterop. Je bent snel weg, alleen kent de halve stad je gezicht. |
| Markthandelaar | Om vijf uur stond je kraam en om zes uur wist je wat alles moest kosten. Handelen gaat je goed af, zelf iets weghalen minder. |
| Boekhouder | Je deed de boeken voor bedrijven die liever niet alles opschreven. Je weet hoe geld schoon wordt, maar een achtervolging is niets voor jou. |
| Barkeeper | Je stond achter de bar waar de hele buurt een keer binnenkomt. Mensen vertellen je dingen en gunnen je wat, maar iedereen kent je gezicht. |
| Student | Je stopte halverwege je studie omdat er buiten meer te leren viel. Je pikt alles snel op, maar de lange nachten kosten je wat. |

Namen zijn beroepen, geen geslacht ("Barkeeper", "Markthandelaar"); de pop bepaalt hoe je eruitziet.

### 3.2 Rekenwerk: waarde over 90 dagen

**Model** (gratis speler, ontwerp 01): 750 energie per dag, rang volgens de tabel in §3 (Peetvader dag 90), actief inkomen
`A = 750 × W(r)` met `W(r) = 10 × 1,3^r` (glijdend tussen rangen), passief `ρ(t) × A` met ρ = 0 / 7 / 24 / 35 / 37 / 72% op dag
0 / 7 / 30 / 60 / 90 / 180 (§12), waarvan 80% zaken. XP-voordeel en energie versnellen de klok: rang op dag t = rang van de
gewone speler op `t × (1 + xp) × (1 + 0,8 × en)`. Per klus gemiddeld 70% kans, 30% mislukt; opgepakt kost gemiddeld 6,5% van de
klusbuit (cel `0,5 × W` per minuut plus 5% beslag, vluchtkans 55%, §7.2-7.4). Hitte kost gemiddeld 3 kanspunten in een sessie;
wachttijd telt 5% van zijn procent (de wachttijd is korter dan het bijladen van de energie, alleen in lange sessies merk je
hem). Dealwinst = helft van de omzet (+1% prijs = +2% winst). Witwassen: 50% van het zwarte geld, zakenprofiel 80%.

**Profielen**: *gemengd* = energie 35% straat+kraak, 25% geweld, 25% fraude+invloed, 15% smokkel, 20% van alle energie dealen.
Elk ander profiel zet 60% op zijn eigen soort (of 50% energie op dealen, 80% witwassen, dubbel zoveel familie-inkomen).

**Wat één eenheid waard is** (gemengd profiel, % van het totale inkomen):

| Eenheid | 1 kans | 1% buit | 1% inkomen | 1% XP | 1% energie | 10% vluchten | 10% hitte | 10% wachttijd |
|---|---|---|---|---|---|---|---|---|
| dag 0-90 | 2,24 | 0,60 | 0,20 | 1,60 | 2,00 | 0,48 | 0,30 | 0,30 |
| dag 90-180 (per dag) | 1,03 | 0,52 | 0,28 | 0,22 | 0,79 | 0,41 | 0,26 | 0,26 |

**Uitkomst: waarde in % van het inkomen over dag 0-90.** Rijen = achtergrond, kolommen = hoe je speelt. Vet = eigen stijl.

| | gemengd | straat | geweld | fraude | smokkel | handel | zaken | familie | eindspel eigen stijl (dag 90-180) |
|---|---|---|---|---|---|---|---|---|---|
| Zakkenroller | 1,09 | **2,03** | 0,48 | 0,48 | 0,39 | 0,68 | 1,09 | 1,09 | 1,75 |
| Bokser | 0,38 | −0,08 | **2,03** | −0,18 | −0,25 | 0,23 | 0,38 | 0,38 | 1,74 |
| Croupier | 0,42 | 0,03 | −0,05 | **1,99** | −0,12 | 0,29 | 0,42 | 0,42 | 1,71 |
| Koerier | 0,72 | 0,55 | 0,51 | 0,51 | **2,02** | 0,45 | 0,72 | 0,72 | 1,74 |
| Markthandelaar | −1,33 | −1,33 | −1,33 | −1,33 | −1,33 | **1,99** | −1,33 | −1,33 | 1,71 |
| Boekhouder | 1,29 | 1,29 | 1,29 | 1,29 | 1,29 | 1,38 | **1,96** | 1,29 | 1,91 |
| Barkeeper | 1,44 | 1,44 | 1,44 | 1,44 | 1,44 | 1,04 | 1,44 | **2,00** | 1,72 |
| Student | **2,04** | 2,04 | 2,04 | 2,04 | 2,04 | 1,98 | 2,04 | 2,04 | 1,81 |

- **Binnen 5%**: in eigen stijl ligt alles tussen 1,96 en 2,04 (max/min 1,038). Over 90 dagen is 2% ±€ 1 mln op ±€ 52 mln.
- **Na 90 dagen**: 1,71 tot 1,91% per dag (max/min 1,12), ±€ 29.000 per dag. Geen voordeel verdwijnt: Student krijgt buit
  als de rangen op zijn, Boekhouder leunt maar voor een klein deel op inkomen (dat groeit), de rest werkt op klussen.
- **Geen keuze is de beste**: wie speelt zoals zijn achtergrond, haalt overal ±2%; wie anders speelt, haalt minder (tot −1,3%
  voor een Markthandelaar die niet dealt). Student is de veilige keuze voor wie het nog niet weet: overal 2%, nergens meer.
- **Kanttekening**: vluchten, hitte en wachttijd zijn in dit model goedkoop omdat de speler 4-6 korte sessies speelt. Wie
  in één lange sessie zijn tank leegspeelt, haalt meer uit Koerier en Barkeeper. Het model gaat in `scripts/sim/` en draait
  in de tests mee: elke wijziging aan 01 laat zien of de acht nog binnen 5% liggen.

### 3.3 Samen met kleding binnen de plafonds

```js
// eerst de kleding begrensd (06 §6.2, halve opbrengst boven de helft), daarna de achtergrond er los bij
eff[k] = cap(kledingRuw[k], PLAFOND[k]) + ACHTERGROND[a][k]        // ook negatief: het nadeel telt altijd volledig
kansSoort = eff.kans + (ACHTERGROND[a].soort?.[klus.soort] || 0)   // soortkans alleen op die klussen
```

Waarom zo: het voordeel blijft iets waard bij wie zijn kleding op hetzelfde effect stapelt, en het nadeel verdwijnt niet in
een vol plafond. De bovengrens is nog steeds vast: kledingplafond + achtergrond. Voorstel voor de totalen in 01 §6.2:

| Effect | Kleding (06) | Achtergrond max | Totaal dat 01 moet toelaten |
|---|---|---|---|
| kans (alle klussen) | +4 | 0 | +4 |
| kans (één soort) | – | +4 | +8 op die soort |
| buit | +12% (01 zegt 10) | +1,5% (+4% Student na Peetvader) | +16%: 01 ophogen of kleding naar +10% |
| wachttijd / vluchten / XP / inkomen | −10% / +20% / +10% / +12% | −15% / +15% / +2,5% / +2% | −25% / +35% / +12,5% / +14% |

De interface toont in het totaalpaneel van de kast (06 §6.7) een aparte regel "Achtergrond" onder de balk, niet ín de balk.

### 3.4 Startkleren

Vier stukken in de stijl van de achtergrond, als **gedragen variant zonder effect** ("startkleren", grijs label "geen effect").
Zo blijft de vergelijking van §3.2 zuiver, en Mo's opdracht "Eerste kledingstuk" (01-spel/09 §3.5) heeft een reden.

| Achtergrond | Startkleren (uiterlijk uit de catalogus van 06) |
|---|---|
| Zakkenroller | gebreide muts, zwarte hoodie zonder logo, spijkerbroek, zachte zwarte gympen |
| Bokser | wit hemd, grijze joggingbroek, bokswraps, badslippers met witte sokken |
| Croupier | gladde trouwring, wit overhemd met vest, pantalon, instappers |
| Koerier | Kade 13 windjack, effen T-shirt, korte sportbroek, Zwaluw Tag |
| Markthandelaar | bodywarmer, effen T-shirt, Grachtwerk werkbroek, werkschoenen |
| Boekhouder | leesbril met dun montuur, overhemd, chino, instappers |
| Barkeeper | zwart T-shirt, spijkerbroek, canvas sneakers, siliconen ring |
| Student | vissershoedje, voetbalshirt nummer 10, spijkerbroek, canvas sneakers |

### 3.5 In gesprekken en missies in de stad

- **Eén bekende** per achtergrond (05-stad-wereld §5.1) begint met band +20 en heeft een eigen eerste zin.
- **Achtergrondantwoord**: in gesprekken met vaste personages staat soms een extra antwoord met label, zoals `[Koerier] Ik
  ken een kortere weg.` Regel: zo'n antwoord opent een andere route (sneller, zonder hitte, of een tip), nooit meer buit of
  geld dan het beste gewone antwoord. Elke verhaallijn (05 §4.1) heeft per achtergrond minstens één zo'n moment.
- In het klikspel alleen tekst: Mo en de opdrachtgevers spreken je aan op je achtergrond, zonder effect.

| Achtergrond | Bekende | Voorbeeld in een missie |
|---|---|---|
| Zakkenroller | Rooie Ron (heler, Kanaalmarkt) | A1 bij de derde kraam: `[Zakkenroller]` het geld al uit zijn schort hebben voor hij weigert |
| Bokser | Bram (crew, spierballen) | Bram doet mee zonder eerst zijn kleine opdracht; knokpartij één slag extra |
| Croupier | Madame Lin (theehuis), Snelle Eddy | aan tafel bij "minister": `[Croupier]` zien dat de wethouder bluft |
| Koerier | Sanne (chauffeur) | koeriersmissies: 15% meer tijd; `[Koerier]` een staart afschudden via een fietspad |
| Markthandelaar | Luigi en Ali (koffie- en snackkar) | tip over de buurt met de beste dealprijs van vandaag |
| Boekhouder | Fatima Bakkali (advocaat) | `[Boekhouder]` bij afpersen de boekhouding van de eigenaar doorzien in plaats van dreigen |
| Barkeeper | Dirk (bar Het Gat) | Dirk laat je in de achterkamer vóór missie A8 |
| Student | Pixel (hacker) | klus "telefoon" in de studentenflat: `[Student]` de kamergenoot afleiden |

### 3.6 Moment van kiezen en uitleg voor een beginner

- **Wanneer**: na de eerste vlucht, rond minuut 7 (eens met 01-spel/09 §3.2 en 03-ui/09 §3.1), als Mo's opdracht
  "achtergrond". Niet in de maker: daar staat bij stap 5 alleen *Je achtergrond kies je zo meteen.* Tot die tijd geen
  achtergrond (alles 0).
- **De kaart**: naam, de twee zinnen, dan drie regels in woorden: *Goed in: geweldklussen lukken vaker.* · *Minder in: je
  wacht langer en valt sneller op.* · *Speel je zo: je doet vooral de zware klussen.* Getallen pas bij aantikken. Wat nog
  dicht zit krijgt een chip: *Casino en familie: vanaf Loopjongen*. Bovenaan: *Weet je het nog niet? Student is overal een
  beetje goed in. Je kunt drie dagen gratis wisselen.*
- **Herinnering**: bij promotie naar Loopjongen (dealen, familie, zaken gaan open) één kaart: *Nu je meer van het spel kent:
  past je achtergrond nog?* met de knop Wisselen, zolang het gratis is.

### 3.7 Wisselen

| Wanneer | Prijs | Regel |
|---|---|---|
| Binnen 72 uur na de eerste keuze | gratis, onbeperkt | geen startkleren opnieuw |
| Daarna | `1 × I(r)` wit (Groentje € 7.500, Gangster € 61.200, Peetvader € 1,1 mln) | hooguit eens per 30 dagen; de nieuwe achtergrond werkt na 24 uur, de oude stopt meteen |

Waar: klikspel Jij › Profiel › Achtergrond; stad: balie in het stadhuis. Lidmaatschap verandert niets aan prijs of wachttijd.
Eén dag actief inkomen is ±50 dagen van een voordeel van 2%: je wisselt omdat je anders gaat spelen, niet voor één klus.
Opslag: `S.achtergrondInfo = {sinds, gewisseld, actiefVanaf, vrijTot}` (uitbreiding van 06 §1.1), de server controleert prijs en tijd.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: alle plaatsnamen en herkomst in achtergrondteksten (Bijlmer, Rotterdam-Zuid, de Pijp, Westland, de Dam);
Straatkind, Monteur en Teler (opgegaan in Koerier, Zakkenroller en Markthandelaar); effecten op startkleren; de wisselprijs
€ 2.500 × (1 + rang); de rekenmaat "netto punten" voor achtergronden; de achtergrond in dezelfde plafondsom als kleding;
de keuze in de maker vóór de eerste klus.

**Blijven**: één voordeel en één nadeel per achtergrond (koers 3.4), acht stuks, `S.persoon.achtergrond`, gratis wisselen in
het begin, startkleren in de stijl van de achtergrond, de chips en het totaalpaneel uit 06 §6.7.

## 5. Vijf beslispunten

1. **Achtergrond als speelstijl (soortkans, handel, casino, familie, stad) in plaats van alleen kledingeffecten (3.1).**
   Advies: ja, met de tabel van 3.1. Risico als we het niet doen: acht keer hetzelfde met andere getallen; spelers kiezen
   wat het meest oplevert en de keuze is na een week vergeten (bron 5).
2. **Waarde rekenen in euro's met het model van 01, niet in kledingpunten; doel 2% ± 2,5% in eigen stijl (3.2).**
   Advies: ja, en 06 laat de kledinggewichten ook nalopen: per eenheid is energie ±3× en XP ±2,5× buit waard in de eerste
   90 dagen, vluchten, hitte en wachttijd een twintigste. Risico: Bokswraps (+5% energie) en een XP-achtergrond zijn stilletjes
   de beste keuze, en de catalogus van 126 stukken is scheef zonder dat iemand het ziet.
3. **Achtergrond na het kledingplafond optellen, met vaste totalen (3.3); 01 en 06 maken hun plafonds gelijk.**
   Advies: ja. Risico: het voordeel valt weg bij wie zijn kleding stapelt, het nadeel verdwijnt in een vol plafond, en 01 rekent
   met andere grenzen dan de kast laat zien.
4. **Kiezen op minuut 7, gratis wisselen 72 uur, daarna `1 × I(r)` en 30 dagen (3.6, 3.7).**
   Advies: ja. Risico: kiezen op seconde één is blind (casino, familie en handel zijn dan nog dicht); een vaste prijs is op
   hoge rang gratis en wordt een knop die je voor elke klus omzet.
5. **Startkleren zonder effect (3.4).** Advies: ja. Risico: de startoutfit weegt zwaarder dan de achtergrond zelf, en de
   balans van §3.2 klopt niet meer.

## Bronnen

1. Loreshaper Games, *Game Design Principles I Learned from Fallout Part 4: Perks & Traits*:
   https://steemit.com/@loreshapergames/game-design-principles-i-learned-from-fallout-part-4-perks-and-traits
2. Fallout Wiki, *Fallout 2 traits*: https://fallout.fandom.com/wiki/Fallout_2_traits
3. Game Developer, *GDC 2012: Sid Meier on how to see games as sets of interesting decisions*:
   https://gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions
4. David Sirlin, *Balancing Multiplayer Games, Part 1: Definitions*: https://sirlin.net/articles/balancing-multiplayer-games-part-1-definitions
5. TheGamer, *Cyberpunk 2077's life paths are pointless*: https://www.thegamer.com/cyberpunk-2077-life-paths-pointless/
6. bg3.wiki, *Backgrounds*: https://bg3.wiki/wiki/Backgrounds
7. RimWorld Wiki, *Backstories*: https://rimworldwiki.com/wiki/Backstories
8. PC Gamer, *Diablo 4 boss: respeccing won't be prohibitively expensive*:
   https://www.pcgamer.com/diablo-4-boss-has-reassuring-words-for-buildcrafters-respeccing-wont-be-prohibitively-expensive
9. Torn Wiki, *Job*: https://wiki.torn.com/wiki/Job
10. Culturalization guide, *Racism vs colorism*: https://sites.google.com/view/culturalizationguide/diversity-inclusivity/racism-vs-colorism
