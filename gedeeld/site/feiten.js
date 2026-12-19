'use strict';
// Feiten voor de siteteksten: elke {plaatshouder} in gedeeld/site/teksten/ en hulp-data.js komt hier vandaan (ontwerp 08
// §4, BOUWPLAN M5-01). Een getal of naam staat nooit los in een tekst; het komt uit de regels van het spel
// (gedeeld/regels/, gedeeld/mg/, gedeeld/tijd.js) of, zolang de code er nog niet is, uit docs/revamp/FEITEN.md met de
// paragraaf erbij. Wie een getal verandert, verandert het daar; de site rekent het bij het opstarten opnieuw uit.
//
// Drie soorten plaatshouders:
//   feit   vaste waarde voor de hele site, hier uitgerekend (DEF hieronder). status: 'code' (uit gedeeld/), 'feiten'
//          (uit FEITEN.md, code volgt), 'voorstel' (voorstel aan de opdrachtgever, zoals de prijzen) of 'open'.
//   open   nog niet bekend: gegevens van de eigenaar, een tekst van de jurist of een besluit van ontwerp 01. Geen waarde.
//          vul() laat een tekst met een open punt weg (of faalt als opt.open = 'fout'; zo doet de server het in productie).
//   vrij   per pagina of per verzoek ingevuld door wie de tekst gebruikt (een naam, een datum, een bedrag). Staan in VRIJ.
// Een plaatshouder die in geen van de drie staat, is een fout (test en site-check).
//
//   feiten()                 → { sleutel: 'tekst' } van alle feiten met een waarde
//   vul(tekst, waarden, opt) → ingevulde tekst; null als er een open punt in staat (opt.open = 'fout' gooit dan)
//   plaatshouders(tekst)     → ['sleutel', …]
//   soortVan(sleutel)        → 'feit' | 'open' | 'vrij' | null
//
// Draait in Node. Geen DOM.

const R = require('../teksten/regels.js');
const LID = require('../regels/lid.js');
const RANG = require('../regels/rangen.js');
const EENHEDEN = require('../regels/eenheden.js');
const MISDADEN = require('../regels/misdaden.js');
const TIJDEN = require('../regels/tijden.js');
const VAARDIGHEID = require('../regels/vaardigheid.js');
const TIJD = require('../tijd.js');
const MG = require('../mg/tabel.js');
const FAM = require('../data/families.js');

const euro = cent => R.bedrag(cent / 100);
const rangNaam = nr => RANG.RANGEN[nr].naam;
const uren = n => `${n} uur`;
const minuten = n => `${n} ${n === 1 ? 'minuut' : 'minuten'}`;
const pct = x => Math.round(x * 100) + '%';
const maal = x => '×' + String(x).replace('.', ',');
const ofNee = n => (n ? String(n) : 'nee');
const dagen = n => `${n} ${n === 1 ? 'dag' : 'dagen'}`;

// Vervoer per lidmaatschap (FEITEN §3.2, rij Vervoer): de site telt de soorten.
const VERVOER = {
  vip: ['fiets', 'scooter', 'eigen auto’s', 'sloep', 'trein', 'pont', 'watertaxi', 'taxi'],
  hrErbij: ['speedboot', 'jacht', 'sportauto’s', 'motor', 'helikopter']
};

// Wat FEITEN.md vastlegt en (nog) niet in gedeeld/ staat. Zodra de code er is, verhuist het feit naar DEF met bron 'code'.
const UIT_FEITEN = {
  aantal_families: [12, '§7.6 en §9'],
  families_per_stadsdeel: [4, '§7.6'],
  famrang_eerste: ['Aspirant', '§7.6'],
  famrang_laatste: ['Baas', '§7.6'],
  aantal_casinospellen: [11, '§6 en §9 (straks gedeeld/casino/casino-data.js)'],
  aantal_woningen: [8, '§9'],
  woning_laatste: ['Landgoed', '§7.4'],
  max_zaken: [9, '§4 en §9'],
  max_panden: [5, '§4 en §9'],
  aantal_kleding: [172, '§9 (gedeeld/persoon/catalogus.js LANCERING; garderobe van één man, 18 dec)'],
  aantal_stijlen: [10, '§8'],
  aantal_dagdoelen: [3, '§9'],
  stad_wijken: [14, '§3.2 en §7.2'],
  verhaal_hoofdstukken: [15, '§9'],
  leeftijd_min: [16, '§4'],
  leeftijd_casino: [18, '§4'],
  leeftijd_betalen: [18, '§4'],
  naam_min: [3, '§4'],
  naam_max: [20, '§4'],
  ww_min: [10, '§4'],
  ww_max: [64, '§4'],
  rem_tijd: ['15 minuten', '§4 (inloggen mislukt: 5 per 15 min)'],
  bedenktijd_dagen: [14, '§3.3'],
  coulance_dagen: [7, '§3.3 (D30)'],
  // FEITEN §7.1 en §7.3: de verzonnen namen van de stadsdelen en hun bakens
  stadsdeel_ams: ['Grachtenring', '§7.1'],
  stadsdeel_utr: ['Werfstad', '§7.1'],
  stadsdeel_rdam: ['Maasoever', '§7.1'],
  baken_utr: ['De Wachter', '§7.3 en §7.7']
};

// Voorstellen die in een ontwerp staan maar nog door de eigenaar bevestigd moeten worden (status 'voorstel').
const VOORSTEL = {
  reactietijd: ['twee werkdagen', 'ontwerp 08 §10, eigenaar'],
  verwijder_dagen: [14, 'advies 08-website/05, ontwerp 08 §4'],
  fiscaal_jaren: [7, 'ontwerp 08 §4, eigenaar en boekhouder'],
  verhaal_duur: ['2 tot 3 uur', 'ontwerp 08 §4, titelscherm van het verhaal']
};

// Open punten: [wie, vraag]. Uit [[...]] in 08-teksten en uit ontwerp 08 §4 waar “(open)” of “eigenaar” staat.
const OPEN = {
  bedrijf_naam: ['eigenaar', 'naam zoals bij de KvK'],
  bedrijf_kvk: ['eigenaar', 'KvK-nummer'],
  bedrijf_adres: ['eigenaar', 'vestigingsadres zoals bij de KvK'],
  bedrijf_plaats: ['eigenaar', 'plaats van vestiging'],
  bedrijf_btw: ['eigenaar', 'btw-id'],
  email_hulp: ['eigenaar', 'e-mailadres voor hulp'],
  email_privacy: ['eigenaar', 'e-mailadres voor privacy'],
  telefoon: ['eigenaar', 'telefoonnummer'],
  belmomenten: ['eigenaar', 'belmomenten, bijvoorbeeld dinsdag en donderdag van 19.00 tot 20.00 uur'],
  domein: ['eigenaar', 'eigen domein (afzender van de mail)'],
  betaalmethoden: ['eigenaar', 'betaalmethoden van de gekozen betaalprovider'],
  betaalprovider: ['eigenaar', 'naam van de betaalprovider'],
  betaalprovider_plaats: ['eigenaar', 'naam van de betaalprovider en de plaats'],
  mailprovider: ['eigenaar', 'naam van de mailprovider en het land'],
  hoster_naam: ['eigenaar', 'naam van de hoster en het land'],
  hoster_plaats: ['eigenaar', 'plaats van de servers'],
  hoster_termijn: ['eigenaar', 'bewaartermijn van de logboeken bij de hoster'],
  antwoord_cadeaucode: ['eigenaar', 'cadeaucodes ja of nee: een van de twee antwoorden uit 09-hulp.md'],
  zin_accounts_na_reset: ['eigenaar', 'blijven de accounts bij de reset: een van de twee zinnen uit 18-nieuws.md'],
  status_url: ['eigenaar', 'adres van de statuspagina (brand.json)'],
  verhaal_volgend: ['eigenaar', 'de zin over seizoen 2 van De Bezorger (brand.json)'],
  lanceerdatum: ['eigenaar', 'datum van de lancering (brand.json)'],
  datum_privacy: ['eigenaar', 'datum van de privacyverklaring'],
  datum_voorwaarden: ['eigenaar', 'datum van de voorwaarden'],
  versie_voorwaarden: ['eigenaar', 'versienummer van de voorwaarden'],
  toegankelijk_datum: ['eigenaar', 'datum van de toegankelijkheidsverklaring'],
  toegankelijk_bekend: ['eigenaar', 'bekende problemen met de toegankelijkheid'],
  apparaat_min: ['ontwerp 04', 'oudste toestel voor de Pixelstad (bouwjaar)'],
  beloning_fout: ['ontwerp 01', 'beloning voor wie een fout als eerste meldt'],
  zin_na_afloop: ['ontwerp 01', 'zin over auto’s boven de garage van Gratis en over de kas en de outfits boven het aantal van Gratis'],
  jurist_privacy: ['jurist', 'privacyverklaring nalopen; daarna dit kader en deze regel weghalen'],
  jurist_voorwaarden: ['jurist', 'voorwaarden nalopen; daarna dit kader en deze regel weghalen'],
  jurist_doorgifte: ['jurist', 'grond voor doorgifte buiten de EU (Data Privacy Framework of standaardcontractbepalingen)'],
  jurist_aankondig_dagen: ['jurist', 'aantal dagen vooraf bericht van een afschrijving'],
  jurist_aansprakelijkheid: ['jurist', 'beperking van aansprakelijkheid, niet bij opzet of grove schuld'],
  jurist_geschillen: ['jurist', 'geschillencommissie noemen als de eigenaar zich aansluit']
};

// Per pagina of per verzoek: de code die de tekst gebruikt, vult deze in.
const VRIJ = new Set(['aantal', 'apparaat', 'bedrag', 'bewijsnummer', 'bijbetalen', 'btw', 'dagen_lid', 'datum', 'datum_aankoop',
  'datum_antwoord', 'datum_bericht', 'datum_bezwaar', 'datum_herroepen', 'datum_stoppen', 'datum_terug', 'einddatum', 'email',
  'email_gemaskeerd', 'familie', 'familie_rang', 'familie_voordeel', 'familie_zin', 'feiten', 'foutcode', 'herstelcode',
  'ingehouden', 'jaar', 'kop_bericht', 'korte_uitleg', 'lid_zin', 'lidnaam', 'link', 'n', 'naam', 'nieuwe_prijs', 'nr', 'plaats',
  'prijs', 'prijs_jaar', 'regel_kort', 'rtp', 'site', 'slug', 'soort', 'soort_betaling', 'spel', 'terug_bedrag', 'tijd', 'tot',
  'van', 'volgende_datum', 'wanneer', 'wanneer_terug', 'wat', 'wat_er_was', 'zin_terugbetaling', 'zin_verlengen', 'zoekterm']);

// De feiten uit de code. Elke functie rekent bij elke aanroep opnieuw (BOUWPLAN: verandert mee na een herstart).
function uitCode() {
  const L = t => LID.van('energiePerUur', t);
  const energieSec = 3600 / L('gratis');
  const beginners = TIJDEN.TIMERS.energie.beginnersdag;
  const tankUur = LID.basistank.gratis / L('gratis');
  const invloed = Math.min(...MISDADEN.KLUSSEN.filter(k => k.soort === 'invloed').map(k => k.rang));
  const p = LID.prijs;
  const def = {
    startgeld: [euro(EENHEDEN.STARTGELD_CENT), 'gedeeld/regels/eenheden.js STARTGELD_CENT'],
    rang_eerste: [rangNaam(0), 'gedeeld/regels/rangen.js'],
    rang_laatste: [rangNaam(RANG.RANGEN.length - 1), 'gedeeld/regels/rangen.js'],
    aantal_rangen: [RANG.RANGEN.length, 'gedeeld/regels/rangen.js'],
    stappen_per_rang: [RANG.STAPPEN, 'gedeeld/regels/rangen.js STAPPEN'],
    // rang-eisen: FEITEN §2, kolom “Nieuw op deze rang”; de nummers staan daar, de namen komen uit rangen.js
    rang_familie: [rangNaam(2), 'FEITEN §2 (familie op Loopjongen)'],
    rang_casino: [rangNaam(2), 'FEITEN §2 en §6 (casino vanaf Loopjongen)'],
    rang_auto: [rangNaam(3), 'FEITEN §2 (auto stelen op Sjacheraar)'],
    rang_huurmoord: [rangNaam(10), 'FEITEN §2 (huurmoorden op Soldaat)'],
    rang_invloed: [rangNaam(invloed), 'gedeeld/regels/misdaden.js (laagste invloedklus)'],
    rang_proef: [rangNaam(LID.proef.rang), 'gedeeld/regels/lid.js proef.rang'],
    stad_opent: [new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', timeZone: 'Europe/Amsterdam' }).format(LID.STAD_OPENT),
      'gedeeld/regels/lid.js STAD_OPENT'],
    rang_stoel: [rangNaam(FAM.F.STOEL_RANG), 'gedeeld/data/families.js F.STOEL_RANG (duel om een stoel)'],
    familie_afdracht: [pct(FAM.F.AFDRACHT), 'gedeeld/data/families.js F.AFDRACHT (deel van je buit naar de kas)'],
    familie_kas_top: [FAM.F.KAS_TOP, 'gedeeld/data/families.js F.KAS_TOP (leden met de meeste eer delen de kas)'],
    proef_dagen: [LID.proef.dagen, 'gedeeld/regels/lid.js proef.dagen'],
    aantal_klussen: [MISDADEN.KLUSSEN.length, 'gedeeld/regels/misdaden.js'],
    aantal_soorten: [Object.keys(MISDADEN.SOORTEN).length, 'gedeeld/regels/misdaden.js'],
    aantal_minigames: [Object.keys(MG.SPELLEN).length, 'gedeeld/mg/tabel.js'],
    aantal_vaardigheden: [Object.keys(VAARDIGHEID.VAARDIGHEDEN).length, 'gedeeld/regels/vaardigheid.js'],
    dagwissel: [`${TIJD.WISSEL_UUR}.00`, 'gedeeld/tijd.js WISSEL_UUR'],
    energie_tik_gratis: [energieSec === 60 ? 'minuut' : minuten(energieSec / 60), 'gedeeld/regels/lid.js energiePerUur'],
    beginnersdag_factor: [beginners, 'gedeeld/regels/tijden.js energie.beginnersdag'],
    tank_vol: [uren(tankUur), 'gedeeld/regels/lid.js basistank / energiePerUur'],
    tank_vol_eerste_dag: [uren(tankUur / beginners), 'idem, gedeeld door de beginnersdag'],
    cel_max: [minuten(TIJDEN.TIMERS.cel.max / 60), 'gedeeld/regels/tijden.js cel.max'],
    stad_plekken_vip: [LID.stadPlekken.vip, 'gedeeld/regels/lid.js stadPlekken'],
    stad_plekken_hr: [LID.stadPlekken.hr, 'gedeeld/regels/lid.js stadPlekken'],
    stad_plekken_extra: [LID.stadPlekken.hr - LID.stadPlekken.vip, 'gedeeld/regels/lid.js stadPlekken'],
    stad_missies_vip: [LID.verhaalMissies.vip, 'gedeeld/regels/lid.js verhaalMissies'],
    stad_missies_hr: [LID.verhaalMissies.hr, 'gedeeld/regels/lid.js verhaalMissies'],
    stad_missies_extra: [LID.verhaalMissies.hr - LID.verhaalMissies.vip, 'gedeeld/regels/lid.js verhaalMissies'],
    stad_klussen_vip: [LID.stadKlussen.vip, 'gedeeld/regels/lid.js stadKlussen'],
    stad_klussen_hr: [LID.stadKlussen.hr, 'gedeeld/regels/lid.js stadKlussen'],
    aantal_kroonklussen: [LID.stadKlussen.hr - LID.stadKlussen.vip, 'gedeeld/regels/lid.js stadKlussen'],
    vervoer_vip: [VERVOER.vip.length, 'FEITEN §3.2 rij Vervoer'],
    vervoer_hr: [VERVOER.vip.length + VERVOER.hrErbij.length, 'FEITEN §3.2 rij Vervoer'],
    prijs_gratis: [euro(0), 'Gratis'],
    prijs_vip: [euro(p.vip.maand), 'gedeeld/regels/lid.js prijs (voorstel)', 'voorstel'],
    prijs_hr: [euro(p.hr.maand), 'gedeeld/regels/lid.js prijs (voorstel)', 'voorstel'],
    prijs_verschil: [euro(p.verschilMaand), 'gedeeld/regels/lid.js prijs (voorstel)', 'voorstel'],
    prijs_vip_jaar: [euro(p.vip.jaar), 'gedeeld/regels/lid.js prijs (voorstel)', 'voorstel'],
    prijs_hr_jaar: [euro(p.hr.jaar), 'gedeeld/regels/lid.js prijs (voorstel)', 'voorstel'],
    prijs_vip_jaar_maand: [euro(Math.round(p.vip.jaar / 12)), 'jaarprijs / 12, afgerond', 'voorstel'],
    prijs_hr_jaar_maand: [euro(Math.round(p.hr.jaar / 12)), 'jaarprijs / 12, afgerond', 'voorstel'],
    prijs_verschil_jaar: [euro(p.hr.jaar - p.vip.jaar), 'gedeeld/regels/lid.js prijs (voorstel)', 'voorstel'],
    jaar_gratis_maanden: [12 - p.jaarMaanden, 'gedeeld/regels/lid.js prijs.jaarMaanden'],
    // de lijn (besluit eigenaar 19 dec): Gratis 100%, VIP 120%, High roller 140%
    lijn_gratis: [pct(LID.lijn.gratis), 'gedeeld/regels/lid.js LIJN'],
    lijn_vip: [pct(LID.lijn.vip), 'gedeeld/regels/lid.js LIJN'],
    lijn_hr: [pct(LID.lijn.hr), 'gedeeld/regels/lid.js LIJN'],
    lijn_vip_plus: [pct(LID.lijn.vip - 1), 'gedeeld/regels/lid.js LIJN'],
    lijn_hr_plus: [pct(LID.lijn.hr - 1), 'gedeeld/regels/lid.js LIJN'],
    wacht_gratis: [pct(LID.L.gratis), 'gedeeld/regels/lid.js L'],
    wacht_vip: [pct(LID.L.vip), 'gedeeld/regels/lid.js L'],
    wacht_hr: [pct(LID.L.hr), 'gedeeld/regels/lid.js L'],
    wacht_vip_korter: [pct(1 - LID.L.vip), 'gedeeld/regels/lid.js L'],
    wacht_hr_korter: [pct(1 - LID.L.hr), 'gedeeld/regels/lid.js L'],
    casino_limiet_gratis: [maal(LID.casinoLimiet.gratis), 'gedeeld/regels/lid.js casinoLimiet'],
    casino_limiet_vip: [maal(LID.casinoLimiet.vip), 'gedeeld/regels/lid.js casinoLimiet'],
    casino_limiet_hr: [maal(LID.casinoLimiet.hr), 'gedeeld/regels/lid.js casinoLimiet']
  };
  for (const t of LID.tiers) {
    def[`energie_uur_${t}`] = [L(t), 'gedeeld/regels/lid.js energiePerUur'];
    def[`kas_vol_${t}`] = [uren(LID.kasVolUur[t]), 'gedeeld/regels/lid.js kasVolUur'];
    def[`training_${t}`] = [LID.trainingPlekken[t], 'gedeeld/regels/lid.js trainingPlekken'];
    def[`wachtrij_${t}`] = [ofNee(LID.trainingWachtrij[t]), 'gedeeld/regels/lid.js trainingWachtrij'];
    def[`baantjes_${t}`] = [LID.baantjes[t], 'gedeeld/regels/lid.js baantjes'];
    def[`outfits_${t}`] = [LID.outfits[t], 'gedeeld/regels/lid.js outfits'];
    def[`geldstromen_${t}`] = [dagen(LID.geldstromenDagen[t]), 'gedeeld/regels/lid.js geldstromenDagen'];
    def[`koersen_${t}`] = [dagen(LID.koersenDagen[t]), 'gedeeld/regels/lid.js koersenDagen'];
    def[`dagdoelen_ruilen_${t}`] = [LID.dagdoelenRuilen[t], 'gedeeld/regels/lid.js dagdoelenRuilen'];
    def[`crew_${t}`] = [ofNee(LID.crew[t]), 'gedeeld/regels/lid.js crew'];
  }
  return def;
}

// Alle feiten met bron en status: { sleutel: {waarde, bron, status} }.
function overzicht() {
  const uit = {};
  for (const [k, [w, bron, status]] of Object.entries(uitCode())) uit[k] = { waarde: String(w), bron, status: status || 'code' };
  for (const [k, [w, par]] of Object.entries(UIT_FEITEN)) uit[k] = { waarde: String(w), bron: 'docs/revamp/FEITEN.md ' + par, status: 'feiten' };
  for (const [k, [w, bron]] of Object.entries(VOORSTEL)) uit[k] = { waarde: String(w), bron, status: 'voorstel' };
  for (const [k, [wie, vraag]] of Object.entries(OPEN)) uit[k] = { waarde: null, bron: wie, status: 'open', vraag };
  return uit;
}

function feiten() {
  const uit = {};
  for (const [k, f] of Object.entries(overzicht())) {
    if (f.status === 'open') continue;
    if (f.waarde == null || f.waarde === '' || /undefined|NaN/.test(f.waarde)) throw new Error(`feit ${k} heeft geen waarde`);
    uit[k] = f.waarde;
  }
  return uit;
}

const PLEK = /\{([a-z_][a-z0-9_]*)\}/g;
const plaatshouders = tekst => [...String(tekst).matchAll(PLEK)].map(m => m[1]);

function soortVan(k) {
  if (Object.prototype.hasOwnProperty.call(OPEN, k)) return 'open';
  if (VRIJ.has(k)) return 'vrij';
  if (Object.prototype.hasOwnProperty.call(overzicht(), k)) return 'feit';
  return null;
}

// Vult een tekst in. waarden = feiten() plus de vrije waarden van de pagina. Onbekend of leeg: fout. Open: null, of een
// fout met opt.open = 'fout'. `[[` in een tekst is altijd een fout (ontwerp 08 §4).
function vul(tekst, waarden, opt) {
  opt = opt || {};
  const s = String(tekst);
  if (/\[\[|\]\]/.test(s)) throw new Error(`open punt [[...]] in tekst: ${s.slice(0, 80)}`);
  let open = null;
  const uit = s.replace(PLEK, (m, k) => {
    if (Object.prototype.hasOwnProperty.call(OPEN, k) && !(waarden && waarden[k])) { open = k; return m; }
    const w = waarden ? waarden[k] : undefined;
    if (w === undefined || w === null || w === '') throw new Error(`plaatshouder {${k}} heeft geen waarde`);
    return String(w);
  });
  if (open) {
    if (opt.open === 'fout') throw new Error(`open punt {${open}} (${OPEN[open][0]}: ${OPEN[open][1]})`);
    return null;
  }
  return uit;
}

module.exports = { feiten, overzicht, vul, plaatshouders, soortVan, OPEN, VRIJ, VERVOER };
