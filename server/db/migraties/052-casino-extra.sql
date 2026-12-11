-- Migratie 052 (casino-extra): statistieken per spel en speldag, en opgehaalde uitdagingen (07 §3.4 en §3.5).
--   casino_spel_dag   per account, speldag (05:00 Amsterdam) en spel: rondes, ingezet en terug per kleur, verwacht verlies,
--                     rondes met meer dan de inzet terug, grootste winst; gratis rondes (rad, gratis kraslot) apart.
--                     Bijgewerkt bij elke afgeronde ronde in dezelfde transactie als casino_ronde en casino_speler_dag, zodat
--                     de som altijd gelijk is aan het grootboek van het casino (casino_ronde), ook als oude rondes weg zijn.
--   casino_uitdaging  één rij per opgehaalde uitdaging: de sleutel maakt ophalen eenmalig. Beloning: punten en een gratis
--                     kraslot (waarde in centen), gelijk voor iedereen.
-- Namen van sleutels en controles met voorvoegsel m52_. Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

CREATE TABLE casino_spel_dag (
  account_id INT UNSIGNED NOT NULL, dag DATE NOT NULL, spel VARCHAR(16) NOT NULL,
  rondes INT UNSIGNED NOT NULL DEFAULT 0,
  ingezet_wit BIGINT NOT NULL DEFAULT 0, ingezet_zwart BIGINT NOT NULL DEFAULT 0,
  uit_wit BIGINT NOT NULL DEFAULT 0, uit_zwart BIGINT NOT NULL DEFAULT 0,
  verwacht_bp BIGINT NOT NULL DEFAULT 0,                -- inzet × huisvoordeel in basispunten (1/10.000 cent)
  meer INT UNSIGNED NOT NULL DEFAULT 0,                 -- rondes met meer dan de inzet terug
  grootste BIGINT NOT NULL DEFAULT 0,                   -- grootste winst in één ronde (uit − inzet)
  gratis_rondes INT UNSIGNED NOT NULL DEFAULT 0, gratis_uit BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, dag, spel),
  KEY m52_k_spel (account_id, spel),
  CONSTRAINT m52_fk_csd_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT m52_c_csd CHECK (ingezet_wit >= 0 AND ingezet_zwart >= 0 AND uit_wit >= 0 AND uit_zwart >= 0 AND verwacht_bp >= 0
                              AND grootste >= 0 AND gratis_uit >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE casino_uitdaging (
  account_id INT UNSIGNED NOT NULL, dag DATE NOT NULL, uitdaging VARCHAR(16) NOT NULL,
  punten SMALLINT UNSIGNED NOT NULL, kraslot BIGINT NOT NULL, t DATETIME(3) NOT NULL,
  PRIMARY KEY (account_id, dag, uitdaging),
  KEY m52_k_cu_t (t),
  CONSTRAINT m52_fk_cu_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT m52_c_cu CHECK (kraslot >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
