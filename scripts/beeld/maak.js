'use strict';
// Maakt alle sfeerbeelden van de site (M5-04): node scripts/beeld/maak.js [--kijk] [--geen-jpg]
//   --kijk      schrijft voorbeelden op 1440 en 390 naar de map in BEELD_KIJK (standaard os.tmpdir()/ow-beeld)
//   --geen-jpg  slaat deelbeelden, banners en het overzicht over
// Rasteren gaat met de lokale Chrome (headless); niets komt van internet.
const fs = require('fs');
const path = require('path');
const os = require('os');
const zlib = require('zlib');
const { execFileSync } = require('child_process');
const { aantalElementen } = require('./bouwdoos');
const start = require('./start');
const tabs = require('./tabs');

const ROOT = path.resolve(__dirname, '../..');
const UIT = path.join(ROOT, 'public/site/beeld');
const OVERZICHT = path.join(ROOT, 'docs/revamp/bouw/beeld/site-sfeer.png');
const KIJK = process.env.BEELD_KIJK || path.join(os.tmpdir(), 'ow-beeld');
const arg = new Set(process.argv.slice(2));
const CHROME = process.env.CHROME || 'google-chrome';

function schrijf(naam, inhoud) {
  fs.mkdirSync(path.dirname(path.join(UIT, naam)), { recursive: true });
  fs.writeFileSync(path.join(UIT, naam), inhoud);
}

function foto(html, b, h, png) {
  const f = path.join(KIJK, `_${path.basename(png, '.png')}.html`);
  fs.writeFileSync(f, html);
  execFileSync(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--disable-component-update',
    '--no-first-run', '--disable-background-networking', '--disable-sync', '--no-default-browser-check', '--force-device-scale-factor=1', '--virtual-time-budget=4000', `--window-size=${b},${h}`, `--screenshot=${png}`, 'file://' + f],
  { stdio: 'ignore', timeout: 120000 });
}
// JPEG; voor deelbeelden zakt de kwaliteit tot het bestand onder de grens blijft (ontwerp 08 §6.2: ≤ 80 KB)
function jpg(png, uit, max = 78 * 1024) {
  for (let q = 84; q >= 50; q -= 4) {
    execFileSync('convert', [png, '-strip', '-sampling-factor', '4:2:0', '-interlace', 'JPEG', '-quality', String(q), uit]);
    if (fs.statSync(uit).size <= max) return;
  }
}

// --------------------------------------------------------------- openingsbeeld
require('./bouwdoos').precisie(1);
const lagen = start.LAGEN.map(([naam, f]) => ({ naam, t: f() }));
lagen.forEach((l, i) => schrijf(`start-${i + 1}-${l.naam}.svg`, l.t.svg(' preserveAspectRatio="xMidYMax slice"')));
// één bestand met alle lagen onder elkaar en een <view> per laag (één verzoek)
const STAP = start.H + 100;
{
  let defs = '', body = '', views = '';
  lagen.forEach((l, i) => {
    defs += l.t.defs.join('');
    views += `<view id="${l.naam}" viewBox="0 ${i * STAP} ${start.B} ${start.H}" preserveAspectRatio="xMidYMax slice"/>`;
    body += `<g transform="translate(0 ${i * STAP})">${l.t.inhoud()}</g>`;
  });
  const { optimaliseer } = require('./bouwdoos');
  schrijf('start-lagen.svg', optimaliseer(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${start.B} ${start.H}" preserveAspectRatio="xMidYMax slice"><defs>${defs}</defs>${views}${body}</svg>`));
  schrijf('start.svg', optimaliseer(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${start.B} ${start.H}" preserveAspectRatio="xMidYMax slice"><defs>${defs}</defs>${lagen.map((l) => l.t.inhoud()).join('')}</svg>`));
}

// --------------------------------------------------------------- tabs
// de Pixelstad staat niet op de site (besluit eigenaar 12 dec, STIJL.md): zijn tabbeeld en deelbeeld worden niet gemaakt
const OP_SITE = Object.keys(tabs.TABS).filter((n) => n !== 'pixelstad');
for (const naam of OP_SITE) schrijf(`tab-${naam}.svg`, tabs.TABS[naam]().svg(' preserveAspectRatio="xMidYMid slice"'));

// --------------------------------------------------------------- groottes
const rijen = [];
for (const f of fs.readdirSync(UIT).sort()) {
  if (!/^(start|tab)-.*\.svg$|^start\.svg$/.test(f)) continue;
  const buf = fs.readFileSync(path.join(UIT, f));
  rijen.push([f, buf.length, zlib.gzipSync(buf, { level: 9 }).length, zlib.brotliCompressSync(buf).length, aantalElementen(buf.toString())]);
}

const stapel = (bron, b, h) => `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#05080f}.h{position:relative;width:${b}px;height:${h}px;overflow:hidden}.h img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 100%}</style><div class="h">${start.LAGEN.map(([n]) => `<img src="${bron}#${n}">`).join('')}</div>`;
const tabHtml = (naam, b, h) => `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#05080f}img{display:block;width:${b}px;height:${h}px;object-fit:cover;object-position:50% 50%}</style><img src="${UIT}/tab-${naam}.svg">`;

if (arg.has('--kijk')) {
  fs.mkdirSync(KIJK, { recursive: true });
  foto(stapel(`${UIT}/start-lagen.svg`, 1440, 800), 1440, 800, path.join(KIJK, 'start-1440.png'));
  foto(stapel(`${UIT}/start-lagen.svg`, 390, 700), 390, 700, path.join(KIJK, 'start-390.png'));
  for (const naam of OP_SITE) {
    if (process.env.ALLEEN && !process.env.ALLEEN.split(',').includes(naam)) continue;
    foto(tabHtml(naam, 1440, 617), 1440, 617, path.join(KIJK, `tab-${naam}-1440.png`));
    foto(tabHtml(naam, 390, 260), 390, 260, path.join(KIJK, `tab-${naam}-390.png`));
  }
}

if (!arg.has('--geen-jpg')) {
  fs.mkdirSync(KIJK, { recursive: true });
  const font = path.join(ROOT, 'public/fonts/schibsted-grotesk-latin-600-normal.woff2');
  const TABNAAM = { spel: 'Spel', klussen: 'Klussen', casino: 'Casino', families: 'Families', lidmaatschap: 'Lidmaatschap', verhaal: 'Verhaal', hulp: 'Hulp' };
  // het woordmerk zelf (boog plus letters in Big Shoulders Display als paden) uit het ene sprite; tabnaam in Big Shoulders Text
  const sub = path.join(ROOT, 'public/fonts/big-shoulders-text-latin-800-normal.woff2');
  const sprite = fs.readFileSync(path.join(ROOT, 'public/klik/src/ui/iconen.svg'), 'utf8');
  const merkStijl = sprite.match(/<style>[\s\S]*?<\/style>/)[0];
  const merkSym = sprite.match(/<symbol id="logo-woord" [\s\S]*?<\/symbol>/)[0];
  const merkLetters = sprite.match(/<defs><path id="logo-letters"[\s\S]*?<\/defs>/)[0];
  const merk = `<svg class="m" viewBox="${merkSym.match(/viewBox="([^"]+)"/)[1]}" aria-label="Onderwereld">${merkStijl}${merkLetters}${merkSym.replace(/^<symbol[^>]*>|<\/symbol>$/g, '')}</svg>`;
  const og = (beeld, tabnaam) => `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:S;src:url(${font})}@font-face{font-family:T;src:url(${sub})}html,body{margin:0}
.o{position:relative;width:1200px;height:630px;overflow:hidden;background:#05080f;color:#EEF0EA;--messing-lijn:#E9B949}
.o>img,.o>.h{position:absolute;inset:0;width:100%;height:100%}.o img{object-fit:cover;object-position:50% 100%}
.band{position:absolute;left:0;right:0;bottom:0;height:120px;background:rgba(10,17,21,.92);display:flex;align-items:center;gap:28px;padding:0 48px;box-shadow:0 -1px 0 rgba(233,185,73,.35)}
.m{display:block;height:52px;width:349px;color:#EEF0EA;flex:none}.t{font:800 36px/1 T,sans-serif;text-transform:uppercase;letter-spacing:1px;color:#E9B949;padding-left:28px;border-left:2px solid rgba(238,240,234,.25)}</style>
<div class="o">${beeld}<div class="band">${merk}${tabnaam ? `<span class="t">${tabnaam}</span>` : ''}</div></div>`;
  const startBeeld = `<div class="h">${start.LAGEN.map(([n]) => `<img src="${UIT}/start-lagen.svg#${n}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 100%">`).join('')}</div>`;
  foto(og(startBeeld, ''), 1200, 630, path.join(KIJK, 'og-algemeen.png'));
  jpg(path.join(KIJK, 'og-algemeen.png'), path.join(UIT, 'og/og-algemeen.jpg'));
  for (const [naam, tn] of Object.entries(TABNAAM)) {
    foto(og(`<img src="${UIT}/tab-${naam}.svg" style="object-position:50% 50%">`, tn), 1200, 630, path.join(KIJK, `og-${naam}.png`));
    jpg(path.join(KIJK, `og-${naam}.png`), path.join(UIT, `og/og-${naam}.jpg`));
  }
  foto(stapel(`${UIT}/start-lagen.svg`, 1500, 500), 1500, 500, path.join(KIJK, 'banner-1500x500.png'));
  jpg(path.join(KIJK, 'banner-1500x500.png'), path.join(UIT, 'banner-1500x500.jpg'), 120 * 1024);
  foto(stapel(`${UIT}/start-lagen.svg`, 1600, 686), 1600, 686, path.join(KIJK, 'banner-1600x686.png'));
  jpg(path.join(KIJK, 'banner-1600x686.png'), path.join(UIT, 'banner-1600x686.jpg'), 140 * 1024);
  for (const f of fs.readdirSync(path.join(UIT, 'og')).sort()) rijen.push(['og/' + f, fs.statSync(path.join(UIT, 'og', f)).size, '', '', '']);
  for (const f of ['banner-1500x500.jpg', 'banner-1600x686.jpg']) rijen.push([f, fs.statSync(path.join(UIT, f)).size, '', '', '']);

  // overzicht: openingsbeeld op 1440 en 390, elke tab op 1440 (verkleind) en 390
  const namen = OP_SITE;
  const ov = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:S;src:url(${font})}body{margin:0;background:#0A1115;color:#AAB7BC;font:600 15px S,sans-serif;padding:24px;width:1552px}
.r{display:flex;gap:16px;align-items:flex-start;margin-bottom:22px}.k{margin:6px 0 0}.h{position:relative;overflow:hidden}.h img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 100%}
.t img{display:block;object-fit:cover;object-position:50% 50%}</style>
<div class="r"><div><div class="h" style="width:1120px;height:622px">${start.LAGEN.map(([n]) => `<img src="${UIT}/start-lagen.svg#${n}">`).join('')}</div><p class="k">Openingsbeeld, vijf lagen, 1440 breed (verkleind)</p></div>
<div><div class="h" style="width:390px;height:622px">${start.LAGEN.map(([n]) => `<img src="${UIT}/start-lagen.svg#${n}">`).join('')}</div><p class="k">390 staand</p></div></div>
${namen.map((n) => `<div class="r t"><div><img src="${UIT}/tab-${n}.svg" style="width:1120px;height:480px"><p class="k">${TABNAAM[n]} · 1440 (21:9, max 480 hoog, verkleind)</p></div><div><img src="${UIT}/tab-${n}.svg" style="width:390px;height:260px"><p class="k">390 × 260</p></div></div>`).join('')}`;
  const hoogte = 24 + 680 + namen.length * 538;
  foto(ov, 1600, hoogte, path.join(KIJK, 'overzicht.png'));
  execFileSync('convert', [path.join(KIJK, 'overzicht.png'), '-resize', '1200x', '-strip', '-colors', '256', '-define', 'png:compression-level=9', OVERZICHT]);
}

// --------------------------------------------------------------- groottes in de LEESMIJ
const lm = path.join(UIT, 'LEESMIJ.md');
let tekst = fs.readFileSync(lm, 'utf8').replace(/\n<!-- groottes -->[\s\S]*$/, '\n');
tekst += '<!-- groottes -->\n| Bestand | Bytes | gzip | brotli | Elementen |\n|---|---|---|---|---|\n' +
  rijen.map((r) => `| \`${r[0]}\` | ${r.slice(1).join(' | ')} |`).join('\n') + '\n';
fs.writeFileSync(lm, tekst);
console.table(rijen.map(([f, b, gz, br, el]) => ({ f, b, gz, br, el })));
