# 02 · Techniek · Specialist database (MySQL voor het spel)

Advies van de database-specialist voor de hoofdontwerper techniek. Gelezen: BRIEF, koers, inventaris 08 (§4, §5), `db.js`,
`server.js`, `admin.js`, `public/js/state.js`, `public/js/market.js`. Concept-ontwerp `02-techniek.md` bestond nog niet.

## 1. Beste praktijk, toegespitst op dit spel

1. **Eén blok spelstand mag blijven, maar smal en met versie.** Het blok (JSON) houdt alles wat de browser uitrekent; wat de
   server beslist (tijd, markt, lidmaatschap, codes, casino, familie) staat in eigen tabellen. Lees- en sorteerwaarden
   (xp, vermogen, rang) in een smalle tabel ernaast, zodat de ranglijst nooit het blok aanraakt.
2. **Optimistische vergrendeling met `rev`** voor opslaan en `SELECT ... FOR UPDATE` op de spelerrij als slot voor elke
   serveractie. Korte transacties, vaste volgorde van sloten, opnieuw proberen bij deadlock (MySQL-handleiding).
3. **Grootboek dat je niet wijzigt**: elke geldbeweging die de server doet is een rij met tegenrekening en een
   idempotentiesleutel; nooit `UPDATE` of `DELETE` op een boeking, correcties zijn nieuwe boekingen (Modern Treasury).
4. **Webhooks idempotent**: unieke sleutel per gebeurtenis, de status altijd zelf ophalen bij de provider (Mollie stuurt
   alleen een id en probeert 26 uur lang opnieuw; Stripe tot 3 dagen, in willekeurige volgorde).
5. **Migraties als genummerde bestanden** in git, met een tabel die bijhoudt wat gedraaid is (Fowler). Draaien in Railway's
   pre-deploy-stap, die de deploy tegenhoudt als een migratie faalt.
6. **Back-ups op drie lagen**: Railway-volumeback-ups, PITR (binlog, 7 dagen) en een eigen dump buiten het volume, want
   "wiping a volume deletes all of its backups". Herstel oefenen vóór de lancering.
7. **Index per vraag**, ranglijst met een samengestelde index en zoekmethode (`WHERE (xp,id) < (?,?)`) in plaats van OFFSET.

Bronnen (allemaal gelezen):
- MySQL 8.4 Reference Manual, *The JSON Data Type*: https://dev.mysql.com/doc/refman/8.4/en/json.html
- MariaDB docs, *JSON* (alias van `LONGTEXT COLLATE utf8mb4_bin` + `CHECK JSON_VALID`): https://mariadb.com/docs/server/reference/data-types/string-data-types/json
- MySQL 8.4, *How to Minimize and Handle Deadlocks*: https://dev.mysql.com/doc/refman/8.4/en/innodb-deadlocks-handling.html
- MySQL 8.4, *mysqldump* (`--single-transaction`): https://dev.mysql.com/doc/refman/8.4/en/mysqldump.html
- Railway, *Backups*: https://docs.railway.com/volumes/backups · *Point-in-Time Recovery*: https://docs.railway.com/volumes/point-in-time-recovery
- Railway, *MySQL*: https://docs.railway.com/databases/mysql · *Pre-deploy command*: https://docs.railway.com/deployments/pre-deploy-command
- Modern Treasury, *How and why homegrown ledgers break*: https://www.moderntreasury.com/journal/how-and-why-homegrown-ledgers-break
- Mollie, *Webhooks*: https://docs.mollie.com/guides/webhooks · Hookdeck, *Stripe webhooks in production*: https://hookdeck.com/webhooks/stripe/guide-duplicates-ordering-retries-timeouts
- Markus Winand, *Use The Index, Luke: Fetch next page*: https://use-the-index-luke.com/sql/partial-results/fetch-next-page
- Martin Fowler, *Evolutionary Database Design*: https://martinfowler.com/articles/evodb.html
- node-mysql2, *Create pool* en broncode `node_modules/mysql2/lib/pool_config.js` (standaarden: limiet 10, idle 60 s, wachtrij onbeperkt)

## 2. Toets van wat er nu is

Goed: overal parameters in SQL (`admin.js:70-80` uit vaste lijsten); `rev` bestaat al; `ON DELETE CASCADE` naar `users`;
beheeracties gelogd (`admin_log`); beheer schrijft met `WHERE rev=?` (`admin.js:128`), dat is optimistische vergrendeling.

Fout of zwak:
- **De pool-instellingen worden genegeerd op Railway.** `db.js:36-38`: als `MYSQL_URL` bestaat gaat de string direct naar
  `createPool`, dus `connectionLimit: 5` geldt nooit; mysql2 neemt 10, onbeperkte wachtrij, `timezone: 'local'`. Oplossing:
  `createPool({ uri: url, ...opties })` (mysql2 ondersteunt `uri`, `lib/create_pool.js`).
- **Opslaan is lezen-dan-schrijven zonder slot** (`server.js:205-229`): twee verzoeken tegelijk lezen dezelfde `rev` en
  schrijven allebei; `rev` wordt in JS opgehoogd. Moet in één transactie met `FOR UPDATE` of `WHERE rev=?`.
- **Twee keer `JSON.parse` van de hele vorige stand per opslag** (`server.js:165, 215`) en de stand tot 2 MB (`:14`).
- **Migraties**: `ALTER TABLE` in een lus met ingeslikte fouten (`db.js:74-81`); geen versie, geen volgorde, geen controle.
- **Geen indexen** op `game_state.xp` en `networth` terwijl ranglijst en beheer erop sorteren (`server.js:253`, `admin.js:60`).
- **`TIMESTAMP`** overal: loopt in MySQL af in 2038 en hangt aan de tijdzone van de sessie. Liever `DATETIME(3)` in UTC.
- **Codes en lidmaatschap** zonder einddatum of geschiedenis (`redemptions`, `users.tier`), en de `vip`-terugval (inv. 4.2).
- `player_flags.count` heet als een functie; `admin_log.id` INT; `redemptions.amount` INT (codes tot 3 mln passen nog).
- Gezondheidscheck zonder database-ping (`server.js:46`), geen `pool.end()` bij `SIGTERM`.

## 3. Aanbevelingen

### 3.1 Uitgangspunten voor het schema
- **MySQL 8.4 LTS** op Railway (nieuwe service, vaste `major.minor`-tag; PITR eist dat). Lokaal draait MariaDB 10.11, dus
  het schema blijft binnen wat beide kunnen: geen functionele of multi-valued indexen, `utf8mb4_unicode_ci` expliciet
  (MariaDB 10.11 kent `utf8mb4_0900_ai_ci` niet), `ON DUPLICATE KEY UPDATE x=VALUES(x)` houden (de MySQL-vorm `AS new`
  werkt niet in MariaDB; `VALUES()` geeft in MySQL alleen een waarschuwing).
- Geld is spelgeld in hele euro's: `BIGINT`, plafond 1e15 (past veilig in een JS-getal). Echt geld in centen: `INT`.
- Tijd: `DATETIME(3)`, altijd UTC (`timezone: 'Z'` in de pool en `SET time_zone='+00:00'` bij verbinden).
- Id's `INT UNSIGNED` voor spelers, `BIGINT UNSIGNED` voor logtabellen.

### 3.2 Het volledige schema (`migrations/001_basis.sql`)

```sql
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE schema_migrations (version INT UNSIGNED PRIMARY KEY, name VARCHAR(100) NOT NULL, checksum CHAR(64) NOT NULL,
  applied_at DATETIME(3) NOT NULL, duration_ms INT UNSIGNED NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- account: alles wat bij de persoon hoort, niet bij het spel
CREATE TABLE users (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, username VARCHAR(20) NOT NULL, display VARCHAR(20) NOT NULL,
  email VARCHAR(254) NULL, email_verified_at DATETIME(3) NULL, password_hash VARCHAR(100) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), age16_at DATETIME(3) NOT NULL, age18_at DATETIME(3) NULL,
  is_admin TINYINT(1) NOT NULL DEFAULT 0, banned_at DATETIME(3) NULL, ban_reason VARCHAR(200) NULL,
  public_profile TINYINT(1) NOT NULL DEFAULT 0,
  tier TINYINT UNSIGNED NOT NULL DEFAULT 0, tier_until DATETIME(3) NULL, -- afgeleid uit subscriptions, nooit met de hand
  UNIQUE KEY u_username (username), UNIQUE KEY u_email (email), CHECK (tier <= 2)) ENGINE=InnoDB;
-- sessies (vervangt game_state.sid): token bevat sid, uitloggen en bans werken meteen
CREATE TABLE sessions (id CHAR(32) PRIMARY KEY, user_id INT UNSIGNED NOT NULL, created_at DATETIME(3) NOT NULL,
  last_seen_at DATETIME(3) NOT NULL, expires_at DATETIME(3) NOT NULL, revoked_at DATETIME(3) NULL, device VARCHAR(60) NULL,
  KEY k_user (user_id, revoked_at), KEY k_exp (expires_at),
  CONSTRAINT fk_ses_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB;
CREATE TABLE email_tokens (token_hash BINARY(32) PRIMARY KEY, user_id INT UNSIGNED NOT NULL,
  purpose ENUM('verify','reset') NOT NULL, expires_at DATETIME(3) NOT NULL, used_at DATETIME(3) NULL, KEY k_user (user_id),
  CONSTRAINT fk_et_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB;
-- families: vaste lijst uit data.js (FAMILIES), gezaaid door de migratie
CREATE TABLE families (id VARCHAR(20) PRIMARY KEY, name VARCHAR(40) NOT NULL, sort TINYINT UNSIGNED NOT NULL) ENGINE=InnoDB;
-- speler: smalle, hete rij voor ranglijst en profiel; de server rekent deze waarden uit bij elke opslag
CREATE TABLE players (user_id INT UNSIGNED PRIMARY KEY, xp BIGINT NOT NULL DEFAULT 0, networth BIGINT NOT NULL DEFAULT 0,
  rank_idx TINYINT UNSIGNED NOT NULL DEFAULT 0, listed TINYINT(1) NOT NULL DEFAULT 1, -- 0 bij ban of testaccount
  active_session CHAR(32) NULL, last_seen_at DATETIME(3) NOT NULL, created_at DATETIME(3) NOT NULL,
  KEY k_xp (listed, xp DESC, user_id), KEY k_net (listed, networth DESC, user_id), KEY k_seen (last_seen_at),
  CONSTRAINT fk_pl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB;
-- spelstand: het blok van de browser, met schemaversie (state_v) en revisie (rev)
CREATE TABLE player_state (user_id INT UNSIGNED PRIMARY KEY, state_v SMALLINT UNSIGNED NOT NULL, rev INT UNSIGNED NOT NULL DEFAULT 0,
  save_seq INT UNSIGNED NOT NULL DEFAULT 0, state JSON NOT NULL, bytes INT UNSIGNED NOT NULL, saved_at DATETIME(3) NOT NULL,
  CONSTRAINT fk_ps_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB;
-- dagelijkse kopie per actieve speler (gzip), 7 dagen; voor "ik ben mijn voortgang kwijt" en na een fout in een update
CREATE TABLE state_snapshots (user_id INT UNSIGNED NOT NULL, taken_on DATE NOT NULL, rev INT UNSIGNED NOT NULL,
  state_v SMALLINT UNSIGNED NOT NULL, gz MEDIUMBLOB NOT NULL, PRIMARY KEY (user_id, taken_on), KEY k_day (taken_on),
  CONSTRAINT fk_ss_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB;
-- grootboek: elke geldbeweging die de server doet; nooit wijzigen, corrigeren = nieuwe boeking
CREATE TABLE ledger (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, user_id INT UNSIGNED NOT NULL,
  op_id CHAR(26) NOT NULL,            -- idempotentiesleutel van de browser (ULID); zelfde verzoek = zelfde boeking
  rev INT UNSIGNED NOT NULL,          -- player_state.rev na deze boeking (nodig voor het samenvoegen, 3.4)
  kind VARCHAR(16) NOT NULL,          -- casino, markt, code, lid, familie, beheer, correctie
  account ENUM('cash','bank') NOT NULL, amount BIGINT NOT NULL, -- + erbij, - eraf
  counter VARCHAR(24) NOT NULL,       -- tegenrekening: huis:casino, markt, bron:code, put:kosten, beheer
  ref_type VARCHAR(16) NULL, ref_id BIGINT UNSIGNED NULL, created_at DATETIME(3) NOT NULL,
  UNIQUE KEY u_op (user_id, op_id), KEY k_user_rev (user_id, rev), KEY k_kind_time (kind, created_at),
  CONSTRAINT fk_led_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB;
-- bronnen en putten van de economie per dag (ook wat de browser verdient, als verschil per opslag)
CREATE TABLE economy_daily (day DATE NOT NULL, source VARCHAR(24) NOT NULL, amount BIGINT NOT NULL DEFAULT 0,
  n INT UNSIGNED NOT NULL DEFAULT 0, PRIMARY KEY (day, source)) ENGINE=InnoDB;
-- markt: één markt voor iedereen, door de server gemaakt
CREATE TABLE instruments (id VARCHAR(12) PRIMARY KEY, kind ENUM('fonds','munt') NOT NULL, name VARCHAR(40) NOT NULL,
  params JSON NOT NULL, active TINYINT(1) NOT NULL DEFAULT 1) ENGINE=InnoDB;
CREATE TABLE price_ticks (instrument_id VARCHAR(12) NOT NULL, t DATETIME NOT NULL, price DECIMAL(20,6) NOT NULL,
  PRIMARY KEY (instrument_id, t), CONSTRAINT fk_pt_ins FOREIGN KEY (instrument_id) REFERENCES instruments(id)) ENGINE=InnoDB;
CREATE TABLE holdings (user_id INT UNSIGNED NOT NULL, instrument_id VARCHAR(12) NOT NULL, qty DECIMAL(24,6) NOT NULL,
  cost BIGINT NOT NULL, updated_at DATETIME(3) NOT NULL, PRIMARY KEY (user_id, instrument_id), CHECK (qty >= 0),
  CONSTRAINT fk_h_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_h_ins FOREIGN KEY (instrument_id) REFERENCES instruments(id)) ENGINE=InnoDB;
CREATE TABLE trades (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, user_id INT UNSIGNED NOT NULL, instrument_id VARCHAR(12) NOT NULL,
  side ENUM('koop','verkoop') NOT NULL, qty DECIMAL(24,6) NOT NULL, price DECIMAL(20,6) NOT NULL, fee BIGINT NOT NULL,
  ledger_id BIGINT UNSIGNED NOT NULL, created_at DATETIME(3) NOT NULL, KEY k_user (user_id, id),
  CONSTRAINT fk_tr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB;
-- casino: toeval van de server; details per ronde 30 dagen bewaren (het geld staat in ledger)
CREATE TABLE casino_rounds (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, user_id INT UNSIGNED NOT NULL, game VARCHAR(20) NOT NULL,
  bet BIGINT NOT NULL, payout BIGINT NOT NULL, result JSON NOT NULL, ledger_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL, KEY k_user (user_id, id), KEY k_time (created_at),
  CONSTRAINT fk_cr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB;
-- families: lidmaatschap en macht per wijk (alles wat spelers delen, dus op de server)
CREATE TABLE family_members (user_id INT UNSIGNED PRIMARY KEY, family_id VARCHAR(20) NOT NULL, eer INT UNSIGNED NOT NULL DEFAULT 0,
  role TINYINT UNSIGNED NOT NULL DEFAULT 0, joined_at DATETIME(3) NOT NULL, KEY k_fam (family_id, eer DESC, user_id),
  CONSTRAINT fk_fm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_fm_fam FOREIGN KEY (family_id) REFERENCES families(id)) ENGINE=InnoDB;
CREATE TABLE family_power (family_id VARCHAR(20) NOT NULL, district VARCHAR(20) NOT NULL, power BIGINT NOT NULL DEFAULT 0,
  updated_at DATETIME(3) NOT NULL, PRIMARY KEY (district, family_id),
  CONSTRAINT fk_fp_fam FOREIGN KEY (family_id) REFERENCES families(id)) ENGINE=InnoDB;
-- lidmaatschap en betalingen (betalingen 7 jaar bewaren, fiscale plicht: user_id wordt NULL bij verwijderen)
CREATE TABLE subscriptions (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, user_id INT UNSIGNED NULL, plan ENUM('vip','highroller') NOT NULL,
  status ENUM('wacht','actief','achterstand','opgezegd','verlopen') NOT NULL, provider VARCHAR(12) NOT NULL,
  provider_customer_id VARCHAR(64) NULL, provider_sub_id VARCHAR(64) NULL, started_at DATETIME(3) NULL,
  period_end DATETIME(3) NULL, cancel_at DATETIME(3) NULL, created_at DATETIME(3) NOT NULL, updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY u_prov (provider, provider_sub_id), KEY k_user (user_id, status), KEY k_end (status, period_end),
  CONSTRAINT fk_sub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL) ENGINE=InnoDB;
CREATE TABLE payments (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, user_id INT UNSIGNED NULL, subscription_id INT UNSIGNED NULL,
  provider VARCHAR(12) NOT NULL, provider_payment_id VARCHAR(64) NOT NULL, amount_cents INT UNSIGNED NOT NULL,
  vat_cents INT UNSIGNED NOT NULL DEFAULT 0, currency CHAR(3) NOT NULL DEFAULT 'EUR',
  status ENUM('open','betaald','mislukt','verlopen','terugbetaald') NOT NULL, method VARCHAR(20) NULL,
  paid_at DATETIME(3) NULL, refunded_cents INT UNSIGNED NOT NULL DEFAULT 0, created_at DATETIME(3) NOT NULL, updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY u_prov (provider, provider_payment_id), KEY k_user (user_id, created_at),
  CONSTRAINT fk_pay_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_pay_sub FOREIGN KEY (subscription_id) REFERENCES subscriptions(id)) ENGINE=InnoDB;
CREATE TABLE webhook_events (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, provider VARCHAR(12) NOT NULL,
  event_key VARCHAR(100) NOT NULL, -- Mollie: <id>:<status na ophalen>, Stripe: evt_…
  received_at DATETIME(3) NOT NULL, processed_at DATETIME(3) NULL, attempts SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  error VARCHAR(300) NULL, UNIQUE KEY u_evt (provider, event_key), KEY k_open (processed_at)) ENGINE=InnoDB;
-- codes: in de database met einddatum en maximum, niet meer vast in server.js
CREATE TABLE codes (code VARCHAR(40) PRIMARY KEY, kind ENUM('geld','vip_dagen','hr_dagen','rang') NOT NULL, amount BIGINT NOT NULL,
  min_rank TINYINT UNSIGNED NOT NULL DEFAULT 0, max_uses INT UNSIGNED NULL, uses INT UNSIGNED NOT NULL DEFAULT 0,
  valid_from DATETIME(3) NULL, valid_until DATETIME(3) NULL, created_by INT UNSIGNED NULL, created_at DATETIME(3) NOT NULL) ENGINE=InnoDB;
CREATE TABLE code_uses (user_id INT UNSIGNED NOT NULL, code VARCHAR(40) NOT NULL, ledger_id BIGINT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL, PRIMARY KEY (user_id, code), KEY k_code (code),
  CONSTRAINT fk_cu_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_cu_code FOREIGN KEY (code) REFERENCES codes(code)) ENGINE=InnoDB;
-- ranglijst per week/maand vastleggen (eindstand blijft zichtbaar, ook na bans of resets)
CREATE TABLE leaderboard_snapshots (period VARCHAR(10) NOT NULL, board ENUM('xp','vermogen','familie') NOT NULL,
  pos SMALLINT UNSIGNED NOT NULL, user_id INT UNSIGNED NULL, family_id VARCHAR(20) NULL, name VARCHAR(20) NOT NULL,
  value BIGINT NOT NULL, PRIMARY KEY (period, board, pos)) ENGINE=InnoDB;
CREATE TABLE player_flags (user_id INT UNSIGNED NOT NULL, kind VARCHAR(30) NOT NULL, detail VARCHAR(300) NULL,
  hits INT UNSIGNED NOT NULL DEFAULT 1, first_at DATETIME(3) NOT NULL, last_at DATETIME(3) NOT NULL,
  resolved TINYINT(1) NOT NULL DEFAULT 0, PRIMARY KEY (user_id, kind), KEY k_open (resolved, last_at),
  CONSTRAINT fk_flag_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB;
CREATE TABLE admin_log (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, admin_id INT UNSIGNED NOT NULL, target_id INT UNSIGNED NULL,
  action VARCHAR(40) NOT NULL, detail VARCHAR(500) NULL, created_at DATETIME(3) NOT NULL,
  KEY k_target (target_id, id), KEY k_time (created_at)) ENGINE=InnoDB;
-- klein sleutel/waarde-blok voor de server (laatste markttik, onderhoudsvlag, seizoen)
CREATE TABLE server_kv (k VARCHAR(40) PRIMARY KEY, v JSON NOT NULL, updated_at DATETIME(3) NOT NULL) ENGINE=InnoDB;
```

(Elke `CREATE TABLE` krijgt in het echte bestand `DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`; hier weggelaten voor
de leesbaarheid. Getest op de lokale MariaDB 10.11 in een tijdelijke database: alle 26 tabellen worden zonder fouten aangemaakt.)

### 3.3 Grootte en tempo van de spelstand
- Plafond **128 KB** per stand (nu 2 MB): `log` en `news` horen niet in het blok (laatste 50 in het geheugen, of een eigen
  tabel als ze bewaard moeten worden). Mikpunt mediaan ≤ 32 KB. `bytes` in `player_state` maakt dat meetbaar.
- Opslaan na een wijziging met 5 s vertraging, hooguit 1 keer per 10 s, plus direct bij tabwissel (`visibilitychange`).
- Waarom het telt: met PITR gaat elke opslag in de binlog, en standaard met voor- én nabeeld. Rekenvoorbeeld: 200 spelers
  tegelijk, 1 opslag per 15 s, 32 KB → 13 opslagen/s × 64 KB ≈ 0,85 MB/s ≈ 70 GB per dag onverpakt. Zet daarom
  `SET PERSIST binlog_row_image='MINIMAL'` (halveert) en meet een week met `SHOW BINARY LOGS`. Wordt het te veel, dan
  stuurt de browser alleen de gewijzigde hoofdsleutels en doet de server `JSON_SET(state,'$.cash',?,'$.xp',?)`; MySQL schrijft
  dat met `binlog_row_value_options=PARTIAL_JSON` als klein verschil weg.

### 3.4 Transacties (bouwbaar)
`db.tx(fn)`: verbinding uit de pool, `BEGIN`, `fn(c)`, `COMMIT`; bij fout 1213 (deadlock) of 1205 (lock wait) tot 3 keer
opnieuw met 20/60/150 ms wachten. Slotvolgorde altijd: `player_state` van de speler (bij twee spelers eerst het laagste id)
→ `holdings`/`family_members` → nooit een rij die alle spelers delen (geen saldo-rij voor het huis; de huisbalans is
`SUM(amount)` per `counter`, per dag in `economy_daily`).

Serveractie (casino-inzet, marktkoop, code), één transactie:
```
SELECT rev, JSON_EXTRACT(state,'$.cash') AS cash FROM player_state WHERE user_id=? FOR UPDATE
bestaat ledger(user_id, op_id)? → geef het eerdere antwoord terug (idempotent)
controleer saldo, reken uitkomst (casino: toeval van de server), rev2 = rev+1
UPDATE player_state SET state=JSON_SET(state,'$.cash',cash+delta), rev=rev2 WHERE user_id=?
INSERT ledger(user_id,op_id,rev2,kind,'cash',delta,counter,…); INSERT casino_rounds/trades …
COMMIT → antwoord {rev: rev2, delta, cash}
```
Opslaan uit de browser `{state, base_rev, seq, sid}`, één transactie:
```
SELECT rev, save_seq FROM player_state WHERE user_id=? FOR UPDATE; sessie actief? anders 409 other_device
seq <= save_seq → 200 {stale:true}           -- oudere opslag van hetzelfde apparaat die later aankomt
base_rev < rev → d = SELECT account, SUM(amount) FROM ledger WHERE user_id=? AND rev>base_rev GROUP BY account
                 state.cash += d.cash; state.bank += d.bank   -- samenvoegen: serverboekingen die de browser nog niet had
                 was er een beheerwijziging na base_rev (admin_log)? → 409 admin_update
grenzen: Δxp, Δvermogen per seconde sinds saved_at tegen de spelconstanten; te veel → 422 en player_flags
UPDATE player_state SET state=?, rev=rev+1, save_seq=?, bytes=?, saved_at=NOW(3); UPDATE players SET xp, networth, rank_idx
INSERT economy_daily ('opslag', Δcash zonder ledger) ON DUPLICATE KEY UPDATE amount=amount+VALUES(amount), n=n+1
```
De browser neemt na elk antwoord `rev` over als nieuwe `base_rev` en telt `delta` zelf bij; zo bestaan klikspel en
serveracties naast elkaar zonder dat een speler 409's ziet.

Lidmaatschap: webhook → `INSERT webhook_events` (dubbel = 200 en klaar) → status ophalen bij de provider → `payments` en
`subscriptions` bijwerken → `users.tier`, `tier_until = period_end + 3 dagen coulance`, alles in één transactie.
Elk uur: `UPDATE users SET tier=0 WHERE tier>0 AND tier_until < NOW()`, en dagelijks vergelijken met de provider.

### 3.5 Indexen en de vragen erbij
| Vraag | Index |
|---|---|
| Top 25 op XP, volgende pagina | `players.k_xp`: `WHERE listed=1 AND (xp,user_id) < (?,?) ORDER BY xp DESC, user_id DESC LIMIT 25` |
| Mijn plaats | `SELECT COUNT(*)+1 FROM players WHERE listed=1 AND xp > ?` (bereik op `k_xp`; prima tot 100.000 spelers) |
| Online (beheer) | `players.k_seen` |
| Samenvoegen bij opslaan | `ledger.k_user_rev` |
| Koersgrafiek | PK `price_ticks (instrument_id, t)` |
| Familieladder | `family_members.k_fam` |
| Verlopen lidmaatschappen | `subscriptions.k_end` |

### 3.6 Migraties met een eigen script
- Map `migrations/`: `001_basis.sql`, `002_…sql` (alleen vooruit), plus `migrations/state/` met JS-functies
  `up[v](state) → state` voor het JSON-blok. `GAME_STATE_V` in de code; bij `GET /api/state` loopt de server de keten van
  `state_v` tot de huidige en schrijft terug. De browser rekent nooit zelf om.
- `scripts/migrate.js` (±80 regels): `GET_LOCK('ow_migrate', 30)` (werkt in MySQL en MariaDB), lees `schema_migrations`,
  controleer de sha256 van al gedraaide bestanden (gewijzigd = stoppen met foutcode), draai nieuwe bestanden op volgorde,
  één statement tegelijk (gesplitst op `;` aan het eind van een regel), rij in `schema_migrations` erna, `RELEASE_LOCK`.
- DDL is in MySQL niet terug te draaien: per bestand bij voorkeur één wijziging; mislukt er een, dan stopt het script en
  repareer je met een nieuw bestand. `ADD COLUMN` als `ALGORITHM=INSTANT` waar het kan.
- Railway: `"deploy": { "preDeployCommand": "node scripts/migrate.js" }` in `railway.json`; faalt de migratie, dan gaat de
  deploy niet door. Tijdens een deploy draaien oude en nieuwe code even samen: eerst uitbreiden (nieuwe kolom met
  standaard), pas in een volgende release oude kolommen weghalen.
- `npm run migrate:status` laat zien wat gedraaid is; `db.js` start niet als er migraties openstaan (`/api/health` 503).

### 3.7 Back-ups en herstel op Railway
1. **Volumeback-ups** aan: dagelijks (6 dagen), wekelijks (27), maandelijks (89). Bij een Pro-plan staan ze standaard aan.
2. **PITR** aan (binlog-archief 7 dagen, herstel per seconde naar een nieuwe service, ongeveer 1 minuut achter).
3. **Eigen dump buiten het volume**, elke nacht 04:17 via een Railway-cronservice: `mysqldump --single-transaction
   --routines --events --hex-blob | gzip` naar een bucket, 30 dagen bewaren. Want het wissen van een volume wist ook de
   volumeback-ups.
4. **Herstel oefenen** vóór de lancering en daarna elk kwartaal: PITR naar een nieuwe service, `migrate:status`, een
   steekproef van 10 spelers laden, tijd noteren. Doel: binnen 30 minuten terug, hooguit 1 minuut verlies.
5. Spelerhulp: `state_snapshots` (7 dagen) zet één speler terug zonder de hele database aan te raken.

### 3.8 Verbindingspool (`db.js`)
`createPool({ uri, connectionLimit: 10, maxIdle: 4, idleTimeout: 60000, queueLimit: 200, waitForConnections: true,
enableKeepAlive: true, keepAliveInitialDelay: 10000, connectTimeout: 10000, timezone: 'Z', supportBigNumbers: true,
charset: 'utf8mb4_unicode_ci' })`. Tien is ruim voor één Node-proces (MySQL staat 151 verbindingen toe). Volle wachtrij →
503 "Even druk" in plaats van eindeloos wachten. Langzame query's (> 200 ms) loggen met de route. Bij `SIGTERM`:
`server.close()`, lopende transacties afmaken, `pool.end()`. `/api/health` doet `SELECT 1` en geeft 503 zonder database.

### 3.9 Opruimen (dagelijkse taak in de server, in stukken van 5.000 rijen)
`casino_rounds` > 30 dagen, `state_snapshots` > 7 dagen, `price_ticks` > 30 dagen behalve het hele uur, `sessions` verlopen
> 7 dagen, `email_tokens` verlopen, `webhook_events` verwerkt > 90 dagen, `ledger` > 365 dagen (de dagtotalen blijven).

## 4. Wat eruit kan en wat moet blijven
- **Eruit**: de `ALTER TABLE`-lus, `game_state.sid`, `day` en `rankname` als vrije tekst, `redemptions` (wordt `code_uses`),
  `users.tier = NULL`-terugval op de code `vip`, `CODES`/`RANK_CODES` als vaste lijst in `server.js`, de 2 MB-grens,
  `checkJump` die twee keer het hele blok parset.
- **Blijven**: één JSON-blok voor wat de browser rekent, `rev`, `player_flags` en `admin_log` (met `DATETIME(3)`),
  parameters in alle SQL, `ON DELETE CASCADE` naar het account.
- **Reset bij de lancering**: nieuwe MySQL-service (8.4), `001_basis.sql`, nieuw `JWT_SECRET`. Van de oude database eerst
  één dump maken en die 90 dagen offline bewaren; daarna weggooien (AVG).

## 5. Vijf beslispunten
1. **Geld in het blok met grootboek en samenvoegen (3.4), of saldo's volledig op de server.** Advies: in het blok, met
   ledger voor alles wat de server doet. Risico als we het niet doen: elke serveractie botst met opslaan (409's) of de
   browser kan casino- en marktwinst gewoon wegschrijven of verdubbelen.
2. **MySQL 8.4 LTS als nieuwe Railway-service.** Advies: ja, met vaste tag, en het schema binnen wat MariaDB 10.11 ook kan.
   Risico: lokaal werkt iets dat in productie faalt (of andersom), of een stille upgrade naar een nieuwe hoofdversie.
3. **Back-ups op drie lagen plus een geoefend herstel vóór de lancering.** Advies: alle drie, en de oefening is een
   voorwaarde voor live. Risico: met alleen volumeback-ups tot 24 uur voortgang van iedereen kwijt, of alles bij een gewist
   volume; met betalende leden is dat ook een juridisch probleem.
4. **Spelstand begrenzen op 128 KB en opslaan hooguit elke 10 s.** Advies: ja, `log`/`news` uit het blok. Risico: binlog
   en PITR-opslag lopen op tot tientallen GB per dag, opslaan wordt traag en de kosten stijgen met elke speler.
5. **Migraties in de pre-deploy-stap met een eigen script en checksums.** Advies: ja, plus `state_v`-migraties op de
   server. Risico: een half gemigreerde database na een mislukte deploy, of oude standen die de nieuwe code breken.
