# Specialist 01-spel/02: energie, wachttijden en sessieontwerp

Vakgebied spel en economie van het klikspel. Gelezen: BRIEF, 00-koers, inventaris 01 (§1.3, §2, §3, §7), code in
`state.js`, `main.js`, `data.js`, `pages/verblijf.js`, `pages/bajes.js`, `pages/jailjobs.js`, `lid-data.js`.
Het concept-ontwerp `ontwerp/01-spel-economie.md` bestond nog niet toen ik dit schreef; ik toets dus de code en de
aanbevelingen in inventaris §9. Getallen hieronder zijn voorstellen die de econoom moet doorrekenen tegen buit en XP.

## 1. Beste praktijk, toegespitst op dit spel

1. **Eén ritme dat in een dag past.** Torn, het bekendste spel in dit genre, vult energie in 5 uur (5 per 15 min, max 100);
   donateurs krijgen max 150 en 5 per 10 min, dus +50% tempo voor ±$5 per maand. Nerve (voor misdaden) gaat 1 per 5 min.
   Candy Crush: 5 levens, 1 per 30 min, vol in 2,5 uur. Gemeen: de tank is pas na uren vol, zodat iemand die 3 tot 6 keer
   per dag kijkt niets verliest. Bij ons is de tank na **20 minuten** vol: dat dwingt om elke 20 minuten te kijken.
2. **Sessielengte.** GameAnalytics 2026: mobiele toppers (bovenste 25%) hebben sessies van ±5 min, 5 à 6 per dag, samen
   22-24 min per dag; op pc is de mediaan 18 min per sessie en 1,7 sessies per dag. Een browserspel dat op telefoon én pc
   draait mikt dus op **15-25 minuten per bezoek, 3-5 bezoeken per dag**, en moet ook een korte check van 2 minuten belonen.
3. **Nooit een harde muur.** Experts in de PocketGamer-rondvraag: alles wat voortgang stopt jaagt spelers weg; geef andere
   doelen of modi als de energie op is (Trials Frontier liet je eindeloos oefenen zonder brandstof). Een kale timer voelt
   erger dan een energiebalk. Energie moet in het verhaal passen (moe zijn, rust nemen), anders voelt het willekeurig.
4. **Afwezigheid belonen, niet straffen.** WoW maakte van een XP-straf voor lang spelen een "uitgerust"-bonus na een pauze:
   zelfde wiskunde, spelers waren tevreden in plaats van boos. Dat principe gebruiken we voor energie die anders verloren gaat.
5. **Geen spelen op afspraak.** Zagal, Björk en Lewis noemen het een donker patroon als het spel bepaalt wanneer je moet
   spelen (FarmVille: oogsten die verrotten). Bij ons: bendegevecht met 30 minuten reactietijd en dan 5 dagen ban.
   Timers mogen een reden geven om terug te komen, maar wegblijven mag nooit iets kosten wat je al had.
6. **Straffen met een uitweg en iets te doen.** Torn: cel 10 min tot uren, met borg (prijs × minuten × level), uitbreken door
   anderen, en in de cel kun je nog trainen en beleggen. Ziekenhuis: tijd eraf met verbandmiddelen, met een plafond per dag.
7. **Reistijd als keuze met prijs** (Torn: Mexico 24 min gewoon, 12 privé, 7 businessclass; verst 4 u 42). **Tijd hoort bij
   de server**: timers als formule over servertijd, uitgerekend bij terugkomst (zoals Clicker Heroes offline), koers §2.2/§2.5.

## 2. Toets van wat er nu is

**Goed**
- Eén factor voor wachttijden per lidmaatschap (`TIER_WAIT`, state.js:169): menukaart is al te bouwen.
- Werk in de cel haalt tot 40% van de straf af (`CEL_CUT`, bajes.js:8) en de wachttijd loopt vanaf de start (jailjobs.js).
- Energie laadt door in de cel en in het casino; een onderbroken rustbeurt geeft een evenredige wachttijd (verblijf.js:20).
- Gezocht in drie niveaus met onderduiken als uitweg (hits.js:75-104); ontspannen heeft echte keuzes (snel, echt, luxe).

**Fout of zwak**
1. **Rusten vult de tank helemaal, elke 2,5 tot 5 minuten** (`stayTarget` geeft `e:EN_MAX`, verblijf.js:11; `HOMES.cd`
   150-300 s, data.js:440-447; ×waitK). Onder de brug is dat 100 energie per 5 min (1.200/u, vier keer de regen); een HR in
   de villa rust elke ±82 s. Energie is daarmee geen rem; de inventaris mist dit. Dit moet als eerste weg.
2. **Tank vol na 20 min** (`enRegenS:12`, data.js:27; max 100). Wie een uur weg is, verliest 2/3 van zijn energie.
3. **Cel 1 tot 11 min** voor alles (state.js:245): een bankoverval als Luitenant kost evenveel tijd als koffie halen.
   De borg rekent nog met 12 rangen (`bailRate`, state.js:248), dus de enige uitweg is onbetaalbaar of gratis.
4. **Cel geeft 4% energie per minuut** (`EN_JAIL`, main.js:25). Met een grotere tank wordt opgepakt worden een energiebron.
5. **Geen ziekenhuis in het klikspel**: gezondheid zakt naar minimaal 10 (actions.js:125) en heeft dan geen gevolg. Herstel is
   een kans per tick, offline krijg je hooguit +1 (main.js:17, inventaris §7.3).
6. **Training**: 12 plekken tegelijk, vaste 12-30 min per sessie, los van het level (data.js:337-372). Tijd is geen rem,
   alleen geld; level 49 → 50 duurt even lang als 0 → 1.
7. **Klusjes kosten energie** (werk.js:14-56) en concurreren zo met klussen; als de tank leeg is, is wit werk ook dicht.
8. **Bendegevecht**: 30 min reageren, anders uit de familie en 5 dagen ban, ook als je sliep (feud.js:6, 54-62).
9. **Klok van het toestel** en `tick()` elke seconde (main.js:13-28), inhalen hooguit 12 u. Speldag op lokale tijd.
10. Energiebonussen stapelen tot ver boven +100% regen (inrichting tot +75%, outfit, uithouding +30%): geen plafond.

## 3. Aanbevelingen

### 3.1 Energie: tank van 3 uur, gelijk voor iedereen

- **Regen is evenredig met je max**: `regen/min = EN_MAX / 180 × (1 + regenBonus)`, `regenBonus` samen hooguit **+0,40**.
  Een grotere tank (conditie, woning, rang) geeft dus ook meer energie per uur: dat maakt die upgrades echt waard.
- Basis max **150** (nu 100); conditie, woning, inrichting en rang blijven erbovenop, totaal ±550.
- **Lidmaatschap**: max ×1 / ×1,25 / ×1,5. Omdat de regen meeschaalt, blijft de tank voor iedereen in 3 uur vol, en heeft
  VIP +25% en HR +50% energie per uur (gelijk aan Torn-donateurs). Een simpele menukaart: small, medium, large.
- **Kosten per klus**: de econoom stelt `crEn` zo af dat een volle tank ±15 klussen van je eigen niveau is, in elke fase
  (bv. Rookie 7, Gangster 15, Capo 22, Peetvader 30 bij een typische tank). Nu loopt dat van 20 naar 8.
- **Uitgerust**: is de tank vol, dan loopt de regen door in een pot "Uitgerust", tot 1 volle tank. Energie die je
  uitgeeft terwijl er uitgerust is, geeft **+50% XP** (geen geld, zodat de economie niet scheef gaat) en haalt evenveel uit de
  pot. Slapen (8 u weg) = volle tank + volle pot. Zo kost wegblijven nooit iets.
- **Opkikkers met een dagplafond**: ontspannen en rusten mogen energie geven, maar samen hooguit **1× je max per dag**
  (reset 00:00 Amsterdam). Balkje "Opkikkers vandaag 60/150". Rusten in je woning geeft nooit meer een volle tank, maar
  5% (brug) tot 20% (villa) van je max plus gezondheid, wachttijd 60 min.
- **Inwerkperiode**: tot Loopjongen of de eerste 60 speelminuten kosten klussen de helft. De eerste sessie raakt nooit leeg.
- Overloop boven max (stadszon, beheerder) blijft staan, regen stopt dan (zoals nu, main.js:12).

Wat dat betekent per dag (gratis, eigen berekening): wakker 16 u met een bezoek per ±3 u = 5 tanks, plus nacht = 1 tank en
pot, plus opkikkers = 1 tank: **±7 tanks, ±105 klussen per dag**. Alleen met klussen is dat Peetvader in ±12 dagen
(60/dag: 22 dagen; HR-tempo 160/dag: 8 dagen). De XP-curve moet de econoom daarop afstemmen; nu gaat dat sneller dan
de inventaris (±150 u) doet vermoeden, omdat rusten de rem weghaalt.

### 3.2 De sessie: wat doe je in 20 minuten, en als de tank leeg is

| Minuut | Wat | Waar het vandaan komt |
|---|---|---|
| 0-1 | Ophalen: zaken, dienst klaar, training klaar, celnieuws | "Terwijl je weg was"-kaart op het dashboard |
| 1-12 | Tank leegspelen: ±15 klussen met minigame (±40 s per klus) | energie + uitgerust |
| 12-20 | Zonder energie: dealen, training starten, dienst kiezen, familiemissie, auto's, kleding, bank, casino | geld en tijd |
| 20 | Klaarzetten en weg: "Tank vol om 17:40 · training klaar om 16:55" | één regel met de eerstvolgende tijden |

**Lege tank is nooit een muur.** Het misdaadscherm toont dan geen grijze knoppen maar een blok "Even geen puf" met wat wél
kan, op volgorde van nut: (1) een dienst starten, (2) een training starten of in de rij zetten, (3) dealafspraak, (4)
familiemissie zonder energie, (5) auto zoeken, (6) opkikker zolang het dagplafond het toelaat, (7) casino. Plus de tijd
waarop de tank vol is. Geen knop "koop energie": dat is pay-to-win en past niet bij koers §3.5.

**Diensten** (nu klusjes) kosten geen energie maar tijd. Eén dienst tegelijk (HR twee), loopt door als je weg bent.
Lengtes 5 min, 15 min, 30 min, 1 u, 2 u, 4 u, 8 u. Loon per uur zakt met de lengte (kort is voor wie erbij is, 8 u is
voor de nacht): richtwaarde 25% van wat klussen van je niveau per uur opleveren bij 5 min, 12% bij 8 u. Wit geld, geen risico.

**Meldingen**: optioneel (webpush, aan te zetten), alleen "tank vol", "training klaar", "vrij uit de cel", hooguit één per
3 uur. Geen e-mail. Niets vervalt als je de melding mist.

### 3.3 Cel: realistischer, met uitweg en iets te doen

Straf in minuten per soort, gratis, lineair van de laagste naar de hoogste rang van de klus (`rangIndex/19`):

| Soort | Rookie-klus | Peetvader-klus | Extra |
|---|---|---|---|
| Klasse A (bedelen, statiegeld) | geen cel | geen cel | 50% boete, anders 2 min weggestuurd |
| Straat | 3 | 12 | |
| Kraak | 5 | 20 | |
| Smokkel | 5 | 20 | plus locatieverbod 1 speldag (blijft) |
| Geweld | 8 | 30 | 50% kans op gezocht niveau 1 (blijft) |
| Fraude | zitting na 1 speldag: boete of 10 | 30 | |
| Invloed (FIOD-inval) | 30 | 60 | |

- **Recidive**: +10% per arrestatie in de laatste 24 u, hooguit +50%. Ontsnapt en weer opgepakt: +50%.
- **Kortingen** (rechtenkennis, familie, uitrusting, outfit) samen hooguit **−40%**; rechtenkennis −0,4% per level (nu −1%,
  dus −50% op level 50). Gedrag in de cel blijft daarbovenop, hooguit 40% van de straf.
- **Plafond** 60 min gratis. Lidmaatschap via de strafactor (zie §3.7): VIP ×0,8, HR ×0,65.
- **Borg** altijd mogelijk: `borg = resterende minuten × 0,25 × gemiddelde buit van je beste beschikbare klus`
  (15 min zitten kost dus ±4 klussen buit; groeit vanzelf mee, geen macht van de rangindex). Charisma en rechten geven korting.
- **Ontsnappen**: één poging per straf (minigame); mislukt = +25%. **Familie**: een lid kan je één keer per straf uitkopen
  tegen borg −25% (sociaal, en een reden om lid te zijn).
- **In de cel kun je**: bajesklusjes (blijven, wachttijd 60-90 s), luchtplaats (training conditie en uithouding starten),
  bank en beleggen, kleding bekijken, familiechat. Geen klussen, geen casino, geen dealen.
- **Energie in de cel**: gewone regen, `EN_JAIL` eruit. Met een tank van 3 uur verlies je in de cel niets meer.

Verwachting: een gratis Gangster die een overval verprutst zit ±17 min (nu ±4). Met gedrag en kortingen ±10 min.

### 3.4 Ziekenhuis: nieuw

- Gezondheid **0** (mislukte geweldsklus, huurmoord, bendegevecht, oorlog, schietpartij in de stad) = ziekenhuis.
  Mislukte klus haalt 5-15 af zoals nu, maar de vloer van 10 gaat eruit, zodat zwaar spelen met lage gezondheid echt risico is.
- Duur gratis: **15 min** na een klus, **30 min** na huurmoord, gevecht of oorlog; ×strafactor. Je komt eruit met 50 gezondheid.
- Eerder weg: privékliniek (`minuten × 0,15 × gemiddelde buit beste klus`), of een EHBO-set uit de winkel (−10 min, hooguit
  twee per opname). In het ziekenhuis: bank, beleggen, kleding, familiechat, training ademhaling.
- Herstel buiten het ziekenhuis: vast **+1 per minuut** als formule over tijd (lost de offline-fout op); woning +25-100%.
  Dokter: +20 (plus inrichting), wachttijd 10 min ×W. Kliniek blijft "meteen vol", prijs meeschalend (econoom).

### 3.5 Training: langer per level, minder tegelijk, met wachtrij

- Duur per sessie: `duur(l) = basis × 0,6 × (1 + l/10) × W`. Basis is de huidige `cd` per plek (12-30 min).
  Voorbeeld Conditie (basis 12): level 1 in 7 min, level 25 in 25 min, level 50 in 42 min. Rechtenkennis (30): 18 → 106 min.
- Tijd voor alles op 50 (12 vaardigheden, gratis): ±409 uur trainingstijd. Geld blijft de tweede rem.
- **Tegelijk**: gratis 3 plekken, VIP 3, HR 4. **Wachtrij** (betaald vooruit, start vanzelf): gratis 0, VIP 1, HR 3 per plek.
  Geschat: alles op 50 in ±11 dagen gratis (bij 5 bezoeken per dag), ±6 dagen VIP, ±3 dagen HR.
- Mislukte minigame (sloten, ademhaling): niets betalen, 1/3 van de duur wachten (blijft).

### 3.6 Reizen

Klikspel: geen reisstand tussen stadsdelen (koers §3.1), wel **reis-missies** voor de buitenlandklussen (Antwerpen, Londen,
Genève, Dubai): heen, klus, terug; onderweg bank, kleding en casino, geen straatklussen. Pixelstad: lopen en rijden echt,
snelreis per tram, metro of pont tussen de stadsdelen, taxi direct tegen betaling, HR ook helikopter en privéjet.

### 3.7 Volledige timertabel

Factoren: **W** (wachten, tempo) = 1 / 0,75 / 0,55; **S** (straffen) = 1 / 0,8 / 0,65. Straffen krijgen een mildere korting,
zodat risico ook voor HR risico blijft. Alles met servertijd; Amsterdam-tijd voor dagen.

| Timer | Gratis | VIP | HR | Opmerking |
|---|---|---|---|---|
| Energietank leeg → vol | 3 u | 3 u (max ×1,25) | 3 u (max ×1,5) | regen ∝ max, bonus ≤ +40% |
| Pot "Uitgerust" vol | +3 u | +3 u | +3 u | 1 tank, +50% XP |
| Opkikkers per dag | 1× max | 1× max | 1× max | reset 00:00 |
| Inwerkperiode | tot Loopjongen of 60 min | idem | idem | klussen half |
| Zelfde klus opnieuw | `c.cd` (min 15 s) ×W | ×0,75 | ×0,55 | snelheid en familie blijven |
| Weggestuurd (klasse A) | 2 min | 1,5 min | 1,1 min | ×W |
| Cel (zie §3.3) | 3-60 min | 2,4-48 | 2-39 | ×S |
| Fraudezitting | 1 speldag | idem | idem | |
| Ziekenhuis | 15 / 30 min | 12 / 24 | 10 / 20 | ×S |
| Dokter | 10 min | 7,5 | 5,5 | ×W |
| Rusten in woning | 60 min | 45 | 33 | 5-20% energie, telt in opkikkers |
| Gezondheid | +1/min | idem | idem | woning +25-100% |
| Training per sessie | 7-106 min | ×0,75 | ×0,55 | §3.5; 3/3/4 tegelijk, rij 0/1/3 |
| Ontspannen | 20 min - 8 u (zoals nu) | ×0,75 | ×0,55 | energie telt in opkikkers |
| Buffs focus/buit | 20-90 min | idem | idem | duur niet korter |
| Dienst (wit werk) | 5 min - 8 u | idem | idem, 2 tegelijk | loon VIP +7,5%, HR +20% |
| Dealen: verkoop | 45 s | 34 s | 25 s | ×W |
| Dealafspraak | verloopt 20-45 min, nieuw 5-12 min | ×W op nieuw | ×W op nieuw | |
| Auto stelen | 30 s | 23 s | 17 s | ×W |
| Auto's zoeken | 6 → 8 min rust | 10 → 6 | 15 → 4 | blijft |
| Huurmoord voorbereiden | 10-40 min | ×0,75 | ×0,55 | nu 8-22 |
| Gezocht 1/2/3 | 12/25/45 min | ×0,8 | ×0,65 | ×S; ontsnapt = niveau 1 mét timer |
| Hitte zakt | 2 per min | idem | idem | onderduiken sneller |
| Reis-missie Antwerpen (heen/terug) | 15 / 10 min | ×0,75 | ×0,55 | trein |
| Londen | 30 / 20 min | ×0,75 | ×0,55 | |
| Genève | 40 / 25 min | ×0,75 | ×0,55 | |
| Dubai | 75 / 45 min | – | ×0,55 | alleen HR |
| Stad: snelreis tussen stadsdelen | – | 60 s | 20 s | taxi direct, kost geld |
| Familiegesprek na afwijzing | 15 min | ×W | ×W | |
| Grote familieklus mislukt | 20 min | ×W | ×W | |
| Familiemissies | 00:00 Amsterdam | | | |
| Bendegevecht reageren | 4 u | 4 u | 4 u | daarna verdedigt de familie; geen ban |
| Speldag (zaken, huur) | 4 u, 00/04/.../20 Amsterdam | | | servertijd |
| Overname | 1 per speldag | | | |
| Casino verbanning | 30 min | 20 | 10 | blijft |
| FIOD-dossier | −0,5 per min | | | |
| Locatieverbod smokkel | 1 speldag | | | |
| Bajesklusje | 60-90 s | | | |
| Offline inhalen | onbeperkt (formule) | | | caps: tank, pot, opkikkers |

### 3.8 Bouwen: tijd als formule

```js
// gedeeld door server en browser; t = servertijd (ms). Geen tick nodig, tekenen alleen bij verandering.
function energie(s, t){
  const max = enMax(s), rate = max / TANK_MS * (1 + Math.min(.40, regenBonus(s)));
  const e = s.en.v + (t - s.en.t) * rate;
  if (s.en.v >= max) return { v: s.en.v, rust: s.en.rust };          // overloop blijft, regen staat stil
  if (e <= max) return { v: e, rust: s.en.rust };
  return { v: max, rust: Math.min(max, s.en.rust + (e - max)) };    // teveel gaat in "Uitgerust"
}
function geefUit(s, t, n){ const x = energie(s, t); if (x.v < n) return false;
  const uit = Math.min(n, x.rust); s.en = { v: x.v - n, rust: x.rust - uit, t }; return { xpBonus: .5 * uit / n }; }
// timers: alleen tijdstippen opslaan
s.timers = { cel: until, zh: until, train: { conditie: { until, rij: [] } }, dienst: [{ id, until }], reis: { naar, until } };
```

Eén tabel `TIMERS` in de code (sleutel, basis, factor W of S) die ook de lidmaatschapspagina vult, zodat `lid-data.js` niet
meer los hoeft te kloppen. De server controleert bij elke actie `t >= until` en `geefUit`.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: volle tank door rusten (verblijf.js:11), `EN_JAIL`, de vloer van 10 gezondheid zonder gevolg, `tick()` elke seconde
voor energie en gezondheid, de inhaalgrens van 12 u, energie voor klusjes, ban bij een gemist bendegevecht, vaste trainingstijd
los van het level, borg met `1,55^rangindex`, ongeplafonneerde regenbonussen.

**Blijven**: `waitK` als idee (nu als W en S), gedrag in de cel, de bajesklusjes, ontsnappen en praten, gezocht met onderduiken,
ontspannen met drie lagen, speldag van 4 uur (nu op servertijd), cooldown per klus als "plek is nog heet".

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Tank van 3 uur met regen evenredig aan max** (VIP/HR max ×1,25/×1,5). Advies: doen. Risico als we het niet doen: elke
   20 min kijken of energie kwijt; het spel blijft spelen op afspraak. Let op: energie per uur daalt sterk, dus buit, XP en
   `crEn` moeten mee herrekend worden (±15 klussen per tank).
2. **Rusten vult nooit meer de tank; opkikkers samen hooguit 1× max per dag.** Advies: doen, eerste prioriteit. Risico: energie
   blijft onbeperkt, elk ander getal in de economie is dan zinloos.
3. **Cel 3-60 min naar soort en rang, borg meeschalend met buit, `EN_JAIL` weg, ziekenhuis bij 0 gezondheid.** Advies: doen.
   Risico: straffen blijven betekenisloos (nu max 11 min) of de cel wordt een energiebron.
4. **Training: duur groeit met level, 3/3/4 plekken tegelijk en een wachtrij 0/1/3.** Advies: doen, maar de econoom kijkt of
   ±11 dagen gratis tegen ±3 dagen HR niet te ver uit elkaar ligt (alternatief: gratis 4 plekken). Risico: training is nu in
   ±17 uur klaar als je geld hebt; tijd is dan geen doel meer.
5. **Lege tank is geen muur**: blok "Even geen puf", diensten zonder energie, "Uitgerust" in plaats van verlies, geen straf
   voor afwezigheid, meldingen alleen als keuze. Advies: doen. Risico: spelers haken af op het moment dat de tank leeg is,
   precies waar de eigenaar "je moet door kunnen blijven spelen" over zegt.

## Bronnen

Torn wiki: [Energy](https://wiki.torn.com/wiki/Energy), [Donator](https://wiki.torn.com/wiki/Donator), [Nerve](https://wiki.torn.com/wiki/Nerve),
[Jail](https://wiki.torn.com/wiki/Jail), [Hospital](https://wiki.torn.com/wiki/Hospital), [Travel](https://wiki.torn.com/wiki/Travel) ·
[Candy Crush: Lives](https://candycrush.fandom.com/wiki/Lives) ·
[PocketGamer.biz: energy-based systems](https://www.pocketgamer.biz/mobile-mavens/59247/is-there-any-place-in-the-f2p-designers-toolbox-for-energy-based-systems/) ·
[Black Shell Media: energy-based mechanics](https://medium.com/black-shell-media/gamedev-protips-how-to-properly-implement-energy-based-game-mechanics-306d0f458acd) ·
[Psychology of Games: WoW rest system](https://www.psychologyofgames.com/2010/03/framing-and-world-of-warcrafts-rest-system/) ·
[GameAnalytics-benchmarks 2026](https://gamedevreports.substack.com/p/gameanalytics-mobile-and-pc-game) ·
[Zagal, Björk, Lewis: Dark Patterns in the Design of Games](https://core.ac.uk/download/323240816.pdf) ·
[Clicker Heroes: offline progression](https://blog.clickerheroes.com/offline-progression-in-clicker-heroes/embed/)
