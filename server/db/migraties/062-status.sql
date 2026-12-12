-- Migratie 062 (A2-9, 12 dec): statusbezit (gedeeld/data/status.js; speedboot, renpaard, kunst, jacht, eiland). Het staat in
-- `bezit` met soort 'status' (ref = het ding, aantal = hoeveel), telt niet als vermogen en is niet te verkopen. Alleen de
-- lijst van soorten verandert; geen sleutels of controles erbij (voorvoegsel m62_ als dat ooit wel gebeurt).
ALTER TABLE bezit MODIFY soort ENUM('zaak','pand','auto','woning','uitrusting','kleding','spul','status') NOT NULL;
-- (de ranglijst "Aanzien" leest het grootboek per soort en tijd: daar is k_soort_t uit 001 al voor)
