# Specialist 08-website/04: hulp, veelgestelde vragen, contact en ondersteuning

Gelezen: BRIEF, 00-koers, inventaris 08 (§2.1, §2.6-2.7, §3, §5.5), ontwerp 08 (§4.8-4.11, §4.13-4.14, §4.17, §4.20, §8),
02-techniek (§6.3, §6.6, §8.3, §8.7-8.10, schema `meldingen`), 03-ui-ux §4.8, specialist 03-ui/09, code (`lp-views.js:373-386`,
`server.js:74, 89, 145`). Uitgangspunt: één eigenaar doet alle ondersteuning naast het bouwen. Alles hieronder is daarop gemaakt.

## 1. Wat de beste praktijk is

1. **De speler wil zichzelf helpen; geef hem de taak, niet de categorie.** Zoeken vooraan, weinig groepen met duidelijke namen,
   titels in de woorden waarmee spelers zoeken ("Ik kan niet inloggen", niet "Accountherstel") (Zendesk, bron 3; NN/g, bron 4).
2. **Een melding uit het spel moet de context zelf meenemen**: versie, apparaat, plek in het spel, recente fouten, een nummer
   dat de speler terugkrijgt. Spelers die een fout tegenkomen melden die meestal niet, ze haken af; elk extra veld kost
   meldingen (Game Developer, bron 5; Helpshift, bron 6; Baymard over minder zichtbare velden en vooraf invullen, bron 7).
3. **Reactietijd: beloof wat je volhoudt en bevestig meteen.** Klanten verwachten op e-mail vaak binnen een uur antwoord, de
   gemiddelde organisatie doet er 12 uur over (Toister, bron 8). Voor een eenling haalbaar is een eerlijke belofte in
   werkdagen plus een directe automatische bevestiging die zegt dat hij automatisch is, wanneer het antwoord komt en waar je
   intussen kunt kijken (Help Scout, bron 9).
4. **Meldsysteem voor spelers**: categorieën in de taal van de spelregels, de melder hoort dat er iets mee gebeurt, de gestrafte
   speler hoort welke regel en waarom, straffen lopen op, bezwaar is mogelijk en fouten worden teruggedraaid (ADL Games
   Framework, bron 10). Automatisch bewijs meesturen in plaats van de melder laten typen (Roblox, bron 11).
5. **Storingen**: zo snel mogelijk een eerste bericht, ook zonder details; elke update zegt wanneer de volgende komt; één vaste
   plek waar alles staat; nuchtere toon; achteraf uitleg en wat je verandert (Atlassian, bron 12).
6. **Wettelijk** (laten nalopen door een jurist): wie online aan consumenten verkoopt, toont naam en vestigingsadres zoals bij de
   KvK, e-mailadres, **telefoonnummer**, KvK-nummer en btw-nummer, makkelijk te vinden vóór de koop, bijvoorbeeld in de voet
   (ACM, bronnen 1 en 2). Opzeggen moet online net zo makkelijk als afsluiten, met een bevestiging met einddatum (ACM, bron 13).
   De Digital Services Act geldt ook voor kleine diensten die tekst van gebruikers bewaren en tonen (namen, bijnamen,
   familienamen): een contactpunt (art. 11-12), een meldmogelijkheid voor illegale inhoud (art. 16) en een **motivering bij elke
   maatregel** (art. 17). Micro- en kleine bedrijven zijn wel vrijgesteld van de zwaardere platformplichten zoals een intern
   klachtsysteem (art. 19-20) (Crowell, bron 14; gids voor kleine bedrijven, bron 15). AVG-verzoeken: antwoord binnen een
   maand, verlengbaar met twee maanden als je dat binnen de eerste maand meldt (EDPB, bron 16).

## 2. Toets

**Goed in het concept (08 §4.9-4.11)**: eigen anker per vraag; eerlijke antwoorden ("Een beetje sneller, ja", "Zonder
e-mailadres kunnen we niet controleren"); genummerde spelregels om bij een ban naar te verwijzen; bezwaar binnen 30 dagen met
antwoord binnen 14 dagen; rem op het formulier; vaste meldingteksten (§4.13). 03-ui/09 §3.6 geeft fouten al een korte code.

**Fout of zwak**

| Plek | Probleem | Oplossing (zie §3) |
|---|---|---|
| 08 §4.9 | Geen groep "Problemen oplossen", terwijl laden, traagheid, geld kwijt en minigames de meeste vragen van spelers zijn. Geen "meest gevraagd". "Hoe begin ik het snelst?" dubbelt "Je eerste kwartier". | 3.1, 3.2 |
| 08 §4.9 | "Zonder script werkt `Ctrl+F`" is geen zoekfunctie en werkt niet op telefoon. | zoeken ook op de server: `/hulp?z=` |
| 08 §4.10 | Speler typt zelf gebruikersnaam, apparaat en browser. Dat weet de server of de pagina al. | 3.4 context meesturen |
| 08 §4.10 | "We sturen een kopie naar {e-mail}": iedereen kan zo vrije tekst naar elk adres laten mailen (spamrelais). | bevestiging zonder de tekst, met nummer |
| 08 §4.10 | "meestal binnen" en "Je hoort binnen" voor dezelfde `{reactietijd}`: twee verschillende beloftes. | 3.6: één belofte, één streefwaarde |
| 08 §4.10 | "We hebben geen telefoon voor spelers" botst met de lijst verplichte gegevens van de ACM. | beslispunt 2 |
| 08 §4.10 | Keuzelijst met 7 onderwerpen; wie niet kan inloggen of verbannen is, heeft geen passende ingang; geen nummer na versturen. 4.000 tekens in de tekst, 2.000 in het schema (`meldingen.tekst`). | 3.4 |
| 08 §4.9 vraag 24 | Valsspelen melden via het contactformulier, "we laten je niet weten wat eruit komt". Geen meldknop. | 3.5 meldknop, melder krijgt uitslag op hoofdlijnen |
| 08 §4.11 | "Iemand die er de eerste keer niet over besliste, kijkt er opnieuw naar": met één beheerder onmogelijk. Niet beloven. | tekst in 3.5 |
| 08 §4.13, `server.js:74, 89, 145` | Ban-melding zonder regelnummer en zonder weg naar bezwaar; de huidige code zegt "Maak een nieuw profiel aan". | DSA-motivering, bezwaarlink zonder inloggen |
| 08 §4.17 art. 11 | Verwijzing naar het Europese ODR-platform: dat platform is in juli 2025 opgeheven. Jurist laten bevestigen en schrappen. | |
| 08 §4.17, §4.20 | Geen DSA-contactpunt, geen e-mailadres in de voet (alleen KvK). | 3.8 |
| 08 §4.14 | Afzender `noreply`: antwoorden van spelers gaan verloren of verdwijnen. | afzender hulp-adres |
| 02 §8.10 | "Meldingen van spelers: later". Een meldmogelijkheid moet er bij de lancering zijn (DSA art. 16), en namen staan op de ranglijst. Tabel `meldingen` mist nummer, onderwerp, context, besluit, regel. | 3.5, 3.7 |
| 03-ui/09 §3.2, §3.6 | Vraagtekenblad linkt naar "de spelregels"; "Meld het via Hulp" en "Code 7F3A" zijn tekst zonder knop. | 3.3 |

## 3. Aanbevelingen

### 3.1 Indeling van `/hulp`

| Blok | Inhoud |
|---|---|
| 1 Kop | **Hulp** · "Zoek je antwoord hieronder. Staat het er niet bij, stuur ons een bericht." |
| 2 Zoeken | Eén veld, groot, met de toets in beeld. Zonder script: formulier `GET /hulp?z=` dat de server filtert. |
| 3 Status | Eén regel uit 3.7: groen "Het spel werkt normaal" of de storingsmelding met link naar `/status`. |
| 4 Meest gevraagd | Zes tegels: Ik kan niet inloggen · Lidmaatschap opzeggen · Een fout melden · Een speler melden · Verbannen, wat nu? · Account verwijderen |
| 5 Acht groepen | Uitklappers (`<details>`), per groep 4 tot 8 vragen, volgorde in 3.2 |
| 6 Nieuw hier? | Link naar "Je eerste kwartier" (blijft, maar verhuist naar `/spel#begin`; hier alleen de link) |
| 7 Lukt het niet? | "Stuur ons een bericht. We antwoorden binnen {reactietijd}." [Neem contact op] |

Onder elk antwoord: "Had je hier iets aan? [Ja] [Nee]" (telt alleen per vraag, geen account). Eén bron voor site én spel:
`public/js/site/hulp-data.js` met `{id, groep, vraag, antwoord, ook:[zoekwoorden], top, plekken:['/game/bank']}`.

Zoeken (in de browser en op de server dezelfde functie, ±40 regels):

```js
function zoek(q, vragen) {
  const w = norm(q).split(' ').filter(t => t.length > 1);              // kleine letters, zonder accenten
  return vragen.map(v => ({ v, s: w.reduce((s, t) => s + 3 * hit(v.vraag, t) + 2 * hit(v.ook.join(' '), t)
    + hit(v.antwoord, t), 0) })).filter(r => r.s > 0).sort((a, b) => b.s - a.s).slice(0, 8).map(r => r.v);
}
// hit: woord begint met t, of t ≥ 5 tekens en één letter verschil. Geen treffer: "Niets gevonden voor '{q}'", de zes tegels
// en de contactknop. De zoekterm (genormaliseerd, zonder account) telt op in hulp_zoek(term, aantal, laatst).
```

Zoekwoorden (`ook`) vangen spelerstaal op: "pay to win", "ww", "password", "inlog", "refund", "geld terug", "hack", "gehackt",
"lag", "hangt", "ban", "geblokkeerd", "opzeggen", "stoppen", "verwijderen", "delete".

### 3.2 Alle vragen: beoordeling van de 28 en wat ontbreekt

Oordeel: **H** houden zoals het staat, **A** aanpassen (wat erbij moet), **V** verplaatsen of samenvoegen, **N** nieuw.

| # | Groep | Vraag | Oordeel en wat anders |
|---|---|---|---|
| 1 | Beginnen | Wat is Onderwereld? | H |
| 2 | Beginnen | Kost het iets? | A: zin erbij "Opzeggen kan elke maand." |
| 3 | Beginnen | Vanaf welke leeftijd? | A: "Ben je jonger dan 16, dan sluiten we het account." Betalen: "Ben je jonger dan 18, dan moet een ouder het lidmaatschap afsluiten en betalen." |
| 4 | Beginnen | Moet ik iets downloaden? | H |
| 5 | Beginnen | Op welke apparaten werkt het? | A: link naar "Het spel is traag op mijn telefoon" |
| 6 | Beginnen | Hoe begin ik het snelst? | V: in "Je eerste kwartier" |
| 7 | Spelen | Klikspel en Pixelstad | A: "De Pixelstad is voor VIP en High roller." |
| 8-11 | Spelen | Klus mislukt · wit en zwart · bajes · energie | H (getallen uit `feiten()`, energie met `{energie_vol_min}`) |
| 12 | Spelen | Wie staan er op de ranglijst? | H na het besluit over rivalen |
| 13 | Account | Wordt mijn voortgang bewaard? | V: het deel over één apparaat wordt N3 |
| 14 | Account | Ik ben mijn wachtwoord vergeten. | A: drie gevallen, zie tekst onder de tabel |
| 15 | Account | Kan ik mijn naam veranderen? | A: "Een naam die tegen de spelregels ingaat, veranderen wij." |
| 16 | Account | Hoe verwijder ik mijn account? | A: lidmaatschap stopt dan vanzelf (niet "zeg eerst op"); kun je niet inloggen, kies in het formulier "Privacy en mijn gegevens" |
| 17-18 | Lid | Winnen door te betalen · casino meer terug | H |
| 19 | Lid | Hoe zeg ik op? | A: "Je krijgt meteen een mail met de dag waarop het stopt." Kun je niet inloggen: een bericht volstaat, wij zeggen dan op. |
| 20 | Lid | Spullen bij opzeggen | H |
| 21 | Lid | Kan ik mijn geld terugkrijgen? | A: bedenktijd van {bedenktijd_dagen} dagen (zoals gekozen), dubbel afgeschreven, storing (3.7), terugboeking bij de bank stopt het lidmaatschap |
| 22 | Lid | Cadeau | eigenaar |
| 23 | Casino | Speel ik met echt geld? | V naar Casino en spelgeld, plus N15 |
| 24 | Regels | Wat als iemand vals speelt? | A: "Tik op de naam en kies Melden. Je hoort van ons of we iets hebben gedaan, niet wat." |
| 25 | Regels | Ik ben verbannen. Wat nu? | A: zie tekst onder de tabel |
| 26 | Spelen | Wat als het spel opnieuw begint? | H |
| 27 | Privacy | Wat doen jullie met mijn gegevens? | A: link naar "Mijn gegevens downloaden" |
| 28 | Contact | Hoe neem ik contact op? | A: formulier én e-mailadres, de belofte en de link naar `/status` |
| N1 | Account | Ik kan niet inloggen. | Naam, niet je e-mailadres · let op hoofdletters in je wachtwoord · te vaak geprobeerd: wacht de tijd uit de melding · zie je een melding over je account, lees die · werkt het voor niemand, kijk op de statuspagina · anders: wachtwoord vergeten |
| N2 | Account | Iemand anders zit in mijn account. | Verander je wachtwoord, dan ben je overal uitgelogd. Kom je er niet meer in: bericht met onderwerp "Inloggen lukt niet". Wij vragen nooit om je wachtwoord. |
| N3 | Account | Waarom stopt het spel op mijn andere apparaat? | Eén apparaat tegelijk; wat je deed is bewaard |
| N4 | Account | Kan ik een e-mailadres toevoegen of veranderen? | Mijn account; je krijgt een bevestigingslink |
| N5 | Account | Mogen mijn broer en ik allebei spelen? | Ja, ieder met een eigen account, ook op hetzelfde wifi. Elkaar geld of spullen toespelen mag niet (regel 5). |
| N6 | Problemen | Het spel laadt niet of blijft hangen. | Vernieuw de pagina · andere browser · kijk op de statuspagina · blijft het: Meld een fout, de code op je scherm gaat vanzelf mee |
| N7 | Problemen | Het spel is traag op mijn telefoon. | Instellingen, Zuinig spelen en Beeldkwaliteit; Pixelstad vraagt meer |
| N8 | Problemen | Mijn minigame reageert te laat. | Latentietest in Instellingen; welke browser; meld met de uitslag van de test |
| N9 | Problemen | Ik ben geld of spullen kwijt. | Kijk in je logboek. Zag je "We hebben € … teruggezet", dan klopte die boeking niet met de tijd. Klopt het niet, meld het binnen 7 dagen: zolang bewaren we een kopie van je stand. |
| N10 | Problemen | Mijn casinoronde viel weg. | Je inzet is niet weg; de uitslag staat op de server en verschijnt zodra je weer verbinding hebt |
| N11 | Problemen | Ik heb een fout gevonden. | Meld een fout. Levert de fout geld of voordeel op, gebruik hem dan niet (regel 7); wie hem als eerste meldt krijgt {beloning_fout} spelgeld |
| N12 | Lid | Ik heb betaald, maar ben nog geen lid. | Meestal binnen een minuut; vernieuw. Na een uur: bericht met het bewijsnummer uit je mail |
| N13 | Lid | Overstappen van VIP naar High roller | Tekst van `/lidmaatschap` "Overstappen" |
| N14 | Lid | Krijg ik een bewijs van betaling? | Ja, per mail, met btw |
| N15 | Casino | Waarom 18+ als het spelgeld is? | Het blijft gokken, ook zonder echt geld; daarom vragen we het apart |
| N16 | Casino | Kan ik het casino voor mezelf dichtzetten? | Ja, onder Instellingen voor 7, 30 of 90 dagen; dan kan het niet eerder open. Zorgen over gokken: Loket Kansspel (casino-ontwerp levert de regel) |
| N17 | Casino | Zijn de uitslagen eerlijk? | Uitslag komt van de server; elke ronde is na te kijken (02 §6.5) |
| N18 | Regels | Waarom is mijn naam veranderd? | Gemeld en in strijd met regel 1; je kiest een nieuwe bij het volgende inloggen; bezwaar kan |
| N19 | Regels | Wat gebeurt er met mijn melding? | We kijken naar elke melding; je hoort of we iets hebben gedaan; vaak onterecht melden telt niet mee |
| N20 | Regels | Iemand verkoopt spelgeld of een account. | Niet kopen; melden; kopen kan je eigen account kosten (regel 8 en 9) |
| N21 | Privacy | Kan ik zien welke gegevens jullie hebben? | Mijn account, Mijn gegevens downloaden; anders per mail, antwoord binnen een maand |
| N22 | Beginnen | Ik ben ouder. Hoe sluit ik het account van mijn kind? | Formulier, onderwerp "Privacy en mijn gegevens", met de gebruikersnaam; jonger dan 16: we sluiten het; betaalde maanden van een minderjarige zonder toestemming betalen we terug |

Totaal 46 vragen in 8 groepen (Beginnen 6, Spelen 8, Casino en spelgeld 4, Account en inloggen 9, Lidmaatschap en betalen 9,
Problemen oplossen 6, Regels, melden en bans 6, Privacy en je gegevens 3 inclusief 16). De eindredacteur (08/02) maakt van de
kernzinnen hierboven de definitieve antwoorden; drie zijn zo belangrijk dat de tekst hier staat:

> **Ik ben mijn wachtwoord vergeten.**
> Kies bij het inloggen "Wachtwoord vergeten". Hoort er een e-mailadres bij je account, dan krijg je een link.
> Geen e-mailadres, maar wel een herstelcode bewaard? Vul die in bij "Wachtwoord vergeten".
> Geen van beide, maar ben je lid? Stuur ons een bericht met de datum en het bedrag van je laatste betaling. Dan vinden we je terug.
> Zonder dat alles kunnen we niet zien dat het account van jou is, en kunnen we je helaas niet helpen.

> **Ik ben verbannen. Wat nu?**
> In de melding staat welke regel je volgens ons hebt overtreden en wat we zagen. Klopt dat niet, tik dan op "Bezwaar maken".
> Dat kan tot 30 dagen na de ban, ook als je niet meer kunt inloggen. We kijken alles opnieuw na en je hoort binnen 14 dagen
> wat we besluiten. Een nieuw account maken mag niet; dat sluiten we ook.

> **Hoe neem ik contact op?**
> Via het formulier op de [contactpagina](/contact) of per mail naar {hulp_email}. We antwoorden binnen {reactietijd}. Werkt het
> spel voor niemand, kijk dan eerst op de [statuspagina](/status).

### 3.3 Hulp op het juiste moment in het spel

| Moment | Wat de speler ziet | Gaat naar |
|---|---|---|
| Vraagteken bij een begrip (03-ui/09 §3.2) | blad met 2-3 zinnen, onderaan "Meer hierover" | `/hulp#{id}` van dezelfde vraag uit `hulp-data.js` |
| Fout met code (03-ui/09 §3.6), "Start mislukt", "Dit deel kon niet laden" | knop **Meld dit** naast de code | formulier "Iets werkt niet", code en context al ingevuld |
| "We hebben € … teruggezet" | knop **Klopt dit niet?** | formulier "Geld of voortgang kwijt", boeking-id mee |
| Inloggen twee keer mislukt | "Wachtwoord vergeten?" wordt een knop in plaats van een link | `/wachtwoord-vergeten` |
| 429 bij inloggen | wachttijd plus "Lukt het daarna nog niet? [Hulp bij inloggen]" | `/hulp#niet-inloggen` |
| Ban of uitsluiting | melding uit 3.5 met **Bezwaar maken** | `/contact?onderwerp=bezwaar&t={bezwaar_token}` |
| Storing of onderhoud (503) | balk uit 3.7 | `/status` |
| Profiel en instellingen (03-ui §4.8) | nieuw item **Hulp en contact**: zoeken (zelfde data, werkt offline), Meld een fout, Contact, Spelregels, Status | binnen het spel, als blad |
| Profiel van een andere speler, ranglijstregel, ledenlijst familie | menu "..." met **Melden** | meldblad 3.5 |

Regels: hooguit één hulpknop per melding; nooit tijdens een minigame of casinoronde; de lijst met vragen zit in de spelbundel
(±12 KB) zodat zoeken zonder verbinding werkt.

### 3.4 Contactformulier `/contact`

Eerst het onderwerp, als knoppen (geen keuzelijst). Elk onderwerp toont eerst 1 tot 3 passende vragen ("Misschien staat het hier
al") en dan pas het veld voor het bericht. Velden die de server al kent, vraagt het formulier niet.

| Onderwerp (`soort`) | Eerst tonen | Extra velden | Bijzonder |
|---|---|---|---|
| Inloggen lukt niet (`inlog`) | N1, 14 | Gebruikersnaam · "Ben je lid?" ja/nee · bij ja: datum en bedrag laatste betaling | werkt zonder inloggen |
| Iets werkt niet (`fout`) | N6, N7, N8 | | code en context automatisch |
| Geld of voortgang kwijt (`kwijt`) | N9, N10 | "Wat ben je kwijt en wanneer ongeveer?" | laatste 20 boekingen (ids) mee |
| Lidmaatschap of betaling (`betaling`) | 19, 21, N12 | | bovenaan de knop **Opzeggen** naar `/account` (geen omweg); een bericht met "opzeggen" geldt ook als opzegging |
| Een speler melden (`speler`) | N19 | Naam van de speler (aanvullen uit de server) · reden uit 3.5 | liever de meldknop |
| Ban of bezwaar (`bezwaar`) | 25 | "Waarom klopt het volgens jou niet?" | werkt met `bezwaar_token` zonder inloggen; ban-id en regel mee |
| Privacy en mijn gegevens (`privacy`) | 16, N21, N22 | keuze: inzage · verwijderen · iets anders | belofte: binnen een maand |
| Vraag of idee (`overig`) | 1, 7 | | |

Altijd: **E-mailadres** (ingelogd met bevestigd adres: "We antwoorden naar p\*\*\*@gmail.com" met [Ander adres]) en **Je bericht**
(20 tot 2.000 tekens; teller vanaf 1.800). Vinkje, standaard aan: "Stuur technische gegevens mee, zodat we het sneller kunnen
oplossen. [Wat sturen we mee?]" Dat klapt de lijst hieronder uit, met de echte waarden van dit apparaat.

**Automatisch mee** (ingelogd): account-id, naam, lidmaatschap en einddatum, rang, account sinds, e-mail bevestigd ja/nee,
status en ban-id, bundelversie, pagina waar de speler vandaan kwam (`van`), browser en versie, systeem, telefoon of computer,
schermmaat en pixelverhouding, tijdzone, instellingen (zuinig, kwaliteit), laatste uitslag latentietest, laatste 5 foutcodes en
3 `req`-ids van mislukte verzoeken uit deze sessie, open casinoronde, laatste geweigerde boeking. Niet ingelogd: alleen versie,
browser, systeem, scherm, pagina. **Nooit**: IP-adres, wachtwoord, de hele spelstand.

Teksten:

> **Contact**
> Vraag, probleem of een speler melden? Stuur ons een bericht. We antwoorden binnen {reactietijd}, meestal eerder.
> Werkt het spel voor niemand? Kijk dan op de [statuspagina](/status).

> **Je bericht is binnen.** Nummer **H-{nr}**. Je krijgt binnen {reactietijd} antwoord op {e-mail_gemaskeerd}.
> Noem dit nummer als je er later nog iets over stuurt.

Bevestigingsmail (zonder de tekst van het bericht, dus geen spamrelais): onderwerp "We hebben je bericht ontvangen (H-{nr})",
"Dit is een automatische bevestiging. We lezen je bericht zelf en antwoorden binnen {reactietijd}. Intussen staan veel
antwoorden op {site}/hulp." Fouten: "Kies waar het over gaat." · "Vul een e-mailadres in, anders kunnen we je niet antwoorden." ·
"Schrijf iets meer: minstens 20 tekens." · rem: "Je hebt net al een bericht gestuurd. Over {n} minuten kan het weer." · server
weg: "Versturen lukt nu niet. Mail ons op {hulp_email}, dan komt het ook aan."

Techniek: `POST /api/contact`, rem 3 per uur per IP en per account; verborgen lokveld en minstens 3 s tussen tonen en versturen
(ondertekend tijdstip), geen captcha van derden (CSP en privacy). Opslaan in `meldingen`, mail naar het hulpadres met
`Reply-To` van de speler en onderwerp `[H-0412] Iets werkt niet · piet_7 · VIP · Straatschoffie`; bovenaan de tekst, daaronder de
context als tabel en een link naar `/beheer/speler/{id}`. De eigenaar antwoordt gewoon vanuit zijn mailbox.

### 3.5 Meldknop voor spelers en wat beheer ermee doet

**Meldblad** (één scherm): "Waarom meld je {naam}?" met keuzes in de woorden van de spelregels: Grove of kwetsende naam (regel 1) ·
Persoonlijke gegevens (2) · Reclame of handel in spelgeld of accounts (3, 8, 9) · Doet zich voor als beheer (4) · Meerdere
accounts (5) · Valsspelen of een programma (6) · Strafbaar, zoals een bedreiging (wet). Veld "Wat zag je? (mag leeg)" 500 tekens.
Mee: wie meldt, over wie, waar (profiel, ranglijst, familie), de getoonde naam, bijnaam en familienaam op dat moment, tijd.
Bevestiging: "Bedankt. We kijken ernaar en laten je weten of we iets hebben gedaan." Rem: 10 per dag, één per speler per 24 uur.

**Wat er vanzelf gebeurt** (veilig en omkeerbaar): melden drie verschillende spelers binnen 24 uur dezelfde naam, dan toont het
spel tot het besluit "speler_{id}". Een melding over valsspelen zet de signalen van die speler (02 §6.3) bovenaan bij beheer.

**Beheer, tab Meldingen** (bij de lancering, niet later): gegroepeerd per gemelde speler, met aantal verschillende melders.
Volgorde: strafbaar > namen (iedereen ziet ze) > valsspelen > rest. Knoppen met vaste uitkomst:

| Besluit | Gevolg voor de speler | Bericht aan de melders |
|---|---|---|
| Niets aan de hand | verberging eraf | "We hebben gekeken en niets gevonden dat tegen de regels ingaat." |
| Naam terugzetten | nieuwe naam kiezen bij inloggen | "We hebben je melding over {naam} bekeken en ingegrepen." |
| Waarschuwing · terugzetten · tijdelijk (1, 7, 30 dagen) · ban | 02 §6.3 niveau 3-4 | idem |

Elke maatregel stuurt de speler een **motivering** (DSA art. 17), in het spel en per mail:

> **Je account is {gesloten | uitgesloten tot {datum} {tijd}}.**
> Regel {nr}: {regel_kort}. Wat we zagen: {feiten}. {Dit hebben we zelf bekeken. | Dit ging automatisch; we kijken het binnen
> 2 werkdagen zelf na.} Klopt het niet? [Bezwaar maken] tot {datum + 30 dagen}.

Melders die vaker dan 8 van de 10 keer onterecht melden, tellen niet meer mee voor de automatische verberging (beheer ziet het).
Bezwaar: de eigenaar kijkt opnieuw met alle gegevens; geen belofte van "iemand anders". Rechtzetting na een terecht bezwaar:
alles terug, plus voor leden de gemiste dagen als `lid_periode` (bron `compensatie`).

### 3.6 Reactietijd en hoe je die als eenling volhoudt

**Belofte op de site: "binnen twee werkdagen"; streefwaarde intern: één werkdag.** Uitzonderingen die de site apart noemt:
bezwaar 14 dagen, klachten 14 dagen (voorwaarden art. 11), privacyverzoeken een maand (wet). `{reactietijd}` komt uit
`server_kv.hulp`: `{belofte:'twee werkdagen', trager_tot:null}`. Zet de eigenaar `trager_tot` (vakantie, ziek), dan wordt het
overal "We zijn tot {datum} minder bereikbaar. Je krijgt uiterlijk {datum + 2 werkdagen} antwoord." en zegt de automatische
bevestiging hetzelfde. Storingen vallen hierbuiten (3.7).

Rekenvoorbeeld (aanname: 1% van de spelers per maand stuurt iets, 6 minuten per bericht inclusief opzoeken):

| Spelers per maand | Berichten per werkdag | Tijd per werkdag |
|---|---|---|
| 1.000 | 0,5 | 3 min |
| 5.000 | 2,5 | 15 min |
| 20.000 | 10 | 60 min |

Boven 10 per werkdag: de top-5 onderwerpen van die maand oplossen in het spel of de hulp, of een tweede persoon met de rol
`moderator` (alleen Meldingen en Berichten, geen geld of lidmaatschap).

### 3.7 Storing, statuspagina en compensatie

- **Externe controle** (een uptimedienst op een andere host dan Railway) vraagt elke minuut `/api/gezond` en stuurt de eigenaar
  een pushbericht. De openbare statuspagina van die dienst staat op `status.{domein}`: werkt ook als Railway plat ligt.
  `/status` op de eigen site stuurt daarheen.
- **Balk op site en in het spel** uit `server_kv.storing = {ernst, tekst, sinds, volgende}`, door beheer met één formulier gezet.
  Vaste teksten (Atlassian: snel, eerlijk, altijd met het volgende moment):
  > Begin: "Het spel werkt nu niet goed: {wat}. We weten het en zijn ermee bezig. Je voortgang is veilig. Volgende update om {tijd}."
  > Opgelost: "Het werkt weer sinds {tijd}. {Wat er was, in één zin.} Sorry voor het ongemak."
- Bij gepland onderhoud: 24 uur vooraf in de balk en op `/nieuws`; de onderhoudspagina (02 §8.9) noemt de verwachte eindtijd.
- **Compensatie, vaste regel**: storing van meer dan 2 uur: iedereen krijgt volle energie; leden krijgen per begonnen 4 uur
  storing één dag lidmaatschap erbij (beheer, knop "compensatie voor iedereen", 02 §8.10). Bij langer dan 4 uur of verlies van
  voortgang: bericht op `/nieuws` met wat er gebeurde en wat we veranderen.
- Eerlijk over de nacht: "Storingen 's nachts lossen we de volgende ochtend op." staat op de statuspagina.

### 3.8 Wettelijke gegevens en e-mailadressen

| Wat | Waar | Bron |
|---|---|---|
| Naam zoals bij de KvK, vestigingsadres (geen postbus), KvK-nummer, btw-id | `/contact`, voet op elke pagina, voorwaarden art. 1 | ACM (1, 2) |
| E-mailadres (een echt adres, niet alleen een formulier) | `/contact`, voet, voorwaarden, privacy | ACM |
| Telefoonnummer, met belmomenten als je slecht bereikbaar bent | `/contact`, voorwaarden | ACM; beslispunt 2 |
| Contactpunt DSA voor spelers en overheden: hulpadres, talen Nederlands en Engels | `/contact` onderaan, voorwaarden | DSA art. 11-12 |
| Hoe we modereren: spelregels, meldknop, maatregelen, bezwaar | `/spelregels`, voorwaarden art. 9 | DSA art. 14 |
| Klachtenregeling (14 dagen) | voorwaarden art. 11 | ACM |
| Privacycontact, rechten, Autoriteit Persoonsgegevens | `/privacy` | AVG |

Adressen op het eigen domein, nooit een gratis maildienst: **hulp@{domein}** (alles, ook DSA-contactpunt en antwoordadres van
alle mails) en **privacy@{domein}** als alias naar dezelfde bus. Afzender van automatische mails `Onderwereld <hulp@{domein}>`,
geen `noreply`. Spelregel 4 krijgt erbij: "Wij mailen alleen vanaf @{domein}."

### 3.9 Werkwijze voor de eigenaar

| Wanneer | Wat | Tijd |
|---|---|---|
| Werkdagen 09:30 en 16:30 | Mailbox en tab Meldingen leeg werken, in deze volgorde: storing > betaling > inloggen of gehackt > bezwaar > geld kwijt > fout > meldingen > vragen | 15-30 min |
| Weekend, één keer per dag | Alleen storing, betaling en strafbare meldingen | 5 min |
| Vrijdag | Zoektermen zonder treffer en vragen met veel "Nee" lezen; één vraag toevoegen of verbeteren | 20 min |
| Eerste werkdag van de maand | Top-5 onderwerpen; wat daarvan is een fout in het spel? Op de bouwlijst. Mediane eerste reactie en % binnen belofte | 30 min |
| Voor vakantie | `trager_tot` zetten; de automatische verberging en de statuscontrole werken door | 1 min |

Standaardantwoorden (in de mailbox als sjabloon, altijd met naam en één persoonlijke zin):

> **Betaald, nog geen lid**: "Hoi {naam}, je betaling van {datum} is binnen en je lidmaatschap staat nu aan tot {einddatum}. Het
> lag aan ons: de bevestiging van de bank kwam te laat binnen. Je hebt er een dag bij gekregen."
> **Wachtwoord, lid zonder e-mail**: "Hoi {naam}, dank voor de gegevens van je betaling; die kloppen. Ik heb een e-mailadres aan
> je account gekoppeld. Kies nu bij het inloggen Wachtwoord vergeten, dan krijg je de link."
> **Fout bevestigd**: "Hoi {naam}, je had gelijk, het was een fout in het spel. Hij is opgelost in de versie van {datum}.
> {Je was de eerste die hem meldde, dus er staat € {beloning_fout} spelgeld voor je klaar.}"
> **Bezwaar afgewezen**: "Hoi {naam}, ik heb alles opnieuw bekeken: {feit}. Dat valt onder regel {nr}, dus de ban blijft. Ik snap
> dat dit niet het antwoord is dat je hoopte."

Bewaren: berichten 1 jaar na het laatste bericht (privacyverklaring), meldingen met besluit 2 jaar (herhaling bij een volgende
ban), daarna wist de nachttaak ze.

### 3.10 Schema en routes (aanvulling op 02)

`meldingen` uitbreiden: `nr INT` (uit `teller`, getoond als H-0412), `soort ENUM('inlog','fout','kwijt','betaling','speler',
'bezwaar','privacy','overig')`, `reden VARCHAR(24) NULL`, `email VARCHAR(254) NULL`, `context JSON NULL` (≤ 8 KB), `tekst
VARCHAR(2000)`, `besluit VARCHAR(24) NULL`, `regel TINYINT NULL`, `door INT NULL`, `klaar_op DATETIME(3) NULL`, index
`(over_account, t)`. Nieuw: `hulp_zoek(term PK, aantal, laatst)`, `hulp_stem(vraag_id PK, ja, nee)`, `server_kv` sleutels `hulp`
en `storing`, `accounts.naam_verborgen`. Routes: `POST /api/contact`, `POST /api/melden`, `POST /api/hulp/stem`,
`POST /api/hulp/zoek-leeg` (rem 20 per uur per IP), `GET /api/storing` (60 s cache), `/api/beheer/meldingen*`.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: "Lijkt het op Omerta?" en "Is het pay-to-win?" uit `lp-views.js:379, 385`; "Maak een nieuw profiel aan" in de
ban-meldingen (`server.js:74, 89, 145`); de kopie van het bericht naar een onbevestigd adres; `noreply`; het ODR-platform; "We
hebben geen telefoon voor spelers"; de keuzelijst; de belofte van een tweede beoordelaar; "Ctrl+F" als zoekfunctie; vrij typen van
apparaat en browser.

**Blijven**: de eerlijke toon van 08 §4.9; ankers per vraag en `FAQPage`; genummerde spelregels; bezwaar 30 dagen en besluit in
14 dagen; de korte foutcode uit 03-ui/09; "Je eerste kwartier" (op `/spel`); de rem en de opslag in de database.

## 5. Vijf beslispunten

1. **Reactietijd "binnen twee werkdagen", met `trager_tot` voor vakantie en een vaste volgorde van afhandelen.** Advies: ja;
   intern één werkdag nastreven. Risico als we het niet doen: een vage belofte ("meestal snel") wekt de verwachting van een uur
   en elke dag stilte voelt als genegeerd worden.
2. **Telefoonnummer op de site.** De ACM noemt het verplicht bij verkoop aan consumenten. Advies: een zakelijk nummer met vaste
   belmomenten (bijvoorbeeld dinsdag en donderdag 10:00-12:00) en de zin "Voor het spel zelf helpt een bericht sneller."
   Laat de jurist bevestigen. Risico: een aanwijzing van de ACM juist op het moment dat betalen live gaat.
3. **Meldknop bij de lancering, met automatische verberging bij drie melders en een motivering bij elke maatregel.** Advies:
   ja, de tab Meldingen gaat van "later" naar de lancering. Risico: grove namen blijven dagen op de ranglijst staan, en een ban
   zonder reden en zonder bezwaarweg botst met de DSA en levert boze tweede accounts op.
4. **Contactformulier dat de context zelf meestuurt, met onderwerpknoppen en eerst passende antwoorden.** Advies: ja, met het
   vinkje "technische gegevens" standaard aan en zichtbaar wat er meegaat. Risico: berichten als "het werkt niet" zonder
   apparaat of versie, en per bericht een extra mailwisseling; dat is het verschil tussen 3 en 10 minuten per bericht.
5. **Accountherstel zonder e-mail.** Inloggen is de vraag die het meest terugkomt. Advies: e-mail bij registreren blijft
   optioneel (08 keuze 5), maar wie het leeg laat krijgt één keer een **herstelcode** (12 tekens, als hash bewaard, te
   downloaden of te kopiëren) met de zin "Bewaar deze code. Zonder e-mailadres is dit de enige manier om weer binnen te
   komen." Risico: elke week spelers die hun account kwijt zijn, terwijl de eigenaar niets kan doen behalve nee zeggen.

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
15. Luxemburgse mededingingsautoriteit, *Guide DSA micro et petites entreprises*: https://concurrence.public.lu/dam-assets/fr/publications/documents-information/digital-services-act/guide-dsa-micro-et-petites-entreprises.pdf
16. EDPB, *Respecteer de rechten van individuen* (gids voor kleine bedrijven): https://edpb.europa.eu/sme-data-protection-guide/respect-individuals-rights_nl
