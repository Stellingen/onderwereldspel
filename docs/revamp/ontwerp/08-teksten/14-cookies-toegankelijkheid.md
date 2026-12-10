# 08-teksten / 14: Cookies `/cookies` en Toegankelijkheid `/toegankelijkheid`

## Cookies en opslag

De tabel wordt gegenereerd uit één lijst in `site/opslag.js`. Een test faalt als het spel of de site een sleutel in een
cookie of in `localStorage` gebruikt die niet in die lijst staat. Namen volgen ontwerp 02 (techniek) en de privacy-advies.
Bij uitloggen gaan `ow_klad` en `ow_lpname` weg (gedeelde computer).

> titel: Cookies en opslag · Onderwereld
> beschrijving: We volgen je niet. Dit is de opslag in je browser die het spel nodig heeft om te werken.

> **Cookies en opslag**
> Onderwereld gebruikt geen cookies om je te volgen en laat geen advertenties zien. We gebruiken alleen opslag in je browser die nodig is om het spel te laten werken. Daarvoor hoeven we je geen toestemming te vragen.
>
> | Naam | Wat het doet | Hoe lang |
> |---|---|---|
> | `__Host-ow` | Houdt je ingelogd | Tot je uitlogt, of 180 dagen nadat je voor het laatst inlogde |
> | `ow_in` | Laat de site zien dat je bent ingelogd, zodat de knop Verder spelen verschijnt | Zolang je bent ingelogd |
> | `ow_lft` | Onthoudt dat je te jong was om een account te maken | 24 uur |
> | `ow_apparaat` | Een willekeurig nummer voor dit apparaat, zodat je op één apparaat tegelijk speelt | Tot je je browser leegmaakt |
> | `ow_lpname` | Onthoudt je naam voor het inlogvenster | Tot je uitlogt |
> | `ow_klad` | Een kopie van je laatste spelstand, voor als de verbinding even wegvalt | Tot je uitlogt |
> | `ow_instellingen` | Je instellingen, zoals geluid en beeldkwaliteit | Tot je je browser leegmaakt |
> | `mg_corr` | De afstelling van de minigames op jouw apparaat | Tot je je browser leegmaakt |
> | `ow_pwa_hide` | Onthoudt dat je de melding over het beginscherm hebt weggeklikt | Tot je je browser leegmaakt |
>
> We tellen bezoeken per pagina zonder cookie en zonder je IP-adres op te slaan. Lettertypes en beelden komen van onze eigen server. We gebruiken geen diensten van andere bedrijven die je kunnen volgen.
> Meer over je gegevens staat in de [privacyverklaring](/privacy).

## Toegankelijkheid

Ontwerp 03 §8 eist WCAG 2.2 AA voor spel en site, met een verklaring op deze pagina. De datum en de uitkomst van de toets
vult de bouwer in na de laatste controle.

> titel: Toegankelijkheid · Onderwereld
> beschrijving: Hoe we Onderwereld bruikbaar maken voor iedereen, wat nog niet goed werkt en hoe je ons laat weten wat beter kan.

> **Toegankelijkheid**
> We willen dat iedereen Onderwereld kan spelen, ook met een schermlezer, alleen het toetsenbord of grote letters. We bouwen de site en het klikspel volgens de richtlijnen voor toegankelijke websites (WCAG 2.2, niveau AA).
> **Wat je kunt instellen.** In het spel kun je de letters groter zetten, beweging beperken en meer tijd nemen voor de minigames. Elke minigame kun je ook overslaan.
> **Wat nog niet goed werkt.** {toegankelijk_bekend}
> **Laatst getoetst.** {toegankelijk_datum}
> Loop je ergens tegenaan, [laat het ons weten](/contact?onderwerp=fout). We antwoorden binnen {reactietijd}.

`{toegankelijk_bekend}` is een lijst die de bouwer bijhoudt, bijvoorbeeld "De Pixelstad is met alleen een schermlezer niet
te spelen." Is er niets bekend, dan staat er "We weten op dit moment van geen problemen."
