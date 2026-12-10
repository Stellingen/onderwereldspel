# Specialist 02-techniek/08: geautomatiseerd testen van het klikspel, de minigames en de server

Gelezen: `BRIEF.md`, `00-koers.md`, inventaris 01, 04 (vooral §4 Metingen) en 08, concept `ontwerp/02-techniek.md` (§9, §10, §11),
`package.json`, `scripts/fleesim.js`, `scripts/lp-rec.js`, `scripts/lp-facts.js`, `scripts/dev-local.sh` en het meetscript van
inventaris 04 (`mg04/bench.js`). Op deze machine: Node 22.23, Playwright 1.63 (alleen de bibliotheek, geen `@playwright/test`),
Chromium in `/opt/pw-browsers`, 2 kernen. Er is nu geen enkele test; `npm run lp:check` is de enige controle.

## 1. Beste praktijk, toegespitst op dit spel

1. **Lagen met een vaste rolverdeling.** Factorio draait snelle eenheidstests zonder graphics en integratietests die een kleine
   wereld bouwen, stappen laten lopen en de uitkomst (een CRC) vergelijken met een bewaarde waarde; zo valt elk verlies van
   determinisme meteen op. [Factorio, Friday Facts #60: Tests all around](https://factorio.com/blog/post/fff-60)
2. **Rooktests als poort, daarna functionele sets; wachten op een toestand, nooit vaste pauzes.** Riot draait ±5.500 gevallen per
   build; nieuwe tests staan eerst een week in "staging" voordat ze de build mogen tegenhouden.
   [Riot, Automated Testing for League of Legends](https://technology.riotgames.com/node/33)
3. **Niet-determinisme uitroeien in plaats van herhalen**: klok inpakken, elke test zijn eigen begintoestand, onbetrouwbare
   tests in quarantaine met een eigenaar. [Martin Fowler, Eradicating Non-Determinism in Tests](https://martinfowler.com/articles/nonDeterminism.html)
4. **Flakiness is normaal als je er niets aan doet**: bij Google gaf 1,5% van de runs een wisselende uitslag en zat in 84% van de
   overgangen groen→rood een wisselende test. Automatisch herhalen verbergt echte races.
   [Google Testing Blog, Flaky Tests at Google and How We Mitigate Them](https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html)
5. **Vaste stap maakt een spel herhaalbaar**: dezelfde invoer op dezelfde stap geeft dezelfde uitkomst, ongeacht de framerate.
   Dat is de voorwaarde voor bots en replays. [Glenn Fiedler, Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/)
6. **Tijd in de browser besturen**: Playwright's `page.clock` vervangt `Date`, timers, `requestAnimationFrame`, `performance` en
   `Event.timeStamp`; `install` moet vóór alles, `runFor(ms)` laat timers en frames lopen.
   [Playwright, Clock](https://playwright.dev/docs/clock)
7. **`node:test`** isoleert per bestand in een eigen proces; `run({concurrency})` staat standaard op één bestand tegelijk; er zijn
   reporters `spec`/`junit`, nep-timers (`t.mock.timers`), snapshots en `--test-forbid-only`. [Node.js, Test runner](https://nodejs.org/api/test.html)
8. **Schermafbeeldingen alleen vergelijken op dezelfde machine en browserversie**; drempel per pixel plus een maximum aantal
   afwijkende pixels; vluchtige delen verbergen. [Playwright, Visual comparisons](https://playwright.dev/docs/test-snapshots) ·
   [Playwright, page.screenshot (animations, caret, mask, style)](https://playwright.dev/docs/api/class-page#page-screenshot)
9. **CPU-vertraging is relatief aan de machine**: 4× is bedoeld om een snelle desktop op een middenklasse telefoon te laten lijken;
   op een tragere machine moet je de factor ijken. [Lighthouse, Throttling](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md)
10. **Haperingen meten per frame**: `long-animation-frame` (Chrome 123+) vangt ook frames die door veel kleine taken te laat zijn,
    met `blockingDuration` en schuldige scripts; Event Timing geeft invoer tot beeld (minimumdrempel 16 ms).
    [Chrome, Long Animation Frames API](https://developer.chrome.com/docs/web-platform/long-animation-frames) · [web.dev, INP](https://web.dev/articles/inp)
11. **Eén browser tegelijk op een kleine machine**: Playwright raadt in CI één worker aan voor stabiliteit; meer workers dan kernen
    geeft "onnodige time-outs en fouten". [Playwright, Continuous Integration](https://playwright.dev/docs/ci)

## 2. Toets

**Goed in het concept (§9, §10)**
- Geen nieuwe afhankelijkheden: `node:test` + `require('playwright')`. Eigen testserver op 3199 met eigen database `ow_test`; de
  dev-server op 3100 blijft ongemoeid. `/api/test/*` alleen bij `OW_TEST=1` en weigeren te starten met `NODE_ENV=production`.
- Zaad voor casino en minigames, `MG.stats`, budgetten in `budget.json` met de gemeten waarde in de foutmelding, verboden patronen
  als eenheidstest, verhaalcontrolesom, "een onderdeel is pas af als zijn tests in `npm test` staan". Allemaal overnemen.
- `scripts/fleesim.js` bewijst al dat spellogica zonder browser via `vm` kan draaien met een mens-achtige bot (reactie 0,3/0,45/0,6 s,
  8/12/20% fouten). Dat is het model voor alle bots.

**Fout of zwak**
1. **Minigametests in echte tijd worden wisselvallig.** §10 noemt "winnen met geschreven perfecte invoer", maar zegt niet hoe de
   test weet wanneer hij moet drukken. Op 2 gedeelde kernen schuift een frame zo 30 tot 100 ms; een venster van ±70 ms wordt dan
   loterij. `lp-rec.js:8` zegt het al: "een vaste seed maakt een take niet herhaalbaar: de spellen lopen op performance.now()".
   Oplossing: functionele minigametests op `page.clock` (3.5), prestatie apart op echte tijd.
2. **RTP "200.000 rondes binnen ±1%" (§10 eenheid) faalt willekeurig of zegt niets.** Gerekend: roulette op één nummer heeft per
   ronde σ = 5,84× de inzet, dus bij 200.000 rondes is de standaardfout 1,31% en de 4σ-grens 5,2%. Voor ±1% met 4σ zijn 5,5 miljoen
   rondes nodig; voor een slot met σ ≈ 10 zelfs 16 miljoen. Zie 3.2.
3. **Markt "drift binnen marge over 100.000 tikken" kan de drift niet zien.** Bij 60% jaarvolatiliteit is σ per tik van 5 min
   0,00185; de standaardfout van het gemiddelde over 100.000 tikken is 5,9·10⁻⁶, acht keer groter dan een drift van 8% per jaar
   per tik (7,6·10⁻⁷). Test de vorm en de trekking los (3.2).
4. **Geen visuele controle**, terwijl de eigenaar juist de uitstraling en "het eigen personage in elke minigame" (brief 6, 7) wil
   zien. Er is geen test die vaststelt dat een minigame het eigen personage toont.
5. **Prestatie zonder ijking en zonder ruimtecheck.** 4× op een gedeelde 2-kernmachine geeft per uur andere getallen. Inventaris 04
   waarschuwt ook: headless rastert canvas in software. Geen regel voor mediaan of herhalen.
6. **Geen bots die echt spelen** naast de "perfecte invoer": er is geen controle dat raak-maar-wat-drukken niet wint, dat niets doen
   verliest, en dat een gemiddelde speler binnen de bedoelde slaagkans valt (inventaris 04 §5: winnen moet meer geven dan overslaan).
7. **Geen beleid voor wisselvallige tests** en geen grens aan de looptijd. Zonder die twee wordt `npm test` overgeslagen.
8. **Geen "aap"-test** (willekeurig klikken met zaad). Goedkoop en vindt bij een herbouw van 43 pagina's veel losse fouten.

## 3. Aanbevelingen

### 3.1 Eén opdracht, vaste volgorde, vaste tijden

`npm test` = `node scripts/test.js`. Het script zet een slot (`/tmp/claude-0/ow-test.lock`, één run tegelijk op de machine),
maakt `ow_test` leeg op de bestaande MariaDB-socket, draait de migraties, start de testserver (3199, eigen pid, alleen die wordt
gestopt) en draait de lagen na elkaar met `run({files, concurrency})`. Eerste rode laag: de rest draait wel, maar de samenvatting
zegt "ROOD". Uitvoer: `spec` op het scherm, `junit` naar `tests/uit/junit.xml`, schermafbeeldingen en sporen naar `tests/uit/`.

| Laag | Map | Parallel | Streeftijd | In `npm test` | In `test:alles` |
|---|---|---|---|---|---|
| Eenheid | `tests/eenheid` | 2 processen | ≤ 40 s | ja | ja |
| Server (API) | `tests/server` | 1 | ≤ 90 s | ja | ja |
| Verhaal-rook | `tests/verhaal` | 1 browser | ≤ 60 s | ja (eerst van de browserlagen) | ja |
| Speel: pagina's | `tests/speel/paginas` | 1 browser | ≤ 3 min | ja | ja |
| Speel: minigames | `tests/speel/mg` | 1 browser | ≤ 4 min | ja | ja |
| Visueel | `tests/visueel` | 1 browser | ≤ 2 min | ja (telefoon) | ja (ook computer) |
| Aap | `tests/speel/aap.test.js` | 1 browser | 90 s | nee | ja |
| Bots en sims | `tests/sim` | 2 processen | ≤ 3 min | nee | ja |
| Prestatie | `tests/prestatie` | 1, machine rustig | ≤ 12 min | nee | ja |

`package.json`: `test`, `test:snel` (eenheid + server, voor elke commit), `test:alles` (vóór deploy, verplicht),
`test:prestatie`, `test:visueel -- --bijwerken`, `test:een -- <bestand>`. Totaal `npm test` ≤ 12 min, `test:alles` ≤ 30 min.
Per test standaard time-out 30 s, browsertest 60 s. Geen `.only` (`forbidOnly: true`).

### 3.2 Eenheden (`node:test`, geen browser)

- **Formules met tabellen**: kans, buit, wachttijd, energie op tijd, borg, emmers. De verwachte waarden komen als tabel uit het
  economie-ontwerp in `tests/eenheid/tabellen/*.json`, niet uit de code zelf (anders test je de formule tegen zichzelf).
- **Eigenschappen** met een eigen kleine generator (zaad, 2.000 gevallen): kans altijd 0..1, buit nooit negatief, meer training
  nooit lagere kans, wachttijd VIP ≤ gratis, `R.energieNu` monotoon in de tijd en ≤ max.
- **Casino**: waar het kan **exact** uitrekenen (roulette, mines, vaste rollenstrips zonder vallen: alle stops opsommen); anders
  simuleren met vast zaad en een grens van 4 standaardfouten uit de steekproef zelf. De 10-miljoen-simulatie in `npm run sim`.
- **Markt**: (1) met `Z = 0` en zonder sprong is één tik exact `p·exp((μ−σ²/2)Δt)`; (2) de trekking `Z` over 100.000 tikken heeft
  gemiddelde |m| < 0,013 en variantie 1 ± 0,02 (4σ); (3) geen negatieve prijs, crash zet het fonds dicht.
- Bundelaar, invoerlaag (`e.timeStamp` → speltijd, pauze, correctie), vaste lus, stand-schema en migraties, verboden patronen,
  verhaalcontrolesom, spelersteksten (`lp-facts.js --check` en de woordenlijst) zoals §10.
- **Determinisme per minigame** (Factorio): elk spel met zaad 1..20 en een vaste invoerlijst geeft een vaste hash van de uitslag.

```js
// tests/eenheid/kans.test.js
const { test } = require('node:test'), assert = require('node:assert/strict');
const R = require('../../gedeeld/regels'), tabel = require('./tabellen/kans.json');
for (const r of tabel) test(`kans ${r.klus} rang ${r.rang} training ${r.vaardig}`, () => {
  assert.ok(Math.abs(R.kans(r.invoer) - r.verwacht) < 1e-9, `kreeg ${R.kans(r.invoer)}`);
});
```

### 3.3 Testhaken: wat het spel in testmodus extra levert

Alleen als de server met `OW_TEST=1` draait: een extra bestand `klik/src/toets/toets.js` achteraan de bundels (in productie
niet aanwezig; een eenheidstest controleert dat de productiebundel geen `__OW_TOETS` bevat).

- `window.__OW_TOETS = { klaar(), stand(), tegoed(), mg: { staat(), zaad(n) }, fouten: [] }`. `klaar()` is true als er geen
  verzoek, geen `requestAnimationFrame`-vernieuwing en geen opslaan meer wacht: de enige manier van wachten in een test.
- `MG.registreer` krijgt optioneel `toets: { staat(spel) → plain object }` zodat een bot de toestand kan lezen.
- Server: `POST /api/test/account {tier, stand:'nieuw'|'midden'|'rijk'|'cel', tegoed}` → cookie; `POST /api/test/tijd {plus_ms}`;
  `POST /api/test/zaad {casino, mg}`. Elke test maakt zijn eigen account (`t_<bestand>_<n>`), dus geen volgorde-afhankelijkheid.
- Vaste standen in `tests/hulp/standen/*.json`, gemaakt met de echte migraties, zodat pagina's ook in de cel of gezocht getest worden.

### 3.4 Speeltests per pagina

`tests/speel/paginas.json` is de lijst die het UI-ontwerp vult; een eenheidstest faalt als een pagina uit `OW.pagina(...)` er
niet in staat.

```json
{ "pad": "/game/misdaden", "tier": 0, "stand": "midden",
  "hoofdactie": { "klik": "[data-actie=klus][data-arg=zakken]", "verwacht": ".mg-overlay" },
  "masker": [".klok", ".ranglijst-tijd"], "computer": true }
```

Per regel, op telefoon (390×844, `isMobile`, `hasTouch`) en waar `computer` staat ook op 1280×800: pagina opent zonder
`pageerror`, zonder `console.error` en zonder verzoek met status ≥ 400 (vooraf toegestaan in een lijst); `scrollWidth ≤ innerWidth`;
geen verzoek naar `/js/` of `/css/`; hoofdactie werkt; terugknop brengt het vorige pad; elke knop heeft een zichtbare naam.
Daarnaast de stromen uit §10: registreren → karakter → eerste klus; offline (`context.setOffline(true)`) doorspelen en na herstel
opslaan; tweede tabblad; tweede apparaat (409); `page.route` laat `/api/spel/bewaar` drie keer falen → balk verschijnt, daarna
groen; casinoronde met verbinding weg na het verzoek geeft na herstel dezelfde uitslag.

### 3.5 Minigames: nep-klok en vier bots

**Functioneel op de nep-klok.** `page.clock.install()` vóór `goto`, dan het spel starten en zelf de tijd laten lopen. Elke frame
is dan precies 1000/60 ms, ook als de machine druk is; invoer gaat via echte toetsen en tikken (`page.keyboard`, `page.touchscreen`).
Eerste test van het raamwerk: controleren dat `e.timeStamp` en `performance.now()` de nep-klok volgen (de documentatie noemt beide).

```js
// tests/hulp/mg.js
async function speel(page, id, bot, { zaad = 7, moeilijk = 0.5, bron = 'toets', maxMs = 120000 } = {}) {
  await page.evaluate(([id, z, m]) => { window.__u = null; MG.speel(id, { zaad: z, moeilijk: m }).then(u => (window.__u = u)); },
                      [id, zaad, moeilijk]);
  await page.locator('.mg-start').click();                 // uitleg weg; aftellen loopt op de nep-klok
  for (let t = 0; t < maxMs; t += 1000 / 60) {
    const st = await page.evaluate(() => window.__OW_TOETS.mg.staat());
    for (const a of bot(st)) await (bron === 'tik' ? page.touchscreen.tap(a.x, a.y) : page.keyboard.press(a.code));
    await page.clock.runFor(1000 / 60);
    if (await page.evaluate(() => window.__u)) break;
  }
  return page.evaluate(() => window.__u);
}
```

Een evaluatie per frame kost ±1 ms; een spel van 20 s speltijd is zo ±10 s echte tijd. Te traag voor honderden potjes, daarom:

**Bots** in `tests/hulp/bots/<spel>.js`, elk een pure functie `staat → [acties]`, dezelfde code in browser en Node:

| Bot | Gedrag | Verwacht (per spel, op moeilijkheid 0,5) |
|---|---|---|
| `perfect` | drukt op het midden van elk venster | wint 20/20 zaden, score ≥ 0,95 |
| `mens` (goed/gem/slecht) | profielen uit `fleesim.js`: reactie 0,30/0,45/0,60 s, fouten 8/12/20%, plus 40 ms (toets) of 70 ms (tik) vertraging | slaagkans binnen de band uit het minigame-ontwerp, ±5 procentpunt |
| `stamper` | drukt elke 50 ms op alle toetsen van het spel | wint ≤ 5% (stampen mag niet lonen) |
| `niets` | doet niets | verliest altijd, `reden` is `tijd` of `fouten`, nooit `klaar` |

In de browser (`npm test`): per spel `perfect` met toetsen en met tikken, `niets`, één keer pauze via
`visibilitychange` midden in het spel (speltijd staat stil, klok van de schil stond stil, opslaan wachtte), uitslag heeft de vorm
`{ok, score, treffers, fouten, duur_ms, reden, stats}`. In Node (`tests/sim`, `test:alles`): `mens` en `stamper` met 500 zaden
per moeilijkheid via de spelmodule zelf (`maak(ctx)` met `teken` uit), zoals `fleesim.js` nu. Eis aan het raamwerk: `stap` en
`invoer` raken geen DOM en geen canvas, anders kan dit niet.

**Eigen personage.** Per spel met `persoon`: twee testaccounts met een duidelijk ander karakter (huid, haar, jas). Na het aftellen
`MG.huidig.ctx.persoon.sleutel === Persoon.sleutel(spec)` en een schermafbeelding van het spelerkader: de twee kaders moeten > 10%
van de pixels verschillen. Zo faalt een spel dat terugvalt op een standaardpoppetje.

### 3.6 Visuele controle

- Schermafbeeldingen met nep-klok op een vaste tijd, vast zaad, `animations: 'disabled'`, `caret: 'hide'`, `mask` uit
  `paginas.json`, `scale: 'css'`, DPR 1, Chromium-vlaggen `--font-render-hinting=none --force-color-profile=srgb --hide-scrollbars`.
  Fonts komen al van eigen server, dus geen externe wachttijd.
- Vergelijken zonder pakket: beide PNG's in een lege pagina op een canvas zetten, per pixel het kleurverschil (YIQ, drempel 0,1 zoals
  pixelmatch) en een verschilbeeld terug via `toDataURL`. Falen bij meer dan 0,2% afwijkende pixels of één blok van 8×8 dat helemaal anders is.
- Basisbeelden in `tests/visueel/basis/<telefoon|computer>/<naam>.png` plus `meta.json` met Chromium-versie. Andere versie: de laag
  meldt "basisbeelden horen bij Chromium X, overgeslagen" en is geel, niet groen. Bijwerken alleen met `--bijwerken` en het
  verschilbeeld in de commit-uitleg.
- Wat: elke pagina op telefoon, 8 hoofdpagina's ook op computer, elk minigame het eerste speelframe en het uitslagscherm, de
  karaktermaker met drie vaste karakters, de voorpagina-tabs. Geschat ±90 beelden, ±6 MB in de repo.

### 3.7 Prestatie

- **Ijken eerst** (`tests/prestatie/ijk.js`): een vaste rekenlus van ±200 ms op een lege pagina zonder vertraging. De factor wordt
  `clamp(1, 6, 4 · gemeten_ms / referentie_ms)`; `referentie_ms` staat in `budget.json`. De gebruikte factor staat in het verslag.
- **Rust eisen**: `os.loadavg()[0] < 0,8` en geen andere Chromium van deze run. Anders tot 2 min wachten; daarna "onbetrouwbaar,
  overgeslagen" (geel), nooit een rode uitslag op een drukke machine.
- Vlaggen `--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows`.
- Echte klok, echte invoer met de `mens`-bot, 10 s per spel, 3 keer, de **mediaan** telt. Meten met `long-animation-frame`
  (`blockingDuration`) naast `longtask`, Event Timing met `durationThreshold: 16`, eigen rAF-teller, `MG.stats`,
  `Performance.getMetrics` (heap, knopen). Budgetten uit §9; bij falen de drie metingen en het schuldige script uit LoAF erbij.
- Het meetscript `mg04/bench.js` van inventaris 04 is de opzet; de getallen van nu (Rennen 22 fps, 132 ms) staan als "was" in het verslag.

### 3.8 Verhaal-rook

Zoals §10, aangevuld: draait als **eerste** browserlaag; testaccount via `/api/test/account`; een netwerkfilter faalt op elk
verzoek buiten `/verhaal/`, `/img/`, `/audio/`, `/media/`, `/fonts/` en `/api/verhaal/*`; één schermafbeelding van hoofdstuk 1
tegen een basisbeeld; stand opslaan, pagina herladen, hoofdstuk en positie zijn er nog. Samen met `BEVROREN.sha256` in elke run.

### 3.9 Aap en wisselvallige tests

- **Aap** (`test:alles`): zaad uit de datum, 600 willekeurige klikken op zichtbare `[data-actie]`, `a[data-nav]` en knoppen over alle
  pagina's, minigames meteen gestopt. Rood bij `pageerror`, `console.error`, een 5xx of een `fout_log`-regel. Het zaad staat in de uitvoer.
- **Geen automatisch herhalen dat groen maakt.** Faalt iets en slaagt het bij een tweede poging, dan is de uitslag "wisselvallig"
  (rood in `test:alles`). `tests/quarantaine.json`: `{test, reden, eigenaar, tot}`, hooguit 3 tests en hooguit 7 dagen; verlopen =
  rood. Nieuwe browsertests draaien eerst 20 keer achter elkaar groen (`npm run test:een -- --herhaal 20`) voor ze erin mogen.

### 3.10 Mappen

```
tests/
  eenheid/    *.test.js, tabellen/*.json
  server/     *.test.js                     (fetch tegen 127.0.0.1:3199)
  verhaal/    rook.test.js
  speel/      paginas.json, paginas.test.js, stromen.test.js, mg/<spel>.test.js, aap.test.js
  visueel/    visueel.test.js, basis/{telefoon,computer}/*.png, meta.json
  sim/        mg-bots.test.js, casino-rtp.sim.js, markt.sim.js
  prestatie/  ijk.js, budget.json, game.test.js, mg.test.js
  hulp/       server.js browser.js mg.js beeld.js (pixelvergelijking) standen/*.json bots/<spel>.js
  quarantaine.json
  uit/        (genegeerd door git) junit.xml, beelden, sporen
scripts/test.js
```

## 4. Wat minimaal groen moet zijn voor de lancering

1. `npm test` op een schone checkout groen, binnen 12 minuten, twee keer achter elkaar (geen wisselvallige tests).
2. `npm run test:alles` groen of alleen geel om een gemelde reden (Chromium-versie, drukke machine), en quarantaine leeg.
3. Verhaal: controlesom gelijk, rooktest groen, geen verzoek buiten de toegestane paden.
4. Eenheden: alle tabelrijen van kans, buit, wachttijd, energie, borg en emmers; eigenschappen; stand-schema en migraties; bundelaar.
5. Verboden patronen: nul inline handlers, `Date.now()` alleen in `klok.js`, `innerHTML =` alleen in `vak.js`, sectie `"oud"` leeg,
   geen `__OW_TOETS` in de productiebundel.
6. Server: inloggen, sessie intrekken, CSRF, rem met verzonnen `X-Forwarded-For`, 409 tweede apparaat, grootboek (geldig, te groot,
   dubbel `n`), `T.tier = 2` levert niets op, klok een dag vooruit levert niets op.
7. Casino: zelfde `ronde_id` drie keer is één afschrijving; RTP exact of binnen 4 standaardfouten voor elk spel dat blijft.
8. Betalen met de nep-provider: alle statussen, dezelfde webhook drie keer is één verlenging.
9. Elke pagina uit `paginas.json` op telefoon: opent zonder fout, hoofdactie werkt, geen horizontaal scrollen.
10. Elke minigame die bij een misdaad of de bajes hoort: `perfect` wint met toetsen én tikken, `niets` verliest, pauze bij tabwissel
    werkt, eigen personage zichtbaar (sleutel en beeld).
11. Sim: `stamper` ≤ 5% winst en `mens-gem` binnen de band van het minigame-ontwerp, voor elk spel.
12. Stromen: registreren tot eerste klus, offline doorspelen en opslaan, casinoronde na verbindingsverlies.
13. Prestatie (mediaan van 3, geijkt): `/game` speelbaar ≤ 3,5 s koud, 0 lange frames in 30 s stilstand, elk minigame ≥ 55 fps en
    invoer tot beeld mediaan ≤ 50 ms, heap ≤ 60 MB na 10 min.
14. `/api/gezond` 503 zonder database; kopteksten en CSP op elke paginasoort.

Kan na de lancering: aap in elke run, visueel op computer voor alle pagina's, sim met 10 miljoen rondes elke nacht, junit naar een overzicht.

## 5. Wat eruit kan en wat moet blijven

- **Blijft**: `lp:check` (wordt een eenheidstest), het bot-idee en de profielen van `fleesim.js` (verhuist naar `tests/hulp/bots`),
  de meetopzet van `mg04/bench.js`, de testaccounts via de lokale API, de regel "nooit tegen de live site".
- **Eruit**: tests die spellen starten via globale functies (`fleeGame(2)`, `__cg.m` ophogen) zoals `lp-rec.js` en `bench.js` nu
  doen; straks alleen via `MG.speel` en de testhaken. Vaste `waitForTimeout`-pauzes. RTP met een vaste ±1%-grens. Driftmeting op tikken.

## 6. Vijf beslispunten

1. **Minigametests op de nep-klok, prestatie apart op echte tijd.** Advies: ja. Risico als niet: op 2 gedeelde kernen worden
   minigametests wisselvallig, iedereen leert ze te negeren en echte timingfouten in de vensters glippen erdoor.
2. **Spellogica moet zonder DOM en canvas draaien** (`stap` en `invoer` puur, alleen `teken` tekent). Advies: harde eis in het
   raamwerk, met een eenheidstest die elk spel in Node 1.000 stappen laat lopen. Risico als niet: geen bots op schaal, balans
   (slaagkans per moeilijkheid, stampen loont niet) alleen te meten met trage browserruns.
3. **Visuele controle in `npm test` (telefoon) met basisbeelden per Chromium-versie.** Advies: ja, ±90 beelden. Risico als niet:
   kapotte opmaak, verkeerd personage of een lege canvas wordt pas door spelers gezien; de eigenaar vraagt juist om uitstraling.
4. **Prestatie geijkt, mediaan van 3, geel bij een drukke machine, verplicht vóór deploy maar niet in elke `npm test`.** Advies: ja.
   Risico als niet: wisselende rode uitslagen zonder oorzaak, of een `npm test` van 30 minuten die niemand meer draait.
5. **Geen herhaal-tot-groen; quarantaine van hooguit 3 tests en 7 dagen.** Advies: ja, plus 20× groen voor een nieuwe browsertest.
   Risico als niet: zoals bij Google wordt de meeste rode uitslag ruis, en een echte race (opslaan, twee tabbladen, casino-ronde)
   wordt weggeherhaald tot hij live opduikt.
