-- Migratie 024 (M2-10 en M2-11): werk, dealen, auto's stelen en de opdracht tegen een computerdoelwit.
-- Ontwerp 01 §5 en §11 (versie 2), FEITEN §3.1, advies 01-spel/02 §3.2 en 01-spel/10 §3.
--
--   baantje        één rij per gestarte dienst. Het loon ligt vast bij de start (rang en uren); de klok van de server
--                  bepaalt wanneer hij klaar is. Per plek hooguit één lopende dienst (u_plek). `dag` is de speldag van de
--                  start (05:00 Amsterdam) voor het plafond in uren per dag, gelijk voor iedereen.
--   deal_uur       de prijsstand per uur: groothandel per product en straat per buurt en product, één keer per uur
--                  getrokken door de server (crypto) en daarna vast. Gaat niet als geheim naar buiten, maar wel pas
--                  als het uur begonnen is.
--   deal_voorraad  wat een speler op voorraad heeft, met de totale inkoopprijs (voor de terugverkoop aan de groothandel).
--   deal_verkoop   elke verkoop op straat (alleen toevoegen): de druk op de prijs per buurt en product komt hieruit,
--                  zodat geen enkele rij door alle spelers gedeeld en vergrendeld wordt.
--   auto_poging    elke poging een auto te stelen (voor het dagplafond, gelijk voor iedereen).
--   opdracht_doel  de opdracht tegen een computerdoelwit: aangenomen, voorbereiding op de klok van de server, dan een
--                  ticket in klus_ticket (soort 'huurmoord'). Hooguit één open opdracht per speler (u_open).
--                  Een doelwit is altijd een contract uit de vaste lijst, nooit een account.
--   wraak          het vervolg na een geslaagde opdracht: een venster dat alleen loopt terwijl de speler actief is.
-- Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

CREATE TABLE baantje (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  account_id INT UNSIGNED NOT NULL,
  plek TINYINT UNSIGNED NOT NULL,
  ref VARCHAR(16) NOT NULL,
  rang TINYINT UNSIGNED NOT NULL,
  uren TINYINT UNSIGNED NOT NULL,
  dag DATE NOT NULL,
  loon BIGINT NOT NULL,
  start_op DATETIME(3) NOT NULL,
  klaar_op DATETIME(3) NOT NULL,
  status ENUM('loopt','klaar','gestopt') NOT NULL DEFAULT 'loopt',
  betaald BIGINT NOT NULL DEFAULT 0,
  betaald_op DATETIME(3) NULL,
  open_plek TINYINT UNSIGNED AS (IF(status = 'loopt', plek, NULL)) STORED,
  UNIQUE KEY m24_u_plek (account_id, open_plek), KEY m24_k_dag (account_id, dag), KEY m24_k_klaar (status, klaar_op),
  CONSTRAINT m24_fk_bt_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT m24_c_bt CHECK (plek >= 1 AND uren IN (1, 2, 4, 8) AND loon >= 0 AND betaald >= 0 AND betaald <= loon
                         AND klaar_op > start_op)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE deal_uur (
  uur INT UNSIGNED PRIMARY KEY,                         -- uren sinds 1970 (UTC), op de klok van de server
  data JSON NOT NULL,
  gemaakt_op DATETIME(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE deal_voorraad (
  account_id INT UNSIGNED NOT NULL,
  product VARCHAR(12) NOT NULL,
  aantal INT UNSIGNED NOT NULL DEFAULT 0,
  kost BIGINT NOT NULL DEFAULT 0,                       -- totale inkoopprijs van wat er nu ligt, hele centen
  PRIMARY KEY (account_id, product),
  CONSTRAINT m24_fk_dv_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT m24_c_dv CHECK (kost >= 0 AND (aantal > 0 OR kost = 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE deal_verkoop (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  account_id INT UNSIGNED NOT NULL,
  buurt VARCHAR(20) NOT NULL,
  product VARCHAR(12) NOT NULL,
  aantal SMALLINT UNSIGNED NOT NULL,
  opbrengst BIGINT NOT NULL,
  opgepakt TINYINT NOT NULL DEFAULT 0,
  t DATETIME(3) NOT NULL,
  KEY m24_k_druk (buurt, product, t), KEY m24_k_account (account_id, t),
  CONSTRAINT m24_fk_dk_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auto_poging (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  account_id INT UNSIGNED NOT NULL,
  dag DATE NOT NULL,
  t DATETIME(3) NOT NULL,
  gelukt TINYINT NOT NULL,
  bezit_id BIGINT UNSIGNED NULL,
  uitslag JSON NULL,
  KEY m24_k_dag (account_id, dag),
  CONSTRAINT m24_fk_ap_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE opdracht_doel (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  account_id INT UNSIGNED NOT NULL,
  contract VARCHAR(8) NOT NULL,
  status ENUM('voorbereiding','bezig','klaar','afgezegd') NOT NULL,
  aangenomen_op DATETIME(3) NOT NULL,
  klaar_op DATETIME(3) NOT NULL,                        -- einde van de voorbereiding
  ticket CHAR(26) NULL,
  afgerond_op DATETIME(3) NULL,
  uitslag JSON NULL,
  open_slot TINYINT AS (IF(status IN ('voorbereiding','bezig'), 1, NULL)) STORED,
  UNIQUE KEY m24_u_open (account_id, open_slot), KEY m24_k_account (account_id, aangenomen_op), KEY m24_k_ticket (ticket),
  CONSTRAINT m24_fk_od_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE wraak (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  account_id INT UNSIGNED NOT NULL,
  opdracht_id BIGINT UNSIGNED NOT NULL,
  status ENUM('open','gereageerd','geweigerd','verlopen') NOT NULL DEFAULT 'open',
  begin_op DATETIME(3) NOT NULL,
  resterend_ms INT UNSIGNED NOT NULL,                   -- actieve speeltijd die het venster nog heeft
  laatst_op DATETIME(3) NOT NULL,                       -- laatste keer dat de server de speler actief zag
  afgerond_op DATETIME(3) NULL,
  uitslag JSON NULL,
  open_slot TINYINT AS (IF(status = 'open', 1, NULL)) STORED,
  UNIQUE KEY m24_u_open (account_id, open_slot), KEY m24_k_account (account_id, begin_op),
  CONSTRAINT m24_fk_wr_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
