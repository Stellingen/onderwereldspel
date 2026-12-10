# 08-teksten / 17: foutpagina’s

Alle foutpagina’s gebruiken het stylesheet van de site (niet de huls van `index.html`), staan op `noindex` en hebben de
gewone kop en voet. Beeld uit de bouwdoos.

## 404, niet gevonden

Beeld: een steeg met een hek aan het eind en een verbogen straatnaambord, avond.

> titel: Doodlopende steeg · Onderwereld

> **Doodlopende steeg**
> Deze straat staat op geen enkele kaart. Misschien een typfout, misschien heeft iemand het bord weggehaald.
> [Naar de startpagina] [Zo werkt het spel] [Hulp]

## 410, weg

Voor oude adressen van geschrapte casinospellen en klussen die geen nieuwe plek hebben. (Wat wel een nieuwe plek heeft,
krijgt een 301.)

> titel: Dit is er niet meer · Onderwereld

> **Dit is er niet meer**
> Dit onderdeel hebben we bij de nieuwe versie van het spel geschrapt.
> [Naar de startpagina] [Nieuws](/nieuws)

## 500, fout bij ons

Beeld: een pand met de rolluiken half dicht.

> titel: Er ging iets mis · Onderwereld

> **Er ging iets mis bij ons**
> Dat ligt niet aan jou. Probeer het over een paar minuten opnieuw. Blijft het misgaan, laat het ons dan weten met deze code: {foutcode}.
> [Opnieuw proberen] [Neem contact op](/contact?onderwerp=fout)

## 503, onderhoud

> titel: Even dicht · Onderwereld

> **Even dicht voor onderhoud**
> We werken aan het spel. Je voortgang is veilig. {wanneer_terug}
> [Nieuws](/nieuws)

`{wanneer_terug}` is "We verwachten weer open te zijn om {tijd} uur." of, als dat niet bekend is, "Kijk op de statuspagina
voor het laatste nieuws."

## 429, te veel verzoeken

> **Even rustig aan**
> Je hebt in korte tijd heel veel pagina’s opgevraagd. Over {rem_tijd} kun je verder.

## Geen verbinding (in het spel en in het inlogvenster)

> **Geen verbinding**
> We krijgen geen verbinding met de server. Kijk of je internet het doet. Je voortgang staat veilig op je apparaat en gaat mee zodra je weer online bent.
> [Opnieuw proberen]

## Verouderde browser

> **Je browser is te oud voor dit spel**
> Werk je browser bij, of open het spel in een andere browser, zoals Chrome, Safari, Firefox of Edge.

## JavaScript staat uit (alleen op `/game`, `/stad` en `/verhaal`)

> Het spel heeft JavaScript nodig. Zet het aan in je browser, of lees op de site [hoe het spel werkt](/spel).
