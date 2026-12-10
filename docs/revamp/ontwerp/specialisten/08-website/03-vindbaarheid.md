# 08-website · Specialist 03: vindbaarheid

Advies bij `docs/revamp/ontwerp/08-website-teksten.md` (verder "ontwerp 08", vooral §2 en §7), inventaris 08 §1.2 en
ontwerp 02-techniek §2, §8.5 en §9. Gelezen in de code: `server.js:308-428` (`page()`, `sendPage`, `ROUTE_META`,
`routeMeta`, robots, sitemap, doorverwijzingen), `public/index.html:1-40` (kop), `landing.js:114-117`, `scripts/lp-build.js`.

## 1. Wat de beste praktijk is, toegespitst op Onderwereld

1. **Inhoud in de HTML, niet in de browser.** Google noemt dynamic rendering een noodoplossing en raadt server- of
   statische rendering aan; web.dev: statisch renderen geeft de snelste eerste weergave en de laagste INP, zolang er weinig
   script is. Onze tabs veranderen alleen bij een deploy, dus: bij het opstarten renderen, in het geheugen bewaren, uit het
   geheugen serveren. Deelvoorbeelden (WhatsApp, Discord, Facebook) voeren nooit JavaScript uit: wat niet in de HTML staat,
   bestaat voor hen niet.
2. **Eén adres per stuk inhoud, en de server zegt welk.** Een permanente doorverwijzing aan de serverkant (301/308) is het
   sterkste signaal voor het canonieke adres; JavaScript-doorverwijzingen zijn een laatste redmiddel.
3. **Titels**: uniek per pagina, kort, geen sjabloontekst, merknaam aan begin of eind; dezelfde taal als de pagina. Google
   kan de titel herschrijven met de `<h1>` of linkteksten, dus `<title>`, `<h1>` en `og:title` moeten hetzelfde verhaal vertellen.
4. **Sitemap**: alleen indexeerbare, canonieke adressen met status 200. Google leest `lastmod` alleen als die consequent
   klopt en negeert `changefreq` en `priority`; de ping-aanroep bestaat sinds 2023 niet meer.
5. **Gestructureerde gegevens alleen voor wat waar is.** Een `SoftwareApplication`-resultaat met sterren vraagt `review` of
   `aggregateRating`; `VideoGame` alleen geeft geen rijk resultaat. Verzonnen of zelf samengestelde beoordelingen leveren
   een handmatige maatregel op. FAQ-resultaten verschijnen sinds 7 mei 2026 helemaal niet meer. Wat wel werkt: `WebSite`
   voor de sitenaam (ook op een subdomein als `mob.lunxa.com`), `Organization` voor het logo, kruimelpad op desktop.
6. **Taal en regio**: Google bepaalt de taal uit de zichtbare tekst en negeert `lang` en geo-metatags; een Nederlandstalige
   site met euro's en Nederlandse plaatsen is vanzelf "Nederland". Geen `hreflang` nodig (er is maar één taal).
7. **Delen**: WhatsApp toont een groot voorbeeld als `og:image` een absoluut adres is, kleiner dan 600 KB, minstens 300 px
   breed, en als de `<head>` binnen de eerste 300 KB van de HTML staat. 1200 × 630 is de maat die overal goed gaat.
8. **Snelheid** telt mee via Core Web Vitals (LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1 op het 75e percentiel), als één signaal
   naast vele. Het grootste voordeel is niet de positie maar dat een trage telefoonpagina bezoekers kost.
9. **Meten zonder volgcookies**: analytische meting met weinig gevolgen voor de privacy mag zonder toestemming, mits je het
   vermeldt. Tellen op de server, zonder cookie, zonder IP en zonder ID, valt daar ruim binnen.
10. **Misdaad en casino**: SafeSearch filtert expliciete seks en gruwel, geen fictieve misdaad of spelgeld. Voor
    advertenties is het anders: Google Ads rekent "social casino games" onder het beleid voor kansspelen en spellen, met
    certificering per land. Wie ooit adverteert, adverteert dus het misdaadspel, niet het casino.

Bronnen (allemaal gelezen op 10 december 2026):
- Google, *Dynamic rendering as a workaround*: https://developers.google.com/search/docs/crawling-indexing/javascript/dynamic-rendering
- web.dev, *Rendering on the Web*: https://web.dev/articles/rendering-on-the-web
- Google, *Redirects and Google Search*: https://developers.google.com/search/docs/crawling-indexing/301-redirects
- Google, *Influencing your title links*: https://developers.google.com/search/docs/appearance/title-link?hl=en&rd=1
- Google, *Software app (SoftwareApplication) structured data*: https://developers.google.com/search/docs/appearance/structured-data/software-app?authuser=4
- Google, *Review snippet structured data* (zelf geschreven en nep-beoordelingen): https://developers.google.com/search/docs/advanced/structured-data/review-snippet
- Search Engine Journal, *Google drops FAQ rich results* (2026): https://www.searchenginejournal.com/google-drops-faq-rich-results-from-search/574429/
- Google, *Provide a site name to Google Search*: https://developers.google.com/search/docs/appearance/site-names?authuser=9
- Google, *Managing multi-regional and multilingual sites*: https://developers.google.com/search/docs/advanced/crawling/managing-multi-regional-sites
- Google, *Sitemaps ping endpoint is going away* (2023): https://developers.google.com/search/blog/2023/06/sitemaps-lastmod-ping
- Google, *Understanding Core Web Vitals and Google search results*: https://developers.google.com/search/docs/appearance/core-web-vitals
- Meta, *WhatsApp link previews*: https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/
- ACM, *Regels voor het gebruik van cookies*: https://www.acm.nl/nl/onderwerpen/verkoopmethode/webwinkels/regels-voor-het-gebruik-van-cookies/
- Ondernemersplein (KVK/overheid), *Gebruik van cookies op uw website*: https://ondernemersplein.overheid.nl/wetten-en-regels/gebruik-van-cookies-op-uw-website/
- IndexNow, *Documentation*: https://www.indexnow.org/documentation
- Google Ads, *Gambling and Games: Social Casino Games Policy Clarification* (okt. 2025): https://support.google.com/adspolicy/answer/16641934?hl=en
- Vercel, *satori* (HTML naar SVG zonder browser): https://github.com/vercel/satori/

## 2. Toets: wat is goed, wat is fout of zwak

**Goed in de huidige code**
- Titels, beschrijvingen, canonical en robots komen van de server, met getallen uit de code (`server.js:346-376`).
- Voorpagina en `/lidmaatschap` zijn al volledig server-gerenderd; `lang="nl"`, `og:locale nl_NL` en
  `twitter:card` staan goed (`index.html:2, 21, 29`).
- 301 voor `/index.html` en `/casino/zoete-buit` (`server.js:390, 412`); 404 met echte statuscode en noindex (`:425-428`).
- `/start` is noindex met canonical `/` (`:379`). Geen trackers, fonts van eigen server op de site.

**Fout of zwak in de code**
- Onderpagina's zijn lege hulzen (inv. 08 §1.1); `landing.js:114-117` overschrijft titel, beschrijving en canonical in de
  browser, met foute getallen ("Negen plekken"). Na de herbouw mag geen script nog `document.title` of metatags zetten.
- Hoofdletters en een slash aan het eind geven 200 met dezelfde inhoud (`server.js:413` maakt er alleen intern kleine
  letters van). Dat moet een 301 zijn.
- Geen controle op de host: het Railway-adres (`*.up.railway.app`) serveert dezelfde site zonder doorverwijzing.
  Lokale en testomgevingen hebben robots `index,follow`.
- Eén `og.jpg` voor alles, met een vaste alt-tekst (`index.html:25-28`), en zonder versie in het adres: WhatsApp en
  Facebook houden een oud beeld dagen vast.
- `HOME_LD` (`server.js:387-389`) is `VideoGame` alleen (geen rijk resultaat), met `price: 0` dat na de lancering half klopt.
- Sitemap zonder `lastmod`; terugval op verzonnen getallen als `vm` faalt (`:334`) komt zo in titels terecht.
- `/game`, `/stad`, `/verhaal` staan in robots.txt én krijgen noindex: Google ziet de noindex dan nooit. Voor pagina's
  achter een login is dat aanvaardbaar, maar niet voor pagina's die we echt uit de index willen houden (zie 3.4).

**In het concept-ontwerp 08**
- Goed: acht tabs als echte pagina's (§1.1), alles van de server (§1.2), titels ≤ 60 en beschrijvingen 120-160 met de
  merknaam achteraan (§7.1), per tab een eigen deelbeeld (§7.2), `site-check.js` in `npm test` (§9).
- **Fout**: §7.4 sluit `/inloggen`, `/registreren`, `/wachtwoord-*` uit in robots.txt én wil ze noindex. Dat spreekt
  elkaar tegen: een geblokkeerd adres kan zonder tekst in de index komen als iemand ernaar linkt. Alleen noindex.
- **Achterhaald**: §7.3 `FAQPage` op `/hulp` en `/lidmaatschap` levert sinds mei 2026 niets meer op. Schrappen spaart werk.
- **Zwak**: `VideoGame` met `eligibleDuration` voor een maandprijs; goed is `UnitPriceSpecification` met `billingDuration`.
- **Zwak**: de titel "Onderwereld · Nederlands maffiaspel" is goed, maar de andere titels missen het woord "spel". De
  merknaam is een gewoon Nederlands woord dat elke dag in het misdaadnieuws staat. Wie "onderwereld" zoekt, krijgt
  nieuws over echte criminelen. Zonder "spel" of "maffiaspel" in de titels, de sitenaam en de linkteksten vindt niemand ons.
- **Ontbreekt**: host-doorverwijzing, test- en ontwikkelomgeving op noindex, `lastmod` met een echte bron, meten.
- **Botst met 02-techniek §8.5**: een nonce per verzoek in elk sjabloon maakt vooraf gerenderde HTML onmogelijk. Voor de
  sitepagina's geen inline scripts, dan is er ook geen nonce nodig (JSON-LD is een datablok en wordt niet uitgevoerd).

## 3. Aanbevelingen

### 3.1 Per tab: adres, titel en beschrijving

Regels voor adressen: kleine letters, Nederlands, woorden met `-`, geen accenten, geen `.html`, geen slash aan het eind,
geen datum. Titel ≤ 60 tekens met "spel" of het onderwerp vooraan; beschrijving 120-160 tekens, met de belangrijkste
belofte in de eerste 110 (telefoons kappen eerder af). Getallen tussen `{}` komen uit `feiten.js`. Gemeten met de
huidige waarden (€250, 20 rangen, 72 klussen, 11 spellen, 12 families): alle titels 31-46 tekens, beschrijvingen 127-149.

| Adres | Titel | Beschrijving |
|---|---|---|
| `/` | Onderwereld · Gratis maffiaspel in je browser | Begin met {startgeld} onder de Berlagebrug en klim in {rangen} rangen naar {rang_laatste}. Een gratis maffiaspel voor je telefoon en computer. 16+, alleen spelgeld. |
| `/spel` | Zo werkt het maffiaspel · Onderwereld | Speldagen, energie, {rangen} rangen, wit en zwart geld, je eigen personage en wat je kunt bezitten. Alles wat je moet weten voor je eerste klus. |
| `/pixelstad` | De Pixelstad: zelf door de stad · Onderwereld | Loop en rijd door een stad met stukjes Rotterdam, Utrecht en Amsterdam. Met gebouwen en missies die het klikspel niet heeft. Voor VIP en High roller. |
| `/verhaalmodus` | De Bezorger, de verhaalmodus · Onderwereld | Speel het verhaal van Luca, een pizzakoerier van zestien in de Westbuurt. Hoofdstuk 1 is gratis, daarna speel je verder met VIP of High roller. |
| `/misdaden` | Alle {klussen} klussen en misdaden · Onderwereld | Van bedelen bij Centraal tot een bankoverval. Per rang zie je wat je kunt doen, wat het oplevert en wat er gebeurt als je gepakt wordt. |
| `/casino` | Casinospellen met spelgeld · Onderwereld | {spellen} casinospellen met spelgeld, van roulette tot blackjack. Je kunt geen echt geld inzetten, winnen of opnemen. Het casino is alleen voor 18+. |
| `/casino/<spel>` | {spel}: regels en uitbetaling · Onderwereld | {spel} in Onderwereld: de regels, {korte uitleg} en wat elke uitkomst uitbetaalt. Gemiddeld {rtp}% terug. Alleen spelgeld, 18+. |
| `/families` | De {families} families en hun rangen · Onderwereld | Sluit je aan bij een van de {families} families, klim van {famrang_eerste} tot {famrang_laatste} en doe elke speldag samen de grote klus. |
| `/families/<id>` | {familie}: familie in Onderwereld | {beschrijving familie, ingekort tot 110} Binnenkomen vanaf {rang}. |
| `/lidmaatschap` | Gratis, VIP of High roller · Onderwereld | Het klikspel is gratis. VIP kost {prijs_vip} en High roller {prijs_hr} per maand. Zie wat je krijgt, hoe je betaalt en hoe je opzegt. |
| `/hulp` | Hulp en veelgestelde vragen · Onderwereld | Antwoorden over beginnen, je account, betalen, opzeggen en de spelregels. Staat je vraag er niet bij? Stuur ons dan een bericht. |
| `/nieuws` | Nieuws en updates · Onderwereld | Wat er nieuw is in Onderwereld, steeds met datum: updates aan het spel, veranderingen in de regels en aankondigingen van onderhoud. |
| `/nieuws/<slug>` | {kop} · Onderwereld | eerste zin van het bericht (≤ 160) |
| `/contact`, `/spelregels`, `/privacy`, `/voorwaarden`, `/cookies` | zoals ontwerp 08 §7.1 | zoals §7.1 (korter dan 120 mag hier) |

`<h1>` = de kop van de banner en bevat het onderwerp van de titel ("Casinospellen met spelgeld", niet alleen "Tien
spellen"). De links in tabbalk en tegels zijn het woord van de tab; de voet linkt één keer naar "Onderwereld, het maffiaspel".

### 3.2 Woorden: wel en niet

| Wel (titels, beschrijvingen, koppen, alt) | Niet (in titels, beschrijvingen en alt; in lopende tekst alleen ontkennend) |
|---|---|
| maffiaspel, misdaadspel, browserspel, gratis spel, klussen | gokken, gokkast, online casino, echt geld winnen, inzet terug |
| casinospellen met spelgeld, spelgeld, nepgeld, 18+ | bonus, free spins, gratis spins, jackpot, uitbetalen (behalve "niet") |
| verzonnen families, Nederlandse steden en plekken | echte criminelen of zaken (Taghi, Mocro-maffia), echte merken (ook "Marktplaats" in `CRIMES`) |
| 16+, voor telefoon en computer | kinderen, kids, "voor iedereen"; en "Omerta" of andere concurrenten |

Reden: woorden uit de echte gokwereld trekken zoekers die echt geld willen, botsen met de 18+-boodschap en maken de site
voor adverteerders en betaalproviders een "kansspel". Uitleg hoe echte fraude werkt ("Hoi mam, nieuw nummer") nooit in
een titel of beschrijving. Deze lijst gaat als `VERBODEN_SEO` in `site-check.js`, naast de lijst uit ontwerp 08 §6.4.

### 3.3 Deelafbeeldingen zonder externe dienst

- Maak ze **bij de build, niet bij een verzoek**, met de Playwright die `scripts/lp-build.js --og` al gebruikt. Nieuwe
  route alleen bij `OW_DEV=1`: `/_og/<sleutel>` rendert een 1200 × 630-pagina (banner van de tab, donkere band van 120 px
  onderaan met logo, tabnaam en één regel). Het script fotografeert elke sleutel als JPEG kwaliteit 80.
- Sleutels: 8 tabs + `home` + 11 casinospellen + 12 families + `nieuws` + `algemeen` (rest) = 34 beelden van ±60-120 KB.
  Ze komen in de repo onder `public/img/og/<sleutel>.jpg`. Grens 300 KB (WhatsApp: 600 KB).
- Adres: `{SITE}/img/og/<sleutel>.jpg?v=<8 tekens sha256 van het bestand>`. Bij een nieuw beeld verandert het adres, dus
  WhatsApp en Facebook halen het opnieuw op.
- Kop per pagina: `og:image`, `og:image:width` 1200, `og:image:height` 630, `og:image:type image/jpeg`, `og:image:alt`
  (wat er echt op staat, uit dezelfde lijst als de banners), `og:type` (`website`, `article` voor nieuws), `og:title`,
  `og:description`, `og:url` = canonical, `twitter:card summary_large_image`. De `<head>` blijft onder 8 KB.
- Geen SVG als deelbeeld (WhatsApp en Facebook tonen het niet). Satori met resvg kan zonder browser, maar voegt twee
  pakketten toe en kan onze banners niet tekenen; niet nodig zolang de beelden alleen per versie veranderen.

### 3.4 Technische lijst voor de server (`server/routes/site.js`)

1. **Eén routetabel** als enige bron, ook voor de sitemap en de tests:
   ```js
   PAGINAS = [{ pad:'/casino', sleutel:'casino', titel, beschrijving, h1, og:'casino', ogAlt, kruimel:['Casino'],
                index:true, render: v.casino }, …]   // per casinospel en familie uitgevouwen uit de data
   ```
2. **Renderen bij het opstarten**: per pagina HTML, sha256, gzip 9 en brotli 11 in het geheugen (zelfde werk als de bundels,
   02-techniek §2.2). Antwoord met sterke ETag en `Cache-Control: public, max-age=300, stale-while-revalidate=86400`.
   Faalt het renderen van één pagina in productie, dan start de server niet (geen terugval op verzonnen getallen).
3. **Zelfde HTML voor iedereen**. "Verder spelen" in plaats van "Speel gratis" regelt `site.js` met een functioneel
   cookie `ow_in=1` (geen inhoud, alleen "er is een sessie"). Geen inline scripts op sitepagina's; `window.BRAND` en de
   `js`-klasse gaan naar `site.js`. Dan is er geen nonce nodig en blijft de CSP strikt (`script-src 'self'`).
4. **Normaliseren, in deze volgorde, elk één 301 (nooit een keten)**:
   - Host ≠ host van `SITE_URL` (Railway-adres, `www.`) → `SITE_URL` + pad. Niet voor `/api/gezond`.
   - Hoofdletters → kleine letters; slash aan het eind → zonder; `/index`, `/index.html` → `/`.
   - Oude adressen uit één tabel `OUD`: `/rangen` → `/spel#rangen`, `/training` → `/spel#training`,
     `/start` → `/registreren`, `/casino/zoete-buit` → `/casino/suikerbaron`, `/game.html` → `/game`,
     `/stad.html` → `/stad`, `/verhaal.html` → `/verhaal`, `/admin` → `/beheer`, `/?login=1` → `/inloggen`,
     `/?register=1` → `/registreren`. Elke latere hernoeming van een spel of familie (ontwerp 03, 01) komt in dezelfde tabel.
   - Onbekende querystrings op een sitepagina: gewoon 200, canonical zonder query.
5. **Canonical** = `SITE_URL + pad` uit de tabel, altijd absoluut, ook op noindex-pagina's.
6. **Robots per soort**:

   | Soort | `<meta robots>` / `X-Robots-Tag` | robots.txt |
   |---|---|---|
   | Tabs, onderpagina's, nieuws, juridisch, contact | `index,follow,max-image-preview:large` | toegestaan |
   | `/inloggen`, `/registreren`, `/wachtwoord-*`, `/e-mail-bevestigen`, `/account` | `noindex,follow` | **toegestaan** |
   | `/game`, `/stad` (302 naar `/registreren` zonder sessie), `/beheer`, `/api/` | `noindex` | `Disallow` |
   | `/verhaal` | `noindex` (bestaat) | `Disallow` (bestaat) |
   | 404, 500, onderhoud | `noindex` | n.v.t. |
   | Alles als `OW_OMGEVING` ≠ `productie` | `X-Robots-Tag: noindex, nofollow` op elk antwoord | `Disallow: /` |

   Spelersprofielen worden nooit een indexeerbare pagina (privacy).
7. **robots.txt**: `User-agent: *`, `Allow: /`, `Disallow: /api/`, `/beheer`, `/game`, `/stad`, `/verhaal`, en
   `Sitemap: {SITE}/sitemap.xml`. Nooit `/b/`, `/fonts/` of `/img/` blokkeren: Google moet css en beelden kunnen laden.
8. **sitemap.xml** uit `PAGINAS.filter(p => p.index)`, met `<lastmod>` per adres. Bron: tabel `site_pagina(pad, hash,
   gewijzigd_op)`; bij het opstarten krijgt een pad een nieuwe datum alleen als de hash van de gerenderde `<main>` veranderd
   is (een nieuwe deploy met dezelfde tekst verandert niets). Nieuws: de datum van het bericht. Geen `changefreq`, geen
   `priority`. Rond de 45 adressen; één bestand is genoeg.
9. **IndexNow** (Bing, Yandex en anderen; Google doet niet mee): sleutelbestand `/{sleutel}.txt` uit een omgevingsvariabele;
   na een deploy één POST met de adressen waarvan de hash veranderde. Google krijgt de sitemap via Search Console.
10. **Taal**: `<html lang="nl">`, `og:locale nl_NL`, `Content-Language: nl` als kop. Geen `hreflang`, geen
    doorverwijzing op taal of IP. Bedragen als "€ 4,99", datums als "10 december 2026".
11. **Snelheid** (sitepagina's, telefoon, 4× CPU-rem): HTML ≤ 30 KB brotli, ≤ 1 eigen script (`site.js` ≤ 15 KB, `defer`),
    1 stylesheet, 2 fonts vooraf geladen met `size-adjust`-terugval, bannerbeeld als `<picture>` AVIF/JPEG met `width`,
    `height` en `fetchpriority="high"` (nooit `loading="lazy"` boven de vouw), clips met `preload="none"`.
    Doel p75: LCP ≤ 2,0 s, INP ≤ 100 ms, CLS ≤ 0,05 (ruim onder Google's grenzen).
12. **Verificatie**: Search Console en Bing Webmaster Tools via een DNS-record, niet via een metatag of bestand.

### 3.5 Gestructureerde gegevens (voorbeeld voor `/`, één blok met `@graph`)

```json
{ "@context": "https://schema.org", "@graph": [
  { "@type": "WebSite", "@id": "{SITE}/#site", "url": "{SITE}/", "name": "Onderwereld",
    "alternateName": ["Onderwereld maffiaspel"], "inLanguage": "nl", "publisher": { "@id": "{SITE}/#org" } },
  { "@type": "Organization", "@id": "{SITE}/#org", "name": "{bedrijfsnaam}", "url": "{SITE}/",
    "logo": "{SITE}/icons/logo-512.png", "email": "{email_hulp}" },
  { "@type": "VideoGame", "@id": "{SITE}/#spel", "name": "Onderwereld", "url": "{SITE}/",
    "description": "{beschrijving van /}", "inLanguage": "nl", "genre": ["Misdaad", "Rollenspel"],
    "gamePlatform": ["Webbrowser", "Telefoon", "Computer"], "playMode": "SinglePlayer",
    "image": "{SITE}/img/og/home.jpg", "contentRating": "16+",
    "audience": { "@type": "PeopleAudience", "suggestedMinAge": 16 }, "publisher": { "@id": "{SITE}/#org" },
    "offers": [
      { "@type": "Offer", "name": "Gratis", "price": "0", "priceCurrency": "EUR" },
      { "@type": "Offer", "name": "VIP", "price": "{vip}", "priceCurrency": "EUR", "url": "{SITE}/lidmaatschap",
        "priceSpecification": { "@type": "UnitPriceSpecification", "price": "{vip}", "priceCurrency": "EUR",
          "billingDuration": "P1M", "valueAddedTaxIncluded": true } },
      { "@type": "Offer", "name": "High roller", "price": "{hr}", "…": "zelfde vorm" } ] } ] }
```

- **Nooit** `aggregateRating` of `review`, ook niet "uit de winkels" of van spelers die we zelf kiezen. Een test faalt erop.
- `Organization` pas als de eigenaar de bedrijfsgegevens heeft ingevuld (anders weglaten, geen plaatshouder).
- Tabs en onderpagina's: alleen `BreadcrumbList` (Onderwereld › Casino › Blackjack). Nieuws: `NewsArticle` met
  `datePublished`, `dateModified` en `author` = de organisatie. Geen `FAQPage`, geen `HowTo`.
- Niet co-typen als `MobileApplication` om toch sterren te krijgen: het is geen app en sterren hebben we niet.

### 3.6 Meten zonder volgcookies

| Wat | Hoe | Bewaard |
|---|---|---|
| Zoekwoorden, vertoningen, klikken, indexering, CWV uit Chrome | Search Console en Bing Webmaster Tools | bij hen |
| Bezoeken per pagina en per bron | middleware op GET van sitepagina's: `bron` = categorie van de `Referer`-host (google, bing, duckduckgo, ecosia, sociaal, intern, direct), `apparaat` grof uit de user-agent, bots apart | `site_teller(dag, pad, bron, apparaat, n)`; geen IP, cookie of ID |
| Campagnes en QR-codes | `?via=<waarde uit vaste lijst>`; canonical blijft zonder query | zelfde tabel, kolom `via` |
| Wat levert een pagina op | knoppen naar `/registreren?van=/casino`; het formulier stuurt `van` mee | `site_registratie(dag, van, n)`, niet bij het account |
| Snelheid bij echte bezoekers | `site.js` meet LCP, INP en CLS met `PerformanceObserver` en stuurt ze met `sendBeacon` naar `/api/meet` (zelfde route als 02-techniek §9) | p75 per pad per dag, ruwe waarden 7 dagen |

Een tab "Site" in `/beheer` toont per pad: bezoeken, uit zoekmachines, registraties per 100 bezoeken, p75 LCP/INP/CLS. De
cookiepagina zegt: "We tellen bezoeken per pagina zonder cookie en zonder je IP-adres op te slaan."

### 3.7 Controle in `npm test` (`tests/server/vindbaar.test.js`, `node:test`, server in het proces op poort 0)

1. Elke indexeerbare pagina: status 200, precies één `<title>`, `<h1>`, `meta description`, canonical = `SITE+pad`, robots
   `index`; titel ≤ 60 en uniek, beschrijving 120-160 en uniek (juridisch uitgezonderd); geen `{`, `[[` of `undefined`.
2. Inhoud zonder JavaScript: in `<main>` minstens 120 woorden en de tekst van de `<h1>`. (Vangt een lege huls.)
3. Deelkop: alle `og:`- en `twitter:`-tags aanwezig; het beeld bestaat, is JPEG 1200 × 630 (breedte en hoogte uit de
   SOF-marker lezen, geen pakket nodig), ≤ 300 KB; `?v=` klopt met de hash; `<head>` ≤ 8 KB.
4. Sitemap: geldige XML; elk adres = een indexeerbare pagina uit de tabel en omgekeerd; geen doorverwijzing of noindex
   erin; `lastmod` is een datum ≤ vandaag.
5. robots.txt: bevat de `Sitemap:`-regel; geen sitemap-adres en geen noindex-pagina valt onder een `Disallow` (behalve
   `/game`, `/stad`, `/verhaal`, `/beheer`); `/b/`, `/img/`, `/fonts/` niet geblokkeerd.
6. Doorverwijzingen: elke regel uit `OUD` geeft 301 naar een doel met 200; geen ketens; `/Casino/` → `/casino`; host
   `x.up.railway.app` → `SITE` (met `OW_OMGEVING=productie`); zonder productie heeft elk antwoord `X-Robots-Tag: noindex`.
7. JSON-LD: elk blok is geldige JSON met `@context https://schema.org`; nergens `aggregateRating`, `review`, `ratingValue`;
   prijzen gelijk aan `lid-data`; elk kruimelpad-adres staat in de sitemap.
8. Woorden: `VERBODEN_SEO` komt niet voor in titel, beschrijving, `og:image:alt` of `<h1>`; elke `/casino*`-pagina bevat
   "spelgeld" en "18+" in de zichtbare tekst.
9. Grootte: HTML na brotli ≤ 30 KB; hooguit één `<script src>`; geen `<script>` zonder `src` behalve `application/ld+json`;
   de sitebundel bevat geen `document.title`, `setAttribute('content'` of `history.pushState`.

Handmatig, één keer voor de lancering: Rich Results Test op `/`, `/casino/blackjack` en een nieuwsbericht; een link naar
elke tab plakken in WhatsApp en Discord; Search Console: sitemap indienen.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: `FAQPage` uit ontwerp 08 §7.3; de robots.txt-regels voor `/inloggen` en co. uit §7.4; `HOME_LD` als los
`VideoGame`; het ene `og.jpg`; titels en metatags zetten in de browser (`landing.js:114-117`); de terugval op verzonnen
getallen (`server.js:334`); `?login=1`-achtige adressen als ingang; de nonce op sitepagina's.

**Blijven**: titels en beschrijvingen van de server met getallen uit de code; 301 voor oude namen; noindex op `/start`,
spel en beheer; `lang="nl"` en `nl_NL`; fonts van eigen server; geen trackers en geen cookiebanner; de acht tabs als
echte pagina's; Playwright bij de build voor beelden.

## 5. Vijf beslispunten

1. **"Spel" in elke titel en een `alternateName` "Onderwereld maffiaspel".** Advies: ja. Risico als we het niet doen: de
   merknaam verdwijnt tussen het misdaadnieuws en alleen wie het adres kent, vindt de site.
2. **Sitepagina's vooraf renderen en zonder inline script (geen nonce).** Advies: ja, met de "Verder spelen"-knop via het
   cookie `ow_in`. Risico: elke pagina per verzoek renderen, hogere TTFB, en geen goede cache-headers.
3. **Familie-onderpagina's**: indexeren alleen als elke familie minstens ±150 woorden eigen tekst krijgt (verhaal, voordeel,
   eis, grote klus). Anders de twaalf pagina's samenvoegen in `/families#<id>` met een 301. Risico: twaalf dunne pagina's
   die Google als "zachte 404" ziet en die de rest van de site niet helpen.
4. **Casinopagina's indexeren met informatieve titels** ("regels en uitbetaling", nooit "gratis spelen") en de woordenlijst
   als test. Advies: ja. Risico: zoekers naar echt gokken landen op een 18+-pagina met nepgeld, en de site oogt voor
   adverteerders en betaalproviders als een gokwebsite.
5. **Meten op de server zonder cookies** (`site_teller`, `site_registratie`, RUM via `/api/meet`) plus Search Console.
   Advies: ja, vanaf de lancering. Risico: we weten niet welke tab spelers oplevert en of de site op telefoons traag is;
   of later alsnog een extern pakket met cookiebanner.
