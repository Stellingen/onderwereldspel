'use strict';
// Opstarten van de nieuwe server (M0-02, 02 §8.7). Eerst luisteren, dan op de achtergrond de database verbinden
// (elke 5 s opnieuw tot het lukt). Zonder database of met een openstaande migratie geeft /api/gezond 503.
// Alleen bij OW_DEV=1 migreert de server zelf; in productie doet de preDeployCommand dat (node server/db/migreer.js).
// Na het verbinden (en met het schema bij) start de takenplanner (server/taken/planner.js); in de testmodus (OW_TEST=1)
// niet: daar sturen de tests de planner zelf aan met planner.draai(naam).
// SIGTERM/SIGINT: geen nieuwe verzoeken, planner stoppen, lopende afmaken (hooguit 10 s), pool dicht.

const http = require('http');
const config = require('./config');
const { maakLog } = require('./log');
const { maakApp } = require('./app');
const { maakDb } = require('./db/pool');
const migreer = require('./db/migreer');
const takenplanner = require('./taken/planner');
const sleutels = require('./lib/sleutels');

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

  // Testfase zonder geheimen in de omgeving (config.geheimenUitDb): eerst de sleutels uit de database halen of daar maken
  // (server/lib/sleutels.js, migratie 063), dan pas de app bouwen, want routes lezen de geheimen bij het opbouwen.
  // Nooit een waarde in het log: alleen dát ze uit de database komen.
  if (cfg.geheimenUitDb.length) {
    if (!db) {
      log.fout('testfase zonder geheimen en zonder database; server start niet');
      process.exitCode = 1;
      return null;
    }
    let afgebroken = false;
    const afbreken = () => { afgebroken = true; db.sluit().catch(() => {}).then(() => process.exit(0)); };
    process.once('SIGTERM', afbreken);
    process.once('SIGINT', afbreken);
    (async function haal() {
      const namen = cfg.geheimenUitDb;
      for (;;) {
        if (afgebroken) return;
        try {
          const uitDb = await sleutels.haalOfMaak(db.pool, namen);
          process.off('SIGTERM', afbreken);
          process.off('SIGINT', afbreken);
          const cfg2 = config.laad(Object.assign({}, env, uitDb));
          log.info('geheimen uit de database (testfase)', { namen });
          verder(cfg2, db, log, env);
          return;
        } catch (e) {
          if (e instanceof config.ConfigFout) { log.fout('geheimen uit de database onbruikbaar; server start niet', { reden: e.message }); process.exit(1); }
          log.let('geheimen uit de database nog niet te lezen; opnieuw over 5 s', { code: e.code || e.name });
          await new Promise(r => setTimeout(r, OPNIEUW_MS));
        }
      }
    })();
    return { ctx: null };
  }
  return verder(cfg, db, log, env);
}

function verder(cfg, db, log, env = process.env) {
  const ctx = { config: cfg, log, db };
  const app = maakApp(ctx);
  const server = http.createServer(app);
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;

  let stoppen = false;
  let klok = null;
  let planner = null;

  // de planner één keer starten, alleen buiten de testmodus
  function startPlanner() {
    if (planner || stoppen || cfg.test) return;
    planner = takenplanner.maak(ctx);
    ctx.planner = planner;
    planner.start();
    // testfase: lidmaatschap geven vanuit de omgeving (OW_LID_GEVEN), zie lib/lid-geven.js
    try { require('./lib/lid-geven').start(ctx, env, log); } catch (e) { log.fout('lid-geven start mislukt', { fout: e }); }
    // testfase: een testaccount vol zetten (OW_TEST_GEVEN="Naam=max"), zie lib/test-geven.js
    try { require('./lib/test-geven').start(ctx, env, log, !!cfg.testfase); } catch (e) { log.fout('test-geven start mislukt', { fout: e }); }
    // beheerder uit de omgeving (OW_BEHEER="Straatnaam"), één keer bij het opstarten, zie lib/beheer-geven.js
    require('./lib/beheer-geven').start(ctx, env, log).catch(e => log.fout('beheer-geven mislukt', { fout: e }));
    // bewaker bij elke 50e boeking per speler (lib/boek.js), ook alleen buiten de testmodus
    require('./lib/boek').zetHaak(id => require('./lib/bewaker').controleer(ctx.db, id, typeof ctx.klok === 'function' ? ctx.klok() : Date.now())
      .catch(e => log.fout('bewaker na 50 boekingen mislukt', { account: id, fout: e })));
  }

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
      else {
        log.info('database verbonden', { versie: st.verwacht });
        startPlanner();
      }
    } catch (e) {
      log.let('database niet bereikbaar; opnieuw over 5 s', { code: e.code || e.name, bericht: e.code ? undefined : e.message });
      klok = setTimeout(verbind, OPNIEUW_MS);
      klok.unref();
    }
  }

  // Eerst de database (en in dev de migraties), dan pas luisteren: zo krijgt geen verzoek een half bijgewerkt schema.
  // Is de database na de eerste poging niet bereikbaar of niet bij, dan luistert de server toch (verbind() probeert het
  // daarna opnieuw), zodat /api/gezond 503 kan geven aan Railway en de tests van M0-05 (tests/server/gezond.test.js).
  const luister = () => server.listen(cfg.poort, cfg.host, () => {
    log.info('server luistert', { poort: cfg.poort, test: cfg.test, dev: cfg.dev, productie: cfg.productie });
  });
  // In de testmodus draaien geen migraties bij het opstarten (het harnas migreert vooraf): daar meteen luisteren en verbinden,
  // zoals voorheen, zodat een eigen testserver binnen de tijd van een testbestand klaar is.
  if (cfg.test) { luister(); if (db) verbind(); } else Promise.resolve(db ? verbind() : null).catch(() => {}).then(luister);
  server.on('error', e => { log.fout('server kan niet luisteren', { code: e.code, poort: cfg.poort }); process.exit(1); });

  function stop(signaal) {
    if (stoppen) return;
    stoppen = true;
    if (klok) clearTimeout(klok);
    log.info('stoppen', { signaal });
    const nood = setTimeout(() => { log.let('afsluiten duurde te lang'); process.exit(1); }, AFSLUITEN_MS);
    nood.unref();
    const plannerKlaar = planner ? planner.stop().catch(e => log.fout('planner stoppen mislukt', { fout: e })) : Promise.resolve();
    server.close(async () => {
      await plannerKlaar;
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
