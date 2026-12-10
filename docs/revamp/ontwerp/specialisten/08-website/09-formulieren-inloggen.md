# 08-website / 09 Registreren, inloggen en wachtwoord herstellen

Gelezen: BRIEF, 00-koers, inventaris 08 (§2.6, §2.7, §3.2, §5), `public/js/lp-auth.js`, `server.js:22-77`, 02-techniek v2
(§8.1-8.4, §7.1, schema `accounts`/`sessies`/`email_tokens`), 02-techniek/03-beveiliging, 03-ui/07 (T-16, T-43), 03-ui/09
(§3.1, §3.6), 07-casino/07 (§3.2), concept 08-website-teksten §4.13. Niet op de live site getest; lokaal niets geregistreerd.

## 1. Beste praktijk, toegespitst op dit spel
1. **Weinig vragen, niets dubbel**: geen tweede wachtwoordveld, e-mail alleen als de speler er iets aan heeft, `autocomplete`
   op elk veld, aparte `name`/`id` voor registreren en inloggen voor wachtwoordbeheerders, geen regels die een gegenereerd
   wachtwoord weigeren [1]. Eerst spelen, de rest later vragen met een reden die de speler snapt [14].
2. **Wachtwoorden** (NIST 800-63B-4): geen eisen aan tekensoorten, wel een lijst met veelgebruikte wachtwoorden met uitleg,
   minstens 64 tekens en spaties toestaan, plakken en beheerders toestaan, tonen-knop, geen hint of geheime vraag, geen
   verplicht wisselen, mislukte pogingen remmen [2]. Plus `/.well-known/change-password` (302) voor Chrome en Safari [15].
3. **Inloggen zonder puzzel** (WCAG 3.3.8): niets overtypen of onthouden wat een beheerder niet invult; een code is één veld
   waarin plakken werkt; tekst-captcha's en rekensommen vallen af [3].
4. **Herstel** (OWASP): zelfde antwoord en tijd of het account bestaat of niet; token lang, eenmalig, kort geldig, gehasht;
   `no-referrer`; geen accountblokkade; daarna alle sessies weg, bericht naar het bekende adres, niet automatisch inloggen.
   Zelf bewaarde herstelcodes zijn een erkende route [4], zoals bij GitHub (kopiëren, downloaden, eenmalig, nieuwe set maakt
   de oude ongeldig) [5].
5. **Fouten** bij het veld, pas als het veld af is, precies en vriendelijk, extra hulp na herhaalde fouten [6]; bij een
   mislukte login niet zeggen welk deel fout is, wachtwoordveld leeg, tonen-knop vóór verzenden terug op verborgen [7].
   Directe naamcontrole 300-500 ms na de laatste toets, oude antwoorden negeren, netwerkfout apart van "bezet" [8].
6. **Leeftijd neutraal**: geboortedatum in plaats van "ik ben ouder dan"-vinkje, niets vooringevuld, niet bij het veld
   verraden welke leeftijd genoeg is, geen tweede poging via de terugknop [9]; tekstvelden met `inputmode="numeric"`, geen
   kalender [10].
7. **Bots zonder puzzel**: honingpot en minimale invultijd vangen domme bots [11]; een rekenklus (proof-of-work) van de eigen
   server werkt zonder derde partij en cookies [12]; Turnstile laadt script van Cloudflare [13] en botst met onze CSP.

## 2. Toets

| Plek | Oordeel |
|---|---|
| `lp-auth.js`: `<dialog>` met `showModal`, Escape, focus terug (`:28,56,145`); terugknop sluit (`:137,151`); labels, `autocomplete` per modus (`:39-44,88`); fout bij het veld met `aria-invalid`, focus naar eerste fout (`:68-81,104`); bezet met voorbeeld (`:115`); één 401-melding (`:116`); 700 ms voor de wachtwoordbeheerder (`:125`); live naam op het politiebord (`:60`) | **Goed**, houden |
| `:12,122` token in `localStorage` | **Fout** (techniek §8.1) |
| `:44,77`, `server.js:33` minimaal 6 tekens, geen lijst met zwakke wachtwoorden | **Fout** |
| `:45`, `server.js:54` vinkje "16 jaar of ouder": niet neutraal, geen 18+ voor casino | **Fout** (07-casino §2.3) |
| `:60,79` "Goede naam." zegt niets over bezet; `:117` "over een minuut" bij tien minuten blok (`server.js:40`) | Misleidt |
| `:49-50` geen herstel, "maak een nieuw account" | Onhoudbaar met betalende leden |
| `:59` Toon wisselt tekst én `aria-pressed`, veld blijft zichtbaar na verzenden; één gedeeld `#authForm` | Zwak [1][7] |
| `:119`, `server.js:74,89` verbannen speler krijgt registratieformulier en "Maak een nieuw profiel aan" | **Fout**: nodigt uit tot omzeilen |
| `server.js:68` "Ongeldige invoer" bij een naam met spatie; `:39-42` rem op eerste `X-Forwarded-For`, telt geslaagde mee | Zwak / **fout** (techniek §8.4) |
| Geen link naar voorwaarden en privacy (inv. 08 §2.6) | Ontbreekt |
| 08-teksten §4.13: e-mailveld én twee vinkjes; casino "Ja, ik ben 18"; herstellink "een uur" tegen techniek "30 minuten" | Te veel velden; botst met 07-casino §3.2; kies 30 min |
| Techniek §8.1 CSRF eist JSON + `X-OW`, 08-teksten wil formulieren zonder script | **Botst**, zie §3.7 |
| Techniek §8.4 registreren 5 per uur per IP; schema `leeftijd_ok_op`/`volwassen_ok_op` | Te krap achter mobiele CGNAT (§3.6); wordt `geboren` (§3.4) |

## 3. Aanbevelingen
### 3.1 Tijdbudget: binnen een minuut in het spel
Formulier 15-25 s (vier velden, beheerder vult het wachtwoord) · server ≤ 400 ms (scrypt ±180 ms) · `/game` in 6 verzoeken
· "Wie ben jij?" met voorbeeld 1 al gekozen (03-ui/09 §3.1). Meten zonder tracking: `site_trechter(dag, stap, n)` met `open`,
`naam_ok`, `verstuurd`, `gelukt`, `te_jong`, `eerste_klus`; doel mediaan open→eerste klus ≤ 90 s, afhaken open→gelukt ≤ 35%.
### 3.2 Registreren, scherm voor scherm
**R1 Formulier** (venster op elke pagina, of `/registreren` als gewone pagina). Kop "Begin je carrière", kicker
"Gratis · Alleen spelgeld", twee regels: "Je start als {rang_eerste} met {startgeld} spelgeld" en "Je voortgang wordt
bewaard, op elk apparaat". Velden in deze volgorde, `form id="regForm"`, namen `reg_naam`, `reg_ww`, `reg_maand`, `reg_jaar`:

| Veld | Label en hulptekst | HTML |
|---|---|---|
| Naam | **Gebruikersnaam** · "{naam_min} tot {naam_max} tekens: letters, cijfers of _. Iedereen ziet deze naam." Knop ernaast: "Verzin er een" | `autocomplete="username"`, `autocapitalize="none"`, `spellcheck="false"`, `maxlength=20` |
| Wachtwoord | **Wachtwoord** · "Minstens {ww_min} tekens. Een zin van een paar woorden werkt prima." Knop "Toon" | `type=password`, `autocomplete="new-password"`, `minlength=10 maxlength=64`, plakken vrij |
| Geboren | `fieldset`, legend **Wanneer ben je geboren?** · "We gebruiken dit alleen om te bepalen wat je mag spelen. Je kunt het later niet zelf veranderen." | Maand: `<select autocomplete="bday-month">` met "Kies een maand" + januari…december; Jaar: `inputmode="numeric" maxlength=4 autocomplete="bday-year"`, leeg |
| Knop | **Account aanmaken** | Tijdens verzenden draaier ín de knop, tekst blijft |

Onder de knop: "Door een account te maken ga je akkoord met de [voorwaarden](/voorwaarden). In de
[privacyverklaring](/privacy) lees je wat we bewaren." · "Wachtwoord ooit kwijt? Dat los je op met een herstelcode of een
e-mailadres, die je in het spel toevoegt." · "Al een account? [Inloggen]". Geen vinkjes (jurist toetst of de zin volstaat
voor een gratis account; bij betalen komt het vinkje wel, 07-betalingen).

**Naamcontrole**: vanaf 3 geldige tekens, 400 ms na de laatste toets `GET /api/naam-vrij?n=` (rem 30 per minuut per IP),
antwoord `{vrij, reden: 'bezet'|'verboden'|'vorm', voorstel: [3 namen]}`, `aria-busy` tijdens de vraag, antwoord in de
hint (`aria-live="polite"` op de hint, niet op het veld). Drie voorstellen als knoppen:
`{naam}{2 cijfers}` en twee van `{naam}_020/_010/_030` (netnummers van de drie stadsdelen). Namen zijn openbaar (ranglijst),
dus de controle lekt niets. Verboden (na kleine letters en `0→o 1→i 3→e 4→a 5→s`): `beheer`, `admin`, `moderator`,
`onderwereld`, `systeem`, `hulp`, namen van personages, korte scheldwoordenlijst. "Verzin er een" maakt
`{bijvoeglijk}{voornaam}{2 cijfers}` ("StilleSjaak27") en controleert hem meteen.

**Server** `POST /api/registreer`: volgorde vorm → bot-lagen (§3.6) → geboren (§3.4) → naam vrij (unieke index, 409 bij
race) → wachtwoord (§3.3) → account, spelstand, sessiecookie, `201 {naam, naar: '/game'}`. Fouten altijd als
`{veld, code, tekst}`; de browser zet `tekst` bij `veld` en zet focus daar.

**R2 Gelukt**: bord "Toegang", knop "Welkom in de onderwereld", na 700 ms naar `/game` (veld eerst terug op `password`).
**R3 Te jong**: in plaats van het formulier "**Nog even geduld.** Onderwereld is voor spelers vanaf 16 jaar. Je kunt nog
geen account maken. Klopt dit niet? [Neem contact op](/contact)." [Terug naar de voorpagina]. Niets in de database; een
ondertekende `HttpOnly`-cookie `ow_lft` (24 uur) geeft bij een nieuwe poging dezelfde uitkomst [9]; op de cookiepagina.
**R4 Later in het spel**, kaart "Bewaar je toegang" op Start na de eerste rang of na 15 minuten spelen (wat eerst komt),
niet tijdens een minigame, hooguit één keer per dag, weg na drie keer "Niet nu": "Vergeet je ooit je wachtwoord, dan kom
je hiermee weer binnen." Knoppen [Herstelcode maken] [E-mailadres toevoegen] [Niet nu]. Altijd te vinden in Jij › Account › Toegang.

**Herstelcode maken** (vraagt het huidige wachtwoord): 16 tekens in 4 groepen uit `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`
(80 bits), bijvoorbeeld `K7QM-2WXA-PH9D-TR4N`. Opslaan als `HMAC-SHA256(OW_GEHEIM, code)` in `accounts.herstel_hash`.
Scherm: "**Je herstelcode**. Bewaar deze code op een veilige plek, bijvoorbeeld in je wachtwoordbeheerder. Met de code en
je gebruikersnaam kies je een nieuw wachtwoord. Wij kunnen hem niet terugzien." [Kopieer] [Download als bestand]
[Klaar, ik heb hem bewaard]. Een nieuwe code maakt de oude ongeldig.
**E-mailadres toevoegen**: veld `type=email autocomplete="email"`, wachtwoord ter bevestiging, mail met link (24 uur);
pas na klikken (`email_ok_op`) telt het adres voor herstel. Verplicht vóór betalen (techniek §6.6).
### 3.3 Wachtwoordregels
Lengte {ww_min}=10 tot 64 (techniek §8.2; NIST vraagt 15 zonder tweede factor, meer dan 10 jaagt mensen weg zonder
wachtwoordbeheerder; met de rem van §3.6 is 10 plus de lijst genoeg). Unicode met NFKC, spaties tellen mee, nooit afkappen.
Weigeren: korter dan 10, gelijk aan of met daarin de naam, `onderwereld`, op de lijst van 10.000. Geen sterktemeter; wel een
teller in de hint tot 10 ("Nog 3 tekens"), daarna "Lang genoeg". De lijstcontrole doet de server bij verzenden.
**Tonen-knop**: tekst "Toon" / "Verberg", geen `aria-pressed`, `aria-controls`; een verborgen statusregel zegt "Je
wachtwoord is zichtbaar" of "verborgen". Caps Lock-waarschuwing via `getModifierState('CapsLock')`: "Caps Lock staat aan."
### 3.4 Leeftijd
`accounts.geboren DATE NOT NULL` (dag = 1) plus `geboren_op DATETIME(3)`; `leeftijd_ok_op` en `volwassen_ok_op` vervallen.
Leeftijd telt pas vanaf de eerste dag van de maand ná je geboortemaand (streng, één regel):
```js
const jarigVanaf = (j, m, n) => new Date(Date.UTC(j + n, m, 1));        // m = 1..12, dus maand erna
const mag = (acc, n, nu) => nu >= jarigVanaf(acc.jaar, acc.maand, n);    // n = 16 spel, 18 casino en betalen
```
Jaar buiten `[1900, dit jaar]` of ouder dan 100: fout bij het veld. Wijzigen alleen via hulp (beheerlog). 16 en 17: casino
niet in het menu, `/api/casino/*` en `/api/lid/koop` geven 403; de dag dat `mag(…,18)` waar wordt, verschijnt het
casino met het eerste-bezoekscherm van 07-casino §3.5 B. Het "Ja, ik ben 18"-venster uit 08-teksten §4.13 vervalt.
### 3.5 Inloggen, scherm voor scherm
**L1** kop "Welkom terug", `form id="logForm"`, `log_naam` (`autocomplete="username"`), `log_ww` (`current-password`, Toon),
knop **Inloggen**, daaronder "[Wachtwoord vergeten?]" · "[Gebruikersnaam vergeten?]" · "Nog geen account? [Maak er gratis een]".
Geen vinkje "ingelogd blijven": je blijft ingelogd (§3.8). **L2** gelukt: "Welkom terug", naar `terug` (alleen paden die
beginnen met `/game`, `/stad`, `/account`) of `/game`. **L3** fout: gewone 401-tekst, wachtwoordveld leeg, focus erop;
na de derde fout op rij verschijnt onder het veld een blok met de link "Wachtwoord vergeten?" en de Caps Lock-tip.
**L4** te veel pogingen: knop uit met aftellen in minuten uit `wacht`. **L5** verbannen: alleen na een juist wachtwoord
(nu al zo, `server.js:72-74`, houden); geen registratieformulier tonen.
### 3.6 Bots en rem, zonder puzzel
| Laag | Regel | Speler merkt |
|---|---|---|
| Rem | registreren 10 per uur per IP (/64 bij IPv6) én 200 per uur voor de hele site; boven de tweede grens gaat laag 4 aan | niets, behalve 429 met echte minuten |
| Formulierkaart | `GET /api/registreer/start` (bij openen venster, telt ook `open`) geeft `t = HMAC(tijd, ip-hash)`; weigeren als < 3 s of > 24 u oud | niets |
| Honingpot | veld `reg_url` in een wrapper met `hidden`-klasse buiten beeld, `aria-hidden="true"`, `tabindex=-1`, `autocomplete="off"`; gevuld = 400 + signaal | niets |
| Rekenklus (schakelaar `REG_POW`) | ALTCHA-achtig: server geeft `{zout, moeilijkheid, handtekening}`, browser zoekt in stukjes van 50 ms een getal (±0,5 s op een middelmatige telefoon), server controleert; uit bij de lancering, automatisch aan als laag 1 overloopt | hooguit 1 s langer op de knop |
| Achteraf | naam lijkt op een reeks (`abc123`, `abc124`, …) uit één IP-hash: `verdacht=1`, beheer kijkt | niets |

Geen Turnstile of reCAPTCHA (externe scripts, CSP, privacy). CSP heeft `worker-src 'none'`: de rekenklus draait daarom in
stukjes op de hoofdthread, of de site krijgt `worker-src 'self'` (keuze 02-techniek).
### 3.7 Zonder script en CSRF
`/registreren` en `/inloggen` posten als gewoon formulier (`application/x-www-form-urlencoded`). Uitzondering in `mw/csrf.js`
voor precies `POST /registreren` en `POST /inloggen`: `Sec-Fetch-Site: same-origin` of `Origin = SITE_URL` blijft verplicht
(dat dekt ook login-CSRF), het type en `X-OW` niet. Bij een fout rendert de server dezelfde pagina met de fout bij het veld
en de ingevulde naam (nooit het wachtwoord). Zonder script geen naamcontrole en geen rekenklus; laag 1-3 werken wel.
### 3.8 Ingelogd blijven en uitloggen
Cookie `__Host-ow` uit techniek §8.1, met één toevoeging: is de sessie ouder dan 7 dagen en wordt ze gebruikt, dan geeft de
server een nieuwe sessie (nieuwe cookie) en trekt de oude na 60 s in; maximaal 180 dagen na het laatste echte inloggen.
Zo logt een dagelijkse speler nooit opnieuw in en is een gestolen cookie na 7 dagen stil toch dood. Jij › Account › **Waar je bent ingelogd**: per sessie "Chrome op Android", "Laatst actief vandaag 14:05", "Dit apparaat";
per rij [Uitloggen] en onderaan [Overal uitloggen behalve hier]. Wachtwoord wijzigen (`/account/wachtwoord`, huidig + nieuw)
met vinkje "Log ook uit op je andere apparaten" standaard aan. `GET /.well-known/change-password` → 302 naar
`/account/wachtwoord` (niet ingelogd: eerst inloggen met `terug`).
### 3.9 Herstellen, scherm voor scherm
**H1** `/wachtwoord-vergeten`, kop "Wachtwoord vergeten", twee blokken onder elkaar:
- **Met je e-mailadres**: veld "Je gebruikersnaam of e-mailadres", knop [Stuur de link]. → **H2** altijd: "Als er een
  bevestigd e-mailadres bij deze gegevens hoort, staat er nu een link in je mailbox. Hij werkt 30 minuten. Niets
  ontvangen? Kijk in je spammap of probeer de herstelcode." Server: altijd 202 na dezelfde tijd (mail in een wachtrij).
- **Met je herstelcode**: "Gebruikersnaam" (`autocomplete="username"`), "Herstelcode" (één veld, plakken vrij, streepjes,
  spaties en kleine letters mogen), "Nieuw wachtwoord" (`new-password`, Toon), knop [Wachtwoord opslaan]. Klopt het: alle
  sessies weg, code ongeldig, **H5** "Je wachtwoord is veranderd. Hier is je nieuwe herstelcode; de oude werkt niet meer."
  met [Kopieer] [Download] en daarna [Inloggen] met de naam al ingevuld. Mail naar het bevestigde adres als dat er is.
- Onderaan: "Geen e-mailadres en geen herstelcode? Dan kunnen we niet controleren dat het account van jou is. Ben je lid,
  [neem contact op](/contact): we vinden je terug via je betaling."
**H3** `/wachtwoord-herstellen?t=…` (`Referrer-Policy: no-referrer`, `no-store`): kop "Kies een nieuw wachtwoord", de naam als
alleen-lezen veld met `autocomplete="username"` (zodat de beheerder het nieuwe wachtwoord bij de goede naam bewaart), één
veld "Nieuw wachtwoord" met Toon (geen tweede veld: tonen voorkomt tikfouten). → **H4** "Je wachtwoord is veranderd. Je
bent op al je apparaten uitgelogd." [Inloggen]. Niet automatisch inloggen [4].
**Gebruikersnaam vergeten**: e-mailadres invullen, zelfde vaste melding, mail met de naam erin.
Token: 32 bytes, sha256 in `email_tokens`, eenmalig, 30 minuten, nieuwe aanvraag maakt oude ongeldig. Rem: per IP 5 per uur,
per account 3 per uur, herstelcode per naam+IP 5 per 15 minuten.
### 3.10 Wie halverwege afhaakt
- **Venster dicht vóór verzenden**: niets naar de server; de naam (nooit wachtwoord of geboortedatum) in `sessionStorage`,
  bij opnieuw openen ingevuld. Na een fout weggegaan: zelfde. **Maker niet af**: het account heeft voorbeeld 1; de volgende
  start opent "Wie ben jij?" één keer opnieuw (`S.maker_klaar`). **Nooit een klus gedaan**: na 90 dagen zonder inloggen
  verwijderd, naam weer vrij. **Gespeeld en weg**: na 24 maanden zonder inloggen en zonder lidmaatschap verwijderd, met een
  mail 30 dagen vooraf als er een adres is. Beide termijnen in de privacyverklaring. **Te jong**: niets bewaard behalve
  `ow_lft` en een teller.
### 3.11 Alle meldingen (server stuurt `{veld, code, tekst}`; één bron `gedeeld/teksten-toegang.js`)
| Veld | Code: tekst |
|---|---|
| naam | `naam_leeg`: Vul een gebruikersnaam in. · `naam_kort`: Te kort: minstens 3 tekens. · `naam_lang`: Te lang: hooguit 20 tekens. · `naam_teken`: Alleen letters, cijfers en _ mogen. Spaties ook niet. · `naam_verboden`: Deze naam kun je niet kiezen. Probeer een andere. |
| naam | `naam_bezet`: Deze naam is al van iemand anders. Kies een van deze, of verzin zelf iets: [3 knoppen] · hint `naam_vrij`: Deze naam is nog vrij. · hint `naam_check_fout`: We konden niet controleren of de naam vrij is. Dat doen we zo meteen alsnog. |
| ww | `ww_leeg`: Vul een wachtwoord in. · `ww_kort`: Je wachtwoord moet minstens 10 tekens hebben. Nog {n} te gaan. · `ww_lang`: Je wachtwoord mag hooguit 64 tekens hebben. · `ww_naam`: Je wachtwoord mag je gebruikersnaam niet bevatten. |
| ww | `ww_zwak`: Dit wachtwoord gebruiken heel veel mensen, dus het is makkelijk te raden. Kies een ander, bijvoorbeeld een zin van drie of vier woorden. |
| geboren | `maand_leeg`: Kies je geboortemaand. · `jaar_leeg`: Vul je geboortejaar in. · `jaar_vorm`: Vul het jaar in met vier cijfers. · `jaar_vreemd`: Controleer het jaar. Dit kan niet kloppen. |
| inloggen | `inlog_fout`: Deze combinatie van naam en wachtwoord kennen we niet. Let op hoofdletters. · `verbannen`: Dit account is gesloten. Reden: {reden}. Denk je dat dit niet klopt? [Neem contact op](/contact). |
| herstel | `code_fout`: Deze combinatie van naam en herstelcode kennen we niet. Controleer de code; streepjes en spaties maken niet uit. · `link_oud`: Deze link is verlopen of al gebruikt. [Vraag een nieuwe aan](/wachtwoord-vergeten). · `email_vorm`: Dit lijkt geen e-mailadres. Controleer of je het goed hebt getypt. |
| algemeen | `rem`: Je hebt het te vaak geprobeerd. Over {n} minuten kun je het opnieuw proberen. · `bot`: We konden je account niet aanmaken. Laad de pagina opnieuw en probeer het nog eens. · `geen_verbinding`: We krijgen geen verbinding met de server. Kijk of je internet het doet en probeer het opnieuw. · `onderhoud`: Het spel is even niet bereikbaar. Probeer het over een paar minuten opnieuw. |

Fouten krijgen een verborgen voorvoegsel "Fout:" en een icoon; algemene fouten staan boven de knop in `role="alert"`.

## 4. E-mail: verplicht, keuze in het formulier, of later
| | Verplicht bij registreren | Optioneel veld in het formulier (08-teksten) | **Niet in het formulier; herstelcode of e-mail later (advies)** |
|---|---|---|---|
| Velden | 5 | 5 (één leeg te laten) | 4 |
| Herstel | voor iedereen | alleen wie invult | wie code of adres toevoegt; leden altijd (e-mail verplicht bij betalen) |
| Afhaken | hoogst; mail moet werken vóór je speelt | middel; lege velden voelen verplicht | laagst; vraag komt als de speler het spel kent [14] |
| AVG / minderjarigen | e-mail van elke 16-jarige | minder | minst; alleen wie zelf kiest |
| Nepadressen | veel (`a@a.nl`), dus toch bevestigen | idem | weinig; alleen bevestigde adressen tellen |
| Bouw | mailprovider bij de lancering verplicht | idem | herstelcode werkt zonder mailprovider |
| Nadeel | | | wie niets toevoegt en vergeet, is zijn account kwijt (eerlijk gemeld onder de knop) |

## 5. Wat eruit kan en wat moet blijven
**Eruit**: `ow_token`/`ow_lpname` in `localStorage`, vinkje 16+, e-mailveld en voorwaardenvinkje in het formulier, "Goede
naam.", "over een minuut", het ene gedeelde formulier, `aria-pressed` op Toon, uitnodiging tot nieuw account na ban,
"Ongeldige invoer", casinoknop "Ja, ik ben 18", tweede wachtwoordveld bij herstel.
**Blijven**: het `<dialog>` met politiebord en live naam, terugknop sluit, fouten bij het veld, 700 ms wachten, 409 met
voorstel, één 401-tekst, focus op de kop op telefoons (`:96-97`, voorkomt dat het toetsenbord het venster bedekt).

## 6. Tests
**Server** (`node:test`, eigen testdatabase, rem via `REM_SCHAAL=100` alleen in tests; nooit de live site): naamregels en
verboden namen met cijferwissels; twee gelijktijdige registraties met dezelfde naam geven één 201 en één 409; wachtwoord van
9/10/64/65 tekens, met naam, op de lijst, met spaties, NFKC; `jarigVanaf` voor januari, december, 16 deze maand (nee) en
vorige maand (ja); te jong maakt geen rij en zet `ow_lft`; honingpot, kaart < 3 s en > 24 u, rekenklus met valse
handtekening; rem met vervalste `X-Forwarded-For`; herstel geeft hetzelfde antwoord in dezelfde tijd (±30 ms over 50
pogingen) voor bestaand, onbestaand en zonder adres; token eenmalig en na 30 min dood, nieuwe aanvraag maakt oude dood;
herstelcode eenmalig, genormaliseerd, levert een nieuwe; na herstel of wachtwoordwijziging geen oude sessie meer geldig;
verbannen alleen na juist wachtwoord; `terug=//evil.nl` wordt `/game`; `/.well-known/change-password` geeft 302; cookie met
`HttpOnly; Secure; SameSite=Lax; Path=/`; formulier-POST zonder `Origin` en `Sec-Fetch-Site` geweigerd.
**Browser** (Playwright, één browser, hooguit 5 accounts per run): registreren tot `/game` met alleen het toetsenbord;
`ariaSnapshot` van beide formulieren; plakken in wachtwoord en herstelcode werkt; Toon wisselt type en statustekst en
verzenden zet het terug; "pi", "pie", "piet" snel achter elkaar toont alleen het antwoord voor "piet"; netwerk weg geeft
`naam_check_fout`; focus naar de eerste fout; sluiten en heropenen houdt de naam; 320 px zonder zijwaarts scrollen;
`/registreren` zonder JavaScript werkt.
**Met de hand**: NVDA + Chrome en VoiceOver + iPhone door R1-R4, L1-L5, H1-H5; Chrome, iCloud-sleutelhanger, Bitwarden en
1Password bewaren en vullen bij registreren, inloggen en herstellen, onder de goede naam; grootste tekst; contrastthema.

## 7. Vijf beslispunten
1. **Geen e-mail in het formulier; herstelcode of e-mail later, e-mail verplicht bij betalen.** Advies: ja. Risico als niet:
   een vijfde veld en een mailprovider als voorwaarde voor de lancering; bij "verplicht" meer afhakers en nepadressen.
2. **Geboortemaand en -jaar in plaats van vinkjes, leeftijd vanaf de maand erna, niet zelf te wijzigen.** Advies: ja
   (07-casino §3.2). Risico als niet: het casino staat open voor wie op een knop drukt, en we hebben het niet neutraal gevraagd.
3. **Bots zonder puzzel: rem, formulierkaart, honingpot, rekenklus achter een schakelaar.** Advies: ja, geen externe
   captcha. Risico als niet: een captcha breekt WCAG 3.3.8 en de CSP; zonder lagen vult één script de namenlijst.
4. **Stille verlenging van de sessie (nieuwe cookie na 7 dagen gebruik, hooguit 180 dagen) plus "Waar je bent ingelogd".**
   Advies: ja. Risico als niet: dagelijkse spelers worden elke 30 dagen uitgelogd; een kwijte telefoon blijft ingelogd.
5. **CSRF-uitzondering voor de twee formulieren zonder script, met verplichte `Origin`/`Sec-Fetch-Site`.** Advies: ja.
   Risico als niet: `/registreren` zonder script werkt niet, of iemand haalt de JSON-eis voor alle routes weg.

## Bronnen
[1] web.dev, *Sign-up form best practices*: https://web.dev/articles/sign-up-form-best-practices · [2] NIST SP 800-63B-4, *Authenticators* en *Passwords*: https://pages.nist.gov/800-63-4/sp800-63b/authenticators , https://pages.nist.gov/800-63-4/sp800-63b/passwords
[3] W3C, *Understanding SC 3.3.8*: https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html · [4] OWASP, *Forgot Password Cheat Sheet*: https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html
[5] GitHub Docs, *Configuring 2FA recovery methods*: https://docs.github.com/en/authentication/securing-your-account-with-two-factor-authentication-2fa/configuring-two-factor-authentication-recovery-methods · [6] NN/g, *10 Design Guidelines for Reporting Errors in Forms*: https://www.nngroup.com/articles/errors-forms-design-guidelines/
[7] GOV.UK Design System, *Password input*: https://design-system.service.gov.uk/components/password-input · [8] DEV, *Why the async username check is the worst part of most signup forms*: https://dev.to/137foundry/why-the-async-username-check-is-the-worst-part-of-most-signup-forms-3294
[9] FTC, *Complying with COPPA: FAQ* (D.7, H.3): https://ftc.gov/tips-advice/business-center/guidance/complying-coppa-frequently-asked-questions · [10] GOV.UK Design System, *Dates*: https://design-system.service.gov.uk/patterns/dates
[11] WorkOS, *Stop bots with honeypots*: https://workos.com/blog/stop-bots-with-honeypots · [12] ALTCHA, *Get started*: https://altcha.org/docs/ · [13] Cloudflare, *Turnstile is free for everyone*: https://blog.cloudflare.com/turnstile-ga/
[14] Enclave Games, *Do Not Ask Players to Register Before They Understand the Game*: https://enclavegames.com/p/ask-players-register.html · [15] web.dev, *Well-known URL for changing passwords*: https://web.dev/change-password-url/
