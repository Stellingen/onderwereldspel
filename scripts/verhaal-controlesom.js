#!/usr/bin/env node
'use strict';
// Verhaal-bewaking (M0-04, BOUWPLAN §3.4). De verhaalbestanden zijn bevroren: niets wijzigt, verplaatst of verdwijnt.
// server/verhaal/BEVROREN.sha256 houdt de sha256 van elk bestand dat het verhaal laadt (sha256sum-formaat, paden vanaf de repo):
//   public/verhaal.html, de 72 scripts en 26 stylesheets uit de lijst van /game, de 5 eigen stylesheets, de 49 stad- en
//   verhaalscripts, three.module.min.js, three.core.min.js, notap.js en alle bestanden onder public/audio/verhaal/.
//
//   node scripts/verhaal-controlesom.js            controleren (exit 0 gelijk, 1 verschil)
//   node scripts/verhaal-controlesom.js --schrijf  het bestand opnieuw schrijven. Alleen bewust, in dezelfde commit als
//                                                  de verhaalwijziging en met akkoord van de opdrachtgever (BOUWPLAN §3.4).
// Ook te gebruiken als module (tests/eenheid/verhaal-bevroren.test.js): elke functie neemt een eigen wortelmap.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const BEVROREN = path.join(ROOT, 'server', 'verhaal', 'BEVROREN.sha256');

// de vaste stukken uit public/verhaal.html (regels 70 tot 80)
const EIGEN_CSS = ['css/stad.css', 'css/stad-auto.css', 'css/stad-kaart.css', 'css/stad-fiets.css', 'css/verhaal.css'];
const KAARTEN = ['js/stad/verhaal-map.js', 'js/stad/stad-map.js'];
const LOS = ['js/notap.js', 'stad/vendor/three.module.min.js', 'stad/vendor/three.core.min.js'];

function lijstUit(tekst, naam) {
  const m = tekst.match(new RegExp('const ' + naam + '=(\\[[\\s\\S]*?\\]);'));
  if (!m) throw new Error(`lijst ${naam} niet gevonden`);
  return JSON.parse(m[1].replace(/'/g, '"'));
}

// Welke bestanden het verhaal laadt, afgeleid uit de bestanden zelf. Geeft paden vanaf de repo (public/...), op volgorde
// verhaal.html, lijst van /game (scripts en stylesheets), eigen stylesheets, stad en verhaal, los, audio.
function afgeleideLijst(root = ROOT) {
  const pub = path.join(root, 'public');
  const verhaal = fs.readFileSync(path.join(pub, 'verhaal.html'), 'utf8');
  const game = fs.readFileSync(path.join(pub, 'game.html'), 'utf8');
  const scripts = lijstUit(game, 'files');
  const css = [...game.matchAll(/<link rel="stylesheet" href="(css\/[^"]+)">/g)].map(x => x[1]);
  const stad = [...KAARTEN, ...lijstUit(verhaal, 'ENGINE'), ...lijstUit(verhaal, 'VERHAAL')];
  const audio = [];
  (function loop(map) {
    for (const e of fs.readdirSync(map, { withFileTypes: true })) {
      const p = path.join(map, e.name);
      if (e.isDirectory()) loop(p); else if (e.isFile()) audio.push(path.relative(pub, p).split(path.sep).join('/'));
    }
  })(path.join(pub, 'audio', 'verhaal'));
  const groepen = { verhaal: ['verhaal.html'], scripts, css, eigenCss: EIGEN_CSS, stad, los: LOS, audio: audio.sort() };
  const alle = [];
  const gezien = new Set();
  for (const lijst of Object.values(groepen)) for (const f of lijst) {
    const p = 'public/' + f;
    if (!gezien.has(p)) { gezien.add(p); alle.push(p); }
  }
  return { alle, groepen };
}

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

function bereken(root, paden) {
  return paden.map(p => ({ pad: p, hash: sha256(fs.readFileSync(path.join(root, p))) }));
}

function opmaak(regels) {
  return regels.map(r => `${r.hash}  ${r.pad}`).join('\n') + '\n';
}

function lees(bestand = BEVROREN) {
  const regels = [];
  for (const [i, regel] of fs.readFileSync(bestand, 'utf8').split('\n').entries()) {
    if (!regel.trim()) continue;
    const m = /^([0-9a-f]{64}) {2}(\S.*)$/.exec(regel);
    if (!m) throw new Error(`${path.basename(bestand)} regel ${i + 1} is geen sha256sum-regel`);
    regels.push({ hash: m[1], pad: m[2] });
  }
  return regels;
}

// vergelijkt de bestanden onder root met de verwachte regels; geeft de verschillen (leeg = gelijk)
function controleer(root, verwacht) {
  const verschil = [];
  for (const { pad, hash } of verwacht) {
    const p = path.join(root, pad);
    let buf;
    try { buf = fs.readFileSync(p); } catch (e) {
      verschil.push({ pad, soort: e.code === 'ENOENT' ? 'weg' : 'onleesbaar' });
      continue;
    }
    if (sha256(buf) !== hash) verschil.push({ pad, soort: 'gewijzigd' });
  }
  return verschil;
}

module.exports = { afgeleideLijst, bereken, opmaak, lees, controleer, BEVROREN, ROOT };

if (require.main === module) {
  if (process.argv.includes('--schrijf')) {
    const { alle } = afgeleideLijst(ROOT);
    fs.mkdirSync(path.dirname(BEVROREN), { recursive: true });
    fs.writeFileSync(BEVROREN, opmaak(bereken(ROOT, alle)));
    console.log(`${path.relative(ROOT, BEVROREN)}: ${alle.length} bestanden vastgelegd.`);
    process.exit(0);
  }
  const verwacht = lees();
  const verschil = controleer(ROOT, verwacht);
  if (!verschil.length) { console.log(`Verhaal ongewijzigd: ${verwacht.length} bestanden gelijk.`); process.exit(0); }
  for (const v of verschil) console.error(`  ${v.soort.padEnd(10)} ${v.pad}`);
  console.error(`Verhaal GEWIJZIGD: ${verschil.length} van ${verwacht.length} bestanden wijken af. Zet het terug (BOUWPLAN §3).`);
  process.exit(1);
}
