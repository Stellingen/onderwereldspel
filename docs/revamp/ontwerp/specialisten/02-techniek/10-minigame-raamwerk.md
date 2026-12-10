# Specialist 02-techniek/10: minigame-raamwerk, invoerlatentie en eerlijke timing

Gelezen: `BRIEF.md`, `00-koers.md`, inventaris `04-minigames.md` (helemaal), concept `ontwerp/02-techniek.md` (§3.5, §3.7, §4,
§9), en de code van `crimegames.js`, `crimegames2.js` (toetsen), `lockgame.js`, `flee.js`, `carchase.js`, `jailbreak.js:95-98`.
Rekenwerk met een klein node-script (normaal verdeelde drukfout, negatief-binomiaal winkans zoals `cgNB`).

## 1. Beste praktijk (met bronnen)

1. **Toetsen op positie, tekst op teken.** `e.code` is de fysieke toets (`Digit1`, `Numpad1`, `KeyA`), los van indeling,
   Shift en NumLock; `e.key` is het teken. Besturing op `code`, overtypen op `key`.
   [MDN, KeyboardEvent.code](https://developer.mozilla.org/docs/Web/API/KeyboardEvent/code) · [W3C, UI Events code values](https://www.w3.org/TR/uievents-code/)
2. **Oordeel op het tijdstip van de gebeurtenis.** `e.timeStamp` ligt op de tijdlijn van `performance.now()`, afgerond op
   0,1 ms (Chrome), 1 ms (Safari, Firefox) of 16,7 ms (Firefox met `resistFingerprinting`). `keydown`/`pointerdown` komen
   meteen, `pointermove` op het frame. [MDN, Event.timeStamp](https://developer.mozilla.org/docs/Web/API/Event/timeStamp) ·
   [Chrome, Aligned input events](https://developer.chrome.com/blog/aligning-input-events)
3. **Vaste stap met opteller en interpolatie**, framegat afkappen op 0,25 s, tekenen met `alpha = rest / stap`; invoer apart
   bufferen zodat hij bij 0 of 2+ stappen per frame niet verloren gaat of dubbel telt.
   [Glenn Fiedler, Fix your timestep](https://gafferongames.com/post/fix_your_timestep/) · [Jakub Tomšů, Input in fixed timestep](https://jakubtomsu.github.io/posts/input_in_fixed_timestep)
4. **Apparaatvertraging verschilt sterk**: aanraking plus scherm 35 tot 140 ms over 26 telefoons.
   [Penn State, To BYOD or not: device latencies](https://pure.psu.edu/en/publications/to-byod-or-not-are-device-latencies-important-for-bring-your-own-/) ·
   [DXOMARK, touch-to-display response time](https://www.dxomark.com/the-importance-of-touch-to-display-response-time-in-gaming)
5. **Mensen tikken met spreiding en vaste afwijking**: slagwerkers ±10-20 ms, niet-musici gemiddeld rond −50 ms; op beeld
   slechter dan op geluid. [Repp & Su, Sensorimotor synchronization review](https://link.springer.com/article/10.3758/s13423-012-0371-2)
6. **Vensters van ritmespellen**: osu! raak-300 = 80 − 6·OD ms (±80 bij OD 0), raak-50 = 200 − 10·OD; StepMania 5 ±22,5 /
   45 / 90 / 135 / 180 ms. Een casual "raak" ligt dus tussen ±80 en ±135 ms.
   [osu! wiki, Overall difficulty](https://osu.ppy.sh/wiki/en/Beatmap/Overall_difficulty) · [FFR, SM5 timing windows](https://www.flashflashrevolution.com/vbz/node/100084)
7. **Kalibreren**: kort, visueel, geen geluid tijdens het tikken, ±10 tikken, uitschieters weg.
   [Rhythm Quest devlog 10](https://rhythmquestgame.com/devlog/10.html) · **Vergevingsgezind**: invoerbuffer en "coyote
   time". [Maddy Thorson, Celeste & Forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/)
8. **Canvas**: statisch vooraf tekenen, lagen, klein doek opschalen, `alpha:false`, gehele coördinaten, geen `shadowBlur`.
   [MDN, Optimizing canvas](https://developer.mozilla.org/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas)
9. **Zelf pauzeren op `visibilitychange`**: rAF stopt in een verborgen tab, timers worden geknepen.
   [MDN, Page Visibility API](https://developer.mozilla.org/docs/Web/API/Page_Visibility_API) · geluid nooit als klok voor
   het oordeel ([web.dev, A tale of two clocks](https://web.dev/articles/audio-scheduling)).

## 2. Toets

**Goed in de code.** DOM-spellen halen 60 fps (inventaris §4). Sluipen, dealen en ritme beschrijven de stand al als functie
van `t` (`crimegames.js:80`, `:149`, `:157`), dus oordelen op een ander tijdstip is een kleine wijziging. Rennen en Plankgas
hebben al vaste stapjes (`flee.js:322`, `carchase.js:260`). Bajeswerk oordeelt op `performance.now()` bij de druk en
ontsnapfase 1 corrigeert al voor schermvertraging (`jailbreak.js:95-98`). Rennen kan een sprong al afbreken voor een buk
(`flee.js:155`): handig voor directe tik-zones (zie 5).

**Fout of zwak in de code.**
- **De ±42 ms komt uit het samenvoegen van spel en dobbelsteen**: `cgTarget` (`crimegames.js:308`) maakt het spel de hele
  kans (G × dobbelsteen ≈ 0,29), `cgSolve` maakt daar p ≈ 0,47 per poging van en `cgHalfWin` ±44 ms. Met een niet-
  gecorrigeerde tikvertraging van 60 ms en 50 ms spreiding wint een telefoonspeler dan **11%** in plaats van 29%; bij een
  traag toestel (100 ms) **0%**. Met toetsen en correctie 65%. Hetzelfde spel is dus een ander spel per apparaat.
- Oordeel op de stand van het vorige frame: `G.t` loopt alleen in de lus (`crimegames.js:339`), het slot gebruikt `x` uit
  het vorige frame (`lockgame.js:41`), de kluis telt een hoek op (`crimegames.js:96`) in plaats van hem uit `t` te rekenen.
- "1 doet niks": cijfers op `e.key` (`crimegames.js:301`, `crimegames2.js:206`, `:266`, `:293`) werken niet op AZERTY
  zonder Shift; een druk tussen twee vragen wordt stil genegeerd (`crimegames.js:106`: `if(!G.q…)return`), zonder enig
  teken; sluipen negeert een druk tijdens het pakken (`:87`). Een speler die niets ziet gebeuren denkt dat het hapert.
- Wandklok in slot en adem (`lockgame.js:43`, `:59`, `:78`), toetsherhaling niet afgevangen (`lockgame.js:50`, `:83`).
- Rennen en Plankgas beoordelen een tik pas bij `pointerup` (`flee.js:270`, `carchase.js:113`); `getBoundingClientRect` in
  de invoer (`flee.js:270`, `crimegames.js:329`); rennen start vanzelf na 6 s (`flee.js:318`); rem blijft hangen zonder `blur`
  (`carchase.js:104`); elke pijl slaat het filmpje over (`carchase.js:100`).
- Gedwongen layout in de invoerroute (`void offsetWidth`, `crimegames.js:316`, `flee.js:286`, `carchase.js:231`).

**Concept §4: goed**, met deze punten:
- `KeyQ` in de lijst (§4.2) hoort er niet in: `e.code` is al positie, `KeyA`/`KeyD` zijn op AZERTY vanzelf Q/D (ZQSD).
  Voor hacken (overtypen van A-F) moet juist `e.key` gebruikt worden, anders typt een AZERTY-speler "Q" om A te krijgen.
- De correctie 40/70 ms is vast; een deel ervan is beeldvertraging en die groeit met de frametijd. Zie 3.3.
- "Valt hij in een pauze, dan telt het begin van die pauze": beter **invoer tijdens pauze negeren** (de speler mikte op een
  stilstaand beeld), behalve "verder".
- "Hooguit 250 ms inhalen" en "de speltijd vertraagt niet" spreken elkaar tegen. Kies: alles boven 250 ms is **pauze**.
- Ondergrens ±50 ms voor toetsen is te krap (één frame op 30 fps plus spreiding van toetsenborden); ik kom op ±60 / ±75.
  Belangrijker: de ondergrens moet ook gelden **na** de dobbelsteen, anders blijft de ±42 ms gewoon bestaan.
- Tiktest "acht keer op de maat": op geluid meet je audio- en invoervertraging, niet beeld. Alle spellen zijn beeld: test
  op een knipperend of bewegend doel, geluid uit.
- Er ontbreken: zichtbaar oordeel (te vroeg/te laat in ms), automatisch bijstellen, foutmeting per druk in `stats`.

## 3. Het raamwerk

### 3.1 Bestanden (bundel `mg`, ook bruikbaar in de stad)

`mg-kern.js` (levenscyclus, overlay, pauze) · `mg-invoer.js` (acties, tijdstempel, correctie, kalibratie) · `mg-lus.js`
(klok, vaste stap, wachtrij) · `mg-doek.js` (resolutie, lagen) · `mg-oordeel.js` (vensters, uitslag) · `mg-stats.js`.

### 3.2 API

```js
MG.registreer('kluis', {
  titel: 'Kluis kraken', uitleg: {...},
  soort: 'timing',              // 'timing' | 'reactie' | 'keuze' | 'sim': bepaalt vensters en correctie
  acties: {
    druk: { codes: ['Space', 'Enter'], tik: 'veld' },          // tik: 'veld' | 'knop' | 'zones'
    kies: { codes: MG.cijfers(4) },                             // Digit1..4 en Numpad1..4 → waarde 0..3
    links: { codes: ['ArrowLeft', 'KeyA'], tik: 'zone:links' },
    teken: { tekens: /^[0-9a-f]$/i },                           // e.key, alleen voor overtypen
    rem: { codes: ['ArrowDown', 'KeyS'], vasthouden: true },
  },
  doek: { breed: 360, hoog: 640 } | null,
  maak(ctx, opties) { return { stap(dt) {}, invoer(ev) {}, teken(g, a) {}, hud() {} }; },
});
// ev = { actie, waarde, t, t_ruw, geleden, bron: 'toets'|'tik'|'muis', los, x, y }
//   t_ruw = speltijd van e.timeStamp; t = t_ruw − correctie[bron]; geleden = ctx.t − t (≥ 0)
// ctx: t, rng(), einde(u), geluid(naam), laag(naam, fn), persoon, telefoon, venster(), oordeel(tDoel, ev)
const u = await MG.speel('kluis', { moeilijk, P, zaad, oefen });
// u = { ok, score, treffers, fouten, precies, duur_ms, reden,
//       stats: { fps, frame_p95, latentie_med, apparaat, fout_med, fout_sd, n_timing, correctie } }
```

`ctx.oordeel(tDoel, ev)` → `{ fout, raak, precies, kant: 'vroeg'|'laat' }` met `fout = ev.t − tDoel` in ms. Elk
timingspel gebruikt deze ene functie, zodat vensters, correctie en meting overal gelijk zijn.

### 3.3 Invoer en correctie

```js
function speltijd(ts) {                      // ts op performance.now()-tijdlijn
  if (!(ts > 0) || ts > performance.now() + 1 || performance.now() - ts > 1000) ts = performance.now();
  return ts - klok.start - klok.pauzeTotaal;
}
correctie[bron] = kalibratie[bron] ?? (BASIS[bron] + 1.5 * frameMed);   // BASIS: toets 15, muis 15, tik 45 ms
// frameMed = mediane frametijd van de laatste 60 frames: 60 Hz → toets 40, tik 70 (zoals concept); 30 fps → 65 / 95
// begrensd op 0..150 ms
```

- Één `keydown`/`keyup` op `window` (capture), `pointerdown`/`pointerup`/`pointercancel` op het speelveld; overlay krijgt
  `tabindex=-1` en focus, knoppen `tabindex=-1` (spatie activeert dan nooit ook nog een knop). `e.repeat` weg, behalve
  bij `vasthouden`. Muis: alleen `e.button === 0`. Multitouch: elke `pointerdown` is een eigen druk.
- **Zelf bijstellen**: per druk in een timingspel met `|fout| < 2 × raak` wordt `fout` bewaard. Aan het eind, bij ≥ 8
  drukken: `correctie[bron] += clamp(0,5 × mediaan, −20, +20)`, in `localStorage` (`mg_corr`, per bron, met try/catch).
- **Kalibratie** in instellingen en eenmalig bij het eerste timingspel op een telefoon: een naald die 10 keer door een
  streep gaat, geluid uit, tik op de streep; min en max weg, mediaan = correctie. 15 seconden, overslaan mag.
- Zolang er niet gekalibreerd of bijgesteld is: de **late kant van elk venster × 1,2** (vertraging valt altijd laat uit).
- Rasterklok bij Firefox (`timeStamp` steeds een veelvoud van 16,7): `stats.ruw = true`, vensters + 8 ms.

### 3.4 Lus

```js
const STAP = 1000 / 120;
function frame(nu) {
  let d = nu - vorig; vorig = nu;
  if (d > 250) { klok.pauzeTotaal += d - 250; d = 250; }        // hapering of slaapstand = pauze, geen sprong
  const doelT = speltijd(nu);
  while (sim.t + STAP <= doelT) {
    while (rij.length && rij[0].t <= sim.t + STAP) geefInvoer(rij.shift());   // ctx.t = max(ev.t, sim.t)
    spel.stap(STAP); sim.t += STAP;
  }
  spel.teken(g, (doelT - sim.t) / STAP); hudAlsVeranderd();
  raf = requestAnimationFrame(frame);
}
```

Een druk die later binnenkomt dan zijn tijd (drukke hoofdthread) krijgt `geleden` mee. Timingspellen oordelen analytisch
op `ev.t` en hebben daar niets mee te maken; simulaties gebruiken `geleden` om de actie met terugwerkende kracht te laten
beginnen (sprong begint op `jumpT = geleden`). Rijen wissen eenmalige vlaggen na elke stap (bron 4).

### 3.5 Pauze

Pauze bij `visibilitychange` (hidden), `blur`, `pagehide` en de Esc-toets. Vastgehouden acties krijgen `los`. Tijdens pauze:
speltijd staat stil, invoer wordt genegeerd, het **speelveld wordt verborgen** (anders kun je bij onthouden, meekijken en
nakijken stilletjes blijven kijken). Verder: knop "Verder", daarna 1 s aftellen. Verversen blijft "betrapt".

### 3.6 Doek

`dpr = min(devicePixelRatio, 1,5)` en hooguit 1,0 miljoen pixels op een aanraakscherm (1,3 M op de computer); trap
omlaag 1,5 → 1,25 → 1,0 → 0,75 als p90 van de frametijd over 60 frames boven 20 ms ligt, nooit omhoog tijdens een spel.
`getContext('2d', { alpha: false })`, gehele coördinaten, statische lagen via `ctx.laag`, gloed en vignet als sprites,
`ResizeObserver` bewaart de maten (geen `getBoundingClientRect` in invoer of tekenen). DOM-spellen die al 60 fps halen
hoeven niet naar canvas: alleen `transform`/`opacity` per frame, geen `innerHTML` in de lus.

### 3.7 "Als ik op 1 moet klikken, moet het direct werken": de lijst

1. Reageren op `keydown` en `pointerdown`, nooit `click`, `keyup` of `pointerup`. 2. Cijfers op `e.code` (`Digit1`, `Numpad1`,
ook zonder NumLock). 3. **Zichtbaar antwoord in de handler zelf**: knop krijgt meteen een klasse, geluid uit een vooraf
gemaakte buffer (`sfx.js:10` maakt nu ruis bij elke druk); niet wachten op de lus. 4. **Nooit stil negeren**: een druk
tussen twee vragen geeft "Wacht…" (knop schudt, geen fout); tijdens 3-2-1 knippert "Nog niet". 5. Niets zwaars in de handler:
geen `innerHTML`, geen layout lezen. 6. Hoofdthread stil: `MG.bezig` zet `OW.klok`, opslaan en paginatimers stil, de pagina
eronder `inert` + `content-visibility:hidden`, geen `backdrop-filter`. 7. Speelveld: `touch-action:none`, `user-select:none`,
`-webkit-touch-callout:none`, `contextmenu` weg, `notap.js` uitgezonderd. 8. `AudioContext({latencyHint:'interactive'})`
openen bij de tik op Start (iOS). 9. Test: druk → zichtbaar mediaan ≤ 50 ms, p95 ≤ 80 ms bij 4× vertraging (concept §9).

## 4. Vensters per moeilijkheid

Moeilijkheid is hier zoals in de code: het spelersniveau uit P (`CG_LV`). Een beginner krijgt het krapste venster.
Halve vensterbreedte in ms, ná correctie, rond het doelmoment. "Precies" geeft de schone-klusbonus en score.

| Niveau (P) | Toets/muis raak | Tik raak | Precies | Vergelijk |
|---|---|---|---|---|
| Beginner (0-0,3) | ±75 | ±90 | ±30 | SM5 Great ±90, osu! OD 0 raak-300 ±80 |
| Gevorderd (0,3-0,55) | ±90 | ±105 | ±35 | osu! OD 5 raak-100 ±100 |
| Professional (0,55-0,8) | ±105 | ±120 | ±40 | SM5 Decent ±135 |
| Meester (0,8-1) | ±120 | ±135 | ±45 | |
| **Ondergrens, altijd** | **±60** | **±75** | | ook na dobbelsteen, zwaarte en lidmaatschap |
| Bovengrens | ±150 | ±165 | | daarboven is het geen timing meer |

Tussen de niveaus glijdend: `raak = 75 + 60 · P` (toets), `+15` voor tik. Reactiespellen (grijpen, route): reactietijd
nooit onder 450 ms toets / 500 ms tik plus correctie. Keuzespellen: deadline = antwoordtijd + correctie; hun moeilijkheid zit
in lezen en kiezen, niet in milliseconden. Contact maken: rode pijl (omkeren) nooit onder 600 ms per pijl.

Kans per druk bij deze vensters (model: spreiding 55 ms toets, 65 ms tik, restfout 10 ms): beginner 82-83%, gevorderd 89%,
professional 93-94%, meester 96-97%, op toets en tik gelijk. Dat is het doel: **apparaat maakt niet uit, kunde wel**.
De moeilijkheid voor de gemiddelde speler komt dan uit k/m, snelheid en afleiding: met deze vensters haalt een beginner
4/2 in 92%, 8/2 in 74% en 11/2 in 58%. Dus `cgSolve` omdraaien: venster vast uit de tabel, het spel zoekt k (binnen
`km(w)` + 0..4) en daarna snelheid tot G klopt. De spreiding is een aanname: `stats.fout_sd` meet de echte waarde (5.3).

## 5. Overzetten per spel

| Spel | Soort | Doel als functie van t | Acties (`e.code`) | Wat er verandert |
|---|---|---|---|---|
| Grijpen | reactie | rooster van wegkijk-momenten uit `rng` vooraf | druk | fase uit rooster i.p.v. aftellen in `tick`; oordeel `ev.t` in [start, start+L] |
| Sluipen | timing | `pos(t)` bestaat (`:80`) | druk | `G.t` → `ev.t`; druk tijdens pakken geeft "bezig" i.p.v. niets |
| Kluis | timing | hoek(t) = h0 + dir·ω·(t − t_draai) | druk | geen optellen meer in `tick`; `hw = raak · ω` |
| Dealen | timing | `x(t)` bestaat (`:149`) | druk | zone = 2 · raak · v; venster uit tabel |
| Ritme (zaag) | timing | omkeerpunten k · tb | druk | oordeel op `ev.t`; "dubbel" blijft; zoals bajes-werkplaats |
| Overval, gesprek, bellen, onthouden, nakijken, alarm, keuren, uitkijken, volgen | keuze | deadline | kies (`MG.cijfers(n)`), pijlen | DOM blijft; druk in de pauze tussen vragen geeft "Wacht"; onthouden/nakijken verborgen bij pauze |
| Meekijken | keuze | deadline per cijfer | cijfers via `e.code` | `getBoundingClientRect` uit tekenen (`crimegames2.js:218`) |
| Hacken | keuze | deadline per teken | **`e.key`** voor A-F, `e.code` voor 0-9 | groter raster op telefoon |
| Route | reactie | doorkomstmoment controle | links/rechts, `KeyA`/`KeyD`, tik-zones | baan op `ev.t`; 60 ms "coyote": wissel net na doorkomst telt nog |
| Slot + adem | timing | naald `tri(x0 + speed · t)`, adem `ph(t)` | druk | spelklok, geen herhaling, adem stopt de sloktijd |
| Rennen | sim | vaste stap 1/120 | zones, knoppen, vegen | tik-zones op `pointerdown` (links/rechts/midden = spring), veeg omlaag binnen 120 ms maakt er een buk van; `geleden` → sprong/baan begint eerder; 80 ms genade bij botsing net na een wissel; geen autostart; lagen + sprites, eigen personage |
| Plankgas | sim | idem | sturen, nitro, rem (vasthouden) | idem; `blur` laat rem los; filmpje alleen met Space/Enter/tik overslaan; HUD alleen bij verandering; verlopen vooraf; `ctx.font` zonder `var()` |
| Ontsnappen | timing + sim | fase 1 `pAt(t)` bestaat | per fase | eigen correctie (`:95-98`) weg, raamwerk-correctie erin; spatie zonder herhaling |
| Carjacken (6) | timing/reactie | per variant | `e.code` | oordeel op `ev.t`, geen `backdrop-filter` |
| Contact maken | keuze | deadline per pijl | pijlen, WASD | spelklok, herhaling weg, ≥ 600 ms per rode pijl |
| Taakstraf, verhoor, bon, bajeswerk | keuze/timing | bestaat | `e.code` | spelklok; listener via raamwerk dus altijd opgeruimd |
| Oefenen | | | | `MG.speel(id,{oefen:true})`, één aftelling; toont "gemiddeld 18 ms te laat" |

Volgorde: (1) kern, invoer, pauze, `MG.bezig`; (2) slot en een timingspel (dealen) als proef met meting; (3) overige
klus-spellen; (4) Rennen en Plankgas; (5) de rest. Elk spel krijgt een Playwright-test met vast zaad die op het exacte
doelmoment toetsen stuurt: omdat het oordeel op `timeStamp` werkt, is die test niet meer afhankelijk van frames.

### 5.3 Meten op de server

Bij de uitslag gaat `{spel, bron, n, fout_med, fout_sd, fps, correctie}` mee met het volgende opslaan; de server telt dat
op per spel en bron (geen ruwe drukken, geen persoonsgegevens). Na een week kun je de spreiding in §4 vervangen door de echte.

## 6. Wat eruit kan en wat moet blijven

**Eruit:** `cgKey` met `e.key`, eigen lussen per spel, wandklok-tijdlimieten, `dt`-afkapping op 50/100 ms, beoordelen op
`pointerup`, de eigen latentiecorrectie in `jailbreak.js`, autostart van Rennen, `void offsetWidth`, `backdrop-filter` op
overlays, verlopen per frame, het dubbel aftellen in `practice.js`, ruisbuffers maken tijdens het spel.

**Blijven:** het spelersmodel (`cgNB`, `cgSolve`) als rekenhulp, de analytische `pos(t)`/`x(t)`, de vaste stapjes en
spelregels van Rennen en Plankgas, de uitleg met Start/Overslaan, de 3-2-1, het bajeswerk als voorbeeld, `G.hint` (voor bots
en tests), "verversen = betrapt".

## 7. Vijf beslispunten

1. **Dobbelsteen uit het venster.** Advies: het spel stelt alleen G(P) in; vensters nooit onder ±60/±75 ms; de rest van de
   kans via k/m, snelheid of een aparte worp. Risico als niet: de ±42 ms blijft, telefoonspelers winnen 0-11% en iedereen
   slaat over.
2. **Correctie standaard aan, zelf bijstellend, met korte kalibratie.** Advies: ja, met de formule in 3.3 en het bijstellen
   per spel (±20 ms per keer). Risico als niet: tik voelt "te laat" terwijl de speler goed was, precies de klacht.
3. **Pauze verbergt het speelveld en is altijd toegestaan, ook bij een echte klus.** Advies: ja, met 1 s aftellen. Risico als
   niet: een melding of telefoontje kost een klus; zonder verbergen kun je onthouden en meekijken omzeilen.
4. **Werkende SVG-spellen niet naar canvas herschrijven.** Advies: alleen Rennen, Plankgas en nieuwe bewegende scènes op
   canvas; de klus-spellen houden SVG/DOM met `transform` per frame. Risico als wel: weken werk zonder winst (ze halen al
   60 fps); risico als niet: geen, zolang de lijst in 3.7 wordt gevolgd.
5. **Foutmeting naar de server.** Advies: ja, samengevat per spel en bron. Risico als niet: de vensters en het spelersmodel
   blijven een gok, en een balansfout per apparaat zie je pas aan klachten.
