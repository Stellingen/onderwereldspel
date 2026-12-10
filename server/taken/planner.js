'use strict';
// Takenplanner (M1-07, ontwerp 02 §1.1 en §8.7): draait de taken in server/taken/ op hun eigen ritme.
//
// Een taak is een bestand in deze map dat exporteert: { naam, elkeMs, doe(ctx, nu) → uitkomst (klein, JSON) }.
// Bestanden die met '_' beginnen en planner.js zelf worden overgeslagen; `alleenTest: true` draait alleen bij OW_TEST=1.
// Elke run neemt eerst GET_LOCK('ow_taak_<naam>', 0) op een eigen verbinding: draaien er twee servers (of start iemand
// dezelfde taak twee keer), dan draait hij één keer en slaat de ander deze ronde over. De laatste run (tijd, duur, uitkomst
// of fout) staat in server_kv onder 'taak:<naam>' voor /api/gezond/diep. De klok is ctx.klok() als die er is.
//
// Gebruik (server/index.js, na het verbinden met de database):
//   const planner = require('./taken/planner').maak(ctx);
//   planner.start();                 // en bij SIGTERM: await planner.stop()
// In tests: await planner.draai('tickets-af') draait één taak meteen, met hetzelfde slot.

const fs = require('fs');
const path = require('path');

const MAP = __dirname;

function laadTaken(map = MAP, test = false) {
  if (!fs.existsSync(map)) return [];
  return fs.readdirSync(map)
    .filter(f => f.endsWith('.js') && !f.startsWith('_') && f !== 'planner.js')
    .sort()
    .map(f => {
      const t = require(path.join(map, f));
      if (!t || typeof t.doe !== 'function' || typeof t.naam !== 'string' || !(t.elkeMs > 0)) {
        throw new Error(`server/taken/${f} exporteert geen taak {naam, elkeMs, doe}`);
      }
      return t;
    })
    .filter(t => !t.alleenTest || test);
}

function maak(ctx, opt = {}) {
  const taken = opt.taken || laadTaken(opt.map, !!(ctx.config && ctx.config.test));
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const log = ctx.log || { info() {}, let() {}, fout() {} };
  const timers = new Map();
  const bezig = new Map();
  let aan = false;

  const vind = naam => {
    const t = taken.find(x => x.naam === naam);
    if (!t) throw new Error(`onbekende taak: ${naam}`);
    return t;
  };

  async function eenRun(t) {
    const pool = ctx.db.pool || ctx.db;
    const c = await pool.getConnection();
    const slot = 'ow_taak_' + t.naam;
    try {
      const [r] = await c.query('SELECT GET_LOCK(?, 0) AS ok', [slot]);
      if (Number(r[0].ok) !== 1) return { gedraaid: false, reden: 'slot' };
      const nu = klok();
      const t0 = Date.now();
      let uit = null, fout = null;
      try { uit = await t.doe(ctx, nu); } catch (e) { fout = e; }
      const duur = Date.now() - t0;
      try {
        await c.query(`INSERT INTO server_kv (k, v, bijgewerkt_op) VALUES (?, ?, ?)
          ON DUPLICATE KEY UPDATE v = VALUES(v), bijgewerkt_op = VALUES(bijgewerkt_op)`,
        ['taak:' + t.naam, JSON.stringify({ t: nu, ms: duur, ok: !fout, uit: uit === undefined ? null : uit, fout: fout ? String(fout.message).slice(0, 200) : null }), new Date(nu)]);
      } finally {
        await c.query('SELECT RELEASE_LOCK(?)', [slot]);
      }
      if (fout) log.fout('taak mislukt', { taak: t.naam, fout });
      return { gedraaid: true, uit, fout, ms: duur };
    } finally {
      c.release();
    }
  }

  // Eén taak nu draaien. Loopt hij in dit proces al, dan niet nog eens.
  async function draai(naam) {
    const t = vind(naam);
    if (!ctx.db) return { gedraaid: false, reden: 'geen_db' };
    if (bezig.has(naam)) return { gedraaid: false, reden: 'bezig' };
    const p = eenRun(t);
    bezig.set(naam, p);
    try { return await p; } finally { bezig.delete(naam); }
  }

  function plan(t) {
    if (!aan) return;
    const h = setTimeout(async () => {
      try { await draai(t.naam); } catch (e) { log.fout('taak kon niet draaien', { taak: t.naam, fout: e }); }
      plan(t);
    }, t.elkeMs);
    if (typeof h.unref === 'function') h.unref();
    timers.set(t.naam, h);
  }

  function start() {
    if (aan) return;
    aan = true;
    for (const t of taken) plan(t);
    log.info('taken gestart', { taken: taken.map(t => t.naam) });
  }

  // Geen nieuwe runs meer; wacht op wat nog loopt.
  async function stop() {
    aan = false;
    for (const h of timers.values()) clearTimeout(h);
    timers.clear();
    await Promise.allSettled([...bezig.values()]);
  }

  return { start, stop, draai, taken: () => taken.map(t => ({ naam: t.naam, elkeMs: t.elkeMs })) };
}

module.exports = { maak, laadTaken };
