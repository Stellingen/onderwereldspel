# 02 · Techniek: klikspel en server

Definitieve technische opzet voor de herbouw. Onderbouwing: inventaris 01 (techniek en fouten), 04, 08 en de samenvattingen
van 02, 03, 05, 06 en 07, plus eigen lezing van `server.js`, `db.js`, `game.html`, `state.js`, `ui.js`, `main.js` en
`verhaal.html`. Gemeten op 10 december 2026: het klikspel laadt nu 72 scripts (1.998 KB, 549 KB brotli) en 26 stylesheets
(858 KB) na elkaar; 447 inline handlers (`onclick="…"`), waarvan ±300 een simpele functieaanroep.

Omvang: **K** = klein (tot 2 dagen), **M** = middel (3 tot 7 dagen), **G** = groot (1 tot 3 weken), telkens voor één bouwer.

## 0. De keuzes in het kort

1. **Verhaal bevriezen** op `public/verhaal/` met een vaste scriptlijst, een eigen API-contract (`/api/verhaal/*`) en een
   eigen spelstand. Een controlesom en een Playwright-rooktest bewaken het.
2. **Server bundelt** bij het opstarten: één script en één stylesheet per bundel, achter elkaar geplakt, niet verkleind,
   met een inhoudshash in de naam. Vijf bundels: `kern`, `klik`, `mg`, `casino`, plus `stad`, `site` en `beheer` voor de
   andere ontwerpen.
3. **Nieuwe schil**: twee objecten, `S` (de stand die de speler bewaart) en `T` (tegoed: geld, xp, lidmaatschap, van de
   server). Acties met naam, **vakken** die alleen hertekenen als hun sleutel verandert, één klok, routering op echte
   paden (`/game/misdaden`), opslaan na een wijziging.
4. **Geld en XP staan op de server.** De browser boekt optimistisch in een journaal; de server controleert elke regel
   tegen een bronnentabel met emmers per verstreken tijd en houdt het grootboek bij. Rente, zaken, huur, markt, casino en
   codes rekent de server zelf.
5. **Minigames** in één raamwerk (`MG`) met invoer op `e.code` en tijdstempel, vaste stap van 1/120 s, spelklok die pauzeert.
6. **Inloggen met een sessiecookie** (`HttpOnly`) in plaats van een JWT in `localStorage`. Sessies staan in de database en
   zijn in te trekken.
7. **Database leeg** met een nieuw schema (31 tabellen, genummerde migraties). Oude tabellen gaan na een gecontroleerde
   dump weg.
8. `npm test` draait eenheden, servertests, speltests per pagina en minigame, de verhaal-rooktest en de bundelbudgetten.

## 1. Mappen en bestanden

### 1.1 Nieuwe indeling

```
server/   index.js app.js config.js log.js   (vervangt server.js, db.js, admin.js)
  db/       pool.js migreer.js migraties/001-basis.sql …
  mw/       sessie.js veilig.js rem.js fouten.js
  routes/   auth spel verhaal bezit markt casino lid betaal codes ranglijst profiel fout beheer site gezond test (.js)
  lib/      bundel sjabloon tegoed grootboek controle tijd rng markt casino lid check (.js), betaal/, mail/
  taken/    planner.js markt-tik.js ranglijst.js abonnementen.js opruimen.js
gedeeld/  draait in Node én browser, nooit DOM: data/ regels/ casino/ persoon/ bronnen.js stand-schema.js tijd.js
public/
  klik/     game.html bundels.json src/{kern,ui,paginas,mg,casino,persoon,css}/
  verhaal/  bevroren kopie (1.3)        stad/  nieuwe stad (ontwerp stad)
  site/     voorpagina en tabs           beheer/  beheerpaneel
  fonts/ img/ media/ icons/ audio/ manifest.webmanifest
tests/    eenheid/ server/ speel/ verhaal/ prestatie/ site/ hulp/
scripts/  test.js bevries-verhaal.js dev-local.sh herstel-test.sh sim/ lp-*.js
```

`public/klik/src` en `gedeeld/` worden in productie **niet** los geserveerd, alleen als bundel. `express.static` krijgt een
vaste lijst mappen: `fonts img media icons audio verhaal stad`.

### 1.2 Wat blijft, verhuist of verdwijnt

| Nu | Wordt | Waarom |
|---|---|---|
| `server.js`, `db.js`, `admin.js` | `server/…` | één bestand van 434 regels met alles door elkaar |
| `public/js/data.js`, `lid-data.js`, `covers.js`, `jb-core.js` | `gedeeld/data/*` | de server leest ze nu via `vm`; straks gewoon `require` |
| `slot.js`, `vis.js`, `zoet.js`, `draak.js` | `gedeeld/casino/*` | motoren draaien op de server |
| formules uit `state.js`, `crimegames.js`, `actions.js` | `gedeeld/regels/*` | server controleert met dezelfde formules |
| `state.js`, `ui.js`, `main.js`, `actions.js`, `update.js`, `notap.js` | weg, vervangen door `klik/src/kern/*` | de seconde-tik, hertekenen en opslaan zijn de kern van het probleem |
| `public/js/pages/*.js` (43) | overgezet naar `klik/src/paginas/*` volgens het UI-ontwerp | geen inline handlers, vakken in plaats van hele pagina |
| minigames (`crimegames*.js`, `lockgame.js`, `flee*.js`, `carchase.js`, `jailbreak.js`, `jackgames.js`, `carheist.js`, `arrest.js`, `pages/jailjobs.js`) | `klik/src/mg/spellen/*` | zie hoofdstuk 4 |
| `public/css/*` (26 voor het spel) | `klik/src/css/*`, één bundel | |
| `game.html`, `stad.html`, `verhaal.html`, `admin.html` | `klik/game.html`, `stad/…`, `verhaal/index.html`, `beheer/beheer.html` | |
| `public/js/stad/*`, `public/stad/vendor` | kopie in `verhaal/`; de nieuwe stad komt in `public/stad/` | |
| `prev.png`, Google Fonts-links, `?v=1` in beelden | weg | ongebruikt, AVG-risico, verkeerde cache |

Na de lancering staan `public/js/` en `public/css/` leeg en worden ze verwijderd. Een test controleert dat geen enkele
pagina nog een bestand onder `/js/` of `/css/` opvraagt.

### 1.3 Verhaal bevriezen (M)

`/verhaal` laadt nu de klikspellijst door `/game` op te halen en de scriptlijst eruit te knippen (`verhaal.html:67`).
Zodra `/game` verandert, breekt het verhaal. Daarom eenmalig, met `scripts/bevries-verhaal.js`:

1. Kopieer de huidige klikspelscripts (72), de 47 stad- en verhaalscripts uit `ENGINE` en `VERHAAL`, de 31 stylesheets en
   `three.module.min.js` naar `public/verhaal/js/klik/`, `js/stad/`, `css/`, `vendor/`. Beelden, geluid en fonts blijven
   op hun plek; die mappen komen op de lijst "niet hernoemen".
2. Schrijf `public/verhaal/index.html` met drie vaste lijsten (`KLIK`, `ENGINE`, `VERHAAL`) en dezelfde laadvolgorde als nu.
   De `fetch('/game')`-truc verdwijnt.
3. Precies vier aanpassingen in de kopie, verder niets:
   - **Inloggen**: de controle op `localStorage.ow_token` wordt "vraag `/api/verhaal/ik`, 401 = naar inloggen". De cookie
     gaat vanzelf mee.
   - **API-paden**: één klein bestand `js/klik/verbinding.js` vooraan zet `fetch` om: `/api/me` → `/api/verhaal/ik`,
     `/api/state` → `/api/verhaal/stand`, `/api/session` → `/api/verhaal/sessie`, `/api/version` → `/api/verhaal/versie`,
     `/api/leaderboard` → `/api/verhaal/ranglijst`, `/api/flag` → `/api/verhaal/signaal`, `/api/redeem` → 410.
   - **Fonts** lokaal in plaats van Google Fonts.
   - **Nonce** op de inline scripts (zie 8.3).
4. `server/routes/verhaal.js` levert precies de oude antwoordvormen (`{username,since,redeemed,tier,admin,pub}`,
   `{state,rev}`, `{active,reason}`, `{players:[{name,xp,networth,rankname,day,pub,vip}]}`, `{v:'verhaal-1'}`). De stand
   komt in een eigen tabel `verhaal_stand` (één JSON-blok, tot 1 MB, met de oude `sid`-regel). Het verhaal betaalt in het
   verhaal zelf met `G.story.geld`, niet met `S.cash` (`stad-bezorg.js:8`), dus een losse stand kost spelers niets.
5. `public/verhaal/BEVROREN.sha256` bevat een controlesom per bestand. `tests/eenheid/verhaal-bevroren.test.js` faalt bij
   elke wijziging; wie echt iets moet repareren, past het bestand bewust aan in dezelfde commit.
6. Rooktest `tests/verhaal/rook.test.js` (zie 10).

Daarmee is het verhaal los van elke wijziging in klikspel, stad en API. Het contract `/api/verhaal/*` is net zo bevroren
als de bestanden.

## 2. Bundelen zonder minificatie (M)

### 2.1 Bundels

`public/klik/bundels.json` zegt per bundel welke bronbestanden in welke volgorde (jokers alfabetisch; volgorde in een
map met een nummer vooraan, `01-`, `02-`):

| Bundel | Bestanden, op volgorde | Geladen door |
|---|---|---|
| `kern` | `kern/ow.js`, `kern/klok.js`, `kern/api.js`, `gedeeld/data/*`, `gedeeld/regels/*`, `gedeeld/bronnen.js`, `gedeeld/stand-schema.js`, `kern/staat.js`, `kern/geld.js`, `kern/bewaar.js`, `kern/vak.js`, `kern/actie.js`, `kern/router.js`, `gedeeld/persoon/persoon.js`, `persoon/persoon-svg.js`, `persoon/persoon-pix.js` | `/game` en `/stad` |
| `klik` | `ui/*`, `paginas/*`, `kern/start.js` (laatst); css: `00-fonts.css`, `01-basis.css`, de rest | `/game` |
| `mg` | `mg/mg-*.js`, `persoon/persoon-canvas.js`, `persoon/persoon-sprites.js`, `mg/spellen/*` | bij de eerste minigame |
| `casino` | `casino/*` (weergave; de motoren draaien op de server) | bij het eerste casinobezoek |

`/stad` laadt `kern` + `stad` (zelfde spelstand en personage; `kern` staat dan al in de cache). `mg` en `casino` worden
na 3 s rust vooraf opgehaald (`<link rel="prefetch">`).

### 2.2 Hoe de server bundelt (`server/lib/bundel.js`)

- Bij het opstarten per bundel: bestanden lezen, achter elkaar zetten met een kop `/* ==== klik/src/kern/klok.js ==== */`
  en een `;` plus regeleinde ertussen. Niets weglaten, niets inkorten, commentaar blijft staan.
- **Controle**: de hele bundel gaat door `new vm.Script(code)`. Een syntaxfout of een dubbele `const`/`let` op het hoogste
  niveau (in losse scripts brak alleen dat ene bestand, in een bundel breekt alles) stopt de server in productie met
  exitcode 1 en een melding met bestand en regel. In ontwikkeling (`OW_DEV=1`) toont `/game` die melding als pagina.
- **Versie**: eerste 10 tekens van de sha256 van de inhoud. Adres `/b/klik.3fa9c1d2e0.js`, `/b/klik.<hash>.css`.
- **Cache**: `Cache-Control: public, max-age=31536000, immutable`. Gzip (niveau 9) en brotli (kwaliteit 9) worden één keer
  bij het opstarten gemaakt en in het geheugen gehouden; de server kiest op `Accept-Encoding` en zet `Vary`. Een oude hash
  (pagina van voor een deploy) krijgt 404; de opstartcode herlaadt dan één keer de pagina (HTML is `no-cache`).
- **Regelkaart**: per bundel een lijst `[beginregel, bestand]`. Foutmeldingen uit de browser (`/api/fout`) worden daarmee
  op de server terugvertaald naar `bestand:regel`. Geen bronkaarten nodig, want de code is niet verkleind.
- **Ontwikkeling**: bij `OW_DEV=1` controleert de server bij elk verzoek de wijzigingstijden en bundelt opnieuw als er
  iets veranderd is (geen compressie, geen jaar-cache).
- Elk nieuw bronbestand is een IIFE (`(function(){'use strict'; … OW.klok = …})();`), zodat bestanden elkaars variabelen
  niet zien. Alleen `OW`, `S`, `T` en `MG` zijn globaal. Overgezette oude code die nog globals deelt, staat in een aparte
  sectie `"oud"` in `bundels.json`; een test telt die en het doel bij de lancering is nul.

### 2.3 Stylesheet en fonts

- Eén `klik.css` per bundel, zelfde werkwijze. `@import` is verboden (test). Paden naar beelden en fonts beginnen met `/`.
- Fonts alleen van eigen server: `public/fonts/*.woff2` (nu 5 bestanden, 120 KB). `@font-face` in `00-fonts.css` met
  `font-display: swap`; de twee fonts boven de vouw krijgen `<link rel="preload" as="font" crossorigin>` in de HTML.
  Maximaal 6 fontbestanden; gewichten die er niet zijn, gebruiken we niet (geen nagemaakt vet). De keuze van letters hoort
  bij het UI-ontwerp.
- Google Fonts verdwijnt uit alle pagina's, ook uit de bevroren verhaalkopie.

### 2.4 Laadvolgorde van `/game`

1. De server controleert de sessiecookie. Geen sessie: 302 naar `/start`. Verbannen: de banpagina.
2. De server vult `klik/game.html`: kop met `klik.<hash>.css`, twee font-preloads, een geraamte van de pagina (balk,
   menu, lege inhoud) en een `<script type="application/json" id="opstart">` met alles wat nu drie verzoeken kost:
   `{ik, tegoed, stand, rev, apparaat, nu, versie, open_rondes}`. Antwoord `Cache-Control: no-store`.
3. Een inline script van 15 regels (met nonce) zet `window.onerror` en `unhandledrejection` alvast op: lukt het starten niet,
   dan toont het "Het spel kon niet starten" met een knop "Opnieuw proberen" en meldt de fout aan `/api/fout`.
4. `<script src="/b/kern.<hash>.js" defer>` en `<script src="/b/klik.<hash>.js" defer>` (parallel geladen, op volgorde
   uitgevoerd).
5. `start.js` (laatste bestand van `klik`): opstartgegevens lezen, stand migreren, klok gelijkzetten, pagina van het pad
   openen, geraamte weghalen.
6. Na 3 s rust: `mg` en `casino` vooraf ophalen. `OW.laad('mg')` geeft een Promise; mislukt het, dan nog twee keer
   proberen en anders de melding "Dit deel van het spel kon niet laden. Probeer het opnieuw." met een knop.

Doel: 6 verzoeken tot een speelbaar scherm (HTML, 2 scripts, 1 stylesheet, 2 fonts), nu 100.

## 3. De nieuwe schil van het klikspel (G)

### 3.1 Toestand: `S` en `T`

- **`T` (tegoed)** komt alleen van de server en wordt nooit door de browser opgeslagen:
  `{wit, zwart, bank, xp, cred, tier, tier_tot, rang, verdacht}`. De browser past `T` optimistisch aan via `OW.geld.boek`
  (3.6) en neemt na elk serverantwoord de waarde van de server over, plus de eigen regels die nog niet verstuurd zijn.
- **`S` (stand)** is alles wat de spelregels in de browser nodig hebben. Vorm, versie 1:

```js
S = {
  v: 1,                                   // schema; migraties in staat.js (MIGRATIES[2] = S => …)
  profiel:  { char: {}, fit: { wear: {} }, achtergrond: null, bijnaam: '', gids: 0, rondleiding: 0 },
  energie:  { w: 100, t: 0 },             // waarde w op servertijd t; actueel = R.energieNu(S, nu)
  hp:       { w: 100, t: 0 },
  hitte:    { w: 0,   t: 0 },
  vaardig:  { steal: 0, cars: 0, … },     // 0 tot 50
  training: { plek: { lv, tot } },
  ervaring: { crx: { straat: 0 }, mast: { zakken: 0 } },
  cd:       { 'klus:zakken': 0 },         // alleen eindtijden, nooit aftellers
  buffs:    { focus: { pct, tot }, buit: { pct, tot } },
  justitie: { celTot: 0, celIn: null, gezocht: null, zaak: null, fiod: 0, verbod: {} },
  familie:  { id: null, eer: 0, sinds: 0, titel: 0, missies: {} },
  huurmoord:{ rep: 0, n: 0 },
  dealen:   { rep: 0, voorraad: {}, afspraken: [] },
  spullen:  { woning: 'brug', inrichting: {}, garage: [], uitrusting: {}, kleding: {} },
  lopend:   { soort: null, id: null, t: 0 }, // één plek voor wat nu half af is (klus, arrestatie, vlucht)
  stats:    { klussen: 0, mislukt: 0, … },
  log:      [],                           // max 30 regels {m, c, t}
  casino:   { voorkeur: {} }              // geen uitslagen, seeds of verborgen kaarten
}
```

Regels: tijden zijn servertijd in ms; aftellers, gemiddelden en afgeleide waarden staan nooit in `S` (ze worden
uitgerekend uit tijdstippen); geld en xp staan nooit in `S`; verborgen informatie (casino) nooit in `S` of `window`.
`gedeeld/stand-schema.js` beschrijft elk veld met type en grenzen. De browser controleert vóór het versturen, de server
bij ontvangst, met dezelfde code. Streefgrootte van `S`: onder 48 KB, harde grens 128 KB.

Lidmaatschap in de browser (`T.tier`) is alleen voor weergave en de eigen spelregels. Alles wat geld of xp oplevert,
controleert de server met zijn eigen `tier` (3.6, 6.2), dus `T.tier = 2` in de console levert niets op.

### 3.2 Acties

Alle wijzigingen gaan via een actie met een naam. Knoppen dragen `data-actie` en `data-arg`; één luisteraar op `document`
(`pointerdown` voor spelacties, `click` voor gewone knoppen en links) zoekt de dichtstbijzijnde `[data-actie]`.

```js
OW.actie('klus', async (id) => {
  const k = R.klus(id);                        // uit gedeeld/data
  if (!R.kanKlus(S, T, k, OW.nu())) return OW.melding(R.waaromNiet(S, T, k, OW.nu()), 'slecht');
  const uitslag = await MG.speel(k.spel, { moeilijk: R.moeilijk(S, T, k), oefen: false });
  const r = R.klusUitslag(S, T, k, uitslag, OW.rng());   // pure functie: wat er verandert
  R.pasToe(S, r.stand);                        // S wijzigen
  OW.geld.boek('klus', k.id, r.boek);          // [{munt:'zwart', bedrag}, {munt:'xp', bedrag}]
  OW.melding(r.tekst, r.ok ? 'goed' : 'slecht');
});
```

`OW.actie` verpakt elke functie: één actie tegelijk per naam (dubbel tikken telt één keer), fouten worden gevangen
("Er ging iets mis. Probeer het nog eens.") en gemeld aan `/api/fout`, en na afloop volgen `OW.vernieuw()` en
`OW.bewaar.later()`. Inline handlers zijn verboden; een test zoekt naar `on[a-z]+="` in `klik/src`.

### 3.3 Alleen hertekenen wat verandert: vakken

Geen framework, geen virtuele DOM. Een **vak** is een stuk van het scherm met een sleutelfunctie en een tekenfunctie. Na
elke actie en elke kloktik rekent de schil alle sleutels opnieuw uit (goedkoop: een paar getallen per vak) en tekent alleen
vakken waarvan de sleutel anders is.

```js
// klik/src/kern/vak.js
const vakken = new Set();
OW.vak = (el, sleutel, teken, opt = {}) => {
  const v = { el, sleutel, teken, klok: !!opt.klok, oud: undefined };
  vakken.add(v); ververs(v); return () => vakken.delete(v);
};
OW.tekst = (el, f, opt) => OW.vak(el, f, (S, T, nu) => { el.textContent = f(S, T, nu); return null; }, opt);
function ververs(v) {
  const k = v.sleutel(S, T, OW.nu()), ks = Array.isArray(k) ? k.join('\u0001') : String(k);
  if (ks === v.oud) return; v.oud = ks;
  const uit = v.teken(S, T, OW.nu());
  if (typeof uit === 'string') v.el.innerHTML = uit; else if (uit) v.el.replaceChildren(uit);
}
let gepland = 0, alleenKlok = true;
OW.vernieuw = (klok = false) => {
  if (!klok) alleenKlok = false;
  if (gepland) return;
  gepland = requestAnimationFrame(() => {
    gepland = 0; const k = alleenKlok; alleenKlok = true;
    for (const v of vakken) if (!k || v.klok) ververs(v);
  });
};
```

- **Lijsten**: `OW.lijst(el, items, id, sleutel, teken)` houdt per item een knoop bij (`Map` op `id`); alleen items met een
  andere sleutel worden opnieuw getekend, de volgorde wordt met `insertBefore` hersteld.
- **HTML maken**: `OW.h\`…\`` is een getagde template die alles wat je invult escapet; ruwe HTML alleen met `OW.ruw()`.
  `innerHTML =` mag alleen in `vak.js` (test).
- **Aftellers**: een vak met `{klok: true}` en een sleutel als `Math.ceil((S.cd['klus:zakken'] - nu) / 1000)`. Alleen
  die vakken doen mee bij de kloktik; het menu, de balk en de pagina niet.
- **Geen `fitText` meer** bij elke wijziging. Passende tekst lossen we op met CSS (`clamp()`, `text-overflow`), en waar
  dat niet kan één keer meten bij het tekenen van dat vak.
- **Pagina's**: `OW.pagina('misdaden', { titel: 'Misdaden', bouw(root, args) { …vakken…; return opruimen } })`. Bij
  wisselen ruimt de router alle vakken van de oude pagina op.

### 3.4 Routering

Echte paden: `/game`, `/game/misdaden`, `/game/casino/roulette`, `/game/profiel/<naam>`. De server geeft voor elk
`/game/*` dezelfde HTML. Links zijn `<a href="/game/misdaden" data-nav>`; de schil vangt de klik en doet
`history.pushState`; `popstate` voor terug. Onbekend pad: dashboard plus melding. Scrollpositie per pad bewaard in
`sessionStorage`. Oude `#hash`-adressen worden bij het opstarten omgezet naar het pad. Is er een minigame of casinoronde
bezig, dan vraagt de router eerst of je echt weg wilt.

### 3.5 Eén klok

`OW.klok` is de enige timer van de schil:

- `OW.nu()` = `performance.timeOrigin + performance.now() + verschil`. Het verschil met de server wordt gemeten bij elk
  API-antwoord (kop `X-OW-Tijd`, het monster met de kortste rondreis van de laatste vijf telt). Een test verbiedt
  `Date.now()` in `klik/src` buiten `klok.js`.
- Eén `setTimeout` die op hele seconden valt. Per tik: abonnees (`OW.klok.op(fn)`: vrijlating uit de cel, verlopen buffs,
  politiecontrole) en `OW.vernieuw(true)`.
- Pauzeert bij `document.hidden` en terwijl `MG.bezig` waar is. Na de pauze één inhaalslag met de verstreken tijd.
- Er loopt niets "per seconde" in de stand: energie, hitte en gezondheid zijn functies van tijd
  (`R.energieNu(S, nu)`), en worden pas vastgelegd (`S.energie = {w, t: nu}`) als een actie ze verandert. Daarmee verdwijnt
  `tick()` met zijn opslaan elke seconde, en is offline tijd vanzelf goed (met de bestaande grens van 12 uur in de regel).

### 3.6 Geld boeken

```js
OW.geld.boek(bron, ref, regels)   // regels: [{munt:'wit'|'zwart'|'bank'|'xp'|'cred', bedrag}]
```

Past `T` meteen aan en zet elke regel in het journaal `OW.geld.wachtrij` met een oplopend nummer `n` (verder vanaf
`tegoed.klant_n` uit de opstartgegevens; er is maar één actief apparaat) en `t = OW.nu()`.
Uitgeven kan alleen als het saldo in `T` volstaat. Bij het volgende opslaan gaan de regels mee; het antwoord bevat het
nieuwe tegoed en de nummers die geweigerd zijn. Een test verbiedt schrijven naar `T.*` buiten `geld.js`.

### 3.7 Opslaan

- `OW.bewaar.later()`: wacht 2 s na de laatste wijziging, hooguit 10 s na de eerste. `OW.bewaar.nu()` voor belangrijke
  momenten (aankoop, arrestatie, einde minigame).
- Alleen als er iets veranderd is (`OW.rev` telt wijzigingen) of er journaalregels wachten. Nooit tijdens een minigame.
- Eén verzoek tegelijk; wat erbij komt terwijl er een onderweg is, gaat in het volgende.
- `POST /api/spel/bewaar` met `{apparaat, rev_basis, stand, boek:[{n, bron, ref, munt, bedrag, t}]}`. Antwoord
  `{rev, tegoed, geweigerd:[n], nu}`.
- Bij `visibilitychange` naar verborgen en bij `pagehide`: meteen versturen met `fetch(…, {keepalive: true})`. Dat kan tot
  64 KB, daarom de streefgrootte van de stand; is het verzoek groter, dan alleen het journaal (dat is klein) en de stand bij
  het volgende openen. Altijd ook een kopie in `localStorage` (`ow_klad`): stand, journaal, `rev`.
- Bij het opstarten: staat er een klad met een `rev_basis` gelijk aan de server-`rev`, dan wordt die eerst verstuurd.
  Anders wint de server en verdwijnt het klad.
- Mislukt het: opnieuw na 2, 4, 8 … tot 60 s. Na 30 s zonder succes de balk "Opslaan lukt even niet. Je voortgang staat
  veilig op dit apparaat."

### 3.8 Twee apparaten en twee tabbladen

- Het apparaat dat het spel als laatste opent, is het actieve (`spelstand.apparaat`, gezet bij het vullen van `/game`).
  Opslaan vanaf een ander apparaat geeft 409 `ander_apparaat`; de schil stopt met opslaan en toont: "Je speelt op een
  ander apparaat verder. Wat je hier sinds de laatste keer opslaan deed, telt niet mee." met de knop "Hier verder spelen"
  (`POST /api/spel/claim`, daarna herladen).
- Omdat geld en xp op de server staan, kan dubbel spelen nooit dubbel geld opleveren; de regel gaat alleen nog over `S`.
- Tabbladen in dezelfde browser: `BroadcastChannel('ow')`. Een nieuw tabblad meldt zich; het oude toont dezelfde melding,
  zonder serververzoek.
- Beheer past een account aan: het apparaat krijgt bij het volgende opslaan 409 `beheer` en herlaadt.

### 3.9 Offline

- Geen verbinding (`navigator.onLine` of drie mislukte verzoeken): balk "Geen verbinding. Je kunt doorspelen; we slaan op
  zodra je weer online bent."
- Wat in de browser kan, gaat door: klussen, training, klusjes, dealen, alles met journaalregels. Uit staan: casino, markt,
  bezit kopen of verkopen, codes, lidmaatschap, ranglijst, met de uitleg "Dit kan alleen online."
- Het journaal blijft in `ow_klad`. Regels ouder dan 24 uur weigert de server. Omdat de emmers (6.2) met verstreken tijd
  rekenen, past eerlijk offline spelen er altijd in.
- Geen service worker voor het spel zelf (alleen de bestaande voor installeren). Vooraf alles laden kost meer dan het oplevert.

## 4. Minigame-raamwerk (M voor het raamwerk, G voor het overzetten)

Bestanden: `klik/src/mg/mg-kern.js` (levenscyclus, overlay), `mg-invoer.js`, `mg-lus.js`, `mg-doek.js`, `mg-stats.js`,
spellen in `mg/spellen/*.js`. Zit in de bundel `mg`, die ook in de stad bruikbaar is.

### 4.1 API

```js
MG.registreer('kluis', {
  titel: 'Kluis kraken',
  uitleg: { tekst: 'Draai aan de schijf en druk als het lampje het felst brandt.',
            toetsen: [['Spatie of tik', 'kraken']] },
  acties: { druk: ['Space', 'Enter', 'tik'] },      // e.code; 'tik' = aanraking of klik op het speelveld
  vasthouden: [],                                   // acties waarbij toetsherhaling en loslaten tellen
  doek: { breed: 360, hoog: 640 },                  // logische eenheden; null = alleen DOM (keuzespellen)
  maak(ctx, opties) {
    return {
      stap(dt) {},              // vaste stap, dt = 1000/120 ms, ctx.t = speltijd
      invoer(ev) {},            // ev = {actie, t, bron:'toets'|'tik', x, y, los}; ctx.t staat op ev.t
      teken(g, a) {},           // g = 2D-context of null, a = interpolatie 0..1
      hud() { return { tijd, fouten, voortgang }; }  // DOM-balk, alleen bijgewerkt als dit verandert
    };
  }
});

const u = await MG.speel('kluis', { moeilijk: 0.4, zaad: 81723, oefen: false });
// u = { ok, score: 0..1, treffers, fouten, duur_ms, reden: 'klaar'|'fouten'|'tijd'|'gestopt',
//       stats: { fps, frame_p95, latentie_med, latentie_p95, apparaat: 'toets'|'tik' } }
```

`ctx` biedt: `t` (speltijd in ms), `rng()` (met zaad, zodat tests herhaalbaar zijn), `einde(uitslag)`, `geluid(naam)`,
`laag(naam, tekenFn)` (vooraf getekende statische laag), `persoon` (spriteblad, zie 5), `telefoon` (aanraakscherm).

Levenscyclus: uitleg (met "Start" en "Overslaan" waar het spel dat toestaat) → aftellen 3-2-1 → spelen ⇄ pauze → uitslag →
sluiten. Eén keer aftellen, ook bij oefenen.

### 4.2 Invoer

- Eén `keydown`/`keyup` op `window` in de capture-fase, `pointerdown`/`pointerup`/`pointercancel` op het speelveld.
  `touch-action: none` en `user-select: none` alleen op het speelveld.
- Alleen `e.code` (`Space`, `Enter`, `Digit1`-`Digit9`, `Numpad1`-`Numpad9`, `ArrowLeft`, `KeyA`, `KeyQ` …). Dus AZERTY
  en NumLock maken niet uit. Toetsherhaling (`e.repeat`) wordt genegeerd, behalve bij acties in `vasthouden`.
- Tikken telt bij `pointerdown`, nooit bij `click` of `pointerup`. Vegen wordt in `pointermove` herkend, maar een tik
  telt meteen.
- **Tijdstempel**: `e.timeStamp` (zelfde tijdlijn als `performance.now()`) wordt omgezet naar speltijd:
  `t = e.timeStamp − start − pauzeTotaal − correctie[bron]`. Valt hij in een pauze, dan telt het begin van die pauze.
- **Vertragingscorrectie**: standaard 40 ms voor toetsen en 70 ms voor aanraken. In de instellingen een tiktest (acht keer
  op de maat tikken, mediaan van de afwijking, tussen 0 en 150 ms) die de waarde per apparaat in `localStorage` zet.
- Bij `blur`, `visibilitychange` en `pagehide`: alle vastgehouden acties loslaten (`los: true`) en pauzeren.
- Tijdens een spel: `MG.bezig = true`; de klok van de schil staat stil, opslaan wacht, de pagina eronder krijgt `inert`
  en `content-visibility: hidden`. Geen `backdrop-filter` op de overlay.

### 4.3 Vaste lus

- Stap 1000/120 ms met een opteller; per frame hooguit 250 ms inhalen. Wordt een frame overgeslagen, dan loopt de logica
  in; de speltijd vertraagt niet (geen afkapping op 50 ms meer).
- Invoer gaat in een wachtrij met zijn speltijd en wordt in de stap waarin die tijd valt afgehandeld, op precies die tijd.
  Wat op tijd moet (naald, lichtkegel, wijzer) beschrijft een spel als functie van `t`, niet als opgeteld getal, zodat het
  oordeel op `ev.t` exact is.
- `teken` één keer per `requestAnimationFrame`. Speltijd loopt alleen in de fase "spelen".

### 4.4 Tekenen

- Canvas voor alles wat beweegt; DOM alleen voor knoppen en de balk. Keuzespellen (overval, gesprek, bellen, nakijken)
  mogen helemaal DOM zijn (`doek: null`).
- Resolutie: `min(devicePixelRatio, 1,5)` en hooguit 1,3 miljoen pixels. Ligt het gemiddelde frame over 90 frames boven
  14 ms, dan één keer terug naar 1.
- Statische lagen één keer tekenen (`ctx.laag`), gloed en vignet als vooraf gemaakte beelden, geen `createRadialGradient`
  per frame, geen schermvullende `lighter`, geen objecten per punt per frame.
- Geen `void el.offsetWidth`; animaties met `el.animate()` of een klasse in het volgende frame.

### 4.5 Bestaande spellen overzetten

| Spel (nu) | Hoe | Omvang | Volgorde |
|---|---|---|---|
| 18 klus-spellen (`crimegames.js`, `crimegames2.js`) | één bestand per soort in `spellen/klus-*.js`; `G.t` wordt `ctx.t`, oordeel op `ev.t`, cijfers op `e.code`. Timingspellen naar canvas, keuzespellen DOM | G | 3 |
| Slot en adem (`lockgame.js`) | spelklok in plaats van wandklok, geen herhaling, adem telt niet van de sloktijd af | M | 2 |
| Rennen (`flee.js`, `flee-art.js`) | spelregels houden; tekenen naar lagen en sprites, eigen personage, tik bij `pointerdown` | G | 4 |
| Plankgas (`carchase.js`) | idem; balk buiten de lus, verlopen vooraf, `blur` laat de rem los | G | 4 |
| Ontsnappen (`jailbreak.js`) | vier fasen als vier deelstanden in één spel, één lus, spatie zonder herhaling | M | 5 |
| Carjacken (`jackgames.js`, 6 varianten) | `backdrop-filter` weg, eigen personage, oordeel op `ev.t` | M | 2 |
| Contact maken (`carheist.js`) | spelklok, herhaling uit, uitleg en start zoals de rest | K | 2 |
| Taakstraf, verhoor, bon (`arrest.js`, `politie.js`) | spelklok, `e.code`, één luisteraar die altijd opgeruimd wordt | K | 5 |
| Bajeswerk (4, `jailjobs.js`) | bijna één op één, ze oordelen al goed | K | 5 |
| Huurmoordspellen (`hits.js`) | eigen personage, canvas | M | 5 |
| Oefenen (`practice.js`) | `MG.speel(id, {oefen: true})`, geen eigen aftelling | K | 1 |

Moeilijkheid en wat een goed gespeeld spel oplevert (vensters niet krapper dan ±70 ms op telefoon, winnen moet meer geven
dan overslaan) bepaalt het ontwerp minigames; het raamwerk levert `score` en `stats.apparaat` om dat te kunnen doen.

## 5. Raakvlak voor het personage-model (K, alleen de plek)

De inhoud (spec, tekenstijl, maker) komt uit ontwerp 06. Techniek legt vast waar het staat en wanneer het laadt:

| Bestand | Draait in | Bundel | Wat het levert |
|---|---|---|---|
| `gedeeld/persoon/persoon.js` | Node en browser | `kern` | `Persoon.spec(char, fit) → spec`, `Persoon.controle(char) → fouten[]`, `Persoon.sleutel(spec) → string` |
| `klik/src/persoon/persoon-svg.js` | browser | `kern` | `Persoon.svg(spec, {view, pose, lod}) → string` |
| `klik/src/persoon/persoon-pix.js` | browser | `kern` | `Persoon.pix(spec, mood, maat) → canvas` |
| `klik/src/persoon/persoon-canvas.js` | browser | `mg` | `Persoon.canvas(g, spec, {view, pose, t})` |
| `klik/src/persoon/persoon-sprites.js` | browser | `mg` | `Persoon.sprites(spec, {hoogte, poses}) → Promise<{beeld, kader(pose, frame), voet}>`, gecachet op `sleutel` |
| `stad/…/persoon-3d.js` | browser | `stad` | `Persoon.drieD(spec, {lod})` |

Laadvolgorde: `persoon.js` na `gedeeld/data` (kleding) en vóór de pagina's; `persoon-sprites.js` vóór de spellen in `mg`.
`MG.speel` vraagt de sprites aan tijdens de uitlegfase, dus rasteren kost nooit tijd tijdens het spelen. De server gebruikt
`Persoon.controle` bij het opslaan van `S.profiel.char` en bij openbare profielen.

## 6. De server als baas

### 6.1 Servertijd (K)

Elk antwoord heeft `X-OW-Tijd` (ms). De server rekent alles met zijn eigen klok; speldagen in `Europe/Amsterdam`
(`gedeeld/tijd.js`, met `Intl`), ook voor familiemissies en uitbetalingen. Tijdstippen in een binnenkomende stand die
verder dan de langste looptijd (24 uur) in de toekomst liggen, keurt het schema af. Klok verzetten in de browser verandert
`OW.nu()` niet.

### 6.2 Grootboek en controle per verstreken tijd (G)

Twee soorten bronnen in `gedeeld/bronnen.js`:

**Server boekt zelf** (de browser vraagt alleen om het resultaat): rente en deposito's, zaken (uit tabel `bezit`), huur van
panden, markt, casino, codes, rangbeloningen, lidmaatschapsbeloningen, beheer. Zaken betalen bij het eerste verzoek na een
speldaggrens uit, voor alle gemiste speldagen (max 3).

**Browser claimt, server controleert**: klussen, klusjes, dealen, huurmoorden, auto's (stelen, heler), familieopdrachten,
stadmissies, witwassen (zwart naar wit, som nul, met plafond), uitgaven.

```js
// gedeeld/bronnen.js (vorm; de getallen komen uit het economie-ontwerp)
BRONNEN.klus = {
  munten: ['zwart', 'xp', 'cred'],
  maxPerRegel: (ctx, ref) => R.klusMaxBuit(ctx.rang, ref) * 1.2,  // ref = misdaad-id, moet bestaan en bij de rang passen
  emmer: { soort: 'energie', kosten: (ctx, ref) => R.klus(ref).en,
           cap: ctx => 700, perUur: ctx => R.energieRegenMax(ctx) * 1.2 }
};
BRONNEN.klusje = { munten: ['wit', 'xp'], maxPerRegel: …, emmer: { cap: 12, perUur: ctx => 60 / R.klusjeCdMin(ctx) } };
```

`ctx` = wat de server zelf weet: rang (uit `tegoed.xp`), `tier`, bezit, account. Niets uit de stand van de browser.

Verwerking in `POST /api/spel/bewaar`, in één transactie met `SELECT … FOR UPDATE` op `tegoed`:

1. Per regel: bron bestaat, munt hoort bij de bron, `bedrag ≤ maxPerRegel`, emmer `inhoud = min(cap, inhoud + Δt·perUur)`
   heeft genoeg voor de kosten, saldo blijft ≥ 0, `t` niet ouder dan 24 uur en niet in de toekomst.
2. Goed: in `grootboek` (uniek op `account_id, klant_n, munt`, dus dubbel versturen boekt één keer), tegoed bijwerken.
3. Fout: niet boeken, nummer terug in `geweigerd`, en een signaal `bron:<naam>` in `signalen`.
4. Rangbeloning als de xp een drempel passeert (server boekt, bron `rang`).

Bij overtreding: de speler ziet "Een deel van je voortgang kon niet worden bijgeschreven." en het juiste saldo. Meer dan
5 geweigerde regels in 24 uur, of één regel boven 10× het maximum, zet `accounts.verdacht = 1`: weg van de ranglijst tot
een beheerder kijkt. Geen automatische ban.

Wat dit wel en niet doet: valsspelen wordt niet onmogelijk, maar levert hooguit op wat een sterke eerlijke speler in
dezelfde tijd haalt. Kleding en wapens zonder te betalen in `S` zetten verhoogt hooguit de kans; de buit blijft begrensd.
Geldbezit dat inkomen geeft (zaken, panden, deposito's, beleggingen) gaat altijd via de server (`POST /api/bezit/koop`).

Bewaren: `grootboek` 90 dagen per regel, daarna samengevat in `grootboek_dag`. Het scherm "Geldstromen" voor de speler
leest `grootboek_dag` plus de laatste regels (inhoud: economie-ontwerp).

### 6.3 Markt (M)

- **Maken**: taak `markt-tik` elke 5 minuten (op de klok, met `GET_LOCK('ow_markt', 0)` zodat het één keer gebeurt). Per
  actief fonds: `p = p · exp((μ − σ²/2)Δt + σ√Δt·Z) · sprong`, met `Z` en sprongen uit `crypto.randomInt`. Er is geen zaad:
  de toekomst bestaat nog niet, dus niemand kan hem uitrekenen. Munten hebben per tik een kans op een crash (prijs × 0,02
  tot 0,2, daarna gesloten, posities betalen uit wat over is). Vastgoedindex: één tik per speldag. Gebeurtenissen (een kop
  met een schok, bijvoorbeeld "Lading onderschept in de haven", HAVN −8%) uit `markt_gebeurtenis`, door de taak gekozen of
  door beheer geplaatst. Na stilstand haalt de taak de gemiste tikken in (max 7 dagen).
- **Bewaren**: `markt_koers` met resolutie `5m` (3 dagen), `1u` (60 dagen), `1d` (altijd). Een uurtaak vat samen.
- **Opvragen**: `GET /api/markt` → `{fondsen:[{id, naam, soort, prijs, d24}], volgende_tik}`; `GET /api/markt/:id?res=1u`
  → `[[t, prijs], …]`, publiek te cachen 60 s met ETag. De marktpagina vraagt opnieuw op `volgende_tik`, verder niets.
- **Handelen**: `POST /api/markt/handel {fonds, kant, bedrag|aantal, prijs_gezien}`. De server handelt tegen de huidige
  prijs als die minder dan 2% van `prijs_gezien` afwijkt, anders 409 met de nieuwe prijs. Kosten en limieten uit het
  economie-ontwerp. Boekt in `grootboek` en `markt_positie`.
- Parameters per fonds (`μ`, `σ`, sprongkans) staan in `markt_fonds.params`; welke fondsen er zijn bepaalt het economie-ontwerp.

### 6.4 Casino-toeval van de server (G)

- **Zaden**: per account een geheim `server_zaad` (32 bytes) waarvan de hash zichtbaar is, een `klant_zaad` (de speler mag
  het wijzigen) en een teller `nonce`. Bytes per ronde: `HMAC-SHA256(server_zaad, klant_zaad:nonce:blok)`. "Zaad wisselen"
  maakt het oude zaad openbaar, zodat elke oude ronde na te rekenen is.
- **Motoren** in `gedeeld/casino/*` zijn pure functies `speel(rng, inzet, keuze, toestand) → {uitbetaling, stappen,
  toestand, klaar}` en `afronden(toestand)` voor een ronde die blijft liggen. De browser krijgt alleen `stappen` om te
  animeren; verborgen kaarten en bommen blijven in `casino_ronde.toestand` op de server.
- **Protocol per ronde** (werkt bij slechte verbinding):
  1. De browser maakt `ronde_id` (ULID) en bewaart `{ronde_id, spel, inzet}` in `localStorage` (`ow_ronde`).
  2. `POST /api/casino/ronde {ronde_id, spel, inzet, keuze, betaal}`.
  3. Server, in één transactie: bestaat `(account, ronde_id)` al, dan het bewaarde antwoord terug (niets dubbel). Anders
     limieten controleren, inzet afschrijven, `nonce + 1`, motor draaien, uitbetaling bijschrijven als de ronde klaar is,
     ronde en grootboekregels opslaan.
  4. Antwoord `{ronde, stappen, tegoed, zaad_hash, nonce}`; de browser animeert en meldt `POST /api/casino/gezien`.
  5. Geen antwoord: hetzelfde verzoek opnieuw na 0,5, 1, 2, 4 s, tot 30 s. Daarna "We halen je uitslag op zodra je
     verbinding hebt." en bij herstel `GET /api/casino/ronde/:id`. Bij het opstarten levert `open_rondes` wat nog niet
     getoond is.
- **Spellen in stappen** (blackjack, hold'em, mines, gok-je-winst): `POST /api/casino/actie {ronde_id, stap, actie}`,
  uniek op `(ronde_id, stap)`. Een ronde die 24 uur open ligt, rondt de taak af met `afronden` (blackjack: passen; mines:
  uitbetalen wat er staat).
- **Slots**: één verzoek geeft de hele draai inclusief vallen en gratis spins. Rollen beginnen meteen te draaien en stoppen
  pas als het antwoord er is, minstens 600 ms, zodat de wachttijd niet opvalt.
- Zwart en wit geld, verdenking, kaart en cashback rekent de server per ronde uit volgens het casino-ontwerp. Offline kan
  het casino niet.

### 6.5 Lidmaatschap en betalen (G)

Voorbereid op een provider als Mollie of Stripe; de keuze is aan de eigenaar. Alles achter één adapter:

```js
// server/lib/betaal/provider.js: elke provider levert deze functies
{ maakKlant(account), eersteBetaling({klant, bedrag_cent, omschrijving, terug_url, webhook_url}) → {id, checkout_url},
  haalBetaling(id) → {id, status, bedrag_cent, abonnement_id?}, maakAbonnement({klant, plan, bedrag_cent, start}) → {id},
  wijzigAbonnement(id, {bedrag_cent}), stopAbonnement(id), terugbetalen(betaling_id, bedrag_cent) }
```

Met `betaal/nep.js` voor ontwikkeling en tests: `/dev/betaal/:id` met knoppen "Betaald", "Mislukt", "Teruggeboekt" die de
webhook aanroepen. Alleen actief bij `OW_BETAAL=nep` en nooit in productie.

Stromen:
- **Afsluiten**: `POST /api/lid/start {plan, voorwaarden: true, direct_beginnen: true}`. Eisen: bevestigd e-mailadres en
  de leeftijdsregel uit "Vragen". Server maakt `abonnementen` (status `wacht`) en een eerste betaling, en stuurt de
  `checkout_url` terug. Terug op `/game/lid?b=<id>` vraagt de pagina `GET /api/lid/status` tot de status vaststaat.
- **Webhook** `POST /api/betaal/webhook/:provider`: alleen het id gebruiken, altijd de status bij de provider opvragen
  (`haalBetaling`), nooit de inhoud van het bericht vertrouwen. Elke ontvangst in `webhook_events`; verwerken is
  herhaalbaar (upsert op `provider_id`). Antwoord altijd 200 behalve bij een interne fout (dan probeert de provider opnieuw).
- **Eerste betaling betaald**: abonnement `actief`, `periode_eind` = nu + 1 maand, terugkerend abonnement bij de provider
  vanaf `periode_eind`, tier herberekenen, bevestigingsmail met bedrag inclusief btw.
- **Verlenging** betaald: `periode_eind` + 1 maand. Mislukt: `achterstand`, lidmaatschap blijft tot `periode_eind` + 3 dagen;
  daarna `gestopt`. Teruggeboekt: meteen `gestopt` en een signaal.
- **Opzeggen** (`POST /api/lid/opzeggen`, knop in het spel en op de site, even makkelijk als afsluiten): provider stopt,
  status `opgezegd`, lidmaatschap loopt tot `periode_eind`.
- **VIP naar High roller**: direct, met een eenmalige betaling voor het verschil over de resterende dagen; daarna het
  nieuwe bedrag vanaf de volgende periode. Terug naar VIP: per einde periode.
- **Tier** = hoogste van actieve abonnementen (inclusief coulance) en `lid_toekenning` (beheer of code, met einddatum).
  `lid.herbereken(account)` na elke gebeurtenis en elke nacht; resultaat in `accounts.tier` en `tier_tot`. Prijzen in tabel
  `plannen`; een abonnement onthoudt zijn eigen prijs.
- `/stad` wordt alleen geserveerd bij `tier ≥ 1` (anders naar `/game/lid`); de poort zit op de server.

### 6.6 Codes (K)

Geen openbare geldcodes meer en geen VIP via een code. Tabel `codes` (beheer maakt ze): soort `geld` (bescheiden bedrag,
bron `code`), `lid` (bijvoorbeeld 7 dagen VIP via `lid_toekenning`) of `spul`; maximum totaal en per account, geldig van
en tot, minimale rang (uit `tegoed.xp`). `POST /api/codes {code}`: rem 10 per uur, één melding voor onbekend en verlopen.
Rangbeloningen worden geen codes meer maar boekt de server vanzelf (6.2).

### 6.7 Ranglijst (K)

Taak elke 5 minuten vult `ranglijst` uit `tegoed` (xp), vermogen (tegoed + markt tegen huidige koers + bezit tegen
boekwaarde) en de xp van deze week (`grootboek_dag`), zonder verbannen en verdachte accounts. `GET /api/ranglijst?soort=
xp|vermogen|week` geeft de top 100 en je eigen plek, 60 s te cachen. Rivalen die het spel zelf laat meespelen, horen er niet
in; als het UI-ontwerp ze wil tonen, is dat een aparte lijst in de browser met een duidelijk label.

## 7. Database (M)

### 7.1 Schema (`server/db/migraties/001-basis.sql`)

Het volledige `CREATE TABLE`-script met alle kolommen en indexen staat in
`docs/revamp/ontwerp/02-techniek-schema.sql` en wordt letterlijk `server/db/migraties/001-basis.sql`. Overzicht:

| Tabel | Sleutel en indexen | Inhoud |
|---|---|---|
| `schema_versie` | `versie` | toegepaste migraties |
| `accounts` | `id`, uniek `naam_klein`, uniek `email`, `(status, verdacht)` | naam, wachtwoordhash, e-mail, leeftijds- en voorwaardenbevestiging, rol, status, ban, `verdacht`, `tier` en `tier_tot` (afgeleid) |
| `sessies` | sha256 van het token, `account_id`, `verloopt_op` | sessies met verloop en `bevestigd_tot` voor beheer |
| `inlog_fouten` | `sleutel` | mislukte inlogpogingen per naam |
| `email_tokens` | sha256, `account_id` | bevestigen, herstel, adres wijzigen |
| `spelstand` | `account_id` | `S` als JSON, `versie`, `rev`, actief `apparaat` |
| `verhaal_stand` | `account_id` | bevroren verhaal, oude vorm met `sid` |
| `tegoed` | `account_id`, `xp` | wit, zwart, bank, xp, cred, laatste `klant_n`, tot wanneer zaken en rente zijn uitbetaald |
| `grootboek` | `id`, uniek `(account_id, klant_n, munt)`, `(account_id, t)`, `(bron, t)` | elke boeking met saldo erna en herkomst |
| `grootboek_dag` | `(account_id, dag, munt, bron)`, `dag` | samenvatting na 90 dagen en voor de weekranglijst |
| `bron_emmer` | `(account_id, bron)` | inhoud en tijdstip per emmer |
| `bezit` | `(account_id, soort, ref)` | zaken, panden, deposito's: wat inkomen geeft |
| `markt_fonds`, `markt_koers`, `markt_positie`, `markt_gebeurtenis` | `id`; `(fonds_id, res, t)`; `(account_id, fonds_id)`; `(toegepast, op)` | fondsen met parameters, koersen per resolutie, posities, schokken met nieuwskop |
| `casino_zaad` | `account_id` | geheim zaad, hash, klantzaad, nonce, vorig zaad |
| `casino_ronde` | `(account_id, ronde_id)`, `(status, t)`, `(spel, t)`, `(account_id, t)` | inzet (ook het zwarte deel), uitbetaling, stap, verborgen toestand, antwoord, getoond |
| `codes`, `code_gebruik` | `code`; `(account_id, code)` | soort, waarde, maxima, geldigheid, minimale xp |
| `plannen` | `id` | VIP en High roller met prijs in centen |
| `abonnementen` | `id`, `(account_id, status)`, uniek `(provider, provider_abo)` | plan, eigen prijs, status, periode-einde, opgezegd, toestemming direct beginnen |
| `betalingen` | `id`, uniek `(provider, provider_id)`, uniek `factuur_nr` | soort, bedrag, status, terugbetaald |
| `webhook_events` | `id`, `(provider, extern_id)`, `verwerkt_op` | elke ontvangst, verwerkt of fout |
| `lid_toekenning` | `id`, `(account_id, tot)` | lidmaatschap van beheer of code, met einddatum en reden |
| `ranglijst` | `(soort, plek)`, `(account_id, soort)` | momentopname elke 5 minuten |
| `signalen` | uniek `(account_id, soort)`, `(afgehandeld, laatst_op)` | misbruiksignalen |
| `beheer_log` | `id`, `(account_id, t)`, `t` | elke beheeractie met verplichte reden |
| `meldingen`, `nieuws`, `fout_log` | `(status, t)`; `gepubliceerd_op`; uniek `hash` | meldingen van spelers, nieuws, fouten uit browser, server en CSP |

Families en andere gedeelde wereldstand (koers punt 12 van inventaris 01) krijgen hun tabellen in migratie 002 van het
families-ontwerp, met dezelfde regels.

### 7.2 Migraties

`server/db/migreer.js` past bij het opstarten de bestanden in `migraties/` toe die hoger zijn dan `MAX(schema_versie.versie)`,
binnen `GET_LOCK('ow_migreer', 30)`. Mislukt er één, dan start de server niet (exitcode 1; Railway probeert opnieuw en de
oude versie blijft draaien). Geen `ALTER TABLE` in een lus met genegeerde fouten meer. Wijzigingen aan de stand (`S.v`) gaan
via `MIGRATIES` in `gedeeld/stand-schema.js` en draaien bij het laden.

### 7.3 De reset

1. Spel staat offline (sinds 5 december). Nieuwsbericht klaarzetten voor de lancering: "Onderwereld is terug. Iedereen
   begint opnieuw."
2. Handmatige back-up in Railway plus `mysqldump --single-transaction` van de oude database. Herstel van die dump één keer
   lokaal proberen. De dump 90 dagen versleuteld bewaren (niet in de repo), daarna verwijderen (AVG).
3. **Niet het volume wissen**: in Railway verwijdert dat ook alle back-ups van dat volume. In plaats daarvan in MySQL de oude
   tabellen `DROP`pen (`users`, `game_state`, `redemptions`, `player_flags`, `admin_log`). Geen naam overlapt met het nieuwe
   schema, dus de nieuwe versie kan ook naast de oude tabellen starten; weggooien gebeurt pas na stap 2.
4. Geheimen: `JWT_SECRET` verdwijnt (de server leest hem niet meer; inloggen gaat met sessies in de database). Nieuw:
   `OW_GEHEIM` (64 hex-tekens, voor HMAC van IP-hashes en e-mailtokens). `OW_EIGENAAR=<naam>` maakt bij het eerste
   registreren onder die naam het eigenaarsaccount; daarna kan de variabele weg.
5. Deploy de nieuwe versie; migratie 001 maakt alles leeg aan.
6. In de browser ruimt de opstartcode oude sleutels op: `ow_token`, `onderwereld_v1*`, `stad_skin`, `ow_dev`.

### 7.4 Back-ups op Railway (K)

- De MySQL-template op het Pro-plan heeft dagelijkse, wekelijkse en maandelijkse volumeback-ups (bewaard 6, 27 en 89
  dagen). Controleren dat alle drie aanstaan.
- Daarnaast een logische dump: elke nacht `mysqldump --single-transaction` (taak in een aparte Railway-cron-dienst) naar
  een bucket, 30 dagen bewaard. Zo kun je ook één tabel of één account terugzetten.
- Elke maand `scripts/herstel-test.sh`: laatste dump in de lokale MariaDB laden, migraties en een paar tellingen draaien.
- Voor de lancering één keer een volledig herstel oefenen en de tijd noteren.

## 8. Beveiliging en lancering

### 8.1 Inloggen en sessies (M)

- Cookie `ow_s` (32 willekeurige bytes, base64url), `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`, in de
  database alleen de sha256. Verlengt zichzelf bij gebruik. Uitloggen, wachtwoord wijzigen, ban: sessies weg.
- **CSRF**: elk verzoek dat iets wijzigt moet de kop `X-OW: 1` hebben (die een andere site niet kan meesturen zonder CORS,
  en CORS staat uit) en een `Origin` gelijk aan `SITE_URL`. De webhook is uitgezonderd; die wordt via de provider gecontroleerd.
- **Wachtwoord**: minstens 10 tekens, hooguit 128, niet gelijk aan of met daarin de gebruikersnaam, niet in de lijst met
  10.000 bekende wachtwoorden (`server/lib/zwak-ww.txt`). Geen verplichte tekensoorten. bcrypt kosten 11.
  Spelerstekst: "Kies een wachtwoord van minstens 10 tekens. Een zin van een paar woorden werkt prima."
- **Wachtwoord vergeten**: via e-mail (token 30 minuten, één keer bruikbaar). Zonder e-mailadres kan het niet; dat staat
  bij het registreren.
- **Beheer**: rol in `accounts`; gevoelige acties (geld, lidmaatschap, ban, account verwijderen) vragen het wachtwoord
  opnieuw en zijn daarna 15 minuten toegestaan (`sessies.bevestigd_tot`). Sessie van een beheerder verloopt na 12 uur.
  Tweede factor kan later.

### 8.2 Rem op verzoeken (K)

Express met `app.set('trust proxy', 1)` en overal `req.ip`. Railway zet één proxy voor de app; de laatste waarde in
`X-Forwarded-For` komt van Railway en die gebruikt Express met deze instelling. Wat een speler zelf in die kop zet, staat
ervoor en telt niet. Test: `tests/server/rem.test.js` start de app achter een kleine testproxy en stuurt een verzonnen
`X-Forwarded-For`; de rem moet blijven gelden. Bij de lancering één keer controleren in de log dat `req.ip` het adres van
de speler is.

| Wat | Sleutel | Grens | Bij overschrijding |
|---|---|---|---|
| Inloggen | IP | 20 per 10 min | 429 "Te veel pogingen. Probeer het over 10 minuten opnieuw." |
| Inloggen mislukt | naam | 8 per 15 min, dan 15 min dicht (`inlog_fouten`) | zelfde melding met de echte wachttijd |
| Registreren | IP | 5 per uur | 429 |
| Wachtwoord vergeten | IP / e-mail | 5 / 3 per uur | altijd "Als dit adres bij ons bekend is, krijg je een mail." |
| Opslaan | account | 30 per minuut | 429, de schil wacht |
| Casino ronde | account | 5 per s, 600 per 10 min | 429 "Rustig aan." |
| Markt handel | account | 30 per minuut | 429 |
| Codes | account | 10 per uur | 429 |
| Fout- en CSP-meldingen | IP | 20 per 10 min | stil negeren |
| Openbaar (ranglijst, profiel) | IP | 60 per minuut | 429 |
| Overige API | account | 300 per minuut | 429 |

Opslag in een `Map` met emmers, elke minuut opgeruimd; alleen de inlogfouten per naam staan in de database (die moeten een
herstart overleven).

### 8.3 Kopteksten en CSP (K)

Eén middleware `mw/veilig.js`, geen `X-Powered-By`:

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-{N}'; script-src-attr 'none';
  style-src 'self' 'nonce-{N}'; style-src-attr 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self';
  connect-src 'self'; media-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none';
  form-action 'self'; frame-ancestors 'none'; report-uri /api/csp
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
Cross-Origin-Opener-Policy: same-origin
```

`{N}` is per verzoek nieuw en wordt in elk sjabloon ingevuld (`{{NONCE}}`). `style-src-attr 'unsafe-inline'` blijft nodig
omdat de spellen `style="width:…"` zetten; dat geeft geen scriptrisico. Dit past bij de nieuwe code: geen inline handlers,
geen `eval`, three.js en de bundels van eigen server. De bevroren verhaalkopie heeft honderden inline handlers en krijgt
daarom een eigen, ruimere regel: `script-src 'self' 'unsafe-inline'; script-src-attr 'unsafe-inline'`, de rest gelijk.
Naar de betaalpagina gaat de browser met een gewone navigatie; daar heeft CSP geen invloed op.

### 8.4 Invoercontrole (K)

- `express.json` met grens 16 KB, alleen voor bewaren 192 KB en voor de verhaalstand 1 MB. Kapotte JSON geeft 400 met JSON.
- Per route een schema (`server/lib/check.js`, eigen kleine controle: type, lengte, bereik, vaste waarden). Onbekende velden
  worden geweigerd, niet genegeerd.
- Stand: `gedeeld/stand-schema.js`, zie 3.1. Weigeren met het pad van het foute veld (422), zodat we een fout in de eigen
  code vinden.
- SQL alleen met parameters; sorteringen uit vaste lijsten.

### 8.5 Gezondheidscheck (K)

`GET /api/gezond` (en `/api/health` voor de bestaande `railway.json`): `SELECT 1` met een tijdslimiet van 1 s en de
controle dat `schema_versie` de verwachte versie heeft. 200 `{ok:true, db:true, versie, op_sinds}` of 503
`{ok:false, db:false}`. Railway ziet dus een kapotte database als ongezond. Voor beheer `GET /api/gezond/diep`:
verbindingen in de pool, laatste run van elke taak, open webhooks, foutmeldingen van het laatste uur.

De server start ook zonder database (proberen op de achtergrond elke 5 s) en toont dan de onderhoudspagina; zo blijft de
voorpagina bereikbaar.

### 8.6 Logging (K)

`server/log.js`: één JSON-regel per gebeurtenis op stdout (Railway bewaart die): `{t, niv, msg, req, route, status, ms,
account}`. Een `req`-id per verzoek (ook als kop `X-OW-Req` naar de browser, zodat een speler hem kan doorgeven). Nooit
wachtwoorden, tokens, cookies, e-mailadressen of volledige IP-adressen; IP alleen als HMAC met een dagelijks wisselend
zout. Fouten uit de browser via `POST /api/fout` in `fout_log`, ontdubbeld op hash. Geen externe dienst nodig.

### 8.7 Foutpagina's (K)

Door de server gemaakt, in de stijl van de site: 404 ("Doodlopende steeg" blijft, met links naar Spel, Hulp en de
voorpagina), 500 ("Hier ging iets mis aan onze kant. We hebben het genoteerd." met het `req`-id), 503 onderhoud (aan met
`OW_ONDERHOUD=1`; beheerders en `/api/gezond` gaan erlangs). API-fouten altijd als JSON `{fout, code}`. Een globale
foutafhandelaar in Express en `process.on('unhandledRejection')` loggen en geven 500. Bij `SIGTERM`: geen nieuwe verzoeken,
lopende afmaken (max 10 s), taken stoppen, pool sluiten.

### 8.8 Beheerpaneel (M)

`/beheer` (oud `/admin` stuurt door), eigen bundel. Tabbladen:

| Tab | Wat | Lancering |
|---|---|---|
| Spelers | zoeken, profiel, stand bekijken, tegoed, grootboek, sessies intrekken, ban met reden, account verwijderen | ja |
| Signalen | open signalen met uitleg, afhandelen, "verdacht" aan of uit | ja |
| Lidmaatschap | abonnementen en betalingen per speler, terugbetalen via de provider, toekenning met einddatum en reden | ja |
| Codes | maken, stoppen, gebruik zien | ja |
| Fouten | `fout_log` met bestand en regel | ja |
| Gezondheid | `/api/gezond/diep` | ja |
| Markt | fondsen, gebeurtenis plaatsen | later |
| Nieuws en meldingen | berichten plaatsen, meldingen van spelers | later (eerst via database) |

Elke actie vraagt een reden en komt in `beheer_log`. Geld en xp gaan als grootboekregel met herkomst `beheer`, nooit door
een getal te overschrijven.

## 9. Prestatiebudgetten

Gemeten in Playwright met Chromium, telefoon 390×844 met `deviceScaleFactor` 3, CPU 4× trager (CDP
`Emulation.setCPUThrottlingRate`), netwerk 1,6 Mbit/s met 150 ms rondreis (CDP `Network.emulateNetworkConditions`).

| Wat | Budget | Nu |
|---|---|---|
| Verzoeken tot speelbaar `/game` | ≤ 8 | ±100 |
| `kern` + `klik` js, onverpakt / brotli | ≤ 1.150 KB / ≤ 280 KB | 1.998 KB / 549 KB (alles) |
| `mg` / `casino` js onverpakt | ≤ 500 KB / ≤ 600 KB | |
| `klik.css` onverpakt / brotli | ≤ 200 KB / ≤ 35 KB | 858 KB |
| `/game` speelbaar (geraamte weg, eerste knop werkt) | ≤ 3,5 s koud, ≤ 1,5 s warm | |
| Stilstaand scherm, 30 s | 0 lange taken (> 50 ms); kloktik ≤ 2 ms | elke seconde 10 tot 50 ms |
| Tik op knop tot beeld (Event Timing `duration`) | p95 ≤ 100 ms | |
| Wisselen van pagina | p95 ≤ 150 ms | |
| Minigame | ≥ 55 fps, frame p95 ≤ 20 ms, invoer tot beeld mediaan ≤ 50 ms en p95 ≤ 80 ms, JS per frame ≤ 4 ms | Rennen 22 fps en 132 ms |
| Geheugen (JS-heap) na 10 min spelen | ≤ 60 MB; 20 keer heen en weer tussen pagina's ≤ +5 MB | |
| DOM-knopen per pagina | ≤ 3.000 | |
| Stand `S` / opslaan | ≤ 48 KB typisch, 128 KB hard / server ≤ 50 ms | honderden KB |
| API op de server (lokaal) | p95 ≤ 150 ms, casino ronde ≤ 80 ms | |

Meten: de bundelgroottes in een eenheidstest (zonder browser, elke `npm test`); de rest in `tests/prestatie/*.test.js` met
`PerformanceObserver('longtask')`, Event Timing, een eigen `requestAnimationFrame`-teller, `MG.stats` en
`Performance.getMetrics` (heap, knopen). Budgetten staan in `tests/prestatie/budget.json`; een overschrijding faalt de test
met de gemeten waarde erbij. De meetscripts uit inventaris 04 (`mg04/bench.js`) zijn het vertrekpunt.

## 10. Testen (G, groeit mee met elk onderdeel)

Alles met `node:test` (zit in Node 22) en `require('playwright')` (staat klaar). Geen nieuwe afhankelijkheden.

`npm test` = `node scripts/test.js`:
1. Maakt of leegt de testdatabase `ow_test` in de lokale MariaDB en draait de migraties.
2. Start een testserver op poort 3199 met `OW_TEST=1`, `OW_BETAAL=nep`, `OW_DEV=0` (echte bundels). De dev-server op 3100
   blijft ongemoeid.
3. Draait na elkaar (de machine heeft 2 kernen; één browser tegelijk): `tests/eenheid`, `tests/server`, `tests/speel`,
   `tests/verhaal`. `npm run test:prestatie` draait de zware metingen apart; vóór elke deploy allebei.
4. Stopt de eigen testserver en geeft één samenvatting.

`OW_TEST=1` zet `/api/test/*` aan (nooit in productie; de server weigert te starten met `OW_TEST` en `NODE_ENV=production`):
account maken met tier, stand en tegoed zetten, servertijd verschuiven, zaad van casino en minigames vastzetten.

| Map | Wat | Voorbeelden |
|---|---|---|
| `eenheid/` | formules en regels | kans, buit, wachttijd, energie op tijd, borg (vaste tabellen met verwachte waarden uit het economie-ontwerp); bronnen en emmers; stand-schema en migraties; markt (geen negatieve prijs, drift binnen marge over 100.000 tikken); casino-RTP met 200.000 rondes per spel binnen ±1% (de volle simulatie van 10 miljoen in `npm run sim`); bundelaar (volgorde, syntax, dubbele `const`); invoerlaag (tijdstempel naar speltijd, pauze, correctie); vaste lus; verboden patronen in `klik/src` (`on…="`, `innerHTML =` buiten `vak.js`, `Date.now()` buiten `klok.js`, schrijven naar `T`); verhaalcontrolesom; spelersteksten zonder "—" en zonder de woordenlijst uit `lp-facts.js` |
| `server/` | API tegen de testdatabase | registreren en inloggen, wachtwoordregels, sessie intrekken, CSRF-kop; rem met verzonnen `X-Forwarded-For`; opslaan met een tweede apparaat (409); grootboek: geldige regel geboekt, te grote geweigerd, zelfde `n` één keer; zaken betalen per speldag uit; casino: zelfde `ronde_id` twee keer geeft één afschrijving, verbinding weg na het verzoek, open ronde na 24 uur afgerond; markt: handelen tegen de juiste prijs, 409 bij afwijking; betalen met de nep-provider (eerste betaling, verlenging, mislukt, coulance, teruggeboekt, opzeggen, dezelfde webhook drie keer); codes; `/api/gezond` geeft 503 als de database weg is (tweede server met een fout wachtwoord); CSP en kopteksten op elke paginasoort |
| `speel/` | Playwright, telefoon en computer | per pagina (lijst in `tests/speel/paginas.json`): opent zonder consolefout, hoofdactie werkt, geen horizontaal scrollen, terugknop werkt; per minigame met vast zaad: winnen met geschreven perfecte invoer (toetsen en aanraken), verliezen, pauze bij tabwissel, uitslag heeft de juiste vorm, klok van de schil stond stil; nieuwe speler van registreren tot eerste klus; offline doorspelen en weer opslaan; tweede tabblad |
| `verhaal/` | rooktest | testaccount, `/verhaal` laadt, hoofdstuk 1 start, Bella Napoli in, fietsen, een cutscène; geen consolefouten; geen verzoek naar `/js/`, `/css/` of `/api/` buiten `/api/verhaal/*`; stand opslaan en opnieuw laden |
| `prestatie/` | budgetten uit 9 | |
| `site/` | publieke pagina's (inhoud: ontwerp website) | elke route 200 met titel en beschrijving, sitemap, 404 |

Een onderdeel is pas af als zijn tests in `npm test` staan en slagen.

## 11. Omvang en wat minimaal moet

| Onderdeel | Omvang | Minimum voor een veilige lancering | Kan later |
|---|---|---|---|
| Verhaal bevriezen + rooktest | M | alles | |
| Bundelaar, fonts, sjablonen met nonce | M | alles | voorgecomprimeerd op schijf |
| Schil (S/T, acties, vakken, router, klok, bewaren, twee apparaten, offline) | G | alles | |
| Pagina's overzetten naar de schil | G (grootste post) | alle pagina's die het UI-ontwerp houdt | |
| Minigame-raamwerk | M | kern, invoer, lus, doek, pauze | tiktest voor de correctie (standaardwaarden volstaan eerst) |
| Minigames overzetten | G | alle spellen die bij een misdaad of de bajes horen | huurmoordspellen als die later in het spel komen |
| Server opsplitsen, migraties, sessies, rem, kopteksten, logging, foutpagina's | M | alles | tweede factor voor beheer |
| Tegoed, grootboek, bronnen en emmers | G | alles | scherm "Geldstromen", `grootboek_dag` (eerst ruwe regels) |
| Markt | M | koersen maken, bewaren, opvragen, handelen | gebeurtenissen met nieuwskoppen |
| Casino-toeval en rondeprotocol | G | alle spellen die blijven | pagina om oude rondes na te rekenen |
| Lidmaatschap en betalen | G | adapter, nep-provider, één echte provider, webhooks, opzeggen, coulance | upgrade naar rato (eerst: opzeggen en opnieuw afsluiten), facturen als pdf |
| E-mail (bevestigen, herstel, betaalbevestiging) | M | alles | |
| Codes, ranglijst, servertijd | K elk | alles | weekranglijst |
| Beheerpaneel | M | zie 8.8 | markt, nieuws, meldingen |
| Back-ups | K | Railway-schema's aan, dump vóór de reset, één herstel geoefend | nachtelijke dump naar een bucket |
| Tests | G | alle tabelrijen in 10 behalve prestatie elke run | prestatietest elke run |

Ruwe optelsom voor techniek alleen (zonder inhoud van pagina's, stad en teksten): ±10 tot 13 weken bouwerwerk, goed te
verdelen over drie stromen (schil en pagina's, minigames, server).

## Raakvlakken

| Ontwerp | Ik heb nodig | Ik lever |
|---|---|---|
| 06 personage | de inhoud van `Persoon.spec`, de tekenaars en het spriteblad | plek, bundels en laadvolgorde (5); `Persoon.controle` op de server |
| Economie (geld, bezit, markt) | getallen voor `BRONNEN` (maximum per regel, emmers), fondsen en hun parameters, kosten bij handelen, plafonds | grootboek, emmers, markt-motor, `bezit`-tabel |
| Casino | welke spellen blijven, limieten, verdenking, cashback, RTP-tabel als één bron | rondeprotocol, zaden, motoren op de server, `casino_ronde` |
| Minigames | moeilijkheid, vensters, wat winnen oplevert | `MG`-API, invoer, lus, `stats` |
| UI en klikspel | welke pagina's er komen en hoe ze eruitzien, letters, kleuren | vakken, acties, router, `OW.h`, prestatiebudget |
| Stad | eigen bundel `stad`, three.js-plek, wat de stad aan `S` en `T` toevoegt | `kern`-bundel, `MG` in de stad, poort op tier, bundelaar |
| Families | tabellen voor gedeelde familiestand (migratie 002) | schema-regels, taakplanner met `GET_LOCK` |
| Website | pagina's, teksten, voorwaarden- en privacyversie | sjablonen met nonce, sessiecookie, routes, sitemap, foutpagina's |
| Teksten | nagelopen meldingen uit dit ontwerp | lint op gedachtestreepjes en verboden woorden |

## Bouwvolgorde

1. **Fundament** (week 1-2): `server/` opsplitsen zonder gedrag te veranderen, `config.js`, `log.js`, `mw/fouten.js`,
   `gezond.js`, migreer + `001-basis.sql`, `scripts/test.js` met de eerste servertests.
2. **Verhaal bevriezen**: `scripts/bevries-verhaal.js`, `public/verhaal/**`, `routes/verhaal.js`, `BEVROREN.sha256`,
   `tests/verhaal/rook.test.js`. Vanaf hier mag alles in `public/js` veranderen.
3. **Inloggen en veiligheid**: `routes/auth.js`, `mw/sessie.js`, `mw/rem.js`, `mw/veilig.js`, `lib/mail/*`, servertests.
4. **Bundelaar en schil**: `lib/bundel.js`, `lib/sjabloon.js`, `klik/bundels.json`, `klik/game.html`,
   `klik/src/kern/{ow,klok,api,staat,geld,bewaar,vak,actie,router,start}.js`, `gedeeld/stand-schema.js`, eenheidstests.
5. **Tegoed en grootboek**: `gedeeld/bronnen.js`, `gedeeld/regels/*`, `lib/tegoed.js`, `lib/grootboek.js`,
   `lib/controle.js`, `routes/spel.js`, `routes/bezit.js`, `routes/codes.js`, `taken/ranglijst.js`.
6. **Minigame-raamwerk**: `klik/src/mg/mg-*.js`, daarna de spellen in de volgorde van 4.5, elk met zijn speltest.
7. **Pagina's** volgens het UI-ontwerp in `klik/src/paginas/*` en `klik/src/css/*`, elk met zijn regel in `paginas.json`.
8. **Markt en casino**: `lib/markt.js`, `taken/markt-tik.js`, `routes/markt.js`; `lib/rng.js`, `lib/casino.js`,
   `gedeeld/casino/*`, `routes/casino.js`, `klik/src/casino/*`.
9. **Lidmaatschap**: `lib/lid.js`, `lib/betaal/{provider,nep}.js`, `routes/{lid,betaal}.js`, `taken/abonnementen.js`,
   daarna de echte provider.
10. **Beheer**: `public/beheer/*`, `routes/beheer.js`.
11. **Opruimen en lancering**: `public/js` en `public/css` weg, prestatietests groen, back-up en herstel geoefend, reset
    (7.3), deploy.

## Hoe we testen dat het af is

- `npm test` en `npm run test:prestatie` slagen op een schone checkout.
- Verhaal: controlesom ongewijzigd, rooktest groen, en geen enkel verzoek buiten `/verhaal/`, de gedeelde beeld- en
  geluidsmappen en `/api/verhaal/*`.
- `/game` doet ≤ 8 verzoeken tot speelbaar en haalt de budgetten uit hoofdstuk 9.
- In `klik/src` geen inline handlers, geen `Date.now()` buiten `klok.js`, geen `innerHTML =` buiten `vak.js`, de sectie
  `"oud"` in `bundels.json` is leeg.
- Console: `T.wit = 1e12` of `T.tier = 2` en daarna opslaan levert op de server niets op; een verzonnen klusregel van 10×
  het maximum wordt geweigerd en zet het account op verdacht.
- Klok van het toestel een dag vooruit: geen enkele wachttijd, uitbetaling of rente gaat sneller.
- Zelfde casinoronde drie keer versturen: één afschrijving. Verbinding weg tijdens een draai: na herstel dezelfde uitslag.
- Betalen met de nep-provider: elke status uit 6.5 geeft het juiste lidmaatschap; dezelfde webhook vaker geeft geen dubbele
  verlenging.
- `/api/gezond` geeft 503 zonder database; kopteksten en CSP staan op elke paginasoort; inlogrem werkt met een verzonnen
  `X-Forwarded-For`.
- Herstel van een back-up is geoefend en de tijd staat in `docs/revamp/`.

## Vragen voor de eigenaar

1. **Betaalprovider**: Mollie (Nederlands, iDEAL, je regelt btw zelf), Stripe (met Stripe Tax) of een partij die de verkoop
   en btw overneemt (Paddle, Lemon Squeezy, iets duurder)? De code is voor alle drie klaar; voor de lancering is een
   contract met één ervan nodig. Is dat er niet op tijd: lanceren met "binnenkort" en lidmaatschap alleen via toekenning?
2. **Leeftijd**: het hele spel 18+, of 16+ met een aparte bevestiging van 18+ voor het casino en voor betalen?
3. **E-mailadres**: verplicht bij registreren (dan werkt wachtwoord vergeten voor iedereen) of pas bij betalen?

## Bezwaar tegen de koers

- **Koers 2.6 zegt "nieuw `JWT_SECRET`".** Ik ga verder: geen JWT meer, maar sessies in de database met een `HttpOnly`-cookie.
  Een token in `localStorage` is met één XSS-lek gestolen en niet in te trekken; een sessie wel. Oude tokens zijn na de reset
  vanzelf waardeloos. Het nieuwe geheim heet `OW_GEHEIM`.
- **Koers 2.5 noemt "strengere controle op wat een spelstand per verstreken tijd kan verdienen".** Dat werkt alleen
  betrouwbaar als geld en xp op de server staan; anders controleer je een getal dat de browser zelf opgeeft. Daarom het
  grootboek met emmers (6.2). De spelregels blijven in de browser, zoals de koers zegt.
- **Koers 2.1 "daarna raakt geen wijziging het verhaal nog"** klopt alleen als ook de API voor het verhaal bevroren is. Het
  bevriezen vraagt dus vier kleine aanpassingen in de kopie (1.3) en een vast contract `/api/verhaal/*` dat de server
  blijft leveren.
