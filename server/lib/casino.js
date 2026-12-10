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
// 4. casino_speler_dag (ingezet, terug, verwacht verlies, punten, rondes, speeltijd) en tegoed bijwerken; COMMIT.
//    Deadlock: db/tx.js probeert tot 3 keer opnieuw.
//
// casino_ronde is het grootboek van het casino: tegoed = Σ grootboek + Σ (uit − inzet) per kleur (tegoed.afstem).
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
const { SpelFout, getal, rijen } = require('./boek');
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
const KAART_GRENZEN = [0, 150, 600, 1800, 4000, 8000];   // Basis, Brons, Zilver, Goud, Platina, Zwart (07 §3.3)
const HERINNERING = [15, 30, 60];
const HERINNERING_STANDAARD = 60;
const PAUZE = { '1u': UUR, '24u': DAG, '7d': 7 * DAG, '30d': 30 * DAG };
const RUIMER_NA_MS = DAG;
const FAVORIETEN_MAX = 6;
const KLANT_ZAAD = /^[A-Za-z0-9_-]{4,32}$/;
const ULID = /^[0-9A-HJKMNP-TV-Z]{26}$/;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const BETAAL = ['auto', 'wit', 'zwart'];

// Terugbetaling per inzetsoort in basispunten, voor het verwachte verlies (punten, kassaplafond, statistiek; 10 §3).
// De hoofdwaarden staan in casino-data.js (SPELLEN.rtp); de inzetsoorten die daar (nog) niet staan, staan hier tot
// M4-01 ze in casino-data.js zet (FEITEN §6).
const RTP_SOORT = {
  suikerbaron: { koop: 9500 }, visdief: { koop: 9575 }, draak: { fs: 9570, munten: 9585 },
  blackjack: { pp: 9711, t213: 9538 }, roulette: { kans: 9865 },
  baccarat: { speler: 9876, bank: 9894, gelijk: 9516 }
};
const RTP = Object.fromEntries(D.SPELLEN.map(s => [s.id, s.rtp]));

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
function tierNu(acc, nu) {
  const t = Number(acc.tier) || 0;
  if (t && acc.tier_tot && ms(acc.tier_tot) < nu) return 'gratis';
  return LID.tier(t);
}

function motorNaam(spel) { return MOT.HUIDIG[spel]; }
function motorVan(spel, versie) { return MOT.motor(spel, versie); }
function params(spel, versie) {
  const p = D['v' + versie] && D['v' + versie][spel];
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
    if (!opLadder(c) || c < lim.minInzet || c > max) throw fouteInzet();
  };
  const max = s => lim.maxInzet[s];

  if (spel === 'roulette') {
    const R = D.v1.roulette;
    let lijst;
    try { lijst = MOT.motor('roulette', 1).fiches(R, keuze); } catch (e) { throw fout(400, 'keuze', 'Die inzet op de tafel klopt niet.'); }
    let totaal = 0;
    for (const f of lijst) { if (!opLadder(f.bedrag)) throw fouteInzet(); totaal += f.bedrag; }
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
    let prijs = 1, rtp = RTP[spel];
    if (koop !== null) {
      if (spel === 'draak') {
        if (koop !== 'fs' && koop !== 'munten') throw fout(400, 'keuze', 'Kopen kan met gratis spins of munten.');
        prijs = P.koop[koop]; rtp = RTP_SOORT.draak[koop];
      } else {
        if (koop !== true) throw fout(400, 'keuze', 'Kopen is aan of uit.');
        prijs = spel === 'suikerbaron' ? P.koopPrijs : P.koop.prijs; rtp = RTP_SOORT[spel].koop;
      }
    }
    const d = inzet * prijs;
    return { motorInzet: inzet, motorKeuze: spel === 'draak' ? { koop } : { koop: koop === true }, debet: d, nodig: d, bp: d * (10000 - rtp) };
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
    const M = motorVan(row.spel, row.motor), P = params(row.spel, row.motor);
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
    const r = await q(c, `SELECT account_id, bevestigd_op, pauze_tot, uit_sinds, limieten, limieten_vanaf, punten, kaart, favorieten,
      voorkeur, stempels, rad_dag, tempo, gratis_kras FROM casino_speler WHERE account_id = ?${slot ? ' FOR UPDATE' : ''}`, [accountId]);
    return r.length ? r[0] : null;
  }
  // controles voor een nieuwe ronde (ook het rad); geeft de casino_speler-rij (vergrendeld)
  async function eisToegang(c, acc, t, nu) {
    eisLeeftijd(acc, nu);
    const sp = await speler(c, acc.id, true);
    if (sp && sp.uit_sinds) throw fout(409, 'uit', 'Je hebt het casino uitgezet. Weer aanzetten kan via hulp.');
    if (sp && sp.pauze_tot && ms(sp.pauze_tot) > nu) throw fout(409, 'pauze', 'Je casino is dicht tot het einde van je pauze.', { tot: ms(sp.pauze_tot) });
    if (!sp || !sp.bevestigd_op) throw fout(409, 'bevestig', 'Lees eerst de uitleg bij de ingang van het casino.');
    if (t.rang < VANAF_RANG) throw fout(409, 'rang', 'Het casino gaat open vanaf Loopjongen.');
    return sp;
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
      return;
    }
    await q(c, `INSERT INTO casino_speler_dag (account_id, dag, ingezet_wit, ingezet_zwart, uit_wit, uit_zwart, verwacht_bp,
        verwacht_verlies, rondes, speeltijd_s) VALUES (?, ?, ?, ?, ?, ?, ?, FLOOR(? / 10000), 1, ?)
      ON DUPLICATE KEY UPDATE ingezet_wit = ingezet_wit + VALUES(ingezet_wit), ingezet_zwart = ingezet_zwart + VALUES(ingezet_zwart),
        uit_wit = uit_wit + VALUES(uit_wit), uit_zwart = uit_zwart + VALUES(uit_zwart), verwacht_bp = verwacht_bp + VALUES(verwacht_bp),
        verwacht_verlies = FLOOR(verwacht_bp / 10000), rondes = rondes + 1, speeltijd_s = speeltijd_s + VALUES(speeltijd_s)`,
    [row.account_id, dag, row.inzet_wit, row.inzet_zwart, row.uit_wit, row.uit_zwart, bp, bp, speeltijdS || 0]);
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
        let kaart = 0;
        for (let i = 0; i < KAART_GRENZEN.length; i++) if (p >= KAART_GRENZEN[i]) kaart = i;
        await q(c, 'UPDATE casino_speler SET punten = ?, kaart = ? WHERE account_id = ?', [p, kaart, row.account_id]);
      }
    }
  }

  // ------------------------------------------------ geld van een ronde
  async function zetSaldo(c, accountId, saldo, nu) {
    if (saldo.bank < 0 || saldo.zwart < 0) throw fout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor.');
    await q(c, 'UPDATE tegoed SET bank = ?, zwart = ?, bijgewerkt_op = ? WHERE account_id = ?', [saldo.bank, saldo.zwart, new Date(nu), accountId]);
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
  function limieten(acc, rang, nu) { return D.limieten(Math.max(rang, 0), tierNu(acc, nu)); }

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

      const lim = limieten(acc, t.rang, nu);
      let gratisWaarde = null;
      const inz = bepaalInzet(spel, b.inzet, b.keuze, lim);
      let kras = json(sp.gratis_kras) || [];
      if (inz.gratis) {
        if (!kras.length) throw fout(409, 'geen_gratis', 'Je hebt geen gratis kraslot.');
        gratisWaarde = kras[0];
        kras = kras.slice(1);
        inz.motorKeuze = { waarde: gratisWaarde };
      }

      // eigen grenzen, dagwinst en dagverlies (gratis rondes tellen niet mee)
      const g = grenzenNu(sp, nu);
      const standaardVerlies = lim.eigenVerliesStandaard;
      const dag = await dagRij(c, acc.id, nu);
      if (!inz.gratis) {
        const eigenInzet = grensWaarde(g.lim, 'inzet', standaardVerlies);
        if (eigenInzet !== null && inz.debet > eigenInzet) {
          throw fout(409, 'limiet', `Je eigen grens is ${euro(eigenInzet)} per ronde.`, { max: eigenInzet, grens: 'eigen' });
        }
        const netto = dag.uit - dag.ingezet;
        if (netto >= lim.dagWinst) throw fout(409, 'dagwinst_vol', 'Je hebt vandaag het meeste gewonnen wat kan. Morgen om 05:00 kun je weer spelen.', { grens: lim.dagWinst });
        const openInzet = nogOpen.reduce((s, o) => s + o.inzet, 0);
        const verlies = -netto + openInzet + inz.nodig;
        if (verlies > lim.dagVerlies) throw fout(409, 'dagverlies_vol', 'Je kunt vandaag niet meer verliezen. Morgen om 05:00 kun je weer spelen.', { grens: lim.dagVerlies });
        const eigenVerlies = grensWaarde(g.lim, 'verlies', standaardVerlies);
        if (eigenVerlies !== null && verlies > eigenVerlies) {
          throw fout(409, 'dagverlies_vol', `Je eigen verliesgrens is ${euro(eigenVerlies)} per dag.`, { grens: eigenVerlies, eigen: true });
        }
        const eigenTijd = grensWaarde(g.lim, 'speeltijd', standaardVerlies);
        if (eigenTijd !== null && dag.speeltijd_s >= eigenTijd * 60) {
          throw fout(409, 'speeltijd', 'Je speeltijd voor vandaag zit erop.', { grens: eigenTijd });
        }
      }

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
      const M = motorVan(spel, versie), P = params(spel, versie);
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
      try {
        await speel(c, row, saldo, a, nu, { h, rang: t.rang });
      } catch (e) {
        if (e instanceof SpelFout && (e.code === 'stap' || e.code === 'actie' || e.code === 'te_weinig')) {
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
      const lim = limieten(acc, t.rang, nu);
      const dag = await dagRij(c, acc.id, nu);
      const standaardVerlies = D.limieten(t.rang, 'gratis').eigenVerliesStandaard;
      return {
        bevestigd: !!sp.bevestigd_op, pauze_tot: sp.pauze_tot && ms(sp.pauze_tot) > nu ? ms(sp.pauze_tot) : null, uit: !!sp.uit_sinds,
        rang: t.rang, open: t.rang >= VANAF_RANG, lid: tierNu(acc, nu), limieten: lim, grenzen: grenzenVoorBrowser(g, standaardVerlies),
        punten: Number(sp.punten), kaart: Number(sp.kaart), stempels: Number(sp.stempels), favorieten: json(sp.favorieten) || [],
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
      const z = await zaden(c, acc.id, nu);
      const nonce = z.actief.nonce + 1;
      await q(c, 'UPDATE casino_zaad SET nonce = ? WHERE id = ?', [nonce, z.actief.id]);
      const hex = ontsleutel(sleutel, z.actief.server_zaad);
      const U = Math.floor(E.U(t.rang));
      const M = motorVan('rad', 1);
      const mt = M.start(stroom(hex, z.actief.klant_zaad, nonce), params('rad', 1), 0, { U });
      const kras = json(sp.gratis_kras) || [];
      if (mt.kraslot) kras.push(mt.kraslot);
      await q(c, 'UPDATE casino_speler SET rad_dag = ?, stempels = stempels % 7 + 1, gratis_kras = ? WHERE account_id = ?',
        [vandaag, JSON.stringify(kras), acc.id]);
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
    limieten: (acc, rang, nu) => limieten(acc, rang, nu)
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
  TEKST: { euro }
};
