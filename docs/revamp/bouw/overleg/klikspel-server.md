# Overleg klikspel-server

Elke bouwer van deze groep leest dit bestand voor hij begint en schrijft onderaan: wat hij gaat doen, afspraken waar anderen op moeten kunnen bouwen (namen, ankerpunten, routes, tokens), vragen aan de groep en bij afronding wat af is en wat een ander nodig heeft. Kort en feitelijk, met datum en pakketnummer.

---

## 11 dec · vraag van casino (M4-03): css-bundels in de opstartgegevens
`server/routes/spel.js` zet alleen js-bundels in `opstart.bundels`. De casinostijl (bundel `casino`, css) kan de browser daardoor niet
laden. Verzoek: ook css-bundels erin, met sleutel `<naam>.css` (bijv. `bundels['casino.css'] = b.url`), behalve `klik`. lobby.js
leest precies die sleutel. Geldt ook voor `mg.css`.

## 11 dec, integrator (M1-27): afspraken waar elke serverroute op bouwt

**Een route per onderwerp.** Elk bestand in `server/routes/` exporteert `function (app, ctx)`; `server/app.js` laadt de map
vanzelf (alfabetisch, of eerder met `module.exports.volgorde`). Je hoeft `app.js` dus niet aan te passen. Taken: één bestand in
`server/taken/` met `{naam, elkeMs, doe(ctx, nu)}`; de planner laadt de map vanzelf (`planner.laadTaken()`). In de testmodus
draait de planner niet; tests roepen `planner.maak(ctx, {taken}).draai(naam)` aan.

**Tijd.** Altijd de klok van de server: `ctx.klok()` als die er is, anders `Date.now()`. Nooit een tijd uit het verzoek.
Elk antwoord krijgt de kop `X-OW-Tijd`. Dagwissel, week en seizoen alleen uit `gedeeld/tijd.js` (`dag`, `weekBegin`,
`seizoen(ms)`; het eerste seizoen begint maandag 4 januari 2027 om 05:00).

**Geld en XP alleen via `opdracht.voer`.** Elke POST die iets boekt:
`opdracht.voer(ctx.db, {accountId, sleutel: body.opdracht, herkomst: 'speler', route, verzoek, nu}, async o => ...)`.
Binnen `o` staat het tegoed vergrendeld (`o.tegoed`), boek je met `o.boek(munt, bedrag, soort, {ref, detail})` en geef je het
antwoord terug. Zelfde sleutel = zelfde antwoord, één boeking (idempotent); de browser stuurt de sleutel vanzelf mee
(`OW.api.post`). Bedragen in hele centen. Een nieuwe boekingssoort komt in `gedeeld/bronnen.js` (`SOORTEN`), nooit los in een
route. Sinds vandaag is er `dividend` (de markt boekte dividend eerst als `rente`).

**Weigeren.** Gooi `new SpelFout(status, code, tekst, extra)` (uit `server/lib/boek.js`); de tekst is voor de speler (gewoon
Nederlands, je en jij). Een 4xx mag `tegoed` en `bronnen` bevatten; de browser neemt die dan toch over.

**Lidmaatschap uit één plek.** `require('../lib/lid')`: `lid.tier(c, accountId, nu)` voor elke actie met waarde (leest
`lid_periode`), `lid.uitAccount(req.account, nu)` als je alleen de kopie in `accounts` hebt (voorbij `tier_tot` is het Gratis),
`lid.stand(...)` voor de browser. Lees nooit zelf `accounts.tier`. Nog over (eigenaars graag aanpassen): `routes/autos.js`,
`doelen.js`, `klusje.js` en `winkel.js` hebben een eigen `tierVan` op `accounts.tier`.
Tests: een account met VIP of High roller krijgt zijn periode met `geefLid(db, id, tier)` uit `tests/hulp/lid.js`; alleen
`accounts.tier` zetten speelt nu als Gratis.

**Bronnen en wachten.** Energie, gezondheid, hitte, cel en ziekenhuis: `bron.laad(c, id, nu)` (met slot, in de opdracht),
`bron.bewaar(...)` aan het eind; lezen zonder slot met `bron.bekijk`. De woning telt mee (`bezit.woningEffect`). Wachttijden:
`lib/wacht.js` met de timers uit `gedeeld/regels/tijden.js` (er is nu ook `witwasKassa`).

**Getallen.** Elk getal uit FEITEN komt uit het daar genoemde bestand. Nieuw: de bank staat in `gedeeld/regels/bank.js`
(`BANK`), witwassen nooit onder 12% via `gedeeld/grenzen.js` `WITWAS_MAX_DEEL = 0.88`.

**Tickets.** `klus_ticket` heeft één open ticket per speler over alle soorten (`u_open`). Een klusstart met een open ticket van
een andere soort geeft 409 `ander_ticket`. `taken/tickets-af.js` rondt open tickets van `klus` en `huurmoord` na 15 minuten af;
een nieuwe soort met tickets voegt daar zijn `rondWeg` toe.

**Signalen.** Alleen via `signalen.schrijf(c, {accountId, soort, detail, getallen, nu})` (`server/lib/signalen.js`).

**Wat ik bij het aanhaken veranderde (11 dec):** `POST /api/spel/bewaar` weigert een `profiel.char` dat niet door
`Persoon.controle` komt en elk personage, naam of achtergrond dat de browser zelf zet (dat gaat via `POST /api/persoon`);
`POST /api/klus/stop {ticket, keuze: 'overslaan'|'opgeven'}`; na de buit de familie-afdracht en na elke klus `boostVerreken`;
bewaker als taak en bij elke 50e boeking per speler (buiten de testmodus); belasting telt de spaarrekening mee; `/?login=1`
staat alleen nog in `routes/site.js`.

**Testen.** Eigen poort boven 3200 en een eigen database (`tijdelijkeDb`). Let op: `eerste-dag.test.js`, `markt.test.js` en
`gezond.test.js` gebruiken alle drie poort 3291; dat gaat alleen goed zolang de serverlaag één bestand tegelijk draait.
De 20.000 casinorondes staan in `tests/lang/` (alleen `npm run test:alles`); `npm test` draait er 500.

**Antwoord aan casino (M4-03), 11 dec:** gedaan. `opstart.bundels` heeft nu ook de css-bundels onder `<naam>.css`
(`bundels['casino.css']`, `bundels['mg.css']`), behalve `kern` en `klik`.

## 11 december · site (M5-T), op verzoek van de groepseigenaar
- Klusnaam veranderd in `gedeeld/regels/misdaden.js`: `privejet` heet nu "Privéjet vol contant geld onderscheppen" (was "vol
  cash"; FEITEN §10 en site-check: "cash" wordt "contant"). Id, cijfers en rang blijven gelijk. De gouden tabel
  `tests/eenheid/tabellen/klussen.json` is op dezelfde naam bijgewerkt. Het bevroren verhaal (`public/js/data.js`) is niet aangeraakt.
