'use strict';
// M5-06: betalen fase 1 (server/lib/betaal/*, server/routes/betaal.js, migratie 060).
// Deel 1: een eigen kleine app op poort 3540 met een eigen tijdelijke database en een klok die de test verzet, de
//         nep-provider en de nep-mail. Elke overgang: gratis→VIP, gratis→HR, VIP→HR halverwege (D55), verlengen, opzeggen,
//         mislukt, verlopen, herroepen op dag 3 en dag 15, dubbele webhook, onbekende betaling, 17-jarige, terugboeking.
// Deel 2: de Mollie-adapter met een nagemaakte HTTP-laag (er gaat nooit een verzoek naar Mollie).
// Deel 3: de echte server (server/index.js) op poort 3541 en 3542 met dezelfde database: fase 0 als standaard, en met
//         OW_BETAAL=nep van kopen tot de webhook (vijf keer), door CSRF en sessie heen.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const express = require('express');
const LID = require('../../gedeeld/regels/lid');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { maakMail } = require('../../server/lib/mail');
const { maakNep: maakNepMail } = require('../../server/lib/mail/nep');
const lid = require('../../server/lib/lid');
const BETAAL = require('../../server/lib/betaal');
const P = require('../../server/lib/betaal/plannen');
const K = require('../../server/lib/betaal/kern');
const H = require('../../server/lib/betaal/herroep');
const VANGNET = require('../../server/lib/betaal/vangnet');
const MOLLIE = require('../../server/lib/betaal/mollie');
const betaalRoutes = require('../../server/routes/betaal');
const { tijdelijkeDb, SOCKET, GEBRUIKER, dbEnv, geheimenEnv } = require('../hulp/omgeving');
const { startServer, wachtOp } = require('../hulp/server');

const POORT = 3540;
const URL = `http://127.0.0.1:${POORT}`;
const MIN = 60e3, UUR = 60 * MIN, DAG = 24 * UUR;

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 12, 0, 0);
const log = maakLog({ stil: true });
const mailer = maakNepMail();
const ctx = { log, klok: () => klok, config: { productie: false, test: true, poort: POORT } };
ctx.mail = maakMail({ config: ctx.config, log, verzender: mailer });
ctx.betaal = BETAAL.maak(ctx, { env: { OW_BETAAL: 'nep' } });
const nep = ctx.betaal.provider;
const koekje = new Map();

async function vrij(poort) {
  return new Promise(ja => {
    const s = net.createServer().once('error', () => ja(false)).once('listening', () => s.close(() => ja(true)));
    s.listen(poort, '127.0.0.1');
  });
}

async function account({ geboren = '1990-03-01', email = true } = {}) {
  nr++;
  const naam = `bt_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren, voorwaarden_versie: 1, email: email ? `${naam}@example.test` : null, email_ok_op: email ? new Date() : null }]);
  const id = r.insertId;
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 1 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  return id;
}

async function vraag(pad, { id, body, url = URL, kop = {} } = {}) {
  const headers = Object.assign({}, kop);
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(url + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
  let json = null;
  try { json = await r.json(); } catch (e) { json = null; }
  return { status: r.status, json, kop: r.headers };
}

const webhook = (pid, url = URL, extra = '') => fetch(`${url}/api/betaal/webhook/nep`, {
  method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `id=${encodeURIComponent(pid)}${extra}`
});

async function koop(id, plan) {
  const r = await vraag('/api/betaal/koop', { id, body: { plan, direct: true } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return { betaling: r.json.betaling, pid: r.json.url.split('/').pop(), url: r.json.url };
}

// kopen, de klant kiest een uitkomst bij de "bank", en de provider stuurt de webhook
async function koopEn(id, plan, uitkomst = 'betaald') {
  const k = await koop(id, plan);
  assert.ok(nep.zet(k.pid, uitkomst));
  assert.equal((await webhook(k.pid)).status, 200);
  return k;
}

const periodes = id => db.q('SELECT id, tier, van, tot, bron, bron_id, ingetrokken_op FROM lid_periode WHERE account_id = ? ORDER BY id', [id]);
const betaling = id => db.q('SELECT * FROM betalingen WHERE id = ?', [id]).then(r => r[0]);
const mails = (soort, aan) => mailer.verzonden().filter(m => m.soort === soort && (!aan || m.aan.startsWith(aan)));
const naamVan = async id => (await db.q('SELECT naam FROM accounts WHERE id = ?', [id]))[0].naam;

test.before(async () => {
  assert.ok(await vrij(POORT), `poort ${POORT} is bezet`);
  tdb = await tijdelijkeDb('m506');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 8 });
  ctx.db = db;
  const app = express();
  betaalRoutes(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

// ================================================================================================ rekenregels
test('plannen volgen FEITEN §3.3 en D28; de tabel plannen is gelijk aan PRIJS; btw, D55 en naar rato kloppen', async () => {
  assert.deepEqual(Object.keys(P.PLANNEN).sort(), [...LID.plannen.fase1, ...LID.plannen.fase2].sort());
  const rijen = await db.q('SELECT id, tier, maanden, soort, prijs_cent FROM plannen ORDER BY id');
  assert.equal(rijen.length, 6);
  for (const r of rijen) {
    const p = P.PLANNEN[r.id];
    assert.deepEqual([Number(r.tier), Number(r.maanden), r.soort, Number(r.prijs_cent)], [p.tier, p.maanden, p.soort, p.prijs_cent], r.id);
  }
  assert.equal(P.PLANNEN.vip_jaar_los.prijs_cent, LID.prijs.vip.maand * LID.prijs.jaarMaanden, 'jaar = 10 maanden');
  assert.equal(P.PLANNEN.hr_jaar_los.prijs_cent, LID.prijs.hr.maand * 10);
  assert.equal(P.PLANNEN.vip_maand_los.prijs_cent, 599);
  assert.equal(P.btw(599), 104);
  assert.equal(new Date(P.plusMaanden(Date.UTC(2027, 0, 31, 9), 1)).toISOString(), '2027-02-28T09:00:00.000Z');
  assert.equal(P.omrekenen(30 * DAG), 22, '30 × 5,99 / 7,99 = 22,49 → 22');
  assert.equal(P.omrekenen(0), 0);
  assert.deepEqual(P.naarRato({ bedrag: 599, van: 0, tot: 31 * DAG, nu: 2.5 * DAG }), { gebruikt: 3, dagen: 31, ingehouden: 58, terug: 541 });
  assert.equal(P.naarRato({ bedrag: 599, van: 0, tot: 31 * DAG, nu: 1 }).gebruikt, 1, 'een begonnen dag telt');
});

// ================================================================================================ fase 0
test('fase 0 is de standaard: geen koopknop, kopen geeft een nette "kan nog niet"; nep mag niet in productie', async () => {
  assert.equal(BETAAL.maak({}, { env: {} }).fase, 'uit');
  assert.equal(BETAAL.maak({}, { env: { OW_BETAAL: 'uit' } }).aan, false);
  assert.throws(() => BETAAL.maak({ config: { productie: true } }, { env: { OW_BETAAL: 'nep' } }), /productie/);
  // mollie zonder sleutel of zonder https-site: uit
  assert.equal(BETAAL.maak({ config: {} }, { env: { OW_BETAAL: 'mollie' } }).fase, 'uit');
  const nul = { db, log, klok: () => klok, config: { productie: false }, betaal: BETAAL.maak({}, { env: {} }) };
  const id = await account();
  const o = await K.overzicht(nul, id, klok);
  assert.equal(o.aan, false);
  assert.equal(o.kan.code, 'betalen_uit');
  await assert.rejects(K.koop(nul, { accountId: id, plan: 'vip_maand_los', direct: true, nu: klok }),
    e => e.status === 409 && e.code === 'betalen_uit' && /Betalen kan nog niet/.test(e.tekst));
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM betalingen WHERE account_id = ?', [id]))[0].n, 0);
});

// ================================================================================================ overgangen
test('gratis → VIP (één maand): één periode, bewijsnummer, bewijsmail; geen spelgeld', async () => {
  const id = await account();
  const t0 = klok;
  assert.equal((await vraag('/api/betaal', { id })).json.kan.ok, true);
  const k = await koopEn(id, 'vip_maand_los');
  const b = await betaling(k.betaling);
  assert.equal(b.status, 'betaald');
  assert.match(b.bewijs_nr, /^OW-2026-\d{6}$/);
  assert.equal(Number(b.bedrag_cent), 599);
  assert.equal(Number(b.btw_cent), 104);
  assert.equal(b.pid, k.pid, 'alleen het kenmerk van de provider');
  const p = await periodes(id);
  assert.equal(p.length, 1);
  assert.deepEqual([Number(p[0].tier), p[0].bron, Number(p[0].bron_id)], [1, 'los', k.betaling]);
  assert.equal(new Date(p[0].van).getTime(), t0);
  assert.equal(new Date(p[0].tot).getTime(), P.plusMaanden(t0, 1));
  assert.equal(await lid.tier(db, id, klok), 'vip');
  const m = mails('bewijs', await naamVan(id));
  assert.equal(m.length, 1);
  assert.equal(m[0].onderwerp, 'Je bent nu VIP');
  assert.match(m[0].tekst, /Dit is één maand\./);
  assert.match(m[0].tekst, new RegExp(b.bewijs_nr));
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ?', [id]))[0].n, 0, 'lidmaatschap boekt geen spelgeld');
  const st = await vraag(`/api/betaal/status/${k.betaling}`, { id });
  assert.deepEqual([st.json.status, st.json.tier], ['betaald', 'vip']);
  // een tweede losse maand stapelt achter de eerste
  const k2 = await koopEn(id, 'vip_maand_los');
  const p2 = (await periodes(id)).find(x => Number(x.bron_id) === k2.betaling);
  assert.equal(new Date(p2.van).getTime(), P.plusMaanden(t0, 1));
});

test('gratis → High roller (een jaar): twaalf maanden voor tien keer de maandprijs', async () => {
  const id = await account();
  const k = await koopEn(id, 'hr_jaar_los');
  const b = await betaling(k.betaling);
  assert.equal(Number(b.bedrag_cent), 7990);
  const p = await periodes(id);
  assert.equal(p.length, 1);
  assert.equal(Number(p[0].tier), 2);
  assert.equal(new Date(p[0].tot).getTime(), P.plusMaanden(klok, 12));
  assert.equal(await lid.tier(db, id, klok), 'hr');
  assert.match(mails('bewijs', await naamVan(id))[0].tekst, /Je jaar loopt tot/);
});

test('VIP → High roller halverwege (D55): resterende VIP-dagen × 5,99 / 7,99 als High roller-dagen', async () => {
  const id = await account();
  const t0 = klok;
  const vip = await koopEn(id, 'vip_maand_los');
  const vipTot = P.plusMaanden(t0, 1);                         // 10 januari: 31 dagen
  klok = t0 + 15.5 * DAG;
  try {
    const hr = await koopEn(id, 'hr_maand_los');
    const rest = vipTot - klok;                                // 15,5 dagen
    const omgerekend = Math.floor(rest / DAG * 599 / 799);     // 11
    assert.equal(omgerekend, 11);
    const b = await betaling(hr.betaling);
    assert.equal(Number(b.omgerekend_dagen), 11);
    const p = await periodes(id);
    const pv = p.find(x => Number(x.bron_id) === vip.betaling), ph = p.find(x => Number(x.bron_id) === hr.betaling);
    assert.ok(pv.ingetrokken_op, 'de VIP-periode stopt');
    assert.equal(new Date(ph.van).getTime(), klok);
    assert.equal(new Date(ph.tot).getTime(), P.plusMaanden(klok, 1) + 11 * DAG);
    assert.equal(p.filter(x => Number(x.bron_id) === hr.betaling).length, 1, 'één periode voor de betaling');
    assert.equal(await lid.tier(db, id, klok), 'hr');
    assert.equal(Number((await betaling(vip.betaling)).omgezet_in), hr.betaling);
    // de VIP-aankoop is omgezet en dus niet meer los te herroepen
    const r = await vraag('/api/betaal/herroepen', { id, body: { betaling: vip.betaling } });
    assert.equal(r.json.code, 'omgezet');
    // de overstap zelf herroepen (dag 1): High roller stopt, VIP komt terug tot waar hij liep
    klok += 2 * UUR;
    const h = await vraag('/api/betaal/herroepen', { id, body: { betaling: hr.betaling } });
    assert.equal(h.status, 200, JSON.stringify(h.json));
    const dagen = Math.round((P.plusMaanden(t0 + 15.5 * DAG, 1) - (t0 + 15.5 * DAG)) / DAG);
    assert.equal(h.json.terug_cent, 799 - Math.ceil(799 * 1 / dagen));
    assert.equal(await lid.tier(db, id, klok), 'vip');
    assert.equal((await lid.stand(db, id, klok)).tot, vipTot);
  } finally { klok = t0; }
});

test('verlengen per maand: incasso 3 dagen voor het einde, nieuwe periode sluit aan; geen nieuwe bedenktijd', async () => {
  const id = await account();
  const t0 = klok;
  try {
    const k = await koopEn(id, 'vip_maand');
    const a = (await db.q('SELECT * FROM abonnementen WHERE account_id = ?', [id]))[0];
    const eind = P.plusMaanden(t0, 1);
    assert.equal(a.status, 'actief');
    assert.ok(a.mandaat && a.klant, 'kenmerken van machtiging en klant');
    assert.equal(new Date(a.periode_eind).getTime(), eind);
    assert.equal(new Date(a.incasso_op).getTime(), eind - 3 * DAG);
    assert.match(mails('bewijs', await naamVan(id))[0].tekst, /Je volgende afschrijving is op/);
    klok = eind - 3 * DAG - MIN;
    assert.equal((await VANGNET.doe(ctx, klok)).incasso, 0, 'nog niet aan de beurt');
    klok = eind - 3 * DAG + MIN;
    assert.equal((await VANGNET.doe(ctx, klok)).incasso, 1);
    assert.equal((await VANGNET.doe(ctx, klok)).incasso, 0, 'niet twee keer');
    const bs = await db.q("SELECT * FROM betalingen WHERE account_id = ? AND soort = 'verlenging'", [id]);
    assert.equal(bs.length, 1);
    assert.equal(bs[0].status, 'betaald');
    const p = await periodes(id);
    assert.equal(p.length, 2);
    assert.equal(new Date(p[1].van).getTime(), eind, 'sluit aan');
    assert.equal(new Date(p[1].tot).getTime(), P.plusMaanden(eind, 1));
    assert.equal(p[1].bron, 'abonnement');
    assert.equal(new Date((await db.q('SELECT periode_eind FROM abonnementen WHERE account_id = ?', [id]))[0].periode_eind).getTime(), P.plusMaanden(eind, 1));
    assert.equal(mails('bewijs', await naamVan(id)).length, 1, 'geen nieuwe bewijsmail bij een gewone verlenging');
    const h = await H.herroep(ctx, { betalingId: Number(bs[0].id), accountId: id, nu: klok });
    assert.equal(h.code, 'verlenging');
    assert.equal(k.betaling > 0, true);
  } finally { klok = t0; }
});

test('opzeggen stopt de verlenging en laat de lopende periode staan; terugdraaien kan tot de einddatum', async () => {
  const id = await account();
  const t0 = klok;
  try {
    await koopEn(id, 'hr_maand');
    const eind = P.plusMaanden(t0, 1);
    klok = t0 + 5 * DAG;
    const o = await vraag('/api/betaal/opzeggen', { id, body: {} });
    assert.equal(o.status, 200, JSON.stringify(o.json));
    assert.equal(o.json.einddatum, eind);
    const m = mails('opzegging', await naamVan(id));
    assert.equal(m.length, 1);
    assert.equal(m[0].onderwerp, 'Je hebt opgezegd');
    assert.doesNotMatch(m[0].tekst, /Er liep al een afschrijving/);
    assert.equal(await lid.tier(db, id, klok), 'hr', 'de lopende periode blijft');
    assert.equal((await vraag('/api/betaal/opzeggen', { id, body: {} })).json.code, 'niets_op_te_zeggen');
    // terugdraaien en weer opzeggen
    assert.equal((await vraag('/api/betaal/doorgaan', { id, body: {} })).status, 200);
    assert.equal((await db.q('SELECT status FROM abonnementen WHERE account_id = ?', [id]))[0].status, 'actief');
    assert.equal((await vraag('/api/betaal/opzeggen', { id, body: {} })).status, 200);
    // op het moment van de incasso: niets
    klok = eind - DAG;
    assert.equal((await VANGNET.doe(ctx, klok)).incasso, 0);
    assert.equal((await db.q("SELECT COUNT(*) AS n FROM betalingen WHERE account_id = ? AND soort = 'verlenging'", [id]))[0].n, 0);
    assert.equal(await lid.tier(db, id, eind - 1), 'hr');
    assert.equal(await lid.tier(db, id, eind), 'gratis');
    klok = eind + MIN;
    await VANGNET.doe(ctx, klok);
    assert.deepEqual(Object.values((await db.q('SELECT status, stop_reden FROM abonnementen WHERE account_id = ?', [id]))[0]), ['gestopt', 'opgezegd']);
    // een los gekochte maand heeft niets op te zeggen
    const los = await account();
    await koopEn(los, 'vip_maand_los');
    assert.equal((await vraag('/api/betaal/opzeggen', { id: los, body: {} })).json.code, 'niets_op_te_zeggen');
  } finally { klok = t0; }
});

test('opzeggen terwijl de afschrijving al liep: die betaling geeft geen periode en gaat helemaal terug', async () => {
  const id = await account();
  const t0 = klok;
  try {
    await koopEn(id, 'vip_maand');
    const eind = P.plusMaanden(t0, 1);
    nep.incassoUitkomst('open');                 // de bank is nog bezig
    klok = eind - 3 * DAG + MIN;
    await VANGNET.doe(ctx, klok);
    nep.incassoUitkomst('betaald');
    const v = (await db.q("SELECT * FROM betalingen WHERE account_id = ? AND soort = 'verlenging'", [id]))[0];
    assert.equal(v.status, 'open');
    assert.equal((await vraag('/api/betaal/opzeggen', { id, body: {} })).json.terugbetaling, 599);
    assert.match(mails('opzegging', await naamVan(id))[0].tekst, /Er liep al een afschrijving van €\s5,99/);
    nep.zet(v.pid, 'betaald');
    await webhook(v.pid);
    const na = await betaling(v.id);
    assert.equal(na.status, 'betaald');
    assert.equal(Number(na.terug_cent), 599);
    assert.equal((await nep.haal(v.pid)).terug_cent, 599, 'teruggestort bij de provider');
    assert.equal((await periodes(id)).length, 1, 'geen periode voor de afschrijving na opzeggen');
  } finally { klok = t0; nep.incassoUitkomst('betaald'); }
});

test('mislukt en verlopen: geen periode; een eerste betaling per maand die mislukt, stopt het lidmaatschap', async () => {
  const id = await account();
  const k1 = await koopEn(id, 'vip_maand_los', 'mislukt');
  assert.equal((await betaling(k1.betaling)).status, 'mislukt');
  const k2 = await koopEn(id, 'hr_maand', 'verlopen');
  assert.equal((await betaling(k2.betaling)).status, 'verlopen');
  assert.deepEqual(Object.values((await db.q('SELECT status, stop_reden FROM abonnementen WHERE account_id = ?', [id]))[0]), ['gestopt', 'eerste_mislukt']);
  assert.equal((await periodes(id)).length, 0);
  assert.equal(await lid.tier(db, id, klok), 'gratis');
  // alleen vooruit: een eindstatus verandert niet meer
  assert.equal((await K.verwerk(ctx, k1.pid, { nu: klok })).nieuw, false);
  // het vangnet: een webhook die nooit kwam
  const t0 = klok;
  try {
    const k3 = await koop(id, 'vip_maand_los');
    nep.zet(k3.pid, 'verlopen');
    klok = t0 + 5 * MIN;
    await VANGNET.doe(ctx, klok);
    assert.equal((await betaling(k3.betaling)).status, 'open', 'nog geen 10 minuten oud');
    klok = t0 + 11 * MIN;
    const v = await VANGNET.doe(ctx, klok);
    assert.ok(v.nagevraagd >= 1);
    assert.equal((await betaling(k3.betaling)).status, 'verlopen');
    // een gemiste webhook voor een geslaagde betaling geeft via het vangnet toch de periode
    const k4 = await koop(id, 'vip_maand_los');
    nep.zet(k4.pid, 'betaald');
    klok += 11 * MIN;
    await VANGNET.doe(ctx, klok);
    assert.equal((await betaling(k4.betaling)).status, 'betaald');
    assert.equal((await periodes(id)).length, 1);
  } finally { klok = t0; }
});

test('verlenging mislukt: één nieuwe poging na 3 dagen, daarna gestopt; mail bij elke mislukte afschrijving', async () => {
  const id = await account();
  const t0 = klok;
  try {
    await koopEn(id, 'vip_maand');
    const eind = P.plusMaanden(t0, 1);
    nep.incassoUitkomst('mislukt');
    klok = eind - 3 * DAG + MIN;
    await VANGNET.doe(ctx, klok);
    let a = (await db.q('SELECT * FROM abonnementen WHERE account_id = ?', [id]))[0];
    assert.equal(a.status, 'achterstand');
    klok += 3 * DAG;
    await VANGNET.doe(ctx, klok);
    a = (await db.q('SELECT * FROM abonnementen WHERE account_id = ?', [id]))[0];
    assert.deepEqual([a.status, a.stop_reden], ['gestopt', 'mislukt']);
    assert.equal(mails('mislukt', await naamVan(id)).length, 2);
    assert.equal((await periodes(id)).length, 1);
  } finally { klok = t0; nep.incassoUitkomst('betaald'); }
});

test('herroepen op dag 3: terug naar rato, periode stopt meteen, mail; op dag 15 niet meer', async () => {
  const id = await account();
  const t0 = klok;
  try {
    const k = await koopEn(id, 'vip_maand_los');             // 10 december tot 10 januari: 31 dagen
    klok = t0 + 2 * DAG + 6 * UUR;                            // dag 3
    const v = await vraag(`/api/betaal/herroep/${k.betaling}`, { id });
    assert.equal(v.status, 200);
    assert.deepEqual([v.json.dagen_lid, v.json.terug_cent, v.json.ingehouden], [3, 541, 58]);
    assert.equal((await vraag('/api/betaal', { id })).json.herroepbaar.length, 1);
    const h = await vraag('/api/betaal/herroepen', { id, body: { betaling: k.betaling } });
    assert.equal(h.status, 200, JSON.stringify(h.json));
    assert.equal(h.json.terug_cent, 599 - Math.ceil(599 * 3 / 31));
    assert.equal(await lid.tier(db, id, klok), 'gratis');
    assert.equal(Number((await betaling(k.betaling)).terug_cent), 541);
    assert.equal((await nep.haal(k.pid)).terug_cent, 541, 'teruggestort bij de provider');
    const m = mails('herroeping', await naamVan(id));
    assert.equal(m.length, 1);
    assert.match(m[0].tekst, /Je was 3 dagen lid\. Daarvoor houden we €\s0,58 in\. Je krijgt €\s5,41 terug/);
    assert.equal((await vraag('/api/betaal/herroepen', { id, body: { betaling: k.betaling } })).json.code, 'al');
    assert.equal((await nep.haal(k.pid)).terug_cent, 541, 'niet twee keer terug');

    // dag 15
    const id2 = await account();
    klok = t0;
    const k2 = await koopEn(id2, 'hr_maand_los');
    klok = t0 + 14 * DAG + UUR;
    const n = await vraag('/api/betaal/herroepen', { id: id2, body: { betaling: k2.betaling } });
    assert.equal(n.status, 409);
    assert.equal(n.json.code, 'bedenktijd');
    assert.equal(await lid.tier(db, id2, klok), 'hr');
    assert.equal((await nep.haal(k2.pid)).terug_cent, 0);
    // iemand anders kan jouw aankoop niet herroepen
    klok = t0 + DAG;
    assert.equal((await vraag('/api/betaal/herroepen', { id, body: { betaling: k2.betaling } })).status, 404);
  } finally { klok = t0; }
});

test('herroepen zoals routes/auth.js (/herroepen zonder inloggen) het aanroept', async () => {
  const id = await account();
  const k = await koopEn(id, 'vip_maand_los');
  const r = await H.herroep(ctx, { betalingId: k.betaling, accountId: id, bron: 'herroepen zonder inloggen' });
  assert.equal(r.ok, true);
  assert.equal(r.dagen_lid, 1);
  assert.equal(r.terug_cent, 599 - Math.ceil(599 / 31));
  assert.equal((await H.herroep(ctx, { betalingId: 999999, accountId: id })).code, 'geen');
});

test('dezelfde webhook vijf keer (ook tegelijk) geeft één periode en één bewijs', async () => {
  const id = await account();
  const k = await koop(id, 'vip_maand_los');
  nep.zet(k.pid, 'betaald');
  const r = await Promise.all([1, 2, 3, 4, 5].map(() => webhook(k.pid)));
  assert.deepEqual(r.map(x => x.status), [200, 200, 200, 200, 200]);
  assert.equal((await periodes(id)).length, 1);
  assert.equal(mails('bewijs', await naamVan(id)).length, 1);
  const w = (await db.q("SELECT aantal, verwerkt_op FROM webhook_events WHERE provider = 'nep' AND extern_id = ?", [k.pid]))[0];
  assert.equal(Number(w.aantal), 5);
  assert.ok(w.verwerkt_op);
  // en nog eens vijf keer achter elkaar
  for (let i = 0; i < 5; i++) assert.equal((await webhook(k.pid)).status, 200);
  assert.equal((await periodes(id)).length, 1);
});

test('webhook: onbekende betaling 200 zonder gevolg; de inhoud van het verzoek telt nooit, alleen de provider', async () => {
  const voor = (await db.q('SELECT COUNT(*) AS n FROM lid_periode'))[0].n;
  assert.equal((await webhook('tr_nep000000000000')).status, 200);
  assert.equal((await db.q("SELECT fout FROM webhook_events WHERE extern_id = 'tr_nep000000000000'"))[0].fout, 'onbekende betaling');
  assert.equal((await webhook('ietsanders')).status, 200);
  assert.equal((await fetch(`${URL}/api/betaal/webhook/mollie`, { method: 'POST', body: 'id=tr_x' })).status, 404, 'niet de actieve provider');
  // een webhook die zegt dat hij betaald is, terwijl de provider nog open zegt
  const id = await account();
  const k = await koop(id, 'hr_jaar_los');
  const r = await fetch(`${URL}/api/betaal/webhook/nep`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: k.pid, status: 'paid', betaald: true, bedrag_cent: 1 }) });
  assert.equal(r.status, 200);
  assert.equal((await betaling(k.betaling)).status, 'open');
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM lid_periode'))[0].n, voor);
  // ook de status in de route komt niet uit het verzoek
  assert.equal((await vraag(`/api/betaal/status/${k.betaling}`, { id })).json.status, 'open');
});

test('een speler van 17 kan niet betalen; de dag na zijn achttiende verjaardagsmaand wel', async () => {
  // klok 10 december 2026: geboren december 2008 is nog 17 (18 vanaf 1 januari 2027)
  const id = await account({ geboren: '2008-12-01' });
  const o = await vraag('/api/betaal', { id });
  assert.equal(o.json.kan.code, 'te_jong');
  const r = await vraag('/api/betaal/koop', { id, body: { plan: 'vip_maand_los', direct: true } });
  assert.equal(r.status, 403);
  assert.equal(r.json.code, 'te_jong');
  assert.match(r.json.fout, /vanaf 18 jaar/);
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM betalingen WHERE account_id = ?', [id]))[0].n, 0);
  const t0 = klok;
  try {
    klok = Date.UTC(2027, 0, 1, 0, 0, 1);
    assert.equal((await vraag('/api/betaal/koop', { id, body: { plan: 'vip_maand_los', direct: true } })).status, 200);
  } finally { klok = t0; }
});

test('kopen vraagt een plan, het vinkje en een bevestigd e-mailadres; een dubbele klik geeft dezelfde betaalpagina', async () => {
  const id = await account();
  assert.equal((await vraag('/api/betaal/koop', { id, body: { plan: 'vip_3m', direct: true } })).json.code, 'plan');
  assert.equal((await vraag('/api/betaal/koop', { id, body: { plan: 'vip_maand_los' } })).json.code, 'direct');
  assert.equal((await vraag('/api/betaal/koop', { id, body: { plan: 'vip_maand_los', direct: true, tier: 'hr' } })).json.code, 'ongeldig');
  const zonder = await account({ email: false });
  assert.equal((await vraag('/api/betaal/koop', { id: zonder, body: { plan: 'vip_maand_los', direct: true } })).json.code, 'geen_email');
  const a = await koop(id, 'vip_maand_los');
  const b = await koop(id, 'vip_maand_los');
  assert.equal(a.betaling, b.betaling);
  // al per maand VIP: nog een keer per maand VIP kan niet; High roller per maand wel (overstap)
  const m = await account();
  await koopEn(m, 'vip_maand');
  assert.equal((await vraag('/api/betaal/koop', { id: m, body: { plan: 'vip_maand', direct: true } })).json.code, 'al_abonnement');
  const hr = await koopEn(m, 'hr_maand');
  const abos = await db.q('SELECT plan, status, stop_reden FROM abonnementen WHERE account_id = ? ORDER BY id', [m]);
  assert.deepEqual(abos.map(x => [x.plan, x.status, x.stop_reden]), [['vip_maand', 'gestopt', 'upgrade'], ['hr_maand', 'actief', null]]);
  assert.ok(Number((await betaling(hr.betaling)).omgerekend_dagen) > 0);
  // er staan geen kaart- of rekeninggegevens in de tabel: alleen kenmerken
  const kolommen = (await db.q("SELECT COLUMN_NAME AS k FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN ('betalingen','abonnementen')", [tdb.naam])).map(r => r.k);
  assert.equal(kolommen.filter(k => /iban|kaart|card|rekening|cvc/i.test(k)).length, 0);
});

test('terugboeking door de bank: periode stopt, signaal voor beheer', async () => {
  const id = await account();
  const k = await koopEn(id, 'vip_maand_los');
  assert.ok(nep.terugboeken(k.pid));
  await webhook(k.pid);
  assert.ok((await betaling(k.betaling)).teruggeboekt_op);
  assert.equal(await lid.tier(db, id, klok), 'gratis');
  assert.equal((await db.q("SELECT COUNT(*) AS n FROM signalen WHERE account_id = ? AND soort = 'betaling_terug'", [id]))[0].n, 1);
});

// ================================================================================================ Mollie
test('Mollie-adapter met een nagemaakte HTTP-laag: bedragen als tekst, status vertaald, webhook alleen een kenmerk', async () => {
  const verzoeken = [];
  const antwoorden = {
    'POST /payments': { id: 'tr_abcd1234', status: 'open', _links: { checkout: { href: 'https://betalen.example/tr_abcd1234' } } },
    'POST /customers': { id: 'cst_abcd1234' },
    'GET /payments/tr_abcd1234': { id: 'tr_abcd1234', status: 'paid', amount: { currency: 'EUR', value: '7.99' }, method: 'ideal',
      metadata: { betaling: 7 }, amountRefunded: { currency: 'EUR', value: '0.00' }, customerId: 'cst_abcd1234', mandateId: 'mdt_abcd1234',
      details: { consumerAccount: 'NL00BANK0123456789', consumerName: 'X' } },
    'POST /payments/tr_abcd1234/refunds': { id: 're_abcd1234' }
  };
  const nepFetch = async (url, o) => {
    assert.ok(url.startsWith(MOLLIE.BASIS), 'alleen de API van Mollie');
    const pad = url.slice(MOLLIE.BASIS.length);
    verzoeken.push({ methode: o.method, pad, kop: o.headers, lijf: o.body ? JSON.parse(o.body) : null });
    const d = antwoorden[`${o.method} ${pad}`];
    return { ok: !!d, status: d ? 200 : 404, json: async () => d || {} };
  };
  const sleutel = 'test_' + 'x'.repeat(30);                    // geen echte sleutel
  const m = MOLLIE.maakMollie({ sleutel, site: 'https://spel.example', fetch: nepFetch });
  const c = await m.checkout({ bedrag_cent: 799, omschrijving: 'Onderwereld High roller', eerste: true, idem: 'ow-bet-7', meta: { betaling: 7 }, terugUrl: '/lidmaatschap/betaald?betaling=7' });
  assert.deepEqual(c, { pid: 'tr_abcd1234', url: 'https://betalen.example/tr_abcd1234', klant: 'cst_abcd1234' });
  const pay = verzoeken.find(v => v.pad === '/payments');
  assert.deepEqual(pay.lijf.amount, { currency: 'EUR', value: '7.99' });
  assert.equal(pay.lijf.sequenceType, 'first');
  assert.equal(pay.lijf.webhookUrl, 'https://spel.example/api/betaal/webhook/mollie');
  assert.equal(pay.kop['idempotency-key'], 'ow-bet-7');
  assert.equal(pay.kop.authorization, `Bearer ${sleutel}`);
  const h = await m.haal('tr_abcd1234');
  assert.deepEqual([h.status, h.bedrag_cent, h.valuta, h.mandaat, h.klant, h.terug_cent], ['betaald', 799, 'EUR', 'mdt_abcd1234', 'cst_abcd1234', 0]);
  assert.equal(JSON.stringify(h).includes('NL00BANK'), false, 'geen rekeninggegevens door');
  await m.terug('tr_abcd1234', 541, { idem: 'h1' });
  assert.deepEqual(verzoeken.at(-1).lijf.amount, { currency: 'EUR', value: '5.41' });
  assert.deepEqual(m.leesWebhook({ body: { id: 'tr_abcd1234', status: 'paid' } }), ['tr_abcd1234']);
  assert.deepEqual(m.leesWebhook({ body: { id: '../x' } }), []);
  for (const [mo, wij] of Object.entries({ open: 'open', pending: 'open', paid: 'betaald', failed: 'mislukt', expired: 'verlopen', canceled: 'geannuleerd' })) {
    assert.equal(MOLLIE.STATUS[mo], wij);
  }
  await assert.rejects(m.haal('tr_onbekend1'), e => e.status === 404 && !String(e.message).includes(sleutel));
  // de adapterlaag kiest Mollie alleen met sleutel en https-site
  const b = BETAAL.maak({ config: { siteUrls: ['https://spel.example'] } }, { env: { OW_BETAAL: 'mollie', OW_MOLLIE_SLEUTEL: sleutel }, fetch: nepFetch });
  assert.equal(b.fase, 'mollie');
  assert.equal(BETAAL.maak({ config: { siteUrls: ['http://localhost:3101'] } }, { env: { OW_BETAAL: 'mollie', OW_MOLLIE_SLEUTEL: sleutel } }).fase, 'uit');
});

// ================================================================================================ echte server
async function echteServer(poort, extra) {
  assert.ok(await vrij(poort), `poort ${poort} is bezet`);
  const map = path.join(process.env.OW_KLAD || os.tmpdir(), `ow-m506-mail-${poort}-${process.pid}`);
  const s = await startServer({ poort, env: Object.assign({ OW_TEST: '1', OW_LOG_STIL: '0', OW_MAIL_MAP: map }, dbEnv(tdb.naam), geheimenEnv(), extra) });
  try { await wachtOp(() => /database verbonden/.test(s.uitvoer()) || s.gestopt(), { ms: 60000 }); } catch (e) { e.message += '\n' + s.uitvoer().slice(-2000); await s.stop(); throw e; }
  if (s.gestopt()) throw new Error('server stopte:\n' + s.uitvoer().slice(-2000));
  return Object.assign(s, { map });
}

test('echte server zonder OW_BETAAL: fase 0, geen koopknop, kopen geeft "kan nog niet"', async () => {
  const s = await echteServer(3542, {});
  try {
    const id = await account();
    const kop = { origin: s.url, 'x-ow': '1' };
    const o = await vraag('/api/betaal', { id, url: s.url });
    assert.equal(o.status, 200);
    assert.equal(o.json.aan, false);
    const r = await vraag('/api/betaal/koop', { id, url: s.url, kop, body: { plan: 'vip_maand_los', direct: true } });
    assert.equal(r.status, 409);
    assert.equal(r.json.code, 'betalen_uit');
    assert.equal((await fetch(`${s.url}/dev/betaal/tr_nep000000000000`)).status, 404);
  } finally { await s.stop(); fs.rmSync(s.map, { recursive: true, force: true }); }
});

test('echte server met OW_BETAAL=nep: kopen, nep-betaalpagina, webhook vijf keer, één periode', async () => {
  const s = await echteServer(3541, { OW_BETAAL: 'nep' });
  try {
    const id = await account();
    const kop = { origin: s.url, 'x-ow': '1' };
    assert.equal((await vraag('/api/betaal', { id, url: s.url })).json.fase, 'nep');
    assert.equal((await vraag('/api/betaal/koop', { id, url: s.url, body: { plan: 'vip_maand_los', direct: true } })).status, 403, 'CSRF');
    const k = await vraag('/api/betaal/koop', { id, url: s.url, kop, body: { plan: 'vip_maand_los', direct: true } });
    assert.equal(k.status, 200, JSON.stringify(k.json));
    const pid = k.json.url.split('/').pop();
    const pagina = await fetch(s.url + k.json.url);
    assert.equal(pagina.status, 200);
    assert.match(await pagina.text(), /Nep-betaling/);
    const terug = await fetch(`${s.url}/dev/betaal`, { method: 'POST', redirect: 'manual',
      headers: { origin: s.url, 'content-type': 'application/x-www-form-urlencoded' }, body: `pid=${pid}&uitkomst=betaald` });
    assert.equal(terug.status, 303);
    assert.equal(terug.headers.get('location'), `/lidmaatschap/betaald?betaling=${k.json.betaling}`);
    for (let i = 0; i < 5; i++) assert.equal((await webhook(pid, s.url)).status, 200);
    assert.equal((await periodes(id)).length, 1);
    assert.equal((await betaling(k.json.betaling)).status, 'betaald');
    const st = await vraag(`/api/betaal/status/${k.json.betaling}`, { id, url: s.url });
    assert.deepEqual([st.json.status, st.json.tier], ['betaald', 'vip']);
    const bestanden = fs.readdirSync(s.map).filter(f => f.includes('-bewijs-'));
    assert.equal(bestanden.length, 1, 'één bewijsmail');
    assert.doesNotMatch(s.uitvoer(), /OW_GEHEIM|tr_nep[0-9a-f]{12}.*sleutel/);
  } finally { await s.stop(); fs.rmSync(s.map, { recursive: true, force: true }); }
});
