'use strict';
// M4-02: Hoogvlieger op de server (07 §2.4, advies 07-casino/03 §3 en /09 §3.3), met de nep-klok.
// 1. Een script dat het knalbericht afwacht en dan "knal − 0,01" claimt, wint 0 van 10.000 keer (zelfde functies als de
//    server: hvKlaar, hvUit en de motor).
// 2. Een eerlijke speler met 30 tot 400 ms vertraging krijgt precies wat hij zag: winst als c ≥ zijn x, dus 97%.
// 3. Via de routes: uit op t_knal + W − 1 ms wint, op t_knal + W + 1 ms verliest, x_gezien boven m(t_a) gaat omlaag,
//    `wacht` antwoordt niet vóór t_knal + W en niets in een antwoord verraadt c zolang de vlucht loopt; de rem van 4 s.
// Eigen app op poort 3342.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const D = require('../../gedeeld/casino/casino-data');
const RNG = require('../../gedeeld/casino/rng');
const MOT = require('../../gedeeld/casino/motoren');
const C = require('../../server/lib/casino');
const { opzet, ulid } = require('./casino-hulp');

const HV = MOT.motor('hoogvlieger', 1), P = D.v1.hoogvlieger;
let h;
test.before(async () => { h = await opzet(3342); });
test.after(async () => { if (h) await h.weg(); });

// een vlucht zoals de server hem start (zelfde stroom, zelfde venster)
function vlucht(doel, rtt, tStart) {
  const zaad = crypto.randomBytes(32).toString('hex');
  const t = HV.start(C.stroom(zaad, 'proef', 1), P, 1000, { doel });
  return { t, hv: { t_start: tStart, w: HV.venster(rtt, P) } };
}
// wat de server doet bij een uit-verzoek dat op `nu` binnenkomt (lib/casino.js actie: eerst de klok, dan uitstappen)
function serverUit(v, nu, xGezien) {
  if (C.hvKlaar(v.t, v.hv, nu)) return Object.assign(HV.afronden(v.t), { door: 'klok' });
  try { return Object.assign(HV.actie(v.t, C.hvUit(v.t, v.hv, nu, xGezien)), { door: 'hand' }); } catch (e) {
    if (e.code === 'stap') return null;
    throw e;
  }
}

test('een script dat het knalbericht afwacht wint 0 van 10.000 keer', () => {
  let gewonnen = 0, knal = 0;
  for (let i = 0; i < 10000; i++) {
    const v = vlucht(P.maxDoel, i % 900, 1e12);
    const m = C.hvMoment(v.t, v.hv);
    if (m.soort !== 'knal') continue;                 // automatisch op 1.000×: geen knalbericht om af te wachten
    knal++;
    // het bericht gaat weg op de eerste servertijd waarop de vlucht klaar is (strikt na t_knal + W)
    let bericht = Math.floor(m.op);
    while (!C.hvKlaar(v.t, v.hv, bericht)) bericht++;
    assert.ok(bericht > v.hv.t_start + C.tijdVan(v.t.c) + v.hv.w);
    for (const vertraging of [0, 1, 30]) {
      const uit = serverUit(v, bericht + vertraging, Math.max(101, v.t.c - 1));
      if (uit && uit.uit > 0) gewonnen++;
    }
  }
  assert.ok(knal > 9900);
  assert.equal(gewonnen, 0);
});

test('een eerlijke speler met 30 tot 400 ms vertraging houdt 97%', () => {
  const doelen = [110, 150, 200, 300, 500, 1000];
  for (const d of [30, 100, 200, 400]) {
    let inzet = 0, terug = 0, kw = 0, n = 0;
    for (let i = 0; i < 10000; i++) {
      const v = vlucht(P.maxDoel, 2 * d, 1e12);
      const x = doelen[i % doelen.length];
      // hij ziet m(t) op de klok van de server (t_start uit het antwoord) en tikt bij x; het verzoek is d ms onderweg
      const tik = v.hv.t_start + Math.ceil(C.tijdVan(x));
      const uit = serverUit(v, tik + d, x);
      const ideaal = v.t.c >= x ? x * 10 : 0;          // inzet € 10: x honderdsten × 10 cent
      assert.equal(uit.uit, ideaal, `vertraging ${d} ms, x ${x}, c ${v.t.c}`);
      inzet += 1000; terug += uit.uit; kw += (uit.uit / 1000) ** 2; n++;
    }
    const rtp = terug / inzet, se = Math.sqrt((kw / n - rtp * rtp) / n);
    assert.ok(Math.abs(rtp - 0.97) < 3 * se, `vertraging ${d}: ${rtp} ± ${se}`);
  }
});

// een eigen zaad als actief zaad van een account, zodat de test het knalpunt kent
async function zetZaad(id, wil) {
  for (let i = 0; i < 100000; i++) {
    const hex = crypto.randomBytes(32).toString('hex');
    const c = HV.start(C.stroom(hex, 'test', 1), P, 100, { doel: 200 }).c;
    if (!wil(c)) continue;
    await h.db.q("UPDATE casino_zaad SET soort = 'onthuld', onthuld = 'x', onthuld_op = ? WHERE account_id = ? AND soort = 'actief'", [new Date(h.klok), id]);
    await h.db.q(`INSERT INTO casino_zaad (account_id, server_zaad, zaad_hash, klant_zaad, nonce, soort, gemaakt_op) VALUES (?, ?, ?, 'test', 0, 'actief', ?)`,
      [id, C.versleutel(h.sleutel, hex), RNG.zaadHash(hex), new Date(h.klok)]);
    return c;
  }
  throw new Error('geen zaad gevonden');
}
const toestand = async rid => JSON.parse((await h.db.q('SELECT toestand FROM casino_ronde WHERE ronde_id = ?', [rid]))[0].toestand);
// geen getal in het antwoord is het knalpunt (of t_knal), behalve in een afgeronde ronde
function geenKnal(body, c, tKnal) {
  const tekst = JSON.stringify(body);
  for (const k of ['"c":', 't_knal', 'tKnal']) assert.ok(!tekst.includes(k), `${k} in ${tekst}`);
  (function loop(x) {
    if (x && typeof x === 'object') { for (const v of Object.values(x)) loop(v); return; }
    if (typeof x === 'number') {
      assert.notEqual(x, c); assert.notEqual(x, c / 100);
      assert.ok(Math.abs(x - tKnal) > 2, `t_knal ${tKnal} in ${tekst}`);
    }
  })(body);
}

test('routes: uitstappen tot t_knal + W, x_gezien begrensd, wacht pas na het venster, rem 4 s', async () => {
  const id = await h.account({ rang: 10 });
  await h.vraag('/api/casino/zaad', { id });

  // 1. uit op t_knal + W − 1 ms met x = c − 0,01: gewonnen
  let c = await zetZaad(id, x => x >= 241 && x <= 400);
  let r = await h.ronde(id, 'hoogvlieger', 1000, { doel: 100000, rtt: 200 });
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.json.zicht).sort(), HV.ZICHT_OPEN.concat(['t_start', 'w', 't_srv']).sort());
  let st = await toestand(r.json.ronde_id);
  const W = st.hv.w;
  assert.equal(W, 180);
  let tKnal = st.hv.t_start + C.tijdVan(c);
  geenKnal(r.json, c, tKnal);
  h.klok = Math.floor(tKnal + W - 1);
  for (const pad of [`/api/casino/ronde/${r.json.ronde_id}`, '/api/casino/open', '/api/casino/geschiedenis']) {
    const g = await h.vraag(pad, { id });
    assert.equal(g.status, 200);
    geenKnal(g.json, c, tKnal);
  }
  let u = await h.post('/api/casino/actie', id, { ronde_id: r.json.ronde_id, stap: 1, actie: 'uit', x_gezien: c - 1 });
  assert.equal(u.status, 200);
  assert.equal(u.json.status, 'klaar');
  assert.equal(u.json.uit, 10 * (c - 1));
  assert.equal(u.json.zicht.c, c);
  // tweede tik: hetzelfde antwoord, niets dubbel
  const u2 = await h.post('/api/casino/actie', id, { ronde_id: r.json.ronde_id, stap: 1, actie: 'uit', x_gezien: c - 1 });
  assert.equal(u2.status, 200);
  assert.equal(u2.json.uit, u.json.uit);

  // rem: een vlucht die al na 0,1 s klaar is (doel 1,01×); toch pas na 4 s een nieuwe vlucht, en na 1 s een ander spel
  h.klok += 10000;
  await zetZaad(id, x => x >= 101);
  const start2 = h.klok;
  const kort = await h.ronde(id, 'hoogvlieger', 1000, { doel: 101 });
  h.klok = start2 + 3999;
  const snel = await h.ronde(id, 'hoogvlieger', 1000, { doel: 200 });
  assert.equal(snel.status, 409);
  assert.equal(snel.json.code, 'te_snel');
  assert.equal(snel.json.wacht_ms, 1);
  assert.equal((await h.vraag(`/api/casino/ronde/${kort.json.ronde_id}`, { id })).json.uit, 1010);

  // 2. uit op t_knal + W + 1 ms: verloren, ook met x ≤ c
  h.klok += 10000;
  c = await zetZaad(id, x => x >= 241 && x <= 400);
  r = await h.ronde(id, 'hoogvlieger', 1000, { doel: 100000, rtt: 200 });
  st = await toestand(r.json.ronde_id);
  tKnal = st.hv.t_start + C.tijdVan(c);
  h.klok = Math.ceil(tKnal + st.hv.w + 1);
  u = await h.post('/api/casino/actie', id, { ronde_id: r.json.ronde_id, stap: 1, actie: 'uit', x_gezien: c - 1 });
  assert.equal(u.status, 200);
  assert.equal(u.json.uit, 0);

  // 3. x_gezien boven m(t_a): teruggezet naar wat de server op dat moment had
  h.klok += 10000;
  c = await zetZaad(id, x => x >= 300 && x <= 2000);
  r = await h.ronde(id, 'hoogvlieger', 1000, { doel: 100000, rtt: 0 });
  st = await toestand(r.json.ronde_id);
  h.klok = st.hv.t_start + Math.ceil(C.tijdVan(150));
  u = await h.post('/api/casino/actie', id, { ronde_id: r.json.ronde_id, stap: 1, actie: 'uit', x_gezien: 250 });
  assert.equal(u.json.zicht.x, C.xOp(h.klok - st.hv.t_start));
  assert.ok(u.json.zicht.x >= 150 && u.json.zicht.x < 152);
  assert.equal(u.json.uit, 10 * u.json.zicht.x);

  // 4. wacht antwoordt niet vóór t_knal + W, en daarna met de knal
  h.klok += 10000;
  c = await zetZaad(id, x => x >= 241 && x <= 400);
  r = await h.ronde(id, 'hoogvlieger', 1000, { doel: 100000, rtt: 100 });
  st = await toestand(r.json.ronde_id);
  tKnal = st.hv.t_start + C.tijdVan(c);
  h.klok = Math.floor(tKnal + st.hv.w);           // precies op het einde van het venster: nog niet
  let klaar = null;
  const w = h.vraag(`/api/casino/ronde/${r.json.ronde_id}/wacht?stap=0`, { id }).then(x => { klaar = x; });
  await new Promise(ok => setTimeout(ok, 700));
  assert.equal(klaar, null);
  // een tweede tab mag ook wachten; een derde niet
  const w2 = h.vraag(`/api/casino/ronde/${r.json.ronde_id}/wacht?stap=0`, { id });
  await new Promise(ok => setTimeout(ok, 50));
  const w3 = await h.vraag(`/api/casino/ronde/${r.json.ronde_id}/wacht?stap=0`, { id });
  assert.equal(w3.status, 429);
  h.klok = Math.floor(tKnal + st.hv.w) + 1;
  await w;
  assert.equal(klaar.status, 200);
  assert.equal(klaar.json.status, 'klaar');
  assert.equal(klaar.json.zicht.c, c);
  assert.equal(klaar.json.uit, 0);
  assert.equal((await w2).json.status, 'klaar');

  // 5. automatisch uitstappen op het doel mag meteen
  h.klok += 10000;
  c = await zetZaad(id, x => x >= 300);
  r = await h.ronde(id, 'hoogvlieger', 1000, { doel: 200, rtt: 100 });
  st = await toestand(r.json.ronde_id);
  h.klok = st.hv.t_start + Math.ceil(C.tijdVan(200));
  const a = await h.vraag(`/api/casino/ronde/${r.json.ronde_id}/wacht?stap=0`, { id });
  assert.equal(a.json.status, 'klaar');
  assert.equal(a.json.uit, 2000);
  assert.equal(a.json.zicht.hoe, 'doel');

  // geen nieuwe ronde in een ander spel terwijl een vlucht in de lucht is
  h.klok += 10000;
  await zetZaad(id, x => x >= 500);
  r = await h.ronde(id, 'hoogvlieger', 1000, { doel: 100000 });
  h.klok += 1500;
  const ander = await h.ronde(id, 'kraslot', 500, {});
  assert.equal(ander.status, 409);
  assert.equal(ander.json.code, 'ronde_actief');
  const ok = await h.afstem();
  assert.ok(ok.ok, JSON.stringify(ok.verschillen));
  void ulid;
});
