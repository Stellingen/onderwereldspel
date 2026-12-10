# Specialist 05-stad-wereld/10: inhoud die leden bezig houdt

Specialisme: wat VIP en High roller in de Pixelstad krijgen, wat een gratis speler mag proeven, wat leden na weken nog
terugbrengt en wat er gebeurt als een lidmaatschap afloopt. Gelezen: BRIEF, 00-koers, inventaris 07, ontwerp 05 (heel),
01 §2-§3 en §13, specialisten 01-spel/06 (retentie) en 01-spel/07 (lidmaatschap), 05-stad-wereld/02, code
`stad-wijk.js:134-136`, `stad-doen.js:25-28`, `stad-entry.js:71-93`.

## 1. Wat de beste praktijk is

1. **De middelste maat moet een eerlijke maar zichtbaar mindere koop zijn.** Het lokeffect werkt als de grote maat de
   middelste op elk punt verslaat behalve op prijs, en dat in één oogopslag te zien is (koffie 350/450/610 ml voor
   $6,10/$7,10/$7,50: de medium bestaat om de large te verkopen). Shoppers vergelijken maar een paar dingen, dus het verschil
   moet in een paar woorden te vangen zijn. [QUT, The decoy effect](https://www.qut.edu.au/insights/business/the-decoy-effect-how-you-are-influenced-to-choose-without-really-knowing-it),
   [Decoy effect](https://en.wikipedia.org/wiki/Decoy_effect).
2. **Leden krijgen meer wereld, geen betere dobbelsteen.** RuneScape zet het grootste deel van de kaart, de missies en de
   vaardigheden achter het lidmaatschap; gratis spelers zien op de wereldkaart wat ze kunnen betreden en krijgen bij een
   ledenplek één regel uitleg. [RuneScape Wiki, Free-to-play/Compared to Members](https://runescape.wiki/w/Free-to-play/Compared_to_Members),
   [Free players](https://runescape.wiki/w/Free_players). Torn verkoopt een grotere energietank en gemak, geen kans.
   [Torn Wiki, Donator](https://wiki.torn.com/wiki/Donator)
3. **Een royale proef verkoopt beter dan een korte.** FFXIV liet de 14-dagenproef los voor een proef zonder tijdslimiet met
   een plafond (level, geld, geen handel). [Icy Veins, FFXIV free trial](https://www.icy-veins.com/ffxiv/free-trial-in-ffxiv).
   Een veldproef met 680.588 nieuwe gebruikers: 7 dagen proef tegen 3 dagen gaf 21% meer betalers over twee jaar, vooral
   later (+42% "vertraagde" conversie), en meer jaarabonnementen. [PMC, Longer or shorter?](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12217587/)
   Een "omgekeerde proef" geeft eerst het dure pakket en zakt daarna terug naar gratis in plaats van af te sluiten.
   [Amplitude, Reverse trial](https://amplitude.com/en-us/blog/reverse-trial) (cijfers daar zijn ervaringsgetallen, geen studie).
4. **Na afloop houd je wat je hebt, je kunt het alleen niet verder gebruiken.** ESO Plus: de craft bag houdt zijn inhoud maar
   neemt niets meer aan, huizen blijven bezoekbaar, DLC-gebieden gaan dicht en wie erin staat wordt naar een stad gezet,
   vaardigheden blijven maar groeien niet. [UESP, ESO Plus](https://en.uesp.net/wiki/Online:ESO_Plus). GTA+: panden,
   voertuigen en kleding blijven van jou. [Rockstar Support, GTA+ na opzeggen](https://support.rockstargames.com/articles/5mD2vI7nNEYIPu4fonpu01/gta-membership-benefits-status-after-cancelling-gta-membership)
5. **Een stad houdt mensen vast met een vast weekritme en een kleine maandlaag.** GTA Online wisselt elke week dezelfde soorten
   knoppen: dubbele beloning op één activiteit, kortingen, een prijsauto, een weekopdracht; leden krijgen er maandelijks een
   eigen laag bovenop. [GTABase, weekly update](https://gtabase.com/gta-online/weekly-update-bonuses-discounts)
6. **Verhaal week voor week uitdelen ergert.** Destiny 2 ging na klachten over "timegating" naar hele hoofdstukken tegelijk.
   [PC Gamer, Destiny 2 timegating](https://pcgamer.com/games/fps/bungie-is-making-a-drastic-change-in-response-to-player-complaints-about-timegating-in-destiny-2).
   Voor ons: verhaal opent op rang, niet op kalender.
7. **Goede verzamelingen zijn te vinden via aanwijzingen in het spel, belonen naar moeite, vragen een vaardigheid, vertellen
   iets over de wereld en zijn niet te talrijk** (Joe Morrissey, ex-Diablo en Ghost of Tsushima, met de Korok-zaadjes als
   afschrikwekkend voorbeeld). [GamesRadar, what makes a good collectible](https://www.gamesradar.com/games/the-legend-of-zelda/im-lookin-at-you-korok-seeds-former-diablo-and-ghost-of-tsushima-dev-outlines-what-makes-a-good-collectible-and-dunks-zelda-breath-of-the-wilds-worst-grind-into-c-tier)
8. **Dagdoelen zijn tegelijk leuk en een plicht**; wegblijven mag nooit iets kosten. [Frommel en Mandryk, Daily Quests or Daily Pests?](https://deceptive.design/articles/daily-quests-or-daily-pests-the-benefits-and-pitfalls-of-engagement-rewards-in-games)

Wat ik overneem: stad = meer wereld; HR = de rijke kant van diezelfde wereld, zichtbaar vanaf VIP-plekken; een ruime proef
van het grootste pakket; na afloop alles bewaard maar op slot; een vast week- en maandritme dat goedkoop te maken is.

## 2. Toets

**Oordeel over ontwerp 05.** De opzet is sterk: elke deur een plek, HR met eigen plekken, lijn D, Kroonklussen en voertuigen,
dichte deuren met één regel en een blik door het raam (§2.2), dagklussen gefilterd op wat je kunt (§4.3), geheimen zonder
markering met geruchten (§4.6). Zwak zijn drie dingen: leden kopen er toch buit mee, de stad heeft geen lange adem na het
verhaal, en afloop van het lidmaatschap ontbreekt helemaal. Cijfer: inhoud 8, verdienmodel 5, lange termijn 5.

| # | Wat | Waar | Probleem |
|---|---|---|---|
| 1 | Lidbonus buit +5/+10% in de stad | 05 §11, `stad-doen.js:25-28` | Betalen = meer geld per energie. 01 §0 punt 9 en koers 3.5 verbieden dat; 01 Raakvlakken vraagt het al te laten vallen |
| 2 | Kroonklussen: buit = duurste klus van de rang ×1,2 bij dezelfde energie | 05 §4.2 | 20% meer buit per energie, alleen voor HR |
| 3 | HR-dagklus met dubbele beloning | 05 §4.3 | Geld kopen, verpakt als dagklus |
| 4 | Blijvende verhaalbeloningen als percentage: heler +5% (A3), douane −10% (B2), terminal +10% buit (B5), dealen +10% (C4), cel −15% (D4), goedkoper witwassen (D5) | 05 §4.1 | Werken door in de gedeelde economie: leden verdienen per klus meer dan gratis spelers, HR nog meer |
| 5 | Twee dagelijkse lijsten: dagdoelen (01 §2.1: 3/4/5) en stad-dagklussen (05 §4.3: 3/4+1) | 01, 05 | "Daily pests": twee afvinklijsten, dubbele beloning |
| 6 | Respect zakt elke dag dat je niet langskomt, onder 15 ben je de wijk kwijt | `stad-wijk.js:134-136`, 05 §4.4 | Straft wegblijven; bij een verlopen lidmaatschap verlies je alle wijken |
| 7 | Niets over afloop van het lidmaatschap (penthouse, jacht, lijn D halverwege, wijk 4 en 5, tweede crewlid) | 05 §7, §8, §11 | Bouwers gaan dit zelf verzinnen, of het wordt stil afgepakt |
| 8 | Na het verhaal (HR ±dag 32, VIP ±dag 38 op 01 §3-tempo) alleen nog "stadsklus van de familie" | 05 §4.1 slot | Leden betalen maandelijks; na zes weken moet er elke maand iets nieuws zijn |
| 9 | Getallen lopen uiteen: 72 tegen 60 klussen; 50/60 tegen 32/36 gebouwen (01 §13); lijn D 8 tegen 6 missies (01-spel/07); prijzen €6,99/€8,99 (01) tegen €5,99/€7,99 (01-spel/07) | 01 §0, §13; 05 §11 | Menukaart, site en code moeten één tabel lezen |
| 10 | Gratis: alleen een vraag aan de eigenaar (05 slot) en de oude teaser "Betalen kan nog niet" (`stad-entry.js:83`) | 05, code | De stad is het verkoopargument, maar een gratis speler ziet hem nooit |
| 11 | HR-plekken liggen aan de rand (Polderveld, Privéhaven) | 05 §1.2 | VIP komt er zelden langs: het verschil is er wel, maar niet zichtbaar |

## 3. Aanbevelingen

### 3.1 Vijf regels voor alle stadsinhoud

1. **Energie is de enige kraan voor geld.** Alles wat geld oplevert kost energie tegen dezelfde `W(r)` per energiepunt als in
   het klikspel, met de prestatiefactor ×0,85 tot ×1,25 uit 01 §0. Geen stadsfactor, geen lidbonus, geen ×1,2.
2. **Extra inhoud betaalt in iets anders dan geld**: reputatie, toegang, gemak binnen de stad, kleding, inrichting, titels,
   regels in het album. Dat is wat leden "meer" krijgen.
3. **Blijvende verhaalbeloningen zijn gemak of toegang, geen percentage** (tabel 3.4).
4. **Verhaal opent op rang, nooit op kalender**; repeterende inhoud wisselt op vaste tijden (05:00 Amsterdam, maandag, maand).
5. **Wegblijven kost niets.** Geen dagelijks respectverlies, geen verlies van bezit als een lidmaatschap afloopt.

### 3.2 Definitieve verdeling in de stad

| Onderdeel | Gratis (small) | VIP (medium) | High roller (large) |
|---|---|---|---|
| Toegang | proefrit (eerste 10 min), één proefweek HR, kijkmodus | hele stad, 3 stadsdelen, 14 wijken | plus Polderveld en Privéhaven |
| Plekken met een deur | Lombok tijdens de proefrit | 50 | 60 (de 10 uit 05 §2.2) |
| Verhaal | A1 in de proefrit | A, B, C, finale: 24 missies, plus D1 één keer als gast | alle 32 (lijn D erbij) |
| Klussen in de stad | flessen in de proefrit | alle klussen van 01 (60) + liquidaties + familie | plus 12 Kroonklussen |
| Dagdoelen (één lijst met 01) | 3, alleen klikspel | 4, waarvan 2 stadsvariant | 5, waarvan 3 stadsvariant, plus Kroonklus van de dag |
| Weekcontracten (01) | 1 | 2, waarvan 1 van een stadsopdrachtgever | 3, waarvan 1 van Meneer Kroon |
| Maandinhoud (3.5) | ziet hem in De Stadsbode | Maandkraak | plus Kroonnacht |
| Reputatie | | straatnaam (30 levels) | plus Kroonreputatie (10 treden, alleen niet-geld) |
| Wijken tegelijk | | 3 | 5 |
| Crew op een klus | | 1 | 2 |
| Voertuigen | | fiets, scooter, eigen auto's, sloep, trein, pont, waterbus, taxi | plus speedboot, jacht, sportauto's en motor, helikoptertaxi |
| Schuilplaatsen | | 2 te huur + verdiende | 4 te huur + penthouse, suite, jacht |
| Reizen (Kluiszaal, Landhuis) | | per trein | per jet, met een extra uitgang in de set |
| Bank, vastgoed, outfits | | zien in de telefoon, handelen ter plekke | alles in de telefoon, 3 outfitsets |
| Kleding | | winkels | plus HR-lijn in De Kroon (zelfde plafonds) |
| Buit per energie, kans, XP per klus, casino | gelijk | gelijk | gelijk |

Zo telt het verschil: HR heeft 20% meer plekken, 33% meer verhaal, 12 extra klussen, 67% meer wijken, dubbele crew en vier
eigen voertuigen voor ±€2 per maand. In speeltijd: VIP ±10 uur eenmalige stadsinhoud (24 × 12 min verhaal, 60 × 4 min
eerste keer een klus, 12 geheimen), HR ±14 uur, plus elke maand de Kroonnacht en de Kroonreputatie als eigen spoor.

### 3.3 Gratis: proeven zonder de stad weg te geven

- **Kijkmodus** (altijd): de tab Stad in het klikspel en op de landingspagina toont een rondvlucht van 60 s door de echte
  engine (vast camerapad over Domtoren, Maas, grachten), plus foto's uit de stad. Geen speelbare deur.
- **Proefrit** (één keer, vanaf rang 1): de eerste tien minuten uit 05 §9, maar alleen Lombok en Domstation: trein, A1,
  statiegeldklus, Rooie Ron. Wat je verdient telt mee. Aan het eind één kaart: "Dit was Lombok. De stad heeft nog dertien
  wijken." Twee knoppen: **Proefweek starten** en **Terug naar het klikspel**. Geen aftelklok.
- **Proefweek** (één keer per account, de speler start hem zelf wanneer hij wil, vanaf rang 3): 7 dagen High roller, zonder
  betaalgegevens. Een omgekeerde proef: hij ziet de stad op zijn grootst en valt daarna terug naar gratis, niet naar VIP, zodat
  hij bij het kiezen VIP vergelijkt met wat hij al had. Ik kies 7 dagen boven de 48 uur uit 01-spel/07: de veldproef geeft bij
  7 dagen meer betalers, en ons verhaal opent op rang, dus een week leeg spelen kan niet (rang 3 tot ±7 in die week:
  lijn A deels, B1-B3, D1-D2).
- **Na de proefweek** gelden de afloopregels van 3.6: alles bewaard, op slot. Terugkomen als lid = verder waar je was.
- Wat het met de verkoop doet: de proefrit haalt de drempel weg (de stad is een ander spel dan het klikspel, dat moet je
  voelen), de proefweek bouwt bezit op dat je terug wilt (scooter A2, je wijkrespect, je kamer). Meten vanaf dag 1:
  proefweken gestart per 100 spelers op rang 3, betalers binnen 30 en 90 dagen na de proefweek, aandeel HR onder nieuwe
  leden (doel boven 55%).
- **Geen** blijvend gratis gebied in de stad: dat maakt VIP tot "meer van hetzelfde" en botst met BRIEF punt 16.

### 3.4 Het verschil zichtbaar maken zonder verkooppraat

**Etalageregel**: elk HR-ding is te zien vanaf een plek waar VIP toch komt.
- De Kroon aan het casinoplein naast Casino Royaal, met deurman en een rij gasten; Autosalon Prestige met etalage op de laan.
- Jacht De Zwaluw ligt 's avonds verlicht aan de kade bij de Maasboulevard (decor tot D2, daarna het jacht van de speler).
- De helikopter vliegt elke paar minuten over het Domplein; het penthouse op de Maastoren is 's nachts verlicht.
- **D1 als gast** voor VIP (één keer, na C1): Meneer Kroon laat je één avond binnen, je ziet de club en de tafel. Hij zegt
  in het spel: "Kom terug als je echt lid bent." Daarna gaat de deur dicht met de gewone regel. Geen pop-up, geen prijs.
- Op de lidmaatschapspagina een zin met getallen in plaats van bijvoeglijke naamwoorden: "High roller: 10 plekken, een
  vierde verhaallijn en 12 klussen meer. Voor €2 per maand meer dan VIP."

**Verhaalbeloningen omzetten** (regel 3):

| Missie | Nu | Wordt |
|---|---|---|
| A3 | heler +5% | Rooie Ron koopt ook 's nachts en komt naar je toe (bellen) |
| B2 | douane kijkt 10% minder | een sluiproute door het hek van Waalhaven blijft open |
| B5 | terminal-klussen +10% buit | de kraanmachinist geeft een tip: de klus begint naast de kraan |
| C4 | dealen Lichtkwartier +10% | Club Neon als schuilplaats en ontmoetingsplek |
| D4 | cel −15% | zittingen in het Paleis van Justitie: Fatima kan één keer per week zonder wachtrij komen |
| D5 | witwassen goedkoper | witwassen in De Kelderbank, zonder rit naar de wasserette, zelfde kosten |

### 3.5 Ritme van inhoud

| Ritme | Gratis (klikspel) | VIP in de stad | High roller erbij |
|---|---|---|---|
| **Dag** (05:00) | 3 dagdoelen | 4 dagdoelen, 2 met stadsvariant ("vis 3 soorten in Maashaven"); wijkronde: beschermgeld innen bij je wijken; **gerucht van de dag** van een bewoner dat naar één ongevonden geheim of koffer wijst; Stadsbode-kans elke 3 uur (de gebeurtenis uit 01 §9.7 krijgt een plek en tijd in de stad) | 5 dagdoelen, 3 stadsvariant; Kroonklus van de dag (gewone buit, +1 Kroonreputatie) |
| **Week** (maandag) | 1 contract | 2 contracten, 1 van Joop, Kees of Lin met een stadsdeel als decor; **wijkaanval**: een rivaal claimt één wijk van je, je hebt 3 speeldagen (niet kalenderdagen); De Kooi-ladder; **tijdrit van de week** op een vaste route (ranglijst op tijd, prijs is een titel); vaste avonden: woensdag Kanaalmarkt, vrijdagavond Lichtkwartier (01-spel/06 §3.5) | 3 contracten, 1 van Meneer Kroon; zaterdag **jachtfeest** (respect, contacten, kleding); zondag **pokeravond** in De Kroon (vaardigheid, inzet binnen casinolimieten) |
| **Maand** (eerste donderdag) | ziet het in De Stadsbode | **Maandkraak**: een grote kraak opnieuw ingedeeld in een bestaand interieur met één nieuwe wending (andere kluis, andere uitgang, andere complicatie), twee nieuwe geruchten met geheimen, één nieuwe tijdrit | **Kroonnacht**: de Maandkraak in zwaardere uitvoering met jet of jacht als uitgang, en één inrichtingsstuk voor penthouse of jacht |
| **Seizoen** (8 weken, 01-spel/06 §3.6) | seizoensspoor | het seizoensthema versiert één stadsdeel, één seizoensgebeurtenis in de stad, kledingset | extra kledingvariant |
| **Kwartaal** | | grote update: nieuwe verhaallijn of hoofdstuk per stadsdeel | eigen HR-hoofdstuk |

Kosten van de maandlaag: Maandkraak ±4 bd (parameters, geen nieuwe vorm), geruchten en geheimen ±1 bd, tijdrit ±0,5 bd,
Kroonnacht ±1,5 bd: **±7 bd per maand**. Dat houdt één bouwer naast onderhoud bij. De Maandkraak blijft daarna in een archief
speelbaar (geen FOMO, 01-spel/06 punt e); alleen de eerste keer geeft de titel van die maand.

**Verzamelingen die lang trekken**: de 117 vindbare dingen (36 koffers, 24 geheimen, 9 uitkijkpunten, 18 vissen, 30 tags)
komen niet tegelijk vrij als tip maar druppelen via het dagelijkse gerucht: een speler die niet zoekt, krijgt elke dag één
aanwijzing; wie wel zoekt, vindt ze sneller. Pech-bescherming: na 3 dagen zonder vondst wijst het gerucht naar het
dichtstbijzijnde ongevonden ding. Elke volle set geeft iets wat je ziet (kledingstuk, fotolijst, tag op de Zwaanbrug).

**Respect** zakt niet meer per dag (`stad-wijk.js:134-136` eruit). Je verliest een wijk alleen door een wijkaanval die je
in 3 speeldagen niet beantwoordt; dan gaat respect naar 30, niet naar 0, en kun je de baas opnieuw uitdagen.

### 3.6 Wat alleen in de stad kan

Verhaallijnen (24 of 32 missies) · wijken veroveren, verdedigen en wijkbazen · rondlopen in je eigen woning, inrichting zien,
penthouse en jacht · achtervolgingen met 5 sterren, schuilplaatsen, outfit wisselen om sterren kwijt te raken · straatroof en
gesprekken met 36 vaste bewoners, band · crew mee op een klus · rijden, varen, vliegen (heli als rit) · straatraces en tijdritten
· vissen, uitkijkpunten, tags, koffers, geheimen en het stadsalbum · De Kooi · Maandkraak en Kroonnacht · reis-sets.
Het klikspel krijgt hier geen afgeleide versie van, wel de opbrengst in geld en XP (zelfde rekensom).

### 3.7 Als het lidmaatschap afloopt

Afloop gaat in bij de volgende keer laden; een lopende missie maak je af. Proefweek, VIP en HR volgen dezelfde regels.

| Wat | VIP of HR wordt gratis | HR wordt VIP |
|---|---|---|
| Verhaal | voortgang bewaard, lopende missie op tussenstand | lijn D bevroren op tussenstand, terug als je HR wordt |
| Woning, zaken, kavels in de stad | blijven van jou en werken in het klikspel | penthouse blijft van jou maar op slot; kluisinhoud gaat vanzelf naar je bank |
| Voertuigen | auto's in je klikspelgarage; scooter, sloep bewaard | jacht en speedboot liggen in de Privéhaven, sportauto's en motor rijden gewoon (het zijn auto's in `S.cars`) |
| Wijken | bevroren: geen respectverlies, geen beschermgeld | wijk 4 en 5 "slapen" (geen beschermgeld) tot je HR bent of er zelf één loslaat |
| Heelwaar in een schuilplaats | blijft liggen tot je terug bent | uit penthouse, suite en jacht naar de achterkamer van Het Gat of een kluisje |
| Crew | blijft met level | tweede crewlid wacht in het Datacentrum |
| Kleding | alles blijft draagbaar, ook in het klikspel | HR-lijn blijft draagbaar, niet meer te kopen |
| Album, titels, Kroonreputatie | blijven | blijven, reputatie groeit niet |
| Dagdoelen en contracten | stadsvarianten worden klikspelvarianten, voortgang telt door | Kroon-contract loopt de week uit |

Terugkomen: kaartje "Terwijl je weg was" (05 §1.6) met wat er weer open is. Nooit een bericht als "je raakt alles kwijt".

### 3.8 Gegevens en code

```js
// server bepaalt tier; de stad leest alleen dit
const TOEGANG = { proefrit: ['lombok', 'domstation'], vip: 'stad', hr: 'stad+hr' };
function magIn(plek, lid) {                       // lid: {tier, proefrit, proefweekTot}
  const t = lid.proefweekTot > nu() ? 2 : lid.tier;
  if (plek.hr) return t >= 2;
  if (t >= 1) return true;
  return lid.proefrit === 'bezig' && TOEGANG.proefrit.includes(plek.wijk);
}
// S.stad erbij: { kroonRep: 0, slaap: ['kaap'], proef: { rit: 'klaar', week: null }, maand: { id: '2027-01', klaar: [] } }
// afloop: server zet bij laden lid.tier; client roept stad.pasAan(lid) aan: wijken boven limiet -> slaap, schuilinhoud verhuizen
```

Tabellen erbij: `proef(user_id, soort, start, eind)`, `stad_maand(maand_id, data_json)` door de beheerder gevuld.

### 3.9 Wat bij de lancering af moet zijn

| Onderdeel | Lancering | Update 1 (±week 6) | Later |
|---|---|---|---|
| VIP-stad: 50 plekken, A-C en finale, alle klussen, wijken, verzamelingen, 12 herplaatste geheimen | ja (05 §13.1) | 12 nieuwe geheimen | |
| HR: 10 plekken, lijn D (8), 12 Kroonklussen, jacht, heli, sportauto's | **ja, volledig**: dit is de reden om HR te kiezen | | |
| Proefrit, proefweek, kijkmodus | ja (±6 bd) | | |
| Dagdoelen met stadsvariant, weekcontracten, wijkaanval, tijdrit, De Kooi-ladder | ja | | |
| Gebeurtenissen | 8 van de 14 | de andere 6 | |
| Kroonreputatie (10 treden) | ja (±3 bd) | | |
| Jachtfeest en pokeravond | pokeravond | jachtfeest | |
| Maandkraak en Kroonnacht | gereedschap klaar, eerste in maand 2 | elke maand | archief |
| Seizoen in de stad, verhaal per kwartaal | | eerste seizoen | nieuwe lijnen |

Lancering ±12 bd extra op 05 §13.1, terug te halen door 6 gebeurtenissen en de 12 nieuwe geheimen (al update 1) uit te stellen
en ±10 VIP-plekken als H in plaats van B te bouwen. Het voorstel uit 05 (slot) om lijn D en Kroonklussen te snijden wijs ik af:
zonder die twee bestaat het verschil dat de eigenaar letterlijk vraagt bij de lancering niet.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: lidbonus +5/+10% in de stad, Kroonklus ×1,2, HR-dagklus ×2, de zes percentagebeloningen uit het verhaal, de aparte
stad-dagklussenlijst naast de dagdoelen, dagelijks respectverlies, de teaser "Betalen kan nog niet", elke aftelklok of "nog
x uur" bij proef of afloop.

**Blijven**: alles van 05 §2.2, §4.1, §4.2 en §8 voor HR; dichte deur met één regel; dagklus-filter op wat je kunt; geheimen
zonder markering; het album met aantallen; tabel 05 §11 als basis (met de wijzigingen van 3.2).

**Erbij**: proefrit, proefweek, kijkmodus, D1 als gast, etalageregel, Kroonreputatie, gerucht van de dag, wijkaanval, tijdrit,
Maandkraak en Kroonnacht, afloopregels.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Geen geld per energie extra voor leden in de stad** (geen lidbonus, geen ×1,2, geen ×2, geen percentages uit het verhaal).
   Advies: regels 3.1 punt 1-3 opnemen in 05 en 01. Risico als we het niet doen: de eigenaar zei "zonder dat leden buit kopen";
   gratis spelers zien leden sneller rijk worden en noemen het pay to win, en de economie van 01 klopt niet meer.
2. **HR volledig bij de lancering** (10 plekken, lijn D, 12 Kroonklussen, jacht, heli), zichtbaar volgens de etalageregel en
   met D1 als gast voor VIP. Advies: niet snijden, wel elders (3.9). Risico: HR voelt als €2 voor een label en de menukaart
   werkt niet; VIP-leden weten niet wat ze missen.
3. **Gratis mag proeven: proefrit + één proefweek HR van 7 dagen, zelf te starten, zonder betaalgegevens.** Advies: zo, en de
   eigenaar laten bevestigen (vervangt vraag 1 van 05). Risico: zonder proef verkoopt een gesloten deur een spel dat de
   speler nooit zag; met een blijvend gratis gebied wordt VIP de vreemde middelste maat zonder eigen gezicht.
4. **Eén dagelijkse lijst en een maandlaag van ±7 bd.** Advies: stad-dagklussen opgaan in de dagdoelen van 01 (stadsvarianten),
   daarnaast Maandkraak en Kroonnacht vanaf maand 2. Risico: twee afvinklijsten worden een plicht, en na het verhaal (±6 weken)
   heeft een betalend lid niets nieuws meer, wat zich vertaalt in opzeggingen in maand 2 en 3.
5. **Afloop zonder verlies** (tabel 3.7) en geen dagelijks respectverlies. Advies: als vaste regel in 05 §7 en in de
   voorwaarden op de site. Risico: wie opzegt en alles kwijt is, komt nooit terug; ACM-klachten over "bezit afpakken"; en de
   proefweek wordt een val in plaats van een voorproef.

Open punt voor het overleg: 01 en 05 moeten één tabel delen voor aantallen (60 klussen, 50/60 plekken, lijn D 8 missies) en
prijzen (€2 verschil staat vast in beide; de hoogte beslist de eigenaar).
