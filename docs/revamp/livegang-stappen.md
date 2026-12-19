# Livegang in de testfase: stappen voor de groepseigenaar

Doel: het spel draait op https://mob.lunxa.com voor de eigenaar en zes testers. Er is nog niet geadverteerd en de eigenaar
hoeft niets aan te leveren: geen sleutels, geen bedrijfsgegevens, geen code. Dat regelt de testfase (`OW_TESTFASE=aan`):

- Open punten van de eigenaar (bedrijfsnaam, KvK, e-mailadressen en dergelijke) houden de server niet tegen. Een regel met
  zo'n punt valt weg; de voet zegt "Bedrijfsgegevens volgen bij de opening."; voorwaarden en privacy beginnen met
  "Concept, nog niet volledig".
- Niets wordt geïndexeerd: `noindex` op elke pagina, robots.txt sluit alles uit, geen sitemap, geen gestructureerde gegevens.
- Een klein lintje "Testversie" linksonder op de site en een chip "Testversie" op Start en bij Jij in het spel.
- Betalen staat altijd uit, ook als `OW_BETAAL` iets anders zegt.
- De drie sleutels (`OW_GEHEIM`, `OW_SLEUTEL`, `OW_CASINO_SLEUTEL`) maakt de server zelf bij de eerste start en bewaart hij in
  de database (tabel `server_sleutels`, migratie 063). Zie "Wat de sleutels in de database betekenen" onderaan.

Zonder `OW_TESTFASE` is productie precies zo streng als voorheen: zonder sleutels of met een open punt start de server niet.

Proef lokaal (19 december, I2): kopie zonder de mappen uit `.dockerignore` van de stand vóór de eenvoudronde (39 MB plus
6,6 MB `npm ci --omit=dev`), lege database op MySQL 8.0.46 via `OW_DB_URL`, testfase, geen sleutels, TLS-rand zoals Railway.
Pre-deploystap 1,9 s (21 migraties, tweede keer "Niets te doen"), gezond na 5 s. Met Chromium: registreren, Wie ben jij,
klus met minigame (speler in beeld, 0 ontbrekende beelden), vier snelle klussen, Uitrusting kopen en aantrekken, kapper
(200), casino, `/verhaal/start` (De Bezorger), daarna 5 minuten klussen: 446 verzoeken, geen 4xx/5xx, geen consolefout
behalve Google Fonts op `/verhaal/start` (verhaalmodus; in de proef afgebroken, live bereikbaar). Server na 30 minuten:
heap na opruimen 25 tot 28 MB, RSS 312 tot 334 MB (met inspector). Bundels (brotli): kern.js 206 KB, klik.css 19,7 KB
(92 KB onverpakt), mg.js 44,7 KB plus de grootste minigamegroep 39,8 KB, casino.js 28,7 KB, persoon.js 160 KB: binnen de
budgetten. Hersteld: `server/index.js` gaf `env` niet door, waardoor `OW_LID_GEVEN` bij de start faalde ("lid-geven start
mislukt"); dezelfde fout zit in tak `uitrol` (97f9b4d).

Laatste proef (19 december 23:00, I4): stand na de slotblik (migraties tot en met 065), MySQL 8.0.46, lege database,
testfase, geen sleutels, TLS-rand. Pre-deploystap 1,9 s, tweede keer "Niets te doen". Registreren, klussen met Speel en Snel,
casino (bevestigen, Suikerbaron met ante), beheer (inloggen en de app koppelen) en tien minuten klussen: 400 verzoeken, in het
spel geen fout. `OW_BEHEER` en `OW_LID_GEVEN` werkten na een herstart. Geheugen zonder inspector: RSS 207 MB na de start,
274 MB na 14,5 minuten.

Let op bij de eerste start na deze stand: migratie 065 (casinokaart) moet draaien; dat doet de pre-deploystap vanzelf.

Eerdere proef (18 december, lege database, `NODE_ENV=production`, testfase, geen sleutels in de omgeving, achter een
TLS-rand die `x-real-ip` en `x-forwarded-proto` zet zoals Railway): pre-deploystap 0,3 s, gezond na 3,5 s (de healthcheck wacht
120 s), heap na vijf minuten spelen 23 MB na opruimen (grens 256 MB; het hele proces ongeveer 240 MB RSS), netjes gestopt op
SIGTERM binnen 1,5 s met code 0, en na een herstart werkte de sessie van voor de herstart nog.

## Schone start (19 december): nieuwe lege database en een nieuw beheeraccount

De livegang begint met een lege database: alle oude spelers, spelstanden, sessies en logboeken blijven achter. Daarvoor
wordt niets gewist; je wijst de server een nieuwe naam aan.

1. Zet in `OW_DB_URL` een database die nog niet bestaat: `.../onderwereld5` in plaats van `.../onderwereld4` (tabel
   hieronder). De pre-deploystap (`node scripts/voor-uitrol.js`) maakt hem aan en draait alle migraties; in het log staat
   dan elke migratie als `gedraaid`. In de testfase maakt de server bij de eerste start ook nieuwe sleutels in die database,
   dus iedereen is uitgelogd en elk oud account is weg. `onderwereld4` (en de oude database van het oude spel) blijven
   onaangeroerd staan; weggooien kan later, als niemand ze nog nodig heeft.
2. Na de deploy registreert de eigenaar zich gewoon in het spel op https://mob.lunxa.com, met zijn eigen wachtwoord en
   een geboortejaar van 18 of ouder. Bewaar de herstelcode.
3. Pas dan zet je in Railway `OW_BEHEER` op zijn straatnaam (of gebruikersnaam), bijvoorbeeld `OW_BEHEER=Bolle`.
   Railway start de server opnieuw; bij het opstarten krijgt dat account de rol eigenaar (in het log:
   `beheerder uit de omgeving ... "uitkomst":"gegeven"`, en een regel `rol` in het logboek van het paneel). Het werkt
   alleen voor een account dat op dat moment al bestaat: zet de variabele dus pas na het registreren (staat er
   `"uitkomst":"geen"`, registreer dan eerst en herstart). Meer beheerders: namen met `;` ertussen.
4. Ga naar https://mob.lunxa.com/beheer, vul gebruikersnaam en wachtwoord in en laat de code leeg. De eerste keer toont
   het paneel een sleutel: zet die in een authenticator-app (Google Authenticator, Microsoft Authenticator, 1Password; op
   de telefoon kan het ook met de link eronder) en vul de code van 6 cijfers in. Vanaf dan logt de beheerder in met
   wachtwoord en code. Nergens staat een wachtwoord in een instelling of in code.
5. `OW_BEHEER` mag blijven staan (een account dat al beheerder is, verandert niet). Iemand weer gewone speler maken gaat
   niet via deze variabele: haal de naam weg en zet in de database `UPDATE accounts SET rol = 'speler', totp_geheim = NULL
   WHERE naam_klein = '<naam>'`.

## 1. Vooraf (in de repo, door de groepseigenaar)

1. `npm test` groen op `werk/revamp` (of de bekende rode tests benoemd en geaccepteerd).
2. Samenvoegen naar `main` en pushen. Controleer in Railway bij de dienst onder Settings → Source dat hij `main` volgt.
3. Wat al in de repo klaarstaat en niet meer hoeft:
   - `railway.json`: pre-deploy `node scripts/voor-uitrol.js` (maakt de database als hij er niet is en draait de migraties,
     in één opdracht: Railway voert een opdracht met `&&` niet altijd via een shell uit), start
     `node --max-old-space-size=256 server/index.js`, healthcheck `/api/gezond` met 120 s, herstarten bij een fout (5 keer).
   - `package.json` `"start"` en `Procfile` starten `server/index.js`. De oude `server.js` is uit de repo; `npm start` start
     dus altijd de nieuwe server.
   - `.dockerignore` houdt `docs`, `tests`, `scripts/beeld`, `scripts/lp-rec`, `node_modules` en `.git` buiten de uitrol.
   - `.node-version` zegt 22 (daar is alles op getest); Railpack leest dat bestand.
   - `server/config.js` verkiest `OW_DB_URL` boven `MYSQL_URL`. Een oude `MYSQL_URL` naar de oude database mag dus blijven
     staan; de nieuwe server kijkt er niet naar zodra `OW_DB_URL` er is.

## 2. Variabelen in Railway (bij de dienst van het spel)

Zet deze, allemaal niet geheim:

| Variabele | Waarde |
|---|---|
| `NODE_ENV` | `production` |
| `OW_TESTFASE` | `aan` |
| `SITE_URL` | `https://mob.lunxa.com` |
| `IP_HEADER` | `x-real-ip` |
| `OW_BETAAL` | `uit` |
| `OW_DB_URL` | `mysql://${{MYSQLUSER}}:${{MYSQLPASSWORD}}@${{MYSQLHOST}}:${{MYSQLPORT}}/onderwereld5` (schone start, zie boven) |
| `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` | `10` |
| `OW_BEHEER` | pas na het registreren: de straatnaam van de eigenaar, bijvoorbeeld `Bolle` (zie Schone start) |
| `OW_LID_GEVEN` | optioneel: lidmaatschap geven bij de start, bijvoorbeeld `Bolle=hr:365` (High roller, 365 dagen) |

Over `OW_DB_URL`: dit is de nieuwe lege database `onderwereld5` op dezelfde MySQL-dienst (schone start; `onderwereld4` was
de spelstand sinds 18 december, `onderwereld3` een lege mislukte poging); de oude database van het oude spel blijft onaangeroerd.
De pre-deploystap maakt hem aan. `${{MYSQLUSER}}` en de rest werken zo als die variabelen bij de dienst van het spel zelf
staan (zoals nu, omdat `MYSQL_URL` er ook staat). Staan ze alleen bij de MySQL-dienst, schrijf dan
`${{MySQL.MYSQLUSER}}` enzovoort, met de naam van die dienst zoals Railway hem toont. Gebruik bij voorkeur de interne host
(`MYSQLHOST`, `*.railway.internal`), niet de publieke proxy. De gebruiker moet een database mogen aanmaken (de standaard
`root` van Railway mag dat).

Zet **niet**: `OW_GEHEIM`, `OW_SLEUTEL`, `OW_CASINO_SLEUTEL` (die maakt de server in de testfase zelf).

Haal weg als ze er staan: `OW_TEST` (met `NODE_ENV=production` start de server dan niet), `OW_DEV`, `OW_ONDERHOUD` (of zet
hem op `0`), `JWT_SECRET` en `ADMIN_USERS` (van de oude server; de nieuwe leest ze niet, maar ze horen er niet meer).

Wat de eigenaar zelf zet: niets voor de testfase. Pas voor de openbare lancering: de bedrijfsgegevens in
`gedeeld/site/feiten.js` (via de bouwers), de mailvariabelen `OW_MAIL_API_URL`, `OW_MAIL_API_SLEUTEL`, `OW_MAIL_VAN`, en
de sleutels in de omgeving (zie onderaan). Zonder mailvariabelen gaat er geen mail uit; wachtwoord vergeten werkt dan
alleen met de herstelcode die je bij het registreren krijgt. Zeg dat tegen de testers.

## 3. De dienst terugzetten van de offline-melding

Sinds 19 december 11:25 staat de dienst offline (startopdracht `echo`, herstarten `Never`); daarvoor draaide even het oude
spel (commit 4c9281e, startopdracht `node server.js`). Voor het nieuwe spel, in Railway bij de dienst onder Settings → Deploy:

1. **Custom Start Command**: leegmaken (de offline-melding weg), zodat `railway.json` geldt.
2. **Pre-deploy Command**: leegmaken als daar iets staat; `railway.json` zet `node scripts/voor-uitrol.js`.
3. **Restart Policy**: `On Failure`, hooguit 5 keer (staat in `railway.json`; staat het in het scherm op `Never` of op iets
   anders, zet het terug of maak het leeg).
4. **Healthcheck Path**: `/api/gezond`, timeout 120 s (ook uit `railway.json`).
5. Controleer onder Settings → Networking dat `mob.lunxa.com` aan deze dienst hangt.
6. Deploy (of wacht op de deploy na de push naar `main`). Bij de deploy staat onder Details de startopdracht
   `node --max-old-space-size=256 server/index.js`; staat er iets anders, dan wint nog een instelling uit het scherm.

## 4. Na de uitrol controleren

1. In de logboeken van de deploy: de pre-deploystap eindigt met `gedraaid 063-sleutels.sql` (de eerste keer) of
   `Niets te doen`; daarna `geheimen uit de database (testfase)`, `database verbonden` en `server luistert`. Geen
   sleutelwaarden in het log (de server drukt ze nooit af).
2. https://mob.lunxa.com/api/gezond geeft `{"ok":true}`.
3. https://mob.lunxa.com/robots.txt is `User-agent: *` en `Disallow: /`; `/sitemap.xml` geeft 404.
4. De startpagina toont linksonder "Testversie"; de kopteksten hebben `Strict-Transport-Security` en
   `X-Robots-Tag: noindex, nofollow`.
5. Registreren met een testaccount, "Wie ben jij?", Start met de chip "Testversie", één klus, Jij met de chip, het casino
   (alleen met een geboortejaar van 18+), `/verhaal/start` opent De Bezorger, uitloggen en `/game` stuurt naar inloggen.
6. Een herstart (Railway → Restart) en daarna nog ingelogd: de sleutels komen uit de database en blijven gelijk.
7. Beheeraccount: zie Schone start, stap 2 tot 4 (registreren, `OW_BEHEER`, op /beheer de app koppelen). De oude weg kan
   nog: `railway ssh` in de dienst en daar `node scripts/maak-beheerder.js <naam> --eigenaar` (drukt de sleutel voor de app
   af). `railway run` vanaf je eigen computer kan de interne databasehost niet bereiken.

## 5. Terugdraaien

- Snel: in Railway bij Deployments de vorige deploy kiezen en Redeploy (of Rollback). De databases `onderwereld5` en
  `onderwereld4` blijven staan (terug naar de stand van 18 december: `OW_DB_URL` weer op `onderwereld4`); de oude database is nooit aangeraakt.
- Terug naar de offline-melding: de oude Custom Start Command weer invullen en opnieuw deployen.
- Alles weg: `OW_DB_URL` weghalen en de databases `onderwereld4` en `onderwereld5` pas verwijderen als niemand ze meer nodig heeft.
- Terug naar het oude spel: startopdracht `node server.js`, healthcheck `/api/health`, herstarten `On Failure`, en
  commit 4c9281e opnieuw uitrollen (niet naar `main` pushen zolang dat zo moet blijven).
- Tijdelijk dicht zonder terugdraaien: `OW_ONDERHOUD=1` (alles 503 behalve `/api/gezond`).

## Wat de sleutels in de database betekenen

In de testfase staan de sleutels in dezelfde database als de gegevens die ermee beschermd worden (sessies, versleutelde
velden zoals het TOTP-geheim van beheer, de casinozaden). Wie de database in handen krijgt, heeft dus ook de sleutels. Voor
een test met zeven mensen, zonder echt geld en zonder geadverteerd adres, is dat goed genoeg. Vóór de openbare lancering
gaan de sleutels naar de omgeving, en wel **dezelfde** waarden: nieuwe sleutels zouden iedereen uitloggen en versleutelde
gegevens onleesbaar maken.

Zo verhuis je ze, zonder dat iets breekt:

1. `railway ssh` in de dienst van het spel. Druk daar de drie waarden af (alleen in je eigen terminal, nergens anders
   plakken dan in Railway):
   `node -e "const p=require('mysql2/promise').createPool(process.env.OW_DB_URL);p.query('SELECT naam, HEX(waarde) AS w FROM server_sleutels').then(([r])=>{for(const x of r)console.log(x.naam+'='+x.w.toLowerCase());return p.end()})"`
2. Zet ze in Railway als variabelen `OW_GEHEIM`, `OW_SLEUTEL` en `OW_CASINO_SLEUTEL` (als sealed variable). Waarden uit
   de omgeving gaan altijd voor.
3. Deploy. In het log staat nu niet meer `geheimen uit de database`. Controleer dat een bestaande sessie nog werkt.
4. Pas daarna de rijen weg: `DELETE FROM server_sleutels;` (dan staan de sleutels niet meer naast de gegevens).
5. Voor de echte opening: de open punten invullen, `OW_TESTFASE` weghalen (of `uit`), en de stappen van BOUWPLAN §9 volgen.
   Zonder testfase start de server alleen als alles is ingevuld; zo kan de openbare site niet per ongeluk met gaten live.
