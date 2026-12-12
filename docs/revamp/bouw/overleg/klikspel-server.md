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

## 12 dec, eerste uur (klikspel-schermen): wat de server en de andere schermen nodig hebben
Ik werk alleen in de schil, Start, Klussen en Wie ben jij (zie `klikspel-schermen.md`). Gevonden en niet in mijn bestanden:
- **CSP op de toegangspagina's** (`tests/server/auth.test.js`): het enige inline script op `/registreren`, `/inloggen`, enz. is
  het kruimelpad `<script type="application/ld+json">` uit `server/lib/seo.js`, via `losPagina` in `server/routes/site.js`. Het
  formulier zelf werkt zonder script. Voorstel (één regel in site.js): `seo.kop({ pad, tab: ..., geenKruimel: true }, ...)` in
  `losPagina` (die pagina's zijn toch `noindex`), of het kruimelpad als extern bestand laten vallen.
- **Hitte zonder pakkans** op rang 0 tot 2 (`cel: 0`, `pak: 0`): de sterren lopen op tot vijf zonder gevolg. Klussen belooft nu
  niets meer wat niet gebeurt; de keuze (hitte niet laten oplopen, of wel een gevolg) ligt bij balans en `routes/klus.js`.

## 12 dec · carjacken en vluchten speelbaar (eigenaar `routes/autos.js`, pagina Auto's): plan, afspraken, verzoek aan de integrator
**Carjacken (af).** `server/routes/autos.js`, ontwerp 01 §6.2 en §9.9:
- `GET /api/autos` → overzicht plus `aanpakken` (tank, bezorger, licht, garage, tik, oprit), `kans` (kansVoor), `kansPerfect`,
  `kansOverslaan` en `poging` (je open poging met `{ticket, aanpak, spel, zaad, mg, minDuurMs, verloopt}`, of null). Een poging die
  langer dan 15 minuten open staat, rondt GET af als weggelopen.
- `POST /api/autos/stelen/start {aanpak, ruim?, opdracht}` → `{ticket, zaad, spel: 'carjack-<aanpak>', aanpak, mg, minDuurMs, rondes}`.
  De pagina speelt `MG.speel(start.spel, {...start.mg, zaad, ticket, mg: start.spel})` (de tabelrij `carjack-<aanpak>`).
- `POST /api/autos/stelen/einde {ticket, s, duur_ms, treffers, missers, fouten, precies, invoer, opdracht}`: de server speelt de
  invoer na met `gedeeld/mg/carjack.js` en het zaad (ruimste venster); meer treffers of precies, minder fouten dan het naspelen,
  of een druk na de servertijd = 422 `uitslag_klopt_niet` + signaal `score`, en de overslaan-uitkomst. s rekent de server zelf.
  kans = kansVoor + 30 × (s − 0,5) (5..95%); pakkans 0,3 × (1,3 − 0,6 × s).
- `POST /api/autos/stelen/stop {ticket, keuze}` en `POST /api/autos/stelen {aanpak?}` (zonder spel): de vaste overslaan-uitkomst
  (s telt als 0,3, kansVoor − 6). Weglopen, te snel (< 0,9 × minDuur, onder 0,5 ook signaal `tempo`) en te laat ook.
- Geen migratie: de poging staat in `auto_poging` (migratie 024); bij de start komt de rij er met `uitslag.status = 'open'`, zodat
  hij meteen telt voor het dagplafond. Wachttijd na het afronden. Een open `klus_ticket` (elke soort) houdt de start tegen (409
  `ander_ticket`). `lid.tier` in plaats van `accounts.tier`.
- **Verzoek aan de integrator (taken/tickets-af.js):** open pogingen ouder dan 15 minuten afronden zonder dat de speler terugkomt:
  `const autos = require('../routes/autos');` en in `doe` na de klustickets:
  `for (const r of await autos.oudOpen(ctx.db, nu)) await opdracht.voer(ctx.db, { accountId: Number(r.account_id), sleutel: null,
  herkomst: 'server', route: 'taak/tickets-af', nu }, o => autos.rondWeg(o, r.id, worp));` (zelfde try/catch als de rest).
- **Verzoek (klus.js `start`, optioneel):** een open carjackpoging houdt een klusstart nu niet tegen. Wil je dat gelijk trekken:
  `const a = await rijen(o.c, "SELECT id FROM auto_poging WHERE account_id = ? AND dag >= ? AND JSON_VALUE(uitslag, '$.status') = 'open' LIMIT 1", [id, TIJD.dag(o.nu - 86400000)]);`
  `if (a.length) throw new SpelFout(409, 'ander_ticket', 'Rond eerst af waar je mee bezig bent.', { soort: 'auto' });`

**Vluchten na een mislukte klus (NIET gebouwd: de serverkant ontbreekt in `routes/klus.js`).** Nu zet `afronden()` bij
`r.opgepakt` meteen de cel (regel 211-212). Kant-en-klaar voorstel volgens 01 §7.1 en §7.2 (kans als bij een controle):
1. Migratie: `ALTER TABLE klus_ticket MODIFY soort ENUM('klus','huurmoord','dealen','missie','ontsnap','training','familie','vlucht') NOT NULL;`
2. `afronden()`: vervang regel 211-212 door
   ```js
   let cel = null, vlucht = null;
   const magVluchten = r.opgepakt && R.sterren(st.hitte.w) < 4 && (inv.telt === 'gespeeld' || inv.telt === 'overgeslagen');
   if (r.opgepakt && !magVluchten) cel = await bron.zetCel(o, st, { straf: r.straf, reden: 'klus:' + k.id });
   ```
   en na de `UPDATE klus_ticket ... WHERE id = ?` (het klusticket is dan dicht, dus `u_open` laat een nieuw ticket toe):
   ```js
   if (magVluchten) {
     const vt = maakUlid(o.nu), vz = crypto.randomInt(0, 2 ** 32);
     const auto = (await rijen(o.c, "SELECT id, ref FROM bezit WHERE account_id = ? AND soort = 'auto'", [id]))
       .map(a => ({ id: Number(a.id), klasse: a.ref, bonus: (AUTOS.klasse(a.ref) || {}).vlucht || 0 })).sort((a, b) => b.bonus - a.bonus);
     await rijen(o.c, `INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, motor, zaad, start_op, status, uitslag)
       VALUES (?, ?, 'vlucht', ?, 'klik', NULL, 1, ?, ?, 'open', ?)`, [vt, id, k.id, vz, new Date(o.nu),
       JSON.stringify({ _start: { klusTicket: rij.id, straf: r.straf, sterren: R.sterren(st.hitte.w), klusNr: sp.klusNr,
         vl: begin.kast && begin.kast.eff ? begin.kast.eff.vl || 0 : 0, autos: auto.slice(0, 12) } })]);
     uitslag.vlucht = { ticket: vt, autos: auto.slice(0, 12), verloopt: o.nu + GRENS.KLUS_OPEN_MAX_MS };
   }
   ```
3. Drie routes (zelfde `voer`, `stuur` en `TICKET` als nu):
   - `POST /api/klus/vlucht/start {ticket, spel: 'rennen'|'plankgas', auto?, opdracht}`: ticket open, soort `vlucht`, van jou, nog
     geen `spel` (anders de bewaarde start terug). Plankgas alleen met een `auto` uit `_start.autos` (anders 400 `geen_auto`). Zet
     `spel`, een nieuw `start_op = nu` en `_start.mg = { rangKlus: rang, rang, klusNr, ruim }` (tot klus 10 vanzelf de makkelijkste
     stand via `klusNr`) en `_start.auto`. Antwoord `{ticket, zaad, spel, mg, minDuurMs, rondes}` (`MG.stand(spel, mg)`).
   - `POST /api/klus/vlucht/einde {ticket, s, duur_ms, treffers, missers, fouten, precies, invoer, opdracht}`: precies als `einde()`
     (te laat/te snel → overslaan-uitkomst, anders `MG.controleer(spel, u, st)` en `s = MG.score(spel, {...u, duur_ms: max(duur_ms,
     minDuurMs)}, st)`). Dan
     ```js
     const niv = await rijen(o.c, "SELECT sleutel, niveau FROM vaardigheid WHERE account_id = ? AND soort = 'training' AND sleutel IN ('behendigheid','rijden')", [id]);
     const lv = s => Number((niv.find(x => x.sleutel === s) || {}).niveau || 0);
     const b = begin;  // _start van het vluchtticket
     const kansVoor = 45 + 0.6 * lv(b.spel === 'plankgas' ? 'rijden' : 'behendigheid') + (b.spel === 'plankgas' ? b.auto.bonus : 0) + b.vl - 6 * b.sterren;
     const kans = Math.min(95, Math.max(5, kansVoor + 30 * ((inv.s == null ? 0.3 : inv.s) - 0.5)));
     if (worp() * 100 < kans) { R.hitteErbij(st, 5); }                                       // ontsnapt: geen cel
     else { cel = await bron.zetCel(o, st, { straf: Math.min(60, b.straf * 1.25), reden: 'vlucht:' + rij.ref });
            await bron.schade(o, st, 10); }                                                 // mislukt: cel × 1,25, −10 gezondheid
     ```
     en het vluchtticket op `klaar` met `uitslag = {ontsnapt, kans, kansVoor, s, spel, cel}`.
   - `POST /api/klus/vlucht/stop {ticket, keuze: 'overslaan'|'meegaan'}`: overslaan = de vlucht met s 0,3; meegaan = cel × 0,8
     zonder worp (01 §7.2 Meegaan).
4. `rondWeg` voor soort `vlucht` (weglopen = de overslaan-uitkomst) en die soort in `taken/tickets-af.js`.
5. Browserkant (bouw ik in `straat-klussen.js` zodra 1 tot 3 er zijn; het spel zelf is af): in `verwerk(k, a)` bij `a.uitslag.vlucht`
   een keuze in het blad: "Rennen" (altijd) en "Plankgas met je <klasse>" (per auto in `vlucht.autos`) en "Meegaan"; dan
   `POST /api/klus/vlucht/start`, `MG.speel(start.spel, {...start.mg, zaad, ticket, mg: start.spel, naAfloop → /vlucht/einde})`,
   Overslaan/Stoppen → `/vlucht/stop {keuze: 'overslaan'}`, en na verversen `GET /api/klus` met het open vluchtticket (`spel` null:
   de keuze opnieuw; anders Speel verder). `tests/speel/stromen/vlucht.test.js` heeft de serverstappen als `todo`.

## 12 dec, integrator ronde 2: plan, afspraken en stand
Plan: de open verzoeken hierboven afmaken, een routetest over alle schrijfroutes, de lagen eenheid, server en speel elk
apart draaien (eigen server op 56xx, eigen database) en de stand in `docs/revamp/bouw/teststand.md`.
- [x] `taken/tickets-af.js`: soorten `ontsnap` (justitie.rondWeg) en `training` (training.rondWeg); carjacken (autos.oudOpen en
  autos.rondWeg, eigen tabel `auto_poging`) ook. Test `tests/server/tickets-af.test.js`: een open bajes- of oefenticket geeft
  409 `ander_ticket` bij de klusstart, na de taak kan de klus weer.
- [x] `POST /api/huurmoord/stop {ticket, keuze}`: overslaan s 0,3 (`OPDR.OVERSLAAN_S`), opgeven s 0,2, meteen afgerond; een dicht
  ticket geeft de bewaarde uitslag. Contracten zijn alleen open (en aan te nemen) als ook het spel `opdracht` er is (`spelKlaar`).
  De pagina valt niet meer terug op een einde zonder treffers. Test in `tests/server/opdracht-doelwit.test.js`.
- [x] Oefenen (besluit groepseigenaar): score ≥ 0,5 haalt een derde van de resterende tijd eraf, lager 10%, overslaan niets;
  één keer per niveau; nooit meteen klaar. `OEFEN.HOOG_DEEL`/`LAAG_DEEL`; de uitslag heeft `gevolg: 'sneller'`, `deel`, `goed`.
- [x] Rang 0 en 1 (geen cel, 01 §6.1): `K.hitte` laat de hitte daar niet boven `HITTE_ZONDER_CEL` (19, onder één ster) komen
  als `rang` en `hitte` meegegeven worden (klus.js doet dat). De simulatie geeft ze niet mee (zie teststand: met het plafond
  in de simulatie zakt "klussen ≥ 40%" bij de gelegenheidsspeler naar 40% < 40%; nu blijft de poort groen).
- [x] **Alleen bekende velden**: `server/lib/velden.js` `eis(body, lijst)` → 400 `onbekend_veld` {veld}; `opdracht` mag altijd.
  Aangehaakt in de helpers van bank, bezit, dealen, familie, klusje, winkel, uiterlijk, justitie (spellen en losse routes),
  training, huurmoord (doelwitvelden blijven 403 `geen_spelers`), klus (`voer`, plus `stats` van de minigame), doelen
  (`voer`, ook voor contracten en seizoen), markt, witwas, lid, codes. Wie een veld toevoegt, zet het in de lijst van de route.
  `POST /api/herstelcode` controleert nu eerst de sessie (401) en dan de velden.
- [x] `tests/server/alle-routes.test.js`: vindt elke schrijfroute en controleert 401 zonder sessie, 403 zonder CSRF, 400 bij een
  onbekend veld, één boeking bij een dubbel verzoek (ook tegelijk) en dat een ander account niet te raken is; plus statisch
  dat alleen `lib/boek.js` saldi en grootboekregels schrijft.
- **Voor carjacken (autos.js) en het casino (casino.js), graag in jullie eigen bestanden:** een onbekend veld wordt nog
  aangenomen (`/api/autos/stelen*`, `/api/casino/gezien`, `/api/casino/bevestig` en de rest): zet `VELDEN.eis(b, [...])` vóór
  `opdracht.voer` (de test staat daar op todo). Casino: `server/lib/casino.js` zet zelf `bank`/`zwart` in `tegoed` (r. 634);
  graag via `o.boek` of uitleggen waarom het zo moet (de test kent het als bekend).
- [x] **Vluchten (extra taak 9)**: migratie `061-vlucht.sql` (soort `vlucht`); `afronden()` maakt bij opgepakt na een gespeelde of
  overgeslagen klus onder ★★★★ een vluchtticket in plaats van de cel (`uitslag.vlucht = {ticket, autos, straf, kansVoor:
  {rennen, plankgas: [{auto, kansVoor}]}, verloopt}`); `POST /api/klus/vlucht/{start {ticket, spel, auto?}, einde, stop {keuze:
  'overslaan'|'opgeven'|'meegaan'}}`; de server speelt de invoer na met `gedeeld/mg/{rennen,plankgas}.js` (`vluchtNaspelen`,
  een tik zonder plek telt als de goede beweging). kansVoor = 45 + 0,6 × Behendigheid/Rijden + autobonus + kleding.vl (+
  achtergrond.vl) − 6 × sterren; kans = kansVoor + 30 × (s − 0,5), 5..95. Gelukt hitte +5; mislukt cel × 1,25 (max 60 min) en
  −10 gezondheid; meegaan cel × 0,8; overslaan, opgeven, weglopen, te snel/te laat en een invoer die niet klopt: s 0,3.
  `GET /api/klus` geeft een open vlucht als `open: {soort: 'vlucht', spel, vlucht, ...}` en rondt hem na 15 minuten af; ook
  `taken/tickets-af.js` (`klus.vluchtRondWeg`). Een open vluchtticket of carjackpoging houdt een klusstart tegen (409
  `ander_ticket`, soort `vlucht` of `auto`). Tests: `tests/server/vlucht.test.js` (5) en `tests/speel/stromen/vlucht.test.js`
  (6, de drie todo's zijn nu echte tests). Pagina: de keuze Rennen / Plankgas met je <klasse> / Meegaan in het klusblad.
- [x] Carjacken: `gedeeld/mg/carjack.js` `VARIANTEN[x].tabel = 'carjack-' + x` (`leen` = het geleende spel). Gestolen auto's:
  `trek()` geeft een geloofwaardige staat (35 tot 95%, hoger met een betere score) en een `deel` (geen papieren) zodat de waarde
  gelijk blijft aan het doel; `AUTOS.waarde` en `belasting.waarden` rekenen met `deel`. Zelfde aantal worpen, balanspoort groen.
  `teken/carjack.js` tik: je zit hoger achter het stuur (testkleur 3,0%, grens 1%).

## 12 dec · A2-9 misbruikronde: wat veranderde en wat ik van anderen vraag
Lijst en ernst: `docs/revamp/bouw/misbruikronde.md`; test `tests/server/misbruik.test.js` (eigen server 3390).
- `POST /api/spel/bewaar`: `profiel.char` moet precies blijven wat er staat (anders 422 `persoon`); alleen de server zet het
  personage. Opslaan hooguit 30 per minuut per account (429 `rem`, `Retry-After`).
- Rem op de hele `/api/` in `routes/auth.js`: 300 per minuut per spelsessie, 3.000 per adres, 429 `rem` (testmodus × 100).
- Bank: woekerschuld die de knokploeg niet vindt blijft staan (zoekt ook bank en spaarrekening); een banklening op
  achterstand wordt van bank en spaarrekening gehaald en daarna wordt het onderpand verkocht tegen 80%. Zaken en panden
  verkopen met een lopende banklening: 409 `onderpand`. `bezit.js` exporteert `haalZaak` en `haalPand`.
- `klusje.js`, `doelen.js` en `winkel.js` lezen het lidmaatschap nu via `lib/lid.js` (de oude `tierVan` op `accounts.tier` is weg).
- Account verwijderen haalt het account uit zijn familie; profiel van een verwijderd of verbannen account: 404.
- **Verzoek aan de integrator (taken):** (1) `taken/nacht.js`: per speler ook `require('../routes/bank').bijwerken(o)`,
  zodat rente, achterstand en knokploeg ook komen bij wie de bank niet opent; (2) `taken/familie-periode.js` regel 91: de
  kas alleen uitkeren aan actieve accounts (`JOIN accounts a ON a.id = l.account_id AND a.status = 'actief'`).
- **Open, keuze voor de eigenaar:** de uitslag van de minigames van klus, huurmoord, bajes en oefenen wordt niet nagespeeld
  (zie punt A in misbruikronde.md).

## 12 dec avond · A2-4 (integrator) aan A2-9: 409 `rev` direct na herladen (speeltest desktop punt 15, 32 van 130)
Oorzaak: bij herladen stuurt de oude pagina haar stand met keepalive (`pagehide`) en schrijft dezelfde stand als klad in
localStorage. De HTML van de nieuwe pagina is vaak al opgebouwd voordat dat verzoek binnen is, dus de nieuwe pagina krijgt rev r,
neemt de klad over en stuurt die met `rev_basis: r`, terwijl de server intussen r+1 heeft, met precies die inhoud. Gevolg 409.
In de kern (afgerond): de nieuwe pagina stuurt de klad meteen en precies bij het opstarten, en een 409 waarvan de stand gelijk is aan
waar de pagina op voortbouwde wordt stil overgenomen en opnieuw gestuurd (er ging eerder soms een wijziging verloren: twee keer snel
herladen na een instelling). Wat overblijft is één 409 per herlaad in die race. **Verzoek aan de server** (`server/routes/spel.js`,
`POST /api/spel/bewaar`): in de tak `huidig !== b.rev_basis`, als de opgeslagen stand gelijk is aan wat binnenkomt
(`rij[0].stand === j`), geen conflict maar `200 {rev: huidig, nu}` zonder te schrijven. Dan is de 409 na herladen helemaal weg; de
kern kan dat antwoord al aan (neemt `rev` over). Een test daarvoor hoort in `tests/server/` (twee keer dezelfde stand met dezelfde
oude `rev_basis` → tweede keer 200 met dezelfde rev).

## 12 dec, A2-3 (schermen onder Jij): verzoeken aan de server
- `POST /api/familie/kies` geeft bij ontbrekende eisen 403 `eisen`; dat is geen recht maar een spelregel: graag 409 (de pagina
  toont de eisen nu vooraf op de kaart, dus dit komt alleen nog bij een race voor). `server/routes/familie.js` r. 108.
- Vrije Onderbaas-stoelen: er is geen route om er een te nemen (alleen het duel om de Baas). De pagina zegt dat eerlijk. Als het
  ontwerp het wel wil (een Rechterhand gaat zitten op een vrije stoel), dan graag `POST /api/familie/stoel {stoel}`; de pagina
  zet er dan een knop bij.
- VIP/High roller-label bij namen in de familie (stoelen): `GET /api/familie` stuurt per stoel geen lidmaatschap mee. Graag
  `lid` (0/1/2) bij `baas` en `onderbazen[]`, zoals de ranglijst dat al doet; de pagina zet dan het label erbij.

## 12 dec nacht · A2-4 aan de server: Mo verder, foutpagina
- **Mo (speeltest mobiel 9)**: Mo stopt na `train1`. Voorstel voor `server/lib/eerste-dag.js` (`OPDRACHTEN` en `stand`), in deze
  volgorde, elk vast te stellen uit wat de server al bijhoudt: `kluis1` (eerste storting in de kluis thuis, grootboek munt kluis),
  `bank1` (eerste storting op de bank), `casino1` (eerste casinoronde, `casino_ronde`), `zaak1` (eerste zaak of pand, `bezit`),
  `familie1` (lid van een familie). Beloning per opdracht klein en binnen de balans (bijvoorbeeld XP van één goedkope klus, geen
  geld), geboekt door de server. De teksten zet ik in `teksten/eerste-dag.js` (zelfde volgorde als `OPDRACHTEN`) zodra de server
  het heeft; de doelstrook en de afsluiting werken dan vanzelf.
- **Foutpagina** (speeltest mobiel 15): de foutpagina van `server/routes/spel.js` (`foutPagina`) heeft een inline stijl die de CSP
  blokkeert (zonder nonce) en geen link terug. Graag de nonce op de `<style>` en een knop "Opnieuw proberen" (`/game`).

## 12 dec nacht · A2-9 aan A2-4: Mo verder en de foutpagina (af)
- **Mo:** `OPDRACHTEN` = persoon, klus1, klus3, rang1, train1, **kluis1, bank1, familie1, casino1, zaak1** (de volgorde waarin het
  vrijkomt, tot en met het eerste bezit). Klaar uit wat de server bijhoudt: kluis1 = een boeking `kluis_in`, bank1 = `stort`
  (spaarrekening), familie1 = lid van een familie, casino1 = een `casino_ronde` (onder 18: `nvt: true` en klaar, zonder
  beloning), zaak1 = `zaak_koop` of `pand_koop`. Per nieuwe opdracht in `opdrachten[]`: `vanafRang`, `beloning: {xp}`, `beloond`,
  `nvt`. De beloning is 20 × X(r) XP (geen geld), één keer, geboekt door de server bij `GET /api/eerste-dag` (soort `mo`, ref
  `mo:<id>`); het antwoord heeft dan `beloond: [{id, xp}]` en `tegoed`. De vijf samen zijn ±100 × X(r), tegen ±1.000 per dag aan
  klussen. `klaar: true` na zaak1 is de afsluiting. De teksten van de vijf heb ik in `teksten/eerste-dag.js` gezet (de test eist
  dezelfde ids); herschrijf ze gerust. Test: `tests/server/eerste-dag.test.js` ("Mo volgt wat er echt gebeurde").
- **Foutpagina:** de stijl had al de nonce; nu met opmaak voor dag en nacht, een knop "Opnieuw proberen" (`/game`; bij een
  gesloten account "Contact opnemen") en een link naar de voorpagina. Test: `tests/server/afwerk-server.test.js` nr. 7.
- **`spel/bewaar` 200 bij dezelfde stand:** test `tests/server/afwerk-server.test.js` nr. 5 ("opslaan met gelijke inhoud").
