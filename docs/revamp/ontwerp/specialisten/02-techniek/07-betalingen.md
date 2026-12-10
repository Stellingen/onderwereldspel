# 07 Betalingen en abonnementen

Specialist betalingen (vakgebied techniek). Basis: brief punt 9, koers 2.5 en 5, inventaris 08 (3.2 en 4), concept-ontwerp
02-techniek 6.5, 6.6 en 7.1, schema `02-techniek-schema.sql`, prijsvoorstel in 01-spel-economie 13. Nu is er geen betaling:
`users.tier` met de `vip`-fallback (`server.js:95`, `admin.js:29`), knoppen "binnenkort" (`pages/lid.js:62-72`).

## 1. Wat de beste praktijk is

### 1.1 Providers voor een Nederlands spel (prijzen gecontroleerd december 2026)

| | Mollie | Stripe | Stripe Managed Payments | Paddle / Lemon Squeezy |
|---|---|---|---|---|
| iDEAL (nu "iDEAL \| Wero") | €0,32 | €0,29 | niet aangeboden | niet genoemd |
| SEPA-incasso (verlenging) | €0,35 | €0,35 | niet aangeboden | n.v.t. |
| Kaart EER | 1,80% + €0,25 | 1,5% + €0,25 | proces + 3,5% | in 5% + €0,50 |
| Abonnementen | gratis (API) | Billing 0,7% | Billing 0,7% | inbegrepen |
| Btw | zelf | zelf of Tax 0,5% | zij (verkoper van record) | zij (verkoper van record) |
| Vaste kosten | geen | geen | geen | geen; onder $10 "maatwerkprijs" |

- iDEAL zelf kan niet herhalen. De vaste route in Nederland: **eerste betaling met iDEAL** maakt een **SEPA-machtiging**, de
  verlengingen zijn incasso's op die machtiging (Mollie: `sequenceType: first`, daarna `recurring` met `mandateId`). Kaart en
  PayPal geven een kaart- of PayPal-machtiging.
- iDEAL gaat op in Wero: co-branding in 2026, volledige overstap vóór 31-12-2027; Wero-abonnementen pas in 2027. De provider
  regelt dat; wij moeten alleen niet op "iDEAL" als naam bouwen (`methode` is vrije tekst).
- Incasso's kunnen tot **8 weken zonder reden** worden teruggeboekt (onterecht: 13 maanden). iDEAL zelf kent geen terugboeking.

### 1.2 Wat er per maand overblijft (21% btw, verlenging per incasso)

| Plan (incl. btw) | btw | Mollie | Stripe met Billing | Paddle | Netto Mollie / Paddle |
|---|---|---|---|---|---|
| VIP €6,99 | €1,21 | €0,35 | €0,40 | €0,85 | **€5,43** / €4,93 |
| HR €8,99 | €1,56 | €0,35 | €0,41 | €0,95 | **€7,08** / €6,48 |

Een verkoper van record scheelt btw-werk, maar kost bij deze lage prijzen ±7% van de omzet extra en biedt geen iDEAL.
Voor een Nederlandse speler is iDEAL de standaard; zonder iDEAL haakt een groot deel af bij het afrekenen.

### 1.3 Wat vastligt (geen juridisch advies; laten nakijken)

- **Btw**: digitale diensten aan particulieren. Zolang de verkoop aan particulieren in andere EU-landen onder **€10.000 per
  jaar** blijft, reken je Nederlandse btw (21%) en geef je die gewoon aan. Daarboven btw van het land van de speler via het
  éénloketsysteem (OSS, één aangifte per kwartaal). Particulieren hoeven geen factuur, wel een duidelijk betaalbewijs.
  Of de kleineondernemersregeling (KOR) past, is een vraag voor de boekhouder van de eigenaar.
- **Online opzeggen** zoals je afsloot, zonder drempels, met bevestiging per mail en de einddatum erin (ACM).
- **Herroepingsknop** sinds juni 2026 (richtlijn 2023/2673; Ondernemersplein noemt 25 juni): binnen 14 dagen met één knop
  ("Overeenkomst ontbinden") herroepen, daarna een bevestiging. Bij digitale inhoud vervalt het recht alleen als de speler
  vooraf uitdrukkelijk instemt met direct beginnen en erkent dat hij zijn recht verliest; dat vinkje en de bevestiging
  op een duurzame drager (mail) zijn nodig.
- **Prijs altijd inclusief btw**, met termijn en "maandelijks opzegbaar" bij de knop. Incasso's vooraf aankondigen; bij een
  vast bedrag en vaste datum kan dat in de bevestigingsmail (vooraankondiging in de voorwaarden zetten).
- Betalen alleen voor 18+ (een abonnement van een minderjarige is vernietigbaar). Nooit spelgeld of kisten los verkopen.

### 1.4 Webhooks: wat bewezen werkt

1. **Vertrouw de inhoud niet**: Mollie stuurt bij betalingen alleen `id=tr_…` (formulier, geen handtekening); haal de
   betaling zelf op met je sleutel. Stripe tekent (`Stripe-Signature`, HMAC-SHA256 over de **ruwe body**, tolerantie 5 min);
   controleer en haal daarna toch het object op (dunne events).
2. **Dubbel en in willekeurige volgorde**: dezelfde melding kan vaker komen, volgorde is niet gegarandeerd. Verwerking moet
   herhaalbaar zijn en alleen vooruit in de toestandsmachine gaan.
3. **Snel 200**: Mollie wacht 15 s en probeert 10 keer in 26 uur, daarna wordt de webhook geblokkeerd. Stripe probeert 3 dagen.
4. **Vangnet**: een taak die open betalingen zelf ophaalt, want een gemiste melding mag geen betaald lidmaatschap kosten.
5. Bedrag, valuta en eigenaar van de opgehaalde betaling vergelijken met onze eigen regel; afwijking = niets toekennen.

## 2. Toets

**Goed in het concept (6.5, 6.6, 7.1):** één adapter met nep-provider (`OW_BETAAL=nep`); webhook gebruikt alleen het id en
haalt de status op; `webhook_events`; abonnement onthoudt zijn eigen prijs; tier is afgeleid en wordt herberekend; `/stad`
krijgt een poort op de server; geen VIP via een openbare code; webhook uitgezonderd van de `Origin`-controle (regel 663).

**Fout of zwak:**
1. *6.5 "terugkerend abonnement bij de provider"*: twee bronnen van waarheid. Mollie stuurt **geen** meldingen over
   abonnementen zelf, de betalingen komen met een vooraf onbekend id, en Mollie trekt na 5 mislukte pogingen het abonnement
   zelf in. Upgrade, prijswijziging en coulance worden dan synchroniseren. Beter: wij plannen de incasso (3.4).
2. *6.5 "verlenging mislukt: tot periode_eind + 3 dagen"*: een incasso duurt een paar werkdagen. Wie op de einddatum incasseert,
   zit altijd in de coulance. Incasso 3 dagen vóór het einde starten.
3. *6.5 upgrade "eenmalige betaling voor het verschil"*: bij €2 verschil gaat het om bedragen als €0,93 met een checkout
   erbij. Op de machtiging in de achtergrond incasseren, onder €0,50 gratis.
4. *7.1*: `abonnementen` en `lid_toekenning` los naast elkaar maken `herbereken` lastig en de geschiedenis onleesbaar. Eén
   tabel met periodes per bron (3.3). `betalingen` mist de periode die betaald is en een sleutel tegen dubbel aanmaken.
5. *6.6*: `codes` is één code voor velen; een cadeaucode voor VIP lekt dan naar een forum. Cadeaucodes moeten uniek,
   eenmalig en gehasht opgeslagen zijn.
6. Ontbreekt: vangnettaak, herroepingsknop, stoppen van de incasso bij een ban of verwijderd account, gedrag bij
   terugboeking, een modus "uit" voor als er nog geen provider is, en de volgorde van fases.
7. Code nu: `server.js:95` en `admin.js:29` (code `vip` = VIP), `admin.js:183-188` (beheer zet `tier` direct, zonder
   einddatum), "Betalen kan nog niet" zes keer (`lp-views.js`). Alles weg bij de reset.

## 3. Aanbevelingen

### 3.1 Drie fases, één code

| Fase | `OW_BETAAL` | Wat kan | Wanneer |
|---|---|---|---|
| 0 | `uit` | menukaart met prijzen, cadeaucode invullen, beheer kent toe, "mail me als het kan" | lancering zonder contract |
| 1 | `mollie` | **los kopen**: 1 of 3 maanden via iDEAL/kaart, geen verlenging | zodra het contract er is |
| 2 | `mollie` | **abonnement** met automatische verlenging per incasso | na 2 tot 4 weken fase 1 |

Fase 1 is klein: checkout, webhook, vangnet. Geen machtigingen, geen mislukte incasso's, geen terugboekingen (iDEAL), en
opzeggen is niet nodig. Los kopen blijft daarna bestaan naast het abonnement (en is ook de basis voor cadeaus kopen).
`nep` werkt in elke fase lokaal en in tests; in productie weigert de server te starten met `nep`.

### 3.2 Adapter (`server/lib/betaal/`)

```js
// elke provider (mollie.js, stripe.js, nep.js) levert precies dit; bedragen in centen, euro
{ checkout({account, bedrag_cent, omschrijving, eerste: bool, idem, meta}) → {pid, url},
  haal(pid)        → {pid, status: 'open'|'betaald'|'mislukt'|'verlopen'|'geannuleerd', bedrag_cent, valuta,
                      meta, mandaat?, methode, reden?, terug_cent, teruggeboekt: bool},
  incasso({mandaat, klant, bedrag_cent, omschrijving, idem, meta}) → {pid},
  mandaatGeldig(klant, mandaat) → bool,  trekIn(klant, mandaat),  terug(pid, bedrag_cent),
  leesWebhook(req) → [pid]   // Mollie: req.body.id; Stripe: handtekening controleren, dan object-id
}
```
`meta = {betaling_id, account_id}` gaat mee naar de provider. `idem` = `betaling_id` als `Idempotency-Key`, zodat een herhaald
verzoek geen tweede betaling maakt. Geen `maakAbonnement` of `wijzigAbonnement`: die logica is van ons.

### 3.3 Tabellen (wijzigingen op `02-techniek-schema.sql`)

```sql
CREATE TABLE plannen (id VARCHAR(16) PRIMARY KEY,            -- vip_m, hr_m, vip_3m, hr_3m
  tier TINYINT NOT NULL, maanden TINYINT NOT NULL, soort ENUM('abonnement','los') NOT NULL,
  prijs_cent INT NOT NULL, actief TINYINT NOT NULL DEFAULT 1, gewijzigd_op DATETIME(3) NOT NULL);
CREATE TABLE abonnementen (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL,
  plan VARCHAR(16) NOT NULL, plan_volgend VARCHAR(16) NULL, prijs_cent INT NOT NULL,
  status ENUM('wacht','actief','achterstand','opgezegd','gestopt') NOT NULL,
  stop_reden ENUM('eerste_mislukt','opgezegd','mislukt','teruggeboekt','herroepen','ban','beheer') NULL,
  provider VARCHAR(16) NOT NULL, klant VARCHAR(64) NULL, mandaat VARCHAR(64) NULL,
  periode_eind DATETIME(3) NULL, incasso_op DATETIME(3) NULL, pogingen TINYINT NOT NULL DEFAULT 0,
  opgezegd_op DATETIME(3) NULL, direct_beginnen_op DATETIME(3) NOT NULL, voorwaarden_versie SMALLINT NOT NULL,
  KEY k_account (account_id, status), KEY k_incasso (status, incasso_op));
CREATE TABLE betalingen (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, account_id INT UNSIGNED NOT NULL,
  abonnement_id INT UNSIGNED NULL, plan VARCHAR(16) NOT NULL,
  soort ENUM('los','eerste','verlenging','upgrade') NOT NULL, provider VARCHAR(16) NOT NULL, pid VARCHAR(64) NULL,
  bedrag_cent INT NOT NULL, btw_cent INT NOT NULL, btw_land CHAR(2) NOT NULL DEFAULT 'NL',
  status ENUM('nieuw','open','betaald','mislukt','verlopen','geannuleerd') NOT NULL,
  terug_cent INT NOT NULL DEFAULT 0, teruggeboekt_op DATETIME(3) NULL, reden VARCHAR(16) NULL, methode VARCHAR(20) NULL,
  periode_van DATETIME(3) NULL, periode_tot DATETIME(3) NULL, bewijs_nr VARCHAR(20) NULL UNIQUE,
  gemaakt_op DATETIME(3) NOT NULL, betaald_op DATETIME(3) NULL,
  UNIQUE KEY u_pid (provider, pid), KEY k_open (status, gemaakt_op), KEY k_account (account_id, gemaakt_op));
CREATE TABLE lid_periode (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,   -- vervangt lid_toekenning
  account_id INT UNSIGNED NOT NULL, tier TINYINT NOT NULL, van DATETIME(3) NOT NULL, tot DATETIME(3) NOT NULL,
  bron ENUM('abonnement','los','cadeau','code','beheer','compensatie') NOT NULL, bron_id INT UNSIGNED NULL,
  voorbehoud TINYINT NOT NULL DEFAULT 0, reden VARCHAR(200) NULL, door INT UNSIGNED NULL,
  KEY k_account (account_id, tot));
CREATE TABLE cadeaucodes (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, hash BINARY(32) NOT NULL UNIQUE,
  begin CHAR(4) NOT NULL, partij VARCHAR(40) NOT NULL, tier TINYINT NOT NULL, dagen SMALLINT NOT NULL,
  geldig_tot DATETIME(3) NULL, betaling_id INT UNSIGNED NULL, gemaakt_door INT UNSIGNED NULL,
  gebruikt_door INT UNSIGNED NULL, gebruikt_op DATETIME(3) NULL, geblokkeerd TINYINT NOT NULL DEFAULT 0,
  KEY k_partij (partij));
-- webhook_events blijft; plus: teller (naam PRIMARY KEY, waarde) voor bewijsnummers zonder gaten.
```
**Tier** = `MAX(tier)` over `lid_periode` met `van <= nu < tot`; `tier_tot` = einde van die periode. `lid.herbereken(id)` na
elke wijziging en elke nacht. Bij elk verzoek: `tier_tot < nu` telt als 0 tot de herberekening, dus nooit te lang VIP.

### 3.4 De stroom

**Los kopen (fase 1).** `POST /api/lid/koop {plan}`; eisen: bevestigd e-mailadres, 18+-vinkje, voorwaarden, vinkje direct
beginnen. Server maakt `betalingen` (`nieuw`), roept `checkout` aan, zet `pid` en `open`, stuurt `url` terug (HTTP-redirect,
GET). Terug op `/game/lid?b=<id>`: de pagina vraagt `GET /api/lid/betaling/:id`; die doet bij `open` één `haal()` zelf (snel
pad) en leest verder alleen de database. Betaald: `lid_periode` van `max(nu, eind van eigen periodes met tier ≥ plan)`
plus `maanden`, bewijsmail.

**Abonnement (fase 2).**
```text
start   abo 'wacht' + betaling 'eerste' (checkout, eerste=true)        ── mislukt/verlopen → abo gestopt('eerste_mislukt')
betaald abo 'actief', mandaat opslaan, periode_eind = betaald_op + 1 kalendermaand (31 → laatste dag),
        incasso_op = periode_eind - 3 dagen, lid_periode(abonnement) tot periode_eind
taak    elk kwartier: abo's met status 'actief' en incasso_op <= nu (FOR UPDATE SKIP LOCKED)
        → mandaat ongeldig: 'achterstand'; anders betaling 'verlenging' (idem = betaling_id), incasso()
        → lid_periode tot periode_eind + 1 maand met voorbehoud=1; incasso_op = NULL
betaald periode_eind += 1 maand, voorbehoud=0, incasso_op = nieuwe periode_eind - 3 dagen, pogingen = 0
mislukt reden AC01 AC04 AC06 MD01 MD06 MD07 (rekening dicht, geen machtiging, gestorneerd): trekIn, 'achterstand'
        anders (saldo e.d.) en pogingen < 1: nieuwe incasso over 3 dagen, pogingen + 1
        'achterstand': lid_periode inkorten tot oude periode_eind + 3 dagen, mail met iDEAL-link (nieuwe 'eerste'
        betaling voor dezelfde maand, die maakt ook een nieuwe machtiging); na die 3 dagen: gestopt('mislukt')
terugboeking  betaling teruggeboekt_op; lid_periode van die betaling tot = nu; abo gestopt('teruggeboekt'); signaal.
        Geen incassobureau. Opnieuw lid worden mag, alleen met iDEAL of kaart als eerste betaling.
opzeggen  POST /api/lid/opzeggen: 'opgezegd', incasso_op = NULL, mail met einddatum; loopt tot periode_eind.
        "Toch doorgaan" vóór periode_eind zet hem terug op 'actief'. Bij periode_eind: gestopt('opgezegd').
herroepen binnen 14 dagen na de eerste betaling: knop "Overeenkomst ontbinden" → bevestigen → terug() volledig,
        lid_periode tot = nu, gestopt('herroepen'), mail. Eén keer per account; daarna geldt het vinkje.
upgrade VIP → HR: direct. Verschil = (prijs_hr - prijs_vip) × resterende dagen / dagen in periode, afgerond op centen;
        < 50 cent gratis, anders betaling 'upgrade' via incasso(). Nieuwe lid_periode tier 2 tot periode_eind.
        HR → VIP: plan_volgend, gaat in bij de volgende verlenging.
ban / verwijderen  abo gestopt('ban'), trekIn, geen terugbetaling bij valsspelen (voorwaarden), wél stoppen.
prijs wijzigen  alleen nieuwe abonnementen; bestaande houden prijs_cent tot de eigenaar ze 30 dagen vooraf mailt.
```

### 3.5 Webhook en vangnet

```js
// POST /api/betaal/webhook/:provider  (eigen parser: urlencoded voor Mollie, raw voor Stripe; rem 120/min per IP)
for (const pid of adapter.leesWebhook(req)) {          // ongeldige handtekening → 400 (Stripe)
  if (!/^[A-Za-z0-9_]{6,64}$/.test(pid)) continue;
  await db.q('INSERT INTO webhook_events (provider, extern_id, ontvangen_op) VALUES (?,?,NOW(3))', [prov, pid]);
  await verwerk(prov, pid);                             // fout → 500, provider probeert opnieuw
}
return res.sendStatus(200);                             // ook bij onbekend id: niets verraden

async function verwerk(prov, pid) {
  const p = await adapter.haal(pid);
  await db.tx(async t => {
    const b = await t.een('SELECT * FROM betalingen WHERE provider=? AND pid=? FOR UPDATE', [prov, pid]);
    if (!b) return signaal('betaling_onbekend', pid);
    if (p.bedrag_cent !== b.bedrag_cent || p.valuta !== 'EUR' || +p.meta.betaling_id !== b.id)
      return signaal('betaling_klopt_niet', b.account_id);
    if (MAG[b.status]?.includes(p.status)) await overgang(t, b, p);      // alleen vooruit
    if (p.terug_cent > b.terug_cent || (p.teruggeboekt && !b.teruggeboekt_op)) await terugGeboekt(t, b, p);
    await t.q('UPDATE webhook_events SET verwerkt_op=NOW(3) WHERE provider=? AND extern_id=? AND verwerkt_op IS NULL', [prov, pid]);
  });
  await lid.herbereken(b.account_id);
}
// MAG = { nieuw: ['open','betaald','mislukt','verlopen','geannuleerd'], open: ['betaald','mislukt','verlopen','geannuleerd'] }
```
**Vangnet** (`taken/abonnementen.js`, elk kwartier): betalingen `open` ouder dan 10 minuten en jonger dan 30 dagen opnieuw
`verwerk()`en, en elke nacht de laatste 60 dagen betaalde incasso's (voor terugboekingen die geen melding gaven). Beheer
ziet op `/api/gezond`: open webhook-events ouder dan 1 uur, mislukte verwerkingen, laatste run van de taak.
Sleutels (`MOLLIE_SLEUTEL`, `STRIPE_SLEUTEL`, `STRIPE_WEBHOOK_GEHEIM`) alleen als Railway-variabelen; testsleutel in staging.

### 3.6 Zonder provider: toekennen en cadeaucodes (fase 0, blijft daarna)

- **Beheer kent toe**: speler, tier, aantal dagen of einddatum, reden verplicht (in `beheer_log`) → `lid_periode` bron
  `beheer`. Intrekken = `tot` op nu zetten, met reden. `accounts.tier` direct zetten kan niet meer.
- **Compensatie** (storing, fout van ons): beheer geeft alle actieve leden N dagen in één actie, bron `compensatie`.
- **Cadeaucodes**: beheer maakt een partij (bijvoorbeeld 50 × HR 30 dagen, geldig tot 1 maart, partij `winactie-jan`).
  Vorm `OW-XXXX-XXXX-XXXX` uit `23456789ABCDEFGHJKLMNPQRSTUVWXYZ` (31 tekens, 12 vrij: 7,9·10¹⁷ mogelijkheden). Opgeslagen
  als `HMAC-SHA256(OW_GEHEIM, code zonder streepjes in hoofdletters)`; de leesbare codes ziet beheer één keer (download).
  Inwisselen in één regel, dus nooit twee keer:
  `UPDATE cadeaucodes SET gebruikt_door=?, gebruikt_op=NOW(3) WHERE hash=? AND gebruikt_door IS NULL AND geblokkeerd=0
   AND (geldig_tot IS NULL OR geldig_tot > NOW(3))` → 1 rij geraakt: `lid_periode` bron `cadeau`.
  Regels: rem 10 pogingen per uur per account en 30 per IP; één code per partij per account; zelfde tier als een lopend
  abonnement schuift `periode_eind` en `incasso_op` op (de speler betaalt die maand niet); hogere tier loopt ernaast;
  lagere tier tijdens een hoger lidmaatschap wordt geweigerd ("Bewaar de code tot je High roller afloopt.").
- Promocodes voor iedereen (`codes`, soort `lid`) alleen voor korte proefperiodes (maximaal 7 dagen, één keer per account).
- In fase 0 toont `/game/lid` de menukaart met prijzen, één zin "Lid worden kan binnenkort.", het veld voor een
  cadeaucode en een vinkje "Mail me als het kan" (`accounts.mail_lid`). Geen verkoop via Tikkie of overschrijving: dan
  gelden alle regels van 1.3 zonder de hulp van een provider, en is er geen bewijs van wie betaalde.

### 3.7 Btw, bewijs en boekhouding

`btw_cent = bedrag_cent - round(bedrag_cent / 1,21)` (prijzen zijn inclusief). Bewijsnummer `OW-2027-000123` uit `teller` in
dezelfde transactie als "betaald". Bewijsmail: naam en adres van de eigenaar, KvK, btw-nummer, plan, periode, bedrag,
btw 21%, betaalmethode, opzeg- en herroepingsuitleg. Maandexport voor de boekhouder (`/beheer/export?maand=`): CSV met
betalingen, terugbetalingen en terugboekingen. Teller per land bijhouden; bij €8.000 aan EU-buitenland een signaal aan
de eigenaar (OSS aanvragen vóór de €10.000).

### 3.8 Testen (nep-provider, `node:test`)

Elke overgang uit 3.4; dezelfde webhook 5× geeft één periode; webhook vóór de terugkeer en andersom; webhook met verkeerd
bedrag geeft niets; vangnet vindt een betaling zonder webhook; taak twee keer tegelijk maakt één incasso; tijd verschuiven
over 31 januari en schrikkeldag; ban stopt de incasso; cadeaucode tegelijk vanuit twee sessies: één wint; `tier_tot` in het
verleden geeft tier 0 zonder herberekening. Daarna één keer de hele stroom in Mollie-testmodus op een staging-omgeving.

## 4. Wat eruit kan en wat moet blijven

**Eruit:** `users.tier` met `NULL`-fallback en code `vip` (`server.js:95`, `:250`, `:291`, `admin.js:29`); beheer die `tier`
direct zet (`admin.js:183-188`); `__TIER__` als bron van voordelen; de zes keer "Betalen kan nog niet"; RTP per lidmaatschap
in `lid-data.js:61-66`; `maakAbonnement`/`wijzigAbonnement` uit de adapter; `lid_toekenning` (opgaan in `lid_periode`).
**Blijven:** de adapter met `nep`; webhook die zelf ophaalt; `webhook_events`; eigen prijs per abonnement; `plannen` in de
database; herberekende `tier` en `tier_tot` op `accounts`; serverpoort op `/stad`; de menukaart en prijzen inclusief btw.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Provider: Mollie**, zelf btw (21% NL zolang EU-buitenland onder €10.000). Goedkoopst met iDEAL, geen vaste kosten,
   Nederlandse ondersteuning, Wero-overstap geregeld. *Risico als niet:* Paddle of Lemon Squeezy kosten ±€0,50 per
   betaling extra en hebben geen iDEAL; Stripe kan ook (adapter is klaar), maar geeft hier geen voordeel.
2. **Fasering: los kopen eerst, abonnement 2 tot 4 weken later.** *Risico als niet:* de lancering wacht op de lastigste
   stroom (machtigingen, mislukte incasso's, terugboekingen), en een fout daarin raakt meteen betalende spelers.
3. **Wij plannen de incasso, niet de provider** (taak met `incasso_op`, 3 dagen vóór het einde). *Risico als niet:* twee
   bronnen van waarheid, geen meldingen over abonnementen bij Mollie, onbekende betaal-id's, en spelers die na een
   geslaagde incasso toch even gratis worden.
4. **Eén tabel `lid_periode` voor alle bronnen**, tier = hoogste lopende periode. *Risico als niet:* `herbereken` moet
   abonnementen, coulance, toekenningen en codes apart afwegen; fouten daar geven gratis VIP of boze betalers.
5. **Zonder contract lanceren in fase 0**: menukaart met prijzen, cadeaucodes (uniek, eenmalig, gehasht) en toekennen
   door beheer; geen handmatige verkoop. *Risico als niet:* óf de lancering wacht op een contract, óf er gaat geld om
   zonder bewijs, btw-administratie en opzegregeling.

## Bronnen

- Mollie, Pricing: https://www.mollie.com/pricing
- Mollie, Recurring payments: https://docs.mollie.com/payments/recurring
- Mollie, Next-gen webhooks: https://docs.mollie.com/reference/webhooks-new
- Stripe, Tarieven (NL): https://stripe.com/de-nl/pricing
- Stripe, Managed Payments pricing: https://support.stripe.com/questions/managed-payments-pricing
- Stripe, Receive Stripe events in your webhook endpoint: https://docs.stripe.com/webhooks
- Paddle, Pricing: https://www.paddle.com/pricing
- CM.com, iDEAL naar Wero, wat merchants moeten weten: https://www.cm.com/nl-nl/blog/ideal-naar-wero-wat-merchants-moeten-weten-over-de-transitie/
- Belastingdienst, Ik lever diensten aan particulieren in de EU: https://www.belastingdienst.nl/wps/wcm/connect/nl/btw/content/btw-diensten-particulieren
- Ondernemersplein, Webshops moeten een herroepingsknop hebben: https://ondernemersplein.overheid.nl/wetswijzigingen/webshops-moeten-een-herroepingsknop-hebben/
- ACM, Online afgesloten abonnement moet je online kunnen opzeggen: https://www.acm.nl/nl/publicaties/acm-online-afgesloten-abonnement-moet-je-online-kunnen-opzeggen
- Betaalvereniging, Consumentenbeschermende maatregelen incasso: https://www.betaalvereniging.nl/wp-content/uploads/2025/09/Consumentenbeschermende-maatregelen-incasso-informatie-voor-consumenten.pdf
