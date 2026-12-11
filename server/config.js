'use strict';
// Instellingen van de nieuwe server (M0-02), alleen uit omgevingsvariabelen.
//
// Geheimen (02 §7.4, FEITEN §12): OW_GEHEIM, OW_SLEUTEL en OW_CASINO_SLEUTEL, elk minstens 32 bytes, als hex (64 tekens)
// of base64. In productie (NODE_ENV=production) start de server niet als er één ontbreekt of te kort is. Buiten productie
// krijgt een ontbrekend geheim een willekeurige waarde voor dit ene proces (sessies overleven dan geen herstart).
// Een geheim dat er wel is maar te kort, is altijd een fout. Waarden komen nooit in een log of foutmelding.
//
// Database: MYSQL_URL of OW_DB_URL (Railway), of lokaal via een socket: OW_DB_SOCKET, OW_DB_NAAM, OW_DB_GEBRUIKER, OW_DB_WW.
//
// Rand en site (alleen hier gelezen; mw/ip.js en mw/csrf.js krijgen ze via config):
//   IP_HEADER (of OW_IP_KOP)  naam van de kop met het echte adres, die de rand zelf zet (productie: x-real-ip). Leeg: het
//                             socketadres. Een naam met andere tekens dan a-z, 0-9 en - is een fout.      → config.ipKop
//   OW_SITE_URL (of SITE_URL) de eigen site, één of meer adressen met komma's (https://voorbeeld.nl). Leeg: lokaal telt
//                             dezelfde host als het verzoek. Elk adres moet http(s) zijn.                → config.siteUrls

const crypto = require('crypto');

const GEHEIMEN = ['OW_GEHEIM', 'OW_SLEUTEL', 'OW_CASINO_SLEUTEL'];

class ConfigFout extends Error {
  constructor(msg) { super(msg); this.name = 'ConfigFout'; }
}

const aan = v => v === '1' || v === 'true' || v === 'ja';

// geheim omzetten naar een Buffer; hex als het er zo uitziet, anders base64
function leesGeheim(naam, waarde) {
  const w = String(waarde).trim();
  let buf = null;
  if (/^[0-9a-fA-F]+$/.test(w) && w.length % 2 === 0) buf = Buffer.from(w, 'hex');
  else if (/^[A-Za-z0-9+/_-]+={0,2}$/.test(w)) buf = Buffer.from(w.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  if (!buf || buf.length < 32) throw new ConfigFout(`${naam} is te kort of onleesbaar: minstens 32 bytes als hex of base64`);
  return buf;
}

// alleen het databasedeel; ook bruikbaar zonder geheimen (migreer.js)
function dbConfig(env = process.env) {
  const url = env.OW_DB_URL || env.MYSQL_URL;
  if (url) return { uri: url, naam: naamUitUrl(url) };
  if (env.OW_DB_SOCKET || env.OW_DB_HOST) {
    if (!env.OW_DB_NAAM) throw new ConfigFout('OW_DB_NAAM ontbreekt');
    const o = { database: env.OW_DB_NAAM, user: env.OW_DB_GEBRUIKER || 'root', naam: env.OW_DB_NAAM };
    if (env.OW_DB_WW) o.password = env.OW_DB_WW;
    if (env.OW_DB_SOCKET) o.socketPath = env.OW_DB_SOCKET;
    else { o.host = env.OW_DB_HOST; o.port = +(env.OW_DB_POORT || 3306); }
    return o;
  }
  return null;
}

function naamUitUrl(url) {
  try { return decodeURIComponent(new URL(url).pathname.replace(/^\//, '')) || null; } catch (e) { return null; }
}

function ipKop(env) {
  const k = String(env.IP_HEADER || env.OW_IP_KOP || '').trim().toLowerCase();
  if (!k) return null;
  if (!/^[a-z0-9-]{1,40}$/.test(k)) throw new ConfigFout('IP_HEADER is geen geldige naam van een kop');
  return k;
}

function siteUrls(env) {
  const lijst = String(env.OW_SITE_URL || env.SITE_URL || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);
  for (const u of lijst) {
    let ok = false;
    try { const x = new URL(u); ok = /^https?:$/.test(x.protocol) && x.origin === u; } catch (e) { ok = false; }
    if (!ok) throw new ConfigFout('OW_SITE_URL moet een of meer adressen zijn als https://voorbeeld.nl, zonder pad');
  }
  return Object.freeze(lijst);
}

function laad(env = process.env) {
  const productie = env.NODE_ENV === 'production';
  const test = aan(env.OW_TEST);
  const dev = aan(env.OW_DEV);
  if (test && productie) throw new ConfigFout('OW_TEST=1 mag nooit samen met NODE_ENV=production');

  const geheimen = {};
  const tijdelijk = [];
  for (const n of GEHEIMEN) {
    if (env[n]) geheimen[n] = leesGeheim(n, env[n]);
    else if (productie) throw new ConfigFout(`${n} ontbreekt; productie start niet zonder`);
    else { geheimen[n] = crypto.randomBytes(32); tijdelijk.push(n); }
  }

  const poort = +(env.PORT || 3101);
  if (!Number.isInteger(poort) || poort < 1 || poort > 65535) throw new ConfigFout('PORT is geen geldige poort');

  return Object.freeze({
    productie, test, dev,
    onderhoud: aan(env.OW_ONDERHOUD),
    betaal: env.OW_BETAAL || 'uit',                    // standaard uit, ook buiten productie; alleen aan via OW_BETAAL (nep of mollie)
    poort,
    host: env.OW_HOST || '0.0.0.0',
    db: dbConfig(env),
    ipKop: ipKop(env),
    siteUrls: siteUrls(env),
    geheimen: Object.freeze(geheimen),
    tijdelijkeGeheimen: Object.freeze(tijdelijk),
    logStil: aan(env.OW_LOG_STIL)
  });
}

module.exports = { laad, dbConfig, leesGeheim, ConfigFout, GEHEIMEN };
