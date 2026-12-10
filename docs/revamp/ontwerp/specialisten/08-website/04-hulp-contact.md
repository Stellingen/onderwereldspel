# Specialist 08-website/04: hulp, veelgestelde vragen, contact en ondersteuning

Gelezen: BRIEF, 00-koers, inventaris 08 (§2, §3, §5.5), ontwerp 08 (§4.8-4.11, §4.13-4.14, §4.17, §4.20, §8), 02-techniek
(§6.3, §6.6, §8.7-8.10, schema `meldingen`), 03-ui-ux §4.8, specialist 03-ui/09, `lp-views.js:373-386`, `server.js:74, 89, 145`.
Uitgangspunt: één eigenaar doet alle ondersteuning naast het bouwen.

## 1. Wat de beste praktijk is

1. **Geef de taak, niet de categorie**: zoeken vooraan, weinig groepen, titels in spelerstaal ("Ik kan niet inloggen") (3, 4).
2. **Een melding neemt de context zelf mee** (versie, apparaat, plek, recente fouten) en geeft een nummer terug. De meeste
   spelers melden een fout niet maar haken af; elk extra veld kost meldingen (5, 6, 7).
3. **Beloof wat je volhoudt en bevestig meteen.** Klanten verwachten vaak binnen een uur antwoord, gemiddeld duurt het 12 uur (8).
   Een eenling redt het met een eerlijke belofte in werkdagen en een automatische bevestiging die zegt dat hij automatisch is,
   wanneer het antwoord komt en waar je intussen kijkt (9).
4. **Melden en straffen**: categorieën in de taal van de spelregels, de melder hoort dát er iets gebeurde, de gestrafte hoort
   welke regel en waarom, oplopende straffen, bezwaar en rechtzetting (10); bewijs automatisch mee (11).
5. **Storing**: meteen een eerste bericht, elke update noemt de volgende, één vaste plek, nuchtere toon, achteraf uitleg (12).
6. **Wettelijk** (jurist laten nalopen): naam en vestigingsadres zoals bij de KvK, e-mailadres, **telefoonnummer**, KvK- en
   btw-nummer, vindbaar vóór de koop (1, 2); online opzeggen even makkelijk als afsluiten, bevestiging met einddatum (13). De DSA
   geldt ook voor kleine diensten die tekst van gebruikers tonen (namen, bijnamen): contactpunt (art. 11-12), meldmogelijkheid
   (art. 16), **motivering bij elke maatregel** (art. 17); kleine bedrijven zijn vrij van het interne klachtsysteem (art. 19-20)
   (14, 15). AVG-verzoeken: antwoord binnen een maand (16).

## 2. Toets

**Goed** (08 §4.9-4.11): anker per vraag en `FAQPage`; eerlijke antwoorden ("Een beetje sneller, ja"); genummerde spelregels;
bezwaar binnen 30 dagen met besluit in 14 dagen; rem op het formulier; foutcode in 03-ui/09 §3.6.

| Plek | Fout of zwak | Zie |
|---|---|---|
| 08 §4.9 | Geen groep "Problemen oplossen" (laden, traag, geld kwijt: de meeste vragen), geen "meest gevraagd"; "Hoe begin ik het snelst?" dubbelt "Je eerste kwartier"; "Ctrl+F" is geen zoekfunctie. | 3.1, 3.2 |
| 08 §4.10 | Speler typt zelf naam, apparaat en browser; keuzelijst; geen ingang voor wie niet kan inloggen of verbannen is; geen nummer; 4.000 tekens tegen 2.000 in het schema. | 3.4 |
| 08 §4.10 | "We sturen een kopie naar {e-mail}": zo laat iedereen vrije tekst naar elk adres mailen (spamrelais). | 3.4 |
| 08 §4.10 | "meestal binnen" en "Je hoort binnen" met dezelfde `{reactietijd}`; "We hebben geen telefoon" botst met de ACM-lijst. | 3.6, besl. 2 |
| 08 §4.9 vraag 24, §4.11 | Valsspelen via het formulier, "we laten je niet weten wat eruit komt"; geen meldknop. "Iemand die er de eerste keer niet over besliste" kan met één beheerder niet. | 3.5 |
| 08 §4.13, `server.js:74, 89, 145` | Ban zonder regelnummer en bezwaarweg; de code zegt nu "Maak een nieuw profiel aan". | 3.5 |
| 08 §4.17, §4.14, §4.20 | ODR-platform genoemd (in juli 2025 opgeheven, jurist laten bevestigen); geen DSA-contactpunt; afzender `noreply`; voet zonder e-mailadres. | 3.8 |
| 02 §8.10, schema | Meldingen van spelers "later", terwijl de DSA een meldmogelijkheid bij de lancering vraagt; `meldingen` mist nummer, context, besluit, regel. | 3.5, 3.10 |
| 03-ui/09 §3.2, §3.6 | Vraagtekenblad linkt naar "de spelregels"; "Meld het via Hulp" en "Code 7F3A" zijn tekst zonder knop. | 3.3 |

## 3. Aanbevelingen

### 3.1 Indeling van `/hulp`

Van boven naar beneden: kop **Hulp** ("Zoek je antwoord hieronder. Staat het er niet bij, stuur ons een bericht.") · groot
**zoekveld** (zonder script een formulier `GET /hulp?z=`, de server filtert met dezelfde functie) · **statusregel** uit 3.7 ·
**Meest gevraagd**, zes tegels: Ik kan niet inloggen, Lidmaatschap opzeggen, Een fout melden, Een speler melden, Verbannen, wat
nu?, Account verwijderen · **acht groepen** met uitklappers: Beginnen, Spelen, Casino en spelgeld, Account en inloggen,
Lidmaatschap en betalen, Problemen oplossen, Regels, melden en bans, Privacy en je gegevens · link "Nieuw hier? Lees Je eerste
kwartier" (de gids zelf naar `/spel#begin`) · **Lukt het niet?** met de belofte en [Neem contact op].

Onder elk antwoord "Had je hier iets aan? [Ja] [Nee]" (telling per vraag, geen account). Eén bron voor site en spel:
`public/js/site/hulp-data.js`, per vraag `{id, groep, vraag, antwoord, ook, top, plekken}`. Zoeken: woorden zonder hoofdletters en
accenten scoren 3 in de vraag, 2 in `ook`, 1 in het antwoord; treffer als het woord ermee begint of (vanaf 5 tekens) één letter
verschilt; hooguit 8 treffers. Niets gevonden: "Niets gevonden voor '{q}'", de zes tegels, de contactknop, en de term telt op in
`hulp_zoek` (zonder account). `ook` vangt spelerstaal: pay to win, ww, password, refund, geld terug, gehackt, lag, ban, delete.

### 3.2 Alle vragen: de 28 beoordeeld, en wat ontbreekt

**Houden**: 1 Wat is Onderwereld, 4 Downloaden, 8 Klus mislukt, 9 Wit en zwart, 10 Bajes, 11 Energie, 12 Ranglijst (na het
besluit over rivalen), 17 Winnen door te betalen, 18 Casino meer terug, 20 Spullen bij opzeggen, 26 Opnieuw beginnen.
**Verplaatsen**: 6 Hoe begin ik (in "Je eerste kwartier"), 23 Echt geld (naar Casino en spelgeld). **Eigenaar**: 22 Cadeau.
**Aanpassen**:
- 2 Kost het iets: "Opzeggen kan elke maand." erbij. 5 Apparaten: link naar N7. 7 Pixelstad: "Voor VIP en High roller." erbij.
- 3 Leeftijd: "Ben je jonger dan 16, dan sluiten we het account." en "Ben je jonger dan 18, dan moet een ouder het lidmaatschap
  afsluiten en betalen."
- 13 Voortgang: het deel over één apparaat wordt N3. 15 Naam: "Een naam die tegen de spelregels ingaat, veranderen wij."
- 14 Wachtwoord en 25 Verbannen: teksten hieronder. 24 Vals spelen: "Tik op de naam en kies Melden. Je hoort van ons of we iets
  hebben gedaan, niet wat."
- 16 Account verwijderen: een lidmaatschap stopt dan vanzelf (niet "zeg eerst op"); kun je niet inloggen, kies onderwerp Privacy.
- 19 Opzeggen: "Je krijgt meteen een mail met de dag waarop het stopt." Kun je niet inloggen, dan is een bericht genoeg.
- 21 Geld terug: bedenktijd zoals gekozen, storing (3.7), terugboeking bij de bank stopt het lidmaatschap.
- 27 Gegevens: link naar "Mijn gegevens downloaden". 28 Contact: formulier én e-mailadres, de belofte, link naar `/status`.

**Nieuw**, met de kern voor de eindredacteur (08/02):

| # | Groep | Vraag | Kern van het antwoord |
|---|---|---|---|
| N1 | Account | Ik kan niet inloggen. | Je naam, niet je e-mailadres · hoofdletters · te vaak geprobeerd: wacht de tijd uit de melding · werkt het voor niemand: statuspagina · anders Wachtwoord vergeten |
| N2 | Account | Iemand anders zit in mijn account. | Verander je wachtwoord, dan ben je overal uit. Kom je er niet in: onderwerp "Inloggen lukt niet". Wij vragen nooit om je wachtwoord. |
| N3 | Account | Waarom stopt het spel op mijn andere apparaat? | Eén apparaat tegelijk; alles is bewaard |
| N4 | Account | E-mailadres toevoegen of veranderen | Mijn account, met bevestigingslink |
| N5 | Account | Mogen mijn broer en ik allebei spelen? | Ja, ieder een eigen account, ook op hetzelfde wifi. Elkaar geld of spullen toespelen niet (regel 5). |
| N6 | Problemen | Het spel laadt niet of blijft hangen. | Vernieuwen · andere browser · statuspagina · blijft het: Meld een fout, de code gaat vanzelf mee |
| N7 | Problemen | Het spel is traag op mijn telefoon. | Instellingen: Zuinig spelen, Beeldkwaliteit; de Pixelstad vraagt meer |
| N8 | Problemen | Mijn minigame reageert te laat. | Latentietest in Instellingen; meld met de uitslag |
| N9 | Problemen | Ik ben geld of spullen kwijt. | Kijk in je logboek ("We hebben € … teruggezet" en waarom). Klopt het niet, meld het binnen 7 dagen: zolang bewaren we een kopie van je stand. |
| N10 | Problemen | Mijn casinoronde viel weg. | Inzet niet weg; de uitslag verschijnt zodra je weer verbinding hebt |
| N11 | Problemen | Ik heb een fout gevonden. | Meld een fout; levert hij voordeel op, gebruik hem niet (regel 7); de eerste melder krijgt {beloning_fout} spelgeld |
| N12 | Lid | Betaald, maar nog geen lid | Meestal binnen een minuut; vernieuw. Na een uur: bericht met het bewijsnummer uit je mail |
| N13 | Lid | Van VIP naar High roller | tekst "Overstappen" van `/lidmaatschap` |
| N14 | Lid | Krijg ik een betaalbewijs? | Ja, per mail, met btw |
| N15 | Casino | Waarom 18+ als het spelgeld is? | Het blijft gokken, ook zonder echt geld |
| N16 | Casino | Kan ik het casino voor mezelf dichtzetten? | Ja, in Instellingen voor 7, 30 of 90 dagen, niet eerder terug te draaien; verwijzing naar Loket Kansspel |
| N17 | Casino | Zijn de uitslagen eerlijk? | Uitslag van de server; elke ronde is na te kijken (02 §6.5) |
| N18 | Regels | Waarom is mijn naam veranderd? | Gemeld en in strijd met regel 1; nieuwe kiezen bij inloggen; bezwaar kan |
| N19 | Regels | Wat gebeurt er met mijn melding? | We bekijken elke melding; je hoort of we iets deden; onterecht melden telt niet mee |
| N20 | Regels | Iemand verkoopt spelgeld of een account. | Niet kopen, wel melden; kopen kan je eigen account kosten (regels 8, 9) |
| N21 | Privacy | Welke gegevens hebben jullie van mij? | Mijn account, Mijn gegevens downloaden; anders per mail, antwoord binnen een maand |
| N22 | Beginnen | Ik ben ouder. Hoe sluit ik het account van mijn kind? | Onderwerp Privacy, met de gebruikersnaam; onder 16 sluiten we het; betalingen zonder toestemming van een ouder betalen we terug |

Samen 46 vragen, 3 tot 9 per groep. Twee teksten die precies zo moeten:

> **Ik ben mijn wachtwoord vergeten.** Kies bij het inloggen "Wachtwoord vergeten". Hoort er een e-mailadres bij je account, dan
> krijg je een link. Geen e-mailadres maar wel je herstelcode bewaard? Vul die dan daar in. Geen van beide, maar ben je lid? Stuur
> ons de datum en het bedrag van je laatste betaling, dan vinden we je terug. Zonder dat alles kunnen we niet zien dat het account
> van jou is, en kunnen we je helaas niet helpen.
> **Ik ben verbannen. Wat nu?** In de melding staat welke regel je volgens ons hebt overtreden en wat we zagen. Klopt dat niet,
> tik dan op "Bezwaar maken", tot 30 dagen na de ban, ook als je niet meer kunt inloggen. We kijken alles opnieuw na en je hoort
> binnen 14 dagen wat we besluiten. Een nieuw account maken mag niet; dat sluiten we ook.

### 3.3 Hulp op het juiste moment in het spel

| Moment | Wat de speler ziet | Gaat naar |
|---|---|---|
| Vraagteken bij een begrip (03-ui/09 §3.2) | blad, onderaan "Meer hierover" | `/hulp#{id}`, zelfde `hulp-data.js` |
| Fout met code, "Start mislukt", "Dit deel kon niet laden" | knop **Meld dit** naast de code | formulier "Iets werkt niet", alles ingevuld |
| "We hebben € … teruggezet" | knop **Klopt dit niet?** | formulier "Geld of voortgang kwijt", boeking-id mee |
| Inloggen twee keer mislukt; 429 | "Wachtwoord vergeten?" wordt een knop; bij 429 "[Hulp bij inloggen]" | `/wachtwoord-vergeten`, `/hulp#niet-inloggen` |
| Ban of uitsluiting | motivering uit 3.5 met **Bezwaar maken** | `/contact?onderwerp=bezwaar&t={bezwaar_token}` |
| Profiel en instellingen (03-ui §4.8) | nieuw item **Hulp en contact**: zoeken (werkt offline), Meld een fout, Contact, Spelregels, Status | blad in het spel |
| Profiel van een ander, ranglijst, ledenlijst familie | menu "..." met **Melden** | meldblad 3.5 |

Storing en onderhoud: de balk uit 3.7. Nooit hulp tonen tijdens een minigame of casinoronde. De vragen zitten in de spelbundel.

### 3.4 Contactformulier `/contact`

Eerst het onderwerp als knoppen, dan 1 tot 3 passende vragen ("Misschien staat het hier al"), dan pas het bericht. Wat de server
al weet, vraagt het formulier niet.

| Onderwerp (`soort`) | Eerst | Extra velden en gedrag |
|---|---|---|
| Inloggen lukt niet (`inlog`) | N1, 14 | Gebruikersnaam · "Ben je lid?" · bij ja datum en bedrag laatste betaling. Werkt zonder inloggen. |
| Iets werkt niet (`fout`) | N6-N8 | code en context automatisch |
| Geld of voortgang kwijt (`kwijt`) | N9, N10 | "Wat ben je kwijt en wanneer ongeveer?"; laatste 20 boeking-ids mee |
| Lidmaatschap of betaling (`betaling`) | 19, 21, N12 | bovenaan knop **Opzeggen** naar `/account`; staat "opzeggen" in het bericht, dan geldt dat ook |
| Een speler melden (`speler`) | N19 | naam (aanvullen vanaf de server) en reden uit 3.5; liever de meldknop |
| Ban of bezwaar (`bezwaar`) | 25 | "Waarom klopt het volgens jou niet?"; met `bezwaar_token` zonder inloggen, ban-id en regel mee |
| Privacy en mijn gegevens (`privacy`) | 16, N21, N22 | inzage · verwijderen · iets anders; belofte een maand |
| Vraag of idee (`overig`) | 1, 7 | |

Altijd: **E-mailadres** (ingelogd met bevestigd adres: "We antwoorden naar p\*\*\*@gmail.com" [Ander adres]), **Je bericht** (20
tot 2.000 tekens) en het vinkje, standaard aan, "Stuur technische gegevens mee, dan kunnen we het sneller oplossen. [Wat sturen we
mee?]", dat de echte waarden van dit apparaat uitklapt. **Mee** (ingelogd): account-id, naam, lidmaatschap en einddatum, rang,
account sinds, e-mail bevestigd, status en ban-id, bundelversie, pagina van herkomst, browser, systeem, telefoon of computer,
scherm, tijdzone, instellingen, laatste latentietest, laatste 5 foutcodes en 3 `req`-ids, open casinoronde, laatste geweigerde
boeking. Niet ingelogd: versie, browser, systeem, scherm, pagina. **Nooit**: IP-adres, wachtwoord, de hele spelstand.

> **Contact** · Vraag, probleem of een speler melden? Stuur ons een bericht. We antwoorden binnen {reactietijd}, meestal eerder.
> Werkt het spel voor niemand? Kijk dan op de [statuspagina](/status).
> Na versturen: **Je bericht is binnen.** Nummer **H-{nr}**. Je krijgt binnen {reactietijd} antwoord op {e-mail_gemaskeerd}.
> Noem dit nummer als je er later nog iets over stuurt.
> Fouten: "Kies waar het over gaat." · "Vul een e-mailadres in, anders kunnen we je niet antwoorden." · "Schrijf iets meer:
> minstens 20 tekens." · "Je hebt net al een bericht gestuurd. Over {n} minuten kan het weer." · "Versturen lukt nu niet. Mail ons
> op {hulp_email}, dan komt het ook aan."

Bevestigingsmail **zonder** de tekst van het bericht: "We hebben je bericht ontvangen (H-{nr})" · "Dit is een automatische
bevestiging. We lezen je bericht zelf en antwoorden binnen {reactietijd}. Veel antwoorden staan al op {site}/hulp."
Techniek: `POST /api/contact`, rem 3 per uur per IP en per account, verborgen lokveld, minstens 3 s tussen tonen en versturen,
geen captcha van derden. Opslaan in `meldingen`; mail naar het hulpadres met `Reply-To` van de speler en onderwerp
`[H-0412] Iets werkt niet · piet_7 · VIP · Straatschoffie`, met de context en een link naar `/beheer/speler/{id}`. De eigenaar
antwoordt uit zijn eigen mailbox; helpdesksoftware is niet nodig.

### 3.5 Meldknop en wat beheer ermee doet

**Meldblad**: "Waarom meld je {naam}?" met de spelregels als keuzes: Grove of kwetsende naam (1) · Persoonlijke gegevens (2) ·
Reclame of handel in spelgeld of accounts (3, 8, 9) · Doet zich voor als beheer (4) · Meerdere accounts (5) · Valsspelen of een
programma (6) · Strafbaar, zoals een bedreiging. "Wat zag je? (mag leeg)", 500 tekens. Mee: melder, plek, de getoonde naam,
bijnaam en familienaam op dat moment. Daarna: "Bedankt. We kijken ernaar en laten je weten of we iets hebben gedaan." Rem 10 per
dag, één per gemelde per 24 uur.

**Vanzelf** (omkeerbaar): melden drie verschillende spelers binnen 24 uur dezelfde naam, dan toont het spel tot het besluit
"speler_{id}". Een melding over valsspelen zet de signalen (02 §6.3) bovenaan. Wie vaker dan 8 van de 10 keer onterecht meldde,
telt hiervoor niet mee.

**Beheer, tab Meldingen, bij de lancering**: per gemelde speler met het aantal melders; volgorde strafbaar > namen >
valsspelen > rest. Knoppen: Niets aan de hand · Naam terugzetten · Waarschuwing · Terugzetten · Uitsluiten 1, 7 of 30 dagen · Ban.
Melders krijgen "We hebben gekeken en niets gevonden dat tegen de regels ingaat." of "We hebben je melding over {naam} bekeken en
ingegrepen." De gemelde speler krijgt bij elke maatregel, in het spel en per mail:

> **Je account is {gesloten | uitgesloten tot {datum} {tijd}}.** Regel {nr}: {regel_kort}. Wat we zagen: {feiten}. {Dit hebben
> we zelf bekeken. | Dit ging automatisch; we kijken het binnen twee werkdagen zelf na.} Klopt het niet? [Bezwaar maken] tot {datum}.

Spelregels, "Bezwaar maken" wordt: "We kijken alles opnieuw na, met wat jij ons stuurt, en je hoort binnen 14 dagen wat we
besluiten." Terecht bezwaar: alles terug, leden krijgen de gemiste dagen als `lid_periode` (bron `compensatie`).

### 3.6 Reactietijd en hoe een eenling die volhoudt

**Op de site: "binnen twee werkdagen". Intern streven: één werkdag.** Apart: bezwaar en klachten 14 dagen, privacy een maand.
`{reactietijd}` komt uit `server_kv.hulp = {belofte, trager_tot}`; met `trager_tot` (vakantie, ziek) staat overal en in de
bevestiging "We zijn tot {datum} minder bereikbaar. Je krijgt uiterlijk {datum} antwoord." Rekenvoorbeeld (aanname: 1% van de
maandspelers stuurt iets, 6 minuten per bericht): 1.000 spelers is 3 minuten per werkdag, 5.000 een kwartier, 20.000 een uur.
Boven 10 berichten per werkdag: de top-5 onderwerpen in het spel oplossen, of een tweede persoon met de rol `moderator` (alleen
Meldingen en Berichten, geen geld of lidmaatschap).

### 3.7 Storing, statuspagina en compensatie

- **Externe controle**: een uptimedienst op een andere host dan Railway vraagt elke minuut `/api/gezond` en stuurt de eigenaar een
  pushbericht. Zijn statuspagina staat op `status.{domein}` en werkt ook als Railway plat ligt; `/status` stuurt erheen. Daar
  staat ook: "Storingen 's nachts lossen we de volgende ochtend op."
- **Balk op site en in het spel** uit `server_kv.storing = {ernst, tekst, sinds, volgende}`, één formulier in beheer:
  "Het spel werkt nu niet goed: {wat}. We weten het en zijn ermee bezig. Je voortgang is veilig. Volgende update om {tijd}." en
  "Het werkt weer sinds {tijd}. {Wat er was, in één zin.} Sorry voor het ongemak." Gepland onderhoud: 24 uur vooraf.
- **Vaste compensatie**: storing langer dan 2 uur: iedereen volle energie; leden per begonnen 4 uur één dag erbij (02 §8.10).
  Langer dan 4 uur of voortgang verloren: bericht op `/nieuws` met oorzaak en maatregel.

### 3.8 Wettelijke gegevens en e-mailadressen

| Wat | Waar |
|---|---|
| Naam zoals bij de KvK, vestigingsadres (geen postbus), KvK-nummer, btw-id, e-mailadres naast het formulier (ACM) | `/contact`, voet op elke pagina, voorwaarden art. 1 |
| Telefoonnummer, met belmomenten (ACM: "wanneer u bereikbaar bent") | `/contact`, voorwaarden; beslispunt 2 |
| DSA-contactpunt voor spelers en overheden, met talen Nederlands en Engels (art. 11-12); hoe we modereren (art. 14) | `/contact` onderaan, `/spelregels`, voorwaarden art. 9 |
| Klachtenregeling 14 dagen; geen ODR-link meer; privacycontact en Autoriteit Persoonsgegevens | voorwaarden art. 11, `/privacy` |

Adressen op het eigen domein: **hulp@{domein}** (alles, ook DSA-contactpunt en antwoordadres van elke mail) en
**privacy@{domein}** als alias naar dezelfde bus. Afzender `Onderwereld <hulp@{domein}>`, geen `noreply`. Spelregel 4 krijgt
erbij: "Wij mailen alleen vanaf @{domein}."

### 3.9 Werkwijze voor de eigenaar

| Wanneer | Wat | Tijd |
|---|---|---|
| Werkdagen 09:30 en 16:30 | Mailbox en Meldingen leeg: storing > betaling > inloggen of gehackt > bezwaar > geld kwijt > fout > meldingen > vragen | 15-30 min |
| Weekend, één keer per dag | Alleen storing, betaling en strafbare meldingen | 5 min |
| Vrijdag | Zoektermen zonder treffer en vragen met veel "Nee"; één vraag toevoegen of verbeteren | 20 min |
| Eerste werkdag van de maand | Top-5 onderwerpen (welke zijn fouten in het spel?), mediane eerste reactie, % binnen belofte | 30 min |

Voor vakantie `trager_tot` zetten; verberging en statuscontrole werken zonder hem door.

Standaardantwoorden als sjabloon in de mailbox, altijd met naam en één eigen zin, bijvoorbeeld: "Hoi {naam}, je betaling van
{datum} is binnen en je lidmaatschap staat nu aan tot {einddatum}. Het lag aan ons: de bevestiging van de bank kwam te laat. Je hebt
er een dag bij gekregen." Bewaren: berichten 1 jaar na het laatste bericht, meldingen met besluit 2 jaar; daarna wist de nachttaak.

**Schema en routes (aanvulling op 02)**: `meldingen` krijgt `nr` (uit `teller`), `soort` uit 3.4, `reden`, `email`, `context JSON`
(≤ 8 KB), `besluit`, `regel`, `door`, `klaar_op`; nieuw `hulp_zoek`, `hulp_stem`, `accounts.naam_verborgen`, `accounts.herstel_hash`,
`server_kv` `hulp` en `storing`; routes `POST /api/contact`, `/api/melden`, `/api/hulp/stem`, `/api/hulp/zoek-leeg`, `GET /api/storing`.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: "Lijkt het op Omerta?" en "Is het pay-to-win?" (`lp-views.js:379, 385`); "Maak een nieuw profiel aan" bij een ban
(`server.js:74, 89, 145`); de kopie naar een onbevestigd adres; `noreply`; de ODR-link; "We hebben geen telefoon voor spelers"; de
keuzelijst; de tweede beoordelaar; Ctrl+F; zelf apparaat en browser laten typen.
**Blijven**: de eerlijke toon van 08 §4.9; ankers en `FAQPage`; genummerde spelregels; bezwaar 30 dagen en besluit in 14 dagen;
de foutcode van 03-ui/09; "Je eerste kwartier" (op `/spel`); de rem en de opslag in de database.

## 5. Vijf beslispunten

1. **Belofte "binnen twee werkdagen"**, met `trager_tot` en een vaste volgorde van afhandelen. Advies: ja, intern één werkdag.
   Risico zonder: een vage belofte wekt de verwachting van een uur, en elke dag stilte voelt als genegeerd worden.
2. **Telefoonnummer op de site.** De ACM noemt het verplicht bij verkoop aan consumenten. Advies: zakelijk nummer met belmomenten
   (bijvoorbeeld dinsdag en donderdag 10:00 tot 12:00) en "Voor het spel zelf helpt een bericht sneller."; jurist laten bevestigen.
   Risico: een aanwijzing van de ACM precies als betalen live gaat.
3. **Meldknop bij de lancering**, met verberging bij drie melders en een motivering bij elke maatregel. Advies: ja, de tab
   Meldingen gaat van "later" naar de lancering. Risico: grove namen dagenlang op de ranglijst; bans zonder reden en bezwaarweg
   botsen met de DSA en leveren boze tweede accounts op.
4. **Formulier dat de context zelf meestuurt**, met onderwerpknoppen en eerst passende antwoorden. Advies: ja, vinkje standaard
   aan en zichtbaar wat er meegaat. Risico: "het werkt niet" zonder apparaat of versie; elke extra mailwisseling maakt van 3
   minuten per bericht er 10.
5. **Herstel zonder e-mail.** Inloggen is de vraag die het vaakst terugkomt. Advies: e-mail blijft optioneel (08 keuze 5), maar wie
   het leeg laat krijgt één **herstelcode** (12 tekens, als hash bewaard): "Bewaar deze code. Zonder e-mailadres is dit de enige
   manier om weer binnen te komen." Risico: elke week spelers die hun account kwijt zijn, en een eigenaar die alleen nee kan zeggen.

## Bronnen

1. ACM, *Bedrijfsgegevens vermelden*: https://www.acm.nl/nl/verkoop-aan-consumenten/consumenten-informeren/bedrijfsgegevens-vermelden
2. ACM, *Uw bedrijf vindbaar en aanspreekbaar*: https://www.acm.nl/nl/onderwerpen/verkoop-aan-consumenten/verkopen-aan-consumenten/uw-bedrijf-vindbaar-en-aanspreekbaar/
3. Zendesk, *5 knowledge base design best practices*: https://www.zendesk.com/blog/5-knowledge-base-design-best-practices/
4. NN/g, *FAQ UX Deconstructed*: https://www.nngroup.com/articles/faq-ux-deconstructed/
5. Game Developer, *In-Game Bug Reporter Best Practices*: https://www.gamedeveloper.com/blogs/in-game-bug-reporter-best-practices
6. Helpshift, *In-App Bug Reporting for Games*: https://www.helpshift.com/blog/best-in-app-bug-reporting-tools/
7. Baymard, *Form Design: 6 Best Practices*: https://baymard.com/learn/form-design
8. Toister, *How quickly should you respond to email?*: https://www.toistersolutions.com/blog/how-quickly-should-you-respond-to-email
9. Help Scout, *How to write an auto reply email*: https://helpscout.com/blog/how-to-write-an-auto-reply-email
10. ADL, *Games Framework: penalty and reporting systems*: https://adl.org/resources/reports/games-framework-resource-penalty-and-reporting-systems
11. Roblox, *How in-game reporting works on Roblox*: https://about.roblox.com/newsroom/2026/07/how-in-game-reporting-works-on-roblox
12. Atlassian, *Incident communication best practices*: https://www.atlassian.com/blog/statuspage/incident-communication-best-practices
13. ACM, *Online afgesloten abonnement moet je online kunnen opzeggen*: https://www.acm.nl/nl/publicaties/acm-online-afgesloten-abonnement-moet-je-online-kunnen-opzeggen
14. Crowell, *Notice and Action Mechanisms in the DSA*: https://www.crowell.com/en/insights/client-alerts/notice-and-action-mechanisms-in-the-dsa-balancing-the-removal-of-illegal-content-and-the-freedom-of-expression
15. Luxemburgse toezichthouder, *Guide DSA micro et petites entreprises*: https://concurrence.public.lu/dam-assets/fr/publications/documents-information/digital-services-act/guide-dsa-micro-et-petites-entreprises.pdf
16. EDPB, *Respecteer de rechten van individuen*: https://edpb.europa.eu/sme-data-protection-guide/respect-individuals-rights_nl
