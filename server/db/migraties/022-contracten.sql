-- Migratie 022 (M2-07): weekcontracten, gebeurtenissen en het seizoen (ontwerp 01 §2.1 en §9.7, advies 01-spel/06 §3.4
-- tot §3.6, FEITEN §1 en §9).
--   contract        de 5 aanbiedingen van een week (maandag 05:00) per speler; gekozen_op zet kiezen (hooguit 3 per
--                   week). Voortgang telt de server uit de feiten tussen gekozen_op en tot; tot = einde van de week erna
--                   (niet af schuift één week door met behoud van voortgang, daarna vervalt het zonder straf).
--                   delen: [{meter, n}] vastgelegd bij het aanbod.
--   gebeurtenis     kleine gebeurtenissen (2 per dag, 6 uur vooraf, 4 uur lang) zoals taken/gebeurtenis.js ze plant;
--                   ref is uniek, zodat de taak twee keer draaien niets dubbel zet.
--   seizoen_punt    elke toekenning van seizoenspunten met een unieke bron per speler (doel, bonus, contract): één keer
--   seizoen_trede   een opgehaalde trede van het seizoensspoor
-- Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

CREATE TABLE contract (
  account_id INT UNSIGNED NOT NULL, week DATE NOT NULL, nr TINYINT UNSIGNED NOT NULL,
  contract_id VARCHAR(24) NOT NULL, rang TINYINT UNSIGNED NOT NULL, delen JSON NOT NULL,
  gekozen_op DATETIME(3) NULL, tot DATETIME(3) NOT NULL,
  af_op DATETIME(3) NULL, opgehaald_op DATETIME(3) NULL, beloning JSON NULL,
  PRIMARY KEY (account_id, week, nr), KEY m22_k_open (account_id, gekozen_op, tot),
  CONSTRAINT m22_fk_ct_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT m22_c_ct CHECK (nr BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE gebeurtenis (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ref VARCHAR(32) NOT NULL, soort VARCHAR(24) NOT NULL, deel VARCHAR(8) NULL,
  aangekondigd_op DATETIME(3) NOT NULL, start_op DATETIME(3) NOT NULL, eind_op DATETIME(3) NOT NULL,
  effect JSON NOT NULL, gepland_op DATETIME(3) NOT NULL,
  UNIQUE KEY m22_u_ref (ref), KEY m22_k_tijd (start_op, eind_op),
  CONSTRAINT m22_c_gb_tijd CHECK (eind_op > start_op AND aangekondigd_op <= start_op)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE seizoen_punt (
  account_id INT UNSIGNED NOT NULL, bron VARCHAR(40) NOT NULL,
  seizoen SMALLINT NOT NULL, punten INT UNSIGNED NOT NULL, basis INT UNSIGNED NOT NULL, t DATETIME(3) NOT NULL,
  PRIMARY KEY (account_id, bron), KEY m22_k_seizoen (seizoen, account_id),
  CONSTRAINT m22_fk_sp_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE seizoen_trede (
  account_id INT UNSIGNED NOT NULL, seizoen SMALLINT NOT NULL, trede TINYINT UNSIGNED NOT NULL,
  opgehaald_op DATETIME(3) NOT NULL, beloning JSON NULL,
  PRIMARY KEY (account_id, seizoen, trede),
  CONSTRAINT m22_fk_st_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT m22_c_st CHECK (trede BETWEEN 1 AND 50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
