'use strict';
// M5-04: sfeerbeelden van de site. Controleert de uitvoer van scripts/beeld/maak.js (draai dat eerst).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const MAP = path.join(__dirname, '../../public/site/beeld');
// de Pixelstad staat niet op de site (besluit eigenaar 12 dec, STIJL.md): geen tabbeeld en geen deelbeeld
const TABS = ['spel', 'klussen', 'casino', 'families', 'lidmaatschap', 'verhaal', 'hulp'];
const LAGEN = ['lucht', 'verte', 'grachten', 'brug', 'regen'];
const lees = (f) => fs.readFileSync(path.join(MAP, f));
const elementen = (s) => (s.match(/<[a-zA-Z][^>]*>/g) || []).length;

function jpgMaat(buf) {
  let i = 2;
  while (i < buf.length) {
    const m = buf[i + 1], len = buf.readUInt16BE(i + 2);
    if (m >= 0xC0 && m <= 0xC2) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  return null;
}

test('openingsbeeld: vijf lagen, zelfde viewBox, één bestand met views', () => {
  LAGEN.forEach((n, i) => {
    const s = lees(`start-${i + 1}-${n}.svg`).toString();
    assert.match(s, /viewBox="0 0 2560 1200"/);
  });
  const stapel = lees('start-lagen.svg').toString();
  for (const n of LAGEN) assert.match(stapel, new RegExp(`<view id="${n}" viewBox="0 \\d+ 2560 1200"`));
  // boven de vouw ≤ 25 KB over de lijn (FEITEN 11.5 / ontwerp 08 §7): de stapel verpakt
  assert.ok(zlib.brotliCompressSync(lees('start-lagen.svg')).length <= 25 * 1024, 'start-lagen.svg brotli te groot');
});

test('tabbeelden: 1600 x 686, klein en weinig elementen', () => {
  for (const n of TABS) {
    const b = lees(`tab-${n}.svg`), s = b.toString();
    assert.match(s, /viewBox="0 0 1600 686"/, n);
    assert.ok(elementen(s) <= 150, `${n}: ${elementen(s)} elementen`);
    assert.ok(b.length <= 12 * 1024, `${n}: ${b.length} bytes onverpakt`);
    assert.ok(zlib.brotliCompressSync(b).length <= 4 * 1024, `${n}: brotli te groot`);
  }
});

test('niets van een andere host, geen tekst of script in de SVG', () => {
  for (const f of fs.readdirSync(MAP).filter((x) => /^(start|tab)-.*\.svg$|^start\.svg$/.test(x))) {
    const s = lees(f).toString();
    assert.doesNotMatch(s, /https?:\/\/(?!www\.w3\.org\/2000\/svg)/, f);
    assert.doesNotMatch(s, /<(script|text|image|foreignObject)\b/, f);
  }
});

test('deelbeelden en banners: maat en ≤ 80 KB', () => {
  for (const n of ['algemeen', ...TABS]) {
    const b = lees(`og/og-${n}.jpg`);
    assert.deepStrictEqual(jpgMaat(b), [1200, 630], n);
    assert.ok(b.length <= 80 * 1024, `og-${n}: ${b.length}`);
  }
  assert.deepStrictEqual(jpgMaat(lees('banner-1500x500.jpg')), [1500, 500]);
  assert.deepStrictEqual(jpgMaat(lees('banner-1600x686.jpg')), [1600, 686]);
});

test('geen pixelstad of stadsbeeld in de map: de stad staat niet op de site', () => {
  const alles = fs.readdirSync(MAP).concat(fs.readdirSync(path.join(MAP, 'og')));
  assert.deepStrictEqual(alles.filter((f) => /pixelstad|^stad-/.test(f)), []);
});

// A2-8: de schermen uit het spel (scripts/site-beelden.js), in twee maten met dezelfde verhouding en een passend gewicht
test('schermbeelden: 360 x 779 en 720 x 1558, webp, licht genoeg', () => {
  const webpMaat = (b) => {
    const soort = b.toString('ascii', 12, 16);
    if (soort === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (soort === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (soort === 'VP8L') { const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)]; }
    return null;
  };
  for (const n of ['spel-start', 'spel-klus', 'spel-bajes', 'spel-familie', 'mg-grab', 'mg-talk', 'casino-roulette']) {
    const een = lees(`${n}.webp`), twee = lees(`${n}-2x.webp`);
    assert.strictEqual(een.toString('ascii', 8, 12), 'WEBP', n);
    assert.deepStrictEqual(webpMaat(een), [360, 779], n);
    assert.deepStrictEqual(webpMaat(twee), [720, 1558], n + '-2x');
    assert.ok(een.length <= 32 * 1024, `${n}: ${een.length}`);
    assert.ok(twee.length <= 72 * 1024, `${n}-2x: ${twee.length}`);
  }
});
