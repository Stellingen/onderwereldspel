# Specialist 08: families, oorlog, ranglijst, rivalen en huurmoorden

Vakgebied 01 (spel en economie van het klikspel). Gelezen: BRIEF, 00-koers, inventaris 01, `pages/families.js`, `famwar.js`,
`feud.js`, `hits.js`, `ranglijst.js`, plus `ui.js:265` (`lbAll`), `main.js:5-23` (NPC's), `state.js:4`, `profiel.js:76` en
`server.js:245-299` (ranglijst en profielen). Het concept-ontwerp `ontwerp/01-spel-economie.md` bestond nog niet toen ik dit
schreef; waar ik "het ontwerp" toets, toets ik de koers (00-koers §2.5, §3.3) en de aanbevelingen in inventaris 01 §9.

**Kern in drie zinnen.** Bij de lancering moeten drie dingen echt gedeeld zijn: de ranglijst, de familiestand in de stad en
wie een familie leidt. Huurmoorden, wraak, premiejagers en de computerrivalen mogen gesimuleerd blijven, maar dan zichtbaar
als computer, voor iedereen dezelfde en begrensd. Alles wat op een gedeelde lijst komt, telt alleen mee als de server het
zelf heeft berekend of begrensd.

---

## 1. Beste praktijk

| Bron | Wat bewezen werkt | Wat wij ervan nemen |
|---|---|---|
| Torn, *Ranked War* ([wiki.torn.com/wiki/Ranked_War](https://wiki.torn.com/wiki/Ranked_War)) | Eén keer per week indelen op een verborgen rating en een groottevenster (max = (leden+5)×1,25). Minstens 10 leden die het laatste etmaal actief waren. Beloning: winst ×2, verlies ×1, deelname 0× tot 3×. Vijf klassen met vaste aandelen (30/25/20/15/10%). Wie zes weken niet vecht, verliest zijn klasse. | Tegenstander op sterkte, beloning op deelname, verval bij inactiviteit. |
| Torn, *Territory* ([wiki.torn.com/wiki/Territory](https://wiki.torn.com/wiki/Territory)) | Gebied claim je naast je eigen gebied. Een oorlog duurt hooguit 3 dagen, daarna 72 uur afkoelen. | Wijken als inzet van de oorlog, met afkoeltijd. |
| Torn, *Bounty* ([wiki.torn.com/wiki/Bounty](https://wiki.torn.com/wiki/Bounty)) | Je betaalt 50% kosten bovenop de premie, anoniem nog eens 50%. Een premie vervalt na 7 dagen. Nieuwe spelers zijn beschermd en je kunt je eigen premie niet innen. | Pas premies op echte spelers als er een servermodel voor gevechten is. |
| Omerta, *The Family* ([wiki.barafranca.com/The_Family](https://wiki.barafranca.com/The_Family)) | Elke topplek bestaat één keer. Wie hem krijgt, moet hem minstens 5 uur houden. De Don wijst twee opvolgers aan. Is de gemiddelde activiteit lager dan 60%, dan is er geen opbrengst. Bij overboekingen uit de familiekas gaat 15% belasting af. | Eén Baas per familie voor iedereen, opvolging regelen, activiteit als voorwaarde. |
| Supercell, *Clan Wars* ([clashofclans.fandom.com/wiki/Clan_Wars](https://clashofclans.fandom.com/wiki/Clan_Wars)) | Voorbereiding 23 uur en strijd 24 uur, dus ruimte voor elke tijdzone en elke agenda. Elke speler heeft 2 aanvallen. Winst betaalt 100%, gelijkspel 4/7 en verlies 50%. Wie niet aanvalt, krijgt niets. | Lange vechtvensters, vast aantal acties per speler, verliezers krijgen ook iets. |
| Supercell, *Clan War Leagues* ([supercell.com blog](https://supercell.com/en/games/clashofclans/blog/news/clan-war-leagues-are-coming-1/)) | Groepen van 8 clans, 7 duels per week, promoveren en degraderen over 18 klassen, eens per maand. | Begrensde competitie met een begin en een eind. |
| Yu-kai Chou, *Leaderboard design* ([yukaichou.com](https://yukaichou.com/gamification-analysis/leaderboard-design-definitive-guide-octalysis/)) | Een wereldlijst geeft "één winnaar en duizenden opgevers". Laat iemand zijn buurt zien (±5 plekken) en gebruik periodes met een vast begin en eind. Gebruik 3 tot 5 lijsten en kies maten die je niet makkelijk kunt opkrikken. | Buurtweergave, seizoenslijst naast een lijst voor altijd, hooguit 4 lijsten. |
| Game Developer, *Design and safety tips for leaderboards* ([gamedeveloper.com](https://www.gamedeveloper.com/design/design-and-safety-tips-for-leaderboard)) | "Veel hacks ontstaan omdat de client de score aan de server dicteert." Controleer invoer op vorm en bereik, en laat elke poging iets kosten. | Geen score die de client zelf opgeeft op een gedeelde lijst. |
| PC Gamer, *Games that sneak bots into multiplayer* ([pcgamer.com](https://www.pcgamer.com/games/fps/games-that-try-to-sneak-bots-into-multiplayer-matches-are-automatically-trash/)) | Verstopte bots tussen echte spelers ervaren spelers als bedrog (Fortnite, Marvel Rivals). Bots met een label zijn wel geaccepteerd. | Computerrivalen altijd gemarkeerd, nooit tussen echte spelers in één lijst. |
| Travian, *World Wonder* ([support.travian.com](https://support.travian.com/pt/articles/103-world-wonder)) | De Natars zijn een computervolk dat de hele server deelt. Het heeft een vaste rol en een plafond, en een ronde heeft een einde. | Computerfamilies als gedeelde wereldmacht met een plafond per seizoen. |
| *Ghosts*-patroon ([math.vu.nl](https://www.math.vu.nl/~eliens/mma/media/pattern-ghosts.html)) | Een opgenomen sessie van een ander maakt van een spel voor één speler een asynchroon duel. | Duel om de leiding tegen een vastgelegd profiel van de zittende Baas. |
| *The lesson of Mafia Wars* ([gamedeveloper.com](https://www.gamedeveloper.com/design/the-lesson-of-mafia-wars)) | Wat spelers jaren vasthield, was het sociale deel. De dunne inhoud en de geldwinning met een gokkastgevoel zijn de zwakke kant. | Het sociale deel echt maken in plaats van na te bootsen. |

Wat uit al deze bronnen samen volgt:
1. **Eén waarheid.** Een familiestand die per speler verschilt, is geen stand.
2. **Begrensde periodes met verval.**
3. **Belonen op deelname,** niet alleen op winst.
4. **Bots zichtbaar maken.**
5. **De server rekent mee** aan alles wat op een gedeelde lijst komt.

---

## 2. Toets van de huidige code

**Goed (houden):**
- `famwar.js:20` `fwRand(P,i)`: een vaste trekking per periode is een goede basis voor een gedeelde computerstand. Ook het
  naijlen (`FW_A=.5`) werkt: de top blijft herkenbaar en wisselt toch.
- `fwAbandon` (famwar.js:57): wie halverwege weggaat, verliest de slag. Dat is eerlijk, maar nu alleen in de browser.
- `fwW()` begrenst de tikmarge tussen 0,16 en 0,32 s: kracht helpt, maar een sterke speler wint niet automatisch.
- `feud.js:5` "uitslag bij het begin vastgelegd; verversen helpt niet": de juiste houding.
- De familieladder (FAM_RANKS) met eer, dagmissies, en Onderbaas en Baas als echte stap met lef: dat is goed ontworpen.
- `hits.js`: de computerdoelwitten met dossier en een wens van de klant zijn goede inhoud voor één speler.

**Fout of zwak:**
1. **De familiestand verschilt per speler** (inventaris §7.11). Het commentaar in `famwar.js:2-5` zegt "iedereen ziet dezelfde
   stand", maar `fwSeries` telt `fwBoost()` (jouw eigen slagen, `S.fwh`) op bij jouw familie. Twee leden van Gambrino zien elk
   een andere plek, een ander doelwit (`fwRival`), een andere opbrengst (`fwIncome`) en een andere afdracht.
2. **Elke speler kan Baas van dezelfde familie zijn.** `S.fr.lead` staat alleen in de eigen stand. Het openbare profiel
   (`server.js:276` `famLead`) laat dus tien "Baas van La Cupola" naast elkaar zien. De detailpagina zegt tegelijk "Baas: Jij"
   en in het verhaal staat de lorebaas (`families.js:111`). Dat valt op zodra er twee spelers zijn.
3. **De familiebeloning stijgt met 2^T.** Van de kleinste naar de grootste familie is dat ×2.048 (T = 0 tot 11):
   - missiegeld: €1.500 voor Garde, €3,07 mln voor Erven Morano, per missie en elke dag;
   - promotiegeld Baas (`famPromoPay`): €71,7 mln;
   - afdracht Baas (`famTribRate`): €3,7 mln per speldag, dus ±€22 mln per echte dag;
   - de grote klus: €10 tot €20 mln per dag (inventaris §4.5).
   Dat staat los van elke andere curve, in strijd met koers §3.3.
4. **Tijd.** De oorlogsperiode rekent vanaf epoch met `now()=Date.now()` (data.js:10), de missies per lokale kalenderdag
   (`fmDay`) en de speldagen op de lokale klok. Wie zijn klok verzet, slaat de afkoeltijd van de oorlog en de overname over,
   en elk toestel ziet een ander moment van "nieuwe periode".
5. **De computerrivalen groeien eindeloos en zijn per toestel anders.** `main.js:23`: `xp += mins×(4+3i)×(0,5..1,5)`. De
   sterkste (i=11) start op ±24.800 XP, krijgt er ±53.000 per dag bij en **staat na 6,7 dagen boven Peetvader**. Daarna stijgt
   hij elke dag verder. Elk toestel trekt eigen startwaarden (`state.js:4`).
6. **De ranglijst mengt computer en mens zonder onderscheid.**
   - `ranglijst.js:6` en `ui.js:265` gooien de 12 NPC's, de top 25 van de server en jezelf in één lijst. Je plek ("#14 van 38")
     is dus fictief: wie geen top 25 is, kan honderdste zijn.
   - `pvNpc` (profiel.js:76) toont een NPC als "Dit profiel is privé", net als een echte speler met een privéprofiel. Dat is
     precies de verstopte bot uit de PC Gamer-bron.
7. **De ranglijst gelooft de client.**
   - XP en vermogen komen uit de stand die de browser stuurt (`server.js:222`).
   - Het VIP-label komt mee als iemand de openbare code `vip` heeft ingewisseld (`server.js:249`).
   - Er is geen seizoen en geen weergave van je buurt.
8. **Wraak straft afwezigheid te hard.** `feud.js`: wie binnen 30 minuten niet reageert, ook met de app dicht, wordt uit de
   familie gezet en 5 echte dagen verbannen. In een spel waar je af en toe even kijkt, is dat willekeur. Het zegt ook "je
   familie rekent op je", terwijl er geen echte familieleden meedoen.
9. **Het tempo van de oorlog** (20 uur per periode, 8 uur oorlog) loopt niet gelijk met de echte dag. Spelers met een vaste
   speeltijd vallen dan om de paar dagen buiten het venster.

---

## 3. Aanbevelingen

### 3.1 Wat gedeeld is en wat gesimuleerd (bij de lancering)

| Onderdeel | Lancering | Hoe | Waarom |
|---|---|---|---|
| Ranglijst spelers | **gedeeld, server** | Alleen echte spelers, uit door de server geteld XP | Anders is de lijst waardeloos en te vervalsen |
| Familiestand (de stad) | **gedeeld, server** | Eén berekening per periode, opgeslagen in `fam_period` | Kern van het sociale spel |
| Leiding (Baas, 2 Onderbazen) | **gedeeld, server** | Stoelen per familie in `fam_seat`; leeg = computerbaas | Eén Baas per familie, anders klopt het profiel niet |
| Ledental en actieve leden | **gedeeld, server** | `users.family`, laatst actief | Toont dat de familie leeft, en is invoer voor de stand |
| Oorlogsslag (minigame) | browser speelt, **server telt** | Server geeft het zaadje en telt, slagscore begrensd | Spel in de browser, uitkomst op de lijst |
| Dagmissies, eer, familierang tot Erelid | browser, server controleert grenzen | Eer per dag begrensd (zie 3.5) | Spel voor één speler, weinig belang voor anderen |
| Grote familieklus | browser | 1× per dag volgens de serverdag | Geen gedeelde lijst |
| Computerrivalen (12 namen) | **gesimuleerd, door de server gezaaid** | Voor iedereen dezelfde, met plafond, eigen lijst | Sfeer zonder bedrog |
| Huurmoorden, premiejagers, wraak | gesimuleerd | Computerdoelwitten, zoals nu | Er is geen gevechtsmodel op de server, en het risico op pesten is groot |
| Vermogen-lijst | **uitstellen** | Pas als geld door de server gecontroleerd wordt | Geld is nu volledig client |

### 3.2 Families: twaalf vaste huizen met echte stoelen

Houd de 12 vaste families: de lore, de toelating, de SEO-pagina's `/families/:id` en een kleine bevolking bij de start pleiten
daarvoor. Spelers stichten geen eigen families bij de lancering.

- **Databank:**
  - `families(id, macht, leden, actief7, baas_user, baas_sinds, ob1_user, ob2_user, kas)`
  - `fam_period(periode, fam_id, macht, plek, bijdrage, oorlog_tegen, uitslag)`
  - `fam_slag(user_id, periode, nr, zaad, start, eind, score)`
  - `users.family`, `users.fam_eer`, `users.fam_eer_dag`
- **Computerbaas als plaatshouder.** Elke familie begint met haar lorebaas (Don Aurelio, en zo verder) op de stoel. Neemt een
  speler de stoel in, dan zegt de pagina "Sinds 12 januari leidt *Naam* de familie". De lorebaas verschijnt dan in het
  verhaal als "de oude baas".
- **Onderbaas** (2 stoelen per familie):
  - eisen: Erelid, 3 gewonnen slagen dit seizoen, de meeste seizoenseer van de kandidaten;
  - de server wijst de stoelen bij elke periodewissel opnieuw toe;
  - geen eeuwig bezit.
- **Baas**: een asynchroon duel tegen de zittende Baas.
  - Is de stoel van een speler, dan speel je tegen zijn vastgelegde profiel: kracht `fwYou()` plus zijn beste reactietijden
    (het ghost-patroon).
  - Is de stoel van de computer, dan speel je tegen een vaste computerbaas met kracht `40+9T`.
  - Pogingen: 1 per serverdag per uitdager.
  - De zittende Baas krijgt een melding en is na een verloren duel 24 uur beschermd (Omerta: 5 uur vasthouden; wij nemen 24 uur
    omdat spelers niet de hele dag online zijn).
- **Verval:**
  - Is de Baas 5 dagen niet actief, dan gaat de stoel naar de Onderbaas met de meeste eer, of anders terug naar de computer.
  - Is een Onderbaas 3 dagen weg, dan wordt zijn stoel vrij.
  - Een account moet minstens 7 dagen oud zijn voor een stoel (tegen tweede accounts).
- **Bonus van 125% voor de leiding** blijft, maar dan voor 1 Baas en 2 Onderbazen per familie, niet voor iedereen die het
  verdient.

### 3.3 De stad: één stand per periode, door de server berekend

Het ritme sluit aan op de echte dag en op elke tijdzone:
- een periode duurt **48 uur**, van 20:00 tot 20:00 Amsterdamse tijd;
- de oorlog loopt in de **laatste 24 uur**;
- per speler **3 slagen** per oorlog;
- een **seizoen** is 4 weken (14 perioden).

Formule voor de periodewissel (taak op de server, `fam_period`):
```
basis_f    = 40 + 3,5 × f                       // zoals FW_BASE/FW_STEP
ruis_f(P)  = (rand(geheim_zaad, P, f) × 2 − 1) × 28   // zaadje geheim: de toekomst niet uit de broncode te halen
S_f        = Σ over leden i van min(9, slagpunten_i(P))  // win 3, gelijk 1, verlies 0; max 3 slagen
bijdrage_f = 30 × S_f / (S_f + 40)              // verzadigt: 10 actieve leden ±+15, 40 leden ±+24, nooit meer dan +30
macht_f(P+1) = 0,5 × macht_f(P) + 0,5 × (basis_f + ruis_f(P)) + bijdrage_f
plek        = sortering op macht (gelijk: kleinere familie hoger)
```
Waarom zo:
- **Zonder spelers** beweegt de stad als nu.
- **Met spelers** telt hun inzet duidelijk mee, maar een grote familie kan de rest niet wegdrukken.
- Dat is het groottevenster van Torn, in eenvoudige vorm.

Tegenstander in de oorlog: de familie direct boven je (zoals nu). Omdat de stand gedeeld is, vechten alle leden nu
tegen dezelfde familie.

Een slag die de server telt:
1. `POST /api/fam/slag/start` geeft terug: zaadje, slagnummer en de kracht van beide kanten. De server trekt meteen 15 energie
   af in zijn eigen telling en weigert een vierde slag of een slag buiten de oorlog.
2. De browser speelt de 6 rondes met dat zaadje. De computerzetten komen uit het zaadje, dus de server kan ze naspelen.
3. `POST /api/fam/slag/eind` stuurt de tikmomenten per ronde. De server speelt na met hetzelfde zaadje en `fwW()`. Is een
   tikmoment onmogelijk (sneller dan 120 ms of buiten het venster), dan telt die ronde als verloren.
4. Komt er na 5 minuten geen einde, dan geldt de slag als verloren (zoals `fwAbandon`).

Beloning per periode (Clash of Clans en Torn):

| Uitslag | Factor |
|---|---|
| Winst | 1 |
| Gelijk | 0,6 |
| Verlies | 0,4 |

- Iemand **zonder slag** krijgt geen periodeopbrengst, ook niet als de familie bovenaan staat. Dat vervangt de regel "je moest
  er bij het begin al bij zijn" uit `fwIncome`.
- De opbrengst in plek 1, 2 en 3 blijft, maar wordt geschaald zoals in 3.5.

### 3.4 Ranglijst

Er komen vier lijsten, alle vier van de server:

| Lijst | Maat | Reset |
|---|---|---|
| **Seizoen** (standaard) | XP die de server dit seizoen telde (`xp_season`) | elke 4 weken |
| **Rang** | totale XP | nooit |
| **Families** | de stand van 3.3, plus de winnaar van het seizoen | per seizoen |
| **Huurmoordenaars** | contracten dit seizoen (`hm_season`) | elke 4 weken |

Hoe de lijsten werken:
- **Weergave:**
  - de top 10;
  - daarna "jouw buurt": 5 plekken boven en 5 onder je, met je echte plek ("#412 van 1.380, bij de beste 30%");
  - op telefoon alleen de buurt en de top 3.
- **Server:**
  - `GET /api/rank?lijst=seizoen&rond=me` met een index op `(xp_season DESC, reached_at)`;
  - de server cachet de lijst 60 s;
  - bij gelijke stand staat wie het eerst bereikte hoger.
- **Wie meetelt:**
  - geen geblokkeerde accounts;
  - accounts die door `checkJump` gemarkeerd zijn, worden verborgen tot een beheerder ze bekeken heeft;
  - accounts jonger dan 24 uur staan wel op de lijst, maar zonder podium.
- **XP-groei begrenzen:**
  - de server neemt per opslag hooguit het XP-verschil aan dat in de verstreken tijd kan, met een plafond per uur per rang
    (het plafond dat koers §2.5 al vraagt);
  - is het verschil groter, dan telt alleen het plafond mee voor `xp_season` en volgt een melding aan de beheerder.
- **Labels:** VIP- en HR-labels komen alleen nog uit `users.tier` en nooit meer uit ingewisselde codes.
- **Vermogen:** pas een lijst als de bank en de zaken van de server komen. Tot die tijd staat het vermogen alleen op het eigen
  profiel.
- **Seizoensbeloning:** alleen voor de sier, niet in geld:
  - een seizoenstitel op je profiel ("Seizoen 3 · top 10");
  - een kledingstuk (stemt af met specialist kleding);
  - zo houdt het de economie heel en blijft het voor nieuwe spelers te winnen.

### 3.5 De familie-economie rechttrekken

Vervang 2^T door **1,22^T** (×8,9 van klein naar groot in plaats van ×2.048). Koppel de bedragen aan de gemiddelde buit van de
beste klus op de toegangsrang van die familie, `B_T`, zodat de familie meegroeit met de rest van de curve:

| Onderdeel | Nu | Voorstel |
|---|---|---|
| Missiegeld | 1.500×2^T | 4 × B_T × (1+0,2×familierang) |
| Promotiegeld | 5.000×2^T×rang | 15 × B_T × rang |
| Grote klus | tot €20 mln per dag | buit ≈ 1 uur klusinkomen op die rang (±60 klussen × B_T × kans), 1× per serverdag |
| Afdracht Baas / Onderbaas | 1.200 / 500 ×2^T per speldag | 3% / 1% van wat de leden die dag aan missiegeld verdienden, max 3 dagen sparen |
| Opbrengst plek 1 / 2 / 3 | 3.000 / 1.500 / 800 ×2^T | 40 / 20 / 10 × B_T per speler met een slag |
| Oorlogswinst | 2.400×2^T | 10 × B_T per gewonnen slag |

Eer per serverdag begrensd:
- uit klussen hooguit 4× de eis van de volgende familierang / 30;
- uit missies en slagen geen grens.
Zo telt "eer" voor de Onderbaas-stoel echt inzet en niet een uur klikken met een autoclicker.

### 3.6 Computerrivalen: gedeeld, met label en een plafond

- **Dezelfde 12 namen voor iedereen** (`NPC_NAMES`). De server zaait ze en stuurt ze mee met `/api/me`, dus ze staan niet meer
  in `S.npcs`.
- **Logistische groei per seizoen** in plaats van eindeloos:
  `xp_i(t) = PLAF_i × (1 − e^(−t/τ_i))`, met
  - `PLAF_i` van 6.500 (Ritselaar) tot 280.000 (Consigliere);
  - `τ_i` van 3 tot 12 dagen;
  - aan het begin van elk seizoen beginnen ze weer laag.
  Een computerrivaal haalt nooit Peetvader: de top is voor mensen.
- **Een eigen paneel** "Rivalen in de onderwereld" naast de ranglijst, met een duidelijk merkteken (een hoedje en de tekst
  "computer"). Hun profiel zegt "Rivaal uit het verhaal", nooit "privé".
- **Ze hebben een rol:**
  - de drie rivalen net boven jou zijn je "volgende doel" op het dashboard;
  - computerbazen zitten op de lege familiestoelen;
  - ze leveren de namen voor wraakbendes en nieuwsberichten.
- **Ze verdwijnen uit** `lbAll`, `ranglijst.js` en het dashboard (`dashboard.js:102`).

### 3.7 Wraak, premiejagers en huurmoorden

- **Wraak (feud):**
  - het venster van 30 minuten loopt alleen terwijl je speelt;
  - ben je offline, dan wacht het tot 10 minuten na je volgende login;
  - weigeren kost 15% familie-eer en je mag 1 serverdag geen oorlogsslag doen, in plaats van een verbanning van 5 dagen;
  - verbanning blijft alleen bij 3× weigeren binnen 7 dagen.
- **Huurmoorden** blijven tegen computerdoelwitten. **Geen premies op echte spelers bij de lancering**:
  - er is geen gevechtsmodel op de server;
  - de spelersgroep is klein, dus pesten raakt dezelfde paar mensen steeds;
  - het vraagt bescherming voor nieuwe spelers, kosten en een vervaltermijn (zoals Torn: 50% kosten, 7 dagen, nieuwe spelers
    beschermd).
  Zet het op de lijst voor na de lancering, eventueel alleen in de Pixelstad.
- **De seizoenslijst "Huurmoordenaars"** maakt huurmoorden toch sociaal, zonder dat spelers elkaar kunnen pesten.

### 3.8 Teksten (vast te leggen)

- Stad: "Elke twee dagen om 20:00 verschuift de macht. De laatste 24 uur is het oorlog."
- Lege stoel: "Don Aurelio leidt de familie nog. Versla hem in een duel en de stoel is van jou, tot iemand jou verslaat."
- Ranglijst: "Hier staan alleen echte spelers. De rivalen uit de onderwereld staan ernaast."

---

## 4. Wat eruit kan en wat moet blijven

**Eruit:**
- `S.npcs` met de groei in `main.js:23` en `news()`;
- `fwBoost` / `S.fwh` (de persoonlijke stand);
- `S.fr.lead` als enige bron van de leiding;
- de vermogen-lijst bij de lancering;
- 2^T in alle familieformules;
- `fwIncome`-regel "er bij het begin al bij zijn";
- de 5 dagen verbanning na één keer niet reageren;
- de VIP-afleiding uit codes in de ranglijstquery;
- de lokale-klokfuncties `fmDay`/`fmLeft` (wordt serverdag).

**Blijven:**
- de 12 families met lore, toelating, gesprek en perks;
- FAM_RANKS met eer;
- dagmissies;
- de oorlog met wijken op de zeshoekkaart, 6 rondes en timing;
- het duel om de leiding;
- de naijlformule van de stand;
- huurmoorden met methodes, gezocht en premiejagers (alle PvE);
- wraak als gebeurtenis;
- het podium en "nog X tot de volgende plek" op de ranglijst.

---

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Is de familiestand bij de lancering gedeeld (server) of blijft hij gesimuleerd?**
   - Advies: gedeeld, volgens 3.3. Het is één tabel, één taak per 48 uur en twee endpoints.
   - Risico zonder: twee vrienden in dezelfde familie zien een andere plek en een andere vijand. Het eerste forumbericht heet
     dan "de familie klopt niet", en "plek in de stad" verliest elke betekenis.
2. **Heeft een familie één echte Baas voor iedereen?**
   - Advies: ja. Er zijn stoelen in de databank, met een computerbaas als plaatshouder, een asynchroon duel en verval bij
     inactiviteit.
   - Risico zonder: tien spelers zijn openbaar "Baas van La Cupola". Het hoogste doel van het familiesysteem is dan een
     sticker die iedereen heeft.
3. **Gaan de computerrivalen uit de ranglijst, en komt er een seizoen van 4 weken?**
   - Advies: ja, allebei. Er komen 4 lijsten met buurtweergave, en de rivalen krijgen een eigen paneel met label en plafond.
   - Risico zonder: na een week staat een computer bovenaan die nooit stopt met groeien, iedere speler ziet een nepplek, en
     nieuwe spelers hebben niets meer te winnen.
4. **Gaan de familiebeloningen van 2^T naar een schaal die meegroeit met de klusbuit (3.5)?**
   - Advies: ja, en stem af met de specialist economie op `B_T`.
   - Risico zonder: Erven Morano betaalt ±€22 mln afdracht per dag plus €10 tot €20 mln per klus. De familie wordt een
     geldmachine die elke andere curve van het spel overbodig maakt.
5. **Huurmoorden of premies op echte spelers bij de lancering?**
   - Advies: nee. Houd het PvE en voeg een seizoenslijst voor huurmoordenaars toe. PvP-premies komen later, met de regels van
     Torn.
   - Risico als we het wel doen: zonder gevechtsmodel op de server is het te vervalsen. Bij een kleine bevolking pest één
     sterke speler alle beginners weg, precies in de weken dat we ze moeten vasthouden.
