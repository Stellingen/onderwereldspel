/* mg/teken/wire.js (M2-MG groep 1): het beeld van Alarm (logica in gedeeld/mg/wire.js).
 *
 * Een donkere gang bij nacht met de meterkast van het alarm open. Jij staat links met je zaklamp; de bundel valt op de kast.
 * Bovenin de kast vier naambordjes (Sirene, Lamp, Camera, Bel), het bordje dat aan de beurt is licht op in messing. Van elk
 * bordje loopt een draad in een eigen kleur kriskras naar een klem onderin; van elke klem loopt hij door naar een grote knop
 * met dezelfde kleur en een nummer. Volg de draad en knip: tik de klem of de knop, of druk 1 tot 4. Na je keuze zie je de
 * draad doorgeknipt (groen) of de verkeerde (rood) en licht de goede op. Na afloop staat het alarmlampje op groen of rood.
 *
 * Mensen komen alleen uit Persoon.sprites (je eigen personage, uit het raamwerk). Tekenen volgens ontwerp 02 §4.4: decor en
 * kop zijn lagen die één keer vooraf getekend worden; de stand van een ronde gaat bij een wissel één keer naar een buffer;
 * per beeld alleen de tijdlijn en het bordje dat oplicht. Eén licht van linksboven, harde schaduw, geen verloop.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.wire) return;
  const L = w.OW.mg.wire;
  const V = L.VELD;

  const B = 360, H = 640;
  const KOP = 72;
  const VLOER = 500;
  // jij naast de kast: de man is 0,93 × 270 = 251 (1,80 m), de kast dan 1,8 m breed en 2,7 m hoog, een grote technische kast
  // (M1, 19 december: eerst 226, toen was de kast ruim drie meter hoog). Groter kan niet: dan vallen je handen over de draden.
  const JIJ = { x: 34, h: 270 };
  const KAST = { x: 84, y: 92, b: 256, h: 372 };
  const BORD = { y: 116, h: 26, b: 56 };
  const TIJD = { x: KAST.x + 14, y: KAST.y + KAST.h - 12, b: KAST.b - 28, h: 4 };
  const KX = V.kolommen;

  // ---- beeld: het palet van deze scène ----
  const MUUR = { l: '#2E3A44', b: '#24303A', s: '#1C262E', d: '#141C22', o: '#0D1318' };
  const STAAL = { l: '#6E7A82', b: '#56626A', s: '#434D54', d: '#30383E', o: '#1C2226' };
  const BINNEN = '#151B20';
  const SLAG = '#06090B';
  const LAMP = '#FFE7A8';
  const NACHT = { bg: '#0E161B', bgDiep: '#0A1115', vlak: '#152129', vlak2: '#1C2B35', vlak3: '#243642', lijn: '#2A3B47',
    lijnSterk: '#3A4F5C', lijnInvoer: '#6C8591', tekst: '#EEF0EA', tekst2: '#AAB7BC', messing: '#E9B949', messingLicht: '#F6D27A',
    messingDiep: '#A97A22', opMessing: '#1D1505', geld: '#8EE3A8', gezocht: '#F7716A', fKop: 'Georgia, serif', fTekst: 'system-ui, sans-serif' };

  let K = NACHT;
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

  function tekenDecor(g) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, H);
    // muur met tegels en een plint, vloer van de gang
    g.fillStyle = MUUR.b; g.fillRect(0, KOP, B, VLOER - KOP);
    for (let y = KOP + 30; y < VLOER; y += 36) { g.fillStyle = MUUR.d; g.fillRect(0, y, B, 1); }
    for (let x = 30; x < B; x += 90) { g.fillStyle = MUUR.s; g.fillRect(x, KOP, 1, VLOER - KOP); }
    g.fillStyle = MUUR.o; g.fillRect(0, VLOER - 14, B, 14);
    g.fillStyle = MUUR.l; g.fillRect(0, VLOER - 14, B, 2);
    g.fillStyle = '#12191E'; g.fillRect(0, VLOER, B, H - VLOER);
    g.fillStyle = '#1A2228'; for (let x = 0; x < B; x += 40) g.fillRect(x, VLOER, 1, H - VLOER);
    // de bundel van je zaklamp: van jou naar de kast (vlak, half doorzichtig)
    g.globalAlpha = 0.13; g.fillStyle = LAMP;
    g.beginPath(); g.moveTo(JIJ.x + 30, VLOER - Math.round(JIJ.h * 0.57)); g.lineTo(KAST.x + KAST.b + 10, KAST.y - 6); g.lineTo(KAST.x + KAST.b + 10, KAST.y + KAST.h + 20); g.closePath(); g.fill();
    g.globalAlpha = 1;
    // de kast: deur open naar links (in perspectief), binnen donker
    const { x, y, b, h } = KAST;
    g.fillStyle = SLAG; g.fillRect(x + 8, y + 8, b, h);
    blok(g, x - 6, y - 6, b + 12, h + 12, STAAL);
    g.fillStyle = BINNEN; g.fillRect(x + 4, y + 4, b - 8, h - 8);
    // montageplaat met gaatjes
    g.fillStyle = '#1B2329';
    for (let yy = y + 20; yy < y + h - 20; yy += 18) for (let xx = x + 16; xx < x + b - 10; xx += 18) g.fillRect(xx, yy, 2, 2);
    // waarschuwingsbordje
    g.fillStyle = '#F2C744'; g.beginPath(); g.moveTo(x + b - 30, y + 12); g.lineTo(x + b - 14, y + 38); g.lineTo(x + b - 46, y + 38); g.closePath(); g.fill();
    g.fillStyle = '#1A1408'; g.fillRect(x + b - 31, y + 20, 2, 10); g.fillRect(x + b - 31, y + 32, 2, 2);
    // de bovenste aansluitingen en onderste klemmen (zonder draad)
    for (const cx of KX) {
      blok(g, cx - 10, V.boven - 12, 20, 16, STAAL);
      blok(g, cx - 12, V.onder - 4, 24, 18, STAAL);
      g.fillStyle = '#C9CFD3'; g.fillRect(cx - 2, V.boven - 6, 4, 4); g.fillRect(cx - 2, V.onder + 2, 4, 4);
    }
    // goot onder de kast waar de draden naar de knoppen lopen
    g.fillStyle = '#080B0D'; g.fillRect(0, V.knoppen[0].y - 12, B, H - V.knoppen[0].y + 12);
    g.fillStyle = K.lijnSterk; g.fillRect(0, V.knoppen[0].y - 12, B, 1);
  }

  function tekenKop(g) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    g.fillStyle = K.lijnSterk; g.fillRect(0, KOP - 1, B, 1);
    g.fillStyle = K.tekst2; g.font = `600 13px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Volg de draad van het gouden bordje en knip hem', B / 2, 54);
  }

  // de naambordjes in twee standen (rust en aan de beurt), vooraf
  function tekenBorden(g) {
    L.NAMEN.forEach((n, i) => {
      for (const [r, aan] of [[0, false], [1, true]]) {
        const x = i * 64, y = r * 32;
        g.fillStyle = aan ? K.messing : '#0D1216'; rr(g, x + 2, y + 2, BORD.b, BORD.h, 5); g.fill();
        g.strokeStyle = aan ? K.messingLicht : '#3A464E'; g.lineWidth = 1.5; rr(g, x + 2, y + 2, BORD.b, BORD.h, 5); g.stroke();
        g.fillStyle = aan ? K.opMessing : K.tekst2; g.font = `700 12px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(n, x + 2 + BORD.b / 2, y + 2 + BORD.h / 2 + 1);
      }
    });
  }
  function bord(g, tk, i, aan) {
    const l = tk.laag('borden'), ls = l.width / B;
    g.drawImage(l, i * 64 * ls, (aan ? 32 : 0) * ls, (BORD.b + 4) * ls, (BORD.h + 4) * ls, KX[i] - BORD.b / 2 - 2, BORD.y, BORD.b + 4, BORD.h + 4);
  }

  // een draad van bovenaan kolom i naar onderaan kolom j; geknipt: een gat in het midden
  function draadPad(g, i, j) {
    const x0 = KX[i], x1 = KX[j], y0 = V.boven, y1 = V.onder;
    g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0, y0 + 120, x1, y1 - 120, x1, y1);
  }
  function draad(g, i, j, kleur, dik, geknipt) {
    g.lineCap = 'round';
    if (geknipt) { g.setLineDash([96, 22, 400]); }
    draadPad(g, i, j); g.strokeStyle = SLAG; g.lineWidth = dik + 5; g.save(); g.translate(3, 4); g.stroke(); g.restore();
    draadPad(g, i, j); g.strokeStyle = '#05080A'; g.lineWidth = dik + 3; g.stroke();
    draadPad(g, i, j); g.strokeStyle = kleur; g.lineWidth = dik; g.stroke();
    draadPad(g, i, j); g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1.5; g.save(); g.translate(-1.5, -1); g.stroke(); g.restore();
    g.setLineDash([]); g.lineCap = 'butt';
  }
  // van klem j naar knop j: een korte draad in dezelfde kleur
  function staart(g, j, kleur) {
    const x0 = KX[j], k = V.knoppen[j], x1 = k.x + k.b / 2;
    g.lineCap = 'round';
    for (const [c, d, dx] of [['#05080A', 9, 0], [kleur, 6, 0]]) {
      g.strokeStyle = c; g.lineWidth = d;
      g.beginPath(); g.moveTo(x0 + dx, V.onder + 14); g.bezierCurveTo(x0, V.onder + 70, x1, k.y - 50, x1, k.y + 4); g.stroke();
    }
    g.lineCap = 'butt';
  }
  function knop(g, j, kleur, naam, stand) {
    const k = V.knoppen[j];
    const rand = stand === 'goed' || stand === 'juist' ? K.geld : stand === 'fout' ? K.gezocht : K.lijnInvoer;
    const dy = stand === 'goed' || stand === 'fout' ? 2 : 0;
    if (!dy) { g.fillStyle = SLAG; rr(g, k.x + 3, k.y + 4, k.b, k.h, 10); g.fill(); }
    g.fillStyle = rand; rr(g, k.x, k.y + dy, k.b, k.h, 10); g.fill();
    g.fillStyle = stand === 'goed' ? '#1F4A35' : stand === 'fout' ? '#4A2024' : K.vlak2; rr(g, k.x + 2, k.y + 2 + dy, k.b - 4, k.h - 4, 8); g.fill();
    g.globalAlpha = stand === 'uit' ? 0.4 : 1;
    g.fillStyle = '#05080A'; rr(g, k.x + 12, k.y + 14 + dy, k.b - 24, 34, 6); g.fill();
    g.fillStyle = kleur; rr(g, k.x + 14, k.y + 16 + dy, k.b - 28, 30, 5); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(k.x + 18, k.y + 19 + dy, k.b - 36, 3);
    g.fillStyle = stand === 'goed' || stand === 'juist' ? K.geld : stand === 'fout' ? K.gezocht : K.messing;
    rr(g, k.x + k.b / 2 - 14, k.y + 56 + dy, 28, 28, 6); g.fill();
    g.fillStyle = K.bgDiep; g.font = `700 18px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(j + 1), k.x + k.b / 2, k.y + 71 + dy);
    g.fillStyle = K.tekst2; g.font = `600 12px ${K.fTekst}`;
    g.fillText(naam, k.x + k.b / 2, k.y + 100 + dy);
    g.globalAlpha = 1;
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
  // het alarmlampje op de kast: rood (aan), groen (uit) of oranje (bezig)
  function alarmLamp(g, kleur) {
    const x = KAST.x + 22, y = KAST.y + 22;
    g.fillStyle = '#05080A'; g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = kleur; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x - 3, y - 4, 3, 2);
  }

  function naarBuffer(tk, st, terug) {
    const buf = tk.laag('buffer'), g = buf.getContext('2d'), ls = buf.width / B;
    g.setTransform(ls, 0, 0, ls, 0, 0);
    g.drawImage(tk.laag('decor'), 0, 0, B, H);
    const klaar = st.fase === 'klaar', gewonnen = klaar && st.treffers * 2 >= st.rondes;
    const v = terug ? terug.vraag : st.vraag;
    const kleur = i => L.KLEUREN[v.kleuren[i]];
    const inv = []; v.perm.forEach((p, i) => { inv[p] = i; });
    // draden: de goede bij een uitslag dikker en groen omrand, de gekozen geknipt
    for (let i = 0; i < 4; i++) {
      const j = v.perm[i];
      const geknipt = terug && terug.gekozen === j;
      if (terug && j === terug.goed) { draadPad(g, i, j); g.strokeStyle = K.geld; g.lineWidth = 13; g.stroke(); }
      draad(g, i, j, kleur(i).c, 7, geknipt);
    }
    for (let j = 0; j < 4; j++) staart(g, j, kleur(inv[j]).c);
    // knip: een vonkje op het gat
    if (terug && terug.gekozen != null) {
      const j = terug.gekozen, i = inv[j];
      const x0 = KX[i], x1 = KX[j], tt = 0.27;
      const bx = (1 - tt) ** 3 * x0 + 3 * (1 - tt) ** 2 * tt * x0 + 3 * (1 - tt) * tt * tt * x1 + tt ** 3 * x1;
      const by = (1 - tt) ** 3 * V.boven + 3 * (1 - tt) ** 2 * tt * (V.boven + 120) + 3 * (1 - tt) * tt * tt * (V.onder - 120) + tt ** 3 * V.onder;
      g.fillStyle = terug.soort === 'raak' ? K.geld : K.gezocht;
      for (let s = 0; s < 8; s++) { const a = s * Math.PI / 4; g.fillRect(Math.round(bx + Math.cos(a) * 12) - 2, Math.round(by + Math.sin(a) * 12) - 2, 4, 4); }
    }
    for (let i = 0; i < 4; i++) bord(g, tk, i, !klaar && i === v.doel);
    for (let j = 0; j < 4; j++) {
      let s = 'rust';
      if (klaar) s = 'uit';
      else if (terug) s = j === terug.gekozen ? (terug.soort === 'raak' ? 'goed' : 'fout') : j === terug.goed ? 'juist' : 'uit';
      knop(g, j, kleur(inv[j]).c, kleur(inv[j]).naam, s);
    }
    const fout = terug && terug.soort !== 'raak';
    alarmLamp(g, klaar ? (gewonnen ? K.geld : K.gezocht) : fout ? K.gezocht : '#F2A452');
    if (fout || (klaar && !gewonnen)) { g.globalAlpha = 0.12; g.fillStyle = '#FF3030'; g.fillRect(0, KOP, B, VLOER - KOP); g.globalAlpha = 1; }
    if (tk.persoon && !BEW) tk.persoon.teken(g, klaar || fout ? 'staan:0' : 'zij:0', JIJ.x, VLOER, JIJ.h);
    g.drawImage(tk.laag('kop'), 0, 0, B * ls, KOP * ls, 0, 0, B, KOP);
    pips(g, st);
    if (klaar) {
      g.fillStyle = K.bgDiep; g.fillRect(0, 36, B, 34);
      sterren(g, !gewonnen ? 0 : st.treffers >= st.rondes * 0.9 ? 3 : st.treffers >= st.rondes * 0.65 ? 2 : 1, 54);
    }
  }
  function herstel(g, buf, r) {
    const ls = buf.width / B;
    g.drawImage(buf, r.x * ls, r.y * ls, r.b * ls, r.h * ls, r.x, r.y, r.b, r.h);
  }
  function tijdlijn(g, rest) {
    const { x, y, b, h } = TIJD;
    g.fillStyle = '#05080A'; g.fillRect(x, y - 1, b, h + 2);
    if (rest == null) return;
    g.fillStyle = rest > 0.3 ? K.messing : K.gezocht;
    g.fillRect(x, y, Math.round(b * rest), h);
  }

  // ---- jij in beweging (B2, 19 december). Rust: voor de kast, de kniptang in beide handen. Knippen: even aanzetten en de
  // handen knijpen dicht. Raak: een korte knik. Mis: een schok door je lijf (armen weg, hoofd achterover), daarna zak je in.
  // Klaar: rechtop, de tang omlaag. Jij kijkt naar rechts, naar de kast (gespiegeld).
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { knip: 220, raak: 300, mis: 520 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4), m = (a, b) => Object.assign({}, a, b);
    const TANG = { l: V(10, 10, 0), r: V(-10, 8, -4), al: A(58, 58, 'houd'), ar: A(50, 66, 'vuist'), buig: 10, kop: -4, heup: 6, draai: 3 };
    const DICHT = m(TANG, { al: A(66, 40, 'vuist'), ar: A(58, 48, 'vuist'), buig: 13 });
    const cel = { w: 0.58, h: 1.04, ax: 0.48 };
    Pb.beweging('wire-rust', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: TANG }] });
    Pb.beweging('wire-knip', { kant: 'zij', n: 3, duur: DUUR.knip, cel, sleutels: [
      { t: 0, h: m(TANG, { al: A(52, 70, 'houd'), buig: 8 }) }, { t: 0.55, h: DICHT, in: 'aanzet' }, { t: 1, h: DICHT, in: 'lineair' }] });
    Pb.beweging('wire-raak', { kant: 'zij', n: 2, duur: DUUR.raak, cel, sleutels: [{ t: 0, h: m(DICHT, { kop: -14 }) }, { t: 1, h: TANG, in: veer }] });
    Pb.beweging('wire-mis', { kant: 'zij', n: 4, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: DICHT },
      { t: 0.2, h: m(TANG, { al: A(20, 20, 'los'), ar: A(10, 30, 'los'), buig: -12, kop: 14, heup: 2, draai: -6 }), in: 'uitloop' },
      { t: 0.45, h: m(TANG, { al: A(40, 50, 'los'), ar: A(30, 50, 'los'), buig: 2, kop: -4 }), in: 'aanUit' },
      { t: 1, h: m(TANG, { al: A(8, 30, 'vuist'), ar: A(4, 26, 'vuist'), buig: 14, kop: -18, heup: 16 }), in: 'aanUit' }] });
    Pb.beweging('wire-klaar', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [
      { t: 0, h: { l: V(4, 4, 0), r: V(-6, 4, 0), al: A(-4, 20, 'houd'), ar: A(-8, 16, 'vuist'), buig: -2, kop: 5 } }] });
    return true;
  }
  const RIJ_NIEUW = ['wire-rust', 'wire-knip', 'wire-raak', 'wire-mis', 'wire-klaar'], RIJ_OUD = ['zij', 'staan'];
  const JIJVAK = { x: Math.max(0, JIJ.x - 70), y: VLOER - JIJ.h - 14, b: 150, h: JIJ.h + 22 };
  function naamJij(tk, st, terug, t) {
    if (st.fase === 'klaar') return st.treffers * 2 >= st.rondes ? 'wire-klaar:0' : Pb.beeldOp('wire-mis', 1e6, tk.persoon);
    if (!terug) return 'wire-rust:0';
    const ms = t - terug.t, gekozen = terug.gekozen != null && terug.gekozen >= 0;
    if (gekozen && ms < DUUR.knip) return Pb.beeldOp('wire-knip', ms, tk.persoon);
    return Pb.beeldOp(terug.soort === 'raak' ? 'wire-raak' : 'wire-mis', ms - (gekozen ? DUUR.knip : 0), tk.persoon);
  }

  let vorigeSleutel = '', vorigeTijd = -2;
  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = kleuren();
      vorigeSleutel = ''; vorigeTijd = -2;
      tk.laag('decor', tekenDecor);
      tk.laag('kop', tekenKop);
      tk.laag('borden', tekenBorden);
      tk.laag('buffer', () => {});
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const terug = l && l.soort !== 'wacht' && st.fase !== 'ronde' ? l : null;
      const buf = tk.laag('buffer');
      const sleutel = `${st.fase}|${st.ronde}|${terug ? terug.id + terug.soort : ''}|${tk.doek.canvas.width}x${tk.doek.canvas.height}`;
      if (sleutel !== vorigeSleutel) {
        vorigeSleutel = sleutel; vorigeTijd = -2;
        naarBuffer(tk, st, terug);
        g.drawImage(buf, 0, 0, B, H);
        if (terug && terug.soort === 'raak' && w.OW.geluid && w.OW.geluid.speel) w.OW.geluid.speel('klik', { toon: 0.8, luid: 0.6 });
      } else if (BEW) herstel(g, buf, JIJVAK);
      // jij, elk beeld (niet in de buffer)
      if (BEW && tk.persoon) tk.persoon.teken(g, naamJij(tk, st, terug, t), JIJ.x, VLOER, JIJ.h, { spiegel: true });
      if (st.fase === 'klaar') return;
      if (st.fase === 'ronde') {                       // het bordje dat aan de beurt is knippert zacht
        const r = { x: KX[st.doel] - BORD.b / 2 - 6, y: BORD.y - 4, b: BORD.b + 12, h: BORD.h + 10 };
        herstel(g, buf, r);
        if (((t - st.begin) % 600) < 380) { g.strokeStyle = K.messingLicht; g.lineWidth = 2; rr(g, r.x + 1, r.y + 1, r.b - 2, r.h - 2, 7); g.stroke(); }
      }
      const rest = spel.rest(t);
      const r = rest == null ? -1 : Math.round(rest * TIJD.b);
      if (r !== vorigeTijd) { vorigeTijd = r; tijdlijn(g, rest); }
    },
    hud(spel) {
      const st = spel.staat();
      return `Draad ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  const T = w.OW.mg.tabel;
  MG.registreer('wire', {
    titel: T.SPELLEN.wire.naam,
    uitleg: {
      tekst: 'De meterkast van het alarm staat open. Eén naambordje licht op in goud. Volg zijn draad naar beneden en knip hem door met de knop in dezelfde kleur.',
      toetsen: [['1, 2, 3 of 4, of tik op de klem of de knop', 'knippen'], ['Escape of P', 'pauze']]
    },
    soort: 'keuze',
    tabel: 'wire',
    acties: L.acties(T),
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: JIJ.h }
  });
  teken.jij = [Math.max(0, JIJ.x - 40), VLOER - JIJ.h, 80, JIJ.h];
})(globalThis);
