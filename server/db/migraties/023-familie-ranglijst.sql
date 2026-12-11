-- Migratie 023 (M2-08 families, gat G2, en M2-09 ranglijsten). Ontwerp 01 §11 en §14.1, advies 01-spel/08 §3.2 tot §3.6,
-- advies 02-database §1 punt 7 en §3.5 (index per vraag, zoeken zonder OFFSET). FEITEN §7.6 voor de families.
--
-- Families
--   familie          de twaalf vaste families (gezaaid hieronder); macht en plek van de laatst afgesloten periode,
--                    de kas in hele centen (som van familie_kas, zie hieronder)
--   familie_lid      één familie per speler; eer, eer uit klussen per speldag, wanneer je kwam
--   fam_periode_af   één rij per afgesloten periode: de PK is het slot dat een periode precies één keer afsluit
--   fam_periode      de stand per periode per familie (macht, plek, slagpunten, bijdrage, tegenstander)
--   fam_slag         elke slag: zaad van de server, start, einde, uitslag; hooguit 3 per speler per periode (nr 1 tot 3)
--   fam_stoel        drie stoelen per familie (baas, onder1, onder2); account_id NULL = de computerbaas.
--                    PK (familie_id, stoel): nooit twee Bazen in één familie. UNIQUE account_id: één stoel per speler.
--   fam_duel         één duel om de Baas-stoel per speler per speldag (PK)
--   familie_kas      grootboek van de kas: elke regel met het saldo erna; afdracht en uitkering verwijzen naar de regel in
--                    `grootboek` van de speler (grootboek_id), omkoping (put) heeft geen speler
--   fam_beloning     wat een periode toekent (plek of kas), één keer per speler per soort; betaald_op na de boeking
-- Ranglijsten
--   ranglijst (001)  momentopname per lijst; plek is de sleutel om verder te bladeren (WHERE soort = ? AND plek > ?)
--   rang_seizoen     XP aan het begin van het seizoen per speler: seizoens-XP = tegoed.xp − xp_start
--   rang_week        buit uit klussen per speler per week (maandag 05:00), bijgehouden uit het grootboek
-- Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

CREATE TABLE familie (
  id VARCHAR(20) PRIMARY KEY, nr TINYINT UNSIGNED NOT NULL,
  macht DECIMAL(10,3) NOT NULL DEFAULT 0, plek TINYINT UNSIGNED NOT NULL DEFAULT 0,
  periode INT UNSIGNED NULL,                            -- laatst afgesloten periode
  leden INT UNSIGNED NOT NULL DEFAULT 0, actief7 INT UNSIGNED NOT NULL DEFAULT 0,
  kas BIGINT NOT NULL DEFAULT 0,
  bijgewerkt_op DATETIME(3) NOT NULL,
  UNIQUE KEY m23_u_nr (nr),
  CONSTRAINT m23_c_fam_kas CHECK (kas >= 0 AND kas <= 1000000000000000)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO familie (id, nr, macht, plek, bijgewerkt_op) VALUES
  ('garde', 0, 40.000, 12, UTC_TIMESTAMP(3)), ('kurogumi', 1, 43.500, 11, UTC_TIMESTAMP(3)),
  ('colombra', 2, 47.000, 10, UTC_TIMESTAMP(3)), ('volkov', 3, 50.500, 9, UTC_TIMESTAMP(3)),
  ('halcones', 4, 54.000, 8, UTC_TIMESTAMP(3)), ('lucchetti', 5, 57.500, 7, UTC_TIMESTAMP(3)),
  ('gambrino', 6, 61.000, 6, UTC_TIMESTAMP(3)), ('cupola', 7, 64.500, 5, UTC_TIMESTAMP(3)),
  ('schaduw', 8, 68.000, 4, UTC_TIMESTAMP(3)), ('nachtwacht', 9, 71.500, 3, UTC_TIMESTAMP(3)),
  ('tafel', 10, 75.000, 2, UTC_TIMESTAMP(3)), ('erven', 11, 78.500, 1, UTC_TIMESTAMP(3));

CREATE TABLE familie_lid (
  account_id INT UNSIGNED PRIMARY KEY, familie_id VARCHAR(20) NOT NULL,
  eer BIGINT UNSIGNED NOT NULL DEFAULT 0,
  klus_eer_dag DATE NULL, klus_eer SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  sinds DATETIME(3) NOT NULL, actief_op DATETIME(3) NOT NULL,
  KEY m23_k_fam_eer (familie_id, eer, account_id),
  CONSTRAINT m23_fk_fl_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT m23_fk_fl_fam FOREIGN KEY (familie_id) REFERENCES familie(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE fam_periode_af (
  nr INT UNSIGNED PRIMARY KEY, afgesloten_op DATETIME(3) NOT NULL, detail JSON NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE fam_periode (
  nr INT UNSIGNED NOT NULL, familie_id VARCHAR(20) NOT NULL,
  macht DECIMAL(10,3) NOT NULL, plek TINYINT UNSIGNED NOT NULL, slagpunten INT UNSIGNED NOT NULL DEFAULT 0,
  spelers INT UNSIGNED NOT NULL DEFAULT 0, bijdrage DECIMAL(8,3) NOT NULL DEFAULT 0, tegen VARCHAR(20) NULL,
  PRIMARY KEY (nr, familie_id),
  CONSTRAINT m23_fk_fp_fam FOREIGN KEY (familie_id) REFERENCES familie(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE fam_slag (
  account_id INT UNSIGNED NOT NULL, periode INT UNSIGNED NOT NULL, nr TINYINT UNSIGNED NOT NULL,
  familie_id VARCHAR(20) NOT NULL, tegen VARCHAR(20) NULL, zaad INT UNSIGNED NOT NULL, marge SMALLINT NOT NULL,
  start_op DATETIME(3) NOT NULL, eind_op DATETIME(3) NULL,
  status ENUM('loopt','klaar','verlopen') NOT NULL DEFAULT 'loopt',
  gewonnen TINYINT UNSIGNED NULL, punten TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, periode, nr),
  KEY m23_k_periode (periode, familie_id, account_id),
  KEY m23_k_loopt (status, start_op),
  CONSTRAINT m23_fk_fs_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT m23_c_fs_nr CHECK (nr BETWEEN 1 AND 3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE fam_stoel (
  familie_id VARCHAR(20) NOT NULL, stoel ENUM('baas','onder1','onder2') NOT NULL,
  account_id INT UNSIGNED NULL, sinds DATETIME(3) NULL, beschermd_tot DATETIME(3) NULL,
  profiel_rondes TINYINT UNSIGNED NULL,                -- het vastgelegde profiel voor het duel (rondes gewonnen)
  PRIMARY KEY (familie_id, stoel),
  UNIQUE KEY m23_u_account (account_id),
  CONSTRAINT m23_fk_st_fam FOREIGN KEY (familie_id) REFERENCES familie(id),
  CONSTRAINT m23_fk_st_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO fam_stoel (familie_id, stoel) SELECT f.id, s.stoel FROM familie f
  CROSS JOIN (SELECT 'baas' AS stoel UNION ALL SELECT 'onder1' UNION ALL SELECT 'onder2') s;

CREATE TABLE fam_duel (
  account_id INT UNSIGNED NOT NULL, dag DATE NOT NULL, familie_id VARCHAR(20) NOT NULL,
  zaad INT UNSIGNED NOT NULL, marge SMALLINT NOT NULL, tegen_account INT UNSIGNED NULL, ghost TINYINT UNSIGNED NOT NULL,
  start_op DATETIME(3) NOT NULL, eind_op DATETIME(3) NULL,
  status ENUM('loopt','gewonnen','verloren','te_laat','verlopen') NOT NULL DEFAULT 'loopt', gewonnen TINYINT UNSIGNED NULL,
  PRIMARY KEY (account_id, dag),
  CONSTRAINT m23_fk_fd_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE familie_kas (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, familie_id VARCHAR(20) NOT NULL, t DATETIME(3) NOT NULL,
  bedrag BIGINT NOT NULL, saldo_na BIGINT NOT NULL,
  soort ENUM('afdracht','omkoop','uitkering','correctie') NOT NULL,
  account_id INT UNSIGNED NULL, grootboek_id BIGINT UNSIGNED NULL, periode INT UNSIGNED NULL,
  KEY m23_k_fam (familie_id, id), KEY m23_k_grootboek (grootboek_id),
  CONSTRAINT m23_fk_fk_fam FOREIGN KEY (familie_id) REFERENCES familie(id),
  CONSTRAINT m23_c_fk CHECK (saldo_na >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE fam_beloning (
  periode INT UNSIGNED NOT NULL, account_id INT UNSIGNED NOT NULL, soort ENUM('plek','kas') NOT NULL,
  familie_id VARCHAR(20) NOT NULL, bedrag BIGINT NOT NULL, plek TINYINT UNSIGNED NULL,
  gemaakt_op DATETIME(3) NOT NULL, betaald_op DATETIME(3) NULL, grootboek_id BIGINT UNSIGNED NULL,
  PRIMARY KEY (periode, account_id, soort),
  KEY m23_k_open (betaald_op, periode),
  KEY m23_k_account (account_id, periode),
  CONSTRAINT m23_fk_fb_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT m23_c_fb CHECK (bedrag > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE rang_seizoen (
  account_id INT UNSIGNED NOT NULL, seizoen INT UNSIGNED NOT NULL, xp_start BIGINT NOT NULL,
  PRIMARY KEY (seizoen, account_id),
  CONSTRAINT m23_fk_rs_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE rang_week (
  account_id INT UNSIGNED NOT NULL, week DATE NOT NULL, buit BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (week, account_id),
  CONSTRAINT m23_fk_rw_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- de eigen plek bij een live schatting: tellen wie meer heeft binnen één lijst
ALTER TABLE ranglijst ADD KEY m23_k_waarde (soort, waarde);
