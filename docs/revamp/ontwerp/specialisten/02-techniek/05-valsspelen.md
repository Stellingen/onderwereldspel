# 05 · Valsspelen tegengaan (specialist techniek)

Gelezen: BRIEF, koers, inventaris 01 (§6, §7), 02 (§0, §2), 08 (§5.3, §5.4), ontwerp 02-techniek (§3, §6, §8), ontwerp
01-spel-economie (§6.2, §14, "Bezwaar"), `server.js` (opslaan, `checkJump`, codes, `/api/flag`). Rekenwerk met een klein
script (klus "tickets" uit economie §6.2/§6.3, 200.000 trekkingen).

## 1. Beste praktijk, toegespitst op dit spel

1. **De browser is van de speler.** Alles wat in de browser staat of draait, kan hij veranderen; verbergen of verdoezelen
   helpt niet en is hier ook verboden. Yan en Randell noemen "misplaced trust" de grootste bron van valsspelen.
   Gevolg: de server beslist over alles met waarde, de browser vraagt en toont.
2. **De server bewaart toestand, de browser stuurt bedoelingen.** Niet "ik heb nu €900" maar "ik doe klus X met score s".
   Het snelle gevoel blijft door voorspellen in de browser en de servertijd achter een animatie te verbergen (Gambetta).
3. **Tijd komt van de server.** Wachttijden als absoluut eindtijdstip op de server, controle tegen de eigen klok
   (Unity "server time anti-cheat", LootLocker). Het verschil met de browser meten met de kortste rondreis (Cristian).
4. **Een tijdsessie op de server voor alles wat duurt.** Open Hexagon laat de client het begin melden en meet de speelduur
   met de serverklok; de score komt als herspeelbare invoer met zaad en wordt op de server nagespeeld.
5. **Elke boeking eenmalig en in een transactie.** Idempotentiesleutel per verzoek, saldo vergrendelen, nooit onder nul
   (Stripe, brandur.org, PlayFab `IdempotencyId`). Dubbel versturen en twee verzoeken tegelijk mogen nooit dubbel geld geven.
6. **Opdrachten controleren op grenzen**: bestaat het, mag deze speler het, is het binnen bereik, niet te vaak (Game
   Developer, "Never trust the client").
7. **Opsporen en straffen los van elkaar.** Onmogelijke dingen meteen weigeren; verdachte patronen opsporen en in rondes
   afhandelen, zodat makers van hulpjes niet kunnen uitproberen waar de grens ligt (VAC: straf dagen tot weken na
   ontdekking; Jagex: "far too late" voor wie gepakt is). Opbrengst terugdraaien is belangrijker dan bannen.

Bronnen:
- Gabriel Gambetta, *Fast-Paced Multiplayer (I): Client-Server Game Architecture* https://gabrielgambetta.com/client-server-game-architecture.html
- J. Yan, B. Randell, *A Systematic Classification of Cheating in Online Games* (NetGames 2005) https://prof-jeffyan.github.io/acm_ng05.pdf
- *Never trust the client: simple techniques against cheating in multiplayer* https://gamedeveloper.com/business/never-trust-the-client-simple-techniques-against-cheating-in-multiplayer-and-spatialos
- Open Hexagon, servercontrole met replays en servertijd https://gigazine.net/gsc_news/en/20211110-open-hexagon-against-cheet
- Unity Cloud Code, *Server time anti-cheat* https://docs.unity.com/en-us/cloud-code/scripts/use-cases/server-time-anti-cheat
- LootLocker, *How to create an energy system that can't easily be cheated* https://lootlocker.com/guides/how-to-create-an-energy-system-that-can-t-easily-be-cheated
- Microsoft PlayFab, *Economy v2: fraud prevention* https://learn.microsoft.com/en-us/gaming/playfab/features/economy-v2/fraud-prevention
- Stripe, *Idempotent requests* https://docs.stripe.com/api/idempotent_requests en Brandur Leach, *Implementing Stripe-like idempotency keys in Postgres* https://brandur.org/idempotency-keys
- *Cristian's algorithm* https://en.wikipedia.org/wiki/Cristian%27s_algorithm
- *Valve Anti-Cheat* (uitgestelde straf, golven) https://en.wikipedia.org/wiki/Valve_Anti-Cheat
- Jagex, *Macro-detection systems update* https://rs.runescape.com/news/1937-macro-detection-systems-update
- OWASP, *Testing for Race Conditions* https://wiki.owasp.org/index.php/Testing_for_Race_Conditions_(OWASP-AT-010)

## 2. Toets

### 2.1 Huidige code (`server.js`)
| Plek | Oordeel |
|---|---|
| `POST /api/state` :199-232 | Slaat elk JSON-blok tot 2 MB op. Vermogen en xp voor de ranglijst komen uit de stand van de browser (:221-222). Kern van het probleem. |
| `checkJump` :163-178 | Draait niet bij de eerste opslag (:219), rekent met getallen die de speler zelf stuurt, drempels van €75 mln of 3× en 8.000 xp, alleen melden, nooit weigeren. `recentCode` maakt elke sprong drie minuten "verklaard". Twee keer `JSON.parse` van een groot blok per opslag. Weg. |
| `sid`, `noteStale` :143-161, :208-212 | Eén apparaat tegelijk is goed en blijft. `sid` in de querystring en nooit vrijgegeven: wordt `spelstand.apparaat` (02 §3.8). |
| Oudere stand weigeren op `savedAt` :214-217 | `savedAt` komt van de browser; met servergeld overbodig. |
| `/api/flag` :236-243 | De browser meldt zelf of hij een autoklikker is. Een valsspeler stuurt niets. Weg. |
| Rangcodes :122-130 | Controle tegen xp uit de stand van de speler. Weg (02 §6.6). |
| `tier` via code `vip` :95 | Bekend lek, weg. |
| Rem :36-43 | Eerste waarde van `X-Forwarded-For`, te omzeilen (inventaris 08). 02 §8.2 lost dit op. |
| `isBanned` per verzoek, `player_flags` met teller en `resolved`, `admin_log` | Goed; gaan over in `signalen` en `beheer_log`. |

### 2.2 Concept-ontwerp 02-techniek
**Goed:** geld en xp niet in `S` (§3.1); `T.tier` alleen voor weergave (§3.1); één klok met servertijd en tijden als
`{w,t}` (§3.5, §6.1); `FOR UPDATE` en uniek `(account_id, klant_n, munt)` (§6.2); rente, zaken, markt, casino, codes,
lidmaatschap op de server (§6.2-6.6); poort voor `/stad` op de server (§6.5); stand-schema met grenzen (§3.1, §8.4);
geen automatische ban.

**Fout of zwak, grootboek met emmers (§6.2):**
1. **De belofte klopt niet.** §6.2 zegt dat valsspelen "hooguit oplevert wat een sterke eerlijke speler haalt". Met
   `maxPerRegel = maxBuit × 1,2` claimt een valsspeler elke klus als geslaagd met de hoogste buit. Doorgerekend voor
   "tickets" (kansVoor 74, buit 180-370, vermenigvuldiger 1,15, plafond ×2,0): eerlijk met s = 0,6 levert gemiddeld
   **€265** per klus, perfect gespeeld €351, de toegestane claim **€888**: 3,4× een gewone en 2,5× een perfecte speler.
   Bovenop komt 1,2× op de energie-aanvoer (`perUur × 1,2`), cap 700 in plaats van zijn echte maximum, en altijd de beste
   klus omdat wachttijden in `S` staan. Samen ±4×, en omdat xp de rang en dus `maxPerRegel` verhoogt, stapelt het.
2. **Uitgaven als claim van de browser** werkt niet: een valsspeler meldt gewoon geen uitgave. Borg, boete, verlies bij
   mislukken, training, uitrusting, kleding, inrichting: wat hij niet boekt, betaalt hij niet.
3. **De kans hangt af van velden in `S`**: `vaardig`, `spullen.uitrusting`, `kleding`, `hitte`, `justitie.celTot`, `cd`.
   Hitte op 0, nooit in de cel, alle training op 50 zonder te betalen. Het ontwerp noemt dit "verhoogt hooguit de kans",
   maar onder de emmer maakt kans niets meer uit: de valsspeler claimt toch altijd succes.
4. **Losse emmers per bron** (`klus`, `klusje`, …) terwijl ze dezelfde energie gebruiken: wie elke emmer apart leegt,
   krijgt de som. Eén gedeelde energie-emmer is nodig, en die moet de server al zelf bijhouden.
5. **Tijd in de emmer**: `Δt` moet de ontvangsttijd van de server zijn. `t` uit het journaal mag alleen voor volgorde en
   weergave dienen; anders boekt de speler met een verzonnen tijdstip terug in de tijd.
6. **"Meer dan 5 geweigerde regels in 24 uur = verdacht"** treft ook eerlijke spelers na een deploy (oude code, oude
   tabel). Tel alleen regels die met de huidige code onmogelijk zijn.
7. **Opnieuw laden om een mislukking te ontlopen**: met de dobbelsteen in de browser kun je tijdens een minigame die
   slecht gaat het tabblad sluiten; er is nog niets geboekt.
8. **Offline klussen (§3.9)** met een journaal van 24 uur maakt alles hierboven groter en de afstemming lastig.

**Ontwerp 01-spel-economie §14.2** kiest juist "de server gooit de dobbelsteen" (`POST /api/klus {id, s, duurMs,
overslaan}`) en zet dat als bezwaar tegen de koers. **Ik sluit me daarbij aan**, met de tickets uit §3.2 hieronder.
Daarmee blijft alleen de minigamescore `s` over als punt van vertrouwen, en die levert hooguit **×1,32** (€351 tegen €265),
precies het verschil tussen perfect en gemiddeld spelen.

## 3. Aanbevelingen: gelaagd plan

### 3.1 Wie doet wat
| Laag | Server beslist | Browser mag | Controle |
|---|---|---|---|
| A. Tijd | alle eindtijden, speldag, energie/hp/hitte als `{w,t}` | aftellen tonen met `OW.nu()` | servertijd in elk antwoord |
| B. Geld, xp, bezit | elk saldo, elke boeking, inventaris (wat je hebt) | optimistisch tonen, terugzetten bij afwijking | `boek()` in transactie, idempotent |
| C. Acties met waarde | klus, cel/borg, training, kopen, dealen, huurmoord, familie, baantjes, witwassen, bank, markt, casino, codes, stadsmissies | minigame spelen, score `s` sturen | tickets met servertijd, grenzen per opdracht |
| D. Stand `S` | schema en grootte | profiel, uiterlijk, rondleiding, instellingen, log, keuzes (welke outfit je draagt) | `stand-schema.js`, onbekend veld = 422 |
| E. Opsporen | invarianten, scorestatistiek, tempo | `MG.stats` meesturen (alleen als signaal) | signalen, rondes, terugdraaien |

Regel voor bouwers: **wat geld kost of geld, xp, energie, hitte of tijd oplevert, is een serveractie.** `S` bevat geen
enkel veld dat de kans of buit verandert; wat je draagt staat in `S`, maar de server telt alleen stukken die in
`bezit_spul` staan.

### 3.2 Klus met ticket (geldt ook voor huurmoord, dealen, stadsmissie, ontsnappen, training met spel)
```
POST /api/klus/start {klus, bron:'klik'|'stad'}          → {ticket, zaad, nu, energie}
  eisen: klus bestaat; rang(tegoed.xp) ≥ klus.r; niet in cel of ziekenhuis (justitie, servertijd);
         wacht(account,'klus:'+id).tot ≤ nu; energieNu ≥ kosten; hooguit 1 open ticket per account; 1 start per 2 s
  doet:  energie afboeken ({w,t} bijwerken), ticket(id ULID, account, klus, zaad, start=nu, status 'open')
POST /api/klus/einde {ticket, s, duurMs, treffers, missers, invoer?}   → {uitslag, tegoed, bronnen, wacht_tot}
  eisen: ticket open en van jou; servertijd sinds start ≥ 0,9 × minDuur[spel] en ≤ 15 min;
         s ∈ [0,1]; treffers, missers ≤ max[spel]; s past bij treffers/missers volgens gedeeld/mg/score.js
  doet:  kansVoor uit SERVERgegevens (rang, ervaring, training, bezit_spul, familie, hitte, hp);
         worp met crypto.randomInt; buit, xp, hitte, cel of boete boeken; wachttijd zetten; ticket 'klaar' met antwoord
POST /api/klus {klus, overslaan:true}                     → start en einde in één, s = geen, ×0,80 en kans −6
```
- **Weglopen telt**: een ticket dat 15 minuten open staat, of een nieuwe start terwijl er één open is, wordt door de
  server afgerond met `s = 0,2` ("Slordig"). Tabblad sluiten om een arrestatie te ontlopen kost dus meer dan doorspelen.
- **Opnieuw versturen** van `einde` met hetzelfde ticket geeft het bewaarde antwoord (idempotent), nooit een tweede worp.
- **`minDuur[spel]`** komt uit het minigame-ontwerp (economie noemt 8-20 s speelduur); speltijd pauzeert bij tabwissel,
  dus servertijd ≥ speltijd. Onder 0,5 × `minDuur` is een aangepaste client: meteen signaal `tempo` en `s` telt als 0,2.
- **Stadsmissie**: `minDuur = afstand(start, doel) / vmax(voertuig) × 0,8`, de server kent beide punten uit de missiedata.
- Kosten: per klus twee verzoeken van ±1 transactie met 4-6 rijen. Bij 1 energie per minuut (HR 1,5) en klussen van
  3-43 energie is dat gemiddeld < 2 verzoeken per minuut per speler; 1.000 spelers tegelijk ≈ 30-70 verzoeken per
  seconde, ruim binnen één Node-proces en MySQL. De wachttijd (±50-150 ms) valt weg achter de uitslaganimatie;
  `start` mag tijdens het uitlegscherm lopen.

### 3.3 Grenzen per opdracht (in `gedeeld/grenzen.js`, door server én tests gebruikt)
| Opdracht | Grens | Bij overschrijding |
|---|---|---|
| Klus start | 1 per 2 s, 1 open ticket | 429 / 409 |
| Klus einde | servertijd ≥ 0,9 × `minDuur`, ≤ 15 min | 422, ticket afgerond met s 0,2 |
| Buit per boeking | ≤ `hi × 2,0` (totale vermenigvuldiger) | weigeren + signaal `invariant` (serverfout of misbruik) |
| Kopen | prijs uit `gedeeld/data`, niet uit het verzoek; 10 per minuut | 422 |
| Witwassen | ontvangen wit ≤ 0,90 × zwart, dagplafond per tier | weigeren |
| Opslaan `S` | 30 per minuut, ≤ 128 KB, schema | 429 / 413 / 422 met pad |
| Tijdstippen in `S` | ≤ servertijd + 24 u, ≥ aanmaak account | 422 |
| Codes | 10 per uur, eenmalig per account | 429 / 409 |
| Alle boekende POST's | idempotentiesleutel (`ticket`, `ronde_id`, `opdracht_id`), 72 uur bewaard | zelfde antwoord terug |

### 3.4 Emmers: niet als poort, wel als bewaker
De emmer uit 02 §6.2 krijgt een andere taak: niet claims van de browser toelaten, maar de **eigen boekingen van de server**
nalopen. Elke nacht (en bij elke 50e boeking per speler) per bron:
```
toegestaan = Σ_klussen EV_perfect(klus, rang) × (1 + 1,2/√N)      N = aantal klussen in het venster (24 u)
signaal 'invariant' als  Σ geboekte buit > toegestaan
```
`1 + 1,2/√N` is gemeten: bij een perfecte speler is het 99,9e percentiel van de som 1,40× het gemiddelde bij N = 5,
1,31× bij 10, 1,16× bij 50, 1,12× bij 100; de formule ligt daar steeds net boven. Een eerlijke speler komt er dus
praktisch nooit boven; als het toch gebeurt, zit de fout in de servercode (zoals de dubbele witwasboeking uit inventaris
02) en vangen we die voordat hij rondgaat. Daarnaast **geldhoeveelheid**: totale wit + zwart + bank per dag tegen de band
uit economie §12; meer dan 20% boven de band = melding aan beheer.

### 3.5 De minigamescore `s`
Het enige getal dat de browser nog aanlevert. Lancering: grenzen uit 3.3 plus statistiek; daarna naspelen.
| Signaal | Regel (per speler per spel, laatste 50 spellen) |
|---|---|
| `score` | gemiddelde `s` > 0,95 én spreiding < 0,03 |
| `tempo` | ≥ 80% van de spellen binnen 5% van `minDuur` |
| `reactie` | mediaan reactietijd < 100 ms in spellen met een onverwacht signaal (niet bij voorspelbare wijzers) |
| `bot` | > 6 uur klussen per dag op 3 dagen, of tikritme met spreiding < 15 ms over 200 tikken |

**Naspelen (na de lancering, voorbereiden nu):** het raamwerk (02 §4) heeft al een vaste stap van 1/120 s en een `rng`
met zaad. Als `maak/stap/invoer` van elk spel geen DOM gebruikt en in `gedeeld/mg/` staat, kan de browser de invoer
meesturen (`[[actie, t], …]`, gemiddeld < 1 KB) en speelt de server het spel na met het zaad uit het ticket. Eerst als
steekproef achteraf (5% en alles met s ≥ 0,9), later per klus.

### 3.6 Straffen
| Niveau | Wanneer | Wat |
|---|---|---|
| 0 Rechtzetten | elke geweigerde opdracht | juiste saldo terug, melding "Dit lukte niet. Je saldo is bijgewerkt." |
| 1 Signaal | regels uit 3.4 en 3.5 | alleen zichtbaar voor beheer, met uitleg en getallen |
| 2 Verdacht | `tempo` onder 0,5 × `minDuur` 3× per dag, of beheer | van alle ranglijsten, geen familieoorlog of overname, spelen gaat door |
| 3 Terugdraaien | beheer, na kijken | tegenboekingen in het grootboek vanaf tijdstip T voor gekozen bronnen (nooit regels wissen); `S` terug naar een dagkopie |
| 4 Ban | beheer, met reden | sessies weg, account dicht, bezwaar via contact; voorwaarden regelen lidmaatschap |

Gedrag (niveau 1-2 voor `score`, `reactie`, `bot`) handelt beheer **één keer per week** in een ronde af; onmogelijke
opdrachten worden altijd meteen geweigerd. Nodig in het schema: `spelstand_kopie (account_id, dag, stand)` met 7 dagen.

### 3.7 Wat alles naar de server kost
| | Browser claimt + emmers (02 §6.2) | Server beslist per actie (dit advies) |
|---|---|---|
| Bouwen | journaal, `klant_n`, `geweigerd`, terugrekenen in de browser, emmers per bron, offline afstemming | ±25 eindpunten op gedeelde regels; geen journaal, geen afstemming |
| Verzoeken | 1 opslag per 2-10 s | + 2 per klus, ±1 per aankoop |
| Offline | klussen gaan door | alleen kijken; acties met waarde online |
| Valsspeelwinst | ±4× en stapelend | ≤ 1,32× (score), na naspelen ±1× |

Mijn schatting: even groot of kleiner dan het journaal plus emmers, omdat de lastigste delen (afstemming, offline,
terugrekenen) wegvallen. Wat wél extra werk is: `gedeeld/regels` moet zonder DOM in Node draaien. Dat was al gepland.

## 4. Wat eruit kan en wat moet blijven
**Eruit:** `checkJump`, `/api/flag` met `autoclick`, rangcodes, tier via `vip`, `savedAt`/`_dev`-vergelijking, vermogen en
xp uit de stand, het journaal `OW.geld.wachtrij` met `klant_n` en `geweigerd` (02 §3.6), emmers als poort, offline klussen
(02 §3.9), velden in `S` die kans of buit raken (`vaardig`, `spullen`, `hitte`, `justitie`, `cd`).
**Blijven:** één actief apparaat met 409; `isBanned` bij elk verzoek; signalen met teller en "afgehandeld"; beheerlog;
servertijd met kortste rondreis; `FOR UPDATE` en unieke sleutels; casino en markt op de server (02 §6.3-6.4); `T` alleen
van de server; stand-schema; geen automatische ban.

## 5. Vijf beslispunten
1. **Klussen en alle acties met waarde via de server met tickets (3.2), niet browser-claims met emmers.**
   Advies: ja, in lijn met economie §14.2. Risico als we het niet doen: valsspelers ±4× een gewone speler, stapelend via
   rang; ranglijst en betaalde voordelen verliezen hun waarde.
2. **Inventaris op de server; `S` zonder velden die kans of buit raken.** Advies: ja, `bezit_spul` en `justitie`/`bron`
   als tabellen. Risico: gratis uitrusting, training en hitte 0; nooit cel of borg.
3. **Geen offline spelen voor acties met waarde.** Advies: ja; offline alleen kijken en "Dit kan alleen online."
   Risico als we het houden: een journaal van 24 uur, afstemming en een tweede pad voor elke regel.
4. **Minigamelogica zonder DOM in `gedeeld/mg/` en invoer al meesturen.** Advies: ja vanaf het begin, naspelen pas na
   de lancering. Risico: `s` blijft blind vertrouwd en later ombouwen kost elk spel opnieuw.
5. **Straffen in lagen: meteen weigeren, gedrag per week, terugdraaien via tegenboekingen, ban alleen door beheer.**
   Advies: ja, plus geen geldoverdracht tussen spelers bij de lancering (familiekas met plafond en log). Risico:
   valse bans van eerlijke spelers of, andersom, valsspelers die met nepaccounts geld naar hun hoofdaccount sluizen.
