'use strict';
// M5-04: sfeerbeelden van de site. Controleert de uitvoer van scripts/beeld/maak.js (draai dat eerst).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const MAP = path.join(__dirname, '../../public/site/beeld');
const TABS = ['spel', 'klussen', 'pixelstad', 'casino', 'families', 'lidmaatschap', 'verhaal', 'hulp'];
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
