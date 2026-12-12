'use strict';
// Familieperiode (M2-08, gat G2; ontwerp 01 §11, advies 01-spel/08 §3.2 en §3.3). Draait elke minuut.
//
// 1  Afsluiten: elke periode van 48 uur (20:00 tot 20:00 Amsterdam) die voorbij is, sluit precies één keer af. Het slot is
//    de PK van fam_periode_af: de eerste INSERT wint; een tweede run (of een tweede server, of twee aanroepen tegelijk)
//    wacht op die rij en krijgt daarna 'bestaat al' en doet niets. Alles van één afsluiting zit in die ene transactie:
//    de nieuwe stand (fam_periode, familie.macht en plek), de beloningen per speler (fam_beloning) en de Onderbazen.
//    Er gaat in die transactie nog geen geld; zo raakt hij nooit het tegoed van een speler.
// 2  Uitbetalen: elke open beloning in een eigen opdracht van de speler (tegoed vergrendeld): grootboek familie_in, bij een
//    uitkering uit de kas ook de regel in familie_kas, en betaald_op. Twee keer draaien betaalt één keer (betaald_op).
// 3  Verval van stoelen: Baas 5 dagen weg → de Onderbaas met de meeste eer, anders de computerbaas; Onderbaas 3 dagen weg →
//    leeg. Wie weg is, blijft gewoon lid: geen familie, geen geld en geen bezit raakt hij hierdoor kwijt.
// 4  Slagen en duels die langer dan 5 minuten lopen, worden 'verlopen' (0 punten, verder niets).
//
// De ruis van de stand komt uit HMAC(OW_GEHEIM, periode en familie): voor iedereen dezelfde, niet uit de broncode te halen.

const crypto = require('crypto');
const FAM = require('../../gedeeld/data/families');
const opdracht = require('../lib/opdracht');
const { rijen, getal } = require('../lib/boek');
const { tx } = require('../db/tx');
const familie = require('../routes/familie');

const F = FAM.F;
const DAG = 864e5;
const STUK = 500;
const TERUG_MAX = 7;              // hooguit zoveel gemiste periodes inhalen in één run

function pool(db) { return db.pool || db; }

function geheim(ctx) {
  const g = ctx.config && ctx.config.geheimen && ctx.config.geheimen.OW_GEHEIM;
  if (g) return g;
  if (ctx.config && ctx.config.productie) throw new Error('OW_GEHEIM ontbreekt');
  return Buffer.from('ow-familie-ruis-zonder-geheim');
}
function ruis01(ctx, nr, id) {
  const h = crypto.createHmac('sha256', geheim(ctx)).update(`familie:${nr}:${id}`).digest();
  return h.readUInt32BE(0) / 4294967296;
}

/*
 * Periode nr afsluiten. Geeft { nr, al: true } als hij al dicht was, anders { nr, stand, beloningen }.
 */
async function sluit(ctx, nr, nu) {
  return tx(pool(ctx.db), async c => {
    try {
      await rijen(c, 'INSERT INTO fam_periode_af (nr, afgesloten_op) VALUES (?, ?)', [nr, new Date(nu)]);
    } catch (e) {
      if (e && e.code === 'ER_DUP_ENTRY') return { nr, al: true };
      throw e;
    }
    await rijen(c, "UPDATE fam_slag SET status = 'verlopen', punten = 0, eind_op = ? WHERE periode = ? AND status = 'loopt'", [new Date(nu), nr]);

    const fam = await rijen(c, 'SELECT id, nr, macht, kas FROM familie ORDER BY nr FOR UPDATE');
    const leden = Object.fromEntries((await rijen(c, 'SELECT familie_id, COUNT(*) AS n FROM familie_lid GROUP BY familie_id')).map(x => [x.familie_id, Number(x.n)]));
    const slagen = await rijen(c, `SELECT familie_id, account_id, SUM(punten) AS p FROM fam_slag WHERE periode = ? AND status = 'klaar'
      GROUP BY familie_id, account_id`, [nr]);
    const S = {}, spelers = {};
    for (const s of slagen) {
      S[s.familie_id] = (S[s.familie_id] || 0) + Math.min(F.PUNTEN_MAX, Number(s.p));
      (spelers[s.familie_id] = spelers[s.familie_id] || []).push(Number(s.account_id));
    }
    const rij = fam.map(f => ({ id: f.id, macht: Math.round(FAM.machtNa(Number(f.macht), Number(f.nr), ruis01(ctx, nr, f.id), S[f.id] || 0) * 1000) / 1000,
      leden: leden[f.id] || 0 }));
    const stand = FAM.plekken(rij);
    for (const s of stand) {
      s.tegen = FAM.tegen(stand, s.id);
      await rijen(c, `INSERT INTO fam_periode (nr, familie_id, macht, plek, slagpunten, spelers, bijdrage, tegen) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [nr, s.id, s.macht, s.plek, S[s.id] || 0, (spelers[s.id] || []).length, Math.round(FAM.bijdrage(S[s.id] || 0) * 1000) / 1000, s.tegen]);
      await rijen(c, 'UPDATE familie SET macht = ?, plek = ?, periode = ?, leden = ?, bijgewerkt_op = ? WHERE id = ?',
        [s.macht, s.plek, nr, s.leden, new Date(nu), s.id]);
    }

    // beloningen: plek 1, 2 en 3 voor wie die periode voor die familie een slag speelde
    let beloningen = 0;
    for (const s of stand) {
      const bedrag = FAM.plekBeloning(s.plek, FAM.familie(s.id).vanafRang);
      if (!bedrag) continue;
      for (const id of spelers[s.id] || []) {
        await rijen(c, `INSERT IGNORE INTO fam_beloning (periode, account_id, soort, familie_id, bedrag, plek, gemaakt_op) VALUES (?, ?, 'plek', ?, ?, ?, ?)`,
          [nr, id, s.id, bedrag, s.plek, new Date(nu)]);
        beloningen++;
      }
    }
    // de kas naar de tien leden met de meeste eer; wat al beloofd en nog niet betaald is, telt niet mee
    for (const f of fam) {
      const open = await rijen(c, `SELECT COALESCE(SUM(bedrag), 0) AS s FROM fam_beloning WHERE familie_id = ? AND soort = 'kas' AND betaald_op IS NULL`, [f.id]);
      const vrij = getal(f.kas) - getal(open[0].s);
      if (vrij <= 0) continue;
      // alleen actieve accounts: een verbannen of verwijderd account deelt niet mee (misbruikronde 12 dec)
      const top = await rijen(c, `SELECT l.account_id, l.eer FROM familie_lid l JOIN accounts a ON a.id = l.account_id
        WHERE l.familie_id = ? AND l.eer > 0 AND a.status = 'actief' ORDER BY l.eer DESC, l.account_id LIMIT ?`, [f.id, F.KAS_TOP]);
      for (const d of FAM.kasVerdeling(vrij, top.map(x => ({ id: Number(x.account_id), eer: getal(x.eer) })))) {
        await rijen(c, `INSERT IGNORE INTO fam_beloning (periode, account_id, soort, familie_id, bedrag, gemaakt_op) VALUES (?, ?, 'kas', ?, ?, ?)`,
          [nr, d.id, f.id, d.bedrag, new Date(nu)]);
        beloningen++;
      }
    }

    // Onderbazen opnieuw: de twee leden met de meeste eer die mogen (account 7 dagen, rang, niet weg, niet de Baas)
    for (const f of fam) {
      const baas = await rijen(c, "SELECT account_id FROM fam_stoel WHERE familie_id = ? AND stoel = 'baas' FOR UPDATE", [f.id]);
      const baasId = baas[0].account_id == null ? 0 : Number(baas[0].account_id);
      const kandidaat = await rijen(c, `SELECT l.account_id FROM familie_lid l JOIN accounts a ON a.id = l.account_id
        JOIN tegoed t ON t.account_id = l.account_id
        WHERE l.familie_id = ? AND l.account_id <> ? AND a.status = 'actief' AND a.gemaakt_op <= ? AND t.rang >= ? AND l.actief_op >= ?
        ORDER BY l.eer DESC, l.account_id LIMIT 2`,
      [f.id, baasId, new Date(nu - F.STOEL_ACCOUNT_DAGEN * DAG), F.STOEL_RANG, new Date(nu - F.ONDER_WEG_DAGEN * DAG)]);
      await rijen(c, "UPDATE fam_stoel SET account_id = NULL, sinds = NULL, beschermd_tot = NULL, profiel_rondes = NULL WHERE familie_id = ? AND stoel IN ('onder1','onder2')", [f.id]);
      for (let i = 0; i < kandidaat.length; i++) {
        await rijen(c, 'UPDATE fam_stoel SET account_id = ?, sinds = ? WHERE familie_id = ? AND stoel = ?',
          [Number(kandidaat[i].account_id), new Date(nu), f.id, 'onder' + (i + 1)]);
      }
    }

    const detail = { stand: stand.map(s => [s.id, s.plek, s.macht]), beloningen };
    await rijen(c, 'UPDATE fam_periode_af SET detail = ? WHERE nr = ?', [JSON.stringify(detail), nr]);
    return { nr, al: false, stand, beloningen };
  });
}

// Eén open beloning uitbetalen (in een opdracht van de speler). Geeft het betaalde bedrag of 0.
async function betaalEen(ctx, b, nu) {
  const id = Number(b.account_id);
  const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: null, herkomst: 'server', route: 'taak/familie', nu }, async o => {
    const r = await rijen(o.c, 'SELECT * FROM fam_beloning WHERE periode = ? AND account_id = ? AND soort = ? FOR UPDATE', [b.periode, id, b.soort]);
    if (!r.length || r[0].betaald_op != null) return 0;
    let bedrag = getal(r[0].bedrag);
    const fid = r[0].familie_id;
    if (b.soort === 'kas') {
      const k = await rijen(o.c, 'SELECT kas FROM familie WHERE id = ? FOR UPDATE', [fid]);
      bedrag = Math.min(bedrag, getal(k[0].kas));
    }
    let gid = null;
    if (bedrag > 0) {
      const ref = b.soort === 'kas' ? 'famkas:' + fid : 'famplek:' + b.periode;
      const g = await o.boek('zwart', bedrag, 'familie_in', { ref, detail: { periode: Number(b.periode), soort: b.soort, familie: fid, plek: r[0].plek } });
      gid = g.id;
      if (b.soort === 'kas') await familie.kasBoek(o.c, fid, -bedrag, 'uitkering', { accountId: id, grootboekId: g.id, periode: Number(b.periode), t: nu });
    }
    if (bedrag > 0) {
      await rijen(o.c, 'UPDATE fam_beloning SET betaald_op = ?, grootboek_id = ?, bedrag = ? WHERE periode = ? AND account_id = ? AND soort = ?',
        [new Date(nu), gid, bedrag, b.periode, id, b.soort]);
    } else {
      await rijen(o.c, 'DELETE FROM fam_beloning WHERE periode = ? AND account_id = ? AND soort = ?', [b.periode, id, b.soort]);
    }
    return bedrag;
  });
  return uit.antwoord;
}

async function betaal(ctx, nu) {
  const open = await rijen(ctx.db, 'SELECT periode, account_id, soort FROM fam_beloning WHERE betaald_op IS NULL ORDER BY periode, account_id LIMIT ?', [STUK]);
  let n = 0, som = 0, fouten = 0;
  for (const b of open) {
    try {
      const x = await betaalEen(ctx, b, nu);
      if (x > 0) { n++; som += x; }
    } catch (e) {
      fouten++;
      if (ctx.log) ctx.log.fout('familiebeloning mislukt', { account: Number(b.account_id), fout: e });
    }
  }
  return { n, som, fouten };
}

// laatst actief: inloggen, een sessie die iets deed, of iets in de familie
const ACTIEF = `GREATEST(COALESCE(a.gezien_op, a.gemaakt_op), COALESCE(l.actief_op, a.gemaakt_op),
  COALESCE((SELECT MAX(z.gezien_op) FROM sessies z WHERE z.account_id = a.id), a.gemaakt_op))`;

async function verval(ctx, nu) {
  const st = await rijen(ctx.db, `SELECT s.familie_id, s.stoel, s.account_id, ${ACTIEF} AS actief FROM fam_stoel s
    JOIN accounts a ON a.id = s.account_id LEFT JOIN familie_lid l ON l.account_id = s.account_id WHERE s.account_id IS NOT NULL`);
  let n = 0;
  for (const s of st) {
    const grens = nu - (s.stoel === 'baas' ? F.BAAS_WEG_DAGEN : F.ONDER_WEG_DAGEN) * DAG;
    if (new Date(s.actief).getTime() >= grens) continue;
    await tx(pool(ctx.db), async c => {
      const nog = await rijen(c, 'SELECT account_id FROM fam_stoel WHERE familie_id = ? AND stoel = ? FOR UPDATE', [s.familie_id, s.stoel]);
      if (!nog.length || Number(nog[0].account_id) !== Number(s.account_id)) return;
      await rijen(c, 'UPDATE fam_stoel SET account_id = NULL, sinds = NULL, beschermd_tot = NULL, profiel_rondes = NULL WHERE familie_id = ? AND stoel = ?',
        [s.familie_id, s.stoel]);
      if (s.stoel === 'baas') {
        // de Onderbaas met de meeste eer die zelf nog actief is, schuift door; anders de computerbaas
        const ob = await rijen(c, `SELECT s.stoel, s.account_id FROM fam_stoel s JOIN accounts a ON a.id = s.account_id
          JOIN familie_lid l ON l.account_id = s.account_id
          WHERE s.familie_id = ? AND s.stoel IN ('onder1','onder2') AND ${ACTIEF} >= ? ORDER BY l.eer DESC, s.account_id LIMIT 1 FOR UPDATE`,
        [s.familie_id, new Date(nu - F.ONDER_WEG_DAGEN * DAG)]);
        if (ob.length) {
          await rijen(c, 'UPDATE fam_stoel SET account_id = NULL, sinds = NULL WHERE familie_id = ? AND stoel = ?', [s.familie_id, ob[0].stoel]);
          await rijen(c, "UPDATE fam_stoel SET account_id = ?, sinds = ?, beschermd_tot = NULL, profiel_rondes = NULL WHERE familie_id = ? AND stoel = 'baas'",
            [Number(ob[0].account_id), new Date(nu), s.familie_id]);
        }
      }
      n++;
    });
  }
  return n;
}

async function doe(ctx, nu) {
  const huidig = FAM.periode(nu).nr;
  const laatste = await rijen(ctx.db, 'SELECT MAX(nr) AS nr FROM fam_periode_af');
  const vanaf = laatste[0].nr == null ? huidig - 1 : Math.max(Number(laatste[0].nr) + 1, huidig - TERUG_MAX);
  const gesloten = [];
  for (let nr = vanaf; nr < huidig; nr++) {
    const r = await sluit(ctx, nr, nu);
    if (!r.al) gesloten.push(nr);
  }
  await rijen(ctx.db, "UPDATE fam_slag SET status = 'verlopen', punten = 0, eind_op = ? WHERE status = 'loopt' AND start_op <= ?",
    [new Date(nu), new Date(nu - F.SLAG_DUUR_MS)]);
  await rijen(ctx.db, "UPDATE fam_duel SET status = 'verlopen', gewonnen = 0, eind_op = ? WHERE status = 'loopt' AND start_op <= ?",
    [new Date(nu), new Date(nu - F.SLAG_DUUR_MS)]);
  const b = await betaal(ctx, nu);
  const v = await verval(ctx, nu);
  return { periode: huidig, gesloten, betaald: b.n, bedrag: b.som, fouten: b.fouten, verval: v };
}

module.exports = { naam: 'familie-periode', elkeMs: 60 * 1000, doe, sluit, betaal, verval, ruis01 };
