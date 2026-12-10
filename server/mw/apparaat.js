'use strict';
// Actief apparaat (M0-06, 02 §3.8).
// Het apparaat dat het spel als laatste opent, is actief (accounts.apparaat, CHAR(24)). Een apparaat is hier een
// spelsessie: de eerste 18 bytes van de sessie-id als base64url (24 tekens). Twee tabbladen in dezelfde browser delen de
// cookie en dus het apparaat; die regelt de schil zelf met BroadcastChannel.
//
// Afspraak met andere pakketten:
//   apparaatId(req.sessie)          → 24 tekens
//   claim(db, req)                  maakt het apparaat van dit verzoek actief (inloggen, registreren, POST /api/spel/claim)
//   vereisApparaat(ctx)             middleware voor elke schrijfroute, NA sessie(ctx): 409 {code:'ander_apparaat'} als een
//                                   ander apparaat actief is; zonder actief apparaat claimt dit verzoek het.

function apparaatId(sessie) {
  return Buffer.from(sessie.id).subarray(0, 18).toString('base64url');
}

async function claim(db, req) {
  const id = apparaatId(req.sessie);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [id, req.account.id]);
  req.account.apparaat = id;
  return id;
}

const ANDER = { fout: 'Je speelt nu op een ander apparaat verder.', code: 'ander_apparaat' };

function vereisApparaat(ctx) {
  return function (req, res, next) {
    if (!req.sessie || !req.account) return res.status(401).json({ fout: 'Je bent uitgelogd. Log opnieuw in om verder te spelen.', code: 'niet_ingelogd' });
    const id = apparaatId(req.sessie);
    if (req.account.apparaat === id) return next();
    if (req.account.apparaat) return res.status(409).json(ANDER);
    // nog geen actief apparaat: alleen claimen als niemand het tegelijk deed
    ctx.db.q('UPDATE accounts SET apparaat = ? WHERE id = ? AND apparaat IS NULL', [id, req.account.id]).then(r => {
      if (!r.affectedRows) return res.status(409).json(ANDER);
      req.account.apparaat = id;
      next();
    }, next);
  };
}

module.exports = { apparaatId, claim, vereisApparaat, ANDER };
