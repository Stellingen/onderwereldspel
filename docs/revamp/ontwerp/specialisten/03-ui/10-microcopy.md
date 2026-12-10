# Specialist 03-ui/10: microcopy (korte teksten in de interface)

Vakgebied UI en UX van het klikspel. Er is nog geen `ontwerp/03-ui-ux.md`. Ik bouw daarom voort op de stijlgids in
`ontwerp/08-website-teksten.md` §6 en §9, en dit advies is daar de spelkant van. Ik heb steekproeven genomen uit `ui.js`,
`data.js`, `state.js`, `actions.js`, `arrest.js`, `crimegames.js`, `lid-data.js`, `pages/{autos,bank,bezit,casino,dealen,misdaden}.js`
en `stad/*.js`.

## 1. Beste praktijk, toegespitst op dit spel

1. **Een foutmelding zegt wat er mis is en wat je nu kunt doen**, in gewone woorden, zonder de speler de schuld te geven en
   zonder grap. Zet de melding dicht bij de oorzaak. Een toast is voor kleine dingen, een venster voor ernstige
   (NN/g, *Error-Message Guidelines*, https://www.nngroup.com/articles/error-message-guidelines/ en
   *Hostile error messages*, https://www.nngroup.com/articles/hostile-error-messages/).
2. **Een knop zegt wat hij doet, met een werkwoord.** Gebruik voor hetzelfde altijd hetzelfde woord, en in een venster
   hetzelfde werkwoord als in de titel. Uitroeptekens alleen bij een felicitatie. Hoofdletter alleen aan het begin
   (Material Design, *Writing*, https://m1.material.io/style/writing.html; NN/g, *UI copy*, https://www.nngroup.com/articles/ui-copy/).
3. **In een bevestiging herhaalt de tekst de titel niet.** De tekst zegt wat je kwijtraakt en of het terug kan. De knoppen
   noemen beide uitkomsten (Splunk Style Guide, *Confirmation dialog box text*,
   https://help.splunk.com/en/splunk-style-guide/ui-text-guidelines/confirmation-dialog-box-text).
4. **Nederlandse software zegt je, niet u.** Knoppen staan in de onbepaalde wijs ("Opslaan", "Geld storten").
   (Microsoft, *Dutch Style Guide*, https://download.microsoft.com/download/e/8/f/e8f04dd4-591e-46e9-a076-e49a8c8c75e4/nld-nld-StyleGuide.pdf).
5. **Bedragen en getallen**: in het Nederlands is de komma het decimaalteken en de punt het scheidingsteken voor
   duizendtallen. De Taalunie adviseert een spatie na €
   (Taaladvies, *euro / EUR / €*, https://www.vlaanderen.be/team-taaladvies/taaladviezen/euro-eur-eu;
   *Decimale getallen*, https://www.vlaanderen.be/team-taaladvies/taaladviezen/decimale-getallen-notatie-decimaalteken-komma-punt).
   Het liggend streepje is in het Nederlands een zeldzaam leesteken. Een mens zet het hooguit bij een uitweiding
   (Taaladvies, *liggend streepje*, https://www.vlaanderen.be/taaladvies/taaladviezen/liggend-streepje-koppelteken).
6. **Schrijf op B1-niveau**: korte zinnen, gewone woorden, actief, en de speler is het onderwerp (Stichting Lezen &
   Schrijven, *Lekker Duidelijk*, https://www.lezenenschrijven.nl/sites/default/files/2025-10/202510_LES_checklist_LekkerDuidelijkSchrijven_V6.pdf;
   Onze Taal, *Duidelijk schrijven*, https://onzetaal.nl/taalloket/thematisch-taaladvies/duidelijk-schrijven).
7. **Tekst die naar AI klinkt** herken je aan het gedachtestreepje, de drieslag, "niet alleen ... maar ook", opgeblazen
   woorden en emoji. Dit staat in de redactierichtlijn van Wikipedia ("Signs of AI writing", besproken op
   https://techcrunch.com/2025/11/20/the-best-guide-to-spotting-ai-writing-comes-from-wikipedia/ en
   https://flowingdata.com/2025/10/20/signs-of-ai-writing-on-wikipedia/).
8. **Tekst in een spel moet je kunnen lezen in de tijd die je krijgt.** Een uitslag blijft staan tot je klikt. Geef
   betekenis nooit alleen met kleur (Xbox Accessibility Guideline 101,
   https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101).
9. **Laat een machine de regels controleren.** Een linter met een lijst verboden woorden en vervangingen werkt in de
   praktijk het best (Vale, *substitution* en *existence*, https://docs.vale.sh/checks/substitution). Spelling controleer
   je met de vrije woordenlijst van OpenTaal (https://www.opentaal.org).

## 2. Toets: wat goed is en wat niet

**Goed.** De toon is meestal kort en Nederlands. Er staat bijna geen u in en weinig Engels in zinnen. Bedragen gaan
overal door één functie, `fmt` in `data.js:4` (`nl-NL`, punt voor duizendtallen). Sommige meldingen zijn al menselijk:
"Mislukt. Een omstander belde 112, maar je bent op tijd weggekomen." (`pages/autos.js`), en ook de zoekmelding
"Niets gevonden voor ... Probeer een ander woord" (`ui.js`). Voor High roller is de schrijfwijze al vrijwel gelijk:
147 keer "High roller", 0 keer "High Roller".

**Fout of zwak.**

| # | Wat | Waar | Waarom |
|---|---|---|---|
| 1 | Termen door elkaar: "cel" 80×, "bajes" 49×, "gevangenis" 12×; "Misdaden" in het menu tegenover "klus" in de tekst; "familiemissie" in het klikspel terwijl 08 §6.5 "missie" alleen voor de Pixelstad gebruikt | `ui.js:56`, `arrest.js:82`, families | De speler denkt dat het om twee verschillende dingen gaat |
| 2 | Engels in de tekst die de speler ziet: Cashback, level, upgrade, seed, skin, scam, Claim, cred, Max level, Dashboard, Outfit (menu) | `caskaart.js`, `bezit.js`, `bank.js`, `autos.js`, `ui.js:56` | Verboden door BRIEF §11 en 08 §6.4 |
| 3 | Tijd als "4m 05s" (Engelse afkortingen) | `state.js:305` `fmtTime`, ook in `arBanMsg` | In het Nederlands is het "4:05" of "4 minuten" |
| 4 | Liggend streepje als bereik "€1.000–€5.000", als lege waarde "—" en als "nee" in de ledentabel (21×) | `ui.js:297`, `ui.js:304`, `lid-data.js` | Verboden teken. Een schermlezer leest het voor als "streepje" |
| 5 | Min als koppelteken "-€10" naast echte min "−" | `actions.js` slot, `bank.js` | Het ene minteken is anders dan het andere |
| 6 | Foutmeldingen zonder uitweg: "Te moe", "Te weinig geld", "Wacht op nieuwe kopers" | `dealen.js`, `bajes.js`, `autos.js` | Er staat niet hoeveel je tekortkomt of wanneer het wel kan |
| 7 | Rekentaal op elke klus: "Professionaliteit 30% (Beginner) = 0,40 × vakmanschap ..." | `misdaden.js:110-114` | Niemand leest het. Toon de uitkomst en zet de berekening achter een knop |
| 8 | Bevestigen met "nog een keer klikken" en een toast | `bezit.js` (huis verkopen) | Je ziet niet wat je kwijtraakt. Dit gaat makkelijk mis op een telefoon |
| 9 | Veel uitroeptekens ("Promotie: je bent nu Dief! Claim ...", "Legendarische vondst: ...!") | `state.js`, `autos.js` | Als alles een uitroepteken krijgt, valt niets meer op |
| 10 | Spelling en samenstellingen: "Sloop-ervaring", "geüpgraded", "Je bent moe gelopen", "Het Autokerkhof" naast "het autokerkhof" | `autos.js`, `bezit.js` | Fouten waar een speler over struikelt |
| 11 | Punt aan het eind is willekeurig: "Borg betaald. Je bent netjes vrij" zonder punt, andere meldingen met | overal | Er is geen regel, dus elk bestand doet het anders |
| 12 | Drieslagen in data: "Klein, snel en makkelijk weg te gooien", "Te zwaar, te luid en ..." | `data.js:271`, `:571` | Inventaris 01 §8 noemt er zes |

**Terecht anders.** In de oplichtersminigame (`crimegames2.js:21-24`) zeggen de personages "u", omdat ze in het
gesprek iemand spelen. Dat moet blijven en komt op de uitzonderingenlijst.

## 3. Woordenlijst (één lijst voor klikspel, Pixelstad en website)

Dit is een aanvulling op 08 §6.5. Waar die tabel iets zegt, geldt die. Het bestand komt als `public/js/teksten/woorden.js`
in de repo, zodat het controlescript het kan lezen.

| Begrip | Zo | Niet zo | Opmerking |
|---|---|---|---|
| Een misdaad die je doet | **klus**, klussen; menu **Klussen** | misdaad (in het spel), crime | "misdaad" alleen als soortnaam op de site ("misdaadspel") |
| Opdracht in een verhaallijn | **missie** (alleen Pixelstad en verhaal) | quest | In het klikspel wordt familiemissie **familieklus** |
| Plek waar je vastzit | **de bajes**, menu **Bajes** | gevangenis, jail, cel als plek | |
| Je straf en je eigen ruimte | **cel**: "4 minuten cel", "rusten in je cel" | | Zo praat een Nederlander ("twee jaar cel") |
| Opgepakt worden | **gepakt** (uitslag), opgepakt (zin) | betrapt bij arrestatie | "Betrapt" blijft de uitslag van een minigame |
| Geld op zak | **contant**, "op zak" | cash | "Je hebt €340 contant" |
| Herkomst van geld | **zwart geld**, **wit geld**, **witwassen** | zwartgeld, black money | Zelfstandig naamwoord: "zwart geld" (los) |
| Lidmaatschap | Gratis, **VIP**, **High roller**, High rollers | High Roller, highroller, HR, Vip | Hoofdletters op een label regel je in CSS (`text-transform`). In de bron staat altijd "High roller" |
| Speltijd | **speldag**, "per speldag" | gamedag, /speldag in zinnen | "/speldag" mag in tabellen |
| Niveau van een vaardigheid of zaak | **niveau** ("Kalmte, niveau 3") | level, lvl, Max level | Hoogste stap: **hoogste niveau** |
| Iets verbeteren | **verbouwen** (zaak, huis), **verbeteren** | upgrade(n), geüpgraded | |
| Ervaring | **XP** als getal ("120 XP"), **ervaring** in zinnen | EXP | |
| Aanzien op straat | **straatcredit** | cred, respect | |
| Hoe bekend je bij de politie bent | **hitte** (0 tot 100) | heat | |
| Politie zoekt je actief | **gezocht**, "je wordt gezocht" | wanted, gezochtlijst | In de Pixelstad: sterren "Gezocht ★★" |
| Kans | **slaagkans**, "je kans" | succesrate, professionaliteit (in de UI) | |
| Opbrengst van een klus | **buit** | loot | |
| Kopen en verkopen van gestolen spullen | **heler**, **heling** | fence | |
| Casino | kast, tafel, inzet, **winst**, **geld terug** | cashback, jackpot, win | "Jackpot" alleen als naam van een prijs in een kast |
| Eerlijkheidscode van een ronde | **rondecode** | seed | |
| Uiterlijk dat je verzamelt | **uiterlijk**, kledingstuk, set | skin(s) | |
| Nepbelegging | **oplichterij**, nep | scam | |
| Eerste scherm | **Overzicht** | Dashboard | |
| Kleding | menu **Kleding**; outfit mag in zinnen | Look, Outfit (menu) | |
| Je poppetje | **personage**; karaktermaker | avatar, character | |
| Bezit | **zaak**, zaken, vestiging, woning | bedrijf (naast zaak), business | Kies "zaak", net als 08 |
| Ophalen van een beloning | **ophalen** | claimen, claim | |
| Opnieuw beginnen in de bajes | borg, ontsnappen, **geseponeerd** | | |

## 4. Schrijfregels

**Aanspreken.** Gebruik **je** (onbeklemtoond) en **jij** of **jouw** alleen als het nadruk heeft ("Jij bent aan zet").
Gebruik nooit u, behalve in de dialoog van een personage. **Jullie** gebruik je alleen voor de familie. **We**
gebruik je alleen voor de makers, en dat gebeurt in het spel bijna nooit.

**Knoppen.** Gebruik de onbepaalde wijs, maximaal drie woorden of ongeveer 20 tekens: "Geld storten", "Kluis kraken",
"Ophalen". Een prijs komt na een middenpunt: "Kopen · €1.200". Gebruik voor elke handeling steeds hetzelfde woord:
**Beginnen** (een minigame starten), **Nog een keer**, **Overslaan**, **Opgeven** (een minigame stoppen), **Sluiten**
(een venster sluiten zonder gevolg), **Terug** (naar het vorige scherm), **Annuleren** (een lopende handeling stoppen).
Gebruik nooit OK, Ja of Nee, en Start alleen op een Engels toetsenbordlabel.

**Meldingen (toasts).** Eerst wat er gebeurd is, dan het gevolg: "€500 gestort op je bank". Bestaat een melding uit één
zin, dan zet je er geen punt achter. Bij twee zinnen krijgen beide zinnen een punt. Geld erbij schrijf je als
"€500 erbij" of "+€500". Geld eraf schrijf je als "−€500", met een echt minteken (U+2212) en zonder spatie. Een melding
heeft hooguit 90 tekens. Is de tekst langer, dan hoort hij op een kaart.

**Foutteksten.** Begin met wat niet kan. Noem daarna hoeveel je tekortkomt of wanneer het wel kan. Sluit af met waar je
het oplost. Zo dus: "Je hebt 7 energie en dit kost 12. Over 5 minuten kan het." Niet zo: "Te moe". Geef nooit de speler
de schuld ("je deed het fout") en maak geen grap.

**Bevestigingen.** Vraag alleen bevestiging bij iets wat niet terug kan of veel kost. Dat is iets verkopen of opzeggen,
de familie verlaten, of meer dan de helft van je contant geld uitgeven. De titel is een vraag met een werkwoord:
"Villa verkopen?". De tekst zegt in hooguit twee zinnen wat je kwijtraakt, met getallen. De knoppen noemen beide
uitkomsten: "Verkopen voor €80.000" en "Houden". Iets goedkoops dat je terug kunt draaien krijgt geen vraag, maar wel
"Ongedaan maken" in de melding.

**Lege toestanden.** Elke lege toestand heeft drie delen: wat hier komt te staan, hoe je het vult, en één knop. Een
voorbeeld: "Je hebt nog geen zaak. De goedkoopste is een snackbar van €4.000." met de knop "Zaken bekijken".

**Uitslagkaarten.** Een uitslagkaart heeft drie regels:

1. Een kop van één of twee woorden.
2. De uitkomst met het bedrag en wat meetelde.
3. Eén knop.

Een uitroepteken komt alleen in de kop, en alleen als er echt iets gebeurt: Gepakt!, Ontsnapt!, Schone klus!,
Promotie!. Gewoon "Gelukt" en "Verloren" krijgen er geen. Een kaart heeft nooit alleen een kleur als betekenis: de kop
zegt het ook.

**Getallen en tijd.** Volg 08 §6.3. Een aftelling schrijf je als `m:ss` ("4:05"), vanaf een uur als `u:mm:ss`. In een
zin schrijf je de tijd voluit: "over 4 minuten", "nog 1 uur en 20 minuten". Afkortingen alleen op een smal label:
"4 min", "2 uur", "3 dagen", nooit "4m 05s". Een bereik schrijf je als "€1.000 tot €5.000". Grote bedragen op een
label worden "€1,7 mln", "€3 mld" (zie beslispunt 3). Percentages schrijf je zonder spatie, en in een zin als
"20% meer buit".

**Leestekens.** Gebruik geen — of –, behalve het minteken bij bedragen. Gebruik geen "!!", "?!" en "...". Het
weglatingsteken … gebruik je alleen bij laden ("Laden…"). Gebruik geen aanhalingstekens om nadruk te geven. Schrijf de
apostrof als ’ (auto’s), dat scheelt ook escapen in JavaScript. Een hoofdletter staat alleen aan het begin van een
zin, bij een rangnaam, bij een naam en bij een paginanaam uit het menu ("bij Witwassen"). Hoofdletters op een label
regel je in CSS.

**Wat niet naar een mens klinkt.** Dat zijn drieslagen, "niet alleen ... maar ook", "Klaar om ...?", "Duik in",
"ontdek", "naadloos", "moeiteloos", "Let op:" voor elke zin, "Kortom", emoji en twee dubbele punten in één melding.

## 5. Zestig voorbeelden (oud en nieuw)

`{x}` komt uit de code. "nieuw" betekent dat de tekst nu ontbreekt.

| # | Soort | Waar | Oud | Nieuw |
|---|---|---|---|---|
| 1 | knop | menu `ui.js:56` | Dashboard | Overzicht |
| 2 | knop | menu | Misdaden | Klussen |
| 3 | knop | menu | Outfit | Kleding |
| 4 | knop | casino | Nieuwe seed | Nieuwe rondecode |
| 5 | knop | casinokaart | Cashback claimen | Geld terug ophalen |
| 6 | knop | minigames | Start / Begin | Beginnen |
| 7 | knop | slot | Bonus verder afspelen | Bonus verder spelen |
| 8 | knop | bezit | Upgrade | Verbouwen · {prijs} |
| 9 | knop | overal | ↶ Ongedaan | Ongedaan maken |
| 10 | knop + titel | klus | Overslaan / title "Zonder spel: je kans is precies het percentage van deze klus. Geen bonus voor een schone klus." | Overslaan · {kans}% / "Zonder minigame. Je kans is {kans}% en je krijgt geen extra buit." |
| 11 | knop | profiel | Claim je beloning | Beloning ophalen |
| 12 | melding | `state.js` | Promotie: je bent nu Dief! Claim je beloning op je profiel. | Promotie! Je bent nu Dief. Je beloning staat op je profiel. |
| 13 | melding | `state.js` | Dief level 3: +2% extra buit | Dief, niveau 3: 2% meer buit |
| 14 | melding | `state.js` | Kalmte level 3 · Zen: +15% energie uit ontspannen, paniek loopt 20% langzamer | Kalmte niveau 3. Ontspannen geeft 15% meer energie en je raakt minder snel in paniek. |
| 15 | melding | `actions.js` | Code ABC: +€500 | Code ABC verzilverd: €500 erbij |
| 16 | melding | `actions.js` | Cashback: +€120 | Je krijgt €120 terug van het casino |
| 17 | melding | `actions.js` | Borg betaald. Je bent netjes vrij | Borg betaald. Je bent vrij. |
| 18 | melding | `actions.js` | Volledig opgelapt | De dokter heeft je opgelapt. Je bent weer helemaal fit. |
| 19 | melding | `main.js` | Uitgerust in de cel: +12 energie (vol) | Uitgerust in je cel: 12 energie erbij. Je tank is vol. |
| 20 | melding | `state.js` | Je bedrijven betalen uit: +€3.400 | Je zaken betalen uit: €3.400 erbij |
| 21 | melding | `bezit.js` | 3 upgrades voor €9.000 · +€450/speldag | 3 verbouwingen voor €9.000. Je verdient nu €450 meer per speldag. |
| 22 | melding | `bank.js` | Gekocht: ABC voor €2.000 | ABC gekocht voor €2.000 |
| 23 | melding | `autos.js` | Garage uitgebouwd: 8 plekken | Garage uitgebouwd. Er passen nu 8 auto’s in. |
| 24 | melding | `autos.js` | Sloop-ervaring: je bent nu Sloper. Minder schade, minder kosten. | Sloopervaring: je bent nu Sloper. Je maakt minder schade, dus slopen kost minder. |
| 25 | melding | `autos.js` | Golf afgeleverd bij de heler: +€4.000 · +3 cred | Golf afgeleverd bij de heler: €4.000 en 3 straatcredit |
| 26 | melding | `caskaart.js` | Nieuwe casinokaart: Goud! Hogere inzetten, langer spelen en meer cashback. | Nieuwe casinokaart: Goud. Je mag hoger inzetten en krijgt meer geld terug. |
| 27 | melding | `autos.js` | Legendarische vondst: Ferrucci! | Legendarische vondst: een Ferrucci |
| 28 | melding | `dashboard.js` | Verborgen. Terughalen kan onderaan het dashboard. | Blok verborgen. Je zet het terug onderaan het overzicht. [Ongedaan maken] |
| 29 | fout | `actions.js` | Te moe. Je hebt 12 energie nodig | Je hebt 7 energie en dit kost 12. Over 5 minuten kan het. |
| 30 | fout | `dealen.js` | Te moe | Te weinig energie. Over {wacht} heb je genoeg. |
| 31 | fout | `actions.js` | Niet genoeg contant geld | Je hebt €340 contant en dit kost €500. Neem geld op bij de bank. |
| 32 | fout | `bajes.js` | Te weinig geld | De borg is €2.000 en je hebt €800 op zak. |
| 33 | fout | `actions.js` | Je zit vast, geen gokken | In de bajes kun je niet naar het casino. Nog 4:05. |
| 34 | fout | `actions.js` | Minimale inzet is €10 | Je inzet moet minstens €10 zijn |
| 35 | fout | `bank.js` | De bank neemt geen zwart geld aan. Was het eerst wit (Witwassen). | De bank neemt geen zwart geld aan. Was het eerst wit bij Witwassen. |
| 36 | fout | `autos.js` | Wacht op nieuwe kopers | Er zijn nu geen kopers. Over 20 minuten komen er nieuwe. |
| 37 | fout | `autos.js` | Garage vol, verkoop eerst iets | Je garage is vol. Verkoop of sloop eerst een auto. |
| 38 | fout | `casino.js` | Mines speel je vanaf Dief (1.200 XP) | Mines kan vanaf Dief. Je hebt nog 300 XP nodig. |
| 39 | fout | `casino.js` | Wacht tot het spel klaar is | Even wachten, de ronde is nog bezig |
| 40 | fout | `arrest.js` | Locatieverbod voor Centraal: nog 4m 05s. | Je mag nog 4 minuten niet bij Centraal komen. |
| 41 | fout | `autos.js` | Je bent moe gelopen. Uitrusten: nog 4:05 | Je hebt je moe gelopen. Over 4:05 kun je weer zoeken. |
| 42 | fout | stad | Total loss! De motor is dood. Stap uit (F). | Total loss. Deze auto rijdt niet meer. Stap uit met F. |
| 43 | fout | nieuw (opslaan) | (geen melding) | Je voortgang is niet opgeslagen. Over 10 seconden proberen we het opnieuw. |
| 44 | bevestiging | `bezit.js` | Nog een keer klikken om Villa te verkopen voor €80.000 | **Villa verkopen?** Je krijgt €80.000. Terugkopen kost {prijs}. [Verkopen voor €80.000] [Houden] |
| 45 | bevestiging | families | Familie verlaten | **Familie verlaten?** Je eer bij {familie} raak je kwijt. Een nieuwe familie kiezen kan over {wacht}. [Verlaten] [Blijven] |
| 46 | bevestiging | `bank.js` | (direct opgezegd) Deposito opgezegd: €5.000 terug op je spaarrekening | **Deposito opzeggen?** Je krijgt €5.000 terug, zonder rente. [Opzeggen] [Laten staan] |
| 47 | bevestiging | nieuw (lid) | (bestaat niet) | **Lidmaatschap opzeggen?** Je blijft High roller tot {datum}. Daarna speel je gratis verder, met al je voortgang. [Opzeggen] [Lid blijven] |
| 48 | leeg | `bank.js` | Nog geen transacties / Stort geld bij de pinautomaat, dan zie je het hier. | Nog niets gestort of opgenomen. Alles wat je bij de pinautomaat doet, zie je hier. |
| 49 | leeg | families | Nog geen familie | Je zit nog niet in een familie. Vanaf {rang} mag je je aansluiten. [Families bekijken] |
| 50 | leeg | `famwar.js` | Nog geen oorlog | Jullie familie is met niemand in oorlog |
| 51 | leeg | `dealen.js` | Niets op voorraad | Je hebt niets op voorraad. Koop in bij je leverancier. [Inkopen] |
| 52 | leeg | `skins.js` | Je skins ... leeg. Wat je uit een kist haalt, komt hier. | Nog geen uiterlijk verzameld. Wat je uit een kist haalt, komt hier. |
| 53 | leeg | `bezit.js` | Nog geen snackbar in bezit. | Je hebt nog geen snackbar. De eerste kost €4.000. [Kopen · €4.000] |
| 54 | uitslag | `crimegames.js:332` | Schone klus / Geen fout: extra buit | **Schone klus!** Geen fout, dus 20% extra buit: €1.490 zwart geld. [Verder] |
| 55 | uitslag | `crimegames.js:332` | Gelukt / 2 fouten | **Gelukt** €1.240 zwart geld. 2 fouten, dus geen extra buit. [Verder] |
| 56 | uitslag | `crimegames.js:332` | Betrapt / De tijd is op | **Betrapt!** Je tijd was op. {gevolg} [Verder] |
| 57 | uitslag | slot `actions.js` | Verloren: -€10 | **Verloren** −€10. [Zelfde inzet] |
| 58 | uitslag | `carjack.js` | BMW is van jou · €12.000 · getuigen | **De BMW is van jou** Waarde €12.000. Er waren getuigen, je hitte gaat omhoog. |
| 59 | uitslag | `bank.js` | ABC was een scam. Hij is van de markt en je inleg van €2.000 is weg. | ABC was oplichterij. Het fonds is van de markt en je inleg van €2.000 is weg. |
| 60 | label | `ui.js:304`, `misdaden.js:110`, `state.js:305` | €1.000–€5.000 · Professionaliteit 30% (Beginner) = 0,40 × ... · 4m 05s | €1.000 tot €5.000 · Je kans: 62% [Waarom?] · 4:05 |

Ook buiten de tabel: `data.js:271` "Klein, snel en makkelijk weg te gooien." wordt "Past in elke broekzak, en je bent
hem zo weer kwijt." `data.js:571` "Te zwaar, te luid en precies daarom gekocht." wordt "Veel te zwaar en veel te luid.
Daarom wil iedereen hem." In de ledentabel wordt "–" "nee", met `aria-label="niet inbegrepen"`.

## 6. Het controlescript

**Opzet.** `scripts/tekst-check.js` werkt zonder externe pakketten en draait in `npm test`. Het gebruikt dezelfde
regels als `scripts/site-check.js` uit 08 §9. Beide lezen `public/js/teksten/regels.js`. Zo krijgen spel, Pixelstad en
site hetzelfde oordeel.

**Bronnen.** Het script controleert drie bronnen:

- (a) **Doel**: alle spelerteksten staan als sjablonen in `public/js/teksten/*.js`, met sleutels zoals
  `bank.fout.zwart`, net als `site/teksten.js`. Dit is de hoofdbron.
- (b) **Overgang**: string-literals in `public/js/**/*.js`. Een kleine tokenizer pakt `'..'`, `".."` en de vaste stukken
  van `` `..` ``. Commentaar slaat hij over. Een literal telt als spelertekst als:
  - er minstens twee woorden met letters in staan;
  - er geen `=>`, `;`, `{`, `px` of `#` in staat;
  - hij niet begint met `.` of `<` zonder tekst.

  HTML-tags gaan eraf en `title=`/`aria-label=` lees je mee.
- (c) **Na het tekenen**: de speltest van 02-techniek/08 roept bij elke pagina `checkText(document.body.innerText)`
  aan. Hij haakt ook in op `toast()`. Zo vang je ook samengestelde zinnen.

**Fouten** (de bouw stopt):

| Regel | Patroon | Voorstel |
|---|---|---|
| streepje | `[–—]`, of `--` in tekst | punt, komma, "tot" |
| minteken | `-€` of `- €` | `−€` (U+2212) |
| woorden | woordenlijst §3, kolom "Niet zo", als hele woorden zonder hoofdletterverschil (cash, jail, level, upgrade, cashback, seed, skin, scam, claim, cred, boost, unlock, perk, nerf, buff, loot, avatar, dashboard, gevangenis, zwartgeld, highroller) | kolom "Zo" |
| schrijfwijze | `High Roller`, `HR\b` buiten de badge, `Vip`, `OnderWereld`, `pixelstad` midden in een zin | zie 08 §6.5 |
| reclame | lijst uit 08 §6.4 (beleef, ontdek, episch, ultiem, naadloos, "en nog veel meer", "niet alleen") | |
| u-vorm | `\b(u|uw)\b` als voornaamwoord | je, jouw |
| tijd | `\d+m \d+s`, `\d+ ?sec\b` | `fmtClock` of "4 minuten" |
| bereik | `\d[-–]\d` tussen getallen in tekst | "3 tot 20" |
| leestekens | `!!`, `?!`, `...`, spatie voor `.,!?:`, dubbele spatie, `€ \d` (zie beslispunt 3) | |
| emoji | `\p{Extended_Pictographic}` in tekst (iconen zijn SVG) | |
| hoofdletters | woord van 4 of meer hoofdletters buiten de lijst VIP, XP, FIOD, BMW | CSS `text-transform` |
| plaatshouder | overgebleven `{x}` of `undefined`/`NaN` in de gerenderde tekst (bron c) | |

**Waarschuwingen** (komen in het rapport, maar de bouw gaat door):

- een zin van meer dan 25 woorden, of een melding van meer dan 90 tekens;
- een drieslag (`/\b(\w+), (\w+) en (\w+)\b/` in een zin van minder dan 12 woorden);
- meer dan één `!` per tekst;
- een kop met een hoofdletter op elk woord;
- twee zinnen zonder punt aan het eind;
- spelling: woorden die niet in de OpenTaal-lijst staan en ook niet in `teksten/eigen-woorden.txt` (namen, rangen, merken
  uit het spel). Dit draait alleen als het woordbestand er is.

**Uitzonderingen** staan in `teksten/uitzonderingen.json` als `{bestand of sleutel, regel, reden}`. Een voorbeeld is
`crimegames2.js` met de regel u-vorm en de reden "personage speelt bankmedewerker". Een uitzondering zonder reden is
zelf een fout.

```js
// scripts/tekst-check.js (schets)
const R = require('../public/js/teksten/regels.js');           // {fout:[{id,re,hint}], waarsch:[...], woorden:[[niet,wel]]}
const uitz = require('../public/js/teksten/uitzonderingen.json');
const bronnen = [...teksten('public/js/teksten'), ...literals('public/js', {skip: ['public/verhaal', 'vendor']})];
let fouten = 0;
for (const {waar, tekst} of bronnen) {
  const t = tekst.replace(/<[^>]+>/g, ' ').replace(/\$\{[^}]*\}/g, '{x}');
  for (const r of R.fout) for (const m of t.matchAll(r.re)) {
    if (uitz.some(u => u.regel === r.id && waar.startsWith(u.waar))) continue;
    console.log(`FOUT ${waar} [${r.id}] "${context(t, m.index)}" → ${r.hint}`); fouten++;
  }
  for (const r of R.waarsch) if (r.test(t)) console.log(`let op ${waar} [${r.id}]`);
}
process.exit(fouten ? 1 : 0);
```

Laat het script de eerste week alleen rapporteren. Dan is er een nulmeting: elk bestand houdt een tellerstand bij in
`teksten/stand.json`, en dat getal mag alleen dalen. Zet het script op blokkeren zodra de teksten in (a) staan.

## 7. Wat eruit kan en wat moet blijven

**Eruit:**

- de kansberekening in woorden op elke klus (verplaatsen naar "Waarom?");
- `fmtTime` met m/s;
- "nog een keer klikken" als bevestiging;
- "–" als waarde in tabellen;
- alle Engelse labels uit §3.

**Blijven:**

- één `fmt` voor bedragen;
- de korte, droge toon;
- de Amsterdamse plaatsnamen in meldingen;
- "Gepakt!" en "Ontsnapt!" als echte gebeurtenissen;
- de "u" in de dialoog van de oplichtersminigame;
- "Total loss" (staat zo in de Van Dale);
- spelnamen als Mines en blackjack (08 §6.4).

## 8. Vijf beslispunten voor de hoofdontwerper

1. **Klussen of Misdaden als menunaam, in spel en site.** Mijn advies: overal **Klussen**. Het adres `/misdaden` en
   "misdaadspel" in de zoektekst blijven. Risico als we het niet doen: de speler leest twee woorden voor hetzelfde ding,
   en de woordenlijst en de controle krijgen een uitzondering die nooit meer weggaat.
2. **Bajes voor de plek, cel voor de straf.** Mijn advies: menu en plek **Bajes**, en "cel" alleen in "4 minuten cel"
   en "je cel". "Gevangenis" gaat uit de spelteksten. Risico: drie woorden voor één systeem. Nu zijn er 141 plekken waar
   het door elkaar staat.
3. **Notatie van bedragen.** De Taalunie schrijft `€ 250` met een spatie. 08 kiest `€250`. Mijn advies: in het spel en op
   de site **`€250` zonder spatie**, omdat het past op smalle knoppen en niet afbreekt. Grote bedragen worden
   `€1,7 mln` zonder punt, ook in 08 §6.3. Het script dwingt dit af. Risico: een bedrag dat aan het eind van de regel
   breekt ("€" en "250" op twee regels), en twee notaties naast elkaar.
4. **Level of niveau.** Mijn advies: **niveau**, voor vaardigheden, zaken, heler en sloop. "Rang" blijft rang. Risico
   als we "level" houden: het verbod op Engels heeft een gat, en het woord staat nu al op 40 plekken in vier betekenissen.
5. **Waar teksten staan en wanneer de controle blokkeert.** Mijn advies: alle spelerteksten komen in
   `public/js/teksten/*.js`, en dat gebeurt samen met het ombouwen per pagina (02-techniek/04). De controle blokkeert per
   pagina zodra die pagina om is. Risico: losse strings in ±70 bestanden. Dan zakt de toon na de lancering terug en
   valt er niets te vertalen of na te lopen.
