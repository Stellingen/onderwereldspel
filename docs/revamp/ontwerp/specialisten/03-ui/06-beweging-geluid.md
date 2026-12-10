# 03-ui, specialist 06: beweging en geluid

Gelezen: BRIEF, 00-koers, inventaris 01, 03 en 04 (UX-delen), proto (`tokens.css`, `componenten.css`, `proto.js`), en in de code
`sfx.js`, `state.js` (toast, addXp), `pages/kluiskraker.js`, alle css op transition/keyframes, `navigator.vibrate` en
`AudioContext` in `public/js`. Een concept `03-ui-ux.md` staat er nog niet; ik toets daarom het prototype.
Doel van de eigenaar: het spel reageert direct en is niet saai. Mijn vertaling: **elke tik geeft binnen 100 ms iets terug,
elke beloning voelt als een beloning, en geen enkele animatie staat ooit tussen de speler en zijn volgende tik.**

## 1. Wat de beste praktijk is

1. **Binnen 0,1 s voelt als direct.** Onder 100 ms ervaart iemand de reactie als gevolg van zijn eigen handeling; bij 1 s raakt
   hij de draad kwijt. Dus: drukbeeld op `pointerdown`, uitkomst zichtbaar in hetzelfde frame als de actie, animatie daarna.
   [Nielsen, Response Times: The 3 Important Limits](https://www.nngroup.com/articles/response-times-3-important-limits/)
2. **Alleen `transform` en `opacity` animeren.** Die draait de compositor zonder layout of paint; `top/left` liet in de meting
   50% frames vallen, `transform` 1%. `will-change` alleen vlak voor en tijdens een animatie.
   [web.dev, How to create high-performance CSS animations](https://web.dev/articles/animations-guide)
3. **Curves met betekenis.** Wat binnenkomt vertraagt (decelerate), wat weggaat versnelt (accelerate), wat over het scherm
   gaat gebruikt een standaardcurve; binnenkomen duurt langer dan weggaan. Material 3: emphasized decelerate
   `cubic-bezier(.05,.7,.1,1)`, emphasized accelerate `(.3,0,.8,.15)`, standard `(.2,0,0,1)`.
   [Material Design 3, Easing and duration](https://m3.material.io/styles/motion/easing-and-duration/applying-easing-and-duration)
4. **"Juice" werkt, maar gedoseerd.** Jonasson en Purho lieten zien hoe hetzelfde spel met tweening, geluid, deeltjes en een
   klein schudje veel levendiger voelt. Les: veel kleine terugkoppeling bij gewone acties, grote alleen bij zeldzame momenten.
   [GDC Vault, Juice It or Lose It](https://gdcvault.com/play/1016487/Juice-It-or-Lose)
5. **Minder beweging is geen "alles uit".** Vervang verplaatsing, zoom, schudden en parallax door een korte vervaging; houd
   betekenis (wat veranderde) wel zichtbaar. Geef ook een eigen schakelaar in het spel.
   [web.dev, prefers-reduced-motion](https://web.dev/articles/prefers-reduced-motion) ·
   [W3C, Understanding SC 2.3.3 Animation from Interactions](https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions)
6. **Web Audio: één context, aanzetten bij de eerste tik.** Een context van vóór een gebaar staat in de wacht; `resume()` hoort
   in een invoerhandler. [Chrome, Web Audio, Autoplay Policy and Games](https://developer.chrome.com/blog/web-audio-autoplay)
7. **Audio Session `ambient`** laat spelgeluid de muziek van de speler niet onderbreken en respecteert de stilschakelaar op iOS.
   [MDN, Audio Session API](https://developer.mozilla.org/en-US/docs/Web/API/Audio_Session_API)
8. **Trillen is een extraatje.** `navigator.vibrate` werkt alleen in Chromium op Android; Safari heeft het niet, Firefox niet
   meer. Alleen na een gebaar en niet als de pagina verborgen is. Geen sterkte of frequentie, alleen duur en pauze.
   [MDN, Vibration API](https://developer.mozilla.org/en-US/docs/Web/API/Vibration_API) ·
   [Software Mansion, Haptic feedback on the web](https://swmansion.com/blog/haptic-feedback-on-the-web-why-the-web-deliberately-refuses-to-be-as-tactile-as-native-apps)
   iOS 18 geeft een tik bij `<input type=checkbox switch>`; bibliotheken misbruiken dat.
   [WebKit-commit, switch haptic feedback](https://lists.webkit.org/pipermail/webkit-changes/2023-December/294748.html)
9. **Geen feest bij verlies.** Bij gokkasten met meerdere lijnen beleven spelers een "winst" kleiner dan de inzet als winst,
   vooral door het geluid. Dat is precies wat een verantwoord casino niet moet doen.
   [Dixon e.a. 2010, Losses disguised as wins, Addiction](https://uwaterloo.ca/reasoning-decision-making-lab/sites/default/files/uploads/files/DixFugetal_10c.pdf)
10. **Geluid genereren in plaats van bestanden** is licht en bewezen in kleine spellen (ZzFX: een synth van ±1 KB met
    parameters per geluid). [ZzFX op npm](https://www.npmjs.com/package/zzfx)

## 2. Toets

**Goed in de huidige code**
- `sfx.js` maakt alles zelf met Web Audio, per slot een eigen klankpalet, elke toon krijgt een `stop()` en alles zit in een
  vangnet (`sfx.js:121`). Behouden als klankbron.
- Casino: de animatie toont alleen wat al verrekend is (inventaris 03), `kkCount` (`pages/kluiskraker.js:230`) is een nette
  oplopende teller met ease-out en valt terug op de eindwaarde. Reduced-motion zet de slots op de snelste stand.
- Toasts stapelen niet: hooguit drie, dezelfde melding telt op met ×2 (`state.js:360-365`).
- Het verhaal heeft al schakelaars voor schudden en trillen (`stad/verhaal-instellingen.js:31-33`): goed patroon.

**Fout of zwak in de huidige code**
- **Promotie is een toast** van 3,2 s met "Claim je beloning op je profiel" (`state.js:369`). Het grootste moment in het spel
  krijgt hetzelfde gewicht als "huur betaald". Familiepromotie idem (`pages/families.js:38`).
- **Geen geldteller en geen "+€" in de HUD**: geld springt. Alleen het casino telt op.
- **Geen trillen in het klikspel**; wel losse aanroepen in de stad (`stad-mini.js:39`, `stad-kraak.js:16`, `stad-npc.js:219`).
- **Geluid alleen aan of uit**, vaste master 0,35 (`sfx.js:3-4`), knop per slot met emoji (`pages/kluiskraker.js:88` e.a.).
  Geen volume, geen kanalen.
- **Meerdere AudioContexts** in de stad (`stad-sfx.js:14`, `stad-fiets.js:257`, `stad-bezorg.js:230`, `stad-h1.js:75`).
- **Ruisbuffer per geluid** met een `Math.random`-lus op de hoofdthread (`sfx.js:10`, `:15`), ook midden in de invoer.
- **Winstgeluid bij elke tumble** (`pages/kluiskraker.js:281`) ook als de ronde in totaal minder oplevert dan de inzet.
- **CSS beweegt dure eigenschappen**: 37× `transition: width`, 33× box-shadow, 75× background; keyframes met box-shadow (24),
  background (14), filter (13), height/width; 19× `backdrop-filter` in `style.css`; blur op slotrollen (inventaris 03 §4).
- `void el.offsetWidth` om animaties te herstarten (o.a. `stad-phone.js:140`, `stad-cars.js:223`, inventaris 04 §5).
- `style.css:275` zet bij reduced-motion álle animaties en overgangen uit, ook die alleen vervagen; er is geen schakelaar in het spel.

**Prototype**
- Goed: tokens `--d-snel 120 / --d-mid 200 / --d-traag 320` en drie curves (`tokens.css:92-95`); bladen, meldingen en dialogen
  komen binnen met transform+opacity (`componenten.css:267-303`); `data-beweging="weinig"` als eigen schakelaar.
- Zwak: meters animeren `width` (`componenten.css:243`); `.knop` animeert box-shadow (`:135`); skelet animeert
  `background-position` (`:350`); bij minder beweging gaan alle duren naar 0 (`tokens.css:127-130`), ook de vervaging die
  laat zien wat er veranderde; geen uit-animatie (de laag verdwijnt meteen, `proto.js` data-sluit); geen tokens voor
  drukken, tellers en vieringen.

## 3. Aanbevelingen

### 3.1 Tokens (in `tokens.css`, vervangt de huidige drie duren)

| Token | Waarde | Gebruik |
|---|---|---|
| `--d-druk` | 70ms | knop indrukken en loslaten |
| `--d-snel` | 120ms | kleur/staat, tab wisselen, weggaan van kleine dingen |
| `--d-mid` | 200ms | menu, tooltip, toast weg, dialoog weg |
| `--d-traag` | 280ms | blad of dialoog binnen, detailscherm in |
| `--d-nadruk` | 450ms | beloning verschijnt (pop, badge, ster) |
| `--e-uit` | cubic-bezier(.05,.7,.1,1) | binnenkomen (M3 emphasized decelerate) |
| `--e-in` | cubic-bezier(.3,0,.8,.15) | weggaan (M3 emphasized accelerate) |
| `--e-std` | cubic-bezier(.2,0,0,1) | verschuiven binnen het scherm |
| `--e-veer` | cubic-bezier(.34,1.4,.5,1) | alleen kleine beloningen, max 1,08× overschot |
| `--e-lin` | linear | aftellers, voortgang, draaiers |

### 3.2 Bewegingsregels per soort

| Soort | Duur | Curve | Wat beweegt | Bij minder beweging |
|---|---|---|---|---|
| Knop indrukken | 70 in / 120 uit | e-std | `scale(.96)` + donkerder laag (opacity) | alleen de laag |
| Schakelaar, keuzerondje | 120 | e-std | bolletje `translateX` | direct |
| Tab in de tabbalk | 0 voor inhoud, 120 voor de streep | e-std | streep `translateX`/`scaleX` | direct |
| Detailscherm in / terug | 220 / 160 | e-uit / e-in | `translateX(24px)`→0 + opacity | vervaag 120 |
| Blad (telefoon) open / dicht | 280 / 180 | e-uit / e-in | `translateY(100%)`→0; achtergrond opacity 0→.62 | vervaag 120 |
| Dialoog open / dicht | 200 / 140 | e-uit / e-in | `scale(.96)`→1 + opacity | vervaag 120 |
| Toast in / uit | 200 / 160 | e-uit / e-in | `translateY(12px)` + opacity; blijft 3 s (fout 5 s) | vervaag |
| Lijst die laadt | 160, 30 ms tussen rijen, max 6 rijen | e-uit | opacity + `translateY(6px)` | direct |
| Meter, xp-ring | 400 | e-std | `scaleX` of `stroke-dashoffset` op 1 element | direct |
| Afteller en voortgang | echte tijd | lin | `scaleX` via CSS-animatie met negatieve delay | blijft (geen beweging van plek) |
| Geld "+€" zweeft op | 700 | e-uit | `translateY(-24px)` + opacity 1→0 | blijft 1,2 s staan, vervaagt |
| Beloning-pop (badge, ster) | 450 | e-veer | `scale(.6→1)` + opacity | vervaag 150 |
| Schudden (arrestatie, klap) | 280, max 6 px, 4 slagen | lin | `translateX` op de kaart, nooit het hele scherm | nooit; rode rand vervaagt |
| Draaier (laden) | 800 per omwenteling | lin | `rotate` | trager, 1600 |

Vaste regels: (1) nooit langer dan 300 ms voor gewone navigatie; (2) weggaan ±30% korter dan binnenkomen; (3) maximaal
één element tegelijk met een veer; (4) tabwissels tussen hoofdonderdelen **zonder** schuifanimatie: de inhoud staat er
in het volgende frame, alleen de streep beweegt (de speler wisselt vaak en wacht er niet op).

### 3.3 Terugkoppeling in vier treden

De uitkomst staat in de toestand en in het getal op het moment van de actie; alles hieronder is versiering die je kunt
wegtikken of die gewoon doorloopt terwijl je verder klikt.

| Trede | Voorbeelden | Beeld | Geluid | Trillen (Android) |
|---|---|---|---|---|
| 0 tik | elke knop | indrukken 70 ms | `ui.tik` alleen op spelknoppen, niet op links | geen |
| 1 klein | klus gelukt, training klaar, kleine buit | kaart licht op (opacity-laag 300 ms), "+€" zweeft, teller loopt | `klus.gelukt`, `geld.klein` | 12 ms |
| 1 klein negatief | klus mislukt, geen energie | kaart kort `translateX` ±4 px ×2, rode rand vervaagt | `klus.mislukt` (zacht, laag) | 30 ms |
| 2 middel | grote buit (≥ 5× gemiddeld), level binnen rang, zaak betaalt uit, autoverzameling nieuw | banner bovenin 1,8 s, teller loopt, munten (max 8 DOM-stukjes) | `geld.groot`, `rang.level` | [15,50,25] |
| 2 middel negatief | betrapt, cel in, auto kwijt | rode rand (vooraf gemaakt vignet, opacity), boeien-icoon pop | `politie.arrest` | [80,50,140] |
| 3 groot | promotie, familiepromotie, eerste keer VIP/HR, max win | schermvullende kaart met personage in nieuwe rang, beloning knop "Pak je beloning" (geen "ga naar profiel"), 1,5 s opbouw, tik = alles meteen | `rang.promotie` (fanfare 1,6 s) | [20,40,20,40,60] |

Casino-regel: winstklank en -beeld alleen als de **totale** uitkomst van de ronde groter is dan de inzet. Uitkomst ≤ inzet
krijgt een neutrale toon (`casino.terug`) en een grijs bedrag, geen munten. Bij verlies kort en stil, geen "bijna"-klank.

### 3.4 Geldteller

```js
// OW.teller(el, naar): loopt vanaf de waarde die nu in beeld staat; een nieuwe wijziging onderbreekt en gaat verder.
function teller(el, naar) {
  const van = el._toon ?? naar, d = Math.abs(naar - van);
  el.setAttribute('aria-label', fmt(naar));            // schermlezer krijgt alleen de eindwaarde
  if (!d || minderBeweging() || document.hidden) return zet(el, naar);
  const ms = Math.min(1200, 350 + 160 * Math.log10(1 + d)); // €50 ±620 ms, €10.000 ±990 ms, €1 mln 1200 ms
  const t0 = performance.now(); cancelAnimationFrame(el._raf);
  const stap = t => { const p = Math.min(1, (t - t0) / ms), e = 1 - (1 - p) ** 3;
    zet(el, Math.round(van + (naar - van) * e)); if (p < 1) el._raf = requestAnimationFrame(stap); };
  el._raf = requestAnimationFrame(stap);
}
const zet = (el, v) => { el._toon = v; el.firstChild.nodeValue = fmt(v); };  // alleen een tekstknoop, geen innerHTML
```
Bedragen met `font-variant-numeric: tabular-nums` (controleer dat het gekozen font `tnum` heeft), zodat de HUD niet
verspringt. Omlaag (uitgeven) telt ook, maar in 250 ms vast: uitgeven moet niet "feestelijk" lang duren. Het hergebruikt
`kkCount`; het casino stapt over op deze ene functie.

### 3.5 Geluid

**Motor (`geluid.js`, één voor klikspel en stad, de verhaalmap houdt zijn eigen kopie):**
- Eén `AudioContext({latencyHint:'interactive'})`, gemaakt en `resume()` op de **eerste** `pointerdown`/`keydown` op het
  document, met een stille buffer om de uitgang op te warmen. Daarna kost een geluid geen opstarttijd meer.
- `navigator.audioSession.type = 'ambient'` waar dat bestaat.
- Graaf: bron → kanaal-gain (`ui`, `spel`, `casino`, `sfeer`) → master-gain → compressor (drempel −12 dB) → uitgang.
- Eén ruisbuffer van 1 s bij het starten; `fnoise` speelt een stuk eruit met willekeurige `offset`. Geen buffer per geluid.
- Afspelen begint op `ctx.currentTime` zonder marge; per geluid ±3% toonhoogte willekeurig tegen eentonigheid.
- Hooguit 10 stemmen tegelijk (oudste stopt), en hetzelfde geluid hooguit één keer per 50 ms.
- Tab verborgen: `ctx.suspend()`; zichtbaar: `resume()` bij de volgende tik.
- Volume: master 0-100 (standaard 60) en per kanaal; opslaan in de spelstand-instellingen (niet alleen `localStorage`).
  Volume-wijziging via `gain.setTargetAtTime(v, now, .02)` zodat er niets klikt. Geluid mag nooit een fout gooien (vangnet blijft).
- Bediening: één luidsprekerknop in de HUD (tik = stil/aan, lang drukken of op computer klikken = schuif), plus
  Jij > Instellingen met vier schuiven. De emoji-knoppen per slot verdwijnen; het casino gebruikt het kanaal `casino`.

**Lijst van geluiden (klikspel; casino-paletten van `sfx.js` blijven zoals ze zijn):**

| Naam | Wanneer | Duur | Karakter | Niveau |
|---|---|---|---|---|
| `ui.tik` | spelknop (klus, kopen, inzetten) | 30 ms | droog houtje, 900 Hz | −20 dB |
| `ui.open` / `ui.dicht` | blad of dialoog | 80 ms | zachte zoef omhoog / omlaag | −22 dB |
| `ui.schakel` | schakelaar, tab | 25 ms | klikje | −22 dB |
| `ui.fout` | kan niet (geen energie, geen geld) | 120 ms | twee lage tonen omlaag | −16 dB |
| `geld.klein` | +geld < 5× gemiddeld | 150 ms | één muntje, toon stijgt mee met bedrag | −14 dB |
| `geld.groot` | +geld groot, zaak betaalt uit | 600 ms | muntjes in kassa + bel | −10 dB |
| `geld.uit` | betalen, kopen | 90 ms | zachte papierritsel | −20 dB |
| `klus.gelukt` | klus geslaagd | 250 ms | korte drie-noten omhoog | −12 dB |
| `klus.mislukt` | klus mislukt | 220 ms | doffe toon omlaag | −14 dB |
| `rang.level` | level binnen rang | 500 ms | arpeggio + glinster | −10 dB |
| `rang.promotie` | nieuwe rang | 1,6 s | koperfanfare (bouwsteen `brass`) | −6 dB |
| `politie.sirene` | gezocht omhoog | 600 ms | twee tonen, gefilterd, ver weg | −14 dB |
| `politie.arrest` | gepakt | 700 ms | boeien-klik + lage dreun | −8 dB |
| `cel.vrij` | uit de cel | 400 ms | celdeur open, lichte toon | −12 dB |
| `energie.vol` | energie vol (alleen als tab zichtbaar) | 300 ms | zachte bel | −16 dB |
| `melding` | nieuw bericht in postvak | 200 ms | ding-dong | −14 dB |
| `casino.terug` | ronde ≤ inzet | 120 ms | neutraal tikje, geen melodie | −18 dB |

Nooit geluid bij hover, scrollen, typen of het openen van een pagina. Muziek of sfeer in het klikspel: niet bij de lancering
(zie beslispunt 3).

### 3.6 Trillen
- Eén helper `OW.tril(patroon)`: alleen als instelling aan, `document.visibilityState==='visible'`, `navigator.vibrate`
  bestaat en we binnen een gebaar zitten. Patronen alleen uit de tabel in 3.3; nooit bij gewone knoppen.
- Op apparaten zonder `vibrate` verdwijnt de schakelaar uit Instellingen (geen loze knop). Stad en klikspel gebruiken dezelfde
  helper; de losse `buzz`-functies in de stad gaan weg.

### 3.7 Minder beweging
- Drie bronnen, één uitkomst `html[data-beweging]`: instelling van de speler (Normaal / Minder) wint; anders
  `prefers-reduced-motion`. Standaard volgt het systeem.
- Bij `minder`: geen verplaatsing, schaal, schudden, parallax, deeltjes of veer. Wel vervagen (opacity) van hooguit 120 ms,
  kleurwissels en de rode rand. Tellers springen naar de eindwaarde met een korte oplichting. Slots en Hoogvlieger op de
  snelste stand (blijft). Afteller-balken blijven lopen (geen beweging van plek).
- In CSS: duur-tokens naar `--d-*: 1ms`, behalve `--d-vervaag: 120ms`; vervang de globale `*{animation:none!important}` uit
  `style.css:275` door deze tokens.

### 3.8 Prestatieregels
1. Animeer alleen `transform` en `opacity` (plus `stroke-dashoffset` op één ring). Een lint-script in de bouw weigert
   `transition`/`@keyframes` met width, height, top, left, margin, box-shadow, filter, background(-position).
2. Schaduw of gloed die moet "aangaan": een `::after` met de schaduw, en die laag vervaagt. Meters met `scaleX`
   (`transform-origin:left`), ook in `componenten.css:243`. Skelet: een `::after` met verloop dat `translateX` doet.
3. Geen `backdrop-filter` of `filter` op iets dat beweegt of eronder ligt; donkere achtergrond is een effen kleur met opacity.
4. Animaties via `el.animate()` (Web Animations) of door een klasse te zetten; nooit `void offsetWidth`. Een animatie die
   opnieuw moet: `anim.cancel(); el.animate(...)`.
5. `will-change` alleen tijdens de animatie (zetten bij start, weghalen in `onfinish`); nooit op lijsten of 100 cellen.
6. Nooit layout lezen (`getBoundingClientRect`, `offsetWidth`) in een animatiestap; meet één keer vooraf.
7. Animerende elementen hebben `pointer-events:none` (zwevende bedragen, munten, glinsters) en zitten in een eigen laag
   met `position:fixed; contain:strict`. Een viering blokkeert nooit de knop eronder.
8. Invoer wacht nooit op een animatie: geen `await` op een animatie vóór de volgende actie mag, knoppen blijven actief, en een
   nieuwe actie maakt de lopende animatie af (`finish()`). Uitzondering: casinobonus, die is overslaanbaar met één tik.
9. Geen View Transitions voor gewone navigatie: tijdens zo'n overgang vangt de overlay de tikken op. Alleen voor de
   promotiekaart, met `skipTransition()` bij de eerste tik.
10. Hooguit 12 bewegende DOM-elementen per viering; meer deeltjes alleen op een canvas dat na afloop verdwijnt.
11. Lichte stand vanzelf: meet in de eerste viering de frames; zijn er meer dan 3 boven 32 ms, zet `data-beweging="licht"`
    (geen deeltjes, geen veer, tellers 400 ms) voor de rest van de sessie.
12. Knoppen: `touch-action: manipulation`, `-webkit-tap-highlight-color: transparent`, drukbeeld op `:active` plus een lege
    `touchstart`-luisteraar op het document zodat iOS `:active` toont; de actie zelf op `click` (toetsenbord en schermlezer
    werken dan vanzelf). In minigames geldt `pointerdown` (raamwerk, specialist 02-10).
13. Meetlat, op een middenklasse Android met 4× CPU-vertraging in DevTools: tik tot drukbeeld < 50 ms, tik tot uitkomst in
    beeld < 100 ms, geen frame boven 50 ms tijdens een promotie, eerste geluid na de eerste tik < 60 ms extra vertraging.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: emoji-geluidsknop per slot; losse AudioContexts en `buzz`-functies in de stad; ruisbuffer per geluid; blur in
rolanimaties; alle width/box-shadow/filter-animaties; `void offsetWidth`; de globale `animation:none!important`; promotie
als toast met "ga naar je profiel"; winstklank bij een ronde onder de inzet.
**Blijven**: `sfx.js`-bouwstenen (`tone`, `fnoise`, `bell`, `brass`, `creak`) en de vier slotpaletten; het vangnet om elk geluid;
`kkCount` als basis voor de teller; slots op snelste stand bij minder beweging; de toast-regels (max 3, ×2); de bewegings- en
trilschakelaars uit het verhaal als voorbeeld; de proto-curve `--e-veer` en de blad- en melding-animaties.

## 5. Vijf beslispunten

1. **Promotie als eigen moment (trede 3) met de beloning op dezelfde kaart.** Advies: ja, met tik-om-over-te-slaan.
   Risico zonder: de sterkste motivatie in het spel (rang) blijft een melding die na 3 s weg is; spelers missen hun beloning.
2. **Eén geluidsmotor met kanalen en volume, standaard aan op 60% en sessie `ambient`.** Advies: ja. Risico zonder:
   spelers zetten geluid helemaal uit omdat het te hard of overal is, en het spel voelt stil en saai; of het onderbreekt hun muziek.
3. **Geen muziek of sfeerlus in het klikspel bij de lancering**, alleen effecten; sfeer alleen in de stad. Advies: ja.
   Risico als we het wel doen: extra werk, gezeur over herhaling, accu en geheugen; risico zonder: weinig, effecten dragen het.
4. **Casino: winstbeeld en -klank alleen als de ronde meer oplevert dan de inzet.** Advies: ja, verplicht.
   Risico zonder: we belonen verlies als winst (bekend schadelijk patroon) en dat botst met "verantwoord" en met de voorwaarden.
5. **Trillen alleen via `navigator.vibrate`, geen iOS-schakelaartruc.** Advies: ja, trucs pas na de lancering opnieuw bekijken.
   Risico zonder: iPhone-spelers voelen niets (dat is acceptabel, beeld en geluid dragen); met de truc: een verborgen
   formulierveld dat per iOS-versie kan breken en toegankelijkheid in de war brengt.
