# Specialist 02-techniek/06: toeval van de server voor het casino

Vakgebied techniek, specialisme: casinotoeval op de server (spelgeld). Gelezen: `BRIEF.md`, `00-koers.md`,
`inventaris/03-casino.md`, `ontwerp/02-techniek.md` (§6.4, §7, §8.2, §10) en `02-techniek-schema.sql`, `casino-sim/`
(params en rng; `07-casino.md` staat er nog niet), `public/js/slot.js`, `public/js/pages/mines.js`, en de seed- en
hervatcode in `pages/kluiskraker.js`. Gemeten met twee kleine scripts in de scratchpad (cijfers hieronder).

## 1. Beste praktijk

1. **Commit en onthul per speler (model Stake).** Geheim `server_zaad` (alleen de SHA-256 is zichtbaar), `klant_zaad`,
   `nonce` per ronde; bytes = `HMAC-SHA256(server_zaad, "klant_zaad:nonce:blok")`, 4 bytes per getal, `blok+1` als een ronde
   meer nodig heeft. Wisselen onthult het oude zaad. Mines en kaarten: Fisher-Yates uit dezelfde stroom.
   ([Stake: implementation](https://stake.com/provably-fair/implementation), [Stake: conversions](https://stake.com/provably-fair/conversions))
2. **Zonder scheefheid schalen.** "Alle schaal-, afbeeld- en schudmethodes moeten zonder scheefheid zijn; getallen weggooien
   mag om dat te bereiken", en geen uitkomst weggooien of aanpassen op grond van eerdere uitkomsten
   ([GLI-19 v3.0, §3.2.3 en §4.5.2](https://gaminglabs.com/wp-content/uploads/2024/06/GLI-19-Interactive-Gaming-Systems-v3.0.pdf)).
   Een getal onder `n` trek je met afwijzen ([Lemire, *Fast Random Integer Generation in an Interval*](https://arxiv.org/pdf/1805.10941v2)).
3. **Onderbroken spellen.** Zonder keuzes mag een spel als afgelopen worden getoond; met keuzes gaat het terug naar de
   toestand vlak voor de onderbreking; een onderbroken spel moet af zijn voordat je hetzelfde spel opnieuw begint; de inzet
   staat vast tot het einde; elke ronde is terug te kijken met keuzes en tussenstappen ([GLI-19 §4.16, §4.14, §2.8.2](https://gaminglabs.com/wp-content/uploads/2024/06/GLI-19-Interactive-Gaming-Systems-v3.0.pdf)).
   Een vaststaande uitslag blijft staan ([UKGC RTS 10](https://www.gamblingcommission.gov.uk/standards/remote-gambling-and-software-technical-standards/rts-10-interrupted-gambling)).
4. **Idempotente verzoeken.** Sleutel van de klant, antwoord bewaard en bij herhaling teruggegeven; opnieuw proberen met
   oplopende wachttijd plus willekeurige marge; zelfde sleutel met andere parameters of nog bezig: 409; een taak ruimt op. ([Stripe: idempotency](https://stripe.com/blog/idempotency), [Brandur: Stripe-like idempotency keys](https://brandur.org/idempotency-keys),
   [Brandur: Idempotency-Key draft](https://www.brandur.org/fragments/idempotency-key-draft))
5. **Korte transacties, sloten in vaste volgorde, deadlock gewoon opnieuw proberen** ([MySQL 8.0: deadlocks](https://dev.mysql.com/doc/refman/8.0/en/innodb-deadlocks-handling.html),
   [MySQL: locking reads](https://dev.mysql.com/doc/refman/8.0/en/innodb-locking-reads.html)).
6. **Crash**: knalpunt vooraf vast en geheim, de server begrenst ([uitleg crash](https://bustabit-front.vercel.app/en/blog/provably-fair)).
   Bij ons één vlucht per speler, dus de server moet de tijdregel zelf handhaven (§3.6).
7. **Sorteerbare id's**: een ULID heeft 48 bits tijd en 80 bits toeval en past op `CHAR(26)` ([ulid/spec](https://github.com/ulid/spec)).

## 2. Toets

**Huidige code**

| Wat | Oordeel | Waar |
|---|---|---|
| Motoren zijn (bijna) pure, synchrone functies met een eigen `rng`, zodat ze ook in Node draaien | goed, basis van alles | `slot.js:177-188` |
| De uitslag staat vast en wordt verrekend vóór de animatie | goed, zo houden | `kluiskraker.js` (`kkSpin`) |
| Seed, nonce en teller staan in `S`; met `seedRng(s+':'+c+':'+n)` kun je vooruit rekenen | fout (C2) | `kluiskraker.js` (`kkSeed`, `kkSpin`) |
| `tune()` is openbaar, en ook `FS_MUL` en `BAR_NOW` zijn modulestand: `freeSpins` zet ze en zet ze pas aan het eind terug. Gooit een spin halverwege een fout, dan blijft de kans voor de volgende ronde verkeerd staan. Op een server die lang draait geldt dat voor iedereen | fout | `slot.js:158`, `:170`, `:197` |
| `.sort(()=>rng()-.5)` bij gekochte kluizen (ook `vis.js`): scheef, en het aantal `rng`-aanroepen hangt af van de sorteermethode van de engine (V8 of SpiderMonkey). Een controle in de browser kan dan iets anders uitrekenen dan de server | fout | `slot.js:93` |
| Mines: bommen in `S.mines.mines`; `u32 % n` zonder afwijzen | fout / kleine scheefheid | `mines.js:53-57` |
| Geld als kommagetal (`Math.floor(total*bet*100)/100`), terwijl het schema hele getallen (BIGINT) gebruikt | zwak | `kluiskraker.js`, schema `tegoed` |
| Een bonus hervatten werkt door te vergelijken of het totaal klopt. Na een motor-update: "al uitbetaald" | zwak; nodig is een motorversie per ronde | `kluiskraker.js` (`kkResumeRun`) |

**Concept `02-techniek.md` §6.4 en het schema**: de richting is goed (HMAC per account, `ronde_id` als sleutel, stappen,
`open_rondes`, 24 uur, motoren in `gedeeld/`). Zwak of ontbrekend:

1. `casino_zaad` heeft één rij met `vorig_zaad`. Na twee keer wisselen is een oudere ronde niet meer na te rekenen. Bovendien
   weet de ronde niet bij welk zaad ze hoort.
2. Het zaad wisselen terwijl er een ronde openstaat, onthult de bommen of de dichte kaarten van die ronde. Dat moet geblokkeerd.
3. `antwoord JSON NOT NULL` voor elke ronde. Gemeten: een gekochte Kluiskraker-bonus is 72 KB JSON (p50; p99 120 KB, max
   193 KB), een basisspin 2,5 KB. Wie alles bewaart, zit al snel op gigabytes per maand.
4. Er is geen controle dat dezelfde `ronde_id` niet met een andere inzet of ander spel wordt verstuurd, en geen motorversie
   per ronde (GLI §2.8.2q: paytable-ID).
5. Er is maar één `localStorage`-sleutel `ow_ronde`, terwijl er per spel een ronde open kan staan.
6. Crash (Hoogvlieger) ontbreekt: hoe weet de browser dat het vliegtuig neerstort, en wanneer telt "uitstappen"?
7. Alles moet in `grootboek`: twee regels per ronde, honderdduizenden per dag, in dezelfde tabel waar `bewaar` op leunt.
8. De rem van 5 per seconde geldt ook voor `actie`. Snel Mines klikken of "Willekeurig vakje" loopt daar al tegenaan.
9. Er is geen regel "één open ronde per spel" en geen vaste volgorde van sloten tussen `tegoed` en `casino_zaad`.

## 3. Aanbevelingen

### 3.1 Toevalsstroom (`gedeeld/casino/rng.js`, zelfde code in Node en browser)

```js
// HMAC: op de server node:crypto (1,5 µs per blok gemeten), in de browser een pure sha256.js (synchroon, getest tegen node:crypto)
function stroom(hmac, serverZaad, klantZaad, nonce) {
  let blok = 0, buf = null, pos = 32, n = 0;
  const u32 = () => { if (pos === 32) { buf = hmac(serverZaad, `${klantZaad}:${nonce}:${blok++}`); pos = 0 }
                      const u = buf.readUInt32BE(pos); pos += 4; n++; return u; };
  const r = () => u32() / 4294967296;                              // [0,1) voor de bestaande motoren
  r.int = k => { const g = 4294967296 - (4294967296 % k); let u; do u = u32(); while (u >= g); return u % k; };
  r.f52 = () => (u32() * 1048576 + (u32() >>> 12)) / 4503599627370496;   // crash: 52 bits
  r.schud = (a, k = a.length) => { for (let i = 0; i < k; i++) { const j = i + r.int(a.length - i); [a[i], a[j]] = [a[j], a[i]] } return a; };
  r.aantal = () => n;                                              // voor tests en het controlescherm
  return r;
}
```

- Getallen per ronde (gemeten met `slot.js`): basisspin p50 100, p99 117. Gekochte bonus p50 1.667, p99 2.991. Dat zijn hooguit
  ±375 HMAC-blokken, ±0,6 ms. Een snellere stroom (AES-CTR) is niet nodig.
- Motoren krijgen alleen `rng` en een bevroren `params` (uit `casino-data.js`). Er is geen `tune` en geen modulestand meer
  (`FS_MUL` en `BAR_NOW` worden argumenten), en geen `sort` met toeval (`r.schud`). `tune` blijft alleen in de simulaties,
  via andere `params`.
- Mines: `bommen = r.schud([0..24], m).slice(0, m)`. Kaartspellen: de schoen wordt lui geschud: kaart `i` = `r.int(rest)` uit
  wat er over is, in volgorde van trekken. Keuzes bepalen alleen hoeveel kaarten er getrokken worden, nooit welke.
  Crash: `knal = max(1, floor(100·RTP/(1−r.f52()))/100)`, begrensd op `max` (`casino-sim/snel.js`).
- Geld in hele euro's: `uit = min(floor(inzet × x), plafond_euro)`. `x` is een getal met 2 decimalen of een breuk uit de
  motor. Afronden alleen hier.

### 3.2 Zaden

- Tabel `casino_zaad (id, account_id, server_zaad_enc, zaad_hash, klant_zaad, nonce, actief, gemaakt_op, onthuld_op)`, met
  een uniek `(account_id, actief)` waarbij `actief` 1 of NULL is.
- `server_zaad` = 32 bytes uit `crypto.randomBytes`, versleuteld bewaard (AES-256-GCM met de sleutel `OW_CASINO_SLEUTEL`).
  Zo voorspelt een databasedump of een back-up in de bucket geen toekomstige rondes. Beheer ziet nooit een actief zaad.
- Het eerste zaad maakt de server bij de eerste casinoronde aan. `klant_zaad` is standaard 16 hex-tekens willekeurig, en de
  speler mag het wijzigen (4 tot 32 tekens, `[A-Za-z0-9_-]`).
- **Wisselen** kan alleen als er geen open ronde is (anders 409 `open_ronde`). Het oude zaad wordt onthuld, de nonce begint
  weer bij 0. Rem: 10 per uur.

### 3.3 API

| Route | In | Uit |
|---|---|---|
| `GET /api/casino/zaad` | | `{zaad_id, hash, klant_zaad, nonce, open:[spel]}` |
| `POST /api/casino/zaad` | `{klant_zaad?}` | `{onthuld:{zaad_id, server_zaad, hash, klant_zaad, nonce_tot}, nieuw:{zaad_id, hash, klant_zaad}}` |
| `POST /api/casino/ronde` | `{ronde_id, spel, motor, inzet, keuze, betaal, gezien:[ronde_id,…]}` | `Ronde` (hieronder) |
| `POST /api/casino/actie` | `{ronde_id, stap, actie, arg?, x_gezien?}` | `Ronde` |
| `GET /api/casino/ronde/:id` | | `Ronde` (stappen opnieuw gemaakt) |
| `GET /api/casino/ronde/:id/wacht?stap=` | | long-poll, alleen crash: antwoordt bij knal of automatisch uitstappen, uiterlijk na 60 s |
| `GET /api/casino/geschiedenis?spel=&voor=` | | laatste 50 per spel: `{ronde_id, t, inzet, uit, x, soort}` |
| `GET /api/casino/controle/:id` | | na onthulling: `{server_zaad, klant_zaad, nonce, motor, inzet, keuze, acties}` |

`Ronde = {ronde_id, spel, motor, status:'open'|'klaar', stap, zicht, stappen, inzet, uit, x, tegoed:{wit,zwart},
zaad:{id, hash, klant_zaad, nonce}, t}`. Hierin is `zicht` alleen wat de speler mag zien. Elke motor levert
`zicht(toestand)`; bommen, dichte kaarten, de rest van de schoen en het knalpunt staan er pas in als `status = 'klaar'`.
De browser toont `tegoed` pas na de animatie (zoals `slotPending` nu). `opstart.open_rondes` = rondes die open zijn of klaar
maar nog niet getoond, als `Ronde`.

Foutcodes (409, met `{fout, ronde?}`): `te_weinig`, `limiet`, `open_ronde` (stuurt de open ronde mee), `stap` (stuurt de
huidige toestand mee), `id_anders` (dezelfde `ronde_id` met een ander verzoek), `motor_oud` (de bundel herladen), `pauze`,
`zaad_open`. 423 bij een ban, 429 bij de rem. **Rem**: `ronde` 4 per s en 600 per 10 min; `actie` 10 per s; `wacht` 2
tegelijk per account.

### 3.4 Wat de server doet per verzoek (één transactie, sloten altijd in deze volgorde)

```text
POST /ronde:
 1  SELECT tegoed FOR UPDATE                     -- alle geld- en casinoverzoeken van een account lopen zo na elkaar
 2  SELECT casino_ronde WHERE (account, ronde_id)
      bestaat + zelfde verzoek_hash -> COMMIT, bewaard of opnieuw gemaakt antwoord terug (niets dubbel)
      bestaat + andere hash         -> 409 id_anders
 3  open ronde van dit spel? -> 409 open_ronde (GLI 4.16.3)
 4  controles: rang, ban/pauze, motor == huidige versie, inzet in de lijst en ≤ kaartlimiet, saldo (betaal: wit/zwart/auto)
 5  SELECT casino_zaad WHERE actief FOR UPDATE; nonce = nonce + 1
 6  r = stroom(...); res = MOTOR[spel].start(r, params, inzet, keuze)  -> {toestand, stappen, x, klaar}
 7  INSERT casino_ronde (…, toestand alleen als open, antwoord alleen als niet klaar of niet getoond)
 8  UPDATE tegoed (−inzet; +uit als klaar); verdenking, kaart, cashback volgens 07-casino
 9  COMMIT; deadlock of lock-timeout: tot 3 keer opnieuw (de nonce gaat mee terug, en de uitslag was nog niet getoond)
POST /actie: 1, dan de ronde FOR UPDATE; stap == toestand.stap + 1, anders: is (stap, actie) gelijk aan de laatste actie,
 dan het bewaarde antwoord terug, anders 409 stap. Daarna motor.actie(stroom vanaf r.aantal() in toestand) en stap 8 bij klaar.
```

Elke ronde is na te spelen uit (zaad, nonce, motor, inzet, keuze, acties), dus de server bewaart geen stappen van afgeronde
rondes; `GET /ronde/:id` maakt ze opnieuw. Oude motoren blijven in `gedeeld/casino/<spel>/v<n>.js` zolang er rondes naar
verwijzen (30 dagen; een test controleert dat).

### 3.5 Verbinding weg

- De browser maakt de `ronde_id` (ULID) en zet `{ronde_id, spel, verzoek}` in `localStorage` onder `ow_casino_open`
  (een lijst, maximaal 5) **voordat** hij het verzoek verstuurt.
- Opnieuw proberen gebeurt met hetzelfde verzoek na 0,5, 1, 2, 4 en 8 s, plus 0 tot 30% willekeurig, tot 30 s. Daarna toont
  de browser: "We halen je uitslag op zodra je weer verbinding hebt." Het spel blijft dan op slot.
- Na herstel of bij het opstarten: `open_rondes` of `GET /ronde/:id`. Slots spelen vanaf `getoond_stap` verder (de bonus is al
  uitbetaald, en de fout van Draak bestaat zo niet meer). Mines en tafels tonen de toestand van `zicht` en wachten op de speler.
- `gezien` gaat mee in het volgende `ronde`-verzoek (en anders via `navigator.sendBeacon` bij `pagehide`). Dat scheelt een
  verzoek per ronde.
- Afsluittaak (elke minuut, `GET_LOCK('ow_casino_af',0)`): rondes die 24 uur open staan krijgen `motor.afronden`
  (blackjack: alles staat; Mines: uitbetalen wat er staat; hold'em en TCP: passen). Crashrondes worden afgesloten zodra
  `t_start + tijd(knal) + 5 s` voorbij is. Die regels staan in de spelregels (UKGC RTS 10C).

### 3.6 Spellen met verborgen informatie en bonussen in stappen

| Spel | Verzoeken | Toestand op de server (nooit in `zicht` zolang de ronde open is) |
|---|---|---|
| Slots (ook bonus kopen) | 1 `ronde`, alles in één keer, ook de vrije spins | geen (klaar) |
| Bonus met een keuze (kist kiezen) | `ronde` + `actie` per keuze; de inzet staat vast tot het einde | uitkomsten per kist |
| Gok je winst | aparte ronde `spel:'gok'`, `keuze:{ouder}`, inzet = uitbetaling van de ouderronde (alleen de laatste) | geen |
| Mines | `ronde` (bommen getrokken), `actie:'open'` per vakje, `actie:'uit'` | bommen |
| Blackjack, hold'em, TCP | `ronde` (delen), `actie` per beslissing | schoen-cursor, dichte kaarten |
| Hoogvlieger (crash) | `ronde` (+ optioneel automatisch uitstappen bij `doel`), `wacht`, `actie:'uit'` | knalpunt, `t_start` |
| Kraslot, rad, roulette, videopoker | 1 `ronde`; videopoker 2 (houden) | videopoker: de volgende 5 kaarten |

**Crashregel.** `t_start` = servertijd waarop het antwoord vertrekt; `m(t) = e^(0,12·t)`.
Uitstappen: `t = nu − t_start`. Als `t ≥ tijd(knal)`, is de inzet verloren, wat de speler ook beweert. Anders
`x = min(x_gezien, floor(100·m(t))/100)`. Een speler kan dus nooit meer krijgen dan wat hij zag en nooit iets na de knal.
Zonder die eerste regel kan een valsspeler na het `wacht`-bericht nog uitstappen op "knal − 0,01". Het knalpunt gaat pas mee
in het antwoord dat de ronde afsluit. De Mines-animatie (vakje draait om, ±250 ms) loopt al tijdens het verzoek, zodat je de
wachttijd niet ziet. Een vakje laat pas een diamant of bom zien als het antwoord binnen is.

### 3.7 Wat de server bewaart

```sql
CREATE TABLE casino_ronde (
  account_id INT UNSIGNED NOT NULL, ronde_id CHAR(26) NOT NULL, spel VARCHAR(16) NOT NULL, motor SMALLINT NOT NULL,
  zaad_id INT UNSIGNED NOT NULL, nonce INT UNSIGNED NOT NULL, verzoek_hash BINARY(16) NOT NULL,
  inzet BIGINT NOT NULL, inzet_zwart BIGINT NOT NULL DEFAULT 0, uit BIGINT NOT NULL DEFAULT 0, x DECIMAL(12,2) NULL,
  keuze JSON NULL, acties JSON NULL, stap SMALLINT NOT NULL DEFAULT 0, getoond_stap SMALLINT NOT NULL DEFAULT 0,
  toestand JSON NULL,                 -- alleen zolang open (bommen, schoen, knal); bij klaar NULL
  antwoord MEDIUMBLOB NULL,           -- gzip, alleen zolang open of niet getoond; daarna NULL
  status ENUM('open','klaar') NOT NULL, open_slot TINYINT AS (IF(status='open',1,NULL)) STORED,
  saldo_na BIGINT NOT NULL, t DATETIME(3) NOT NULL, klaar_op DATETIME(3) NULL,
  PRIMARY KEY (account_id, ronde_id),                 -- ULID begint met de tijd: per account al op tijd gesorteerd
  UNIQUE KEY u_open (account_id, spel, open_slot),    -- één open ronde per spel
  KEY k_status_t (status, t), KEY k_t (t)             -- afsluittaak; opruimen en RTP per dag
);
CREATE TABLE casino_dag (dag DATE, spel VARCHAR(16), motor SMALLINT, n INT, inzet BIGINT, uit BIGINT, max_x DECIMAL(12,2),
  PRIMARY KEY (dag, spel, motor));
```

- **`casino_ronde` is het grootboek van het casino**, met `saldo_na`. In `grootboek` komt geen regel per ronde. Een nachttaak
  telt per account en dag `bron='casino'` op in `grootboek_dag`, en per spel in `casino_dag`. Die bewaakt de RTP: een melding
  aan beheer als een dag meer dan 4 standaardafwijkingen van de verwachting afwijkt.
- Opruimen: rondes ouder dan 30 dagen worden verwijderd in blokken van 5.000. De laatste 50 per spel per account blijven
  staan (terugkijken, GLI §4.14.3). Onthulde zaden blijven 30 dagen na de laatste ronde staan.
- Schatting: ±300 bytes per rij met indexen. Bij 200.000 rondes per dag is dat ±60 MB per dag en ±1,8 GB voor 30 dagen.
  Als je alle antwoorden zou bewaren, kost het het tienvoudige of meer.

### 3.8 Belasting

| Wat | Gemeten of geschat |
|---|---|
| Motor (Node, `slot.js`) | basisspin 0,08 ms; gekochte bonus 4,7 ms gemiddeld |
| HMAC | 1,5 µs per blok; per ronde 15 tot 375 blokken |
| Antwoord | basisspin 2,5 KB (gzip 0,4 KB); gekochte bonus 72 KB (gzip 6 KB). Gzip aan voor `/api/casino/*` boven 1 KB, en een compacte vorm voor stappen: een rooster als tekst van één teken per vak, `spots` alleen als ze veranderen (verwacht 5 tot 10× kleiner) |
| Piek (schatting) | 150 spelers in het casino × ±0,7 rondes per s = ±100 verzoeken per s. Elk verzoek is één transactie met ±6 opdrachten, 2 tot 5 ms in de database. Dat past ruim binnen één Node-proces en één MySQL |
| Long-poll crash | een `setTimeout` per open vlucht; maximaal 58 s (×1.000). Na een herstart van de server stelt de browser de vraag opnieuw en rekent de server het antwoord uit uit `t_start` en `knal` |

Budget in `tests/prestatie`: `ronde` p95 ≤ 80 ms lokaal (staat al in §9), motor p99 ≤ 10 ms. Een motor die daarboven komt,
gaat naar een `worker_thread`.

### 3.9 Tests (aanvulling op `tests/server`)

Zelfde `ronde_id` 3×: één afschrijving; met andere inzet: 409 `id_anders`; verbinding weg na COMMIT: dezelfde uitslag; twee
rondes van één spel tegelijk: 409 `open_ronde`; zaad wisselen met open Mines: 409; geen antwoord van een open ronde bevat
bommen, kaarten of knalpunt; `stroom` in Node en browser geeft dezelfde 10.000 getallen; elke ronde is na te spelen tot
dezelfde `uit`; crash: uitstappen na de knal met `x_gezien` = knal − 0,01 verliest; `r.int(25)` 10⁶ keer: χ² binnen de grens.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: `S.kkSeed`, `vdSeed`, `zbSeed`, `drSeed`, `S.mines`, `S.coin`, `S.slotRun`, `S.tbRun`, `window.slotPending`
(wordt per ronde `ronde.tegoed`), `seedRng` en `seedHash` als bron van uitkomsten (alleen nog in de simulaties), `tune`
in de bundel, `crypto.getRandomValues` en `Math.random` voor uitslagen, `kkResumeRun` dat totalen vergelijkt, en de
`casinoRound` die pas na de animatie verrekent (munt T5).

**Blijven**: pure synchrone motoren, eerst de uitslag en dan de animatie, het scherm "Seed" (nu met de echte hash, nonce en
onthullen), de geschiedenis per spel (nu op de server, 50 per spel), en de dubbelklikbeveiliging met `busy` in de browser.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Commit en onthul met HMAC per account, of gewoon `crypto.randomInt`?** Advies: HMAC (§3.1-3.2). Dat kost weinig, en
   vooral: elke ronde is daarmee na te spelen, dus hervatten en terugkijken werken zonder alle stappen op te slaan.
   *Risico zonder*: alle stappen bewaren (gigabytes), of hervatten dat na een update stukgaat (zoals nu), en een scherm
   "Seed" dat niets bewijst.
2. **Stappen opnieuw maken in plaats van ze bewaren, met een motorversie per ronde.** Advies: ja, oude versies 30 dagen in
   de repo. *Risico zonder*: `casino_ronde` groeit ±10× sneller, of rondes van voor een balanswijziging zijn niet meer te tonen.
3. **`casino_ronde` als eigen grootboek, niet elke ronde in `grootboek`.** Advies: ja, met `saldo_na` en een nachttelling
   naar `grootboek_dag`. *Risico zonder*: 2 regels per ronde in de tabel waar `bewaar` en de ranglijst op leunen. Dat geeft
   meer slotconflicten en trage samenvattingen.
4. **Crashregel en long-poll** (§3.6). Advies: na de knal altijd verloren, anders `min(x_gezien, m(servertijd))`, en de
   knal via `wacht`. *Risico zonder*: wie het knalbericht leest, stapt achteraf uit, of spelers krijgen minder dan ze zagen
   en vinden het spel oneerlijk.
5. **Regels voor open rondes**: één per spel (`u_open`), het zaad wisselen geblokkeerd zolang er een open is, na 24 uur
   automatisch afronden volgens vaste regels, en de inzet vast tot het einde. Advies: alle vier, en ze vermelden in de
   spelregels. *Risico zonder*: verborgen bommen of kaarten lekken via het onthulde zaad, inzetten blijven hangen, of je kunt
   twee handen tegelijk spelen met één saldo.

**Bezwaar tegen de koers**: geen. Dit is een uitwerking van §2.5 ("het casino krijgt zijn toeval van de server").
