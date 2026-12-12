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
  const LENGTE = 176;
  const GEVEL_H = 560;                           // hoogte van de panden (eenheden op jouw diepte)
  const WISSEL_MS = 90;

  const NACHT = { bg: '#0E161B', bgDiep: '#0A1115', vlak: '#152129', vlak2: '#1C2B35', vlak3: '#243642', lijnSterk: '#3A4F5C',
    tekst: '#EEF0EA', tekst2: '#AAB7BC', messing: '#E9B949', messingLicht: '#F6D27A', messingDiep: '#A97A22', opMessing: '#1D1505',
    geld: '#8EE3A8', gezocht: '#F7716A', fKop: 'Georgia, serif', fTekst: 'system-ui, sans-serif' };
  const GEVEL = ['#3A221F', '#26313D', '#3B3022', '#222D29', '#352524'];

  let K = null, fase = 0, vorigeT = null;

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
    g.beginPath();                                    // alle strepen in één pad (ze overlappen niet)
    for (const zij of [-BAAN / 2, BAAN / 2]) {
      for (let k = 0; k < 18; k++) {
        const z0 = ZMIN + ((k * D - ph) % (18 * D) + 18 * D) % (18 * D);
        const z1 = z0 + lang;
        if (z0 > 24) continue;
        const b0 = 5 / z0, b1 = 5 / z1;
        g.moveTo(xOp(zij, z0) - b0, yOp(z0)); g.lineTo(xOp(zij, z0) + b0, yOp(z0));
        g.lineTo(xOp(zij, z1) + b1, yOp(z1)); g.lineTo(xOp(zij, z1) - b1, yOp(z1)); g.closePath();
      }
    }
    g.fill();
  }
  // de panden links en rechts schuiven mee: per pand een vlak in perspectief, een plint met een verlichte etalage en ramen
  const PAND = 1.6;
  const PAND_KL = [['#3A2522', '#2A1A18'], ['#283543', '#1B2530'], ['#3C3124', '#2A2219'], ['#24302B', '#18201D'], ['#382726', '#261A1A']];
  // Per beeld veranderen alle panden (ze schuiven mee), maar panden overlappen elkaar niet: ze staan naast elkaar langs de
  // gevellijn. Daarom gaan alle vlakken van één kleur in één pad en wordt elke kleur één keer gevuld (± 15 vullingen per beeld
  // in plaats van ± 500). Het beeld blijft hetzelfde: gevels eerst, dan daklijsten en naden, etalages en ramen erbovenop.
  const RAAM_KL = ['#FFD98F', '#F4B85A', '#0F171E'];
  function panden(g, ph) {
    const gevel = PAND_KL.map(() => new Path2D()), dak = PAND_KL.map(() => new Path2D());
    const etalage = [new Path2D(), new Path2D()], raam = RAAM_KL.map(() => new Path2D());
    const vlak = (p, x1, y1, x2, y2, x3, y3, x4, y4) => { p.moveTo(x1, y1); p.lineTo(x2, y2); p.lineTo(x3, y3); p.lineTo(x4, y4); p.closePath(); };
    for (const kant of [-1, 1]) {
      const n = 22, rest = ((ph % PAND) + PAND) % PAND, basis = Math.floor(ph / PAND);
      for (let k = n - 1; k >= 0; k--) {
        const za = ZMIN + k * PAND - rest, zb = za + PAND;
        if (zb < ZMIN) continue;
        const z0 = Math.max(za, 0.35), idx = basis + k + (kant > 0 ? 7 : 0), h = (idx * 2654435761) >>> 0;
        const hoog = GEVEL_H * (0.72 + ((h >>> 4) & 15) / 52);
        const xa = xOp(kant * STOEP, z0), xb = xOp(kant * STOEP, zb), ya = yOp(z0), yb = yOp(zb);
        const kl = h % PAND_KL.length;
        vlak(gevel[kl], xa, ya, xa, ya - hoog / z0, xb, yb - hoog / zb, xb, yb);
        // daklijst en de naad met het volgende pand
        vlak(dak[kl], xa, ya - hoog / z0, xb, yb - hoog / zb, xb, yb - hoog / zb + 10 / zb, xa, ya - hoog / z0 + 10 / z0);
        dak[kl].rect(Math.min(xa, xb) - 0.5, ya - hoog / z0, Math.max(1, 2 / z0), hoog / z0);
        // etalage op de begane grond
        const ea = 0.15, eb = 0.85, etal = ((h >>> 9) & 3) !== 0;
        const ex0 = xa + (xb - xa) * ea, ex1 = xa + (xb - xa) * eb, ey0 = ya + (yb - ya) * ea, ey1 = ya + (yb - ya) * eb;
        const za2 = z0 + (zb - z0) * ea, zb2 = z0 + (zb - z0) * eb;
        vlak(etalage[etal ? 0 : 1], ex0, ey0 - 20 / za2, ex1, ey1 - 20 / zb2, ex1, ey1 - 100 / zb2, ex0, ey0 - 100 / za2);
        // ramen: rijen boven elkaar, twee per pand
        for (let r = 0; r < 4; r++) {
          const hoogte = 170 + r * 92;
          if (hoogte + 60 > hoog - 20) break;
          for (const f of [0.22, 0.62]) {
            const z = z0 + (zb - z0) * f, z2 = z0 + (zb - z0) * (f + 0.2);
            const aan = ((h >>> (r * 2 + (f > 0.5 ? 1 : 0) + 11)) & 7) < 3;
            const x1 = xOp(kant * STOEP, z), x2 = xOp(kant * STOEP, z2);
            vlak(raam[aan ? r % 2 : 2], x1, yOp(z) - hoogte / z, x2, yOp(z2) - hoogte / z2, x2, yOp(z2) - (hoogte + 58) / z2, x1, yOp(z) - (hoogte + 58) / z);
          }
        }
      }
    }
    PAND_KL.forEach((kl, i) => { g.fillStyle = kl[0]; g.fill(gevel[i]); });
    PAND_KL.forEach((kl, i) => { g.fillStyle = kl[1]; g.fill(dak[i]); });
    g.fillStyle = '#E8A34E'; g.fill(etalage[0]);
    g.fillStyle = '#0E151B'; g.fill(etalage[1]);
    RAAM_KL.forEach((kl, i) => { g.fillStyle = kl; g.fill(raam[i]); });
  }
  function lantaarns(g, ph) {
    const D = 5, R = Math.PI * 2;
    const voet = new Path2D(), paal = new Path2D(), kap = new Path2D(), gloed = new Path2D();   // per soort één vulling
    for (const kant of [-1, 1]) {
      for (let k = 0; k < 7; k++) {
        const z = ZMIN + 0.4 + k * D - ((ph + (kant > 0 ? 2.5 : 0)) % D);
        if (z < 0.75 || z > 30) continue;
        const s = 1 / z, x = xOp(kant * (RAND + 22), z), y = yOp(z), h = 300 * s;
        voet.moveTo(x + 60 * s, y); voet.ellipse(x, y, 60 * s, 12 * s, 0, 0, R);
        paal.rect(x - 3 * s, y - h, Math.max(1, 6 * s), h);
        kap.rect(x - 7 * s, y - h - 4 * s, Math.max(1, 14 * s), Math.max(1, 12 * s));
        gloed.moveTo(x + 30 * s, y - h + 2 * s); gloed.arc(x, y - h + 2 * s, 30 * s, 0, R);
      }
    }
    g.fillStyle = 'rgba(255,216,138,0.10)'; g.fill(voet);
    g.fillStyle = '#0D1418'; g.fill(paal);
    g.fillStyle = '#FFD88A'; g.fill(kap);
    g.fillStyle = 'rgba(255,216,138,0.16)'; g.fill(gloed);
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
      K = kleuren();
      fase = 0; vorigeT = null;
      tk.laag('straat', tekenStraat);
      tk.laag('kop', tekenKop);
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const bron = tk.telefoon ? 'tik' : 'toets';
      const Lb = spel.reactie(bron).tot;
      const ls = tk.laag('straat').width / B;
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
      // alles onder de kop opnieuw: de straat beweegt over de hele hoogte
      g.drawImage(tk.laag('straat'), 0, KOP * ls, B * ls, (H - KOP) * ls, 0, KOP, B, H - KOP);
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
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.ellipse(MX + bx, VOET, 34, 8, 0, 0, 7); g.fill();
        tk.persoon.teken(g, stil ? 'achter:0' : 'rennen-achter:' + (Math.floor(t / 72) % 8), MX + bx, VOET, LENGTE);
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
      g.drawImage(tk.laag('kop'), 0, 0, B * ls, KOP * ls, 0, 0, B, KOP);
      pips(g, st);
    },
    hud(spel) {
      const st = spel.staat();
      return `Controle ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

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
    persoon: { rijen: ['rennen-achter', 'achter', 'staan'], hoogte: LENGTE }
  });
})(globalThis);
