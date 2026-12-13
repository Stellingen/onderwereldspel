'use strict';
// casino-extra: statistieken uit de dagtabel, uitdagingen (lijst, voortgang op de server, eenmalig ophalen) en elke grens
// (inzet per ronde, verlies per dag, speeltijd, pauze, voor altijd uit, 18+) met een poging er omheen, ook in een lopende
// ronde en bij automatisch spelen. Eigen app op een vrije poort tussen 5100 en 5199 met een eigen tijdelijke database.

const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const D = require('../../gedeeld/casino/casino-data');
const E = require('../../gedeeld/regels/eenheden');
const TIJD = require('../../gedeeld/tijd');
const C = require('../../server/lib/casino');
const { opzet, ulid, MIN, UUR, DAG } = require('./casino-hulp');
const { zet, dobbel, speelRonde } = require('./casino-rondes');

let h;

function poortVrij(p) {
  return new Promise(ja => {
    const s = net.createServer().once('error', () => ja(false)).once('listening', () => s.close(() => ja(true)));
    s.listen(p, '127.0.0.1');
  });
}
test.before(async () => {
  const start = 5100 + Math.floor(Math.random() * 90);
  for (let i = 0; i < 100; i++) {
    const p = 5100 + ((start - 5100 + i) % 100);
    if (await poortVrij(p)) { h = await opzet(p); zet(h); return; }
  }
  throw new Error('geen vrije poort tussen 5100 en 5199');
});
test.after(async () => { if (h) await h.weg(); });

const som = async (sql, p) => (await h.db.q(sql, p))[0];
const num = x => Number(x == null ? 0 : x);
// één ronde via de lib op tijd nu
const ronde = (acc, nu, spel, inzet, keuze, extra = {}) => h.lib.ronde(acc, Object.assign({ ronde_id: ulid(nu), spel, inzet, keuze }, extra), nu).then(x => x.ronde);
const weigert = (p, code) => assert.rejects(p, e => { assert.equal(e.code, code, e.message); return true; });
const actie = (acc, r, nu, a) => h.lib.actie(acc, Object.assign({ ronde_id: r.ronde_id, stap: r.stap + 1 }, a), nu).then(x => x.ronde);
// een blackjackhand die open blijft (twee kaarten: verdubbelen kan)
async function openHand(acc, nu, inzet) {
  for (let i = 0; i < 40; i++) {
    nu += 1100;
    const r = await ronde(acc, nu, 'blackjack', inzet, {});
    if (r.status === 'open') return { r, nu };
  }
  throw new Error('geen open hand');
}

// ---------------------------------------------------------------- statistieken
test('stats: na 500 gemengde rondes over 37 dagen gelijk aan het grootboek tot op de cent, per spel, per dag en per periode', async () => {
  const spelers = [];
  for (let i = 0; i < 4; i++) {
    const rang = [10, 14, 10, 14][i];
    const id = await h.account({ tier: ['gratis', 'vip', 'hr', 'gratis'][i], rang, bank: 5e9, zwart: 5e9 });
    spelers.push({ id, acc: await h.acc(id), rang, nu: h.klok + i * 11, d: dobbel('extra-stats-' + i) });
  }
  let gratis = 0;
  for (const s of spelers) {
    for (let n = 0; n < 125; n++) {
      if (n % 10 === 0) {
        // elke tien rondes drie dagen verder; het rad en (als je er een hebt) een gratis kraslot
        if (n) s.nu += 3 * DAG;
        await h.lib.rad(s.acc, { ronde_id: ulid(s.nu) }, s.nu);
        s.nu += 1100;
        gratis++;
        const k = await som('SELECT gratis_kras FROM casino_speler WHERE account_id = ?', [s.id]);
        if ((JSON.parse(k.gratis_kras || '[]')).length) { await ronde(s.acc, s.nu, 'kraslot', 0, { gratis: true }); s.nu += 1100; gratis++; }
      }
      s.nu = (await speelRonde(s.acc, s.rang, s.nu, s.d)).nu;
    }
  }
  assert.ok(gratis >= 52);
  h.klok = Math.max(...spelers.map(s => s.nu)) + 10000;
  const a = await h.afstem();
  assert.ok(a.ok, JSON.stringify(a.verschillen));

  const vandaag = TIJD.dag(h.klok);
  for (const s of spelers) {
    const r = await h.vraag('/api/casino/stats', { id: s.id });
    assert.equal(r.status, 200, r.tekst);
    const st = r.json;
    assert.equal(st.dag, vandaag);
    const rondes = (await h.db.q(`SELECT spel, soort, status, inzet, uit, klaar_op FROM casino_ronde WHERE account_id = ?`, [s.id]))
      .map(x => ({ spel: x.spel, soort: x.soort, status: x.status, inzet: num(x.inzet), uit: num(x.uit), dag: TIJD.dag(new Date(x.klaar_op).getTime()) }));
    assert.equal(rondes.filter(x => x.status !== 'klaar').length, 0);
    const periodes = { vandaag, 7: C.dagMin(vandaag, 6), 30: C.dagMin(vandaag, 29), alles: null };
    for (const [naam, van] of Object.entries(periodes)) {
      const binnen = rondes.filter(x => van === null || x.dag >= van);
      const gew = binnen.filter(x => x.soort === 'gewoon');
      const P = st.perioden[naam];
      assert.equal(P.totaal.ingezet, gew.reduce((t, x) => t + x.inzet, 0), `${naam} ingezet`);
      assert.equal(P.totaal.terug, gew.reduce((t, x) => t + x.uit, 0), `${naam} terug`);
      assert.equal(P.totaal.netto, P.totaal.terug - P.totaal.ingezet);
      assert.equal(P.totaal.rondes, gew.length, `${naam} rondes`);
      assert.equal(P.totaal.gratis_uit, binnen.filter(x => x.soort === 'gratis').reduce((t, x) => t + x.uit, 0), `${naam} gratis`);
      assert.equal(P.totaal.meer, gew.filter(x => x.uit > x.inzet).length);
      for (const sp of P.spellen) {
        const g = gew.filter(x => x.spel === sp.spel);
        assert.deepEqual([sp.rondes, sp.ingezet, sp.terug, sp.grootste], [g.length, g.reduce((t, x) => t + x.inzet, 0), g.reduce((t, x) => t + x.uit, 0),
          g.reduce((m, x) => Math.max(m, x.uit - x.inzet), 0)], `${naam} ${sp.spel}`);
      }
    }
    // 30 dagen is minder dan alles (de rondes beslaan 37 dagen); alles per spel staat ook los in `spellen`
    assert.ok(st.perioden['30'].totaal.rondes < st.perioden.alles.totaal.rondes);
    assert.deepEqual(st.spellen, st.perioden.alles.spellen);
    // per dag: de dagtabel van de speler, dezelfde sommen
    const perDag = new Map();
    for (const x of rondes) {
      const d = perDag.get(x.dag) || { ingezet: 0, terug: 0, rondes: 0, gratis: 0 };
      if (x.soort === 'gewoon') { d.ingezet += x.inzet; d.terug += x.uit; d.rondes++; } else d.gratis += x.uit;
      perDag.set(x.dag, d);
    }
    for (const d of st.dagen) {
      const v = perDag.get(d.dag) || { ingezet: 0, terug: 0, rondes: 0, gratis: 0 };
      assert.deepEqual([d.ingezet, d.terug, d.rondes, d.gratis_uit, d.netto], [v.ingezet, v.terug, v.rondes, v.gratis, v.terug - v.ingezet], d.dag);
    }
    assert.equal(st.dagen.reduce((t, d) => t + d.rondes, 0), st.perioden.alles.totaal.rondes);
  }
  // de twee dagtabellen tellen samen precies het grootboek van het casino, per account en kleur
  const a1 = await h.db.q(`SELECT account_id, CAST(SUM(ingezet_wit) AS CHAR) iw, CAST(SUM(ingezet_zwart) AS CHAR) iz, CAST(SUM(uit_wit) AS CHAR) uw,
    CAST(SUM(uit_zwart) AS CHAR) uz, SUM(rondes) n FROM casino_spel_dag GROUP BY account_id ORDER BY account_id`);
  const a2 = await h.db.q(`SELECT account_id, CAST(SUM(inzet_wit) AS CHAR) iw, CAST(SUM(inzet_zwart) AS CHAR) iz, CAST(SUM(uit_wit) AS CHAR) uw,
    CAST(SUM(uit_zwart) AS CHAR) uz, COUNT(*) n FROM casino_ronde WHERE soort = 'gewoon' AND status = 'klaar' GROUP BY account_id ORDER BY account_id`);
  const kort = l => l.map(x => [Number(x.account_id), x.iw, x.iz, x.uw, x.uz, Number(x.n)]);
  assert.deepEqual(kort(a1), kort(a2));
});

// ---------------------------------------------------------------- uitdagingen
test('uitdagingen: 30 in de lijst, drie per dag voor iedereen gelijk, nooit een eis op winst, inzet of tijd', () => {
  assert.equal(C.UITDAGINGEN.length, 30);
  assert.equal(new Set(C.UITDAGINGEN.map(u => u.id)).size, 30);
  for (const u of C.UITDAGINGEN) {
    assert.ok(u.doel >= 1 && u.doel <= 20, u.id);
    assert.ok(u.id.length <= 16, u.id);
    assert.ok(!/win|verlies|inzet|minstens €|hoger in|uur|minuten|achter elkaar|op rij|zonder te stoppen/i.test(u.tekst), u.tekst);
    if (u.spel) assert.ok(C.SPELLEN.includes(u.spel), u.id);
  }
  const keer = new Set();
  for (let i = 0; i < 365; i++) {
    const d = C.dagMin('2027-12-31', i);
    const l = C.kiesUitdagingen(d);
    assert.equal(l.length, 3);
    assert.equal(new Set(l.map(u => u.spel || 'mix')).size, 3, d);
    assert.deepEqual(l, C.kiesUitdagingen(d));
    keer.add(l.map(u => u.id).join());
  }
  assert.ok(keer.size > 300);
  assert.deepEqual(C.UITDAGING_BELONING, { punten: 20, kraslot: true, tekst: '20 punten en een gratis kraslot' });
});

// zoek vanaf de klok een speldag met een uitdaging die aan `past` voldoet; geeft een tijd midden op die dag
function dagMet(past) {
  for (let i = 0; i < 400; i++) {
    const t = TIJD.dagBegin(h.klok) + i * DAG + 2 * UUR;
    const u = C.kiesUitdagingen(TIJD.dag(t)).find(past);
    if (u) return { t, u };
  }
  throw new Error('geen dag gevonden');
}

test('uitdaging: voortgang telt de server uit gewone rondes, ophalen één keer, ook bij vijf tegelijk; gelijk voor iedereen', async () => {
  const { t, u } = dagMet(x => x.spel === 'kraslot' && !x.als);
  let nu = t;
  h.klok = nu;
  const id = await h.account({ rang: 10 });
  const vip = await h.account({ rang: 10, tier: 'hr' });
  const acc = await h.acc(id), accV = await h.acc(vip);
  const lijst = (await h.vraag('/api/casino/uitdagingen', { id })).json;
  assert.equal(lijst.lijst.length, 3);
  assert.equal(lijst.alle.length, 30);
  assert.ok(lijst.lijst.every(x => x.stand === 0 && !x.klaar && !x.opgehaald));
  // nog niet klaar: niets
  assert.equal((await h.post('/api/casino/uitdaging', id, { id: u.id })).json.code, 'niet_klaar');
  for (let i = 0; i < u.doel - 1; i++) { nu += 1100; await ronde(acc, nu, 'kraslot', 200, {}); }
  // een gratis kraslot telt niet mee
  await h.db.q('UPDATE casino_speler SET gratis_kras = ? WHERE account_id = ?', [JSON.stringify([500]), id]);
  nu += 1100; await ronde(acc, nu, 'kraslot', 0, { gratis: true });
  h.klok = nu;
  let st = (await h.vraag('/api/casino/speler', { id })).json.uitdagingen.find(x => x.id === u.id);
  assert.deepEqual([st.stand, st.klaar], [u.doel - 1, false]);
  nu += 1100; await ronde(acc, nu, 'kraslot', 200, {});
  h.klok = nu + 1000;
  st = (await h.vraag('/api/casino/uitdagingen', { id })).json.lijst.find(x => x.id === u.id);
  assert.deepEqual([st.stand, st.klaar, st.opgehaald], [u.doel, true, false]);

  const voor = await som('SELECT punten, gratis_kras FROM casino_speler WHERE account_id = ?', [id]);
  const saldo = await h.saldo(id);
  const r = await h.post('/api/casino/uitdaging', id, { id: u.id, dag: TIJD.dag(h.klok) });
  assert.equal(r.status, 200, r.tekst);
  const U = Math.floor(E.U(10));
  assert.deepEqual([r.json.punten, r.json.kraslot, r.json.herhaald], [20, Math.floor(U * 20 / 1000), false]);
  assert.equal(r.json.speler.punten, Number(voor.punten) + 20);
  assert.equal(r.json.speler.gratis_kras, JSON.parse(voor.gratis_kras || '[]').length + 1);
  assert.ok(r.json.uitdagingen.find(x => x.id === u.id).opgehaald);
  assert.deepEqual(await h.saldo(id), saldo, 'geld komt pas met het kraslot, als gratis ronde (wit)');
  // nog een keer: hetzelfde antwoord, niets erbij
  const r2 = await h.post('/api/casino/uitdaging', id, { id: u.id });
  assert.deepEqual([r2.status, r2.json.herhaald, r2.json.punten, r2.json.kraslot, r2.json.speler.punten, r2.json.speler.gratis_kras],
    [200, true, 20, r.json.kraslot, r.json.speler.punten, r.json.speler.gratis_kras]);
  // het kraslot van de uitdaging is een gratis ronde in het grootboek van het casino, alles wit
  nu = h.klok + 2000;
  const g = await ronde(acc, nu, 'kraslot', 0, { gratis: true });
  const rij = await som('SELECT soort, inzet, uit_zwart, uit_wit FROM casino_ronde WHERE ronde_id = ?', [g.ronde_id]);
  assert.deepEqual([rij.soort, num(rij.inzet), num(rij.uit_zwart)], ['gratis', 0, 0]);

  // High roller: zelfde dag, zelfde uitdaging, vijf keer tegelijk ophalen = één keer, en dezelfde beloning
  let nv = t;
  for (let i = 0; i < u.doel; i++) { nv += 1100; await ronde(accV, nv, 'kraslot', 200, {}); }
  h.klok = nv + 1000;
  const vijf = await Promise.all([0, 1, 2, 3, 4].map(() => h.lib.uitdaging(accV, { id: u.id }, h.klok)));
  assert.equal(vijf.filter(x => !x.herhaald).length, 1);
  assert.deepEqual([vijf[0].punten, vijf[0].kraslot], [20, r.json.kraslot]);
  assert.equal(num((await som('SELECT COUNT(*) n FROM casino_uitdaging WHERE account_id = ?', [vip])).n), 1);
  const pv = await som('SELECT punten, gratis_kras FROM casino_speler WHERE account_id = ?', [vip]);
  assert.equal(Number(pv.punten) - vijf.find(x => !x.herhaald).speler.punten, 0);

  // een andere uitdaging, eergisteren, onbekend
  const ander = C.UITDAGINGEN.find(x => !C.kiesUitdagingen(TIJD.dag(h.klok)).some(y => y.id === x.id));
  assert.equal((await h.post('/api/casino/uitdaging', id, { id: ander.id })).json.code, 'niet_vandaag');
  assert.equal((await h.post('/api/casino/uitdaging', id, { id: u.id, dag: C.dagMin(TIJD.dag(h.klok), 2) })).json.code, 'voorbij');
  assert.equal((await h.post('/api/casino/uitdaging', id, { id: 'bestaat-niet' })).status, 400);
  const a = await h.afstem();
  assert.ok(a.ok, JSON.stringify(a.verschillen));
});

test('uitdaging met een voorwaarde (gelijkspel, rood) en afwisseling: alleen wat echt gebeurde telt', async () => {
  for (const [als, spel, keuze, telt] of [['gelijk', 'baccarat', { speler: 200 }, z => z.winnaar === 'gelijk'],
    ['rood', 'roulette', { inzetten: [['zwart', 200]] }, z => D.v1.roulette.rood.includes(z.getal)]]) {
    const { t, u } = dagMet(x => x.als === als);
    const id = await h.account({ rang: 10 });
    const acc = await h.acc(id);
    let nu = t, n = 0;
    for (let i = 0; i < 120 && n < u.doel; i++) {
      nu += 1100;
      const r = await ronde(acc, nu, spel, keuze.speler === undefined ? 200 : undefined, keuze);
      if (telt(r.zicht)) n++;
      const st = (await h.lib.uitdagingen(acc, nu)).lijst.find(x => x.id === u.id);
      assert.equal(st.stand, Math.min(u.doel, n), `${u.id} na ronde ${i}`);
    }
    assert.equal(n, u.doel, u.id);
  }
  // afwisseling: elk ander spel telt één keer; gratis rondes niet
  const { t, u } = dagMet(x => x.mix === true);
  const id = await h.account({ rang: 10 });
  const acc = await h.acc(id);
  let nu = t;
  const spellen = [['kraslot', 200, {}], ['kraslot', 200, {}], ['roulette', 200, { inzetten: [['rood', 200]] }], ['baccarat', undefined, { bank: 200 }],
    ['suikerbaron', 200, {}], ['draak', 200, {}]];
  const gezien = new Set();
  await h.lib.rad(acc, { ronde_id: ulid(nu) }, nu);
  for (const [spel, inzet, keuze] of spellen) {
    nu += 1100;
    await ronde(acc, nu, spel, inzet, keuze);
    gezien.add(spel);
    const st = (await h.lib.uitdagingen(acc, nu)).lijst.find(x => x.id === u.id);
    assert.equal(st.stand, Math.min(u.doel, gezien.size), `${u.id} na ${spel}`);
  }
});

// ---------------------------------------------------------------- grenzen
test('grens inzet per ronde: geen weg eromheen met fiches, bijzetten, bonus kopen, Hold’em, verdubbelen of ruimer zetten', async () => {
  const id = await h.account({ rang: 10 });
  const acc = await h.acc(id);
  let nu = h.klok;
  const zet = await h.post('/api/casino/grenzen', id, { inzet: 500 });
  assert.equal(zet.json.grenzen.nu.inzet, 500, 'strenger werkt meteen');
  const voor = await h.saldo(id);
  await weigert(ronde(acc, nu += 1100, 'kraslot', 1000, {}), 'limiet');
  await weigert(ronde(acc, nu += 1100, 'roulette', 600, { inzetten: [['rood', 200], ['even', 200], ['laag', 200]] }), 'limiet');
  await weigert(ronde(acc, nu += 1100, 'suikerbaron', 200, { koop: true }), 'limiet');
  await weigert(ronde(acc, nu += 1100, 'blackjack', 500, { pp: 200 }), 'limiet');
  await weigert(ronde(acc, nu += 1100, 'baccarat', undefined, { bank: 500, gelijk: 200 }), 'limiet');
  await weigert(ronde(acc, nu += 1100, 'holdem', 200, {}), 'limiet');      // ante 2 + meespelen 4 = € 6 per ronde
  assert.deepEqual(await h.saldo(id), voor, 'niets afgeschreven');
  // binnen de grens gaat het gewoon
  await ronde(acc, nu += 1100, 'kraslot', 500, {});
  await ronde(acc, nu += 1100, 'roulette', 500, { inzetten: [['rood', 200], ['even', 200], ['laag', 100]] });
  // lopende hand: verdubbelen maakt de ronde € 10, dat mag niet; kaart en pas wel
  let o = await openHand(acc, nu, 500);
  nu = o.nu;
  await weigert(actie(acc, o.r, nu += 100, { actie: 'dubbel' }), 'limiet');
  const r = await actie(acc, o.r, nu += 100, { actie: 'pas' });
  assert.equal(r.status, 'klaar');
  // ruimer zetten werkt pas na 24 uur: tot dan blijft € 5 de grens
  h.klok = nu;
  const ruim = await h.post('/api/casino/grenzen', id, { inzet: 100000 });
  assert.equal(ruim.json.grenzen.nu.inzet, 500);
  assert.equal(ruim.json.grenzen.wacht.waarden.inzet, 100000);
  await weigert(ronde(acc, nu += 1100, 'kraslot', 1000, {}), 'limiet');
  await weigert(ronde(acc, nu + 23 * UUR, 'kraslot', 1000, {}), 'limiet');
  nu += DAG + MIN;
  await ronde(acc, nu, 'kraslot', 1000, {});
  // automatisch spelen: elke ronde is een eigen verzoek met dezelfde controle; strenger midden in de reeks stopt de rest
  h.klok = nu;
  let gelukt = 0, geweigerd = 0;
  for (let i = 0; i < 25; i++) {
    nu += 1000;
    if (i === 10) { h.klok = nu; await h.post('/api/casino/grenzen', id, { inzet: 200 }); }
    try { await ronde(acc, nu, 'kraslot', 500, {}); gelukt++; } catch (e) { assert.equal(e.code, 'limiet'); geweigerd++; }
  }
  assert.deepEqual([gelukt, geweigerd], [10, 15]);
});

test('grens verlies per dag: open rondes, verdubbelen en een tweede spel tellen mee; de harde grens ook; 05:00 weer open', async () => {
  const id = await h.account({ rang: 10 });
  const acc = await h.acc(id);
  let nu = TIJD.dagBegin(h.klok) + 3 * DAG + 6 * UUR;
  h.klok = nu;
  await h.post('/api/casino/grenzen', id, { verlies: 2000 });
  // spelen tot de grens: de ronde die eroverheen zou kunnen gaan wordt geweigerd, dus nooit meer dan € 20 verlies
  let geweigerd = null;
  // een treffer op 17 (35 × de inzet) zet de dag ver in de plus; dan op een nieuwe dag opnieuw, zodat de grens zeker valt
  for (let i = 0; i < 200 && !geweigerd; i++) {
    try {
      const r = await ronde(acc, nu += 1100, 'roulette', 500, { inzetten: [['nummer:17', 500]] });
      if (r.uit > 0) nu = TIJD.dagBegin(nu) + DAG + 6 * UUR;
    } catch (e) { geweigerd = e; }
  }
  assert.equal(geweigerd && geweigerd.code, 'dagverlies_vol');
  assert.equal(geweigerd.extra.eigen, true);
  const dag = async () => { const x = await som('SELECT ingezet_wit + ingezet_zwart AS i, uit_wit + uit_zwart AS u FROM casino_speler_dag WHERE account_id = ? AND dag = ?', [id, TIJD.dag(nu)]); return num(x.i) - num(x.u); };
  const verlies = await dag();
  assert.ok(verlies <= 2000 && verlies + 500 > 2000, `verlies ${verlies}`);
  // een ander spel of een kleinere inzet die er net in past: alleen als hij echt past
  const ruimte = 2000 - verlies;
  if (ruimte >= 200) await ronde(acc, nu += 1100, 'kraslot', 200, {});
  await weigert(ronde(acc, nu += 1100, 'mijnenveld', 500, { bommen: 3 }), 'dagverlies_vol');
  // een gratis kraslot kost niets: dat mag
  await h.db.q('UPDATE casino_speler SET gratis_kras = ? WHERE account_id = ?', [JSON.stringify([300]), id]);
  await ronde(acc, nu += 1100, 'kraslot', 0, { gratis: true });

  // nieuwe dag: open rondes tellen mee, verdubbelen in een lopende hand ook
  // openHand kan eerst handen spelen die meteen klaar zijn (blackjack van speler of bank); die veranderen het netto van de
  // dag en daarmee de ruimte. Dan de hand afmaken en op een nieuwe dag opnieuw, tot de dag met een open hand op nul staat.
  let a;
  for (let poging = 0; ; poging++) {
    nu = TIJD.dagBegin(nu) + DAG + MIN;
    a = await openHand(acc, nu, 1000);
    nu = a.nu;
    const x = await som('SELECT ingezet_wit + ingezet_zwart AS i, uit_wit + uit_zwart AS u FROM casino_speler_dag WHERE account_id = ? AND dag = ?', [id, TIJD.dag(nu)]);
    if (!x || num(x.i) === num(x.u)) break;
    assert.ok(poging < 8, 'geen schone dag met een open hand');
    await actie(acc, a.r, nu += 100, { actie: 'pas' });
  }
  const mv = await ronde(acc, nu += 2100, 'mijnenveld', 1000, { bommen: 3 });        // open: € 20 staat op tafel, precies de grens
  assert.equal(mv.status, 'open');
  await weigert(ronde(acc, nu += 2100, 'kraslot', 200, {}), 'dagverlies_vol');      // 20 + 2 > 20
  await weigert(actie(acc, a.r, nu += 100, { actie: 'dubbel' }), 'dagverlies_vol');  // hand naar € 20: 30 > 20
  await actie(acc, a.r, nu += 100, { actie: 'pas' });
  const mvKlaar = await actie(acc, mv, nu += 100, { actie: 'open', arg: 0 });
  if (mvKlaar.status === 'open') await actie(acc, mvKlaar, nu += 100, { actie: 'uit' });

  // de harde grens (2 × daginkomen) geldt ook zonder eigen grens
  const id2 = await h.account({ rang: 10 });
  const acc2 = await h.acc(id2);
  const lim = D.limieten(10, 'gratis');
  await h.db.q('UPDATE casino_speler SET limieten = ? WHERE account_id = ?', [JSON.stringify({ verlies: null }), id2]);
  await h.db.q('INSERT INTO casino_speler_dag (account_id, dag, ingezet_wit, rondes) VALUES (?, ?, ?, 1)', [id2, TIJD.dag(nu), lim.dagVerlies - 200]);
  const e2 = await ronde(acc2, nu += 1100, 'kraslot', 500, {}).catch(e => e);
  assert.equal(e2.code, 'dagverlies_vol');
  assert.ok(!e2.extra.eigen);
  await ronde(acc2, nu += 1100, 'kraslot', 200, {});
  // om 05:00 begint een nieuwe dag
  await ronde(acc2, TIJD.volgendeWissel(nu) + 1000, 'kraslot', 500, {});
});

test('grens speeltijd: daarna geen ronde meer, ook geen ander spel, gratis kraslot of rad, tot 05:00', async () => {
  const id = await h.account({ rang: 10 });
  const acc = await h.acc(id);
  let nu = TIJD.dagBegin(h.klok) + 8 * DAG + 6 * UUR;
  h.klok = nu;
  await h.post('/api/casino/grenzen', id, { speeltijd: 15 });
  let n = 0, e = null;
  for (; n < 60 && !e; n++) {
    nu += 30000;
    try { await ronde(acc, nu, 'kraslot', 200, {}); } catch (x) { e = x; }
  }
  assert.equal(e && e.code, 'speeltijd');
  const st = await som('SELECT speeltijd_s FROM casino_speler_dag WHERE account_id = ? AND dag = ?', [id, TIJD.dag(nu)]);
  assert.ok(num(st.speeltijd_s) >= 900 && num(st.speeltijd_s) < 900 + 31, String(st.speeltijd_s));
  await weigert(ronde(acc, nu += 1100, 'roulette', 200, { inzetten: [['rood', 200]] }), 'speeltijd');
  await h.db.q('UPDATE casino_speler SET gratis_kras = ? WHERE account_id = ?', [JSON.stringify([300]), id]);
  await weigert(ronde(acc, nu += 1100, 'kraslot', 0, { gratis: true }), 'speeltijd');
  await weigert(h.lib.rad(acc, { ronde_id: ulid(nu += 1100) }, nu), 'speeltijd');
  // even weg en terug helpt niet
  await weigert(ronde(acc, nu += 20 * MIN, 'kraslot', 200, {}), 'speeltijd');
  nu = TIJD.volgendeWissel(nu) + 1000;
  await ronde(acc, nu, 'kraslot', 200, {});
});

test('pauze: geen nieuwe ronde, geen rad, geen gratis kraslot, geen geld erbij in een lopende hand; afmaken wel; korter kan niet', async () => {
  const id = await h.account({ rang: 10 });
  const acc = await h.acc(id);
  let nu = TIJD.dagBegin(h.klok) + 12 * DAG + 6 * UUR;
  const o = await openHand(acc, nu, 500);
  nu = o.nu;
  h.klok = nu;
  const p = await h.post('/api/casino/pauze', id, { duur: '24u' });
  assert.equal(p.json.pauze_tot, nu + DAG);
  assert.equal((await h.post('/api/casino/pauze', id, { duur: '1u' })).json.pauze_tot, nu + DAG, 'korter kan niet');
  const voor = await h.saldo(id);
  await h.db.q('UPDATE casino_speler SET gratis_kras = ? WHERE account_id = ?', [JSON.stringify([300]), id]);
  await weigert(ronde(acc, nu += 1100, 'kraslot', 200, {}), 'pauze');
  await weigert(ronde(acc, nu += 1100, 'kraslot', 0, { gratis: true }), 'pauze');
  await weigert(h.lib.rad(acc, { ronde_id: ulid(nu += 1100) }, nu), 'pauze');
  // via de route, ook met een ander spel en een nieuwe rondecode na verversen
  h.klok = nu += 1100;
  assert.equal((await h.ronde(id, 'roulette', 200, { inzetten: [['rood', 200]] })).json.code, 'pauze');
  assert.equal((await h.ronde(id, 'roulette', 200, { inzetten: [['rood', 200]] })).json.code, 'pauze');
  await weigert(actie(acc, o.r, nu += 100, { actie: 'dubbel' }), 'pauze');
  assert.deepEqual(await h.saldo(id), voor);
  const klaar = await actie(acc, o.r, nu += 100, { actie: 'pas' });
  assert.equal(klaar.status, 'klaar');
  // grenzen veranderen heft de pauze niet op
  await h.post('/api/casino/grenzen', id, { speeltijd: 600 });
  await weigert(ronde(acc, p.json.pauze_tot - 1000, 'kraslot', 200, {}), 'pauze');
  await ronde(acc, p.json.pauze_tot + 1000, 'kraslot', 200, {});
});

test('voor altijd uit: nergens meer spelen of ophalen, ook niet in een lopende hand; uit_sinds en de bedenktijd in /speler', async () => {
  const id = await h.account({ rang: 10 });
  const acc = await h.acc(id);
  let nu = TIJD.dagBegin(h.klok) + 15 * DAG + 6 * UUR;
  const o = await openHand(acc, nu, 500);
  nu = o.nu;
  h.klok = nu;
  assert.equal((await h.post('/api/casino/uit', id, {})).status, 400, 'alleen met zeker: true');
  assert.equal((await h.post('/api/casino/uit', id, { zeker: true })).status, 200);
  const sp = (await h.vraag('/api/casino/speler', { id })).json;
  assert.deepEqual([sp.uit, sp.uit_sinds, sp.weer_aan_vanaf], [true, nu, nu + 7 * DAG]);
  assert.deepEqual(sp.bedenktijd, { ruimer_ms: DAG, uit_ms: 7 * DAG });
  await weigert(ronde(acc, nu += 1100, 'kraslot', 200, {}), 'uit');
  await weigert(h.lib.rad(acc, { ronde_id: ulid(nu += 1100) }, nu), 'uit');
  await weigert(actie(acc, o.r, nu += 100, { actie: 'dubbel' }), 'uit');
  await actie(acc, o.r, nu += 100, { actie: 'pas' });
  // pauze, grenzen of opnieuw bevestigen zet het niet aan; ook na 8 dagen niet (alleen via hulp)
  h.klok = nu;
  await h.post('/api/casino/pauze', id, { duur: '1u' });
  await h.post('/api/casino/bevestig', id, {});
  await h.post('/api/casino/grenzen', id, { inzet: null });
  await h.post('/api/casino/uit', id, { zeker: true });
  assert.equal((await h.vraag('/api/casino/speler', { id })).json.uit_sinds, sp.uit_sinds, 'tweede keer uit verschuift de datum niet');
  await weigert(ronde(acc, nu + 8 * DAG, 'kraslot', 200, {}), 'uit');
  // een uitdaging ophalen kan ook niet meer
  const vandaag = C.kiesUitdagingen(TIJD.dag(nu));
  await weigert(h.lib.uitdaging(acc, { id: vandaag[0].id }, nu), 'uit');
});

test('18+: elke casinoroute, ook stats en uitdagingen, 403; de lib zelf ook; vanaf de eerste dag van de maand na je geboortemaand', async () => {
  h.klok = Date.UTC(2026, 11, 20, 12, 0, 0);
  const jong = await h.account({ geboren: '2008-12-01' });
  const acc = await h.acc(jong);
  const rid = ulid(h.klok);
  const voor = await h.saldo(jong);
  for (const [m, pad, body] of [['GET', '/api/casino/stats'], ['GET', '/api/casino/uitdagingen'], ['POST', '/api/casino/uitdaging', { id: 'ks-5' }],
    ['GET', '/api/casino/speler'], ['POST', '/api/casino/ronde', { ronde_id: rid, spel: 'kraslot', inzet: 200 }],
    ['POST', '/api/casino/actie', { ronde_id: rid, stap: 1, actie: 'pas' }], ['POST', '/api/casino/rad', { ronde_id: rid }],
    ['GET', `/api/casino/ronde/${rid}`], ['GET', '/api/casino/geschiedenis'], ['POST', '/api/casino/grenzen', { inzet: 100 }]]) {
    const r = await h.vraag(pad, { id: jong, body, methode: m });
    assert.deepEqual([r.status, r.json && r.json.code], [403, 'leeftijd'], `${m} ${pad}`);
  }
  // om de route heen, rechtstreeks: ook geweigerd
  await weigert(ronde(acc, h.klok, 'kraslot', 200, {}), 'leeftijd');
  await weigert(h.lib.rad(acc, { ronde_id: ulid(h.klok) }, h.klok), 'leeftijd');
  await weigert(h.lib.stats(acc, h.klok), 'leeftijd');
  await weigert(h.lib.uitdaging(acc, { id: 'ks-5' }, h.klok), 'leeftijd');
  assert.deepEqual(await h.saldo(jong), voor);
  // 31 december 23:59 Amsterdam nog niet, 1 januari wel
  h.klok = Date.UTC(2026, 11, 31, 22, 59, 0);
  assert.equal((await h.vraag('/api/casino/speler', { id: jong })).status, 403);
  h.klok = Date.UTC(2027, 0, 1, 4, 0, 0);
  assert.equal((await h.vraag('/api/casino/stats', { id: jong })).status, 200);
});

test('stats hangen niet af van de rondes: na het opruimen van oude rondes blijven de getallen gelijk', async () => {
  const id = await h.account({ rang: 10 });
  const acc = await h.acc(id);
  let nu = Date.UTC(2027, 1, 1, 12, 0, 0);
  for (let i = 0; i < 30; i++) await ronde(acc, nu += 1100, 'kraslot', 200, {});
  h.klok = nu + 40 * DAG;
  const voor = (await h.vraag('/api/casino/stats', { id })).json;
  await h.db.q('DELETE FROM casino_ronde WHERE account_id = ?', [id]);
  const na = (await h.vraag('/api/casino/stats', { id })).json;
  assert.deepEqual(na, voor);
  assert.equal(na.perioden.alles.totaal.rondes, 30);
  assert.equal(na.perioden['30'].totaal.rondes, 0);
});
