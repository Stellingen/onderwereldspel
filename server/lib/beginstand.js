'use strict';
// Beginstand van een nieuw account (integrator, bij M0-06 registreren en M1-05/M1-06).
//
// Een nieuw account heeft deze rijen nodig om te kunnen spelen; ze komen er in DEZELFDE transactie als het account bij:
//   tegoed     alles 0 (tegoed.zorg), daarna het startgeld via één boeking in het grootboek (soort 'start', herkomst
//              'server'), zodat tegoed en grootboek vanaf de eerste cent kloppen (tegoed.afstem)
//   bron       volle tank, volle gezondheid, geen hitte (gedeeld/bronnen.js begin, zoals bron.laad die aanmaakt)
//   justitie   leeg (geen cel, geen ziekenhuis)
//   spelstand  de lege stand van de browser (gedeeld/stand-schema.js leeg), rev 0
// Startgeld: gedeeld/regels/eenheden.js STARTGELD_CENT (FEITEN §1, D102). Geen tweede kopie van dat getal.

const E = require('../../gedeeld/regels/eenheden');
const SCHEMA = require('../../gedeeld/stand-schema');
const { boek, rijen } = require('./boek');
const tegoed = require('./tegoed');
const bron = require('./bron');

/*
 * c   een verbinding met een open transactie (dezelfde waarin het account is gemaakt)
 * Geeft { startgeld, boeking } (boeking = { id, munt, bedrag, saldo } uit boek()).
 */
async function maakBeginstand(c, accountId, nu = Date.now()) {
  await tegoed.zorg(c, accountId, nu);
  const boeking = await boek(c, accountId, 'zwart', E.STARTGELD_CENT, 'start', { herkomst: 'server', t: nu, ref: 'registreren' });
  await bron.laad(c, accountId, nu);               // maakt bron en justitie aan zoals elke latere actie ze verwacht
  const stand = SCHEMA.leeg();
  const tekst = JSON.stringify(stand);
  await rijen(c, 'INSERT INTO spelstand (account_id, versie, stand, bytes, rev, bijgewerkt_op) VALUES (?, ?, ?, ?, 0, ?)',
    [accountId, stand.v, tekst, Buffer.byteLength(tekst, 'utf8'), new Date(nu)]);
  return { startgeld: E.STARTGELD_CENT, boeking };
}

module.exports = { maakBeginstand };
