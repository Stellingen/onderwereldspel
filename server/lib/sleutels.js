'use strict';
// Sleutels uit de database voor de testfase (OW_TESTFASE=aan, migratie 063).
//
// Ontbreekt OW_GEHEIM, OW_SLEUTEL of OW_CASINO_SLEUTEL in de omgeving en staat de testfase aan, dan maakt de server de
// ontbrekende sleutels bij de eerste start (32 willekeurige bytes elk) en bewaart ze in server_sleutels. Twee processen die
// tegelijk starten voegen elk in met INSERT IGNORE en lezen daarna terug: wie het eerst was, wint, en beiden krijgen dezelfde.
// Waarden uit de omgeving gaan altijd voor (die komen hier niet eens langs).
//
// Nooit een waarde in een log, foutmelding of uitvoer: deze module geeft alleen hex-strings terug aan de aanroeper, die er
// een env-object mee vult voor server/config.js.
//
//   haalOfMaak(pool, namen) → { OW_GEHEIM: '<hex>', … } voor de gevraagde namen

const crypto = require('crypto');

const TOEGESTAAN = new Set(['OW_GEHEIM', 'OW_SLEUTEL', 'OW_CASINO_SLEUTEL']);

async function haalOfMaak(pool, namen) {
  const lijst = [...new Set(namen)];
  for (const n of lijst) if (!TOEGESTAAN.has(n)) throw new Error('onbekende sleutelnaam');
  if (!lijst.length) return {};
  for (const n of lijst) {
    await pool.query('INSERT IGNORE INTO server_sleutels (naam, waarde) VALUES (?, ?)', [n, crypto.randomBytes(32)]);
  }
  const [rijen] = await pool.query('SELECT naam, waarde FROM server_sleutels WHERE naam IN (?)', [lijst]);
  const uit = {};
  for (const r of rijen) {
    const buf = Buffer.isBuffer(r.waarde) ? r.waarde : Buffer.from(r.waarde);
    if (buf.length < 32) throw new Error(`sleutel ${r.naam} in de database is te kort`);
    uit[r.naam] = buf.toString('hex');
  }
  for (const n of lijst) if (!uit[n]) throw new Error(`sleutel ${n} niet teruggelezen uit de database`);
  return uit;
}

module.exports = { haalOfMaak, TOEGESTAAN };
