-- Onderwereld: migratie 002 (M0-05), het bevroren verhaal De Bezorger (BOUWPLAN §3.2 punt 5 en 6).
-- De tabel verhaal_stand en de sessiesoort 'verhaal' staan al in 001-basis.sql. Deze migratie legt alleen de grens van de
-- verhaalstand vast in de database, naast de controle in server/verhaal/compat.js: hooguit 1 MB (FEITEN, 02 §3.1).
-- Geen nieuwe tabellen. Een gedraaide migratie verander je nooit; wijzigen = nieuw bestand.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE verhaal_stand
  ADD CONSTRAINT c_vs_grootte CHECK (LENGTH(stand) <= 1048576);
