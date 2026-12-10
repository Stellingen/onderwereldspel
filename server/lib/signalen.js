'use strict';
// Signalen en verdacht (M2-05, ontwerp 02 §6.3, advies 02-techniek/05 §3.4 tot §3.6).
//
// Een signaal is een regel in `signalen`, één per account en soort: een nieuw signaal van dezelfde soort telt op
// (aantal + 1, laatste getallen) en zet hem weer open. Alleen beheer ziet signalen; de speler nooit.
// Straffen in lagen:
//   0 rechtzetten   elke geweigerde opdracht (lib/opdracht.js, de routes zelf)
//   1 signaal       schrijf()
//   2 verdacht      zetVerdacht(): accounts.verdacht = 1 en tegoed.zichtbaar = 0 (van de ranglijsten); spelen gaat door.
//                   Vanzelf alleen bij `tempo` onder 0,5 × minDuur 3 keer in 24 uur (lib/bewaker.js); anders door beheer.
//   3 terugdraaien  lib/bewaker.js terugdraai(): tegenboekingen, door beheer na kijken
//   4 ban           alleen beheer (routes/beheer.js, M2-13); deze module bant nooit
// Gedrag (score, reactie, bot) handelt beheer één keer per week af (open(), afhandelen()).
//
// Afspraak met andere pakketten:
//   schrijf(q, {accountId, soort, detail, getallen, nu})   q = db van de server of een verbinding in een transactie
//   open(q, {soort, limiet})  · afhandelen(q, id, {nu}) · zetVerdacht(q, accountId, aan, {nu})

const { rijen } = require('./boek');

// Vaste soorten (02 §6.3). Een nieuwe soort komt hier bij.
const SOORTEN = Object.freeze(['invariant', 'tempo', 'score', 'reactie', 'bot', 'geldhoeveelheid',
  'betaling_terug', 'betaling_buitenland', 'verdacht_auto', 'terugdraai']);
// Gedrag: eens per week door beheer; de rest gaat meteen naar beheer.
const GEDRAG = Object.freeze(['score', 'reactie', 'bot']);

function isSoort(s) { return SOORTEN.includes(s); }

async function schrijf(q, { accountId = null, soort, detail = '', getallen = null, nu = Date.now() }) {
  if (!isSoort(soort)) throw new Error(`onbekende soort signaal: ${soort}`);
  const t = new Date(nu);
  await rijen(q, `INSERT INTO signalen (account_id, soort, detail, getallen, aantal, eerst_op, laatst_op, afgehandeld)
    VALUES (?, ?, ?, ?, 1, ?, ?, 0)
    ON DUPLICATE KEY UPDATE aantal = aantal + 1, detail = VALUES(detail), getallen = VALUES(getallen),
      laatst_op = VALUES(laatst_op), afgehandeld = 0`,
  [accountId, soort, String(detail).slice(0, 300), getallen == null ? null : JSON.stringify(getallen), t, t]);
}

function leesJson(x) {
  if (x == null) return null;
  if (Buffer.isBuffer(x)) x = x.toString('utf8');
  if (typeof x === 'object') return x;
  try { return JSON.parse(String(x)); } catch (e) { return null; }
}

// Open signalen, nieuwste eerst, met de straatnaam erbij.
async function open(q, { soort = null, accountId = null, limiet = 200 } = {}) {
  const waar = ['s.afgehandeld = 0'];
  const p = [];
  if (soort) { waar.push('s.soort = ?'); p.push(soort); }
  if (accountId) { waar.push('s.account_id = ?'); p.push(accountId); }
  p.push(Math.max(1, Math.min(1000, limiet)));
  const r = await rijen(q, `SELECT s.id, s.account_id, a.straatnaam, a.verdacht, s.soort, s.detail, s.getallen, s.aantal, s.eerst_op, s.laatst_op
    FROM signalen s LEFT JOIN accounts a ON a.id = s.account_id WHERE ${waar.join(' AND ')} ORDER BY s.laatst_op DESC LIMIT ?`, p);
  return r.map(x => ({
    id: Number(x.id), accountId: x.account_id == null ? null : Number(x.account_id), straatnaam: x.straatnaam || null,
    verdacht: !!Number(x.verdacht), soort: x.soort, gedrag: GEDRAG.includes(x.soort), detail: x.detail, getallen: leesJson(x.getallen),
    aantal: Number(x.aantal), eerst: x.eerst_op, laatst: x.laatst_op
  }));
}

async function afhandelen(q, id) {
  const r = await rijen(q, 'UPDATE signalen SET afgehandeld = 1 WHERE id = ?', [id]);
  return r.affectedRows === 1;
}

/*
 * Niveau 2. Aan: accounts.verdacht = 1 en tegoed.zichtbaar = 0. Uit: verdacht = 0 en weer zichtbaar, behalve voor een
 * account dat niet actief is (ban of verwijderd blijft onzichtbaar). Saldi, bezit en sessies blijven zoals ze zijn.
 */
async function zetVerdacht(q, accountId, aan, { nu = Date.now() } = {}) {
  if (aan) {
    await rijen(q, 'UPDATE accounts SET verdacht = 1, verdacht_op = COALESCE(verdacht_op, ?) WHERE id = ?', [new Date(nu), accountId]);
    await rijen(q, 'UPDATE tegoed SET zichtbaar = 0 WHERE account_id = ?', [accountId]);
  } else {
    await rijen(q, 'UPDATE accounts SET verdacht = 0, verdacht_op = NULL WHERE id = ?', [accountId]);
    await rijen(q, `UPDATE tegoed t JOIN accounts a ON a.id = t.account_id SET t.zichtbaar = 1
      WHERE t.account_id = ? AND a.status = 'actief'`, [accountId]);
  }
}

module.exports = { SOORTEN, GEDRAG, isSoort, schrijf, open, afhandelen, zetVerdacht };
