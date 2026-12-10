-- Migratie 027 (M2-04): de nachttaak per speler per speldag (05:00 Amsterdam).
-- Eén rij per account en dag, in dezelfde transactie als de boekingen van die nacht. Bestaat de rij, dan is die nacht
-- al afgerekend: de taak twee keer draaien (of op twee servers tegelijk) boekt nooit dubbel.
--   vermogen   wit vermogen waarover de belasting ging (bank, deposito's, beleggingen, panden, 60% van de zaken, auto's)
--   belasting  wat verschuldigd was;  betaald  wat van de bank af ging (nooit meer dan er stond)
--   lasten     huur of eigenaarslasten van de woning plus stalling van auto's die betaald zijn
-- Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

CREATE TABLE nacht_dag (
  account_id INT UNSIGNED NOT NULL, dag DATE NOT NULL,
  rang TINYINT UNSIGNED NOT NULL, vermogen BIGINT NOT NULL, belasting BIGINT NOT NULL, betaald BIGINT NOT NULL,
  lasten BIGINT NOT NULL DEFAULT 0, detail JSON NULL, t DATETIME(3) NOT NULL,
  PRIMARY KEY (account_id, dag), KEY k_dag (dag),
  CONSTRAINT fk_nd_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT c_nd CHECK (vermogen >= 0 AND belasting >= 0 AND betaald >= 0 AND betaald <= belasting AND lasten >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
