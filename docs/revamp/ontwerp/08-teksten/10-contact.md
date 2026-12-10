# 08-teksten / 10: Contact `/contact` en de meldknop in het spel

Uitgangspunt: één eigenaar doet alle hulp naast het bouwen. Het formulier vraagt alleen wat de server nog niet weet en stuurt
de rest zelf mee. Techniek in het hoofdbestand §10. Belofte op de site: binnen twee werkdagen (`{reactietijd}`), intern
streven één werkdag. Met `server_kv.hulp.trager_tot` (vakantie, ziek) verschijnt overal de regel uit §5.

## Voor zoekmachines

> titel: Contact · Onderwereld
> beschrijving: Stel je vraag, meld een fout of meld een speler via het formulier. We antwoorden binnen {reactietijd}, meestal eerder. Mailen of bellen kan ook.

## Opbouw

| # | Blok | 390 px | 1440 px |
|---|---|---|---|
| 1 | Kop en belofte | | |
| 2 | Waar gaat het over? (knoppen) | 2 kolommen | 4 × 2 |
| 3 | Misschien staat het hier al (1 tot 3 vragen uit `hulp-data.js`) | | |
| 4 | Formulier | volle breedte | links, 8/12 |
| 5 | Liever mailen of bellen, en wie we zijn | onder het formulier | rechts, 4/12 |

Zonder script staan alle onderwerpen als keuzerondjes boven één formulier, met alle velden zichtbaar.

## 1. Kop

> **Contact**
> Stuur ons een bericht. We antwoorden binnen {reactietijd}, meestal eerder.
> Werkt het spel voor niemand? Kijk dan op de [statuspagina]({status_url}).

## 2. Waar gaat het over?

> **Waar gaat het over?**
> [Inloggen lukt niet]
> [Iets werkt niet]
> [Geld of voortgang kwijt]
> [Lidmaatschap of betaling]
> [Een speler melden]
> [Ban of bezwaar]
> [Privacy en mijn gegevens]
> [Vraag of idee]

Bij Lidmaatschap of betaling staat bovenaan, nog voor het formulier:

> Wil je opzeggen? Dat doe je zelf in twee klikken. [Lidmaatschap opzeggen](/account#lidmaatschap)
> Spijt van een aankoop van minder dan {bedenktijd_dagen} dagen geleden? [Aankoop herroepen](/herroepen)

Bij Een speler melden:

> Sneller: tik in het spel op de naam van de speler en kies Melden. Dan sturen we zelf mee waar en wanneer je het zag.

## 3. Misschien staat het hier al

> **Misschien staat het hier al**

Daaronder de vragen die bij het onderwerp horen, als uitklappers:

| Onderwerp | Vragen (`hulp-data.js`) |
|---|---|
| Inloggen lukt niet | `niet-inloggen`, `wachtwoord-vergeten` |
| Iets werkt niet | `laadt-niet`, `traag` |
| Geld of voortgang kwijt | `geld-kwijt`, `casino-weg` |
| Lidmaatschap of betaling | `opzeggen`, `herroepen`, `betaald-geen-lid` |
| Een speler melden | `vals-spelen` |
| Ban of bezwaar | `verbannen` |
| Privacy en mijn gegevens | `verwijderen`, `gegevens-inzien`, `ouder` |
| Vraag of idee | `wat-is-onderwereld`, `klikspel-pixelstad` |

## 4. Formulier

| Veld | Label | Hulptekst | Foutmelding |
|---|---|---|---|
| e-mail | E-mailadres | Hier sturen we ons antwoord naartoe. | Vul een e-mailadres in, anders kunnen we je niet antwoorden. · Dit lijkt geen e-mailadres. Controleer of je het goed hebt getypt. |
| bericht | Je bericht | Vertel wat er gebeurde en wanneer. | Schrijf iets meer: minstens 20 tekens. · Je bericht is te lang: hooguit 2.000 tekens. |
| vinkje | Stuur technische gegevens mee, dan kunnen we het sneller oplossen. | [Wat sturen we mee?] | |
| knop | Versturen | | |

Het vinkje staat altijd uit (besluit 8: niets voorgeselecteerd). Bij Iets werkt niet en Geld of voortgang kwijt staat er
onder het vinkje één regel extra:

> Zonder deze gegevens duurt het meestal langer, omdat we je dan eerst moeten vragen op welk apparaat het gebeurde.

Teksten van de velden, als `>`-regels:

> E-mailadres
> Hier sturen we ons antwoord naartoe.
> Je bericht
> Vertel wat er gebeurde en wanneer.
> Stuur technische gegevens mee, dan kunnen we het sneller oplossen.
> [Wat sturen we mee?]
> [Versturen]

Ingelogd met een bekend e-mailadres staat er in plaats van het e-mailveld:

> We antwoorden naar {email_gemaskeerd}. [Ander adres]

Extra velden per onderwerp:

> **Inloggen lukt niet**
> Gebruikersnaam
> Ben je lid of was je dat?
> [Ja] [Nee]

Hier mag "Ja" en "Nee" wel, want het is een antwoord op een vraag in een formulier, geen knop die iets doet.

> **Geld of voortgang kwijt**
> Wat ben je kwijt, en wanneer ongeveer?

> **Een speler melden**
> Naam van de speler
> Waarom meld je deze speler?

(De redenen zijn dezelfde als bij de meldknop, hieronder.)

> **Ban of bezwaar**
> Waarom klopt het volgens jou niet?

> **Privacy en mijn gegevens**
> Wat wil je?
> Mijn gegevens zien · Mijn account laten verwijderen · Mijn geboortedatum laten verbeteren · Iets anders

Uitklapper "Wat sturen we mee?" laat de echte waarden van dit apparaat zien:

> We sturen je gebruikersnaam en je lidmaatschap mee, en de versie van het spel. Verder je browser, je systeem, je schermgrootte, de pagina waar je vandaan kwam en de laatste foutcodes. Nooit je wachtwoord, je IP-adres of je hele spelstand.

### Na versturen

> **Je bericht is binnen**
> Je nummer is **H-{nr}**. Je krijgt antwoord op {email_gemaskeerd}, binnen {reactietijd}. Stuur je er later nog iets over, noem dan dit nummer.

### Fouten bij versturen

> Kies waar het over gaat.
> Je hebt het afgelopen uur al drie berichten gestuurd. Over {rem_tijd} kun je er weer een sturen.
> Versturen lukt nu niet. Mail ons op [[EIGENAAR: e-mailadres hulp]], dan komt het ook aan.

## 5. Liever mailen of bellen, en wie we zijn

> **Liever mailen?**
> [[EIGENAAR: e-mailadres hulp, bijvoorbeeld hulp@domein.nl]]

> **Bellen**
> [[EIGENAAR: telefoonnummer]], op [[EIGENAAR: belmomenten, bijvoorbeeld dinsdag en donderdag van 19.00 tot 20.00 uur]]. Voor vragen over het spel zelf helpt een bericht sneller, want dan kunnen we eerst in je account kijken.

> **Wie maakt Onderwereld?**
> Onderwereld wordt gemaakt door [[EIGENAAR: naam zoals bij de KvK]] in [[EIGENAAR: plaats]].
> [[EIGENAAR: vestigingsadres zoals bij de KvK]]
> KvK [[EIGENAAR: KvK-nummer]] · btw [[EIGENAAR: btw-id]]

> **Contactpunt voor diensten en overheden**
> Voor meldingen over de inhoud van het spel, ook van overheden, gebruik je hetzelfde adres: [[EIGENAAR: e-mailadres hulp]]. We lezen en schrijven Nederlands en Engels.

Als de eigenaar minder bereikbaar is (`trager_tot`), bovenaan de pagina en in de bevestiging:

> We zijn tot {datum} minder bereikbaar. Je krijgt uiterlijk {datum_antwoord} antwoord.

---

## Bevestigingsmail van het formulier

Zonder de tekst van het bericht, zodat het formulier niet gebruikt kan worden om andermans adres te mailen.

> Onderwerp: We hebben je bericht ontvangen (H-{nr})
> Hoi,
> Dit is een automatische bevestiging. We lezen je bericht zelf en antwoorden binnen {reactietijd}. Veel antwoorden staan al op {site}/hulp.
> Stuur je er nog iets over, antwoord dan op deze mail. Dan blijft alles bij elkaar.

---

## De meldknop in het spel

Op het profiel van een andere speler, in de ranglijst en in de ledenlijst van een familie: menu "Meer" met

> [Melden]

Het meldblad:

> **Waarom meld je {naam}?**
> Grove of kwetsende naam
> Persoonlijke gegevens van iemand
> Reclame of handel in spelgeld of accounts
> Doet zich voor als iemand van Onderwereld
> Meerdere accounts
> Valsspelen of een programma dat voor hem speelt
> Iets strafbaars, zoals een bedreiging
> Wat zag je? (mag leeg blijven)
> [Melding versturen] [Annuleren]

Na versturen:

> Bedankt. We kijken ernaar en laten je weten of we iets hebben gedaan.

Rem: tien meldingen per dag, één per gemelde speler per 24 uur.

> Je hebt deze speler vandaag al gemeld. We kijken ernaar.
> Je hebt vandaag al tien meldingen gedaan. Morgen kun je weer melden.

Antwoord aan de melder, in het spel:

> We hebben je melding over {naam} bekeken en ingegrepen.
> We hebben je melding over {naam} bekeken en niets gevonden dat tegen de spelregels ingaat.

Bericht aan de speler bij elke maatregel, in het spel en per mail als er een adres is (DSA art. 17: altijd met reden):

> **Je account is gesloten.**
> **Je account is tot {datum} {tijd} uur uitgesloten.**
> **Je hebt een waarschuwing gekregen.**
> **We hebben je naam veranderd.**
> Regel {nr}: {regel_kort}. Wat we zagen: {feiten}.
> Dit hebben we zelf bekeken.
> Dit ging automatisch. We kijken het binnen twee werkdagen zelf na.
> Klopt het niet? [Bezwaar maken], tot {datum_bezwaar}.

Bij een veranderde naam:

> Je naam ging in tegen regel 1 van de spelregels. Kies een nieuwe naam om verder te spelen.
> Nieuwe naam
> [Opslaan]
