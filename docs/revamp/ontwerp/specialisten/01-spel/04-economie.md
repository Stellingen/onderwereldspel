# Specialist 04 (spel): economie, bronnen en putten

Specialisme: virtuele economieën (bronnen en putten, inflatie, meegroeiende kosten, belasting en onderhoud, plafonds).
Gelezen: BRIEF, 00-koers, inventaris 01 en 02, de code (`data.js` zaken, `state.js` bizMult/kas, `pages/bank.js`).
Het concept-ontwerp `ontwerp/01-spel-economie.md` bestond bij het schrijven (10-12, ochtend) nog niet. De toets gaat
dus over de code en de inventaris; hoofdstuk 4 is bedoeld als bouwsteen voor dat ontwerp.

## 1. Beste praktijk, toegespitst op dit spel

1. **Elke bron heeft een put, en ze worden samen ontworpen.** Ultima Online probeerde een gesloten kringloop; spelers
   hamsterden, de voorraad droogde op. De oplossing was een kraan met vaste aanvoer en een afvoer die geld vernietigt.
   Later maakte UO het verzamelen makkelijker, schrapte onderhoud van huizen en ging goud betalen voor inloggen: de munt
   verloor ongeveer een factor honderd. Voor ons: geen geld uit het niets zonder tegenwicht, en geen codes van miljoenen.
2. **Putten die meegroeien zijn percentages, geen vaste bedragen.** Old School RuneScape heft sinds 2021 1% op elke
   verkoop in de Grand Exchange (maximaal 5 mln per stuk) en koopt van die opbrengst dure spullen op om ze te vernietigen.
   EVE Online verhoogde in 2020 de marktbelasting van maximaal 5% naar 10% om de geldhoeveelheid te remmen. Een vaste
   kliniekprijs van €1.500 doet bij een speler met €1 mrd niets; 1% wel.
3. **Kosten exponentieel, opbrengst lineair.** Idle-spellen laten elk volgend exemplaar 7 tot 15% duurder worden terwijl
   de opbrengst per exemplaar gelijk blijft. Exponentiële kosten halen elke lineaire groei in: groei remt zichzelf af.
   Wij hebben dat half (vestiging ×1,25), maar de opbrengst is zo hoog dat het pas na het hele spel gaat remmen.
4. **Tijd is het echte betaalmiddel.** Spelers kiezen tussen tijd en geld. Druk prijzen daarom uit in speeltijd van de
   rang waar je zit ("10 minuten klussen"), dan blijft een put op elke rang voelbaar.
5. **Rente op rente alleen onder een plafond.** Torn (hetzelfde genre) laat beleggen bij de bank maar maximaal $2 mrd
   per keer, looptijd 1 week tot 3 maanden. Zonder plafond is elk rentepercentage op den duur oneindig.
6. **Waarden moeten aanpasbaar zijn.** UO had prijzen en beloningen vast in de code; corrigeren was traag en verhogen
   maakte de inflatie erger. Bij ons: alle economiegetallen in één tabel op de server, met de rang als ankerpunt.
7. **Meten.** EVE publiceert elke maand een economisch rapport met bronnen, putten en prijsindex. Wij hebben nergens een
   som. Zonder grootboek weet niemand of het werkt (koers §2.5 vraagt ook servertoezicht op verdiensten).
8. **Handel tussen spelers is een tweede economie.** Diablo 3 schrapte zijn veilinghuis omdat het spelen ondermijnde.
   Komt er ooit een marktplaats (inventaris 02 §6.3 punt 15), dan alleen met heffing en zonder echt geld.

Bronnen:
- Zachary Simpson, *The In-game Economics of Ultima Online* (1999):
  https://gwern.net/doc/economics/1999-04-07-simpson-theingameconomicsofultimaonline.html
- Raph Koster, *The evolution of UO's economy*: https://www.raphkoster.com/?p=16263
- Old School RuneScape Wiki, *Update: Grand Exchange Tax & Item Sink*:
  https://oldschool.runescape.wiki/w/Update:Grand_Exchange_Tax_&_Item_Sink
- CCP, *Updates to Sales Taxes & Brokers Fees*: https://www.eveonline.com/news/view/updates-to-sales-taxes-and-brokers-fees
- Engadget, *EVE Evolved: ISK sinks and faucets*: https://www.engadget.com/2010-10-24-eve-evolved-isk-sinks-and-faucets.html
- Anthony Pecorella, *The Math of Idle Games, Part I*: https://gamedeveloper.com/design/the-math-of-idle-games-part-i
- Simon Ludgate, *The F-Words of MMOs: Faucets*: https://gamedeveloper.com/design/the-f-words-of-mmos-faucets
- Torn Wiki, *Bank*: https://wiki.torn.com/wiki/Bank
- Lehdonvirta en Castronova, *Virtual Economies: Design and Analysis* (MIT Press 2014):
  https://mitpressbookstore.mit.edu/book/9780262535069
- Machinations, *Framework basics* (bron, put, omzetter): https://machinations.gitbook.io/docs/getting-started/framework-basics
- PC Gamer, *Diablo 3 auction house "really hurt the game"*: https://pcgamer.com/diablo-3-auction-house-jay-wilson

## 2. Toets van de huidige code

Goed en houden:
- Vestiging ×1,25 duurder (`bizPrice`, data.js:250) en dalende winst per upgrade: het juiste principe.
- Maximum aantal vestigingen per lidmaatschap (`BIZ_MAX_TIER`, data.js:247) en een plafond op beleggen (`INV_CAP_T`).
- Kas loopt maximaal 12 uur offline (main.js:14): wie wegblijft verdient niet eindeloos.
- Deposito met vaste rente als veilige keuze; spaarrekening als buffer voor huur.
- Wit en zwart geld als echte spanning; witwassen kost iets.

Fout of zwak:

| # | Wat | Waar | Waarom fout |
|---|---|---|---|
| 1 | Zaak verdient zich terug in 0,5 tot 1,4 echte dag | `BIZ_DAY_RATE` data.js:256; `BIZ_BOOST` en `bizMult` state.js:348 | 25% van de prijs per speldag = 150% per dag; herbeleggen geeft rente op rente |
| 2 | Plafonds exponentieel in de rangindex | `bankCap=250000×2^r` bank.js:17; Kees `25.000×1,7^r` witwas.js:45; borg `2×1,55^r` state.js:248 | €131 mrd per deposito, ±€600 mrd wassen per speldag |
| 3 | Fondsuitkering vergroot het aantal stukken | bank.js:59 `p.u*=1+g` | plafond telt alleen kostprijs; OnderCoin ×108 per maand |
| 4 | Spaarrente zonder maximum | bank.js:58 | 2,4 tot 3,7% per dag op elk bedrag |
| 5 | Kortste deposito levert per uur het meest | bank.js:11-15 | de "meeste rente"-optie is de slechtste |
| 6 | Bijna alle putten zijn vaste bedragen | kliniek dashboard.js:122, omkopen :123, training eenmalig | geen enkele put groeit mee met vermogen |
| 7 | Geld uit het niets | `LIVE_CODES` €4,1 mln, rangcodes €1,2 mln, familieklus tot €20 mln per dag | precies de subsidie waar UO aan stukging |
| 8 | Geen grootboek, geen som van bronnen en putten | nergens | niet te meten of te bewaken |

## 3. Het model: nu tegenover voorstel

Klein Python-script (stap = 4 uur, 47 zaken met prijs en rang uit `data.js`), staat in mijn kladmap
(`/tmp/claude-0/-home-claude/d46faa7c-a7d0-52d2-adad-6f3dcc84633d/scratchpad/econ.py`, kan weg zijn; de formules staan
hieronder). Aannames: klussen leveren `I(r) = 2.500 × 1,4^r` euro per actief uur (sluit aan bij inventaris 01 §4:
begin ±€2,5k, midden ±€140k, Peetvader ±€1,5 mln); 25% daarvan gaat meteen op aan training, borg en wapens; rang volgt
de actieve uren uit inventaris 01 §1 (Peetvader na ±150 uur). De speler koopt steeds de zaak of upgrade met de beste
opbrengst per euro en zet de rest in deposito, fonds en spaar. Wit en zwart zijn samen genomen.

Terugverdientijd van de eerste vestiging (echte dagen):

| Zaak | Nu | Voorstel |
|---|---|---|
| Fietsverhuur €4k | 0,5 | 5,0 |
| Barbershop €35k | 0,6 | 6,5 |
| Boetiekhotel €450k | 0,9 | 8,8 |
| Grand Casino €9 mln | 1,4 | 12,6 |

Vermogen van een fanatieke speler (3 uur per dag actief, check elke 4 uur):

| Dag | Rang | Nu | Groei per dag | Voorstel | Groei per dag |
|---|---|---|---|---|---|
| 7 | 9 | €15,7 mln | 105% | €545k | 46% |
| 30 | 16 | €28 mrd | 15% | €23 mln | 11% |
| 60 | 19 | €875 mrd | 7,8% | €173 mln | 4,3% |
| 120 | 19 | €44 bln | 13,6% | €605 mln | 1,2% |
| 180 | 19 | €393.000 bln | 16,8% | €927 mln | 0,3% |

Nu blijft de groei na Peetvader 17% per dag (OnderCoin en deposito's), dus het vermogen verdubbelt elke 4,5 dag, voor
altijd. In het voorstel zakt de groei naar nul. Gewone speler (1 uur per dag): nu €123.000 bln op dag 180, voorstel
€359 mln en nog steeds dalende groei (1,4%). Twee proeven op het voorstel:
- **Rijke speler die alles koopt** wat zich ooit terugverdient: bruto zaken €5,1 mln per dag, na de beheerdruk €3,9 mln;
  vermogen €1,2 mrd op dag 180 en dag 240 (groei 0,04%). Stabiel.
- **Zonder vermogensheffing**: groei wordt lineair (±€8 mln per dag), niet meer exponentieel; dag 240 €1,5 mrd en
  stijgend. De plafonds halen de exponent weg, de heffing maakt de lijn vlak.

Evenwicht per rang: `W* = F(r) + instroom / τ`, met τ = 1,5% per dag. Omdat elk plafond een veelvoud van `I(r)` is,
komt W* op elke rang uit op ±690 uur klussen van die rang. Dat is de kern: niemand loopt weg, ook niet in de tijd.

| Rang | Uurloon I(r) | Zaken max C(r)/dag | Vrijstelling F(r) | Evenwicht W* |
|---|---|---|---|---|
| 0 Rookie | €2,5k | €15k | €300k | €1,7 mln |
| 4 Dief | €9,6k | €58k | €1,2 mln | €6,6 mln |
| 8 Gangster | €37k | €221k | €4,4 mln | €26 mln |
| 12 Huurmoordenaar | €142k | €850k | €17 mln | €98 mln |
| 16 Onderbaas | €545k | €3,3 mln | €65 mln | €376 mln |
| 19 Peetvader | €1,49 mln | €9,0 mln | €179 mln | €1,0 mrd |

## 4. Aanbevelingen

### 4.1 Eén anker: het uurloon per rang
`I(r) = 2.500 × 1,4^r` (r = 0..19) staat in één servertabel `ECO` en elke prijs, plafond en put is een veelvoud ervan.
Wie de klussen opnieuw afstelt (specialist misdaden) houdt de gemiddelde opbrengst per actief uur op `I(r)`; dan schuift
de rest vanzelf mee. Geen enkele formule meer met `x^rangindex` behalve deze ene.

### 4.2 Zaken
```
nettoPerDag(p, level) = p × 0,20 × (p/4000)^-0,12 × [1; 1,5; 2,0; 2,6; 3,2][level-1]
brutoPerDag = netto / 0,65          // 35% personeel, zichtbaar op de kaart als "loon en huur"
prijsVestiging(n) = p × 1,35^n      // nu 1,25
upgrade(level→level+1) = p × [1,0; 1,8; 3,0; 5,0]
passief = C × (1 − e^(−somNetto / C)),  C(r) = 6 × I(r) per echte dag     // "beheerdruk"
```
- Zo verdient een zaak zich in 5 tot 13 dagen terug, upgrades in 10 tot 20 dagen. Dat is een week-doel in plaats van een uur-doel.
- De beheerdruk is een zacht plafond: tot de helft van C merk je weinig, daarboven zie je "Je imperium is te groot om zelf
  te overzien: 82% van de omzet komt binnen". Stijgt mee met je rang, dus promotie is ook een zakelijke stap.
- `BIZ_BOOST`, imperiumbonus en rangbonus (state.js:348) vervallen; de rang zit al in C(r). Outfit, familie en Handel
  mogen blijven als vermenigvuldiger op het netto, samen begrensd op +40% (en ook die blijft onder C).
- Kas: maximaal 12 uur sparen, daarna stopt hij. Ophalen is een klik (moment om terug te komen).
- Gebeurtenis gemiddeld 1× per 2 dagen per speler (inval, controle, brand) met een keuze: betalen (0,5 tot 1 dag netto
  van die zaak) of de zaak 1 speldag dicht. Een put die meegroeit en een verhaal geeft.

### 4.3 Bank

| Product | Regel | Plafond |
|---|---|---|
| Spaarrekening | 0,05% per uur tot V(r), daarboven 0% | V(r) = 2 × C(r) |
| Deposito's | 4 u 0,8% · 12 u 2,7% · 24 u 6% · 3 dagen 20%; uitbetaling naar spaar, nooit automatisch herbeleggen | samen D(r) = 3 × C(r); plekken 2/4/6 |
| Fondsen | uitkering in geld per speldag, niet in stukken; verwacht 0,3% (obligaties) tot 3% (OnderCoin) per dag, koers kan echt dalen | samen E(r) = 5 × C(r) aan kostprijs |
| Nieuwe coins | blijven, maar binnen E(r); crash = weg | binnen E(r) |

Langer vastzetten levert per uur meer op (0,20 → 0,28% per uur), zoals de speler verwacht. Lidmaatschap geeft extra
plekken en lagere kosten, geen hogere plafonds dan ×1,25, anders wordt High roller een geldmachine.

### 4.4 Belasting en onderhoud (de putten die meegroeien)
- **Aanslag van de Belastingdienst**, elke kalenderdag om 06:00 (Amsterdam), op wit vermogen (contant wit, spaar, deposito,
  fondsen): 0% tot F(r) = 20 × C(r); 1,5% per dag tussen F en 5F; 3% boven 5F. Morgen-bedrag altijd zichtbaar
  ("Aanslag morgen: €312.000"). Zaken, woningen en auto's tellen niet, die hebben eigen onderhoud.
- **Zwart geld** valt buiten de aanslag, maar boven 5 × C(r) zwart groeit het FIOD-dossier elke speldag (+5 tot +15);
  bij 100 een inval die 25% van het zwarte geld neemt. Witwassen wordt zo een echte keuze: aanslag of risico.
- **Onderhoud bezit**: woning 0,4% van de waarde per dag (eigen huis) en vastgoed 0,3%; garage €0 voor 2 auto's, daarna
  0,2% van de autowaarde per dag; inrichting geen onderhoud.
- **Putten in uurloon** (vervangt alle vaste bedragen):

| Put | Nieuwe prijs |
|---|---|
| Borg | 1 × I(r)/60 per minuut cel (10 min cel = 10 min klussen) |
| Kliniek | 0,1 × I(r)/60 per hp (vol herstel = 10 min) |
| Omkopen | 0,15 × I(r)/60 per hittepunt |
| Training | sessie = 5 tot 20 min uurloon van de rang waarop dat level hoort |
| Boete fraude/smokkel | 50% van de gemiddelde buit van die klus (staat al zo, goed) |

### 4.5 Bronnen begrenzen
- Codes: maximaal €5.000 algemeen; rangbeloning = 30 min uurloon van die rang. `jackpot` en `trainwreck` weg.
- Familieklus: buit 2 × I(r) van de familie-rang, 1× per dag. Huurmoord: 0,5 tot 1,5 × I(r).
- Witwassen via Kees: per dag maximaal 3 × C(r); via zaak: per dag maximaal de netto omzet van die zaak.
- Wapenkisten: verkoopwaarde zwart, zodat het geen goedkoopste wasstraat is.
- Kopers van auto's: wit, maar per speldag maximaal 1 × C(r)/6.

### 4.6 Meten en bewaken (server)
- Tabel `ledger(user_id, t, bron, bedrag, soort wit/zwart/bank, saldo_na)`; elke mutatie één regel.
- Dagrapport voor beheer: per rang de som van bronnen en putten, mediaan vermogen, en `W/W*`. Doel: put/bron 0,7 tot 1,0
  over alle spelers samen.
- Serverplafond per verstreken tijd t (uren) bij opslaan: `maxErbij = t × (I(r) × 1,6 + C(r)/24 + rente) + 2 × I(r)`;
  daarboven weigert de server de stand (koers §2.5).

## 5. Wat eruit kan, wat moet blijven

Eruit: `BIZ_BOOST`, imperium- en rangbonus op zaken; `bankCap` met 2^r; uitkering in stukken; onbeperkte spaarrente;
Kees-plafond met 1,7^r; borg met 1,55^r; geldcodes boven €5.000; de drie losse vastgoedvormen (samenvoegen tot één
"Vastgoed" met marktprijs, huur en onderhoud, zoals inventaris 02 §6.2 voorstelt).

Blijven: vestigingen en upgrades als ladder; kas met ophaalmoment; deposito als veilige keuze; fondsen met echt risico;
wit tegenover zwart; vastgoed wast niet; witwaskosten per route.

## 6. Vijf beslispunten

1. **Uurloon I(r) als enig anker voor alle prijzen.** Advies: ja, één tabel `ECO` op de server. Risico zonder: elke
   specialist stelt zijn eigen getallen af en over een maand zijn er weer vijf exponentiële formules.
2. **Terugverdientijd zaken 5 tot 13 dagen plus zacht plafond C(r) = 6 × I(r).** Advies: ja. Risico zonder: binnen een
   week zijn klussen zinloos (model nu: dag 7 al €15 mln, groei 105% per dag) en de pixelstad heeft niets meer te bieden.
3. **Vermogensheffing boven F(r) = 20 × C(r), 1,5% en 3% per dag.** Advies: ja, als "aanslag" in het verhaal. Zonder
   heffing is de groei lineair (model: €1,5 mrd op dag 240 en stijgend); de ranglijst wordt dan alleen speeltijd.
4. **Bankplafonds V, D en E als veelvoud van C(r), uitkering in geld.** Advies: ja. Risico zonder: rente op rente; in het
   model levert OnderCoin alleen al 17% per dag en verdubbelt het vermogen elke 4,5 dag.
5. **Grootboek en serverplafond per verstreken tijd vóór de lancering.** Advies: ja, samen met servertijd. Risico zonder:
   balans is niet te meten, en één klokverzetter of console-truc staat bovenaan de ranglijst met een getal dat nooit meer
   weg gaat (database-reset is na de lancering geen optie meer).
