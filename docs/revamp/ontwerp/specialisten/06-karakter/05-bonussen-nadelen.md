# Specialist 06-karakter/05: bonussen en nadelen van uitrusting

Specialisme: wat kleding doet en hoe dat in balans blijft. Gelezen: BRIEF, koers, inventaris 05, concept-ontwerp 06 (§5.3, §6,
§8), `proef-persoon/catalogus.js` en `catalogus.json`, ontwerp 01 (§3, §6.2, §13, rij "Karakter en kleding" in §14) en
specialist 01-spel/10 (route 34). Alles hieronder is nagerekend met een eigen script (§3).

## 1. Wat de beste praktijk is

1. **Een keuze is pas interessant als hij iets kost en van de situatie afhangt.** Meier: "Good decisions are situational";
   een keuze die altijd op hetzelfde uitkomt, is geen keuze. Voor ons: een outfit moet beter zijn voor de ene klus en slechter
   voor de andere, anders zoekt iedereen één keer de beste en kijkt nooit meer. (Meier, GDC 2012)
2. **Geen dominante optie, en weg met nutteloze opties.** Sirlin: een optie die overal beter is, is het grootste
   balansprobleem; opties die nergens goed voor zijn, verwarren alleen. Toetsen: bestaat er een outfit die overal bijna de
   beste is, en zijn er stukken die nooit gekozen worden? (Sirlin, *Balancing multiplayer games* deel 2)
3. **Kosten en baten op één curve, en liever te zwak dan te sterk.** Schreiber: elk stuk krijgt een waarde in punten; een
   stuk dat boven de curve ligt, wordt vanzelf de standaard. Een stuk met een keuze tussen twee voordelen hoort duurder te zijn
   dan elk van de twee. (Schreiber en Romero, *Game Balance*, hoofdstuk over transitieve systemen)
4. **Afnemende meeropbrengst plus een hard plafond.** Een zachte grens ontmoedigt stapelen zonder het te verbieden, een harde
   grens voorkomt dat een percentage het spel kapotmaakt. League of Legends laat zien dat de zachte vorm leesbaar blijft
   als het effect per punt uitlegbaar is. (StraySpark, *RPG stat systems*; LoLTheory, *Armor in LoL*)
5. **Kleding als sociale sleutel.** In Hitman opent een vermomming de plekken die bij die rol horen, en hetzelfde stuk kan
   in de ene groep helpen en in de andere tegenwerken ("een bontjas: in de ene groep ben ik cool, in de andere haten ze me").
   Dat is precies "onopvallend, snel, intimiderend, chic": de outfit past bij een soort klus of juist niet.
   (PC Gamer over IO Interactive; Game Developer over de sociale ruimtes in Hitman; PlayStation Blog over vermommingen)
6. **Sets zijn een toevoeging, geen verplichting.** Diablo 3 dwong met zessetbonussen één bouw af; Diablo 4 maakt sets klein,
   mengbaar en gericht op speelstijl in plaats van op enorme vermenigvuldigers. (Icy Veins over de Diablo 4-ontwikkelaars)
7. **Snel wisselen tussen bewaarde uitrustingen werkt als het wisselen zelf geen voordeel geeft.** Destiny 2 geeft 10
   loadouts en laat wisselen midden in een activiteit toe, behalve waar uitrusting vastligt. (PC Gamer over Lightfall)
8. **Uiterlijk los van kracht en betalen voor gemak, niet voor kracht.** Transmog laat spelers er goed uitzien zonder
   slechtere statistieken; spelers vinden betalen voor kracht oneerlijk zodra het spel zonder betalen niet even goed te halen
   is. (Wikipedia, *Transmog*; Springer, *Journal of Business Ethics*, artikel over pay-to-win)

## 2. Toets

**Goed in concept 06:** elk stuk heeft een voordeel en een nadeel; acht effecten in plaats van twaalf; plafond per effect;
achtergrond onder hetzelfde plafond; sets met een themanadeel; geen loten of kisten; lidmaatschap geeft geen sterkere stukken.
`catalogus.js` maakt de catalogus uit regels in plaats van met de hand: daardoor is alles na te rekenen en bij te stellen.

**Fout of zwak:**
- **Er is één klus-outfit die overal goed is** (§3, V0). Zonder iets dat van de klus afhangt, zijn alle klussen voor de
  rekensom gelijk: de beste outfit (Atleet-set van 5) haalt 96% van het maximum bij alle zes soorten klussen. §8.3 van 06 noemt
  dit zelf "de beste gemengde outfit"; dat is de dominante optie uit punt 2.
- **De halve telling beloont spreiden, maar dat maakt het juist erger**: spreiden levert één brede alleskunner op (§8.4 "geen
  set in de beste outfit"), en sets worden dan dode regels.
- **Nadelen zijn bijna gratis.** Nadelen worden eerst met voordelen verrekend en gaan dan door dezelfde halve telling. Wie alles
  op Patser zet, krijgt +12/+12 buit en inkomen voor hooguit +15% hitte. Bovendien kiest de rekensom vanzelf stukken waarvan
  het nadeel valt op een effect dat op dat moment niet telt (Atleet: −inkomen tijdens het klussen).
- **Losse stukken boven het plafond**: Ring met zwarte diamant +13% buit en Familiering +13% XP halen in één stuk meer dan
  het hele plafond (12 en 10). IJzerkop handschoenen en Matzwarte ring geven +4 kans: het volle plafond in één ring.
- **Wisselregel lekt** (06 §6.8, route 34 van 01-spel/10). Vijf minuten wachten stopt niet dat je je zaken-outfit aantrekt als
  je uitlogt en je klus-outfit als je inlogt. Dat is een klusje zonder keuze, en het rekent met het verkeerde moment.
- **Wat bedekt is, telt mee.** Dievenoverall (plek jas) verbergt bovenlijf en broek, skimasker het gezicht; in V0 draagt de
  beste outfit een trainingsjack en -broek onder de overall voor hun bonus. Onzichtbare bonussen zijn niet uit te leggen.
- **Duur is gewoon beter**: netto 2 tot 8 punten per stuk. Met alleen Gewone stukken haal je 61% van het beste, met Ongewoon
  83%. De eigenaar wil dat duur vooral anders is.
- **Getallen botsen tussen ontwerpen**: 06 heeft kans +4 en buit +12%, 01 §6.2 kleding max +6 kans en buit ×1,10, en 01 §14
  noemt weer andere effecten (borg, energie +10%). Outfitplaatsen 1/3/6 in 06 tegen 2/5/10 in 01 §13.

## 3. Rekenwerk

Script `outfit-balans.js` met varianten `v4.js` tot `v6.js` in mijn scratchmap
(`/tmp/claude-0/-home-claude/d46faa7c-a7d0-52d2-adad-6f3dcc84633d/scratchpad/`). Het herbouwt de catalogus met dezelfde
generator als `catalogus.js` (controle: 0 afwijkingen), zoekt per doel de beste outfit (80 tot 250 willekeurige starts,
daarna per plek het beste stuk tot niets meer verbetert) en telt daarna **volledig** alle combinaties van de 4 beste kandidaten per
plek (tot ruim 1 miljoen outfits per doel). "Binnen 5%" is dus een ondergrens. Doelen: zes klussoorten (gewicht kans 2,
buit 1, XP 0,8, wachttijd 0,8, hitte 0,6, energie 0,6, vluchten 0,3, inkomen 0,4), vlucht (veel hitte), leren (XP) en zaken
(inkomen). Alleskunner = de outfit met de hoogste laagste score over alle doelen, gemeten tegen het beste per doel.

| | V0: concept 06 | V6: dit voorstel |
|---|---|---|
| Max per effect (alles op één effect) | elk effect op zijn plafond | elk effect op zijn plafond; kans +2 en hitte −10% extra alleen bij passende uitstraling |
| Beste score klus (punten) | 45,4 bij alle zes soorten | straat 34,8 · kraak 38,0 · geweld 40,5 · fraude 33,9 · smokkel 35,9 · invloed 33,7 |
| Outfits binnen 5% van de beste, per doel | 370 tot 450, steeds dezelfde kern | 66 tot 1.314 (zaken 2.393, vlucht 3.622), met 26 tot 100 verschillende stukken |
| Alleskunner over de zes klussoorten | 96% bij alle zes | geen outfit haalt buiten zijn eigen uitstraling meer dan 77%; de beste generalist zakt bij één soort naar 40% |
| Sets in de beste outfits | één Atleet-set overal | Werkvolk 5 (kraak), Atleet 5 (straat, smokkel), Zakenman 4-5 (fraude, invloed), Straatvechter 3-4 (geweld, zaken) |
| Alleen Gewoon / t/m Ongewoon / t/m Zeldzaam / t/m Episch | 61% / 83% / 88% / 94% | 80% / 88% / 96% / 97% |
| Rang ≤ 4 / ≤ 8 / ≤ 12 | 78% / 86% / 90% | 86% / 93% / 98% |
| Stukken die nooit in een bijna-beste outfit zitten | geen | 2 (Dievenoverall, Ring met zwarte diamant): opgelost in §5 |

Tussenstappen (zelfde script): V1 alleen uitstraling: alleskunner zakt van 96% naar 68%. V2 plus nadelen vol: 62%. V4 met
vlakkere zeldzaamheid: Tactisch zat toen in vier van de zes beste klus-outfits (kans plus vluchten met een nadeel op energie
was overal goed); V6 verplaatst Tactisch naar intimiderend met nadeel hitte, daarna is geen stijl meer overal nodig.
Meest gebruikt in V6: Medaillon met foto (in 4,4 doelen gemiddeld), Stalen duimring, Grachtwerk veiligheidsbril. Die worden
hieronder iets afgezwakt.

## 4. Effectregels (definitief voorstel)

**4.1 Acht effecten en plafonds.** kans +4 punten · buit +10% · inkomen +10% · XP +10% · energie +15% · wachttijd −10% ·
vluchten +20% · hitte −15%. Buit en inkomen naar 10 om gelijk te lopen met 01 §6.2 (`× (1 + kleding, max 0,10)`).
De 4 kans plus 2 kans van de uitstraling (4.4) is de "kleding (max 6)" uit 01 §6.2. Borg, ontsnappen, autowaarde en herkend
blijven weg uit kleding (zoals 06 zegt); 01 §14 moet daarop worden aangepast.

**4.2 Telling per effect.** Voordelen en nadelen apart optellen (stukken + set + achtergrond):
```js
const zacht = (a, p) => Math.min(p, a <= p/2 ? a : p/2 + (a - p/2) / 2);      // voordeel: half boven de helft
eff[k] = clamp(zacht(plus[k], P[k]) - Math.min(P[k], min[k]), -P[k], P[k]);     // nadeel telt vol, nooit meer dan 1 plafond
zone[k] = plus[k] >= 1.5*P[k] ? 'max' : plus[k] > P[k]/2 ? 'half' : 'vol';
```
Gevolg: één kant op gaan levert minder op en kost meer. Een nadeel is nooit erger dan één plafond (zoals 06 wil), maar wordt
niet meer weggepoetst door stapelen.

**4.3 Eén stuk geeft nooit meer dan de helft van een plafond** (kans 2, buit 5, inkomen 5, XP 5, energie 7, wachttijd 5,
vluchten 10, hitte 7). Zo vult geen enkel stuk in zijn eentje een plafond, en elk stuk blijft zichtbaar in de "vol"-zone.
Elk stuk heeft één of twee voordelen en precies één nadeel: past in één regel.

**4.4 Uitstraling: de outfit past bij de klus of niet.** Elke stijl hoort bij één uitstraling:

| Uitstraling | Stijlen | Past bij | Past niet bij |
|---|---|---|---|
| onopvallend | Grijze muis, Dievenpak, Werkvolk | kraak | geweld |
| snel | Atleet | straat, smokkel | fraude, invloed |
| intimiderend | Straatvechter, Patser, Tactisch | geweld | kraak, smokkel |
| chic | Zakenman, Nachtvlinder | fraude, invloed | straat |

Je outfit heeft een uitstraling als **minstens 4 zichtbare stukken** dezelfde hebben en geen andere uitstraling evenveel stukken
heeft. Past hij: **+2 kans en −10% hitte** bij die klus. Past hij niet: **−2 kans en +10% hitte**. Anders niets. Dit telt
buiten het plafond van 4.1 en is het enige effect dat van de klus afhangt. Gelukspullen, achtergrond en sets veranderen
de uitstraling niet. In de stad kan ontwerp 04 dezelfde regel per gebouw gebruiken (chic in de P.C. Hooftstraat, onopvallend in de haven).

**4.5 Wat je niet ziet, telt niet.** Een stuk dat door een ander stuk bedekt is (`bedekt` uit 06 §3.5), geeft geen effect en
telt niet voor set en uitstraling. De kast toont het grijs met "zit onder je overall".

**4.6 Wanneer telt een outfit: bij de start van de klus.** De server bewaart bij elke klusstart een momentopname
`S.kast.actief = {aan, eff, uit, sinds}`. Die geldt voor die klus (kans, buit, XP, wachttijd, hitte, ook een vlucht of
verhoor die eruit volgt) en daarna voor energie en de kas van je zaken, tot de volgende klusstart. Wisselen in de kast is
gratis en meteen te zien, maar de effecten volgen pas bij je volgende klus. Wie niet klust: na 60 minuten in een nieuwe
outfit wordt die vanzelf actief. Gevolgen: geen wisseltimer meer nodig (06 §6.8 vervalt), wisselen vlak voor de vlucht of
vlak voor het ophalen van de kas helpt niet (route 34 dicht), en een aparte "uitlog-outfit" kost je minstens één klus in de
verkeerde kleren. Tijdens een klus, minigame, achtervolging of celstraf kun je niet wisselen.

**4.7 Zeldzaamheid: duur is scherper, niet sterker.** Netto in punten en het aandeel van het nadeel in de bruto waarde:

| | Gewoon | Ongewoon | Zeldzaam | Episch | Legendarisch |
|---|---|---|---|---|---|
| Netto (was) | 2 (2) | 2,75 (3,5) | 3,5 (5) | 4,25 (6,5) | 5 (8) |
| Nadeel als deel van bruto (was 38%) | 30% | 36% | 42% | 48% | 52% |
| Voorbeeld Patser nek | +2 buit, +1 ink / +2 hitte | | +4 buit, +4 ink / +5 hitte | +4 buit, +4 ink / +7 hitte | +5 buit, +5 ink / +9 hitte |

Een duur stuk haalt het plafond met minder plekken en laat plekken vrij voor een tweede doel, maar draagt een groter nadeel.
Wat duur verder brengt: meer kleurvarianten, patronen en afwerking (06 §3.3), zichtbaar status. Gemeten: Gewoon 80%, Episch 97%.

## 5. Wijzigingen per stijl en per stuk

**Stijlen (themanadeel, met de reden die de speler leest):**

| Stijl | Voordelen | Nadeel nu → voorstel | Reden in één regel |
|---|---|---|---|
| Grijze muis | hitte, kans | buit (blijft) | "Niemand let op je, maar je neemt ook weinig mee." |
| Atleet | vluchten, energie | inkomen → **buit** | "Je reist licht: minder buit." Inkomen telde tijdens het klussen nauwelijks. |
| Patser | buit, inkomen | hitte (blijft) | "Je valt op." |
| Zakenman | inkomen, XP | vluchten (blijft) | "Op nette schoenen ren je niet hard." |
| Tactisch | kans, vluchten | energie → **hitte**, uitstraling **intimiderend** | "Legerkleren vallen op." Was in V4 de stijl die overal paste. |
| Nachtvlinder | wachttijd, XP | energie (blijft) | "Lange nachten." |
| Dievenpak | kans, hitte | XP (blijft) | "Wie niet gezien wordt, leert weinig." |
| Straatvechter | energie, buit | hitte (blijft) | "Je zoekt het op." |
| Werkvolk | wachttijd, buit | vluchten (blijft) | "Werkschoenen." |

Setbonussen bij 3 en 5 blijven zoals in 06 §6.4, met het nadeel van de set ook vol geteld (4.2). Bij Atleet en Tactisch
schuift het setnadeel mee: Atleet 3 −2% buit, 5 −4% buit; Tactisch 3 +4% hitte, 5 +8% hitte.

**Stukken (na de algemene regels 4.3 en 4.7; in `catalogus.js` als vaste uitzondering na de generator):**

| Stuk | Nu | Voorstel | Waarom |
|---|---|---|---|
| Ring met zwarte diamant (L) | +13% buit / +8% hitte | +5% buit, +3% inkomen / +8% hitte | boven plafond; na 4.3 nooit meer gekozen |
| Familiering (E) | +13% XP / −8% vluchten | +5% XP, +3% inkomen / −8% vluchten | boven plafond |
| Autohandschoenen van hertenleer (E) | +10% inkomen / −8% vluchten | +5% inkomen, +3% XP / −8% vluchten | boven halve plafond |
| Handschoenen met gouden knokkels (E) | +10% inkomen / +7% hitte | +5% inkomen, +3% buit / +7% hitte | idem |
| IJzerkop handschoenen (Z) | +4 kans / −5% energie | +2 kans, +4% vluchten / +4% hitte | vol plafond in één stuk |
| Matzwarte ring (Z) | +4 kans / −4% XP | +2 kans, −2% hitte / −4% XP | idem |
| IJzerkop schietbril (E), Nachtwacht regenjas (E) | +3 kans | +2 kans, rest naar het tweede voordeel | 4.3 |
| Medaillon met foto (E) | −10% hitte, +2 kans / −4% buit | −7% hitte, +1 kans / −4% buit | meest gekozen stuk in V6 |
| Kogelwerend vest onder je shirt (E) | +13% vluchten, +2 kans | +10% vluchten, +2 kans | 4.3 |
| Dievenoverall van Nachtwacht (L) | jas, bedekt bovenlijf en broek | telt als 3 Dievenpak-stukken voor set en uitstraling; −7% hitte, +2 kans, +5% vluchten / −7% XP | na 4.5 anders dood; nu een snelle weg naar de Dievenpak-set |
| Skimasker (Z) | bedekt gezicht | blijft; de kast waarschuwt dat het gezicht-stuk niet telt | 4.5 |

Achtergronden (06 §5.3) blijven: netto 1,8 tot 3 punten en onder hetzelfde plafond. Ze veranderen de uitstraling niet.

## 6. Beste combinaties per doel (V6, alle stukken)

| Doel | Uitstraling en sets | Voorbeeld van de beste outfit | Kosten ervan |
|---|---|---|---|
| Kraak | onopvallend; Werkvolk 5 + Zakenman 3 | Gleufhoed Lupo, veiligheidsbril, Medaillon, werkshirt, werkjas, werkhandschoenen, presidentshorloge, duimring, werkbroek, Lupo-loafers | −20% vluchten |
| Geweld | intimiderend; Straatvechter 3 | Fluwelen baret, schietbril, Iced-out hanger, kogelwerend vest, leren jack, dunne leren handschoenen, Iced-out horloge, duimring, leren broek, legerkisten | +8% hitte |
| Fraude, invloed | chic; Zakenman 4-5 + Werkvolk 3 | Borsalino, leesbril, Medaillon, werkshirt, werkjas, bokswraps, chronograaf, familiering, werkbroek, Lupo-loafers | −13 tot −20% vluchten |
| Straat, smokkel | snel; Atleet 5 + Grijze muis 3 | Motorhelm, sportbril, Medaillon, trainingsjack, lange zwarte jas, fietshandschoenen, zilveren armband, siliconen ring, trainingsbroek, Zwaluw Tag | −7 tot −8% buit |
| Vluchten (veel hitte) | snel; Atleet 5 + Dievenpak 3 | zweetband, nekwarmer, kruisje, voetbalshirt, regenjas, fietshandschoenen, digitaal horloge, onyx ring, joggingbroek, Zwaluw Tag Stealth | −10% XP, −7% buit |
| Leren (XP) | geen vaste; Zakenman, Werkvolk, Straatvechter elk 3 | Lupo-gleufhoed, werkkleding, hondenpenning, bokswraps, presidentshorloge | −15% vluchten |
| Zaken (inkomen) | Straatvechter 4 + Patser | Diamanten grill, Iced-out hanger, hoodie, leren jack, autohandschoenen | +11% hitte |

Binnen 5% van elk van deze liggen 66 tot 2.393 andere outfits (ondergrens), dus de speler kiest op smaak binnen een
uitstraling. Een outfit voor de ene soort haalt bij een soort met een andere uitstraling 40% tot 77%: wie van soort klus
wisselt, wisselt van outfit. Dat is de reden om outfits te bewaren.

## 7. Lidmaatschap

**Wel:** bewaarde outfits **2 / 5 / 10** (gratis / VIP / High roller, zoals 01 §13; 06 §6.8 aanpassen). Twee is genoeg voor
gratis spelers om één klus-outfit en één zaken-outfit te hebben; vijf dekt de vier uitstralingen plus één. High roller: eigen
naam en icoon per outfit, outfit kiezen in het klusvenster zelf (één tik, zonder kast), en de 40 kleurvarianten van Atelier Lupo.
**Niet:** hogere plafonds, sterkere stukken, een groter uitstralingseffect, eerder toegang tot effectprofielen. De "HR-lijn" uit
01 §13 en Atelier Lupo verkopen alleen stukken waarvan hetzelfde effectprofiel ook in een gewone winkel te koop is; ze
verschillen in snit, kleur en stof. Zo blijft gelden: gratis kan alles halen, betalen maakt het sneller en mooier.

## 8. Interface

- **Eén regel per stuk**, altijd in deze vorm: `▲ +4% buit · +4% inkomen   ▼ +7% hitte` en daaronder in klein grijs de reden van
  de stijl ("Je valt op."). Groen met ▲ en rood met ▼, nooit alleen kleur. Een nadeel op wachttijd of hitte heet "+3% wachttijd".
- **Uitstralingsbadge** op de pop in de kast: "Chic (5 van 10)". In het klusvenster naast de kans: "Je outfit past: +2 kans,
  minder hitte" (groen) of "Je outfit past hier niet: −2 kans, meer hitte" (rood) met een knop "Andere outfit" die de bewaarde
  outfits toont met hun badge. De kans die de speler ziet (01 §6.2) rekent dit al mee.
- **Paspop met verschilregel** zoals 06 §6.7: "buit +5 → +9%, hitte −2 → +5%". Boven de helft van het plafond staat
  "half" naast het getal, op het plafond "max", met de uitleg bij aantikken: "Boven de helft telt een voordeel half."
- **Totaalpaneel**: per effect één balk van −plafond tot +plafond met streepjes op de helft en het plafond; bronnen bij
  aantikken (stukken, set, achtergrond, uitstraling).
- **Actieve outfit**: bovenaan de kast "Telt nu: Klus (aan bij je laatste klus)". Na een wissel: "Je nieuwe outfit telt vanaf
  je volgende klus." Bedekte stukken staan grijs met "telt niet, zit onder je overall".
- **Setteller** zoals 06: "Werkvolk 3/5: −2% wachttijd, −4% vluchten. Nog 2 voor ...".
- Geen formules en geen punten in beeld; de punten zijn alleen voor de bouwer en de balanstest.

## 9. Wat eruit kan en wat moet blijven

**Eruit:** de wisseltimer van 5 minuten; nadelen die met de halve telling verrekend worden; losse stukken boven de helft van een
plafond; effecten van bedekte stukken; netto 8 voor Legendarisch; Atleet −inkomen en Tactisch −energie als themanadeel.
**Blijven:** acht effecten, plafond met halve telling voor voordelen, voordeel en nadeel op elk stuk, sets bij 3 en 5 met
themanadeel, achtergrond onder hetzelfde plafond, geen loten, catalogus uit een generator. **Erbij:** uitstraling per klussoort,
momentopname bij klusstart, en de balanstest als vaste test (`node catalogus.js` faalt als een alleskunner boven 85% komt bij
alle zes soorten, als een stuk nooit binnen 5% van een doel komt, of als Gewoon onder 70% van het beste zakt).

## 10. Vijf beslispunten voor de hoofdontwerper

1. **Uitstraling per klussoort (4.4) invoeren.** Advies: ja, met ±2 kans en ±10% hitte bij 4 stukken. Risico zonder: één
   klus-outfit die bij alle soorten 96% haalt; bewaarde outfits en "outfits per soort klus" hebben dan geen nut.
2. **Effecten tellen vanaf de klusstart (4.6) in plaats van een wisseltimer.** Advies: ja; de server bewaart één momentopname.
   Risico zonder: wissel-trucs per actie (route 34) en een verplicht uitlogritueel voor inkomen.
3. **Nadelen vol tellen (4.2) en per stuk maximaal half plafond (4.3).** Advies: ja. Risico zonder: Patser-stapelen kost bijna
   niets en een ring vult in zijn eentje het buitplafond.
4. **Vlakkere zeldzaamheid (4.7).** Advies: netto 2 tot 5 in plaats van 2 tot 8. Risico zonder: Gewone kleding is 61% van het
   beste, dus "duur is beter" en nieuwe spelers voelen zich arm in plaats van anders.
5. **Getallen gelijktrekken met ontwerp 01**: buit en inkomen 10%, kans 4 + 2 uitstraling = kleding max 6, outfitplaatsen 2/5/10,
   en 01 §14 laat borg en "energie +10%" vallen. Advies: ja, één tabel in `regels.js` die beide ontwerpen lezen. Risico zonder:
   de bouwer kiest willekeurig een van de twee en de interface toont andere getallen dan de klus rekent.

## Bronnen

- Sid Meier over interessante keuzes (GDC 2012): https://gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions
- David Sirlin, Balancing multiplayer games, deel 2: viable options: https://sirlin.net/articles/balancing-multiplayer-games-part-2-viable-options
- Samenvatting Schreiber, Game Balance, transitieve systemen en kostcurves: https://bowling-bash.blogspot.com/2011/03/literature-game-balance-ch3-transitive.html
- StraySpark, RPG stat systems and character progression design: https://www.strayspark.studio/blog/rpg-stat-systems-character-progression-design
- LoLTheory, Armor in LoL: formula: https://blog.loltheory.gg/what-is-armor-league-of-legends/
- PC Gamer, How the creators of Hitman use social science: https://www.pcgamer.com/how-the-creators-of-hitman-use-social-science-to-design-perfect-murder-playgrounds
- Game Developer, sociale signalen in Hitman's leveldesign: https://gamedeveloper.com/design/mapping-out-the-subtle-social-cues-throughout-i-hitman-i-s-level-design
- PlayStation Blog, Dressed to kill: disguises in Hitman: Absolution: https://blog.playstation.com/2012/10/19/dressed-to-kill-disguises-in-hitman-absolution/
- Icy Veins, Diablo 4 devs explain how sets avoid Diablo 3's biggest mistake: https://www.icy-veins.com/d4/news/diablo-4-devs-explain-how-sets-will-avoid-diablo-3s-biggest-mistake/
- PC Gamer, Destiny 2 Lightfall loadouts: https://pcgamer.com/destiny-2-lightfalls-new-loadout-system-will-let-players-swap-gear-in-the-middle-of-an-activity
- Wikipedia, Transmog: https://en.wikipedia.org/wiki/Transmog
- Journal of Business Ethics, artikel over pay-to-win en eerlijkheid: https://link.springer.com/article/10.1007/s10551-021-04970-6
