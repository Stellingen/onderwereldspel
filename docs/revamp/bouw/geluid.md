# Geluid (M2-23)

Eén motor: `public/klik/src/ui/geluid.js`. Alles wordt in code gemaakt (oscillatoren, één ruisbuffer, filters, omhullenden,
korte galm van 0,7 s), door een compressor. Standaard aan, hoofdvolume 60%. Kanalen: interface (= meldingen), spel, casino,
sfeer. Gebruik: `OW.geluid.speel('fiche', { aantal: 3 })`, `OW.geluid.volume('casino', 0.5)`, `OW.geluid.aan(false)`,
`OW.geluid.knop(klasse)` voor een aan/uit-knop in een balk.

| Naam | Kanaal | Hoe het klinkt |
|---|---|---|
| `klik` | interface | Een droog, zacht tikje van 20 ms: een gefilterde ruisaanslag met een kort aflopend toontje eronder, als een houten schakelaar. |
| `bevestiging` | interface | Twee warme belletjes een kwint omhoog (G5 naar D6) kort na elkaar, met een vleugje galm: vriendelijk "gelukt". |
| `fout` | interface | Twee gedempte, lage tonen die zakken (Bes3 naar G3), zacht gefilterd en rond, eerder "hm-mm" dan een zoemer. |
| `geld-erbij` | spel | Twee munten die op elkaar tikken met een metalen glans; met `groot` een stroom van acht munten die versnelt en eindigt in een heldere tweeklank. |
| `geld-eraf` | spel | Twee doffere munten die lager eindigen, met een zachte ruiszucht die wegglijdt: neutraal, niet straffend. |
| `rang-omhoog` | spel | Een korte kopersignaal C-E-G-C met opengaand filter; de hoge C blijft 1,1 s hangen met vibrato, een warme grondtoon en wat glinsteringen erboven. |
| `afteller` | spel | Een houtblok-tok met een kleine toonval; met `laatste` daarbovenop een heldere bel die uitklinkt. |
| `slot-open` | spel | Twee mechanische klikjes van de pal, een lage plof van het slot dat springt en een klein veertje-ting daarna. |
| `sirene` | spel | Een korte tweetonige sirene hoog-laag-hoog-laag (0,6 s), afgezwakt in de hoogte en met galm, alsof hij een straat verderop rijdt. |
| `kaart` | casino | Een kaart die over vilt schuift: een ruisveeg die opengaat, met een knisper en een zachte landing. |
| `fiche` | casino | Kleifiches die op elkaar klakken: een heldere klak met korte boventonen en een kleinere tweede klak; `aantal` maakt een stapeltje. |
| `rol` | casino | Een bal of dobbelsteen die uitrolt: tikjes die steeds verder uit elkaar komen boven een laag gerommel; `duur` bepaalt hoe lang. |

Ook bekend onder de namen uit ontwerp 03 en 07: `geld.klein`, `geld.groot`, `klus.gelukt`, `klus.mislukt`, `ui.fout`, `klaar`,
`rang.promotie`, `politie.sirene`, `casino.terug` (één zachte fiche, geen winstgeluid).

Regels in de motor: geen context voor de eerste aanraking; gepland op de audioklok (3 ms vooruit, of `over`/`bij`); hooguit
10 stemmen en 3 van hetzelfde (de oudste dooft in 20 ms), hetzelfde geluid binnen 25 ms telt één keer, herhalingen zachter,
±35 cent variatie in toonhoogte; stil bij verborgen tabblad (suspend) en als de speler geluid uitzet. Onthouden: spel,
casino en interface in `S.inst.geluid`, aan/uit, hoofd en sfeer per straatnaam in localStorage `ow_geluid`.
