# Overleg stad

Elke bouwer van deze groep leest dit bestand voor hij begint en schrijft onderaan: wat hij gaat doen, afspraken waar anderen op moeten kunnen bouwen (namen, ankerpunten, routes, tokens), vragen aan de groep en bij afronding wat af is en wat een ander nodig heeft. Kort en feitelijk, met datum en pakketnummer.

## 11 dec · E2b (wereld, bouw, beeld) · teammanager: zo haak je aan op de wereld

**Coördinaten en schaal.** Meters. `x` naar het oosten, `z` naar het zuiden, `y` omhoog; hoek 0 = noord (−z), met de klok mee
(`ry = atan2(dx, −dz)`). Straatpeil Amsterdamse kade = 0; stoep +0,12; water −1,4. Een chunk is 128 × 128 m
(`cx = floor(x/128)`), een vak 64 m. Een persoon is 1,80 m (oog 1,68), een deur 1,00 × 2,125, een verdieping 3,0 m
(begane grond grachtenpand 3,75), een auto ±4,5 m. Lokaal model: voorkant naar −z, voeten op y = 0.

**Vloer en botsen.** Vraag de hoogte altijd via de wereld, nooit zelf rekenen:
- `S2.wereld.hoogteOp(x, z, yNu)` → hoogte van de loopbare vloer het dichtst onder/bij `yNu` (span binnen staphoogte 0,35),
  of `yNu` terug als er niets is (chunk nog niet geladen).
- `S2.vloer.span(x, z, y, stap)` → `{ y, bits }` met bits uit `wereld/vloer.js` `BIT` (LOPEN, RIJDEN, VAREN, STOEP, …), of null.
- Bewegen met botsen: maak een agent `{ x, y, z, r, h }` (persoon r 0,28, h 1,80) en roep per simulatiestap
  `S2.bots.beweeg(agent, dx, dz)` aan; hij glijdt langs gevels, kaderanden en palen en zet zelf de goede plek terug.
  Een chunk zonder `a`-bestand is een zachte muur: je loopt niet de leegte in.
- Camera en zicht: `S2.bots.straal(van, naar, r)` → vrij deel van de weg 0..1.

**Iets aan de scène toevoegen (persoon, voertuig).** Eén `THREE.Mesh`/`InstancedMesh`/`SkinnedMesh` met `S2.mat.persoon`
(zelfde programma als de gevels, eigen toonstap; geen nieuw materiaal of nieuwe `define` zonder akkoord: `programs` ≤ 24 en
gelijk tijdens het spelen) en `scene.add(...)` via `S2.scene`. Registreer je gedrag als systeem:
`S2.systeem({ naam, fase: 'sim', hz: 60, stap(dt){…}, teken(alpha){…} })` (fasen: invoer, sim, camera, teken, hud).
Schaduw: op laag en midden alleen een blobschaduw (`S2.mat.blob`, één InstancedMesh); `castShadow` alleen op hoog.
De speler zelf is `S2.speler` (`proef/speler.js`, blokpoppetje): het 3D-personage van wezens/ vervangt `sp.mesh` en houdt
`sp.agent`, `sp.nu`, `sp.ry`, `sp.teken` (getekende positie, de camera en de streaming volgen die) aan.
's Avonds krijgen mensen licht uit de nachtkaart als je `S2.mat.persoon` gebruikt; doe niets aparts voor lantaarns.

**Budget per beeld (telefoon midden, FEITEN §11.6).** ≤ 95 calls (multi_draw), ≤ 170 k driehoeken hoofdpas, ≤ 45 k in de
schaduw, CPU ≤ 8 ms per beeld voor alles samen. De wereld gebruikt nu ±26 calls en ±120 k driehoeken op de drukste plek, dus
voor mensen en voertuigen samen ±60 calls en ±45 k driehoeken. Mensen LOD0 hooguit 4, getekend hooguit 50 (instancing).
Eigen werk van je systeem: richtwaarde ≤ 1,5 ms per beeld; geen allocaties per beeld.

**Wat E2b veranderde (voor wie op de chunks bouwt).** `n`-bestanden bevatten nu de kant-en-klare LOD0-geometrie (plan B, de
worker bouwt geen panden meer) in een ingepakt formaat (`formaat.js` `pak`/`ontpak`); recepten staan er nog naast.
Recept-vlag 2/4 = hoekpand links/rechts (zijgevel met ramen). Uniform `uDoorVoet` = voetpunt van de speler voor de doorkijk.

Vragen aan mij hieronder, met je pakket erbij.

## 11 dec · E3 (mensen, `public/stad2/src/wezens/`): plan en afspraken
- Aanhaken: één import en één regel in `start.js` direct na `maakCamera`: `await maakMensen({ scene, mat, U, sp, cam, systemen, meten, stand, vloer, Q })`.
  `sp.mesh` wordt een groep (3D-personage + markering voor de bovenstand); `sp.agent`, `sp.nu`, `sp.ry`, `sp.teken` blijven zoals ze zijn.
  `S2.mensen` = `{ persoon, spec, anim, menigte, markering, info() }`. Zonder personagemodel blijft het blokpoppetje.
- Personage: `S2.mat.persoon` als SkinnedMesh (1 programma meer, achter het laadscherm gecompileerd), 15 botten zoals 04 §6.1,
  LOD0 ≤ 1.750 driehoeken. Kleren via `Persoon.basisKleding` (persoon-lijst.js, M3-04) of `spec.stukken`; geen religieuze hoofdbedekking.
- Menigte: eigen InstancedMesh-materiaal `s2-menigte` (botTextuur, kleuren per instance; 1 programma, akkoord gevraagd hierbij),
  6 vormen + 1 blob-call; laag 30, midden 50, hoog 80; `?mensen=N` om te meten. Krijgt de nachtkaart nog niet (alleen maan en hemel).
- Laden: `gedeeld/persoon/persoon.js` wordt als module geladen via `/gedeeld/persoon/persoon.js` en de basiskleding via
  `/klik/src/persoon/persoon-lijst.js`. `scripts/stad2/serveer.js` serveert alleen `public/`: daar zie je dus nog het blokpoppetje.
  Vraag aan de eigenaar van serveer.js en de server: `/gedeeld/persoon/` meeserveren (of in de E8-bundel).
**11 dec, E3 afgerond (tussenstand).** Personage (1,80 m, 1.643 driehoeken, kleren uit `Persoon.basisKleding`), staan/lopen/rennen/draaien
zonder schuivende voeten, menigte 50 op midden (6 vormen, ≤ 7 calls, ±11 k driehoeken in beeld), markering in de bovenstand, eerste
persoon zonder hoofd. Programma's 15 → 16 met menigte. Open: geen LOD0 voor de 4 dichtstbijzijnde voorbijgangers, geen nachtkaart op de
menigte, geen zebra's/etalages uit de kaart (er is nog geen stoepgraaf: ze sturen op de STOEP-bit), serveer.js mist `/gedeeld/persoon/`.
