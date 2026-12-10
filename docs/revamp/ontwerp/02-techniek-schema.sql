-- Onderwereld: volledig schema, migratie 001 (bij ontwerp 02-techniek.md, hoofdstuk 7).
-- Wordt server/db/migraties/001-basis.sql. Alle tabellen ENGINE=InnoDB DEFAULT CHARSET=utf8mb4.
-- Spelgeld BIGINT in hele euro's, echt geld INT in centen, tijd DATETIME(3) in UTC.

CREATE TABLE schema_versie (versie INT PRIMARY KEY, toegepast_op DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3));

CREATE TABLE accounts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  naam VARCHAR(20) NOT NULL, naam_klein VARCHAR(20) NOT NULL UNIQUE,
  ww_hash VARCHAR(100) NOT NULL,
  email VARCHAR(254) NULL UNIQUE, email_ok_op DATETIME(3) NULL,
  leeftijd_ok_op DATETIME(3) NOT NULL, casino_ok_op DATETIME(3) NULL,
  voorwaarden_versie SMALLINT NOT NULL,
  rol ENUM('speler','beheer','eigenaar') NOT NULL DEFAULT 'speler',
  status ENUM('actief','verbannen','verwijderd') NOT NULL DEFAULT 'actief', ban_reden VARCHAR(200) NULL,
  verdacht TINYINT NOT NULL DEFAULT 0,
  tier TINYINT NOT NULL DEFAULT 0, tier_tot DATETIME(3) NULL,
  profiel_publiek TINYINT NOT NULL DEFAULT 0,
  gemaakt_op DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), gezien_op DATETIME(3) NULL,
  KEY k_status (status, verdacht)
);
CREATE TABLE sessies (
  id BINARY(32) PRIMARY KEY,                       -- sha256 van het cookietoken
  account_id INT UNSIGNED NOT NULL, gemaakt_op DATETIME(3) NOT NULL, verloopt_op DATETIME(3) NOT NULL,
  gezien_op DATETIME(3) NOT NULL, ip_hash BINARY(16) NULL, apparaat VARCHAR(60) NULL, bevestigd_tot DATETIME(3) NULL,
  KEY k_account (account_id), KEY k_verloopt (verloopt_op),
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);
CREATE TABLE inlog_fouten (sleutel VARCHAR(80) PRIMARY KEY, aantal INT NOT NULL, sinds DATETIME(3) NOT NULL,
  dicht_tot DATETIME(3) NULL);
CREATE TABLE email_tokens (
  id BINARY(32) PRIMARY KEY, account_id INT UNSIGNED NOT NULL, doel ENUM('bevestig','herstel','wijzig') NOT NULL,
  nieuw_email VARCHAR(254) NULL, verloopt_op DATETIME(3) NOT NULL, gebruikt_op DATETIME(3) NULL,
  KEY k_account (account_id), FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);
CREATE TABLE spelstand (
  account_id INT UNSIGNED PRIMARY KEY, versie SMALLINT NOT NULL, stand MEDIUMTEXT NOT NULL,
  rev INT UNSIGNED NOT NULL DEFAULT 0, apparaat CHAR(24) NULL, bijgewerkt_op DATETIME(3) NOT NULL,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);
CREATE TABLE verhaal_stand (
  account_id INT UNSIGNED PRIMARY KEY, stand MEDIUMTEXT NOT NULL, rev INT UNSIGNED NOT NULL DEFAULT 0,
  sid VARCHAR(40) NULL, bijgewerkt_op DATETIME(3) NOT NULL,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);
CREATE TABLE tegoed (
  account_id INT UNSIGNED PRIMARY KEY,
  wit BIGINT NOT NULL DEFAULT 0, zwart BIGINT NOT NULL DEFAULT 0, bank BIGINT NOT NULL DEFAULT 0,
  xp BIGINT NOT NULL DEFAULT 0, cred INT NOT NULL DEFAULT 0, klant_n INT UNSIGNED NOT NULL DEFAULT 0,
  zaken_tot DATETIME(3) NULL, rente_tot DATETIME(3) NULL,
  KEY k_xp (xp),
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);
CREATE TABLE grootboek (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL, t DATETIME(3) NOT NULL,
  munt ENUM('wit','zwart','bank','xp','cred') NOT NULL, bedrag BIGINT NOT NULL, saldo_na BIGINT NOT NULL,
  bron VARCHAR(24) NOT NULL, ref VARCHAR(40) NULL, herkomst ENUM('klant','server','beheer') NOT NULL,
  klant_n INT UNSIGNED NULL,
  UNIQUE KEY u_klant (account_id, klant_n, munt), KEY k_account_t (account_id, t), KEY k_bron_t (bron, t)
);
CREATE TABLE grootboek_dag (
  account_id INT UNSIGNED NOT NULL, dag DATE NOT NULL, munt VARCHAR(5) NOT NULL, bron VARCHAR(24) NOT NULL,
  som BIGINT NOT NULL, aantal INT NOT NULL, PRIMARY KEY (account_id, dag, munt, bron), KEY k_dag (dag)
);
CREATE TABLE bron_emmer (account_id INT UNSIGNED NOT NULL, bron VARCHAR(24) NOT NULL, inhoud DOUBLE NOT NULL,
  t DATETIME(3) NOT NULL, PRIMARY KEY (account_id, bron));
CREATE TABLE bezit (
  account_id INT UNSIGNED NOT NULL, soort VARCHAR(16) NOT NULL, ref VARCHAR(32) NOT NULL,
  aantal INT NOT NULL DEFAULT 1, niveau INT NOT NULL DEFAULT 1, inleg BIGINT NOT NULL DEFAULT 0,
  sinds DATETIME(3) NOT NULL, data JSON NULL,
  PRIMARY KEY (account_id, soort, ref), FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);
CREATE TABLE markt_fonds (id VARCHAR(12) PRIMARY KEY, naam VARCHAR(60) NOT NULL,
  soort ENUM('fonds','munt','vastgoed') NOT NULL, params JSON NOT NULL, actief TINYINT NOT NULL DEFAULT 1,
  gestart_op DATETIME(3) NOT NULL, gesloten_op DATETIME(3) NULL);
CREATE TABLE markt_koers (fonds_id VARCHAR(12) NOT NULL, res ENUM('5m','1u','1d') NOT NULL, t DATETIME NOT NULL,
  prijs DECIMAL(20,6) NOT NULL, PRIMARY KEY (fonds_id, res, t));
CREATE TABLE markt_positie (account_id INT UNSIGNED NOT NULL, fonds_id VARCHAR(12) NOT NULL,
  aantal DECIMAL(28,8) NOT NULL, inleg BIGINT NOT NULL, PRIMARY KEY (account_id, fonds_id), KEY k_fonds (fonds_id));
CREATE TABLE markt_gebeurtenis (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, fonds_id VARCHAR(12) NULL,
  kop VARCHAR(160) NOT NULL, schok DECIMAL(6,4) NOT NULL, op DATETIME(3) NOT NULL, toegepast TINYINT NOT NULL DEFAULT 0,
  KEY k_op (toegepast, op));
CREATE TABLE casino_zaad (account_id INT UNSIGNED PRIMARY KEY, server_zaad CHAR(64) NOT NULL, zaad_hash CHAR(64) NOT NULL,
  klant_zaad VARCHAR(32) NOT NULL, nonce INT UNSIGNED NOT NULL DEFAULT 0, vorig_zaad CHAR(64) NULL);
CREATE TABLE casino_ronde (
  account_id INT UNSIGNED NOT NULL, ronde_id CHAR(26) NOT NULL, spel VARCHAR(16) NOT NULL,
  inzet BIGINT NOT NULL, inzet_zwart BIGINT NOT NULL DEFAULT 0, uitbetaling BIGINT NOT NULL DEFAULT 0,
  nonce INT UNSIGNED NOT NULL, stap SMALLINT NOT NULL DEFAULT 0, toestand JSON NULL, antwoord JSON NOT NULL,
  status ENUM('open','klaar') NOT NULL, getoond TINYINT NOT NULL DEFAULT 0,
  t DATETIME(3) NOT NULL, klaar_op DATETIME(3) NULL,
  PRIMARY KEY (account_id, ronde_id), KEY k_open (status, t), KEY k_spel_t (spel, t), KEY k_account_t (account_id, t)
);
CREATE TABLE codes (code VARCHAR(40) PRIMARY KEY, soort ENUM('geld','lid','spul') NOT NULL, waarde JSON NOT NULL,
  max_totaal INT NULL, gebruikt INT NOT NULL DEFAULT 0, min_xp BIGINT NOT NULL DEFAULT 0,
  van DATETIME(3) NULL, tot DATETIME(3) NULL, actief TINYINT NOT NULL DEFAULT 1, door INT UNSIGNED NOT NULL);
CREATE TABLE code_gebruik (account_id INT UNSIGNED NOT NULL, code VARCHAR(40) NOT NULL, t DATETIME(3) NOT NULL,
  PRIMARY KEY (account_id, code));
CREATE TABLE plannen (id ENUM('vip','hr') PRIMARY KEY, tier TINYINT NOT NULL, prijs_cent INT NOT NULL,
  actief TINYINT NOT NULL DEFAULT 1, gewijzigd_op DATETIME(3) NOT NULL);
CREATE TABLE abonnementen (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL, plan ENUM('vip','hr') NOT NULL,
  prijs_cent INT NOT NULL, status ENUM('wacht','actief','achterstand','opgezegd','gestopt') NOT NULL,
  provider VARCHAR(16) NOT NULL, provider_klant VARCHAR(64) NULL, provider_abo VARCHAR(64) NULL,
  begin_op DATETIME(3) NULL, periode_eind DATETIME(3) NULL, opgezegd_op DATETIME(3) NULL, gestopt_op DATETIME(3) NULL,
  direct_beginnen_op DATETIME(3) NULL, voorwaarden_versie SMALLINT NOT NULL,
  KEY k_account (account_id, status), UNIQUE KEY u_provider (provider, provider_abo),
  FOREIGN KEY (account_id) REFERENCES accounts(id)
);
CREATE TABLE betalingen (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL, abonnement_id INT UNSIGNED NULL,
  provider VARCHAR(16) NOT NULL, provider_id VARCHAR(64) NOT NULL,
  soort ENUM('eerste','verlenging','upgrade','eenmalig') NOT NULL, bedrag_cent INT NOT NULL, valuta CHAR(3) NOT NULL,
  status ENUM('open','betaald','mislukt','verlopen','geannuleerd','terugbetaald','teruggeboekt') NOT NULL,
  terug_cent INT NOT NULL DEFAULT 0, factuur_nr VARCHAR(20) NULL UNIQUE,
  gemaakt_op DATETIME(3) NOT NULL, betaald_op DATETIME(3) NULL,
  UNIQUE KEY u_provider (provider, provider_id), KEY k_account (account_id, gemaakt_op)
);
CREATE TABLE webhook_events (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, provider VARCHAR(16) NOT NULL,
  extern_id VARCHAR(64) NOT NULL, ontvangen_op DATETIME(3) NOT NULL, verwerkt_op DATETIME(3) NULL, fout VARCHAR(300) NULL,
  KEY k_extern (provider, extern_id), KEY k_open (verwerkt_op));
CREATE TABLE lid_toekenning (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL,
  tier TINYINT NOT NULL, van DATETIME(3) NOT NULL, tot DATETIME(3) NOT NULL, reden VARCHAR(200) NOT NULL,
  door INT UNSIGNED NULL, code VARCHAR(40) NULL, KEY k_account (account_id, tot));
CREATE TABLE ranglijst (soort ENUM('xp','vermogen','week') NOT NULL, plek INT UNSIGNED NOT NULL,
  account_id INT UNSIGNED NOT NULL, waarde BIGINT NOT NULL, rang VARCHAR(30) NOT NULL, tier TINYINT NOT NULL,
  t DATETIME(3) NOT NULL, PRIMARY KEY (soort, plek), KEY k_account (account_id, soort));
CREATE TABLE signalen (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL,
  soort VARCHAR(30) NOT NULL, detail VARCHAR(300) NULL, aantal INT NOT NULL DEFAULT 1,
  eerst_op DATETIME(3) NOT NULL, laatst_op DATETIME(3) NOT NULL, afgehandeld TINYINT NOT NULL DEFAULT 0,
  UNIQUE KEY u_soort (account_id, soort), KEY k_open (afgehandeld, laatst_op));
CREATE TABLE beheer_log (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, door INT UNSIGNED NOT NULL,
  account_id INT UNSIGNED NULL, actie VARCHAR(40) NOT NULL, reden VARCHAR(300) NOT NULL, detail JSON NULL,
  t DATETIME(3) NOT NULL, KEY k_account (account_id, t), KEY k_t (t));
CREATE TABLE meldingen (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NULL,
  over_account INT UNSIGNED NULL, soort ENUM('speler','fout','betaling','overig') NOT NULL, tekst VARCHAR(2000) NOT NULL,
  status ENUM('nieuw','bezig','klaar') NOT NULL DEFAULT 'nieuw', t DATETIME(3) NOT NULL, KEY k_status (status, t));
CREATE TABLE nieuws (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, titel VARCHAR(120) NOT NULL, tekst TEXT NOT NULL,
  gepubliceerd_op DATETIME(3) NULL, door INT UNSIGNED NOT NULL, KEY k_pub (gepubliceerd_op));
CREATE TABLE fout_log (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, hash BINARY(16) NOT NULL UNIQUE,
  bron ENUM('klant','server','csp') NOT NULL, bericht VARCHAR(500) NOT NULL, stapel TEXT NULL, plek VARCHAR(200) NULL,
  versie VARCHAR(12) NULL, aantal INT NOT NULL DEFAULT 1, eerst_op DATETIME(3) NOT NULL, laatst_op DATETIME(3) NOT NULL,
  KEY k_laatst (laatst_op));
