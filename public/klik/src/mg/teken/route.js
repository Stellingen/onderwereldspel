/* mg/teken/route.js (M2-MG): het beeld van Route (logica in gedeeld/mg/route.js).
 *
 * Jij rent van ons af door een natte straat met drie banen, tussen grachtenpanden met warme ramen; in de verte de hoogbouw.
 * Op het teken zet de politie verderop hekken met zwaailichten op twee banen neer; de controle komt op je af. Boven je hoofd
 * verschijnt een pijl naar de vrije baan, en de vrije baan krijgt groene strepen op de weg. Een wissel schuift je in het
 * volgende beeld al opzij. Sta je bij de doorkomst in de vrije baan, dan raas je erlangs; anders sta je stil voor het hek en
 * kleurt het beeld rood.
 *
 * Perspectief: een punt op diepte z (1 = jij) staat op y = HOR + (VOET − HOR) / z en schaalt met 1 / z. De controle staat op
 * z = VER − (VER − 1) × voortgang, met voortgang 1 op teken + de reactietijd van je bron: wat je ziet is wat telt.
 * Tekenen volgens ontwerp 02 §4.4: lucht, hoogbouw, gevels en het wegdek zijn een laag die één keer vooraf getekend wordt;
 * per beeld het stuk onder de horizon met wat beweegt (strepen, ramen, lantaarns, de controle en jij).
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.route) return;
  const L = w.OW.mg.route;

  const B = 360, H = 640;
  const KOP = 64;
  const HOR = 232, VOET = 604, MX = B / 2;      // horizon, jouw voeten, midden van de weg
  const BAAN = 110;                              // breedte van een baan op jouw diepte
  const RAND = 165, STOEP = 210;                 // wegrand en gevel (zijwaarts, eenheden op jouw diepte)
  const VER = 7.5, ZMIN = 0.72, ZMAX = 34;        // diepte waar de controle verschijnt; wat getekend wordt
  // jouw lengte op de maat van de straat (M1, 19 december: eerst 176, ruim drie meter naast een baan van 110): de man is
  // 0,93 × 90 = 84 (1,80 m, 47 px per meter), een baan dan 2,4 m, het hek 1,25 m, een lantaarn 6,5 m en een pand 12 m
  const LENGTE = 90;
  const GEVEL_H = 560;                           // hoogte van de panden (eenheden op jouw diepte)
  const WISSEL_MS = 90;

  const NACHT = { bg: '#0E161B', bgDiep: '#0A1115', vlak: '#152129', vlak2: '#1C2B35', vlak3: '#243642', lijnSterk: '#3A4F5C',
    tekst: '#EEF0EA', tekst2: '#AAB7BC', messing: '#E9B949', messingLicht: '#F6D27A', messingDiep: '#A97A22', opMessing: '#1D1505',
    geld: '#8EE3A8', gezocht: '#F7716A', fKop: 'Georgia, serif', fTekst: 'system-ui, sans-serif' };
  const GEVEL = ['#3A221F', '#26313D', '#3B3022', '#222D29', '#352524'];

  let K = null, fase = 0, vorigeT = null, kopSleutel = '';

  function kleuren() {
    const k = MG.kleuren ? MG.kleuren() : {};
    const uit = Object.assign({}, NACHT);
    for (const n in k) if (k[n]) uit[n] = k[n];
    return uit;
  }
  const yOp = z => HOR + (VOET - HOR) / z;
  const xOp = (zij, z) => MX + zij / z;
  const goed = x => x === 'precies' || x === 'raak';

  // ---------------------------------------------------------------- de laag: lucht, hoogbouw, gevels, wegdek
  function tekenStraat(g) {
    const D = MG.decor;
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, H);
    if (D) {
      g.save(); g.translate(0, KOP);
      D.lucht(g, B, HOR - KOP + 10, { maan: { x: 70, y: 46, r: 8 }, sterren: 34, zaad: 44 });
      D.skyline(g, B, { basis: HOR - KOP + 4, hoog: 120, zaad: 8 });
      g.restore();
    }
    // stoep en wegdek
    for (const kant of [-1, 1]) {
      g.beginPath();
      g.moveTo(xOp(kant * RAND, ZMAX), yOp(ZMAX)); g.lineTo(xOp(kant * STOEP, ZMAX), yOp(ZMAX));
      g.lineTo(xOp(kant * STOEP, ZMIN), yOp(ZMIN)); g.lineTo(xOp(kant * RAND, ZMIN), yOp(ZMIN)); g.closePath();
      g.fillStyle = '#262D33'; g.fill();
    }
    g.beginPath();
    g.moveTo(xOp(-RAND, ZMAX), yOp(ZMAX)); g.lineTo(xOp(RAND, ZMAX), yOp(ZMAX)); g.lineTo(xOp(RAND, ZMIN), yOp(ZMIN)); g.lineTo(xOp(-RAND, ZMIN), yOp(ZMIN));
    g.closePath();
    g.fillStyle = D ? D.lin(g, 0, HOR, 0, H, [[0, '#121A20'], [0.5, '#151E25'], [1, '#1B252D']]) : '#151E25';
    g.fill();
    if (D) {
      g.save(); g.clip();
      // natte weg: lange gloed van de lantaarns en ramen
      D.gloed(g, MX, HOR + 10, 90, '#FFD88A', 0.22);
      for (let i = 0; i < 26; i++) { const z = 1 + i * 1.1; g.fillStyle = 'rgba(200,220,240,0.05)'; g.fillRect(xOp(-RAND + (i * 53) % 300, z), yOp(z), 30 / z, 1.5); }
      g.restore();
    }
    // stoeprand
    for (const kant of [-1, 1]) {
      g.strokeStyle = '#47525B'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(xOp(kant * RAND, ZMAX), yOp(ZMAX)); g.lineTo(xOp(kant * RAND, ZMIN), yOp(ZMIN)); g.stroke();
    }
    if (D) { D.gloed(g, MX, HOR, 70, '#7A8CA8', 0.25); D.vignet(g, B, H, 0.4); }
  }

  function tekenKop(g) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    g.fillStyle = K.lijnSterk; g.fillRect(0, KOP - 1, B, 1);
    g.fillStyle = K.tekst; g.font = `600 14px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Wissel naar de baan zonder hek', B / 2, 47);
  }

  function pips(g, st) {
    const n = st.rondes, r = 6, tussen = 20, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 20;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = K.bgDiep; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill();
      g.fillStyle = !u ? (i === st.ronde && st.fase !== 'klaar' ? K.messing : K.vlak3) : goed(u) ? K.geld : K.gezocht;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  }

  // ---------------------------------------------------------------- wat beweegt
  function strepen(g, ph) {
    const D = 2.2, lang = 0.9;
    g.fillStyle = 'rgba(214,222,230,0.55)';
    for (const zij of [-BAAN / 2, BAAN / 2]) {
      for (let k = 0; k < 18; k++) {
        const z0 = ZMIN + ((k * D - ph) % (18 * D) + 18 * D) % (18 * D);
        const z1 = z0 + lang;
        if (z0 > 24) continue;
        const b0 = 5 / z0, b1 = 5 / z1;
        g.beginPath();
        g.moveTo(xOp(zij, z0) - b0, yOp(z0)); g.lineTo(xOp(zij, z0) + b0, yOp(z0));
        g.lineTo(xOp(zij, z1) + b1, yOp(z1)); g.lineTo(xOp(zij, z1) - b1, yOp(z1)); g.closePath(); g.fill();
      }
    }
  }
  // de panden links en rechts schuiven mee: per pand een vlak in perspectief, een plint met een verlichte etalage en ramen
  const PAND = 1.6;
  const PAND_KL = [['#3A2522', '#2A1A18'], ['#283543', '#1B2530'], ['#3C3124', '#2A2219'], ['#24302B', '#18201D'], ['#382726', '#261A1A']];
  function panden(g, ph) {
    for (const kant of [-1, 1]) {
      const n = 22, rest = ((ph % PAND) + PAND) % PAND, basis = Math.floor(ph / PAND);
      for (let k = n - 1; k >= 0; k--) {
        const za = ZMIN + k * PAND - rest, zb = za + PAND;
        if (zb < ZMIN) continue;
        const z0 = Math.max(za, 0.35), idx = basis + k + (kant > 0 ? 7 : 0), h = (idx * 2654435761) >>> 0;
        const hoog = GEVEL_H * (0.72 + ((h >>> 4) & 15) / 52);
        const xa = xOp(kant * STOEP, z0), xb = xOp(kant * STOEP, zb), ya = yOp(z0), yb = yOp(zb);
        const kl = PAND_KL[h % PAND_KL.length];
        g.fillStyle = kl[0];
        g.beginPath(); g.moveTo(xa, ya); g.lineTo(xa, ya - hoog / z0); g.lineTo(xb, yb - hoog / zb); g.lineTo(xb, yb); g.closePath(); g.fill();
        // daklijst en de naad met het volgende pand
        g.fillStyle = kl[1];
        g.beginPath(); g.moveTo(xa, ya - hoog / z0); g.lineTo(xb, yb - hoog / zb); g.lineTo(xb, yb - hoog / zb + 10 / zb); g.lineTo(xa, ya - hoog / z0 + 10 / z0); g.closePath(); g.fill();
        g.fillRect(Math.min(xa, xb) - 0.5, ya - hoog / z0, Math.max(1, 2 / z0), hoog / z0);
        // etalage op de begane grond
        const ea = 0.15, eb = 0.85, etal = ((h >>> 9) & 3) !== 0;
        const ex0 = xa + (xb - xa) * ea, ex1 = xa + (xb - xa) * eb, ey0 = ya + (yb - ya) * ea, ey1 = ya + (yb - ya) * eb;
        g.fillStyle = etal ? '#E8A34E' : '#0E151B';
        g.beginPath(); g.moveTo(ex0, ey0 - 20 / (z0 + (zb - z0) * ea)); g.lineTo(ex1, ey1 - 20 / (z0 + (zb - z0) * eb));
        g.lineTo(ex1, ey1 - 100 / (z0 + (zb - z0) * eb)); g.lineTo(ex0, ey0 - 100 / (z0 + (zb - z0) * ea)); g.closePath(); g.fill();
        // ramen: rijen boven elkaar, twee per pand
        for (let r = 0; r < 4; r++) {
          const hoogte = 170 + r * 92;
          if (hoogte + 60 > hoog - 20) break;
          for (const f of [0.22, 0.62]) {
            const z = z0 + (zb - z0) * f, z2 = z0 + (zb - z0) * (f + 0.2);
            const aan = ((h >>> (r * 2 + (f > 0.5 ? 1 : 0) + 11)) & 7) < 3;
            g.fillStyle = aan ? (r % 2 ? '#F4B85A' : '#FFD98F') : '#0F171E';
            const x1 = xOp(kant * STOEP, z), x2 = xOp(kant * STOEP, z2);
            g.beginPath(); g.moveTo(x1, yOp(z) - hoogte / z); g.lineTo(x2, yOp(z2) - hoogte / z2);
            g.lineTo(x2, yOp(z2) - (hoogte + 58) / z2); g.lineTo(x1, yOp(z) - (hoogte + 58) / z); g.closePath(); g.fill();
          }
        }
      }
    }
  }
  function lantaarns(g, ph) {
    const D = 5;
    for (const kant of [-1, 1]) {
      for (let k = 0; k < 7; k++) {
        const z = ZMIN + 0.4 + k * D - ((ph + (kant > 0 ? 2.5 : 0)) % D);
        if (z < 0.75 || z > 30) continue;
        const s = 1 / z, x = xOp(kant * (RAND + 22), z), y = yOp(z), h = 300 * s;
        g.fillStyle = 'rgba(255,216,138,0.10)'; g.beginPath(); g.ellipse(x, y, 60 * s, 12 * s, 0, 0, 7); g.fill();
        g.fillStyle = '#0D1418'; g.fillRect(x - 3 * s, y - h, Math.max(1, 6 * s), h);
        g.fillStyle = '#FFD88A'; g.fillRect(x - 7 * s, y - h - 4 * s, Math.max(1, 14 * s), Math.max(1, 12 * s));
        g.fillStyle = 'rgba(255,216,138,0.16)'; g.beginPath(); g.arc(x, y - h + 2 * s, 30 * s, 0, 7); g.fill();
      }
    }
  }
  // een hek met rood-wit en twee zwaailichten, over een hele baan op diepte z
  function hek(g, baan, z, t, rood) {
    const s = 1 / z, x = xOp((baan - 1) * BAAN, z), y = yOp(z), b = (BAAN - 10) * s, h = 58 * s;
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.ellipse(x, y + 2 * s, b * 0.55, 6 * s, 0, 0, 7); g.fill();
    g.fillStyle = '#1A2025'; g.fillRect(x - b / 2, y - h, Math.max(1, 5 * s), h); g.fillRect(x + b / 2 - 5 * s, y - h, Math.max(1, 5 * s), h);
    for (const yy of [h * 0.9, h * 0.55]) {
      const by = y - yy, bh = Math.max(1, 13 * s), n = 6;
      for (let i = 0; i < n; i++) {
        g.fillStyle = i % 2 ? '#F1ECE0' : (rood ? '#FF3D52' : '#E0303F');
        g.fillRect(x - b / 2 + i * b / n, by, b / n + 0.5, bh);
      }
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x - b / 2, by + bh - Math.max(1, 3 * s), b, Math.max(1, 3 * s));
    }
    const knip = Math.floor(t / 160) % 2;
    for (const [dx, k] of [[-0.32, knip], [0.32, 1 - knip]]) {
      const lx = x + dx * b, ly = y - h - 7 * s;
      g.fillStyle = k ? '#5EA0FF' : '#24406E'; g.beginPath(); g.arc(lx, ly, Math.max(1.5, 7 * s), 0, 7); g.fill();
      if (k) { g.fillStyle = 'rgba(94,160,255,0.25)'; g.beginPath(); g.arc(lx, ly, 16 * s, 0, 7); g.fill(); }
    }
  }
  function pijl(g, x, y, richting, kl, dubbel) {
    g.fillStyle = 'rgba(0,0,0,0.45)';
    const teken = (dx) => {
      g.beginPath(); g.moveTo(x + dx + richting * 18, y); g.lineTo(x + dx - richting * 8, y - 17); g.lineTo(x + dx - richting * 8, y + 17); g.closePath(); g.fill();
    };
    g.save(); g.translate(2, 3); teken(0); if (dubbel) teken(richting * 20); g.restore();
    g.fillStyle = kl; teken(0); if (dubbel) teken(richting * 20);
  }

  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = kleuren();
      fase = 0; vorigeT = null; kopSleutel = '';
      tk.laag('straat', tekenStraat);
      tk.laag('kop', tekenKop);
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const bron = tk.telefoon ? 'tik' : 'toets';
      const Lb = spel.reactie(bron).tot;
      // waar de controle is en of je ertegen loopt
      let q = spel.voortgang(t, bron), vrij = st.vrij, stil = false, uit = null;
      if (q == null && l && st.fase !== 'zicht' && (l.ronde === st.ronde - 1 || st.fase === 'klaar')) {
        uit = l;
        q = (t - l.teken) / Lb; vrij = l.vrij;
        if (!goed(l.soort)) stil = true;
      }
      if (q != null && q >= 1 && vrij != null && spel.baan() !== vrij) stil = true;
      if (stil && q != null) q = Math.min(q, 0.97);
      // de wereld schuift zolang je rent
      const v = (VER - 1) / Lb;                                 // diepte per ms
      const dt = vorigeT == null ? 0 : Math.max(0, Math.min(50, t - vorigeT));
      vorigeT = t;
      if (!stil) fase += v * dt;
      // alles onder de kop opnieuw: de straat beweegt over de hele hoogte. De kop (met de pips) staat stil: die alleen als de
      // stand verandert (naronde H3); de straat wordt dan op hele apparaatpixels onder de kop geknipt
      const pix = tk.doek ? tk.doek.pixels() : null;
      const ks = [pix ? pix.breed + 'x' + pix.hoog : '-', st.fase, st.ronde, st.uitslagen.join(',')].join('|');
      const heleKop = !pix || ks !== kopSleutel || (MG.DOEK && MG.DOEK.heel);
      kopSleutel = ks;
      g.save();
      if (pix) {
        const sc = pix.breed / B, y0 = Math.round(KOP * sc);
        g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(0, y0, pix.breed, pix.hoog - y0); g.clip(); g.setTransform(sc, 0, 0, sc, 0, 0);
      }
      tk.plak(tk.laag('straat'), 0, KOP, B, H - KOP, 0, KOP);
      panden(g, fase);
      strepen(g, fase);
      lantaarns(g, fase);
      // groene strepen op de vrije baan tussen de controle en jou
      if (q != null && q < 1.05 && vrij != null && !stil) {
        const z = VER - (VER - 1) * Math.max(0, q);
        g.fillStyle = 'rgba(142,227,168,0.22)';
        g.beginPath();
        const x0 = (vrij - 1) * BAAN;
        g.moveTo(xOp(x0 - BAAN / 2 + 8, z), yOp(z)); g.lineTo(xOp(x0 + BAAN / 2 - 8, z), yOp(z));
        g.lineTo(xOp(x0 + BAAN / 2 - 8, 1), yOp(1)); g.lineTo(xOp(x0 - BAAN / 2 + 8, 1), yOp(1)); g.closePath(); g.fill();
      }
      // de controle (achter jou als hij voorbij is)
      const z = q == null ? null : VER - (VER - 1) * q;
      const hekken = z == null ? [] : [0, 1, 2].filter(b => b !== vrij);
      if (z != null && z >= 1) for (const b of hekken) hek(g, b, z, t, stil);
      // jij: rennen van achteren, of stil voor het hek
      const ws = spel.wissels(), wl = ws[ws.length - 1];
      let bx = (spel.baan() - 1) * BAAN;
      if (wl && t - wl.t < WISSEL_MS) { const f = Math.max(0, (t - wl.t) / WISSEL_MS), e = 1 - (1 - f) * (1 - f); bx = ((wl.van - 1) + (wl.naar - wl.van) * e) * BAAN; }
      if (tk.persoon) {
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.ellipse(MX + bx, VOET, 19, 5, 0, 0, 7); g.fill();
        const jij = naamJij(tk, st, uit, stil, wl, t);
        tk.persoon.teken(g, jij.naam, MX + bx, VOET, LENGTE, jij.spiegel ? { spiegel: true } : undefined);
      }
      if (z != null && z < 1 && z > ZMIN) for (const b of hekken) hek(g, b, z, t, stil);
      // pijl naar de vrije baan boven je hoofd zolang je er niet bent; daarna een groen vinkje
      if (st.fase === 'zicht' && vrij != null && !stil) {
        const y = VOET - LENGTE - 26, x = MX + bx;
        if (spel.baan() !== vrij) pijl(g, x, y, vrij < spel.baan() ? -1 : 1, K.messing, Math.abs(vrij - spel.baan()) === 2);
        else { g.strokeStyle = K.geld; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x - 3, y + 9); g.lineTo(x + 14, y - 10); g.stroke(); }
      }
      if (stil) { g.fillStyle = 'rgba(247,113,106,0.16)'; g.fillRect(0, KOP, B, H - KOP); }
      if (uit && st.fase !== 'klaar' && t - uit.t < 600) {
        const tekst = goed(uit.soort) ? 'Erdoor' : `${L.CONTROLES[uit.wie] || 'Politie'}: stoppen`;
        g.font = `800 24px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = 'rgba(10,17,21,0.8)';
        const tb = g.measureText(tekst).width + 28;
        g.fillRect(B / 2 - tb / 2, HOR + 18, tb, 40);
        g.fillStyle = goed(uit.soort) ? K.geld : K.gezocht; g.fillText(tekst, B / 2, HOR + 39);
      }
      g.restore();
      if (heleKop) { tk.plak(tk.laag('kop'), 0, 0, B, KOP, 0, 0); pips(g, st); }
    },
    hud(spel) {
      const st = spel.staat();
      return `Controle ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  // ---- jij in beweging (B2, 19 december). Je rent van achteren (de cyclus van B1, op tijd afgespeeld). Een wissel: je leunt de
  // bocht in, het lijf hangt naar de kant waar je heen gaat en komt weer recht. Erdoor: een korte vuist. Tegen het hek: je
  // remt af, handen half omhoog, hoofd omlaag. Klaar: je komt tot stilstand. Naar links is dezelfde beweging gespiegeld.
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { wissel: 260, raak: 300, stop: 360 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, m = (a, b) => Object.assign({}, a, b), ren = (f) => Hb.van('rennen', f);
    const cel = { w: 0.66, h: 1.06, ax: 0.5 };
    Pb.beweging('route-wissel', { kant: 'achter', n: 4, duur: DUUR.wissel, cel, sleutels: [
      { t: 0, h: m(ren(1), { kantel: 2, zijw: 4 }) }, { t: 0.35, h: m(ren(3), { kantel: 12, zijw: 14 }), in: 'aanzet' },
      { t: 0.7, h: m(ren(5), { kantel: 7, zijw: 8 }), in: 'uitloop' }, { t: 1, h: m(ren(7), { kantel: 0, zijw: 0 }), in: 'aanUit' }] });
    Pb.beweging('route-raak', { kant: 'achter', n: 2, duur: DUUR.raak, cel, sleutels: [
      { t: 0, h: m(ren(2), { al: A(10, 120, 'vuist', 40) }) }, { t: 1, h: ren(6), in: 'aanUit' }] });
    Pb.beweging('route-stop', { kant: 'achter', n: 3, duur: DUUR.stop, cel, sleutels: [
      { t: 0, h: ren(2) }, { t: 0.4, h: { l: V(-6, 20, 0), r: V(6, 16, 0), al: A(10, -40, 'los', 50), ar: A(10, -40, 'los', 50), kop: 4, heup: 14 }, in: 'uitloop' },
      { t: 1, h: { l: V(0, 8, 0), r: V(0, 8, 0), al: A(4, -30, 'los', 34), ar: A(4, -30, 'los', 34), kop: -12, heup: 6 }, in: 'aanUit' }] });
    Pb.beweging('route-klaar', { kant: 'achter', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: { l: V(0, 4, 0), r: V(0, 4, 0), adem: 1, zijw: 3, kantel: -1 } }] });
    return true;
  }
  const RIJ_NIEUW = ['rennen-achter', 'route-wissel', 'route-raak', 'route-stop', 'route-klaar'], RIJ_OUD = ['rennen-achter', 'achter', 'staan'];
  function naamJij(tk, st, uit, stil, wl, t) {
    if (!BEW) return { naam: stil ? 'achter:0' : 'rennen-achter:' + (Math.floor(t / 72) % 8) };
    if (st.fase === 'klaar') return { naam: stil ? Pb.beeldOp('route-stop', 1e6, tk.persoon) : 'route-klaar:0' };
    if (stil) return { naam: Pb.beeldOp('route-stop', uit ? t - uit.t : 1e6, tk.persoon) };
    if (wl && t - wl.t < DUUR.wissel) return { naam: Pb.beeldOp('route-wissel', t - wl.t, tk.persoon), spiegel: wl.naar < wl.van };
    if (uit && goed(uit.soort) && t - uit.t < DUUR.raak) return { naam: Pb.beeldOp('route-raak', t - uit.t, tk.persoon) };
    return { naam: Pb.beeldOp('rennen-achter', t, tk.persoon) };
  }

  MG.registreer('route', {
    titel: 'Route',
    uitleg: {
      tekst: 'Er komt een controle op je af met hekken op twee banen. Wissel op tijd naar de vrije baan. Tik op een baan om er meteen heen te gaan.',
      toetsen: [['Pijl links of A', 'baan naar links'], ['Pijl rechts of D', 'baan naar rechts'], ['Tik op een baan', 'naar die baan'], ['Escape of P', 'pauze']]
    },
    soort: 'reactie',
    tabel: 'route',
    acties: L.acties(w.OW.mg.tabel),
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: LENGTE }
  });
})(globalThis);
