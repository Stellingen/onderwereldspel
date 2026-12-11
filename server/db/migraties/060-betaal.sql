-- Migratie 060 (M5-06): betalen fase 1 (ontwerp 02 §6.6, 08 §9, FEITEN §3.3, D28, D29, D55).
--   plannen              de zes plannen van D28. De prijzen in cent zijn dezelfde als PRIJS in gedeeld/regels/lid.js;
--                        lib/betaal/plannen.js rekent met PRIJS en de test controleert dat deze rijen gelijk zijn.
--   betalingen           + checkout_url  (de betaalpagina van de provider, om een dubbele klik dezelfde te geven)
--                        + omgerekend_dagen / omgerekend_tot  (D55: VIP-dagen die bij een overstap High roller werden,
--                          en tot wanneer die VIP liep; nodig om bij herroepen van de overstap de VIP terug te geven)
--                        + omgezet_in  (deze VIP-betaling is omgerekend in die High roller-betaling)
--                        Er staan nooit kaart- of rekeninggegevens in: alleen het kenmerk van de provider (pid).
--   abonnementen         stop_reden + 'upgrade' (VIP per maand gestopt bij een overstap naar High roller)
--   lid_periode          betaling_id (afgeleid): precies één periode per betaling (m60_lp_betaling)
-- Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

INSERT INTO plannen (id, tier, maanden, soort, prijs_cent, actief, gewijzigd_op) VALUES
  ('vip_maand',     1,  1, 'abonnement',  599, 1, '2026-12-11 00:00:00.000'),
  ('hr_maand',      2,  1, 'abonnement',  799, 1, '2026-12-11 00:00:00.000'),
  ('vip_maand_los', 1,  1, 'los',         599, 1, '2026-12-11 00:00:00.000'),
  ('hr_maand_los',  2,  1, 'los',         799, 1, '2026-12-11 00:00:00.000'),
  ('vip_jaar_los',  1, 12, 'los',        5990, 1, '2026-12-11 00:00:00.000'),
  ('hr_jaar_los',   2, 12, 'los',        7990, 1, '2026-12-11 00:00:00.000');

ALTER TABLE plannen
  ADD CONSTRAINT m60_plan_tier CHECK (tier BETWEEN 1 AND 2 AND maanden BETWEEN 1 AND 12 AND prijs_cent > 0);

ALTER TABLE betalingen
  ADD COLUMN checkout_url VARCHAR(500) NULL AFTER pid,
  ADD COLUMN omgerekend_dagen SMALLINT UNSIGNED NULL AFTER periode_tot,
  ADD COLUMN omgerekend_tot DATETIME(3) NULL AFTER omgerekend_dagen,
  ADD COLUMN omgezet_in INT UNSIGNED NULL AFTER omgerekend_tot,
  ADD KEY m60_bet_abo (abonnement_id, status),
  ADD CONSTRAINT m60_bet_plan FOREIGN KEY (plan) REFERENCES plannen(id),
  ADD CONSTRAINT m60_bet_terug CHECK (terug_cent <= bedrag_cent AND btw_cent <= bedrag_cent AND bedrag_cent > 0);

ALTER TABLE abonnementen
  MODIFY stop_reden ENUM('eerste_mislukt','opgezegd','mislukt','teruggeboekt','herroepen','ban','beheer','upgrade') NULL;

ALTER TABLE lid_periode
  ADD COLUMN betaling_id INT UNSIGNED AS (IF(bron IN ('los','abonnement'), bron_id, NULL)) PERSISTENT,
  ADD UNIQUE KEY m60_lp_betaling (betaling_id);
