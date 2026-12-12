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

## 11 december · M5-06 betalen fase 1: plan en afspraken
- Eigen bestanden: `server/lib/betaal/{index,plannen,nep,mollie,kern,herroep,vangnet}.js`, `server/routes/betaal.js`,
  `server/db/migraties/060-betaal.sql` (constraints `m60_…`), `tests/server/betaal.test.js`. Eén regel in `server/app.js`:
  `ctx.betaal = require('./lib/betaal').maak(ctx);` vlak voor het laden van de routes (auth.js en betaal.js delen hem).
- `OW_BETAAL` = `uit` (standaard, fase 0) | `nep` (lokaal en test, nooit in productie: dan start de server niet) | `mollie`
  (alleen met `OW_MOLLIE_SLEUTEL`; zonder valt hij terug op `uit` met een waarschuwing). Let op: `config.betaal` in
  server/config.js heeft buiten productie nog `nep` als standaard; lib/betaal leest de variabele zelf en kiest `uit`.
- Elke geslaagde betaling geeft precies één `lid_periode` via `lib/lid.js` `toekennen` (bron `los` of `abonnement`,
  `bron_id` = betalingen.id; een unieke sleutel `m60_lp_betaling` bewaakt dat). Lidmaatschap boekt geen spelgeld.
- Vangnet: `lib/betaal/vangnet.js` is een taak `{naam: 'betaal', elkeMs: 15 min, doe}`. VRAAG aan de integrator: één
  bestand `server/taken/betaal.js` met `module.exports = require('../lib/betaal/vangnet');` (de planner laadt alleen die map).
- Herroepen: `require('../lib/betaal/herroep').herroep(ctx, {betalingId, accountId, bron})` (zoals auth.js al aanroept);
  gooit niet bij een weigering maar geeft `{ok:false, code, tekst}`.

## 11 dec · servergaten van de paginabouwers (plan, afspraken, stand)
Plan: acht kleine gaten dicht, elk met een test in `tests/server/gaten.test.js` (eigen app op poort 3386, database `ow_gaten_…`).
Niet aangeraakt: klus.js, spel.js, verhaal.js, bron.js, boek.js, tijd.js en `lid.tier` (integrator).
- **`GET /api/grootboek?van=&tot=&soort=&munt=&na=`** (nieuw `server/routes/grootboek.js`; app.js laadt de map vanzelf, dus geen
  aanhaakregel nodig). Alleen eigen regels, nieuwste eerst, 50 per pagina; `volgende` is een cursor `"<t>_<id>"` voor `na`
  (bladeren op (t, id) met `k_account_t`, geen OFFSET). Standaard de laatste 90 dagen. `samenvatting.{vandaag,d7,d30,d90}` =
  `{van, munten: {zwart,kluis,bank,xp: {in, uit}}}` per speldag (wissel 05:00); casinorondes tellen mee in de samenvatting
  (inzet = uit, uitbetaling = in), niet in de lijst. 400 bij een onbekende soort of munt.
- **`GET /api/witwas`** geeft na het afronden het saldo van ná de boeking (`afronden()` zet `o.tegoed` uit de boeking).
- **`/api/bank`**: `spaar.renteMorgen` (netto, na bronheffing) = `spaarRente(laagste van vandaag, rang)`, dezelfde functie die
  `bijwerken()` bij de dagwissel boekt (er is geen aparte nachttaak voor spaarrente), plus `spaar.bronheffing`.
- **Ranglijst**: elke rij (pagina, buurt en `jij`) heeft `persoon`: het personage uit `spelstand.profiel.char` als het door
  `Persoon.controle` komt, zonder naam en achtergrond; anders `null`. Rivalen hebben een vast `persoon`
  (`Persoon.willekeurig` met een vast zaad per rivaal). Bestaande test met 10.000 spelers blijft binnen 250 ms.
- **Families**: `FAM.EISEN` in `gedeeld/data/families.js` (`eisenVan(f)`, `eisenStand(f, stand)`); `POST /api/familie/kies` weigert
  met 403 `eisen` (met de lijst). `GET /api/familie`: per familie `eisen: [{soort, nodig, tekst, heb, gehaald}]`, `account:
  {gemaakt, dagen, stoelVanaf}` en `jij.accountGemaakt/stoelVanaf`. VOORSTEL (staat niet in FEITEN of 01; graag bevestigen):
  schaduw 250 klussen afgerond, nachtwacht account 10 dagen, tafel 1 × I(10) wit gewassen (€ 137.858), erven account
  21 dagen en 1.000 klussen. Alles voor gratis spelers haalbaar rond de dag dat ze de rang halen.
- **Straatnaam** via `POST /api/persoon`: na de eerste 24 uur een andere naam eens per 30 dagen (wachtsleutel `straatnaam` in
  `wacht`; 403 `naam_te_vroeg` met `vanaf`), zelfde naamcontrole. Uiterlijk na 24 uur blijft 403 `te_laat`. Let op M3-06:
  `routes/profiel.js` weigert een andere naam nog na 24 uur; wie dat gelijk wil trekken, gebruikt `ED.NAAM_WACHT`/`ED.NAAM_MS`.
- **Stand**: `stand-schema` versie 2; geluid begint op `[0.6, 0.6, 0.6]`. `migreer()` zet een v1-stand met precies de oude
  beginwaarden `[1, 0.8, 0.6]` om; een eigen keuze blijft. Een v1-stand van een oude browser wordt nog aangenomen.
- `jij-trainen.js` meldt de pagina `jij` niet meer (de echte staat in `jij.js`).

## 11 dec · M3-08/M3-09 (achtergrond, kapper, kliniek, tatoeëerder): plan en verzoeken
- Nieuw `server/routes/uiterlijk.js` (laadt vanzelf; geen regel in app.js nodig). Alles met geld via `opdracht.voer`.
- Opslag zonder migratie: de achtergrond staat in `spelstand.profiel.char.achtergrond` (rev + 1, de browser krijgt `{rev, stand}`);
  de tijden in `wacht`: `achtergrond:gratis` (72 uur na de eerste keuze), `achtergrond:wissel` (30 dagen), `achtergrond:actief`
  (24 uur na een betaalde wissel).
- **Verzoek aan de eigenaar van `gedeeld/bronnen.js`**: soorten `uiterlijk` (kapper, kliniek, tatoeëerder) en `achtergrond`
  (wissel). Tot ze er zijn boek ik als `winkel_koop` met `detail.zaak`; de route kiest vanzelf de nieuwe soort zodra die bestaat.
- **Verzoek aan de eigenaar van `routes/klus.js`**: het achtergrondeffect meenemen bij de klusstart, net als `kastVoorKlus`:
  `const a = await require('./uiterlijk').achtergrondVoorKlus(o.c, id, o.nu, k.soort)`; dan `achtergrond: a.eff.kans` in
  `K.kans`, en `a.eff.buit/heat/xp` naast de kleding (buiten het kledingplafond, D58), `a.regels.pakkans` op de pakkans,
  `a.regels.schade` op de schade, `a.regels.boete` op de fraudeboete. Leden en gratis spelers krijgen hetzelfde.
- **Stand 11 dec (M5-06, af)**: tests/server/betaal.test.js 20/20 groen (eigen app 3540, echte server 3541/3542). Open: het
  taakbestand `server/taken/betaal.js` (zie boven) en `config.betaal` (standaard naar `uit`, of weg).

## 11 dec · M5-07 melden en contact (route in server/routes/contact.js)
- `POST /api/melden {soort: 'speler'|'naam'|'bug', over?: straatnaam, reden?, tekst?, plek?}` (sessie spel): speler en naam in
  `meldingen_speler`, een fout in `berichten` (onderwerp `fout`). Rem: 10 per dag, één per gemelde speler per 24 uur.
  Antwoord `{ok, tekst}` of `{fout, code, veld, tekst}`. Zonder script: de link `/melden?soort=…&over=…&plek=…` (pagina op de site).
- Een meldknop op het profiel, de ranglijst of de ledenlijst is één regel: `<a href="/melden?soort=speler&over=<straatnaam>&plek=ranglijst">Melden</a>`.

## 12 dec, integrator: aangehaakt (taken 10 tot 19)
- `server/index.js` luistert pas na de eerste ronde met de database (en in dev de migraties); is de database dan niet bij of
  niet bereikbaar, dan luistert hij toch, zodat `/api/gezond` 503 geeft. Opstarten duurt daardoor langer: het harnas en
  `tests/hulp/server.js` wachten nu tot 60 s.
- Klusstart legt `_start.kast` (kleding, `winkel.kastVoorKlus`) en `_start.achtergrond` (`uiterlijk.achtergrondVoorKlus`) vast;
  kans, buit, XP, hitte, pakkans, schade en boete rekenen daarmee. Dezelfde kast en achtergrond: dezelfde uitkomst voor elk lid.
- Soorten erbij in `gedeeld/bronnen.js`: `dividend`, `uiterlijk`, `achtergrond`.
- `server/routes/stad-dicht.js`: `/stad` en `/stad2` sturen tot `LID.STAD_OPENT` (25 dec 2026 12:00) naar `/game/stad`.
- `/api/huurmoord`: per contract `kans` en `voorbereidingMs`; tab Huurmoord en contracten openen allebei op Soldaat (10).
- `/api/bezit`: auto's hebben `staat`. `/api/doelen`: `reeks.dagen` = de laatste 7 dagen met `gedaan`, `pauze`, `gemist`,
  `open` (vandaag) of `leeg` (voor je eerste dag).
- Kern: `OW.bewaar.lokaal(sleutel, waarde)` is de enige schrijver van localStorage; `OW.geld.koers(p)` voor koersen.
- `server/taken/betaal.js` en `config.betaal` standaard `uit` (alleen aan met `OW_BETAAL`).

## 12 dec · M2-MG groep 5 (minigames): wat de server nodig heeft
De spellen ontsnappen, bajeswerk (4), verhoor, oefenen, het opdrachtspel van huurmoord en de slag zijn af (logica in
`gedeeld/mg/`). Aanhaakregels per pagina staan in `overleg/minigames.md` (11/12 dec, groep 5). Voor de server:
- `routes/familie.js`: niets nodig; `slag/eind` en `duel/eind` krijgen `tikken` uit `MG.huidig.staat().tikken`.
- `routes/huurmoord.js`: niets nodig; optioneel alle CONTRACTEN op spel `'sneak'` (dan speelt elk contract het opdrachtspel).
- `routes/justitie.js` mist nog: `ontsnap/start|einde` (ticket, stand `grab`, kans 35 + 0,6 × behendigheid + 30 × (s − 0,5)),
  `bajeswerk/start|einde {variant}` (stand per variant uit `OW.mg.bajeswerk.VARIANTEN[v].tabel`, rang 0) en `verhoor/start|einde`
  (stand `call`). Score nareken met `MG.controleer(stand, u, MG.stand(stand, mg))`, net als huurmoord. Tickets van een nieuwe
  soort horen in `taken/tickets-af.js` (`rondWeg`).
- Vraag aan de groepseigenaar (families.js `rondes()`): de slag is met `tegen` 200 tot 380 ms te zwaar voor de gewone speler.

## 12 dec, integrator: overdracht aan de bouwer van groep 5 (justitie, training, familie-slag, bajes, jij-trainen, huurmoord-pagina)
Wat ik daar al deed (klaar, niets half): `routes/training.js` leest het lidmaatschap met `lid.tier` en exporteert `XP_BUITEN`
(doelen.js gebruikt die); `tests/server/{training,training-af,justitie,justitie-keuzes}.test.js` geven leden een periode met
`geefLid`; `tests/speel/pagina-trainen.test.js` test alleen nog het energieblad (Jij zelf staat in pagina-jij.test.js);
`tests/speel/paginas/{bajes,trainen}.json` toegevoegd. Let op: `tests/server/justitie.test.js` gebruikt poort 3261, en daar
draait soms `scripts/stad2/serveer.js`; dan faalt hij met EADDRINUSE.
Huurmoord (server): uitvoeren speelt nu `opdracht` (`start.spel === 'opdracht'`); per contract `spelKlaar` en `uitvoeren`;
een contract waarvan het spel (regels én tekenaar) er niet is, is dicht (`open: false`, aannemen 409 `spel_volgt`).

## 12 dec · M2-25 balanspoort: wat in de routes moet veranderen (de routes zelf heb ik niet aangeraakt)
Rapport: `docs/revamp/bouw/balans.md`. Getallen gelezen uit de exports van de routes; wat niet geëxporteerd wordt staat in
`scripts/sim/bronnen.js` `ROUTE_ZONDER_EXPORT` (graag exporteren of naar gedeeld/ halen).
1. **winkel.js verkoop (witwaslek, FOUT in de poort):** kleding met zwart gekocht (Lange Markt) gaat binnen 15 minuten voor
   100% terug naar de **bank**: zwart wordt zo zonder kosten wit (de regel is nooit onder 12%). Voorstel: terug in de munt
   waarmee betaald is (`b.munt`), of voor zwart hooguit `WITWAS_MAX_DEEL` (0,88). Exporteer `TERUG_DEEL` en `VOL_TERUG_MS`.
2. **huurmoord.js:** XP van een opdracht (80 × X(r)) telt nu buiten de daggrens; de gewone speler haalt Peetvader daardoor op
   dag 79 (band 80 tot 90). Voorstel: soort `huurmoord` in `XP_BUITEN` (routes/training.js); proef: dag 80,3.
3. **klusje.js `UREN_PER_DAG` 16:** voor de gelegenheidsspeler (20 min per dag) is het baantje 32% van zijn inkomen op rang
   0 tot 5 en klussen maar 39% (poort: klussen ≥ 40%). Voorstel 12 uur; proef: klussen 43%, baantje 32%.
4. **familie (slag en duel):** de browser krijgt het zaad en `FAM.rondes(zaad)` geeft de signalen; een script kan perfecte
   tikken sturen. Voorstel: de server geeft per ronde pas na de vorige tik het signaal, of trekt de signalen geheim en
   controleert de tikken tegen de servertijd.
5. **autos.js** (al gemeld door groep 4): carjacken met minigame: de tabel heeft nu `carjack-<aanpak>`.
6. **seizoen** (doelen.js trede): `TREDE_I`, `TREDE_GELD_ELKE` en `TREDE_GELD_TOT` staan als `var` in een functie; graag in `G`.

## 12 dec · M2-25, tweede ronde (besluiten groepseigenaar)
- **Gedaan:** `server/routes/winkel.js` verkoop binnen 15 minuten betaalt terug in de geldsoort waarmee betaald is (zwart
  blijft zwart); export `TERUG`; test in `tests/server/winkel.test.js` (9/9).
- **Nodig in routes (niet door mij):**
  1. `routes/training.js` `XP_BUITEN`: voeg `huurmoord` toe. De simulatie rekent de opdracht-XP al binnen de daggrens; het
     tempo (dag 83) en de XP-tabel × 1,07 rekenen daarop.
  2. `routes/klus.js`: geef de achtergrondbuit als `achtergrondBuit: agE.buit / 100` aan `K.buit` en haal de eigen
     vermenigvuldiging `(1 + agE.buit / 100)` weg: hij valt nu onder het gezamenlijke plafond `BONUS_MAX` van kans.js.
  3. `server/lib/bewaker.js`: `evPerfect` rekende met alle bonussen op hun hoogst. Nu het plafond 0,5% is, ligt de grens dicht
     op een perfecte speler en geeft `tests/server/bewaker.test.js` 2 van 3.808 vensters (N = 5) vals alarm (max 1,016). Kleinste
     oplossing: een vaste marge erbij (`× (1 + 1,2/√N) + 0,05`) of de factor voor kleine N ruimer (bijvoorbeeld 1,5/√N).
- **Slag (5), kleinste oplossing, niet gebouwd:** de server geeft per slag een zaad mee waarmee de browser alle zes signalen
  vooraf kan uitrekenen. Kleinste ingreep zonder het spel om te bouwen: `FAM.rondes` trekt de signalen uit een geheim
  serverzaad; de browser krijgt alleen een beeldzaad (voor de tegenpartij en de lamp) en stuurt de tikken met zijn eigen
  tijden. De server controleert dan tegen de geheime signalen. Wie dat niet wil: een ondergrens op menselijke reactietijd
  (alle 6 tikken binnen 120 tot 150 ms na het signaal) met een signaal naar de bewaker (`signalen.schrijf`, soort
  `slag_te_snel`). Dat vangt het script, maar niet een script dat 200 ms wacht.
- **Testen die ik aan de nieuwe getallen aanpaste (van andere pakketten):** `tests/server/markt.test.js` (Inbreker-XP uit
  rangen.js, 15/15), `tests/server/bezit.test.js` (zaken uit `ZAKEN.Z`, 7/7), `tests/eenheid/regels.test.js` (19/19),
  `tests/eenheid/geld.test.js` (6/6), `tests/eenheid/tabellen/rangen.json`, `tests/speel/pagina-jij.test.js` (Ritselaar-XP uit
  rangen.js) en `tests/speel/pagina-klussen.test.js` (90 XP). Die laatste twee heb ik niet gedraaid: ze hebben testserver
  3199 nodig.

## 12 dec · M2-25, derde ronde
- **Gedaan:** `routes/klus.js` geeft de achtergrondbuit aan `K.buit` (`achtergrondBuit`), de eigen vermenigvuldiging is weg.
  `server/lib/bewaker.js` niet veranderd: met `BONUS_MAX` 0,10 zit er weer genoeg ruimte in `evPerfect` (bewakertest 3/3).
- **Nog rood in de poort, oplossing in `routes/klusje.js`:** `LOON_W` 9 → 8,3 (zakt mee met de klussen, −8%; proef: klussen
  40,4% bij de gelegenheidsspeler) of `UREN_PER_DAG` 16 → 12 (43%).
- Servertests: klus 15/15, bewaker 3/3, winkel 9/9, markt 15/15, bezit 7/7.

## 12 dec · aanhaken groep 5 (bajes, slag en duel, oefenen): routes en verzoeken
Details en regels in `overleg/minigames.md` (12 dec, aanhaken groep 5). Nieuwe routes: `/api/justitie/{ontsnap,verhoor,bajeswerk}/
{start,einde,stop}` (klus_ticket soort `ontsnap`), `/api/training/oefen/{start,einde,stop}` (soort `training`),
`/api/familie/{slag,duel}/ronde {nr}`; slag/duel-start geven geen `zaad` meer maar `beeld`. `XP_BUITEN` in training.js telt nu ook
`huurmoord`. Verzoeken aan de integrator: (1) `taken/tickets-af.js` AFRONDEN uitbreiden met `ontsnap` (routes/justitie.js
`rondWeg`) en `training` (routes/training.js `rondWeg`); (2) `routes/huurmoord.js` `POST /api/huurmoord/stop {ticket, keuze}` als
`klus/stop`. Een open bajes- of oefenticket blokkeert `klus/start` met 409 `ander_ticket`, net als huurmoord.
