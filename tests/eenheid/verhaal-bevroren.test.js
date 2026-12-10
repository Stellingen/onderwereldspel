'use strict';
// M0-04: het verhaal is bevroren (BOUWPLAN §3.4). Faalt bij elk verschil met server/verhaal/BEVROREN.sha256, ook bij een
// verwijderd bestand. Raakt geen enkel verhaalbestand aan: de proef met een veranderde byte gebeurt in een tijdelijke kopie.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const C = require('../../scripts/verhaal-controlesom');

const verwacht = C.lees();

test('BEVROREN.sha256 dekt precies wat het verhaal laadt', () => {
  const { alle, groepen } = C.afgeleideLijst(C.ROOT);
  assert.strictEqual(groepen.scripts.length, 72, 'scripts uit de lijst van /game');
  assert.strictEqual(groepen.css.length, 26, 'stylesheets uit de lijst van /game');
  assert.strictEqual(groepen.eigenCss.length, 5, 'eigen stylesheets van verhaal.html');
  assert.strictEqual(groepen.stad.length, 49, 'stad- en verhaalscripts');
  assert.ok(groepen.audio.length > 0, 'bestanden onder public/audio/verhaal/');
  const inBestand = verwacht.map(r => r.pad).sort();
  assert.deepStrictEqual(inBestand, [...alle].sort(), 'lijst in BEVROREN.sha256 wijkt af van wat het verhaal laadt');
  assert.ok(inBestand.includes('public/verhaal.html'));
  assert.ok(inBestand.includes('public/js/notap.js'));
  assert.ok(inBestand.includes('public/stad/vendor/three.module.min.js'));
  assert.ok(inBestand.includes('public/stad/vendor/three.core.min.js'));
});

test('elk bevroren verhaalbestand is ongewijzigd', () => {
  const verschil = C.controleer(C.ROOT, verwacht);
  assert.deepStrictEqual(verschil, [],
    `verhaalbestanden gewijzigd of weg:\n${verschil.map(v => `  ${v.soort} ${v.pad}`).join('\n')}\nZet ze terug (BOUWPLAN §3).`);
});

test('de controle faalt aantoonbaar op een tijdelijke kopie met één andere byte of een ontbrekend bestand', async t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ow-bevroren-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  for (const { pad } of verwacht) {
    fs.mkdirSync(path.dirname(path.join(tmp, pad)), { recursive: true });
    fs.copyFileSync(path.join(C.ROOT, pad), path.join(tmp, pad));
  }
  assert.deepStrictEqual(C.controleer(tmp, verwacht), [], 'een gave kopie moet slagen');

  // één byte veranderen in een kopie van verhaal.html, van een script en van een geluidsbestand
  const doelen = ['public/verhaal.html', 'public/js/stad/stad-story.js', verwacht.find(r => r.pad.startsWith('public/audio/verhaal/')).pad];
  for (const doel of doelen) {
    const p = path.join(tmp, doel);
    const orig = fs.readFileSync(p);
    const anders = Buffer.from(orig);
    const plek = Math.floor(anders.length / 2);
    anders[plek] = anders[plek] ^ 0x01;
    fs.writeFileSync(p, anders);
    assert.deepStrictEqual(C.controleer(tmp, verwacht), [{ pad: doel, soort: 'gewijzigd' }], `één byte in ${doel}`);
    fs.writeFileSync(p, orig);
  }
  assert.deepStrictEqual(C.controleer(tmp, verwacht), [], 'na terugzetten weer gelijk');

  // bestand weg
  fs.rmSync(path.join(tmp, 'public/css/verhaal.css'));
  assert.deepStrictEqual(C.controleer(tmp, verwacht), [{ pad: 'public/css/verhaal.css', soort: 'weg' }]);
});

test('BEVROREN.sha256 is gewoon sha256sum-formaat zonder dubbele regels', () => {
  assert.strictEqual(new Set(verwacht.map(r => r.pad)).size, verwacht.length);
  const tekst = fs.readFileSync(C.BEVROREN, 'utf8');
  assert.strictEqual(tekst, C.opmaak(verwacht));
});
