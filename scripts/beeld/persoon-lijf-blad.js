'use strict';
// Proefblad van het lichaam van de man (PC5): node scripts/beeld/persoon-lijf-blad.js [--uit map] [--meet]
//   docs/revamp/bouw/beeld/persoon-6-lichaam.png: de man van 20, 40 en 60 van voren, opzij en van achteren, de handen groot,
//   elke houding van de minigames en de looppassen in beelden, en klein (128, 96, 48 px).
// Tekent met de echte tekencode (public/klik/src/persoon/man/*, met de snitten van de kleermakers) in headless Chrome.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const args = process.argv.slice(2);
const arg = (n, std) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : std; };
const UIT = arg('--uit', path.join(ROOT, 'docs/revamp/bouw/beeld'));
const MAN = path.join(ROOT, 'public/klik/src/persoon/man');
// dezelfde bestanden en volgorde als de bundel `persoon` (alleen de man; met --alleen-voorbeeld zonder de snitten van de kleermakers)
const { leesLijst } = require(path.join(ROOT, 'server/lib/bundel.js'));
const BUNDEL = leesLijst(ROOT, path.join(ROOT, 'public/klik/bundels.json')).persoon.js;
const BESTANDEN = ['gedeeld/persoon/leeftijd.js'].concat(BUNDEL.filter((f) => f.includes('/persoon/man/')))
  .filter((f) => !(args.includes('--alleen-voorbeeld') && /\/snit-/.test(f)));
const snitten = BESTANDEN.filter((f) => /\/snit-/.test(f));
void MAN;

function bladScript() {
  /* eslint-disable no-undef */
  const M = OW.Man;
  M.fouten = [];
  const teken0 = M.teken;
  M.teken = function (g, sp, o) { g.save(); try { return teken0(g, sp, o); } catch (e) { M.fouten.push(['teken ' + (o.kant || 'voor') + ' ' + (o.houding || ''), String(e.stack).split('\n').slice(0, 4).join(' | ')]); } finally { g.restore(); } };
  const ACHTER = '#0E161B', VAK = '#152129', TEKST = '#AAB7BC', KOP = '#EEF0EA';
  const vak = (g, x, y, b, h) => { g.fillStyle = VAK; g.fillRect(x, y, b, h); };
  const label = (g, t, x, y, kop) => { g.fillStyle = kop ? KOP : TEKST; g.font = (kop ? '600 17px ' : '13px ') + 'DejaVu Sans, sans-serif'; g.fillText(t, x, y); };
  const basis = { huid: 'h05', haar: { snit: 'opgeschoren', kleur: 'donkerbruin' }, baard: 'stoppels' };
  const LT = { 0: 'twintig', 2: 'veertig', 4: 'zestig' };
  const OUT = { 0: 'straat', 2: 'midden', 4: 'top' };
  const SNIT = { 0: 'opgeschoren', 2: 'scheiding', 4: 'achterover' };
  const spec = (t, o) => Object.assign({}, basis, { leeftijd: t, outfit: OUT[t], haar: { snit: SNIT[t], kleur: 'donkerbruin' }, baard: t === 4 ? 'kort' : 'stoppels' }, o || {});
  const bb = (h) => Math.round(h * M.KADER.heel[2] / M.KADER.heel[3]);

  window.maakBlad = function () {
    const W = 2600, H = 4200;
    const d = document.createElement('canvas'); d.width = W; d.height = H;
    const g = d.getContext('2d');
    g.fillStyle = ACHTER; g.fillRect(0, 0, W, H);
    let y = 20;
    label(g, 'Drie standen (520 px): rust, handen in de jaszakken, armen over elkaar; van voren en opzij', 20, y + 18, true); y += 30;
    {
      const h0 = 520, b0 = bb(h0) - 20;
      let x0 = 20;
      for (const [hd, t, uitf] of [['recht', 1, 'straat'], ['zakken', 2, 'midden'], ['armen', 3, 'top']]) {
        for (const kant of ['voor', 'zij']) {
          vak(g, x0, y, b0, h0 + 30);
          M.teken(g, spec(t, { outfit: uitf, haar: { snit: 'opgeschoren', kleur: 'zwart' } }), { beeld: 'heel', kant, houding: hd, x: x0, y, hoogte: h0, breedte: b0 });
          label(g, hd + ', ' + kant, x0 + 8, y + h0 + 22);
          x0 += b0 + 8;
        }
        x0 += 14;
      }
      y += h0 + 30 + 24;
    }
    label(g, 'De man van 20, 40 en 60: voor, opzij, achter (460 px). Outfit straat, midden, top', 20, y + 18, true); y += 30;
    const h1 = 460, b1 = bb(h1);
    let x = 20;
    for (const t of [0, 2, 4]) {
      for (const kant of ['voor', 'zij', 'achter']) {
        vak(g, x, y, b1, h1 + 30);
        M.teken(g, spec(t), { beeld: 'heel', kant, x, y, hoogte: h1 });
        label(g, LT[t] + ', ' + kant, x + 8, y + h1 + 22);
        x += b1 + 8;
      }
      x += 14;
    }
    y += h1 + 30 + 24;
    // handen groot
    label(g, 'Handen (de hand op 1400 px man): los, vuist, grijp, houd; van voren en opzij', 20, y + 18, true); y += 30;
    x = 20;
    for (const kant of ['voor', 'zij']) {
      for (const vorm of ['los', 'vuist', 'grijp', 'houd']) {
        vak(g, x, y, 200, 220);
        const c = { spec: M.normaal(spec(2)), L: M.LEEFTIJD[2], trap: 2, huid: M.HUID.h05, kant, fijn: 6, a: { handVorm: { l: vorm } } };
        g.save(); g.translate(x + 100, y + 50); g.scale(3.4, 3.4);
        // onderarm erbij, zodat je ziet waar de hand aan hangt
        const T = M.handTonen(c);
        M.k.vorm(g, M.k.glad([[-9, -12], [9, -12], [9.5, 0], [-9.5, 0]], false, 1), T, { kern: 0.7, rand: 1 });
        g.scale(kant === 'voor' ? -1 : 1, 1);
        M.handVorm(g, c, T, vorm, kant === 'zij');
        g.restore();
        label(g, vorm + ', ' + kant, x + 8, y + 212);
        x += 208;
      }
      x += 14;
    }
    y += 220 + 24;
    // houdingen
    label(g, 'Houdingen voor de minigames (300 px)', 20, y + 18, true); y += 30;
    const h2 = 300, b2 = bb(h2);
    const HD = [['recht', 'voor', 0], ['zakken', 'voor', 0], ['zakken', 'zij', 0], ['sp-bukken', 'zij', 0], ['sp-grijpen', 'zij', 0], ['sp-grijpen', 'zij', 1],
      ['sp-springen', 'zij', 0], ['sp-springen', 'zij', 1], ['sp-sluipen', 'zij', 0], ['sp-sluipen', 'zij', 4], ['sp-juichen', 'voor', 0], ['sp-juichen2', 'voor', 0],
      ['sp-balen', 'voor', 0], ['sp-balen2', 'voor', 0], ['sp-vallen', 'zij', 0], ['sp-vallen', 'zij', 2]];
    x = 20;
    for (const [hd, kant, f] of HD) {
      if (x + b2 > W - 20) { x = 20; y += h2 + 54; }
      vak(g, x, y, b2, h2 + 30);
      M.teken(g, spec(1, { outfit: 'straat' }), { beeld: 'heel', kant, houding: hd, fase: f, x, y, hoogte: h2 });
      label(g, hd + (f ? ':' + f : '') + ', ' + kant, x + 6, y + h2 + 22);
      x += b2 + 8;
    }
    y += h2 + 54;
    for (const [hd, kant, uitf] of [['lopen', 'zij', 'straat'], ['rennen', 'zij', 'midden'], ['lopen', 'voor', 'top'], ['rennen', 'achter', 'straat']]) {
      label(g, hd + ' ' + kant + ', acht beelden (240 px)', 20, y + 18, true); y += 26;
      const h3 = 240, b3 = bb(h3);
      for (let f = 0; f < 8; f++) {
        vak(g, 20 + f * (b3 + 6), y, b3, h3);
        g.strokeStyle = '#2c3d47'; g.beginPath(); g.moveTo(20 + f * (b3 + 6), y + h3 * (750 + 32) / 812); g.lineTo(20 + f * (b3 + 6) + b3, y + h3 * (750 + 32) / 812); g.stroke();
        M.teken(g, spec(1, { outfit: uitf }), { beeld: 'heel', kant, houding: hd, fase: f, x: 20 + f * (b3 + 6), y, hoogte: h3 });
      }
      y += h3 + 16;
    }
    // klein
    label(g, 'Klein: hele man 128 en 96 px, rondje 48 px', 20, y + 18, true); y += 30;
    x = 20;
    for (const t of [0, 1, 2, 3, 4]) {
      for (const kant of ['voor', 'zij']) { M.teken(g, spec(t, { outfit: ['straat', 'straat', 'midden', 'top', 'top'][t] }), { beeld: 'heel', kant, x, y, hoogte: 128 }); x += 58; }
      M.teken(g, spec(t, { outfit: ['straat', 'straat', 'midden', 'top', 'top'][t] }), { beeld: 'heel', kant: 'voor', x, y: y + 32, hoogte: 96 }); x += 48;
      g.save(); g.beginPath(); g.arc(x + 24, y + 64, 24, 0, Math.PI * 2); g.clip(); g.fillStyle = '#243642'; g.fillRect(x, y + 40, 48, 48);
      M.teken(g, spec(t), { beeld: 'hoofd', x, y: y + 40, hoogte: 48 }); g.restore();
      x += 70;
    }
    y += 140;
    const uit = document.createElement('canvas'); uit.width = W; uit.height = y;
    uit.getContext('2d').drawImage(d, 0, 0);
    return { png: uit.toDataURL('image/png'), fouten: M.fouten };
  };

  window.meet = function () {
    const d = document.createElement('canvas'); d.width = 230; d.height = 520;
    const g = d.getContext('2d');
    const klaar = () => g.getImageData(0, 0, 1, 1);
    const uit = {};
    for (const o of ['straat', 'midden', 'top']) for (const kant of ['voor', 'zij']) {
      M.teken(g, spec(2, { outfit: o }), { beeld: 'heel', kant, hoogte: 520 });
      const t0 = performance.now();
      for (let i = 0; i < 10; i++) { g.clearRect(0, 0, 230, 520); M.teken(g, spec(i % 5 === 1 ? 0 : (i % 5) - (i % 5) % 2, { outfit: o }), { beeld: 'heel', kant, hoogte: 520 }); klaar(); }
      uit[o + '-' + kant] = Math.round((performance.now() - t0) / 10 * 10) / 10;
    }
    const t1 = performance.now();
    for (let i = 0; i < 16; i++) { M.teken(g, spec(0), { beeld: 'heel', kant: 'zij', houding: 'rennen', fase: i % 8, hoogte: 192 }); klaar(); }
    uit['rennen-192'] = Math.round((performance.now() - t1) / 16 * 10) / 10;
    return uit;
  };
}

async function main() {
  const klad = path.join(require('os').tmpdir(), 'ow-persoon-lijf-blad');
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
  try {
    const r = await page.evaluate(() => window.maakBlad());
    const uit = path.join(UIT, 'persoon-6-lichaam.png');
    fs.mkdirSync(path.dirname(uit), { recursive: true });
    fs.writeFileSync(uit, Buffer.from(r.png.split(',')[1], 'base64'));
    console.log('geschreven:', uit, 'snitten:', snitten.join(' ') || '-');
    if (r.fouten.length) console.log('fouten in snitten:', JSON.stringify(r.fouten.slice(0, 10)));
    if (args.includes('--meet')) console.log('ms per tekening:', JSON.stringify(await page.evaluate(() => window.meet())));
  } catch (e) { console.error(e); process.exitCode = 1; }
  if (fouten.length) { console.error(fouten.join('\n')); process.exitCode = 1; }
  await browser.close();
}
main();
