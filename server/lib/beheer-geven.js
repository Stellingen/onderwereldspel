'use strict';
// Beheerder worden vanuit de omgeving (19 december, D1): OW_BEHEER="Straatnaam" (meer namen met ; ertussen).
// Zo komt er op een lege database een beheeraccount zonder dat iemand een wachtwoord in een instelling of in code zet:
//   1. de eigenaar registreert gewoon in het spel (eigen wachtwoord, 18 jaar of ouder);
//   2. daarna zet hij in Railway OW_BEHEER op zijn straatnaam (of gebruikersnaam); Railway start de server opnieuw;
//   3. bij het opstarten krijgt dat account de rol eigenaar (één regel in beheer_log);
//   4. op /beheer logt hij in met naam en wachtwoord; de eerste keer koppelt hij daar zijn authenticator-app
//      (routes/beheer.js, code 'totp_koppelen'). Daarna vraagt het paneel altijd wachtwoord en code.
// Alleen bij het opstarten en alleen voor een account dat dan al bestaat: een naam die nog vrij is, kan niemand anders
// eerst registreren en zo beheerder worden. Past de naam bij twee accounts (de straatnaam van de een is de gebruikersnaam
// van de ander), dan gebeurt er niets. De rol weghalen gaat niet via deze variabele (zie docs/revamp/livegang-stappen.md).
const S = require('../mw/sessie');
const { rijen } = require('./boek');

const ROLLEN = ['beheer', 'eigenaar'];

function lees(tekst) {
  const gezien = new Set();
  return String(tekst || '').split(/[;,]/).map(s => s.trim()).filter(s => s && s.length <= 40)
    .filter(s => { const k = s.toLowerCase(); if (gezien.has(k)) return false; gezien.add(k); return true; });
}

// 'gegeven' | 'al' | 'geen' (geen account) | 'dubbel' (twee accounts) | 'niet_actief' | 'te_jong'
async function geefEen(db, naam, nu = Date.now()) {
  return db.tx(async c => {
    const r = await rijen(c, `SELECT id, rol, status, geboren FROM accounts
      WHERE naam_klein = LOWER(?) OR LOWER(straatnaam) = LOWER(?) ORDER BY id LIMIT 3 FOR UPDATE`, [naam, naam]);
    if (!r.length) return { uit: 'geen' };
    if (r.length > 1) return { uit: 'dubbel' };
    const a = r[0];
    const id = Number(a.id);
    if (a.status !== 'actief') return { uit: 'niet_actief', id };
    if (ROLLEN.includes(a.rol)) return { uit: 'al', id };
    if (!a.geboren || !S.magVanaf(a.geboren, 18, new Date(nu))) return { uit: 'te_jong', id };
    await rijen(c, "UPDATE accounts SET rol = 'eigenaar' WHERE id = ?", [id]);
    await rijen(c, "INSERT INTO beheer_log (door, account_id, actie, reden, t) VALUES (?, ?, 'rol', ?, ?)",
      [id, id, 'OW_BEHEER: rol eigenaar bij het opstarten', new Date(nu)]);
    return { uit: 'gegeven', id };
  });
}

async function start(ctx, env, log) {
  const namen = lees(env && env.OW_BEHEER);
  if (!namen.length) return [];
  const uit = [];
  for (const naam of namen) {
    try {
      const x = await geefEen(ctx.db, naam, typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
      uit.push(Object.assign({ naam }, x));
      const f = x.uit === 'gegeven' || x.uit === 'al' ? 'info' : 'let';
      log[f]('beheerder uit de omgeving', { naam, account: x.id, uitkomst: x.uit });
    } catch (e) {
      uit.push({ naam, uit: 'fout' });
      log.fout('beheerder uit de omgeving mislukt', { naam, fout: e });
    }
  }
  return uit;
}

module.exports = { lees, geefEen, start };
