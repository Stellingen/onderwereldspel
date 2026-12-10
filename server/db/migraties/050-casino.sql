-- Migratie 050 (M4-02): wat de casinoserver bovenop het schema van 001 (07 §4.6, D71) nodig heeft.
--   casino_ronde.eind        aantal stappen om te tonen (slots met bonus: 1 + gratis spins); getoond_stap = eind is bekeken
--   casino_ronde.te_zien     1 zolang een afgeronde ronde nog niet bekeken is (nog_te_zien in het saldo, advies 09 §3.4)
--   casino_ronde k_spel_t    geschiedenis per spel
--   casino_speler.tempo      starttijden voor de rem (1 s over alle spellen, Hoogvlieger 4 s, Mijnenveld 2 s) en speeltijd
--   casino_speler.gratis_kras  gewonnen gratis krasloten (waarde in centen), elk later een eigen ronde met een eigen nonce
--   casino_speler_dag.verwacht_bp  verwacht verlies in 1/10.000 cent (inzet × huisvoordeel in basispunten), zodat kleine
--                            inzetten niet wegvallen bij het afronden; verwacht_verlies = floor(verwacht_bp / 10.000)
-- Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

ALTER TABLE casino_ronde
  ADD COLUMN eind SMALLINT UNSIGNED NOT NULL DEFAULT 1 AFTER getoond_stap,
  ADD COLUMN te_zien TINYINT AS (IF(status = 'klaar' AND getoond_stap < eind, 1, NULL)) STORED,
  ADD KEY k_te_zien (account_id, te_zien),
  ADD KEY k_spel_t (account_id, spel, t);

ALTER TABLE casino_speler
  ADD COLUMN tempo JSON NULL,
  ADD COLUMN gratis_kras JSON NULL;

ALTER TABLE casino_speler_dag
  ADD COLUMN verwacht_bp BIGINT NOT NULL DEFAULT 0 AFTER verwacht_verlies;
