# Specialist 01-spel/05: beleggen, markt en bank

Specialisme: koersmodellen, aandelen, crypto, vastgoed, grondstoffen, één servermarkt voor iedereen, bank (sparen, deposito,
lenen). Gelezen: BRIEF, 00-koers, inventaris 02, `public/js/market.js`, `public/js/pages/bank.js`. Het concept-ontwerp
`ontwerp/01-spel-economie.md` bestond nog niet toen dit werd geschreven; dit advies is daarom los bruikbaar en noemt
rendementen ook als verhouding, zodat de hoofdontwerper ze met één knop kan schalen.
Parameters zijn nagerekend met een klein rekenscript (5-minuutstappen, 30 dagen, 1.500 paden per product).

## 1. Beste praktijk (met bronnen)

1. **Echte koersen = drift + ruis + terugtrekken + sprongen.** Het standaardmodel voor grondstoffen en energie is een
   Ornstein-Uhlenbeck-proces (terugtrekken naar een gemiddelde) met Poisson-sprongen, in losse stappen gesimuleerd als
   `X_i = αΔt + (1−κΔt)X_{i−1} + σ√Δt·n1 + j·(μJ + σJ·n2)`, met `j` een Bernoulli-trekking met kans λΔt.
   [MathWorks: Simulating electricity prices with mean reversion and jump diffusion](https://www.mathworks.com/help/fininst/simulating-electricity-prices-with-mean-reversion-and-jump-diffusion.html)
2. **Wat koersen "echt" laat voelen** zijn de bekende eigenschappen van rendementen: dikke staarten, clusters van
   onrust (na een schok blijft het een tijd woelig), geen voorspelbaarheid van de richting. Acht van de elf feiten van Cont
   gelden nog steeds op moderne beurzen. [Revisiting Cont's Stylized Facts for Modern Stock Markets (arXiv 2311.07738)](https://arxiv.org/abs/2311.07738v2)
3. **Torn City** (al twintig jaar een tekstmisdaadspel met beurs): koers elke minuut, gemiddeld ±10% per jaar stijging,
   sommige fondsen verdubbelen of crashen; 0,1% kosten bij verkoop, geen handel tussen spelers, handel geblokkeerd in de
   cel of het ziekenhuis, voordelen pas na 7 dagen vasthouden. [Torn wiki: Stock Market](https://wiki.torn.com/wiki/Stock)
4. **Torn-bank**: deposito's van 1 week tot 3 maanden, rente per looptijd beweegt los van elkaar, plafond $2 mld,
   langere looptijd pas na een eerste afgeronde. [Torn wiki: Bank](https://wiki.torn.com/wiki/Bank)
5. **Bitburner**: richting per tik is een verborgen kans ("forecast") die zelf langzaam verschuift; kosten zitten in
   het verschil tussen bied- en laatprijs, niet alleen in een vaste vergoeding. Grote orders duwen de koers.
   [Bitburner docs: Stock Market](https://bitburner.readthedocs.io/en/latest/basicgameplay/stockmarket.html)
6. **Neopets**: kopen pas vanaf koers 15, maximaal 1.000 stukken per dag, vaste kosten per verkoop. Het daglimiet maakt
   de beurs een geduldspel in plaats van een geldkraan. [The Daily Neopets: Stock Market Guide](https://thedailyneopets.com/articles/stock-market-guide)
7. **GTA V (Lester-missies)**: nieuws dat de speler zelf veroorzaakt duwt koersen 50-300%. Omdat richting én tijdstip
   vastliggen, werd het een geldprinter ("hoe maak je 2 miljard"). Les: voorspelbaar nieuws is misbruik.
   [GTABase: Lester's Assassinations Guide](https://www.gtabase.com/grand-theft-auto-v/side-missions/gta-5-lester-s-assassinations-guide-how-to-make-2-billion-with-stock-market)
8. **Kranen en putjes**: geld komt binnen via spelen, moet eruit via kosten die meeschalen; handelskosten zijn een
   langzame put, handel zonder heffing verplaatst alleen geld. Rente en "geld bijgeven" zijn inflatoir.
   [Raph Koster: AGC MMO economies](https://www.raphkoster.com/?p=680) ·
   [Game Developer: Managing Virtual Economies, Inflation Domination](https://www.gamedeveloper.com/business/managing-virtual-economies-inflation-domination)
9. **Habbo** houdt het gemiddelde geld per speler vlak met een eigen prijsindex en zet een heffing op elke verkoop;
   een officiële markt met koersgeschiedenis geeft vertrouwen. [GDC10 notes: The Evolution of Habbo Hotel's Virtual Economy](https://medium.com/ada-chen-rekhi/gdc10-notes-the-evolution-of-habbo-hotels-virtual-economy-2f2490ec83f8)
10. **Neopets-economie**: één dupeerfout en verborgen aanbod gooiden prijzen jaren uit balans; uitbuitingen niet
    terugdraaien schaadt vertrouwen langer dan de fout zelf. [Alex Irpan: Stories from the Neopets Economy](https://gwern.net/docs/www/www.alexirpan.com/f8ddd22e69d0e0fefd940bea0c6f60fe6eb5a6a2.html)

Samengevat voor dit spel: koersen live maken op de server met echt toeval, nooit vooraf vastleggen; een kleine positieve
drift zodat geduld loont, maar met echte kans op verlies; sprongen altijd met een nieuwsbericht erbij; spelers duwen de
koers niet; kosten via spread; plafonds per rang; rente die nooit hoger is dan wat risico verwacht oplevert.

## 2. Toets van wat er nu is

| Onderdeel | Oordeel | Waar |
|---|---|---|
| Eén koers voor alle spelers, met geschiedenis vanaf 1-1-2026 | goed idee, verkeerd uitgevoerd | market.js:9 |
| Koers is een vaste functie van de tijd met vaste seed: toekomst uit te rekenen in de console | fout, moet weg | market.js:9-33, :75 |
| Geen drift: koers blijft rond de basis, rendement komt alleen uit uitkering die je **stukken** laat groeien | fout: geen "stijgen", en groei omzeilt het plafond | market.js:22-26, bank.js:59 |
| OnderCoin ×108 per maand door staking | fout, geldkraan | market.js:26 |
| Memecoin zakt 4 minuten voor de crash al naar 15% (gratis waarschuwing) en de crashtijd staat in `c.end` | fout | market.js:64-65 |
| Naam verraadt meme of echt in 75-85% | zwak | market.js:51 |
| "Echte" coins vlak met 2,4% kosten: nutteloos | zwak | market.js:58 |
| Kans op verlies per fonds tonen (`FUND_RISK`) | goed, houden en uit de echte koersen laten rekenen | bank.js:46 |
| Kosten per kant en korting door Handel | goed principe | bank.js:29 |
| Spaarrente per minuut, geen plafond | fout: geld in en uit, en eindeloze groei | bank.js:5, :58 |
| Deposito 0,67-1,1% per uur risicoloos, plafond €250k × 2^rang (€131 mrd) | grootste lek van het spel | bank.js:11-17 |
| 12 uur heet "meeste rente" maar geeft per uur het minst | fout | bank.js:15 |
| Rente hoger voor VIP/HR (×1,2 / ×1,5) | botst met koers 3.5 (voordeel = tempo en gemak) | bank.js:8 |
| Drie soorten vastgoed met totaal ander rendement | onlogisch | inventaris 02 §3 |
| Lenen ontbreekt | gat | inventaris 02 §6.3 |
| Nieuws bestaat (`news()`) maar doet niets | kans | main.js:5-9 |

## 3. Aanbevelingen

### 3.1 Koersmodel (server, `server/markt.js`)

Elk product heeft een verborgen staat `{f, d, v, regime}` en een openbare prijs `P = P0 · e^(f+d)`.
- `f` = log van de **waarde** (lange termijn): drift plus ruis plus blijvende sprongen plus marktfactor.
- `d` = **afwijking** (korte termijn): trekt terug naar 0 met halfwaardetijd `hl`; tijdelijke sprongen landen hier.
- `v` = **onrust**: 1 in rust, +1 bij elke sprong, zakt terug met halfwaardetijd 0,5 dag. Geeft clusters van beweging.
- Crypto heeft daarnaast een `regime` (rustig, stier, beer) dat willekeurig wisselt.

```js
// per markttik, dt = 1/1440 dag (elke minuut); ε, εm uit crypto.randomBytes, nooit uit een seed
const em = gauss() * SM * Math.sqrt(dt);                    // marktfactor, SM = 0,012 per √dag, voor alle producten gelijk
let jf = 0, jd = 0;
if (kans(p.lam * dt)) {                                      // sprong = nieuws
  const j = gauss() * p.js - p.js * p.js / 2;                 // gecompenseerd: gemiddeld geen effect op de verwachte prijs
  if (kans(0.6)) jf = j; else jd = j;                         // 60% blijvend (feit), 40% tijdelijk (gerucht, trekt terug)
  s.v += 1; nieuws(p, j, jf ? 'feit' : 'gerucht');
}
s.v = 1 + (s.v - 1) * Math.exp(-dt * LN2 / 0.5);
const [mu, sf] = p.crypto ? REGIME[s.regime] : [p.mu, p.sf];
s.f += (mu - (sf*sf + (p.b*SM)**2) / 2) * dt + sf * s.v * Math.sqrt(dt) * gauss() + p.b * em + jf;
s.d  = s.d * Math.exp(-dt * LN2 / p.hl) + p.sd * s.v * Math.sqrt(dt) * gauss() + jd;
s.d  = clamp(s.d, -0.7, 0.7);                                 // vangrail tegen absurde uitschieters
prijs = p.P0 * Math.exp(s.f + s.d);
```

Regels eromheen: wisselen van regime per tik met kans `rate·dt` (rustig→stier 0,15/dag, rustig→beer 0,15/dag,
stier/beer→rustig 0,35/dag). Is een prijs 10× de startprijs, dan een **splitsing** 10:1 (stukken ×10, prijs ÷10), met bericht.
Gaat de server plat, dan worden gemiste tikken bij de start ingehaald zonder dat er gehandeld kon worden.

### 3.2 Producten met parameters (per echte dag; uitkomst uit het rekenscript)

`mu` = verwachte groei per dag, `sf`/`sd` = schommeling per √dag, `hl` = halfwaardetijd terugtrekken (dagen),
`lam` = nieuwssprongen per dag, `js` = grootte sprong, `b` = gevoeligheid voor de hele markt.

| Product | Soort | mu | sf | sd | hl | lam | js | b | Spread | Uitkering/dag | Gem. 30 d | Kans verlies 1 d / 7 d / 30 d | 5%-slechtst / 95%-best na 30 d |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Staatsobligaties (NL-OBL) | rente | 0,2% | 0,6% | 0,6% | 2 | 0,1 | 1,5% | 0,1 | 0,2% | 0,2% coupon | +6% | 31 / 21 / 8% | −1% / +14% |
| Onderwereld 25 (OW25) | indexfonds | 0,6% | 3% | 1,5% | 1,5 | 0,2 | 4% | 1,0 | 0,4% | 0,1% | +21% | 41 / 33 / 21% | −15% / +68% |
| Haven Rotterdam (HAVN) | aandeel | 0,8% | 4,5% | 3% | 1 | 0,4 | 7% | 1,1 | 0,6% | 0,15% | +31% | 42 / 36 / 30% | −34% / +128% |
| Domstad Farma (DMST) | aandeel | 0,8% | 3% | 2% | 1 | 0,25 | 15% | 0,5 | 0,6% | 0,1% | +26% | 40 / 38 / 32% | −38% / +117% |
| Grachtenbank (GRBK) | aandeel | 0,7% | 3,5% | 2% | 1 | 0,3 | 8% | 1,2 | 0,6% | 0,2% | als HAVN | | |
| Nachtwacht Beveiliging (NWB) | aandeel | 0,7% | 3,5% | 2,5% | 1 | 0,3 | 8% | 0,6 | 0,6% | 0,1% | als DMST | | |
| Vastgoed Rotterdam / Utrecht / Amsterdam | index per stadsdeel | 0,4% | 2% | 1% | 5 | 0,05 | 5% | 0,4 | 1% (fonds), 4% (pand) | 0,4% huur | +12% | 27 / 27 / 18% | −10% / +37% |
| Goud | grondstof | 0,2% | 2% | 1,5% | 2 | 0,15 | 4% | −0,3 | 0,4% | geen | +6% | 43 / 42 / 35% | −17% / +33% |
| Noordzee-olie | grondstof | 0,2% | 2% | 5% | 1 | 0,3 | 10% | 0,3 | 0,6% | geen | +6% | 43 / 46 / 45% | −37% / +59% |
| Koper | grondstof | als olie, `js` 6% | | | | | | | 0,6% | geen | | | |
| OnderCoin (ODC) | crypto | regime: 1% / 8% / −7%, σ 6% / 10% / 10% | | 5% | 0,5 | 0,5 | 15% | 0,6 | 1% | geen | +68% (mediaan ±0) | 44 / 50 / 47% | −80% / +444% |
| Tulpix (TLPX) | crypto | als ODC, sprongen 20% | | | | | | | 1,2% | geen | | | |

Wat dit geeft: obligaties zijn bijna veilig, het indexfonds verliest in één op de vijf maanden, losse aandelen in één
op de drie, crypto is een muntworp met een lange staart naar boven. Goud daalt als de markt daalt niet mee (b < 0) en
is dus een schuilplek; olie schiet heen en weer rond een vaste waarde: handelen, niet vasthouden.
Uitkeringen gaan **als geld naar de spaarrekening**, niet als extra stukken (dan telt het plafond weer).
Vastgoed: de drie stadsdelen zijn ook de prijsindex voor woningen en beleggingspanden (één vastgoedverhaal: pand =
index van zijn stadsdeel × basisprijs, huur 0,5% en onderhoud 0,1% per dag, 4% kosten bij kopen en verkopen).
Koppeling met het spel: koper volgt de buit van koperdiefstal, olie de prijs van brandstof, vastgoed de huur.

**Memecoins** (elke 4 uur één, alleen VIP en HR of voor iedereen, zie beslispunt 5): bij lancering trekt de server een
verborgen lot. 60% scam: log-groei 0,20 per uur, σ 0,25 per √uur, kans op instorten per uur `0,15 + 0,08·ln(P/P0)`,
bij instorten ×0,02 tot ×0,10 in één tik, geen voorteken. 40% echt: na 48 uur overgezet naar een gewone crypto met
`mu` 0,5%/dag. Verwachte waarde van een uur vasthouden ≈ −2%: een lot, geen belegging. Inleg per coin maximaal 2% van
je beleggingsplafond. Naam zegt niets over het lot (één gedeelde namenlijst).

### 3.3 Nieuws

Elke sprong krijgt meteen een bericht met product, richting en grootte in woorden, nooit vooraf: "Douane vindt
lading in container op de Maasvlakte" (HAVN, groot, omlaag). Daarnaast **geruchten**: bericht nu, uitslag over 1-3
speldagen, 60% blijkt waar; het gerucht zelf duwt de koers met een derde van de sprong. Wie het nieuws leest, kan
een beetje voordeel halen door na een tijdelijke dip te kopen; dat is bedoeld en begrensd door spread en plafond.
Marktbreed nieuws (0,1 per dag, sprong 5% op de marktfactor): "Grote politie-actie in de drie steden".
Teksten in een tabel `markt_nieuws_tekst` per product × richting × grootte, minimaal 6 per vak, door de eindredacteur.

### 3.4 Bank

Rentes per **echte dag**, uitgekeerd per speldag (4 uur) over het **laagste saldo** in die speldag (geen in-en-uit).
Alle bankrentes bewegen met één **beleidsrente** `R` (OU rond 1,0, tussen 0,6 en 1,4, halfwaardetijd 7 dagen, te zien
als grafiek). Stijgt `R`, dan zakt de obligatiekoers (`d -= 2 · ΔR` per tik): zo hangt alles samen.

| Product | Rente (× R) | Voorwaarden |
|---|---|---|
| Spaarrekening | 0,25%/dag | tot het spaarplafond (= beleggingsplafond); daarboven 0% |
| Deposito 4 uur | 0,30%/dag | rente vast bij openen; plekken 2 / 4 / 6 (gratis / VIP / HR) |
| Deposito 24 uur | 0,40%/dag | eerder opzeggen: geen rente en 1% boete |
| Deposito 3 dagen | 0,50%/dag | ontgrendeld na één afgerond deposito van 24 uur |
| Deposito 7 dagen | 0,60%/dag | totaal aan deposito's ≤ beleggingsplafond |
| Startlening | 0,8%/dag | vanaf rang 2 en 24 uur oud account, max 5× je eerste zaakprijs, zonder onderpand, 7 dagen |
| Krediet met onderpand | 0,8%/dag | tot 50% van je zaken + 70% van je panden + 40% van je beleggingen |
| Woekeraar (Ome Kees' neef) | 3%/dag, zwart | geen onderpand, max rang × €5.000; achterstand = knokploeg (ziekenhuis, hitte) |

Regels voor lenen: de leenrente ligt **altijd boven** de verwachte groei van het indexfonds (±0,7%) en de hoogste depositorente
(0,6%), zodat lenen om te beleggen gemiddeld niets oplevert; lenen voor een zaak loont wel (die verdient meer).
Met openstaande schuld geen nieuw deposito. Schuld ≥ 85% van de kredietruimte (bijvoorbeeld na een koersdaling):
melding, één speldag om aan te vullen, daarna gedwongen verkoop van beleggingen tegen de geldende koers, dan beslag op
panden. Schuld blijft bij arrestatie. Rente wordt per speldag bijgeschreven.

**Beleggingsplafond** per rang: `€25.000 × 1,6^rangindex` (rang 0 €25k, rang 10 €2,7 mln, rang 19 €190 mln), gemeten
op kostprijs. Geen ×2 per rang meer.

### 3.5 Misbruik voorkomen

1. **Echt toeval, alleen verleden**: `crypto.randomBytes`, geen seed, toekomstige tikken bestaan nergens. De browser
   krijgt prijzen en nieuws tot nu. Verborgen staat (`f`, `d`, regime, lot van een memecoin) gaat nooit over de lijn.
2. **Eén tikker**: de markt draait in één proces onder `GET_LOCK('markt')`; tik en orders gaan door dezelfde rij,
   dus een order ziet nooit een prijs die anderen nog niet zien.
3. **Orders op de server**: `POST /api/markt/order {product, kant, bedrag, prijsGezien, sleutel}`. Prijs = huidige
   tik ± halve spread; wijkt die meer dan 1% af van `prijsGezien`, dan "koers veranderd, nog eens?". `sleutel` maakt
   een dubbelklik onschadelijk. Hooguit 1 order per 2 seconden. Geld in centen (BIGINT), stukken DECIMAL(24,8).
4. **Spelers duwen de koers niet**: geen marktimpact, geen handel tussen spelers. Dan kunnen families of tweede
   accounts niet pompen en kan er geen geld tussen accounts lekken (Torn doet hetzelfde).
5. **Kosten via spread** (0,2-1,2%) plus de bestaande Handel-korting op alleen de vergoeding: rondjes op ruis kosten geld.
6. **Geen voorspelbaar nieuws**: geen missie die een koers zeker laat stijgen (GTA-les). Missies mogen hooguit nieuws
   *uitlokken* met onbekende uitkomst.
7. **Tijd van de server** voor rente, deposito's, leningen en uitkeringen; uitbetalen gebeurt in een servertaak per
   speldag, niet in de browser. Handel geblokkeerd in de cel en het ziekenhuis (Torn).
8. **Plafonds** op kostprijs, deposito's, spaarrente en memecoin-inleg; uitkering als geld, nooit als stukken.
9. **Grootboek**: elke order, rente, boete en beslag als regel in `ledger` met saldo na; de bestaande sprongmelding
   wordt een harde controle tegen het grootboek.

### 3.6 Database (nieuw schema)

`markt_product(id, soort, naam, params JSON)`, `markt_staat(product, f, d, v, regime, prijs, t)` (geheim),
`markt_koers(product, t, prijs)` (1 minuut 48 uur, 15 minuten 30 dagen, per speldag altijd), `markt_nieuws(id, t, product,
kop, grootte)`, `positie(speler, product, stuks, kostprijs)`, `deposito`, `lening`, `ledger`.

### 3.7 Scherm (voor UI-specialist)

Eén **Beleggen**-pagina met lijst (koers, dag%, sparkline), detail met grafiek 1 uur / 1 dag / 7 dagen / 30 dagen,
nieuws erbij, en per product de regel "Kans op verlies na een week: ongeveer 1 op 3" uit het model. Portefeuille met
waarde, winst en uitkering per dag. VIP/HR: koersalarm en stop-verlies (uitgevoerd bij de eerstvolgende tik tegen die
koers, zonder garantie bij een sprong).

## 4. Wat eruit kan en wat moet blijven

Eruit: de vaste-seed-koers (`market.js` geheel), staking/uitkering in stukken, het voorteken voor een crash, `c.end` in
de browser, de 2^rang-depositoladder, spaarrente per minuut, hogere rente per lidmaatschap, het aparte Vastgoedfonds
Zuidas naast beleggingspanden, de "echte" vlakke coins als apart product.
Blijven: één markt voor iedereen met lange geschiedenis, OnderCoin en de memecoins als herkenbare spanning, kosten
per kant met Handel-korting, de kans-op-verlies-regel, de pinautomaat, depositoplekken per lidmaatschap.

## 5. Vijf beslispunten

1. **Markt live op de server met echt toeval** (geen seed, één tik per minuut, alleen verleden naar de browser).
   Advies: ja. Risico als niet: één speler rekent de toekomst uit en deelt een tabel; alle andere misbruikregels zijn dan zinloos.
2. **Spelers beïnvloeden koersen niet.** Advies: geen marktimpact en geen handel tussen spelers; later hooguit een
   kleine, gemiddelde invloed van alle misdaad samen op Nachtwacht (±0,3% per speldag). Risico als niet: pompen met
   tweede accounts en geld doorschuiven tussen accounts.
3. **Rendementsladder**: sparen 0,25 < deposito 0,3-0,6 < obligatie ±0,4 < vastgoed ±0,8 < index ±0,7 < aandeel ±1,0 <
   crypto ±1,8% per dag (gemiddeld, met mediaan ±0 bij crypto), en alles onder het rendement van zaken. Advies: zo, met één
   knop `MARKT_K` die alle `mu` en rentes schaalt als de hoofdontwerper het tempo van het spel bepaalt. Risico als niet:
   risicoloos geld blijft de beste keuze (nu: deposito's 19,6% per dag) en "investeringen die stijgen en dalen" doet niemand.
4. **Lenen erbij** (startlening, krediet met onderpand, woekeraar), met leenrente boven het verwachte beleggingsrendement
   en gedwongen verkoop. Advies: ja. Risico als niet: beginners missen een versnelling en rijke spelers een echt risico;
   risico als wel maar rente te laag: oneindig lenen en beleggen.
5. **Lidmaatschap bij de bank**: geen hogere rente of beter rendement, wel meer depositoplekken, koersalarmen,
   stop-verlies, langere grafieken en memecoins. Advies: zo (past bij koers 3.5). Risico als niet: betalen voor rendement
   voelt als kopen van winst en maakt het plafond per rang zinloos.
