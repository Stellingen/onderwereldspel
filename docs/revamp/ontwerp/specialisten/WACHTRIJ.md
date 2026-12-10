# Wachtrij specialisten (maximaal 20 agents tegelijk)

Gestart: 01-spel 01 t/m 10, 02-techniek 01 t/m 03. De rest hieronder, in volgorde. Streep door wat gestart is.
Elke opdracht begint met: "Volg docs/revamp/ontwerp/specialisten/LEESMIJ.md precies. Vakgebied: ... Jouw specialisme: ... Schrijf naar: ..."

## 02-techniek (inventaris 01, 04, 08; ontwerp 02-techniek.md)
- 04-toestand-tekenen: toestand en tekenen in gewone JavaScript zonder framework; alleen hertekenen wat verandert; patroon om ±2 MB paginacode stap voor stap over te zetten; lees state.js, ui.js, main.js
- 05-valsspelen: valsspelen tegengaan als de regels in de browser draaien; servertijd, grenzen per verstreken tijd, haalbaar pad voor de lancering; lees server.js (checkJump)
- 06-server-toeval: toeval van de server voor casinospellen; protocol per ronde, bonusrondes, verborgen informatie; lees slot.js, pages/mines.js; ook ontwerp 07
- 07-betalingen: betaalproviders voor Nederland (Mollie, Stripe), abonnementen, webhooks, btw; opzet die werkt zonder provider
- 08-testen: node:test, Playwright-speeltests, bots voor minigames, prestatietest, verhaal-rooktest, alles op 2 kernen
- 09-webprestaties: laadtijd, lange taken, dure css, fonts, geheugen; twintig maatregelen in volgorde
- 10-minigame-raamwerk: invoerlatentie, e.code, tijdstempels, vaste tijdstap, eerlijke timingvensters; lees crimegames.js, lockgame.js, flee.js, carchase.js

## 03-ui (inventaris: UX-delen van alle; ontwerp 03-ui-ux.md en proto/)
- 01-mobiele-navigatie: navigatiepatronen in mobiele spellen en apps; 19 pagina's terug naar een overzichtelijke set
- 02-ontwerpsysteem: tokens, css-architectuur, componenten; van 26 css-bestanden en 358 KB naar één samenhangend systeem
- 03-typografie: lettertypen die we zelf mogen hosten, leesbaarheid Nederlands, cijfers en bedragen, schaal
- 04-kleur: palet voor een donker spel, contrast, betekeniskleuren (geld, gevaar, energie), kleur per onderdeel
- 05-iconen-illustratie: één iconenset als inline SVG, illustratiestijl "cartoon met realistischere toets", banners
- 06-beweging-geluid: microinteracties, overgangen, feedback bij winst en verlies, geluid, minder-beweging
- 07-toegankelijkheid: WCAG 2.2 voor een spel: toetsenbord, focus, contrast, raakdoelen, schermlezers
- 08-dichte-schermen: bank, beurs, grafieken, tabellen en lijsten op een telefoon; grafieken zonder bibliotheek
- 09-instap-lege-toestanden: eerste gebruik, lege schermen, foutmeldingen, laadtoestanden, uitleg op het juiste moment
- 10-microcopy: knopteksten, meldingen en foutteksten in gewoon Nederlands; consistentie van termen

## 04-stad-engine (inventaris 06; ontwerp 04-stad-engine.md)
- 01-three-prestaties: three.js draw calls, instancing, batching, materialen, geheugen
- 02-chunks-lod: wereld in stukken laden, LOD, culling, workers, geheugenbeheer
- 03-licht-kleur: gestileerd licht, schaduw op telefoons, kleurcorrectie met LUT, dag en nacht, weer, pixelstijl
- 04-gebouwen: modulaire en procedurele gebouwen; Nederlandse architectuur (grachtenpand, hoogbouw, werf) als bouwdoos
- 05-wegen-water: wegennet als graaf, kruispunten, trambanen, grachten, bruggen, kades, haven
- 06-personages-3d: low-poly of voxel personage op 1,80 m, skelet, animaties, kleding in 3D; lees stad-leeftijd.js
- 07-voertuigen-verkeer: arcade-rijgedrag, verkeer op een wegennet, parkeren, scooters, fietsen, boten
- 08-camera-besturing: van boven, derde en eerste persoon met overgangen; besturing op telefoon (duimstick) en toetsenbord
- 09-botsingen-navigatie: botsingen in een stad, pathfinding voor voetgangers en politie, ruimtelijke indeling
- 10-mobiel-webgl: grenzen van WebGL op telefoons: geheugen, warmte, resolutie, kwaliteit die zichzelf instelt

## 05-stad-wereld (inventaris 07; ontwerp 05-stad-wereld.md)
- 01-leveldesign: open wereld: herkenningspunten, zichtlijnen, de weg vinden, dichtheid van activiteiten
- 02-missieontwerp: missievormen en opbouw; 72 klussen die niet op elkaar lijken
- 03-rotterdam: wat maakt Rotterdam herkenbaar (haven, Erasmusbrug, Markthal, kubuswoningen, Witte de With, Zuid); wijken, sfeer, straatbeeld; vertaling naar het spel zonder merken
- 04-utrecht: wat maakt Utrecht herkenbaar (Dom, Oudegracht met werven, Hoog Catharijne, Neude, Lombok, spoor); vertaling naar het spel
- 05-amsterdam: wat maakt Amsterdam herkenbaar (grachtengordel, Wallen, Jordaan, Zuidas, IJ en pont, Bijlmer, trams); vertaling naar het spel
- 06-bewoners: NPC's en straatleven: dagritme, vaste personages, reacties op de speler
- 07-politie: gezocht-systemen in open-wereldspellen; sterren, zoekgebied, ontsnappen, arrestatie
- 08-hud-kaart-telefoon: HUD, minikaart, grote kaart, telefoonmenu in open-wereldspellen op telefoon en desktop
- 09-interieurs-winkels: binnenruimtes en winkels: overgang, interactie, wat je er doet
- 10-inhoud-leden: dag- en weekklussen, gebeurtenissen, verzamelingen; wat VIP krijgt en wat alleen High roller

## 06-karakter (inventaris 05; ontwerp 06-karakter-kleding.md en proef-persoon/)
- 01-karaktermaker-ux: karaktermakers in spellen: stappen, voorbeeld, willekeurig, later aanpassen
- 02-svg-tekenen: gelaagde SVG-personages: opbouw, hergebruik, varianten, prestaties
- 03-gezicht-haar: gezichten, kapsels, baarden, huidtinten: variatie en inclusiviteit, vrouw en man
- 04-kledingcatalogus: Nederlandse straat- en maffiastijlen als kledinglijn met verzonnen merken; 120+ stukken
- 05-bonussen-nadelen: itemeffecten, setbonussen, plafonds, afnemende meeropbrengst; balans rekenen
- 06-sprites-minigames: van één personage-model naar canvas-sprites en animatieframes voor elke minigame
- 07-avatar-3d: het personage en zijn kleding in 3D voor de stad; zelfde model als 2D
- 08-zeldzaamheid-winkels: zeldzaamheid, winkels, wisselend aanbod, uiterlijk tegenover effect
- 09-achtergronden: achtergronden en eigenschappen bij het begin, elk met voordeel en nadeel
- 10-tekenstijl: art direction "cartoon met realistischere toets": verhoudingen, lijn, schaduw, kleur

## 07-casino (inventaris 03; ontwerp 07-casino.md)
- 01-slotwiskunde: RTP, volatiliteit, rollen en uitbetalingstabellen, bonusrondes, simulatie
- 02-tafelspellen: blackjack en baccarat: regels, huisvoordeel, optimale strategie, side bets
- 03-crash-mines: crashspellen en Mines: wiskunde, eerlijkheid, tempo
- 04-poker: Texas Hold'em tegen het huis en Three Card Poker: uitbetalingen en huisvoordeel
- 05-roulette-rad: roulette, dagelijks rad en krasloten: regels, weergave, kansen
- 06-lobby-loyaliteit: casinolobby, loyaliteitskaart, uitdagingen en toernooien in spellen met spelgeld
- 07-regels-verantwoord: Nederlandse regels rond kansspelen en spellen met alleen spelgeld, leeftijd, verantwoord spelen
- 08-slots-tekenen: slots tekenen op canvas met weinig rekenkracht, animatie, geluid
- 09-toeval-eerlijkheid: toeval van de server, controleerbaarheid, wat bij een weggevallen verbinding
- 10-casino-economie: limieten, maximale uitbetaling, cashback, verband met witwassen en de rest van de economie

## 08-website (inventaris 08; ontwerp 08-website-teksten.md)
- 01-landingspagina: landingspagina's voor spellen: opbouw, tabs, bewijs, knoppen
- 02-eindredactie: loop ALLE teksten in ontwerp 08 na als Nederlandse eindredacteur; herschrijf wat stijf of gemaakt klinkt
- 03-vindbaarheid: technische SEO, server-rendering, gestructureerde gegevens, deelafbeeldingen
- 04-hulp-contact: hulpcentrum, veelgestelde vragen, contact en ondersteuning voor een klein spel
- 05-privacy: AVG voor een spel met accounts: gegevens, bewaartermijnen, rechten, verklaring
- 06-consumentenrecht: abonnementen in Nederland: herroeping, opzegknop, voorwaarden, prijsvermelding
- 07-prijspagina: prijspagina met drie niveaus als menukaart; de tussenmaat; vergelijkingstabel
- 08-site-prestaties: afbeeldingen, clips, fonts en laadtijd van de site
- 09-formulieren-inloggen: registreren, inloggen, wachtwoord herstellen, leeftijdscontrole: UX en toegankelijkheid
- 10-merk-toon: merk, naam, toon en beeldtaal; banners en beelden uit het spel
