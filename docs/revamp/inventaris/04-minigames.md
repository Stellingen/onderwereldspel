# 04 · Minigames en actiescènes van het klikspel

Inventaris voor de herbouw, december 2026. Alleen gelezen en lokaal gemeten; er is geen spelcode veranderd.
Bewijs staat als `bestand:regel` (paden vanaf `public/js/` of `public/css/`).

Kort oordeel vooraf:

- **De DOM/SVG-spellen (klus-spellen, slot, carjacken, contact maken, ontsnappen) halen in de meting 60 fps** bij 4× CPU-vertraging.
  Hun invoer reageert binnen 17 tot 31 ms (mediaan). Het probleem zit daar niet in de snelheid maar in **de beoordeling**:
  tijdvensters van ±40 tot ±100 ms die worden afgerekend op de stand van het vorige frame, zonder correctie voor scherm- en
  aanraakvertraging. Op een telefoon voelt een tik "op tijd" dan als "te laat".
- **De twee canvasscènes (Rennen! en Plankgas!) zijn de echte lag**: 22 tot 26 fps, 80 tot 108 lange taken in 10 seconden en
  120 tot 210 ms (mediaan) tussen tik en zichtbare reactie, met uitschieters tot 470 ms. Oorzaak: elk frame het hele canvas op
  dubbele resolutie opnieuw vullen met tientallen verlopen (gradients) en "lighter"-gloed.
- **Op de computer hapert het elke seconde** door de globale `setInterval` in `main.js:64`, die tijdens elk spel gewoon
  doorloopt: `tick()` + `save()` (hele spelstand naar JSON en `localStorage`) + `renderTop/Nav/Rail` (grote HTML-strings,
  `fitText` met layoutmetingen).
- Er zijn **negen verschillende spellussen en vijf invoerstijlen**: elk spel heeft zijn eigen overlay, eigen toetsafhandeling
  (soms `e.key`, soms `e.code`, soms met en soms zonder toetsherhaling), eigen klok (de ene pauzeert bij een tabwissel, de andere
  laat de tijd doorlopen) en eigen poppetje. Alleen het ontsnapspel en twee filmpjes tonen het eigen karakter met outfit.

---

## 1. Alle minigames

### 1a. Klus-spellen (18 soorten, één per misdaad)

Elke misdaad heeft een spel; de koppeling staat in `crimegames.js:179-239` (`CG_OF`). Alle 72 misdaden uit `data.js:35` zijn
gekoppeld (gecontroleerd met een script, geen enkele valt terug op de standaard `grab` uit `crimegames.js:240`).
Start: `act.crime` → `cgPlay` (`actions.js:12`). Uitleg + Start + 3-2-1 (`crimegames.js:271-288`), daarna het spel in een
overlay met tijdbalk, foutenbolletjes en voortgang (`crimegames.js:344-350`). Overslaan kan altijd en geeft precies de kans van
de kaart (`crimegames.js:41-42`).

Moeilijkheid: professionaliteit P (0..1, `crimegames.js:27-30`) bepaalt het doel G(P) = 0,50 + 0,49·(1−(1−P)^1,6)
(`crimegames.js:23`). Bij een echte klus wordt het doel G(P) × dobbelsteen (`crimegames.js:308`). Uit dat doel wordt per poging
een kans p en daaruit de ruimte (venster, reactietijd, antwoordtijd) teruggerekend met een "gemiddelde speler"
(`crimegames.js:48-56`). Het label (Beginner, Gevorderd, Professional, Meester) komt uit `crimegames.js:22`.
Winst: k keer goed voordat je meer dan m fouten maakt, binnen de totale tijd (`crimegames.js:293-295`, `:339`).
Verlies: m+1 fouten of de tijd op. Schone klus (0 fouten) geeft +8% buit, één fout +4% (`crimegames.js:16`, `:21`).

Waarden hieronder zijn uitgerekend met de echte code (oefenstand, doel G(P) zonder dobbelsteen; bij een echte klus is p lager
en worden vensters dus nog krapper). "Eigen karakter" = de speler zoals in de karaktermaker, met outfit.

| Spel (type) | Misdaden | Mechaniek | Bediening | k/m en duur (P=0 → P=1) | Venster | Eigen karakter |
|---|---|---|---|---|---|---|
| Grijpen (`grab`) | zakken, horloge, stadion | Wacht tot het doelwit wegkijkt, grijp dan | spatie/Enter, tik op beeld of knop | 4/2 17 s → 5/2 19 s | reactietijd 0,57 → 0,73 s | Nee, losse hand (`crimegames.js:380`) |
| Sluipen (`sneak`) | winkeldief, kasteel, londen, kroon | Pak als de lichtkegel wegdraait, ring moet vol voor hij terug is | spatie, tik | 4/2 27 s → 5/2 39 s | ±56 → ±126 ms | Nee |
| Kluis (`safe`) | bank, diamant, casino, centralebank, goudreserve | Draaischijf, klik bij de felste gloed | spatie, tik | 4/2 15 s → 5/2 25 s | ±64 → ±144 ms | Nee |
| Overval (`heist`) | winkel, ramkraak, juwelier, transport, jet | Gebeurtenis lezen, juiste van 4 knoppen | 1-4, tik | 5/2 22 s → 7/2 31 s | 1,9 → 2,4 s per vraag | Nee |
| Gesprek (`talk`) | bedelen, snackbar, havenbaas, matchfix, rechter, minister, kartelvrede | Stemming herkennen, juiste toon kiezen | 1-3, tik | 3/1 19 s → 4/1 26 s | 3,2 → 4,2 s | Nee, vaste NPC-kop |
| Bellen (`call`) | telefoon, fruitautomaat, deurbel, afpersing, webshop | Telefoon/chat, geloofwaardig antwoord kiezen | 1-3, tik | 4/1 26 s → 5/1 37 s | 3,9 → 5,4 s | Nee |
| Onthouden (`memory`) | scheepswerf, kaaiman, wereldbank, satelliet | Gegevens onthouden, daarna vragen | 1-3, tik, spatie = klaar met kijken | ±3-5 vragen, 20-30 s | 2,5 s-model | Nee |
| Nakijken (`check`) | witwas, bouwfraude, aanbesteding | Twee papieren vergelijken, foute vak tikken | 1-4, tik | 3/1 20 s → 4/1 30 s | 3,5 → 5,0 s | Nee |
| Hacken (`hack`) | tickets, datalek, cryptobeurs, renbaan | Hexcode overtypen tegen de trace-balk | 0-9/A-F, tik op 16 knoppen | 8/2 18 s → 12/2 28 s | 1,4 → 1,75 s per teken | Nee |
| Meekijken (`peek`) | pand, garagebox, geneve | Code zien intoetsen, daarna zelf | cijfers, tik op keypad | 4/1 12 s → 6/1 18 s | 1,1 → 1,55 s per cijfer | Nee, losse hand |
| Alarm (`wire`) | apotheek, kunst, stroom | Draad volgen, juiste kleur knippen | 1-4, tik op draad of knop | 4/1 19 s → 5/1 24 s | 2,0 → 2,65 s | Nee |
| Route (`route`) | envelop, smokkel, wapenlading, jacht, tanker | Op tijd naar de vrije baan | ←/→ of A/D, tik links/rechts | 5/2 28 s → 7/2 36 s | 0,95 s-model | Nee, generiek fietsertje (`crimegames.js:495`) |
| Volgen (`follow`) | container, goud, rotterdam | Balletje-balletje met containers | 1-3/4, pijlen, tik | 3/1 29 s → 3/1 35 s | schuifduur uit model | Nee |
| Keuren (`sort`) | drukkerij, vrachtwagen, rivaal | Goed of weg | ←/→, 1-2, tik | 6/2 19 s → 8/2 25 s | 1,3 → 1,7 s | Nee |
| Uitkijken (`lookout`) | spuiten, flessen, pakket | Tik de plek waar iemand opduikt | 1-4, tik | 4/2 19 s → 5/2 23 s | reactie 0,83 → 1,05 s | Nee |
| Dealen (`deal`) | heling, veiling, gokhal, voorkennis, olympisch | Wijzer stoppen in het groen | spatie, tik | 4/1 24 s → 5/1 50 s | ±71 → ±155 ms | Nee |
| Ritme (`saw`) | koper, katalysator | Druk aan het eind van elke zaagslag | spatie, tik | 8/2 14 s → 11/2 25 s | ±79 → ±147 ms | Nee |
| Slot (`lock`, lockgame.js) | fiets, scooter, autokraak, inbraak, parkeer | Naald in groen = pin; mis = paniek; paniek vol = adem-spelletje | spatie/Enter, tik op slot of knop | 5-7 pinnen, 2 fouten, 7 + 2,6 s/pin | zone uit `cgLockP` (`crimegames.js:352-355`) | Nee |

Een beginner bij een echte klus (G ≈ 0,5 × 58% ≈ 0,29) heeft bij de timingspellen een halve vensterbreedte van ongeveer **±42 ms**
(berekend met `cgSolve` en `cgHalfWin`, `crimegames.js:53-54`). Dat is minder dan drie frames op 60 Hz en ongeveer één frame op
een telefoon die 30 fps haalt.

### 1b. Overige minigames en actiescènes

| Naam | Wanneer | Mechaniek | Bediening | Duur | Niveaus | Winst / verlies | Eigen karakter |
|---|---|---|---|---|---|---|---|
| Ademhaling (`breathGame`, `lockgame.js:68-91`) | Training Ademhaling (`actions.js:25`), oefenen | Tik als de cirkel het grootst is, 6 ademhalingen | spatie/Enter, tik | ±16 s | 5 (`lockParams`, `state.js:226`) | ≥5 van 6 raak | Nee |
| Slot als training (`lockGame`) | Training Slotenkraken (`actions.js:25`) | Als boven | idem | `P.time` | 5 | alle pinnen voor de tijd op is | Nee |
| Rennen! (`fleeGame`, `flee.js:231-331`, tekenwerk `flee-art.js`) | Na "Betrapt!" vluchten te voet (`state.js:272`, `carchase.js:26`) | 2,5D-runner, 3 banen, springen, bukken, agent achter je, adem | ←/→/A/D, ↑/W/spatie, ↓/S; vegen; tik links/midden/rechts; 4 knoppen | 16-24 s (`flee.js:28-32`) | 5 (`FL_LV`) + training, uitrusting, outfit, lidmaatschap (`flee.js:44-57`) | Uitgang halen; verlies bij afstand 0 of struikelen binnen 2 m (`flee.js:156`, `:176`) | Deels: outfit wel (`runnerLook`, `flee.js:213`), huidskleur en haar niet (vast `#c99b7a`, `flee-art.js:67`) |
| Plankgas! (`carChaseGame`, `carchase.js:61-284`) | Vluchten in een auto na carjacken/straat afzoeken | Achteruitkijkende rit, verkeer ontwijken, politie die klem rijdt, nitro, rem, zijstraten | ←/→/A/D, ↑/W/spatie nitro, ↓/S rem (vasthouden), vegen, knoppen | 30-38 s | 5 (`CC_LV`) | Einde halen; verlies bij te veel klappen of inhalen (`carchase.js:231`, `:257`) | Filmpje: ja (`dollSvg`, `carchase.js:67`); rit: alleen je auto |
| Ontsnappen (`jailBreakGame`, `jailbreak.js`) | Knop "Ontsnappen" in de bajes (`actions.js:75-80`) | 4 fases: vijlen op ritme, sluipen in de gang, sleutels pakken + juiste sleutel, muur klimmen | fase 1 spatie/↑/F, tik; fase 2 →/D vasthouden, ← terug, spatie/E steen; fase 3 spatie/↑ vasthouden, sleutel tikken; fase 4 ←/→ om en om, tik links/rechts | ±60-120 s | 5 (`jbParams`, `jailbreak.js:19-32`) | Ontsnapt of +30 s straf (`jailbreak.js:39-41`) | **Ja**: `dollSvg(fitS().wear,{label:'Jij'})` in filmpje, gang, muur en einde (`jailbreak.js:48`, `:71`, `:137`, `:231`, `:264`) |
| Carjacken (`jgPlay`, `jackgames.js:197-271`) | 6 aanpakken op de autopagina (`pages/carjack.js:115-120`) | tank = wachten tot hij wegkijkt; bezorger = juiste van 3 als het oplicht; stoplicht = heen-en-weer balk; garage = ring/slot; tik = eenrichtingsbalk; oprit = golf kiezen | spatie/Enter, 1-3, pijlen, A/S/D, tik | (k+m)×2,6-3,6 s + 3 s (`jackgames.js:69`) | kans G per auto (`jackgames.js:55-56`) | k raak (3-4) voor m+1 = 2 missers of tijd | Nee, generiek poppetje met capuchon (`jackgames.js:126-129`, `:144`) |
| Contact maken (`carHeist`, `carheist.js:390-438`) | Auto openbreken bij straat afzoeken (`pages/autos.js:369`) | Pijlenreeks intoetsen, rode pijl = andersom, 1-3 sloten | pijlen/WASD (op `e.code`), 4 knoppen | 4-7 pijlen × 0,4-1,5 s per slot | 6 zeldzaamheden (`carheist.js:359-360`) + steelervaring | Alle sloten open; verlies bij tijd of te veel fouten | Nee (alleen de auto) |
| Taakstraf graffiti (`arTaak`, `arrest.js:258-284`) | Strafbeschikking, keuze "taakstraf" | Tik tags weg voor ze indrogen, 3×3 muur | tik, numpad-indeling 7-8-9/4-5-6/1-2-3 (`arrest.js:266`) | 15 s | geen | ≥60% weg | Nee |
| Verhoor bij de politie (`pbVerhoor`, `pages/politie.js:178-202`) | Inbeslagname terugvragen | Meerkeuzevragen over je zaak, tijd per vraag | 1-4, klik | 6,5-14 s per vraag (`:178`) | `pbDiff` | ≥80% goed | **Ja** (`dollSvg`, `politie.js:181`) |
| Bon aanleveren (`pbBonGame`, `politie.js:235-271`) | Inbeslagname terugvragen | Bon onthouden en namaken uit losse regels | klik | studietijd + 52-100 s | `pbDiff` | ≥80% goed | Nee |
| Wasserij (`jailjobs.js:104-124`) | Werk in de bajes | Oranje links, wit rechts | ←/→/A/D, tik | 16 s | geen (tempo stijgt) | score → loon en strafkorting | Nee |
| Keuken (`jailjobs.js:127-153`) | idem | Opscheppen als het dienblad onder de pollepel is | spatie/Enter/↓, tik | ±17 s | geen | idem | Nee |
| Werkplaats (`jailjobs.js:156-186`) | idem | Ritme, 7 maten | spatie/Enter/↓, tik | 18 s | geen | idem | Nee |
| Bibliotheek (`jailjobs.js:195-205`) | idem | Memory, 6 paren | klik | 25 s | geen | idem | Nee |
| Oefenen (`practice.js`) | Knoppen "Oefenen" | Start rennen, contact, rijden, slot, adem en alle klus-spellen zonder gevolgen | als het spel | | 5 | telt niet mee | als het spel |

Opmerking: oefenen van een klus-spel heeft twee keer een aftelling achter elkaar (eerst `practice.js:38`, daarna de 3-2-1 van
`cgCount`, `crimegames.js:286-288`). In de Pixelstad vervangt `stad/stad-police.js:219` het rennen door een eigen versie; die valt
buiten dit rapport.

---

## 2. Invoer

### 2a. Wat er nu is

| Spel | Gebeurtenis | Toets op | Toetsherhaling | Opmerkingen |
|---|---|---|---|---|
| Klus-spellen | `keydown` op document (`crimegames.js:322-326`), `pointerdown` op de overlay (`:327-329`) | `e.key` (cijfers, letters, pijlen), spatie/Enter via `e.code` | genegeerd (`:322`) | uitleg vangt spatie in de capture-fase met `stopPropagation` (`:283-284`) |
| Slot en adem | `keydown` (`lockgame.js:50`, `:83`), `onpointerdown` op knop en podium (`:32`, `:51`) | `e.code` | **niet genegeerd** | spatie vasthouden = tientallen pogingen per seconde, elke misser verhoogt de paniek |
| Rennen | `keydown` (`flee.js:258-263`), `pointerdown/move/up` voor vegen (`:267-271`) | `e.code` | genegeerd behalve Enter | tik zonder veeg wordt pas bij `pointerup` beoordeeld (`:270`): de reactie wacht op het loslaten van de vinger |
| Plankgas | `keydown/keyup` (`carchase.js:99-105`), pointer op knoppen en podium | `e.code` | genegeerd behalve rem | tik in het midden = nitro, ook pas bij `pointerup` (`:113`) |
| Ontsnappen | één `keydown` (`jailbreak.js:65`), per fase een handler (`setKeys`) | `e.code` | genegeerd **behalve spatie** | in fase 2 gooit spatie vasthouden al je stenen weg (`:65` + `:175`); fase 3 sleutels via `click` (`:214`) |
| Carjacken | `keydown` (`jackgames.js:247-251`), `pointerdown` | mix: cijfers en pijlen op `e.key`, letters op `e.code` | genegeerd | |
| Contact maken | `keydown` (`carheist.js:428`) | `e.code` | **niet genegeerd** | pijl vasthouden = reeks missers; elke druk forceert een layout (`void btn.offsetWidth`, `:420`) |
| Arrestatie | `click` op opties, `keydown` voor cijfers (`arrest.js:181-183`) | `+e.key` | niet genegeerd | |
| Politie-verhoor | `click`, `keydown` (`politie.js:191`, `:201`) | `+e.key` | niet genegeerd | |
| Bajeswerk | `keydown` capture (`jailjobs.js:68`), `pointerdown`; bibliotheek `click` (`:204`) | `e.code` | genegeerd | het enige spel dat oordeelt op `performance.now()` op het moment van drukken (`jailjobs.js:63`, `:137`, `:169`) |

Algemeen:

- **300 ms tapvertraging is weg**: `touch-action: manipulation` staat op alles (`style.css:1356-1362`) en de viewport is
  apparaatbreed. `notap.js` voorkomt inzoomen bij dubbel tikken met een **niet-passieve** `touchend` op het hele document
  (`notap.js:7-20`) en roept dan zelf `click()` aan. Spellen met `pointerdown` merken daar niets van; spellen met `click`
  (bibliotheek, sleutels, verhoor, arrestatieopties) krijgen de tweede tik via die omweg.
- `click` in plaats van `pointerdown` (bibliotheek, sleutels, verhoor, startknoppen) reageert pas bij het loslaten van de
  vinger, gemiddeld 60 tot 120 ms later dan de aanraking.
- **Cijfertoetsen op `e.key`** (`crimegames.js:301`, `jackgames.js:248`, `arrest.js:182`, `politie.js:201`): op een AZERTY-toetsenbord
  (Vlaamse spelers) geeft de bovenste rij zonder Shift `&é"'` en reageert "1" dus niet. Het numeriek blok werkt alleen met
  NumLock aan. `e.code` (`Digit1`, `Numpad1`) lost beide op. A/D voor sturen staat bij klus-spellen op `e.key`
  (`crimegames.js:302-303`): op AZERTY ligt de A op de plek van de Q.
- Geen enkel spel zet focus bewust op het speelveld; na Start valt de focus terug op `body` omdat de knop wordt verwijderd
  (`crimegames.js:282`). Dat werkt, omdat alles op `document` luistert, maar een open zijpaneel of invoerveld kan toetsen opslokken.
- Er is geen `blur`/`visibilitychange`-afhandeling behalve in de gang en de sleutels (`jailbreak.js:157`, `:202`) en het bajeswerk
  (`jailjobs.js:69`). Een toets die wordt losgelaten terwijl het venster geen focus heeft, blijft bij de rem in Plankgas "ingedrukt".

### 2b. Waar invoer te laat komt of verloren gaat

1. **Beoordeling op de vorige frame-tijd, niet op het moment van drukken.** In de klus-spellen loopt de speltijd `G.t` alleen
   in de rAF-lus (`crimegames.js:338-339`); `press` rekent met die `G.t` (bijvoorbeeld `crimegames.js:98`, `:152`, `:159`).
   Hetzelfde in carjacken (`jgPress` gebruikt `g.t`, `jackgames.js:97-101`) en slot (`x` uit het vorige frame, `lockgame.js:41`).
   Bij een vertraagd frame is de stand dus 16 tot 100+ ms oud. Alleen fase 1 van het ontsnapspel corrigeert hiervoor
   (`jailbreak.js:95-98`, "het scherm loopt op een telefoon ±50-60 ms achter") en alleen het bajeswerk gebruikt de echte
   drukmoment-tijd.
2. **Geen correctie voor systeemvertraging.** Het spelersmodel `CG_HUM` (`crimegames.js:48`) gaat uit van spreiding rond het
   juiste moment, niet van een vaste vertraging tussen beeld en tik. Op een telefoon is die vertraging (scherm + aanraking +
   frame) 50-120 ms: een speler die precies op het beeld reageert is systematisch "te laat" bij vensters van ±42-100 ms.
3. **Tijdsprong bij trage frames.** `dt` wordt afgekapt op 50 ms (`crimegames.js:338`, `jailbreak.js:62`, `jackgames.js:246`),
   op 100 ms bij het slot (`lockgame.js:52`). Na een haperend frame loopt het spel even langzamer dan de klok; het ritme dat de
   speler aanvoelt klopt dan niet meer. Rennen en Plankgas stappen wel netjes in vaste stukjes van 1/60 s (`flee.js:322-323`,
   `carchase.js:260`) maar tekenen per frame.
4. **Globale timer elke seconde tijdens het spel** (`main.js:64-77`): `tick()` met `save()` (`state.js:78-84`: hele `S` naar JSON
   en synchroon naar `localStorage`), `renderTop()`, `renderNav()`, `renderRail()` (`ui.js:76`, `:277`, `:361`). `setHTML` vergelijkt
   strings maar bouwt ze wel elke seconde op, en roept bij een wijziging `fitText` aan, dat met `getBoundingClientRect` meet
   (`ui.js:87`, `:95-101`). Gemeten bij 4× vertraging: 10 ms als er niets verandert, 19 ms als het wel verandert, plus `tick()`
   2 ms (nieuw account) tot 18 ms (spelstand van 575 kB). Dat is elke seconde een gemist frame, precies wat "hapert" heet.
   Daarbovenop lopen tijdens een spel ook `pages/bajes.js:100` (elke 250 ms), `pages/autos.js:166/196/321`, `pages/famwar.js:73`,
   `pages/feud.js:90`, `pages/hits.js:98`, `pages/witwas.js:76/213` en `arrest.js:306` door; de meeste stoppen pas als ze
   `window.__chase` zien.
5. **Gedwongen layout in de invoerroute**: `void el.offsetWidth` om een animatie te herstarten bij elke misser of druk
   (`crimegames.js:316`, `carheist.js:420`, `jackgames.js:212`, `:242`, `jailbreak.js:104`, `flee.js:286`, `carchase.js:231`,
   `jailjobs.js:65`, `:112`, `:115`), `getBoundingClientRect` in de tekenstap van meekijken (`crimegames2.js:218`) en bij route
   in de invoer (`crimegames.js:329`).
6. **Beoordeling bij loslaten** in Rennen en Plankgas (`flee.js:270`, `carchase.js:113`): een tik die geen veeg is, telt pas bij
   `pointerup`. Gemeten: tik-latentie Rennen mediaan 212 ms tegen 132 ms met toetsen (zie §4).
7. **Toetsherhaling** in slot, contact maken, arrestatie en ontsnapfase 2 (zie tabel): een vastgehouden toets wordt een
   salvo missers of stenen.

---

## 3. Lus en tekenen

| Spel | Lus | Tijdstap | Tekenen | Per frame |
|---|---|---|---|---|
| Klus-spellen | rAF (`crimegames.js:338-342`) | variabel, max 50 ms | SVG in de DOM + HTML | tijdbalk-breedte, 3-12 `querySelector`'s, `setAttribute` op SVG-elementen; bij `dirty` `innerHTML` van knoppen, log of vakjes (`crimegames.js:432`, `:441-445`, `:450`, `crimegames2.js:201-202`, `:213-214`, `:231-238`, `:259-260`, `:323-325`) |
| Slot/adem | rAF (`lockgame.js:52-61`, `:86-90`) | variabel, max 100 ms; tijdslimiet op wandklok | HTML | naald `style.left`, 3 `querySelector`'s; elke pin het hele podium opnieuw via `innerHTML` (`:28-32`) |
| Rennen | rAF + vaste substappen 1/60 s (`flee.js:321-327`) | vast (logica), variabel (beeld) | Canvas 2D op devicePixelRatio tot 2 (`flee-art.js:139-140`) | hele scène opnieuw: lucht, gevels, ramen, obstakels, runner; nieuwe `createRadialGradient` per gloed (`flee-art.js:149`), meerdere `createLinearGradient` per frame (`:110`, `:172`), `globalCompositeOperation='lighter'` (`:150`), 2 schermvullende zwaailichtgloeden (`:481`), regen 80 lijnen, objecten per punt uit `P3()` (`:141`), stringkleuren via `flMix` (`:23`) |
| Plankgas | rAF + substappen 1/60 s (`carchase.js:260`) | idem | Canvas 2D, DPR tot 2 (`carchase.js:90-91`) | idem: nieuwe verlopen voor lucht, weg, elke gevelstrook, elke lantaarn, elke auto (`:126`, `:133`, `:148`, `:164`, `:178`, `:186`), schermvullende vignet (`:208`, elke frame nieuw); HUD met 7× `querySelector` en `textContent` elke frame (`:223-227`); `ctx.font` met `var(--f-head)` is ongeldig in canvas en wordt genegeerd (`:145`) |
| Ontsnappen | één rAF die altijd loopt (`jailbreak.js:62`), fase-lus via `run()` | variabel, max 50 ms | HTML/CSS met custom properties | `style.left`, `setProperty`, `classList.toggle`; fase 2: `transform` op de wereld en `querySelector('#jbLeft')` 2× per frame (`:171`) |
| Carjacken | rAF (`jackgames.js:246`) | variabel, max 50 ms | SVG | ±10 `querySelector`/`querySelectorAll` per frame (`:220-237`) |
| Contact maken | rAF per slot (`carheist.js:415-419`) | wandklok | HTML | alleen de tijdbalk |
| Bajeswerk | rAF (`jailjobs.js:74-78`) | wandklok, `performance.now()` | HTML met `transform` | goed opgezet: oordeel en beeld op dezelfde klok |
| Taakstraf, verhoor, bon | rAF voor tijdbalk | wandklok | HTML | `querySelector` per frame |

Dure CSS:

- **`backdrop-filter: blur(6px)` over het hele scherm** op `.chase-ov` (`style.css:374`) en `.ar-ov` (`arrest.css:2`). Uitgeschakeld voor
  klus-spellen, slot en ontsnappen via `.jb-ov` (`jailbreak.css:2`) en voor rennen/rijden via `.fl-ov` (`crimes.css:4`), maar
  **actief bij carjacken** (`chase-ov jg-ov`, `jackgames.js:200`), **contact maken** (`carheist.js:393`) en de hele arrestatie.
  Op een telefoon moet de browser bij elke verandering de pagina eronder opnieuw vervagen.
- `filter: drop-shadow(...)` met meerdere lagen in het Plankgas-filmpje (`carchase.css:40`), `filter: blur(2px)` (`carchase.css:54`),
  `drop-shadow` op elk wasgoed (`bajes.css:155`), op carjack-lampen (`carjack.css:120`, `:127`).
- Veel oneindige animaties tegelijk in het ontsnapspel (`jailbreak.css:66`, `:73`, `:101`, `:131`, `:140`, `:154`), zwaailicht
  `.siren` (`style.css:142`) boven Rennen en Plankgas, en grote `box-shadow`-gloeden (`jailbreak.css:66`, `crimegames.css:145`).
- SVG-achtergronden van 1600×1440 eenheden buiten de viewBox met `overflow: visible` (`crimegames.js:364-365`): elke wijziging
  aan een attribuut laat de browser het hele SVG-vlak opnieuw schilderen, want SVG-onderdelen krijgen geen eigen laag.

Geheugen per frame: in de klus-spellen weinig (alleen strings bij `dirty`). In de canvasscènes veel: per frame honderden
`{x,y,s}`-objecten uit `P3`, tientallen gradient-objecten, kleurstrings en een gesorteerde array van alle zichtbare dingen
(`flee-art.js:496-501`, `carchase.js:213-218`). Dat geeft regelmatig GC-pauzes bovenop het tekenen.

---

## 4. Metingen

### Hoe

- Script: Playwright met Chromium (headless), telefoonviewport 390×844, `deviceScaleFactor` 3, `isMobile` en `hasTouch` aan,
  geluid uit. Nieuw lokaal testaccount via `POST /api/register`; karaktermaker en rondleiding overgeslagen met `S.charDone`,
  `S.tour='over'`, `save()`.
- CPU-vertraging via CDP `Emulation.setCPUThrottlingRate` met rate 4 (ook 1× ter vergelijking).
- Elk spel gestart via zijn echte functie (`cgPracticeRun`, `lockGame`, `fleeGame`, `carChaseGame`, `jailBreakGame`, `jgPlay`,
  `carHeist`). Om lang genoeg te kunnen meten zijn in de testpagina na de start alleen de foutgrens en tijd opgehoogd (`__cg.m`,
  `__jk.m`, `P.maxMiss`, `P.noiseMiss`); de spelregels zelf niet.
- Invoer via echte, vertrouwde browsergebeurtenissen (`page.keyboard.press`, `page.touchscreen.tap`), 20-25 keer per spel met
  ±330 ms ertussen, ±10 s per spel.
- Gemeten in de pagina:
  - **fps** en frametijden met een eigen `requestAnimationFrame`-teller;
  - **lange taken** (>50 ms) met `PerformanceObserver('longtask')`;
  - **latentie toets → zichtbaar**: per `keydown`/`pointerdown` (luisteraar op `window`, dus na de spelhandlers) de tijd vanaf
    `event.timeStamp` tot net na het eerstvolgende frame (rAF + `MessageChannel`), plus de wachttijd tot de handler (`hdl`);
  - ter controle de **Event Timing API** (`duration` = gebeurtenis tot volgende paint, afgerond op 8 ms).
- Kanttekening: headless Chromium rastert canvas in software. Op een echte telefoon met GPU-canvas zijn de canvasscènes sneller dan
  hier, maar de verhouding tussen de spellen en de afhankelijkheid van de resolutie (zie de DPR-vergelijking) blijft staan.
  De DOM-spellen draaien in headless juist eerder te gunstig (geen echte compositor, geen GPU-geheugendruk).
- Scripts: `/tmp/claude-0/-home-claude/d46faa7c-a7d0-52d2-adad-6f3dcc84633d/scratchpad/mg04/bench.js` en `tick.js`.

### Uitslag bij 4× vertraging, telefoon, DPR 3 (canvas begrensd op 2)

| Spel | fps | frames >50 ms | lange taken (aantal / som / max) | latentie mediaan / p95 / max | wachten op handler mediaan / max |
|---|---|---|---|---|---|
| Klus: grijpen (spatie) | 59,9 | 0 | 0 | 27 / 31 / 31 ms | 5 / 9 ms |
| Klus: overval (1-4) | 60,0 | 0 | 0 | 18 / 19 / 19 ms | 2 / 2 ms |
| Klus: route (pijlen) | 59,5 | 0 | 0 | 18 / 30 / 39 ms | 3 / 11 ms |
| Klus: hacken (tikken) | 59,0 | 1 | 0 | **50 / 74 / 74 ms** | 33 / 39 ms |
| Slot (spatie) | 59,5 | 1 | 1 / 79 / 79 ms | 12 / 27 / 30 ms | 2 / 12 ms |
| **Rennen (toetsen)** | **21,7** | **89** | **108 / 6983 / 147 ms** | **132 / 188 / 260 ms** | 27 / 84 ms |
| **Rennen (tikken)** | **24,0** | **93** | **102 / 7512 / 137 ms** | **212 / 456 / 468 ms** | 119 / 279 ms |
| **Plankgas (toetsen)** | **25,6** | **65** | **79 / 5137 / 160 ms** | **122 / 181 / 233 ms** | 16 / 66 ms |
| Ontsnappen fase 1 (spatie) | 59,8 | 1 | 0 | 17 / 36 / 48 ms | 3 / 10 ms |
| Ontsnappen fase 2 (→ vasthouden) | 59,6 | 0 | 0 | 19 / 25 / 25 ms | 3 / 6 ms |
| Carjacken stoplicht (spatie) | 59,8 | 1 | 0 | 17 / 23 / 26 ms | 3 / 7 ms |
| Contact maken (pijlen) | 60,0 | 0 | 0 | 21 / 26 / 26 ms | 6 / 7 ms |

Event Timing bevestigt het beeld: `duration` mediaan 24-48 ms voor de DOM-spellen, 96-184 ms voor Rennen en Plankgas, met
`inputDelay` tot 394 ms bij tikken in Rennen.

### Vergelijking voor de canvasscènes

| Situatie | Rennen fps / latentie mediaan | Plankgas fps / latentie mediaan | Klus route |
|---|---|---|---|
| 1× (geen vertraging), DPR 2 | 54 / 40 ms | 57 / 31 ms | 60 / 13 ms |
| 4×, DPR 1 | 42 / 69 ms | 48 / 42 ms | 59 / 24 ms |
| 4×, DPR 2 | 22 / 132 ms | 26 / 122 ms | 60 / 18 ms |

De JavaScript-tijd om een frame te beschrijven is laag (eigen meter `ft`: 2,7-4,5 ms Rennen, 0,5-1,9 ms Plankgas). De kosten zitten
dus in het **vullen van pixels**: schermvullende gradients en gloed op dubbele resolutie. Halve resolutie verdubbelt bijna de
framerate.

### De seconde-tik (`main.js:64`), 4×

| | spelstand | `tick()` incl. `save()` | `renderTop/Nav/Rail`, inhoud gewijzigd | idem, ongewijzigd |
|---|---|---|---|---|
| nieuw account | 2 kB | 2,1 ms | 19,2 ms | 9,8 ms |
| opgevulde stand (test) | 575 kB | 17,6 ms | 32,5 ms | 9,5 ms |

Bij een spelstand van honderden kB kost de tik elke seconde 30-50 ms, genoeg voor 2-3 gemiste frames per seconde op een telefoon.

---

## 5. Fouten en zwakke plekken (met bewijs)

### Vastlopen, tijd en tabwissel

1. **Slot en contact maken rekenen met de wandklok.** `lockgame.js:59` (`el=(t-t0)/1000`) en `carheist.js:415` (`p=(t-t0)/dur`):
   wie even een andere app opent (melding, telefoontje) komt terug in een verloren spel. Klus-spellen, carjacken en ontsnappen
   pauzeren in die situatie juist vanzelf (rAF stopt, `dt` afgekapt). Zelfde wandklok bij het verhoor (`politie.js:192`), de
   bon (`:242`), de taakstraf (`arrest.js:272-276`) en de adem-ronde (`lockgame.js:43`, `:86`).
2. **Rennen start vanzelf na 6 s** (`flee.js:318`), ook als de speler net wegkeek of de tab op de achtergrond staat.
3. **Plankgas-filmpje**: de geluidjes op 1,3 s en 1,7 s (`carchase.js:278`) lopen door als je het filmpje overslaat.
4. **Ontsnappen**: de rAF-lus (`jailbreak.js:62`) loopt vanaf het filmpje tot het sluiten door, ook tijdens uitlegschermen; geen
   probleem voor de uitslag, wel onnodig werk. `later()`-timers worden netjes opgeruimd (`:59`, `:268`).
5. **Rem blijft hangen** in Plankgas als de ↓-toets wordt losgelaten buiten het venster: er is geen `blur`-afhandeling
   (`carchase.js:104-105`), anders dan in het ontsnapspel (`jailbreak.js:157`).

### Toetsen

6. Toetsherhaling niet afgevangen in het slot (`lockgame.js:50`), contact maken (`carheist.js:428`), arrestatie
   (`arrest.js:182`) en verhoor (`politie.js:201`); in het ontsnapspel bewust doorgelaten voor spatie (`jailbreak.js:65`), wat in
   fase 2 alle stenen in één keer kost (`:175`, `:153`).
7. Cijfers op `e.key`: werkt niet op AZERTY zonder Shift en niet op het numeriek blok zonder NumLock (`crimegames.js:301`,
   `jackgames.js:248`, `arrest.js:182`, `politie.js:201`).
8. Plankgas: elke pijltoets vóór het einde van het filmpje slaat het filmpje over (`carchase.js:100`), ook ←/→ die de speler al
   als stuurbeweging bedoelt.

### Winbaarheid en balans

9. **Timingvensters te krap voor telefoons**: ±42 ms voor een beginner bij een echte klus, ±56-100 ms in de oefenstand
   (§1a). Met 50-130 ms vaste vertraging op een telefoon (§4) en oordeel op de vorige frame-tijd (§2b) is de kans voor een
   telefoonspeler duidelijk lager dan de kaart belooft, terwijl het model (`crimegames.js:10-12`) zegt dat een gemiddelde speler
   precies die kans haalt.
10. **Contact maken bij zeldzame auto's is praktisch onwinbaar onder het aanbevolen level**: tier 6 heeft 400 ms per pijl
    (`carheist.js:360`), maal `N.time` 0,78 en `relTime` minimaal 0,5 (`carheist.js:382`, `:385`) = ±160 ms per pijl, 7 pijlen
    waarvan 3 rood, 3 sloten, geen fout toegestaan. Dat is sneller dan een mens rode pijlen kan lezen en omkeren, zeker op knoppen.
11. **Overslaan is even goed als spelen.** Overslaan geeft precies de kans van de kaart (`crimegames.js:41-42`), het spel is
    afgesteld zodat een gemiddelde speler dezelfde kans haalt (`crimegames.js:307-308`). Het spel levert alleen +8% buit bij een
    schone klus op. Voor een snelle klikker is spelen dus geen beloning, voor een telefoonspeler (punt 9) een straf. Gevolg: de
    meeste spelers zullen overslaan.
12. **Te makkelijk**: de uitkijk-, keuze- en geheugenspellen hebben 2,5-5 s per antwoord bij hoge P (`check`, `call`, `talk`);
    voor wie de teksten één keer gelezen heeft (vaste zinnen in `CG_CALL`, `crimegames2.js:19-58`, en `CG_MOODS`,
    `crimegames.js:163-175`) zijn ze na een paar keer uit het hoofd te doen.
13. **Het slot kan de tijd opmaken in het adem-spelletje**: de paniek stijgt vanzelf (`lockgame.js:54`) en de tijd loopt door tijdens
    het ademen (`:59`); op zware niveaus gaat een groot deel van de tijd naar een tweede spelletje.

### Geluid en luisteraars

14. Geluid blijft niet hangen: elke toon krijgt een `stop()` (`sfx.js:7-9`, `:17`), alles zit in een vangnet (`sfx.js:102`). Wel maakt
    elke ruis-toon een nieuwe buffer met een `Math.random`-lus op de hoofdthread (`sfx.js:10`, `:15`), ook midden in de invoerroute
    (bijvoorbeeld `SFX.click` bij elke treffer, `crimegames.js:316`).
15. Dubbele luisteraars: niet gevonden. Alle spellen halen hun `keydown` weg bij het einde (`crimegames.js:330`, `lockgame.js:47`,
    `flee.js:294`, `carchase.js:262`, `jailbreak.js:268`, `jackgames.js:257`, `carheist.js:431`). Wel: `pbVerhoor` haalt zijn
    toetsluisteraar alleen weg via de knop "Geld ophalen/Weglopen" (`politie.js:200`); sluit iets anders de overlay, dan blijft hij staan.
16. `cgRegPractice()` wordt twee keer aangeroepen (`crimegames.js:517`, `crimegames2.js:328`); onschuldig, het overschrijft dezelfde sleutels.

### Karakter

17. Alleen het ontsnapspel, het Plankgas-filmpje en het verhoor tonen het eigen karakter met outfit (`dollSvg` met `label:'Jij'`
    gebruikt `karGet()`, `pages/look.js:425-429`). Rennen tekent de outfit maar met vaste huidskleur en standaardhaar
    (`flee-art.js:67`, `flee.js:198-217`), dus niet "jouw" personage. Carjacken toont een generiek poppetje met capuchon
    (`jackgames.js:126-129`), klus-spellen een losse hand of een fietsertje. Dat strijdt met punt 7 van de eigenaar.

---

## 6. Oordeel en voorstel

### 6a. Per minigame

| Spel | Oordeel | Waarom / wat |
|---|---|---|
| Grijpen | Verbeteren | Leuk en direct, maar eigen karakter (hand en lichaam) en oordeel op drukmoment |
| Sluipen | Verbeteren | Goed idee, venster te krap; kegel als canvas, karakter in beeld laten sluipen |
| Kluis | Verbeteren | Sfeervol; venster ruimer en met latentiecorrectie |
| Overval | Houden | Werkt, duidelijk, snel; karakter achter de toonbank toevoegen |
| Gesprek | Verbeteren | Meer en wisselende zinnen, nu snel uit het hoofd te leren |
| Bellen | Houden | Sterkste van de keuzespellen; meer gesprekken per thema |
| Onthouden | Houden | Prima, korte variant toevoegen |
| Nakijken | Houden | Goed; meer velden en varianten |
| Hacken | Verbeteren | Op telefoon 16 kleine knoppen; groter raster en minder tekens bij tikken |
| Meekijken | Houden | Leuk; `getBoundingClientRect` uit de tekenstap halen |
| Alarm | Houden | Duidelijk en eerlijk |
| Route | Verbeteren | Generiek fietsertje vervangen door eigen karakter of eigen voertuig |
| Volgen | Houden | Eenvoudig, werkt |
| Keuren | Houden | Werkt |
| Uitkijken | Houden | Werkt |
| Dealen | Verbeteren | Venster en latentie, zoals kluis |
| Ritme | Verbeteren | Zelfde als bajes-werkplaats maken (die oordeelt goed) |
| Slot + adem | Verbeteren | Spelklok i.p.v. wandklok, toetsherhaling, adem niet laten aftellen van de sloktijd |
| Rennen | Vervangen (techniek), houden (spel) | Spel is goed; tekenwerk naar statische lagen + sprites, halve resolutie, eigen karakter |
| Plankgas | Vervangen (techniek), houden (spel) | Idem; HUD buiten de lus, verlopen vooraf maken |
| Ontsnappen | Houden, opschonen | Beste spel qua opzet en karakter; spatie-herhaling, één lus per fase |
| Carjacken | Verbeteren | Zes leuke varianten; eigen karakter, geen `backdrop-filter`, oordeel op drukmoment |
| Contact maken | Verbeteren | Startknop en uitleg zoals de rest; spelklok; tier 5-6 haalbaar maken; toetsherhaling |
| Taakstraf | Houden | Klein en goed; spelklok |
| Verhoor / bon | Houden | Puzzel, geen actie; spelklok |
| Bajeswerk (4) | Houden | Technisch het best: één klok voor beeld en oordeel. Als voorbeeld nemen |

### 6b. Eén gedeeld minigame-raamwerk

Doel: elk spel is alleen nog **regels + tekening**; invoer, klok, overlay, uitleg, pauze, geluid en karakter zijn één keer gebouwd.
Daarmee verdwijnen lag en invoerproblemen structureel, in plaats van per spel.

**1. Eén overlay en één levenscyclus (`mg-core.js`)**

```
MG.play(spel, opties) → Promise<{ok, miss, hits, why}>
  fasen: uitleg → aftellen → spelen ⇄ pauze → uitslag → sluiten
```

- Bij het openen: `MG.busy = true`. Alle globale timers (`main.js:64`, `bajes.js:100`, de pagina-timers) kijken naar één vlag en
  doen dan **niets behalve de klok bijhouden**: geen `save()`, geen `renderRail`, geen `fitText`. Opslaan gebeurt één keer bij de
  uitslag. Dit haalt de seconde-hapering weg (§4).
- Overlay zonder `backdrop-filter`, met een ondoorzichtige achtergrond; de pagina eronder krijgt `content-visibility: hidden` of
  `inert` zodat de browser hem niet meer opnieuw schildert.

**2. Invoerlaag (`MG.input`)**

- Eén `keydown`/`keyup` op `window` (capture), één `pointerdown`/`pointerup`/`pointercancel` op het speelveld, `passive: false`
  alleen daar, `touch-action: none` op het speelveld.
- Acties in plaats van toetsen: een spel vraagt `MG.on('druk' | 'links' | 'rechts' | 'kies', n)`. Toewijzing op **`e.code`**
  (`Space`, `Enter`, `Digit1`-`Digit9`, `Numpad1`-`Numpad9`, `ArrowLeft`, `KeyA`/`KeyQ`), dus onafhankelijk van QWERTY/AZERTY en NumLock.
- Toetsherhaling standaard genegeerd; per actie aan te zetten voor "vasthouden".
- **Elke gebeurtenis krijgt een speltijd mee**: `t = spelklok(e.timeStamp)`, niet de tijd van het volgende frame. Het spel beoordeelt
  daarop. Plus een instelbare **latentiecorrectie** per apparaat (standaard 40 ms toets, 70 ms aanraking; te kalibreren met een
  korte tik-test in de instellingen), zoals `jailbreak.js:95-98` nu al half doet.
- Tikken reageren op `pointerdown` (nooit `click`, nooit `pointerup`); vegen wordt herkend in `pointermove` maar een tik telt meteen.
- Bij `blur`, `visibilitychange` en `pagehide`: alle vastgehouden acties loslaten en pauzeren.
- `notap.js` blijft voor de rest van de site, maar het speelveld is uitgezonderd.

**3. Vaste spellus (`MG.loop`)**

- Logica in vaste stappen van 1/120 s (accumulator), maximaal 0,25 s inhalen; tekenen één keer per rAF met interpolatie.
- Eén spelklok die alleen loopt in de fase "spelen" en stopt bij pauze, tabwissel en uitleg. Geen wandklok meer in slot, contact
  maken, verhoor of taakstraf.
- Invoer wordt in de wachtrij gezet met zijn speltijd en in de eerstvolgende logicastap op dat moment afgespeeld. Zo maakt een
  trage frame het oordeel niet anders.
- Geen `dt`-afkapping die de speltijd vertraagt: wordt een frame overgeslagen, dan loopt de logica gewoon in en tekent het
  volgende frame de juiste stand.

**4. Tekenen**

- **Canvas voor alles wat beweegt**, DOM alleen voor knoppen en teksten die niet elk frame veranderen.
- Canvasresolutie: `min(devicePixelRatio, 1,5)` op telefoons, met een automatische stap omlaag naar 1 als het gemiddelde frame
  boven 14 ms komt.
- Lagen: een **statische achtergrondlaag** (één keer getekend naar een offscreen canvas of `ImageBitmap`), een dynamische laag
  voor wat beweegt, en een HUD in DOM die alleen bij een verandering wordt aangepast.
- Geen `createRadialGradient` per frame: gloed, vignet en zwaailicht als vooraf gemaakte sprites (`drawImage` met `globalAlpha`).
  Geen schermvullende `lighter`-vlakken; zwaailicht als smalle rand.
- Geen objecten per punt per frame (`P3` schrijft in een vooraf gemaakte buffer). Kleuren vooraf als strings klaarzetten.
- CSS: geen `filter`/`backdrop-filter` op of onder het speelveld; animaties alleen met `transform` en `opacity`; geen
  `void offsetWidth`-truc (gebruik `el.animate()` of een nieuwe klasse in het volgende frame).

**5. Zelfde karakterweergave overal (`MG.avatar`)**

- Eén functie die van het eigen karakter (`karGet()`, huid, haar, gezicht) en de outfit (`fitS().wear`, `outfitLook()`) een
  **spriteblad** maakt: voor, achter, zij, lopen (4-6 standen), springen, bukken, hand. Gemaakt uit de bestaande `dollSvg` en
  `flDrawRunner`, één keer gerasterd naar een `ImageBitmap` bij het openen van een spel en opnieuw bij een andere outfit.
- Elk spel dat de speler toont, tekent die sprites: grijphand en mouw in de outfitkleur, sluiper, fietser/chauffeur bij route,
  de dief bij carjacken, de renner, de klimmer. Dezelfde sprites zijn bruikbaar in de Pixelstad.
- Verhoudingen vast in meters (persoon 1,8 m, auto 4,4 × 1,5 m), zodat een personage nooit groter is dan een auto (punt 14 van de eigenaar).

**6. Moeilijkheid en eerlijkheid**

- Model van de gemiddelde speler aanvullen met een vaste vertraging per invoersoort, en vensters nooit krapper dan ±70 ms op
  telefoon (±50 ms met toetsenbord).
- Een gewonnen spel geeft altijd meer dan overslaan (bijvoorbeeld +5 tot +15 procentpunt kans of meer buit), anders is spelen
  zinloos (§5 punt 11).
- Per spel een "telefoonmodus" (grotere knoppen, minder keuzes tegelijk) in plaats van één opmaak voor beide.

**7. Meetbaar maken**

- `MG.stats`: fps, slechtste frame, lange taken en tijd van invoer tot beeld per spel, opvraagbaar in de testpagina (zoals nu `ov._fl`).
- Het meetscript uit §4 als vaste test: elk spel moet bij 4× vertraging en telefoonviewport ≥55 fps halen en een mediane
  latentie onder 50 ms hebben.

Volgorde voorstel: (1) `MG.busy` en de globale timers stilzetten, (2) invoerlaag met `e.code` en speltijd per gebeurtenis,
(3) Rennen en Plankgas naar lagen + sprites + lagere resolutie, (4) avatar-sprites, (5) de DOM-spellen één voor één in het
raamwerk zetten, te beginnen met slot, contact maken en carjacken (wandklok, toetsherhaling, `backdrop-filter`).
