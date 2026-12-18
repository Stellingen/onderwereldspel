'use strict';
// Verbindingspool (02 §7.3, advies 02-database §3.8). Tijd altijd UTC, volle wachtrij is 503 "Even druk",
// query's boven 200 ms worden gelogd met de route.

const mysql = require('mysql2/promise');
const { tx } = require('./tx');

const TRAAG_MS = 200;

const STANDAARD = {
  connectionLimit: 10, maxIdle: 4, idleTimeout: 60000, queueLimit: 200, waitForConnections: true,
  enableKeepAlive: true, keepAliveInitialDelay: 10000, connectTimeout: 10000, timezone: 'Z',
  supportBigNumbers: true, bigNumberStrings: false, charset: 'utf8mb4_unicode_ci', dateStrings: false,
  // JSON-kolommen als tekst, zoals MariaDB ze geeft: zo werkt dezelfde code op MySQL (productie) en MariaDB (lokaal)
  jsonStrings: true
};

class DrukFout extends Error {
  constructor() { super('Even druk'); this.name = 'DrukFout'; this.status = 503; this.code = 'druk'; }
}

function maakPool(dbcfg, opties = {}) {
  const { naam, ...verbinding } = dbcfg;
  const pool = mysql.createPool(Object.assign({}, STANDAARD, verbinding, opties));
  // bij elke nieuwe verbinding: UTC
  pool.pool.on('connection', c => { c.query("SET time_zone = '+00:00'"); });
  return pool;
}

// db-object dat de rest van de server gebruikt: q() voor één query, tx() voor een transactie
function maakDb(dbcfg, log, opties) {
  const pool = maakPool(dbcfg, opties);
  async function q(sql, params, meta = {}) {
    const begin = Date.now();
    try {
      const [rijen] = await pool.query({ sql, timeout: meta.timeout }, params);
      return rijen;
    } catch (e) {
      if (/Queue limit reached/i.test(e.message)) throw new DrukFout();
      throw e;
    } finally {
      const ms = Date.now() - begin;
      if (ms > TRAAG_MS && log) log.let('trage query', { ms, route: meta.route, sql: String(sql).slice(0, 120) });
    }
  }
  return {
    pool,
    naam: dbcfg.naam || null,
    q,
    tx: fn => tx(pool, fn),
    sluit: () => pool.end()
  };
}

module.exports = { maakPool, maakDb, DrukFout, STANDAARD };
