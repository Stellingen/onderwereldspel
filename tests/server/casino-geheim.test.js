'use strict';
// M4-02: geen enkel antwoord verraadt de uitkomst van een lopende ronde (07 §4.3, advies 07-casino/09 §3.4).
// Elk spel wordt via de routes gespeeld; na elke stap worden ook alle andere antwoorden opgevraagd en uitgelokt (GET ronde,
// open, geschiedenis, zaad, controle, speler, nog een start in hetzelfde spel (open_ronde), een verkeerde stap (stap), een
// start die te snel is (te_snel), een te hoge inzet (limiet), zaad wisselen (zaad_open), dezelfde actie nog eens).
// Elk antwoord, ook elke fout, wordt doorzocht met wat de test uit de database weet: bommen, dichte kaart van de dealer,
// reservekaarten, turn en river, knalpunt. Het zicht van een open ronde heeft alleen velden uit ZICHT_OPEN.
// Eigen app op poort 3343.

const test = require('node:test');
const assert = require('node:assert/strict');
const MOT = require('../../gedeeld/casino/motoren');
const C = require('../../server/lib/casino');
const { opzet, ulid } = require('./casino-hulp');

let h, id;
test.before(async () => { h = await opzet(3343); id = await h.account({ rang: 10 }); });
test.after(async () => { if (h) await h.weg(); });

const VERBODEN = ['bommen', 'bom', 'c', 'tafel', 'kaarten', 'schoen', 'getrokken', 'toestand', 'server_zaad', 'onthuld', 't_knal', 'tKnal',
  'dealerHand', 'dealerSpeelt', 'vast', 'hv', 'm'];
const HV_EXTRA = ['t_start', 'w', 't_srv'];
let geteld = 0;

// alle getallen in lijsten van getallen
function lijsten(x, uit = []) {
  if (Array.isArray(x)) {
    if (x.every(v => typeof v === 'number')) uit.push(x);
    else x.forEach(v => lijsten(v, uit));
  } else if (x && typeof x === 'object') Object.values(x).forEach(v => lijsten(v, uit));
  return uit;
}
// lijsten buiten elk zicht (foutvelden, kop van de ronde) plus die in het zicht van ronde rid zelf; in het zicht van een
// andere ronde staan andere kaarten en vakjes, die mogen best dezelfde nummers hebben
function lijstenVoor(body, rid) {
  const uit = [];
  (function loop(x) {
    if (Array.isArray(x)) { if (x.every(v => typeof v === 'number')) uit.push(x); else x.forEach(loop); return; }
    if (!x || typeof x !== 'object') return;
    for (const [k, v] of Object.entries(x)) {
      if (k === 'zicht' && x.ronde_id) { if (x.ronde_id === rid) lijsten(v, uit); continue; }
      loop(v);
    }
  })(body);
  return uit;
}
// getallen behalve in velden die de server uit openbare gegevens maakt (inzet, doel, venster, tijden, saldo, zaad, tellers):
// daar kan het knalpunt toevallig hetzelfde getal zijn (W is vaak 150)
const OPENBAAR = new Set(['inzet', 'doel', 'w', 't_start', 't_srv', 't', 'nonce', 'id', 'stap', 'stappen', 'getoond', 'tegoed',
  'nog_te_zien', 'zaad', 'zaad_id', 'limieten', 'vandaag', 'punten', 'rang', 'wacht_ms', 'max', 'min', 'wacht', 'grenzen',
  // tellers van de speler (GET /api/casino/speler): uitdagingen, stempels, casinokaart. Met knalpunt 2,00 gaf een teller 2 vals rood
  'stand', 'stempels', 'kaart', 'gratis_kras', 'bedenktijd']);
// rondes met een andere ronde_id (open, geschiedenis) worden overgeslagen: daar staan hun eigen vermenigvuldigers
function getallen(x, uit = [], rid = null) {
  if (Array.isArray(x)) x.forEach(v => getallen(v, uit, rid));
  else if (x && typeof x === 'object') {
    if (rid && typeof x.ronde_id === 'string' && x.ronde_id !== rid) return uit;
    for (const [k, v] of Object.entries(x)) if (!OPENBAAR.has(k)) getallen(v, uit, rid);
  }
  else if (typeof x === 'number') uit.push(x);
  return uit;
}
function zichten(x, uit = []) {
  if (x && typeof x === 'object') {
    if (x.zicht && x.ronde_id) uit.push(x);
    Object.values(x).forEach(v => zichten(v, uit));
  }
  return uit;
}

// het geheim van een open ronde uit de database
async function geheimVan(rid) {
  const r = (await h.db.q('SELECT spel, status, toestand FROM casino_ronde WHERE ronde_id = ?', [rid]))[0];
  if (r.status !== 'open') return null;
  const t = JSON.parse(r.toestand), m = t.m;
  switch (r.spel) {
    case 'mijnenveld': return { rid, spel: r.spel, kaarten: m.bommen };
    case 'blackjack': return { rid, spel: r.spel, dicht: m.dealer[1] % 52 };
    case 'videopoker': return { rid, spel: r.spel, kaarten: m.kaarten.slice(5) };
    case 'holdem': return { rid, spel: r.spel, kaarten: m.dealer.concat(m.tafel.slice(3)) };
    case 'hoogvlieger': return { rid, spel: r.spel, c: m.c, tKnal: t.hv.t_start + C.tijdVan(m.c) };
  }
  return null;
}

// één antwoord doorzoeken voor alle geheimen die nu open zijn
function controleer(antwoord, geheimen, waar) {
  geteld++;
  const body = antwoord.json;
  const tekst = antwoord.tekst + JSON.stringify(antwoord.kop);
  for (const z of zichten(body)) {
    if (z.status !== 'open') continue;
    const M = MOT.motor(z.spel, 1);
    for (const k of Object.keys(z.zicht)) assert.ok(M.ZICHT_OPEN.includes(k) || (z.spel === 'hoogvlieger' && HV_EXTRA.includes(k)), `${waar}: veld ${k}`);
    for (const k of VERBODEN) if (!(z.spel === 'mijnenveld' && k === 'm')) assert.ok(!(k in z.zicht), `${waar}: ${k} in zicht`);
    assert.equal(z.uit, null);
    assert.equal(z.x, null);
  }
  // een ronde die in dit antwoord klaar is, heeft geen geheim meer
  for (const z of zichten(body)) if (z.status === 'klaar') for (const g of geheimen) if (g && g.rid === z.ronde_id) g.dood = true;
  for (const g of geheimen) {
    if (!g || g.dood) continue;
    if (g.kaarten) {
      for (const l of lijstenVoor(body, g.rid)) for (const k of g.kaarten) assert.ok(!l.includes(k), `${waar}: ${g.spel} geheim ${k} in ${JSON.stringify(l)}`);
    }
    if (g.dicht != null) {
      for (const z of zichten(body)) if (z.ronde_id === g.rid) assert.equal(z.zicht.dealer.length, 1, waar);
    }
    if (g.c != null) {
      for (const k of ['"c":', 't_knal']) assert.ok(!tekst.includes(k), `${waar}: ${k}`);
      for (const n of getallen(body, [], g.rid)) {
        // knalpunt 1,00 (meteen geknald) is als getal 1 of 100 niet te onderscheiden van een stap of een inzet; t_knal hieronder bewaakt dat geval
        if (g.c !== 100) assert.ok(n !== g.c && n !== g.c / 100, `${waar}: knalpunt ${g.c} (getal ${n})`);
        assert.ok(Math.abs(n - g.tKnal) > 2, `${waar}: t_knal`);
      }
    }
  }
}

async function alles(geheimen, rid, spel, stap, waar) {
  const rondes = [
    h.vraag(`/api/casino/ronde/${rid}`, { id }), h.vraag('/api/casino/open', { id }), h.vraag('/api/casino/geschiedenis', { id }),
    h.vraag(`/api/casino/geschiedenis?spel=${spel}`, { id }), h.vraag('/api/casino/zaad', { id }), h.vraag(`/api/casino/controle/${rid}`, { id }),
    h.vraag('/api/casino/speler', { id })
  ];
  for (const r of await Promise.all(rondes)) controleer(r, geheimen, waar + ' lezen');
  const fouten = [
    await h.ronde(id, spel, 500, { bommen: 3, doel: 200 }),                                     // open_ronde
    await h.post('/api/casino/actie', id, { ronde_id: rid, stap: stap + 5, actie: 'kaart' }),   // stap
    await h.ronde(id, 'kraslot', 99900, {}),                                                     // limiet (of ronde_actief)
    await h.post('/api/casino/zaad', id, { klant_zaad: 'nieuwzaad' }),                           // zaad_open
    await h.post('/api/casino/actie', id, { ronde_id: rid, stap: stap + 1, actie: 'onzin' })     // actie
  ];
  const extra = [await h.ronde(id, 'kraslot', 500, {}), await h.ronde(id, 'kraslot', 500, {})];  // de tweede: te_snel
  assert.ok(extra[1].status >= 409, extra[1].tekst);
  for (const r of extra) controleer(r, geheimen, waar + ' kraslot ' + (r.json && r.json.code));
  for (const r of fouten) { assert.ok(r.status >= 400, `${waar}: ${r.status} ${r.tekst}`); controleer(r, geheimen, waar + ' fout ' + (r.json && r.json.code)); }
}

test('geen antwoord van geen enkel spel verraadt een lopende ronde, ook geen fout', async () => {
  const geheimen = [];
  const speel = async (spel, inzet, keuze, acties) => {
    h.klok += 5000;
    let r = await h.ronde(id, spel, inzet, keuze);
    assert.equal(r.status, 200, r.tekst);
    let g = await geheimVan(r.json.ronde_id);
    if (g) geheimen.push(g);
    controleer(r, geheimen, spel + ' start');
    let stap = 0;
    while (r.json.status === 'open') {
      await alles(geheimen, r.json.ronde_id, spel, stap, `${spel} stap ${stap}`);
      const b = acties(r.json.zicht, stap);
      if (!b) break;
      h.klok += 1000;                               // de technische rem: 10 acties per seconde
      r = await h.post('/api/casino/actie', id, Object.assign({ ronde_id: r.json.ronde_id, stap: stap + 1 }, b));
      assert.equal(r.status, 200, r.tekst);
      controleer(r, geheimen, `${spel} actie ${stap + 1}`);
      const nog = await h.post('/api/casino/actie', id, Object.assign({ ronde_id: r.json.ronde_id, stap: stap + 1 }, b));   // dubbele tik
      controleer(nog, geheimen, `${spel} dubbel ${stap + 1}`);
      stap++;
    }
    return r.json;
  };

  // spellen met verborgen informatie: een paar rondes, en één ronde van elk blijft open terwijl de rest speelt
  for (let i = 0; i < 4; i++) {
    await speel('mijnenveld', 500, { bommen: 1 + 7 * i }, (z, s) => (s < 3 ? { actie: 'open', arg: [12, 0, 24, 6][s] } : { actie: 'uit' }));
    await speel('blackjack', 2000, { pp: 500, t213: 500 }, z => ({ actie: z.kan.includes('kaart') && z.handen[z.actief].totaal < 15 ? 'kaart' : 'pas' }));
    await speel('videopoker', 2000, {}, () => ({ actie: 'ruil', arg: 3 }));
    await speel('holdem', 2000, {}, () => ({ actie: i % 2 ? 'pas' : 'mee' }));
    await speel('hoogvlieger', 1000, { doel: 100000, rtt: 100 }, z => { h.klok = z.t_start + 2000; return { actie: 'uit', x_gezien: 120 }; });
  }
  // vier rondes tegelijk open, met een vlucht in de lucht erbij (die blijft open tot het eind)
  const open = [];
  for (const [spel, inzet, keuze] of [['mijnenveld', 500, { bommen: 5 }], ['blackjack', 2000, {}], ['videopoker', 2000, {}], ['holdem', 2000, {}],
    ['hoogvlieger', 1000, { doel: 100000 }]]) {
    h.klok += 5000;
    const r = await h.ronde(id, spel, inzet, keuze);
    controleer(r, geheimen, spel + ' open');
    if (r.json.status !== 'open') continue;
    geheimen.push(await geheimVan(r.json.ronde_id));
    open.push(r.json);
  }
  for (const o of open) await alles(geheimen, o.ronde_id, o.spel, 0, o.spel + ' samen open');
  // eenklapsrondes: meteen klaar, geen geheim; hun antwoorden worden ook doorzocht op de open geheimen
  for (const [spel, inzet, keuze] of [['suikerbaron', 500, {}], ['visdief', 500, { koop: true }], ['draak', 500, { koop: 'munten' }], ['kraslot', 500, {}],
    ['roulette', 2000, { inzetten: [['rood', 1000], ['nummer:17', 1000]] }], ['baccarat', undefined, { bank: 2000, gelijk: 500 }]]) {
    h.klok += 1500;
    const r = await h.ronde(id, spel, inzet, keuze);
    controleer(r, geheimen, spel);
    if (r.status !== 200) assert.ok(['ronde_actief', 'te_snel', 'rem'].includes(r.json.code), r.tekst);
  }
  assert.ok(geheimen.filter(Boolean).length >= 20);
  assert.ok(geteld > 400, `${geteld} antwoorden`);
  const a = await h.afstem();
  assert.ok(a.ok, JSON.stringify(a.verschillen));
  void ulid;
});
