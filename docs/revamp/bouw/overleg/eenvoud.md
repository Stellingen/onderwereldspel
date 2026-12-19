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
