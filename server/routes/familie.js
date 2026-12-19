'use strict';
// Families op de server (M2-08, gat G2; ontwerp 01 §11 versie 2, advies 01-spel/08 §3.2 tot §3.5, FEITEN §7.6).
//
//   GET  /api/familie                          de twaalf families met stand, leiding en kas; je eigen lidmaatschap,
//                                              je slagen deze periode en wat er nog uitbetaald wordt
//   POST /api/familie/kies {familie, opdracht} lid worden (vanaf de rang van de familie; wisselen hooguit eens per 7 dagen;
//                                              de vier families met extra eisen (FAM.EISEN) controleren die: 409 'eisen'
//                                              (een spelregel, geen verboden toegang; speeltest desktop punt 8)
//   POST /api/familie/stoel {stoel: 'onder1'|'onder2', opdracht}   een vrije Onderbaas-stoel nemen, met de regels van de stoel
//                                              (Rechterhand, account een week); tot de periode afloopt, dan kiest de taak opnieuw
//   In GET staat per familie `eisen` ([{soort, nodig, tekst, heb, gehaald}]) en `account` ({gemaakt, dagen, stoelVanaf}).
//   POST /api/familie/verlaat {opdracht}       weggaan; een stoel die je had, gaat terug naar de computerbaas
//   POST /api/familie/slag/start {opdracht}    alleen in de oorlog (laatste 24 uur van de periode), 3 per periode, 15 energie;
//                                              geeft het zaad, de rondes volgen daaruit (gedeeld/data/families.js)
//   POST /api/familie/slag/ronde {nr, opdracht}  per ronde (0 tot 5) het signaal en de tegenpartij, pas als die ronde begint
//   POST /api/familie/slag/eind {tikken, opdracht}   de server speelt na met hetzelfde zaad en telt de punten
//   (het zaad blijft op de server: de browser krijgt alleen `beeld`, een los zaad voor het decor; balansronde 12 dec)
//   POST /api/familie/duel/start {opdracht}    duel om de Baas-stoel: 1 per speldag, account 7 dagen, rang Rechterhand
//   POST /api/familie/duel/ronde {nr, opdracht}  als bij de slag
//   POST /api/familie/duel/eind {tikken, opdracht}   gewonnen: de stoel is van jou als niemand je voor was, 24 uur beschermd
//
// Wat hier vastligt:
//   - Eén stand voor iedereen per periode; de taak server/taken/familie-periode.js sluit hem af (precies één keer).
//   - Nooit meer dan één Baas: de rij (familie_id, 'baas') bestaat één keer (PK) en wordt binnen de opdracht met FOR UPDATE
//     vergrendeld; wie wint terwijl een ander net de stoel nam, krijgt 'te_laat' en de stoel blijft bij de ander.
//   - Een slag is een puntentelling. Verliezen of er niet zijn kost niets: geen geld, geen bezit, geen lidmaatschap. Alleen
//     wie zelf een slag begint, betaalt de energie daarvoor.
//   - Familiekas: elke mutatie is een regel in familie_kas met het saldo erna; geld van of naar een speler is in dezelfde
//     transactie ook een regel in zijn grootboek (familie_uit, familie_in). kasControle() rekent dat na.
//   - Geen voordeel voor leden (VIP, High roller): niets hier hangt af van het lidmaatschap.
//   - Sloten: tegoed van de speler (opdracht) → familie_lid → fam_stoel / familie (kas). Nooit andersom.
//
// Voor andere pakketten: afdracht(o, buit) binnen opdracht.voer (bijvoorbeeld na de buit van een klus) haalt 2% voor de kas.

const crypto = require('crypto');
const express = require('express');
const FAM = require('../../gedeeld/data/families');
const R = require('../../gedeeld/bronnen');
const TIJD = require('../../gedeeld/tijd');
const opdracht = require('../lib/opdracht');
const bron = require('../lib/bron');
const wacht = require('../lib/wacht');
const signalen = require('../lib/signalen');
const VELDEN = require('../lib/velden');
const { SpelFout, rijen, getal } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const F = FAM.F;
const json = express.json({ limit: '4kb' });
const DAG = 864e5;
const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

// ---------------------------------------------------------------- lidmaatschap

async function lidVan(c, id, slot = false) {
  const r = await rijen(c, `SELECT account_id, familie_id, eer, klus_eer_dag, klus_eer, sinds, actief_op FROM familie_lid
    WHERE account_id = ?${slot ? ' FOR UPDATE' : ''}`, [id]);
  if (!r.length) return null;
  const x = r[0];
  return { id: Number(x.account_id), familie: x.familie_id, eer: getal(x.eer), sinds: ms(x.sinds), actief: ms(x.actief_op),
    klusEerDag: x.klus_eer_dag ? String(x.klus_eer_dag instanceof Date ? x.klus_eer_dag.toISOString().slice(0, 10) : x.klus_eer_dag).slice(0, 10) : null,
    klusEer: Number(x.klus_eer) };
}

function eisLid(lid) {
  if (!lid) throw new SpelFout(409, 'geen_familie', 'Je zit nog niet bij een familie.');
  return lid;
}

async function account(c, id) {
  const r = await rijen(c, 'SELECT id, straatnaam, gemaakt_op, gezien_op FROM accounts WHERE id = ?', [id]);
  if (!r.length) throw new SpelFout(404, 'geen_account', 'Dit account bestaat niet.');
  return { id, naam: r[0].straatnaam, gemaakt: ms(r[0].gemaakt_op), gezien: ms(r[0].gezien_op) };
}

// stoel vrijgeven die deze speler heeft (weggaan, wisselen)
// (eerst zoeken, dan op de sleutel bijwerken: zo vergrendelt dit alleen die ene stoel en geen gat in de index)
async function stoelVrij(c, id) {
  const r = await rijen(c, 'SELECT familie_id, stoel FROM fam_stoel WHERE account_id = ?', [id]);
  for (const s of r) {
    await rijen(c, `UPDATE fam_stoel SET account_id = NULL, sinds = NULL, beschermd_tot = NULL, profiel_rondes = NULL
      WHERE familie_id = ? AND stoel = ? AND account_id = ?`, [s.familie_id, s.stoel, id]);
  }
}

// Wat de extra eisen van een familie meten (FAM.EISEN): {klussen, dagen, gewassen, gemaakt}. Alleen wat er echt gebeurde.
async function eisStand(q, id, nu) {
  const [kl, ww, ac] = await Promise.all([
    rijen(q, "SELECT COUNT(*) AS n FROM klus_ticket WHERE account_id = ? AND soort = 'klus' AND status = 'klaar'", [id]),
    rijen(q, 'SELECT COALESCE(SUM(uit), 0) AS s FROM witwas WHERE account_id = ? AND uitbetaald_op IS NOT NULL', [id]),
    rijen(q, 'SELECT gemaakt_op FROM accounts WHERE id = ?', [id])
  ]);
  const gemaakt = ac.length ? ms(ac[0].gemaakt_op) : nu;
  return { klussen: Number(kl[0].n), gewassen: getal(ww[0].s), dagen: Math.max(0, Math.floor((nu - gemaakt) / DAG)), gemaakt };
}

async function kies(o, b) {
  const f = FAM.familie(b.familie);
  if (!f) throw new SpelFout(400, 'ongeldig', 'Kies een familie.');
  if (o.tegoed.rang < f.vanafRang) throw new SpelFout(403, 'rang_te_laag', 'Deze familie neemt je pas op een hogere rang aan.', { rang: f.vanafRang });
  const lid = await lidVan(o.c, o.accountId, true);
  if (lid && lid.familie === f.id) return { familie: f.id, al: true };
  if (f.eisen) {
    const eisen = FAM.eisenStand(f, await eisStand(o.c, o.accountId, o.nu));
    const mist = eisen.filter(e => !e.gehaald);
    if (mist.length) throw new SpelFout(409, 'eisen', `${f.naam} vraagt meer: ${mist.map(e => e.tekst.charAt(0).toLowerCase() + e.tekst.slice(1)).join(' en ')}.`, { eisen });
  }
  if (lid && lid.sinds + F.WISSELEN_MS > o.nu) {
    throw new SpelFout(409, 'te_vroeg', 'Je kunt pas een week nadat je erbij kwam van familie wisselen.', { vanaf: lid.sinds + F.WISSELEN_MS });
  }
  if (lid) {
    await stoelVrij(o.c, o.accountId);
    await rijen(o.c, 'UPDATE familie_lid SET familie_id = ?, eer = 0, klus_eer = 0, klus_eer_dag = NULL, sinds = ?, actief_op = ? WHERE account_id = ?',
      [f.id, new Date(o.nu), new Date(o.nu), o.accountId]);
  } else {
    await rijen(o.c, 'INSERT INTO familie_lid (account_id, familie_id, eer, sinds, actief_op) VALUES (?, ?, 0, ?, ?)',
      [o.accountId, f.id, new Date(o.nu), new Date(o.nu)]);
  }
  return { familie: f.id, al: false };
}

async function verlaat(o) {
  const lid = eisLid(await lidVan(o.c, o.accountId, true));
  await stoelVrij(o.c, o.accountId);
  await rijen(o.c, 'DELETE FROM familie_lid WHERE account_id = ?', [o.accountId]);
  return { verlaten: lid.familie };
}

// ---------------------------------------------------------------- familiekas

/*
 * Eén regel in de kas (binnen een transactie). Vergrendelt de familie, schrijft de regel met het saldo erna en past
 * familie.kas aan. Onder nul wordt geweigerd. opt = { accountId, grootboekId, periode, t }.
 */
async function kasBoek(c, familieId, bedrag, soort, opt = {}) {
  if (!Number.isSafeInteger(bedrag) || bedrag === 0) throw new Error('kasbedrag moet een geheel getal zijn en niet 0');
  const r = await rijen(c, 'SELECT kas FROM familie WHERE id = ? FOR UPDATE', [familieId]);
  if (!r.length) throw new Error('onbekende familie: ' + familieId);
  const na = getal(r[0].kas) + bedrag;
  if (na < 0) throw new SpelFout(409, 'kas_leeg', 'Er staat niet genoeg in de familiekas.');
  const t = new Date(opt.t || Date.now());
  await rijen(c, `INSERT INTO familie_kas (familie_id, t, bedrag, saldo_na, soort, account_id, grootboek_id, periode)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [familieId, t, bedrag, na, soort, opt.accountId || null, opt.grootboekId || null, opt.periode == null ? null : opt.periode]);
  await rijen(c, 'UPDATE familie SET kas = ?, bijgewerkt_op = ? WHERE id = ?', [na, t, familieId]);
  return na;
}

/*
 * Afdracht aan de familiekas over een buit (binnen opdracht.voer; het tegoed is vergrendeld). 2% van de buit gaat van het
 * zwart van de speler naar de kas, 30% daarvan meteen naar omkoping. Plus eer uit klussen, begrensd per speldag.
 * Geeft null als de speler geen familie heeft of de afdracht 0 is, anders { familie, afdracht, put, kas, eer }.
 */
async function afdracht(o, buit, opt = {}) {
  const lid = await lidVan(o.c, o.accountId, true);
  if (!lid) return null;
  const a = FAM.afdracht(buit);
  const dag = TIJD.dag(o.nu);
  const eerAl = lid.klusEerDag === dag ? lid.klusEer : 0;
  const eer = Math.max(0, Math.min(F.EER_KLUS, F.EER_KLUS_DAG - eerAl));
  await rijen(o.c, 'UPDATE familie_lid SET eer = eer + ?, klus_eer = ?, klus_eer_dag = ?, actief_op = ? WHERE account_id = ?',
    [eer, eerAl + eer, dag, new Date(o.nu), o.accountId]);
  if (a.afdracht <= 0) return { familie: lid.familie, afdracht: 0, put: 0, kas: 0, eer };
  const g = await o.boek('zwart', -a.afdracht, 'familie_uit', { ref: 'famkas:' + lid.familie, detail: { buit, deel: F.AFDRACHT, ref: opt.ref || null } });
  if (o.tegoed) o.tegoed.zwart = g.saldo;
  await kasBoek(o.c, lid.familie, a.afdracht, 'afdracht', { accountId: o.accountId, grootboekId: g.id, t: o.nu });
  if (a.put > 0) await kasBoek(o.c, lid.familie, -a.put, 'omkoop', { t: o.nu });
  return { familie: lid.familie, afdracht: a.afdracht, put: a.put, kas: a.kas, eer };
}

/*
 * Klopt de kas met het grootboek? Per familie: familie.kas = som van familie_kas = laatste saldo_na; elke regel met een
 * speler hoort bij precies één regel in diens grootboek met het tegengestelde bedrag en soort familie_uit (afdracht) of
 * familie_in (uitkering); en elke grootboekregel met ref 'famkas:…' heeft zijn regel in de kas.
 * Geeft { ok, verschillen: [...] }.
 */
async function kasControle(q) {
  const verschillen = [];
  const fam = await rijen(q, `SELECT f.id, f.kas, COALESCE(SUM(k.bedrag), 0) AS som, COUNT(k.id) AS n,
      (SELECT k2.saldo_na FROM familie_kas k2 WHERE k2.familie_id = f.id ORDER BY k2.id DESC LIMIT 1) AS laatste
    FROM familie f LEFT JOIN familie_kas k ON k.familie_id = f.id GROUP BY f.id, f.kas`);
  for (const f of fam) {
    const kas = getal(f.kas), som = getal(f.som), laatste = f.laatste == null ? 0 : getal(f.laatste);
    if (kas !== som || kas !== laatste) verschillen.push({ familie: f.id, kas, som, laatste });
  }
  const los = await rijen(q, `SELECT k.id, k.soort, k.bedrag, k.account_id, g.id AS gid, g.account_id AS gacc, g.bedrag AS gbedrag, g.soort AS gsoort
    FROM familie_kas k LEFT JOIN grootboek g ON g.id = k.grootboek_id WHERE k.soort IN ('afdracht','uitkering')`);
  for (const k of los) {
    const goed = k.gid != null && Number(k.gacc) === Number(k.account_id) && getal(k.gbedrag) === -getal(k.bedrag)
      && k.gsoort === (k.soort === 'afdracht' ? 'familie_uit' : 'familie_in');
    if (!goed) verschillen.push({ kasRegel: Number(k.id), soort: k.soort, grootboek: k.gid == null ? null : Number(k.gid) });
  }
  const wees = await rijen(q, `SELECT g.id FROM grootboek g LEFT JOIN familie_kas k ON k.grootboek_id = g.id
    WHERE g.soort IN ('familie_uit','familie_in') AND g.ref LIKE 'famkas:%' AND k.id IS NULL`);
  for (const g of wees) verschillen.push({ grootboekZonderKas: Number(g.id) });
  return { ok: verschillen.length === 0, verschillen };
}

// ---------------------------------------------------------------- slag

function zaad() { return crypto.randomBytes(4).readUInt32BE(0); }

async function standNu(c) {
  const r = await rijen(c, 'SELECT id, macht, plek, leden FROM familie ORDER BY plek, nr');
  return r.map(x => ({ id: x.id, macht: Number(x.macht), plek: Number(x.plek), leden: Number(x.leden) }));
}

// slagen die langer dan 5 minuten lopen, gelden als verloren: 0 punten, verder niets
async function verloopSlagen(c, id, nu) {
  await rijen(c, `UPDATE fam_slag SET status = 'verlopen', punten = 0, eind_op = ? WHERE account_id = ? AND status = 'loopt' AND start_op <= ?`,
    [new Date(nu), id, new Date(nu - F.SLAG_DUUR_MS)]);
}

async function slagStart(o) {
  const lid = eisLid(await lidVan(o.c, o.accountId, true));
  const p = FAM.periode(o.nu);
  if (o.nu < p.oorlogVan) throw new SpelFout(409, 'geen_oorlog', 'De oorlog begint pas in de tweede helft van de periode.', { vanaf: p.oorlogVan });
  await verloopSlagen(o.c, o.accountId, o.nu);
  const al = await rijen(o.c, 'SELECT nr, status FROM fam_slag WHERE account_id = ? AND periode = ? ORDER BY nr FOR UPDATE', [o.accountId, p.nr]);
  if (al.some(x => x.status === 'loopt')) throw new SpelFout(409, 'slag_loopt', 'Je bent al bezig met een slag.');
  if (al.length >= F.SLAGEN) throw new SpelFout(409, 'slagen_op', 'Je hebt je drie slagen van deze periode gespeeld.', { tot: p.eind });
  const st = await bron.laad(o.c, o.accountId, o.nu);
  bron.eisVrij(st, o.nu);
  const n = R.neemEnergie(st, F.SLAG_ENERGIE);
  if (!n.ok) throw new SpelFout(409, 'geen_energie', 'Je hebt niet genoeg energie.', { nodig: F.SLAG_ENERGIE });
  await bron.bewaar(o.c, o.accountId, st, o.nu);
  const f = FAM.familie(lid.familie);
  const tegen = FAM.tegen(await standNu(o.c), f.id);
  const z = zaad();
  const m = FAM.marge(o.tegoed.rang, f.vanafRang);
  const nr = al.length + 1;
  await rijen(o.c, `INSERT INTO fam_slag (account_id, periode, nr, familie_id, tegen, zaad, marge, start_op) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [o.accountId, p.nr, nr, f.id, tegen, z, m, new Date(o.nu)]);
  await rijen(o.c, 'UPDATE familie_lid SET actief_op = ? WHERE account_id = ?', [new Date(o.nu), o.accountId]);
  return { slag: { periode: p.nr, nr, beeld: zaad(), marge: m, rondes: F.RONDES, tegen, tot: o.nu + F.SLAG_DUUR_MS }, energie: F.SLAG_ENERGIE };
}

/*
 * De tikken uit de browser (M2-MG groep 5, MG.huidig.staat().tikken): hooguit 6 tijden in ms na het begin van elke ronde,
 * null zonder druk. De server vertrouwt alleen wat hij naspeelt (FAM.speelNa met zijn eigen zaad) en controleert daarnaast:
 *   - vorm: een lijst van hooguit 6 getallen tussen 0 en 60 s of null, anders 400 (er gebeurt niets);
 *   - tijd: sneller dan de rondes zelf duren (som van de signalen plus 120 ms per ronde, × 0,9) kan niet; dan telt het
 *     als een verloren slag (0 rondes) en, onder de helft, een signaal `tempo`;
 *   - reactie: 4 of meer rondes gewonnen met elke reactie onder 150 ms is een signaal `reactie` (uitslag blijft).
 * Overslaan of weglopen in het spel = een lege lijst: verloren, zoals niets doen.
 */
const SLAG_MIN_DEEL = 0.9, SLAG_SNEL_MS = 150, RONDE_SPELING = 50;
// Geen mens (misbruikronde 12 dec, FEITEN §13): gemeten op de ruwe reactie (de tik plus de correctie die de browser voor
// zijn bron aftrok: `correctie` in het lijf, hooguit CORRECTIE.max). Bij 4 of meer reacties is de middelste ruwe reactie onder
// MENS_MEDIAAN_MS, of liggen ze allemaal binnen MENS_SPREIDING_MS van elkaar: dan telt de slag als verloren (0 rondes) en
// krijgt de bewaker een signaal. Geen mens reageert ruw onder 110 ms of zes keer op 15 ms gelijk; een snelle speler op een
// telefoon (±170 ms na de correctie van 70 tot 95 ms, ruw ±250 ms) blijft er ruim buiten (A2-6, deel 4).
const MENS_MEDIAAN_MS = 110, MENS_SPREIDING_MS = 15;
const CORRECTIE_MAX = require('../../gedeeld/mg/tabel').CORRECTIE.max;
function geenMens(reacties, correctie = 0) {
  if (reacties.length < 4) return false;
  const c = typeof correctie === 'number' && isFinite(correctie) ? Math.max(0, Math.min(CORRECTIE_MAX, correctie)) : 0;
  const r = reacties.map(x => x + c).sort((a, b) => a - b);
  const mid = r.length % 2 ? r[(r.length - 1) / 2] : (r[r.length / 2 - 1] + r[r.length / 2]) / 2;
  return mid < MENS_MEDIAAN_MS || r[r.length - 1] - r[0] < MENS_SPREIDING_MS;
}
// Wanneer de server elke ronde uitgaf: in `wacht` onder 'slagronde:<nr>' of 'duelronde:<nr>', met tot = moment + 1 dag
// (zodat het opruimen van verlopen wachttijden ze niet weghaalt). Geen migratie nodig.
const RONDE_KEY = Object.freeze({ slag: 'slagronde', duel: 'duelronde' });
async function rondeTijden(c, id, wat, vanaf) {
  const r = await rijen(c, `SELECT sleutel, tot FROM wacht WHERE account_id = ? AND sleutel LIKE ?`, [id, RONDE_KEY[wat] + ':%']);
  const uit = [];
  for (const x of r) {
    const i = Number(String(x.sleutel).split(':')[1]), t = ms(x.tot) - DAG;
    if (Number.isInteger(i) && i >= 0 && i < F.RONDES && t >= vanaf) uit[i] = t;
  }
  return uit;
}
/*
 * Eén ronde uitgeven (POST .../ronde {nr}): alleen in volgorde, alleen voor de slag of het duel dat loopt, en elke ronde
 * één moment (een tweede vraag geeft hetzelfde antwoord). Geeft { nr, signaal, tegen }.
 */
async function rondeUit(o, b, wat) {
  const nr = b.nr;
  if (!Number.isInteger(nr) || nr < 0 || nr >= F.RONDES) throw new SpelFout(400, 'ongeldig', 'Deze ronde bestaat niet.');
  const r = wat === 'slag'
    ? await rijen(o.c, "SELECT zaad, start_op FROM fam_slag WHERE account_id = ? AND status = 'loopt' ORDER BY start_op DESC LIMIT 1 FOR UPDATE", [o.accountId])
    : await rijen(o.c, "SELECT zaad, start_op FROM fam_duel WHERE account_id = ? AND status = 'loopt' ORDER BY start_op DESC LIMIT 1 FOR UPDATE", [o.accountId]);
  if (!r.length) throw new SpelFout(409, wat === 'slag' ? 'geen_slag' : 'geen_duel', wat === 'slag' ? 'Je bent niet met een slag bezig.' : 'Je bent niet met een duel bezig.');
  const start = ms(r[0].start_op);
  if (start + F.SLAG_DUUR_MS < o.nu) throw new SpelFout(409, 'verlopen', 'Deze slag duurde te lang.');
  const tijden = await rondeTijden(o.c, o.accountId, wat, start);
  if (nr > 0 && tijden[nr - 1] == null) throw new SpelFout(409, 'volgorde', 'Eerst de vorige ronde.');
  if (tijden[nr] == null) await wacht.zet(o.c, o.accountId, `${RONDE_KEY[wat]}:${nr}`, o.nu + DAG);
  const x = FAM.rondes(Number(r[0].zaad))[nr];
  return { ronde: { nr, signaal: x.signaal, tegen: x.tegen } };
}
function tikkenVan(b) {
  const t = b.tikken == null ? [] : b.tikken;
  if (!Array.isArray(t) || t.length > F.RONDES || !t.every(x => x === null || (typeof x === 'number' && isFinite(x) && x >= 0 && x <= 60000))) {
    throw new SpelFout(400, 'ongeldig', 'Deze slag klopt niet.');
  }
  return t;
}
async function naspelen(o, zaad, tikken, marge, startMs, wat, correctie = 0) {
  const rs = FAM.rondes(zaad);
  // alleen een tik in een ronde die de server uitgaf, en niet eerder dan kan: tussen het uitgeven van deze ronde en de
  // volgende (of het einde) zit minstens de tijd van de tik
  const tijden = await rondeTijden(o.c, o.accountId, wat, startMs);
  tikken = tikken.map((t, i) => {
    if (typeof t !== 'number') return null;
    if (tijden[i] == null) return null;
    const volgende = tijden[i + 1] != null ? tijden[i + 1] : o.nu;
    return volgende - tijden[i] + RONDE_SPELING >= t ? t : null;
  });
  const minMs = rs.reduce((x, r) => x + r.signaal + 120, 0);
  const duur = o.nu - startMs;
  const gedrukt = tikken.some(x => typeof x === 'number');
  if (gedrukt && duur < SLAG_MIN_DEEL * minMs) {
    if (duur < 0.5 * minMs) {
      await signalen.schrijf(o.c, { accountId: o.accountId, soort: 'tempo', detail: `${wat}: ${duur} ms, rondes ${minMs} ms`,
        getallen: { wat, duurMs: duur, minMs }, nu: o.nu });
    }
    return Object.assign(FAM.speelNa(zaad, [], marge), { teSnel: true });
  }
  const uit = FAM.speelNa(zaad, tikken, marge);
  const reacties = rs.map((r, i) => (typeof tikken[i] === 'number' ? tikken[i] - r.signaal : null)).filter(x => x != null && x >= 120);
  if (geenMens(reacties, correctie)) {
    await signalen.schrijf(o.c, { accountId: o.accountId, soort: 'reactie', detail: `${wat}: geen mens, reacties ${reacties.join(', ')} ms`,
      getallen: { wat, reacties, geenMens: true }, nu: o.nu });
    return Object.assign(FAM.speelNa(zaad, [], marge), { geenMens: true });
  }
  if (uit.gewonnen >= 4 && reacties.length >= 4 && reacties.every(x => x < SLAG_SNEL_MS)) {
    await signalen.schrijf(o.c, { accountId: o.accountId, soort: 'reactie', detail: `${wat}: ${uit.gewonnen} rondes, reacties ${reacties.join(', ')} ms`,
      getallen: { wat, reacties }, nu: o.nu });
  }
  return uit;
}

async function slagEind(o, b) {
  const tikken = tikkenVan(b);
  const p = FAM.periode(o.nu);
  const r = await rijen(o.c, `SELECT periode, nr, familie_id, zaad, marge, start_op FROM fam_slag
    WHERE account_id = ? AND status = 'loopt' ORDER BY start_op DESC LIMIT 1 FOR UPDATE`, [o.accountId]);
  if (!r.length) throw new SpelFout(409, 'geen_slag', 'Je bent niet met een slag bezig.');
  const s = r[0];
  const telt = ms(s.start_op) + F.SLAG_DUUR_MS >= o.nu && Number(s.periode) === p.nr;
  const uit = telt ? await naspelen(o, Number(s.zaad), tikken, Number(s.marge), ms(s.start_op), 'slag', b.correctie) : { gewonnen: 0, uitslag: 'verlies', punten: 0 };
  await rijen(o.c, `UPDATE fam_slag SET status = ?, gewonnen = ?, punten = ?, eind_op = ? WHERE account_id = ? AND periode = ? AND nr = ?`,
    [telt ? 'klaar' : 'verlopen', uit.gewonnen, uit.punten, new Date(o.nu), o.accountId, s.periode, s.nr]);
  const eer = telt ? F.EER_SLAG[uit.uitslag] : 0;
  if (eer) {
    await rijen(o.c, 'UPDATE familie_lid SET eer = eer + ?, actief_op = ? WHERE account_id = ? AND familie_id = ?',
      [eer, new Date(o.nu), o.accountId, s.familie_id]);
  }
  return { uitslag: Object.assign({ periode: Number(s.periode), nr: Number(s.nr), telt, eer }, uit) };
}

// ---------------------------------------------------------------- stoelen en duel

async function stoelVan(c, familieId, stoel, slot = false) {
  const r = await rijen(c, `SELECT account_id, sinds, beschermd_tot, profiel_rondes FROM fam_stoel WHERE familie_id = ? AND stoel = ?${slot ? ' FOR UPDATE' : ''}`,
    [familieId, stoel]);
  const x = r[0];
  return { account: x.account_id == null ? null : Number(x.account_id), sinds: ms(x.sinds), beschermd: ms(x.beschermd_tot),
    rondes: x.profiel_rondes == null ? null : Number(x.profiel_rondes) };
}

// Een vrije Onderbaas-stoel nemen (de computer zit er). Dezelfde regels als bij het einde van de periode
// (taken/familie-periode.js): lid, rang Rechterhand, account een week oud, nog geen andere stoel. Bij het einde van de
// periode kiest de taak de twee leden met de meeste eer opnieuw; tot dan zit jij er.
async function stoelNeem(o, b) {
  if (b.stoel !== 'onder1' && b.stoel !== 'onder2') throw new SpelFout(400, 'ongeldig', 'Kies een Onderbaas-stoel.');
  const lid = eisLid(await lidVan(o.c, o.accountId, true));
  await eisStoelMag(o, lid);
  const al = await rijen(o.c, 'SELECT stoel FROM fam_stoel WHERE account_id = ?', [o.accountId]);
  if (al.length) throw new SpelFout(409, 'al_stoel', 'Je hebt al een stoel.', { stoel: al[0].stoel });
  const st = await stoelVan(o.c, lid.familie, b.stoel, true);
  if (!st || st.account_id != null) throw new SpelFout(409, 'bezet', 'Deze stoel is niet meer vrij.');
  await rijen(o.c, 'UPDATE fam_stoel SET account_id = ?, sinds = ? WHERE familie_id = ? AND stoel = ? AND account_id IS NULL',
    [o.accountId, new Date(o.nu), lid.familie, b.stoel]);
  return { stoel: { familie: lid.familie, stoel: b.stoel } };
}

async function eisStoelMag(o, lid) {
  const a = await account(o.c, o.accountId);
  if (a.gemaakt + F.STOEL_ACCOUNT_DAGEN * DAG > o.nu) {
    throw new SpelFout(403, 'account_te_jong', 'Een stoel kan pas als je account een week oud is.', { vanaf: a.gemaakt + F.STOEL_ACCOUNT_DAGEN * DAG });
  }
  if (o.tegoed.rang < F.STOEL_RANG) throw new SpelFout(403, 'rang_te_laag', 'Een stoel in de leiding kan pas vanaf Rechterhand.', { rang: F.STOEL_RANG });
  return lid;
}

async function duelStart(o) {
  const lid = await eisStoelMag(o, eisLid(await lidVan(o.c, o.accountId, true)));
  const f = FAM.familie(lid.familie);
  const dag = TIJD.dag(o.nu);
  const st = await stoelVan(o.c, f.id, 'baas');
  if (st.account === o.accountId) throw new SpelFout(409, 'al_baas', 'Je leidt deze familie al.');
  const al = await rijen(o.c, 'SELECT status FROM fam_duel WHERE account_id = ? AND dag = ? FOR UPDATE', [o.accountId, dag]);
  if (al.length) throw new SpelFout(409, 'duel_gedaan', 'Je hebt vandaag al een duel gespeeld.', { tot: TIJD.volgendeWissel(o.nu) });
  if (st.beschermd && st.beschermd > o.nu) throw new SpelFout(409, 'beschermd', 'De Baas is nog beschermd na zijn laatste duel.', { tot: st.beschermd });
  const z = zaad();
  const m = FAM.marge(o.tegoed.rang, f.vanafRang);
  const g = FAM.ghost(st.account == null ? null : st.rondes, f.nr);
  await rijen(o.c, `INSERT INTO fam_duel (account_id, dag, familie_id, zaad, marge, tegen_account, ghost, start_op) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [o.accountId, dag, f.id, z, m, st.account, g, new Date(o.nu)]);
  return { duel: { beeld: zaad(), marge: m, rondes: F.RONDES, teVerslaan: g, tegen: st.account == null ? { computer: true, naam: f.baas } : { computer: false },
    tot: o.nu + F.SLAG_DUUR_MS } };
}

async function duelEind(o, b) {
  const tikken = tikkenVan(b);
  const r = await rijen(o.c, `SELECT dag, familie_id, zaad, marge, tegen_account, ghost, start_op FROM fam_duel
    WHERE account_id = ? AND status = 'loopt' ORDER BY start_op DESC LIMIT 1 FOR UPDATE`, [o.accountId]);
  if (!r.length) throw new SpelFout(409, 'geen_duel', 'Je bent niet met een duel bezig.');
  const d = r[0];
  const zet = (status, g) => rijen(o.c, 'UPDATE fam_duel SET status = ?, gewonnen = ?, eind_op = ? WHERE account_id = ? AND dag = ?',
    [status, g, new Date(o.nu), o.accountId, d.dag]);
  if (ms(d.start_op) + F.SLAG_DUUR_MS < o.nu) { await zet('verlopen', 0); return { duel: { uitslag: 'verlopen' } }; }
  const uit = await naspelen(o, Number(d.zaad), tikken, Number(d.marge), ms(d.start_op), 'duel', b.correctie);
  if (uit.gewonnen <= Number(d.ghost)) {
    await zet('verloren', uit.gewonnen);
    return { duel: { uitslag: 'verloren', gewonnen: uit.gewonnen, teVerslaan: Number(d.ghost), teSnel: !!uit.teSnel, geenMens: !!uit.geenMens } };
  }
  // gewonnen: de stoel alleen als hij nog van dezelfde is als bij het begin, je nog lid bent en hij niet beschermd is
  const lid = await lidVan(o.c, o.accountId, true);
  const st = await stoelVan(o.c, d.familie_id, 'baas', true);
  const tegen = d.tegen_account == null ? null : Number(d.tegen_account);
  if (!lid || lid.familie !== d.familie_id || st.account !== tegen || (st.beschermd && st.beschermd > o.nu)) {
    await zet('te_laat', uit.gewonnen);
    return { duel: { uitslag: 'te_laat', gewonnen: uit.gewonnen } };
  }
  await stoelVrij(o.c, o.accountId);                  // een Onderbaas die Baas wordt, laat zijn oude stoel los
  await rijen(o.c, `UPDATE fam_stoel SET account_id = ?, sinds = ?, beschermd_tot = ?, profiel_rondes = ? WHERE familie_id = ? AND stoel = 'baas'`,
    [o.accountId, new Date(o.nu), new Date(o.nu + F.BESCHERMD_MS), uit.gewonnen, d.familie_id]);
  await zet('gewonnen', uit.gewonnen);
  await rijen(o.c, 'UPDATE familie_lid SET actief_op = ? WHERE account_id = ?', [new Date(o.nu), o.accountId]);
  return { duel: { uitslag: 'gewonnen', gewonnen: uit.gewonnen, baas: true, beschermdTot: o.nu + F.BESCHERMD_MS } };
}

// ---------------------------------------------------------------- overzicht

async function overzicht(q, id, nu) {
  const p = FAM.periode(nu);
  const es = id ? await eisStand(q, id, nu) : null;
  const fam = await rijen(q, 'SELECT id, macht, plek, periode, kas FROM familie ORDER BY plek, nr');
  const leden = await rijen(q, 'SELECT familie_id, COUNT(*) AS n FROM familie_lid GROUP BY familie_id');
  const stoelen = await rijen(q, `SELECT s.familie_id, s.stoel, s.account_id, s.sinds, s.beschermd_tot, a.straatnaam, a.tier, a.tier_tot
    FROM fam_stoel s LEFT JOIN accounts a ON a.id = s.account_id`);
  const n = Object.fromEntries(leden.map(x => [x.familie_id, Number(x.n)]));
  const families = fam.map(x => {
    const f = FAM.familie(x.id);
    const zit = w => {
      const s = stoelen.find(y => y.familie_id === x.id && y.stoel === w);
      if (!s || s.account_id == null) return w === 'baas' ? { computer: true, naam: f.baas } : null;
      // lid: het label aan tafel ('gratis' | 'vip' | 'hr'), uit de kopie met tier_tot (voorbij tier_tot is het gratis)
      return { computer: false, naam: s.straatnaam, sinds: ms(s.sinds), beschermdTot: ms(s.beschermd_tot),
        lid: require('../lib/lid').uitAccount({ tier: s.tier, tier_tot: s.tier_tot }, nu) };
    };
    return { id: f.id, naam: f.naam, sterk: f.sterk, vanafRang: f.vanafRang, eisen: es ? FAM.eisenStand(f, es) : FAM.eisenVan(f), deel: f.deel,
      macht: Number(x.macht), plek: Number(x.plek), leden: n[f.id] || 0, kas: getal(x.kas),
      // stoel per onderbaas ('onder1' | 'onder2'), zodat de pagina weet welke stoel vrij is (A2-3)
      baas: zit('baas'), onderbazen: ['onder1', 'onder2'].map(w => { const z = zit(w); return z ? Object.assign({ stoel: w }, z) : null; }).filter(Boolean),
      vrijeStoelen: ['onder1', 'onder2'].filter(w => !zit(w)) };
  });
  let jij = null;
  if (id) {
    const lid = await lidVan(q, id);
    if (lid) {
      const sl = await rijen(q, 'SELECT nr, status, gewonnen, punten, start_op FROM fam_slag WHERE account_id = ? AND periode = ? ORDER BY nr', [id, p.nr]);
      const stoel = stoelen.find(s => Number(s.account_id) === id);
      const duel = await rijen(q, 'SELECT status FROM fam_duel WHERE account_id = ? AND dag = ?', [id, TIJD.dag(nu)]);
      jij = {
        familie: lid.familie, eer: lid.eer, sinds: lid.sinds, wisselenVanaf: lid.sinds + F.WISSELEN_MS,
        stoel: stoel ? stoel.stoel : null,
        tegen: FAM.tegen(families, lid.familie),
        slagen: sl.map(x => ({ nr: Number(x.nr), status: x.status, gewonnen: x.gewonnen == null ? null : Number(x.gewonnen), punten: Number(x.punten) })),
        slagenOver: Math.max(0, F.SLAGEN - sl.length),
        // een slag die nog loopt (verversen midden in het spel): de pagina rondt hem af als verloren
        slagLoopt: sl.some(x => x.status === 'loopt' && ms(x.start_op) + F.SLAG_DUUR_MS > nu),
        duelVandaag: duel.length ? duel[0].status : null
      };
    }
    const bel = await rijen(q, `SELECT periode, soort, familie_id, bedrag, plek, betaald_op FROM fam_beloning WHERE account_id = ?
      ORDER BY periode DESC LIMIT 10`, [id]);
    const bl = bel.map(x => ({ periode: Number(x.periode), soort: x.soort, familie: x.familie_id, bedrag: getal(x.bedrag),
      plek: x.plek == null ? null : Number(x.plek), betaald: x.betaald_op != null }));
    jij = jij ? Object.assign(jij, { beloningen: bl }) : (bl.length ? { familie: null, beloningen: bl } : null);
    // de aanmaakdatum van je account voor de eis van een week bij de stoelen en het duel (F.STOEL_ACCOUNT_DAGEN)
    if (jij) Object.assign(jij, { accountGemaakt: es.gemaakt, stoelVanaf: es.gemaakt + F.STOEL_ACCOUNT_DAGEN * DAG });
  }
  return {
    periode: { nr: p.nr, start: p.start, oorlogVan: p.oorlogVan, eind: p.eind, oorlog: nu >= p.oorlogVan },
    regels: { slagen: F.SLAGEN, energie: F.SLAG_ENERGIE, rondes: F.RONDES, stoelRang: F.STOEL_RANG, afdracht: F.AFDRACHT,
      stoelAccountDagen: F.STOEL_ACCOUNT_DAGEN },
    account: es ? { gemaakt: es.gemaakt, dagen: es.dagen, stoelVanaf: es.gemaakt + F.STOEL_ACCOUNT_DAGEN * DAG } : null,
    families, jij
  };
}

// ---------------------------------------------------------------- routes

function familie(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const lezen = [sessie(ctx)];
  const schrijven = [sessie(ctx), vereisApparaat(ctx), json];

  function speler(req) {
    const id = req.account && Number(req.account.id);
    if (!Number.isInteger(id) || id <= 0) throw new SpelFout(401, 'niet_ingelogd', 'Log eerst in.');
    if (!ctx.db) throw new SpelFout(503, 'druk', 'Even druk. Probeer het zo opnieuw.');
    return id;
  }
  const doe = fn => (req, res, next) => {
    res.set('X-OW-Tijd', String(klok()));
    Promise.resolve().then(() => fn(req, res)).catch(e => (e instanceof SpelFout ? stuurFout(res, e) : next(e)));
  };
  const stuur = (res, a) => res.status(200).set('Cache-Control', 'no-store').json(a);

  app.get('/api/familie', lezen, doe(async (req, res) => {
    const id = speler(req);
    stuur(res, await overzicht(ctx.db, id, klok()));
  }));

  function actie(pad, route, velden, fn) {
    app.post(pad, schrijven, doe(async (req, res) => {
      const id = speler(req);
      const b = req.body || {};
      const verzoek = {};
      for (const v of velden) verzoek[v] = b[v];
      VELDEN.eis(b, velden);
      const nu = klok();
      const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: b.opdracht, herkomst: 'speler', route, verzoek, nu }, o => fn(o, b));
      stuur(res, uit.antwoord);
    }));
  }

  actie('/api/familie/kies', 'familie/kies', ['familie'], kies);
  actie('/api/familie/verlaat', 'familie/verlaat', [], verlaat);
  actie('/api/familie/stoel', 'familie/stoel', ['stoel'], stoelNeem);
  actie('/api/familie/slag/start', 'familie/slag-start', [], slagStart);
  actie('/api/familie/slag/ronde', 'familie/slag-ronde', ['nr'], (o, b) => rondeUit(o, b, 'slag'));
  actie('/api/familie/slag/eind', 'familie/slag-eind', ['tikken', 'correctie'], slagEind);
  actie('/api/familie/duel/ronde', 'familie/duel-ronde', ['nr'], (o, b) => rondeUit(o, b, 'duel'));
  actie('/api/familie/duel/start', 'familie/duel-start', [], duelStart);
  actie('/api/familie/duel/eind', 'familie/duel-eind', ['tikken', 'correctie'], duelEind);
}

module.exports = familie;
module.exports.afdracht = afdracht;
module.exports.kasBoek = kasBoek;
module.exports.kasControle = kasControle;
module.exports.lidVan = lidVan;
module.exports.overzicht = overzicht;
module.exports.stoelVrij = stoelVrij;
module.exports.geenMens = geenMens;
module.exports.MENS = { MEDIAAN_MS: MENS_MEDIAAN_MS, SPREIDING_MS: MENS_SPREIDING_MS };
