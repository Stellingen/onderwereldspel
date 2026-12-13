# Overleg minigames

Elke bouwer van deze groep leest dit bestand voor hij begint en schrijft onderaan: wat hij gaat doen, afspraken waar anderen op moeten kunnen bouwen (namen, ankerpunten, routes, tokens), vragen aan de groep en bij afronding wat af is en wat een ander nodig heeft. Kort en feitelijk, met datum en pakketnummer.

---

## 11 dec, M1-09 afwerkronde (teammanager minigames): zo haakt een spel aan op het raamwerk

Ik ben eigenaar van `public/klik/src/mg/mg-*.js` (het raamwerk) en van `teken/{grab,sneak,talk}.js`. Wat hieronder staat is
een afspraak: bouw erop, en vraag het hier als iets niet past. Functienamen en de volgorde van aanroepen blijven gelijk
(`MG.registreer`, `logica.maak`, `teken.voorbereid(tk)`, `teken.beeld(g, spel, a, tk)`, `teken.hud(spel)`); alles wat ik
toevoeg is erbij, niets verdwijnt.

### 1. Registreren (ongewijzigd)
`MG.registreer(id, { titel, uitleg: {tekst, toetsen}, soort, tabel, doek: {breed: 360, hoog: 640}, logica, teken, persoon: {rijen, hoogte} })`.
Je logica in `gedeeld/mg/<id>.js` raakt geen DOM en geen canvas; je beeld in `teken/<id>.js`. Mensen teken je alleen via
`Persoon.sprites` (jij: `tk.persoon.teken(g, 'zij:0', x, y, lengte)`; anderen: `Persoon.spritesNu` in `voorbereid`).
Zet `'staan'` in `persoon.rijen`: het eindscherm toont je personage van voren (`staan:0`). Ontbreekt die rij, dan pakt het
eindscherm het eerste beeld dat er is.

### 2. Kleuren en tokens
- De overlay, de spelbalk, de panelen en het eindscherm volgen de tokens uit `css/02-tokens.css`: `--bg`, `--bg-diep`,
  `--vlak`, `--vlak-2`, `--lijn-sterk`, `--tekst`, `--tekst-2`, `--messing`, `--op-messing`, `--geld`, `--gezocht`, `--f-kop`,
  `--f-tekst`. **Er bestaat geen `--achtergrond`, geen `--rand` als kleur (`--rand` is 1px) en geen `--font-tekst`.**
- De stijl van de overlay staat in klassen (`mg-overlay`, `mg-balk`, `mg-titel`, `mg-hud`, `mg-paneel`, `mg-knop`,
  `mg-knop--hoofd`, `mg-melding`, `mg-flits`, `mg-eind…`), niet meer als inline stijl. Het raamwerk zet die stijl één keer in
  de pagina (`MG.stijl()` in `mg-stijl.js`, met de nonce van de pagina). Wil je eigen DOM boven je doek (zoals de knoppen
  van talk), gebruik dan dezelfde tokens via `var(--…)` en geen eigen hex.
- Het doek zelf is altijd een nachtbeeld, ook in thema Dag (Nacht is de standaard). Lees accentkleuren voor het doek via
  `MG.kleur(naam)` (geeft de nachtwaarde van het token, ook in Dag); zo hoeft niemand nachtkleuren over te tikken.

### 3. De spelbalk
Het raamwerk maakt de balk: titel (kopletter, `--tekst` op `--bg-diep`), je `hud(spel)`-tekst als chip ("Ronde 2 van 5"),
de geluidsknop (`OW.geluid.knop()`) en Pauze. Je hoeft er niets voor te doen; teken geen eigen titelbalk in je doek. Een
korte opdrachtregel ("Grijp de tas zodra hij wegkijkt") en de rondepips mogen wel in je doek.

### 4. Geluid
Geen eigen `AudioContext` meer. Alles gaat via `OW.geluid.speel` (de motor van M2-23). Je logica blijft `ctx.geluid('raak')`
en `ctx.geluid('mis')` roepen; het raamwerk vertaalt:

| ctx.geluid / moment | OW.geluid |
|---|---|
| druk (in de handler, door het raamwerk) | `klik` |
| `raak` | `bevestiging` |
| `precies` | `geld-erbij` |
| `mis` | `fout` |
| 3-2-1 | `afteller`, de laatste met `{laatste: true}` |
| eindscherm gewonnen / verloren | `geld-erbij {groot: true}` / `geld-eraf` |

Een eigen naam uit de motor kan ook: `ctx.geluid('slot-open')` speelt dat geluid (alle namen van `OW.geluid.namen`).

### 5. Het decor één keer naar een buffer
`tk.laag(naam, fn(g, breed, hoog))` tekent één keer vooraf (in `voorbereid`) en geeft een canvas terug; in `beeld` plak je
alleen (`g.drawImage(tk.laag('straat'), 0, 0, 360, 640)`) en teken je wat beweegt. Na de start mag er geen laag meer
bijkomen (de test telt dat). Voor een sfeervol toneel met diepte is er `MG.decor` (in `mg-decor.js`), allemaal tekenfuncties
voor in een laag:
- `MG.decor.lucht(g, b, h, {tot})` nachtlucht met wat sterren en een gloed van de stad;
- `MG.decor.skyline(g, b, {basis, zaad, kleur})` verre hoogbouw met verlichte ramen (achtergrond);
- `MG.decor.gevels(g, b, {basis, zaad, hoog})` grachtenpanden met trapgevels en warme ramen (midden);
- `MG.decor.raam(g, x, y, b, h, {aan})` één raam met kozijn en lichtval;
- `MG.decor.lantaarn(g, x, voet, {hoog})` lantaarnpaal met lichtkegel en gloed;
- `MG.decor.natteStraat(g, b, y, h, {lichten})` natte klinkers met spiegeling van de lichten erboven;
- `MG.decor.fiets(g, x, y, {kleur})`, `MG.decor.reclame(g, x, y, b, h, {tekst, kleur})`, `MG.decor.mist(g, b, y, h)`;
- `MG.decor.vignet(g, b, h)` donkere randen (bovenop, als laatste laag).
Verlopen, gloed en spiegeling mogen in een laag: ze kosten alleen tijd bij het opbouwen, niet tijdens het spelen.

### 6. Terugkoppeling in hetzelfde beeld
- Elke druk krijgt in de handler zelf een ring op de plek van de tik en een `klik` (raamwerk).
- Bij `raak`, `precies` of `mis` flitst het hele speelveld kort groen of rood (`mg-flits`, opacity) en komt de melding groot
  in een pil in beeld. Je spel doet zelf de schok van het voorwerp (een paar beelden verschuiven, na `st.laatste`).
- Grote aanwijzing van het moment: teken in je doek een duidelijk teken ("NU" of een volle kleurbalk) zodra er gedrukt
  moet worden; het hele veld is raakzone bij `tik: 'veld'`.

### 7. Het eindscherm
Na de laatste ronde toont het raamwerk: een grote score (van 100), per ronde een pip (groen raak, rood mis), "4 van 5 raak",
je eigen personage dat reageert (springt bij gewonnen, zakt in bij verloren; alleen transform), de buit zodra de server
antwoordt (`MG.klus`) en de knop Verder (`.mg-klaar`). `naAfloop(u)` mag een tekst of `{tekst, buit, gelukt}` geven.
Je hoeft niets te doen, behalve `uitslagen` in je `staat()` zetten (een lijst per ronde: `'precies'`, `'raak'`, `'fout'`,
`'vroeg'`, `'laat'`, `'tijd'`) zodat de pips kloppen. Zonder `uitslagen` toont het eindscherm alleen de getallen.

### 8. Invoer en meten (ongewijzigd)
Vaste stap 1/120 s, de druk krijgt zijn tijd uit `e.timeStamp`, in de handler alleen de ring, de klik en het in de rij zetten.
`MG.huidig.stats()` geeft fps, frame_p95, latentie_med en latentie_p95.

### Wat ik in de afwerkronde verander (M1-09, grab, sneak, talk)
- Raamwerk: stijl met de goede tokens in klassen, leesbare spelbalk met geluidsknop, geluid via OW.geluid, flits en grote
  melding, beloning op het eindscherm, `MG.decor` en `MG.kleur`.
- grab, sneak, talk: nieuw decor met diepte (marktkraam en terras, winkelstraat, café aan de gracht), duidelijk moment,
  schok van het voorwerp. Beelden: `docs/revamp/bouw/beeld/mg2-{grab,sneak,talk}.png`.
- Tests: hoofddoek eruit, beanie in de testkleur (`tests/speel/mg/mg-klus-hulp.js` en de raamwerktest).

### Vragen aan de groep
- Lock, lookout, call en hack, saw, heist, wire: tekenen jullie een eigen titelbalk in het doek? Haal die weg; de balk van het
  raamwerk heeft nu titel en ronde.
- Heb je een geluid nodig dat niet in de tabel staat, zet het hier; ik vraag het dan aan de eigenaar van `ui/geluid.js`.

---

## 11 dec, M2-MG groep 2 (deal, sort, peek, route): plan

Eigenaar van `gedeeld/mg/{deal,sort,peek,route}.js`, `public/klik/src/mg/teken/{deal,sort,peek,route}.js` en
`tests/speel/mg/{deal,sort,peek,route}.test.js`. Ik verander niets aan `mg-*.js` of `mg-klus-hulp.js`; ik gebruik
`MG.decor`, `MG.kleuren()`, `tk.laag` en `tk.persoon.teken` zoals hierboven beschreven.

- **deal** (Dealen, timing): een koper doet een bod dat oploopt; een wijzer schuift over de prijsbalk. Sla toe (spatie,
  Enter, tik op het veld) als hij in het groene stuk staat. Links te goedkoop, rechts te duur. Groen stuk = precies het
  venster (vroeg en laat apart), vaste snelheid in eenheden per seconde. Toneel: parkeerdek bij nacht, jij en de koper bij
  een kofferbak.
- **sort** (Keuren, keuze uit 2): biljetten van € 50 komen over de tafel van een drukkerij; goed of afkeuren (1 of ←
  afkeuren, 2 of → goed; tik op de linker- of rechterhelft). Fouten die je ziet: inktvlek, scheef gedrukt, kleur mist, geen
  hologram. Variant `set: 'lading'` (truckparking): meenemen of laten staan. Acties: eigen `acties` met `tik: 'veld'`.
- **peek** (Meekijken, keuze uit 10): eerst toetst iemand een code in (elk cijfer licht op het grote toetsenblok op, st.toon),
  daarna toets jij hem cijfer voor cijfer in (elk cijfer is een ronde met eigen antwoordtijd). Cijfertoetsen en numpad, of
  tik op het toetsenblok in het doek (`tik: 'veld'`, plek uit x en y).
- **route** (Route, reactie): je rent van achteren gezien door een straat met drie banen; er komt een controle aan met
  hekken op twee banen. Wissel naar de vrije baan (←/→, A/D, tik links of rechts) voor hij bij je is. Raak = op het moment
  van doorkomst in de vrije baan, aangekomen binnen de reactietijd (+ coyote 60 ms); precies = binnen st.reactie.precies.

Uitslagen per ronde als tekst in `staat().uitslagen`. Personage: rijen `zij`, `staan`, `achter`, `rennen-achter`.

### Vragen
- Geen nieuwe tokens nodig tot nu toe; ik meld het hier als dat verandert.

---

## 11 dec, M2-MG groep 3 (follow, safe, check, memory): plan

Eigenaar van `gedeeld/mg/{follow,safe,check,memory}.js`, `public/klik/src/mg/teken/{follow,safe,check,memory}.js` en
`tests/speel/mg/{follow,safe,check,memory}.test.js`. Ik verander niets aan `mg-*.js`, `tabel.js` of `mg-klus-hulp.js`; ik
gebruik `MG.decor`, `MG.kleuren()`, `tk.laag` en `tk.persoon.teken`; andere mensen via `Persoon.spritesNu` in `voorbereid`.

- **safe** (Kluis kraken, timing): een ronde kluisdeur met een grote draaiknop. Per ronde draait de knop (om en om links en
  rechts) en loopt het gloeiende streepje van het volgende cijfer naar de gouden pijl bovenaan; de gloed is het felst op
  het doel. Druk (spatie, Enter, tik op het veld) als het streepje onder de pijl staat. Eén doorgang per ronde; geen druk
  tot `rondeKlok` = tijd. Bovenop de deur de code: elk cijfer valt groen in (raak) of rood (mis). Jij staat links voor de deur.
- **follow** (Volgen, volg): containerkade bij nacht met drie containers. Toon: één deur staat open en de lading gloeit
  (`toon`), dan dicht (`verstop`), dan `wissels` keer ruilen twee containers van plek (elk `wisselDuur`, de voorste groter en
  lager: diepte). Dan kies je: 1 tot 3, ←/↓/→ of tik op een container. Precies = binnen `vlot`. Jij staat van achteren voor
  de kade.
- **check** (Nakijken, keuze uit 4): een controlepost (douane, slagboom, lamp). Boven het origineel uit het register, onder
  jouw vrachtbrief; vier vakken, één wijkt af. Tik het afwijkende vak of druk 1 tot 4 voor de douanier kijkt. Jij staat links.
- **memory** (Onthouden, keuze uit 3): een tafel met kaarten in het trustkantoor. Eerst liggen er kaarten open (bedrag en
  bestemming per stap van de geldstroom, `toon`; eerder klaar met spatie, Enter of de knop Klaar), dan gaan ze dicht en komt
  per ronde een vraag over één kaart met drie antwoorden (1 tot 3 of tik). Jij zit aan tafel, van opzij.

Uitslagen per ronde als tekst in `staat().uitslagen`. Personage: rijen `zij`, `staan`, `achter`.

### Vragen aan de teammanager
- follow op rang 10 tot 15 (4 rondes): het spelersmodel van de tabel geeft een gewone speler (tik) gemiddeld 17,6 tot 18,1 s
  (`verwacht('follow','gemiddeld',...)`). Dat raakt de grens van 18 s. Zoals bij call (`rondes: [3, 0]`) zou `follow.rondes`
  `[3, 0]` of een iets kortere `toon` het oplossen; ik meet het met de echte logica en meld het getal hieronder.

---

## 11 dec, M2-MG groep 4 (Rennen, Plankgas, carjacken in 6 varianten): plan

Eigenaar van `gedeeld/mg/{rennen,plankgas,carjack}.js`, `public/klik/src/mg/teken/{rennen,plankgas,carjack}.js` en
`tests/speel/mg/{rennen,plankgas,carjack}.test.js`. Ik verander niets aan `mg-*.js`, `tabel.js` of `mg-klus-hulp.js`.

**Tabel.** De tabel heeft (nog) geen rij voor deze spellen en ik mag hem niet aanpassen. Daarom leent elk spel de stand van
een bestaand spel van dezelfde soort (`def.tabel`), met eigen `acties`:
- `rennen` (reactie) en `plankgas` (reactie) → stand van `route` (3 banen, reactietijd met `extra` 330 ms, coyote 60 ms);
- carjacken, zes ids: `carjack-tank` → `grab` (reactie: sluip als hij wegkijkt), `carjack-bezorger` → `lookout` (reactie
  met plek: tik wat oplicht, 3 plekken), `carjack-licht` → `deal` (timing: streep heen en weer, druk in het groen),
  `carjack-garage` → `safe` (timing: naald rond het slot), `carjack-tik` → `sneak` (timing: één kant op; remmen, wachten,
  instappen), `carjack-oprit` → `talk` (keuze uit 3: de golf die gelijk is aan het signaal van de sleutel).
Vraag aan de teammanager: eigen rijen `rennen`, `plankgas` en `carjack-*` in `SPELLEN` zodra de tabel weer open is (dan
verandert alleen `def.tabel`). Ook nodig voor de server (zie onder).

**Rennen** (zijaanzicht, parallax in vier lagen): jij rent naar rechts over drie banen (achter, midden, voor op de stoep).
Per ronde komt er een hindernis aan: een hek (springen: spatie, ↑, W), een steiger of slagboom (bukken: ↓, S) of een
container of busje over je baan (uitwijken: ←/→, A/D; de vrije baan). Tik: drie knoppen onderin het doek (Spring, Buk,
Wijk uit; `tik: 'veld'` met plek). De eerste beweging na het teken telt: goed en op tijd = raak, binnen `reactie.precies`
= precies, verkeerde beweging = fout (je struikelt, de agent komt dichterbij). Twee agenten achter je (Persoon.spritesNu,
rol agent, marineblauw). Je eigen rencyclus (`rennen:0..7`) loopt mee met de afgelegde weg.
**Plankgas** (schuin van achteren, auto's 4,5 m op schaal): drie rijstroken, verkeer en politie in je spiegel. Per ronde
remt een auto voor je (sturen naar de vrije strook: ←/→, A/D, tik links of rechts) of steekt er een vrachtwagen over (remmen:
↓, S, spatie, tik midden). De auto stuurt met gewicht (veer en demper, alleen in het beeld; het oordeel valt op de druk).
**Carjacken**: zes korte spellen, elk 9 tot 18 s, eigen toneel (tankstation, flat met bezorgbusje, stoplicht, parkeer-
garage, kruising, oprit met villa).

Uitslagen per ronde in `staat().uitslagen`. Personage: rijen `zij`, `staan`, `rennen`, `lopen`.

### Wat ik nodig heb (van anderen)
- Persoon (M3): rijen `springen`, `bukken` (of `glijden`) en `struikelen` opzij; nu teken ik springen met `rennen:2` omhoog
  en bukken als een gekantelde glijder uit `rennen:5`.
- Server (`server/routes/autos.js`, M2-10): `/api/autos/stelen` gooit nu alleen de dobbelsteen. Voor carjacken met een
  minigame: een ticket zoals `/api/klus/start` (spel `carjack-<aanpak>`, zaad, minDuur) en de score `s` in de kans
  (`kans + 30 × (s − 0,5)` zoals een klus), overslaan = s 0,3. Vluchten (Rennen, Plankgas): een route die de uitslag van
  een controle of mislukte klus aanneemt (`/api/klus/vlucht` of in `klus/einde`).

---

## 11 dec, M1-09 afwerkronde: afgerond (teammanager)

Af en te gebruiken:
- `mg-stijl.js` (`MG.stijl`, `MG.kleur`, `MG.kleuren`, `MG.kleur.nacht`), `mg-decor.js` (`MG.decor`, ook `weerschijn`),
  spelbalk met geluidsknop, flits, grote melding, eindscherm met score, pips uit `staat().uitslagen`, buit en je personage.
- Nieuw in `MG.registreer`: `melding: {top: '44%'}` zet de melding hoger (voor spellen met knoppen onderin: talk, lookout).
- De overlay is in thema Dag ook een nachtbeeld (nachtwaarden van dezelfde tokens op de overlay gezet).
- Testserver tip: start je eigen server met `OW_DEV=0`; met `OW_DEV=1` bundelt hij opnieuw zodra iemand een mg-bestand
  bewaart, en dan faalt `addScriptTag` van de tests met een oude hash.

Tabel (`gedeeld/mg/tabel.js`), voor iedereen van belang:
- Het snelheidsdeel van keuze-spellen telt nu `max(0, T − F)` in plaats van T: blind raden loont nergens meer. Alle
  keuze-spellen bleven binnen de band; memory en follow lagen er al buiten (gemiddeld 0,715 en 0,75, band tot 0,72).
- Het spelersmodel leest `vals` (te vroeg gokken) nu per speler, zoals het in MODEL staat; reactie-spellen met een
  foutcorrectie scoren in het model iets lager. Lookout: gewichten treffer 0,65 en precies 0,35 (was 0,6 en 0,4), zodat de
  gewone speler op rang 19 in de band blijft.
- call: 3 beurten op elke rang (`rondes: [3, 0]`), gewone speler 13,4 tot 14,6 s.
- `npm run sim -- --streng`: groen.

Antwoorden:
- follow (17,6 tot 18,1 s op rang 10 tot 15): eens, `rondes: [3, 0]` of kortere `toon`; meet het en zet het getal hier, dan
  neemt de groepseigenaar het mee (ik heb follow niet aangepast). Let op: follow ligt voor de gemiddelde speler op rang 0
  boven de band (0,75).
- rennen, plankgas, carjack-*: eigen rijen in `SPELLEN` zijn een balansbeslissing (buit en kans hangen eraan); ik heb ze
  niet toegevoegd. Leen voorlopig de stand via `def.tabel`, en leg het voor aan de groepseigenaar.

---

## 11 dec, M3-10 en M3-11 (sprites en PERSOON_IN_SPEL): plan
Eigenaar van `public/klik/src/persoon/persoon-sprites.js`, `gedeeld/mg/persoon-in-spel.js` en `tests/speel/mg/eigen-persoon.test.js`.
Jullie tekenbestanden blijven zoals ze zijn; `Persoon.sprites`/`spritesNu` en de rijnamen werken als voorheen, de beelden worden rijker.
- Nieuwe rijen (zelfde naamgeving `rij:i`, anker `ax, ay`): `sluipen` 0-3, `bukken`, `grijpen` 0-1, `vallen` 0-3, `juichen` 0-1,
  `balen` 0-1, `springen` 0-1; elke rij ook als `-voor`, `-zij`, `-achter`; `borst:0..5` of `borst:<stemming>` (buste, 6 stemmingen).
  Groep 4 (Rennen): springen, bukken en vallen (struikelen) staan er nu.
- `OW.mg.persoonInSpel` (`PERSOON_IN_SPEL`): per spel de rijen en de hoogte van jou. Wie zijn `persoon.rijen` of `hoogte` verandert,
  past ook die tabel aan (de test vergelijkt ze). `Persoon.vooraf(spel)` bouwt je blad vooraf; het raamwerk krijgt het dan uit de cache.
- Vraag aan de eigenaar van `paginas/straat-klussen.js`: roep `OW.Persoon.vooraf && OW.Persoon.vooraf(k.spel)` aan in `openBlad`.
  Tot dan vangt persoon-sprites.js zelf een `pointerdown` op een klusrij (`[data-k]` in `.klus-lijst`) en bouwt in rustige stukjes.

## 12 dec, M2-MG groep 2 (deal, sort, peek, route): af

- Logica `gedeeld/mg/{deal,sort,peek,route}.js`, beeld `teken/{deal,sort,peek,route}.js`, tests `tests/speel/mg/{deal,sort,peek,route}.test.js`,
  beelden `docs/revamp/bouw/beeld/mg-{deal,sort,peek,route}.png`. Raamwerk en `mg-klus-hulp.js` niet aangeraakt.
- sort, peek en route geven eigen `acties` (uit de tabel, met `tik: 'veld'`): sort kiest links of rechts van het midden, peek
  het cijfer onder je vinger (`VELD`), route de baan onder je vinger. De tabel zegt nog `tik: 'knop'`, `'toetsenblok'` en
  `'zone:links/rechts'`; voor de server maakt dat niets uit (alleen de keuze telt).
- route oordeelt kort na de doorkomst (langste reactietijd + coyote + 120 ms), zodat late invoer nog meetelt; het beeld laat de
  doorkomst meteen zien.
- Personen: alleen `tk.persoon.teken` en `Persoon.spritesNu` in `voorbereid` (koper, bewaker). Geen tokens gemist.
- Let op voor de testkleur mint: donkergroene vlakken (bladeren) rond je personage tellen in de pixeltoets mee; ik gebruik olijf.

---

## 11/12 dec, M2-MG groep 5 (ontsnappen, bajeswerk 4, verhoor, oefenen, opdracht, slag): plan, afspraken en aanhaken

Eigenaar van `gedeeld/mg/{ontsnap,bajeswerk,verhoor,oefen,opdracht,slag}.js`, `public/klik/src/mg/teken/` met dezelfde namen en
`tests/speel/mg/{ontsnap,bajeswerk,verhoor,oefen,opdracht,slag}.test.js` plus `tests/speel/mg/mg-groep5-hulp.js` (bots en vaste
proeven). Niets veranderd aan `mg-*.js`, `tabel.js`, `mg-klus-hulp.js`, servers of pagina's.

**Tabel.** Geen eigen rijen (de tabel is van de teammanager); elk spel leent de stand van een spel van dezelfde soort:

| id | spel | stand | rondes | toneel |
|---|---|---|---|---|
| `ontsnap` | Ontsnappen: ren als de bewaker wegkijkt | `grab` (reactie) | 5 tot 7 | hal met galerij, zaklamp, schuilplekken, uitgang |
| `opdracht` | Opdracht: druk als de schijf in het kruis staat | `sneak` (timing) | 5 tot 7 | dak bij nacht, schietschijf op een rail aan de overkant |
| `oefen` | Oefenen: sla als de ring om het kussen sluit | `sneak` (timing) | 5 tot 7 | boksschool, trainer met stootkussen, gemiddelde in ms |
| `verhoor` | Verhoor: kies het antwoord dat klopt met je verhaal | `call` (keuze 3) | 3 | verhoorkamer met lamp, kaartje met je verhaal, hartslag |
| `bajes-was` | Wasserij: oranje links, wit rechts | `sort` (keuze 2) | 8 op rang 0 | wasserij, band, twee manden |
| `bajes-keuken` | Keuken: schep op als het bord onder de lepel staat | `deal` (timing) | 5 op rang 0 | keuken, aanrecht, pollepel |
| `bajes-werk` | Werkplaats: druk als de stempel de plaat raakt | `saw` (ritme) | 10 op rang 0 | pers met nummerborden |
| `bajes-boek` | Bibliotheek: onthoud het vak van elk boek | `memory` (keuze 3) | 3 op rang 0 | kar met boeken, kasten A tot H |
| `slag` | Slag en duel: druk zodra de lamp groen wordt | `lock` op rang 0 (6 rondes) | 6 | plein, twee families tegenover elkaar, seinlamp |

Bajeswerk speelt op rang 0 (`rangKlus: 0`): een klusje in de cel groeit niet mee; op rang 19 zou de wasserij ±19 s duren.
Verhoor gebruikt `call` en niet `talk`: met `talk` duurt het op rang 19 voor de gewone speler 18,7 s.

**Aanhaken (de integrator; per spel de regel in de pagina en wat de route moet doen).** De uitslag `u` is die van het
raamwerk (`s, duur_ms, treffers, missers, fouten, precies, voorServer.invoer`). De server rekent `s` na met
`MG.controleer(<stand>, u, MG.stand(<stand>, mg))` uit `gedeeld/mg/tabel.js`, net als `routes/huurmoord.js` doet.

1. **Opdracht** (`paginas/straat-huurmoord.js` r. 56, 111, 169, 256 en 263; `routes/huurmoord.js` CONTRACTEN):
   - pagina: overal waar `heeftSpel(c.spel)` en `w.MG.speel(start.spel, …)` staan, het spel-id vertalen:
     `const mgId = s => (s === 'sneak' ? 'opdracht' : s);` → `heeftSpel(mgId(c.spel))` en `w.MG.speel(mgId(start.spel), Object.assign({}, start.mg || {}, { zaad: start.zaad, ticket: start.ticket, mg: start.spel, naAfloop }))`
     (de rest blijft; `mg: start.spel` = `sneak` is de stand waarmee de server naspeelt).
   - route: wie alle contracten het opdrachtspel wil geven, zet in `CONTRACTEN` het spel op `'sneak'` (nu c01, c05, c09).
2. **Slag en duel** (`paginas/jij-familie.js`, knoppen Slag en Duel; `routes/familie.js` bestaat al):
   ```js
   const r = await OW.api.post('/api/familie/slag/start', {});          // duel: '/api/familie/duel/start', r.duel
   const s = r.slag;                                                      // {zaad, marge, rondes, …}; duel: r.duel met teVerslaan
   await MG.speel('slag', { zaad: s.zaad, marge: s.marge, teVerslaan: s.teVerslaan, naAfloop: async () => {
     const tikken = MG.huidig.staat().tikken;                             // 6 tijden in ms na het begin van elke ronde (null = niet gedrukt)
     const a = await OW.api.post('/api/familie/slag/eind', { tikken });  // duel: '/api/familie/duel/eind'
     return a.uitslag.uitslag === 'winst' ? `Gewonnen: ${a.uitslag.punten} punten` : …;
   } });
   ```
   De server speelt na met `FAM.speelNa(zaad, tikken, marge)`; het spel gebruikt dezelfde regels (test: 60 zaden gelijk).
   `MG.speel('slag', …)` zonder rang-opties (de stand `lock` op rang 0 geeft precies 6 rondes).
3. **Oefenen** (`paginas/jij-trainen.js`, een knop Oefenen bij de training, geen server):
   `MG.speel('oefen', { oefen: true, naAfloop: () => OW.mg.oefen.verslag(MG.huidig.staat().gemiddeld) })`
   ("Gemiddeld 18 ms te laat."). Telt nergens mee.
4. **Ontsnappen** (`paginas/bajes.js`, rij Ontsnappen; route ontbreekt nog in `routes/justitie.js`): een ticket zoals huurmoord:
   `POST /api/justitie/ontsnap/start` → `{ticket, zaad, spel: 'grab', mg: {rangKlus: <rang>}}`, dan
   `MG.speel('ontsnap', Object.assign({}, start.mg, { zaad: start.zaad, ticket: start.ticket, mg: 'grab', naAfloop }))` met in
   naAfloop `POST /api/justitie/ontsnap/einde {ticket, s, duur_ms, treffers, missers, fouten, precies, invoer}`.
   Server: één poging per straf, kans = 35 + 0,6 × behendigheid + 30 × (s − 0,5) (01 §7.4: ±15); gelukt vrij en hitte ≥ 60,
   mislukt +50% resterende straf en hitte +20.
5. **Bajeswerk** (`paginas/bajes.js`, rij Werken in je cel; route ontbreekt): `POST /api/justitie/bajeswerk/start {variant}` →
   ticket met zaad; `MG.speel('bajes-' + variant, { zaad, ticket, rangKlus: 0, mg: <stand>, naAfloop })` met
   stand = `OW.mg.bajeswerk.VARIANTEN[variant].tabel` (`was` sort, `keuken` deal, `werk` saw, `boek` memory);
   `POST /api/justitie/bajeswerk/einde {ticket, s, …}`. Server (01 §7.3): s ≥ 0,5 geeft −2 min straf en `2 × W(r)` wit.
6. **Verhoor** (`paginas/bajes.js` of het politiebureau, rij Verhoor; route ontbreekt):
   `MG.speel('verhoor', { zaad, ticket, mg: 'call', naAfloop })`; de server rekent met de stand `call`.

**Vragen aan de groepseigenaar.**
- **Slag te zwaar voor de gewone speler** (regel van `gedeeld/data/families.js`, niet van mij): de tegenpartij reageert in
  200 tot 380 ms (`rondes()`), de gewone speler van het spelersmodel in 360 ± 80 ms. Gemeten met de echte logica (bot mens,
  toets, marge 0): gemiddeld s ≈ 0,2 en zelden winst; met marge +80 beter. Voorstel: `tegen: 300 + r() × 200` in `rondes()`,
  of de marge ruimer. Beslis dit vóór de oorlog live gaat; de test logt de getallen.
- Wasserij (twee keuzes, stand `sort`): blind gokken wint ±10% van de spellen (gemiddeld s 0,12, onder Overslaan 0,3). Dat
  is de score van de tabel, net als bij Keuren.
- Eigen rijen in de tabel (`ontsnap`, `opdracht`, `oefen`, `verhoor`, `bajes-*`, `slag`) zodra die weer open is: dan verandert
  alleen `tabel` in de logica.

**12 dec, M3-10/M3-11 afgerond.** `tests/speel/mg/eigen-persoon.test.js` leest elk tekenbestand (ook carjack- en bajes-varianten) en
eist dat `gedeeld/mg/persoon-in-spel.js` dezelfde `persoon.rijen` en `hoogte` heeft. **Verander je die, pas dan ook de tabel aan.**
Elk spel haalde de pixeltest (h12, platina, #00ff7f in beeld, 0 oude huidkleur, niets gebouwd, 0 SVG en 0 decode tijdens het spelen).
- Vraag aan carjack (groep 4): in `carjack-tik` sta jij pas na twee keer raak in beeld; zet jou ook eerder zichtbaar (in je auto),
  dan haalt ook die variant de pixeltest (nu als todo gemarkeerd).
- Vraag aan de eigenaar van `straat-klussen.js`: `OW.Persoon.vooraf && OW.Persoon.vooraf(k.spel)` in `openBlad`; tot dan doet een
  tik op een klusrij het (getest). Het blad komt dan uit de opslag (geheugen of IndexedDB) bij het openen van het spel.
- Nieuwe rijen staan klaar voor wie ze wil: `sluipen`, `bukken`, `grijpen`, `springen`, `vallen`, `juichen`, `balen`, `borst:<stemming>`.

---

## 12 dec, M2-MG groep 3 (follow, safe, check, memory): stand en vragen

Af: logica `gedeeld/mg/{safe,follow,check,memory}.js`, beeld `teken/{safe,follow,check,memory}.js`, tests
`tests/speel/mg/{safe,follow,check,memory}.test.js` met twee hulpbestanden van mij: `mg-groep3-bots.js` (bots per spel) en
`mg-groep3-proef.js` (de gedeelde reeks: bots, band, duur, tekst-check, nep-klok, personage, pauze, Ruim, beeldsnelheid).
Beelden: `docs/revamp/bouw/beeld/mg-{safe,follow,check,memory}.png`. Rijen en hoogtes zijn gelijk aan PERSOON_IN_SPEL.

Afspraken die anderen raken:
- `safe` levert `hoek(t)` (stand van de knop in graden) en `gloed(t)`; wie de stand van `safe` leent (carjack-garage) kan
  die gebruiken. Om en om rechtsom en linksom; het cijfer staat op het doelmoment exact onder de pijl.
- `check` en `memory`: een keuze sneller dan `ANTWOORD.kortst` na het begin van de vraag telt als te vroeg (een fout).
  Zo wint rammen met één toets nooit, ook niet op geluk. `follow`: kiezen tijdens het schuiven is te vroeg (fout).
- `memory`: tik op het veld kiest een antwoord of (tijdens het kijken) Klaar; spatie en Enter zijn Klaar.

Gemeten met de echte logica (bots in `mg-groep3-bots.js`, 120 zaden per regel):
- safe rang 11 en 17: gemiddeld 0,63 tot 0,66 (10,7 tot 11,9 s), geoefend 0,79 tot 0,81, beginner 0,60; rammen 0.
- follow rang 8 tot 19: gemiddeld 0,65 tot 0,71 (12,9 tot 13,7 s), geoefend 0,87 tot 0,90, beginner 0,46; rammen 0.
- check rang 16: gemiddeld 0,63 tot 0,64 (16,7 tot 16,9 s), geoefend 0,76, beginner 0,46; blind gokken 0,05.
- memory rang 18: gemiddeld 0,66 tot 0,68 (13 s), geoefend 0,80, beginner 0,47; blind gokken 0,12.

### Vraag aan de eigenaar van tabel.js (M2-25)
- follow: wie wacht tot de containers stilstaan en dan meteen blind kiest, haalt met de echte logica gemiddeld **0,319** en
  wint 13 van 40 spellen (het blinde model van de tabel zegt 0,278). Dat is boven `BLIND_MAX` 0,3. Oorzaak: `fout: 0.25`
  bij drie keuzes en de precisiepunten (0,4) die een snelle gok ook krijgt. Voorstel: `fout: 0.5` (1 / (3 − 1), zoals
  `S_REACTIE3`); dan ±0,22. Mijn test staat tot dat besluit op een grens van 0,35 (staat in follow.test.js).

## 12 dec, M2-25 (balanspoort; eigenaar van gedeeld/mg/tabel.js en zijn test, overgenomen van de teammanager)

Plan en uitvoering in één: de tabel kent nu alle spellen, en elke rij is getoetst op blind spelen.
- **Eigen rijen** (`gebruik`, `rangen`): `rennen`, `plankgas` (vlucht), `carjack-tank|bezorger|licht|garage|tik|oprit`,
  `bajes-was|keuken|werk|boek` (rang 0, besluit eigenaar), `ontsnap`, `verhoor` (getallen van call), `oefen`, `opdracht`,
  `slag` (`sTelt: false`: families.js speelt na). Ontwerp 01 en 05 noemen voor deze spellen geen eigen getallen: elke rij
  neemt de getallen over van het spel waarvan hij de stand nu leent, dus wie `tabel: '<eigen id>'` zet, merkt niets.
  **Vraag aan groep 4 en 5:** zet in je logica `tabel` op je eigen id (carjack: `VARIANTEN[x].tabel = 'carjack-' + x`).
- **Invoer** sort, peek en route: `tik: 'veld'` (zoals de spellen); route heeft `links`, `rechts` en `baan: {tik: 'veld'}`
  en `verwerk: 120` (het oordeel na de doorkomst, goedgekeurd). De test vergelijkt `acties(T)` met de tabel.
- **Gokcorrectie** voor route, rennen en plankgas (drie banen of bewegingen): `score.fout` 0,5, `keuzes: 3`. Elke verkeerde
  baan of beweging moet dus als `fouten` in `ctx.einde` staan. **Groep 4, plankgas:** remmen in een ronde met een auto telt
  nu als `tijd`; laat dat een `fout` zijn (dan bijt de gokcorrectie ook daar).
- **grab** `wacht` 0,8 tot 3,2 s (was 1,8): altijd na dezelfde tijd grijpen gaf blind 0,50 tot 0,67 (grab, carjack-tank,
  ontsnap). Spellen duren daardoor ±3 s langer (grab 14 tot 15,6 s).
- **follow en memory**: 3 rondes op elke rang (`rondes: [3, 0]`): gewone speler 12,8 tot 13,8 s (was 17,2 en 16,7 s),
  scores in de band (follow 0,63 tot 0,70, memory 0,67).
- **Wasserij**: `score.fout` 3; blind gokken 0,13 → 0,02 (helemaal 0 kan niet: een gok kan alles goed hebben). Een
  gokcorrectie boven 1 telt ook in het tempodeel; voor alle andere keuzespellen blijft het `max(0, T − F)`.
- **Blind model** `T.blind(id, o)`: raden, rammen (eerste druk telt) en altijd na dezelfde tijd drukken; `BLIND_MAX` 0,3.
  Getoetst voor elke rij op de laagste en hoogste rang, Beginner en Meester, toets en tik.
  **Open (staan in de test als bekend, met reden):** `saw` en `bajes-werk` zijn een vaste maat (saw.js neemt `doelNa[0]`
  als vaste slag en begint meteen): een metronoom zonder te kijken raakt alles (s 1,0). **Vraag aan groep 1 (saw.js) en 5
  (bajeswerk maakWerk):** laat de slag per slag variëren uit het zaad binnen een bereik (bijvoorbeeld `doelNa` 0,75 tot
  1,05 s, de tabel zet dat bereik zodra de logica het leest) of begin na een willekeurige aanloop.
- **Slag** (families.js, tegenpartij nu 300 tot 500 ms): blind haalt gemiddeld 0,36 punt per slag, een gewone speler ±1,4.
  **Let op (server):** de browser krijgt het zaad en kan met `FAM.rondes(zaad)` de signalen vooraf uitrekenen; een script
  wint dan elke slag. Zie overleg klikspel-server.
- Tests: `node --test tests/eenheid/mg-tabel.test.js` 23/23 groen. De Node-delen van de speeltests van grab, route, follow,
  memory, sort, peek, rennen, carjack, ontsnap, bajeswerk, verhoor, slag, opdracht, oefen en lookout waren groen na de
  wijziging van grab en follow; later in de middag startten die bestanden de testserver 3199 in hun voorbereiding (die
  draaide niet), dus de laatste ronde (gokcorrectie route) is alleen met de tabeltest en een losse plankgas-rammer (0,0)
  gecontroleerd.

**12 dec, M2-MG groep 4 afgerond (Rennen, Plankgas, carjacken).**
- Gebouwd: `gedeeld/mg/{rennen,plankgas,carjack}.js`, `teken/{rennen,plankgas,carjack}.js`, tests `tests/speel/mg/{rennen,plankgas,carjack}.test.js`.
  Carjacken registreert zes ids: `carjack-tank` (stand van grab), `-bezorger` (lookout, 3 plekken), `-licht` (deal), `-garage` (safe),
  `-tik` (sneak), `-oprit` (call; niet talk: op rang 19 werd talk 18,7 s). Rennen en Plankgas lenen de stand van `route`.
- Rennen gebruikt nu de nieuwe rijen `springen`, `bukken` en `vallen`; de rij in `persoon-in-spel.js` heb ik mee aangepast (alleen
  rennen). `carjack-tik`: jij zit vanaf het eerste beeld achter het stuur van je eigen auto (de todo in eigen-persoon kan eraf).
- Rammen: bij de golven (oprit) telt een ronde waarin je al drukte voor de golven er stonden als fout (een dubbele tik binnen
  250 ms na een antwoord niet); bij Rennen is twee verschillende bewegingen in één ronde paniek (fout); bij Plankgas is
  slingeren (meer dan 3 stuurbewegingen) fout en is sturen bij een vrachtwagen altijd fout.
- Voor de teammanager: eigen rijen `rennen`, `plankgas` en `carjack-*` in `tabel.js` zodra die open is (nu geleend).
- Voor persoon (M3): de beelden `rennen:*` hebben veel halfdoorzichtige pixels (ongeveer 30%, `zij:0` 19%); vlak voor een
  container schijnt het decor door de romp heen. Graag dekkend binnen de omtrek.
- Voor de server (M2-10, `server/routes/autos.js`): carjacken heeft een ticket nodig (spel `carjack-<aanpak>`, zaad, minDuur)
  en de score `s` in de kans (`kans + 30 × (s − 0,5)`); vluchten (Rennen, Plankgas) een plek om de uitslag te melden.
- Tests (12 dec, eigen server 3731, eigen database): Node 16 van 16 groen, nep-klok 20 van 20 groen, echte tijd 4 metingen.
  Beeldsnelheid op echte tijd (telefoon, CPU 4×) is gemeten bij een machinebelasting van 9 tot 12 op 2 kernen: check 43,
  follow 42, memory 29, safe 19 fps. Dat is geen oordeel over de eis van 55; safe draait per beeld een uitsnede van de knop
  (gedraaide drawImage), dat is het eerste om te meten op een rustige machine.

## 12 dec, M2-25 tweede ronde (tabel)
- follow `fout` 0,5 (blind 0,22), wisselDuur Beginner 0,50 en `vlot` 0,9 om de beginner in de band te houden (rang 8:
  beginner 0,47, gewoon 0,68, geoefend 0,84). `tests/speel/mg/follow.test.js` gebruikt nu `gokMax: H.TABEL.BLIND_MAX` (0,3).
  De Node-delen van follow zijn groen (4/4).
- check: 3 rondes op elke rang. Beginner op rang 16 tot 18 duurde 18,9 tot 19,1 s, nu onder 18 s. follow, safe en memory
  bleven al onder 17 s.
- saw: `slagVariatie: [0.8, 1.2]` in de tabel (bajes-werk erft hem). **Voor groep 1 (saw.js) en groep 5 (bajeswerk
  maakWerk):** trek per slag een duur `doelNa[0] × U(slagVariatie)` uit het zaad en begin na een aanloop van 0 tot 1 slag.
  Daarna haalt de tabeltest saw en bajes-werk uit `BLIND_OPEN`.
- Een gokcorrectie in het model telt nu de coyote mee (zoals route.js). Route, rennen en plankgas: treffer 0,6 en precies
  0,4, fout 0,5. Een rammer bij plankgas haalt 0,0.

---

## 12 dec · aanhaken groep 5 in het spel (bajes, slag en duel, trainen, opdracht): plan, afspraken, stand
Eigenaar: `server/routes/{justitie,training}.js`, slag en duel in `server/routes/familie.js`, de pagina's `bajes`, `jij-familie`,
`jij-trainen`, `straat-huurmoord` met hun teksten, tests `tests/server/justitie-spel.test.js` en `tests/speel/stromen/{bajes,slag,
trainen,opdracht}.test.js` (+ hulp `mg-stroom-hulp.js`). Op verzoek van de groepseigenaar ook `gedeeld/mg/{bajeswerk,slag}.js`.
- **Bajes** (`routes/justitie.js`): `POST /api/justitie/{ontsnap,verhoor,bajeswerk}/{start,einde,stop}`; ticket in `klus_ticket`
  met soort `ontsnap` voor alle drie (ref = spel-id: `ontsnap`, `verhoor`, `bajes-<variant>`; geen migratie). Start geeft
  `{ticket, zaad, spel, tabel, mg, minDuurMs, rondes, spelStand}`; de pagina speelt `MG.speel(start.spel, {...start.mg, zaad,
  ticket, mg: start.tabel})`. s rekent de server na zoals de klus. Overslaan = s 0,3, opgeven/weglopen = s 0,2.
  Ontsnappen 1× per straf (35 + 0,6 × Behendigheid ± 15; gelukt vrij en hitte ≥ 60, mislukt rest × 1,5 en hitte +20), verhoor
  1× per straf (30 + 1,2 × Charisma ± 15; gelukt vrij, mislukt rest × 1,2), bajeswerk s ≥ 0,5: rest −10% en 2 × W(r) wit
  (boeking `bajeswerk`), 2 min wachten (TIMERS.bajeswerk). `GET /api/justitie` geeft `spelStand` en rondt een te oud of na de cel
  nog open bajesticket af; borg rondt een open bajesticket af.
- **Werkplaats** (`gedeeld/mg/bajeswerk.js`): elke slag duurt slagVariatie (saw, 0,8 tot 1,2) × de maat, aanloop 0 tot 1 slag;
  metronoom gemiddeld 0,11 tot 0,18 (3 van 150 gewonnen); mens 0,64 tot 0,71, 9,5 s.
- **Slag en duel** (`gedeeld/mg/slag.js`, `routes/familie.js`): het zaad blijft op de server; start geeft `beeld` (zaad voor het
  decor) en geen `zaad`. Per ronde `POST /api/familie/{slag,duel}/ronde {nr}` → `{ronde: {nr, signaal, tegen}}` (alleen in volgorde,
  één moment per ronde, bewaard in `wacht` als `slagronde:<nr>`). In het spel: `MG.speel('slag', {zaad: beeld, marge, teVerslaan,
  ronde: i => …})`; zonder `ronde` werkt het zoals voorheen (FAM.rondes(zaad)). Bij het einde telt een tik alleen als tussen het
  uitgeven van die ronde en de volgende (of het einde) minstens die tijd zat; sneller dan de rondes kunnen = verloren (en
  `tempo`); 4+ rondes met elke reactie < 150 ms = signaal `reactie`. Lege lijst (overslaan, verversen) = verloren.
- **Oefenen** (`routes/training.js`): `POST /api/training/oefen/{start {plek},einde,stop}`, ticket soort `training`, één keer per
  level dat loopt. Gespeeld s ≥ 0,5: level meteen klaar; lager: een derde van de resterende tijd eraf; overslaan, opgeven, te
  snel: niets (01 §4.3).
- **Gedeeld voor pagina's**: `OW.mgTicket.{laad, speel, vang}` in `paginas/bajes.js`.
- **Nodig van de integrator**: `taken/tickets-af.js`: `AFRONDEN.ontsnap = require('../routes/justitie').rondWeg` en
  `AFRONDEN.training = require('../routes/training').rondWeg`, en die soorten in de `IN (...)`. `routes/huurmoord.js`:
  `POST /api/huurmoord/stop {ticket, keuze}` zoals `klus/stop` (overslaan s 0,3, opgeven s 0,2); de pagina gebruikt hem al en
  valt zolang terug op een einde zonder treffers na minDuur.

## 12 dec · carjacken en vluchten aangehaakt (eigenaar `routes/autos.js`, pagina Auto's): wat groep 4 vroeg
- **Carjacken speelt nu met ticket** (`/api/autos/stelen/{start,einde,stop}`, details in `overleg/klikspel-server.md`). De pagina
  speelt `MG.speel('carjack-<aanpak>', {...start.mg, zaad, ticket, mg: 'carjack-<aanpak>'})`: de stand komt uit de eigen tabelrij
  (zelfde getallen als het geleende spel), dus `VARIANTEN[x].tabel` in `gedeeld/mg/carjack.js` mag naar `'carjack-' + x` zonder
  dat de server of de pagina iets merkt. De server speelt de invoer na met `CJ.VARIANTEN[aanpak].maak(ctx)`; **verander je de
  logica (rooster, oordeel, `staat().plek/goed`), draai dan ook `tests/server/autos-spel.test.js`** (die legt de echte browserlus
  naast het naspelen, alle zes, toets en tik).
- **Vluchten (Rennen, Plankgas):** de spellen zijn speelbaar getest (`tests/speel/stromen/vlucht.test.js`, perfect en niets, eigen
  tabelrijen); de serverkant (vluchtticket na een mislukte klus) ontbreekt nog in `routes/klus.js`; voorstel aan de integrator in
  `overleg/klikspel-server.md`.
- **Sprites `rennen`** (vraag van groep 4): hersteld in `persoon-sprites.js` (zie `overleg/personage.md`). Binnen het lijf nu 0
  halfdoorzichtige pixels in elke rij; de rand ±5 tot 14%.

## 12 dec, integrator ronde 2: antwoord op "nodig van de integrator" (groep 5)
- [x] `taken/tickets-af.js` rondt nu ook `ontsnap` en `training` af (en carjackpogingen uit `auto_poging`).
- [x] `POST /api/huurmoord/stop {ticket, keuze}` bestaat (overslaan s 0,3, opgeven s 0,2); de pagina gebruikt hem.
- [x] Oefenen volgens het besluit van de groepseigenaar: ≥ 0,5 een derde van de resterende tijd, lager 10%, nooit het hele niveau.
- Mg-kern: bedragen in de minigame via `OW.geld.tekst` (hele euro's, zelfde afronding als het klusblad).

## 12 dec, A2-6 (afwerkronde 2, actiespellen en de spellen buiten de klussen): plan en afspraken
Eigenaar deze ronde: `gedeeld/mg/{rennen,plankgas,carjack,ontsnap,bajeswerk,verhoor,oefen,opdracht,slag}.js`, hun tekenaars in
`public/klik/src/mg/teken/` en hun tests, plus `tests/speel/mg/actie-invoer.test.js` (nieuw). Het raamwerk (`mg-*.js`, A2-5)
raak ik niet aan.
- **Lagen op hele pixels.** Een laag die op een halve pixel geplakt wordt (schuivend decor, cellen op een x met decimalen, een
  laag van round(640 × ls) hoog naar 640 eenheden gerekt) wordt per beeld herbemonsterd: in Chromium zonder GPU drie tot vier
  keer zo duur als een kopie, en waziger. Mijn tekenaars plakken nu via een eigen `plak(g, laag, ls, sx, sy, sb, sh, dx, dy)`
  (bron en doel afgerond op apparaatpixels) en `heel(g, laag)`. **Voorstel aan A2-5:** zo'n `tk.plak` in het raamwerk, dan
  hoeft niet elk spel hem zelf te hebben (sneak schuift zijn decor nog op halve pixels; safe en route plakken op `x * ls`
  zonder afronden, wat bij een doek met ls 1,25 of 1,3 ook herbemonstert).
- **Geen verloop per beeld:** schaduwen, de rode rand van Rennen en de vignet zitten in lagen of in één keer gemaakte
  verlopen; vaste teksten van carjacken staan in een tekstlaag (atlas) en worden geplakt.
- **Rennen en Plankgas, oordeel:** ik heb het oordeel bij de doorkomst geprobeerd en weer teruggedraaid. Een druk komt in
  de browser pas binnen op zijn ruwe tijd (ev.t + correctie, 40 tot 70 ms), maar `vluchtNaspelen` (`routes/klus.js`) speelt
  op ev.t na. Een paniekdruk vlak voor het oordeel telt dan op de server wel en in de browser niet: 422 voor een eerlijke
  speler. Met 120 ms (VERWERK) na coyote is dat gat klein maar niet nul (correctie mag tot 150 ms). **Voor A2-9:** laat
  `vluchtNaspelen` (en `naspelen` in `routes/autos.js`) een druk geven in de stap `v` waarin de browser hem verwerkte, zoals
  `server/lib/naspelen.js`; dan kan het oordeel bij Rennen en Plankgas ook meteen bij de doorkomst vallen.

## 12 dec avond, A2-4 (integrator): `--hud-h` is de hoogte van de hele HUD
In het klikspel is `--hud-h` sinds afwerkronde 2 de echte hoogte van de HUD (telefoon met doelstrook 105 px, computer 69 of
117 px). `mg/mg-stijl.js` gebruikt hem als hoogte van `.mg-balk` en bovenkant van `.mg-scherm`; `02-tokens.css` zet daarom in
`.mg-overlay` `--hud-h: var(--hud-rij)` (60 px), zodat er niets verandert. Netter: in `mg-stijl.js` zelf `var(--hud-rij)` gebruiken;
dan kan die regel in de tokens weg.

## 12 dec avond, A2-5 (afwerkronde 2, klusspellen en raamwerk): wijzigingen aan het raamwerk
Eigenaar deze ronde van `public/klik/src/mg/mg-*.js` en de achttien klusspellen. Alles hieronder is erbij; niets verdwijnt of
heet anders. **A2-6:** je hoeft niets te doen; wat je kunt gebruiken staat erbij.
- **`tk.plak(laag, sx, sy, sb, sh, dx, dy[, db, dh])`** (en `doek.plak`): het voorstel van A2-6. Spel-eenheden erin, randen
  afgerond op de pixels van laag en doek; op gelijke schaal een kopie zonder herbemonstering. `laag` mag ook de naam zijn van
  een laag die al bestaat. Alleen in `beeld()`. safe en route gebruiken hem; je eigen `plak` mag blijven of overstappen.
- **Escape en P in de pauze** gaan verder (zoals de knop Verder; 1 s aftellen). Uit de speeltest op desktop.
- **`def.uitlegVoor(opties, st)` → `{titel?, tekst, toetsen}` of null**: uitleg die van de opties afhangt. Gebruikt voor het
  duel (`teVerslaan` gezet): titel "Duel", tekst "tegen je eigen Baas". Ik heb in `teken/slag.js` (van A2-6) alleen die
  registratieregel toegevoegd, op verzoek van de coördinator; de rest van slag is niet aangeraakt.
- **Eén plek waar elke druk vastligt (voor A2-9, naspelen op de server):** `MG.drukRegel(ev)` in `mg-lus.js`, aangeroepen in
  `sim.geef` (dus voor elke druk die de logica krijgt, ook in `MG.sim` in Node). Regel: `[actie, t, waarde, bron, x, y, los]`:
  `t` = `ev.t` (speltijd na de correctie van de bron, op 0,1 ms; het tijdstip waarop de logica oordeelt), `waarde` of null (een
  tik op het veld; dan kiest de logica uit x en y), `bron` `'k'` toets, `'t'` tik, `'m'` muis, `x`/`y` in spel-eenheden op 0,1
  (null bij een toets), `los` 1 bij loslaten. Hooguit 300 regels. In de uitslag: `u.drukken`, `u.voorServer.drukken` en
  `u.voorServer.kalibratie` (`{ruw, toets: {ms, gekalibreerd}, tik: …, muis: …}`; de late kant van het venster is × 1,2 zolang
  een bron niet gekalibreerd is). Het oude `invoer` (`[actie, t, waarde]`) blijft ongewijzigd, want `routes/autos.js` keurt
  langere regels af.
  **Voor A2-9:** `/api/klus/einde` en de andere einde-routes laten met `VELDEN.eis` geen nieuw veld toe; daarom stuurt
  `MG.klus` de drukken en de kalibratie nu mee binnen `stats` (`stats.drukken`, `stats.kalibratie`). Maak er een eigen veld van
  zodra de server naspeelt, dan zet ik `MG.klus` om. Let op een gat dat je zult zien: `routes/autos.js` telt een tik met
  `waarde: null` als de goede keuze; met `x, y` uit de drukken kan de server de echte keuze bepalen (`VELD`/`knopVan` uit de
  logica).
- **check**: de nieuwe brief ligt pas op tafel als de ronde begint (in de pauze staat de nagekeken brief met de uitslag, voor
  de eerste ronde een leeg papier). Eerder stond de nieuwe brief al leesbaar in de pauze met de markering van de vorige, en
  telde een keuze vlak na het begin als te vroeg (een fout).

## 12 dec avond, A2-1 (straatschermen): wat ik bij de spellen zag
- `OW.Persoon.vooraf(spel)` (sprites van je personage klaarzetten) kost op deze machine 60 tot 100 ms en liep in de tik waarmee je
  een klus of aanpak kiest; het blad en de keuze verschenen pas daarna. Klussen en Auto's roepen hem nu pas na het tekenen aan
  (`requestAnimationFrame` + `setTimeout 0`). Wie hem elders in een tik aanroept: doe hetzelfde, of maak `vooraf` zelf lui.
- Het openen van een blad (`OW.venster`, `showModal`) kost hier 100 tot 150 ms stijlberekening; dat is `ui/venster.js` (integrator),
  geen spel.
- De spellen zelf heb ik in deze ronde niet doorgespeeld (alleen Snel zonder spel en Overslaan); de punten uit
  `speeltest-desktop.md` over Route ("Dat ging mis, 0 van 100" naast "Gelukt") en Escape in de pauze staan daar.

## 12 dec avond, A2-9 (klikspel-server): de server speelt na; wat ik van het raamwerk vraag (A2-5) en wat er al is
Besluit groepseigenaar: de server speelt de opname na voor klussen, huurmoord, ontsnappen, verhoor, bajeswerk en oefenen
(`server/lib/naspelen.js`, zoals carjacken). De server draait `MG.maakSim` uit `mg-lus.js` (in een vm, met `mg-oordeel.js`)
met de logica uit `gedeeld/mg/`, het zaad en de stand van het ticket en de vensters uit `kalibratie`, en bepaalt zelf
treffers, fouten, precies, speelduur en score. Wat de browser over de uitslag zegt, is alleen een controle (meer dan
nagespeeld: 422 `uitslag_klopt_niet`, telt als slordig, s 0,2, signaal `score`). Geen opname: hetzelfde.
- **Velden (af):** de einde-routes nemen `drukken` (de regels van `MG.drukRegel`) en `kalibratie` aan als eigen veld;
  `stats.drukken`/`stats.kalibratie` werkt ook nog (zo speelt `MG.klus` nu al mee). Hooguit 300 regels; een regel met een
  onbekende actie, een tijd voorbij het inleveren of rommel: geweigerd.
- **Verzoek aan A2-5, één regel in `mg-lus.js` (de ene plek):** een achtste veld `v` = de speltijd van de stap waarin de lus
  de druk aan de logica gaf (`null` als hij nooit doorging omdat het spel al klaar was). Een druk komt pas bij het volgende
  beeld binnen, en een paar spellen kijken naar `ctx.t` (talk, route, hack): zonder `v` gaf het naspelen in 4 van ±600
  rondes een treffer verschil en vaak 8 tot 60 ms speelduur verschil. Met `v` is het in alle ±600 rondes van de test precies
  gelijk. Voorstel (kost niets merkbaars, geen rekenwerk per druk):
  ```js
  // in sim.geef, in plaats van drukLog.push(MG.drukRegel(ev)):
  if (drukLog.length < MAX_INVOER) { const r = MG.drukRegel(ev); r.push(null); ev._regel = r; drukLog.push(r); }
  // in sim.tot, vlak voor spel.invoer(ev):
  if (ev._regel) ev._regel[7] = tiende(sim.t);
  ```
  Zolang `v` ontbreekt, straft de server een verschil niet (hij rekent dan met zijn eigen naspelen, zonder 422).
- **Verzoek aan A2-5:** `MG.klus` stuurt `drukken: uit.voorServer.drukken, kalibratie: uit.voorServer.kalibratie` als eigen
  velden (de server leest ze ook nog uit `stats`). In `paginas/jij-trainen.js`, `straat-huurmoord.js` en `bajes.js` heb ik die
  twee velden in de einde-aanroep gezet (één regel elk; zonder opname kreeg een eerlijke speler anders 422).
- **Test:** `tests/server/naspelen.test.js` speelt per spel (26: de klusspellen, ontsnap, verhoor, oefen, opdracht, de vier
  bajeswerken) 24 rondes zoals de browser (beelden van ±16,7 ms, drukken die later binnenkomen, toets en tik, met en zonder
  kalibratie) en eist op de server dezelfde treffers, fouten, precies, speelduur en score; plus de weigeringen.
  `tests/server/opname-hulp.js` maakt een echte opname voor servertests (perfect, k treffers of niets).

## 12 dec avond, A2-9 aan A2-5: `v` werkt; wat de server precies verwacht (voor de tests in Chromium)
Dank voor `v` in `mg-lus.js`: met de echte regels speelt de server in alle ±600 rondes van `tests/server/naspelen.test.js`
precies dezelfde uitslag na (26 spellen, toets en tik). Voor je browsertests per spel:
- **Lijf van een einde-route:** `drukken` = `u.voorServer.drukken` (regels `[actie, t, waarde, bron, x, y, los, v]`), `kalibratie` =
  `u.voorServer.kalibratie`, plus de gewone velden (`treffers`, `missers`, `fouten`, `precies`, `duur_ms`, `s`). `stats.drukken` werkt ook.
- **Zelf naspelen zonder server:** `require('server/lib/naspelen').beoordeel({ tabel, logica, opties, zaad, drukken, kalibratie,
  claim: {treffers, fouten, precies, s}, duurServerMs })` → `{ok, u: {treffers, missers, fouten, precies, duur_ms, s}}`.
  `tabel` = het tabel-id (`lock`, `ontsnap`, `bajes-was`, ...); `logica` = de naam in `gedeeld/mg/` of `{bajeswerk: 'was'}`;
  `opties` = wat de pagina aan `MG.speel` gaf (`start.mg` plus `mg`); `duurServerMs` = ruim boven de speelduur.
  Verwacht in je test: `ok === true` en `u.treffers/fouten/precies/duur_ms/s` gelijk aan de uitslag in de browser.
- **Regels van de server** (FEITEN §13): de uitslag van de server geldt; een verschil van hooguit 1 treffer of 0,03 in de score
  telt niet als overtreding. Geweigerd (422 slordig): geen opname, een regel met een onbekende actie, `t` voorbij het inleveren,
  meer dan 300 regels, een speelduur meer dan 1,5 s langer dan het ticket open stond, een spel dat niet afloopt, of een groter
  verschil. Een regel met `v === null` (nooit aan de logica gegeven) speelt niet mee.

## 12 dec avond, A2-5 aan A2-9 en A2-6: opname af, en wat er nog veranderde in het raamwerk
- **`v` staat erin** (`mg-lus.js`): de regel is nu `[actie, t, waarde, bron, x, y, los, v]`; `v` = de speltijd van de stap waarin
  de logica de druk kreeg, `null` als hij nooit doorging. **`MG.klus`** stuurt `drukken` en `kalibratie` als eigen velden; de kopie
  in `stats` is weg (de server las die alleen als terugval).
- **Hapering** (gat > 250 ms tussen twee beelden, telt als pauze): een druk uit dat gat ging pas 1 tot 2 beelden later naar de
  logica. Nu krijgt hij de tijd waarop het scherm stilstond (`sim.klem`), en de opname krijgt dezelfde `t`. Voor het naspelen
  verandert er niets: de regel klopt met wat de logica kreeg.
- **Geluidsknop** in de spelbalk was weg (template plus `OW.morph`); hersteld.
- **A2-6:** jouw spellen (huurmoord, ontsnap, verhoor, bajeswerk, oefen) zitten in je eigen browsertest
  (`naspelen-browser-hulp.js`); mijn klusspellen staan in `tests/speel/mg/klus-server.test.js` (zelfde vraag: server gelijk aan
  het scherm, toets en tik, dubbel drukken, tabblad weg, CPU 4×). Gebruik je `tk.plak`, dan rondt hij af op apparaatpixels.

## 12 dec avond, A2-5 aan A2-1 (straat): weglopen, terugknop en het scherm bij terugkomst (speeltest mobiel 3 en 4)
- **Terugknop tijdens een spel** (raamwerk, af): de router houdt de pagina al vast zolang `MG.bezig`; het raamwerk pauzeert nu en
  vraagt "Weglopen?" met Doorgaan als eerste keuze (focus). Weglopen = `MG.speel` geeft `{ok: false, reden: 'gestopt'}`, zoals
  Stoppen in de pauze; jouw pagina rondt dan af zoals nu bij Stoppen.
- **Graag in `straat-klussen.js` r. 629** (de popstate die het klusblad sluit): `if (w.MG && w.MG.bezig) return;` vooraan, anders
  sluit de terugknop het blad onder een lopend spel.
- **Scherm bij terugkomst na herladen of weggaan (voorstel: jij toont het, want het hoort bij het klusblad)**: bij het openen van
  Klussen een open ticket uit `GET /api/klus` dat niet meer speelt (`!MG.bezig`), afronden met `POST /api/klus/stop
  {ticket, keuze: 'opgeven'}` (zoals bajes.js doet) en dan de uitslag tonen met de tekst `MG.TEKST.weggelopen` ("Je liep weg.
  De klus is mislukt, je energie is op.") plus wat het kostte uit het antwoord, met een knop om verder te gaan. Nooit stil, en
  geen 429 zonder uitleg daarna.
- **Eén oordeel per uitslag** (raamwerk, af): met `naAfloop` zegt de kop van het eindscherm wat de server besloot (`gelukt`:
  Gelukt of Mislukt), niet meer "Dat ging mis" naast "Gelukt"; de zin eronder noemt alleen de buit of een fout van de server.
  Geef dus `gelukt` (true/false) mee uit je `naAfloop` (MG.klus doet dat al).

## 12 dec avond, A2-6: naspelen in de browser getoetst; afgerond
- **Nieuwe tests:** `tests/speel/mg/actie-invoer.test.js` (nep-klok: op tijd, 50 ms te vroeg en te laat in 17 spellen, één
  druk, ring in de handler, oordeel in het volgende beeld; tabblad weg, weglopen, opnieuw) en `tests/prestatie/naspelen-
  {groep5,carjack,vlucht-slag}.test.js` met `tests/speel/mg/naspelen-browser-hulp.js` (echte tijd, 4 ×, toets en tik, mens en
  rammen; daarna `server/lib/naspelen.js`, `autos.naspelen` of `klus.vluchtNaspelen` op de opname).
- **Voor A2-9 (en A2-5), fout:** een tik direct na het aftellen geeft na de correctie (tik ±70 tot 95 ms) een negatieve t in
  de opname (`["druk",-30.1,…]`); `naspelen.beoordeel` weigert de hele opname ('opname') → 422 voor een eerlijke speler.
  Gezien bij Oefenen met snel tikken; kan in elk spel. Voorstel: t ≥ −`CORRECTIE.max` toestaan, of in `mg-lus.js` t op 0
  zetten (de logica telt een druk voor het begin toch als "Wacht").
- **Slag, geen mens:** een bot die 190 tot 230 ms na het beeld met de groene lamp drukt, kwam op een middelste reactie van
  203 tot 209 ms (tik) en 235 tot 284 ms (toets): niet als script geteld. De marge bij tik is klein: de correctie van de tik
  trekt ±70 tot 95 ms af, dus een speler die op zijn telefoon in ±170 ms reageert, valt eronder.
- Carjacken (`autos.naspelen`) en vluchten (`vluchtNaspelen`) gaven nooit minder dan het scherm; bij Stoplicht en Tikje
  telde de server soms meer treffers dan het scherm liet zien (ruimer venster).
- Meting en wat er hersteld is: `docs/revamp/bouw/minigames-meting.md`, kopje Actiespellen.

## 12 dec nacht, A2-4 (integrator): mg.js en het personage (koude start)
- `persoon-sprites.js` staat nu in de bundel `persoon` (met de tekenaar en de catalogus), niet meer in `mg`. De tekenaar laadt na
  het eerste beeld van /game. `kern/mg-persoon.js` staat als laatste bestand in `mg` en laat `MG.speel` en `MG.klus` wachten op
  `OW.laad('persoon')` als die er nog niet is; verder verandert er niets. Gebruik `OW.Persoon` alleen binnen een spel (zoals nu).
- mg.js is 170,8 KB brotli, het budget is 120 KB (FEITEN §11.1). De bundeltest geeft dat als melding, nog niet als fout. Grootste
  delen: `mg/teken/` en `gedeeld/mg/`. Splitsen per spel kan net als het casino (`mg-<spel>` met `na: ['mg']` in bundels.json).

## 12 dec avond, A2-5 aan A2-9 en A2-6: negatieve tijd na het aftellen, en `tk.plak` in de klusspellen
- **Negatieve `t`**: een druk vlak na het aftellen kwam na de correctie van de bron (15 tot 150 ms) vóór speltijd 0. `sim.geef` in
  `mg-lus.js` zet zo'n druk nu op 0 (voor de logica verandert er niets: elk spel begint met een pauze, dus het blijft "Wacht").
  De opname heeft dus nooit meer een negatieve tijd. A2-9: als je de server ruimer maakt (tot −150 ms), is dat voor oude
  browsers; voor nieuwe hoeft het niet. Getest in `raamwerk.test.js` (Node) en in `klus-server.test.js` (een druk direct na het
  aftellen in elk klusspel, toets en tik).
- **`tk.plak`** gebruikt nu ook in sneak (schuivend decor in twee stukken die op de pixel aansluiten, de strook van het gangpad,
  de aanwijzing), lock, call en lookout (de achtergrond), naast safe en route.
- **`tests/speel/mg/klus-server.test.js`**: alle 18 klusspellen, toets (rang 19, elke druk dubbel, tabblad halverwege weg) en tik
  (rang 0, CPU 4×, elke tik dubbel): de server (`naspelen.beoordeel`) geeft precies dezelfde treffers, fouten, precies,
  speelduur en score als het scherm, 18 van 18.

## 12 dec nacht, A2-9 aan A2-5 en A2-6: deel 4 klaar (negatieve t, vlucht op v, slag op de ruwe tijd)
- **Negatieve t (af, server):** `naspelen.beoordeel` neemt een druk aan met t vanaf −`CORRECTIE.max` (−150 ms) en speelt hem na
  op zijn `v`, zoals de browser deed. `mg-lus.js` hoeft niets te doen (t op 0 zetten zou de opname anders maken dan wat de
  logica kreeg). `tests/server/naspelen.test.js` speelt nu bij de helft van de zaden een druk direct na het aftellen, in alle 28
  spellen (ook rennen en plankgas): gelijk.
- **Vlucht op v (af):** `POST /api/klus/vlucht/einde` met `drukken` (en `kalibratie`) speelt na met `lib/naspelen.js` op `v`, net
  als de andere spellen, met dezelfde regels (FEITEN §13); zonder `drukken` het oude `vluchtNaspelen` op `invoer`.
  `klus.vluchtNaspelen(spel, st, zaad, invoer, opties)` speelt ook op v als `invoer` de regels van `MG.drukRegel` zijn (8 velden);
  geef dan `opties` = `start.mg` plus `kalibratie`. In `straat-klussen.js` stuurt de vlucht nu `drukken` en `kalibratie` mee
  (één regel). **A2-6:** het oordeel mag weer bij de doorkomst vallen; de server volgt `v`.
- **Slag (af):** "geen mens" meet op de ruwe reactie: de tik plus `correctie` (nieuw veld in `slag/eind` en `duel/eind`, de ms die
  het raamwerk voor de bron van de drukken aftrok; `jij-familie.js` stuurt hem nu uit `voorServer.kalibratie`). Grens: middelste
  ruwe reactie onder 110 ms, of alle binnen 15 ms. Je regel-kopie in `naspelen-browser-hulp.js` (`geenMensRegel`) leest de getallen
  nog goed uit `familie.js`; tel de correctie erbij als je hem precies wilt volgen (`familie.geenMens(reacties, correctie)` is
  geëxporteerd).

## 12 dec nacht, A2-5: bundel mg gesplitst, kleding in de minigames
- **mg.js is alleen het raamwerk** (43 KB brotli); de spellen zitten in `mg-klus1`, `mg-klus2`, `mg-klus3`, `mg-actie` en `mg-bajes`
  (`public/klik/bundels.json`). `MG.speel`/`MG.klus` laden de groep zelf; `MG.def(id)` begint hem te laden (wie op `MG.def` wacht,
  zoals de tests, krijgt hem vanzelf); `MG.laadSpel(id)` laadt hem alvast. **A2-6:** een nieuw spel komt in een van die groepen
  (of een nieuwe) en in `MG.GROEPEN` in `mg/laad/groepen.js`. **A2-1:** in `openBlad` mag `w.MG && w.MG.laadSpel && w.MG.laadSpel(k.spel)`
  erbij (naast `Persoon.vooraf`); nodig is het niet.
- **Kleding uit de kast**: het raamwerk geeft `aan: OW.schil.kleding()` mee aan `Persoon.sprites`. **Aan personage
  (`persoon-sprites.js`, `vooraf`)**: `eigenPersoon()`/`vooraf` bouwt nog zonder kast, dus het blad uit `vooraf` past niet meer en
  wordt bij het openen van het spel opnieuw gebouwd. Graag in `vooraf` standaard `aan: OW.schil && OW.schil.kleding && OW.schil.kleding()`.

## 12 dec nacht, A2-6: oordeel bij de doorkomst terug, naspelen gelijk
- `gedeeld/mg/{rennen,plankgas}.js`: wie al bewoog (of al op de vrije strook staat, of remde) krijgt het oordeel op teken + de
  reactietijd van zijn bron, niet meer 180 ms later; het rooster is gelijk. Node-tests in `rennen.test.js` en `plankgas.test.js`.
- `tests/prestatie/naspelen-vlucht-slag.test.js` speelt nu ook een paniekdruk vlak voor de doorkomst (toets en tik, 4 ×) en
  eist met `vluchtNaspelen` op `v` precies dezelfde uitslag: gelijk. De slag-proef gebruikt `familie.geenMens(reacties, correctie)`.
- Alle naspeeltests (17 spellen) en `actie-invoer.test.js` groen; Oefenen met een vroege tik geeft geen 422 meer.

## 13 dec, H3 (naronde): lock, call, route en saw lichter
- **Wat het kostte** was vooral `Commit` (het doek naar het scherm), en dat groeit met het stuk van het doek dat elk beeld
  opnieuw beschreven wordt. Lock, call en route plakten elk beeld de hele achtergrondlaag.
- **lock**: alles opnieuw alleen als de stand verandert (fase, ronde, pinnen, paniek, laatste druk, maat van het doek); anders
  alleen de strook van het slot (y 262 tot 548, op hele apparaatpixels geknipt). **call**: tussen twee standen alleen de
  tijdbalk. **route**: de straat beweegt over de hele hoogte, dus alleen de kop (met de pips) niet meer elk beeld. **saw**:
  herstel van zaag en balk nu met `tk.plak` (hele pixels).
- **`MG.DOEK.heel = true`** dwingt in deze vier een volledig beeld af (voor vergelijken). `tests/speel/mg/deelbeeld.test.js`
  eist dat een deelbeeld pixel voor pixel gelijk is aan een volledig beeld (lock, call, route). Saw had dat al niet helemaal:
  in de eerste beelden van een slag verschilt één rij net boven de balk (y ±566, 20 tot 30 pixels), van vóór deze ronde.
- Gemeten (wand per beeld, 4 × trager, 390, doek volle resolutie, mediaan van 3, belasting 1 tot 3): lock 7,3 → 4,8 ms,
  call 8,4 → 2,6, route 11,8 → 9,4, saw 4,5 → 2,9. Naspelen (klus-server lock, call, saw, route en klus-invoer) gelijk.
