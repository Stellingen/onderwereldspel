# Voor elke bouwer

Je bouwt één pakket (of een kleine reeks pakketten) uit `docs/revamp/BOUWPLAN.md`. Werk in deze volgorde.

1. Lees `docs/revamp/BOUWPLAN.md` §1 (regels), §2 (mappen), §3 (verhaal) en de rij van jouw pakket met de eis van jouw mijlpaal.
2. Lees `docs/revamp/FEITEN.md`. Staat een getal of naam daar, dan geldt dat. Zegt een ontwerp iets anders, kijk dan in
   `docs/revamp/ontwerp/bespreking/09-dwars.md` welke versie geldt.
3. Lees van de ontwerpen (docs/revamp/ontwerp/01 tot en met 08, versie 2) alleen de paragrafen die jouw pakket raken.
4. Bouw alleen in de bestanden en mappen waar jouw pakket eigenaar van is. Heb je iets nodig in een bestand van een ander,
   schrijf dat dan op in je eindantwoord; pas het niet zelf aan.
5. Schrijf de test van jouw pakket en draai hem. Draai daarna de hele `npm test` als die bestaat. Rood is niet af.
6. Commit en push NIET. De groepseigenaar legt vast. Gebruik ook geen `git stash`, `git checkout` of `git reset`.

Harde regels
- De verhaalmodus: niets wijzigen, verplaatsen of verwijderen onder `public/js/`, `public/css/`, `public/stad/`,
  `public/audio/verhaal/` en `public/verhaal.html`.
- Nooit iets doen op de live site (mob.lunxa.com). Alleen lokaal.
- Lokale database: MariaDB via socket `/tmp/claude-0/ow-dev/mysql.sock`; gegevens in `/tmp/claude-0/ow-dev/env` (nooit afdrukken).
  Raak `onderwereld_dev` niet aan; gebruik je eigen database met een naam die met `ow_` begint en ruim tijdelijke weer op.
- Stop alleen processen die je zelf startte. Geen `kill` of `pkill` op andere processen. De machine heeft 2 kernen: draai niets zwaars
  tegelijk en laat geen servers draaien als je klaar bent.
- Poorten: 3100 is de oude dev-server (laat staan), 3101 de nieuwe ontwikkelserver, 3199 de testserver. Gebruik voor iets eigens
  een vrije poort boven 3200.
- Geen minificatie of obfuscatie. Geen nieuwe afhankelijkheden behalve wat het bouwplan noemt.
- Geen geheimen in code, logs of antwoorden.
- Spelersteksten: gewoon Nederlands, je en jij, geen gedachtestreepjes, bedragen als `€ 250`, woorden uit FEITEN §10.
- Invoer reageert direct: `keydown` en `pointerdown` met `e.code`, zichtbare reactie in dezelfde handler; alleen `transform` en
  `opacity` animeren; nooit het hele scherm opnieuw tekenen op een klok.

Eindantwoord (hooguit 10 regels)
- Wat af is, met de bestanden.
- Welke tests je draaide en de uitslag in getallen.
- Wat NIET af of niet getest is, zonder het mooier te maken.
- Wat je van een ander pakket nodig hebt.

## Aanvulling 11 dec: testen op een drukke machine
- Er werken tot twintig bouwers tegelijk op twee kernen. Draai daarom ALLEEN je eigen testbestanden (bijvoorbeeld `node --test tests/eenheid/<jouw>.test.js`, of je eigen server op een eigen poort boven 3200 met een eigen database). Draai `npm test` als geheel NIET; dat doet de groepseigenaar bij het samenvoegen.
- Een test die alleen door traagheid faalt meld je als "traag", niet als fout, en je past de grens niet aan.
- Migraties: geef elke constraint en index een voorvoegsel met je migratienummer (`m24_...`), zodat namen nooit botsen.
- Uitstraling telt even zwaar als werking: bekijk je eigen eindbeeld (schermafdruk) kritisch voor je meldt, en verbeter wat rommelig, leeg of amateuristisch oogt.

## Aanvulling 11 dec: groepen, overleg en leiding
- De groepseigenaar (hoofdsessie) leidt en beslist. Er zijn zeven groepen: klikspel-server, klikspel-schermen, minigames, personage, casino, site, stad.
- Elke groep heeft een overlegbestand in `docs/revamp/bouw/overleg/<groep>.md`. Lees het voor je begint, schrijf er je plan en je afspraken in (namen, ankerpunten, routes, tokens waar anderen op bouwen), stel er je vragen aan de groep en lees het opnieuw voor je afrondt. Raakt je werk een andere groep, schrijf dan ook daar.
- De bouwer die in een groep het fundament legt (raamwerk, model, kern) is de teammanager van die groep: hij legt in het overlegbestand in gewone woorden uit hoe anderen moeten aanhaken en beantwoordt daar de vragen.
- Een meningsverschil of een keuze die het ontwerp raakt gaat naar de groepseigenaar: zet het bovenaan je eindantwoord.
- Kladmap en poorten: maak in de kladmap een eigen submap met je pakketnummer en schrijf alleen daarin. Controleer voor je een server start of de poort vrij is; kies bij twijfel een andere en geef je database een naam met je pakketnummer.
- Stop NOOIT processen met pkill, killall of een patroon. Stop alleen je eigen server, via het proces dat je zelf startte (bewaar de pid in je eigen submap). Een patroon raakt ook de servers van andere bouwers.
