# Specialist 08-website/02: Nederlandse eindredactie

Vakgebied website. Ik heb alle spelersteksten uit `ontwerp/08-website-teksten.md` (verder "08") zin voor zin gelezen,
naast de woordenlijst en schrijfregels in `specialisten/03-ui/10-microcopy.md` (verder "MC"). Elke bewering over het spel
heb ik nagelopen in de code (`data.js`, `arrest.js`, `lid-data.js`, `server.js`), in `README.md` (verhaalmodus) en in de
andere ontwerpen: 01 (klikspel en economie, versie van 10 december, die tijdens mijn werk nog veranderde), 05 (stad),
06 (karakter en kleding) en 07 (casino). Waar een getal of regel nog kan schuiven, staat in mijn tekst een plaatshouder.

Dit advies is langer dan 220 regels, omdat de opdracht vraagt om elke tekst na te lopen.

---

## 1. Beste praktijk en de meetlat

### 1.1 Wat helder Nederlands is

Uit de schrijfwijzers hieronder komen steeds dezelfde regels terug. Voor deze site:

1. **Kern eerst.** Het belangrijkste staat bovenaan de pagina en bovenaan elke alinea. In een vraag en antwoord is het eerste
   woord het antwoord: "Nee.", "Ja, ...", een getal of een plek [1, 2].
2. **Zinnen van 10 tot 15 woorden, met afwisseling.** Niet alles even kort: een tekst van alleen korte zinnen klinkt
   gehakt [2, 3]. Boven de 20 woorden splitsen.
3. **Actief en met een handelende persoon.** "Je kiest je inzet", niet "de inzet wordt gekozen" [1, 2].
4. **Eén woord per begrip.** Geen synoniemen door elkaar: wie "cel" en "bajes" en "gevangenis" leest, denkt aan drie
   dingen [1].
5. **Gewone woorden**, die een lezer ook aan de telefoon zou gebruiken. Moderne woorden boven ouderwetse [2].
6. **Kopjes die zeggen wat eronder staat**, liefst kort. Geen kopjes als vraag, behalve in de veelgestelde vragen [1, 2, 3].
7. **Concreet.** Algemene begrippen maak je concreet met een voorbeeld [2].
8. **Laat iemand meelezen** of lees na een pauze hardop [2]. 08 §Bouwvolgorde stap 8 doet dat al.

### 1.2 Waaraan lezers machinetekst herkennen

De lijsten van Wikipedia-redacteuren, de VU en Nederlandse columnisten noemen dezelfde kenmerken [4, 5, 6, 7]:

| Kenmerk | Hoe het eruitziet | In 08? |
|---|---|---|
| Gedachtestreepje | "— of –" voor nadruk of een tussenzin | Nee, nergens. Goed. |
| Drieslag | drie bijvoeglijke naamwoorden of drie zinsdelen, puur voor het ritme | Ja, 9 keer in spelerstekst (zie §2.2) |
| Valse reeks "van X tot Y" | een reeks die een spectrum suggereert | Ja, 6 keer in spelerstekst en 3 keer in beschrijvingen |
| "Niet X, maar Y" | tegenstelling als stijlfiguur | Nee. Goed. |
| Anafoor | "Zelfde account, zelfde personage, zelfde geld" | 1 keer |
| Samenvatten aan het eind | "Kortom", slotzin die alles herhaalt | Nee, maar elk slotblok is een vraag of formule (4 keer) |
| Reclamewoorden | "beleef", "ontdek", "naadloos", "rijk tapijt" | Nee. Goed. |
| Gladheid | geen enkele fout, geen eigen toon, alles even lang | Deels: de alinea's zijn bijna allemaal drie zinnen lang |
| Stelligheid | "altijd", "nooit", "elke" zonder voorbehoud | Ja, en een paar keer onwaar (zie §2.1) |
| Verzonnen feiten | beweringen die niet kloppen | Ja, de zwaarste fout van deze ronde (zie §2.1) |

Het laatste punt telt het zwaarst. Een lezer vergeeft een stijve zin, maar niet een belofte die het spel niet waarmaakt.

### 1.3 Bronnen

1. Stichting Lezen & Schrijven, *Checklist Lekker Duidelijk Schrijven*, https://www.lezenenschrijven.nl/sites/default/files/2025-10/202510_LES_checklist_LekkerDuidelijkSchrijven_V6.pdf
2. Onze Taal, *26 tips voor duidelijk schrijven*, https://onzetaal.nl/uploads/editor/OnzeTaal_26tips.pdf
3. IPLO, *Schrijftips taalniveau B1*, https://iplo.nl/digitaal-stelsel/toepasbare-regels/maken-testen/schrijfwijzer/schrijftips-taalniveau-b1/
4. Vrije Universiteit, *ALP-gids: AI-teksten herkennen*, https://vu.nl/nl/over-de-vu/meer-over/alp-gids-ai-teksten-herkennen
5. TechCrunch, *The best guide to spotting AI writing comes from Wikipedia*, https://techcrunch.com/2025/11/20/the-best-guide-to-spotting-ai-writing-comes-from-wikipedia/
6. Beutler Ink, *How to spot AI writing, according to Wikipedia*, https://www.beutlerink.com/blog/how-to-spot-ai-writing
7. BNNVARA, Amal Maatoug, *Deze titel is bedacht door ChatGPT, kijk maar naar het gedachtestreepje*, https://www.bnnvara.nl/artikelen/amal-maatoug-deze-titel-is-bedacht-door-chatgpt-kijk-maar-naar-het-gedachtestreepje
8. Team Taaladvies, *Liggend streepje en koppelteken*, https://www.vlaanderen.be/taaladvies/taaladviezen/liggend-streepje-koppelteken
9. CMS, *The ODR platform is closing: what businesses need to know*, https://cms.law/en/int/legal-updates/the-odr-platform-is-closing-what-businesses-need-to-know
10. Rijksoverheid, *Waar vind ik hulp bij gokproblemen?*, https://www.rijksoverheid.nl/documenten/vraag-en-antwoord/kansspelen/waar-vind-ik-hulp-bij-gokproblemen

---

## 2. Toets

### 2.1 Beloftes die het spel niet waarmaakt (eerst oplossen)

| # | Waar in 08 | Wat er staat | Wat er echt is | Bron |
|---|---|---|---|---|
| F1 | §4.8 kaarten, §4.9 "Kun je winnen door te betalen?" | VIP en High roller krijgen "{vip_buit}% meer buit" | Lidmaatschap geeft nooit kans of buit | koers §3.5, 01 §0 punt 10 en §13 |
| F2 | §4.2, §4.9, §4.13 | Speldag van {speldag_uur} uur, zaken betalen "elke speldag" uit | Geen speldag van 4 uur meer, één dagwissel om 5.00 uur; zaken vullen een kas die je ophaalt | 01 §0 punt 2, §13 |
| F3 | §4.2 "Energie", §4.9 gids stap 5 | tank vol "na {energie_vol_min} minuten" (nu 20) | tank loopt in uren vol; leden laden sneller op | 01 §0 punt 3 |
| F4 | §4.2 "Training en ontspannen" | sauna, weekend weg, minder fouten | Ontspannen verdwijnt | 01 §11 (Ontspannen: weg) |
| F5 | §4.2 "Wit en zwart geld", §4.9 gids stap 4 | "Wit geld zet je op de bank" en "Zet geld op de bank" | Zwart is contant, wit staat altijd op de bank; zwart kan niet naar de bank. Een nieuwe speler heeft na drie klussen alleen zwart geld, dus stap 4 lukt niet | 01 §8, `bank.js` |
| F6 | §4.2 "Je personage en kleding" | "Een maatpak maakt je geloofwaardiger bij fraude" | Effecten zijn inkomen, XP, vluchten, energie, kans; de zakenmanset geeft inkomen en kost vluchten | 06 §0, §6 (sets) |
| F7 | §4.4 "Hoe het speelt" | "Ondertitels staan altijd aan" | Ondertitels en overslaan volgen de instellingen | README verhaalmodus, "Cutscènes" |
| F8 | §4.4 | Kop "Seizoenen" boven "Hoofdstuk 1, 2, 3"; knop "Speel hoofdstuk 1 gratis" | Het spel zelf toont "Seizoen 1", "Seizoen 2 · coming soon", "Seizoen 4 · Wie is B.?" | README verhaalmodus |
| F9 | §4.4 | "Je rijdt zelf door de stad" | Luca fietst; de scooter komt pas op avond 3 | README "De scooter" |
| F10 | §4.5 "Als het misgaat" | "Met een goede advocaat of een lagere borg ben je sneller buiten" | Borg betaal je van de bank, een advocaat alleen om met zwart te betalen; straf hooguit 60 minuten | 01 §7.3, §7.4 |
| F11 | §4.8 VIP-kaart, §4.9 opzeggen | "VIP-kleding in de winkels" | VIP koopt in dezelfde winkels als Gratis; alleen High roller heeft een eigen lijn | 01 §13 |
| F12 | §4.3 "Je eigen huis" | "slaapt er om energie te krijgen" | Staat nergens in 05 of 01 | 05 §2 (woning), 01 §4.1 |
| F13 | §4.3, §4.9 | "telefoon van de laatste vijf jaar" | De ondergrens is nog een open vraag (iPhone 8 of Android uit 2019, ouder dan vijf jaar) | 04 beslispunt 2 |
| F14 | §4.6 "Speel met je hoofd erbij" | "Je ziet altijd hoe lang je speelt" | Een herinnering elke 15, 30 of 60 minuten als je die aanzet | 07 §7 |
| F15 | §4.6 | "Winst gaat meteen naar je contante geld" | Winst krijgt dezelfde verhouding wit en zwart als je inzet; het casino wast geen geld | 07 §0, §3.3 |
| F16 | §4.6 | "loketkansspel.nl" | De Rijksoverheid verwijst naar OpenOverGokken (openovergokken.nl); Loket Kansspel staat alleen nog in een oude metatekst | bron 10 |
| F17 | §4.17 art. 11 | "het Europese ODR-platform" | Gesloten sinds 20 juli 2025; de verwijzing hoeft niet meer en moet eruit | bron 9 |
| F18 | §4.9 "Ik ben mijn wachtwoord vergeten" | "als je lid bent, kunnen we je via je betaling terugvinden" | Een lid heeft altijd een e-mailadres (verplicht bij betalen, 08 §1 punt 5), dus dit geval bestaat niet | 08 §1 |
| F19 | §4.9 "Hoe begin ik het snelst?" | "de klussen die op je beginscherm staan" | Het eerste scherm heet Overzicht; "beginscherm" is in 08 ook het beginscherm van je telefoon | MC §3 |
| F20 | §4.10 | "Je hebt net al een bericht gestuurd. Wacht een uur" | De rem is drie berichten per uur | 08 §4.10 formulier |
| F21 | §4.13 casino | knoppen "Ja, ik ben 18 of ouder" en "Nee, terug" | 07 §7 heeft "Ik ben 18 of ouder" en "Terug"; MC: nooit Ja of Nee op een knop | 07 §7, MC §4 |
| F22 | §4.14 mail 6, §4.9, §4.19 | "hebben we je account verwijderd" en "antwoord binnen 7 dagen", maar ook "binnen {verwijder_dagen} dagen weg" en "Dit kun je niet terugdraaien" | Drie verschillende verhalen over hetzelfde | eigen tekst 08 |
| F23 | §4.11 bezwaar | "Iemand die er de eerste keer niet over besliste, kijkt er opnieuw naar" | Bij een klein bedrijf met één beheerder niet waar te maken | 08 §4.10 ("klein bedrijf") |
| F24 | §4.7 "De grote klus" | "Die doe je samen, en wat hij oplevert hangt af van hoe groot de familie is" | 01 rekent de buit met je rang; samen spelen staat er niet | 01 §11 (Families) |
| F25 | §4.12 nieuws | "Gebruikte codes zijn weer vrij" | 01 houdt alleen eenmalige servercodes; welke codes terugkomen is niet besloten | 01 §11 (Codes) |
| F26 | §4.8, §4.17 art. 5 | "per maand" | 01 §13 rekent "per 30 dagen" | 01 §13 |

### 2.2 Stijl: wat goed is

De basis is sterk. Er staat geen enkel gedachtestreepje in, geen u, bijna geen Engels, geen reclamewoord. Er zijn zinnen die
klinken alsof iemand uit de buurt ze zegt, en die moeten blijven:

- "Bedelen bij Centraal levert weinig op. Maar ergens moet je beginnen."
- "Iedereen begint als {rang_eerste}. Het is de enige rang die je krijgt zonder er iets voor te doen."
- "Wie in de stad een klus verprutst, heeft de politie in de achteruitkijkspiegel."
- "Het huis wint op den duur, ook hier."
- "We kijken ernaar en laten je niet weten wat eruit komt, want dat gaat alleen die speler aan."
- "Deze straat staat op geen enkele kaart. Misschien een typfout, misschien heeft iemand het bord weggehaald."
- Alle foutmeldingen bij inloggen en registreren: kort, zonder schuld, met een uitweg.

### 2.3 Stijl: wat zwak is

1. **Valse reeksen.** "Van X tot Y" staat er negen keer (banner voorpagina, tegel Misdaden, Verhaal, banner Misdaden,
   Casino, Families, drie beschrijvingen). Eén keer is een vondst, negen keer is een mal. Ik houd hem op de voorpagina
   ("Van {rang_eerste} tot {rang_laatste}") en bij het casino ("van roulette tot een kast vol vissen").
2. **Drieslagen voor het ritme.** "hoog, modern en altijd bezig" (letterlijk de verboden vorm uit 08 §6.4), "de bank, de
   beurs en het station", "Kunst, het casino en de mensen die alles al hebben", "Containers omleiden, de douane omkopen en
   een lading wegrijden", "Je stapt binnen ..., rijdt ... en zit ...", "Je rijdt ..., praat ... en kiest ...", "Je richt het
   in, zet ... en slaapt ...", "Heb je een vraag, gaat er iets mis of wil je ...", "Updates, veranderingen en
   aankondigingen". Drieslagen die informatie geven blijven, zoals "inzetten, winnen of opnemen".
3. **Vragen als slot.** "Klaar voor je eerste klus?", "Klaar om te beginnen?", "Op zoek naar een familie?". MC §4 noemt
   "Klaar om ...?" letterlijk als iets wat niet naar een mens klinkt.
4. **Te glad, alles even lang.** Bijna elke alinea is drie zinnen van 12 tot 16 woorden. Ik wissel af met een korte zin.
5. **Holle stukjes.** "een complete set geeft nog wat extra", "Alles wat je moet weten om te beginnen", "met de echte
   getallen uit het spel" (verboden in 08 §6.4), "Je personage maak je veel uitgebreider", "Het spel gaat gewoon door".
6. **Engels.** "een nobody" (staat in Van Dale, maar "niemand" is gewoon Nederlands), "Updates".
7. **Zinnen die schuren.**
   - "Een naam en een wachtwoord is genoeg": twee onderwerpen, enkelvoud. Beter een andere zin.
   - "niet controleren dat het account van jou is": moet "of".
   - "kun je tot dan zonder kosten afzien": "afzien" vraagt "ervan" en is ambtelijk.
   - "Een tweede account om jezelf te helpen, is valsspelen": komma maakt de zin stijf.
   - "Terug naar VIP gaat in bij de volgende maand": "gaat in vanaf".
   - "Bedacht?" (mail 5) is geen gangbare vraag. "Van gedachten veranderd?" wel.
   - "Aan het eind van elke speldag ... lopen er nieuwe opdrachten": "lopen" past niet bij opdrachten.
   - "Bij {aantal_trainingen} trainingen word je blijvend beter": leest als "na zoveel trainingen".
   - "Tijdstip waarop je bevestigde 16+ ... te zijn": tangconstructie.
   - "Wacht {rem_minuten} minuten": wordt "1 minuten" als de rem één minuut is.
8. **Hoofdletters en vaste vormen wisselen.** "Gratis · 16+ · Alleen spelgeld" (registreren) tegenover "16+ · casino 18+
   · alleen spelgeld" (voorpagina). "Hoofdstuk 1 van De Bezorger" tegenover "Seizoen". "pizzakoerier" tegenover
   "pizzabezorger" (README). "accountnaam" tegenover "gebruikersnaam". "het label HIGH ROLLER" in de bron, terwijl MC zegt
   dat hoofdletters op een label in CSS horen.
9. **Echte merken.** De cookiepagina noemt Google en Facebook, terwijl 08 §6.4 echte merken verbiedt. Ook niet nodig.
10. **Een vraag die geen vraag is.** "Ik ben mijn wachtwoord vergeten." staat tussen de vragen en gaat als `FAQPage` naar
    zoekmachines. Maak er een vraag van.

### 2.4 Worden de veelgestelde vragen beantwoord?

| Vraag | Oordeel |
|---|---|
| Wat is Onderwereld? | Ja. De Pixelstad en het verhaal ontbreken; één zin erbij. |
| Kost het iets? | Ja. |
| Vanaf welke leeftijd? | Ja, maar "een ouder" botst met "ouder of voogd" in de voorwaarden. |
| Moet ik iets downloaden? | Ja. |
| Op welke apparaten werkt het? | Half: "vijf jaar" is niet bewezen (F13). |
| Hoe begin ik het snelst? | Ja, met een fout woord (F19) en een te grote belofte ("elke klus"). |
| Klikspel of Pixelstad? | Ja, maar zegt niet dat de Pixelstad voor leden is. |
| Waarom mislukt mijn klus zo vaak? | Ja. |
| Wit en zwart geld? | Ja, maar volgens het oude model (F5). |
| Bajes? | Ja, maar "werkplaats" heet in 01 bajeswerk met klusjes, en ontsnappen kan één keer. |
| Energie kwijt als ik niet speel? | Half: begint niet met "Nee", en "zaken verdienen door" klopt alleen tot de kas vol is. |
| Ranglijst? | Ja. De tekst tussen haakjes kan weg: 01 schrapt de rivalen. |
| Voortgang bewaard? | Ja. |
| Wachtwoord vergeten | Ja, met een fout (F18). Kop is geen vraag. |
| Naam veranderen? | Ja. "accountnaam" wordt "gebruikersnaam". |
| Account verwijderen? | Ja, maar botst met mail 6 (F22) en noemt de site niet. |
| Winnen door te betalen? | Nee, onwaar (F1). |
| Casino meer terug? | Ja. Wel melden dat leden hoger mogen inzetten. |
| Hoe zeg ik op? | Ja, maar het pad verschilt van §4.8. |
| Spullen na opzeggen? | Half: wat gebeurt er met zaken boven de limiet van Gratis? Moet 01 beslissen. |
| Geld terug? | Half: de bedenktijd ontbreekt. |
| Cadeau? | Open (eigenaar). |
| Echt geld? | Ja. |
| Vals spelen melden? | Ja. |
| Verbannen? | Ja. Zeg welk onderwerp je kiest in het formulier. |
| Opnieuw beginnen? | Ja. |
| Gegevens? | Half: het IP-adres en betaalgegevens ontbreken, terwijl de privacyverklaring ze noemt. |
| Contact? | Ja. |

---

## 3. Alle wijzigingen, oud en nieuw

Nummering per paragraaf van 08. Teksten die ik niet noem, blijven zoals ze zijn. Nieuwe plaatshouders staan in §7.

### 3.1 Voorpagina (§4.1)

De volledige nieuwe tekst staat in §4. Hier de verschillen.

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 1.1 | **Pixelstad** · Loop en rijd zelf door een stad met stukjes Rotterdam, Utrecht en Amsterdam. | **Pixelstad** · Loop en rijd zelf door een stad met stukjes Rotterdam, Utrecht en Amsterdam. Voor VIP en High roller. | belofte: niet gratis |
| 1.2 | **Verhaal** · De Bezorger: een pizzakoerier van zestien die de verkeerde mensen leert kennen. | **Verhaal** · De Bezorger: een pizzabezorger van zestien die de verkeerde mensen leert kennen. Seizoen 1 is gratis. | woord uit README, wat gratis is |
| 1.3 | Een naam en een wachtwoord is genoeg. Een e-mailadres is handig, want dan kun je je wachtwoord herstellen. | Je hebt alleen een naam en een wachtwoord nodig. Geef je ook je e-mailadres op, dan kun je je wachtwoord herstellen als je het vergeet. | congruentie, "handig" is hol |
| 1.4 | Kies je gezicht, haar en bouw, en een achtergrond die je een klein voordeel en een klein nadeel geeft. | Kies hoe je eruitziet en waar je vandaan komt. Je achtergrond geeft je een klein voordeel en een klein nadeel. | lange zin met drieslag |
| 1.5 | **Klaar voor je eerste klus?** | **Je eerste klus wacht bij Centraal.** | slotvraag |

### 3.2 Spel (§4.2)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 2.1 | Je bent een nobody met {startgeld} en een matras onder de brug. Met klussen verdien je geld en ervaring, en met ervaring stijg je in rang. | Je begint als niemand, met {startgeld} en een matras onder de brug. Met klussen verdien je geld en ervaring. Met genoeg ervaring stijg je in rang. | Engels, lange zin |
| 2.2 | **Een speldag** / Een speldag duurt {speldag_uur} uur, dus er gaan er {speldagen_per_dag} in een echte dag. Aan het eind van elke speldag betalen je zaken uit en lopen er nieuwe opdrachten. Je hoeft er niet de hele dag bij te zijn: wat je zaken verdienen, staat klaar als je terugkomt. | **Een dag in Onderwereld** / Om {dagwissel} uur 's ochtends begint een nieuwe dag. Dan krijg je {aantal_dagdoelen} nieuwe dagdoelen en heeft je familie een nieuwe grote klus. Je hoeft er niet de hele dag bij te zijn. Je zaken verdienen door tot hun kas vol is, en een baantje loopt ook als je weg bent. | F2 |
| 2.3 | Elke klus kost energie. Je begint met {energie_start} punten en er komt er elke {energie_seconden} seconden een bij, dus na {energie_vol_min} minuten is je tank weer vol. Na een klus moet je even wachten voor je hem opnieuw doet. Intussen kun je trainen, werken of een andere klus doen. | Elke klus kost energie. Je tank heeft {energie_tank} punten en er komt {energie_tempo} een bij. Van leeg tot vol duurt {energie_vol}. Na een klus staat die klus even op wacht, dus intussen kies je een andere, of je gaat trainen of werken. | F3, "hem" verwees naar de klus |
| 2.4 | Vanaf {rang_carjacken} mag je auto's stelen, vanaf {rang_huurmoord} neem je huurmoorden aan. | Vanaf {rang_carjacken} steel je auto's, vanaf {rang_huurmoord} neem je huurmoorden aan. | twee helften gelijk |
| 2.5 | Wat je met misdaad verdient, is zwart. Daar kun je niet alles mee kopen: een woning of een zaak wil wit geld zien. Zwart geld maak je wit met je zaken, of je laat het iemand anders doen tegen een flinke vergoeding. Wit geld zet je op de bank, waar het veilig staat als je wordt opgepakt. | Wat je met klussen verdient, is zwart geld. Dat heb je contant op zak. Een woning, een zaak of aandelen betaal je met wit geld, en wit geld staat altijd op de bank. Zwart geld maak je wit via je zaken of bij een witwasser, en dat kost altijd iets. Word je opgepakt, dan ben je een deel kwijt van wat je op zak hebt. Wat in je kluis thuis ligt, blijft liggen. | F5, woord "klus" |
| 2.6 | Kleding doet meer dan er goed uitzien. Een maatpak maakt je geloofwaardiger bij fraude, maar valt op als je wegrent. Een trainingspak is precies andersom. Elk stuk heeft een voordeel en een nadeel, en een complete set geeft nog wat extra. | Kleding doet meer dan er goed uitzien. In een maatpak verdien je meer met je zaken, maar je rent er slecht in. Een trainingspak is precies andersom. Elk stuk heeft een voordeel en een nadeel. Draag je drie of vijf stukken van één set, dan krijg je er een voordeel bij, en ook het nadeel van die stijl. | F6, "wat extra" is hol |
| 2.7 | Je begint onder de Berlagebrug en kunt doorgroeien tot {woning_laatste}. Er zijn {aantal_woningen} woningen, die je zelf inricht. Daarnaast koop je zaken die elke speldag uitbetalen, en auto's die je zelf steelt of koopt. | Je begint onder de Berlagebrug. Er zijn {aantal_woningen} woningen, tot en met {woning_laatste}, en je richt ze zelf in. Daarnaast koop je zaken. Hun winst loopt in een kas die je ophaalt. Auto's steel je of koop je. | F2 |
| 2.8 | **Training en ontspannen** / Bij {aantal_trainingen} trainingen word je blijvend beter in een vak, zoals sloten openen of vluchten. Ontspannen werkt de andere kant op: het haalt de spanning weg, zodat je minder fouten maakt. Een middag in de sauna of een weekend weg, dat kost geld en tijd. | **Training** / Er zijn {aantal_trainingen} trainingen. Elke training maakt je blijvend beter in één ding, zoals sloten kraken of vluchten. Je zet hem aan en komt later terug: een training kost tijd en geld. | F4, dubbelzinnig "Bij" |
| 2.9 | **Klaar om te beginnen?** [Speel gratis] | **Het matras onder de brug ligt klaar.** [Speel gratis] | slotvraag, MC verbiedt "Klaar om" |

### 3.3 Pixelstad (§4.3)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 3.1 | In de Pixelstad loop je zelf door de straten. Je stapt binnen bij de bank, rijdt met een gestolen auto naar de haven en zit 's nachts in de achterkamer van het casino. | In de Pixelstad loop je zelf door de straten, en achter elke deur zit iets. Je rijdt een gestolen auto naar de haven of zit 's nachts in de achterkamer van het casino. | drieslag |
| 3.2 | Voor VIP en High roller. Zelfde account, zelfde personage, zelfde geld als in het klikspel. | Voor VIP en High roller. Je account, je personage en je geld uit het klikspel gaan mee. | anafoor |
| 3.3 | **Maashaven** lijkt op Rotterdam: hoog, modern en altijd bezig. Hier gaat het om smokkel en de haven. | **Maashaven** lijkt op Rotterdam, met torens en havenkranen. Hier draait het om smokkel. | verboden drieslag |
| 3.4 | **Domstad** lijkt op Utrecht, met de werven langs de gracht en kelders onder de straat. Hier zit het geld: de bank, de beurs en het station. | **Domstad** lijkt op Utrecht, met werven langs de gracht en de Domtoren boven alles uit. Hier zit het geld, en hier woon je zelf. | drieslag, 05 §1.1 |
| 3.5 | **Grachtengordel** lijkt op Amsterdam, met smalle panden en bruggetjes. Kunst, het casino en de mensen die alles al hebben. | **Grachtengordel** lijkt op Amsterdam, met smalle panden en bruggetjes. Hier staan het casino en het museum. | zinsfragment met drieslag |
| 3.6 | **Lopen, rijden of door je eigen ogen** | **Van boven of door je eigen ogen** | kop mengt twee dingen |
| 3.7 | Je bekijkt de stad van boven, van achter je personage of door zijn ogen. | Je bekijkt de stad van boven, van achter je personage of door je eigen ogen. | personage kan een vrouw zijn |
| 3.8 | **In de haven.** Containers omleiden, de douane omkopen en een lading wegrijden voor de dag begint. | **In de haven.** Je leidt een container om en rijdt de lading weg voor het licht wordt. | drieslag, zinsfragment |
| 3.9 | **Je eigen huis.** Je richt het in, zet je auto's in de garage en slaapt er om energie te krijgen. | **Je eigen huis.** Je loopt er rond en richt het in zoals je wilt. | F12, drieslag |
| 3.10 | **{stad_missies_vip} missies** met een eigen opdrachtgever, die je in het klikspel niet tegenkomt. | **{stad_missies_vip} missies** in drie verhaallijnen, elk met een eigen opdrachtgever. Die kom je in het klikspel niet tegen. | 05 §4, korter |
| 3.11 | Met VIP heb je de stad en {stad_gebouwen_vip} gebouwen. High roller krijgt er {stad_gebouwen_extra} bij, waaronder een penthouse met uitzicht over de Maas, een jacht in de privéhaven, een hangar op het vliegveld en een besloten club waar rechters aan tafel zitten. Daarmee komen er {stad_missies_extra} missies bij die je als VIP niet kunt doen. | Met VIP kom je in alle wijken en in {stad_gebouwen_vip} gebouwen. High roller krijgt er {stad_gebouwen_extra} bij. Daar zitten een penthouse met uitzicht over de Maas bij, een jacht in de privéhaven, een privéjet op het vliegveld en een besloten club waar rechters aan tafel zitten. Met die plekken komen er {stad_missies_extra} missies bij die VIP niet kan doen. | lange zin gesplitst, "jet" gelijk aan de menukaart |
| 3.12 | Een computer of een telefoon van de laatste vijf jaar en een recente browser. | Een computer of telefoon van {apparaat_min} of nieuwer, en een recente browser. | F13 |
| 3.13 | **De stad ligt open.** [Word VIP of High roller] | **De stad is er voor VIP en High roller.** [Bekijk het lidmaatschap] | ligt niet open voor wie geen lid is; knop gelijk aan banner |

### 3.4 Verhaal (§4.4)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 4.1 | [Speel hoofdstuk 1 gratis] (twee keer) | [Speel seizoen 1 gratis] | F8 |
| 4.2 | Je volgt Luca van zijn eerste bezorgrit tot de keuzes die hij later liever anders had gemaakt. Wat je kiest, komt later terug. | Je volgt Luca vanaf zijn eerste bezorgrit. Hij maakt keuzes die hij later liever anders had gemaakt, en wat jij kiest, komt later terug. | valse reeks; "jij" voor nadruk |
| 4.3 | **Seizoenen** / **Hoofdstuk 1 · Dozen.** Gratis voor iedereen. / **Hoofdstuk 2 · Twee bazen.** Voor VIP en High roller. / **Hoofdstuk 3 · De hoek.** Voor VIP en High roller. | **Seizoenen** / **Seizoen 1 · Dozen.** Gratis voor iedereen. / **Seizoen 2 · Twee bazen.** Voor VIP en High roller. / **Seizoen 3 · De hoek.** Voor VIP en High roller. | F8 |
| 4.4 | Je rijdt zelf door de stad, praat met mensen en kiest wat Luca zegt. Tussendoor zie je korte filmpjes. Ondertitels staan altijd aan, en filmpjes kun je overslaan. | Je fietst zelf door de stad, en later rijd je scooter. In gesprekken kies je wat Luca zegt. Tussendoor zie je korte filmpjes. Ondertitels en overslaan zet je aan of uit bij de instellingen. | F7, F9, drieslag |
| 4.5 | "Word VIP om verder te lezen" | "Word VIP om verder te spelen" | je speelt het |

### 3.5 Misdaden (§4.5)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 5.1 | Er zijn {aantal_misdaden} klussen, van bedelen bij Centraal tot een overval op de bank. Bij de meeste speel je een kort spel, en hoe beter je dat doet, hoe groter je kans en je buit. | Er zijn {aantal_misdaden} klussen. De kleinste is bedelen bij Centraal, de grootste een bankoverval. Bij elke klus speel je een kort spel, en hoe beter je speelt, hoe groter je kans en je buit. | valse reeks; 01: elke klus heeft een spel |
| 5.2 | Een slot kraken doe je met gevoel en timing. Zakkenrollen draait om het juiste moment. Bij een overval moet je snel kiezen wat je meeneemt. Hoe beter je speelt, hoe meer het oplevert. Je kunt een spel ook overslaan, maar dan is je kans kleiner. | Bij zakkenrollen wacht je tot je doelwit wegkijkt. Een kluis kraak je door op het goede moment te klikken, en zelfs bij bedelen moet je de juiste toon treffen. Je kunt het spel overslaan. Dan is je kans kleiner en je buit lager. | drie gelijke zinnen; herhaling van 5.1; buit hoort erbij (01 §0) |
| 5.3 | **Betrapt.** Je rent weg of je trapt het gaspedaal in. Dat speel je zelf. | **Betrapt.** Je vlucht, je probeert je eruit te praten of je gaat mee. Vluchten speel je zelf. | 01 §7.2 |
| 5.4 | **Gepakt.** Je wordt verhoord en krijgt een straf. Met een goede advocaat of een lagere borg ben je sneller buiten. | **Gepakt.** Je bent een deel van je zwarte geld op zak kwijt en je gaat de cel in, hooguit {cel_max}. | F10 |
| 5.5 | **In de bajes.** Je zit je tijd uit, werkt in de werkplaats of probeert te ontsnappen. Het spel gaat gewoon door. | **In de bajes.** Je zit je straf uit, doet klusjes om hem korter te maken, betaalt borg of waagt één ontsnappoging. Daarna ga je verder waar je was. | 01 §7.3 en §7.4, hol slot |
| 5.6 | Die betalen goed, maar iemand komt ooit verhaal halen. | Die betalen goed, maar soms komen de mensen van je doelwit verhaal halen. | "ooit" belooft iets wat 1 op 5 keer gebeurt (01 §11) |
| 5.7 | **Eerste klus vandaag nog.** | **Bedelen bij Centraal kan meteen.** | fragment, reclametoon |
| 5.8 | (bouwer) Lege waarden als "nee", niet als streepje. | blijft | goed |

### 3.6 Casino (§4.6)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 6.1 | 1. Je kiest je inzet. Hoeveel je mag inzetten, hangt af van je casinokaart. | 1. Je kiest je inzet. Hoeveel je mag inzetten, hangt af van je casinokaart en je lidmaatschap. | 07 §5, 01 §13 |
| 6.2 | 2. Je speelt. De uitslag komt van de server, niet van je eigen browser. | 2. Je speelt. De uitslag bepaalt onze server, niet je browser. | "eigen" is overbodig |
| 6.3 | 3. Winst gaat meteen naar je contante geld. | 3. Je winst staat meteen bij je geld, in dezelfde verhouding wit en zwart als je inzet. Het casino wast geen geld. | F15 |
| 6.4 | Het is spelgeld, maar het blijft gokken. Je ziet altijd hoe lang je speelt en hoeveel je deze keer hebt gewonnen of verloren. Je kunt zelf een grens per speldag instellen. Merk je dat gokken in het echt een probleem wordt, kijk dan op loketkansspel.nl. | Het is spelgeld, maar het blijft gokken. Je kunt zelf grenzen zetten aan je verlies en je speeltijd per dag. Als je wilt, zegt het casino elk kwartier hoe lang je speelt en wat je netto hebt gewonnen of verloren. Een pauze nemen kan ook, van een uur tot een maand. Merk je dat gokken met echt geld een probleem wordt, kijk dan op openovergokken.nl. | F14, F16, F2 |
| 6.5 | **Gemiddeld komt {rtp}% van je inzet terug.** Dat is een gemiddelde over heel veel rondes. In één avond kan het alle kanten op. | **Gemiddeld komt {rtp}% van je inzet terug.** Dat geldt over heel veel rondes. In één avond kan het alle kanten op. | "gemiddeld" twee keer |
| 6.6 | (beschrijving) {aantal_casinospellen} casinospellen met spelgeld, van roulette tot blackjack. | {aantal_casinospellen} casinospellen met spelgeld, zoals roulette en blackjack. | valse reeks (blackjack is geen uiterste) |

### 3.7 Families (§4.7)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 7.1 | Alleen kom je niet ver. Er zijn {aantal_families} families, van een straatbende uit West tot de oudste familie van Europa. Je kunt maar bij één tegelijk horen. | Alleen kom je niet ver. Er zijn {aantal_families} families, elk met een eigen voordeel. De Nieuwe Garde neemt je al vroeg aan, bij de Erven Morano komt zelden een stoel vrij. Je hoort bij één familie tegelijk. | valse reeks, concreter; beide families blijven in 01 §11 |
| 7.2 | Daarna begin je als {famrang_eerste} en klim je via opdrachten naar {famrang_laatste}. Wie de baas wil worden, moet de huidige baas verslaan. | Daarna begin je als {famrang_eerste}. Met klussen voor de familie verdien je eer, en met eer klim je op tot {famrang_laatste}. Wie de baas wil worden, moet de huidige baas verslaan in een duel. | "opdrachten" is vaag; 01 §11 |
| 7.3 | Elke dag heeft je familie één grote klus. Die doe je samen, en wat hij oplevert hangt af van hoe groot de familie is en welke spullen jullie hebben. | Elke dag heeft je familie één grote klus. Die is zwaarder dan wat je alleen doet, en levert ook meer op. | F24; laat 01 de rest bevestigen |
| 7.4 | **Op zoek naar een familie?** [Speel gratis] | **Een familie kies je in het spel, vanaf {rang_familie}.** [Speel gratis] | slotvraag |
| 7.5 | (beschrijving) Sluit je aan bij een familie, klim van {famrang_eerste} tot {famrang_laatste} en doe elke dag de grote klus. | Sluit je aan bij een familie, verdien eer en word ooit {famrang_laatste}. Elke dag wacht er een grote klus. | valse reeks |

### 3.8 Lidmaatschap (§4.8)

Volledig herschreven in §5. De kern van de wijzigingen:

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 8.1 | Het klikspel is gratis. Wil je meer, dan kies je VIP of High roller. Opzeggen kan elke maand. | Het klikspel is gratis. Met VIP of High roller gaat alles sneller en krijg je de Pixelstad erbij. Opzeggen kan wanneer je wilt. | zegt wat "meer" is; "elke maand" klonk als een vast moment |
| 8.2 | - Hoofdstuk 1 van De Bezorger | - Seizoen 1 van De Bezorger | F8 |
| 8.3 | - Normale wachttijden | - Gewone wachttijden en energie | "normaal" suggereert dat het slecht is |
| 8.4 | Sneller spelen, en de Pixelstad. | Alles sneller, en de Pixelstad. | komma voor "en" bij twee woorden weg; kort |
| 8.5 | - {vip_buit}% meer buit / - {hr_buit}% meer buit | (weg) | F1 |
| 8.6 | - VIP-kleding in de winkels | - Zwart geld gaat vanzelf naar je kluis | F11; 01 §13 |
| 8.7 | - Wachttijden {vip_wacht}% van normaal | - Wachttijden {vip_wacht}% korter, en je energie komt sneller terug | korter zegt de speler meer dan "75% van normaal" |
| 8.8 | - Een eigen kledinglijn en het label HIGH ROLLER | - Een eigen kledinglijn en het label High roller naast je naam | MC: hoofdletters in CSS |
| 8.9 | Voor {prijs_verschil} per maand meer dan VIP heb je alles. | High roller kost {prijs_verschil} per maand meer dan VIP. | reclamezin; het getal zegt genoeg |
| 8.10 | (nieuw) | Je kans bij een klus, je buit en de kansen in het casino zijn voor iedereen gelijk. Betalen maakt je sneller, niet beter. | koers §3.5; voorkomt vragen |
| 8.11 | Hier staat alles wat verschilt, met de echte getallen uit het spel. | Alles wat verschilt, tot op de seconde. | verboden woorden 08 §6.4 |
| 8.12 | Daarna wordt het elke maand automatisch afgeschreven. | Daarna schrijven we het elke maand vanzelf af. | lijdende vorm |
| 8.13 | Je zegt op in het spel onder Profiel, Lidmaatschap, of hier op de site als je bent ingelogd. Eén klik en een bevestiging. | Je zegt op in het spel onder Profiel, Lidmaatschap, of op de site onder Mijn account. Je klikt op Opzeggen en bevestigt. | zelfde pad als de vraag "Hoe zeg ik op?" |
| 8.14 | Zeg je nee, dan begint het pas na die {bedenktijd_dagen} dagen en kun je tot dan zonder kosten afzien. | Zeg je nee, dan begint het pas na die {bedenktijd_dagen} dagen. Tot dan kun je kosteloos afzeggen. | "afzien" zonder "ervan" |
| 8.15 | Terug naar VIP gaat in bij de volgende maand. | Terug naar VIP gaat in vanaf de volgende maand. | voorzetsel |
| 8.16 | (korte tabel, rij) Buit | Energie | F1 |

### 3.9 Hulp en veelgestelde vragen (§4.9)

| # | Vraag | Oud | Nieuw | Reden |
|---|---|---|---|---|
| 9.1 | Wat is Onderwereld? | ... Alle personen, families en verhalen zijn verzonnen. | Een Nederlands maffiaspel dat je in je browser speelt. Je begint als {rang_eerste} met {startgeld} spelgeld en werkt je met klussen op tot {rang_laatste}. Leden kunnen ook de Pixelstad in, en er is een verhaal apart: De Bezorger. Alle personen, families en verhalen zijn verzonnen. | volledig |
| 9.2 | Kost het iets? | ... Dat kost {prijs_vip} of {prijs_hr} per maand. | Nee. Het klikspel is gratis. Wil je de Pixelstad en het hele verhaal, dan word je VIP voor {prijs_vip} of High roller voor {prijs_hr} per maand. | wie kost wat |
| 9.3 | Vanaf welke leeftijd? | ... ben je jonger, dan moet een ouder het lidmaatschap afsluiten. | Vanaf 16 jaar, want het spel gaat over misdaad. Voor het casino moet je 18 zijn. Betalen kan ook pas vanaf 18. Ben je jonger, dan sluit een ouder of voogd het lidmaatschap voor je af. | gelijk aan voorwaarden 5.3, puntkomma weg |
| 9.4 | Op welke apparaten werkt het? | Voor de Pixelstad is een apparaat van de laatste vijf jaar beter. | Voor de Pixelstad heb je een apparaat van {apparaat_min} of nieuwer nodig. | F13 |
| 9.5 | Hoe begin ik het snelst? | Doe de klussen die op je beginscherm staan. Het spel laat je zien wat nu kan en wat je volgende doel is. Train tussendoor, want dat maakt elke klus daarna makkelijker. | Doe de klussen die op je Overzicht staan. Daar zie je ook wat je volgende doel is. Zet tussendoor een training aan, dan worden de klussen die je vaak doet makkelijker. | F19, "elke" te groot |
| 9.6 | Klikspel of Pixelstad? | ... Je geld, je personage en je rang zijn in allebei hetzelfde. | In het klikspel kies je wat je doet uit menu's. In de Pixelstad loop en rijd je zelf door de stad, en zijn er gebouwen en missies die het klikspel niet heeft. De Pixelstad is voor VIP en High roller. Je geld, je personage en je rang neem je mee van het een naar het ander. | wie erin mag |
| 9.7 | Waarom mislukt mijn klus zo vaak? | Je kans wordt groter als je het spel bij de klus goed speelt, als je traint en als je hoger in rang komt. | In het begin lukt niet alles, en dat hoort zo. Je kans wordt groter als je het spel bij de klus goed speelt en als je traint. Kies ook klussen die bij je rang passen. | rang verhoogt de kans niet (01 §6) |
| 9.8 | Wit en zwart geld? | Zwart geld verdien je met misdaad. Voor een woning, een zaak of de bank heb je wit geld nodig. Je maakt zwart geld wit via je zaken of bij iemand die dat voor je regelt. | Zwart geld verdien je met klussen en heb je contant op zak. Wit geld staat op de bank, en daarmee koop je een woning, een zaak of aandelen. Zwart geld maak je wit via je zaken of bij een witwasser. Dat kost altijd iets. | F5 |
| 9.9 | Bajes? | Je kunt een tijd geen klussen doen. Je kunt je straf uitzitten, werken in de werkplaats, borg betalen of proberen te ontsnappen. Na je straf ga je gewoon verder. | Je kunt een tijd geen klussen doen. Je zit je straf uit, doet klusjes om hem korter te maken, betaalt borg van je bank of probeert één keer te ontsnappen. Een straf duurt hooguit {cel_max}. | 01 §7 |
| 9.10 | Energie kwijt als ik niet speel? | Je energie loopt op tot je tank vol is. Daarna komt er niets meer bij. Wat je zaken verdienen, loopt wel door. | Nee. Je energie loopt op tot je tank vol is, daarna komt er niets meer bij. Je zaken verdienen door tot hun kas vol is, na {kas_vol}. Kom dus op tijd terug om hem op te halen. | antwoord vooraan, F2 |
| 9.11 | Ranglijst | (tekst tussen haakjes voor de bouwer) | Alleen echte spelers. Wie vals speelt, halen we eraf. (De alternatieve zin kan weg: 01 §11 schrapt de rivalen.) | besluit genomen |
| 9.12 | Ik ben mijn wachtwoord vergeten. | ... Zonder e-mailadres kunnen we niet controleren dat het account van jou is. Neem dan contact op; als je lid bent, kunnen we je via je betaling terugvinden. | **Ik ben mijn wachtwoord vergeten. Wat nu?** / Heb je een e-mailadres aan je account gekoppeld, kies dan bij het inloggen "Wachtwoord vergeten". Je krijgt dan een link. Zonder e-mailadres kunnen we niet nagaan of het account van jou is, en dan kunnen we je wachtwoord niet herstellen. | geen vraag, "dat" wordt "of", F18 |
| 9.13 | Kan ik mijn naam veranderen? | Je accountnaam niet. Je bijnaam in het spel wel, onder Profiel. | Je gebruikersnaam niet. Je bijnaam in het spel wel, onder Profiel. | één woord |
| 9.14 | Hoe verwijder ik mijn account? | In het spel onder Profiel, Account, Account verwijderen. Je vult je wachtwoord in en bevestigt. Binnen {verwijder_dagen} dagen zijn je account en je spelstand weg. Heb je een lidmaatschap, zeg dat dan eerst op. | In het spel onder Profiel, Account, of op de site onder Mijn account. Je vult je wachtwoord in en bevestigt. Je account is meteen dicht. Na {verwijder_dagen} dagen zijn je account en je spelstand voorgoed weg. Tot die tijd kun je ons vragen het terug te zetten. Heb je een lidmaatschap, zeg dat dan eerst op. | F22 (voorstel, zie beslispunt 4) |
| 9.15 | Kun je winnen door te betalen? | Een beetje sneller, ja. VIP en High roller hebben kortere wachttijden en wat meer buit, en ze krijgen de Pixelstad. Maar elke rang en elke klus in het klikspel is ook gratis te halen. Spelgeld, munten of kisten kun je nooit kopen. | Nee. Je gaat sneller, maar je wint niet makkelijker. VIP en High roller hebben kortere wachttijden, laden sneller energie op en krijgen de Pixelstad. Je kans bij een klus, je buit en de kansen in het casino zijn voor iedereen gelijk. Elke rang en elke klus in het klikspel haal je ook gratis. Spelgeld kun je nooit kopen. | F1; munten en kisten bestaan niet meer (01 §11) |
| 9.16 | Casino meer terug? | Nee. De kansen in het casino zijn voor iedereen gelijk. | Nee. De kansen in het casino zijn voor iedereen gelijk. Leden mogen wel hoger inzetten. | volledig |
| 9.17 | Hoe zeg ik op? | ... Of hier op de site, als je bent ingelogd, onder Mijn account. Je houdt alles tot het eind van de betaalde maand. | In het spel onder Profiel, Lidmaatschap, Opzeggen. Of op de site onder Mijn account. Je houdt alles tot het eind van de maand die je al hebt betaald. | gelijk aan 8.13 |
| 9.18 | Spullen na opzeggen? | Wat alleen voor leden is, zoals VIP-kleding en gebouwen in de stad, kun je pas weer gebruiken als je opnieuw lid wordt. | Alles wat je hebt verdiend, blijft van jou. Wat alleen voor leden is, zoals de Pixelstad en de kleding van High roller, kun je weer gebruiken als je opnieuw lid wordt. [[ONTWERP 01: wat gebeurt er met zaken en auto's boven de limiet van Gratis?]] | F11, open vraag |
| 9.19 | Geld terug? | Neem contact op met de datum van de betaling. | Ben je dubbel afgeschreven of klopt er iets niet door een fout van ons, dan krijg je het terug. Stuur ons een bericht met de datum van de betaling. Heb je bij het afsluiten gekozen om pas na {bedenktijd_dagen} dagen te beginnen, dan kun je tot die dag kosteloos afzeggen. Een lopende maand betalen we niet terug als je zelf opzegt. | bedenktijd ontbrak |
| 9.20 | Verbannen | Denk je dat het niet klopt, stuur ons dan binnen 30 dagen een bericht met je gebruikersnaam. | Denk je dat het niet klopt, stuur ons dan binnen 30 dagen een bericht via de contactpagina. Kies het onderwerp "Ban of bezwaar" en noem je gebruikersnaam. | waar en hoe |
| 9.21 | Gegevens | We bewaren je naam, je wachtwoord (versleuteld), je spelstand en, als je die opgeeft, je e-mailadres. | Zo weinig mogelijk. We bewaren je gebruikersnaam, je wachtwoord (versleuteld), je spelstand, je IP-adres voor de beveiliging en, als je die opgeeft, je e-mailadres. Ben je lid, dan bewaren we ook je betalingen. Alles staat in de privacyverklaring. | gelijk aan §4.16 |
| 9.22 | gids stap 3 | **Train één keer.** Kies een vak dat past bij de klussen die je het meest doet. | **Zet een training aan.** Kies iets wat past bij de klussen die je het meest doet. | "vak" is vreemd voor sloten kraken |
| 9.23 | gids stap 4 | **Zet geld op de bank.** Wat op de bank staat, ben je niet kwijt als je wordt opgepakt. | **Neem een baantje.** Het loopt door als je weg bent en betaalt wit geld. | F5: kan niet met zwart geld |
| 9.24 | gids stap 5 | **Kom terug als je energie vol is.** Dat is na {energie_vol_min} minuten. | **Kom terug als je energie vol is.** Op je eerste dag duurt dat {energie_vol_eerste_dag}. | F3 |

### 3.10 Contact (§4.10)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 10.1 | Heb je een vraag, gaat er iets mis of wil je een speler melden? Stuur ons een bericht. We antwoorden meestal binnen {reactietijd}. | Stuur ons een bericht. We antwoorden meestal binnen {reactietijd}. | drieslag als vraag; de onderwerpen staan al in het formulier |
| 10.2 | We sturen een kopie naar {e-mail}. Je hoort binnen {reactietijd} van ons. | We sturen een kopie naar {e-mail}. Je hoort meestal binnen {reactietijd} van ons. | belofte gelijk aan de kop |
| 10.3 | Je hebt net al een bericht gestuurd. Wacht een uur voor je er nog een stuurt. | Je hebt het afgelopen uur al drie berichten gestuurd. Over {rem_tijd} kun je er weer een sturen. | F20 |
| 10.4 | We hebben geen telefoon voor spelers. Een bericht komt het snelst bij de juiste persoon. | We hebben geen telefoonnummer voor spelers. Met een bericht kom je het snelst bij de juiste persoon. | "telefoon" is het toestel |

### 3.11 Spelregels (§4.11)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 11.1 | 5. Eén account per persoon. Een tweede account om jezelf te helpen, is valsspelen. | 5. Eén account per persoon. Wie een tweede account gebruikt om zichzelf te helpen, speelt vals. | komma, stijf |
| 11.2 | Iemand die er de eerste keer niet over besliste, kijkt er opnieuw naar. Je hoort binnen 14 dagen wat we besluiten. | We kijken er opnieuw naar, en als het kan doet iemand anders dat dan de eerste keer. Binnen 14 dagen hoor je wat we besluiten. | F23, tangconstructie |

### 3.12 Nieuws (§4.12)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 12.1 | Sinds 5 december lag het spel stil. We hebben de tijd gebruikt om het grotendeels opnieuw te bouwen, en vandaag gaat het weer open. | Op 5 december ging het spel offline. We hebben het daarna voor een groot deel opnieuw gebouwd, en vandaag gaat het weer open. | "sinds" met verleden tijd |
| 12.2 | De Pixelstad is groter en lijkt nu op Rotterdam, Utrecht en Amsterdam tegelijk. Je personage maak je veel uitgebreider, en je kleding geeft je voordelen én nadelen. De minigames reageren direct, ook op je telefoon. Het casino rekent zijn uitslagen op de server uit. | De Pixelstad is groter en bestaat nu uit drie delen: een stuk Rotterdam, een stuk Utrecht en een stuk Amsterdam. Je personage kun je veel uitgebreider maken, en elk kledingstuk heeft een voordeel en een nadeel. De minigames reageren meteen, ook op je telefoon. Het casino bepaalt de uitslag op de server. | "tegelijk" klopt niet, hol "maak je uitgebreider" |
| 12.3 | Gebruikte codes zijn weer vrij. | [[ONTWERP 01: alleen als het zo is: "Codes die je eerder hebt ingewisseld, kun je opnieuw gebruiken."]] | F25 |
| 12.4 | Je kunt nu echt lid worden. Wat je krijgt, staat op de pagina Lidmaatschap. | Je kunt nu lid worden. Wat je krijgt, staat bij Lidmaatschap. | "echt" suggereert dat het eerder nep was |
| 12.5 | Vind je een fout? Laat het ons weten via contact. Je kunt er spelgeld mee verdienen. | Vind je een fout, laat het ons dan weten via contact. Wie hem als eerste meldt, krijgt spelgeld. | gelijk aan spelregel 7 |

### 3.13 Inloggen, registreren en meldingen (§4.13)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 13.1 | Gratis · 16+ · Alleen spelgeld | Gratis · 16+ · alleen spelgeld | gelijk aan voorpagina |
| 13.2 | **Begin je carrière** | **Maak je account** | reclametoon; knop zegt hetzelfde |
| 13.3 | - Je start als {rang_eerste} met {startgeld} spelgeld / - Je voortgang wordt bewaard, op elk apparaat | - Je begint als {rang_eerste} met {startgeld} spelgeld / - Je speelt verder op elk apparaat | "start" naast "begint"; lijdende vorm |
| 13.4 | 429: Je hebt het te vaak geprobeerd. Wacht {rem_minuten} minuten en probeer het dan opnieuw. | Je hebt het te vaak geprobeerd. Probeer het over {rem_tijd} opnieuw. | "1 minuten" |
| 13.5 | Je kunt weer spelen vanaf {datum} om {tijd}. Reden: {reden}. | Je kunt weer spelen vanaf {datum} om {tijd} uur. Reden: {reden}. | 08 §6.3 "om 21.00 uur" |
| 13.6 | gelukt (registreren): Welkom in de onderwereld | blijft | goed |
| 13.7 | **Het casino is voor 18+** / Hier speel je met spelgeld, maar het blijft gokken. Ben je 18 jaar of ouder? / [Ja, ik ben 18 of ouder] [Nee, terug] | **Het casino is voor 18+** / Je speelt hier met spelgeld: je kunt geen echt geld inzetten, winnen of opnemen. Maar het blijft gokken. Ben je 18 jaar of ouder? / [Ik ben 18 of ouder] [Terug] | F21, vaste zin uit 08 §8 punt 2 |
| 13.8 | Bij "Nee": "Dan zien we je hier over een paar jaar. De rest van het spel kun je gewoon spelen." | Bij "Terug": "Dan blijft het casino dicht. De rest van het spel kun je gewoon spelen." | geen grap bij leeftijd (08 §6.1) |

### 3.14 E-mails (§4.14)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 14.1 | Onderwerp: Je nieuwe wachtwoord | Onderwerp: Kies een nieuw wachtwoord | er zit geen wachtwoord in de mail |
| 14.2 | (mail 3) Je hebt gevraagd om meteen te beginnen. Daarmee is je bedenktijd van {bedenktijd_dagen} dagen vervallen. | blijft, plus een tweede versie: "Je lidmaatschap begint op {startdatum}. Tot die dag kun je kosteloos afzeggen via {site}/account." | wie nee zegt, krijgt nu een onjuiste mail |
| 14.3 | Bedacht? Je kunt tot {einddatum} met één klik weer doorgaan: {link} | Van gedachten veranderd? Tot {einddatum} zet je het met één klik weer aan: {link} | geen gangbare vraag |
| 14.4 | Zoals je vroeg, hebben we je account en je spelstand verwijderd. Betaalgegevens die we volgens de wet moeten bewaren, houden we nog {fiscaal_jaren} jaar en daarna gooien we ze weg. / Was jij dit niet? Antwoord dan binnen 7 dagen op deze mail. | Zoals je vroeg, is je account dicht. Na {verwijder_dagen} dagen verwijderen we je account en je spelstand voorgoed. Betaalgegevens die we volgens de wet moeten bewaren, houden we nog {fiscaal_jaren} jaar. Daarna verwijderen we ook die. / Was jij dit niet? Antwoord dan voor {verwijder_datum} op deze mail. | F22; "gooien we weg" is te los bij gegevens |

### 3.15 404 (§4.15)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 15.1 | [Naar de voorpagina] [Hoe werkt het spel] [Hulp] | [Naar de voorpagina] [Zo werkt het spel] [Hulp] | vraag zonder vraagteken; gelijk aan de kop van /spel |

### 3.16 Privacyverklaring (§4.16)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 16.1 | Tijdstip waarop je bevestigde 16+ (en 18+ voor het casino) te zijn | Wanneer je bevestigde dat je 16 of ouder bent, en voor het casino 18 of ouder | tangconstructie |
| 16.2 | Wij bepalen welke gegevens we verwerken en waarom. | We bepalen zelf welke gegevens we verwerken en waarom. | "Wij" en "we" door elkaar in één zin |
| 16.3 | Alleen met partijen die we nodig hebben om het spel te laten draaien. Met elk hebben we een verwerkersovereenkomst. | Alleen met bedrijven die we nodig hebben om het spel te laten draaien. Met elk van hen hebben we een verwerkersovereenkomst. | "partijen" is ambtelijk, "Met elk" mist een woord |

### 3.17 Algemene voorwaarden (§4.17)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 17.1 | 6.2 Vraag je bij het afsluiten uitdrukkelijk om meteen te beginnen en verklaar je dat je dan geen bedenktijd meer hebt, dan vervalt de bedenktijd zodra je lidmaatschap ingaat. We bevestigen dat per e-mail. | 6.2 Bij het afsluiten kun je vragen om meteen te beginnen. Je verklaart dan dat je weet dat je bedenktijd vervalt. Je bedenktijd vervalt zodra je lidmaatschap ingaat. We bevestigen dat per e-mail. | 33 woorden in één zin (jurist kijkt mee) |
| 17.2 | 10.1 We doen ons best om het spel goed te laten werken, maar het kan soms niet beschikbaar zijn of fouten bevatten. | 10.1 We doen ons best om het spel goed te laten werken. Toch is het soms niet bereikbaar of zit er een fout in. | stijf |
| 17.3 | Voor aankopen online kun je ook het Europese ODR-platform gebruiken. | (weg) | F17 |
| 17.4 | 5.1 VIP en High roller zijn abonnementen per maand. | blijft, tenzij beslispunt 2 "per 30 dagen" kiest | F26 |

### 3.18 Cookies, account en voet (§4.18 tot §4.20)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 18.1 | We gebruiken geen diensten van Google, Facebook of andere partijen die je kunnen volgen. | We gebruiken geen diensten van andere bedrijven die je kunnen volgen. | geen echte merken (08 §6.4) |
| 18.2 | **Opzeggen** · "Weet je het zeker? Je houdt {lidnaam} tot {einddatum}." [Ja, zeg op] [Nee, toch niet] | **Lidmaatschap opzeggen?** · "Je blijft {lidnaam} tot {einddatum}. Daarna speel je gratis verder, met al je voortgang." [Opzeggen] [Lid blijven] | MC §4 bevestiging en voorbeeld 47 |
| 18.3 | **Verwijderen** · "Je account en je spelstand worden verwijderd. Dit kun je niet terugdraaien. Vul je wachtwoord in om te bevestigen." [Verwijder mijn account] | **Account verwijderen?** · "Je account gaat meteen dicht. Na {verwijder_dagen} dagen zijn je account en je spelstand voorgoed weg. Vul je wachtwoord in om te bevestigen." [Account verwijderen] [Houden] | F22, MC knoppen in de onbepaalde wijs |

### 3.19 Titels en beschrijvingen (§7.1)

| # | Adres | Oud | Nieuw | Reden |
|---|---|---|---|---|
| 19.1 | `/spel` | Speldagen, energie, {aantal_rangen} rangen, wit en zwart geld, je eigen personage en wat je kunt bezitten. Alles wat je moet weten om te beginnen. | Hoe je met klussen in rang stijgt, hoe energie werkt, wat wit en zwart geld is en wat je kunt bezitten. Lees het voor je begint. | F2, hol slot |
| 19.2 | `/verhaalmodus` | Speel het verhaal van Luca, een pizzakoerier van zestien in de Westbuurt. Hoofdstuk 1 is gratis. | Speel het verhaal van Luca, een pizzabezorger van zestien in de Westbuurt. Seizoen 1 is gratis. | F8, één woord |
| 19.3 | `/misdaden` | Van bedelen bij Centraal tot een bankoverval. Per rang wat je kunt doen, wat het oplevert en wat er gebeurt als het misgaat. | Alle klussen per rang: wat je kunt doen, wat het oplevert en wat er gebeurt als het misgaat. Bedelen bij Centraal is de eerste. | valse reeks |
| 19.4 | `/casino` | zie 6.6 | zie 6.6 | |
| 19.5 | `/families` | zie 7.5 | zie 7.5 | |
| 19.6 | `/lidmaatschap` | Wat je krijgt, en hoe je opzegt. | Wat je krijgt en hoe je opzegt. | komma |
| 19.7 | `/contact` | Een vraag, een fout of een speler melden? Stuur ons een bericht. | Vraag, fout of melding: stuur ons een bericht. We antwoorden meestal binnen {reactietijd}. | zinsdelen liepen niet gelijk |
| 19.8 | `/nieuws` | Wat er nieuw is in Onderwereld, met datum. Updates, veranderingen en aankondigingen. | Wat er verandert in Onderwereld, met de nieuwste berichten bovenaan. | Engels, drieslag |

### 3.20 Stijlgids zelf (§6)

| # | Oud | Nieuw | Reden |
|---|---|---|---|
| 20.1 | §6.5 Rangen: Rookie, Straatschoffie, ... | "precies als in `RANKS`; de lijst staat in ontwerp 01 §3" (01 begint met Groentje) | lijst veroudert |
| 20.2 | §6.4 toegestaan Engels: Rookie (rangnaam) | (weg als 01 "Groentje" houdt) | |
| 20.3 | §6.5 Speldag: speldag | "dag" (dagwissel om 5.00 uur), "speldag" niet meer gebruiken | F2 |
| 20.4 | §6.5 Gevangenis: de bajes (in het spel), de cel | gelijk aan MC §3: bajes is de plek, cel is de straf ("4 minuten cel") | één regel |
| 20.5 | §6.3 (nieuw) | Enkelvoud en meervoud via de formatter: "1 minuut", "2 minuten" | 13.4 |
| 20.6 | §6.4 (nieuw rij) | "Van X tot Y" hooguit één keer per pagina | §2.3 |
| 20.7 | §6.4 (nieuw rij) | Slotblok als vraag ("Klaar om ...?", "Op zoek naar ...?") | §2.3 |

---

## 4. Voorpagina, volledige tekst

Indeling en beelden blijven zoals in 08 §4.1.

> **Van {rang_eerste} tot {rang_laatste}**
> Onderwereld is een Nederlands maffiaspel in je browser. Je begint met {startgeld} onder de Berlagebrug en werkt je met klussen omhoog. Gratis te spelen, op je telefoon en op je computer.
> [Speel gratis] [Inloggen]
> 16+ · casino 18+ · alleen spelgeld

Feitenrij:

> **{aantal_rangen}** rangen · **{aantal_misdaden}** klussen · **{aantal_families}** families · **{aantal_casinospellen}** casinospellen

Tegels:

> **Spel** · Hoe een dag in het spel werkt en hoe je hogerop komt.
> **Pixelstad** · Loop en rijd zelf door een stad met stukjes Rotterdam, Utrecht en Amsterdam. Voor VIP en High roller.
> **Verhaal** · De Bezorger: een pizzabezorger van zestien die de verkeerde mensen leert kennen. Seizoen 1 is gratis.
> **Misdaden** · Van bedelen bij Centraal tot een bankoverval. Je speelt de klus zelf.
> **Casino** · {aantal_casinospellen} spellen met spelgeld. Er valt niets echts te winnen.
> **Families** · Kies een familie en werk je op naar het hoofd van de tafel.
> **Lidmaatschap** · Gratis, VIP of High roller. Wat je krijgt en wat het kost.
> **Hulp** · Vragen, spelregels en hoe je ons bereikt.

(De tegel Misdaden houdt "van ... tot", de banner ook. Dat is twee keer op deze pagina. Wil de controle streng zijn, dan
wordt de tegel: "**Misdaden** · Bedelen bij Centraal, een bankoverval en alles ertussen. Je speelt de klus zelf." Mijn
voorkeur is de oude tegel: de banner is een kop, de tegel een gewone zin.)

> **Zo begin je**
> 1. **Maak een account.** Je hebt alleen een naam en een wachtwoord nodig. Geef je ook je e-mailadres op, dan kun je je wachtwoord herstellen als je het vergeet.
> 2. **Maak je personage.** Kies hoe je eruitziet en waar je vandaan komt. Je achtergrond geeft je een klein voordeel en een klein nadeel.
> 3. **Doe je eerste klus.** Bedelen bij Centraal levert weinig op. Maar ergens moet je beginnen.
> [Speel gratis]

Menukaart kort: de drie kaarten uit §5 zonder de lijst, dus naam, maat, prijs en de regel eronder. Daaronder:

> Je kans en je buit zijn voor iedereen gelijk. [Alles over het lidmaatschap]

Vier vragen, met de teksten uit §3.9: "Kost het iets?" (9.2), "Speel ik met echt geld?" (ongewijzigd), "Moet ik iets
downloaden?" (ongewijzigd), "Vanaf welke leeftijd?" (9.3). Daaronder de link "Alle vragen".

> **Je eerste klus wacht bij Centraal.**
> [Speel gratis]

Beschrijving voor zoekmachines (blijft):

> Begin met {startgeld} onder de Berlagebrug en werk je op tot {rang_laatste}. Gratis te spelen op je telefoon en je computer. 16+, alleen spelgeld.

---

## 5. Lidmaatschap, volledige tekst

Indeling blijft zoals in 08 §4.8 (banner, drie kaarten, korte tabel, uitklapper, vier blokken, zes vragen). Waarden komen
uit `LID` (01 §13), niet meer uit de oude `lid-data.js`.

> **Lidmaatschap**
> Het klikspel is gratis. Met VIP of High roller gaat alles sneller en krijg je de Pixelstad erbij. Opzeggen kan wanneer je wilt.

> **Gratis** · S
> **€0**
> Het hele klikspel.
> - Alle {aantal_misdaden} klussen, {aantal_rangen} rangen en {aantal_families} families
> - Het casino, met spelgeld
> - Seizoen 1 van De Bezorger
> - Gewone wachttijden en energie
> [Speel gratis]

> **VIP** · M
> **{prijs_vip}** per maand
> Alles sneller, en de Pixelstad.
> - De Pixelstad: alle wijken en {stad_gebouwen_vip} gebouwen
> - Het hele verhaal van De Bezorger
> - Wachttijden {vip_wacht}% korter, en je energie komt sneller terug
> - Zwart geld gaat vanzelf naar je kluis
> - Een seintje als je energie vol is of je cel erop zit
> [Word VIP]

> **High roller** · L · *Beste keuze*
> **{prijs_hr}** per maand
> Alles van VIP, en de hele stad.
> - Alle {stad_gebouwen_hr} gebouwen in de Pixelstad, met penthouse, jacht en privéjet
> - {stad_missies_extra} missies die alleen High rollers kunnen doen
> - Wachttijden {hr_wacht}% korter, en je energie komt nog sneller terug
> - Meer ruimte: meer zaken, meer panden en een grotere garage
> - Een eigen kledinglijn en het label High roller naast je naam
> [Word High roller]

Onder de kaarten, gecentreerd, in gewone tekstgrootte:

> High roller kost {prijs_verschil} per maand meer dan VIP.
> Je kans bij een klus, je buit en de kansen in het casino zijn voor iedereen gelijk. Betalen maakt je sneller, niet beter.

(Over "niet beter": dat is een tegenstelling, maar een die de lezer iets vertelt wat hij wil weten. Eén keer op de site.)

Korte tabel, 8 rijen, kolommen Gratis, VIP, High roller: Klikspel · Pixelstad · Gebouwen in de stad · Missies in de stad ·
Verhaal · Wachttijden · Energie · Kleding. "Nee" voluit, "ja" als vinkje met `aria-label="ja"`.

> **Alle verschillen** (uitklapper)
> Alles wat verschilt, tot op de seconde.

> **Betalen**
> Je betaalt met iDEAL, creditcard of [[EIGENAAR: betaalmethoden van de gekozen betaalprovider]]. Daarna schrijven we het elke maand vanzelf af. Prijzen zijn inclusief btw.
>
> **Opzeggen**
> Je zegt op in het spel onder Profiel, Lidmaatschap, of op de site onder Mijn account. Je klikt op Opzeggen en bevestigt. Je houdt je lidmaatschap tot het eind van de maand die je al hebt betaald.
>
> **Bedenktijd**
> Bij het afsluiten vragen we of je meteen wilt beginnen. Zeg je ja, dan begint je lidmaatschap direct en vervalt de bedenktijd van {bedenktijd_dagen} dagen. Zeg je nee, dan begint het pas na die {bedenktijd_dagen} dagen. Tot dan kun je kosteloos afzeggen.
>
> **Overstappen**
> Van VIP naar High roller kan altijd. Je betaalt dan alleen het verschil voor de rest van de maand. Terug naar VIP gaat in vanaf de volgende maand.

Vragen op deze pagina (teksten uit §3.9):

> **Kun je winnen door te betalen?**
> Nee. Je gaat sneller, maar je wint niet makkelijker. VIP en High roller hebben kortere wachttijden, laden sneller energie op en krijgen de Pixelstad. Je kans bij een klus, je buit en de kansen in het casino zijn voor iedereen gelijk. Elke rang en elke klus in het klikspel haal je ook gratis. Spelgeld kun je nooit kopen.

> **Krijg ik in het casino meer terug als ik betaal?**
> Nee. De kansen in het casino zijn voor iedereen gelijk. Leden mogen wel hoger inzetten.

> **Wat gebeurt er met mijn spullen als ik opzeg?**
> Alles wat je hebt verdiend, blijft van jou. Wat alleen voor leden is, zoals de Pixelstad en de kleding van High roller, kun je weer gebruiken als je opnieuw lid wordt.
> [[ONTWERP 01: zin toevoegen over zaken, panden en auto's boven de limiet van Gratis.]]

> **Kan ik een lidmaatschap cadeau geven?**
> [[EIGENAAR: ja of nee. Zo nee: "Nog niet." Zo ja: "Ja, met een cadeaucode voor één, drie of twaalf maanden. Die koop je op deze pagina."]]

> **Wat gebeurt er als het spel opnieuw begint?**
> Soms moet een spel opnieuw beginnen, bijvoorbeeld na een grote verandering. Dat zeggen we minstens {reset_aankondiging_dagen} dagen van tevoren op de nieuwspagina. Je account en je lidmaatschap blijven, je voortgang in het spel niet.

> **Hoe zeg ik op?**
> In het spel onder Profiel, Lidmaatschap, Opzeggen. Of op de site onder Mijn account. Je houdt alles tot het eind van de maand die je al hebt betaald.

("kondigen we ... vooraf aan" werd "zeggen we ... van tevoren": "vooraf aankondigen" is dubbelop.)

Beschrijving voor zoekmachines:

> Het klikspel is gratis. VIP kost {prijs_vip} en High roller {prijs_hr} per maand. Wat je krijgt en hoe je opzegt.

---

## 6. Tien regels voor wie later teksten toevoegt

1. **Zeg het eerst hardop.** Schrijf de zin zoals je hem aan iemand uit de buurt zou uitleggen. Staat er daarna iets
   anders op papier, neem dan de gesproken versie.
2. **Elke bewering heeft een bron.** Een getal is een plaatshouder uit `feiten()`, een regel staat in een ontwerp of in
   de code. Woorden als "altijd", "nooit", "elke", "alle", "meteen" en "gratis" controleer je extra. Een
   service-belofte krijgt "meestal".
3. **Eén woord per ding.** Gebruik de woordenlijst: klus, cel (de straf), bajes (de plek), contant, zwart geld, wit geld,
   kas, Overzicht, personage, gebruikersnaam, High roller, Seizoen. Spreek de speler aan met je, en met jij alleen als
   het nadruk heeft. Nooit u.
4. **Alleen punt, komma, dubbele punt en vraagteken.** Geen gedachtestreepje, geen puntkomma in gewone zinnen, geen
   uitroepteken op de site, geen "...". Een bereik schrijf je met "tot".
5. **Drieslag? Schrap er één.** Alleen een opsomming die de lezer allemaal nodig heeft, mag drie leden houden ("inzetten,
   winnen of opnemen").
6. **Geen mal twee keer per pagina.** "Van X tot Y", "zelfde ..., zelfde ...", "niet X, maar Y" en "Wat je ..., is ..."
   gebruik je hooguit één keer per pagina.
7. **Een slotblok is een feit en een knop.** Geen vraag ("Klaar om ...?"), geen fragment ("Eerste klus vandaag nog."),
   geen reclame. Een kop is een benaming of een gewone zin.
8. **In een vraag en antwoord staat het antwoord vooraan.** Het eerste woord is "Ja", "Nee", een getal of een plek in
   het spel. Elke vraag eindigt op een vraagteken.
9. **Getallen, tijden en bedragen gaan door de formatter.** Nooit een getal in de tekst zelf. De formatter regelt "1
   minuut" en "2 minuten", "€4,99", "om 5.00 uur" en "2,5 uur".
10. **Eén droge opmerking per pagina, en nooit over geld, gokken, leeftijd of straf.** Twijfel je over spelling, kijk
    dan in de Woordenlijst (woordenlijst.org) en schrijf samenstellingen aan elkaar: spelgeld, wachttijd, dagdoel.

---

## 7. Nieuwe plaatshouders voor 08 §5

| Plaatshouder | Voorbeeld | Bron |
|---|---|---|
| `{dagwissel}` | 5.00 | 01 §1 |
| `{aantal_dagdoelen}` | 3 | 01 §2 |
| `{energie_tank}` | 180 | 01 §0, §4.1 |
| `{energie_tempo}` | "elke minuut" | 01 §4.1, gratis |
| `{energie_vol}` | "3 uur" | tank / tempo, met formatter |
| `{energie_vol_eerste_dag}` | "1 uur" | 01 beginnersdag |
| `{cel_max}` | "60 minuten" | 01 §7.3 |
| `{kas_vol}` | "12 uur" | 01 §13, gratis |
| `{rang_familie}` | rangnaam | laagste `r` in de families |
| `{apparaat_min}` | "2019" | 04 beslispunt 2 |
| `{rem_tijd}` | "1 minuut", "15 minuten" | `server/auth.js`, met formatter |
| `{startdatum}`, `{verwijder_datum}` | "24 december 2026" | server |

Vervallen: `{speldag_uur}`, `{speldagen_per_dag}`, `{energie_start}`, `{energie_seconden}`, `{energie_vol_min}`,
`{vip_buit}`, `{hr_buit}`, `{rem_minuten}`.

---

## 8. Wat eruit kan en wat moet blijven

**Eruit**: elke tekst over meer buit of kans voor leden, de speldag van 4 uur, ontspannen, VIP-kleding, "Ondertitels
staan altijd aan", de verwijzing naar het ODR-platform en naar loketkansspel.nl, de vier slotvragen, zeven van de negen
"van ... tot", "nobody", "Updates", de merken Google en Facebook, de alternatieve ranglijsttekst.

**Blijven**: de droge zinnen uit §2.2, de vaste zin "Je kunt geen echt geld inzetten, winnen of opnemen" (die drieslag
is informatie), "16+ · casino 18+ · alleen spelgeld", alle foutmeldingen van inloggen en registreren, de 404, de korte
toon zonder uitroeptekens, het verbod op gedachtestreepjes in `site-check.js`.

**Toevoegen aan `site-check.js`** (08 §9): waarschuwing bij meer dan één "van ... tot" per pagina; fout bij een `<h2>`
of slotblok dat met "Klaar" begint of op een vraagteken eindigt (buiten de veelgestelde vragen); fout bij de woorden
"speldag", "accountnaam", "pizzakoerier", "nobody", "updates"; waarschuwing bij een getal direct gevolgd door
"minuten", "uren", "dagen" als het getal uit een plaatshouder komt (enkelvoud).

---

## 9. Vijf beslispunten voor de hoofdontwerper

1. **De site volgt ontwerp 01, niet de huidige code.** Mijn advies: alle feiten op de site (lidmaatschap zonder buitbonus,
   geen speldag, energie, zwart en wit, bajes) komen uit 01 en de nieuwe `LID`-tabel. 08 is geschreven tegen de oude
   `lid-data.js`. Risico als we het niet doen: de site belooft leden 25% meer buit die er niet is, of zegt tegen gratis
   spelers dat betalen geen voordeel geeft terwijl het spel dat wel doet. Beide is een klacht, en bij betalen ook een
   juridisch risico (misleidende omschrijving van wat je koopt).
2. **"Per maand" of "per 30 dagen".** Mijn advies: **per maand**, ook in de betaalprovider. Dat is wat mensen kennen en wat
   08 overal zegt. Kiest 01 voor 30 dagen, dan moeten de kaart, de voorwaarden (art. 5 en 7), de mails en de vragen mee.
   Risico: twee termijnen op één site, en opzeggen "tot het eind van de maand" klopt dan niet.
3. **"Misdaden" of "Klussen" als tab.** Mijn advies: de tab heet **Klussen**, het adres blijft `/misdaden`, en de banner
   begint met "Een klus is een misdaad die je zelf speelt." Dan klopt de site met het spelmenu (MC beslispunt 1).
   Risico als we "Misdaden" houden: de site en het spel hebben verschillende namen voor dezelfde knop, en de controle
   krijgt een vaste uitzondering.
4. **Account verwijderen: meteen of na een termijn.** Mijn advies: **account meteen dicht, na {verwijder_dagen} dagen
   voorgoed weg**, met tot dan herstel op verzoek. Dan kloppen de vraag, de bevestiging op `/account` en mail 6 met
   elkaar (teksten in 9.14, 14.4, 18.3). Risico: nu zeggen drie teksten drie dingen, en een speler die per ongeluk
   verwijdert of wordt gehackt, kan niet terug.
5. **Wie leest de laatste versie?** Mijn advies: na het bouwen draait `site-check.js --tekst` en leest één mens (de
   eigenaar of een meelezer van buiten) alle pagina's hardop, zoals 08 stap 8 zegt. Ontwerp 01 veranderde nog terwijl
   ik dit schreef, dus elke tekst met een plaatshouder moet na het vastzetten van 01 opnieuw gelezen worden met de
   echte waarden ingevuld. Risico: een zin die klopt met `{energie_vol}` = "3 uur", maar raar leest met "180 minuten",
   of een belofte uit een ontwerp dat inmiddels is veranderd.
