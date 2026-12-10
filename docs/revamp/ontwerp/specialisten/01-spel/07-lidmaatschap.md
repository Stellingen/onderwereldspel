# Specialist 07: lidmaatschap en prijzen (Gratis, VIP, High roller)

Vakgebied spel en economie. Gelezen: BRIEF, 00-koers, inventaris 01 (§5) en 08 (§2.2, §3.2, §4, §6.3), en voor de raakvlakken
02 (bank), 03 (casino), 05 (kleding §6.5) en 07 (stad §6.3 en §6.7). Code: `public/js/lid-data.js`, `state.js:169, 319-336`,
`stad/stad-doen.js:25-28`, `stad/stad-story.js:21`. Het concept-ontwerp `ontwerp/01-spel-economie.md` bestond nog niet toen ik
dit schreef; dit advies is dus input voor dat ontwerp.

## 1. Wat de beste praktijk is

**De menukaart werkt alleen als de tussenmaat een eerlijke maar duidelijk mindere koop is.** Het lokeffect ("asymmetric
dominance", Huber, Payne en Puto 1982) treedt op als de dure optie de middelste op alle punten verslaat behalve op prijs, en
als dat in één oogopslag te zien is. Bekendste voorbeeld: The Economist met web $59, print $125 en print+web $125: met de
lokvogel koos 84% het pakket, zonder lokvogel 32%. Voorwaarden: het verschil tussen doel en lokvogel is klein, de
vergelijking is eenvoudig, de lokvogel is niet waardeloos. In realistische aankopen is het effect kleiner dan in het lab, dus
het moet steunen op echte meerwaarde, niet op een truc. Bronnen: "Decoy effect" (https://en.wikipedia.org/wiki/Decoy_effect),
"The decoy effect" in The Conversation (https://theconversation.com/the-decoy-effect-how-you-are-influenced-to-choose-without-really-knowing-it-111259).

**Verkoop tijd, gemak, inhoud en uiterlijk. Verkoop geen kans en geen winst.** Spelers vinden betalen eerlijk als het spel
zonder betalen even leuk en uit te spelen blijft, en voelen "pay to win" waar betalen de kern raakt of een kloof tussen
betalers en niet-betalers maakt. Extra inhoud bovenop een compleet gratis spel geldt als aanvaardbaar.
- Ethiek van verdienmodellen in spellen (J. Business Ethics, 2021): https://link.springer.com/article/10.1007/s10551-021-04970-6
- "Pay to Win or Pay to Cheat" (2022): https://digitalcommons.njit.edu/fac_pubs/2577
- RuneScape gratis tegenover leden (inhoud achter de deur): https://runescape.wiki/w/Free-to-play/Compared_to_Members

**Zo doet het genre het.** Torn (tekst-maffiaspel, het dichtste bij ons): lid voor $4,85 per maand of $48,50 per jaar (10×
maand). Voordeel: energiebalk 150 in plaats van 100 en iets snellere aanvulling, plus gemak (zoekfunctie, notitieblok, forum).
Geen hogere slaagkans. Old School RuneScape: $14,99 per maand; na de laatste verhoging van de jaarprijs (korting van 40,7%
naar 26,7%) vonden spelers "both options bad value": jaarkorting is een belofte, niet aan morrelen.
- Torn, Donator: https://wiki.torn.com/wiki/Donator
- PC Gamer over de RuneScape-prijsverhoging: https://www.pcgamer.com/games/mmo/runescapes-monthly-membership-now-costs-as-much-as-a-world-of-warcraft-subscription-as-jagex-announces-its-second-price-hike-in-less-than-2-years
- Naavik, "VIP subscriptions" (wat werkt: gemak, status, beloning die met spelen meegroeit; valkuil: beloofde waarde die
  niet voelbaar is): https://naavik.co/f2p-mobile/vip-subscriptions-recurring-revenue-revolution/

**Jaarprijs**: 15 tot 20% korting is gebruikelijk ("twee maanden gratis" = 16,7%), houdt spelers langer vast en scheelt
transactiekosten. Paddle, "Annual vs monthly billing": https://www.paddle.com/blog/annual-vs-monthly-billing

**Wet en toezicht (Nederland, EU).** ACM: opzeggen even makkelijk als afsluiten (twee klikken), geen nep-aftelklokken,
geen nepkortingen; Epic kreeg €1,1 mln boete voor druk op kinderen in Fortnite (aftelklokken in de winkel). EU CPC-beginselen
2025: prijs altijd in euro's, geen verwarrende tussenvaluta, geen dwang tot te veel kopen, 14 dagen herroeping, minderjarigen
beschermen.
- ACM, update spelregels online misleiding: https://www.acm.nl/nl/publicaties/acm-geeft-update-spelregels-tegen-online-misleiding
- ACM, boete Epic: https://www.acm.nl/en/publications/acm-imposes-fine-epic-unfair-commercial-practices-aimed-children-fortnite-game
- Reed Smith over de CPC-beginselen: https://www.reedsmith.com/articles/qas-on-the-eu-consumer-protection-authorities-joint-guidance-paper/

**Wat ik overneem**: (1) het klikspel is compleet en gelijk in kans en opbrengst per klus, leden gaan sneller en makkelijker;
(2) de Pixelstad is de echte meerwaarde, en daarbinnen is High roller duidelijk groter dan VIP; (3) **de bovengrens per dag is
voor iedereen gelijk, leden halen hem met minder gedoe** (zelfde energieaanvulling, grotere tank, langer offline inhalen);
(4) één prijs in euro's, geen spelmunt of kisten te koop, geen aftelklokken, opzeggen in twee klikken.

## 2. Toets: huidige code en voorstellen

**Goed**
- Eén bron voor tabel en spel (`lid-data.js`), met `lidCheck` die de getallen tegen de code controleert (`pages/lid.js:78-120`).
- Er is niets te koop behalve het lidmaatschap. Prijzen staan inclusief btw. Casinoregel "alleen spelgeld, 18+" staat bij de tabel.
- Het idee in inventaris 07 §6.7 (VIP 32 gebouwen, HR 36 plus lijn D, jet, jacht, penthouse) is precies de goede richting.

**Fout of zwak**

| # | Wat | Waar | Waarom fout |
|---|---|---|---|
| 1 | Slaagkans ×1,15 / ×1,4 (`tierK`) | `state.js:319`, `crimegames.js:38` | Kern van pay-to-win: betalen = vaker slagen, minder cel |
| 2 | Buit +10% / +25% in het klikspel | `state.js:321` | Meer geld per klus dan een gratis speler, telt door in ranglijst |
| 3 | Betere RTP per lidmaatschap, cashback ×1 / ×1,5 | `lid-data.js:61-66`, `state.js:322` | Betalen voor betere gokkansen; cashback gaat zelfs boven het huisvoordeel (inv. 03 R1). Spreekt de casinotekst tegen (inv. 08 §2.2) |
| 4 | Wapenkisten met 88% / 91% | `lid-data.js:66`, `skins.js` | Kisten met betere kansen voor betalers ligt juridisch gevoelig |
| 5 | Rente, deposito, beleggen, minder beslag hoger per lid | `bank.js:5-18`, `lid-data.js:46-51` | Rijken worden sneller rijker; geld maakt geld |
| 6 | Vestigingen 10 / 12 / 15 per zaak | `data.js:247` | Tot +50% eindspelinkomen voor HR |
| 7 | Geldklem ×1,5 / ×2 en gouden dobbelsteen alleen voor leden | `lid-data.js:74-79` | Kracht achter de betaalmuur; botst met kleding-advies (inv. 05 §6.5 punt 7: geen hogere plafonds) |
| 8 | Wachttijden 75% / 55% | `state.js:169` | Richting goed, maar 55% = ×1,82 tempo; samen met 1 en 2 komt HR op ±×3 per uur |
| 9 | Prijzen €4,99 / €9,99 | `lid-data.js:12` | HR is dubbel zo duur: geen menukaart, VIP wordt de logische keuze |
| 10 | VIP en HR in de stad bijna gelijk (+5% / +10%) | `stad-doen.js:25-28`, inv. 07 §1.14 | Juist daar moet HR glanzen |
| 11 | Lidmaatschap alleen in de browser, code `vip` = VIP, geen einddatum | inv. 08 §4.2 | Niet te verkopen zolang het te omzeilen is |
| 12 | Tabel met 40 rijen, "als bedankje", "flink meer"; tabel zegt max 95%, code 99% | `lid-data.js:19-33` | Verkoopt slecht en klopt niet |
| 13 | Voorstel website: "Verhaal: seizoen 1 gratis, vanaf hoofdstuk 2 voor leden" | inv. 08 §6.2, §6.3 | BRIEF: het verhaal blijft zoals het is, en nu is het voor iedereen gratis (`stad-story.js:21` sluit alleen de stad af). Niet op de menukaart zetten |

## 3. Aanbevelingen

### 3.1 Prijzen (inclusief 21% btw)

| | Gratis | VIP | High roller |
|---|---|---|---|
| Per maand | €0 | **€5,99** | **€7,99** |
| Per jaar (= 10 maanden) | €0 | **€59,90** (€4,99 p/m) | **€79,90** (€6,66 p/m) |
| Verschil met VIP | | | €2 per maand, €20 per jaar |
| Netto per maand na btw en ±€0,32 iDEAL/incasso (Mollie) | | ±€4,63 | ±€6,28 |
| Netto via een merchant of record (±5% + €0,46) | | ±€4,19 | ±€5,74 |

Onderbouwing
- **Marktband**: Torn $4,85, OSRS $14,99, WoW €12,99. Een Nederlands browserspel met een kleine doelgroep zit goed tussen
  €5 en €8. Boven €9,99 haken jongere spelers af, onder €5 verdien je na kosten weinig per betaler.
- **Lokeffect**: HR kost 1,33× VIP en geeft op elke regel meer (tabel 3.2). De zin onder de kaart doet het werk:
  "Voor €2 per maand meer krijg je ook het vliegveld, het jacht, het penthouse en een vierde verhaallijn." Bij €4,99 / €9,99
  (nu) is het verschil 100% en kiest de twijfelaar VIP. Bij €5,99 / €7,99 kiest hij HR.
- **Illustratie (aanname, geen meting)**: verdeling 70/30 VIP/HR bij €4,99 / €9,99 geeft gemiddeld €6,49 per betaler;
  35/65 bij €5,99 / €7,99 geeft €7,29. Meten na de lancering (zie beslispunt 5).
- **Jaar = 10× maand**: eenvoudig uit te leggen ("twee maanden gratis"), binnen de gangbare 15-20%, en VIP-jaar komt precies
  op de oude €4,99 uit. Jaarkorting nooit later verkleinen voor lopende leden (les van RuneScape).
- **Geen** weekpas, dagpas, levenslang, kwartaal of losse boosts: elke extra keuze verzwakt de menukaart, levenslang wordt
  een schuld bij elke reset.
- **Wel** onder de kaarten één regel: "Liever geen abonnement? Koop één maand, die stopt vanzelf." (zelfde prijs, iDEAL,
  geen verlenging). Dat helpt ouders van 16- en 17-jarigen en spelers die abonnementen wantrouwen (zoals Torn's losse pakket).
- **Proefweekend** zonder betaalgegevens: elke speler krijgt één keer 48 uur High roller als hij Straatschoffie (rang 3) wordt.
  Zo ziet hij de stad op zijn grootst. Na afloop: een gewoon bericht, geen aftelklok, geen druk.

### 3.2 De volledige voordelenlijst

Leidraad per regel: G = gratis, V = VIP, H = High roller. "Gelijk" betekent bewust gelijk voor iedereen.

**Toegang en inhoud**

| Voordeel | G | V | H |
|---|---|---|---|
| Klikspel: alle 72 klussen, 20 rangen, families, huurmoorden, dealen, zaken, bank, casino | ja | ja | ja |
| Verhaal (De Bezorger), zoals het nu is | ja | ja | ja |
| Pixelstad: drie stadsdelen, 32 gebouwen (inv. 07 §6.3 #1-32) | proefweekend | ja | ja |
| Extra plekken: Penthouse in De Toren, Privéhaven en jacht, Vliegveld Polderveld, Privéclub De Kroon | | | ja |
| Verhaallijnen in de stad | | A, B, C + finale (18 missies) | plus lijn D (6 missies) |
| Reis-missies | | trein (Antwerpen) | plus jet (Genève, Londen, Dubai) |
| Dagklussen in de stad | | 3 per dag | 4 per dag, plus 1 HR-dagklus |
| Crew op een stadsklus | | 1 | 2, met eigen specialist |
| Voertuigen in de stad | | auto, scooter, fiets, huurboot, tram | plus speedboot, jacht, helikoptertaxi, sportauto |
| Casino: Hoge zaal (baccarat, privétafel), zelfde uitbetaling als elders | | | ja |

**Tempo** (geen kracht: de dagelijkse bovengrens blijft gelijk)

| Voordeel | G | V | H |
|---|---|---|---|
| Wachttijden (klussen, training, ontspannen, rusten, dokter, familie, auto's zoeken, dealen) | 100% | 80% | 65% |
| Aanvulling energie | gelijk | gelijk | gelijk |
| Energietank (factor op de basis die het economie-ontwerp kiest) | ×1 | ×1,5 | ×2 |
| Offline inhalen (zaken, deals, energie) | 8 uur | 16 uur | 24 uur |
| Celstraf, boetes, borg | gelijk | gelijk | gelijk |
| Snel reizen in de stad (tram, veerpont) | | betaald met spelgeld | gratis |

**Gemak en functies**

| Voordeel | G | V | H |
|---|---|---|---|
| Training in de wachtrij zetten (start vanzelf als de vorige klaar is) | | 1 | 2 |
| Outfits opslaan om snel te wisselen | 1 | 3 | 6 |
| Zaken innen met één knop, deposito automatisch verlengen | | ja | ja |
| Overzicht "waar kwam mijn geld vandaan" per speldag, kansverloop per klus | | ja | ja |
| Melding als energie vol is, cel voorbij, training klaar | ja | ja | ja |
| Naam wijzigen | | | 1× per jaar |

**Boosts** (iedereen kan ze verdienen, leden krijgen er meer)

| Voordeel | G | V | H |
|---|---|---|---|
| Boostkaart: 60 minuten +15% buit, één tegelijk, niet stapelbaar | 1 per week (5 dagen spelen) | plus 2 per week | plus 4 per week |
| Buit en heling in de Pixelstad | | +5% | +10% |
| Straat-XP in de Pixelstad (straatnaam, alleen stad) | | +5% | +10% |

**Uiterlijk en status**

| Voordeel | G | V | H |
|---|---|---|---|
| Kleuren en varianten van kleding (geen hogere bonussen, inv. 05 §6.5) | basis | meer | alle |
| Eigen kledinglijn in de stad (zelfde plafonds per effect) | | | ja |
| Woninginrichting: extra plekken, alleen decoratie | | +2 | +5 |
| Tag bij je naam en in de ranglijst | | VIP | HIGH ROLLER |

**Bewust gelijk voor iedereen** (de lijst die op de site als "Wat je nooit kunt kopen" staat): slaagkans, buit per klus in het
klikspel, XP, celstraf, rente, deposito, beleggen, beslag, aantal vestigingen, casino-uitbetaling, cashback, kisten, geldklem,
gouden dobbelsteen, plafonds van kleding, ranglijstpunten.

### 3.3 Hoeveel sneller mag een lid zijn

Formule die de server ook gebruikt bij de controle "wat kan een stand per verstreken tijd verdienen" (koers 2.5):

```
tempoMax[t]   = 1 / wacht[t]                  // 1,00 / 1,25 / 1,54 voor acties die op wachttijd lopen
dagMax[t]     = dagMax[0]                     // energie vult gelijk aan, dus de daggrens is gelijk
boostDeel[t]  = boostkaarten[t] * 60 min * 0,15 / speeltijdPerWeek
stadVoordeel  = stadGeldPerUur <= klikGeldPerUur * 1.2   // eis aan het stad-ontwerp
```

Bij 10 uur spelen per week is het boostdeel gemiddeld +1,5% (G), +4,5% (V), +7,5% (H). Met de tempo-factor erbij is een
actieve HR-speler hooguit ±1,6× zo snel per gespeeld uur, maar niet verder per dag. Nu is dat ±3× (kans × buit × tempo).

### 3.4 Gegevens en code

Eén tabel voor spel, server en site, vervangt de losse `TIER_*`-constanten en de tekstlijst in `lid-data.js`:

```js
// lid-regels.js (browser én server)
const LID = {
  prijs:   { vip: { m: 5.99, j: 59.90 }, hr: { m: 7.99, j: 79.90 } },
  wacht:   [1, .80, .65],
  tank:    [1, 1.5, 2],
  offline: [8, 16, 24],            // uren
  boost:   [1, 3, 5],              // boostkaarten per week, inclusief de verdiende
  stadBuit:[0, .05, .10],
  stadXp:  [0, .05, .10],
  outfits: [1, 3, 6],
  wachtrij:[0, 1, 2],
  stadGebouwen: { vip: 'basis', hr: 'alles' }
};
const lid = () => SERVER.tier;     // alleen van /api/me, nooit uit S.redeemed of window
```

Server: tabel `abonnementen` (speler, plan vip/hr, periode m/j/los, status, begin, eind, provider-id, opgezegd_op). `tier`
wordt afgeleid: actief abonnement met `eind > nu` (plus 3 dagen coulance bij een mislukte incasso), anders 0. `/stad` en alle
HR-gebouwen worden op de server gecontroleerd. Code `vip` wordt een gewone code zonder lidmaatschap (of verdwijnt).

### 3.5 Regels rond kopen, wisselen en stoppen

- **Opwaarderen VIP naar HR**: direct, je betaalt naar rato het verschil voor de rest van de periode.
- **Afwaarderen**: gaat in na de lopende periode.
- **Opzeggen**: in het spel (Profiel, Lidmaatschap) en op de site met twee klikken; je houdt alles tot de einddatum.
- **Afgelopen**: je verliest niets wat je bezit. Penthouse, jacht en eigen kleding blijven van jou, je kunt er alleen niet
  in tot je terug bent. De inhoud van de penthousekluis gaat bij afloop vanzelf naar je bank. Energie boven de nieuwe tank
  houd je, die vult alleen niet verder aan.
- **Afrekenen**: herroepingsvinkje (direct beginnen = afstand van 14 dagen), bevestiging per e-mail, 18+ of toestemming van
  een ouder. Na een reset van de database loopt het lidmaatschap door.
- **Op de site**: drie kaarten, VIP en HR even groot, HR met kader en de regel "Voor €2 per maand meer". Label "Beste waarde"
  (dat is aantoonbaar waar); "Meest gekozen" alleen als de cijfers dat zeggen. Korte lijst van zes regels per kaart, de volle
  tabel inklapbaar. Geen aftelklokken, geen "nog maar 3 plekken", geen verborgen kosten.

Kaartteksten (voorstel, gewoon Nederlands):
- **Gratis**: "Het hele klikspel en het verhaal. Voor altijd gratis."
- **VIP**: "De Pixelstad erbij, en minder wachten."
- **High roller**: "Alles van VIP. Plus het vliegveld, het jacht, het penthouse en een vierde verhaallijn."
- Onder de kaarten: "Je koopt tijd, gemak en extra stad. Geen betere kansen. Iemand die gratis speelt, kan net zo ver komen."

## 4. Wat eruit kan en wat moet blijven

**Eruit**: `TIER_K` (slaagkans, straatcredit, vluchtzone, ontsnapkans), `TIER_LOOT` in het klikspel, RTP en cashback per lid,
kisten met betere kansen voor leden, verschil in rente, deposito, beleggen en beslag, vestigingen 12 / 15, geldklem en gouden
dobbelsteen als lidvoordeel, "verdenking ×0,35" in het casino, de fallback op code `vip`, de 40-rijentabel als verkoopverhaal,
de prijzen €4,99 / €9,99.

**Blijven**: één bron (`lid-regels.js`) met `lidCheck`, wachttijdkorting (milder), Pixelstad-bonus op buit en heling, HR-tag,
casinolimieten en speeltijd als gemak (alleen als het casino-ontwerp de cashback onder het huisvoordeel houdt), extra plekken
in woningen (alleen decoratie), het idee uit inv. 07 §6.7.

**Erbij**: energietank, offline inhalen, boostkaarten voor iedereen, trainingswachtrij, outfitsets, HR-gebouwen en lijn D,
proefweekend, losse maand zonder verlenging, abonnementen op de server.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Geen slaagkans- en buitbonus in het klikspel.** Advies: schrappen, de lidwaarde komt uit tempo, gemak en de stad.
   Risico als we het niet doen: het eerste wat gratis spelers zeggen is "pay to win"; de ranglijst wordt een lijst van betalers
   en de gratis basis, waar leden vandaan moeten komen, loopt leeg.
2. **Prijs €5,99 / €7,99 per maand, jaar = 10× maand.** Advies: zo, met €4,99 / €6,99 als terugval als de eigenaar per se
   onder €5 wil beginnen. Let op: de BRIEF zegt "bijvoorbeeld 5 euro" extra; €5 verschil maakt HR 80-100% duurder en breekt
   de menukaart. Dit moet de eigenaar bevestigen (vragen.md). Risico: bij €4,99 / €9,99 kiest het merendeel VIP.
3. **De daggrens is gelijk voor iedereen** (zelfde energieaanvulling, grotere tank en langer offline voor leden). Advies:
   dit als vaste regel in het economie-ontwerp opnemen, en eisen dat de stad per uur hooguit 1,2× het klikspel oplevert.
   Risico: zonder daggrens lopen leden elke dag verder uit en moet het economie-ontwerp alles twee keer afstemmen.
4. **High roller krijgt in de stad echte inhoud** (4 gebouwen, lijn D, jet-missies, extra dagklus, voertuigen, crew 2).
   Advies: dit in het stad-ontwerp vastleggen als harde eis vóór de lancering, niet "later". Risico: zonder zichtbaar verschil
   werkt het lokeffect niet en voelt HR als €2 voor een tag.
5. **Eerlijk verkopen en meten.** Advies: abonnementen op de server met einddatum, opzeggen in twee klikken, losse maand,
   proefweekend zonder kaart, en vanaf dag 1 bijhouden: conversie gratis naar betaald, verdeling VIP/HR, opzeggingen per maand.
   Na 8 weken pas eventueel prijzen schuiven, nooit voor lopende leden. Risico: een ACM-klacht of chargebacks, en geen idee of
   de menukaart werkt.
