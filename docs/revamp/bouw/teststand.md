# Teststand (integrator ronde 2, 12 december, na de herstart van de machine)

Gedraaid met een eigen laagrunner (zelfde lagen en grenzen als `scripts/test.js`: eenheid 30 s per bestand, server 30 s,
speel 60 s), elke laag apart op een eigen testserver (poort 5600 tot 5699, eigen database `ow_int2_<laag>_<pid>`, na afloop
weggegooid), na elkaar, met één bestand tegelijk. Belasting tijdens de runs (loadavg, 2 kernen): eenheid 0,4 tot 3,3,
server 3,3 tot 3,0, speel 3,0 tot 2,6 (er liep nog één andere bouwer). Grenzen zijn nergens aangepast.

| Laag | Tests | Geslaagd | Rood | Afgebroken | Overgeslagen / todo | Duur |
|---|---|---|---|---|---|---|
| eenheid | 334 | 331 | 2 | 1 | 0 / 0 | 95 s |
| server | 397 | 394 | 1 (daarna gerepareerd) | 1 (traag) | 0 / 1 | 251 s |
| speel | 214 | 202 | 5 | 5 | 1 / 1 | 1.206 s |

De todo in server is `alle-routes`: een onbekend veld wordt bij `server/routes/casino.js` nog aangenomen (zie onder). De skip in
speel is "schermbeelden (alleen met OW_BEELD=1)".

## Rood, met oorzaak en eigenaar

| Laag | Test | Oorzaak | Eigenaar |
|---|---|---|---|
| eenheid | `css.test.js` elk css-bestand volgt de regels | Opgebouwde css-schuld (al rood op de commit van 11 dec, 253 meldingen): losse kleuren in beeldblokken zonder `/* beeld */`, eigen breekpunten (480, 520, 700, 1240, 1280), losse z-index, letters in px. Per bestand: uitrusting 50, maker 41, doelen (componenten) 29, kopbeeld 21, uiterlijk 19, jij 18, achtergrond 14, bezit 4, stad-kijk 3, beurs 2, geld 1, autos 1; casino: spel-kaarten 17, baccarat 6, hoogvlieger 4, videopoker 3, holdem 3. `hud.css` is schoon gemaakt (containerqueries). | groepseigenaar (opruimronde of de regel verruimen); casino-css: eindronde casino |
| server | `klus.test.js` gevolgen (cel met beslag) | De klus geeft na opgepakt nu eerst een vlucht; de test nam de cel direct na een gespeelde klus. **Gerepareerd**: de test geeft het spel op (dan meteen de cel), vluchten zelf in `vlucht.test.js`. | integrator (af) |
| speel | `casino/draak`, `hoogvlieger`, `suikerbaron`, `visdief` (bestand na 60 s afgebroken) | Een test in het bestand wacht tot de 60 s van de laag op (eerder op deze dag ook al, ook bij lage belasting). | eindronde casino |
| speel | `casino/eerlijk` zaden en narekenen | "Rondes met dit zaad" blijft 0 na een ronde. | eindronde casino |
| speel | `casino/mijnenveld` alles met het toetsenbord | Verwacht "Je krijgt" of "Bom", krijgt "Veilig. ×1,01. Uitbetalen geeft € 10,10.": tekst of volgorde veranderd. | eindronde casino |
| speel | `pagina-uitrusting` outfits (afteller van de winkel) | De winkels tekenen in het volgende beeld; de test las meteen. **Gerepareerd** (`waitForSelector`), daarna groen. | integrator (af) |
| speel | `toegang-kaal` registreren, inloggen, herstellen | De toegangspagina's (`public/site/v-toegang.js`) hebben nieuwe id's (`r-ww`, `#r2_code`, `#ik_naam`, `#h5_code` bestaan niet meer); ik zette `#reg_ww` → `#r-ww`, de rest van de stroom hoort bij wie de pagina's veranderde. | eigenaar `v-toegang.js` (site / eerste uur) |

## Traag (alleen door de tijd, met meting; grenzen niet aangepast)

| Laag | Test | Gemeten | Belasting | Opmerking |
|---|---|---|---|---|
| eenheid | `persoon-gezicht.test.js` (bestand) | > 30 s in de laag; alleen 23,6 s | 3,3 in de laag, 0,9 alleen | bestandsgrens 30 s; groen met een ruimere grens |
| eenheid | `snit-jas.test.js` tijdsbudget tekenaar | 4,85 ms (bont/room) | 3,3 | eerder ook `snit-shirt` (4,70 ms bij 8): wisselt per run |
| server | `auth.test.js` (bestand) | > 30 s in de laag; met ruime grens groen (auth en klus samen 34 s) | 3,0 en 0,9 | het bestand start eigen servers en registreert veel accounts |
| speel | `schil-kern` proefknop binnen 100 ms (CPU 4×) | mediaan 30 tot 40 ms, hoogste 115 tot 144 ms (één uitschieter per run) | 0,5 tot 3,0 | ook op een rustige machine één klik boven de grens: kan ook een echte uitschieter zijn (eerste klik); ter beoordeling |

Eerder op de dag (belasting 8 tot 12) waren ook `alle-routes`, `auth-rem`, `beheer`, `betaal` en `gezond` traag (bestand > 30 s);
met een ruime grens allemaal groen.

## Wat de integrator in deze ronde toevoegde aan tests

`tests/server/alle-routes.test.js` (alle schrijfroutes: 401, 403, 400 bij een onbekend veld, één boeking, ander account),
`tests/server/tickets-af.test.js`, `tests/server/vlucht.test.js`, de stoptest in `opdracht-doelwit.test.js`, oefenen in
`justitie-spel.test.js`, het hitteplafond op rang 0 en 1 in `eenheid/regels.test.js`, de drie vluchttests in
`speel/stromen/vlucht.test.js` (eigen run: 6 van 6 groen). Tests die nep-velden meestuurden en verwachtten dat ze genegeerd
werden, eisen nu 400 `onbekend_veld` (bank, codes, dealen, klus, lid, training, werk); tests met vaste XP-getallen van voor
M2-25 lezen nu `rangen.js` (bank, gaten, doelen).

Balanspoort: `npm run sim -- --streng` groen na alle wijzigingen (ook na de gestolen auto's).
