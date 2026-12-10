# Specialist 03-ui/08: dichte schermen op een telefoon

Bank, beurs, crypto, bezit, ranglijst en de lijst met 60 klussen. Gelezen: BRIEF, 00-koers, inventaris 01 en 02,
ontwerp 01 (§8-10, §14), specialist 01-spel/05 (§3.7 scherm), proto `bank.html`, `misdaden.html`, `componenten.css`,
`schermen.css` en de shots in `proto/shots`. `03-ui-ux.md` bestaat nog niet. De shots in `/tmp/claude-0/tour/shots`
tonen op elke pagina alleen het venster "Kies je startoutfit": de huidige schermen zijn daar niet te zien, dus de toets
van de huidige code komt uit `pages/bank.js`, `ranglijst.js` en inventaris 01 §6.

## 1. Beste praktijk

1. **Ontwerp de tabel eerst breed, schrap dan voor de telefoon.** Kolomkoppen blijven staan bij lange lijsten, de
   eerste kolom staat vast bij zijwaarts scrollen, een afgesneden kolom laat zien dat er meer is, en de speler kiest zelf
   wat hij ziet. Telefoon kantelen is geen oplossing. [NN/g: Mobile Tables](https://www.nngroup.com/articles/mobile-tables/),
   [NN/g: Big Tables on Small Screens](https://www.nngroup.com/videos/big-tables-small-screens/)
2. **Op 390 px is een tabel meestal een lijst met twee regels per rij**: naam en hoofdgetal boven, details klein eronder.
   Echte tabellen alleen voor vergelijken (getallen, weinig tekst). [UXmatters: Designing Mobile Tables](https://www.uxmatters.com/mt/archives/2020/07/designing-mobile-tables.php),
   [uxdesign.cc: How to design data tables for phones](https://uxdesign.cc/how-to-design-data-tables-for-phones-7ed6b04da10)
3. **Tabel blijft een `<table>`** met `scope`, `aria-sort` op de gesorteerde kop en een knop in de kop om te sorteren;
   stapelen op smalle schermen mag de semantiek niet slopen. [Smashing: Accessible Front-End Patterns For Responsive Tables](https://smashingmagazine.com/2022/12/accessible-front-end-patterns-responsive-tables-part1)
4. **Sparklines**: woordgrote grafiek zonder assen, naast het getal, één schaal per lijn, alleen het eindpunt gemarkeerd.
   [Tufte: Sparkline theory and practice](https://www.edwardtufte.com/notebook/sparkline-theory-and-practice-edward-tufte/)
5. **Koersgrafiek op de telefoon = vinger slepen**: een verticale lijn en een stip volgen de vinger, het grote getal
   bovenaan toont de koers en tijd onder de vinger, loslaten zet het terug. Zo werkt Robinhood en de Coinbase-Scrubber.
   [Robinhood: Using charts](https://robinhood.com/support/articles/360001325643/using-charts),
   [Coinbase Design System: Scrubber](https://cds.coinbase.com/components/charts/Scrubber/)
6. **SVG voor weinig punten, canvas voor veel**: tot een paar honderd punten is één SVG-`path` goedkoop; per punt een
   element is duur. Boven ±1.000 punten of bij animatie per frame: canvas. Altijd terugbrengen naar ±1 punt per 2 px.
   [ApexCharts: SVG vs Canvas for Charts](https://apexcharts.com/blog/svg-vs-canvas-charts), [Chart.js: Performance](https://chartjs.org/docs/latest/general/performance.html),
   [AG Grid: Optimising HTML5 Canvas Rendering](https://www.ag-grid.com/blog/optimising-html5-canvas-rendering-best-practices-and-techniques/)
7. **Uitdunnen met LTTB** (Largest-Triangle-Three-Buckets) houdt pieken en dalen die min/max-om-de-n weggooit.
   [Steinarsson, LTTB (lttb-py)](https://github.com/devoxi/lttb-py), [arXiv: Data Point Selection for Line Chart Visualization](https://arxiv.org/pdf/2304.00900)
8. **Lange lijsten**: niet virtualiseren onder ±300 rijen; `content-visibility:auto` met `contain-intrinsic-size` laat de
   browser rijen buiten beeld overslaan. [web.dev: content-visibility](https://web.dev/articles/content-visibility)
9. **Bevestigen alleen bij gevolgen die je niet terugdraait**, met het precieze bedrag in de vraag en de knop; te vaak
   bevestigen leert spelers blind tikken. [NN/g: Confirmation Dialogs](https://www.nngroup.com/articles/confirmation-dialog/),
   [Matuschak: Prefer undo to confirmation](https://notes.andymatuschak.org/zXH4ASvHNz488hCNgrBjQJK)
10. **Sorteren en filteren**: sorteren in de kolomkop (pijl laat de richting zien), filteren als chips boven de lijst,
    het aantal resultaten zichtbaar. [Material: Data tables](https://m1.material.io/components/data-tables.html)

## 2. Toets

**Goed**
- Proto bank: één totaal met verdeelbalk, vier grote actieknoppen, "Wat levert € 10.000 op?" als vergelijking (lost
  inventaris 02 §5 op), bewegingen met link naar Geldstromen, storten als blad met snelbedragen en het bedrag in de knop.
- Grafiek in proto: één `path`, `vector-effect:non-scaling-stroke`, `role="img"` met een `aria-label` die het verloop
  vertelt. `componenten.css:23` zet `tabular-nums` op tellers en `.tabel .r`; `.tabel--stapel` bestaat al.
- `misdaden.html`: groepen per soort, filter "Kan nu / Beste kans / Alles", kans rechts als hoofdgetal. Goede basis.

**Fout of zwak**
1. Proto loopt achter op ontwerp 01: "speldag" (bestaat niet meer, §1), deposito "2, 12 of 48 uur" (wordt 1/3/7/14
   dagen, §9.2), rente "per uur" (ontwerp rekent per dag), vier fondsen als tabs (worden 8 aandelen, OnderCoin en
   memecoins, §9.5-9.6). Tabs schalen niet naar 10+ producten.
2. Proto heeft een knop **Opnemen**, terwijl ontwerp 01 §9.1 zegt dat opnemen naar contant niet kan. Weghalen of
   hernoemen naar "Overmaken" (alleen naar spaar of deposito).
3. Grafiek zonder enige as: geen hoog/laag, geen tijdstip, de verticale lijn heeft geen uitleg. Geen slepen.
4. `tabular-nums` ontbreekt op `.stat__getal` en `.rij__meta`: een tikkend saldo of aftelklok verspringt in breedte.
5. Huidige code (`bank.js:138-149`) bouwt sparkline en grafiek als string en laat `setHTML` elke seconde de hele
   pagina vergelijken en vervangen, plus `fitText` met layoutmetingen (inventaris 01 §6). Dat is de hapering.
6. `ranglijst.js:8` rendert de hele lijst; echte spelers en NPC's door elkaar, geen "jouw plek" bij lange lijsten.
7. Snelbedragen in proto zijn vast (€ 1.000 / € 5.000): bij Peetvader (I = € 1,1 mln per dag) zinloos.

## 3. Aanbevelingen

### 3.1 Raster en maten

| | 390 px | 1440 px |
|---|---|---|
| Inhoudsbreedte | 358 (16 px rand) | max 1120 naast zijbalk 240 |
| Rijhoogte lijst | 56 (één regel 48) | 48 |
| Getallen | 15 px, `tabular-nums`, rechts uitgelijnd | 14 px |
| Kolommen naast naam | max 2 (hoofdgetal + verandering) | 5-7 |
| Grafiek detail | 358 × 180 | 720 × 280 |
| Sparkline | 56 × 20 | 96 × 24 |

Bedragen: tot 7 tekens voluit (`€ 912.400`), daarboven kort in lijsten (`€ 1,24 mln`, `€ 3,9 mld`) met het volle bedrag
in `title` en in het detail. Procenten altijd met teken en één decimaal (`+2,4%`), kleur plus pijl (nooit kleur alleen).

### 3.2 Schermen

**A. Bank (Geld → Bank)**
```
390                                   1440
┌──────────────────────────┐          ┌───────────────────────────┬──────────────────┐
│Bank: € 92.449   +€92/dag │          │Bank € 92.449 ▇▇▇▇▇▅▅▃     │[Overmaken][Vast- │
│▇▇▇▇▇▇▇▅▅▅▃ spaar|dep|beurs│          │spaar 60k dep 20k beurs 12k│ zetten][Lenen]   │
│[Overmaken][Vastzetten][Lenen]       ├───────────────────────────┼──────────────────┤
│Deposito's 1/2            │          │Deposito's (tabel)         │Wat levert €10k   │
│ € 20.000 · 7 d  nog 3d 4u│          │bedrag|looptijd|rente|klaar│per dag op?       │
│ + Nieuw deposito        >│          │Lening (als die er is)     │Laatste bewegingen│
│Lening  € 0  ruimte 80k  >│          │                           │                  │
│Wat levert € 10.000 op?   │          └───────────────────────────┴──────────────────┘
│Laatste 5 bewegingen  Alle│
└──────────────────────────┘
```
Vergelijktabel per **dag**, met kolommen Waar · Per dag · Risico (chip met woord). Leningregel toont schuld, rente per
dag en vervaldatum; boven 85% kredietruimte rood met tekst "Bank verkoopt onderpand op 14 dec".

**B. Bedrag-blad (storten, vastzetten, lenen, kopen, verkopen: één component `bedragBlad`)**
```
390 (onderblad, 70% hoog)             1440 (venster 440 breed, midden)
┌──────────────────────────┐
│Vastzetten 7 dagen     ✕  │          zelfde inhoud
│€ [ 25.000            ]   │          Enter = bevestig, Esc = sluit,
│[25%][50%][75%][Max 61k]  │          ↑/↓ = +/− één stap van de snelknoppen
│Je krijgt € 26.000 op 17 dec          
│Bronheffing € 200 · Kosten € 0        
│[Annuleren][Zet € 25.000 vast]        
└──────────────────────────┘
```
- Invoer `inputmode="decimal"`, punten verschijnen tijdens het typen, `k`, `m` en `mln` worden begrepen (`2,5m`).
- Snelknoppen relatief: 25 / 50 / 75% / **Max** (het echte maximum: min(saldo, plafond, ruimte), met het getal erin).
  Bij lenen: Max ruimte en "precies genoeg voor <doel>" als de speler van een aankoop komt.
- Onder het veld altijd de uitkomst in euro's (wat je krijgt, kosten, wanneer). Fout direct onder het veld, knop uit.
- De knoptekst bevat werkwoord en bedrag. Dubbeltik onschadelijk: `sleutel` per blad (01-spel/05 §3.5).

**C. Bevestigen bij grote bedragen.** Een tweede stap alleen als één van deze geldt:

| Regel | Voorbeeld |
|---|---|
| bedrag ≥ 50% van de bron én ≥ 0,5 × I(r) | half je bank in een memecoin |
| kosten of verlies zijn niet terug te draaien ≥ 0,1 × I(r) | deposito eerder stoppen (−1%), pand verkopen (1% notaris) |
| hoog risico | memecoin, woekeraar, lening die onderpand raakt |

De tweede stap is géén nieuw venster: het blad schuift naar een samenvatting ("Je verkoopt 84 GVF voor ongeveer
€ 12.380. Kosten € 62.") met knop "Ja, verkoop voor € 12.380" en "Terug". Bij markorders: wijkt de koers bij uitvoeren
meer dan 1% af, dan "De koers is veranderd, nu € 12.210. Toch verkopen?". Geen bevestiging bij storten of kleine bedragen.

**D. Beurs (Geld → Beurs): lijst**
```
390                                   1440
┌──────────────────────────┐          ┌─────────────────────────────────────────────────┐
│Portefeuille € 48.210     │          │Portefeuille € 48.210  +€ 1.920 (+4,1%)  plafond │
│+€ 1.920 (+4,1%)  ▁▂▃▅▆   │          ├─────┬───────────────┬────────┬──────┬──────┬────┤
│[Alles][Mijn][Aandelen][Crypto]      │Code │Naam           │Koers ↕ │Dag ↕ │7 d   │Jij │
│Sorteer: Dag% ▾           │          │GVF  │Gracht Vastgoed│  48,20 │+1,2% │▁▃▅▆ │84  │
│GVF Gracht Vastgoed  48,20│          │MHO  │Maashaven Over.│  12,07 │−3,4% │▆▅▃▂ │ –  │
│▁▃▅▆ 84 stuks      +1,2% ▲│          │ ...                                             │
│MHO Maashaven       12,07 │          │Memecoins (eigen blok, met tijd sinds start)     │
│▆▅▃▂ –             −3,4% ▼│          └─────────────────────────────────────────────────┘
└──────────────────────────┘
```
Rij op 390: regel 1 code + naam (afgekapt met …) en koers; regel 2 sparkline 24 uur, bezit en dag%. Sorteren via één
keuzeknop (Naam, Dag%, Waarde van mijn bezit, Risico), richting onthouden. Op 1440 sorteren door op de kop te tikken.
Memecoins altijd in een eigen blok onder de aandelen met het label "gokken" en de leeftijd ("4 u oud").

**E. Product-detail met koersgrafiek**
```
390                                   1440 (rechts naast de lijst, lijst blijft staan)
┌──────────────────────────┐          ┌──────────────────────┬─────────────────────────┐
│< GVF Gracht Vastgoed     │          │ lijst (D)            │GVF € 48,20 +1,2%        │
│€ 48,20   +€ 0,57 (+1,2%) │          │                      │[1u][1d][7d][30d]        │
│vandaag 14:35  (sleep →)  │          │                      │grafiek 720×280 met as   │
│ 49,10 ┤    ╱╲      ╱‾    │          │                      │Nieuws · Kans op verlies │
│       │╱‾‾  ╲__╱‾‾       │          │                      │Jij: 84 · € 4.049 · +€61 │
│ 46,80 ┤ 05:00     14:35  │          │                      │[Kopen][Verkopen]        │
│[1u][1d][7d][30d]         │          └──────────────────────┴─────────────────────────┘
│Nieuws 12:40 Lading ...   │
│Kans op verlies na 1 week: ongeveer 1 op 3
│Jij: 84 stuks · € 4.049 · +€ 61
│[Kopen]        [Verkopen] │  ← vast aan de onderkant, boven de tabbalk
└──────────────────────────┘
```
Nieuwsmomenten als kleine ruit op de lijn; tik erop opent de kop. Aankoopkoers als stippellijn met label "jouw prijs".

**F. Bezit (Geld → Bezit)**: drie secties met elk een kop "aantal / max" en één groepsactie.
```
390                                   1440 (drie kolommen naast elkaar, zelfde rijen)
Zaken 4/6         [Kas ophalen € 8.120]
 Snackbar  lvl 2  € 6.800/dag  kas ▇▇▅ 70%   >
 ⚠ Inspectie: kies voor 18:00               >   (zaakgebeurtenis bovenaan, niet onderaan)
Panden 2/3   waarde € 530.000  netto € 2.960/dag
 Studio Lombok  € 183.400  +1,9% ▁▂▃▅   >
Auto's 5/8  waarde € 64.000   Sorteer: waarde ▾
 Golf GTI · Middenklasse  € 14.200  staat 88%  >
```
Detail van een zaak, pand of auto is een blad (390) of rechterkolom (1440) met dezelfde opbouw als E.

**G. Klussen (60, 3 per rang)**
```
390                                   1440
[Kan nu 9][Alles][Straat][Kraak]...   lijst links 520 px, gekozen klus rechts (bestaat al: .klus-indeling)
Sorteer: Rang ▾ (Kans, Buit per energie, Wachttijd)
── Rang 4 · Gangster ───────────
 Autoradio's slopen  62%  € 80-140 · 8⚡   
 Neppe tassen        48%  nog 1:40        
── Rang 5 · Ritselaar (op slot) ──
 3 klussen, vanaf 240 XP          
```
- Standaard "Kan nu": alleen vrijgespeeld, genoeg energie, niet op wacht. Teller in de chip.
- "Alles" toont rangen boven je als één ingeklapte groep per rang (niet 3 grijze rijen per rang × 15 rangen).
- Rangen ver onder je (≥ 5) zitten ingeklapt in "Oudere klussen (12)". De lijst is dan ±15 tot 30 rijen.
- Filter- en sorteerkeuze per speler onthouden in `localStorage` (alleen weergave).

**H. Ranglijst**
```
390                                   1440
[Vermogen][Rang][Deze week]           tabel: # | Speler | Rang | Familie | Waarde | 7 d
 1  Lola V.    Peetvader  € 3,9 mld   pagina's van 50, zoekveld op naam
 2  ...                               jouw rij vast onderaan het venster als je buiten beeld bent
 …
 ┄┄ jij: #412  Kees de Mol  € 92.449 ┄┄  (plakt onderaan)
```
Server levert top 50 per pagina plus `{jouwPlek, rondJou: ±2}`. Knop "Naar mij" springt. Geen NPC's tussen echte
spelers (ontwerp 01 §15 haalt `S.npcs` weg).

**I. Geldstromen**: drie getallen bovenaan (vandaag in, uit, vermogen), dan per dag gegroepeerde regels, filter-chips
per soort (Klussen, Zaken, Bank, Beurs, Casino, Witwassen, Belasting). Op 1440 een tabel met datum, soort, omschrijving,
rekening, bedrag, saldo na; op 390 `.tabel--stapel`. Laden per 50 regels met "Meer laden" (geen oneindig scrollen).

### 3.3 Regels voor grafieken (één module `kern/grafiek.js`, ±250 regels, geen bibliotheek)

1. **SVG** voor alles in het klikspel: detailgrafiek ≤ 400 punten, sparklines ≤ 48 punten. Canvas alleen als een
   grafiek per frame beweegt (casino-crashgrafiek); die regel hoort bij het minigame-raamwerk.
2. **Uitdunnen**: `max = ceil(breedtePx / 2)`; meer punten → LTTB. 7 d met 15-minuutkoersen = 672 → 179 op 390 px.
3. **Opbouw**: één `<svg viewBox="0 0 W H">` met vaste pixelmaat (W = gemeten breedte, één keer bij openen en bij
   `ResizeObserver`), geen `preserveAspectRatio="none"` (vervormt de nieuwsruiten en stippen). Lagen: rasterlijnen (3),
   vlak, lijn, aankoopprijs, nieuwsruiten, schuiflijn + stip. Coördinaten afronden op 0,5 px.
4. **As**: alleen hoogste en laagste waarde van de periode rechts naast de lijn, begin- en eindtijd eronder. Y-as start
   bij min − 4% marge, niet bij 0 (koers). Kleur van de lijn: groen als eind ≥ begin van de periode, anders rood.
5. **Nieuwe koers** (server-tik): punt achteraan toevoegen, eerste weghalen als het venster vol is, alleen het `d` van
   lijn en vlak opnieuw zetten (string van ±180 punten: < 0,1 ms). Geen animatie van de lijn; alleen het eindstipje
   pulseert één keer (uit bij `prefers-reduced-motion`).
6. **Slepen**: `pointerdown/move/up` op de svg met `touch-action:pan-y` (verticaal scrollen blijft werken), positie →
   dichtstbijzijnde index via binair zoeken; tekenen in één `requestAnimationFrame` per beweging (alleen schuiflijn,
   stip en het koptekstje). Loslaten → kop terug naar de huidige koers.
7. **Toetsenbord**: grafiek is focusbaar, ←/→ een punt, Home/End begin/eind, de waarde in een `aria-live="polite"`-tekst
   (max één melding per 500 ms). `aria-label` beschrijft de periode in één zin ("Van € 46,80 naar € 48,20, laagste € 46,10 om 11:00").
8. **Periode wisselen**: data per periode in een cache (1 u, 1 d: altijd vers; 7 d, 30 d: 5 minuten geldig).

### 3.4 Regels voor lijsten en hertekenen

1. **Elke rij heeft een sleutel** (`data-id`) en wordt één keer gebouwd. Bij nieuwe data: per rij alleen de velden
   die veranderen (`textContent` van koers, dag%, timer, `d` van de sparkline). Volgorde wijzigt alleen als de speler
   sorteert of filtert, nooit vanzelf bij een koerstik (rijen die onder je vinger verspringen = verkeerde tik).
2. **Eén klok** (`klok.js`) per seconde werkt alleen elementen met `data-tot` binnen beeld bij (IntersectionObserver);
   boven 1 uur resterend een keer per minuut. Geen interval per pagina meer.
3. **Koersen** komen per markttik (ontwerp 01 §9.4: 5 min; 01-spel/05 §3.6: 1 min, nog gelijk te trekken) via één
   verzoek `GET /api/markt/stand?sinds=t`. Alleen op de Beurs-pagina en de bank; elders niet ophalen.
4. **Lange lijsten**: `.lijst > li { content-visibility:auto; contain-intrinsic-size:auto 56px }`. Geen virtualisatie
   (grootste lijst is 60 klussen of 50 ranglijstrijen).
5. **Getallen** in rijen en stats: `tabular-nums`, rechts, vaste minimale breedte via `ch`, zodat tikkende bedragen
   niet verspringen. Bedragverandering: kort een kleurflits (300 ms) op alleen dat getal.
6. **Sorteren en filteren** lokaal in het geheugen, filterchips met aantal, lege uitkomst met één zin en een knop
   "Filter wissen". Gesorteerde tabelkop krijgt `aria-sort`.
7. **Tabellen**: vergelijkingen (≤ 4 kolommen) blijven op 390 een tabel; meer kolommen → `.tabel--stapel`. Bij
   zijwaarts scrollen eerste kolom `position:sticky;left:0`, koppen `top:0` binnen het blok.

## 4. Wat eruit kan en wat moet blijven

**Weg**: fondsen als tabs; "Opnemen" naar contant; vaste snelbedragen; `preserveAspectRatio="none"` in koersgrafieken;
string-hertekenen per seconde en `fitText` op deze schermen; NPC's in de ranglijst; dubbele totalen (kop, pinautomaat en
rekeningkaarten, inventaris 02 §5); dubbele weergave van lopende witwasrondes; de pinautomaat als apart venster.
**Blijven**: totaal met verdeelbalk; actieknoppen; vergelijktabel (nu per dag); storten als blad met bedrag in de knop;
groepering en "Kan nu"-filter bij klussen; de rij-component `.rij`; `.tabel--stapel`; `role="img"` met verhalend label.

## 5. Vijf beslispunten

| # | Beslispunt | Advies | Risico als we het niet doen |
|---|---|---|---|
| 1 | Beurs: lijst + detail of tabs per product | Lijst met sparklines, detail als blad (390) of rechterkolom (1440) | Tabs breken bij 10+ producten en memecoins die komen en gaan |
| 2 | Grafiek in SVG met eigen module of een bibliotheek | Eigen `grafiek.js` in SVG, LTTB, slepen, ±250 regels | Bibliotheek van 60-200 KB in de bundel, of per scherm een eigen half werkende grafiek |
| 3 | Wanneer bevestigen | Alleen volgens tabel 3.2-C, als tweede stap in hetzelfde blad, bedrag in de knop | Of verkeerde grote aankopen (klachten, geen herstel via grootboek), of spelers die blind wegtikken |
| 4 | Hertekenen | Rijen met sleutel, alleen velden bijwerken, één klok voor zichtbare tellers, volgorde nooit vanzelf | Hapering en verloren tikken blijven (inventaris 01 §6), precies wat de eigenaar noemt in BRIEF punt 6 |
| 5 | Markttik en grafiekdata | Eén tikfrequentie (1 min) en bewaarde koersen 1 min / 15 min / dag, gelijk trekken tussen ontwerp 01 en 01-spel/05 | 1-uursgrafiek met 12 punten (bij 5 min) ziet er dood uit; twee ontwerpen die elkaar tegenspreken |
