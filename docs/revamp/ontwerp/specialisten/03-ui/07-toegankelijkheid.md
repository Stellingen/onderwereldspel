# 03-ui / 07 Toegankelijkheid (WCAG 2.2 AA in een browserspel)

Specialist toegankelijkheid voor het klikspel (`/game`), de vensters en minigames, en het betaalde deel (lidmaatschap).
Gelezen: BRIEF, 00-koers, inventaris 01 en 04, 01-spel-economie, 02-techniek §4 en §10, `public/game.html`, `public/js/ui.js`,
`state.js`, `main.js`, `arrest.js`, `crimegames.js`, en het prototype `ontwerp/proto/` (03-ui-ux.md staat er nog niet).
Eisen hebben een nummer (T-01 …) zodat bouwers en testers ernaar kunnen verwijzen.

## 1. Wat de beste praktijk is

1. **WCAG 2.2 AA is de lat, ook juridisch.** De ACM toetst webdiensten waarmee consumenten online een contract sluiten (abonnementssites expliciet genoemd) sinds 28 juni 2025 aan WCAG 2.1 AA en noemt 2.2 AA als de norm vanaf 2026. Er moet een toegankelijkheidsverklaring op de site staan. Micro-ondernemingen (minder dan 10 medewerkers en hooguit € 2 mln. omzet) zijn vrijgesteld. Bronnen: [ACM, toegankelijkheid e-commercediensten](https://www.acm.nl/en/accessibility/accessibility-e-commerce-services-and-electronic-communications-services), [Ondernemersplein, EAA-regels](https://business.gov.nl/regulation/rules-for-accessibility-eaa), [Taylor Wessing, EAA voor e-commerce](https://www.taylorwessing.com/en/insights-and-events/insights/2025/09/european-accessibility-act-requirements-for-e-commerce-services).
2. **Nieuw in 2.2 en hier van belang**: 2.4.11 focus niet verborgen (vaste HUD en tabbalk!), 2.5.7 slepen heeft een alternatief, 2.5.8 raakdoel minstens 24×24 px, 3.2.6 hulp op een vaste plek, 3.3.7 niets twee keer invullen, 3.3.8 inloggen zonder puzzel of geheugentest. [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [Understanding 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [Understanding 2.4.11](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html).
3. **Spellen hebben eigen richtlijnen bovenop WCAG.** Tijdsdruk in de kern van een spel valt onder de uitzondering "essentieel" van 2.2.1, maar de spelrichtlijnen vragen dan een alternatief: overslaan, langzamer, ruimere vensters. Tijdslimieten buiten de kern (meldingen, uitleg, wachtschermen) moeten verlengbaar tot 10× of uit te zetten zijn. [Game Accessibility Guidelines, precieze timing](https://gameaccessibilityguidelines.com/do-not-make-precise-timing-essential-to-gameplay-offer-alternatives-actions-that-can-be-carried-out-while-paused-or-a-skip-mechanism/), [Xbox XAG 116 Time limits](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/116), [Xbox XAG 107 Input](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/107), [XAG 108 moeilijkheid](https://learn.microsoft.com/vi-vn/gaming/accessibility/xbox-accessibility-guidelines/108).
4. **Vensters**: het native `<dialog>` met `showModal()` geeft gratis top-layer, `inert` op de rest en Escape. Focus gaat naar het eerste zinnige element en bij sluiten terug naar de opener. [WAI-ARIA APG, Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).
5. **Meldingen**: één live-regio die al bij het laden in de DOM staat (`role="status"`), geen knoppen in een toast, `alert` alleen voor wat echt onderbreekt, en een blijvend overzicht zodat een verdwenen toast niet de enige bron is. [Adrian Roselli, Defining toast messages](https://adrianroselli.com/2020/01/defining-toast-messages.html), [Sara Soueidan, ARIA live regions deel 1](https://sarasoueidan.com/blog/accessible-notifications-with-aria-live-regions-part-1/), [Scott O'Hara, A toast to a11y toasts](https://www.scottohara.me/blog/2019/07/08/a-toast-to-a11y-toasts.html).
6. **Focus zichtbaar, ook in contrastmodus**: een tweekleurige ring (W3C-techniek [C40](https://www.w3.org/WAI/WCAG21/Techniques/css/C40)) en altijd een `outline` (transparant mag), want `box-shadow` verdwijnt in Windows-contrastthema's. [Piccalilli, transparante outlines](https://www.piccalil.li/blog/use-transparent-borders-and-outlines-to-assist-with-high-contrast-mode).
7. **Testen**: automatische controles vangen hooguit een derde; de rest is handwerk met schermlezer en toetsenbord. Playwright kan zonder extra pakket de toegankelijkheidsboom vastleggen met `locator.ariaSnapshot()` (1.63 staat klaar). [Playwright, ARIA snapshots](https://playwright.dev/docs/aria-snapshots).

## 2. Toets: wat goed is en wat niet

**Goed**
- `game.html`: `lang="nl"`, toasts in `aria-live="polite"`, rail heeft `aria-label`. Geen zoomblokkade in `/game` (wel in `stad.html:5` en `verhaal.html:5`: `user-scalable=no`, buiten mijn gebied maar fout voor 1.4.4).
- `ui.js`: menu-blad zet focus en sluit op Escape (`:214-218`), echte `<button>`s met `aria-expanded` en `aria-pressed` (`:294-296`, `:342-346`), iconen `aria-hidden`. Roulette heeft schermlezerteksten (inventaris 03).
- Prototype: tokens met `--raak:44px`, `--focus` als tweekleurige ring, `data-tekst="groot"`, `data-beweging="weinig"` plus `prefers-reduced-motion`, `--lijn-invoer` bewust op 3:1, `--tekst-3` met gebruiksregel, `.vh`-klasse, `aria-current="page"` in de navigatie, `role="radiogroup"` voor "Speel het / Snel doen". Sterk vertrekpunt.
- 02-techniek §4.2: invoer op `e.code` (AZERTY en NumLock werken), pauze bij `blur`, `inert` op de pagina tijdens een spel.

**Fout of zwak** (met plek)

| # | Waar | Probleem | WCAG |
|---|---|---|---|
| 1 | `main.js:64`, `main.js:3`, `ui.js:87` | Elke seconde `innerHTML` van topbalk, nav en rail: een knop met focus wordt vervangen, focus valt naar `body`, schermlezer begint opnieuw | 2.4.3, 2.4.7 |
| 2 | `state.js:306-309` | `showModal`: focus gaat niet naar het venster, geen Escape, achtergrond niet inert, geen `aria-describedby`, focus keert niet terug | 2.4.3, 4.1.2 |
| 3 | `state.js:361-365` | Toast weg na 3,2 s, niet in te stellen; fouten en arrestaties even beleefd als "+€ 40" | 2.2.1, 4.1.3 |
| 4 | `arrest.js:306` | Politiecontrole opent willekeurig een venster, ook als je net iets typt of leest | 3.2.1 (geen fout, wel hinder) |
| 5 | `crimegames.js:278` | "Overslaan" alleen vóór de start; tijdens het spel geen pauze en geen uitweg | spelrichtlijn, 2.2.1 |
| 6 | 01-spel-economie §0 punt 5 | Overslaan kost altijd −6 punten en ×0,80, en dagdoelen eisen "Goed" of "Perfect": wie niet snel kan reageren zit vast | spelrichtlijn |
| 7 | `style.css:5` | `--faint:#565b64` op `--bg`: 2,92:1, op panel 2,75:1 | 1.4.3 |
| 8 | `ui.js:294-296`, `:349` | Uitleg alleen in `title=`: onbereikbaar met aanraken en toetsenbord | 1.3.1, 1.4.13 |
| 9 | proto `tokens.css` dag | Focusring `--messing-licht` op dag-achtergrond 1,38:1, onzichtbaar | 2.4.7, 1.4.11 |
| 10 | proto `componenten.css:16-17` | `:focus{outline:none}` en focus alleen als `box-shadow`: weg in Windows-contrastthema | 2.4.7 |
| 11 | proto `proto.js` vensters | `.focus()` op een `<section>` zonder `tabindex` doet niets; geen focusval, geen terugkeer | 2.4.3 |
| 12 | proto tabs (`misdaden.html:11`, `bank.html:11`) | Links met `role="tab"` die naar een andere pagina gaan: geen pijltoetsen, geen `aria-controls` | 4.1.2 |
| 13 | proto `proto.js` HUD | `aria-label="Contant geld"` overschrijft de zichtbare "€ 12.450"; spraakbediening vindt hem niet | 2.5.3 |
| 14 | proto stipjes, `casino.html:38-41` | `aria-label` op een `<span>` zonder rol wordt niet voorgelezen | 1.1.1 |
| 15 | proto `misdaden.html` | 28 inline iconen zonder `aria-hidden`; `aria-disabled` op een link die wel klikbaar blijft (`casino.html:61`) | 1.1.1, 4.1.2 |
| 16 | proto `--tekst-3` op `--vlak-3` 3,88:1, `--gezocht` op `--vlak-3` 3,93:1 | Te laag voor kleine tekst in geselecteerde rijen | 1.4.3 |
| 17 | proto HUD 60 + doelstrook 44 + tabbalk 64 px, alles vast | Bij 200% zoom op een laptop (640×360 css-px) bedekt dat bijna de helft; focus verdwijnt eronder | 1.4.10, 2.4.11 |
| 18 | `flee-art.js:481`, `.siren` in `game.html` | Schermvullende rode zwaailichtgloed: knipperfrequentie niet begrensd | 2.3.1 |
| 19 | inventaris 04 §2a | Vegen in Rennen zonder knop-alternatief; slepen bij sleutels | 2.5.1, 2.5.7 |

Gemeten contrast (eigen rekenscript, formule WCAG): `--tekst-3` op `--bg` 5,68, op `--vlak` 5,09, op `--vlak-2` 4,51;
`--tekst-2` op `--vlak` 7,97; focus nacht 12,55; `--op-messing` op `--messing` 9,9; dag `--tekst-3` 5,08,
dag `--messing-tekst` 6,12; dag `--messing-diep` op `--bg` 4,81. Oude `--mute` op `--bg` 6,13 (goed).

## 3. Eisen per onderdeel

**Schil (HUD, zijbalk, tabbalk, routes)**
- T-01 Eerste tabstop: link "Naar de inhoud" (zichtbaar bij focus) naar `<main id="inhoud" tabindex="-1">`.
- T-02 Bij elke routewissel: `document.title = "<Pagina> · Onderwereld"`, focus naar de `<h1>` (met `tabindex="-1"`), scroll naar boven. Eén `<h1>` per pagina, koppen zonder sprongen.
- T-03 Navigatie is `<nav>` met links en `aria-current="page"`. Subpagina's die een eigen adres hebben zijn géén tabs. Echte tabs (inhoud wisselt op dezelfde plek) volgen het APG-patroon: `tablist`/`tab`/`tabpanel`, `aria-controls`, pijltoetsen, Home/End, alleen het actieve tabje in de tabvolgorde.
- T-04 Niets met focus wordt vervangen. De schil werkt tekstknopen bij (`textContent`), nooit `innerHTML` van een container waarin focus kan staan. Testbaar (zie 5, A8).
- T-05 Toegankelijke naam begint met de zichtbare tekst (2.5.3). HUD-geld: zichtbaar "€ 12.450", verborgen voorvoegsel `<span class="vh">Contant geld: </span>`. Geen `aria-label` dat zichtbare tekst vervangt.
- T-06 Statusstippen en badges krijgen verborgen tekst (`<span class="vh">, 3 nieuw</span>`), geen `aria-label` op `<span>`.
- T-07 Iconen: de icoonfunctie zet altijd `aria-hidden="true" focusable="false"`. Een knop met alleen een icoon krijgt `aria-label` (bijvoorbeeld "Sluiten", "Meldingen").
- T-08 `scroll-padding-top: calc(var(--hud-h) + 8px)` en `scroll-padding-bottom: calc(var(--tabbalk-h) + 8px)` op `html`, zodat focus nooit onder een vaste balk valt (2.4.11). Meldingen liggen nooit over de knop die focus heeft.
- T-09 Lage schermen: bij `(max-height: 500px)` scrollt de HUD mee, verdwijnt de doelstrook naar de pagina, en blijft alleen de tabbalk (56 px) vast. Samen nooit meer dan 25% van de hoogte vast.
- T-10 Hulp ("Hulp en contact") staat op elke pagina op dezelfde plek: onderaan het Jij-menu en in de zijbalkvoet (3.2.6).

**Knoppen, lijsten, formulieren**
- T-11 Alles wat iets doet is `<button>` of `<a href>`. Geen `onclick` op `div`/`span`/`li` (nu 4 gevallen in `public/js`).
- T-12 Raakdoelen: minstens 44×44 px voor alles in HUD, tabbalk, vensters en minigames; minstens 24×24 px met ruimte eromheen voor kleine knoppen in dichte tabellen. `.knop--klein` (36 px) alleen op desktop of met 8 px vrije rand.
- T-13 Uitgeschakelde acties: echte `disabled` op knoppen, met de reden als zichtbare tekst ernaast ("Te moe: 8 energie nodig"). Een vergrendelde klus is een rij met tekst, geen nepknop.
- T-14 Geen informatie alleen in kleur: wit/zwart geld krijgt het woord of icoon met naam, kans krijgt een woord ("hoog"), zeldzaamheid de naam ("Episch"), gezocht de sterren plus "2 van 5".
- T-15 Geen uitleg alleen in `title=`. Gebruik een knop "?" die een `toggletip` opent (tekst in `role="status"`), sluitbaar met Escape, die blijft staan als je eroverheen beweegt (1.4.13).
- T-16 Invoer: zichtbaar `<label>`, foutmelding in tekst onder het veld met `aria-describedby` en `aria-invalid`, focus naar het eerste foute veld. Bedragen: `inputmode="decimal"`, knoppen "Alles" en "Helft" als alternatief.
- T-17 Grafieken (bank, beurs): tekening `aria-hidden`, ernaast een zin ("Koers € 1.240, vandaag +3,2%, week −1,1%") en een knop "Toon als tabel". Lange tabellen: `<table>` met `<th scope>`, horizontaal scrollen alleen binnen de tabel.

**Vensters en bladen**
- T-18 Eén component `OW.venster` op basis van `<dialog>` + `showModal()`. Titel via `aria-labelledby`, korte uitleg via `aria-describedby`. Focus bij openen: bij een vraag met risico op de veilige knop ("Nee"), anders op de titel.
- T-19 Escape sluit (behalve in een lopende arrestatie: daar wordt Escape "kies later" als dat mag), focus terug naar de opener; is die verdwenen, dan naar de `<h1>`.
- T-20 Spelgebeurtenissen (politiecontrole, arrestatie) openen nooit terwijl een invoerveld focus heeft, een ander venster open is of `MG.bezig` waar is: ze wachten in een rij. `role="alertdialog"` alleen hiervoor.
- T-21 Bladen op telefoon (klusdetail, postvak): zelfde gedrag als een venster; vegen om te sluiten heeft een sluitknop als alternatief (2.5.7).

**Meldingen, timers en live-regio's**
- T-22 In `game.html` staan vanaf het laden twee lege, visueel verborgen regio's: `#sr-status` (`role="status"`) en `#sr-alarm` (`role="alert"`). Alle aankondigingen gaan via `OW.zeg(tekst, {alarm})`, met 150 ms vertraging en ontdubbeling. De zichtbare toasts zelf zijn geen live-regio (dan hoor je niets dubbel).
- T-23 Alarm alleen voor: opgepakt, gezocht-niveau omhoog, betaling mislukt, verbinding weg. Al het andere is status.
- T-24 Toasts: minstens 6 s, plus 1 s per 20 woorden; pauzeren bij hover en focus; sluitknop van 44 px. Instelling "Meldingen blijven staan: 6 s / 15 s / tot ik ze sluit". Alles komt ook in het Postvak (blijvend, `role="region"`, `aria-label="Meldingen"`). Geen knoppen in een toast: wie moet kiezen krijgt een venster.
- T-25 Aflopende timers (wachttijden, energie, gezocht) worden nooit per seconde voorgelezen: geen live-regio op de klok. Zichtbaar "nog 1:42", in de naam van de knop de eindtijd ("Kan weer om 14:32"). Als iets klaar is: één statusregel ("Fietsen jatten kan weer"), te bundelen tot hooguit één per 30 s, uit te zetten in Instellingen.
- T-26 Timers buiten het spel zelf (piketadvocaat `arrest.js:205-211`, aanbiedingen, inlogsessie) zijn wachttijden en geen tijdslimieten: er gaat niets verloren als je te laat bent. Is dat wel zo, dan waarschuwing met 20 s om te verlengen.

**Minigames** (raamwerk `MG`, 02-techniek §4)
- T-27 Uitlegscherm: "Start" en "Overslaan" bij elk spel, ook bij de spellen waar dat nu niet kan. Uitleg blijft staan tot je start (geen automatische start). Bedieningstekst toont toetsen én tikken.
- T-28 Tijdens het spel altijd zichtbaar: "Pauze" (44 px, Escape en P) en in het pauzescherm "Verder", "Opnieuw uitleg", "Overslaan" en "Stoppen". Overslaan tijdens het spel geeft hetzelfde als vooraf overslaan (geen voordeel uit eerst proberen).
- T-29 Pauze bevriest alles (raamwerk doet dit al bij `blur`). Na de pauze aftellen 3-2-1.
- T-30 Spatie/Enter met focus op een knop in de spelbalk activeert alleen die knop, niet ook een spelactie: de invoerlaag negeert toetsen als `e.target` een knop of veld is.
- T-31 Letter- en cijfertoetsen werken alleen terwijl het spel open is (2.1.4 uitzondering "alleen bij focus"). Geen sneltoetsen met één letter in de schil, of een instelling om ze uit te zetten.
- T-32 Elke veeg- of sleepbeweging heeft knoppen op het scherm (Rennen: links, rechts, springen, bukken; sleutels: tikken om te kiezen, tikken om te plaatsen). Vasthouden heeft een instelling "Tikken in plaats van vasthouden".
- T-33 Instelling **Ruime timing** (zie beslispunt 1): tempo ×0,75, beoordelingsvensters ×1,5, spellen zonder tijd als kern (onthouden, nakijken, slot) zonder klok. Ook de tiktest van 02-techniek §4.2 hoort in deze groep.
- T-34 Uitslag is tekst in een `role="status"` ("Goed, 68% kans, buit € 120") en blijft staan tot je doorklikt. Score en voortgang tijdens het spel worden niet voorgelezen; aan het begin één zin met het doel.
- T-35 Knipperen: geen enkel vlak flitst vaker dan 3× per seconde; zwaailicht en sirene hooguit 2 Hz, rood vlak kleiner dan 25% van het speelveld. Met minder beweging: vaste kleur in plaats van flitsen, geen schudden van het beeld.
- T-36 Canvas en SVG-speelveld: `role="img"` met `aria-label` die de opdracht noemt; het speelveld zelf is geen tabstop, de spelbalk wel. Geen beeldvullende overlay zonder sluit- of pauzeknop.

**Casino**
- T-37 Uitslag pas aankondigen na de animatie (sluit aan bij `log(…, delay)`), als één zin ("Rood 14. Je wint € 300"). Kaarten als tekst ("Harten tien"). Rollen van een slot: aantal winnende lijnen en bedrag, niet elk symbool.
- T-38 "Snel draaien" en "zonder animatie" in Instellingen. Automatisch spelen altijd te stoppen met één knop en Escape.
- T-39 Crashspel: het moment van uitbetalen is de kern (essentieel); daarnaast een vooraf in te stellen "automatisch uitbetalen bij ×2,0" zodat het spel zonder reactiesnelheid te spelen is.

**Karaktermaker**
- T-40 Keuzes uit stalen zijn `radiogroup` met namen ("Huidtint 4 van 8, middenbruin"), pijltoetsen binnen de groep. Schuifjes zijn `<input type="range">` met `aria-valuetext`. Geen slepen nodig om het personage te draaien: knoppen.
- T-41 Voorbeeld is `role="img"` met een zin die bijwerkt na een pauze van 600 ms ("Kort zwart haar, baard, leren jas").

**Lidmaatschap, account en betalen** (EAA-gebied)
- T-42 Vergelijking als echte `<table>` met `<caption>`, kolomkoppen en "ja/nee" in tekst (niet alleen vinkjes). Prijzen voluit: "€ 4,99 per maand".
- T-43 Inloggen en registreren: `autocomplete="username"`, `current-password`/`new-password`, plakken toegestaan, geen puzzel-captcha (3.3.8). Wachtwoord tonen-knop.
- T-44 Afrekenen: geen tijdslimiet op de pagina zelf; gegevens die we al hebben niet opnieuw vragen (3.3.7); fouten in tekst; bevestiging als pagina met kop, niet alleen een toast. Opzeggen even makkelijk te vinden als afsluiten, op "Jij > Lidmaatschap", met toetsenbord en schermlezer te doen.
- T-45 Toegankelijkheidsverklaring op `/toegankelijkheid` (link in de voet van elke publieke pagina en in Jij > Hulp): welke norm, wat nog niet werkt, contactadres, datum van de laatste toets.

**Instellingen > Toegankelijkheid** (één scherm, alles per account opgeslagen, en vóór het inloggen te kiezen)
- T-46 Tekstgrootte (normaal, groot, groter), thema (nacht, dag), minder beweging, ruime timing, tikken in plaats van vasthouden, meldingsduur, aankondigingen van klaar-timers aan/uit, geluid en trillen apart.
- T-47 Lettergrootte-tokens in `rem` (16 px = 1 rem) zodat ook de lettergrootte van browser of Android meeschaalt. Geen vaste hoogte op iets met tekst (1.4.12): `min-height`, nooit `height`.

## 4. Testlijst (handmatig, vóór de lancering helemaal, daarna de rooktaken per release)

Opstellingen: NVDA + Chrome (Windows), VoiceOver + Safari (iPhone), TalkBack + Chrome (Android), alleen toetsenbord
(Windows, AZERTY-indeling erbij), Chrome 200% en 400% zoom op 1280×720, iPhone met grootste tekst, Windows
contrastthema "Woestijn" en "Nachthemel", minder beweging aan, Chrome kleurenblindheid-simulatie (protanopie, deuteranopie).

| Taak | Wat je controleert |
|---|---|
| Registreren, karakter maken, eerste klus | Elke stap met alleen toetsen en met VoiceOver te doen; personagekeuzes worden voorgelezen; foutmelding bij een bezette naam wordt gehoord |
| Klus met spel en snel doen | Uitleg leesbaar, Start en Overslaan bereikbaar, Escape pauzeert, uitslag wordt voorgelezen, focus gaat terug naar de klus |
| Elke minigame met Ruime timing | Haalbaar met reactietijd van 600 ms (eigen proef: bewust laat drukken); nergens vasthouden of vegen verplicht |
| Arrestatie en politiecontrole | Venster krijgt focus, achtergrond onbereikbaar, wachttijd wordt niet elke seconde voorgelezen, focus keert terug |
| Casino: roulette, slot, blackjack | Uitslag na de animatie gehoord, snel draaien werkt, autospin stopt met Escape |
| Bank: storten, beleggen, grafiek | Bedrag invoeren met fouten, grafiek als zin en tabel |
| Lidmaatschap kopen en opzeggen | Hele pad met NVDA en met 200% zoom; geen tijdsdruk; bevestigingspagina |
| Meldingen | Toast blijft bij hover, Postvak bevat alles, alarm alleen bij opgepakt |
| Op elke pagina | Tab door alles: focus altijd zichtbaar en nooit onder HUD of tabbalk; titel en `<h1>` kloppen; 320 px breed zonder zijwaarts scrollen |
| Contrastthema | Focus, knoppen, schakelaars en meters blijven zichtbaar |

## 5. Automatisch in Playwright (`tests/speel/toegang.test.js` en `tests/eenheid/`)

Zonder nieuwe afhankelijkheid, met `require('playwright')` en `node:test`, per pagina uit `tests/speel/paginas.json`,
op telefoon (390×844) en computer (1280×800). Eén browser tegelijk.

| # | Controle | Hoe |
|---|---|---|
| A1 | Elk bedieningselement heeft een naam | `page.locator('body').ariaSnapshot()`; faal op regels als `- button` of `- link` zonder naam tussen aanhalingstekens |
| A2 | Rollen kloppen op vaste plekken | `ariaSnapshot()` van HUD, tabbalk en klusdetail vergelijken met een opgeslagen versie (`tests/speel/aria/*.yml`) |
| A3 | Raakdoelen | Alle `button, a[href], input, [role=button], [role=tab], [role=radio], [role=switch]`: `getBoundingClientRect()` ≥ 24×24, in HUD, tabbalk, `.knop`, dialogen en `.mg-*` ≥ 44×44; links midden in lopende tekst uitgezonderd |
| A4 | Toetsenbordronde | 80× Tab: elk element in beeld na focus, `document.elementFromPoint` op het midden geeft het element zelf of een kind (niet verstopt, 2.4.11), en het komt terug bij het begin (geen val) |
| A5 | Focus zichtbaar | Bij elke stap uit A4: `getComputedStyle(el).outlineStyle !== 'none'` of `boxShadow !== 'none'`; met `emulateMedia({forcedColors:'active'})` moet `outlineStyle` niet `none` zijn |
| A6 | Vensters | Elk venster openen via `data-test-open`: focus ligt erin, 20× Tab blijft erin, `dialog:modal` matcht, Escape sluit, `document.activeElement` is weer de opener |
| A7 | Live-regio | `#sr-status[role=status]` en `#sr-alarm[role=alert]` bestaan bij het laden en zijn niet `display:none`; na "Snel doen" bevat `#sr-status` binnen 2 s de uitslag; precies één `role=alert` op de pagina |
| A8 | Focus blijft staan | Focus op energieknop in de HUD, `page.clock.runFor(5000)`, element is nog `isConnected` en nog `activeElement` |
| A9 | Herschikken | Viewport 320×640: `scrollWidth ≤ 320`; viewport 640×360: vaste elementen (`position: fixed/sticky`) samen ≤ 25% hoogte |
| A10 | Tekstruimte | CSS van 1.4.12 injecteren (regelhoogte 1,5, letterafstand 0,12em, woordafstand 0,16em, alineaafstand 2em): geen tekstelement met `overflow:hidden` en `scrollHeight > clientHeight + 1` |
| A11 | Groot en dag | A3, A9, A10 opnieuw met `data-tekst="groter"` en `data-thema="dag"` |
| A12 | Route | Na elke navigatie: `document.title` verandert, één `<h1>`, focus op `<h1>`, `html[lang=nl]` |
| A13 | Minder beweging | `emulateMedia({reducedMotion:'reduce'})`: `document.getAnimations()` heeft geen oneindige animatie langer dan 0 ms buiten het speelveld |
| A14 | Minigame met toetsen | Per spel: Tab naar Start, Enter; invoer met `keyboard.down` op `code` (ook `Digit1` met `key '&'` voor AZERTY); Escape geeft pauzescherm; Overslaan bereikbaar met Tab; spatie op focus-knop geeft geen spelactie |
| A15 | Minigame zonder vegen | Speeltest Rennen en sleutels alleen met `click` op de knoppen op het scherm haalt de finish |
| A16 | Knipperen | Rennen 5 s opnemen met `page.screenshot` per 50 ms (klein, 160 px breed): gemiddelde helderheid van het rode kanaal wisselt niet vaker dan 3× per seconde |

In `tests/eenheid/` (zonder browser, elke `npm test`):
- **Contrast van tokens**: `tokens.css` inlezen voor nacht en dag, en een vaste lijst paren toetsen: tekst op elk vlak ≥ 4,5 (grote koppen ≥ 3), `--tekst-3` alleen op `--bg`, `--vlak`, `--vlak-2`; randen van invoer en focusring ≥ 3. Faalt nu al op de dag-focusring (1,38).
- **Verboden patronen** in de bron (aanvulling op 02-techniek §10): `user-scalable=no`, `maximum-scale`, `tabindex="[1-9]`, `outline:none` of `outline:0` zonder `:focus-visible`-regel in hetzelfde blok, `onclick` op `div|span|li|i`, `<svg class="ico"` zonder `aria-hidden`, `aria-label` op `span`/`div` zonder `role`, `title=` als enige tekst van een knop, `role="tab"` op een `<a href>` naar een andere pagina.

## 6. Wat eruit kan en wat moet blijven

- **Eruit**: `showModal`/`closeModal` in `state.js` en de losse overlays van arrestatie, verhoor en installatie (alles wordt `OW.venster`); uitleg in `title=`; de toast als enige bron van een uitslag; `role="tab"` op paginalinks; `:focus{outline:none}` in het prototype; het per-seconde hertekenen; `--faint` als tekstkleur.
- **Blijven**: tokens van het prototype (met de reparaties hieronder), `data-tekst` en `data-beweging`, `--raak:44px`, de tweekleurige focusring, de schermlezerteksten van roulette, het menu-blad met Escape, `e.code`-invoer en pauze bij `blur`, "Snel doen" als volwaardige keuze naast "Speel het".
- **Repareren in de tokens**: `--focus-kleur` apart (nacht `#F6D27A`, dag `#13212A`, 14:1) en `:focus-visible{outline:2px solid transparent;outline-offset:2px;box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--focus-kleur)}`; in `@media (forced-colors:active)` `outline-color:Highlight`. Regel: `--tekst-3` en `--gezocht` als kleine tekst niet op `--vlak-3`. Lettermaten naar `rem`.

## 7. Vijf beslispunten voor de hoofdontwerper

1. **Ruime timing en de prijs van overslaan.** Advies: een instelling "Ruime timing" (tempo ×0,75, vensters ×1,5) waarmee je hooguit "Goed" haalt, niet "Perfect". Dagdoelen en contracten die "Goed" vragen zijn daarmee haalbaar; doelen die "Perfect" eisen krijgen een alternatief ("of 5 klussen snel doen"). Overslaan blijft −6 punten en ×0,80. Risico als we het niet doen: spelers met een motorische beperking of trage reactie lopen elke dag tegen doelen aan die ze niet kunnen halen, en "Snel doen" voelt als straf.
2. **Eén venstercomponent op `<dialog>`** voor alles wat de pagina blokkeert (venster, blad, arrestatie, minigame-overlay). Advies: ja, in de eerste bouwweek, met test A6. Risico: elk onderdeel bouwt een eigen focusval en die gaan stuk op iPhone met VoiceOver; dat is het meest gemelde probleem bij spellen in de browser.
3. **Meldingen blijven tot je ze leest.** Advies: toasts minstens 6 s en pauzeren bij hover/focus, Postvak als blijvend logboek, één status- en één alarmregio, instelbare duur. Risico: uitslagen en geldmeldingen gaan verloren voor schermlezers en trage lezers, en dat is een harde fout onder 2.2.1 en 4.1.3.
4. **Europese toegankelijkheidswet.** Advies: behandel registreren, inloggen, lidmaatschap kiezen, betalen, opzeggen, het account en de publieke site als verplicht WCAG 2.2 AA, met een toegankelijkheidsverklaring, ook als we onder de vrijstelling voor micro-ondernemingen vallen. Het spel zelf zo dicht mogelijk bij AA, met de spelinstellingen van §3. Zet op `vragen.md`: aantal medewerkers en jaaromzet (bepaalt de vrijstelling). Risico: een melding bij de ACM over het betaalde deel, en geen verweer als de vrijstelling later vervalt bij groei.
5. **Automatische toets zonder nieuw pakket.** Advies: de controles A1-A16 plus de tokentoets zelf schrijven (ongeveer 300 regels), en `axe-core` alleen als losse kopie in `tests/hulp/` toevoegen als de hoofdontwikkelaar dat toestaat (het komt nooit in de site). Risico zonder: regressies zoals de dag-focusring of een knop zonder naam komen pas bij een klacht boven, en de handmatige ronde per release wordt te groot om echt te doen.

