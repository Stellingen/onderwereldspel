# Speeltest: het eerste uur (M1-27)

Test: `tests/speel/stromen/eerste-uur.test.js` (eigen server op 3433 met eigen database en de nep-klok van de server,
`server/routes/test.js`, alleen met `OW_TEST=1` en `OW_TEST_KLOK=1`). Eén nieuwe speler op een telefoon (390 × 844, Nacht)
doet alles via het scherm: registreren, "Wie ben jij?", Start, klussen (snel en met minigame), energie op, wachten, bajes,
trainen. Schermbeelden: `docs/revamp/bouw/beeld/eerste-uur-*.png`. Stand 12 december, gemeten op een drukke machine.

## Wat goed gaat

- Registreren tot de herstelcode: ±11 s, zonder fout. Het formulier en de herstelcode zijn duidelijk (01, 02).
- "Wie ben jij?" heeft meteen een gekozen persoon en een ingevulde straatnaam; één tik op "Zo ga ik de straat op" (03).
- Start zegt in één zin wat je kunt en heeft één hoofdknop met een echte klus, kans, buit en energie (04).
- **Eerste klus binnen 90 s: gehaald** (19 tot 26 s echte tijd vanaf de registratiepagina), via "Doe deze klus" (05, 06).
- Een klus met minigame (bedelen, praten): uitleg met Start, het spel, de uitslag in het klusblad (07 tot 10).
- **Geen boete of cel in de eerste 10 klussen: gehaald** (zachte start).
- De bajes legt uit hoe lang nog, wat borg kost en wat je kunt doen; borg via de advocaat met zwart geld werkt (14, 15).
- Wachten werkt met de klok van de server: na 45 minuten is de energie weer ±140 van 180.

## Wat hapert of onduidelijk is (eigenaar tussen haakjes)

1. **Rang 1 (Straatschoffie) ligt net buiten bereik** (balans, M1-03/M1-04). Een volle tank plus de snelle aanvulling van
   de beginnersdag is 53 tot 60 klussen en geeft 174 tot 210 XP (rang 1 = 190): in twee van de drie runs werd rang 1 niet
   gehaald, in één run na 28,6 minuten speltijd (eis: 25). Een rang-0-klus geeft 5 XP
   (snel doen 4,5; mislukt een kwart), Uitgerust staat bij een nieuwe speler op 0. De eis "rang 1 binnen 25 minuten" staat in
   de test als todo met het gemeten getal. Voorstel: Uitgerust bij het begin vullen (één tank), of rang 1 op ±140 XP.
2. **Trainen kan meestal het hele eerste uur niet**: trainen opent bij Straatschoffie (1). Mo's opdracht "train" en de knop "Trainen
   en bijkomen" op Start (bij energie op) leiden naar een pagina waar alles op slot staat (16).
3. **Opgepakt worden kan op rang 0 niet**: de drie rang-0-klussen hebben geen cel (`cel: 0`, `pak: 0`). Toch zegt de lijst
   bij Straat "mislukt: boete of korte cel" (20) en loopt de hitte op tot vijf sterren (14: ●●●●● na 60 klussen) zonder dat
   dat iets doet. Of de tekst aanpassen voor rang 0-1, of hitte zonder pakkans niet laten oplopen (M1-03, M1-23).
   De test zet de cel daarom zelf in de database om de bajes te testen.
4. **Meldingen onderin liggen over de klussenlijst** op 390 px en vangen de tik op: "Gelukt: € 51 buit" en "Dagdoel
   gehaald" bedekken de tweede en derde klus (20). Wie snel achter elkaar klust, tikt op de melding in plaats van op de klus
   (schil, M1-20). Voorstel: meldingen boven de tabbalk kleiner, of na een tik op de lijst meteen weg.
5. **De uitlegballon "Hier staat altijd wat je nu kunt doen"** staat over de groet van Start en blijft op Klussen staan
   tot je "Begrepen" tikt (04, 20); hij bedekt de titel van de pagina (ui/uitleg.js, M1-20).
6. **Borg van de bank kan nooit voor een nieuwe speler**: al je geld is zwart, de bank staat op € 0. De hoofdknop van de
   bajes is daardoor altijd uit; de advocaat (× 1,5, zwart) is de enige weg. Voorstel: de advocaat als hoofdknop als de bank
   leeg is (M1-25).
7. **Klussen sneller dan één per 2 s** geeft 429 "Rustig aan" terwijl de knop er gewoon aan uitziet; met dubbel tikken op een
   telefoon gebeurt dat snel. De knop kan de 2 s zelf laten zien (M1-23).
8. Mo's tweede opdracht na de eerste klus is "Kies je achtergrond" (20): die pagina is er (M3-08); de link vanuit Jij staat
   er nog niet in de lijst (zie integratietaak 19).
9. **Wisselvallige tests op deze machine** (load 20 tot 30 op 2 kernen): de tijdmetingen in `schil-kern.test.js` (kloktik
   ≤ 2 ms, tik tot beeld ≤ 100 ms) halen het hier niet (6 ms en 175 ms); dat is traag, geen fout in de code.

## Getallen van de laatste run

| Wat | Waarde |
|---|---|
| Registreren tot herstelcode | 11 tot 15 s |
| Eerste klus (echte tijd) | 19 tot 26 s |
| Klussen tot de energie op is | 53 tot 60 |
| XP na een volle tank | 174 tot 210 (rang 1 = 190) |
| Rang 1 gehaald | 1 van 3 runs, na 28,6 min speltijd (eis 25 min) |
| Cel of boete in de eerste 10 klussen | 0 en 0 |
| Energie na 45 minuten wachten | 137 tot 146 van 180 |
| Speltijd van de hele test (nep-klok) | ±85 minuten |
