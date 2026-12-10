-- Migratie 026 (M2-03 en M2-04): wat een witwasronde vanaf de start vastlegt, en een sleutel per bezitsrij.
--   witwas.ref       waarmee gewassen wordt: de zaak (route zaak), het bezit-id van de auto (route auto), het pand (vastgoed)
--   witwas.dag       speldag (05:00 Amsterdam) van de start, voor het dagplafond per route
--   witwas.plan      de uitkomst, getrokken bij de start: {uitkomst, wit, zwartTerug, fiod}; gaat nooit naar de browser
--                    zolang de ronde loopt. Verversen verandert dus niets (ontwerp 01 §10).
--   witwas.uitbetaald_op  wanneer de uitkomst geboekt is; NULL = nog niet. Eén keer boeken, nooit twee keer.
-- Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

ALTER TABLE witwas
  ADD COLUMN ref VARCHAR(32) NULL AFTER route,
  ADD COLUMN dag DATE NULL AFTER klaar_op,
  ADD COLUMN plan JSON NULL AFTER status,
  ADD COLUMN uitbetaald_op DATETIME(3) NULL AFTER plan,
  ADD KEY k_dag (account_id, route, dag);

ALTER TABLE bezit ADD KEY k_soort (soort, account_id);
