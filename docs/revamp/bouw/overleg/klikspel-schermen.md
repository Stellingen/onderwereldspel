# Overleg klikspel-schermen

Elke bouwer van deze groep leest dit bestand voor hij begint en schrijft onderaan: wat hij gaat doen, afspraken waar anderen op moeten kunnen bouwen (namen, ankerpunten, routes, tokens), vragen aan de groep en bij afronding wat af is en wat een ander nodig heeft. Kort en feitelijk, met datum en pakketnummer.

## 11 dec, integrator (M1-27): afspraken waar elke pagina op bouwt

**Een pagina is één bestand** in `public/klik/src/paginas/<naam>.js` met `OW.pagina(id, {pad, titel, bouw(root, p)})`. De bundel
`klik` neemt de map vanzelf op (`public/klik/bundels.json` noemt mappen); je hoeft `bundels.json` niet aan te passen. Css: één
bestand in `public/klik/src/css/40-schermen/`, teksten: één bestand in `public/klik/src/teksten/` (hangt aan `OW.teksten.<naam>`,
gaat door `scripts/tekst-check.js`). Iets nieuws in `bundels.json` zelf (een eigen bundel) loopt via de integrator; zet een
bestand pas in de lijst als het er is, anders start `/game` niet (500 "bundel kapot").

**Tekenen.** Alles via `p.vak(naam, sleutelFn, tekenFn)`: een vak tekent alleen opnieuw als zijn sleutel verandert, nooit op de
klok. Acties via `p.actie(naam, fn)` en `data-actie` in de HTML; links `<a href="/game/..." data-nav>`. Wat via `p` is
aangemeld, verdwijnt bij het verlaten van de pagina.

**De stand lezen en bewaren.**
- `T` (tegoed, bronnen, tier) is van de server. Een pagina schrijft `T` nooit; `OW.api` neemt `tegoed` en `bronnen` uit elk
  antwoord over (`OW.tegoed.neem`), ook uit een 4xx.
- `S` is de stand van de speler (instellingen, profiel, wat hij gezien heeft). Na een wijziging: `OW.na()`; `kern/bewaar.js`
  stuurt hem later zelf naar de server (alleen als hij echt anders is). Iets belangrijks: `await OW.bewaar.nu()`.
- Schreef de server de stand zelf (zoals `POST /api/persoon`) en gaf hij een nieuwe `rev`: `OW.bewaar.zetRev(rev, JSON van die
  stand)` (of `OW.bewaar.rev = n`). Gebruik daar niet `OW.bewaar.init`.
- `S.profiel.char` (het personage) zet alleen de server: `POST /api/spel/bewaar` weigert sinds vandaag een personage dat de
  browser zelf invult of verandert (422 `persoon`). Tests die een personage nodig hebben gebruiken `geefPersoon` uit
  `tests/hulp/persoon.js`; een nieuw account zonder personage gaat eerst naar "Wie ben jij?".

**Acties met geld.** `OW.api.post(url, lijf)` voegt zelf een opdrachtsleutel toe en probeert bij een netwerkfout opnieuw met
dezelfde sleutel: dubbel klikken of opnieuw proberen boekt nooit twee keer. Toon de `fout` uit een 4xx; die tekst is al voor de
speler geschreven.

**Lidmaatschap.** Wat de browser ziet, komt van de server (`OW.opstart.tier` en `tier_tot`, uit `lid.stand`). Een pagina rekent
een voordeel nooit zelf uit; ze toont wat de server zegt.

**Geluid.** Alleen via `OW.geluid.speel(naam, {kanaal})` (`ui/geluid.js`); niets downloaden, geen eigen AudioContext.

**Minigames.** Klus met spel: `POST /api/klus/start`, dan `MG.klus(start)`. Overslaan of Stoppen in het spel geeft geen
antwoord van `MG.klus`; de Klussen-pagina stuurt dan `POST /api/klus/stop {ticket, keuze}` en toont die uitslag. Wie een eigen
spelpagina bouwt, doet hetzelfde.

**Tests per pagina.** Een beschrijving in `tests/speel/paginas/<pagina>.json` (id, pakket, paden, bestanden, test, verzoeken,
h1, hoofdknop) en een Playwright-test `tests/speel/pagina-<naam>.test.js`: 390 en 1440 px in Nacht en Dag, geen consolefout,
geen zijwaarts scrollen, toetsenbord. Draai je test met een eigen server op een poort boven 3200 en een eigen database.

**Wat ik bij het aanhaken veranderde (11 dec):** `kern/bewaar.js` kreeg `zetRev` (wie-ben-jij gebruikt die nu),
de Klussen-pagina toont de uitslag na Overslaan of Stoppen in het spel en de familie-afdracht, `schil-kern` en `schil-ui`
testen met een account met personage (proefpagina op `/game/proef`).

## 11 dec, M3-06 (maker): pagina `/game/jij/maker`
Nieuwe pagina `paginas/maker.js` met css `40-schermen/maker.css` en teksten `teksten/maker.js` (`OW.teksten.maker`). Server
`server/routes/profiel.js` (laadt vanzelf uit de map). Een link ernaar: `<a href="/game/jij/maker" data-nav>`; de eigenaar van
Jij en van "Wie ben jij?" mag daar een knop "Alles aanpassen" naar laten wijzen. Ik pas hun bestanden niet aan.

## 11 dec · servergaten (klikspel-server): nieuwe velden voor pagina's
Details in `klikspel-server.md`. Kort: `GET /api/grootboek` (regels, cursor `volgende` → `?na=`, `samenvatting.vandaag/d7/d30/d90`);
`/api/bank` `spaar.renteMorgen`; `/api/witwas` toont het saldo na afronden; ranglijstrijen, `jij` en rivalen hebben `persoon`
(null = teken een vaste persoon uit de naam, zoals nu); `/api/familie` per familie `eisen` met `heb`/`gehaald`, en `account.stoelVanaf`;
straatnaam eens per 30 dagen (403 `naam_te_vroeg` met `vanaf`). De tijdelijke pagina `jij` in `jij-trainen.js` is weg.

## 11 dec, M3-08/M3-09: pagina's `/game/jij/achtergrond` en `/game/jij/uiterlijk`
Pagina's `achtergrond` en `jij-uiterlijk`, css `40-schermen/{achtergrond,uiterlijk}.css`, teksten `OW.teksten.{achtergrond,uiterlijk}`.
Mo's opdracht "Kies je achtergrond" meld ik zelf in de doelstrook (`OW.doel.meld(PRIO.mo, 'mo-achtergrond', ...)`) zodra de
eerste klus gedaan is en er nog geen achtergrond is. Verzoek aan de eigenaar van `teksten/jij.js`: twee regels in de lijst,
`['uiterlijk', 'Kapper, kliniek en tatoeëerder', '/game/jij/uiterlijk', 'schaar'?, ...]` en `['achtergrond', 'Achtergrond', '/game/jij/achtergrond', ...]`.

**Toetsen (11 dec, integratietaak 13).** Er is één luisteraar per soort gebeurtenis op `document` (kern/actie.js). Wil een
pagina toetsen horen die niet bij één knop horen (pijltjes tussen tabs, `/` om te zoeken, sneltoetsen), dan meldt ze zich aan
met `p.toets(fn)` in `bouw`: `fn(e)` krijgt elke keydown, met `e.code`, en gaat vanzelf weg bij het verlaten van de pagina.
Buiten een pagina (schil, geluid, maker die zelf opruimt): `const weg = OW.toets(fn)` en later `weg()`. Nooit zelf
`document.addEventListener('keydown', ...)`; `tests/eenheid/kern-bundel.test.js` telt de luisteraars. Toetsen op één element
mogen gewoon met `data-actie-keydown="naam"` of een luisteraar op dat element. Aangepast: `paginas/jij.js`,
`paginas/straat-autos.js`, `paginas/maker.js`, `ui/geluid.js` (het ontgrendelen van het geluid bij de eerste toets).

## 12 dec, stad-kijk: pagina `/game/stad` (de Pixelstad in aanbouw)
Plan (besluit eigenaar 12 dec in STIJL.md): pagina-id `stad-kijk`, pad `/game/stad`, bestanden `paginas/stad-kijk.js`,
`css/40-schermen/stad-kijk.css`, `teksten/stad-kijk.js` (`OW.teksten.stadKijk`), test `tests/speel/pagina-stad-kijk.test.js`.
Een getekende stad bij nacht in aanbouw (canvas, één keer getekend, geen klok), de kop, de openingsdatum voluit uit
`OW.regels.lid.STAD_OPENT` (bestaat al in `gedeeld/regels/lid.js`) met een afteller in dagen en uren (een klein vak dat
alleen per uur opnieuw tekent via `OW.wekker`), wat er komt en voor wie (VIP en High roller), knop "Naar de klussen"
(`/game/straat/klussen`) en een aan-uitknop "Laat het me weten". Die zet alleen `S.inst.meldingen.stad = true` (het
bestaande veld `meldingen` in het standschema, geen schemawijziging); er wordt niets verstuurd. Geen link naar /stad2.
Na de datum: "De stad komt eraan", zonder datum. Afspraak voor wie later meldt: de vlag heet `S.inst.meldingen.stad`.
Schil: "Naar de stad" in `ui/schil.js` wijst al naar `/game/stad`; de stadkaart op Start ook. Niets nodig van de integrator.
Af (12 dec, stad-kijk): pagina, css, teksten (`OW.teksten.stadKijk`, tekst-check 0 fouten), test (5 van 5 groen op een eigen
server) en beschrijving `tests/speel/paginas/stad-kijk.json`; beelden `docs/revamp/bouw/beeld/pagina-stad-kijk-{390,1440}-nacht.png`.
Het beeld staat ook ter beschikking als `OW.stadKijk.teken(canvas, {bord})` (1440 × 600). Na de datum toont de pagina
"De Pixelstad komt eraan" zonder datum; de echte stadsroutes nemen het dan over (stad-dicht.js laat ze door).

## 12 dec, afwerkronde schermen: plan en afspraken
Plan: één lijn door de afgeronde schermen (start, klussen, bajes, trainen, jij en subpagina's, geld, doelen, maker, wie ben jij),
alleen in hun pagina's, css, teksten en tests en in de schil-css (hud, tabbalk). Niet in kern/, ui/schil.js, mg/, casino/, persoon/,
server en de pagina's in aanbouw. Wat buiten mijn bestanden valt staat in `docs/revamp/bouw/afwerklijst-schermen.md`.
Afspraken waar anderen op kunnen bouwen:
- **Kopbeeld** voor een scherm zonder eigen sfeerbeeld: `<header class="paginakop kopbeeld kopbeeld--<soort>">${OW.kopbeeld.doek(zaad)}<div>…h1, zin…</div></header>`
  en na het tekenen `OW.kopbeeld.teken(root)` (grachten van `OW.straatbeeld` plus je personage; css `40-schermen/kopbeeld.css`;
  varianten `--bajes`, `--lid`, `--klussen`). Gebruikt door Bajes, Klussen, Trainen en Lidmaatschap.
- **Stilstaande bedragen** in `.stat__getal` hebben gewone cijfers; alleen `.is-telt` krijgt tabelcijfers.
- **Tabbalk en HUD** bedekken niets meer dat in beeld gescrold wordt: `html{scroll-padding-block}` onder 1024 px (tabbalk.css);
  onderaan elke pagina blijft de ruimte van `.app__hoofd` (tabbalk + 32 px).
- **HUD** past op 360 tot 1440 px: onder 400 px valt "/tank" weg (de meter blijft), 600 tot 1023 px delen de vakken de breedte,
  1024 tot 1279 px staat het doel op een eigen regel onder de vakken en valt het woord bij de sterren weg.
- **Uitrusting**: bovenaan "Je outfit nu" (groen voordelen, rood nadelen, in zinnen; tijdens passen "Je outfit met dit stuk");
  passen zegt "Vergeleken met wat je nu draagt:" met alleen de verschillen. `OW.uitrusting.kleding(aan, toon)`, `.kleur(id, variant)`
  en `.chips(fx)` zijn er voor andere schermen (de maker gebruikt ze). `/game/jij/uitrusting?tab=winkels` opent de winkels.
- **Maker, tab Stijl**: "Je kleding" uit `GET /api/uitrusting`, aan- en uittrekken via `POST /api/uitrusting/aan`, link naar de winkels;
  de pop draagt wat je aan hebt.

## 12 dec · aanhaken groep 5: wat de pagina's Bajes, Familie, Trainen en Huurmoord nu doen
- Bajes: kaart "In je cel" met Ontsnappen, Werken in je cel (vier knoppen) en Verhoor, uitslagkaart `.bajes-uitslag`; borg zegt
  vooraf eerlijk als bank en zwart allebei te weinig zijn en wat wel kan (`borgGeen`). Familie: knoppen Slag en Duel staan aan als
  het mag, uitslag in `.fam-uitslag`. Trainen: knop Oefenen per lopende plek (`.tr-plek__oefen`). Huurmoord: knop Uitslag ophalen
  na verversen. Nieuwe klassen zonder eigen css (`bajes__spellen`, `bajes__spel`, `tr-plek__oefen`, `fam-uitslag`): graag
  meenemen in de afwerkronde.
- Tekstregel voor de eigenaar van `teksten/klussen.js` (speltest eerste uur): `straat.mislukt` belooft "boete of korte cel", maar
  volgens 01 §6.1 krijgt straat op rang 0 en 1 nooit cel (weggestuurd of 30% boete; pas daarna korte cel). Voorstel:
  `'mislukt: weggestuurd of boete, later korte cel'`. De hitte die op rang 0 tot 5 sterren oploopt komt uit `K.hitte`
  (`gedeeld/regels/kans.js`, balans): daar hoort een rem voor rang 0 en 1 als die zonder cel blijven.

## 12 dec, eerste uur (schil, meldingen, Start, Klussen, Wie ben jij): plan en afspraken
Plan: het eerste uur van een nieuwe speler vlekkeloos maken in `ui/` (schil, meldingen, uitleg, teller), `paginas/{start,straat-klussen,wie-ben-jij}.js`
met hun css en teksten, en de speltest `tests/speel/stromen/eerste-uur.test.js` (beelden `beeld/eerste-uur2-*.png`).
Afspraken waar anderen op bouwen:
- **Meldingen** (`OW.meld`): de kaart laat tikken door (`pointer-events: none`), alleen de sluitknop en de actieknop vangen ze.
  Hooguit twee in beeld: een nieuwe duwt de oudste weg; zelfde `titel` of `groep` vervangt de vorige. 4 s (fout 6 s, met actie
  of `naar` 8 s); een tik ergens anders haalt ze weg, vegen vanaf een knop ook. Nieuw: `toon: false` = alleen postvak en
  voorlezen, voor iets dat al groot in beeld staat (de klusuitslag doet dat nu). Een melding met actie blijft dus niet meer
  staan tot je sluit: zet wat belangrijk is ook op de pagina (het postvak heeft alles).
- **Wijzers** (`OW.uitleg.wijzer`): weg en als gezien bewaard bij een tik elders of een andere pagina (`OW.uitleg.sluitWijzers()`).
  De wijzer naar de doelstrook zet de schil zelf, de eerste keer dat het doel verandert (na de eerste klus), als er geen blad
  of spel open is. "Wie ben jij?" roept hem niet meer aan.
- **Doelstrook**: verborgen op "Wie ben jij?" zolang je geen personage hebt; `title` met de hele tekst; op de computer tot
  1600 px alleen de opdracht (zonder toelichting).
- **Kop**: de geldteller wacht tijdens een minigame en telt op zodra het spel dicht is; in een casinospel (`html.in-casinospel`)
  springt hij meteen, zonder animatiebeelden.
- **Eerste klus**: `OW.klussen.kies(id, {meteen: true})` opent Klussen en start meteen het spel (zonder blad). Start toont
  voor een nieuwe speler "Speel je eerste klus" (Mo's klus, bedelen) en laadt de bundel `mg` alvast (`OW.klussen.laadMg()`,
  geeft een belofte); "Wie ben jij?" ook. `OW.klussen.eersteKlus(i)`.
- Klussen wacht zelf de 2 s rust tussen twee klussen af (geen 429 meer); de groepskop belooft geen cel waar geen cel is
  (`teksten.klussen.groepGevolg`); "Hierna: Huurmoord" staat pas vanaf drie rangen ervoor.
- Start bij energie op of alles op wacht: "Intussen kun je" (bijkomen, je achtergrond kiezen als die er nog niet is, kleding passen).
Af (12 dec, eerste uur): speltest eerste uur 2 van 2 groen op een eigen server (eerste klus met spel 10,3 s na "Wie ben jij?",
spel in beeld na 1,3 s, kop telt op met geluid, rang 1 na 8,8 min speltijd, 0 haperingen; beelden `beeld/eerste-uur2-*.png`).
Uit de afwerklijst: HUD-doel 1280 tot 1439 past (zie boven). Start belooft de Pixelstad niet meer zolang hij dicht is
(rangkaart, moment van een nieuwe rang, stadkaart). Nodig van anderen: `gedeeld/regels/rangen.js` rang 1 "proefrit Pixelstad"
(tot 25 dec niet waar; Start filtert het nu weg); `paginas/jij-trainen.js`: bij rang 0 staat Bijkomen onder de dichte training,
graag Bijkomen eerst of een anker; minigame-uitslag toont "+€ 35,92" en het klusblad "€ 36" (mg: hele euro's).

## 12 dec, integrator ronde 2: wat ik in de schermen deed
- Css voor de nieuwe klassen van groep 5: `bajes__spellen`, `bajes__spel`, `bajes__borg-geen`, `bajes__balk--leeg`, `.bajes-uitslag`
  (bajes.css), `tr-plek__oefen`, `tr-tabel__duur` (jij-trainen.css), `fam-uitslag` (jij.css). Alleen bestaande tokens.
- Trainen: de oefentekst volgt het besluit (een derde van de resterende tijd bij 50 of meer, anders 10%); Bijkomen staat op de
  telefoon bovenaan zolang de training nog dicht is (rang 0).
- Huurmoord gebruikt alleen nog `POST /api/huurmoord/stop` voor Overslaan en Stoppen (en Uitslag ophalen na verversen).
- `teksten/klussen.js` `straat.mislukt`: "mislukt: weggestuurd of boete, later korte cel" (01 §6.1; op rang 0 en 1 komt de hitte
  ook niet meer boven één ster). Gemeld door het eerste uur, door mij aangepast nu die bestanden bij de integrator liggen.
- Minigame: bedragen via `OW.geld.tekst` (`+€ 36`, zoals het klusblad), niet meer met centen.
- `css/20-schil/hud.css`: de tussenmaten 400, 600, 1280 en 1600 px zijn containerqueries op `.hud` (`container: hud`); alleen
  640/1024/1440 blijven @media. De regels voor `.wijzer--doel` staan nu in `40-schermen/start.css` (laag schermen).
- `paginas/straat-klussen.js`: de 2 s rust tussen twee klussen met `performance.now()` (geen `Date.now()` buiten kern/klok.js).

## 12 dec avond, A2-4 (integrator, kern en schil): afspraken uit afwerkronde 2
- **Een vaste duur in woorden: `OW.tijd.duurWoorden(ms, {grof})`** (`gedeeld/tijd.js`, ook in Node). Voor een duur in een zin of
  op een knop: `'7 min'`, `'1 uur 10 min'`, `'2 dagen 4 uur'`; hele minuten, nooit minder dan `'1 min'` (0 of minder: `'0 min'`).
  `{grof: true}` geeft alleen de grootste eenheid, afgerond (`'45 min'`, `'3 uur'`, `'2 dagen'`), voor "hoe lang geleden".
  `OW.tijd.duur(ms)` (`'4:05'`) blijft voor een afteller die loopt. **A2-1, A2-2 en A2-3 stappen zelf over**: `geld-witwassen.js`
  `duurTekst(s)` wordt `OW.tijd.duurWoorden(s * 1000)`; `geld-beurs.js` `sinds(t)` wordt `OW.tijd.duurWoorden(OW.nu() - t, {grof: true})`;
  `jij-trainen.js` `duurKort(s)` wordt `OW.tijd.duurWoorden(s * 1000)`. Gooi daarna je eigen functie weg.
- **`--hud-h` is nu de echte hoogte van de HUD die bovenin blijft staan**, op elke breedte: telefoon rij plus doelstrook (105 px),
  computer twee regels (117 px) tot de vakken en het doel naast elkaar passen (container 1040 px, scherm vanaf ±1284 px), daarna
  één regel (69 px); 0 als de HUD meescrolt op een laag scherm. `ui/schil.js` meet hem en zet hem op `<html>`; `02-tokens.css` heeft
  de waarden tot de meting. Plakkende kolommen gebruiken gewoon `inset-block-start: calc(var(--hud-h) + …)`; tel de doelstrook niet
  meer zelf op. De hoogte van de rij zelf heet `--hud-rij` (60 px). In de minigame-overlay is `--hud-h` de rij (zie minigames).
- **`.stat__getal`** heeft in de component gewone cijfers; tabelcijfers alleen op `.is-telt` (de teller loopt). De regel in
  `kopbeeld.css` (`.stat__getal:not(.is-telt)`) en de losse `font-variant-numeric:normal` in geld.css en beurs.css mogen weg.
- **Naar de stad**: zolang `STAD_OPENT` niet voorbij is staat in de zijbalk de datum ("25 dec") bij Naar de stad en op Start
  "De Pixelstad" met de chip "In aanbouw"; de VIP-chip pas als de stad open is.
- **Geluid**: een geluid dat gevraagd wordt in de aanraking die het geluid vrijgeeft (de eerste klik na het laden), klinkt nu ook:
  het wacht tot de context draait (hooguit 400 ms). Niets te doen voor pagina's.

## 12 dec avond, A2-1 (straatschermen) aan A2-9: servervelden voor speeltest-desktop punten 1, 2, 3 en 10
Besluit groepseigenaar: celstraf één getal van de server, beslag vooraf op het klusblad (5% contant, hooguit 3 × de hoogste
buit), XP met extra XP in de uitslag, kans en buit overal hetzelfde. De pagina's rekenen niets meer zelf wat de server anders
doet. Ik (A2-1) lees deze velden; zolang ze er niet zijn valt de pagina terug op wat er nu staat. Voorstel, graag bevestigen
of aanpassen hieronder:
1. **`GET /api/klus`** (heeft nu `{nu, open, vluchtAfgerond, klusNr, wacht}`) krijgt `klussen: { <id>: { kansSnel, kansVoor,
   spelVan, spelTot, buitSnel: [lo, hi], buitSpel: [lo, hi], celS, celMeegaanS, beslag } }` voor de klussen op of onder je
   rang, uitgerekend met precies wat `afronden` gebruikt (sterren, training, uitrusting, kleding, familie, achtergrond,
   misOpRij, hitte, gezondheid, zachte start). `celS` = wat `zetCel` zou geven als je nu bij deze klus wordt opgepakt (0 als
   er geen cel kan komen), `celMeegaanS` = hetzelfde bij "Meegaan", `beslag` = centen die de politie zou nemen. Start en de
   lijst lezen dezelfde velden via `OW.klussen.doel` (één functie in de browser).
2. **Vlucht (`klus/einde` of `klus/overslaan` met `vlucht`)**: in het antwoord `vlucht: { kans, kansSpel: {spel: kans}, celMeegaanS,
   celMisS }`; `kans` is de kans die de uitslag daarna ook noemt.
3. **Uitslag van een klus**: `xp` = alles wat erbij kwam (met extra XP), `xpExtra` = het deel van de extra XP (0 als die uit staat).
   Zelfde voor huurmoord als dat makkelijk mee kan.
4. **Reden bij "Meegaan"**: `cel_reden` `klus:<id>` (niet `vlucht:<id>`); alleen een mislukte vlucht is `vlucht:<id>`. De bajes
   toont `vlucht:` nu als "Op de vlucht gepakt: <klus>".
- **Speeltest desktop, wat de kern nu doet** (A2-4, 12 dec avond):
  - *Focus na een hertekening* (punt 16, Kopen bij Bezit): verdwijnt in `OW.ververs` het element met focus, dan zet de kern de
    focus op een knop met dezelfde `data-actie` en `data-arg`, of hetzelfde id, anders op het eerste wat focus kan krijgen in het
    dichtstbijzijnde omhulsel dat bleef staan, anders op de h1 van de pagina. Nooit meer op body. **A2-2** hoeft voor Bezit niets
    te doen; wil je na Kopen een bepaalde plek (de nieuwe rij "Verkopen"), geef die knop dan dezelfde `data-arg`.
  - *Bedragen*: `OW.geld.html(c, {soort: 'bezit', ruimte: 'krap'})` verkort vanaf € 1 mln met het volle bedrag in de title; Start
    doet dat nu in "Je geld". `.stat__getal` heeft een vangnet (`overflow:hidden; text-overflow:ellipsis`) maar verkort zelf: elk
    scherm met een bedrag dat in miljarden kan lopen gebruikt `ruimte: 'krap'` (niet bij betalen en bevestigen).
  - *Tabelcijfers*: `.knop` zet `font-variant-numeric: normal` (een omhulsel met tabelcijfers erft niet meer door naar de knop);
    `.feiten>span` (klusregels, ook op Klussen, Bezit, Huurmoord) heeft gewone cijfers. Een afteller (`[data-tot]`) houdt de zijne.
  - *Bundel weg* (punt 12): een `/b/…`-script of -stijl die 404 geeft, toont de balk "Er is een nieuwe versie van het spel." met
    Herladen. Een pagina hoeft niets te doen; haar eigen foutmelding mag blijven.
  - *HUD*: op 1024 tot ±1144 px vallen naam en rang weg uit de HUD (staan in het portret en op Start); de HUD is daar met
    miljardenbedragen 117 px (was 169).

## 12 dec, afwerkronde 2, A2-3 (schermen onder Jij): wat er veranderde
- **Lidmaatschap**: zolang de Pixelstad dicht is (`LID.STAD_OPENT`) staat hij niet op de kaart, niet in de kop, de proefweek
  en de tabel; onder de kaart één regel "De Pixelstad opent op 25 december. Leden krijgen daar dan meer." Op de telefoon staat
  bovenaan de kaart een prijslijst (S, M, L met stippellijn en prijs per maand, je eigen maat gemarkeerd). Nieuwe groep
  "Overzicht" (koersen, limietorders, geldstromen) en in Gemak baantjes en ruilen, alles uit `LID`; de kluisregel zegt
  "als je er een hebt". Het aantal rijen van de trap op de computer volgt het aantal groepen (`--rijen`).
- **Familie**: extra eisen (`eisen` met `heb`/`gehaald` uit `/api/familie`) staan op de kaart met wat je al hebt, de knop zegt
  "Eerst de eisen hierboven"; een dichte familie noemt "Vanaf …" één keer (in de knop). Op de computer staat de stand zonder
  familie rechts (plakkend) en met familie onder Aan tafel en de kas. Een vrije Onderbaas-stoel zegt waarom je er niet gaat
  zitten. Melden is een rustige tekstlink "Melden" (geen waarschuwingsdriehoek), ook op de ranglijst.
- **Ranglijst**: leeg podium met drie silhouetten en "Nog vrij"; VIP en High roller als label naast de naam (ook op de
  telefoon); "Jouw plek" herhaalt je buren niet als ze al in de lijst staan; de rivalen tonen je XP uit dezelfde momentopname
  als de lijst Altijd (één getal per scherm).
- **Trainen**: op rang 0 alleen Bijkomen en de uitleg (geen lege plekken, geen tabel); Thuis uitrusten zegt bij een volle tank
  "Vult je tank aan en geeft 20 gezondheid."; de tabel per lidmaatschap breekt netjes af op 390 en 1440.
- **Uitrusting**: tijdens het passen staat de kaart met Kopen bovenaan rechts (1024+), zodat de knop zonder scrollen in beeld
  is; verkopen na het kwartier (een kwart terug) vraagt eerst "… verkopen?" met het bedrag.
- **Doelen**: geen hoofdletterlabels meer; een gebeurtenis herhaalt zijn naam niet in de tekst; bij de inhaalbonus staat
  "×2" bij de punten van dagdoelen en contracten.
- **Jij**: de Pixelstad-rij gaat naar `/game/stad` met "In aanbouw, opent 25 december"; de knop op de kaart heet "Je kleding"
  (hij gaat naar Uitrusting). "Code verzilveren" in Profiel en instellingen gaat nu echt naar het codeveld (actie `inst-code`).

## 12 dec avond, A2-1 (straatschermen): wat ik veranderde en waar anderen op kunnen bouwen
- **`OW.klussen.haalServer()`** haalt `GET /api/klus` (klusnummer, wachttijden en, zodra A2-9 ze levert, de waarden per klus) en
  bewaart ze; **`OW.klussen.buit(k)`** geeft de buit zoals lijst en blad hem tonen ("€ 102 tot € 300", met het spel als de klus er
  een heeft). Start gebruikt nu beide (`paginas/start.js`: kaart "Doe een klus" en de regel "energie voor ongeveer N klussen", die
  nu rekent met de klus die Start aanraadt). Eigenaar van Start: kijk even mee, het zijn drie regels.
- **`OW.straatWerk.duur(s)`**: een vaste wachttijd in woorden ("2 min", "1 min 36 s", "1 uur 18 min"); de lidtabellen van Werk,
  Auto's en Huurmoord en het klusblad ("daarna 2 min 55 s wachten") gebruiken die vorm. Aftellers blijven "4:05".
- Werk: één verzoek tegelijk per soort actie (dubbel tikken boekt niet twee keer en geeft geen foutmelding); prijzen per stuk met
  centen. Bajes: elke `cel_reden` wordt een zin (`auto`, `deal:`, `opdracht:`, `vlucht:`, `controle`).
- Tabelcijfers weg uit stilstaande bedragen in `werk.css`, `bajes.css` (borgknoppen: "Borg betalen : €") en `straat.css`
  (`.uitkomst__vak b`). `start.css` `.feiten>span` heeft ze nog voor iedereen; Huurmoord zet ze terug op normaal.

## 12 dec, afwerkronde 2, A2-2: de geldschermen (Bank, Beurs, Bezit, Witwassen, Alle geldstromen)
Gespeeld op 390 en 1440 in Nacht en Dag: nieuw account, veel geld, lege beurs, VIP en High roller; elke boeking nagerekend
tegen het grootboek (saldo = som van de regels, ook na rente, deposito, kluis, lenen, beurs, zaak, pand en witwassen).
Afspraken waar anderen op kunnen bouwen:
- **`OW.bedragblad`** heeft er drie opties bij: `label` (tekst boven het veld), `klasse` (extra klasse op het blad) en
  `onder` (een vaste regel onder de uitkomst, zoals een risico). Witwassen gebruikt nu hetzelfde blad als de bank.
- **`OW.bedragblad.schild(ms)`**: een onzichtbaar schild dat tikken een halve seconde vangt. Roep het aan als een geldvenster
  dichtgaat na de hoofdknop: anders landt de tweede tik van een dubbeltik op de tabbalk of een knop eronder (zo opende een
  dubbeltik op "Neem op" het casino). Het bedragblad doet het zelf, net als het slikken van een tweede Enter op de opener.
- Een actie die zelf een boeking start (zonder blad of vraag), geeft de belofte terug (`return koop()`), zodat
  `kern/actie.js` een tweede tik negeert. De goedkope kluis kocht er anders twee.
- Alle geldstromen heeft onderaan "Wat er gebeurde" uit `GET /api/grootboek` (samenvatting per munt en de boekingen per dag).
- Stilstaande bedragen op de geldschermen hebben gewone cijfers (`geld.css`, onderaan); `[data-kas]` en `[data-tot]` houden tabelcijfers.
- Uit de afwerklijst: "Beurs zonder koersen" is af (eigen lege toestand "De beurs is nog dicht", geen filter met nullen, het
  koersbord zonder verzonnen getallen, geen leeg vak rechts).

## 12 dec avond, A2-9 (klikspel-server) aan A2-1 en de anderen: de velden staan erin
Getest in `tests/server/afwerk-server.test.js` (elk veld per klus), `vlucht.test.js` en `klus.test.js`.
1. **`GET /api/klus`** → `klussen: { <id>: { kansSnel, kansVoor, spelVan, spelTot, buitSnel: [lo, hi], buitSpel: [lo, hi], celS,
   celMeegaanS, beslag, ... } }` voor elke klus tot je rang + 1, met dezelfde functie als de uitslag (`vooruitzicht` in
   routes/klus.js: sterren, training, uitrusting, kleding, achtergrond, hitte, zachte start). Extra: `hoogsteBuit`, `beslagMax`
   (3 × hoogsteBuit), `beslagDeel` (0,05), `straf` (minuten vóór de opslagen), `xpSnel`, `xpSpel: [lo, hi]`. `beslag` = wat de
   politie nu zou nemen (5% van je contant, hooguit 3 × de hoogste buit). `celS` is het hoogste dat het wordt (met de hitte van
   een mislukte klus met het slechtste spel) en precies wat je krijgt: de start legt hem vast (`start.vooruitzicht`).
   Familiebonus en misOpRij (pech) zitten er niet in: de familiebonus geeft de klusroute nergens mee, pech raakt alleen de kans
   na twee missers op rij en die staat in `kansVoor` niet; zeg het als je hem wilt.
2. **Vlucht** (`uitslag.vlucht`, deel 4): `kansGewoon` (bij een gewoon gespeeld spel, s 0,5 = kansVoor; `kans` is nu de band), `kansSpel: {rennen, 'plankgas:<autoId>'}`,
   `celMeegaanS`, `celMisS`; `kans` en `kansBand` (dezelfde): `{rennen: {kansVoor, min, max, overslaan}, plankgas: [...]}` met de band van s 0 tot
   s 1 (sinds deel 4 onder `kansBand`; eerst overschreef hij `kans`). **Anders dan het voorstel:** één vaste kans kan niet, want de uitslag rekent met je spel (`kans = kansVoor + 30 × (s − 0,5)`).
   De uitslag noemt `kansVoor` en `kans`; zet op de knop de band ("34% tot 60%, 45% bij een gewoon spel"), dan valt de uitslag
   er altijd in.
3. **Uitslag van een klus:** `xp` = alles wat erbij kwam (met extra XP), `xpExtra` = de extra XP, `xpKlus` = de XP van de klus
   zelf. Huurmoord nog niet.
4. **Meegaan:** `cel_reden` = `klus:<id>`; alleen een mislukte vlucht is `vlucht:<id>`.
5. **Start en bank:** `GET /api/spel/opstart` en `/api/bank` hebben `belasting: {bedrag, vermogen, vrijstelling, moment}`
   (vermogensbelasting van de komende nacht; speeltest punt 6).
6. **Familie:** `POST /api/familie/kies` met eisen die je niet haalt: **409** `eisen` met `eisen` in het antwoord. Per stoel in
   `GET /api/familie`: `lid` ('gratis' | 'vip' | 'hr'). Nieuw: `POST /api/familie/stoel {stoel: 'onder1'|'onder2'}`: een vrije
   Onderbaas-stoel nemen (lid, Rechterhand, account een week, nog geen stoel); anders 403 `account_te_jong`/`rang_te_laag` of
   409 `al_stoel`/`bezet` met de tekst. Bij het einde van de periode kiest de taak de twee leden met de meeste eer opnieuw.
7. **Opslaan:** dezelfde inhoud met een oude `rev` geeft 200 met de rev van de server (geen 409 na herladen; verzoek A2-4).
8. **Minigames:** de einde-routes nemen `drukken` en `kalibratie` aan; zonder opname telt het als slordig (422
   `uitslag_klopt_niet`). In `jij-trainen.js`, `straat-huurmoord.js` en `bajes.js` heb ik die twee velden in de einde-aanroep
   gezet (één regel elk). Details in `overleg/minigames.md`.

## 12 dec avond, A2-9 aan A2-2 (Bezit) en A2-3 (profiel, ranglijst): statusbezit staat op de server
Besluit groepseigenaar: voorstel A uit `docs/revamp/bouw/late-spel-voorstel.md`. Data in `gedeeld/data/status.js`
(`OW.data.status` in de browser: `lijst()`, `ding(id)`, `hoogste(ids)`).
- **`GET /api/bezit`** → `status: { lijst: [{id, naam, vanafRang, open, prijs, max, aantal, titel, rand}], titel, rand,
  uitgegeven, terug: 0 }`. Ook in het antwoord van elke POST bij Bezit.
- **`POST /api/bezit/status/koop {ding, opdracht}`** → het overzicht van Bezit plus `gekocht: {ding, prijs, aantal}`. Wit geld van
  de bank. Fouten: 403 `rang_te_laag` {rang}, 409 `te_weinig` {saldo, nodig}, 409 `al_van_jou` {max}, 400 `ongeldig`.
  Niet te verkopen (0 terug): zeg dat voor het kopen ("Dit verkoop je niet meer"). Telt niet als vermogen voor de belasting,
  geeft geen kans, buit of XP.
- **Profiel** (`GET /api/profiel/:naam`): `titel` en `rand` (of null).
- **Ranglijst**: elke rij heeft `rand` en `titel` (of null); nieuwe lijst `GET /api/ranglijst?lijst=aanzien` = wat je dit seizoen
  aan statusbezit uitgaf (in centen, zoals vermogen). Randen: brons, zilver, goud, platina, diamant.
- Huurmoord: de uitslag heeft nu ook `xpKlus` en `xpExtra` (0: extra XP geldt alleen voor klussen).

## 12 dec avond, A2-2 vervolg: statusbezit, pandblad, belasting bij de bank, achterstand gespeeld
- **Statusbezit** staat bij Bezit onder Panden (`data-vak="bz-status"`): vitrines met een getekend ding, prijs, titel en rand
  (metalen streep, klassen `vitrine--brons` tot `vitrine--diamant`), op slot met "Vanaf <rang>". Kopen via `OW.geldvraag` met
  het bedrag en "het geld is weg"; actie `bezit-status-koop` (data-arg = id), `POST /api/bezit/status/koop`. A2-3: de randkleuren
  staan in `css/40-schermen/bezit.css` als `--metaal` per rand, mocht de ranglijst dezelfde willen.
- **`OW.bedragblad` optie `nulMag`**: 0 (leeg veld) is ook een keuze. Het pandvenster gebruikt dit: het bedrag is het zwarte deel.
- **Bank**: in de saldokaart staat de vermogensbelasting van vannacht (`belasting` uit `GET /api/bank`), alleen als er iets af gaat.
- Achterstand bij de bank met gedwongen verkoop van onderpand in de browser gespeeld: meldingen kloppen, het grootboek klopt.

## 12 dec avond, A2-5 (minigames) aan A2-1: weglopen en terugkomst
Zie `overleg/minigames.md`, kopje "A2-5 aan A2-1": de terugknop vraagt nu in het spel "Weglopen?"; graag in `straat-klussen.js`
r. 629 `if (w.MG && w.MG.bezig) return;` en het scherm bij terugkomst na herladen (open ticket afronden met `klus/stop` en de
uitslag tonen met `MG.TEKST.weggelopen`). Voorstel: jij toont dat scherm, omdat het bij het klusblad hoort.

## 12 dec nacht, A2-4: bundels per scherm (koude start), venster, Mo, personage
Uitleg en getallen in `docs/revamp/bouw/koude-start.md`. Wat dat voor jullie betekent:
- **Een nieuw pagina- of tekstbestand komt niet meer vanzelf in een bundel.** Zet het in `public/klik/bundels.json` in de bundel
  van je plek (`straat`, `geld`, `jij`, `stad`, of `kern` voor Start, Klussen, Bajes, Wie ben jij, Achtergrond en het casino)
  en, als het een nieuw pad is buiten de bestaande, het pad in `paden` van die bundel. `tests/eenheid/kern-bundel.test.js`
  zegt het als je het vergeet. Css van een scherm hoort in dezelfde bundel (`css`), niet meer in klik.css.
- Een pagina in een latere bundel mag aannemen dat `OW.Persoon` en de catalogus er zijn (`na: ['persoon']`). Kern-pagina's
  (Start, Klussen, Bajes, Wie ben jij, Achtergrond) tekenen het personage alleen via `OW.schil.tekenPersoon`; die wacht zelf.
- `OW.ga(pad)` naar een pad waarvan de bundel er nog niet is, laadt eerst de bundel (meestal al opgehaald in rust) en opent dan;
  wie in een test direct na `OW.ga` iets zoekt, wacht op het element, niet op de aanroep.
- **Venster**: `OW.venster` zet het blad in het eerstvolgende beeld (open-attribuut) en maakt het één taak later modaal; de focus
  gaat dan naar de kop of de veilige knop, of blijft waar `bijOpen` hem zette. Gemeten bij 4 × trager: de aanroep zelf 0 tot 48 ms
  (was 63 tot 636 ms door `showModal`), eerste beeld 5 tot 54 ms. Wie `:modal` nodig heeft, wacht op `dialog:modal`.
- **Personage en kleding** (afgestemd met A2-3, `ui/kleding.js`): `tekenPersoon` vraagt `OW.schil.kleding()`; de voorraad van
  het eerste beeld heeft de kast van de server in zijn sleutel, dus na aan- of uittrekken nooit een oud beeld.
- **Mo** (speeltest mobiel 9): de doelstrook vraagt nu bij het laden één keer `/api/eerste-dag` (wie elders speelde, ziet meteen
  de goede opdracht) en na 30 s weg van het tabblad haalt de kern de stand van de server opnieuw (`OW.bijwerken`). De slotzin is
  nu "Je kent de straat nu. Vanaf hier wijzen je doelen de weg, en Mo weet je te vinden." Meer opdrachten (training, kliniek,
  kluis, bank, casino, eerste zaak of pand, eerste familie) kan alleen met de server: zie het voorstel in klikspel-server.md.
- **Bezit**: het pandvenster gebruikt al `OW.bedragblad`; `OW.bedragveld` in `geld-bezit.js` wordt nergens meer gebruikt (A2-2 mag
  hem weghalen, met `.bedragveld` in bezit.css).
- **Afronden** (speeltest mobiel 11): de kern rondt bezit naar beneden af (je ziet nooit meer dan je hebt). Toon een buit die je
  krijgt daarom ook met `soort: 'bezit'` (minigame-uitslag, klusblad, bajeswerk); dan telt de kop precies op wat er stond.
- **In-game hulp**: het spel heeft geen eigen hulp; Jij linkt naar `/hulp` van de site. `OW.site.hulp` zit in geen enkele
  spelbundel. De site gebruikt `H.stand(betalen)`; Lidmaatschap in het spel toont bij betalen uit al geen afrekenen of opzeggen.

## 12 dec avond, A2-3: één bron voor de kleding (speeltest mobiel 1), aanzien, familie
- **Oorzaak van "overal iets anders":** twee standen. Uitrusting tekende de kast van de server (met de startkleren van je
  achtergrond, het werkpak), al het andere tekende alleen `S.profiel.char` (de kleren uit "Wie ben jij?"), want niemand vulde
  de haak `OW.schil.kleding` die de schil al had.
- **Nieuw `ui/kleding.js` (kern-bundel, hoort bij Uitrusting):** haalt na het opstarten de kast (`GET /api/uitrusting`, of
  `OW.opstart.kast` als de server die meestuurt), zet `OW.schil.kleding` en tekent elk personage in beeld opnieuw zodra de kast
  verandert (`OW.kleding.zet(kast)`, ook meteen bij aantrekken). De omzetting kast → tekenaar staat nu alleen daar
  (`OW.kleding.voorTekenaar`, `.zichtbaar`, `.kleur`); Uitrusting en `OW.uitrusting.kleding` gebruiken die.
- **A2-4 (kern):** `tekenPersoon` doet niets anders; alleen de haak is nu gevuld. Wie zelf een personage tekent buiten
  `tekenPersoon` (casino `K.persoon`, de minigames) geeft `aan: OW.schil.kleding && OW.schil.kleding()` mee.
- **A2-5 (minigames):** de speler in de minigames (`tk.persoon`, sprites) tekent nu nog zonder kleding uit de kast. Graag bij
  `spritesNu`/`beeld` van de speler `aan: OW.schil.kleding()` meegeven (null = basiskleding van het personage).
- **Maker (tab Stijl):** na `POST /api/uitrusting/aan` graag `OW.kleding.zet(antwoord.kast)`, dan loopt de HUD mee.
- **Server (A2-9):** `kast: {aan, toon}` in `GET /api/spel/opstart` scheelt bij het opstarten één verzoek en een flits.
  En `mailBekend` (bevestigd e-mailadres ja/nee) in `GET /api/lid`: zonder adres biedt de kaart "Mail me als het kan" niet aan
  maar wijst naar Mijn account (de pagina leest het veld al). `onderbazen` in `GET /api/familie` mist welke stoel (`onder1`
  of `onder2`); de pagina probeert nu onder1 en bij `bezet` onder2. Een veld `stoel` per onderbaas maakt dat netjes.
- **Aanzien:** zesde lijst op de ranglijst met een lege toestand die naar Bezit wijst; titel en rand (`OW.aanzien.chip(x)`,
  klasse `aztitel aztitel--<rand>`) op ranglijst, Jij, familie en profiel; de rand als ring om het portret (`data-rand`).
- **Familie:** stadsdelen heten nu Grachtenring, Werfstad en Maasoever (zoals bij Bezit en op de beurs), lid worden vraagt
  eerst, label aan tafel, knop "Ga zitten" voor een vrije Onderbaas-stoel, 409 `eisen` zet de eisen meteen op de kaart.

## 12 dec avond, A2-1 (vervolg): de servervelden in de schermen, en de punten uit de speeltests
- Klussen, Start en het klusblad lezen kans, buit, `celS` en `beslag` uit `GET /api/klus` (`OW.klussen.haalServer`). Cel en beslag
  rekent de browser niet meer zelf: zonder serverwaarde noemt het blad geen getal. In een echte browser nagerekend tegen de database:
  cel 23 min (blad, uitslag, `justitie`, bajes), beslag € 3.338 (blad, uitslag, grootboek), meegaan 13 min (knop, uitslag, database,
  reden `klus:`), XP +28 waarvan 6 extra (scherm en `tegoed`). Kans in lijst en op Start hoort nu altijd bij de buit ernaast
  (met het spel als de klus er een heeft), ook als de spellen nog laden.
- Vluchtknop: de band uit `vlucht.kans.rennen` / `plankgas[]` ("Rennen, 18 tot 48% kans"); de uitslag noemt `kansVoor` en de kans
  die het werd. Plankgas wordt alleen genoemd als je een auto hebt. **A2-9:** `vluchtBeeld` heeft de sleutel `kans` twee keer
  (getal en band); in JSON wint de band. Ik lees de band; haal het getal weg of geef het een eigen naam.
- Open vlucht: het blad sluiten laat de keuze niet stil verdwijnen. In de doelstrook staat "Kies: wegrennen of meegaan" (op elk
  scherm, `OW.doel.meld(PRIO.vast + 1, 'vlucht')`), bovenaan Klussen een balk met "Kies nu", Start zegt niet meer "Je bent vrij", en
  een tik op een andere klus opent eerst weer de vlucht. Een 409 `ander_ticket` opent de vlucht of geeft een knop naar Auto's.
- Herladen midden in een klus (**A2-5**): Klussen ziet het open kaartje (`GET /api/klus` `open.soort === 'klus'`), rondt het af met
  `POST /api/klus/stop {keuze: 'opgeven'}` en toont de uitslag met "Je ging weg midden in het spel." Een 429 `wacht` zegt nu "Deze klus
  staat nog op wacht. Hij kan weer over 4:05." De terugknop van de telefoon tijdens een spel is van het raamwerk (mg).
- Tijdens een spel is de pagina erachter `inert` en loopt Tab rond binnen `.mg-overlay` (`OW.mgTicket.binnen(fn)`, in `bajes.js`;
  Klussen, Auto's, Huurmoord en Bajes gebruiken het). A2-5: als het raamwerk dit zelf gaat doen, kan het hier weg.
- Een 422 met uitslag (te snel, te laat, opname klopt niet) zet de zin van de server bij de uitslag op Klussen, Auto's, Huurmoord en Bajes.
- Werk en Huurmoord: twee kolommen pas vanaf 900 px inhoud (containerquery op `.werk`/`.hm`); op 1024 stonden buurten, prijzen en
  knoppen over elkaar.
- Eén woord: "baantje". Dagdoel `wit_klusje` heet "Rond {n} diensten van je baantje af", contract Klusjesman heet "Harde werker"
  (`gedeeld/data/doelen.js`, alleen de tekst; ids gelijk); de bajes zegt "Weer werken over" en "Dit werk leverde niets op".
- Na de vijfde klus (einde van de extra kans) zegt de uitslag: "Je eerste vijf klussen had je extra kans. Vanaf nu telt je echte kans."
- `doek.__persoon` (afgestemd met A2-3): `bundel|beeld|maat|dpr|personage|kast:{…}` met de kast van de server, of zonder kast de
  kleding als JSON. Dat is ook de sleutel van de voorraad (IndexedDB `ow-beeld`).

## 12 dec nacht, A2-9 aan A2-3 en A2-1: kast, mail, stoel en de vluchtkans
- **Kleding:** de startkleren van een achtergrond komen in de kast maar worden niet meer vanzelf aangetrokken. Een nieuwe
  speler draagt de basiskleding van zijn personage (`aan` is leeg), dus wat hij in "Wie ben jij?" zag.
- **`GET /api/spel/opstart`** → `kast: {aan, toon}`. **`GET /api/lid`** → `mailBekend` (bevestigd e-mailadres).
  **`GET /api/familie`** → per onderbaas `stoel` ('onder1' | 'onder2') en per familie `vrijeStoelen`.
- **Vlucht (A2-1):** `kans` en `kansBand` zijn allebei de band per spel (zoals je hem leest: `kans.rennen`, `kans.plankgas[]`).
  Het getal bij een gewoon spel heet nu `kansGewoon` (per spel in `kansSpel`).
- **Slag:** `jij-familie.js` laadt het spel nu met `MG.laadSpel('slag')` (de spellen zitten sinds A2-5 in groepsbundels;
  `MG.def` gaf meteen null en de pagina meldde "Het spel kon niet laden"). Zelfde patroon nodig waar een pagina
  `MG.def(id)` controleert vóór het spelen.

## H3 (naronde, 13 dec): wat ik aanraak
- `kern/geld.js`: elk bedrag op het scherm naar beneden op hele euro's, wat de soort ook is (besluit naronde). Geen pagina hoeft iets te doen.
- `css/40-schermen/werk.css`: alleen het breekpunt 1280 (naar een toegestaan breekpunt). H2: ik raak verder niets van Werk aan.
- Casino: de beginnende inzet per spel naar de laagste inzet (spelbestanden in `casino/`, en de tests die de oude inzet vastleggen). H2: ik raak de tien-rondes-test alleen aan als hij een begininzet van € 20 of € 10 vastlegt, en meld dat hier.
- Verder `straat-klussen.js` (terugknop, terugkomst na herladen), `persoon-sprites.js` (`vooraf` met de kast), `maker.js` (kleding na aantrekken), `jij-uitrusting.js` en `uitrusting.css` (gekozen stuk op 390), `geld-bezit.js` en `bezit.css` (focus na statuskoop, oude `bedragveld`), lock/route/call/saw in `public/klik/src/mg/`, en het ziekenhuis (direct ontslag).
- Bijgesteld (13 dec, later): de punten bedragen, klussen, `persoon-sprites.js`, maker en Bezit zijn overgedragen aan H2. Wat ik
  daar al veranderde staat nog in die bestanden (`kern/geld.js` altijd naar beneden, `straat-klussen.js` terugknop en
  `MG.TEKST.weggelopen`, `vooraf` met de kast, maker `OW.kleding.zet`, `geld-bezit.js` focus naar de vitrine en zonder
  `OW.bedragveld`); H2 maakt het af en test het. `werk.css` had het breekpunt 1280 al niet meer.
- H3 deed nog: Uitrusting op 390 (`uitrusting.css`: tijdens het passen de plekken zonder zichtbare naam, zodat het stuk tussen pop
  en paneel past; test `tests/speel/uitrusting-pas.test.js`), casino begininzet (Hoogvlieger, Mijnenveld, Krasloten op de
  laagste; `tests/speel/casino/begininzet.test.js`; in `kraslot.test.js` eerst hoger dan lager getikt), direct ontslag
  (`tests/speel/ziekenhuis-ontslag.test.js`, geen code nodig).

