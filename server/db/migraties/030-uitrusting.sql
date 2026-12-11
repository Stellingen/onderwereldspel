-- Migratie 030 (M3-07): de kast (ontwerp 06 §6.7 en §6.8, FEITEN §5 "outfit telt mee na 60 s" en §8).
--   kast          één rij per speler. aan: wat je draagt ({plek: {id, variant}}), toon: uiterlijk los van effect (per plek een
--                 ander stuk dat je hebt, of false = verbergen), sinds: wanneer je dit aantrok.
--                 telt / telt_sinds: de outfit die er vóór de laatste wissel minstens 60 s aan was. Een klus die binnen
--                 60 s na een wissel start, rekent met `telt` (server/routes/winkel.js kastVoorKlus).
--                 outfits: bewaarde outfits [{naam, aan, toon}], 2 / 4 / 6 plaatsen (gedeeld/regels/lid.js `outfits`);
--                 wat boven het aantal van je lidmaatschap staat, blijft bewaard en te dragen (D52).
-- Kleding die je hebt staat in `bezit` (soort 'kleding', ref = id van het stuk, data = {variant, munt, betaald, t}); kopen
-- en terugverkopen gaan met een regel in het grootboek (winkel_koop, winkel_verkoop).
-- Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

CREATE TABLE kast (
  account_id INT UNSIGNED PRIMARY KEY,
  aan JSON NOT NULL,
  toon JSON NOT NULL,
  sinds DATETIME(3) NOT NULL,
  telt JSON NOT NULL,
  telt_sinds DATETIME(3) NOT NULL,
  outfits JSON NOT NULL,
  bijgewerkt_op DATETIME(3) NOT NULL,
  CONSTRAINT m30_kast_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  CONSTRAINT m30_kast_json CHECK (JSON_VALID(aan) AND JSON_VALID(toon) AND JSON_VALID(telt) AND JSON_VALID(outfits))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE bezit ADD KEY m30_bz_kleding (account_id, soort, ref, sinds);
