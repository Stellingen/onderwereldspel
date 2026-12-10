# Revamp december 2026: opdracht en spelregels

Dit is de opdracht van de eigenaar voor de grote herbouw, plus de afspraken voor iedereen die eraan werkt.
Lees dit eerst. De inventaris van de huidige code staat in `docs/revamp/inventaris/`, het ontwerp in `docs/revamp/ontwerp/`.

## Wat de eigenaar wil (samengevat uit zijn bericht van 10 december 2026)

Het spel staat sinds 5 december offline en moet terug online, maar dan als afgewerkt product in plaats van alpha/beta.
Het gaat om **het klikspel** (`/game`) en **het spel in de pixelstad** (`/stad`). De verhaalmodus (`/verhaal`, "De Bezorger")
blijft zoals hij is en moet blijven werken.

1. **Volledige revamp waar nodig**: uitvoering, layout, casinospellen, vormgeving. Nieuwe UI en UX. Uitstraling mag anders.
2. **Pixelstad heel anders opbouwen**: overzichtelijker en interactiever. Het is een pixelspel, 2,5D tot 3D, en je kunt
   wisselen naar first person (dat bestaat nu al). Wat er nu staat voelt als beta; het moet af zijn.
3. **Alles klaar voor de lancering**: elke misdaad, elke transactie, elke investering (die stijgt of daalt in prijs), bank,
   beleggen. Per spel en per misdaad: wat kan erbij, wat kan weg, wat moet anders. Geen fouten.
4. **Database mag gereset worden** als de nieuwe opzet dat nodig maakt.
5. **Karakter aanmaken veel beter** dan nu. **Kleding** moet er beter uitzien, met meer kleding en variaties, en met
   **bonussen en nadelen (perks en nerfs)** die afhangen van de outfit die je draagt.
6. **Minigames bij misdaden** moeten goed werken. Geen lag op telefoon of computer. Invoer moet direct reageren
   ("als ik op 1 moet klikken, moet dat ook direct werken").
7. **Elke minigame waarin je je personage ziet, toont het eigen gemaakte personage** van de speler.
8. **Speelbaar en pakkend**: je moet je niet snel vervelen, je moet door kunnen blijven spelen. Wachttijden realistischer.
9. **Lidmaatschap als menukaart**: gratis = small, VIP = medium, High roller = large. VIP heeft betere wachttijden, functies
   en boosts. High roller heeft alles van VIP en meer, en kost maar weinig extra (bijvoorbeeld 5 euro), zodat mensen liever
   meteen High roller nemen. VIP is dus bewust de "filler".
10. **Landingspagina**: alles een eigen tab met uitleg, zo overzichtelijk mogelijk, goede kleuren, iconen en banners.
11. **Teksten menselijk**: geen AI-tekst, geen spelfouten, geen gedachtestreepjes waar een mens ze niet zou zetten. Alle
    teksten op de website (veelgestelde vragen, contactpagina, enzovoort) worden besproken en nagelopen.
12. **Daarna live** op Railway, met de landingspagina.

Aanvulling van de eigenaar (zelfde dag):

13. **Stijl**: het blijft cartoon, maar met een realistischer tintje. De personages zoals nu, met meer detail. Ook de
    pixelstad moet er realistischer uitzien: details, schaduw, kleurgradatie. Niet zo realistisch als GTA.
14. **Verhoudingen kloppen**: personages mogen niet groter zijn dan auto's. Auto's, gebouwen en wegen realistischer.
15. **De stad is Rotterdam, Utrecht en Amsterdam in één**: drie herkenbare delen, en de stad mag groter en breder.
16. **De pixelstad is van VIP en High roller** en biedt meer functies dan het klikspel: dingen die je alleen daar kunt doen.
    High roller heeft daar meer gebouwen open en kan meer missies doen dan VIP.

### Aanvulling van de eigenaar (later op 10 december)

13. **Stijl**: het blijft cartoon, maar met een realistischere toets. De personages zoals nu, maar met meer detail.
    Voor de pixelstad hetzelfde: realistischere details, schaduw, kleurgebruik en afwerking. Uitdrukkelijk niet zo
    realistisch als GTA.
14. **Verhoudingen kloppen**: personages mogen niet groter zijn dan auto's. Auto's, gebouwen en wegen realistischer.
15. **De stad voelt als Rotterdam, Utrecht en Amsterdam in één**: drie herkenbare delen. De stad mag daarvoor groter en
    breder worden.
16. **De pixelstad is het grote spel voor VIP en High roller**: daar kun je veel meer doen dan in het klikspel.
    High roller heeft in de stad meer gebouwen vrijgespeeld en kan meer missies doen dan VIP. Dat zijn dingen die
    je alleen in de pixelstad kunt doen.

De eigenaar wil dat specialisten (agents) met elkaar overleggen tot iedereen het eens is over ontwerp en uitvoering, en
dat fouten worden opgelost tot er geen meer over zijn. Vragen aan de eigenaar komen pas aan het eind.

## Huidige techniek in het kort

- Node/Express (`server.js`), MySQL (`db.js`), beheer (`admin.js`). De server bewaart per speler één JSON-blok met de hele
  spelstand (`game_state.state`); de spelregels draaien in de browser.
- Klikspel: `public/game.html` laadt ±70 losse scripts na elkaar (`public/js/*.js`, `public/js/pages/*.js`) en 26 css-bestanden.
- Pixelstad: `public/stad.html` laadt alle klikspelcode plus `public/js/stad/stad-*.js` en three.js (`public/stad/vendor`).
- Verhaal: `public/verhaal.html` gebruikt dezelfde stad-engine plus `public/js/stad/verhaal-*.js`.
- Voorpagina: de server rendert `public/js/lp-views.js`; gedrag in `lp-home.js`, `lp-auth.js`, stijl in `css/lp*.css`.
- Uitgebreide beschrijving van alles wat er nu is: `README.md` (1700 regels).

## Afspraken voor iedereen die meewerkt

- Werk in `/home/claude/onderwereldspel`, op de branch `werk/revamp`. **Niet pushen, niet naar `main`, niets op Railway.**
- **Nooit inloggen, registreren of testen op de live site** (mob.lunxa.com). Testen kan alleen lokaal:
  de lokale server draait op `http://127.0.0.1:3100` (gestart met `scripts/dev-local.sh`, eigen MariaDB).
  Laat die server draaien: geen `kill`, `pkill` of `mysqladmin shutdown`. Lokaal mag je testaccounts aanmaken via de API.
- Druk nooit wachtwoorden, tokens of de inhoud van `/tmp/claude-0/ow-dev/env` af.
- Playwright en Chromium staan klaar (`require('playwright')`, geen installatie nodig). Externe hosts zijn geblokkeerd
  (ook Google Fonts): reken daar niet op.
- De machine heeft 2 kernen: draai geen zware dingen tegelijk en geen eindeloze lussen.
- Geen minificatie of obfuscatie van code. Bundelen (bestanden achter elkaar zetten) mag.
- Schrijf code en commentaar zoals de rest van de repo: Nederlands commentaar, geen overbodige uitleg.
- Teksten voor spelers: gewoon Nederlands zoals een mens het schrijft. Geen gedachtestreepjes (—), geen opsommingen van
  drie bijvoeglijke naamwoorden, geen reclametaal, geen Engelse leenwoorden waar een Nederlands woord gewoon is.
- De verhaalmodus (`/verhaal`) mag niet stukgaan door wijzigingen in gedeelde bestanden.
