-- Migratie 051 (M4-02): open rondes van één account snel vinden (één open ronde per spel, ronde_actief, afronden).
-- Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

ALTER TABLE casino_ronde ADD KEY k_open (account_id, open_slot);
