# 05 Privacy volgens de AVG

Specialist privacy (vakgebied website). Basis: inventaris 08 §1.3, §3.2.7-8; ontwerp 08 §1, §4.13-4.19, §8.11-12; ontwerp
02-techniek §7.5, §7.6, §8.1-8.8, §9; `02-techniek-schema.sql`; advies 02/07 betalingen; code in `public/`.
**Ik ben geen advocaat.** Dit zet feiten, keuzes en bronnen op een rij. De eigenaar beslist, een jurist kijkt het na
voordat privacyverklaring en voorwaarden live gaan.

## 1. Wat de beste praktijk is, toegespitst op Onderwereld

1. **Minder vragen is minder risico.** Een account met alleen naam en wachtwoord is goed verdedigbaar. Wachtwoordherstel
   kan zonder e-mail met een eenmalige **herstelcode** die de speler bij het registreren bewaart (NIST noemt "saved
   recovery codes" als volwaardige herstelmethode, en eist na elk herstel een melding aan de speler). E-mail alleen
   verplicht bij betalen: bevestiging, bewijs en herroeping moeten op een duurzame drager.
2. **De grondslag is meestal de overeenkomst, niet toestemming.** Account, spelstand, lidmaatschap: art. 6 lid 1 sub b.
   Valsspelen opsporen, inlogrem, beheerlog: gerechtvaardigd belang (sub f). Betalingen bewaren: wettelijke plicht (sub c,
   7 jaar, Belastingdienst). Toestemming (sub a) alleen voor "mail me als lid worden kan". Daardoor speelt de leeftijd van
   16 uit art. 8 AVG en art. 5 UAVG alleen bij die ene toestemming; voor de rest is het een vraag van contractenrecht.
3. **IP-adressen zijn persoonsgegevens** (HvJ EU, Breyer) en een gehasht IP-adres blijft dat ook (EDPB-richtsnoeren
   pseudonimisering 01/2025). Hashen verkleint het risico, het haalt de AVG niet weg. Dus: kort bewaren, met een doel.
4. **Geen derden in de pagina.** Google Fonts laden stuurt het IP-adres naar Google; LG München I gaf daar in 2022 €100
   schadevergoeding voor, omdat zelf hosten net zo goed werkt. Zelf hosten is de norm.
5. **Cookies en browseropslag**: de toestemmingsregel geldt voor elke opslag op of uitlezing van het apparaat, ook
   `localStorage` zodra de inhoud naar de server gaat (EDPB 2/2023, par. 44 en 53). Functionele opslag en analyse met
   weinig privacygevolgen hebben in Nederland geen toestemming nodig, maar je moet bezoekers wel informeren (Ondernemersplein).
   Alleen functionele opslag betekent geen cookiebanner, wel een cookiepagina.
6. **Register van verwerkingen**: ook onder de 250 werknemers verplicht als je regelmatig persoonsgegevens verwerkt
   (Ondernemersplein). Een spel met accounts doet dat elke dag. Het EU-voorstel om dit te beperken tot 750 werknemers en
   hoog risico is nog een voorstel (EDPB-EDPS gezamenlijk advies 1/2025), geen wet. Dus nu een register bijhouden; het
   is één tabel (§3.1 hieronder) plus de verwerkers.
7. **Datalek**: elk lek intern vastleggen, binnen 72 uur melden bij de AP tenzij er waarschijnlijk geen risico is,
   spelers inlichten bij hoog risico (EDPB-gids voor mkb).
8. **Verwerkers en doorgifte**: Railway is een Amerikaans bedrijf. Er is een EU-regio (EU West Metal, Amsterdam,
   `europe-west4-drams3a`), maar de DPA van Railway zegt dat de hoofdverwerking in de VS plaatsvindt en dat de DPA pas
   geldt na ondertekenen (DocuSign). Doorgifte loopt via het EU-VS Data Privacy Framework of de standaardclausules in die DPA.
   Mollie is voor betaalgegevens **zelf verwerkingsverantwoordelijke**, geen verwerker (Mollie privacyverklaring).

## 2. Toets

**Goed**
- Ontwerp 02 §8.8: logregels zonder wachtwoorden, tokens, e-mail of volledig IP; IP alleen als HMAC met dagzout.
- Ontwerp 02 §8.1: sessiecookie `HttpOnly`, in de database alleen de sha256. Wachtwoorden met scrypt.
- Ontwerp 02 §7.6: opruimtaak met termijnen voor `opdracht`, `klus_ticket`, `spelstand_kopie`, `sessies`, `fout_log`.
- Ontwerp 02 §8.5: CSP `font-src 'self'; connect-src 'self'`: derden kunnen technisch niet meer in de pagina.
- Ontwerp 02 §9: `/api/meet` steekproef zonder naam en IP; `mg_dag` en `casino_dag` alleen totalen (geen persoonsgegevens).
- Ontwerp 08 §1.5-1.7: e-mail optioneel, eigen 18+-vraag voor het casino, geen banner, cookiepagina uit één lijst.
- Ontwerp 08 §4.19: `/account` met downloaden en verwijderen. Code nu: geen trackers gevonden (gezocht op analytics,
  gtag, sentry, plausible, umami).

**Fout of zwak**
1. `public/game.html:18-19`, `stad.html:20-21`, `admin.html:10-11` en **`verhaal.html:20-21`** laden Google Fonts. Het
   verhaal wordt bevroren (koers 2.1): de bevroren kopie moet de lokale fonts krijgen, anders blijft het lek daar zitten.
2. Schema: tabellen met `account_id` **zonder** foreign key worden bij verwijderen niet meegenomen: `grootboek_dag`,
   `ranglijst`, `signalen`, `meldingen` (ook `over_account`), `cadeaucodes.gebruikt_door`, `beheer_log`.
3. Schema: geen termijn voor `grootboek_dag`, `signalen`, `meldingen`, `beheer_log`, `markt_handel`, `abonnementen`
   (`klant`, `mandaat`), verbannen en slapende accounts. Back-ups (89 dagen volume, 30 dagen dump) staan nergens als termijn.
4. Schema: de tabel `berichten` voor het contactformulier (ontwerp 08 §4.10) ontbreekt; `meldingen` heeft geen e-mail.
5. `accounts.mail_lid` is toestemming maar zonder tijdstip; je moet kunnen aantonen wanneer iemand ja zei (art. 7 lid 1).
6. `sessies.ip_hash` en `sessies.apparaat` hebben geen doel in het ontwerp. Zonder doel niet bewaren.
7. Ontwerp 08 §1.5: zonder e-mail "geen wachtwoordherstel" en "neem contact op". Dat lokt herstel via de mail uit, waarbij
   je niet kunt controleren wie het vraagt. Een herstelcode lost dit op.
8. Concept-privacytekst (08 §4.16): leeftijd met grondslag "wettelijke plicht" klopt niet (er is geen wet die dit eist);
   IP "bijvoorbeeld 30 dagen" klopt niet met het ontwerp; Mollie staat als verwerker; ontbreken: metingen, foutmeldingen,
   opsporen van valsspelen met reactietijden, publieke ranglijst, back-ups, doorgifte buiten de EER per partij, recht op
   beperking en intrekken van toestemming, "geen besluiten zonder mens", wat er gebeurt als je iets niet geeft.
9. Ontwerp 08 §4.18: `ow_klad` (kopie van je stand), `mg_corr` (minigame-ijking) en het apparaat-id ontbreken in de tabel.
   Bij uitloggen moeten `ow_klad` en `ow_lpname` weg (gedeelde computer).

## 3. Aanbevelingen

### 3.1 Verwerkingen: grondslag en bewaartermijn (dit is ook het register)

| # | Verwerking | Gegevens (tabel) | Grondslag | Termijn |
|---|---|---|---|---|
| 1 | Account | naam, scrypt-hash, rol, status, `gemaakt_op`, `gezien_op` (`accounts`) | overeenkomst | tot verwijderen; slapend: 24 mnd na laatste keer inloggen |
| 2 | Leeftijd | `leeftijd_ok_op`, `volwassen_ok_op` | gerechtv. belang (aantonen dat we vroegen) | als 1 |
| 3 | Herstel | `herstel_hash` (nieuw) | overeenkomst | als 1; nieuw na gebruik |
| 4 | E-mail | `email`, `email_ok_op`, `email_tokens` | overeenkomst | tot weghalen of verwijderen; onbevestigd: 7 dagen; tokens tot verlopen |
| 5 | Mail "lid worden kan" | `mail_lid_op` (nieuw) | toestemming | tot intrekken, of na de ene mail |
| 6 | Inloggen | `sessies` (sha256, tijden) | overeenkomst | tot verlopen + 7 dagen |
| 7 | Inlogrem | `inlog_fouten` (naam, IP-hash) | gerechtv. belang (beveiliging) | 1 dag |
| 8 | Serverlog | req-id, route, account-id, IP als dag-HMAC (stdout bij Railway) | gerechtv. belang | logtermijn Railway, **nakijken**; doel ≤ 30 dagen |
| 9 | Spel | `spelstand`, `tegoed`, `bron`, `wacht`, `justitie`, `vaardigheid`, `bezit`, `deposito`, `lening`, `witwas`, `markt_positie`, `verhaal_stand` | overeenkomst | tot verwijderen |
| 10 | Spelgeschiedenis | `grootboek` 90 d; `grootboek_dag` **13 mnd**; `markt_handel` **13 mnd**; `casino_ronde` 30 d + laatste 50; `spelstand_kopie` 7 d; `opdracht` 72 u | overeenkomst | zoals genoemd |
| 11 | Valsspelen opsporen | `klus_ticket` (invoer 7 d, rest 30 d), `signalen`, `accounts.verdacht` | gerechtv. belang | signalen afgehandeld: **6 mnd** |
| 12 | Ranglijst en profiel | `ranglijst`, `profiel_publiek` (naam zichtbaar voor anderen) | overeenkomst | momentopname, 5 min |
| 13 | Codes | `code_gebruik`, `cadeaucodes.gebruikt_door` | overeenkomst | als 1; daarna `gebruikt_door` NULL |
| 14 | Lidmaatschap | `lid_periode`, `abonnementen` | overeenkomst | als 1; `abonnementen` 7 jaar met `account_id` NULL, `klant`/`mandaat` NULL 13 mnd na `gestopt` |
| 15 | Betalingen | `betalingen` (bedrag, btw, periode, pid, bewijsnr) | wettelijke plicht | 7 jaar na het boekjaar (10 bij OSS) |
| 16 | Webhooks | `webhook_events` (alleen id's) | gerechtv. belang | 90 d na verwerken |
| 17 | Contact en meldingen | `berichten` (nieuw, vervangt `meldingen`) | gerechtv. belang | 12 mnd na afhandelen |
| 18 | Beheer | `beheer_log` (wie, wat, reden, IP-hash) | gerechtv. belang (verantwoording) | **2 jaar**; `ip_hash` NULL na 90 d |
| 19 | Ban | `status`, `ban_reden` | gerechtv. belang | account weg 12 mnd na ban (log blijft, als 18) |
| 20 | Fouten | `fout_log` (zonder account, querystring eraf) | gerechtv. belang | 30 d |
| 21 | Metingen | `/api/meet`, 5%, geen id, geen IP | gerechtv. belang + uitzondering analyse | alleen totalen bewaren, ruw ≤ 7 d |
| 22 | Mail versturen | adres, onderwerp bij mailprovider | overeenkomst | termijn mailprovider, kiezen ≤ 30 d |
| 23 | Back-ups | alles | gerechtv. belang (herstel) | volume 6/27/89 d, dump 30 d, PITR 7 d |

Geen gegevens: `mg_dag`, `casino_dag`, `markt_*` zonder account, `nieuws`, `codes`, `plannen`, `teller`, `server_kv`.

### 3.2 Aanpassingen aan het schema (migratie 001, het mag nog)

```sql
ALTER TABLE accounts ADD herstel_hash VARCHAR(160) NULL AFTER ww_hash,      -- scrypt van de herstelcode
  CHANGE mail_lid mail_lid_op DATETIME(3) NULL,                              -- tijdstip van ja, NULL = nee
  ADD verwijder_op DATETIME(3) NULL,                                         -- gepland; inloggen ervoor = annuleren
  ADD ranglijst_uit TINYINT NOT NULL DEFAULT 0;                              -- speler kiest: niet op de ranglijst
ALTER TABLE sessies DROP ip_hash, MODIFY apparaat VARCHAR(40) NULL;          -- alleen "Chrome op Android"
ALTER TABLE grootboek_dag ADD CONSTRAINT fk_gbd_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE signalen ADD CONSTRAINT fk_sig_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE cadeaucodes ADD CONSTRAINT fk_cc_acc FOREIGN KEY (gebruikt_door) REFERENCES accounts(id) ON DELETE SET NULL;
DROP TABLE meldingen;
CREATE TABLE berichten (                       -- contactformulier en meldingen in het spel; 12 mnd na klaar_op weg
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NULL, over_account INT UNSIGNED NULL,
  email VARCHAR(254) NULL, onderwerp ENUM('spel','fout','lid','speler','ban','privacy','overig') NOT NULL,
  tekst VARCHAR(4000) NOT NULL, status ENUM('nieuw','bezig','klaar') NOT NULL DEFAULT 'nieuw',
  t DATETIME(3) NOT NULL, klaar_op DATETIME(3) NULL, KEY k_status (status, t), KEY k_klaar (klaar_op),
  CONSTRAINT fk_ber_acc FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL,
  CONSTRAINT fk_ber_over FOREIGN KEY (over_account) REFERENCES accounts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE verwijderd (                      -- alleen het nummer; na herstel van een back-up opnieuw wissen; 100 d
  account_id INT UNSIGNED PRIMARY KEY, t DATETIME(3) NOT NULL, KEY k_t (t)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```
`ranglijst` en `beheer_log` houden geen foreign key: de ranglijst wordt elke 5 minuten opnieuw gemaakt, het beheerlog moet
een verwijdering overleven (alleen het nummer, geen naam). **Opruimen** (02 §7.6) erbij: `email` NULL als `email_ok_op` NULL
en ouder dan 7 d; `grootboek_dag`, `markt_handel` > 13 mnd; `signalen` afgehandeld > 6 mnd; `berichten` klaar > 12 mnd;
`beheer_log.ip_hash` > 90 d NULL, rij > 2 jaar weg; `abonnementen.klant/mandaat` 13 mnd na gestopt; `verwijderd` > 100 d;
`verwijder_op <= nu` → wissen; slapend > 24 mnd zonder lopende `lid_periode` → wissen (mail 30 d vooraf als er een adres is);
verbannen > 12 mnd → wissen. Een test controleert dat na wissen geen enkele tabel nog dat `account_id` heeft, behalve
`betalingen`/`abonnementen` (NULL), `beheer_log` en `verwijderd`.

**Wissen** (`lib/wis.js`, één transactie): abonnement stoppen en machtiging intrekken (advies 07 §3.4), `cadeaucodes`
loskoppelen, `DELETE FROM accounts` (cascade), rij in `verwijderd`, regel in `beheer_log`, mail "Je account is verwijderd"
naar het adres dat net nog in het geheugen stond. **Na elk herstel van een back-up**: `scripts/herstel-wis.js` wist opnieuw
alles uit `verwijderd`. Termijn verwijderen: direct uitgelogd en onzichtbaar, na **14 dagen** echt weg.

### 3.3 Aanpassingen aan spel en site

- **Google Fonts weg** uit `game.html`, `stad.html`, `admin.html` en de bevroren kopie van `verhaal.html`; lokale woff2
  (Big Shoulders, Schibsted Grotesk en JetBrains Mono hebben de OFL-licentie, zelf hosten mag). Test: geen enkele pagina
  vraagt iets op bij een andere host (Playwright telt verzoeken buiten `SITE_URL`).
- **Herstelcode**: bij registreren `OW-XXXX-XXXX-XXXX-XXXX` (zelfde alfabet als cadeaucodes), één keer tonen met
  "Download als bestand" en vinkje "Ik heb mijn herstelcode bewaard". Herstel: naam + code + nieuw wachtwoord → alle
  sessies weg, nieuwe code tonen, melding in het spel bij de volgende keer ("Je wachtwoord is veranderd met je herstelcode.").
  Rem: 5 per uur per naam. E-mailherstel blijft voor wie een bevestigd adres heeft.
- **Knop "Mijn gegevens"** in het spel (Profiel, Account) en op `/account`, allemaal na inloggen:
  - *Bekijken en downloaden*: `GET /api/ik/gegevens` → JSON (`account` zonder hashes, `stand`, `tegoed`, `bezit`,
    `grootboek` 90 d, `grootboek_dag`, `markt_handel`, `casino_ronde`, `lid_periode`, `betalingen`, `sessies`, `berichten`,
    `signalen` met uitleg, plus `privacy_url`). Rem 3 per dag. Dit dekt inzage (art. 15) en meenemen (art. 20).
  - *Verbeteren*: e-mail toevoegen, wijzigen (via `email_tokens` doel `wijzig`) of weghalen; naam via contact.
  - *Keuzes*: "Mail me als lid worden kan" aan of uit; "Laat me niet zien op de ranglijst"; profiel openbaar aan of uit.
  - *Overal uitloggen* en *Account verwijderen* (wachtwoord of herstelcode, 14 dagen, inloggen in die tijd toont
    "Je account wordt op {datum} verwijderd. [Toch houden]").
- **Verzoeken per mail** alleen uitvoeren als het adres bevestigd aan het account hangt; nooit gegevens naar een ander adres.
  Antwoord binnen een maand (art. 12). Iemand van 12 tot 16 jaar mag dat zelf vragen (Verzamelwet, sinds 1 september 2026).
- **Betaalprovider**: geen naam of e-mail van de speler meesturen; omschrijving "Onderwereld VIP 1 maand OW-2027-000123".
  Maandexport voor de boekhouder zonder namen (bewijsnummer, datum, bedrag, btw, land).
- **Uitloggen**: `ow_klad` en `ow_lpname` wissen naast de cookie.
- **Cookiepagina** (`site/opslag.js`): `__Host-ow`, apparaat-id, `ow_lpname`, `ow_klad`, `ow_instellingen`, `mg_corr`,
  `ow_pwa_hide`, plus een zin over de metingen. Eén test: elke `localStorage`-sleutel in de bundels staat in die lijst.
- **Regio**: app, MySQL-volume en bucket voor de nachtdump in EU West (Amsterdam). Railway-DPA tekenen, lijst subverwerkers
  bewaren (bucket loopt mogelijk via een andere partij).
- **Datalek, draaiboek** (`docs/privacy/datalek.md`, niet openbaar): 1) dicht zetten (`OW_ONDERHOUD=1`, sleutels
  vervangen, `DELETE FROM sessies`), 2) vastleggen in het lekregister (wat, wanneer ontdekt, welke tabellen, hoeveel
  spelers, gevolgen, maatregelen), 3) binnen 72 uur na ontdekken melden via het meldloket van de AP, tenzij er
  waarschijnlijk geen risico is (dat dan onderbouwd in het register), 4) bij hoog risico (e-mailadressen, wachtwoordhashes)
  spelers mailen en een bericht in het spel en op `/nieuws` met wat ze moeten doen. Ook kleine lekken (verkeerde mail
  verstuurd) gaan in het register.
- **Register** bijhouden als `docs/privacy/register.md`: tabel 3.1, verwerkers 3.4, beveiliging (02 §8), contactgegevens.

### 3.4 Verwerkers en andere partijen

| Partij | Rol | Waar | Wat regelen |
|---|---|---|---|
| Railway Corp. | verwerker (hosting, database, logs, back-ups) | VS-bedrijf; EU West in Amsterdam te kiezen | DPA tekenen; regio EU; logtermijn nakijken |
| Mollie B.V. | eigen verantwoordelijke voor de betaling | Nederland | geen verwerkersovereenkomst nodig; wel noemen |
| Mailprovider | verwerker | kies een EU-partij (bijv. Brevo, Mailjet, Scaleway, AhaSend) | DPA; logs ≤ 30 d; geen klik- of open-tracking |
| Eigen mailbox (hulp@) | verwerker | afhankelijk van aanbieder | DPA van de mailboxdienst; oude mail na 12 mnd weg |
| Boekhouder | eigen verantwoordelijke | NL | alleen export zonder namen |

## 4. Concepttekst privacyverklaring (`/privacy`, vervangt 08 §4.16)

> [[EIGENAAR: concept, niet gecontroleerd door een jurist. Vul alles tussen dubbele haken in.]]
>
> **Privacyverklaring Onderwereld** · *Laatst gewijzigd: {datum_privacy}*
>
> **Wie we zijn**
> Onderwereld is een spel van [[EIGENAAR: naam onderneming]], [[EIGENAAR: adres]], KvK [[EIGENAAR: KvK-nummer]]. Wij bepalen welke gegevens we van je verwerken en waarom. Vragen over je gegevens mail je naar [[EIGENAAR: e-mailadres voor privacy]].
>
> **Wat we van je willen weten**
> Om te spelen heb je alleen een naam en een wachtwoord nodig. Een e-mailadres is niet verplicht. Zonder e-mailadres herstel je een vergeten wachtwoord met je herstelcode. Word je lid, dan hebben we wel een e-mailadres nodig, want daar sturen we je bewijs van betaling en de bevestiging van je lidmaatschap naartoe. We vragen nooit je echte naam, je adres of je geboortedatum.
>
> **Welke gegevens, waarvoor en hoe lang**
>
> | Gegevens | Waarvoor | Grond | Hoe lang |
> |---|---|---|---|
> | Naam, wachtwoord (alleen versleuteld), herstelcode (alleen versleuteld) | Je account | Overeenkomst | Tot je je account verwijdert, of 2 jaar nadat je voor het laatst speelde |
> | Wanneer je zei dat je 16+ en 18+ bent | Laten zien dat we naar je leeftijd vroegen | Gerechtvaardigd belang | Zolang je account bestaat |
> | E-mailadres, als je dat opgeeft | Wachtwoord herstellen, bevestigingen, antwoord op je vragen | Overeenkomst | Tot je het weghaalt of je account verwijdert. Bevestig je het niet, dan na 7 dagen |
> | Je spelstand, je geld en bezit in het spel | Het spel laten werken | Overeenkomst | Zolang je account bestaat. Details van acties 90 dagen, dagtotalen 13 maanden |
> | Hoe je minigames en het casino speelt (tijden, uitslagen) | Valsspelen opsporen | Gerechtvaardigd belang | Invoer 7 dagen, uitslagen 30 dagen, meldingen van verdacht spel 6 maanden na afhandelen |
> | Inloggegevens: sessie, mislukte pogingen | Je ingelogd houden, inbraak tegengaan | Overeenkomst, gerechtvaardigd belang | Sessie tot 7 dagen na afloop, mislukte pogingen 1 dag |
> | IP-adres | Beveiliging en storingen oplossen | Gerechtvaardigd belang | We bewaren het niet zelf, alleen een onomkeerbare code die elke dag wisselt. Bij onze hoster staat het in de logboeken: [[EIGENAAR: termijn Railway]] |
> | Lidmaatschap en betalingen (plan, periode, bedrag, betaalnummer) | Je lidmaatschap, onze boekhouding | Overeenkomst, wettelijke plicht | 7 jaar, want dat eist de belastingwet. Zonder koppeling aan je account als je dat verwijdert |
> | Berichten aan ons en meldingen over spelers | Je vraag of melding afhandelen | Gerechtvaardigd belang | 12 maanden na afhandelen |
> | "Mail me als lid worden kan" | Je die ene mail sturen | Toestemming | Tot je het uitzet of de mail is verstuurd |
> | Snelheidsmetingen (5% van de bezoeken, zonder naam of IP-adres) | Het spel sneller maken | Gerechtvaardigd belang | Alleen totalen; losse metingen 7 dagen |
> | Foutmeldingen uit je browser (zonder naam) | Fouten oplossen | Gerechtvaardigd belang | 30 dagen |
>
> We gebruiken je gegevens niet voor reclame, we verkopen ze aan niemand en we volgen je niet buiten Onderwereld.
>
> **Wat andere spelers zien**
> Je naam en je plek op de ranglijst zijn voor iedereen te zien. Je profiel alleen als je het openbaar zet. Wil je niet op de ranglijst, zet dat dan uit onder Profiel, Account.
>
> **Valsspelen en straffen**
> De server houdt bij of iemand verdacht snel of precies speelt. Valt iemand op, dan verdwijnt die van de ranglijst tot wij ernaar gekeken hebben. Een ban of het sluiten van een account beslist altijd een mens, nooit de computer alleen. Je kunt bezwaar maken via de contactpagina.
>
> **Met wie we gegevens delen**
> - [[EIGENAAR: Railway Corp., VS]] host de website en de database. De servers staan in [[EIGENAAR: Amsterdam]]. Railway is een Amerikaans bedrijf; gegevens kunnen daardoor in de VS worden ingezien. Dat gebeurt met [[EIGENAAR/JURIST: het EU-VS Data Privacy Framework of de standaardcontractbepalingen van de Europese Commissie]].
> - [[EIGENAAR: naam mailprovider, land]] verstuurt onze mails.
> - [[EIGENAAR: Mollie B.V., Amsterdam]] verwerkt je betaling. Mollie is daarvoor zelf verantwoordelijk; lees ook de privacyverklaring van Mollie. Wij krijgen van Mollie alleen te horen of je betaald hebt, hoe en hoeveel.
> - Onze boekhouder krijgt een overzicht van betalingen zonder je naam.
> Met de hoster en de mailprovider hebben we een verwerkersovereenkomst. Verder delen we niets, behalve als de wet ons dat verplicht.
>
> **Cookies en opslag in je browser**
> We gebruiken alleen opslag die nodig is om het spel te laten werken, zoals de cookie die je ingelogd houdt en je instellingen. Lettertypes en beelden komen van onze eigen server. Je hoeft daarom nergens toestemming voor te geven. Alles staat op de [cookiepagina](/cookies).
>
> **Je rechten**
> - **Inzien en meenemen**: in het spel onder Profiel, Account, Mijn gegevens download je alles wat we van je hebben, als bestand dat je ook elders kunt gebruiken.
> - **Verbeteren**: je e-mailadres pas je zelf aan. Klopt er iets anders niet, mail ons.
> - **Verwijderen**: onder Profiel, Account, Account verwijderen. Je bent meteen uitgelogd en na 14 dagen is alles weg, behalve betaalgegevens die we volgens de wet moeten houden. In onze back-ups staat het daarna nog hooguit 90 dagen.
> - **Bezwaar en beperken**: tegen wat we doen op grond van gerechtvaardigd belang kun je bezwaar maken. Je kunt ook vragen of we tijdelijk stoppen met iets.
> - **Toestemming intrekken**: zet de keuze uit in het spel; wat we daarvoor deden blijft geldig.
> Voor alles wat je niet zelf kunt doen mail je [[EIGENAAR: e-mailadres voor privacy]] vanaf het adres dat bij je account hoort. We antwoorden binnen een maand. Ben je het niet eens met hoe we met je gegevens omgaan, dan kun je een klacht indienen bij de Autoriteit Persoonsgegevens.
>
> **Jonger dan 16?**
> Dan mag je Onderwereld niet spelen. Merken we dat iemand jonger is, dan verwijderen we het account. Voor het casino in het spel en om lid te worden moet je 18 zijn. Ben je tussen 12 en 16 en heb je toch een account, dan mag je zelf vragen om je gegevens te zien of te verwijderen.
>
> **Beveiliging**
> Wachtwoorden en herstelcodes slaan we alleen versleuteld op, zodat ook wij ze niet kunnen lezen. Alle verbindingen lopen via https. Alleen de beheerder kan bij de database, met een wachtwoord en een tweede code. Gaat er toch iets mis met je gegevens, dan melden we dat bij de Autoriteit Persoonsgegevens en, als het jou kan raken, ook bij jou.
>
> **Wijzigingen**
> Veranderen we iets belangrijks, dan zie je dat bovenaan deze pagina, op de nieuwspagina en de eerste keer dat je weer inlogt.

## 5. Wat eruit kan en wat moet blijven

**Eruit:** Google Fonts (vier pagina's plus de bevroren kopie); `sessies.ip_hash`; `meldingen` (wordt `berichten`);
`mail_lid` als vlag zonder tijd; in de concepttekst "wettelijke plicht" bij leeftijd, "verwerkersovereenkomst" met Mollie
en "bijvoorbeeld 30 dagen" bij IP; herstel per mail voor accounts zonder bevestigd adres; oude sleutels `ow_token`,
`stad_*`, `onderwereld_v1*` (02 §7.4.6 ruimt ze al op).
**Blijven:** e-mail optioneel; HMAC met dagzout in logs; HttpOnly-sessiecookie; CSP met alleen `'self'`; geen banner;
cookiepagina uit één lijst; `betalingen` 7 jaar met `ON DELETE SET NULL`; opruimtaak; 18+-vraag casino; `/account`.

## 6. Vijf beslispunten voor de hoofdontwerper

1. **Herstelcode voor iedereen, e-mail alleen verplicht bij betalen.** *Risico als niet:* óf e-mail verplicht voor
   iedereen (meer gegevens, meer lekrisico, drempel bij aanmelden), óf herstel via "mail ons" waarbij een vreemde een
   account kan overnemen.
2. **Termijnen in het schema en in `opruimen.js`, inclusief slapende (24 mnd) en verbannen accounts (12 mnd) en de tabel
   `verwijderd` voor back-ups.** *Risico als niet:* gegevens blijven eeuwig staan (art. 5 lid 1 sub e), en een herstelde
   back-up zet verwijderde spelers stilletjes terug.
3. **Alles in de EU-regio van Railway en de DPA tekenen vóór de lancering.** *Risico als niet:* standaard draait alles in
   de VS zonder getekende verwerkersovereenkomst; dat is een overtreding van art. 28 vanaf de eerste speler.
4. **Zelfbediening voor inzien, downloaden en verwijderen in het spel, met 14 dagen bedenktijd.** *Risico als niet:*
   elk verzoek wordt handwerk voor één persoon, met een wettelijke termijn van een maand en het risico dat je gegevens
   naar de verkeerde stuurt.
5. **Geen derden in de pagina, ook later niet zonder deze lijst bij te werken** (geen Sentry, analytics, embeds of
   lettertypes van buiten). *Risico als niet:* dan is er wél een cookiebanner nodig, moet de privacyverklaring opnieuw
   langs de jurist, en ligt er een Google Fonts-achtige claim klaar.

## 7. Vragen voor een jurist

1. Klopt "gerechtvaardigd belang" voor het opsporen van valsspelen met reactietijden en invoer, en is een DPIA nodig
   (spelers vanaf 16, gedragsgegevens, gevolg is van de ranglijst verdwijnen)?
2. Is een vinkje "16 jaar of ouder" genoeg, of verwacht de AP meer (EDPB-verklaring over leeftijdscontrole, februari 2025)?
3. Lidmaatschap voor 16- en 17-jarigen: geldig met toestemming van een ouder (art. 1:234 BW), en hoe toon je die aan? Of
   betalen alleen 18+?
4. Valt `/api/meet` (schermgrootte, `deviceMemory`, fps, zonder id) onder de uitzondering voor analyse met weinig
   privacygevolgen (art. 11.7a Tw), of is toestemming nodig?
5. Railway: is het bedrijf gecertificeerd onder het Data Privacy Framework, of gelden de SCC's uit de DPA; is een
   doorgiftetoets (TIA) nodig voor een eenmanszaak?
6. Mag het e-mailadres van een verbannen speler 12 maanden blijven om terugkeer te voorkomen, en mag een gehashte versie
   langer?
7. Is de mail "lid worden kan nu" direct marketing waarvoor de spamregel (art. 11.7 Tw) geldt, en volstaat het vinkje?
8. Slapende accounts na 24 maanden wissen: redelijk voor een spel, of mag het langer als de speler gewaarschuwd is?
9. Betaalgegevens: 7 of 10 jaar (OSS), en vanaf wanneer telt de termijn?
10. Valt het spel met openbare profielen, familienamen en meldingen onder de Digital Services Act (meldprocedure, art. 16)?

## Bronnen

- AVG art. 8: [gdpr-text.com, artikel 8 (NL)](https://gdpr-text.com/nl/read/article-8/) · UAVG art. 5: [wetten-overheid.nl, BWBR0040940 art. 5](https://wetten-overheid.nl/wet/BWBR0040940/artikel/5) (onofficiële spiegel, controleer op wetten.overheid.nl) · [NJB: Verzamelwet gegevensbescherming, Stb. 2026, 154](https://www.njb.nl/wetgeving/staatsbladen/verzamelwet-gegevensbescherming/)
- Ondernemersplein: [Verwerkingsregister bijhouden](https://ondernemersplein.overheid.nl/verwerkingsregister-bijhouden/) · [Gebruik van cookies op uw website](https://ondernemersplein.overheid.nl/gebruik-van-cookies-op-uw-website) · EDPB-EDPS: [Gezamenlijk advies 1/2025 (art. 30 lid 5)](https://www.edpb.europa.eu/system/files/2026-06/edpb-edps_jointopinion_202501_nl.pdf)
- EDPB: [Guidelines 2/2023 technical scope art. 5(3) ePrivacy](https://edpb.europa.eu:443/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf) · [Pseudonymisation guidelines 01/2025](https://edpb.europa.eu/news/news/2025/edpb-adopts-pseudonymisation-guidelines-and-paves-way-improve-cooperation_en) · [Guidelines 01/2022 right of access](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-012022-data-subject-rights-right-access_en) · [Mkb-gids: datalekken](https://edpb.europa.eu/sme-data-protection-guide/data-breaches_nl)
- IP-adres: [Simmons & Simmons over HvJ EU Breyer C-582/14](https://www.simmons-simmons.com/publications/ck0bhjevuo5ft0b855wjitcow/09-european-court-of-justice-dynamic-ip-addresses-may-be-considered-personal-data) · Google Fonts: [Dr. Datenschutz over LG München I, 3 O 17493/20](https://www.dr-datenschutz.de/schadensersatz-urteil-google-fonts-und-die-dsgvo/)
- Railway: [Data Processing Agreement](https://railway.com/legal/dpa) · [Deployment regions](https://docs.railway.com/reference/deployment-regions) · Mollie: [Privacy Statement](https://www.mollie.com/privacy)
- Belastingdienst: [Hoelang moet u gegevens bewaren?](https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/ondernemen/administratie/hoelang-moet-u-gegevens-bewaren) · NIST: [SP 800-63B-4, account recovery](https://pages.nist.gov/800-63-4/sp800-63b/events) · AhaSend (aanbieder, dus niet neutraal): [Best European email APIs 2026](https://ahasend.com/blog/best-european-email-apis-2026/)
