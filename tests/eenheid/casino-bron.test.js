'use strict';
/*
 * tests/eenheid/casino-bron.test.js (pakket M4-01)
 * Doorzoekt de bron van gedeeld/casino/ (ontwerp 07 §4.1 en "Hoe we testen" punt 2, advies 07-casino/09 §3.1):
 * - geen Math.random, Date, performance, Math.exp/log/pow/sqrt/sin/…, `**`, `.sort(`, parseFloat, timers of DOM;
 * - geen kommagetallen in de code (alleen hele getallen bepalen de uitkomst);
 * - elke motor heeft de vaste vorm en elke versie uit motoren.js bestaat als bestand;
 * - alle gewichten, kansen en uitbetalingen in casino-data.js zijn hele getallen; slots betalen in hele honderdsten,
 *   dus voor elke inzet uit de ladder is elke uitbetaling een heel aantal centen.
 * Draaien: node --test tests/eenheid/casino-bron.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const MAP = path.join(__dirname, '..', '..', 'gedeeld', 'casino');
const DATA = require(path.join(MAP, 'casino-data.js'));
const MOTOREN = require(path.join(MAP, 'motoren.js'));

function bestanden(map) {
  const uit = [];
  for (const e of fs.readdirSync(map, { withFileTypes: true })) {
    const p = path.join(map, e.name);
    if (e.isDirectory()) uit.push(...bestanden(p));
    else if (e.name.endsWith('.js')) uit.push(p);
  }
  return uit.sort();
}

// alleen de code: commentaar en teksten eruit (teksten worden een lege tekst)
function code(bron) {
  let uit = '', i = 0;
  while (i < bron.length) {
    const c = bron[i], d = bron[i + 1];
    if (c === '/' && d === '/') { while (i < bron.length && bron[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i = bron.indexOf('*/', i + 2); i = i < 0 ? bron.length : i + 2; uit += ' '; continue; }
    if (c === "'" || c === '"' || c === '`') {
      i++;
      while (i < bron.length && bron[i] !== c) { if (bron[i] === '\\') i++; i++; }
      i++;
      uit += c + c;
      continue;
    }
    uit += c; i++;
  }
  return uit;
}

const VERBODEN = [
  [/Math\.random/, 'Math.random'],
  [/\bDate\b/, 'Date (klok)'],
  [/\bperformance\b/, 'performance (klok)'],
  [/Math\.(exp|expm1|log|log2|log10|log1p|pow|sqrt|cbrt|sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|hypot|fround)\b/, 'Math met kommagetallen'],
  [/\*\*/, '** (macht)'],
  [/\.sort\s*\(/, '.sort('],
  [/parseFloat|Number\.parseFloat|toFixed|toPrecision/, 'kommagetallen uit tekst'],
  [/\b(setTimeout|setInterval|requestAnimationFrame)\b/, 'timers'],
  [/\b(document|window|localStorage|sessionStorage|navigator|fetch)\b/, 'DOM of browser'],
  [/\bcrypto\b/, 'crypto (de stroom komt van buiten)']
];

test('geen verboden functies in gedeeld/casino/', () => {
  const lijst = bestanden(MAP);
  assert.ok(lijst.length >= 16, 'verwacht minstens 16 bestanden, gevonden ' + lijst.length);
  const fout = [];
  for (const f of lijst) {
    const c = code(fs.readFileSync(f, 'utf8'));
    for (const [re, naam] of VERBODEN) if (re.test(c)) fout.push(path.relative(MAP, f) + ': ' + naam);
    // kommagetallen als letterlijke waarde (1.5, .25, 1e-3)
    const m = c.match(/(^|[^\w.$])(\d+\.\d+|\.\d+|\d+e-\d+)(?![\w$])/);
    if (m) fout.push(path.relative(MAP, f) + ': kommagetal ' + m[2]);
  }
  assert.deepEqual(fout, []);
});

test('de zoeker vindt wat verboden is', () => {
  const proef = "var a = Math.exp(2); // Math.random in commentaar telt niet\nvar b = 'Date in een tekst telt niet'; var c = 0.97;";
  const c = code(proef);
  assert.ok(VERBODEN[3][0].test(c));
  assert.ok(!VERBODEN[0][0].test(c));
  assert.ok(!VERBODEN[1][0].test(c));
  assert.ok(/(^|[^\w.$])(\d+\.\d+|\.\d+|\d+e-\d+)(?![\w$])/.test(c));
});

test('elke motor heeft de vaste vorm, en elke versie bestaat als bestand', () => {
  for (const naam of MOTOREN.alle()) {
    const [spel, v] = naam.split('@');
    assert.ok(fs.existsSync(path.join(MAP, spel, 'v' + v + '.js')), naam + ' bestaat niet');
    const m = MOTOREN.motor(naam);
    assert.equal(m.MOTOR, naam);
    assert.equal(m.SPEL, spel);
    for (const f of ['start', 'actie', 'zicht', 'afronden']) assert.equal(typeof m[f], 'function', naam + '.' + f);
    assert.ok(Array.isArray(m.ZICHT_OPEN) && Array.isArray(m.ZICHT_KLAAR), naam + ' heeft ZICHT_OPEN en ZICHT_KLAAR');
    assert.equal(typeof m.EENKLAP, 'boolean');
  }
  // elk spel uit de lobby heeft een huidige motor
  for (const s of DATA.SPELLEN) assert.ok(MOTOREN.motor(MOTOREN.HUIDIG[s.id]), s.id);
  assert.equal(DATA.SPELLEN.length, 12, 'elf spellen en het rad');
});

test('alle tabellen in casino-data.js zijn hele getallen; slots in hele honderdsten', () => {
  const fout = [];
  (function loop(x, pad) {
    if (typeof x === 'number') { if (!Number.isSafeInteger(x)) fout.push(pad + ' = ' + x); return; }
    if (Array.isArray(x)) { x.forEach((y, i) => loop(y, pad + '[' + i + ']')); return; }
    if (x && typeof x === 'object') for (const k in x) loop(x[k], pad + '.' + k);
  })(DATA.v1, 'v1');
  assert.deepEqual(fout, []);
  assert.deepEqual(DATA.LADDER.slice(0, 11), [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500]);
  // inzet € e (e × 100 cent) met uitbetaling h is e × h cent: altijd heel
  for (const e of DATA.LADDER.slice(0, 20)) for (const h of [1, 46, 99, 101, 31450]) assert.ok(Number.isSafeInteger(e * 100 * h / 100));
  // de kansen van het kraslot tellen niet boven de noemer, het rad heeft 20 vakken
  assert.ok(DATA.v1.kraslot.prijzen.reduce((a, p) => a + p[1], 0) < DATA.v1.kraslot.noemer);
  assert.equal(DATA.v1.rad.vakken.length, 20);
  assert.equal(DATA.v1.rad.bonus.length, 10);
});

// slotblik S6 (19 december, besluit groepsleiding): de hoogste inzet volgt een vaste rij per rang (€ 50 tot € 5.000 per draai),
// andere spellen × KAART_FACTOR, lidmaatschap × 1,2 en × 1,4; de grenzen per dag blijven bij de rang (FEITEN §6)
test('limieten per rang volgen FEITEN §6 en de rij van S6', () => {
  const r2 = DATA.limieten(2, 'gratis'), r19 = DATA.limieten(19, 'gratis'), hr = DATA.limieten(2, 'hr');
  assert.equal(r2.minInzet, 100);
  assert.equal(r2.maxInzet.suikerbaron, 10000);
  assert.equal(r2.maxInzet.visdief, 10000);
  assert.equal(r2.maxInzet.hoogvlieger, 20000);
  assert.equal(r2.maxInzet.roulette, 50000);
  assert.equal(r2.maxInzet.blackjack, 100000);
  assert.equal(r2.maxInzet.holdem, 40000);
  assert.equal(Math.round(r2.maxUit / 100), 25350);
  assert.equal(Math.round(r2.dagWinst / 100), 16900);
  assert.equal(r19.minInzet, 2500);
  assert.equal(r19.maxInzet.roulette, 2500000);
  assert.equal(r19.maxInzet.videopoker, 2000000);
  assert.equal(hr.maxInzet.suikerbaron, 14000);
  assert.ok(hr.maxUit > r2.maxUit);
});
