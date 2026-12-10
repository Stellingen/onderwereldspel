'use strict';
// Gezondheidscheck (02 §8.7). GET /api/gezond en /api/health (voor railway.json):
// 200 {ok:true} als de database binnen 1 s antwoordt en alle migraties uit deze code gedraaid zijn met dezelfde controlesom;
// anders 503 {ok:false}. Geen details naar buiten; de reden staat in het log.
// Nog niet: "bundels gebouwd" (komt met M1-01) en /api/gezond/diep (beheer, na M0-07).

const migreer = require('../db/migreer');

const TIJDSLIMIET_MS = 1000;

function binnen(ms, belofte) {
  let klok;
  const tijd = new Promise((_, nee) => { klok = setTimeout(() => nee(new Error('tijdslimiet')), ms); });
  return Promise.race([belofte, tijd]).finally(() => clearTimeout(klok));
}

async function controleer(ctx) {
  const db = ctx.db;
  if (!db) return { ok: false, reden: 'geen database ingesteld' };
  try {
    await binnen(TIJDSLIMIET_MS, db.q('SELECT 1', [], { timeout: TIJDSLIMIET_MS, route: 'gezond' }));
  } catch (e) {
    return { ok: false, reden: 'database antwoordt niet', fout: e.code || e.message };
  }
  try {
    const st = await binnen(TIJDSLIMIET_MS, (async () => {
      const c = await db.pool.getConnection();
      try { return await migreer.status(c, ctx.migratieMap || migreer.MAP); } finally { c.release(); }
    })());
    if (!st.ok) return { ok: false, reden: 'migraties niet bij', open: st.open.length, gewijzigd: st.gewijzigd.length };
  } catch (e) {
    return { ok: false, reden: 'schema onleesbaar', fout: e.code || e.message };
  }
  return { ok: true };
}

module.exports = function gezond(app, ctx) {
  let vorige = null;
  async function antwoord(req, res) {
    const uit = await controleer(ctx);
    if (!uit.ok && vorige !== uit.reden) ctx.log.let('gezondheid: niet in orde', uit);
    vorige = uit.ok ? null : uit.reden;
    res.status(uit.ok ? 200 : 503).set('Cache-Control', 'no-store').json({ ok: uit.ok });
  }
  app.get(['/api/gezond', '/api/health'], (req, res, next) => antwoord(req, res).catch(next));
};

module.exports.controleer = controleer;
