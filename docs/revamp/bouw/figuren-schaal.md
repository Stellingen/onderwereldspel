# Figuren op schaal in de minigames (M1, 19 december)

Aanleiding: in Gesprek stond de gesprekspartner als reusachtige buste naast een klein figuurtje van jou. Alle minigames
zijn één keer gespeeld met een schermafdruk halverwege (390 × 844), en daarop is nagekeken: twee figuren op verschillende
schaal zonder dat diepte het verklaart, een figuur die niet past bij deur, auto, meubel of decor, voeten die zweven of
wegzakken, en een speler die kleiner is dan voorbijgangers. Maatstaf: de man is 0,93 × zijn lengte in het spel (1,80 m).
Voor en na staan in `beeld/figuren-schaal.png`. Het personage zelf (`public/klik/src/persoon`) is niet veranderd.

| Spel | Wat er mis was | Hersteld |
|---|---|---|
| Gesprek (talk) | partner als buste ruim 2,5 keer zo groot als jij; flessen en raam op een andere schaal | ja: jullie staan samen aan de bar, allebei lengte 420 op dezelfde vloer. Hij komt uit `Persoon.spritesNu` (rij `talk-hij`, van voren) met een houding per stemming: hebberig leunt met de handen samen op de bar, bang trekt de schouders op met de handen voor zich, ijdel zet de borst op met een hand erop, koppig slaat de armen over elkaar, gehaast kijkt op zijn horloge. Jouw onderarmen liggen nu plat op dezelfde bar. Achterwand op maat 0,7 en een tint donkerder (flessen 44 hoog, raam 1,3 m), de lamp hangt boven de bar en wordt over jullie heen getekend. Invoer en regels gelijk |
| Verhoor | rechercheur als buste twee keer zo groot als jij | ja: hij zit tegenover je aan dezelfde tafel, van voren en even groot (rij `vh-hij`: rustig met gevouwen handen, boos met de armen over elkaar, blij rechtop) |
| Uitkijken (lookout) | figuur in raam, deur en steeg was een buste 2,6 keer te groot; in de deur hing een halve man op de drempel | ja: een hele man op jouw maat; achter een raam vanaf zijn middel boven de bank, in deur en steeg met zijn voeten op de drempel |
| Bellen (call) | jij in je kader anderhalf keer zo klein als de beller in het zijne | ja: jij op dezelfde maat als zijn buste (lengte 450, kruin even hoog in het kader) |
| Nakijken (check) | jij en de douanier groter dan het douanehokje, slagboom op kniehoogte, vrachtwagen 1,4 m | ja: lengte 178 naar 140 (hokje 2,2 m, slagboom 0,9 m), douanier staat op de vloer van het hokje, vrachtwagen 1,45 keer groter |
| Route | jij ruim 3 m groot naast een baan van 1,2 m | ja: lengte 176 naar 90 (baan 2,4 m, hek 1,25 m, lantaarn 6,5 m) |
| Slot (lock) | deur nauwelijks hoger dan jij | ja: deur 166 naar 184 hoog (2,1 m), lamp naast de deur |
| Dealen (deal) | lantaarn naast jullie, kleiner dan jullie twee | ja: lantaarn staat achter jullie op de kaderand, 3,6 m op die diepte |
| Alarm (wire) | meterkast ruim 3 m hoog naast jou | deels: jij 226 naar 270 (kast nu 1,8 × 2,7 m, een grote technische kast). Groter kan niet zonder dat je handen over de draden vallen |
| Grijpen (grab) | fietsen en paaltje voor in beeld half zo groot als ze naast jou zouden zijn | ja: groter en half buiten beeld, zodat ze voor jullie staan |
| Carjack, oprit | voordeur 1,55 m, lager dan jij; ramen klein | ja: deur 2,1 m, ramen 0,8 × 0,9 m |
| Sluipen, hacken, overval, zagen, keuren, meekijken, volgen, kluis, onthouden | geen fout: wie verder weg staat is kleiner en staat hoger (overval: bewaker en deur kloppen met het perspectief van de gang) | niet nodig |
| Rennen, plankgas, carjack (tank, bezorger, licht, garage, tik), ontsnap, bajeswerk (keuken, werk, boek, was), oefen, opdracht, slag | geen fout: verschil in grootte volgt de diepte (agenten dichterbij zijn groter en staan lager, de bewaker op de galerij en de man in de winkel staan verder weg en hoger) | niet nodig |

Niet opgelost
- De gezichten veranderen niet met de stemming: de tekenaar van de man kent geen stemming meer (`Man.teken` geeft
  `stemming` niet door, het gezicht is altijd kil en recht). Gesprek en Verhoor laten de stemming daarom in de houding zien.
  Een gezicht per stemming (wenkbrauwen, mond) hoort in `public/klik/src/persoon` en is buiten deze opdracht gebleven.
- Bellen: je arm met de telefoon steekt opzij uit (houding `call-rust` van B2); op de grotere maat valt dat meer op.
- Alarm: de kast blijft groot naast jou (zie boven).

Tekentijd per beeld (4 × vertraagde processor, `teken.beeld`, voor en na naast elkaar gemeten met twee servers, de machine
was druk: belasting 3 tot 7 op 2 kernen): mediaan overal gelijk (0 tot 2,2 ms); p95 binnen de ruis (bijvoorbeeld Gesprek 1,4 naar 1,3,
Verhoor 2,9 naar 1,5, Uitkijken 4,4 naar 2,0, Route 8,3 naar 7,5). Bellen apart gemeten: jou tekenen op 300 of 450 kost
hetzelfde (1,1 tot 1,3 ms per keer). Bladen: jouw blad werd in Nakijken en Route kleiner; Bellen en Alarm blijven op de
grens van 384; de partner in Gesprek kost 5 cellen van 0,44 × 1,0 H (ongeveer 1,3 MB) in plaats van vijf bustes.
`gedeeld/mg/persoon-in-spel.js`: hoogtes van check, route, wire en call bijgewerkt, en wie er verder in beeld komt bij talk,
lookout en verhoor.
