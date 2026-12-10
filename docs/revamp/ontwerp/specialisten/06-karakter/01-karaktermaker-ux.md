# Specialist 06-karakter/01: de karaktermaker (verloop, bediening, voorbeeld, naam)

Specialisme: karaktermakers in spellen. Gelezen: BRIEF, 00-koers, inventaris 05, concept 06 (§1, §5, §9), 03-ui/09 (§3.1),
`public/js/karakter.js` (maker, `rnd()` :310, 3D-voorbeeld :315-329), de proef (`proef-persoon/persoon-proef.html`, shots 01-04),
de huidige schermen `/tmp/claude-0/kar-shots/01..07` en de proto `karakter-390/1440`. Eén meting: `Persoon.svg()` uit de proef
maakt in node een heel lichaam in **1,25 ms** (buste 0,88 ms), maar de tekening is **±37 kB SVG** met patronen en knippaden.
Het maken van de string is dus niet het probleem; het tekenen door de browser wel (zie 3.4).

## 1. Wat de beste praktijk is

1. **Begin bij een kant-en-klaar persoon, verfijn daarna.** Spelers zonder tekenoog lopen vast op losse onderdelen en op namen
   als "kaak" of "oogvorm"; ze slagen wel met voorbeelden, willekeurig en ongedaan maken, en een eenvoudige en een uitgebreide
   stand (Game Developer, bron 1). Mii Maker laat je kiezen uit een paar voorstellen en dan pas bijstellen (bron 8).
2. **Plaatjes, geen schuifjes.** Larian liet schuifjes weg omdat zwaar verschoven gezichten "uiteindelijk op elkaar lijken" en
   karakterloos worden; ze gebruiken voorgetekende gezichten (bronnen 2, 3). Mii en Destiny tonen vormen als duidelijke
   pictogrammen, zodat het verschil in één blik zichtbaar is (bron 5).
3. **Grof naar fijn, en weinig tegelijk.** Blizzard bracht de maker van vijf naar drie groepen, zette haar bij het gezicht "omdat
   spelers dat eerst veranderen", toont een voorbeeld al bij aanwijzen, houdt de pop in het midden en zoomt in bij het gezicht.
   Nieuwe spelers krijgen bij willekeurig geen tatoeages of hoofddeksels die het gezicht verbergen, en een tip dat het later nog
   kan, omdat angst om het "definitief" te maken in tests veel voorkwam (bron 4).
4. **Keuzestress begint rond zeven opties**, vooral bij nieuwkomers en bij keuzes die vast lijken. Groeperen, een startset en
   later kunnen wijzigen helpen (bron 6). Een eerste personage hoort in minuten klaar te zijn (bron 7).
5. **Bediening van het voorbeeld moet vanzelf spreken**: draaien met slepen, kunnen inzoomen, eerlijk licht op donkere huid.
   Cyberpunk 2077 kreeg kritiek op draaien met rare toetsen, geen zoom, blauw licht dat donkere huid paars maakt en dat je
   uiterlijk nooit meer kon veranderen (bron 9).
6. **Duim en tikdoel**: minstens 1 × 1 cm (± 44-48 px) per tikdoel (bron 10); de hoofdbediening onderin, waar de duim komt.
7. **Direct reageren**: een tik moet binnen 200 ms zichtbaar resultaat geven (INP "goed"); doe in de klik alleen wat voor het
   volgende beeld nodig is, de rest erna, en houd de DOM klein (bron 11).
8. **Namen controleren**: eerst normaliseren (hoofdletters, tekens, cijfers als letters), dan een zwarte en een witte lijst;
   let op het "Scunthorpe-probleem" (onschuldige namen die een vies stukje bevatten). De server beslist, de browser waarschuwt
   alvast (bron 12). Nederlandse lijst als basis: `naughty-words` (LDNOOBW, met `nl`, bron 13), aangevuld met ziektescheldwoorden.

## 2. Toets

**Huidige maker (karakter.js, shots 01-05).** Goed: groot voorbeeld dat meteen meeloopt; miniaturen met je eigen gezicht bij
kapsel, uitstraling, mond en baard; dobbelsteen; het 3D-voorbeeld in de stad draait vanzelf en respecteert
`prefers-reduced-motion` (:319, :324). Fout of zwak:
- Eén lange kolom met zeven groepen (shot 01, 02): het voelt als een formulier en op de telefoon raakt het voorbeeld uit beeld.
- Kleuren hebben geen naam tot je ze kiest; mondvarianten zijn in de miniatuur niet te onderscheiden (shot 02).
- Geen ongedaan maken, geen slotjes; `rnd()` (:310) vervangt alles in één keer zonder weg terug.
- Het voorbeeld stopt bij de borst; heel lichaam pas bij stap 2. Geen naam, geen draaien in het klikspel.
- Stap 2 heeft een grijze hoofdknop "Kies een outfit" zonder uitleg (shot 05), op een venster zonder uitweg.

**Concept 06 §5.** Goed: één model met vaste paletten (veilig, korte cachesleutel); kapsels niet op slot per figuur, alleen
gesorteerd; miniaturen met je eigen hoofd; willekeurig met slotjes en 20 stappen ongedaan; 24 uur gratis wijzigen; kapper,
kliniek en tatoeëerder; geen stem; houding wel. De proef ziet er goed uit (shot 01, 04): de stijl draagt de maker. Zwak:
- **Te veel groepen**: Lichaam 6, Gezicht 10 (ogen telt dubbel), Haar 5, Kenmerken 7, Wie ben je 3 = **31 groepen**. Gezicht
  alleen al is een formulier van tien vragen met vaktermen (kaak, oogvorm, oren), precies wat bron 1 en 2 afraden.
- **Volgorde**: Gezicht vóór Haar. Haar is het grootste herkenningsteken op 24 en 48 px en in 3D op afstand; gezichtsdetails
  zie je bijna alleen in de maker. Grof naar fijn betekent: lijf, haar, gezicht, kenmerken.
- **Zes verplichte stappen zonder sluitknop** vóór de eerste klus botst met 03-ui/09 §3.1 en met bron 4 en 7.
- **Achtergrond en startoutfit in stap 5**: een keuze met bonus en nadeel voordat je weet wat vluchten of buit is. Eens met
  03-ui: na de eerste vlucht.
- **Lengte** (5 standen) is in 2D maar ±4%: een keuze die je niet ziet. **Baardkleur 13** en **tint 4** zijn eigen groepen
  terwijl ze bij haarkleur horen. **Oren 3** vallen bijna altijd onder het haar.
- Telefoon: "voorbeeld 40% bovenaan, keuzes scrollen eronder" zegt niet dat het voorbeeld blijft staan; zonder `sticky` scrolt
  het weg. 3D "op verzoek" in het klikspel laadt three.js in een scherm dat juist snel moet zijn.
- **Bijnaam**: 2-16 tekens en een scheldwoordfilter, maar niets over bezet, normaliseren of voorstellen.
- Draaien (voor/zij/achter) hangt af van de zij- en achterkant van de tekenaar, die in de proef nog ontbreken (concept §4).

## 3. Aanbevelingen

### 3.1 Het verloop

```
Nieuw account ─▶ A "Wie ben jij?" ──[Zo ga ik de straat op]──▶ eerste klus
                    │  └─[Alles aanpassen]─▶ B Maker: 1 Lijf · 2 Haar · 3 Gezicht · 4 Kenmerken · 5 Naam ─▶ terug naar A
Later: Jij › Uiterlijk ─▶ B (gratis tot 24 u na maken, daarna alleen gratis groepen)
Stad/klikspel: Kapper ─▶ B in stand "kapper" (alleen Haar) · Kliniek ─▶ "kliniek" (Gezicht, Lijf) · Tatoeëerder ─▶ "tattoo"
Na de eerste vlucht (01-spel/09): Achtergrond kiezen (eigen scherm, niet in de maker)
```
De stappen in B zijn tabs: vrij springen, geen verplichte volgorde, "Volgende" is alleen een gemak. Het voorbeeld zoomt mee:
Lijf = heel lichaam, Haar = buste, Gezicht = hoofd, Kenmerken = de plek van het gekozen kenmerk, Naam = heel lichaam dat één
keer rond draait (bij `reduced-motion` niet).

### 3.2 Schetsen

**A. "Wie ben jij?" op 390 × 844** (past zonder scrollen in ±700 px zichtbare hoogte; hoofdknop altijd actief)
```
┌──────────────────────────────────┐
│ Wie ben jij?            [↶] [🎲] │ 48   ↶ = vorige persoon, 🎲 = willekeurig
│ ┌──────────────────────────────┐ │
│ │        pop, heel lichaam     │ │ 300  slepen = draaien (4 kanten), dubbeltik = buste
│ │      · voor  zij  achter ·   │ │
│ └──────────────────────────────┘ │
│ [P1][P2][P3][P4][P5][P6][P7][P8]→│ 80   voorbeelden, horizontaal; laatste tegel "8 andere"
│ ( Huid | Haar | Haarkleur )      │ 44   één rij tegels tegelijk
│ ● ● ● ● ● ● ● ● ● ● ● ●  →      │ 60   12 huidtinten, 48 px
│ Naam [ Kees de Mol      ][🎲] ✓  │ 52   vooraf ingevuld met een vrije naam
│ [      Alles aanpassen         ] │ 48
│ [   Zo ga ik de straat op      ] │ 56   vast onderaan (sticky)
│ Tot morgen 14:05 alles gratis te veranderen.
└──────────────────────────────────┘
```
**A op 1440 × 900**
```
┌───────────────────────────────────────────────────────────────────────────────────────┐
│ Wie ben jij?                                                       [↶ Vorige] [🎲]      │
│ Kies iemand om mee te beginnen   │                               │ Huid  ●●●●●●●●●●●●   │
│ [P1 ] [P2 ] [P3 ] [P4 ]  120 px  │    pop heel, 620 px hoog      │ Haar  [h][h][h][h]   │
│ [P5 ] [P6 ] [P7 ] [P8 ]          │    slepen of ◀ ▶ = draaien    │       [h][h][h][h]   │
│ [🎲 Nog 8 andere]                │    voor · driekwart · zij ·   │ Kleur ●●●●●●●●●●●●   │
│ Aanwijzen = voorbeeld op de pop  │    achter                     │ Naam [Kees de Mol] ✓ │
│                                  │                               │ [Alles aanpassen]    │
│                                  │                               │ [Zo ga ik de straat op]
└───────────────────────────────────────────────────────────────────────────────────────┘
```
**B. Maker, stap Haar, op 390** (voorbeeld `sticky`, alleen het tegelvak scrolt, bediening in de duimzone)
```
┌──────────────────────────────────┐
│ ✕  Lijf ✓  Haar●  Gezicht  Kenm…  │ 44   stappen als tabs, horizontaal scrollbaar
│ ┌──────────────────────────────┐ │
│ │       buste, ingezoomd       │ │ 280  sticky; slepen = draaien
│ └──────────────────────────────┘ │
│ (Kapsel)(Haarkleur)(Baard)        │ 44   groepchips; 🔒 in de chip als vastgezet
│ Kapsel · Fade          [🔓 Vast]  │ 44   naam van de keuze altijd zichtbaar
│ [h ][h ][h ][h ]                  │      tegels 80 × 80, eigen hoofd met dat kapsel
│ [h ][h ][h ][h ]                  │      max 12 zichtbaar, dan [Alle 24]
│ [h ][h ][h ][Alle 24]             │
│ [↶][↷]     [🎲 Haar]   [Gezicht →]│ 64   vaste balk onderaan, tikdoelen ≥ 48 px
└──────────────────────────────────┘
```
**B op 1440**
```
┌───────────────────────────────────────────────────────────────────────────────────────┐
│ Maak je persoon        [↶ Ongedaan] [↷ Opnieuw] [🎲 Alles willekeurig]           [✕]  │
├─────────────────┬────────────────────────────────────┬────────────────────────────────┤
│ 1 Lijf        ✓ │                                    │ Kapsel · Fade        [🔓 Vast] │
│ 2 Haar        ● │       pop 640 px (buste bij Haar)  │ [h][h][h][h][h][h]   96 px     │
│   Kapsel        │                                    │ [h][h][h][h][h][h]  [Alle 24]  │
│   Haarkleur     │                                    │ Haarkleur · Bruin    [🔓 Vast] │
│   Baard         │  ◀ voor · driekwart · zij · achter ▶│ ●●●●●●●●●●●●  effect ○○○○     │
│ 3 Gezicht       │  ( heel | buste | hoofd )          │ Baard · Geen         [🔓 Vast] │
│ 4 Kenmerken     │                                    │ [h][h][h][h][h][h][h][h][h]    │
│ 5 Naam          │                                    │         [🎲 Haar] [Gezicht →]  │
└─────────────────┴────────────────────────────────────┴────────────────────────────────┘
```
Toetsen op 1440: pijltjes door de tegels, Enter kiest, Ctrl+Z / Ctrl+Shift+Z, R = willekeurig deze stap, ◀ ▶ = draaien.
Aanwijzen met de muis toont de keuze op de pop na 120 ms; weg = terug (bron 4). Geen aanwijsvoorbeeld op aanraakschermen.

**B, stap 5 Naam en klaar** (390; op 1440 dezelfde inhoud in de rechterkolom)
```
│ ┌──────────────────────────────┐ │
│ │ pop heel, draait één keer    │ │ 280
│ └──────────────────────────────┘ │
│ Je straatnaam                     │
│ [ Kees de Mol           ][🎲]     │ 52   ✓ Vrij · of: Die naam is al van iemand anders.
│ (Stille Kees)(Kees van Zuid)(…)   │ 44   drie vrije voorstellen als de naam bezet is
│ Lijf ✎ · Haar ✎ · Gezicht ✎ · Kenmerken ✎  (tik = terug naar die stap)
│ [↶][↷]                  [Klaar]   │ 64   Klaar = terug naar A met deze persoon
```
**Kapper op 390** (zelfde onderdeel, stand "kapper"; op 1440 als B met alleen "Haar" in de linkerkolom)
```
│ Kapsalon De Schaar            ✕   │
│ ┌──────────────────────────────┐ │
│ │ buste        [houd: vóór]    │ │ 280  ingedrukt houden = oude look
│ └──────────────────────────────┘ │
│ (Kapsel)(Haarkleur)(Baard)        │
│ [h][h][h][h] …                    │
│ [↶][↷]        [Afrekenen € 400]   │ 64   pas actief na een wijziging; "Gratis" in de eerste 24 u
```
Weggaan zonder afrekenen verandert niets. In de stad pauzeert de wereld, zoals nu (karakter.js:335).

### 3.3 De keuzes per stap

Regel: **per groep hooguit 12 tegels in beeld** (drie rijen van vier op de telefoon), grotere sets achter "Alle N"; **per stap
hooguit vier groepen open**, de rest onder "Details". Zichtbaar standaard: 18 groepen; met Details 28.

| Stap (camera) | Groep | Opties | Tegel | Opmerking |
|---|---|---|---|---|
| A Wie ben jij? (heel) | Voorbeelden | 8 + "8 andere" | hele pop 64 × 80 | zie 3.5 |
| | Huid / Haar / Haarkleur | 12 / 12 van je figuur / 12 | bol / hoofd / bol | één rij tegelijk |
| 1 Lijf (heel) | Figuur | 3 | silhouet | woorden: "Smaller", "Breder", "Ertussenin"; bepaalt basismaten en volgorde van kapsels |
| | Huid | 12 | bol 48 px + naam | voorbeeld in neutraal warm licht, niet blauw (bron 9) |
| | Bouw | 4 | silhouet | |
| | Leeftijd | 4 | hoofd | |
| | Details: lengte 5, houding 3 | | meetlat / silhouet | bij lengte verschijnt een deurpost achter de pop als maat |
| 2 Haar (buste) | Kapsel | 24 (12 + Alle 24) | hoofd | eerste 12 passen bij je figuur |
| | Haarkleur | 12 + effect 4 (geen, uitgroei, punten, grijze slapen) | bol, effect als chip | tint is geen eigen groep meer |
| | Baard | 9 | hoofd | |
| | Baardkleur | schakelaar "zelfde als haar", anders 12 bollen | | geen eigen groep |
| 3 Gezicht (hoofd) | Gezicht | **12 kant-en-klare gezichten** (vorm, kaak, neus, oogvorm, wenkbrauw en mond samen) | hoofd | de BG3/Mii-aanpak: eerst een geheel, dan pas onderdelen |
| | Oogkleur | 8 | bol | |
| | Uitstraling | 4 | hoofd | |
| | Details: vorm 5, kaak 3, neus 5, oogvorm 4, wenkbrauw 5, mond 5, lipkleur 6 | | hoofd, uitsnede rond dat deel | kiezen in Details zet "Gezicht" op "Eigen" |
| 4 Kenmerken (plek) | Littekens, Tattoo, Huid (sproeten, moedervlek), Piercing, Gouden tand, Bril | elk "Geen" eerst | hoofd of arm | tattoo: eerst plek (7), dan motief (10); teller "3 van 6" |
| 5 Naam (heel, draait) | Straatnaam | vrij veld | | zie 3.6 |

Eruit uit de maker: **oren** (onder het haar onzichtbaar, kost tekenwerk in vier kanten), **achtergrond en startoutfit**
(na de eerste vlucht). Startkleding in de maker: T-shirt, spijkerbroek, sneakers; elk voorbeeld in een eigen kleur T-shirt.

### 3.4 Het voorbeeld hapert nooit

Budget (telefoon met 4× CPU-vertraging): tik → tegel gemarkeerd **≤ 50 ms** (alleen een CSS-klasse, bij `pointerdown`);
pop ververst **≤ 120 ms**; INP p75 **≤ 200 ms** (bron 11). Draaien en zoomen tekenen nooit opnieuw.
```js
let wil = null, bezig = false;                       // alleen de laatste wens telt
function kies(groep, waarde) {
  geschiedenis.duw(persoon); persoon = Persoon.schoon({...persoon, [groep]: waarde});
  tegelActief(groep, waarde);                          // meteen, ≤ 50 ms
  wil = persoon; if (!bezig) requestAnimationFrame(teken);
}
async function teken() {
  bezig = true; const p = wil; wil = null;
  const k = Persoon.sleutel(p, kant, beeld);
  let url = cache.get(k);                              // Map, max 40, op sleutel
  if (!url) { url = URL.createObjectURL(new Blob([Persoon.svg(Persoon.spec(p, START), {beeld, kant, lod:'hoog'})],
              {type:'image/svg+xml'})); cache.zet(k, url); }
  const img = achter; img.src = url; await img.decode(); // achter de schermen decoderen
  wissel(voor, achter);                                // oude pop blijft staan tot de nieuwe klaar is: geen flits
  bezig = false; if (wil) requestAnimationFrame(teken);// tussenliggende tikken overslaan
  setTimeout(() => vooruit(p), 0);                     // daarna: de andere 3 kanten in de cache
}
```
- Pop als `<img>` met vaste breedte en hoogte (geen verspringen), niet als inline-SVG in de pagina: de DOM blijft klein.
- **Draaien** = wisselen tussen vier vooraf gemaakte beelden (voor, driekwart, zij, achter), slepen klikt op de dichtstbijzijnde
  kant. Zoomen (heel, buste, hoofd) is een CSS-`transform` op hetzelfde beeld, met 200 ms overgang (niet bij `reduced-motion`).
- **Miniaturen**: `lod:'midden'`, gerasterd naar `<canvas>` op 2× via een wachtrij die per beeldje (`requestAnimationFrame`)
  hooguit 3 tegels maakt, eerst de zichtbare (`IntersectionObserver`). Tot dan een grijs silhouet in dezelfde maat. Cache per
  `sleutel+groep+waarde`; wijzig je huid, dan worden alleen de zichtbare tegels opnieuw gemaakt.
- Geen 3D in de maker van het klikspel. In de stad mag de maker het 3D-poppetje tonen met dezelfde regel: bouwen pas bij een
  nieuwe sleutel, nooit tijdens slepen.
- Toets (Playwright, één keer per bouw): 30 snelle tikken op kapsels binnen 3 s → geen lange taak > 100 ms, het laatste
  kapsel staat op de pop, geen leeg beeld tussendoor.

### 3.5 Ongedaan, willekeurig en voorbeelden

- **Ongedaan / Opnieuw**: stapel van 50 momentopnamen van `persoon` (klein object). Eén tik, één voorbeeld, één dobbelsteen
  = één stap. Na een dobbelsteen een melding "6 dingen veranderd · [Ongedaan maken]" (5 s). Op A heet het "Vorige persoon".
- **Slotjes**: per groep een knop "Vast" (44 × 44) naast de groepsnaam; een vastgezette groep krijgt 🔒 in zijn chip.
  Standaard niets vast. Dobbelsteen in de balk = alle open groepen van deze stap; "Alles willekeurig" (bovenaan, 1440; op de
  telefoon lang indrukken op 🎲) = alle stappen.
- **Willekeurig dat er goed uitziet**: neem een willekeurig voorbeeld als basis en verander dan de open groepen met de gewichten
  van concept §5.2. De eerste keer geen kenmerken, geen bril en geen wit of grijs haar onder leeftijd 2 (bron 4).
- **Acht voorbeelden** (startkleding, eigen kleur T-shirt). Spreiding vast, zodat elke speler zich ergens in herkent:

| # | Figuur, leeftijd | Huid | Haar | Baard | Gezicht |
|---|---|---|---|---|---|
| 1 | m, twintiger | h05 | fade, zwart | stoppels | rustig |
| 2 | v, dertiger | h08 | vlechten, zwart | | vrolijk |
| 3 | m, veertiger | h02 | zijscheiding, donkerblond | kortebaard | koel |
| 4 | v, twintiger | h03 | paardenstaart, koper, sproeten | | koel |
| 5 | m, dertiger | h11 | kaal | ringbaard | boos |
| 6 | n, twintiger | h06 | opgeschoren, platina | | rustig |
| 7 | v, vijftiger | h04 | bob, grijs | | rustig |
| 8 | m, twintiger | h09 | dreads, zwart | snor | vrolijk |

  "Nog 8 andere" maakt acht nieuwe met de willekeurig-regels, met minstens 2 van elke figuur en huid verspreid over 3 banden.

### 3.6 Naam: bezet en ongepast

- **Straatnaam** (publiek, ranglijst, familie, krant) staat los van de accountnaam (alleen om in te loggen). 3-16 tekens:
  letters (ook é, ë), cijfers, spatie, `'` en `-`; geen dubbele spatie; begint met een letter.
- **Vooraf ingevuld** met een vrije naam uit een generator (voornaam + "de" + dier/ding: "Kees de Mol"; bijvoeglijk + naam:
  "Stille Kees"; naam + "van" + wijk: "Kees van Zuid"), zodat de hoofdknop vanaf seconde één werkt.
- **Sleutel voor bezet**: `kleine letters → accenten weg → 0o 1i 3e 4a 5s 7t 8b @a $s → alleen a-z0-9`. "K3es de M0l" en
  "kees-demol" zijn dan dezelfde naam. Uniek op die sleutel in de database (unieke index).
- **Controle tijdens typen**: na 350 ms stilte `GET /api/straatnaam?n=…` → `{vrij:true}` of `{vrij:false, reden:'bezet'|
  'ongepast'|'gereserveerd', voorstel:[3 vrije namen]}`. Bij opslaan nog eens (gelijktijdig gekozen naam → 409 → voorstellen).
  Maximaal 20 checks per minuut per account.
- **Ongepast**: zwarte lijst NL + EN (bron 13) plus eigen NL-lijst (kanker, tering, tyfus, klere, scheldwoorden voor groepen),
  en **gereserveerd**: merknaam, "admin", "moderator", "politie", namen uit het verhaal en van vaste figuren (Mo, Luca),
  rangnamen. Zware woorden tellen als stukje in de sleutel, lichte alleen als heel woord; witte lijst voor bekende valse
  treffers (bron 12). Dezelfde lijst draait in de browser voor directe feedback, de server beslist.
- **Teksten**: "Vrij" (groen vinkje); "Die naam is al van iemand anders. Deze zijn nog vrij:"; "Die naam kunnen we niet
  toelaten. Kies een andere." (het woord niet herhalen); "Die naam is van het spel zelf."
- Later wijzigen: 1× per 30 dagen gratis (concept §5.4); de oude naam blijft 30 dagen gereserveerd voor jou.

### 3.7 Later aanpassen: kapper, kliniek, tatoeëerder

Eén onderdeel `PersoonMaker.open({stand, prijs})` met dezelfde opbouw als B; de stand bepaalt welke stappen open zijn:

| Stand | Stappen | Knop | Extra |
|---|---|---|---|
| `nieuw` | A, dan B | Zo ga ik de straat op | geen ✕ nodig: de knop werkt altijd |
| `uiterlijk` | B, alles | Opslaan (gratis tot 24 u) / daarna alleen gratis groepen: uitstraling, houding, bril | betaalde groepen tonen "bij de kapper" met een knop erheen |
| `kapper` | Haar | Afrekenen € X | ingedrukt houden op de pop = oude look |
| `kliniek` | Gezicht, Lijf (figuur, bouw), littekens | Afrekenen € X | zelfde |
| `tattoo` | Kenmerken: tattoo, piercing | € X per stuk, totaal in de knop | weghalen kost hetzelfde |

Prijzen uit `PERSOON_PRIJS` (concept §5.4). Lengte en leeftijd nooit. Afrekenen vraagt geen extra bevestiging; de knop
noemt het bedrag en ongedaan maken blijft tot je de zaak verlaat.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: de lange kolom met zeven groepen; de verplichte zes stappen vóór de eerste klus; de grijze knop zonder uitleg;
achtergrond en startoutfit in de maker; oren; baardkleur en tint als eigen groepen; lengte als hoofdkeuze; 3D in de maker van
het klikspel; `rnd()` zonder ongedaan; het 48 px-pixelportret naast de pop (één beeld is genoeg, het portret komt uit dezelfde
tekening).
**Blijven**: miniaturen met je eigen hoofd; groot voorbeeld dat meteen meeloopt; dobbelsteen; draaiend 3D-voorbeeld in de stad
met `reduced-motion`; vaste paletten; kapsels voor elk figuur; 24 uur gratis; kapper, kliniek, tatoeëerder als echte plekken.

## 5. Vijf beslispunten

1. **Ingang "Wie ben jij?" met acht voorbeelden, de volledige maker achter "Alles aanpassen" (3.1, eens met 03-ui/09).**
   Advies: ja. Risico als niet: de mooiste nieuwe functie wordt de grootste afhaakplek in minuut één.
2. **Volgorde Lijf, Haar, Gezicht, Kenmerken, Naam als vrije tabs; Gezicht begint met 12 kant-en-klare gezichten, onderdelen
   onder Details (3.3).** Advies: ja. Risico: tien vragen met vaktermen, gezichten die op elkaar lijken (bron 2), afhakers.
3. **Voorbeeld als `<img>` met dubbele buffer, vier vaste kanten, zoom via CSS, budget 50/120/200 ms en de 30-tikkentoets (3.4).**
   Advies: ja; de tekenaar heeft eerst zij, driekwart en achter nodig (bouwvolgorde 06 stap 3 vóór stap 4). Risico: een
   pop die flitst of achterloopt, juist het scherm waar de eigenaar "veel beter" wil zien.
4. **Straatnaam uniek op een genormaliseerde sleutel, vooraf ingevuld met een vrije naam, check tijdens typen en bij opslaan,
   NL-lijst plus gereserveerde namen (3.6).** Advies: ja. Risico: twee "Kees de Mol" op de ranglijst, "K4nker" in de krant,
   of een speler die vastloopt op een naamveld zonder voorstel.
5. **Eén maker-onderdeel met standen voor uiterlijk, kapper, kliniek en tatoeëerder, met voor/na en het bedrag in de knop
   (3.7).** Advies: ja. Risico: vier losse schermen die uit elkaar groeien, en geldafvoer die voelt als straf in plaats van een
   bezoek.

## Bronnen

1. Game Developer, *How to help non-professional players better customize their character faces?* https://www.gamedeveloper.com/design/how-to-help-non-professional-players-better-customize-their-character-faces-
2. 80.lv, *Larian explained why there are no face sliders in Baldur's Gate 3*: https://80.lv/articles/larian-explained-why-there-are-no-face-sliders-in-baldur-s-gate-3
3. Game Developer, *How the Baldur's Gate 3 character creator brings modern flair to old school fantasy*: https://www.gamedeveloper.com/art/building-an-inclusive-character-creator-for-the-fantasy-world-of-baldur-s-gate-3
4. *Shadowlands: An Inside Look at the Character Creation UI Redesign*: https://warcraft-secrets.com/news/shadowlands-an-inside-look-at-the-character-creation-ui-redesign
5. UX Collective, *The UX of Virtual Identity Systems*: https://uxdesign.cc/the-ux-of-virtual-identity-systems-584fd83f04ff
6. Game Developer, *Spoiled for choice: the psychology of choice overload in games*: https://www.gamedeveloper.com/design/spoiled-for-choice-the-psychology-of-choice-overload-in-games-and-how-to-avoid-it
7. Kotaku, *Character Creation Should Take 5 Minutes, No More, No Less*: https://kotaku.com/character-creation-should-take-5-minutes-no-more-no-l-1839135571
8. Iwata Asks, *How the Nintendo 3DS was made* (Mii Maker): https://iwataasks.nintendo.com/interviews/3ds/how-nintendo-3ds-made/4/1
9. Kotaku, *Cyberpunk 2077's Character Creator: The Kotaku Review*: https://kotaku.com/cyberpunk-2077-s-character-creator-the-kotaku-review-1845882374
10. NN/g, *Touch Targets on Touchscreens*: https://www.nngroup.com/articles/touch-target-size/
11. web.dev, *Optimize Interaction to Next Paint*: https://web.dev/articles/optimize-inp
12. Hutch, *Filtering profanity at Hutch*: https://www.hutch.io/blog/tech/filtering-profanity-at-hutch/
13. npm, *naughty-words* (LDNOOBW, met Nederlandse lijst): https://www.npmjs.com/package/naughty-words
