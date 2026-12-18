'use strict';
// Proefbladen van de man (besluit eigenaar 18 december): node scripts/beeld/persoon-blad.js [--uit map] [--alleen blad|gezicht]
//   blad     docs/revamp/bouw/beeld/persoon-5.png          leeftijden, outfits voor en zij, borstbeelden, rondjes, haar, baard, huid
//   gezicht  docs/revamp/bouw/beeld/persoon-5-gezicht.png  het gezicht van 20, 40 en 60 op 400 px
// Tekent met de echte tekencode (public/klik/src/persoon/man/*) in headless Chrome via Playwright. Meet ook de tekentijd.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const args = process.argv.slice(2);
const arg = (n, std) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : std; };
const UIT = arg('--uit', path.join(ROOT, 'docs/revamp/bouw/beeld'));
const ALLEEN = arg('--alleen', null);
const BESTANDEN = ['gedeeld/persoon/leeftijd.js', 'public/klik/src/persoon/man/man-kern.js', 'public/klik/src/persoon/man/man-hoofd.js',
  'public/klik/src/persoon/man/man-haar.js', 'public/klik/src/persoon/man/man-zij.js', 'public/klik/src/persoon/man/man-kleding.js',
  'public/klik/src/persoon/man/man-lijf.js'].filter((f) => fs.existsSync(path.join(ROOT, f)));

// De bladen worden in de pagina gecomponeerd (één canvas), zodat er geen HTML-opmaak tussen zit.
function bladScript() {
  /* eslint-disable no-undef */
  const M = OW.Man;
  const ACHTER = '#0E161B', VAK = '#152129', TEKST = '#AAB7BC', KOP = '#EEF0EA';
  function vak(g, x, y, b, h) { g.fillStyle = VAK; g.fillRect(x, y, b, h); }
  function label(g, t, x, y, kop) { g.fillStyle = kop ? KOP : TEKST; g.font = (kop ? '600 17px ' : '13px ') + 'DejaVu Sans, sans-serif'; g.fillText(t, x, y); }
  const tijden = [];
  function man(g, spec, o) {
    const r = M.teken(g, spec, o); tijden.push({ beeld: o.beeld, kant: o.kant || 'voor', h: o.hoogte, ms: r.ms }); return r;
  }
  const basis = { huid: 'h05', haar: { snit: 'opgeschoren', kleur: 'donkerbruin' }, baard: 'stoppels' };
  const LT = ['begin twintig', 'rond dertig', 'rond veertig', 'rond vijftig', 'rond zestig'];
  const RANG = ['rang 0 tot 3', 'rang 4 tot 7', 'rang 8 tot 11', 'rang 12 tot 15', 'rang 16 tot 19'];
  const OUTFIT = ['straat', 'straat', 'midden', 'top', 'top'];
  const SNIT_LEEFTIJD = ['opgeschoren', 'scheiding', 'achterover', 'achterover', 'achterover'];
  const BAARD_LEEFTIJD = ['stoppels', 'stoppels', 'stoppels', 'kort', 'kort'];

  window.maakBlad = function () {
    const W = 2480, H = 2530;
    const d = document.createElement('canvas'); d.width = W; d.height = H;
    const g = d.getContext('2d');
    g.fillStyle = ACHTER; g.fillRect(0, 0, W, H);
    let y = 20;
    // rij 1: vijf leeftijden, hele man 520 px
    label(g, 'Eén man, vijf leeftijden uit de rang (520 px). Outfit straat, straat, midden, top, top', 20, y + 18, true); y += 32;
    const bh = 520, bb = Math.round(bh * M.KADER.heel[2] / M.KADER.heel[3]) + 20;
    for (let i = 0; i < 5; i++) {
      const x = 20 + i * (bb + 14);
      vak(g, x, y, bb, bh + 40);
      man(g, Object.assign({}, basis, { leeftijd: i, outfit: OUTFIT[i], haar: { snit: SNIT_LEEFTIJD[i], kleur: 'donkerbruin' }, baard: BAARD_LEEFTIJD[i] }), { beeld: 'heel', x: x + 10, y, hoogte: bh });
      label(g, LT[i] + ' (' + RANG[i] + ')', x + 10, y + bh + 26);
    }
    // naast rij 1: de man op minigamehoogte
    const mx = 20 + 5 * (bb + 14);
    vak(g, mx, y, W - mx - 20, bh + 40);
    label(g, 'minigamehoogte 128 en 96 px', mx + 10, y + 22);
    for (let i = 0; i < 5; i++) {
      man(g, Object.assign({}, basis, { leeftijd: i, outfit: OUTFIT[i], haar: { snit: SNIT_LEEFTIJD[i], kleur: 'donkerbruin' }, baard: BAARD_LEEFTIJD[i] }), { beeld: 'heel', x: mx + 10 + i * 58, y: y + 40, hoogte: 128 });
      man(g, Object.assign({}, basis, { leeftijd: i, outfit: OUTFIT[i], haar: { snit: SNIT_LEEFTIJD[i], kleur: 'donkerbruin' }, baard: BAARD_LEEFTIJD[i] }), { beeld: 'heel', x: mx + 10 + i * 44, y: y + 200, hoogte: 96 });
      man(g, Object.assign({}, basis, { leeftijd: i, outfit: OUTFIT[i], haar: { snit: SNIT_LEEFTIJD[i], kleur: 'donkerbruin' }, baard: BAARD_LEEFTIJD[i] }), { beeld: 'heel', kant: 'zij', x: mx + 10 + i * 44, y: y + 330, hoogte: 96 });
    }
    y += bh + 40 + 26;
    // rij 2: de man van dertig in drie outfits, voor en zij
    label(g, 'Rond dertig in de drie outfits, van voren en van opzij (430 px)', 20, y + 18, true); y += 32;
    const h2 = 430, b2 = Math.round(h2 * M.KADER.heel[2] / M.KADER.heel[3]);
    const n2 = ['straat', 'midden', 'top'];
    for (let i = 0; i < 3; i++) {
      for (let k = 0; k < 2; k++) {
        const x = 20 + (i * 2 + k) * (b2 + 12) + i * 18;
        vak(g, x, y, b2, h2 + 34);
        man(g, Object.assign({}, basis, { leeftijd: 1, outfit: n2[i], haar: { snit: 'scheiding', kleur: 'donkerbruin' } }), { beeld: 'heel', kant: k ? 'zij' : 'voor', x, y, hoogte: h2 });
        label(g, n2[i] + (k ? ', zij' : ', voor'), x + 10, y + h2 + 24);
      }
    }
    y += h2 + 34 + 26;
    // rij 3: borstbeelden 150 en rondjes 48
    label(g, 'Borstbeeld 150 px en rondje 48 px, de vijf leeftijden', 20, y + 18, true); y += 32;
    for (let i = 0; i < 5; i++) {
      const x = 20 + i * 164;
      vak(g, x, y, 150, 150);
      man(g, Object.assign({}, basis, { leeftijd: i, outfit: OUTFIT[i], haar: { snit: SNIT_LEEFTIJD[i], kleur: 'donkerbruin' }, baard: BAARD_LEEFTIJD[i] }), { beeld: 'buste', x, y, hoogte: 150 });
    }
    for (let i = 0; i < 5; i++) {
      const x = 20 + 5 * 164 + 30 + i * 64, cy = y + 51;
      g.save(); g.beginPath(); g.arc(x + 24, cy, 24, 0, Math.PI * 2); g.clip();
      g.fillStyle = '#243642'; g.fillRect(x, cy - 24, 48, 48);
      man(g, Object.assign({}, basis, { leeftijd: i, outfit: OUTFIT[i], haar: { snit: SNIT_LEEFTIJD[i], kleur: 'donkerbruin' }, baard: BAARD_LEEFTIJD[i] }), { beeld: 'hoofd', x, y: cy - 24, hoogte: 48 });
      g.restore();
      g.strokeStyle = '#3A4F5C'; g.lineWidth = 1; g.beginPath(); g.arc(x + 24, cy, 24.5, 0, Math.PI * 2); g.stroke();
    }
    label(g, 'rondjes 48 px', 20 + 5 * 164 + 30, y + 100);
    // haarkleuren rechts in rij 3: vier kleuren op twee leeftijden
    const kl = ['zwart', 'donkerbruin', 'bruin', 'blond'];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const x = 1180 + i * 2 * 132 + j * 128;
      vak(g, x, y, 124, 124);
      man(g, Object.assign({}, basis, { leeftijd: j ? 3 : 1, outfit: j ? 'top' : 'straat', haar: { snit: 'scheiding', kleur: kl[i] } }), { beeld: 'buste', x, y, hoogte: 124 });
      label(g, kl[i] + (j ? ', 50' : ', 30'), x + 4, y + 142);
    }
    y += 150 + 26;
    // rij 4: zes snitten, vier baarden, zes huidskleuren (rond dertig)
    label(g, 'Rond dertig: zes snitten, vier baarden, zes huidskleuren (borstbeeld 150 px)', 20, y + 18, true); y += 32;
    const snit = ['opgeschoren', 'millimeter', 'achterover', 'scheiding', 'kaal', 'krul'];
    const baard = ['glad', 'stoppels', 'kort', 'snor'];
    const huid = ['h02', 'h04', 'h05', 'h07', 'h09', 'h11'];
    let x = 20;
    for (const s of snit) { vak(g, x, y, 150, 150); man(g, Object.assign({}, basis, { leeftijd: 1, outfit: 'straat', haar: { snit: s, kleur: 'donkerbruin' }, baard: 'glad' }), { beeld: 'buste', x, y, hoogte: 150 }); label(g, s, x + 4, y + 168); x += 158; }
    x += 14;
    for (const b of baard) { vak(g, x, y, 150, 150); man(g, Object.assign({}, basis, { leeftijd: 1, outfit: 'midden', haar: { snit: 'opgeschoren', kleur: 'donkerbruin' }, baard: b }), { beeld: 'buste', x, y, hoogte: 150 }); label(g, b, x + 4, y + 168); x += 158; }
    y += 150 + 30;
    x = 20;
    for (const h of huid) { vak(g, x, y, 150, 150); man(g, Object.assign({}, basis, { leeftijd: 1, outfit: 'top', huid: h, haar: { snit: h === 'h11' || h === 'h09' ? 'krul' : 'scheiding', kleur: h >= 'h07' ? 'zwart' : 'donkerbruin' } }), { beeld: 'buste', x, y, hoogte: 150 }); label(g, h, x + 4, y + 168); x += 158; }
    x += 14;
    for (let i = 0; i < 5; i++) { vak(g, x, y, 150, 150); man(g, Object.assign({}, basis, { leeftijd: i, huid: 'h09', outfit: OUTFIT[i], haar: { snit: 'krul', kleur: 'zwart' }, baard: i > 2 ? 'kort' : 'stoppels' }), { beeld: 'buste', x, y, hoogte: 150 }); label(g, 'h09, ' + LT[i], x + 4, y + 168); x += 158; }
    y += 150 + 40;
    const uit = document.createElement('canvas'); uit.width = W; uit.height = y;
    uit.getContext('2d').drawImage(d, 0, 0);
    return { png: uit.toDataURL('image/png'), hoogte: y, tijden };
  };

  window.maakGezicht = function () {
    const W = 3 * 400 + 4 * 20, H = 400 + 70;
    const d = document.createElement('canvas'); d.width = W; d.height = H;
    const g = d.getContext('2d');
    g.fillStyle = ACHTER; g.fillRect(0, 0, W, H);
    const rij = [[0, 'begin twintig', 'opgeschoren', 'stoppels'], [2, 'rond veertig', 'scheiding', 'stoppels'], [4, 'rond zestig', 'achterover', 'kort']];
    rij.forEach(([t, naam, snit, baard], i) => {
      const x = 20 + i * 420;
      vak(g, x, 20, 400, 400);
      man(g, Object.assign({}, basis, { leeftijd: t, outfit: t === 4 ? 'top' : t === 2 ? 'midden' : 'straat', haar: { snit, kleur: 'donkerbruin' }, baard }), { beeld: 'hoofd', x, y: 20, hoogte: 400 });
      label(g, naam, x + 4, 450);
    });
    return { png: d.toDataURL('image/png'), tijden };
  };

  // Tekentijd: de hele man op 520 px, tien keer per outfit (na een eerste keer om op te warmen).
  window.meet = function () {
    const d = document.createElement('canvas'); d.width = 230; d.height = 520;
    const g = d.getContext('2d', { willReadFrequently: false });
    const uit = {};
    const klaar = () => g.getImageData(0, 0, 1, 1);   // dwingt het rasteren af, anders meet je alleen het opdragen
    for (const o of ['straat', 'midden', 'top']) {
      for (const kant of ['voor', 'zij']) {
        M.teken(g, Object.assign({}, basis, { outfit: o, leeftijd: 2 }), { beeld: 'heel', kant, hoogte: 520 });
        const t0 = performance.now();
        for (let i = 0; i < 10; i++) { M.teken(g, Object.assign({}, basis, { outfit: o, leeftijd: i % 5 }), { beeld: 'heel', kant, hoogte: 520 }); klaar(); }
        uit[o + '-' + kant] = Math.round((performance.now() - t0) / 10 * 10) / 10;
      }
    }
    const t1 = performance.now();
    for (let i = 0; i < 20; i++) { M.teken(g, Object.assign({}, basis, { leeftijd: i % 5 }), { beeld: 'hoofd', hoogte: 48 }); klaar(); }
    uit['rondje-48'] = Math.round((performance.now() - t1) / 20 * 10) / 10;
    const t2 = performance.now();
    for (let i = 0; i < 10; i++) { M.teken(g, Object.assign({}, basis, { leeftijd: i % 5 }), { beeld: 'heel', hoogte: 128 }); klaar(); }
    uit['heel-128'] = Math.round((performance.now() - t2) / 10 * 10) / 10;
    return uit;
  };
}

async function main() {
  const klad = path.join(require('os').tmpdir(), 'ow-persoon-blad');
  fs.mkdirSync(klad, { recursive: true });
  const html = '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#0E161B">'
    + BESTANDEN.map((f) => `<script src="file://${path.join(ROOT, f)}"></script>`).join('')
    + `<script>(${bladScript.toString()})()</script></body>`;
  const f = path.join(klad, 'blad.html');
  fs.writeFileSync(f, html);
  const browser = await chromium.launch({ args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  const fouten = [];
  page.on('pageerror', (e) => fouten.push(String(e && e.stack || e)));
  page.on('console', (m) => { if (m.type() === 'error') fouten.push(m.text()); });
  await page.goto('file://' + f);
  if (fouten.length) { console.error(fouten.join('\n')); await browser.close(); process.exit(1); }
  const schrijf = (naam, dataUrl) => {
    const uit = path.join(UIT, naam);
    fs.mkdirSync(path.dirname(uit), { recursive: true });
    fs.writeFileSync(uit, Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log('geschreven:', uit);
  };
  try {
    if (!ALLEEN || ALLEEN === 'gezicht') { const r = await page.evaluate(() => window.maakGezicht()); schrijf('persoon-5-gezicht.png', r.png); }
    if (!ALLEEN || ALLEEN === 'blad') {
      const r = await page.evaluate(() => window.maakBlad());
      schrijf('persoon-5.png', r.png);
    }
    if (args.includes('--meet')) console.log('ms per tekening:', JSON.stringify(await page.evaluate(() => window.meet())));
  } catch (e) { console.error(e); process.exitCode = 1; }
  if (fouten.length) { console.error(fouten.join('\n')); process.exitCode = 1; }
  await browser.close();
}
main();
