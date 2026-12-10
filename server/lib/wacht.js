'use strict';
// Wachttijden op de server (M1-06, ontwerp 01 §5, 02 §6.2): elke wachttijd is een eindtijd in `wacht`
// (account, sleutel, tot). Sleutels: 'klus:<id>', 'reis', 'opkikker:koffie', ... (gedeeld/grenzen.js WACHT_SLEUTEL).
// De duur komt uit TIMERS (gedeeld/regels/tijden.js) met de lidfactor; de klok is altijd die van de server.
//
// eisKlus() is de controle vóór een klus (02 §6.2 stap 3): klus bestaat, rang, niet in cel of ziekenhuis, wachttijd
// voorbij, genoeg energie. Lib/klus (M1-07) roept hem aan binnen opdracht.voer, na bron.laad.

const T = require('../../gedeeld/regels/tijden');
const M = require('../../gedeeld/regels/misdaden');
const { wachtSleutel } = require('../../gedeeld/grenzen');
const { SpelFout, rijen } = require('./boek');
const bron = require('./bron');

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());

function eisSleutel(s) { if (!wachtSleutel(s)) throw new Error(`ongeldige wachtsleutel: ${s}`); }

// Alle wachttijden die na `nu` aflopen: { sleutel: tot (ms) }
async function lees(q, accountId, nu) {
  const r = await rijen(q, 'SELECT sleutel, tot FROM wacht WHERE account_id = ? AND tot > ?', [accountId, new Date(nu)]);
  const uit = {};
  for (const x of r) uit[x.sleutel] = ms(x.tot);
  return uit;
}

// Eindtijd van één sleutel (ms), of 0 als er geen is.
async function tot(q, accountId, sleutel) {
  eisSleutel(sleutel);
  const r = await rijen(q, 'SELECT tot FROM wacht WHERE account_id = ? AND sleutel = ?', [accountId, sleutel]);
  return r.length ? ms(r[0].tot) : 0;
}

// Eindtijd zetten (overschrijft).
async function zet(c, accountId, sleutel, totMs) {
  eisSleutel(sleutel);
  if (!Number.isFinite(totMs)) throw new Error('tot is geen tijdstip');
  await rijen(c, 'INSERT INTO wacht (account_id, sleutel, tot) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE tot = VALUES(tot)',
    [accountId, sleutel, new Date(Math.round(totMs))]);
  return Math.round(totMs);
}

/*
 * Wachttijd zetten uit een timer: duur = TIMERS[timer] voor deze tier (×L waar dat zo hoort), min `korting` (kleding cd,
 * 0..1). opt gaat door naar T.duur (bijvoorbeeld { klus } voor klusWacht). Geeft de eindtijd.
 */
async function zetTimer(c, accountId, sleutel, timer, tier, nu, opt = {}) {
  const s = T.duur(timer, tier, opt) * (1 - Math.min(1, Math.max(0, opt.korting || 0)));
  return zet(c, accountId, sleutel, nu + s * 1000);
}

// Gooit 429 'wacht' als de sleutel nog niet afgelopen is.
async function eis(q, accountId, sleutel, nu) {
  const t = await tot(q, accountId, sleutel);
  if (t > nu) throw new SpelFout(429, 'wacht', 'Dat kan nog niet. Even wachten.', { sleutel, tot: t });
}

/*
 * Mag deze speler deze klus nu starten? st = bron.laad(...) op tijdstip nu (rang en energie daarin). Gooit SpelFout:
 * 404 onbekende_klus, 403 rang_te_laag, 409 in_cel / in_ziekenhuis, 429 wacht, 409 energie. Geeft de klus.
 */
async function eisKlus(c, accountId, st, klusId, nu) {
  const k = M.klus(klusId);
  if (!k) throw new SpelFout(404, 'onbekende_klus', 'Deze klus bestaat niet.');
  if (st.rang < k.rang) throw new SpelFout(403, 'rang_te_laag', 'Deze klus is nog niet voor jou.', { rang: k.rang });
  bron.eisVrij(st, nu);
  await eis(c, accountId, 'klus:' + k.id, nu);
  if (st.energie.w + 1e-9 < k.en) {
    throw new SpelFout(409, 'energie', 'Je hebt te weinig energie.', { nodig: k.en, energie: Math.floor(st.energie.w + 1e-9) });
  }
  return k;
}

// Afgelopen wachttijden weg (voor de opruimtaak). Geeft het aantal.
async function ruimOp(q, nu = Date.now(), stuk = 5000) {
  let totaal = 0;
  for (;;) {
    const r = await rijen(q, 'DELETE FROM wacht WHERE tot < ? LIMIT ?', [new Date(nu), stuk]);
    totaal += r.affectedRows;
    if (r.affectedRows < stuk) return totaal;
  }
}

module.exports = { lees, tot, zet, zetTimer, eis, eisKlus, ruimOp };
