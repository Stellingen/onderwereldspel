-- Migratie 011 (M1, integrator): het plafond van elk saldo gaat van 1e17 naar 1e15 cent (besluit van de groepseigenaar,
-- FEITEN §1). 1e15 ligt ruim binnen 2^53, zodat JavaScript elk saldo en de som van twee saldi exact telt. De code weigert
-- dit al in server/lib/boek.js (gedeeld/grenzen.js SALDO_MAX, uit gedeeld/regels/eenheden.js PLAFOND_CENT); deze controle
-- is de laatste grens in de database. 001-basis.sql blijft zoals hij gedraaid is.

ALTER TABLE tegoed DROP CONSTRAINT c_teg_max;

ALTER TABLE tegoed ADD CONSTRAINT c_teg_max CHECK (zwart <= 1000000000000000 AND kluis <= 1000000000000000
                                                   AND bank <= 1000000000000000);
