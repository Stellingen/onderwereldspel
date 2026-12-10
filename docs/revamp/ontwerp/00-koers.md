# Koers van de herbouw (vastgesteld door de hoofdontwikkelaar)

Dit zijn de besluiten die voor alle ontwerpen gelden. De inventaris (`docs/revamp/inventaris/01..08`) is de onderbouwing.
Wie het ergens niet mee eens is, zegt dat in zijn ontwerp onder een kop "Bezwaar tegen de koers", met een alternatief.

## 1. Wat we bouwen

- **Klikspel** (`/game`, gratis, het basisspel) en **Pixelstad** (`/stad`, het grote spel voor VIP en High roller) delen één
  account, één spelstand en één personage. **Verhaal** (`/verhaal`) blijft ongewijzigd.
- Het is een herbouw van de buitenkant en de kern, geen herschrijving van elke regel: spelregels die goed zijn blijven,
  alles wat traag, lek, dubbel of onduidelijk is gaat eruit of opnieuw.

## 2. Techniek

1. **Verhaal bevriezen**: alle bestanden die `/verhaal` nodig heeft krijgen een eigen kopie onder `public/verhaal/` met een
   vaste scriptlijst (niet meer `/game` ophalen en uitlezen). Daarna raakt geen wijziging het verhaal nog. Een rooktest in
   Playwright bewaakt dat.
2. **Klikspel, nieuwe schil**: één gebundeld script en één stylesheet (de server plakt de bronbestanden achter elkaar,
   geen minificatie), fonts van eigen server. Geen timer meer die elke seconde het hele scherm hertekent en de hele stand
   opslaat: tekenen gebeurt alleen wat verandert, opslaan alleen na een wijziging (met een korte vertraging).
3. **Eén minigame-raamwerk**: invoer op toetspositie (`e.code`) met het tijdstip van de druk, vaste spellus met eigen
   klok die pauzeert bij tabwissel, canvas met begrensde resolutie, globale timers stil tijdens een spel.
4. **Eén personage-model** (`persoon`): één beschrijving van lichaam, gezicht en kleding, met tekenaars voor 2D (SVG),
   portret, canvas-sprites voor minigames en 3D voor de stad. Elke plek waar je jezelf ziet gebruikt dit.
5. **De server is de baas over wat ertoe doet**: de tijd (de browser rekent met servertijd, klok verzetten helpt niet),
   de koersen van alles wat stijgt en daalt (één markt voor alle spelers, door de server gemaakt en bewaard), het
   lidmaatschap, codes, en een strengere controle op wat een spelstand per verstreken tijd kan verdienen. Het casino
   krijgt zijn toeval van de server. De rest van de spelregels blijft in de browser draaien.
6. **Database**: nieuw schema, alles mag leeg beginnen. Bij de reset een nieuw `JWT_SECRET`.
7. **Pixelstad opnieuw** in een eigen map: grotere kaart met drie stadsdelen, kloppende schaal (mens 1,80 m), kaart in
   stukken die laden en verdwijnen, instancing en LOD, een vast budget voor telefoons, echte overgangen tussen camera's
   (van boven, derde persoon, eerste persoon). Wat aan gameplaylogica goed is wordt overgezet.

## 3. Spel

1. **Minder schermen, duidelijker opbouw**: een speler moet altijd zien wat hij nu kan doen en wat het volgende doel is.
2. **Kans, buit en risico hangen af van de klus en van hoe goed je speelt.** Een minigame goed spelen moet echt lonen.
3. **Economie met een rem**: kosten die meegroeien, investeringen met echt risico, geen manier om eindeloos te groeien
   zonder iets te doen, geen spel met 0% huisvoordeel, plafonds waar dat nodig is.
4. **Kleding en achtergrond geven voordelen én nadelen**, met plafonds per effect.
5. **Lidmaatschap als menukaart**: gratis is small, VIP is medium (de tussenmaat), High roller is large en kost maar weinig
   meer dan VIP. Voordelen zijn tempo, gemak en extra inhoud, nooit betere kansen in het casino.
   In de stad krijgt High roller meer gebouwen, missies en voertuigen dan VIP.
6. **Stijl**: cartoon met een realistischere toets. Meer detail, betere schaduw en kleur, kloppende verhoudingen.
   De stad voelt als Rotterdam, Utrecht en Amsterdam in één.

## 4. Website

Alle publieke pagina's komen kant-en-klaar van de server. Elk onderwerp een eigen tab met uitleg. Erbij: hulp, contact,
spelregels, privacy, voorwaarden. Teksten in gewoon Nederlands, door een eindredacteur nagelopen, getallen uit de code.

## 5. Werkwijze

Ontwerp per vakgebied → kritiekronde door de andere specialisten → definitief ontwerp → bouwen in werkstromen met eigen
bestanden → testen en repareren tot alles klopt → live. Open keuzes die alleen de eigenaar kan maken (prijzen, betaal-
provider, bedrijfsgegevens voor de juridische pagina's) komen op één lijst in `docs/revamp/vragen.md`.
