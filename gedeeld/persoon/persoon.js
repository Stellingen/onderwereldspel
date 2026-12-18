/* Personage-model (M1-16, ontwerp 06 v2 §1 en §3.4, adviezen 06-03 en 06-07).
 *
 * Beschrijft alleen wie iemand is: skelet en maten, vaste paletten, de geldige waarden, schoonmaken en controleren,
 * een stabiele sleutel per uiterlijk, de acht voorbeeldpersonen van "Wie ben jij?" en willekeurige personen op een zaad.
 * Tekent niets en raakt nooit de DOM. Draait in Node (require) en in de browser (bundel kern, hangt aan OW.Persoon).
 *
 * Kleuren staan alleen hier, als vaste paletten. Een persoon bewaart nooit een hexwaarde, alleen ids uit deze tabellen;
 * `spec` zet ze om naar paletkleuren voor de tekenaars.
 *
 * Eén model (besluit eigenaar 18 december, docs/revamp/bouw/STIJL.md): de speler is altijd dezelfde man. Hij kiest alleen
 * huid, snit, haarkleur, baard, een litteken en een tattoo (KEUZE); `man(x)` maakt van alles, ook oude of onbekende waarden,
 * die ene man (stil terug naar de standaard). Zijn leeftijd kiest hij niet: die volgt uit de rang (gedeeld/persoon/leeftijd.js)
 * en gaat via `spec(persoon, aan, {rang})` naar de tekenaar. De opslag blijft model v2, zodat oude standen geldig blijven.
 */
(function (wortel) {
  'use strict';

  /* ---------------------------------------------------------------- versies ---- */
  const MODEL_VERSIE = 2;          // S.persoon.v
  const TEKENAAR_VERSIE = 3;       // hoort bij de tekenaars; zit in elke sleutel zodat oude plaatjes vervallen
  const PAKKET = 1;                // 1 = lancering; kapsels en verf uit pakket 2 zijn pas geldig na de eerste update

  /* ---------------------------------------------------------------- skelet ---- */
  // Ontwerp 06 §1.4 en advies 07 §3.1. Hoogtes in meters voor figuur m, gemiddeld, 1,80 m. 1 eenheid in 2D = 5 mm, vloer y = 386.
  const SKELET = {
    eenheid: 0.005,
    vloer: 386,
    basisLengte: 1.80,
    hoofd: 0.26,                                  // kruin tot kin; 6,9 koppen in 2D, 6,7 in 3D
    koppen: { tweeD: 6.9, drieD: 6.7 },
    punten: { kruin: 1.80, kin: 1.54, nekbasis: 1.47, schouder: 1.42, elleboog: 1.10, pols: 0.81, heup: 0.93, kruis: 0.79,
      knie: 0.44, enkel: 0.09 },
    volgorde: ['kruin', 'kin', 'nekbasis', 'schouder', 'elleboog', 'pols', 'heup', 'kruis', 'knie', 'enkel'],
    lengte: [1.71, 1.76, 1.80, 1.85, 1.89],      // lijf.lengte 0..4
    figuurLengte: { m: 1, v: 0.93, n: 0.965 },
    // Bouw per zone: breedtefactor, gemiddeld m = 1, volgorde smal / gemiddeld / stevig / breed. Figuur n = gemiddelde van m en v.
    zones: {
      schouder: { m: [0.95, 1, 1.07, 1.15], v: [0.84, 0.89, 0.96, 1.05] },
      borst: { m: [0.94, 1, 1.10, 1.22], v: [0.87, 0.93, 1.03, 1.15] },
      taille: { m: [0.93, 1, 1.15, 1.35], v: [0.78, 0.85, 1.02, 1.22] },
      heup: { m: [0.93, 1, 1.10, 1.25], v: [1.05, 1.12, 1.24, 1.37] },
      ledematen: { m: [0.90, 1, 1.12, 1.26], v: [0.80, 0.88, 0.98, 1.10] },
    },
    zoneVolgorde: ['schouder', 'borst', 'taille', 'heup', 'ledematen'],
    // Halve breedtes in 2D-eenheden bij factor 1 (uit de proef; het ontwerp noemt alleen de factoren).
    breedte2D: { schouder: 40.5, borst: 34, taille: 27.5, heup: 29.5, hoofd: 16.8 },
    hoofdBreedte: { m: 1, v: 0.94, n: 0.97 },
    diepte: (b) => 1 + (b - 1) * 0.8,           // 3D: diepte van de romp uit de breedtefactor
  };

  /* ---------------------------------------------------------------- paletten ---- */
  // Huid: ontwerp 06 §3.4 (advies 03 §3.2). Kolommen: ondertoon, basis, schaduw, diep, licht, glans, blos, lip l0, omtrek, L*.
  const HUID_RIJEN = {
    h01: ['koel', '#f6dccd', '#d2b4a7', '#b3968c', '#fff1e3', '#ffffff', '#fdc2bb', '#eabaaf', '#604b43', 89],
    h02: ['neutraal', '#f0cfae', '#d0a788', '#b38c71', '#ffe6c8', '#fffffb', '#ffada4', '#f1a898', '#604633', 85],
    h03: ['warm', '#e7bb92', '#ca946e', '#af7b5b', '#f7d4ae', '#fff8e6', '#ff948b', '#ec937f', '#5b402e', 79],
    h04: ['olijf', '#d8b384', '#ba8f5f', '#a2774e', '#eacda2', '#fff0de', '#f98980', '#e48975', '#553e29', 75],
    h05: ['warm', '#c99670', '#af7251', '#975d43', '#dcb18d', '#edd8c6', '#df6f68', '#cc715e', '#503325', 66],
    h06: ['olijf', '#b38b58', '#986b36', '#84572a', '#c8a778', '#e2cbb7', '#d45d57', '#c1614e', '#47301d', 61],
    h07: ['warm', '#a67150', '#8f5136', '#7a402b', '#bd8e68', '#a0c0cc', '#b74b46', '#a7503f', '#44271b', 52],
    h08: ['neutraal', '#8d5e40', '#774028', '#65311f', '#a57c58', '#8facb7', '#9c3936', '#8d3f30', '#3c2015', 44],
    h09: ['olijf', '#7b5732', '#643d17', '#562f10', '#93754d', '#86a3ae', '#8f2f2d', '#823628', '#351e0d', 40],
    h10: ['koel', '#64402f', '#50271b', '#421c14', '#7f5e48', '#788c94', '#6a2321', '#60281e', '#31140a', 31],
    h11: ['neutraal', '#4c3124', '#391b11', '#2e1106', '#684f3e', '#6b7a80', '#4f1816', '#481d14', '#280f02', 23],
    h12: ['koel', '#3a261e', '#29120a', '#250f08', '#574439', '#626d71', '#3a110e', '#35150d', '#220e06', 17],
  };
  // Lip l1 "nude" per tint = lip l0 op 60% verzadiging (advies 03 §3.4); vooraf uitgerekend, dus ook een vaste paletkleur.
  function hexNaarRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function rgbNaarHex(a) { return '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
  function verzadiging(hex, f) {
    const [r, g, b] = hexNaarRgb(hex), grijs = 0.3 * r + 0.59 * g + 0.11 * b;
    return rgbNaarHex([r, g, b].map((v) => grijs + (v - grijs) * f));
  }
  const HUID = {};
  for (const id of Object.keys(HUID_RIJEN)) {
    const [ondertoon, b, s, d, h, gl, blos, lip, l, L] = HUID_RIJEN[id];
    HUID[id] = { id, ondertoon, b, s, d, h, gl, blos, lip, l, L, nude: verzadiging(lip, 0.6), blosRadiaal: L > 55 };
  }

  // Haar: 12 natuurkleuren met eigen tonen waar het ontwerp ze geeft (zwart kan niet donkerder: eigen schaduw en koele glans).
  const HAAR = {
    zwart: { b: '#1a161b', s: '#0e0c10', gl: '#4a5266' }, donkerbruin: { b: '#30221a' }, bruin: { b: '#563924' },
    kastanje: { b: '#6e3a22' }, lichtbruin: { b: '#8b613b' }, donkerblond: { b: '#a9824f' }, blond: { b: '#d3b06c' },
    platina: { b: '#e8dab4' }, rood: { b: '#a4461f' }, koper: { b: '#c4652b' }, grijs: { b: '#8f8c88' }, wit: { b: '#e3dfd7' },
  };
  // Verfkleuren bij de kapper (eerste update, pakket 2).
  const VERF = { pastelroze: { b: '#e7b3c3' }, blauw: { b: '#3f6fb5' }, paars: { b: '#6a4a9c' }, zilver: { b: '#c8ccd2' } };
  const OOG = { bruin: '#5b3a22', donker: '#2a1a10', hazel: '#8a6a2a', groen: '#3f7a46', blauw: '#4373b8', lichtblauw: '#7fa9d6',
    grijs: '#7f8d99', amber: '#a8742a' };
  // Lipkleuren: l0 komt uit de huidtint, l1 is nude per tint, l2..l7 vast.
  const LIP = { l2: '#c9787a', l3: '#a3585e', l4: '#b0242e', l5: '#6e1a2a', l6: '#7a4434', l7: '#5e2a44' };
  const LIP_NAAM = { l0: 'huideigen', l1: 'nude', l2: 'roze', l3: 'rozenhout', l4: 'rood', l5: 'bordeaux', l6: 'bruin', l7: 'pruim' };
  const OOGSCHADUW = { bruin: '#7a5a44', brons: '#9a6b3a', goud: '#b89548', roze: '#c77d8e', paars: '#6e4f86', blauw: '#4f6c96' };
  const METAAL = { goud: '#c9a54a', rose: '#c98f74', zilver: '#c0c4c8', staal: '#8a9096', zwart: '#2a2a2e' };
  // Stof: 32 kleuren in vier families (ontwerp 06 §3.4). Gedempt voor grote vlakken; fel alleen voor accenten.
  const STOF_FAMILIES = {
    neutraal: { zwart: '#1c1c1f', antraciet: '#3a3d42', grijs: '#7c7f84', lichtgrijs: '#b9bbbe', wit: '#ecebe6', room: '#e6dcc4',
      zand: '#c8b48e', kameel: '#a8865a' },
    koel: { marine: '#1f2a44', blauw: '#2f5596', lichtblauw: '#8fb0d4', petrol: '#1f5a63', staalblauw: '#4d6a82', grijsblauw: '#6b7a8f',
      paars: '#4e3a6e', lila: '#9a88b8' },
    warm: { rood: '#a3262a', bordeaux: '#5e1d2a', oudroze: '#c48a8f', roze: '#d9779a', koraal: '#d96a55', oranje: '#d9792b',
      mosterd: '#c79a2e', geel: '#e0c043' },
    aarde: { flessengroen: '#1f4a35', olijf: '#5b5f32', kaki: '#8f8a5c', mos: '#6b7a3c', mint: '#9cc7b0', bruin: '#5a3b26',
      cognac: '#94562b', roest: '#9a4a24' },
  };
  const STOF = {};
  for (const fam of Object.keys(STOF_FAMILIES)) for (const id of Object.keys(STOF_FAMILIES[fam])) STOF[id] = { c: STOF_FAMILIES[fam][id], familie: fam };
  // Portrettegel (middentoon, nooit de kaartkleur) en oogwit-basis, ook vaste kleuren.
  const VAST = { tegelBoven: '#3a4252', tegelOnder: '#262c38', oogwit: '#efe9e2' };

  /* ---------------------------------------------------------------- kapsels, baarden, bedekking ---- */
  // Advies 03 §3.3 en §3.7. lengte, texturen (null = alle), hoedprofiel, voor (figuur die hem vooraan ziet), pakket.
  const ALLE_TEXTUREN = ['steil', 'golvend', 'krullend', 'kroes'];
  const KAPSEL_RIJEN = [
    ['kaal', '-', null, 'plat', 'm', 1], ['millimeter', 'kort', null, 'plat', 'mn', 1], ['kalend', 'kort', null, 'plat', 'm', 1],
    ['fade', 'kort', null, 'plat', 'mn', 1], ['kort-klassiek', 'kort', ['steil', 'golvend', 'krullend'], 'kort', 'mn', 1],
    ['zijscheiding', 'kort', ['steil', 'golvend'], 'kort', 'mn', 1], ['kuif', 'kort', ['steil', 'golvend'], 'kort', 'm', 2],
    ['undercut', 'kort', ['steil', 'golvend'], 'kort', 'mn', 1], ['krullen-kort', 'kort', ['krullend', 'kroes'], 'kort', 'mn', 1],
    ['kort-natuurlijk', 'kort', ['kroes'], 'plat', 'mvn', 1], ['hanenkam', 'kort', ['steil', 'kroes'], 'kort', 'mn', 2],
    ['bob', 'middel', null, 'lang', 'vn', 1], ['pony', 'middel', ['steil', 'golvend'], 'lang', 'v', 2],
    ['halflang-los', 'middel', null, 'lang', 'mvn', 1], ['afro', 'middel', ['kroes'], 'volume', 'mvn', 1],
    ['afro-fade', 'middel', ['kroes'], 'volume', 'mn', 1], ['afro-puff', 'middel', ['krullend', 'kroes'], 'volume', 'vn', 2],
    ['twists', 'middel', ['kroes'], 'volume', 'mvn', 1], ['bantu-knots', 'kort', ['kroes'], 'kort', 'v', 2],
    ['locs', 'lang', ['krullend', 'kroes'], 'lang', 'mvn', 1], ['cornrows', 'kort', ['kroes'], 'plat', 'mvn', 1],
    ['box-braids', 'lang', ['kroes'], 'lang', 'vn', 1], ['lang-los', 'lang', null, 'lang', 'vn', 1],
    ['lang-middenscheiding', 'lang', ['steil', 'golvend'], 'lang', 'v', 2], ['paardenstaart', 'lang', null, 'staart', 'vn', 1],
    ['twee-vlechten', 'lang', null, 'staart', 'v', 2], ['knot', 'middel', null, 'staart', 'vn', 1],
    ['manbun', 'middel', null, 'staart', 'mn', 2], ['knot-laag', 'lang', null, 'staart', 'v', 2],
    ['half-op', 'lang', null, 'lang', 'vn', 2],
  ];
  const KAPSELS = {};
  for (const [id, lengte, tex, hoedprofiel, voor, pakket] of KAPSEL_RIJEN) {
    KAPSELS[id] = { id, lengte, texturen: tex ? tex.slice() : ALLE_TEXTUREN.slice(), hoedprofiel, voor: voor.split(''), pakket };
  }
  const BAARDEN = ['geen', 'stoppels-licht', 'stoppels-zwaar', 'potloodsnor', 'snor', 'hoefijzer', 'sik', 'kinbaardje', 'kaakbaard',
    'kortebaard', 'volle-baard', 'lange-baard'];
  // Stijlbesluit 11 december (docs/revamp/bouw/STIJL.md): straatstijl, geen religieuze kleding of symbolen.
  const HOOFDBEDEKKING = ['beanie', 'bandana', 'capuchon', 'durag', 'hoofdband'];   // plus null (geen); 11 dec: wikkel eruit (groepseigenaar)
  const SITUATIES = ['bajes', 'klus', 'zwem', 'slaap'];                                   // plus null

  /* ---------------------------------------------------------------- kenmerken ---- */
  // Hooguit 6. Elk soort heeft vaste velden; één per soort en plek.
  const KENMERK_MAX = 6;
  const KENMERKEN = {
    litteken: { plek: ['wenkbrauw', 'wang', 'neusbrug', 'lip', 'kin', 'hand'] },
    tattoo: { plek: ['nek', 'hand-l', 'hand-r', 'onderarm-l', 'onderarm-r', 'traan', 'borst'],
      motief: ['zwaluw', 'anker', 'roos', 'ster', 'dolk', 'hart', 'schedel', 'kompas', 'slang', 'letters'] },
    piercing: { plek: ['oorlel', 'helix', 'beide-oren', 'neus-stud', 'neus-ring', 'septum', 'wenkbrauw', 'lip'], metaal: ['goud', 'zilver'] },
    sproeten: { mate: ['licht', 'veel'] },
    moedervlek: { plek: ['wang', 'mondhoek', 'kin'] },
    pigment: { patroon: ['gezicht', 'handen'] },
    'gouden-tand': {},
    bril: { vorm: ['rond', 'rechthoek', 'dik'] },
  };
  const KENMERK_SOORTEN = Object.keys(KENMERKEN);
  const KENMERK_ALIAS = { plek: { oor: 'oorlel' } };     // ontwerp 06 §1.1 schrijft in het voorbeeld 'oor'

  const ACHTERGRONDEN = ['zakkenroller', 'bokser', 'croupier', 'koerier', 'markthandelaar', 'boekhouder', 'barkeeper', 'student'];

  /* ---------------------------------------------------------------- gezicht ---- */
  const VORM_VELDEN = ['vorm', 'kaak', 'kin', 'jukbeen', 'ogenVorm', 'ooglid', 'oogAfstand', 'wenkbrauw', 'brauwDikte', 'neus', 'mond',
    'lippen', 'oren'];
  // 12 kant-en-klare gezichten (vorm, kaak, neus, ogen, wenkbrauw en mond samen); onderling verschillend en herkenbaar.
  const GEZICHT_RIJEN = {
    g01: 'ovaal gewoon rond gewoon amandel dubbel gewoon recht gewoon recht gewoon gewoon gewoon',
    g02: 'rond smal rond hoog rond dubbel wijd boog dun breed breed vol klein',
    g03: 'hoekig breed gespleten gewoon smal enkel gewoon recht dik recht smal dun gewoon',
    g04: 'hart smal spits hoog amandel dubbel gewoon boog dun smal klein vol klein',
    g05: 'hoekig breed rond vlak hangend overhangend dicht borstelig dik breed gewoon gewoon groot',
    g06: 'ovaal gewoon rond hoog opgetrokken enkel wijd rond gewoon stomp gewoon vol gewoon',
    g07: 'lang smal spits gewoon hangend overhangend gewoon getekend dun lang smal dun gewoon',
    g08: 'rond gewoon rond gewoon rond dubbel wijd hoekig gewoon breed breed vol afstaand',
    g09: 'peer breed rond vlak smal enkel dicht recht dik stomp klein gewoon gewoon',
    g10: 'lang gewoon gespleten hoog amandel dubbel dicht hoekig gewoon haak scheef dun afstaand',
    g11: 'hart smal spits hoog opgetrokken dubbel wijd boog gewoon smal gewoon vol klein',
    g12: 'ovaal breed gespleten vlak hangend overhangend gewoon borstelig dik haak breed gewoon groot',
  };
  const GEZICHTEN = {};
  for (const id of Object.keys(GEZICHT_RIJEN)) {
    const w = GEZICHT_RIJEN[id].split(' '), g = {};
    VORM_VELDEN.forEach((v, i) => { g[v] = w[i]; });
    GEZICHTEN[id] = g;
  }

  /* ---------------------------------------------------------------- velden ---- */
  // Eén tabel voor maak, schoon, controle, sleutel en willekeurig. `std` is de standaard (vet in ontwerp 06 §1.2) en mag
  // van de figuur afhangen. `groep` is de groep voor slotjes. De volgorde is ook de volgorde in de sleutel: nooit herschikken,
  // alleen achteraan toevoegen (en dan TEKENAAR_VERSIE ophogen).
  const fig = (m, v, n) => (f) => (f === 'v' ? v : f === 'n' ? n : m);
  const VELDEN = [
    { pad: 'lijf.figuur', los: 'figuur', waarden: ['m', 'v', 'n'], std: 'm', groep: 'figuur' },
    { pad: 'lijf.bouw', los: 'bouw', waarden: ['smal', 'gemiddeld', 'stevig', 'breed'], std: 'gemiddeld', groep: 'bouw' },
    { pad: 'lijf.lengte', los: 'lengte', waarden: [0, 1, 2, 3, 4], std: 2, groep: 'lengte' },
    // leeftijd: de trap uit de rang (0..4, gedeeld/persoon/leeftijd.js); de speler kiest hem niet. 4 kwam er op 18 dec bij.
    { pad: 'lijf.leeftijd', los: 'leeftijd', waarden: [0, 1, 2, 3, 4], std: 1, groep: 'leeftijd' },
    // houding: recht (paspop), los (gewicht op één been), breed; sinds tekenaar 3 ook zakken (handen in de zakken), armen (over
    // elkaar) en riem (duim achter de riem). Achteraan toegevoegd, zodat bestaande sleutels gelijk blijven.
    { pad: 'lijf.houding', los: 'houding', waarden: ['recht', 'los', 'breed', 'zakken', 'armen', 'riem'], std: 'los', groep: 'houding' },
    { pad: 'huid', los: 'huid', waarden: Object.keys(HUID), std: 'h05', groep: 'huid' },
    { pad: 'gezicht.vorm', los: 'vorm', waarden: ['ovaal', 'rond', 'hoekig', 'lang', 'hart', 'peer'], std: 'ovaal', groep: 'gezicht' },
    { pad: 'gezicht.kaak', los: 'kaak', waarden: ['smal', 'gewoon', 'breed'], std: fig('gewoon', 'smal', 'gewoon'), groep: 'gezicht' },
    { pad: 'gezicht.kin', los: 'kin', waarden: ['rond', 'spits', 'gespleten'], std: 'rond', groep: 'gezicht' },
    { pad: 'gezicht.jukbeen', los: 'jukbeen', waarden: ['vlak', 'gewoon', 'hoog'], std: 'gewoon', groep: 'gezicht' },
    { pad: 'gezicht.ogenVorm', los: 'ogenVorm', waarden: ['amandel', 'rond', 'smal', 'hangend', 'opgetrokken'], std: 'amandel', groep: 'gezicht' },
    { pad: 'gezicht.ooglid', los: 'ooglid', waarden: ['dubbel', 'enkel', 'overhangend'], std: 'dubbel', groep: 'gezicht' },
    { pad: 'gezicht.oogAfstand', los: 'oogAfstand', waarden: ['dicht', 'gewoon', 'wijd'], std: 'gewoon', groep: 'gezicht' },
    { pad: 'gezicht.wenkbrauw', los: 'wenkbrauw', waarden: ['recht', 'boog', 'hoekig', 'rond', 'borstelig', 'getekend'], std: 'recht', groep: 'gezicht' },
    { pad: 'gezicht.brauwDikte', los: 'brauwDikte', waarden: ['dun', 'gewoon', 'dik'], std: fig('gewoon', 'dun', 'gewoon'), groep: 'gezicht' },
    { pad: 'gezicht.neus', los: 'neus', waarden: ['recht', 'breed', 'smal', 'haak', 'stomp', 'lang'], std: 'recht', groep: 'gezicht' },
    { pad: 'gezicht.mond', los: 'mond', waarden: ['gewoon', 'breed', 'smal', 'scheef', 'klein'], std: 'gewoon', groep: 'gezicht' },
    { pad: 'gezicht.lippen', los: 'lippen', waarden: ['dun', 'gewoon', 'vol'], std: 'gewoon', groep: 'gezicht' },
    { pad: 'gezicht.oren', los: 'oren', waarden: ['klein', 'gewoon', 'groot', 'afstaand'], std: 'gewoon', groep: 'gezicht' },
    { pad: 'gezicht.oogKleur', los: 'oogKleur', waarden: Object.keys(OOG), std: 'bruin', groep: 'oogKleur' },
    { pad: 'gezicht.uitstraling', los: 'uitstraling', waarden: ['rustig', 'vrolijk', 'koel', 'nors'], std: 'rustig', groep: 'uitstraling' },
    { pad: 'gezicht.lip', los: 'lip', waarden: Object.keys(LIP_NAAM), std: 'l0', groep: 'makeup' },
    { pad: 'gezicht.makeup.oogschaduw', los: 'oogschaduw', waarden: [null].concat(Object.keys(OOGSCHADUW)), std: null, groep: 'makeup' },
    { pad: 'gezicht.makeup.liner', los: 'liner', waarden: [null, 'dun', 'vleugel'], std: null, groep: 'makeup' },
    { pad: 'gezicht.makeup.wimpers', los: 'wimpers', waarden: ['natuurlijk', 'vol', 'lang'], std: fig('natuurlijk', 'vol', 'natuurlijk'), groep: 'makeup' },
    { pad: 'gezicht.makeup.blos', los: 'blos', waarden: ['uit', 'zacht', 'sterk'], std: fig('uit', 'zacht', 'uit'), groep: 'makeup' },
    { pad: 'haar.kapsel', los: 'kapsel', waarden: Object.keys(KAPSELS), std: fig('kort-klassiek', 'lang-los', 'halflang-los'), groep: 'kapsel',
      pakket: (w) => KAPSELS[w].pakket },
    { pad: 'haar.textuur', los: 'textuur', waarden: ALLE_TEXTUREN, std: 'steil', groep: 'kapsel' },
    { pad: 'haar.kleur', los: 'haarkleur', waarden: Object.keys(HAAR), std: 'donkerbruin', groep: 'haarkleur' },
    { pad: 'haar.verf', los: 'verf', waarden: [null].concat(Object.keys(VERF)), std: null, groep: 'haarkleur', pakket: (w) => (w === null ? 1 : 2) },
    { pad: 'haar.tint', los: 'tint', waarden: ['geen', 'uitgroei', 'punten', 'grijze-slapen'], std: 'geen', groep: 'haarkleur' },
    { pad: 'haar.baard', los: 'baard', waarden: BAARDEN, std: 'geen', groep: 'baard' },
    { pad: 'haar.baardKleur', los: 'baardKleur', waarden: ['haar'].concat(Object.keys(HAAR)), std: 'haar', groep: 'baard' },
    { pad: 'haar.bakkebaarden', los: 'bakkebaarden', waarden: [false, true], std: false, groep: 'baard' },
  ];
  const VELD_OP_PAD = {}, VELD_OP_LOS = {};
  for (const v of VELDEN) { VELD_OP_PAD[v.pad] = v; VELD_OP_LOS[v.los] = v; }

  // Groepen voor slotjes in de maker en in willekeurig. Elke groep houdt zijn velden samen geldig (kapsel en textuur samen).
  const GROEPEN = ['figuur', 'bouw', 'lengte', 'leeftijd', 'houding', 'huid', 'gezicht', 'oogKleur', 'uitstraling', 'makeup',
    'kapsel', 'haarkleur', 'baard', 'hoofdbedekking', 'kenmerken'];

  /* ---------------------------------------------------------------- hulp ---- */
  const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  const eigen = (o, k) => isObj(o) && Object.prototype.hasOwnProperty.call(o, k);
  function lees(o, pad) {
    let x = o;
    for (const k of pad.split('.')) { if (!eigen(x, k)) return { er: false }; x = x[k]; }
    return { er: true, w: x };
  }
  function zet(o, pad, w) {
    const d = pad.split('.'); let x = o;
    for (let i = 0; i < d.length - 1; i++) { if (!isObj(x[d[i]])) x[d[i]] = {}; x = x[d[i]]; }
    x[d[d.length - 1]] = w;
  }
  const geldigWaarde = (veld, w) => veld.waarden.some((x) => x === w) && (!veld.pakket || veld.pakket(w) <= PAKKET);
  const standaard = (veld, figuur) => (typeof veld.std === 'function' ? veld.std(figuur) : veld.std);
  function diepGelijk(a, b) {
    if (a === b) return true;
    if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => diepGelijk(x, b[i]));
    if (isObj(a)) {
      if (!isObj(b)) return false;
      const ka = Object.keys(a), kb = Object.keys(b);
      return ka.length === kb.length && ka.every((k) => eigen(b, k) && diepGelijk(a[k], b[k]));
    }
    return false;
  }
  const NAAM_RE = /^\p{L}[\p{L}\p{N} '\-]{2,15}$/u;

  /* ---------------------------------------------------------------- schoon en controle ---- */
  // Maakt van alles (ook rommel) een volledig en geldig persoon. `fouten` (optioneel) krijgt elke afwijking: {pad, reden}.
  function schoonMet(x, fouten) {
    const f = (pad, reden) => { if (fouten) fouten.push({ pad, reden }); };
    if (!isObj(x)) { f('', 'geen object'); x = {}; }
    const p = {};

    // v
    if (x.v !== MODEL_VERSIE) f('v', eigen(x, 'v') ? 'ongeldig' : 'ontbreekt');
    p.v = MODEL_VERSIE;

    // naam: straatnaam of null (nog niet gekozen); uniekheid en verboden woorden controleert de server.
    if (!eigen(x, 'naam')) { f('naam', 'ontbreekt'); p.naam = null; }
    else if (x.naam === null || (typeof x.naam === 'string' && NAAM_RE.test(x.naam))) p.naam = x.naam;
    else { f('naam', 'ongeldig'); p.naam = null; }

    // figuur eerst: de standaarden van andere velden hangen ervan af.
    const figVeld = VELD_OP_PAD['lijf.figuur'], figIn = lees(x, 'lijf.figuur');
    const figuur = figIn.er && geldigWaarde(figVeld, figIn.w) ? figIn.w : standaard(figVeld);

    // Gezicht: een geldig preset geeft de basis; losse onderdelen gaan erboven (een keuze in Details maakt het gezicht "eigen").
    const presetIn = lees(x, 'gezicht.preset');
    const presetBasis = presetIn.er && eigen(GEZICHTEN, presetIn.w) ? GEZICHTEN[presetIn.w] : null;

    for (const veld of VELDEN) {
      const r = lees(x, veld.pad);
      let w;
      if (r.er && geldigWaarde(veld, r.w)) w = r.w;
      else {
        f(veld.pad, r.er ? (veld.waarden.some((y) => y === r.w) ? 'niet in dit pakket' : 'ongeldig') : 'ontbreekt');
        const vk = veld.pad.slice(8);
        w = presetBasis && veld.pad.startsWith('gezicht.') && eigen(presetBasis, vk) ? presetBasis[vk] : standaard(veld, figuur);
      }
      zet(p, veld.pad, w);
    }

    // Kapsel en textuur horen samen: een textuur die het kapsel niet kent, wordt de eerste die past.
    const kap = KAPSELS[p.haar.kapsel];
    if (!kap.texturen.includes(p.haar.textuur)) {
      const r = lees(x, 'haar.textuur');
      if (r.er && geldigWaarde(VELD_OP_PAD['haar.textuur'], r.w)) f('haar.textuur', 'past niet bij het kapsel');
      p.haar.textuur = kap.texturen[0];
    }

    // Preset volgt uit de onderdelen: precies gelijk aan een kant-en-klaar gezicht = dat gezicht, anders 'eigen'.
    const preset = zoekPreset(p.gezicht);
    if (!presetIn.er) f('gezicht.preset', 'ontbreekt');
    else if (presetIn.w !== preset) f('gezicht.preset', presetIn.w === 'eigen' || eigen(GEZICHTEN, presetIn.w) ? 'past niet bij de onderdelen' : 'ongeldig');
    p.gezicht = Object.assign({ preset }, p.gezicht);

    // Hoofdbedekking: null of {soort, kleur}.
    const hb = lees(x, 'haar.hoofdbedekking');
    if (!hb.er) { f('haar.hoofdbedekking', 'ontbreekt'); p.haar.hoofdbedekking = null; }
    else if (hb.w === null) p.haar.hoofdbedekking = null;
    else if (isObj(hb.w) && HOOFDBEDEKKING.includes(hb.w.soort)) {
      let kleur = hb.w.kleur;
      if (!eigen(STOF, kleur)) { f('haar.hoofdbedekking.kleur', eigen(hb.w, 'kleur') ? 'ongeldig' : 'ontbreekt'); kleur = 'zwart'; }
      if (Object.keys(hb.w).some((k) => k !== 'soort' && k !== 'kleur')) f('haar.hoofdbedekking', 'onbekend veld');
      p.haar.hoofdbedekking = { soort: hb.w.soort, kleur };
    } else { f('haar.hoofdbedekking', 'ongeldig'); p.haar.hoofdbedekking = null; }

    // Kenmerken: lijst van hooguit 6, één per soort en plek, elk in zijn vaste vorm.
    p.kenmerken = schoonKenmerken(eigen(x, 'kenmerken') ? x.kenmerken : undefined, f);

    // Achtergrond: null tot na de eerste klus.
    if (!eigen(x, 'achtergrond')) { f('achtergrond', 'ontbreekt'); p.achtergrond = null; }
    else if (x.achtergrond === null || ACHTERGRONDEN.includes(x.achtergrond)) p.achtergrond = x.achtergrond;
    else { f('achtergrond', 'ongeldig'); p.achtergrond = null; }

    // Volgorde van de sleutels gelijk aan ontwerp 06 §1.1 (handig voor diff en opslag).
    return {
      v: p.v, naam: p.naam, lijf: p.lijf, huid: p.huid,
      gezicht: Object.assign({}, p.gezicht, { makeup: p.gezicht.makeup }),
      haar: p.haar, kenmerken: p.kenmerken, achtergrond: p.achtergrond,
    };
  }

  function zoekPreset(g) {
    for (const id of Object.keys(GEZICHTEN)) if (VORM_VELDEN.every((v) => GEZICHTEN[id][v] === g[v])) return id;
    return 'eigen';
  }

  function kenmerkSleutel(k) { return k.soort + ':' + (k.plek || ''); }
  function schoonKenmerk(k, f, pad) {
    if (!isObj(k) || !eigen(KENMERKEN, k.soort)) { f(pad, 'ongeldig'); return null; }
    const def = KENMERKEN[k.soort], uit = { soort: k.soort };
    for (const veld of Object.keys(def)) {
      let w = k[veld];
      if (eigen(KENMERK_ALIAS, veld) && eigen(KENMERK_ALIAS[veld], w)) { f(pad + '.' + veld, 'oude naam'); w = KENMERK_ALIAS[veld][w]; }
      if (def[veld].includes(w)) uit[veld] = w;
      else if (veld === 'plek') { f(pad + '.plek', eigen(k, 'plek') ? 'ongeldig' : 'ontbreekt'); return null; }   // zonder plek geen kenmerk
      else { f(pad + '.' + veld, eigen(k, veld) ? 'ongeldig' : 'ontbreekt'); uit[veld] = def[veld][0]; }
    }
    if (Object.keys(k).some((x) => x !== 'soort' && !eigen(def, x))) f(pad, 'onbekend veld');
    return uit;
  }
  function schoonKenmerken(lijst, f) {
    if (lijst === undefined) { f('kenmerken', 'ontbreekt'); return []; }
    if (!Array.isArray(lijst)) { f('kenmerken', 'ongeldig'); return []; }
    const uit = [], gezien = new Set();
    lijst.forEach((k, i) => {
      const s = schoonKenmerk(k, f, 'kenmerken.' + i);
      if (!s) return;
      const sl = kenmerkSleutel(s);
      if (gezien.has(sl)) { f('kenmerken.' + i, 'dubbel'); return; }
      if (uit.length >= KENMERK_MAX) { f('kenmerken.' + i, 'meer dan ' + KENMERK_MAX); return; }
      gezien.add(sl); uit.push(s);
    });
    return uit;
  }

  // Herstelt: altijd een geldig persoon.
  function schoon(x) { return schoonMet(x, null); }

  // Weigert: ok alleen als x al precies een volledig en geldig persoon is. `persoon` is de herstelde versie.
  function controle(x) {
    const fouten = [];
    const p = schoonMet(x, fouten);
    if (!fouten.length && !diepGelijk(p, x)) fouten.push({ pad: '', reden: 'onbekend veld of andere vorm' });
    return { ok: fouten.length === 0, fouten, persoon: p };
  }

  /* ---------------------------------------------------------------- losse keuzes ---- */
  // Van losse keuzes een geldig persoon: platte namen uit VELDEN (figuur, huid, kapsel, haarkleur, ...), plus `preset`,
  // `hoofdbedekking`, `kenmerken`, `naam`, `achtergrond`; geneste delen (lijf, gezicht, haar) mogen ook. Ontbrekend = standaard.
  function maak(keuzes) {
    const k = isObj(keuzes) ? keuzes : {};
    const x = { v: MODEL_VERSIE, naam: eigen(k, 'naam') ? k.naam : null, lijf: {}, gezicht: { makeup: {} }, haar: {},
      kenmerken: eigen(k, 'kenmerken') ? k.kenmerken : [], achtergrond: eigen(k, 'achtergrond') ? k.achtergrond : null };
    for (const deel of ['lijf', 'gezicht', 'haar']) {
      if (isObj(k[deel])) for (const s of Object.keys(k[deel])) {
        if (s === 'makeup' && deel === 'gezicht' && isObj(k[deel][s])) Object.assign(x.gezicht.makeup, k[deel][s]);
        else x[deel][s] = k[deel][s];
      }
    }
    if (eigen(k, 'huid')) x.huid = k.huid;
    for (const s of Object.keys(k)) if (eigen(VELD_OP_LOS, s)) zet(x, VELD_OP_LOS[s].pad, k[s]);
    if (eigen(k, 'preset')) x.gezicht.preset = k.preset;
    if (eigen(k, 'hoofdbedekking')) x.haar.hoofdbedekking = k.hoofdbedekking;
    // Gezicht zonder preset en zonder onderdelen: begin bij de standaard van de figuur.
    if (!eigen(x.gezicht, 'preset')) x.gezicht.preset = 'eigen';
    if (!eigen(x.haar, 'hoofdbedekking')) x.haar.hoofdbedekking = null;
    return schoon(x);
  }

  /* ---------------------------------------------------------------- sleutel ---- */
  // Stabiel en kort: per veld één teken (index in zijn vaste lijst, base 36), dan de kenmerken in vaste volgorde als drie
  // tekens elk. Naam en achtergrond veranderen het uiterlijk niet en zitten er niet in; het preset volgt uit de onderdelen.
  // Elk veld heeft een vaste breedte, dus twee verschillende uiterlijken geven nooit dezelfde sleutel.
  const B36 = (i) => i.toString(36);
  function persoonCode(p) {
    let s = '';
    for (const veld of VELDEN) s += B36(veld.waarden.indexOf(lees(p, veld.pad).w));
    const hb = p.haar.hoofdbedekking;
    s += hb ? B36(HOOFDBEDEKKING.indexOf(hb.soort) + 1) + B36(Object.keys(STOF).indexOf(hb.kleur)) : '00';
    const ks = p.kenmerken.map((k) => {
      const def = KENMERKEN[k.soort], velden = Object.keys(def);
      let c = B36(KENMERK_SOORTEN.indexOf(k.soort));
      c += velden[0] ? B36(def[velden[0]].indexOf(k[velden[0]])) : '0';
      c += velden[1] ? B36(def[velden[1]].indexOf(k[velden[1]])) : '0';
      return c;
    }).sort();
    return s + (ks.length ? '-' + ks.join('') : '');
  }
  // Korte hash (FNV-1a, 32 bit) voor delen die uit de catalogus komen (stukken); het persoonsdeel blijft leesbaar.
  function fnv(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36);
  }
  function canoniek(x) {
    if (Array.isArray(x)) return '[' + x.map(canoniek).join(',') + ']';
    if (isObj(x)) return '{' + Object.keys(x).sort().map((k) => JSON.stringify(k) + ':' + canoniek(x[k])).join(',') + '}';
    return JSON.stringify(x === undefined ? null : x);
  }
  // sleutel(persoon) of sleutel(spec). Een persoon wordt eerst schoongemaakt, dus rommel krijgt de sleutel van zijn herstelde vorm.
  function sleutel(x) {
    if (isObj(x) && x.soort === 'spec' && typeof x.sleutel === 'string') return x.sleutel;
    return 'p' + TEKENAAR_VERSIE + '.' + persoonCode(schoon(x));
  }

  /* ---------------------------------------------------------------- spec ---- */
  // Het tekenbestand: maten uit het skelet, kleuren opgelost uit de paletten. `aan` en `opties.toon` gaan pas iets doen als
  // de catalogus (M3-01) `Persoon.stukken = (persoon, aan, {situatie, toon}) => [...]` zet; tot dan is `stukken` leeg.
  function maten(lijf) {
    const fi = lijf.figuur, bi = ['smal', 'gemiddeld', 'stevig', 'breed'].indexOf(lijf.bouw);
    const s = SKELET.lengte[lijf.lengte] * SKELET.figuurLengte[fi] / SKELET.basisLengte;
    const nek = SKELET.punten.nekbasis;
    const punten = {};
    // Lengte schaalt alles onder de nek; hoofd en nek schuiven alleen mee (06 §1.4).
    for (const k of SKELET.volgorde) {
      const h = SKELET.punten[k];
      punten[k] = rond4(h <= nek ? h * s : h + nek * (s - 1));
    }
    const zone = {}, diepte = {};
    for (const z of SKELET.zoneVolgorde) {
      const m = SKELET.zones[z].m[bi], v = SKELET.zones[z].v[bi];
      zone[z] = rond4(fi === 'v' ? v : fi === 'n' ? (m + v) / 2 : m);
      diepte[z] = rond4(SKELET.diepte(zone[z]));
    }
    return { s: rond4(s), lengte: rond4(SKELET.lengte[lijf.lengte] * SKELET.figuurLengte[fi]), punten, zone, diepte,
      hoofdBreedte: SKELET.hoofdBreedte[fi] };
  }
  const rond4 = (x) => Math.round(x * 10000) / 10000;
  const kleurHaar = (id) => Object.assign({ id }, HAAR[id] || VERF[id]);

  function spec(persoon, aan, opties) {
    const o = isObj(opties) ? opties : {};
    const p = isObj(persoon) && persoon.v === MODEL_VERSIE && controle(persoon).ok ? persoon : maak(persoon);
    const situatie = SITUATIES.includes(o.situatie) ? o.situatie : null;
    const h = HUID[p.huid], g = p.gezicht, mk = g.makeup;
    const lip = g.lip === 'l0' ? h.lip : g.lip === 'l1' ? h.nude : LIP[g.lip];
    let hb = null;
    if (p.haar.hoofdbedekking) {
      // In de bajes blijft de hoofdbedekking en wordt hij effen grijs (06 §1.3).
      const kleur = situatie === 'bajes' ? 'grijs' : p.haar.hoofdbedekking.kleur;
      hb = { soort: p.haar.hoofdbedekking.soort, kleur: { id: kleur, c: STOF[kleur].c } };
    }
    const haarKleurId = p.haar.verf || p.haar.kleur;
    // leeftijdstrap (0..4) uit de opties, je eigen rang of de persoon; de oude tekenaar kent 0..3
    const trap = trapVoor(persoon, p, o);
    const pT = trap === p.lijf.leeftijd ? p : Object.assign({}, p, { lijf: Object.assign({}, p.lijf, { leeftijd: trap }) });
    const k = keuzes(p);
    const uit = {
      soort: 'spec', v: MODEL_VERSIE, versie: TEKENAAR_VERSIE, sleutel: '', persoon: sleutel(pT),
      leeftijd: trap,
      // voor de nieuwe tekenaar (OW.Man.teken): de keuzes van de speler in zijn eigen woorden
      man: { huid: k.huid, haar: { snit: k.snit, kleur: k.haarkleur }, baard: k.baard, leeftijd: trap,
        kenmerken: p.kenmerken.map((x) => Object.assign({}, x)) },
      lijf: Object.assign({}, p.lijf, { leeftijd: Math.min(3, trap) }),
      maten: maten(p.lijf),
      huid: Object.assign({}, h),
      gezicht: {
        preset: g.preset, vorm: g.vorm, kaak: g.kaak, kin: g.kin, jukbeen: g.jukbeen, ogenVorm: g.ogenVorm, ooglid: g.ooglid,
        oogAfstand: g.oogAfstand, wenkbrauw: g.wenkbrauw, brauwDikte: g.brauwDikte, neus: g.neus, mond: g.mond, lippen: g.lippen,
        oren: g.oren, uitstraling: g.uitstraling,
        oog: { id: g.oogKleur, c: OOG[g.oogKleur] },
        lip: { id: g.lip, c: lip },
        makeup: {
          oogschaduw: mk.oogschaduw ? { id: mk.oogschaduw, c: OOGSCHADUW[mk.oogschaduw] } : null,
          liner: mk.liner, wimpers: mk.wimpers, blos: mk.blos,
        },
      },
      haar: {
        kapsel: p.haar.kapsel, textuur: p.haar.textuur, lengte: KAPSELS[p.haar.kapsel].lengte,
        hoedprofiel: KAPSELS[p.haar.kapsel].hoedprofiel,
        kleur: kleurHaar(haarKleurId), natuur: kleurHaar(p.haar.kleur), tint: p.haar.tint,
        baard: p.haar.baard, baardKleur: kleurHaar(p.haar.baardKleur === 'haar' ? p.haar.kleur : p.haar.baardKleur),
        bakkebaarden: p.haar.bakkebaarden, hoofdbedekking: hb,
      },
      kenmerken: p.kenmerken.map((k) => (k.metaal ? Object.assign({}, k, { metaal: { id: k.metaal, c: METAAL[k.metaal] } }) : Object.assign({}, k))),
      situatie,
      stukken: [],
    };
    if (typeof api.stukken === 'function') {
      const st = api.stukken(p, isObj(aan) ? aan : {}, { situatie, toon: isObj(o.toon) ? o.toon : {} });
      if (Array.isArray(st)) uit.stukken = st;
    }
    uit.sleutel = uit.persoon + (situatie ? '.' + situatie : '') + (uit.stukken.length ? '.' + fnv(canoniek(uit.stukken)) : '') + '.t' + trap;
    return uit;
  }

  /* ---------------------------------------------------------------- voorbeelden ---- */
  // "Wie ben jij?" (ontwerp 06 §5.1). Figuur en bouw samen zijn bij alle acht verschillend; huid en kapsel ook.
  const NPC_BASIS = [   // vertrekpunten voor willekeurig (anderen in minigames); de speler heeft VOORBEELDEN
    { figuur: 'm', bouw: 'gemiddeld', lengte: 2, leeftijd: 0, huid: 'h05', kapsel: 'fade', textuur: 'kroes', haarkleur: 'zwart',
      baard: 'stoppels-licht', preset: 'g01', uitstraling: 'rustig', oogKleur: 'donker' },
    { figuur: 'v', bouw: 'gemiddeld', lengte: 2, leeftijd: 1, huid: 'h08', kapsel: 'box-braids', textuur: 'kroes', haarkleur: 'zwart',
      preset: 'g02', uitstraling: 'vrolijk', oogKleur: 'bruin', lip: 'l3' },
    { figuur: 'm', bouw: 'stevig', lengte: 3, leeftijd: 2, huid: 'h02', kapsel: 'zijscheiding', textuur: 'steil', haarkleur: 'donkerblond',
      baard: 'kortebaard', preset: 'g03', uitstraling: 'koel', oogKleur: 'blauw', kenmerken: [{ soort: 'sproeten', mate: 'licht' }] },
    { figuur: 'v', bouw: 'smal', lengte: 1, leeftijd: 0, huid: 'h06', kapsel: 'knot', textuur: 'golvend', haarkleur: 'donkerbruin',
      hoofdbedekking: { soort: 'bandana', kleur: 'bordeaux' }, preset: 'g04', uitstraling: 'rustig', oogKleur: 'hazel' },
    { figuur: 'm', bouw: 'breed', lengte: 4, leeftijd: 1, huid: 'h11', kapsel: 'kaal', textuur: 'kroes', haarkleur: 'zwart',
      baard: 'kaakbaard', preset: 'g05', uitstraling: 'nors', oogKleur: 'donker' },
    { figuur: 'n', bouw: 'gemiddeld', lengte: 2, leeftijd: 0, huid: 'h07', kapsel: 'halflang-los', textuur: 'krullend', haarkleur: 'kastanje',
      preset: 'g06', uitstraling: 'rustig', oogKleur: 'amber', wimpers: 'natuurlijk', blos: 'uit' },
    { figuur: 'v', bouw: 'stevig', lengte: 1, leeftijd: 3, huid: 'h04', kapsel: 'bob', textuur: 'steil', haarkleur: 'grijs',
      preset: 'g07', uitstraling: 'rustig', oogKleur: 'groen', lip: 'l4' },
    { figuur: 'm', bouw: 'smal', lengte: 3, leeftijd: 0, huid: 'h09', kapsel: 'locs', textuur: 'kroes', haarkleur: 'zwart',
      baard: 'snor', preset: 'g08', uitstraling: 'vrolijk', oogKleur: 'bruin' },
  ];
  // Kleur van het start-T-shirt per voorbeeld (elk een eigen kleur; de kast zelf is van M3).
  const START_KLEUR = ['rood', 'mosterd', 'marine', 'oudroze', 'antraciet', 'flessengroen', 'kameel', 'lichtblauw'];

  /* ---------------------------------------------------------------- willekeurig ---- */
  // Vaste toevalsstroom (mulberry32) uit een getal of tekst. Zelfde zaad = zelfde persoon, in Node en in elke browser.
  function zaadGetal(z) {
    if (typeof z === 'number' && Number.isFinite(z)) return (Math.floor(z) ^ 0x9e3779b9) >>> 0;
    const s = String(z); let h = 1779033703 ^ s.length;
    for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    return h >>> 0;
  }
  function stroom(zaad) {
    let a = zaadGetal(zaad);
    const r = () => { a = a + 0x6d2b79f5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    r.kies = (lijst) => lijst[Math.floor(r() * lijst.length)];
    r.gewogen = (paren) => {            // [[waarde, gewicht], ...]
      let som = 0; for (const [, g] of paren) som += g;
      let x = r() * som;
      for (const [w, g] of paren) { if ((x -= g) < 0) return w; }
      return paren[paren.length - 1][0];
    };
    return r;
  }
  // Rollen voor anderen in minigames en stad (ontwerp 06 §2.3); alleen de verdeling van lijf en leeftijd verschilt.
  const ROLLEN = ['speler', 'agent', 'bewaker', 'lijfwacht', 'doelwit', 'bestuurder', 'winkelier', 'gesprekspartner', 'omstander'];

  function huidIndex(id) { return Number(id.slice(1)); }
  function trekGroep(r, groep, p, rol) {
    const f = p.lijf.figuur, li = p.lijf.leeftijd;
    switch (groep) {
      case 'figuur': p.lijf.figuur = r.gewogen([['m', 45], ['v', 45], ['n', 10]]); break;
      case 'bouw': p.lijf.bouw = r.gewogen(rol === 'lijfwacht' || rol === 'bewaker'
        ? [['gemiddeld', 20], ['stevig', 45], ['breed', 35]]
        : [['smal', 25], ['gemiddeld', 40], ['stevig', 25], ['breed', 10]]); break;
      case 'lengte': p.lijf.lengte = r.gewogen([[0, 10], [1, 25], [2, 30], [3, 25], [4, 10]]); break;
      case 'leeftijd': p.lijf.leeftijd = r.gewogen(rol === 'agent' || rol === 'lijfwacht'
        ? [[0, 30], [1, 40], [2, 25], [3, 5]] : [[0, 30], [1, 30], [2, 25], [3, 15]]); break;
      case 'houding': p.lijf.houding = r.gewogen([['los', 80], ['breed', 15], ['recht', 5]]); break;
      case 'huid': p.huid = r.kies(Object.keys(HUID)); break;
      case 'gezicht': {
        const basis = r() < 0.7 ? GEZICHTEN[r.kies(Object.keys(GEZICHTEN))] : null;
        for (const v of VORM_VELDEN) {
          const veld = VELD_OP_PAD['gezicht.' + v];
          p.gezicht[v] = basis ? basis[v] : (r() < 0.5 ? standaard(veld, f) : r.kies(veld.waarden));
        }
        break;
      }
      case 'oogKleur': {
        const licht = huidIndex(p.huid) <= 5;
        p.gezicht.oogKleur = r.gewogen([['bruin', 30], ['donker', licht ? 8 : 40], ['hazel', 12], ['groen', licht ? 12 : 2],
          ['blauw', licht ? 14 : 1], ['lichtblauw', licht ? 6 : 1], ['grijs', licht ? 6 : 1], ['amber', 4]]);
        break;
      }
      case 'uitstraling': p.gezicht.uitstraling = r.gewogen([['rustig', 40], ['vrolijk', 25], ['koel', 20], ['nors', 15]]); break;
      case 'makeup': {
        const m = p.gezicht.makeup, opgemaakt = f === 'v' ? r() < 0.55 : f === 'n' ? r() < 0.2 : r() < 0.04;
        m.wimpers = standaard(VELD_OP_PAD['gezicht.makeup.wimpers'], f);
        m.blos = standaard(VELD_OP_PAD['gezicht.makeup.blos'], f);
        m.oogschaduw = opgemaakt && r() < 0.6 ? r.kies(Object.keys(OOGSCHADUW)) : null;
        m.liner = opgemaakt && r() < 0.5 ? r.kies(['dun', 'vleugel']) : null;
        p.gezicht.lip = opgemaakt && r() < 0.7 ? r.kies(Object.keys(LIP_NAAM).slice(1)) : 'l0';
        break;
      }
      case 'kapsel': {
        const kandidaten = Object.keys(KAPSELS).filter((k) => KAPSELS[k].pakket <= PAKKET);
        const kap = r.gewogen(kandidaten.map((k) => [k, KAPSELS[k].voor.includes(f) ? 3 : 0.3]));
        p.haar.kapsel = kap;
        p.haar.textuur = r.kies(KAPSELS[kap].texturen);
        break;
      }
      case 'haarkleur': {
        const donker = huidIndex(p.huid) >= 7, oud = li >= 2;
        const paren = [['zwart', donker ? 50 : 14], ['donkerbruin', donker ? 30 : 22], ['bruin', 18], ['kastanje', 8],
          ['lichtbruin', donker ? 1 : 9], ['donkerblond', donker ? 1 : 9], ['blond', donker ? 1 : 7], ['platina', donker ? 0.5 : 2],
          ['rood', donker ? 0.5 : 3], ['koper', donker ? 0.5 : 3]];
        if (oud) paren.push(['grijs', li === 3 ? 40 : 10], ['wit', li === 3 ? 12 : 2]);   // geen grijs onder de veertig
        p.haar.kleur = r.gewogen(paren);
        p.haar.verf = null;
        p.haar.tint = li === 3 && p.haar.kleur !== 'grijs' && p.haar.kleur !== 'wit' ? 'grijze-slapen'
          : r.gewogen([['geen', 90], ['uitgroei', 4], ['punten', 4], ['grijze-slapen', oud ? 6 : 0]]);
        break;
      }
      case 'baard': {
        const kans = f === 'm' ? 0.5 : f === 'n' ? 0.12 : 0;
        p.haar.baard = r() < kans ? r.kies(BAARDEN.slice(1)) : 'geen';
        p.haar.baardKleur = r() < 0.9 ? 'haar' : r.kies(Object.keys(HAAR));
        p.haar.bakkebaarden = f !== 'v' && r() < 0.1;
        break;
      }
      case 'hoofdbedekking': {
        const kans = f === 'v' ? 0.07 : f === 'n' ? 0.03 : 0.02;
        if (r() < kans) {
          const soorten = f === 'm' ? ['beanie', 'bandana', 'durag', 'hoofdband'] : HOOFDBEDEKKING;
          p.haar.hoofdbedekking = { soort: r.kies(soorten), kleur: r.kies(Object.keys(STOF)) };
        } else p.haar.hoofdbedekking = null;
        break;
      }
      case 'kenmerken': {
        const n = r.gewogen([[0, 55], [1, 28], [2, 12], [3, 5]]), lijst = [], gezien = new Set();
        for (let i = 0; i < n * 3 && lijst.length < n; i++) {
          const soort = r.kies(KENMERK_SOORTEN), def = KENMERKEN[soort], k = { soort };
          for (const veld of Object.keys(def)) k[veld] = r.kies(def[veld]);
          const sl = kenmerkSleutel(k);
          if (!gezien.has(sl)) { gezien.add(sl); lijst.push(k); }
        }
        p.kenmerken = lijst;
        break;
      }
      default: break;
    }
  }
  // willekeurig(zaad, {rol, basis, slotjes}). Begint bij `basis` (of een voorbeeld uit het zaad) en trekt alle open groepen
  // opnieuw; groepen met een slotje houden de waarde van de basis. `slotjes`: lijst met groepnamen of {groep: true}.
  function willekeurig(zaad, opties) {
    const o = isObj(opties) ? opties : {};
    const r = stroom(zaad);
    const rol = ROLLEN.includes(o.rol) ? o.rol : 'speler';
    const startIndex = Math.floor(r() * NPC_BASIS.length);
    const basis = o.basis !== undefined ? schoon(o.basis) : maak(NPC_BASIS[startIndex]);
    const slot = new Set(Array.isArray(o.slotjes) ? o.slotjes : isObj(o.slotjes) ? Object.keys(o.slotjes).filter((k) => o.slotjes[k]) : []);
    const p = JSON.parse(JSON.stringify(basis));
    // Volgorde zo dat afhankelijke groepen (haarkleur na leeftijd en huid, baard na figuur) de getrokken waarden zien.
    for (const groep of GROEPEN) {
      if (slot.has(groep)) continue;
      trekGroep(r, groep, p, rol);
    }
    p.naam = basis.naam;
    p.achtergrond = basis.achtergrond;
    return schoon(p);
  }
  // Groepen die geen veld in VELDEN hebben, staan hier met hun paden (voor slotjes en tests).
  function groepPaden(groep) {
    const paden = VELDEN.filter((v) => v.groep === groep).map((v) => v.pad);
    if (groep === 'hoofdbedekking') paden.push('haar.hoofdbedekking');
    if (groep === 'kenmerken') paden.push('kenmerken');
    if (groep === 'gezicht') paden.push('gezicht.preset');
    return paden;
  }

  /* ---------------------------------------------------------------- overige ---- */
  // Kapsels voor de maker: die van je figuur eerst, dan de rest; alleen wat in het huidige pakket zit.
  function kapselVolgorde(figuur) {
    const ids = Object.keys(KAPSELS).filter((k) => KAPSELS[k].pakket <= PAKKET);
    return ids.filter((k) => KAPSELS[k].voor.includes(figuur)).concat(ids.filter((k) => !KAPSELS[k].voor.includes(figuur)));
  }
  // Alle kleuren die een spec kan bevatten (voor de kleurcontrole en de pixeltest).
  function paletKleuren() {
    const s = new Set();
    for (const h of Object.values(HUID)) for (const k of ['b', 's', 'd', 'h', 'gl', 'blos', 'lip', 'l', 'nude']) s.add(h[k]);
    for (const t of [HAAR, VERF]) for (const h of Object.values(t)) for (const c of Object.values(h)) s.add(c);
    for (const t of [OOG, LIP, OOGSCHADUW, METAAL, VAST]) for (const c of Object.values(t)) s.add(c);
    for (const st of Object.values(STOF)) s.add(st.c);
    return s;
  }

  /* ---------------------------------------------------------------- één model: de man ---- */
  // Besluit eigenaar 18 december. Woorden gelijk aan de tekenaar (public/klik/src/persoon/man/man-kern.js, afspraak PC1/PC4 in
  // docs/revamp/bouw/overleg/personage.md). Volgorde = volgorde in de maker; de eerste van elke lijst is niet de standaard.
  const KEUZE = {
    huid: ['h02', 'h04', 'h05', 'h07', 'h09', 'h11'],
    snit: ['opgeschoren', 'millimeter', 'fadelijn', 'achterover', 'scheiding', 'knot', 'kaal', 'krul'],
    haarkleur: ['zwart', 'donkerbruin', 'bruin', 'blond'],
    baard: ['glad', 'stoppels', 'snor', 'ring', 'kort', 'vol'],
    litteken: ['geen', 'wenkbrauw', 'wang', 'lip', 'kin'],
    tattoo: ['geen', 'nek', 'hand-r', 'onderarm-l', 'borst'],
    motief: KENMERKEN.tattoo.motief,
  };
  const KEUZE_STD = { huid: 'h05', snit: 'opgeschoren', haarkleur: 'donkerbruin', baard: 'stoppels', litteken: 'geen', tattoo: 'geen',
    motief: 'zwaluw' };
  // De keuzes in model v2 (zodat de oude tekenaar, de catalogus en oude standen blijven werken) en terug.
  const SNIT_KAPSEL = { opgeschoren: 'fade', millimeter: 'millimeter', achterover: 'kort-klassiek', scheiding: 'zijscheiding', kaal: 'kaal',
    krul: 'krullen-kort', fadelijn: 'undercut', knot: 'knot' };   // 18 dec avond: fadelijn en knot (PC1)
  const KAPSEL_SNIT = {};
  for (const k of Object.keys(SNIT_KAPSEL)) KAPSEL_SNIT[SNIT_KAPSEL[k]] = k;
  const BAARD_V2 = { glad: 'geen', stoppels: 'stoppels-zwaar', snor: 'snor', kort: 'kortebaard', ring: 'sik', vol: 'volle-baard' };
  const BAARD_UIT_V2 = { geen: 'glad', 'stoppels-licht': 'stoppels', 'stoppels-zwaar': 'stoppels', snor: 'snor', potloodsnor: 'snor',
    kortebaard: 'kort', kaakbaard: 'kort', 'volle-baard': 'vol', sik: 'ring', kinbaardje: 'ring', hoefijzer: 'snor' };
  // Wat vastligt: één lijf, één gezicht (hoekig, brede kaak, zware wenkbrauwen), staat breed. Geen make-up of hoofddoek.
  const MAN_VAST = { figuur: 'm', bouw: 'stevig', lengte: 2, houding: 'breed', preset: 'g03', oogKleur: 'bruin', uitstraling: 'koel',
    lip: 'l0', oogschaduw: null, liner: null, wimpers: 'natuurlijk', blos: 'uit', verf: null, tint: 'geen', baardKleur: 'haar',
    bakkebaarden: false, hoofdbedekking: null };

  // Leeftijdstrap uit de rang (PC1, gedeeld/persoon/leeftijd.js). Zonder dat bestand: dezelfde regel (vier rangen per trap).
  const LT = (typeof module === 'object' && module && module.exports && typeof require === 'function') ? require('./leeftijd.js')
    : (wortel && wortel.OW && wortel.OW.PersoonLeeftijd) || null;
  const TRAPPEN = 5;
  const trapVanRang = (rang) => {
    const L = LT || (wortel && wortel.OW && wortel.OW.PersoonLeeftijd);
    if (L) return L.trapVanRang(rang);
    return Math.max(0, Math.min(TRAPPEN - 1, Math.floor(Math.max(0, Math.min(19, Math.floor(Number(rang) || 0))) / 4)));
  };
  const trapGeldig = (t) => Number.isInteger(t) && t >= 0 && t < TRAPPEN;

  // De keuzes van iemand: uit een persoon (v2, ook oud), uit losse keuzes ({huid, snit, haarkleur, baard, litteken, tattoo,
  // motief}) of uit het formaat van de tekenaar ({haar: {snit, kleur}, baard}). Wat niet past, wordt de standaard.
  function keuzes(x) {
    const b = isObj(x) ? x : {}, haar = isObj(b.haar) ? b.haar : {};
    const kies = (lijst, ...kand) => { for (const c of kand) if (typeof c === 'string' && lijst.includes(c)) return c; return undefined; };
    const km = Array.isArray(b.kenmerken) ? b.kenmerken : [];
    const lit = km.find((k) => isObj(k) && k.soort === 'litteken' && KEUZE.litteken.includes(k.plek));
    const tat = km.find((k) => isObj(k) && k.soort === 'tattoo' && KEUZE.tattoo.includes(k.plek));
    return {
      huid: kies(KEUZE.huid, b.huid) || KEUZE_STD.huid,
      snit: kies(KEUZE.snit, b.snit, haar.snit, KAPSEL_SNIT[haar.kapsel]) || KEUZE_STD.snit,
      haarkleur: kies(KEUZE.haarkleur, b.haarkleur, haar.kleur) || KEUZE_STD.haarkleur,
      baard: kies(KEUZE.baard, b.baard, haar.baard, BAARD_UIT_V2[haar.baard]) || KEUZE_STD.baard,
      litteken: kies(KEUZE.litteken, b.litteken) || (lit ? lit.plek : KEUZE_STD.litteken),
      tattoo: kies(KEUZE.tattoo, b.tattoo) || (tat ? tat.plek : KEUZE_STD.tattoo),
      motief: kies(KEUZE.motief, b.motief, tat && tat.motief) || KEUZE_STD.motief,
    };
  }
  // De man als volledig persoon (model v2). Naam, achtergrond en de leeftijdstrap (lijf.leeftijd) komen mee als ze geldig zijn.
  function man(x) {
    const b = isObj(x) ? x : {}, k = keuzes(b);
    const lft = isObj(b.lijf) && trapGeldig(b.lijf.leeftijd) ? b.lijf.leeftijd : (trapGeldig(b.leeftijd) ? b.leeftijd : 0);
    const kenmerken = [];
    if (k.litteken !== 'geen') kenmerken.push({ soort: 'litteken', plek: k.litteken });
    if (k.tattoo !== 'geen') kenmerken.push({ soort: 'tattoo', plek: k.tattoo, motief: k.motief });
    return maak(Object.assign({}, MAN_VAST, {
      naam: eigen(b, 'naam') ? b.naam : null, achtergrond: eigen(b, 'achtergrond') ? b.achtergrond : null,
      leeftijd: lft, huid: k.huid, kapsel: SNIT_KAPSEL[k.snit], textuur: k.snit === 'krul' ? 'krullend' : 'steil',
      haarkleur: k.haarkleur, baard: BAARD_V2[k.baard], kenmerken,
    }));
  }
  // Is dit al precies de man (en niets anders)?
  function isMan(x) { return isObj(x) && controle(x).ok && diepGelijk(man(x), x); }
  // Voor de server: elk object wordt de man (nooit een weigering om een oude of onbekende waarde). ok = false alleen zonder object.
  function controleMan(x) {
    if (!isObj(x)) return { ok: false, fouten: [{ pad: '', reden: 'geen object' }], persoon: man({}) };
    return { ok: true, fouten: [], persoon: man(x) };
  }
  // Een kopie met de leeftijdstrap van deze rang (de server doet dit voor anderen: ranglijst, profiel, familie).
  function metLeeftijd(x, rang) {
    const p = schoon(x);
    p.lijf = Object.assign({}, p.lijf, { leeftijd: trapVanRang(rang) });
    return p;
  }

  // In de browser: is dit jouw eigen personage (S.profiel.char), dan telt je rang van nu (T.tegoed). Zo krijgt elke plek die
  // jou tekent (bovenbalk, Start, Jij, minigames, Uitrusting) de goede leeftijd zonder dat hij de rang hoeft mee te geven.
  let eigenCache = { ch: null, sl: null };
  function eigenTrap(x, sl) {
    const W = wortel;
    if (!W || !W.S || !W.S.profiel) return null;
    const ch = W.S.profiel.char;
    if (!isObj(ch) || !Object.keys(ch).length) return null;
    if (x !== ch) {
      if (eigenCache.ch !== ch) eigenCache = { ch, sl: sleutel(ch) };
      if (eigenCache.sl !== sl) return null;
    }
    const t = W.T && W.T.tegoed;
    if (!t) return null;
    if (Number.isInteger(+t.rang) && t.rang !== null && t.rang !== '') return trapVanRang(+t.rang);
    const R = W.OW && W.OW.regels && W.OW.regels.rangen;
    return R ? trapVanRang(R.stand(+t.xp || 0).rang) : null;
  }
  function trapVoor(x, p, o) {
    if (o.leeftijd != null && Number.isFinite(+o.leeftijd)) return Math.max(0, Math.min(TRAPPEN - 1, Math.round(+o.leeftijd)));
    if (o.rang != null && Number.isFinite(+o.rang)) return trapVanRang(+o.rang);
    const e = eigenTrap(x, sleutel(p));
    return e == null ? p.lijf.leeftijd : e;
  }
  // Dezelfde keuzes van een ander (zelfde lijst als jij), vast per zaad: voor rivalen en spelers zonder eigen beeld.
  function willekeurigMan(zaad) {
    const r = stroom(zaad);
    const k = { huid: r.kies(KEUZE.huid), snit: r.kies(KEUZE.snit), haarkleur: r.kies(KEUZE.haarkleur), baard: r.kies(KEUZE.baard),
      litteken: r() < 0.25 ? r.kies(KEUZE.litteken.slice(1)) : 'geen', tattoo: r() < 0.2 ? r.kies(KEUZE.tattoo.slice(1)) : 'geen',
      motief: r.kies(KEUZE.motief) };
    return man(k);
  }
  // Een wijziging op een bestaand persoon: x is een heel persoon (met v) of alleen de keuzes die anders worden ({snit: 'kaal'}).
  // Wat x niet noemt, blijft van `basis`; naam, achtergrond en leeftijd komen van `basis`.
  function manMet(basis, x) {
    const b = isObj(basis) ? basis : {};
    const k = keuzes(b);
    if (isObj(x) && eigen(x, 'v')) Object.assign(k, keuzes(x));
    else if (isObj(x)) for (const n of Object.keys(KEUZE)) if (eigen(x, n) && KEUZE[n].includes(x[n])) k[n] = x[n];
    const lft = isObj(b.lijf) && trapGeldig(b.lijf.leeftijd) ? b.lijf.leeftijd : 0;
    return man(Object.assign(k, { naam: eigen(b, 'naam') ? b.naam : null, achtergrond: eigen(b, 'achtergrond') ? b.achtergrond : null,
      leeftijd: lft }));
  }
  // Zelfde uiterlijk als je alleen kijkt naar wat de speler kiest (de leeftijd telt niet: die volgt de rang).
  function zelfdeKeuzes(a, b) { return JSON.stringify(keuzes(a)) === JSON.stringify(keuzes(b)); }
  // De speler op Start en in de eerste klus: acht mannen om uit te kiezen of mee te beginnen (de eerste is de standaard bij
  // "Wie ben jij?"). Allemaal dezelfde man, met een andere huid, snit, haar en baard.
  const VOORBEELD_KEUZES = [
    { huid: 'h05', snit: 'opgeschoren', haarkleur: 'zwart', baard: 'stoppels' },
    { huid: 'h09', snit: 'millimeter', haarkleur: 'zwart', baard: 'kort' },
    { huid: 'h02', snit: 'scheiding', haarkleur: 'bruin', baard: 'glad' },
    { huid: 'h07', snit: 'kaal', haarkleur: 'zwart', baard: 'kort', litteken: 'wenkbrauw' },
    { huid: 'h04', snit: 'achterover', haarkleur: 'donkerbruin', baard: 'snor' },
    { huid: 'h11', snit: 'krul', haarkleur: 'zwart', baard: 'stoppels' },
    { huid: 'h02', snit: 'opgeschoren', haarkleur: 'blond', baard: 'stoppels', tattoo: 'nek', motief: 'zwaluw' },
    { huid: 'h05', snit: 'achterover', haarkleur: 'zwart', baard: 'glad', litteken: 'wang' },
  ];

  const api = {
    MODEL_VERSIE, TEKENAAR_VERSIE, PAKKET,
    SKELET,
    HUID, HAAR, VERF, OOG, LIP, LIP_NAAM, OOGSCHADUW, METAAL, STOF, STOF_FAMILIES, VAST,
    KAPSELS, TEXTUREN: ALLE_TEXTUREN, BAARDEN, HOOFDBEDEKKING, SITUATIES, KENMERKEN, KENMERK_MAX, ACHTERGRONDEN,
    GEZICHTEN, VORM_VELDEN, VELDEN, GROEPEN, ROLLEN,
    VOORBEELDEN: VOORBEELD_KEUZES.map(man), VOORBEELDEN_OUD: NPC_BASIS.map(maak), START_KLEUR, KEUZE, KEUZE_STD, SNIT_KAPSEL, BAARD_V2, TRAPPEN,
    maak, schoon, controle, spec, sleutel, willekeurig, groepPaden, kapselVolgorde, paletKleuren, stroom,
    man, keuzes, isMan, controleMan, metLeeftijd, trapVanRang, willekeurigMan, zelfdeKeuzes, manMet,
    stukken: null,          // gezet door de catalogus (M3-01)
  };
  // Vaste tabellen bevriezen zodat geen tekenaar ze per ongeluk wijzigt.
  const vries = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) vries(o[k]); } return o; };
  for (const k of Object.keys(api)) if (k === k.toUpperCase() || k === 'VOORBEELDEN' || k === 'VOORBEELDEN_OUD') vries(api[k]);

  if (typeof module === 'object' && module && module.exports) module.exports = api;
  else if (wortel) (wortel.OW = wortel.OW || {}).Persoon = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
