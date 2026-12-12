-- Migratie 061 (integrator ronde 2, 12 dec): vluchten na een mislukte klus (01 §7.2). Een vluchtticket staat in klus_ticket met
-- soort 'vlucht' (ref = de klus, uitslag._start = straf, sterren, kleding, auto's). Alleen de lijst van soorten verandert;
-- er komen geen sleutels of controles bij (voorvoegsel m61_ als dat ooit wel gebeurt).
ALTER TABLE klus_ticket MODIFY soort ENUM('klus','huurmoord','dealen','missie','ontsnap','training','familie','vlucht') NOT NULL;
