/* mg/teken/hack.js (M2-MG groep 1): het beeld van Hacken (logica in gedeeld/mg/hack.js).
 *
 * Een serverruimte bij nacht: twee rijen kasten lopen naar achteren weg, koel licht uit de plafondstrip, lampjes die
 * knipperen. Jij staat links aan een karretje met een laptop, van opzij. Boven hangt een groot scherm met de code: het
 * teken dat je nu moet typen staat in een messing kader, getypte tekens kleuren groen (goed) of rood (fout). Onder de code
 * loopt het spoor: een rode lijn kruipt van de politie naar jou; is hij er, dan is dat teken mis. Onderin zestien toetsen
 * (0 tot 9 en A tot F), groot genoeg voor een duim; een tik of toets licht meteen op in het volgende beeld.
 *
 * Mensen komen alleen uit Persoon.sprites: jij uit het raamwerk (je eigen personage). Tekenen volgens ontwerp 02 §4.4:
 * decor, toetsenblok, tekens en eindbeeld zijn lagen die één keer vooraf getekend worden (in de uitleg); per beeld alleen het
 * spoor, de lampjes en bij een wissel de code en de toets die oplicht. Eén licht van linksboven, harde schaduw.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
// tekst-check: uitzondering-bestand aanhalingsteken lettertypenamen voor het canvas, geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.hack) return;
  const L = w.OW.mg.hack;
  const V = L.VELD;

  const B = 360, H = 640;
  const KOP = 72;                                  // kopbalk met de rondes en de opdracht
  const VLOER = 394;                               // waar je voeten staan
  const JIJ = { x: 60, h: 204 };
  const SCHERM = { x: 12, y: 82, b: 336, h: 100 }; // het hangende scherm met code en spoor
  const SPOOR = { x: 52, y: 160, b: 226, h: 8 };
  const VAK = { b: 24, h: 34, tussen: 3, y: 112 };
  const BLOK_Y = 396;                              // bovenkant van het toetsenblok
  const MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace';

  // ---- beeld: het palet van deze scène (licht, basis, schaduw, diep, omtrek) ----
  const KAST = { l: '#2C3B47', b: '#202C36', s: '#18222A', d: '#11181E', o: '#0A0F13' };
  const KAST_VER = { l: '#22303A', b: '#1A252D', s: '#141D24', d: '#0E151A', o: '#090D10' };
  const WAND = '#0F181F', PLAFOND = '#0B1217', VLOERK = { b: '#16212A', voeg: '#1F2D38', licht: '#21313D' };
  const KAR = { l: '#5C6B74', b: '#45525A', s: '#343F46', d: '#262E33', o: '#191F23' };
  const SCHERMK = { glas: '#08121A', rand: '#2A3A46', gloed: '#62C8E0' };
  const LED = ['#3FBF73', '#F2C744', '#62C8E0'];
  const SLAG = '#05090C';
  const NACHT = { bg: '#0E161B', bgDiep: '#0A1115', vlak: '#152129', vlak2: '#1C2B35', vlak3: '#243642', lijn: '#2A3B47',
    lijnSterk: '#3A4F5C', lijnInvoer: '#6C8591', tekst: '#EEF0EA', tekst2: '#AAB7BC', messing: '#E9B949', messingLicht: '#F6D27A',
    messingDiep: '#A97A22', opMessing: '#1D1505', geld: '#8EE3A8', gezocht: '#F7716A', energie: '#62C8E0',
    fKop: 'Georgia, serif', fTekst: 'system-ui, sans-serif' };

  let K = NACHT;
  function kleuren() {
    const uit = Object.assign({}, NACHT);
    try { const k = MG.kleuren ? MG.kleuren() : null; if (k) for (const n in k) if (k[n]) uit[n] = k[n]; } catch (e) { /* terugval */ }
    return uit;
  }

  function rr(g, x, y, b, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + b - r, y); g.quadraticCurveTo(x + b, y, x + b, y + r);
    g.lineTo(x + b, y + h - r); g.quadraticCurveTo(x + b, y + h, x + b - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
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
  function vierhoek(g, p, kleur) {
    g.fillStyle = kleur; g.beginPath(); g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]);
    g.closePath(); g.fill();
  }

  // ---- de gang met kasten in perspectief: voor (x 0 of 360) naar achter (x 150 of 282) ----
  const ACHTER = { l: 160, r: 282, top: 222, bodem: 318 };
  const VOOR = { top: 196, bodem: VLOER + 2 };
  const DIEPTE = [0, 0.42, 0.66, 0.82, 0.92, 1];
  function langs(kant, d) {                        // punt op de wand: kant 'l' of 'r', d van voor (0) naar achter (1)
    const x0 = kant === 'l' ? 0 : B, x1 = kant === 'l' ? ACHTER.l : ACHTER.r;
    return { x: x0 + (x1 - x0) * d, top: VOOR.top + (ACHTER.top - VOOR.top) * d, bodem: VOOR.bodem + (ACHTER.bodem - VOOR.bodem) * d };
  }
  // de lampjes die knipperen: vooraf vaste plekken op de kasten rechts (en een paar links), per beeld aan of uit
  const LAMPJES = [];
  (function () {
    let n = 0;
    for (const kant of ['r', 'l']) {
      for (let i = 0; i < DIEPTE.length - 2; i++) {
        const a = langs(kant, DIEPTE[i]), b = langs(kant, DIEPTE[i + 1]);
        const rij = kant === 'r' ? 7 : 4;
        for (let r = 1; r < rij; r++) {
          const f = r / rij;
          const xa = a.x + (b.x - a.x) * 0.22, ya = a.top + (a.bodem - a.top) * f, yb = b.top + (b.bodem - b.top) * f;
          const y = ya + (yb - ya) * 0.22;
          const m = Math.max(1.5, 3.2 * (1 - DIEPTE[i]));
          if (kant === 'l' && xa < 110) continue;      // achter jou
          LAMPJES.push({ x: xa + (kant === 'r' ? -m * 2 : m), y: y + 3, m, kleur: LED[n % 3], fase: (n * 0.37) % 1, snel: 0.6 + (n * 7 % 5) * 0.25 });
          n++;
        }
      }
    }
  })();

  function tekenDecor(g) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, H);
    // plafond, achterwand en vloer
    g.fillStyle = PLAFOND; g.fillRect(0, KOP, B, VOOR.top - KOP);
    vierhoek(g, [[0, VOOR.top], [B, VOOR.top], [ACHTER.r, ACHTER.top], [ACHTER.l, ACHTER.top]], PLAFOND);
    g.fillStyle = WAND; g.fillRect(ACHTER.l, ACHTER.top, ACHTER.r - ACHTER.l, ACHTER.bodem - ACHTER.top);
    // deur achterin met een groen uitgangsbord
    blok(g, 206, 252, 34, 66, { l: '#26343E', b: '#1C2730', s: '#151E25', d: '#10171C', o: '#0A0F13' });
    g.fillStyle = '#3FBF73'; g.fillRect(212, 240, 22, 7); g.fillStyle = '#0D2A1A'; g.fillRect(214, 242, 6, 3);
    vierhoek(g, [[0, VOOR.bodem], [B, VOOR.bodem], [ACHTER.r, ACHTER.bodem], [ACHTER.l, ACHTER.bodem]], VLOERK.b);
    // verhoogde vloer: tegels die naar achteren kleiner worden
    g.strokeStyle = VLOERK.voeg; g.lineWidth = 1;
    for (let i = -4; i <= 4; i++) {
      const xv = B / 2 + i * 70, xa = (ACHTER.l + ACHTER.r) / 2 + i * 22;
      g.beginPath(); g.moveTo(xv, VOOR.bodem); g.lineTo(xa, ACHTER.bodem); g.stroke();
    }
    for (const d of [0.25, 0.5, 0.7, 0.86]) {
      const y = VOOR.bodem + (ACHTER.bodem - VOOR.bodem) * d;
      g.beginPath(); g.moveTo(0, y); g.lineTo(B, y); g.stroke();
    }
    // koel licht van de plafondstrip op de vloer (vlak, geen verloop)
    g.globalAlpha = 0.18; vierhoek(g, [[110, VOOR.bodem], [250, VOOR.bodem], [236, ACHTER.bodem], [206, ACHTER.bodem]], '#9FD8E8'); g.globalAlpha = 1;
    // de kasten links en rechts, van achter naar voor
    for (const kant of ['l', 'r']) {
      for (let i = DIEPTE.length - 2; i >= 0; i--) {
        const a = langs(kant, DIEPTE[i]), b = langs(kant, DIEPTE[i + 1]);
        const Lk = i >= 2 ? KAST_VER : KAST;
        vierhoek(g, [[a.x, a.top], [b.x, b.top], [b.x, b.bodem], [a.x, a.bodem]], Lk.b);
        // diepe naad tussen twee kasten, licht randje aan de lichtkant
        g.fillStyle = Lk.o; g.fillRect(Math.round(b.x) - 1, b.top, 2, b.bodem - b.top);
        g.fillStyle = kant === 'l' ? Lk.l : Lk.s; g.fillRect(Math.round(a.x) + (kant === 'l' ? 1 : -3), a.top, 2, a.bodem - a.top);
        // sleuven met servers
        const n = 9;
        for (let r = 1; r < n; r++) {
          const f = r / n;
          g.strokeStyle = Lk.d; g.lineWidth = 1;
          g.beginPath(); g.moveTo(a.x, a.top + (a.bodem - a.top) * f); g.lineTo(b.x, b.top + (b.bodem - b.top) * f); g.stroke();
        }
        // kastdeur van gaas: een lichte rand boven
        g.strokeStyle = Lk.l; g.beginPath(); g.moveTo(a.x, a.top + 1); g.lineTo(b.x, b.top + 1); g.stroke();
      }
    }
    // kabelgoot langs het plafond
    g.fillStyle = '#1A262F'; vierhoek(g, [[20, VOOR.top - 10], [340, VOOR.top - 10], [272, ACHTER.top - 4], [170, ACHTER.top - 4]], '#131D24');
    // tl-panelen in het plafond, naar achteren kleiner
    for (const [d, br] of [[0.15, 1], [0.5, 0.75], [0.78, 0.55]]) {
      const y = VOOR.top - 8 + (ACHTER.top - VOOR.top + 4) * d, xm = B / 2 + ((ACHTER.l + ACHTER.r) / 2 - B / 2) * d, half = 46 * (1 - d * 0.7);
      g.fillStyle = '#071014'; g.fillRect(Math.round(xm - half - 2), Math.round(y - 2), Math.round(half * 2 + 4), 7);
      g.fillStyle = '#CFF1F7'; g.fillRect(Math.round(xm - half), Math.round(y), Math.round(half * 2), Math.max(2, Math.round(4 * br)));
    }
    // het karretje met de laptop (voor jou)
    const kx = 86, ky = 300;
    g.globalAlpha = 0.1; g.fillStyle = SCHERMK.gloed; g.beginPath(); g.ellipse(kx + 30, VLOER - 2, 90, 14, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.fillStyle = SLAG; g.globalAlpha = 0.5; g.fillRect(kx - 2, VLOER - 2, 96, 6); g.globalAlpha = 1;
    blok(g, kx, ky, 84, 8, KAR, 3);
    blok(g, kx + 4, ky + 8, 5, VLOER - ky - 14, KAR);
    blok(g, kx + 74, ky + 8, 5, VLOER - ky - 14, KAR);
    blok(g, kx + 2, VLOER - 40, 80, 5, KAR);
    for (const wx of [kx + 6, kx + 76]) { g.fillStyle = '#0B0F12'; g.fillRect(wx - 3, VLOER - 6, 8, 6); }
    // laptop: onderkant en open scherm, blauw licht naar jou toe
    blok(g, kx + 14, ky - 5, 58, 5, { l: '#8A949B', b: '#6B757C', s: '#545D63', d: '#3E454A', o: '#24292C' });
    vierhoek(g, [[kx + 18, ky - 5], [kx + 26, ky - 48], [kx + 70, ky - 48], [kx + 70, ky - 5]], '#24292C');
    vierhoek(g, [[kx + 22, ky - 8], [kx + 29, ky - 45], [kx + 67, ky - 45], [kx + 67, ky - 8]], '#0E2A36');
    g.fillStyle = SCHERMK.gloed;
    for (let r = 0; r < 5; r++) g.fillRect(kx + 32 + (r % 2) * 3, ky - 40 + r * 6, 18 + (r * 7) % 14, 2);
    g.globalAlpha = 0.12; vierhoek(g, [[kx + 24, ky - 46], [kx + 4, ky - 120], [kx - 40, ky - 60], [kx + 20, ky - 6]], SCHERMK.gloed); g.globalAlpha = 1;
    // het hangende scherm: kabels naar het plafond, glas met rand
    g.fillStyle = '#0A0F13'; g.fillRect(60, KOP, 3, SCHERM.y - KOP); g.fillRect(297, KOP, 3, SCHERM.y - KOP);
    g.fillStyle = SLAG; rr(g, SCHERM.x + 5, SCHERM.y + 6, SCHERM.b, SCHERM.h, 8); g.fill();
    g.fillStyle = SCHERMK.rand; rr(g, SCHERM.x, SCHERM.y, SCHERM.b, SCHERM.h, 8); g.fill();
    g.fillStyle = SCHERMK.glas; rr(g, SCHERM.x + 4, SCHERM.y + 4, SCHERM.b - 8, SCHERM.h - 8, 5); g.fill();
    g.fillStyle = '#3A4F5C'; g.fillRect(SCHERM.x + 6, SCHERM.y + 1, SCHERM.b - 40, 2);
    g.font = `600 11px ${K.fTekst}`; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillStyle = K.tekst2; g.fillText('Code van de server', SCHERM.x + 14, SCHERM.y + 16);
    g.textAlign = 'right'; g.fillText('Typ hem over', SCHERM.x + SCHERM.b - 14, SCHERM.y + 16);
    // het spoor: jij links, de politie rechts
    g.textAlign = 'left'; g.fillStyle = K.tekst2; g.fillText('Jij', SCHERM.x + 14, SPOOR.y + SPOOR.h / 2);
    g.textAlign = 'right'; g.fillStyle = K.gezocht; g.fillText('Spoor', SCHERM.x + SCHERM.b - 14, SPOOR.y + SPOOR.h / 2);
    // het toetsenblok: een paneel met zestien toetsen
    g.fillStyle = '#0B1318'; g.fillRect(0, BLOK_Y, B, H - BLOK_Y);
    g.fillStyle = K.lijnSterk; g.fillRect(0, BLOK_Y, B, 2);
    for (const k of V.toetsen) toets(g, k, 'rust');
  }

  // één toets in een stand: rust, nu (goed, oplichten), fout, uit (na afloop)
  function toets(g, k, stand) {
    const letter = /[A-F]/.test(k.teken);
    const vlak = stand === 'goed' ? '#1F4A35' : stand === 'fout' ? '#4A2024' : letter ? '#1E2E3A' : K.vlak2;
    const rand = stand === 'goed' ? K.geld : stand === 'fout' ? K.gezocht : letter ? '#35556B' : K.lijnInvoer;
    const kleur = stand === 'goed' ? K.geld : stand === 'fout' ? K.gezocht : letter ? K.energie : K.tekst;
    const dy = stand === 'goed' || stand === 'fout' ? 2 : 0;
    g.fillStyle = '#0B1318'; g.fillRect(k.x - 2, k.y - 2, k.b + 8, k.h + 8);
    if (!dy) { g.fillStyle = SLAG; rr(g, k.x + 3, k.y + 4, k.b, k.h, 8); g.fill(); }
    g.fillStyle = rand; rr(g, k.x, k.y + dy, k.b, k.h, 8); g.fill();
    g.fillStyle = vlak; rr(g, k.x + 2, k.y + 2 + dy, k.b - 4, k.h - 4, 6); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(k.x + 6, k.y + 4 + dy, k.b - 12, 2);
    g.font = `700 24px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = kleur; g.fillText(k.teken, k.x + k.b / 2, k.y + k.h / 2 + 1 + dy);
  }

  // tekens voor de code: 16 tekens in vier kleuren (rust, nu, goed, fout), vooraf
  const KLEUR_RIJ = ['rust', 'nu', 'goed', 'fout'];
  const CEL = { b: 22, h: 34 };
  function tekenTekens(g) {
    const kl = { rust: '#5E7584', nu: K.messingLicht, goed: K.geld, fout: K.gezocht };
    g.font = `700 24px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    KLEUR_RIJ.forEach((s, r) => {
      g.fillStyle = kl[s];
      for (let i = 0; i < 16; i++) g.fillText(L.TEKENS[i], i * CEL.b + CEL.b / 2, r * CEL.h + CEL.h / 2 + 1);
    });
  }

  function tekenKop(g) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    g.fillStyle = K.lijnSterk; g.fillRect(0, KOP - 1, B, 1);
    g.fillStyle = K.tekst2; g.font = `600 13px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Typ de code over voor het spoor je vindt', B / 2, 54);
  }

  // het eindbeeld op het scherm: toegang of geblokkeerd (vooraf, beide)
  function tekenEind(g) {
    for (const [y, tekst, kleur] of [[0, 'Toegang', K.geld], [60, 'Geblokkeerd', K.gezocht]]) {
      g.fillStyle = SCHERMK.glas; g.fillRect(0, y, SCHERM.b - 8, 56);
      g.font = `700 30px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = kleur; g.fillText(tekst, (SCHERM.b - 8) / 2, y + 30);
    }
  }

  function pips(g, st) {
    const n = st.rondes, r = 6, tussen = n > 10 ? 19 : 22, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 24;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = SLAG; g.fillRect(x - r + 2, y - r + 2, 2 * r, 2 * r);
      g.fillStyle = !u ? (i === st.ronde && st.fase !== 'klaar' ? K.messing : K.vlak3) : u.soort === 'raak' ? K.geld : K.gezocht;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }

  // ---------------------------------------------------------------- per beeld
  const FLITS_MS = 240;
  let vorigeSleutel = '', vorigSpoor = -2, vorigeLampjes = -1, vorigeId = null;

  function vakX(st, i) {
    const n = st.rondes, br = n * VAK.b + (n - 1) * VAK.tussen;
    return Math.round(B / 2 - br / 2 + i * (VAK.b + VAK.tussen));
  }
  function code(g, tk, st) {
    const tekens = tk.laag('tekens'), ls = tekens.width / B;
    g.fillStyle = SCHERMK.glas; g.fillRect(SCHERM.x + 6, VAK.y - 6, SCHERM.b - 12, VAK.h + 12);
    for (let i = 0; i < st.rondes; i++) {
      const x = vakX(st, i), u = st.uitslagen[i];
      const nu = i === st.ronde && st.fase !== 'klaar';
      const soort = u ? (u.soort === 'raak' ? 'goed' : 'fout') : nu ? 'nu' : 'rust';
      g.fillStyle = soort === 'nu' ? K.messing : soort === 'goed' ? '#1F4A35' : soort === 'fout' ? '#4A2024' : '#13212B';
      g.fillRect(x, VAK.y, VAK.b, VAK.h);
      g.fillStyle = soort === 'nu' ? '#2A2108' : SCHERMK.glas;
      g.fillRect(x + 2, VAK.y + 2, VAK.b - 4, VAK.h - 4);
      const c = L.TEKENS.indexOf(st.code[i]), r = KLEUR_RIJ.indexOf(soort);
      g.drawImage(tekens, c * CEL.b * ls, r * CEL.h * ls, CEL.b * ls, CEL.h * ls, x + (VAK.b - CEL.b) / 2, VAK.y, CEL.b, CEL.h);
      if (nu) { g.fillStyle = K.messingLicht; g.fillRect(x + 4, VAK.y + VAK.h + 3, VAK.b - 8, 3); }
    }
  }
  // het spoor: de rode lijn kruipt van rechts naar jou; rest = deel van de tijd dat nog over is
  function spoor(g, rest) {
    const { x, y, b, h } = SPOOR;
    g.fillStyle = SCHERMK.glas; g.fillRect(x - 4, y - 5, b + 10, h + 10);
    g.fillStyle = '#1B2A34'; g.fillRect(x, y, b, h);
    for (let i = 1; i < 8; i++) { g.fillStyle = '#2A3F4C'; g.fillRect(x + Math.round(b * i / 8) - 1, y - 2, 2, h + 4); }
    g.fillStyle = K.energie; g.fillRect(x - 4, y - 2, 6, h + 4);
    if (rest == null) return;
    const lang = Math.round(b * (1 - rest));
    g.fillStyle = rest > 0.3 ? '#C2453F' : K.gezocht;
    g.fillRect(x + b - lang, y + 1, lang, h - 2);
    g.fillStyle = K.gezocht; g.fillRect(x + b - lang - 3, y - 3, 6, h + 6);
  }
  function lampjes(g, t) {
    for (const l of LAMPJES) {
      const aan = ((t / 1000) * l.snel + l.fase) % 1 < 0.62;
      g.fillStyle = aan ? l.kleur : '#0C1418';
      g.fillRect(Math.round(l.x), Math.round(l.y), Math.ceil(l.m), Math.ceil(l.m * 0.8));
    }
  }
  function sterren(g, n, y) {
    for (let i = 0; i < 3; i++) {
      const cx = B / 2 + (i - 1) * 40, r = i === 1 ? 15 : 12, cy = y + (i === 1 ? -4 : 0);
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + k * Math.PI / 5, rr2 = k % 2 ? r * 0.45 : r;
        g.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2);
      }
      g.closePath();
      g.fillStyle = SLAG; g.save(); g.translate(2, 3); g.fill(); g.restore();
      g.fillStyle = i < n ? K.messing : K.vlak3; g.fill();
    }
  }

  function scene(g, tk, st, l, t) {
    const decor = tk.laag('decor'), ls = decor.width / B;
    g.drawImage(decor, 0, 0, B, H);
    g.drawImage(tk.laag('kop'), 0, 0, B * ls, KOP * ls, 0, 0, B, KOP);
    pips(g, st);
    lampjes(g, t);
    const klaar = st.fase === 'klaar';
    const gewonnen = klaar && st.treffers * 2 >= st.rondes;
    // jij: van opzij aan de laptop; bij een fout schrik je (van voren); na afloop draai je je om
    if (tk.persoon) {
      tk.persoon.teken(g, naamJij(tk, st, l, t), JIJ.x, VLOER, JIJ.h, BEW ? { spiegel: true } : undefined);
    }
    if (klaar) {
      const eind = tk.laag('eind');
      g.fillStyle = SCHERMK.glas; g.fillRect(SCHERM.x + 6, SCHERM.y + 24, SCHERM.b - 12, SCHERM.h - 30);
      g.drawImage(eind, 0, (gewonnen ? 0 : 60) * ls, (SCHERM.b - 8) * ls, 56 * ls, SCHERM.x + 4, SCHERM.y + 26, SCHERM.b - 8, 56);
      sterren(g, !gewonnen ? 0 : st.treffers >= st.rondes * 0.9 ? 3 : st.treffers >= st.rondes * 0.65 ? 2 : 1, SCHERM.y + SCHERM.h - 4);
      // het toetsenblok gaat uit
      g.globalAlpha = 0.72; g.fillStyle = '#05090C'; g.fillRect(0, BLOK_Y + 2, B, H - BLOK_Y); g.globalAlpha = 1;
      return;
    }
    code(g, tk, st);
    spoor(g, null);
  }

  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = kleuren();
      vorigeSleutel = ''; vorigSpoor = -2; vorigeLampjes = -1; vorigeId = null;
      tk.laag('decor', tekenDecor);
      tk.laag('tekens', tekenTekens);
      tk.laag('kop', tekenKop);
      tk.laag('eind', tekenEind);
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      // de toets van de laatste druk licht even op (groen of rood), ook als de ronde al verder is
      const flits = l && l.gekozen && l.soort !== 'wacht' && t - l.t < FLITS_MS ? l : null;
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${flits ? 1 : 0}|${naamJij(tk, st, l, t)}|${tk.doek.canvas.width}x${tk.doek.canvas.height}`;
      if (sleutel !== vorigeSleutel) {
        vorigeSleutel = sleutel; vorigSpoor = -2;
        scene(g, tk, st, l, t);
        if (flits && st.fase !== 'klaar') {
          const k = V.toetsen.find(x => x.teken === flits.gekozen);
          if (k) toets(g, k, flits.soort === 'raak' ? 'goed' : 'fout');
        }
        if (l && l.id !== vorigeId) {
          vorigeId = l.id;
          if (l.soort === 'tijd' && w.OW.geluid && w.OW.geluid.speel) w.OW.geluid.speel('fout', { luid: 0.5 });
        }
      }
      if (st.fase === 'klaar') return;
      // per beeld: alleen het spoor en de lampjes
      const rest = spel.rest(t);
      const s = rest == null ? -1 : Math.round(rest * SPOOR.b);
      if (s !== vorigSpoor) { vorigSpoor = s; spoor(g, rest); }
      const lt = Math.floor(t / 50);
      if (lt !== vorigeLampjes) { vorigeLampjes = lt; lampjes(g, t); }
    },
    hud(spel) {
      const st = spel.staat();
      return `Teken ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  // ---- jij in beweging (B2, 19 december). Rust: over de laptop gebogen, handen op de toetsen. Een toets: de vingers tikken
  // (de hand gaat even op en slaat aan). Raak: alleen die tik, zuinig. Mis: hij schiet terug van het toetsenbord, kin omlaag.
  // Klaar: rechtop (gelukt) of de handen van het toetsenbord (mislukt). Jij kijkt naar rechts, naar de laptop (gespiegeld).
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { tik: 170, mis: 440, klaar: 560 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4), m = (a, b) => Object.assign({}, a, b);
    const TYP = { l: V(6, 8, 0), r: V(-8, 6, -2), al: A(44, 58, 'los'), ar: A(38, 62, 'los'), buig: 20, kop: -10, draai: 3 };
    const cel = { w: 0.56, h: 1.03, ax: 0.5 };
    Pb.beweging('hack-rust', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: TYP }] });
    Pb.beweging('hack-tik', { kant: 'zij', n: 3, duur: DUUR.tik, cel, sleutels: [
      { t: 0, h: m(TYP, { al: A(52, 74, 'los'), buig: 21 }) }, { t: 0.4, h: m(TYP, { al: A(40, 46, 'vuist'), buig: 22 }), in: 'aanzet' }, { t: 1, h: TYP, in: veer }] });
    Pb.beweging('hack-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: TYP },
      { t: 0.3, h: m(TYP, { al: A(26, 110, 'los'), ar: A(20, 104, 'los'), buig: 2, kop: -4, draai: -4 }), in: 'uitloop' },
      { t: 1, h: m(TYP, { al: A(30, 64, 'vuist'), ar: A(24, 66, 'vuist'), buig: 14, kop: -18 }), in: 'aanUit' }] });
    Pb.beweging('hack-klaar', { kant: 'zij', n: 2, duur: DUUR.klaar, cel, sleutels: [
      { t: 0, h: TYP }, { t: 1, h: { l: V(4, 4, 0), r: V(-6, 4, 0), al: A(10, 40, 'vuist'), ar: A(-4, 16, 'vuist'), buig: -2, kop: 6 }, in: 'uitloop' }] });
    return true;
  }
  const RIJ_NIEUW = ['hack-rust', 'hack-tik', 'hack-mis', 'hack-klaar'], RIJ_OUD = ['zij', 'staan'];
  function naamJij(tk, st, l, t) {
    const klaar = st.fase === 'klaar';
    if (!BEW) return klaar || (l && (l.soort === 'fout' || l.soort === 'tijd') && st.fase === 'pauze') ? 'staan:0' : 'zij:0';
    if (klaar) return Pb.beeldOp(st.treffers * 2 >= st.rondes ? 'hack-klaar' : 'hack-mis', 1e6, tk.persoon);
    if (!l || l.soort === 'wacht') return 'hack-rust:0';
    const ms = t - l.t, gedrukt = !!l.gekozen;
    if (gedrukt && ms < DUUR.tik) return Pb.beeldOp('hack-tik', ms, tk.persoon);
    if (l.soort === 'raak') return 'hack-rust:0';
    return Pb.beeldOp('hack-mis', ms - (gedrukt ? DUUR.tik : 0), tk.persoon);
  }

  const T = w.OW.mg.tabel;
  MG.registreer('hack', {
    titel: T.SPELLEN.hack.naam,
    uitleg: {
      tekst: 'Typ de code op het scherm teken voor teken over. Het teken in het gouden kader is aan de beurt. Elk teken heeft zijn eigen tijd: is het spoor bij jou, dan is dat teken mis.',
      toetsen: [['0 tot 9 en A tot F, of tik op een toets', 'typen'], ['Escape of P', 'pauze']]
    },
    soort: 'keuze',
    tabel: 'hack',
    acties: L.acties(),
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: JIJ.h }
  });
  // testhaak: waar je personage staat (spel-eenheden) en waar de code staat
  teken.jij = [JIJ.x - 40, VLOER - JIJ.h, 80, JIJ.h];
})(globalThis);
