# Specialist stad-wereld 07: het gezocht-systeem (politie)

Advies aan de hoofdontwerper van `05-stad-wereld.md` (§6). Gelezen: BRIEF, koers, inventaris 07 §1.5, ontwerp 05 §6,
ontwerp 01 §7 (hitte), specialist 01-spel/02 §3.3 en §3.7 (cel, strafactor), `public/js/stad/stad-police.js`, de aanroepen in
`stad-npc.js`, `stad-cars.js`, `stad-smeer.js`, en de spelersnelheid in `stad-game.js:270`. Alleen spelmechaniek.

**Kern**: één meter (hitte 0-100, sterren bij 20/40/60/80/95) die in klikspel en stad precies hetzelfde betekent: *hoe goed de
politie je kent*. Daarbovenop ligt in de stad een tweede, kortlevende laag: de **jacht** (zoekgebied, eenheden, teller). De
jacht kun je in seconden kwijtraken, de sterren zakken met de tijd of door onderduiken. Zo kloppen beide spellen.

## 1. Beste praktijk

| Bron | Wat we overnemen |
|---|---|
| [Wanted Level in GTA V](https://gta.wiki/wiki/Wanted_Level_in_GTA_V) | Ster per soort daad; agenten met een blikveld; uit zicht = zoekfase met knipperende sterren, sneller knipperen = bijna vrij; opnieuw gezien = teller terug. Ander uiterlijk in de zoekfase helpt. |
| [Wanted Level in GTA IV](https://gta.wiki/wiki/Wanted_Level_in_GTA_IV) | Zichtbare **zoekcirkel** die met je meeloopt zolang ze je zien en blijft staan waar ze je kwijtraakten; eruit en uit zicht blijven = vrij. Grijze sterren als signaal. Versperringen op bruggen vanaf 3 sterren. |
| [GTA Chinatown Wars (Grand Theft Wiki)](https://www.grandtheftwiki.com/Wanted_Level_in_GTA_Chinatown_Wars) | Bovenaanzicht op een handheld: radar knippert rood-blauw als ze je zien, blauw als je verborgen bent. Een actieve uitweg naast wachten. |
| [Revamped Police, Cyberpunk 2077 2.0](https://cyberpunk.net/en/news/48766/whats-coming-in-update-2-0-revamped-police) | "Eenvoudige, duidelijke regels"; de politie mag de flow van de speler niet onderbreken; ophouden met zoeken op een natuurlijke manier. |
| [GTA 6 politiesysteem (IBTimes)](https://www.ibtimes.co.uk/gta-6-revolutionary-police-system-crime-evasion-1818769) | Politie reageert alleen op een getuige, alarm of tracker. **Kenmerken** (kleding, voertuig, signalement) los van de sterren; omkleden en auto dumpen wissen elk één kenmerk. |
| [NFS Most Wanted: lose the cops (EA)](https://www.ea.com/en-gb/news/need-for-speed-most-wanted-lose-cops) | Verstoppen en stilstaan laat het zoeken sneller zakken; auto wisselen midden in een achtervolging; rammen helpt maar verhoogt de druk. |
| [NFS Heat: busted-straf (EA-forum)](https://forums.ea.com/discussions/need-for-speed-franchise-discussion-en/losing-money-when-getting-busted-is-not-a-%C2%AB-fun-%C2%BB-mechanic-/9364587/replies/9364661) | Klacht: lage hitte maar politie even snel als jij, te weinig uitwegen. Les: politiesnelheid hoort bij de ster en blijft onder die van de speler. |
| [Stealth AI in Splinter Cell: Blacklist](https://gamedeveloper.com/design/bringing-balance-to-stealth-ai-in-splinter-cell-blacklist) | Zien **bouwt op** in de tijd (geen directe ontdekking), dichtbij sneller; alarm zakt niet meteen naar rust maar gaat via zoeken; gelaagde meldingen ("!" en "?") zodat de speler snapt wat de agent weet. |
| [Game AI & Our Cheatin' Hearts](https://www.gamedeveloper.com/game-platforms/analysis-game-ai-our-cheatin-hearts) | In een asymmetrisch spel is valsspelen (weten waar je bent, achter je verschijnen) gewoon slecht ontwerp; geen verborgen rubberband. "De speler heeft altijd gelijk." |
| [Flow Field Pathfinding (Red Blob Games)](https://redblobgames.com/pathfinding/tower-defense) | Veel eenheden naar één doel: één zoekactie vanuit het doel, alle agenten volgen hetzelfde veld. Goedkoop op telefoon. |
| [Apple HIG: Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls.md) | Stick verschijnt waar de duim landt; knoppen minstens 44 pt bij de duim; lopen en rennen in één bediening; drukstand met beeld, geluid en trilling; knoppen tonen alleen als ze kunnen. |
| [Touchscreen controls (Game Developer)](https://www.gamedeveloper.com/game-platforms/designing-better-controls-for-the-touchscreen-experience) | Invoer via meerdere kanalen bevestigen (beeld, geluid, animatie); testen na 15, 30 en 60 minuten op vingermoeheid. |

## 2. Toets

### 2.1 Huidige code (`public/js/stad/stad-police.js`)

**Goed en houden**: zicht met kegel, afstand en dag/nacht (`:87-88`); laatst bekende plek en zoeken eromheen (`:110-111`);
aanrijtijd per wijk (`:44`); politieauto's alleen op weg, brug en plein (`:19`); verstoppen (`:155-157`); versperring met
aankondiging, rammen, spijkermat en "omrijden kan altijd" (`:113-152`); "!"/"?"-wolkjes en fluitje; sirene met richting
(`:197`); zoekcirkel op de minikaart (`:215`); omkopen bij aanhouding via `stad-smeer.js`; wijkagent op de loonlijst.

**Fout of zwak**:
1. **Valsspelen.** `copStep` loopt naar `P0.lkp||P` (`:110-111`) en `addCar` mikt op `P0.lkp||G.P` (`:64`): zonder melding
   kennen ze je echte plek. `carTarget` geeft in een auto altijd je echte positie (`:66`), ook als niemand je ziet.
2. **Te snel**: agent `8,2 + 0,3 × sterren` m/s (`:37`) tegen sprint 9,5 en uitgeput 7,2 (`stad-game.js:270`); adem op na ±8 s
   (`stamDrain .12`). Na 8 s rent elke agent je in. Precies de NFS Heat-klacht.
3. **Onzichtbare dobbelsteen**: verstopt en een agent binnen 2 m = elke frame kans op gepakt (`:105`). Gepakt op 1,1 m zonder
   contacttijd (`:108`).
4. **Twee schalen**: stad 1-3 (`clamp` op `:39,43,47`), klikspel `S.wanted` 1-5, omgezet met `Math.min(3, …)`
   (`stad-cars.js:115`, `stad-npc.js:193`). Ontkomen zet alles op 0 (`end`, `:177`) zonder verband met hitte.
5. **Bevriezen**: `caught` opent na 450 ms het klikspelverloop (`crimeFail`/`arrest`, `:163-166`); de stad pauzeert via DOM-
   aftasting (inventaris 07 §220).
6. **Duur op telefoon**: elke auto draait elke 0,8-1,6 s Dijkstra met een `Set`-scan (O(N²), `:24-25`), elke agent elke
   ±1 s een eigen `findPath` (`:92`).
7. **Spawnen in beeld**: een nieuwe auto start op een willekeurige knoop 55-110 m van je af (`:64`), ook vóór je.
8. Herkenning op 11 m × faam, los van kleding of auto (`stad-npc.js:193`): omkleden heeft geen zin.
9. Ontkomen geeft altijd +3 XP, ook bij 3 sterren (`:174`).

### 2.2 Concept-ontwerp 05 §6

**Goed**: één schaal 0-5 rechtsboven; zoekgebied; schuilplaats, outfit, overspuiten en waterbus als uitweg; aanhouding na 1,5 s
contact in de wereld met keuzes; politiedepot; verhoor in het Politiebureau-interieur.

**Zwak**:
- "★3" betekent in 05 een overval-achtervolging en in 01 §7.1 hitte 60. "Log uit met sterren = +10 hitte per ster" (§6.1) maakt
  van ★5 in de stad ★2 in het klikspel. Dat is geen één schaal.
- ★5: zoekgebied "hele stadsdeel" (±1200 m) en 120 s: op een telefoon ziet de speler geen uitweg. ★3-★4 vragen 4 auto's,
  arrestatieteam, heli en boot tegelijk: past niet in het telefoonbudget.
- Schuilplaats "direct 0" en omkleden "−1 ster" maken sterren goedkoop en wissen ook klikspelhitte.
- Losrukken "met 2 sterren" botst met 01: vanaf ★4 geen vluchten.
- Geen regel voor valsspelende politie, spawnplekken, aanrijtijd per ster of kosten per lidmaatschap.

**Oordeel**: de richting klopt (één schaal, zoekgebied, uitwegen, aanhouding in de wereld). Getallen en de betekenis van de ster
moeten om. Met de aanpassingen hieronder is het bouwbaar en eerlijk.

## 3. Aanbevelingen

### 3.1 Eén schaal, twee lagen

- **Hitte** (`bron.hitte_w/_t`, server, 01 §7.1) = sterren: ★ 20 · ★★ 40 · ★★★ 60 · ★★★★ 80 · ★★★★★ 95. Zakt 1 per 120 / 96 / 78 s
  (gratis/VIP/HR). **Zakt niet** zolang een jacht loopt. `S.gezocht` en `S.wanted` vervallen.
- **Jacht** (`S.stad.jacht = {fase, lkp, r, ster, sinds}`, alleen in de stad): de actieve achtervolging. Tegenstand komt uit de
  sterren op het moment van de melding (en stijgt mee).
- **Kenmerken** (`S.stad.kenmerk = {kleding, voertuig, gezicht}`): wat ze van je weten. Gezet als een agent je in een jacht
  ziet (gezicht alleen bij ★3+, binnen 10 m, zonder masker). Omkleden wist kleding, auto wisselen of overspuiten wist voertuig,
  gezicht vervalt als de hitte onder 60 zakt.
- **HUD**: sterren rechtsboven. Rood-blauw knipperend = ze zien je; grijs = zoekfase, met een ring die vol loopt tot "kwijt";
  wit zonder jacht. Drie kleine icoontjes eronder voor de kenmerken (shirt, auto, hoofd). Dezelfde sterren in het klikspel.

### 3.2 Wat een daad oplevert

`hitte = max(hitte + h, vloer + 5)`; h = hitte van de klus uit 01 §6.1 (gelukt/mislukt) of de vaste waarde hieronder.

| Daad (gezien door getuige, agent, alarm of tracker) | Minimum | h |
|---|---|---|
| zakkenrollen, straatroof, auto openbreken, fiets stelen | ★1 (vloer 20) | klus of +4 |
| inbraakalarm, kraak, autodiefstal met tracker, verzet bij controle | ★2 (40) | klus of +6 |
| overval, geweld, liquidatie gezien, versperring rammen | ★3 (60) | klus of +8 |
| agent aangereden, grote kraak (rang 12+), heli of boot ontweken met een aanrijding | ★4 (80) | +15 |
| ★5 alleen door doorgaan: elke nieuwe daad tijdens een ★4-jacht | – | +8 |

Getuigen bellen minder bij respect en eigen wijk (blijft). Wijkagent op de loonlijst moffelt meldingen weg (blijft).
**Herkenning zonder jacht**: alleen met een passend kenmerk. Een agent moet je `t` seconden in zijn kegel houden binnen `d` m:
★1-2 niet (behalve voertuig: ★2, 15 m, 4 s, alleen in die auto); ★3 6 m / 2,5 s; ★4 10 m / 2 s; ★5 15 m / 1,5 s. Met één
passend kenmerk halve afstand. Herkend = jacht op je huidige sterren, geen extra hitte.

### 3.3 Per ster: tegenstand en zoekgebied

| ★ | Aanrijden na melding | Eenheden (tegelijk) | Te voet max | Agent te voet | Politieauto top | Zoekstraal | Kwijt na uit zicht |
|---|---|---|---|---|---|---|---|
| 1 | 10 s (wijk 7-13) | 1 auto | 2 | 7,6 m/s | 85% gem. auto | 50 m | 12 s |
| 2 | 8 s | 2 auto's | 4 | 8,0 | 90% | 80 m | 18 s |
| 3 | 6 s | 3 auto's, 1 versperring als je rijdt | 5 | 8,4 | 95% | 120 m | 25 s |
| 4 | 6 s, heli na 20 s | 4 auto's, heli, boot op het water, 1 versperring | 6 | 8,8 | 100% | 170 m | 35 s |
| 5 | 5 s | 4 auto's, heli, boot, 2 versperringen, ophaalbruggen | 6 | 9,2 | 100% | 230 m | 45 s |

- Speler: sprint 9,5 m/s, uitgeput 7,2; **adem 12 s sprint** (`stamDrain` 0,083, training telt zoals nu). Winst op een agent
  bij volle adem: ★1 ±23 m, ★3 ±13 m, ★5 ±4 m. Lage sterren win je met benen, hoge met de stad.
- Een sportauto is altijd sneller dan de politie. Geen versnelling als je uitloopt (geen rubberband).
- **Helikopter als beeld**: geen model nodig. Rotorgeluid, een schaduw en 's nachts een lichtbundel (straal 12 m) die het
  zoekgebied in banen afloopt (6 m/s). Ziet je alleen in de bundel en in de open lucht: niet onder bomen, luifels, in tunnels,
  steegjes van ≤3 m breed of binnen. Zien = laatst bekende plek bijwerken, nooit zelf aanhouden.
- Ophaalbruggen (★5): alleen bruggen binnen het zoekgebied, hooguit de helft, en nooit de laatste uitgang aan een kant.

### 3.4 Toestandsmachine

Meldkamer (één per spel):

```
RUST --daad gezien/alarm--> MELDING(aftellen aanrijden) --eenheid ter plaatse--> ZOEKEN
RUST --herkend of daad voor agent--> GEZIEN
ZOEKEN --zichtmeter vol--> GEZIEN          GEZIEN --niemand ziet je 0,5 s--> ZOEKEN (cirkel blijft op lkp)
ZOEKEN --teller >= kwijt(ster) | schuilplaats ongezien | overspuiten (≤★3)--> AFBOUW
AFBOUW (10 s: eenheden rijden weg, sterren wit, hitte zakt weer) --> RUST
GEZIEN --aanhoudmeter vol--> AANHOUDING --keuze--> AFHANDELING (cel/borg/vrij) --> RUST of terug naar GEZIEN (losgerukt)
```

Teller in ZOEKEN: +1 per s; ×2 buiten de cirkel; ×1,5 in een verstopplek; omkleden ongezien zet hem op 70%, auto wisselen
ongezien +30%. Een glimp telt niet: alleen een volle zichtmeter zet de teller op 0.

Agent:

```
PATROUILLE -> AANRIJDEN -> UITSTAPPEN -> NAAR_LKP -> ZOEKEN(zoekpunten) -> ACHTERVOLGEN -> AANHOUDEN
             (POST bij versperring, OMVER 2,6 s na aanrijding, VERTREK bij AFBOUW)
```

- **Zichtmeter** per agent, 0→1: binnen 6 m in 0,2 s, op 22 m (nacht 16 m) in 1,0 s, lineair ertussen; kegel ±50°;
  stilstaan of hurken ×0,6; rennen binnen 8 m = geluid (lkp naar die plek, niet naar jou). Vol = "!" en GEZIEN.
- **Zoekpunten**: hoeken, steegingangen en verstopplekken binnen de cirkel, gekozen op afstand tot de lkp, niet op jouw plek.
  Een verstopplek controleren duurt 2 s en is te zien ("kijkt achter de container"); elke plek één keer per agent.
- Geen kennis zonder waarneming: `lkp` is `null` tot een melding of zicht; zonder `lkp` rijden eenheden naar de meldplek.

### 3.5 De weg vinden zonder vals te spelen

- **Te voet**: één flow field (Dijkstra op het looprooster) vanuit de lkp tot straal r + 40 m; opnieuw als de lkp > 4 m
  verschuift, hooguit 2× per s. Alle agenten volgen hetzelfde veld; zoekpunten krijgen elk hun eigen korte A*.
- **Auto's**: één Dijkstra met binaire heap vanuit het wegpunt van de lkp over `M.NET`, gedeeld door alle wagens. In een auto
  volgen ze wat ze zien (lkp), niet `G.car`.
- **Spawnen**: buiten de camera, > 55 m, op de weg, niet binnen 40° vóór je rijrichting. Versperring 55-125 m vooruit met
  melding en icoon, alleen als er tussen jou en de versperring een kruising met een afslag ligt.
- Zicht- en padcode wordt één module voor politie, getuigen en bewakers (inventaris 07 punt 21). LOS per agent 5× per s,
  gespreid over frames.

### 3.6 Uitwegen

| Uitweg | Kan bij | Effect | Kost |
|---|---|---|---|
| Uit zicht blijven tot de ring vol is | alle | jacht voorbij | tijd |
| Buiten de cirkel komen | alle | teller ×2 | adem |
| Verstopplek (container, portiek, steeg) | alle | teller ×1,5; onzichtbaar tenzij de plek gecontroleerd wordt | stilstaan |
| Omkleden (winkel, thuis, schuilplaats), ongezien | alle | teller naar 70%, kenmerk kleding weg | outfit, tijd 3 s |
| Andere auto, ongezien | alle | +30%, kenmerk voertuig weg | auto |
| Overspuiten bij Van der Plaat, ongezien binnenrijden | ≤★3 | jacht voorbij, voertuig weg | `5 × W(r)` |
| Schuilplaats ongezien in | alle | jacht voorbij; binnen onderduiken: hitte −2/min ×1 / 1,25 / 1,5 | huur |
| Waterbus of boot | ★1-3 | cirkel springt niet mee | €3; ★4+ politieboot |
| Wijkagent op de loonlijst | ≤★2 | meldingen in zijn wijk vallen weg | envelop (blijft) |
| Rammen van versperring | ★3+ | erdoor, schade | hitte +8 |

Geen snelreis, taxi of tram zolang er een jacht loopt.

### 3.7 Eerlijkheid: altijd een uitweg

1. Cirkel, eenheden en bekende verstopplekken/schuilplaatsen staan op de minikaart; een pijl wijst naar de dichtste rand.
2. Geen spawn in beeld of binnen 40 m; geen kennis zonder melding of zicht.
3. Aanhouden vraagt contact: binnen 1,5 m met zicht, ring rond je voeten vult in 1,2 s, wegrennen breekt hem af.
4. Te voet kun je op lage sterren altijd uitlopen; versperringen altijd met omweg; minstens één uitgang uit de cirkel open.
5. Na losrukken 4 s geen nieuwe aanhouding.
6. Tab weg of minigame op het hele scherm: wereld stil, teller stil, geen aanhouding.
7. Herladen of uitloggen in een jacht: binnen 15 min terug = ZOEKEN op dezelfde lkp met teller 0; later = jacht voorbij,
   hitte +5. Wegklikken is dus geen ontsnapping, maar je verliest ook niets onverwachts.

### 3.8 Aanhouding in de wereld

Aanhoudmeter vol: je personage knielt, camera schuift in 0,4 s naar dichtbij (slowmotion ×0,3), verkeer en mensen lopen door.
Onderblad met grote knoppen bij de duim, 8 s om te kiezen, daarna Meegaan:

| Keuze | Wanneer | Uitkomst (regels 01 §7.2 en controle §7.1) |
|---|---|---|
| Meegaan | altijd | cel ×0,8 |
| Praten | altijd | kans 30 + 1,2 × Charisma; mislukt cel ×1,2 |
| Omkopen | agent omkoopbaar of op loonlijst | `3 × W(r) × sterren²`, zeker tot ★3, daarboven 70% |
| Losrukken | ★1-3 | kans 45 + behendigheid − 6 × sterren; gelukt: jacht door, hitte +5; mislukt: cel ×1,25, −10 gez. |

Daarna een busje rijdt weg, 0,6 s zwart, verder in het Politiebureau (verhoor alleen als je het kiest; "Overslaan" gaat
direct naar cel of borg). Beslag: 5% zwart in je zak, heelwaar uit `S.stad.zak`, voertuig naar het depot (ophalen
`2 × W(r)`). Aanhouding op signalement zonder nieuwe daad: cel `5 × sterren` min ×L.

### 3.9 Wat een aanhouding kost

`cel = straf × (1 + hitte/200) × (1 − 1% × Charisma) × kleding × L`, max 60 min; L = 1 / 0,8 / 0,65; borg = minuten × W(r).

| Voorbeeld (Meegaan, Charisma 0) | Gratis (klikspel) | VIP | High roller |
|---|---|---|---|
| Rang 2, straatroof, ★1 (hitte 25) | 2,8 min · €47 | 2,2 min · €37 | 1,8 min · €30 |
| Gangster (r 8), kraak, ★2 (45) | 14,5 min · €1.183 | 11,6 min · €946 | 9,4 min · €769 |
| Gangster, overval, ★3 (65) | 23,5 min · €1.919 | 18,8 min · €1.535 | 15,3 min · €1.247 |
| Rang 12, overval, ★4 (85, ×1,25) | 45,3 min · €10.555 | 36,2 min · €8.444 | 29,4 min · €6.860 |

Na vrijkomen hitte −20 (01). De korting voor lidmaatschap is mild (×S, niet ×W): risico blijft risico, ook voor HR.

### 3.10 Spannend op een telefoon

- Zwevende stick links; **rennen = stick > 85%**, adem als ring om de stick. Eén contextknop rechts (64 px): Verstoppen,
  Instappen, Omkleden, met zichtbare voorrang.
- Camera in een jacht 15% verder weg zodat je om hoeken kijkt; rood-blauwe schermrand als een auto < 35 m is (blijft).
- Trillen (waar het kan) bij "!", bij de aanhoudmeter en bij kwijt; altijd ook beeld en geluid (iOS trilt niet).
- Kort en duidelijk: "Ze zien je", "Ze zoeken je · 12 s", "Kwijt". Wolkjes "!" en "?" boven agenten.
- Budget: hooguit 6 agenten te voet, 4 wagens, 2 versperringen, heli zonder model, 1 boot.

### 3.11 Code-indeling

`spel/politie.js` (meldkamer, jacht, per-ster-tabel `POLITIE[ster]`), `spel/zicht.js` (zichtmeter, LOS, gedeeld),
`spel/pad.js` (flow field, wegengraaf), `spel/aanhouding.js` (onderblad, uitkomst via `server/justitie.js`).
Hitte wijzigt alleen via de server (`POST /api/hitte {reden}` met een vaste lijst redenen en plafonds per minuut).

## 4. Wat eruit kan en wat moet blijven

**Eruit**: stadsterren 1-3 en `S.wanted`; `P0.lkp||G.P` en `carTarget` op `G.car`; kansworp bij verstoppen; per-auto Dijkstra
met `Set`; het klikspelvenster bij gepakt; vaste +3 XP; omzetting "sterren → hitte bij uitloggen".
**Blijven**: zicht met kegel en nacht, laatst bekende plek, aanrijtijd per wijk, auto's alleen op de weg, verstoppen,
versperring met rammen en spijkermat, wolkjes en fluitje, sirene met richting, omkopen en wijkagenten, vluchten in de stad.

## 5. Vijf beslispunten

1. **Sterren = hitte, jacht als aparte laag.** Advies: doen. Risico zonder: ★3 betekent in klikspel en stad iets anders en
   spelers gebruiken de stad om hitte weg te wassen (of omgekeerd).
2. **Politie altijd langzamer dan je sprint, adem 12 s.** Advies: doen. Risico zonder: elke te-voet-achtervolging eindigt na
   8 s in een aanhouding; dat voelt als vals.
3. **Zoekstraal 50-230 m en kwijt na 12-45 s in plaats van 60 m tot stadsdeel en 20-120 s.** Advies: doen. Risico zonder: op
   ★4-5 is geen uitweg te zien en spelers loggen uit om te ontsnappen.
4. **Kenmerken (kleding, voertuig, gezicht) in plaats van "−1 ster bij omkleden".** Advies: doen. Risico zonder: omkleden en
   schuilplaats wissen hitte die in het klikspel is opgebouwd; outfits en auto's wisselen hebben geen betekenis.
5. **Aanhouding als onderblad in de wereld met 8 s keuze, verhoor overslaan.** Advies: doen. Risico zonder: het scherm
   bevriest, elke aanhouding kost een minuut aan schermen en spelers stoppen na de eerste keer.

Twee tegenstrijdigheden voor de ontwerper geld: hitte zakt 1 per 2 min (01 §5) of 2 per min (02 §3.7), en cel per soort
volgt 01 §6.1 of de tabel in 02 §3.3. Ik reken met 01.
