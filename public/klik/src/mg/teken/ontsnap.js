/* mg/teken/ontsnap.js (M2-MG groep 5): het beeld van Ontsnappen (logica in gedeeld/mg/ontsnap.js).
 *
 * De bajes bij nacht, van opzij: een hoge hal met een galerij. Boven op de galerij staat de bewaker met een zaklamp, onder
 * sluip jij van je celdeur (links) langs schuilplekken (een wasgoedkar, kratten, een ton, een kast) naar de buitendeur
 * (rechts). Door de hoge tralieramen valt maanlicht schuin naar binnen; kooilampen geven warme kegels. Zolang de bewaker
 * jouw kant op kijkt, staat zijn lichtbundel op jou en zegt het bord bovenaan "Hij kijkt". Draait hij zich om, dan springt
 * het bord op groen ("Ren") met een balk die leegloopt: nu rennen. Raak: je rent naar de volgende plek. Te vroeg: de bundel
 * vangt je en hij roept. Onderin het pad van cel tot buitendeur met een stip per plek.
 *
 * Mensen alleen via Persoon: jij uit de sprites van het raamwerk (zij, rennen, staan), de bewaker uit Persoon.spritesNu in
 * voorbereid (vaste andere persoon, rol bewaker). Tekenen: hal, galerij en schuilplekken in lagen vooraf (tk.laag); per beeld
 * alleen wat beweegt. Zolang er niets beweegt, wordt alleen de balk van het bord bijgewerkt.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.ontsnap) return;
  const L = w.OW.mg.ontsnap;

  const B = 360, H = 640;

  // Lagen plakken op het pixelraster van het doek: bron en doel op hele apparaatpixels, zodat de browser kopieert in plaats van
  // herbemonstert (sneller en scherper). ls = apparaatpixels per spel-eenheid van de laag.
  function plak(g, laag, ls, sx, sy, sb, sh, dx, dy) {
    const X = Math.round(sx * ls), Y = Math.round(sy * ls), W = Math.round(sb * ls), Hh = Math.round(sh * ls);
    if (W > 0 && Hh > 0) g.drawImage(laag, X, Y, W, Hh, Math.round(dx * ls) / ls, Math.round(dy * ls) / ls, W / ls, Hh / ls);
  }
  // een hele laag op 1 : 1 (de laag is round(640 × ls) hoog; naar 640 eenheden rekken zou elk beeld herbemonsteren)
  function heel(g, laag) {
    const ls = laag.width / B;
    g.drawImage(laag, 0, 0, laag.width, laag.height, 0, 0, B, laag.height / ls);
  }
  const KOP = 64;                                  // pips en opdracht
  const VLOER = 492;                               // voeten van jou
  const GALERIJ = 236;                             // voeten van de bewaker
  const SC = { y: KOP, h: VLOER + 34 - KOP };      // het toneel
  const JIJ_H = 150, HIJ_H = 124, HIJ_X = 262;
  const PAD = { y: 572, x0: 44, x1: 316 };
  const BORD = { x: 100, y: KOP + 12, b: 160, h: 40 };
  const REN_MS = 380;
  const ZAAD_BEWAKER = 4421;

  const MUUR = { l: '#3B4552', b: '#2E3743', s: '#232B35', d: '#181E26', o: '#10151B' };
  const BETON = { l: '#4A525C', b: '#3A414A', s: '#2C323A', d: '#1E2329' };
  const STAAL = { l: '#8C98A2', b: '#5E6A74', s: '#434D56', d: '#2A3138' };
  const HOUT = { l: '#7A5A3C', b: '#5E4530', s: '#463322', d: '#2E2116' };
  const LAMP = '#FFD88A', MAAN = '#BFD3F2';
  const SLAG = '#0A0F13';

  let K = null, bewaker = null, vorigeSleutel = '', vorigeBalk = -9, xs = [];

  // ---------------------------------------------------------------- beweging (B3, 19 december)
  // Jij sluipt naar rechts: elk beeld gespiegeld (de man kijkt opzij naar links). Achter een schuilplek zit je gehurkt.
  //   on-duik    kijkt hij jouw kant op: wegduiken voor de lichtbundel, hoofd tussen de schouders, arm erover (4 beelden)
  //   on-op      kijkt hij weg: half overeind, op de bal van de voet, klaar om te gaan (4)
  //   on-aankom  na het rennen: met een glijpas achter de schuilplek, doorveren tot je zit (4)
  //   on-betrapt te vroeg: de bundel vangt je, je schiet overeind en stopt, handen half omhoog (4)
  //   on-weg     vrij: de deur door, met een laatste blik over je schouder (4)
  // Rennen tussen de plekken: de rencyclus op de afgelegde weg. Een wissel van de bewaker of een druk start de beweging
  // in het beeld zelf; daarna tekent het spel zoals eerst alleen de balk zolang er niets beweegt.
  const RIJEN = ['staan', 'rennen', 'on-duik', 'on-op', 'on-aankom', 'on-betrapt', 'on-weg'];
  const OB = { 'on-duik': [4, 220], 'on-op': [4, 240], 'on-aankom': [4, 280], 'on-betrapt': [4, 420], 'on-weg': [4, 600] };
  let bewegingKlaar = false, renNamen = null, renPas = 190, wissel = { fase: '', t: -1e9, van: '' };
  function bewegingen() {
    const P = w.OW && w.OW.Persoon, Man = w.OW && w.OW.Man;
    if (bewegingKlaar || !P || !P.beweging || !Man || !Man.houding) return;
    const { been, arm } = Man.houding;
    const HURK = { l: been(70, 112, 4), r: been(-4, 104, -30), al: arm(24, 70, 'vuist'), ar: arm(6, 60, 'vuist'), buig: 26, kop: 6 };
    const DIEP = { l: been(84, 130, 6), r: been(8, 126, -34), al: arm(96, 124, 'vuist'), ar: arm(10, 80, 'vuist'), buig: 42, kop: 30 };
    const KLAAR = { l: been(46, 72, 0), r: been(-20, 70, -36), al: arm(16, 50, 'vuist'), ar: arm(-16, 46, 'vuist'), buig: 18, kop: -8 };
    const reg = (naam, sleutels, cel) => P.beweging(naam, { kant: 'zij', n: OB[naam][0], duur: OB[naam][1], sleutels, cel: cel || { w: 0.78, h: 1.04, ax: 0.56 } });
    reg('on-duik', [{ t: 0, h: KLAAR }, { t: 0.4, h: HURK, in: 'aanzet' }, { t: 1, h: DIEP, in: 'uitloop' }]);
    reg('on-op', [{ t: 0, h: DIEP }, { t: 0.5, h: HURK, in: 'aanUit' }, { t: 1, h: KLAAR, in: 'uitloop' }]);
    reg('on-aankom', [
      { t: 0, h: ['rennen', 1] },
      { t: 0.35, h: { l: been(70, 60, 10), r: been(-30, 96, -40), al: arm(40, 40, 'vuist'), ar: arm(-30, 50, 'vuist'), buig: 30, kop: 12 }, in: 'aanzet' },
      { t: 0.7, h: { l: been(86, 124, 4), r: been(6, 118, -32), al: arm(30, 80, 'vuist'), ar: arm(8, 66, 'vuist'), buig: 32, kop: 10 }, in: 'uitloop' },
      { t: 1, h: HURK, in: 'aanUit' }
    ]);
    reg('on-betrapt', [
      { t: 0, h: KLAAR },
      { t: 0.3, h: { l: been(0, 8, 0), r: been(-14, 16, -6), al: arm(70, 124, 'los'), ar: arm(56, 130, 'los'), buig: -10, kop: -10 }, in: 'aanzet' },
      { t: 1, h: { l: been(0, 6, 0), r: been(-8, 10, 0), al: arm(48, 120, 'los'), ar: arm(40, 124, 'los'), buig: -4, kop: -6 }, in: 'uitloop' }
    ]);
    reg('on-weg', [
      { t: 0, h: HURK },
      { t: 0.3, h: KLAAR, in: 'aanUit' },
      { t: 0.65, h: { l: been(10, 14, 0), r: been(-14, 18, -6), al: arm(-6, 20, 'vuist'), ar: arm(4, 20, 'vuist'), buig: 2, kop: -6, draai: -14 }, in: 'aanUit' },
      { t: 1, h: ['rennen', 2], in: 'aanzet' }
    ]);
    bewegingKlaar = true;
  }
  const ob = (rij, ms) => rij + ':' + Math.min(OB[rij][0] - 1, Math.floor(Math.max(0, Math.min(1, ms / OB[rij][1])) * (OB[rij][0] - 0.001)));
  const SPIEGEL = { spiegel: true };

  function rr(g, x, y, b, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + b, y, x + b, y + h, r); g.arcTo(x + b, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + b, y, r); g.closePath();
  }
  // vlak in drie tonen met licht van linksboven en een donkere rand
  function blok(g, x, y, b, h, m, slag) {
    if (slag) { g.fillStyle = 'rgba(4,8,10,0.5)'; g.fillRect(x + slag, y + slag, b, h); }
    g.fillStyle = m.d; g.fillRect(x - 1, y - 1, b + 2, h + 2);
    g.fillStyle = m.b; g.fillRect(x, y, b, h);
    const band = Math.max(2, Math.round(b * 0.26));
    g.fillStyle = m.s; g.fillRect(x + b - band, y, band, h);
    g.fillStyle = m.l; g.fillRect(x, y, b - band, 2); g.fillRect(x, y, 2, h);
  }
  function tekst(g, t, x, y, maat, kleur, gewicht, uitlijn, font) {
    g.font = `${gewicht || 600} ${maat}px ${font || K.fTekst}`;
    g.fillStyle = kleur; g.textAlign = uitlijn || 'center'; g.textBaseline = 'middle';
    g.fillText(t, x, y);
  }

  // ---------------------------------------------------------------- de hal (laag vooraf)
  function tekenHal(g) {
    const D = MG.decor;
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, H);
    g.save(); g.beginPath(); g.rect(0, SC.y, B, SC.h); g.clip();
    // achterwand van betonblokken, onder donkerder
    g.fillStyle = D.lin(g, 0, SC.y, 0, VLOER, [[0, '#1A212A'], [0.5, MUUR.b], [1, MUUR.s]]); g.fillRect(0, SC.y, B, VLOER - SC.y);
    for (let r = 0; r < 22; r++) for (let c = -1; c < 9; c++) {
      const x = c * 46 + (r % 2 ? 23 : 0), y = SC.y + 4 + r * 20;
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 44, y, 2, 20); g.fillRect(x, y + 18, 46, 2);
      g.fillStyle = 'rgba(255,255,255,0.025)'; g.fillRect(x, y, 44, 1);
    }
    // hoge tralieramen met maan, links boven
    for (const rx of [22, 104]) {
      const ry = SC.y + 30, rb = 56, rh = 70;
      g.fillStyle = '#0B1426'; g.fillRect(rx, ry, rb, rh);
      g.fillStyle = D.lin(g, rx, ry, rx, ry + rh, [[0, '#14244A'], [1, '#2A3560']]); g.fillRect(rx, ry, rb, rh);
      if (rx === 104) { D.gloed(g, rx + 38, ry + 22, 40, MAAN, 0.35); g.fillStyle = '#EEF2E6'; g.beginPath(); g.arc(rx + 38, ry + 22, 8, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = STAAL.d; for (let i = 1; i < 5; i++) g.fillRect(rx + i * 11, ry, 3, rh);
      g.fillRect(rx, ry + 34, rb, 3);
      blok(g, rx - 5, ry + rh, rb + 10, 6, BETON);
    }
    // maanlicht schuin naar beneden over de vloer
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const [rx, sterk] of [[22, 0.07], [104, 0.09]]) {
      g.fillStyle = D.lin(g, rx, SC.y + 100, rx + 120, VLOER, [[0, D.alfa(MAAN, sterk)], [1, D.alfa(MAAN, 0.01)]]);
      g.beginPath(); g.moveTo(rx, SC.y + 100); g.lineTo(rx + 56, SC.y + 100); g.lineTo(rx + 186, VLOER + 8); g.lineTo(rx + 96, VLOER + 8); g.closePath(); g.fill();
    }
    g.restore();
    // onder de galerij: celdeuren met tralies
    for (let i = 0; i < 4; i++) {
      const dx = 150 + i * 56, dy = GALERIJ + 70;
      if (dx > B) break;
      g.fillStyle = '#0D1218'; g.fillRect(dx, dy, 40, VLOER - dy);
      g.fillStyle = '#1C2530'; g.fillRect(dx + 3, dy + 4, 34, VLOER - dy - 4);
      g.fillStyle = STAAL.s; for (let k = 0; k < 6; k++) g.fillRect(dx + 4 + k * 6, dy, 2, VLOER - dy);
      g.fillStyle = STAAL.b; g.fillRect(dx, dy + 20, 40, 3); g.fillRect(dx, dy + 80, 40, 3);
      g.fillStyle = MUUR.o; g.fillRect(dx - 3, dy - 3, 46, 3);
      g.fillStyle = K.tekst2; g.font = `600 9px ${K.fTekst}`; g.textAlign = 'center'; g.fillText(String(12 + i), dx + 20, dy - 9);
    }
    // de galerij: vloerplaat, reling en steunen
    g.fillStyle = 'rgba(4,8,10,0.55)'; g.fillRect(136, GALERIJ + 12, B - 136, 22);
    blok(g, 132, GALERIJ, B - 132 + 4, 12, BETON);
    for (let x = 150; x < B; x += 70) blok(g, x, GALERIJ + 12, 8, VLOER - GALERIJ - 12, BETON);
    // kooilampen onder het plafond met warme kegels
    for (const lx of [64, 196, 320]) {
      g.fillStyle = MUUR.o; g.fillRect(lx - 1, SC.y, 2, 16);
      g.fillStyle = '#2A3138'; rr(g, lx - 9, SC.y + 16, 18, 10, 3); g.fill();
      g.fillStyle = LAMP; g.fillRect(lx - 6, SC.y + 24, 12, 3);
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = D.lin(g, lx, SC.y + 26, lx, SC.y + 150, [[0, D.alfa(LAMP, 0.14)], [1, D.alfa(LAMP, 0)]]);
      g.beginPath(); g.moveTo(lx - 6, SC.y + 26); g.lineTo(lx + 6, SC.y + 26); g.lineTo(lx + 44, SC.y + 150); g.lineTo(lx - 44, SC.y + 150); g.closePath(); g.fill();
      g.restore();
      D.gloed(g, lx, SC.y + 26, 34, LAMP, 0.45);
    }
    // je celdeur links (open) en de buitendeur rechts
    g.fillStyle = '#0B0F14'; g.fillRect(6, VLOER - 128, 52, 128);
    g.fillStyle = '#2A2A1E'; g.fillRect(10, VLOER - 124, 44, 124);
    D.gloed(g, 30, VLOER - 60, 40, '#E8C070', 0.12);
    g.fillStyle = STAAL.s; for (let k = 0; k < 4; k++) g.fillRect(58 + k * 5, VLOER - 128, 2, 128);
    g.fillStyle = K.tekst2; g.font = `600 10px ${K.fTekst}`; g.textAlign = 'center'; g.fillText('Cel 7', 32, VLOER - 136);
    // vloer: gepoetst beton met de weerschijn van lampen en maan
    g.fillStyle = D.lin(g, 0, VLOER - 6, 0, SC.y + SC.h, [[0, '#262D36'], [1, '#12171D']]); g.fillRect(0, VLOER - 6, B, SC.y + SC.h - VLOER + 6);
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = -20; x < B; x += 60) g.fillRect(x, VLOER - 6, 2, 40);
    for (const lx of [64, 196, 320]) D.weerschijn(g, lx, VLOER, 26, { b: 10, kleur: LAMP });
    D.vignet(g, B, SC.y + SC.h + 40, 0.5);
    g.restore();
    g.fillStyle = K.lijnSterk; g.fillRect(0, SC.y + SC.h, B, 1);
  }

  // de buitendeur (dicht of open) in een eigen laag, zodat het einde hem kan wisselen
  function tekenDeur(g, open) {
    const x = 314, y = VLOER - 132, b = 42, h = 132;
    g.fillStyle = '#0B0F14'; g.fillRect(x - 4, y - 4, b + 8, h + 4);
    if (open) {
      const D = MG.decor;
      g.fillStyle = D.lin(g, x, y, x, y + h, [[0, '#1C2E58'], [1, '#3A4A72']]); g.fillRect(x, y, b, h);
      D.gloed(g, x + b / 2, y + 30, 60, MAAN, 0.35);
      g.fillStyle = '#EEF2E6'; g.beginPath(); g.arc(x + 26, y + 26, 6, 0, Math.PI * 2); g.fill();
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = D.alfa(MAAN, 0.12); g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + b, y + h); g.lineTo(x - 40, VLOER + 30); g.lineTo(x - 110, VLOER + 30); g.closePath(); g.fill();
      g.restore();
      blok(g, x - 18, y, 14, h, STAAL);
    } else {
      blok(g, x, y, b, h, STAAL);
      g.fillStyle = STAAL.d; g.fillRect(x + 8, y + 20, b - 16, 22);
      g.fillStyle = '#1C2C4A'; g.fillRect(x + 10, y + 22, b - 20, 18);
      g.fillStyle = STAAL.s; for (let k = 0; k < 3; k++) g.fillRect(x + 14 + k * 7, y + 22, 2, 18);
      g.fillStyle = '#D8C070'; g.fillRect(x + 6, y + 70, 6, 10);
    }
    // bordje boven de deur
    g.fillStyle = '#1F5A3E'; rr(g, x - 6, y - 22, b + 12, 14, 3); g.fill();
    g.fillStyle = '#BFF0D2'; g.font = `700 9px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Uitgang', x + b / 2, y - 15);
  }

  // schuilplekken (voor jou langs): wasgoedkar, kratten, ton, kast, trolley
  function prop(g, soort, x0) {
    const y = VLOER, x = 0;
    g.save(); g.translate(x0, 0); g.translate(0, y); g.scale(0.82, 0.82); g.translate(0, -y);
    MG.decor.schaduw(g, x + 4, y + 2, 34, 5, 0.6);
    if (soort === 'kar') {
      blok(g, x - 30, y - 62, 60, 50, { l: '#8A8F98', b: '#6C7280', s: '#555A66', d: '#383C45' }, 3);
      g.fillStyle = '#C8C2B4'; rr(g, x - 26, y - 74, 52, 18, 7); g.fill();
      g.fillStyle = '#E8E2D4'; rr(g, x - 22, y - 76, 30, 10, 5); g.fill();
      g.fillStyle = STAAL.d; g.fillRect(x - 28, y - 12, 56, 4);
      for (const wx of [x - 22, x + 20]) { g.fillStyle = '#111'; g.beginPath(); g.arc(wx, y - 4, 5, 0, Math.PI * 2); g.fill(); }
    } else if (soort === 'kratten') {
      blok(g, x - 32, y - 40, 40, 40, HOUT, 3);
      blok(g, x + 4, y - 36, 34, 36, HOUT, 3);
      blok(g, x - 22, y - 74, 38, 34, HOUT, 3);
      g.fillStyle = HOUT.d; for (const [bx, by, bb] of [[x - 32, y - 22, 40], [x + 4, y - 20, 34], [x - 22, y - 58, 38]]) g.fillRect(bx, by, bb, 2);
    } else if (soort === 'ton') {
      g.fillStyle = '#2F4A3A'; rr(g, x - 24, y - 66, 48, 66, 10); g.fill();
      g.fillStyle = '#3E6150'; rr(g, x - 22, y - 64, 26, 62, 9); g.fill();
      g.fillStyle = '#1E3026'; g.fillRect(x + 10, y - 64, 12, 62);
      g.fillStyle = STAAL.b; g.fillRect(x - 24, y - 52, 48, 4); g.fillRect(x - 24, y - 18, 48, 4);
      g.fillStyle = '#5E8A72'; g.fillRect(x - 18, y - 62, 3, 56);
    } else if (soort === 'kast') {
      blok(g, x - 26, y - 92, 52, 92, { l: '#5E6E7E', b: '#47545F', s: '#36414A', d: '#232A31' }, 3);
      g.fillStyle = '#232A31'; g.fillRect(x - 1, y - 90, 2, 88);
      for (const k of [-18, 6]) for (let i = 0; i < 4; i++) { g.fillStyle = '#2A333C'; g.fillRect(x + k, y - 84 + i * 5, 12, 2); }
      g.fillStyle = '#C9B26A'; g.fillRect(x - 6, y - 50, 3, 8); g.fillRect(x + 3, y - 50, 3, 8);
    } else {
      blok(g, x - 28, y - 46, 56, 30, { l: '#C4A23A', b: '#A2842A', s: '#836A20', d: '#5A4814' }, 3);
      g.fillStyle = '#3A6A8A'; rr(g, x - 20, y - 62, 18, 18, 3); g.fill();
      g.fillStyle = '#6A4A2A'; g.fillRect(x + 12, y - 96, 3, 52);
      g.fillStyle = '#D8D0BE'; g.fillRect(x + 6, y - 50, 16, 6);
      g.fillStyle = STAAL.d; g.fillRect(x - 28, y - 16, 56, 3);
      for (const wx of [x - 22, x + 22]) { g.fillStyle = '#111'; g.beginPath(); g.arc(wx, y - 6, 5, 0, Math.PI * 2); g.fill(); }
    }
    g.restore();
  }
  function tekenVoor(g, n) {
    for (let i = 1; i < n; i++) prop(g, L.PLEKKEN[(i - 1) % L.PLEKKEN.length], xs[i]);
  }

  // kop: opdracht en het pad onderin (vast deel)
  function tekenKop(g) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    tekst(g, 'Ren als de bewaker wegkijkt', B / 2, 47, 16, K.tekst, 700, 'center', K.fKop);
    g.fillStyle = K.bgDiep; g.fillRect(0, SC.y + SC.h + 1, B, H - SC.y - SC.h - 1);
    g.fillStyle = K.vlak3; g.fillRect(PAD.x0, PAD.y - 2, PAD.x1 - PAD.x0, 4);
    tekst(g, 'Cel', PAD.x0, PAD.y + 24, 12, K.tekst2, 600);
    tekst(g, 'Buiten', PAD.x1, PAD.y + 24, 12, K.tekst2, 600);
    tekst(g, 'Spatie, Enter of tik om te rennen', B / 2, 620, 12, K.tekst2, 400);
  }

  // ---------------------------------------------------------------- per beeld
  function pips(g, st) {
    const n = st.rondes, tussen = 22, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 20;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = SLAG; g.fillRect(x - 6, y - 6, 14, 14);
      g.fillStyle = !u ? (i === st.ronde && st.fase !== 'klaar' ? K.messing : K.vlak3) : u === 'raak' || u === 'precies' ? K.geld : K.gezocht;
      g.fillRect(x - 7, y - 7, 14, 14);
    }
  }
  // het bord bovenaan: Hij kijkt (rood oog) of Ren (groen) met de balk van je reactietijd
  function bord(g, k, st) {
    const { x, y, b, h } = BORD;
    const ren = k.fase === 'weg', klaar = st.fase === 'klaar';
    g.fillStyle = 'rgba(10,15,19,0.86)'; rr(g, x, y, b, h, 10); g.fill();
    g.strokeStyle = ren ? K.geld : k.fase === 'kijkt' ? K.gezocht : K.lijnSterk; g.lineWidth = 2; rr(g, x, y, b, h, 10); g.stroke();
    const t = klaar ? (st.vrij ? 'Vrij' : 'Gepakt') : ren ? 'Ren' : k.fase === 'kijkt' ? 'Hij kijkt' : 'Klaar maken';
    const kl = klaar ? (st.vrij ? K.geld : K.gezocht) : ren ? K.geld : k.fase === 'kijkt' ? K.gezocht : K.tekst2;
    // oog (open) of pijl (rennen)
    g.fillStyle = kl;
    if (ren) { g.beginPath(); g.moveTo(x + 18, y + 12); g.lineTo(x + 32, y + 20); g.lineTo(x + 18, y + 28); g.closePath(); g.fill(); g.fillRect(x + 10, y + 18, 10, 4); }
    else { g.beginPath(); g.ellipse(x + 24, y + 20, 12, 7, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = SLAG; g.beginPath(); g.arc(x + 24, y + 20, 3.5, 0, Math.PI * 2); g.fill(); }
    tekst(g, t, x + 46, y + 18, 17, kl, 700, 'left', K.fKop);
    balk(g, k);
  }
  function balk(g, k) {
    const x = BORD.x + 46, y = BORD.y + 30, b = BORD.b - 60;
    g.fillStyle = 'rgba(10,15,19,1)'; g.fillRect(x - 1, y - 1, b + 2, 6);
    g.fillStyle = K.vlak3; g.fillRect(x, y, b, 4);
    if (k.fase === 'weg') { g.fillStyle = k.deel > 0.75 ? K.gezocht : K.geld; g.fillRect(x, y, Math.round(b * (1 - k.deel)), 4); }
  }

  // lichtbundel van de zaklamp: op een plek op de vloer, of weg naar de muur
  function bundel(g, opJou, x, gevangen) {
    const hx = opJou ? HIJ_X - 22 : HIJ_X + 22, hy = GALERIJ - 58;
    g.save(); g.globalCompositeOperation = 'lighter';
    g.fillStyle = gevangen ? 'rgba(255,120,110,0.2)' : 'rgba(255,236,170,0.15)';
    g.beginPath(); g.moveTo(hx, hy);
    if (opJou) { g.lineTo(x - 46, VLOER + 6); g.lineTo(x + 46, VLOER + 6); }
    else { g.lineTo(B + 10, hy - 70); g.lineTo(B + 10, hy + 40); }
    g.closePath(); g.fill();
    if (opJou) { g.fillStyle = gevangen ? 'rgba(255,120,110,0.22)' : 'rgba(255,236,170,0.16)'; g.beginPath(); g.ellipse(x, VLOER + 2, 48, 9, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
    g.fillStyle = '#FFF2C8'; g.fillRect(hx - 2, hy - 2, 4, 4);
  }

  function plekNu(st, l, t) {
    if (st.fase === 'klaar') return { x: xs[Math.min(st.plek, xs.length - 1)], ren: false, f: 1 };
    // waar je bent, en of je onderweg bent (rennen van van naar naar)
    if (l && l.naar > l.van && t - l.t < REN_MS) {
      const f = Math.max(0, Math.min(1, (t - l.t) / REN_MS));
      const e = f < 0.5 ? 2 * f * f : 1 - 2 * (1 - f) * (1 - f);
      return { x: xs[l.van] + (xs[l.naar] - xs[l.van]) * e, ren: true, f };
    }
    return { x: xs[Math.min(st.plek, xs.length - 1)], ren: false, f: 1 };
  }

  function scene(g, tk, st, k, t) {
    const l = st.laatste;
    const ls = tk.laag('hal').width / B;
    heel(g, tk.laag('hal'));
    const eind = st.fase === 'klaar';
    heel(g, tk.laag(eind && st.vrij ? 'deurOpen' : 'deur'));
    const p = plekNu(st, l, t);
    const vers = l && l.soort !== 'wacht' && t - l.t < 700;
    const gevangen = vers && !(l.soort === 'raak' || l.soort === 'precies');
    // de bewaker op de galerij: kijkt naar jou (de man kijkt opzij naar links, dus zonder spiegel) of weg (gespiegeld)
    const weg = k.fase === 'weg' || (eind && st.vrij);
    if (bewaker) {
      const b = bewaker.beelden['zij:0'], s = HIJ_H / bewaker.H;
      g.save();
      if (weg) { g.translate(HIJ_X * 2, 0); g.scale(-1, 1); }
      g.drawImage(bewaker.doek, b.x, b.y, b.w, b.h, HIJ_X - b.ax * s, GALERIJ - b.ay * s, b.w * s, b.h * s);
      g.restore();
    }
    // reling voor de bewaker
    g.fillStyle = STAAL.s; g.fillRect(132, GALERIJ - 34, B - 132, 3); g.fillRect(132, GALERIJ - 18, B - 132, 2);
    for (let x = 136; x < B; x += 18) g.fillRect(x, GALERIJ - 34, 2, 34);
    g.fillStyle = STAAL.l; g.fillRect(132, GALERIJ - 35, B - 132, 1);
    if (!eind || !st.vrij) bundel(g, !weg, p.x, gevangen);
    if (gevangen && t - l.t < 700) {
      g.fillStyle = K.gezocht; rr(g, HIJ_X - 48, GALERIJ - 132, 30, 26, 6); g.fill();
      tekst(g, '!', HIJ_X - 33, GALERIJ - 119, 18, '#1A0A0A', 800);
    }
    // jij: verstopt achter de plek (gehurkt, weggedoken als hij kijkt), rennend onderweg, of vrij de deur door
    if (tk.persoon) {
      const x = Math.round(p.x), na = l ? t - l.t : 1e9;
      let naam;
      if (p.ren) naam = renNamen[Math.floor(((p.x - xs[l.van]) / renPas % 1) * renNamen.length) % renNamen.length];
      else if (eind && st.vrij) {
        // de deur door: de beweging en dan uit beeld naar rechts
        const xd = xs[xs.length - 1] - 30, f = Math.min(1, na / OB['on-weg'][1]);
        if (f < 1) tk.persoon.teken(g, ob('on-weg', na), Math.round(xd + 10 * f * f), VLOER, JIJ_H, SPIEGEL);
        naam = null;
      } else if (gevangen) naam = ob('on-betrapt', na);
      else if (l && l.naar > l.van && na < REN_MS + OB['on-aankom'][1]) naam = ob('on-aankom', na - REN_MS);
      else if (wissel.fase === 'weg') naam = ob('on-op', t - wissel.t);
      else naam = ob('on-duik', wissel.van === 'weg' || wissel.van === '' ? t - wissel.t : 1e9);
      if (naam) tk.persoon.teken(g, naam, x, VLOER, JIJ_H, SPIEGEL);
    }
    plak(g, tk.laag('voor'), ls, 0, VLOER - 110, B, 140, 0, VLOER - 110);
    // kop en pad
    plak(g, tk.laag('kop'), ls, 0, 0, B, KOP, 0, 0);
    plak(g, tk.laag('kop'), ls, 0, SC.y + SC.h + 1, B, H - SC.y - SC.h - 1, 0, SC.y + SC.h + 1);
    pips(g, st);
    pad(g, st, p);
    bord(g, k, st);
  }

  function pad(g, st, p) {
    const n = st.plekken;
    for (let i = 0; i <= n; i++) {
      const x = Math.round(PAD.x0 + (PAD.x1 - PAD.x0) * i / n);
      const gehaald = i <= st.plek;
      g.fillStyle = SLAG; g.beginPath(); g.arc(x + 1, PAD.y + 2, 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = gehaald ? K.geld : K.vlak3; g.beginPath(); g.arc(x, PAD.y, 7, 0, Math.PI * 2); g.fill();
    }
    const f = (p.x - xs[0]) / (xs[xs.length - 1] - xs[0]);
    const mx = Math.round(PAD.x0 + (PAD.x1 - PAD.x0) * Math.max(0, Math.min(1, f)));
    g.fillStyle = K.messing; g.beginPath(); g.moveTo(mx, PAD.y - 10); g.lineTo(mx - 8, PAD.y - 22); g.lineTo(mx + 8, PAD.y - 22); g.closePath(); g.fill();
  }

  const teken = {
    voorbereid(tk) {
      K = MG.kleuren();
      vorigeSleutel = ''; vorigeBalk = -9; wissel = { fase: '', t: -1e9, van: '' };
      renNamen = (n => Array.from({ length: n }, (_, i) => 'rennen:' + (n === 16 ? i / 2 : i)))(tk.persoon && tk.persoon.beelden.includes('rennen:0.5') ? 16 : 8);
      { const d = w.OW.Persoon.bewegingDuur('rennen', tk.persoon); if (d && d.pas) renPas = d.pas * JIJ_H; }
      const n = tk.st.rondes;
      xs = [];
      for (let i = 0; i <= n; i++) xs.push(Math.round(34 + (296 - 34) * i / n));
      tk.laag('hal', tekenHal);
      tk.laag('deur', g => tekenDeur(g, false));
      tk.laag('deurOpen', g => tekenDeur(g, true));
      tk.laag('voor', g => tekenVoor(g, n));
      tk.laag('kop', tekenKop);
      const P = w.OW.Persoon;
      let zaad = ZAAD_BEWAKER, spec = P.spec(P.willekeurig(zaad, { rol: 'bewaker' }));
      while (tk.persoon && spec.sleutel === tk.persoon.sleutel) spec = P.spec(P.willekeurig(++zaad, { rol: 'bewaker' }));
      const css = tk.doek ? tk.doek.cssSchaal() : 1, dpr = tk.doek ? tk.doek.pixels().dpr : 1;
      bewaker = P.spritesNu(spec, { H: P.spriteMaat(HIJ_H * css, 1, dpr), rijen: ['zij'] });
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const bron = tk.telefoon ? 'tik' : 'toets';
      const k = spel.kijk(t, bron);
      const rent = l && l.naar > l.van && t - l.t < REN_MS + 20;
      const vers = l && l.soort !== 'wacht' && t - l.t < 720;
      // de bewaker draait: jij duikt weg of komt overeind, in het beeld van de wissel (op zijn tijd uit de logica)
      const kf = k.fase === 'weg' ? 'weg' : 'kijkt';
      if (kf !== wissel.fase) {
        const tw = kf === 'weg' && st.teken != null ? st.teken : t;
        wissel = { fase: kf, t: Math.min(t, tw), van: wissel.fase };
      }
      const beweegt = t - wissel.t < 300 || (l && t - l.t < REN_MS + 320) || (st.fase === 'klaar' && st.vrij && l && t - l.t < 700);
      // alles opnieuw bij een wissel of als er iets beweegt; anders alleen de balk van het bord
      const sleutel = `${st.fase}|${st.ronde}|${k.fase}|${l ? l.id + l.soort : ''}|${tk.doek.canvas.width}`;
      if (sleutel !== vorigeSleutel || rent || vers || beweegt) {
        vorigeSleutel = rent || vers || beweegt ? '' : sleutel;
        vorigeBalk = -9;
        scene(g, tk, st, k, t);
        return;
      }
      const bb = k.fase === 'weg' ? Math.round(k.deel * 200) : -1;
      if (bb !== vorigeBalk) { vorigeBalk = bb; balk(g, k); }
    },
    hud(spel) {
      const st = spel.staat();
      return `Plek ${Math.min(st.plek, st.plekken)} van ${st.plekken}`;
    }
  };

  MG.registreer('ontsnap', {
    titel: 'Ontsnappen',
    uitleg: {
      tekst: 'Sluip van je cel naar de uitgang. Zolang de bewaker jouw kant op kijkt, blijf je staan. Draait hij zich om, ren dan meteen naar de volgende plek.',
      toetsen: [['Spatie, Enter of tik', 'rennen'], ['Escape of P', 'pauze']]
    },
    soort: 'reactie',
    tabel: L.tabel,
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { bewegingen(); return RIJEN; }, hoogte: JIJ_H }
  });
})(globalThis);
