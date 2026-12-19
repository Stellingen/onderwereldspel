/* mg/teken/carjack.js (M2-MG groep 4): het beeld van carjacken, zes aanpakken (logica in gedeeld/mg/carjack.js).
 *
 * Elk spel heeft boven een toneel bij nacht (MG.decor: lucht, hoogbouw, grachtenpanden, natte straat en lantaarns) met de
 * auto op ware schaal (4,5 m naast een mens van 1,8 m), jij en de bestuurder, en onder een speelpaneel met het moment:
 *   tank      tankstation onder een verlichte overkapping; de kassier kijkt naar je (oog rood) of draait zich om (groen, NU).
 *             Bij elke goede stap sluip je een stuk dichter naar de auto.
 *   bezorger  een busje met draaiende motor voor een flat; drie knoppen (Portier, Contact, Handrem), één licht op.
 *   licht     een kruising met een stoplicht op rood; een streep loopt naar het groene stuk van de balk.
 *   garage    een parkeergarage met tl-buizen; een naald draait rond het slot naar het groene stuk.
 *   tik       een straat; jouw auto rolt naar zijn bumper; druk als je in het groene stuk bent.
 *   oprit     een villa met oprit; boven het signaal van de sleutel, onder drie golven: kies de gelijke.
 * Het groene stuk is precies het venster van het oordeel (zoals bij Sluipen): wat je ziet is wat telt.
 *
 * Tekenen volgens ontwerp 02 §4.4: toneel en paneel zijn lagen die één keer vooraf getekend worden; per beeld alleen de
 * wijzer, het licht van het moment en de mensen. Jij uit de sprites van het raamwerk, de bestuurder met Persoon.spritesNu.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.carjack) return;
  const CJ = w.OW.mg.carjack;

  const B = 360, H = 640;
  const VLOER = 376;                         // waar de voeten staan
  const LENGTE = 112;                        // 1,80 m: 1 m = 62 eenheden
  const M = LENGTE / 1.8;
  const PANEEL = { x: 12, y: 402, b: 336, h: 214 };
  const BALK = { x: 44, y: 520, b: 272, h: 26 };
  const RING = { x: 180, y: 534, r: 58 };
  const PI2 = Math.PI * 2;

  let K = null, hij = null;

  function pil(g, x, y, b, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, b, h, r); else g.rect(x, y, b, h); }
  function zachtIn(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }
  const goed = x => x === 'precies' || x === 'raak';

  // ---------------------------------------------------------------- bouwstenen voor het toneel
  function basis(g, o) {
    const D = MG.decor;
    D.lucht(g, B, VLOER, { zaad: o.zaad || 5, sterren: 30, maan: o.maan });
    D.skyline(g, B, { basis: 210, hoog: 120, zaad: (o.zaad || 5) + 3 });
    if (o.gevels !== false) D.gevels(g, -10, B + 10, VLOER - 30, { zaad: o.zaad || 5, hoog: 190, licht: 0.5 });
    D.straat(g, VLOER - 30, B, 42, { zaad: 4 });
  }
  function grond(g) {
    const D = MG.decor;
    g.fillStyle = D.lin(g, 0, VLOER + 12, 0, PANEEL.y, ['#10161C', '#0A0F14']); g.fillRect(0, VLOER + 12, B, PANEEL.y - VLOER - 12);
    D.spiegel(g, VLOER + 12, 26, { sterkte: 0.35, golf: 1 });
  }
  // een auto van opzij (rijdt naar links: neus links), x = achterkant rechts? nee: x = linkerkant, y = grond
  function autoZij(g, x, y, kleur, o) {
    o = o || {};
    const D = MG.decor, L = 4.5 * M, h = 1.42 * M, wiel = 0.33 * M;
    D.schaduw(g, x + L / 2, y, L * 0.55, 6, 0.6);
    const dk = shade(kleur, -0.35), lk = shade(kleur, 0.25);
    g.fillStyle = '#05070A';
    g.beginPath();
    g.moveTo(x + 4, y - wiel * 0.9); g.lineTo(x, y - h * 0.48); g.quadraticCurveTo(x + 4, y - h * 0.58, x + L * 0.2, y - h * 0.6);
    g.lineTo(x + L * 0.33, y - h * 0.98); g.lineTo(x + L * 0.7, y - h); g.lineTo(x + L * 0.86, y - h * 0.6); g.lineTo(x + L - 2, y - h * 0.55);
    g.lineTo(x + L, y - wiel * 0.9); g.closePath(); g.fill();
    g.save(); g.clip();
    g.fillStyle = D.lin(g, 0, y - h, 0, y, [lk, kleur, kleur, dk]); g.fillRect(x - 2, y - h - 2, L + 4, h + 4);
    // ramen
    g.fillStyle = '#0C1622';
    g.beginPath(); g.moveTo(x + L * 0.25, y - h * 0.62); g.lineTo(x + L * 0.35, y - h * 0.93); g.lineTo(x + L * 0.5, y - h * 0.94); g.lineTo(x + L * 0.5, y - h * 0.62); g.fill();
    g.beginPath(); g.moveTo(x + L * 0.53, y - h * 0.62); g.lineTo(x + L * 0.53, y - h * 0.94); g.lineTo(x + L * 0.68, y - h * 0.95); g.lineTo(x + L * 0.8, y - h * 0.62); g.fill();
    g.fillStyle = 'rgba(160,200,235,0.16)'; g.fillRect(x + L * 0.36, y - h * 0.9, 10, h * 0.26);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, y - h * 0.58, L, 2);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + L * 0.51, y - h * 0.6, 2, h * 0.5);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + L * 0.4, y - h * 0.42, 14, 3);
    g.restore();
    // lampen
    g.fillStyle = '#FFF2C8'; g.fillRect(x + 1, y - h * 0.5, 8, 6);
    g.fillStyle = '#B21E24'; g.fillRect(x + L - 7, y - h * 0.52, 6, 8);
    if (o.koplamp) { D.gloed(g, x + 4, y - h * 0.47, 30, '#FFF2C8', 0.6); }
    if (o.achterlicht) D.gloed(g, x + L - 4, y - h * 0.48, 18, '#FF3030', 0.6);
    // wielen
    for (const wx of [x + L * 0.2, x + L * 0.8]) {
      g.fillStyle = '#07090C'; g.beginPath(); g.arc(wx, y - wiel, wiel, 0, PI2); g.fill();
      g.fillStyle = '#5A646E'; g.beginPath(); g.arc(wx, y - wiel, wiel * 0.55, 0, PI2); g.fill();
      g.fillStyle = '#2A3036'; g.beginPath(); g.arc(wx, y - wiel, wiel * 0.2, 0, PI2); g.fill();
    }
  }
  // dezelfde auto, met de neus naar rechts
  function autoZijR(g, x, y, kleur, o) { const L = 4.5 * M; g.save(); g.translate(2 * x + L, 0); g.scale(-1, 1); autoZij(g, x, y, kleur, o); g.restore(); }
  // iemand achter het stuur: alleen boven de deur zichtbaar
  function inAuto(g, fn, x, y) { g.save(); g.beginPath(); g.rect(x - 40, 0, 80, y); g.clip(); fn(); g.restore(); }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const k = c => Math.max(0, Math.min(255, Math.round(f >= 0 ? c + (255 - c) * f : c * (1 + f))));
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(c => k(c).toString(16).padStart(2, '0')).join('');
  }

  // ---------------------------------------------------------------- de zes tonelen
  const TONEEL = {
    tank(g) {
      const D = MG.decor;
      basis(g, { zaad: 8, gevels: false });
      // de winkel met een groot raam (de kassier staat erachter, wordt per beeld getekend) en de overkapping
      g.fillStyle = '#1A2129'; g.fillRect(8, 186, 150, VLOER - 186);
      g.fillStyle = D.lin(g, 0, 210, 0, 330, ['#F7DFA4', '#E2B467']); g.fillRect(20, 214, 126, 96);
      g.fillStyle = '#7B5A2E'; g.fillRect(20, 286, 126, 24);                        // toonbank
      g.fillStyle = '#C8202F'; g.fillRect(8, 186, 150, 16); g.fillStyle = '#FFF'; g.font = `700 11px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Shop 24/7', 83, 194);
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(20, 300); g.lineTo(70, 214); g.lineTo(90, 214); g.lineTo(30, 310); g.fill();
      g.fillStyle = '#1D2229'; g.fillRect(0, 112, B, 22);
      g.fillStyle = '#FF7A1A'; g.fillRect(0, 132, B, 4);
      for (const x of [60, 180, 300]) { g.fillStyle = '#FFF6DA'; g.fillRect(x - 24, 136, 48, 4); }
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = D.lin(g, 0, 136, 0, VLOER, ['rgba(255,240,200,0.20)', 'rgba(255,240,200,0.03)']); g.fillRect(0, 136, B, VLOER - 136); g.restore();
      g.fillStyle = '#20262E'; g.fillRect(196, 134, 10, VLOER - 134);
      // pomp
      g.fillStyle = '#C8202F'; pil(g, 186, 280, 30, 92, 4); g.fill();
      g.fillStyle = '#0D1014'; g.fillRect(191, 292, 20, 16); g.fillStyle = '#5AD1FF'; g.fillRect(193, 294, 16, 6);
      g.strokeStyle = '#101317'; g.lineWidth = 3; g.beginPath(); g.moveTo(216, 320); g.quadraticCurveTo(232, 330, 236, 350); g.stroke();
      grond(g);
      autoZij(g, 216, VLOER, '#3D5A80');
    },
    bezorger(g) {
      const D = MG.decor;
      basis(g, { zaad: 12, gevels: false });
      g.fillStyle = '#1B1F28'; g.fillRect(6, 96, 150, VLOER - 96);
      for (let r = 0; r < 6; r++) for (let k = 0; k < 3; k++) D.raam(g, 18 + k * 46, 112 + r * 42, 30, 24, { aan: (r * 3 + k) % 4 !== 1, gordijn: k === 2 });
      g.fillStyle = '#0B0E12'; g.fillRect(62, VLOER - 52, 34, 52);                   // portiek
      D.gloed(g, 79, VLOER - 60, 26, '#FFD88A', 0.5);
      grond(g);
      // bezorgbusje (5 m): hoog en wit met een streep
      const x = 150, y = VLOER, L = 5 * M, h = 2.1 * M;
      D.schaduw(g, x + L / 2, y, L * 0.55, 6, 0.6);
      g.fillStyle = '#05070A'; pil(g, x - 1, y - h - 1, L + 2, h - 8, 10); g.fill();
      g.fillStyle = D.lin(g, 0, y - h, 0, y, ['#F2F0EA', '#D9D6CE', '#A8A49A']); pil(g, x, y - h, L, h - 10, 10); g.fill();
      g.fillStyle = '#0C1622'; g.beginPath(); g.moveTo(x + 6, y - h * 0.55); g.lineTo(x + 18, y - h + 10); g.lineTo(x + 52, y - h + 10); g.lineTo(x + 52, y - h * 0.55); g.fill();
      g.fillStyle = '#2E7D5B'; g.fillRect(x, y - h * 0.38, L, 12);
      g.fillStyle = '#FFF2C8'; g.fillRect(x + 1, y - h * 0.34, 7, 7);
      for (const wx of [x + 40, x + L - 40]) { g.fillStyle = '#07090C'; g.beginPath(); g.arc(wx, y - 20, 20, 0, PI2); g.fill(); g.fillStyle = '#5A646E'; g.beginPath(); g.arc(wx, y - 20, 10, 0, PI2); g.fill(); }
    },
    licht(g) {
      const D = MG.decor;
      basis(g, { zaad: 3 });
      D.lantaarn(g, 26, VLOER - 26, { hoog: 160 });
      // stoplicht rechts
      g.fillStyle = '#20262E'; g.fillRect(318, 150, 6, VLOER - 150);
      pil(g, 306, 150, 30, 78, 6); g.fillStyle = '#0B0D10'; g.fill();
      g.fillStyle = '#FF3A3A'; g.beginPath(); g.arc(321, 166, 8, 0, PI2); g.fill(); D.gloed(g, 321, 166, 34, '#FF3A3A', 0.6);
      g.fillStyle = '#3A2A10'; g.beginPath(); g.arc(321, 189, 8, 0, PI2); g.fill();
      g.fillStyle = '#103A20'; g.beginPath(); g.arc(321, 212, 8, 0, PI2); g.fill();
      grond(g);
      g.fillStyle = 'rgba(255,58,58,0.12)'; g.fillRect(250, VLOER + 12, 110, 30);
      g.fillStyle = '#E8E2D6'; g.fillRect(300, VLOER - 4, 6, 18);
      autoZijR(g, 30, VLOER, '#8A8F96', { koplamp: true, achterlicht: true });
    },
    garage(g) {
      const D = MG.decor;
      g.fillStyle = D.lin(g, 0, 0, 0, VLOER, ['#14181E', '#1C2128']); g.fillRect(0, 0, B, VLOER + 12);
      // plafond, pilaren, tl-buizen, vakken
      g.fillStyle = '#262C34'; g.fillRect(0, 70, B, 30);
      for (const x of [50, 170, 290]) { g.fillStyle = '#E8F6FF'; g.fillRect(x - 30, 100, 60, 4); D.gloed(g, x, 104, 70, '#BFE6FF', 0.3); }
      for (const x of [0, 236]) { g.fillStyle = '#2A3038'; g.fillRect(x, 100, 26, VLOER - 100); g.fillStyle = '#E6C229'; for (let y = VLOER - 60; y < VLOER; y += 20) g.fillRect(x, y, 26, 10); }
      g.fillStyle = '#9AA6B2'; g.font = `700 22px ${K.fKop}`; g.textAlign = 'center'; g.fillText('P2', 13, 140);
      // camera
      g.fillStyle = '#3A3F48'; g.fillRect(270, 112, 30, 12); g.fillStyle = '#FF3D52'; g.fillRect(272, 116, 4, 4); D.gloed(g, 274, 118, 10, '#FF3D52', 0.6);
      g.fillStyle = '#15191E'; g.fillRect(0, VLOER - 6, B, PANEEL.y - VLOER + 6);
      g.fillStyle = '#E6C229'; g.fillRect(40, VLOER + 4, 3, 22); g.fillRect(330, VLOER + 4, 3, 22);
      autoZij(g, 48, VLOER, '#1E1E22');
    },
    tik(g) {
      const D = MG.decor;
      basis(g, { zaad: 21 });
      D.lantaarn(g, 300, VLOER - 26, { hoog: 160 });
      grond(g);
      g.fillStyle = 'rgba(240,235,225,0.3)'; for (let x = 0; x < B; x += 40) g.fillRect(x, VLOER + 26, 20, 2);
      // zijn auto staat rechts (duur, zwart)
      autoZijR(g, 250, VLOER, '#14161A', { achterlicht: true });
    },
    oprit(g) {
      const D = MG.decor;
      D.lucht(g, B, VLOER, { zaad: 41, sterren: 60, maan: { x: 300, y: 70, r: 14 } });
      // villa
      g.fillStyle = '#1B1F28'; g.beginPath(); g.moveTo(10, VLOER); g.lineTo(10, 200); g.lineTo(110, 130); g.lineTo(210, 200); g.lineTo(210, VLOER); g.fill();
      g.strokeStyle = '#2A2F38'; g.lineWidth = 2; g.stroke();
      // deur van 2,1 m (130) en ramen van 0,8 × 0,9 m (M1, 19 december: eerst was de deur 1,55 m, lager dan jij)
      D.raam(g, 24, 212, 50, 54, { aan: true, gordijn: true }); D.raam(g, 146, 212, 50, 54, { aan: false });
      g.fillStyle = '#0D0F13'; g.fillRect(88, VLOER - 130, 44, 130);
      g.fillStyle = 'rgba(243,217,160,0.25)'; g.fillRect(92, VLOER - 126, 36, 24);
      // de sleutel ligt in de gang: een groen lampje achter de deur
      D.gloed(g, 110, 330, 14, '#3FE395', 0.7);
      // heg en grind
      g.fillStyle = '#132018'; g.fillRect(210, VLOER - 50, 150, 50);
      for (let x = 214; x < B; x += 18) { g.fillStyle = '#1B2C21'; g.beginPath(); g.arc(x, VLOER - 50, 12, Math.PI, 0); g.fill(); }
      g.fillStyle = '#1A1C20'; g.fillRect(0, VLOER - 4, B, PANEEL.y - VLOER + 4);
      g.fillStyle = 'rgba(255,255,255,0.04)'; const r = D.rng(7); for (let i = 0; i < 200; i++) g.fillRect(r() * B, VLOER + r() * 26, 1.5, 1.5);
      autoZij(g, 140, VLOER, '#E2E2E0');
    }
  };

  // ---------------------------------------------------------------- het paneel (één laag per spel: kader, balk of ring)
  function paneel(g, v) {
    const D = MG.decor, P = PANEEL;
    g.fillStyle = 'rgba(0,0,0,0.5)'; pil(g, P.x + 3, P.y + 4, P.b, P.h, 18); g.fill();
    g.fillStyle = D.lin(g, 0, P.y, 0, P.y + P.h, [K.vlak2 || '#1E2630', K.bgDiep || '#0B0F14']); pil(g, P.x, P.y, P.b, P.h, 18); g.fill();
    g.strokeStyle = K.messingDiep || '#6B5320'; g.lineWidth = 1.5; pil(g, P.x + 0.5, P.y + 0.5, P.b - 1, P.h - 1, 18); g.stroke();
    g.fillStyle = 'rgba(6,10,14,0.72)'; pil(g, B / 2 - 80, 10, 160, 28, 14); g.fill();
    if (v === 'licht' || v === 'tik') {
      const b = BALK;
      g.fillStyle = '#05080B'; pil(g, b.x - 4, b.y - 4, b.b + 8, b.h + 8, 10); g.fill();
      g.fillStyle = '#2A1416'; pil(g, b.x, b.y, b.b, b.h, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(b.x + 4, b.y + 3, b.b - 8, 3);
      for (let i = 1; i < 10; i++) { g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(b.x + i * b.b / 10, b.y + b.h - 6, 1, 6); }
    }
    if (v === 'garage') {
      const r = RING;
      D.gloed(g, r.x, r.y, r.r + 30, '#D2A84A', 0.18);
      g.fillStyle = '#0A0B0E'; g.beginPath(); g.arc(r.x, r.y, r.r + 12, 0, PI2); g.fill();
      g.fillStyle = D.lin(g, r.x - r.r, r.y - r.r, r.x + r.r, r.y + r.r, ['#E2BC62', '#A57F34', '#6F5622']); g.beginPath(); g.arc(r.x, r.y, r.r, 0, PI2); g.fill();
      g.fillStyle = '#2A2116'; g.beginPath(); g.arc(r.x, r.y, r.r - 22, 0, PI2); g.fill();
      g.fillStyle = '#0B0C0F'; g.beginPath(); g.arc(r.x, r.y - 8, 10, 0, PI2); g.fill(); g.beginPath(); g.moveTo(r.x - 6, r.y - 4); g.lineTo(r.x + 6, r.y - 4); g.lineTo(r.x + 9, r.y + 22); g.lineTo(r.x - 9, r.y + 22); g.fill();
      for (let i = 0; i < 24; i++) { const h = i * PI2 / 24; g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(r.x + Math.cos(h) * (r.r - 6) - 1, r.y + Math.sin(h) * (r.r - 6) - 1, 2, 2); }
    }
  }

  // ---------------------------------------------------------------- per beeld
  // Plakken op het pixelraster van het doek: bron en doel op hele apparaatpixels, zodat de browser kopieert in plaats van
  // herbemonstert (sneller en scherper).
  function plak(g, laag, ls, sx, sy, sb, sh, dx, dy) {
    const X = Math.round(sx * ls), Y = Math.round(sy * ls), W = Math.round(sb * ls), Hh = Math.round(sh * ls);
    if (W > 0 && Hh > 0) g.drawImage(laag, X, Y, W, Hh, Math.round(dx * ls) / ls, Math.round(dy * ls) / ls, W / ls, Hh / ls);
  }
  function pips(g, st) {
    const n = st.rondes, r = 6, tussen = Math.min(20, 140 / Math.max(1, n - 1)), x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 24;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = '#05080B'; g.fillRect(x - r + 2, y - r + 2, 2 * r, 2 * r);
      g.fillStyle = !u ? (i === st.ronde ? K.messing : K.vlak3) : goed(u) ? K.geld : K.gezocht;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }
  // Tekst per beeld kost vormgeving (shaping) op de hoofddraad. De vaste teksten van een spel staan daarom één keer in een
  // laag (atlas, in voorbereid); per beeld wordt alleen geplakt. Een tekst die er niet in staat, wordt gewoon getekend.
  let atlas = null, atlasLaag = null, atlasLs = 1;
  const sleutelVan = (t, kleur, maat, kop) => `${t}|${kleur}|${maat}|${kop ? 1 : 0}`;
  function maakAtlas(tk, lijst) {
    atlas = null; atlasLaag = null;
    // nog niet geladen letters zouden voor altijd in de laag staan: dan liever per beeld tekenen
    try { if (w.document.fonts && (!w.document.fonts.check(`700 20px ${K.fKop}`) || !w.document.fonts.check(`500 14px ${K.fTekst}`))) return; } catch (e) { return; }
    atlas = new Map();
    atlasLaag = tk.laag('teksten', g => {
      let x = 0, y = 0, rij = 0;
      g.textAlign = 'left'; g.textBaseline = 'middle';
      for (const [t, kleur, maat, kop] of lijst) {
        const k = sleutelVan(t, kleur, maat, kop);
        if (atlas.has(k)) continue;
        g.font = `${kop ? 700 : 500} ${maat}px ${kop ? K.fKop : K.fTekst}`;
        const tb = g.measureText(t).width, b = Math.ceil(tb) + 6, h = Math.ceil(maat * 1.5) + 4;
        if (x + b > B) { x = 0; y += rij; rij = 0; }
        g.fillStyle = kleur; g.fillText(t, x + 3, y + h / 2);
        atlas.set(k, { x, y, b, h, tb });
        x += b; rij = Math.max(rij, h);
      }
    });
    atlasLs = atlasLaag ? atlasLaag.width / B : 1;
  }
  function tekst(g, t, x, y, kleur, maat, kop) {
    const c = atlas && atlasLaag ? atlas.get(sleutelVan(t, kleur, maat, kop)) : null;
    if (c) { plak(g, atlasLaag, atlasLs, c.x, c.y, c.b, c.h, x - c.tb / 2 - 3, y - c.h / 2); return; }
    g.fillStyle = kleur; g.font = `${kop ? 700 : 500} ${maat}px ${kop ? K.fKop : K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y);
  }
  // alle teksten die een variant per beeld kan tonen (zelfde argumenten als tekst())
  function vasteTeksten(v) {
    const L = [['✓', K.geld, 30, true], ['✕', K.gezocht, 30, true]];
    if (v === 'licht' || v === 'garage' || v === 'tik') {
      L.push([v === 'licht' ? 'Druk als de streep in het groen staat' : v === 'tik' ? 'Druk als je in het groen bent' : 'Druk als de naald in het groen staat', K.tekst2, 14, false],
        ['Spatie, Enter of tik', K.tekst2, 12, false], ['Nu!', K.bgDiep, 20, true]);
    } else if (v === 'tank') {
      L.push(['Goed zo. Volgende stap.', K.tekst2, 14, false], ['Hij kijkt. Wacht tot hij zich omdraait.', K.tekst2, 14, false], ['Sluip nu!', K.bgDiep, 20, true]);
    } else if (v === 'bezorger') {
      for (let i = 0; i < 3; i++) {
        L.push([String(i + 1), K.bgDiep, 26, true], [String(i + 1), K.messingLicht, 26, true], [STAPPEN[i], K.bgDiep, 15, true], [STAPPEN[i], K.tekst, 15, true]);
      }
      L.push(['Tik wat oplicht', K.tekst, 15, true], ['Wacht tot er iets oplicht', K.tekst2, 15, false]);
    } else if (v === 'oprit') {
      L.push(['Sleutel', '#3FE395', 11, true], ['Kies de golf die gelijk is: 1, 2, 3 of tik', K.tekst2, 12, false]);
      for (let i = 0; i < 3; i++) L.push([String(i + 1), K.tekst2, 13, true]);
    }
    return L;
  }
  function knopPil(g, x, y, b, h, tekst_, kleur, op) {
    g.fillStyle = 'rgba(0,0,0,0.45)'; pil(g, x + 2, y + 3, b, h, h / 2); g.fill();
    g.fillStyle = kleur; pil(g, x, y, b, h, h / 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.2)'; pil(g, x + 6, y + 3, b - 12, h * 0.22, 4); g.fill();
    tekst(g, tekst_, x + b / 2, y + h / 2 + 1, op, 20, true);
  }
  function tekenHij(g, naam, x, y, h, spiegel) {
    if (!hij) return;
    const b = hij.beelden[naam] || hij.beelden['staan:0'];
    const s = h / hij.H, dx = x - b.ax * s, dy = y - b.ay * s;
    if (spiegel) { g.save(); g.translate(x * 2, 0); g.scale(-1, 1); g.drawImage(hij.doek, b.x, b.y, b.w, b.h, dx, dy, b.w * s, b.h * s); g.restore(); }
    else g.drawImage(hij.doek, b.x, b.y, b.w, b.h, dx, dy, b.w * s, b.h * s);
  }
  // ---------------------------------------------------------------- beweging (B3, 19 december)
  // De man kijkt opzij naar links; waar hij naar rechts werkt, spiegelen. Per aanpak de handeling in drie delen (aanloop,
  // actie, uitloop), uit sleutelstanden (overleg personage, B1). Een goede druk start zijn handeling in het beeld van de druk
  // (op l.t uit de logica), een misser een schrikreactie; tussendoor kijkt hij om zich heen.
  //   cj-loer    staan en om zich heen kijken (lus)            cj-gebukt  gebukt loeren naar de kassier (lus, pomp)
  //   cj-trek    portier: reiken, grijpen, rukken, terugveren   cj-inleun  voorover de auto in: contact of handrem
  //   cj-pruts   aan het slot met beide handen (lus, garage)    cj-draai   een pin om: draaien en terug
  //   cj-houd    de versterker voor zich (lus, oprit)           cj-wijs    de versterker naar de deur duwen
  //   cj-schrik  mis: rechtop, een halve stap terug, handen op  cj-instap  klaar: naar het portier, bukken, instappen
  const CJB = {
    'cj-loer': [6, 2600, true], 'cj-gebukt': [4, 2200, true], 'cj-trek': [6, 560], 'cj-inleun': [6, 640], 'cj-pruts': [4, 640, true],
    'cj-draai': [4, 380], 'cj-houd': [4, 2400, true], 'cj-wijs': [4, 420], 'cj-schrik': [4, 420], 'cj-instap': [6, 720]
  };
  const RIJEN_CJ = {
    tank: ['staan', 'sluipen', 'cj-gebukt', 'cj-trek', 'cj-schrik', 'cj-instap'],
    bezorger: ['staan', 'cj-loer', 'cj-trek', 'cj-inleun', 'cj-schrik', 'cj-instap'],
    licht: ['staan', 'cj-loer', 'cj-trek', 'cj-schrik', 'cj-instap'],
    garage: ['staan', 'cj-loer', 'cj-pruts', 'cj-draai', 'cj-schrik', 'cj-instap'],
    tik: ['staan', 'cj-loer', 'cj-trek', 'cj-schrik', 'cj-instap'],
    oprit: ['staan', 'cj-houd', 'cj-wijs', 'cj-schrik', 'cj-instap']
  };
  let bewegingKlaar = false;
  function bewegingen() {
    const P = w.OW && w.OW.Persoon, Man = w.OW && w.OW.Man;
    if (bewegingKlaar || !P || !P.beweging || !Man || !Man.houding) return;
    const { been, arm } = Man.houding;
    const reg = (naam, sleutels, cel) => P.beweging(naam, { kant: 'zij', n: CJB[naam][0], duur: CJB[naam][1], lus: !!CJB[naam][2], sleutels, cel: cel || { w: 0.72, h: 1.06, ax: 0.56 } });
    const STA = { l: been(4, 6, 0), r: been(-6, 8, -2), al: arm(-4, 14, 'vuist'), ar: arm(2, 12, 'vuist'), buig: 4 };
    reg('cj-loer', [
      { t: 0, h: STA },
      { t: 0.3, h: Object.assign({}, STA, { draai: -14, bdraai: 4, kop: -14, buig: 0, al: arm(-14, 20, 'vuist'), ar: arm(8, 24, 'vuist') }), in: 'aanUit' },
      { t: 0.45, h: Object.assign({}, STA, { draai: -14, bdraai: 4, kop: -12, buig: 0, al: arm(-14, 20, 'vuist'), ar: arm(8, 24, 'vuist') }), in: 'lineair' },
      { t: 0.75, h: Object.assign({}, STA, { draai: 12, kop: 12, buig: 8, r: been(-2, 12, 0), ar: arm(-10, 18, 'vuist') }), in: 'aanUit' },
      { t: 1, h: STA, in: 'aanUit' }
    ]);
    const GEBUKT = { l: been(42, 72, 4), r: been(-6, 66, -26), al: arm(22, 62, 'vuist'), ar: arm(-10, 50, 'vuist'), buig: 22, kop: -10 };
    reg('cj-gebukt', [
      { t: 0, h: GEBUKT },
      { t: 0.5, h: Object.assign({}, GEBUKT, { kop: -2, draai: 5, buig: 25 }), in: 'aanUit' },
      { t: 1, h: GEBUKT, in: 'aanUit' }
    ], { w: 0.7, h: 1.0, ax: 0.56 });
    reg('cj-trek', [
      { t: 0, h: { l: been(8, 12, 0), r: been(-12, 14, -4), al: arm(34, 76, 'grijp'), ar: arm(-10, 30, 'vuist'), buig: -3 } },
      { t: 0.3, h: { l: been(30, 24, 0), r: been(-22, 16, -8), al: arm(80, 6, 'grijp'), ar: arm(-22, 30, 'vuist'), buig: 14, kop: 4 }, in: 'aanzet' },
      { t: 0.45, h: { l: been(30, 26, 0), r: been(-22, 18, -8), al: arm(78, 12, 'vuist'), ar: arm(-22, 30, 'vuist'), buig: 14, kop: 4 }, in: 'lineair' },
      { t: 0.75, h: { l: been(14, 30, 0), r: been(-26, 32, -10), al: arm(40, 84, 'vuist'), ar: arm(-34, 40, 'vuist'), buig: -9, kop: -4 }, in: 'aanzet' },
      { t: 1, h: { l: been(6, 10, 0), r: been(-8, 12, 0), al: arm(30, 62, 'vuist'), ar: arm(-6, 20, 'vuist'), buig: 0 }, in: 'uitloop' }
    ], { w: 0.86, h: 1.06, ax: 0.6 });
    reg('cj-inleun', [
      { t: 0, h: STA },
      { t: 0.32, h: { l: been(34, 40, 0), r: been(-24, 20, -10), al: arm(72, 20, 'grijp'), ar: arm(12, 40, 'vuist'), buig: 38, kop: 10 }, in: 'aanzet' },
      { t: 0.6, h: { l: been(34, 42, 0), r: been(-24, 22, -10), al: arm(64, 42, 'vuist'), ar: arm(16, 40, 'vuist'), buig: 41, kop: 12 }, in: 'aanUit' },
      { t: 1, h: STA, in: 'uitloop' }
    ], { w: 0.86, h: 1.06, ax: 0.6 });
    const PRUTS = { l: been(60, 100, 0), r: been(-10, 92, -30), al: arm(30, 64, 'grijp'), ar: arm(20, 78, 'grijp'), buig: 22, kop: 18 };
    reg('cj-pruts', [
      { t: 0, h: PRUTS },
      { t: 0.5, h: Object.assign({}, PRUTS, { al: arm(36, 54, 'grijp'), ar: arm(16, 88, 'grijp'), kop: 20 }), in: 'aanUit' },
      { t: 1, h: PRUTS, in: 'aanUit' }
    ], { w: 0.74, h: 1.0, ax: 0.58 });
    reg('cj-draai', [
      { t: 0, h: PRUTS },
      { t: 0.35, h: Object.assign({}, PRUTS, { al: arm(40, 40, 'vuist'), ar: arm(12, 100, 'vuist'), buig: 14, kop: 8, draai: -6 }), in: 'aanzet' },
      { t: 1, h: PRUTS, in: 'uitloop' }
    ], { w: 0.74, h: 1.0, ax: 0.58 });
    const HOUD = { l: been(6, 8, 0), r: been(-8, 10, -2), al: arm(62, 44, 'houd'), ar: arm(-4, 14, 'vuist'), buig: 5, kop: 6 };
    reg('cj-houd', [
      { t: 0, h: HOUD },
      { t: 0.5, h: Object.assign({}, HOUD, { al: arm(66, 38, 'houd'), draai: 4, kop: 2 }), in: 'aanUit' },
      { t: 1, h: HOUD, in: 'aanUit' }
    ]);
    reg('cj-wijs', [
      { t: 0, h: HOUD },
      { t: 0.4, h: { l: been(22, 16, 0), r: been(-16, 12, -6), al: arm(86, 6, 'houd'), ar: arm(-12, 20, 'vuist'), buig: 10, kop: 2 }, in: 'aanzet' },
      { t: 1, h: HOUD, in: 'uitloop' }
    ], { w: 0.8, h: 1.06, ax: 0.6 });
    reg('cj-schrik', [
      { t: 0, h: STA },
      { t: 0.25, h: { l: been(-8, 14, 0), r: been(-32, 30, -8), al: arm(56, 118, 'los'), ar: arm(44, 126, 'los'), buig: -14, kop: -12 }, in: 'aanzet' },
      { t: 1, h: { l: been(0, 6, 0), r: been(-10, 12, 0), al: arm(12, 60, 'los'), ar: arm(8, 60, 'los'), buig: -2, kop: -4 }, in: 'uitloop' }
    ]);
    reg('cj-instap', [
      { t: 0, h: STA },
      { t: 0.3, h: { l: been(36, 30, 0), r: been(-14, 14, -6), al: arm(72, 20, 'grijp'), ar: arm(-6, 20, 'vuist'), buig: 10 }, in: 'aanUit' },
      { t: 0.7, h: { l: been(60, 90, 0), r: been(-10, 72, -24), al: arm(42, 60, 'grijp'), ar: arm(60, 40, 'grijp'), buig: 40, kop: 20 }, in: 'aanUit' },
      { t: 1, h: { l: been(76, 110, 0), r: been(0, 92, -20), al: arm(40, 70, 'grijp'), ar: arm(56, 50, 'grijp'), buig: 46, kop: 24 }, in: 'uitloop' }
    ], { w: 0.86, h: 1.06, ax: 0.6 });
    bewegingKlaar = true;
  }
  // beeld van een beweging op ms sinds het begin (een lus loopt rond, een eenmalige blijft op zijn laatste beeld)
  function cjb(rij, ms) {
    const [n, duur, lus] = CJB[rij];
    const p = lus ? ((ms / duur) % 1 + 1) % 1 : Math.max(0, Math.min(1, ms / duur));
    return rij + ':' + Math.min(n - 1, Math.floor(p * (lus ? n : n - 0.001)));
  }
  let sluipNamen = null, sluipPas = 45;
  const uitCyclus = (namen, deel) => namen[Math.floor(((deel % 1) + 1) % 1 * namen.length) % namen.length];
  const fijn = (beelden, rij) => { const n = beelden.includes(rij + ':0.5') ? 16 : 8; return Array.from({ length: n }, (_, i) => rij + ':' + (n === 16 ? i / 2 : i)); };

  const SPIEGEL = { spiegel: true };
  function jij(tk, g, naam, x, y, spiegel) { if (tk.persoon) tk.persoon.teken(g, naam, x, y, LENGTE, spiegel ? SPIEGEL : undefined); }

  // de stand van de vorige druk, voor de nagloed van het paneel
  function nagloed(st, t) {
    const l = st.laatste;
    if (!l || l.soort === 'wacht') return null;
    const leeftijd = t - l.t;
    return leeftijd < 420 ? { l, k: 1 - leeftijd / 420, leeftijd } : null;
  }

  // ---- timing: balk (licht, tik) en ring (garage)
  function timingBeeld(v, g, spel, tk, st) {
    const t = tk.t, bron = tk.telefoon ? 'tik' : 'toets', ven = spel.venster(bron), n = nagloed(st, t);
    const ronde = st.fase === 'ronde';
    const p = ronde ? spel.voortgang(t) : n && n.l.voortgang != null ? n.l.voortgang : null;
    const plek = ronde ? st.plek : n ? n.l.plek : st.plek;
    const begin = ronde ? st.begin : n ? n.l.rondeBegin : st.begin, doel = ronde ? st.doel : n ? n.l.rondeDoel : st.doel;
    const duur = Math.max(1, doel - begin);
    let inZone = false;
    if (v === 'garage') {
      const r = RING, hoek0 = -Math.PI / 2 - (0.6 + 0.3 * plek) * PI2, doelHoek = -Math.PI / 2, w_ = (doelHoek - hoek0) / duur;
      const a = ven.vroeg * w_, b = ven.laat * w_;
      g.lineCap = 'butt';
      g.strokeStyle = K.geld; g.lineWidth = 16; g.globalAlpha = ronde ? 0.95 : 0.5;
      g.beginPath(); g.arc(r.x, r.y, r.r - 11, doelHoek - a, doelHoek + b); g.stroke(); g.globalAlpha = 1;
      g.strokeStyle = K.bgDiep; g.lineWidth = 3; g.beginPath(); g.arc(r.x, r.y, r.r - 11, doelHoek - 0.005, doelHoek + 0.005); g.stroke();
      if (p != null) {
        const h = hoek0 + Math.min(p, 1 + 0.4) * (doelHoek - hoek0);
        inZone = ronde && h >= doelHoek - a && h <= doelHoek + b;
        g.strokeStyle = '#05080B'; g.lineWidth = 7; g.lineCap = 'round';
        g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x + Math.cos(h) * (r.r + 4), r.y + Math.sin(h) * (r.r + 4)); g.stroke();
        g.strokeStyle = inZone ? K.geld : '#F2F0EA'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x + Math.cos(h) * (r.r + 4), r.y + Math.sin(h) * (r.r + 4)); g.stroke();
        g.fillStyle = '#F2F0EA'; g.beginPath(); g.arc(r.x, r.y, 6, 0, PI2); g.fill();
      }
    } else {
      const b = BALK, c = b.x + (0.45 + 0.4 * plek) * b.b, x0 = b.x + 6, v_ = (c - x0) / duur;
      const za = ven.vroeg * v_, zb = ven.laat * v_;
      g.fillStyle = K.geld; g.globalAlpha = ronde ? 0.95 : 0.55; pil(g, c - za, b.y + 2, za + zb, b.h - 4, 5); g.fill(); g.globalAlpha = 1;
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(c - 0.5, b.y + 2, 1, b.h - 4);
      if (p != null) {
        const x = Math.min(b.x + b.b - 4, x0 + p * (c - x0));
        inZone = ronde && x >= c - za && x <= c + zb;
        if (v === 'tik') {
          // een kleine auto als wijzer
          g.fillStyle = '#05080B'; pil(g, x - 14, b.y - 18, 28, 14, 5); g.fill();
          g.fillStyle = inZone ? K.geld : '#B0262C'; pil(g, x - 13, b.y - 17, 26, 12, 4); g.fill();
          g.fillStyle = '#05080B'; g.beginPath(); g.arc(x - 7, b.y - 5, 3.5, 0, PI2); g.arc(x + 7, b.y - 5, 3.5, 0, PI2); g.fill();
        }
        g.fillStyle = '#05080B'; g.fillRect(x - 3, b.y - 8, 6, b.h + 16);
        g.fillStyle = inZone ? K.geld : '#F2F0EA'; g.fillRect(x - 2, b.y - 7, 4, b.h + 14);
      }
    }
    if (n) { g.globalAlpha = n.k; tekst(g, goed(n.l.soort) ? '✓' : '✕', B / 2, PANEEL.y + 40, goed(n.l.soort) ? K.geld : K.gezocht, 30, true); g.globalAlpha = 1; }
    else if (ronde) {
      if (inZone) knopPil(g, B / 2 - 60, PANEEL.y + 18, 120, 40, 'Nu!', K.geld, K.bgDiep);
      else tekst(g, v === 'licht' ? 'Druk als de streep in het groen staat' : v === 'tik' ? 'Druk als je in het groen bent' : 'Druk als de naald in het groen staat', B / 2, PANEEL.y + 38, K.tekst2, 14);
    }
    tekst(g, 'Spatie, Enter of tik', B / 2, PANEEL.y + PANEEL.h - 20, K.tekst2, 12);
    return inZone;
  }

  // ---- reactie: tank (één knop) en bezorger (drie)
  const STAPPEN = ['Portier', 'Contact', 'Handrem'];
  function reactieBeeld(v, g, spel, tk, st) {
    const t = tk.t, bron = tk.telefoon ? 'tik' : 'toets', m = spel.moment(t, bron), n = nagloed(st, t);
    const P = PANEEL;
    if (v === 'tank') {
      // het oog: rood en open als hij kijkt, groen en dicht als hij wegkijkt
      const cx = B / 2, cy = P.y + 92, nu = m.fase === 'nu';
      g.fillStyle = nu ? K.geld : K.gezocht; g.globalAlpha = 0.18; g.beginPath(); g.arc(cx, cy, 52, 0, PI2); g.fill(); g.globalAlpha = 1;
      g.strokeStyle = nu ? K.geld : K.gezocht; g.lineWidth = 5;
      g.beginPath(); g.moveTo(cx - 44, cy); g.quadraticCurveTo(cx, cy - (nu ? 6 : 36), cx + 44, cy); g.quadraticCurveTo(cx, cy + (nu ? 6 : 36), cx - 44, cy); g.stroke();
      if (!nu) { g.fillStyle = K.gezocht; g.beginPath(); g.arc(cx, cy, 13, 0, PI2); g.fill(); g.fillStyle = K.bgDiep; g.beginPath(); g.arc(cx, cy, 5, 0, PI2); g.fill(); }
      if (nu) {
        knopPil(g, B / 2 - 70, P.y + 14, 140, 40, 'Sluip nu!', K.geld, K.bgDiep);
        g.fillStyle = '#05080B'; pil(g, 60, P.y + 150, 240, 10, 5); g.fill();
        g.fillStyle = K.geld; pil(g, 60, P.y + 150, 240 * (1 - m.deel), 10, 5); g.fill();
      } else if (!n) tekst(g, m.fase === 'pauze' ? 'Goed zo. Volgende stap.' : 'Hij kijkt. Wacht tot hij zich omdraait.', B / 2, P.y + 34, K.tekst2, 14);
    } else {
      const nu = m.fase === 'nu', goedePlek = st.plek;
      for (let i = 0; i < 3; i++) {
        const x = 18 + i * 110, y = P.y + 62, b = 104, h = 96, aan = nu && i === goedePlek;
        let kleur = K.vlak2;
        if (n && n.l.plek === i) kleur = goed(n.l.soort) ? K.geld : K.gezocht;
        g.fillStyle = 'rgba(0,0,0,0.5)'; pil(g, x + 2, y + 3, b, h, 14); g.fill();
        g.fillStyle = aan ? K.geld : kleur; pil(g, x, y, b, h, 14); g.fill();
        if (aan) { g.globalAlpha = 0.3 + 0.2 * Math.sin(t / 60); g.strokeStyle = K.geld; g.lineWidth = 6; pil(g, x - 4, y - 4, b + 8, h + 8, 16); g.stroke(); g.globalAlpha = 1; }
        tekst(g, String(i + 1), x + b / 2, y + 30, aan ? K.bgDiep : K.messingLicht, 26, true);
        tekst(g, STAPPEN[i], x + b / 2, y + 66, aan ? K.bgDiep : K.tekst, 15, true);
      }
      if (nu) { g.fillStyle = '#05080B'; pil(g, 40, P.y + 174, 280, 8, 4); g.fill(); g.fillStyle = K.geld; pil(g, 40, P.y + 174, 280 * (1 - m.deel), 8, 4); g.fill(); }
      tekst(g, nu ? 'Tik wat oplicht' : 'Wacht tot er iets oplicht', B / 2, P.y + 32, nu ? K.tekst : K.tekst2, 15, nu);
    }
    if (n) { g.globalAlpha = n.k; tekst(g, goed(n.l.soort) ? '✓' : '✕', B / 2, P.y + 34, goed(n.l.soort) ? K.geld : K.gezocht, 30, true); g.globalAlpha = 1; }
    return m;
  }

  // ---- keuze: oprit (golven)
  function golf(g, gv, x, y, b, h, kleur, lw) {
    g.strokeStyle = kleur; g.lineWidth = lw || 2.5; g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const f = i / 60; let s = Math.sin(f * gv.n * PI2); if (gv.blok) s = s >= 0 ? 1 : -1;
      const yy = y + h / 2 - s * gv.hoog * h * 0.42;
      if (i) g.lineTo(x + f * b, yy); else g.moveTo(x + f * b, yy);
    }
    g.stroke();
  }
  function keuzeBeeld(g, spel, tk, st) {
    const t = tk.t, P = PANEEL, n = nagloed(st, t), ronde = st.fase === 'ronde';
    const R = ronde ? st : n ? spel.rooster[n.l.ronde] : st;
    const golven = R.golven, goedI = R.goed;
    // het scherm van de versterker: het signaal van de sleutel
    g.fillStyle = '#05090B'; pil(g, 40, P.y + 14, 280, 64, 10); g.fill();
    g.strokeStyle = '#1E3A2C'; g.lineWidth = 1; for (let x = 60; x < 320; x += 20) { g.beginPath(); g.moveTo(x, P.y + 18); g.lineTo(x, P.y + 74); g.stroke(); }
    tekst(g, 'Sleutel', 72, P.y + 24, '#3FE395', 11, true);
    if (golven) golf(g, golven[goedI], 56, P.y + 26, 248, 48, '#3FE395', 3);
    for (let i = 0; i < 3; i++) {
      const x = 18 + i * 110, y = P.y + 92, b = 104, h = 80;
      let rand = K.lijnSterk;
      if (n && n.l.keus === i) rand = goed(n.l.soort) ? K.geld : K.gezocht;
      if (n && !goed(n.l.soort) && i === n.l.goed) rand = K.geld;
      g.fillStyle = K.vlak2; pil(g, x, y, b, h, 12); g.fill();
      g.strokeStyle = rand; g.lineWidth = n && (n.l.keus === i || i === n.l.goed) ? 3 : 1.5; pil(g, x, y, b, h, 12); g.stroke();
      if (golven) golf(g, golven[i], x + 10, y + 12, b - 20, 44, K.messingLicht, 2.2);
      tekst(g, String(i + 1), x + b / 2, y + h - 12, K.tekst2, 13, true);
    }
    if (ronde && isFinite(spel.antwoordTijd)) {
      const rest = Math.max(0, 1 - (t - st.begin) / spel.antwoordTijd);
      g.fillStyle = '#05080B'; pil(g, 40, P.y + 184, 280, 8, 4); g.fill();
      g.fillStyle = rest < 0.25 ? K.gezocht : K.messing; pil(g, 40, P.y + 184, 280 * rest, 8, 4); g.fill();
    }
    tekst(g, 'Kies de golf die gelijk is: 1, 2, 3 of tik', B / 2, P.y + P.h - 12, K.tekst2, 12);
  }

  // ---------------------------------------------------------------- de spellen registreren
  const TITEL = { tank: 'Pomp', bezorger: 'Bezorger', licht: 'Stoplicht', garage: 'Garage', tik: 'Tikje', oprit: 'Oprit' };
  const UITLEG = {
    tank: 'Hij rekent af en de sleutel zit erin. Sluip een stap dichterbij zodra hij zich omdraait. Te vroeg en hij ziet je.',
    bezorger: 'De motor draait, hij rent de trap op. Tik wat oplicht voor hij weer beneden is: portier, contact, handrem.',
    licht: 'Hij staat voor rood. Druk als de streep in het groene stuk staat: portier open, hij eruit, gas erop.',
    garage: 'Geen mens te zien, wel camera’s. Druk als de naald in het groene stuk staat, pin voor pin.',
    tik: 'Een tikje tegen zijn bumper, hij stapt uit en jij stapt in. Druk als je in het groene stuk bent.',
    oprit: 'Keyless. De sleutel ligt in de gang. Kies de golf die gelijk is aan het signaal van de sleutel.'
  };
  const TOETS = {
    timing: [['Spatie, Enter of tik', 'nu'], ['Escape of P', 'pauze']],
    tank: [['Spatie, Enter of tik', 'sluipen'], ['Escape of P', 'pauze']],
    bezorger: [['1, 2 of 3 of tik', 'wat oplicht'], ['Escape of P', 'pauze']],
    oprit: [['1, 2 of 3 of tik', 'de golf'], ['Escape of P', 'pauze']]
  };

  for (const v of CJ.ids) {
    const V = CJ.VARIANTEN[v];
    const teken = {
      voorbereid(tk) {
        K = MG.kleuren();
        tk.laag('toneel', g => { TONEEL[v](g); MG.decor.vignet(g, B, PANEEL.y, 0.45); });   // vignet onder de mensen
        tk.laag('paneel', g => paneel(g, v));
        maakAtlas(tk, vasteTeksten(v));
        if (v === 'tik') tk.laag('auto', g => autoZijR(g, 0, VLOER, '#B0262C', { koplamp: true }));
        const P = w.OW.Persoon;
        let zaad = 4410 + v.length, spec = P.spec(P.willekeurig(zaad, { rol: 'bestuurder' }));
        while (tk.persoon && spec.sleutel === tk.persoon.sleutel) spec = P.spec(P.willekeurig(++zaad, { rol: 'bestuurder' }));
        const css = tk.doek ? tk.doek.cssSchaal() : 1, dpr = tk.doek ? tk.doek.pixels().dpr : 1;
        sluipNamen = fijn(tk.persoon ? tk.persoon.beelden : [], 'sluipen');
        const pasVan = rij => { const d = P.bewegingDuur(rij, tk.persoon); return d && d.pas ? d.pas * LENGTE : null; };
        sluipPas = pasVan('sluipen') || sluipPas;
        hij = v === 'garage' || v === 'oprit' ? null : P.spritesNu(spec, { H: P.spriteMaat(LENGTE * css, 1, dpr), rijen: ['zij', 'staan', 'achter'] });
      },
      beeld(g, spel, a, tk) {
        const t = tk.t, st = spel.staat(), l = st.laatste;
        const toneel = tk.laag('toneel'), ls = toneel.width / B;
        plak(g, toneel, ls, 0, 0, B, PANEEL.y, 0, 0);
        const leeftijd = l ? t - l.t : 1e9;
        const mis = l && l.soort !== 'wacht' && !goed(l.soort) && leeftijd < 420 && st.fase !== 'klaar';
        const schok = mis ? Math.round(Math.sin(leeftijd / 20) * 5 * (1 - leeftijd / 420)) : 0;
        const klaar = st.fase === 'klaar';
        const voor = Math.min(st.treffers, st.rondes) / st.rondes;          // hoe ver je bent
        // ---- jij: wat je doet hangt aan de laatste druk (l.t uit de logica), dus het begint in het beeld van de druk
        const raak = l && goed(l.soort);
        const ACTIE = { tank: 'cj-trek', bezorger: l && l.plek === 0 ? 'cj-trek' : 'cj-inleun', licht: 'cj-trek', garage: 'cj-draai', tik: 'cj-trek', oprit: 'cj-wijs' }[v];
        const RUST = { tank: 'cj-gebukt', garage: 'cj-pruts', oprit: 'cj-houd' }[v] || 'cj-loer';
        const loopMs = v === 'tank' && raak ? 500 : 0;                         // pomp: eerst sluipen, dan de handeling
        const actieMs = CJB[ACTIE][1];
        // klaar en gelukt: na de laatste handeling stap je in (en ben je weg in de auto)
        const instap = klaar && raak ? leeftijd - loopMs - actieMs : -1;
        let houding = null, alfa = 1;
        if (instap >= 0) { houding = cjb('cj-instap', instap); alfa = instap < 560 ? 1 : Math.max(0, 1 - (instap - 560) / 200); }
        else if (mis || (l && !raak && l.soort !== 'wacht' && leeftijd < 420)) houding = cjb('cj-schrik', leeftijd);
        else if (raak && v !== 'tank' && leeftijd < actieMs) houding = cjb(ACTIE, leeftijd);
        else if (klaar && v === 'tank' && raak && leeftijd >= loopMs) houding = cjb('cj-trek', leeftijd - loopMs);
        else if (v === 'garage' && t % 4200 > 2900) houding = cjb('cj-loer', (t % 4200 - 2900) * 2);   // even om zich heen kijken
        else houding = cjb(RUST, t);
        const zet = (naam, x, y, sp) => { if (alfa <= 0) return; if (alfa < 1) g.globalAlpha = alfa; jij(tk, g, naam, x, y, sp); g.globalAlpha = 1; };
        if (v === 'tank') {
          const m = spel.moment(t, tk.telefoon ? 'tik' : 'toets');
          tekenHij(g, m.fase === 'nu' ? 'achter:0' : 'staan:0', 92, 330, LENGTE * 0.82);
          if (m.fase !== 'nu' && !klaar) { g.fillStyle = K.gezocht; g.globalAlpha = 0.25 + 0.15 * Math.sin(t / 120); g.beginPath(); g.moveTo(92, 268); g.lineTo(60 + 230 * voor, VLOER); g.lineTo(130 + 230 * voor, VLOER); g.fill(); g.globalAlpha = 1; }
          const lopend = raak && leeftijd < loopMs;
          const x0 = 20 + 200 * (st.treffers - 1) / st.rondes;
          const x = lopend ? x0 + 200 / st.rondes * zachtIn(leeftijd / loopMs) : 20 + 200 * voor;
          // sluipen op de afgelegde weg: de voet schuift niet
          zet(lopend ? uitCyclus(sluipNamen, (x - x0) / sluipPas) : houding, x + schok, VLOER + 4, true);
        } else if (v === 'bezorger') {
          // de bezorger rent de trap op: zijn verlichte raam klimt per ronde
          const m = spel.moment(t, tk.telefoon ? 'tik' : 'toets');
          const r = st.fase === 'klaar' ? 5 : m.fase === 'nu' ? 2 + m.deel * 3 : m.fase === 'wacht' ? 1 : 0;
          g.fillStyle = '#FFE3A0'; g.globalAlpha = 0.85; g.fillRect(64, VLOER - 64 - r * 42, 30, 14); g.globalAlpha = 1;
          MG.decor.gloed(g, 79, VLOER - 57 - r * 42, 30, '#FFE3A0', 0.35);
          // uitlaatgas: de motor draait
          for (let i = 0; i < 3; i++) { const f = ((t / 700) + i / 3) % 1; g.fillStyle = `rgba(200,210,220,${0.25 * (1 - f)})`; g.beginPath(); g.arc(150 + 5 * M + 6 + f * 30, VLOER - 16 - f * 18, 4 + f * 10, 0, PI2); g.fill(); }
          zet(houding, 118 + schok, VLOER + 4, true);
        } else if (v === 'licht') {
          if (st.treffers < 2 || !klaar) inAuto(g, () => tekenHij(g, 'zij:0', 30 + 4.5 * M * 0.55, VLOER + 30, LENGTE * 0.9), 30 + 4.5 * M * 0.55, VLOER - 66);
          const stap = raak && leeftijd < actieMs ? zachtIn(leeftijd / actieMs) : 1;
          zet(houding, 210 + 60 * (voor - (raak ? (1 - stap) / st.rondes : 0)) + schok, VLOER + 6, true);
        } else if (v === 'garage') {
          zet(houding, 300 + schok, VLOER + 4);
          // het knipperlicht van de camera als je mis zit
          if (mis) { g.fillStyle = 'rgba(255,61,82,0.25)'; g.fillRect(0, 0, B, PANEEL.y); }
        } else if (v === 'tik') {
          // jouw auto rolt naar zijn bumper; na de laatste stap sta jij bij zijn portier
          const p = st.fase === 'ronde' ? Math.min(1.1, spel.voortgang(t)) : 1;
          const prog = Math.min(1, (st.ronde + (st.fase === 'ronde' ? Math.min(1, p) : 0)) / st.rondes);
          const x = -4.5 * M + 250 - 6 - 64 * (1 - prog) + schok;     // jouw neus rolt naar zijn bumper
          const al = tk.laag('auto');
          plak(g, al, ls, 0, VLOER - 120, 300, 140, x, VLOER - 120);
          const zx = 250 + 4.5 * M * 0.45;
          if (st.treffers >= 1) tekenHij(g, 'staan:0', 262, VLOER + 6, LENGTE);
          else inAuto(g, () => tekenHij(g, 'zij:0', zx, VLOER + 30, LENGTE * 0.9), zx, VLOER - 66);
          // jij: eerst achter het stuur van je eigen auto, na de tweede stap sta je naast zijn portier
          if (st.treffers >= 2) zet(houding, 196 + schok, VLOER + 6);
          else { const jx = x + 4.5 * M * 0.42; inAuto(g, () => jij(tk, g, cjb('cj-loer', t), jx, VLOER + 14), jx, VLOER - 60); }   // hoger op de stoel: hoofd, schouders en je jas in beeld
        } else if (v === 'oprit') {
          const x = 100 + 30 * voor + schok;
          zet(houding, x, VLOER + 4, true);
          // de versterker in je hand: een groen lampje, verder naar voren als je hem naar de deur duwt
          const duw = raak && leeftijd < actieMs ? Math.sin(Math.min(1, leeftijd / (actieMs * 0.4)) * Math.PI / 2) * (1 - Math.max(0, leeftijd - actieMs * 0.4) / (actieMs * 0.6)) : 0;
          if (alfa > 0 && !(mis || (l && !raak && l.soort !== 'wacht' && leeftijd < 420))) MG.decor.gloed(g, x + 22 + 10 * duw, VLOER - 64 + 6 * duw, 10, '#3FE395', 0.8);
        }
        // ---- paneel
        // het paneel: alleen de pil bovenin en het paneel zelf (de rest van de laag is leeg)
        const pl = tk.laag('paneel');
        plak(g, pl, ls, 0, 0, B, 40, 0, 0);
        plak(g, pl, ls, 0, PANEEL.y, B, H - PANEEL.y, 0, PANEEL.y);
        if (V.soort === 'timing') timingBeeld(v, g, spel, tk, st);
        else if (V.soort === 'reactie') reactieBeeld(v, g, spel, tk, st);
        else keuzeBeeld(g, spel, tk, st);
        pips(g, st);
        void a;
      },
      hud(spel) {
        const st = spel.staat();
        return `Stap ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
      }
    };
    MG.registreer(V.id, {
      titel: TITEL[v],
      uitleg: { tekst: UITLEG[v], toetsen: TOETS[v] || TOETS.timing },
      soort: V.soort,
      tabel: V.tabel,
      acties: V.acties,
      doek: { breed: B, hoog: H },
      logica: V,
      teken,
      persoon: { get rijen() { bewegingen(); return RIJEN_CJ[v]; }, hoogte: LENGTE },
      melding: { top: '14%' }
    });
  }

})(globalThis);
