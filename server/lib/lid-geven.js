'use strict';
// Lidmaatschap geven vanuit de omgeving, voor de testfase: OW_LID_GEVEN="Naam=hr:365;Ander=vip:30".
// De naam is de straatnaam of de gebruikersnaam (hoofdletters maken niet uit). Elke regel wordt één keer uitgevoerd
// (herkenbaar aan de reden in lid_periode). Bestaat het account nog niet, dan probeert de server het elke 5 minuten opnieuw.
const lid = require('./lid');
const { rijen } = require('./boek');

function lees(tekst) {
  return String(tekst || '').split(';').map(s => s.trim()).filter(Boolean).map(s => {
    const m = /^([^=]{1,40})=(vip|hr):(\d{1,4})$/i.exec(s);
    return m ? { naam: m[1].trim(), tier: m[2].toLowerCase(), dagen: Number(m[3]), reden: 'OW_LID_GEVEN ' + s.toLowerCase() } : null;
  }).filter(Boolean);
}

async function geefEen(db, r, nu) {
  return db.tx(async c => {
    const acc = await rijen(c, 'SELECT id FROM accounts WHERE LOWER(straatnaam) = LOWER(?) OR naam_klein = LOWER(?) ORDER BY id LIMIT 1 FOR UPDATE', [r.naam, r.naam]);
    const a = acc[0];
    if (!a) return 'wacht';
    const al = await rijen(c, 'SELECT id FROM lid_periode WHERE account_id = ? AND bron = ? AND reden = ? LIMIT 1', [a.id, 'beheer', r.reden]);
    if (al[0]) return 'al';
    await lid.toekennen(c, { accountId: Number(a.id), tier: r.tier, dagen: r.dagen, bron: 'beheer', reden: r.reden, nu });
    return 'gegeven';
  });
}

function start(ctx, env, log) {
  const regels = lees(env.OW_LID_GEVEN);
  if (!regels.length) return null;
  let open = regels.slice();
  async function ronde() {
    const rest = [];
    for (const r of open) {
      try {
        const uit = await geefEen(ctx.db, r, typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
        if (uit === 'wacht') rest.push(r); else log.let('lidmaatschap uit de omgeving', { naam: r.naam, tier: r.tier, dagen: r.dagen, uitkomst: uit });
      } catch (e) { rest.push(r); log.fout('lidmaatschap uit de omgeving mislukt', { naam: r.naam, fout: e }); }
    }
    open = rest;
    if (!open.length && klok) { clearInterval(klok); klok = null; }
  }
  let klok = setInterval(ronde, 5 * 60 * 1000);
  if (klok.unref) klok.unref();
  ronde();
  return { stop() { if (klok) clearInterval(klok); klok = null; } };
}

module.exports = { lees, geefEen, start };
