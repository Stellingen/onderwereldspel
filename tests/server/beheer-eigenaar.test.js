'use strict';
// Livegang op een lege database (19 december, D1): de eigenaar registreert gewoon, wordt beheerder via OW_BEHEER (lib/
// beheer-geven.js, alleen bij het opstarten en alleen voor een account dat dan al bestaat) en koppelt bij het eerste
// inloggen op /beheer zijn authenticator-app (409 totp_koppelen, daarna {naam, ww, code, koppel}). Daarna de drie
// handelingen die de eigenaar vroeg: lidmaatschap met einddatum, geld en rang aanpassen, een account blokkeren; elk met
// een regel in beheer_log, het grootboek klopt met het tegoed. En het thema: /beheer/thema.css levert de tokens van het spel.
// Eigen server (poort 3257 en 3258), eigen database.

const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../server/db/migreer');
const TOTP = require('../../server/lib/totp');
const G = require('../../server/lib/beheer-geven');
const RANG = require('../../gedeeld/regels/rangen');
const { afstem } = require('../../server/lib/tegoed');
const { STARTGELD_CENT } = require('../../gedeeld/regels/eenheden');
const { tijdelijkeDb, dbEnv, geheimenEnv } = require('../hulp/omgeving');
const { startServer, wachtOp } = require('../hulp/server');

const ZELF = { 'Content-Type': 'application/json', 'X-OW': '1', 'Sec-Fetch-Site': 'same-origin' };
const WW = 'de baas van de gracht zelf';
const SPELER_WW = 'groene appel in de regen';
const koekje = r => r.headers.getSetCookie().map(c => c.split(';')[0]).filter(c => !/=$/.test(c)).join('; ');

test('OW_BEHEER: lees', () => {
  assert.deepEqual(G.lees(' Grote Baas ; ander,grote baas;;'), ['Grote Baas', 'ander']);
  assert.deepEqual(G.lees(''), []);
  assert.deepEqual(G.lees(undefined), []);
});

test('eigenaar via OW_BEHEER, app koppelen, geld, rang, lidmaatschap, blokkeren', async t => {
  const db = await tijdelijkeDb('beheig');
  await M.migreer(db.pool);
  const q = (sql, p) => db.pool.query(sql, p).then(r => r[0]);
  const basis = Object.assign(geheimenEnv(), dbEnv(db.naam), { OW_DEV: '1' });

  // --- eerst registreren (zonder OW_BEHEER): gewoon een speler
  const s1 = await startServer({ poort: 3257, env: basis, wachtMs: 90000 });
  const post1 = (pad, lijf) => fetch(s1.url + pad, { method: 'POST', headers: ZELF, body: JSON.stringify(lijf) });
  try {
    assert.equal((await post1('/api/registreer', { naam: 'Grote_Baas', ww: WW, maand: 3, jaar: '1980' })).status, 201);
    assert.equal((await post1('/api/registreer', { naam: 'Klein_Duimpje', ww: SPELER_WW, maand: 7, jaar: '1994' })).status, 201);
    assert.equal((await post1('/api/registreer', { naam: 'Jonge_Jan', ww: SPELER_WW, maand: 1, jaar: String(new Date().getUTCFullYear() - 17) })).status, 201);
  } finally { await s1.stop(); }
  const [baas] = await q("SELECT id, rol, straatnaam FROM accounts WHERE naam_klein = 'grote_baas'");
  const [klein] = await q("SELECT id FROM accounts WHERE naam_klein = 'klein_duimpje'");
  assert.equal(baas.rol, 'speler');

  // --- opstarten met OW_BEHEER: op straatnaam; een naam zonder account en een te jong account krijgen niets
  const env = Object.assign({}, basis, { OW_BEHEER: `${baas.straatnaam};Niemand_Hier;jonge_jan` });
  const s = await startServer({ poort: 3258, env, wachtMs: 90000 });
  t.after(async () => { await s.stop(); await db.weg(); });
  await wachtOp(() => (s.uitvoer().match(/beheerder uit de omgeving/g) || []).length >= 3, { ms: 30000 });
  assert.match(s.uitvoer(), /beheerder uit de omgeving.*"uitkomst":"gegeven"/);
  assert.match(s.uitvoer(), /"naam":"Niemand_Hier".*"uitkomst":"geen"/);
  assert.match(s.uitvoer(), /"naam":"jonge_jan".*"uitkomst":"te_jong"/);
  assert.equal((await q('SELECT rol FROM accounts WHERE id = ?', [baas.id]))[0].rol, 'eigenaar');
  assert.equal((await q("SELECT rol FROM accounts WHERE naam_klein = 'jonge_jan'"))[0].rol, 'speler');
  assert.deepEqual((await q('SELECT actie FROM beheer_log WHERE account_id = ?', [baas.id])).map(r => r.actie), ['rol']);
  // nog een keer: al eigenaar, niets nieuws in het logboek
  const lokaal = { db: { tx: fn => require('../../server/db/tx').tx(db.pool, fn) } };
  assert.equal((await G.geefEen(lokaal.db, baas.straatnaam)).uit, 'al');
  assert.equal((await G.geefEen(lokaal.db, 'Niemand_Hier')).uit, 'geen');

  const post = (pad, lijf, koppen = {}) => fetch(s.url + pad, { method: 'POST', headers: Object.assign({}, ZELF, koppen), body: JSON.stringify(lijf) });
  const get = (pad, koppen = {}) => fetch(s.url + pad, { headers: koppen });

  // --- thema: de tokens en letters van het spel
  const th = await get('/beheer/thema.css');
  assert.equal(th.status, 200);
  assert.match(th.headers.get('content-type'), /text\/css/);
  const css = await th.text();
  assert.match(css, /--deel-misdaden:/); assert.match(css, /@font-face\{font-family:"Big Shoulders Display"/);
  assert.match(await (await get('/beheer')).text(), /href="\/beheer\/thema\.css"/);

  // --- eerste keer inloggen: wachtwoord goed, nog geen app → sleutel en verzegeld bewijs, geen sessie
  assert.equal((await post('/api/beheer/inloggen', { naam: 'Grote_Baas', ww: 'fout wachtwoord hier', code: '' })).status, 401);
  const k1 = await post('/api/beheer/inloggen', { naam: 'Grote_Baas', ww: WW, code: '' });
  assert.equal(k1.status, 409);
  assert.equal(k1.headers.getSetCookie().length, 0);
  const kj = await k1.json();
  assert.equal(kj.code, 'totp_koppelen');
  assert.match(kj.adres, /^otpauth:\/\/totp\/Onderwereld%3AGrote_Baas\?secret=/);
  const geheim = TOTP.uitBase32(kj.sleutel);
  assert.equal(geheim.length, 20);
  assert.ok(!kj.koppel.includes(kj.sleutel), 'bewijs is versleuteld');
  // foute code, een geknoeid bewijs of een bewijs van een ander account: niets
  const inStap = (Date.now() / 1000) % 30;
  if (inStap > 18) await new Promise(r => setTimeout(r, (30 - inStap) * 1000 + 50));
  const N = Math.floor(Date.now() / 30000);
  assert.equal((await post('/api/beheer/inloggen', { naam: 'Grote_Baas', ww: WW, code: TOTP.codeVoorStap(geheim, N + 5), koppel: kj.koppel })).status, 401);
  const kapot = kj.koppel.slice(0, -4) + (kj.koppel.endsWith('AAAA') ? 'BBBB' : 'AAAA');
  assert.equal((await post('/api/beheer/inloggen', { naam: 'Grote_Baas', ww: WW, code: TOTP.codeVoorStap(geheim, N - 1), koppel: kapot })).status, 401);
  assert.equal((await q('SELECT totp_geheim FROM accounts WHERE id = ?', [baas.id]))[0].totp_geheim, null);
  // goed: geheim bij het account (versleuteld), sessie, regel in het logboek
  const ok = await post('/api/beheer/inloggen', { naam: 'Grote_Baas', ww: WW, code: TOTP.codeVoorStap(geheim, N - 1), koppel: kj.koppel });
  assert.equal(ok.status, 200, await ok.clone().text());
  assert.deepEqual(await ok.json(), { naam: 'Grote_Baas', rol: 'eigenaar' });
  const beheer = { Cookie: koekje(ok) };
  const opgeslagen = (await q('SELECT totp_geheim FROM accounts WHERE id = ?', [baas.id]))[0].totp_geheim;
  assert.ok(opgeslagen && !Buffer.from(opgeslagen).includes(geheim));
  assert.deepEqual((await q('SELECT actie FROM beheer_log WHERE door = ? ORDER BY id', [baas.id])).map(r => r.actie), ['rol', 'totp_koppelen', 'inloggen']);
  // daarna geen nieuwe sleutel meer, ook niet met hetzelfde bewijs
  assert.equal((await post('/api/beheer/inloggen', { naam: 'Grote_Baas', ww: WW, code: '' })).status, 401);
  assert.equal((await post('/api/beheer/inloggen', { naam: 'Grote_Baas', ww: WW, code: TOTP.codeVoorStap(geheim, N - 1), koppel: kj.koppel })).status, 401);

  const bpost = (pad, lijf) => post(pad, lijf, beheer);
  const bget = pad => get(pad, beheer);
  // gevoelig: eerst bevestigen
  assert.equal((await bpost('/api/beheer/speler/geld', { account: klein.id, munt: 'zwart', bedrag: 100, reden: 'proef' })).status, 403);
  assert.equal((await bpost('/api/beheer/bevestig', { code: TOTP.codeVoorStap(geheim, N) })).status, 200);

  // --- geld: erbij en eraf, nooit onder nul, alleen geldige velden
  const geld = (b) => bpost('/api/beheer/speler/geld', Object.assign({ account: klein.id, reden: 'testgeld voor de proef' }, b));
  const g1 = await geld({ munt: 'zwart', bedrag: 1000000 });
  assert.equal(g1.status, 200, await g1.clone().text());
  assert.deepEqual(await g1.json(), { account: klein.id, munt: 'zwart', bedrag: 1000000, saldo: STARTGELD_CENT + 1000000 });
  assert.equal((await geld({ munt: 'bank', bedrag: 50000 })).status, 200);
  assert.equal((await geld({ munt: 'bank', bedrag: -20000 })).status, 200);
  const teVeel = await geld({ munt: 'kluis', bedrag: -1 });
  assert.equal(teVeel.status, 409); assert.equal((await teVeel.json()).code, 'te_weinig');
  for (const fout of [{ munt: 'xp', bedrag: 5 }, { munt: 'zwart', bedrag: 0 }, { munt: 'zwart', bedrag: 1.5 }, { munt: 'zwart', bedrag: '100' },
    { munt: 'zwart', bedrag: 1e12 }, { munt: 'zwart', bedrag: 5, extra: 1 }]) {
    assert.equal((await geld(fout)).status, 400, JSON.stringify(fout));
  }
  assert.equal((await geld({ munt: 'zwart', bedrag: 5, reden: 'x' })).status, 400, 'reden te kort');
  assert.equal((await bpost('/api/beheer/speler/geld', { account: 999999, munt: 'zwart', bedrag: 5, reden: 'bestaat niet' })).status, 404);
  const [tg] = await q('SELECT zwart, bank FROM tegoed WHERE account_id = ?', [klein.id]);
  assert.deepEqual([Number(tg.zwart), Number(tg.bank)], [STARTGELD_CENT + 1000000, 30000]);
  const gb = await q("SELECT munt, bedrag, soort, herkomst FROM grootboek WHERE account_id = ? AND herkomst = 'beheer' ORDER BY id", [klein.id]);
  assert.deepEqual(gb.map(r => [r.munt, Number(r.bedrag), r.soort]), [['zwart', 1000000, 'beheer'], ['bank', 50000, 'beheer'], ['bank', -20000, 'beheer']]);

  // --- rang: XP naar het begin van de rang, omhoog en omlaag
  const rang = (n, extra) => bpost('/api/beheer/speler/rang', Object.assign({ account: klein.id, rang: n, reden: 'rang voor de proef' }, extra));
  const r5 = await (await rang(5)).json();
  assert.deepEqual(r5, { account: klein.id, rang: 5, naam: RANG.RANGEN[5].naam, xp: RANG.RANGEN[5].xp, veranderd: true });
  assert.deepEqual((await q('SELECT xp, rang FROM tegoed WHERE account_id = ?', [klein.id])).map(r => [Number(r.xp), r.rang]), [[RANG.RANGEN[5].xp, 5]]);
  assert.equal((await (await rang(5)).json()).veranderd, false, 'al op die rang: niets geboekt');
  const r2 = await (await rang(2)).json();
  assert.deepEqual([r2.rang, r2.xp], [2, RANG.RANGEN[2].xp]);
  for (const fout of [20, -1, 2.5, '3']) assert.equal((await rang(fout)).status, 400, String(fout));
  // de speler ziet het: opstart geeft rang en geld uit het tegoed
  const sp = await post('/api/inloggen', { naam: 'Klein_Duimpje', ww: SPELER_WW });
  assert.equal(sp.status, 200);
  const ik = await (await get('/api/spel/opstart', { Cookie: koekje(sp) })).json();
  assert.equal(ik.tegoed.rang, 2);
  assert.equal(ik.tegoed.zwart, STARTGELD_CENT + 1000000);
  // grootboek en tegoed kloppen
  assert.equal((await afstem(db.pool, klein.id)).ok, true);

  // --- lidmaatschap met einddatum (High roller), de speler is lid
  const tot = Date.now() + 10 * 864e5;
  const lt = await bpost('/api/beheer/lid/toekennen', { account: klein.id, tier: 'hr', tot: new Date(tot).toISOString(), reden: 'tester van het eerste uur' });
  assert.equal(lt.status, 200, await lt.clone().text());
  const lj = await lt.json();
  assert.equal(lj.stand.tier, 'hr');
  assert.ok(Math.abs(lj.periode.tot - tot) < 2000);
  assert.equal((await q('SELECT tier FROM accounts WHERE id = ?', [klein.id]))[0].tier, 2);

  // --- blokkeren: de speler is eruit en kan niet meer in; de eigenaar zelf blokkeren kan niet
  const blok = await (await bpost('/api/beheer/speler/ban', { account: klein.id, aan: true, reden: 'proef blokkeren' })).json();
  assert.equal(blok.status, 'verbannen');
  assert.equal((await get('/api/ik', { Cookie: koekje(sp) })).status, 401);
  assert.notEqual((await post('/api/inloggen', { naam: 'Klein_Duimpje', ww: SPELER_WW })).status, 200);
  assert.equal((await bpost('/api/beheer/speler/ban', { account: baas.id, aan: true, reden: 'mag niet' })).status, 403);
  assert.equal((await bpost('/api/beheer/speler/ban', { account: klein.id, aan: false, reden: 'proef klaar' })).status, 200);
  assert.equal((await post('/api/inloggen', { naam: 'Klein_Duimpje', ww: SPELER_WW })).status, 200);

  // --- de eigenaar mag zichzelf geld en een rang geven (om te testen)
  assert.equal((await bpost('/api/beheer/speler/geld', { account: baas.id, munt: 'zwart', bedrag: 500000, reden: 'zelf testen' })).status, 200);
  assert.equal((await bpost('/api/beheer/speler/rang', { account: baas.id, rang: 10, reden: 'zelf testen' })).status, 200);

  // --- logboek: elke handeling met reden
  const lg = (await (await bget('/api/beheer/log?account=' + klein.id)).json()).log;
  const acties = lg.map(x => x.actie);
  assert.equal(acties.filter(a => a === 'geld').length, 3);
  assert.equal(acties.filter(a => a === 'rang').length, 2, 'de tweede rang 5 schreef niets');
  for (const a of ['lid_toekennen', 'ban', 'ban_uit']) assert.ok(acties.includes(a), a);
  assert.deepEqual(lg.find(x => x.actie === 'rang' && x.detail.naar === 5).detail, { van: 0, naar: 5, xpVoor: 0, xp: RANG.RANGEN[5].xp });
  assert.ok(lg.every(x => x.reden.length >= 3 && x.door === baas.straatnaam));
  // nergens de sleutel of het wachtwoord in het log van de server
  assert.ok(!s.uitvoer().includes(kj.sleutel) && !s.uitvoer().includes(WW));
});
