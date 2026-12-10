'use strict';
// Opstarten van de nieuwe server (M0-02, 02 §8.7). Eerst luisteren, dan op de achtergrond de database verbinden
// (elke 5 s opnieuw tot het lukt). Zonder database of met een openstaande migratie geeft /api/gezond 503.
// Alleen bij OW_DEV=1 migreert de server zelf; in productie doet de preDeployCommand dat (node server/db/migreer.js).
// SIGTERM/SIGINT: geen nieuwe verzoeken, lopende afmaken (hooguit 10 s), pool dicht.

const http = require('http');
const config = require('./config');
const { maakLog } = require('./log');
const { maakApp } = require('./app');
const { maakDb } = require('./db/pool');
const migreer = require('./db/migreer');

const OPNIEUW_MS = 5000;
const AFSLUITEN_MS = 10000;

function start(env = process.env) {
  const log = maakLog({ stil: env.OW_LOG_STIL === '1' });
  let cfg;
  try { cfg = config.laad(env); } catch (e) {
    log.fout('instellingen onjuist; server start niet', { reden: e.message });
    process.exitCode = 1;
    return null;
  }
  if (cfg.tijdelijkeGeheimen.length) log.let('geheimen ontbreken; tijdelijke waarden voor dit proces', { namen: cfg.tijdelijkeGeheimen });

  const db = cfg.db ? maakDb(cfg.db, log) : null;
  if (!db) log.let('geen database ingesteld');
  const ctx = { config: cfg, log, db };
  const app = maakApp(ctx);
  const server = http.createServer(app);
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;

  let stoppen = false;
  let klok = null;
  async function verbind() {
    if (!db || stoppen) return;
    try {
      await db.q('SELECT 1');
      if (cfg.dev) {
        const uit = await migreer.migreer(db.pool, { log });
        if (uit.gedraaid.length) log.info('migraties bijgewerkt', { aantal: uit.gedraaid.length });
      }
      const c = await db.pool.getConnection();
      let st;
      try { st = await migreer.status(c); } finally { c.release(); }
      if (!st.ok) log.let('schema niet bij; /api/gezond geeft 503', { open: st.open.map(o => o.naam), gewijzigd: st.gewijzigd.map(o => o.naam) });
      else log.info('database verbonden', { versie: st.verwacht });
    } catch (e) {
      log.let('database niet bereikbaar; opnieuw over 5 s', { code: e.code || e.name, bericht: e.code ? undefined : e.message });
      klok = setTimeout(verbind, OPNIEUW_MS);
      klok.unref();
    }
  }

  server.listen(cfg.poort, cfg.host, () => {
    log.info('server luistert', { poort: cfg.poort, test: cfg.test, dev: cfg.dev, productie: cfg.productie });
    verbind();
  });
  server.on('error', e => { log.fout('server kan niet luisteren', { code: e.code, poort: cfg.poort }); process.exit(1); });

  function stop(signaal) {
    if (stoppen) return;
    stoppen = true;
    if (klok) clearTimeout(klok);
    log.info('stoppen', { signaal });
    const nood = setTimeout(() => { log.let('afsluiten duurde te lang'); process.exit(1); }, AFSLUITEN_MS);
    nood.unref();
    server.close(async () => {
      if (db) await db.sluit().catch(() => {});
      clearTimeout(nood);
      process.exit(0);
    });
    if (typeof server.closeIdleConnections === 'function') server.closeIdleConnections();
  }
  process.on('SIGTERM', () => stop('SIGTERM'));
  process.on('SIGINT', () => stop('SIGINT'));
  process.on('unhandledRejection', e => log.fout('onafgehandelde belofte', { fout: e instanceof Error ? e : String(e) }));

  return { server, app, ctx };
}

module.exports = { start };

if (require.main === module) start();
