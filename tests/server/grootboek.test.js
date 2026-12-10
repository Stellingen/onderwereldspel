'use strict';
// M1-05: grootboek en opdracht. Elke geldbeweging is één boeking; dezelfde opdracht drie keer is één boeking; gelijktijdige
// boekingen op één speler kloppen tot op de cent; het grootboek is altijd gelijk aan het tegoed; nooit onder nul; plafond
// 1e15 cent. Elke test werkt in een eigen tijdelijke database (ow_gb_...), die na afloop weg is.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { boek, SpelFout, PLAFOND } = require('../../server/lib/boek');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const rangen = require('../../gedeeld/regels/rangen');

const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, nr = 0;

async function account(tier = 0) {
  nr++;
  const naam = `gb_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier }]);
  return r.insertId;
}

// één boeking als opdracht van de speler
const zet = (id, munt, bedrag, soort = 'beheer', sleutel = ulid()) =>
  opdracht.voer(db, { accountId: id, sleutel, route: 'test/boek', verzoek: { munt, bedrag, soort } },
    async o => ({ regel: await o.boek(munt, bedrag, soort) }));

const regels = async id => db.q('SELECT id, munt, bedrag, saldo_na, soort, opdracht FROM grootboek WHERE account_id = ? ORDER BY id', [id]);
const fout = code => e => e instanceof SpelFout && e.code === code;

test.before(async () => {
  tdb = await tijdelijkeDb('gb');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 12 });
});
test.after(async () => { if (db) await db.sluit(); if (tdb) await tdb.weg(); });

test('boek: één regel met saldo erna, tegoed mee, weigert onder nul, boven het plafond en wat geen hele cent is', async () => {
  const id = await account();
  await db.tx(async c => {
    await tegoed.slot(c, id);
    const a = await boek(c, id, 'bank', 12345, 'start');
    assert.deepEqual({ munt: a.munt, bedrag: a.bedrag, saldo: a.saldo }, { munt: 'bank', bedrag: 12345, saldo: 12345 });
    const b = await boek(c, id, 'bank', 1, 'start');
    assert.equal(b.id, a.id + 1);
  });
  const t = await tegoed.lees(db, id);
  assert.equal(t.bank, 12346);
  assert.deepEqual((await regels(id)).map(r => [r.munt, Number(r.bedrag), Number(r.saldo_na), r.soort]),
    [['bank', 12345, 12345, 'start'], ['bank', 1, 12346, 'start']]);

  await assert.rejects(db.tx(c => boek(c, id, 'bank', -12347, 'borg')), fout('te_weinig'));
  for (const slecht of [1.5, 0, NaN, Infinity, '100', PLAFOND + 1, 2 ** 53]) {
    await assert.rejects(db.tx(c => boek(c, id, 'bank', slecht, 'start')), /geheel getal/, String(slecht));
  }
  await assert.rejects(db.tx(c => boek(c, id, 'fiches', 1, 'start')), /onbekende munt/);
  await assert.rejects(db.tx(c => boek(c, id, 'bank', 1, 'zomaar')), /onbekende soort/);
  assert.equal((await tegoed.lees(db, id)).bank, 12346, 'geweigerd = niets veranderd');
  assert.equal((await regels(id)).length, 2);

  // plafond 1e15 cent, exact
  const rijk = await account();
  await zet(rijk, 'zwart', PLAFOND - 5);
  await zet(rijk, 'zwart', 5);
  assert.equal((await tegoed.lees(db, rijk)).zwart, 1e15);
  await assert.rejects(zet(rijk, 'zwart', 1), fout('plafond'));
  assert.equal((await tegoed.lees(db, rijk)).zwart, 1e15);
  assert.equal(PLAFOND, 1e15);
  assert.ok(Number.isSafeInteger(PLAFOND * 2), 'twee keer het plafond telt JavaScript nog exact');
  assert.deepEqual((await tegoed.afstem(db, rijk)).verschillen, []);
});

test('xp telt in punten en zet de rang mee', async () => {
  const id = await account();
  await zet(id, 'xp', 1000, 'klus_xp');
  const t = await tegoed.lees(db, id);
  assert.equal(t.xp, 1000);
  assert.equal(t.rang, rangen.stand(1000).rang);
  assert.equal(t.rang, 3);
});

test('dezelfde opdracht drie keer insturen geeft één boeking en drie keer hetzelfde antwoord', async () => {
  const id = await account();
  const sleutel = ulid();
  const a = await zet(id, 'bank', 5000, 'start', sleutel);
  const b = await zet(id, 'bank', 5000, 'start', sleutel);
  const c = await zet(id, 'bank', 5000, 'start', sleutel);
  assert.deepEqual([a.herhaald, b.herhaald, c.herhaald], [false, true, true]);
  assert.deepEqual(b.antwoord, a.antwoord);
  assert.deepEqual(c.antwoord, a.antwoord);
  assert.equal((await regels(id)).length, 1);
  assert.equal((await tegoed.lees(db, id)).bank, 5000);
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM opdracht WHERE account_id = ?', [id]))[0].n, 1);

  // tegelijk, ook drie keer: één boeking
  const s2 = ulid();
  const drie = await Promise.all([1, 2, 3].map(() => zet(id, 'bank', 700, 'start', s2)));
  assert.equal(drie.filter(x => !x.herhaald).length, 1);
  assert.equal((await regels(id)).length, 2);
  assert.equal((await tegoed.lees(db, id)).bank, 5700);

  // zelfde sleutel, ander verzoek: 409 id_anders en niets geboekt
  await assert.rejects(zet(id, 'bank', 701, 'start', s2), fout('id_anders'));
  // zonder geldige sleutel: 400
  await assert.rejects(zet(id, 'bank', 1, 'start', 'kort'), fout('opdracht_ontbreekt'));
  for (const o of [{}, { sleutel: undefined }, { sleutel: null, herkomst: 'speler' }]) {
    await assert.rejects(opdracht.voer(db, Object.assign({ accountId: id, route: 'test/boek' }, o), x => x.boek('bank', 1, 'start')),
      fout('opdracht_ontbreekt'), JSON.stringify(o));
  }
  assert.equal((await tegoed.lees(db, id)).bank, 5700);
  assert.ok((await tegoed.afstem(db, id)).ok);
});

test('een geweigerde opdracht boekt niets en wordt niet bewaard; opnieuw proberen mag', async () => {
  const id = await account();
  const sleutel = ulid();
  const poging = (stop) => opdracht.voer(db, { accountId: id, sleutel, route: 'test/twee', verzoek: {} }, async o => {
    await o.boek('zwart', 300, 'klus');
    if (stop) throw new SpelFout(409, 'nee', 'Nee.');
    await o.boek('xp', 10, 'klus_xp');
    return { klaar: true };
  });
  await assert.rejects(poging(true), fout('nee'));
  assert.equal((await regels(id)).length, 0);
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM opdracht WHERE account_id = ?', [id]))[0].n, 0);
  assert.deepEqual((await poging(false)).antwoord, { klaar: true });
  assert.deepEqual((await poging(false)).antwoord, { klaar: true });
  assert.equal((await regels(id)).length, 2);
  const t = await tegoed.lees(db, id);
  assert.deepEqual([t.zwart, t.xp], [300, 10]);
});

test('twintig gelijktijdige boekingen op één speler: kloppend saldo, niets verloren, niets dubbel', async () => {
  const id = await account();
  await zet(id, 'bank', 100000, 'start');
  const bedragen = Array.from({ length: 20 }, (_, i) => (i % 3 === 0 ? -(1000 + i) : 2000 + i * 7));
  const uit = await Promise.all(bedragen.map(b => zet(id, 'bank', b, b < 0 ? 'borg' : 'rente')));
  assert.ok(uit.every(x => !x.herhaald));
  const verwacht = 100000 + bedragen.reduce((a, b) => a + b, 0);
  assert.equal((await tegoed.lees(db, id)).bank, verwacht);

  const r = await regels(id);
  assert.equal(r.length, 21, 'precies één regel per boeking');
  assert.equal(new Set(r.map(x => x.opdracht)).size, 21, 'elke opdracht één keer');
  // de saldi lopen zonder gat: elk saldo_na = vorige + bedrag
  let saldo = 0;
  for (const x of r) { saldo += Number(x.bedrag); assert.equal(Number(x.saldo_na), saldo); }
  assert.deepEqual((await tegoed.afstem(db, id)).verschillen, []);
});

test('gelijktijdig opnemen: nooit onder nul, precies zoveel gelukt als er was', async () => {
  const id = await account();
  await zet(id, 'zwart', 1000, 'start');
  const uit = await Promise.allSettled(Array.from({ length: 20 }, () => zet(id, 'zwart', -100, 'opkikker')));
  const goed = uit.filter(x => x.status === 'fulfilled').length;
  const nee = uit.filter(x => x.status === 'rejected');
  assert.equal(goed, 10);
  assert.equal(nee.length, 10);
  assert.ok(nee.every(x => x.reason.code === 'te_weinig'), nee.map(x => x.reason.message).join('; '));
  assert.equal((await tegoed.lees(db, id)).zwart, 0);
  assert.deepEqual((await tegoed.afstem(db, id)).verschillen, []);
  // ook de database zelf houdt het tegen
  await assert.rejects(db.q('UPDATE tegoed SET zwart = -1 WHERE account_id = ?', [id]), /CONSTRAINT|check|range/i);
});

test('afstemmen vindt elk verschil tot op de cent en telt het casino per kleur mee', async () => {
  const id = await account();
  await zet(id, 'bank', 777, 'start');
  await zet(id, 'zwart', 500, 'klus');
  assert.ok((await tegoed.afstem(db, id)).ok);

  // één cent buiten het grootboek om
  await db.q('UPDATE tegoed SET bank = bank + 1 WHERE account_id = ?', [id]);
  const a = await tegoed.afstem(db, id);
  assert.equal(a.ok, false);
  assert.deepEqual(a.verschillen.map(v => [v.accountId, v.munt, v.verschil]), [[id, 'bank', 1]]);
  await db.q('UPDATE tegoed SET bank = bank - 1 WHERE account_id = ?', [id]);

  // een casinoronde: 200 zwart in, 500 zwart uit; het casino boekt in casino_ronde, niet in het grootboek (D40)
  await db.q("INSERT INTO casino_ronde SET ?", [{ account_id: id, ronde_id: ulid(), spel: 'roulette', motor: 1, zaad_id: 1, nonce: id,
    verzoek_hash: Buffer.alloc(16), inzet: 200, inzet_zwart: 200, uit: 500, uit_zwart: 500, status: 'klaar', saldo_wit_na: 777,
    saldo_zwart_na: 800, t: new Date() }]);
  assert.equal((await tegoed.afstem(db, id)).ok, false, 'tegoed nog zonder de casinowinst');
  await db.q('UPDATE tegoed SET zwart = zwart + 300 WHERE account_id = ?', [id]);
  assert.deepEqual((await tegoed.afstem(db, id)).verschillen, []);

  // boekingen zonder tegoedrij
  const zonder = await account();
  await db.q("INSERT INTO grootboek SET ?", [{ account_id: zonder, t: new Date(), munt: 'bank', bedrag: 5, saldo_na: 5, soort: 'start', herkomst: 'server' }]);
  const b = await tegoed.afstem(db, zonder);
  assert.equal(b.ok, false);
  await db.q('DELETE FROM grootboek WHERE account_id = ?', [zonder]);
});

test('500 willekeurige opdrachten over vijf spelers: grootboek = tegoed, nooit onder nul', async () => {
  const ids = [];
  for (let i = 0; i < 5; i++) ids.push(await account(i % 3));
  let zaad = 12345;            // mulberry32: vast zaad, dus elke run dezelfde reeks
  const rnd = n => {
    zaad = (zaad + 0x6D2B79F5) | 0;
    let x = Math.imul(zaad ^ (zaad >>> 15), 1 | zaad);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) % n;
  };
  const munten = ['zwart', 'kluis', 'bank', 'xp'];
  const sleutels = [];
  for (let ronde = 0; ronde < 50; ronde++) {
    const golf = [];
    for (let k = 0; k < 10; k++) {
      const id = ids[rnd(ids.length)];
      const munt = munten[rnd(4)];
      const bedrag = rnd(3) === 0 ? -(1 + rnd(5000)) : 1 + rnd(9000);
      // af en toe een herhaling van een eerdere sleutel
      const oud = sleutels.length && rnd(8) === 0 ? sleutels[rnd(sleutels.length)] : null;
      if (oud) golf.push(zet(oud.id, oud.munt, oud.bedrag, oud.soort, oud.sleutel));
      else {
        const s = { id, munt, bedrag, soort: bedrag < 0 ? 'opkikker' : 'klus', sleutel: ulid() };
        sleutels.push(s);
        golf.push(zet(s.id, s.munt, s.bedrag, s.soort, s.sleutel));
      }
    }
    const uit = await Promise.allSettled(golf);
    for (const x of uit) if (x.status === 'rejected') assert.equal(x.reason.code, 'te_weinig', x.reason.stack);
  }
  const a = await tegoed.afstem(db);
  assert.deepEqual(a.verschillen, []);
  assert.ok(a.accounts >= 5, `afgestemd: ${a.accounts} accounts`);
  const min = await db.q('SELECT MIN(LEAST(zwart, kluis, bank, xp)) AS m FROM tegoed');
  assert.ok(Number(min[0].m) >= 0);
  // geen sleutel twee keer in het grootboek
  const dubbel = await db.q('SELECT opdracht, COUNT(*) AS n FROM grootboek WHERE account_id IN (?) GROUP BY account_id, opdracht HAVING n > 1', [ids]);
  assert.deepEqual(dubbel, []);
});

test('opdrachten ouder dan 72 uur gaan weg bij het opruimen', async () => {
  const id = await account();
  const s = ulid();
  await zet(id, 'bank', 10, 'start', s);
  await db.q('UPDATE opdracht SET t = NOW(3) - INTERVAL 73 HOUR WHERE account_id = ? AND sleutel = ?', [id, s]);
  const nieuw = ulid();
  await zet(id, 'bank', 10, 'start', nieuw);
  assert.ok(await opdracht.ruimOp(db) >= 1);
  const over = await db.q('SELECT sleutel FROM opdracht WHERE account_id = ?', [id]);
  assert.deepEqual(over.map(r => r.sleutel), [nieuw]);
});
