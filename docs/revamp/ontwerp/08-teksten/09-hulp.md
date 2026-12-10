# 08-teksten / 09: Hulp `/hulp` en alle veelgestelde vragen

Eén bron voor site en spel: `public/js/site/hulp-data.js`, per vraag `{id, groep, vraag, antwoord, ook, top}`. Het spel
gebruikt dezelfde vragen achter de vraagtekens (03-ui §6) en onder Jij, Hulp en contact. Elke vraag heeft een anker
(`/hulp#wachtwoord-vergeten`). Het eerste woord van elk antwoord is het antwoord zelf. Tabkleur `--tekst-2`, icoon
`reddingsboei`. Geen `FAQPage` in de gestructureerde gegevens (levert sinds mei 2026 niets meer op).

`ook` is een lijst met woorden die spelers zelf typen ("ww", "pay to win", "refund", "gehackt", "lag", "ban"). Het zoekveld
vindt daar ook op. Die woorden staan alleen in de data, nooit in beeld.

## Voor zoekmachines

> titel: Hulp en veelgestelde vragen · Onderwereld
> beschrijving: Antwoorden over beginnen, inloggen, je account, betalen, opzeggen en de spelregels. Staat je vraag er niet bij, stuur ons dan een bericht.

> Alt deelbeeld: Een reddingsboei aan een paal op de kade, bij avond.

## Opbouw

| # | Blok | 390 px | 1440 px |
|---|---|---|---|
| 1 | Kop met zoekveld | zoekveld plakt onder de tabbalk | zoekveld onder de kop |
| 2 | Storingsregel (alleen als er een storing is) | | |
| 3 | Meest gevraagd: zes tegels | 2 kolommen | 3 × 2 |
| 4 | Acht groepen met uitklappers | onder elkaar | groepen links als inhoudsopgave (3/12), vragen rechts (9/12) |
| 5 | Lukt het niet? | | |

Zonder script is het zoekveld een gewoon formulier (`GET /hulp?z=`); de server filtert met dezelfde functie.

## 1. Kop en zoeken

> **Hulp**
> Zoek je antwoord hieronder. Staat het er niet bij, stuur ons dan een bericht.
> Waar zoek je naar?
> [Zoeken]

> Niets gevonden voor “{zoekterm}”. Probeer een ander woord, of kies hieronder een onderwerp.

> {aantal} antwoorden voor “{zoekterm}”

## 2. Storingsregel

> Werkt het spel voor niemand? Kijk dan op de [statuspagina]({status_url}).

## 3. Meest gevraagd

> **Meest gevraagd**
> [Ik kan niet inloggen](#niet-inloggen) · [Lidmaatschap opzeggen](#opzeggen) · [Een fout melden](#fout-gevonden) · [Een speler melden](#vals-spelen) · [Ik ben verbannen](#verbannen) · [Account verwijderen](#verwijderen)

## 4. Alle vragen

Onder elk antwoord, zonder account geteld per vraag:

> Had je hier iets aan? [Dit hielp] [Dit hielp niet]
> Bedankt. Hielp het niet, [stuur ons dan een bericht](/contact).

### Beginnen (`#beginnen`)

> **Wat is Onderwereld?** (`wat-is-onderwereld`)
> Een Nederlands misdaadspel dat je in je browser speelt. Je begint als {rang_eerste} met {startgeld} spelgeld en werkt je met klussen op tot {rang_laatste}. Leden kunnen ook de Pixelstad in, en er is een los verhaal: De Bezorger. De stad, de personen en de families zijn verzonnen.

> **Kost het iets?** (`kost-het-iets`)
> Nee. Het klikspel is gratis, en seizoen 1 van het verhaal ook. Wil je de Pixelstad en kortere wachttijden, dan word je VIP voor {prijs_vip} of High roller voor {prijs_hr} per maand. Opzeggen kan altijd.

> **Vanaf welke leeftijd mag ik spelen?** (`leeftijd`)
> Vanaf 16 jaar, want het spel gaat over misdaad. Voor het casino en om te betalen moet je 18 zijn. Daarom vragen we bij het registreren je geboortemaand en geboortejaar. Ben je jonger dan 16, dan kun je geen account maken.

> **Moet ik iets downloaden?** (`downloaden`)
> Nee. Je speelt in de browser op je computer of je telefoon. Op je telefoon kun je het spel op je beginscherm zetten. Het opent dan zonder adresbalk, net als een app.

> **Op welke apparaten werkt het?** (`apparaten`)
> Op elke computer en telefoon met een recente browser, zoals Chrome, Safari, Firefox of Edge. Voor de Pixelstad heb je een apparaat van {apparaat_min} of nieuwer nodig. Is het spel traag, kijk dan bij [Het spel is traag](#traag).

> **Wat is het verschil tussen het klikspel en de Pixelstad?** (`klikspel-pixelstad`)
> In het klikspel kies je wat je doet uit menu’s. In de Pixelstad loop en rijd je zelf door de stad, met gebouwen en missies die het klikspel niet heeft. De Pixelstad is voor VIP en High roller. Je personage, je geld en je rang zijn in allebei dezelfde.

> **Wat is De Bezorger?** (`verhaal`)
> Een verhaal dat je speelt, los van het klikspel. Je bent Luca, een pizzabezorger van zestien, en je maakt keuzes die later terugkomen. Luca heeft zijn eigen geld en spullen, dus je spelstand in het klikspel merkt er niets van. Seizoen 1 is gratis voor iedereen. [Meer over het verhaal](/verhaalmodus)

> **Bestaan de plekken en families echt?** (`verzonnen`)
> Nee. De stad lijkt op Amsterdam, Utrecht en Rotterdam, maar is verzonnen. Ook de families, de bedrijven en de personen bestaan niet.

### Spelen (`#spelen`)

> **Waarom mislukt mijn klus zo vaak?** (`klus-mislukt`)
> In het begin lukt niet alles, en dat hoort zo. Je kans wordt groter als je het spel bij de klus goed speelt en als je traint. Kies ook klussen die bij je rang passen. Sla je het spel over, dan is je kans kleiner en je buit lager. Mislukt een klus twee keer op rij, dan krijg je bij de volgende wat extra kans.

> **Raak ik energie kwijt als ik niet speel?** (`energie`)
> Nee. Je energie loopt op tot je tank vol is. Wat daarna nog bijkomt, gaat in een reserve, en die geeft je extra ervaring bij je volgende klussen. Je zaken verdienen door tot hun kas vol is, na {kas_vol_gratis}. Kom dus op tijd terug om de kas op te halen.

> **Wanneer begint een nieuwe dag?** (`nieuwe-dag`)
> Om {dagwissel} uur, Nederlandse tijd. Dan krijg je nieuwe dagdoelen, je familie heeft een nieuwe grote klus en de dagelijkse grenzen beginnen opnieuw.

> **Wat is het verschil tussen wit en zwart geld?** (`wit-zwart`)
> Zwart geld verdien je met klussen en heb je contant op zak. Wit geld staat op de bank, en daarmee koop je een zaak of een pand. Zwart geld maak je wit via je zaken of bij een witwasser, en dat kost altijd iets. Word je opgepakt, dan ben je een deel kwijt van wat je op zak hebt. Wat in je kluis thuis ligt, raak je dan niet kwijt.

> **Wat gebeurt er als ik in de bajes zit?** (`bajes`)
> Je kunt een tijd geen klussen doen. Je zit je straf uit of doet klusjes in je cel om hem korter te maken. Je kunt ook borg betalen van je bank, of één keer proberen te ontsnappen. Een straf duurt hooguit {cel_max}.

> **Wat betekenen de sterren bij gezocht?** (`hitte`)
> Hoe meer sterren, hoe beter de politie je kent. Elke klus maakt je wat bekender, en dat zakt vanzelf weer. Met sterren word je vaker gecontroleerd, en bij vijf sterren kan de politie bij je thuis binnenvallen. Onderduiken laat de sterren sneller zakken.

> **Hoe kom ik bij een familie?** (`familie`)
> Vanaf rang {rang_familie} mag je op gesprek bij een familie. Elke familie vraagt een eigen rang. Je beantwoordt drie vragen, en als ze je nemen, begin je onderaan. Je hoort bij één familie tegelijk. [Meer over de families](/families)

> **Wie staan er op de ranglijst?** (`ranglijst`)
> Alleen echte spelers. Wie vals speelt, halen we eraf. De rivalen die het spel zelf speelt, staan in een eigen lijst met het label computer. Wil je niet op de ranglijst, zet dat dan uit onder Jij, Profiel en instellingen.

### Casino en spelgeld (`#casino`)

> **Speel ik met echt geld?** (`echt-geld`)
> Nee. Alle bedragen in het spel zijn spelgeld. Je kunt geen echt geld inzetten, winnen of opnemen, ook niet in het casino.

> **Kan ik spelgeld kopen of verkopen?** (`spelgeld-kopen`)
> Nee. Wij verkopen geen spelgeld, en spelgeld, spullen of accounts verkopen aan elkaar mag ook niet. Wie dat doet of koopt, kan zijn account kwijtraken. Ziet iemand het aanbieden, [meld het dan](#verkoop).

> **Waarom is het casino voor 18+ als het spelgeld is?** (`casino-18`)
> Omdat het nog steeds gokken is, ook zonder echt geld. De Europese leeftijdskeuring voor spellen zet gesimuleerd gokken daarom ook op 18 jaar.

> **Ik ben 18, maar het casino is dicht. Hoe kan dat?** (`casino-dicht`)
> Het casino gaat open als je 18 bent én rang {rang_casino} hebt gehaald. We rekenen je leeftijd uit je geboortemaand, dus het casino gaat open op de eerste dag van de maand na je verjaardag. Heb je het casino zelf op pauze gezet, dan gaat het pas open als die pauze voorbij is.

> **Kan ik het casino voor mezelf dichtzetten?** (`casino-pauze`)
> Ja. In het casino kies je Pauze nemen, voor een uur, een dag, een week of een maand. Eerder openen kan dan niet. Je kunt ook grenzen zetten aan je verlies, je inzet en je speeltijd per dag.

> **Zijn de uitslagen eerlijk?** (`casino-eerlijk`)
> Ja. De uitslag komt van onze server, niet van je browser, en elk spel heeft een vaste uitbetaling die bij het spel staat. Die is voor iedereen gelijk, ook voor leden. Over veel rondes verlies je altijd een klein deel.

> **Mijn casinoronde viel weg. Ben ik mijn inzet kwijt?** (`casino-weg`)
> Nee. De uitslag lag al vast op de server toen je speelde. Zodra je weer verbinding hebt, zie je hoe de ronde afliep en staat het bedrag bij je geld.

### Account en inloggen (`#account`)

> **Ik kan niet inloggen. Wat nu?** (`niet-inloggen`)
> Log in met je gebruikersnaam, niet met je e-mailadres, en let op hoofdletters. Staat er dat je het te vaak hebt geprobeerd, wacht dan de tijd uit die in de melding staat. Lukt het daarna nog niet, kies dan [Wachtwoord vergeten](/wachtwoord-vergeten). Werkt het spel voor niemand, dan is er waarschijnlijk een storing.

> **Ik ben mijn wachtwoord vergeten. Wat nu?** (`wachtwoord-vergeten`)
> Kies bij het inloggen [Wachtwoord vergeten](/wachtwoord-vergeten). Daar vul je je gebruikersnaam en je herstelcode in, en dan kies je een nieuw wachtwoord. Ben je lid of was je dat, dan kun je ook een link naar je e-mailadres laten sturen. Heb je geen van beide, dan kunnen we niet nagaan of het account van jou is, en kunnen we je wachtwoord niet herstellen.

> **Wat is een herstelcode?** (`herstelcode`)
> Een code van zestien tekens die je krijgt als je een account maakt. Met die code en je gebruikersnaam kies je een nieuw wachtwoord als je het vergeten bent. Bewaar hem in je wachtwoordbeheerder of als bestand. Wij kunnen hem niet terugzien. Een nieuwe maak je onder Jij, Profiel en instellingen, Toegang; dan werkt de oude niet meer.

> **Iemand anders zit in mijn account. Wat moet ik doen?** (`iemand-in-account`)
> Verander meteen je wachtwoord. Dan ben je op alle andere apparaten uitgelogd. Kom je er zelf niet meer in, gebruik dan je herstelcode, of [stuur ons een bericht](/contact?onderwerp=inlog) met als onderwerp Inloggen lukt niet. Wij vragen nooit om je wachtwoord.

> **Waarom stopt het spel op mijn andere apparaat?** (`ander-apparaat`)
> Je speelt op één apparaat tegelijk. Open je het spel ergens anders, dan stopt het op het eerste apparaat. Alles is bewaard, dus je gaat verder waar je was.

> **Wordt mijn voortgang bewaard?** (`voortgang`)
> Ja, op onze server bij je account. Je kunt op een ander apparaat inloggen en verder spelen.

> **Kan ik mijn naam veranderen?** (`naam`)
> Je gebruikersnaam niet. Je bijnaam in het spel wel, bij Jij, Uitrusting. Een naam die tegen de spelregels ingaat, veranderen wij. Dan kies je bij het inloggen een nieuwe.

> **Ik heb een verkeerde geboortedatum ingevuld. Wat nu?** (`geboortedatum`)
> Dat kun je niet zelf veranderen, want je leeftijd bepaalt wat je mag spelen. [Stuur ons een bericht](/contact?onderwerp=privacy) met je gebruikersnaam en de juiste maand en het juiste jaar. We kunnen je dan om een bewijs vragen.

> **Mogen mijn broer en ik allebei spelen?** (`samen`)
> Ja, ieder met een eigen account, ook op hetzelfde wifi of dezelfde computer. Elkaar geld of spullen toespelen mag niet: dat telt als valsspelen.

> **Hoe verwijder ik mijn account?** (`verwijderen`)
> In het spel onder Jij, Profiel en instellingen, Account, of op de site onder [Mijn account](/account). Je bevestigt met je wachtwoord of je herstelcode. Je account gaat meteen dicht, en na {verwijder_dagen} dagen zijn je account en je spelstand voorgoed weg. Log je in die tijd in, dan kun je het nog terugdraaien. Een lidmaatschap stopt dan vanzelf, zonder dat je geld terugkrijgt.

### Lidmaatschap en betalen (`#lidmaatschap`)

> **Kun je winnen door te betalen?** (`winnen-betalen`)
> Nee. Je gaat sneller, maar je wint niet makkelijker. VIP en High roller hebben kortere wachttijden, krijgen sneller energie en spelen de Pixelstad. Je kans en je buit zijn voor iedereen gelijk, ook in het casino. Elke rang en elke klus in het klikspel haal je ook gratis, en spelgeld kun je nooit kopen.

> **Krijg ik in het casino meer terug als ik betaal?** (`casino-meer-terug`)
> Nee. Wat een spel uitbetaalt, is voor iedereen gelijk. Leden mogen hoger inzetten en krijgen een eigen kaartkleur, maar hun kansen zijn dezelfde.

> **Hoe zeg ik op?** (`opzeggen`)
> In het spel onder Jij, Lidmaatschap, of op de site onder [Mijn account](/account). Dat zijn twee klikken. Je houdt alles tot het eind van de periode die je al hebt betaald, en je krijgt meteen een mail met de dag waarop het stopt. Kun je niet inloggen, dan is een [bericht](/contact?onderwerp=betaling) genoeg.

> **Ik heb spijt van mijn aankoop. Krijg ik mijn geld terug?** (`herroepen`)
> Ja, binnen {bedenktijd_dagen} dagen na je betaling. Kies Aankoop herroepen bij Mijn account of in het spel, naast de knop Opzeggen. Je lidmaatschap stopt dan meteen, en je krijgt je geld terug min de dagen dat je lid was. Na die {bedenktijd_dagen} dagen betalen we een lopende periode niet terug als je zelf opzegt. Ben je dubbel afgeschreven of ging er iets mis door ons, dan krijg je het altijd terug.

> **Wat gebeurt er met mijn spullen als ik opzeg?** (`opzeggen-spullen`)
> Alles wat je hebt verdiend, blijft van jou, ook de kleding van High roller. In de Pixelstad blijft je voortgang bewaard. Je kunt er alleen niet in tot je weer lid bent.

> **Ik heb betaald, maar ik ben nog geen lid. Hoe kan dat?** (`betaald-geen-lid`)
> Meestal duurt het minder dan een minuut. Vernieuw de pagina. Is het na een uur nog niet in orde, stuur ons dan een [bericht](/contact?onderwerp=betaling) met het bewijsnummer uit je mail.

> **Krijg ik een betaalbewijs?** (`betaalbewijs`)
> Ja. Na elke betaling krijg je een mail met het bedrag, de btw en een bewijsnummer.

> **Hoe stap ik over van VIP naar High roller?** (`overstappen`)
> Kies Stap over naar High roller bij Mijn account of op de pagina [Lidmaatschap](/lidmaatschap). Je betaalt alleen het verschil voor de rest van je periode, en het gaat meteen in. Terug naar VIP gaat in vanaf de volgende periode.

> **Hoe werkt de proefweek?** (`proefweek`)
> Vanaf rang {rang_proef} kun je één keer een week High roller proberen. Het kost niets en je geeft geen betaalgegevens op. Na de week speel je gratis verder, met alles wat je in die week hebt verdiend. Er wordt nooit vanzelf iets afgeschreven.

> **Ik ben 16. Kan ik lid worden?** (`jonger-dan-18`)
> Nog niet. Betalen kan vanaf 18 jaar. Je kunt wel gratis spelen, en vanaf rang {rang_proef} kun je een week High roller proberen.

> **Kan ik een lidmaatschap cadeau geven?** (`cadeau`)
> [[EIGENAAR: kies een van twee antwoorden. Nee: "Nog niet. We laten het op de nieuwspagina weten als het kan." Ja: "Ja, met een cadeaucode voor één maand of een jaar. Die koop je op de pagina Lidmaatschap."]]

### Problemen oplossen (`#problemen`)

> **Het spel laadt niet of blijft hangen. Wat kan ik doen?** (`laadt-niet`)
> Vernieuw de pagina eerst. Helpt dat niet, probeer dan een andere browser. Werkt het spel voor niemand, dan is er een storing en zie je dat bovenaan de site. Blijft het misgaan, kies dan Meld dit bij de foutmelding in het spel. De code van de fout gaat dan vanzelf mee.

> **Het spel is traag op mijn telefoon. Wat kan ik doen?** (`traag`)
> Sluit andere apps en tabbladen. Zet bij Jij, Profiel en instellingen de beeldkwaliteit lager. De Pixelstad vraagt meer van je telefoon dan het klikspel. Reageert een minigame te laat, meld het dan met het merk en het type van je telefoon.

> **Ik ben geld of spullen kwijt. Wat nu?** (`geld-kwijt`)
> Kijk eerst bij Geld, Geldstromen. Daar staat elke boeking, met wat er gebeurde. Klopt het niet, stuur ons dan binnen 7 dagen een [bericht](/contact?onderwerp=kwijt), want zo lang bewaren we een kopie van je spelstand.

> **Ik heb een fout in het spel gevonden. Waar meld ik die?** (`fout-gevonden`)
> Meld hem met Meld dit in het spel of via het [contactformulier](/contact?onderwerp=fout). Geeft de fout je geld of een voordeel, gebruik hem dan niet. Wie hem als eerste meldt, krijgt {beloning_fout} spelgeld.

### Regels, melden en bans (`#regels`)

> **Iemand speelt vals of gebruikt een grove naam. Hoe meld ik dat?** (`vals-spelen`)
> Tik op de naam van die speler en kies Melden. Je kiest waarom je meldt, en je kunt erbij zetten wat je zag. We bekijken elke melding. Je hoort van ons of we iets hebben gedaan, niet wat, want dat gaat alleen die speler aan.

> **Iemand verkoopt spelgeld of een account. Wat doe ik?** (`verkoop`)
> Koop het niet, maar meld het. Spelgeld en accounts verkopen mag niet, en wie koopt, kan zijn eigen account kwijtraken.

> **Ik ben verbannen. Wat nu?** (`verbannen`)
> In de melding staat welke regel je volgens ons hebt overtreden en wat we zagen. Klopt dat niet, kies dan Bezwaar maken, tot 30 dagen na de ban, ook als je niet meer kunt inloggen. We kijken alles opnieuw na en je hoort binnen 14 dagen wat we besluiten. Een nieuw account maken mag niet; dat sluiten we ook.

> **Wat gebeurt er als het spel opnieuw begint?** (`opnieuw-beginnen`)
> Soms moet het spel opnieuw beginnen, bijvoorbeeld na een grote verandering. Dat zeggen we minstens 30 dagen van tevoren, per mail aan leden en op de nieuwspagina. Je account en je lidmaatschap blijven, je voortgang in het spel niet. Wil je als lid dan stoppen, dan krijg je het deel terug dat je nog niet hebt gebruikt.

> **Waar staan de spelregels?** (`spelregels`)
> Op de pagina [Spelregels](/spelregels). Ze zijn genummerd, zodat we bij een maatregel kunnen zeggen om welke regel het gaat.

### Privacy en je gegevens (`#privacy`)

> **Wat doen jullie met mijn gegevens?** (`gegevens`)
> Zo weinig mogelijk. We bewaren je gebruikersnaam, je wachtwoord en je herstelcode (alleen versleuteld), je geboortemaand en geboortejaar en je spelstand. Ben je lid, dan ook je e-mailadres en je betalingen. Alles staat in de [privacyverklaring](/privacy).

> **Hoe zie ik welke gegevens jullie van mij hebben?** (`gegevens-inzien`)
> Onder Jij, Profiel en instellingen, Mijn gegevens download je alles wat we van je hebben, als één bestand. Lukt dat niet, mail dan naar [[EIGENAAR: e-mailadres voor privacy]]. We antwoorden binnen een maand.

> **Ik ben ouder. Hoe sluit ik het account van mijn kind?** (`ouder`)
> Stuur ons een [bericht](/contact?onderwerp=privacy) met de gebruikersnaam van je kind. Is je kind jonger dan 16, dan sluiten we het account. Heeft je kind zonder je toestemming betaald, dan betalen we het deel terug dat nog niet is gebruikt.

> **Hoe neem ik contact op?** (`contact`)
> Via het formulier op de [contactpagina](/contact), of per mail naar [[EIGENAAR: e-mailadres hulp]]. We antwoorden binnen {reactietijd}, meestal eerder.

Dat zijn 57 vragen in acht groepen: Beginnen 8, Spelen 8, Casino en spelgeld 7, Account en inloggen 10, Lidmaatschap en
betalen 11, Problemen oplossen 4, Regels, melden en bans 5, Privacy en je gegevens 4. Wat in Problemen ontbrak ten opzichte van
het advies (storing, minigame te laat) is opgegaan in andere antwoorden.

## 5. Lukt het niet?

> **Lukt het niet?**
> Stuur ons een bericht. We antwoorden binnen {reactietijd}, meestal eerder.
> [Neem contact op](/contact)
