# Onderwereld

Een maffia-klikspel in de browser met accounts: begin onderaan en werk je op tot Peetvader. Alleen spelgeld, niets te winnen
of uit te betalen. Dit is de nieuwe versie (tak `werk/revamp`); de oude `server.js` en de oude pagina's zijn uit de repo.

## Stand (19 december)

- **Klikspel** (`/game`, `public/klik/`): klussen met 18 klusminigames en de actiespellen (rennen, plankgas, carjacken,
  ontsnappen, bajeswerk, verhoor, oefenen, huurmoord, slag), casino, bezit, families, auto's, bank en de rest. De regels van
  de minigames staan in `gedeeld/mg/` en de server speelt elke uitslag na.
- **Personage**: één man in vijf leeftijden (de leeftijd volgt je rang), getekend in `public/klik/src/persoon/man/`, met
  172 kledingstukken op vijftien plekken (`gedeeld/persoon/catalogus.js`). Hij beweegt in elke minigame (lopen, rennen en
  sluipen in 16 beelden, eigen bewegingen per spel) en leeft in kast, winkel, maker en kapper. Oude kleding die niet meer
  bestaat, verdwijnt stil uit kast en outfits; wie dan niets draagt, krijgt de startkleren.
- **Verhaalmodus** (`/verhaal`, `public/verhaal.html`, `public/js`, `public/stad`): staat los van het klikspel.
- **Pixelstad** (`public/stad2/`) ligt stil tot 25 december.
- **Website** (`/`, `public/site/`) met registreren en inloggen.

Live staat het spel offline (sinds 19 december); zie `docs/revamp/livegang-stappen.md` voor uitrollen en terugdraaien.

## Draaien

```
npm ci
bash scripts/dev-revamp.sh 3101        # lokale MariaDB op /tmp/claude-0/ow-dev, database onderwereld_revamp, eigen geheimen
```

Productie (Railway, `railway.json`): pre-deploy `node scripts/voor-uitrol.js` (database maken en migreren), start
`node --max-old-space-size=256 server/index.js`, healthcheck `/api/gezond`. Node 22 (`.node-version`), MySQL 8 in productie,
MariaDB lokaal; beide worden getest. Wat niet mee de uitrol in gaat, staat in `.dockerignore`.

## Testen

```
npm test               # eenheid, server, verhaal, speel, speel/mg, visueel (eigen database ow_test, testserver op 3199)
npm run test:snel      # eenheid en server
npm run test:een -- tests/server/auth.test.js
npm run test:alles     # ook aap, stromen, lang, sim, prestatie
npm run sim -- --streng
npm run casino:sim
```

Tegen MySQL 8: `OW_TEST_SOCKET=<socket> npm run test:snel`. De laatste stand van de tests staat in
`docs/revamp/bouw/teststand.md`.

## Mappen

| Map | Wat |
|---|---|
| `server/` | Express-server (`index.js`), routes, migraties (`db/migraties`), taken |
| `gedeeld/` | regels die server en browser allebei gebruiken: minigames, catalogus, balans, casino, teksten |
| `public/klik/` | het klikspel (bundels uit `bundels.json`) |
| `content/` | juridische teksten en nieuws |
| `scripts/` | testharnas, uitrol, simulaties, beeldscripts |
| `docs/revamp/` | bouwplan, feiten, besluiten, verslagen van de bouwers |
