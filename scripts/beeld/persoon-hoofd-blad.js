'use strict';
// Proefblad van het hoofd van de man (PC1): node scripts/beeld/persoon-hoofd-blad.js [--uit map] [--meet]
//   docs/revamp/bouw/beeld/persoon-6-hoofd.png: vijf leeftijden van voren en in profiel op 400 px, littekens en tatoeages,
//   zes snitten, vier baarden en zes huidskleuren op 150 en 48 px.
// Tekent alleen het hoofd (man-hoofd.js, man-haar.js) met een eenvoudig donker shirt eronder, zodat het blad niet afhangt van
// het lichaam en de kleding van anderen. Headless Chrome via Playwright.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const args = process.argv.slice(2);
const arg = (n, std) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : std; };
const UIT = arg('--uit', path.join(ROOT, 'docs/revamp/bouw/beeld'));
const BESTANDEN = ['gedeeld/persoon/leeftijd.js', 'public/klik/src/persoon/man/man-kern.js', 'public/klik/src/persoon/man/man-hoofd.js',
  'public/klik/src/persoon/man/man-haar.js'];

function bladScript() {
  /* eslint-disable no-undef */
  const M = OW.Man, K = M.k;
  const ACHTER = '#0E161B', VAK = '#152129', TEKST = '#AAB7BC', KOP = '#EEF0EA';
  const vak = (g, x, y, b, h) => { g.fillStyle = VAK; g.fillRect(x, y, b, h); };
  const label = (g, t, x, y, kop) => { g.fillStyle = kop ? KOP : TEKST; g.font = (kop ? '600 17px ' : '13px ') + 'DejaVu Sans, sans-serif'; g.fillText(t, x, y); };
  function context(spec, g) {
    const s = M.normaal(spec), L = M.LEEFTIJD[s.trap];
    const T = K.haarTonen;
    return { spec: s, L, trap: s.trap, huid: M.HUID[s.huid], haar: T(s.haar.kleur, L.grijs),
      haarSlaap: T(s.haar.kleur, Math.min(0.85, L.grijs + L.slaap * 0.35)), baard: T(s.haar.kleur, Math.min(0.52, L.grijs * 0.6 + L.slaap * 0.12)),
      fijn: K.schaal(g), px: 1 / K.schaal(g) };
  }
  // een eenvoudig donker shirt, zodat de nek ergens in valt
  function shirt(g, c, profiel) {
    const t = K.tonen('#24272c');
    const p = profiel ? K.glad([[-22, 132], [6, 128], [40, 136], [60, 170], [60, 240], [-50, 240], [-48, 170]], false, 1)
      : K.glad([[-30, 134], [-12, 140], [12, 140], [30, 134], [70, 150], [96, 190], [100, 240], [-100, 240], [-96, 190], [-70, 150]], false, 1);
    K.vorm(g, p, t, { kern: 0.72, rand: 2 });
  }
  const tijden = [];
  function hoofd(g, spec, x, y, h, profiel, kader, extra) {
    const kd = kader || (profiel ? [-58, -16, 124, 164] : [-66, -16, 132, 164]);
    const sch = h / kd[3], b = kd[2] * sch;
    g.save(); g.beginPath(); g.rect(x, y, b, h); g.clip();
    g.translate(x - kd[0] * sch, y - kd[1] * sch); g.scale(sch, sch);
    const c = context(spec, g);
    const t0 = performance.now();
    if (profiel === 'achter') { shirt(g, c, false); M.hoofdAchter(g, c); }
    else if (profiel) { c.kant = 'zij'; M.nekProfiel(g, c); shirt(g, c, true); M.hoofdProfiel(g, c); } else { M.nekVoor(g, c, 150); shirt(g, c, false); M.hoofdVoor(g, c); }
    if (extra) extra(g, c);
    g.getImageData(0, 0, 1, 1);
    tijden.push({ h, ms: performance.now() - t0 });
    g.restore();
    return b;
  }
  const LT = ['begin twintig', 'rond dertig', 'rond veertig', 'rond vijftig', 'rond zestig'];
  const basis = { huid: 'h05', haar: { snit: 'scheiding', kleur: 'donkerbruin' }, baard: 'stoppels' };

  window.maak = function () {
    const W = 1780, H = 2800;
    const d = document.createElement('canvas'); d.width = W; d.height = H;
    const g = d.getContext('2d', { willReadFrequently: false });
    g.fillStyle = ACHTER; g.fillRect(0, 0, W, H);
    let y = 20;
    label(g, 'Het hoofd: vijf leeftijden uit de rang, van voren (400 px). Zelfde snit en stoppels, bij zestig een korte baard', 20, y + 18, true); y += 32;
    const bv = 132 * 400 / 164;
    for (let i = 0; i < 5; i++) {
      const x = 20 + i * (bv + 14);
      vak(g, x, y, bv, 400);
      hoofd(g, Object.assign({}, basis, { leeftijd: i, baard: i === 4 ? 'kort' : 'stoppels' }), x, y, 400, false);
      label(g, LT[i], x + 6, y + 420);
    }
    y += 440;
    label(g, 'In profiel (400 px)', 20, y + 18, true); y += 32;
    const bp = 124 * 400 / 164;
    for (let i = 0; i < 5; i++) {
      const x = 20 + i * (bv + 14);
      vak(g, x, y, bv, 400);
      hoofd(g, Object.assign({}, basis, { leeftijd: i, baard: i === 4 ? 'kort' : 'stoppels' }), x + (bv - bp) / 2, y, 400, true);
      label(g, LT[i], x + 6, y + 420);
    }
    y += 440;
    // kenmerken
    label(g, 'Littekens en een tatoeage in de hals (220 px)', 20, y + 18, true); y += 32;
    const km = [
      [{ soort: 'litteken', plek: 'wenkbrauw' }], [{ soort: 'litteken', plek: 'wang' }], [{ soort: 'litteken', plek: 'lip' }], [{ soort: 'litteken', plek: 'kin' }],
      [{ soort: 'tattoo', plek: 'nek', motief: 'zwaluw' }], [{ soort: 'tattoo', plek: 'nek', motief: 'schedel' }], [{ soort: 'tattoo', plek: 'nek', motief: 'roos' }],
      [{ soort: 'tattoo', plek: 'nek', motief: 'ster' }, { soort: 'tattoo', plek: 'traan' }, { soort: 'litteken', plek: 'wang' }],
    ];
    const kn = ['litteken wenkbrauw', 'litteken wang', 'litteken lip', 'litteken kin', 'hals zwaluw', 'hals schedel', 'hals roos', 'ster, traan, wang'];
    const b2 = 132 * 220 / 164;
    km.forEach((k, i) => {
      const x = 20 + i * (b2 + 12);
      vak(g, x, y, b2, 220);
      hoofd(g, Object.assign({}, basis, { leeftijd: 1, haar: { snit: 'opgeschoren', kleur: 'zwart' }, huid: i % 2 ? 'h04' : 'h07', kenmerken: k }), x, y, 220, false);
      label(g, kn[i], x + 4, y + 238);
    });
    y += 258;
    // snitten, baarden, huidskleuren op 150 en 48
    const rij = (titel, lijst, maak) => {
      label(g, titel, 20, y + 18, true); y += 32;
      const b3 = 132 * 150 / 164;
      lijst.forEach((n, i) => {
        const x = 20 + i * (b3 + 66);
        vak(g, x, y, b3, 150);
        hoofd(g, maak(n), x, y, 150, false);
        const cx = x + b3 + 10, cy = y + 50;
        g.save(); g.beginPath(); g.arc(cx + 24, cy + 24, 24, 0, Math.PI * 2); g.clip();
        g.fillStyle = '#243642'; g.fillRect(cx, cy, 48, 48);
        hoofd(g, maak(n), cx, cy, 48, false, [-62, -12, 124, 124]);
        g.restore();
        g.strokeStyle = '#3A4F5C'; g.beginPath(); g.arc(cx + 24, cy + 24, 24.5, 0, Math.PI * 2); g.stroke();
        label(g, n, x + 4, y + 168);
      });
      y += 188;
    };
    rij('Snitten (rond dertig, 150 px en rondje 48 px); fadelijn en knot zijn nieuw', ['opgeschoren', 'millimeter', 'achterover', 'scheiding', 'kaal', 'krul', 'fadelijn', 'knot'],
      (n) => Object.assign({}, basis, { leeftijd: 1, haar: { snit: n, kleur: 'donkerbruin' }, baard: 'glad' }));
    rij('Baarden (rond veertig); ring en vol zijn nieuw', ['glad', 'stoppels', 'kort', 'snor', 'ring', 'vol'],
      (n) => Object.assign({}, basis, { leeftijd: 2, haar: { snit: 'opgeschoren', kleur: 'zwart' }, baard: n }));
    rij('Zes huidskleuren (rond dertig)', ['h02', 'h04', 'h05', 'h07', 'h09', 'h11'],
      (n) => Object.assign({}, basis, { leeftijd: 1, huid: n, haar: { snit: n >= 'h09' ? 'krul' : 'opgeschoren', kleur: n >= 'h07' ? 'zwart' : 'donkerbruin' }, baard: 'stoppels' }));
    rij('Vier haarkleuren (rond vijftig: grijs aan de slapen)', ['zwart', 'donkerbruin', 'bruin', 'blond'],
      (n) => Object.assign({}, basis, { leeftijd: 3, haar: { snit: 'achterover', kleur: n }, baard: 'kort' }));
    // van achteren, de open mond en het haar onder een hoofddeksel
    label(g, 'Van achteren (rond dertig en zestig), de open mond voor een grill, en het haar onder een hoofddeksel (150 px)', 20, y + 18, true); y += 32;
    const b4 = 132 * 150 / 164;
    const extra = [
      ['achter, scheiding', { leeftijd: 1, haar: { snit: 'scheiding', kleur: 'donkerbruin' } }, 'achter'],
      ['achter, opgeschoren', { leeftijd: 0, haar: { snit: 'opgeschoren', kleur: 'zwart' } }, 'achter'],
      ['achter, zestig', { leeftijd: 4, haar: { snit: 'achterover', kleur: 'donkerbruin' } }, 'achter'],
      ['mond open', { leeftijd: 1, baard: 'stoppels' }, false, (g2, c) => M.mondOpen(g2, c)],
      ['mond open, baard', { leeftijd: 3, baard: 'kort' }, false, (g2, c) => M.mondOpen(g2, c)],
      ['pet (band 26)', { leeftijd: 1, haar: { snit: 'krul', kleur: 'zwart' }, hoed: { soort: 'pet', band: 26, top: 2 } }, false],
      ['hoed (band 18)', { leeftijd: 3, haar: { snit: 'achterover', kleur: 'donkerbruin' }, hoed: { soort: 'hoed', band: 18, top: 2.5 } }, false],
      ['muts opzij', { leeftijd: 1, haar: { snit: 'achterover', kleur: 'donkerbruin' }, hoed: { soort: 'muts', band: 34, top: 1.5 } }, true],
    ];
    extra.forEach(([naam, sp, prof, fn], i) => {
      const x = 20 + i * (b4 + 12);
      vak(g, x, y, b4, 150);
      const spec = Object.assign({}, basis, sp);
      const hoed = spec.hoed; delete spec.hoed;
      hoofd(g, spec, x, y, 150, prof, null, (g2, c) => { if (fn) fn(g2, c); });
      if (hoed) {
        // het haar onder de hoed: opnieuw tekenen met c.hoed, met een grijze band als stand-in voor het hoofddeksel van PC8
        g.save(); g.beginPath(); g.rect(x, y, b4, 150); g.clip();
        const kd = prof ? [-58, -16, 124, 164] : [-66, -16, 132, 164], sch = 150 / kd[3];
        g.translate(x - kd[0] * sch, y - kd[1] * sch); g.scale(sch, sch);
        const c = context(spec, g); c.hoed = hoed;
        g.fillStyle = VAK; g.fillRect(-70, -20, 140, 180);
        if (prof) { c.kant = 'zij'; M.nekProfiel(g, c); shirt(g, c, true); M.hoofdProfiel(g, c); } else { M.nekVoor(g, c, 150); shirt(g, c, false); M.hoofdVoor(g, c); }
        g.fillStyle = 'rgba(70,78,88,0.9)';
        g.beginPath(); g.moveTo(-44, hoed.band + 2); g.quadraticCurveTo(0, -hoed.top - 12, 44, hoed.band + 2); g.closePath(); g.fill();
        g.restore();
      }
      label(g, naam, x + 4, y + 168);
    });
    y += 188;
    const uit = document.createElement('canvas'); uit.width = W; uit.height = y;
    uit.getContext('2d').drawImage(d, 0, 0);
    return { png: uit.toDataURL('image/png'), tijden };
  };
}

async function main() {
  const klad = path.join(require('os').tmpdir(), 'ow-persoon-hoofd');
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
  try {
    const r = await page.evaluate(() => window.maak());
    const uit = path.join(UIT, 'persoon-6-hoofd.png');
    fs.mkdirSync(UIT, { recursive: true });
    fs.writeFileSync(uit, Buffer.from(r.png.split(',')[1], 'base64'));
    console.log('geschreven:', uit);
    if (args.includes('--meet')) {
      const per = {};
      for (const t of r.tijden) (per[t.h] = per[t.h] || []).push(t.ms);
      for (const h of Object.keys(per)) { const a = per[h].sort((x, y) => x - y); console.log('hoofd', h, 'px: mediaan', a[a.length >> 1].toFixed(1), 'ms over', a.length); }
    }
  } catch (e) { console.error(e); process.exitCode = 1; }
  if (fouten.length) { console.error(fouten.join('\n')); process.exitCode = 1; }
  await browser.close();
}
main();
