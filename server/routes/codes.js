'use strict';
// Codes en cadeaucodes (M2-12, ontwerp 02 §6.7 en §8.10, advies 02-techniek/07 §3.6, FEITEN §4, D39).
//
// Speler (sessie spel):
//   POST /api/codes {code, opdracht}
//     - cadeaucode OW-XXXX-XXXX-XXXX (32 tekens zonder 0/O/1/I): uniek, werkt precies één keer. In de database staat alleen
//       HMAC-SHA256(OW_GEHEIM, code in hoofdletters zonder streepjes) en de eerste 4 vrije tekens (om een partij terug te
//       vinden). Inwisselen met één voorwaardelijke UPDATE; twee gelijktijdige verzoeken: één wint, de ander krijgt "werkt
//       niet". Eén code per partij per account. Een lagere tier dan je nu hebt: "Bewaar de code tot je High roller
//       afloopt." (de code blijft ongebruikt). Geeft een lid_periode met bron 'cadeau'.
//     - promocode (tabel codes): soort `geld` (hooguit € 1.000, grootboek soort 'code'), `lid` (hooguit 7 dagen, één
//       lid-promocode per account, ooit) of `spul` (komt later). Elke code één keer per account.
//   Eén melding voor onbekend, verlopen, geblokkeerd en op: "Deze code werkt niet." Rem op mislukte pogingen: 10 per uur
//   per account, cadeaucodes ook 30 per uur per IP.
//   De oude openbare codes (vip, highroller, ...) komen nooit terug: ze zijn niet aan te maken en werken nooit.
// Beheer (beheersessie met TOTP zoals routes/beheer.js; aanmaken en blokkeren ook opnieuw bevestigd):
//   GET  /api/beheer/codes                                  promocodes en partijen cadeaucodes (zonder codes)
//   POST /api/beheer/codes/partij {partij, aantal, tier, dagen, geldig_tot?, reden}
//                                                           → de leesbare codes, één keer, als download
//   POST /api/beheer/codes/blokkeer {partij, reden}         ongebruikte codes van een partij blokkeren
//   POST /api/beheer/codes/promo {code, soort, waarde, max_totaal?, min_xp?, van?, tot?, reden}
//   POST /api/beheer/codes/promo/uit {code, reden}
// Wat een code geeft, staat in de database; nooit in het verzoek van de speler. De klok is die van de server.

const crypto = require('crypto');
const express = require('express');
const lid = require('../lib/lid');
const opdracht = require('../lib/opdracht');
const VELDEN = require('../lib/velden');
const { SpelFout, rijen } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');
const { stuurRem } = require('../mw/rem');
const beheer = require('./beheer');

const json = express.json({ limit: '4kb', type: 'application/json', strict: true });
const DAG = 864e5;
const UUR = 36e5;

const TEKENS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';            // 32 tekens, zonder 0, O, 1 en I
const VRIJ = 12;                                              // 32^12 ≈ 1,2·10^18 codes
const CADEAU = new RegExp(`^OW[${TEKENS}]{${VRIJ}}$`);
const GELD_MAX = 100000;                                      // € 1.000 in cent (FEITEN §4)
const LID_CODE_DAGEN = 7;                                     // promocode lid: hooguit 7 dagen (FEITEN §4)
const PARTIJ_MAX = 1000;
const CADEAU_DAGEN_MAX = 366;
// Openbare codes uit het oude spel; "vip" gaf iedereen gratis VIP (advies 07 §2 punt 7). Nooit meer, in geen enkele vorm.
const VERBODEN = new Set(['VIP', 'HIGHROLLER', 'HR', 'VIPCODE', 'LOTTO', 'WELKOM', 'CASINO', 'SPINNETJE', 'JACKPOT', 'TRAINWRECK']);
const REM = { account: { max: 10, ms: UUR }, ip: { max: 30, ms: UUR } };

const WERKT_NIET = 'Deze code werkt niet.';

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

// Hoofdletters, zonder spaties, streepjes en liggende streepjes. OW-ABCD-... → OWABCD...
function normaal(x) { return String(x).toUpperCase().replace(/[\s_-]+/g, ''); }

function isCadeau(x) { return CADEAU.test(normaal(x)); }

function hashVan(geheim, code) {
  if (!geheim || geheim.length < 32) throw new Error('OW_GEHEIM ontbreekt');
  return crypto.createHmac('sha256', geheim).update(normaal(code)).digest();
}

function maakCadeauCode() {
  let s = '';
  for (let i = 0; i < VRIJ; i++) s += TEKENS[crypto.randomInt(TEKENS.length)];
  return `OW-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

// Mislukte pogingen tellen (vaste vensters, in het geheugen van dit proces).
function maakRem(nu) {
  const m = new Map();
  const klok = setInterval(() => { const t = nu(); for (const [k, v] of m) if (v.tot <= t) m.delete(k); }, 60e3);
  if (klok.unref) klok.unref();
  return {
    wacht(k, grens) { const v = m.get(k); const t = nu(); return v && v.tot > t && v.n >= grens.max ? Math.ceil((v.tot - t) / 1000) : 0; },
    fout(k, grens) { const t = nu(); let v = m.get(k); if (!v || v.tot <= t) m.set(k, v = { n: 0, tot: t + grens.ms }); v.n++; },
    leeg() { m.clear(); }
  };
}

// ---------------------------------------------------------------------------------------------------- inwisselen

// Een cadeaucode, binnen opdracht.voer (tegoed van de speler vergrendeld).
async function cadeau(o, geheim, code) {
  const id = o.accountId;
  const hash = hashVan(geheim, code);
  const r = (await rijen(o.c, `SELECT id, partij, tier, dagen, geldig_tot, gebruikt_door, geblokkeerd FROM cadeaucodes WHERE hash = ?`, [hash]))[0];
  if (r && Number(r.gebruikt_door) === id) throw new SpelFout(409, 'al_gebruikt', 'Deze code heb je al gebruikt.');
  if (!r || r.gebruikt_door != null || Number(r.geblokkeerd) || (r.geldig_tot && new Date(r.geldig_tot).getTime() <= o.nu)) {
    throw new SpelFout(404, 'werkt_niet', WERKT_NIET, { mislukt: true });
  }
  const zelfde = await rijen(o.c, 'SELECT 1 AS er FROM cadeaucodes WHERE partij = ? AND gebruikt_door = ? LIMIT 1', [r.partij, id]);
  if (zelfde.length) throw new SpelFout(409, 'partij_gehad', 'Je hebt al een code uit deze actie gebruikt.');
  const nr = Number(r.tier);
  const st = await lid.stand(o.c, id, o.nu);
  if (st.nr > nr) throw new SpelFout(409, 'bewaar_code', 'Bewaar de code tot je High roller afloopt.');
  const u = await rijen(o.c, `UPDATE cadeaucodes SET gebruikt_door = ?, gebruikt_op = ? WHERE id = ? AND hash = ? AND gebruikt_door IS NULL
    AND geblokkeerd = 0 AND (geldig_tot IS NULL OR geldig_tot > ?)`, [id, new Date(o.nu), r.id, hash, new Date(o.nu)]);
  if (u.affectedRows !== 1) throw new SpelFout(404, 'werkt_niet', WERKT_NIET, { mislukt: true });
  const p = await lid.toekennen(o.c, { accountId: id, tier: nr, dagen: Number(r.dagen), bron: 'cadeau', bronId: Number(r.id), reden: 'cadeaucode', nu: o.nu });
  return { soort: 'cadeau', lid: { tier: p.tier, van: p.van, tot: p.tot, dagen: Number(r.dagen) } };
}

function leesJson(x) {
  if (x == null) return null;
  if (Buffer.isBuffer(x)) x = x.toString('utf8');
  if (typeof x === 'object') return x;
  try { return JSON.parse(String(x)); } catch (e) { return null; }
}

// Een promocode, binnen opdracht.voer.
async function promo(o, ruw) {
  const id = o.accountId;
  const code = normaal(ruw);
  if (!/^[A-Z0-9]{2,40}$/.test(code) || VERBODEN.has(code)) throw new SpelFout(404, 'werkt_niet', WERKT_NIET, { mislukt: true });
  const r = (await rijen(o.c, 'SELECT * FROM codes WHERE code = ? FOR UPDATE', [code]))[0];
  const nu = o.nu;
  if (!r || !Number(r.actief) || (r.van && new Date(r.van).getTime() > nu) || (r.tot && new Date(r.tot).getTime() <= nu) ||
      (r.max_totaal != null && Number(r.gebruikt) >= Number(r.max_totaal))) {
    throw new SpelFout(404, 'werkt_niet', WERKT_NIET, { mislukt: true });
  }
  if (Number(r.min_xp) > o.tegoed.xp) throw new SpelFout(403, 'nog_niet', 'Deze code werkt pas als je verder bent.');
  const al = await rijen(o.c, 'SELECT 1 AS er FROM code_gebruik WHERE account_id = ? AND code = ?', [id, r.code]);
  if (al.length) throw new SpelFout(409, 'al_gebruikt', 'Deze code heb je al gebruikt.');
  const w = leesJson(r.waarde) || {};
  let uit;
  if (r.soort === 'geld') {
    const munt = w.munt === 'bank' ? 'bank' : 'zwart';
    const bedrag = Number(w.bedrag);
    if (!Number.isSafeInteger(bedrag) || bedrag <= 0 || bedrag > GELD_MAX) throw new Error(`promocode ${r.code} heeft een ongeldig bedrag`);
    const b = await o.boek(munt, bedrag, 'code', { ref: r.code, detail: { code: r.code } });
    o.tegoed[munt] = b.saldo;
    uit = { soort: 'geld', geld: { munt, bedrag } };
  } else if (r.soort === 'lid') {
    const dagen = Number(w.dagen), nr = lid.tierNr(Number(w.tier));
    if (!Number.isInteger(dagen) || dagen < 1 || dagen > LID_CODE_DAGEN || nr < 1) throw new Error(`promocode ${r.code} heeft een ongeldig lidmaatschap`);
    const eerder = await rijen(o.c, "SELECT 1 AS er FROM lid_periode WHERE account_id = ? AND bron = 'code' LIMIT 1", [id]);
    if (eerder.length) throw new SpelFout(409, 'lid_code_gehad', 'Je hebt al eens lidmaatschap uit een code gehad.');
    const p = await lid.toekennen(o.c, { accountId: id, tier: nr, dagen, bron: 'code', reden: 'promocode ' + r.code, nu });
    uit = { soort: 'lid', lid: { tier: p.tier, van: p.van, tot: p.tot, dagen } };
  } else {
    throw new SpelFout(501, 'nog_niet', 'Deze code werkt nog niet.');
  }
  await rijen(o.c, 'INSERT INTO code_gebruik (account_id, code, t) VALUES (?, ?, ?)', [id, r.code, new Date(nu)]);
  await rijen(o.c, 'UPDATE codes SET gebruikt = gebruikt + 1 WHERE code = ?', [r.code]);
  return uit;
}

// ---------------------------------------------------------------------------------------------------- routes

function codesRoutes(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const geheim = () => ctx.config && ctx.config.geheimen && ctx.config.geheimen.OW_GEHEIM;
  const rem = maakRem(klok);
  ctx.codesRem = rem;
  const doe = fn => (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    Promise.resolve().then(() => fn(req, res)).catch(e => (e instanceof SpelFout ? stuurFout(res, e) : next(e)));
  };

  app.post('/api/codes', sessie(ctx), vereisApparaat(ctx), json, doe(async (req, res) => {
    const b = req.body || {};
    VELDEN.eis(b, ['code']);
    const id = req.account.id;
    const ruw = typeof b.code === 'string' ? b.code.trim().slice(0, 60) : '';
    if (!ruw) throw new SpelFout(400, 'ongeldig', 'Vul een code in.');
    const kaart = isCadeau(ruw);
    const kAcc = 'a:' + id;
    const kIp = 'i:' + (req.owIpHash ? Buffer.from(req.owIpHash).toString('hex') : (req.socket && req.socket.remoteAddress) || '?');
    const wacht = Math.max(rem.wacht(kAcc, REM.account), kaart ? rem.wacht(kIp, REM.ip) : 0);
    if (wacht) return stuurRem(res, wacht);
    try {
      const uit = await opdracht.voer(ctx.db, {
        accountId: id, sleutel: b.opdracht, herkomst: 'speler', route: 'codes', verzoek: { code: normaal(ruw) }, nu: klok()
      }, async o => {
        const x = kaart ? await cadeau(o, geheim(), ruw) : await promo(o, ruw);
        return Object.assign(x, { lidNu: await lid.stand(o.c, id, o.nu) });
      });
      res.json(uit.antwoord);
    } catch (e) {
      if (e instanceof SpelFout && e.extra && e.extra.mislukt) {
        rem.fout(kAcc, REM.account);
        if (kaart) rem.fout(kIp, REM.ip);
        delete e.extra.mislukt;
      }
      throw e;
    }
  }));

  // ------------------------------------------------------------------------------------------------ beheer
  const isBeheer = [beheer.vereisBeheer(ctx)];
  const gevoelig = [beheer.vereisBeheer(ctx), beheer.vereisBevestigd(), json];

  function reden(b) {
    const r = typeof b.reden === 'string' ? b.reden.trim() : '';
    if (r.length < 3 || r.length > 300) throw new SpelFout(400, 'reden', 'Geef een reden (3 tot 300 tekens).');
    return r;
  }
  const datum = (x, wat) => {
    if (x === undefined || x === null) return null;
    const t = new Date(x).getTime();
    if (!Number.isFinite(t)) throw new SpelFout(400, 'ongeldig', `Ongeldige datum bij ${wat}.`);
    return t;
  };

  app.get('/api/beheer/codes', isBeheer, doe(async (req, res) => {
    const promoRijen = await rijen(ctx.db, 'SELECT code, soort, waarde, max_totaal, gebruikt, min_xp, van, tot, actief, gemaakt_op FROM codes ORDER BY gemaakt_op DESC LIMIT 500');
    const partijen = await rijen(ctx.db, `SELECT partij, tier, dagen, MAX(geldig_tot) AS geldig_tot, COUNT(*) AS aantal,
      SUM(gebruikt_door IS NOT NULL) AS gebruikt, SUM(geblokkeerd) AS geblokkeerd, MIN(id) AS eerste
      FROM cadeaucodes GROUP BY partij, tier, dagen ORDER BY eerste DESC LIMIT 500`);
    res.json({
      promo: promoRijen.map(r => ({ code: r.code, soort: r.soort, waarde: leesJson(r.waarde), maxTotaal: r.max_totaal == null ? null : Number(r.max_totaal),
        gebruikt: Number(r.gebruikt), minXp: Number(r.min_xp), van: r.van, tot: r.tot, actief: !!Number(r.actief) })),
      partijen: partijen.map(r => ({ partij: r.partij, tier: lid.NAAM[Number(r.tier)], dagen: Number(r.dagen), geldigTot: r.geldig_tot,
        aantal: Number(r.aantal), gebruikt: Number(r.gebruikt), geblokkeerd: Number(r.geblokkeerd) }))
    });
  }));

  app.post('/api/beheer/codes/partij', gevoelig, doe(async (req, res) => {
    const b = req.body || {};
    const r = reden(b);
    const partij = typeof b.partij === 'string' ? b.partij.trim().toLowerCase() : '';
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(partij)) throw new SpelFout(400, 'ongeldig', 'Geef de partij een naam van 2 tot 40 tekens (letters, cijfers, -).');
    if (!Number.isInteger(b.aantal) || b.aantal < 1 || b.aantal > PARTIJ_MAX) throw new SpelFout(400, 'ongeldig', `Kies 1 tot ${PARTIJ_MAX} codes.`);
    if (!(b.tier === 1 || b.tier === 2 || b.tier === 'vip' || b.tier === 'hr')) throw new SpelFout(400, 'ongeldig', 'Kies VIP of High roller.');
    if (!Number.isInteger(b.dagen) || b.dagen < 1 || b.dagen > CADEAU_DAGEN_MAX) throw new SpelFout(400, 'ongeldig', `Kies 1 tot ${CADEAU_DAGEN_MAX} dagen.`);
    const nu = klok();
    const geldigTot = datum(b.geldig_tot, 'geldig tot');
    if (geldigTot != null && geldigTot <= nu) throw new SpelFout(400, 'ongeldig', 'Geldig tot moet in de toekomst liggen.');
    const al = await rijen(ctx.db, 'SELECT 1 AS er FROM cadeaucodes WHERE partij = ? LIMIT 1', [partij]);
    if (al.length) throw new SpelFout(409, 'partij_bestaat', 'Deze partij bestaat al. Kies een andere naam.');
    const g = geheim();
    const codes = [];
    while (codes.length < b.aantal) {
      const code = maakCadeauCode();
      const r2 = await rijen(ctx.db, `INSERT IGNORE INTO cadeaucodes (hash, begin, partij, tier, dagen, geldig_tot, gemaakt_door)
        VALUES (?, ?, ?, ?, ?, ?, ?)`, [hashVan(g, code), normaal(code).slice(2, 6), partij, lid.tierNr(b.tier), b.dagen,
        geldigTot == null ? null : new Date(geldigTot), req.account.id]);
      if (r2.affectedRows === 1) codes.push(code);
    }
    await beheer.logBeheer(ctx.db, req, { actie: 'cadeau_partij', reden: r, detail: { partij, aantal: b.aantal, tier: lid.NAAM[lid.tierNr(b.tier)], dagen: b.dagen, geldigTot } });
    res.set('Content-Disposition', `attachment; filename="cadeaucodes-${partij}.json"`);
    res.json({ partij, tier: lid.NAAM[lid.tierNr(b.tier)], dagen: b.dagen, geldigTot, codes,
      let: 'Dit is de enige keer dat deze codes leesbaar zijn. Bewaar ze veilig.' });
  }));

  app.post('/api/beheer/codes/blokkeer', gevoelig, doe(async (req, res) => {
    const b = req.body || {};
    const r = reden(b);
    const partij = typeof b.partij === 'string' ? b.partij.trim().toLowerCase() : '';
    if (!partij) throw new SpelFout(400, 'ongeldig', 'Kies een partij.');
    const u = await rijen(ctx.db, 'UPDATE cadeaucodes SET geblokkeerd = 1 WHERE partij = ? AND gebruikt_door IS NULL AND geblokkeerd = 0', [partij]);
    await beheer.logBeheer(ctx.db, req, { actie: 'cadeau_blokkeer', reden: r, detail: { partij, aantal: u.affectedRows } });
    res.json({ partij, geblokkeerd: u.affectedRows });
  }));

  app.post('/api/beheer/codes/promo', gevoelig, doe(async (req, res) => {
    const b = req.body || {};
    const r = reden(b);
    const code = typeof b.code === 'string' ? normaal(b.code.trim()) : '';
    if (!/^[A-Z0-9]{3,40}$/.test(code) || CADEAU.test(code)) throw new SpelFout(400, 'ongeldig', 'Een code is 3 tot 40 letters en cijfers.');
    if (VERBODEN.has(code)) throw new SpelFout(400, 'verboden', 'Deze code was openbaar in het oude spel en komt niet terug.');
    const w = b.waarde && typeof b.waarde === 'object' ? b.waarde : {};
    let waarde;
    if (b.soort === 'geld') {
      if (!Number.isSafeInteger(w.bedrag) || w.bedrag < 1 || w.bedrag > GELD_MAX) throw new SpelFout(400, 'ongeldig', 'Geld: 1 cent tot € 1.000.');
      waarde = { bedrag: w.bedrag, munt: w.munt === 'bank' ? 'bank' : 'zwart' };
    } else if (b.soort === 'lid') {
      if (!(w.tier === 1 || w.tier === 2) || !Number.isInteger(w.dagen) || w.dagen < 1 || w.dagen > LID_CODE_DAGEN) {
        throw new SpelFout(400, 'ongeldig', `Lidmaatschap: tier 1 of 2 en 1 tot ${LID_CODE_DAGEN} dagen.`);
      }
      waarde = { tier: w.tier, dagen: w.dagen };
    } else {
      throw new SpelFout(400, 'ongeldig', 'Kies geld of lid. Codes voor spullen komen later.');
    }
    const max = b.max_totaal == null ? null : b.max_totaal;
    if (max !== null && (!Number.isInteger(max) || max < 1)) throw new SpelFout(400, 'ongeldig', 'Maximum moet een positief getal zijn.');
    const minXp = b.min_xp == null ? 0 : b.min_xp;
    if (!Number.isSafeInteger(minXp) || minXp < 0) throw new SpelFout(400, 'ongeldig', 'Minimale XP moet 0 of meer zijn.');
    const van = datum(b.van, 'van'), tot = datum(b.tot, 'tot');
    if (van != null && tot != null && tot <= van) throw new SpelFout(400, 'ongeldig', 'Tot moet na van liggen.');
    try {
      await rijen(ctx.db, `INSERT INTO codes (code, soort, waarde, max_totaal, min_xp, van, tot, actief, door, gemaakt_op)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`, [code, b.soort, JSON.stringify(waarde), max, minXp,
        van == null ? null : new Date(van), tot == null ? null : new Date(tot), req.account.id, new Date(klok())]);
    } catch (e) {
      if (e && e.code === 'ER_DUP_ENTRY') throw new SpelFout(409, 'bestaat', 'Deze code bestaat al.');
      throw e;
    }
    await beheer.logBeheer(ctx.db, req, { actie: 'promo_maak', reden: r, detail: { code, soort: b.soort, waarde, max, minXp, van, tot } });
    res.json({ code, soort: b.soort, waarde });
  }));

  app.post('/api/beheer/codes/promo/uit', gevoelig, doe(async (req, res) => {
    const b = req.body || {};
    const r = reden(b);
    const code = typeof b.code === 'string' ? normaal(b.code) : '';
    const u = await rijen(ctx.db, 'UPDATE codes SET actief = 0 WHERE code = ?', [code]);
    if (!u.affectedRows) throw new SpelFout(404, 'onbekend', 'Deze code bestaat niet.');
    await beheer.logBeheer(ctx.db, req, { actie: 'promo_uit', reden: r, detail: { code } });
    res.json({ code, actief: false });
  }));
}

module.exports = codesRoutes;
module.exports.normaal = normaal;
module.exports.isCadeau = isCadeau;
module.exports.hashVan = hashVan;
module.exports.maakCadeauCode = maakCadeauCode;
module.exports.TEKENS = TEKENS;
module.exports.VERBODEN = VERBODEN;
