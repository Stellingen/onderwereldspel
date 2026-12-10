'use strict';
// Het adres van de speler (M0-06, 02 §8.4, advies 02-techniek/03 M5).
// Nooit req.ip en nooit de eerste X-Forwarded-For: die kan de speler zelf meesturen. Wel een kop die de rand zelf zet en
// instelbaar is met IP_HEADER (in productie x-real-ip: Railway vervangt die aan de rand). Zonder IP_HEADER, of als die
// kop geen geldig adres bevat: het socketadres. IPv6 telt per /64.
// Het volle adres komt nooit in een log of in de database; alleen ipHash (HMAC met OW_GEHEIM, 16 bytes).

const net = require('net');
const crypto = require('crypto');

function kopNaam(env = process.env) {
  const k = String(env.IP_HEADER || env.OW_IP_KOP || '').trim().toLowerCase();
  return /^[a-z0-9-]{1,40}$/.test(k) ? k : null;
}

function clientIp(req, kop = kopNaam()) {
  if (req._owIp) return req._owIp;
  const v = kop ? String(req.headers[kop] || '').split(',')[0].trim() : '';
  let ip = (v && net.isIP(v) ? v : (req.socket && req.socket.remoteAddress) || '?').replace(/^::ffff:/, '');
  if (net.isIPv6(ip)) {
    // volledig uitschrijven en de eerste vier groepen houden
    const delen = ip.split('::');
    const links = delen[0] ? delen[0].split(':') : [];
    const rechts = delen.length > 1 && delen[1] ? delen[1].split(':') : [];
    const groepen = links.concat(Array(Math.max(0, 8 - links.length - rechts.length)).fill('0'), rechts);
    ip = groepen.slice(0, 4).map(g => (parseInt(g, 16) || 0).toString(16)).join(':') + '::/64';
  }
  req._owIp = ip;
  return ip;
}

// vaste hash voor remmen en sessies (16 bytes)
function ipHash(ip, geheim) {
  return crypto.createHmac('sha256', geheim).update('ip:' + ip).digest().subarray(0, 16);
}

// middleware: req.owIp en req.owIpHash
function maakIp(ctx) {
  const kop = kopNaam();
  const geheim = ctx.config.geheimen.OW_GEHEIM;
  return function (req, res, next) {
    req.owIp = clientIp(req, kop);
    req.owIpHash = ipHash(req.owIp, geheim);
    next();
  };
}

module.exports = { clientIp, ipHash, maakIp, kopNaam };
