/* mg/teken/saw.js (M2-MG groep 1): het beeld van Zagen (logica in gedeeld/mg/saw.js, in de tabel "Ritme").
 *
 * Een achtergevel bij nacht. Het tempo van de zaag wisselt per slag (zie de logica), dus kijk naar de wijzer.
 * Jij staat links voor een getralied raam, van opzij, met een ijzerzaag op de eerste tralie.
 * Binnen brandt een lamp. Het blad gaat heen en weer; onder het raam loopt dezelfde slag als een wijzer over een balk met
 * aan beide kanten een eindvak dat precies zo breed is als het venster: druk als de wijzer tegen de rand slaat. Raak: vonken
 * en de snede gaat dieper. Mis: het blad schiet uit en de balk kleurt rood. Na afloop ligt de tralie eruit (of niet).
 *
 * Mensen komen alleen uit Persoon.sprites (je eigen personage, uit het raamwerk). Tekenen volgens ontwerp 02 §4.4: decor en
 * kop zijn lagen die één keer vooraf getekend worden; de stilstaande scène (decor, tralie met snede, jij) gaat bij een
 * wissel één keer naar een buffer. Per beeld worden alleen het vak met de zaag en de balk uit de buffer hersteld en
 * opnieuw getekend. Eén licht van linksboven, harde schaduw, vlakke lichtplassen zonder verloop.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.saw) return;
  const L = w.OW.mg.saw;

  const B = 360, H = 640;
  const KOP = 72;
  const VLOER = 566;
  const JIJ = { x: 74, h: 262 };
  const RAAM = { x: 162, y: 196, b: 180, h: 280 };
  const TRALIES = [196, 236, 276, 316];
  const TRALIE_B = 12;
  const SNEDE_Y = 438;                               // hoogte van de snede (op handhoogte)
  const ZAAG = { lengte: 128, slag: 26 };            // blad en hoe ver het heen en weer gaat
  const BALK = { x: 40, y: 590, b: 280, h: 26 };     // de wijzer met de eindvakken
  const ZAAGVAK = { x: 60, y: SNEDE_Y - 44, b: 270, h: 80 };
  const BALKVAK = { x: 0, y: BALK.y - 14, b: B, h: BALK.h + 30 };

  // ---- beeld: het palet van deze scène ----
  const STEEN = { l: '#5A3A30', b: '#4A2F27', s: '#3B251F', d: '#2C1B16', o: '#1E120E', voeg: '#2A1F1C' };
  const KOZIJN = { l: '#6E6A60', b: '#55524A', s: '#423F39', d: '#302E29', o: '#1E1D1A' };
  const IJZER = { l: '#8C949A', b: '#646C72', s: '#4A5156', d: '#343A3E', o: '#1E2225' };
  const BINNEN = { b: '#2A1D12', s: '#1E140C', lamp: '#FFD98A', licht: '#F2B65A' };
  const STOEP = { b: '#1E252A', voeg: '#262E34', rand: '#323C43' };
  const BLAD = { l: '#D8DEE2', b: '#AEB6BC', s: '#7E878D' };
  const BEUGEL = { l: '#E0884A', b: '#C46A2E', s: '#9A4F1E', d: '#6E3713', o: '#40200B' };
  const VONK = ['#FFE29A', '#F6D27A', '#FFFFFF'];
  const SLAG = '#07090B';
  const NACHT = { bg: '#0E161B', bgDiep: '#0A1115', vlak: '#152129', vlak2: '#1C2B35', vlak3: '#243642', lijn: '#2A3B47',
    lijnSterk: '#3A4F5C', tekst: '#EEF0EA', tekst2: '#AAB7BC', messing: '#E9B949', messingLicht: '#F6D27A', messingDiep: '#A97A22',
    geld: '#8EE3A8', gezocht: '#F7716A', fKop: 'Georgia, serif', fTekst: 'system-ui, sans-serif' };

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
    // lucht met een rij daken en de maan, boven de muur
    g.fillStyle = '#0C1620'; g.fillRect(0, KOP, B, 70);
    g.fillStyle = '#E8E4D2'; g.beginPath(); g.arc(300, KOP + 26, 12, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#C9C4B2'; g.beginPath(); g.arc(296, KOP + 22, 4, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(304, KOP + 32, 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#101C26';
    for (const [x, b, h] of [[0, 60, 30], [56, 40, 44], [92, 70, 26], [160, 36, 52], [194, 80, 34], [270, 30, 46], [298, 70, 28]]) g.fillRect(x, KOP + 70 - h, b, h);
    // de muur van baksteen
    g.fillStyle = STEEN.b; g.fillRect(0, KOP + 64, B, VLOER - KOP - 64);
    for (let r = 0, y = KOP + 64; y < VLOER; r++, y += 14) {
      g.fillStyle = STEEN.voeg; g.fillRect(0, y, B, 2);
      for (let x = (r % 2) * 22 - 22; x < B; x += 44) {
        g.fillStyle = STEEN.voeg; g.fillRect(x, y, 2, 14);
        const n = (r * 7 + x * 3) % 5;
        g.fillStyle = n === 0 ? STEEN.l : n === 1 ? STEEN.s : n === 2 ? STEEN.d : STEEN.b;
        g.fillRect(x + 2, y + 2, 40, 12);
        g.fillStyle = 'rgba(255,220,190,0.05)'; g.fillRect(x + 2, y + 2, 40, 2);
      }
    }
    // lichtplas van een lantaarn linksboven (vlak, half doorzichtig)
    g.globalAlpha = 0.1; g.fillStyle = '#FFD98A';
    g.beginPath(); g.moveTo(0, KOP + 64); g.lineTo(150, KOP + 64); g.lineTo(260, VLOER); g.lineTo(0, VLOER); g.closePath(); g.fill();
    g.globalAlpha = 1;
    // het raam: binnen een warme kamer met een lamp en planken
    const { x, y, b, h } = RAAM;
    g.fillStyle = SLAG; g.fillRect(x + 8, y + 8, b, h);
    blok(g, x - 12, y - 12, b + 24, h + 24, KOZIJN);
    g.fillStyle = BINNEN.b; g.fillRect(x, y, b, h);
    g.fillStyle = BINNEN.s; g.fillRect(x + b - 40, y, 40, h);
    g.globalAlpha = 0.22; g.fillStyle = BINNEN.licht;
    g.beginPath(); g.moveTo(x + 70, y + 40); g.lineTo(x + 110, y + 40); g.lineTo(x + b, y + h); g.lineTo(x + 10, y + h); g.closePath(); g.fill();
    g.globalAlpha = 1;
    g.fillStyle = '#120C07'; g.fillRect(x + 88, y, 3, 30);
    g.fillStyle = '#3A2A18'; g.beginPath(); g.moveTo(x + 74, y + 44); g.lineTo(x + 106, y + 44); g.lineTo(x + 98, y + 30); g.lineTo(x + 82, y + 30); g.closePath(); g.fill();
    g.fillStyle = BINNEN.lamp; g.fillRect(x + 80, y + 44, 20, 4);
    for (const py of [y + 120, y + 190]) {
      g.fillStyle = '#4A3420'; g.fillRect(x + 6, py, b - 50, 6);
      for (let i = 0; i < 6; i++) {
        const bx = x + 12 + i * 20, bh = 18 + (i * 7) % 16;
        g.fillStyle = ['#7A5A3A', '#5E6E7A', '#8A6A3A', '#6A4A5A'][i % 4]; g.fillRect(bx, py - bh, 14, bh);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(bx + 10, py - bh, 4, bh);
      }
    }
    // vensterbank
    blok(g, x - 20, y + h + 10, b + 40, 12, KOZIJN, 4);
    // stoep
    g.fillStyle = STOEP.b; g.fillRect(0, VLOER, B, H - VLOER);
    g.fillStyle = STOEP.rand; g.fillRect(0, VLOER, B, 3);
    g.fillStyle = STOEP.voeg;
    for (let x2 = 20; x2 < B; x2 += 64) g.fillRect(x2, VLOER + 3, 2, H - VLOER);
    g.fillRect(0, VLOER + 40, B, 2);
    // de balk met de wijzer: de bak en de eindvakken komen per beeld, hier de ondergrond
    g.fillStyle = SLAG; rr(g, BALK.x - 8, BALK.y - 8, BALK.b + 16, BALK.h + 16, 10); g.fill();
  }

  function tekenKop(g) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    g.fillStyle = K.lijnSterk; g.fillRect(0, KOP - 1, B, 1);
    g.fillStyle = K.tekst2; g.font = `600 13px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Druk als het blad aan het eind van de slag is', B / 2, 54);
    g.font = `400 12px ${K.fTekst}`; g.fillStyle = K.tekst2;
    g.fillText('Spatie, Enter of tik waar je wilt', B / 2, VLOER + 12);
  }

  // een tralie met een snede van diepte d (0 tot 1); doorgezaagd: het onderste stuk is weg
  function tralie(g, x, d, door) {
    const b = TRALIE_B, y0 = RAAM.y - 10, y1 = RAAM.y + RAAM.h + 10;
    g.fillStyle = SLAG; g.fillRect(x + 4, y0 + 6, b, y1 - y0);
    if (door) {
      blok(g, x, y0, b, SNEDE_Y - 6 - y0, IJZER);
      blok(g, x, SNEDE_Y + 26, b, y1 - SNEDE_Y - 26, IJZER);
      g.fillStyle = '#C9CFD3'; g.fillRect(x, SNEDE_Y - 8, b, 2); g.fillRect(x, SNEDE_Y + 26, b, 2);
      return;
    }
    blok(g, x, y0, b, y1 - y0, IJZER);
    if (d > 0) {
      // de snede: een glimmende keep boven het blad, dieper bij elke goede slag; vijlsel op de vensterbank
      const diep = Math.max(3, Math.round(b * d));
      g.fillStyle = '#0B0806'; g.fillRect(x, SNEDE_Y - 12, diep, 8);
      g.fillStyle = '#F2F4F5'; g.fillRect(x, SNEDE_Y - 13, diep, 2); g.fillRect(x, SNEDE_Y - 4, diep, 2);
      g.fillStyle = '#C9CFD3'; g.fillRect(x + diep - 1, SNEDE_Y - 12, 2, 8);
      const n = Math.round(d * 10);
      for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#B7BDC1' : '#8A9196'; g.fillRect(x - 8 + (i * 5) % 26, RAAM.y + RAAM.h + 8 - (i % 3), 3, 2); }
    }
  }

  // de ijzerzaag: beugel, handvat links, blad onder; dx = verschuiving van de slag, schok = uitschieten
  function zaag(g, dx, schok) {
    const x0 = TRALIES[0] - 52 + dx, y = SNEDE_Y + schok;
    const x1 = x0 + ZAAG.lengte;
    // handvat
    g.fillStyle = SLAG; g.fillRect(x0 - 24, y - 12, 26, 30);
    blok(g, x0 - 26, y - 14, 22, 28, BEUGEL);
    // beugel
    g.fillStyle = BEUGEL.o; g.fillRect(x0 - 6, y - 30, ZAAG.lengte + 10, 8); g.fillRect(x1, y - 30, 8, 30); g.fillRect(x0 - 6, y - 30, 8, 28);
    g.fillStyle = BEUGEL.b; g.fillRect(x0 - 5, y - 29, ZAAG.lengte + 8, 6); g.fillRect(x1 + 1, y - 29, 6, 28); g.fillRect(x0 - 5, y - 29, 6, 26);
    g.fillStyle = BEUGEL.l; g.fillRect(x0 - 5, y - 29, ZAAG.lengte + 8, 2);
    // blad met tanden
    g.fillStyle = BLAD.s; g.fillRect(x0, y - 3, ZAAG.lengte, 7);
    g.fillStyle = BLAD.b; g.fillRect(x0, y - 3, ZAAG.lengte, 4);
    g.fillStyle = BLAD.l; g.fillRect(x0, y - 3, ZAAG.lengte, 1);
    g.fillStyle = BLAD.s;
    for (let i = 0; i < ZAAG.lengte; i += 5) g.fillRect(x0 + i, y + 4, 3, 2);
  }

  function vonken(g, ouder) {
    const f = Math.min(1, ouder / 220);
    const x = TRALIES[0] + TRALIE_B / 2, y = SNEDE_Y + 2;
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI * (0.15 + 0.7 * ((i * 0.37) % 1)), v = 18 + (i * 13) % 22;
      const px = x + Math.cos(a) * v * f * 1.4, py = y + Math.sin(a) * v * f + 30 * f * f;
      g.fillStyle = VONK[i % 3]; g.globalAlpha = 1 - f;
      g.fillRect(Math.round(px), Math.round(py), 3, 3);
    }
    g.globalAlpha = 1;
  }

  // de balk: wijzer p (−1 tot 1), eindvakken zo breed als het venster (vroeg aan de binnenkant), precies als kern
  function balk(g, p, ven, P, kleur, uit) {
    const { x, y, b, h } = BALK;
    const v = b / P;                                  // balk-eenheden per ms: van rand tot rand in één slag
    const vak = Math.min(b / 2, Math.max(ven.vroeg, ven.laat) * v), kern = ven.precies * v;
    g.fillStyle = K.vlak2; rr(g, x, y, b, h, 8); g.fill();
    for (const kant of [0, 1]) {
      const vx = kant ? x + b - vak : x;
      g.fillStyle = kleur === 'mis' ? '#4A2024' : '#1F4A35'; g.fillRect(Math.round(vx), y + 3, Math.round(vak), h - 6);
      const kx = kant ? x + b - kern : x;
      g.fillStyle = kleur === 'mis' ? K.gezocht : K.geld; g.fillRect(Math.round(kx), y + 3, Math.max(2, Math.round(kern)), h - 6);
    }
    g.fillStyle = K.lijnSterk; g.fillRect(x + b / 2 - 1, y + 6, 2, h - 12);
    if (uit) return;
    const wx = Math.round(x + (p + 1) / 2 * b);
    g.fillStyle = SLAG; g.fillRect(wx - 3, y - 7, 8, h + 14);
    g.fillStyle = kleur === 'raak' ? K.geld : kleur === 'mis' ? K.gezocht : K.messingLicht; g.fillRect(wx - 4, y - 8, 8, h + 14);
    g.fillStyle = K.bgDiep; g.fillRect(wx - 1, y - 4, 2, h + 6);
  }

  function pips(g, st) {
    const n = st.rondes, r = 6, tussen = n > 11 ? 19 : 22, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 24;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = SLAG; g.fillRect(x - r + 2, y - r + 2, 2 * r, 2 * r);
      g.fillStyle = !u ? (i === st.ronde && st.fase === 'ronde' ? K.messing : K.vlak3) : (u === 'precies' || u === 'raak') ? K.geld : K.gezocht;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
      if (u === 'precies') { g.fillStyle = K.bgDiep; g.fillRect(x - 2, y - 2, 4, 4); }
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

  // ---- jij in beweging (B2, 19 december). Je zaagt: de armen gaan heen en weer uit de schouder met het lijf erin, precies met
  // het blad mee (het beeld volgt de plek van het blad). Raak: een korte knik met de armen voor. Mis: het blad schiet uit, je
  // schrikt terug. Klaar: rechtop met de zaag omlaag. Jij kijkt naar rechts, naar de tralies (gespiegeld).
  let Pb = null, Hb = null, BEW = false;
  const SLAG_N = 7, DUUR = { raak: 220, mis: 420, klaar: 560 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4), m = (a, b) => Object.assign({}, a, b);
    const TERUG = { l: V(16, 18, 0), r: V(-14, 12, -4), al: A(14, 76, 'vuist'), ar: A(8, 84, 'houd'), buig: 4, kop: -8, draai: -7, heup: 8, bdraai: -2 };
    const VOOR = { l: V(18, 24, 0), r: V(-16, 10, -6), al: A(52, 14, 'vuist'), ar: A(44, 26, 'houd'), buig: 16, kop: -12, draai: 8, heup: 12, bdraai: 3 };
    const cel = { w: 0.62, h: 1.03, ax: 0.48 };
    Pb.beweging('saw-slag', { kant: 'zij', n: SLAG_N, duur: 1, cel, sleutels: [{ t: 0, h: TERUG }, { t: 1, h: VOOR, in: 'zacht' }] });
    Pb.beweging('saw-raak', { kant: 'zij', n: 2, duur: DUUR.raak, cel, sleutels: [{ t: 0, h: m(VOOR, { kop: -20 }) }, { t: 1, h: VOOR, in: veer }] });
    Pb.beweging('saw-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: VOOR },
      { t: 0.3, h: m(TERUG, { al: A(20, 100, 'los'), buig: -6, kop: -2, draai: -9, heup: 4 }), in: 'uitloop' },
      { t: 1, h: m(TERUG, { kop: -10 }), in: 'aanUit' }] });
    Pb.beweging('saw-klaar', { kant: 'zij', n: 2, duur: DUUR.klaar, cel, sleutels: [
      { t: 0, h: TERUG }, { t: 1, h: { l: V(4, 4, 0), r: V(-6, 4, 0), al: A(-4, 16, 'vuist'), ar: A(-8, 20, 'houd'), buig: -2, kop: 4 }, in: 'uitloop' }] });
    return true;
  }
  const RIJ_NIEUW = ['saw-slag', 'saw-raak', 'saw-mis', 'saw-klaar'], RIJ_OUD = ['zij', 'staan'];
  const JIJVAK = { x: JIJ.x - 70, y: VLOER - JIJ.h - 12, b: 150, h: JIJ.h + 22 };
  function naamJij(tk, st, l, t, p) {
    if (!BEW) return st.fase === 'klaar' ? 'staan:0' : 'zij:0';
    if (st.fase === 'klaar') return Pb.beeldOp(st.treffers * 2 >= st.rondes ? 'saw-klaar' : 'saw-mis', 1e6, tk.persoon);
    const ms = l ? t - l.t : 1e9;
    if (l && l.soort !== 'wacht' && ms < DUUR.mis) {
      if (!goed(l.soort)) return Pb.beeldOp('saw-mis', ms, tk.persoon);
      if (ms < DUUR.raak) return Pb.beeldOp('saw-raak', ms, tk.persoon);
    }
    return 'saw-slag:' + Math.max(0, Math.min(SLAG_N - 1, Math.round((p + 1) / 2 * (SLAG_N - 1))));
  }

  const goed = s => s === 'precies' || s === 'raak';
  const VONK_MS = 220, SCHOK_MS = 160;
  let vorigeSleutel = '';

  // de stilstaande scène naar de buffer (bij een wissel); de zaag en de wijzer komen er per beeld overheen
  function naarBuffer(tk, st) {
    const buf = tk.laag('buffer'), bg = buf.getContext('2d'), ls = buf.width / B;
    bg.setTransform(ls, 0, 0, ls, 0, 0);
    bg.drawImage(tk.laag('decor'), 0, 0, B, H);
    const klaar = st.fase === 'klaar';
    const gewonnen = klaar && st.treffers * 2 >= st.rondes;
    const diepte = Math.min(1, st.treffers / Math.max(1, Math.ceil(st.rondes / 2)));
    TRALIES.forEach((x, i) => tralie(bg, x, i === 0 ? diepte : 0, i === 0 && gewonnen));
    if (gewonnen) {                                   // het stuk tralie ligt op de stoep
      bg.save(); bg.translate(200, VLOER - 6); bg.rotate(-0.08);
      blok(bg, 0, 0, 52, TRALIE_B, IJZER, 3); bg.restore();
    }
    if (tk.persoon && !BEW) tk.persoon.teken(bg, klaar ? 'staan:0' : 'zij:0', JIJ.x, VLOER, JIJ.h);
    bg.drawImage(tk.laag('kop'), 0, 0, B * ls, H * ls, 0, 0, B, H);
    pips(bg, st);
    if (klaar) {
      bg.globalAlpha = 0.55; bg.fillStyle = SLAG; bg.fillRect(0, BALK.y - 20, B, H - BALK.y + 20); bg.globalAlpha = 1;
      sterren(bg, !gewonnen ? 0 : st.treffers >= st.rondes * 0.9 ? 3 : st.treffers >= st.rondes * 0.65 ? 2 : 1, KOP + 40);
    }
  }
  // op hele apparaatpixels (tk.plak): een kopie zonder herbemonstering, scherper en goedkoper (naronde H3)
  function herstel(tk, buf, r) {
    tk.plak(buf, r.x, r.y, r.b, r.h, r.x, r.y);
  }

  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = kleuren();
      vorigeSleutel = '';
      tk.laag('decor', tekenDecor);
      tk.laag('kop', tekenKop);
      tk.laag('buffer', () => {});
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const buf = tk.laag('buffer');
      const sleutel = `${st.fase}|${st.treffers}|${st.ronde}|${tk.doek.canvas.width}x${tk.doek.canvas.height}`;
      if (sleutel !== vorigeSleutel || (MG.DOEK && MG.DOEK.heel)) {   // MG.DOEK.heel: altijd alles (vergelijken)
        vorigeSleutel = sleutel;
        naarBuffer(tk, st);
        g.drawImage(buf, 0, 0, B, H);
        if (l && l.id != null && goed(l.soort) && w.OW.geluid && w.OW.geluid.speel) w.OW.geluid.speel('klik', { toon: 0.6, luid: 0.5 });
      } else {
        if (BEW) herstel(tk, buf, JIJVAK);
        herstel(tk, buf, ZAAGVAK);
        herstel(tk, buf, BALKVAK);
      }
      const klaar = st.fase === 'klaar';
      const ouder = l ? t - l.t : 1e9;
      const p = klaar ? -1 : spel.blad(t);
      // jij, elk beeld (de buffer heeft je niet): met het blad mee
      if (BEW && tk.persoon) tk.persoon.teken(g, naamJij(tk, st, l, t, p), JIJ.x, VLOER, JIJ.h, { spiegel: true });
      const schok = l && !goed(l.soort) && l.soort !== 'wacht' && ouder < SCHOK_MS ? Math.round(10 * (1 - ouder / SCHOK_MS)) * (Math.floor(ouder / 40) % 2 ? -1 : 1) : 0;
      zaag(g, Math.round(p * ZAAG.slag), schok);
      if (l && goed(l.soort) && ouder < VONK_MS) vonken(g, ouder);
      const ven = spel.venster(tk.telefoon ? 'tik' : 'toets');
      const kleur = l && l.soort !== 'wacht' && ouder < 260 ? (goed(l.soort) ? 'raak' : 'mis') : null;
      balk(g, p, ven, spel.slagDuur ? spel.slagDuur(t) : spel.P, kleur, klaar);
    },
    hud(spel) {
      const st = spel.staat();
      return `Slag ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('saw', {
    titel: 'Zagen',
    uitleg: {
      tekst: 'Je zaagt door een tralie. Het blad gaat heen en weer, de ene slag sneller dan de andere. Kijk naar de wijzer en druk precies als de wijzer tegen de rand van de balk slaat, één keer per slag.',
      toetsen: [['Spatie, Enter of tik', 'zagen'], ['Escape of P', 'pauze']]
    },
    soort: 'timing',
    tabel: 'saw',
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: JIJ.h }
  });
  teken.jij = [JIJ.x - 44, VLOER - JIJ.h, 88, JIJ.h];
})(globalThis);
