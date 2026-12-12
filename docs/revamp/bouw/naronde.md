# Naronde: wat na afwerkronde 2 nog open staat (lijst van de groepseigenaar)

- Bedragen afronden: één manier. Besluit: op het scherm altijd naar beneden op hele euro's (zoals de kern bij bezit doet), het grootboek blijft op de cent. Schermen straat, geld en jij nalopen op buit en prijzen die een euro verschillen.
- `ui/kleding.js` schrijft zelf naar localStorage (test rood): via `OW.bewaar` of de kern.
- `werk.css` gebruikt breekpunt 1280 (css-test rood): naar een toegestaan breekpunt.
- Oude `OW.bedragveld` in `geld-bezit.js` weg.
- Focus na kopen van statusbezit valt op "Naar de inhoud".
- "Wie ben jij": een tik licht pas na 80 tot 112 ms op (grens 50): op de rustige machine meten, en vergelijken met voor de bundelsplitsing.
- Proefknop, kloktik en geluidstest op de rustige machine meten.
- Niet gespeeld: Rennen en Plankgas vanaf het straatscherm; achterstand met restschuld; klussen boven rang 3 op de telefoon; zaken, panden, beleggen, proefweek en huurmoord op de telefoon.
- `tests/server/auth.test.js` verwacht een oude tekst op "Mijn account"; `lid.test.js` en `alle-routes.test.js` opnieuw draaien.
- Sitebeelden opnieuw maken: `node scripts/site-beelden.js`.
- Echt toestel: Rennen, Plankgas en carjacken tekenen in de softwaremodus 20 ms per beeld bij 4 keer vertraging; op een telefoon bevestigen (eerste punt voor de speeltest van de eigenaar).
- Uitrusting op 390: het gekozen stuk blijft deels bedekt tussen de plakkende pop en het paneel.
- Maker: na aantrekken `OW.kleding.zet(kast)` aanroepen (personage bevroren, maar dit is herstel van "overal dezelfde kleren").
- "Direct ontslag" met reden: niet getest.
- `stromen/slag.test.js` rood (perfecte slag eindigt als Verloren): bij A2-9.
