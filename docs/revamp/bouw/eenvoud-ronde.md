# Eenvoudronde (19 december): regels voor bouwers

Lees eerst `oud-tegen-nieuw.md` (helemaal, met het beeld `beeld/oud-tegen-nieuw.png`) en het besluit van 19 december onderaan
`STIJL.md`. Het oude spel draait ter vergelijking als werkmap in `/home/claude/klad/v1/oud` (alleen lezen).

Doel: het ritme (tik, spel, geld), de inzet (je spel beslist) en de herkenbaarheid (kleur en kop per plek) van het oude spel,
met de techniek, de minigames, het casino en het personage van het nieuwe. Minder is beter: haal weg, voeg niets toe wat niet
in het herontwerp staat.

Grenzen
- Blijf in de bestanden van je eigen pakket. Moet er iets in een bestand van een ander, schrijf het in
  `overleg/eenvoud.md` (kopje met je pakketnaam, wat je nodig hebt of wat je veranderde aan gedeeld gedrag) en lees dat
  bestand voor je begint en voor je afrondt. Antwoord op vragen van anderen die jouw pakket raken.
- Niets van de verhaalmodus aanraken (`public/js/`, `public/css/`, `public/stad/`, `public/audio/verhaal/`,
  `public/verhaal.html`). Het personage zelf (`public/klik/src/persoon/`) blijft zoals het is.
- Nooit committen of pushen, nooit `git reset`, `checkout` of `stash`, geen pkill of kill op naam, geen geheimen afdrukken.
- Teksten: gewoon Nederlands zoals een mens het schrijft, geen streepjes als leesteken, geen spelfouten, kort.
- Geen hoofddoek of religieuze kleding, niets van de trailer.

Werken en testen
- Kladmap `/home/claude/klad/<pakket>/`, schrijf na elke stap een regel in `voortgang.md` daar (de omgeving herstart soms).
- Database: socket `/tmp/claude-0/ow-dev/mysql.sock`. Eigen server op een eigen poort (staat in je opdracht), eigen database.
- De machine heeft twee kernen en weinig geheugen en er werken vijf agents tegelijk: hooguit één browser, kort, en sluit hem.
  Draai alleen de tests van je eigen bestanden (`npm run test:een -- <bestanden>`), niet de hele reeks.
- Tests die het oude gedrag vastleggen pas je aan op het nieuwe ontwerp; tests die een echte fout vinden los je op in het spel.
  Maak geen tijdgrens ruimer. Invoer in minigames blijft direct.
- Bekijk je scherm zelf op 390 × 844 en 1440 × 900 in Nacht en leg het naast het oude. Zet een voor en na in
  `beeld/eenvoud-<pakket>.png`.

Eindantwoord: hooguit 12 regels. Wat veranderd is voor de speler (met getallen: tikken, hoogte, getallen in beeld), welke
tests, wat niet af is, wat een ander pakket nog moet doen.
