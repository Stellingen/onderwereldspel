// Maakt de database uit OW_DB_URL of MYSQL_URL aan als die nog niet bestaat. Draait vóór de migraties bij een uitrol.
// Drukt nooit de URL of het wachtwoord af.
const { dbConfig } = require('../server/config');

(async () => {
  const cfg = dbConfig(process.env);
  if (!cfg || !cfg.naam) { console.error('Geen database ingesteld.'); process.exit(1); }
  if (!/^[A-Za-z0-9_]{1,64}$/.test(cfg.naam)) { console.error('De naam van de database mag alleen letters, cijfers en _ hebben.'); process.exit(1); }
  const mysql = require('mysql2/promise');
  let opties;
  if (cfg.uri) {
    const u = new URL(cfg.uri);
    opties = { host: u.hostname, port: +(u.port || 3306), user: decodeURIComponent(u.username), password: decodeURIComponent(u.password) };
  } else {
    opties = Object.assign({}, cfg);
    delete opties.database; delete opties.naam;
  }
  let c;
  try {
    c = await mysql.createConnection(opties);
    await c.query(`CREATE DATABASE IF NOT EXISTS \`${cfg.naam}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    console.log(`Database ${cfg.naam} staat klaar.`);
  } catch (e) {
    console.error('Database aanmaken mislukt: ' + (e.code || 'fout'));
    process.exit(1);
  } finally { if (c) await c.end(); }
})();
