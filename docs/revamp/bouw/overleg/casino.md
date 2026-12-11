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
