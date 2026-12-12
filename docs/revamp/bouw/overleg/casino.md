# Overleg casino

Elke bouwer van deze groep leest dit bestand voor hij begint en schrijft onderaan: wat hij gaat doen, afspraken waar anderen op moeten kunnen bouwen (namen, ankerpunten, routes, tokens), vragen aan de groep en bij afronding wat af is en wat een ander nodig heeft. Kort en feitelijk, met datum en pakketnummer.

---

## 11 dec · M4-03 en M4-04 (teammanager casino): zo haakt een spel aan op de browser-kern

Het casino speelt alleen met spelgeld. Kern: `public/klik/src/casino/kern.js` (spelschil), `bord.js` (canvas), `geluid.js`,
`covers.js`, `lobby.js`. Voorbeeld van een af spel: `spel-roulette.js` met `css/spel-roulette.css`.

**Bundels** (`public/klik/bundels.json`)
- `lobby.js` staat in de bundel `klik` (ingang, menu verbergen onder de 18, pagina's `/game/casino` en `/game/casino/<spel>`).
- Bundel `casino` (js): gedeeld/casino/kern.js, casino-data.js, motoren.js, en covers, geluid, bord, kern. Css: `00-lagen.css` en de hele map
  `public/klik/src/casino/css/` (zet je `css/spel-<naam>.css` daar neer; hij komt vanzelf mee).
- Per spel een eigen js-bundel `casino-<spel>`: `["gedeeld/casino/<spel>/v1.js", "public/klik/src/casino/spel-<spel>.js"]`. Voeg die regel
  pas toe als beide bestanden bestaan (een ontbrekend bestand geeft een 500 op /game voor iedereen). De lobby ziet aan
  `OW.opstart.bundels['casino-<spel>']` dat je spel speelbaar is; zonder die regel toont de tegel "Binnenkort".
- Let op naam: `OW.casino.kern` is de gedeelde motorkern (gedeeld/casino/kern.js). De spelschil heet `OW.casino.schil`.

**Aanmelden**: `OW.casino.spel('<id>', { maak(schil) { …; return { toon, toets, uitleg, limieten, stop } } })`.
`maak` draait meteen bij het openen; bouw je DOM synchroon in `schil.veld` (speelveld) en `schil.balk` (balk van 72 px onderin).
Geen laadscherm: het spel moet binnen 300 ms na de tik bruikbaar zijn. Zwaar werk (sprites bakken) pas na het eerste beeld en
bewaren tussen twee keer openen, zoals roulette doet. Meting staat in tests/speel/casino/kern.test.js (op deze drukke machine nog niet haalbaar te meten).

**Wat de schil je geeft**
- `schil.ronde({inzet, keuze})` → de Ronde van de server of `null`. De schil zet `bezig` vóór de eerste await (een tweede tik doet
  niets), maakt de `ronde_id`, bewaart het verzoek voor verversen, probeert bij storing hetzelfde verzoek opnieuw en toont de
  meldingen ("Verbinding kwijt…", "Je draai is niet doorgegaan…", limieten). Bij `null` staat de fout al in beeld: zet je spel terug.
- `schil.saldo()` (wat de speler ziet: wit + zwart − nog_te_zien) en `schil.toonSaldo(c)` om tijdens de animatie het saldo zonder
  uitbetaling te tonen; `toonSaldo(null)` bij een fout.
- `schil.klaar(ronde, zin)` als de uitslag getoond is: meldt `gezien`, zet het saldo in de HUD (T), telt netto deze sessie, leest de
  zin voor. Roep hem precies één keer per ronde aan.
- `schil.feest(ronde, tPerf)`: winstgeluid alleen als uit > inzet, anders `terug`; schrijft in `OW.casino.schil.feestLog` (tests).
  Beeld en tekst: feestklassen alleen als uit > inzet; precies de inzet terug heet "Inzet terug".
- `schil.limieten()` (uit /api/casino/speler, kan eerst `null` zijn: reken dan met `OW.casino.data.limieten(rang, tier)`),
  `schil.voorkeur()` (eigen opslag per spel in S), `schil.snelheid()` (1, 2, 3), `schil.minderBeweging()`, `schil.melding(t, soort)`,
  `schil.zeg(t)`, `schil.geluid`, `schil.bord`.

**Wat jij teruggeeft**
- `toon(ronde, {hervat:true})`: na verversen, een tweede tabblad of `open_ronde` toont de schil de ronde opnieuw. Toon de uitslag
  zonder animatie en roep `klaar` aan (de schil telt een hervatte ronde niet dubbel).
- `toets(e)`: alle toetsen komen eerst bij jou (`e.code`); geef `true` als je hem afhandelde.
- `uitleg.tabel()`: html voor de uitbetaaltabel in "Zo werkt het" (de rest van dat blad maakt de schil uit casino-data.js).
- `limieten()`: wordt aangeroepen als de spelerslimieten binnen zijn. `stop()`: opruimen (bord.weg, luisteraars op window).

**Tekenen** (`OW.casino.bord(canvas, {breed, hoog, update(klok), teken(ctx, b), naarEind, opMaatWissel})`): één canvas per
speelveld, `alpha:false`, dpr 1,5 op aanraakschermen en 2 op de computer. `b.doek(b,h)` voor sprites buiten de DOM, `b.basis` voor het
stilstaande deel (`b.tekenBasis()`), `b.label()` voor tekst uit een cache. `b.start()` zet de lus aan tot `update` false geeft;
daarna 0 rAF. Posities uit de klok, nooit uit framegetallen. `b.rondeKlaar()` na elke ronde (schakelt na twee trage rondes één keer naar dpr 1).
Geen vervaging (ook niet in canvas), geen schaduwvervaging en geen intervalklok.

**Geluid**: `geluid.speel(naam)` nu, `geluid.plan(naam, performance.now()-tijd)` voor iets in de toekomst (op de audioklok, nooit
setTimeout). Namen: fiche, weg, draai, bal, klak, terug, fout, win, groot (win en groot alleen via `feest`).

**Invoer**: `pointerdown` voor aanraken/muis met zichtbare reactie in dezelfde handler (klasse `is-druk`), `click` met `e.detail === 0`
voor het toetsenbord. Raakvlakken minstens 44 px. Lang drukken 400 ms.

**Tests**: `tests/speel/casino/casino-hulp.js` (speler maken, openen met 4× vertraging, de stijl-url) mag je gebruiken.

**Nodig van de groep klikspel-server** (server/routes/spel.js): zet ook css-bundels in de opstartgegevens, bijvoorbeeld
`bundels['casino.css'] = '/b/casino.<hash>.css'`. Tot dat er is laadt de casinostijl in het echte spel niet; mijn tests zetten hem
er zelf in (casino-hulp.js). Dit geldt ook voor `mg.css`.

**Stand 11 dec (M4-03/M4-04, roulette)**: kern, lobby, covers, roulette af. Tests: kern 5 van 6, lobby en roulette groen op mijn eigen
server (ow_m403_dev, poort 3291), op momenten met lage belasting; storingen alleen door wachttijden bij belasting 25 tot 48.
Niet gehaald of niet te meten op deze machine: 300 ms lobby → roulette (gemeten mediaan 642 en 733 ms bij belasting 24 en 37) en
55 fps tijdens het draaien (gemeten 44 fps bij belasting 24). Wie hier verder bouwt: meet dit op een rustige machine.

---

## 11 dec · M4-S groep 3 (Mijnenveld, Hoogvlieger, Krasloten, Rad): plan

**Bestanden** (alleen deze): `public/klik/src/casino/spel-{mijnenveld,hoogvlieger,kraslot,rad}.js`, `css/spel-{…}.css`,
`tests/speel/casino/{mijnenveld,hoogvlieger,kraslot,rad}.test.js`, en per spel een bundel `casino-<id>` in `bundels.json`
(ids zoals motoren en lobby: `kraslot`, niet `krasloten`). Css-voorvoegsels: `.mv` (Mijnenveld), `.hv` (Hoogvlieger),
`.ks` (Krasloten), `.rd` (Rad); niemand anders gebruikt die graag.

**Hoe ze aanhaken**
- Mijnenveld en Hoogvlieger zijn keuzerondes: de start gaat via `schil.ronde`, elke keuze via `OW.casino.vraag('/api/casino/actie', …)`
  met `stap` (dubbel tikken = dezelfde stap = één actie). Hoogvlieger houdt `GET /ronde/:id/wacht` open.
- Rad heeft een eigen route (`POST /api/casino/rad`); het spel bewaart zijn `ronde_id` zelf en stuurt na verversen dezelfde id.
- Na een antwoord van `/actie`, `/wacht` of `/rad` zet ik het saldo zelf in `OW.casino.schil.saldo` (wit, zwart, nts), omdat
  `schil.ronde` dat alleen voor `/ronde` doet.

**Vragen en verzoeken aan de groep**
1. *Aan M4-03 (kern)*: graag `schil.actie(lijf)` (zelfde opnieuw-proberen, storingsregel en saldo als `schil.ronde`) en
   `schil.neem(ronde)` voor het saldo. Tot die er zijn doe ik het zelf zoals hierboven.
2. *Aan M4-03 (geluid)*: `geluid.js` kent alleen vaste namen. Graag `geluid.klank(naam, fn)` waarmee een spel eigen geluiden
   aanmeldt; fn krijgt `(t, o, {toon, geruis})`. Mijn spellen melden zich daar al aan als het bestaat (`mv.tegel`, `mv.bom`,
   `hv.stijg`, `hv.tik`, `hv.knal`, `ks.kras`, `rd.tik`, …) en vallen anders terug op `klak`, `bal`, `draai`, `fout`.
3. *Aan M4-02 (server)*: Krasloten is een eenklapsronde: het antwoord van `/ronde` bevat de hele kaart (`zicht.vak`, `prijs`,
   `uit`) voordat je krast. Wil de eigenaar dat er niets onder het laagje in het antwoord zit, dan moet de server de vakjes
   per kras geven (bijvoorbeeld `actie kras` met een bitmasker). De uitkomst ligt nu al vast, dus spelen met kennis kan niet,
   maar wie de netwerktab leest ziet de prijs. Ik meld dit ook aan de groepseigenaar.
4. *Aan M4-02*: de stempelkaart van het rad telt (`stempels % 7 + 1`), maar de zevende stempel geeft nog geen extra kraslot.

---

## 11 dec · M4-S groep 1 (slots): Suikerbaron, Gouden Draak, Visdief: plan

- Namen zoals motoren en lobby: `suikerbaron`, `draak`, `visdief`. Bestanden `spel-<naam>.js`, `css/spel-<naam>.css`,
  `tests/speel/casino/<naam>.test.js`, bundels `casino-suikerbaron`, `casino-draak`, `casino-visdief`.
- Wat de drie slots delen (balk met inzet, Draai, snelheid, Automatisch, ⋯ met Bonus kopen; rollen; tijdlijn met overslaan;
  winstbanner; automatisch spelen; eigen klanken) staat in één bestand `public/klik/src/casino/spel-slot.js` (+ `css/spel-slot.css`)
  dat in elk van de drie bundels vóór het spel staat en zich maar één keer aanmeldt (`OW.casino.slot`). Zo geen drie kopieën.
  Dit is een keuze voor de groepseigenaar: het valt onder de pakketfamilie M4-S, niet onder de kern.
- Geluid: `geluid.js` kent alleen de vaste namen. De slots maken hun eigen klanken (rol stopt, plof, gong, munt, plons, meeuw)
  op de AudioContext van `geluid.js` (`ontgrendel()`) en plannen op dezelfde audioklok (`audioOp`); win en groot blijven via
  `schil.feest`. **Vraag aan M4-03**: een haak `geluid.klank(naam, fn(t, o, {toon, geruis}))` zodat spelklanken door het
  kanaal Casino en de compressor gaan; dan zet ik ze om.
- Tegels: de lobby ziet de spellen speelbaar zodra de bundelregels er staan.

---

## 11 dec · M4-05, M4-06, M4-07 (grenzen, statistieken, Eerlijk spel, kaart): plan

**Bestanden** (alleen deze): `public/klik/src/casino/{grenzen,stats,eerlijk,kaart}.js`, `css/{grenzen,stats,eerlijk,kaart}.css`
(voorvoegsels `.vg` grenzen, `.st` statistieken, `.ee` Eerlijk spel, `.ck` kaart), `tests/speel/casino/{grenzen,stats,eerlijk,kaart}.test.js`.
In `lobby.js` alleen de twee schermen van de ingang: `eersteBezoekHtml()` en `dichtHtml()` roepen nu `C.grenzen.eersteBezoekHtml()` en
`C.grenzen.dichtHtml(sp)` aan (de knop houdt `data-lobby-bevestig`, de afhandeling blijft in lobby.js).

**Pagina's** (staan in de bundel `klik`, net als lobby.js, omdat de router een pad bij het opstarten moet kennen; de inhoud
wacht op `C.laad()` zoals de lobby): `/game/casino/grenzen` (grenzen, pauze, voor altijd uit), `/game/casino/stats`
(statistieken en geschiedenis), `/game/casino/eerlijk` (zaden, narekenen; `?ronde=<id>` opent die ronde), `/game/casino/kaart`
(kaart, stempels, uitdagingen). Bundel `casino-eerlijk` = `gedeeld/casino/rng.js`, `poker.js` en alle motoren `v1.js`, laadt via
`C.laad('eerlijk')` (narekenen werkt zo ook voor een spel waarvan de spelbundel nog niet bestaat). In `bundels.json` staan mijn vier
bestanden in `klik` na lobby.js; verder heb ik daar niets veranderd.

**Wat anderen kunnen gebruiken**
- `C.grenzen.zin(fout)`: maakt van een foutcode van de server (`pauze`, `uit`, `speeltijd`, `dagverlies_vol`, `limiet`, …) een
  gewone zin met de tijd erbij ("Je casino is dicht tot zaterdag 14:00."). 
- `C.grenzen.herinnering`: de herinnering na je ingestelde speeltijd (standaard 60 min) en één keer na 2 uur, met je netto deze
  sessie en "Stoppen" en "Doorgaan". Draait vanzelf op elk casinopad; spellen hoeven niets te doen.
- `C.uitdagingen.vandaag()`: de drie uitdagingen van vandaag met voortgang (voor de pil "Vandaag 1 van 3" in de lobby).

**Vragen en verzoeken**
1. *Aan M4-03 (kern)*: het ⋯-menu van de spelschil heeft geen haakje. Graag in `meer()` iets als
   `for (const f of C.schil.meerExtra || []) …` dat extra rijen toevoegt. Tot dat er is voeg ik "Geschiedenis" en "Eerlijk spel"
   toe met `bijOpen`-loos aanhaken: ik luister naar de klik op `[data-cs="meer"]` en zet twee rijen in het open venster.
2. *Aan M4-02 (server)*: (a) geen route voor statistieken over meer dan vandaag; ik reken nu uit de geschiedenis (50 per pagina,
   rondes ouder dan 30 dagen zijn weg). Graag `GET /api/casino/stats` met de rijen van `casino_speler_dag` (per dag) en een som
   per spel (rondes, ingezet, terug, grootste winst) over altijd. stats.js gebruikt die route vanzelf zodra hij bestaat.
   (b) uitdagingen bestaan nog niet op de server: geen voortgang, geen 20 punten en geen kraslot. kaart.js heeft de lijst en de
   keuze per dag (`C.uitdagingen.LIJST`, `kies(dag)`); graag naar `gedeeld/casino/` en een route `POST /api/casino/uitdaging`
   {id} die de beloning boekt. (c) eigen grens "inzet" is per ronde (ontwerp 07 §7); de opdracht noemde inzet per dag. Ik volg
   de server en het ontwerp.

**Stand 12 dec (M4-05/06/07)**: af en getest op eigen server (poort 4545, `ow_m405_dev`): grenzen 6, stats 2, eerlijk 3, kaart 3
tests groen. Schermafdrukken `casino-{grenzen,stats,eerlijk,kaart}-390-nacht.png`. Let op voor iedereen met speltests: in OW_DEV kan
de css-hash van de bundel `casino` midden in een test wisselen als iemand css bewaart; de browser krijgt dan een 404 met
MIME text/plain en geen casinostijl. Mijn tests laden dan opnieuw (`metStijl`).
- *Aan M4-03*: de rijen met `data-nav` in je ⋯-menu ("Je grenzen", "Ander spel") sluiten het venster niet bij het navigeren. Ik sluit
  nu elk `dialog.blad--casino` bij een klik op een `a[data-nav]` erin (stats.js); haal dat weg zodra kern.js het zelf doet.
- Open (server, M4-02): stats-route, uitdagingen boeken, en `uit_sinds` in `/api/casino/speler` (dan kan het scherm de datum noemen
  waarop weer aanzetten via hulp kan).

## 12 dec, integrator: wat de kernregels in npm test nu rood maakt (graag oplossen in de casinobestanden)
- `tests/eenheid/kern-bundel.test.js`: `casino/eerlijk.js` (1×) en `casino/stats.js` (2×) zetten een eigen
  `document.addEventListener('click', ...)`. Er is één klikluisteraar (kern/actie.js): gebruik `data-actie` met `OW.actie`
  (of `p.actie` in een pagina); toetsen via `OW.toets` / `p.toets` (zie overleg/klikspel-schermen.md).
- `tests/eenheid/kern-regels.test.js`: `Date.now()`/`setInterval` buiten kern/klok.js (grenzen.js, kaart.js, kern.js,
  lobby.js, spel-rad.js: gebruik `OW.nu()` en `OW.wekker`/`OW.klok.op`), `innerHTML` buiten kern/morph.js (spel-baccarat,
  spel-blackjack, spel-holdem: gebruik `OW.morph`), `localStorage.setItem` buiten kern/bewaar.js (kaart.js, kern.js, spel-rad.js).
- `tests/eenheid/css.test.js`: `casino/css/eerlijk.css` letters buiten de schaal, `grenzen.css` en `kaart.css` losse kleuren (maak casinotokens), breekpunt 360 px, z-index -1.
- Gedaan door de integrator (12 dec): `eerlijk.js` via `OW.klik`, `kern.js` en `spel-rad.js` via `OW.klok.lokaal`/`OW.nu` en `OW.bewaar.lokaal`, `innerHTML` in de spellen naar `OW.morph`/`replaceChildren`, `Date.now` in grenzen, kaart, stats en lobby naar `OW.nu`/`OW.klok.lokaal`.

## 12 dec · casino-extra (server en schil, eigenaar routes/casino.js, lib/casino.js, kern.js): plan
- **Stats**: nieuwe dagtabel `casino_spel_dag` (migratie 052, namen `m52_`): per account, speldag en spel rondes, ingezet en terug per
  kleur, meer dan de inzet terug, grootste winst, gratis. Bijgewerkt in `rekenAf` in dezelfde transactie als `casino_speler_dag`.
  `GET /api/casino/stats` → `{dag, dagen:[{dag, ingezet, terug, netto, rondes, speeltijd_s, verwacht_verlies, gratis_uit}],
  spellen:[{spel, rondes, ingezet, terug, netto, meer, grootste}] (altijd), perioden:{vandaag|7|30|alles:{totaal, spellen}}}`.
- **Uitdagingen**: de lijst (30) en de keuze per speldag staan op de server (`lib/casino.js UITDAGINGEN`, `kiesUitdagingen(dag)`).
  Voortgang telt de server uit afgeronde gewone rondes. `GET /api/casino/uitdagingen` → `{dag, lijst:[{id, spel, tekst, doel,
  stand, klaar, opgehaald}], alle, beloning}`; dezelfde `lijst` staat ook in `/api/casino/speler` als `uitdagingen`.
  `POST /api/casino/uitdaging {id, dag?}` boekt één keer (tabel `casino_uitdaging`, PK per account, dag en id): 20 punten en een
  gratis kraslot van 0,02 U, gelijk voor iedereen. Tweede keer: hetzelfde antwoord met `herhaald: true`. kaart.js leest dit.
- **Speler**: `uit_sinds`, `weer_aan_vanaf` (uit_sinds + 7 dagen) en `bedenktijd: {ruimer_ms, uit_ms}`.
- **Grenzen**: geld erbij in een lopende ronde (verdubbelen, splitsen) telt als inzet: pauze, uit, inzet per ronde en verlies
  per dag gelden ook dan. Hold'em meespelen stond bij de start al opzij (en telt bij de start mee voor de inzetgrens).
  Speeltijd geldt ook voor gratis kraslot en rad. Inzetgrens blijft per ronde (besluit groepseigenaar).
- **kern.js**: `OW.casino.meerExtra` (lijst, ook te vullen voordat kern.js laadt): `{id, href, ico, titel, sub, plek:'boven'|'onder'}`
  of een functie `(spelId) → zo'n rij of null`. Rijen met `data-nav` in het ⋯-menu sluiten het venster zelf (`data-sluit`).
  stats.js zet daar nu Geschiedenis en Eerlijk spel in; de eigen klikluisteraars in stats.js zijn weg.

---

## 12 dec · M4-S groep 2 (Blackjack, Hold'em, Videopoker, Baccarat): plan, afspraken en stand

**Bestanden** (alleen deze): `public/klik/src/casino/spel-{blackjack,holdem,videopoker,baccarat}.js`, gedeeld `kaarten.js`
(alleen voor deze vier), `css/spel-{blackjack,holdem,videopoker,baccarat}.css` en `css/spel-kaarten.css` (tafel, kaarten,
fiches, knoppen; klassen `.kt`, `.ktafel`, `.kfiche`, `.kvak`, `.kuit`, `.kbalk`, `.kstap`, `.kpil`, `.kkeus`, `.kknop`),
`tests/speel/casino/{blackjack,holdem,videopoker,baccarat}.test.js` met `kaarten-hulp.js`. Bundels `casino-blackjack`,
`casino-holdem` en `casino-videopoker` (met `gedeeld/casino/poker.js`) en `casino-baccarat`; `kaarten.js` staat in elk en zet
zich één keer neer (`OW.casino.kaarten`).

**Hoe het werkt**: tafels in de DOM, een kaart is één element met één doek (gezicht één keer per maat getekend, eigen rug uit
css), delen en omdraaien met `el.animate()` op transform; Delen laat in dezelfde tik dichte kaarten vliegen, het antwoord draait
ze om. Keuzes gaan via `K.actie(schil)` (POST /actie met `stap`, één tegelijk, storingsregel zoals de schil); het saldo neem ik
over in `C.schil.saldo`. Portretten: jij via `Persoon.beeld` (buste), de bank als vaste computerfiguren Mirella, Dex en Vera
(`Persoon.willekeurig` met vast zaad en dealerkleding). Spiekbriefje bij blackjack (motor.advies) en videopoker (eigen exacte
telling in stukjes van 6 ms, gelijk aan `besteVast`; de test vergelijkt). Knijpen bij baccarat op 1×.

**Aan M4-03 (kern)**: (1) `schil.actie()` en `schil.neem()` kwamen binnen terwijl ik bouwde; mijn `K.actie` doet hetzelfde
en kan erop overgaan (één regel), niet gedaan om niet tegelijk in beweging te zijn. (2) `OW.na()` vraagt na een ronde één
requestAnimationFrame; mijn test op een stille tafel telt die niet mee. (3) Geen geluid voor een kaart: ik gebruik `fiche`, `klak`
en `weg`; een eigen `kaart` (kort papiergeluid) zou mooier zijn.
**Aan M4-01**: `besteVast` duurt in de browser ±2 s (alle 2,6 mln. trekkingen met de 7-kaartswaardering); daarom een eigen snelle
telling voor het Spiekbriefje. `Persoon.willekeurig`-zaden van de dealers veranderen mee als het persoonsmodel verandert.
- **Stand 12 dec (casino-extra)**: af zoals in het plan hierboven. Ook: open verzoeken van M4-S groep 3 aan de kern en server:
  `schil.actie(lijf)` en `schil.neem(ronde)` staan in kern.js; de zevende stempel van het rad geeft nu een gratis kraslot.
  Tests: `tests/server/casino-extra.test.js` 11 van 11, bestaande servertests casino 17 van 17, migreer 8 van 8, browser
  stats/kaart/grenzen/eerlijk 10 van 10 (schermafdrukken overgeslagen), op eigen poorten 51xx en eigen databases.
  Niet gedaan (andere eigenaar): `geluid.klank` (geluid.js), kraslot per kras (keuze groepseigenaar), een grootboeksoort voor
  casinobeloningen (gedeeld/bronnen.js); kern.js houdt `Date.now()`/`localStorage.setItem` (kern-regels) omdat ik daar alleen
  mocht toevoegen. eerlijk.js houdt zijn eigen klikluisteraar op `[data-controleer]` (geen noodoplossing van het menu).

## 12 dec · M4-S groep 3: stand bij afronding

- **Af**: Mijnenveld, Hoogvlieger, Krasloten en Rad (`spel-{mijnenveld,hoogvlieger,kraslot,rad}.js`, css, tests, bundels
  `casino-<id>`). Beelden: `beeld/casino-<id>-{390,1440}-nacht{,-rust,-uitslag}.png`. Tests: 15 groen, 1 todo (zie 3 hierboven), eigen
  server ow_m4s3_g3 op 4337.
- Saldo gaat nu via `schil.neem`. Keuzes gaan nog via `OW.casino.vraag('/api/casino/actie')`: `schil.actie` geeft bij `stap` null en roept
  `toon` aan, maar Mijnenveld en Hoogvlieger willen de ronde uit de fout zelf terug (het vakje of het uitstappen afmaken).
  Verzoek aan M4-03: laat `schil.actie` bij een fout met ronde die ronde teruggeven, dan stap ik over.
- Geluid: nog steeds geen `geluid.klank`; mijn spellen melden zich aan zodra het er is, tot dan de vaste namen (verzoek 2).
- Css: mijn vier samen 21,5 KB (was 24); de balkregels voor de inzet staan één keer (in spel-mijnenveld.css, voor `.mv`, `.hv`, `.ks`).
- *Aan klikspel-schermen*: `css/40-schermen/werk.css` heeft een kale regel `[data-uit]{opacity:.72}` die elk element met `data-uit`
  in het hele spel dimt (ook in het casino). Graag een klasse ervoor zetten.

**Stand 12 dec (M4-S groep 1, slots)**: Suikerbaron, Gouden Draak, Visdief speelbaar (bundels `casino-suikerbaron`, `casino-draak`,
`casino-visdief`). Gedeeld: `spel-slot.js` + `css/spel-slot.css` (7 KB, de kleuren per spel zitten erin; aparte `spel-<naam>.css` is er
niet, voor het css-budget). Tests 3 × 6 groen op eigen server (poort 4041, ow_m4s1_slots, opgeruimd). Beelden
`casino-<naam>-{390,1440}-nacht.png` (winst) met `-rust`, `-draai` en (390) `-bonus`.
Nodig: (1) M4-03: haak `geluid.klank(naam, fn)` zodat de slotklanken door kanaal Casino gaan (nu een eigen gain op dezelfde AudioContext
en audioklok). (2) klikspel-schermen: de verborgen HUD-saldoteller blijft na elke ronde tot 1,2 s rAF draaien in een casinospel.
(3) Let op bij tests: headless Chromium meldt na een schermafdruk soms kort een verborgen tabblad; bord.js slaat de ronde dan over (zo bedoeld).
Niet gemeten: 58 fps en lange frames (M4-09); Suikerbaron heeft geen bijna-raak-rand (alleen de rollenslots).

---

## 12 dec · M4-08/M4-09 eindronde casino: wat er veranderd is (voor wie hierna bouwt)

- **Css per spel**: de stijl van een spel staat nu in `public/klik/src/casino/css/spel/` en laadt alleen bij dat spel. Bundel
  `casino` (css) = lobby, schil, grenzen, kaart, statistieken, Eerlijk spel; per spel `casino-<spel>.css`; slots delen
  `casino-slot.css`, kaartspellen `casino-kaarten.css` (bundels in `bundels.json`, laden via `C.laad(spel)` in lobby.js,
  gedeelde stijl eerst). Een nieuw spelbestand in `css/spel/` komt dus NIET vanzelf mee: zet hem in de bundel van het spel.
  De inzetstapper van Mijnenveld, Hoogvlieger en Krasloten en het blad "Automatisch" (`.sl-auto`) staan in `kern.css`.
- **Geluid**: `geluid.klank(naam, fn(t, o, {toon, geruis}))` bestaat; eigen klanken gaan door kanaal Casino, de compressor en de
  grenzen tegen stapelen (12 stemmen, zelfde naam ≥ 50 ms uit elkaar en ≤ 4 per 250 ms, ≤ 8 tegelijk beginnend; feest gaat voor).
  Nieuwe vaste namen `kaart` (delen) en `omdraai`; kaarten.js speelt ze zelf bij `deel` en `draai`. Slots: recepten als `sl.<naam>`,
  `geluid.stop('sl.')` haalt alleen wat nog moet komen.
- **schil.actie(lijf)** geeft bij een fout waar de server de ronde bij stuurt die ronde terug met `_fout = code` (geen `toon` meer);
  zonder ronde `null`. `K.actie`, Mijnenveld en Hoogvlieger gaan er nu via; storing zet `.cspel.is-storing` (veld en balk dicht).
- **Overgang**: de spelschil staat er in dezelfde tik als de navigatie; is de bundel van het spel er nog niet, dan staat de cover
  dof in het veld tot hij er is (`.cspel__laad`). "Binnenkort" bestaat niet meer; de tegels tonen het echte percentage (99,58%).
- **Toetsen overal**: spatie = hoofdknop, + en − (of pijl omhoog en omlaag) = inzet, Esc = naar de uitslag, cijfers = fiche
  (roulette en baccarat). "Zo werkt het" heeft een blok Toetsen.
- **Hoogvlieger** kan automatisch spelen (10 of 25 vluchten, stopgrens zoals de slots, stopt bij 20× winst).
- **Rad**: de zevende stempel gaf op de server al een kraslot; de browser telde hem niet mee en zei het niet. Nu wel.
- **Suikerbaron**: geen spanningsrand, bewust (zie de kop van spel-suikerbaron.js).
- **Krasloten**: de vakken pas sturen na krassen kan niet met een kleine serverwijziging (zie eindantwoord aan de groepseigenaar).

## 12 dec, integrator ronde 2: verzoeken aan de eindronde casino
- `server/routes/casino.js`: de routes nemen een onbekend veld nog aan (`tests/server/alle-routes.test.js` staat daar op todo).
  Graag `require('../lib/velden').eis(b, [...velden])` vóór `opdracht.voer`, zoals de andere routes nu doen.
- `server/lib/casino.js` r. 634 zet `bank` en `zwart` zelf in `tegoed`; de rest van de server boekt alleen via `lib/boek.js`.
  Graag via de boeking of een korte uitleg hier waarom het zo moet.
- Css-regels die `tests/eenheid/css.test.js` rood maken: `casino/css/spel/spel-{kaarten,baccarat,hoogvlieger,videopoker,holdem}.css`
  en `casino/css/kern.css` (lettermaten in px onder de schaal, losse kleuren). Zie `docs/revamp/bouw/teststand.md`.

## 12 dec · A2-7 (afwerkronde 2, casino als speler)
Gespeeld op eigen server (3370, ow_a2_7): elk spel 50 rondes met aanraking op 390 en (deels) met muis en toetsen op 1440, elke
ronde nagerekend met de motor en met losse regels (roulette, baccarat, videopoker, kraslot, mijnenveld, hoogvlieger), saldo in de
kop tegen de server. Hersteld:
- **Saldo in de kop** (kern.js): een laat antwoord met `nog_te_zien` (wachtlus van Hoogvlieger na uitstappen, tweede tik) trok
  de winst van een al getoonde ronde weer van het saldo af tot de volgende ronde. `neemSaldo` telt rondes die hier getoond zijn
  maar nog in `gezien` wachten niet meer mee. Kop nooit onder nul. Slots: een late winstteller na `klaar` zet het saldo niet meer terug.
- **Netto deze sessie** telt gratis rondes (rad, gratis kraslot) niet meer mee, zoals de statistieken.
- **Eigen grens per ronde** zit nu in `schil.limieten()` (maxInzet ≤ grens, Hold'em ≤ grens / 3): de inzet gaat niet meer
  hoger dan je grens, in plaats van een weigering na Delen.
- **Eerlijk spel**: de nagerekende ronde zegt wat er gebeurde (getal, kaarten, vakjes, knalpunt), bedragen tot op de cent, en
  "Zelf narekenen" legt SHA-256 en HMAC-SHA256 (`klant_zaad:nonce:blok`) uit.
- **Centen**: statistieken en roulette (la partage € 0,50) tonen centen als het geen hele euro's zijn.
- **VIP en High roller**: `data-lid` op `.cspel`; VIP gouden fiches, High roller zwart-gouden fiches en een bordeauxrood laken
  (kaarttafels en roulette, ook het wiel). "Zo werkt het" noemt de hogere limieten. Dat beloofde lid.js al ("VIP-fiches",
  "eigen fiches, lakenkleur"), het bestond nog niet.
- **Breedte**: `.cpag` volgt `--inhoud-max` zoals elk scherm (was 1240 px, 6 px breder); kaart in twee kolommen zonder gat.
- Roulette op 390: het kleine wiel schoof bij scrollen over de kop (z-index 70 tegen 10); `.rl` is nu een eigen stapel.
- Uitleg Visdief en Gouden Draak: "drie of meer gelijke van links af", gongs genoemd. Voettekst lobby: link in de regel.
Test: `tests/speel/casino/afwerk.test.js`.
- (A2-7, later) **Roulette en baccarat liepen vast na de eerste ronde** (speeltest mobiel 2): na de uitslag stond de inzet nog
  op de tafel met "Draai € 6" en "Verdubbelen", maar Draai/Delen wiste hem eerst en gaf dan "druk op Herhalen". Nu speelt
  Draai/Delen de inzet die er staat, Verdubbelen verdubbelt hem; een tik op de tafel begint een nieuwe inzet.
- Rad: na middernacht (05:00) zonder herladen bleef de knop "Draai gratis" dood (fase klaar). Vakken op het rad tonen hele
  euro's naar beneden (belooft nooit meer dan de uitbetaling). "Netto deze sessie" en de herinnering met centen.
- Test: `tests/speel/casino/tien-rondes.test.js` (elk van de twaalf spellen tien rondes met echte tikken op 390, één tabblad).
