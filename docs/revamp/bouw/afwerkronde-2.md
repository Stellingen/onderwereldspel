# Afwerkronde 2 (12 december, avond)

Opdracht van de eigenaar: het klikspel moet als eerste helemaal af zijn, zonder fouten, klaar voor zijn eigen speeltest. Deze ronde is geen nieuwbouw. Elke bouwer speelt zijn deel als een echte speler, zoekt wat stuk, traag, lelijk, onduidelijk of onaf is, en maakt dat af.

## Lees eerst
1. `docs/revamp/BOUWERS.md` (regels, ook de aanvullingen onderaan).
2. `docs/revamp/bouw/STIJL.md` (stijl en de besluiten van 12 december).
3. Het overlegbestand van je groep in `docs/revamp/bouw/overleg/`.
4. `docs/revamp/bouw/afwerklijst-schermen.md` als je schermen doet.

## Vaste grenzen
- Verhaalmodus: niets aanraken onder `public/js/`, `public/css/`, `public/stad/`, `public/audio/verhaal/`, `public/verhaal.html`.
- Pixelstad ligt stil: niets bouwen in `public/stad2/`. De pagina "in aanbouw, opent 25 december" blijft.
- Personage: niets ontwikkelen of herontwerpen. Alleen herstellen als iets stuk is.
- Niets gaat live. Geen verzoeken naar de echte site, geen echte betaaldienst, geen echte mail.
- Geen geheimen afdrukken (omgevingsbestanden in `/tmp/claude-0/ow-dev/`).
- Stop nooit processen met een patroon; alleen je eigen server via de pid die je bewaarde.
- Geen kledingstuk of teken met een religieuze lading.
- Committen en pushen doet de groepseigenaar. Jij commit niet.
- Zet nooit bestanden van een ander terug naar een eerdere stand (geen `git checkout`, `git stash` of `git restore` op bestanden die niet van jou zijn), ook niet tijdelijk voor een controle. Anderen werken op hetzelfde moment in dezelfde map.

## Werkwijze
- Blijf in je eigen bestanden (zie je pakket). Moet er iets in een bestand van een ander, schrijf het in het overlegbestand van die groep en zet het in je eindantwoord. Klein en onmiskenbaar (een tikfout) mag je direct herstellen.
- Eigen server op je eigen poort met je eigen database (`ow_a2_<pakket>`), eigen kladmap `/home/claude/klad/<pakket>/` (de oude kladmap onder /tmp is buiten gebruik). De gedeelde database draait op de socket uit `scripts/test.js`; die valt elke twee uur een halve minuut weg, wacht dan en ga door.
- Draai alleen je eigen tests. `npm test` als geheel draait de groepseigenaar.
- Een fout herstel je bij de oorzaak. Een test pas je alleen aan als hij verouderd gedrag vastlegt, en dat meld je.
- Elke herstelde fout krijgt waar het kan een test.
- Bekijk je eindbeeld op 390 en 1440 breed, dag en nacht.

## Tekst
Nederlands zoals een mens het schrijft. Kort, direct, je-vorm. Geen gedachtestreepjes, geen opsommingen van drie om het ritme, geen woorden als "ontdek", "beleef", "naadloos". Geen spelfouten. Bedragen als € 1.250, tijden zoals de rest van het spel.

## Invoer
Een toets of tik moet op het moment zelf werken. Geen vertraging, geen gemiste invoer, geen dubbele invoer. Toetsenbord en aanraking allebei.

## Eindantwoord
Hooguit 15 regels: wat je vond en herstelde (met bestanden), welke tests met de uitslag in getallen, wat niet af of niet getest is, wat een ander moet doen, en keuzes voor de eigenaar bovenaan.
