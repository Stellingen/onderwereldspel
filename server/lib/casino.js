'use strict';
// Casino op de server (M4-02, ontwerp 07 v2 §4 en §5, advies 02-techniek/06 en 07-casino/03, /07, /09, /10).
//
// Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
//
// Wat hier gebeurt, per verzoek in één transactie, sloten altijd in deze volgorde:
//   tegoed (FOR UPDATE) → casino_ronde van dit account → casino_speler → casino_zaad
// 1. Bestaat de ronde_id al: zelfde verzoek → dezelfde ronde terug (niets dubbel), ander verzoek → 409 id_anders.
//    Een nieuwe ronde_id (ULID) waarvan de tijd meer dan 120 s van de servertijd ligt → 409 verlopen.
// 2. Controles: 18+, casino niet uit, geen pauze, uitleg bevestigd, rang ≥ 2, huidige motor, inzet op de ladder en binnen de
//    limieten van rang en lidmaatschap (07 §5.3, alleen lidK verschilt), eigen grenzen, dagwinst en dagverlies, de rem
//    (1,0 s over alle spellen, Hoogvlieger 4 s, Mijnenveld 2 s), één open ronde per spel, geen andere vlucht in de lucht.
// 3. Zaad: nonce + 1; de motor krijgt de stroom HMAC-SHA256(serverzaad, "klant_zaad:nonce:blok") vanaf blok 0, ook bij
//    elke actie. Kleur: wie met zwart inzet wint zwart, wit wint wit; uit_wit = floor(uit × inzet_wit / inzet).
//    Groeit de inzet (verdubbelen, splitsen, meespelen), dan in dezelfde verhouding.
// 4. casino_speler_dag (ingezet, terug, verwacht verlies, punten, rondes, speeltijd), casino_spel_dag (hetzelfde per spel,
//    voor statistieken en uitdagingen) en tegoed bijwerken; COMMIT. Deadlock: db/tx.js probeert tot 3 keer opnieuw.
// Grenzen (07 §7): 18+ op elke route; uit, pauze, speeltijd bij elke nieuwe ronde (ook gratis kraslot en rad); inzet per
// ronde en verlies per dag bij elke ronde met geld en bij geld erbij in een lopende ronde (verdubbelen, splitsen). Een
// lopende ronde afmaken kan altijd. Automatisch spelen is in de browser: elke ronde is een eigen verzoek met dezelfde controles.
//
// casino_ronde is het grootboek van het casino: tegoed = Σ grootboek + Σ (uit − inzet) per kleur (tegoed.afstem). Het
// tegoed zelf verandert alleen via lib/boek.js (verschuifCasino), nooit met een eigen UPDATE.
// Niets wat de uitkomst van een lopende ronde bepaalt gaat naar de browser: het zicht komt uit de positieve lijst van de
// motor (ZICHT_OPEN / ZICHT_KLAAR); de toestand blijft op de server.
//
// Hoogvlieger: de motor kent geen tijd. Hier: t_start = nu + 120 ms, m(t) = e^(0,12·t), W = klem(rtt/2 + 80, 150, 500) ms.
// Uitstappen met de hand: t_a = nu − t_start, x = min(x_gezien, floor(100 · m(t_a))), op tijd als t_a ≤ tijd(c) + W.
// De vlucht wordt pas als geknald afgesloten (en gemeld) als nu > t_knal + W; automatisch uitstappen op het doel meteen.
//
// Tijd: altijd `nu` van de server (ms); routes en de taak geven hun klok mee.

const crypto = require('crypto');
const zlib = require('zlib');
const D = require('../../gedeeld/casino/casino-data');
const MOT = require('../../gedeeld/casino/motoren');
const RNG = require('../../gedeeld/casino/rng');
const E = require('../../gedeeld/regels/eenheden');
const LID = require('../../gedeeld/regels/lid');
const TIJD = require('../../gedeeld/tijd');
const { HERHAALBAAR } = require('../db/tx');
const tegoed = require('./tegoed');
const { SpelFout, getal, rijen, verschuifCasino } = require('./boek');
const { verzoekHash } = require('./opdracht');
const { magVanaf } = require('../mw/sessie');

const SEC = 1000, MIN = 60 * SEC, UUR = 60 * MIN, DAG = 24 * UUR;

// spellen met een ronde via /ronde (het rad heeft een eigen route)
const SPELLEN = MOT.SPELLEN.filter(s => s !== 'rad');
const VANAF_RANG = 2;
const VERLOPEN_MS = 120 * SEC;
const OPEN_MAX_MS = DAG;                      // keuzeronde open: na 24 uur rondt de bank af
const NIET_GEZIEN_MAX_MS = DAG;               // klaar maar niet bekeken: na 24 uur uit "Jouw spellen"
const HV_START_MS = 120;                      // t_start = nu + 120 ms (07 §8)
const HV_TAAK_MS = 5 * SEC;                   // taak: t_knal + W + 5 s
const SPEELTIJD_GAT_MS = 5 * MIN;             // langer niets gestart: geen speeltijd ertussen
const WISSEL_PER_UUR = 10;
const PUNTEN_PER_DAG = 30;
// De kaart (Basis tot Zwart) volgt sinds 19 december uit wat je inzette (casino_speler.kaart_stand, casino-data.js KAART);
// punten blijven bestaan (spelen en uitdagingen) maar bepalen de kaart niet meer.
const HERINNERING = [15, 30, 60];
const HERINNERING_STANDAARD = 60;
const PAUZE = { '1u': UUR, '24u': DAG, '7d': 7 * DAG, '30d': 30 * DAG };
const RUIMER_NA_MS = DAG;
const FAVORIETEN_MAX = 6;
const KLANT_ZAAD = /^[A-Za-z0-9_-]{4,32}$/;
const UIT_MIN_MS = 7 * DAG;                   // casino voor altijd uit: weer aan via hulp, na minstens 7 dagen
// fouten van een actie waarbij de browser de ronde zoals hij nu is terugkrijgt
const GROEI_FOUTEN = new Set(['stap', 'actie', 'te_weinig', 'limiet', 'pauze', 'uit', 'dagverlies_vol']);
const ULID = /^[0-9A-HJKMNP-TV-Z]{26}$/;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const BETAAL = ['auto', 'wit', 'zwart'];

// Terugbetaling per inzetsoort in basispunten, voor het verwachte verlies (punten, kassaplafond, statistiek; 10 §3).
// De hoofdwaarden staan in casino-data.js (SPELLEN.rtp); de inzetsoorten die daar (nog) niet staan, staan hier tot
// M4-01 ze in casino-data.js zet (FEITEN §6).
const RTP_SOORT = {
  suikerbaron: { koop: 9500, ante: 9455 }, visdief: { koop: 9575, ante: 9594 }, draak: { fs: 9570, munten: 9585 },
  blackjack: { pp: 9711, t213: 9538 }, roulette: { kans: 9865 },
  baccarat: { speler: 9876, bank: 9894, gelijk: 9516 }
};
const RTP = Object.fromEntries(D.SPELLEN.map(s => [s.id, s.rtp]));

// ---------------------------------------------------------------- uitdagingen (07 §3.4, casino-extra)
// Drie per speldag, voor iedereen dezelfde, uit deze lijst. Elke uitdaging speelt in één spel of beloont afwisseling; elke
// inzet telt (ook de kleinste); verwacht hooguit 25 rondes; nooit een eis op winst, verlies, inzet of tijd, en niets wat om
// hoger inzetten of langer doorspelen vraagt. Voortgang telt de server uit afgeronde gewone rondes (geen gratis rondes):
//   spel zonder `als`: aantal rondes in dat spel vandaag (casino_spel_dag)
//   spel met `als`:    rondes waarvoor ALS[als](ronde, eindtoestand) waar is (teller in casino_speler_dag.uitdagingen)
//   mix:               aantal verschillende spellen vandaag (mix 'tafel': alleen de tafelspellen)
// Beloning: 20 punten en een gratis kraslot van 0,02 U (zoals het rad), gelijk voor iedereen; geen extra prijs voor alle drie.
const UITDAGINGEN = Object.freeze([
  { id: 'rl-10', spel: 'roulette', tekst: 'Speel 10 rondes roulette', doel: 10 },
  { id: 'rl-5', spel: 'roulette', tekst: 'Laat de bal 5 keer rollen', doel: 5 },
  { id: 'bj-10', spel: 'blackjack', tekst: 'Speel 10 handen blackjack', doel: 10 },
  { id: 'bj-5', spel: 'blackjack', tekst: 'Speel 5 handen blackjack', doel: 5 },
  { id: 'hv-10', spel: 'hoogvlieger', tekst: 'Maak 10 vluchten bij Hoogvlieger', doel: 10 },
  { id: 'hv-2x', spel: 'hoogvlieger', tekst: 'Stap 3 keer uit op 2× of hoger bij Hoogvlieger', doel: 3, als: 'x2' },
  { id: 'mv-8', spel: 'mijnenveld', tekst: 'Speel 8 rondes Mijnenveld', doel: 8 },
  { id: 'mv-4', spel: 'mijnenveld', tekst: 'Speel 4 rondes Mijnenveld', doel: 4 },
  { id: 'ks-5', spel: 'kraslot', tekst: 'Kras 5 loten', doel: 5 },
  { id: 'ks-10', spel: 'kraslot', tekst: 'Kras 10 loten', doel: 10 },
  { id: 'sb-20', spel: 'suikerbaron', tekst: 'Draai 20 keer bij Suikerbaron', doel: 20 },
  { id: 'sb-10', spel: 'suikerbaron', tekst: 'Draai 10 keer bij Suikerbaron', doel: 10 },
  { id: 'vd-20', spel: 'visdief', tekst: 'Draai 20 keer bij Visdief', doel: 20 },
  { id: 'vd-10', spel: 'visdief', tekst: 'Draai 10 keer bij Visdief', doel: 10 },
  { id: 'dr-20', spel: 'draak', tekst: 'Draai 20 keer bij Gouden Draak', doel: 20 },
  { id: 'dr-10', spel: 'draak', tekst: 'Draai 10 keer bij Gouden Draak', doel: 10 },
  { id: 'he-8', spel: 'holdem', tekst: 'Speel 8 handen Hold’em', doel: 8 },
  { id: 'he-4', spel: 'holdem', tekst: 'Speel 4 handen Hold’em', doel: 4 },
  { id: 'vp-10', spel: 'videopoker', tekst: 'Speel 10 handen videopoker', doel: 10 },
  { id: 'vp-5', spel: 'videopoker', tekst: 'Speel 5 handen videopoker', doel: 5 },
  { id: 'bc-10', spel: 'baccarat', tekst: 'Speel 10 rondes baccarat', doel: 10 },
  { id: 'bc-5', spel: 'baccarat', tekst: 'Speel 5 rondes baccarat', doel: 5 },
  { id: 'mix-2', spel: null, tekst: 'Speel in 2 verschillende spellen', doel: 2, mix: true },
  { id: 'mix-3', spel: null, tekst: 'Speel in 3 verschillende spellen', doel: 3, mix: true },
  { id: 'mix-4', spel: null, tekst: 'Speel in 4 verschillende spellen', doel: 4, mix: true },
  // aangevuld tot 30 (07 §3.4 noemt ±30): afwisseling, en dingen die je ziet gebeuren, los van je inzet of je winst
  { id: 'mix-5', spel: null, tekst: 'Speel in 5 verschillende spellen', doel: 5, mix: true },
  { id: 'mix-tafel', spel: null, tekst: 'Speel aan 3 verschillende tafels', doel: 3, mix: 'tafel' },
  { id: 'mv-3v', spel: 'mijnenveld', tekst: 'Open 3 veilige vakjes in één ronde bij Mijnenveld', doel: 1, als: 'drieOpen' },
  { id: 'bc-gelijk', spel: 'baccarat', tekst: 'Zie één keer gelijkspel bij baccarat', doel: 1, als: 'gelijk' },
  { id: 'rl-rood', spel: 'roulette', tekst: 'Zie de bal 3 keer op rood vallen', doel: 3, als: 'rood' }
].map(u => Object.freeze(u)));
const UITDAGING_BELONING = Object.freeze({ punten: 20, kraslot: true, tekst: '20 punten en een gratis kraslot' });
const TAFELS = new Set(['blackjack', 'roulette', 'holdem', 'videopoker', 'baccarat']);
const ROOD = new Set(D.v1.roulette.rood);
// voorwaarde per afgeronde ronde: row (met x en uit), t = eindtoestand van de motor
const ALS = {
  x2: row => row.x != null && row.x >= 2,
  drieOpen: (row, t) => Array.isArray(t.open) && t.open.length >= 3,
  gelijk: (row, t) => t.winnaar === 'gelijk',
  rood: (row, t) => ROOD.has(t.getal)
};
// vaste keuze per speldag, voor iedereen gelijk: een getal uit de datum, dan een vaste volgorde; drie verschillende spellen
// (afwisseling telt als één soort). Zelfde rekenwijze als kaart.js.
function dagGetal(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; } return x; }
const KEUZE_CACHE = new Map();
function kiesUitdagingen(dag) {
  if (KEUZE_CACHE.has(dag)) return KEUZE_CACHE.get(dag);
  const spellen = new Set(UITDAGINGEN.filter(u => u.spel).map(u => u.spel));
  const kandidaten = UITDAGINGEN.filter(u => (u.spel ? true : spellen.size >= u.doel));
  let z = dagGetal(dag) || 1;
  const volgorde = kandidaten.map(u => { z = Math.imul(z ^ (z >>> 15), 2246822519) >>> 0; z ^= z >>> 13; return [z, u]; })
    .sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const uit = [], gehad = new Set();
  for (const u of volgorde) {
    const k = u.spel || 'mix';
    if (gehad.has(k)) continue;
    gehad.add(k);
    uit.push(u);
    if (uit.length === 3) break;
  }
  if (KEUZE_CACHE.size > 64) KEUZE_CACHE.clear();
  KEUZE_CACHE.set(dag, uit);
  return uit;
}
// speldag (JJJJ-MM-DD) min n dagen
function dagMin(dag, n) {
  const [j, m, d] = dag.split('-').map(Number);
  return new Date(Date.UTC(j, m - 1, d - n)).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------- kleine hulp
const fout = (status, code, tekst, extra) => new SpelFout(status, code, tekst, extra);
const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const json = x => (x == null ? null : typeof x === 'string' ? JSON.parse(x) : Buffer.isBuffer(x) ? JSON.parse(x.toString('utf8')) : x);
const pak = x => zlib.gzipSync(Buffer.from(JSON.stringify(x)));
const pakUit = b => (b ? JSON.parse(zlib.gunzipSync(b).toString('utf8')) : null);
const euro = c => '€ ' + Math.floor(c / 100).toLocaleString('nl-NL') + (c % 100 ? ',' + String(c % 100).padStart(2, '0') : '');

function ulidTijd(id) {
  let t = 0;
  for (let i = 0; i < 10; i++) t = t * 32 + ULID_TEKENS.indexOf(id[i]);
  return t;
}

// tier die nu geldt: tier_tot voorbij is gratis
function tierNu(acc, nu) { return require('./lid').uitAccount(acc, nu); }   // de kopie in accounts (lib/lid.js)

function motorNaam(spel) { return MOT.HUIDIG[spel]; }
function motorVan(spel, versie) { return MOT.motor(spel, versie); }
// inzet (de inzet die de motor krijgt): bij de slots gaat het plafond van € 25 mln per draai als lagere maxWin mee (D.tabel)
function params(spel, versie, inzet) {
  const p = inzet > 0 ? D.tabel(versie, spel, inzet) : D['v' + versie] && D['v' + versie][spel];
  if (!p) throw new Error(`geen tabel voor ${spel}@${versie}`);
  return p;
}

// ---------------------------------------------------------------- toeval
// Zelfde stroom als RNG.hmacBron (gedeeld), maar met node:crypto: sneller op de server. Een test vergelijkt ze.
function snelBron(zaadHex, klantZaad, nonce) {
  const sleutel = Buffer.from(zaadHex, 'hex');
  if (sleutel.length !== 32) throw new Error('serverzaad moet 32 bytes zijn');
  let blok = 0, pos = 8, buf = null;
  return function () {
    if (pos === 8) {
      buf = crypto.createHmac('sha256', sleutel).update(String(klantZaad) + ':' + nonce + ':' + blok, 'utf8').digest();
      blok++;
      pos = 0;
    }
    return buf.readUInt32BE(4 * pos++);
  };
}
const stroom = (zaadHex, klant, nonce) => RNG.stroom(snelBron(zaadHex, klant, nonce));

// AES-256-GCM met OW_CASINO_SLEUTEL: iv (12) | tag (16) | zaad (32)
function versleutel(sleutel, hex) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', sleutel, iv);
  const ct = Buffer.concat([c.update(Buffer.from(hex, 'hex')), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]);
}
function ontsleutel(sleutel, buf) {
  const b = Buffer.from(buf);
  const d = crypto.createDecipheriv('aes-256-gcm', sleutel, b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('hex');
}

// ---------------------------------------------------------------- Hoogvlieger: tijd en venster (alleen server)
const GROEI = D.v1.hoogvlieger.groeiPer100 / 100;            // m(t) = e^(0,12 · t), t in seconden
const tijdVan = x100 => 1000 * Math.log(x100 / 100) / GROEI;  // ms na t_start waarop m = x
const xOp = tMs => (tMs <= 0 ? 100 : Math.floor(100 * Math.exp(GROEI * tMs / 1000)));

/*
 * Wat de klok met een open vlucht doet. hv = {t_start, w}; t = toestand van de motor (c, doel).
 * Geeft {sluit: 'doel'|'knal'|null, op}: 'doel' = automatisch uitgestapt (doel ≤ c) vanaf op; 'knal' = geknald en het
 * venster voorbij: pas dan mag iemand het horen. op = het moment (ms) waarop dat gebeurt.
 */
function hvMoment(t, hv) {
  if (t.doel <= t.c) return { soort: 'doel', op: Math.ceil(hv.t_start + tijdVan(t.doel)) };
  return { soort: 'knal', op: hv.t_start + tijdVan(t.c) + hv.w };       // afsluiten als nu > op (strikt)
}
function hvKlaar(t, hv, nu) {
  const m = hvMoment(t, hv);
  return m.soort === 'doel' ? nu >= m.op : nu > m.op;
}
// Uitstappen met de hand: x en of het op tijd was (07 §2.4). Gooit 'stap' als x onder 1,01× komt.
function hvUit(t, hv, nu, xGezien) {
  const ta = nu - hv.t_start;
  const x = Math.min(xGezien, xOp(ta));
  const opTijd = ta <= tijdVan(t.c) + hv.w;
  return { soort: 'uit', x, opTijd };
}

// ---------------------------------------------------------------- inzet en limieten
// keuze en inzet van de browser → wat de motor krijgt, wat er afgaat en welke limiet geldt. Gooit SpelFout.
function bepaalInzet(spel, inzet, keuze, lim) {
  keuze = keuze && typeof keuze === 'object' && !Array.isArray(keuze) ? keuze : {};
  const fouteInzet = () => fout(409, 'limiet', `Je inzet hier is van ${euro(lim.minInzet)} tot ${euro(lim.maxInzet[sleutelVan(spel)])}.`,
    { min: lim.minInzet, max: lim.maxInzet[sleutelVan(spel)] });
  const opLadder = (c, magNul) => Number.isSafeInteger(c) && ((magNul && c === 0) || (c > 0 && c % 100 === 0 && D.opLadder(c / 100)));
  const eis = (c, max, magNul) => {
    if (!Number.isSafeInteger(c) || c < 0) throw fout(400, 'inzet', 'Die inzet klopt niet.');
    if (magNul && c === 0) return;
    // de ladder, of precies je hoogste inzet (die staat met VIP of High roller soms tussen twee treden)
    if (!(opLadder(c) || (c > 0 && c === max)) || c < lim.minInzet || c > max) throw fouteInzet();
  };
  const max = s => lim.maxInzet[s];

  if (spel === 'roulette') {
    const R = D.v1.roulette;
    let lijst;
    try { lijst = MOT.motor('roulette', 1).fiches(R, keuze); } catch (e) { throw fout(400, 'keuze', 'Die inzet op de tafel klopt niet.'); }
    let totaal = 0;
    for (const f of lijst) { if (!(opLadder(f.bedrag) || f.bedrag === max('roulette'))) throw fouteInzet(); totaal += f.bedrag; }
    if (inzet != null && inzet !== totaal) throw fout(400, 'inzet', 'Je inzet is niet de som van je fiches.');
    if (totaal < lim.minInzet || totaal > max('roulette')) throw fouteInzet();
    const kans = new Set(['rood', 'zwart', 'even', 'oneven', 'laag', 'hoog']);
    const bp = lijst.reduce((s, f) => s + f.bedrag * (10000 - (kans.has(f.sleutel) ? RTP_SOORT.roulette.kans : RTP.roulette)), 0);
    return { motorInzet: totaal, motorKeuze: { inzetten: keuze.inzetten }, debet: totaal, nodig: totaal, bp };
  }
  if (spel === 'baccarat') {
    const sp = keuze.speler || 0, ba = keuze.bank || 0, ge = keuze.gelijk || 0;
    if (sp > 0 && ba > 0) throw fout(409, 'beide_kanten', 'Speler en Bank tegelijk kan niet.');
    eis(sp, max('baccarat'), true); eis(ba, max('baccarat'), true); eis(ge, max('baccaratGelijk'), true);
    const totaal = sp + ba + ge;
    if (!totaal) throw fout(400, 'keuze', 'Zet eerst in op Speler, Bank of Gelijk.');
    if (inzet != null && inzet !== totaal) throw fout(400, 'inzet', 'Je inzet is niet de som van de vakken.');
    const S = RTP_SOORT.baccarat;
    const bp = sp * (10000 - S.speler) + ba * (10000 - S.bank) + ge * (10000 - S.gelijk);
    return { motorInzet: totaal, motorKeuze: { speler: sp, bank: ba, gelijk: ge }, debet: totaal, nodig: totaal, bp };
  }
  if (spel === 'kraslot' && keuze.gratis === true) {
    if (inzet !== 0 && inzet != null) throw fout(400, 'inzet', 'Een gratis kraslot heeft geen inzet.');
    return { gratis: true, motorInzet: 0, motorKeuze: {}, debet: 0, nodig: 0, bp: 0 };
  }
  eis(inzet, max(sleutelVan(spel)));
  if (spel === 'blackjack') {
    const pp = keuze.pp || 0, t213 = keuze.t213 || 0;
    eis(pp, max('bijzet'), true); eis(t213, max('bijzet'), true);
    const bp = inzet * (10000 - RTP.blackjack) + pp * (10000 - RTP_SOORT.blackjack.pp) + t213 * (10000 - RTP_SOORT.blackjack.t213);
    const d = inzet + pp + t213;
    return { motorInzet: inzet, motorKeuze: { pp, t213 }, debet: d, nodig: d, bp };
  }
  if (spel === 'holdem') {
    // ante; meespelen kost 2 × ante: dat moet er bij de start al zijn (07 §2.10)
    return { motorInzet: inzet, motorKeuze: {}, debet: inzet, nodig: 3 * inzet, bp: inzet * (10000 - RTP.holdem) };
  }
  if (spel === 'hoogvlieger') {
    const H = D.v1.hoogvlieger;
    const doel = keuze.doel == null ? H.standaardDoel : keuze.doel;
    if (!Number.isSafeInteger(doel) || doel < H.minUit || doel > H.maxDoel) throw fout(400, 'keuze', 'Automatisch uitstappen kan van 1,01× tot 1.000×.');
    const rtt = Number.isFinite(keuze.rtt) && keuze.rtt >= 0 && keuze.rtt < 60000 ? Math.floor(keuze.rtt) : 0;
    return { motorInzet: inzet, motorKeuze: { doel }, debet: inzet, nodig: inzet, bp: inzet * (10000 - RTP.hoogvlieger), rtt };
  }
  if (spel === 'mijnenveld') {
    const m = keuze.bommen;
    const M = D.v1.mijnenveld;
    if (!Number.isSafeInteger(m) || m < M.bommen[0] || m > M.bommen[1]) throw fout(400, 'keuze', 'Kies 1 tot 24 bommen.');
    return { motorInzet: inzet, motorKeuze: { bommen: m }, debet: inzet, nodig: inzet, bp: inzet * (10000 - RTP.mijnenveld) };
  }
  if (spel === 'suikerbaron' || spel === 'visdief' || spel === 'draak') {
    const P = D.v1[spel];
    let koop = keuze.koop == null || keuze.koop === false ? null : keuze.koop;
    const ante = keuze.ante === true;
    if (keuze.ante != null && typeof keuze.ante !== 'boolean') throw fout(400, 'keuze', 'Ante is aan of uit.');
    if (ante && !P.ante) throw fout(400, 'keuze', 'Dit spel heeft geen ante.');
    if (ante && koop !== null) throw fout(400, 'keuze', 'Ante en bonus kopen gaan niet samen.');
    let prijs = 1, rtp = RTP[spel];
    if (ante) { prijs = P.ante.prijs / 100; rtp = RTP_SOORT[spel].ante; }
    if (koop !== null) {
      if (spel === 'draak') {
        if (koop !== 'fs' && koop !== 'munten') throw fout(400, 'keuze', 'Kopen kan met gratis spins of munten.');
        prijs = P.koop[koop]; rtp = RTP_SOORT.draak[koop];
      } else {
        if (koop !== true) throw fout(400, 'keuze', 'Kopen is aan of uit.');
        prijs = spel === 'suikerbaron' ? P.koopPrijs : P.koop.prijs; rtp = RTP_SOORT[spel].koop;
      }
    }
    const d = Math.round(inzet * prijs);
    const mk = spel === 'draak' ? { koop } : { koop: koop === true };
    if (ante) mk.ante = true;
    return { motorInzet: inzet, motorKeuze: mk, debet: d, nodig: d, bp: d * (10000 - rtp) };
  }
  if (spel === 'kraslot') return { motorInzet: inzet, motorKeuze: {}, debet: inzet, nodig: inzet, bp: inzet * (10000 - RTP.kraslot) };
  if (spel === 'videopoker') return { motorInzet: inzet, motorKeuze: {}, debet: inzet, nodig: inzet, bp: inzet * (10000 - RTP.videopoker) };
  throw fout(400, 'spel', 'Dat spel bestaat niet.');
}
// welke maxInzet geldt voor de hoofdinzet van een spel
function sleutelVan(spel) { return spel; }

// verdeling over wit (bank) en zwart volgens de betaalkeuze: automatisch eerst zwart, dan wit
function verdeel(bedrag, betaal, saldo) {
  if (betaal === 'wit') return { wit: bedrag, zwart: 0, ok: saldo.wit >= bedrag };
  if (betaal === 'zwart') return { wit: 0, zwart: bedrag, ok: saldo.zwart >= bedrag };
  const zwart = Math.min(saldo.zwart, bedrag);
  return { wit: bedrag - zwart, zwart, ok: saldo.wit >= bedrag - zwart };
}
// deel van `bedrag` dat wit is, in de verhouding wit / totaal; naar beneden (kleur: nooit meer wit dan je wit inzette)
function witDeel(bedrag, wit, totaal) {
  if (!totaal) return 0;
  return Number(BigInt(bedrag) * BigInt(wit) / BigInt(totaal));
}

// aantal tonen-stappen van een afgeronde ronde (slots met bonus: 1 + gratis spins)
function eindVan(t) {
  const s = t && t.stappen;
  if (!s || typeof s !== 'object') return 1;
  let n = 1;
  for (const k of ['bonus', 'gratis', 'munten']) if (s[k] && Array.isArray(s[k].stappen)) n += s[k].stappen.length;
  return Math.min(n, 60000);
}

// ---------------------------------------------------------------- eigen grenzen (07 §7, advies 07)
const GRENS_SLEUTELS = ['verlies', 'inzet', 'speeltijd', 'herinnering'];
// alles wat ontbreekt is de standaard: verlies 0,5 × I(r), herinnering 60 min, de rest geen eigen grens (null)
function grensWaarde(lim, sleutel, standaardVerlies) {
  if (lim && Object.prototype.hasOwnProperty.call(lim, sleutel)) return lim[sleutel];
  if (sleutel === 'verlies') return standaardVerlies;
  if (sleutel === 'herinnering') return HERINNERING_STANDAARD;
  return null;
}
// strenger of gelijk: kleiner (null = geen grens = oneindig)
function strenger(nieuw, oud) {
  if (nieuw === null) return oud === null;
  if (oud === null) return true;
  return nieuw <= oud;
}
// wat er nu geldt, met wachtende ruimere waarden die hun 24 uur gehad hebben
function grenzenNu(sp, nu) {
  const lim = Object.assign({}, json(sp.limieten) || {});
  let wacht = json(sp.limieten_vanaf) || null;
  let veranderd = false;
  if (wacht && wacht.vanaf <= nu) {
    Object.assign(lim, wacht.waarden);
    wacht = null;
    veranderd = true;
  }
  return { lim, wacht, veranderd };
}
function grenzenVoorBrowser(g, standaardVerlies) {
  const uit = {};
  for (const k of GRENS_SLEUTELS) uit[k] = grensWaarde(g.lim, k, standaardVerlies);
  return { nu: uit, wacht: g.wacht ? { waarden: g.wacht.waarden, vanaf: g.wacht.vanaf } : null };
}

// 18+ uit geboortemaand en -jaar, op de klok van de server (07 §7, FEITEN §4)
function eisLeeftijd(acc, nu) {
  if (!acc || !magVanaf(acc.geboren, 18, new Date(nu))) throw fout(403, 'leeftijd', 'Het casino is voor 18 jaar en ouder.');
}

// ---------------------------------------------------------------- de fabriek
/*
 * maak({ db, sleutel (Buffer 32, OW_CASINO_SLEUTEL), log }) → functies voor routes en taak. Elke functie krijgt `nu` mee.
 * acc = { id, geboren, tier, tier_tot } (req.account of uit de database).
 */
function maak({ db, sleutel, log }) {
  if (!db) throw new Error('casino zonder database');
  if (!Buffer.isBuffer(sleutel) || sleutel.length !== 32) throw new Error('OW_CASINO_SLEUTEL moet 32 bytes zijn');
  const pool = db.pool || db;
  const q = (c, sql, p) => rijen(c, sql, p);

  // Transactie in READ COMMITTED: alle casinoverzoeken van één account lopen al na elkaar op de rij in `tegoed`; zonder
  // gaplocks blokkeren rondes van verschillende spelers elkaar niet op de indexen van casino_ronde en casino_zaad.
  // Deadlock of lock-timeout: opnieuw (zoals db/tx.js), hooguit 5 keer.
  async function metSlot(accountId, nu, fn) {
    for (let poging = 0; ; poging++) {
      const c = await pool.getConnection();
      try {
        await c.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
        await c.beginTransaction();
        try {
          const uit = await fn(c, await tegoed.slot(c, accountId, nu));
          await c.commit();
          return uit;
        } catch (e) {
          try { await c.rollback(); } catch (e2) { /* verbinding al weg */ }
          throw e;
        }
      } catch (e) {
        if (HERHAALBAAR.has(e.errno) && poging < 5) { await new Promise(r => setTimeout(r, 20 * (poging + 1) + crypto.randomInt(20))); continue; }
        throw e;
      } finally {
        c.release();
      }
    }
  }

  // ------------------------------------------------ zaden
  async function nieuwZaad(c, accountId, soort, klant, nu) {
    const hex = crypto.randomBytes(32).toString('hex');
    const enc = versleutel(sleutel, hex);
    const r = await q(c, `INSERT INTO casino_zaad (account_id, server_zaad, zaad_hash, klant_zaad, nonce, soort, gemaakt_op)
      VALUES (?, ?, ?, ?, 0, ?, ?)`, [accountId, enc, RNG.zaadHash(hex), klant, soort, new Date(nu)]);
    return { id: Number(r.insertId), zaad_hash: RNG.zaadHash(hex), klant_zaad: klant, nonce: 0, soort, server_zaad: enc };
  }
  // actief en volgend zaad, vergrendeld; maakt ze als ze er niet zijn (eerste klantzaad: 16 hex uit crypto)
  async function zaden(c, accountId, nu) {
    const r = await q(c, `SELECT id, server_zaad, zaad_hash, klant_zaad, nonce, soort FROM casino_zaad
      WHERE account_id = ? AND soort IN ('actief','volgend') FOR UPDATE`, [accountId]);
    let actief = r.find(x => x.soort === 'actief'), volgend = r.find(x => x.soort === 'volgend');
    if (!actief) actief = await nieuwZaad(c, accountId, 'actief', crypto.randomBytes(8).toString('hex'), nu);
    if (!volgend) volgend = await nieuwZaad(c, accountId, 'volgend', '', nu);
    return { actief: Object.assign({}, actief, { id: Number(actief.id), nonce: Number(actief.nonce) }), volgend };
  }
  async function zaadInfo(c, zaadId) {
    const r = await q(c, 'SELECT id, zaad_hash, klant_zaad, nonce, soort FROM casino_zaad WHERE id = ?', [zaadId]);
    return r.length ? { id: Number(r[0].id), hash: r[0].zaad_hash, klant_zaad: r[0].klant_zaad } : null;
  }
  async function zaadHex(c, zaadId) {
    const r = await q(c, 'SELECT server_zaad FROM casino_zaad WHERE id = ?', [zaadId]);
    if (!r.length) throw new Error('zaad weg');
    return ontsleutel(sleutel, r[0].server_zaad);
  }

  // ------------------------------------------------ rondes lezen en tonen
  function rijNaar(r) {
    return {
      account_id: Number(r.account_id), ronde_id: r.ronde_id, spel: r.spel, motor: Number(r.motor), zaad_id: Number(r.zaad_id),
      nonce: Number(r.nonce), verzoek_hash: r.verzoek_hash, soort: r.soort,
      inzet: getal(r.inzet), inzet_wit: getal(r.inzet_wit), inzet_zwart: getal(r.inzet_zwart),
      uit: getal(r.uit), uit_wit: getal(r.uit_wit), uit_zwart: getal(r.uit_zwart), x: r.x == null ? null : Number(r.x),
      keuze: json(r.keuze), acties: json(r.acties) || [], stap: Number(r.stap), getoond_stap: Number(r.getoond_stap),
      eind: Number(r.eind), toestand: json(r.toestand), antwoord: r.antwoord, status: r.status,
      saldo_wit_na: getal(r.saldo_wit_na), saldo_zwart_na: getal(r.saldo_zwart_na), t: ms(r.t), klaar_op: ms(r.klaar_op)
    };
  }
  const KOL = `account_id, ronde_id, spel, motor, zaad_id, nonce, verzoek_hash, soort, inzet, inzet_wit, inzet_zwart, uit, uit_wit,
    uit_zwart, x, keuze, acties, stap, getoond_stap, eind, toestand, antwoord, status, saldo_wit_na, saldo_zwart_na, t, klaar_op`;
  async function leesRonde(c, accountId, rondeId, slot) {
    const r = await q(c, `SELECT ${KOL} FROM casino_ronde WHERE account_id = ? AND ronde_id = ?${slot ? ' FOR UPDATE' : ''}`, [accountId, rondeId]);
    return r.length ? rijNaar(r[0]) : null;
  }

  // de ronde opnieuw spelen uit zaad, nonce, motor, inzet, keuze en acties (voor een bekeken ronde zonder bewaard antwoord)
  async function herbouw(c, row) {
    const M = motorVan(row.spel, row.motor), P = params(row.spel, row.motor, row.keuze.in);
    const hex = await zaadHex(c, row.zaad_id);
    const klant = (await q(c, 'SELECT klant_zaad FROM casino_zaad WHERE id = ?', [row.zaad_id]))[0].klant_zaad;
    const r = () => stroom(hex, klant, row.nonce);
    let t = M.start(r(), P, row.keuze.in, row.keuze.k);
    for (const a of row.acties) t = a.a && a.a.afronden ? M.afronden(t, r()) : M.actie(t, a.a, r());
    return t;
  }

  async function zichtVan(c, row, nu) {
    const M = motorVan(row.spel, row.motor);
    if (row.status === 'open') {
      const z = M.zicht(row.toestand.m);
      if (row.spel === 'hoogvlieger') Object.assign(z, { t_start: row.toestand.hv.t_start, w: row.toestand.hv.w, t_srv: nu });
      return z;
    }
    if (row.antwoord) return pakUit(row.antwoord);
    return M.zicht(await herbouw(c, row));
  }

  async function nogTeZien(c, accountId) {
    const r = await q(c, 'SELECT CAST(COALESCE(SUM(uit), 0) AS CHAR) AS s FROM casino_ronde WHERE account_id = ? AND te_zien = 1', [accountId]);
    return getal(r[0].s);
  }

  async function maakRonde(c, row, saldo, nu, zaad, nts) {
    const z = zaad || await zaadInfo(c, row.zaad_id);
    return {
      ronde_id: row.ronde_id, spel: row.spel, motor: row.spel + '@' + row.motor, soort: row.soort, status: row.status,
      stap: row.stap, zicht: await zichtVan(c, row, nu), stappen: row.eind, getoond: row.getoond_stap,
      inzet: row.inzet, uit: row.status === 'open' ? null : row.uit, x: row.status === 'open' ? null : row.x,
      tegoed: { wit: saldo.bank, zwart: saldo.zwart }, nog_te_zien: nts != null ? nts : await nogTeZien(c, row.account_id),
      zaad: z ? { id: z.id, hash: z.hash, klant_zaad: z.klant_zaad, nonce: row.nonce } : null, t: row.t
    };
  }

  // ------------------------------------------------ toegang
  async function speler(c, accountId, slot) {
    const r = await q(c, `SELECT account_id, bevestigd_op, pauze_tot, uit_sinds, limieten, limieten_vanaf, punten, kaart, kaart_stand, favorieten,
      voorkeur, stempels, rad_dag, tempo, gratis_kras FROM casino_speler WHERE account_id = ?${slot ? ' FOR UPDATE' : ''}`, [accountId]);
    return r.length ? r[0] : null;
  }
  // controles voor een nieuwe ronde (ook het rad); geeft de casino_speler-rij (vergrendeld)
  async function eisToegang(c, acc, t, nu) {
    eisLeeftijd(acc, nu);
    const sp = await speler(c, acc.id, true);
    eisOpen(sp, nu);
    if (!sp || !sp.bevestigd_op) throw fout(409, 'bevestig', 'Lees eerst de uitleg bij de ingang van het casino.');
    if (t.rang < VANAF_RANG) throw fout(409, 'rang', 'Het casino gaat open vanaf Loopjongen.');
    return sp;
  }
  // casino uit of pauze: geen nieuwe ronde en geen geld erbij in een lopende ronde
  function eisOpen(sp, nu) {
    if (sp && sp.uit_sinds) throw fout(409, 'uit', 'Je hebt het casino uitgezet. Weer aanzetten kan via hulp.', { sinds: ms(sp.uit_sinds) });
    if (sp && sp.pauze_tot && ms(sp.pauze_tot) > nu) throw fout(409, 'pauze', 'Je casino is dicht tot het einde van je pauze.', { tot: ms(sp.pauze_tot) });
  }
  /*
   * Eigen grenzen en de harde grenzen van de dag (07 §5.3 en §7). g = grenzenNu, lim = limieten, dag = dagRij. o:
   *   nieuw    een nieuwe ronde (ook gratis kraslot en rad): dagwinst (alleen met geld) en speeltijd
   *   geld     er gaat geld in: inzet per ronde en verlies per dag
   *   inzet    wat deze ronde in totaal hooguit kost (tegen de eigen grens per ronde)
   *   verlies  wat er na dit verzoek in open rondes staat (die kan je nog verliezen), bovenop het netto verlies van vandaag
   */
  function eisGrenzen(g, lim, dag, o) {
    const sv = lim.eigenVerliesStandaard;
    if (o.geld) {
      const eigenInzet = grensWaarde(g.lim, 'inzet', sv);
      if (eigenInzet !== null && o.inzet > eigenInzet) {
        throw fout(409, 'limiet', `Je eigen grens is ${euro(eigenInzet)} per ronde.`, { max: eigenInzet, grens: 'eigen' });
      }
      const netto = dag.uit - dag.ingezet;
      if (o.nieuw && netto >= lim.dagWinst) throw fout(409, 'dagwinst_vol', 'Je hebt vandaag het meeste gewonnen wat kan. Morgen om 05:00 kun je weer spelen.', { grens: lim.dagWinst });
      const verlies = -netto + o.verlies;
      if (verlies > lim.dagVerlies) throw fout(409, 'dagverlies_vol', 'Je kunt vandaag niet meer verliezen. Morgen om 05:00 kun je weer spelen.', { grens: lim.dagVerlies });
      const eigenVerlies = grensWaarde(g.lim, 'verlies', sv);
      if (eigenVerlies !== null && verlies > eigenVerlies) {
        throw fout(409, 'dagverlies_vol', `Je eigen verliesgrens is ${euro(eigenVerlies)} per dag.`, { grens: eigenVerlies, eigen: true });
      }
    }
    if (o.nieuw) {
      const eigenTijd = grensWaarde(g.lim, 'speeltijd', sv);
      if (eigenTijd !== null && dag.speeltijd_s >= eigenTijd * 60) {
        throw fout(409, 'speeltijd', 'Je speeltijd voor vandaag zit erop.', { grens: eigenTijd });
      }
    }
  }
  // Geld erbij in een lopende ronde (verdubbelen, splitsen): pauze, uit, inzet per ronde en verlies per dag gelden ook nu.
  // Hold'em meespelen niet: dat geld moest bij de start al opzij staan en telde toen mee voor beide grenzen (07 §2.10).
  // De ronde zelf afmaken (kaart, pas, uitstappen, uitbetalen) kan altijd.
  async function eisGeldErbij(c, acc, t, row, tNieuw, nu) {
    if (row.spel === 'holdem') return;
    const sp = await speler(c, acc.id, true);
    eisOpen(sp, nu);
    const lim = limieten(acc, t.rang, nu, sp);
    const dag = await dagRij(c, acc.id, nu);
    const ander = await q(c, `SELECT CAST(COALESCE(SUM(inzet), 0) AS CHAR) AS s FROM casino_ronde
      WHERE account_id = ? AND open_slot = 1 AND ronde_id <> ?`, [acc.id, row.ronde_id]);
    eisGrenzen(grenzenNu(sp || {}, nu), lim, dag, { geld: true, inzet: tNieuw.inzet, verlies: getal(ander[0].s) + tNieuw.inzet });
  }

  async function dagRij(c, accountId, nu) {
    const r = await q(c, `SELECT ingezet_wit, ingezet_zwart, uit_wit, uit_zwart, verwacht_bp, punten, rondes, speeltijd_s
      FROM casino_speler_dag WHERE account_id = ? AND dag = ?`, [accountId, TIJD.dag(nu)]);
    const x = r[0] || {};
    const n = k => (x[k] == null ? 0 : getal(x[k]));
    return { ingezet: n('ingezet_wit') + n('ingezet_zwart'), uit: n('uit_wit') + n('uit_zwart'), verwacht_bp: n('verwacht_bp'),
      punten: n('punten'), rondes: n('rondes'), speeltijd_s: n('speeltijd_s') };
  }

  // bij een afgeronde ronde: dagtabel, punten en kaart (gratis rondes alleen gratis_uit)
  // voor = {verwacht_bp, punten, spPunten}: de dagrij en kaartpunten van vóór deze ronde, als de aanroeper ze al heeft
  async function dagBij(c, row, bp, nu, speeltijdS, voor, rang) {
    const dag = TIJD.dag(nu);
    if (row.soort === 'gratis') {
      await q(c, `INSERT INTO casino_speler_dag (account_id, dag, gratis_uit) VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE gratis_uit = gratis_uit + VALUES(gratis_uit)`, [row.account_id, dag, row.uit]);
      await q(c, `INSERT INTO casino_spel_dag (account_id, dag, spel, gratis_rondes, gratis_uit) VALUES (?, ?, ?, 1, ?)
        ON DUPLICATE KEY UPDATE gratis_rondes = gratis_rondes + 1, gratis_uit = gratis_uit + VALUES(gratis_uit)`,
      [row.account_id, dag, row.spel, row.uit]);
      return;
    }
    // per spel en speldag (statistieken, uitdagingen): zelfde transactie, zelfde bedragen als de ronde
    await q(c, `INSERT INTO casino_spel_dag (account_id, dag, spel, rondes, ingezet_wit, ingezet_zwart, uit_wit, uit_zwart, verwacht_bp,
        meer, grootste) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE rondes = rondes + 1, ingezet_wit = ingezet_wit + VALUES(ingezet_wit),
        ingezet_zwart = ingezet_zwart + VALUES(ingezet_zwart), uit_wit = uit_wit + VALUES(uit_wit), uit_zwart = uit_zwart + VALUES(uit_zwart),
        verwacht_bp = verwacht_bp + VALUES(verwacht_bp), meer = meer + VALUES(meer), grootste = GREATEST(grootste, VALUES(grootste))`,
    [row.account_id, dag, row.spel, row.inzet_wit, row.inzet_zwart, row.uit_wit, row.uit_zwart, bp, row.uit > row.inzet ? 1 : 0,
      Math.max(0, row.uit - row.inzet)]);
    await q(c, `INSERT INTO casino_speler_dag (account_id, dag, ingezet_wit, ingezet_zwart, uit_wit, uit_zwart, verwacht_bp,
        verwacht_verlies, rondes, speeltijd_s) VALUES (?, ?, ?, ?, ?, ?, ?, FLOOR(? / 10000), 1, ?)
      ON DUPLICATE KEY UPDATE ingezet_wit = ingezet_wit + VALUES(ingezet_wit), ingezet_zwart = ingezet_zwart + VALUES(ingezet_zwart),
        uit_wit = uit_wit + VALUES(uit_wit), uit_zwart = uit_zwart + VALUES(uit_zwart), verwacht_bp = verwacht_bp + VALUES(verwacht_bp),
        verwacht_verlies = FLOOR(verwacht_bp / 10000), rondes = rondes + 1, speeltijd_s = speeltijd_s + VALUES(speeltijd_s)`,
    [row.account_id, dag, row.inzet_wit, row.inzet_zwart, row.uit_wit, row.uit_zwart, bp, bp, speeltijdS || 0]);
    // casinokaart: de inzet telt gewogen met het huisvoordeel (verwacht verlies / dat van de slots) en × de factor van je
    // lidmaatschap; Mijnenveld zonder open vakje (inzet terug) telt niet
    if (row.inzet > 0 && bp > 0) {
      const a = (await q(c, 'SELECT tier, tier_tot FROM accounts WHERE id = ?', [row.account_id]))[0];
      const erbij = D.kaartTelt(bp, tierNu(a, nu));
      const ks = await q(c, 'SELECT kaart_stand FROM casino_speler WHERE account_id = ? FOR UPDATE', [row.account_id]);
      if (ks.length) {
        const stand = getal(ks[0].kaart_stand) + erbij;
        // de kaart gaat nooit omlaag; de drempels schalen met je rang (D.kaartDrempel)
        const r = rang != null ? rang : await rangVan(c, row.account_id);
        await q(c, 'UPDATE casino_speler SET kaart_stand = ?, kaart = GREATEST(kaart, ?) WHERE account_id = ?', [stand, D.kaartVan(stand, r), row.account_id]);
      }
    }
    // punten: 1 per 0,01 U verwacht verlies, hooguit 30 per dag (07 §3.3)
    if (bp > 0) {
      const d = voor ? { verwacht_bp: voor.verwacht_bp + bp, punten: voor.punten }
        : (await q(c, 'SELECT verwacht_bp, punten FROM casino_speler_dag WHERE account_id = ? AND dag = ?', [row.account_id, dag]))[0];
      const U = Math.floor(E.U(rang));
      const doel = Math.min(PUNTEN_PER_DAG, Math.floor(getal(d.verwacht_bp) / (100 * U)));
      const erbij = doel - Number(d.punten);
      if (erbij > 0) {
        await q(c, 'UPDATE casino_speler_dag SET punten = punten + ? WHERE account_id = ? AND dag = ?', [erbij, row.account_id, dag]);
        const p = (voor ? voor.spPunten : Number((await q(c, 'SELECT punten FROM casino_speler WHERE account_id = ?', [row.account_id]))[0].punten)) + erbij;
        await q(c, 'UPDATE casino_speler SET punten = ? WHERE account_id = ?', [p, row.account_id]);
      }
    }
  }

  // ------------------------------------------------ geld van een ronde
  // saldo is wat deze ronde als stand bijhoudt (in dezelfde transactie, tegoed vergrendeld); het tegoed gaat via de gewone
  // weg van lib/boek.js (verschuifCasino: zelfde controles op nul en plafond als een boeking), met het verschil
  async function zetSaldo(c, accountId, saldo, nu) {
    if (saldo.bank < 0 || saldo.zwart < 0) throw fout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor.');
    const nu0 = (await q(c, 'SELECT bank, zwart FROM tegoed WHERE account_id = ? FOR UPDATE', [accountId]))[0];
    await verschuifCasino(c, accountId, { bank: saldo.bank - getal(nu0.bank), zwart: saldo.zwart - getal(nu0.zwart) }, { t: nu });
  }

  // een ronde die net klaar is: uitbetalen in de kleuren van de inzet, dagtabel bijwerken, rij bijwerken
  async function rekenAf(c, row, t, saldo, nu, extra) {
    row.status = 'klaar';
    row.uit = t.uit;
    row.uit_wit = row.inzet === 0 ? t.uit : witDeel(t.uit, row.inzet_wit, row.inzet);     // gratis: alles wit
    row.uit_zwart = row.uit - row.uit_wit;
    row.x = row.spel === 'hoogvlieger' ? (t.x == null ? 0 : t.x / 100)
      : row.inzet > 0 ? Math.floor(row.uit * 100 / row.inzet) / 100 : null;
    saldo.bank += row.uit_wit;
    saldo.zwart += row.uit_zwart;
    await zetSaldo(c, row.account_id, saldo, nu);
    row.saldo_wit_na = saldo.bank;
    row.saldo_zwart_na = saldo.zwart;
    row.eind = eindVan(t);
    row.klaar_op = nu;
    const zicht = motorVan(row.spel, row.motor).zicht(t);
    row.antwoord = pak(zicht);
    row.toestand = null;
    // verwacht verlies alleen voor wat echt gespeeld is: Mijnenveld zonder open vakje telt niet (10 §5)
    const bp = row.spel === 'mijnenveld' && t.open && t.open.length === 0 && t.uit === t.inzet ? 0 : (extra.bp || 0);
    await dagBij(c, row, bp, nu, extra.speeltijdS || 0, extra.voor || null, extra.rang);
    if (row.soort === 'gewoon') await uitdagingBij(c, row, t, nu);
  }

  // uitdagingen met een voorwaarde: teller in casino_speler_dag.uitdagingen ({id: n}); de rij is er al (dagBij)
  async function uitdagingBij(c, row, t, nu) {
    const dag = TIJD.dag(nu);
    for (const u of kiesUitdagingen(dag)) {
      if (u.spel !== row.spel || !u.als || !ALS[u.als](row, t)) continue;
      const pad = '$."' + u.id + '"';
      await q(c, `UPDATE casino_speler_dag SET uitdagingen = JSON_SET(COALESCE(uitdagingen, '{}'), ?,
          COALESCE(JSON_EXTRACT(uitdagingen, ?), 0) + 1) WHERE account_id = ? AND dag = ?`, [pad, pad, row.account_id, dag]);
    }
  }

  // stand van de uitdagingen van een speldag: [{id, spel, tekst, doel, stand, klaar, opgehaald}]
  async function uitdagingStand(c, accountId, dag) {
    const per = await q(c, 'SELECT spel, rondes FROM casino_spel_dag WHERE account_id = ? AND dag = ? AND rondes > 0', [accountId, dag]);
    const d = await q(c, 'SELECT uitdagingen FROM casino_speler_dag WHERE account_id = ? AND dag = ?', [accountId, dag]);
    const tel = (d.length && json(d[0].uitdagingen)) || {};
    const op = new Set((await q(c, 'SELECT uitdaging FROM casino_uitdaging WHERE account_id = ? AND dag = ?', [accountId, dag])).map(r => r.uitdaging));
    const rondes = new Map(per.map(r => [r.spel, Number(r.rondes)]));
    return kiesUitdagingen(dag).map(u => {
      let n;
      if (u.mix) n = Array.from(rondes.keys()).filter(s => u.mix !== 'tafel' || TAFELS.has(s)).length;
      else if (u.als) n = Number(tel[u.id]) || 0;
      else n = rondes.get(u.spel) || 0;
      const stand = Math.min(u.doel, n);
      return { id: u.id, spel: u.spel, tekst: u.tekst, doel: u.doel, stand, klaar: stand >= u.doel, opgehaald: op.has(u.id) };
    });
  }

  async function schrijfRij(c, row) {
    await q(c, `UPDATE casino_ronde SET inzet = ?, inzet_wit = ?, inzet_zwart = ?, uit = ?, uit_wit = ?, uit_zwart = ?, x = ?, acties = ?,
      stap = ?, getoond_stap = ?, eind = ?, toestand = ?, antwoord = ?, status = ?, saldo_wit_na = ?, saldo_zwart_na = ?, klaar_op = ?
      WHERE account_id = ? AND ronde_id = ?`,
    [row.inzet, row.inzet_wit, row.inzet_zwart, row.uit, row.uit_wit, row.uit_zwart, row.x, JSON.stringify(row.acties), row.stap,
      row.getoond_stap, row.eind, row.toestand == null ? null : JSON.stringify(row.toestand), row.antwoord || null, row.status,
      row.saldo_wit_na, row.saldo_zwart_na, row.klaar_op == null ? null : new Date(row.klaar_op), row.account_id, row.ronde_id]);
  }

  async function rangVan(c, accountId) {
    const r = await q(c, 'SELECT rang FROM tegoed WHERE account_id = ?', [accountId]);
    return r.length ? Number(r[0].rang) : 0;
  }

  // verwacht verlies (bp) van een ronde uit wat er bewaard is
  function bpVan(row) { return row.keuze && Number.isSafeInteger(row.keuze.bp) ? row.keuze.bp : 0; }

  // Een open ronde verder brengen met een motoractie (of afronden), met de groei van de inzet en het afrekenen.
  // a = motoractie, of {afronden:true}. Geeft de nieuwe toestand.
  async function speel(c, row, saldo, a, nu, opties = {}) {
    const M = motorVan(row.spel, row.motor);
    const klant = opties.klant || (await q(c, 'SELECT klant_zaad FROM casino_zaad WHERE id = ?', [row.zaad_id]))[0].klant_zaad;
    const hex = opties.hex || await zaadHex(c, row.zaad_id);
    const r = () => stroom(hex, klant, row.nonce);
    let t;
    try {
      t = a.afronden ? M.afronden(row.toestand.m, r()) : M.actie(row.toestand.m, a, r());
    } catch (e) {
      if (e && e.code) throw fout(409, e.code === 'stap' ? 'stap' : 'actie', 'Dat kan nu niet.');
      throw e;
    }
    // de inzet groeide (verdubbelen, splitsen, meespelen): in dezelfde verhouding wit en zwart afschrijven
    const erbij = t.inzet - row.inzet;
    // geld erbij in een lopende ronde is een nieuwe inzet: dezelfde grenzen als bij de start (alleen als de speler zelf kiest)
    if (erbij > 0 && opties.eisGroei) await opties.eisGroei(row, t, erbij);
    if (erbij > 0) {
      const witNieuw = witDeel(t.inzet, row.inzet_wit, row.inzet);
      const dw = witNieuw - row.inzet_wit, dz = erbij - dw;
      if (saldo.bank < dw || saldo.zwart < dz) throw fout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor.');
      saldo.bank -= dw;
      saldo.zwart -= dz;
      row.inzet = t.inzet;
      row.inzet_wit += dw;
      row.inzet_zwart += dz;
      await zetSaldo(c, row.account_id, saldo, nu);
    }
    row.acties.push(Object.assign({ stap: row.stap + 1, a, t: nu }, opties.h ? { h: opties.h } : {}));
    row.stap += 1;
    if (t.status === 'klaar') {
      await rekenAf(c, row, t, saldo, nu, { bp: bpVan(row), rang: opties.rang != null ? opties.rang : await rangVan(c, row.account_id) });
    } else {
      row.toestand = Object.assign({}, row.toestand, { m: t });
      row.saldo_wit_na = saldo.bank;
      row.saldo_zwart_na = saldo.zwart;
    }
    await schrijfRij(c, row);
    return t;
  }

  // Hoogvlieger: sluit de vlucht als de klok dat zegt (automatisch op het doel, of geknald en het venster voorbij)
  async function hvBij(c, row, saldo, nu) {
    if (row.spel !== 'hoogvlieger' || row.status !== 'open') return false;
    if (!hvKlaar(row.toestand.m, row.toestand.hv, nu)) return false;
    await speel(c, row, saldo, { afronden: true }, nu);
    return true;
  }

  // gezien: [[ronde_id, tot]] → getoond_stap; volledig bekeken rondes houden geen antwoord meer
  async function verwerkGezien(c, accountId, gezien) {
    if (!Array.isArray(gezien)) return;
    for (const g of gezien.slice(0, 20)) {
      if (!Array.isArray(g) || typeof g[0] !== 'string' || !ULID.test(g[0]) || !Number.isSafeInteger(g[1]) || g[1] < 0) continue;
      await q(c, `UPDATE casino_ronde SET getoond_stap = LEAST(eind, GREATEST(getoond_stap, ?)),
        antwoord = IF(LEAST(eind, GREATEST(getoond_stap, ?)) >= eind, NULL, antwoord)
        WHERE account_id = ? AND ronde_id = ? AND status = 'klaar'`, [g[1], g[1], accountId, g[0]]);
    }
  }

  // ------------------------------------------------ limieten
  // limieten van rang, lidmaatschap en casinokaart (sp = casino_speler-rij; zonder rij Basis)
  function limieten(acc, rang, nu, sp) { return D.limieten(Math.max(rang, 0), tierNu(acc, nu), sp ? Number(sp.kaart) || 0 : 0); }
  // stand van de kaart voor de browser: waar je staat en wat er nog nodig is voor het volgende niveau
  // rang: drempels voor jouw rang; draai = de grens die echt geldt (hoogste van rang en kaart, zonder lidmaatschap);
  // rangDraai: wat je rang al geeft (een niveau daaronder: "je rang geeft al meer")
  function kaartInfo(sp, rang) {
    const stand = sp ? getal(sp.kaart_stand) : 0;
    const k = Math.max(sp ? Number(sp.kaart) || 0 : 0, D.kaartVan(stand, rang)), vol = D.KAART[k + 1] || null;
    const rd = D.RANG_DRAAI[Math.max(0, Math.min(D.RANG_DRAAI.length - 1, rang | 0))];
    // als objecten: een lijst losse getallen (met 0 voor Basis) leest als kaarten in een antwoord (casino-geheim)
    const drempels = D.KAART.map((x, i) => ({ id: x.id, vanaf: D.kaartDrempel(i, rang) }));
    return { niveau: k, naam: D.KAART[k].naam, stand, draai: Math.max(rd, D.KAART[k].draai) * 100, kaartDraai: D.KAART[k].draai * 100,
      rangDraai: rd * 100, drempels,
      volgende: vol ? { niveau: k + 1, naam: vol.naam, vanaf: drempels[k + 1].vanaf, nog: Math.max(0, drempels[k + 1].vanaf - stand), draai: Math.max(rd, vol.draai) * 100,
        meer: vol.draai > rd } : null };
  }

  // ------------------------------------------------ POST /ronde
  /*
   * b = {ronde_id, spel, motor, inzet, keuze, betaal, gezien}. Geeft {ronde, herhaald}.
   */
  async function ronde(acc, b, nu) {
    b = b || {};
    const id = b.ronde_id;
    if (typeof id !== 'string' || !ULID.test(id)) throw fout(400, 'ronde_id', 'Dit verzoek mist een geldige rondecode.');
    const spel = b.spel;
    if (!SPELLEN.includes(spel)) throw fout(400, 'spel', 'Dat spel bestaat niet.');
    const betaal = b.betaal == null ? 'auto' : b.betaal;
    if (!BETAAL.includes(betaal)) throw fout(400, 'betaal', 'Kies wit, zwart of automatisch.');
    const hash = verzoekHash('casino/ronde', { spel, motor: b.motor, inzet: b.inzet, keuze: b.keuze, betaal });

    return metSlot(acc.id, nu, async (c, t) => {
      const saldo = { bank: t.bank, zwart: t.zwart };
      const al = await leesRonde(c, acc.id, id, true);
      if (al) {
        if (!Buffer.from(al.verzoek_hash).equals(hash)) throw fout(409, 'id_anders', 'Deze rondecode is al voor iets anders gebruikt.');
        eisLeeftijd(acc, nu);
        await verwerkGezien(c, acc.id, b.gezien);
        if (al.spel === 'hoogvlieger') await hvBij(c, al, saldo, nu);
        return { ronde: await maakRonde(c, al, saldo, nu), herhaald: true };
      }
      if (Math.abs(ulidTijd(id) - nu) > VERLOPEN_MS) throw fout(409, 'verlopen', 'Je draai is niet doorgegaan. Er is niets afgeschreven.');
      await verwerkGezien(c, acc.id, b.gezien);
      const sp = await eisToegang(c, acc, t, nu);

      const versie = Number(String(MOT.HUIDIG[spel]).split('@')[1]);
      if (b.motor != null && b.motor !== MOT.HUIDIG[spel] && b.motor !== versie) {
        throw fout(409, 'motor_oud', 'Er is een nieuwe versie van dit spel. Laad de pagina opnieuw.');
      }

      // open rondes: één per spel; geen nieuwe ronde terwijl er een vlucht in de lucht is
      // open rondes en afgeronde die nog niet bekeken zijn, in één keer
      const lijst = (await q(c, `SELECT ${KOL} FROM casino_ronde WHERE account_id = ? AND open_slot = 1
        UNION ALL SELECT ${KOL} FROM casino_ronde WHERE account_id = ? AND te_zien = 1`, [acc.id, acc.id])).map(rijNaar);
      const open = lijst.filter(o => o.status === 'open');
      const teZien = lijst.filter(o => o.status === 'klaar');
      for (const o of open) await hvBij(c, o, saldo, nu);
      const nogOpen = open.filter(o => o.status === 'open');
      const zelfde = nogOpen.find(o => o.spel === spel);
      if (zelfde) {
        throw fout(409, 'open_ronde', 'Je hebt in dit spel nog een ronde open.', { ronde: await maakRonde(c, zelfde, saldo, nu) });
      }
      if (nogOpen.some(o => o.spel === 'hoogvlieger')) throw fout(409, 'ronde_actief', 'Je vlucht bij Hoogvlieger loopt nog.');

      const lim = limieten(acc, t.rang, nu, sp);
      let gratisWaarde = null;
      const inz = bepaalInzet(spel, b.inzet, b.keuze, lim);
      let kras = json(sp.gratis_kras) || [];
      if (inz.gratis) {
        if (!kras.length) throw fout(409, 'geen_gratis', 'Je hebt geen gratis kraslot.');
        gratisWaarde = kras[0];
        kras = kras.slice(1);
        inz.motorKeuze = { waarde: gratisWaarde };
      }

      // eigen grenzen, dagwinst en dagverlies (gratis rondes tellen niet mee voor geld, wel voor speeltijd)
      const g = grenzenNu(sp, nu);
      const dag = await dagRij(c, acc.id, nu);
      eisGrenzen(g, lim, dag, inz.gratis ? { nieuw: true } : {
        nieuw: true, geld: true,
        // inzet per ronde: wat deze ronde hooguit kost (Hold'em: ante plus meespelen, dat bij de start al opzij moet staan)
        inzet: Math.max(inz.debet, inz.nodig),
        verlies: nogOpen.reduce((s, o) => s + o.inzet, 0) + inz.nodig
      });

      // de rem: van start tot start (07 §2; casino-data LIMIETEN.minRondeMs)
      const tempo = json(sp.tempo) || {};
      const R = D.LIMIETEN.minRondeMs;
      const wachtMs = Math.max(tempo.a != null ? tempo.a + R.alles - nu : 0, R[spel] && tempo[spel] != null ? tempo[spel] + R[spel] - nu : 0);
      if (wachtMs > 0) throw fout(409, 'te_snel', 'Rustig aan, de vorige ronde loopt nog.', { wacht_ms: Math.ceil(wachtMs) });

      // geld: wat er nodig is moet er zijn in de gekozen kleur(en); afschrijven wat de motor inzet
      const nodig = verdeel(inz.nodig, betaal, { wit: saldo.bank, zwart: saldo.zwart });
      if (!nodig.ok) throw fout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor.');
      const deel = verdeel(inz.debet, betaal, { wit: saldo.bank, zwart: saldo.zwart });

      // zaad en motor
      const z = await zaden(c, acc.id, nu);
      const nonce = z.actief.nonce + 1;
      await q(c, 'UPDATE casino_zaad SET nonce = ? WHERE id = ?', [nonce, z.actief.id]);
      const hex = ontsleutel(sleutel, z.actief.server_zaad);
      const M = motorVan(spel, versie), P = params(spel, versie, inz.motorInzet);
      let mt;
      try {
        mt = M.start(stroom(hex, z.actief.klant_zaad, nonce), P, inz.motorInzet, inz.motorKeuze);
      } catch (e) {
        if (e && e.code) throw fout(e.code === 'beide_kanten' ? 409 : 400, e.code === 'beide_kanten' ? 'beide_kanten' : 'keuze', 'Die keuze kan niet.');
        throw e;
      }
      if (mt.inzet !== inz.debet) throw new Error(`inzet van de motor (${mt.inzet}) is niet wat er afgaat (${inz.debet})`);

      saldo.bank -= deel.wit;
      saldo.zwart -= deel.zwart;
      const row = {
        account_id: acc.id, ronde_id: id, spel, motor: versie, zaad_id: z.actief.id, nonce, verzoek_hash: hash,
        soort: inz.gratis ? 'gratis' : 'gewoon', inzet: mt.inzet, inzet_wit: deel.wit, inzet_zwart: deel.zwart,
        uit: 0, uit_wit: 0, uit_zwart: 0, x: null, keuze: { in: inz.motorInzet, k: inz.motorKeuze, bp: inz.bp, betaal },
        acties: [], stap: 0, getoond_stap: 0, eind: 1, toestand: null, antwoord: null, status: 'open',
        saldo_wit_na: saldo.bank, saldo_zwart_na: saldo.zwart, t: nu, klaar_op: null
      };

      // speeltijd: tijd sinds de vorige start, als die kort geleden was
      const speeltijdS = tempo.a != null && nu - tempo.a <= SPEELTIJD_GAT_MS ? Math.floor((nu - tempo.a) / 1000) : 0;
      if (!inz.gratis) {
        tempo.a = nu;
        if (R[spel]) tempo[spel] = nu;
      }
      await q(c, 'UPDATE casino_speler SET tempo = ?, gratis_kras = ?, limieten = ?, limieten_vanaf = ? WHERE account_id = ?',
        [JSON.stringify(tempo), JSON.stringify(kras), JSON.stringify(g.lim), g.wacht ? JSON.stringify(g.wacht) : null, acc.id]);

      if (mt.status === 'klaar') {
        await rekenAf(c, row, mt, saldo, nu, { bp: inz.bp, speeltijdS, rang: t.rang,
          voor: { verwacht_bp: dag.verwacht_bp, punten: dag.punten, spPunten: Number(sp.punten) } });
      } else {
        await zetSaldo(c, acc.id, saldo, nu);
        row.toestand = { m: mt };
        if (spel === 'hoogvlieger') row.toestand.hv = { t_start: nu + HV_START_MS, w: M.venster(inz.rtt, P) };
        if (speeltijdS) {
          await q(c, `INSERT INTO casino_speler_dag (account_id, dag, speeltijd_s) VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE speeltijd_s = speeltijd_s + VALUES(speeltijd_s)`, [acc.id, TIJD.dag(nu), speeltijdS]);
        }
      }
      // oudere, niet bekeken rondes van dit spel zijn nu bekeken (09 §3.6)
      if (teZien.some(o => o.spel === spel)) {
        await q(c, `UPDATE casino_ronde SET getoond_stap = eind, antwoord = NULL WHERE account_id = ? AND spel = ? AND te_zien = 1`, [acc.id, spel]);
      }
      // hvBij kan hierboven een vlucht afgesloten hebben: die telt dan ook mee als nog te zien
      const nts = teZien.filter(o => o.spel !== spel).reduce((x, o) => x + o.uit, 0)
        + open.filter(o => o.status === 'klaar' && o.spel !== spel).reduce((x, o) => x + o.uit, 0) + (row.status === 'klaar' ? row.uit : 0);
      await q(c, `INSERT INTO casino_ronde (account_id, ronde_id, spel, motor, zaad_id, nonce, verzoek_hash, soort, inzet, inzet_wit, inzet_zwart,
          uit, uit_wit, uit_zwart, x, keuze, acties, stap, getoond_stap, eind, toestand, antwoord, status, saldo_wit_na, saldo_zwart_na, t, klaar_op)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [row.account_id, row.ronde_id, row.spel, row.motor, row.zaad_id, row.nonce, row.verzoek_hash, row.soort, row.inzet, row.inzet_wit,
        row.inzet_zwart, row.uit, row.uit_wit, row.uit_zwart, row.x, JSON.stringify(row.keuze), JSON.stringify(row.acties), row.stap,
        row.getoond_stap, row.eind, row.toestand == null ? null : JSON.stringify(row.toestand), row.antwoord || null, row.status,
        row.saldo_wit_na, row.saldo_zwart_na, new Date(row.t), row.klaar_op == null ? null : new Date(row.klaar_op)]);
      return {
        ronde: await maakRonde(c, row, saldo, nu, { id: z.actief.id, hash: z.actief.zaad_hash, klant_zaad: z.actief.klant_zaad }, nts),
        herhaald: false
      };
    });
  }

  // ------------------------------------------------ POST /actie
  // motoractie uit wat de browser stuurt
  function motorActie(row, b, nu) {
    const actie = b.actie;
    if (typeof actie !== 'string') throw fout(400, 'actie', 'Welke actie?');
    switch (row.spel) {
      case 'blackjack': return { soort: actie };
      case 'holdem': return { soort: actie };
      case 'mijnenveld':
        if (actie === 'open') {
          if (!Number.isSafeInteger(b.arg)) throw fout(400, 'actie', 'Welk vakje?');
          return { soort: 'open', vak: b.arg };
        }
        return { soort: actie };
      case 'videopoker':
        if (!Number.isSafeInteger(b.arg)) throw fout(400, 'actie', 'Welke kaarten houd je vast?');
        return { soort: actie, vast: b.arg };
      case 'hoogvlieger': {
        if (actie !== 'uit') throw fout(400, 'actie', 'Bij Hoogvlieger kun je alleen uitstappen.');
        const xg = b.x_gezien;
        if (!Number.isSafeInteger(xg) || xg < 0) throw fout(400, 'actie', 'Waar stapte je uit?');
        return hvUit(row.toestand.m, row.toestand.hv, nu, xg);
      }
      default: throw fout(409, 'actie', 'Dit spel heeft geen keuzes.');
    }
  }

  async function actie(acc, b, nu) {
    b = b || {};
    const id = b.ronde_id;
    if (typeof id !== 'string' || !ULID.test(id)) throw fout(400, 'ronde_id', 'Dit verzoek mist een geldige rondecode.');
    if (!Number.isSafeInteger(b.stap) || b.stap < 1) throw fout(400, 'stap', 'Welke stap?');
    const h = verzoekHash('casino/actie', { stap: b.stap, actie: b.actie, arg: b.arg, x_gezien: b.x_gezien }).toString('hex');
    return metSlot(acc.id, nu, async (c, t) => {
      eisLeeftijd(acc, nu);
      const saldo = { bank: t.bank, zwart: t.zwart };
      const row = await leesRonde(c, acc.id, id, true);
      if (!row) throw fout(404, 'onbekend', 'Die ronde bestaat niet.');
      await hvBij(c, row, saldo, nu);
      const laatste = row.acties[row.acties.length - 1];
      if (row.status !== 'open' || b.stap !== row.stap + 1) {
        const zelfde = laatste && b.stap === row.stap && laatste.h === h;
        // Hoogvlieger: automatisch en met de hand tegelijk, of een tweede tik: de afgeronde vlucht telt
        if (zelfde || (row.spel === 'hoogvlieger' && row.status === 'klaar')) return { ronde: await maakRonde(c, row, saldo, nu), herhaald: true };
        throw fout(409, 'stap', 'Deze ronde is al verder gespeeld.', { ronde: await maakRonde(c, row, saldo, nu) });
      }
      const a = motorActie(row, b, nu);
      const eisGroei = (r, tNieuw) => eisGeldErbij(c, acc, t, r, tNieuw, nu);
      try {
        await speel(c, row, saldo, a, nu, { h, rang: t.rang, eisGroei });
      } catch (e) {
        if (e instanceof SpelFout && GROEI_FOUTEN.has(e.code)) {
          e.extra = Object.assign({}, e.extra, { ronde: await maakRonde(c, await leesRonde(c, acc.id, id, false) || row, saldo, nu) });
        }
        throw e;
      }
      return { ronde: await maakRonde(c, row, saldo, nu), herhaald: false };
    });
  }

  // ------------------------------------------------ lezen
  // GET /ronde/:id (en de wachtlus): de ronde zoals hij nu is; Hoogvlieger eerst bijwerken met de klok
  async function haal(acc, rondeId, nu) {
    if (typeof rondeId !== 'string' || !ULID.test(rondeId)) throw fout(404, 'onbekend', 'Die ronde bestaat niet.');
    return metSlot(acc.id, nu, async (c, t) => {
      const saldo = { bank: t.bank, zwart: t.zwart };
      const row = await leesRonde(c, acc.id, rondeId, true);
      if (!row) throw fout(404, 'onbekend', 'Die ronde bestaat niet.');
      await hvBij(c, row, saldo, nu);
      return maakRonde(c, row, saldo, nu);
    });
  }

  // het moment waarop de wachtlus weer moet kijken (ms), of null als de ronde niet meer wacht. Geeft nooit c of t_knal
  // terug; alleen de wachtlus gebruikt het, en die antwoordt pas als de ronde echt klaar is.
  async function wachtTot(acc, rondeId) {
    const r = await db.q(`SELECT spel, status, toestand FROM casino_ronde WHERE account_id = ? AND ronde_id = ?`, [acc.id, rondeId]);
    if (!r.length || r[0].spel !== 'hoogvlieger' || r[0].status !== 'open') return null;
    const st = json(r[0].toestand);
    return hvMoment(st.m, st.hv).op;
  }

  async function openRondes(acc, nu) {
    return metSlot(acc.id, nu, async (c, t) => {
      const saldo = { bank: t.bank, zwart: t.zwart };
      const rows = (await q(c, `SELECT ${KOL} FROM casino_ronde WHERE account_id = ? AND (status = 'open' OR te_zien = 1)
        ORDER BY t FOR UPDATE`, [acc.id])).map(rijNaar);
      const uit = [];
      for (const row of rows) { await hvBij(c, row, saldo, nu); uit.push(await maakRonde(c, row, saldo, nu)); }
      return uit;
    });
  }

  async function gezien(acc, lijst, nu) {
    return metSlot(acc.id, nu, async c => { await verwerkGezien(c, acc.id, lijst); return {}; });
  }

  async function geschiedenis(acc, spel, voor) {
    const p = [acc.id];
    let w = '';
    if (spel) { if (!MOT.SPELLEN.includes(spel)) throw fout(400, 'spel', 'Dat spel bestaat niet.'); w += ' AND spel = ?'; p.push(spel); }
    if (voor != null) { if (!Number.isSafeInteger(voor)) throw fout(400, 'voor', 'Vanaf wanneer?'); w += ' AND t < ?'; p.push(new Date(voor)); }
    const r = await db.q(`SELECT ronde_id, spel, motor, soort, status, inzet, uit, x, t FROM casino_ronde WHERE account_id = ?${w}
      ORDER BY t DESC LIMIT 50`, p);
    return r.map(x => ({
      ronde_id: x.ronde_id, spel: x.spel, motor: x.spel + '@' + x.motor, soort: x.soort, status: x.status, inzet: getal(x.inzet),
      uit: x.status === 'open' ? null : getal(x.uit), x: x.status === 'open' || x.x == null ? null : Number(x.x), t: ms(x.t)
    }));
  }

  // na onthulling van het zaad: alles om de ronde na te rekenen (09 §3.7)
  async function controle(acc, rondeId) {
    if (typeof rondeId !== 'string' || !ULID.test(rondeId)) throw fout(404, 'onbekend', 'Die ronde bestaat niet.');
    const r = await db.q(`SELECT r.ronde_id, r.spel, r.motor, r.nonce, r.inzet, r.keuze, r.acties, r.status, r.uit, z.id AS zaad_id, z.soort,
      z.onthuld, z.zaad_hash, z.klant_zaad FROM casino_ronde r JOIN casino_zaad z ON z.id = r.zaad_id
      WHERE r.account_id = ? AND r.ronde_id = ?`, [acc.id, rondeId]);
    if (!r.length) throw fout(404, 'onbekend', 'Die ronde bestaat niet.');
    const x = r[0];
    if (x.soort !== 'onthuld' || x.status !== 'klaar') {
      throw fout(409, 'nog_niet_onthuld', 'Deze ronde kun je narekenen zodra je een nieuw zaad neemt.');
    }
    const k = json(x.keuze);
    return {
      ronde_id: x.ronde_id, spel: x.spel, motor: x.spel + '@' + x.motor, zaad_id: Number(x.zaad_id), server_zaad: x.onthuld,
      hash: x.zaad_hash, klant_zaad: x.klant_zaad, nonce: Number(x.nonce), inzet: k.in, keuze: k.k,
      acties: (json(x.acties) || []).map(a => ({ stap: a.stap, a: a.a })), uit: getal(x.uit)
    };
  }

  // ------------------------------------------------ zaden
  function zaadVoorBrowser(z) {
    return { actief: { zaad_id: z.actief.id, hash: z.actief.zaad_hash, klant_zaad: z.actief.klant_zaad, nonce: z.actief.nonce },
      volgend: { hash: z.volgend.zaad_hash } };
  }
  async function zaadLees(acc, nu) {
    return metSlot(acc.id, nu, async c => {
      eisLeeftijd(acc, nu);
      const z = await zaden(c, acc.id, nu);
      const open = await q(c, "SELECT spel FROM casino_ronde WHERE account_id = ? AND status = 'open'", [acc.id]);
      return Object.assign(zaadVoorBrowser(z), { open: open.map(o => o.spel) });
    });
  }
  async function zaadWissel(acc, b, nu) {
    const klant = b && b.klant_zaad;
    if (typeof klant !== 'string' || !KLANT_ZAAD.test(klant)) throw fout(400, 'klant_zaad', 'Je zaad is 4 tot 32 letters, cijfers, - of _.');
    return metSlot(acc.id, nu, async c => {
      eisLeeftijd(acc, nu);
      const open = await q(c, "SELECT spel FROM casino_ronde WHERE account_id = ? AND status = 'open' FOR UPDATE", [acc.id]);
      if (open.length) throw fout(409, 'zaad_open', 'Maak eerst je open ronde af.', { open: open.map(o => o.spel) });
      const n = await q(c, "SELECT COUNT(*) AS n FROM casino_zaad WHERE account_id = ? AND soort = 'onthuld' AND onthuld_op > ?",
        [acc.id, new Date(nu - UUR)]);
      if (Number(n[0].n) >= WISSEL_PER_UUR) throw fout(429, 'te_vaak', 'Je kunt hooguit 10 keer per uur een nieuw zaad nemen.');
      const z = await zaden(c, acc.id, nu);
      const hex = ontsleutel(sleutel, z.actief.server_zaad);
      await q(c, "UPDATE casino_zaad SET soort = 'onthuld', onthuld = ?, onthuld_op = ? WHERE id = ?", [hex, new Date(nu), z.actief.id]);
      await q(c, "UPDATE casino_zaad SET soort = 'actief', klant_zaad = ?, nonce = 0 WHERE id = ?", [klant, z.volgend.id]);
      await nieuwZaad(c, acc.id, 'volgend', '', nu);
      const z2 = await zaden(c, acc.id, nu);
      return Object.assign({ onthuld: { zaad_id: z.actief.id, server_zaad: hex, hash: z.actief.zaad_hash, klant_zaad: z.actief.klant_zaad,
        nonce_tot: z.actief.nonce } }, zaadVoorBrowser(z2));
    });
  }

  // ------------------------------------------------ speler, grenzen, pauze, uit, favorieten
  async function zorgSpeler(accountId) {
    await db.q('INSERT IGNORE INTO casino_speler (account_id) VALUES (?)', [accountId]);
  }

  async function spelerOverzicht(acc, nu) {
    eisLeeftijd(acc, nu);
    await zorgSpeler(acc.id);
    return metSlot(acc.id, nu, async (c, t) => {
      const sp = await speler(c, acc.id, true);
      const g = grenzenNu(sp, nu);
      if (g.veranderd) await q(c, 'UPDATE casino_speler SET limieten = ?, limieten_vanaf = NULL WHERE account_id = ?', [JSON.stringify(g.lim), acc.id]);
      const lim = limieten(acc, t.rang, nu, sp);
      const dag = await dagRij(c, acc.id, nu);
      const standaardVerlies = D.limieten(t.rang, 'gratis').eigenVerliesStandaard;
      const uitSinds = sp.uit_sinds ? ms(sp.uit_sinds) : null;
      return {
        bevestigd: !!sp.bevestigd_op, pauze_tot: sp.pauze_tot && ms(sp.pauze_tot) > nu ? ms(sp.pauze_tot) : null, uit: !!sp.uit_sinds,
        // casino uit: sinds wanneer, en vanaf wanneer weer aanzetten via hulp kan; bedenktijd van ruimere grenzen en van uit
        uit_sinds: uitSinds, weer_aan_vanaf: uitSinds == null ? null : uitSinds + UIT_MIN_MS,
        bedenktijd: { ruimer_ms: RUIMER_NA_MS, uit_ms: UIT_MIN_MS },
        uitdagingen: await uitdagingStand(c, acc.id, TIJD.dag(nu)),
        rang: t.rang, open: t.rang >= VANAF_RANG, lid: tierNu(acc, nu), limieten: lim, grenzen: grenzenVoorBrowser(g, standaardVerlies),
        punten: Number(sp.punten), kaart: Number(sp.kaart), kaartstand: kaartInfo(sp, t.rang), stempels: Number(sp.stempels), favorieten: json(sp.favorieten) || [],
        rad: { vandaag: !!sp.rad_dag && TIJD.dag(nu) === dagTekst(sp.rad_dag) }, gratis_kras: (json(sp.gratis_kras) || []).length,
        vandaag: { ingezet: dag.ingezet, terug: dag.uit, netto: dag.uit - dag.ingezet, rondes: dag.rondes, speeltijd_s: dag.speeltijd_s,
          verwacht_verlies: Math.floor(dag.verwacht_bp / 10000), punten: dag.punten },
        tegoed: { wit: t.bank, zwart: t.zwart }
      };
    });
  }

  async function bevestig(acc, nu) {
    eisLeeftijd(acc, nu);
    await zorgSpeler(acc.id);
    await db.q('UPDATE casino_speler SET bevestigd_op = COALESCE(bevestigd_op, ?) WHERE account_id = ?', [new Date(nu), acc.id]);
    return { bevestigd: true };
  }

  // eigen grenzen: strenger (of gelijk) werkt meteen, ruimer pas na 24 uur (07 §7)
  async function zetGrenzen(acc, b, nu) {
    eisLeeftijd(acc, nu);
    b = b || {};
    const nieuw = {};
    for (const k of GRENS_SLEUTELS) {
      if (!Object.prototype.hasOwnProperty.call(b, k)) continue;
      const v = b[k];
      if (v !== null) {
        if (k === 'herinnering' ? !HERINNERING.includes(v)
          : k === 'speeltijd' ? !(Number.isSafeInteger(v) && v >= 15 && v <= 1440)
            : !(Number.isSafeInteger(v) && v >= 100 && v % 100 === 0)) {
          throw fout(400, 'grens', 'Die grens kan niet.', { veld: k });
        }
      }
      nieuw[k] = v;
    }
    if (!Object.keys(nieuw).length) throw fout(400, 'grens', 'Welke grens?');
    await zorgSpeler(acc.id);
    return metSlot(acc.id, nu, async (c, t) => {
      const sp = await speler(c, acc.id, true);
      const g = grenzenNu(sp, nu);
      const standaardVerlies = D.limieten(t.rang, 'gratis').eigenVerliesStandaard;
      const wacht = g.wacht ? Object.assign({}, g.wacht.waarden) : {};
      let wachtVanaf = g.wacht ? g.wacht.vanaf : null;
      for (const k of Object.keys(nieuw)) {
        const oud = grensWaarde(g.lim, k, standaardVerlies);
        if (strenger(nieuw[k], oud)) {
          g.lim[k] = nieuw[k];
          delete wacht[k];
        } else {
          wacht[k] = nieuw[k];
          wachtVanaf = nu + RUIMER_NA_MS;
        }
      }
      const w = Object.keys(wacht).length ? { waarden: wacht, vanaf: wachtVanaf } : null;
      await q(c, 'UPDATE casino_speler SET limieten = ?, limieten_vanaf = ? WHERE account_id = ?',
        [JSON.stringify(g.lim), w ? JSON.stringify(w) : null, acc.id]);
      return { grenzen: grenzenVoorBrowser({ lim: g.lim, wacht: w }, standaardVerlies) };
    });
  }

  async function pauze(acc, b, nu) {
    eisLeeftijd(acc, nu);
    const d = PAUZE[b && b.duur];
    if (!d) throw fout(400, 'duur', 'Kies 1 uur, 24 uur, 7 dagen of 30 dagen.');
    await zorgSpeler(acc.id);
    return metSlot(acc.id, nu, async c => {
      const sp = await speler(c, acc.id, true);
      const tot = Math.max(sp.pauze_tot ? ms(sp.pauze_tot) : 0, nu + d);
      await q(c, 'UPDATE casino_speler SET pauze_tot = ? WHERE account_id = ?', [new Date(tot), acc.id]);
      return { pauze_tot: tot };
    });
  }

  async function zetUit(acc, b, nu) {
    eisLeeftijd(acc, nu);
    if (!b || b.zeker !== true) throw fout(400, 'zeker', 'Bevestig dat je het casino voor altijd wilt uitzetten.');
    await zorgSpeler(acc.id);
    await db.q('UPDATE casino_speler SET uit_sinds = COALESCE(uit_sinds, ?) WHERE account_id = ?', [new Date(nu), acc.id]);
    return { uit: true };
  }

  async function favoriet(acc, b, nu) {
    eisLeeftijd(acc, nu);
    if (!b || !MOT.SPELLEN.includes(b.spel) || typeof b.aan !== 'boolean') throw fout(400, 'favoriet', 'Welk spel?');
    await zorgSpeler(acc.id);
    return metSlot(acc.id, nu, async c => {
      const sp = await speler(c, acc.id, true);
      let f = (json(sp.favorieten) || []).filter(s => s !== b.spel);
      if (b.aan) {
        if (f.length >= FAVORIETEN_MAX) throw fout(409, 'vol', 'Je hebt al 6 favorieten.');
        f.push(b.spel);
      }
      await q(c, 'UPDATE casino_speler SET favorieten = ? WHERE account_id = ?', [JSON.stringify(f), acc.id]);
      return { favorieten: f };
    });
  }

  // ------------------------------------------------ het rad: één draai per speldag, gratis, uitbetaling wit
  async function rad(acc, b, nu) {
    b = b || {};
    const id = b.ronde_id;
    if (typeof id !== 'string' || !ULID.test(id)) throw fout(400, 'ronde_id', 'Dit verzoek mist een geldige rondecode.');
    const hash = verzoekHash('casino/rad', {});
    return metSlot(acc.id, nu, async (c, t) => {
      const saldo = { bank: t.bank, zwart: t.zwart };
      const al = await leesRonde(c, acc.id, id, true);
      if (al) {
        if (!Buffer.from(al.verzoek_hash).equals(hash)) throw fout(409, 'id_anders', 'Deze rondecode is al voor iets anders gebruikt.');
        return { ronde: await maakRonde(c, al, saldo, nu), herhaald: true };
      }
      if (Math.abs(ulidTijd(id) - nu) > VERLOPEN_MS) throw fout(409, 'verlopen', 'Je draai is niet doorgegaan.');
      const sp = await eisToegang(c, acc, t, nu);
      const vandaag = TIJD.dag(nu);
      if (sp.rad_dag && dagTekst(sp.rad_dag) === vandaag) throw fout(409, 'rad_al', 'Je hebt vandaag al gedraaid. Morgen om 05:00 weer.');
      // ook het rad is spelen: na je speeltijd is het casino dicht tot 05:00
      eisGrenzen(grenzenNu(sp, nu), limieten(acc, t.rang, nu, sp), await dagRij(c, acc.id, nu), { nieuw: true });
      const z = await zaden(c, acc.id, nu);
      const nonce = z.actief.nonce + 1;
      await q(c, 'UPDATE casino_zaad SET nonce = ? WHERE id = ?', [nonce, z.actief.id]);
      const hex = ontsleutel(sleutel, z.actief.server_zaad);
      const U = Math.floor(E.U(t.rang));
      const M = motorVan('rad', 1);
      const mt = M.start(stroom(hex, z.actief.klant_zaad, nonce), params('rad', 1), 0, { U });
      const kras = json(sp.gratis_kras) || [];
      if (mt.kraslot) kras.push(mt.kraslot);
      // stempelkaart: elke draai een stempel, de zevende geeft een gratis kraslot (0,02 U, zoals het kraslot op het rad)
      const R = params('rad', 1);
      const stempel = Number(sp.stempels) % R.stempels + 1;
      if (stempel === R.stempels) kras.push(Math.floor(U * R.kraslot / 1000));
      await q(c, 'UPDATE casino_speler SET rad_dag = ?, stempels = ?, gratis_kras = ? WHERE account_id = ?',
        [vandaag, stempel, JSON.stringify(kras), acc.id]);
      const row = {
        account_id: acc.id, ronde_id: id, spel: 'rad', motor: 1, zaad_id: z.actief.id, nonce, verzoek_hash: hash, soort: 'gratis',
        inzet: 0, inzet_wit: 0, inzet_zwart: 0, uit: 0, uit_wit: 0, uit_zwart: 0, x: null, keuze: { in: 0, k: { U }, bp: 0 },
        acties: [], stap: 0, getoond_stap: 0, eind: 1, toestand: null, antwoord: null, status: 'open', saldo_wit_na: 0, saldo_zwart_na: 0,
        t: nu, klaar_op: null
      };
      await rekenAf(c, row, mt, saldo, nu, { bp: 0, rang: t.rang });
      await q(c, `INSERT INTO casino_ronde (account_id, ronde_id, spel, motor, zaad_id, nonce, verzoek_hash, soort, inzet, inzet_wit, inzet_zwart,
          uit, uit_wit, uit_zwart, x, keuze, acties, stap, getoond_stap, eind, antwoord, status, saldo_wit_na, saldo_zwart_na, t, klaar_op)
        VALUES (?, ?, 'rad', 1, ?, ?, ?, 'gratis', 0, 0, 0, ?, ?, 0, NULL, ?, '[]', 0, 0, ?, ?, 'klaar', ?, ?, ?, ?)`,
      [acc.id, id, z.actief.id, nonce, hash, row.uit, row.uit_wit, JSON.stringify(row.keuze), row.eind, row.antwoord, row.saldo_wit_na,
        row.saldo_zwart_na, new Date(nu), new Date(nu)]);
      return { ronde: await maakRonde(c, row, saldo, nu, { id: z.actief.id, hash: z.actief.zaad_hash, klant_zaad: z.actief.klant_zaad }), herhaald: false };
    });
  }

  // ------------------------------------------------ statistieken (07 §3.5)
  /*
   * GET /stats: uit de dagtabellen (casino_speler_dag per dag, casino_spel_dag per spel en dag), niet uit de rondes; die gaan na
   * 30 dagen weg. Alleen afgeronde rondes; gratis rondes (rad, gratis kraslot) staan apart en tellen niet mee in het netto.
   *   { dag, dagen: [{dag, ingezet, terug, netto, rondes, speeltijd_s, verwacht_verlies, gratis_uit}],
   *     spellen: [{spel, rondes, ingezet, terug, netto, meer, grootste, verwacht_verlies, gratis_uit}]   (alles),
   *     perioden: { vandaag | 7 | 30 | alles: { van, totaal: {ingezet, terug, netto, rondes, meer, grootste, verwacht_verlies,
   *                 gratis_uit, speeltijd_s}, spellen: [...] } } }
   */
  async function stats(acc, nu) {
    eisLeeftijd(acc, nu);
    const vandaag = TIJD.dag(nu);
    const n = x => getal(x == null ? 0 : x);
    const dagRijen = await db.q(`SELECT dag, CAST(ingezet_wit + ingezet_zwart AS CHAR) AS ingezet, CAST(uit_wit + uit_zwart AS CHAR) AS terug,
      rondes, speeltijd_s, CAST(verwacht_bp AS CHAR) AS bp, CAST(gratis_uit AS CHAR) AS gratis FROM casino_speler_dag WHERE account_id = ? ORDER BY dag`, [acc.id]);
    const spelRijen = await db.q(`SELECT dag, spel, rondes, CAST(ingezet_wit + ingezet_zwart AS CHAR) AS ingezet, CAST(uit_wit + uit_zwart AS CHAR) AS terug,
      CAST(verwacht_bp AS CHAR) AS bp, meer, CAST(grootste AS CHAR) AS grootste, gratis_rondes, CAST(gratis_uit AS CHAR) AS gratis
      FROM casino_spel_dag WHERE account_id = ?`, [acc.id]);
    const dagen = dagRijen.map(r => ({
      dag: dagTekst(r.dag), ingezet: n(r.ingezet), terug: n(r.terug), netto: n(r.terug) - n(r.ingezet), rondes: Number(r.rondes),
      speeltijd_s: Number(r.speeltijd_s), verwacht_verlies: Math.floor(n(r.bp) / 10000), gratis_uit: n(r.gratis)
    })).filter(d => d.rondes || d.gratis_uit || d.speeltijd_s);
    const per = spelRijen.map(r => ({ dag: dagTekst(r.dag), spel: r.spel, rondes: Number(r.rondes), ingezet: n(r.ingezet), terug: n(r.terug),
      bp: n(r.bp), meer: Number(r.meer), grootste: n(r.grootste), gratis_uit: n(r.gratis) }));
    const PERIODES = { vandaag: vandaag, 7: dagMin(vandaag, 6), 30: dagMin(vandaag, 29), alles: null };
    const perioden = {};
    for (const [naam, van] of Object.entries(PERIODES)) {
      const binnen = d => van === null || (d >= van && d <= vandaag);
      const spellen = new Map();
      for (const r of per) {
        if (!binnen(r.dag)) continue;
        let s = spellen.get(r.spel);
        if (!s) spellen.set(r.spel, s = { spel: r.spel, rondes: 0, ingezet: 0, terug: 0, netto: 0, meer: 0, grootste: 0, bp: 0, gratis_uit: 0 });
        s.rondes += r.rondes; s.ingezet += r.ingezet; s.terug += r.terug; s.meer += r.meer; s.bp += r.bp; s.gratis_uit += r.gratis_uit;
        s.grootste = Math.max(s.grootste, r.grootste);
      }
      const lijst = Array.from(spellen.values()).map(s => {
        s.netto = s.terug - s.ingezet; s.verwacht_verlies = Math.floor(s.bp / 10000); delete s.bp; return s;
      }).sort((a, b) => b.rondes - a.rondes || (a.spel < b.spel ? -1 : 1));
      const som = k => lijst.reduce((x, s) => x + s[k], 0);
      const bp = per.filter(r => binnen(r.dag)).reduce((x, r) => x + r.bp, 0);
      perioden[naam] = {
        van,
        totaal: { ingezet: som('ingezet'), terug: som('terug'), netto: som('netto'), rondes: som('rondes'), meer: som('meer'),
          grootste: lijst.reduce((x, s) => Math.max(x, s.grootste), 0), verwacht_verlies: Math.floor(bp / 10000), gratis_uit: som('gratis_uit'),
          speeltijd_s: dagen.filter(d => binnen(d.dag)).reduce((x, d) => x + d.speeltijd_s, 0) },
        spellen: lijst
      };
    }
    return { dag: vandaag, dagen, spellen: perioden.alles.spellen, perioden };
  }

  // ------------------------------------------------ uitdagingen (07 §3.4)
  async function uitdagingen(acc, nu) {
    eisLeeftijd(acc, nu);
    const dag = TIJD.dag(nu);
    const lijst = await uitdagingStand(pool, acc.id, dag);
    return { dag, lijst, beloning: UITDAGING_BELONING, alle: UITDAGINGEN.map(u => ({ id: u.id, spel: u.spel, tekst: u.tekst, doel: u.doel, mix: u.mix || false })) };
  }

  /*
   * POST /uitdaging {id, dag?}: de beloning van een gehaalde uitdaging ophalen. Eén keer per account, speldag en uitdaging
   * (sleutel van casino_uitdaging); nog een keer geeft hetzelfde antwoord met herhaald: true. Beloning gelijk voor iedereen:
   * 20 punten (kaart, niet de 30 uit spelen) en een gratis kraslot van 0,02 U van je rang (zoals het rad). Dat kraslot is
   * later een gratis ronde in casino_ronde (wit), het grootboek van het casino. dag: vandaag, of gisteren (net na 05:00).
   */
  async function uitdaging(acc, b, nu) {
    eisLeeftijd(acc, nu);
    b = b || {};
    const vandaag = TIJD.dag(nu);
    const dag = b.dag == null ? vandaag : b.dag;
    if (typeof b.id !== 'string' || !UITDAGINGEN.some(u => u.id === b.id)) throw fout(400, 'uitdaging', 'Die uitdaging bestaat niet.');
    if (dag !== vandaag && dag !== dagMin(vandaag, 1)) throw fout(409, 'voorbij', 'Deze uitdaging is voorbij.');
    await zorgSpeler(acc.id);
    return metSlot(acc.id, nu, async (c, t) => {
      const al = await q(c, 'SELECT punten, kraslot FROM casino_uitdaging WHERE account_id = ? AND dag = ? AND uitdaging = ?', [acc.id, dag, b.id]);
      const sp = await speler(c, acc.id, true);
      const antwoord = async (punten, kraslot, herhaald) => ({
        id: b.id, dag, punten, kraslot, herhaald, beloning: UITDAGING_BELONING,
        speler: { punten: Number(sp.punten), kaart: Number(sp.kaart), gratis_kras: (json(sp.gratis_kras) || []).length },
        uitdagingen: await uitdagingStand(c, acc.id, dag)
      });
      if (al.length) return antwoord(Number(al[0].punten), getal(al[0].kraslot), true);
      if (sp.uit_sinds) throw fout(409, 'uit', 'Je hebt het casino uitgezet. Weer aanzetten kan via hulp.');
      const u = (await uitdagingStand(c, acc.id, dag)).find(x => x.id === b.id);
      if (!u) throw fout(409, 'niet_vandaag', 'Die uitdaging staat vandaag niet open.');
      if (!u.klaar) throw fout(409, 'niet_klaar', `Je bent er nog niet: ${u.stand} van ${u.doel}.`, { stand: u.stand, doel: u.doel });
      const U = Math.floor(E.U(Math.max(t.rang, VANAF_RANG)));
      const kraslot = Math.floor(U * params('rad', 1).kraslot / 1000);
      const punten = UITDAGING_BELONING.punten;
      await q(c, 'INSERT INTO casino_uitdaging (account_id, dag, uitdaging, punten, kraslot, t) VALUES (?, ?, ?, ?, ?, ?)',
        [acc.id, dag, b.id, punten, kraslot, new Date(nu)]);
      const p = Number(sp.punten) + punten;
      const kras = (json(sp.gratis_kras) || []).concat(kraslot > 0 ? [kraslot] : []);
      await q(c, 'UPDATE casino_speler SET punten = ?, gratis_kras = ? WHERE account_id = ?', [p, JSON.stringify(kras), acc.id]);
      sp.punten = p; sp.gratis_kras = kras;
      return antwoord(punten, kraslot, false);
    });
  }

  // ------------------------------------------------ de afsluittaak (07 §4.5)
  /*
   * 1. Hoogvlieger: vluchten die volgens de klok voorbij zijn (doel gehaald, of t_knal + W voorbij; de taak wacht nog 5 s
   *    extra zodat de wachtlus van de speler zelf eerst kan antwoorden).
   * 2. Keuzerondes die 24 uur open staan: de bank rondt af met de beste keuze van de motor (blackjack: Spiekbriefje met kaart
   *    en pas; videopoker: beste ruil; Hold'em: vuistregel, passen als het geld voor meespelen er niet meer is; Mijnenveld:
   *    uitbetalen wat er staat, zonder open vakje de inzet terug in dezelfde kleuren).
   * 3. Afgeronde rondes die 24 uur niet bekeken zijn: als bekeken markeren (antwoord weg; "Bekijk opnieuw" maakt het opnieuw).
   * Elke ronde in een eigen transactie met het tegoed van die speler vergrendeld.
   */
  async function afsluiten(nu) {
    const uit = { hoogvlieger: 0, afgerond: 0, bekeken: 0, fouten: 0 };
    const open = await db.q(`SELECT account_id, ronde_id, spel, t, toestand FROM casino_ronde WHERE status = 'open' ORDER BY t LIMIT 500`);
    for (const o of open) {
      const isHv = o.spel === 'hoogvlieger';
      if (isHv) {
        const st = json(o.toestand);
        const m = hvMoment(st.m, st.hv);
        if (nu < m.op + (m.soort === 'knal' ? HV_TAAK_MS : 0)) continue;
      } else if (ms(o.t) > nu - OPEN_MAX_MS) continue;
      try {
        const klaar = await metSlot(Number(o.account_id), nu, async (c, t) => {
          const saldo = { bank: t.bank, zwart: t.zwart };
          const row = await leesRonde(c, Number(o.account_id), o.ronde_id, true);
          if (!row || row.status !== 'open') return false;
          if (isHv) return hvBij(c, row, saldo, nu);
          let a = { afronden: true };
          if (row.spel === 'holdem') {
            // meespelen kan alleen als het geld er (nog) is; anders passen
            const M = motorVan('holdem', row.motor);
            const mee = M.vuistregel(row.toestand.m.speler, row.toestand.m.tafel.slice(0, 3));
            const nodig = 2 * row.toestand.m.ante, dw = witDeel(3 * row.toestand.m.ante, row.inzet_wit, row.inzet) - row.inzet_wit;
            if (mee && (saldo.bank < dw || saldo.zwart < nodig - dw)) a = { soort: 'pas' };
          }
          await speel(c, row, saldo, a, nu, { rang: t.rang });
          return true;
        });
        if (klaar) uit[isHv ? 'hoogvlieger' : 'afgerond']++;
      } catch (e) {
        uit.fouten++;
        if (log) log.fout('casinoronde afronden mislukt', { ronde: o.ronde_id, fout: e });
      }
    }
    const r = await db.q(`UPDATE casino_ronde SET getoond_stap = eind, antwoord = NULL WHERE status = 'klaar' AND te_zien = 1 AND klaar_op <= ?`,
      [new Date(nu - NIET_GEZIEN_MAX_MS)]);
    uit.bekeken = r.affectedRows || 0;
    return uit;
  }

  return {
    ronde, actie, haal, wachtTot, openRondes, gezien, geschiedenis, controle, zaadLees, zaadWissel,
    speler: spelerOverzicht, bevestig, zetGrenzen, pauze, zetUit, favoriet, rad, afsluiten, eisLeeftijd,
    limieten: (acc, rang, nu) => limieten(acc, rang, nu),
    stats, uitdagingen, uitdaging
  };
}

function dagTekst(d) {
  if (typeof d === 'string') return d.slice(0, 10);
  const x = d instanceof Date ? d : new Date(d);
  return x.getUTCFullYear() + '-' + String(x.getUTCMonth() + 1).padStart(2, '0') + '-' + String(x.getUTCDate()).padStart(2, '0');
}

module.exports = {
  maak, eisLeeftijd, SPELLEN, ULID, ulidTijd, bepaalInzet, verdeel, witDeel, eindVan, tierNu, snelBron, stroom, versleutel, ontsleutel,
  hvMoment, hvKlaar, hvUit, tijdVan, xOp, strenger, grenzenNu, RTP_SOORT, VERLOPEN_MS, HV_START_MS, motorNaam,
  UITDAGINGEN, UITDAGING_BELONING, kiesUitdagingen, dagMin, UIT_MIN_MS, GRENS_SLEUTELS,
  TEKST: { euro }
};
