#!/usr/bin/env node
'use strict';
// Testharnas (M0-01, 02 §10.1, advies 02-techniek/08).
//
//   npm test                         eenheid, server, verhaal, speel, speel/mg, visueel (telefoon)
//   npm run test:snel                eenheid en server
//   npm run test:alles               alles, ook aap, stromen (speltest eerste uur, eigen server), lang (20.000 casinorondes),
//                                    sim, prestatie en visueel op de computer
//   npm run test:een -- <bestand…> [--herhaal 20]
//   npm run test:visueel -- [--bijwerken]
//   extra: --houd (database ow_test niet weggooien na afloop)
//
// Wat het doet: slot /tmp/claude-0/ow-test.lock (één run tegelijk op de machine), database ow_test leeg op de bestaande
// MariaDB-socket, migraties, testserver op 3199 (OW_TEST=1, OW_BETAAL=nep, OW_DEV=0), dan de lagen na elkaar met node:test.
// Alleen de eigen testserver wordt gestopt; de dev-server op 3100 blijft ongemoeid.
// Uitvoer: spec op het scherm, junit en het serverlog in tests/uit/. Geen herhalen-tot-groen: rood is rood.

const fs = require('fs');
const path = require('path');
const net = require('net');
const crypto = require('crypto');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const UIT = path.join(ROOT, 'tests', 'uit');
const SLOT = process.env.OW_TEST_SLOT || '/tmp/claude-0/ow-test.lock';
const POORT = 3199;
const SOCKET = process.env.OW_TEST_SOCKET || '/tmp/claude-0/ow-dev/mysql.sock';
const GEBRUIKER = process.env.OW_TEST_DB_GEBRUIKER || 'root';
const DB = 'ow_test';
const QUARANTAINE = path.join(ROOT, 'tests', 'quarantaine.json');

// lagen van 02 §10.1; `in` = in welke opdrachten de laag meedraait
const LAGEN = [
  { naam: 'eenheid', map: 'tests/eenheid', parallel: 2, timeout: 90000, server: false, in: ['test', 'snel', 'alles'], streef: 40 },
  { naam: 'server', map: 'tests/server', parallel: 1, timeout: 30000, server: true, in: ['test', 'snel', 'alles'], streef: 90 },
  { naam: 'verhaal', map: 'tests/verhaal', parallel: 1, timeout: 60000, server: true, in: ['test', 'alles'], streef: 60 },
  { naam: 'speel', map: 'tests/speel', zonder: ['tests/speel/mg', 'tests/speel/aap.test.js', 'tests/speel/stromen'], parallel: 1, timeout: 180000, server: true, in: ['test', 'alles'], streef: 180 },
  { naam: 'speel-mg', map: 'tests/speel/mg', parallel: 1, timeout: 180000, server: true, in: ['test', 'alles'], streef: 240 },
  { naam: 'visueel', map: 'tests/visueel', parallel: 1, timeout: 60000, server: true, in: ['test', 'alles', 'visueel'], streef: 120 },
  { naam: 'aap', bestanden: ['tests/speel/aap.test.js'], parallel: 1, timeout: 120000, server: true, in: ['alles'], streef: 90 },
  { naam: 'stromen', map: 'tests/speel/stromen', parallel: 1, timeout: 1800000, server: false, in: ['alles'], streef: 900 },
  { naam: 'lang', map: 'tests/lang', parallel: 1, timeout: 120000, server: false, in: ['alles'], streef: 300 },
  { naam: 'sim', map: 'tests/sim', parallel: 2, timeout: 180000, server: false, in: ['alles'], streef: 180 },
  { naam: 'prestatie', map: 'tests/prestatie', parallel: 1, timeout: 300000, server: true, in: ['alles'], streef: 720 }
];

const rel = p => path.relative(ROOT, p).split(path.sep).join('/');

// alle *.test.js onder een map, behalve wat een andere laag claimt
function zoekBestanden(laag) {
  if (laag.bestanden) return laag.bestanden.filter(f => fs.existsSync(path.join(ROOT, f)));
  const begin = path.join(ROOT, laag.map);
  const zonder = new Set((laag.zonder || []).map(z => path.join(ROOT, z)));
  const uit = [];
  (function loop(map) {
    if (!fs.existsSync(map) || zonder.has(map)) return;
    for (const e of fs.readdirSync(map, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(map, e.name);
      if (zonder.has(p)) continue;
      if (e.isDirectory()) loop(p);
      else if (e.name.endsWith('.test.js')) uit.push(rel(p));
    }
  })(begin);
  return uit;
}

// quarantaine (02 §10.6): hooguit 3 tests, elk hooguit 7 dagen, met reden en eigenaar; verlopen is rood
function leesQuarantaine(bestand = QUARANTAINE, vandaag = new Date()) {
  if (!fs.existsSync(bestand)) return { lijst: [], fouten: [] };
  let lijst;
  try { lijst = JSON.parse(fs.readFileSync(bestand, 'utf8')); } catch (e) { return { lijst: [], fouten: ['quarantaine.json is geen geldige JSON'] }; }
  const fouten = [];
  if (!Array.isArray(lijst)) return { lijst: [], fouten: ['quarantaine.json moet een lijst zijn'] };
  if (lijst.length > 3) fouten.push(`quarantaine heeft ${lijst.length} tests; hooguit 3`);
  const dag = new Date(Date.UTC(vandaag.getUTCFullYear(), vandaag.getUTCMonth(), vandaag.getUTCDate()));
  for (const q of lijst) {
    const naam = q && q.test;
    if (!q || !q.test || !q.reden || !q.eigenaar || !q.tot) { fouten.push(`quarantaine-regel mist test, reden, eigenaar of tot: ${JSON.stringify(q)}`); continue; }
    const tot = new Date(q.tot + 'T00:00:00Z');
    if (isNaN(tot)) { fouten.push(`${naam}: tot is geen datum (JJJJ-MM-DD)`); continue; }
    if (tot < dag) fouten.push(`${naam}: quarantaine verlopen op ${q.tot}`);
    if ((tot - dag) / 864e5 > 7) fouten.push(`${naam}: quarantaine langer dan 7 dagen`);
  }
  return { lijst, fouten };
}

// geen .only (node 22 kent --test-forbid-only niet)
const ONLY = /\b(?:test|it|describe|suite)\.only\s*\(|\bonly\s*:\s*true\b/;
function zoekOnly(bestanden) {
  return bestanden.filter(f => ONLY.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
}

// ---------------------------------------------------------------- slot
function neemSlot() {
  fs.mkdirSync(path.dirname(SLOT), { recursive: true });
  for (let poging = 0; poging < 2; poging++) {
    try {
      const fd = fs.openSync(SLOT, 'wx');
      fs.writeSync(fd, String(process.pid));
      fs.closeSync(fd);
      return true;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const pid = +fs.readFileSync(SLOT, 'utf8').trim();
      let leeft = false;
      if (pid) { try { process.kill(pid, 0); leeft = true; } catch (e2) { leeft = e2.code === 'EPERM'; } }
      if (leeft) { console.error(`Er loopt al een testrun (pid ${pid}). Wacht tot die klaar is.`); return false; }
      fs.rmSync(SLOT, { force: true });            // oud slot van een gestopte run
    }
  }
  return false;
}
function geefSlot() {
  try { if (+fs.readFileSync(SLOT, 'utf8').trim() === process.pid) fs.rmSync(SLOT, { force: true }); } catch (e) { /* weg */ }
}

// ---------------------------------------------------------------- database en server
function poortVrij(poort) {
  return new Promise(r => {
    const s = net.connect({ port: poort, host: '127.0.0.1' });
    s.once('connect', () => { s.destroy(); r(false); });
    s.once('error', () => r(true));
  });
}

async function maakDatabase() {
  const mysql = require('mysql2/promise');
  const { migreer } = require('../server/db/migreer');
  const c = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, timezone: 'Z' });
  try {
    await c.query(`DROP DATABASE IF EXISTS \`${DB}\``);
    await c.query(`CREATE DATABASE \`${DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  } finally { await c.end(); }
  const pool = mysql.createPool({ socketPath: SOCKET, user: GEBRUIKER, database: DB, connectionLimit: 1, timezone: 'Z' });
  try { return await migreer(pool); } finally { await pool.end(); }
}

async function gooiDatabaseWeg() {
  const mysql = require('mysql2/promise');
  const c = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER });
  try { await c.query(`DROP DATABASE IF EXISTS \`${DB}\``); } finally { await c.end(); }
}

function serverEnv() {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (!/^(OW_|MYSQL_|JWT_|NODE_ENV$|PORT$)/.test(k)) env[k] = v;
  const g = () => crypto.randomBytes(32).toString('hex');
  return Object.assign(env, {
    NODE_ENV: 'test', PORT: String(POORT), OW_HOST: '127.0.0.1', OW_TEST: '1', OW_DEV: '0', OW_BETAAL: 'nep',
    OW_DB_SOCKET: SOCKET, OW_DB_GEBRUIKER: GEBRUIKER, OW_DB_NAAM: DB,
    OW_GEHEIM: g(), OW_SLEUTEL: g(), OW_CASINO_SLEUTEL: g()
  });
}

async function startTestserver() {
  const log = fs.openSync(path.join(UIT, 'server.log'), 'w');
  const kind = spawn(process.execPath, [path.join(ROOT, 'server', 'index.js')], { env: serverEnv(), stdio: ['ignore', log, log] });
  fs.closeSync(log);
  let gestopt = null;
  kind.on('exit', (code, sig) => { gestopt = { code, sig }; });
  const tot = Date.now() + 60000;            // de server luistert pas na de database (en in dev de migraties)
  while (Date.now() < tot && !gestopt) {
    try {
      const r = await fetch(`http://127.0.0.1:${POORT}/api/gezond`);
      if (r.status === 200) return kind;
    } catch (e) { /* nog niet */ }
    await new Promise(r => setTimeout(r, 100));
  }
  const staart = fs.readFileSync(path.join(UIT, 'server.log'), 'utf8').split('\n').slice(-15).join('\n');
  if (!gestopt) kind.kill('SIGTERM');
  throw new Error(`testserver op ${POORT} werd niet gezond.\n${staart}`);
}

function stopTestserver(kind) {
  return new Promise(r => {
    if (!kind || kind.exitCode !== null || kind.signalCode) return r();
    const t = setTimeout(() => kind.kill('SIGKILL'), 12000);
    kind.once('exit', () => { clearTimeout(t); r(); });
    kind.kill('SIGTERM');
  });
}

// ---------------------------------------------------------------- lagen draaien
function draai(laag, bestanden, extraEnv) {
  return new Promise(r => {
    const args = ['--test', `--test-concurrency=${laag.parallel}`, `--test-timeout=${laag.timeout}`,
      '--test-reporter=spec', '--test-reporter-destination=stdout',
      '--test-reporter=junit', `--test-reporter-destination=${path.join(UIT, `junit-${laag.naam}.xml`)}`, ...bestanden];
    const env = Object.assign({}, process.env, {
      OW_TEST_URL: `http://127.0.0.1:${POORT}`, OW_TEST_SOCKET: SOCKET, OW_TEST_DB_GEBRUIKER: GEBRUIKER, OW_TEST_DB_NAAM: DB,
      OW_TEST_UIT: UIT
    }, extraEnv);
    const kind = spawn(process.execPath, args, { cwd: ROOT, env, stdio: 'inherit' });
    kind.on('exit', code => r(code === 0));
  });
}

function leesArgs(argv) {
  const a = { soort: 'test', bestanden: [], herhaal: 1, houd: false, bijwerken: false };
  const rest = argv.slice(2);
  if (['snel', 'alles', 'een', 'visueel'].includes(rest[0])) a.soort = rest.shift();
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--herhaal') a.herhaal = Math.max(1, +rest[++i] || 1);
    else if (rest[i] === '--houd') a.houd = true;
    else if (rest[i] === '--bijwerken') a.bijwerken = true;
    else a.bestanden.push(rest[i]);
  }
  return a;
}

async function hoofd() {
  const a = leesArgs(process.argv);
  fs.mkdirSync(UIT, { recursive: true });

  // wat draait er
  const q = leesQuarantaine();
  const inQuarantaine = new Set(q.lijst.map(x => x && x.test).filter(Boolean));
  let plan;
  if (a.soort === 'een') {
    if (!a.bestanden.length) { console.error('Gebruik: npm run test:een -- <bestand> [--herhaal N]'); return 1; }
    for (const f of a.bestanden) if (!fs.existsSync(path.join(ROOT, f))) { console.error(`Bestaat niet: ${f}`); return 1; }
    const bestanden = a.bestanden.map(f => rel(path.resolve(ROOT, f)));
    const laag = LAGEN.find(l => bestanden.every(f => zoekBestanden(l).includes(f))) || LAGEN[1];
    plan = [{ laag, bestanden }];
  } else {
    plan = LAGEN.filter(l => l.in.includes(a.soort)).map(laag => ({
      laag, bestanden: zoekBestanden(laag).filter(f => !inQuarantaine.has(f))
    }));
  }
  const alle = plan.flatMap(p => p.bestanden);
  const metOnly = zoekOnly(alle);

  const uitslag = [];
  let rood = false;
  if (q.fouten.length) { rood = true; for (const f of q.fouten) console.error(`ROOD quarantaine: ${f}`); }
  if (metOnly.length) { rood = true; console.error(`ROOD: .only gevonden in ${metOnly.join(', ')}`); }
  if (rood) return 1;

  if (!neemSlot()) return 1;
  let server = null;
  const begin = Date.now();
  const opruimen = async () => { await stopTestserver(server); server = null; };
  const opSignaal = sig => { console.error(`\n${sig}: testserver stoppen…`); opruimen().finally(() => { geefSlot(); process.exit(130); }); };
  process.on('SIGINT', opSignaal);
  process.on('SIGTERM', opSignaal);

  try {
    const nodigServer = plan.some(p => p.laag.server && p.bestanden.length);
    if (nodigServer) {
      if (!(await poortVrij(POORT))) { console.error(`Poort ${POORT} is bezet door een ander proces; dat stoppen we niet. Testrun afgebroken.`); return 1; }
      const m = await maakDatabase();
      console.log(`Database ${DB}: leeg aangemaakt, ${m.gedraaid.length} migratie(s) gedraaid.`);
      server = await startTestserver();
      console.log(`Testserver op ${POORT} is gezond.`);
    }

    for (const { laag, bestanden } of plan) {
      if (!bestanden.length) { uitslag.push({ naam: laag.naam, status: 'leeg', s: 0 }); continue; }
      console.log(`\n=== Laag ${laag.naam}: ${bestanden.length} bestand(en) ===`);
      const env = {
        OW_VISUEEL: a.soort === 'alles' ? 'alles' : 'telefoon',
        OW_BIJWERKEN: a.bijwerken ? '1' : '0'
      };
      const t0 = Date.now();
      let goed = 0;
      for (let n = 0; n < a.herhaal; n++) {
        if (a.herhaal > 1) console.log(`--- ronde ${n + 1} van ${a.herhaal}`);
        if (await draai(laag, bestanden, env)) goed++;
      }
      const s = (Date.now() - t0) / 1000;
      let status = goed === a.herhaal ? 'groen' : (goed > 0 ? 'wisselvallig' : 'rood');
      if (status !== 'groen') rood = true;
      uitslag.push({ naam: laag.naam, status, s, goed, rondes: a.herhaal, streef: laag.streef });
    }
  } catch (e) {
    console.error(`Testrun mislukt: ${e.message}`);
    rood = true;
  } finally {
    await opruimen();
    if (!a.houd) await gooiDatabaseWeg().catch(e => console.error(`ow_test weggooien mislukt: ${e.message}`));
    geefSlot();
  }

  console.log('\n=== Samenvatting ===');
  for (const u of uitslag) {
    const extra = u.rondes > 1 ? ` (${u.goed}/${u.rondes} rondes groen)` : '';
    const traag = u.streef && u.s > u.streef ? `, boven streeftijd ${u.streef} s` : '';
    console.log(`  ${u.naam.padEnd(10)} ${u.status.padEnd(12)} ${u.s.toFixed(1)} s${extra}${traag}`);
  }
  for (const x of q.lijst) console.log(`  geel: ${x.test} in quarantaine tot ${x.tot} (${x.eigenaar}: ${x.reden})`);
  console.log(`  totaal ${((Date.now() - begin) / 1000).toFixed(1)} s: ${rood ? 'ROOD' : 'GROEN'}`);
  return rood ? 1 : 0;
}

module.exports = { LAGEN, zoekBestanden, leesQuarantaine, zoekOnly, leesArgs };

if (require.main === module) hoofd().then(code => process.exit(code), e => { console.error(e); geefSlot(); process.exit(1); });
