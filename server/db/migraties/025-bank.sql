-- Migratie 025 (M2-02): wat de bank nog miste (ontwerp 01 §8 en §9.1 tot §9.3, FEITEN §4).
--   bank_rekening   één rij per speler: de spaarrekening (saldo en het laagste saldo van de lopende dag, waarover om 05:00
--                   rente komt) en het niveau van de kluis thuis (0 = geen kluis, 1 tot 5).
--                   spaar_dag is het begin (05:00 Amsterdam, in UTC) van de dag waar spaar_laagste bij hoort.
--   lening          gerekend: aantal dagen waarover de rente al bij open_bedrag is geteld (rente per begonnen dag);
--                   afgerond_op: wanneer de lening dicht ging (afgelost, knokploeg).
--   deposito        dagen: de looptijd (1, 3, 7 of 14); rente: wat er netto is uitbetaald; afgerond_op.
-- Geld op de spaarrekening en in een deposito staat buiten `tegoed`; erin en eruit gaat altijd met een regel in het
-- grootboek (stort, haal, deposito_in, deposito_uit). Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

CREATE TABLE bank_rekening (
  account_id INT UNSIGNED PRIMARY KEY,
  spaar BIGINT NOT NULL DEFAULT 0,
  spaar_laagste BIGINT NOT NULL DEFAULT 0,
  spaar_dag DATETIME(3) NOT NULL,
  kluis_niveau TINYINT UNSIGNED NOT NULL DEFAULT 0,
  bijgewerkt_op DATETIME(3) NOT NULL,
  CONSTRAINT fk_br_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT c_br CHECK (spaar >= 0 AND spaar_laagste >= 0 AND spaar_laagste <= spaar AND kluis_niveau <= 5
                         AND spaar <= 1000000000000000)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE lening ADD COLUMN gerekend SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER rente_bp,
  ADD COLUMN afgerond_op DATETIME(3) NULL AFTER status;

ALTER TABLE deposito ADD COLUMN dagen TINYINT UNSIGNED NOT NULL DEFAULT 1 AFTER bedrag,
  ADD COLUMN rente BIGINT NOT NULL DEFAULT 0 AFTER status,
  ADD COLUMN afgerond_op DATETIME(3) NULL AFTER rente;
