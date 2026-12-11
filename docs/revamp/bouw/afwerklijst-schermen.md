# Afwerklijst klikspel-schermen (afwerkronde, 12 dec)

Nagelopen op 390 en 1440 px in Nacht en Dag (start, klussen, bajes, trainen, jij, familie, ranglijst, lidmaatschap,
profiel en instellingen, uitrusting, bank, beurs, bezit, witwassen, geldstromen, doelen, maker, wie ben jij) plus de HUD op
360, 390, 414, 768, 1024, 1280 en 1440 px. Beelden: `docs/revamp/bouw/beeld/afwerk-<pagina>-390.png` (voor en na).

## Opgelost in deze ronde

| Wat | Waar |
|---|---|
| Vergelijken in Uitrusting met pijlen en twee getallen ("Buit −3% → −4%"): nu "Vergeleken met wat je nu draagt:" met alleen de verschillen als zinnen, groen beter, rood slechter; op een lege plek één zin in plaats van dezelfde lijst twee keer | `paginas/jij-uitrusting.js`, `teksten/uitrusting.js`, `css/40-schermen/uitrusting.css` |
| Uitrusting: totaal van je outfit bovenaan ("Je outfit nu", tijdens passen "Je outfit met dit stuk"), voordelen groen en nadelen rood in gewone woorden; chips zonder pijl, hitte en wachttijd in woorden ("4% minder hitte") | idem |
| Uitrusting: "Wat je outfit doet" herhaalde de lege tekst van het totaal | idem |
| HUD: energie en Gezocht over elkaar op 1024, bank over energie op 360, één groot geldvak op 768 | `css/20-schil/hud.css` |
| Maker, tab Stijl: alleen basiskleding; nu "Je kleding" uit de kast (`/api/uitrusting`), aan- en uittrekken in één tik, link naar de winkels, de pop draagt wat je aan hebt | `paginas/maker.js`, `teksten/maker.js`, `css/40-schermen/maker.css` |
| Maker en Wie ben jij: miniaturen (Afro, Afro met fade en andere) bleven leeg na het opnieuw opbouwen van een rij (morph haalde `is-klaar` weg) | `paginas/maker.js`, `paginas/wie-ben-jij.js` |
| Geen sfeerbeeld op Bajes, Klussen, Trainen en Lidmaatschap: nu het kopbeeld (grachten van Start met je personage; bajes met tralies) | `paginas/start.js` (`OW.kopbeeld`), `css/40-schermen/kopbeeld.css` |
| Hoofdletterlabels ("JIJ", "JOUW LIDMAATSCHAP", "LEVERT OP", "VOORKANT") | `css/40-schermen/{jij,lid,maker,uitrusting}.css` |
| Stilstaande bedragen met tabelcijfers ("€ 2 . 300") in getallen, prijzen en klusbedragen | `kopbeeld.css` (`.stat__getal`), `uitrusting.css`, `lid.css`, `jij-trainen.css`, `straat.css` |
| Familie: drie messing hoofdknoppen "Lid worden" onder elkaar; nu gewone knoppen | `paginas/jij-familie.js` |
| Trainen: "6:30 tot 45:30" naast "10 min tot 1 uur 10 min" in dezelfde tabel; nu overal "7 min", "1 uur 10 min"; opkikker "(vandaag 0)" werd "Nog 1 van 1 keer vandaag." | `paginas/jij-trainen.js`, `teksten/trainen.js` |
| Beurs op de computer: leeg wit vak rechts als er geen koersen zijn | `css/40-schermen/beurs.css` |
| Tabbalk en HUD bedekken niets wat in beeld komt via Tab of een anker (ook "Laat het me weten" op `/game/stad`) | `css/20-schil/tabbalk.css` (`scroll-padding`) |
| Teksten: drieslagen in Jij, dubbele zin op Wie ben jij, "Kleding en wapens, en wat ze doen" | `teksten/jij.js`, `teksten/eerste-dag.js` |

## Nog open (buiten mijn bestanden of een keuze voor de eigenaar)

| Wat | Bestand | Wie |
|---|---|---|
| Hoofdletterlabels in de doelen-onderdelen (`.doel-sub`, `.doel__soort`, `.extra__label`, `.seizoen__label`) | `public/klik/src/css/30-componenten/doelen.css` | eigenaar ui/doelen.js |
| Hoofdletterlabels in Werk, Huurmoord, Achtergrond en de Pixelstad-pagina | `css/40-schermen/werk.css` (r. 124, 214), `achtergrond.css` (r. 33), `stad-kijk.css` (r. 18, 37) | bouwers in aanbouw |
| `.stat__getal` heeft in het onderdeel zelf tabelcijfers; ik zet dat per scherm terug. Beter: in de component `font-variant-numeric:normal` en tabelcijfers alleen op `.is-telt` | `css/30-componenten/kaart.css` | integrator |
| Drie eigen duurformaten ("45 min", "6 min", "2 uur") naast `OW.tijd.duur` ("4:05"): een gedeelde `OW.tijd.duurWoorden(ms)` voor een vaste duur in een zin of op een knop | `kern/klok.js`; gebruikers `paginas/geld-witwassen.js` (`duurTekst`), `geld-beurs.js` (`sinds`), `jij-trainen.js` (`duurKort`) | integrator (kern) |
| HUD 1280 tot 1439 px: het doel past niet helemaal ("Doe je eerste kl…"); kan pas mooier als de HUD een kortere doeltekst krijgt | `ui/schil.js` (doel-breed), `kern/doel.js` | integrator |
| De HUD is tussen 1024 en 1279 px twee regels hoog; plakkende kolommen gebruiken `--hud-h` (60 px) als bovenkant en kunnen daar iets onder de HUD schuiven | `css/02-tokens.css` (`--hud-h`), `uitrusting.css` | integrator |
| Familie: een familie boven je rang toont "Vanaf Inbreker" twee keer (regel en uitgeschakelde knop); de test leest de knop | `paginas/jij-familie.js`, `tests/speel/pagina-jij.test.js` | groep (keuze) |
| Ranglijst zonder spelers: een leeg podium met alleen 1, 2 en 3 oogt kaal; liever drie silhouetten of de rivalen op het podium | `paginas/jij-ranglijst.js` | volgende ronde |
| Beurs zonder koersen (lege testdatabase): "Alles 0" en "Je hebt nog niets in je bezit. Kies een product onder Alles." spreekt zichzelf tegen | `paginas/geld-beurs.js`, `teksten/beurs.js` | volgende ronde |
| Trainen, Thuis uitrusten: "0 energie en 20 gezondheid erbij" | `teksten/trainen.js` | volgende ronde |
| Klussen: lege kaarten per soort in een schermafdruk van de hele pagina komen van `content-visibility:auto`; bij gewoon scrollen staan ze er wel | `css/40-schermen/straat.css` | geen actie |
| Bajes zonder cel heeft onder de kop geen zin; de lege toestand zegt het al | `teksten/bajes.js` | geen actie |
| `tests/speel/schil-ui.test.js` ("zijbalk op 1440 px") verwacht het kopje "Grenzen", de zijbalk zegt nu "Je grenzen" | `ui/schil.js` of de test | integrator |
