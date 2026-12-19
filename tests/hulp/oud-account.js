'use strict';
// Een account zoals de live versie (tak uitrol, catalogus van 183 stukken) hem achterliet, voor de tests van oude accounts
// na de uitrol van het nieuwe personage (tests/server/oud-account.test.js, tests/speel/oud-account.test.js).
//
//   OUD_CHAR                 profiel.char zoals de oude maker hem opsloeg (model v2: figuur, bouw, kapsel, een beanie)
//   await maakOud(q, id)     zet in de database (q = mysql2-verbinding of pool met .query): het oude personage (naam en
//                            achtergrond blijven die van de server), kleding in bezit en een kast vol oude stukken
//   VERVALLEN, VERHUISD, BLIJFT, OUD_AAN, OUD_TOON, OUD_KAST_LOKAAL (de kast zoals localStorage van een live apparaat hem heeft)
const C = require('../../gedeeld/persoon/catalogus');

const OUD_CHAR = { v: 2, naam: 'Oud', lijf: { figuur: 'v', bouw: 'gemiddeld', lengte: 2, leeftijd: 1, houding: 'los' }, huid: 'h09',
  gezicht: { preset: 'eigen', vorm: 'ovaal', kaak: 'smal', kin: 'rond', jukbeen: 'gewoon', ogenVorm: 'amandel', ooglid: 'dubbel',
    oogAfstand: 'gewoon', wenkbrauw: 'recht', brauwDikte: 'dun', neus: 'recht', mond: 'gewoon', lippen: 'gewoon', oren: 'gewoon',
    oogKleur: 'bruin', uitstraling: 'rustig', lip: 'l0', makeup: { oogschaduw: null, liner: null, wimpers: 'vol', blos: 'zacht' } },
  haar: { kapsel: 'knot', textuur: 'steil', kleur: 'koper', verf: null, tint: 'geen', baard: 'geen', baardKleur: 'haar',
    bakkebaarden: false, hoofdbedekking: { soort: 'beanie', kleur: 'bordeaux' } },
  kenmerken: [], achtergrond: null };

// [id, variant, plek in de oude catalogus]
const VERVALLEN = [['werkjas', 'oranje', 'jas'], ['tacvest', 'zwart', 'jas'], ['zwaluwband', 'wit', 'hoofd']];
const VERHUISD = [['grill', 'gezicht'], ['trench', 'jas']];          // bestaan nog, maar op een andere plek
const BLIJFT = [['hoodie', 'zwart', 'bovenlijf'], ['pet', 'zwart', 'hoofd']];
const eerste = id => (C.PER_ID[id] ? C.PER_ID[id].varianten[0].id : 'zwart');

const OUD_AAN = { hoofd: { id: 'zwaluwband', variant: 'wit' }, jas: { id: 'werkjas', variant: 'oranje' }, bovenlijf: { id: 'hoodie', variant: 'zwart' },
  gezicht: { id: 'grill', variant: eerste('grill') } };
const OUD_TOON = { hoofd: { id: 'pet', variant: 'zwart' }, jas: { id: 'tacvest', variant: 'zwart' }, handen: false };
const OUD_OUTFITS = [{ naam: 'Werk', aan: OUD_AAN, toon: {} }, null, { naam: 'Jas', aan: { jas: { id: 'trench', variant: eerste('trench') } }, toon: {} }];
const OUD_KAST_LOKAAL = { aan: OUD_AAN, toon: OUD_TOON };

async function maakOud(q, id) {
  const [[s]] = await q.query('SELECT stand FROM spelstand WHERE account_id = ?', [id]);
  const stand = typeof s.stand === 'string' ? JSON.parse(s.stand) : s.stand;
  const had = stand.profiel.char || {};
  stand.profiel.char = Object.assign({}, OUD_CHAR, { naam: had.naam || OUD_CHAR.naam, achtergrond: had.achtergrond || null });
  await q.query('UPDATE spelstand SET stand = ?, rev = rev + 1 WHERE account_id = ?', [JSON.stringify(stand), id]);

  const sinds = new Date(Date.now() - 3 * 864e5);
  await q.query("DELETE FROM bezit WHERE account_id = ? AND soort = 'kleding'", [id]);
  const rij = (ref, variant) => q.query(`INSERT INTO bezit (account_id, soort, ref, inleg, zwart_deel, sinds, data) VALUES (?, 'kleding', ?, 20000, 0, ?, ?)`,
    [id, ref, sinds, JSON.stringify({ variant, munt: 'bank', betaald: 20000 })]);
  for (const [ref, v] of VERVALLEN) await rij(ref, v);
  for (const [ref] of VERHUISD) await rij(ref, eerste(ref));
  for (const [ref, v] of BLIJFT) await rij(ref, v);
  await rij('hoodie', 'kleur-die-er-niet-meer-is');

  await q.query(`INSERT INTO kast (account_id, aan, toon, sinds, telt, telt_sinds, outfits, bijgewerkt_op) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE aan = VALUES(aan), toon = VALUES(toon), sinds = VALUES(sinds), telt = VALUES(telt),
    telt_sinds = VALUES(telt_sinds), outfits = VALUES(outfits), bijgewerkt_op = VALUES(bijgewerkt_op)`,
  [id, JSON.stringify(OUD_AAN), JSON.stringify(OUD_TOON), sinds, JSON.stringify(OUD_AAN), sinds, JSON.stringify(OUD_OUTFITS), sinds]);
  return stand.profiel.char;
}

module.exports = { OUD_CHAR, VERVALLEN, VERHUISD, BLIJFT, OUD_AAN, OUD_TOON, OUD_OUTFITS, OUD_KAST_LOKAAL, maakOud, eerste };
