# Bespreking 08: website en teksten

Voorzitter van de bespreekronde voor het vakgebied website en teksten. Gelezen: `BRIEF.md`, `00-koers.md`,
`LEESMIJ-ontwerpers.md`, het concept `08-website-teksten.md` (versie 1), de tien adviezen in `specialisten/08-website/`
(01 landingspagina, 02 eindredactie, 03 vindbaarheid, 04 hulp en contact, 05 privacy, 06 consumentenrecht, 07 prijspagina,
08 laadtijd, 09 formulieren, 10 merk en toon), ontwerp 01 versie 2, ontwerp 03 versie 2, `specialisten/03-ui/10-microcopy.md`
en `specialisten/07-casino/07-regels-verantwoord.md`. Voor de feiten over het verhaal heb ik de verhaalbestanden zelf gelezen
(`verhaal-titel.js`, `verhaal-intro.js`, `verhaal-s1*.js`, `stad-story.js`, `verhaal.html`), niet alleen de README.

**Wat de eigenaar wil**, en waar ik elk besluit tegen leg: een landingspagina waarop elk onderdeel een eigen tab heeft met
uitleg, duidelijk, met goede kleuren, iconen en banners; menselijke tekst zonder spelfouten en zonder middenstreepjes; alle
teksten van de site goed doordacht, ook de veelgestelde vragen en de contactpagina. De verhaalmodus verandert niet; de site
beschrijft hem en die beschrijving moet kloppen.

**De tien besluiten van de groepseigenaar** heb ik verwerkt zonder ze te bespreken: feiten uit de herziene ontwerpen (1),
nooit kans, buit of casinokansen voor leden (2), de prijsvoorstellen als plaatshouder (3), de tab Klussen (4), het klikspel als
eerste beeld en banners uit de bouwdoos (5), het woordmerk met de brugboog (6), registreren met vier velden (7), geen trucs en
een herroepknop (8), geen afkomst of echte wijken (9), juridische teksten als concept (10).

**Wat er gebeurd is.** Alle besluiten hieronder staan in `08-website-teksten.md` versie 2 (opbouw, techniek, stijl) en in
`08-teksten/` (één bestand per pagina met de definitieve teksten). Het voorstel voor het controlescript,
`08-teksten/site-check.voorstel.js`, geeft op alle teksten 0 fouten en 0 waarschuwingen, ook met de spellingcontrole tegen de
woordenlijst van OpenTaal. Daarna heb ik elke zin nog een keer gelezen alsof ik hem hardop zeg; de verbeteringen uit die ronde
staan in §13.

**Let op bij het lezen van de adviezen.** Een paar adviezen gaan uit van een oudere stand: 02 noemt "Overzicht" als eerste
scherm (03 versie 2 koos "Start") en "Seizoen 2 · Twee bazen" voor leden (die titels komen uit een oude README; het verhaal
heeft nu één seizoen); 09 wil de herstelcode pas later in het spel (besluit 7 zegt: voor iedereen); 06 laat 16- en 17-jarigen
een losse maand kopen (zie §8). Ik noem het per punt.

---

## 1. Opbouw van de startpagina en de tabs

**Concept.** Acht tabs met eigen adres (Spel, Pixelstad, Verhaal, Misdaden, Casino, Families, Lidmaatschap, Hulp). Startpagina
kort: banner met de Pixelstad, feitenrij met casinospellen, acht tegels, drie stappen, menukaart, vier vragen. Per tab banner,
drie tot zes blokken, één knop. Banner op de telefoon 4:5 met de tekst eronder.

**Specialisten.**
- *01 Landingspagina*: tabs als echte adressen, vast sjabloon en `<details>` zijn goed. Fout: de 4:5-banner duwt de knop onder
  de vouw (knop op ±750 px); de Pixelstad als eerste beeld belooft wat gratis spelers niet krijgen; acht tegels herhalen de
  tabbalk; casinospellen in de feitenrij zetten gokken in het eerste scherm; geen blok met echte schermen; het wel/niet-blok
  van de oude site verdwijnt; geen grens aan de lengte. Wil: banner 3:2, hooguit zes uitlegblokken, startpagina negen blokken
  met "Zo ziet het eruit", zes tegels en "Wat we wel en niet doen", "Verder lezen" onder elk slotblok.
- *03-ui-ux versie 2 §9.2*: zelfde tokens en iconen als het spel, tabkleur alleen voor streep, icoon en bannerrand, knoppen
  messing. Het concept had eigen hexwaarden en "knop in tabkleur".
- *08 Laadtijd*: banners als SVG uit de bouwdoos, niet als schermafdruk (40 tot 90 KB op het LCP-pad); alleen de Pixelstad als
  AVIF/WebP.
- *10 Merk*: geen gleufhoed, geen flats als decor bij de Westbuurt.

**Goed** en blijft: tabs als adressen, alles van de server, één sjabloon, `<details>`, geen hamburgermenu voor de tabs, het
politiebord in het inlogvenster, "Doodlopende steeg".
**Fout** en eruit: Pixelstad als eerste beeld, 4:5 op de telefoon, acht tegels, casinospellen in de feitenrij, eigen
tabkleuren, knoppen in tabkleur.
**Beter**: echte schermen vroeg op de pagina, het wel/niet-blok terug in korte vorm, een maximum aan blokken.

**Tegenspraak en besluit.**

| Vraag | Kant A | Kant B | Besluit en reden |
|---|---|---|---|
| Kop van de banner op `/` | concept: "Van {rang_eerste} tot {rang_laatste}" (sterke kop, eindredactie wil hem houden) | 01: zegt in vijf seconden niet wat het is; 10: "Peetvader" in de kop verheerlijkt de top | **"Gratis misdaadspel in je browser"** als h1, de kernzin uit 10 als tekst eronder. De h1 moet het onderwerp van de titel dragen (03 vindbaarheid). De rangen staan in de feitenrij en op `/spel` |
| Hoofdknop op Pixelstad | concept: "Bekijk het lidmaatschap" | 01: iemand zonder account eerst naar gratis spelen | **"Speel gratis" als hoofdknop, "Bekijk het lidmaatschap" als tweede link**; voor een ingelogd lid "Naar de Pixelstad". Wie een week wil proberen, moet eerst een account en een rang hebben |
| Knop in de casinobanner | concept: "Speel {naam}" per spel | 07-regels: het casino mag nooit het lokkertje zijn | **Geen knop in de banner van `/casino`**; per spel één knop onderaan. Slotblok "Het casino vind je in het spel, vanaf rang ..." |
| Startpagina tegels | concept: acht | 01: zes, Lidmaatschap en Hulp hebben eigen blokken | **Zes** (Spel, Klussen, Pixelstad, Verhaal, Families, Casino) |
| Icoon van de tab Spel | 03: gleufhoed | 10: hoed is het cliché van elk maffiaspel | **`deur`** uit de site-set. De hoed blijft weg uit merk en tabs |

De opbouw per tab staat in het hoofdbestand §2.4 en §3, en per pagina in `08-teksten/01` tot `09`.

---

## 2. De 26 beloftes die niet kloppen

De eindredacteur vond 26 zinnen in het concept die het spel niet waarmaakt. Dit was het zwaarste punt van de ronde: een lezer
vergeeft een stijve zin, maar geen belofte die niet klopt. Ik heb elke regel opnieuw nagelopen in ontwerp 01 versie 2, 05, 06,
07 en in de verhaalbestanden. Kolom "Nu" is de tekst in versie 2.

| # | Wat het concept zei | Wat klopt (bron) | Nu |
|---|---|---|---|
| F1 | leden "{vip_buit}% meer buit" | nooit kans of buit voor leden (01 §0.10, besluit 2) | weg van kaarten, tabel en vragen; "Je kans en je buit zijn voor iedereen gelijk, ook in het casino" |
| F2 | speldag van {speldag_uur} uur, zaken betalen "elke speldag" uit | één dagwissel om 5.00 uur, zaken vullen een kas (01 §1, §9.8) | "Een dag in Onderwereld", kas die je ophaalt; het woord "speldag" staat op de verboden lijst |
| F3 | tank vol na 20 minuten | basistank is 3 uur aanvulling, eerste dag 3 keer zo snel (01 §4.1) | `{tank_vol}` en `{tank_vol_eerste_dag}` |
| F4 | "Training en ontspannen": sauna en weekend weg tegen fouten | ontspannen is weg (01 §11); sauna en weekend weg bestaan wel als **opkikkers** voor energie, betaald met zwart (01 §4.1) | de eindredacteur schrapte de sauna helemaal; dat is te veel. Nu: "Is je tank leeg, dan geeft koffie op de hoek of een middag in de sauna je wat energie terug. Dat betaal je met zwart geld." |
| F5 | "Wit geld zet je op de bank" en stap "Zet geld op de bank" | zwart is contant, wit staat altijd op de bank; een nieuwe speler heeft alleen zwart (01 §8) | nieuwe tekst; gidsstap 4 wordt "Neem een baantje" |
| F6 | maatpak "geloofwaardiger bij fraude" | stijl Zakenman: inkomen en XP, nadeel vluchten (06 §6.4) | "In een maatpak verdien je meer met je zaken, maar je rent er slecht in" |
| F7 | "Ondertitels staan altijd aan" | ondertitels en overslaan in de instellingen (`verhaal-instellingen.js`) | aangepast |
| F8 | "Hoofdstuk 1, 2, 3", hoofdstuk 2 en 3 voor leden | het verhaal heeft **seizoen 1** (proloog en 15 hoofdstukken), gratis voor iedereen; het titelscherm meldt seizoen 2 aan (`verhaal-titel.js`). Het advies van 02 ("Seizoen 2 · Twee bazen voor VIP") komt uit een oude README en klopt ook niet | "Seizoen 1 · gratis voor iedereen", geen titels van hoofdstukken (het spel toont ze pas als je ze speelt), het volgende seizoen als zin van de eigenaar (`{verhaal_volgend}`) |
| F9 | "Je rijdt zelf door de stad", banner "Luca op zijn scooter" | Luca fietst op een rode fiets; in seizoen 1 is de scooter alleen iets om voor te sparen | "Je fietst zelf door de stad"; banner: rode fiets voor de pizzeria |
| F10 | "advocaat of lagere borg, sneller buiten" | borg van je bank, cel hooguit 60 minuten, één ontsnappoging (01 §7.3, §7.4) | aangepast, met `{cel_max}` |
| F11 | "VIP-kleding in de winkels" | VIP koopt in dezelfde winkels; alleen High roller heeft een eigen lijn (01 §13) | weg; tabelrij "Eigen kledinglijn: nee, nee, ja" |
| F12 | in je huis slapen voor energie (stad) | staat niet in 05 | "Je loopt er rond en richt het in zoals je wilt" |
| F13 | "telefoon van de laatste vijf jaar" | ondergrens nog open (04) | `{apparaat_min}` |
| F14 | "Je ziet altijd hoe lang je speelt" | herinnering als je die aanzet (07 §7) | "Ook kun je een herinnering laten komen die zegt hoe lang je speelt ..." |
| F15 | "Winst gaat naar je contante geld" | 07 zegt "kleur volgt het geld", 01 §10 noemt het casino een witwasroute met 12% heffing: de ontwerpen spreken elkaar tegen | stap 3 zegt alleen "Je winst staat meteen bij je geld"; de zin over wit en zwart wacht op één regel (groepseigenaar, punt 3) |
| F16 | loketkansspel.nl | de Rijksoverheid verwijst naar OpenOverGokken | openovergokken.nl, op casino, in de voet en in hulp |
| F17 | Europees ODR-platform | gesloten in juli 2025 | weg |
| F18 | "als je lid bent, vinden we je via je betaling" | een lid heeft altijd een e-mailadres | weg; herstel met herstelcode of e-mail, anders niet |
| F19 | "beginscherm" voor het eerste scherm | 03 versie 2: **Start** (de eindredacteur schreef "Overzicht", dat is achterhaald) | "Start" |
| F20 | "Wacht een uur" bij de rem | rem is drie berichten per uur | "Je hebt het afgelopen uur al drie berichten gestuurd. Over {rem_tijd} ..." |
| F21 | casinoknoppen "Ja, ik ben 18" en "Nee, terug" | leeftijd komt uit de geboortedatum (besluit 7); geen knop "Ik ben 18" | eerste-bezoekscherm met "Naar het casino" en "Liever niet" |
| F22 | drie verhalen over account verwijderen | één regel: meteen dicht, na 14 dagen weg, tot dan terug te draaien (05) | gelijk in vraag, `/account`, privacy en mail |
| F23 | "iemand die niet besliste kijkt opnieuw" | niet waar te maken met één beheerder | "We kijken alles opnieuw na, met wat jij ons stuurt" |
| F24 | grote klus "samen, hangt af van de familie" | 01 §11: één keer per dag, rekent met je rang | "Die levert meer op dan een gewone klus van je rang, en je kunt hem één keer per dag doen" |
| F25 | "Gebruikte codes zijn weer vrij" | niet besloten | weg |
| F26 | "per maand" tegenover "per 30 dagen" (01 §13) | besluit 3: per maand | overal "per maand"; 01 §13 moet mee (groepseigenaar, punt 6) |

Bij het nalopen vond ik nog zes beloftes die de eindredacteur niet noemde:

| # | Wat er stond | Wat klopt | Nu |
|---|---|---|---|
| F27 | "Hier zit het geld: de bank, de beurs en het station" (Domstad) | 05: Domstad is geld, fraude en je eigen huis | "Hier zit het geld, en hier woon je zelf" |
| F28 | prijspagina-advies: tabelrij "Hoge zaal in het casino: alleen High roller" | besluit 2: alleen inzetlimiet en uiterlijk | rij weg; "Hoogste inzet in het casino" met plaatshouders |
| F29 | 07-casino §1: achterzaal met baccarat alleen voor leden | besluit 2 | op de site staat dat alle spellen voor iedereen zijn; 07 moet mee (groepseigenaar, punt 2) |
| F30 | "Een maatpak ... valt op als je wegrent" en "complete set geeft wat extra" | set van 3 of 5 stukken geeft een setvoordeel én het nadeel van de stijl (06 §6.4) | "Draag je drie of vijf stukken uit één stijl, dan krijg je er een voordeel bij, maar ook het nadeel van die stijl" |
| F31 | verhaal "Hoofdstuk 1 gratis, daarna VIP" in de titel van `/verhaalmodus` (advies 03) | seizoen 1 is gratis voor iedereen, verhaal staat niet op de menukaart (01 §13) | beschrijving zonder lidmaatschap |
| F32 | 01 §3.1 en §13: een proefweekend van 48 uur | besluit 3: een proefweek | overal "een week", zeven dagen |

---

## 3. Stijl en woordkeus

**Concept.** Stijlgids §6: je en jij, geen gedachtestreepjes, geen drieslagen, tabel "Wat we niet schrijven", vaste termen,
tien voorbeelden. Geen enkel gedachtestreepje in de spelerstekst.

**Specialisten.**
- *02 Eindredactie*: de basis is sterk (geen streepje, geen u, geen reclamewoord) en een paar zinnen moeten blijven ("Maar
  ergens moet je beginnen", "Het huis wint op den duur, ook hier", "Doodlopende steeg"). Zwak: negen keer "van X tot Y",
  negen drieslagen, slotblokken als vraag ("Klaar om ...?"), alles even lang, holle stukjes, "nobody", "Updates", een paar
  zinnen die schuren, Google en Facebook op de cookiepagina. Tien regels voor wie later schrijft.
- *03-ui/10 Microcopy*: woordenlijst (klus, bajes en cel, contant, zwart geld, niveau, Start), knoppen in de onbepaalde wijs,
  nooit OK, Ja of Nee op een knop, ’ als apostrof.
- *10 Merk*: één stem, wisselende toon; bij geld en leeftijd zakelijk; "verzonnen" bewust in de kernzin.

**Tegenspraak en besluit.**

| Vraag | Besluit en reden |
|---|---|
| "Van {rang_eerste} tot {rang_laatste}" houden (02) of weg (01, 10) | Weg uit de banner (§1). "Van bedelen bij Centraal tot de kroonjuwelen" mag één keer, op de tegel Klussen; op `/klussen` zelf "De kleinste is bedelen bij Centraal, de grootste zijn de kroonjuwelen" |
| `€250` (08 §6.3, microcopy) of `€ 250` met harde spatie (03 versie 2) | **`€ 250` met U+00A0**, zoals 03 versie 2 besloot. De controle eist het |
| "Ja" en "Nee" op knoppen | Nooit op een knop die iets doet. Wel als antwoord in een formulier ("Ben je lid of was je dat?") |
| Hoeveel Engels | De lijst uit 08 §6.4 plus: update, bonus, free, jackpot, win, karakter (wordt personage) |
| Drieslagen die informatie geven | Mogen, maar alleen met een reden op de uitzonderingenlijst van het script (42 stuks, elk met een reden). Zo blijft het een bewuste keuze |
| Microcopy "speldag" | Vervalt: er is geen speldag meer (01). Het woord staat op de verboden lijst |

**Uit de herschrijving** (alles staat in `08-teksten/`): geen slotblok als vraag; "niemand" in plaats van "nobody";
"Veranderingen" in plaats van "Updates"; geen merken op de cookiepagina; elke vraag in de hulp eindigt op een vraagteken en
begint het antwoord met het antwoord; zinnen boven 25 woorden gesplitst (na de eerste versie waren dat er bijna twintig, vooral in de
voorwaarden).

---

## 4. Adressen, titels en beschrijvingen

**Concept.** `/misdaden`, `/verhaalmodus`, titels met de merknaam aan het eind, beschrijvingen 120 tot 160 tekens, robots.txt
plus noindex op inlogpagina’s.

**Specialisten.**
- *03 Vindbaarheid*: "Onderwereld" is een gewoon woord uit het misdaadnieuws; zonder "spel" of "maffiaspel" in titels
  verdwijnt de site. Alleen `noindex` op inlogpagina’s, niet ook robots.txt (anders ziet Google de noindex nooit). Een 301 voor
  hoofdletters, een slash aan het eind en andere hosts. Familiepagina’s alleen indexeren met 150 woorden eigen tekst.
  Casinopagina’s met informatieve titels. Woordenlijst `VERBODEN_SEO`.
- *10 Merk*: "maffiaspel" alleen in titel en beschrijving, nooit als ondertitel (besluit 6 bevestigt dit).
- *02 Eindredactie* en *microcopy*: de tab heet Klussen, het adres mag `/misdaden` blijven.

**Tegenspraak en besluit.**

| Vraag | Kant A | Kant B | Besluit |
|---|---|---|---|
| Adres van de tab Klussen | 02 en microcopy: `/misdaden` blijft, zoekers typen "misdaden" | 03: adres en tabnaam gelijk, het woord "misdaden" kan in de titel | **`/klussen`**, met een 301 vanaf `/misdaden`; titel "Alle {aantal_klussen} klussen en misdaden · Onderwereld". Het script staat "misdaden" alleen in titel en beschrijving toe |
| Familiepagina’s | concept: `/families/<id>` | 03: dunne pagina’s schaden | **Ankers op `/families`** tot elke familie 150 woorden eigen tekst heeft; `/families/<id>` stuurt met een 301 naar het anker |
| `maffiaspel` | concept: in lopende tekst | 10: alleen titel en meta | **Alleen in titels en beschrijvingen**, en in `alternateName` |

Titels zijn nageteld met de voorbeeldwaarden in het script (€ 250, 20 rangen, 60 klussen, 10 spellen, 12 families): alle
titels ≤ 60 tekens, alle beschrijvingen van de tabs 120 tot 160 tekens.

---

## 5. Gestructureerde gegevens en deelbeelden

**Concept.** `VideoGame` met drie `Offer`, `Organization`, `FAQPage` voor 28 vragen en voor de zes op lidmaatschap,
`BreadcrumbList`, `NewsArticle`; één deelbeeld per tab, bijgesneden uit de banner.

**Specialisten.** *03*: `FAQPage` levert sinds 7 mei 2026 geen rijk resultaat meer, dus schrappen; `VideoGame` alleen geeft
ook niets, dus `WebSite` met `alternateName` erbij; maandprijs als `UnitPriceSpecification` met `billingDuration`, niet
`eligibleDuration`; nooit `aggregateRating`. Deelbeelden bij de build met Playwright, 34 stuks, hash in het adres zodat
WhatsApp een nieuw beeld ophaalt. *10*: onderwerp in het middelste vierkant (berichtenapps snijden bij), geen getallen in
beeld. *08*: deelbeeld ≤ 80 KB, nooit in de pagina.

**Besluit.** Allemaal overgenomen (hoofdbestand §6.2 en §6.3). Er was geen tegenspraak. Eén aanvulling: de alt-tekst van elk
deelbeeld staat bij de pagina in `08-teksten/`, zodat de eindredactie hem ook leest.

---

## 6. Hulp, veelgestelde vragen en contact

**Concept.** 28 vragen in zes groepen, "Je eerste kwartier", contactformulier met keuzelijst, e-mail, gebruikersnaam,
spelersnaam en bericht (4.000 tekens); kopie van het bericht naar het opgegeven adres; "We hebben geen telefoon voor spelers".

**Specialisten.**
- *04 Hulp en contact*: geen groep "Problemen oplossen", geen zoekfunctie (Ctrl+F is er geen), de speler moet zelf apparaat en
  browser typen, de kopie naar een vrij adres maakt het formulier een spamrelais, geen meldknop terwijl de DSA die vraagt, geen
  nummer per bericht, "geen telefoon" botst met de ACM. Wil: acht groepen, zoeken op de server, zes "meest gevraagd",
  ±46 vragen, onderwerpen als knoppen met eerst passende antwoorden, context automatisch mee, meldknop met redenen uit de
  spelregels, motivering bij elke maatregel, "binnen twee werkdagen", statuspagina buiten Railway.
- *02 Eindredactie*: per vraag een oordeel; "Ik ben mijn wachtwoord vergeten." is geen vraag.
- *05 Privacy* en *09 Formulieren*: herstelcode in plaats van "neem contact op" (anders kan een vreemde een account overnemen).

**Goed** en blijft: de eerlijke toon, een anker per vraag, genummerde spelregels, bezwaar binnen 30 dagen en besluit in 14
dagen. **Eruit**: Ctrl+F, de keuzelijst, de kopie naar een vrij adres, de tweede beoordelaar, "geen telefoon", "Lijkt het op
Omerta?". **Erbij**: zoeken, acht groepen, meldknop, context, nummer per bericht, statusregel.

**Tegenspraak en besluit.**

| Vraag | Kant A | Kant B | Besluit en reden |
|---|---|---|---|
| Aantal vragen | concept 28 | 04 ±46, eigenaar "goed doordacht" | **57 vragen in acht groepen** (lijst in `09-hulp.md`). Elke vraag die spelers in de eerste maanden stellen, staat erin; 3 tot 11 per groep |
| Vraag of taak als kop | 02: elke vraag eindigt op een vraagteken | 04: koppen in spelerstaal ("Ik kan niet inloggen") | **Beide**: de kop is de zin van de speler, met de vraag erachter ("Ik kan niet inloggen. Wat nu?") |
| Vinkje "technische gegevens mee" | 04: standaard aan | besluit 8: niets voorgeselecteerd | **Standaard uit**, met één zin waarom het helpt bij Iets werkt niet en Geld kwijt |
| Telefoon | concept: "geen telefoon" | 04, 06: de ACM noemt een telefoonnummer verplicht | **Plaatshouder voor nummer en belmomenten** op `/contact` en in de voorwaarden; de jurist bevestigt |
| "Je eerste kwartier" | concept: op `/hulp` | 04: naar `/spel#begin` | **Op `/spel`**; de hulp linkt ernaar |
| Meldknop | 02-techniek: later | 04: DSA art. 16 vraagt het bij de lancering | **Bij de lancering**, met beheer van meldingen |

---

## 7. Privacy

**Concept.** Privacyverklaring met tabel (gegevens, doel, grond, termijn), "IP bijvoorbeeld 30 dagen", leeftijd met grond
"wettelijke plicht", Mollie als verwerker.

**Specialist 05.** Minder vragen is minder risico; herstelcode voor wie geen e-mail heeft; grond is meestal de overeenkomst;
IP-adressen zijn persoonsgegevens, ook gehasht; geen derden in de pagina (Google Fonts staat nog in vier pagina’s en in het
bevroren verhaal); register van verwerkingen nodig; Railway is een Amerikaans bedrijf (EU-regio kiezen, DPA tekenen); Mollie
is zelf verantwoordelijke. Fout in het concept: "wettelijke plicht" bij leeftijd bestaat niet, IP-termijn klopt niet met het
ontwerp, metingen en back-ups ontbreken, recht op beperking ontbreekt. Wil: tabel van 23 verwerkingen met termijnen, schema-
aanpassingen (`herstel_hash`, `berichten`, `verwijderd`), "Mijn gegevens" in het spel, datalekdraaiboek.

**Besluit.** Overgenomen, aangepast aan besluit 7: geen e-mail bij registreren, wel geboortemaand en geboortejaar (in de tekst
met grond "overeenkomst", omdat de leeftijd bepaalt wat je mag spelen). E-mail pas bij betalen. Tellen van bezoeken zonder
cookie (advies 03) staat erin. Mollie en Railway staan er als plaatshouder, omdat de eigenaar de partijen nog kiest. Tekst in
`12-privacy.md`, met het juristkader bovenaan.

**Wat de site moet tonen en wat elders hoort.** De verwerkingentabel en het datalekdraaiboek zijn intern (`docs/privacy/`).
De bevroren kopie van het verhaal laadt nog Google Fonts (`verhaal.html:20-21`); dat raakt `/verhaal`, dat ik niet mag
veranderen. Zie de lijst voor de groepseigenaar, punt 8.

---

## 8. Voorwaarden en de koop- en opzegstroom

**Concept.** Voorwaarden in twaalf artikelen; bedenktijd met de keuze "meteen beginnen en afzien" of "pas na 14 dagen
beginnen"; opzeggen met één bevestiging; ODR-link; "per maand".

**Specialisten.**
- *06 Consumentenrecht*: een online spel is eerder een dienst dan digitale inhoud; dan vervalt de bedenktijd niet met een
  vinkje maar betaal je naar rato. Sinds juni 2026 een herroepknop (art. 6:230oa BW), los van opzeggen. Informatie vlak voor de
  knop, een knop die zegt dat je betaalt, prijs altijd inclusief btw, opzeggen in twee klikken zonder drempels, geen
  stilzwijgend verlengd jaar, geen prijsverhoging in de eerste drie maanden, telefoonnummer verplicht, geen ODR-link. Concept
  voorwaarden in twintig artikelen.
- *07 Prijspagina*: herroepknop "Herroep je lidmaatschap hier", opzeggen met "Ja, zeg op" en "Nee, toch niet".
- *07-casino/07 Regels*: betalen 18+; spelgeld nooit te koop, uit te betalen of over te dragen.

**Tegenspraak en besluit.**

| Vraag | Kant A | Kant B | Besluit en reden |
|---|---|---|---|
| Bedenktijd | concept: afstandsvinkje, of pas na 14 dagen beginnen | 06: meteen beginnen, herroepen kan 14 dagen, terug naar rato | **06** (besluit 8). "Zeg je nee, dan begint het pas na 14 dagen" verdwijnt: niemand koopt een lidmaatschap om te wachten |
| 16 en 17 jaar | 06: losse maand met toestemming van een ouder | 07-regels en 09: betalen 18+ | **Betalen vanaf 18** bij de lancering. Eén regel, door de server te controleren uit `geboren`. Of een losse maand voor 16 en 17 met toestemming kan, is een vraag voor de eigenaar en de jurist |
| Knoppen bij opzeggen | 07: "Ja, zeg op" en "Nee, toch niet" | microcopy: nooit Ja of Nee, knoppen noemen hun uitkomst | **"Opzeggen" en "Lid blijven"**, even groot |
| Knoptekst bij betalen | 07: "Nu betalen € 7,99" | 06: geen "nu" (druk op 16-jarigen), "Betalen en lid worden" of letterlijk "Bestelling met betalingsverplichting" | **"Betalen en lid worden"**, bij één maand "Betalen"; de jurist toetst (HR 4 oktober 2024) |
| Account verwijderen tijdens een lidmaatschap | 09-hulp concept: "zeg eerst op" | 04: het lidmaatschap stopt vanzelf | **Stopt vanzelf, zonder geld terug**; staat bij de knop, met de tip eerst te herroepen binnen de bedenktijd |
| Jaar | 01: jaar = 10 maanden | 06: geen jaar dat zichzelf met een jaar verlengt | **Jaar in één keer, daarna per maand**, elke maand opzegbaar, mail een maand vooraf |

De stroom, stap voor stap, met alle teksten: `08-lidmaatschap.md` (afrekenen, opzeggen, herroepen, proefweek) en
`16-mails.md` (bevestiging, aankondiging, opzegging, herroeping, prijswijziging). De voorwaarden in `13-voorwaarden.md` volgen
06 met deze besluiten; het wettelijke modelformulier komt als bijlage, in de u-vorm van de wet en daarom uitgezonderd van de
controle.

---

## 9. De prijspagina en de vergelijkingstabel

**Concept.** Drie kaarten S, M, L met een L-kaart die 8% hoger is; korte tabel van acht rijen plus een uitklapper met "de hele
tabel"; label "Beste keuze"; "Voor {prijs_verschil} per maand meer dan VIP heb je alles".

**Specialisten.**
- *07 Prijspagina*: het lokeffect werkt alleen als High roller op elke rij wint en dat in getallen te zien is; de stap van VIP
  naar High roller moet klein zijn (≤ 35% van VIP). € 4,99 / € 7,99 breekt dat (60%); € 5,99 / € 7,99 voldoet en houdt High
  roller onder € 8. De "5 euro" van de eigenaar is bij deze prijzen geen klein beetje: € 2 is het. Eén tabel van 25 rijen,
  menustrook op de telefoon, kaarten van groot naar klein, jaar = 10 maanden met het jaarbedrag groot, losse maand als keuze bij
  afrekenen, proefweek van zeven dagen, label "Meeste voor je geld".
- *10 Merk*: label "Alles erin"; geen fiche of dobbelsteen bij High roller.
- *06 Consumentenrecht*: "Beste keuze" is een oordeel zonder grond; elke kaart een eigen knop, niets voorgeselecteerd.
- *07-casino/07*: casinorij alleen inzetlimiet en uiterlijk; "meer speeltijd" in het casino is een prikkel tot gokken.

**Goed** en blijft: de bekers S, M, L, de trap op de computer, paars kader en gouden knop voor High roller, de "€ 2 meer"-regel,
geen aftelklok, niets voorgeselecteerd. **Eruit**: buit, deposito’s en casinozaal op de menukaart, "Beste keuze", twee
tabellen, een uitgeschakelde knop "Dit heb je nu".

**Tegenspraak en besluit.**

| Vraag | Kant A | Kant B | Besluit en reden |
|---|---|---|---|
| Label op de L-kaart | 07: "Meeste voor je geld" | 10: "Alles erin" | **"Alles erin"**. Het is waar en meetbaar (High roller heeft alles van VIP en meer), en het is geen oordeel over de lezer. "Meeste voor je geld" moet je met een rekensom onderbouwen die de pagina niet toont |
| Volgorde op de telefoon | 07: groot naar klein met een menustrook | 06: Gratis, VIP, High roller of HR boven met alle drie volledig | **High roller, VIP, Gratis, met de menustrook bovenaan**: die laat alle drie tegelijk zien, dus er valt niets weg |
| Rijen in de tabel | 07: 22 tot 25 rijen, waaronder "Hoge zaal in het casino" | besluit 2 | **25 rijen** (lijst in `08-lidmaatschap.md` §8). "Hoge zaal" weg, "Hoogste inzet in het casino" erin met plaatshouders. Rijen die voor iedereen gelijk zijn staan in een alinea "Gelijk voor iedereen" |
| Wachttijd als "65% van normaal" of "35% korter" | 07: één vorm | 02: "korter" zegt meer | **Tabel 100%, 80%, 65%; kaart "20% korter", "35% korter"**. Eén waarde in `LID`, twee vormen; "normaal" komt niet voor |
| Proefweek of proefweekend | 01: 48 uur | 07 en besluit 3: een week | **Zeven dagen**, vanaf rang `{rang_proef}` |

Bij het controleren van de 25 rijen vond ik dat "VIP gelijk aan High roller" voorkomt bij twee ja/nee-rijen (zwart geld vanzelf
naar de kluis; klikspel en verhaal). Voorwaarde A van 07 ("geen rij waar VIP gelijk is") houdt dan niet letterlijk. Dat is goed
zo: de rijen met getallen tonen de dominantie, en een rij weglaten om de regel te halen zou de tabel onvolledig maken.

---

## 10. Registreren en inloggen

**Concept.** Vijf velden (naam, wachtwoord, e-mail optioneel, vinkje 16+, vinkje voorwaarden); zonder e-mail geen herstel;
casino met "Ja, ik ben 18".

**Specialisten.**
- *09 Formulieren*: weinig vragen; NIST-regels voor wachtwoorden (lengte, lijst van veelgebruikte, geen eisen aan tekens,
  plakken mag); geboortemaand en -jaar in plaats van vinkjes, leeftijd vanaf de maand erna; herstelcode als erkende route;
  bots zonder puzzel; CSRF-uitzondering voor formulieren zonder script; sessie die stil ververst; alle meldingen in één tabel.
- *05 Privacy*: herstelcode bij registreren, één keer tonen.
- *01 Landingspagina*: twee velden en één vinkje; e-mail na de eerste klus.
- *07-casino/07*: 18+ uit de geboortedatum.

**Tegenspraak en besluit.**

| Vraag | Kant A | Kant B | Besluit en reden |
|---|---|---|---|
| Wanneer de herstelcode | 09: later in het spel (kaart "Bewaar je toegang") | 05: direct bij registreren | **Direct na registreren, voor iedereen** (besluit 7). Eén scherm met Kopieer en Download, en een knop die meteen werkt. Wie het overslaat, mist anders het enige herstel |
| E-mail later optioneel toevoegen | 09: ja, in het spel | besluit 7: e-mail pas bij betalen | **Pas bij betalen.** Geen apart e-mailveld voor gratis spelers: minder gegevens, één route |
| Vinkje voor de voorwaarden | concept: verplicht vinkje | 09: zin onder de knop | **Zin onder de knop** bij een gratis account; bij betalen wel een vinkje. De jurist toetst |
| Wachtwoord minimaal | 02-techniek: 10 | NIST: 15 zonder tweede factor | **10**, met de lijst van veelgebruikte wachtwoorden en de rem (09 §3.3) |

Alle velden, hulpteksten en meldingen staan in `15-account.md`, ook voor inloggen, herstellen met code of e-mail,
gebruikersnaam vergeten, te jong, verbannen en Mijn account.

---

## 11. Laadtijd met budgetten

**Concept.** Voorpagina ≤ 300 KB, tab ≤ 400 KB, LCP ≤ 2,5 s lokaal met 4× vertraging.

**Specialist 08.** Gemeten op de huidige `/`: LCP 1,51 s, load 3,30 s, 33 verzoeken, 230 KB, 1.435 elementen. Te ruim en lokaal
zonder netwerkrem zegt LCP niets. Wil: budget per pagina op het profiel van 02 (≤ 120 KB, ≤ 8 verzoeken, LCP ≤ 1,8 s), alles lui
behalve de banner, fonts van vijf naar twee, kritieke css inline, spelbundels vooraf halen bij het inlogvenster, AV1 alleen als
die echt kleiner is, budgetten in `npm test`.

**Tegenspraak en besluit.** Eén botsing: concept §3.3 wilde schermafdrukken in AVIF en JPEG als banner, 08 en 03 versie 2 de
bouwdoos. Besluit 5 beslist: **bouwdoos, behalve de tab Pixelstad**. De rest van 08 is overgenomen (hoofdbestand §7). De
budgetten gelden voor de bouw; deze ronde schrijft alleen tekst, dus er is nog niets te meten.

---

## 12. Merk en toon

**Concept.** Gleufhoed als icoon, oranje neon op de oude site, "Nederlands maffiaspel" als genre, families met afkomst in de
data, stadsdeel "Maashaven" met smokkel.

**Specialist 10.** Woordmerk met de brugboog (de O als brug met spiegeling), Bitter 800 als paden, favicon en app-icoon in zes
bestanden; ondertitel "Een Nederlands misdaadspel"; kernzin met "verzonnen"; stem van iemand uit de buurt; lijst "Nooit op de
site"; families nooit naar afkomst, geen echte wijken bij misdaad; label "Alles erin"; geen gokbeeld bij High roller.

**Besluit.** Besluiten 6 en 9 nemen het grootste deel over. Daarbovenop:

| Vraag | Besluit en reden |
|---|---|
| Stadsdeelnaam Maashaven (echte buurt in Rotterdam-Zuid) | De site gebruikt de namen van ontwerp 05 (Grachtengordel, Domstad, Maashaven) en beschrijft Maashaven met "torens en havenkranen" en "de haven en wat erdoor gaat", niet met smokkel. De naam zelf is van 05; de vraag staat al op de lijst van de bespreking van 05 (punt 4) en hier bij de groepseigenaar |
| Echte plekken in klussen (Centraal, Dam, Zuidas, Wassenaar) | Monumenten en straten als decor mogen (10 beeldregel 3). Het script weigert alleen een lijst echte woonwijken en woorden voor afkomst |
| Verhaalbanner | Bouwdoos: rode fiets met bezorgtas voor een pizzeria. Geen flats, geen Luca uit `persoon.js` (die lijkt niet op de Luca uit het verhaal) |
| "Een verhaal in Onderwereld" | Label boven de kop van `/verhaalmodus`, zoals 10 voorstelt |

---

## 13. Mijn eigen leesronde

Na het controlescript heb ik alle 1.122 regels spelerstekst nog een keer gelezen alsof ik ze hardop zeg. Wat ik daarna nog
veranderde:

- "Ben je langer weg, dan gaat wat er over is in een reserve" las als ambtenarentaal. Nu: "Is je tank vol terwijl je weg bent,
  dan loopt er een reserve op."
- "Vanaf {rang_proef} probeer je hem een week gratis" (Pixelstad): "hem" was onduidelijk en de proef is High roller, niet de
  stad. Nu: "Vanaf rang {rang_proef} kun je een week High roller proberen, zonder te betalen." Overal "vanaf rang ..." in plaats
  van "vanaf Sjacheraar", omdat een nieuwe speler niet weet dat Sjacheraar een rang is.
- "Merk je dat spelen je meer kost dan het oplevert" was vaag over wat het kost. Nu: "Merk je dat je meer speelt dan je wilt".
- "Ziet iemand het aanbieden, meld het dan" was geen gewone zin. Nu: "Zie je iemand die het aanbiedt, meld het dan."
- Privacy: "of je in het casino mag en mag betalen" en "kan het bij je gegevens" schuurden; herschreven.
- Nieuws: "Wat er nieuw is, wat er verdween en waarom iedereen opnieuw begint" en "een stuk Amsterdam, een stuk Utrecht en een
  stuk Rotterdam" waren precies de ritmische drieslagen die de eigenaar niet wil. Herschreven.
- Het script zelf kreeg drie verbeteringen tijdens het werk: tabellen per cel, inversie ("Ben je lid, dan ...") geen drieslag,
  en "misdaden" alleen in titels toegestaan.

---

## Voor de groepseigenaar

Punten die een ander vakgebied raken of die ik niet zelf kan besluiten.

| # | Punt | Keuzes | Mijn voorkeur |
|---|---|---|---|
| 1 | Casinolimieten per lidmaatschap | 01 §13: ×1 / ×2 / ×4; 07 §6: ×1 / ×1,5 / ×3; 07-regels: ×1 / ×1,5 / ×2 | **×1 / ×1,5 / ×2** (07-regels): het opvallendste casinovoordeel zo klein mogelijk, omdat 16- en 17-jarigen de menukaart ook zien. Op de site staat een plaatshouder |
| 2 | Achterzaal (baccarat) en High roller-zaal | 07 §1: achterzaal alleen voor VIP en HR; 01 §13: HR-zaal; besluit 2: alleen limieten en uiterlijk | Baccarat voor iedereen, leden alleen een eigen laken en kaartkleur. 07 en 01 §13 aanpassen |
| 3 | Casino als witwasroute | 01 §10: route 3 met 12% heffing; 07 §5.5: "kleur volgt het geld, het casino wast niet" | Kiezen. De site zegt nu niets over wit en zwart bij casinowinst; daarna komt er één zin bij |
| 4 | Naam Maashaven | houden (05) of een verzonnen naam (10) | verzonnen naam, eerst nagaan dat die niet bestaat; hoort bij 05 |
| 5 | Wat na afloop gebeurt met auto’s boven de garage van Gratis en outfits boven het aantal van Gratis | blijven staan zonder bij te kopen, of iets anders | 01 beslist; in de tekst staat een `[[ONTWERP 01]]` dat de bouw tegenhoudt |
| 6 | "Per maand" of "per 30 dagen" | 01 §13 zegt 30 dagen; besluit 3 zegt per maand | 01 §13 aanpassen naar per maand (kalendermaand bij de betaalprovider) |
| 7 | Menupaden in het spel | de site verwijst naar Jij › Profiel en instellingen, Jij › Lidmaatschap, Jij › Uitrusting, Geld › Geldstromen | 03 bevestigt deze namen, anders kloppen de antwoorden in de hulp niet |
| 8 | Google Fonts in de bevroren kopie van `/verhaal` | laten (verhaal bevroren) of lokale fonts in de kopie | lokale fonts bij het bevriezen (koers §2.1), anders blijft een privacylek dat de privacyverklaring niet kan noemen |
| 9 | Ranglijst uitzetten en profiel openbaar | staat in 05-privacy en op `/account`, niet in 01 | 01 en 02 nemen `ranglijst_uit` en `profiel_publiek` op |
| 10 | Familieteksten zonder afkomst | data in 01 §11 | 01 levert per familie één zin en één voordeel zonder afkomst of echte wijk; het script controleert het |
| 11 | Banner van de startpagina | voorbeeldpersoon 3 uit "Wie ben jij?" (06) | 06 bevestigt welke voorbeeldpersoon; liefst niet steeds dezelfde huidskleur op alle banners |
| 12 | Statuspagina | eigen `status.<domein>` bij een externe dienst, of geen | wel, op een andere host dan Railway; 02 kiest de dienst |
| 13 | `{apparaat_min}`, `{aantal_minigames}`, `{startgeld}`, `{beloning_fout}` | open in 04 en 01 | vastzetten voor de bouw van de site begint |

## Voor de eigenaar en een jurist

Eerst de eigenaar, dan de jurist. Zonder deze antwoorden gaat de eerste betaling niet live.

**Voor de eigenaar**

1. **Prijzen** bevestigen: VIP € 5,99 en High roller € 7,99 per maand, een jaar voor tien maanden (€ 59,90 en € 79,90), een
   losse maand, een proefweek High roller zonder betaalgegevens. "€ 2 is jouw klein beetje meer; € 5 verschil maakt High roller
   bijna het dubbele van VIP." Terugval als je meer per betaler wilt: € 6,99 en € 8,99.
2. **Bedrijfsgegevens**: naam en vestigingsadres zoals bij de KvK (een postbus is geen vestigingsadres; bespreek met de jurist
   of een flexplek kan als je je huisadres niet wilt tonen), KvK, btw-id, e-mail voor hulp en privacy, telefoonnummer met
   belmomenten, eigen domein (nu staat mob.lunxa.com op elke deelkaart).
3. **Betaalprovider en betaalmethoden**, hoster (EU-regio, DPA tekenen), mailprovider (EU, zonder volgen).
4. **Reactietijd** die je waarmaakt (voorstel: twee werkdagen) en een plan voor vakantie (`trager_tot`).
5. **Cadeaucodes** ja of nee.
6. **Reset**: blijven de accounts bestaan, of begint iedereen helemaal opnieuw? (bepaalt één zin in het nieuwsbericht)
7. **De zin over seizoen 2** van De Bezorger (het titelscherm noemt nog 24 november).
8. **Merknaam**: laat Onderwereld nagaan in het Benelux-merkenregister; het is een gewoon woord.

**Voor de jurist** (privacy, consumentenrecht, kansspelrecht)

1. Is een lidmaatschap van een online spel een digitale dienst of digitale inhoud? Klopt "herroepen binnen 14 dagen met geld
   terug naar rato" met de rekenregel in het hoofdbestand §9, en is het vinkje "Ik wil dat mijn lidmaatschap meteen begint"
   genoeg (art. 6:230t BW)?
2. Is "Betalen en lid worden" een geldige bestelknop na HR 4 oktober 2024, of moet het "Bestelling met betalingsverplichting"
   zijn?
3. Herroepknop (art. 6:230oa BW): voldoen "Aankoop herroepen", het scherm met "Herroeping bevestigen", de mail met datum en tijd
   en `/herroepen` zonder inloggen?
4. Telefoonnummer: verplicht, en mag het beperkte belmomenten hebben? Welk adres als de eigenaar vanuit huis werkt?
5. Betalen alleen vanaf 18, of mag een 16- of 17-jarige met toestemming van een ouder een losse maand nemen (art. 1:234 BW)?
6. Volstaat een zelf ingevulde geboortemaand en -jaar voor 16+ en voor 18+ in het casino en bij betalen, of verwacht de AP of
   de DSA meer?
7. Valt het casino (spelgeld zonder waarde, hogere inzetlimiet voor leden) buiten de Wet op de kansspelen? Telt de
   familiekas (spelgeld dat automatisch onder spelers wordt verdeeld) als overdraagbaarheid?
8. Volstaat de zin "Door een account te maken ga je akkoord met de voorwaarden" bij een gratis account?
9. Privacy: is gerechtvaardigd belang de goede grond voor het opsporen van valsspelen met reactietijden, en is een DPIA nodig?
   Data Privacy Framework of standaardclausules bij de hoster? Valt tellen zonder cookie onder de uitzondering voor analyse?
10. Voorwaarden: zijn de artikelen over maatregelen (17), storing (14), reset (15) en aansprakelijkheid (19) redelijk; hoeveel
    dagen vooraf moet een afschrijving aangekondigd worden; is aansluiten bij een geschillencommissie zinvol?
11. DSA: zijn contactpunt, meldknop, motivering en bezwaar zoals beschreven genoeg voor een klein bedrijf?
12. Het wettelijke modelformulier voor herroeping invullen en controleren.
