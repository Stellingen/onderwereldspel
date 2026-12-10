'use strict';
// Remmen (M0-06, 02 §8.4, FEITEN §4).
//
// 1. maakTeller({max, ms}): vaste vensters in een Map, elke minuut opgeruimd. teller.raak(sleutel) → {ok, wacht (s)}.
//    remMiddleware(teller, sleutelFn) geeft 429 met Retry-After en de echte wachttijd.
// 2. Inlogrem in de database (tabel inlog_fouten, overleeft een herstart). Alleen mislukte pogingen tellen:
//      naam+IP 5 per 15 min · naam 30 per uur · IP 100 per dag; naam+IP gaat terug op 0 bij succes.
//    controleer() vóór het wachtwoord, fout() na een mislukte poging, goed() na een gelukte. Geen accountblokkade: alleen wachten.
//    Het IP komt er alleen als hash in (mw/ip.js).

const INLOG = {
  naamIp: { max: 5, ms: 15 * 60e3 },
  naam: { max: 30, ms: 60 * 60e3 },
  ip: { max: 100, ms: 24 * 60 * 60e3 }
};

function maakTeller({ max, ms, nu = () => Date.now() }) {
  const m = new Map();
  const klok = setInterval(() => { const t = nu(); for (const [k, v] of m) if (v.tot <= t) m.delete(k); }, 60e3);
  if (klok.unref) klok.unref();
  return {
    max, ms,
    raak(k) {
      const t = nu();
      let v = m.get(k);
      if (!v || v.tot <= t) m.set(k, v = { n: 0, tot: t + ms });
      v.n++;
      if (v.n <= max) return { ok: true, wacht: 0 };
      return { ok: false, wacht: Math.max(1, Math.ceil((v.tot - t) / 1000)) };
    },
    wis(k) { m.delete(k); },
    leeg() { m.clear(); },
    stop() { clearInterval(klok); }
  };
}

// "12 minuten", "1 minuut"
function remTijd(s) {
  const min = Math.max(1, Math.ceil(s / 60));
  return min === 1 ? '1 minuut' : `${min} minuten`;
}
const remTekst = s => `Je hebt het te vaak geprobeerd. Over ${remTijd(s)} kun je het opnieuw proberen.`;

function stuurRem(res, wacht, veld) {
  res.set('Retry-After', String(wacht));
  const tekst = remTekst(wacht);
  res.status(429).json({ fout: tekst, code: 'rem', tekst, veld: veld || null, wacht });
}

function remMiddleware(tellers, sleutelFn) {
  const lijst = Array.isArray(tellers) ? tellers : [tellers];
  return function (req, res, next) {
    let wacht = 0;
    for (const t of lijst) {
      const k = sleutelFn(req, t);
      if (k === null || k === undefined) continue;
      const r = t.raak(k);
      if (!r.ok) wacht = Math.max(wacht, r.wacht);
    }
    if (wacht) return stuurRem(res, wacht);
    next();
  };
}

// ---------------------------------------------------------------- inlogrem in de database
function inlogSleutels(soort, naamKlein, ipHash) {
  const ip = Buffer.from(ipHash).toString('hex');
  return [
    { sleutel: `${soort}ni:${naamKlein}:${ip}`.slice(0, 80), ...INLOG.naamIp, naamIp: true },
    { sleutel: `${soort}n:${naamKlein}`.slice(0, 80), ...INLOG.naam },
    { sleutel: `${soort}i:${ip}`.slice(0, 80), ...INLOG.ip }
  ];
}

// wacht in seconden als een sleutel dicht is, anders 0
async function inlogControleer(db, sleutels, nu = Date.now()) {
  const rijen = await db.q('SELECT sleutel, dicht_tot FROM inlog_fouten WHERE sleutel IN (?)', [sleutels.map(s => s.sleutel)]);
  let wacht = 0;
  for (const r of rijen) {
    if (r.dicht_tot && r.dicht_tot.getTime() > nu) wacht = Math.max(wacht, Math.ceil((r.dicht_tot.getTime() - nu) / 1000));
  }
  return wacht;
}

async function inlogFout(db, sleutels, nu = Date.now()) {
  const t = new Date(nu);
  for (const s of sleutels) {
    // nieuw venster als het oude voorbij is; dicht zodra het maximum binnen het venster gehaald is
    await db.q(
      `INSERT INTO inlog_fouten (sleutel, aantal, sinds, dicht_tot) VALUES (?, 1, ?, IF(1 >= ?, DATE_ADD(?, INTERVAL ? SECOND), NULL))
       ON DUPLICATE KEY UPDATE
         dicht_tot = IF(sinds <= DATE_SUB(VALUES(sinds), INTERVAL ? SECOND),
                        IF(1 >= ?, DATE_ADD(VALUES(sinds), INTERVAL ? SECOND), NULL),
                        IF(aantal + 1 >= ?, DATE_ADD(sinds, INTERVAL ? SECOND), dicht_tot)),
         aantal = IF(sinds <= DATE_SUB(VALUES(sinds), INTERVAL ? SECOND), 1, aantal + 1),
         sinds = IF(sinds <= DATE_SUB(VALUES(sinds), INTERVAL ? SECOND), VALUES(sinds), sinds)`,
      [s.sleutel, t, s.max, t, s.ms / 1000,
        s.ms / 1000, s.max, s.ms / 1000, s.max, s.ms / 1000,
        s.ms / 1000, s.ms / 1000]);
  }
}

async function inlogGoed(db, sleutels) {
  const weg = sleutels.filter(s => s.naamIp).map(s => s.sleutel);
  if (weg.length) await db.q('DELETE FROM inlog_fouten WHERE sleutel IN (?)', [weg]);
}

module.exports = {
  INLOG, maakTeller, remMiddleware, stuurRem, remTekst, remTijd,
  inlogSleutels, inlogControleer, inlogFout, inlogGoed
};
