'use strict';
// Hulp voor de casinotests (M4-02): een eigen kleine app met alleen de casinoroutes, een eigen tijdelijke database
// (ow_casino_...), een nep-klok en accounts met tegoed. Geen testbestand zelf (eindigt niet op .test.js).

const crypto = require('node:crypto');
const express = require('express');
const RANG = require('../../gedeeld/regels/rangen');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const casinoRoutes = require('../../server/routes/casino');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');

const S = 1000, MIN = 60 * S, UUR = 60 * MIN, DAG = 24 * UUR;
const BEGIN = Date.UTC(2026, 11, 10, 9, 0, 0);     // 10 december 2026, 10:00 Amsterdam
const TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const TIER = { gratis: 0, vip: 1, hr: 2 };

// echte ULID met de tijd van de nep-klok
function ulid(t) {
  let s = '', x = t;
  for (let i = 0; i < 10; i++) { s = TEKENS[x % 32] + s; x = Math.floor(x / 32); }
  for (const b of crypto.randomBytes(16)) s += TEKENS[b & 31];
  return s;
}

async function opzet(poort) {
  // OW_CASINO_POORT: een eigen vrije poort (bijvoorbeeld 5549) in plaats van de vaste poort van het testbestand
  if (process.env.OW_CASINO_POORT) poort = +process.env.OW_CASINO_POORT;
  const h = { klok: BEGIN, koekje: new Map(), nr: 0 };
  h.tdb = await tijdelijkeDb('casino');
  await M.migreer(h.tdb.pool);
  h.db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: h.tdb.naam, naam: h.tdb.naam }, null, { connectionLimit: 26 });
  h.sleutel = crypto.randomBytes(32);
  h.ctx = { db: h.db, log: maakLog({ stil: true }), klok: () => h.klok, config: { productie: false, test: true, geheimen: { OW_CASINO_SLEUTEL: h.sleutel } } };
  h.lib = casinoRoutes.vanCtx(h.ctx);
  const app = express();
  casinoRoutes(app, h.ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(h.ctx.log));
  await new Promise((ja, nee) => { h.server = app.listen(poort, '127.0.0.1', ja).on('error', nee); });
  h.url = `http://127.0.0.1:${poort}`;

  h.geef = (id, munt, bedrag) => opdracht.voer(h.db, { accountId: id, sleutel: null, route: 'test/casino', nu: h.klok }, o => o.boek(munt, bedrag, 'start'));

  // account met sessie, rang, wit (bank) en zwart; bevestigd = uitleg van het casino gelezen
  h.account = async ({ tier = 'gratis', rang = 10, bank = 1e9, zwart = 1e9, geboren = '1990-03-01', bevestigd = true } = {}) => {
    h.nr++;
    const naam = `ca_${h.nr}_${crypto.randomBytes(2).toString('hex')}`;
    const r = await h.db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
      ww_hash: 'x', geboren, voorwaarden_versie: 1, tier: TIER[tier], gemaakt_op: new Date(h.klok - 30 * DAG) }]);
    const id = r.insertId;
    await geefLid(h.db, id, TIER[tier]);                  // lidmaatschap uit lid_periode (lib/lid.js)
    const token = crypto.randomBytes(32).toString('base64url');
    const sid = crypto.createHash('sha256').update(token).digest();
    await h.db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
      VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
    await h.db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
    h.koekje.set(id, 'ow=' + token);
    if (rang) await h.geef(id, 'xp', RANG.RANGEN[rang].xp);
    if (bank) await h.geef(id, 'bank', bank);
    if (zwart) await h.geef(id, 'zwart', zwart);
    if (bevestigd) await h.db.q('INSERT INTO casino_speler (account_id, bevestigd_op) VALUES (?, ?)', [id, new Date(h.klok)]);
    return id;
  };
  // het account zoals de sessie het aan de lib geeft
  h.acc = async id => {
    const r = await h.db.q('SELECT id, geboren, tier, tier_tot FROM accounts WHERE id = ?', [id]);
    return { id: r[0].id, geboren: r[0].geboren, tier: r[0].tier, tier_tot: r[0].tier_tot };
  };

  h.vraag = async (pad, { id, body, methode } = {}) => {
    const headers = {};
    if (id) headers.cookie = h.koekje.get(id);
    if (body !== undefined) headers['content-type'] = 'application/json';
    const r = await fetch(h.url + pad, { method: methode || (body === undefined ? 'GET' : 'POST'), headers,
      body: body === undefined ? undefined : JSON.stringify(body) });
    const tekst = await r.text();
    let json = null;
    try { json = JSON.parse(tekst); } catch (e) { /* geen json */ }
    return { status: r.status, json, tekst, kop: Object.fromEntries(r.headers.entries()) };
  };
  h.post = (pad, id, body = {}) => h.vraag(pad, { id, body });
  h.ronde = (id, spel, inzet, keuze, extra = {}) => h.post('/api/casino/ronde', id, Object.assign({ ronde_id: ulid(h.klok), spel, inzet, keuze }, extra));
  h.saldo = async id => { const t = await tegoed.lees(h.db, id); return { wit: t.bank, zwart: t.zwart }; };
  h.afstem = () => tegoed.afstem(h.db);
  h.weg = async () => {
    if (h.server) await new Promise(r => h.server.close(r));
    if (h.db) await h.db.sluit();
    if (h.tdb) await h.tdb.weg();
  };
  return h;
}

module.exports = { opzet, ulid, BEGIN, S, MIN, UUR, DAG };
