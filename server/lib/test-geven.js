'use strict';
// Een testaccount vol zetten vanuit de omgeving, alleen in de testfase: OW_TEST_GEVEN="Naam=max" (meer namen met ;).
// De naam is de straatnaam of de gebruikersnaam. Bij het opstarten krijgt dat account de hoogste rang (XP naar het begin
// van die rang), alle acht trainingen op het hoogste niveau, en zijn bank wordt aangevuld tot € 1 miljard en zijn contant
// tot € 10 miljoen. Bestaat het account nog niet, dan probeert de server het elke 5 minuten opnieuw, tot het één keer
// gelukt is. Buiten de testfase doet dit niets: zo kan er op een openbaar spel nooit geld uit een instelling komen.
const RANG = require('../../gedeeld/regels/rangen');
const VD = require('../../gedeeld/regels/vaardigheid');
const { boek, rijen, getal } = require('./boek');

const BANK_CENT = 1000000000 * 100;
const ZWART_CENT = 10000000 * 100;

function lees(tekst) {
  return String(tekst || '').split(';').map(s => s.trim()).filter(Boolean).map(s => {
    const m = /^([^=]{1,40})=max$/i.exec(s);
    return m ? { naam: m[1].trim() } : null;
  }).filter(Boolean);
}

async function geefEen(db, r, nu) {
  return db.tx(async c => {
    const acc = await rijen(c, 'SELECT id FROM accounts WHERE LOWER(straatnaam) = LOWER(?) OR naam_klein = LOWER(?) ORDER BY id LIMIT 1 FOR UPDATE', [r.naam, r.naam]);
    const a = acc[0];
    if (!a) return 'wacht';
    const id = Number(a.id);
    const t = (await rijen(c, 'SELECT xp, zwart, bank FROM tegoed WHERE account_id = ? FOR UPDATE', [id]))[0];
    if (!t) return 'wacht';
    const opt = { herkomst: 'beheer', ref: 'omgeving:OW_TEST_GEVEN', detail: { test: true }, t: nu };
    const top = RANG.RANGEN[RANG.RANGEN.length - 1].xp;
    if (getal(t.xp) < top) await boek(c, id, 'xp', top - getal(t.xp), 'beheer', opt);
    if (getal(t.bank) < BANK_CENT) await boek(c, id, 'bank', BANK_CENT - getal(t.bank), 'beheer', opt);
    if (getal(t.zwart) < ZWART_CENT) await boek(c, id, 'zwart', ZWART_CENT - getal(t.zwart), 'beheer', opt);
    for (const s of VD.VAARDIGHEDEN) {
      await rijen(c, `INSERT INTO vaardigheid (account_id, soort, sleutel, niveau, punten) VALUES (?, 'training', ?, ?, 0)
        ON DUPLICATE KEY UPDATE niveau = GREATEST(niveau, VALUES(niveau))`, [id, s, VD.TRAINING.NIVEAU_MAX]);
    }
    return 'gegeven';
  });
}

function start(ctx, env, log, testfase) {
  const regels = lees(env.OW_TEST_GEVEN);
  if (!regels.length) return null;
  if (!testfase) { log.let('OW_TEST_GEVEN genegeerd: alleen in de testfase'); return null; }
  let open = regels.slice();
  let klok = null;
  async function ronde() {
    const rest = [];
    for (const r of open) {
      try {
        const uit = await geefEen(ctx.db, r, typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
        if (uit === 'wacht') rest.push(r); else log.let('testaccount gevuld uit de omgeving', { naam: r.naam, uitkomst: uit });
      } catch (e) { rest.push(r); log.fout('testaccount vullen mislukt', { naam: r.naam, fout: e }); }
    }
    open = rest;
    if (!open.length && klok) { clearInterval(klok); klok = null; }
  }
  klok = setInterval(ronde, 5 * 60 * 1000);
  if (klok.unref) klok.unref();
  ronde();
  return { stop() { if (klok) clearInterval(klok); klok = null; } };
}

module.exports = { lees, geefEen, start, BANK_CENT, ZWART_CENT };
