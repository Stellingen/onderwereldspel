'use strict';
// Strips en film van de beweging van de man (B1, 19 december):
//   node scripts/beeld/persoon-beweging.js [--uit map] [--klad map] [--film] [--meet] [--alleen lopen,rennen,...]
//   docs/revamp/bouw/beeld/beweging-lopen.png: lopen, rennen, sluipen (16 beelden, opzij; lopen ook van voren en achter),
//   stilstaan dat leeft en omdraaien, op 20, 40 en 60 in de drie outfits. Per beeld een grondlijn en een lijn door het
//   zwaartepunt; onder elke cyclus de beelden over elkaar op de plek waar ze in de wereld staan (de man loopt naar links,
//   zo snel als Persoon.bewegingDuur zegt), met een stip op de voet die staat: blijft de stip op één plek, dan schuift hij niet.
//   Met --film ook beweging-lopen.mp4 (30 beelden per seconde, 720 px hoog).
// Tekent met de echte tekencode (bundel persoon, met de snitten van de kleermakers) in headless Chromium.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const args = process.argv.slice(2);
const arg = (n, std) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : std; };
const UIT = arg('--uit', path.join(ROOT, 'docs/revamp/bouw/beeld'));
const KLAD = arg('--klad', path.join(require('os').tmpdir(), 'ow-beweging'));
const { leesLijst } = require(path.join(ROOT, 'server/lib/bundel.js'));
const BUNDEL = leesLijst(ROOT, path.join(ROOT, 'public/klik/bundels.json')).persoon.js;
// de man en zijn snitten (zoals de bundel), en persoon-sprites.js voor de lus van stilstaan (levenOp)
const BESTANDEN = ['gedeeld/persoon/leeftijd.js'].concat(BUNDEL.filter((f) => f.includes('/persoon/man/')));

function bladScript() {
  /* eslint-disable no-undef */
  const M = OW.Man;
  M.fouten = [];
  const ACHTER = '#0E161B', VAK = '#152129', TEKST = '#AAB7BC', KOP = '#EEF0EA';
  const label = (g, t, x, y, kop) => { g.fillStyle = kop ? KOP : TEKST; g.font = (kop ? '600 17px ' : '12px ') + 'DejaVu Sans, sans-serif'; g.fillText(t, x, y); };
  const OUT = { 0: 'straat', 2: 'midden', 4: 'top' };
  const SNIT = { 0: 'opgeschoren', 2: 'scheiding', 4: 'achterover' };
  const spec = (t) => ({ huid: 'h05', leeftijd: t, outfit: OUT[t], haar: { snit: SNIT[t], kleur: 'donkerbruin' }, baard: t === 4 ? 'kort' : 'stoppels' });
  const LT = { 0: '20', 2: '40', 4: '60' };
  const H = M.houding;
  // een man tekenen met de voeten (vloer, x = 0) op (X, Y), h px hoog (kruin tot vloer)
  const man = (g, t, o, X, Y, h) => {
    const K = M.KADER.heel, s = h / 750;
    // knippen rond de man: zachte details worden ver naar links getekend en alleen hun schaduw komt terug (Man.k.zacht);
    // zonder knippad landt die vorm op een breed blad op een andere man
    g.save(); g.beginPath(); g.rect(X - h * 0.75, Y - h * 1.2, h * 1.5, h * 1.3); g.clip();
    M.teken(g, spec(t), Object.assign({ beeld: 'heel', knip: false, x: X + K[0] * s, y: Y + (K[1] - 750) * s, breedte: K[2] * s, hoogte: K[3] * s }, o));
    g.restore();
  };
  const zwaartepunt = (a) => {
    // grof: romp (taille en borst) zwaar, benen en armen licht
    const p = [[a.taille, 4], [a.borst, 3], [a.kruin, 1], [a.knie.l, 1], [a.knie.r, 1], [a.enkel.l, 0.5], [a.enkel.r, 0.5], [a.elleboog.l, 0.5], [a.elleboog.r, 0.5]];
    let x = 0, w = 0; for (const [q, k] of p) { x += q[0] * k; w += k; } return x / w;
  };
  const NAAM = { lopen: 'lopen', rennen: 'rennen', sluipen: 'sp-sluipen' };

  // Eén cyclus: 16 beelden naast elkaar, daaronder over elkaar in de wereld.
  function cyclus(g, rij, t, kant, x0, y0, h) {
    const hd = NAAM[rij], L = M.LEEFTIJD[t], D = M.houding.duur(hd, L);
    const cel = Math.round(h * ({ lopen: 0.52, rennen: 0.78, sluipen: 0.6 }[rij] || 0.52));
    for (let i = 0; i < 16; i++) {
      const f = i * 0.5, X = x0 + i * cel + cel / 2, Y = y0 + h + 12;
      g.fillStyle = VAK; g.fillRect(x0 + i * cel + 1, y0, cel - 2, h + 22);
      man(g, t, { kant, houding: hd, fase: f, schaduw: false }, X, Y, h);
      const a = M.ankers(t, kant, hd, f), s = h / 750;
      g.strokeStyle = 'rgba(120,200,255,0.5)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x0 + i * cel + 1, Y + 0.5); g.lineTo(x0 + (i + 1) * cel - 1, Y + 0.5); g.stroke();
      const zx = X + zwaartepunt(a) * s;
      g.strokeStyle = 'rgba(255,170,60,0.55)'; g.beginPath(); g.moveTo(zx, y0 + 4); g.lineTo(zx, Y); g.stroke();
      label(g, String(f), x0 + i * cel + 4, y0 + 13);
    }
    // in de wereld: hij loopt naar links, pas per cyclus
    if (kant !== 'zij') return h + 30;
    const yW = y0 + h + 34, s = h / 750, X0 = x0 + 16 * cel - cel;
    g.fillStyle = VAK; g.fillRect(x0, yW, 16 * cel, h + 26);
    for (let i = 0; i < 16; i++) {
      const f = i * 0.5, dx = -D.pas * (f / 8) * s * 1.0;
      g.save(); g.globalAlpha = i % 4 === 0 ? 0.8 : 0.22;
      man(g, t, { kant, houding: hd, fase: f, schaduw: false }, X0 + dx, yW + h + 12, h);
      g.restore();
      const a = M.ankers(t, kant, hd, f);
      for (const k of ['l', 'r']) {
        const z = a.zool[k];
        if (z[1] > 744) {   // deze voet staat op de vloer
          g.fillStyle = k === 'l' ? '#ffcf4a' : '#59d0ff';
          g.beginPath(); g.arc(X0 + dx + z[0] * s, yW + h + 12 + (z[1] - 750) * s + (k === 'l' ? 3 : 7), 2.2, 0, 7); g.fill();
        }
      }
    }
    g.strokeStyle = 'rgba(120,200,255,0.5)'; g.beginPath(); g.moveTo(x0, yW + h + 12.5); g.lineTo(x0 + 16 * cel, yW + h + 12.5); g.stroke();
    label(g, `in de wereld: ${Math.round(D.pas)} eenheden per cyclus van ${Math.round(D.duur)} ms; stippen = voet op de vloer (geel zijn links, blauw zijn rechts)`, x0 + 8, yW + 16);
    return 2 * h + 62;
  }

  window.maakStrip = function (wat) {
    const W = 3640, d = document.createElement('canvas'); d.width = W; d.height = wat.hoogte || 4200;
    const g = d.getContext('2d');
    g.fillStyle = ACHTER; g.fillRect(0, 0, W, d.height);
    let y = 16;
    const h = 290;
    for (const rij of wat.cycli) {
      for (const t of wat.leeftijden) {
        label(g, `${rij}, ${LT[t]} jaar, ${OUT[t]}, opzij`, 16, y + 16, true); y += 24;
        y += cyclus(g, rij, t, 'zij', 16, y, h) + 12;
      }
      for (const kant of wat.kanten || []) {
        label(g, `${rij}, 40 jaar, ${kant}`, 16, y + 16, true); y += 24;
        y += cyclus(g, rij, 2, kant, 16, y, h) + 12;
      }
    }
    if (wat.leven) {
      label(g, 'Stilstaan dat leeft (380 px): rust, ingeademd, knipper, gewicht op links; daaronder rust en ingeademd over elkaar', 16, y + 16, true); y += 24;
      let x = 16;
      const hh = 380, cel = 190;
      for (const t of [0, 2, 4]) {
        for (const f of [0, 2, 5, 6]) {
          g.fillStyle = VAK; g.fillRect(x, y, cel - 4, hh + 30);
          man(g, t, { kant: 'voor', houding: 'staan', fase: f }, x + cel / 2, y + hh + 16, hh);
          const a = M.ankers(t, 'voor', 'staan', f), s = hh / 750;
          g.strokeStyle = 'rgba(255,170,60,0.5)'; g.beginPath(); g.moveTo(x + cel / 2 + zwaartepunt(a) * s, y); g.lineTo(x + cel / 2 + zwaartepunt(a) * s, y + hh + 16); g.stroke();
          g.strokeStyle = 'rgba(120,200,255,0.5)'; g.beginPath(); g.moveTo(x, y + hh + 16.5); g.lineTo(x + cel - 4, y + hh + 16.5); g.stroke();
          x += cel;
        }
        x += 20;
      }
      y += hh + 40;
      // hoeveel ademen verschuift (eenheden): schouders, kruin
      const r0 = M.ankers(2, 'voor', 'staan', 0), r2 = M.ankers(2, 'voor', 'staan', 2);
      label(g, `ademen: schouders ${(r0.schouder.l[1] - r2.schouder.l[1]).toFixed(1)} eenheden omhoog en ${(r2.schouder.l[0] - r0.schouder.l[0]).toFixed(1)} breder per kant; het hoofd 0,8 (de man is 750)`, 16, y + 14);
      y += 30;
    }
    if (wat.draai) {
      label(g, 'Omdraaien (360 px): voor, zij, achter, en de overgangen die Persoon.draai maakt (smaller en vervagen)', 16, y + 16, true); y += 24;
      let x = 16;
      const hh = 360, cel = 170;
      for (const t of [0, 2, 4]) {
        for (const kant of ['voor', 'zij', 'achter']) {
          g.fillStyle = VAK; g.fillRect(x, y, cel - 4, hh + 30);
          man(g, t, { kant }, x + cel / 2, y + hh + 16, hh);
          x += cel;
        }
        x += 20;
      }
      y += hh + 40;
    }
    const uit = document.createElement('canvas'); uit.width = W; uit.height = y;
    uit.getContext('2d').drawImage(d, 0, 0);
    return { png: uit.toDataURL('image/png'), fouten: M.fouten };
  };

  // Film: drie mannen naast elkaar (20 straat, 40 midden, 60 top), 1280 × 720. Per beeld van de film de beelden die het spel
  // zou tonen (16 per cyclus, op tijd), en de vloer schuift mee zodat je ziet dat de voet stil staat.
  const SCENES = [
    { naam: 'lopen', hd: 'lopen', kant: 'zij', ms: 4200 },
    { naam: 'lopen van voren', hd: 'lopen', kant: 'voor', ms: 2400 },
    { naam: 'rennen', hd: 'rennen', kant: 'zij', ms: 2800 },
    { naam: 'sluipen', hd: 'sp-sluipen', kant: 'zij', ms: 3400 },
    { naam: 'stilstaan', leven: true, ms: 4800 },
    { naam: 'omdraaien', draai: true, ms: 2400 },
  ];
  window.filmDuur = () => SCENES.reduce((s, x) => s + x.ms, 0);
  const film = document.createElement('canvas'); film.width = 1280; film.height = 720;
  const fg = film.getContext('2d');
  const bitm = new Map();
  const levenBeeld = (t, f) => {
    const sl = t + '|' + f;
    if (!bitm.has(sl)) { const c = document.createElement('canvas'); c.width = 400; c.height = 640; man(c.getContext('2d'), t, { kant: 'voor', houding: 'staan', fase: f }, 200, 610, 560); bitm.set(sl, c); }
    return bitm.get(sl);
  };
  const kantBeeld = (t, kant) => {
    const sl = t + '|k|' + kant;
    if (!bitm.has(sl)) { const c = document.createElement('canvas'); c.width = 400; c.height = 640; man(c.getContext('2d'), t, { kant }, 200, 610, 560); bitm.set(sl, c); }
    return bitm.get(sl);
  };
  window.filmBeeld = function (ms) {
    const g = fg;
    g.fillStyle = ACHTER; g.fillRect(0, 0, 1280, 720);
    let t0 = 0, sc = SCENES[SCENES.length - 1];
    for (const s of SCENES) { if (ms < t0 + s.ms) { sc = s; break; } t0 += s.ms; }
    const t = ms - t0;
    label(g, sc.naam + '  ·  20, 40 en 60 jaar  ·  straat, midden, top', 24, 36, true);
    const Y = 670, h = 560;
    [0, 2, 4].forEach((lt, i) => {
      const X = 240 + i * 400;
      g.fillStyle = '#1a2830'; g.fillRect(X - 190, Y, 380, 3);
      if (sc.hd) {
        const L = M.LEEFTIJD[lt], D = M.houding.duur(sc.hd, L);
        const f = Math.floor(((t / D.duur) % 1) * 16) * 0.5;
        // de vloer schuift onder hem door (opzij), streepjes op de vloer
        if (sc.kant === 'zij') {
          const v = D.pas / D.duur * h / 750, off = (t * v) % 60;
          g.fillStyle = '#2c3e48'; for (let x = -240; x < 240; x += 60) { const xx = X + x + off; if (xx > X - 190 && xx < X + 190) g.fillRect(xx, Y + 6, 22, 3); }
        }
        g.save(); g.beginPath(); g.rect(X - 195, 40, 390, 680); g.clip();
        man(g, lt, { kant: sc.kant, houding: sc.hd, fase: f }, X, Y, h);
        g.restore();
      } else if (sc.leven) {
        const l = OW.Persoon && OW.Persoon.levenOp ? OW.Persoon.levenOp(t + 2400) : { a: 'leven:0', b: 'leven:1', t: 0 };
        const fa = [0, 2, 5, 6][+l.a.split(':')[1]], fb = [0, 2, 5, 6][+l.b.split(':')[1]];
        g.drawImage(levenBeeld(lt, fa), X - 200, Y - 610);
        if (l.t > 0.02 && fb !== fa) { g.globalAlpha = l.t; g.drawImage(levenBeeld(lt, fb), X - 200, Y - 610); g.globalAlpha = 1; }
      } else if (sc.draai) {
        const kanten = ['voor', 'zij', 'achter', 'voor'], stuk = sc.ms / 3, k = Math.min(2, Math.floor(t / stuk)), u0 = (t - k * stuk) / 260;
        const A = kantBeeld(lt, kanten[k]), B = kantBeeld(lt, kanten[k + 1]);
        const zet = (bron, sx, a) => { if (a <= 0.01) return; g.save(); g.globalAlpha = Math.min(1, a); g.translate(X, 0); g.scale(sx, 1); g.drawImage(bron, -200, Y - 610); g.restore(); };
        if (u0 >= 1) zet(B, 1, 1);
        else { const u = u0 < 0.5 ? 4 * u0 * u0 * u0 : 1 - Math.pow(-2 * u0 + 2, 3) / 2; zet(A, 1 - 0.22 * Math.min(1, u * 1.6), 1 - Math.min(1, u * 1.5)); zet(B, 0.8 + 0.2 * u, Math.min(1, Math.max(0, u * 1.6 - 0.2))); }
      }
    });
    return film.toDataURL('image/jpeg', 0.9);
  };

  window.meet = function () {
    // tekentijd van één beeld van de man op spritemaat (wat vooraf bouwt), per cyclus
    const d = document.createElement('canvas'); d.width = 200; d.height = 300;
    const g = d.getContext('2d'), uit = {};
    for (const hd of ['lopen', 'rennen', 'sp-sluipen']) {
      const t1 = performance.now();
      for (let i = 0; i < 16; i++) { g.clearRect(0, 0, 200, 300); man(g, i % 5, { kant: 'zij', houding: hd, fase: i * 0.5 }, 100, 290, 192); g.getImageData(0, 0, 1, 1); }
      uit[hd + '-192'] = Math.round((performance.now() - t1) / 16 * 10) / 10;
    }
    return uit;
  };
}

async function main() {
  fs.mkdirSync(KLAD, { recursive: true });
  const html = '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#0E161B">'
    + BESTANDEN.map((f) => `<script src="file://${path.join(ROOT, f)}"></script>`).join('')
    + '<script>OW.Persoon = { manSpec() {}, spec(x) { return x; } };</script>'
    + `<script src="file://${path.join(ROOT, 'public/klik/src/persoon/persoon-sprites.js')}"></script>`
    + `<script>(${bladScript.toString()})()</script></body>`;
  const f = path.join(KLAD, 'blad.html');
  fs.writeFileSync(f, html);
  const browser = await chromium.launch({ args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  const fouten = [];
  page.on('pageerror', (e) => fouten.push(String(e && e.stack || e)));
  page.on('console', (m) => { if (m.type() === 'error') fouten.push(m.text()); });
  await page.goto('file://' + f);
  if (fouten.length) { console.error(fouten.join('\n')); await browser.close(); process.exit(1); }
  try {
    const alleen = arg('--alleen', '');
    const delen = [
      ['beweging-lopen-1', { cycli: ['lopen'], leeftijden: [0, 2, 4], kanten: ['voor', 'achter'] }],
      ['beweging-lopen-2', { cycli: ['rennen', 'sluipen'], leeftijden: [0, 2, 4] }],
      ['beweging-lopen-3', { cycli: [], leeftijden: [], leven: true, draai: true, hoogte: 1200 }],
    ].filter(([n]) => !alleen || alleen.split(',').some((a) => n.endsWith(a)));
    const pngs = [];
    for (const [naam, wat] of delen) {
      const r = await page.evaluate((w) => window.maakStrip(w), wat);
      const p = path.join(KLAD, naam + '.png');
      fs.writeFileSync(p, Buffer.from(r.png.split(',')[1], 'base64'));
      pngs.push(p);
      console.log('geschreven:', p);
      if (r.fouten.length) console.log('fouten in snitten:', JSON.stringify(r.fouten.slice(0, 6)));
    }
    if (!alleen && pngs.length === 3) {
      // de drie strips onder elkaar in één blad
      const uit = path.join(UIT, 'beweging-lopen.png');
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', pngs[0], '-i', pngs[1], '-i', pngs[2], '-filter_complex',
        '[0][1][2]vstack=inputs=3', uit]);
      console.log('geschreven:', uit);
    }
    if (args.includes('--meet')) console.log('ms per beeld (192 px):', JSON.stringify(await page.evaluate(() => window.meet())));
    if (args.includes('--film')) {
      const dir = path.join(KLAD, 'film'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
      const duur = await page.evaluate(() => window.filmDuur());
      const n = Math.min(600, Math.floor(duur / 1000 * 30));
      for (let i = 0; i < n; i++) {
        const j = await page.evaluate((ms) => window.filmBeeld(ms), i * 1000 / 30);
        fs.writeFileSync(path.join(dir, String(i).padStart(4, '0') + '.jpg'), Buffer.from(j.split(',')[1], 'base64'));
      }
      const mp4 = path.join(UIT, 'beweging-lopen.mp4');
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(dir, '%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-movflags', '+faststart', mp4]);
      console.log('geschreven:', mp4, n, 'beelden');
    }
  } catch (e) { console.error(e); process.exitCode = 1; }
  if (fouten.length) { console.error(fouten.join('\n')); process.exitCode = 1; }
  await browser.close();
}
main();
