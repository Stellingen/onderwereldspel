'use strict';
// Gedeelde omgeving voor tests (M0-01). scripts/test.js zet deze variabelen; zonder harnas gelden dezelfde standaarden.
//   OW_TEST_URL          adres van de testserver (http://127.0.0.1:3199)
//   OW_TEST_SOCKET       MariaDB-socket (/tmp/claude-0/ow-dev/mysql.sock)
//   OW_TEST_DB_GEBRUIKER gebruiker op die socket (root)
//   OW_TEST_DB_NAAM      database van de testserver (ow_test)

const crypto = require('crypto');
const mysql = require('mysql2/promise');

const SOCKET = process.env.OW_TEST_SOCKET || '/tmp/claude-0/ow-dev/mysql.sock';
const GEBRUIKER = process.env.OW_TEST_DB_GEBRUIKER || 'root';
const DB_NAAM = process.env.OW_TEST_DB_NAAM || 'ow_test';
const POORT = 3199;
const URL = process.env.OW_TEST_URL || `http://127.0.0.1:${POORT}`;

// beheerverbinding zonder database (aanmaken en weggooien van testdatabases)
function beheer() {
  return mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, multipleStatements: false, timezone: 'Z' });
}

// omgevingsvariabelen waarmee server/config.js deze database gebruikt
function dbEnv(naam = DB_NAAM) {
  return { OW_DB_SOCKET: SOCKET, OW_DB_GEBRUIKER: GEBRUIKER, OW_DB_NAAM: naam };
}

// willekeurige geheimen voor één proces; nooit afdrukken
function geheimenEnv() {
  const r = () => crypto.randomBytes(32).toString('hex');
  return { OW_GEHEIM: r(), OW_SLEUTEL: r(), OW_CASINO_SLEUTEL: r() };
}

const veiligeNaam = s => /^ow_[a-z0-9_]{1,60}$/.test(s);

// eigen tijdelijke database voor één testbestand: {naam, pool, weg()}
async function tijdelijkeDb(prefix = 't') {
  const naam = `ow_${prefix}_${process.pid}_${crypto.randomBytes(3).toString('hex')}`.toLowerCase();
  if (!veiligeNaam(naam)) throw new Error('onveilige databasenaam');
  const c = await beheer();
  try { await c.query(`CREATE DATABASE \`${naam}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`); } finally { await c.end(); }
  const pool = mysql.createPool({ socketPath: SOCKET, user: GEBRUIKER, database: naam, connectionLimit: 3, timezone: 'Z',
    supportBigNumbers: true, bigNumberStrings: true, charset: 'utf8mb4_unicode_ci' });
  return {
    naam, pool,
    async weg() {
      await pool.end().catch(() => {});
      const b = await beheer();
      try { await b.query(`DROP DATABASE IF EXISTS \`${naam}\``); } finally { await b.end(); }
    }
  };
}

module.exports = { SOCKET, GEBRUIKER, DB_NAAM, POORT, URL, beheer, dbEnv, geheimenEnv, tijdelijkeDb, veiligeNaam };
