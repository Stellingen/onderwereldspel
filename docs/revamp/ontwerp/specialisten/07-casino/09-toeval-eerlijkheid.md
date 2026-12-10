# Specialist 07-casino/09: eerlijk toeval vanuit de speler en het spel

Gelezen: `BRIEF.md`, `00-koers.md`, `inventaris/03-casino.md`, `ontwerp/07-casino.md` (§2, §4, §8, testlijst),
`specialisten/02-techniek/06-server-toeval.md` (hierna **06**), `ontwerp/02-techniek.md` §6.4, §7.1, §8.2 en
`02-techniek-schema.sql` (casino-tabellen), `casino-sim/{rng,snel}.js`, motoren `public/js/{zoet,vis,draak}.js`.
06 beschrijft de stroom, de zaden en de transactie al. Dat herhaal ik niet. Hier staat wat de speler merkt en wat nog ontbreekt.

## 1. Beste praktijk

1. **Vastleggen, dan pas kiezen.** Het serverzaad ligt vast (alleen de hash is zichtbaar) *voordat* de speler zijn eigen zaad
   kiest. Daarom staat er altijd al een volgende hash klaar. Kaarten en vakjes komen uit een Fisher-Yates zonder herhaling,
   vakjes genummerd van links naar rechts en van boven naar onder. Stake trekt kaarten uit een oneindig aantal decks
   (`float × 52`). Dat nemen we níet over, want onze RTP's voor blackjack en baccarat zijn berekend met 6 en 8 echte decks.
   ([Stake: Game events](https://stake.com/provably-fair/game-events), [Stake: Conversions](https://stake.com/id/provably-fair/conversions))
2. **Onderbroken spel** ([UKGC RTS 10](https://www.gamblingcommission.gov.uk/standards/remote-gambling-and-software-technical-standards/rts-10-interrupted-gambling),
   [GLI-19 v3.0 §4.14, §4.16](https://gaminglabs.com/wp-content/uploads/2024/06/GLI-19-Interactive-Gaming-Systems-v3.0.pdf)):
   - Kan de speler niets meer beïnvloeden, dan blijft de uitslag staan.
   - Is een spel van één stap onderbroken voordat er een uitkomst was, dan krijgt de speler zijn inzet terug.
   - Een spel met keuzes gaat terug naar de laatste bekende stand.
   - De regels hiervoor staan voor de speler beschreven, en elke ronde is terug te kijken.
3. **Crash: de servertijd telt, niet de klik.** Een uitstapverzoek dat binnenkomt nadat het knalpunt vaststaat, verliest.
   Vertraging is het grootste ergernispunt. Automatisch uitstappen haalt die zorg weg.
   ([bustabit: How to play](https://bustabit-front.vercel.app/en/blog/how-to-play),
   [Welingelichte Kringen: telt jouw klik of de servertijd?](https://www.welingelichtekringen.nl/partnerposting/je-cash-out-bij-een-crashgame-kwam-te-laat-telt-jouw-klik-of-de-servertijd))
4. **Zelfde code, zelfde getallen.** `Math.exp`, `log`, `pow` en `sin` mogen volgens ECMAScript per engine in de laatste bits
   verschillen. Een controle in Firefox of Safari kan dan iets anders uitrekenen dan Node. Optellen, aftrekken, vermenigvuldigen,
   delen, `floor` en gehele getallen zijn wel overal gelijk. ([stdlib: Whose maths is it?](https://dev.to/stdlib/whose-maths-is-it-knc))
5. **Idempotent**:
   - De sleutel komt van de klant en het eerste antwoord wordt bewaard.
   - Dezelfde sleutel met andere parameters geeft een fout.
   - Twee gelijktijdige verzoeken met dezelfde sleutel: het tweede wacht of krijgt een conflict.
   ([Stripe: Idempotent requests](https://docs.stripe.com/api/idempotent_requests))
6. **Tabbladen**: `navigator.locks` (één tab of worker van dezelfde origin houdt het slot) en `BroadcastChannel` (berichten
   tussen tabs) ([MDN: Web Locks API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API),
   [MDN: Broadcast Channel API](https://developer.mozilla.org/docs/Web/API/Broadcast_Channel_API)). Het slot dient alleen het
   gemak; de server blijft de bewaker.

## 2. Toets: waar 07-casino en 06 (met 02-techniek en het schema) verschillen, en mijn keuze

Het schema (`02-techniek-schema.sql`) volgt 06 al. 07-casino §4.3-§4.5 moet dus naar 06 toe, op de punten hieronder na.

| # | Onderwerp | 07-casino | 06 / schema | Keuze |
|---|---|---|---|---|
| 1 | Route start | `POST /api/casino/start` | `POST /api/casino/ronde` | **`/ronde`** |
| 2 | Sleutel tegen dubbel boeken | `vraagId` (uuid) per aanroep, uniek `(user_id, vraag_id)`, 24 uur | `ronde_id` (ULID) voor de start, `(ronde_id, stap)` voor acties, `verzoek_hash` | **06**, `vraagId` vervalt. Een stapnummer vangt een dubbele tik op, ook als een tweede tab hem stuurt. Een nieuwe uuid per tik doet dat niet |
| 3 | Veldnamen | `rondeId`, `publiek`, `geheim`, `uitbetaling`, `saldo`, `volgnr`, `gezien_tot`, `user_id`, `seed_id` | `ronde_id`, `zicht`, `toestand`, `uit`, `tegoed`, `stap`, `getoond_stap`, `account_id`, `zaad_id` | **06** overal, ook in de browser |
| 4 | Zaden | `serverSeed`/`clientSeed`, tabel `casino_seeds`, `client_seed` ook in `casino_speler`; `/api/casino/seed` | `casino_zaad`, `/api/casino/zaad` | **06**, en `client_seed` weg uit `casino_speler` (er is maar één bron) |
| 5 | Grootboek | inzet en uitbetaling via `grootboek` | `casino_ronde` is het grootboek (`saldo_na`), nachttelling | **06** |
| 6 | Stappen bewaren | `publiek`, `geheim`, `stappen` per ronde, voor altijd | alleen zolang open of niet getoond; opnieuw maken uit zaad + motorversie | **06**, met een motorversie per ronde (ontbreekt in 07) |
| 7 | Getoond melden | `POST /gezien {rondeId, tot}` | `gezien:[ronde_id]` mee in het volgende verzoek, anders `sendBeacon` | **Mengvorm**: `gezien:[[ronde_id, tot], …]` in het volgende verzoek, en bij `pagehide` `fetch(…, {keepalive:true})` naar `POST /api/casino/gezien`. `sendBeacon` kan de verplichte kop `X-OW: 1` (02 §8.1) niet meesturen. `tot` is nodig voor de bonusspin en het kraslot |
| 8 | Crash wachten | `GET /hoogvlieger/:id` (long-poll of SSE) | `GET /ronde/:id/wacht?stap=` | **06** |
| 9 | Crash uitstappen | geldig als `x ≤ m(servertijd + 0,3 s)` en `x ≤ c`; knalbericht meteen | na de knal altijd verloren; `x = min(x_gezien, m(t))` | **Geen van beide**, zie §3.3. 07 is te misbruiken: knalbericht binnen, en binnen 0,3 s uitstappen op `c − 0,01`. Bij 06 verliest een eerlijke speler met 150 ms vertraging, terwijl zijn scherm nog onder `c` stond |
| 10 | Automatisch uitstappen | altijd, standaard 2,00× | optioneel | **Altijd**; "uit" betekent 1.000× |
| 11 | Rem | 1 ronde per 0,7 s, 80 per minuut | `ronde` 4/s + 600 per 10 min, `actie` 10/s, `wacht` 2 tegelijk (02: 5/s) | **06**. Met 0,7 s haalt Suikerbaron op 3× (±0,55 s per spin) de grens al |
| 12 | Opnieuw proberen | na 4 s, dan 1, 2, 4 s | 0,5, 1, 2, 4, 8 s + 0-30% marge, tot 30 s | **06**; de melding "Verbinding kwijt" verschijnt na 4 s |
| 13 | Open rondes zoeken | `GET /api/casino/open` | `opstart.open_rondes` + `GET /ronde/:id` | **Allebei, één vorm** (`Ronde[]`): de lobby gebruikt `/open` en de opstart levert hetzelfde |
| 14 | Lokale opslag | (niets) | `ow_casino_open`, lijst van 5 (02 zegt nog `ow_ronde`, één sleutel) | **06**, één item per spel |
| 15 | Afronden na 24 uur | blackjack Pas, videopoker alles vast, Mines uitbetalen (geen vakje open: inzet terug) | blackjack staan, Mines uitbetalen, ook hold'em/TCP (geschrapt) | **07** (videopoker ontbreekt in 06) |
| 16 | Inzet 0 | rad en gratis kraslot hebben geen inzet | `CHECK (inzet > 0)` | **`inzet >= 0`** plus `keuze.waarde` voor een gratis kraslot. Rad en kraslot gaan zo door dezelfde stroom en zijn ook na te rekenen |
| 17 | Geldsoort | `inzet_wit`, betaalkeuze wit/zwart | `munt ENUM('zwart','bank','fiches')` + `inzet_zwart` | Hoort bij de economie, niet bij mij. Wel één keuze maken vóór de migratie |
| 18 | Nonce dubbel | niet geregeld | alleen `KEY k_zaad` | **Erbij: `UNIQUE (zaad_id, nonce)`** |
| 19 | Volgend zaad | geen | geen | **Erbij** (§3.1) |

## 3. Aanbevelingen

### 3.1 De stroom: aanvullingen op 06 §3.1

- **De sleutel van de HMAC** is het serverzaad als 32 ruwe bytes. Het bericht is UTF-8 `klant_zaad:nonce:blok`. De hash is
  `sha256(ruwe bytes)` in hex, en zo staat het zaad na onthulling ook in de database: 64 hex-tekens. De eerste ronde heeft
  nonce 1 en blok 0. Getallen zijn big-endian. Geen van beide documenten zegt dit; zonder deze afspraak klopt geen enkele controle.
- **Volgend zaad**: `casino_zaad` krijgt `soort ENUM('volgend','actief','onthuld')`. In het scherm staan altijd twee hashes,
  "nu" en "volgende".
  - Wisselen maakt het actieve zaad openbaar.
  - Het volgende zaad wordt actief, met het `klant_zaad` uit hetzelfde verzoek.
  - De server maakt daarna een nieuw volgend zaad.
  - Zo kan de server nooit een zaad zoeken dat bij jouw klantzaad past.
  - Het eerste klantzaad (16 hex-tekens) maakt de browser met `crypto.getRandomValues`, niet de server.
- **Alleen gehele getallen in alles wat de uitkomst bepaalt.** `r.kies(w)` met `w` een lijst gehele gewichten:
  `t = r.int(som)`, dan `i` ophogen zolang `t ≥ w[i]` (met `t −= w[i]`).
  - Gewichten in `casino-data.js` worden gehele getallen. Suikerbaron, Draak en het rad gaan ×10, kauwgomballen en viswaarden ×100.
  - Kansen worden drempels: `r.int(10⁶) < 83.000` in plaats van `rng() < 0,083`.
  - Uitbetalingen in honderdsten: `x100` als geheel getal, `uit = floor(inzet_cent × x100 / 100)`. Dat blijft onder 2⁵³,
    want €15.000 × 5.000× is 7,5·10¹¹ cent.
  - Kansen en uitbetalingen blijven exact gelijk aan de sim. Een test in `alles.js` vergelijkt de oude kommagetallen met de nieuwe tabel.
- **Verboden in `gedeeld/casino/spellen/`**: `Math.random`, `Date.now`, `Math.exp`, `log`, `pow` en `**` met een niet-geheel
  getal, `sort` met toeval, en modulestand. `m(t) = e^(0,12·t)` staat alleen in de weergave en in de servercode van Hoogvlieger.
  Daar is hij niet na te rekenen, en dat hoeft ook niet (§3.3).
- **Motorversie**: elke wijziging van de **volgorde** van trekken is een nieuwe versie, ook als de RTP gelijk blijft. Oude
  versies blijven **altijd** in de repo. Dat zijn een paar KB per stuk. 06 zegt "30 dagen", maar de laatste 50 rondes per spel
  blijven langer staan en moeten na te rekenen blijven.

### 3.2 Per spel: welke getallen, in welke volgorde

Afspraken:
- Slots tellen vakjes per kolom van links naar rechts en binnen een kolom van boven naar onder. Mines en het kraslot nummeren
  per rij: `rij × breedte + kolom`.
- `schud(n, k)` is een gedeeltelijke Fisher-Yates op `[0..n−1]`: voor `i < k` geldt `j = i + r.int(n − i)` en wissel.
- Kaart `id 0..51`: `kleur = floor(id/13)` (♠♥♦♣), `waarde = id % 13` (2 t/m aas). In een schoen van `d` decks is `id % 52` de kaart.
- **De volgorde van trekken is vast, niet de volgorde van tonen.** Een keuze bepaalt hoeveel getallen er gebruikt worden,
  nooit welke.

| Spel | Getallen uit de stroom, in deze volgorde | Wat de keuze doet |
|---|---|---|
| Suikerbaron | 1. 30× `kies(W_basis)` (9 snoepjes + lolly). 2. Bij kopen met `h` lolly's: `schud(vakjes zonder lolly in vakvolgorde, 4−h)`. 3. Per tumble: per kolom de nieuwe vakjes van boven naar onder, elk `kies`. 4. Bij ≥4 lolly's spins 1..n achter elkaar, elk als 1+3 met `W_bonus`; is het vakje een kauwgombal, dan direct `kies(W_bal)`. Stop bij 5.000× of 300 spins | kopen = stap 2; staat vast bij de start |
| Visdief | 1. 20× `kies(W)`; een vis in de bonus direct gevolgd door `kies(W_vis[ronde])`. 2. Alleen in het basisspel: per rol 0..4 `r.int(10⁶) < p_boei`; bij kopen eerst `schud(5,3)` voor drie rollen, dan voor de overige rollen in volgorde de drempel `p_koop`. 3. Per rol met boei, oplopend: `r.int(4)` voor de rij. 4. Bonusspins als stap 1 | geen (vervangt `.sort(()=>rng()-.5)` uit `vis.js:54`) |
| Gouden Draak | 1. Per vakje (15): `r.int(10⁶) < 115.000` → munt `kies(W_munt)`, anders `kies(W_sym(rol))`. 2. Rol 0, 2, 4: gongdrempel, dan `r.int(3)`. 3. Kopen munten: `schud(vrije vakjes, 6−n)`, elk gevolgd door `kies(W_munt)`. 4. Gratis spins: `kies(W_reus)`, dan rol 0 en 4 elk 3× `kies`, dan de gong op rol 0 en 4. 5. Muntenbonus: per respin de lege vakjes 0..14 op volgorde: drempel `p(n)`, bij raak `kies(W_munt)` | kopen fs/munten; vast bij de start |
| Kraslot | 1. `kies([12000,10000,2400,600,150,30,1,rest])` op 60.000 (exact 95,0%). 2. Prijs: `schud(9,3)` = vakjes van de prijs, en de overige 6 vakjes oplopend uit `schud(pool,6)`, met pool = de andere 6 bedragen elk 2×. 3. Niet raak: vakjes 0..8 uit `schud(pool14, 9)`, alle 7 bedragen 2× | geen; krassen verandert niets |
| Roulette | 1× `r.int(37)` | geen |
| Baccarat | luie schoen van 416: Speler 1, Bank 1, Speler 2, Bank 2, dan eventueel Speler 3 en Bank 3 (vaste regels) | geen |
| Rad | 1× `kies([400,250,150,120,60,18,2])`. Een gewonnen kraslot is later een eigen ronde met een eigen nonce | geen |
| Videopoker | bij de start `schud(52,10)`: posities 0-4 zijn de hand, 5-9 de reserve. Bij Ruil krijgt elke niet-vaste positie, van links naar rechts, reserve 5, 6, 7, … | welke reservekaarten gebruikt worden, nooit welke het zijn |
| Blackjack | luie schoen van 312, kaart `k` = positie `k` van `schud(312,·)`. Delen: per vak kaart 1, dealer open, per vak kaart 2, dealer dicht (Perfect Pairs en 21+3 lezen alleen die kaarten). Daarna per actie de volgende positie. Bij Splits krijgt hand A meteen een kaart en hand B de kaart daarna; dan eerst A afspelen. Aan het eind trekt de dealer. Kijken bij aas of 10 kost geen getal | hoeveel posities er gebruikt worden |
| Mines | bij de start `schud(25, m)`: de eerste `m` posities zijn bommen. Daarna geen toeval meer | geen |
| Hoogvlieger | `u52 = a·2²⁰ + (b >>> 12)` uit twee getallen. `c100 = min(100000, max(100, floor(97·2⁵² / (2⁵² − u52))))` in **BigInt**; knalpunt = `c100/100`. P(c ≥ x) = 0,97/x | geen; uitstappen gebruikt de servertijd |

Toets van de huidige motoren: `vis.js:54` en `slot.js:93` (sort met toeval) moeten eruit. `zoet.js:50` schudt alle 30 vakjes;
voor 4 lolly's is `schud(·, 4−h)` genoeg. `draak.js:90` geeft `vip:0` mee bij munten kopen, maar `vip` verdwijnt toch. De
grenzen van 300 en 200 spins (`zoet.js:75`, `vis.js:72`, `draak.js:75`) horen in `casino-data.js`, want ze bepalen de uitkomst.

### 3.3 Hoogvlieger: uitstappen met een knalbericht dat 0,25 s later komt

`G = 0,25 s`. De server rekent met `t_knal = t_start + ln(c)/0,12`.

```text
uit-verzoek komt binnen op servertijd ta, met x_gezien:
  ta > t_knal + G                 -> verloren (ook als x_gezien < c)
  x = min(x_gezien, floor(100·m(ta − t_start))/100);  x < 1,01 -> 409 stap
  x ≤ c -> winst inzet × x,  anders verloren
wacht (long-poll) antwoordt bij de knal pas op t_knal + G; GET /ronde/:id en /open tonen tot dan status 'open' zonder c
automatisch uitstappen: precies op t_doel; het antwoord mag meteen komen (het verraadt alleen c ≥ doel, en de ronde is dan klaar)
```

- **Eerlijk**: een speler met hooguit 250 ms vertraging krijgt de waarde die hij zag toen hij tikte.
- **Niet te misbruiken**: het knalbericht komt pas als de venstertijd voorbij is. Wie het bericht afwacht en dan `c − 0,01`
  stuurt, is altijd te laat. Een vroegere waarde claimen staat gelijk aan eerder uitstappen zonder extra kennis, dus de RTP
  blijft 97% bij elke strategie.
- **Wat de speler ziet**: de teller loopt tot het bericht er is (hooguit ±5% te ver) en zakt dan terug naar `c`, met
  "Neergestort bij 2,41×".
  - Na uitstappen vliegt het vliegtuig door tot `c`: "Je stapte uit op 2,00×. De motor viel uit bij 7,31×."
  - Is `x < x_gezien`: "Uitgestapt op 2,31×. Je verbinding liep iets achter."

### 3.4 Niets wat de uitkomst bepaalt gaat voor het einde naar de browser

- Per spel een **positieve lijst** van velden in `zicht` (`gedeeld/casino/spellen/<spel>.js` exporteert `ZICHT_OPEN` en
  `ZICHT_KLAAR`). De server stuurt `pick(zicht, lijst)`, nooit de toestand min een paar velden.
  - Blackjack open: kaarten van de vakken, de open dealerkaart en het aantal kaarten in de schoen.
  - Mines open: open vakjes en `m`.
  - Videopoker open: 5 kaarten.
  - Crash open: `t_start`, `doel`, inzet.
- Geldt voor **elk** antwoord, ook fouten: `409 stap` en `409 open_ronde` sturen `zicht`. Ook voor `/open`, `/ronde/:id` en
  `/geschiedenis`.
- `x`, `uit` en `saldo_na` van een open ronde zijn `null`.
- `GET /controle/:id` geeft 409 `nog_niet_onthuld` zolang het zaad actief is. De ronde van een ander geeft 404, nooit 403,
  zodat niet te zien is dat hij bestaat. Geen toestand in logs die naar de browser gaan (`fout_log`) en geen stacktraces.
- Slots, kraslot, roulette, baccarat en rad zijn klaar bij de start. Hun hele uitslag (ook de bonus) mag dus in één antwoord
  zitten, want er valt niets meer te kiezen.
- **Saldo in afwachting komt van de server**: `Ronde.tegoed` plus `nog_te_zien` = de som van `uit` van eigen rondes met
  `getoond_stap < eind` (kolom `eind` erbij). De browser toont `tegoed − nog_te_zien`. Zo verraadt een tweede tab of telefoon
  de bonus niet, wat met een `pending` per tab (07 §4.4) wel gebeurt.
- **Te oude `ronde_id`**: de ULID-tijd ligt meer dan 120 s van de servertijd af en de ronde bestaat nog niet. Dan volgt
  409 `verlopen`, voor altijd. Zo kan een verzoek dat laat aankomt nooit een draai starten die de speler al als "niet
  doorgegaan" heeft gezien.

### 3.5 Storingen per spel: wat de speler ziet

Voor elk spel geldt:
- Een tik tijdens een verzoek doet niets: `busy` wordt gezet vóór de eerste `await`.
- Na 4 s verschijnt in de balk "Verbinding kwijt. We proberen het opnieuw." en de knoppen gaan op slot.
- Na 30 s: "We halen je uitslag op zodra je weer verbinding hebt."
- Bij herstel stuurt de browser **hetzelfde** verzoek opnieuw. Geeft dat `verlopen`, dan: "Je draai is niet doorgegaan. Er is
  niets afgeschreven."
- Een tweede tab in dezelfde browser: `navigator.locks.request('casino-'+spel, {ifAvailable:true})`. Lukt dat niet, dan:
  "Dit spel is open in een ander tabblad." met de knop "Hier verder spelen". Saldo en open rondes gaan via
  `BroadcastChannel('ow-casino')`.

| Spel | Dubbele tik | Verbinding weg na de tik | Verversen of app dicht midden in de ronde | Tweede tab of tweede apparaat tegelijk |
|---|---|---|---|---|
| Slots | 2e tik tijdens het draaien = snel stoppen, nooit een nieuwe draai | rollen draaien door tot het antwoord er is; daarna zoals altijd | klaar en betaald. Lobby: "Je bonus in Visdief loopt nog" → **Verder kijken** (vanaf `getoond_stap`) of **Toon de uitslag** | beide mogen draaien (aparte rondes). Het saldo toont de onbekeken bonus niet (`nog_te_zien`) |
| Kraslot | "Alles open" twee keer = één keer | de kaart blijft grijs met "Even geduld" tot het antwoord er is | dezelfde kaart met wat je al gekrast had (`tot` = vakjes) | idem slots |
| Roulette, baccarat | 2e tik op Draai/Deel doet niets; de inzetten blijven staan | het wiel draait langzaam rond tot het antwoord er is | uitslag bovenaan in de strook, "+€… bijgeschreven" | idem slots |
| Rad | idem | idem | vak en prijs staan klaar | 2e apparaat: "Je hebt vandaag al gedraaid" (server telt) |
| Videopoker | "Vast" is lokaal; Ruil twee keer = zelfde `stap` | kaarten blijven liggen, Ruil grijs | dezelfde 5 kaarten. De vaste kaarten haalt de browser uit `sessionStorage`, anders alles los | 2e tab start: 409 `open_ronde` → zelfde hand, "Je hebt hier nog een hand open" |
| Blackjack | Kaart twee keer = één kaart (zelfde `stap`); een tweede kaart vraagt een nieuwe tik na het antwoord | knoppen grijs, de nieuwe kaart ligt dicht tot het antwoord er is | de hand zoals hij lag, met dezelfde knoppen | allebei zien dezelfde hand. Kiezen ze tegelijk iets anders, dan wint de eerste en krijgt de ander 409 `stap` met de nieuwe stand: "Deze hand is in een ander venster verder gespeeld." |
| Mines | zelfde vakje twee keer = één keer; een ander vakje gaat pas na het antwoord | vakje draait half om en blijft zo; "Uitbetalen" grijs | hetzelfde veld met dezelfde open vakjes | idem blackjack; twee vakjes tegelijk: één telt, het andere krijgt de nieuwe stand |
| Hoogvlieger | Uitstappen twee keer = één keer | de server stapt uit op je doel. Na herstel: "Je stapte automatisch uit op 2,00×" of "Neergestort bij 1,42×" | de vlucht loopt verder als hij nog loopt (`wacht` opnieuw), anders de uitslag | beide zien dezelfde vlucht (`wacht` 2 tegelijk); de eerste die uitstapt telt, de ander ziet hetzelfde antwoord |

### 3.6 Rondes die open blijven staan

| Spel | Wanneer | Wat de server doet | Wat de speler daarna ziet (lobby en melding) |
|---|---|---|---|
| Blackjack | 24 uur open | alle handen blijven staan, de dealer speelt uit met de stroom | "Je hand van gisteren is afgesloten. Je bleef staan op 14, de dealer had 19: −€500." |
| Videopoker | 24 uur | alles vast, geen ruil | "Je hand is afgesloten met de kaarten die je had: paar boeren, +€200." |
| Mines | 24 uur | uitbetalen wat er staat; zonder open vakje inzet terug | "Je Mines-ronde is afgesloten: €1.210 bijgeschreven." |
| Hoogvlieger | `t_knal + G + 5 s` | afsluiten met het doel | geen melding, wel in de geschiedenis |
| Slots, kraslot, rad (niet bekeken) | 24 uur niet bekeken, of een nieuwe ronde in dat spel | `getoond_stap = eind`, `antwoord = NULL` | uit "Verder spelen", wel in de geschiedenis met "Bekijk opnieuw" (opnieuw gemaakt) |

- Zolang er een ronde open staat: één open ronde per spel, zaad wisselen geblokkeerd, en de inzet staat vast.
- Wisselen naar een ander spel mag.
- De afsluitregels staan in "Zo werkt het" van elk spel (RTS 10C).

### 3.7 Controlescherm "Eerlijk spel" (⋯ → Eerlijk spel, en "Controleer" bij elke ronde)

```text
Elke uitslag ligt vast voordat je speelt. Hier kun je dat zelf nagaan.
Vingerafdruk nu        3f9a…c21  [kopieer]     Rondes met dit zaad: 1.284
Jouw zaad              8b1e04d2a7c95f30  [wijzig]
Vingerafdruk volgende  a07d…9e4
[Nieuw zaad nemen]  Je huidige serverzaad wordt dan zichtbaar en al je rondes ermee kun je narekenen.
                    (grijs bij een open ronde: "Maak eerst je ronde in Mines af.")
Controleer bij een ronde: Klopt. Deze uitslag volgt uit je zaden.  ▸ Details: zaden, nonce, trekkingen
                          ("Kaart 3: ♠ heer", "Vakje 7: bom", "Knalpunt 7,31×"), uitbetaling 12,40× = €1.240
Nog actief zaad: Deze ronde kun je narekenen zodra je een nieuw zaad neemt. [Nu wisselen]
Klopt niet: Deze uitslag klopt niet met je zaden. [Meld dit]  (maakt een melding met alle gegevens)
Hoogvlieger: Het knalpunt volgt uit je zaden. Het moment van uitstappen meet de server.
```

**Nodig bij de lancering?**
- De wet vraagt het niet: het is spelgeld.
- Het kost wel bijna niets. `naspelen(zaad, nonce, motor, inzet, keuze, acties)` moet er voor `GET /ronde/:id` en de tests
  toch komen. Het scherm is die functie plus `sha256.js`, lui geladen.
- Het vervangt het oude "Seed"-scherm dat niets bewees, en geeft support één antwoord op "het casino is vals".

Advies: wel bij de lancering, in deze kale vorm. Komt de planning in nood, dan gaat dit als eerste naar fase 2, met hash en
onthullen in de geschiedenis als minimum.

### 3.8 Tests (`tests/server/casino-eerlijk.test.js`, `tests/speel/casino-storing.spec.js`)

**Stroom en naspelen**
1. `stroom` in Node en in Chromium, Firefox en WebKit geeft dezelfde 10.000 getallen, met de vaste testvector
   `zaad = 00…01`, `klant_zaad = "test"`, nonce 1.
2. Per spel 10.000 willekeurige rondes: naspelen in Node en in de browser geeft dezelfde `uit`, `x100` en hetzelfde `zicht`.
   Een getal van de stroom anders betekent dat de test faalt.
3. Een grep-test op `gedeeld/casino/spellen/` vindt geen `Math.random`, `Date.now`, `Math.exp`, `Math.log`, `Math.pow`,
   `**` of `sort(`.
4. Elke `motor` die in `casino_ronde` of de fixtures voorkomt, bestaat in de repo.

**Verdeling**
5. Elk van 10⁶ keer: χ² binnen p = 0,001 voor:
   - `r.int(25)` en `r.int(37)`;
   - de eerste kaart van blackjack per waarde;
   - een bom per vakje bij m = 3;
   - de prijsklassen van het kraslot (tegen 60.000);
   - `P(c ≥ x) = 0,97/x` voor x = 1,01, 2, 10, 100.
6. De volgende hash die vóór het wisselen getoond werd, is `sha256` van het zaad dat daarna actief is. Eén byte veranderen in
   een onthuld zaad geeft "Klopt niet".

**Geen geheimen naar buiten**
7. Voor Mines, blackjack, videopoker en Hoogvlieger: na elke stap staan de sleutels van elk antwoord op de lijst `ZICHT_OPEN`.
   Elk antwoord en elke kop (ook 409, 429 en 500) bevat geen enkele bom, dichte kaart, reservekaart of `c` van die ronde als
   tekst. De test kent die uit het vastgezette zaad.
8. `GET /controle/:id` met een actief zaad geeft 409. De ronde van een ander account geeft 404. `/open` tijdens een vlucht
   bevat geen `c` en geen `t_knal`.

**Idempotent en tegelijk** (met een nepklok)
9. Zelfde `ronde_id` 3× geeft 1 afschrijving. Andere inzet onder dezelfde id geeft `id_anders`. ULID-tijd 121 s oud geeft
   `verlopen`, ook bij een latere herhaling.
10. 50 slotverzoeken tegelijk van één account: 50 rondes, nonces 1..50 zonder gat of dubbel, en `saldo_na` sluit aan.
    Twee keer Mines tegelijk starten: één 200 en één 409 `open_ronde`.
11. Blackjack: Kaart met `stap` 3 twee keer gelijk verstuurd geeft één kaart. Kaart en Pas allebei met `stap` 3: de eerste
    telt, de tweede krijgt 409 `stap` met de nieuwe stand.
12. De server stopt na COMMIT en vóór het antwoord. De herhaling geeft dezelfde uitslag en `tegoed`.

**Hoogvlieger** (nepklok, c = 2,41)
13. Uitstappen met x = 2,40, binnen op `t_knal + 0,2 s`: winst 2,40. Binnen op `t_knal + 0,251 s`: verloren. `wacht`
    antwoordt niet vóór `t_knal + G`.
14. Een bot die `wacht` afwacht en meteen `c − 0,01` stuurt, wint 0 van 10.000 keer. Een bot die "nu min 0,25 s" claimt,
    haalt een RTP van 97% ± 3 se.

**Browser die opzettelijk verkeerd stuurt** (elk een vaste foutcode, saldo onveranderd)
15. De inzet:
    - inzet −1, 0 (behalve gratis), 2,5 cent, `"1e9"`, `NaN`, niet op de ladder, of boven het maximum;
    - een onbekend `spel`;
    - `motor` ouder dan de huidige bij de start (`motor_oud`).
16. De keuze bij de start:
    - Mines: `bommen` 2, 0 of 25;
    - Hoogvlieger: `doel` 0,5, 1,001 of 10⁹;
    - roulette: inzet op 37, een negatieve fiche, een totaal boven het maximum, of een dubbele sleutel;
    - bonus kopen bij roulette;
    - een gratis kraslot zonder tegoed ervoor.
17. Een verkeerde actie:
    - een `stap` die er een overslaat;
    - een actie op een ronde die klaar is;
    - Mines: vakje 25, −1, 2,5 of een vakje dat al open is;
    - blackjack: Dubbel na 3 kaarten, een tweede keer Splits, of Opgeven na Kaart;
    - videopoker: een vast-masker van 6 bits of als tekst;
    - Hoogvlieger: `x_gezien` boven `m(ta)`, `x_gezien` = 10⁹, `x_gezien` onder 1,01, of twee keer uitstappen.
18. `POST /zaad` met een open ronde geeft `zaad_open`. Een klantzaad van 1 of 1.000 tekens, of met `<>`, geeft een fout.
    Een 11e wissel binnen een uur geeft 429.

**Speeltest in Playwright** (in de bouwstraat, niet op deze machine)
19. Per spel:
    - verbinding dicht tijdens het verzoek: de melding na 4 s;
    - dan weer open: dezelfde uitslag, één afschrijving;
    - verversen midden in de ronde: zelfde stand;
    - tweede tab: de melding van het slot;
    - twee contexten (twee apparaten) tegelijk: het gedrag uit de tabel in §3.5.

## 4. Wat eruit kan en wat moet blijven

**Eruit**:
- `vraagId` en `/start`, `/seed`, `/hoogvlieger/:id`;
- `casino_seeds` en `client_seed` in `casino_speler`;
- de genade van 0,3 s met meteen een knalbericht (07 §2.4);
- het "saldo in afwachting" per tab;
- kommagetallen in gewichten en uitbetalingen van de motoren;
- `sort` met toeval;
- "oude motoren 30 dagen".

**Blijven**:
- uitslag vóór de animatie;
- pure motoren;
- 06 §3.4 (sloten en transactie);
- één open ronde per spel;
- afronden na 24 uur met de regels van 07;
- de oplopende wachttijden van 06;
- `busy` in de browser;
- "Controleer" bij elke ronde.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Eén protocol: dat van 06 en het schema** (tabel §2: `ronde_id` + `stap`, `/ronde`, `zaad`, `zicht`, `toestand`).
   Pas 07 §4.3-§4.5 daarop aan.
   *Risico zonder*: twee bouwers bouwen twee API's, en een uuid per tik boekt bij een dubbele tik in twee tabs twee kaarten.
2. **Uitstappen bij Hoogvlieger**: G = 0,25 s, het knalbericht pas op `t_knal + G`, en automatisch uitstappen altijd aan (§3.3).
   *Risico zonder*: met 07 wint een script elke vlucht op `c − 0,01`. Met 06 verliest een speler op een trage 4G-verbinding
   terwijl zijn scherm nog onder het knalpunt stond. Dat geeft de meeste klachten van alle casinospellen.
3. **Altijd een volgend zaad vastgelegd**, en het eerste klantzaad uit de browser (§3.1).
   *Risico zonder*: de server kent je klantzaad voordat hij zijn zaad kiest. Dan bewijst de controle niets.
4. **Alleen gehele getallen in de motoren, motorversies voor altijd, en `UNIQUE (zaad_id, nonce)`** (§3.1, §3.2).
   *Risico zonder*: "Klopt niet" in Safari terwijl alles klopt, oude rondes die niet meer na te rekenen zijn, of twee rondes
   met dezelfde uitkomst na een fout bij opnieuw proberen.
5. **Storingsgedrag van de server**: `nog_te_zien` vanuit de server, `verlopen` na 120 s, en het kale controlescherm bij de
   lancering (§3.4, §3.7).
   *Risico zonder*: een tweede tab verklapt de bonus, een laat verzoek start een draai die de speler al als "niet doorgegaan"
   zag, en het casino heeft geen antwoord op "het is vals".
