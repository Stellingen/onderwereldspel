'use strict';
// Transacties (02 §7.3): BEGIN, fn(verbinding), COMMIT. Bij deadlock (1213) of lock wait (1205) tot 3 keer opnieuw,
// met 20, 60 en 150 ms wachten. Elke andere fout: ROLLBACK en doorgooien.

const OPNIEUW = [20, 60, 150];
const HERHAALBAAR = new Set([1213, 1205]);

const wacht = ms => new Promise(r => setTimeout(r, ms));

async function eenPoging(pool, fn) {
  const c = await pool.getConnection();
  try {
    await c.beginTransaction();
    const uit = await fn(c);
    await c.commit();
    return uit;
  } catch (e) {
    try { await c.rollback(); } catch (e2) { /* verbinding al weg */ }
    throw e;
  } finally {
    c.release();
  }
}

async function tx(pool, fn) {
  for (let poging = 0; ; poging++) {
    try {
      return await eenPoging(pool, fn);
    } catch (e) {
      if (HERHAALBAAR.has(e.errno) && poging < OPNIEUW.length) { await wacht(OPNIEUW[poging]); continue; }
      throw e;
    }
  }
}

module.exports = { tx, HERHAALBAAR, OPNIEUW };
