-- Migratie 028 (M2-12 en M2-05): lidmaatschap fase 0 en de bewaker.
--   lid_periode.bron     + 'proef': de proefweek High roller (7 dagen, één keer per account, zelf te starten vanaf
--                        Sjacheraar; accounts.proef_gebruikt bestaat al)
--   lid_periode.ingetrokken_op / ingetrokken_door
--                        beheer trekt een periode in: hij telt vanaf dat moment niet meer mee. De rij blijft staan
--                        (geschiedenis); een periode die nog moest beginnen, telt daardoor ook nooit.
--   m28_lp_actief             de vraag "welke periode loopt nu" per account (server/lib/lid.js)
--   cadeaucodes.m28_cc_partij_acc  één code per partij per account controleren zonder de hele partij te lezen
--   signalen.m28_sig_soort     open signalen per soort voor beheer (server/lib/signalen.js)
-- Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

ALTER TABLE lid_periode
  MODIFY bron ENUM('abonnement','los','cadeau','code','beheer','compensatie','proef') NOT NULL,
  ADD COLUMN ingetrokken_op DATETIME(3) NULL AFTER door,
  ADD COLUMN ingetrokken_door INT UNSIGNED NULL AFTER ingetrokken_op,
  ADD KEY m28_lp_actief (account_id, van, tot);

ALTER TABLE cadeaucodes ADD KEY m28_cc_partij_acc (partij, gebruikt_door);

ALTER TABLE signalen ADD KEY m28_sig_soort (soort, afgehandeld, laatst_op);
