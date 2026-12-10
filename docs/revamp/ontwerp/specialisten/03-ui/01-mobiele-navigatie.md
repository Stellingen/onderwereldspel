# 03-ui · 01 · Mobiele navigatie: van 19 pagina's naar vijf plekken

Specialisme: navigatiepatronen in mobiele spellen en apps (onderbalk, tabbladen, hub-en-spaak, zoeken, snelkoppelingen)
en hoe ze meeschalen naar desktop. Gelezen: BRIEF, 00-koers, inventaris 01/02/03/07 (UX-delen), `public/js/ui.js`,
het prototype in `ontwerp/proto/` (proto.js, schermen en shots), `specialisten/01-spel/09-eerste-uur.md` §3.7.
Een concept `03-ui-ux.md` staat er nog niet; ik toets daarom het prototype.

## 1. Wat de beste praktijk is

| # | Regel | Waarom, voor dit spel | Bron |
|---|---|---|---|
| 1 | Telefoon: **onderbalk met 3 tot 5 vaste bestemmingen**, altijd zichtbaar, met icoon én woord. | Bij meer dan vijf worden de knoppen te smal; een onderbalk ligt in het duimgebied. | [Android: Layouts and navigation patterns](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns), [NN/g: Mobile navigation patterns](https://www.nngroup.com/articles/mobile-navigation-patterns/) |
| 2 | **Geen "Meer"-knop** als verzamelbak. | Wat achter "Meer" of een hamburger zit, wordt veel minder gevonden en later gebruikt (44% tegen 89% gebruik van de navigatie in de NN/g-test). | [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars) ("Avoid overflow tabs"), [NN/g: Hamburger menus hurt UX](https://www.nngroup.com/articles/find-navigation-mobile-even-hamburger/) |
| 3 | **Tabknoppen niet verbergen of uitzetten**; een lege of dichte sectie legt uit waarom. | Knoppen die komen en gaan maken de balk onvoorspelbaar; spiergeheugen gaat verloren. | Apple HIG: Tab bars |
| 4 | Elke tab **onthoudt zijn eigen plek**; nogmaals tikken op de actieve tab gaat terug naar het begin en bovenaan. | Spelers springen tussen klus, bank en casino; ze moeten terugkomen waar ze waren. | Apple HIG: Tab bars |
| 5 | **Badges spaarzaam**: alleen voor wat echt aandacht vraagt, één vaste kleur. | Te veel bolletjes en ze betekenen niets meer. Clash Royale houdt rood alleen voor meldingen. | Apple HIG: Tab bars; [The Rookies: UX breakdown of Clash Royale](https://www.therookies.co/blog/education/game-design-ux-best-practices-detailed-breakdown-of-clash-royale) |
| 6 | Tweede niveau als **één rij tabs zonder scrollen**, korte labels, actieve tab met twee kenmerken (streep + vet). | Tabs die buiten beeld schuiven worden gemist; twee rijen tabs onder elkaar verwarren. | [NN/g: Tabs, used right](https://www.nngroup.com/articles/tabs-used-right/) |
| 7 | **Hub-en-spaak** alleen waar een speler per bezoek één taak doet (instellingen, account, familie). | Een hub kost een extra stap, maar werkt goed bij losse taken. | NN/g: Mobile navigation patterns |
| 8 | Hoofdacties en navigatie **onderin**; sluitknoppen niet alleen rechtsboven. | 49% bedient de telefoon met één hand; ±75% van de aanrakingen is met de duim. | [Smashing: The Thumb Zone (Hoober, Clark)](https://www.smashingmagazine.com/2016/09/the-thumb-zone-designing-for-mobile-users) |
| 9 | Groter scherm: dezelfde bestemmingen als **zijbalk**, niet een ander menu. Geen onderbalk op desktop. | Eén structuur, twee vormen; spelers die wisselen tussen telefoon en pc zoeken niets opnieuw. | Apple HIG: [Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars), Android: [Build adaptive navigation](https://developer.android.com/develop/adaptive-apps/guides/build-adaptive-navigation) |
| 10 | **Onderdelen vrijspelen** in de volgorde waarin je ze nodig hebt, en uitleggen op het moment dat ze opengaan. | Wat zichtbaar is, denkt een speler nu te moeten gebruiken. | [Game Developer: Examining gating in game design](https://www.gamedeveloper.com/design/examining-gating-in-game-design) |
| 11 | Raakvlak minstens 44 × 44 px (WCAG 2.5.8 vraagt 24 px als ondergrens). | Duimen op een bewegend scherm. | [WCAG 2.2, 2.5.8 Target Size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) |

Spellen als Clash Royale en Brawl Stars doen hetzelfde: een vaste balk van vijf, ingedeeld naar wat de speler wil
(vechten, winkel, kaarten, sociaal), niet naar de systemen in de code. Dat is de kern van dit advies.

## 2. Toets

### Huidige code (`public/js/ui.js`)
**Goed, houden als idee**
- `todoItems()` (ui.js:222): een lijst "wat staat klaar" met prioriteit. Dit is precies "altijd zien wat je nu kunt doen".
- `navHint()` (ui.js:130): per bestemming één regel status ("84 energie", "Vast, 4:12"). Goed voor de zijbalk.
- `MS_FIND` en `MS_PAGE_K` (ui.js:162-199): zoeken op wat je *doet* (kliniek, roulette), niet alleen op paginanaam.
- `setHTML` dat scrollpositie bewaart (ui.js:87).

**Fout of zwak**
- **19 pagina's (20 met `lid`) in zes gekleurde groepen** (ui.js:56, 64). Op 1440 × 900 valt de zijbalk na "Auto's" uit beeld:
  Familie, Wapens, Outfit, Bajes en Politie staan onder de vouw (shot `d_03_crimes.png`, `d_13_bank.png`).
- **Onderbalk Dashboard, Misdaden, Auto's, Casino + Meer** (ui.js:122): Auto's is geen hoofdtaak, en 15 van de 19 pagina's
  zitten achter "Meer". Bank, Training en Familie, die je dagelijks nodig hebt, zijn twee tikken ver.
- **Groepsnamen zijn code-indeling**: "Leven", "Macht", "Overig". Een speler zoekt Wapens niet onder Macht en Politie niet onder Overig.
- **Bajes is een pagina**, terwijl het een toestand is: je kunt naar "Bajes" navigeren als je vrij bent (leeg scherm) en
  vanuit de cel naar Misdaden (waar alles dicht is).
- **Vastgoed op drie plekken** (inventaris 02 §5): woning kopen bij Verblijf, verkopen bij Bezit, fonds bij de bank.
- **Dubbele statusplekken**: crumb, zijbalk-hint, rechterkolom (dossier, snelle klus, logboek, top 5), topbalk en dashboard
  tonen dezelfde getallen.
- **Elke seconde** worden `renderNav()` en het hele "Meer"-blad opnieuw opgebouwd (inventaris 01 §6).
- **Lagen over lagen bij de start**: in alle 34 telefoonshots van de rondgang (`m_*.png`) staat het startoutfit-venster over de
  pagina, op desktop de rondleiding van 16 stappen over het dashboard (`kar-shots/07`). De navigatie is dan onbereikbaar.
- Navigatie in hoofdletters met letterafstand: slecht leesbaar, en NN/g raadt hoofdletters in tabs af.

### Prototype (`ontwerp/proto/`)
**Goed**: vijf bestemmingen Start, Straat, Geld, Casino, Jij (proto.js:9-15); dezelfde vijf als zijbalk vanaf 1024 px met alleen
de huidige groep uitgeklapt; HUD met geld, energie, gezocht en een bel; doelstrook onder de HUD; "Doe deze klus" als eerste
kaart op Start. Dit is de juiste richting en ik bouw erop voort.

**Zwak**
- **Straat heeft vijf subtabs die op 390 px niet passen**: "Huurmoorde" valt af (shot `misdaden-390.png`). Daaronder staat nog
  een tweede rij keuzes (Kan nu / Beste kans / Alles): twee rijen tabs onder elkaar.
- **Jij heeft zes subonderdelen** (karakter, conditie, familie, ranglijst, lid, instellingen): als tabs past dat nooit.
- **Geen plek** voor Verblijf, Bajes, Politiebureau en (los) Wapens. Die moeten ergens heen.
- Geld opent op Bank; een speler wil eerst weten wat hij heeft en wat erbij komt (de kaart "Je geld" op Start bewijst dat).
- Geen zoekfunctie meer, en op desktop geen vaste plek voor "wat kan ik nu doen" buiten Start.

## 3. Aanbevelingen: de definitieve navigatiestructuur

### 3.1 Vijf bestemmingen, overal dezelfde

| Tab | Icoon | Tweede niveau | Vorm | Opent op |
|---|---|---|---|---|
| **Start** | huis | geen | één pagina | `#start` |
| **Straat** | lantaarn | Klussen · Werk · Auto's · Huurmoord | tabs (max 4) | Klussen |
| **Geld** | biljet | Overzicht · Bank · Bezit · Witwassen | tabs (max 4) | Overzicht |
| **Casino** | dobbelsteen | Spellen · Je kaart | tabs (2) + zaal | Spellen |
| **Jij** | persoon | Uitrusting · Conditie · Familie · Ranglijst · Lidmaatschap · Account | hub (lijst) | hublijst |

Regels die dit vasthouden:
- **Nooit meer dan vier tabs op het tweede niveau.** Komt er iets bij, dan gaat het in een bestaand onderdeel of in de hub van Jij.
- **Nooit een derde rij tabs.** Filters binnen een tab (Kan nu / Beste kans / Alles) worden één keuzeknop "Toon: kan nu ▾"
  rechts naast de paginakop, of een sorteerkeuze in de lijst.
- **Jij is een hub** (NN/g regel 7): een lijst van zes rijen met icoon, naam en één statusregel. Je komt er per bezoek voor één
  taak (kleren wisselen, trainen, familie). Op desktop staan dezelfde zes als sub-items in de zijbalk.
- **Huurmoord** bestaat als tab pas vanaf de rang waarop het opengaat. Tot dan staat de tab er niet, maar onder de tabs staat
  "Hierna: Huurmoord, vanaf Huurling" (regel 10). Dit is de enige tab die verschijnt; hij komt erbij en gaat nooit meer weg.

### 3.2 Waar elk van de oude pagina's terechtkomt

| Oud (`PAGES`) | Nieuw | Opmerking |
|---|---|---|
| `dash` Dashboard | **Start** | "Nu te doen"-lijst, beste klus, je geld, voortgang. Rondleiding en beginnersdossier vervallen (09-eerste-uur). |
| `verblijf` Verblijf | gesplitst: **Jij › Conditie** (rusten, kliniek) en **Geld › Bezit › Woningen** (kopen, verkopen, inrichten) | Onderduiken gaat naar het gezocht-blad (3.4). Zo staat al het vastgoed op één plek. |
| `crimes` Misdaden | **Straat › Klussen** | Tab heet "Klussen": zo noemt de speler het ook. |
| `hits` Huurmoorden | **Straat › Huurmoord** | Vrij te spelen; bendegevecht (`feud`) staat als rode kaart bovenaan Start. |
| `cars` Auto's | **Straat › Auto's** | Garage, heler, bestellingen. |
| `casino` Casino | **Casino › Spellen** | Een lopend spel is een volledig scherm (3.5). |
| `biz` Bezit | **Geld › Bezit** | Binnen: Zaken · Woningen · Panden als keuzeknop, geen extra tabrij. |
| `shop` Wapens | **Jij › Uitrusting** | Wapens, vervoer en kleding zijn allemaal "wat je bij je hebt" met voordelen en nadelen. Eén scherm met vakken. |
| `look` Outfit | **Jij › Uitrusting** | Kleding in dezelfde vakken; "Uiterlijk aanpassen" opent de karaktermaker. |
| `skills` Training | **Jij › Conditie** | Trainen bovenaan, lopende trainingen met aftelklok. |
| `werk` Werk en dealen | **Straat › Werk** | Klusjes en dealen als twee blokken op één pagina. |
| `relax` Ontspannen | **Jij › Conditie** | Onder trainen: "Bijkomen" (ontspannen, rusten, kliniek). Ook bereikbaar via het energieblad. |
| `bank` Bank | **Geld › Bank** | Sparen, deposito, beleggen. Vastgoedfonds blijft hier (het is een fonds, geen pand). |
| `wit` Witwassen | **Geld › Witwassen** | |
| `fam` Families | **Jij › Familie** | Familiemissies komen als regels in "Nu te doen" op Start. |
| `jail` Bajes | **geen pagina meer: toestand** | In de cel wordt de tab Straat de tab **Cel** (icoon tralies, rode stip) en toont borg, ontsnappen en werken in de cel. |
| `politie` Politiebureau | **gezocht-blad** (3.4) en **Geld › Overzicht** | Open dossiers en in beslag genomen geld staan in het blad onder de gezocht-knop; beslag ook als regel bij Geld. |
| `rank` Ranglijst | **Jij › Ranglijst** | Je eigen plek ook in de hubregel ("#13 van 412"). |
| `profiel` Profiel | **Jij › Account** | Codes, privacy, uitloggen. Rangbeloning claimen wordt een regel in "Nu te doen" en een melding. |
| `lid` Lidmaatschap | **Jij › Lidmaatschap** | Op desktop ook onderin de zijbalk, naast "Naar de stad" en "Verhaal". |

### 3.3 Altijd zien wat je nu kunt doen: drie lagen

1. **HUD bovenaan** (elk scherm): portret met XP-ring, geld (wit, met zwart eronder), energie, gezocht, bel. Elk vak is een knop
   die een blad opent met *wat je eraan kunt doen* (3.4). Gezondheid verschijnt als rode streep in het energievak zodra die
   onder 60% zakt; daarboven is hij niet relevant genoeg voor HUD-ruimte.
2. **Doelstrook** onder de HUD: altijd precies één regel, de huidige opdracht van Mo of het rangdoel ("Word Straatschoffie,
   nog 160 XP ›"). Tik opent waar je het doet.
3. **"Nu te doen"-lijst**: op Start bovenaan (max 3 regels op 390, de rest achter "Alles tonen"); vanaf 1280 px als vaste
   rechterkolom op elk scherm behalve Casino en een lopend spel.

Volgorde van de lijst (vervangt `todoItems()`), hoogste eerst, gelijke soort op tijd:

| Prio | Soort | Voorbeelden | Badge op tab |
|---|---|---|---|
| 1 | **Moet nu** | in de cel, aanhouding, bendegevecht, familie onder vuur | rode stip met getal op de tab waar het hoort |
| 2 | **Gaat verloren** | energie vol, dossier met termijn, deposito afgelopen | messing stip |
| 3 | **Ophalen** | training klaar, kas van de zaak, rangbeloning, terugbetaling casino | messing stip |
| 4 | **Kan nu** | auto zoeken, upgrade betaalbaar, familiemissie | geen |
| 5 | **Advies** | zwart geld wassen, wit geld naar de bank | geen |

Badge-regels: per tab hooguit één badge; rood alleen bij prio 1, met een getal; messing stip voor prio 2 en 3; nooit een badge
voor reclame of lidmaatschap. De bel telt alleen ongelezen meldingen. Start krijgt nooit een badge: daar sta je al.

### 3.4 Bladen als snelkoppeling (van onderen, één duim)

| Knop | Blad toont | Acties in het blad |
|---|---|---|
| Energie | energie, gezondheid, wanneer vol | Rusten, Ontspannen (top 3 die nu kunnen), Kliniek, "Alles bij Conditie ›" |
| Gezocht | sterren, wat het betekent, open dossiers, beslag | Onderduiken, Omkopen, Dossier afhandelen, Geld terugeisen |
| Geld | wit, zwart, bank, vandaag erbij/eraf | Storten, Opnemen, Witwassen ›, Naar Geld › |
| Portret | rang, level, XP, wat de volgende rang opent | Naar Uitrusting, Naar Ranglijst |
| Bel | meldingen per dag | Alles gelezen; elke melding linkt naar de plek |

Een blad sluit met omlaag vegen, tik op de achtergrond, Esc, of de knop "Sluiten" **onderin** (regel 8).

### 3.5 Volledig scherm: wanneer de onderbalk weg mag
Alleen in **minigames, een casinoronde en de karaktermaker**. Daar staat linksboven "Stoppen" en onderin de spelknoppen;
na afloop kom je terug op de plek waar je vandaan kwam. Uitslagvensters zijn bladen, geen nieuwe pagina's.
De eerste start (maker → eerste klus) is één doorlopende reeks; daarna nooit meer een venster dat de navigatie afdekt bij het
openen van het spel. Meldingen ("Startoutfit aangetrokken") gaan naar de bel, niet in een venster.

### 3.6 Adressen en terugknop

`#start`, `#straat/klussen`, `#straat/werk`, `#straat/autos`, `#straat/huurmoord`, `#cel`, `#geld`, `#geld/bank`, `#geld/bezit`,
`#geld/witwassen`, `#casino`, `#casino/<spel>`, `#casino/kaart`, `#jij`, `#jij/uitrusting`, `#jij/conditie`, `#jij/familie`,
`#jij/ranglijst`, `#jij/lid`, `#jij/account`. Bladen zijn geen adres (terugknop sluit ze wel: `history.pushState` bij openen).

```js
// oude adressen blijven werken (bladwijzers, links in teksten en meldingen)
const OUD = {dash:'start',crimes:'straat/klussen',werk:'straat/werk',cars:'straat/autos',hits:'straat/huurmoord',
  jail:'cel',bank:'geld/bank',biz:'geld/bezit',wit:'geld/witwassen',casino:'casino',verblijf:'jij/conditie',
  skills:'jij/conditie',relax:'jij/conditie',shop:'jij/uitrusting',look:'jij/uitrusting',fam:'jij/familie',
  rank:'jij/ranglijst',profiel:'jij/account',lid:'jij/lid',politie:'start?blad=gezocht'};
const laatste = {straat:'klussen', geld:'', casino:'', jij:''};   // per tab onthouden (regel 4)
function tikTab(t){ if (huidigeTab===t) { naar(t); scrollTo(0,0); } else naar(t + (laatste[t] ? '/'+laatste[t] : '')); }
// cel: tab 'straat' tekent als 'Cel' zolang inJail(); #straat/* stuurt door naar #cel en omgekeerd na vrijlating
```

### 3.7 Meeschalen

| Breedte | Hoofdnavigatie | Tweede niveau | HUD | "Nu te doen" |
|---|---|---|---|---|
| < 1024 px | onderbalk 5 knoppen, 56 px + `safe-area-inset-bottom` | tabrij onder de paginakop, gelijke breedte | 2 rijen: waarden, doelstrook | op Start |
| 1024 tot 1279 | zijbalk 232 px, huidige tab uitgeklapt | sub-items in de zijbalk én tabrij boven de inhoud | 1 rij, doel erin | op Start |
| ≥ 1280 | zijbalk 232 px | idem | 1 rij | rechterkolom 300 px op elk scherm (niet Casino) |

Een aparte rail voor tablets (600 tot 1023) is niet nodig: de onderbalk werkt tot 1023 prima met vijf knoppen.
Inhoud maximaal 1120 px breed, gecentreerd in wat overblijft.

Onderbalk: vijf knoppen van gelijke breedte (78 px bij 390), icoon 24 px, label 12 px in gewone letters (geen hoofdletters).
Actief: gevuld icoon, messingkleur en een streep van 3 × 24 px erboven (twee kenmerken, regel 6). Tabs tweede niveau: 44 px
hoog, labels max 10 tekens ("Huurmoord", "Witwassen"), 15 px, vet en streep als actief.

Toetsen op desktop: `1` tot `5` voor de tabs, `/` voor zoeken, `Esc` sluit een blad. Uit zolang een tekstveld focus heeft of
een minigame loopt (die vangt zelf de toetsen af, techniek 10).

### 3.8 Zoeken
Zoeken blijft, als vangnet en voor snelle spelers: een veld bovenaan de hub **Jij** en bovenaan de zijbalk (desktop, `/`).
Index = alle bestemmingen + `MS_FIND`-achtige acties ("Kliniek", "Roulette", "Codes inwisselen"). Dichte onderdelen worden
gevonden met de reden: *"Huurmoord: gaat open bij Huurling"*. "Laatst bezocht" vervalt: met vijf vaste plekken is het overbodig.

### 3.9 Schetsen

**390 px, Start** (vrij)
```
┌──────────────────────────────────────┐
│ (◔)  € 12.450    ⚡ 84/100   ★○○○○  🔔3│ HUD 56 px, elk vak een knop
│      zwart 3.100  ▬▬▬▬▬▬▬            │
├──────────────────────────────────────┤
│ ⚑ Mo: steel een fiets bij Centraal  ›│ doelstrook 44 px
├──────────────────────────────────────┤
│ Nu te doen                           │
│ ● Energie vol          Doe een klus ›│ prio 2
│ ● Training klaar            Ophalen  │ prio 3
│ ○ Auto zoeken                      › │ prio 4      Alles tonen (4)
│ ┌──────────────────────────────────┐ │
│ │ Fietsen jatten bij Centraal       │ │
│ │ 62% kans · € 80 tot € 140 · ⚡ 8   │ │
│ │ [   Doe deze klus   ] [Alle klussen]│ │
│ └──────────────────────────────────┘ │
│ Je geld  € 95.550   +€ 412 per uur  ›│
│ Loopjongen 4/5  ▬▬▬▬▬▬▬▬░░░  68%     │
├──────────────────────────────────────┤
│  ⌂      🏮•     ▭      ⚄      ☺      │ onderbalk 56 px + veilige rand
│ Start  Straat  Geld  Casino   Jij    │
└──────────────────────────────────────┘
```

**390 px, Straat › Klussen** en **in de cel**
```
│ HUD + doelstrook                     │   │ HUD + doelstrook                     │
│ Klussen  Werk  Auto's  Huurmoord     │   │ Je zit vast · nog 4:12               │
│ ▔▔▔▔▔                                │   │ [ Borg € 1.200 ] [ Ontsnappen ]      │
│ Klussen            Toon: kan nu ▾    │   │ Werken in de cel: € 40, 30 s eerder  │
│ ── Straatwerk ─────────── level 2    │   │ Wat je wel kunt: bank, casino, jij   │
│ Fietsen jatten …        62% kans  ›  │   │                                      │
│  ⌂   🏮   ▭   ⚄   ☺                  │   │  ⌂   ▥●1  ▭   ⚄   ☺                  │
│     Straat                           │   │      Cel                             │
```

**390 px, Jij (hub)**
```
│ [🔍 Zoek: kliniek, roulette, codes ]  │
│ 👕 Uitrusting      +4% inkomen, 1 nadeel ›│
│ 🏋 Conditie         1 training klaar  ● ›│
│ 👥 Familie          De Nieuwe Garde 2/5 ›│
│ 🏆 Ranglijst        #13 van 412        ›│
│ ♛ Lidmaatschap     Gratis             ›│
│ ⚙ Account          codes, privacy     ›│
│ ─ Naar de stad (VIP)   ─ Verhaal       │
```

**1440 px, Straat › Klussen**
```
┌────────────┬───────────────────────────────────────────────────────────┬──────────────┐
│ Onderwereld│ (◔) Loopjongen │ € 12.450 │ 🏛 € 80.000 │ ⚡ 84/100 │ ★ licht │ ⚑ Word Straatschoffie › │🔔│
│ [🔍 Zoek  /]├───────────────────────────────────────────────────────────┼──────────────┤
│ ⌂ Start    │ Klussen  Werk  Auto's  Huurmoord                          │ Nu te doen   │
│ 🏮 Straat ●│ ▔▔▔▔▔▔                                                    │ ● Energie vol│
│   Klussen ◀│ Klussen                               Toon: kan nu ▾      │ ● Training   │
│   Werk     │ ┌────────────────────┐ ┌────────────────────┐             │   klaar      │
│   Auto's   │ │ Fietsen jatten     │ │ Zakkenrollen Dam   │             │ ○ Auto zoeken│
│   Huurmoord│ │ 62% · € 80-140 · 8 │ │ 71% · € 40-90 · 5  │             │──────────────│
│ ▭ Geld     │ └────────────────────┘ └────────────────────┘             │ Loopt nog    │
│ ⚄ Casino   │   (inhoud max 1120 px, raster 2 kolommen)                 │ Deposito 3u12│
│ ☺ Jij      │                                                           │ Was 41 min   │
│            │                                                           │              │
│ ▦ Naar de stad  VIP                                                    │              │
│ ▯ Verhaal  │                                                           │              │
│ ♛ Gratis · Bekijk VIP                                                  │              │
└────────────┴───────────────────────────────────────────────────────────┴──────────────┘
  232 px                         flexibel                                     300 px
```
Zijbalk: vijf hoofdregels van 44 px, alleen de huidige uitgeklapt (max 6 sub-regels van 36 px): hoogste stand 5×44 + 6×36 +
zoeken + voet = ±640 px, dus past zonder scrollen op 768 px hoogte. Rechts van elk hoofditem de badge; op hover de statusregel
uit `navHint()` als tooltip.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: `PAGES`/`NAV_GROUPS` met zes groepen en zes kleuren (ui.js:56, 64); de groepskleur per pagina (`applySection`,
`--sec`); kruimelpad (`crumbHtml`); `navMe` met dashboardvak en ranglijst/profiel-duo; de onderbalk met Auto's en "Meer"
(`MBAR`, `MSHORT`, `renderMbar`, `#msheet`); "Laatst bezocht" (`msRecent`, `ow_recent`); de oude rechterkolom (dossier,
snelle klus, logboek, top 5); Bajes en Politiebureau als pagina; de rondleiding over de navigatie heen; hoofdletters in de navigatie;
het elke seconde opnieuw opbouwen van menu en blad.

**Blijven (als logica, nieuw gebouwd)**: `todoItems()` → `nuTeDoen()` met de prioriteiten van 3.3; `navBadges()` → één
badge per tab volgens de regels; `navHint()` → statusregel in de Jij-hub en zijbalk-tooltip; `MS_FIND`/`MS_PAGE_K` → zoekindex;
de toestand "in de cel" uit `inJail()`; scrollbehoud van `setHTML`. De vijf bestemmingen, HUD en doelstrook uit het prototype.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Vijf vaste tabs vanaf de eerste seconde, of een balk die meegroeit (09-eerste-uur §3.7)?**
   Advies: de vijf staan er altijd (Apple: tabs niet verbergen); wat meegroeit is de inhoud *binnen* een tab. Een dichte tab
   (Casino vóór Loopjongen) opent een korte uitleg met wat er nodig is en een knop naar de klus die je daar brengt.
   Risico als we het niet doen: knoppen die verschuiven als er een bijkomt; spelers tikken op de verkeerde plek en de
   ingroei moet later alsnog worden omgebouwd naar een vaste balk.
2. **Wapens en kleding samen onder Jij › Uitrusting, of Uitrusting onder Straat (zoals het prototype)?**
   Advies: onder Jij. Straat houdt zo vier tabs die passen op 390 px; kleding en wapens hebben hetzelfde soort voordelen en
   nadelen en horen in één scherm met vakken. Vanuit een klus linkt "Beter wapen nodig?" direct naar het vak.
   Risico: vijf tabs onder Straat schuiven buiten beeld (nu al zichtbaar in `misdaden-390.png`) en Huurmoord wordt gemist.
3. **Bajes als toestand (tab Straat wordt Cel) in plaats van een pagina.**
   Advies: ja. De speler ziet meteen waarom klussen niet kunnen en wat hij eraan doet; andere tabs blijven werken.
   Risico: een lege Bajes-pagina voor vrije spelers en een Misdaden-pagina vol dichte knoppen voor wie vastzit.
4. **Rechterkolom "Nu te doen" vanaf 1280 px op elk scherm.**
   Advies: ja, het is het antwoord op "altijd zien wat je nu kunt doen" op desktop, en vervangt vier losse blokken van nu.
   Risico: op desktop moet de speler steeds naar Start om te zien wat er klaarstaat; de brede schermruimte blijft leeg (`start-1440.png`).
5. **Geld opent op Overzicht in plaats van Bank; al het vastgoed onder Geld › Bezit.**
   Advies: ja. Overzicht toont wit, zwart, bank, belegd, beslag en "per uur erbij", met knoppen naar de drie tabs; woningen
   kopen, verkopen en inrichten staan bij Bezit.
   Risico: vastgoed blijft op drie plekken (inventaris 02 §5) en de speler weet niet waar zijn geld zit.
