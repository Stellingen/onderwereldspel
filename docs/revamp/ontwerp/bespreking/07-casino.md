# Bespreking 07: casino

Voorzitter van de bespreekronde voor het vakgebied casino. Gelezen: `BRIEF.md`, `00-koers.md`, `LEESMIJ-ontwerpers.md`, het
concept `07-casino.md` (v1) met de rekenscripts in `casino-sim/`, alle tien adviezen in `specialisten/07-casino/`, en voor de
raakvlakken `02-techniek.md` versie 2 met het schema, `specialisten/02-techniek/06-server-toeval.md`, `01-spel-economie.md`
versie 2 en `03-ui-ux.md` versie 2. De besluiten zijn verwerkt in `07-casino.md` versie 2 en in de scripts van `casino-sim/`.

Het casino speelt alleen met spelgeld. Er wordt nergens om echt geld gespeeld, en niets is uit te betalen of over te dragen.

Afkortingen: **C** = concept v1. **A01** tot **A10** = advies 01 (slotwiskunde), 02 (tafelspellen), 03 (crash en Mines),
04 (poker), 05 (roulette, rad, krasloten), 06 (lobby en kaart), 07 (regels en verantwoord spelen), 08 (slots tekenen),
09 (toeval en eerlijkheid), 10 (casino-economie). **T06** = techniek-advies 06 (server-toeval). **T** = ontwerp 02 v2 met
schema. **E** = ontwerp 01 v2. **U** = ontwerp 03 v2. **B1** tot **B8** = de besluiten van de groepseigenaar die vaststaan.

**Rekenwerk.** De scripts in `casino-sim/` zijn herschreven naar de besloten tabellen (§20). Visdief en Gouden Draak rekenen
nu exact, Suikerbaron met een gelaagde simulatie, Hold'em is erbij, Three Card Poker, Kluiskraker en de munt zijn eruit.
`node alles.js` duurt ±2,5 minuten. De uitkomsten staan in §20 en in `casino-sim/uit-alles.txt`.

---

## 0. De besluiten in het kort

| # | Onderwerp | Besluit | Bron |
|---|---|---|---|
| 1 | Aanbod | Elf spellen plus het rad: Suikerbaron, Visdief, Gouden Draak, Hoogvlieger, Mijnenveld, Krasloten, Blackjack, Roulette, Videopoker, Hold'em, Baccarat. Weg: Kluiskraker, Three Card Poker, de munt, wapenkisten, de achterzaal | C, B1, B3, A04 |
| 2 | Lancering | Negen spellen en het rad volledig af bij de lancering. Videopoker, Baccarat en het weektoernooi in de eerste update (§21) | voorzitter |
| 3 | Lidmaatschap | Alleen inzetlimieten (lidK 1 / 1,25 / 1,5) en uiterlijk. Rad, automatisch, snelheid, geschiedenis, tafels: voor iedereen gelijk | B1, A07, A10 |
| 4 | Kaart | Geen kaartgeld, geen limietfactor. Kaart geeft gemak en uiterlijk; punten met een dagplafond | B2, A06 |
| 5 | Slots | Exacte RTP voor Visdief en Draak, gelaagde simulatie voor Suikerbaron; alle tabellen in hele getallen; Mega van Draak 2.000×; Visdief zeldzamere bonus met grotere vissen; elke RTP 96,00% | A01, A09 |
| 6 | Geld | Inzet in hele euro's (minimaal €1), uitbetaling in centen. Slots, kraslot, roulette en baccarat ronden daardoor nooit af | B4, A01, A02 |
| 7 | Hoogvlieger | Venster W = klem(rtt_p90 / 2 + 80 ms, 150, 500 ms); het knalbericht pas na het venster; automatisch uitstappen altijd aan | B5, A03 |
| 8 | Mijnenveld | Vermenigvuldiger als exacte breuk, uitbetaling op de cent; 1 tot 24 bommen; rem 2 s per ronde | A03 |
| 9 | Hold'em | Casino Hold'em in Tafels, voor iedereen, zonder bijzet; RTP 97,84% per ante bij de beste keuze, vuistregel in de uitleg | B3, A04 |
| 10 | Roulette | La partage op de kansvakken (98,65%); tafel met raakvlakken van 44 px via "Vergroot" en een keuzeblad | A05 |
| 11 | Krasloten | Prijs eerst, kaart daarna; hoge bedragen hooguit één keer op een kaart; 1× heet "Inzet terug" | A05, B8 |
| 12 | Rad | 20 gelijke vakken plus een bonusrad, één draai per speldag voor iedereen, stempelkaart in plaats van reeks | A05, B1 |
| 13 | Tempo | Per account minimaal 1,0 s per ronde, Hoogvlieger 4 s, Mijnenveld 2 s. Slots en roulette 1×, 2×, 3× voor iedereen; tafels 1× en 2×; automatisch 25 rondes voor iedereen | A03, A06, B1 |
| 14 | Limieten | In U en I van de rang (A10): max uitbetaling 25 U × lidK, dagwinst 1 × I × lidK, hard dagverlies 2 × I × lidK | B6, A10 |
| 15 | Kleur | Wit erin is wit eruit, zwart erin is zwart eruit, per ronde vastgelegd. Witwassen via de kassa: Fiches wisselen 12% met plafond | B6, A10 |
| 16 | Verantwoord | 18+ uit geboortemaand en -jaar op de server; pauze, eigen limieten, herinnering (standaard na 60 min), casino voor altijd uit, eerlijke statistieken, OpenOverGokken | B7, A07 |
| 17 | Geen feest bij verlies | Geen winstgeluid of -beeld als de ronde niet meer oplevert dan de inzet (bij kopen: de koopprijs); geen gemaakte bijna-winst, ook geen vertraagde laatste rol | B8, A08 |
| 18 | Protocol | Dat van T06 en het schema, uitgewerkt door A09: `/ronde`, `ronde_id` + `stap`, `zicht`, volgend zaad, motorversies voor altijd | B4, A09 |
| 19 | Afronden na 24 uur | De bank speelt af met de beste keuze zonder extra inzet; Hold'em met de vuistregel; Mijnenveld betaalt uit | A02, A04 |
| 20 | Tekenen | Eén canvas per speelveld (`bord.js`) met atlas, basisbuffer en labelcache; geluid op de audioklok | A08 |

---

## 1. Toets per advies

| Advies | Wat het concept al goed doet | Wat het advies beter doet en overgenomen wordt | Wat niet wordt overgenomen, en waarom |
|---|---|---|---|
| A01 slotwiskunde | RTP opgebouwd uit basis + kans × bonus; kopen nooit beter dan draaien; lidmaatschap uit de motoren | exacte telling voor Visdief en Draak; gelaagde simulatie voor Suikerbaron; tabellen in hele honderdsten; Mega 2.000×; munten kopen 40×; max win als één regel; `luckBonus` eruit; σ in de spelregels | volatiliteitslabel puur uit σ (de gemeten σ is bij zware staarten onbetrouwbaar, §3.4); kleinste slotinzet €10 (niet nodig met inzet in hele euro's, §3.2) |
| A02 tafelspellen | echte blackjackregels, opgeven, geen verzekering, dichte kaart op de server | laat opgeven en geen dubbel op gesplitste azen vastgelegd; vaste trekvolgorde per spel; Spiekbriefje exact en standaard uit; afronden met de beste keuze; tafels zonder 3×; videopoker volatiliteit 2; centen | privésalon voor High roller (B1) |
| A03 crash en Mines | knalformule, RTP 97% voor elk doel, Mines met vaste RTP | venster W met uitgesteld knalbericht; knalpunt met BigInt; Mines als exacte breuk; 1 tot 24 bommen; rem 4 s en 2 s; geen snelheidsknop en geen inzetverhoger | automatisch spelen per lidmaatschap 50/100/250 (B1: voor iedereen 25) |
| A04 poker | (concept schrapte beide) | één pokertafel: Casino Hold'em voor iedereen, zonder bijzet; kaartpunten op de basisinzet; 3× ante beschikbaar bij delen; eigen namen | 3× tempo op Hold'em (tafels krijgen 1× en 2×, A02); afronden met "meespelen" (wordt de vuistregel, §7) |
| A05 roulette, rad, kraslot | Europees wiel, prijs eerst en kaart daarna, rad zonder inzet | la partage voor iedereen; tafel met Vergroot en keuzeblad; wiel als sprite; rad met gelijke vakken en bonusrad; kaartmaker zonder hoge paren; "Inzet terug" | vaste ledenbonus bij het rad (B1: rad gelijk) |
| A06 lobby en kaart | spelgeldregel, "Verder spelen", punten naar verwacht verlies, statistieken met jouw RTP | strook "Jouw spellen"; echte covers; kaartgeld weg; puntenplafond; uitdagingen per spel en ≤ 25 rondes; toernooi met vaste rondes op toernooifiches; statistieken met verwacht tegen echt; naam Mijnenveld | kaartK 1,5 en 2 voor Goud en hoger (B2: kaart alleen gemak en uiterlijk); 3× alleen voor leden |
| A07 regels | 18+ op de server, pauze, limieten, herinnering, kansen gelijk | geboortemaand en -jaar; casino voor altijd uit; herinnering standaard aan; verwijzing naar OpenOverGokken; teksten A tot I; signaal voor beheer | lidK 1 / 1,5 / 2 (B1: 1 / 1,25 / 1,5) |
| A08 slots tekenen | één canvas, atlas, pool, rAF stopt, budget | `bord.js` met basisbuffer, veegsprites zonder `filter`, labelcache, tijdlijnen, geluid op de audioklok, drempels voor vieren met de koopprijs als basis, DPR-regel na meten, eisentabel | spanning +500 ms per rol na twee scatters (B8: geen gemaakte bijna-winst) |
| A09 toeval | uitslag vóór animatie, pure motoren, "Controleer" | één protocol volgens T06 en het schema; volgend zaad; hele getallen in motoren; `UNIQUE (zaad_id, nonce)`; motorversies voor altijd; `nog_te_zien` van de server; `verlopen` na 120 s; trekvolgorde per spel; storingsgedrag per spel; kaal controlescherm | vaste G = 0,25 s bij Hoogvlieger (W uit A03 is eerlijker bij trage verbinding, §11); afronden "alles staat" bij blackjack en "alles vast" bij videopoker (A02 is beter) |
| A10 economie | vaste RTP, maxInzet via maxUit / maxMult, kleur volgt het geld, punten in verwacht verlies | limieten in daginkomen; lidK 1 / 1,25 / 1,5; één witwasmodel; centen in het grootboek; kleur per ronde met `uit_wit` en `uit_zwart`; `casino_speler_dag`; dagwissel 05:00; één actieve ronde per account | rad met prijs × lidK (B1); kaartK (B2) |

---

## 2. Het aanbod

| Spel | Concept | Specialisten | Besluit |
|---|---|---|---|
| Suikerbaron | houden | A01: goed slot, RTP iets te hoog, gelaagd rekenen. A08: snoepwinkel aan de Nieuwmarkt | houden, tabel opnieuw geijkt (§3) |
| Visdief | houden, kopen 67× | A01: exact te rekenen, te veel gelijk aan de andere twee | houden, zeldzamere bonus met grotere vissen, kopen 72× (§3) |
| Gouden Draak | houden, afmaken | A01: Mega van 5.000× maakt hem net zo wild als Visdief | houden, Mega 2.000×, munten kopen 40× (§3) |
| Kluiskraker | weg | A08: tekenwerk weg | weg (B3) |
| Hoogvlieger | ombouwen tot crash | A03, A09, A10: regel voor uitstappen te zwak | crash met venster (§11) |
| Mijnenveld | houden, vaste RTP | A03: exacte breuk, alle aantallen bommen. A06: Nederlandse naam | houden als Mijnenveld (§12) |
| Krasloten | nieuw | A05: kaart maakt nu bijna-prijzen | nieuw, kaartmaker van A05 (§9) |
| Munt | weg | A10: 0% huisvoordeel was een wasstraat | weg (B3) |
| Blackjack | houden + opgeven | A02: regels aanvullen, hulp, afronden | houden (§4) |
| Roulette | houden | A05: la partage, tafel te klein voor een duim | houden (§8) |
| Videopoker | nieuw | A02: exacte hulp, volatiliteit 2 | nieuw, eerste update (§6, §21) |
| Three Card Poker | weg | A04: weg | weg (B3) |
| Hold'em | weg bij de lancering | A04: dé pokertafel, voor iedereen | houden (B3), bij de lancering (§7) |
| Baccarat | achterzaal | A07: voor iedereen. A10: speler + bank is risicoloze omzet | voor iedereen (B1), eerste update (§5) |
| Dagelijks rad | 1 / 2 / 3 draaien | A05: gelijke vakken, één draai. A06: geen reeks | één draai voor iedereen (§10) |
| Weektoernooi | drie hoogste vermenigvuldigers | A06: vaste rondes op toernooifiches | eerste update (§15) |
| Straatraces | fase 2 | | buiten dit ontwerp; komt met de races in de stad |
| Wapenkisten | verhuizen | A07: loot box, E §11 schrapt ze | weg uit het casino |

**Definitief aanbod** (uitbetaling, RTP en volatiliteit; de volledige tabellen staan in 07-casino v2 §2):

| Spel | Wat je doet | Uitbetaling | RTP | Vol. | Max |
|---|---|---|---|---|---|
| Suikerbaron | 6×5, 8+ dezelfde overal, tumbles, bonus met kauwgomballen | tabel in honderdsten, lolly's 3× / 5× / 100× | 96,0% | 2 | 5.000× |
| Visdief | 5×4, 20 lijnen, vissen vangen in de bonus | tabel in honderdsten, vissen 0,5× tot 1.000× | 96,0% | 3 | 10.000× |
| Gouden Draak | 5×3, 20 lijnen, reuzensymbool, muntenbonus | tabel in honderdsten, munten 1× tot 100×, Mega 2.000× | 96,0% | 1 | 2.000× |
| Hoogvlieger | uitstappen voor de knal | inzet × vermenigvuldiger | 97,0% | 3 | 1.000× |
| Mijnenveld | vakjes openen, uitbetalen wanneer je wilt | 0,97 / kans op k veilige vakjes | 97,0% | 1-3 | 5.000× |
| Krasloten | drie gelijke bedragen | 1×, 2×, 5×, 10×, 20×, 100×, 1.000× | 95,0% | 2 | 1.000× |
| Blackjack | 6 spellen, S17, 3:2, laat opgeven | 1:1, 3:2; bijzetten 27/12/6 en 100/40/30/10/5 | 99,58% (PP 97,11, 21+3 95,38) | 1 | 8× |
| Roulette | Europees, la partage | 36 / n | 97,30%, kansen 98,65% | 1-3 | 36× |
| Videopoker | Jacks or Better 9/6 | 800 / 50 / 25 / 9 / 6 / 4 / 3 / 2 / 1 | 99,54% | 2 | 800× |
| Hold'em | ante, flop, meespelen of passen | ante 100 / 20 / 10 / 3 / 2 / 1, meespelen 1:1 | 97,84% per ante | 1 | 105× ante |
| Baccarat | Speler, Bank of Gelijk | 1:1, 0,95:1, 9:1 | 98,76 / 98,94 / 95,16% | 1 | 10× |
| Dagelijks rad | gratis draai | 0,05 U tot 10 U | 0,179 U per draai | | 10 U |

---

## 3. De drie slots

### 3.1 Exact rekenen

| | Wat er staat |
|---|---|
| **C** | Alle drie gesimuleerd, 10 mln. spins; factoren gezet op het gemiddelde van twee runs; runs verschillen tot ±0,6%. |
| **A01** | Visdief en Draak zijn exact te rekenen (lijnen opgeteld, bonus als keten, Wald). Suikerbaron niet; daar gelaagd simuleren en Rao-Blackwell. Eén bron: de tabel, geen `PAYK × k` ernaast. |
| **A09** | Alleen hele getallen in alles wat de uitkomst bepaalt; `kies(w)` met gehele gewichten, kansen als drempels. |
| **A10** | σ per slot gemeten met 200.000 rondes: 10,4 / 8,8 / 7,6. |

**Besluit: A01 en A09.** De scripts hebben nu eigen referentiemotoren (`slots-motor.js`) die de tabellen uit `params.js`
lezen, en een exact rekenmodel (`slots-exact.js`) voor Visdief en Draak. De controle in `slots.js` legt de motor naast het
model: basisspel, bonus en muntenbonus vallen alle binnen 2 standaardfouten (§20). Zo is de tabel de enige waarheid: wat de
server betaalt, is wat het model telt. Suikerbaron blijft een simulatie, maar met een vaste foutmarge die de lanceringsrun
(`--groot`) tot ±0,1 terugbrengt.

### 3.2 Hele getallen en het geld

- **A01** wil uitbetalingen in honderdsten van de inzet (`h`) en een kleinste slotinzet van €10, zodat elke uitbetaling hele
  centen is. **A10** rekent rang 2 voor met een maximale slotinzet van €5. Die twee botsen.
- **Oplossing**: de inzet is altijd een heel aantal euro's (ladder 1, 2, 2,5, 5 × 10ⁿ, maar €2,50 bestaat niet; dus 1, 2, 5,
  10, 20, 25, 50, 100, …). Een inzet van €e met uitbetaling h is dan precies e × h cent. Geen afronding, geen RTP-verlies, ook
  bij €1. Dat geldt ook voor het kraslot (hele veelvouden), roulette (36 / n is heel), baccarat Bank (95 cent per euro) en
  blackjack 3:2 en opgeven (50 cent per euro). Alleen Mijnenveld rondt af (§12).
- Gewichten zijn hele getallen (Suikerbaron ×10, Visdief ×100, kauwgomballen en vissen ×100, kansen per 1.000). De oude
  kommagetallen (13,5; 0,083; 1,88 × 0,95) zijn omgezet; de RTP is daarna opnieuw geijkt.

### 3.3 Drie karakters

Wat de specialisten zeiden: A01 vond de drie te gelijk (σ 8,4 / 11 / 10) en wilde Draak laag (Mega 2.000×), Suikerbaron middel en
Visdief hoog (σ 14 tot 18). A10 mat met 200.000 rondes juist 10,4 / 8,8 / 7,6. Het verschil zit in de staart: bij een zeldzame
reuzenwinst schommelt een gemeten σ van run tot run met tientallen procenten. Mijn eigen runs van 2 mln. rondes geven
Visdief 10,3 tot 13, afhankelijk van of er een max win in zit.

**Besluit.** Het karakter zit in meer dan één getal. We kiezen per slot een vaste plek en meten die met vier robuuste getallen:

| | Gouden Draak (1, laag) | Suikerbaron (2, middel) | Visdief (3, hoog) |
|---|---|---|---|
| Raak per spin | 27,6% | 38,9% | 25,5% |
| Bonus | 1 op 126 (twee soorten) | 1 op 332 | 1 op 247 |
| Mediaan van de bonus | 38× | 71× | 36× |
| 1% beste bonussen | ≥ 153× | ≥ 459× | ≥ 530× |
| Max win | 2.000× (1 op ±495.000 spins) | 5.000× | 10.000× |
| σ per ronde (2 mln. rondes) | 5,6 | 9,6 | 10,3 tot 13 |
| Gevoel | vaak iets, jackpotladder in beeld | veel kleine tumbles, kauwgombal schiet soms uit | lang stil, dan soms een reus |

Wijzigingen in de tabellen (alle doorgerekend):

| Slot | Wijziging | Waarom | Gevolg |
|---|---|---|---|
| Gouden Draak | Mega 5.000× → **2.000×**, max win 2.000× | A01: één jackpot van 1 op 495.000 spins maakte σ 10 | σ 5,6; RTP terug naar 96,00% met de lijnfactor (1,0838) en Gelukskat 3× van 3,42 naar 3,47 |
| Gouden Draak | munten kopen 42× → **40×** | 42× zou met de lagere Mega 91% worden | 95,85% |
| Visdief | boei per rol 8,3% → **7,7%** | bonus zeldzamer: 1 op 199 → 1 op 247 | |
| Visdief | vissen van 100× en meer twee keer zo vaak, maar in ronde 4 de reuzen van 500× en 1.000× minder vaak | grotere bonussen zonder dat de max win de winst afkapt (met ×2 overal kostte de grens 0,21%-punt RTP) | gemiddelde bonus 61× → 67×, afkap 0,03%-punt |
| Visdief | kopen 67× → **72×** | met de nieuwe tabel zou 67× 98,5% zijn | 95,75% |
| Suikerbaron | lijnfactor 1,0146 → **1,0116** (A01), daarna Spekje 8-9 van 0,91 naar **0,90** | A01: ±0,2 boven het doel; met 1,0116 nog 96,11% | 95,99% over zes runs, standaardfout 0,05 (§20) |
| Suikerbaron | kopen 102× → **103×** | op 102× even goed als draaien | 95,00% |

### 3.4 Volatiliteitslabel

A01 wil het label uit σ (1 onder 6, 2 van 6 tot 10, 3 boven 10). Met de gemeten σ krijgt Visdief soms 2 en soms 3. Het label
ligt daarom vast per slot (tabel hierboven) en de spelregels tonen de vier robuuste getallen. σ uit de lanceringsrun komt in
"Zo werkt het" als extra regel. Dat is eerlijker dan een label dat per meting wisselt.

### 3.5 Max win en kopen

- Eén regel in de motor (A01): zodra het rondetotaal de max win bereikt, stopt de ronde en betaalt precies de max win. Geldt
  voor basis en bonus samen, ook bij kopen. De RTP is gerekend ná die grens.
- Kopen blijft, nooit beter dan draaien (C, A01): Suikerbaron 103× (95,0%), Visdief 72× (95,75%), Draak gratis spins 53×
  (95,70%) en munten 40× (95,85%).
- Feest bij een gekochte bonus wordt afgemeten tegen de koopprijs, niet tegen de inzet (A08 beslispunt 2).

---

## 4. Blackjack

| | |
|---|---|
| **C** | 6 spellen, elke hand geschud, S17, kijkt bij aas en 10, 3:2, dubbelen ook na splitsen, één keer splitsen, opgeven, geen verzekering. Geen hulp. |
| **A02** | Opgeven is laat en niet na splitsen; geen dubbel op gesplitste azen; vaste trekvolgorde; Spiekbriefje exact en standaard uit; afronden na 24 uur met de hulptabel (alleen kaart en pas); geen 3×; scherm met twee hoofdknoppen in de duimzone; bijzetten in een uitklapvak; nieuwe kaarten met portretten uit het `persoon`-model. Grens 99,6%: blackjack zit erop. |
| **A06** | Geen "Tip"-knop. |
| **A09** | Afronden: alle handen blijven staan. |

**Besluit: A02**, met deze keuzes:
- *Hulp*: A02 tegen C en A06. A02 heeft gelijk: de gepubliceerde 99,58% geldt alleen bij de beste keuze, en een speler zonder
  hulp verliest meer. Het Spiekbriefje is exact, staat standaard uit en is voor iedereen gelijk. Het verandert de RTP niet.
- *Afronden*: A02 tegen A09. "Alles staat" kost een speler met 12 tegen een 10 onnodig veel; de bank speelt af met de hulp
  zonder extra inzet (alleen kaart en pas) en schrijft dat in de geschiedenis.
- *Drie vakken*: de privésalon verdwijnt (B1). Eén vak voor iedereen; drie handen tegelijk past niet op 390 px.
- *Grens 99,6%*: de regelcontrole toetst blackjack met de simulatie (99,58 ± 0,05) en de eenheidstest met de exacte
  oneindig-spel-waarde (99,515%). De grens blijft 99,6%.

## 5. Baccarat

**C**: achterzaal, Gelijk 9:1, knijpen voor High roller. **A02**: elke hand geschud, commissie in centen, tempo ±3,5 s, geen
bijzetten. **A07**: achterzaal voor iedereen. **A10**: speler + bank tegelijk is omzet zonder risico (1,15%).
**Besluit**: baccarat voor iedereen (B1) in Tafels, regels van A02, knijpen voor iedereen als keuze (het vertraagt alleen
het omdraaien, de uitslag staat vast; uit op 2×). Speler en Bank tegelijk inzetten mag niet: de server weigert het
(`fout:'beide_kanten'`). Dat is eenvoudiger dan het A10-patroon bewaken, en het spel verliest er niets aan. Eerste update (§21).

## 6. Videopoker

**C**: Jacks or Better 9/6, geen Tip, volatiliteit 1. **A02**: exacte hulp uit `vp-beste.bin` (2,6 MB, 5 bits per hand),
volatiliteit 2 (variantie 19,5), geen "dubbel of niks", vervangers in vaste volgorde. **A09**: `schud(52,10)` bij de start.
**Besluit: A02 + A09.** Nagerekend: 99,5439% exact. Eerste update (§21): de pokerhandwaardering komt bij de lancering al mee
met Hold'em, dus videopoker kost daarna nog ±2 dagen.

## 7. Hold'em

| | |
|---|---|
| **C** | Weg bij de lancering, eventueel later in de achterzaal. |
| **A04** | Casino Hold'em, voor iedereen, in Tafels, zonder bijzet. Ante-tabel 100 / 20 / 10 / 3 / 2 / 1, dealer vanaf een paar vieren, meespelen 2× ante. Kaartgeld en punten op de ante. Bij delen moet 3× de ante beschikbaar zijn. Afronden: meespelen. Geen Tip, wel een vuistregel. Geen Ultimate, geen poker tussen spelers. |
| **T** | Afronden: passen. |

**Besluit: A04 (B3).** Afronden na 24 uur met de vuistregel uit "Zo werkt het" (beter dan altijd meespelen, 4,3% tegen 7,9%
van de ante, en uit te leggen). Tempo 1× en 2× zoals de andere tafels. Nagerekend (§20): altijd meespelen 7,9% huisvoordeel per
ante, vuistregel 4,3%, beste keuze tussen 1,8 en 2,3% (geneste steekproef) om de exacte 2,16% heen. De lobby toont "97,8% bij de
beste keuze", en "Zo werkt het" zegt eerlijk dat wie altijd meespeelt ongeveer 8% van zijn ante verliest.

## 8. Roulette

| | |
|---|---|
| **C** | Europees, alle inzetten en wielgroepen, tafel liggend in een schuifvlak. |
| **A05** | La partage voor iedereen (98,65% op de kansen), geen en prison. Vakken van 20 px zijn niet met een duim te raken: "Vergroot" met raakvlakken ≥ 44 px en een keuzeblad bij lang drukken. Wiel als sprite, 3 tekenopdrachten per frame. Kansbalkjes weg. Limieten per vak. |
| **A10** | Max per draai 0,025 U (was 0,05). |

**Besluit: A05 en A10.** Een tafel die met een duim te bedienen is betekent: elk raakvlak ≥ 44 × 44 px, de hoofdknop "Draai"
onderin in de duimzone, en voor wie liever kiest dan mikt het keuzeblad met alle inzetten op één getal als knoppen van 48 px.
En prison niet: een inzet over twee draaien past niet bij één ronde per verzoek.

## 9. Krasloten

| | |
|---|---|
| **C** | Prijs eerst, kaart daarna; "andere bedragen hooguit twee keer, willekeurig". |
| **A05** | Juist dat maakt bijna-prijzen: 46% van de verliezende kaarten toont twee keer 1.000×. Hoge bedragen (20×, 100×, 1.000×) hooguit één keer. 1× heet "Inzet terug". Krassen op canvas zonder `getImageData`. |
| **A09** | Trekvolgorde: overige bedragen elk 2× in de pot. |

**Besluit: A05**, met de trekvolgorde van A09 aangepast: de pot bevat de lage bedragen (1×, 2×, 5×, 10×) elk twee keer en de
hoge elk één keer. Nagerekend met 1 mln. kaarten: nul foute kaarten, nul kaarten met een hoog bedrag twee keer (§20). Dit is
B8: geen gemaakte bijna-winst.

## 10. Dagelijks rad

| | |
|---|---|
| **C** | Eén draai, VIP twee, High roller drie; 0,2% en 1,8% als vakken; reeks van 7 dagen. EV 0,174 U. |
| **A05** | 20 gelijke vakken, Gouden vak naar een bonusrad; wat je ziet is de kans. Leden: vaste bonus in plaats van extra draaien. Stempelkaart in plaats van reeks. |
| **A06** | Geen reeks die breekt. |
| **A10** | Eén draai, prijs × lidK. |

**Besluit: A05 zonder ledenbonus en zonder × lidK** (B1: het rad is voor iedereen gelijk). Eén draai per speldag (wissel
05:00), stempelkaart van 7 die nooit verloopt. Het gratis kraslot uit het rad wordt 0,02 U (was 0,05 U): een kraslot van 0,05 U
kan 50 U opleveren, meer dan de maximale uitbetaling van 25 U. EV 0,179 U per draai, 1,1% van het daginkomen.

## 11. Hoogvlieger

| | Regel bij uitstappen | Zwak punt |
|---|---|---|
| **C** | geldig tot `m(servertijd + 0,3 s)`, knalbericht meteen | een script wacht het knalbericht af en claimt c − 0,01: altijd winst |
| **T06** en **A10** | na de knal altijd verloren | een eerlijke speler met 200 ms vertraging krijgt 93,9% in plaats van 97% |
| **A09** | vast venster G = 0,25 s, knalbericht pas daarna | bij 400 ms vertraging 94,9% |
| **A03** | venster W = klem(rtt_p90 / 2 + 80 ms, 150, 500 ms), knalbericht pas na W | scherm loopt tot W + d door na de echte knal |

**Besluit: A03 (B5).** Nagerekend (§20), speler stapt met de hand uit op 2× met 150 ms reactie:

| Vertraging per kant | Zonder venster | Vast 0,25 s | Venster W |
|---|---|---|---|
| 30 ms | 96,0% | 97,0% | 97,0% |
| 100 ms | 95,5% | 96,9% | 97,0% |
| 200 ms | 93,9% | 97,0% | 97,1% (ruis) |
| 400 ms | 91,9% | 95,0% | 97,1% (ruis) |

Een script dat het knalbericht afwacht wint in alle gevallen 0%. Liegen over de rtt geeft niets: een groter venster komt pas
later met het knalbericht, en een claim zonder dat bericht is gewoon eerder uitstappen. Verder: automatisch uitstappen altijd
aan (A03, A09), geen snelheidsknop, rem 4 s van start tot start, knalpunt met BigInt in de gedeelde code (de gewone
kommagetalformule gaf in mijn controle op 200.000 trekkingen geen verschil, A03 vond er 66 op randen; BigInt maakt het zeker),
na uitstappen geen doorvliegende animatie maar het knalpunt als getal (A03 tegen A09: "kijk hoe ver hij nog ging" zet aan tot
najagen).

## 12. Mijnenveld

**C**: 7 vaste aantallen bommen, vermenigvuldiger op 2 decimalen naar beneden (RTP per stap 96,25 tot 97,00%). **A03**:
vermenigvuldiger als exacte breuk, uitbetaling `floor(inzet_cent × 97 × C(25,k) / (100 × C(25−m,k)))`, alle aantallen 1 tot 24,
rem 2 s. **A10**: maxInzet zo dat de grens een uitbetaling nooit afkapt.

**Besluit: A03.** Nagerekend: vóór afronding 97,00% op elke stap; door afronding op de cent is de laagste stap bij €1 inzet
96,25% en bij €10 96,94%. Dat staat in de spelregels. De maximale inzet volgt de gewone formule (0,005 U, omdat 25 U / 5.000
bindt). Geen uitzondering met automatisch uitbetalen onder de grens (A10): één regel voor alle spellen is minder foutgevoelig.

## 13. Tempo, snelheid en automatisch spelen

| Onderwerp | C | Specialisten | Besluit |
|---|---|---|---|
| Rem | 1 ronde per 0,7 s | A03: Hoogvlieger 4 s, Mines 2 s. A06: minimaal 1,0 s per ronde. A09/T06: 4 verzoeken per s. A10: één actieve ronde per account, ≥ 0,8 s | **1,0 s van start tot start per account over alle spellen**, Hoogvlieger 4 s, Mijnenveld 2 s; de technische rem van T blijft daaronder. Eén eenklapsronde tegelijk per account; een open keuzeronde mag blijven staan als je wisselt |
| Snelheid | 1× en 2×, 3× voor leden | A02: tafels geen 3×. A06: 3× mag, minimaal 1 s. A07: voor iedereen of weg. B1: gelijk | **Slots en roulette 1×, 2×, 3× voor iedereen**; tafels 1× en 2×; Hoogvlieger geen knop |
| Overslaan | High roller | A08: tweede tik, voor iedereen | **voor iedereen**; de rem van 1 s blijft |
| Automatisch | 50 / 100 / 250 | A03: 50 / 100 / 250 bij Hoogvlieger. A06 en A10: 25 voor iedereen. A07: 50 voor iedereen | **25 rondes voor iedereen**, alleen slots en Hoogvlieger, stopgrens op saldo verplicht, stopt bij elke bonus en elke winst vanaf 20×, nooit "inzet verhogen na verlies" |

Waarom 25: A06 en A10 noemen 25, A07 noemt 50, en het lagere getal past bij verantwoord spelen (B7). De eigenaar kan het later
hoger zetten in `casino-data.js`.

## 14. Limieten, economie en kleur

| | C | A10 | Besluit (B6) |
|---|---|---|---|
| Max uitbetaling per ronde | 50 U × kaartK × lidK | 25 U × K | **25 U × lidK** (geen kaartK, B2) |
| Dagwinstplafond | 150 U × lidK (9 tot 18 dagen inkomen) | 1 × I × lidK | **1 × I(r) × lidK**, lopende ronde nooit afgekapt |
| Hard dagverlies | | 2 × I × lidK | **2 × I(r) × lidK**; eigen grens standaard 0,5 × I(r), ruimer pas na 24 uur |
| Max inzet | g × U × K, g 0,01 tot 0,05 | g gehalveerd | **A10-tabel**, met Hold'em 0,02 U per ante |
| lidK | 1 / 1,5 / 3 | 1 / 1,25 / 1,5 | **1 / 1,25 / 1,5** (E §13 zegt nog ×1 / ×2 / ×4) |
| Dagwissel | middernacht | 05:00 | **05:00 Amsterdam** |
| Kleur | kleur volgt het geld | idem, met `uit_wit` en `uit_zwart` per ronde | **A10**: wie zwart inzet, wint zwart (B6) |
| Witwassen via het casino | Fiches wisselen 12%, tot 25% van de inzet | 12% + plafond 20 × verwacht verlies van vandaag | **A10** (17% echte prijs, in elk spel en elk patroon); E route 3 en de rekening `fiches` passen zich aan |
| Kaartgeld | tot 50% van het huisvoordeel | schrappen (blackjack zou 99,79% worden) | **weg** (B2) |

Controle in `alles.js`: verwacht verlies per uur op de maximale inzet en het snelste tempo is voor elk spel ≤ 0,75 ×
eigen uurinkomen. Hoogste: roulette 0,61 U, Draak 0,48 U, Suikerbaron 0,47 U; laagste videopoker 0,06 U (§20).

## 15. Lobby, kaart, uitdagingen, toernooi en statistieken

| | C | A06 (en anderen) | Besluit |
|---|---|---|---|
| Lobby telefoon | kop, Verder spelen, rad en uitdagingen, tabs, tegels | geen kop van 140 px; strook "Jouw spellen" met lopende ronde, favorieten, laatst gespeeld; echte covers; "i" per tegel | **A06**, zonder tab Achterzaal (B1). Tabs: Alles · Slots · Snel · Tafels |
| Lobby computer | linkerkolom 280 px | rechterkolom 304 px (links staat de zijbalk al) | **A06** |
| Van lobby naar spel | | vooraf laden bij aanraken, `startViewTransition`, tik tot spel ≤ 300 ms | **A06** |
| Kaart | 6 kaarten, kaartK tot 5, kaartgeld | kaartK tot 2, kaartgeld weg, punten ≤ 30 per dag uit spelen | **A06 zonder kaartK** (B2). Beloningen per kaart: snelinzetten, laken en kaartrug, eigen fiches, gouden rand, zwarte kaart met naam en titel |
| Uitdagingen | 3 per dag, 25 punten + kraslot, bonus voor alle drie | in één spel, ≤ 25 rondes verwacht, elke inzet telt, geen alles-bonus | **A06** |
| Toernooi | drie hoogste vermenigvuldigers, 10% van max inzet | 100 vaste rondes op toernooifiches, score = wat je terugkreeg; A10: prijzen vanaf rang 4 en account ≥ 7 dagen | **A06 + A10**, in de eerste update |
| Statistieken | per spel, jouw RTP naast de echte, geschiedenis 50/500/2.000 | één netto getal, verwacht tegen echt verlies, gratis geld apart, CSV voor iedereen | **A06** (B1: geschiedenis gelijk voor iedereen) |
| "Raak %" | in de spelregels | verlies vermomd als winst | **weg**; wel "meer dan je inzet terug" |

## 16. Verantwoord spelen en leeftijd

**C**: knop "Ik ben 18 of ouder", pauze, eigen limieten, herinnering. **A07**: geboortemaand en -jaar bij registreren, de
server rekent; casino voor altijd uit (weer aan via hulp na 7 dagen); herinnering standaard na 60 min; na 2 uur ook zonder
limiet één melding; verwijzing naar OpenOverGokken; teksten A tot I; signaal voor beheer bij 7 dagen ruim 3 uur.
**Besluit: A07 (B7).** Het casino gaat open op de eerste dag van de maand na je geboortemaand, 18 jaar later; zo is de
grens nooit te vroeg. De eerste keer zie je tekst B uit A07 met "Naar het casino" en "Liever niet". De tekst "Spelgeld · 18+ ·
Je kunt hier geen echt geld inzetten, winnen of opnemen." staat vast in de lobby en bij elk saldo.

## 17. Protocol en toeval

B4 legt het protocol vast: T06 en het schema, zoals A09 het uitwerkt. Wat dat voor het concept betekent:

| Concept (C) | Wordt (T06, A09) |
|---|---|
| `POST /start`, `vraagId` per aanroep | `POST /api/casino/ronde` met `ronde_id` (ULID uit de browser), acties met `stap` |
| `publiek`, `geheim`, `uitbetaling`, `saldo` | `zicht` (positieve lijst per spel), `toestand`, `uit`, `tegoed` |
| `casino_seeds`, `/seed` | `casino_zaad` met een volgend zaad dat altijd vastligt, `/api/casino/zaad` |
| stappen voor altijd bewaard | opnieuw gemaakt uit zaad, nonce, motorversie, inzet, keuze en acties; motorversies blijven voor altijd in de repo |
| `GET /hoogvlieger/:id` | `GET /api/casino/ronde/:id/wacht` (long-poll) |
| `POST /gezien` | `gezien` mee in het volgende verzoek, bij `pagehide` `fetch(keepalive)` naar `POST /api/casino/gezien` |
| saldo in afwachting per tab | `nog_te_zien` van de server |
| opnieuw na 4 s | 0,5 / 1 / 2 / 4 / 8 s, melding na 4 s, `verlopen` na 120 s |

Extra uit A09 die het schema nog niet heeft: `UNIQUE (zaad_id, nonce)`, `inzet >= 0` voor gratis rondes, `soort` van het
zaad (volgend, actief, onthuld). Uit A10: `inzet_wit`, `uit_wit`, `uit_zwart`, saldi per kleur, `soort` van de ronde
(gewoon, gratis, toernooi), de tabel `casino_speler_dag`. Die wijzigingen gaan naar techniek (lijst §22).

Twee tabs: A09 liet twee slots tegelijk toe, A10 één actieve ronde per account. **Besluit A10**, met het slot van A09 in de
browser ("Dit spel is open in een ander tabblad", knop "Hier verder spelen").

## 18. Tekenopbouw en prestatie-eisen

**C** §10 had de goede richting (één canvas, atlas, pool, rAF stopt). **A08** maakt het af: `bord.js` met basisbuffer, atlas
per slot met drie varianten (scherp, veeg zonder `filter`, gloed), labelcache, vuile rechthoeken, vaste klokstap van 1/120 s,
rollen die hun doel pas bij het remmen kennen, geluid gepland op de audioklok via `getOutputTimestamp`, DPR 1,5 op de
telefoon en 2 op de computer met één keer terug naar 1 als de eerste twee draaien te zwaar zijn. **A03** en **A05** doen
hetzelfde voor Hoogvlieger (curve als pad, achtergrond apart), het roulettewiel (draaischijf als bitmap) en het kraslot
(dekking per vak in een raster, geen `getImageData`).

**Besluit: A08 volledig, met één uitzondering**: de spanning van +500 ms per rol na twee scatters vervalt (B8). Wie de uitslag
al kent en de laatste rol vertraagt, maakt een bijna-winst. Alle rollen stoppen in hetzelfde ritme, wat er ook valt.

Prestatie-eisen (telefoonprofiel 390 × 844, DPR 3, 4× CPU-vertraging; computer 2560 × 1440 zonder vertraging):

| Wat | Eis |
|---|---|
| Fps tijdens draai, tumbles, viering, vlucht, wiel, krassen | gemiddeld ≥ 58, p95 frametijd ≤ 20 ms, ≤ 1% frames boven 33 ms |
| Lange frames tijdens een ronde | 0 boven 50 ms |
| Tik tot drukbeeld / tot beweging | ≤ 50 ms / ≤ 1 frame daarna |
| Stil scherm 5 s | 0 rAF-aanroepen |
| Tik in de lobby tot speelbaar spel | ≤ 300 ms met module in de cache, ≤ 1 s koud op 4G |
| Atlas bakken | ≤ 300 ms, geen stuk boven 30 ms; ≤ 4 MB telefoon |
| Geluid tegen beeld | ≤ 20 ms verschil |
| DOM-knopen in het spelscherm | ≤ 150 |
| In de bundel `casino` | geen `filter`, `ctx.filter`, `shadowBlur`, `backdrop-filter`, `setInterval`, `offsetWidth` |
| Server `ronde` | p95 ≤ 80 ms lokaal; motor p99 ≤ 10 ms |

## 19. Tests

Samengevoegd uit C en alle adviezen, zonder dubbelingen; de volledige lijst staat in 07-casino v2 onder "Hoe we testen dat
het af is". De belangrijkste:

1. **Rekenen** (`npm run casino:sim` = `alles.js`): elke RTP 94% tot 99,6%; Visdief en Draak exact 96,00 ± 0,05; Suikerbaron
   binnen 2 standaardfouten van 96%; kopen niet beter dan draaien; Mijnenveld en Hoogvlieger exact; kaartmaker zonder bijna-prijs;
   verlies per uur ≤ 0,75 × uurinkomen; motor tegen rekenmodel binnen 4 standaardfouten.
2. **Motoren**: vast zaad geeft dezelfde uitkomst in Node en in Chromium, Firefox en WebKit; grep vindt geen `Math.random`,
   `Date.now`, `Math.exp`, `sort(` met toeval in `gedeeld/casino/spellen/`; alle gewichten en `h` zijn hele getallen; elke
   uitbetaling is een heel aantal centen.
3. **Handwaardering**: alle 2.598.960 handen van 5 kaarten tellen goed (zit al in `tafels.js`); 7 kaarten in de lanceringsrun.
4. **Geheimen**: geen bom, dichte kaart, reservekaart, dealerkaart of knalpunt in enig antwoord of in `window` zolang de ronde open is.
5. **Idempotent en storing**: zelfde `ronde_id` drie keer is één afschrijving; verversen midden in een ronde geeft dezelfde stand;
   tweede tab krijgt het slot; `verlopen` na 120 s.
6. **Hoogvlieger met nepklok**: claim op `tKnal + W − 1 ms` wint, op `tKnal + W + 1 ms` verliest; een script wint 0 van 10.000.
7. **Feest**: geen winstgeluid of -beeld gelogd bij uitbetaling ≤ inzet (bij kopen: koopprijs).
8. **Gelijk**: zelfde zaad voor een gratis account en een High roller geeft dezelfde uitkomst.
9. **Leeftijd en grenzen**: onder 18 geeft elke route 403; pauze, voor altijd uit, dagwinst, dagverlies en de rem geven de goede foutcode.
10. **Prestaties**: de eisen van §18 in Playwright met CDP-vertraging.

## 20. Rekenwerk: uitkomsten

Gedraaid op 10 december 2026 met `node alles.js` (2 kernen, niets anders tegelijk). Uitvoer in `casino-sim/uit-alles.txt`.

| Spel en inzetsoort | RTP | ± 2 se | Bron |
|---|---|---|---|
| Suikerbaron | 96,07% | 0,18 | gelaagde simulatie, twee zaden (zes runs samen: 95,99% ± 0,10) |
| Suikerbaron bonus kopen (103×) | 95,00% | 0,27 | idem |
| Visdief | 95,99% | 0,03 | exact 96,02%, min 0,03 voor de max-win-grens |
| Visdief bonus kopen (72×) | 95,75% | 0,03 | idem |
| Gouden Draak | 96,00% | | exact (grens 2.000× kapt niets af) |
| Gouden Draak gratis spins kopen (53×) / muntenbonus (40×) | 95,70% / 95,85% | | exact |
| Mijnenveld, elke stap vóór afronding | 97,00% | | exact; laagste stap na afronding €1: 96,25%, €10: 96,94% |
| Hoogvlieger, elk doel | 97,00% | | exact met BigInt (afwijking < 10⁻¹³); simulatie 4 mln. vluchten 96,99 / 96,92 / 96,84% op 1,01 / 2 / 10 |
| Krasloten | 95,00% | | exact; 1 mln. kaarten: 0 foute kaarten, 0 keer een hoog bedrag dubbel |
| Blackjack, basisstrategie | 99,58% | 0,05 | simulatie 20 mln. handen |
| Perfect Pairs / 21+3 | 97,11% / 95,38% | | exact |
| Roulette / kansvakken met la partage | 97,30% / 98,65% | | exact |
| Baccarat Speler / Bank / Gelijk | 98,76% / 98,94% / 95,16% | | exact |
| Videopoker 9/6, beste keuze | 99,54% | | exact |
| Hold'em per ante, beste keuze | 97,84% | | referentie; geneste steekproef 1,80 tot 2,35% huisvoordeel |
| Hold'em, vuistregel / altijd meespelen (ter info) | 95,74% / 92,10% | ±0,28 | simulatie 4 mln. handen |
| Dagelijks rad | 0,179 U per draai | | exact (1,08% van het daginkomen) |

Verder uit dezelfde run:

- **Controle motor tegen rekenmodel**: Visdief basisspel z = 0,35, Visdief bonus (ronde 1) z = 0,83, Draak basisspel z = 1,35,
  Draak gratis spins z = 0,84, Draak muntenbonus z = 0,56. Het exacte model en de motor zijn hetzelfde spel.
- **Gevoel per slot** (2 mln. rondes): σ 9,6 / 10,3 / 5,6, raak 38,9 / 25,5 / 27,6%, meer dan de inzet terug 23,2 / 18,5 / 16,0%,
  bonus 1 op 339 / 247 / 126, mediaan van de bonus 71× / 36× / 38×, beste 1% vanaf 459× / 530× / 153× (Suikerbaron / Visdief /
  Draak).
- **Hold'em handwaardering**: alle 2.598.960 handen van 5 kaarten tellen goed.
- **Hoogvlieger, venster** (1 mln. vluchten per geval, de hand op 2×): met W 96,96 / 97,00 / 97,14 / 97,06% bij 30 / 100 / 200 /
  400 ms vertraging per kant; zonder venster 96,03 / 95,50 / 93,90 / 91,91%; een script dat het knalbericht afwacht: 0%.
- **Verlies per uur** op de maximale inzet (U): roulette 0,61, Draak 0,48, Suikerbaron 0,47, kraslot 0,45, Hold'em (vuistregel)
  0,38, baccarat 0,37, Hoogvlieger en Mijnenveld 0,27, Visdief 0,24, blackjack 0,09, videopoker 0,06. Allemaal onder 0,75.
- **Suikerbaron ijken**: met de lijnfactor 1,0116 van A01 kwam Suikerbaron over negen runs op 96,11% (standaardfout 0,05). Spekje 8-9 van
  0,91 naar 0,90 haalt 0,115%-punt weg (berekend uit het verwachte aantal winsten per tabelvakje; de tumbles veranderen er niet
  door). Zes runs daarna: 95,99% (standaardfout 0,05). Bonus kopen kwam op 102× gelijk met draaien uit (95,93 tegen 95,98); met 103× is het
  95,00%.
- Duur van `node alles.js`: 140 s. `--snel` 20 s. De lanceringsrun `--groot` (10× zoveel) is niet gedraaid.

## 21. Bouwersdagen en lanceringsaanbod

Eén bouwer, inclusief tests. Gedeeld werk staat apart; per spel alleen wat dat spel extra kost.

| Onderdeel | Dagen | Lancering |
|---|---|---|
| Regels en data (`casino-data.js`, stroom, `kies`, `schud`, naspelen) | 3 | ja |
| Server (routes, transactie, limieten, kleur, dagtabel, afsluittaak, rem, zaden) | 7 | ja |
| Browser-kern (`kern.js`, spelschil, `geluid.js`, `bord.js`) | 6 | ja |
| Lobby met covers en overgang | 3 | ja |
| Verantwoord spelen (leeftijd, pauze, limieten, herinnering, voor altijd uit) | 3 | ja |
| Statistieken, geschiedenis, "Eerlijk spel" | 3 | ja |
| Kaart en uitdagingen | 3 | ja |
| Prestatiemeting en storingstests | 3 | ja |
| **Kern samen** | **31** | |
| Suikerbaron (eerste canvasslot, tumbles, bonus, kopen, hervatten) | 6 | ja |
| Gouden Draak (reuzensymbool, muntenbonus) | 5 | ja |
| Visdief (vissen, rondes) | 4 | ja |
| Slots: rekenmodel en tests naar `scripts/casino-sim` | 2 | ja |
| Hoogvlieger (venster, long-poll, curve) | 5 | ja |
| Mijnenveld | 2 | ja |
| Krasloten (kraslaag, kaartmaker) | 3 | ja |
| Roulette (Vergroot, keuzeblad, wiel als sprite, la partage) | 5 | ja |
| Blackjack (splitsen, opgeven, Spiekbriefje, bijzetten) | 5 | ja |
| Hold'em (handwaardering, scherm, afronden) | 3 | ja |
| Dagelijks rad (bonusrad, stempelkaart) | 2 | ja |
| Videopoker (`vp-beste.bin`, scherm) | 2 | eerste update |
| Baccarat | 2 | eerste update |
| Weektoernooi (toernooifiches, klassement, prijzen) | 4 | eerste update |
| **Alles** | **81** | |
| **Lancering** | **73** | |

T schat het casino als "G" (1 tot 3 weken). Dat is te krap: alles samen is 81 bouwersdagen, ±16 weken voor één bouwer.

**Kunnen alle elf bij de lancering af zijn?** Alleen met twee bouwers die ±8 weken alleen aan het casino werken, naast de
drie stromen van T. Dat haalt de planning niet zonder risico, en de eigenaar wil uitdrukkelijk niets halfs. **Voorstel:** een
kleiner aanbod dat helemaal af is: alle bestaande spellen vernieuwd (Suikerbaron, Visdief, Gouden Draak, Hoogvlieger,
Mijnenveld, Roulette, Blackjack, Hold'em) plus Krasloten en het rad. Krasloten blijven erin omdat het rad en de uitdagingen
krasloten als prijs geven. In de **eerste update** (2 tot 3 weken na de lancering): Videopoker, Baccarat en het weektoernooi.
Dat zijn spellen die nu niet bestaan; niemand mist ze op dag één. Lancering 73 dagen: twee bouwers ±7,5 weken.
Is er maar één bouwer, dan gaat ook Visdief naar de eerste update en het rekenwerk van Visdief blijft klaar liggen
(lancering 67 dagen).

## 22. Voor de groepseigenaar

1. **Centen of hele euro's.** B4 zegt centen; T §7.1 en E §1 zeggen hele euro's voor al het spelgeld. Het casino kan niet in
   hele euro's (3:2 op €5, baccarat Bank, opgeven). *Voorstel*: `tegoed`, `grootboek` en `casino_ronde` in centen voor al het
   spelgeld (BIGINT haalt ruim €9 · 10¹⁶), en de inzet in het casino altijd hele euro's. Techniek en economie moeten dit overnemen.
2. **Schema.** Nodig in migratie 001: `casino_ronde` met `inzet_wit`, `uit_wit`, `uit_zwart`, `saldo_wit_na`, `saldo_zwart_na`,
   `soort`, `inzet >= 0` en `UNIQUE (zaad_id, nonce)`; `casino_zaad.soort`; nieuwe tabellen `casino_speler` en
   `casino_speler_dag`, later `casino_week`; `accounts.geboren` (maand en jaar); rekening `fiches` weg uit `tegoed` en
   `grootboek`. Volledige vorm in 07-casino v2 §4.6.
3. **Economie aanpassen.** E §13: casinorij wordt "inzetlimieten ×1 / ×1,25 / ×1,5", de High roller-zaal vervalt. E §10 route 3
   wordt "Fiches wisselen" van A10 (12% plus plafond 20 × verwacht verlies van vandaag, nooit meer dan 0,5 × I × lidK).
4. **Registratie.** Geboortemaand en -jaar vragen bij registreren (website en techniek). Geen vooringevuld jaar.
5. **Capaciteit.** Het casino is 81 bouwersdagen, niet 1 tot 3 weken. Lancering met negen spellen en het rad: 73 dagen. Kies:
   twee bouwers ±7,5 weken (voorstel), of één bouwer en ook Visdief naar de eerste update.
6. **Volgorde van de eerste update.** Videopoker, Baccarat en weektoernooi. Akkoord, of liever het toernooi bij de lancering en
   Hold'em later? *Voorkeur*: zoals voorgesteld, Hold'em is een bestaand spel en B3 noemt het uitdrukkelijk.
7. **Snelheid en overslaan voor iedereen** (3× bij slots en roulette, tweede tik slaat de animatie over, minimaal 1 s per
   ronde). Dit volgt uit B1. A08 vraagt de eigenaar dit te bevestigen, omdat het de speeltijd per ronde korter maakt.
8. **Automatisch spelen 25 rondes.** Gekozen uit 25 (A06, A10) en 50 (A07). Een getal in `casino-data.js`; de eigenaar mag het anders willen.
9. **Juridische vragen** van A07 §6 (Wok, inzet via lidmaatschap, leeftijd uit zelfopgave, DSA, familiekas) gaan ongewijzigd naar
   een jurist vóór de lancering.
10. **Lanceringsrun.** Vóór de lancering draait de bouwer `node scripts/casino-sim/alles.js --groot` (±20 min) op de definitieve
    tabellen; Suikerbaron moet dan binnen 96,00 ± 0,1 liggen, anders de lijnfactor bijstellen en opnieuw.
