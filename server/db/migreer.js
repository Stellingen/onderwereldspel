'use strict';
// Migraties (02 §7.2): genummerde bestanden in server/db/migraties/ (NNN-naam.sql), alleen vooruit.
// - GET_LOCK('ow_migreer', 30): nooit twee tegelijk;
// - leest schema_versie; de sha256 van elk al gedraaid bestand moet gelijk zijn (anders stoppen met foutcode 2);
// - draait nieuwe bestanden op volgorde, één statement tegelijk, en schrijft daarna een rij in schema_versie met de duur.
// Een gedraaid bestand verander je nooit; repareren = een nieuw bestand.
//
// Opdrachtregel:  node server/db/migreer.js            migreren (exit 0 goed, 1 fout, 2 gewijzigd bestand)
//                 node server/db/migreer.js --status   laten zien wat gedraaid is (exit 0 alles bij, 3 er staat iets open)
// De database komt uit dezelfde omgevingsvariabelen als de server (server/config.js, dbConfig).

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MAP = path.join(__dirname, 'migraties');
const NAAM = /^(\d{3})-([a-z0-9][a-z0-9-]*)\.sql$/;

class MigreerFout extends Error {
  constructor(msg, code, extra) { super(msg); this.name = 'MigreerFout'; this.code = code; Object.assign(this, extra); }
}

// SQL splitsen in losse statements op ';' buiten strings, `namen` en commentaar. Commentaar gaat eruit.
function splits(sql) {
  const uit = [];
  let huidig = '';
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const c = sql[i], d = sql[i + 1];
    if (c === '-' && d === '-' && (i + 2 >= n || /\s/.test(sql[i + 2]))) {         // -- commentaar tot einde regel
      while (i < n && sql[i] !== '\n') i++;
      continue;
    }
    if (c === '#') { while (i < n && sql[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') {
      const eind = sql.indexOf('*/', i + 2);
      if (eind < 0) throw new MigreerFout('commentaar /* zonder */', 'syntax');
      i = eind + 2; huidig += ' '; continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < n) {
        if (sql[j] === '\\' && c !== '`') { j += 2; continue; }
        if (sql[j] === c) { if (sql[j + 1] === c) { j += 2; continue; } break; }
        j++;
      }
      if (j >= n) throw new MigreerFout(`niet afgesloten ${c} in SQL`, 'syntax');
      huidig += sql.slice(i, j + 1); i = j + 1; continue;
    }
    if (c === ';') { if (huidig.trim()) uit.push(huidig.trim()); huidig = ''; i++; continue; }
    huidig += c; i++;
  }
  if (huidig.trim()) uit.push(huidig.trim());
  return uit;
}

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

// alle migratiebestanden, op volgorde, met controlesom
function bestanden(map = MAP) {
  const lijst = [];
  const gezien = new Map();
  for (const f of fs.readdirSync(map).sort()) {
    if (!f.endsWith('.sql')) continue;
    const m = NAAM.exec(f);
    if (!m) throw new MigreerFout(`migratiebestand met een verkeerde naam: ${f} (verwacht NNN-naam.sql)`, 'naam');
    const versie = +m[1];
    if (gezien.has(versie)) throw new MigreerFout(`twee migraties met nummer ${m[1]}: ${gezien.get(versie)} en ${f}`, 'naam');
    gezien.set(versie, f);
    const buf = fs.readFileSync(path.join(map, f));
    lijst.push({ versie, naam: f, pad: path.join(map, f), controlesom: sha256(buf), sql: buf.toString('utf8') });
  }
  return lijst;
}

async function heeftTabel(c) {
  const [r] = await c.query(
    "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'schema_versie'");
  return r[0].n > 0;
}

async function toegepast(c) {
  if (!(await heeftTabel(c))) return [];
  const [r] = await c.query('SELECT versie, naam, controlesom, toegepast_op, duur_ms FROM schema_versie ORDER BY versie');
  return r;
}

// vergelijkt database en bestanden; raakt niets aan
async function status(verbinding, map = MAP) {
  const lijst = bestanden(map);
  const db = await toegepast(verbinding);
  const opDb = new Map(db.map(r => [r.versie, r]));
  const opSchijf = new Map(lijst.map(b => [b.versie, b]));
  const open = [], gewijzigd = [], gelijk = [], onbekend = [];
  for (const b of lijst) {
    const r = opDb.get(b.versie);
    if (!r) open.push({ versie: b.versie, naam: b.naam });
    else if (r.controlesom !== b.controlesom) gewijzigd.push({ versie: b.versie, naam: b.naam });
    else gelijk.push({ versie: b.versie, naam: b.naam, toegepast_op: r.toegepast_op, duur_ms: r.duur_ms });
  }
  for (const r of db) if (!opSchijf.has(r.versie)) onbekend.push({ versie: r.versie, naam: r.naam });
  const verwacht = lijst.length ? lijst[lijst.length - 1].versie : 0;
  // onbekend = de database is verder dan deze code (tijdens een deploy); dat mag, open of gewijzigd niet
  return { ok: open.length === 0 && gewijzigd.length === 0, verwacht, toegepast: gelijk, open, gewijzigd, onbekend };
}

async function metVerbinding(v, fn) {
  if (typeof v.getConnection === 'function') {
    const c = await v.getConnection();
    try { return await fn(c); } finally { c.release(); }
  }
  return fn(v);
}

async function migreer(verbinding, { map = MAP, log = null } = {}) {
  return metVerbinding(verbinding, async c => {
    const [[slot]] = await c.query("SELECT GET_LOCK('ow_migreer', 30) AS ok");
    if (!slot || Number(slot.ok) !== 1) throw new MigreerFout('een andere migratie loopt nog (slot ow_migreer)', 'slot');
    try {
      const st = await status(c, map);
      if (st.gewijzigd.length) {
        throw new MigreerFout(
          `al gedraaide migratie is gewijzigd: ${st.gewijzigd.map(g => g.naam).join(', ')}; schrijf een nieuwe migratie`,
          'gewijzigd', { gewijzigd: st.gewijzigd });
      }
      const lijst = bestanden(map);
      const gedraaid = [];
      for (const o of st.open) {
        const b = lijst.find(x => x.versie === o.versie);
        const begin = Date.now();
        const statements = splits(b.sql);
        for (let k = 0; k < statements.length; k++) {
          try { await c.query(statements[k]); } catch (e) {
            throw new MigreerFout(`${b.naam}, statement ${k + 1} van ${statements.length}: ${e.message}`, 'sql',
              { bestand: b.naam, statement: k + 1, sqlFout: e.code });
          }
        }
        const duur = Date.now() - begin;
        await c.query('INSERT INTO schema_versie (versie, naam, controlesom, duur_ms) VALUES (?, ?, ?, ?)',
          [b.versie, b.naam, b.controlesom, duur]);
        gedraaid.push({ versie: b.versie, naam: b.naam, duur_ms: duur, statements: statements.length });
        if (log) log.info('migratie gedraaid', { naam: b.naam, ms: duur, statements: statements.length });
      }
      return { gedraaid, onbekend: st.onbekend };
    } finally {
      await c.query("SELECT RELEASE_LOCK('ow_migreer')").catch(() => {});
    }
  });
}

module.exports = { migreer, status, bestanden, splits, MigreerFout, MAP };

// ---------------------------------------------------------------- opdrachtregel
if (require.main === module) {
  const { dbConfig } = require('../config');
  const { maakPool } = require('./pool');
  (async () => {
    const cfg = dbConfig(process.env);
    if (!cfg) { console.error('Geen database ingesteld (MYSQL_URL, OW_DB_URL of OW_DB_SOCKET met OW_DB_NAAM).'); process.exit(1); }
    const { naam, ...verb } = cfg;
    const pool = maakPool(Object.assign({ naam }, verb), { connectionLimit: 1 });
    let code = 0;
    try {
      if (process.argv.includes('--status')) {
        const st = await status(pool);
        for (const t of st.toegepast) console.log(`  gedraaid   ${t.naam}  (${t.duur_ms} ms)`);
        for (const t of st.gewijzigd) console.log(`  GEWIJZIGD  ${t.naam}`);
        for (const t of st.open) console.log(`  open       ${t.naam}`);
        for (const t of st.onbekend) console.log(`  onbekend   ${t.naam} (staat in de database, niet in deze code)`);
        console.log(st.ok ? `Alles bij: versie ${st.verwacht}.` : 'Niet bij.');
        code = st.ok ? 0 : (st.gewijzigd.length ? 2 : 3);
      } else {
        const uit = await migreer(pool);
        if (!uit.gedraaid.length) console.log('Niets te doen; alles is al gedraaid.');
        for (const g of uit.gedraaid) console.log(`  gedraaid  ${g.naam}  (${g.statements} statements, ${g.duur_ms} ms)`);
      }
    } catch (e) {
      console.error(`Migreren mislukt: ${e.message}`);
      code = e.code === 'gewijzigd' ? 2 : 1;
    } finally {
      await pool.end().catch(() => {});
    }
    process.exit(code);
  })();
}
