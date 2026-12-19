'use strict';
// Een account uit de live versie (tak uitrol, catalogus van 183 stukken) na de uitrol van het nieuwe personage.
// Testers spelen nu op de live site; hun stand blijft staan. Deze test maakt zo'n account op de gedeelde testserver en zet
// de oude gegevens rechtstreeks in de database:
//   - profiel.char in de vorm van de oude maker (model v2: figuur, bouw, kapsel, een beanie), nog geldig, nu "de man";
//   - bezit met vervallen stukken (werkjas, tacvest, zwaluwband), een kleur die niet meer bestaat, stukken die verhuisd
//     zijn (grill: gezicht → mond, trench: jas → overjas) en stukken die gewoon nog bestaan (hoodie, pet);
//   - een kast (aan, toon, telt, outfits met een gat) vol met die oude stukken.
// Daarna: opstart, profiel (eigen en openbaar), uitrusting, aantrekken, een outfit dragen, de stand bewaren en een klus
// starten. Nergens een fout; vervallen stukken verdwijnen stil uit kast en outfit; wat nog bestaat blijft van jou.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const C = require('../../gedeeld/persoon/catalogus');
const Persoon = require('../../gedeeld/persoon/persoon');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');

const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

const { OUD_CHAR, VERVALLEN, VERHUISD, BLIJFT, maakOud } = require('../hulp/oud-account');

let db, ck, id, straatnaam, oudChar;
const kop = () => ({ Origin: URL, 'X-OW': '1', cookie: ck, 'content-type': 'application/json' });
async function vraag(pad, body) {
  const r = await fetch(URL + pad, body === undefined ? { headers: kop() } : { method: 'POST', headers: kop(), body: JSON.stringify(body) });
  const tekst = await r.text();
  let json = null;
  try { json = JSON.parse(tekst); } catch (e) { json = { tekst }; }
  return { status: r.status, json };
}
const ids = aan => Object.values(aan || {}).filter(Boolean).map(w => w.id).sort();

test.before(async () => {
  db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, timezone: 'Z' });
  const naam = `Oud_${crypto.randomBytes(4).toString('hex')}`;
  const r = await fetch(URL + '/api/registreer', { method: 'POST', headers: { Origin: URL, 'X-OW': '1', 'content-type': 'application/json' },
    body: JSON.stringify({ naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }) });
  assert.equal(r.status, 201, 'registreren');
  ck = r.headers.get('set-cookie').split(';')[0];
  const [[a]] = await db.query('SELECT id, straatnaam FROM accounts WHERE naam = ?', [naam]);
  id = Number(a.id); straatnaam = a.straatnaam;

  // eerst een personage zoals de live maker het gaf (POST /api/persoon met de oude vorm), dan de oude gegevens in de database
  const p = await fetch(URL + '/api/persoon', { method: 'POST', headers: kop(), body: JSON.stringify({ persoon: OUD_CHAR, straatnaam, naam_auto: false }) });
  assert.equal(p.status, 200, 'personage van de oude maker: ' + await p.text());
  oudChar = await maakOud(db, id);
});
test.after(async () => { if (db) await db.end(); });

test('de oude gegevens bestaan echt niet meer in de catalogus (anders bewijst deze test niets)', () => {
  for (const [ref] of VERVALLEN) assert.ok(!C.PER_ID[ref], `${ref} bestaat nog`);
  for (const [ref, plek] of VERHUISD) assert.ok(C.PER_ID[ref] && C.PER_ID[ref].plek !== plek, `${ref} staat nog op ${plek}`);
  for (const [ref, v, plek] of BLIJFT) assert.ok(C.PER_ID[ref] && C.PER_ID[ref].plek === plek && C.PER_ID[ref].varianten.some(x => x.id === v), ref);
  assert.ok(Persoon.controle(OUD_CHAR).ok, 'het oude personage is nog een geldige opslag');
});

test('opstart: geen fout, de kast zonder vervallen stukken', async () => {
  const r = await vraag('/api/spel/opstart');
  assert.equal(r.status, 200, JSON.stringify(r.json).slice(0, 300));
  assert.deepEqual(ids(r.json.kast.aan), ['hoodie']);
  assert.deepEqual(r.json.kast.toon, { hoofd: { id: 'pet', variant: 'zwart' }, handen: false });
  assert.deepEqual(r.json.stand.profiel.char, oudChar, 'de stand zelf blijft zoals hij was');
});

test('profiel (eigen en openbaar): de man, zonder vervallen kleding', async () => {
  const eigen = await vraag('/api/profiel');
  assert.equal(eigen.status, 200, JSON.stringify(eigen.json).slice(0, 300));
  assert.ok(eigen.json.persoon, 'een personage');
  const open = await vraag('/api/profiel/' + encodeURIComponent(straatnaam));
  assert.equal(open.status, 200, JSON.stringify(open.json).slice(0, 300));
  assert.deepEqual(ids(open.json.aan), ['hoodie']);
  assert.ok(!JSON.stringify(open.json).match(/werkjas|tacvest|zwaluwband/));
});

test('uitrusting: wat nog bestaat blijft van jou, de rest verdwijnt stil uit bezit, kast, telt en outfits', async () => {
  const r = await vraag('/api/uitrusting');
  assert.equal(r.status, 200, JSON.stringify(r.json).slice(0, 300));
  const d = r.json;
  assert.deepEqual(d.bezit.map(b => b.stuk).sort(), ['grill', 'hoodie', 'pet', 'trench'], 'gekochte stukken die nog bestaan');
  assert.ok(!d.bezit.some(b => b.variant === 'kleur-die-er-niet-meer-is'));
  assert.deepEqual(ids(d.kast.aan), ['hoodie']);
  assert.deepEqual(ids(d.kast.telt), ['hoodie']);
  assert.equal(d.outfits.length, 3);
  assert.deepEqual(ids(d.outfits[0].aan), ['hoodie']);
  assert.equal(d.outfits[1], null, 'een lege plaats blijft leeg (geen fout)');
  assert.deepEqual(d.outfits[2].aan, {}, 'de trench stond op de oude plek jas');
  assert.ok(!JSON.stringify(d).match(/werkjas|tacvest|zwaluwband/), 'geen vervallen stuk in het antwoord');
  for (const k of Object.keys(d.fx.eff)) assert.ok(Number.isFinite(d.fx.eff[k]), `fx ${k}`);
});

test('aantrekken, een outfit dragen en bewaren gaan gewoon', async () => {
  const aan = await vraag('/api/uitrusting/aan', { opdracht: ulid(), aan: { bovenlijf: { id: 'hoodie', variant: 'zwart' }, hoofd: { id: 'pet', variant: 'zwart' },
    overjas: { id: 'trench', variant: C.PER_ID.trench.varianten[0].id }, mond: { id: 'grill', variant: C.PER_ID.grill.varianten[0].id } } });
  assert.equal(aan.status, 200, JSON.stringify(aan.json).slice(0, 300));
  assert.deepEqual(ids(aan.json.kast.aan), ['grill', 'hoodie', 'pet', 'trench']);
  const draag = await vraag('/api/uitrusting/draag', { opdracht: ulid(), plaats: 0 });
  assert.equal(draag.status, 200, JSON.stringify(draag.json).slice(0, 300));
  assert.deepEqual(ids(draag.json.kast.aan), ['hoodie']);
  const bewaar = await vraag('/api/uitrusting/outfit', { opdracht: ulid(), plaats: 1, naam: 'Nieuw' });
  assert.equal(bewaar.status, 200, JSON.stringify(bewaar.json).slice(0, 300));
  const [[k]] = await db.query('SELECT aan, outfits FROM kast WHERE account_id = ?', [id]);
  const opgeslagen = JSON.stringify(k.outfits) + JSON.stringify(k.aan);
  assert.ok(!/werkjas|tacvest|zwaluwband/.test(opgeslagen), 'na een wijziging staat het vervallen stuk ook niet meer in de kast');
});

test('de stand bewaren met het oude personage en een klus starten', async () => {
  const o = await vraag('/api/spel/opstart');
  assert.equal(o.status, 200);
  const b = await vraag('/api/spel/bewaar', { rev_basis: o.json.rev, stand: o.json.stand });
  assert.equal(b.status, 200, JSON.stringify(b.json).slice(0, 300));
  const klus = await vraag('/api/klus');
  assert.equal(klus.status, 200, JSON.stringify(klus.json).slice(0, 300));
  const s = await vraag('/api/klus/start', { klus: 'bedelen', opdracht: ulid() });
  assert.equal(s.status, 200, JSON.stringify(s.json).slice(0, 300));
});
