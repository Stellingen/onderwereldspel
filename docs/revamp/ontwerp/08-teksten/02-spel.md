# 08-teksten / 02: tab Spel `/spel`

Hoe het klikspel werkt. Alle feiten uit ontwerp 01 versie 2 (§1 tijd, §3 rangen, §4 energie en training, §8 geld, §9 bezit)
en ontwerp 06 (kleding). Tabkleur `--messing`, icoon `deur`.

## Voor zoekmachines

> titel: Zo werkt het maffiaspel · Onderwereld
> beschrijving: Hoe je met klussen in rang stijgt, hoe energie werkt, wat wit en zwart geld is en wat je kunt bezitten. Met de eerste stappen voor nieuwe spelers.

> Alt deelbeeld: Een personage op een kade bij avond, met een lantaarn en een fiets tegen de reling.

## Opbouw

| # | Blok | Anker | Beeld (bouwdoos, avond) |
|---|---|---|---|
| 1 | Banner | | Start-straatbeeld, personage zittend op de kademuur |
| 2 | Een dag en je energie | `#dag` | energiebalk en klok als tekening |
| 3 | Rangen | `#rangen` | de rangenrail uit het spel, schuifbaar, per rang wat er opengaat |
| 4 | Wit en zwart geld | `#geld` | een tas met contant geld naast een bankpasje |
| 5 | Je personage en je kleding | `#kleding` | drie keer hetzelfde personage in andere kleding, met voordeel en nadeel |
| 6 | Wat je bezit en wat je leert | `#bezit`, `#training` | rij woningen van de brug tot een landgoed |
| 7 | Je eerste kwartier | `#begin` | geen |
| 8 | Slotblok | | |

De rangenrail wordt gegenereerd uit `RANKS` en de rang-eisen van klussen en onderdelen. Per rang: naam en wat er opengaat,
in woorden ("auto stelen", "aandelen"). Geen XP-getallen op de site; die veranderen bij elke ijking.

## 1. Banner

> **Zo werkt het spel**
> Je begint als niemand, met {startgeld} en een matras onder de brug. Met klussen verdien je geld en ervaring. Met genoeg ervaring stijg je in rang.
> [Speel gratis]

## 2. Een dag en je energie

> **Een dag in Onderwereld**
> Om {dagwissel} uur begint een nieuwe dag. Dan krijg je {aantal_dagdoelen} nieuwe dagdoelen, en je familie heeft een nieuwe grote klus. Je hoeft er niet de hele dag bij te zijn. Je zaken verdienen door terwijl je weg bent, tot hun kas vol is, en een baantje loopt ook gewoon door.

> **Energie**
> Elke klus kost energie. Er komt elke minuut een punt bij, en een lege tank is na {tank_vol} weer vol. Op je eerste dag gaat dat drie keer zo snel. Is je tank vol terwijl je weg bent, dan loopt er een reserve op. Die geeft je bij je volgende klussen extra ervaring. Na een klus staat die klus even op wacht. Intussen kies je een andere klus, of je gaat trainen of werken.

## 3. Rangen

> **{aantal_rangen} rangen**
> Iedereen begint als {rang_eerste}. Het is de enige rang die je krijgt zonder er iets voor te doen. Elke rang heeft vijf stappen, en bij elke nieuwe rang gaan er klussen en plekken open. Vanaf rang {rang_auto} steel je auto’s, vanaf rang {rang_huurmoord} neem je huurmoorden aan. Wie {rang_laatste} is, verdient daarna nog sterren.

Onder de rail, voor wie verder wil lezen:

> [Alle klussen per rang](/klussen#alle)

## 4. Wit en zwart geld

> **Wit en zwart geld**
> Wat je met klussen verdient, is zwart geld. Dat heb je contant op zak. Een zaak of een pand betaal je met wit geld, en wit geld staat altijd op de bank. Zwart geld maak je wit via je zaken of bij een witwasser, en dat kost altijd iets. Word je opgepakt, dan ben je een deel kwijt van wat je op zak hebt. Wat in de kluis thuis ligt, raak je dan niet kwijt.

## 5. Je personage en je kleding

> **Je personage en je kleding**
> Je maakt je eigen personage. Dat zie je overal terug, ook in de minigames en in de Pixelstad.
> Kleding doet meer dan er goed uitzien. In een maatpak verdien je meer met je zaken, maar je rent er slecht in. Een trainingspak is precies andersom. Elk kledingstuk heeft een voordeel en een nadeel. Draag je drie of vijf stukken uit één stijl, dan krijg je er een voordeel bij, maar ook het nadeel van die stijl.
> Er zijn {aantal_kleding} kledingstukken in {aantal_stijlen} stijlen. Na je eerste klussen kies je ook een achtergrond, met een klein voordeel en een klein nadeel.

## 6. Wat je bezit en wat je leert

> **Wat je bezit**
> Je begint onder de brug. Er zijn {aantal_woningen} woningen, tot en met {woning_laatste}, en hoe beter je woont, hoe groter je tank. Daarnaast koop je zaken. Hun winst loopt in een kas die je zelf ophaalt. Auto’s steel je of koop je. Iedereen mag hooguit {max_zaken} zaken en {max_panden} panden hebben, ook leden.

> **Training**
> Er zijn {aantal_vaardigheden} vaardigheden die je traint, zoals rijden of charisma. Elke training maakt je blijvend beter. Je zet hem aan en komt later terug, want een training kost tijd en geld.
> Is je tank leeg, dan geeft koffie op de hoek of een middag in de sauna je wat energie terug. Dat betaal je met zwart geld.

## 7. Je eerste kwartier

> **Je eerste kwartier**
> 1. **Kies wie je bent.** Neem een van de voorbeelden of pas alles zelf aan. Op je eerste dag kun je het gratis veranderen.
> 2. **Doe een paar klussen.** Begin met bedelen bij Centraal. Speel het spel bij de klus, want dan is je kans groter.
> 3. **Zet een training aan.** Kies iets wat past bij de klussen die je het vaakst doet.
> 4. **Neem een baantje.** Het loopt door als je weg bent en betaalt wit geld.
> 5. **Kom terug als je tank vol is.** Op je eerste dag duurt dat ongeveer {tank_vol_eerste_dag}.

## 8. Slotblok

> **Het matras onder de brug ligt klaar.**
> [Speel gratis]

> **Verder lezen**
> [Alle klussen](/klussen) · [De Pixelstad](/pixelstad)
