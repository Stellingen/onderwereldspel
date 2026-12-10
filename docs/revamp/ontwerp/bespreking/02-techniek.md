# Bespreking 02 · Techniek

Voorzitter van de bespreekronde techniek. Gelezen: `BRIEF.md`, `00-koers.md`, `LEESMIJ-ontwerpers.md`, concept
`02-techniek.md` (v1) met `02-techniek-schema.sql`, de tien adviezen in `specialisten/02-techniek/` en uit
`01-spel-economie.md` vooral §0, §1, §6.2, §8, §9.4, §13, §14, de raakvlakken en het bezwaar tegen de koers. Waar een
ander ontwerp (03 UI, 05 stad) of een spelspecialist (01-spel/05 markt) iets over techniek zegt, staat dat erbij.

Afkortingen: **C** = concept v1. **A01** tot **A10** = advies 01 (bundel en cache), 02 (database), 03 (beveiliging),
04 (toestand en tekenen), 05 (valsspelen), 06 (casinotoeval), 07 (betalingen), 08 (testen), 09 (webprestaties),
10 (minigame-raamwerk). **E** = ontwerp 01 spel en economie.

De besluiten hieronder zijn verwerkt in `02-techniek.md` versie 2 en `02-techniek-schema.sql` versie 2.

## 0. Samenvatting van de besluiten

| # | Onderwerp | Besluit |
|---|---|---|
| 1 | Acties met waarde | **De server beslist** (tickets per klus, A05 en E §14.2). Journaal, `klant_n` en emmers als poort vervallen; emmers worden een nachtelijke bewaker. Koerswijziging, zie lijst voor de groepseigenaar. |
| 2 | Waar het geld staat | In de tabel `tegoed` op de server, **niet** in het JSON-blok (tegen A02 beslispunt 1). `S` bevat niets dat geld, xp, kans of tijd raakt. |
| 3 | Inloggen | **Sessiecookie** met sessietabel, geen JWT (C, A02, A03; tegen de letter van koers 2.6). Aparte beheersessie met TOTP bij de lancering. |
| 4 | Markt | Motor met instelbare tik, **standaard elke 60 s**; opslag 1 m (48 u), 15 m (30 d), 1 d (altijd). |
| 5 | CSP | `/game`, `/stad`, `/`, `/beheer`: **strikt** (`script-src-attr 'none'`) bij de lancering, mogelijk door de `data-doe`-brug (A04). Strikte variant vanaf dag één ook als Report-Only. `/verhaal`: overgangsbeleid van A03 met nonce op `script-src-elem`. |
| 6 | Rekentests | RTP **exact** waar het kan, anders grens van 4 standaardfouten uit de steekproef zelf; markt: formule en trekking apart testen; minigames op de nep-klok (A08). |
| 7 | Lancering | Zie §20: ±11 tot 13 weken met drie stromen; abonnement met incasso, naspelen van minigames, prestatiemeting bij spelers en bronkaarten komen later. |
| 8 | Bundels | Splitsing van C blijft (`kern`, `klik`, `mg`, `casino`), met de regel dat `mg` en `casino` alleen `OW`, `S`, `T`, `MG` gebruiken. Onbekende hash geeft 404 `no-store` en één herlaadpoging. |
| 9 | Tekenen | Vakken **morphen** (A04), aftellers via `data-tot` en wekkers, `click` op pagina's en `pointerdown` alleen in minigames. |
| 10 | Minigames | Raamwerk van C met de correcties van A10: geen `KeyQ`, `e.key` alleen voor overtypen, invoer in de pauze genegeerd, pauze verbergt het speelveld, correctie uit frametijd, DOM-spellen blijven DOM, logica zonder DOM in `gedeeld/mg/`. |
| 11 | Casino | A06 volledig: zaadhistorie met versleuteld zaad, motorversie per ronde, `verzoek_hash`, één open ronde per spel, `casino_ronde` als eigen grootboek. |
| 12 | Betalen | A07: Mollie als voorkeur, fasen 0, 1, 2; wij plannen de incasso; `lid_periode` als enige bron van tier; cadeaucodes gehasht; herroepingsknop. |
| 13 | Database | MySQL 8.4 LTS (nieuwe service), migraties met controlesom in de pre-deploy-stap, pool met `uri` en vaste opties, dagkopie van de stand, drie lagen back-up. |

---

## 1. Verhaal bevriezen

**C (§1.3):** kopie onder `public/verhaal/`, vaste scriptlijst, eigen API-contract `/api/verhaal/*`, eigen stand,
controlesom en rooktest, precies vier aanpassingen in de kopie.

| Specialist | Goed | Fout of kan beter | Eruit / blijven |
|---|---|---|---|
| A01 | lost het uitlezen van `/game` op (`verhaal.html:64-66`) | `?v=` uit de bevroren lijst voor de 16 MB audio, anders `no-cache` | blijven: `express.static` met Range |
| A03 | | `new Function` in `stad-cars.js:128` werkt niet zonder `'unsafe-eval'`, ook niet in de kopie | eruit: `new Function`, Google Fonts |
| A08 | rooktest als eerste browserlaag | netwerkfilter op toegestane paden, één basisbeeld van hoofdstuk 1, stand opslaan en herladen | |

**Besluit:** zoals C, met **vijf** aanpassingen in de kopie: de vier van C plus `stad-cars.js:128` herschreven zonder
`new Function` (A03). Rooktest zoals A08. **Reden:** zonder die vijfde regel moet het verhaal `'unsafe-eval'` krijgen,
en dat geldt dan voor elk script op die pagina.

## 2. Bundelen, versies, cache en compressie

**C (§2):** bundelaar bij het opstarten, IIFE per bestand, controle met `vm.Script`, hash in de naam, jaar-cache, gzip en
brotli 9 in het geheugen, regelkaart, bundels `kern`, `klik`, `mg`, `casino`. Onbekende hash: 404 en herladen.

| Specialist | Goed | Fout of kan beter | Eruit / blijven |
|---|---|---|---|
| A01 | zelfde aanpak (bij opstarten, in het geheugen, geen buildmap in git) | **één** bundel voor de lancering, splitsen pas na meten; onbekende hash **302** naar de huidige URL; brotli 11 asynchroon in de threadpool en gzip 9 synchroon; `APP_VER` uit de bundelhashes; `compression` 1.8 met brotli 4 voor dynamische antwoorden; `keepAliveTimeout` 65 s; `--max-old-space-size=256`; bronkaart (ECMA-426, plat) | eruit: `APP_VER` uit commit of `Date.now()`, "elke `?v` is immutable", `?v=1` hard in de code; blijven: `update.js`-werking, Express 4 |
| A09 | `defer`, prefetch van `mg` en `casino` | geen prefetch bij `saveData` of 2g/3g; budget brotli `kern`+`klik` ≤ 250 KB | |

**Botsing 1: één bundel of vier.**
- *A01:* splitsen geeft volgordefouten tussen globale variabelen "die alleen soms optreden"; meet eerst, splits pas als
  parsen boven 800 ms komt.
- *C en A09:* minigames en casino zijn samen ±1 MB onverpakt en niet nodig voor het eerste scherm; het budget van
  250 KB brotli voor het eerste scherm haal je niet met alles in één bundel.
- **Besluit:** vier bundels zoals C. **Reden:** het risico van A01 geldt voor oude code die globals deelt. Nieuwe code is
  een IIFE en praat alleen via `OW`, `S`, `T` en `MG`; oude code met gedeelde globals mag alleen in `klik` (sectie
  `"oud"`). Een eenheidstest controleert dat `mg` en `casino` geen andere globals lezen dan die vier plus wat `kern`
  uitdrukkelijk op `OW` zet.

**Botsing 2: onbekende hash, 302 of 404.**
- *A01:* 302 naar de huidige URL met `no-store`, zodat nooit oude inhoud onder een nieuwe naam in de cache komt.
- *C:* 404, de pagina herlaadt één keer.
- **Besluit:** 404 met `Cache-Control: no-store`, en de opstartcode herlaadt hooguit één keer (vlag in `sessionStorage`).
  **Reden:** een 302 geeft een oude pagina met een nieuwe bundel: precies de gemengde versie die A01 zelf wil vermijden.
  Het eigenlijke punt van A01 (nooit `immutable` op een hash die de server niet zelf heeft gemaakt) nemen we over.

**Verder overgenomen uit A01:** gzip 9 synchroon en brotli 11 asynchroon bij het opstarten (tot br klaar is: gzip),
`APP_VER` als hash over de bundelhashes, `compression` 1.8 voor dynamische antwoorden met de `/b/`-route ervóór,
`keepAliveTimeout`, geheugengrens, `RAILWAY_DEPLOYMENT_DRAINING_SECONDS=10`, waarschuwing bij `'use strict'` bovenaan
een oud bestand. **Later:** bronkaart (de regelkaart van C volstaat voor foutmeldingen).
**Niet overgenomen:** `/api/me` en `/api/state` tegelijk ophalen (A01 4.6). De opstartgegevens staan in de HTML (C §2.4);
dat is nul extra verzoeken in plaats van één.

## 3. Toestand en tekenen

**C (§3.2-3.5):** acties met naam, vakken met sleutel die bij verandering `innerHTML` zetten, aftellers als
`{klok:true}`-vak, `pointerdown` voor spelacties, één klok, `OW.rev` telt wijzigingen.

| Specialist | Goed | Fout of kan beter | Eruit / blijven |
|---|---|---|---|
| A04 | `S`/`T`, acties, vakken, `OW.h`, één klok | `innerHTML` per vak breekt focus en klikken: **morphen**; aftellers los van vakken (`OW.tot`, wekkers, balken in CSS); geneste vakken opruimen; oude code roept `render()`: `OW.na()` automatisch na elke gebeurtenis; `pointerdown` start een klus bij het begin van een veeg; opslaan op JSON-vergelijking in plaats van tellen; overzetten in niveaus 0 tot 4 met de `data-doe`-brug | eruit: seconde-tik, `setHTML`, `fitText`, `userBusy`; blijven: de templatefuncties zelf |
| A09 | vakken, klok die pauzeert | concreet alternatief voor `fitText` (`clamp` met `cqi`, `OW.pas` in twee fasen); `localStorage` hooguit eens per 10 s en gemeten; personages als gecachet beeld; containment op vakken | eruit: 17 van de 18 `setInterval`'s |
| 03 UI | | wil HUD, doel, bel en tellers als `{klok:true}`-vakken | |

**Botsing: `click` of `pointerdown` op gewone knoppen.**
- *C en A09 (#7):* `pointerdown` voelt directer.
- *A04 en A10:* op een telefoon begint een veeg om te scrollen met `pointerdown`; de 300 ms vertraging van `click`
  bestaat niet meer bij `width=device-width`.
- **Besluit:** `click` op pagina's, `pointerdown` alleen binnen `MG`. Directe feedback via `:active` en `aria-busy`.
  **Reden:** een klus die start omdat je wilde scrollen is erger dan 10 ms, en de vertraging waar C bang voor is,
  bestaat niet meer.

**Botsing: aftellers als klokvak (C, 03 UI) of als `data-tot` (A04).**
- **Besluit:** `OW.tot(eind)` met wekker, balken als CSS-animatie; `{klok:true}` alleen voor wat echt per seconde anders
  getekend moet worden. Voor 03 UI verandert er niets zichtbaars: hun tellers worden `OW.tot`. **Reden:** een
  trainingsscherm met twaalf aftellers tekent anders twaalf tegels per seconde, en het budget "kloktik ≤ 2 ms" is dan niet
  te halen.

**Overgenomen:** morph (eigen `morph.js`, idiomorph als terugval), `OW.na()`, `OW.eens`, `OW.naTekenen`, sleutelwacht in
ontwikkeling, niveaus 0 tot 4. Opslaan op JSON-vergelijking. Geen `fitText`; `OW.pas` volgens A09 3.4.
**Gevolg van besluit 2 (geld op de server):** oude pagina's lezen `S.cash`, `S.xp` en dergelijke. Tijdens het overzetten
krijgt `S` alleen-lezen-getters naar `T` (brug in `kern/brug.js`, sectie `"oud"`); schrijven erop gooit een fout in
ontwikkeling. Bij de lancering is die brug leeg.

## 4. Acties met waarde: grootboek met emmers of de server beslist

Dit is de grootste botsing van de ronde.

**C (§3.6, §6.2):** de browser rekent de klus uit, boekt optimistisch in een journaal; de server controleert elke regel
tegen `maxPerRegel` en een emmer per bron die met verstreken tijd vol loopt. Offline spelen kan.

**E (§14.2 en bezwaar tegen de koers):** de server gooit de dobbelsteen van elke klus (`POST /api/klus {id, s, duurMs,
overslaan}`) met de gedeelde formule. Alternatief: plafond per opslag `1,3 × energie × W(r) × 2,0`.

**A05:** sluit zich bij E aan en werkt het uit met tickets (`/api/klus/start` en `/einde`), servertijd voor de speelduur,
inventaris, justitie, bronnen en wachttijden op de server, en emmers als nachtelijke bewaker van de eigen boekingen.

**A02:** geld in het blok met een grootboek voor serveracties en samenvoegen bij opslaan (zie §5).

**Sterkste argument voor C:** de koers (2.5) zegt dat de spelregels in de browser blijven. Dat houdt de server klein,
laat het spel offline doorlopen en geeft geen wachttijd op een serverantwoord na elke klus. De emmer begrenst wat een
valsspeler per uur kan halen.

**Sterkste argument voor E en A05:** de belofte van C klopt niet. A05 rekent het na voor de klus "tickets": eerlijk
gemiddeld €265 per klus, perfect gespeeld €351, en wat de emmer toelaat €888. Daarbovenop 1,2× op de energietoevoer, een
eigen emmer per bron (die je allemaal tegelijk leegt), uitgaven die een valsspeler gewoon niet meldt, en velden in `S`
(training, uitrusting, hitte, cel) die hij zelf zet. Samen ±4× een gewone speler, en het stapelt via de rang. Met de
server als baas blijft alleen de minigamescore `s` als punt van vertrouwen: hooguit ×1,32.

**Kosten volgens A05:** ±25 eindpunten op gedeelde regels in plaats van journaal, `klant_n`, `geweigerd`, terugrekenen,
emmers per bron en offline afstemming. Twee verzoeken per klus, < 2 per minuut per speler; de wachttijd valt weg achter
de uitslaganimatie, en `start` loopt tijdens het uitlegscherm.

**Besluit:** de server beslist over alles wat geld, xp, energie, hitte, gezondheid of tijd raakt, en over de inventaris.
- Tickets per klus zoals A05 §3.2, ook voor huurmoord, dealen, stadsmissie, ontsnappen en training met een spel.
- `S` houdt alleen profiel, uiterlijk, gekozen outfit, instellingen, rondleiding, log en keuzes zonder geldwaarde. Wat je
  draagt staat in `S`, maar de server telt alleen stukken die in `bezit` staan.
- Emmers vervallen als poort en worden de bewaker uit A05 §3.4 (`EV_perfect × (1 + 1,2/√N)` per bron per 24 u).
- Journaal, `klant_n`, `geweigerd`, `bron_emmer` en offline klussen vervallen.
- Gedeelde regels (`gedeeld/regels/*`) draaien in Node en in de browser; de browser gebruikt ze voor wat hij toont (kans,
  waarom een knop uit staat), de server voor wat telt.
**Reden:** de cijfers van A05; E vraagt het vanuit de economie; het is volgens A05 niet meer werk, omdat de lastigste
delen van C (afstemming, offline, terugrekenen) wegvallen. Dit wijkt af van koers 2.5 en staat daarom ook op de lijst
voor de groepseigenaar.

**Wat van C blijft:** `FOR UPDATE` op `tegoed`, idempotentie per verzoek (nu met de sleutel van de opdracht in plaats van
`klant_n`), signalen in plaats van automatische bans, rente, zaken, markt, casino en codes op de server.

**Uit A05 ook overgenomen:** weglopen telt (ticket na 15 min of bij een nieuwe start afgerond met `s = 0,2`), `minDuur`
per spel uit het minigame-ontwerp, tijd in de controle is altijd de ontvangsttijd van de server, "verdacht" alleen bij
regels die met de huidige code onmogelijk zijn, geen geldoverdracht tussen spelers bij de lancering.

## 5. Geld in het JSON-blok of volledig op de server

**A02 (beslispunt 1):** geld blijft in het blok; serveracties boeken in `ledger` met `rev`, en bij opslaan telt de
server de serverboekingen sinds `base_rev` bij het geld in het blok op (`JSON_SET`). Sterkste argument: één rij per
speler, geen 409's tussen opslaan en serveracties, en het klikspel kan geld blijven uitgeven zonder serververzoek.

**C, A05, E:** saldi staan in een eigen tabel; `S` bevat nooit geld.

**Besluit:** saldi volledig op de server, in `tegoed`. **Reden:** na besluit 4 raakt de browser geen geld meer aan, dus
het probleem dat A02 oplost (opslaan botst met serveracties) bestaat niet: opslaan schrijft `spelstand`, acties schrijven
`tegoed` en `grootboek`, twee verschillende rijen. Geld in het blok zou betekenen dat de browser het kan overschrijven,
precies het lek dat A02 met samenvoegen weer moet dichten.

**Wel overgenomen uit A02:** smalle rij voor ranglijst en profiel (`tegoed` krijgt `vermogen`, `rang` en `zichtbaar` met
een index voor zoeken zonder OFFSET), `spelstand.bytes`, dagkopie van de stand (`spelstand_kopie`, 7 dagen, ook gevraagd
door A05 voor terugdraaien), `DATETIME(3)` in UTC met `timezone: 'Z'`, `utf8mb4_unicode_ci` expliciet (MariaDB 10.11 kent
`utf8mb4_0900_ai_ci` niet), pool met `uri` en vaste opties, `db.tx` met drie pogingen bij deadlock, `CHECK`s op saldi,
`ON DELETE SET NULL` op betalingen (7 jaar bewaren).

## 6. Opslaan, twee apparaten en offline

**C (§3.7-3.9):** opslaan 2 s na de laatste wijziging, hooguit 10 s; klad in `localStorage`; één actief apparaat met 409;
offline doorspelen met het journaal.

| Specialist | Goed | Fout of kan beter |
|---|---|---|
| A02 | `rev` en `FOR UPDATE` | stand ≤ 128 KB, `log` en `news` eruit, opslaan hooguit eens per 10 s, `binlog_row_image=MINIMAL` |
| A04 | | JSON vergelijken in plaats van `OW.rev` tellen |
| A05 | één actief apparaat | offline klussen weg; alleen kijken |
| A09 | | `ow_klad` alleen bij een bewaarmoment en bij `hidden`, duur meten, ≤ 3 ms |

**Besluit:** opslaan zoals C (2 s / 10 s) met de JSON-vergelijking van A04; `S` is na besluit 4 klein (doel 16 KB, hard
64 KB, zodat `keepalive` altijd past). Eén actief apparaat blijft, en geldt voor alle schrijfroutes, niet alleen voor
opslaan. Offline: alleen kijken en instellingen; acties met waarde tonen "Dit kan alleen online." **Reden:** offline
spelen was alleen mogelijk omdat de browser rekende; met de server als baas is het een tweede pad voor elke regel.

## 7. Minigame-raamwerk

**C (§4):** `MG` met `e.code`, tijdstempel, vaste stap 1/120 s, correctie 40/70 ms, canvas voor timingspellen, DPR ≤ 1,5
en 1,3 MP.

| Specialist | Goed | Fout of kan beter | Eruit / blijven |
|---|---|---|---|
| A10 | `e.code`, tijdstempel, vaste stap | `KeyQ` hoort niet in de lijst; hacken moet `e.key`; invoer in een pauze **negeren**; gat > 250 ms is pauze; correctie = basis + 1,5 × mediane frametijd, zelf bijstellend; kalibratie op beeld, niet op geluid; `ctx.oordeel` als enige oordeelfunctie; vensters met ondergrens ±60 / ±75 ms ook na de dobbelsteen; pauze verbergt het speelveld; DPR op aanraakscherm 1,0 MP met trapsgewijze terugval; werkende DOM-spellen niet naar canvas; foutmeting per spel naar de server | blijven: analytische `pos(t)`, vaste stapjes van Rennen en Plankgas |
| A08 | zaad, `MG.stats` | `stap` en `invoer` zonder DOM, anders geen bots op schaal; testhaken `__OW_TOETS` | |
| A05 | | logica in `gedeeld/mg/`, invoer al meesturen zodat de server later kan naspelen | |
| A09 | geen `backdrop-filter`, `inert` | DPR naar 1 in de zuinige stand | |

**Botsing: timingspellen naar canvas (C) of DOM houden (A10).** A10: de DOM-spellen halen al 60 fps; herschrijven kost
weken zonder winst. **Besluit:** alleen Rennen, Plankgas en nieuwe bewegende scènes op canvas; de rest blijft DOM met
alleen `transform`/`opacity` per frame. **Reden:** de meting uit inventaris 04.

**Besluit verder:** alle punten van A10 overgenomen; spellogica (`maak`, `stap`, `invoer`) in `gedeeld/mg/<spel>.js`
zonder DOM, tekenen apart in `klik/src/mg/teken/<spel>.js` (A05, A08). Invoer meesturen bij `einde` (≤ 2 KB), naspelen
op de server pas na de lancering. De vensters zelf zijn van het minigame-ontwerp; techniek dwingt de ondergrens af in
`ctx.oordeel`. Kalibratiescherm komt later; de formule en het zelf bijstellen zitten er bij de lancering in.

## 8. Servertijd

**C (§3.5, §6.1)** en **A05** zijn het eens: servertijd met de kortste rondreis, tijden als `{w,t}`, alles op de server
nagerekend. **E §1** schrijft `nu() = Date.now() + verschil`; C gebruikt `performance.timeOrigin + performance.now()`.
**Besluit:** C, want `performance.now()` loopt niet mee als de gebruiker de klok verzet terwijl de pagina open is.
Speldag en dagwissel 05:00 Europe/Amsterdam volgens E (C noemde alleen de tijdzone).

## 9. Markt: elke minuut of elke vijf minuten

**C (§6.3) en E (§9.4):** tik elke 5 minuten, opslag 5 m / 1 u / 1 d.
**Spelspecialist 01-spel/05:** tik elke minuut zoals Torn City, opslag 1 m (48 u), 15 m (30 d), per speldag altijd.

- *Voor 5 minuten:* minder rijen en minder verversen; de marktpagina hoeft maar eens per 5 minuten te vragen.
- *Voor 1 minuut:* de markt voelt levend, nieuws dat over 15 tot 60 minuten wordt uitgesmeerd krijgt een vloeiend
  verloop, en stop-verlies en limietorders (HR) worden binnen een minuut uitgevoerd in plaats van tot vijf minuten later.
  Kosten: ±40 producten × 1.440 tikken = ±58.000 rijen per dag, 48 uur bewaard: verwaarloosbaar. De koerslijst is één
  gedeeld antwoord voor iedereen, 60 s te cachen.

**Besluit:** de motor rekent met `dt` als parameter (`MARKT_TIK_S`, standaard 60), zodat het model niet verandert als
de tik verandert. Opslag 1 m 48 uur, 15 m 30 dagen, 1 d altijd. Handelen tegen de koers op het moment van het verzoek,
409 als die meer dan 2% afwijkt van `prijs_gezien`. Geheime staat (`markt_staat`) en parameters gaan nooit naar de browser.
**Reden:** de kosten zijn klein en het spelgevoel beter. Omdat E 5 minuten schreef, staat dit ook op de lijst voor de
groepseigenaar; techniek kan beide zonder ombouw.

## 10. Casino

**C (§6.4):** HMAC per account, `ronde_id` als sleutel, stappen voor tafelspellen, open rondes na 24 u afronden.

**A06:** richting goed, maar: één zaadrij met `vorig_zaad` is na twee keer wisselen niet meer na te rekenen; zaad wisselen
met een open ronde onthult bommen of kaarten; `antwoord` bewaren kost gigabytes (bonus p50 72 KB); geen `verzoek_hash`,
geen motorversie; één `ow_ronde` terwijl er per spel een ronde open kan staan; crash ontbreekt; twee grootboekregels per
ronde; rem van 5 per s te krap voor Mines; geen "één open ronde per spel".

**Botsing: casino in `grootboek` (C) of `casino_ronde` als eigen grootboek (A06).**
- *C:* één grootboek maakt de controle "som van boekingen = saldo" (E test 6) eenvoudig.
- *A06:* 200.000 rondes per dag worden 400.000 grootboekregels; het grootboek wordt dan vooral casino.
- **Besluit:** A06. `casino_ronde` heeft `saldo_na`; een nachttaak telt per account en dag op in `grootboek_dag` en per
  spel in `casino_dag`. De invariantentest wordt: `grootboek` + `casino_ronde` per account en munt = saldo.
  **Reden:** het volume; en een ronde is na te spelen uit zaad en nonce, dus er gaat geen informatie verloren.

**Verder overgenomen uit A06:** `gedeeld/casino/rng.js` (afwijzen bij `int`, Fisher-Yates, geen `sort` met toeval, geen
`tune` of modulestand), zaden in een tabel met historie en versleuteld met `OW_CASINO_SLEUTEL`, wisselen alleen zonder
open ronde, motorversie per ronde en oude motoren 30 dagen bewaren, `toestand` en `antwoord` alleen zolang nodig, crashregel
(`min(x_gezien, m(servertijd))`, na de knal altijd verloren) met long-poll, rem `ronde` 4 per s, `actie` 10 per s,
`ow_casino_open` als lijst. Of crash, hold'em en de andere spellen blijven, beslist het casino-ontwerp.

## 11. Lidmaatschap en betalen

**C (§6.5):** adapter, nep-provider, abonnement bij de provider, coulance 3 dagen, upgrade met eenmalige betaling,
`abonnementen` plus `lid_toekenning`.

**A07:** Mollie (goedkoopst met iDEAL, geen vaste kosten); **fase 0** (menukaart, cadeaucodes, toekennen) als er bij de
lancering geen contract is, **fase 1** los kopen 1 of 3 maanden, **fase 2** abonnement met incasso 2 tot 4 weken later;
**wij plannen de incasso** (3 dagen vóór het einde, coulance 7 dagen), niet de provider; `lid_periode` als enige bron van
tier; cadeaucodes uniek en gehasht; herroepingsknop (verplicht sinds juni 2026); upgrade via incasso, < €0,50 gratis;
bewijsnummers zonder gaten; vangnettaak.

Geen echte botsing: A07 verbetert C op elk punt. **Besluit:** A07 volledig. De keuze van provider blijft bij de eigenaar
(C vraag 1); de code is provider-onafhankelijk. **Reden:** de abonnementsstroom is het lastigste deel en raakt meteen
betalende spelers; los kopen eerst geeft omzet zonder dat risico. `nep` in productie: de server start niet.

## 12. Codes

**C (§6.6):** tabel `codes` voor geld, lid en spullen. **A07:** promocodes voor iedereen alleen als proef (≤ 7 dagen lid),
echte cadeaus als unieke gehashte codes. **E:** hooguit €1.000 of iets cosmetisch.
**Besluit:** twee tabellen: `codes` (promo, soort `geld` ≤ €1.000, `lid` ≤ 7 dagen, `spul`) en `cadeaucodes` (A07).

## 13. Database: schema, migraties, pool en back-ups

**C (§7):** 31 tabellen, migraties bij het opstarten met `GET_LOCK`, dump vóór de reset, Railway-back-ups, nachtelijke
dump later.

| Specialist | Goed | Fout of kan beter |
|---|---|---|
| A02 | genummerde migraties, `DATETIME(3)` | MySQL 8.4 LTS als nieuwe service met vaste tag; migraties in Railway's **pre-deploy-stap** met controlesom per bestand; pool-opties worden nu genegeerd bij `MYSQL_URL`; PITR aan; eigen dump buiten het volume bij de lancering, want een gewist volume wist ook zijn back-ups; herstel oefenen als voorwaarde |
| A03 | | `ADMIN_USERS` werkt op naam: na de reset is wie de naam eerst registreert beheerder |
| A06, A07 | | eigen tabellen (zie §10, §11) |

**Botsing: migreren bij het opstarten (C) of in de pre-deploy-stap (A02).** **Besluit:** hetzelfde script
`server/db/migreer.js` draait in `preDeployCommand`; de server zelf migreert alleen lokaal (`OW_DEV=1`) en controleert in
productie bij het starten dat `schema_versie` de verwachte versie heeft (anders 503 op `/api/gezond`). Controlesom per
bestand: een al gedraaid bestand dat verandert, stopt de migratie. **Reden:** een mislukte migratie houdt zo de deploy
tegen in plaats van een draaiende server.

**Besluit back-ups:** volumeback-ups, PITR en een nachtelijke dump naar een bucket, alle drie bij de lancering; herstel
één keer geoefend met de tijd erbij. De nachtelijke dump schuift van "later" naar "lancering". **Reden:** argument A02;
het werk is klein (een cron-dienst).

**Tabelnamen:** Nederlands zoals C en de rest van de repo (A02 schreef Engels).

## 14. Inloggen: sessiecookie of JWT

**Koers 2.6:** nieuw `JWT_SECRET` bij de reset.
**C, A02, A03:** opaak token in een `HttpOnly`-cookie, sessietabel, intrekbaar.

- *Sterkste argument voor JWT:* geen databaseverzoek per API-aanroep, en de koers zegt het.
- *Sterkste argument voor de cookie:* een token in `localStorage` is met één XSS-lek gestolen en niet in te trekken; een
  ban, uitloggen of wachtwoordwijziging werkt nu niet. De lookup kost één primaire-sleutelzoektocht; met besluit 4 doet
  elke actie toch al een transactie.
- **Besluit:** sessiecookie. Naam `__Host-ow` in productie (A03), `ow` lokaal; 30 dagen vast, 7 dagen stil; `last_seen`
  hooguit eens per 5 minuten bijwerken. Geen `JWT_SECRET` meer; het nieuwe geheim heet `OW_GEHEIM`.

**Verder uit A03, overgenomen:**
- **Beheer:** aparte sessie (`soort = 'beheer'`, cookie `__Host-owb`, `SameSite=Strict`, 12 uur vast, 1 uur stil),
  wachtwoord plus **TOTP bij de lancering** (C wilde de tweede factor later). Eerste beheerder via
  `scripts/maak-beheerder.js`, niet via `OW_EIGENAAR` bij het registreren (C). TOTP-geheim versleuteld met `OW_SLEUTEL`.
  **Reden:** een gestolen spelerssessie mag nooit macht over geld, rangen en bans geven; het werk is klein (RFC 6238).
- **Wachtwoord:** scrypt uit Node (threadpool, hier 180 ms) in plaats van bcrypt 11 (C); 10 tot 64 tekens; lijst met
  10.000 bekende wachtwoorden; nephash bij onbekende naam. **Reden:** `bcryptjs` rekent op de hoofdthread (80 ms per
  poging) en dat blokkeert op 2 kernen alles; er zijn na de reset geen oude hashes.
- **CSRF:** `Sec-Fetch-Site` eerst, `Origin` als terugval, alleen `application/json` en kop `X-OW: 1` (C plus A03).
- Productie start niet zonder geldige geheimen.

## 15. Rem en het adres van de speler

**C (§8.2):** `trust proxy 1` en `req.ip`. **A03 (M5):** Railway vervangt `X-Forwarded-For` en zet `X-Real-IP`;
`trust proxy 1` geeft op sommige routes een tussenstation, dan deelt iedereen één emmer. Remmen per naam+IP voor inloggen.

**Besluit:** `clientIp(req)` leest de kop uit `IP_HEADER` (productie: `x-real-ip`), valt terug op het socketadres;
IPv6 per /64. `trust proxy 1` blijft alleen voor `req.protocol`. Vóór de lancering op staging één keer `X-Real-IP`,
`X-Forwarded-For` en het socketadres loggen, ook met een vervalste kop. Grenzen voor inloggen volgens A03 (alleen
mislukte pogingen tellen; naam+IP 5 per 15 min, naam 30 per uur, IP 100 per dag), de rest volgens C. **Reden:** beide
kanten beschrijven Railway anders; een instelbare kop plus een meting op staging werkt in beide gevallen.

## 16. CSP zolang er inline handlers bestaan

**C (§8.3):** strikte CSP (`script-src-attr 'none'`) voor de nieuwe code; verhaalkopie ruimer
(`script-src 'self' 'unsafe-inline'; script-src-attr 'unsafe-inline'`).
**A03:** strikt voor publieke pagina's en beheer; voor `/game`, `/stad`, `/verhaal` zolang er `onclick` staat een
**overgangsbeleid**: `script-src-elem 'self' 'nonce-…'` (geïnjecteerde `<script>` werkt niet) met
`script-src-attr 'unsafe-inline'`; strikt als Report-Only ernaast. Doel: 0 handlers in `/game` bij de lancering.
**A04:** de `data-doe`-brug met een codemod zet de ±310 eenvoudige handlers in de eerste week van de schil om; de ±125
andere met de hand. Daarna kan `script-src-attr 'none'` overal.

- *Voor het overgangsbeleid op `/game` bij de lancering (A03):* minder risico op een knop die het niet doet als er een
  handler is vergeten.
- *Voor strikt bij de lancering (A04, C):* een vergeten handler is een fout die de speeltest per pagina en de lint
  (`on[a-z]+="`) vinden; met de overgang blijft `<img onerror>` de grootste aanvalsweg bij 479 plekken met `innerHTML`.
- **Besluit:** strikt afgedwongen op `/`, `/beheer`, `/game` en `/stad` bij de lancering; tijdens de bouw draait `/game`
  met het overgangsbeleid van A03 en de strikte variant als Report-Only (`/api/csp`). `/verhaal` krijgt blijvend het
  overgangsbeleid van A03 (beter dan C, omdat geïnjecteerde scripts zonder nonce niet draaien). Geen `'unsafe-eval'`
  waar dan ook. **Reden:** de brug van A04 maakt omzetten goedkoop, en de lint plus de speeltests vangen wat vergeten is.

Stijl: `style-src 'self' 'nonce-…'` en `style-src-attr 'unsafe-inline'` zoals C (laag risico, nodig voor
`style="--c:…"`). Extra kopteksten van A03 overgenomen: `Cross-Origin-Resource-Policy`, `X-Frame-Options: DENY`,
`Clear-Site-Data` bij uitloggen.

## 17. Prestatiebudgetten

**C (§9):** ≤ 8 verzoeken, 280 KB brotli, DOM ≤ 3.000, minigame ≥ 55 fps.
**A09:** ≤ 6 verzoeken, ≤ 250 KB (hard 280), css-kosten krijgen een budget (`backdrop-filter` 0, ≤ 3 oneindige animaties
in beeld, schaduwtokens, ≤ 3 vaste lagen), DOM ≤ 1.500 (hard 2.500), personages als gecachet beeld, `localStorage` ≤ 1 per
10 s, desktopmeting op 2560×1440, zuinige stand, lintregels, meting bij 5% van de spelers.
**A08:** prestatie geijkt op de machine, mediaan van 3, geel bij een drukke machine.
**03 UI:** gebruikt al geen `backdrop-filter`; geen botsing.

**Besluit:** budgetten van A09 in plaats van C, gemeten zoals A08. Lintregels van A09 in elke `npm test`. Zuinige stand
bij de lancering (klein: één klasse op `html` en een schakelaar). Meting bij spelers (`/api/meet`) kort na de lancering,
met een regel in de privacytekst. **Reden:** C liet de css-kosten open terwijl het UI-ontwerp juist meer detail wil; dat
is de plek waar de winst van de nieuwe schil weer kan weglekken.

## 18. Testen, en welke rekentests haalbaar zijn

**C (§10):** `node:test` en Playwright, testserver op 3199, `ow_test`, RTP met 200.000 rondes binnen ±1%, markt "drift
binnen marge over 100.000 tikken", minigames winnen met geschreven perfecte invoer.

**A08** toont met cijfers dat twee rekentests van C niet kunnen:
- **RTP ±1% met 200.000 rondes:** roulette op één nummer heeft σ = 5,84 × inzet, de standaardfout bij 200.000 rondes is
  1,31%; voor ±1% zijn 5,5 miljoen rondes nodig, voor een slot met σ ≈ 10 zelfs 16 miljoen. De test zou willekeurig falen.
- **Drift over 100.000 tikken:** bij 60% jaarvolatiliteit is de standaardfout van het gemiddelde rendement per tik
  5,9·10⁻⁶, acht keer de drift die je wilt zien. De test zegt niets.
- **Minigames in echte tijd:** op 2 gedeelde kernen schuift een frame 30 tot 100 ms; een venster van ±70 ms wordt loterij.

**Besluit (haalbaar en zinvol):**
| Test | Hoe | Waarom dit wel kan |
|---|---|---|
| RTP roulette, mines, kraslot, videopoker-tabel, slots met vaste strips zonder vallen | **exact** door alle uitkomsten op te sommen | geen toeval in de test, dus nooit wisselvallig |
| RTP van spellen die niet op te sommen zijn | simulatie met vast zaad, grens 4 standaardfouten uit de steekproef zelf, 200.000 rondes in `npm test`; 10 miljoen in `npm run sim` | grens past zich aan de spreiding van het spel aan |
| Markt | (1) met `Z = 0` en zonder sprong is één tik exact de formule; (2) `Z` over 100.000 trekkingen: gemiddelde < 0,013 en variantie 1 ± 0,02; (3) geen negatieve prijs; (4) tik van 60 s en 300 s geven over een dag dezelfde verdeling (vast zaad, 2.000 paden, 4 standaardfouten) | test de formule en de trekking los, niet de drift |
| Formules (kans, buit, wachttijd, energie, borg) | tabellen uit het economie-ontwerp in `tests/eenheid/tabellen/*.json` | waarden komen niet uit de code zelf |
| Eigenschappen | eigen generator met zaad, 2.000 gevallen | |
| Grootboek | 10.000 willekeurige API-aanroepen: `grootboek` + `casino_ronde` = saldo per munt, nooit onder nul (E test 6) | |
| Valsspeelbewaker | perfecte bot over N klussen blijft onder `1 + 1,2/√N` in 99,9% | A05 heeft het gemeten |
| Minigames | `page.clock` (nep-klok), echte toetsen en tikken; bots `perfect`, `niets` in de browser, `mens` en `stamper` in Node | frames zijn exact 1000/60 ms, ook op een drukke machine |
| Eigen personage | sleutel gelijk aan `Persoon.sleutel(spec)` en twee accounts > 10% andere pixels | brief punt 7 |

**Verder overgenomen uit A08:** lagen met streeftijden (`npm test` ≤ 12 min, `test:alles` ≤ 30 min), testhaken alleen bij
`OW_TEST=1`, eigen account per test, geen herhalen-tot-groen, quarantaine ≤ 3 tests en ≤ 7 dagen, nieuwe browsertest eerst
20× groen, aap-test in `test:alles`, visuele controle.
**Visuele laag:** in `npm test` voor pagina's die een basisbeeld hebben (een pagina krijgt dat als hij af is); pagina's
zonder basisbeeld geven geel. Bij de lancering moet elke pagina er een hebben. **Reden:** tijdens de bouw veranderen
schermen dagelijks; vergelijken met een beeld van gisteren is dan ruis.

## 19. Valsspelen opsporen en straffen

**C:** "verdacht" bij > 5 geweigerde regels in 24 u, geen automatische ban.
**A05:** dat treft eerlijke spelers na een deploy; alleen tellen wat met de huidige code onmogelijk is; signalen
`score`, `tempo`, `reactie`, `bot`; gedrag één keer per week afhandelen; straffen in vijf niveaus; terugdraaien met
tegenboekingen en de dagkopie van de stand; geen geldoverdracht tussen spelers.
**E §6.2:** markeert gemiddeld s > 0,97 over 50 spellen.
**Besluit:** A05. De signaalgrens voor `score` wordt die van A05 (gemiddeld > 0,95 én spreiding < 0,03), omdat alleen een
hoog gemiddelde ook sterke eerlijke spelers raakt.

## 20. Wat bij de lancering af moet en wat later kan

C schatte 10 tot 13 weken voor drie stromen (schil en pagina's, minigames, server). Wat de besluiten veranderen:

| Verandering | Effect op de schatting |
|---|---|
| Server beslist (±25 eindpunten, tickets, tabellen voor bronnen, wacht, justitie, bezit) | + 2 tot 3 weken serverwerk |
| Journaal, emmers als poort, `klant_n`, offline afstemming, terugrekenen vervallen | − 2 weken (schil en server) |
| Morph, `data-doe`-codemod, `OW.tot` | + 3 dagen, maar sneller overzetten van pagina's (niveau 0 tot 2) |
| TOTP en aparte beheersessie | + 2 dagen |
| Visuele laag, bots, nep-klok | + 1 week |
| Abonnement met incasso naar fase 2, nachtelijke dump naar de lancering | − 1 week |

Netto: **±11 tot 13 weken** voor drie stromen. De grootste post blijft pagina's overzetten volgens het UI-ontwerp.

| Onderdeel | Bij de lancering | Later |
|---|---|---|
| Verhaal | kopie, vijf aanpassingen, controlesom, rooktest | |
| Bundels | vier bundels, hash, br/gzip, regelkaart, 404 bij onbekende hash | bronkaart |
| Schil | `S`/`T`, acties, vakken met morph, `OW.tot`, router, klok, opslaan, één apparaat | |
| Pagina's | elke pagina minstens niveau 2 (geen inline handlers, aftellers via `OW.tot`), elke pagina met een geldactie op niveau 3 | sectie `"oud"` leeg (doel binnen 4 weken na de lancering) |
| Server beslist | klus (ook overslaan), cel en borg, training, kopen en verkopen, dealen, huurmoord, witwassen, bank, markt, casino, codes | stadsmissies volgen met de stad zelf |
| Minigames | raamwerk met correctie en zelf bijstellen, alle spellen bij misdaad en bajes, invoer meesturen | kalibratiescherm, naspelen op de server, huurmoordspellen als die later komen |
| Valsspelen | weigeren, signalen, bewaker per nacht, terugdraaien door beheer | wekelijkse ronde met eigen scherm |
| Markt | motor, opslag, handelen, nieuws uit de taak | beheer plaatst nieuws, koersalarm en limietorders (HR) |
| Casino | protocol, zaden, alle spellen die blijven | pagina om oude rondes na te rekenen |
| Betalen | fase 0 of fase 1 (A07), herroepingsknop bij fase 1 | fase 2 (abonnement, incasso), upgrade naar rato |
| Inloggen en beheer | sessies, scrypt, CSRF, rem, TOTP voor beheer | tweede factor voor spelers (vrijwillig) |
| Beveiliging | strikte CSP op `/`, `/beheer`, `/game`, `/stad` | |
| Prestatie | budgetten A09, lintregels, zuinige stand | `/api/meet` bij 5% van de spelers (binnen 2 weken) |
| Database | schema v2, migraties met controlesom in pre-deploy, PITR, nachtelijke dump, herstel geoefend | archief van ranglijsten per week |
| Tests | `npm test` en `test:alles` groen volgens A08 §4 | |

---

## Voor de groepseigenaar

Punten waar ik geen eenduidig besluit kan voorstellen, of waar het besluit buiten techniek valt.

1. **Koerswijziging 2.5: de server beslist over elke actie met waarde.**
   Keuzes: (a) zoals de koers: browser rekent, server controleert met emmers (C v1); (b) server beslist met tickets
   (E §14.2, A05); (c) tussenvorm van E: browser rekent, server weigert per opslag alles boven
   `1,3 × energie × W(r) × 2,0`.
   *Voorkeur:* (b). Valsspelers halen bij (a) ±4× een gewone speler en bij (c) nog steeds het plafond; bij (b) hooguit
   ×1,32 via de score. Het kost offline spelen. Twee ontwerpen (01 en 02) vragen dit nu; de koers moet worden bijgewerkt.

2. **Markttik: 60 of 300 seconden.** Economie (E §9.4) schreef 300 s, de marktspecialist 60 s. Techniek kan beide zonder
   ombouw (`MARKT_TIK_S`). *Voorkeur:* 60 s, omdat de kosten verwaarloosbaar zijn en stop-verlies en nieuws dan vloeiend
   werken. Graag samen met de bespreking van ontwerp 01 vastzetten.

3. **Lanceren zonder betaalcontract.** Keuzes: (a) wachten met de lancering tot er een contract is; (b) lanceren in
   fase 0 (menukaart, cadeaucodes, toekennen door beheer, "mail me als het kan"); (c) fase 1 (los kopen) als het contract
   er op tijd is. *Voorkeur:* (c) als het lukt, anders (b). Nooit handmatige verkoop via Tikkie of overschrijving. De
   keuze van provider is een vraag voor de eigenaar (staat in `vragen.md`).

4. **Bezetting.** De schatting van 11 tot 13 weken gaat uit van drie stromen tegelijk. Met twee stromen wordt het
   ±16 tot 19 weken, en dan zou ik schrappen in deze volgorde: huurmoordspellen, zuinige stand, visuele laag op computer
   (telefoon blijft), beheer van markt en nieuws. *Voorkeur:* drie stromen; de schil en de server mogen niet op elkaar
   wachten.

5. **Nieuwe MySQL-service (8.4 LTS) op Railway in plaats van de bestaande.** Technisch het beste (vaste versie, PITR,
   schone reset zonder volume te wissen), maar het raakt het Railway-project en de kosten. *Voorkeur:* nieuwe service;
   de oude database na de gecontroleerde dump 90 dagen laten staan en dan verwijderen. Dit vraagt een handeling van de
   eigenaar op Railway.

6. **Verdacht en ranglijst.** A05 haalt een verdacht account van alle ranglijsten en uit familieoorlogen, zonder dat de
   speler het hoort. Dat is goed tegen uitproberen, maar een eerlijke speler die per vergissing verdacht is, merkt alleen
   dat hij van de lijst is. Keuzes: (a) stil zoals A05; (b) melding "Je account wordt nagekeken" met een contactlink.
   *Voorkeur:* (a) voor de eerste 7 dagen, daarna (b) als beheer niet gekeken heeft. Raakt de teksten (ontwerp 08).
