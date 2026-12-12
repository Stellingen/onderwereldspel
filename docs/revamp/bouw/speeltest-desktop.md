# Speeltest desktop, gevorderde speler (A2-11)

Stand: 12 december, 16:27 tot 17:05 (de schermen veranderden intussen door andere pakketten; dit is wat er toen stond).

Opzet: eigen server op 3410 (OW_DEV=1, OW_BETAAL=nep, takenplanner aan), database `ow_a2_11`, Playwright (Chromium) op
1440 × 900, 1280 × 800 en 1024 × 768, Nacht en Dag. Bijna alles met het toetsenbord (Tab, Enter, Spatie, pijltjes,
Escape); de minigames met echte toetsaanslagen. Schermafdrukken in
`/tmp/claude-0/-home-claude/d46faa7c-a7d0-52d2-adad-6f3dcc84633d/scratchpad/a2-11/` (hieronder `kladmap/`).

Accounts (wachtwoord `paars konijn op de fiets`). Gezet met de bibliotheek van de server (`opdracht.voer`, `geefLid`),
daarna 40 dagen oud gemaakt en 30 oude klussen in `klus_ticket`, zodat de zachte start voorbij is:

| Account | Lidmaatschap | Rang | Geld bij begin |
|---|---|---|---|
| Tester_gratis | Gratis | 9 Handhaver (27.000 XP) | € 80.100 zwart, € 400.000 bank |
| Tester_vip | VIP | 15 Rechterhand (193.500 XP) | € 30 mln zwart, € 250 mln bank |
| Tester_hr | High roller, familie De Raad | 19 Peetvader (900.000 XP) | € 420 mln zwart, € 5 mld bank |

Wat ik speelde: ±25 klussen (snel en met spel: Route, Rennen, Kluis kraken), twee keer cel met borg via bank en
advocaat, werken in de cel (Wasserij), dagdoel ophalen, een zaak kopen, een huurmoord van aannemen tot toeslaan
(spel Opdracht), familie kiezen, duel om de Baas (spel Slag), extra XP aanzetten, roulette, alle pagina's van het menu
per account. Bedragen, XP, energie, cel en wachttijden heb ik voor en na elke actie in de database nagerekend.

## Bevindingen (ernstigste eerst)

### 1. Celstraf: het spel noemt drie verschillende tijden voor één arrestatie
- Waar: Straat › Klussen, klusblad, venster "Wegkomen?", bajes. Alle drie de accounts.
- Wat ik deed: klus snel gedaan, gepakt, "Meegaan" gekozen.
- Wat ik zag: klusblad "Gaat het mis, dan zit je X minuten vast", Wegkomen "of ga mee: dan zit je Y minuten vast",
  uitslag "Je zit Z minuten vast". Gemeten: Gratis Juwelier 22 / 18 / 22; HR De haven overnemen 25 / 31 / 23;
  HR De vrijhavenkluis 18 / 22 / 20 (database `justitie.cel_tot − cel_sinds` gelijk aan Z). De belofte bij "Meegaan"
  is dus soms te kort en soms te lang, en klopt nooit met het blad.
- Verwacht: één getal dat klopt; als meegaan korting geeft, dan "25 minuten, 20 als je meegaat" en die 20 ook geven.
- Daarbij: na "Meegaan" zegt de bajes "Op de vlucht gepakt: ..." (`cel_reden` = `vlucht:geneve`), terwijl je niet vluchtte.
- Schermafdruk: `kladmap/h26-meegaan-tijd.png`, `kladmap/g15-snel-uitslag.png`, `kladmap/h09-bajes-hr.png`.
- Pakket: server (klus/vlucht), schermen straat.

### 2. Rijke spelers verliezen 5% van al hun contant per arrestatie, zonder grens
- Waar: klusuitslag na "Toch gepakt". Tester_hr.
- Wat ik zag: een mislukte klus van € 73.000 tot € 146.000 buit: "De politie nam € 20.999.449 van je contant in beslag".
  Twee keer gepakt in tien minuten: € 41 mln kwijt. Zwart wassen kan hooguit ±€ 2,2 mln per dag (Ome Kees, HR), de kluis
  thuis hooguit € 50 mln, dus zwart geld stapelt zich op en wordt bij elke cel voor 5% weggehaald.
- Verwacht: een straf in verhouding tot de klus (bijvoorbeeld een plafond in W(r) of I(r)), of vooraf in het klusblad
  "je verliest 5% van je contant". Nu staat het nergens voor de klus.
- Schermafdruk: `kladmap/h26-meegaan-tijd.png`.
- Pakket: server (balans), schermen straat (tekst vooraf).

### 3. De uitslag van een klus toont de XP zonder de extra XP
- Waar: klusuitslag, Tester_hr met "Extra XP" aan (Jij › Doelen).
- Wat ik deed: extra XP aangezet, drie klussen snel gedaan.
- Wat ik zag: scherm "+155 XP", database +194; scherm "+111 XP", database +139; scherm "+25 XP", database +31 (steeds × 1,25).
- Verwacht: het scherm toont wat je krijgt ("+194 XP, waarvan 39 extra"). Een betalende speler ziet zijn voordeel nu niet.
- Schermafdruk: `kladmap/h25-uitslag-boost.png`, `kladmap/h24-boost-aan.png`.
- Pakket: server (klus-uitslag) of schermen straat.

### 4. Grote bedragen lopen op 1024 uit hun vak en over elkaar heen
- Waar: Start › Je geld, 1024 × 768, Tester_vip en Tester_hr (Dag en Nacht).
- Wat ik zag: "€ 5.369.745.299" loopt rechts uit de kaart (laatste cijfers afgekapt); "Contant, zwart € 398.989.486" staat
  tegen "In je kluis € 0" aan, de cijfers raken elkaar ("€ 398.989.486€ 0"). Bij VIP al bij € 30.000.100.
- Verwacht: kleinere letter of compacte vorm (€ 5,37 mld, zoals de HUD), twee kolommen die niet botsen.
- Schermafdruk: `kladmap/h20-1024n_game.png`, `kladmap/v02-start-1024dag.png`.
- Pakket: schermen jij/start (Start), kern (stijl van bedragen).

### 5. HUD breekt op 1024 in twee regels; 170 px balk boven de inhoud
- Waar: HUD op 1024 × 768, alle accounts.
- Wat ik zag: meldingen en geluid vallen naar een tweede regel (losse bel midden in een lege strook), met de balk van Mo
  eronder is de kop 169 px hoog (op 1280: 117 px). Op een scherm van 768 hoog blijft er weinig over; de zijbalk is daarnaast
  nog 244 px breed. Op 1024 staat "Naar de stad" tegen het label "25 dec" aan.
- Verwacht: HUD op één regel (bel en geluid passen naast de gezocht-sterren), of de zijbalk smaller vanaf 1024.
- Schermafdruk: `kladmap/h20-1024n_game.png`, `kladmap/v02-start-1024dag.png`, `kladmap/h20-1024n_game_jij_familie.png`.
- Pakket: kern (schil/HUD).

### 6. Het late spel houdt op: geld heeft vanaf rang ±12 geen bestemming meer en verdampt
- Waar: Geld › Bank, Bezit, Beurs, Witwassen, Alle geldstromen. Tester_vip en Tester_hr.
- Wat ik zag (alles in de database nagerekend): elk plafond hangt aan I(r), het vermogen niet. HR met € 5 mld: beleggen
  hooguit € 29,2 mln, deposito's hooguit 15 × I, sparen tot 10 × I, 9 zaken en 5 panden samen ±€ 25 mln voor ±€ 0,5 mln
  per dag. Daartegenover vermogensbelasting: VIP € 1,22 mln per dag (€ 250 mln), HR ±€ 29 mln per dag. De eerste nacht ging
  er bij HR al € 29,2 mln af. Een huurmoord levert € 46.232 (34 energie, 36 min voorbereiden, 1 per 1:36 uur voor VIP),
  een topklus ±€ 20.000 tot € 30.000. Training kost € 100 per niveau, opkikkers € 15.356. Niets is voor deze spelers
  nog duur of de moeite van sparen waard; het enige wat geld doet is verdwijnen.
- Wat er wel is: huurmoord (twaalf contracten, wraak), familie met stoelen, slag en duel, dagdoelen, contracten,
  seizoenspad, ranglijst. Dat werkt, maar het geeft geen doel voor geld.
- Verwacht: iets om op te sparen (dure uitrusting, familiekas, stoelen kopen, investeringen met risico), of de
  vermogensbelasting duidelijk op Start en bij de bank vooraf aankondigen. Nu staat ze alleen bij Bezit en Alle geldstromen.
- Schermafdruk: `kladmap/v07-stromen.png`, `kladmap/v09-bezit-1024dag.png`, `kladmap/h15_game_geld_beurs.png`, `kladmap/v16-hm-uitslag.png`.
- Pakket: server (balans), schermen geld.

### 7. Lidmaatschap: wat beloofd wordt klopt, maar het verschil is nu klein en deels onzichtbaar
- Waar: Jij › Lidmaatschap, Trainen, Bank, Casino › Grenzen, Witwassen, Doelen.
- Nagemeten en juist: energie 60 / 75 / 90 per uur en tank 180+rang / 225+rang / 270+rang ("vol om" klopt op de minuut);
  klus-wachttijd × 1 / 0,8 / 0,65 (HR 5:25 waar de basis 8:20 is); cel × 0,8 / 0,65; huurmoord-voorbereiding 45 → 36 min
  (VIP); training 8 tot 56 min (VIP); casino-daggrens 2 × I × 1,25 (VIP € 1.279.647); witwasplafond × 1,25 (Kees
  € 639.823 = 1,25 × I(15)); 4 depositoplekken (VIP); 2 extra XP per dag en 3 keer ruilen (HR).
- Wat schuurt: (a) de Pixelstad (de helft van de kaart) is dicht tot 25 december; dat staat er eerlijk onder ("Leden
  krijgen daar dan meer"), maar wat je nu voor € 7,99 krijgt is alleen tempo en grenzen. (b) De HR-kaart noemt niet wat
  alleen HR heeft: 2 baantjes, limietorders, 90 dagen geldstromen met export, 30 dagen koersen. (c) "Zwart geld gaat vanzelf
  naar je kluis" doet niets zolang je geen kluis hebt, en de kluis is hooguit € 50 mln. (d) De extra XP is niet te zien in
  de uitslag (punt 3). (e) Een HR-label bij je naam staat nergens in de HUD.
- Eerlijk: kans, buit en XP per klus zijn gelijk (nagerekend: XP = X(r) × energie × 0,8 bij snel doen, voor alle drie).
- Schermafdruk: `kladmap/h15_game_jij_lid.png`, `kladmap/r1440n-gratis_game_jij_lid.png`, `kladmap/v06_game_jij_trainen.png`.
- Pakket: schermen jij (lid), site (zelfde kaart).

### 8. Familie: eisen die je pas na de klik ziet, en de server antwoordt met 403
- Waar: Jij › Familie, Tester_hr (Peetvader).
- Wat ik deed: "Lid worden" bij De Twaalf Stoelen ("Vanaf Luitenant") en De Ronde Tafel ("Vanaf Soldaat").
- Wat ik zag: melding "De Twaalf Stoelen vraagt meer: 1.000 klussen afgerond." en "€ 137.858 wit gewassen". Die eisen
  staan niet op de kaart; daar staat alleen de rang. De server geeft 403 (dat komt als fout in de console).
- Daarbij: bij "Aan tafel" staat voor een Peetvader "Onderbaas: Vrij. Een stoel kan vanaf Rechterhand." zonder knop om te
  gaan zitten. Het duel om de Baas zegt in de uitleg "Zes rondes tegen de andere familie" terwijl je tegen je eigen Baas speelt.
- Verwacht: alle eisen op de kaart met wat je al hebt ("1.000 klussen, jij 30"), knop uit met reden; 409 of 422 in plaats van
  403; een stoelknop of een zin waarom het niet kan.
- Schermafdruk: `kladmap/h04-fam-403.png`, `kladmap/h05-fam-lid.png`, `kladmap/h06-duel.png`.
- Pakket: schermen jij (familie), server (familie), minigames (tekst slag).

### 9. Brede schermen: lege vlaktes en ongelijke kolommen
- Waar: 1440 × 900.
- Familie (zonder familie): de kaarten staan in twee kolommen tot x = 930, de rechter 470 px is over de hele hoogte
  (2.600 px) leeg. Met familie: rechts alleen "Aan tafel" en "Familiekas", daaronder weer leeg.
- Ranglijst: met een korte lijst staat links een lege vlakte; rechts herhaalt "Jouw plek" dezelfde drie spelers in een
  smallere kolom, waar de namen worden afgekapt ("Test…", "Peetva…"). Op hetzelfde scherm staat jouw XP als 27.040 (lijst) en
  27.047 (rivalen).
- Casinokaart: de linker kolom "Wat je kaart geeft" begint onder de rechter, met een gat ernaast; het casino gebruikt
  andere marges (276 tot 1409) dan de rest (282 tot 1401), de inhoud verspringt bij het wisselen.
- Bezit op 1024: de lijst staat links, de rechterkolom is na het scrollen leeg.
- Lange regels: Auto's ±150 tekens per regel, Achtergrond ±160, Lidmaatschap ±125 op 1440.
- Schermafdruk: `kladmap/r1440n-gratis_game_jij_familie.png`, `kladmap/h05-fam-lid.png`, `kladmap/r1440n-gratis_game_jij_ranglijst.png`, `kladmap/r1440n-gratis_game_casino_kaart.png`, `kladmap/v10-koop-venster.png`.
- Pakket: schermen jij (familie, ranglijst), casino, schermen geld (bezit), straat (auto's).

### 10. Kansen en buit verschillen tussen Start, lijst en klusblad
- Waar: Start "Doe een klus", Straat › Klussen, klusblad. Tester_gratis en Tester_hr.
- Wat ik zag: Wapenlading op Start "58% kans, € 3.400 tot € 6.700", in de lijst "90%, € 3.400 tot € 6.700", in het blad
  "90%, € 2.890 tot € 8.375". Ladingdiefstal: lijst € 1.500 tot € 2.900, blad € 1.275 tot € 3.625 (de bandbreedte met het spel,
  zonder dat te zeggen). De knop "Rennen, 45% kans" en daarna "Je vluchtkans was 34%".
- Verwacht: overal dezelfde getallen, of het label zegt wat het is ("met het spel € 1.275 tot € 3.625").
- Schermafdruk: `kladmap/g04-start.png`, `kladmap/g05-klus-open.png`, `kladmap/g13-truck-blad.png`, `kladmap/g17-rennen-uitslag.png`.
- Pakket: schermen straat, schermen start.

### 11. Huurmoord: je neemt een contract aan zonder kans, buit of echte duur te zien
- Waar: Straat › Huurmoord, blad van een contract. Tester_vip.
- Wat ik zag: "Gelukt: zwart geld en veel XP" en "Voorbereiding 16 min tot 48 min", terwijl dit contract (c08) altijd 36 min
  duurt en de server de kans (62%) wel meestuurt. Na de klus staat de kop "Ze komen verhaal halen" twee keer onder elkaar.
- Verwacht: zoals bij klussen: kans, buit van tot, de vaste voorbereidingstijd voor jouw lidmaatschap.
- Schermafdruk: `kladmap/v13-hm-blad.png`, `kladmap/v17-hm-na.png`.
- Pakket: schermen straat (huurmoord).

### 12. Minigame laadt soms niet: "Het spel kon niet laden"
- Waar: Bajes (Wasserij), Familie (Duel). 4 van de 17 keer dat de minigame-bundel werd opgehaald.
- Wat ik zag: `GET /b/mg.<hash>.js` 404 en "Refused to execute script ... MIME type text/plain". Na herladen werkte het meestal.
  Oorzaak: met OW_DEV=1 bundelt de server opnieuw zodra een bestand verandert (andere pakketten werkten tegelijk); de pagina
  vraagt de hash van een paar seconden eerder. In productie gebeurt hetzelfde bij een uitrol terwijl iemand speelt.
- Verwacht: de vorige bundel nog even serveren, of de pagina haalt bij 404 de nieuwe naam op en probeert opnieuw.
- Schermafdruk: `kladmap/g23-wasserij-uitleg.png` (eerste poging).
- Pakket: server (bundel), kern.

### 13. Cijfers in bedragen ogen gespatieerd ("€ 3 . 712", "Borg betalen : €")
- Waar: knoppen en klusregels met `font-variant-numeric: tabular-nums` (Schibsted Grotesk), alle thema's.
- Wat ik zag: de punt en de dubbele punt krijgen de breedte van een cijfer: "€ 1 . 500 tot € 2 . 900", "Borg betalen : € 3 . 712".
  Bij miljoenen wordt dat met elke extra punt rommeliger.
- Verwacht: tabelcijfers alleen in kolommen die onder elkaar moeten staan; in lopende tekst en knoppen gewone cijfers.
- Schermafdruk: `kladmap/g20-borg-zoom.png`, `kladmap/g06-klussen-vol.png`.
- Pakket: kern (css).

### 14. Kleinere tekstfouten en tegenstrijdigheden
- Start: "Je hebt energie voor ongeveer 35 klussen" rekent met de goedkoopste klus (5 energie, rang 0); de klus die
  eronder wordt aangeraden kost 13 tot 24, dus ±8 tot 13 klussen (`public/klik/src/paginas/start.js` regel 282). Alle accounts. `kladmap/g04-start.png` [schermen start]
- Uitslag Route: kop "Dat ging mis, 0 van 100" en in hetzelfde venster "+€ 4.078, Gelukt. Je buit". `kladmap/g10-route-uitslag.png` [minigames]
- Klusblad smokkel: "Gaat het mis, dan ben je alleen je energie kwijt" met "plus € 1.800 inleg" eronder (tijdens de zachte start). `kladmap/g05-klus-open.png` [schermen straat]
- Tijden in drie vormen: "7:35 wachten", "daarna 5 min 25 s wachten", "Opnieuw over 7:10". [schermen straat]
- Portret in de HUD (schermlezer): "92 procent naar Haal ster 1." en bij Gratis "20 procent naar Soldaat" terwijl het blok ernaast "0 van 2.000 XP, 0%" (de stap) zegt. [kern]
- Uitlegballon "Tik erop en je gaat er meteen heen" op een computer. `kladmap/g11-na-klus.png` [kern]
- Peetvader: "Elke stap en ster geeft je wat meer buit" terwijl FEITEN §2 zegt dat de stapbonus sinds M2-25 uit staat; nagaan welke geldt. `kladmap/h01-start-1440dag.png` [schermen start, server]
- Dagdoel: kaart "10 punten", melding na ophalen "20 punten" (inhaalbonus, niet uitgelegd op de kaart). `kladmap/g25-doel-opgehaald.png` [schermen jij]
- Ranglijst: de meldknop is een waarschuwingsdriehoek zonder zichtbare tekst naast elke speler; het oogt alsof die speler verdacht is. `kladmap/r1440n-gratis_game_jij_ranglijst.png` [schermen jij]
- Wie ben jij: straatnaamvoorstel "Nora de Kraai" bij een mannelijk figuur. `kladmap/g01-wiebenjij.png` [schermen jij]
- Na 15 minuten spelen 9+ meldingen in de bel (elke klus is een melding). [kern]

### 15. Console en verzoeken
- Geen JavaScript-fouten op alle 22 pagina's, drie accounts, vier maten en twee thema's.
- `POST /api/spel/bewaar` 409 (rev): 32 van 130 keer, steeds direct na een herlaad of `goto` (de keepalive-bewaring van de
  vorige pagina en de eerste van de nieuwe botsen). De speler merkt niets, maar het geeft een consolefout per herlaad. [kern]
- `POST /api/familie/kies` 403 bij een spelregel (punt 8). [server]
- `GET /b/mg.*.js` 404 (punt 12). [server]
- Roulette: waarschuwing "AudioContext was not allowed to start" bij openen zonder klik. [casino]

### 16. Toetsenbord en toegankelijkheid: grotendeels goed
- Goed: "Naar de inhoud" werkt; elk element heeft een zichtbare focusring (goud met donkere rand, Dag en Nacht); klusrij →
  Enter opent het blad met de focus op de titel; spel of snel kiezen met pijltjes (radio); vensters (Weggaan, Meldingen)
  vangen de focus, beginnen op Annuleren, sluiten met Escape en geven de focus terug; alle gespeelde minigames
  (Route, Rennen, Wasserij, Opdracht, Slag, Kluis kraken) zijn volledig met toetsen te spelen en noemen hun toetsen in de
  uitleg; Escape pauzeert. Contrast: geen tekst onder 4,5:1 gevonden op Start, Klussen, Bank, Doelen, Lid (Dag en Nacht).
- Mis: na "Kopen" bij Bezit verdwijnt de knop en valt de focus op `body`; de volgende Tab begint bovenaan de pagina.
  Kopen van een zaak van € 1,18 mln gebeurt zonder vraag (verkopen heeft er wel een). `kladmap/v10-koop-venster.png` [schermen geld]
- Mis: Escape in de pauze van een minigame hervat niet (alleen Enter op Verder); de uitleg zegt "Escape of P: pauze". [minigames]
- Mis: na Beginnen springt Tab van het blad naar `body` en dan naar de zijbalk; de rest van de klussenlijst onder de gekozen
  rij sla je zo over. [schermen straat]

## Niet getest of maar half

- Mobiel (dat doet A2-10). Beurs kopen en verkopen, deposito's, lenen, panden met zwart deel, auto's stelen, werk en
  dealen heb ik bekeken maar niet doorgespeeld. Slag in de oorlog (begon pas na 3 uur). Wraak na de huurmoord.
- De Pixelstad (dicht tot 25 december).
- Mijn accounts zijn nieuw met een gezette stand: Mo's opdrachten voor nieuwe spelers ("Kies je achtergrond") en
  "Je eerste buit!" zijn daardoor te zien; dat is geen fout van het spel.

## Oordeel

Nog niet klaar om aan de eigenaar te laten zien als "af"; het fundament is goed (geen consolefouten, toetsenbord en
focus netjes, lidmaatschapsgetallen kloppen met FEITEN), maar een gevorderde speler stuit binnen een half uur op getallen
die elkaar tegenspreken. Eerst: (1) celtijd één getal laten zijn en de reden juist (punt 1), (2) de XP met extra XP
tonen (punt 3), (3) Start en HUD op 1024 repareren voor grote bedragen (punten 4 en 5), (4) een plafond of
waarschuwing voor de 5% inbeslagname en de vermogensbelasting (punten 2 en 6). Daarna familie-eisen op de kaart en de
lege rechterhelft op 1440; het late spel heeft vooral een doel voor geld nodig voordat de eigenaar het als High roller speelt.
