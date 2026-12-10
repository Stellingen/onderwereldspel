-- Migratie 012 (M1-06): wat de bronnen op de server nog misten (ontwerp 01 §4.1, §7.3 en §14.1).
--   bron.pot_w            de pot Uitgerust, op hetzelfde tijdstip als energie_t (tot één volle tank)
--   justitie.arrestaties  tijdstippen (ms) van de arrestaties in de laatste 24 uur, voor de recidive op de celstraf
-- Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

ALTER TABLE bron ADD COLUMN pot_w DOUBLE NOT NULL DEFAULT 0 AFTER energie_t;

ALTER TABLE justitie ADD COLUMN arrestaties JSON NULL AFTER aangiftes;
