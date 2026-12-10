# 07 · Casino: definitief ontwerp

Voor het klikspel en (als dezelfde module) de casinogebouwen in de Pixelstad. Onderbouwing: inventaris 03 (casino) en de
samenvattingen van 01, 02, 04 en 08. Elke RTP in dit stuk is nagerekend met `docs/revamp/ontwerp/casino-sim/` (§9).

Uitgangspunten in één alinea: het casino speelt alleen met spelgeld. De server trekt het toeval, houdt de inzet in, betaalt
uit en bewaart alles wat geheim moet blijven. Elk spel heeft een vaste RTP tussen 94% en 99,6%, voor iedereen dezelfde.
Lidmaatschap geeft limieten, gemak, extra tafels en uiterlijk, nooit betere kansen. Het casino wast geen geld.

---

## 1. Aanbod bij de lancering

Tien spellen en een gratis rad. Liever tien die af zijn dan vijftien die half zijn.

| Groep | Spel | Besluit | Waarom |
|---|---|---|---|
| Slots | **Suikerbaron** (6×5, overal betalen, tumbles) | Houden | Mooiste slot, enige tumbleslot na het schrappen van Kluiskraker |
| | **Visdief** (5×4, 20 lijnen, vissen vangen) | Houden, verbeteren | Sterk thema; kopen gelijkgetrokken met draaien, blur eruit |
| | **Gouden Draak** (5×3, gratis spins + muntenbonus) | Houden, afmaken | Enige hold-and-win; hervatten werkt via de kern (§4) |
| | Kluiskraker (10×10) | **Weg** | Tweede tumbleslot, onleesbaar op de telefoon (vakjes 33 px), zwaarste scherm. De vakjes-vermenigvuldiger bewaren we voor een later 7×7-slot |
| Snel | **Hoogvlieger** | **Ombouwen tot crashspel** | Nu geen enkele keuze, 33 s per vlucht, RTP 88%. Wordt: jij beslist wanneer je uitstapt |
| | **Mines** (5×5) | Houden, vaste RTP | Oplopende RTP per vakje was niet uit te leggen en ging met cashback boven 100% |
| | **Krasloten** | Nieuw | Snel, past bij de telefoon, makkelijk eerlijk te maken (prijs eerst, kaart daarna) |
| | Dubbel of niks (munt) | **Weg** | 0% huisvoordeel maakte het een gratis witwasmachine. Een munt met huisvoordeel is geen spel meer |
| Tafels | **Blackjack** (+ Perfect Pairs, 21+3) | Houden, verbeteren | Echte regels; erbij: overgeven. Dichte kaart blijft op de server |
| | **Roulette** (Europees) | Houden | Sterkste spel; snelheidsknop erbij |
| | **Videopoker** (Jacks or Better 9/6) | Nieuw | Pokerhanden zonder dealer, eerlijk, weinig code, past op een telefoonscherm |
| | Three Card Poker, Texas Hold'em | **Weg bij de lancering** | Twee keer poker tegen de bank naast videopoker. Hold'em kan later terug in de achterzaal |
| Achterzaal (VIP en High roller) | **Baccarat** | Nieuw | Snel, weinig keuzes, past bij een privézaal |
| Gratis | **Dagelijks rad** | Nieuw | Reden om terug te komen; geen inzet |
| Later (fase 2) | Wedden op straatraces | Uitgesteld | Hoort bij de races in de stad en heeft een gedeelde klok voor alle spelers nodig. Ontwerp in §8.4, bouw na de lancering |
| Buiten het casino | Wapenkisten | Verhuizen | Hoort bij kleding en spullen, niet in de casinobalk (zie raakvlakken) |

Toegang: het casino opent vanaf rang 2 en alleen na de 18+-bevestiging (§7). Alle spellen staan voor iedereen open, behalve
de achterzaal.

---

## 2. Per spel

Vaste afspraken voor alle spellen:

- **Inzet** kies je uit de inzetladder (1, 2, 2,5, 5 × 10ⁿ) tussen de minimum- en maximuminzet van jouw rang, kaart en
  lidmaatschap (§5.3). Bedragen in hele centen; uitbetaling wordt afgerond naar beneden op een cent.
- **RTP** staat in de lobby en in "Zo werkt het", met de maximale winst en een volatiliteit van 1 tot 3 (laag, middel, hoog).
- **Tempo**: 1× en 2× voor iedereen, 3× voor VIP en High roller. `prefers-reduced-motion` zet animaties op de snelste stand
  die je mag gebruiken en laat bewegende achtergronden weg.
- **Telefoon**: speelveld boven, één bedieningsbalk van 72 px onderin binnen duimbereik, nooit scrollen tijdens een ronde,
  geen tikvlak kleiner dan 44 px.
- **Verversen of verbinding kwijt**: de uitslag staat op de server vóór de animatie begint. Wat er per spel gebeurt staat
  per spel hieronder; het algemene mechanisme in §4.4.

### 2.1 Suikerbaron (slot, volatiliteit 2)

- **Regels**: 6 kolommen × 5 rijen. 8 of meer dezelfde snoepjes waar dan ook betalen. Winnende snoepjes knallen weg, de
  rest valt naar beneden, nieuwe vallen erin, zolang er winst valt. 4 of meer lolly's = 10 gratis spins; lolly's betalen
  zelf 3× (4), 5× (5), 100× (6+). In de gratis spins vallen kauwgomballen met ×2 tot ×1.000; heeft een spin winst, dan
  tellen alle ballen op het scherm bij elkaar op en gaat de winst van die spin daarmee keer. 3 lolly's in de bonus = 5 spins erbij.
- **Uitbetaling** (× inzet, voor 8-9 / 10-11 / 12-14 / 15+):

| Snoepje | Gewicht | Basisspel | Gratis spins |
|---|---|---|---|
| Drop | 23 | 0,46 / 1,10 / 2,74 / 7,31 | 0,66 / 1,57 / 3,93 / 10,48 |
| Zuurtje | 21 | 0,73 / 1,46 / 3,65 / 9,13 | 1,05 / 2,10 / 5,24 / 13,10 |
| Spekje | 19 | 0,91 / 1,83 / 5,48 / 14,61 | 1,31 / 2,62 / 7,86 / 20,97 |
| Gombeer | 16 | 1,46 / 2,74 / 7,31 / 18,26 | 2,10 / 3,93 / 10,48 / 26,21 |
| Zuurstok | 13,5 | 1,83 / 3,65 / 10,96 / 27,39 | 2,62 / 5,24 / 15,72 / 39,31 |
| Bonbon | 11 | 2,74 / 5,48 / 14,61 / 36,53 | 3,93 / 7,86 / 20,97 / 52,42 |
| Donut | 8,5 | 3,65 / 9,13 / 21,92 / 54,79 | 5,24 / 13,10 / 31,45 / 78,62 |
| Stroopwafel | 6,5 | 5,48 / 14,61 / 36,53 / 91,31 | 7,86 / 20,97 / 52,42 / 131,04 |
| Snoeppot | 4,5 | 14,61 / 36,53 / 91,31 / 219,15 | 20,97 / 52,42 / 131,04 / 314,50 |

  Lolly: gewicht 2,1 (bonus 2,4). Kauwgombal (alleen bonus, gewicht 10): ×2 (300), ×3 (230), ×4 (170), ×5 (130), ×6 (90),
  ×8 (70), ×10 (55), ×12 (35), ×15 (25), ×20 (16), ×25 (10), ×50 (4), ×100 (1,6), ×250 (0,6), ×500 (0,25), ×1.000 (0,15).
  Motor: `zoet.js` met `PAYK 1,8 × basisK 1,0146` in het basisspel en `× FS_K 1,456` in de bonus; de tabel hierboven is
  wat de server betaalt (afgerond op 0,01×).
- **Bonus kopen**: 102× de inzet, altijd 4 lolly's. **Maximale winst** 5.000× per ronde.
- **RTP**: 96,0% (doel), bonus kopen ±95,6% (§9). Bonus 1 op ±337 spins, gemiddeld ±94×. Raak (iets terug) 38,9%.
- **Tempo**: spin 1,6 s + 0,45 s per tumble op 1×; bonus van 10 spins ±25 s op 1×, ±9 s op 3×.
- **Telefoon**: bord 6×5 op één canvas, vakjes ±54 px op 360 px breed. Bedieningsbalk: inzet − / +, Draai, snelheid,
  Automatisch, Bonus kopen (achter "⋯" als het niet past).
- **Verversen**: ronde is al afgerekend. Je ziet "Je bonus loopt nog" en kijkt verder vanaf de laatste getoonde spin, of
  tikt "Toon de uitslag" voor de samenvatting.

### 2.2 Visdief (slot, volatiliteit 3)

- **Regels**: 5 rollen × 4 rijen, 20 vaste lijnen, winst van links naar rechts (3, 4, 5 op een lijn). Boei = scatter, hooguit
  één per rol; 3/4/5 boeien = 10/12/15 gratis spins. In de bonus heeft elke vis een waarde; een Visdief (wild) pakt alle
  vissen op het scherm (twee Visdieven pakken alles twee keer). Elke 4 gevangen Visdieven geeft een nieuwe ronde van 10 spins
  met ×2, ×3 en ×10.
- **Uitbetaling** (× totale inzet per lijn, voor 3 / 4 / 5):

| Symbool | Gewicht | Basisspel | Gratis spins (vóór ronde-×) |
|---|---|---|---|
| Dobber, Haak | 30 | 0,86 / 3,23 / 12,93 | 0,81 / 3,04 / 12,15 |
| Wormen | 27 | 1,08 / 4,31 / 17,24 | 1,01 / 4,05 / 16,20 |
| Molen | 25 | 1,08 / 5,39 / 21,56 | 1,01 / 5,06 / 20,25 |
| Visnet | 23 | 1,29 / 6,47 / 25,87 | 1,21 / 6,08 / 24,30 |
| Koffer | 13 | 3,23 / 12,93 / 53,89 | 3,04 / 12,15 / 50,63 |
| Speedboot | 10 | 4,31 / 19,40 / 86,22 | 4,05 / 18,23 / 81,00 |
| Hengel | 8 | 6,47 / 32,33 / 150,89 | 6,08 / 30,38 / 141,75 |
| Vis | 14 (bonus 50) | 2,16 / 8,62 / 32,33 | 2,03 / 8,10 / 30,38 |

  Viswaarden (× inzet, gewicht): 0,5 (300), 1 (260), 2 (200), 3 (140), 5 (110), 10 (70), 15 (40), 25 (22), 50 (10), 100 (3),
  250 (0,6), 500 (0,15), 1.000 (0,04); grote vissen vaker in hogere rondes (tabel `BIG` in `vis.js`). Boei 8,3% per rol.
- **Bonus kopen**: 67× (was 66×: dat betaalde 6 procentpunt beter dan draaien). **Maximale winst** 10.000×.
- **RTP**: 96,0%, kopen ±95,4%. Bonus 1 op ±198, bonus van 10 spins gemiddeld ±61×. Raak 25,4%.
- **Tempo**: spin 1,8 s op 1×, rollen stoppen na elkaar (0,15 s). **Telefoon**: 5×4 op canvas, vakjes ±64 px.
- **Verversen**: als Suikerbaron.

### 2.3 Gouden Draak (slot, volatiliteit 2)

- **Regels**: 5 rollen × 3 rijen, 20 lijnen. Parel (wild) op rol 2-4. Gong (scatter) op rol 1, 3, 5: 3 gongs = 10 gratis spins
  met een reuzensymbool van 3×3 in het midden (gong op rol 1 + reuzengong + gong op rol 5 = 3 spins erbij). Gouden munten
  (11,5% per vakje) met een waarde of jackpot; 6 of meer = Muntenbonus: munten plakken, 3 spins, elke nieuwe munt zet de
  teller terug op 3. Alle 15 vakjes vol = Mega.
- **Uitbetaling** (× inzet, voor 3 / 4 / 5):

| Symbool | Gewicht | Basisspel | Gratis spins |
|---|---|---|---|
| Gelukskoekje, Eetstokjes | 30 | 0,68 / 2,03 / 6,77 | 0,23 / 0,68 / 2,28 |
| Theepot | 27 | 0,85 / 2,54 / 8,46 | 0,28 / 0,85 / 2,84 |
| Jade | 25 | 0,85 / 3,38 / 10,15 | 0,28 / 1,14 / 3,41 |
| Waaier | 15 | 1,69 / 6,77 / 20,31 | 0,57 / 2,28 / 6,83 |
| Lantaarn | 12 | 2,54 / 10,15 / 33,85 | 0,85 / 3,41 / 11,38 |
| Gelukskat | 9 | 3,38 / 13,54 / 50,77 | 1,14 / 4,55 / 17,06 |
| Draak | 6 | 5,08 / 25,39 / 101,55 | 1,71 / 8,53 / 34,13 |

  In de gratis spins betaalt een lijn minder, maar het reuzensymbool maakt bijna elke spin raak.
  Munten (× inzet, gewicht): 1 (300), 2 (240), 3 (170), 4 (120), 5 (90), 8 (55), 10 (40), 15 (22), 20 (14), 25 (9), 50 (2),
  Mini 10× (7), Minor 25× (2), Major 100× (0,3). Mega = 5.000×.
- **Bonus kopen**: gratis spins 53×, muntenbonus 42×. **Maximale winst** 5.000×.
- **RTP**: 96,0%; kopen gratis spins ±95,9%, muntenbonus ±95,3%. Gratis spins 1 op ±242 (gem. ±51×), muntenbonus 1 op ±257
  (gem. ±40×), bord vol 1 op ±1.900 muntenbonussen. Raak 27,6%.
- **Weg uit de motor**: alle lidmaatschapsfactoren (`VIP_KT`, `SC.t`, `COIN.t`, `JPT`, `MEGT`), net als bij de andere slots.
- **Verversen**: hervatten vanaf de laatst getoonde spin (de oude fout "speelt alles opnieuw" verdwijnt met de kern).

### 2.4 Hoogvlieger (crashspel, volatiliteit 3)

- **Regels**: je zet in en stelt "Automatisch uitstappen bij" in (standaard 2,00×, minimaal 1,01×). Het vliegtuig stijgt op,
  de vermenigvuldiger loopt op als `m(t) = e^(0,12·t)`. Druk op **Uitstappen** voordat de motor uitvalt: je krijgt inzet × m.
  Valt de motor eerder uit, dan ben je je inzet kwijt. Elke speler vliegt zijn eigen vlucht.
- **Trekking**: knalpunt `c = floor(100 × 0,97 / (1 − U)) / 100`, minimaal 1,00, maximaal 1.000 (U = 52 bits van de server).
  Uitstappen op x wint als c ≥ x. Daardoor is P(c ≥ x) = 0,97 / x en is de **RTP 97,0% voor elk doel**. Direct uitvallen
  (onder 1,01×): 3,96%.
- **Uitbetaling**: inzet × de vermenigvuldiger waarop je uitstapt. **Maximale winst** 1.000× (na ±58 s).
- **Tempo**: 2× na 5,8 s, 10× na 19 s, 100× na 38 s; mediaan knalpunt 1,93×. Wie op 2× uitstapt, vliegt gemiddeld 4 s.
- **Uitstappen en vertraging**: de knop stuurt de vermenigvuldiger die je zag. De server accepteert die als hij niet hoger is
  dan `m(servertijd sinds start + 0,3 s)`; je wint als die waarde ≤ c. Vals spelen met de klok levert niets op: wie een
  hogere waarde claimt, neemt gewoon meer risico.
- **Telefoon**: grote teller midden in beeld, knop "Uitstappen €…" over de volle breedte onderin. Laatste 20 knalpunten als strook.
- **Verbinding kwijt**: de server vliegt door en stapt uit op jouw automatische grens. Na verversen zie je de uitslag.

### 2.5 Mines (volatiliteit 1 tot 3, kies je zelf)

- **Regels**: 5×5 vakjes, kies 1, 3, 5, 10, 15, 20 of 24 bommen. Elk veilig vakje verhoogt de vermenigvuldiger; uitbetalen
  wanneer je wilt. Raak je een bom, dan is de inzet weg.
- **Vermenigvuldiger** na k veilige vakjes: `floor(0,97 / P(k) × 100) / 100`, met P(k) de kans om k keer veilig te zijn.
  Een stap boven 5.000× wordt niet aangeboden; je wordt dan automatisch uitbetaald.

| Bommen | 1e | 2e | 3e | 4e | 5e | 6e | Laatste stap |
|---|---|---|---|---|---|---|---|
| 1 | 1,01 | 1,05 | 1,10 | 1,15 | 1,21 | 1,27 | 24e: 24,25 |
| 3 | 1,10 | 1,25 | 1,44 | 1,67 | 1,95 | 2,30 | 22e: 2.231 |
| 5 | 1,21 | 1,53 | 1,95 | 2,53 | 3,32 | 4,43 | 18e: 2.454,10 |
| 10 | 1,61 | 2,77 | 4,90 | 8,98 | 17,16 | 34,32 | 11e: 3.167,52 |
| 15 | 2,42 | 6,46 | 18,59 | 58,43 | 204,50 | 818,03 | 7e: 3.885,65 |
| 20 | 4,85 | 29,10 | 223,10 | 2.454,10 | | | 4e |
| 24 | 24,25 | | | | | | 1e |

- **RTP**: 97,0% vóór afronding; na afronding per stap tussen 96,25% en 97,00% (exact, §9).
- **Tempo**: een vakje openen 120 ms animatie, verdekt de serverronde (§4). **Telefoon**: vakjes 56 px, balk onder het veld
  met "Uitbetalen €…" en de volgende vermenigvuldiger.
- **Verversen**: het veld staat er nog met dezelfde open vakjes. De bommen staan alleen op de server.

### 2.6 Krasloten (volatiliteit 2)

- **Regels**: kraskaart met 9 vakjes. Drie dezelfde bedragen = je wint dat bedrag. Krassen met je vinger of "Alles open".
- **Trekking**: de server trekt eerst de prijs uit de tabel, en maakt daarna een kaart die precies die prijs toont (andere
  bedragen hooguit twee keer). De tekening heeft dus geen invloed op de kans.

| Prijs (× inzet) | 1 | 2 | 5 | 10 | 20 | 100 | 1.000 |
|---|---|---|---|---|---|---|---|
| Kans | 1 op 5 | 1 op 6 | 1 op 25 | 1 op 100 | 1 op 400 | 1 op 2.000 | 1 op 60.000 |

- **RTP 95,0%** (exact). Raak 42,0%, meer dan je inzet 22,0%. **Maximale winst** 1.000×.
- **Tempo**: ±4 s per kaart met krassen, 1 s met "Alles open". **Telefoon**: kaart van 300 px, krassen op canvas (wismasker).
- **Verversen**: al afgerekend; de kaart komt terug met wat je al gekrast had (de server bewaart `gezienTot`).

### 2.7 Blackjack (volatiliteit 1)

- **Regels**: 6 kaartspellen, voor elke hand opnieuw geschud. Dealer staat op soft 17 en kijkt bij aas of 10 of hij
  blackjack heeft. Blackjack betaalt 3:2. Verdubbelen op elke eerste twee kaarten, ook na splitsen. Eén keer splitsen;
  gesplitste azen krijgen één kaart. **Nieuw: opgeven** (de helft terug) op je eerste twee kaarten. Geen verzekering
  (een slechte inzet die op de telefoon alleen ruimte kost).
- **Knoppen**: Kaart, Pas, Dubbel, Splits, Opgeven. Grijze knop met reden als het niet mag.
- **Uitbetaling**: winst 1:1, blackjack 3:2, gelijk = inzet terug.
- **Bijzetten**: Perfect Pairs (perfect paar 27:1, gekleurd paar 12:1, gemengd paar 6:1) en 21+3 (drie gelijk in één kleur
  100:1, straat in kleur 40:1, drie gelijk 30:1, straat 10:1, kleur 5:1).
- **RTP**: hoofdspel 99,58% met basisstrategie (simulatie, 20 mln. handen); Perfect Pairs 97,11%, 21+3 95,38% (exact).
- **Tempo**: ±8 s per hand. **Telefoon**: dealer boven, jouw hand onder, knoppen in de balk; kaarten 64×90 px.
- **Verversen**: de hand staat er nog. De dichte kaart en de volgende kaarten staan alleen op de server.

### 2.8 Roulette (volatiliteit 1 tot 3)

- **Regels**: Europees wiel (0 tot 36). Alle binnen- en buiteninzetten plus de wielgroepen (Buren van nul, Overkant,
  Weesjes, Nulspel). Ongedaan maken, wissen, verdubbelen, herhalen blijven.
- **Uitbetaling**: inzet × 36 / aantal getallen (vol 35:1, paard 17:1, enz.). **RTP 97,30%** voor elke inzet (exact).
- **Tempo**: draai 6,5 s (1×), 3,5 s (2×), 2 s (3×). **Telefoon**: tafel liggend in een schuifvlak met het wiel bovenin; bij
  draaien schuift het wiel groot in beeld.
- **Verversen**: al afgerekend; de laatste uitslag staat bovenaan in de geschiedenisstrook.

### 2.9 Videopoker: Jacks or Better (volatiliteit 1)

- **Regels**: je krijgt 5 kaarten, tikt aan welke je houdt ("Vast"), en ruilt de rest één keer. 52 kaarten, elke hand geschud.
- **Uitbetaling** (× inzet): Royal flush 800, Straat in kleur 50, Carré 25, Full house 9, Kleur 6, Straat 4, Drie gelijk 3,
  Twee paar 2, Paar boeren of hoger 1.
- **RTP 99,54%** met de beste keuze (exact over alle 2.598.960 handen, §9). Een knop "Tip" bestaat niet: de tabel en de uitleg
  zijn genoeg, en zo blijft het een spel.
- **Tempo**: ±5 s per hand. **Telefoon**: vijf kaarten van 62 px breed op een rij, uitbetaaltabel compact erboven met de rij
  van je huidige hand gemarkeerd.
- **Verversen**: de eerste vijf kaarten staan er nog; welke je vast had gezet onthoudt de browser. De ruilkaarten liggen op de server.

### 2.10 Baccarat (achterzaal, volatiliteit 1)

- **Regels**: 8 kaartspellen, vaste trekregels (punto banco). Zet op Speler, Bank of Gelijk.
- **Uitbetaling**: Speler 1:1, Bank 0,95:1 (5% commissie), Gelijk 9:1 (in plaats van het gangbare 8:1, dat onder onze
  ondergrens van 94% valt). Bij gelijkspel krijg je je inzet op Speler en Bank terug.
- **RTP**: Speler 98,76%, Bank 98,94%, Gelijk 95,16% (exact).
- **Tempo**: ±6 s per hand. High roller: kaarten "knijpen" (langzaam omslaan met de vinger).

### 2.11 Dagelijks rad (gratis)

- Eén draai per kalenderdag (Europe/Amsterdam), VIP twee, High roller drie. Geen inzet, dus geen RTP.
- Vakken (waarde in U = referentie-uurinkomen van je rang, §5.1): 0,05 U (40%), 0,1 U (25%), 0,25 U (15%), gratis kraslot
  van 0,05 U (12%), 0,5 U (6%), 2 U (1,8%), 10 U (0,2%). Verwachte waarde **0,174 U** per draai (ongeveer 10 minuten klussen).
- Zeven dagen achter elkaar gedraaid: de zevende draai krijgt een extra kraslot. Geld uit het rad is wit.

---

## 3. Lobby, indeling en schermen

### 3.1 Lobby

**Telefoon (360 tot 430 px)**, van boven naar beneden:

1. Kopbalk: terug, "Casino", saldo wit en zwart, betaalkeuze (Automatisch / Alleen wit / Alleen zwart).
2. Regel in klein, vast: "Spelgeld · 18+ · Je kunt hier geen echt geld winnen."
3. Kaart **Verder spelen**: lopende ronde of nog niet bekeken bonus ("Je bonus in Visdief loopt nog").
4. Rij met het **Rad** (als je mag draaien) en de **uitdagingen van vandaag** (3 balkjes met voortgang).
5. Tabs: Alles · Slots · Snel · Tafels · Achterzaal. Spellen als tegels in twee kolommen: tekening, naam, RTP,
   volatiliteit (1 tot 3 stippen), maximale winst. Achterzaal voor gratis spelers: één tegel met slot en "Voor VIP en High roller".
6. Onderaan: Mijn kaart · Statistieken · Mijn limieten · Pauze nemen.

**Desktop**: linkerkolom (280 px) met kaart, uitdagingen en toernooi; rechts een raster van 4 tegels breed. Verder gelijk.

Tegels gebruiken de bestaande illustraties uit `covers.js`, als statische afbeelding (geen animatie in de lobby).

### 3.2 In een spel

- Kopbalk 48 px: terug naar de lobby, spelnaam, saldo, geluid, "⋯" (Zo werkt het, Geschiedenis, Limieten, Controleer een ronde).
- Speelveld: zo groot als past, verhouding vast per spel.
- Bedieningsbalk 72 px onderin (telefoon) of onder het veld (desktop). Inzet als − / bedrag / + (tik op het bedrag opent de ladder).
- "Netto deze sessie" staat klein in de balk (tik om te verbergen).
- Wisselen van spel kan altijd: een lopende ronde blijft op de server staan (§4.4).

### 3.3 Mijn kaart (loyaliteit)

| Kaart | Punten nodig | Limietfactor kaartK | Kaartgeld (deel van het huisvoordeel terug) | Uiterlijk |
|---|---|---|---|---|
| Basis | 0 | 1 | 0% | grijs |
| Brons | 100 | 1,5 | 10% | brons |
| Zilver | 500 | 2 | 20% | zilver |
| Goud | 2.000 | 3 | 30% | goud |
| Platina | 6.000 | 4 | 40% | platina |
| Zwart | 15.000 | 5 | 50% | zwart met je naam |

- **Punten** = inzet × huisvoordeel van het spel / U × 100. Eén punt is dus 1% van een uur inkomen aan verwacht verlies. Zo
  kost elke kaart in elk spel even veel, ook in blackjack (laag huisvoordeel) of op lage inzet. Zwart kost ±150 U verwacht verlies.
- **Kaartgeld** = per dag Σ (inzet × huisvoordeel × kaartdeel), de volgende dag uitbetaald bij je eerste bezoek, in dezelfde
  verhouding wit/zwart als de inzet. Omdat het nooit meer dan 50% van het huisvoordeel is, blijft elk spel onder 100%.
- Kaart blijft voor altijd; geen verval bij de lancering. Lidmaatschap verandert niets aan punten of kaartgeld.

### 3.4 Uitdagingen en toernooi

- **Drie uitdagingen per dag**, getrokken uit een vaste lijst van ±30, voor iedereen dezelfde. Voorbeelden:
  "Speel 20 handen blackjack", "Win in één spin 20× je inzet bij Suikerbaron", "Stap 5 keer uit boven 3× bij Hoogvlieger",
  "Haal een full house of hoger bij videopoker". Nooit "verlies €…" of "zet €… in". Beloning per uitdaging: 25 kaartpunten
  en een gratis kraslot van 0,02 U; alle drie: nog een kraslot van 0,1 U.
- **Weektoernooi** (maandag 00:00 tot zondag 23:59), elke week een ander slot of Hoogvlieger. Score: de drie hoogste
  vermenigvuldigers van de week opgeteld, alleen rondes met minstens 10% van jouw maximuminzet tellen. Zo maakt rang of
  saldo niet uit. Prijzen in U van de winnaar: 1e 20 U, 2e-3e 10 U, 4e-10e 5 U, 11e-100e drie krasloten van 0,05 U.
  De winnaar krijgt een week een titel bij zijn naam ("Haaienvanger", "Suikerbaron van de week").

### 3.5 Statistieken voor de speler

"Mijn casino": per spel rondes, ingezet, terug, netto, jouw RTP naast de echte RTP, grootste winst (bedrag en ×);
grafiek netto per dag over 14 dagen; ontvangen kaartgeld; geschiedenis met filter per spel en bij elke ronde "Controleer".
Bewaartermijn geschiedenis: 50 rondes per spel (gratis), 500 (VIP), 2.000 plus downloaden als CSV (High roller).
Totalen per spel blijven altijd.

---

## 4. De casinokern

### 4.1 Verdeling

| Waar | Bestand | Taak |
|---|---|---|
| Gedeeld | `shared/casino/casino-data.js` | Eén tabel: per spel RTP, huisvoordeel, maximale winst, maxMult, volatiliteit, groep, inzetfactor, kooprijs. Lobby, spel, website en sim lezen dit |
| Gedeeld | `shared/casino/spellen/{suikerbaron,visdief,draak,hoogvlieger,mines,kraslot,blackjack,roulette,videopoker,baccarat,rad}.js` | Pure regels: `trek(rng, keuze)`, `actie(staat, actie, rng)`, `publiek(staat)`. Geen `tune`, geen lidmaatschap |
| Server | `server/casino/rng.js` | Seeds, HMAC-stroom, controle |
| Server | `server/casino/kern.js` | `start`, `actie`, `afrekenen`, limieten, kleur van het geld, kaart, dagtotalen, rate limit |
| Server | `server/casino/routes.js` | De API van §4.3 |
| Browser | `public/js/casino/kern.js` | API-aanroepen met `vraagId`, opnieuw proberen, saldo-in-afwachting, hervatten, geschiedenis |
| Browser | `public/js/casino/bord.js` | Canvas-tekenaar voor de slots, Mines en het kraslot (§10) |
| Browser | `public/js/casino/geluid.js` | Web Audio uit het huidige `sfx.js`: hoofdvolume, per spel aan/uit, start pas na de eerste tik |
| Browser | `public/js/casino/{lobby,kaart,limieten,stats,spel-*}.js` | Schermen |

### 4.2 Wat de server per ronde doet (`kern.start`)

1. Controle: ingelogd, 18+ bevestigd, geen pauze, rang ≥ 2, achterzaal alleen voor VIP/HR (tier van de server), inzet op de
   ladder en ≤ maximuminzet (§5.3), eigen limieten (§7), dagwinstplafond (§5.4), rate limit (1 ronde per 0,7 s per speler,
   80 per minuut), niet al een open ronde in dit spel.
2. In één databasetransactie: inzet afboeken via het grootboek (wit/zwart volgens de betaalkeuze), ronde aanmaken met
   `seed_id` en `nonce`, uitkomst trekken. Is het spel in één keer klaar (slots, kraslot, roulette, baccarat, rad), dan meteen
   uitbetalen en `status = 'klaar'`.
3. Antwoord: publieke staat, stappen voor de animatie, uitbetaling, saldo na afloop.

Bij spellen met keuzes (blackjack, videopoker, Mines, Hoogvlieger) blijft de ronde `open` met een geheime staat (schoen,
bommen, knalpunt) die nooit naar de browser gaat. `kern.actie` past de keuze toe en rekent af als de ronde klaar is.

### 4.3 Protocol

| Aanroep | Invoer | Uitvoer |
|---|---|---|
| `POST /api/casino/start` | `{spel, inzet, keuze, vraagId}` (keuze: bijv. `{koop:'fs'}`, `{bommen:5}`, `{auto:2.0}`, roulette-inzetten) | `{ronde:{id, spel, status, publiek, stappen}, uitbetaling, saldo:{wit,zwart}}` |
| `POST /api/casino/actie` | `{rondeId, actie, data, volgnr, vraagId}` (Kaart, Pas, Vast+Ruil, Open vakje 7, Uitstappen 2,41) | zelfde vorm |
| `GET /api/casino/hoogvlieger/:id` | (lang wachten, of SSE) | antwoord op het moment van uitvallen of uitstappen: `{knal, uit, uitbetaling}` |
| `POST /api/casino/gezien` | `{rondeId, tot}` | `{}` (bewaart hoe ver de animatie kwam) |
| `GET /api/casino/open` | | open rondes en niet uitgekeken rondes per spel |
| `GET /api/casino/geschiedenis` | `{spel, voor}` | 50 per pagina |
| `GET /api/casino/seed` / `POST /api/casino/seed` | `{clientSeed}` | hash van de huidige serverseed; bij wisselen de oude serverseed onthuld |
| `GET /api/casino/stats`, `/kaart`, `/dag` | | §3 |
| `POST /api/casino/rad` | `{vraagId}` | vak en prijs |
| `GET/POST /api/casino/limieten`, `POST /api/casino/pauze`, `POST /api/casino/18plus` | | §7 |

Fouten als `{fout:'inzet_te_hoog', max}` met een vaste lijst codes; de browser zet ze om in zinnen
("Je maximale inzet hier is €2.500.").

**`vraagId`** (uuid uit de browser) maakt elke aanroep idempotent: dezelfde `vraagId` binnen 24 uur geeft hetzelfde
antwoord en boekt niets dubbel. Geen antwoord binnen 4 s: de browser probeert het met dezelfde `vraagId` opnieuw (na 1, 2,
4 s) en toont "Verbinding kwijt, we proberen het opnieuw". De knoppen zijn dan geblokkeerd.

### 4.4 Toeval, eerlijkheid en hervatten

- Per speler één actief seedpaar: `serverSeed` (32 bytes, geheim), `clientSeed` (16 tekens, door de speler te veranderen
  als er geen open ronde is), `nonce` (+1 per ronde). Vooraf zie je `sha256(serverSeed)`.
- Toevalsstroom: blok i = `HMAC-SHA256(serverSeed, clientSeed + ':' + nonce + ':' + i)`, 8 getallen van 32 bits per blok,
  getal / 2³² is een kommagetal in [0, 1). Hoogvlieger neemt twee getallen samen voor 52 bits. Schudden: Fisher-Yates.
- Na wisselen van seed kun je bij elke oude ronde "Controleer" kiezen: de browser rekent met de gedeelde spelcode de
  uitkomst na en laat zien dat hij gelijk is. Dat kan, omdat de regels pure functies zijn.
- **Saldo in afwachting**: de server heeft al uitbetaald, maar de browser toont `saldo − uitbetaling` tot de animatie klaar
  is, met een klein "+ nog te zien". Per ronde, niet één gedeelde `slotPending` meer.
- **Hervatten**: `GET /api/casino/open` geeft per spel de open ronde en de afgerekende rondes met `gezien_tot < eind`.
  De browser vraagt "Verder kijken" of "Toon de uitslag". Elk spel heeft zijn eigen ronde; wisselen naar een ander spel
  verstoort niets.
- **Open rondes die blijven liggen**: na 24 uur rondt de server ze af met de veiligste keuze: blackjack Pas op alle handen,
  videopoker alle kaarten vast, Mines uitbetalen wat er staat (geen vakje open: inzet terug), Hoogvlieger is altijd binnen een
  minuut klaar.

### 4.5 Gegevens

```
casino_rondes  id BIGINT PK, user_id, spel VARCHAR(16), inzet BIGINT, inzet_wit BIGINT, uitbetaling BIGINT,
               status ENUM('open','klaar'), seed_id, nonce INT, publiek JSON, geheim JSON, stappen JSON,
               gezien_tot SMALLINT, vraag_id CHAR(36) UNIQUE(user_id, vraag_id), gemaakt, klaar
               INDEX(user_id, spel, id), INDEX(status, gemaakt)
casino_seeds   id, user_id, server_seed, hash, client_seed, nonce, actief, onthuld_op
casino_dag     user_id, dag DATE, ingezet, uitbetaald, verwacht_verlies, kaartgeld, rad_draaien, uitdagingen JSON  PK(user_id, dag)
casino_speler  user_id PK, punten, kaart, achttien_op, pauze_tot, limieten JSON, limieten_vanaf JSON, client_seed
casino_week    week, spel, user_id, score, top3 JSON  PK(week, user_id)
```

Bedragen in centen, net als het grootboek (ontwerp 02). `geheim` wordt nooit naar buiten gestuurd en na afloop alleen bewaard
voor "Controleer".

---

## 5. Economieregels in code

Alle regels staan in `shared/casino/casino-data.js` en worden bij het opstarten van de server gecontroleerd
(`kern.controleerRegels()` gooit een fout als er één niet klopt). Het sim-script controleert dezelfde regels (§9).

### 5.1 Ondergrens en bovengrens van de RTP

- Elk spel en elke inzetsoort: **94,0% ≤ RTP ≤ 99,6%**, dus huisvoordeel tussen 0,4% en 6%. Geen spel met 0%.
- Slots hebben één doel-RTP van 96,0% (± 0,6 in de controle), Mines en Hoogvlieger 97,0%, krasloten 95,0%.
- Bonus kopen betaalt nooit beter dan draaien (controle: koop-RTP ≤ basis-RTP + de simulatiemarge).
- Afronding altijd naar beneden op een cent; nooit in het voordeel van de speler.

### 5.2 Cashback (kaartgeld) onder het huisvoordeel

`kaartgeld = inzet × huisvoordeel(spel) × kaartdeel`, met `kaartdeel ≤ 0,5`. Geen aparte percentages per spel meer
(daar zaten de lekken bij Mines en Hold'em). Lidmaatschap verhoogt kaartgeld niet.

### 5.3 Maximale inzet en maximale uitbetaling per ronde

U(r) is het referentie-uurinkomen van rang r uit het ontwerp economie (wat een actieve speler op die rang per uur
verdient met klussen). Alles schaalt daarmee, zodat het casino op elke rang even zwaar weegt.

```
maxUitbetaling = 50 · U(r) · kaartK · lidK                        lidK: gratis 1 · VIP 1,5 · High roller 3
maxInzet(spel) = min( g(spel) · U(r) · kaartK · lidK ,  maxUitbetaling / maxMult(spel) )
minInzet       = 0,001 · U(r), afgerond naar de ladder
```

| Spel | g | maxMult | Bindend bij gratis, Basis (U = 1) |
|---|---|---|---|
| Suikerbaron, Gouden Draak | 0,01 | 5.000 | 0,01 U |
| Visdief | 0,01 | 10.000 | 0,005 U (door maxUitbetaling) |
| Mines | 0,02 | 5.000 | 0,01 U |
| Hoogvlieger, Krasloten | 0,02 | 1.000 | 0,02 U |
| Videopoker | 0,02 | 800 | 0,02 U |
| Blackjack (hoofdspel), Roulette (totaal per draai), Baccarat | 0,05 | 36 | 0,05 U |
| Bijzetten blackjack, Gelijk bij baccarat, roulette per nummer | 0,005 | 101 | 0,005 U |

Omdat de inzet al begrensd is door `maxUitbetaling / maxMult`, wordt een uitbetaling nooit afgekapt en blijft de RTP exact.
Voorbeeld met U = €100.000 (midden van het spel): gratis Basis slots tot €1.000 per spin, maximaal €5 mln. per ronde;
High roller met Zwarte kaart slots tot €15.000, maximaal €75 mln.

### 5.4 Daglimieten

- **Dagwinstplafond**: netto casinowinst per kalenderdag maximaal 150 U × lidK. Wie daarboven zit, maakt zijn ronde af en
  kan tot middernacht niet meer inzetten: "De kassa zit vol voor vandaag. Morgen ben je weer welkom." Eén ronde wordt
  nooit afgekapt, dus de RTP verandert niet.
- **Rad**: 1 / 2 / 3 per dag. **Uitdagingen**: 3 per dag. **Kaartgeld**: maximaal 25 U per dag.
- Geen verplichte speeltijd of pauze meer (dat was nep-schaarste); wel de eigen limieten uit §7.

### 5.5 Witwassen: het casino wast niet

- **De kleur volgt het geld**: een ronde boekt `inzet_wit` en `inzet_zwart` volgens je betaalkeuze, en de uitbetaling gaat
  in dezelfde verhouding terug (`wit = floor(uitbetaling × inzet_wit / inzet)`, de rest zwart). Wie met zwart speelt, wint zwart.
  Kaartgeld volgt de verhouding van de dag.
- Daarmee verdwijnen verdenking, casinoban en politiecontrole in het casino (`czSus`, `witwas.js:196-213`, `actions.js:96`).
- Voorstel aan het ontwerp economie voor wie het thema wil houden: een witwasroute **"Fiches wisselen"** bij de kassa met
  vaste kosten van 12%, een wachttijd van 30 minuten, en een plafond van 25% van wat je die dag in het casino hebt ingezet.
  Om €1 te wassen moet je €4 inzetten; met het huisvoordeel erbij ligt de echte prijs tussen ±14% (blackjack) en ±32%
  (krasloten). Geen gratis wasstraat.

### 5.6 Wat dit kost en oplevert

Een speler die een uur slots speelt op de maximuminzet (gratis, Basis: 0,01 U per spin, ±1.200 spins) zet 12 U in en verliest
gemiddeld 0,48 U, een half uur inkomen. Het casino blijft daarmee een geldput die meegroeit met de rang, zonder dat één
avond pech iemand uit het spel haalt.

---

## 6. Lidmaatschap in het casino

| | Gratis | VIP | High roller |
|---|---|---|---|
| RTP, kaartgeld, kaartpunten, bonuskans | gelijk | gelijk | gelijk |
| Limieten (lidK op inzet, uitbetaling, dagplafond) | ×1 | ×1,5 | ×3 |
| Achterzaal: baccarat | | ja | ja |
| Privésalon: blackjack op drie vakken tegelijk, kaarten knijpen bij baccarat, eigen kleur van het laken | | | ja |
| Snelheid | 1×, 2× | + 3× | + 3×, bonus overslaan (meteen de samenvatting) |
| Automatisch draaien | tot 50 | tot 100 | tot 250 |
| Rad per dag | 1 | 2 | 3 |
| Geschiedenis | 50 per spel | 500 | 2.000 + CSV |
| Uiterlijk | | gouden rand om je kaart, VIP-fiches | zwarte kaart met je naam, eigen fiches, gouden lobbythema |

Automatisch draaien vraagt altijd een stopgrens ("Stop als mijn saldo onder € … komt") en stopt bij een bonus.

---

## 7. Verantwoord spelen

- **18+**: bij het eerste bezoek: "Het casino is voor 18 jaar en ouder. Je speelt met spelgeld: je kunt geen echt geld
  inzetten, winnen of opnemen." Knoppen "Ik ben 18 of ouder" en "Terug". Bewaard in `casino_speler.achttien_op` (server).
  Zonder bevestiging geeft elke casino-aanroep 403 en staat het casino niet in het menu. In de instellingen kun je het later alsnog bevestigen.
- **Spelgeld**: de regel uit §3.1 staat in de lobby, in "Zo werkt het" en onder elk spel klein bij het saldo.
- **Pauze nemen**: 1 uur, 24 uur, 7 dagen of 30 dagen. Het casino gaat dicht en kan niet eerder open. "Je hebt pauze tot
  zaterdag 14:00. De rest van het spel kun je gewoon spelen."
- **Eigen limieten**: verlies per dag, inzet per ronde, speeltijd per dag, en een herinnering elke 15, 30 of 60 minuten
  ("Je speelt nu 30 minuten. Netto: −€12.400. Doorgaan of stoppen?"). Strenger maken werkt meteen, ruimer maken na 24 uur.
- Teksten: altijd "je", geen druk ("Nog één keer!"), geen bijna-winst-trucjes in de animatie (een kraskaart toont nooit expres
  twee van de hoogste prijs als lokkertje; de server vult de andere vakken willekeurig).

---

## 8. Spelverloop per soort ronde

### 8.1 Eén-klap-rondes (slots, kraslot, roulette, baccarat, rad)

Klik → `start` → antwoord met stappen → animatie → `gezien` aan het eind (en bij elke bonusspin). Verversen of
wegvallen: uitslag staat vast, hervatten via `gezien_tot`.

### 8.2 Keuzerondes (blackjack, videopoker, Mines)

Elke keuze is één `actie` met `volgnr`. Een dubbele klik stuurt dezelfde `vraagId`, dus geen dubbele kaart. De browser
toont de animatie al terwijl het antwoord onderweg is (120 tot 250 ms), zodat een normale verbinding niet te merken is.

### 8.3 Hoogvlieger

`start` → server bewaart starttijd en knalpunt → browser animeert met servertijd (`now()` uit ontwerp 02) en houdt een
lange aanroep open die antwoordt bij uitvallen of uitstappen → `actie Uitstappen` met de getoonde vermenigvuldiger.
Wordt de verbinding verbroken, dan geldt de automatische grens.

### 8.4 Straatraces (fase 2, na de lancering)

Elke 3 minuten een race met 6 auto's uit de stad, voor alle spelers dezelfde (server). Elke auto krijgt een sterkte; de kans
op winst is sterkte / totaal (Plackett-Luce). Uitbetaling `floor(0,95 / kans × 20) / 20` voor Winnaar, en hetzelfde voor
Podium (bij de eerste drie) met de exacte podiumkans. RTP ≤ 95% per auto. Inzetten sluiten 20 s voor de start; de race
duurt 25 s op canvas. Pas bouwen als de stad haar race-auto's als sprites levert.

---

## 9. Doorrekening

Scripts in `docs/revamp/ontwerp/casino-sim/` (Node, geen afhankelijkheden):

| Bestand | Wat |
|---|---|
| `params.js` | Alle ontwerpgetallen; wordt bij de bouw `shared/casino/casino-data.js` |
| `rng.js` | Zaaibare generator (sfc32), zodat elke run herhaalbaar is |
| `slots.js` | De drie slots met de echte motoren uit `public/js`, alle lidmaatschapsfactoren gelijkgezet. RTP opgebouwd uit basisspel + kans op bonus × gemiddelde bonus (elke bonus echt uitgespeeld). `--ijk` rekent de factoren voor het doel uit |
| `tafels.js` | Blackjack (simulatie met basisstrategie), Perfect Pairs en 21+3 (exact), baccarat (exact over 8 spellen), videopoker (exacte optimale keuze voor alle 2.598.960 handen via inclusie-exclusie), roulette |
| `snel.js` | Mines (exact per stap + simulatie), Hoogvlieger (exact + 20 mln. vluchten), krasloten (exact + simulatie), rad (verwachte waarde) |
| `alles.js` | Draait alles, controleert de regels van §5 en schrijft `uit-alles.json`; stopt met code 1 bij een fout |

`node alles.js` duurt ±4 minuten op deze machine (2 kernen). Uitkomst van de laatste run (ook in `uit-alles.txt` en
`uit-alles.json`):

| Spel en inzetsoort | RTP | ± 2 se | Bron |
|---|---|---|---|
| Suikerbaron | 96,33% | 0,36 | simulatie (10 mln. spins, 400.000 bonussen) |
| Suikerbaron bonus kopen (102×) | 95,59% | 0,42 | simulatie |
| Visdief | 95,72% | 0,44 | simulatie (10 mln. spins, 3 × 200.000 bonussen) |
| Visdief bonus kopen (67×) | 95,44% | 0,98 | simulatie |
| Gouden Draak | 96,09% | 0,32 | simulatie (10 mln. spins, 400.000 bonussen) |
| Gouden Draak gratis spins kopen (53×) | 95,96% | 0,22 | simulatie |
| Gouden Draak muntenbonus kopen (42×) | 95,35% | 0,78 | simulatie |
| Mines, per stap | 96,25% tot 97,00% | | exact; simulatie 97,86% ± 2,24 |
| Hoogvlieger, elk doel | 97,00% | | exact; simulatie op 2×: 96,98% ± 0,09 |
| Krasloten | 95,00% | | exact |
| Blackjack, basisstrategie | 99,58% | 0,05 | simulatie (20 mln. handen) |
| Perfect Pairs / 21+3 | 97,11% / 95,38% | | exact |
| Roulette, elke inzet | 97,30% | | exact |
| Baccarat Speler / Bank / Gelijk | 98,76% / 98,94% / 95,16% | | exact |
| Videopoker 9/6, beste keuze | 99,54% | | exact |
| Rad (geen inzet) | 0,174 U per draai | | exact |

Alle regels van §5 kloppen: alles tussen 94% en 99,6%, met maximaal kaartgeld (50% van het huisvoordeel) nergens 100%
of hoger, kopen nergens beter dan draaien.

Werkwijze slots: de factoren zijn gezet op het gemiddelde van twee onafhankelijke runs van 10 mln. spins en 200.000 tot
400.000 bonussen elk (de getallen per run verschillen tot ±0,6% door de zeldzame grote bonussen). Voor de lancering draait
de bouwer `alles.js` één keer met 10× zoveel spins (`--groot`, ±40 min) op de definitieve tabellen.

---

## 10. Prestaties

- **Slots, Mines en kraslot op één `<canvas>` per speelveld.** Geen DOM-cel per symbool, geen `innerHTML` per tumble.
  Het hele spelscherm heeft hooguit 150 DOM-knopen (balk, knoppen, teksten).
- **Spriteatlas**: bij het openen van een slot worden de bestaande SVG-tekeningen (`zoet-art.js` en de symbolen van Visdief
  en Draak) één keer op celgrootte gerasterd naar een `ImageBitmap`, plus een uitgerekte, vage variant voor tijdens het
  rollen (vooraf gemaakt; `ctx.filter` alleen bij het maken, met drie verschoven kopieën als terugval). Een frame is dan alleen
  `drawImage`.
- **Animaties**: rollen = strook verschuiven; tumbles = per cel een y-verschuiving met easing; winst = vooraf gemaakte
  gloedsprite met `globalAlpha`; vonken uit een pool van hooguit 60. Geen `filter`, `backdrop-filter`, `box-shadow` of
  `will-change` op cellen; geen blur over cellen in CSS.
- **Resolutie**: `min(devicePixelRatio, 1,5)` op telefoons, 2 op desktop; automatisch naar 1 als een frame gemiddeld boven
  14 ms komt.
- **Alleen tekenen als er iets beweegt**: de `requestAnimationFrame`-lus stopt na de laatste animatie; bij een tabwissel stopt
  hij ook (de uitslag hangt er niet van af).
- **Tafels** in DOM met een vaste set elementen; een kaart erbij is één nieuw element met `el.animate()` op `transform`.
  Nooit de hele pagina opnieuw tekenen per kaart. Roulette en Hoogvlieger blijven canvas, met de achtergrond vooraf op een
  aparte laag (zoals ontwerp minigames het voorschrijft).
- **Globale timers** van het klikspel slaan niet op en tekenen niet tijdens een casinoronde (zelfde vlag als bij minigames).
- **Toegankelijk**: na elke ronde een zin in een `aria-live`-gebied ("Je wint €1.250, 12,5 keer je inzet").
- **Budget**: 60 fps bij Suikerbaron op 3× op een middenklasse Android (Chrome, 4× CPU-vertraging in Playwright), geen taak
  langer dan 50 ms tijdens een spin, en de lobby interactief binnen 1 s na laden.

---

## Raakvlakken

| Ontwerp | Ik heb nodig | Ik lever |
|---|---|---|
| 02 Server en techniek | Grootboek met `boek()` in een transactie (centen, wit/zwart), servertijd, lidmaatschap van de server, sessie en CSRF, plek voor lange aanroepen of SSE, migraties | Tabellen en routes van §4, `vraagId`-regel, rate limits, wat geheim blijft |
| Economie (geld en bezit) | **U(r) per rang** (één getal per rang, in code), de witwasroutes | Casino als geldput die met U schaalt, regel "kleur volgt het geld", voorstel "Fiches wisselen" (§5.5) |
| Lidmaatschap | Tier en einddatum van de server | De casinoregels voor de menukaart (§6), met nadruk dat RTP gelijk is |
| Website | | `casino-data.js` voor `/casino` en `/casino/<spel>` (RTP, maximale winst, tabellen), de 18+- en spelgeldregel, oude adressen van geschrapte spellen naar `/casino` (301) |
| Pixelstad | Casinogebouw en kiosk als plek | Dezelfde casinomodule als overlay; krasloten bij de kiosk; later straatraces met hun auto's |
| Minigames | Canvas-hulpjes (DPR-grens, vlag die globale timers stil zet) | |
| Kleding en spullen | | Wapenkisten verhuizen uit de casinobalk naar dat ontwerp; als ze blijven, vallen ze onder dezelfde 18+-regel |
| Teksten | Eindredactie van alle casinoteksten | Woordenlijst: gratis spins, maximale winst, uitstappen, bijzetten, kaartgeld (geen free spins, cashback, side bets, hit/stand) |

## Bouwvolgorde

1. **Gegevens en regels**: `shared/casino/casino-data.js` (uit `params.js`), motoren verplaatst naar `shared/casino/spellen/`
   zonder `tune` en zonder lidmaatschapsfactoren, nieuwe regels voor Mines, Hoogvlieger, krasloten, videopoker, baccarat,
   rad. `scripts/casino-sim/` (deze sim, wijzend naar `shared/`), `npm run casino:sim`.
2. **Server**: `server/casino/rng.js`, `kern.js`, `routes.js`, migratie `db/migraties/0xx-casino.sql`; tests
   `test/casino-kern.test.js` (idempotentie, limieten, kleur, afronding, hervatten).
3. **Browser-kern**: `public/js/casino/{kern,geluid,bord}.js`, lobby (`lobby.js`), 18+, limieten, pauze.
4. **Spellen** in deze volgorde: roulette (bestaat, aansluiten), Suikerbaron (eerste canvasslot), Visdief, Gouden Draak,
   blackjack, Mines, Hoogvlieger, krasloten, videopoker, baccarat. Per spel `public/js/casino/spel-<naam>.js` + css.
5. **Kaart, rad, uitdagingen, weektoernooi, statistieken** (`kaart.js`, `stats.js`, server `server/casino/{dag,week}.js`).
6. **Opruimen**: weg `pages/{casino,caskaart,kluiskraker,visdief,draak,zoetebuit,tafels,holdem,roulette,munt,mines,vlucht}.js`,
   `slot.js`, casinodelen van `state.js` (`casPay`, `zwCasino*`, `casinoRound`, `czSus`) en van `witwas.js` (casinoban).
   Website-pagina's op `casino-data.js`.

## Hoe we testen dat het af is

1. `node scripts/casino-sim/alles.js` eindigt met "Alle regels kloppen": elke RTP tussen 94% en 99,6%, slots 96% ± 0,6,
   kopen niet beter dan draaien, met maximaal kaartgeld onder 100%.
2. Servertest: 200.000 rondes per spel via de API op de testdatabase; som van het grootboek = som van de rondes tot op de cent,
   gemeten RTP binnen 3 standaardfouten van de tabel.
3. Geen geheime informatie in de browser: Playwright speelt blackjack, videopoker, Mines en Hoogvlieger en zoekt in alle
   antwoorden en in `window` naar de dichte kaart, de ruilkaarten, de bommen en het knalpunt. Niets gevonden.
4. Dubbel klikken en dezelfde `vraagId` twee keer versturen geeft één ronde en één afboeking.
5. Per spel: verversen midden in een ronde (en midden in een bonus) laat dezelfde stand zien, zonder dubbele afboeking en
   zonder de uitslag van de bonus in het saldo te verraden. Gouden Draak hervat vanaf de juiste spin.
6. Inzet boven het maximum, zonder 18+, tijdens pauze of boven het dagwinstplafond: de server weigert met de juiste foutcode.
7. Een VIP- en een gratis account met dezelfde seeds krijgen exact dezelfde uitkomsten (geen tier in de regels).
8. Prestaties: Playwright met 4× CPU-vertraging op telefoonformaat: Suikerbaron op 3× gemiddeld ≥ 55 fps, geen lange taak
   boven 50 ms tijdens een spin, ≤ 150 DOM-knopen in het spelscherm.
9. Teksten: geen "—", geen woorden uit de Engelse lijst, overal "je" (grep in `public/js/casino/` en `casino-data.js`).
10. `/verhaal` werkt nog (rooktest uit de koers).

## Vragen voor de eigenaar

1. Is een eigen 18+-bevestiging voor het casino genoeg, of wil je het hele spel 18+ maken?
2. Mag de achterzaal (baccarat, privésalon) alleen voor VIP en High roller zijn? Het verandert geen kansen, maar het is
   wel casino-inhoud achter een betaalmuur.
3. Mogen VIP en High roller vaker aan het gratis rad draaien (2 en 3 keer per dag)?
4. Akkoord dat wedden op straatraces pas na de lancering komt?

## Bezwaar tegen de koers

Geen bezwaar, wel een aanscherping van koers 2.5: "het casino krijgt zijn toeval van de server" is niet genoeg. Als de
server alleen het toeval levert en de browser daarna zelf het saldo aanpast, kan de console nog steeds geld bijschrijven.
De server moet ook de inzet afboeken en de uitbetaling bijschrijven in het grootboek, en alles wat geheim is (kaarten,
bommen, knalpunt) bij zich houden. Dat is wat dit ontwerp doet.
