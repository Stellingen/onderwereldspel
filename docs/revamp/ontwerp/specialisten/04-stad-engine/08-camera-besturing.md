# 04 · Specialist 08: camera en besturing

Advies aan de hoofdontwerper van de stad-engine (ontwerp `04-stad-engine.md`, hoofdstuk 8). Gelezen: BRIEF, koers, inventaris 06
(1.5, fout 8), het concept-ontwerp, `public/js/stad/stad-cam.js`, `stad-game.js` (invoer en `step`), `stad-ui.js` (stick),
`stad-cars.js` (rijden), `css/stad.css` en de proef met de zes schermafbeeldingen.

## 1. Beste praktijk, toegespitst op deze stad

1. **De camera draait om de speler, hij draait nooit op zijn plek** (Nesky, fout 3). Afstand, hoogte en beeldhoek hangen samen
   als tandwielen; wie ze los verschuift laat het poppetje groeien en krimpen (Nesky 16). Een overgang tussen twee standen is dus
   een overgang van *instellingen* rond hetzelfde draaipunt, geen vlucht van punt A naar punt B.
2. **Botsing: bol, niet straal; erin direct, eruit langzaam.** Cinemachine en Unreal doen hetzelfde: een bol (camera-straal) langs
   de arm, ingeschoven zodra er iets tussen zit, en met eigen demping terug ("damping into/from collision", `ProbeSize`). Dunne
   dingen (palen, bomen) blokkeren niet maar worden weggedithered (Nesky 9, 10). Muur pal achter je: aparte regel, camera omhoog
   en naar voren (Nesky 12). Kan de camera niet dichter dan het near-vlak, dan het poppetje vervagen (Nesky 13).
3. **Demping onafhankelijk van beeldsnelheid**: `x += (doel - x) * (1 - exp(-k*dt))`. Halveringstijd = 0,693/k, 99% na 4,6/k.
   De huidige `Math.min(1, dt*14)` is bij 30 en 120 fps een andere camera.
4. **Kijken met muis en vinger is direct**, zonder demping of naloop. Alleen de stick van een controller krijgt een curve
   (geschaalde radiale dode zone, daarna kwadraat), en hij stopt meteen bij loslaten (Android-richtlijn: geen vegen-traagheid op een stick).
5. **Telefoon** (Apple HIG, Game controls): links bewegen met een stick die verschijnt waar de duim landt, rechts kijken door direct
   te vegen (geen tweede stick), veelgebruikte knoppen bij de duim, minimaal 44 × 44 pt, zichtbare drukstand, knoppen die alleen
   verschijnen als ze iets doen, menu's bovenaan.
6. **Geen tikvertraging**: `width=device-width` in de viewport haalt de 300 ms weg (staat er al); spelknoppen reageren op
   `pointerdown`, nooit op `click`. Chrome levert `pointermove`/`mousemove`/`wheel` één keer per beeld vlak voor
   `requestAnimationFrame`; toetsen en `pointerdown` komen meteen. Daarom: deltas optellen en één keer per beeld verwerken.
7. **Muis vastzetten** met `requestPointerLock({unadjustedMovement:true})` (ruwe muis zonder versnelling van het systeem),
   terugvallen op gewone lock bij `NotSupportedError`. Esc wordt door de browser opgegeten: luister naar `pointerlockchange`.
8. **Bewegingsziekte** (Xbox-richtlijn 117): instelbare beeldhoek, hoofdbeweging en schudden uit of met een schuif, aparte
   gevoeligheid horizontaal en verticaal, automatisch meedraaien uit te zetten, keuze tussen eerste en derde persoon.
   Geen rol (kantelen) van de camera, vaste richtstip in eerste persoon, stabiele beeldsnelheid.
9. **Beeldhoek horizontaal denken** (Hor+): breed scherm ziet meer opzij, niet minder boven. Een verticale beeldhoek per
   oriëntatie geeft op een staande telefoon een tunnel (zie toets).

## 2. Toets

**Huidige code, goed en houden:** muis alleen vast in derde/eerste persoon na een klik (`stad-cam.js:36-41`); camera schuift in
bij een muur en gaat bij een muur pal achter je omhoog over de schouder (`:68-77`); poppetje weg als de camera erin zou kijken
(`:81`); na handmatig draaien 1,5 s geen automatisch meedraaien (`manualRotT`, `:71`); stip in eerste persoon; keuze onthouden;
`touch-action:none` op het canvas (`stad.css:9`); toetsen leeg bij `blur` (`stad-game.js:184`); stick met `setPointerCapture`
(`stad-ui.js:207`); klik-om-te-lopen in de bovenstand (sterk op telefoon); stick in de auto camera-relatief (`stad-cars.js:262`).

**Huidige code, fout of zwak:**
| # | wat | waar |
|---|---|---|
| 1 | Toetsen op `e.key`: met AZERTY (België) liggen Z en Q onder lopen én draaien; Shift-hoofdletters, dode toetsen | `stad-game.js:178`, `stad-cam.js:29` |
| 2 | Z/Q/C draaien in stappen van 45°; C botst met sluipen uit het concept | `stad-game.js:181` |
| 3 | Harde knip bij wisselen, shaders pas daarna | `stad-cam.js:24-25`, inventaris fout 8 |
| 4 | Demping `Math.min(1,dt*k)`: anders bij elke beeldsnelheid | `stad-cam.js:56,79`, `stad-game.js:286` |
| 5 | Camera in de simulatiestap met variabele dt; geen interpolatie, dus schokken op 90/120 Hz | `stad-game.js:286-288` |
| 6 | Botsing: stappen van 0,25 m door een raster van 1 m; dunne muren, hoogte en binnenmuren tellen niet | `stad-cam.js:17-19,66` |
| 7 | Oog op 2,02 m en hoofdbeweging van 4,5 cm zonder schuif | `stad-cam.js:85` |
| 8 | Schudden = willekeurige sprong per beeld, ook in eerste persoon | `stad-game.js:289` |
| 9 | Gevoeligheid vast (0,0024/0,0028 rad/px muis, 0,008 vinger), geen omkeren | `stad-cam.js:38`, `stad-game.js:195` |
| 10 | Kijken verdeeld over twee luisteraars (draaien in `stad-game`, op/neer in `stad-cam`, met `setInterval` om te wachten) | `stad-cam.js:44-49` |
| 11 | Stick vast op één plek, straal 46 px, Ren-knop op `click` (reageert pas bij loslaten) | `stad-ui.js:206-211` |
| 12 | Geen controller; geen afhandeling van `pointerlockerror`; lock kwijt via Esc pauzeert niet | grep `getGamepads`: niets |
| 13 | Elke korte tik in derde persoon op telefoon = actie, ook naast de knop | `stad-cam.js:39` |

**Concept-ontwerp (hoofdstuk 8), goed:** drie profielen met een doel, overgang met slerp en vooraf compileren, bolbotsing tegen
botsingsvolumes, dither in plaats van doorzichtig, zwevende stick, nergens onder 44 px, `e.code`, invoer met tijdstempel, oog 1,68 m.

**Concept-ontwerp, fout of zwak:**
- **Beeldhoek verticaal per oriëntatie** (8.1): staand derde 62° verticaal = **27-31° horizontaal**, eerste 78° = **36°**. Dat is
  een kijkgat; je ziet niets naast je en draaien voelt snel. Liggend eerste 70° geeft op een telefoon 113° horizontaal (vissenoog).
- **Q/E draaien** in de bovenstand (tabel 8.1) botst met **E actie** (8.3).
- "Invoer één keer per simulatiestap gelezen" (8.3): goed voor knoppen, fout voor kijken (moet per beeld).
- "Positie langs een boog": bij 36 m → 3,6 m door een steeg kan de boog nog door een gevel. Botsing moet tijdens de overgang gelden.
- Geen getallen voor demping, geen instellingen (gevoeligheid, omkeren, beeldhoek, hoofdbeweging, schudden), geen staande indeling
  van de knoppen, geen regel voor stegen van 1,2-2 m, "Shift dubbel tikken" is onvindbaar en lastig voor wie moeite heeft met snel tikken.

## 3. Aanbevelingen

### 3.1 Eén controller, drie profielen, overgang in parameters
Elk profiel geeft per beeld `{draaipunt, yaw, pitch, afstand, schouder, vfov, near}`. De camera = draaipunt + schouder opzij,
dan `afstand` terug langs (yaw, pitch). Overgang: beide profielen worden elk beeld uitgerekend (het doel loopt mee) en gemengd:
```js
t = smootherstep(tijd / duur)                      // 6t^5 - 15t^4 + 10t^3
afstand = exp(lerp(ln(a.afstand), ln(b.afstand), t))  // log: van 36 naar 3,6 m voelt gelijkmatig
yaw = a.yaw + kortsteHoek(b.yaw - a.yaw) * t;  pitch, schouder, vfov, draaipunt: lerp
afstand = min(afstand, botsing.bol(draaipunt, richting, afstand, 0.22))   // ook tijdens de overgang
speler.dither = clamp((1.0 - afstandTotOog) / 0.6, 0, 1)                    // poppetje vervaagt onder 1 m
```
Duur: boven ↔ derde **0,60 s**, derde ↔ eerste **0,30 s**, boven ↔ eerste via derde (0,75 s). Tijdens de overgang telt kijkinvoer
niet, lopen wel. Naar derde: yaw = looprichting van de speler. Instelling **"Camera wisselen: vloeiend / direct"** (direct = knip met
ditherwipe van 0,12 s, voor wie misselijk wordt van de vlucht). Volgorde met V: boven → derde → eerste → boven.

### 3.2 Getallen per camera
Beeldhoek: de speler kiest de **horizontale** hoek op een 16:9-scherm (`hRef`); daaruit volgt `vRef = 2·atan(tan(hRef/2)/1,778)`.
Breder of smaller scherm houdt `vRef` (Hor+), behalve waar de horizontale hoek boven het plafond komt of het scherm staat:
`h = 2·atan(tan(vRef/2)·aspect); if (h > hMax) vfov = 2·atan(tan(hMax/2)/aspect); if (aspect < 1) vfov = vStaand`.

| | **boven (2,5D)** | **derde persoon** | **eerste persoon** |
|---|---|---|---|
| draaipunt | voeten + 1,2 m, plus vooruitkijken v·0,3 s (max 3 m) | voeten + 1,55 m (schouder) | oog 1,68 m (sluipen 1,15), 0,10 m voor het hoofd |
| afstand | 36 m (zoom 18-60, ×1,12 per wielklik) | 3,6 m (zoom 2,4-5,0) | 0 |
| pitch standaard / grenzen | 52° (instelbaar 40-65) | 10° omlaag; −30° (omhoog) tot +65° | 0°; ±80° |
| camerahoogte die daaruit volgt | 1,2 + 36·sin 52° = 29,6 m | 1,55 + 3,6·sin 10° = 2,18 m | 1,68 m |
| schouder opzij | 0 | 0,55 m rechts (Q wisselt links/rechts) | 0 |
| vfov liggend (16:9) | 34° (h 57°) | 55° (h 86°), schuif h 75-95° | 59° (h 90°), schuif h 70-105° |
| vfov telefoon liggend (2,16) | 34° (h 67°) | 52° (h 92°) | 58° (h 100°, plafond) |
| staand (0,46) | 42°, afstand 50 m | 70°, afstand 5,0 m, pitch 16° (hoogte 2,93 m), schouder 0,2 | 80° (h 42°), melding "draai je telefoon" |
| near / far | 1 / mistgrens | 0,10 / mistgrens | 0,05 / mistgrens |
| demping draaipunt (k, halvering) | 10 (70 ms) | horizontaal 18 (39 ms), verticaal 8 (87 ms, stoepjes) | horizontaal geen, verticaal 14 (50 ms, alleen treden) |
| demping yaw / zoom | yaw 12 (58 ms; stappen van 45° met Q/R), zoom 8 | kijken direct; zoom 10 | kijken direct |
| botsing | doorkijk-dither (8.2 concept) | bol r = 0,22 m; erin direct, eruit k = 4 (170 ms); min. 0,8 m | bol r = 0,15 m om het hoofd |
| automatisch meedraaien | nee | uit op pc; telefoon/controller aan: na 2,0 s zonder kijken en lopen, max 60°/s | nee |
| praten | afstand ×0,8 | afstand 2,4, schouder 0,35, kader tussen speler en NPC | blik draait 0,4 s naar het gezicht |
| in de auto | 30 m, pitch 45°, vooruitkijken v·0,6 s (max 12 m) | 6,5 m achter het midden, draaipunt 1,2 m, pitch 12°, vfov +4°; yaw volgt de rijrichting met k = 3 na 1,0 s niet kijken; boven 15 m/s +0,8 m | oog 1,25 m boven de weg; vrij kijken ±110°, na 1,5 s terug met 120°/s; kantelen van de auto 25% doorgeven |
| binnen | poppenhuis: pitch 55°, 14 m, geen plafond | 2,6 m (zoom 1,8-3,2), pitch 8°, schouder 0,4 | als buiten |

Hoofdbeweging standaard **0** (schuif 0-100%, 100% = 1,5 cm). Nooit rol. Geen grotere beeldhoek bij rennen in eerste persoon;
in derde hooguit +3° over 0,4 s. Schudden: alleen als stoot (gedempte sinus van 0,25 s, max 0,15 m / 1,5°), schuif 0-100%,
standaard 60%, in eerste persoon doorlopend schudden altijd uit. Richtstip altijd zichtbaar in eerste persoon (4 px, contour).

### 3.3 Smalle straten en binnen
- **Bolbotsing** (`bots.straal` met straal) tegen gevels, binnenmuren, plafonds en bruggen; niet tegen voetgangers, auto's,
  palen, bomen en lantaarns (die dither je binnen 1,5 m van de lens, zoals de doorkijk in 8.2).
- **Snorharen**: twee extra stralen op ±25° naast de arm op 70% lengte. Raakt één ervan, dan de afstand zacht terug naar
  wat vrij is (k = 6) vóór de muur het beeld snijdt (Nesky 5). Kijkinvoer van de speler wint altijd (Nesky 6).
- **Steeg** (vrije afstand < 1,2 m): schouder naar de kant met de meeste ruimte, pitch +8°, poppetje dithert. Vrij < 0,6 m: camera
  op de schouder, poppetje weg, alsof je even eerste persoon hebt; terug zodra er 1,0 m vrij is (hysterese, geen gestuiter).
- **Plafond binnen**: bol tegen plafond; camera nooit hoger dan plafond − 0,25 m, dan pitch omlaag in plaats van hoger.
- **Draaipunt nooit in een muur**: eerst een bol van het lichaamsmidden naar het draaipunt; anders zit de arm al achter de gevel.

### 3.4 Invoer en vertraging: de regels
1. Eén module `invoer/invoer.js` heeft alle luisteraars. Niemand anders luistert naar toetsen of vingers.
2. **Knoppen** (keydown/keyup, pointerdown/up op een knop, controllerranden) gaan met `e.timeStamp` in een wachtrij. Per sim-stap
   lees je `gedrukt` (sinds de vorige stap minstens één keer neer), `vast` en `los`. Een tik die binnen één beeld neer en weer op
   gaat, gaat dus nooit verloren. Acties starten bij **neer**, nooit bij `click` of loslaten. `e.repeat` telt niet als nieuwe druk.
3. **Kijken** (movementX/Y, vingerverschuiving, wiel): optellen in de luisteraar, één keer per beeld leegmaken, toepassen na de
   simulatie en de interpolatie, vlak voor het tekenen. Niet in de vaste stap van 60 Hz (geeft trillen op 120 Hz).
   Lopen gebruikt de yaw van het begin van de stap.
4. Volgorde per beeld: controller pollen → invoer samenvoegen → sim (0-4 stappen) → interpoleren → camera → tekenen.
   Doel: **invoer tot beeld ≤ 1 beeld plus de render** (≤ 33 ms bij 60 Hz). Test in Playwright: keydown op t, de eerste
   beeldfunctie met `P.vx ≠ 0` en het eerste getekende beeld met de nieuwe yaw liggen ≤ 1 beeld na t.
5. **Passive**: `pointermove`, `pointerdown` op het canvas, `touchmove`, `gamepadconnected` en wiel buiten het canvas passief.
   Niet passief alleen waar `preventDefault` nodig is: `keydown` (Space, pijlen, Tab, F3), `wheel` op het canvas (Ctrl+wiel
   paginazoom), `contextmenu`, `gesturestart` (iOS knijpzoom).
6. CSS op canvas en knoppenlaag: `touch-action:none; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none;
   -webkit-tap-highlight-color:transparent`. Viewport `width=device-width` blijft (geen 300 ms).
7. Elke vinger hoort bij één bediening, vanaf `pointerdown` tot `pointerup`/`pointercancel` (`setPointerCapture`). Bij
   `pointercancel` (systeemgebaar) die bediening op nul. Geen `getBoundingClientRect` in `pointermove`: maten bij `resize`.
8. Alles los bij `blur`, `visibilitychange` (verborgen), menu open, lock kwijt en minispel; anders blijft de speler doorlopen.
9. **Pointer lock**: aanvragen in de `pointerdown`-handler, met `unadjustedMovement`, terugval zonder; `pointerlockerror` → kijken
   met slepen. Lock kwijt zonder dat het spel erom vroeg = pauzemenu. Bewegingen met |movementX| > 400 px in één gebeurtenis
   weggooien (bekende sprong direct na het vastzetten).
10. **Controller**: `navigator.getGamepads()` elk beeld, alleen `mapping === 'standard'` met de vaste tabel, verder een
    melding. `gamepad.timestamp` gelijk = niets nieuws. Korte trilling via `vibrationActuator` bij schade, waar het bestaat.
11. Toetsen op **`e.code`**. Wat je op het scherm toont komt uit `navigator.keyboard.getLayoutMap()` (Chromium), anders QWERTY,
    met in de instellingen "Toetsenbord: QWERTY / AZERTY". Geen Ctrl-combinaties (Ctrl+W sluit het tabblad).
12. Geen `setInterval`/`setTimeout` om luisteraars aan te haken of te wachten op elementen (nu in `stad-cam.js:44,151-153`).

### 3.5 Gevoeligheid en instellingen (`kern/instellingen.js`, per apparaat in `localStorage`)
| instelling | standaard | bereik |
|---|---|---|
| kijken muis | 0,12°/px | ×0,25-4 (log-schuif) |
| kijken vinger | 0,30°/px horizontaal, 0,22°/px verticaal | ×0,25-4 |
| kijken controller | max 200°/s yaw, 140°/s pitch; dode zone 0,15 geschaald radiaal, dan `x²` | ×0,5-2 |
| verticaal t.o.v. horizontaal | 1,0 | 0,5-2 |
| verticaal omkeren | uit, apart voor muis, vinger, controller | aan/uit |
| horizontaal omkeren | uit | aan/uit |
| beeldhoek derde / eerste | 86° / 90° horizontaal | 75-95 / 70-105 |
| hoofdbeweging / schudden | 0% / 60% | 0-100% |
| camera draait vanzelf mee | telefoon en controller aan, pc uit; wachttijd 2 s | aan/uit, 1-5 s |
| camera wisselen | vloeiend | vloeiend / direct |
| rennen | telefoon: stick ver (>85%); pc: vasthouden | vasthouden / wisselen / stick ver |
| knoppen telefoon | grootte 100%, rechtshandig | 85-130%, spiegelen |

### 3.6 Knoppenlijst per apparaat
**Toetsenbord en muis** (namen zijn `e.code`; op AZERTY toont het spel Z/Q/S/D):
| handeling | te voet | in de auto |
|---|---|---|
| lopen / sturen | KeyW KeyA KeyS KeyD, pijlen | W gas, S rem en achteruit, A/D sturen |
| rennen | ShiftLeft (vasthouden of wisselen) | ShiftLeft = turbo waar de auto het heeft |
| actie (deur, praten, pakken) | KeyE, linkermuisknop als de muis vastzit; E 0,35 s vasthouden = keuzerad | |
| instappen / uitstappen | KeyF | KeyF |
| sluipen | KeyC (wisselen) | |
| vechten | linkermuis stoot, rechtermuis zware stoot, Space blokkeren | |
| handrem / toeter | | Space / KeyH |
| camera volgende / vorige | KeyV / Shift+KeyV | idem |
| bovenstand draaien | rechtermuisknop slepen; KeyQ en KeyR 45° | idem |
| schouder wisselen (derde) | KeyQ | |
| zoomen | wiel; Equal/Minus, NumpadAdd/NumpadSubtract | idem |
| achterom kijken | middelste muisknop vasthouden | idem |
| telefoon / kaart / pauze | KeyJ of Tab / KeyM / Escape | idem |
| keuzes in keuzerad of paneel | Digit1-Digit4 | |
| debug | F3 | |
Bovenstand: linkerklik = lopen naar dat punt of gebouw (blijft). Derde/eerste: eerste klik zet de muis vast, daarna is klik actie.

**Telefoon liggend** (referentie 844 × 390, maten in CSS-px, plus `env(safe-area-inset-*)`):
- 20 px dode strook langs linker- en rechterrand (iOS-terugveeg, randgebaren).
- **Stickzone**: linker 45% van de breedte, onderste 65% van de hoogte. De stick verschijnt waar de duim landt: voet 56 px straal,
  knop 26 px, dode zone 12% geschaald radiaal, >85% = rennen. Trek je verder dan 1,4 × de straal, dan schuift de voet mee. In rust
  een vage stick (35%) linksonder op 96 px van de randen, zodat nieuwe spelers weten waar het is.
- **Kijkzone**: alles rechts van de stickzone dat geen knop is. Vegen = kijken, knijpen = zoomen (boven, derde).
- **Knoppen** (middelpunt vanaf rechtsonder): Actie 72 px op (92, 84) met het label erboven; Ren 56 px op (190, 52);
  situatieknop 56 px op (70, 186) (Instappen, Stoot, Rem); in de auto Handrem 56 px op (190, 52) in plaats van Ren.
  Trefvlak 1,2 × de getekende knop. **Vegen vanaf een knop wordt kijken** (de knop vuurt bij neer, de vinger mag daarna draaien).
- Bovenaan, 44 px: camera en telefoon rechts, kaart via de minikaart links. Drukstand: oplichten + 8 ms `navigator.vibrate` (Android).
- Tik op een ding in de wereld = actie alleen als dat ding de huidige actie is en binnen 3 m; anders niets (lost fout 13 op).

**Telefoon staand** (390 × 844): stickzone linker 50%, onderste 42%; kijkzone de rest behalve de HUD bovenaan; Actie 72 px op
(64, 132), Ren 56 px op (150, 64), situatieknop 56 px op (40, 236). Alles in de onderste 40% (duimbereik).
In de bovenstand werkt tikken-om-te-lopen naast de stick.

**In de auto op telefoon**: bovenstand camera-relatief zoals nu; derde en eerste: stick links-rechts = sturen, omhoog = gas,
omlaag = rem en achteruit. Rem en Handrem rechts.

**Controller** (standaardindeling, knopnummer tussen haakjes):
| knop | te voet | auto | menu |
|---|---|---|---|
| linker stick (as 0,1) | lopen | sturen | kiezen |
| rechter stick (as 2,3) | kijken | rondkijken | |
| A (0) | actie | | kiezen |
| B (1) | sluipen | achterom kijken (vasthouden) | terug |
| X (2) | rennen (vasthouden) | | |
| Y (3) | instappen | uitstappen | |
| LB (4) / RB (5) | keuzerad / blokkeren | – / handrem | tab links / rechts |
| LT (6) / RT (7) | zware stoot / stoot | rem en achteruit / gas | |
| L3 (10) / R3 (11) | rennen wisselen / camera wisselen | toeter / camera | |
| D-pad (12-15) | omhoog telefoon, omlaag kaart, links/rechts keuzerad | idem | kiezen |
| Back (8) / Start (9) | kaart / pauze | idem | |
Triggers met dode zone 0,05. In de bovenstand draait de rechter stick de camera (90°/s), omhoog/omlaag zoomt.

### 3.7 Eerste persoon zonder misselijkheid (samengevat)
Horizontaal 90° standaard (schuif 70-105), plafond 100° op telefoon; geen hoofdbeweging, geen rol, geen beeldhoek-sprong bij
rennen; vaste richtstip; draaien met muis en vinger zonder naloop; stick met curve en zonder naloop; lopen 2,2 m/s en rennen 5,5 m/s
(nu 5,2 en 9,5 m/s in `stad-game.js:268`: dat is joggen en sprinten, in eerste persoon te snel) met optrekken in 0,15 s;
camerapositie uit de geïnterpoleerde speler (anders trilt de wereld); in de auto de horizon stil (25% kanteling). Op staand
scherm melding "Eerste persoon werkt het best liggend".

## 4. Wat eruit kan en wat moet blijven
**Eruit:** `e.key` overal; Z/Q/C draaien; oog op 2,02 m; hoofdbeweging van 4,5 cm; harde knip; `dt*k`-demping; camera in de
simulatiestap; botsing op het raster van 1 m; willekeurig schudden per beeld; twee luisteraars voor kijken; `setInterval`-haken;
Ren op `click`; elke tik = actie in derde persoon; uit het concept "Shift dubbel tikken" en "Q/E draaien".
**Blijven:** klik/tik-om-te-lopen in de bovenstand; pointer lock alleen in derde/eerste na een klik; muur pal achter je → omhoog
over de schouder; poppetje weg als de camera te dichtbij komt (nu met dither); wachttijd na handmatig draaien; richtstip;
camerastand onthouden; camera-relatieve stick in de auto van bovenaf; standaard derde persoon op een liggende telefoon.

## 5. Vijf beslispunten
1. **Beeldhoek horizontaal vastleggen (Hor+ met klemmen) in plaats van verticaal per oriëntatie.** Advies: ja, tabel 3.2.
   Risico als we het niet doen: staand 27-36° horizontaal (kijkgat, misselijkheid), liggend telefoon 113° (vissenoog).
2. **Staande telefoon: standaard de bovenstand**, derde mag (70° verticaal, 5 m), eerste met melding. Liggend standaard derde.
   Risico: in staand derde persoon zie je te weinig opzij en spelers haken af in de eerste minuut.
3. **Kijken per beeld verwerken, camera na de interpolatie** (regels 3.4.2-4), knoppen per sim-stap met vergrendelde randen.
   Risico: trillen op 90/120 Hz-telefoons en gemiste tikken, precies de klacht "als ik op 1 klik moet het direct werken".
4. **Overgang als menging van parameters rond het draaipunt, met bolbotsing tijdens de overgang** en een keuze "direct".
   Risico: de camera vliegt door een gevel in een Amsterdamse steeg, of spelers worden misselijk van de vlucht van 36 m.
5. **Toetsen op `e.code` met getoonde labels uit de toetsenbordindeling, E = actie, Q/R draaien, Q = schouder.**
   Risico: Belgische spelers met AZERTY lopen en draaien tegelijk, en het concept heeft E dubbel toegewezen.

## Bronnen
- John Nesky, "50 Game Camera Mistakes", GDC 2014: https://gdcvault.com/play/1020460/50-Camera ; samenvatting:
  https://matellion.blogspot.com/2016/08/50-common-game-camera-mistakes-and-how.html
- Unity Cinemachine, Third Person Follow (schouder, arm, camera-straal, demping in/uit botsing):
  https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineThirdPersonFollow.html
- Unreal Engine, Spring Arm Components (probe, camera lag): https://docs.unrealengine.com/4.27/InteractiveExperiences/UsingCameras/SpringArmComponents
- Xbox Accessibility Guideline 117, beeldafleiding en beweging: https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117
- Apple Human Interface Guidelines, Game controls: https://developer.apple.com/design/human-interface-guidelines/game-controls
- Chrome, "300ms tap delay, gone away": https://developer.chrome.com/blog/300ms-tap-delay-gone-away
- Chrome, "Aligned input events" (getCoalescedEvents): https://developer.chrome.com/blog/aligning-input-events
- Chrome Lighthouse, passive listeners: https://developer.chrome.com/docs/lighthouse/best-practices/uses-passive-event-listeners
- web.dev, "Disable mouse acceleration" (unadjustedMovement): https://web.dev/articles/disable-mouse-acceleration
- MDN, Pointer Lock API: https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API
- MDN, Using the Gamepad API (standaardindeling): https://developer.mozilla.org/en-US/docs/web/api/gamepad_api/using_the_gamepad_api
- Josh Sutphin, "Doing thumbstick dead zones right": https://www.gamedeveloper.com/disciplines/doing-thumbstick-dead-zones-right
- Android, game controller common pitfalls: https://developer.android.com/games/sdk/game-controller/common-pitfalls
- lisyarus, "Exponential smoothing" (demping los van beeldsnelheid): https://lisyarus.github.io/blog/posts/exponential-smoothing.html
- Wikipedia, Field of view in video games (Hor+): https://en.wikipedia.org/wiki/Field_of_view_in_video_games
