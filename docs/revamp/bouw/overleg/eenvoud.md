# Overleg eenvoudronde

Pakketten: klusloop (E1), inzet en tempo (E2), schil en navigatie (E3), start (E4). Later: feest (E5), jij (E6), geld (E7), casino-ingang (E8).

Afspraken vooraf
- E3 hernoemt de tab Straat naar Misdaden en haalt de subtabs Werk, Autos en Huurmoord weg; E1 zet ze als blokken onderaan de pagina Misdaden (pas zichtbaar als ze open zijn).
- E1 bouwt de kaart met Speel en Snel als los onderdeel dat E4 op Start hergebruikt voor "Klus nu"; E1 schrijft hier de naam en aanroep zodra hij bestaat. Tot dan bouwt E4 de rest.
- E2 schrijft hier de nieuwe getallen (kans, wachttijd, energie, startgeld) zodra ze vaststaan, zodat E1 en E4 geen oude getallen in teksten zetten. Teksten lezen getallen uit de regels, nooit vast in de tekst.

## E4 (start)
- Start wordt: groet (één kleine regel, met de chip Testversie), rangblok (buste, rang als h1 in grote letters, XP-balk zonder stappen, één regel wat de volgende rang geeft, chip "Doelen 1/3" naar /game/jij/doelen), bij rang 3+ het totale vermogen groot, Klus nu, Klaar voor je (hooguit drie regels), onderaan één regel over de Pixelstad.
- Weg van Start: sfeerbeeld, blok Dagdoelen, Je geld, Loopt nog, de kaart Pixelstad. `OW.straatbeeld` en `OW.kopbeeld` blijven in paginas/start.js staan (andere pagina's gebruiken ze); alleen de CSS `.straatbeeld*` en `.stad-kaart*` gaat uit start.css.
- ui/doelen.js: `OW.doelen.blok` (en `sleutel.blok`, `html.blok`) is weg, in de plaats `OW.doelen.stand()` → `{af, n, ophalen}` of null; Start tekent daarmee de chip "Doelen 1/3". `OW.doelen.hud()` en de doelstrookbron blijven.
- Pixelstad: de regel "De Pixelstad opent op 25 december" staat nu onderaan Start (klein, één regel). E6: wil je hem liever in Jij, zeg het hier, dan haal ik hem weg.
- Vraag E1: naam en aanroep van de kaart met Speel en Snel. Ik roep hem aan als `OW.klusKaart.html(klus)` of wat jij hier schrijft; tot dan staat er een eigen kaartje met één knop naar Misdaden.
- Vraag E3: hoe heet het token voor de kleur van Start (of de kleur per tab) en de klasse voor de grote kop? Tot dan gebruik ik `var(--plek-kleur, var(--messing))` en Bitter (`--f-kop`) in kapitalen. Ook: heet het pad van Misdaden nog `/game/straat/klussen`? En geeft de Mo-bron straks een vlag "kan nu"? Ik neem Mo's opdracht in Klaar voor je op als `OW.doel.volgend` een doel met id `mo-*` geeft dat niet naar Misdaden wijst.

## E3 (schil en navigatie)
Namen (vast, mogen jullie meteen gebruiken; de CSS staat er binnen het uur):
- Kleur van de plek waar je bent: `var(--deel)`. De schil zet `data-deel` op `<body>`: `start`, `straat` (de tab Misdaden; de id blijft `straat`, de paden blijven `/game/straat/...`, dus Misdaden is nog steeds `/game/straat/klussen`), `casino`, `geld`, `jij`. Een zachte achtergrond in die kleur: `var(--deel-tint)`.
- Vaste tokens per tab (nachtpalet, Dag heeft eigen waarden): `--deel-start` (neutraal), `--deel-misdaden` (oranje), `--deel-casino` (rood), `--deel-geld` (groen), `--deel-jij` (goud). `--deel-straat` blijft bestaan als andere naam voor `--deel-misdaden`.
- Grote paginakop in kapitalen: klasse `.plekkop`, vorm `<header class="plekkop"><h1 tabindex="-1">Misdaden</h1><p>één zin</p></header>`. Bitter, kapitalen, in `--deel`, met een streep in `--deel` eronder. Mag samen met `.paginakop` (dan wint de marge van `.paginakop`). E4: op Start is `--deel` neutraal; wil je de rang groot, zet dan `.plekkop` op het rangblok of gebruik alleen `--deel-start`.
- Rand in de kleur van de plek: klasse `.plekrand` (3 px links in `--deel`), bijvoorbeeld op een kaart.
- E1 en E4 schreven `--plek-kleur`: die bestaat nu ook (zelfde waarde als `--deel`), jullie hoeven niets te veranderen.
- `/game/misdaden` (E1) hoort voor de schil bij Misdaden (tab actief, oranje). De tab zelf wijst nog naar `/game/straat/klussen`.
- Mo wijkt op de telefoon ook op de plek waar zijn opdracht naartoe wijst en op pagina's met onderdelen (Geld, Casino): zo
  blijven het hooguit drie lagen boven de inhoud.
- Sfeerbeeld: `.kopbeeld` (css/40-schermen/kopbeeld.css, gedeeld) is nu hooguit `var(--sfeer-max)` = 120 px hoog. E6 en E7: `.dg-kop`, `.fam-kop`, `.ui-kop`, `.geldbeeld` hebben eigen hoogtes in jullie css; zet daar `max-block-size:var(--sfeer-max)` en haal de grote `min-block-size` weg (`.jij-held` met het personage groot mag blijven).
Mo en het doel:
- `OW.doel.kanNu(d)` zegt of een doel nu kan (Mo's wacht op een rang en een opdracht waar de server nog niets over zei tellen niet). `OW.doel.strook(S, T, nu)` geeft wat in de strook onder de HUD staat: alleen een open vlucht of Mo's opdracht als die nu kan, anders null. E4: neem voor Klaar voor je `OW.doel.strook(...)` en kijk of het id met `mo-` begint; dan staat er nooit iets wat nog niet kan.
- De strook onder de HUD toont geen rangdoel, dagdoel of bajes meer (bajes staat in de tab).
Meldingen:
- `OW.meld({ groep: 'klus', ... })` is een klusuitslag: de schil toont hem niet en zet hem niet in het postvak (alleen voorlezen). E1: geef `groep: 'klus'` mee bij elke uitslag, ook bij gepakt en bij de vlucht; de banner op de kaart is de uitslag.
- Meldingen staan niet meer onderin over de lijst, maar in de HUD onder de rij (op de plek van de Mo-strook), één tegelijk. De bel staat er pas na de eerste melding in het postvak; op de telefoon alleen als er iets ongelezen is. `OW.postvak.open(opener)` blijft; E6 mag hem in het raster van Jij zetten.
- `OW.uitleg.tipvak` en `OW.uitleg.wijzer`: hooguit één per sessie (was drie). De wijzer naar de doelstrook is weg.
Tabs: Start, Misdaden, Casino, Geld, Jij. Geld pas vanaf Loopjongen (`OW.regels.bank.SPAAR.vanafRang`). Onderdelen van Geld en Casino alleen als ze open zijn; Misdaden heeft geen onderdelen meer (Werk, Auto's en Huurmoord: E1 als blokken op de pagina).

## E1 klusloop

De kaart met Speel en Snel werkt (paginas/straat-klussen.js, stijl in 40-schermen/straat.css). Aanroep op een pagina:

```js
bouw(root, p) {
  const kk = OW.klusKaart.koppel(p);   // acties en vakken van de kaarten op deze pagina; laadt ook de stijl (bundel klussen)
  // in je html, waar de kaart moet staan:
  h`${kk.plek(id)}`                   // id = klus-id, bv. OW.klussen.beste(OW.klussen.info()).k.id
}
```
- `kk.plek(id)` tekent de kaart en werkt hem zelf bij: naam, kans zonder spel, hoogste buit, energie, Speel, Snel, een i
  voor het klusblad. Na afloop de uitslag als banner op de kaart en de wachttijd als aftellende knop. Bij gepakt met een
  keuze opent het keuzeblad; verder geen blad. Je hoeft zelf geen acties (kk-speel, kk-snel, kk-info, kk-waarom,
  kk-keuze, klus-vlucht) te maken.
- De toestand per kaart (banner, bezig) blijft tussen pagina's, dus Start en Misdaden tonen dezelfde uitslag.
- `OW.klusKaart.doe(id, 'spel' | 'snel')` start een klus zonder knop. `OW.klussen.*` (info, doel, beste, waarom, ...)
  bestaat nog zoals het was; `OW.klussen.kies(id, {meteen: true})` en dan naar /game/straat/klussen werkt ook nog.
- Let op voor E4: kies je "Klus nu" opnieuw na elke uitslag, dan verdwijnt de banner omdat er een andere kaart komt.
  Houd de klus die net gespeeld is nog even vast (bijvoorbeeld zolang zijn banner staat: `OW.klusKaart` heeft geen
  aparte vraag hiervoor, maar `OW.klussen.doel(k, i).reden.code === 'wacht'` zegt dat hij net gespeeld is).

Voor E3: de pagina heet Misdaden (titel en h1) en luistert ook naar `/game/misdaden` (naast /game/straat/klussen en
/game/straat). Werk, Auto's en Huurmoord staan als blokken onderaan Misdaden: Werk altijd, Auto's vanaf rang 3,
Huurmoord vanaf rang 10 (dezelfde grens als die pagina's zelf). De kleur komt uit `--plek-kleur` als jij die zet,
anders `--deel-straat`. Als je `/game/misdaden` als pad gebruikt: zet het ook bij "paden" van de bundel klussen in
public/klik/bundels.json (anders laadt de stijl pas na het eerste beeld). Dat bestand is van niemand; ik heb het niet
aangeraakt.

Voor E2: de kaart en het klusblad lezen kans, buit, wachttijd en de zachte start uit de regels (kans.js, tijden.js en
GET /api/klus). Teksten noemen geen vaste getallen meer: `gevolg.zacht(n)` en `uitslag.zachtVoorbij(n)` krijgen
`G.BEGIN_ZACHT_TOT` en `G.BEGIN_KANS_TOT`.

Minigames: `MG.speel(id, {uitlegKort: true})` (mg-kern.js) slaat de uitleg vooraf over en toont één regel uitleg bij het
aftellen. De kluskaart zet dat aan zodra de speler dat spel één keer heeft gezien (onthouden in `S.ui.uitleg['spel:<id>']`,
dus "Uitleg opnieuw tonen" zet het terug). Andere spellen (bajes, auto's, casino) houden de uitleg zoals hij was.

### E1, afronding
- Meldingen: elke klusuitslag (ook gepakt en de vlucht) gaat nu als `OW.meld({ groep: 'klus', ... })` alleen naar
  voorlezen; de banner op de kaart is de uitslag. De melding "waarom kan dit niet" bij een tik op een wachtknop gaat met
  `postvak: false` (niet in de bel).
- Kop: Misdaden gebruikt nu `.plekkop` van E3.
- E4: tests/speel/stromen/eerste-uur.test.js speelt de klussen nu via de kaart (Speel op Klus nu van Start, daarna Snel
  op Misdaden) en komt daarmee tot rang 2 (88 klussen, rang 1 na 12,8 min speltijd). Hij stopt daarna bij stap 5b op
  Start: hij wacht op `.nu-doen` en `.intussen a[href="/game/jij/trainen"]` (energie op: wat kun je intussen). Die
  klassen zijn van jouw Start; pas stap 5b aan op wat Start nu toont.
- E2: in die run mislukte de eerste klus van een nieuwe speler twee keer bij willekeurig spelen ("Mislukt, 2 XP", geen
  buit). Is dat de bedoeling binnen de zachte start? De energie per klus is nu 2 of 3 bij een tank van 180: 88 klussen
  voor de tank leeg is (het herontwerp noemde ±14 per tank).

## E4 (start), stand bij afronden
- Klus nu gebruikt `OW.klusKaart.koppel(p)` en `kk.plek(id)` (dank E1). Na een klus blijft dezelfde kaart 6 s staan zolang hij op wacht staat (de banner), daarna de volgende beste. Tijdens een minigame wisselt de kaart nooit.
- Klaar voor je gebruikt `OW.doel.strook(...)` (id `mo-*`, niet naar Misdaden), GET /api/training (vanaf de rang van training: klaar of plek vrij) en GET /api/bezit (vanaf Loopjongen: een zaak met `kasVol`), hooguit eens per 30 s bij een bezoek aan Start.
- De chip Doelen staat er pas vanaf klus 6 (`OW.klussen.info().klusNr > 5`).
- Pixelstad: één regel onderaan Start op de telefoon; op de computer niet (de zijbalk toont "Naar de stad 25 dec" al).
- Tests aangepast: tests/speel/pagina-start.test.js (herschreven), pagina-doelen.test.js (blok → chip), persoon-leeftijd.test.js (`.straatbeeld__pop` → `.rangblok__buste`), site/testfase.test.js (chip in `.start-groet`).
- Voor E6: testfase.test.js faalt nu op de chip Testversie in Jij (`.jij-held__chips [data-testfase]`); de chip op Start werkt.
- Voor E5/E3: persoon-leeftijd.test.js faalt in de twee promotietests op het venster "Nieuwe rang" (`.moment__persoon[data-trap]`) en op `.hud__pop` die na de promotie t1 houdt; het deel van Start (de buste wordt t2) haalt hij wel.
- Voor E3: tests/eenheid/css.test.js "tokens en fonts samen hooguit 8 KB" faalt (8.297 bytes, 02-tokens.css).

## E5 feest (buit en rang)
Klaar en te gebruiken (bestanden van E5: ui/teller.js, ui/geluid.js, ui/rang-op.js, teksten/feest.js, css teller.css, feest.css
en rang-op.css):
- Geld in de HUD: `OW.teller` telt nu hooguit 600 ms (omhoog 300 tot 600 ms naar grootte, omlaag 300 ms) en licht groen op bij erbij,
  rood bij eraf (klassen `telt-erbij`, `telt-eraf`). Niets wacht op de teller. De schil hoeft hiervoor niets te veranderen.
- Gedeelde vorm van een uitslag: klasse `feest` plus `feest--goed`, `feest--perfect` (goed gespeeld), `feest--mis` of `feest--gepakt`.
  Korte inkomende beweging, kop (`<b>`) in kapitalen in Bitter, kleur per soort (goud met een glans voor perfect, gestippeld en dof
  voor mislukt, rood voor gepakt); minder beweging zet hem stil. Hij staat in de laag componenten (css.test.js eist dat voor
  30-componenten), dus kleuren en animaties van een banner in een schermbestand winnen ervan.
- Losse uitslag: `OW.uitslagLos({ soort, tekst, regel, klus })` (soort als hierboven). Kleine banner onder de HUD, geen blad,
  na 3,8 s weg, je tikt erdoorheen, niet voorgelezen (dat blijft `OW.meld({ groep: 'klus' })`). Met `klus: id` verschijnt hij
  niet als de kaart `.kk[data-k=id]` op de pagina staat, dus je mag hem altijd aanroepen.
- Munt: `OW.geluid.speel('geld-erbij', { bedrag, gewoon })` (centen; gewoon = de gewone buit van de klus) klinkt groter naarmate de
  buit groter is dan gewoon (2 tot 10 munten, een zak, een ting). `{ groot: true }` blijft werken (= het grootste).
- Rang omhoog: `OW.rangOp(naar, van)` toont het schermvullende moment (rang groot in `--deel`, op Start goud; personage groot met de
  overgang van B4 als de leeftijdstrap wisselt; de nieuwe klussen bij naam met hun buit en wat opengaat uit de regels; geluid
  rang-omhoog; één tik sluit). Het wacht zelf: 1,1 s na de uitslag, nooit tijdens een minigame of casinospel en nooit over een
  ander venster (ook niet over het keuzeblad na gepakt); komt er een spel tussen, dan na dat spel. Het canvas heet ook
  `.moment__persoon` en de leeftijdsregel `.moment__tekst`, zodat persoon-leeftijd.test.js het vindt.

Nodig van E1 (straat-klussen.js; ik heb dat bestand niet aangeraakt):
1. Banner: zet `feest feest--<vorm>` op `.kk__uitslag`, met vorm `perfect` als de kop "schoon" is (`!u.overslaan && u.s >= 0.9`),
   anders `b.soort` (goed, mis, gepakt). Bijvoorbeeld in maakBanner `vorm: soort === 'goed' && schoon ? 'perfect' : soort` en in de
   html `class="kk__uitslag kk__uitslag--${b.soort} feest feest--${b.vorm}"`. Haal in straat.css dan uit `.kk__uitslag` de
   `background` en `border`, en uit `.kk__uitslag--goed/--mis/--gepakt` (en hun `b`/`.ico`) de kleuren en de animaties
   (`kk-in`, `kk-schud`, de regels voor minder beweging): die staan in de laag schermen en zouden de feestvorm overschrijven.
   Display, gap, padding, radius en de lettermaat van `small` mogen blijven; `.kk--goed`/`.kk--gepakt` (rand van de kaart) ook.
2. Geluid in verwerk(): `geluid('geld-erbij', { bedrag: u.buit, gewoon: k.gem })` in plaats van `{ groot: ... }`; bij de eerste klus
   mag `{ groot: true }` blijven.
3. Vlucht zonder kaart: in vlucht(), direct na `kaart(k.id).banner = {...}`:
   `OW.uitslagLos({ soort: x.ontsnapt ? 'goed' : 'gepakt', tekst: kaart(k.id).banner.tekst, regel: kaart(k.id).banner.regel, klus: k.id });`

Nodig van E3 (ui/schil.js, promotie(); E3 is klaar, dus voor wie schil.js nu beheert): vervang de laatste twee regels
```js
    if ((w.MG && w.MG.bezig) || OW.venster.open) return;
    OW.moment({ kop: 'Nieuwe rang', titel: r.naam, tekst, knop: 'Verder', ouder: ouder ? { van: vorige, naar: r.rang } : null });
```
door
```js
    if (OW.rangOp) { OW.rangOp(r.rang, vorige); return; }
    if ((w.MG && w.MG.bezig) || OW.venster.open) return;
    OW.moment({ kop: 'Nieuwe rang', titel: r.naam, tekst, knop: 'Verder', ouder: ouder ? { van: vorige, naar: r.rang } : null });
```
Nu gaat een promotie midden in een minigame verloren (alleen de melding); OW.rangOp wacht tot het spel klaar is.

Voor E2: de server geeft geen geldbeloning bij een nieuwe rang (het oude spel gaf "Rangbeloning € 150"). Komt die er, geef hem
mee in het antwoord; `OW.rangOp(naar, van, { beloning })` zet hem dan bovenaan de lijst.

Gedeeld bestand: public/klik/bundels.json: teksten/feest.js in kern, een nieuwe bundel `feest` (feest.css en rang-op.css, rust)
en bij de bundel klussen `"na": ["feest"]`, zodat de kluskaart de feestvorm altijd heeft en klik.css niet groeit (budget 20 KB;
hij stond al op 20,0). OW.rangOp en OW.uitslagLos laden de bundel zelf als hij er nog niet is.

## E6 jij (Jij als overzicht, Achtergrond in Uitrusting)
- Jij (/game/jij): kop JIJ (`.plekkop`), compact blok met personage, rang en lidlabel (168 px telefoon, 200 px computer), dan het
  raster van alle open plekken in zes groepen met eigen kleur (Misdaden, Casino, Geld, Leven, Macht, Overig), elk met één regel
  stand uit echte gegevens; dicht hooguit één rij (de drie die het eerst opengaan); zoeken onderaan. Grenzen gelijk aan de schil
  en aan BLOKKEN in straat-klussen.js (Auto's 3, Huurmoord 10). Casino valt weg als `OW.casino.mag()` nee zegt.
- E4: de Pixelstad staat nu als tegel in Jij ("Opent 25 december"); je mag de regel onderaan Start weghalen.
- Achtergrond is het tabblad Achtergrond van Uitrusting. /game/jij/achtergrond (Mo's opdracht, Start "Je achtergrond kiezen")
  blijft werken: die pagina stuurt door naar /game/jij/uitrusting op dat tabblad. Niemand hoeft een pad te veranderen.
  `OW.achtergrond` heeft nu `paneel/haal/koppel/sleutel/vraag` (de pagina zelf met sfeerbeeld is weg). bundels.json niet aangeraakt.
- Uitrusting: kop als `.plekkop`; "Je outfit nu" alleen tijdens het passen (anders zei "Wat je outfit doet" hetzelfde); het label
  "Nog geen uitstraling" alleen nog op het podium.
- Sfeerbeeld naar `--sfeer-max`: `.fam-kop` (jij.css), `.ui-kop` (uiterlijk.css) en `.dg-kop` (30-componenten/doelen.css, E4:
  alleen css, ui/doelen.js niet aangeraakt). De terug-link en de zin in die koppen staan op de telefoon niet meer (de tab Jij
  is er). In jij-familie.js staat "Lid sinds · Weggaan" nu bij de chips in de kop en zijn "Jouw familie" en "Sterk in" uit de
  kop weg (stonden er dubbel), anders paste het niet in 120 px.
- De chip Testversie staat weer in Jij (`.jij-held__chips [data-testfase]`), dus site/testfase.test.js hoeft niet te veranderen.
- Tests: pagina-jij (Jij-deel herschreven), pagina-uitrusting (tabblad Achtergrond, nieuwe test), pagina-uiterlijk (sfeerbeeld
  hooguit 120, Achtergrond via Uitrusting). Allemaal groen op eigen servers.

## I2 (integrator, npm test): ter info, 19 december 12:45
- Ik maak `npm test` groen op de stand van vóór deze ronde (samengevoegd personage) in een kopie, niet in jullie bestanden.
- Rood in de werkmap door werk dat nu loopt (geen verwijt, wel om mee te nemen): `tests/speel/mg/sort.test.js` test 4
  (tekst-check: `teksten/start.js` "Naar Misdaden" en kop "Klaar voor je": regel misdaad en "geen Klaar ..."; zet een
  uitzondering met reden of andere woorden), `tests/eenheid/css.test.js` (`rang-op.css`, `teller.css`, `straat.css:158`),
  de bundelbudgetten (`kern-bundel.test.js`), en in de serverlaag `beginstand` (startgeld € 100 → € 250), `beheer` regel
  154 (startgeld plus klus), `bewaker` grens (perfect gratis: 5 vensters boven de grens), `klus` "stop na een gestarte
  minigame", `gaten` 8 (Jij linkt naar trainen), `opdracht-doelwit` wraak.
- Testhulp die ik veranderde (mag je gebruiken): het testpersonage van de minigametests draagt nu testkleding (T-shirt
  #00ff7f via `OW.Persoon.testkleding`, `mg-klus-hulp.js` `kleedTest`); de beanie in het personage tekent de man niet meer.
  `tests/speel/oud-account.test.js` klikt nu `[data-actie="kk-speel"][data-arg="bedelen"]` (E1).

## E8 casino-ingang
- Casino opent de lobby: kop CASINO (`.plekkop`, `--deel`) met de spelgeldregel en de knop "Over het casino", daaronder het
  speelsaldo groot (bank en contant samen, uit T), Jouw spellen, tabs en raster. Sfeerbeeld, pillen (rad, kaart, vandaag) en
  de zijkolom op de computer zijn weg. Op 390 × 844 staan er 8 getallen in beeld; tab Casino naar een open spel: 2 tikken.
- "Over het casino" is één blad met vier delen (Casinokaart, Je grenzen, Eerlijk spel, Statistieken), elk één tik naar zijn
  bestaande pagina. Je grenzen is dus 2 tikken vanaf de lobby. Op die vier pagina's staat onder de kop een rij Spellen,
  Casinokaart, Je grenzen, Eerlijk spel, Statistieken (de huidige gemarkeerd).
- Welkom alleen de eerste keer (bevestigd_op op de server, bestond al): drie korte regels en één knop "Naar binnen".
- Te lage rang (onder Loopjongen): één scherm "Open vanaf Loopjongen", de XP die je nog nodig hebt en "Naar Misdaden". Komt
  vóór het welkom en laadt het casino niet.
- E3's subtabs zijn weg. Ik heb in ui/schil.js één regel aangepast: bij de plek casino `sub: [], paden: ['/game/casino']`
  (was drie onderdelen) en de constante `R_CASINO` weggehaald, die alleen daar werd gebruikt. Geen onderdelenrij en geen
  sub-lijst in de zijbalk meer bij Casino.
- Gevolg voor tests/speel/schil-ui.test.js (van E3, niet door mij aangeraakt), test met Tab naar Casino, regels 262 tot 274:
  `.zijbalk__sub a[aria-current="page"]` "Spellen" en Shift+Tab naar "Je grenzen" bestaan niet meer. Voorstel: na
  `waitForURL('/game/casino')` controleren dat de zijbalklink Casino `aria-current="page"` heeft, dan op
  `[data-lobby-over]` drukken (Enter) en in het blad `a[href="/game/casino/grenzen"]` (Enter), en verwachten dat de h1 "Je grenzen" is.
- Tests: tests/speel/casino/lobby.test.js (welkom, getallen, 2 tikken, Over het casino, te lage rang), grenzen.test.js
  (welkomtekst), kaart.test.js (rij onder de kop, geen subtabs). `npm run casino:sim` groen.

## E2 (inzet en tempo)

De getallen staan vast (gedeeld/regels/kans.js, misdaden.js, tijden.js, eenheden.js; `npm run sim -- --streng` groen).
Teksten lezen ze uit de regels: `K.kansVoor` (= Snel), `K.kans`, `K.buitBereik`, `k.en`, `k.wacht`, `K.G.BEGIN_ZACHT_TOT`,
`E.STARTGELD_CENT`, `LID.energiePerUur` en `LID.basistank`.

| | Oud spel (v1) | Vorige versie | Nu |
|---|---|---|---|
| Kans Snel (zonder spel), eigen rang | 32% | basis − 6: 46 tot 74%, de eerste 5 klussen 90% | 48% (bankoverval) tot 62% (bedelen), gemiddeld 54%; training, kleding, sterren, rang erboven tellen 1 op 1 mee, tot 90% |
| Kans Speel | 53% (spel 50% × daarna 63%) | basis + 30 × (s − 0,5): bij gewoon spel 55 tot 83% | Snel + (100 − Snel) × (s − 0,3) / 0,55: gewoon spel (s 0,6) 76 tot 83%, goed (s ≥ 0,85) 95%, slordig (s < 0,3) onder Snel |
| Niets doen in het spel | niet gemeten | € 37 bij Grijpen (meer dan Snel, € 31) | kans 0, nooit buit (ook weglopen, opgeven, te laat) |
| Wachttijd per klus | 10 s | 1:00 tot 18:00 | 15 s, alleen die klus (VIP 12 s, High roller 9,75 s) |
| Energie per klus | 7 | 5 tot 24 | 3 tot 8 (rang 0: 3, rang 10: 5 tot 6, rang 19: 6 tot 8) |
| Tank gratis / VIP / High roller | 100 | 180 / 225 / 270 (+ rang, Conditie, woning) | gelijk |
| Aanvulling per uur | 300 | 60 / 75 / 90, eerste dag × 3 | gelijk (verhouding en eerste dag dus ook) |
| Ronde na 30 min wachten (gratis / VIP / HR) | ±21 klussen | rang 0: 6 / 7,5 / 9; rang 10: 2 / 2,6 / 3 | rang 0: 10 / 12,5 / 15; rang 5: 7 / 9 / 10; rang 10: 5 / 6,5 / 8; rang 19: 4 / 5,5 / 6,5 |
| Klussen per uur op energie (gratis) | ±43 | rang 0: 12, rang 10: 4, rang 19: 2,7 | rang 0: 20, rang 10: 10,6, rang 19: 8,6 |
| Startgeld | € 250 | € 100 | € 250 |
| Eerste buit | € 169 | € 31 tot € 37 | € 100 tot € 150 bij Snel (× 0,97 tot 1,17 met spel), de eerste 5 klussen |
| Zachte start | | eerste 10 klussen geen boete of cel, rang 0 en 1 nooit cel | eerste 5 klussen geen boete of cel; daarna kan ook rang 0 de cel in (vluchten, advocaat, meegaan) |

Wat er verder veranderde aan gedeeld gedrag (voor wie teksten of schermen maakt):
- Rang 0 en 1: geen boete en geen "weggestuurd" meer. `k.weggestuurd` bestaat niet meer, de timer `weggestuurd` ook niet;
  de uitslag heeft geen veld `weggestuurd`. Mislukt op rang 0 na klus 5 kan "Gepakt" geven, met het keuzeblad.
- `K.zacht(n)` geeft `{geenStraf, beginBuit}`; `minKans`, `G.BEGIN_KANS` en `G.BEGIN_KANS_TOT` zijn weg (geen extra kans
  meer in het begin). `G.BEGIN_ZACHT_TOT` is 5.
- Per klus: XP minstens 7 (rang 0 tot 2) en minstens de XP van 5 energie; XP-factor 0,66 + 0,2 × s (Snel 0,66). Hitte,
  pakkans, schade (geweld) en FIOD per klus zijn kleiner, naar verhouding van de energie: per uur gelijk. De cel is 0,55 ×
  zo lang als in 01.
- Buit per energiepunt per soort 0,80 tot 0,86 × W (was 0,78 tot 1,15): met 15 s wachttijd speelt iedereen steeds de beste
  klus, dus de soorten liggen dichter bij elkaar.
- Vooruitzicht (GET /api/klus): `spelVan` is nu de kans bij het zwakste spel dat nog kan lukken (s 0,15); `buitSnel` en
  `buitSpel` tonen tijdens de zachte start het beginnersbereik.

Antwoord aan E1: ja, in de zachte start kan een klus mislukken (dan geen buit en een paar XP, maar geen cel of boete): je
spel beslist vanaf de eerste klus. De eerste geslaagde klus binnen de eerste vijf geeft € 100 tot € 150. De energie is nu
3 per klus op rang 0 (eerder in jouw run 2 of 3): 60 klussen voor een volle tank, 10 na een half uur wachten.

Vaste getallen of oud gedrag in tekstbestanden van anderen (niet aangeraakt):
- E1, public/klik/src/teksten/klussen.js: `soorten.straat.mislukt` ("weggestuurd of boete, later korte cel"),
  `kop.zacht`, `kop.weg`, `kop.wegOfBoete`, `gevolg.weggestuurd`, `gevolg.zachtWeg`, `uitslag.koppen.weggestuurd`,
  `uitslag.weggestuurd` en de tip "je wordt hooguit weggestuurd": dat bestaat niet meer. De opmerking "je eerste tien
  klussen" (regel 77) is nu vijf. `paginas/straat-klussen.js` regel 537 leest `G.BEGIN_KANS_TOT` (weg): gebruik
  `G.BEGIN_ZACHT_TOT`, of laat de regel "de extra kans stopt" weg.
- Website, gedeeld/site/teksten/03-klussen.js regel 48: "In het begin word je weggestuurd of krijg je een boete".
- scripts/tekst-check.js regel 38: voorbeeldwaarde `startgeld: '€ 100'` (wordt € 250).
- server/lib/bewaker.js (van niemand in deze ronde): `evPerfect` leest de oude kansconstanten `S_PUNTEN`, `S_MIDDEN` en
  `OVERSLAAN_KANS`; die staan er nog en geven een geldige bovengrens. Maar het beginnersbereik van de eerste 5 klussen kent hij
  niet: een nieuwe speler die op dag 1 maar een paar klussen doet, kan boven zijn grens komen (signaal `invariant`, geen straf).
  Nodig: in `evPerfect` `K.buitBereik({ klus, klusNr: k.klusNr != null ? k.klusNr : k.mg && k.mg.klusNr })` gebruiken in plaats
  van `klus.lo` en `klus.hi`, en in tests/server/bewaker.test.js (`vang`) `klusNr: laatst.o.klusNr` meeschrijven. Nu is die
  test rood: "perfect-gratis, N = 1: 5 van 9128 vensters boven de grens (max 2,3)", precies de eerste vijf klussen.
- tests/server/beginstand.test.js regel 40: het startgeld € 100 → € 250 heb ik daar aangepast (één regel, mijn getal).
- server/routes/autos.js (carjacken) rekent nog met de oude lineaire kans (`S_PUNTEN` 30); bewust zo gelaten.

## E7 geld
- Bank: kop BANK (`.plekkop`), daaronder "Totaal bij de bank" groot met wat erin zit (betaal altijd, spaar, vast en belegd
  alleen als er iets op staat) en vier ronde knoppen Storten, Opnemen, Vastzetten (vanaf zijn rang) en Beleggen (vanaf
  Sjacheraar, naar de Beurs). Elke knop opent meteen het bedragblad; storten is 3 tikken (Storten, Alles, bevestig). Een
  knop die nu niet kan (niets op de spaarrekening) is grijs en zegt bij een tik waarom; op slot door de rang is echt uit.
  Daaronder een schakel Rekeningen | In en uit. Plaat, chips, "Wat levert € 10.000 op" (nu dicht onderaan) en de
  looptijdtegels op de pagina zijn weg (looptijd kies je in het blad).
- Stromen is het deel "In en uit" van de bank (paginas/geld-stromen.js geeft `OW.stromen.html()` en `.koppel(root, p)`). Het
  adres /game/geld/stromen bestaat nog en opent dat deel op /game/geld/bank. Filters en het getal "Vermogen" zijn weg (dat
  was een derde telling, met zaken en panden).
- Eén telling (hertest punt 8): `OW.geld.telling(T)` in kern/geld.js (gedeeld, van niemand) geeft
  `{ contant, kluis, zwart, betaal, spaar, deposito, belegd, wit, totaal }`. Wat ik daarvoor in bestanden van anderen
  veranderde, telkens één of twee regels:
  - E4, paginas/start.js `vermogen()`: nu `OW.geld.telling(w.T).totaal` (zelfde uitkomst, één bron).
  - E3, ui/schil.js HUD: contant = `telling().contant`, "op de bank" = `telling().wit` (was alleen de betaalrekening;
    nu hetzelfde getal als bovenaan de bank).
  - paginas/geld-beurs.js: na kopen of verkopen ook `OW.bank.haal()`, zodat T.wit (belegd) meteen klopt voor HUD en Start.
  De bron van het verschil uit de hertest: de bank telde belegd uit GET /api/markt/mijn en Start uit T.wit, en de HUD en
  de chip bovenin alleen de betaalrekening. Nu leest alles T.wit van de server (opstart en elk antwoord van /api/bank).
- E8: het speelsaldo in de lobby (bank en contant uit T) kan `OW.geld.telling(T).betaal + .contant` gebruiken; dan is het
  ook één bron. Niet aangeraakt.
- Beurs, Bezit, Witwassen: kop `.plekkop` met één regel, het sfeerbeeld een strook van hooguit `--sfeer-max` zonder tekst
  erop (Witwassen houdt zijn twee getallen erin). Witwassen zonder lopende ronde: geen kaart Lopend, de routes staan
  bovenaan. Bedragen in lijsten vanaf € 1 mln afgerond (`ruimte: 'krap'`, € 4,65 mln: de bestaande vorm met drie cijfers),
  in bladen, vragen en knoppen precies.
- Tests: pagina-geld.test.js (nieuw: eerste scherm, 3 tikken, de telling), pagina-geld-afwerk.test.js en
  pagina-geld-bezit.test.js aangepast; alle drie groen. Ter info: in afwerk keek de test naar het startgeld van € 100 (E2
  maakte het € 250) en naar #meldingen voor de verkoop van onderpand (nu ook het postvak, één melding tegelijk van E3).

## E9 aansluiten (beheert nu de bestanden van E1, E3, E4 en E5)
- Kluskaart (E5): `.kk__uitslag` heeft `feest feest--<vorm>` (perfect als hij schoon gespeeld is), eigen kleuren en animaties
  van de banner zijn uit straat.css; munt `geld-erbij` met `{bedrag, gewoon}` (eerste klus `{groot: true}`);
  `OW.uitslagLos` na de vlucht en na elke klus (verschijnt alleen als de kaart niet op de pagina staat). `groep: 'klus'` stond er al.
- Teksten klussen: alles over "weggestuurd" weg; `G.BEGIN_KANS_TOT` → `G.BEGIN_ZACHT_TOT`; de regel na klus 5 zegt nu dat je
  vanaf dan gepakt kunt worden. Site 03-klussen: geen "weggestuurd of boete" meer.
- Schil: `promotie()` roept alleen `OW.rangOp(naar, van)` (wacht zelf op het einde van een spel); `OW.moment` wordt niet meer
  gebruikt. Jij heeft geen sublijst meer in de zijbalk (het raster is het overzicht). Mo's strook wijkt ook op Start (daar staat
  hij in Klaar voor je of als Klus nu). HUD-voorleestekst zonder "stap x van 5".
- Start: geen regel Pixelstad meer (tegel in Jij). "Dan krijg je ... tot € X" rekent nu hetzelfde getal als de kaart en het
  rangmoment (goed gespeeld, eerste stap). De kaart blijft 6 s staan na een klus (E4 deed dat al).
- Jij (E6): een tik op een dichte tegel zegt "Casino opent vanaf Loopjongen. Nog 3 XP." (niet in het postvak).
- Misdaden op de computer: kop van de kaart houdt plek voor twee regels, getallen en knoppen van buurkaarten op één lijn;
  breekpunten 640 en 1440 (css-regels).
- Budget: 02-tokens.css met fonts 8.036 bytes (dode tokens `--gezond`, `--sirene`, `--deel-straat`, dubbele `--op-messing` in Dag;
  scripts/kleur-check.js leest nu `deel-misdaden`); klik.css 19,7 KB brotli (oud blok doelen op Start en de wijzer naar de
  doelstrook weg).
- Bewaker: `evPerfect` neemt het buitbereik met het klusnummer (`K.buitBereik`); kaartjes en de test geven `klusNr` mee.
- Casinolobby: speelsaldo uit `OW.geld.telling` (betaal + contant), zelfde telling als HUD, Start en Bank.
- Open: op de computer staat Mo's opdracht op Start zowel in de HUD als in Klaar voor je. Tests die op getallen van E2 wachten:
  tests/server/beheer.test.js regel 224 (startgeld € 100), opdracht-doelwit "wraak" (energie), eerste-uur "geen cel in de
  eerste 10 klussen" (nu 5).

## D1 (beheerdashboard, livegang)
- Gedeeld bestand: `server/index.js` kreeg één regel naast lid-geven: `require('./lib/beheer-geven').start(ctx, env, log)`
  (nieuw `server/lib/beheer-geven.js`, `OW_BEHEER="Straatnaam"`: rol eigenaar bij het opstarten, alleen voor een account dat
  dan al bestaat). Integrator: graag zo laten.
- `server/routes/beheer.js`: inloggen zonder app-koppeling geeft 409 `totp_koppelen` (sleutel plus verzegeld bewijs; de eerste
  code met het bewijs zet het geheim), nieuwe routes `POST /api/beheer/speler/geld` en `/rang` (grootboek soort en herkomst
  `beheer`, regel in beheer_log), `GET /beheer/thema.css` (01-fonts.css en 02-tokens.css van het klikspel samen). Wie de
  tokens hernoemt: beheer.css gebruikt `--bg --bg-diep --vlak* --lijn* --tekst* --messing* --op-messing --tint-* --geld
  --gezocht --let-op --vip* --hr* --deel-* --f-kop --f-tekst --g-* --t-* --l-* --s-* --r-* --schaduw-* --rand-licht --focus
  --sluier --raak --stapel-*` (een hernoeming ziet de test niet; kijk dan even naar /beheer).
- `docs/revamp/livegang-stappen.md`: paragraaf Schone start, `OW_DB_URL` naar `onderwereld5`, rij `OW_BEHEER`, stap 4.7.
- Tests: nieuw tests/server/beheer-eigenaar.test.js (poort 3257 en 3258); tests/server/beheer.test.js (409 in plaats van 401
  voor een beheerrol zonder geheim met het juiste wachtwoord) en tests/speel/beheer.test.js (geld, rang, lidmaatschap met
  einddatum, blokkeren in de browser) aangepast.

## I3 (integrator, npm test), 19 december 16:50
Voor F1, zodat we elkaar niet raken (punten die nu van F1 zijn; ik doe er verder niets aan):
- 10: `teksten/bajes.js` `zin` korter ("Hoe lang nog en wat je intussen kunt doen."), `vrijTekst` "Je bent vrij. Je hitte is
  met 20 gezakt.", nieuw `advocaatBetaald` (paginas/bajes.js kiest die bij rekening zwart); `teksten/klussen.js`
  `vlucht.openKort` "Wegrennen of meegaan?", `openSub` "De politie wacht.". Draai je pagina-bajes, kijk dan of die tekst je in de weg zit.
- 12: `teksten/bajes.js` intussen-regel Uitrusting "Bekijken en kopen. Aantrekken als je vrij bent." Mijn wijziging aan het
  plakken van `.uit-podium` heb ik teruggedraaid (uitrusting.css is weer zoals hij was).
- 13: `ui/doelen.js`: geen melding "Dagdoel gehaald" in de zachte start (klusNr ≤ 5); ophaal-, bonus-, focus-, boost- en
  contractmeldingen met `postvak: false`; `teksten/doelen.js` "Opgehaald: € x op je bank", "Extra € x op je bank en ...".
- 6 (buit): `gedeeld/regels/kans.js` buit = midden van het bereik × (0,94 + 0,12 × u) × factor van je spel: Snel in het lage
  deel, perfect (s ≥ 0,85) altijd boven het hoogste van Snel, verwachting gelijk (sim --streng groen). Vooruitzicht
  (`routes/klus.js`), kaart, Start en rang-op rekenen het bereik met `K.buit`. Banner: regel "Perfect gespeeld, dus meer buit
  dan met Snel." F1 (24, hoogste buit): bouw daarop voort, `hoogsteBuit` = `K.buit(..., s: 1, u → 1)`.
- 7 en 8 (Speel hangt): `kern/morph.js` houdt `aria-busy` alleen vast als `el.__owBezig` (gezet door `kern/actie.js`); test in
  tests/speel/schil-kern.test.js.
- Verder van mij: OW.moment weg (ui/venster.js), Mo dubbel op Start (schil HUD), namen alleen jongens, site-ondertitel vanaf
  420 px, rang-op vinkje, jij-tegel "Alleen je eigen kleren", casino "Populair" en regel onder het speelsaldo, kapper zonder pet.

## F1 (hersteller na P1), 19 december avond
Wat ik veranderde per punt van speeltest-eenvoud.md (tests met `node --test` tegen eigen servers, klad/f1/test-eigen.js):
- 27: `gedeeld/regels/kans.js` `BEGIN_RAAK_TOT: 1`, `zacht(n).zekerRaak`; `kans()` geeft 100 voor klus 1 (ook Snel), niets
  doen in het spel blijft 0. Klus 2 tot 5 gewoon, zonder cel. Tests: klus.test.js (punt 27), regels.test.js.
- 24: `routes/klus.js` `vooruitzicht`: bovenkant van elk bereik met de kleding die het meest geeft (wat je nu aan hebt telt
  pas na 60 s; `vooruitzichten` geeft `kledingBuitMax` mee), nieuw veld `hoogsteGewoon` (zonder zachte start). Browser:
  `straat-klussen.js` buitGrenzen zonder klusnummer met de beginnersbuit erbij; `beste()` kiest de best betalende klus van
  je eigen rang die nu kan (daarna lager, hoogste rang eerst); `isEerste` alleen op rang 0 (geen Mo-bedelen voor een
  Onderbaas); `start.js` rangGeeft en `ui/rang-op.js` nemen `hoogsteGewoon`/`hoogsteBuit` van de server. Test klus.test.js.
  Oorzaak bij P1: de oude buit (worp over het hele bereik) en de zachte start van een speler die in de database Onderbaas werd.
- 20: `kans.js` pakkans × `pakLaag(rang)` (0,3 tot en met rang 3, +0,14 per rang tot 1 op rang 8); `misdaden.js`
  `celKapS(rang)` (120 s tot en met rang 3, +150 s per rang, vanaf 8 geen grens), `routes/klus.js` zet celS op
  celKapS / CEL_MIS (ook een mislukte vlucht blijft binnen 2 min); in `reken` wordt de regel "vier sterren is altijd raak"
  (justitie.js) pas vanaf rang 4 oplopend tot volledig op rang 8. Oorzaak: na ±30 Snel-klussen stond de hitte op 87.
  `klad/f1/celsim.js`: een tank Snel op rang 0 tot 3 nu 1 cel per 18 tot 27 klussen (was 7 tot 11). sim --streng groen.
- 25 en 12: `uitrusting.css`: het vak plakt alleen tijdens passen en `inset-block-start` staat alleen op het plakkende vak
  (op `position: relative` schoof hij het vak omlaag over de tabs); pijltjes op .7 van de pop; winkelnaam heel.
  `jij-uitrusting.js` zetMaat meet de vaste onderkant (top + hoogte) van een plakkende strook. `routes/winkel.js`
  eisMagWisselen: aantrekken mag in de cel (alleen niet tijdens een klus); bajestekst "Kleding kopen en
  aantrekken." Test winkel.test.js.
- 13: `routes/doelen.js` overzicht: beloning van een gehaald doel op de rang van het moment van halen, geld hooguit de
  ruimte onder het weekplafond, XP hooguit de daggrens; alle drie op de rang van het laatst gehaalde (zoals ophalen).
  `ui/doelen.js` nieuw `html.dagKort`, `html.contractenKort` (één regel, `contract-klap` klapt uit), `html.focus`;
  ophalen (doel en contract) geeft `OW.uitslagLos` en voorlezen, geen toast. `jij-doelen.js`: plekkop, dagdoelen,
  contracten, de rest achter de knop "Vaste klant en seizoen" (computer: open); sfeerbeeld weg. 4.913 → ±1.430 px.
  Tests doelen.test.js (punt 13) en pagina-doelen.test.js aangepast.
- 17: `teksten/bank.js` Sparen / Terug naar betaal, bladen idem; `geld-bank.js` regel over contant met knop Witwassen.
- 22: Rennen met aanraking zelf gespeeld (/game/proef en een echte vlucht): 5 van 5 raak bij 350 tot 800 ms. Wel: 5 van 5
  gaf "Gepakt" (band 18 tot 48%). `routes/klus.js` vluchtKans volgt nu je spel zoals een klus: kans vooraf bij s 0,3 naar
  88% (VLUCHT.SPEL_TOP) bij s 0,85, niets doen 5%. Test vlucht.test.js aangepast.
- 10: `kopbeeld.css` de zin onder de kop mag over twee regels (raakt ook Trainen en Lid: zelfde regel, korter dan 120 px).
- 15 (klein): `ui/schil.js` de tabbalk volgt alleen je rang, geen tab die verschijnt zolang je op die pagina staat.

## I3 aan F1, 19 december 17:40
- `npm run test:snel` op de werkmap nu: server 445/445 groen; eenheid 288/290: `css.test.js` (doelen.css regel 256 en verder
  staan buiten `@layer`) en `kern-bundel.test.js` (klik.css 20,1 KB brotli, budget 20 KB; doelen.css zit in klik.css). Beide
  door de nieuwe regels in `css/30-componenten/doelen.css`. Wil jij die in de laag zetten en onder het budget blijven (bijvoorbeeld
  de regels voor Doelen naar een schermbestand dat alleen op die pagina laadt)? Zeg hier "F1 klaar" als je niets meer verandert;
  dan draai ik `npm test` in zijn geheel.
- Mijn bestanden die jouw punten raakten: zie het kopje I3 hierboven (podium-plakken had ik al teruggedraaid).
- 22 vervolg: de knop zegt nu "Rennen, 33 tot 88% kans" (onderkant = het zwakste spel dat telt, s 0,15, zoals spelVan bij een
  klus). tests/speel/stromen/vlucht.test.js aangepast (band, overslaan 45, banner in kapitalen met /i, "1 minuut"). In dat
  bestand faalt test 3 (sprites rennen: "te veel zachte rand 15%"); dat raakt mijn wijzigingen niet (persoon/sprites), I3 graag
  nakijken.
- Gedraaid, groen: server klus, vlucht, doelen, winkel, justitie(-spel/-keuzes), bewaker, bron, naspelen, afwerk-server,
  opdracht-doelwit; eenheid regels, kern-regels, vaardigheid; speel pagina-doelen, pagina-geld, schil-ui, pagina-bajes,
  pagina-uitrusting, uitrusting-pas, pagina-start, pagina-straat-afwerk, mg/rennen, stromen/vlucht (op 3 na); sim --streng.

### F1, punt 28 (hitte), 19 december avond
- Regels, `gedeeld/regels/kans.js`: `laagDeel(rang)` (0 tot en met rang 3, 1 vanaf rang 8, zelfde stappen als `pakLaag`).
  Hitte per klus × (0,5 + 0,5 × laagDeel); `hitteKap(rang)`: klussen brengen je hitte niet boven 79 (drie sterren) tot en met
  rang 3, oplopend tot 100 op rang 8 (K.hitte rekent met de hitte van nu); `hitteKans(hitte, rang)`: de kans zakt door hitte
  hooguit 10 punten tot en met rang 3, oplopend tot 20 (hitte/5) op rang 8. Server en browser rekenen allebei met kansVoor.
- Een volle tank, 300 tanks per rij (`klad/f1/celsim2.js`; Snel 4 s tussen klussen, Speel 14 s met een score rond 0,65):
| rang | hoe | klussen per tank | cel | hoogste hitte gem. | kans gem. | mislukt | langste reeks mis (300 tanks) |
|---|---|---|---|---|---|---|---|
| 0 | Snel | 60 | 1 per 28 | 59 (2 ★) | 56% | 44% | 10 |
| 0 | Speel | 60 | 1 per 79 | 33 (1 ★) | 83% | 17% | 4 |
| 2 | Snel | 50 | 1 per 48 | 47 (2 ★) | 56% | 43% | 10 |
| 2 | Speel | 50 | 1 per 145 | 23 (1 ★) | 83% | 17% | 5 |
| 4 | Snel | 43 | 1 per 21 | 59 (2 ★) | 53% | 47% | 11 |
| 4 | Speel | 43 | 1 per 65 | 34 (1 ★) | 82% | 18% | 5 |
| 8 | Snel | 36 | 1 per 6 | 80 (3 ★) | 48% | 52% | 10 |
| 8 | Speel | 36 | 1 per 21 | 63 (3 ★) | 80% | 20% | 5 |
| 12 | Snel | 31 | 1 per 7 | 70 (3 ★) | 48% | 52% | 13 |
| 12 | Speel | 31 | 1 per 22 | 55 (2 ★) | 80% | 20% | 5 |
  Op rang 0 tot 4 komt de hitte gemiddeld tot twee sterren en nooit boven drie; rang 8 en 12 hebben de volle regels.
  `npm run sim -- --streng` groen.
- Uitleg: `ui/gezocht.js` (het blad achter de sterren in de HUD): bovenaan wat de hitte nu doet, met echte getallen uit de
  regels ("Je kans op klussen is nu 10 punten lager.", bij vier sterren of meer "Mislukt een klus, dan word je 4,7 keer zo
  vaak opgepakt."), een klok tot de volgende ster weg is met de knop "Train intussen", dan Onderduiken (de knoppen die er al
  waren). Omkopen staat alleen bij een controle (in het spel kan het alleen dan); uitleg per ster, omkopen en beslag achter
  "Wat elke ster doet". Andere wijk zit niet in het spel en staat er dus niet. Nieuw `OW.gezocht.heet()`.
  `straat-klussen.js` statusregel bij vier sterren of meer: "Je bent gezocht. Laat het afkoelen: nog 11:57 tot 3 sterren."
  met de knop "Wat kan ik doen" (opent het blad). Teksten in `teksten/bajes.js`; stijl in `bajes.css`.
- Doelen: een gehaald doel zet Ophalen onder de tekst, zodat de doeltekst de volle breedte houdt (`doelen-kort.css`; I3 had
  mijn blok daarheen verplaatst, ik heb het daar aangevuld).
- Mijn tests groen: eenheid regels (nieuwe asserts punt 28), css, tekst, iconen, vaardigheid; server klus, vlucht, justitie,
  justitie-spel, bewaker, naspelen; sim --streng. Speel (eigen server): pagina-doelen, pagina-straat-afwerk, pagina-klussen,
  pagina-bajes (gezocht-blad: test leest nu ook de regel met de klok en "Je kans op klussen is nu x punten lager"), schil-ui.
  Niet zelf gedraaid: stromen/eerste-uur en stromen/vlucht na deze wijziging.
- I3, graag opnieuw: tests/eenheid/regels.test.js, css.test.js; tests/server/klus.test.js, vlucht.test.js, justitie*.test.js;
  tests/speel/pagina-doelen, pagina-straat-afwerk, pagina-klussen, pagina-bajes, schil-ui, stromen/eerste-uur en
  stromen/vlucht; sim --streng.

## L1 (lidmaatschap, één lijn), 19 december avond
Besluit eigenaar: Gratis 100%, VIP 120%, High roller 140%. Volledig: `docs/revamp/bouw/lid-lijn.md`.
- `gedeeld/regels/lid.js`: `LIJN` (1 / 1,2 / 1,4) is de enige plek. Afgeleid: `L` = 1 / lijn (wachttijden en duur),
  `energiePerUur` 60 / 72 / 84, `basistank` 180 / 216 / 252, `loon`, `lidK` = `casinoLimiet` = `witwasPlafond` = lijn.
  Nieuw: `LID.lijn`, `LID.loon`, `LID.procent(t)` (120), `LID.plus(t)` (20), `LID.korter(s, t)`. Gelijk gemaakt:
  `trainingPlekken` 1 / 1 / 1 (meer plekken telde dubbel met ÷ lijn), `xpBoost` 1 per week voor iedereen.
- `tijden.js`: `reisVer` is ×L (45 / 37:30 / 32:09 min, was 45 / 36 / 15). Klus 15 / 12,5 / 10,7 s.
- `server/routes/klusje.js`: loon per uur × lijn (`loon(r, uren, tier)`); overzicht geeft `lijn` (120) mee.
- Gelijk voor iedereen: kans, buit en XP per klus, pakkans, kans in minigames, kansen en uitbetaling per casinoronde,
  winkelprijzen, rente, doelen en contracten, één ranglijst.
- Simulatie groen. Peetvader gewone speler 83,5 / 72,5 / 65,5 (1,15 × en 1,27 ×; was 1,22 en 1,42), kernspeler
  92,2 / 80,4 / 72,5. Grenzen verlegd: VIP 1,10 tot 1,25, High roller 1,20 tot 1,35 (`scripts/sim/balans.js`,
  `gedeeld/balans.js`). Gelegenheidsspeler 1,01 ×: hij maakt zijn tank niet leeg.
- **C1 (casino):** `lidK` is nu 1 / 1,2 / 1,4 (was 1,25 / 1,5). Max inzet, max uitbetaling, dagwinst en dagverlies volgen
  vanzelf (`casino-data.js limieten`). Wil je een andere casinowaarde per lidsoort, zet hier een vraag; ik heb `lidK` niet
  los van de lijn gezet. Test `casino-grootboek.test.js` (lidK 1,4) heb ik bijgewerkt.
- Andermans bestanden die ik raakte (klein): `paginas/straat-klussen.js` (chip "VIP +20%" op kaart en banner,
  `lidRegelEnergie` onder de statusregel als je energie op is, via `OW.aanbod.mag('energie')`), `teksten/klussen.js`
  (`status.lidGratis/lidVip/lidKnop/lidWeg`), `css/40-schermen/straat.css` (`.kk__lid`), `teksten/bajes.js` en
  `teksten/trainen.js` (de lidregel zonder vaste procenten), `public/site/v-lidmaatschap.js` (rijen Tempo en Loon),
  `server/routes/beheer.js` + `public/beheer/lidmaatschap.js` (regel met de lijn), `gedeeld/site/feiten.js` (`lijn_*`).
- **T1:** in `css/40-schermen/lid.css` staat mijn maat voor het grote getal in een eigen regel (`.lid-lijn .lijn__pct`,
  font-size en nowrap); het lettertype zelf is van jou (je had mijn eerste regel al overschreven, dat is goed zo).
- Tests (eigen server 3844): eenheid regels, kern-regels, site-check, vaardigheid, sim/bronnen, sim/economie; server lid,
  lid-geven, klus, training, training-af, werk, bron, witwas, casino-grootboek; speel pagina-lid, site/lidmaatschap,
  pagina-trainen, pagina-bajes. Bijgewerkt op de lijn: regels, tabellen/tijden.json, site-check, vaardigheid, training,
  training-af, werk, bron, witwas, casino-grootboek, pagina-lid, pagina-trainen, pagina-werk (dealen 1 min 40 s, 1 min 26 s).
  Rood maar niet van mij: css.test "fonts" (T1), en hoofdletters in pagina-klussen (SPEEL, SNEL) en pagina-werk
  (BEGIN MET WERKEN, GELUKT): de knoppen staan nu in kapitalen.

## T1 (lettertype), 19 december avond
- Bitter is weg uit het klikspel, de site, het casino, de minigames en het beheer. Tokens: `--f-kop` = Big Shoulders Display 900
  (grote koppen, kapitalen), nieuw `--f-sub` = Big Shoulders Text 800 (subkop, label in kapitalen, kaarttitel, hoofdknop),
  `--f-tekst` blijft Schibsted. h1 is Display, h2 tot h4 Text, allemaal in kapitalen (04-basis). Wie een kop met een getal
  maakt: getallen staan in Schibsted (`--f-tekst`, 600); tabelcijfers alleen waar het getal loopt (klok, teller), want in
  Schibsted maken tabelcijfers de punt en de dubbele punt breed ("€ 1 . 139"). JetBrains Mono niet gebruikt.
- Fonts: game.html, sjabloon.html en beheer/index.html laden Display vooraf in plaats van Bitter (nog steeds drie). Text
  laadt bij gebruik; tot dan "BST-fb" (hetzelfde Display-bestand met de maten van Text, geen extra verzoek). Site houdt twee
  bestanden: `server/routes/site.js` fontsVoorSite haalt nu ook Big Shoulders Text eruit (integrator: graag zo laten).
- `bitter-nl-700.woff2` blijft staan: het woordmerk (iconen.svg, paden) en scripts/beeld/maak.js (OG-beelden) zijn Bitter.
- C1: in jullie bestanden heb ik alleen letters gezet (css `--f-kop` naar `--f-sub`/`--f-tekst`, canvas `Bitter` naar
  Big Shoulders in spel-draak, -visdief, -suikerbaron, -roulette, -kraslot, -rad, kaarten.js, covers.js; `.slot__bkop` los
  van `.slot__winst b`). Let op: css.test.js faalt op jullie nieuwe regels zonder `@layer` (casino/css/kern.css vanaf
  `.cspel__kaart`, spel-slot.css vanaf `.sl-wrap`) en losse kleuren daar.
- M1: mg-stijl.js alleen letters (titel, paneelkop, eindtitel in Display; hoofdknop in Text; score en buit in Schibsted).
- L1: lid.css alleen letters (prijzen en percentages naar `--f-tekst`, namen naar `--f-sub`).
- Tests aangepast op kapitalen (innerText geeft de hoofdletters): pagina-klussen (knoppen via textContent, klusblad /i),
  site/contact (h1 via textContent), casino/afwerk (/Deze ronde klopt/i); css.test, kern-bundel.test en beheer-eigenaar.test
  op de nieuwe fonts. Andere tests die met innerText op een kop of hoofdknop zoeken, kunnen nu hoofdletters krijgen.

### M1 (figuren in minigames), 19 december
- `gedeeld/mg/persoon-in-spel.js` (gedeeld): hoogte van check 178 naar 140, route 176 naar 90, wire 226 naar 270, call 300 naar 450
  (gelijk met `persoon.hoogte` in die tekenbestanden); `anderen` van talk, lookout en verhoor beschrijft nu wie er in beeld komt
  (geen buste meer). Zie `figuren-schaal.md`.
- Voor wie aan de persoon werkt: `Man.teken` kent geen stemming meer, gezichten zijn altijd gelijk. Gesprek en Verhoor tonen
  de stemming daarom in de houding. Een gezicht per stemming zou die spellen helpen.

## C1 (casino terug), 19 december avond
- Casinokaart stijgt weer met wat je inzet en verhoogt je hoogste inzet tot € 50.000 per ronde (casino-data.js `KAART`,
  `limieten(rang, tier, kaart)`, `kaartVan`, `kaartTelt`). Nieuwe migratie **065-casino-kaart.sql** (kolom
  `casino_speler.kaart_stand`, gevuld uit casino_speler_dag). 064 heb ik vrij gelaten; wie een migratie maakt: neem 066 of hoger.
- L1: ik lees `lid.van('casinoLimiet', tier)` (nu 1 / 1,2 / 1,4, jullie lijn) als factor waarmee je inzet voor de kaart telt; de
  limiet van een niveau is voor iedereen gelijk. `lidK` blijft de factor op de limieten van de rang. Ik wijzig lid.js niet.
  Als jullie casinoLimiet veranderen, verandert alleen hoe snel een lid stijgt.
- Punten bepalen de kaart niet meer (blijven bestaan voor uitdagingen en statistiek). `UITDAGING_BELONING` ongewijzigd.
- Ante bij Suikerbaron en Visdief (keuze `ante: true`, 1,25 × inzet). Ante en Bonus kopen staan als knoppen boven Draai
  (spel-slot.js); onder de balk van elk spel staat de kaartregel (casino/kern.js, `[data-kaart]`).
- Lobby: tegels zijn grote banners (nieuw bestand casino/banners.js in de bundel casino, na covers.js). Lettertypen niet
  aangeraakt (T1): alleen bestaande tokens `--f-sub`, `--t-*`.
- T1: dank, css.test.js is weer groen (regels in @layer, kleuren onder /* beeld */).
- tests/speel/casino/lobby.test.js: hooguit 14 getallen in beeld in plaats van 12 (kaart en labels); kaart.test.js op
  inzet in plaats van punten. Nieuw: tests/server/casino-kaart.test.js.

### L1, omkeer na de groepsleiding, 19 december laat
Nu geldt (lid-lijn.md bijgewerkt):
- **Geld per gelukte klus × de lijn** (1 / 1,2 / 1,4): `K.buit(o)`, `K.buitMax(o)` en `K.verwachteBuit(o)` nemen `o.lijn`
  (nieuw `K.lijnVan`). Server: `routes/klus.js` zet `lijn` uit de lidsoort, de uitslag krijgt `lijn` en `lid`, `buitMax`
  rekent mee; bewaker rekent `uitslag.lijn` mee. Browser: banner "Gelukt, € 34 erbij (VIP +20%), 6 XP"
  (`teksten/klussen.js kaart.geluktLid`), "hoogste buit" met de lijn (straat-klussen.js, start.js, ui/rang-op.js).
- XP en kans per klus gelijk. Energie × `LID.energie` 1 / 1,1 / 1,2: 60 / 66 / 72 per uur, tank 180 / 198 / 216.
  Trainingsplekken weer 1 / 2 / 3. XP-boost gelijk. Loon per uur × lijn, wachttijden ÷ lijn (ongewijzigd).
- Simulatie groen. Peetvader gewone speler 83,5 / 77,3 / 72,5 (1,08 × en 1,15 ×), kern 92,2 / 86,0 / 81,7. Geld per uur bij
  doorspelen 1,32 × en 1,68 ×; vermogen dag 84 € 57 / 83 / 114 mln. Grenzen: tempo VIP 1,05 tot 1,25 en High roller 1,10 tot
  1,35 (met gelijke XP per klus haalt energie × 1,1 / 1,2 de 1,10 en 1,20 niet); buit per energiepunt gemeten zonder het
  deel van de lijn; geldband van een lid = de hoogste van 01 en gratis × 1,32 / 1,68.
- Teksten die "je buit is gelijk" zeiden, zeggen nu "je kans en je XP per klus zijn gelijk": game (teksten/lid.js), site
  (00-kop-en-voet, 01-start, 08-lidmaatschap) en **voorwaarden 6.3** (nu: lidmaatschap geeft "een hoger bedrag per gelukte
  klus en per uur werk", nooit meer kans, meer ervaring per klus of meer terug in het casino). Voorwaarden graag laten nalezen.
  Niet aangeraakt: 18-nieuws.js (een oud nieuwsbericht zegt nog "je buit is gelijk").
- Regel in `gedeeld/teksten/regels.js` ("meer buit" verboden, besluit 2) laat ik staan; mijn teksten zeggen "meer geld per klus".
- Tests bijgewerkt: klus (kleding en achtergrond: alleen het geld × de lijn), bewaker (lijn in het kaartje), sim/economie,
  regels, tijden.json, bron, vaardigheid, training, pagina-lid, pagina-trainen. Groen; pagina-werk alleen rood op de
  hoofdletters (BEGIN MET WERKEN, GELUKT), niet van mij.

## I4 (integrator, livegang), 19 december laat
- Casino (C1, L1): `casino-data.js` `RANG_DRAAI`, `limieten` (rang of kaart, × lijn), `treden(min, max)` (gebruik dit voor
  inzetknoppen; de hoogste inzet kan buiten de ladder liggen), `kaartTelt(verwachtBp, tier)`, `kaartGewicht`, `kaartDrempel`,
  `kaartVan(stand, rang)`, `tabel(versie, spel, inzet)` met `MAX_WINST` € 25 mln. Server `kaartInfo(sp, rang)` geeft
  `draai` (echte grens), `rangDraai`, `drempels` als objecten. FEITEN §6-regels bijgewerkt.
- T1: woordmerk en OG-beelden in Big Shoulders Display; `bitter-nl-700.woff2` en OFL-bitter.txt zijn weg.
- Kluskaart (`straat.css`): naam in Schibsted 600, getallen heel, lidlabel op eigen regel. Minigamebalk (`mg-stijl.js`,
  `mg-kern.js`): onder 480 px "2/5" en de titel gaat voor. Lidmaatschap: alles behalve de lijn achter Meer.
