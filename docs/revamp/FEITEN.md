# Feiten: de gedeelde getallen en namen

Dit is de ene bron van waarheid voor alles wat in meer dan één ontwerp of meer dan één stuk code voorkomt. **Bouwers lezen dit
bestand eerst.** Zegt een ontwerp iets anders, dan geldt dit bestand en staat het verschil in `ontwerp/bespreking/09-dwars.md`.
In de code komen deze getallen uit één plek (kolom "In de code"); nergens een tweede kopie.

Bron: 01 tot 08 = ontwerp versie 2, b01 tot b08 = bespreking, D = regel in 09-dwars, A tot K = besluit van de groepseigenaar.
Wie een getal wil veranderen, verandert het hier en in de genoemde code in dezelfde commit, met `npm test` groen.

---

## 1. Eenheden en tijd

| Feit | Waarde | Bron | In de code |
|---|---|---|---|
| Rangwaarde (buit per energiepunt van de beste klus) | `W(r) = 10 × 1,3^r` euro | 01 §0 | `gedeeld/regels/eenheden.js` |
| Uurinkomen | `U(r) = 60 × W(r)` | 01 §1 | idem |
| Daginkomen | `I(r) = 1.000 × W(r)` | 01 §1 | idem |
| XP per energiepunt | `X(r) = 1,12^r` | 01 §1 | idem |
| Geen andere `x^rang` | alleen `W` en `X` | 01 §0 | test |
| Spelgeld | **hele centen**, `BIGINT`, plafond **1e15 cent** per saldo (besluit van de groepseigenaar; migratie 011) | B, D22 | `gedeeld/regels/eenheden.js` (`PLAFOND_CENT`), afgedwongen in `server/lib/boek.js` |
| Startgeld | **€ 250 contant** (zwart) = 25 × W(0), bij registreren geboekt als soort `start`; gelijk voor iedereen | D102, eenvoudronde 19 dec | `gedeeld/regels/eenheden.js` (`STARTGELD_CENT`), geboekt in `server/lib/beginstand.js` |
| Casino-inzet | hele euro's (ladder 1, 2, 5, 10, 20, 25, 50, 100, …), uitbetaling in centen | 07 §2 | `gedeeld/casino/casino-data.js` |
| Echt geld | centen, `INT` | 02 §7.1 | `server/lib/betaal/` |
| Koersen | `DECIMAL(20,4)` | 02 §7.1 | schema |
| Dagwissel | **05:00 Europe/Amsterdam** voor alles | 01 §1 | `gedeeld/tijd.js` |
| Week | maandag 05:00 | 01 §1 | idem |
| Seizoen | 8 weken, data vooraf bekend; het eerste begint maandag 4 januari 2027 om 05:00 | 01 §2.1, b01 §12, eigenaar | idem (`seizoen(ms)`) |
| Klok in de browser | `performance.timeOrigin + performance.now() + verschil`; `Date.now()` alleen in `klok.js` | 02 §3.6, D35 | `klik/src/kern/klok.js` |
| Zichtbare tijd in de stad | speltijd, 1 speldag = 4 echte uren (licht, roosters); telt nergens voor geld of doelen | b05 §7 | `public/stad2/src/kern/` |
| Markttik | **60 s** (`MARKT_TIK_S`) | B | `server/taken/markt-tik.js` |
| Opslag koersen | 1 m 48 uur, 15 m 30 dagen, 1 d altijd | 02 §6.4 | idem |

| r | 0 | 2 | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 | 19 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| W(r) € | 10 | 17 | 29 | 48 | 82 | 138 | 233 | 394 | 665 | 1.125 | 1.462 |
| U(r) € | 600 | 1.014 | 1.714 | 2.896 | 4.894 | 8.272 | 13.979 | 23.624 | 39.925 | 67.473 | 87.715 |
| I(r) € | 10.000 | 16.900 | 28.561 | 48.268 | 81.573 | 137.858 | 232.981 | 393.738 | 665.417 | 1.124.554 | 1.461.920 |

(b01 §18.1; de code rekent exact en rondt pas af bij weergave.)

## 2. Rangen en XP

20 rangen met elk 5 stappen; spelerstekst "Sjacheraar, stap 3 van 5". Dagen gelden voor wie 5 keer per dag zijn tank leegspeelt.
Bron: 01 §3, b01 §18.2.

| # | Rang | XP | Gratis | VIP | High roller | Nieuw op deze rang |
|---|---|---|---|---|---|---|
| 0 | Groentje | 0 | start | start | start | 3 klussen, betaalrekening, baantje, dagdoelen |
| 1 | Straatschoffie | 90 | 15 min | 15 min | 15 min | training, kliniek, kluis thuis (de proefrit in de Pixelstad pas na `STAD_OPENT`) |
| 2 | Loopjongen | 250 | 60 min | 35 min | 35 min | eerste zaken, Ome Kees, dealen, familie, sparen, casino (18+) |
| 3 | Sjacheraar | 1.000 | 1e avond | 1e avond | 1e avond | auto stelen, crypto, deposito's, proefweek High roller |
| 4 | Dief | 5.000 | dag 3 | dag 2 | dag 2 | woekeraar, auto met papieren |
| 5 | Inbreker | 7.000 | dag 4 | dag 3 | dag 2 | zaken rij 2, aandelen |
| 6 | Boef | 9.500 | dag 5 | dag 4 | dag 3 | vastgoed |
| 7 | Ritselaar | 13.500 | dag 7 | dag 5 | dag 5 | reizen naar Kluiszaal en Landhuis |
| 8 | Gangster | 18.000 | dag 9 | dag 7 | dag 6 | zaken rij 3, invloedklussen |
| 9 | Handhaver | 25.000 | dag 12 | dag 9 | dag 8 | straatdealers |
| 10 | Soldaat | 35.000 | dag 15 | dag 12 | dag 10 | huurmoorden: tab Huurmoord verschijnt en de contracten gaan open |
| 11 | Luitenant | 48.000 | dag 19 | dag 15 | dag 13 | zaken rij 4, lening bij de bank |
| 12 | Huurmoordenaar | 66.500 | dag 24 | dag 20 | dag 17 | |
| 13 | Kapitein | 91.500 | dag 29 | dag 24 | dag 20 | Kluiszaal-klus |
| 14 | Capo | 126.500 | dag 35 | dag 29 | dag 24 | zaken rij 5, Landhuis-klus |
| 15 | Rechterhand | 173.500 | dag 42 | dag 34 | dag 29 | Onderbaas-stoel |
| 16 | Onderbaas | 239.500 | dag 50 | dag 41 | dag 35 | vrijhavenkluis |
| 17 | Schaduwbaas | 330.500 | dag 60 | dag 49 | dag 42 | zaken rij 6 |
| 18 | Consigliere | 457.000 | dag 71 | dag 58 | dag 50 | |
| 19 | Peetvader | 630.000 | dag 85 | dag 70 | dag 59 | stappen tot 845.000 XP, daarna een ster per 60.000 XP |

- Stap k van rang r begint op `xp[r] + (k−1)/5 × (xp[r+1] − xp[r])`; Peetvader stap 1 tot 5: 630k / 673k / 716k / 759k / 802k (XP-tabel × 1,07 vanaf Dief sinds M2-25, §13).
- Buitbonus per stap boven de rang van de klus: sinds M2-25 `STAP_MAX` = 0 (was +2% per stap, hooguit +40%, 01 §3); vakmanschap, kleding, familie en achtergrond samen hooguit +10% (`BONUS_MAX`, kans.js, §13).
- XP zonder energie telt volledig tot `0,4 × 1.000 × X(r)` per dag, daarboven voor 25%; nooit XP voor kopen (01 §3).
- Sterren na Peetvader: 1 tot 10 elk +0,5% buit binnen het buitplafond ×2,0 (01 §3).
- In de code: `gedeeld/regels/rangen.js`.

## 3. Lidmaatschap

### 3.1 Energie en timers per lidmaatschap

**De lijn (besluit eigenaar en groepsleiding 19 dec):** Gratis 100%, VIP 120%, High roller 140% (`LID.lijn` = 1 / 1,2 / 1,4).
Verdiensten maal de lijn: geld per gelukte klus (`K.buit` met `o.lijn`), loon per uur, casinogrenzen en witwasplafond. Alles
wat duurt, duurt gedeeld door de lijn: factor `L` = 1 / 0,833 / 0,714 waar "×L" staat. Energie (aanvulling en tank) maal
`LID.energie` = 1 / 1,1 / 1,2: de enige afwijking, zodat geld en tempo samen niet verdubbelen. XP en kans per klus zijn
gelijk. Was ×0,8 / ×0,65, energie 125 / 150% en gelijke buit. Afleiding en simulatie: `docs/revamp/bouw/lid-lijn.md`.

| | Gratis | VIP | High roller | Regel |
|---|---|---|---|---|
| Energie erbij | 1 per 60 s (60 per uur) | 1 per 54,5 s (66 per uur) | 1 per 50 s (72 per uur) | beginnersdag (eerste 24 uur) 3 × zo snel |
| Basistank (3 uur aanvulling) | 180 | 198 | 216 | + 1 per rang (max 19) + Conditie 2 per niveau (max 50) + woning (0 tot 60) |
| Pot Uitgerust | tot 3 volle tanks | idem | idem | klus-XP +50% zolang de pot niet leeg is, geen geld; tot 1 tank kost elk energiepunt 1 uit de pot, daarboven 0,4 |
| Opkikkers samen per dag | 180 energie | 180 | 180 | koffie +15 (4×), broodje +30 (2×), sauna +60 (1×), thuis uitrusten 5 tot 20% van de tank (1 per 3 u); prijs 0,5 × W(r) per punt, zwart |
| Weekendje weg | tank vol, 1 per 7 dagen | idem | idem | 0,3 × I(r) |
| Klus-wachttijd | 15 s | 12,5 s | 10,7 s | ×L, alleen die klus (eenvoudronde 19 dec; was 1:00 tot 18:00) |
| Cel | 1 tot 60 min | ×0,833 | ×0,714 | begrensd op 60 min |
| Ziekenhuis | 20 min | 16:40 | 14:17 | ×L |
| Hitte −1 | 120 s | 100 s | 86 s | ×L |
| Training per niveau | 10 tot 70 min | 8:20 tot 58:20 | 7:09 tot 50 min | ×L |
| Oefenen bij een training (1× per niveau) | score ≥ 0,5: een derde van de resterende tijd eraf; lager: 10%; overslaan: niets | idem | idem | nooit het hele niveau in één keer (besluit groepseigenaar 12 dec; `server/routes/training.js` `OEFEN`) |
| Trainingsplekken / wachtrij | 1 / 0 | 2 / 1 | 3 / 2 | vast voordeel |
| Baantjes tegelijk | 1 | 1 | 2 | 1, 2, 4 of 8 uur; plafond 14 uur per dag voor iedereen |
| Loon per uur | 8,3 × W(r) | × 1,2 | × 1,4 | `LID.loon` (was gelijk) |
| Geld per gelukte klus | K.buit | × 1,2 | × 1,4 | `o.lijn` in `gedeeld/regels/kans.js`, ook in buitMax en de bewaker (was gelijk) |
| Reizen tussen stadsdelen (OV / eigen auto) | 5 / 3 min | 4:10 / 2:30 | 3:34 / 2:09 | ×L |
| Reizen naar Kluiszaal of Landhuis | 45 min | 37:30 | 32:09 | ×L (was 36 en 15 min) |
| Witwassen zaak / Kees / kassa / auto / crypto | 60 / 30 / 30 / 120 min / 6 u | ×0,833 | ×0,714 | kassa = fiches wisselen (`witwasKassa`) |
| Kas van zaken vol na | 12 u | 18 u | 24 u | zelfde netto per dag |
| Gezondheid +1 | 60 s | 60 s | 60 s | |
| Outfit telt mee na | 60 s | 60 s | 60 s | vastgelegd bij klusstart (06 §6.8) |
| Peetvader bij regelmatig spelen | ±12 weken (dag 83,5) | ±11 weken (dag 77,3) | ±10,4 weken (dag 72,5) | simulatie 19 dec, gewone speler |

In de code: `gedeeld/regels/lid.js` (`LID`) en `gedeeld/regels/tijden.js` (`TIMERS`); elke timer staat er één keer.

### 3.2 De menukaart

Eén tabel `LID` voor spel, site, mails en voorwaarden. Bron: 01 §13 met D41 tot D56, 05 §11.2, 06 §6.8, 07 §6, C.

| | Gratis | VIP | High roller |
|---|---|---|---|
| **Tempo** | | | |
| De lijn | 100% | 120% | 140% |
| Geld per klus en loon per uur | 100% | 120% | 140% |
| Wachttijden | 100% | 83% ("17% korter") | 71% ("29% korter") |
| Energie per uur (basistank) | 60 (180) | 66 (198) | 72 (216) |
| XP-boost +25%, 30 minuten | 1 per week (reeks) | idem | idem (was 1 en 2 per dag) |
| **Gemak** | | | |
| Trainingsplekken / wachtrij | 1 / 0 | 2 / 1 | 3 / 2 |
| Baantjes tegelijk | 1 | 1 | 2 |
| Kas van zaken vol na | 12 uur | 18 uur | 24 uur |
| Zwart vanzelf naar de kluis, deposito vanzelf verlengen | nee | ja | ja |
| Meldingen kas vol, deposito klaar, koersalarm | nee | ja | ja |
| Koersen terugkijken | 1 dag | 7 dagen + koersalarm | 30 dagen + alarm + limietorders |
| Geldstromen terugkijken | 7 dagen | 30 dagen | 90 dagen + export |
| **Outfits bewaren** | **2** | **4** | **6** (en kiezen in het klusvenster met één tik) |
| Dagdoelen ruilen per dag | 1 | 2 | 3 |
| Depositoplekken (zelfde totaalplafond) | 2 | 4 | 6 |
| Garage | 4 | 8 | 12 |
| Witwasplafond per dag | ×1 | ×1,2 | ×1,4 |
| **Casino** | | | |
| Inzetlimiet, max uitbetaling, dagwinst, dagverlies | ×1 | ×1,2 | ×1,4 |
| Uiterlijk | | gouden rand, VIP-fiches | zwarte rand, eigen fiches, lakenkleur |
| **Pixelstad** | | | |
| Toegang | kijkmodus (60 s), één proefrit (vanaf Straatschoffie), één proefweek | hele stad, 14 wijken | plus Polderveld en Privéhaven |
| Plekken met een deur | in de proefrit Tunnelbuurt en Stationskwartier | 58 | 68 plus 6 achterkamers |
| Klussen in de stad | winkeldief in de proefrit | 60 + 12 huurmoordcontracten + familiemissies | plus 12 Kroonklussen en de Kroonklus van de dag (72) |
| Verhaalmissies | A1 in de proefrit | 24 (A, B, C, finale), D1 één keer als gast | 32 (plus lijn D) |
| Dagdoelen en contracten | 3 en 3, klikspel | 3 en 3, tot 2 dagdoelen als stadsvariant | plus het Kroon-contract |
| Wijken tegelijk | | 3 | 5 |
| Crew op een klus | | 1 | 2 |
| Vervoer | | fiets, scooter, eigen auto's, sloep, trein, pont, watertaxi, taxi | plus speedboot, jacht, sportauto's, motor, helikopter |
| Trein en watertaxi | | 1 × W(r) per rit | gratis |
| Schuilplaatsen | | 2 te huur + verdiende | 4 te huur + penthouse, suite, jacht |
| Kleding | winkels | winkels | plus eigen lijn in De Kroon (zelfde plafonds) |
| Label bij je naam | | VIP | High roller |
| **Gelijk voor iedereen** | kans en XP per klus, pakkans, de kans in minigames, kansen en uitbetaling in het casino, winkelprijzen, één ranglijst, rente, plafonds van bank en beleggen, 9 zaken, 5 panden, 3 straatdealers, kledingplafonds, startgeld, het verhaal De Bezorger | | |

Regels: lidmaatschap de eerste 3 dagen niet ongevraagd, daarna hooguit één rustige vermelding per dag, nooit na verlies,
arrestatie of een mislukte klus, nooit in een minigame (01 §13, 03 §4.9). Na afloop verdwijnt niets (05 §11.4, D52).

### 3.3 Prijzen (voorstel aan de opdrachtgever)

| | VIP | High roller | Bron |
|---|---|---|---|
| Per maand | € 5,99 | € 7,99 | D |
| Jaar (tien maanden) | € 59,90 | € 79,90 | D |
| Losse maand zonder verlenging | € 5,99 | € 7,99 | D |
| Verschil per maand | € 2 | | "Voor € 2 per maand meer heb je alles" uit `LID` |
| Proefweek | | 7 dagen, één keer per account, vanaf Sjacheraar, zonder betaalgegevens, zonder aftelklok | D, D45 |
| Plannen fase 1 (los kopen via iDEAL) | `vip_maand_los`, `vip_jaar_los` | `hr_maand_los`, `hr_jaar_los` | H, D28 |
| Plannen fase 2 (abonnement, incasso) | `vip_maand` | `hr_maand` | 02 §6.6 |
| Geen | kwartaal, 3 maanden, dag- of weekpas, levenslang, losse extra's | | D |
| Betalen | vanaf 18 jaar, met bevestigd e-mailadres; prijzen inclusief btw, overal "per maand" | | 08 §9 |
| Herroepen | 14 dagen, terug naar rato: `terug = bedrag − ceil(bedrag × gebruikte dagen / dagen in de periode)` | | 08 §9, D29 |
| Coulance mislukte incasso (fase 2) | 7 dagen | | 02 §6.6, D30 |
| Upgrade in fase 1 | resterende VIP-dagen × 5,99 / 7,99 als High roller-dagen | | D55 |

## 4. Limieten

| Wat | Grens | Bron |
|---|---|---|
| Spaarrekening | 0,10% per dag over het laagste saldo, tot 10 × I(r) | 01 §9.1 |
| Deposito's | 1 dag 0,20% · 3 dagen 0,75% · 7 dagen 2,10% · 14 dagen 4,90%; minimaal € 1.000; samen ≤ 15 × I(r) | 01 §9.2 |
| Lening bank | vanaf Luitenant, 40% van het onderpand, 0,70% per dag, 14 dagen, 1 tegelijk | 01 §9.3 |
| Woekeraar (Ome Sjors, De Haak) | vanaf Dief, 3 × I(r) zwart, 2% per dag, 7 dagen | 01 §9.3, D92 |
| Beleggen | samen ≤ 20 × I(r), per product ≤ 5 × I(r); memecoin ≤ 1 × I(r) | 01 §9.5 |
| Kosten handel | 0,5% (aandelen, obligatie), 1% (crypto) | 01 §9.4 |
| Afwijking koers bij handelen | 2% van `prijs_gezien`, anders 409 | 02 §6.4, D36 |
| Rendementsladder (per dag) | sparen 0,10 < deposito 0,20-0,35 < obligatie 0,25 < aandelen 0,30-0,60 en vastgoed ±0,55 < zaken 6-12% < leenrente 0,70 | 01 §9 |
| Zaken | 18 in 6 rijen, **max 9 voor iedereen**; prijs `2 × I(rang van de rij) × (1 / 1,25 / 1,5)`; terugverdienen 16 tot 32 dagen (was 8 tot 16); niveau 2 en 3 kosten 2 en 4 × de prijs voor 1,25 en 1,5 × het netto (was 1,5 en 3 voor 1,5 en 2; M2-25, §13) | 01 §9.8 |
| Panden | **max 5 voor iedereen**; 4% overdracht, 1% notaris, 72 uur houden | 01 §9.9 |
| Vermogensbelasting | 0,3% per dag tussen 30 × I(r) en 150 × I(r), 0,6% daarboven | 01 §9.10 |
| Kluis thuis | niveau 1-5: € 10.000 / 100.000 / 1 mln / 10 mln / 50 mln | 01 §8 |
| Witwassen | nooit onder 12%: ontvangen wit ≤ 0,88 × ingelegd zwart | 01 §10, D37 |
| Witwasroutes | zaak 15% (Handel tot −3 punten), Ome Kees 35% tot 25%, kassa "Fiches wisselen" 12% met plafond `min(20 × verwacht verlies vandaag, 0,5 × I(r) × lidK)`, crypto ≥ 12%, vastgoed ≥ 12%, auto met papieren 25% | 01 §10, 07 §5.4 |
| Codes | promocode `geld` ≤ € 1.000, `lid` ≤ 7 dagen, `spul`; cadeaucodes `OW-XXXX-XXXX-XXXX` | 02 §6.7, D39 |
| Klus starten | 1 per 2 s, 1 open ticket; ticket na 15 min dicht met s = 0,2 | 02 §6.2 |
| Casino tempo | 1,0 s van start tot start per account, Hoogvlieger 4 s, Mijnenveld 2 s; automatisch hooguit 25 rondes | 07 §13 |
| Casino maxUit | 25 × U(r) × lidK (alleen nog als getal in de limieten; de inzet volgt de rij hieronder) | 07 §5.3 |
| Casino maxInzet | sinds 19 december (slotblik S6): `min(€ 50.000, max(RANG_DRAAI[r], kaart.draai) × KAART_FACTOR[spel] × lijn)`; RANG_DRAAI € 50 tot € 5.000, lijn 1 / 1,2 / 1,4; de hoogste inzet is ook buiten de ladder te kiezen | casino-data.js |
| Casino winst per draai | slots hooguit € 25 mln (`MAX_WINST`, als lagere maxWin in de motor) | casino-data.js |
| Casinokaart | telt verwacht verlies / 4% (huisvoordeel slots), × lijn; drempels × max(1, 100 × RANG_DRAAI[r] / € 25.000), elk niveau minstens 100 draaien op zijn inzet; nooit omlaag | casino-data.js |
| Casino minInzet | `max(€ 1, 0,0005 × U(r))` | 07 §5.3 |
| Casino dagwinst / dagverlies | 1 × I(r) × lidK / 2 × I(r) × lidK; eigen grens standaard 0,5 × I(r) | 07 §5.3 |
| lidK | 1 / 1,2 / 1,4 (de lijn, 19 dec) | C |
| Kleding | zie §8 | 06 §6.2 |
| Registreren | 10 per uur per IP (/64), 200 per uur voor de site | 08 §8, D32 |
| Inloggen mislukt | naam+IP 5 per 15 min, naam 30 per uur, IP 100 per dag | 02 §8.4 |
| Wachtwoord | 10 tot 64 tekens, niet in de lijst van 10.000, niet de naam | 02 §8.2, 08 §8 |
| Gebruikersnaam | 3 tot 20 tekens, letters, cijfers en `_`; alleen om in te loggen | 08 §8, D105 |
| Straatnaam | 3 tot 16 tekens, letters met accent, cijfers, spatie, `'` en `-`; uniek op de genormaliseerde sleutel; gratis eens per 30 dagen | 06 §5.5 |
| Leeftijd | account vanaf 16, casino en betalen vanaf 18; telt vanaf de eerste dag van de maand na je geboortemaand | 08 §8, G, D106 |
| Stand `S` | doel 16 KB, hard 64 KB; verhaalstand ≤ 1 MB | 02 §3.1 |

## 5. Klussen

### 5.1 Soorten

60 klussen, 3 per rang, 6 soorten; in de stad dezelfde 60 op 8 motoren, plus 12 Kroonklussen voor High roller. Bron: 01 §6, F.

| Soort | Aantal | Basiskans | Energie | Buit per energie (eenvoudronde 19 dec) | Bij mislukken | Opgepakt bij s = 0,5 (bij de energie van 01) |
|---|---|---|---|---|---|---|
| straat | 7 (rang 0-4) | 72-80 | ×0,9 | ×0,82 W | korte cel (ook rang 0 en 1, na de zachte start) | 35% |
| kraak | 12 | 58-66 | ×1,0 | ×0,81 W | cel | 55% |
| geweld | 12 | 52-60 | ×1,1 | ×0,84 W | cel ×1,5, gezondheid eraf (15 bij de energie van 01) | 65% |
| fraude | 11 | 68-70 | ×1,0 | ×0,80 W | aangifte, boete 0,5 × gemiddelde buit na 24 u | |
| smokkel | 9 | 58-66 | ×1,1 | ×0,86 W | inleg (35%) kwijt | 50% |
| invloed | 9 (vanaf 8) | 65-67 | ×1,2 | ×0,85 W | steekpenning (25%) kwijt, FIOD +25 (bij de energie van 01) | |

Eenvoudronde 19 december (pakket E2, tabel in `docs/revamp/bouw/overleg/eenvoud.md`): meer klussen per uur, je spel beslist.
- Energie per klus `max(3, afronden((3,6 + 0,15 × r) × soortfactor))`: 3 tot 8 (was 5 tot 24). Buit en XP volgen de energie,
  dus inkomen en XP per uur blijven gelijk. Hitte, de kans om opgepakt te worden, schade en FIOD per klus schalen met het
  deel `en / ((5 + 0,8 × r) × soortfactor)`, zodat ze per energiepunt blijven zoals 01 ze ijkte. Wachttijd 15 s, alleen die klus.
  Cel `(2 + 1,6 × r) × soort.cel × 0,55` minuten, minstens 1, hooguit 60.
- XP per klus `max(7, afronden(max(en, 5) × X(r)))`; factor `0,66 + 0,2 × s` (was 0,9), Snel 0,66; mislukt × 0,25.
- Kans: Snel (`kansVoor`) `54 + ½ × (basis − 64)` + de termen van 01 (rang, sterren, training, kleding, ...), begrensd 5..90:
  48 tot 62% op eigen rang. Met spel `kansVoor + (100 − kansVoor) × (s − 0,3) / 0,55`, begrensd 5..95: vanaf s = 0,85 95%,
  onder s = 0,3 lager dan Snel. Niets doen (s onder 0,15, weglopen, opgeven, te laat): kans 0, nooit buit.
  Buit × `(0,97 + 0,2 × s)`, Snel × 1,0. Pechbuffer +6 na 2 keer mis. Snel kan altijd, ook bij de eerste klus (D57).
- Zachte start: de eerste 5 klussen geen boete en geen cel, buit uit 10 tot 15 × W van de klusrang (rang 0: € 100 tot € 150,
  rond de helft van het startgeld). Daarna kan elke klus met een celstraf ook op rang 0 tot de cel leiden (vluchten, advocaat
  of meegaan). Geen boete of wegsturen meer op rang 0 en 1.
- Achtergrond: term 0..4, alleen op de eigen klussoort, buiten het kledingplafond (06 §7, D58).
- In de stad: buit per energiepunt gelijk aan het klikspel, geen factor; missiescore
  `s = 0,5 × minigame + 0,3 × (1 − piek gezien-meter / 100) + 0,2 × (zonder fout weg)` (05 §3.1, D50).
- In de code: `gedeeld/regels/misdaden.js` (de 60 rijen uit 01 §6.3), `gedeeld/regels/kans.js`, stad in
  `public/stad2/src/data/klussen-stad.js`.

### 5.2 Klusnamen die veranderen (besluit J)

De ids blijven; alleen de naam die de speler ziet verandert. De rest van de namen staat in 01 §6.3.

| id | Was | Wordt | Speelt in de stad bij |
|---|---|---|---|
| zakkenrollen | Zakkenrollen op de Dam | Zakkenrollen op het Damplein | Damplein, Lichtkwartier |
| envelop | Envelop afleveren in Noord | Envelop naar de Overkant | pont naar de Overkant |
| villa | Villa leeghalen in Wassenaar | Villa leeghalen aan de Rijnoever | villapark Rijnoever |
| zuidas | Kantoor leeghalen op de Zuidas | Kantoor leeghalen op de Zuidkant | Atrium |
| uithalen | Uithalen in de Waalhaven | Uithalen in de Wielhaven | Containerterminal |
| juwelier | Juwelier in de P.C. Hooft | Juwelier aan de Regentengracht | Juwelier Van Gelder |
| wapenlading | Wapenlading uit de Balkan | Wapenlading van de vrachtboot | Wielhaven → Overkant |
| goudtransport | Goudtransport op Schiphol | Goudtransport op Polderveld | platform Polderveld |
| sigaretten | Sigarettenlading uit Polen | Sigarettenlading over de Ring | Truckparking → Rijnstad-Zuid |
| antwerpen | Diamantroof in Antwerpen | Diamantroof in de Kluiszaal | reis-set Kluiszaal |
| londen | Veilinghuis in Londen | Veilingavond op het Landhuis | reis-set Landhuis |
| monaco | Superjacht uit Monaco | Een superjacht stelen | Cruiseterminal → de Maas |
| geneve | Vrijhavenkluis in Genève | De vrijhavenkluis | reis-set Kluiszaal, andere indeling |
| zuidamerika | Een eigen lijn uit Zuid-Amerika | Een eigen lijn over zee | Containerterminal → De Takel |
| kaaiman | Stichting op de Kaaimaneilanden | Een brievenbusstichting | trustkantoor boven de Wasserette |
| rotterdam | De haven van Rotterdam | De haven overnemen | Containerterminal en Douanepost |

### 5.3 Kroonklussen (alleen High roller, in de stad)

Valet (Groentje) · Gastenlijst (Straatschoffie) · Kamer 412 (Loopjongen, in Hotel Amelhof) · Jachtfeest (Dief) ·
Kunstkoerier (Boef) · Helitour (Ritselaar) · Hangar 3 (Gangster) · De tafel (Soldaat) · Gouden Lepel (Luitenant) ·
Kelderrun (Kapitein) · Wolkenkrabber (Rechterhand) · Nachtvlucht (Schaduwbaas). Energie, wachttijd, kans en buit zoals een klus
van 01 van dezelfde rang en soort (05 §3.5, D84).

### 5.4 Motoren

Gesprek 9, Scherm 11, Schaduwen 5, Ter plekke 7, Sluipen 10, Overval 5, Rit 9, Grote kraak 4 (05 §3.2-3.3). Doel: 80% van de
stadsklussen ≤ 4 minuten inclusief aanloop.

## 6. Casino

Alle elf spellen, het rad en het weektoernooi bij de lancering (A, G, D67). Toegang vanaf Loopjongen en vanaf 18. Bron: 07 §1-§2,
b07 §2 en §20.

| Spel | Groep | Wat je doet | RTP | Volatiliteit | Max |
|---|---|---|---|---|---|
| Suikerbaron | slot | 6×5, 8+ dezelfde overal, tumbles, kauwgomballen | 96,0% (kopen 103× 95,0%) | 2 | 5.000× |
| Visdief | slot | 5×4, 20 lijnen, vissen vangen | 96,0% (kopen 72× 95,75%) | 3 | 10.000× |
| Gouden Draak | slot | 5×3, 20 lijnen, reuzensymbool, muntenbonus, Mega 2.000× | 96,0% (gratis spins 53× 95,70%, munten 40× 95,85%) | 1 | 2.000× |
| Hoogvlieger | snel | crash, uitstappen voor de knal; venster W = klem(rtt_p90 / 2 + 80 ms, 150, 500 ms) | 97,0% | 3 | 1.000× |
| Mijnenveld | snel | 5×5, 1 tot 24 bommen, exacte breuk | 97,0% vóór afronding | 1-3 | 5.000× |
| Krasloten | snel | 9 vakjes, drie gelijke bedragen; hoge bedragen hooguit één keer | 95,0% | 2 | 1.000× |
| Blackjack | tafel | 6 spellen, S17, 3:2, laat opgeven; Perfect Pairs en 21+3 | 99,58% (PP 97,11, 21+3 95,38) | 1 | 8× |
| Roulette | tafel | Europees, la partage | 97,30%, kansvakken 98,65% | 1-3 | 36× |
| Hold'em | tafel | Casino Hold'em, ante, meespelen of passen | 97,84% per ante bij de beste keuze | 1 | 105× ante |
| Videopoker | tafel | Jacks or Better 9/6 | 99,54% | 2 | 800× |
| Baccarat | tafel | Speler, Bank of Gelijk; niet beide kanten tegelijk | 98,76 / 98,94 / 95,16% | 1 | 10× |
| Dagelijks rad | gratis | 20 gelijke vakken plus bonusrad, één draai per dag | 0,179 U per draai | | 10 U |
| Weektoernooi | | 100 vaste rondes op toernooifiches; prijzen vanaf rang 4 en account ≥ 7 dagen | | | |

| Regel | Waarde | Bron |
|---|---|---|
| RTP van elk spel en elke inzetsoort | 94,0% tot 99,6%, voor iedereen gelijk | 07 §5.1 |
| Kleur | zwart erin is zwart eruit, wit erin is wit eruit, per ronde vastgelegd | G |
| Kaartgeld, cashback, kaartK | bestaan niet; kaart geeft gemak en uiterlijk, punten ≤ 30 per dag | 07 §5.2, D70 |
| Verlies per uur op max inzet en snelste tempo | ≤ 0,75 × U(r) (hoogste: roulette 0,61) | 07 §5.3 |
| Herinnering | standaard na 60 min; pauze 1 u, 24 u, 7 of 30 dagen; casino voor altijd uit | 07 §7 |
| Vieren | geen winstbeeld of -geluid als de ronde ≤ inzet oplevert (bij kopen: de koopprijs) | 07 §0.17 |
| Lobby | plek Casino: Spellen · Kaart · Grenzen; filters Alles · Slots · Snel · Tafels | D74 |
| In de stad | Casino Royaal en De Gouden Draak, zelfde module en limieten; De Kroon zonder casinospellen | D72 |

Max inzet per rang (Gratis; VIP × 1,2, High roller × 1,4, naar beneden op de ladder), 07 §5.3:

| Rang | Min | Slots | Visdief | Hoogvl. | Mijnenv./Kras | Roulette | Blackjack | Hold'em/VP | Max uit | Dagwinst |
|---|---|---|---|---|---|---|---|---|---|---|
| 2 | 1 | 5 | 2 | 10 | 5 | 25 | 50 | 20 | 25.350 | 16.900 |
| 6 | 1 | 10 | 5 | 25 | 10 | 50 | 100 | 50 | 72.402 | 48.268 |
| 10 | 2 | 25 | 20 | 50 | 25 | 200 | 250 | 100 | 206.788 | 137.858 |
| 14 | 10 | 100 | 50 | 200 | 100 | 500 | 1.000 | 250 | 590.606 | 393.738 |
| 19 | 25 | 250 | 200 | 500 | 250 | 2.000 | 2.500 | 1.000 | 2.192.880 | 1.461.920 |

In de code: `gedeeld/casino/casino-data.js` (uit `casino-sim/params.js`).

## 7. Kaart, stadsdelen en namen

### 7.1 Kaart en stadsdelen

| Feit | Waarde | Bron |
|---|---|---|
| Kaart | 2048 × 1536 m, 16 × 12 chunks van 128 m (`c_00_00` t/m `c_15_11`, 192), superchunk 512 m, vak 64 m | E, 04 §3.1 |
| Assen | meters, x oost, z zuid, y omhoog, oorsprong noordwest | 04 §3.1 |
| Indeling | L-vorm: Amsterdams deel noordwest, Utrechts deel noordoost, Rotterdams deel zuid | 05 §1.1 |

| Stadsdeel (definitief) | Was | Lijkt op | Ligging | id in code | Kaartkleur | Soort werk |
|---|---|---|---|---|---|---|
| **Grachtenring** | Grachtengordel | Amsterdam | x 0-1024, z 0-656 | `ams` | #B9785A | kunst, luxe, casino, nachtleven |
| **Werfstad** | Domstad | Utrecht | x 1064-2048, z 0-952 plus Rijnstad-Zuid | `utr` | #D9A441 | geld, fraude, studenten, je eigen huis |
| **Maasoever** | Maashaven | Rotterdam | zuid, boven en onder de Maas | `rdam` | #7FA3BC | smokkel, transport, haven |

### 7.2 Wijken (14) en buurten

| Wijk | Stadsdeel | ha | Herkenning | Bron |
|---|---|---|---|---|
| Overkant | Grachtenring | 11 | Kraanhotel, loodsen, filmhuis | 05 §1.2 |
| Lichtkwartier | Grachtenring | 10 | Centraal, Damplein met Paleis, Tolpoort | 05 §1.2 |
| De Gordel (buurt De Tuinen) | Grachtenring | 26 | Noorderkerktoren, Smalle Brug, Stadsmuseum, Lindenpark | 05 §1.2 |
| De Zuidkant (met de Lange Markt) | Grachtenring | 10 | Atrium 90 m, tweelingtorens 105 m, Casino Royaal | 05 §1.2 |
| Stationskwartier | Werfstad | 15 | De Golf, Hoog Kwartier, Torenstation | 05 §1.2, D89 |
| **Torenkwartier** (was Domkwartier) | Werfstad | 17 | De Wachter, Torenplein, De Weide, Onderbank | D89 |
| Laankwartier | Werfstad | 21 | Lange Laan, De Bajes, sterrenwacht | 05 §1.2 |
| **Tunnelbuurt** (was Soendabuurt) | Werfstad | 17 | Dijkmarkt, spoordijk met tunneltjes, Het Gat | D89 |
| Rijnstad | Werfstad | 12 + 16 | torenkraan 60 m, Rijnstadbrug, villa's | 05 §1.2 |
| Delfshoek | Maasoever | 8 | Molen De Hoop, Parkmast | 05 §1.2 |
| Blaakhaven | Maasoever | 20 | De Etensboog, De Dobbelstenen, Blaakse Kom, Maasstation | 05 §1.2 |
| Wielhaven | Maasoever | 24 | 6 containerkranen, drie bekkens | 05 §1.2 |
| Kop van de Maas | Maasoever | 15 | Kaaitoren 140 m, Reigerbrug, Hotel Holland | 05 §1.2 |
| De Haak (buurt Graanbuurt) | Maasoever | 27 | De Vuurtoren, stoomschip Maasland, Maasstadion | 05 §1.2 |
| *Polderveld* (HR) | Werfstad | 12 | privévliegveld | 05 §1.2 |
| *Privéhaven* (HR) | Maasoever | 0,5 | jacht De Zwaluw | 05 §1.2 |

### 7.3 Namen: echt en verzonnen

Alles in de stad, de klussen, de winkels en de teksten gebruikt de rechterkolom. Rivieren (de Maas) zijn aardrijkskunde. Bron:
05 §1.9 met D84, D88 tot D94.

| Echt (of eerder gebruikt) | Verzonnen | | Echt (of eerder gebruikt) | Verzonnen |
|---|---|---|---|---|
| Grachtengordel | Grachtenring | | Domstad | Werfstad |
| Maashaven | Maasoever | | Domtoren / Domplein | De Wachter / Torenplein |
| Domkwartier, Domstation | Torenkwartier, Torenstation | | Lombok, Soendabuurt | Tunnelbuurt |
| Kanaalstraat, Kanaalmarkt | Dijkmarkt | | Het IJ | het Y |
| Amstel | de Amel | | Westertoren | Noorderkerktoren |
| Munttoren | Tolpoort | | Jordaan | De Tuinen |
| Vondelpark | Lindenpark | | Albert Cuyp | Lange Markt |
| Damrak / Kalverstraat | Stationsrak / Schapenstraat | | P.C. Hooftstraat | Lindenstraat |
| Herengracht, Keizersgracht, Prinsengracht | Regentengracht, Koningsgracht, Gravengracht | | IJtunnel | Y-tunnel |
| Neude | De Weide | | Oudegracht | Werfgracht |
| Maliekwartier, Malielaan | Laankwartier, Lange Laan | | Maastoren | Kaaitoren |
| Erasmusbrug (Zwaanbrug) | Reigerbrug | | De Hef / Maastunnel | De Takel / Maasbuis |
| Markthal / Kubuswoningen | De Etensboog / De Dobbelstenen | | Waalhaven / Delfshaven / Katendrecht | Wielhaven / Delfshoek / De Haak |
| Zuidas | De Zuidkant | | Wassenaar | Rijnoever |
| Schiphol | Polderveld | | Amstelhof | Hotel Amelhof |
| A12 | de Ring | | Antwerpen, Genève | de Kluiszaal (reisbestemming) |
| Londen | het Landhuis (reisbestemming) | | Dubai, Monaco, Balkan, Polen, Zuid-Amerika, Kaaimaneilanden | vervallen (§5.2) |

Twijfelgevallen die blijven tenzij de opdrachtgever het anders wil: Centraal (een stationsnaam die overal voorkomt), Damplein,
Blaakhaven en Blaakse Kom, Hoog Kwartier.

### 7.4 Bezit met een plek

| Pand | Stadsdeel (index) | Vanaf | Basisprijs |
|---|---|---|---|
| Garagebox in Delfshoek | Maasoever | Boef | € 40.000 |
| Studio in de Tunnelbuurt | Werfstad | Boef | € 200.000 |
| Bovenwoning in De Haak | Maasoever | Ritselaar | € 390.000 |
| Rijtjeshuis in Rijnstad | Werfstad | Gangster | € 500.000 |
| Grachtenpand | Grachtenring | Luitenant | € 1.800.000 |
| Bedrijfshal Wielhaven | Maasoever | Kapitein | € 2.800.000 |
| Kantoorpand De Zuidkant | Grachtenring | Rechterhand | € 6.700.000 |
| Woontoren-etage Kop van de Maas | Maasoever | Schaduwbaas | € 13.000.000 |

Bron: 01 §9.9 met D92. Woningen: 8 van Onder de brug tot Landgoed (01 §9.9), elk met een adres in de stad (D83); penthouse
voor High roller zonder extra tank (D122). Gebeurtenis "Transport op de Ring" (was A12).

### 7.5 Winkels en klinieken

| Klikspel | Stad | Voor | Rekken | Bij de lancering |
|---|---|---|---|---|
| Lange Markt | Dijkmarkt | iedereen | Gewoon en Ongewoon tot rang 5 | ja |
| Schapenstraat | Maatwerk | iedereen | Ongewoon rang 3-6, alle Zeldzaam | ja |
| Lindenstraat | Boetiek Van Lennep | iedereen | alle Episch | klikspel ja, stad update 1 |
| | Grachtwerk werkwinkel | VIP, HR | Werkvolk | ja |
| | Nachtmarkt | VIP, HR | Dievenpak, Tactisch (namaak zonder effect) | update 1 |
| | Atelier Lupo | HR | maatwerk, uiterlijk | update 1 |
| Kliniek | Lindenstraat (De Zuidkant) | | gezicht, figuur, bouw | ja |
| Tatoeëerder | De Haak | | tattoo, piercing | ja |
| Kapper | elk stadsdeel | | haar | ja |

Bron: 06 §5.4 en §6.6 met D86, D93. Elk stuk met effect is in het klikspel te koop.

### 7.6 Families

Twaalf families, vier per stadsdeel, genoemd naar wat ze doen, nooit naar afkomst, nationaliteit of een echte wijk (J). De ids
blijven. Bron: 01 §11 en de huidige `data.js`, met D94. Welke familie in welk stadsdeel zit, verdeelt 01.

| id | Naam | Waar ze sterk in zijn | Vanaf rang |
|---|---|---|---|
| garde | De Nieuwe Garde | snel en brutaal: kortere wachttijd | 2 |
| kurogumi | De Neonclub | nachtclubs: inkomen uit zaken | 3 |
| colombra | Het Gunstenboek | een gunst terug: lagere borg | 4 |
| volkov | De IJzeren Broeders | onverwoestbaar: vluchten en ontsnappen | 5 |
| halcones | De Kraanvogels | routes door de haven: gestolen auto's meer waard | 6 |
| lucchetti | De Kleermakers | advocaten en rechters: kans op seponeren | 7 |
| gambrino | Het Grote Huis | de grootste naam: meer XP | 8 |
| cupola | De Raad | de peetvaders: XP, inkomen, minder hitte | 9 |
| schaduw | Het Schaduwcontract | huurmoorden | 7, plus 250 klussen afgerond |
| nachtwacht | De Nachtwacht | tipgevers bij de politie: minder hitte, lagere borg | 8, plus account minstens 10 dagen oud |
| tafel | De Ronde Tafel | schoon geld: inkomen | 10, plus in totaal 1 × I(10) = € 137.858 witgewassen |
| erven | De Twaalf Stoelen | XP, inkomen, kortere wachttijd | 11, plus account minstens 21 dagen oud en 1.000 klussen afgerond |

De eisen (goedgekeurd door de eigenaar, 11 dec) gelden voor iedereen gelijk, lidmaatschap verandert er niets aan; ze staan in
`gedeeld/data/families.js` (`EISEN`). Klussen = afgeronde klustickets; witgewassen = wit ontvangen uit witwassen.

Effecten van families blijven binnen 01 §6.2: kans 0..3, buit hooguit +5%. Familierangen: Aspirant tot Baas (huidige
`FAM_RANKS`). Het kledingmerk "Nachtwacht" heet Nachtuil (D87).

### 7.7 Bakens, maten en snelheden

| Ding | Maat | Bron |
|---|---|---|
| Mens | 1,80 m standaard; m 1,71 tot 1,89, v × 0,93, n × 0,965; hoofd 0,26 m; ooghoogte 1,68 | 06 §1.2, 04 §4, D80 |
| Deur / winkeldeur | 1,00 × 2,125 / 1,00 × 2,375 m | 04 §4 |
| Verdieping woonhuis | 3,00 m | 04 §4 |
| Sedan / stadsauto | 4,75 × 1,83 × 1,45 / 3,60 × 1,65 × 1,50 m | 04 §4 |
| Bestelbus | 5,05 × 2,03 × 1,97 m | 04 §4 |
| Tram | 30 m, vijf bakken | 04 §4 |
| De Wachter | 95 m (blok tot 44, blok tot 68, achtkantige open lantaarn tot 90, spits tot 95) | 04 §4, 05 §1.6 |
| Noorderkerktoren | 85 m | 04 §4, D77 |
| Atrium / Kaaitoren | 90 / 140 m | 04 §4 |
| Reigerbrug | hoofdoverspanning 196 m, pyloon 96 m | 04 §4 |
| Containerkraan | portaal 52 m, giek omhoog 88 m | 04 §4 |
| Maas | 144 m, oost van de Ringbrug 96 m | 05 §1.2 |
| Het Y / De Vaart | 96 / 40 m | 05 §1.2 |
| Werfgracht | 29 m gevel tot gevel; werf −3,6, water −4,3 | 05 §1.5 |
| Boulevard (Maasboulevard) | 38 m | D79 |
| Bakenmist | 0,25 × de stadsmist; lampen op bakens hooguit 50% | D78 |
| Zichtlijn Grachtenring | binnen de Gravengracht niets hoger dan 25 m behalve kerktorens en het Paleis; torens hooguit 105 m in de zuidoosthoek | 05 §1.3 |
| Lopen / rennen / sprinten | 2,0 / 5,5 / 7,5 m/s (12 s adem) | 04, 05 §1.7 |
| Fiets / scooter / auto stad gemiddeld / Ring | 7 / 12 / 11 / 25 m/s | 05 §1.7 |
| Hatchback 0-50 | 2,4 s | 04 M4 |
| Instappen | 0,8 s | b04 §9 |
| Agent te voet per ster | 6,0 / 6,3 / 6,6 / 6,9 / 7,2 m/s | 05 §6.2 |
| Startplek nieuwe speler | perron 2 van Torenstation (1110, 430); Het Gat op (1140, 600) | 05 §1.8 |

## 8. Kleding en personage

| Effect | Betekenis | Plafond totaal | Waarvan stukken en sets | Uitstraling | Per stuk hooguit |
|---|---|---|---|---|---|
| kans | procentpunt slaagkans | ±4 | 2 | ±2 | 1 |
| buit | % meer buit | 12 | 12 | | 6 |
| ink | % meer inkomen uit zaken | 12 | 12 | | 6 |
| xp | % meer XP | 10 | 10 | | 5 |
| en | % snellere aanvulling energie | 10 | 10 | | 5 |
| cd | % kortere wachttijd | 10 | 10 | | 5 |
| vl | % makkelijker vluchten | 20 | 20 | | 10 |
| heat | % minder hitte | 15 | 10 | ±5 | 5 |

Bron: 01 §6.2 en §17, 06 §6.2 en §6.4. Voordelen boven de helft van het plafond tellen half, nadelen tellen vol; bedekte stukken
tellen niet. Leden krijgen nooit meer effect.

| Feit | Waarde | Bron |
|---|---|---|
| Plekken (15) | hoofd, gezicht, mond, oor, nek, bovenlijf, jas, overjas, handen, pols, ring, riem, tas, broek, schoenen; mond, overjas en riem tellen pas als de kast ze kent (`PLEKKEN_KLAAR`, 18 dec) | 06 §6.1, garderobe.md |
| Stijlen (10) | Grijze muis, Atleet, Patser, Zakenman, Tactisch, Nachtvlinder, Dievenpak, Straatvechter, Werkvolk, Oud geld | 06 §6.4 |
| Uitstraling | onopvallend (kraak), snel (straat, smokkel), intimiderend (geweld), chic (fraude, invloed); vanaf 4 zichtbare stukken; past +2 kans en −5% hitte, past niet −2 en +5% | 06 §6.3 |
| Zeldzaamheid | Gewoon 2 · Ongewoon 2,75 · Zeldzaam 3,5 · Episch 4,25 · Legendarisch 5 netto punten | 06 §6.4 |
| Rangband per zeldzaamheid | 0-2 · 2-6 · 7-11 · 12-16 · 16-19 | 06 §6.4 |
| Lagen | straat (Gewoon, Ongewoon; rang 0 tot 6), midden (Zeldzaam; 7 tot 11), top (Episch, Legendarisch; 12 tot 19) | garderobe.md, 18 dec |
| Prijs | `f × I(rang van het stuk)`, f = 0,02 / 0,06 / 0,16 / 0,45; Legendarisch alleen verdienen; afronden onder € 1.000 op € 10, daarboven twee cijfers | 06 §6.5 |
| Kleurvariant | max(€ 50, 10% van de prijs) | 06 §6.5 |
| Terugverkopen | 25%, binnen 15 minuten en zonder klus 100% | 06 §6.5 |
| Wisselrooster | elke kleurvariant één keer per 28 dagen, voor iedereen gelijk; geen aftelklok, wel een rustige zin met de tijd tot de volgende etalage ("Nieuwe etalage over 22 uur 43 min", besluit eigenaar 11 dec) | 06 §6.6 |
| Outfits bewaren | 2 / 4 / 6 | D43 |
| Achtergronden (8) | Zakkenroller, Bokser, Croupier, Koerier, Markthandelaar, Boekhouder, Barkeeper, Student; na de eerste klus; 72 uur gratis wisselen, daarna 1 × I(r) eens per 30 dagen | 06 §7, D59 |
| Kapper / kliniek / tatoeëerder | 0,02 × I(r) / 0,25 × I(r) / 0,05 × I(r) per stuk | 06 §5.4 |
| Uiterlijk | gratis aan te passen tot 24 uur na het maken | 06 §5.4 |
| Model | 15 botten, twee gewichten op gewrichtsringen, LOD0 ≤ 2.000 driehoeken, 1 call plus schaduw; LOD op 12 / 45 / 120 m | 06 §2.4, b06 |
| Begin | "Wie ben jij?" met 8 voorbeeldpersonen (nr. 2 box braids, nr. 4 bandana), maker met vijf tabs | 06 §5, b06 §3 |
| Gezicht | 12 kant-en-klare gezichten plus 66 keuzes | 06 |
| Huid | 12 tinten met vier ondertonen | 06 |
| Haar | 30 kapsels (20 bij de lancering), 12 baarden, 6 hoofdbedekkingen (geen, beanie, bandana, capuchon, durag, hoofdband; 11 dec: wikkel eruit) | 06 |

## 9. Tellingen

| Wat | Aantal | Bron |
|---|---|---|
| Rangen / stappen per rang | 20 / 5 | 01 §3 |
| Klussen | 60, plus 12 Kroonklussen (HR, stad) | F |
| Klussoorten / motoren | 6 / 8 | 01 §6, 05 §3.2 |
| Huurmoordcontracten | 12 (vanaf Soldaat) | 01 §11 |
| Vaardigheden | 8, niveau 0-25 | 01 §4.3 |
| Baantjes | 10 | 01 §11 |
| Dealproducten / straatdealers | 6 / 3 | 01 §11 |
| Zaken / max | 18 / 9 | 01 §9.8 |
| Panden soorten / max | 8 / 5 | 01 §9.9 |
| Woningen | 8 (plus penthouse HR) | 01 §9.9 |
| Autoklassen | 6 | 01 §9.9 |
| Fondsen | OBL, GVF (Gracht Vastgoed), WBG (Werfstad Bankgroep), LLE, MOS (Maasoever Overslag), PLV, NEO, CDT, GOUD; OnderCoin; memecoins (elke 6 uur één); 3 vastgoedindexen; 6 autoklassen | 01 §9.5, D90 |
| Families | 12, vier per stadsdeel | 01 §11 |
| Dagdoelen per dag | 3 voor iedereen (pool van 30) | 01 §2.1 |
| Contracten | 5 aangeboden, 3 kiezen; HR in de stad plus het Kroon-contract | 01 §2.1 |
| Kleine gebeurtenissen | 2 per dag, 6 uur vooraf, 4 uur lang | 01 §9.7 |
| Ranglijsten | 5: Seizoen, Altijd, Week (buit), Vermogen, Families; filter "alleen gratis"; 12 computerrivalen apart | 01 §11 |
| Casinospellen | 11 plus het rad | 07 §1 |
| Plekken in de stad | VIP 58 (35 interieurs, 23 hallen); HR 68 plus 6 achterkamers; 2 reis-sets | 05 §0 |
| Verhaalmissies in de stad | 32: A 8, B 7, C 7, finale 2, D 8 (HR) | 05 §0 |
| Bewoners | 49 vaste (21 hoofdpersonages, 28 wijkfiguren) plus 42 buren | 05 §0 |
| Te vinden | 36 koffers, 12 geheimen (24 na update 1), 9 uitkijkpunten, 18 vissoorten, 30 tagmuren | 05 §0 |
| Gebeurtenissen op straat | 8 bij de lancering, 14 na update 1 | 05 §13 |
| Straatraces | 3 bij de lancering | 05 §8 |
| Watertaxi-steigers | 8 | 05 §1.4 |
| Kledingstukken | 172 in de garderobe van één man (459 kleurvarianten, 59 snitten), in drie lagen: straat 77, midden 46, top 49. In de winkel ligt alleen wat getekend is (`GETEKEND` in `gedeeld/persoon/catalogus.js`, sinds 19 dec alle 172). 18 dec: 68 stukken vervielen (jurken, rokken, hakken, werkpak, leger, sport), 56 kwamen erbij (`docs/revamp/bouw/garderobe.md`) | 06 §8, STIJL 18 dec |
| Iconen | 138 in één sprite (63 bestaand, 75 nieuw) | b03 §4 |
| Hulpvragen | 57 in acht groepen | 08 §6 |
| Tabs op de site | 8: Spel, Klussen, Pixelstad, Verhaal, Casino, Families, Lidmaatschap, Hulp | 08 §0 |
| Rijen vergelijkingstabel | 25 (volgt `LID`) | 08 §9 |
| Hoofdstukken De Bezorger | seizoen 1: proloog en 15 hoofdstukken, gratis voor iedereen | b08 §2 F8 |
| Minigames | uit het register `MG` (`{aantal_minigames}`), nu 18 klusspelsoorten plus bajes, vlucht, carjacken en training | 01 §6.3, D65 |
| Tabellen in migratie 001 | 47 uit 02 plus de aanvullingen van D25 tot D28 en D71 | 02 §7.1 |

## 10. Woordenlijst

Eén lijst voor spel, stad, site en mails; `gedeeld/teksten/regels.js` controleert hem. Bron: 03 §7, 08 §5.5, b03 §9.

| Begrip | Zo | Niet |
|---|---|---|
| een misdaad die je doet | klus, menu Klussen, tab Klussen | misdaad (behalve "misdaadspel" en in titels), crime |
| opdracht van je familie in het klikspel | familieklus | missie |
| opdracht in de stad of het verhaal | missie | quest |
| de plek waar je vastzit / de straf | de bajes / cel ("4 minuten cel") | gevangenis, jail |
| bij 0 gezondheid | ziekenhuis | |
| betaald direct herstellen | kliniek | |
| opgepakt worden | gepakt (uitslag), opgepakt (zin) | |
| geld | contant, zwart geld, wit geld, witwassen, spelgeld | cash, zwartgeld |
| eerste scherm | Start | Dashboard, Overzicht |
| treden in een rang | stap ("stap 3 van 5") | level, lvl |
| van een vaardigheid of zaak | niveau | level |
| verbeteren | verbouwen, verbeteren | upgrade |
| beloning nemen | ophalen | claimen |
| lidmaatschap | Gratis, VIP, High roller; lid worden, opzeggen, herroepen | High Roller, HR in tekst, abonnement (alleen bij afrekenen en in de voorwaarden) |
| tijd | dag (wissel om 5.00 uur); `4:05` onder een uur, "3 uur 15 min", "2 dagen 4 uur"; klok `14:32` | speldag, "4m 05s", "2 d 4 u" |
| casino | winst, geld terug, rondecode, bijzet | cashback, seed, win, side bet |
| personage | personage, karaktermaker, straatnaam | avatar, karakter |
| account | gebruikersnaam, wachtwoord, herstelcode | accountnaam |
| delen van het spel | het klikspel, de Pixelstad, De Bezorger (het verhaal), de verhaalmodus | pixelstad midden in een zin, story mode |
| proberen | kijkmodus, proefrit, proefweek | proefweekend, trial |
| energie | energie, opkikker, Uitgerust, tank | |
| politie | hitte, sterren, gezocht, onderduiken, omkopen | wanted |
| knoppen | Beginnen, Nog een keer, Overslaan, Opgeven, Sluiten, Terug, Annuleren, Ophalen; bij betalen "Betalen en lid worden"; bij opzeggen "Opzeggen" en "Lid blijven"; "Aankoop herroepen", "Herroeping bevestigen" | OK, Ja, Nee op een knop die iets doet |
| bedragen | `€ 250` met vaste spatie (U+00A0), `+€ 45`, `−€ 1.200` (minteken U+2212); ronde euro's zonder `,00`; afkorten pas vanaf `€ 1,24 mln` en nooit bij betalen | `€250`, `-€1200` |
| leestekens | ’ en “ ”, bereik met "tot" | gedachtestreepje, rechte aanhalingstekens, "3-20" in zinnen |

## 11. Prestatiebudgetten

Gemeten met Playwright op het telefoonprofiel 390 × 844, DPR 3, CPU-rem geijkt (02 §10.4), netwerk 1,6 Mbit/s en 150 ms;
computer 2560 × 1440. Mediaan van 3.

### 11.1 Klikspel (02 §9, css uit 03 §10, D98)

| Wat | Budget |
|---|---|
| Verzoeken tot speelbaar `/game` | ≤ 6 |
| JS `kern` + `klik` brotli | ≤ 250 KB (hard 280) |
| JS `mg` / `casino` brotli | ≤ 120 / ≤ 140 KB |
| CSS `klik` onverpakt / brotli | ≤ 110 / ≤ 20 KB |
| CSS `mg` / `casino` / `stad` / `site` onverpakt | ≤ 40 / ≤ 90 / ≤ 40 / ≤ 50 KB |
| Fonts | ≤ 4 bestanden, ≤ 100 KB; Bitter 700 NL-subset en Schibsted 400 en 600 (samen ±63 KB) |
| `/game` speelbaar koud / warm | ≤ 3,0 s / ≤ 1,2 s |
| Stilstaand scherm 30 s | 0 lange taken, kloktik ≤ 2 ms |
| Langste taak bij paginawissel | ≤ 50 ms |
| Tik tot beeld | p95 ≤ 100 ms telefoon, ≤ 50 ms computer |
| DOM-knopen per pagina | ≤ 1.500 (hard 2.500), inline SVG ≤ 400 |
| `backdrop-filter` | 0 |
| Oneindige animaties in beeld | ≤ 3 |
| `localStorage` schrijven | ≤ 1 per 10 s, ≤ 64 KB per sleutel, ≤ 3 ms |
| JS-heap na 10 min | ≤ 50 MB |
| API lokaal | p95 ≤ 150 ms; `klus/einde` ≤ 60 ms; casino `ronde` ≤ 80 ms |
| `npm test` / `test:alles` | ≤ 12 / ≤ 30 min |

### 11.2 Minigames (02 §9, 06 §8, b06 §8)

| Wat | Budget |
|---|---|
| Beeldsnelheid | ≥ 55 fps, frame p95 ≤ 20 ms, JS ≤ 4 ms per frame |
| Invoer tot beeld | mediaan ≤ 50 ms, p95 ≤ 80 ms |
| Eigen spritebladen | ≤ 150 ms CPU, ≤ 600 ms na de tik; 0 SVG en 0 decode tijdens het spelen; ≤ 8 MB telefoon |
| Vensterondergrens | ±60 / ±75 ms ook na de dobbelsteen |

### 11.3 Casino (07 §10, b07 §18)

| Wat | Budget |
|---|---|
| Fps tijdens draai, viering, vlucht, wiel, krassen | gemiddeld ≥ 58, p95 ≤ 20 ms, ≤ 1% frames boven 33 ms |
| Lange frames in een ronde | 0 boven 50 ms |
| Tik in de lobby tot speelbaar spel | ≤ 300 ms warm, ≤ 1 s koud op 4G |
| Atlas bakken | ≤ 300 ms, geen stuk boven 30 ms, ≤ 4 MB telefoon |
| DOM in het spelscherm | ≤ 150 |
| Server `ronde` | p95 ≤ 80 ms; motor p99 ≤ 10 ms |

### 11.4 Maker (06 §5, b06 §8)

Tik ≤ 50 ms, pop ≤ 120 ms, INP ≤ 200 ms; mediaan tijd tot de eerste klus ≤ 60 s.

### 11.5 Website (08 §7)

| Wat | Startpagina | Zwaarste tab |
|---|---|---|
| FCP / LCP | ≤ 1,2 / ≤ 1,8 s | ≤ 1,3 / ≤ 2,0 s |
| CLS | ≤ 0,02 | ≤ 0,02 |
| Verzoeken tot load | ≤ 8 | ≤ 10 |
| Bytes tot load | ≤ 120 KB | ≤ 160 KB |
| HTML brotli | ≤ 18 KB | ≤ 30 KB |
| JS brotli | ≤ 8 KB | ≤ 14 KB |
| Fonts | 2 bestanden, ≤ 55 KB | idem |
| DOM | ≤ 800 | ≤ 1.200 |

### 11.6 Pixelstad (04 §11.1, oudste toestel K)

| | laag (iPhone XR, Galaxy A51) | midden (iPhone 12, Galaxy A52) | hoog | ultra |
|---|---|---|---|---|
| Spelpixels korte kant | 330 (300-360) | 390 (330-420) | 420 telefoon, 450 desktop | 540 |
| Fps | 30 | 30 | 30 telefoon, 60 desktop | 60 |
| Calls (multi_draw = 1) / GL-draws zonder | 60 / 120 | 95 / 160 | 125 / 220 | 180 / 320 |
| Driehoeken hoofdpas / schaduw | 110 k / 30 k | 170 k / 45 k | 330 k / 90 k | 600 k / 180 k |
| CPU per beeld warm | ≤ 10 ms | ≤ 8 ms | ≤ 6 ms | ≤ 6 ms |
| GPU-geheugen / JS-heap | ≤ 80 / 90 MB | ≤ 110 / 110 MB | ≤ 200 / 160 MB | ≤ 300 / 200 MB |
| Programma's | ≤ 24, gelijk na 10 min spelen | | | ≤ 26 |
| Mensen LOD0 / getekend | 3 / 30 | 4 / 50 | 8 / 80 | 12 / 140 |
| Rijdende auto's / fietsers en scooters | 12 / 15 | 22 / 30 | 35 / 45 | 45 / 70 |

Eerste beeld ≤ 4 s koud op 4G (telefoon × 4), ≤ 1,5 s warm, ≤ 2,2 MB vóór het eerste beeld. Binnen en buiten ≤ 1,2 s. Nav en
botsen ≤ 1,3 ms, bij 5 sterren ≤ 2,2 ms. iPhone 8 en toestellen met 2 GB worden niet ondersteund.

## 12. Vaste namen in de code

| Wat | Naam | Bron |
|---|---|---|
| Sessiecookie speler / beheer | `__Host-ow` (lokaal `ow`) / `__Host-owb` | 02 §8.1, §8.3 |
| Cookie "ingelogd" voor de site | `ow_in` (functioneel, geen inhoud) | 08 §2.3, D107 |
| Verhaalsleutel in de browser | `localStorage.ow_token` (sessie soort `verhaal`) | BOUWPLAN §3, D03 |
| Geheimen | `OW_GEHEIM`, `OW_SLEUTEL`, `OW_CASINO_SLEUTEL` (elk 32 bytes); geen `JWT_SECRET` meer | 02 §7.4 |
| Kop met servertijd | `X-OW-Tijd` | 02 §6.1 |
| Kop op elke POST | `X-OW: 1` | 02 §8.1 |
| Globals in nieuwe code | alleen `OW`, `S`, `T`, `MG` (stad intern `S2`) | 02 §2.2 |
| Kleurtokens | `--geld`, `--zwart`, `--energie`, `--gezocht`, `--let-op`, `--messing`, `--deel-straat`, `--deel-geld`, `--deel-casino`, `--deel-jij`, `--deel-stad`, `--hitte-1..5`, `--zeld-*`, `--gratis`, `--vip`, `--hr`; thema `data-thema="dag"` | 03 §2.2 |
| Tabkleuren site | Spel `--messing`, Klussen `--deel-straat`, Pixelstad `--deel-stad`, Verhaal `--site-verhaal` (#F58350), Casino `--deel-casino`, Families `--deel-jij`, Lidmaatschap `--hr` op `--hr-vlak`, Hulp `--tekst-2` | 08 §2.2 |
| Breekpunten | 640, 1024, 1440 | 03 §10 |
| Geluid | aan op 60%, kanalen Spel, Casino, Meldingen; audiosessie `ambient` | I, 03 §2.8 |
| Thema | donker ("Nacht") standaard, licht ("Dag") bij de lancering | I |

## 13. Balanspoort (M2-25)

`npm run sim -- --streng` toetst het hele klikspel met negen spelerstypes (gratis, VIP, High roller × gelegenheidsspeler
20 min, gewone speler ±1 uur, fanatiekeling 4 uur perfect). Doelen in `gedeeld/balans.js`, bronnen in `scripts/sim/bronnen.js`,
rapport in `docs/revamp/bouw/balans.md`.

| Feit | Waarde | Bron | In de code |
|---|---|---|---|
| Tolerantie lid tegen gratis (buit per energiepunt) | 3% | besluit groepseigenaar | `gedeeld/balans.js` `TOLERANTIE` |
| Plafond bijverdiensten (dagdoelen, reeks, contracten, seizoen) | 15% van I(r) per dag, per week | 01 §2.1 | `gedeeld/data/doelen.js` `PLAFOND_DEEL` |
| Aandeel van één bron (behalve klussen) per fase | ≤ 40%; klussen ≥ 40% | M2-25 (voorstel) | `gedeeld/balans.js` |
| Peetvader gewone speler | gratis dag 80 tot 90; VIP 1,15-1,30×, HR 1,35-1,55× zo snel | FEITEN §2, 01 test 4 | `gedeeld/balans.js` `TEMPO` |
| Geldband (vermogen gewone speler) | 01 §12.2, ≤ 1,25 × (fanatiekeling 2 ×), groei idem | 01 §12.2 | `gedeeld/balans.js` `VERMOGEN` |
| Geldlus | verwachte opbrengst ≤ 0, tenzij begrensd (met reden) | M2-25 | `scripts/sim/bronnen.js` `lussen()` |
| Blind spelen (raden, rammen, vaste tijd) | gemiddeld s ≤ 0,3 per minigame | 01 §6.2 (overslaan telt als s 0,3) | `gedeeld/mg/tabel.js` `BLIND_MAX`, `blind()` |

Bijgesteld in M2-25 (oud → nieuw, waarom):
- `gedeeld/mg/tabel.js` grab `wacht` 0,8-1,8 → 0,8-3,2 s: altijd na dezelfde tijd grijpen gaf blind s 0,50 tot 0,67 (ook
  carjack-tank en ontsnappen); nu ≤ 0,29.
- follow en memory `rondes` [3, 1] → [3, 0]: een gewone speler duurde 17,2 en 16,7 s; nu 12,8 tot 13,8 s (onder 16 s).
- route (en rennen, plankgas) `score.fout` 0 → 0,5 (gokcorrectie voor drie banen of bewegingen), `keuzes` 3, `verwerk` 120 ms
  (het oordeel van route, goedgekeurd 12 dec); het spelersmodel telt de coyote nu mee in het oordeel, zoals route.js.
- sort, peek en route: invoer `tik: 'veld'` (zoals de spellen; was knop, toetsenblok, zone).
- Eigen rijen voor rennen, plankgas, carjack-{tank, bezorger, licht, garage, tik, oprit}, bajes-{was, keuken, werk, boek},
  ontsnap, verhoor, oefen, opdracht en slag (`gebruik`, `rangen`); bajeswerk op rang 0; de wasserij `score.fout` 3 (blind
  gokken 0,13 → 0,02; besluit groepseigenaar).
- `gedeeld/data/families.js` reactie van de tegenpartij in de slag 200-380 → 300-500 ms (besluit groepseigenaar 12 dec).

Tweede ronde (besluiten groepseigenaar 12 dec):
- `gedeeld/regels/kans.js`: alle buitbonussen (stap, vakmanschap, kleding, familie, achtergrond) tellen op onder één plafond
  `BONUS_MAX` = 0,005 (was: elk apart, vermenigvuldigd, samen tot ×2,0). Doel: klussen leveren de gewone speler gemiddeld
  hooguit 1,10 × W per energiepunt (`gedeeld/balans.js` `KLUS_W_MAX`). Gemeten zonder bonus al 1,08 tot 1,10: de bot kiest
  de klussoort met de hoogste buit per energie (smokkel 1,25, invloed 1,2). Daarom blijft er maar 0,5% ruimte. Wie de
  bonussen ruimte wil geven, moet de soortfactoren van FEITEN §5.1 omlaag (voorstel, niet gedaan). De achtergrond telt via
  `achtergrondBuit` (−0,04..0,04) mee; `server/routes/klus.js` moet die aan K.buit geven in plaats van zelf te vermenigvuldigen.
- `gedeeld/data/zaken.js`: terugverdienen 8-16 → 16-32 dagen, verbouwen niveau 2 en 3 1,5 en 3 → 2 en 4 × de prijs,
  netto niveau 2 en 3 1,5 en 2 → 1,25 en 1,5 × niveau 1. Zaken staan nu niet meer voor dag 70 vol (laat 2 tot 4% van het inkomen).
- `gedeeld/regels/rangen.js`: XP-tabel vanaf Dief × 1,07 (Peetvader 589.000 → 630.000, stap 5 vol 790.000 → 845.000), met de
  opdracht-XP binnen de daggrens: gewone gratis speler Peetvader dag 84,5 (band 82 tot 88). De kernspeler zonder bijbronnen
  (M1-04) haalt dag 90,5; zijn band in `scripts/sim/balans.js` is 80 tot 95.
- `server/routes/winkel.js`: terugbrengen binnen 15 minuten betaalt in de geldsoort waarmee betaald is (zwart blijft zwart).
- `gedeeld/mg/tabel.js`: follow `fout` 0,25 → 0,5, wisselDuur Beginner 0,46 → 0,50, `vlot` 1,1 → 0,9; check 3 rondes op elke
  rang (beginner rang 16-18 onder 18 s); saw `slagVariatie` [0,8, 1,2] (de logica moet de slag per slag laten variëren).
- Vermogensbelasting: ongewijzigd, volgt 01 §9.10.
- `gedeeld/regels/rangen.js` eerste uur (speltest eerste uur: rang 1 pas na 28,6 min): Straatschoffie 190 → 90 XP (doel 15 min,
  was 20), Loopjongen 330 → 250 XP. Rang 3 en hoger ongewijzigd, dus het tempo naar Peetvader verandert niet.

Derde ronde (besluit groepseigenaar 12 dec: outfits moeten ertoe doen):
- `gedeeld/regels/misdaden.js` buit per soort × 0,92: straat 0,85 → 0,78, kraak 1,0 → 0,92, geweld 1,15 → 1,06, fraude 0,95 →
  0,87, smokkel 1,25 → 1,15, invloed 1,2 → 1,10 (lo, hi, inleg, steekpenning en boete volgen; gouden tabel
  `tests/eenheid/tabellen/klussen.json` herberekend). Een gewone speler haalt zonder bonussen 0,99 × W per energiepunt.
- `gedeeld/regels/kans.js`: `BONUS_MAX` 0,005 → 0,10 (vakmanschap, kleding, familie en achtergrond samen); `STAP_MAX` 0 (de
  stapbonus van 01 §3 valt weg: hij gaf zonder keuze +8 tot +40% en vulde het plafond voor kleding); `STER_BUIT` 0,04 → 0,01
  per vakmanschapster (5 sterren +5% in plaats van +20%, anders vult vakmanschap alleen het plafond). Gewone speler met half
  kledingplafond: 1,06 × W; poortgrens 1,10.
- `server/routes/klus.js`: de achtergrondbuit gaat via `K.buit` (`achtergrondBuit`), onder `BONUS_MAX`.
- `gedeeld/balans.js`: geldband = 01 §12.2 × 1,30 (`BIJBRONNEN`): 01 rekende zonder baantje, bijverdiensten en opdrachten,
  die bewust zijn ontworpen. Eis ±25%: hooguit 1,25 × de band, en op dag 84 minstens 0,75 × (gewone speler). Groei telt
  vanaf de band als het vermogen eronder lag. Fanatiekeling hooguit 4,5 × de band (perfect spel 1,33 × buit, 1,34 × sneller,
  +10% energie; ter bevestiging).
- Tempo na deze ronde: gewone gratis speler Peetvader dag 84,0; rang 1 na 7,9 min en rang 2 na 19,9 min in de simulatie
  (±12 en ±32 min in het echt, met de verhouding uit de speltest). XP-tabel niet opnieuw veranderd.
- `server/lib/bewaker.js` niet veranderd: met 10% ruimte in het plafond geeft de bewakertest weer 0 vals alarm (3/3).

- Ronde 3, slot (groepseigenaar, 12 december): loon van een baantje `LOON_W` 9 → 8,3 × W(r) per uur (`server/routes/klusje.js`), zodat klussen voor de gelegenheidsspeler op rang 0 tot 5 minstens 40% van het inkomen blijven (was 39,2%). Daarna is de balanspoort groen.

Integrator ronde 2 (12 december):
- Oefenen bij een training: score ≥ 0,5 een derde van de resterende tijd eraf, lager 10%, overslaan niets, één keer per niveau
  (besluit groepseigenaar; `server/routes/training.js` `OEFEN`). Verhoor en bajeswerk ongewijzigd goedgekeurd.
- Rang 0 en 1 zonder cel (01 §6.1): de hitte van een klus komt daar niet boven 19 (onder ★), `gedeeld/regels/kans.js`
  `HITTE_ZONDER_CEL`. De simulatie rekent dit plafond mee (`scripts/sim/economie.js` geeft rang en hitte aan `K.hitte`, zoals
  `server/routes/klus.js`).
- Vluchten na een mislukte klus (01 §7.2): kansVoor 45 + 0,6 × Behendigheid (rennen) of Rijden (plankgas) + autobonus (2 tot 10)
  + kleding.vl − 6 × sterren; kans + 30 × (s − 0,5), begrensd 5..95; mislukt cel × 1,25 en −10 gezondheid; meegaan cel × 0,8;
  overslaan s 0,3; vanaf ★★★★ geen vlucht (`server/routes/klus.js` `VLUCHT`).
- Gestolen auto: staat 35 tot 95% (score en geluk), de waarde blijft DOEL_W × W(r) / 0,70 via een deel zonder papieren
  (`server/routes/autos.js` `AUTO.STAAT`, `trek`).

Opruimronde (integrator, 12 december):
- Met het hitteplafond in de simulatie zakte het aandeel klussen van de gelegenheidsspeler (gratis, rang 0 tot 5) naar 39,9%
  (baantjes 37,6%): onder de grens van 40%. Plafond in uren per speldag voor een baantje `UREN_PER_DAG` 16 → 14
  (`server/routes/klusje.js`): klussen 43,9%, baantjes 31,3% (doel minstens 43%, zodat er weer marge is). Het loon per uur
  (`LOON_W` 8,3) blijft. Vergeleken: `LOON_W` 6,8 bij 16 uur gaf maar 42,8%; 12 uur geeft hetzelfde als 14 (de bot werkt
  8 + 4 uur). Gewone gratis speler Peetvader dag 84,8 (band 82 tot 88); `npm run sim -- --streng` groen.


Misbruikronde en speeltest desktop (A2-9, besluiten groepseigenaar 12 dec):
| Feit | Waarde | Bron | In de code |
|---|---|---|---|
| Slag en duel: geen mens | gemeten op de **ruwe** reactie (de tik plus de correctie die de browser voor zijn bron aftrok, `correctie` in het lijf, hooguit `CORRECTIE.max` 150 ms): bij 4 of meer reacties de middelste onder **110 ms**, of alle binnen **15 ms** van elkaar: de slag telt als verloren (0 rondes), signaal `reactie`. Reacties onder 120 ms (na de correctie) tellen nooit als gewonnen ronde (`FAM.speelNa`). Een snelle speler op een telefoon (±170 ms gecorrigeerd, ruw ±250 ms) blijft er ruim buiten. Een script dat wisselend 120 tot 200 ms wacht, vangt deze regel niet; dat is de taak van de bewaker. | besluit groepseigenaar (deel 4) | `server/routes/familie.js` `MENS_MEDIAAN_MS`, `MENS_SPREIDING_MS` |
| Beslag bij een arrestatie na een klus | 5% van je contant, hooguit **3 × de hoogste buit** van die klus (met je bonussen, snel of met het spel, de hoogste van de twee); vooraf op het klusblad | besluit groepseigenaar | `server/routes/klus.js` `BESLAG_MAX_BUIT`, `lib/bron.js` `zetCel(beslagMax)` |
| Celstraf na een klus | één getal: de start legt `celS` vast (met de hitte van een mislukte klus met het slechtste spel); meegaan × 0,8, een mislukte vlucht × 1,25 (straf hooguit 60 min) | besluit groepseigenaar | `server/routes/klus.js` `vooruitzicht`, `maakVlucht` |
| Proefweek High roller | één keer per account, ook voor een VIP; de VIP-tijd onder de proefweek komt er daarna achteraan | besluit groepseigenaar | `server/lib/lid.js` `startProef` |
| Beloningen van dagdoelen, contracten en seizoenstreden | op de rang van het moment dat ze gehaald werden (uit het grootboek), nooit hoger dan nu | besluit groepseigenaar | `server/routes/doelen.js` `rangOp` |
| Rem op de API | 300 per minuut per spelsessie, 3.000 per adres; het casino heeft eigen remmen; opslaan 30 per minuut | 02 §8.4 | `server/routes/auth.js`, `server/routes/spel.js` |
| Minigames | de server speelt de opname na (klus, huurmoord, ontsnappen, verhoor, bajeswerk, oefenen) en zijn uitslag geldt, ook als de browser iets anders meldde. Een druk direct na het aftellen mag na de correctie een negatieve t hebben (tot −`CORRECTIE.max`, 150 ms) en speelt mee zoals in de browser. Een verschil van hooguit **1 treffer** (ook precies of fouten) en **0,03** in de score is geen overtreding en gaat niet naar de bewaker. 422 "slordig" (s 0,2, signaal `score`) alleen bij een ontbrekende opname, een onmogelijke (drukken na het inleveren, meer dan **300** drukken, een speelduur die meer dan 1,5 s langer is dan het ticket open stond, een spel dat niet afloopt) of een groter verschil. Het antwoord zegt dan wat er gebeurde (de uitslag met `telt: 'klopt_niet'` en de tekst). | besluit groepseigenaar | `server/lib/naspelen.js` `VERSCHIL`, `MAX_DRUKKEN`, `SPELING_MS` |
| Mo na de eerste training | opdrachten kluis1, bank1, familie1, casino1 (alleen 18+, anders overgeslagen), zaak1; elk één keer **20 × X(r) XP** (geen geld), samen ±100 × X(r) tegen ±1.000 per dag aan klussen | besluit groepseigenaar | `server/lib/eerste-dag.js` `BELOONDE`, `BELONING_X` |
| Startkleren | komen in de kast, worden niet vanzelf aangetrokken: je draagt wat je in "Wie ben jij?" koos | besluit groepseigenaar | `server/routes/winkel.js` `geefStartkleren` |
| Statusbezit | speedboot (rang 12, 20 × I(12), brons), renpaard (14, 40 × I(14), zilver), kunstwerk (16, 40 × I(16), goud, hooguit 5; was 20 × I(16) en goedkoper dan het renpaard), jacht (18, 100 × I(18), platina), eigen eiland (19, 400 × I(19), diamant); **prijs en rand lopen samen op** (elk ding duurder dan het vorige, met een hogere rand; besluit 18 dec, hertest punt 10); prijs afgerond op twee cijfers (€ 4.700.000 / 16 mln / 27 mln / 110 mln / 580 mln); met wit geld van de bank; **niet te verkopen** (0 terug); telt niet als vermogen voor de belasting; geen kans, buit of XP; titel en rand van het duurste ding; ranglijst "Aanzien" = wat je er dit seizoen aan uitgaf | besluit groepseigenaar (late spel, voorstel A) | `gedeeld/data/status.js`, `server/routes/bezit.js` |
- 13 dec: wie een klusspel start en niets doet (score onder 0,15) krijgt buitfactor 0,70, onder Snel zonder spel (0,80). De formule 0,85 + 0,4 × s voor wie speelt is ongewijzigd. Simulatie streng groen.
