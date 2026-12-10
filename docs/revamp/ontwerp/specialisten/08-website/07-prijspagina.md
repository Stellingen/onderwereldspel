# Specialist 08-website/07: de prijspagina met drie maten

Specialisme: een prijspagina met drie niveaus (Gratis, VIP, High roller), het lokeffect van de tussenmaat, de vergelijkings-
tabel, maand en jaar, proef, opzeggen en knopteksten. Gelezen: BRIEF (punt 9 en 16), 00-koers (§3.5), ontwerp 08 §4.8, §4.9,
§4.19, §8; ontwerp 01 §13; bespreking 01 §15 en beslispunten; 01-spel/07; 05-stad-wereld/10; `public/js/lid-data.js:12`
(nu nog €4,99 / €9,99); prototype `proto/lidmaatschap.html` met de shots op 390 en 1440 px.

## 1. Wat de beste praktijk is

1. **Het lokeffect werkt alleen als de grote maat de middelste op elk punt verslaat, en dat zichtbaar is.** Huber, Payne en
   Puto noemen dat "asymmetrische dominantie"; Simonson zag het aandeel van een model stijgen van 21% naar 36% toen er een
   duidelijk mindere variant naast stond, en zegt erbij: het gebeurt alleen als mensen de dominantie ook zien.
   [Decoy effect](https://en.wikipedia.com/wiki/Decoy_effect),
   [Stanford GSB, Itamar Simonson](https://www.gsb.stanford.edu/insights/itamar-simonson-what-influences-shoppers)
2. **De tussenmaat ligt dicht onder de grote, niet in het midden.** Het sapvoorbeeld: 350 ml $6,10, 450 ml $7,10, 610 ml
   $7,50. De middelste kost $1 meer dan klein en maar 40 cent minder dan groot; hij bestaat om de grote te verkopen.
   [QUT, The decoy effect](https://www.qut.edu.au/insights/business/the-decoy-effect-how-you-are-influenced-to-choose-without-really-knowing-it)
3. **In het echt is het effect klein en breekbaar.** Frederick, Lee en Baskin vonden het in 27 proeven met echte, ervaarbare
   producten niet terug, en ook niet als eigenschappen in woorden of beelden stonden; wel bij getallen die je naast elkaar
   kunt leggen. Soms keerde het zelfs om. Les voor ons: geen bijvoeglijke naamwoorden, maar getallen per rij (50 tegen 60
   plekken, 24 tegen 32 missies), en het moet steunen op echte meerwaarde.
   [The Limits of Attraction (Wharton)](https://marketing.wharton.upenn.edu/wp-content/uploads/2016/10/The-Limits-of-Attraction.pdf)
4. **Volgorde telt.** Suk, Lee en Lichtenstein (Journal of Marketing Research, 2012): bij prijzen van hoog naar laag kozen
   gasten duurder ($6,02 tegen $5,78 per bestelling). Horizontaal kan dat geforceerd voelen; nadruk op de dure optie werkt ook.
   [Kolenda, prices high to low](https://kolenda.io/tactics/prices-high-to-low),
   [Suk e.a. 2012](https://vivo.colorado.edu/display/pubid_59904)
5. **Linkercijfer.** Een prijs op ,99 voelt alleen lager als het eerste cijfer verandert (€8,00 naar €7,99); daarbuiten weinig.
   [Thomas en Morwitz, Penny Wise and Pound Foolish](https://www.sciencedaily.com/releases/2005/06/050607030351.htm)
6. **Vergelijkingstabel**: hooguit vijf kolommen, korte waarden in plaats van zinnen, vinkjes alleen voor ja/nee, koppen die
   blijven staan bij scrollen, verschillen laten oplichten. Op telefoon geen horizontaal scrollen.
   [NN/g, Comparison tables](https://nngroup.com/articles/comparison-tables/),
   [Smashing, Designing better pricing pages](https://smashingmagazine.com/2022/07/designing-better-pricing-page)
7. **Opzeggen en verlengen (NL)**: na een vaste looptijd mag een abonnement alleen doorlopen voor onbepaalde tijd met hooguit
   een maand opzegtermijn; opzeggen moet kunnen via hetzelfde kanaal als afsluiten.
   [ACM, verlengen en opzeggen](https://www.acm.nl/nl/onderwerpen/consumentenrecht/prijzen-en-overeenkomsten/regels-voor-het-verlengen-en-opzeggen-van-abonnementen/),
   [Rijksoverheid, stilzwijgend verlengen](https://www.rijksoverheid.nl/vraag-en-antwoord/bescherming-van-consumenten/mogen-abonnementen-stilzwijgend-verlengd-worden)
8. **Herroepknop (EU-richtlijn 2023/2673, sinds 19 juni 2026)**: waar een herroepingsrecht geldt, een duidelijke knop
   "herroep de overeenkomst hier" (of gelijkwaardig), de hele bedenktijd vindbaar, twee stappen, bevestiging per e-mail
   met datum en tijd. Ontbreekt de vermelding vooraf, dan loopt de bedenktijd tot 12 maanden en 14 dagen.
   [iubenda, online withdrawal function](https://www.iubenda.com/en/blog/online-withdrawal-function-eu-directive-2023-2673/),
   [Hogan Lovells, mandatory withdrawal button](https://www.hoganlovells.com/en/publications/eu-consumer-protection-law-update-new-mandatory-withdrawal-button-what-online-traders-need-to-know)
9. **Misleiding**: vooraf aangevinkte keuzes, nep-labels als "meest gekozen" en aftelklokken staan in elk overzicht van
   misleidend ontwerp. [FTC, Bringing Dark Patterns to Light](https://www.ftc.gov/system/files/ftc_gov/pdf/P214800%20Dark%20Patterns%20Report%209.14.2022%20-%20FINAL.pdf)

## 2. Hoe het lokeffect hier werkt, en waar het breekt

De keuze die we willen sturen is niet Gratis tegen betalen, maar VIP tegen High roller. VIP is de lokvogel: eerlijk, compleet
(de hele stad), maar op elke rij minder dan High roller. Drie voorwaarden, als eigen vuistregel uit de bronnen hierboven:

| Voorwaarde | Waarom | Grens die ik aanhoud |
|---|---|---|
| A. High roller wint op **elke** rij van VIP | Anders is het geen dominantie maar een afweging | Geen rij waar VIP gelijk of beter is, behalve "Gelijk voor iedereen" |
| B. De stap VIP → HR is klein naast de stap Gratis → VIP | Is de tweede stap bijna even groot, dan wordt VIP het "veilige midden" (compromiseffect) en kiest de twijfelaar VIP | Verschil ≤ 35% van de VIP-prijs |
| C. Het extra is in getallen te tellen | Bij woorden en sfeer verdwijnt het effect (Frederick e.a.) | Minstens vier rijen met een getal dat bij HR hoger is |

Het breekt ook als VIP zó karig is dat hij lachwekkend wordt (dan voelt de pagina als een truc en daalt het vertrouwen) en
als de prijs van HR over een psychologische grens gaat (€10, en zwakker €8 en €9).

**De drie voorstellen** (netto = prijs / 1,21 − €0,32 betaalkosten; gemiddelde bij 35% VIP / 65% HR):

| Voorstel | Stap VIP→HR | in % van VIP | Netto VIP / HR | Gemiddeld per betaler | Jaar (10×) VIP / HR | Oordeel |
|---|---|---|---|---|---|---|
| €4,99 / €7,99 | €3 | 60% | €3,80 / €6,28 | €5,42 | €49,90 / €79,90 | **Breekt B**: HR kost 1,6× VIP, VIP wordt de logische keuze |
| €5,99 / €7,99 | €2 | 33% | €4,63 / €6,28 | €5,70 | €59,90 / €79,90 | Voldoet; HR blijft onder €8 |
| €6,99 / €8,99 | €2 | 29% | €5,46 / €7,11 | €6,53 | €69,90 / €89,90 | Voldoet het sterkst; HR boven €8 |

**De "5 euro" van de eigenaar.** Hij bedoelt "een klein beetje meer, zodat mensen High roller nemen". Bij onze prijzen is €5
verschil geen klein beetje: €4,99 / €9,99 is precies wat nu in `lid-data.js:12` staat, en dan kost HR het dubbele. €5 werkt pas
als VIP minstens €14,99 kost. Het doel van de eigenaar haal je met €2, niet met €5. Dat moet hij zo te lezen krijgen.

**Mijn voorstel aan de eigenaar: VIP €5,99, High roller €7,99 per maand.** Onderbouwing:
- Beide €2-varianten halen de voorwaarden; het verschil tussen 33% en 29% is in de praktijk niet te merken.
- Wie het goed doet, betaalt €7,99: dat is de prijs die ertoe doet. €7,99 houdt het linkercijfer onder de 8 (Thomas en
  Morwitz), ligt dichter bij het genre (Torn ±€4,50, zie 01-spel/07) en is te overzien voor een publiek vanaf 16 jaar.
- €6,99 / €8,99 levert 14,6% meer per betaler op. Het wint alleen als het niet meer dan 12,7% van de betalers kost
  (1 / 1,146). Dat weten we pas na de lancering; prijzen verhogen voor lopende leden doen we nooit, dus beginnen op €5,99 /
  €7,99 en na 8 weken pas eventueel voor nieuwe leden naar €6,99 / €8,99 is de omkeerbare kant.
- Met jaar = 10 maanden komt VIP precies op €4,99 per maand: de oude prijs blijft herkenbaar.

## 3. Toets

**Concept 08 §4.8**

| # | Wat | Oordeel |
|---|---|---|
| 1 | Drie kaarten S, M, L als bekers, HR-kader, op telefoon HR bovenaan | Goed, houden |
| 2 | VIP-kaart: "{vip_buit}% meer buit", HR: "{hr_buit}% meer buit"; korte tabel heeft een rij "Buit"; FAQ "wat meer buit" | **Fout**: koers §3.5, bespreking §15. Weg, overal |
| 3 | Gratis: "Hoofdstuk 1 van De Bezorger"; §4.4 "Hoofdstuk 2 en 3 voor VIP" | **Fout**: BRIEF, het verhaal blijft voor iedereen zoals het is |
| 4 | Label "Beste keuze" | Mening, geen feit. Wordt "Meeste voor je geld" (aantoonbaar: meer per euro) |
| 5 | Korte tabel 8 rijen plus uitklapper met "de hele tabel" | Twee tabellen die uit elkaar lopen. Eén tabel van 22 rijen, gegroepeerd, rest is "gelijk" (§5) |
| 6 | Geen jaarprijs, geen losse maand, geen proef op de pagina | Ontbreekt (bespreking §15 heeft ze wel) |
| 7 | Bedenktijd: "zeg je ja, dan vervalt de bedenktijd" | **Laten toetsen door een jurist**: een online spel is eerder een digitale dienst dan digitale inhoud; dan vervalt het recht niet bij de start maar betaal je naar rato. En sinds 19 juni 2026 hoort er dan een herroepknop bij |
| 8 | Jaar verlengen niet geregeld | Na een jaar mag het alleen per maand doorlopen (ACM). Tekst nodig |
| 9 | Zin "Voor {prijs_verschil} per maand meer dan VIP heb je alles" | Goed idee, maar "alles" is vaag. Getallen erin (§4) |

**Prototype `proto/lidmaatschap.html`** (dit is het scherm in het spel onder Jij; de site krijgt dezelfde onderdelen)

| # | Wat ik zie | Oordeel |
|---|---|---|
| 1 | 1440: drie kaarten als trap (S laag, M hoger, L hoogst), knoppen op één lijn, HR paars met gouden knop | Sterk: de maat is letterlijk te zien. Houden |
| 2 | 1440: Gratis-kaart heeft een groot leeg vlak boven de knop | Kaartlijst onderaan uitlijnen of Gratis een vijfde regel "Speel wanneer je wilt" geven; leeg oogt als "hier zit niks" |
| 3 | 390: volgorde HR, Gratis, VIP (alleen HR krijgt `order`) | **Fout**: geen logica, VIP verdwijnt onderaan. L, M, S of een menustrook (§4) |
| 4 | 390: HR-knop valt achter de tabbalk van het spel bij de eerste blik | Prijs en knop horen samen boven de vouw; lijst met voordelen onder de knop |
| 5 | Prijzen €6,99 / €8,99 | Oud voorstel van 01; uit `LID` laten komen |
| 6 | Schakelaar "Per jaar" toont niets: geen jaarprijs, geen besparing | Afmaken (§6) |
| 7 | Gratis: "Het eerste seizoen van het verhaal"; tabel "seizoen 1 / alles" | **Fout**, zie concept #3 |
| 8 | Deposito's 2/4/6 op kaart en in tabel; tekst "hogere limieten en meer speeltijd" in het casino | Bespreking §15: plafonds gelijk. Deposito's en casinolimieten horen niet op de menukaart; "meer speeltijd" in het casino is een prikkel tot gokken |
| 9 | Kaart zegt "Wachttijden 35% korter", tabel "65%" | Eén vorm kiezen: tabel "65%", kaart "Wachttijden 65% van normaal" |
| 10 | Tabel 390: "ja, met tien gebouwen extra" loopt over vier regels; HR-kolom niet uitgelicht | Korte waarden, aparte rijen voor de stad, HR-kolom getint (§5) |
| 11 | "Dit heb je nu" als uitgeschakelde knop | Geen knop maar een label; een grijze knop leest als kapot |
| 12 | Drie tipvakken (opzegbaar, casino, spelgeld) | Goed. "Maandelijks opzegbaar" wordt "Opzeggen kan altijd, met twee klikken" |
| 13 | Geen "Meest gekozen", geen aftelklok, niets voorgeselecteerd | Goed, zo houden |

## 4. Opbouw van de pagina `/lidmaatschap`

Alle bedragen en aantallen uit `LID` (`public/js/kern/regels.js`); hieronder staan de huidige waarden uit bespreking 01 §15.

**1440 px** (inhoud max. 1200 px breed, midden)

1. Banner, smal (±200 px): links kop **Kies je maat** en "Het klikspel is gratis. Met VIP of High roller ga je sneller en
   speel je de Pixelstad. Opzeggen kan altijd." Rechts de drie bekers als tekening, oplopend.
2. Schakelaar **Per maand · Per jaar (2 maanden gratis)**, rechts boven de kaarten; standaard Per maand.
3. Drie kaarten naast elkaar, links naar rechts S, M, L, breedte 30 / 32 / 38%, trap: S begint 48 px lager, M 24 px, L
   bovenaan; knoppen op één lijn. Per kaart: beker, naam, één zin, prijs groot, regel eronder, knop, dan vijf regels.
   L: paars kader `--w-hr`, lint **Meeste voor je geld**, gouden hoofdknop. M: gewone knop met rand. S: tekstknop.
4. Regel onder de kaarten, gecentreerd: **"High roller: 10 plekken, 8 missies en 12 klussen meer in de stad. Voor €2 per
   maand meer dan VIP."**
5. Strook met drie vakken: **Opzeggen kan altijd** · **Geen betere kansen te koop** · **Spelgeld blijft spelgeld**.
6. Blok **Probeer High roller een week** (alleen als je nog geen proefweek had): één zin, knop (§7).
7. **Alles naast elkaar**: de tabel uit §5, koprij plakt bij scrollen met naam, prijs en een kleine knop per kolom.
8. **Gelijk voor iedereen**: één alinea met de lijst uit §5.
9. Vier blokken in twee kolommen: **Betalen**, **Opzeggen**, **Als je lidmaatschap afloopt**, **Bedenktijd en herroepen**.
10. Vragen: zes uitklappers (die uit 08 §4.8, met de nieuwe antwoorden uit §8 hieronder).

**390 px** (16 px rand, geen horizontaal scrollen)

1. Kop **Kies je maat** en dezelfde twee zinnen (banner zonder beeld; bekers klein naast de kop).
2. **Menustrook**: drie vakjes naast elkaar (elk ±110 px), S Gratis €0 · M VIP €5,99 · L High roller €7,99, L met paars
   kader. Tikken springt naar de kaart. Zo staat de hele menukaart in één blik, ook al komen de kaarten onder elkaar.
3. Schakelaar Per maand · Per jaar, volle breedte.
4. Kaarten van groot naar klein: **High roller**, dan **VIP**, dan **Gratis** (Suk e.a.: van hoog naar laag; Gratis blijft
   in beeld en in de strook, dus er wordt niets verstopt). Per kaart in deze volgorde: naam en zin, prijs, regel
   "Voor €2 per maand meer dan VIP" (alleen L), **knop**, dan de vijf regels. Knop dus binnen het eerste scherm.
5. Regel met de getallen (punt 4 van 1440), strook met drie vakken onder elkaar, proefweekblok.
6. Tabel (§5) met plakkende koprij van 44 px: "S · M · L" met prijs eronder.
7. Gelijk voor iedereen, de vier blokken onder elkaar, de vragen.
8. Plakbalk onderaan pas als de kaarten uit beeld zijn: "High roller €7,99 per maand [Word High roller]". Verdwijnt bij de
   tabelkop en de vragen niet; nooit over de knoppen van de kaarten heen.

**Kaartteksten**

> **Gratis** · S · **€0** · Het hele klikspel en het verhaal. Voor altijd gratis.
> Alle klussen, rangen en families · Het casino, met spelgeld · Het verhaal De Bezorger · 60 energie per uur ·
> Een proefweek High roller
> [Speel gratis] (ingelogd: label "Dit heb je nu")

> **VIP** · M · **€5,99** per maand · De Pixelstad, en minder wachten.
> De Pixelstad: 50 plekken, 24 missies · 60 klussen in de stad · 75 energie per uur · Wachttijden 80% van normaal ·
> VIP achter je naam
> [Word VIP]

> **High roller** · L · **€7,99** per maand · Alles van VIP, plus de rijke kant van de stad.
> Voor €2 per maand meer dan VIP.
> De Pixelstad: 60 plekken, 32 missies · 72 klussen, waarvan 12 Kroonklussen · 90 energie per uur ·
> Wachttijden 65% van normaal · Jacht, helikopter en eigen kledinglijn
> [Word High roller]

Regel: elke regel op de L-kaart staat op dezelfde plek als op de M-kaart, met een hoger getal. Dan zie je de dominantie
zonder te lezen.

## 5. De vergelijkingstabel

Vier kolommen op 390 px: wat (136 px), S, M, L (74 px elk). Waarden hooguit 6 tekens; "ja" als vinkje met `aria-label="ja"`,
"nee" voluit. L-kolom licht paars getint; waar L hoger is dan M staat de waarde vet met een klein "+" ervoor (`aria-hidden`,
de tekst zelf zegt genoeg). Rijen die voor iedereen gelijk zijn staan **niet** in de tabel. Groepskoppen als volle rij.

| Wat | Gratis | VIP | High roller |
|---|---|---|---|
| *Prijs per maand* | €0 | €5,99 | €7,99 |
| **Klikspel** | | | |
| Klussen, rangen, families, casino | ja | ja | ja |
| Verhaal De Bezorger | ja | ja | ja |
| Energie per uur | 60 | 75 | **90** |
| Wachttijden | 100% | 80% | **65%** |
| XP-boost (30 min) | 1 p/w | 1 p/d | **2 p/d** |
| Training in de wachtrij | nee | 1 | **2** |
| Outfits bewaren | 1 | 3 | **6** |
| Geldoverzicht terugkijken | 7 d | 30 d | **90 d** |
| Kluis en deposito vanzelf | nee | ja | ja |
| Koersalarm | nee | ja | ja |
| Limietorders, export | nee | nee | **ja** |
| Label bij je naam | nee | VIP | **HR** |
| **Pixelstad** | | | |
| Toegang | proefweek | ja | ja |
| Plekken met een deur | nee | 50 | **60** |
| Verhaalmissies | nee | 24 | **32** |
| Klussen | nee | 60 | **72** |
| Wijken tegelijk | nee | 3 | **5** |
| Crew op een klus | nee | 1 | **2** |
| Soorten vervoer | nee | 8 | **12** |
| Reizen | nee | trein | **jet** |
| Maandkraak, Kroonnacht | nee | 1 | **2** |
| Eigen kledinglijn | nee | nee | **ja** |
| Hoge zaal in het casino | nee | nee | **ja** |

Daaronder, als alinea en niet als tabel: **"Gelijk voor iedereen: je kans op een klus, de buit per klus, XP per klus, wat het
casino uitbetaalt, rente, celstraf, en hoeveel zaken en panden je mag hebben. Dat kun je niet kopen."**

Waarom zo: 13 van de 25 rijen tonen in de L-kolom iets wat VIP niet heeft, en geen enkele rij is bij VIP beter (voorwaarde A).
De vette waarden in één paarse kolom zijn de "één blik". De waarden komen uit `LID`; de test van 08 §9 faalt als een rij in
`LID` geen tabelregel heeft of omgekeerd. Getallen die nog niet vastliggen (energie, boosts, vervoer) volgen bespreking 01
§15 en 05-stad-wereld/10 §3.2.

## 6. Maand, jaar en de losse maand

| | VIP | High roller | Op het scherm |
|---|---|---|---|
| Per maand, loopt door | €5,99 | €7,99 | "€7,99 per maand" |
| Per jaar (10× maand) | €59,90 | €79,90 | groot "€79,90 per jaar", klein "dat is €6,66 per maand, 2 maanden gratis" |
| Eén maand, stopt vanzelf | €5,99 | €7,99 | keuze bij het afrekenen, niet op de kaart |

- Bij Per jaar staat het **jaarbedrag groot**, het maandbedrag klein. Andersom (alleen €6,66 groot) leest als een maandprijs
  en is misleidend.
- Regel onder HR bij jaar: "Voor €20 per jaar meer dan VIP."
- **Na het jaar**: "Na een jaar loopt je lidmaatschap door per maand, voor de maandprijs, en kun je elke maand opzeggen. Een
  maand van tevoren krijg je een mail." (ACM: na de vaste looptijd alleen voor onbepaalde tijd met hooguit een maand
  opzegtermijn.) Nooit stilzwijgend een tweede jaar.
- **Losse maand**: bij het afrekenen twee keuzes, niets voorgeselecteerd: "Elke maand, tot je opzegt" en "Eén maand, stopt
  vanzelf". Zelfde prijs. Helpt ouders van 16- en 17-jarigen en wie geen abonnement wil. Geen vierde kaart: elke extra kaart
  verzwakt de menukaart. Op de pagina één regel onder de kaarten: "Liever geen abonnement? Kies bij het betalen voor één maand."
- Geen kwartaal, dagpas, levenslang of losse boosts.

## 7. Proefweek

Twee voorstellen liggen er: 48 uur (01-spel/07, bespreking §15) en 7 dagen (05-stad-wereld/10 §3.3). Ik kies **7 dagen**: de
veldproef in 10 §1.3 gaf bij 7 dagen meer betalers dan bij 3, en het verhaal opent op rang, dus een week is nodig om iets te
bouwen wat je terug wilt. Eén keer per account, vanaf rang 3, zelf te starten, **High roller** (de grootste maat; daarna terug
naar Gratis, niet naar VIP), zonder betaalgegevens, zonder aftelklok.

Op de site: blok "**Probeer High roller een week.** Gratis en zonder betaalgegevens. Daarna speel je gewoon gratis verder,
tenzij je zelf lid wordt." Knop **Start je proefweek** (ingelogd, rang 3+); anders de regel "Vanaf rang 3 kun je een week High
roller proberen." met **Speel gratis**. Op de Gratis-kaart de regel "Een proefweek High roller". Het einde van de proef is
een gewoon bericht in het spel, geen mail met "nog 1 dag!".

## 8. Opzeggen, afloop, bedenktijd: de teksten

> **Opzeggen kan altijd**
> In het spel onder Jij, Lidmaatschap, of hier als je bent ingelogd. Twee klikken. Je houdt alles tot het eind van de
> periode die je al hebt betaald, en er wordt niets meer afgeschreven. Je krijgt een mail als bevestiging.

> **Als je lidmaatschap afloopt**
> Wat je hebt verdiend, blijft van jou: geld, rang, zaken, auto's en kleding, ook de High roller-lijn. In de stad blijft je
> voortgang staan; je kunt er alleen niet in tot je weer lid bent. Penthouse en jacht gaan op slot, wat in de kluis lag gaat
> vanzelf naar je bank. Kom je terug, dan ga je verder waar je was.
> Van High roller naar VIP: lijn D en de Kroonklussen wachten op je, wijk 4 en 5 slapen.

(Bron: 05-stad-wereld/10 §3.7. Nooit "je raakt alles kwijt".)

> **Overstappen**
> Van VIP naar High roller kan meteen; je betaalt alleen het verschil voor de rest van je periode. Terug naar VIP gaat in
> bij de volgende periode.

> **Bedenktijd en herroepen**
> Je hebt 14 dagen bedenktijd. Herroep je in die tijd, dan krijg je je geld terug, min het deel dat je al hebt gespeeld.
> [Herroep je lidmaatschap hier]

(Tekst en regel eerst langs een jurist: zie toets concept #7. De knop staat op de pagina en onder Mijn account, alleen
zichtbaar binnen de 14 dagen, twee stappen, bevestiging per mail met datum en tijd. Het oude "Opzeggen" blijft ernaast.)

## 9. Knoppen

| Plek | Tekst | Niet |
|---|---|---|
| Gratis, uitgelogd | Speel gratis | Begin nu!, Registreer |
| Gratis, ingelogd zonder lid | label "Dit heb je nu" (geen knop) | uitgeschakelde knop |
| VIP / HR, uitgelogd of gratis | Word VIP · Word High roller (gaat via registreren naar afrekenen) | Upgrade, Koop nu, Claim |
| HR-kaart voor een VIP | Stap over naar High roller, eronder "Je betaalt nu €x,xx bij" | |
| VIP-kaart voor een HR | link "Terug naar VIP" | |
| Eigen kaart van een lid | label "Dit heb je nu, tot {datum}", link "Opzeggen" | |
| Proef | Start je proefweek | Gratis proberen! |
| Laatste stap afrekenen | **Nu betalen €7,99** (wet: duidelijk dat je een betaalplicht aangaat) | Verder, Doorgaan, Bevestigen |
| Opzeggen | Lidmaatschap opzeggen → "Ja, zeg op" / "Nee, toch niet" | "Nee, ik wil mijn voordelen kwijt" |
| Herroepen | Herroep je lidmaatschap hier → Bevestig herroepen | |

## 10. Wat eruit kan en wat moet blijven

**Eruit**: buit als lidvoordeel (kaart, tabel, FAQ), "hoofdstuk 1 / seizoen 1" voor Gratis, deposito's en casinolimieten op de
menukaart, "meer speeltijd" in het casino, label "Beste keuze", twee aparte tabellen, de volgorde HR-Gratis-VIP op telefoon,
de uitgeschakelde knop, €4,99 / €9,99 in `lid-data.js`.
**Blijven**: S-M-L als bekers en de trap op desktop, paars kader en gouden knop voor HR, de "€2 meer"-regel, de drie vakken,
geen aftelklok, niets voorgeselecteerd, opzeggen op site en in het spel.
**Erbij**: menustrook op 390, jaarprijs en losse maand, proefweekblok, "Gelijk voor iedereen", afloop-tekst, herroepknop,
plakkende tabelkop, regel over na het jaar.

## 11. Vijf beslispunten

1. **Prijs €5,99 / €7,99 voorleggen, met €6,99 / €8,99 als tweede en €4,99 / €7,99 afgewezen.** De eigenaar krijgt de zin:
   "€2 is jouw 'klein beetje meer'; €5 verschil maakt High roller het dubbele van VIP." Risico als we het niet doen: de
   eigenaar kiest €4,99 / €9,99 op zijn eigen voorbeeld en de menukaart verkoopt VIP.
2. **Geen rij waar VIP gelijk of beter is, en elk HR-voordeel als getal.** Advies: de tabel van §5 als poort voor 01 en 05;
   wat HR extra krijgt moet bij de lancering af zijn. Risico: zonder zichtbare dominantie werkt het lokeffect niet (Frederick
   e.a.) en betaalt HR €2 voor een label.
3. **Buit, deposito's en casinolimieten van de menukaart.** Advies: concept 08 §4.8, §4.9 en het prototype aanpassen.
   Risico: de pagina spreekt de vaste regel tegen en de eerste recensie zegt "pay to win".
4. **Telefoon: menustrook plus kaarten L, M, S, knop boven de voordelen.** Risico: in de huidige volgorde zakt VIP weg, de
   vergelijking die de lokvogel moet maken gebeurt niet, en de HR-knop valt buiten het eerste scherm.
5. **Jaar 10×, daarna per maand; losse maand; proefweek 7 dagen; herroepknop.** Advies: zo, en bedenktijd plus herroepknop
   door een jurist laten toetsen voor de lancering. Risico: een jaar dat stilzwijgend een jaar verlengt of een ontbrekende
   herroepknop geeft ACM-klachten, en dan loopt de bedenktijd tot ruim een jaar.
