/* mg/teken/heist.js (M2-MG groep 1): het beeld van Overval (logica in gedeeld/mg/heist.js).
 *
 * De kluisgang van een bank, 's nachts, in diepte: tl-buizen aan het plafond, achterin de ronde kluisdeur, links een
 * klapdeur en een camera, rechts de bewaker. Jij staat links vooraan, van opzij. Steeds licht er één plek op (de kluis gaat
 * open, de camera draait, de bewaker beweegt, de deur zwaait open) en de balk eronder zegt wat er gebeurt; de dunne lijn
 * daaronder is je tijd. Onderin vier vaste knoppen met een nummer en een teken. Na je keuze kleurt je knop groen of rood,
 * de goede krijgt een groene rand, de balk zegt wat er gebeurde en bij een fout gaat het zwaailicht aan. Elke goede greep
 * legt een stapel geld bij je tas.
 *
 * Mensen komen alleen uit Persoon.sprites: jij uit het raamwerk, de bewaker met Persoon.spritesNu (een vaste andere persoon),
 * vooraf in voorbereid. Tekenen volgens ontwerp 02 §4.4: decor, knoppen en zinnen zijn lagen; de stilstaande scène gaat bij
 * een wissel één keer naar een buffer; per beeld alleen de plek die oplicht en de tijdlijn. Eén licht van linksboven.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.heist) return;
  const L = w.OW.mg.heist;
  const V = L.VELD;

  const B = 360, H = 640;
  const KOP = 72;
  const VLOER = 420;
  const JIJ = { x: 70, h: 226 };
  const HIJ = { x: 298, vloer: 404, h: 190 };
  const ZAAD_BEWAKER = 5101;
  // de gang: achterwand en hoe de wanden naar voren lopen
  const ACHTER = { x: 150, y: 190, b: 128, h: 140 };
  const KLUIS = { x: 214, y: 262, r: 50 };
  const CAMERA = { x: 44, y: 116 };
  const DEUR = { p: [[108, 222], [140, 236], [140, 326], [108, 340]] };
  const BALK = { x: 10, y: 424, b: 340, h: 38 };
  const TIJD = { x: 10, y: 463, b: 340, h: 4 };
  // vakken die per beeld opnieuw komen (uit de buffer): de plek die oplicht
  const PLEK = {
    kluis: { x: KLUIS.x - 70, y: KLUIS.y - 70, b: 140, h: 140 },
    bewaker: { x: HIJ.x - 62, y: HIJ.vloer - HIJ.h - 34, b: 124, h: HIJ.h + 44 },
    camera: { x: 0, y: KOP, b: 150, h: 160 },
    deur: { x: 96, y: 204, b: 56, h: 150 }
  };

  // ---- beeld: het palet van deze scène ----
  const WAND = { l: '#3A4148', b: '#2D333A', s: '#23292F', d: '#1A1F24', o: '#111519' };
  const TEGEL = { b: '#262B30', voeg: '#30363C', licht: '#3A4148' };
  const STAAL = { l: '#B8C0C6', b: '#8E979E', s: '#6B747B', d: '#4A5258', o: '#2A2F33' };
  const GOUD = { l: '#FFE29A', b: '#E9B949', s: '#B98A2A', d: '#7A5A1A' };
  const TL = '#E6F2F0';
  const DEURK = { l: '#5E4A38', b: '#4A3A2C', s: '#3A2D22', d: '#2A2018', o: '#1A140F' };
  const TAS = { l: '#3A3F45', b: '#2C3035', s: '#202327', o: '#121416' };
  const GELD = { l: '#B8E0B0', b: '#8CC48A', s: '#5E9A62', band: '#E9B949' };
  const SLAG = '#06080A';
  const NACHT = { bg: '#0E161B', bgDiep: '#0A1115', vlak: '#152129', vlak2: '#1C2B35', vlak3: '#243642', lijn: '#2A3B47',
    lijnSterk: '#3A4F5C', lijnInvoer: '#6C8591', tekst: '#EEF0EA', tekst2: '#AAB7BC', messing: '#E9B949', messingLicht: '#F6D27A',
    messingDiep: '#A97A22', opMessing: '#1D1505', geld: '#8EE3A8', gezocht: '#F7716A', fKop: 'Georgia, serif', fTekst: 'system-ui, sans-serif' };

  let K = NACHT, bewaker = null;
  function kleuren() {
    const uit = Object.assign({}, NACHT);
    try { const k = MG.kleuren ? MG.kleuren() : null; if (k) for (const n in k) if (k[n]) uit[n] = k[n]; } catch (e) { /* terugval */ }
    return uit;
  }
  function blok(g, x, y, b, h, Lk, slag) {
    if (slag) { g.fillStyle = SLAG; g.fillRect(x + slag, y + slag, b, h); }
    g.fillStyle = Lk.o; g.fillRect(x - 1, y - 1, b + 2, h + 2);
    g.fillStyle = Lk.b; g.fillRect(x, y, b, h);
    const band = Math.max(2, Math.round(b * 0.24));
    g.fillStyle = Lk.s; g.fillRect(x + b - band, y, band, h);
    g.fillStyle = Lk.d; g.fillRect(x, y + h - 2, b, 2);
    g.fillStyle = Lk.l; g.fillRect(x, y, b - band, 2); g.fillRect(x, y, 2, h - 2);
  }
  function rr(g, x, y, b, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + b - r, y); g.quadraticCurveTo(x + b, y, x + b, y + r);
    g.lineTo(x + b, y + h - r); g.quadraticCurveTo(x + b, y + h, x + b - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function vlak(g, p, kleur) {
    g.fillStyle = kleur; g.beginPath(); g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]);
    g.closePath(); g.fill();
  }

  // ---------------------------------------------------------------- lagen (vooraf)
  function tekenDecor(g) {
    const A = ACHTER, ax1 = A.x + A.b, ay1 = A.y + A.h;
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, H);
    vlak(g, [[0, KOP], [B, KOP], [ax1, A.y], [A.x, A.y]], '#15191D');                 // plafond
    vlak(g, [[0, KOP], [A.x, A.y], [A.x, ay1], [0, VLOER + 8]], WAND.b);                // links
    vlak(g, [[B, KOP], [ax1, A.y], [ax1, ay1], [B, VLOER + 8]], WAND.s);                // rechts (schaduwkant)
    vlak(g, [[0, VLOER + 8], [B, VLOER + 8], [ax1, ay1], [A.x, ay1]], TEGEL.b);          // vloer
    g.fillStyle = WAND.d; g.fillRect(A.x, A.y, A.b, A.h);                               // achterwand
    // plinten en tegels
    g.strokeStyle = TEGEL.voeg; g.lineWidth = 1;
    for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(B / 2 + i * 60, VLOER + 8); g.lineTo(KLUIS.x + i * 13, ay1); g.stroke(); }
    for (const d of [0.3, 0.55, 0.74, 0.88]) { const y = VLOER + 8 + (ay1 - VLOER - 8) * d; g.beginPath(); g.moveTo(0, y); g.lineTo(B, y); g.stroke(); }
    vlak(g, [[0, VLOER - 4], [A.x, ay1 - 4], [A.x, ay1], [0, VLOER + 8]], WAND.o);
    vlak(g, [[B, VLOER - 4], [ax1, ay1 - 4], [ax1, ay1], [B, VLOER + 8]], WAND.o);
    // tl-buizen en hun licht op de vloer (vlak, half doorzichtig)
    for (const [d, br] of [[0.12, 1], [0.45, 0.8], [0.7, 0.6]]) {
      const y = KOP + (A.y - KOP) * d, x0 = B / 2 + (KLUIS.x - B / 2) * d, half = 54 * (1 - d * 0.75);
      g.fillStyle = '#0B0E10'; g.fillRect(x0 - half - 2, y - 2, half * 2 + 4, 8);
      g.fillStyle = TL; g.fillRect(x0 - half, y, half * 2, 4 * br);
    }
    g.globalAlpha = 0.07; vlak(g, [[60, VLOER + 8], [300, VLOER + 8], [250, ay1], [178, ay1]], TL); g.globalAlpha = 1;
    // zijwand rechts: een rij kluisjes (diepte)
    for (let i = 0; i < 4; i++) {
      const d0 = i / 4, d1 = (i + 0.9) / 4;
      const x0 = B + (ax1 - B) * d0, x1 = B + (ax1 - B) * d1;
      const t0 = KOP + 60 + (A.y + 20 - KOP - 60) * d0, t1 = KOP + 60 + (A.y + 20 - KOP - 60) * d1;
      const b0 = VLOER - 70 + (ay1 - 30 - VLOER + 70) * d0, b1 = VLOER - 70 + (ay1 - 30 - VLOER + 70) * d1;
      vlak(g, [[x0, t0], [x1, t1], [x1, b1], [x0, b0]], '#3A4046');
      for (let r = 1; r < 4; r++) { g.strokeStyle = '#262B30'; g.beginPath(); g.moveTo(x0, t0 + (b0 - t0) * r / 4); g.lineTo(x1, t1 + (b1 - t1) * r / 4); g.stroke(); }
      g.fillStyle = '#C9CFD3'; for (let r = 0; r < 4; r++) g.fillRect(Math.round(x1 + 3), Math.round(t1 + (b1 - t1) * (r + 0.5) / 4), 2, 2);
    }
    // zwaailicht boven de kluis (uit)
    g.fillStyle = '#2A1214'; g.fillRect(KLUIS.x - 8, A.y + 4, 16, 8);
    g.fillStyle = '#5A2024'; g.fillRect(KLUIS.x - 6, A.y + 2, 12, 4);
    // de balk met wat er gebeurt en de knoppen (rust)
    g.fillStyle = '#080B0D'; g.fillRect(0, BALK.y - 4, B, H - BALK.y + 4);
    g.fillStyle = K.lijnSterk; g.fillRect(0, BALK.y - 4, B, 1);
    for (let i = 0; i < 4; i++) knop(g, i, 'rust');
  }

  // kluisdeur dicht of open (open: de deur zwaait naar rechts, binnen goud)
  function kluis(g, open, gloed) {
    const { x, y, r } = KLUIS;
    g.fillStyle = SLAG; g.beginPath(); g.arc(x + 4, y + 5, r + 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = STAAL.o; g.beginPath(); g.arc(x, y, r + 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = STAAL.d; g.beginPath(); g.arc(x, y, r + 4, 0, Math.PI * 2); g.fill();
    if (open) {
      g.fillStyle = '#1A1408'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = GOUD.d; g.fillRect(x - 30, y + 6, 60, 30);
      for (let i = 0; i < 5; i++) { blok(g, x - 28 + i * 12, y + 10 - (i % 2) * 8, 10, 6, { l: GOUD.l, b: GOUD.b, s: GOUD.s, d: GOUD.d, o: '#4A3610' }); }
      for (let i = 0; i < 4; i++) { g.fillStyle = GELD.b; g.fillRect(x - 26 + i * 14, y - 14, 12, 18); g.fillStyle = GELD.band; g.fillRect(x - 26 + i * 14, y - 7, 12, 4); }
      if (gloed) { g.globalAlpha = 0.16; g.fillStyle = GOUD.l; g.beginPath(); g.moveTo(x - 40, y + 40); g.lineTo(x + 40, y + 40); g.lineTo(x + 90, VLOER); g.lineTo(x - 90, VLOER); g.closePath(); g.fill(); g.globalAlpha = 1; }
      // de deur zelf, opengezwaaid tegen de wand rechts
      g.fillStyle = STAAL.s; g.beginPath(); g.ellipse(x + r + 12, y, 14, r + 4, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = STAAL.b; g.beginPath(); g.ellipse(x + r + 10, y, 10, r, 0, 0, Math.PI * 2); g.fill();
      return;
    }
    g.fillStyle = STAAL.b; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = STAAL.s; g.beginPath(); g.arc(x + 3, y + 3, r - 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = STAAL.l; g.beginPath(); g.arc(x - 2, y - 2, r - 10, Math.PI * 0.9, Math.PI * 1.6); g.lineTo(x, y); g.fill();
    g.fillStyle = STAAL.b; g.beginPath(); g.arc(x, y, r - 12, 0, Math.PI * 2); g.fill();
    // wiel met spaken
    g.strokeStyle = STAAL.d; g.lineWidth = 4;
    for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + 0.3; g.beginPath(); g.moveTo(x - Math.cos(a) * 22, y - Math.sin(a) * 22); g.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22); g.stroke(); }
    g.fillStyle = STAAL.l; g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.fillStyle = STAAL.d; g.fillRect(Math.round(x + Math.cos(a) * (r - 5)) - 2, Math.round(y + Math.sin(a) * (r - 5)) - 2, 4, 4); }
  }

  function camera(g, actief, weg) {
    const { x, y } = CAMERA;
    blok(g, x - 4, KOP, 8, y - KOP - 6, { l: '#4A5258', b: '#3A4046', s: '#2C3135', d: '#1E2225', o: '#121518' });
    if (actief) {                                     // kijkt naar jou: kegel naar beneden rechts
      g.globalAlpha = 0.16; g.fillStyle = weg ? K.geld : K.gezocht;
      g.beginPath(); g.moveTo(x + 18, y + 8); g.lineTo(JIJ.x + 70, VLOER); g.lineTo(JIJ.x - 50, VLOER); g.closePath(); g.fill();
      g.globalAlpha = 1;
    }
    g.save(); g.translate(x, y); g.rotate(actief ? 0.55 : -0.15);
    g.fillStyle = SLAG; g.fillRect(-10, -6, 42, 20);
    blok(g, -14, -10, 40, 18, { l: '#D8DCDE', b: '#B4BABE', s: '#8E959A', d: '#6A7176', o: '#3A3F43' });
    g.fillStyle = '#0B0E10'; g.fillRect(24, -8, 8, 14);
    g.fillStyle = actief && !weg ? '#FF4A4A' : '#5A2A2A'; g.fillRect(-10, -6, 4, 4);
    g.restore();
  }

  function deur(g, open, dicht) {
    const p = DEUR.p;
    vlak(g, [[p[0][0] - 4, p[0][1] - 4], [p[1][0] + 3, p[1][1] - 3], [p[2][0] + 3, p[2][1] + 2], [p[3][0] - 4, p[3][1] + 4]], DEURK.o);
    if (open) {
      vlak(g, p, '#F2D9A0');                           // licht uit de andere gang
      g.globalAlpha = 0.18; vlak(g, [p[3], p[2], [p[2][0] + 80, VLOER + 8], [p[3][0] + 20, VLOER + 8]], '#F2D9A0'); g.globalAlpha = 1;
      // het silhouet van iemand in de deur
      g.fillStyle = '#1A1A1E';
      g.beginPath(); g.arc(124, 256, 6, 0, Math.PI * 2); g.fill();
      g.fillRect(117, 263, 14, 36); g.fillRect(119, 298, 4, 28); g.fillRect(125, 298, 4, 28);
      vlak(g, [p[0], [p[0][0] - 22, p[0][1] + 8], [p[3][0] - 22, p[3][1] - 4], p[3]], DEURK.s);
      return;
    }
    vlak(g, p, DEURK.b);
    vlak(g, [[p[0][0] + 22, p[0][1] + 10], p[1], p[2], [p[3][0] + 22, p[3][1] - 10]], DEURK.s);
    g.fillStyle = '#9AA4AA'; g.fillRect(134, 282, 3, 8);
    vlak(g, [[p[0][0] + 6, p[0][1] + 16], [p[0][0] + 24, p[0][1] + 24], [p[0][0] + 24, p[0][1] + 50], [p[0][0] + 6, p[0][1] + 44]], dicht ? '#2A1F18' : '#7FA4B8');
  }

  // de stapels geld bij je tas: n stapels
  function buit(g, n) {
    const x = JIJ.x + 36, y = VLOER;
    g.fillStyle = SLAG; g.globalAlpha = 0.5; g.fillRect(x - 6, y - 4, 70, 8); g.globalAlpha = 1;
    // de tas
    g.fillStyle = TAS.o; rr(g, x - 2, y - 32, 40, 34, 8); g.fill();
    g.fillStyle = TAS.b; rr(g, x, y - 30, 36, 30, 7); g.fill();
    g.fillStyle = TAS.s; g.fillRect(x + 24, y - 28, 10, 26);
    g.fillStyle = TAS.l; g.fillRect(x + 4, y - 29, 18, 2);
    g.strokeStyle = TAS.o; g.lineWidth = 3; g.beginPath(); g.arc(x + 18, y - 30, 9, Math.PI, 0); g.stroke();
    for (let i = 0; i < n; i++) {
      const sx = x + 40 + (i % 3) * 9, sy = y - 6 - Math.floor(i / 3) * 7;
      g.fillStyle = SLAG; g.fillRect(sx + 1, sy + 1, 14, 6);
      g.fillStyle = GELD.b; g.fillRect(sx, sy, 14, 6);
      g.fillStyle = GELD.l; g.fillRect(sx, sy, 14, 1);
      g.fillStyle = GELD.band; g.fillRect(sx + 5, sy, 4, 6);
    }
  }

  // de vier knoppen: nummer, teken en tekst
  function icoon(g, i, x, y, kleur) {
    g.fillStyle = kleur; g.strokeStyle = kleur; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
    if (i === 0) {                                    // tas
      rr(g, x - 11, y - 5, 22, 16, 4); g.fill();
      g.beginPath(); g.arc(x, y - 5, 6, Math.PI, 0); g.stroke();
    } else if (i === 1) {                             // twee handen omhoog
      for (const s of [-1, 1]) { rr(g, x + s * 7 - 4, y - 10, 8, 14, 3); g.fill(); g.fillRect(x + s * 7 - 2, y + 2, 4, 9); }
    } else if (i === 2) {                             // bukken: pijl omlaag onder een streep
      g.fillRect(x - 12, y - 11, 24, 3);
      g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x, y + 9); g.stroke();
      g.beginPath(); g.moveTo(x - 7, y + 3); g.lineTo(x, y + 10); g.lineTo(x + 7, y + 3); g.stroke();
    } else {                                          // deur met pijl dicht
      g.strokeRect(x - 9, y - 11, 14, 22);
      g.beginPath(); g.moveTo(x + 14, y); g.lineTo(x + 6, y); g.stroke();
      g.beginPath(); g.moveTo(x + 9, y - 4); g.lineTo(x + 5, y); g.lineTo(x + 9, y + 4); g.stroke();
    }
    g.lineCap = 'butt'; g.lineJoin = 'miter';
  }
  function knop(g, i, stand) {
    const k = V.knoppen[i], A = L.ACTIES[i];
    const vl = stand === 'goed' ? '#1F4A35' : stand === 'fout' ? '#4A2024' : K.vlak2;
    const rand = stand === 'goed' || stand === 'juist' ? K.geld : stand === 'fout' ? K.gezocht : K.lijnInvoer;
    const dy = stand === 'goed' || stand === 'fout' ? 2 : 0;
    g.fillStyle = '#080B0D'; g.fillRect(k.x - 3, k.y - 3, k.b + 10, k.h + 10);
    if (!dy) { g.fillStyle = SLAG; rr(g, k.x + 3, k.y + 4, k.b, k.h, 10); g.fill(); }
    g.fillStyle = rand; rr(g, k.x, k.y + dy, k.b, k.h, 10); g.fill();
    g.fillStyle = vl; rr(g, k.x + 2, k.y + 2 + dy, k.b - 4, k.h - 4, 8); g.fill();
    if (stand === 'uit') { g.globalAlpha = 0.45; }
    // nummer
    g.fillStyle = stand === 'goed' || stand === 'juist' ? K.geld : stand === 'fout' ? K.gezocht : K.messing;
    rr(g, k.x + 10, k.y + 10 + dy, 26, 26, 6); g.fill();
    g.fillStyle = K.bgDiep; g.font = `700 16px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(i + 1), k.x + 23, k.y + 24 + dy);
    icoon(g, i, k.x + k.b - 28, k.y + 24 + dy, K.tekst2);
    g.fillStyle = K.tekst; g.font = `700 17px ${K.fTekst}`; g.textAlign = 'left';
    g.fillText(A.knop, k.x + 12, k.y + 51 + dy);
    g.fillStyle = K.tekst2; g.font = `400 12px ${K.fTekst}`;
    g.fillText(A.bij, k.x + 12, k.y + 66 + dy);
    g.globalAlpha = 1;
  }

  // alle zinnen voor de balk, één rij per zin (vooraf); index: zinnen, dan goed, dan fout per actie
  const ZIN = { h: 30 };
  let ZINNEN = [];
  function tekenZinnen(g) {
    ZINNEN = [];
    L.ACTIES.forEach(A => A.zinnen.forEach(z => ZINNEN.push({ z, soort: 'zin' })));
    L.ACTIES.forEach(A => ZINNEN.push({ z: A.goed, soort: 'goed' }));
    L.ACTIES.forEach(A => ZINNEN.push({ z: A.fout, soort: 'fout' }));
    ZINNEN.push({ z: 'Te laat. Het alarm gaat af.', soort: 'fout' });
    ZINNEN.push({ z: 'Klaar? Wacht op wat er gebeurt.', soort: 'rust' });
    g.textAlign = 'left'; g.textBaseline = 'middle';
    ZINNEN.forEach((r, i) => {
      g.font = `${r.soort === 'zin' ? 700 : 600} 16px ${K.fTekst}`;
      g.fillStyle = r.soort === 'zin' ? K.tekst : r.soort === 'goed' ? K.geld : r.soort === 'fout' ? K.gezocht : K.tekst2;
      g.fillText(r.z, 2, i * ZIN.h + ZIN.h / 2);
    });
  }
  function zinIndex(z, soort) { return ZINNEN.findIndex(r => r.z === z && (soort == null || r.soort === soort)); }

  function tekenKop(g) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    g.fillStyle = K.lijnSterk; g.fillRect(0, KOP - 1, B, 1);
    g.fillStyle = K.tekst2; g.font = `600 13px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Kies de knop die past bij wat er gebeurt', B / 2, 54);
  }

  function pips(g, st) {
    const n = st.rondes, r = 6, tussen = 22, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 24;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = SLAG; g.fillRect(x - r + 2, y - r + 2, 2 * r, 2 * r);
      g.fillStyle = !u ? (i === st.ronde && st.fase !== 'klaar' ? K.messing : K.vlak3) : u.soort === 'raak' ? K.geld : K.gezocht;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }
  function sterren(g, n, y) {
    for (let i = 0; i < 3; i++) {
      const cx = B / 2 + (i - 1) * 40, r = i === 1 ? 15 : 12, cy = y + (i === 1 ? -4 : 0);
      g.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * 0.45 : r; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
      g.closePath();
      g.fillStyle = SLAG; g.save(); g.translate(2, 3); g.fill(); g.restore();
      g.fillStyle = i < n ? K.messing : K.vlak3; g.fill();
    }
  }
  function tekenBewaker(g, naam) {
    if (!bewaker) return;
    const b = bewaker.beelden[naam] || bewaker.beelden['staan:0'];
    const s = HIJ.h / bewaker.H;
    g.fillStyle = SLAG; g.globalAlpha = 0.45; g.beginPath(); g.ellipse(HIJ.x + 6, HIJ.vloer, 30, 6, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.save(); g.translate(HIJ.x * 2, 0); g.scale(-1, 1);              // de bewaker kijkt naar links, naar jou
    g.drawImage(bewaker.doek, b.x, b.y, b.w, b.h, HIJ.x - b.ax * s, HIJ.vloer - b.ay * s, b.w * s, b.h * s);
    g.restore();
  }

  // ---- jij in beweging (B2, 19 december). Rust: licht gebogen, klaar om te gaan. Elke knop is een eigen beweging met aanloop:
  // grijpen (de arm schiet naar de kluis), handen omhoog, bukken (laag, armen over het hoofd), deur dicht (met beide handen
  // tegen de deur). Goed: hij blijft in die stand. Fout: hij schrikt terug. Klaar: rechtop. Jij kijkt naar rechts (gespiegeld).
  // De bewaker reageert ook: handen omhoog als jij goed reageert op hem, portofoon aan de mond na een fout.
  let Pb = null, Hb = null, BEW = false;
  const ACTIE_RIJ = { kluis: 'heist-grijp', bewaker: 'heist-handen', camera: 'heist-buk', deur: 'heist-deur' };
  const DUUR = { actie: 260, mis: 380 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, m = (a, b) => Object.assign({}, a, b);
    const IK = (h, dx, voet) => { const Y = 336 - h, d = Math.min(335.5, Math.hypot(dx, Y)), R = 180 / Math.PI;
      const a = Math.acos((180.1 * 180.1 + d * d - 156.2 * 156.2) / (2 * 180.1 * d)), dij = Math.atan2(dx, Y) + a;
      const s = Math.atan2(dx - 180.1 * Math.sin(dij), Y - 180.1 * Math.cos(dij)); return V(dij * R, (dij - s) * R, voet || 0); };
    const KLAAR = { l: IK(14, 26, 0), r: IK(14, -34, -6), al: A(16, 50, 'los'), ar: A(-6, 40, 'vuist'), buig: 8, kop: 0, heup: 14, draai: 2 };
    const TERUG = m(KLAAR, { al: A(-8, 60, 'los'), buig: 4, heup: 20, l: IK(20, 18, 0), r: IK(20, -40, -6) });
    const actie = (doel, cel) => ({ kant: 'zij', n: 3, duur: DUUR.actie, cel, sleutels: [
      { t: 0, h: KLAAR }, { t: 0.35, h: TERUG, in: 'uitloop' }, { t: 1, h: doel, in: (u) => w.OW.Man.tijd.doorloop(u, 0.06) }] });
    Pb.beweging('heist-rust', { kant: 'zij', n: 1, duur: 1, cel: { w: 0.5, h: 1.0, ax: 0.5 }, sleutels: [{ t: 0, h: KLAAR }] });
    Pb.beweging('heist-grijp', actie({ l: IK(26, 70, 4), r: IK(26, -60, -14), al: A(76, 6, 'grijp'), ar: A(-30, 40, 'vuist'), buig: 22, kop: 4, heup: 26, draai: 9 }, { w: 0.66, h: 1.0, ax: 0.6 }));
    Pb.beweging('heist-handen', actie({ l: IK(2, 14, 0), r: IK(2, -16, 0), al: A(146, 52, 'los'), ar: A(138, 56, 'los'), buig: -2, kop: 2, heup: 2 }, { w: 0.48, h: 1.16, ax: 0.5 }));
    Pb.beweging('heist-buk', actie({ l: IK(150, 40, 0), r: IK(150, -60, -30), al: A(120, 120, 'los'), ar: A(110, 124, 'los'), buig: 40, kop: -20, heup: 150 }, { w: 0.6, h: 1.0, ax: 0.5 }));
    Pb.beweging('heist-deur', actie({ l: IK(18, 66, 2), r: IK(18, -70, -18), al: A(86, 18, 'los'), ar: A(80, 24, 'los'), buig: 18, kop: 2, heup: 18, draai: 4 }, { w: 0.62, h: 1.0, ax: 0.58 }));
    Pb.beweging('heist-mis', { kant: 'zij', n: 2, duur: DUUR.mis, cel: { w: 0.52, h: 1.0, ax: 0.5 }, sleutels: [
      { t: 0, h: m(KLAAR, { al: A(30, 110, 'los'), ar: A(20, 104, 'los'), buig: -6, kop: -6, heup: 10, l: IK(10, 10, 0), r: IK(10, -40, -6) }) },
      { t: 1, h: m(KLAAR, { al: A(4, 30, 'vuist'), ar: A(-4, 24, 'vuist'), buig: 10, kop: -16, heup: 18, l: IK(18, 20, 0), r: IK(18, -36, -6) }), in: 'uitloop' }] });
    Pb.beweging('heist-klaar', { kant: 'zij', n: 1, duur: 1, cel: { w: 0.5, h: 1.0, ax: 0.5 }, sleutels: [
      { t: 0, h: { l: IK(2, 14, 0), r: IK(2, -14, 0), al: A(-4, 20, 'vuist'), ar: A(-8, 16, 'houd'), buig: -2, kop: 5, heup: 2 } }] });
    // de bewaker (van voren): handen omhoog, of de portofoon aan zijn mond
    Pb.beweging('heist-hij-op', { kant: 'voor', n: 1, duur: 1, cel: { w: 0.8, h: 1.14, ax: 0.5 }, sleutels: [
      { t: 0, h: { al: A(0, -70, 'los', 100), ar: A(0, -70, 'los', 100), kop: 4 } }] });
    Pb.beweging('heist-hij-roep', { kant: 'voor', n: 1, duur: 1, cel: { w: 0.72, h: 1.04, ax: 0.5 }, sleutels: [
      { t: 0, h: { ar: A(30, 150, 'vuist', 20), kop: -4, l: V(4, 4, 0), r: V(-2, 4, 0) } }] });
    return true;
  }
  const RIJ_NIEUW = ['heist-rust', 'heist-grijp', 'heist-handen', 'heist-buk', 'heist-deur', 'heist-mis', 'heist-klaar'], RIJ_OUD = ['zij', 'staan'];
  const JIJVAK = { x: JIJ.x - 72, y: VLOER - JIJ.h - 40, b: 160, h: JIJ.h + 48 };
  function naamJij(tk, st, terug, t) {
    if (!BEW) return 'zij:0';
    if (st.fase === 'klaar') return st.treffers * 2 >= st.rondes ? 'heist-klaar:0' : Pb.beeldOp('heist-mis', 1e6, tk.persoon);
    if (!terug) return 'heist-rust:0';
    const ms = t - terug.t, gekozen = terug.gekozen != null && terug.gekozen >= 0 && L.ACTIES[terug.gekozen];
    if (gekozen && (terug.soort === 'raak' || ms < DUUR.actie)) return Pb.beeldOp(ACTIE_RIJ[L.ACTIES[terug.gekozen].id], ms, tk.persoon);
    return Pb.beeldOp('heist-mis', ms - (gekozen ? DUUR.actie : 0), tk.persoon);
  }

  // ---------------------------------------------------------------- de scène per stand (naar de buffer)
  const goedId = l => l && l.soort === 'raak';
  function naarBuffer(tk, st, l, terug) {
    const buf = tk.laag('buffer'), g = buf.getContext('2d'), ls = buf.width / B;
    g.setTransform(ls, 0, 0, ls, 0, 0);
    g.drawImage(tk.laag('decor'), 0, 0, B, H);
    const klaar = st.fase === 'klaar', gewonnen = klaar && st.treffers * 2 >= st.rondes;
    const nu = st.fase === 'ronde' ? L.ACTIES[st.goed].id : null;
    const was = terug ? L.ACTIES[terug.goed].id : null;
    const fout = terug && !goedId(terug);
    kluis(g, nu === 'kluis' || (was === 'kluis') || gewonnen, gewonnen || (was === 'kluis' && goedId(terug)));
    deur(g, nu === 'deur' || (was === 'deur' && fout), was === 'deur' && !fout);
    camera(g, nu === 'camera' || was === 'camera', was === 'camera' && !fout);
    tekenBewaker(g, !BEW || !terug ? 'staan:0' : fout ? 'heist-hij-roep:0' : was === 'bewaker' ? 'heist-hij-op:0' : 'staan:0');
    buit(g, st.treffers);
    if (tk.persoon && !BEW) tk.persoon.teken(g, klaar || fout ? 'staan:0' : 'zij:0', JIJ.x, VLOER, JIJ.h);
    // zwaailicht aan na een fout, of na afloop als het mislukte
    if (fout || (klaar && !gewonnen)) {
      g.fillStyle = '#FF4A4A'; g.fillRect(KLUIS.x - 6, ACHTER.y + 2, 12, 5);
      g.globalAlpha = 0.14; g.fillStyle = '#FF3030'; g.fillRect(0, KOP, B, VLOER + 8 - KOP); g.globalAlpha = 1;
    }
    g.drawImage(tk.laag('kop'), 0, 0, B * ls, KOP * ls, 0, 0, B, KOP);
    pips(g, st);
    // de balk met de zin, en de knoppen in hun stand
    const zinnen = tk.laag('zinnen');
    g.fillStyle = K.vlak; rr(g, BALK.x, BALK.y, BALK.b, BALK.h, 8); g.fill();
    let idx = -1, kleurRand = K.lijnSterk;
    if (st.fase === 'ronde') { idx = zinIndex(st.zin, 'zin'); kleurRand = K.messing; }
    else if (terug) {
      const A = L.ACTIES[terug.goed];
      idx = terug.soort === 'raak' ? zinIndex(A.goed, 'goed') : terug.soort === 'tijd' ? zinIndex('Te laat. Het alarm gaat af.') : zinIndex(A.fout, 'fout');
      kleurRand = terug.soort === 'raak' ? K.geld : K.gezocht;
    } else if (!klaar) idx = zinIndex('Klaar? Wacht op wat er gebeurt.');
    g.fillStyle = kleurRand; g.fillRect(BALK.x, BALK.y + 6, 4, BALK.h - 12);
    if (idx >= 0) g.drawImage(zinnen, 0, idx * ZIN.h * ls, (BALK.b - 24) * ls, ZIN.h * ls, BALK.x + 14, BALK.y + (BALK.h - ZIN.h) / 2, BALK.b - 24, ZIN.h);
    for (let i = 0; i < 4; i++) {
      let s = 'rust';
      if (klaar) s = 'uit';
      else if (terug && st.fase !== 'ronde') {
        if (i === terug.gekozen) s = terug.soort === 'raak' ? 'goed' : 'fout';
        else if (i === terug.goed) s = 'juist';
        else s = 'uit';
      }
      if (s !== 'rust') knop(g, i, s);
    }
    if (klaar) sterren(g, !gewonnen ? 0 : st.treffers >= st.rondes * 0.9 ? 3 : st.treffers >= st.rondes * 0.65 ? 2 : 1, BALK.y + BALK.h / 2 + 2);
  }
  function herstel(g, buf, r) {
    const ls = buf.width / B;
    g.drawImage(buf, r.x * ls, r.y * ls, r.b * ls, r.h * ls, r.x, r.y, r.b, r.h);
  }
  // de plek die oplicht: een ring die klopt, in messing
  function oplichten(g, id, t) {
    const f = (t % 700) / 700, a = 1 - f;
    g.strokeStyle = K.messingLicht; g.lineWidth = 3; g.globalAlpha = 0.35 + 0.65 * a;
    const r = PLEK[id];
    if (id === 'kluis') { g.beginPath(); g.arc(KLUIS.x, KLUIS.y, KLUIS.r + 10 + f * 12, 0, Math.PI * 2); g.stroke(); }
    else { rr(g, r.x + 4 - f * 4, r.y + 4 - f * 4, r.b - 8 + f * 8, r.h - 8 + f * 8, 12); g.stroke(); }
    g.globalAlpha = 1;
    // uitroepteken in een ruit boven de plek
    const x = id === 'kluis' ? KLUIS.x : r.x + r.b / 2, y = id === 'kluis' ? KLUIS.y - KLUIS.r - 26 : Math.max(KOP + 16, r.y + 2);
    g.fillStyle = SLAG; g.beginPath(); g.moveTo(x + 2, y - 12); g.lineTo(x + 15, y + 2); g.lineTo(x + 2, y + 16); g.lineTo(x - 11, y + 2); g.closePath(); g.fill();
    g.fillStyle = K.messing; g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x + 13, y); g.lineTo(x, y + 14); g.lineTo(x - 13, y); g.closePath(); g.fill();
    g.fillStyle = K.bgDiep; g.fillRect(x - 2, y - 7, 4, 8); g.fillRect(x - 2, y + 4, 4, 3);
  }
  function tijdlijn(g, rest) {
    const { x, y, b, h } = TIJD;
    g.fillStyle = '#080B0D'; g.fillRect(x, y - 1, b, h + 2);
    if (rest == null) return;
    g.fillStyle = rest > 0.3 ? K.messing : K.gezocht;
    g.fillRect(x, y, Math.round(b * rest), h);
  }

  let vorigeSleutel = '', vorigeTijd = -2, vorigeId = null;
  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = kleuren();
      vorigeSleutel = ''; vorigeTijd = -2; vorigeId = null;
      tk.laag('decor', tekenDecor);
      tk.laag('kop', tekenKop);
      tk.laag('zinnen', tekenZinnen);
      tk.laag('buffer', () => {});
      // de bewaker: dezelfde tekenaar, een vaste andere persoon; nooit jouw sleutel
      const P = w.OW.Persoon;
      let zaad = ZAAD_BEWAKER, spec = P.spec(P.willekeurig(zaad, { rol: 'omstander' }));
      while (tk.persoon && spec.sleutel === tk.persoon.sleutel) spec = P.spec(P.willekeurig(++zaad, { rol: 'omstander' }));
      const css = tk.doek ? tk.doek.cssSchaal() : 1, dpr = tk.doek ? tk.doek.pixels().dpr : 1;
      bewaker = P.spritesNu(spec, { H: P.spriteMaat(HIJ.h * css, 1, dpr), rijen: BEW ? ['staan', 'heist-hij-op', 'heist-hij-roep'] : ['staan'] });
      bewaker.sleutel = spec.sleutel;
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const terug = l && l.soort !== 'wacht' && st.fase !== 'ronde' ? l : null;
      const buf = tk.laag('buffer');
      const sleutel = `${st.fase}|${st.ronde}|${terug ? terug.id + terug.soort : ''}|${tk.doek.canvas.width}x${tk.doek.canvas.height}`;
      if (sleutel !== vorigeSleutel) {
        vorigeSleutel = sleutel; vorigeTijd = -2;
        naarBuffer(tk, st, l, terug);
        g.drawImage(buf, 0, 0, B, H);
        if (terug && terug.id !== vorigeId) {
          vorigeId = terug.id;
          if (terug.soort !== 'raak' && w.OW.geluid && w.OW.geluid.speel) w.OW.geluid.speel('sirene', { luid: 0.35 });
        }
      } else if (BEW) herstel(g, buf, JIJVAK);
      if (st.fase === 'ronde') {
        const id = L.ACTIES[st.goed].id;
        herstel(g, buf, PLEK[id]);
        oplichten(g, id, t - st.begin);
      }
      // jij, elk beeld (niet in de buffer): de buffer onder je wordt eerst teruggezet
      if (BEW && tk.persoon) tk.persoon.teken(g, naamJij(tk, st, terug, t), JIJ.x, VLOER, JIJ.h, { spiegel: true });
      if (st.fase === 'klaar') return;
      const rest = spel.rest(t);
      const r = rest == null ? -1 : Math.round(rest * TIJD.b);
      if (r !== vorigeTijd) { vorigeTijd = r; tijdlijn(g, rest); }
    },
    hud(spel) {
      const st = spel.staat();
      return `Ronde ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  const T = w.OW.mg.tabel;
  MG.registreer('heist', {
    titel: T.SPELLEN.heist.naam,
    uitleg: {
      tekst: 'Je staat in de kluisgang. Steeds gebeurt er iets: de kluis gaat open, de bewaker beweegt, de camera draait of er komt iemand aan. Druk snel de knop die erbij hoort.',
      toetsen: [['1 Grijpen, 2 Handen omhoog, 3 Bukken, 4 Deur dicht', 'of tik op de knop'], ['Escape of P', 'pauze']]
    },
    soort: 'keuze',
    tabel: 'heist',
    acties: L.acties(T),
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: JIJ.h }
  });
  teken.jij = [JIJ.x - 44, VLOER - JIJ.h, 88, JIJ.h];
  teken.hij = [HIJ.x - 40, HIJ.vloer - HIJ.h, 80, HIJ.h];
})(globalThis);
