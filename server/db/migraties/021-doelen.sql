-- Migratie 021 (M2-06): dagdoelen, de reeks "Vaste klant" en XP-boosts (ontwerp 01 §2.1, advies 01-spel/06 §3.2 en §3.3).
--   doel_speler     per speler de gekozen focus voor vak 2 (klussen, autos, dealen, familie, training, wit)
--   doel_dag        per speler en speldag (05:00 Amsterdam): hoe vaak er geruild is en wanneer de bonus voor alle drie kwam
--   doel            de drie doelen van een speldag (vak 1-3). Voortgang telt de server uit de feiten (klus_ticket,
--                   grootboek) tussen van en tot; af_op is het moment van de gebeurtenis die het doel vol maakte en
--                   af_dag de speldag daarvan (de reeks). opgehaald_op zet ophalen één keer (WHERE opgehaald_op IS NULL).
--   reeks_mijlpaal  een behaalde mijlpaal (3, 7, 14, 30, 60, 100, 200, 365 dagen): eenmalig en blijvend
--   boost           een XP-boost: verdiend met de reeks (sleutel reeks:<maandag>) of uit het lidmaatschap
--                   (lid:<dag>:<nr>). start_op en tot zijn leeg tot de speler hem aanzet.
--   boost_klus      welke klus al extra XP kreeg van een boost: elke klus hooguit één keer
-- Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

CREATE TABLE doel_speler (
  account_id INT UNSIGNED PRIMARY KEY,
  focus VARCHAR(12) NOT NULL DEFAULT 'klussen',
  bijgewerkt_op DATETIME(3) NOT NULL,
  CONSTRAINT m21_fk_dsp_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE doel_dag (
  account_id INT UNSIGNED NOT NULL, dag DATE NOT NULL,
  rang TINYINT UNSIGNED NOT NULL,                       -- rang bij het trekken (bepaalt n)
  ruil TINYINT UNSIGNED NOT NULL DEFAULT 0,
  bonus_op DATETIME(3) NULL,                            -- alle drie opgehaald: bonus geboekt
  gemaakt_op DATETIME(3) NOT NULL,
  PRIMARY KEY (account_id, dag),
  CONSTRAINT m21_fk_dd_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE doel (
  account_id INT UNSIGNED NOT NULL, dag DATE NOT NULL, vak TINYINT UNSIGNED NOT NULL,
  doel_id VARCHAR(24) NOT NULL,
  n BIGINT NOT NULL, alt_n INT NULL,                    -- n in stuks of in centen (geldbedrag)
  van DATETIME(3) NOT NULL, tot DATETIME(3) NOT NULL,   -- gebeurtenissen in [van, tot) tellen
  af_op DATETIME(3) NULL, af_dag DATE NULL,
  opgehaald_op DATETIME(3) NULL, beloning JSON NULL,
  PRIMARY KEY (account_id, dag, vak),
  KEY m21_k_af (account_id, af_dag),
  CONSTRAINT m21_fk_doel_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT m21_c_doel CHECK (vak BETWEEN 1 AND 3 AND n > 0 AND tot > van)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE reeks_mijlpaal (
  account_id INT UNSIGNED NOT NULL, dagen SMALLINT UNSIGNED NOT NULL,
  op DATETIME(3) NOT NULL, beloning JSON NULL,
  PRIMARY KEY (account_id, dagen),
  CONSTRAINT m21_fk_rm_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE boost (
  account_id INT UNSIGNED NOT NULL, sleutel VARCHAR(32) NOT NULL,
  bron ENUM('reeks','lid') NOT NULL,
  gekregen_op DATETIME(3) NOT NULL, start_op DATETIME(3) NULL, tot DATETIME(3) NULL,
  PRIMARY KEY (account_id, sleutel), KEY m21_k_actief (account_id, tot),
  CONSTRAINT m21_fk_boost_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT m21_c_boost CHECK ((start_op IS NULL) = (tot IS NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE boost_klus (
  account_id INT UNSIGNED NOT NULL, ticket CHAR(26) NOT NULL,
  sleutel VARCHAR(32) NOT NULL, xp INT UNSIGNED NOT NULL, t DATETIME(3) NOT NULL,
  PRIMARY KEY (account_id, ticket),
  CONSTRAINT m21_fk_bk_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
