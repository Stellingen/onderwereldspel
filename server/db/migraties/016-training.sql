-- Migratie 016 (M1-26): training en opkikkers (ontwerp 01 §4.1 en §4.3, FEITEN §3.1).
--   training   één rij per bestelde level: bezig (start_op en klaar_op gezet) of in de wachtrij van zijn plek (beide NULL).
--              Per plek is er hooguit één bezig; de wachtrij start vanzelf op het moment dat de vorige klaar is.
--              Het level zelf staat na afloop in vaardigheid (soort 'training'); de rij gaat dan weg.
--   opkikker   per speler, speldag (05:00) en soort: hoe vaak en hoeveel energie, voor het dagmaximum van 180.
-- Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

CREATE TABLE training (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  account_id INT UNSIGNED NOT NULL,
  plek TINYINT UNSIGNED NOT NULL,
  vaardigheid VARCHAR(16) NOT NULL,
  niveau SMALLINT UNSIGNED NOT NULL,                    -- van dit level naar niveau + 1
  prijs BIGINT NOT NULL,                                -- betaald bij bestellen (zwart, centen)
  besteld_op DATETIME(3) NOT NULL,
  start_op DATETIME(3) NULL, klaar_op DATETIME(3) NULL,
  KEY k_account (account_id, plek, id), KEY k_klaar (klaar_op),
  CONSTRAINT fk_tr_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT c_tr CHECK (plek >= 1 AND niveau < 25 AND prijs >= 0 AND (start_op IS NULL) = (klaar_op IS NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE opkikker (
  account_id INT UNSIGNED NOT NULL, dag DATE NOT NULL, soort VARCHAR(12) NOT NULL,
  aantal SMALLINT UNSIGNED NOT NULL DEFAULT 0, energie DOUBLE NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, dag, soort),
  CONSTRAINT fk_ok_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
