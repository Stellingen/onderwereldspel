# 08-teksten / 00: kop, tabbalk, voet en vaste regels

Hoort bij `08-website-teksten.md` versie 2. Afspraken voor alle bestanden in deze map:

- Regels die met `>` beginnen zijn tekst voor spelers, precies zo te plaatsen. Alles daarbuiten is uitleg voor de bouwer.
- `[Knoptekst]` in een `>`-regel is een knop of een link die eruitziet als knop; `[tekst](/pad)` is een gewone link.
- `{naam}` vult de server in uit `feiten()` (hoofdstuk 4 van het hoofdbestand). `[[EIGENAAR: ...]]`, `[[JURIST: ...]]` en
  `[[ONTWERP 01: ...]]` zijn open punten; zolang er één in de gerenderde site staat, weigert de controle de bouw.
- Een `>`-regel die begint met `titel:` of `beschrijving:` is de tekst voor zoekmachines en deelkaarten. Het controlescript
  meet daar de lengte van.
- Het voorstel voor het controlescript staat in `site-check.voorstel.js`. Het leest alle `>`-regels in deze map.

---

## Kop (elke pagina)

Woordmerk links, met de ondertitel eronder (telefoon: ondertitel verborgen onder 360 px). Het woordmerk is een link naar `/`
met een verborgen naam.

> Onderwereld
> Een Nederlands misdaadspel

Verborgen naam van de link op het woordmerk (alleen voor schermlezers):

> Onderwereld, naar de startpagina

Eerste tabstop op elke pagina, zichtbaar bij focus:

> [Naar de inhoud]

Rechts in de kop, uitgelogd:

> [Inloggen] [Speel gratis]

Ingelogd (de server zet het cookie `ow_in=1`, `site.js` wisselt de knoppen; zonder script blijft de uitgelogde kop staan):

> [{naam}] [Verder spelen]

De naam is een link naar `/account`. "Verder spelen" gaat naar `/game`.

## Tabbalk (elke pagina)

Acht tabs in deze volgorde, elk een eigen adres. Icoon links van het woord op de computer, boven het woord op de telefoon.

> [Spel](/spel) [Klussen](/klussen) [Pixelstad](/pixelstad) [Verhaal](/verhaalmodus) [Casino](/casino) [Families](/families) [Lidmaatschap](/lidmaatschap) [Hulp](/hulp)

Verborgen naam van de navigatie:

> Onderdelen van Onderwereld

## Kruimelpad (alle tabs en onderpagina’s, niet op de startpagina)

> [Onderwereld](/) › [Casino](/casino) › Blackjack

## Balk bij een storing of onderhoud (bovenaan, onder de kop)

Komt uit `server_kv.storing`. Drie vormen:

> Het spel werkt nu niet goed: {wat}. We weten het en zijn ermee bezig. Je voortgang is veilig. Om {tijd} uur laten we weten hoe het ervoor staat.

> Het werkt weer sinds {tijd} uur. {wat_er_was} Sorry voor het ongemak.

> Gepland onderhoud op {datum} van {van} tot {tot} uur. Het spel is dan niet te spelen. Je voortgang blijft bewaard.

## Voet (elke pagina)

Vier kolommen op de computer, onder elkaar op de telefoon.

> **Het spel**
> [Spel](/spel) · [Klussen](/klussen) · [Pixelstad](/pixelstad) · [Verhaal](/verhaalmodus) · [Casino](/casino) · [Families](/families)

> **Meedoen**
> [Lidmaatschap](/lidmaatschap) · [Nieuws](/nieuws) · [Spelregels](/spelregels)

> **Hulp**
> [Hulp en vragen](/hulp) · [Contact](/contact) · [Mijn account](/account) · [Lidmaatschap opzeggen](/account#lidmaatschap)

> **Juridisch**
> [Privacy](/privacy) · [Voorwaarden](/voorwaarden) · [Cookies](/cookies) · [Toegankelijkheid](/toegankelijkheid)

Onder de kolommen:

> Onderwereld is een Nederlands misdaadspel voor in je browser. De stad, de personen en de families zijn verzonnen.
> 16+ · casino 18+ · alleen spelgeld, er valt niets te winnen of op te nemen · hulp bij gokken: [openovergokken.nl](https://www.openovergokken.nl)
> © {jaar} [[EIGENAAR: naam zoals bij de KvK]] · KvK [[EIGENAAR: KvK-nummer]] · [[EIGENAAR: e-mailadres hulp]]

De link "Lidmaatschap opzeggen" staat in de voet omdat de ACM wil dat opzeggen logisch vindbaar is. Uitgelogd vraagt
`/account` eerst om in te loggen.

## Vaste zinnen die overal hetzelfde zijn

Deze zinnen staan op meerdere pagina’s en komen uit één sleutel in `site/teksten.js`. Nooit per pagina herschrijven.

| Sleutel | Waar |
|---|---|
| `vast.leeftijd` | voorpagina, registreren, voet |
| `vast.spelgeld` | casino, voorwaarden, hulp, lidmaatschap |
| `vast.gelijk` | lidmaatschap, voorpagina, hulp |
| `vast.verzonnen` | voet, hulp |

> 16+ · casino 18+ · alleen spelgeld

> Je kunt geen echt geld inzetten, winnen of opnemen.

> Je kans en je buit zijn voor iedereen gelijk, ook in het casino.

> De stad, de personen en de families zijn verzonnen.

## Knoppen die overal hetzelfde heten

| Situatie | Knop |
|---|---|
| Uitgelogd, naar registreren | Speel gratis |
| Ingelogd, naar het spel | Verder spelen |
| Naar de prijzen | Bekijk het lidmaatschap |
| Lid worden (alleen op Lidmaatschap en Pixelstad) | Word VIP · Word High roller |
| Verhaal | Speel seizoen 1 gratis |

Geen "Begin nu", "Start", "Probeer", "Registreer" of "Klik hier". Elke knop die naar registreren gaat, onthoudt waar hij
vandaan kwam (`/registreren?verder=/verhaal`), zodat de speler na registreren op de goede plek uitkomt.
