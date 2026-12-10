-- Onderwereld: volledig schema, migratie 001 (M0-03).
-- Basis: docs/revamp/ontwerp/02-techniek-schema.sql versie 2, met de besluiten uit 09-dwars.md die het bouwplan noemt:
--   D22 spelgeld in hele centen (BIGINT), plafond 1e17 cent;  D23 rekening `fiches` weg;
--   D25 accounts.geboren DATE (dag 1) in plaats van leeftijd_ok_op en volwassen_ok_op;
--   D26 herstel_hash, ranglijst_uit, straatnaam, straatnaam_sleutel, proef_gebruikt en de tabellen van 08
--       (berichten, meldingen_speler, hulp_zoek, hulp_stem, site_teller, site_registratie);
--   D27 sessiesoort 'verhaal';  D28 plannen vip_maand_los, hr_maand_los, vip_jaar_los, hr_jaar_los, vip_maand, hr_maand;
--   D71 casino volgens 07 §4.6 (kleur per ronde, casino_speler, casino_speler_dag, casino_week);
--   D105 twee namen: gebruikersnaam (naam, alleen inloggen) en straatnaam (zichtbaar).
-- Een gedraaide migratie verander je nooit (server/db/migreer.js controleert de sha256); wijzigen = nieuw bestand.
-- Getest op MariaDB 10.11; binnen wat MySQL 8.4 LTS ook kan
-- (geen functionele indexen, geen utf8mb4_0900_*, geen "AS new" bij ON DUPLICATE KEY).
-- Spelgeld BIGINT in hele centen (plafond 1e17), echt geld INT in centen, koersen DECIMAL(20,4), tijd DATETIME(3) in UTC.
-- Migraties 002 (verhaal, M0-05) en 010 tot 089 (families, dagdoelen, contracten, dealen, stad ...) volgen met dezelfde regels.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- beheer van het schema
CREATE TABLE schema_versie (
  versie INT UNSIGNED PRIMARY KEY, naam VARCHAR(100) NOT NULL, controlesom CHAR(64) NOT NULL,
  toegepast_op DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), duur_ms INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE server_kv (                                -- laatste run per taak, onderhoudsvlag, markttik
  k VARCHAR(40) PRIMARY KEY, v JSON NOT NULL, bijgewerkt_op DATETIME(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- account en inloggen
CREATE TABLE accounts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  naam VARCHAR(20) NOT NULL, naam_klein VARCHAR(20) NOT NULL,   -- gebruikersnaam: alleen inloggen en herstellen, nooit zichtbaar (D105)
  straatnaam VARCHAR(16) NOT NULL,                      -- naam in het spel, op de ranglijst en in profieladressen (06 §5.5)
  straatnaam_sleutel VARCHAR(24) NOT NULL,              -- genormaliseerde straatnaam, uniek
  ww_hash VARCHAR(160) NOT NULL,                        -- scrypt$N$r$p$zout$hash
  herstel_hash BINARY(32) NULL,                         -- HMAC-SHA256(OW_GEHEIM, herstelcode) (08 §8)
  email VARCHAR(254) NULL, email_ok_op DATETIME(3) NULL, mail_lid TINYINT NOT NULL DEFAULT 0,
  geboren DATE NOT NULL,                                -- maand en jaar, dag 1; 16+ en 18+ rekent de server hieruit (D25)
  geboren_op DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),   -- wanneer ingevuld; correctie alleen via hulp
  voorwaarden_versie SMALLINT UNSIGNED NOT NULL,
  rol ENUM('speler','beheer','eigenaar') NOT NULL DEFAULT 'speler',
  totp_geheim VARBINARY(96) NULL,                       -- AES-256-GCM met OW_SLEUTEL; verplicht voor beheer en eigenaar
  status ENUM('actief','verbannen','verwijderd') NOT NULL DEFAULT 'actief', ban_reden VARCHAR(200) NULL,
  verdacht TINYINT NOT NULL DEFAULT 0, verdacht_op DATETIME(3) NULL,
  tier TINYINT UNSIGNED NOT NULL DEFAULT 0, tier_tot DATETIME(3) NULL,    -- afgeleid uit lid_periode
  apparaat CHAR(24) NULL,                               -- actief apparaat; elke schrijfroute controleert dit
  profiel_publiek TINYINT NOT NULL DEFAULT 0,
  ranglijst_uit TINYINT NOT NULL DEFAULT 0,             -- speler kiest: niet op de ranglijst
  proef_gebruikt TINYINT NOT NULL DEFAULT 0,            -- proefweek High roller: één keer per account
  gemaakt_op DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), gezien_op DATETIME(3) NULL,
  UNIQUE KEY u_naam (naam_klein), UNIQUE KEY u_straatnaam (straatnaam_sleutel), UNIQUE KEY u_email (email),
  KEY k_status (status, verdacht),
  CONSTRAINT c_tier CHECK (tier <= 2),
  CONSTRAINT c_geboren CHECK (DAYOFMONTH(geboren) = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sessies (
  id BINARY(32) PRIMARY KEY,                            -- sha256 van het cookietoken
  account_id INT UNSIGNED NOT NULL,
  soort ENUM('spel','beheer','verhaal') NOT NULL,       -- verhaal: sleutel voor localStorage.ow_token, 30 dagen (D27)
  gemaakt_op DATETIME(3) NOT NULL, verloopt_op DATETIME(3) NOT NULL, gezien_op DATETIME(3) NOT NULL,
  bevestigd_tot DATETIME(3) NULL,                       -- beheer: opnieuw wachtwoord en TOTP, 15 minuten geldig
  ip_hash BINARY(16) NULL, apparaat VARCHAR(60) NULL,
  KEY k_account (account_id, soort), KEY k_verloopt (verloopt_op),
  CONSTRAINT fk_sessie_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inlog_fouten (                             -- naam, en naam+ip-hash; overleeft een herstart
  sleutel VARCHAR(80) PRIMARY KEY, aantal INT UNSIGNED NOT NULL, sinds DATETIME(3) NOT NULL, dicht_tot DATETIME(3) NULL,
  KEY k_sinds (sinds)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE email_tokens (
  id BINARY(32) PRIMARY KEY, account_id INT UNSIGNED NOT NULL, doel ENUM('bevestig','herstel','wijzig') NOT NULL,
  nieuw_email VARCHAR(254) NULL, verloopt_op DATETIME(3) NOT NULL, gebruikt_op DATETIME(3) NULL,
  KEY k_account (account_id), KEY k_verloopt (verloopt_op),
  CONSTRAINT fk_et_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- stand van de browser (zonder waarde)
CREATE TABLE spelstand (
  account_id INT UNSIGNED PRIMARY KEY, versie SMALLINT UNSIGNED NOT NULL, stand MEDIUMTEXT NOT NULL,
  bytes INT UNSIGNED NOT NULL, rev INT UNSIGNED NOT NULL DEFAULT 0, bijgewerkt_op DATETIME(3) NOT NULL,
  CONSTRAINT fk_ss_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT c_ss_bytes CHECK (bytes <= 65536)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE spelstand_kopie (                          -- dagkopie per actieve speler, 7 dagen; hulp en terugdraaien
  account_id INT UNSIGNED NOT NULL, dag DATE NOT NULL, rev INT UNSIGNED NOT NULL, versie SMALLINT UNSIGNED NOT NULL,
  gz MEDIUMBLOB NOT NULL, PRIMARY KEY (account_id, dag), KEY k_dag (dag),
  CONSTRAINT fk_ssk_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE verhaal_stand (                            -- bevroren verhaal: oude vorm, eigen geld (G.story.geld)
  account_id INT UNSIGNED PRIMARY KEY, stand MEDIUMTEXT NOT NULL, rev INT UNSIGNED NOT NULL DEFAULT 0,
  sid VARCHAR(40) NULL, bijgewerkt_op DATETIME(3) NOT NULL,
  CONSTRAINT fk_vs_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- geld en xp (server is de baas; bedragen in hele centen, D22)
CREATE TABLE tegoed (                                   -- één rij per speler; FOR UPDATE is het slot van elke actie
  account_id INT UNSIGNED PRIMARY KEY,
  zwart BIGINT NOT NULL DEFAULT 0,                      -- contant zwart in je zak
  kluis BIGINT NOT NULL DEFAULT 0,                      -- zwart in de kluis thuis
  bank BIGINT NOT NULL DEFAULT 0,                       -- wit op de bank (geen rekening fiches meer, D23)
  xp BIGINT NOT NULL DEFAULT 0,
  vermogen BIGINT NOT NULL DEFAULT 0,                   -- door de ranglijsttaak berekend
  rang TINYINT UNSIGNED NOT NULL DEFAULT 0,
  zichtbaar TINYINT NOT NULL DEFAULT 1,                 -- 0 bij ban, verdacht of testaccount
  bijgewerkt_op DATETIME(3) NOT NULL,
  KEY k_xp (zichtbaar, xp, account_id), KEY k_vermogen (zichtbaar, vermogen, account_id),
  CONSTRAINT fk_teg_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT c_teg_plus CHECK (zwart >= 0 AND kluis >= 0 AND bank >= 0 AND xp >= 0),
  CONSTRAINT c_teg_max CHECK (zwart <= 100000000000000000 AND kluis <= 100000000000000000
                              AND bank <= 100000000000000000)          -- plafond 1e17 cent (D22)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE grootboek (                                -- nooit UPDATE of DELETE binnen 90 dagen; corrigeren = nieuwe regel
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL, t DATETIME(3) NOT NULL,
  munt ENUM('zwart','kluis','bank','xp') NOT NULL, bedrag BIGINT NOT NULL, saldo_na BIGINT NOT NULL,   -- centen (xp in punten)
  soort VARCHAR(24) NOT NULL,                           -- vaste lijst in gedeeld/bronnen.js (klus, borg, rente, ...)
  ref VARCHAR(40) NULL, opdracht CHAR(26) NULL,          -- sleutel van het verzoek dat dit boekte
  herkomst ENUM('speler','server','beheer') NOT NULL, detail JSON NULL,
  KEY k_account_t (account_id, t), KEY k_soort_t (soort, t), KEY k_opdracht (account_id, opdracht),
  CONSTRAINT fk_gb_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE grootboek_dag (                            -- dagtotalen: na 90 dagen, weekranglijst, casino per nacht
  account_id INT UNSIGNED NOT NULL, dag DATE NOT NULL, munt VARCHAR(6) NOT NULL, soort VARCHAR(24) NOT NULL,
  som BIGINT NOT NULL, aantal INT UNSIGNED NOT NULL,
  PRIMARY KEY (account_id, dag, munt, soort), KEY k_dag (dag, soort)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE opdracht (                                 -- idempotentie van elke boekende POST, 72 uur bewaard
  account_id INT UNSIGNED NOT NULL, sleutel CHAR(26) NOT NULL,   -- ULID van de browser
  route VARCHAR(32) NOT NULL, verzoek_hash BINARY(16) NOT NULL,
  status ENUM('bezig','klaar') NOT NULL, antwoord MEDIUMBLOB NULL, t DATETIME(3) NOT NULL,
  PRIMARY KEY (account_id, sleutel), KEY k_t (t),
  CONSTRAINT fk_op_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- bronnen, tijd en justitie (server)
CREATE TABLE bron (                                     -- waarde w op tijdstip t; actueel = R.energieNu(...)
  account_id INT UNSIGNED PRIMARY KEY,
  energie_w DOUBLE NOT NULL, energie_t DATETIME(3) NOT NULL,
  hp_w DOUBLE NOT NULL, hp_t DATETIME(3) NOT NULL,
  hitte_w DOUBLE NOT NULL, hitte_t DATETIME(3) NOT NULL,
  CONSTRAINT fk_bron_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE wacht (                                    -- alle wachttijden als eindtijd: 'klus:zakken', 'reis', ...
  account_id INT UNSIGNED NOT NULL, sleutel VARCHAR(40) NOT NULL, tot DATETIME(3) NOT NULL,
  PRIMARY KEY (account_id, sleutel), KEY k_tot (tot),
  CONSTRAINT fk_wacht_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE justitie (
  account_id INT UNSIGNED PRIMARY KEY,
  cel_tot DATETIME(3) NULL, cel_sinds DATETIME(3) NULL, cel_reden VARCHAR(40) NULL, borg BIGINT NOT NULL DEFAULT 0,
  ziekenhuis_tot DATETIME(3) NULL, fiod INT NOT NULL DEFAULT 0, aangiftes JSON NULL,
  bijgewerkt_op DATETIME(3) NOT NULL,
  CONSTRAINT fk_jus_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vaardigheid (                              -- training (8 vaardigheden) en vakmanschap per misdaadsoort
  account_id INT UNSIGNED NOT NULL, soort ENUM('training','vak') NOT NULL, sleutel VARCHAR(16) NOT NULL,
  niveau SMALLINT UNSIGNED NOT NULL DEFAULT 0, punten INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, soort, sleutel),
  CONSTRAINT fk_vd_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE klus_ticket (                              -- elke actie met een minigame: start en einde (advies 05)
  id CHAR(26) PRIMARY KEY, account_id INT UNSIGNED NOT NULL,
  soort ENUM('klus','huurmoord','dealen','missie','ontsnap','training','familie') NOT NULL, ref VARCHAR(32) NOT NULL,
  bron ENUM('klik','stad') NOT NULL, spel VARCHAR(24) NULL, motor SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  zaad INT UNSIGNED NOT NULL, start_op DATETIME(3) NOT NULL,
  status ENUM('open','klaar','verlopen') NOT NULL,
  open_slot TINYINT AS (IF(status = 'open', 1, NULL)) STORED,
  s DECIMAL(4,3) NULL, duur_ms INT UNSIGNED NULL, invoer MEDIUMBLOB NULL,   -- invoer (gzip) 7 dagen, voor naspelen later
  uitslag JSON NULL, klaar_op DATETIME(3) NULL,
  UNIQUE KEY u_open (account_id, open_slot), KEY k_status (status, start_op), KEY k_account (account_id, start_op),
  CONSTRAINT fk_kt_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT c_kt_s CHECK (s IS NULL OR (s >= 0 AND s <= 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- bezit en bank
CREATE TABLE bezit (                                    -- alles wat je hebt: zaken, panden, auto's, uitrusting, kleding
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL,
  soort ENUM('zaak','pand','auto','woning','uitrusting','kleding','spul') NOT NULL, ref VARCHAR(32) NOT NULL,
  aantal INT UNSIGNED NOT NULL DEFAULT 1, niveau SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  inleg BIGINT NOT NULL DEFAULT 0, zwart_deel BIGINT NOT NULL DEFAULT 0,
  sinds DATETIME(3) NOT NULL, kas_sinds DATETIME(3) NULL, data JSON NULL,
  KEY k_account (account_id, soort, ref),
  CONSTRAINT fk_bz_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE deposito (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL,
  bedrag BIGINT NOT NULL, rente_bp INT NOT NULL, start_op DATETIME(3) NOT NULL, eind_op DATETIME(3) NOT NULL,
  verlengen TINYINT NOT NULL DEFAULT 0, status ENUM('loopt','uitbetaald','opgezegd') NOT NULL DEFAULT 'loopt',
  KEY k_account (account_id, status), KEY k_eind (status, eind_op),
  CONSTRAINT fk_dep_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lening (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL, soort ENUM('bank','woeker') NOT NULL,
  hoofdsom BIGINT NOT NULL, open_bedrag BIGINT NOT NULL, rente_bp INT NOT NULL,
  start_op DATETIME(3) NOT NULL, eind_op DATETIME(3) NOT NULL, status ENUM('open','afgelost','achterstand') NOT NULL,
  KEY k_account (account_id, status), KEY k_eind (status, eind_op),
  CONSTRAINT fk_len_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE witwas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL, route VARCHAR(16) NOT NULL,
  bedrag BIGINT NOT NULL, kosten BIGINT NOT NULL, uit BIGINT NOT NULL DEFAULT 0,
  start_op DATETIME(3) NOT NULL, klaar_op DATETIME(3) NOT NULL,
  status ENUM('loopt','gelukt','mislukt') NOT NULL DEFAULT 'loopt',
  KEY k_account (account_id, status), KEY k_klaar (status, klaar_op),
  CONSTRAINT fk_ww_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT c_ww CHECK (uit <= bedrag)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- markt (één markt voor iedereen)
CREATE TABLE markt_fonds (
  id VARCHAR(12) PRIMARY KEY, naam VARCHAR(60) NOT NULL,
  soort ENUM('aandeel','munt','memecoin','vastgoed','auto','index') NOT NULL, sector VARCHAR(16) NULL,
  params JSON NOT NULL,                                 -- geheim: nooit naar de browser (ook einde van een memecoin)
  actief TINYINT NOT NULL DEFAULT 1, gestart_op DATETIME(3) NOT NULL, gesloten_op DATETIME(3) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE markt_staat (                              -- geheime toestand van het model per fonds (f, d, v, regime)
  fonds_id VARCHAR(12) PRIMARY KEY, staat JSON NOT NULL, prijs DECIMAL(20,4) NOT NULL, t DATETIME(3) NOT NULL,
  CONSTRAINT fk_ms_fonds FOREIGN KEY (fonds_id) REFERENCES markt_fonds(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE markt_koers (                              -- 1m: 48 uur, 15m: 30 dagen, 1d: altijd
  fonds_id VARCHAR(12) NOT NULL, res ENUM('1m','15m','1d') NOT NULL, t DATETIME NOT NULL, prijs DECIMAL(20,4) NOT NULL,
  PRIMARY KEY (fonds_id, res, t), KEY k_res_t (res, t),
  CONSTRAINT fk_mk_fonds FOREIGN KEY (fonds_id) REFERENCES markt_fonds(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE markt_nieuws (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, fonds_id VARCHAR(12) NULL, sector VARCHAR(16) NULL,
  kop VARCHAR(160) NOT NULL, schok_bp INT NOT NULL, soort ENUM('feit','gerucht') NOT NULL DEFAULT 'feit',
  bron ENUM('taak','beheer','spelers') NOT NULL, vast_op DATETIME(3) NOT NULL, zichtbaar_op DATETIME(3) NOT NULL,
  uitsmeren_min SMALLINT UNSIGNED NOT NULL DEFAULT 30, toegepast TINYINT NOT NULL DEFAULT 0,
  KEY k_open (toegepast, zichtbaar_op), KEY k_zichtbaar (zichtbaar_op)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE markt_positie (
  account_id INT UNSIGNED NOT NULL, fonds_id VARCHAR(12) NOT NULL, aantal DECIMAL(28,8) NOT NULL,
  kostprijs BIGINT NOT NULL, bijgewerkt_op DATETIME(3) NOT NULL,
  PRIMARY KEY (account_id, fonds_id), KEY k_fonds (fonds_id),
  CONSTRAINT fk_mp_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT fk_mp_fonds FOREIGN KEY (fonds_id) REFERENCES markt_fonds(id),
  CONSTRAINT c_mp CHECK (aantal >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE markt_handel (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL, fonds_id VARCHAR(12) NOT NULL,
  kant ENUM('koop','verkoop') NOT NULL, aantal DECIMAL(28,8) NOT NULL, prijs DECIMAL(20,4) NOT NULL,
  kosten BIGINT NOT NULL, opdracht CHAR(26) NOT NULL, t DATETIME(3) NOT NULL,
  KEY k_account (account_id, t), KEY k_fonds_t (fonds_id, t),
  CONSTRAINT fk_mh_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- casino (advies 06, met 07 §4.6 volgens D71)
CREATE TABLE casino_zaad (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL,
  server_zaad VARBINARY(96) NOT NULL,                   -- AES-256-GCM met OW_CASINO_SLEUTEL
  zaad_hash CHAR(64) NOT NULL, klant_zaad VARCHAR(32) NOT NULL, nonce INT UNSIGNED NOT NULL DEFAULT 0,
  soort ENUM('volgend','actief','onthuld') NOT NULL,    -- 07 §4.6
  actief TINYINT AS (IF(soort = 'actief', 1, NULL)) STORED,     -- hooguit één actief zaad per account
  volgend TINYINT AS (IF(soort = 'volgend', 1, NULL)) STORED,   -- hooguit één volgend zaad per account
  onthuld CHAR(64) NULL,                                -- het zaad zelf, pas na wisselen
  gemaakt_op DATETIME(3) NOT NULL, onthuld_op DATETIME(3) NULL,
  UNIQUE KEY u_actief (account_id, actief), UNIQUE KEY u_volgend (account_id, volgend), KEY k_onthuld (onthuld_op),
  CONSTRAINT fk_cz_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Het grootboek van het casino, geen regel in grootboek. Kleur per ronde: zwart erin is zwart eruit, wit (bank) erin is wit
-- eruit. Afstemming per account en kleur: tegoed = som grootboek + som (uit - inzet), tot op de cent. Bedragen in centen.
CREATE TABLE casino_ronde (
  account_id INT UNSIGNED NOT NULL, ronde_id CHAR(26) NOT NULL, spel VARCHAR(16) NOT NULL,
  motor SMALLINT UNSIGNED NOT NULL, zaad_id INT UNSIGNED NOT NULL, nonce INT UNSIGNED NOT NULL,
  verzoek_hash BINARY(16) NOT NULL,
  soort ENUM('gewoon','gratis','toernooi') NOT NULL DEFAULT 'gewoon',
  inzet BIGINT NOT NULL, inzet_wit BIGINT NOT NULL DEFAULT 0, inzet_zwart BIGINT NOT NULL DEFAULT 0,
  uit BIGINT NOT NULL DEFAULT 0, uit_wit BIGINT NOT NULL DEFAULT 0, uit_zwart BIGINT NOT NULL DEFAULT 0,
  x DECIMAL(12,2) NULL,
  keuze JSON NULL, acties JSON NULL, stap SMALLINT UNSIGNED NOT NULL DEFAULT 0, getoond_stap SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  toestand JSON NULL,                                   -- alleen zolang open (bommen, schoen, knal)
  antwoord MEDIUMBLOB NULL,                             -- gzip, alleen zolang open of niet getoond
  status ENUM('open','klaar') NOT NULL,
  open_slot TINYINT AS (IF(status = 'open', 1, NULL)) STORED,
  saldo_wit_na BIGINT NOT NULL, saldo_zwart_na BIGINT NOT NULL, t DATETIME(3) NOT NULL, klaar_op DATETIME(3) NULL,
  PRIMARY KEY (account_id, ronde_id),
  UNIQUE KEY u_open (account_id, spel, open_slot),
  UNIQUE KEY u_zaad_nonce (zaad_id, nonce),
  KEY k_status_t (status, t), KEY k_t (t),
  CONSTRAINT fk_cr_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT c_cr CHECK (inzet >= 0 AND inzet_wit >= 0 AND inzet_zwart >= 0 AND uit_wit >= 0 AND uit_zwart >= 0
                         AND inzet_wit + inzet_zwart = inzet AND uit_wit + uit_zwart = uit),
  CONSTRAINT c_cr_gratis CHECK (inzet > 0 OR soort IN ('gratis','toernooi'))   -- inzet 0 alleen bij gratis en toernooi
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE casino_speler (                            -- verantwoord spelen, kaart en voorkeuren (07 §4.6)
  account_id INT UNSIGNED PRIMARY KEY,
  bevestigd_op DATETIME(3) NULL,                        -- uitleg en 18+ bevestigd
  pauze_tot DATETIME(3) NULL, uit_sinds DATETIME(3) NULL,   -- pauze; casino voor altijd uit
  limieten JSON NULL, limieten_vanaf JSON NULL,         -- eigen grenzen; ruimer gaat pas na 24 uur in
  punten INT UNSIGNED NOT NULL DEFAULT 0, kaart TINYINT UNSIGNED NOT NULL DEFAULT 0,
  favorieten JSON NULL, voorkeur JSON NULL,             -- snelheid, Spiekbriefje, geluid
  stempels TINYINT UNSIGNED NOT NULL DEFAULT 0, rad_dag DATE NULL,
  CONSTRAINT fk_cs_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE casino_speler_dag (                        -- per speler per speldag (05:00 Amsterdam), centen
  account_id INT UNSIGNED NOT NULL, dag DATE NOT NULL,
  ingezet_wit BIGINT NOT NULL DEFAULT 0, ingezet_zwart BIGINT NOT NULL DEFAULT 0,
  uit_wit BIGINT NOT NULL DEFAULT 0, uit_zwart BIGINT NOT NULL DEFAULT 0,
  verwacht_verlies BIGINT NOT NULL DEFAULT 0, punten INT UNSIGNED NOT NULL DEFAULT 0,
  rondes INT UNSIGNED NOT NULL DEFAULT 0, speeltijd_s INT UNSIGNED NOT NULL DEFAULT 0,
  gratis_uit BIGINT NOT NULL DEFAULT 0, uitdagingen JSON NULL,
  PRIMARY KEY (account_id, dag), KEY k_dag (dag),
  CONSTRAINT fk_csd_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE casino_week (                              -- weektoernooi: één score per speler per week
  week DATE NOT NULL,                                   -- maandag van de week (05:00 Amsterdam)
  spel VARCHAR(16) NOT NULL, account_id INT UNSIGNED NOT NULL,
  score BIGINT NOT NULL DEFAULT 0, rondes SMALLINT UNSIGNED NOT NULL DEFAULT 0, t DATETIME(3) NOT NULL,
  PRIMARY KEY (week, account_id), KEY k_week_score (week, spel, score),
  CONSTRAINT fk_cw_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE casino_dag (                               -- RTP-bewaking per spel en motorversie
  dag DATE NOT NULL, spel VARCHAR(16) NOT NULL, motor SMALLINT UNSIGNED NOT NULL,
  n INT UNSIGNED NOT NULL, inzet BIGINT NOT NULL, uit BIGINT NOT NULL, max_x DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (dag, spel, motor)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- minigames (samengevat, geen ruwe drukken)
CREATE TABLE mg_dag (
  dag DATE NOT NULL, spel VARCHAR(24) NOT NULL, bron ENUM('toets','tik','muis') NOT NULL,
  n INT UNSIGNED NOT NULL, fout_som DOUBLE NOT NULL, fout_kw DOUBLE NOT NULL, fps_som DOUBLE NOT NULL,
  correctie_som DOUBLE NOT NULL, PRIMARY KEY (dag, spel, bron)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- codes
CREATE TABLE codes (                                    -- promocodes voor iedereen: geld <= 1000, lid <= 7 dagen, spul
  code VARCHAR(40) PRIMARY KEY, soort ENUM('geld','lid','spul') NOT NULL, waarde JSON NOT NULL,
  max_totaal INT UNSIGNED NULL, gebruikt INT UNSIGNED NOT NULL DEFAULT 0, min_xp BIGINT NOT NULL DEFAULT 0,
  van DATETIME(3) NULL, tot DATETIME(3) NULL, actief TINYINT NOT NULL DEFAULT 1, door INT UNSIGNED NOT NULL,
  gemaakt_op DATETIME(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE code_gebruik (
  account_id INT UNSIGNED NOT NULL, code VARCHAR(40) NOT NULL, t DATETIME(3) NOT NULL,
  PRIMARY KEY (account_id, code), KEY k_code (code),
  CONSTRAINT fk_cg_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT fk_cg_code FOREIGN KEY (code) REFERENCES codes(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE cadeaucodes (                              -- uniek en eenmalig, alleen de HMAC staat hier
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, hash BINARY(32) NOT NULL, begin CHAR(4) NOT NULL,
  partij VARCHAR(40) NOT NULL, tier TINYINT UNSIGNED NOT NULL, dagen SMALLINT UNSIGNED NOT NULL,
  geldig_tot DATETIME(3) NULL, betaling_id INT UNSIGNED NULL, gemaakt_door INT UNSIGNED NULL,
  gebruikt_door INT UNSIGNED NULL, gebruikt_op DATETIME(3) NULL, geblokkeerd TINYINT NOT NULL DEFAULT 0,
  UNIQUE KEY u_hash (hash), KEY k_partij (partij), KEY k_gebruikt (gebruikt_door)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- lidmaatschap en betalen (advies 07)
CREATE TABLE plannen (                                  -- D28: vip_maand_los, hr_maand_los, vip_jaar_los, hr_jaar_los (fase 1),
                                                        -- vip_maand, hr_maand (abonnement, fase 2); geen 3 maanden. Rijen: migratie 060
  id VARCHAR(16) PRIMARY KEY, tier TINYINT UNSIGNED NOT NULL, maanden TINYINT UNSIGNED NOT NULL,
  soort ENUM('abonnement','los') NOT NULL, prijs_cent INT UNSIGNED NOT NULL, actief TINYINT NOT NULL DEFAULT 1,
  gewijzigd_op DATETIME(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE abonnementen (                             -- fase 2; wij plannen de incasso (incasso_op)
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NULL,
  plan VARCHAR(16) NOT NULL, plan_volgend VARCHAR(16) NULL, prijs_cent INT UNSIGNED NOT NULL,
  status ENUM('wacht','actief','achterstand','opgezegd','gestopt') NOT NULL,
  stop_reden ENUM('eerste_mislukt','opgezegd','mislukt','teruggeboekt','herroepen','ban','beheer') NULL,
  provider VARCHAR(16) NOT NULL, klant VARCHAR(64) NULL, mandaat VARCHAR(64) NULL,
  periode_eind DATETIME(3) NULL, incasso_op DATETIME(3) NULL, pogingen TINYINT UNSIGNED NOT NULL DEFAULT 0,
  opgezegd_op DATETIME(3) NULL, direct_beginnen_op DATETIME(3) NOT NULL, voorwaarden_versie SMALLINT UNSIGNED NOT NULL,
  gemaakt_op DATETIME(3) NOT NULL,
  KEY k_account (account_id, status), KEY k_incasso (status, incasso_op),
  CONSTRAINT fk_ab_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL,
  CONSTRAINT fk_ab_plan FOREIGN KEY (plan) REFERENCES plannen(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE betalingen (                               -- 7 jaar bewaren; account_id NULL na verwijderen
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NULL, abonnement_id INT UNSIGNED NULL,
  plan VARCHAR(16) NOT NULL, soort ENUM('los','eerste','verlenging','upgrade') NOT NULL,
  provider VARCHAR(16) NOT NULL, pid VARCHAR(64) NULL,
  bedrag_cent INT UNSIGNED NOT NULL, btw_cent INT UNSIGNED NOT NULL, btw_land CHAR(2) NOT NULL DEFAULT 'NL',
  valuta CHAR(3) NOT NULL DEFAULT 'EUR',
  status ENUM('nieuw','open','betaald','mislukt','verlopen','geannuleerd') NOT NULL,
  terug_cent INT UNSIGNED NOT NULL DEFAULT 0, teruggeboekt_op DATETIME(3) NULL, herroepen_op DATETIME(3) NULL,
  reden VARCHAR(16) NULL, methode VARCHAR(20) NULL,
  periode_van DATETIME(3) NULL, periode_tot DATETIME(3) NULL, bewijs_nr VARCHAR(20) NULL,
  gemaakt_op DATETIME(3) NOT NULL, betaald_op DATETIME(3) NULL,
  UNIQUE KEY u_pid (provider, pid), UNIQUE KEY u_bewijs (bewijs_nr),
  KEY k_open (status, gemaakt_op), KEY k_account (account_id, gemaakt_op),
  CONSTRAINT fk_bet_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL,
  CONSTRAINT fk_bet_abo FOREIGN KEY (abonnement_id) REFERENCES abonnementen(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE webhook_events (                           -- elke ontvangst; verwerken is herhaalbaar
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, provider VARCHAR(16) NOT NULL, extern_id VARCHAR(64) NOT NULL,
  aantal INT UNSIGNED NOT NULL DEFAULT 1, eerst_op DATETIME(3) NOT NULL, laatst_op DATETIME(3) NOT NULL,
  verwerkt_op DATETIME(3) NULL, fout VARCHAR(300) NULL,
  UNIQUE KEY u_extern (provider, extern_id), KEY k_open (verwerkt_op, laatst_op)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lid_periode (                              -- enige bron van tier: hoogste periode met van <= nu < tot
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL,
  tier TINYINT UNSIGNED NOT NULL, van DATETIME(3) NOT NULL, tot DATETIME(3) NOT NULL,
  bron ENUM('abonnement','los','cadeau','code','beheer','compensatie') NOT NULL, bron_id INT UNSIGNED NULL,
  voorbehoud TINYINT NOT NULL DEFAULT 0, reden VARCHAR(200) NULL, door INT UNSIGNED NULL,
  KEY k_account (account_id, tot), KEY k_bron (bron, bron_id),
  CONSTRAINT fk_lp_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT c_lp CHECK (tier BETWEEN 1 AND 2 AND tot > van)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE teller (                                   -- bewijsnummers zonder gaten (OW-2027-000123)
  naam VARCHAR(20) PRIMARY KEY, waarde BIGINT UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- ranglijst, signalen en beheer
CREATE TABLE ranglijst (                                -- momentopname elke 5 minuten
  soort VARCHAR(12) NOT NULL,                           -- xp, vermogen, week, week_gratis, week_vip, week_hr
  plek INT UNSIGNED NOT NULL, account_id INT UNSIGNED NOT NULL, waarde BIGINT NOT NULL,
  rang TINYINT UNSIGNED NOT NULL, tier TINYINT UNSIGNED NOT NULL, t DATETIME(3) NOT NULL,
  PRIMARY KEY (soort, plek), KEY k_account (account_id, soort)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE signalen (                                 -- invariant, tempo, score, reactie, bot, betaling_...
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NULL, soort VARCHAR(30) NOT NULL,
  detail VARCHAR(300) NULL, getallen JSON NULL, aantal INT UNSIGNED NOT NULL DEFAULT 1,
  eerst_op DATETIME(3) NOT NULL, laatst_op DATETIME(3) NOT NULL, afgehandeld TINYINT NOT NULL DEFAULT 0,
  UNIQUE KEY u_soort (account_id, soort), KEY k_open (afgehandeld, laatst_op)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE beheer_log (                               -- niet te wissen vanuit het beheerpaneel
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, door INT UNSIGNED NOT NULL, account_id INT UNSIGNED NULL,
  actie VARCHAR(40) NOT NULL, reden VARCHAR(300) NOT NULL, detail JSON NULL,
  ip_hash BINARY(16) NULL, sessie_hash BINARY(8) NULL, t DATETIME(3) NOT NULL,
  KEY k_account (account_id, t), KEY k_t (t)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE meldingen (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NULL, over_account INT UNSIGNED NULL,
  soort ENUM('speler','fout','betaling','overig') NOT NULL, tekst VARCHAR(2000) NOT NULL,
  status ENUM('nieuw','bezig','klaar') NOT NULL DEFAULT 'nieuw', t DATETIME(3) NOT NULL, KEY k_status (status, t)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE nieuws (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, titel VARCHAR(120) NOT NULL, tekst TEXT NOT NULL,
  gepubliceerd_op DATETIME(3) NULL, door INT UNSIGNED NOT NULL, KEY k_pub (gepubliceerd_op)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE fout_log (                                 -- browser, server en CSP, ontdubbeld op hash
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, hash BINARY(16) NOT NULL,
  bron ENUM('klant','server','csp') NOT NULL, bericht VARCHAR(500) NOT NULL, stapel TEXT NULL, plek VARCHAR(200) NULL,
  versie VARCHAR(12) NULL, aantal INT UNSIGNED NOT NULL DEFAULT 1, eerst_op DATETIME(3) NOT NULL, laatst_op DATETIME(3) NOT NULL,
  UNIQUE KEY u_hash (hash), KEY k_laatst (laatst_op)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- site, hulp, contact en melden (ontwerp 08, D26)
CREATE TABLE berichten (                                -- contactformulier (H-{nr}); 12 maanden na klaar_op weg
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, nr INT UNSIGNED NOT NULL,   -- nummer uit teller
  account_id INT UNSIGNED NULL, email VARCHAR(254) NULL,
  onderwerp ENUM('spel','fout','lid','speler','ban','privacy','overig') NOT NULL,
  tekst VARCHAR(4000) NOT NULL, context JSON NULL,      -- alleen met het vinkje; nooit IP, wachtwoord of de hele stand
  status ENUM('nieuw','bezig','klaar') NOT NULL DEFAULT 'nieuw',
  t DATETIME(3) NOT NULL, klaar_op DATETIME(3) NULL,
  UNIQUE KEY u_nr (nr), KEY k_status (status, t), KEY k_klaar (klaar_op), KEY k_account (account_id, t),
  CONSTRAINT fk_ber_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE meldingen_speler (                         -- meldknop (DSA art. 16); met besluit 2 jaar bewaard
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  melder_id INT UNSIGNED NULL, over_id INT UNSIGNED NOT NULL,
  reden ENUM('naam','gegevens','reclame','beheer','accounts','valsspelen','strafbaar') NOT NULL,
  tekst VARCHAR(500) NULL, plek VARCHAR(40) NULL,
  getoond JSON NULL,                                    -- naam, bijnaam en familienaam op het moment van melden
  besluit ENUM('niets','naam','waarschuwing','terugzetten','uitsluiten','ban') NULL, regel TINYINT UNSIGNED NULL,
  door INT UNSIGNED NULL, t DATETIME(3) NOT NULL, klaar_op DATETIME(3) NULL,
  KEY k_over (over_id, t), KEY k_melder (melder_id, t), KEY k_open (klaar_op, t),
  CONSTRAINT fk_ms_melder FOREIGN KEY (melder_id) REFERENCES accounts(id) ON DELETE SET NULL,
  CONSTRAINT fk_ms_over FOREIGN KEY (over_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE hulp_zoek (                                -- zoektermen zonder treffer, zonder account
  dag DATE NOT NULL, term VARCHAR(60) NOT NULL, n INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (dag, term)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE hulp_stem (                                -- stemmen per hulpvraag, zonder account
  dag DATE NOT NULL, vraag VARCHAR(40) NOT NULL,
  ja INT UNSIGNED NOT NULL DEFAULT 0, nee INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (dag, vraag), KEY k_vraag (vraag)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE site_teller (                              -- bezoeken zonder IP, cookie of id (08 §6.5)
  dag DATE NOT NULL, pad VARCHAR(80) NOT NULL, bron ENUM('zoek','sociaal','direct','anders') NOT NULL,
  apparaat ENUM('telefoon','tablet','computer') NOT NULL, n INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (dag, pad, bron, apparaat)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE site_registratie (                         -- registraties per herkomstpagina
  dag DATE NOT NULL, van VARCHAR(80) NOT NULL, n INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (dag, van)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
