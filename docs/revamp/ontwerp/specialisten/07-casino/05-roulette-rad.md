# Specialist 07-casino / 05: roulette, dagelijks rad en krasloten

Gelezen: BRIEF, 00-koers, inventaris 03, ontwerp 07 (§2.6, §2.8, §2.11, §5, §7), 01-spel-economie (§1, W(r) en I(r)),
specialisten 01/06 (retentie) en 01/10 (misbruik), `casino-sim/{params,snel,tafels}.js`, `public/js/pages/roulette.js`,
`public/css/style.css` (tafel), `covers.js`. Een dagelijks rad bestaat nog niet in de code.
Alles nagerekend met een eigen script: `/tmp/claude-0/-home-claude/d46faa7c-a7d0-52d2-adad-6f3dcc84633d/scratchpad/rr/reken.js`
(opsomming van alle 157 inzetposities, exacte RTP's, limieten, 400.000 kraskaarten per variant, rad-EV per rang, eindhoektests).
Het hele casino speelt met spelgeld: niets wordt om echt geld gespeeld en niets wordt uitbetaald.

## 1. Beste praktijk

1. **Europees wiel, één nul: elke inzet 36/37 = 97,30%.** Met *la partage* krijg je op de kansen (rood/zwart, even/oneven,
   1-18/19-36) bij een nul de helft terug: 73/74 = 98,65%. *En prison* zet de inzet een draai vast; bij één keer gevangen
   is dat 98,61% (zelf nagerekend), dus nauwelijks anders, maar het vraagt een inzet die over twee rondes loopt.
   [En prison (Wikipedia)](https://en.wikipedia.org/wiki/En_prison), [Roulette bet types (casino.org)](https://www.casino.org/roulette/bet-types/).
2. **Wat je ziet moet de uitslag tonen, niet maken.** De Britse norm eist dat het getoonde resultaat het echte is, dat
   toevalsgetallen volgens de kansen op uitkomsten worden afgebeeld en dat een spel geen nep-bijna-prijs laat zien
   (RTS 7B, 7C, 7E). Wij vallen er niet onder, maar het is de beste maatstaf die er is.
   [RTS 7 Generation of random outcomes (Gambling Commission)](https://www.gamblingcommission.gov.uk/manual/remote-gambling-and-software-technical-standards/rts-7-generation-of-random-outcomes).
3. **Een rad draait naar een vooraf getrokken vak.** Bewezen aanpak: de server kiest het vak, de animatie draait er met een
   vaste duur en easing naartoe; vakgrootte = gewicht, zodat het beeld de kans laat zien.
   [spin-wheel, `spinToItem` en `weight` (CrazyTim)](https://crazytim.github.io/spin-wheel).
4. **Bijna-prijzen vermijden.** Twee van de drie jackpotsymbolen op een kraskaart verhoogt de drang om door te spelen sterk
   ten opzichte van gewoon verlies. [Stange, Graydon & Dixon 2016, J. Gambling Studies](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5579302/).
5. **Verlies als winst vermommen** (minder terug dan ingezet, maar met winstgeluid) geeft dezelfde lichamelijke reactie als
   echte winst. [Dixon e.a. 2010, Losses disguised as wins (Addiction)](https://uwaterloo.ca/reasoning-decision-making-lab/sites/default/files/uploads/files/DixFugetal_10c.pdf).
6. **Tikdoelen**: minimaal ±1 cm (Parhi e.a. 2006, duim), in css-px op een telefoon ±44; WCAG 2.5.8 eist minimaal 24 px of
   genoeg tussenruimte. [Touch target size (NN/g)](https://www.nngroup.com/articles/touch-target-size/),
   [Target Size Minimum (W3C)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).
7. **Tekenen met een vinger**: alle tussenpunten via `getCoalescedEvents()`, anders hoekige of gatenrijke streken.
   [MDN getCoalescedEvents](https://developer.mozilla.org/docs/Web/API/PointerEvent/getCoalescedEvents);
   pixels teruglezen met `getImageData` is traag, dus niet per beweging. [MDN Pixel manipulation](https://developer.mozilla.org/en-US/docs/HTML/Canvas/Pixel_manipulation_with_canvas).
8. **Betaalde kans = "paid random items"**: PEGI noemt prijsraderen uitdrukkelijk als voorbeeld zodra er (indirect) echt geld
   voor betaald wordt. Extra raddraaien als onderdeel van een betaald lidmaatschap komt daar dicht bij.
   [PEGI notice paid random items](https://pegi.info/bg/node/67).
9. **Dagelijkse beloningen** voelen voor een deel van de spelers als plicht ("daily pests"); niet straffen voor missen.
   [Frommel & Mandryk 2022](https://deceptive.design/articles/daily-quests-or-daily-pests-the-benefits-and-pitfalls-of-engagement-rewards-in-games).

## 2. Toets

**Goed (houden):**
- `roulette.js:173-174`: uitkomst staat vast vóór de animatie; de bal eindigt via `pocket = -π/2 + i·seg` in het vak dat
  `drawWheel` op die hoek tekent. Eindhoektest in mijn script: 100.000 keer, 0 fouten. Beeld volgt dus de uitkomst.
- `roulette.js:155` (`rlBet`) en `:166-176`: ongedaan maken per stap, groepen als één stap, herhalen, verdubbelen, toegankelijke
  namen per vak (`rlAria`), aankondigingen gebundeld. Wielgroepen kloppen (Buren van nul = de 17 getallen van 22 tot 25 op het wiel, nagerekend).
- `:189-191`: bij "minder terug dan ingezet" een rode melding en het fichegeluid, geen winstgeluid. Precies goed tegen
  vermomd verlies. Bij verlies blijven je fiches grijs liggen, winnende vakken tonen wat ze terugbetalen.
- Ontwerp 07 §2.6: prijs eerst, kaart daarna; tabel geeft exact 95,000% (nagerekend). §2.8: 97,30% per inzet klopt voor
  alle 157 posities.

**Fout of zwak:**
- **Tikdoelen te klein**: splits/hoeken zijn cirkels van 20-22 px (`style.css:883`, `:901`), de kansen op de staande tafel
  draaien tekst 90° (`style.css:880`) met labels van 9 px (`ux-game.css:8`). Op 390 px is een hoek niet met een duim te raken.
- **Wiel te zwaar**: canvas vast op 1100×1100 (`roulette.js:102`) en elk frame 37 taartpunten, 37 `fillText`, gradiënten
  (`:124-140`). Op een telefoon ±1,2 mln. pixels per frame voor een plaatje dat alleen draait.
- **Wiel remt tot stilstand** met de bal (`:183`); een echt wiel draait door. Bal stuitert alleen in de straal (`abs(cos)`), niet langs de rand.
- **Helptekst belooft rangslimieten** uit het dode `RL_LIMITS` (`roulette.js:121`), terwijl `rlMax` de kaart gebruikt (`:8`).
- **Kansbalkjes** "Rood/Zwart/Nul van de laatste 50" (`:96-97`) voeden de gokkersdenkfout, ook met de disclaimer eronder.
- Ontwerp 07 §2.11, **rad**: kansen 0,2% en 1,8% kun je niet eerlijk tekenen (0,2% is 0,72°). Of het beeld liegt (gelijke
  vakken, ongelijke kansen), of het hoofdvak is onzichtbaar. Verder is **U niet vastgelegd**: de economie kent alleen W(r)
  en I(r) = 750·W(r). Lees je U als klokuur (60·W) dan is het rad 1,5% van het daginkomen; als actief uur (I/1,5) 12% per
  draai en met drie HR-draaien 36%: dat breekt de ±15%-grens van specialist 01/06.
- Ontwerp 07 §2.6, **kraskaart**: "andere bedragen hooguit twee keer, willekeurig gevuld" maakt juist bijna-prijzen. In mijn
  simulatie tonen **46% van de verliezende kaarten twee keer 1.000×** en 90% een paar van 20×, 100× of 1.000×. Dat is de
  opzet uit het onderzoek van Stange, alleen dan bij bijna elke kaart.
- Ontwerp 07 §6 en 01-economie §10 spreken elkaar tegen over de maximale inzet per lidmaatschap (×1/×1,5/×3 tegen ×1/×2/×4).
  Eén getal kiezen; hieronder reken ik met lidK uit ontwerp 07.
- Ontwerp 07 §2.11 zegt "kalenderdag", de economie heeft één dagwissel om **05:00 Amsterdam**. Rad volgt die.

## 3. Roulette: definitieve regels

**Wiel**: Europees, 0 tot 36, volgorde `RL_ORDER` uit `state.js:343`. **La partage: ja, voor iedereen** op de zes kansvakken.
**En prison: nee** (zelfde waarde, maar een ronde die over twee draaien loopt past niet bij één-klap-rondes en `vraagId`).

| Inzet | Getallen | Posities | Betaalt | Max per vak (× maxNummer) | RTP |
|---|---|---|---|---|---|
| Nummer | 1 | 37 | 35:1 | 1 | 97,30% |
| Split (ook 0/1, 0/2, 0/3) | 2 | 60 | 17:1 | 2 | 97,30% |
| Rij (ook 0/1/2 en 0/2/3) | 3 | 14 | 11:1 | 3 | 97,30% |
| Hoek (ook eerste vier 0/1/2/3) | 4 | 23 | 8:1 | 4 | 97,30% |
| Zes (dubbele rij) | 6 | 11 | 5:1 | 6 | 97,30% |
| Kolom, dozijn | 12 | 6 | 2:1 | maxRonde | 97,30% |
| Rood, zwart, even, oneven, 1-18, 19-36 | 18 | 6 | 1:1, bij 0 de helft terug | maxRonde | 98,65% |
| Groepen: Buren van nul / Overkant / Weesjes / Nulspel | 17/12/8/7 | 9/6/5/4 fiches | per fiche | per fiche | 97,30% |

Totaal 157 posities (script telt ze). Uitbetaling = `inzet × 36 / n` (kansvak bij 0: `floor(inzet/2)`), in centen, nooit afronding.
Huisvoordeel voor kaartpunten en kaartgeld per regel: 2,70% of 1,35%. Met maximaal kaartgeld (50%) blijft het 98,65% / 99,32%.

**Limieten** (K = kaartK × lidK, U volgens ontwerp 07 §5.3):
`minFiche = 0,001 U` · `maxRonde = 0,05 U·K` · `maxNummer = maxRonde / 10` · `maxVak(n) = min(maxNummer × n, maxRonde)`.
Zo is de grootste winst per vak voor elke binnen-inzet gelijk (dat doen echte tafels ook). Hoogste uitbetaling in één ronde
(script, gulzig over alle 37 uitkomsten): **0,96 U·K** (K=1), 14,4 U bij K=15: ver onder het plafond van 50 U·K, dus nooit afkappen.
Wat over de vaklimiet gaat, wordt niet gezet: "Op 17 mag maximaal € … ".

**Fiches**: zes stuks uit de reeks 1-2-5-10-25-50-100-250-500-1000 × minFiche, de kleinste altijd, de grootste ≤ maxRonde.
Script: K=1 → 1 2 5 10 25 50; K=3 → 1 5 10 25 50 100; K=15 → 1 25 50 100 250 500.

**Bediening**: tik = fiche erbij. Lang drukken (400 ms) of tik in "Vergroot" = keuzeblad (zie scherm). "Ongedaan" (stapel per
handeling), "Wissen", "Verdubbelen", "Herhalen" (vorige inzet, alleen bij een lege tafel; vaklimieten en saldo opnieuw
getoetst). Geen "herhalen en draaien" in één tik. Weg: rechtsklik als enige manier van weghalen (kan niet op een telefoon), de
kansbalkjes, `RL_LIMITS`. Geschiedenis: strook met de laatste 12 getallen, zonder tellingen.

**Wiel en bal** (`public/js/casino/spel-roulette.js`):
- Lagen: kom en rand één keer op een achtergrondcanvas; de draaischijf één keer naar een `ImageBitmap` op
  `css-maat × min(dpr, 2)`; per frame alleen `drawImage` geroteerd plus bal en schaduw (3 tekenopdrachten).
- Tijd uit `performance.now()`, nooit framegetallen. Duur 6,5 / 3,5 / 2,0 s (1×/2×/3×), `prefers-reduced-motion`: geen draai, 400 ms vervagen naar de uitslag.
- Schijf: `ω_r(t) = ω0·e^(−t/τ)`, blijft na de landing langzaam doordraaien (0,3 omw/s), zoals een echt wiel.
- Bal in het assenstelsel van de schijf: `φ(t) = φ_vak + A·(1 − s(t)) + stuit(t)`, met `s` oplopend van 0 naar 1, `A` = gehele
  omwentelingen plus de beginafstand (de bal start waar hij lag), `stuit` = 2-3 gedempte uitslagen van 0,3 tot 1,5 vak
  tussen 70% en 88% van de tijd, exact 0 vanaf 90%. Fasen: baan (0-55%), naar binnen (55-70%), stuiteren, vast in het vak.
  Op het scherm: `balHoek = schijfHoek + φ(t)`. Het toeval voor de stuiters komt uit het ronde-id: na verversen hetzelfde beeld.
- Tik op het wiel = meteen naar het eind. Saldo toont `saldo − uitbetaling` tot de bal ligt. Tab weg: animatie springt naar het eind.
- `aria-live` na afloop: "17 rood. Je krijgt € 3.600 terug, netto plus € 3.500."

**Scherm 390 px** (staand, 16 px rand, 358 px breed):
```
[48] ← Roulette          € 1.204.500   ⋯
[72] wiel klein (72 px) | laatste 12: 17 4 0 32 …  | Inzet € 2.500
[56] fiches: (1)(2)(5)(10)(25)(50)   48 px rond, gekozen fiche omhoog
[~560] tafel staand: links kolom kansen 44 px (tekst horizontaal: "1-18", "Even", rood ◆, zwart ◆, "Oneven", "19-36"),
       dan dozijnen 44 px, dan getallen 3 × 90 px breed × 40 px hoog, 0 bovenaan over 3 kolommen, onder 3 × "2:1"
       [Vergroot]-knop rechtsboven de tafel; groepen achter "Groepen ▾" (4 knoppen van 2 × 44 px)
[72] ↶ Ongedaan | Herhalen/Verdubbelen | [ Draai · € 2.500 ]  (vast onderin, duimbereik)
```
Bij draaien schuift het wiel groot in beeld (300 px) over de tafel; na de uitslag terug en de tafel toont winst/verlies.
**Vergroot**: alleen de getallen, 44 px rail links + 3 × 105 px, rijen van 96 px, schuift verticaal (`touch-action: pan-y`;
tik = beweging < 10 px en < 300 ms). Raakvlakken per cel, alle ≥ 44 px: midden 61 × 52 = nummer; band van 44 px over een
gedeelde rand = split; cirkel van 44 px op een kruispunt = hoek; rail op rijhoogte = rij, rail op een rijgrens = zes;
onderrand van de 0 = 0/1, 0/2, 0/3; kruispunten daar = 0/1/2 en 0/2/3; railhoek bij de 0 = eerste vier.
**Keuzeblad** (lang drukken op 17): alle inzetten met 17 als knoppen van 48 px hoog, met uitbetaling en wat er ligt:
Nummer 17 (35:1) · Split 14/17, 16/17, 17/18, 17/20 (17:1) · Rij 16-18 (11:1) · Hoek ×4 (8:1) · Zes 13-18, 16-21 (5:1).
Dit blad is ook de weg voor toetsenbord en schermlezer.

## 4. Dagelijks rad: definitieve regels

- **Eén draai per speldag** (wissel 05:00 Amsterdam) voor iedereen, gratis, server trekt. Geld uit het rad is wit.
- **Waarde in W(r)** (economie, één vaste tabel per rang, nooit uit eigen inkomen afgeleid, zie 01/10 route 36),
  afgerond naar beneden op de inzetladder. Tabel hieronder in U met U = 60·W(r) (inkomen per klokuur); in W: ×60.
- **Hoofdrad: 20 gelijke vakken van 5%**, elk vak even groot getekend, dus wat je ziet is de kans.

| Vak | Aantal vakken | Kans | Waarde |
|---|---|---|---|
| 0,05 U (3 W) | 9 | 45% | |
| 0,1 U (6 W) | 5 | 25% | |
| 0,25 U (15 W) | 2 | 10% | |
| Gratis kraslot van 0,05 U | 2 | 10% | EV 0,0475 U |
| 0,5 U (30 W) | 1 | 5% | |
| **Gouden vak** → bonusrad | 1 | 5% | EV 1,6 U |
| Bonusrad (10 gelijke vakken): 0,5 U ×8, 2 U ×1, 10 U ×1 | | 4% / 0,5% / 0,5% van alle draaien | |

**Verwachte waarde 0,182 U per draai** (concept: 0,174), sd 0,72 U, hoogste prijs 10 U (1 op 200 draaien).
Per rang (script): rang 0 €109, rang 8 €892, rang 12 €2.548, rang 19 €15.986 per draai = **1,46% van I(r)** bij elke rang.
- **Leden**: geen extra draaien (dat is een betaalde kans, zie PEGI). Wel een **vaste ledenbonus bij de draai**, zonder toeval:
  VIP +0,1 U, High roller +0,2 U, zichtbaar naast het rad ("Ledenbonus € 1.400, altijd"). Per dag dan 0,182 / 0,282 /
  0,382 U tegen 0,182 / 0,364 / 0,547 U in het concept. Plus uiterlijk: HR kiest de kleur van het rad.
- **Stempelkaart in plaats van reeks**: 7 stempels, elke draai één, nooit verlopen; de zevende geeft een extra kraslot van 0,05 U.
  Een dag missen kost niets.
- **Animatie**: draai naar het vak met 4-5 omwentelingen in 4,5 s, ease-out-cubic; eindpositie willekeurig in het **middelste
  60%** van het vak (nooit op een rand, geen terugtik, geen extra vertraging bij het Gouden vak). Eindhoektest: 100.000 keer 0 fouten.
- **Alle kansen open**: "Zo werkt het" toont de tabel hierboven met percentages en bedragen voor jouw rang.
- **Scherm 390 px**: kop 48 · rad 300 px midden met wijzer boven · eronder "Draai" (volle breedte, 56 px) of "Morgen weer om 05:00"
  · stempelkaart (7 rondjes van 36 px) · "Ledenbonus" (als lid) · link "Kansen". Uitslag als zin: "Je krijgt € 820. Morgen weer."

## 5. Krasloten: definitieve regels

- 9 vakken (3 × 3). Drie gelijke bedragen = dat bedrag. Inzet uit de ladder, max `min(0,02 U·K, 50 U·K / 1000)`.
- **Prijzentabel** (onafhankelijke trekking per kaart, geen eindige serie):

| Prijs × inzet | 1 | 2 | 5 | 10 | 20 | 100 | 1.000 | niets |
|---|---|---|---|---|---|---|---|---|
| Kans | 1 op 5 | 1 op 6 | 1 op 25 | 1 op 100 | 1 op 400 | 1 op 2.000 | 1 op 60.000 | 58,03% |
| Bijdrage RTP | 0,2 | 0,3333 | 0,2 | 0,1 | 0,05 | 0,05 | 0,01667 | |

**RTP exact 95,000%** (som = 0,95 precies), raak 41,97%, meer dan je inzet 21,97%, sd 4,96 × inzet. Uitbetaling is een heel
veelvoud van de inzet: geen afronding.
- **Kaart maken (server)**, na de prijstrekking: prijs m → drie keer m; overige vakken uit de andere bedragen met
  **20×, 100× en 1.000× hooguit één keer** en de rest hooguit twee keer; geen tweede drietal; dan schudden. Script, 400.000
  kaarten: 0 fouten, 0% verliezende kaarten met twee keer een hoog bedrag (was 46% met twee keer 1.000×).
- **Geen bijna-prijs- of vermomde winsteffecten**: 1× heet "Inzet terug", zonder winstgeluid of confetti; geen trage onthulling
  van het laatste vak; geen "Bijna!"-teksten; het drietal licht pas op als het compleet zichtbaar is.
- **Krassen op canvas**: bovenlaag 300 × 300 css-px, `dpr ≤ 2`, foliestructuur één keer getekend. `pointerdown` met
  `setPointerCapture`, `touch-action: none` alleen op het canvas. Punten uit `getCoalescedEvents()` (terugval: het event zelf)
  in een buffer; één keer per `requestAnimationFrame` tekenen met `destination-out`, lijndikte 44 px, ronde uiteinden.
  Dekking zonder `getImageData`: per vak een raster van 8 × 8, cellen afvinken die de streek raakt; bij ≥ 55% verdwijnt de
  folie van dat vak in 150 ms. Open vakken als bitmasker via `POST /api/casino/gezien` (500 ms gebundeld). "Alles open" en
  per vak een knop voor toetsenbord en schermlezer.
- **Scherm 390 px**: kop 48 · regel "3 gelijke bedragen = prijs" met tabel achter "Prijzen" · kaart 300 px midden (vakken 96 px) ·
  "Alles open" (44 px) · balk 72 px: inzet − € 500 + | [Nieuwe kaart · € 500].

## 6. Tests

1. Sim (`scripts/casino-sim`, uitbreiden met mijn script): 157 posities, elk 36/37; kansvakken 73/74; groepen 36/37; kraslot
   exact 0,95; rad-kanssom 1 en EV 0,182 U ± 0,001; regels uit ontwerp 07 §5 blijven groen.
2. Servertest roulette: voor elk getal 0-36 een tafel met alle 157 posities; uitbetaling = formule tot op de cent; inzet boven
   `maxVak` of `maxRonde`, fiche onder minimum, niet-bestaande positie → foutcode.
3. Beeld volgt uitkomst: voor 10.000 (getal, seed, snelheid) de laatste animatiestap uitrekenen en het vak onder de bal
   terugrekenen = servergetal; idem voor het rad (vak onder de wijzer, afstand tot de rand ≥ 20% van een vak).
4. Kraskaarten: 1 mln. kaarten uit de generator: precies één drietal bij winst, geen bij verlies, hoog bedrag nooit twee keer
   zonder winst, verdeling van de prijzen binnen 3 standaardfouten van de tabel; de kaart verandert de prijs nooit.
5. Rad: tweede draai op dezelfde speldag geweigerd; dagwissel 05:00 Amsterdam (ook rond zomertijd); vrij en lid geven
   dezelfde kansen; ledenbonus vast; stempel 7 geeft het kraslot.
6. Playwright op 390 × 844 met 4× CPU-vertraging: wiel ≥ 55 fps, geen taak > 50 ms; in "Vergroot" geen raakvlak < 44 × 44
   (`getBoundingClientRect` van de vlakken); krassen met een gesimuleerde vingerstreek van 60 punten: geen frame > 16 ms en
   geen `getImageData`-aanroep (spion op het prototype).
7. Ongedaan/herhalen: na 20 willekeurige handelingen en 20 keer ongedaan staat de tafel leeg; herhalen met te weinig saldo of
   lagere limiet zet niets en meldt waarom.
8. Teksten: "Inzet terug" bij 1×, geen winstgeluid als terug < inzet (roulette en kraslot).

## 7. Wat eruit kan en wat moet blijven

**Eruit**: `RL_LIMITS` en de helptekst erover, kansbalkjes, rechtsklik als enige weghaalmethode, canvas van 1100 px met
alles per frame, extra raddraaien voor leden, kansen die niet te tekenen zijn, vrij gevulde kraskaarten.
**Blijven**: uitkomst eerst en animatie erna, ongedaan/herhalen/verdubbelen/groepen, `rlAria`, rode melding bij vermomd
verlies, winst- en verliesweergave op de tafel, één-nul-wiel met de huidige tekening (als sprite), kraslot-tabel 95%.

## 8. Vijf beslispunten

1. **La partage voor iedereen, geen en prison.** Advies: ja. Risico als niet: het bekende "Franse" voordeel ontbreekt, of
   (als het alleen voor HR komt, zoals inventaris 03 voorstelde) betere kansen voor betalers, tegen de koers in.
2. **Raakvlakken van 44 px via "Vergroot" en het keuzeblad.** Advies: beide bouwen. Risico: splits en hoeken blijven op de
   telefoon onbespeelbaar en spelers zetten per ongeluk op het verkeerde vak.
3. **Rad met 20 gelijke vakken plus bonusrad, waarden in W(r).** Advies: ja, en U in de economie vastleggen als 60·W(r).
   Risico: rad met onzichtbare kansen, of een rad dat bij de andere lezing van U 12% van het daginkomen per draai uitdeelt.
4. **Leden geen extra draaien maar een vaste ledenbonus.** Advies: ja (dit beantwoordt vraag 3 aan de eigenaar). Risico:
   betaalde kansen (PEGI "paid random items") en een ladder die toch om kans draait.
5. **Kraskaartgenerator zonder hoge paren, 1× als "Inzet terug".** Advies: ja. Risico: bijna de helft van de verliezende
   kaarten toont twee keer de hoofdprijs, precies het effect dat onderzoek als drijfveer voor doorspelen aanwijst.
