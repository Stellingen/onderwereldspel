'use strict';
// Willekeurige casinorondes voor de tests van M4-02 (geen testbestand zelf). speelRonde speelt één ronde van begin tot eind
// via lib/casino.js met willekeurige spellen, inzetten, keuzes en betaalkleur; rondesTest(nr, poort) is één deel van de
// 20.000 rondes (10 delen van 2.000: elk testbestand mag 30 s duren). Deel 1 draait in npm test als korte versie van 500
// rondes (tests/server/casino-rondes-1.test.js); de volle tien delen staan in tests/lang/ en draaien in npm run test:alles.

const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../../gedeeld/casino/casino-data');
const RNG = require('../../gedeeld/casino/rng');
const C = require('../../server/lib/casino');
const { opzet, ulid } = require('./casino-hulp');

let h = null;
const zet = x => { h = x; };

// willekeurige keuzes van de test (vast zaad: elke run dezelfde)
function dobbel(zaad) {
  const r = RNG.stroom(RNG.proefBron(zaad));
  return { int: k => r.int(k), kies: a => a[r.int(a.length)], kans: p => r.int(1000) < p * 1000 };
}
// ladderwaarden in centen tussen min en max
function ladder(min, max) { return D.LADDER.map(e => e * 100).filter(c => c >= min && c <= max); }

function keuzeVoor(spel, lim, d) {
  const L = s => ladder(lim.minInzet, lim.maxInzet[s]);
  switch (spel) {
    case 'suikerbaron': case 'visdief': return { inzet: d.kies(L(spel)), keuze: { koop: d.kans(0.05) } };
    case 'draak': return { inzet: d.kies(L(spel)), keuze: { koop: d.kies([null, null, null, null, null, null, 'fs', 'munten']) } };
    case 'hoogvlieger': return { inzet: d.kies(L(spel)), keuze: { doel: d.kies([101, 150, 200, 300, 500, 1000, 100000]), rtt: d.int(400) } };
    case 'mijnenveld': return { inzet: d.kies(L(spel)), keuze: { bommen: 1 + d.int(24) } };
    case 'kraslot': case 'videopoker': case 'holdem': return { inzet: d.kies(L(spel)), keuze: {} };
    case 'blackjack': {
      const b = L('bijzet');
      return { inzet: d.kies(L(spel)), keuze: { pp: d.kans(0.2) ? d.kies(b) : 0, t213: d.kans(0.2) ? d.kies(b) : 0 } };
    }
    case 'roulette': {
      const l = L('roulette');
      const a = d.kies(l.slice(0, Math.max(1, l.length - 2))), sleutels = ['rood', 'zwart', 'even', 'nummer:17', 'split:17-20', 'dozijn:2', 'kolom:3', 'groep:weesjes'];
      const s1 = d.kies(sleutels);
      const inzetten = [[s1, a]];
      const s2 = d.kies(sleutels);
      if (s2 !== s1 && s2 !== 'groep:weesjes' && s1 !== 'groep:weesjes' && 2 * a <= lim.maxInzet.roulette) inzetten.push([s2, a]);
      const tot = inzetten.reduce((x, f) => x + f[1] * (f[0] === 'groep:weesjes' ? 5 : 1), 0);
      if (tot > lim.maxInzet.roulette) return { inzet: a, keuze: { inzetten: [['rood', a]] } };
      return { inzet: tot, keuze: { inzetten } };
    }
    case 'baccarat': {
      const k = {};
      k[d.kies(['speler', 'bank'])] = d.kies(L('baccarat'));
      if (d.kans(0.2)) k.gelijk = d.kies(L('baccaratGelijk'));
      return { inzet: undefined, keuze: k };
    }
  }
  throw new Error(spel);
}

// één willekeurige ronde van begin tot eind via de lib, op de klok van deze speler; geeft de nieuwe klok
async function speelRonde(acc, rang, nu, d, opties = {}) {
  const spel = opties.spel || d.kies(C.SPELLEN);
  const lim = opties.lim || h.lib.limieten(acc, rang, nu);
  const k = keuzeVoor(spel, lim, d);
  const betaal = opties.betaal || d.kies(['auto', 'wit', 'zwart']);
  let r = (await h.lib.ronde(acc, { ronde_id: ulid(nu), spel, inzet: k.inzet, keuze: k.keuze, betaal }, nu)).ronde;
  let t = nu;
  while (r.status === 'open' && !opties.laatOpen) {
    t += 50;
    const z = r.zicht;
    let b;
    if (spel === 'blackjack') b = { actie: d.kies(z.kan) };
    else if (spel === 'holdem') b = { actie: d.kies(['mee', 'pas']) };
    else if (spel === 'videopoker') b = { actie: 'ruil', arg: d.int(32) };
    else if (spel === 'mijnenveld') {
      const dicht = []; for (let v = 0; v < 25; v++) if (!z.open.includes(v)) dicht.push(v);
      b = z.open.length && d.kans(0.3) ? { actie: 'uit' } : { actie: 'open', arg: d.kies(dicht) };
    } else if (spel === 'hoogvlieger') {
      t = z.t_start + d.int(9000);
      if (d.kans(0.5)) b = { actie: 'uit', x_gezien: C.xOp(t - z.t_start) };
      else { r = await h.lib.haal(acc, r.ronde_id, t + 70000); break; }
    }
    try {
      r = (await h.lib.actie(acc, Object.assign({ ronde_id: r.ronde_id, stap: r.stap + 1 }, b), t)).ronde;
    } catch (e) {
      // Hoogvlieger met x onder 1,01×, of te weinig voor verdubbelen: de ronde blijft open, gewoon verder
      if (!(e.code === 'stap' || e.code === 'te_weinig' || e.code === 'actie')) throw e;
      if (spel === 'hoogvlieger') { r = await h.lib.haal(acc, r.ronde_id, t + 70000); break; }
      if (spel === 'blackjack' && e.code === 'te_weinig') { r = (await h.lib.actie(acc, { ronde_id: r.ronde_id, stap: r.stap + 1, actie: 'pas' }, t)).ronde; }
    }
  }
  return { ronde: r, nu: t + 4001 };
}


const RONDES_STD = Number(process.env.OW_CASINO_RONDES || 2000);
const SPELERS = 24;

// rondesTest(nr, poort, {rondes}): `rondes` overschrijft het aantal (de korte versie in npm test)
function rondesTest(nr, poort, opt = {}) {
  const RONDES = Number(opt.rondes || RONDES_STD);
  test.before(async () => { h = await opzet(poort); });
  test.after(async () => { if (h) await h.weg(); });
  test(`deel ${nr} van 10: ${RONDES} willekeurige rondes over alle spellen; grootboek, kleur en dagtabel kloppen tot op de cent`, async () => {
    const spelers = [];
    for (let i = 0; i < SPELERS; i++) {
      const id = await h.account({ tier: ['gratis', 'vip', 'hr'][i % 3], rang: [6, 10, 14][i % 3], bank: 5e9, zwart: 5e9 });
      spelers.push({ acc: await h.acc(id), rang: [6, 10, 14][i % 3], nu: h.klok + i * 7, d: dobbel('rondes-' + nr + '-' + i), n: 0 });
    }
    let gedaan = 0;
    const per = {};
    await Promise.all(spelers.map(async s => {
      while (gedaan < RONDES) {
        gedaan++;
        const u = await speelRonde(s.acc, s.rang, s.nu, s.d);
        s.nu = u.nu;
        per[u.ronde.spel] = (per[u.ronde.spel] || 0) + 1;
      }
    }));
    for (const s of C.SPELLEN) assert.ok(per[s] > RONDES / 40, `te weinig rondes ${s}: ${per[s]}`);
  
    const a = await h.afstem();
    assert.ok(a.ok, JSON.stringify(a.verschillen));
    const n = await h.db.q("SELECT COUNT(*) AS n, SUM(status = 'open') AS open FROM casino_ronde");
    assert.equal(Number(n[0].n), RONDES);
    assert.equal(Number(n[0].open), 0);
    // kleur: nooit meer wit terug dan in verhouding wit ingezet; zwart is de rest
    const kleur = await h.db.q(`SELECT COUNT(*) AS n FROM casino_ronde WHERE inzet > 0 AND
      (uit_wit * inzet > uit * inzet_wit OR uit_wit + uit_zwart <> uit OR inzet_wit + inzet_zwart <> inzet
       OR (inzet_wit = 0 AND uit_wit <> 0) OR (inzet_zwart = 0 AND uit_zwart <> 0))`);
    assert.equal(Number(kleur[0].n), 0);
    // dagtabel = som van de afgeronde rondes, per account en kleur
    const dag = await h.db.q(`SELECT account_id, CAST(SUM(ingezet_wit) AS CHAR) iw, CAST(SUM(ingezet_zwart) AS CHAR) iz, CAST(SUM(uit_wit) AS CHAR) uw,
      CAST(SUM(uit_zwart) AS CHAR) uz, SUM(rondes) AS n FROM casino_speler_dag GROUP BY account_id ORDER BY account_id`);
    const ron = await h.db.q(`SELECT account_id, CAST(SUM(inzet_wit) AS CHAR) iw, CAST(SUM(inzet_zwart) AS CHAR) iz, CAST(SUM(uit_wit) AS CHAR) uw,
      CAST(SUM(uit_zwart) AS CHAR) uz, COUNT(*) AS n FROM casino_ronde WHERE soort = 'gewoon' GROUP BY account_id ORDER BY account_id`);
    assert.deepEqual(dag.map(x => [x.account_id, x.iw, x.iz, x.uw, x.uz, Number(x.n)]), ron.map(x => [x.account_id, x.iw, x.iz, x.uw, x.uz, Number(x.n)]));
    // geen gat of dubbel in de nonces per zaad
    const gat = await h.db.q('SELECT zaad_id, COUNT(*) AS n, MIN(nonce) AS lo, MAX(nonce) AS hi FROM casino_ronde GROUP BY zaad_id');
    for (const g of gat) { assert.equal(Number(g.lo), 1); assert.equal(Number(g.hi), Number(g.n)); }
  });
  
  }

module.exports = { zet, dobbel, ladder, keuzeVoor, speelRonde, rondesTest };
