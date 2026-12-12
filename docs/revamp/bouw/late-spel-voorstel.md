# Het late spel: drie voorstellen (A2-9, 12 december)

Aanleiding: speeltest desktop punt 6. Vanaf rang 12 heeft geld geen bestemming meer. Elk plafond hangt aan I(r), het
vermogen niet, en de vermogensbelasting (0,3% per dag boven 30 × I(r), 0,6% boven 150 × I(r)) haalt het weg. Niets
gebouwd: de groepseigenaar kiest.

Getallen (I = daginkomen, `gedeeld/regels/eenheden.js`): I(12) € 232.981, I(15) € 511.859, I(18) € 1.124.554,
I(19) € 1.461.920. Vrijstelling 30 × I(r): rang 12 € 7,0 mln, rang 19 € 43,9 mln. Belasting per dag bij € 250 mln:
rang 12 € 1,37 mln, rang 19 € 0,71 mln; bij € 5 mld ±€ 29 mln.

Eén regel voor alle drie: **het inkomen verandert niet.** Wat erbij komt, is een uitgave (een put) of een plek waar geld
langzaam en voorspelbaar minder wordt. De balanspoort (`npm run sim -- --streng`) rekent met inkomen tot rang 19 en
blijft daarom groen. Alleen voorstel C raakt een getal dat de simulatie kent (de belasting); daar staat de proef bij.

## A. Aanzien: dure dingen die alleen laten zien wie je bent

- Wat: een rij "statusbezit" bij Bezit: speedboot, renpaard, kunstcollectie, jacht, eigen eiland. Ze leveren niets op en
  tellen niet als vermogen voor de belasting (het geld is uitgegeven). Ze geven een titel op je profiel, een rand op de
  ranglijst en een eigen ranglijst "Aanzien" (som van wat je uitgaf, per seizoen opnieuw).
- Prijzen in I van de rang waar ze opengaan, zodat ze sparen vragen:
  | Ding | Vanaf rang | Prijs | Bij die rang |
  |---|---|---|---|
  | Speedboot | 12 | 20 × I(12) | € 4,66 mln |
  | Renpaard | 14 | 40 × I(14) | € 15,8 mln |
  | Kunstcollectie (5 stukken) | 16 | 5 × 20 × I(16) | € 66,5 mln |
  | Jacht | 18 | 100 × I(18) | € 112,5 mln |
  | Eigen eiland | 19 | 400 × I(19) | € 584,8 mln |
- Wat het oplevert: een doel voor elke betaalde of rijke speler, zonder pay-to-win (niets geeft kans, buit of XP). Leden
  en gratis spelers kunnen hetzelfde kopen.
- Kosten: één tabel in `gedeeld/data/`, één route bij Bezit, een ranglijstsoort in de taak. Geen nieuwe migratie nodig
  als het in `bezit` komt met soort `status`.

## B. Het familiefonds: samen sparen voor een project van de familie

- Wat: elke familie heeft per seizoen een project (een eigen haven, een casino, de burgemeester). Leden storten wit geld
  in het fonds; het geld is weg (geen uitkering, anders wordt het een spaarpot zonder belasting). Is het doel gehaald,
  dan krijgt de familie voor de rest van het seizoen een zichtbaar teken (embleem, naam op de kaart) en elke speler die
  stortte een titel.
- Doel per seizoen: 2.000 × I(18) = € 2,25 mld voor de hele familie. Met 20 rijke leden is dat € 112 mln per lid in acht
  weken, ongeveer wat een rijke speler nu in die tijd aan belasting betaalt.
- Geen invloed op slag, macht of de kas: die hangen nu aan spelen (eer, slagen, afdracht); geld mag dat niet kopen.
- Ranglijst binnen de familie: wie stortte het meest.
- Kosten: tabel `familie_fonds` (regels met het saldo erna, net als `familie_kas`), één route, een stuk op de familiepagina.

## C. Obligaties: geld vastzetten tegen minder belasting, met een prijs

- Wat: een staatsobligatie van 30 of 90 dagen bij de bank, zonder plafond in I(r). Het geld staat vast (eerder eruit kost
  5%) en telt maar voor de helft mee in het vermogen voor de belasting. Rente 0,05% per dag (onder sparen 0,10%,
  deposito's 0,20 tot 0,35% en de leenrente van 0,7%), met 20% bronheffing: netto 0,04% per dag.
- Rekenvoorbeeld rang 19, € 5 mld: nu ±€ 29,2 mln belasting per dag. Met € 4 mld in obligaties telt er € 3 mld:
  ±€ 17,2 mln per dag, plus € 1,6 mln rente. Het vermogen krimpt dan met ±€ 15,6 mln per dag in plaats van € 29,2 mln.
  Geld blijft dus verdwijnen, maar trager, en de speler kiest wanneer hij het vrijmaakt.
- Waarom geen gat: lenen om obligaties te kopen kost 0,7% per dag en levert 0,04% op. Zwart kan er niet in (alleen van de
  bank). De rente staat ver onder het daginkomen: € 4 mld × 0,04% = € 1,6 mln per dag, ongeveer 1,1 × I(19). Dat is een
  extra inkomen. Daarom moet de balanspoort hier opnieuw draaien: de proef is een rijke speler van rang 19 met en zonder
  obligaties, en "geen bron boven 25% van het inkomen" moet groen blijven. Lukt dat niet, dan zonder rente (0%) en alleen
  de halve belasting.
- Kosten: een looptijd erbij in `gedeeld/regels/bank.js` (`OBLIGATIE`), een kolom of soort in `deposito`, één regel in
  `lib/belasting.js` (vermogen), de nachttaak rekent al mee.

## Mijn advies

A en B samen: twee doelen voor geld zonder invloed op de balans. A is voor de speler alleen, B voor de familie. C pas
als de belasting na A en B nog als straf voelt; C is het enige voorstel dat inkomen toevoegt.
