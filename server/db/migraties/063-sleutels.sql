-- Migratie 063 (U1, testfase): sleutels van de server in de database, alleen voor de testfase (OW_TESTFASE=aan).
-- Ontbreken OW_GEHEIM, OW_SLEUTEL of OW_CASINO_SLEUTEL in de omgeving, dan maakt de server ze bij de eerste start
-- (server/lib/sleutels.js) en leest hij ze daarna hier terug. Waarden uit de omgeving gaan altijd voor.
-- Eén rij per naam; twee processen die tegelijk starten voegen in met INSERT IGNORE en lezen daarna dezelfde rij terug.
-- Vóór de openbare lancering gaan de sleutels naar de omgeving (docs/revamp/livegang-stappen.md).
CREATE TABLE server_sleutels (
  naam VARCHAR(40) NOT NULL,
  waarde VARBINARY(64) NOT NULL,
  gemaakt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT m63_pk_server_sleutels PRIMARY KEY (naam)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
