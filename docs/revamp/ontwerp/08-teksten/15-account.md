# 08-teksten / 15: registreren, inloggen, herstellen en Mijn account

Besluit 7: registreren met vier velden (naam, wachtwoord, geboortemaand, geboortejaar), een herstelcode voor iedereen, e-mail
pas bij betalen. Bron: specialist 08-website/09 (formulieren) en 05 (privacy). Het venster (`<dialog>` met het politiebord)
blijft; dezelfde formulieren staan als gewone pagina op `/registreren` en `/inloggen` en werken zonder script. Alle
meldingen komen van de server als `{veld, code, tekst}` uit één bron, `gedeeld/teksten-toegang.js`. Fouten verschijnen bij
het veld, pas als het veld af is, met een verborgen "Fout:" ervoor voor schermlezers.

## Voor zoekmachines

Deze pagina’s staan op `noindex,follow` en niet in `robots.txt` (anders ziet Google de noindex niet).

> titel: Gratis account maken · Onderwereld
> titel: Inloggen · Onderwereld
> titel: Wachtwoord vergeten · Onderwereld
> titel: Mijn account · Onderwereld

---

## Registreren `/registreren`

### R1. Het formulier

> Gratis · 16+ · alleen spelgeld
> **Maak je account**
> - Je begint als {rang_eerste} met {startgeld} spelgeld
> - Je maakt je eigen personage
> - Je speelt verder op elk apparaat

| Veld | Label | Hulptekst | HTML |
|---|---|---|---|
| naam | Gebruikersnaam | {naam_min} tot {naam_max} tekens: letters, cijfers of _. Iedereen ziet deze naam. | `autocomplete="username"`, `autocapitalize="none"`, `spellcheck="false"` |
| knop naast naam | Verzin er een | | maakt een naam en controleert hem meteen |
| wachtwoord | Wachtwoord | Minstens {ww_min} tekens. Een zin van een paar woorden werkt prima. | `type=password`, `autocomplete="new-password"`, plakken vrij, knop Toon |
| geboren | Wanneer ben je geboren? | We gebruiken dit alleen om te bepalen wat je mag spelen. Je kunt het later niet zelf veranderen. | `fieldset` met `legend` |
| maand | Maand | | `<select autocomplete="bday-month">`, eerste optie "Kies een maand", niets gekozen |
| jaar | Jaar | | `inputmode="numeric"`, `maxlength=4`, `autocomplete="bday-year"`, leeg |
| knop | Account aanmaken | | draaier in de knop tijdens het versturen |

Als `>`-regels:

> Gebruikersnaam
> {naam_min} tot {naam_max} tekens: letters, cijfers of _. Iedereen ziet deze naam.
> [Verzin er een]
> Wachtwoord
> Minstens {ww_min} tekens. Een zin van een paar woorden werkt prima.
> [Toon] [Verberg]
> Wanneer ben je geboren?
> We gebruiken dit alleen om te bepalen wat je mag spelen. Je kunt het later niet zelf veranderen.
> Maand
> Kies een maand
> januari · februari · maart · april · mei · juni · juli · augustus · september · oktober · november · december
> Jaar
> [Account aanmaken]

Onder de knop:

> Door een account te maken ga je akkoord met de [voorwaarden](/voorwaarden). In de [privacyverklaring](/privacy) lees je wat we bewaren.
> Al een account? [Inloggen](/inloggen)

([[JURIST: volstaat deze zin bij een gratis account, of is een vinkje nodig? Bij betalen komt er wel een vinkje.]])

Tijdens het typen van de naam (400 ms na de laatste toets, vanaf drie tekens):

> Deze naam is nog vrij.
> Deze naam is al van iemand anders. Kies een van deze, of verzin zelf iets:
> We konden niet controleren of de naam vrij is. Dat doen we zo meteen alsnog.

Teller bij het wachtwoord tot de grens, daarna:

> Nog {n} tekens
> Lang genoeg

Zie je hoofdletters terwijl je dat niet wilt:

> Caps Lock staat aan.

Voor schermlezers, na een tik op Toon of Verberg:

> Je wachtwoord is zichtbaar.
> Je wachtwoord is verborgen.

### Alle meldingen bij registreren

| Veld | Code | Tekst |
|---|---|---|
| naam | `naam_leeg` | Vul een gebruikersnaam in. |
| naam | `naam_kort` | Te kort: minstens {naam_min} tekens. |
| naam | `naam_lang` | Te lang: hooguit {naam_max} tekens. |
| naam | `naam_teken` | Alleen letters, cijfers en _ mogen. Spaties ook niet. |
| naam | `naam_verboden` | Deze naam kun je niet kiezen. Probeer een andere. |
| naam | `naam_bezet` | Deze naam is al van iemand anders. Kies een van deze, of verzin zelf iets: |
| ww | `ww_leeg` | Vul een wachtwoord in. |
| ww | `ww_kort` | Je wachtwoord moet minstens {ww_min} tekens hebben. Nog {n} te gaan. |
| ww | `ww_lang` | Je wachtwoord mag hooguit 64 tekens hebben. |
| ww | `ww_naam` | Je wachtwoord mag je gebruikersnaam niet bevatten. |
| ww | `ww_zwak` | Dit wachtwoord gebruiken heel veel mensen, dus het is makkelijk te raden. Kies een ander, bijvoorbeeld een zin van een paar woorden. |
| geboren | `maand_leeg` | Kies je geboortemaand. |
| geboren | `jaar_leeg` | Vul je geboortejaar in. |
| geboren | `jaar_vorm` | Vul het jaar in met vier cijfers. |
| geboren | `jaar_vreemd` | Controleer het jaar. Dit kan niet kloppen. |
| algemeen | `bot` | We konden je account niet aanmaken. Laad de pagina opnieuw en probeer het nog eens. |
| algemeen | `rem` | Je hebt het te vaak geprobeerd. Over {rem_tijd} kun je het opnieuw proberen. |

> Vul een gebruikersnaam in.
> Te kort: minstens {naam_min} tekens.
> Te lang: hooguit {naam_max} tekens.
> Alleen letters, cijfers en _ mogen. Spaties ook niet.
> Deze naam kun je niet kiezen. Probeer een andere.
> Vul een wachtwoord in.
> Je wachtwoord moet minstens {ww_min} tekens hebben. Nog {n} te gaan.
> Je wachtwoord mag hooguit 64 tekens hebben.
> Je wachtwoord mag je gebruikersnaam niet bevatten.
> Dit wachtwoord gebruiken heel veel mensen, dus het is makkelijk te raden. Kies een ander, bijvoorbeeld een zin van een paar woorden.
> Kies je geboortemaand.
> Vul je geboortejaar in.
> Vul het jaar in met vier cijfers.
> Controleer het jaar. Dit kan niet kloppen.
> We konden je account niet aanmaken. Laad de pagina opnieuw en probeer het nog eens.
> Je hebt het te vaak geprobeerd. Over {rem_tijd} kun je het opnieuw proberen.

### R2. Gelukt: je herstelcode

Direct na het aanmaken, voor het spel opent. Dit scherm komt één keer; de knop "Ik heb hem bewaard" werkt meteen (geen vinkje,
geen wachttijd).

> **Welkom in de onderwereld**
> **Bewaar je herstelcode**
> Vergeet je ooit je wachtwoord, dan kom je met deze code en je gebruikersnaam weer binnen. Je hebt geen e-mailadres opgegeven, dus zonder deze code kunnen we je dan niet helpen. Bewaar hem in je wachtwoordbeheerder of download hem als bestand.
> {herstelcode}
> [Kopieer] [Download als bestand]
> Wij kunnen deze code niet terugzien. Een nieuwe maak je later onder Jij, Profiel en instellingen, Toegang.
> [Ik heb hem bewaard]

Na Kopieer:

> Gekopieerd

Inhoud van het bestand `onderwereld-herstelcode.txt`:

> Herstelcode voor Onderwereld
> Gebruikersnaam: {naam}
> Herstelcode: {herstelcode}
> Gemaakt op {datum}
> Vergeet je je wachtwoord, ga dan naar {site}/wachtwoord-vergeten en vul deze code in. Maak je een nieuwe code, dan werkt deze niet meer.

### R3. Te jong

In plaats van het formulier. Er komt niets in de database, alleen het cookie `ow_lft` voor 24 uur.

> **Nog even geduld**
> Onderwereld is voor spelers vanaf 16 jaar. Je kunt nog geen account maken.
> Klopt dit niet? [Neem contact op](/contact)
> [Terug naar de startpagina]

---

## Inloggen `/inloggen`

> **Welkom terug**
> Gebruikersnaam
> Wachtwoord
> [Toon]
> [Inloggen]
> [Wachtwoord vergeten?](/wachtwoord-vergeten) · [Gebruikersnaam vergeten?](/gebruikersnaam-vergeten)
> Nog geen account? [Maak er gratis een](/registreren)

Geen vinkje "ingelogd blijven": je blijft ingelogd, en de server ververst de sessie elke week.

### Meldingen bij inloggen

> Vul je gebruikersnaam in.
> Vul je wachtwoord in.
> Deze combinatie van naam en wachtwoord kennen we niet. Let op hoofdletters.
> Je hebt het te vaak geprobeerd. Over {rem_tijd} kun je het opnieuw proberen.
> Dit account is gesloten. Regel {nr}: {regel_kort}. Denk je dat dit niet klopt? [Bezwaar maken]
> Je kunt weer spelen vanaf {datum} om {tijd} uur. Regel {nr}: {regel_kort}. [Bezwaar maken]
> Je account wordt op {datum} verwijderd. Wil je het toch houden? [Account houden]
> We krijgen geen verbinding met de server. Kijk of je internet het doet en probeer het opnieuw.
> Het spel is even niet bereikbaar. Probeer het over een paar minuten opnieuw.
> Er ging iets mis. Probeer het opnieuw. Blijft het misgaan, laat het ons dan weten.
> Welkom terug

Na de derde mislukte poging op rij, onder het wachtwoordveld:

> Lukt het niet? Kijk of Caps Lock aanstaat, of [kies een nieuw wachtwoord met je herstelcode](/wachtwoord-vergeten).

De melding over een gesloten account verschijnt alleen na een juist wachtwoord, en nooit samen met het registratieformulier.

### Meldingen in het spel over je sessie

> Je bent uitgelogd. Log opnieuw in om verder te spelen.
> Je speelt nu op een ander apparaat verder. Wil je hier spelen? [Hier verder spelen]

---

## Wachtwoord vergeten `/wachtwoord-vergeten`

> **Wachtwoord vergeten**

### Met je herstelcode (voor iedereen, staat bovenaan)

> **Met je herstelcode**
> Gebruikersnaam
> Herstelcode
> Streepjes, spaties en kleine letters maken niet uit.
> Nieuw wachtwoord
> [Toon]
> [Wachtwoord opslaan]

Gelukt:

> **Je wachtwoord is veranderd**
> Je bent op al je andere apparaten uitgelogd. Je oude herstelcode werkt niet meer. Hier is je nieuwe:
> {herstelcode}
> [Kopieer] [Download als bestand]
> [Inloggen]

Fout:

> Deze combinatie van naam en herstelcode kennen we niet. Controleer de code. Streepjes en spaties maken niet uit.

De volgende keer dat de speler inlogt, staat er in het spel:

> Je wachtwoord is veranderd met je herstelcode. Was jij dat niet? Maak dan meteen een nieuwe herstelcode en verander je wachtwoord.

### Met je e-mailadres (alleen leden en oud-leden)

> **Met je e-mailadres**
> Ben je lid of was je dat, dan staat er een e-mailadres bij je account. Daar sturen we een link naartoe.
> Gebruikersnaam of e-mailadres
> [Stuur de link]

Na versturen staat er altijd dezelfde tekst, of er een adres bij hoort of niet. Zo kan niemand uitzoeken welke namen
bestaan.

> Hoort er een bevestigd e-mailadres bij deze gegevens, dan staat er nu een link in je mailbox. Die werkt 30 minuten. Niets ontvangen? Kijk in je spammap, of gebruik je herstelcode.

### Geen van beide

> **Geen herstelcode en geen e-mailadres?**
> Dan kunnen we niet nagaan of het account van jou is, en kunnen we je wachtwoord niet herstellen. Je kunt wel een nieuw account maken.

## Nieuw wachtwoord via de link `/wachtwoord-herstellen`

> **Kies een nieuw wachtwoord**
> Gebruikersnaam
> Nieuw wachtwoord
> [Toon]
> [Wachtwoord opslaan]

> **Je wachtwoord is veranderd**
> Je bent op al je apparaten uitgelogd. Log in met je nieuwe wachtwoord.
> [Inloggen]

> Deze link is verlopen of al gebruikt. [Vraag een nieuwe aan](/wachtwoord-vergeten)

## Gebruikersnaam vergeten `/gebruikersnaam-vergeten`

> **Gebruikersnaam vergeten**
> Ben je lid of was je dat, vul dan je e-mailadres in. We sturen je gebruikersnaam naar dat adres.
> E-mailadres
> [Stuur mijn naam]

> Hoort er een account bij dit adres, dan staat je gebruikersnaam nu in je mailbox.

> Geen lid geweest? Dan staat er geen e-mailadres bij je account, en kunnen we je naam niet opzoeken. Misschien heeft je browser hem bewaard: begin met typen in het veld Gebruikersnaam bij het inloggen.

---

## Mijn account `/account`

Kleine pagina, alleen ingelogd (anders eerst inloggen met `?terug=/account`), `noindex`. Dezelfde onderdelen staan in het
spel onder Jij, Profiel en instellingen en onder Jij, Lidmaatschap.

> **Mijn account**
> Ingelogd als {naam}
> [Uitloggen]

### Lidmaatschap (`#lidmaatschap`)

Zonder lidmaatschap:

> **Lidmaatschap**
> Je speelt gratis.
> [Bekijk het lidmaatschap](/lidmaatschap)

Met lidmaatschap:

> **Lidmaatschap**
> Je bent {lidnaam}, {soort_betaling}. Volgende afschrijving op {datum}, {prijs}.
> [Lidmaatschap opzeggen] [Aankoop herroepen]
> Herroepen kan tot en met {datum_herroepen}.

Na opzeggen:

> Je bent {lidnaam} tot {einddatum}. Daarna speel je gratis verder.
> [Toch doorgaan]

De knop "Aankoop herroepen" staat er alleen binnen de bedenktijd, naast "Lidmaatschap opzeggen" en even groot. De teksten
van beide stromen staan in `08-lidmaatschap.md`.

### Toegang

> **Toegang**
> [Wachtwoord veranderen] [Nieuwe herstelcode maken]
> E-mailadres: {email}
> [E-mailadres veranderen]

Zonder e-mailadres:

> E-mailadres: geen. Dat vragen we pas als je lid wordt.

> **Wachtwoord veranderen**
> Huidig wachtwoord
> Nieuw wachtwoord
> Log ook uit op mijn andere apparaten
> [Wachtwoord opslaan]
> Je wachtwoord is veranderd.

Het vinkje "Log ook uit op mijn andere apparaten" staat uit; de speler kiest zelf (besluit 8).

> **Nieuwe herstelcode maken**
> Je oude code werkt daarna niet meer. Vul je wachtwoord in om verder te gaan.
> Wachtwoord
> [Nieuwe code maken]

> **Waar je bent ingelogd**
> {apparaat}, laatst actief {wanneer}
> Dit apparaat
> [Uitloggen]
> [Overal uitloggen behalve hier]

### Mijn gegevens

> **Mijn gegevens**
> Download alles wat we van je hebben, in één bestand.
> [Mijn gegevens downloaden]
> Niet op de ranglijst
> Mijn profiel is voor iedereen te zien

> Je kunt drie keer per dag je gegevens downloaden. Morgen kan het weer.

### Account verwijderen

> **Account verwijderen?**
> Je account gaat meteen dicht. Na {verwijder_dagen} dagen zijn je account en je spelstand voorgoed weg. Log je in die tijd in, dan kun je het nog terugdraaien.
> Heb je een lidmaatschap, dan stopt dat meteen, zonder dat je geld terugkrijgt. Zit je nog in je bedenktijd, herroep dan eerst je aankoop.
> Vul je wachtwoord of je herstelcode in om te bevestigen.
> [Account verwijderen] [Houden]

> Je account is dicht. Op {datum} is alles weg. Tot die dag kun je inloggen om het terug te draaien.

---

## In het spel: het casino gaat open

Het casino gaat vanzelf open op de eerste dag van de maand na je achttiende verjaardag, als je rang {rang_casino} hebt. Er
is geen knop "Ik ben 18". Het eerste bezoek toont dit scherm (specialist 07-casino/07, tekst B):

> **Het casino is voor 18 jaar en ouder**
> Je speelt met spelgeld. Dat heeft geen waarde: je kunt het niet kopen, niet laten uitbetalen en niet aan iemand anders geven. Een lidmaatschap verandert niets aan je kansen.
> [Naar het casino] [Liever niet]

Bij "Liever niet":

> Het casino blijft dicht. Je kunt het later openen onder Jij, Profiel en instellingen. De rest van het spel speel je gewoon.
