'use strict';
// Logging (02 §8.8): één JSON-regel per gebeurtenis op stdout: {t, niv, msg, ...}.
// Nooit wachtwoorden, tokens, cookies, e-mailadressen of volledige IP-adressen. Velden met zo'n naam worden weggelaten.

const crypto = require('crypto');

const VERBODEN = /(^|_)(ww|wachtwoord|password|pass|token|cookie|geheim|secret|sleutel|email|ip)$/i;

function schoon(extra) {
  const uit = {};
  for (const [k, v] of Object.entries(extra || {})) {
    if (VERBODEN.test(k)) continue;
    if (v instanceof Error) uit[k] = { naam: v.name, bericht: v.message, code: v.code, stapel: v.stack };
    else uit[k] = v;
  }
  return uit;
}

function maakLog({ stil = false, schrijf = s => process.stdout.write(s) } = {}) {
  function regel(niv, msg, extra) {
    if (stil && niv !== 'fout') return;
    const r = Object.assign({ t: new Date().toISOString(), niv, msg }, schoon(extra));
    try { schrijf(JSON.stringify(r) + '\n'); } catch (e) { /* log mag nooit de server stoppen */ }
  }
  return {
    info: (msg, extra) => regel('info', msg, extra),
    let: (msg, extra) => regel('let', msg, extra),
    fout: (msg, extra) => regel('fout', msg, extra)
  };
}

// middleware: req-id (ook als kop X-OW-Req) en één regel per verzoek na afloop
function verzoekLog(log) {
  return function (req, res, next) {
    const begin = process.hrtime.bigint();
    req.id = crypto.randomBytes(6).toString('hex');
    res.setHeader('X-OW-Req', req.id);
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - begin) / 1e6;
      // route zonder zoekdeel (daar kan een sleutel in staan); het patroon als dat er is, anders het pad
      const patroon = req.route && typeof req.route.path === 'string' ? req.baseUrl + req.route.path : null;
      log.info('verzoek', {
        req: req.id, methode: req.method, route: patroon || String(req.originalUrl || req.url).split('?')[0],
        status: res.statusCode, ms: Math.round(ms * 10) / 10, account: req.account ? req.account.id : undefined
      });
    });
    next();
  };
}

module.exports = { maakLog, verzoekLog };
