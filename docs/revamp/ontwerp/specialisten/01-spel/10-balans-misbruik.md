# Specialist 01-spel/10: balanstests en misbruik

Vakgebied spel en economie van het klikspel. Ik lees alles als een speler die alles wil uitbuiten. Gelezen: BRIEF, koers,
inventaris 01, 02 en 03, `server.js` (opslaan, `checkJump`, codes) en `docs/revamp/ontwerp/casino-sim/`. **Het concept-ontwerp
`docs/revamp/ontwerp/01-spel-economie.md` bestond op 10 december nog niet.** De lekken in "nieuw ontwerp" toets ik daarom aan
wat de koers (§2.5, §3.3, §3.5) en de casino-parameters (`casino-sim/params.js`, met de referentie-uurinkomst U) al vastleggen.
Zodra het concept er staat, moet de hoofdontwerper het langs de tabel in §3 halen; elke route daar is een testgeval.

## 1. Wat de beste praktijk is

1. **De server is de enige bron van tijd, geld en toeval.** De klok van het toestel telt nergens mee; een wachttijd is een
   `klaarOm` dat de server bewaart en zelf controleert. De client toont alleen. (Unity, *Server time anti-cheat*; Roblox,
   *Security and cheat mitigation tactics*; OWASP *Game Security Framework*.)
2. **Valuta is een grootboek, geen getal in een JSON-blok.** Elke mutatie is een regel met bron, bedrag en saldo na; bedragen
   in hele centen als BIGINT, met grenscontrole. Diablo 3 ging plat door één overloop in een valutaveld; het plafond zat op de
   prijs, niet op de hoeveelheid goud. (Kotaku, *How a loophole and giant numbers broke Diablo III's economy*.)
3. **Bronnen en putten meten, niet raden.** EVE publiceert elke maand hoeveel geld er per bron binnenkomt en per put verdwijnt,
   en stuurt bij op de verhouding. Ultima Online liet zien dat een gesloten economie zonder putten binnen maanden ontspoort,
   en dat spelers elke goedkope bron vinden. (CCP, *Monthly Economic Report*; Zach Simpson, *The in-game economics of Ultima
   Online*; Raph Koster, *The evolution of UO's economy*.)
4. **Exponentiële groei moet tegen een sterkere exponentiële kost lopen**, anders wint wie niets doet. Idle-spellen rekenen
   bewust met kostgroei > opbrengstgroei per stap. (Anthony Pecorella, *The math of idle games*, deel I en II.)
5. **Simuleer met bots voordat spelers het doen.** Machinations (Dormans) en de EA SEED-agents (*Exploring Gameplay with AI
   Agents*) vinden dominante strategieën door duizenden runs met vaste strategieën plus één "gulzige" agent die per stap de
   beste actie kiest. Wat die gulzige agent altijd kiest, is je dominante strategie. (Dormans, *Simulating Mechanics to Study
   Emergence in Games*, AIIDE 2011; Gordillo e.a., arXiv 1811.06962.)
6. **Toeval met vastlegging vooraf** (commit-reveal: serverseed gehasht getoond, clientseed van de speler, nonce per ronde):
   eerlijk én niet te voorspellen. Verborgen informatie (dichte kaart, bommen) staat nooit bij de client. (Uitleg HMAC-SHA256
   provably fair, dev.to/r4ke.)
7. **Faucets en sinks als één tabel per fase** met een doel-verhouding (put/bron 0,6 tot 0,9 in het midden en eind).
   (1kx, *Sinks & Faucets*; Unity, *Design a balanced in-game economy*, deel 3.)

## 2. Toets

**Goed:** de koers zet tijd, koersen, lidmaatschap, codes en casino-toeval op de server (§2.5), schrapt de openbare codes en
"spel met 0% huisvoordeel" (§3.3), en eist plafonds. `casino-sim/params.js` legt al vast: RTP 94% tot 99,6%, cashback hooguit
50% van het huisvoordeel. Dat dicht R1, R2, C2 tot C6 uit inventaris 03. De opzet van `checkJump` (onverklaarde sprong melden)
is een bruikbaar begin.

**Fout of zwak:**
- Koers §2.5 houdt "de rest van de spelregels in de browser". Dan blijft de buit van klussen, training en dealen door de client
  bepaald; alleen de "strengere controle per verstreken tijd" houdt het tegen. Die controle wordt zelf het doelwit (route 31).
- `checkJump` (server.js:163) trekt `stats.won` af van de sprong; die teller komt van de client, dus de verklaring is te vervalsen.
  Drempel `max(75 mln, 3× vorig)` is voor een rijke speler een vrijbrief.
- Rangcodes worden getoetst aan `xp` die de client zelf opslaat (server.js:122-130).
- U (uurinkomen van de rang) in het rad: goed idee, maar U moet een vaste tabel per rang zijn, nooit afgeleid van wat de
  speler werkelijk verdiende (route 36).
- Hoogvlieger als crashspel met uitstappen vanaf ×1,01 en RTP 97% (`snel.js:23`) is een witwasstraat met 3% kosten en bijna
  geen variantie. Dat mag, maar dan als bewuste route met die prijs, en niet goedkoper dan de duurste legale route.
- Er is nergens een simulatie van de hele economie; alleen het casino is nagerekend. Dominante strategieën zitten juist
  tussen systemen (zaak naar deposito, casino naar witwassen).

## 3. Misbruikroutes en tegenmaatregelen

Ernst: H = breekt de economie of de ranglijst, M = flinke voorsprong, L = klein. "Bekend" = staat in de inventaris.

| # | Route (hoe de speler het doet) | Ernst | Tegenmaatregel |
|---|---|---|---|
| 1 | Klok 12 u vooruit, terug, weer vooruit: elke keer 12 u kas, rente, energie (bekend, main.js:14) | H | Servertijd; `S.last` alleen door de server gezet; offline inhalen alleen op `nu_server − laatste_server` |
| 2 | Deposito klaar door klok vooruit, terug, opnieuw (bekend, bank.js:61) | H | Deposito als serverregel met `t1`; uitbetalen alleen via API die `t1 ≤ nu_server` toetst |
| 3 | Beleggingspand: klok 2.000 dagen vooruit = 500 speldagen huur (bekend, woningen.js:44) | H | Huur door de server per speldag, max 3 speldagen inhalen |
| 4 | Kas betaalt bij elke speldagwissel; wissel op lokale klok en tijdzone (bekend, state.js:354) | H | Speldag op serverklok, Europe/Amsterdam, één teller voor iedereen |
| 5 | Klok vooruit voor nieuwe autobiedingen (bekend, autos.js:219) | M | Biedvenster op servertijd; biedingen door de server getrokken |
| 6 | Koersen en crashtijd van coins vooruit uitrekenen met `window.MK` (bekend, market.js:75) | H | Koers op de server met geheime seed; alleen verleden en nu naar de browser; crash niet 4 min vooraf zichtbaar |
| 7 | Witwassen via zaak haalt zwart twee keer af: gratis wit (bekend, witwas.js:227) | H | Fout herstellen; witwassen als één servertransactie `zwart −x, wit +x·(1−kosten)`; test op invariant `Δwit + Δzwart = −kosten` |
| 8 | Zelfde fout bij Ome Kees boven €500k (bekend, witwas.js:232) | H | Idem; één witwasfunctie voor alle routes |
| 9 | Witwasminigame verversen bij slechte uitslag (bekend, witwas.js:220) | M | Uitkomst vastgelegd bij start; afbreken = verlies van de ronde |
| 10 | Dubbel of niks: 0% huisvoordeel, witwassen en kaartvoortgang gratis, tot €15 mln/min (bekend) | H | Schrappen of ×1,94; witwassen via casino altijd met een vaste kostprijs |
| 11 | Cashback boven 100%: Mines 100,3%, Hold'em vanaf factor 1,7 (bekend, R1) | H | Cashback per spel ≤ 50% van het huisvoordeel, in code afgedwongen en in de sim getoetst |
| 12 | Openbare codes `jackpot`, `trainwreck`: €4 mln op dag één (bekend) | H | Weg; codes alleen klein, eenmalig, per campagne, met einddatum en maximum aantal inwisselingen |
| 13 | Code `vip` maakt je VIP (bekend, server.js:95) | H | Tier alleen uit `users.tier` met betaling; nooit uit `redeemed` |
| 14 | Rangcode met zelf opgegeven XP (bekend, server.js:122) | M | XP bijhouden op de server; rangbeloning automatisch bij promotie, geen code |
| 15 | Slot-seed in de stand: volgende uitslag bekend, gratis seed wisselen (bekend, C2) | H | Serverseed geheim, alleen hash tonen; wisselen sluit de oude af en toont hem pas dan |
| 16 | Bommen van Mines, dichte kaart, schoen, turn en river in de stand (bekend, C4-C6) | H | Verborgen informatie alleen op de server; client krijgt per stap wat zichtbaar is |
| 17 | Visdief bonus kopen 97,5% tegen draaien 91,6% (bekend, R4) | M | Koop-RTP binnen 0,5 punt van basis-RTP (params.js doet dat; sim toetst het) |
| 18 | Verversen tijdens munt of tijdens slotbonus om verlies of kaartvoortgang te ontlopen (bekend, T4, T5) | M | Ronde is een serverrecord: inzet eraf bij start, uitslag vast; hervatten toont alleen |
| 19 | Deposito's als late dominante strategie: 20-30% per dag, €131 mrd per stuk (bekend) | H | Rente per uur onder het rendement van zaken; vaste plafondladder (€250k tot €50 mln) en totaalplafond; rente lager boven €1 mln |
| 20 | OnderCoin "staking" ×108 per maand (bekend) | H | Uitkering ≤ 4% per dag, in koers verwerkt; plafond per rang; geen rente op rente buiten de koers |
| 21 | Zaken: terugverdientijd 12-37 uur, ±€5 mld per dag eind (bekend) | H | Terugverdientijd 3 tot 14 dagen, onderhoud 25-35% van de omzet, kostgroei per vestiging ×1,35 |
| 22 | Grote familieklus €20 mln per dag, los van de curve (bekend) | M | Buit in U van je rang (bv. 6 U), niet in vaste miljoenen |
| 23 | Wapenkisten als goedkoopste wasstraat (9-12%), auto aan kopers 0% (bekend) | H | Verkoop van skins zwart of na 24 u; autokopers wit met dagplafond in U; alle routes in één kostentabel |
| 24 | Kees-band: veel rondes van precies €5.000 om de kosten van 60% naar 25% te drukken (bekend mechaniek) | M | Band op bedrag (som), niet op aantal; minimum per ronde schaalt met rang |
| 25 | Beleggingspand kopen 1 min voor de wissel: hele speldag huur (bekend, woningen.js:44) | L | Huur naar rato van de bezitsduur |
| 26 | "Overslaan" met dezelfde kans: autoclicker speelt alles (bekend) | M | Overslaan = kans ×0,85, geen vakmanschap, geen schone-klusbonus; snelheidsgrens per minuut op de server |
| 27 | Console: `S.cash=1e9`, `window.__TIER__=2`, stadspoort client-side (bekend) | H | Geld en tier alleen via API; stad-HTML pas na tiercontrole op de server |
| 28 | Twee tabbladen of twee apparaten tegelijk: dubbel uitgeven (bekend, server.js:208 deels afgedekt) | M | Elke geldmutatie in één DB-transactie met `SELECT … FOR UPDATE` of `UPDATE … WHERE saldo ≥ x`; idempotentiesleutel per actie |
| 29 | Borg en andere formules nog op 12 rangen: Peetvader €5 mln voor 10 min (bekend) | M | Alle kosten in U per rang; test dat geen kost in één rang > 2× springt |
| 30 | NPC-rivalen in de ranglijst, per toestel anders (bekend) | L | NPC's uit de echte ranglijst |
| 31 | **Nieuw: de verdienplafondcontrole uitmelken.** Een bot speelt precies onder het plafond per verstreken tijd, 24 uur per dag | H | Plafond per bron, met afnemende opbrengst boven 4 u actief per dag (energie en tank, geen verborgen grens); flag bij > 16 u actief per etmaal |
| 32 | **Nieuw: invoertijden van minigames vervalsen.** De koers wil `e.code` met tijdstip; de client stuurt een perfect resultaat | H | Server geeft een seed en doelvenster, client stuurt de invoerreeks; server speelt na met dezelfde motor en grenzen (min. 80 ms tussen drukken, totale duur ≥ ontwerpduur) |
| 33 | **Nieuw: opslag terugdraaien.** Oude JSON opnieuw sturen na verlies in de browserdelen | H | Elke opslag met `rev` +1, server weigert lagere rev; geld zit niet meer in het blok |
| 34 | **Nieuw: kledingwissel per actie.** Buit-outfit aan voor de klus, hitte-outfit voor de vlucht, witwas-outfit bij Kees | M | Outfit wisselen kost 60 s wachttijd of geldt pas na 5 min; effecten met plafond per effect (koers §3.4) |
| 35 | **Nieuw: multi-accounts die een hoofdaccount voeden** (marktplaats, familie-afdracht, auto's aan familie 30%, gedeelde jackpot) | H | Handel tussen spelers pas vanaf rang Gangster en 7 dagen oud; prijs binnen 50-200% van de richtprijs; heffing 5%; IP/apparaat-signaal; geen geld van nieuwe accounts naar oudere |
| 36 | **Nieuw: U opblazen.** Als het rad, de familieklus of beloningen U uit je echte recente inkomen halen, eerst kort hard verdienen | M | U is een vaste tabel per rang in `shared/economie`; nooit afgeleid van spelerdata |
| 37 | **Nieuw: lidmaatschap kort kopen en terugboeken** (een week HR, alles inslaan, chargeback) | M | Bij terugboeking tier eraf en HR-winst (in U geteld) terug; vooruitbetaalde voordelen pas na 48 u |
| 38 | **Nieuw: crashspel op ×1,01 als witwasstraat** met 3% kosten en bijna nul risico | M | Witwaseffect alleen op winst boven inzet, en casino-winst uit zwart wordt maar 50% wit; of verdenking per euro zwart ongeacht de inzet |
| 39 | **Nieuw: servermarkt manipuleren.** Als koersen reageren op spelerorders: rijke speler pompt een dunne markt en dumpt | M | Koers exogeen (nieuws en ruis); orders schuiven de prijs hooguit 0,5% per speldag per fonds; positieplafond per speler |
| 40 | **Nieuw: lening nemen en wegspelen** (krediet uit inventaris 02 §6.3): lenen, witwassen, account laten bankroet gaan | M | Lening alleen tegen onderpand bij dezelfde speler, maximaal 50% van de waarde; achterstand = beslag; geen nieuw account zonder dezelfde e-mail |
| 41 | **Nieuw: belasting ontwijken** door vermogen in onbelaste vormen te zetten (auto's, skins, panden) | L | Heffing op inkomen per bron via het grootboek, niet op saldo |
| 42 | **Nieuw: wedden op straatraces of toernooien met eigen accounts** (afgesproken uitslag) | M | Uitslag door de server; geen weddenschap op een race waarin een eigen of recent bevriend account rijdt |
| 43 | **Nieuw: rangverlaging en zandzakken.** Prijzen die per rang stijgen maken laag blijven goedkoop; als XP kan worden "weggegooid" | L | Geen manier om XP te weigeren; kosten per rang in U, opbrengst per rang in U, dus geen voordeel |
| 44 | **Nieuw: hervatbare klus.** Klus starten, slechte uitslag zien, pagina dicht vóór de server het hoort | M | Klus is één serveraanroep: start reserveert energie en trekt uitslag; minigame stuurt alleen de invoer |
| 45 | **Nieuw: getalgrenzen.** Bedragen boven 2^53 of negatieve en NaN-waarden in API-velden (Diablo 3) | H | Centen als BIGINT, schema-validatie per veld (geheel, ≥ 0, ≤ max), plafond per uitbetaling per ronde in U |

## 4. Aanbevelingen (bouwbaar)

**4.1 Invarianten die altijd moeten gelden.** Elke invariant wordt een test en een sim-alarm:
- I1 Geld ontstaat alleen bij een bron uit de lijst `BRONNEN` en verdwijnt bij een put uit `PUTTEN`; som van het grootboek = saldo.
- I2 Witwassen: `Δwit ≤ −Δzwart × (1 − kmin)`, met `kmin` = 12% (goedkoopste route mag niet goedkoper).
- I3 Elk casinospel en elke inzetsoort: RTP + cashback ≤ 99,6%.
- I4 Geen investering heeft een terugverdientijd onder 72 speluren (zaken) of rendement per uur boven 0,4% (bank, fondsen).
- I5 Inkomen per actief uur stijgt per rang met hooguit ×1,6 (U-tabel); passief inkomen ≤ 1,5 × actief inkomen van dezelfde rang.
- I6 Geen strategie verdient over 500 speluren meer dan 1,5× de mediaan van de andere redelijke strategieën.
- I7 Vrij tot Peetvader voor een actieve speler 250-400 uur; HR is 1,4-1,8× sneller, VIP 1,2-1,4×, nooit betere casinokansen.

**4.2 Eén bron voor getallen.** `shared/economie/` (regels als pure functies, ook in Node bruikbaar): `uTabel.js` (U per rang),
`klussen.js`, `zaken.js`, `bank.js`, `witwas.js`, `lid.js`. De server, de client en de sim lezen dezelfde bestanden; de
casino-parameters gaan naar `shared/casino/casino-data.js` zoals `params.js` al zegt.

**4.3 Witwaskosten in één tabel** (voorstel, te ijken met de sim):

| Route | Kosten | Snelheid | Plafond per speldag |
|---|---|---|---|
| Ome Kees | 40% naar 25% (band op som) | direct tot 2 U, daarboven 10 min | 20 U |
| Eigen zaak | 12-30% per soort | minigame | 3× dagomzet zaak |
| Casino | huisvoordeel + 50% van de winst blijft zwart | spel | via verdenking |
| Auto aan koper | 15% onder de helerprijs | 3 biedingen per speluur | 4 U |
| Skins verkopen | zwart, of wit na 24 u | n.v.t. | 4 U |

**4.4 `scripts/balans-sim.js`: het simulatiescript.**

Doel: duizenden speluren met bots per strategie en lidmaatschap, in seconden, op een machine met 2 kernen. Geen browser, geen
DB: de sim laadt `shared/economie/*` en `shared/casino/*` direct. Toeval met `casino-sim/rng.js` (zaaibaar, herhaalbaar).

Opzet: gebeurtenisgestuurd in plaats van per seconde. Elke bot heeft een agenda (volgende inlog, wachttijd klaar, speldag-
wissel). De klok springt naar de eerstvolgende gebeurtenis; zo kost een speluur ±50 stappen in plaats van 3.600.

```js
// scripts/balans-sim.js  gebruik: node scripts/balans-sim.js --uren 2000 --per 20 --zaad 7 [--json uit.json] [--streng]
const R = require('../shared/economie'), C = require('../shared/casino/casino-data'), rng = require('../docs/revamp/ontwerp/casino-sim/rng').maak(zaad);
for (const strat of STRATEGIEEN) for (const tier of [0,1,2]) for (let i=0;i<per;i++) bots.push(nieuweBot(strat,tier));
while (wachtrij.length && wachtrij.top().t <= eind) {
  const {t, bot} = wachtrij.pop(); wereld.naar(t);              // speldag, koersen (zelfde servermodel als live)
  const acties = R.mogelijkeActies(bot.s, t);                   // exact wat de API zou toestaan
  const a = bot.kies(acties, R.waardeer);                       // strategie
  const uit = R.voerUit(bot.s, a, t, rng);                      // zelfde functie als de server-handler
  boek(bot, uit.grootboek); controleerInvarianten(bot, uit);    // I1-I5 per stap
  wachtrij.push({t: bot.volgende(t, uit), bot});
}
rapport(bots); toetsDominantie(bots); process.exit(fouten ? 1 : 0);
```

Strategieën (elk × gratis, VIP, HR):

| Bot | Gedrag | Wat hij bewaakt |
|---|---|---|
| Recreant | 3× per dag 15 min, beste klus, af en toe casino | ervaring van de gewone speler, tijd tot rang |
| Grinder | elke 20 min inloggen, energie altijd op, beste €/energie | plafond actief inkomen, I5, I7 |
| Minigame-meester | als Grinder, speelt perfect | loont goed spelen (doel +15-25% buit), I6 |
| Overslaander | als Grinder, slaat elke minigame over | straf op overslaan |
| Zakenman | alles in zaken en upgrades | terugverdientijd, I4 |
| Rentenier | alles in deposito's en fondsen, verder niets | passief ≤ 1,5× actief, I5 |
| Witwasser | kiest per speldag de goedkoopste route uit alle routes | I2, tabel 4.3 |
| Gokker | vlakke inzet op elk spel, ook cashback en kaart | I3, verlies als put |
| Casino-misbruiker | zoekt per spel de inzet met hoogste RTP+cashback, crash op ×1,01 | I3, route 10, 11, 38 |
| Familieman | familieklus, missies, oorlog | route 22 |
| Gulzige optimalist | kiest per stap de actie met de hoogste waarde per uur over alle systemen (1 stap vooruit) | vindt dominante strategieën |
| Valsspeler | stuurt verboden acties (klok, negatief bedrag, dubbel, oude rev, perfecte invoer in 10 ms) naar de handlers | tegenmaatregelen 1-5, 28, 32, 33, 44, 45: alles moet geweigerd worden |
| Feeder | 5 nieuwe accounts die geld naar één hoofdaccount schuiven | route 35 |
| Willekeurig | willekeurige toegestane acties | botsingen, NaN, negatieve saldi |

Uitvoer per bot en strategie: vermogen per speluur (p10, mediaan, p90), uren tot elke rang, inkomen per bron en uitgaven per
put (EVE-stijl), verhouding put/bron per fase, aandeel van de gulzige optimalist per actiesoort, witwaskosten per route, RTP
per spel inclusief cashback. Bij `--streng` faalt het script (exitcode 1) als een invariant breekt of als één actie meer dan
40% van de tijd van de gulzige optimalist krijgt. Budget: standaardrun 14 strategieën × 3 tiers × 20 bots × 2.000 uur
≈ 1,7 mln speluren, doel onder 60 s op één kern. Draait bij elke wijziging in `shared/economie` (npm-script `balans`).

## 5. Wat eruit kan en wat moet blijven

**Eruit:** Dubbel of niks zonder huisvoordeel; openbare geldcodes en `vip`-code; tier en codes op de client; alle formules met
`^rangindex`; staking met rente op rente; vaste miljoenen in familieklus en borg; seeds, bommen en kaarten in `S`; `checkJump`
als enige controle.

**Blijven:** wit en zwart geld als kernspanning (met eerlijke, bekende kosten per route); deposito's en fondsen (als kleine,
veilige rente); het casino als bewuste put; de casinokaart; Ome Kees met band; risico per soort misdaad; het idee van een
controle per verstreken tijd, maar als vangnet achter servergezag, niet als enige slot.

## 6. Vijf beslispunten voor de hoofdontwerper

1. **Ook klusuitslag op de server** (niet alleen tijd en geld). Advies: ja; klus = één API-aanroep met invoerreeks (route 32, 44).
   Risico zonder: de client blijft de buit kiezen en het verdienplafond wordt het enige slot (route 31).
2. **U-tabel per rang als enige maat** voor beloningen, kosten, plafonds en witwaslimieten. Advies: ja, vaste tabel in
   `shared/economie/uTabel.js`. Risico zonder: formules lopen weer uiteen zoals borg en `bankCap` nu.
3. **Witwaskosten minimaal 12% op elke route**, casino inbegrepen. Advies: ja, met tabel 4.3. Risico zonder: één route wordt de
   gratis wasstraat en zwart geld betekent niets meer.
4. **`balans-sim --streng` als poort voor elke economiewijziging.** Advies: ja, bouwen vóór de economie zelf. Risico zonder:
   dominante strategieën vinden we pas als spelers ze op het forum zetten.
5. **Handel tussen spelers pas na lancering**. Advies: eerst geen marktplaats, wel familie met plafonds. Risico zonder:
   multi-accounts en echte-geldhandel (route 35) op dag één, terwijl detectie nog niet bestaat.

## Bronnen

- Unity, Server time anti-cheat: https://docs.unity.com/en-us/cloud-code/scripts/use-cases/server-time-anti-cheat
- Roblox, Security and cheat mitigation tactics: https://create.roblox.com/docs/scripting/security/security-tactics
- OWASP Game Security Framework: https://owasp.org/projects/gamesec-framework
- Kotaku, How a loophole and giant numbers broke Diablo III's economy: https://kotaku.com/how-a-loophole-and-giant-numbers-broke-diablo-iiis-eco-497103397
- CCP, EVE Online Monthly Economic Report (okt. 2025): https://www.eveonline.com/news/view/monthly-economic-report-october-2025
- Zach Simpson, The in-game economics of Ultima Online: https://gwern.net/doc/economics/1999-04-07-simpson-theingameconomicsofultimaonline.html
- Raph Koster, The evolution of UO's economy: https://www.raphkoster.com/?p=16263
- Anthony Pecorella, The math of idle games, deel I: https://gamedeveloper.com/design/the-math-of-idle-games-part-i
- Joris Dormans, Simulating Mechanics to Study Emergence in Games (AIIDE): https://ojs.aaai.org/index.php/AIIDE/article/view/12477
- Gordillo e.a. (EA SEED), Exploring Gameplay With AI Agents: https://arxiv.org/abs/1811.06962
- 1kx, Sinks & Faucets: https://medium.com/1kxnetwork/sinks-faucets-lessons-on-designing-effective-virtual-game-economies-c8daf6b88d05
- Unity, Design a balanced in-game economy, deel 3: https://unity.com/how-to/design-balanced-in-game-economy-guide-part-3
- HMAC-SHA256 provably fair in de praktijk: https://dev.to/r4ke/hmac-sha256-in-practice-how-crypto-casinos-generate-provably-fair-game-outcomes-3hgn
