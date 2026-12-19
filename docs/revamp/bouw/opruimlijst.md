# Opruimlijst (O1, 19 december)

Opdracht van de eigenaar: wat we niet gebruiken mag weg. Deze lijst staat er vóór het weghalen. Alles wat weg is, is met
`git rm` weggehaald en dus terug te halen uit de geschiedenis (`git show <commit>:<pad>`). Er stond niets buiten git.

## Hoe gezocht
- Elk bestand in git (1868) met zijn grootte; per bestand gezocht of zijn naam (en zijn naam zonder extensie) voorkomt in
  een ander tekstbestand van de repo: code, HTML, CSS, JSON (ook `public/klik/bundels.json`), tests, scripts, documenten.
- De server levert alleen deze mappen statisch uit (`server/app.js` STATISCH): `/js`, `/css`, `/stad/vendor`, `/audio`,
  `/img`, `/media`, `/icons`, `/fonts`. Al het andere gaat via een route (`server/routes/*.js`). De hoofdmap van `public/`
  wordt niet uitgeleverd; `/index.html`, `/stad.html`, `/game.html`, `/verhaal.html` en `/admin` sturen alleen door.
- Namen die in code worden samengesteld (`'/img/lp/woning-' + x`, `<naam>-2x.webp`, mappen in `bundels.json`, migraties
  en tekstbestanden die per map worden ingelezen) tellen als gebruik.
- Voor de schermbeelden ook patronen in documenten en tests uitgeklapt (`beeld/mg-{deal,sort}.png`, `beeld/eerste-uur2-*.png`).
- Niet aangeraakt: verhaalzone (`public/js/`, `public/css/`, `public/stad/`, `public/audio/verhaal/`, `public/verhaal.html`,
  `public/game.html` dat de controlesom leest), `public/stad2/`, alles van het personage, `docs/revamp/` buiten `bouw/beeld/`.

## Oude server (vervangen door `server/`; BOUWPLAN M8-01 zegt al: weg)

| pad | grootte | waarom ongebruikt | besluit |
|---|---|---|---|
| `server.js` | 32 KB | alleen `npm run start:oud`; `start`, Procfile en railway.json starten `server/index.js` | weg |
| `admin.js` | 17 KB | alleen `require('./admin')` in server.js | weg |
| `db.js` | 5 KB | alleen `require('./db')` in server.js | weg |
| `public/index.html` | 5 KB | oude voorpagina; de nieuwe server stuurt `/index.html` door naar `/` (routes/site.js) | weg |
| `public/admin.html` | 1 KB | oud beheer; `/admin` stuurt door naar `/beheer` | weg |
| `public/stad.html` | 8 KB | oude stadspagina; `/stad.html` stuurt door, de Pixelstad is `public/stad2/stad.html` | weg |
| `public/og.jpg` | 51 KB | alleen in public/index.html en scripts/lp-build.js; de site heeft `public/site/beeld/og/` | weg |
| `public/prev.png` | 424 KB | nergens genoemd | weg |
| `public/favicon.ico` | 6 KB | de hoofdmap wordt niet uitgeleverd; de site gebruikt `/icons/merk-favicon.ico` | weg |
| `public/lp/facts.json` | 0,4 KB | alleen gelezen door server.js | weg |
| `scripts/lp-facts.js` | 3 KB | schrijft/controleert alleen facts.json; npm-scripts `lp:facts` en `lp:check` gaan mee weg | weg |
| `scripts/lp-build.js` | 4 KB | maakt beelden voor de oude voorpagina | weg |
| `scripts/lp-rec.js` | 14 KB | neemt filmpjes op voor de oude voorpagina | weg |
| `scripts/dev-local.sh` | 3 KB | start `node server.js` met een eigen MariaDB; vervangen door `scripts/dev-revamp.sh` (`npm run dev`), dat hem alleen in een opmerking noemt | weg |
| npm-script `start:oud` | | start server.js | weg |
| `bcryptjs`, `jsonwebtoken` in package.json | 456 KB in node_modules | alleen `require` in server.js (gezocht op require en import in alle .js en .mjs) | weg, package-lock.json bijgewerkt |
| `public/js/admin.js`, `public/css/admin.css`, `public/js/stad/stad-*.js`, `public/js/lp-*.js`, `public/css/lp.css` | | alleen nog door de oude pagina's geladen | blijft, want verhaalzone (`public/js/`, `public/css/`) |
| `public/img/lp/` (23), `public/media/lp/` (8) | 1,1 MB | worden genoemd door `public/js/lp-views.js` en `lp-home.js` | blijft, want die bestanden staan in de verhaalzone; beslissing voor de groepseigenaar |
| `scripts/fleesim.js` | 4 KB | nergens geladen | blijft, want het testontwerp (02-techniek/08-testen §5) wil de bots eruit bewaren |
| `README.md` | 200 KB | beschrijft grotendeels het oude spel | blijft (tekst, geen data); bijwerken is aan de groepseigenaar |

## Pictogrammen

| pad | grootte | waarom ongebruikt | besluit |
|---|---|---|---|
| `public/icons/icon-512.png` | 156 KB | nergens genoemd; manifest gebruikt `merk-*` | weg |
| `public/icons/maskable-512.png` | 156 KB | nergens genoemd (`merk-maskable-512.png` is de echte) | weg |
| `public/icons/icon-192.png` | 29 KB | nergens genoemd | weg |
| `public/icons/favicon-16.png` | 1 KB | nergens genoemd | weg |
| overige in `public/icons/` | | verhaal.html, game.html, sjabloon.html, manifest of tests | blijft |
| `public/fonts/OFL*.txt` | 9 KB | nergens geladen | blijft, want licentie van de lettertypen |

## Gecontroleerd en blijft
- `public/site/beeld/*-2x.webp`: `public/site/v-tab.js` maakt de naam samen.
- `public/klik/src/**` zonder naamverwijzing: worden per map geladen via `bundels.json`.
- `server/db/migraties/*`, `gedeeld/site/teksten/*`, `tests/**`: per map ingelezen.
- `scripts/beeld/*`, `scripts/stad2/*`, `scripts/casino-sim/uit-*`: gereedschap en meetuitslagen die BOUWPLAN noemt.
- `bron/stad2/kaart/ams.json`, `content/**`: gelezen door scripts/stad2 en routes/contact.js.

## Schermbeelden in `docs/revamp/bouw/beeld/`

Weg: groter dan 300 KB, door geen document, test of script genoemd (ook niet via een patroon), niet `persoon-5*`,
`persoon-6*` of `beweging-*`, en niet jonger dan 24 uur. Het zijn tussenstanden van eerdere rondes.
Blijft: 70 kleiner dan 300 KB, 10 beschermde bladen, 26 bij naam genoemd, 91 via een patroon genoemd.

| bestand | grootte |
|---|---|
| `afwerk-klussen-390.png` | 310 KB |
| `afwerk-lid-390.png` | 503 KB |
| `afwerk-maker-390.png` | 330 KB |
| `afwerk-uitrusting-390.png` | 395 KB |
| `afwerk2-bank-nieuw-1440-nacht.png` | 539 KB |
| `afwerk2-statusbezit-1440-dag.png` | 368 KB |
| `afwerk2-statusbezit-390-nacht.png` | 316 KB |
| `afwerk2-stromen-1440-dag.png` | 677 KB |
| `gezicht-haar-2.png` | 555 KB |
| `gezicht-haar-3.png` | 1542 KB |
| `gezicht-haar-4-vergelijk.png` | 1026 KB |
| `gezicht-haar-4.png` | 3195 KB |
| `iconen-2.png` | 815 KB |
| `mg-carjack.png` | 308 KB |
| `mg-heist.png` | 320 KB |
| `mg-oefen.png` | 432 KB |
| `mg-opdracht.png` | 322 KB |
| `mg-plankgas.png` | 482 KB |
| `mg-rennen.png` | 458 KB |
| `mg-slag.png` | 441 KB |
| `pagina-autos-1440-dag.png` | 588 KB |
| `pagina-autos-390-nacht.png` | 581 KB |
| `pagina-bajes-390-nacht.png` | 367 KB |
| `pagina-bank-1440-dag.png` | 629 KB |
| `pagina-bank-390-nacht.png` | 946 KB |
| `pagina-beurs-1440-dag.png` | 696 KB |
| `pagina-beurs-390-nacht.png` | 873 KB |
| `pagina-bezit-1440-dag.png` | 708 KB |
| `pagina-bezit-390-nacht.png` | 1141 KB |
| `pagina-doelen-1440-dag.png` | 951 KB |
| `pagina-familie-1440-dag.png` | 952 KB |
| `pagina-familie-390-nacht.png` | 614 KB |
| `pagina-huurmoord-1440-dag.png` | 517 KB |
| `pagina-huurmoord-390-nacht.png` | 770 KB |
| `pagina-instellingen-1440-dag.png` | 352 KB |
| `pagina-instellingen-390-nacht.png` | 689 KB |
| `pagina-jij-1440-dag.png` | 731 KB |
| `pagina-jij-390-nacht.png` | 312 KB |
| `pagina-lid-1440-dag.png` | 785 KB |
| `pagina-lid-390-nacht.png` | 1817 KB |
| `pagina-maker-1440-nacht-gezicht.png` | 618 KB |
| `pagina-maker-1440-nacht-haar.png` | 644 KB |
| `pagina-maker-1440-nacht-lichaam.png` | 644 KB |
| `pagina-maker-1440-nacht-naam.png` | 553 KB |
| `pagina-maker-1440-nacht-stijl.png` | 639 KB |
| `pagina-maker-1440-nacht.png` | 644 KB |
| `pagina-maker-390-nacht-gezicht.png` | 718 KB |
| `pagina-maker-390-nacht-haar.png` | 706 KB |
| `pagina-maker-390-nacht-lichaam.png` | 701 KB |
| `pagina-maker-390-nacht-naam.png` | 653 KB |
| `pagina-maker-390-nacht-stijl.png` | 706 KB |
| `pagina-maker-390-nacht.png` | 701 KB |
| `pagina-ranglijst-1440-dag.png` | 1072 KB |
| `pagina-ranglijst-390-nacht.png` | 680 KB |
| `pagina-start-1440-dag.png` | 447 KB |
| `pagina-start-390-nacht.png` | 716 KB |
| `pagina-stromen-1440-dag.png` | 505 KB |
| `pagina-stromen-390-nacht.png` | 725 KB |
| `pagina-trainen-390-dag.png` | 707 KB |
| `pagina-uitrusting-1440-dag.png` | 467 KB |
| `pagina-uitrusting-390-nacht.png` | 501 KB |
| `pagina-werk-1440-dag.png` | 682 KB |
| `pagina-werk-390-nacht.png` | 1113 KB |
| `pagina-wie-ben-jij-1440-dag.png` | 484 KB |
| `pagina-wie-ben-jij-390-nacht.png` | 606 KB |
| `pagina-witwassen-1440-dag.png` | 615 KB |
| `pagina-witwassen-390-nacht.png` | 1001 KB |
| `persoon-3-vergelijk.png` | 602 KB |
| `persoon-m1-17-vergelijk.png` | 1800 KB |
| `persoon-m3-gezicht-haar-vergelijk.png` | 1275 KB |
| `persoon-m3-gezicht-haar.png` | 2801 KB |
| `site-casino-spel-1440.png` | 1101 KB |
| `site-casino-spel-390.png` | 496 KB |
| `site-hulp-1440.png` | 849 KB |
| `site-hulp-390.png` | 587 KB |
| `site-klussen-390-nacht.png` | 327 KB |
| `site-lidmaatschap-1440.png` | 1025 KB |
| `site-lidmaatschap-390.png` | 759 KB |
| `site3-casino-1440.png` | 852 KB |
| `site3-casino-390.png` | 431 KB |
| `site3-families-1440.png` | 737 KB |
| `site3-families-390.png` | 402 KB |
| `site3-spel-1440.png` | 1119 KB |
| `site3-spel-390.png` | 579 KB |
| `site3-start-1440.png` | 4879 KB |
| `site3-start-390.png` | 1429 KB |
| `site4-start-1440.png` | 6147 KB |
| `site4-start-390.png` | 1722 KB |
| `snit-a.png` | 5424 KB |
| `stad2-e2-boven.png` | 492 KB |
| `stad2-e2-derde.png` | 476 KB |
| `stad2-e2-eerste.png` | 351 KB |
