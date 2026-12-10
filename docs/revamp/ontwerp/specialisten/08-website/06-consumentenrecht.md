# Specialist 06: consumentenrecht voor het lidmaatschap

Vakgebied website. Gelezen: BRIEF, 00-koers, inventaris 08 (§3.2, §4), ontwerp 08-website-teksten (§1, §4.8, §4.9, §4.10,
§4.14, §4.17, §4.19, §8), 01-spel-economie §13, specialisten 01-spel/07-lidmaatschap en 02-techniek/07-betalingen, en de huidige
code (`lp-views.js:421-480`, `pages/lid.js`: nog geen betaling, prijzen "voorlopig, per maand, inclusief btw").

**Ik ben geen advocaat.** Dit is een lijst van feiten, keuzes en bronnen (gelezen december 2026) zodat de eigenaar en een
jurist kunnen beslissen. Niets hiervan gaat live zonder dat een jurist het heeft nagekeken.

## 1. De eisen, met bron

| # | Eis | Wat het voor ons betekent | Bron |
|---|---|---|---|
| E1 | **Bedenktijd 14 dagen** bij koop op afstand, ook voor diensten en abonnementen | Geldt voor elke losse maand en voor de eerste betaling van een abonnement. Verlengingen zijn geen nieuwe koop | ACM Bedenktijd |
| E2 | **Direct beginnen**: bij *digitale inhoud* vervalt de bedenktijd alleen met vooraf gevraagd akkoord, erkenning en bevestiging daarvan. Bij een *dienst* die langer loopt dan 14 dagen vervalt hij niet; wie herroept, betaalt naar rato wat al geleverd is | Een online spel met een lidmaatschap voor 30 dagen lijkt eerder een (digitale) dienst dan losse digitale inhoud. Dan werkt het vinkje "ik zie af van mijn bedenktijd" niet en moet je naar rato terugbetalen (zie §3.1) | ACM Bedenktijd; HvJ C-641/19 PE Digital |
| E3 | **Herroepingsknop** (art. 6:230oa BW) vanaf 19/25 juni 2026: één duidelijke knop ("hier de overeenkomst herroepen"), daarna een bevestigingsknop ("herroeping bevestigen"), daarna direct een bevestiging per mail met wat herroepen is en datum en tijd. Inloggen mag, een account aanmaken niet. Alleen gegevens vragen die nodig zijn | Moet er de hele bedenktijd staan, los van "opzeggen". Zonder knop kan de bedenktijd oplopen tot een jaar | Kamerstuk 36860 nr. 3; ACM herroepingsknop; Ondernemersplein |
| E4 | **Informatie vlak voor de knop** (6:230v lid 2): wat je krijgt, totaalprijs inclusief btw per periode, looptijd, dat het verlengt en hoe je opzegt, minimale duur. Betaalmethoden aan het begin (lid 4) | Eén overzichtsscherm vóór de betaalknop | art. 6:230v BW |
| E5 | **Bestelknop** moet zelf zeggen dat je gaat betalen. "Bestelling plaatsen" is niet genoeg; "bestelling met betalingsverplichting" wel. Anders is de overeenkomst vernietigbaar | Tekst op onze laatste knop, niet die van de betaalprovider | 6:230v lid 3; HR 4 okt 2024 (Stibbe) |
| E6 | **Prijs altijd totaal, inclusief btw**, zonder kosten achter een i-tje | "€8,99 per maand, inclusief btw" overal, ook in mails en voorwaarden | ACM Leidraad 2024 §2 |
| E7 | **Opzeggen** zoals je afsloot: online, zonder drempels, logisch vindbaar, met bevestiging en einddatum. Niet drie keer doorklikken, geen "weet je het echt zeker" in herhaling, geen verstopte link. ACM raadt twee klikken aan (Amazon Prime) | Twee klikken vanaf "Mijn account" en in het spel | ACM online opzeggen; ACM Amazon Prime; Leidraad §9 |
| E8 | **Stilzwijgend verlengen** mag alleen als je dat bij het afsluiten meldt, en dan moet de klant na de eerste periode op elk moment kunnen opzeggen met hooguit een maand opzegtermijn. Proefabonnementen nooit verlengen | Maandabonnement: prima. Kwartaal of jaar dat zichzelf weer met een kwartaal of jaar verlengt: niet | 6:236 onder j BW; Ondernemersplein |
| E9 | **Prijsverhoging** in de eerste drie maanden zonder recht om te ontbinden is een verboden beding | Prijswijziging: 30 dagen vooraf mailen, kosteloos opzeggen, nooit in de eerste 3 maanden | 6:236 onder i BW |
| E10 | **Wijzigen van de dienst** mag alleen met een gegronde reden in de voorwaarden, zonder extra kosten, met uitleg. Heeft het meer dan geringe nadelige gevolgen, dan mag de klant binnen 30 dagen kosteloos ontbinden | Een reset van de spelstand of het schrappen van een betaald stadsdeel is zo'n wijziging: vooraf mailen, kosteloos stoppen, ongebruikte deel terug | art. 7:50al BW |
| E11 | **Niet-werkende dienst**: de klant heeft recht op herstel, prijsvermindering of ontbinding | Storingen compenseren, op verzoek ook in geld (§3.6) | art. 7:50ai e.v. BW |
| E12 | **Bedrijfsgegevens** vóór de koop goed vindbaar: naam zoals bij KvK, vestigingsadres zoals bij KvK, e-mail, **telefoonnummer**, KvK- en btw-nummer, klachtenregeling en geschillencommissie als je die hebt | Contactpagina, voet, voorwaarden, elke bevestigingsmail. "We hebben geen telefoon" (08 §4.10) mag niet | ACM Bedrijfsgegevens; 3:15d, 6:230m BW |
| E13 | **Geen aftelklok** als het aanbod na nul doorloopt, **geen schaarste** die niet echt is, **geen nep-populariteit**, labels als "Beste koop" moeten waar zijn, opties evenwichtig tonen, nooit iets vooraf aanvinken (ook niet automatisch verlengen), geen upgrade-aanbod na een verloren ronde | Zie §3.4, de menukaart | ACM Leidraad 2024 §4, §7, §8, §11, §14 |
| E14 | **Kinderen**: geen directe aansporing "Koop nu" aan minderjarigen (zwarte lijst), extra zorg; Epic kreeg €1,125 mln voor aftelklokken en "Koop nu". CPC-beginselen: prijzen in euro, geen druk, minderjarigen beschermen | Wij zijn 16+, dus 16- en 17-jarigen zijn er. Neutrale knopteksten in advertenties en het spel | ACM Epic; CPC-beginselen (Reed Smith) |
| E15 | **Minderjarigen** zijn handelingsonbekwaam tenzij een ouder toestemming gaf; die wordt vermoed bij wat gebruikelijk is voor hun leeftijd. Zonder toestemming is de koop vernietigbaar | Of €7 tot €9 per maand "gebruikelijk" is voor 16 of 17, is onzeker. Zie §3.5 | art. 1:234 BW (lid 3); 3:32 BW |
| E16 | **ODR-platform** van de EU is op 19 juli 2025 gesloten; de verwijzing hoeft en moet niet meer | Weg uit voorwaarden art. 11 (08 §4.17) | ECC Nederland |
| E17 | **In aantocht**: Digital Fairness Act (voorstel 11 nov. 2026): makkelijker opzeggen, bewuste keuze bij verlenging, herinnering voor een proef betaald wordt, verbod op dark patterns, regels voor minderjarigen. Plus een voorstel om de richtlijn consumentenrechten te vereenvoudigen. Nog geen wet | Wie nu al §3 volgt, hoeft straks weinig te veranderen | Euronews; Lewis Silkin |

## 2. Toets van wat er ligt

**Goed**: prijzen inclusief btw (`lp-views.js:480`, 08 §8.6); e-mail verplicht bij betalen (08 §1.5); opzeggen op site en in het
spel met één bevestiging (08 §4.19); bevestigingsmails met einddatum (08 §4.14 mail 5); voorwaarden als pdf bij de welkomstmail
(duurzame drager); los kopen eerst (betalingen §3.1); bestaande leden houden hun prijs (betalingen §3.4); geen spelgeld of kisten
te koop; "geen aftelklokken, geen nog maar 3 plekken" (lidmaatschap §3.5); proefweekend zonder betaalgegevens dat vanzelf stopt.

**Fout of zwak**

| # | Waar | Wat | Wat het moet zijn |
|---|---|---|---|
| T1 | betalingen §1.3, §3.4 "herroepen"; lidmaatschap §3.5; 08 §4.8 en mail 3 | Gaat uit van "vinkje = afstand van bedenktijd" (regel voor digitale inhoud) plus één keer per account volledig terug | Per koop 14 dagen, herroepen kan altijd, terugbetalen naar rato (§3.1). De jurist bepaalt of afstand toch kan |
| T2 | 08 §4.8 "Bedenktijd" | "Zeg je nee, dan begint het pas na 14 dagen": niemand koopt een lidmaatschap om twee weken te wachten | Eén regel: je begint meteen, herroepen kan 14 dagen, je betaalt alleen de dagen dat je lid was |
| T3 | 08 §4.10 | "We hebben geen telefoon voor spelers" | Telefoonnummer is verplicht; bereikbaarheidstijden mogen erbij |
| T4 | 08 §4.17 art. 11 | Verwijst naar het ODR-platform | Weghalen (E16) |
| T5 | 08 §4.17 art. 8.1 en 2.3 | Reset en bijwerken zonder recht om te stoppen | Volgens 7:50al (E10), zie voorwaarden art. 14 |
| T6 | 08 §4.17 art. 9.2 | Geen terugbetaling bij elke sluiting "wegens misbruik" | Alleen bij valsspelen of betaalfraude, en dan hooguit de lopende maand; bij twijfel of eigen fout naar rato terug |
| T7 | 08 §4.8 kaarten | "{vip_buit}% meer buit" en "Hoofdstuk 1 van De Bezorger" | Economie §13 en lidmaatschap §3.2 zeggen: buit gelijk, verhaal voor iedereen. Een voordeel noemen dat niet bestaat, is misleidend. Kaarttekst moet uit dezelfde tabel komen als de code |
| T8 | 08 §4.8 | Label "Beste keuze" | Smaakoordeel zonder grond. Wel: een feitelijk label dat je kunt laten zien (§3.4) |
| T9 | economie §13; lidmaatschap §3.1 | Kwartaal (€17,99 / €22,99) en jaar (10× maand) zonder regel voor verlengen | Alleen als losse aankoop zonder verlenging, of na de eerste periode doorlopen per maand (E8) |
| T10 | economie §13 "per 30 dagen"; betalingen §3.4 "kalendermaand"; site "per maand" | Drie eenheden | Eén eenheid overal (beslispunt 4) |
| T11 | economie €6,99/€8,99; lidmaatschap €5,99/€7,99; 08 vragen €4,99/€7,99 | Drie prijsvoorstellen | Juridisch maakt de hoogte niet uit; wel dat site, spel, mail en voorwaarden één bron lezen |
| T12 | betalingen §3.4 | Incasso start 3 dagen vóór het einde. Wie in die 3 dagen opzegt, betaalt toch een maand | Opzegging na start van de incasso: die betaling automatisch terug |
| T13 | 08 §8.7 | Knop "Lid worden met betaalplicht" | Kan, maar stijf. Zie §3.2 stap 5 |
| T14 | 08 §4.8 en lidmaatschap §3.5 | Herroepen en opzeggen staan in één blok | Twee aparte knoppen met eigen naam, anders verwart de speler ze |

## 3. Aanbevelingen

### 3.1 Bedenktijd: de veilige route

Het lidmaatschap verkopen als **dienst**: de speler vraagt bij de koop om meteen te beginnen; herroept hij binnen 14 dagen, dan
krijgt hij het geld terug min de dagen dat hij lid was. Dat is wettelijk het minimum als het een dienst is, en ruimhartiger dan
nodig als het digitale inhoud is. Het risico is klein (hooguit één maandprijs per koop) en het is eenvoudig uit te leggen.

```js
// lid/herroep.js: per betaling 'los' of 'eerste' (en 'upgrade' voor het verschil), binnen 14 dagen na betaald_op
const dag = 864e5;
const gebruikt = Math.max(1, Math.ceil((nu - b.periode_van) / dag));     // begonnen dagen
const totaal   = Math.round((b.periode_tot - b.periode_van) / dag);
const terug_cent = b.bedrag_cent - Math.ceil(b.bedrag_cent * gebruikt / totaal);
// HR €8,99, herroepen op dag 4 van 31: betaalt 117 cent, krijgt 782 cent terug
```
Daarna: `lid_periode.tot = nu`, abonnement `gestopt('herroepen')`, mail. Geen limiet "één keer per account": elke nieuwe koop
heeft zijn eigen bedenktijd. Misbruik (elke maand kopen en herroepen) kost de speler nog steeds de gebruikte dagen.

### 3.2 Koopstroom, stap voor stap

1. **Menukaart** (`/lidmaatschap` en in het spel). Elke kaart heeft een eigen knop ("VIP kiezen", "High roller kiezen"). Niets
   is voorgeselecteerd.
2. **Inloggen en e-mail**: account met bevestigd e-mailadres (nodig voor de bevestiging op een duurzame drager).
3. **Begin van het bestelscherm**: "Je betaalt met iDEAL of creditcard." (6:230v lid 4.)
4. **Overzicht, vlak boven de knop** (E4), in gewone tekstgrootte:
   > **High roller** · €8,99 per maand, inclusief btw
   > Alles van VIP, plus het penthouse, het jacht, het vliegveld en een eigen verhaallijn in de Pixelstad. [Alle verschillen]
   > Je betaalt vandaag €8,99. Daarna elke maand €8,99, tot je opzegt. Opzeggen kan altijd online; je houdt alles tot het eind van de maand die je al betaalde.
   > Je lidmaatschap begint meteen. Bedenk je je binnen 14 dagen, dan krijg je je geld terug min de dagen dat je lid was.
   > [Voorwaarden (pdf)] · [Privacy]

   Leeftijd (verplicht, niets aangevinkt): ◯ Ik ben 18 jaar of ouder · ◯ Ik ben 16 of 17 en mijn ouder of voogd vindt het goed.
   Vinkje (verplicht, leeg): ☐ Ik wil dat mijn lidmaatschap meteen begint.
   Bij los kopen vervalt de zin over elke maand: "Dit is één maand. Daarna stopt het vanzelf."
5. **Knop**: "Betalen en lid worden" (abonnement) of "Betalen" (los). Wil de jurist geen risico, dan letterlijk "Bestelling met
   betalingsverplichting". Knoptekst zonder uitroepteken, zonder "Nu".
6. **Betaalprovider** (iDEAL of kaart). Terug op `/game/lid?b=…`.
7. **Bevestiging** op het scherm en per mail, uiterlijk vóór het lidmaatschap ingaat: plan, prijs, betaaldatum, volgende
   afschrijving, dat de speler vroeg om meteen te beginnen (6:230t), herroepen en hoe (link naar de knop plus modelformulier),
   opzeggen en hoe, bewijsnummer, bedrijfsgegevens, voorwaarden als pdf. Bij incasso: de aankondiging van de volgende afschrijving.
8. **Herroepingsknop** 14 dagen zichtbaar op `/account` en in het spel onder Lidmaatschap: "Aankoop herroepen". Daarna een scherm
   met de koop, het bedrag dat terugkomt en de knop "Herroeping bevestigen". Direct een mail met wat herroepen is, datum en tijd.
   Voor wie niet kan inloggen: `/herroepen` met gebruikersnaam, e-mailadres en bewijsnummer (geen account maken nodig).
9. **Overstappen** VIP naar High roller is een nieuwe koop van het verschil: zelfde stappen 4 tot 7, met het bedrag erbij.

### 3.3 Opzegstroom, stap voor stap

1. **Vindbaar**: "Lidmaatschap opzeggen" op `/account`, in het spel onder Profiel, Lidmaatschap, in de voet ("Mijn account") en
   bij Hulp. Uitgelogd: `/opzeggen` vraagt eerst inloggen, met als uitweg het contactformulier (onderwerp "Opzeggen").
2. **Klik 1**: "Lidmaatschap opzeggen".
3. **Klik 2**, één scherm: "Je lidmaatschap High roller stopt op 14 februari. Tot dan kun je alles gebruiken. Er wordt niets meer
   afgeschreven." [Opzegging bevestigen] [Terug]. Geen kortingsaanbod ervoor, geen schuldgevoel ("je crew mist je"), geen tweede
   vraag. Het "Terug"-knopje even groot als de bevestiging, niet groter.
4. **Direct**: `opgezegd`, `incasso_op = NULL`; liep er al een incasso (T12), dan gaat die automatisch terug.
5. **Mail** met einddatum en tijdstip van opzeggen (mail 5 in 08 §4.14 is goed).
6. **Doorgaan** tot de einddatum met één klik. Na de einddatum: gewoon Gratis, alle bezit blijft.

### 3.4 De menukaart: mag dat, en hoe eerlijk

**Het lokeffect zelf is toegestaan.** De wet bepaalt de prijs niet en verbiedt niet dat High roller weinig meer kost dan VIP.
Het wordt pas misleidend of agressief door de manier van tonen. Regels voor de kaart:

| Mag | Mag niet |
|---|---|
| Drie kaarten naast elkaar, gelijk lettertype voor de prijs | VIP of Gratis vaag, klein of weggedrukt (visuele inmenging, Leidraad §9) |
| HR met een kader en een label dat je kunt onderbouwen: "Meeste voor je geld" (HR geeft meer per euro, tabel 13) | "Beste keuze", "Meest gekozen" of "Populairst" zonder cijfers |
| Zin onder de kaarten: "Voor €2 per maand meer dan VIP krijg je ook …" (feitelijk) | Nep-vergelijkingsprijs ("normaal €12,99"), doorgestreepte prijzen die nooit golden |
| Elke kaart een eigen, gelijk ogende knop | Een keuzerondje of plan dat al op HR staat, of HR als standaard bij "Lid worden" |
| Telefoon: volgorde Gratis, VIP, HR (of HR boven, maar dan alle drie volledig) | Aftelklok, "nog 2 uur", "nog maar 50 plekken", "aanbieding vervalt" |
| Volledige verschillentabel uitklapbaar, uit dezelfde code als het spel | Voordelen noemen die het spel niet geeft (T7) |
| In het spel een rustige link "Lidmaatschap" | Pop-up met upgrade na een mislukte klus, cel of verloren casinospel (Leidraad §11) |
| Neutrale werkwoorden: "kiezen", "bekijken" | "Koop nu", "Word nu High roller" in advertenties en meldingen (16- en 17-jarigen, E14) |

### 3.5 Minderjarigen

Spelen vanaf 16, betalen: abonnement alleen 18+; 16 en 17 alleen los kopen (geen verlenging, geen incasso) met de verklaring
dat een ouder het goed vindt. Meldt een ouder zich dat er geen toestemming was: stoppen en het ongebruikte deel terugbetalen, zonder
discussie. Geen ID-controle (te zwaar en privacygevoelig); de jurist kijkt of dit voldoende is.

### 3.6 Storing, ban en stoppen

- **Storing** door ons: is het spel of de Pixelstad meer dan 12 uur aaneen of meer dan 24 uur in een maand niet te gebruiken, dan
  krijgen alle leden automatisch evenveel hele dagen erbij (`lid_periode` bron `compensatie`). Wie liever geld wil, krijgt op
  verzoek het deel van de maandprijs terug (E11: dagen erbij mag de keuze voor geld niet wegnemen).
- **Ban** wegens valsspelen of betaalfraude: incasso stopt meteen, de lopende maand niet terug. Andere bans en een ban die bij
  bezwaar onterecht blijkt: naar rato terug of de dagen terug.
- **Account zelf verwijderen**: geldt als opzeggen per direct, geen terugbetaling, dat staat bij de verwijderknop.
- **Reset of groot nadeel** (E10): 30 dagen vooraf mailen, wie wil stopt kosteloos en krijgt het ongebruikte deel terug.
- **Stoppen met het spel**: 30 dagen vooraf, ongebruikte deel terug.

### 3.7 Bedrijfsgegevens en het huisadres

Verplicht op de site: naam zoals bij de KvK, vestigingsadres zoals bij de KvK, e-mail, telefoonnummer, KvK-nummer, btw-id. Het
**btw-id** (NL…B01 en verder, zonder BSN), niet het omzetbelastingnummer. De KvK kan het bezoekadres van een eenmanszaak in het
register afschermen, maar dat haalt de plicht om op de website een vestigingsadres te noemen niet weg, en een postbus is geen
vestigingsadres. Keuzes om met de jurist te bespreken: (a) het huisadres tonen; (b) een echte werkplek elders (flexplek of
bedrijfsverzamelgebouw) als vestiging inschrijven; (c) een bv verandert niets aan de adresplicht. Telefoon: een apart nummer
(VoIP of tweede simkaart) met vaste tijden, bijvoorbeeld "dinsdag en donderdag van 19.00 tot 20.00 uur". Of de
kleineondernemersregeling past (dan geen btw rekenen en de tekst "inclusief btw" aanpassen) is een vraag voor de boekhouder.

## 4. Concepttekst algemene voorwaarden (vervangt 08 §4.17)

> [[EIGENAAR: concept, eerst laten nakijken door een jurist. Vul alles tussen dubbele haken in.]]
>
> **Algemene voorwaarden van Onderwereld** · *Versie {versie_voorwaarden}, geldig vanaf {datum_voorwaarden}*
>
> **1. Wie we zijn**
> Onderwereld is een spel van [[EIGENAAR: naam zoals bij de KvK]], [[EIGENAAR: vestigingsadres zoals bij de KvK]], KvK [[EIGENAAR: KvK-nummer]], btw [[EIGENAAR: btw-id]]. E-mail [[EIGENAAR: e-mailadres]], telefoon [[EIGENAAR: telefoonnummer]] ([[EIGENAAR: bereikbaarheidstijden]]). Of via het [contactformulier](/contact). In deze voorwaarden heten wij "wij" en heet jij "je".
>
> **2. Wanneer deze voorwaarden gelden**
> 2.1 Deze voorwaarden gelden voor je account en voor elk lidmaatschap dat je bij ons koopt. De [spelregels](/spelregels) horen erbij.
> 2.2 Je leest ze voor je een account maakt en voor je betaalt. Je kunt ze opslaan als pdf. Bij elke betaling sturen we ze mee.
> 2.3 Willen we deze voorwaarden veranderen, dan mailen we je minstens 30 dagen vooraf. Ben je het er niet mee eens, dan kun je kosteloos opzeggen voor de nieuwe versie ingaat.
>
> **3. Het spel**
> 3.1 Onderwereld is een spel. Alle personen, families en gebeurtenissen zijn verzonnen.
> 3.2 Je speelt het klikspel en het verhaal gratis. De Pixelstad en de extra's van VIP en High roller horen bij een lidmaatschap.
> 3.3 We werken het spel bij om het beter, eerlijker of veiliger te maken, om fouten te herstellen of omdat de wet het vraagt. Daarvoor betaal je nooit extra. Gaat er voor leden iets belangrijks op achteruit, dan staat in artikel 14 wat je dan kunt doen.
>
> **4. Je account**
> 4.1 Je moet 16 jaar of ouder zijn om te spelen, en 18 jaar of ouder voor het casino in het spel.
> 4.2 Je hebt één account. Het is van jou alleen: je mag het niet verkopen, ruilen of aan iemand anders geven.
> 4.3 Je zorgt zelf dat niemand anders je wachtwoord kent.
>
> **5. Spelgeld**
> 5.1 Alles wat je in het spel hebt, zoals geld, spullen, panden en voortgang, is spelgeld. Het heeft buiten het spel geen waarde en je kunt het niet omzetten in echt geld, ook niet in het casino.
> 5.2 Je kunt spelgeld en spullen niet kopen, en je mag ze ook buiten het spel niet verkopen.
>
> **6. Lidmaatschap: wat je koopt**
> 6.1 Je kunt VIP of High roller nemen als abonnement per [[EIGENAAR: maand of 30 dagen]] of als losse [[EIGENAAR: maand of 30 dagen]] zonder verlenging.
> 6.2 Wat je krijgt, staat op de pagina [Lidmaatschap](/lidmaatschap). De versie die gold toen je betaalde, sturen we mee in je bevestiging.
> 6.3 Een lidmaatschap geeft tempo, gemak en extra inhoud. Het geeft nooit meer kans op klussen of in het casino.
> 6.4 Om te betalen heb je een bevestigd e-mailadres nodig.
>
> **7. Prijs en betalen**
> 7.1 Alle prijzen zijn in euro's en inclusief btw. Er komen geen andere kosten bij.
> 7.2 Je betaalt vooraf, met [[EIGENAAR: betaalmethoden]] via [[EIGENAAR: betaalprovider]]. Bij een abonnement schrijven we daarna elke periode hetzelfde bedrag af van de rekening of kaart waarmee je de eerste keer betaalde. Je krijgt uiterlijk [[EIGENAAR/JURIST: aantal]] dagen vooraf bericht van elke afschrijving.
> 7.3 Lukt een afschrijving niet, dan proberen we het nog één keer en krijg je een mail met een link om zelf te betalen. Je houdt je lidmaatschap nog {coulance_dagen} dagen. Daarna ga je terug naar Gratis. We schakelen geen incassobureau in en rekenen geen kosten.
> 7.4 Na elke betaling krijg je een betaalbewijs per mail.
>
> **8. Looptijd en verlengen**
> 8.1 Een abonnement verlengt zich elke periode vanzelf, tot je opzegt. Je kunt altijd opzeggen, ook in de eerste periode (artikel 10).
> 8.2 Een losse aankoop stopt vanzelf aan het eind van de periode. Daarna wordt er niets afgeschreven.
>
> **9. Bedenktijd en herroepen**
> 9.1 Na elke aankoop heb je 14 dagen bedenktijd. Die begint op de dag dat je betaalt. Verlengingen van een abonnement hebben geen nieuwe bedenktijd.
> 9.2 Je lidmaatschap begint meteen, omdat je daar bij het betalen om vraagt.
> 9.3 Herroepen doe je met de knop "Aankoop herroepen" in je account of in het spel, op [herroepen](/herroepen), of met het formulier onderaan deze voorwaarden. Je krijgt direct een mail dat we je herroeping hebben ontvangen.
> 9.4 Je krijgt binnen 14 dagen je geld terug, op dezelfde manier als je betaalde. We houden alleen het deel in voor de dagen dat je al lid was, naar rato van de prijs. Je lidmaatschap stopt op het moment dat je herroept.
>
> **10. Opzeggen**
> 10.1 Je zegt op in het spel onder Profiel, Lidmaatschap, of op de site onder [Mijn account](/account). Dat zijn twee klikken. Lukt het niet, stuur dan een bericht via het contactformulier.
> 10.2 Je houdt je lidmaatschap tot het eind van de periode die je al betaalde. Daarna wordt er niets meer afgeschreven. Liep er al een afschrijving voor de volgende periode, dan krijg je die terug.
> 10.3 Je krijgt een mail met de datum waarop je lidmaatschap stopt. Tot die datum kun je je opzegging met één klik terugdraaien.
> 10.4 Na het eind van je lidmaatschap houd je alles wat je in het spel hebt. Wat alleen voor leden is, kun je pas weer gebruiken als je opnieuw lid bent.
>
> **11. Overstappen**
> 11.1 Van VIP naar High roller kan altijd en gaat meteen in. Je betaalt alleen het verschil voor de rest van de lopende periode. Daarvoor geldt artikel 9 ook.
> 11.2 Van High roller naar VIP gaat in bij de volgende periode.
>
> **12. Andere prijs**
> 12.1 Willen we de prijs veranderen, dan mailen we je minstens 30 dagen vooraf. Tot dan betaal je de oude prijs.
> 12.2 Wil je de nieuwe prijs niet betalen, dan kun je kosteloos opzeggen voor die ingaat.
> 12.3 In de eerste drie maanden van je abonnement verhogen we je prijs niet.
>
> **13. Jonger dan 18**
> 13.1 Een abonnement kun je nemen vanaf 18 jaar. Ben je 16 of 17, dan kun je een losse periode kopen als je ouder of voogd dat goed vindt.
> 13.2 Laat een ouder of voogd ons weten dat er geen toestemming was, dan stoppen we het lidmaatschap en betalen we het deel terug dat nog niet gebruikt is.
>
> **14. Grote veranderingen en opnieuw beginnen**
> 14.1 Soms moet het spel opnieuw beginnen of verandert iets waar leden voor betalen, zoals een deel van de Pixelstad. Dat melden we minstens 30 dagen vooraf per mail en op de nieuwspagina.
> 14.2 Gaat het voor jou meer dan een beetje achteruit, dan mag je binnen 30 dagen na die mail kosteloos stoppen. Je krijgt dan het deel van je lidmaatschap terug dat je nog niet gebruikte.
> 14.3 Bij een nieuw begin blijven je account en je lidmaatschap bestaan. Je voortgang in het spel niet.
>
> **15. Als het spel niet werkt**
> 15.1 We doen ons best om het spel altijd te laten werken. Onderhoud kondigen we vooraf aan.
> 15.2 Kun je door een storing bij ons het spel of de Pixelstad meer dan 12 uur aaneen, of meer dan 24 uur in een maand, niet gebruiken, dan krijgen alle leden die tijd in hele dagen erbij. Wil je liever geld, stuur ons dan een bericht; dan betalen we dat deel van de prijs terug.
> 15.3 Verlies je door een fout van ons voortgang of spullen, dan zetten we die terug als dat kan.
>
> **16. Maatregelen**
> 16.1 Houd je je niet aan deze voorwaarden of de spelregels, dan mogen we je waarschuwen, je stand terugzetten, je tijdelijk uitsluiten of je account sluiten. We kiezen een maatregel die past bij wat er gebeurde en zeggen je waarom.
> 16.2 Sluiten we je account omdat je vals speelde of met andermans betaalgegevens betaalde, dan stoppen alle afschrijvingen meteen en betalen we de lopende periode niet terug.
> 16.3 Sluiten we je account om een andere reden, of blijkt een maatregel na je bezwaar onterecht, dan krijg je het ongebruikte deel terug of de dagen erbij.
> 16.4 Bezwaar maak je binnen 30 dagen via het contactformulier (onderwerp "Ban of bezwaar"). Je krijgt binnen 14 dagen antwoord.
>
> **17. Stoppen met Onderwereld**
> Stoppen we met het spel, dan melden we dat minstens 30 dagen vooraf en betalen we het deel van je lidmaatschap terug dat je niet meer kunt gebruiken.
>
> **18. Aansprakelijkheid**
> 18.1 Spelgeld heeft geen waarde (artikel 5), dus voor verlies van spelgeld betalen we geen echt geld.
> 18.2 [[JURIST: beperking van aansprakelijkheid voor zover de wet die tegenover consumenten toestaat. Niet beperken bij opzet of grove schuld.]]
> 18.3 Niets in deze voorwaarden neemt rechten weg die je als consument volgens de wet hebt.
>
> **19. Klachten en geschillen**
> 19.1 Een klacht stuur je via het [contactformulier](/contact) of naar [[EIGENAAR: e-mailadres]]. Je krijgt binnen 14 dagen antwoord.
> 19.2 Komen we er samen niet uit, dan kun je naar de rechter. [[EIGENAAR/JURIST: als je bent aangesloten bij een geschillencommissie, die hier noemen.]]
>
> **20. Recht**
> Op deze voorwaarden is Nederlands recht van toepassing. Woon je in een ander land, dan houd je de bescherming die het recht van dat land je geeft.
>
> **Formulier voor herroepen**
> (Vul dit alleen in als je de knop "Aankoop herroepen" niet kunt of wilt gebruiken.)
> Aan: [[EIGENAAR: naam]], [[EIGENAAR: adres]], [[EIGENAAR: e-mailadres]]
> Ik deel u hierbij mee dat ik mijn overeenkomst over de levering van de volgende dienst herroep: lidmaatschap ………… (VIP of High roller)
> Betaald op: ………… · Bewijsnummer: ………… · Gebruikersnaam: …………
> Naam: ………… · Adres: ………… · Datum: ………… · Handtekening (alleen op papier): …………

## 5. Wat eruit kan en wat moet blijven

**Eruit**: "afstand van bedenktijd" als vaste aanname; "één keer per account volledig terug"; ODR-verwijzing; "geen telefoon"; het
label "Beste keuze"; kaartregels over buit en verhaal die het spel niet waarmaakt; kwartaal of jaar die zichzelf verlengen; de
regel "begint pas na 14 dagen".
**Blijven**: los kopen naast het abonnement; opzeggen in twee klikken met mail; bevestiging met pdf; prijs inclusief btw; geen
aftelklokken of schaarste; proefweekend dat vanzelf stopt; bestaande leden houden hun prijs.
**Erbij**: herroepingsknop met eigen naam en `/herroepen`; terugbetaling naar rato; automatische terugbetaling bij opzeggen tijdens
een lopende incasso; telefoonnummer; leeftijdsvraag bij betalen; compensatieregel bij storing; 7:50al-regel bij reset.

## 6. Vijf beslispunten voor de hoofdontwerper

1. **Bedenktijd als dienst behandelen** (herroepen kan altijd binnen 14 dagen, terug naar rato). *Risico als niet*: rust het
   ontwerp op een afstandsvinkje dat bij een dienst niet werkt, dan kan een speler later alles terugvragen en is de knop onvolledig.
2. **Herroepingsknop en opzegknop apart bouwen, vanaf de eerste betaling (fase 1).** *Risico*: zonder knop kan de bedenktijd een
   jaar worden, en ACM kan boetes geven.
3. **Menukaart zonder trucs**: geen voorselectie, gelijkwaardige knoppen, alleen labels met cijfers, geen druk in het spel. Het
   prijsverschil zelf mag klein zijn. *Risico*: de ACM beoordeelt de optelsom van ontwerpkeuzes; met 16- en 17-jarigen als publiek
   ligt de lat hoger (Epic).
4. **Eén tijdseenheid**: "per maand" met afschrijving per kalendermaand, of "per 30 dagen" overal. Advies: per maand, ook voor los
   kopen. Kwartaal en jaar alleen als losse aankoop. *Risico*: verschillen tussen kaart, mail en voorwaarden zijn misleidend en
   een verlengend jaarabonnement botst met 6:236 onder j.
5. **Bedrijfsgegevens vóór de eerste betaling regelen**, inclusief adreskeuze en telefoonnummer. *Risico*: zonder vestigingsadres
   en telefoon voldoet de site niet aan 6:230m en 3:15d, en de eigenaar moet onder tijdsdruk alsnog zijn huisadres tonen.

## 7. Vragen voor de jurist

1. Is een lidmaatschap van een online spel juridisch een digitale dienst of digitale inhoud? Kan de speler afstand doen van zijn
   bedenktijd, of geldt alleen betalen naar rato (C-641/19)? Klopt de rekenregel in §3.1?
2. Is "Betalen en lid worden" een geldige bestelknop na HR 4 oktober 2024, of moet het "Bestelling met betalingsverplichting" zijn?
3. Is de upgrade van VIP naar High roller een nieuwe overeenkomst met eigen bedenktijd en eigen bestelknop?
4. Welk adres moet op de site als de eigenaar vanuit huis werkt; volstaat een flexplek; mag het telefoonnummer beperkte tijden hebben?
5. Is een losse maand van €7 tot €9 voor een 16- of 17-jarige een "gebruikelijke" rechtshandeling (1:234 lid 3)? Is een
   verklaring "mijn ouder vindt het goed" genoeg?
6. Zijn de bepalingen over ban (16.2), storing (15.2) en aansprakelijkheid (18) redelijk volgens 6:233, 6:236 en 6:237 BW?
7. Valt een reset van de spelstand onder 7:50al, en is "30 dagen vooraf, kosteloos stoppen met geld terug" genoeg?
8. Hoeveel dagen vooraf moet de incasso aangekondigd worden, en mag dat in de bevestigingsmail van de eerste betaling?
9. Is het zinvol om aan te sluiten bij een geschillencommissie, en welke voor een eenmanszaak zonder branchevereniging?
10. Moeten "VIP kiezen" en "Word High roller" als directe aansporing aan kinderen worden gezien, gegeven een 16+-publiek?
11. Wat verandert de Digital Fairness Act (voorstel 11 november 2026) voor dit ontwerp, en wat moet nu al?

## Bronnen

- ACM, Bedenktijd: https://www.acm.nl/nl/bedenktijd
- ACM, Online retailers voorbereiden op herroepingsknop: https://www.acm.nl/nl/publicaties/acm-roept-online-retailers-op-zich-voor-te-bereiden-op-herroepingsknop
- Ondernemersplein, Webshops moeten een herroepingsknop hebben: https://ondernemersplein.overheid.nl/wetswijzigingen/webshops-moeten-een-herroepingsknop-hebben/
- Memorie van toelichting Kamerstuk 36860 nr. 3 (art. 6:230oa BW): https://zoek.officielebekendmakingen.nl/kst-36860-3.pdf
- Stibbe, Hoge Raad over bestelknoppen (ECLI:NL:HR:2024:1355): https://www.stibbe.com/nl/publications-and-insights/consumentenrecht-en-online-bestelknoppen-hoge-raad-kiest-strikte-lijn-met
- Art. 6:230v BW: https://wetboekplus.nl/burgerlijk-wetboek-boek-6-artikel-230v-overeenkomst-op-afstand/
- Art. 6:236 BW (zwarte lijst): https://wetboekplus.nl/burgerlijk-wetboek-boek-6-artikel-236-zwarte-lijst/
- Art. 7:50al BW (wijziging digitale dienst): https://www.wetten-overheid.nl/wet/BWBR0005290/artikel/50al
- Art. 1:234 BW: https://wetboekplus.nl/burgerlijk-wetboek-boek-1-artikel-234-handelingsbekwaamheid/
- ACM, Leidraad bescherming online consument 2024: https://www.acm.nl/system/files/documents/leidraad-bescherming-online-consument-2024.pdf
- ACM, Online afgesloten abonnement online opzeggen: https://www.acm.nl/nl/publicaties/acm-online-afgesloten-abonnement-moet-je-online-kunnen-opzeggen
- ACM, Amazon Prime in twee klikken: https://www.acm.nl/nl/publicaties/gebruikers-moeten-amazon-prime-twee-klikken-op-kunnen-zeggen
- Ondernemersplein, Abonnement stilzwijgend verlengen: https://ondernemersplein.overheid.nl/wetten-en-regels/abonnement-stilzwijgend-verlengen/
- ACM, Bedrijfsgegevens vermelden: https://www.acm.nl/nl/verkoop-aan-consumenten/consumenten-informeren/bedrijfsgegevens-vermelden
- KVK, Afschermen van je bezoekadres: https://www.kvk.nl/over-het-handelsregister/afschermen-van-je-bezoekadres-wat-is-mogelijk/
- ECC Nederland, ODR platform shut down: https://www.eccnederland.nl/en/news/odr-platform-shut-down-19-july-2025
- ACM, Boete Epic (Fortnite): https://www.acm.nl/en/publications/acm-imposes-fine-epic-unfair-commercial-practices-aimed-children-fortnite-game
- ACM, Harder optreden tegen misleiding van gamers (30 sept. 2026): https://www.acm.nl/nl/publicaties/de-acm-en-andere-europese-consumententoezichthouders-gaan-harder-optreden-om-gamers-te-beschermen-tegen-misleiding
- Reed Smith, CPC-beginselen virtuele valuta in games: https://www.reedsmith.com/articles/qas-on-the-eu-consumer-protection-authorities-joint-guidance-paper/
- SCL, HvJ C-641/19 PE Digital (naar rato bij herroepen lidmaatschap): https://scl.org/?p=4940
- Euronews, Digital Fairness Act (11 nov. 2026): https://www.euronews.com/2026/11/11/eu-targets-subscription-traps-addictive-design-and-hidden-fees-with-new-digital-rules
- Lewis Silkin, Voorstel wijziging richtlijn consumentenrechten: https://www.lewissilkin.com/insights/2026/11/17/eu-consumer-law-gets-a-trim-whats-changing-in-the-consumer-rights-directive-102o9y1
