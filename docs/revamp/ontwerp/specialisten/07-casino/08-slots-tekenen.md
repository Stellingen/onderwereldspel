# 07-casino, specialist 08: slots tekenen en bewegen met weinig rekenkracht

Gelezen: BRIEF, koers, inventaris 03 (§1, §3, §4), ontwerp 07 (§2.1 tot §2.3, §3.2, §10, testpunt 8), specialisten
02-09 (webprestaties), 02-10 (minigame-raamwerk, §3.3 lus), 03-04 (kleur, tokens §3.10), 03-05 (iconen, laag B),
03-06 (beweging en geluid, §3.3 casinoregel, §3.5 motor). Code: `public/js/{slot,zoet,zoet-art,vis,draak,sfx}.js`,
`pages/{zoetebuit,visdief,draak}.js`. Doel: Suikerbaron, Visdief en Gouden Draak zien er nieuw uit en haperen nergens.
Langer dan 220 regels door de gevraagde tijdlijnen, symboollijsten en eisentabel (alles tabellen, weinig proza).

## 1. Beste praktijk, toegespitst op deze drie slots

1. **Vaste stap voor de klok, analytische banen voor het beeld.** De spelklok loopt in vaste stappen met een opteller en
   een afgekapt framegat; wat getekend wordt hangt alleen van de kloktijd af, niet van het aantal frames. Zo valt op 30,
   60 of 144 Hz alles op dezelfde milliseconde. [Gaffer on Games, Fix your timestep](https://gafferongames.com/post/fix_your_timestep/)
2. **Vooraf tekenen, op de juiste maat, op hele pixels.** Herhaalde vormen één keer offscreen tekenen en daarna alleen
   kopiëren; geen schalen in `drawImage`, gehele coördinaten, `alpha:false` als het doek ondoorzichtig is, geen
   `shadowBlur`, alleen tekenen wat veranderde. [MDN, Optimizing canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) ·
   [web.dev, Improving HTML5 Canvas performance](https://web.dev/articles/canvas-performance/) ·
   [MDN, createImageBitmap()](https://developer.mozilla.org/docs/Web/API/createImageBitmap)
3. **Een rol weet zijn doel pas bij het remmen.** Open-source slotmotoren draaien de strook met willekeurige vulling en
   zetten de echte uitkomst er pas in als de stop begint (een stopwachtrij); overslaan is "zet het doel nu en land".
   [pixi-reels, Reel.d.ts (StopSequencer, placeSymbols)](https://cdn.jsdelivr.net/npm/pixi-reels@2.2.0/dist/core/Reel.d.ts)
4. **Geluid op de audioklok, beeld leest mee.** `setTimeout` en rAF lopen tientallen ms uit bij drukte; de audiothread
   niet. Plan geluid vooruit (25 ms tik, 100 ms vooruitkijken) en laat het beeld de audiotijd lezen.
   [web.dev, A tale of two clocks](https://web.dev/articles/audio-scheduling) ·
   [MDN, AudioContext.getOutputTimestamp()](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp) ·
   [web.dev, Synchronize audio and video playback (outputLatency)](https://web.dev/articles/audio-output-latency)
5. **Geen feest bij een uitkomst ≤ inzet, geen gemaakte bijna-winst.** De Britse norm voor echt geld verbiedt het vieren
   van een opbrengst ≤ de inzet ("auditory or visual effects associated with a win"), en ook turbo en slam stop, met
   minimaal 2,5 s per spel. Wij spelen met spelgeld; de eerste regel nemen we over, de tweede bewust niet (beslispunt 3).
   Bijna-winsten activeren dezelfde beloningsroute als winst. [UKGC, RTS 14 Responsible product design](https://www.gamblingcommission.gov.uk/standards/remote-gambling-and-software-technical-standards/rts-14-responsible-product-design) ·
   [Clark e.a. 2009, Gambling near-misses enhance motivation](https://pmc.ncbi.nlm.nih.gov/articles/PMC2658737) ·
   Dixon e.a. 2010 (losses disguised as wins, bron in 03-06)
6. **Meten onder een vertraagde processor via CDP** (`Emulation.setCPUThrottlingRate`) en lange frames vangen met de
   Long Animation Frames API. [FocusReactive, Testing web application performance with Playwright](https://dev.to/focusreactive/testing-web-application-performance-with-playwright-285g) ·
   [Chrome, Long Animation Frames API](https://developer.chrome.com/docs/web-platform/long-animation-frames)

## 2. Toets

**Goed in de code (houden):** de uitslag staat vast en is verrekend vóór de animatie; bonus pauzeert bij wegklikken
(`pages/visdief.js:11-16`); snelheden 1×/2×/3× en minder beweging = snelste stand; eigen klankpalet per slot met
vangnet (`sfx.js:52-100`); de tekeningen van `zoet-art.js` (één stijl, verloop, glimlicht) en de lijnkleuren van Visdief.

**Fout of zwak in de code:**
| # | Wat | Waar |
|---|---|---|
| a | `filter: blur(2px)` in de rolkeyframes: per frame alle cellen opnieuw vervagen | `visdief.js:165-169`, `draak.js:139-140`, `:180-181` |
| b | Elke spin `innerHTML` van een strook met tot 38 inline-SVG-cellen per rol | `visdief.js:161`, `draak.js:136` |
| c | Landgeluid via `setTimeout(dur*.93)` naast een Web Animation: twee klokken, bij 4× CPU loopt geluid tot ±50 ms uit | `visdief.js:172`, `draak.js:143`, `zoetebuit.js:41-45` |
| d | Reuzensymbool: `setInterval` 85 ms met `innerHTML` en `Math.random` | `draak.js:146` |
| e | Winstklank bij elke lijn of tumble, ook als de ronde ≤ inzet eindigt | `visdief.js:188`, `zoetebuit.js:76`, `draak.js:159` |
| f | Grote winst blokkeert: `await zbBanner(…,2000)` houdt `busy` vast, de volgende draai wacht | `zoetebuit.js:214`, `visdief.js:246` |
| g | Ruisbuffer per geluid met een `Math.random`-lus (vd.spin: 15 buffers, ±31.000 samples) in de tikroute | `sfx.js:10`, `:15` |
| h | `void e.offsetWidth` voor de tickeranimatie (geforceerde layout midden in een spin) | `visdief.js:140`, `zoetebuit.js:52`, `draak.js:122` |

**Concept-ontwerp 07:** goed zijn §10 (één canvas, atlas, pool van 60 vonken, rAF stopt), §2 (tempo's, vakmaten) en
testpunt 8. Zwak: (1) §10 maakt de veegvariant met `ctx.filter` "bij het maken"; dat botst met "geen filters" en is
in Safari niet betrouwbaar. Alleen de terugval (verschoven kopieën) gebruiken. (2) "Naar DPR 1 bij gemiddeld > 14 ms"
is wankel (één GC-piek, heen en weer schakelen); zie §3.6. (3) Geen tijdlijn, geen regel voor geluid en beeld samen,
geen regel voor overslaan, geen tekst op het doek (viswaarden, munten, kauwgomballen veranderen met de inzet).
(4) De casinoregel uit 03-06 zegt niet wat "inzet" is bij een gekochte bonus: dat moet de koopprijs zijn.

## 3. Aanbevelingen

### 3.1 Tekenopbouw (`public/js/casino/bord.js`)

Eén `<canvas>` per speelveld, `getContext('2d',{alpha:false})`. Daarnaast, buiten de DOM:
- **Atlas** (`OffscreenCanvas`, terugval gewoon canvas): alle symbolen per slot op celgrootte in apparaatpixels.
- **Basisbuffer**: het stilstaande bord (lijst, vakjes, gelande symbolen). Elke frame met beweging begint met één
  `drawImage(basis)` van het betreffende gebied; daarna komen alleen de bewegende delen erop.
- **Labelcache**: `Map` (LRU, 64) van tekst naar klein doek: "€1,2K", "×25", "MINI". Eén `fillText` per nieuw label,
  pas na `document.fonts.load('700 16px Schibsted Grotesk')`; daarna alleen `drawImage`.

| Laag (tekenvolgorde) | Waar | Wanneer opnieuw |
|---|---|---|
| 0 Achtergrond en lijst | basisbuffer | bij openen, maatwissel, bonus in/uit |
| 1 Vakjes en symbolen in rust | basisbuffer | na elke landing of tumble (alleen de geraakte kolommen) |
| 2 Bewegende rollen of vallende symbolen | doek, geknipt per kolom (`clip` op kolomrechthoek) | per frame, alleen kolommen die bewegen |
| 3 Dimmen, gloed, winlijnen | doek | per frame zolang een winst getoond wordt (gloed = `globalAlpha` op een atlasstuk) |
| 4 Deeltjes en waarden | doek | pool van 60, per frame |
| Teller en "Grote winst" | één DOM-blok boven het doek, `pointer-events:none`, alleen `transform`/`opacity` | zie 3.4 |

Vuile rechthoeken: de lus houdt een lijst bij; staan alle rollen stil en loopt er geen winst, dan tekent hij niets en
stopt rAF. Deeltjes en gloed maken hun eigen rechthoek vuil.

**Atlas.** Tegel = celpx + 2 (1 px lege rand), `celpx = floor(celCss × dpr)`; het doek krijgt `width = celpx × kolommen`
en een CSS-breedte van precies `width / dpr` px, zodat de browser niet bijschaalt. Per symbool drie varianten:
- `scherp`: de SVG-tekening (laag B uit 03-05, licht linksboven, contactschaduw), symbool 84% van de cel (laag), 90%
  (hoog), 100% met eigen ring (speciaal);
- `veeg` (voor > 10 cel/s): 1,4 cel hoog, de tekening 7 keer met y-stap 0,06 cel en `globalAlpha` 0,2, daarna één keer
  scherp in het midden op 0,5. Geen `filter`, ook niet bij het maken;
- `gloed`: radiaal verloop in de slotkleur achter het symbool, één keer gebakken.
Grootte (Visdief, 14 tekeningen × 3 + 13 visvarianten): telefoon 96 px × 1,5 ≈ 0,9 MB; desktop cel 112 × 2 ≈ 5 MB.
Bouwen: SVG → `Image` → `img.decode()` → `drawImage`, per symbool één taak, `OW.yield()` ertussen. Het bord toont zich
pas als de atlas klaar is (laadstreep in de lijst). De SVG's moeten op zichzelf staan: de gedeelde `DEFS` uit
`zoet-art.js` gaan per tekening mee, geen `var()` erin (kleuren worden bij het bakken uit de tokens ingevuld).
Opnieuw bakken alleen als `celpx` > 8% verandert (draaien van de telefoon); daartussen één frame bijgeschaald tonen.

### 3.2 De lus en de rollen

```js
const STAP = 1000/120;                        // klok in vaste stappen, gebeurtenissen in vaste volgorde
function frame(nu){
  const dt = Math.min(250, nu - vorige); vorige = nu; acc += dt * tempo;   // tempo 1, 1,8 of 2,9
  while (acc >= STAP){ klok += STAP; acc -= STAP; tijdlijn.verwerk(klok); } // landen, geluid, tumbles
  if (bord.update(klok + acc)) bord.teken();  // posities analytisch uit de klok
  raf = (bord.beweegt || tijdlijn.open) ? requestAnimationFrame(frame) : 0;
}
```
Verborgen tab: een basisspin springt naar zijn eindstand (de uitslag staat al vast), een bonus pauzeert (zoals nu).

Rol: `pos` in cellen, strook = functie `index → symbool`. Vulling komt uit een lokale generator met de ronde-id als zaad,
gewogen zoals het basisspel (dus herhaalbaar bij terugkijken). Het beeld bepaalt niets: de uitslag komt uit
`ronde.stappen`, winlijnen en bedragen ook; het doek tekent alleen.
```js
function startStop(rol, t, kolom){            // pas als het antwoord er is
  const dMin = rol.v * T_REM / 2;              // remweg bij gelijkmatig remmen
  const K = Math.ceil(rol.pos + dMin);         // vanaf hier staat de uitkomst in de strook
  rol.strook.zet(K, kolom, buffer(rol));       // + één rij erboven en eronder
  rol.D = K - rol.pos + OVERSCHOT; rol.T = 2 * rol.D / rol.v;   // snelheid loopt zonder knik door
  rol.p0 = rol.pos; rol.t0 = t;
}
// tijdens remmen: pos = p0 + D·(2u − u²), u = (t−t0)/T; daarna OVERSCHOT terug in 110 ms met --e-std
```
`T` varieert hooguit `2/v` (±90 ms), dat valt binnen de stagger. De rij net boven en onder het venster (zichtbaar tijdens
het overschot) bevat nooit een boei, gong of lolly: geen gemaakte bijna-winst (07 §7). Spanning na twee boeien of gongs
mag, alleen als de bonus op de overige rollen nog echt kan vallen, en hooguit +500 ms per rol (max +1.000 ms).

| Constante | 1× | 2× | 3× |
|---|---|---|---|
| Topsnelheid `v` (cel/s) | 22 | 30 | 36 |
| Optrekken (0,2 cel omhoog, dan op snelheid) | 100 ms | 70 | 50 |
| `T_REM` nominaal / overschot / terugveren | 300 / 0,12 cel / 110 | 200 / 0,10 / 80 | 140 / 0,08 / 60 |
| Stagger tussen rollen | 150 ms | 90 | 50 |
| Vroegste stop rol 1 | 650 ms | 380 | 230 |

**Overslaan** (tweede tik op Draai, spatie of tik op het bord): heeft de browser het antwoord, dan krijgen alle rollen
nu `startStop` met `T_REM` 140 ms en 40 ms stagger; zonder antwoord landen ze 40 ms na binnenkomst. Tik tijdens een
winst: alles naar de eindstand, teller op eindwaarde. Een volgende draai rondt de lopende presentatie meteen af.

### 3.3 Tijdlijnen van een draai (1×; 2× ≈ ×0,55, 3× ≈ ×0,35)

**Visdief en Gouden Draak** (`a` = antwoord van de server, normaal 80 tot 300 ms):
| ms | Beeld | Geluid |
|---|---|---|
| 0 | knop drukbeeld (zelfde frame), saldo − inzet, rollen trekken op | `spin` op audiotijd nu |
| 100 | volle snelheid, veegsprites | |
| S = max(650, a + 120) | rol 1 remt | |
| S + 300 | rol 1 raakt (+110 terugveren) | `land(0)`, bij boei/gong `scatter(i)` precies op dit moment |
| S + 300 + c·150 | rol c raakt (c = 1…4) | `land(c)` |
| ≈ 1.560 tot 1.670 | laatste rol stil, basisbuffer bijgewerkt | |
| + 40 | alle winnende lijnen tegelijk: lijn tekent in 250 ms, gloed 2 pulsen | `lijn` (neutraal) |
| + 600 | ronde klaar, Draai weer actief; daarna (alleen als niemand tikt) lijn voor lijn, 520 ms per lijn | `win(n)` alleen als ronde > inzet, anders `terug` |
Gouden Draak gratis spins: het reuzensymbool 3×3 is één eigen atlastegel van 3 cellen (geen schaling) en draait als één
brede rol over kolom 2 tot 4. Muntenbonus: elk vrij vakje is een mini-rol van 1 cel (zelfde formules); vastgezette munten
staan in de basisbuffer en worden nooit opnieuw getekend.

**Suikerbaron** (6×5, geen rollen maar vallen):
| ms | Beeld | Geluid |
|---|---|---|
| 0 | oude snoepjes vallen naar beneden weg (ease-in, 25 ms per kolom) | `spin` |
| 260 + c·110 | kolom c valt in van boven: 320 ms `y = h·u²` + 90 ms stuiter (6% cel) | `land(c)` bij contact |
| ≈ 1.220 | bord stil | |
| per tumble +0 | winnaars: schaal 1 → 1,12 → 0 en alpha 1 → 0 in 150 ms, waarde boven de groep | `pop` (neutraal) |
| +190 | rest valt `120 + 40·√rijen` ms, nieuwe snoepjes van boven, stuiter 60 ms | `land` |
| +450 | volgende evaluatie | |
| bonus | kauwgomballen landen als symbool; bij winst vliegen hun waarden in 400 ms naar de teller en tellen op | `mult(v)` |

### 3.4 Winlijnen, vallende symbolen en vieren

- **Winlijn**: één `Path2D` per lijn, vooraf gemaakt per maat; intekenen met `setLineDash([len·u, len])`, 3 px op
  apparaatmaat, kleur uit de lijnkleuren (Visdief als vislijn met dobbertje aan het begin; Draak als gouden koord). Niet
  winnende cellen gedimd met één `fillRect` in `--bg` op 55%, daarna de winnende cellen opnieuw met `gloed`.
- **Drempels** (x = uitbetaling / basis; basis = inzet, bij een gekochte bonus de **koopprijs**):

| x | Wat | Duur 1× | Geluid |
|---|---|---|---|
| ≤ 1 | bedrag grijs in de balk, geen gloed, geen deeltjes | 0 | `terug` (03-06) of stil bij 0 |
| 1 tot 5 | lijnen/groepen oplichten, teller 500 ms | 600 | `win(n)` |
| 5 tot 20 | + 12 munten of snoepjes uit de pool | 900 | `win(n)` + `geld.groot` |
| 20 tot 100 | "Grote winst" over het bord, teller | 1.600 | `big` |
| 100 tot 500 / ≥ 500 | "Megawinst" / "Enorme winst", 40 / 60 deeltjes | 2.600 / 3.600 | `big` + `jp` |
- **Nooit blokkeren**: de viering is een laag met `pointer-events:none`; `busy` gaat uit op het moment dat de rollen
  stil zijn. Tik ergens = `finish()`; Draai = `finish()` en meteen de volgende draai. Automatisch draaien wacht hooguit
  600 ms op een viering.
- **Geen voorproefje van de uitkomst**: stapgeluiden (`lijn`, `pop`, `land`, vis vangen) zijn altijd neutraal; het
  feestgeluid komt pas bij de eindstand en alleen als x > 1. Zo verraadt de eerste tumble niet hoe het afloopt, en wordt
  verlies nooit als winst gebracht. In een bonus geldt hetzelfde voor de hele bonus (x tegen de koopprijs).

### 3.5 Geluid gelijk met beeld (`public/js/casino/geluid.js`)

- Bouwstenen en paletten uit `sfx.js` blijven; één vooraf gemaakte ruisbuffer van 1 s, `fnoise` speelt een stuk met
  willekeurige offset (lost g op). Eén context, `latencyHint:'interactive'`, kanaal `casino` (03-06 §3.5).
- **Omrekenen spelklok → audiotijd**: bij elke frame `ts = ctx.getOutputTimestamp()`;
  `audioOp(perfMs) = ts.contextTime + (perfMs − ts.performanceTime)/1000 + 0,016` (één frame tot het scherm).
  Zonder die functie: `ctx.currentTime + ctx.baseLatency + (ctx.outputLatency||0)` als nu-punt.
- De tijdlijn kent alle tijden zodra het antwoord er is. Een kleine planner in de lus zet elk geluid dat binnen 100 ms
  valt vast op `audioOp(tijdstip)` en bewaart de bron; bij overslaan of pauze `stop()` op alles wat nog niet klonk.
  Geen `setTimeout` meer voor geluid of landen (lost c op).
- Meer dan 10 stemmen: oudste stopt; hetzelfde geluid hooguit één keer per 50 ms (6 kolommen die landen blijven 6 tikken).

### 3.6 Resolutie en zuinig

`dpr = min(devicePixelRatio, aanraak ? 1,5 : 2)`, en het doek hooguit 0,5 MP op een telefoon, 1,3 MP op de computer
(02-10 §3.3). Visdief op 360 px: 320×256 css → 480×384 = 0,18 MP. Meting tijdens de eerste twee draaien: is p90 van de
frametijd > 20 ms, dan één keer naar dpr 1 en de lichte stand (geen deeltjes, gloed zonder puls), de rest van de
sessie. Nooit terugschakelen; atlas opnieuw bakken in stukken tussen twee rondes.

### 3.7 Drie gezichten binnen één stijl

Gemeenschappelijk: laag B uit 03-05 (licht linksboven, contour = diepste toon van de eigen kleur, randlicht 40%,
contactschaduw 30%), kleuren alleen uit `tokens.css`/03-04 §3.10 plus de vier-stappenregel (licht +10° warm, schaduw
−15° koel). Elk symbool heeft een eigen silhouet, zodat kleur nooit het enige verschil is. Geen externe beeldgenerator:
alles is SVG uit `zoet-art.js` en de iconen van Visdief en Draak, bijgekleurd.

**Suikerbaron, snoepwinkel aan de Nieuwmarkt.** Lijst: houten etalage in `--kaart-gracht`, vakjes als glazen schapjes op
`--vlak`, warm licht `#F6C26B` van linksboven, accent `--d-casino`.
| Symbool | Beschrijving | Kleur |
|---|---|---|
| Drop | ruitvormig zwart dropje met zoutkorrels en één glimlijn | `--bg-diep`, randlicht `--zwart` |
| Zuurtje | rond snoepje in gedraaid cellofaan met twee vleugels | kern `--let-op`, papier `--energie` 40% |
| Spekje | gedraaide staaf roze en wit | `--d-casino`, `--maan` |
| Gombeer | zittende beer, doorschijnend, lichte buik | `--geld` |
| Zuurstok | haakstok met schuine strepen | `--gevaar`, `--maan` |
| Bonbon | koepel met krul en goudpapiertje eronder | `--kaart-gracht`, `--messing` |
| Donut | bovenaanzicht, glazuur met spikkels | deeg `--hitte-1`, glazuur `--d-casino` |
| Stroopwafel | ronde wafel met ruitjes en een stroopdruppel | `--kaart-dom` |
| Snoeppot | glazen pot met messing deksel, vol kleine snoepjes | glas `--energie` 30%, `--messing` |
| Lolly (scatter) | grote spiraallolly op stokje met strik, eigen ring | `--d-casino`, `--maan`, ring `--messing` |
| Kauwgombal (×) | glimmende bol met waarde erop; kleur naar waarde | ×2-5 `--z-ongewoon`, ×6-15 `--z-zeldzaam`, ×20-50 `--z-episch`, ×100+ `--z-legendarisch` |

**Visdief, nachtvissen in de Maashaven.** Water `--kaart-water`, kademuur `--kaart-maas`, maan `--maan` linksboven,
vakjes donker `--bg` met een zweem groen, winlijnen als vislijn.
| Symbool | Beschrijving | Kleur |
|---|---|---|
| Dobber | staande dobber, bovenhelft rood | `--gevaar`, `--maan` |
| Haak | vishaak met weerhaak en oogje | staal `--kaart-maas` |
| Wormen | open blikje met twee krullende wormen | blik `--tekst-2`, wormen `--hitte-3` |
| Molen | werpmolen met slinger | `--vlak-3`, `--messing` |
| Visnet | schepnet met houten steel | `--kaart-gracht`, net `--tekst-2` |
| Koffer | stalen viskoffer met messing sloten | `--gracht`, `--messing` |
| Speedboot | boot schuin van voren, boeggolf | `--maan`, streep `--z-zeldzaam` |
| Hengel | gebogen hengel met lijn naar beneden | `--kaart-dom`, lijn `--maan` |
| Vis | zijaanzicht, waarde op een kaartje aan de bek; grotere waarde = grotere vis (3 maten) | `--z-zeldzaam`, groot `--messing` |
| Visdief (wild) | grijze sterntachtige vogel met zwarte kap en oranje snavel, vleugels open | `--tekst-2`, `--bg-diep`, `--hitte-3` |
| Boei (scatter) | rood-witte reddingsboei, eigen ring | `--gevaar`, `--maan` |

**Gouden Draak, eethuis op de Zeedijk.** Lijst rood lakwerk (diepe stap van `--gevaar`) met gouden rand `--messing`,
twee lantaarns die alleen in de basisbuffer branden, vakjes `--hr-vlak`.
| Symbool | Beschrijving | Kleur |
|---|---|---|
| Gelukskoekje | gevouwen koekje met papiertje eruit | `--kaart-dom`, `--maan` |
| Eetstokjes | twee gekruiste stokjes op een steuntje | `--kaart-gracht` |
| Theepot | ronde pot met bamboe hengsel | `--gracht-licht` |
| Jade | ronde schijf met gat (bi) | `--z-ongewoon` |
| Waaier | half open waaier met tak | `--d-casino`, `--messing` |
| Lantaarn | ronde rode lantaarn met kwastje | `--gevaar`, licht `#F6C26B` |
| Gelukskat | zittende kat met opgeheven poot | `--maan`, `--messing` |
| Draak | draakkop van opzij, manen, gouden schubben | `--messing`, `--hitte-4` |
| Parel (wild) | parel in een gouden klauw | `--maan`, `--messing` |
| Gong (scatter) | hangende gong in een rek, eigen ring | `--messing`, `--messing-diep` |
| Munt (bonus) | ronde munt met vierkant gat en waarde; Mini/Minor/Major als randkleur | `--messing`; `--z-zeldzaam`/`--z-episch`/`--z-legendarisch` |

### 3.8 Prestatie-eisen (telefoonprofiel: 390×844, DPR 3, 4× CPU; desktop 2560×1440 zonder rem)

| Wat | Eis |
|---|---|
| Fps tijdens draai, tumbles en viering (elk slot, 1× en 3×) | gemiddeld ≥ 58, p95 frametijd ≤ 20 ms, ≤ 1% frames > 33 ms |
| Lange frames (LoAF) tijdens een draai of bonus | 0 boven 50 ms |
| JS per frame (update + teken) | p95 ≤ 3 ms telefoon, ≤ 1,5 ms desktop |
| `drawImage` per frame | ≤ 140 (Suikerbaron 30 cellen + buffer + 60 deeltjes + labels) |
| Tik tot drukbeeld / tot rollen bewegen | ≤ 50 ms / ≤ 1 frame daarna |
| Stil bord, 5 s | 0 rAF-aanroepen, 0 tekenwerk |
| Atlas bakken | ≤ 300 ms totaal, geen stuk > 30 ms; geheugen ≤ 4 MB telefoon, ≤ 12 MB desktop |
| Heap na 50 draaien | ≤ +2 MB (geen objecten per frame; pool, vaste arrays) |
| Geluid tegen beeld bij landen | |verschil| ≤ 20 ms, gemeten als `audioOp(tland)` tegen het frame waarin de rol raakt |
| DOM-knopen spelscherm | ≤ 150 (07 §10) |
| In de bundel `casino` | 0× `filter`, `ctx.filter`, `shadowBlur`, `backdrop-filter`, `setInterval`, `offsetWidth` (lintregel) |

### 3.9 Meetmethode (`tests/prestatie/casino-slots.spec.js`; draait in de testronde, niet op deze gedeelde machine)

1. Lokale server met een testzaad dat per spel bekende rondes geeft: gewone draai, tumble-reeks van 6, grote winst
   (≥ 100×), gekochte bonus met een uitkomst onder de koopprijs.
2. Chromium (`--headless=new`), `viewport 390×844`, `deviceScaleFactor 3`, `isMobile`, `hasTouch`;
   `cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})`.
   Tweede ronde met `rate:6` als ondergrens (eis: ≥ 50 fps), derde ronde desktop zonder rem op 2560×1440, DPR 1 en 2.
3. `addInitScript`: rAF-teller met tijdstempels, `PerformanceObserver({type:'long-animation-frame',buffered:true})`,
   en `window.__bordMeet` die `bord.js` in testmodus vult: tekentijd per frame, `drawImage`-teller, gebeurtenislog
   `{soort:'land', kolom, tBeeld, tAudio}`.
4. Scenario per slot: wacht op `bord.klaar`, 20 draaien op 1×, 20 op 3×, 5 keer overslaan, de grote winst (met tik
   tijdens de viering en direct daarna Draai), de gekochte bonus op 3×, 5 s stilstand, tab verbergen en terug.
5. Toetsen: alle eisen uit 3.8, plus: feestgeluid nooit gelogd als x ≤ 1 (ook niet bij de bonus onder de koopprijs);
   eindbeeld van elke draai = `ronde.stappen` (pixelvergelijking van de basisbuffer met een referentie per testzaad);
   ≤ 150 knopen. Uitvoer JSON per run, falen bij elke overschrijding, trend bewaren zoals 02-09 §3.8.
6. Eén keer per mijlpaal op een echte middenklasse Android (Chrome, `chrome://inspect`) dezelfde run met de hand.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: DOM-cellen met inline SVG in de rollen, `filter: blur` in keyframes, `setTimeout`-gekoppelde landgeluiden,
`setInterval` voor het reuzensymbool, `await` op banners in de spelronde, winstklank per lijn of tumble, ruisbuffer per
geluid, `void offsetWidth`, de `ctx.filter`-route uit 07 §10, Kluiskraker-tekenwerk.
**Blijven**: uitslag eerst, animatie daarna; de tekeningen van `zoet-art.js` (bijgekleurd naar tokens) en de iconen van
Visdief en Draak als bron voor de atlas; de klankpaletten van `sfx.js`; drie snelheden en minder beweging = snelste;
pauze van de bonus bij wegklikken; het spanningsmoment na twee scatters, eerlijk begrensd.

## 5. Vijf beslispunten

1. **Eén canvas per speelveld met basisbuffer, atlas en labelcache; geen DOM-cellen.** Advies: ja, als `bord.js` voor
   alle drie (en Mines en kraslot). Risico zonder: de blur- en `innerHTML`-kosten blijven en de telefoon hapert precies
   op het moment van de uitslag.
2. **Feestgeluid en -beeld alleen bij de eindstand en alleen als uitbetaling > basis (bij kopen: de koopprijs);
   stapgeluiden altijd neutraal.** Advies: ja, verplicht en getest. Risico zonder: verlies wordt als winst gebracht, en
   een gekochte bonus van 40× na 102× betaald voelt als feest.
3. **Overslaan voor iedereen met een tweede tik, 3× voor VIP en High roller (07 §6).** Bij echt geld verbiedt de UKGC
   dit; wij spelen met spelgeld, de server houdt 0,7 s per ronde aan en automatisch draaien heeft een stopgrens.
   Advies: toestaan, en de eigenaar op de vragenlijst laten bevestigen. Risico als we het niet doen: de eigenaar wil
   juist snelheid; risico als we het wel doen: kritiek dat het casino het spelen versnelt.
4. **Geluid op de audioklok via één tijdlijn met 100 ms vooruitplannen en `getOutputTimestamp`.** Advies: ja. Risico
   zonder: op een trage telefoon of met bluetooth tikt de rol 50 tot 200 ms naast het beeld en voelt het goedkoop.
5. **Resolutie: 1,5 telefoon / 2 desktop, plafond 0,5 / 1,3 MP, één keer terug naar 1 na meten in de eerste twee
   draaien.** Advies: ja, in plaats van "gemiddeld > 14 ms" uit 07 §10. Risico zonder: heen en weer schakelen en
   steeds opnieuw bakken, of een scherp maar schokkerig bord op oudere toestellen.
