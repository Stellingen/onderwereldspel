'use strict';
// Taak lid (M2-12, 02 §6.6): de kopie accounts.tier en tier_tot gelijk houden met lid_periode.
//
// Elke minuut: accounts waarvan de kopie voorbij is (tier > 0 en tier_tot <= nu) en accounts met een periode die sinds de
// vorige run begon. Eén keer per dag (de eerste run na 05:00 UTC) alle accounts met een kopie of een lopende periode.
// Afloop raakt nooit bezit, tegoed of grootboek: alleen de kopie van de tier verandert (D52).
// Wie zeker wil zijn van de tier, vraagt lib/lid.js tier() op de klok van de server; deze taak is alleen voor lijsten
// en de sessie (mw/sessie.js leest tier en tier_tot).

const lid = require('../lib/lid');
const { rijen } = require('../lib/boek');

const ELKE_MS = 60e3;
const TERUG_MS = 15 * 60e3;          // nieuwe periodes zoeken over een ruim venster (een gemiste run haalt hij in)
const STUK = 500;

async function doe(ctx, nu) {
  const db = ctx.db;
  const t = new Date(nu);
  const ids = new Set();
  for (const r of await rijen(db, 'SELECT id FROM accounts WHERE tier > 0 AND (tier_tot IS NULL OR tier_tot <= ?) LIMIT ?', [t, STUK])) ids.add(Number(r.id));
  for (const r of await rijen(db, `SELECT DISTINCT account_id FROM lid_periode WHERE van > ? AND van <= ? AND tot > ? LIMIT ?`,
    [new Date(nu - TERUG_MS), t, t, STUK])) ids.add(Number(r.account_id));

  // eens per dag alles na
  const dag = new Date(nu).toISOString().slice(0, 10);
  const kv = await rijen(db, "SELECT v FROM server_kv WHERE k = 'lid:volledig'");
  let laatste = null;
  try { laatste = kv.length ? (typeof kv[0].v === 'string' ? JSON.parse(kv[0].v) : kv[0].v).dag : null; } catch (e) { laatste = null; }
  let volledig = false;
  if (laatste !== dag && new Date(nu).getUTCHours() >= 5) {
    volledig = true;
    for (const r of await rijen(db, `SELECT id FROM accounts WHERE tier > 0 UNION
      SELECT DISTINCT account_id FROM lid_periode WHERE van <= ? AND tot > ?`, [t, t])) ids.add(Number(r.id));
    await rijen(db, `INSERT INTO server_kv (k, v, bijgewerkt_op) VALUES ('lid:volledig', ?, ?)
      ON DUPLICATE KEY UPDATE v = VALUES(v), bijgewerkt_op = VALUES(bijgewerkt_op)`, [JSON.stringify({ dag }), t]);
  }

  let gewijzigd = 0;
  for (const id of ids) {
    const voor = await rijen(db, 'SELECT tier, tier_tot FROM accounts WHERE id = ?', [id]);
    if (!voor.length) continue;
    const st = await lid.herbereken(db, id, nu);
    const totVoor = voor[0].tier_tot ? new Date(voor[0].tier_tot).getTime() : null;
    if (Number(voor[0].tier) !== st.nr || totVoor !== st.tot) gewijzigd++;
  }
  return { bekeken: ids.size, gewijzigd, volledig };
}

module.exports = { naam: 'lid', elkeMs: ELKE_MS, doe };
