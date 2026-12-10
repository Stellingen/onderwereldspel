# 02 · Techniek: klikspel en server (versie 2)

Definitieve technische opzet voor de herbouw. Onderbouwing: inventaris 01, 04, 08 en de samenvattingen van 02, 03, 05, 06
en 07, eigen lezing van de code, de tien adviezen in `specialisten/02-techniek/` en de bespreking in
`bespreking/02-techniek.md` (daar staan alle afwegingen; hier alleen de uitkomst). Gemeten op 10 december 2026: het
klikspel laadt nu 72 scripts (1.998 KB, 549 KB brotli) en 26 stylesheets (858 KB) na elkaar; 447 inline handlers.

Omvang: **K** = klein (tot 2 dagen), **M** = middel (3 tot 7 dagen), **G** = groot (1 tot 3 weken), voor één bouwer.

## Wat er veranderd is ten opzichte van versie 1

| # | Onderwerp | v1 | v2 | Bron |
|---|---|---|---|---|
| 1 | Acties met waarde | browser rekent, journaal met `klant_n`, server controleert met emmers per bron | **server beslist** met tickets per klus; journaal, `klant_n`, `bron_emmer` en offline klussen weg; emmers worden nachtelijke bewaker | bespreking §4, A05, ontwerp 01 §14.2 |
| 2 | Inhoud van `S` | alles behalve geld en xp | alleen profiel, uiterlijk, outfitkeuze, instellingen, rondleiding, log; bronnen, wachttijden, justitie, training en bezit naar servertabellen | bespreking §4-5 |
| 3 | Tekenen | vak zet `innerHTML`, aftellers als klokvak, `pointerdown` | morph, `OW.tot` met wekkers, balken in CSS, `click` op pagina's, `data-doe`-brug, niveaus 0 tot 4 | A04 |
| 4 | Minigames | correctie vast 40/70, canvas voor timingspellen | correctie uit frametijd en zelf bijstellend, invoer in pauze genegeerd, pauze verbergt het veld, DOM-spellen blijven DOM, logica zonder DOM in `gedeeld/mg/`, `ctx.oordeel` met ondergrens | A10, A08, A05 |
| 5 | Markt | tik elke 5 min, 5m/1u/1d | tik instelbaar, standaard 60 s, 1m/15m/1d, geheime staat in `markt_staat` | bespreking §9 |
| 6 | Casino | één zaadrij, antwoord altijd bewaard, grootboekregels per ronde | zaadhistorie versleuteld, motorversie, `verzoek_hash`, één open ronde per spel, `casino_ronde` als eigen grootboek, crashregel | A06 |
| 7 | Betalen | abonnement bij de provider, coulance 3 dagen | fasen 0/1/2, wij plannen de incasso, coulance 7 dagen, `lid_periode`, cadeaucodes, herroepingsknop | A07 |
| 8 | Inloggen en beheer | cookie `ow_s`, bcrypt 11, tweede factor later, `OW_EIGENAAR` | cookie `__Host-ow`, scrypt, aparte beheersessie met **TOTP bij de lancering**, `scripts/maak-beheerder.js` | A03 |
| 9 | Adres van de speler | `trust proxy 1`, `req.ip` | `IP_HEADER` (productie `x-real-ip`), meting op staging | A03 |
| 10 | CSP | strikt voor nieuwe code; verhaal `unsafe-inline` | strikt op `/`, `/beheer`, `/game`, `/stad` bij de lancering; tijdens de bouw overgang plus Report-Only; verhaal met nonce op `script-src-elem` | bespreking §16 |
| 11 | Bundels | 404 bij onbekende hash, brotli 9 | 404 `no-store`; gzip 9 sync, brotli 11 async; `APP_VER` uit bundelhashes; regel voor globals in `mg`/`casino` | A01 |
| 12 | Database | migraties bij opstarten, nachtelijke dump later, 31 tabellen | migraties met controlesom in de pre-deploy-stap, PITR en nachtelijke dump bij de lancering, 47 tabellen, MySQL 8.4 LTS | A02 |
| 13 | Budgetten | ≤ 8 verzoeken, DOM ≤ 3.000 | ≤ 6 verzoeken, DOM ≤ 1.500, css-budget, lintregels, zuinige stand | A09 |
| 14 | Tests | RTP ±1% met 200.000 rondes, drift over tikken | RTP exact of 4 standaardfouten, markt formule en trekking los, minigames op de nep-klok met bots, visuele laag | A08 |
| 15 | Omvang | 10 tot 13 weken | 11 tot 13 weken; abonnement met incasso na de lancering | bespreking §20 |

## 0. De keuzes in het kort

1. **Verhaal bevriezen** op `public/verhaal/` met een vaste scriptlijst, een eigen API-contract (`/api/verhaal/*`), een
   eigen spelstand en vijf aanpassingen in de kopie. Controlesom en rooktest bewaken het.
2. **Server bundelt** bij het opstarten: vier bundels voor het klikspel (`kern`, `klik`, `mg`, `casino`), plus `stad`,
   `site`, `beheer`. Niet verkleind, hash in de naam, gzip en brotli in het geheugen.
3. **Nieuwe schil**: `S` (stand zonder waarde) en `T` (tegoed en bronnen van de server), acties met naam, vakken die
   morphen als hun sleutel verandert, aftellers zonder hertekenen, één klok, echte paden.
4. **De server beslist over alles met waarde**: geld, xp, energie, hitte, gezondheid, wachttijden, cel, training en bezit.
   Een klus is een ticket: start, minigame in de browser, einde met de score; de server gooit de dobbelsteen.
5. **Minigames** in één raamwerk (`MG`): `e.code` met tijdstempel, correctie per apparaat, vaste stap van 1/120 s,
   spellogica zonder DOM.
6. **Inloggen met een sessiecookie** en een sessietabel; beheer met een eigen sessie en TOTP.
7. **Database leeg** met een nieuw schema (47 tabellen) op MySQL 8.4 LTS; migraties met controlesom.
8. `npm test` draait eenheden, server, verhaal-rook, speltests, minigames op de nep-klok en de visuele laag binnen 12 minuten.

## 1. Mappen en bestanden

### 1.1 Indeling

```
server/   index.js app.js config.js log.js   (vervangt server.js, db.js, admin.js)
  db/       pool.js tx.js migreer.js migraties/001-basis.sql …
  mw/       sessie.js veilig.js csrf.js rem.js ip.js fouten.js apparaat.js
  routes/   auth spel klus justitie training winkel bank bezit witwas markt casino lid betaal codes ranglijst
            profiel fout csp verhaal beheer site gezond test (.js)
  lib/      bundel sjabloon tegoed boek opdracht bron wacht bewaker tijd markt casino lid check totp wachtwoord (.js)
            betaal/{provider,mollie,nep}.js  mail/
  taken/    planner.js markt-tik.js ranglijst.js nacht.js lid.js casino-af.js tickets-af.js opruimen.js
gedeeld/  draait in Node én browser, nooit DOM
  data/ regels/ bronnen.js grenzen.js stand-schema.js tijd.js
  mg/<spel>.js          spellogica: maak, stap, invoer, score (zonder DOM)
  casino/rng.js casino/<spel>/v<n>.js   motoren per versie
  persoon/persoon.js
public/
  klik/     game.html bundels.json src/{kern,ui,paginas,mg,casino,persoon,css,toets}/
  verhaal/  bevroren kopie (1.3)        stad/  nieuwe stad (ontwerp 04)
  site/     voorpagina en tabs           beheer/  beheerpaneel
  fonts/ img/ media/ icons/ audio/ manifest.webmanifest
tests/    eenheid/ server/ speel/ visueel/ verhaal/ sim/ prestatie/ hulp/ quarantaine.json
scripts/  test.js bevries-verhaal.js maak-beheerder.js dev-local.sh herstel-test.sh sim/ lp-*.js
```

`public/klik/src` en `gedeeld/` worden in productie niet los geserveerd, alleen als bundel. `express.static` krijgt een
vaste lijst mappen: `fonts img media icons audio verhaal stad`. `klik/src/toets/` komt alleen in de bundel bij `OW_TEST=1`.

### 1.2 Wat blijft, verhuist of verdwijnt

| Nu | Wordt | Waarom |
|---|---|---|
| `server.js`, `db.js`, `admin.js` | `server/…` | één bestand met alles door elkaar |
| `public/js/data.js`, `lid-data.js`, `covers.js`, `jb-core.js` | `gedeeld/data/*` | server leest ze via `require` |
| `slot.js`, `vis.js`, `zoet.js`, `draak.js` | `gedeeld/casino/<spel>/v1.js` | motoren draaien op de server; `tune` en modulestand eruit |
| formules uit `state.js`, `crimegames.js`, `actions.js` | `gedeeld/regels/*` | server beslist met dezelfde formules |
| logica van de minigames | `gedeeld/mg/*` | bots, tests en later naspelen op de server |
| `state.js`, `ui.js`, `main.js`, `actions.js`, `update.js`, `notap.js` | weg, vervangen door `klik/src/kern/*` | seconde-tik, hertekenen en opslaan zijn de kern van het probleem |
| `public/js/pages/*.js` (43) | `klik/src/paginas/*` in niveaus (3.11) | geen inline handlers, vakken |
| `public/css/*` | `klik/src/css/*` | |
| `prev.png`, Google Fonts, `?v=1` in beelden, `ADMIN_USERS`, `jsonwebtoken`, `checkJump`, `/api/flag` | weg | ongebruikt, lek of overbodig |

Na de lancering zijn `public/js/` en `public/css/` leeg en worden ze verwijderd. Een test controleert dat geen pagina
nog iets onder `/js/` of `/css/` opvraagt.

### 1.3 Verhaal bevriezen (M)

`/verhaal` laadt nu de klikspellijst door `/game` op te halen en de scriptlijst eruit te knippen (`verhaal.html:67`).
Eenmalig, met `scripts/bevries-verhaal.js`:

1. Kopieer de huidige klikspelscripts (72), de 47 stad- en verhaalscripts, de 31 stylesheets en `three.module.min.js` naar
   `public/verhaal/js/klik/`, `js/stad/`, `css/`, `vendor/`. Beelden, geluid en fonts blijven op hun plek.
2. Schrijf `public/verhaal/index.html` met drie vaste lijsten (`KLIK`, `ENGINE`, `VERHAAL`) in de huidige volgorde.
3. Precies **vijf** aanpassingen in de kopie, verder niets:
   - **Inloggen**: "vraag `/api/verhaal/ik`, 401 = naar inloggen". De cookie gaat vanzelf mee.
   - **API-paden**: `js/klik/verbinding.js` vooraan zet `fetch` om: `/api/me` → `/api/verhaal/ik`, `/api/state` →
     `/api/verhaal/stand`, `/api/session` → `/api/verhaal/sessie`, `/api/version` → `/api/verhaal/versie`,
     `/api/leaderboard` → `/api/verhaal/ranglijst`, `/api/flag` → `/api/verhaal/signaal` (204, doet niets),
     `/api/redeem` → 410. Voegt `X-OW: 1` toe aan elke POST.
   - **Fonts** lokaal.
   - **Nonce** op de inline scripts.
   - **`stad-cars.js:128`**: `new Function` wordt `const GAME_MODELS = () => typeof CARS !== 'undefined' ? CARS : [];`
     zodat de pagina geen `'unsafe-eval'` nodig heeft.
4. `server/routes/verhaal.js` levert precies de oude antwoordvormen (`{username,since,redeemed,tier,admin,pub}`,
   `{state,rev}`, `{active,reason}`, `{players:[{name,xp,networth,rankname,day,pub,vip}]}`, `{v:'verhaal-1'}`). Stand in
   `verhaal_stand` (tot 1 MB, oude `sid`-regel). Het verhaal betaalt met `G.story.geld`, niet met `S.cash`.
   `ranglijst` leest `tegoed` (xp, vermogen) zodat het verhaal echte spelers toont.
5. `public/verhaal/BEVROREN.sha256` met een controlesom per bestand; `tests/eenheid/verhaal-bevroren.test.js` faalt bij
   elke wijziging. Wie iets moet repareren, past de controlesom bewust aan in dezelfde commit.
6. Rooktest (10.5). Audio onder `/audio/verhaal/` krijgt `?v=` uit de bevroren lijst.

## 2. Bundelen zonder minificatie (M)

### 2.1 Bundels

`public/klik/bundels.json` zegt per bundel welke bronbestanden in welke volgorde:

| Bundel | Bestanden, op volgorde | Geladen door |
|---|---|---|
| `kern` | `kern/ow.js`, `kern/klok.js`, `kern/api.js`, `gedeeld/data/*`, `gedeeld/regels/*`, `gedeeld/bronnen.js`, `gedeeld/grenzen.js`, `gedeeld/stand-schema.js`, `kern/staat.js`, `kern/tegoed.js`, `kern/bewaar.js`, `kern/morph.js`, `kern/vak.js`, `kern/actie.js`, `kern/router.js`, `gedeeld/persoon/persoon.js`, `persoon/persoon-svg.js`, `persoon/persoon-beeld.js` | `/game` en `/stad` |
| `klik` | `ui/*`, sectie `"oud"` (overgezette code met gedeelde globals, brug `kern/brug.js`), `paginas/*`, `kern/start.js` (laatst); css `00-fonts.css`, `01-basis.css`, de rest | `/game` |
| `mg` | `mg/mg-*.js`, `gedeeld/mg/*`, `persoon/persoon-canvas.js`, `persoon/persoon-sprites.js`, `mg/teken/*`; eigen css | bij de eerste minigame |
| `casino` | `gedeeld/casino/rng.js`, `casino/*` (weergave); eigen css | bij het eerste casinobezoek |

Regel: `mg` en `casino` lezen alleen `OW`, `S`, `T`, `MG` en wat `kern` op `OW` zet. Een eenheidstest draait elke bundel in
een `vm`-context met alleen die globals en faalt bij een `ReferenceError`. `/stad` laadt `kern` + `stad`. `mg` en `casino`
worden na 3 s rust vooraf opgehaald, niet bij `navigator.connection.saveData` of `effectiveType` 2g/3g.

### 2.2 Hoe de server bundelt (`server/lib/bundel.js`)

- Bij het opstarten per bundel: bestanden lezen (BOM eraf, regeleinde erachter), achter elkaar zetten met een kop
  `/* ==== klik/src/kern/klok.js ==== */` en `;\n` ertussen. Niets weglaten, commentaar blijft.
- **Controle**: de bundel gaat door `new vm.Script(code)`. Syntaxfout, dubbele `const`/`let` op het hoogste niveau of
  `@import`/`@charset` in css: in productie stopt de server met exitcode 1 (Railway houdt de oude versie), in ontwikkeling
  toont `/game` de melding met bestand en regel. `'use strict'` bovenaan een oud bestand geeft een waarschuwing.
- **Versie**: eerste 10 tekens van sha256 van de inhoud: `/b/klik.3fa9c1d2e0.js`. `APP_VER` = 12 tekens sha256 over alle
  bundelhashes en sjablonen. Een deploy die alleen de server raakt, laat de cache van spelers heel.
- **Compressie**: gzip 9 synchroon bij het opstarten; brotli 11 asynchroon (threadpool, ±6 s); tot br klaar is, gzip.
  Keuze met `req.acceptsEncodings('br','gzip','identity')`, `Vary: Accept-Encoding`, sterke ETag per variant.
- **Cache**: geldige hash `public, max-age=31536000, immutable`. **Onbekende hash: 404 met `no-store`**, nooit een
  `immutable` op iets wat deze server niet zelf maakte. De opstartcode herlaadt dan één keer (vlag in `sessionStorage`).
- Losse bestanden (fonts, beelden, audio) krijgen `?v=<hash>` via `asset('/fonts/x.woff2')` in sjablonen; alleen als die
  hash klopt is het `immutable`, anders `no-cache`.
- Dynamische antwoorden: `compression` 1.8 (brotli kwaliteit 4, gzip 6, drempel 1 KB); de `/b/`-route staat ervóór.
- **Regelkaart** per bundel (`[beginregel, bestand]`): foutmeldingen uit `/api/fout` worden teruggerekend naar
  `bestand:regel`. Een bronkaart is niet nodig voor de lancering.
- **Ontwikkeling** (`OW_DEV=1`): opnieuw bundelen als een wijzigingstijd veranderd is (hooguit eens per 500 ms), zonder
  compressie of jaar-cache.
- Elk nieuw bronbestand is een IIFE. Alleen `OW`, `S`, `T` en `MG` zijn globaal. Code met gedeelde globals staat in sectie
  `"oud"`; een test telt die.

### 2.3 Stylesheet en fonts

- Eén stylesheet per bundel, zelfde werkwijze. `@import` verboden. Paden beginnen met `/`.
- Fonts alleen van eigen server, hooguit 4 bestanden en 100 KB samen; de twee boven de vouw met
  `<link rel="preload" as="font" crossorigin>`; `font-display: swap` en een terugvalfont met `size-adjust`. Welke letters:
  UI-ontwerp (03 kiest er vier).

### 2.4 Laadvolgorde van `/game`

1. De server controleert de sessiecookie. Geen sessie: 302 naar `/start`. Verbannen: de banpagina.
2. De server vult `klik/game.html`: css, twee font-preloads, geraamte, en `<script type="application/json" id="opstart">`
   met `{ik, tegoed, bronnen, wacht, justitie, stand, rev, apparaat, nu, versie, open_tickets, open_rondes}`.
   `Cache-Control: no-store`.
3. Inline script van ±15 regels (met nonce): `onerror` en `unhandledrejection`, bij een startfout "Het spel kon niet
   starten" met "Opnieuw proberen" en een melding aan `/api/fout`.
4. `<script src="/b/kern.<hash>.js" defer>` en `<script src="/b/klik.<hash>.js" defer>`.
5. `start.js`: opstartgegevens lezen, stand migreren, klok gelijkzetten, pagina van het pad openen, geraamte weg.
6. Na 3 s rust: `mg` en `casino` vooraf. `OW.laad('mg')` geeft een Promise; mislukt het, nog twee keer, daarna "Dit deel
   van het spel kon niet laden. Probeer het opnieuw." met een knop.

Doel: 6 verzoeken tot een speelbaar scherm (HTML, 2 scripts, 1 stylesheet, 2 fonts), nu ±100.

## 3. De nieuwe schil van het klikspel (G)

### 3.1 Toestand: `S` en `T`

- **`T`** komt alleen van de server en wordt nooit door de browser opgeslagen of gewijzigd:
  `T = { tegoed:{zwart, kluis, bank, fiches, xp, rang}, tier, tier_tot, bron:{energie:{w,t}, hp:{w,t}, hitte:{w,t}},
  wacht:{'klus:zakken': t, …}, justitie:{cel_tot, ziekenhuis_tot, borg}, vaardig:{training:{…}, vak:{…}},
  bezit:[…], verdacht }`. `kern/tegoed.js` is de enige plek die `T` schrijft: na elk serverantwoord (`OW.tegoed.neem(antw)`).
  Een test verbiedt schrijven naar `T` elders.
- **`S`** bevat alleen wat geen waarde heeft. Vorm, versie 1:

```js
S = {
  v: 1,                                   // schema; migraties in gedeeld/stand-schema.js
  profiel:  { char: {}, outfit: 'dagelijks', outfits: {}, achtergrond: null, bijnaam: '', gids: 0, rondleiding: 0 },
  inst:     { thema: 'auto', tekst: 'normaal', beweging: 'vol', geluid: [1, .8, .6], zuinig: null, meldingen: {} },
  ui:       { laatste: '/game', ingeklapt: {}, uitleg: {} },
  log:      [],                           // max 30 regels {m, c, t}
  casino:   { voorkeur: {} }              // geen uitslagen, seeds of verborgen kaarten
}
```

Regels: tijden zijn servertijd in ms; geen afgeleide waarden; niets wat kans, buit, geld, xp, tijd of bezit raakt.
`S.profiel.outfit` zegt wat je draagt, maar de server telt alleen stukken die in `bezit` staan. `gedeeld/stand-schema.js`
beschrijft elk veld met type en grenzen; browser en server controleren met dezelfde code. Streefgrootte 16 KB, hard 64 KB.

**Brug voor oude code** (`kern/brug.js`, sectie `"oud"`): `S.cash`, `S.zwart`, `S.bank`, `S.xp`, `S.skills` en de andere
oude velden zijn alleen-lezen-getters naar `T`; schrijven erop gooit in ontwikkeling een fout en wordt gemeld. Bij de
lancering is de brug leeg.

### 3.2 Acties

Alle wijzigingen gaan via een actie met een naam. Knoppen dragen `data-actie` en `data-arg`; één luisteraar per soort
gebeurtenis op `document` (`click`, `input`, `change`, `submit`, `keydown`) zoekt het dichtstbijzijnde element.
`pointerdown` alleen binnen `MG`.

```js
OW.actie('klus', async (id) => {
  const k = R.klus(id);
  const nee = R.waaromNiet(T, k, OW.nu());            // zelfde regel als de server, alleen om te tonen
  if (nee) return OW.melding(nee, 'slecht');
  const t = await OW.api.post('/api/klus/start', { klus: id, bron: 'klik' });   // tijdens het uitlegscherm
  const u = await MG.speel(k.spel, { zaad: t.zaad, moeilijk: R.moeilijk(T, k), ticket: t.ticket });
  const r = await OW.api.post('/api/klus/einde', { ticket: t.ticket, ...u.voorServer });
  OW.melding(r.uitslag.tekst, r.uitslag.ok ? 'goed' : 'slecht');   // T is al bijgewerkt door OW.api
});
```

- `OW.api.post` maakt per verzoek een ULID als `opdracht`-sleutel, stuurt `X-OW: 1`, probeert bij geen antwoord opnieuw
  met dezelfde sleutel (0,5, 1, 2, 4 s, plus tot 30% willekeurig, tot 30 s) en zet `T` uit het antwoord.
- `OW.actie` laat per naam één actie tegelijk lopen (dubbel tikken telt één keer), zet `aria-busy` op de knop, vangt fouten
  ("Er ging iets mis. Probeer het nog eens."), meldt ze aan `/api/fout` en roept daarna `OW.na()`.
- **Directe feedback**: de knop reageert met `:active` en `aria-busy` meteen; geld en uitslag komen na het antwoord,
  achter de uitslaganimatie.
- Inline handlers zijn verboden; een test zoekt `on[a-z]+="` in `klik/src`.

### 3.3 Vakken met morph

Geen framework. Een **vak** is een stuk scherm met een sleutelfunctie en een tekenfunctie. Na elke actie of gebeurtenis
(`OW.na()`) rekent de schil in het volgende frame alle sleutels uit en tekent alleen vakken met een andere sleutel.
Tekenen **morpht**: de nieuwe HTML wordt tegen de bestaande DOM gelegd, passende knopen blijven staan (focus, selectie,
scroll en een half ingedrukte knop overleven).

```js
OW.vak(el|naam, sleutel, teken)   // teken geeft string (gemorpht) of Node; geeft opruimfunctie terug
OW.tekst(el|naam, f)              // textContent = f(); de tekst is zelf de sleutel
OW.lijst(el|naam, items, idVan, sleutel, teken) // één knoop per id (Map), volgorde met insertBefore
OW.na()                           // rev++, vernieuw in het volgende frame, bewaar.later(); idempotent per frame
OW.eens(fn)                       // afgeleide waarde, hooguit één keer per rev
OW.naTekenen(fn)                  // één keer na het volgende tekenen (flits, focus)
OW.h`…${x}…` / OW.ruw(html)       // escapen; ruwe HTML alleen met ruw()
OW.pagina(id, { pad, titel, ui, bouw(root, p) })  // p.vak/p.tekst/p.lijst/p.actie, alles weg bij verlaten
OW.oud(id, () => V.id())          // brug: oude stringpagina als één gemorpht vak (niveau 0)
```

- `kern/morph.js` (±100 regels, eigen code): kinderen op volgorde vergelijken, `data-k` als sleutel voor lijstitems,
  `value`/`checked` niet aanraken op het actieve element, elementen met `data-vak` (binnenvak) of `data-eigen` (canvas,
  invoer) overslaan. Idiomorph (BSD) is de terugval als onze versie tekortschiet.
- Geneste vakken die niet meer `isConnected` zijn, verdwijnen bij de volgende ronde uit de verzameling.
- Regels (test): sleuteldelen zijn getallen, strings of booleans; een tekenfunctie leest geen layout; een fout in één vak
  wordt gevangen en gemeld, de andere tekenen door. `innerHTML =` alleen in `morph.js`.
- **Sleutelwacht** bij `OW_DEV=1`: elke 5 s per stringvak opnieuw tekenen en vergelijken; anders bij gelijke sleutel een
  waarschuwing "sleutel mist een afhankelijkheid".
- Budget: alle sleutels ≤ 1 ms (telefoonprofiel), tekenen na een actie ≤ 8 ms (nieuwe pagina) en ≤ 16 ms (`OW.oud`).
- Passende tekst zonder `fitText`: CSS `clamp()` met `cqi` op een vak met `container-type: inline-size`,
  `text-overflow: ellipsis`, `tabular-nums`; waar dat niet kan `OW.pas(el)` één keer per tekenen, eerst alle breedtes
  lezen en dan alle groottes schrijven.

### 3.4 Aftellers en balken zonder werk per seconde

- `OW.tot(eind, vorm)` geeft `<span data-tot="eind" data-vorm="klok">4:59</span>` en zet een wekker op `eind`. Na tekenen
  verzamelt `vak.js` alle `[data-tot]`; de kloktik zet alleen hun `textContent` als die anders is. 100 aftellers ±0,2 ms.
- `OW.wekker(t)` roept `OW.na()` zodra `OW.nu() ≥ t`: de knop wordt "klaar" precies als de teller op 0:00 staat.
- Balken: `OW.cdBalk(begin, eind)` geeft een CSS-animatie met negatieve `animation-delay` op `transform: scaleX()`.
- `{klok:true}`-vakken alleen voor wat echt elke seconde anders getekend wordt (verdenking in het casino). De tellers van
  het UI-ontwerp (HUD, doel, bel) zijn `OW.tot`.

### 3.5 Routering

Echte paden: `/game`, `/game/straat/klussen`, `/game/casino/roulette`, `/game/profiel/<naam>` (adressen: UI-ontwerp). De
server geeft voor elk `/game/*` dezelfde HTML. Links zijn `<a href="…" data-nav>`; de schil doet `history.pushState`;
`popstate` voor terug. Onbekend pad: dashboard plus melding. Scrollpositie per pad in `sessionStorage`. Oude `#hash`-adressen
worden bij het opstarten omgezet. Is er een minigame of casinoronde bezig, dan vraagt de router eerst of je weg wilt.

### 3.6 Eén klok

- `OW.nu()` = `performance.timeOrigin + performance.now() + verschil`. Het verschil wordt gemeten bij elk API-antwoord
  (kop `X-OW-Tijd`, monster met de kortste rondreis van de laatste vijf). Verboden: `Date.now()` buiten `klok.js`.
- Eén `setTimeout` die op hele seconden valt. Per tik: aftellers, wekkers, abonnees (`OW.klok.op(fn)`).
  Geen `setInterval` buiten `klok.js` (lint).
- Pauzeert bij `document.hidden` en terwijl `MG.bezig`. Na de pauze één inhaalslag.
- Energie, hitte en gezondheid zijn functies van tijd (`R.energieNu(T.bron, tier, nu)`); de browser rekent ze alleen uit om
  te tonen. Speldag en dagwissel: 05:00 Europe/Amsterdam (`gedeeld/tijd.js`, met `Intl`).

### 3.7 Opslaan van `S`

- `OW.bewaar.later()`: 2 s na de laatste wijziging, uiterlijk 10 s na de eerste. `OW.bewaar.nu()` voor belangrijke momenten.
- Versturen alleen als `JSON.stringify(S)` anders is dan het laatst verstuurde. Nooit tijdens een minigame. Eén verzoek
  tegelijk.
- `POST /api/spel/bewaar {apparaat, rev_basis, stand}` → `{rev, nu}`. In één transactie met `WHERE rev = ?`.
- Bij `visibilitychange` naar verborgen en bij `pagehide`: meteen met `fetch(…, {keepalive: true})` (past altijd, `S` is
  hooguit 64 KB). `localStorage` (`ow_klad`) alleen op die momenten, gemeten met `performance.now()`; boven 3 ms een melding.
- Bij het opstarten: klad met `rev_basis` gelijk aan de server-`rev` eerst versturen, anders wint de server.
- Mislukt het: opnieuw na 2, 4, 8 … tot 60 s. Na 30 s de balk "Opslaan lukt even niet. Je voortgang staat veilig op dit
  apparaat." Spelacties gaan los daarvan direct naar de server.

### 3.8 Twee apparaten en twee tabbladen

- Het apparaat dat het spel als laatste opent, is actief (`accounts.apparaat`). **Elke schrijfroute** (`mw/apparaat.js`)
  geeft vanaf een ander apparaat 409 `ander_apparaat`; de schil toont "Je speelt op een ander apparaat verder." met
  "Hier verder spelen" (`POST /api/spel/claim`, daarna herladen).
- Tabbladen: `BroadcastChannel('ow')`; het oude tabblad toont dezelfde melding zonder serververzoek.
- Beheer past een account aan: het volgende verzoek geeft 409 `beheer` en de pagina herlaadt.

### 3.9 Offline

- Geen verbinding (`navigator.onLine` of drie mislukte verzoeken): balk "Geen verbinding. Je kunt rondkijken; spelen kan
  weer zodra je online bent."
- Kijken, instellingen en het uiterlijk aanpassen gaan door (`S` in het klad). Alle acties met waarde tonen "Dit kan alleen
  online." Geen service worker voor het spel zelf.

### 3.10 Delegatie en de brug voor inline handlers

```js
for (const soort of ['click', 'input', 'change', 'submit', 'keydown'])
  document.addEventListener(soort, e => {
    const el = e.target.closest(soort === 'click' ? '[data-actie],[data-doe],[data-nav]' : `[data-doe-${soort}]`);
    if (el && !el.matches(':disabled,[aria-disabled="true"],[aria-busy="true"]')) voerUit(el, e, soort);
    if (soort !== 'keydown' || el) OW.na();
  });
```

- **Nieuw**: `data-actie="train" data-arg="${id}"`.
- **Brug `data-doe`** (eerste week van de schil): een codemod zet de ±310 eenvoudige handlers om
  (`onclick="act.crime('x')"` → `data-doe="act.crime('x')"`). `voerUit` ontleedt dat met een kleine parser (alleen
  letterlijke strings, getallen, `true/false/null`) en zoekt de functie op in een vaste lijst namen. Geen `eval`, dus het
  past onder `script-src-attr 'none'`. De ±125 andere handlers gaan met de hand (links worden `data-nav`).
- De 22 `setInterval`s in oude code gaan naar `OW.klok.op(fn)`.

### 3.11 Overzetten in niveaus

| Niveau | Wat | Werk per pagina | Effect |
|---|---|---|---|
| 0 ingepakt | `OW.oud('skills', V.skills)`: hele pagina één gemorpht vak | 1 regel, alle pagina's op één dag | geen verloren klikken; menu en balk tekenen niet meer per seconde |
| 1 aftellers | `fmtClock(x-now())` → `OW.tot(x)`, balken → `OW.cdBalk` | 15 tot 30 min | pagina tekent alleen na een actie of wekker |
| 2 handlers | codemod `data-doe`, rest met de hand | 10 tot 60 min | strikte CSP |
| 3 vakken | vakken met eigen sleutels, `OW.h`, `p.actie`, serveracties via `OW.api` | 2 tot 8 uur | telt niet meer als `"oud"` |
| 4 nieuw ontwerp | volgens het UI-ontwerp | apart | |

Regels: na week 1 van de schil is elke pagina minstens niveau 0; nieuwe code alleen op niveau 3 of 4. **Lancering:** elke
pagina minstens niveau 2, elke pagina met een actie met waarde niveau 3 (want die actie is nu een serververzoek).
Sectie `"oud"` leeg binnen vier weken na de lancering.

## 4. Minigame-raamwerk (M voor het raamwerk, G voor het overzetten)

Bestanden in bundel `mg`: `mg-kern.js` (levenscyclus, overlay, pauze), `mg-invoer.js` (acties, tijdstempel, correctie),
`mg-lus.js`, `mg-doek.js`, `mg-oordeel.js`, `mg-stats.js`. Spellogica in `gedeeld/mg/<spel>.js`, tekenen in
`klik/src/mg/teken/<spel>.js`. Ook bruikbaar in de stad.

### 4.1 API

```js
MG.registreer('kluis', {
  titel: 'Kluis kraken', uitleg: { tekst: 'Druk als het lampje het felst brandt.', toetsen: [['Spatie of tik', 'kraken']] },
  soort: 'timing',                                  // 'timing' | 'reactie' | 'keuze' | 'sim'
  acties: { druk: { codes: ['Space', 'Enter'], tik: 'veld' },
            kies: { codes: MG.cijfers(4) },           // Digit1..4 en Numpad1..4 → waarde 0..3
            teken: { tekens: /^[0-9a-f]$/i },         // e.key, alleen voor overtypen (hacken)
            rem: { codes: ['ArrowDown', 'KeyS'], vasthouden: true } },
  doek: { breed: 360, hoog: 640 },                  // null = alleen DOM (keuzespellen en werkende DOM-spellen)
  logica: MGL.kluis,                                // uit gedeeld/mg/kluis.js: maak(ctx, opt) → {stap, invoer, score, staat}
  teken: MGT.kluis                                  // uit mg/teken/kluis.js: (g|root, logica, a) en hud()
});
const u = await MG.speel('kluis', { moeilijk, zaad, ticket, oefen });
// u = { ok, score, treffers, fouten, precies, duur_ms, reden, invoer, voorServer,
//       stats: { fps, frame_p95, latentie_med, apparaat, fout_med, fout_sd, n_timing, correctie } }
```

- `ctx`: `t` (speltijd), `rng()` (met zaad), `einde(u)`, `geluid(naam)`, `laag(naam, fn)`, `persoon`, `telefoon`,
  `oordeel(tDoel, ev)` → `{fout, raak, precies, kant}`. Elk timingspel oordeelt alleen via `ctx.oordeel`; die past de
  vensters van het minigame-ontwerp toe en **dwingt de ondergrens af: ±60 ms toets, ±75 ms tik**, ook na moeilijkheid en
  lidmaatschap.
- `stap` en `invoer` raken geen DOM en geen canvas (test: elk spel 1.000 stappen in Node). Daardoor kunnen bots en
  tests het spel zonder browser spelen, en kan de server het later naspelen met het zaad uit het ticket.
- `u.voorServer = {s, duur_ms, treffers, missers, invoer}`: `invoer` is de lijst `[[actie, t], …]` (gzip, ≤ 2 KB), bij de
  lancering alleen bewaard, later nagespeeld.
- Levenscyclus: uitleg (Start, Overslaan waar het mag) → 3-2-1 → spelen ⇄ pauze → uitslag → sluiten.

### 4.2 Invoer

- Eén `keydown`/`keyup` op `window` (capture), `pointerdown`/`pointerup`/`pointercancel` op het speelveld. Overlay krijgt
  focus; knoppen in de overlay `tabindex=-1`. `touch-action: none`, `user-select: none`, geen `contextmenu` op het veld.
- Besturing op `e.code` (indeling en NumLock maken niet uit); **overtypen op `e.key`**. `e.repeat` genegeerd behalve bij
  `vasthouden`. Muis alleen `button === 0`. Tikken telt bij `pointerdown`.
- Tijdstempel: `t_ruw = e.timeStamp − start − pauzeTotaal` (als `e.timeStamp` onbruikbaar is: `performance.now()`);
  `t = t_ruw − correctie[bron]`.
- **Correctie** = kalibratie als die er is, anders `basis[bron] + 1,5 × mediane frametijd` (basis: toets 15, muis 15,
  tik 45 ms; bij 60 Hz dus 40 / 70 ms), begrensd op 0 tot 150 ms. **Zelf bijstellen**: na een spel met ≥ 8 timingdrukken
  `correctie += clamp(0,5 × mediane fout, −20, +20)` in `localStorage` (`mg_corr`). Zolang er niet gekalibreerd of
  bijgesteld is, is de late kant van elk venster 1,2× zo breed. Firefox met afgeronde tijdstempels: vensters +8 ms.
- **Directe reactie in de handler** (knop krijgt meteen een klasse, geluid uit een vooraf gemaakte buffer). Nooit stil
  negeren: een druk tussen twee vragen geeft "Wacht", tijdens 3-2-1 "Nog niet".
- **Pauze** bij `visibilitychange`, `blur`, `pagehide` en Esc: vastgehouden acties los, speltijd stil, **invoer genegeerd**,
  **speelveld verborgen**; verder met "Verder" en 1 s aftellen.
- Tijdens een spel: `MG.bezig = true`; klok, opslaan en paginatimers stil, pagina eronder `inert` en
  `content-visibility: hidden`, geen `backdrop-filter`. `AudioContext({latencyHint:'interactive'})` opent bij Start.

### 4.3 Vaste lus

```js
const STAP = 1000 / 120;
function frame(nu) {
  const d = nu - vorig; vorig = nu;
  if (d > 250) klok.pauzeTotaal += d - 250;                     // hapering of slaapstand = pauze, geen sprong
  const doelT = speltijd(nu);
  while (sim.t + STAP <= doelT) {
    while (rij.length && rij[0].t <= sim.t + STAP) geefInvoer(rij.shift());   // ev.geleden = ctx.t − ev.t
    logica.stap(STAP); sim.t += STAP; }
  teken(g, logica, (doelT - sim.t) / STAP); hudAlsVeranderd(); raf = requestAnimationFrame(frame);
}
```

Wat op tijd moet (naald, wijzer, lichtkegel) is een functie van `t`, zodat het oordeel op `ev.t` exact is. Simulaties
(Rennen, Plankgas) gebruiken `geleden` om een actie met terugwerkende kracht te laten beginnen.

### 4.4 Tekenen

- Canvas alleen voor Rennen, Plankgas en nieuwe bewegende scènes. De klus-spellen die nu 60 fps halen blijven DOM of SVG,
  met alleen `transform`/`opacity` per frame en geen `innerHTML` in de lus.
- `getContext('2d', {alpha:false})`, `dpr = min(devicePixelRatio, 1,5)`, hooguit 1,0 miljoen pixels op een aanraakscherm
  en 1,3 miljoen op de computer; terugval 1,5 → 1,25 → 1,0 → 0,75 als p90 van de frametijd over 60 frames boven 20 ms ligt.
  Zuinige stand: 1,0.
- Statische lagen één keer (`ctx.laag`), gloed en vignet als sprites, geen `createRadialGradient` of `lighter` per frame,
  geen `shadowBlur`, geen `getBoundingClientRect` in invoer of tekenen (`ResizeObserver`).

### 4.5 Bestaande spellen overzetten

| Spel (nu) | Hoe | Omvang | Volgorde |
|---|---|---|---|
| Oefenen (`practice.js`) | `MG.speel(id, {oefen: true})`, één aftelling, toont "gemiddeld 18 ms te laat" | K | 1 |
| Slot en adem (`lockgame.js`) | spelklok, geen herhaling, adem stopt de sloktijd; proef met meting | M | 2 |
| Dealen (timing) | proef met meting: `x(t)` bestaat, venster uit `ctx.oordeel` | K | 2 |
| Overige klus-spellen (`crimegames*.js`) | logica naar `gedeeld/mg/klus-*.js`, `G.t` → `ctx.t`, oordeel op `ev.t`, cijfers op `e.code`, hacken op `e.key`; DOM blijft | G | 3 |
| Carjacken (6), Contact maken | oordeel op `ev.t`, eigen personage, geen `backdrop-filter`, ≥ 600 ms per rode pijl | M | 3 |
| Rennen, Plankgas | canvas met lagen en sprites, tik-zones op `pointerdown`, eigen personage, geen autostart | G | 4 |
| Ontsnappen, taakstraf, verhoor, bon, bajeswerk | spelklok, `e.code`, eigen correctie weg | M | 5 |
| Huurmoordspellen | eigen personage, canvas | M | 5 (later als ze later in het spel komen) |

Vensters, `minDuur` per spel en de formule voor `s` komen uit het minigame-ontwerp; het raamwerk levert `score`, `stats`
en de ondergrens. Na afloop gaat `{spel, bron, n, fout_med, fout_sd, fps, correctie}` mee met `einde`; de server telt dat
op in `mg_dag` (geen ruwe drukken).

## 5. Personage-model (K, alleen de plek)

| Bestand | Draait in | Bundel | Wat het levert |
|---|---|---|---|
| `gedeeld/persoon/persoon.js` | Node en browser | `kern` | `Persoon.spec(char, fit)`, `Persoon.controle(char)`, `Persoon.sleutel(spec)` |
| `klik/src/persoon/persoon-svg.js` | browser | `kern` | `Persoon.svg(spec, {view, pose, lod})` |
| `klik/src/persoon/persoon-beeld.js` | browser | `kern` | `Persoon.beeld(spec, opt) → blob:`-URL, gecachet op sleutel (≤ 24, oudste eruit) |
| `klik/src/persoon/persoon-canvas.js` | browser | `mg` | `Persoon.canvas(g, spec, {view, pose, t})` |
| `klik/src/persoon/persoon-sprites.js` | browser | `mg` | `Persoon.sprites(spec, {hoogte, poses})`, gecachet op sleutel |
| `stad/…/persoon-3d.js` | browser | `stad` | `Persoon.drieD(spec, {lod})` |

Menu, profiel, ranglijst en lijsten tonen het personage als `<img decoding="async">` uit `Persoon.beeld`; inline SVG
alleen in de kledingpas. `MG.speel` vraagt de sprites aan tijdens de uitleg. De server gebruikt `Persoon.controle` bij
het opslaan van `S.profiel.char`.

## 6. De server als baas

### 6.1 Servertijd (K)

Elk antwoord heeft `X-OW-Tijd` (ms). De server rekent met zijn eigen klok; speldag en weekwissel volgens
`gedeeld/tijd.js`. Tijdstippen die de browser meestuurt, dienen alleen voor weergave; elke controle gebruikt de
ontvangsttijd van de server.

### 6.2 Acties met waarde (G)

**Regel voor bouwers: wat geld kost of geld, xp, energie, hitte, gezondheid, tijd of bezit oplevert, is een serveractie.**

Elke boekende POST heeft een `opdracht`-sleutel (ULID van de browser). Verwerking in `lib/opdracht.js`:

```text
1  BEGIN; SELECT … FROM tegoed WHERE account_id=? FOR UPDATE          -- het slot voor alles van dit account
2  opdracht (account, sleutel) bestaat?  zelfde verzoek_hash → bewaard antwoord terug;  andere hash → 409 id_anders
3  controles uit gedeeld/grenzen.js (bestaat, mag deze speler, bereik, tempo, saldo)
4  regel uit gedeeld/regels draaien met SERVERgegevens (rang, tier, bron, wacht, justitie, vaardigheid, bezit)
5  lib/boek.js: grootboekregels, tegoed, bron, wacht, justitie, bezit bijwerken
6  INSERT opdracht (antwoord gzip); COMMIT; deadlock of lock-timeout: tot 3 keer opnieuw (20/60/150 ms)
```

Sloten altijd in deze volgorde: `tegoed` → rijen van dezelfde speler (`bron`, `klus_ticket`, `bezit`, `markt_positie`,
`casino_ronde`) → nooit een rij die alle spelers delen.

**Klus met ticket** (ook huurmoord, dealen, stadsmissie, ontsnappen, training met spel, familieopdracht):

```text
POST /api/klus/start {klus, bron:'klik'|'stad', opdracht}        → {ticket, zaad, nu, tegoed}
  eisen: klus bestaat; rang ≥ klus.r; niet in cel of ziekenhuis; wacht('klus:'+id) ≤ nu; energieNu ≥ kosten;
         hooguit 1 open ticket (uniek in klus_ticket); hooguit 1 start per 2 s
  doet:  energie afboeken ({w,t}), ticket 'open' met zaad en start_op = nu
POST /api/klus/einde {ticket, s, duur_ms, treffers, missers, invoer, stats, opdracht}  → {uitslag, tegoed, wacht_tot}
  eisen: ticket open en van jou; servertijd sinds start ≥ 0,9 × minDuur[spel] en ≤ 15 min; s ∈ [0,1];
         treffers en missers ≤ max[spel]; s past bij treffers en missers (gedeeld/mg/<spel>.score)
  doet:  kans en buit volgens ontwerp 01 §6.2 met crypto.randomInt; buit, xp, hitte, cel of boete boeken;
         wachttijd zetten; ticket 'klaar' met uitslag
POST /api/klus/overslaan {klus, opdracht}                         → start en einde in één, zonder s
```

- **Weglopen telt**: een ticket dat 15 minuten open staat (taak `tickets-af`, elke minuut) of een nieuwe start terwijl er
  één open is, wordt afgerond met `s = 0,2`. Tabblad sluiten om een arrestatie te ontlopen kost dus meer dan doorspelen.
- Servertijd onder 0,5 × `minDuur`: `s` telt als 0,2 en signaal `tempo`.
- Stadsmissie: `minDuur = afstand(start, doel) / vmax(voertuig) × 0,8` uit de missiedata.
- Belasting: < 2 verzoeken per minuut per speler; 1.000 spelers ≈ 30 tot 70 per seconde. `start` loopt tijdens het
  uitlegscherm, `einde` achter de uitslaganimatie.

**Andere acties** (allemaal via `lib/opdracht.js`):

| Route | Wat | Grens |
|---|---|---|
| `POST /api/justitie/{borg,ontsnap,omkoop,ziekenhuis}` | cel en ziekenhuis | ontsnappen is een ticket |
| `POST /api/training/{start,klaar}` | training met of zonder spel | plekken per tier |
| `POST /api/winkel/{koop,verkoop}` | uitrusting, kleding, inrichting, energie | prijs uit `gedeeld/data`, nooit uit het verzoek; 10 per min |
| `POST /api/bank/{stort,haal,deposito,lening,aflos}` | bank, kluis, deposito, lening | plafonds uit ontwerp 01 |
| `POST /api/bezit/{koop,verkoop,bouw,kas}` | zaken, panden, auto's, woning | |
| `POST /api/witwas` | zwart naar wit | ontvangen ≤ 0,90 × ingelegd, dagplafond per tier |
| `POST /api/markt/handel` | 6.4 | |
| `POST /api/casino/*` | 6.5 | |
| `POST /api/codes` | 6.7 | |
| `POST /api/klusje/{start,klaar}` | baantjes (wit, zonder risico) | plekken per tier |

**Server boekt zelf** (zonder verzoek van de speler, bij het eerste verzoek na het moment of in de nachttaak): rente,
deposito's, zaken (kas, maximaal 3 gemiste speldagen), huur, belasting (05:00), rangbeloningen, lidmaatschapsbeloningen.

**Wat het oplevert**: alleen de minigamescore `s` blijft als punt van vertrouwen. Dat is hooguit ×1,32 (perfect tegen
gemiddeld, ontwerp 01 §6.2); na naspelen op de server ±×1. Geen geldoverdracht tussen spelers bij de lancering
(familiekas met plafond en log volgens het families-ontwerp).

### 6.3 Bewaken, signalen en straffen (M)

- **Bewaker** (taak `nacht.js` en bij elke 50e boeking per speler), per bron over 24 uur:
  `toegestaan = Σ EV_perfect(klus, rang) × (1 + 1,2/√N)`; geboekt meer: signaal `invariant` (dat is een serverfout of
  misbruik; een eerlijke perfecte speler komt er in 99,9% niet boven).
- **Geldhoeveelheid**: totaal zwart + kluis + bank per dag tegen de band uit ontwerp 01 §12; 20% erboven: melding.
- **Signalen** (per speler per spel, laatste 50): `score` (gemiddelde > 0,95 én spreiding < 0,03), `tempo` (≥ 80% binnen
  5% van `minDuur`), `reactie` (mediaan < 100 ms bij onverwachte signalen), `bot` (> 6 u klussen per dag op 3 dagen, of
  tikritme met spreiding < 15 ms over 200 tikken).
- Alleen regels die met de huidige code onmogelijk zijn, zetten iets in gang; een oude bundel na een deploy niet.

| Niveau | Wanneer | Wat |
|---|---|---|
| 0 rechtzetten | elke geweigerde opdracht | juiste saldo terug, "Dit lukte niet. Je saldo is bijgewerkt." |
| 1 signaal | regels hierboven | alleen zichtbaar voor beheer, met getallen |
| 2 verdacht | `tempo` onder 0,5 × `minDuur` 3× per dag, of beheer | `accounts.verdacht`, `tegoed.zichtbaar = 0`: van de ranglijsten, geen familieoorlog of overname; spelen gaat door |
| 3 terugdraaien | beheer, na kijken | tegenboekingen vanaf tijdstip T voor gekozen bronnen; `S` terug naar een dagkopie |
| 4 ban | beheer, met reden | sessies weg, incasso stopt, bezwaar via contact |

Gedrag (`score`, `reactie`, `bot`) handelt beheer één keer per week af; onmogelijke opdrachten worden altijd meteen geweigerd.

### 6.4 Markt (M)

- **Motor** (`lib/markt.js`): model en parameters uit ontwerp 01 en de marktspecialist (waarde `f`, afwijking `d`, onrust
  `v`, regime voor crypto, sprongen als nieuws). Rekent met `dt = MARKT_TIK_S / 86400` dag; standaard **60 s**. `Z` en
  sprongen uit `crypto.randomInt`/`randomBytes`, geen zaad: de toekomst bestaat nog niet.
- **Taak** `markt-tik` op de klok met `GET_LOCK('ow_markt', 0)`; schrijft `markt_staat` (geheim) en `markt_koers`. Na
  stilstand haalt hij gemiste tikken in (max 7 dagen) zonder dat er gehandeld kon worden. Nieuws uit `markt_nieuws`:
  `vast_op` 30 min voor `zichtbaar_op`, uitgesmeerd over 15 tot 60 min; alleen de klus `voorkennis` toont er één eerder.
- **Bewaren**: `1m` 48 uur, `15m` 30 dagen, `1d` altijd; een kwartiertaak vat samen.
- **Opvragen**: `GET /api/markt` → `{fondsen:[{id, naam, soort, prijs, d24}], volgende_tik}`, één antwoord voor iedereen,
  60 s te cachen met ETag; `GET /api/markt/:id?res=15m` → `[[t, prijs], …]`. Nooit `params`, `markt_staat`, het einde van
  een memecoin of nieuws met `zichtbaar_op` in de toekomst (test).
- **Handelen**: `POST /api/markt/handel {fonds, kant, bedrag|aantal, prijs_gezien, opdracht}`: tegen de huidige prijs als
  die minder dan 2% van `prijs_gezien` afwijkt, anders 409 met de nieuwe prijs. Kosten, plafonds en blokkade in cel en
  ziekenhuis uit ontwerp 01. Boekt `grootboek`, `markt_positie`, `markt_handel`. Rem 30 per minuut.

### 6.5 Casino (G)

- **Toevalsstroom** `gedeeld/casino/rng.js`: `HMAC-SHA256(server_zaad, "klant_zaad:nonce:blok")`, 4 bytes per getal;
  `r.int(k)` met afwijzen (geen scheefheid), `r.schud` (Fisher-Yates), `r.f52` voor crash. In de browser een pure sha256
  (getest tegen `node:crypto` met 10.000 getallen). Motoren krijgen alleen `rng` en bevroren `params`; geen `tune`, geen
  modulestand, geen `sort` met toeval. Geld in hele euro's: `uit = min(floor(inzet × x), plafond)`.
- **Zaden** (`casino_zaad`): 32 bytes uit `crypto.randomBytes`, versleuteld met `OW_CASINO_SLEUTEL` (AES-256-GCM); alleen de
  hash is zichtbaar. Klantzaad standaard 16 hex-tekens, wijzigbaar. Wisselen alleen zonder open ronde (anders 409
  `zaad_open`), onthult het oude zaad, rem 10 per uur. Onthulde zaden blijven 30 dagen na hun laatste ronde.
- **API**: `GET/POST /api/casino/zaad`, `POST /api/casino/ronde {ronde_id, spel, motor, inzet, keuze, munt, gezien}`,
  `POST /api/casino/actie {ronde_id, stap, actie, arg, x_gezien}`, `GET /api/casino/ronde/:id`,
  `GET /api/casino/ronde/:id/wacht` (long-poll, alleen crash, ≤ 60 s), `GET /api/casino/geschiedenis`,
  `GET /api/casino/controle/:id`. Antwoord `Ronde = {ronde_id, spel, motor, status, stap, zicht, stappen, inzet, uit, x,
  tegoed, zaad, t}`; `zicht` bevat nooit bommen, dichte kaarten, de rest van de schoen of het knalpunt zolang open.
- **Per verzoek** één transactie: `tegoed FOR UPDATE` → bestaande `ronde_id` (zelfde `verzoek_hash`: bewaard of opnieuw
  gemaakt antwoord; andere: 409 `id_anders`) → open ronde van dit spel: 409 `open_ronde` → controles (rang, ban, motor is
  de huidige, inzet in de lijst en ≤ kaartlimiet, saldo) → zaad `FOR UPDATE`, nonce + 1 → motor → `casino_ronde` en
  `tegoed`. Verdenking, kaart en cashback volgens het casino-ontwerp.
- **Bewaren**: `toestand` alleen zolang open, `antwoord` (gzip) alleen zolang open of niet getoond. Een afgeronde ronde is
  na te spelen uit zaad, nonce, motor, inzet, keuze en acties; oude motoren blijven 30 dagen in
  `gedeeld/casino/<spel>/v<n>.js` (test). Rondes > 30 dagen weg, behalve de laatste 50 per spel per account.
- **`casino_ronde` is het grootboek van het casino** (met `saldo_na`); geen regel per ronde in `grootboek`. De nachttaak
  telt per account en dag op in `grootboek_dag` (soort `casino`) en per spel in `casino_dag`; een dag die meer dan 4
  standaardafwijkingen van de verwachte RTP afwijkt, geeft een melding.
- **Verbinding weg**: de browser zet `{ronde_id, spel, verzoek}` vóór het versturen in `ow_casino_open` (lijst, max 5);
  opnieuw met hetzelfde verzoek tot 30 s, daarna "We halen je uitslag op zodra je weer verbinding hebt." en het spel blijft
  op slot. Bij het opstarten levert `open_rondes` wat nog niet getoond is; slots spelen verder vanaf `getoond_stap`.
- **Open rondes**: taak `casino-af` elke minuut: na 24 uur `motor.afronden` (blackjack: alles staat; Mines: uitbetalen
  wat er staat; hold'em: passen). Crash: `t_start` is het vertrek van het antwoord, `m(t) = e^(0,12·t)`; uitstappen geeft
  `min(x_gezien, floor(100·m(nu − t_start))/100)`, na de knal altijd verloren.
- **Slots**: één verzoek voor de hele draai inclusief gratis spins; rollen draaien meteen en stoppen na minstens 600 ms.
  **Mines**: het vakje draait al om tijdens het verzoek.
- **Rem**: `ronde` 4 per s en 600 per 10 min, `actie` 10 per s, `wacht` 2 tegelijk. Motor p99 boven 10 ms: naar een
  `worker_thread`. Welke spellen blijven, beslist het casino-ontwerp. Offline kan het casino niet.

### 6.6 Lidmaatschap en betalen (G)

**Fasen** (één code, instelling `OW_BETAAL`):

| Fase | `OW_BETAAL` | Wat kan | Wanneer |
|---|---|---|---|
| 0 | `uit` | menukaart met prijzen, cadeaucode invullen, beheer kent toe, "Mail me als het kan" | lancering zonder contract |
| 1 | `mollie` (of andere) | los kopen: 1 of 3 maanden via iDEAL of kaart, herroepingsknop | zodra het contract er is |
| 2 | idem | abonnement met automatische verlenging per incasso | 2 tot 4 weken na fase 1 |

`nep` werkt lokaal en in tests (`/dev/betaal/:id` met "Betaald", "Mislukt", "Teruggeboekt"); in productie start de server
niet met `nep`.

**Adapter** (`server/lib/betaal/provider.js`, bedragen in centen):

```js
{ checkout({account, bedrag_cent, omschrijving, eerste, idem, meta}) → {pid, url},
  haal(pid) → {pid, status, bedrag_cent, valuta, meta, mandaat?, methode, reden?, terug_cent, teruggeboekt},
  incasso({mandaat, klant, bedrag_cent, omschrijving, idem, meta}) → {pid},
  mandaatGeldig(klant, mandaat), trekIn(klant, mandaat), terug(pid, bedrag_cent), leesWebhook(req) → [pid] }
```

**Tier** = hoogste `tier` uit `lid_periode` met `van ≤ nu < tot`; `tier_tot` = einde van die periode. `lid.herbereken(id)`
na elke wijziging en elke nacht; bij elk verzoek telt `tier_tot < nu` als 0. Alle bronnen (abonnement, los, cadeau, code,
beheer, compensatie) zijn een `lid_periode`.

**Stromen** (volledig uitgewerkt in A07 §3.4; samengevat):
- **Los kopen**: `POST /api/lid/koop {plan}` met bevestigd e-mailadres, 18+, voorwaarden en het vinkje "direct beginnen".
  Betaald: `lid_periode` vanaf het einde van je eigen periodes met dezelfde of hogere tier, bewijsmail met bewijsnummer
  uit `teller`.
- **Abonnement** (fase 2): eerste betaling maakt een machtiging; **wij plannen de incasso** (`incasso_op` = 3 dagen vóór
  `periode_eind`, taak elk kwartier met `FOR UPDATE SKIP LOCKED`); mislukt: één nieuwe poging na 3 dagen, coulance tot
  7 dagen na `periode_eind`, mail met iDEAL-link; terugboeking: periode tot nu, gestopt, signaal.
- **Opzeggen** even makkelijk als afsluiten, loopt tot `periode_eind`. **Herroepen** binnen 14 dagen met één knop
  ("Overeenkomst ontbinden"), volledige terugbetaling. **Upgrade** VIP naar HR direct, verschil naar rato via incasso
  (< €0,50 gratis); terug naar VIP per volgende periode. **Ban**: abonnement gestopt, machtiging ingetrokken.
- **Webhook** `POST /api/betaal/webhook/:provider`: eigen parser, ids uit `leesWebhook`, upsert in `webhook_events`, dan
  `haal()` en alleen vooruit in de toestandsmachine; bedrag, valuta en eigenaar vergelijken met onze eigen regel. Altijd
  200 behalve bij een interne fout. **Vangnet**: elk kwartier open betalingen tussen 10 min en 30 dagen opnieuw ophalen,
  elke nacht de incasso's van 60 dagen.
- **Btw**: `btw_cent = bedrag_cent − round(bedrag_cent / 1,21)`; maandexport CSV; signaal bij €8.000 omzet uit het
  EU-buitenland.
- `/stad` wordt alleen geserveerd bij `tier ≥ 1` (anders naar `/game/lid`); de poort zit op de server.

### 6.7 Codes (K)

- **Promocodes** (`codes`): soort `geld` (≤ €1.000, bron `code`), `lid` (≤ 7 dagen, één keer per account) of `spul`;
  maximum totaal, geldigheid, minimale xp. `POST /api/codes {code}`: rem 10 per uur, één melding voor onbekend en verlopen.
- **Cadeaucodes** (`cadeaucodes`): beheer maakt een partij; vorm `OW-XXXX-XXXX-XXXX` uit 32 tekens zonder 0/O/1/I,
  opgeslagen als `HMAC-SHA256(OW_GEHEIM, code)`; leesbaar één keer als download. Inwisselen met één voorwaardelijke
  `UPDATE`; rem 10 per uur per account, 30 per IP.
- Rangbeloningen boekt de server vanzelf.

### 6.8 Ranglijst (K)

Taak elke 5 minuten: `tegoed.vermogen` bijwerken (saldi + markt tegen de huidige koers + bezit tegen boekwaarde) en
`ranglijst` vullen voor `xp`, `vermogen` en de week (uit `grootboek_dag`, per tier en totaal, zoals ontwerp 01 §13), zonder
accounts met `zichtbaar = 0`. `GET /api/ranglijst?soort=…` top 100 en je eigen plek, 60 s te cachen. Eigen plek:
`COUNT(*)+1` over de index `k_xp`/`k_vermogen`. Geen nep-spelers.

## 7. Database (M)

### 7.1 Schema (`server/db/migraties/001-basis.sql`)

Het volledige script staat in `docs/revamp/ontwerp/02-techniek-schema.sql` (versie 2, getest op MariaDB 10.11) en wordt
letterlijk `001-basis.sql`. Doel in productie: **MySQL 8.4 LTS** als nieuwe Railway-service met vaste versie; het schema
blijft binnen wat MariaDB 10.11 ook kan (lokaal). Alle tabellen `utf8mb4_unicode_ci`, tijd `DATETIME(3)` in UTC, spelgeld
`BIGINT` in hele euro's (plafond 1e15), echt geld `INT` in centen, koersen `DECIMAL(20,4)`.

| Groep | Tabellen | Inhoud |
|---|---|---|
| Schema | `schema_versie`, `server_kv` | toegepaste migraties met controlesom; laatste run per taak, onderhoud |
| Account | `accounts`, `sessies`, `inlog_fouten`, `email_tokens` | naam, scrypt-hash, e-mail, 16+ en 18+, rol, TOTP-geheim, status, verdacht, tier (afgeleid), actief apparaat; sessies per soort |
| Stand | `spelstand`, `spelstand_kopie`, `verhaal_stand` | `S` (≤ 64 KB, `CHECK`), dagkopie 7 dagen, bevroren verhaal |
| Geld | `tegoed`, `grootboek`, `grootboek_dag`, `opdracht` | saldi met `CHECK ≥ 0`, xp, vermogen, rang, zichtbaar (index voor ranglijst); elke boeking met saldo erna en sleutel van het verzoek; dagtotalen; idempotentie 72 uur |
| Spel (server) | `bron`, `wacht`, `justitie`, `vaardigheid`, `klus_ticket` | energie, hp en hitte als `{w,t}`; alle wachttijden als eindtijd; cel, borg, ziekenhuis, FIOD; training en vakmanschap; tickets met één open per account (gegenereerde kolom en unieke index) |
| Bezit en bank | `bezit`, `deposito`, `lening`, `witwas` | alles wat je hebt; deposito's, leningen, lopende witwasrondes |
| Markt | `markt_fonds`, `markt_staat`, `markt_koers`, `markt_nieuws`, `markt_positie`, `markt_handel` | fondsen met geheime parameters, geheime modelstaat, koersen 1m/15m/1d, nieuws met tijdstippen, posities, handel |
| Casino | `casino_zaad`, `casino_ronde`, `casino_dag` | zaadhistorie (versleuteld, één actief), rondes als casinogrootboek met één open per spel, RTP per dag |
| Minigames | `mg_dag` | foutmeting per spel en bron, samengevat |
| Codes | `codes`, `code_gebruik`, `cadeaucodes` | promo en cadeau |
| Lidmaatschap | `plannen`, `abonnementen`, `betalingen`, `webhook_events`, `lid_periode`, `teller` | zie 6.6; betalingen 7 jaar met `ON DELETE SET NULL` |
| Overig | `ranglijst`, `signalen`, `beheer_log`, `meldingen`, `nieuws`, `fout_log` | |

Families, dagdoelen, contracten en dealen per buurt krijgen hun tabellen in migratie 002 (ontwerp 01 en families), met
dezelfde regels: `account_id INT UNSIGNED` met `ON DELETE CASCADE`, geld alleen via `lib/boek.js`, gedeelde rijen
(familiekas) altijd ná de eigen rijen vergrendelen.

### 7.2 Migraties

- `server/db/migreer.js` (±80 regels): `GET_LOCK('ow_migreer', 30)`, leest `schema_versie`, controleert de sha256 van
  elk al gedraaid bestand (gewijzigd: stoppen met foutcode), draait nieuwe bestanden op volgorde, één statement tegelijk,
  rij in `schema_versie` met duur.
- In productie draait het als **`preDeployCommand`** in `railway.json`; mislukt het, dan gaat de deploy niet door. De
  server migreert alleen zelf bij `OW_DEV=1`; in productie controleert hij bij het starten de verwachte versie, anders 503
  op `/api/gezond`.
- Alleen vooruit; per bestand bij voorkeur één wijziging; eerst uitbreiden, pas in een volgende release weghalen.
- Wijzigingen aan `S` via `MIGRATIES` in `gedeeld/stand-schema.js`, uitgevoerd door de server bij het laden.

### 7.3 Pool en transacties

`createPool({ uri, connectionLimit: 10, maxIdle: 4, idleTimeout: 60000, queueLimit: 200, waitForConnections: true,
enableKeepAlive: true, keepAliveInitialDelay: 10000, connectTimeout: 10000, timezone: 'Z', supportBigNumbers: true,
bigNumberStrings: false, charset: 'utf8mb4_unicode_ci' })` en `SET time_zone = '+00:00'` bij elke nieuwe verbinding. Volle
wachtrij: 503 "Even druk". Query's boven 200 ms worden gelogd met de route. `db.tx(fn)`: bij 1213 of 1205 tot 3 keer
opnieuw. `binlog_row_image=MINIMAL`.

### 7.4 De reset

1. Spel staat offline (sinds 5 december). Nieuwsbericht klaarzetten: "Onderwereld is terug. Iedereen begint opnieuw."
2. Handmatige back-up in Railway plus `mysqldump --single-transaction` van de oude database; herstel van die dump één keer
   lokaal proberen. De dump 90 dagen versleuteld bewaren (niet in de repo), daarna verwijderen.
3. **Nieuwe MySQL-service** (8.4 LTS, vaste tag, PITR aan). Het oude volume niet wissen (dat wist ook zijn back-ups); de
   oude service na 90 dagen verwijderen.
4. Geheimen: `JWT_SECRET` verdwijnt. Nieuw: `OW_GEHEIM` (HMAC van IP-hashes, e-mailtokens, cadeaucodes), `OW_SLEUTEL`
   (TOTP-geheimen), `OW_CASINO_SLEUTEL` (casinozaden), elk 32 bytes. Productie start niet als er één ontbreekt of te kort is.
5. Deploy; de pre-deploy-stap maakt alles leeg aan. Daarna `railway run node scripts/maak-beheerder.js <naam>`: zet de rol
   en start de TOTP-koppeling.
6. De opstartcode ruimt oude sleutels in de browser op: `ow_token`, `onderwereld_v1*`, `stad_skin`, `ow_dev`.

### 7.5 Back-ups (K)

- Railway-volumeback-ups dagelijks, wekelijks en maandelijks (6, 27, 89 dagen) en **PITR** (binlog 7 dagen).
- **Nachtelijke dump** naar een bucket (Railway-cron-dienst, 04:17: `mysqldump --single-transaction --routines --events
  --hex-blob | gzip`), 30 dagen bewaard. Zo kun je één tabel of één account terugzetten.
- Vóór de lancering één volledig herstel oefenen (PITR naar een nieuwe service, `migreer --status`, steekproef van 10
  spelers) en de tijd noteren; doel binnen 30 minuten. Daarna elk kwartaal, plus elke maand `scripts/herstel-test.sh`.

### 7.6 Opruimen (taak `opruimen.js`, elke nacht, in stukken van 5.000 rijen)

`opdracht` > 72 uur; `klus_ticket` > 30 dagen (`invoer` al na 7 dagen leeg); `spelstand_kopie` > 7 dagen; `markt_koers`
volgens 6.4; `casino_ronde` volgens 6.5; `sessies` verlopen > 7 dagen; `email_tokens` verlopen; `webhook_events` verwerkt
> 90 dagen; `grootboek` > 90 dagen naar `grootboek_dag`; `fout_log` > 30 dagen; `inlog_fouten` > 1 dag.

## 8. Beveiliging en lancering

### 8.1 Sessies (M)

- Cookie `__Host-ow` in productie (`ow` lokaal): 32 willekeurige bytes (base64url), `HttpOnly; Secure; SameSite=Lax;
  Path=/`, 30 dagen vast en 7 dagen stil; in de database alleen de sha256. `gezien_op` hooguit eens per 5 minuten bijwerken.
- `mw/sessie.js` leest sessie en account in één query (`status`, `rol`, `tier`, `tier_tot`, `apparaat`, `verdacht`).
- Uitloggen: sessie weg, cookie gewist, `Clear-Site-Data: "cookies"`. Wachtwoord wijzigen, ban, "overal uitloggen": alle
  sessies weg.
- **CSRF** op alles behalve GET en HEAD (webhooks uitgezonderd, die controleert de provider): `Sec-Fetch-Site` moet
  `same-origin` zijn; zonder die kop moet `Origin` gelijk zijn aan `SITE_URL`; alleen `application/json`; kop `X-OW: 1`.

### 8.2 Wachtwoorden (K)

- scrypt uit `node:crypto` (N = 2^15, r = 8, p = 3, threadpool, ±180 ms hier), opgeslagen als `scrypt$N$r$p$zout$hash`,
  vergelijken met `timingSafeEqual`; hooguit twee tegelijk berekenen. Bij een onbekende naam toch een nephash (gelijke tijd).
- 10 tot 64 tekens, niet gelijk aan of met daarin de naam, niet in de lijst van 10.000 bekende wachtwoorden
  (`server/lib/zwak-ww.txt`), geen eisen aan tekensoorten. Spelerstekst: "Kies een wachtwoord van minstens 10 tekens. Een
  zin van een paar woorden werkt prima."
- Wachtwoord vergeten via e-mail: token 30 minuten, één keer bruikbaar, daarna alle sessies weg.

### 8.3 Beheer (K)

- Rechten alleen uit `accounts.rol`; `ADMIN_USERS` bestaat niet meer. Eerste beheerder via `scripts/maak-beheerder.js`.
- Aparte sessie (`soort = 'beheer'`, cookie `__Host-owb`, `SameSite=Strict`, 12 uur vast, 1 uur stil) na wachtwoord en
  **TOTP** (RFC 6238, 30 s, 6 cijfers, ±1 stap; geheim versleuteld met `OW_SLEUTEL`). `/api/beheer/*` accepteert alleen
  die cookie.
- Gevoelige acties (geld, lidmaatschap, rol, ban, verwijderen) vragen opnieuw TOTP en zijn daarna 15 minuten toegestaan
  (`sessies.bevestigd_tot`).
- `beheer_log` met IP-hash en sessie-hash, niet te wissen vanuit het paneel. `/beheer`: strikte CSP, `no-store`,
  `X-Robots-Tag: noindex`.

### 8.4 Rem en het adres van de speler (K)

```js
function clientIp(req) {                       // IP_HEADER=x-real-ip in productie (Railway zet die aan de rand)
  const v = process.env.IP_HEADER && String(req.get(process.env.IP_HEADER) || '').trim();
  const ip = (v && net.isIP(v) ? v : req.socket.remoteAddress || '?').replace(/^::ffff:/, '');
  return net.isIPv6(ip) ? ip.split(':').slice(0, 4).join(':') + '::/64' : ip;
}
```

`trust proxy 1` blijft alleen voor `req.protocol`. Vóór de lancering op staging één keer `X-Real-IP`, `X-Forwarded-For`
en het socketadres loggen, ook met een vervalste `X-Forwarded-For`; opnieuw als er een CDN voor komt.

| Wat | Sleutel | Grens | Bij overschrijding |
|---|---|---|---|
| Inloggen mislukt | naam+IP / naam / IP | 5 per 15 min / 30 per uur / 100 per dag (alleen mislukte; naam+IP terug op 0 bij succes) | 429 "Te veel pogingen. Probeer het over {n} minuten opnieuw." met de echte wachttijd |
| Registreren | IP | 5 per uur | 429 |
| Wachtwoord vergeten | IP / e-mail | 5 / 3 per uur | altijd "Als dit adres bij ons bekend is, krijg je een mail." |
| Klus start | account | 1 per 2 s | 429 |
| Opslaan `S` | account | 30 per minuut | 429, de schil wacht |
| Winkel | account | 10 per minuut | 429 |
| Casino | account | `ronde` 4 per s en 600 per 10 min, `actie` 10 per s | 429 "Rustig aan." |
| Markt handel | account | 30 per minuut | 429 |
| Codes | account / IP | 10 / 30 per uur | 429 |
| Fout- en CSP-meldingen | IP | 20 per 10 min | stil negeren |
| Openbaar (ranglijst, profiel) | IP | 60 per minuut | 429 |
| Webhook | IP | 120 per minuut | 429 |
| Overige API | account | 300 per minuut | 429 |

Tellers in een `Map`, elke minuut opgeruimd; mislukte inlogpogingen per naam in `inlog_fouten` (overleven een herstart).

### 8.5 Kopteksten en CSP (K)

Eén middleware `mw/veilig.js`, geen `X-Powered-By`. **Strikt** op `/`, de websitepagina's, `/beheer`, `/game` en `/stad`:

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-{N}'; script-src-attr 'none';
  style-src 'self' 'nonce-{N}'; style-src-attr 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self';
  connect-src 'self'; media-src 'self' blob:; worker-src 'self' blob:; manifest-src 'self'; object-src 'none';
  base-uri 'none'; form-action 'self'; frame-ancestors 'none'; report-uri /api/csp
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), fullscreen=(self)
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Resource-Policy: same-origin
```

- **Overgangsbeleid** (tijdens de bouw op `/game`, blijvend op `/verhaal`): `script-src 'self' 'unsafe-inline';
  script-src-elem 'self' 'nonce-{N}'; script-src-attr 'unsafe-inline'`, de rest gelijk. Een geïnjecteerde `<script>`
  draait dan niet; een handler wel. Zolang `/game` dit heeft, staat de strikte variant ernaast als
  `Content-Security-Policy-Report-Only`. Bij de lancering: strikt afgedwongen op `/game`.
- `{N}` per verzoek nieuw (`{{NONCE}}` in elk sjabloon). Geen `'unsafe-eval'`, nergens.
- Naar de betaalpagina gaat de browser met een gewone navigatie; terugkeeradressen alleen uit een vaste lijst.

### 8.6 Invoercontrole (K)

- `express.json` met grens 16 KB, voor opslaan 80 KB, voor `klus/einde` 32 KB, voor de verhaalstand 1 MB. Kapotte JSON
  geeft 400 met JSON.
- Per route een schema (`server/lib/check.js`: type, lengte, bereik, vaste waarden); onbekende velden geweigerd.
- Stand: `gedeeld/stand-schema.js`; `__proto__`, `constructor`, `prototype` geweigerd, diepte ≤ 8, getallen eindig.
  Weigeren met het pad van het foute veld (422).
- SQL alleen met parameters; sorteringen uit vaste lijsten. Tekst van spelers alleen via `OW.h` of `textContent`; URL's
  alleen als ze met `/` of `https:` beginnen.

### 8.7 Gezondheidscheck en opstarten (K)

`GET /api/gezond` (en `/api/health` voor `railway.json`): `SELECT 1` met 1 s tijdslimiet, `schema_versie` is de
verwachte versie, bundels gebouwd. 200 `{ok:true}` of 503 `{ok:false}`. Voor beheer `GET /api/gezond/diep`: pool, laatste
run van elke taak (`server_kv`), open webhooks ouder dan 1 uur, fouten van het laatste uur. De server luistert eerst en
verbindt de database op de achtergrond (elke 5 s); zonder database toont hij de onderhoudspagina. `keepAliveTimeout`
65 s, `headersTimeout` 66 s, `node --max-old-space-size=256`, `RAILWAY_DEPLOYMENT_DRAINING_SECONDS=10`.

### 8.8 Logging (K)

`server/log.js`: één JSON-regel per gebeurtenis op stdout: `{t, niv, msg, req, route, status, ms, account}`. Een `req`-id
per verzoek (ook als kop `X-OW-Req`). Nooit wachtwoorden, tokens, cookies, e-mailadressen of volledige IP-adressen; IP
alleen als HMAC met een dagelijks wisselend zout. Fouten uit de browser via `POST /api/fout` in `fout_log`.

### 8.9 Foutpagina's (K)

Door de server gemaakt in de stijl van de site: 404 ("Doodlopende steeg", met links naar Spel, Hulp en de voorpagina),
500 ("Hier ging iets mis aan onze kant. We hebben het genoteerd." met het `req`-id), 503 onderhoud (`OW_ONDERHOUD=1`;
beheerders en `/api/gezond` gaan erlangs). API-fouten altijd JSON `{fout, code}`. Globale foutafhandelaar en
`process.on('unhandledRejection')`. Bij `SIGTERM`: geen nieuwe verzoeken, lopende afmaken (max 10 s), taken stoppen, pool dicht.

### 8.10 Beheerpaneel (M)

`/beheer` (oud `/admin` stuurt door), eigen bundel. Elke actie vraagt een reden en komt in `beheer_log`; geld en xp gaan
als grootboekregel met herkomst `beheer`, nooit door een getal te overschrijven.

| Tab | Wat | Lancering |
|---|---|---|
| Spelers | zoeken, profiel, stand, tegoed, grootboek, sessies intrekken, ban met reden, verwijderen, terugdraaien vanaf tijdstip | ja |
| Signalen | open signalen met getallen, afhandelen, verdacht aan of uit | ja |
| Lidmaatschap | `lid_periode`, abonnementen, betalingen, terugbetalen, toekennen met einddatum, compensatie voor iedereen | ja |
| Codes | promocodes en partijen cadeaucodes | ja |
| Fouten en gezondheid | `fout_log` met bestand en regel, `/api/gezond/diep` | ja |
| Markt | fondsen, nieuws plaatsen | later |
| Nieuws en meldingen | berichten plaatsen, meldingen van spelers | later (eerst via database) |

## 9. Prestatiebudgetten

Gemeten in Playwright met Chromium: telefoon 390×844, `deviceScaleFactor` 3, CPU-vertraging geijkt (10.4), netwerk
1,6 Mbit/s met 150 ms rondreis; plus computer 2560×1440 zonder CPU-rem. Mediaan van 3 metingen.

| Wat | Budget | Nu |
|---|---|---|
| Verzoeken tot speelbaar `/game` | ≤ 6 | ±100 |
| JS `kern` + `klik` brotli | ≤ 250 KB (hard 280) | 549 KB (alles) |
| JS `mg` / `casino` brotli | ≤ 120 KB / ≤ 140 KB | |
| CSS `klik` onverpakt / brotli | ≤ 180 KB / ≤ 30 KB | 858 / 147 KB |
| CSS `mg`, `casino` | elk ≤ 60 KB onverpakt | |
| Fonts | ≤ 4 bestanden, ≤ 100 KB, 2 vooraf | Google, 4 families |
| `/game` speelbaar koud / warm | ≤ 3,0 s / ≤ 1,2 s | |
| Stilstaand scherm 30 s | 0 lange taken, kloktik ≤ 2 ms | elke seconde 10 tot 50 ms |
| Langste taak bij paginawissel | ≤ 50 ms (anders `OW.yield()`) | |
| Tik tot beeld (Event Timing) | p95 ≤ 100 ms telefoon, ≤ 50 ms computer | |
| Scrollen door de langste lijst | ≥ 55 fps, 0 frames > 50 ms | |
| `backdrop-filter` in `klik`, `mg`, `casino` | 0 | 54 |
| Oneindige animaties in beeld | ≤ 3, alleen `transform`/`opacity` | tientallen |
| `box-shadow` met blur > 24 px | ≤ 2 losse elementen per scherm, nooit per lijstitem | |
| Vaste of plakkende lagen tegelijk | ≤ 3 | |
| DOM-knopen per pagina | ≤ 1.500 (hard 2.500), inline SVG ≤ 400 | |
| `localStorage` schrijven | ≤ 1 per 10 s, ≤ 64 KB per sleutel, ≤ 3 ms | 575 KB per seconde |
| Minigame | ≥ 55 fps, frame p95 ≤ 20 ms, JS ≤ 4 ms per frame, invoer tot beeld mediaan ≤ 50 ms en p95 ≤ 80 ms | Rennen 22 fps, 132 ms |
| JS-heap na 10 min / na 20 paginawissels | ≤ 50 MB / ≤ +5 MB | |
| `S` / opslaan op de server | ≤ 16 KB typisch, 64 KB hard / ≤ 30 ms | honderden KB |
| API lokaal | p95 ≤ 150 ms; `klus/einde` ≤ 60 ms; casino `ronde` ≤ 80 ms | |

**Lintregels** (elke `npm test`, zonder browser): geen `backdrop-filter`; geen `setInterval` buiten `kern/klok.js`; geen
`offsetWidth`/`offsetHeight` buiten `kern/meet.js`; `localStorage.setItem` alleen in `kern/bewaar.js` en
`mg/mg-invoer.js`; hooguit 12 oneindige animaties per bundel; geen `transition: all`; geen keyframes op `box-shadow`,
`filter`, `width`, `height`, `top`, `left`.

**Css die snel blijft**: drie schaduwtokens (`--sch-1..3`), gloed op een pseudo-element dat alleen `opacity` animeert,
`.vak{contain: layout paint style}`, lange lijsten met `content-visibility: auto`, oneindige animaties gepauzeerd buiten
beeld en bij `prefers-reduced-motion`.

**Zuinige stand**: `html.zuinig` (schaduw niveau 1, geen decoratieve animaties, minigame-DPR 1). Vanzelf aan als
`deviceMemory ≤ 4` of `hardwareConcurrency ≤ 4` én de eerste 10 s meer dan 3 lange frames tonen; schakelaar "Lichtere
weergave" in Instellingen (`S.inst.zuinig`).

**Na de lancering**: 5% van de sessies stuurt eens per 60 s een klein pakket naar `POST /api/meet` (p75/p95 Event Timing,
lange frames met script en regel, fps per minigame, `deviceMemory`, schermgrootte, zuinig aan of uit). Geen namen, geen IP.
Vermeld in de privacytekst.

## 10. Testen (G, groeit mee met elk onderdeel)

Alles met `node:test` en `require('playwright')`. Geen nieuwe afhankelijkheden.

### 10.1 Opdrachten en lagen

`npm test` = `node scripts/test.js`: slot `/tmp/claude-0/ow-test.lock`, database `ow_test` leeg op de bestaande
MariaDB-socket, migraties, testserver op 3199 (`OW_TEST=1`, `OW_BETAAL=nep`, `OW_DEV=0`); alleen die eigen server wordt
gestopt. De dev-server op 3100 blijft ongemoeid. Uitvoer `spec` op het scherm, `junit` en beelden naar `tests/uit/`.

| Laag | Map | Parallel | Streeftijd | `npm test` | `test:alles` |
|---|---|---|---|---|---|
| Eenheid (incl. lint, bundels, globals) | `tests/eenheid` | 2 processen | ≤ 40 s | ja | ja |
| Server (API) | `tests/server` | 1 | ≤ 90 s | ja | ja |
| Verhaal-rook | `tests/verhaal` | 1 browser | ≤ 60 s | ja, eerste browserlaag | ja |
| Speel: pagina's en stromen | `tests/speel` | 1 browser | ≤ 3 min | ja | ja |
| Speel: minigames (nep-klok) | `tests/speel/mg` | 1 browser | ≤ 4 min | ja | ja |
| Visueel | `tests/visueel` | 1 browser | ≤ 2 min | telefoon, pagina's met basisbeeld | ook computer |
| Aap (600 klikken, zaad uit de datum) | `tests/speel/aap.test.js` | 1 browser | 90 s | nee | ja |
| Bots en simulaties | `tests/sim` | 2 processen | ≤ 3 min | nee | ja |
| Prestatie | `tests/prestatie` | 1, machine rustig | ≤ 12 min | nee | ja |

`npm test` ≤ 12 min, `test:alles` ≤ 30 min en verplicht vóór elke deploy. Ook: `test:snel` (eenheid + server),
`test:een -- <bestand> [--herhaal 20]`, `test:visueel -- --bijwerken`. Time-out 30 s per test, 60 s per browsertest,
geen `.only`.

### 10.2 Testhaken

Alleen bij `OW_TEST=1` (de server weigert te starten met `OW_TEST` en `NODE_ENV=production`):
`klik/src/toets/toets.js` achteraan de bundels met `window.__OW_TOETS = {klaar(), stand(), tegoed(), mg:{staat(), zaad(n)},
fouten}`; `klaar()` is waar als er geen verzoek, frame of opslag meer wacht (de enige manier van wachten in een test).
Server: `POST /api/test/account {tier, stand:'nieuw'|'midden'|'rijk'|'cel', tegoed}`, `POST /api/test/tijd {plus_ms}`,
`POST /api/test/zaad {casino, mg, klus}`. Elke test maakt zijn eigen account. Een eenheidstest controleert dat de
productiebundel geen `__OW_TOETS` bevat.

### 10.3 Rekentests die haalbaar zijn

| Test | Hoe |
|---|---|
| Formules (kans, buit, wachttijd, energie, borg) | tabellen uit ontwerp 01 in `tests/eenheid/tabellen/*.json`, alle rijen exact |
| Eigenschappen | eigen generator met zaad, 2.000 gevallen: kans 0..1, buit ≥ 0, meer training nooit lagere kans, VIP-wachttijd ≤ gratis, energie monotoon en ≤ max |
| Casino-RTP, op te sommen (roulette, mines, kraslot, videopoker-tabel, slots met vaste strips zonder vallen) | **exact** door alle uitkomsten op te sommen |
| Casino-RTP, niet op te sommen | 200.000 rondes met vast zaad, grens **4 standaardfouten uit de steekproef zelf**; 10 miljoen in `npm run sim` |
| Casino-toeval | `stroom` in Node en browser gelijk over 10.000 getallen; `r.int(25)` 10⁶ keer met χ² binnen de grens; elke ronde na te spelen tot dezelfde `uit` |
| Markt | met `Z = 0` en zonder sprong is één tik exact de formule; `Z` over 100.000 trekkingen gemiddelde < 0,013 en variantie 1 ± 0,02; geen negatieve prijs; crash sluit het fonds; tik 60 s en 300 s geven over een dag dezelfde verdeling (2.000 paden, 4 standaardfouten) |
| Grootboek | 10.000 willekeurige API-aanroepen: `grootboek` + `casino_ronde` per account en munt = saldo, nooit onder nul |
| Bewaker | perfecte bot over N = 5, 10, 50, 100 klussen blijft in 99,9% onder `1 + 1,2/√N` |
| Minigames, determinisme | elk spel met zaad 1..20 en een vaste invoerlijst geeft een vaste hash van de uitslag |

### 10.4 Speel-, minigame-, visuele en prestatietests

- **Pagina's** (`tests/speel/paginas.json`, gevuld uit het UI-ontwerp; een test faalt als een `OW.pagina` ontbreekt): op
  telefoon (en computer waar het staat) opent zonder `pageerror`, `console.error` of status ≥ 400; geen horizontaal
  scrollen; geen verzoek naar `/js/` of `/css/`; hoofdactie werkt; terugknop; elke knop heeft een naam.
- **Stromen**: registreren tot eerste klus; tweede tabblad; tweede apparaat (409); opslaan faalt drie keer (balk, daarna
  groen); klus met verbinding weg na `einde` geeft na herstel dezelfde uitslag; casinoronde idem; offline alleen kijken.
- **Minigames op de nep-klok**: `page.clock.install()` vóór `goto`, frames exact 1000/60 ms, echte toetsen en tikken.
  Eerste test: `e.timeStamp` en `performance.now()` volgen de nep-klok. Per spel: bot `perfect` wint 20/20 zaden met
  toetsen én tikken, `niets` verliest altijd, pauze bij tabwissel (speltijd, klok en opslaan stil, veld verborgen),
  uitslag heeft de juiste vorm. In Node (`tests/sim`): `mens` (goed, gemiddeld, slecht) binnen de band van het
  minigame-ontwerp ±5 procentpunt, `stamper` wint ≤ 5%.
- **Eigen personage**: per spel met `persoon` twee accounts met een duidelijk ander karakter; sleutel gelijk aan
  `Persoon.sleutel(spec)` en de spelerkaders verschillen > 10% van de pixels.
- **Visueel**: nep-klok, vast zaad, `animations:'disabled'`, maskers uit `paginas.json`, DPR 1; vergelijken op een canvas
  (YIQ-drempel 0,1), falen bij > 0,2% afwijkende pixels of één blok van 8×8 helemaal anders. Basisbeelden per
  Chromium-versie; een andere versie geeft geel. Een pagina krijgt een basisbeeld als hij af is; bij de lancering hebben
  alle pagina's er een.
- **Prestatie**: eerst ijken (vaste rekenlus, factor `clamp(1, 6, 4 × gemeten/referentie)`), rust eisen
  (`loadavg < 0,8`, anders tot 2 min wachten en dan geel), echte klok en `mens`-bot, mediaan van 3, LoAF en Event Timing.

### 10.5 Verhaal-rook

Eerste browserlaag: testaccount, `/verhaal` laadt, hoofdstuk 1 start, Bella Napoli in, fietsen, een cutscène; geen
consolefouten; een netwerkfilter faalt op elk verzoek buiten `/verhaal/`, `/img/`, `/audio/`, `/media/`, `/fonts/` en
`/api/verhaal/*`; één basisbeeld van hoofdstuk 1; stand opslaan, herladen, hoofdstuk en positie zijn er nog. Samen met
`BEVROREN.sha256` in elke run.

### 10.6 Wisselvallige tests

Geen herhalen-tot-groen: slaagt iets pas bij een tweede poging, dan is de uitslag "wisselvallig" (rood in `test:alles`).
`tests/quarantaine.json` met `{test, reden, eigenaar, tot}`: hooguit 3 tests en 7 dagen; verlopen is rood. Een nieuwe
browsertest moet eerst 20 keer achter elkaar groen zijn.

Een onderdeel is pas af als zijn tests in `npm test` staan en slagen.

## 11. Omvang en wat bij de lancering af moet

| Onderdeel | Omvang | Bij de lancering | Later |
|---|---|---|---|
| Verhaal bevriezen + rooktest | M | alles | |
| Bundelaar, fonts, sjablonen met nonce | M | alles | bronkaart |
| Schil (S/T, acties, morph, vakken, `OW.tot`, router, klok, opslaan, apparaat) | G | alles | |
| Pagina's overzetten | G (grootste post) | alle pagina's ≥ niveau 2, met actie met waarde niveau 3 | sectie `"oud"` leeg binnen 4 weken |
| Minigame-raamwerk | M | kern, invoer, correctie en bijstellen, lus, doek, pauze, `ctx.oordeel`, invoer meesturen | kalibratiescherm, naspelen op de server |
| Minigames overzetten | G | alle spellen bij een misdaad of de bajes | huurmoordspellen als die later komen |
| Server opsplitsen, migraties, sessies, rem, kopteksten, logging, foutpagina's | M | alles | |
| Beheer met TOTP en aparte sessie | K | alles | tweede factor voor spelers (vrijwillig) |
| Acties met waarde (opdracht, tickets, bronnen, wacht, justitie, training, winkel, bank, bezit, witwas) | G | alles van het klikspel | stadsmissies met de stad |
| Bewaker, signalen, terugdraaien | M | alles | wekelijkse ronde met eigen scherm |
| Markt | M | motor, opslag, opvragen, handelen, nieuws uit de taak | beheer plaatst nieuws, koersalarm en limietorders |
| Casino | G | alle spellen die blijven | pagina om oude rondes na te rekenen |
| Lidmaatschap en betalen | G | fase 0, of fase 1 met herroepingsknop als het contract er is | fase 2 (abonnement, incasso, upgrade naar rato) |
| E-mail (bevestigen, herstel, bewijs) | M | alles | |
| Codes, cadeaucodes, ranglijst, servertijd | K elk | alles | archief van ranglijsten per week |
| Beheerpaneel | M | zie 8.10 | markt, nieuws, meldingen |
| Back-ups | K | volume, PITR, nachtelijke dump, herstel geoefend | |
| Prestatie | K | budgetten, lintregels, zuinige stand | `/api/meet` binnen 2 weken |
| Tests | G | `npm test` en `test:alles` groen | |

Ruwe optelsom voor techniek alleen (zonder inhoud van pagina's, stad en teksten): **±11 tot 13 weken** bouwerwerk, in
drie stromen (schil en pagina's, minigames, server). Met twee stromen ±16 tot 19 weken.

## Raakvlakken

| Ontwerp | Ik heb nodig | Ik lever |
|---|---|---|
| 01 spel en economie | getallen voor `gedeeld/regels` en `grenzen.js` (kans, buit, wachttijd, energie, plafonds, `minDuur` per klus), `EV_perfect` per klus en rang voor de bewaker, fondsen met parameters, kosten, de soorten in `grootboek.soort`, keuze markttik (60 of 300 s), tabellen voor migratie 002 | tickets en `lib/boek.js` (vervangt `server/grootboek.js` en `server/klus.js` uit 01 §Bouwvolgorde op dezelfde plek: `server/lib/` en `server/routes/`), `gedeeld/` in plaats van `public/js/kern/` (laadt in Node en browser), markt-motor met instelbare tik, schema v2 |
| Minigames | per spel `minDuur`, formule voor `s` uit treffers en missers, vensters per niveau binnen de ondergrens ±60/±75 ms | `MG`-API, `ctx.oordeel`, correctie, `stats`, `gedeeld/mg/` zonder DOM, nep-klok en bots |
| Casino | welke spellen blijven, limieten, verdenking, cashback, RTP-tabel als één bron, of crash blijft | zaden, rondeprotocol, motoren per versie, `casino_ronde`, exacte RTP-tests |
| 03 UI en klikspel | pagina's en adressen, letters (4 fonts), schaduw binnen de tokens; tellers worden `OW.tot` in plaats van klokvakken | vakken met morph, acties, router, `OW.h`, `OW.tot`, budgetten en lintregels, zuinige stand |
| 04/05 stad | eigen bundel `stad`, wat de stad aan `S` toevoegt (`S.stad`: alleen weergave), stadsmissies met `minDuur` uit de missiedata; geen `S.gezocht` (hitte staat in `bron`) | `kern`-bundel, `MG` in de stad, tickets met `bron:'stad'`, poort op tier |
| 06 personage | `Persoon.spec`, de tekenaars, het spriteblad | plek en bundels, `Persoon.beeld` (gecachet beeld), `Persoon.controle` op de server, kleding als `bezit` |
| Families | tabellen in migratie 002, familiekas met plafond | schema-regels, slotvolgorde, taakplanner met `GET_LOCK` |
| 08 website en teksten | pagina's, teksten, voorwaarden- en privacyversie (met `/api/meet`), teksten bij herroepen en opzeggen | sjablonen met nonce, sessiecookie, routes, sitemap, foutpagina's; lint op gedachtestreepjes |

## Bouwvolgorde

1. **Fundament** (week 1-2): `server/` opsplitsen zonder gedrag te veranderen, `config.js` (geheimen verplicht), `log.js`,
   `mw/fouten.js`, `gezond.js`, `db/{pool,tx,migreer}.js` + `001-basis.sql`, `railway.json` met `preDeployCommand`,
   `scripts/test.js` met de eerste servertests.
2. **Verhaal bevriezen**: `scripts/bevries-verhaal.js`, `public/verhaal/**`, `routes/verhaal.js`, `BEVROREN.sha256`,
   `tests/verhaal/rook.test.js`. Vanaf hier mag alles in `public/js` veranderen.
3. **Inloggen en veiligheid**: `routes/auth.js`, `mw/{sessie,csrf,rem,ip,veilig,apparaat}.js`, `lib/{wachtwoord,totp}.js`,
   `scripts/maak-beheerder.js`, `lib/mail/*`, servertests.
4. **Bundelaar en schil**: `lib/bundel.js`, `lib/sjabloon.js`, `klik/bundels.json`, `klik/game.html`,
   `klik/src/kern/{ow,klok,api,staat,tegoed,bewaar,morph,vak,actie,router,brug,start}.js`, `gedeeld/stand-schema.js`.
   Dezelfde week: alle oude pagina's op niveau 0 en de `data-doe`-codemod (niveau 2 waar het kan).
5. **Acties met waarde**: `gedeeld/{regels,bronnen,grenzen}/*`, `lib/{opdracht,boek,bron,wacht,tegoed}.js`,
   `routes/{klus,justitie,training,winkel,bank,bezit,witwas,codes}.js`, `taken/{tickets-af,nacht,ranglijst}.js`,
   `lib/bewaker.js`; de pagina's met die acties naar niveau 3.
6. **Minigame-raamwerk**: `klik/src/mg/mg-*.js`, `gedeeld/mg/*`, daarna de spellen in de volgorde van 4.5, elk met zijn
   test op de nep-klok en zijn bots.
7. **Pagina's** volgens het UI-ontwerp in `klik/src/paginas/*` en `klik/src/css/*`, elk met zijn regel in `paginas.json` en
   zijn basisbeeld.
8. **Markt en casino**: `lib/markt.js`, `taken/markt-tik.js`, `routes/markt.js`; `gedeeld/casino/*`, `lib/casino.js`,
   `routes/casino.js`, `taken/casino-af.js`, `klik/src/casino/*`.
9. **Lidmaatschap**: `lib/lid.js`, `lib/betaal/{provider,nep}.js`, `routes/{lid,betaal}.js`, `taken/lid.js` (fase 0),
   daarna de echte provider (fase 1), na de lancering fase 2.
10. **Beheer**: `public/beheer/*`, `routes/beheer.js`.
11. **Opruimen en lancering**: brug en sectie `"oud"` zo leeg mogelijk, strikte CSP op `/game`, prestatietests groen,
    IP-meting op staging, back-up en herstel geoefend, reset (7.4), deploy.

## Hoe we testen dat het af is

- `npm test` op een schone checkout twee keer achter elkaar groen binnen 12 minuten; `npm run test:alles` groen of alleen
  geel met een gemelde reden; quarantaine leeg.
- Verhaal: controlesom ongewijzigd, rooktest groen, geen verzoek buiten de toegestane paden, geen CSP-melding.
- `/game` doet ≤ 6 verzoeken tot speelbaar en haalt de budgetten uit hoofdstuk 9 op telefoon en computer.
- In `klik/src` geen inline handlers, geen `Date.now()` buiten `klok.js`, geen `innerHTML =` buiten `morph.js`, geen
  `setInterval` buiten `klok.js`, geen `backdrop-filter`, geen schrijven naar `T` buiten `tegoed.js`; strikte CSP
  afgedwongen op `/`, `/beheer`, `/game`, `/stad` zonder meldingen bij de speeltests.
- Console: `T.tegoed.zwart = 1e12`, `T.tier = 2` of `S.profiel.outfit` op een stuk dat je niet hebt, en daarna een klus:
  de server boekt alleen wat bij de echte stand hoort.
- Een verzonnen `klus/einde` met `s = 1` binnen 0,3 × `minDuur`: `s` telt als 0,2 en er is een signaal `tempo`.
- Klus starten en het tabblad sluiten: na 15 minuten afgerond met `s = 0,2`. Hetzelfde `einde` drie keer: één uitslag.
- Klok van het toestel een dag vooruit: geen wachttijd, uitbetaling, rente of koers verandert.
- Zelfde casinoronde drie keer: één afschrijving; andere inzet onder dezelfde `ronde_id`: 409. Verbinding weg tijdens een
  draai: na herstel dezelfde uitslag. Geen antwoord van een open ronde bevat bommen, kaarten of knalpunt.
- `GET /api/markt` bevat nooit `params`, `markt_staat` of nieuws met `zichtbaar_op` in de toekomst; twee spelers zien op
  hetzelfde moment dezelfde koers.
- Betalen met de nep-provider: elke overgang uit 6.6 geeft de juiste `lid_periode`; dezelfde webhook vijf keer geeft één
  periode; een verkeerd bedrag doet niets; de taak tweemaal tegelijk geeft één incasso; herroepen betaalt alles terug.
- `/api/gezond` geeft 503 zonder database en bij een openstaande migratie; kopteksten en CSP op elke paginasoort;
  inlogrem werkt met een vervalste `X-Forwarded-For`; beheer zonder TOTP komt nergens.
- Herstel van een back-up is geoefend en de tijd staat in `docs/revamp/`.

## Vragen voor de eigenaar

1. **Betaalprovider**: Mollie (Nederlands, iDEAL, je regelt btw zelf; ons advies), Stripe, of een partij die de verkoop en
   btw overneemt (Paddle, Lemon Squeezy, ±7% duurder bij deze prijzen en zonder iDEAL)? Is er bij de lancering geen
   contract, dan lanceren we in fase 0: menukaart, cadeaucodes en lidmaatschap alleen via toekenning.
2. **Leeftijd**: het hele spel 18+, of 16+ met een aparte bevestiging van 18+ voor het casino en voor betalen?
3. **E-mailadres**: verplicht bij registreren (dan werkt wachtwoord vergeten voor iedereen) of pas bij betalen?
4. **Railway**: mogen we een nieuwe MySQL-service (8.4 LTS) met point-in-time-herstel en een kleine bucket voor de
   nachtelijke dump aanmaken? Dat kost een paar euro per maand extra; de oude database blijft 90 dagen staan.

## Bezwaar tegen de koers

- **Koers 2.5: "de rest van de spelregels blijft in de browser draaien" met "een strengere controle op wat een spelstand
  per verstreken tijd kan verdienen".** Wij stellen voor (samen met ontwerp 01): de server beslist over alles met waarde
  en gooit de dobbelsteen van elke klus; de regels staan in `gedeeld/` en draaien in browser én server, maar alleen de
  uitkomst van de server telt. Reden: een controle per verstreken tijd laat een valsspeler ±4× een gewone speler halen
  (berekening in de bespreking §4); met tickets blijft alleen de minigamescore over, hooguit ×1,32. Gevolg: offline
  spelen kan alleen nog voor kijken. Alternatief als de groepseigenaar dit afwijst: de tussenvorm uit ontwerp 01 (plafond
  per opslag van `1,3 × energie × W(r) × 2,0`), met één gedeelde energie-emmer op de server.
- **Koers 2.6 zegt "nieuw `JWT_SECRET`".** Geen JWT meer, maar sessies in de database met een `HttpOnly`-cookie: een token in
  `localStorage` is met één XSS-lek gestolen en niet in te trekken; een sessie wel. Het nieuwe geheim heet `OW_GEHEIM`.
- **Koers 2.1 "daarna raakt geen wijziging het verhaal nog"** klopt alleen als ook de API voor het verhaal bevroren is.
  Het bevriezen vraagt vijf kleine aanpassingen in de kopie (1.3) en een vast contract `/api/verhaal/*`.
