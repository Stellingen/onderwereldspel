'use strict';
// Gedeelde stukjes voor de rekenscripts van het casino (pakket M4-01).
const path = require('path');
const WORTEL = path.join(__dirname, '..', '..');
const R = require(path.join(WORTEL, 'gedeeld', 'casino', 'rng.js'));
const DATA = require(path.join(WORTEL, 'gedeeld', 'casino', 'casino-data.js'));
const MOTOREN = require(path.join(WORTEL, 'gedeeld', 'casino', 'motoren.js'));
const POKER = require(path.join(WORTEL, 'gedeeld', 'casino', 'poker.js'));

// zaaibare stroom met dezelfde bouwstenen als op de server (int, kies, drempel, schud, schoen, u52)
const stroom = zaad => R.stroom(R.proefBron(zaad));
// een getal in [0, 1) uit de stroom, alleen voor rekenwerk buiten de motoren
const fractie = r => r.getal() / 4294967296;

// lopend gemiddelde met standaardfout
function stat() {
  return {
    n: 0, s: 0, s2: 0,
    add(x) { this.n++; this.s += x; this.s2 += x * x; },
    get m() { return this.s / this.n; },
    get v() { return Math.max(0, this.s2 / this.n - this.m ** 2); },
    get se() { return Math.sqrt(this.v / this.n); }
  };
}
const binom = (n, p) => { const o = []; let c = 1; for (let k = 0; k <= n; k++) { o.push(c * p ** k * (1 - p) ** (n - k)); c = c * (n - k) / (k + 1); } return o; };

// schaal van de runs: --snel 0,1 · gewoon 1 · --groot 10 (lanceringsrun)
function schaal(argv) {
  if (argv.includes('--groot')) return { naam: 'groot', F: 10 };
  if (argv.includes('--snel')) return { naam: 'snel', F: 0.1 };
  return { naam: 'gewoon', F: 1 };
}

module.exports = { WORTEL, R, DATA, D: DATA.v1, MOTOREN, POKER, motor: n => MOTOREN.motor(n), stroom, fractie, stat, binom, schaal };
