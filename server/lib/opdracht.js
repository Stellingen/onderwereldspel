'use strict';
// Opdracht (M1-05, ontwerp 02 §6.2): elke boekende POST loopt hierdoor.
//
//   1  BEGIN; tegoed van de speler FOR UPDATE                    het slot voor alles van dit account
//   2  opdracht (account, sleutel) bestaat?   zelfde verzoek → bewaard antwoord terug;  ander verzoek → 409 id_anders
//   3  fn(ctx): controles, regels met servergegevens, boekingen via ctx.boek()
//   4  INSERT opdracht met het antwoord (gzip); COMMIT        deadlock of lock-timeout: db/tx.js probeert tot 3 keer opnieuw
//
// Zo geeft dezelfde opdracht drie keer insturen één boeking en drie keer hetzelfde antwoord. Gelijktijdige opdrachten van
// één speler wachten op elkaar op de rij in `tegoed`; er gaat niets verloren en niets dubbel.
// Een geweigerde opdracht (SpelFout) wordt niet bewaard: niets geboekt, en opnieuw proberen mag.
// De tijd is altijd die van de server (`nu`); wat de browser over tijd meestuurt, komt hier niet in.

const crypto = require('crypto');
const zlib = require('zlib');
const { tx } = require('../db/tx');
const { boek, boekAlles, SpelFout, rijen } = require('./boek');
const tegoed = require('./tegoed');
const { G: GRENS, opdrachtSleutel } = require('../../gedeeld/grenzen');

// JSON met de sleutels op volgorde, zodat {a,b} en {b,a} hetzelfde verzoek zijn
function stabiel(x) {
  if (x === null || typeof x !== 'object') return JSON.stringify(x === undefined ? null : x);
  if (Array.isArray(x)) return '[' + x.map(stabiel).join(',') + ']';
  return '{' + Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stabiel(x[k])).join(',') + '}';
}

// 16 bytes: route plus het verzoek zonder de sleutel zelf
function verzoekHash(route, verzoek) {
  const v = Object.assign({}, verzoek || {});
  delete v.opdracht;
  return crypto.createHash('sha256').update(route + '\n' + stabiel(v)).digest().subarray(0, 16);
}

function pak(antwoord) { return zlib.gzipSync(Buffer.from(JSON.stringify(antwoord === undefined ? null : antwoord))); }
function pakUit(buf) { return buf ? JSON.parse(zlib.gunzipSync(buf).toString('utf8')) : null; }

function pool(db) { return db.pool || db; }

/*
 * Voer een opdracht uit.
 *   db      de db van de server (maakDb) of een mysql2-pool
 *   o       { accountId, sleutel (ULID; uitdrukkelijk null alleen voor een boeking van de server zelf), route, verzoek,
 *             herkomst ('speler' voor elk verzoek van de browser), nu (ms) }
 *   fn(ctx) ctx = { c, accountId, nu, sleutel, tegoed (vergrendeld), boek(munt, bedrag, soort, opt), boekAlles(regels) }
 * Geeft { antwoord, herhaald }. Gooit SpelFout bij een weigering.
 */
async function voer(db, o, fn) {
  const accountId = o.accountId;
  if (!Number.isInteger(accountId) || accountId <= 0) throw new Error('accountId ontbreekt');
  const route = String(o.route || '');
  if (!route || route.length > 32) throw new Error('route ontbreekt of is langer dan 32 tekens');
  // Alleen een uitdrukkelijke null is een boeking zonder sleutel (de server zelf); ontbreekt de sleutel (undefined, zoals
  // bij een verzoek zonder `opdracht`), dan is dat 400 en niet stilletjes een boeking die dubbel kan.
  const sleutel = o.sleutel === null ? null : o.sleutel;
  if (sleutel !== null && !opdrachtSleutel(sleutel)) throw new SpelFout(400, 'opdracht_ontbreekt', 'Dit verzoek mist een geldige sleutel.');
  if (sleutel === null && o.herkomst === 'speler') throw new SpelFout(400, 'opdracht_ontbreekt', 'Dit verzoek mist een geldige sleutel.');
  const herkomst = o.herkomst || (sleutel ? 'speler' : 'server');
  const hash = verzoekHash(route, o.verzoek);

  const nu = typeof o.nu === 'number' ? o.nu : Date.now();
  await tegoed.maakAan(pool(db), accountId, nu);

  return tx(pool(db), async c => {
    // eerste opdracht in de transactie: het slot. Pas daarna lezen, zodat de momentopname alles ziet wat vóór het slot
    // is vastgelegd (ook een opdracht met dezelfde sleutel die net klaar is).
    const t = await tegoed.slot(c, accountId, nu);

    if (sleutel) {
      const al = await rijen(c, 'SELECT route, verzoek_hash, status, antwoord FROM opdracht WHERE account_id = ? AND sleutel = ?', [accountId, sleutel]);
      if (al.length) {
        if (al[0].route !== route || !Buffer.from(al[0].verzoek_hash).equals(hash)) {
          throw new SpelFout(409, 'id_anders', 'Deze sleutel is al voor een ander verzoek gebruikt.');
        }
        return { antwoord: pakUit(al[0].antwoord), herhaald: true };
      }
    }

    const ctx = {
      c, accountId, nu, sleutel, tegoed: t,
      boek: (munt, bedrag, soort, opt = {}) => boek(c, accountId, munt, bedrag, soort,
        Object.assign({ opdracht: sleutel, herkomst, t: nu }, opt)),
      boekAlles: (regels, opt = {}) => boekAlles(c, accountId, regels, Object.assign({ opdracht: sleutel, herkomst, t: nu }, opt))
    };
    const antwoord = await fn(ctx);

    if (sleutel) {
      await rijen(c, "INSERT INTO opdracht (account_id, sleutel, route, verzoek_hash, status, antwoord, t) VALUES (?, ?, ?, ?, 'klaar', ?, ?)",
        [accountId, sleutel, route, hash, pak(antwoord), new Date(nu)]);
    }
    return { antwoord, herhaald: false };
  });
}

// Opdrachten ouder dan 72 uur weg (voor de opruimtaak), in stukken. Geeft het aantal.
async function ruimOp(db, nu = Date.now(), stuk = 5000) {
  const grens = new Date(nu - GRENS.OPDRACHT_BEWAAR_MS);
  let totaal = 0;
  for (;;) {
    const r = await rijen(db.q ? db : pool(db), 'DELETE FROM opdracht WHERE t < ? LIMIT ?', [grens, stuk]);
    totaal += r.affectedRows;
    if (r.affectedRows < stuk) return totaal;
  }
}

module.exports = { voer, ruimOp, verzoekHash, stabiel, SpelFout };
