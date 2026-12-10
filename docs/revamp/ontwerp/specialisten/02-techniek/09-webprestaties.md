# Specialist 02-techniek/09: webprestaties op middenklasse telefoons en gewone computers

Gelezen: `BRIEF.md`, `00-koers.md`, inventaris 01 (§6 renderen, opslaan), 04 (§3 tot §5, metingen), 08, concept-ontwerp
`02-techniek.md` (vooral §2, §3.3 tot §3.7, §4, §9), `public/game.html`, `public/js/main.js`, `ui.js:80-120`,
`state.js:50-100`, en de 26 stylesheets van het spel. Metingen hieronder met een klein node-script (grootte, brotli 9,
tellingen); de browsermetingen komen uit inventaris 04 (Chromium, 4× CPU, DPR 3).

## 1. Wat de beste praktijk is

1. **Reken met een echte middenklasse telefoon.** Referentie: een toestel van ±€350 uit 2020-2021 (Galaxy A51, Pixel 4a),
   netwerk 7,2 Mbit/s met 94 ms rondreis. Voor 3 s tot bruikbaar mag een JS-zware pagina ±365 KiB gecomprimeerde JS en
   ±365 KiB overige opmaak kosten; voor 5 s 650 + 650 KiB.
   [Alex Russell, The Performance Inequality Gap, 2024](https://infrequently.org/2024/01/performance-inequality-gap-2024/)
2. **Een taak boven 50 ms is een lange taak** en blokkeert invoer. Grote klussen opdelen en tussendoor teruggeven aan de
   browser (`scheduler.yield()`, met `setTimeout` als terugval), en alleen na een deadline yielden, niet na elk item.
   [web.dev, Optimize long tasks](https://web.dev/articles/optimize-long-tasks) ·
   [Chrome, Use scheduler.yield() to break up long tasks](https://developer.chrome.com/blog/use-scheduler-yield)
3. **Invoer tot beeld (INP) goed is ≤ 200 ms op p75**; voor een spel willen we ver daaronder.
   [web.dev, Interaction to Next Paint](https://web.dev/articles/inp)
4. **Layout thrash vermijden**: eerst alles lezen (`getBoundingClientRect`, `offsetWidth`, `getComputedStyle`), dan alles
   schrijven. Wisselen van lezen en schrijven in een lus dwingt per element een nieuwe layout af.
   [web.dev, Avoid large, complex layouts and layout thrashing](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing) ·
   [Paul Irish, What forces layout/reflow](https://gist.github.com/paulirish/5d52fb081b3570c81e3a)
5. **Animeer alleen `transform` en `opacity`**, houd het aantal lagen klein; `box-shadow`, `filter` en `background`
   animeren kost per frame verven.
   [web.dev, Stick to compositor-only properties and manage layer count](https://web.dev/articles/stick-to-compositor-only-properties-and-manage-layer-count) ·
   [Motion, Web animation performance tier list](https://motion.dev/blog/web-animation-performance-tier-list)
6. **`backdrop-filter` is duur** bij scrollen en op grote vlakken: elk frame moet alles eronder opnieuw vervaagd worden,
   en de kosten groeien met het aantal pixels (dus ook op een 1440p-monitor).
   [Mozilla bug 1779085, scrolling not smooth with backdrop-filter](https://bugzilla.mozilla.org/show_bug.cgi?id=1779085) ·
   [Mozilla bug 1891831, sluggish scrolling on Android](https://bugzilla.mozilla.org/show_bug.cgi?id=1891831)
7. **`content-visibility: auto`** met `contain-intrinsic-size: auto <schatting>` slaat het tekenen van wat buiten beeld
   valt over; in het voorbeeld van web.dev van 232 naar 30 ms. Werkt in Chrome, Firefox 125+ en Safari 18+.
   [web.dev, content-visibility](https://web.dev/articles/content-visibility)
8. **Fonts**: zelf hosten in woff2, weinig bestanden, de één of twee fonts boven de vouw vooraf laden, `font-display: swap`
   en een terugvalfont met `size-adjust` zodat de tekst niet verspringt als het echte font binnenkomt.
   [web.dev, Best practices for fonts](https://web.dev/articles/font-best-practices)
9. **`localStorage` is synchroon** en blokkeert de hoofdthread; de kosten zitten vooral in `JSON.stringify` van grote
   objecten plus het wegschrijven. Klein houden en zelden schrijven.
   [Nolan Lawson, IndexedDB, WebSQL, LocalStorage: what blocks the DOM?](https://nolanlawson.com/2015/09/29/indexeddb-websql-localstorage-what-blocks-the-dom/) ·
   [RxDB, Using localStorage in modern applications](https://rxdb.info/articles/localstorage.html)
10. **Meten bij echte spelers**: Long Animation Frames (LoAF) en Event Timing laten zien welk script een trage tik
    veroorzaakt. [Chrome, Long Animation Frames API](https://developer.chrome.com/docs/web-platform/long-animation-frames)

## 2. Toets: waar de lag nu vandaan komt

Gemeten op de huidige code. Dit is genoeg om de klacht van de eigenaar ("lag op telefoon en computer") te verklaren.

| # | Oorzaak | Waar | Effect |
|---|---|---|---|
| A | Elke seconde: `tick()` + `save()` + `renderTop/Nav/Rail` + op 13 pagina's de hele pagina als string | `main.js:64-76` | 10 tot 50 ms per seconde, elke seconde een gemist frame (inv. 04 §5.4) |
| B | `save()` elke seconde: `JSON.stringify(S)` van tot 575 KB naar `localStorage` | `main.js:27`, `state.js:78-82` | tot 18 ms per tik, plus POST van de hele stand elke ±15 s |
| C | `fitText` wisselt lezen en schrijven per element; draait na elke `setHTML`, bij `resize`, en via een `MutationObserver` op `body` bij elk nieuw element | `ui.js:96-110` | geforceerde layout per element, elke seconde |
| D | 54× `backdrop-filter` in de spelcss, waarvan twee altijd zichtbaar op de telefoon: plakkende topbalk `blur(10px)` en onderbalk `blur(12px)`, beide op een achtergrond van 96% dekking (de vervaging is dus nauwelijks te zien) | `style.css:1305`, `:1339`, `:3227`, `:3245` | elk scrollframe opnieuw vervagen |
| E | Canvasscènes Rennen en Plankgas: elk frame alles opnieuw, 13× `createRadialGradient`, 9× `lighter` | `flee*.js`, `carchase.js` | 22 tot 26 fps, tik tot beeld 132 tot 212 ms (inv. 04 §4) |
| F | Timers die altijd lopen: 18× `setInterval` in de spelcode (bajes 250 ms, feud, hits, arrest elke s, famwar, autos), ook tijdens een minigame | inv. 01 §6 | extra werk naast de seconde-tik |
| G | Opstarten: drie fetches na elkaar, dan 74 scripts **na elkaar met await** (2.011 KB, 604 KB brotli) | `game.html:64-95` | 100 verzoeken, seconden wachten op 4G |
| H | 26 blokkerende stylesheets, 858 KB (147 KB brotli), 4.528 regels in `style.css` alleen al; plus Google Fonts (4 families, ±11 gewichten, andere host) | `game.html:18-45` | eerste beeld wacht op alles; stijlberekening bij elke `innerHTML` over een enorme regelset |
| I | 750× `box-shadow`, 64× `drop-shadow`, 51× `filter: blur()`, 175× `radial-gradient`, 327 animaties waarvan 118 oneindig | spelcss | veel verfwerk per frame, vooral in lijsten en op desktop met veel pixels |
| J | 32× `offsetWidth` (animatie herstarten), 243× `innerHTML =` | spel-js | geforceerde layout in de invoerroute (inv. 04 §5.5) |
| K | Twaalf nep-spelers (`S.npcs`) en nieuws worden elke seconde bijgewerkt en opgeslagen; ranglijst elke seconde gesorteerd | `main.js:5-9`, `:23`, `:70` | werk en opslag zonder dat de speler het ziet |
| L | Inline personage-SVG (`karBust`) in het menu, opnieuw opgebouwd bij elke `renderNav` | `ui.js:75` | honderden SVG-knopen per seconde opnieuw |

**Goed in het concept-ontwerp 02**: bundels met hash en `defer` (§2), vakken die alleen hertekenen bij een andere sleutel
(§3.3), één klok die pauzeert (§3.5), opslaan alleen na wijziging (§3.7), minigame-canvas begrensd op DPR 1,5 en 1,3 MP met
automatische terugval (§4.4), geen `backdrop-filter` op de overlay (§4.2), pagina eronder `inert` en
`content-visibility: hidden` tijdens een spel. Dit lost A, B, F, G en E grotendeels op.

**Zwak of ontbrekend in 02:**
- §9 heeft geen budget voor **css-kosten** (blur, schaduw, oneindige animaties, vaste lagen). Oorzaak D en I blijven zo
  bestaan, want het UI-ontwerp wil juist "meer detail, schaduw, kleur".
- §9 "DOM-knopen per pagina ≤ 3.000" is te ruim voor een telefoon; Lighthouse waarschuwt vanaf ±800 en keurt af boven
  ±1.400. Zeker met inline SVG-personages.
- §3.7 zegt "altijd ook een kopie in `localStorage`". Goed, maar leg vast: alleen bij een bewaarmoment en bij `hidden`,
  nooit per actie, en meet de duur.
- §2.4 haalt `mg` en `casino` na 3 s vooraf op. Doe dat niet bij `navigator.connection.saveData` of `effectiveType` 2g/3g.
- §3.3 noemt `fitText` weg, maar de vervanger moet concreet zijn (zie 3.4), anders komt hij terug.
- §9 meet alleen in Chromium met CPU 4×. Voeg toe: één keer per mijlpaal op een echt toestel, en een desktopmeting op
  2560×1440 (blur en schaduw schalen met pixels; dat verklaart lag "op de computer").
- Geen meting bij echte spelers na de lancering.

## 3. Aanbevelingen

### 3.1 Budgetten (aanvulling op 02 §9; testprofiel als daar, plus desktop 2560×1440 zonder CPU-rem)

| Wat | Budget | Nu |
|---|---|---|
| Verzoeken tot speelbaar `/game` | ≤ 6 (HTML, 2 js, 1 css, 2 fonts) | ±100 |
| JS `kern`+`klik` brotli | ≤ 250 KB (hard 280) | 604 KB (alles) |
| JS `mg` / `casino` brotli | ≤ 120 KB / ≤ 140 KB | |
| CSS `klik` onverpakt / brotli | ≤ 180 KB / ≤ 30 KB | 858 / 147 KB |
| CSS `mg` en `casino`, elk in eigen bundel | ≤ 60 KB onverpakt | |
| Fonts | ≤ 4 bestanden, ≤ 100 KB samen, 2 vooraf geladen | 4 families via Google |
| Speelbaar koud / warm (telefoonprofiel) | ≤ 3,0 s / ≤ 1,2 s | |
| Lange taken bij stilstand (30 s) | 0; kloktik ≤ 2 ms | 1 per seconde |
| Langste taak bij paginawissel | ≤ 50 ms (anders opdelen met yield) | |
| Tik tot beeld (Event Timing), menu en knoppen | p95 ≤ 100 ms telefoon, ≤ 50 ms desktop | |
| Scrollen door de langste lijst | ≥ 55 fps, 0 frames > 50 ms | |
| `backdrop-filter` in `klik`, `mg`, `casino` | **0** | 54 |
| Oneindige animaties tegelijk zichtbaar | ≤ 3, alleen `transform`/`opacity` | tot tientallen |
| `box-shadow` met blur > 24 px | alleen op ≤ 2 losse elementen per scherm, nooit per lijstitem | veel |
| Vaste of plakkende lagen (`position: fixed/sticky`) tegelijk | ≤ 3 | |
| DOM-knopen per pagina | ≤ 1.500 (hard 2.500), inclusief SVG | |
| Inline SVG-knopen per pagina | ≤ 400; personages als beeld (3.6) | |
| `localStorage` schrijven | ≤ 1 keer per 10 s, ≤ 64 KB per sleutel, ≤ 3 ms | 575 KB per seconde |
| Timers in de schil | 1 klok (1 Hz); 0 `setInterval` buiten `klok.js`; tijdens minigame alleen rAF | 18 intervallen |
| JS-heap na 10 min / na 20 paginawissels | ≤ 50 MB / ≤ +5 MB | |
| Minigame | ≥ 55 fps, frame p95 ≤ 20 ms, JS ≤ 4 ms per frame, tik tot beeld p95 ≤ 80 ms | 22 fps, 132-212 ms |

### 3.2 Lint- en testregels (goedkoop, elke `npm test`, geen browser nodig)

```js
// tests/eenheid/prestatie-regels.test.js: zoekt in klik/src en de css-bundels
verbied(/backdrop-filter/, 'css');                 // 0 toegestaan
verbied(/setInterval\(/, 'js', { behalve: ['kern/klok.js'] });
verbied(/\.offsetWidth|\.offsetHeight/, 'js', { behalve: ['kern/meet.js'] });
verbied(/localStorage\.setItem/, 'js', { behalve: ['kern/bewaar.js', 'mg/mg-invoer.js'] });
verbied(/animation:[^;]*infinite/, 'css', { max: 12 });   // telt per bundel
verbied(/transition:\s*all/, 'css');
verbied(/@keyframes[^{]+\{[^}]*(box-shadow|filter|width|height|top|left)/, 'css');
```

### 3.3 Css die snel blijft bij "realistischer"

- **Geen vervaging achter balken en vensters.** Balken: effen kleur (`--balk: #0c0d11`), 1 px rand. Vensters: overlay
  `rgba(4,5,7,.9)` zonder blur. Wil het UI-ontwerp toch diepte: één vooraf gemaakte vignetafbeelding.
- **Gloed en schaduw** op een pseudo-element dat al getekend is en alleen `opacity` animeert:
  ```css
  .knop{position:relative}
  .knop::after{content:'';position:absolute;inset:-6px;border-radius:inherit;box-shadow:0 0 18px var(--gloed);
    opacity:0;transition:opacity .15s}
  .knop.aan::after{opacity:1}
  ```
- **Schaduwtokens**, drie niveaus, niets anders: `--sch-1: 0 1px 2px #0008`, `--sch-2: 0 4px 12px #0007`,
  `--sch-3: 0 12px 32px #0009` (alleen vensters).
- **Containment op elk vak**: `.vak{contain: layout paint style}`; lange lijsten en kaartrasters:
  `.lijst>li{content-visibility:auto;contain-intrinsic-size:auto 72px}`.
- **Beweging**: alleen `transform`/`opacity`; oneindige animaties stoppen buiten beeld
  (`animation-play-state: paused` via IntersectionObserver of `:not(.inbeeld)`) en bij `prefers-reduced-motion`.
- **Zuinige stand**: klasse `html.zuinig` zet schaduwen op niveau 1, schakelt decoratieve animaties uit en verlaagt
  minigame-DPR naar 1. Vanzelf aan als `deviceMemory ≤ 4` of `hardwareConcurrency ≤ 4` én de eerste 10 s meer dan 3
  lange frames tonen; altijd aan te passen in Instellingen ("Lichtere weergave").

### 3.4 Passende tekst zonder `fitText`

1. CSS eerst: `font-size: clamp(14px, 4.2cqi, 22px)` met `container-type: inline-size` op het vak, `text-overflow:
   ellipsis` voor namen, `font-variant-numeric: tabular-nums` voor bedragen. Bedragen kort schrijven boven € 1 mln
   ("€ 12,4 mln") in `OW.geld.kort`.
2. Waar dat niet volstaat: `OW.pas(el)` één keer bij het tekenen van dát vak, in twee fasen in één frame (eerst alle
   breedtes lezen, dan alle groottes schrijven), en opnieuw alleen na `document.fonts.ready` en `resize` (met rAF-begrenzing).
   Geen `MutationObserver` op `body`.

### 3.5 Opslaan en `localStorage`

- `S` ≤ 48 KB (02 §3.1). Weg uit de stand: `npcs`, `news`, `log` boven 30 regels, afgeleide waarden.
- `ow_klad` schrijven in `OW.bewaar` alleen als `rev` veranderd is, gemeten met `performance.now()`; boven 3 ms een
  waarschuwing naar `/api/fout` (`soort: 'traag-opslaan'`, met grootte).
- Overige sleutels klein en vast: `ow_tik` (latentiecorrectie), `ow_inst` (instellingen), `ow_ronde` (open casinoronde).
  Geen token meer (02 §0.6).

### 3.6 Personage en beelden

- `Persoon.svg(spec)` één keer per `Persoon.sleutel(spec)` omzetten naar een `blob:`-URL en tonen als
  `<img decoding="async" width height>`. Menu, profiel, ranglijst en lijsten gebruiken dat beeld; inline SVG alleen in de
  kledingpas waar je erop tikt. Cache ≤ 24 beelden, oudste eruit (`URL.revokeObjectURL`).
- Banners en illustraties (UI-ontwerp) als AVIF met WebP-terugval, met `width`/`height`, `loading="lazy"` onder de vouw,
  ≤ 60 KB per banner op telefoonbreedte (`srcset` 480w/960w).

### 3.7 Lange taken opdelen

```js
// kern/klok.js
OW.yield = () => globalThis.scheduler?.yield ? scheduler.yield() : new Promise(r => setTimeout(r, 0));
// paginabouw: eerst wat in beeld staat, de rest na een yield
async bouw(root) { tekenBoven(root); await OW.yield(); tekenRest(root); }
```
Zwaar rekenwerk dat de speler niet ziet (ranglijst, simulaties) hoort op de server (02 §6.7), niet in de tik.

### 3.8 Meten bij spelers (na de lancering)

5% van de sessies stuurt één keer per 60 s een klein pakket naar `POST /api/meet`: p75/p95 van Event Timing, aantal en
som van LoAF > 50 ms met `scripts[0].sourceURL` + regel (via de regelkaart van 01-bundel-cache), fps per minigame uit
`MG.stats`, `deviceMemory`, schermgrootte, zuinige stand aan of uit. Geen namen, geen IP in de tabel. Beheer toont p75 per
week; een stijging van 20% is een melding.

## 4. De twintig maatregelen met het grootste effect, in volgorde

| # | Maatregel | Lost op | Winst (geschat op het testprofiel) |
|---|---|---|---|
| 1 | Seconde-tik vervangen door vakken met klok-sleutels; geen hele pagina, menu of zijbalk meer per seconde (02 §3.3, §3.5) | A, L | 10-50 ms per seconde → ≤ 2 ms |
| 2 | Opslaan alleen na een wijziging, `S` ≤ 48 KB, `localStorage` hooguit eens per 10 s | B, K | tot 18 ms per seconde → 0 bij stilstand |
| 3 | `fitText` en de `MutationObserver` weg; CSS `clamp`/container-eenheden, meten alleen per vak in twee fasen | C | geforceerde layout per element → 0 |
| 4 | Canvas Rennen en Plankgas: statische lagen, vooraf getekende gloed, geen `lighter`, DPR ≤ 1,5 (02 §4.4) | E | 22-26 → ≥ 55 fps, tik tot beeld 130-210 → ≤ 80 ms |
| 5 | Tijdens een minigame staat alles stil: klok, opslaan, alle andere timers; pagina eronder `inert` en verborgen | F | geen haperingen midden in een spel |
| 6 | `backdrop-filter` naar 0, te beginnen met de plakkende top- en onderbalk | D | vloeiend scrollen op telefoon en grote schermen |
| 7 | Eén luisteraar met `data-actie`, spelacties op `pointerdown`; knoppen worden niet meer vervangen terwijl je tikt | J, verloren tikken | tik voelt direct; `userBusy`-lapmiddelen weg |
| 8 | Bundels `kern`+`klik` met `defer`, `mg`/`casino` later (02 §2) | G | 100 → 6 verzoeken; seconden sneller speelbaar |
| 9 | Opstartgegevens in de HTML in plaats van drie fetches na elkaar | G | 3 rondreizen (±0,5 s op 4G) minder |
| 10 | CSS terug naar ≤ 180 KB: alleen wat de nieuwe schermen gebruiken, minigame- en casinocss in hun eigen bundel | H | minder blokkerende download en snellere stijlberekening bij elke wijziging |
| 11 | Fonts zelf hosten, ≤ 4 bestanden, 2 vooraf geladen, terugvalfont met `size-adjust` | H | geen extra host, geen verspringende tekst |
| 12 | Oneindige animaties ≤ 3 in beeld, alleen `transform`/`opacity`, gepauzeerd buiten beeld en bij verminderde beweging | I | minder verfwerk per frame, koeler toestel |
| 13 | Schaduw- en gloedtokens; gloed via pseudo-element met `opacity`; geen grote schaduw per lijstitem | I | lijsten scrollen op 60 fps |
| 14 | `content-visibility: auto` + `contain` op lange lijsten en kaartrasters | H, I | tekenwerk bij openen tot 7× minder |
| 15 | Personages als gecachet beeld in plaats van inline SVG; DOM ≤ 1.500 knopen | L | honderden knopen minder per scherm |
| 16 | Geen `offsetWidth`-truc; animaties met `el.animate()` of klasse in het volgende frame (lintregel) | J | geen layout in de invoerroute |
| 17 | Nep-spelers, nieuws en ranglijst niet in de tik en niet in de stand; ranglijst van de server | K | minder werk en kleinere stand |
| 18 | Paginabouw boven 50 ms opdelen met `OW.yield()`; eerst wat in beeld is | lange taken bij wisselen | paginawissel p95 ≤ 150 ms |
| 19 | Zuinige stand die zichzelf aanzet op zwakke toestellen, plus schakelaar in Instellingen | rest | ondergrens voor oude telefoons |
| 20 | Budgetten afdwingen: lintregels (3.2) en `tests/prestatie` elke run, desktop 1440p erbij, meting bij spelers (3.8) | terugval | lag komt niet stilletjes terug |

1 tot 7 lossen de klacht van de eigenaar op; 8 tot 11 gaan over laadtijd; 12 tot 20 houden het snel als het spel mooier wordt.

## 5. Wat eruit kan en wat moet blijven

**Eruit**: de seconde-tik met volledig hertekenen, `save()` per seconde, `fitText` met de `MutationObserver`, alle
`backdrop-filter`, `void el.offsetWidth`, 17 van de 18 `setInterval`'s, Google Fonts, de `?v=` op scripts, `S.npcs` en
`S.news` in de stand, `userBusy`/`_mouse`-lapmiddelen, `transition: all`.

**Blijven**: `touch-action: manipulation` (geen 300 ms tikvertraging), de bestaande zelfgehoste woff2-fonts, het idee van
`setHTML` "alleen als het anders is" (wordt de sleutel van een vak), de canvasbegrenzing en de spelklok uit 02 §4, de
beacon bij `pagehide` (met `keepalive` onder 64 KB), het DOM-gebaseerde tekenen van de keuzespellen (die halen al 60 fps).

## 6. Vijf beslispunten voor de hoofdontwerper

1. **`backdrop-filter` helemaal verbieden in klikspel, minigames en casino (test faalt bij 1).**
   Advies: ja. Het effect is op 96% dekking toch onzichtbaar. Risico als we het niet doen: elk nieuw venster en elke balk
   krijgt weer "een beetje blur", en scrollen hapert juist op de toestellen van de doelgroep en op grote monitors.
2. **Css-kosten krijgen een budget in 02 §9 (blur 0, oneindige animaties ≤ 3 in beeld, schaduwtokens, DOM ≤ 1.500).**
   Advies: ja, en het UI-ontwerp levert zijn "realistischer" uitstraling binnen die grenzen (vooraf getekende beelden,
   pseudo-elementen). Risico: de nieuwe vormgeving maakt de winst van de nieuwe schil weer ongedaan.
3. **Zuinige stand, automatisch op zwakke toestellen.** Advies: ja, met schakelaar. Risico: een deel van de spelers
   (oudere Android, goedkope laptops) houdt lag, ook als het gemiddelde goed is.
4. **Personages overal als gecachet beeld, inline SVG alleen in de kledingpas.** Advies: ja; dit raakt ontwerp 06 (dat
   levert `Persoon.svg`, techniek maakt er het beeld van). Risico: elke lijst met spelers wordt een SVG-boom van
   duizenden knopen.
5. **Anonieme prestatiemeting bij 5% van de spelers (`/api/meet`, LoAF en Event Timing).** Advies: ja, zonder
   persoonsgegevens, vermeld in de privacytekst. Risico: we horen pas van lag als de eigenaar weer klaagt, en weten
   dan niet welk script en welk toestel.
