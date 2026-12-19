-- Migratie 065 (C1, 19 december): de casinokaart stijgt weer met wat je inzet en verhoogt je hoogste inzet (gedeeld/casino/
-- casino-data.js KAART). kaart_stand = alles wat je ooit inzette in centen, × de factor van je lidmaatschap op het moment van
-- inzetten (lid.js casinoLimiet). Wordt bijgewerkt bij elke afgeronde gewone ronde, in dezelfde transactie als de dagtabel.
-- Bestaande spelers krijgen hun inzet tot nu toe (zonder factor) uit casino_speler_dag; de kaart volgt daaruit.
ALTER TABLE casino_speler ADD COLUMN kaart_stand BIGINT UNSIGNED NOT NULL DEFAULT 0 AFTER kaart;

UPDATE casino_speler sp JOIN (SELECT account_id, SUM(ingezet_wit + ingezet_zwart) AS s FROM casino_speler_dag GROUP BY account_id) d
  ON d.account_id = sp.account_id SET sp.kaart_stand = GREATEST(0, d.s);

UPDATE casino_speler SET kaart = CASE
  WHEN kaart_stand >= 1200000000 THEN 5 WHEN kaart_stand >= 300000000 THEN 4 WHEN kaart_stand >= 75000000 THEN 3
  WHEN kaart_stand >= 15000000 THEN 2 WHEN kaart_stand >= 2500000 THEN 1 ELSE 0 END;
