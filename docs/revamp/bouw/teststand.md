# Teststand 19 december laat (integrator I4, na F1, T1, C1, M1, L1, de slotblik en de hertest van P1)

Laatste volledige `npm test` 21:50 tot 22:53, MariaDB de hele tijd in de lucht (om 21:48 zelf herstart, twee uur). Grenzen in
`scripts/test.js` nergens ruimer. Logboek: `/home/claude/klad/i4/npmtest1.log`.

| Laag | Volledige run | Na herstel los herhaald | Rood in de run |
|---|---|---|---|
| eenheid | 290/290 | | |
| server | 452/453 | casino-geheim + casino-kaart 9/9 | casino-geheim: `kaartstand.drempels` was een lijst getallen met 0 (Basis) en las als kaart 0 van een open hand; nu objecten `{id, vanaf}` |
| verhaal | 2/2 | | |
| speel | 300/304 (1 skip, 1 todo) | roulette, geld-afwerk, casino/kaart, casino/lobby 27/27 | roulette: grens per draai stond op € 25 (oude rij, test aangepast op de rij van S6); geld-afwerk "De koers is veranderd" (markttik tijdens de test, los groen) |
| speel-mg | 355/355 | | |
| visueel | 23/23 | | geen beeld opnieuw vastgelegd: niets week af |

`npm run sim -- --streng` groen (37 s), `npm run casino:sim` "Alle regels kloppen" (53 s). Niet in `npm test`: stromen
(eerste-uur, vlucht "zachte rand 15%" op de sprites van het bevroren personage) niet gedraaid.

Wat in het spel veranderde (I4): woordmerk in Big Shoulders Display 900 kapitalen (iconen.svg, game.html, viewBox 577), OG-beelden
met het echte woordmerk, Bitter en OFL-bitter weg; casinokaart telt verwacht verlies / 4% (blackjack ±0,1 ×), stijgt per rang
mee (elk niveau minstens 100 draaien op wat het jou geeft) en gaat nooit omlaag; winst per draai bij de slots hooguit € 25 mln
(`D.tabel`, ook bij narekenen); hoogste inzet per rang € 50 tot € 5.000 (`RANG_DRAAI`) × 1 / 1,2 / 1,4, kaart tot € 50.000,
de hoogste inzet ook buiten de ladder te kiezen (`D.treden`, server); lobby "Jouw max"; kluskaart getallen heel, naam in
Schibsted zonder breken in een woord, lidlabel op een eigen regel; minigametitels heel op 390 en 320 ("2/5"); Lidmaatschap
1.553 px dicht met alles achter Meer; `/game/jij/lidmaatschap` stuurt door; `.deal-deel__kop` zonder kapitalen; 18-nieuws.
De regel van casino:sim "verlies per uur op de hoogste inzet ≤ 0,75 U" is vervangen (S6 geeft tot ±12 U per uur op vol
tempo): de huisgrens per dag mag op vol tempo niet binnen twee uur vol zijn.

Wat in de tests veranderde (oud ontwerp, wat ze bewaken blijft): hoofdletters (T1) via textContent of /i in pagina-werk,
pagina-huurmoord, pagina-straat-afwerk; wachttijden ÷ de lijn (L1: autos, dealen, justitie, justitie-keuzes, huurmoord,
straat-afwerk), lidboost gelijk voor iedereen (doelen); casino-bron (limieten FEITEN §6 en S6), casino-kaart (weging, plafond,
rangrij, drempels), casino-grootboek (inzetten op een tiende onder de eigen verliesgrens), lobby, kaart, roulette, pagina-lid,
iconen (viewBox).

Productieproef 23:00 (MySQL 8.0.46, lege database `ow_i4_proef`, kopie zonder de mappen uit `.dockerignore` plus
`npm ci --omit=dev`, `NODE_ENV=production`, `OW_TESTFASE=aan`, geen sleutels, TLS-rand): `voor-uitrol.js` 1,9 s tot en met
065, tweede keer "Niets te doen". Registreren, klus met Speel en drie met Snel (74 verzoeken, 0 fout). Herstart: `OW_BEHEER`
en `OW_LID_GEVEN` allebei "gegeven". Inloggen als High roller, casino bevestigd, Suikerbaron met ante (ronde € 1,25, klaar),
beheer: inloggen, app koppelen met een code, paneel open. Tien minuten klussen: 326 verzoeken, in het spel geen fout en geen
mislukt verzoek (in het beheer alleen de bedoelde 401 vóór het inloggen en 409 bij het koppelen). Geheugen zonder inspector
(`--max-old-space-size=256`): RSS 207 MB na de start, 274 MB na 14,5 minuten. Stoppen op SIGTERM: code 0.

# Teststand 19 december avond (integrator I3, na de eenvoudronde, F1 en D1)

Stand: werkmap `werk/revamp` met de eenvoudronde (E1 tot E9), de herstellingen na speeltest P1 (I3 en F1) en het
beheerdashboard (D1). Grenzen uit `scripts/test.js` nergens ruimer gemaakt. MariaDB werd om 18:14 herstart (tijdgrens van de
achtergrondtaak) en de omgeving stopte om ±19:00 midden in de laatste volledige run; de lagen daarna zijn los herhaald.

| Laag | Laatste volledige run (`npm test`, 18:40) | Herhaling | Opmerking |
|---|---|---|---|
| eenheid | 290/290 | | |
| server | 445/445 (met D1 en F1) | | |
| verhaal | 2/2 | | |
| speel | 300/304 (1 skip, 1 todo) | suikerbaron + pagina-straat-afwerk 12/12 | rood in de run: suikerbaron "stil bord" (animatiebeeld) en Werk "dubbele tik op Verkoop" (knop buiten beeld); los groen, wisselvallig |
| speel-mg | 167/167 tot de stop | zie mg3.log (I3-klad) | run 1 (18:00) gaf 101 rood door de DB-herstart, 254/355 |
| visueel | 23/23 (run 1) | | geen beeld opnieuw vastgelegd (niets veranderd) |

`npm run sim -- --streng` en `npm run casino:sim` groen (19:40 en eerder). Stromen: eerste-uur groen (vóór F1 punt 28).

Wat in de tests veranderde (aangepast op het nieuwe ontwerp, wat ze bewaken blijft): beheer (startgeld uit eenheden),
opdracht-doelwit (energie van een kraak uit de regels), casino-geheim (tellers van de speler als openbaar; vals rood bij
knalpunt 2,00), regels (buit: Snel laag, perfect altijd boven Snel), klus (eerste buit met `K.buit`), pagina-bajes (tab
Misdaden, HUD-bank), pagina-wie-ben-jij (Mo als Klus nu), schil-ui (geen Mo dubbel in de HUD op Start), pagina-jij,
mg/tik-uitleg (pauzeregel), stromen/eerste-uur (zachte start 5, tikt als een speler als er iets over de kaart ligt). Nieuw:
schil-kern "aria-busy uit de html volgt de html".

Echte fouten in het spel hersteld: kern/morph.js hield `aria-busy` vast op een knop die van vorm wisselde, waardoor Speel
na een paar klussen niets meer deed (P1 punt 7 en 8); het rangmoment ving een tik op Speel of Snel (geeft die nu door);
Mo stond op de computer dubbel op Start; `OW.moment` (dood) weg.

Productieproef (17:00, MySQL 8.0.46, lege database `ow_i3_proef`, `NODE_ENV=production`, `OW_TESTFASE=aan`, geen sleutels,
TLS-rand zoals Railway): `voor-uitrol.js` 1,3 s (21 migraties, tweede keer "Niets te doen"), gezond, registreren en klussen
met en zonder spel 10 minuten: 482 verzoeken, 0 4xx en 0 5xx, geen consolefout behalve Google Fonts op `/verhaal/start`.
Geheugen zonder inspector (`--max-old-space-size=256`): RSS 211 MB na de start, 284 MB na ±12 minuten spelen. De proef was
vóór F1 punt 28 en vóór de laatste tekstwijzigingen.

# Teststand 19 december (integrator I2)

Stand: het samengevoegde personage (commit 0728608, vóór de eenvoudronde) plus de testhersteltjes van I2. Tegelijk werkte de
eenvoudronde (E1 tot E4) in dezelfde werkmap; een volledige `npm test` op één stand is daarom niet gedraaid.

| Laag | Uitslag | Opmerking |
|---|---|---|
| eenheid | 287/287 (11:25, vóór de eenvoudronde) | |
| server | 436/436 MariaDB (11:25); lid-geven 3/3 | MySQL 8 op de werkmap met eenvoudwerk: 430/438, zie onder |
| verhaal | 2/2 | |
| speel | oud-account 1/1; de rest niet gedraaid | verandert met de eenvoudronde |
| speel-mg | run 1 334/355, na herstel de 29 geraakte bestanden 270/271, daarna raamwerk 19/19 | eigen-persoon groen |
| visueel | 23/23 | geen beeld opnieuw vastgelegd |

Testkleur in de minigametests: de man neemt geen beanie meer uit het personage, dus "jij in de testkleur" telde toevallige
pixels (raamkozijnen, spijkerbroek). Het testpersonage draagt nu testkleding (#00ff7f, `OW.Persoon.testkleding`,
`mg-klus-hulp.js kleedTest`); een ander personage op hetzelfde account draagt de startkleren. De jas-uit-de-kast-test
(oranje werkjas bestaat niet meer) gebruikt een cognac leren jas en telt de pixels die de jas toevoegt.

Rood door de eenvoudronde (19 december 12:40, MySQL 8, werkmap): `eenheid/css` (rang-op.css, teller.css, straat.css),
`kern-bundel` budget, `server/beginstand` (startgeld € 250), `beheer` regel 154, `bewaker` grens, `klus` stop na minigame,
`gaten` 8 (Jij en trainen), `opdracht-doelwit` wraak, `casino-geheim` hoogvlieger (niet uitgezocht), `speel/mg/sort` tekst-check
(teksten/start.js). Bekend en onschuldig op MySQL 8: `beheer.test.js` regel 144 ('1' tegen 1).

# Teststand (opruimronde integrator, 12 december middag)

Twee volledige `npm test`-runs na elkaar, alleen deze sessie op de machine (loadavg 1,0 tot 2,9 op 2 kernen), grenzen uit
`scripts/test.js` (eenheid 90 s, server 30 s, speel en speel-mg 180 s per bestand), nergens aangepast. Logboeken:
`npmtest-run1.log` en `npmtest-run2.log` in de kladmap van de integrator (`herstel/`). Tijdens run 1 was de lokale database
rond 13:30 een halve minuut weg (onderhoud); de test die toen liep, is los opnieuw gedraaid.

| Laag | Tests | Run 1 | Run 2 | Rood, met oorzaak | Duur (run 2) |
|---|---|---|---|---|---|
| eenheid | 346 | 345 groen, 1 rood | 345 groen, 1 rood | traag: tijdsbudget tekenaar (zie onder) | 47 s |
| server | 396 | 396 groen | 393 groen, 2 rood | traag (`auth`) en een bezette poort (`gezond`), zie onder | 235 s |
| verhaal | 2 | groen | groen | | 31 s |
| speel | 213 | 208 groen, 3 rood, 1 skip, 1 todo | 210 groen, 1 rood, 1 skip, 1 todo | zie onder | 1.245 s |
| speel-mg | 300 | groen | groen | | 985 s |
| visueel | 8 | groen | groen | | 6 s |

De skip in speel is "schermbeelden (alleen met OW_BEELD=1)", de todo het kraslot (`/ronde` zonder kaart voor het krassen).

## Wat in run 1 of 2 rood was en wat het was

| Laag | Test | Wat | Los opnieuw |
|---|---|---|---|
| eenheid | `snit-shirt` (run 1), `snit-jas` (run 2) tijdsbudget tekenaar | traag: kleding 4,56 en 4,04 ms tegen een budget van 4 ms, met de eenheid-laag op 2 tegelijk | 3 × groen alleen |
| server | `auth.test.js` (bestand) | traag: het bestand duurt alleen al 32 s, grens 30 s (start eigen servers, registreert veel accounts) | 20/20 groen in 32 s |
| server | `gezond` OW_DEV=1 | `EADDRINUSE` op poort 3294: een ander proces had de poort even; geen fout in de code | 9/9 groen |
| speel | `casino/baccarat` toetsenbord | liep tijdens de database-onderbreking van 13:30 (20 s wachten) | groen |
| speel | `pagina-geld` Beurs | test-race: het beeld van een verkoop is voorlopig, de test las de database voor het antwoord van de server. **Test aangepast** (wacht op de bezig-chip en de database) | groen |
| speel | `pagina-lid` codes | **echte fout**: `GET /api/lid` noemt de naam van het lidmaatschap ook `tier` ('vip'); `kern/api.js` geeft elk antwoord aan `OW.tegoed.neem`, dus T.tier werd 'vip' als dat antwoord het laatst binnenkwam. `kern/tegoed.js` neemt `tier` nu alleen als nummer 0 tot 2 | groen |
| speel | `schil-kern` kloktik (run 2) | de afteller "Op deze pagina" veranderde 4 van de 5 tikken (één tik viel binnen dezelfde seconde); run 1 en de drie losse runs 5 van 5 | 3 × groen alleen; wisselvallig, zie onder |

## Opgelost in deze ronde (de lijst van de groepseigenaar)

1. `casino/mijnenveld` toetsenbord: `schil.zeg` (casino/kern.js) zette een zin na 60 ms in de live-regio; een oudere zin die
   nog wachtte ("Veilig ...") schreef over de nieuwe ("Je krijgt ..."). Nu vervangt een nieuwe zin de wachtende.
2. `wie-ben-jij` "Alles aanpassen": de pagina bundelt tikken en werkt de persoon na het volgende beeld bij; de test las
   direct na de klik. **Test aangepast** (wacht op de nieuwe persoon).
3. Auto's: na "Gepakt!" stond de cel ook in de browser; de test wiste de cel alleen in de database en bouwde de pagina
   zonder herladen opnieuw. **Test aangepast**: kiest een aanpak, controleert dat die meegaat, herlaadt na het wissen.
   Het spel zelf zit in `stromen/carjack` (laag alles).
4. Proefknop binnen 100 ms: de eerste aanraking bouwde in de handler de geluidsmotor (AudioContext, ruis, galm uitrekenen
   en aan de convolver geven: ±100 ms bij 4 ×). Nu maakt `ui/geluid.js` de context na het beeld van de aanraking (bij
   blijvende activering), en de galm per kanaal in losse taken in rust. Gemeten: hoogste 51 en 51 ms in de runs, 66 tot 81
   ms los (was 115 tot 150). De grens is niet veranderd.
5. `css.test.js`: 236 meldingen (de rest was al opgelost). 149 kleur: beeldblokken (sfeerbeelden, paskamer, toneel van de
   maker, podium, munten) gemarkeerd met `/* beeld */`; 12 z-index -1/0/1 naar `--stapel-*`; 5 !important vervangen door
   een preciezere kiezer. Over: 80 meldingen in 23 benoemde uitzonderingen per bestand en soort in de test (letters op
   getekende casinotafels, nummer in de trede, namen op het podium, de bevroren maker, lokale stapels in sfeerbeelden,
   minder beweging, eigen breekpunten), elk met reden; een uitzondering die niet meer nodig is laat de test falen.
   Schermbeelden voor en na van 18 pagina's (390 Nacht, 1440 Nacht en Dag): alleen verschillen door tijd en energie.
6. `routes/casino.js` weigert onbekende velden (`lib/velden.js`, per route de velden die `lib/casino.js` leest);
   `lib/casino.js` verschuift het tegoed via `lib/boek.js` (`verschuifCasino`: vergrendeld, nooit onder nul, nooit boven het
   plafond); `alle-routes` heeft geen todo en geen uitzondering meer. Casino server 34/34, browser 79/79 (1 todo),
   `npm run casino:sim` "Alle regels kloppen".
7. Simulatie met het hitteplafond van rang 0 en 1; `UREN_PER_DAG` 16 → 14 (`routes/klusje.js`), klussen gelegenheidsspeler
   43,9% (FEITEN §13). `npm run sim -- --streng` groen.

## Traag of wisselvallig (met meting; grenzen niet aangepast)

| Laag | Test | Gemeten | Opmerking |
|---|---|---|---|
| eenheid | `snit-*` tijdsbudget tekenaar | 4,04 tot 4,56 ms (budget 4) in de laag, groen alleen | wisselt per run en per snit; personage bevroren |
| server | `auth.test.js` | 32 s alleen, grens 30 s | elke run rood op tijd zolang de grens 30 s is; groen met ruimere grens |
| speel | `schil-kern` kloktik | 1 van 5 runs een tik zonder zichtbare verandering | vermoedelijk een tik die net voor de seconde valt of een klokcorrectie van de server; niet gevonden |

## Stand 13 december, 07:35 (groepseigenaar, volledige `npm test` op een rustige machine, 3355 s)

| Laag | Uitslag |
|---|---|
| eenheid | groen |
| server | groen |
| verhaal | groen |
| speel | rood op één test: `casino/stats.test.js` las een detailregel voordat die er stond (fout in de test). Hersteld en daarna los drie keer groen; nog niet in een volledige run bevestigd. |
| speel-mg | groen |
| visueel | groen |

De wisselvallige tests uit de run van H2 (dealen contant tekort, draak bonus kopen, kraslot krassen, de eerste minigamebestanden) kwamen in deze run niet terug.
