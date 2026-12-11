'use strict';
// Betalen: de adapterlaag (M5-06, ontwerp 02 §6.6). Eén keer gemaakt in server/app.js (`ctx.betaal = maak(ctx)`), gedeeld
// door routes/betaal.js, routes/auth.js (/herroepen, via herroep.js) en de vangnettaak.
//
// Fase uit de omgeving (OW_BETAAL), niet uit het verzoek:
//   uit     (standaard) fase 0: geen koopknop, de routes zeggen netjes dat het nog niet kan
//   nep     lokaal en in tests: lib/betaal/nep.js met /dev/betaal/<pid>. In productie start de server hier niet mee.
//   mollie  lib/betaal/mollie.js; alleen met OW_MOLLIE_SLEUTEL en een https-adres in OW_SITE_URL, anders terug naar uit
//           met een waarschuwing in het log (zonder waarden).
//
// Elke provider heeft dezelfde vorm (bedragen in centen, statussen al de onze):
//   checkout({account, bedrag_cent, omschrijving, eerste, klant, idem, meta, terugUrl}) → {pid, url, klant?}
//   haal(pid) → {pid, status (open|betaald|mislukt|verlopen|geannuleerd), bedrag_cent, valuta, meta, methode,
//                terug_cent, teruggeboekt, klant, mandaat}
//   incasso({mandaat, klant, bedrag_cent, omschrijving, idem, meta}) → {pid}
//   mandaatGeldig(klant, mandaat) · trekIn(klant, mandaat) · terug(pid, bedrag_cent, {idem}) · leesWebhook(req) → [pid]
//
//   maak(ctx, {env, provider}) → {fase, aan, provider, naam}

const { maakNep } = require('./nep');
const MOLLIE = require('./mollie');

const FASEN = ['uit', 'nep', 'mollie'];

function maak(ctx = {}, opt = {}) {
  const env = opt.env || ctx.env || process.env;
  const config = ctx.config || {};
  const log = ctx.log || { let() {}, info() {}, fout() {} };
  const uit = { fase: 'uit', aan: false, provider: null, naam: null };
  const gekozen = String(env.OW_BETAAL || 'uit').trim().toLowerCase();

  if (opt.provider) return { fase: opt.provider.naam, aan: true, provider: opt.provider, naam: opt.provider.naam };
  if (!FASEN.includes(gekozen)) {
    if (config.productie) throw new Error('OW_BETAAL moet uit, nep of mollie zijn');
    log.let('OW_BETAAL onbekend; betalen staat uit');
    return uit;
  }
  if (gekozen === 'uit') return uit;
  if (gekozen === 'nep') {
    if (config.productie) throw new Error('OW_BETAAL=nep mag niet in productie');
    const p = maakNep();
    return { fase: 'nep', aan: true, provider: p, naam: 'nep' };
  }
  const inst = MOLLIE.instellingen(env);
  const site = (config.siteUrls && config.siteUrls[0]) || String(env.OW_SITE_URL || '').split(',')[0].trim();
  if (!inst || !/^https:\/\//.test(site || '')) {
    log.let('betalen staat uit: OW_MOLLIE_SLEUTEL of een https-adres in OW_SITE_URL ontbreekt');
    return uit;
  }
  const p = MOLLIE.maakMollie({ sleutel: inst.sleutel, site, fetch: opt.fetch });
  return { fase: 'mollie', aan: true, provider: p, naam: 'mollie' };
}

// De gedeelde instantie; maakt hem als app.js dat (nog) niet deed.
function van(ctx) {
  if (!ctx.betaal) ctx.betaal = maak(ctx);
  return ctx.betaal;
}

module.exports = { maak, van, FASEN };
