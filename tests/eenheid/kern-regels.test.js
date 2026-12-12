'use strict';
// M1-02: regels voor de code van de schil (ontwerp 02 §3.2, §3.3, §3.6, §9 lintregels; advies 02-techniek/04 en 09).
// Zonder browser: zoekt in public/klik/src en public/klik/game.html.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, 'public', 'klik', 'src');

function bestanden(map, ext) {
  const uit = [];
  (function loop(m) {
    if (!fs.existsSync(m)) return;
    for (const e of fs.readdirSync(m, { withFileTypes: true })) {
      const p = path.join(m, e.name);
      if (e.isDirectory()) loop(p); else if (e.name.endsWith(ext)) uit.push(p);
    }
  })(map);
  return uit;
}
// commentaar weg (zodat een regel die iets uitlegt geen overtreding is), regelnummers blijven
const zonderCommentaar = s => s.replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
const rel = p => path.relative(ROOT, p).split(path.sep).join('/');

function zoek(re, { behalve = [], ext = '.js', map = SRC } = {}) {
  const fout = [];
  for (const f of bestanden(map, ext)) {
    if (behalve.includes(rel(f))) continue;
    const regels = zonderCommentaar(fs.readFileSync(f, 'utf8')).split('\n');
    regels.forEach((r, i) => { if (re.test(r)) fout.push(`${rel(f)}:${i + 1}: ${r.trim().slice(0, 100)}`); });
  }
  return fout;
}

test('geen inline handlers in klik/src en game.html (strikte CSP: script-src-attr none)', () => {
  // kleine letters: een constante als ONS = '#E9B949' is geen handler
  assert.deepEqual(zoek(/\son[a-z]+\s*=\s*["']/), []);
  assert.deepEqual(zoek(/\son[a-z]+\s*=\s*["']/i, { ext: '.html', map: path.join(ROOT, 'public', 'klik') }), []);
});

test('geen eval, new Function of setTimeout met een string', () => {
  assert.deepEqual(zoek(/\beval\s*\(|new\s+Function\s*\(|setTimeout\s*\(\s*['"`]/), []);
});

test('één klok: setInterval en Date.now() alleen in kern/klok.js', () => {
  assert.deepEqual(zoek(/\bsetInterval\s*\(/, { behalve: ['public/klik/src/kern/klok.js'] }), []);
  assert.deepEqual(zoek(/\bDate\.now\s*\(/, { behalve: ['public/klik/src/kern/klok.js'] }), []);
});

test('innerHTML schrijven alleen in kern/morph.js; nooit outerHTML of document.write', () => {
  assert.deepEqual(zoek(/\.innerHTML\s*[+]?=(?!=)/, { behalve: ['public/klik/src/kern/morph.js'] }), []);
  assert.deepEqual(zoek(/\.outerHTML\s*=(?!=)|document\.write\s*\(/), []);
});

test('localStorage schrijven alleen in kern/bewaar.js (en straks mg/mg-invoer.js)', () => {
  assert.deepEqual(zoek(/localStorage\.setItem\s*\(/, { behalve: ['public/klik/src/kern/bewaar.js', 'public/klik/src/mg/mg-invoer.js'] }), []);
});

test('T schrijven alleen in kern/tegoed.js', () => {
  const schrijft = zoek(/(^|[^\w.$])T\s*=[^=]|(^|[^\w.$])T(\.[\w$]+|\[[^\]]+\])+\s*(=[^=]|\+=|-=|\+\+|--)/, { behalve: ['public/klik/src/kern/tegoed.js'] })
    .filter(r => !/\b(const|let|var)\s[^;]*\bT\s*=/.test(r))             // een eigen lokale T (persoon-lijst.js) telt niet
    .filter(r => !r.startsWith('public/klik/src/persoon/'));            // de tekenaar heeft een eigen T (tonen), nooit de globale
  assert.deepEqual(schrijft, []);
});

test('pointerdown start nooit een actie: geen data-actie-pointerdown; acties volgen bij click', () => {
  // BOUWERS: invoer reageert direct (pointerdown voor het drukbeeld mag overal); een actie met een naam (OW.actie) start
  // alleen bij click, anders begint een veeg op een telefoon een klus. In minigames en casinospellen mag het spel zelf
  // op pointerdown reageren.
  assert.deepEqual(zoek(/data-actie-pointerdown|data-doe-pointerdown/), []);
});

test('nieuwe code laadt niets van /js/ of /css/ (bevroren verhaal)', () => {
  assert.deepEqual(zoek(/['"`]\/(js|css)\//), []);
  assert.deepEqual(zoek(/['"`]\/(js|css)\//, { ext: '.html', map: path.join(ROOT, 'public', 'klik') }), []);
});

test('elk nieuw bronbestand van de kern is een IIFE', () => {
  for (const f of bestanden(path.join(SRC, 'kern'), '.js')) {
    const s = zonderCommentaar(fs.readFileSync(f, 'utf8')).trim();
    assert.match(s, /^\(function\s*\([\w, ]*\)\s*\{/, rel(f));
    assert.match(s, /\}\)\(globalThis\);?$/, rel(f));
  }
});
